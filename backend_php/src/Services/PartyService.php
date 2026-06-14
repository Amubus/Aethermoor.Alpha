<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\PartyRepository;

/**
 * Party management: create, invite, join, leave, promote leader, disband.
 * XP sharing and loot rules are applied at reward time in CombatController / InstanceController.
 *
 * Loot rules:
 *   free_for_all  — any member can pick up any item
 *   round_robin   — items are assigned in rotation to party members
 *   need_greed    — members declare need/greed; highest need wins, greed is tie-breaker
 *   leader_assign — party leader manually assigns items
 *
 * XP sharing: when a kill occurs in a party zone, XP is split equally among members
 * in the same zone. Each member gets floor(xp / members_in_zone).
 */
final class PartyService
{
    private const VALID_LOOT_RULES = ['free_for_all', 'round_robin', 'need_greed', 'leader_assign'];

    /**
     * Create a new party. The creating character becomes leader and first member.
     * A character can only be in one active party at a time.
     */
    public static function create(int $characterId, string $lootRule = 'free_for_all'): array
    {
        if (!in_array($lootRule, self::VALID_LOOT_RULES, true)) {
            return self::err('invalid_loot_rule', 'Invalid loot rule');
        }
        $existing = PartyRepository::findCharacterParty($characterId);
        if ($existing) {
            return self::err('already_in_party', 'You are already in a party');
        }
        $partyId = Database::transaction(static function () use ($characterId, $lootRule) {
            return PartyRepository::create($characterId, $lootRule);
        });
        $party = PartyRepository::findWithMembers($partyId);
        return ['ok' => true, 'party' => $party];
    }

    /**
     * Invite a character to the party. Only the current leader may invite.
     * Returns the updated party. Actual join requires the invitee to call join().
     * In MVP: immediate join (no async invite flow needed for shared-host polling model).
     */
    public static function invite(int $partyId, int $leaderId, int $inviteeId): array
    {
        $party = PartyRepository::find($partyId);
        if (!$party || !(int)$party['is_active']) {
            return self::err('party_not_found', 'Party not found');
        }
        if ((int)$party['leader_id'] !== $leaderId) {
            return self::err('not_leader', 'Only the party leader can invite players');
        }
        $maxSize = (int)$party['max_size'];
        if (PartyRepository::memberCount($partyId) >= $maxSize) {
            return self::err('party_full', "Party is full ($maxSize/$maxSize)");
        }
        if (PartyRepository::findCharacterParty($inviteeId)) {
            return self::err('target_in_party', 'That player is already in a party');
        }
        $invitee = CharacterRepository::findById($inviteeId);
        if (!$invitee) {
            return self::err('character_not_found', 'Character not found');
        }
        Database::transaction(static function () use ($partyId, $inviteeId) {
            PartyRepository::addMember($partyId, $inviteeId);
        });
        $party = PartyRepository::findWithMembers($partyId);
        return ['ok' => true, 'party' => $party, 'joined' => $invitee['name']];
    }

    /**
     * Leave the current party. If the leader leaves, leadership passes to the
     * next member by join time. If last member, the party is disbanded.
     */
    public static function leave(int $characterId): array
    {
        $party = PartyRepository::findCharacterParty($characterId);
        if (!$party) {
            return self::err('not_in_party', 'You are not in a party');
        }
        $partyId = (int)$party['id'];

        Database::transaction(static function () use ($partyId, $characterId, $party) {
            PartyRepository::removeMember($partyId, $characterId);
            $remaining = PartyRepository::memberCount($partyId);
            if ($remaining === 0) {
                PartyRepository::disband($partyId);
                return;
            }
            // If leader left, promote next member
            if ((int)$party['leader_id'] === $characterId) {
                $members = PartyRepository::members($partyId);
                if (!empty($members)) {
                    PartyRepository::setLeader($partyId, (int)$members[0]['character_id']);
                }
            }
        });
        return ['ok' => true, 'left' => true];
    }

    /** Promote a member to leader. Caller must be current leader. */
    public static function promoteLeader(int $partyId, int $currentLeaderId, int $newLeaderId): array
    {
        $party = PartyRepository::find($partyId);
        if (!$party || !(int)$party['is_active']) {
            return self::err('party_not_found', 'Party not found');
        }
        if ((int)$party['leader_id'] !== $currentLeaderId) {
            return self::err('not_leader', 'Only the leader can promote others');
        }
        if (!PartyRepository::isMember($partyId, $newLeaderId)) {
            return self::err('not_member', 'That character is not in the party');
        }
        PartyRepository::setLeader($partyId, $newLeaderId);
        return ['ok' => true, 'new_leader' => $newLeaderId];
    }

    /** Disband the party. Only the leader can disband. */
    public static function disband(int $partyId, int $leaderId): array
    {
        $party = PartyRepository::find($partyId);
        if (!$party || !(int)$party['is_active']) {
            return self::err('party_not_found', 'Party not found');
        }
        if ((int)$party['leader_id'] !== $leaderId) {
            return self::err('not_leader', 'Only the leader can disband the party');
        }
        PartyRepository::disband($partyId);
        return ['ok' => true, 'disbanded' => true];
    }

    /** Set loot rule. Only the leader can change it. */
    public static function setLootRule(int $partyId, int $leaderId, string $rule): array
    {
        if (!in_array($rule, self::VALID_LOOT_RULES, true)) {
            return self::err('invalid_loot_rule', 'Invalid loot rule');
        }
        $party = PartyRepository::find($partyId);
        if (!$party || !(int)$party['is_active']) {
            return self::err('party_not_found', 'Party not found');
        }
        if ((int)$party['leader_id'] !== $leaderId) {
            return self::err('not_leader', 'Only the leader can change the loot rule');
        }
        PartyRepository::setLootRule($partyId, $rule);
        return ['ok' => true, 'loot_rule' => $rule];
    }

    /** Post a message to party chat. */
    public static function chat(int $characterId, string $characterName, string $message): array
    {
        $party = PartyRepository::findCharacterParty($characterId);
        if (!$party) {
            return self::err('not_in_party', 'You are not in a party');
        }
        $message = mb_substr(trim($message), 0, 512);
        if ($message === '') {
            return self::err('empty_message', 'Message cannot be empty');
        }
        PartyRepository::addChat((int)$party['id'], $characterId, $characterName, $message);
        return ['ok' => true, 'sent' => true];
    }

    /**
     * Distribute XP among party members in the same zone after a kill.
     * Returns the XP each member receives.
     */
    public static function shareXP(int $partyId, string $zoneKey, int $totalXP): array
    {
        $members = PartyRepository::members($partyId);
        $inZone = array_filter($members, fn($m) => $m['zone_key'] === $zoneKey && !(int)$m['is_dead']);
        $count = count($inZone);
        if ($count === 0) {
            return [];
        }
        $share = max(1, (int)floor($totalXP / $count));
        $shares = [];
        foreach ($inZone as $m) {
            $shares[(int)$m['character_id']] = $share;
        }
        return $shares;
    }

    private static function err(string $code, string $message): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $message];
    }
}
