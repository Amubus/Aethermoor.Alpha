<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Party and party member persistence. */
final class PartyRepository
{
    public static function find(int $id): ?array
    {
        return Database::fetch('SELECT * FROM parties WHERE id = ? LIMIT 1', [$id]);
    }

    public static function findWithMembers(int $id): ?array
    {
        $party = self::find($id);
        if (!$party) {
            return null;
        }
        $party['members'] = self::members($id);
        return $party;
    }

    public static function findByLeader(int $characterId): ?array
    {
        return Database::fetch(
            'SELECT * FROM parties WHERE leader_id = ? AND is_active = 1 LIMIT 1',
            [$characterId]
        );
    }

    /** Returns the active party a character belongs to (as member or leader). */
    public static function findCharacterParty(int $characterId): ?array
    {
        $row = Database::fetch(
            'SELECT p.* FROM parties p
             JOIN party_members pm ON pm.party_id = p.id
             WHERE pm.character_id = ? AND p.is_active = 1 LIMIT 1',
            [$characterId]
        );
        if (!$row) {
            return null;
        }
        $row['members'] = self::members((int)$row['id']);
        return $row;
    }

    public static function members(int $partyId): array
    {
        return Database::fetchAll(
            'SELECT pm.character_id, pm.joined_at, c.name, c.level, c.class_key,
                    c.hp, c.max_hp, c.mana, c.max_mana, c.zone_key, c.is_dead,
                    (p.leader_id = pm.character_id) AS is_leader
             FROM party_members pm
             JOIN characters c ON c.id = pm.character_id
             JOIN parties p ON p.id = pm.party_id
             WHERE pm.party_id = ?
             ORDER BY pm.joined_at',
            [$partyId]
        );
    }

    public static function memberCount(int $partyId): int
    {
        $row = Database::fetch('SELECT COUNT(*) AS c FROM party_members WHERE party_id = ?', [$partyId]);
        return $row ? (int)$row['c'] : 0;
    }

    public static function isMember(int $partyId, int $characterId): bool
    {
        $row = Database::fetch(
            'SELECT 1 FROM party_members WHERE party_id = ? AND character_id = ? LIMIT 1',
            [$partyId, $characterId]
        );
        return (bool)$row;
    }

    public static function create(int $leaderId, string $lootRule = 'free_for_all'): int
    {
        $id = Database::insert(
            'INSERT INTO parties (leader_id, loot_rule) VALUES (?, ?)',
            [$leaderId, $lootRule]
        );
        Database::run(
            'INSERT INTO party_members (party_id, character_id) VALUES (?, ?)',
            [$id, $leaderId]
        );
        return $id;
    }

    public static function addMember(int $partyId, int $characterId): void
    {
        Database::run(
            'INSERT IGNORE INTO party_members (party_id, character_id) VALUES (?, ?)',
            [$partyId, $characterId]
        );
    }

    public static function removeMember(int $partyId, int $characterId): void
    {
        Database::run(
            'DELETE FROM party_members WHERE party_id = ? AND character_id = ?',
            [$partyId, $characterId]
        );
    }

    public static function setLeader(int $partyId, int $characterId): void
    {
        Database::run('UPDATE parties SET leader_id = ? WHERE id = ?', [$characterId, $partyId]);
    }

    public static function setLootRule(int $partyId, string $rule): void
    {
        Database::run('UPDATE parties SET loot_rule = ? WHERE id = ?', [$rule, $partyId]);
    }

    public static function disband(int $partyId): void
    {
        Database::run('UPDATE parties SET is_active = 0 WHERE id = ?', [$partyId]);
        Database::run('DELETE FROM party_members WHERE party_id = ?', [$partyId]);
    }

    // --- Chat ---

    public static function addChat(int $partyId, int $characterId, string $characterName, string $message): int
    {
        return Database::insert(
            'INSERT INTO party_chat (party_id, character_id, character_name, message) VALUES (?, ?, ?, ?)',
            [$partyId, $characterId, $characterName, $message]
        );
    }

    public static function recentChat(int $partyId, int $limit = 50): array
    {
        return Database::fetchAll(
            'SELECT id, character_name, message, sent_at FROM party_chat
             WHERE party_id = ? ORDER BY sent_at DESC LIMIT ?',
            [$partyId, $limit]
        );
    }

    public static function activeParties(): array
    {
        return Database::fetchAll(
            'SELECT p.id, p.loot_rule, p.is_active, p.created_at,
                    c.name AS leader_name, c.level AS leader_level,
                    COUNT(pm.character_id) AS member_count
             FROM parties p
             JOIN characters c ON c.id = p.leader_id
             JOIN party_members pm ON pm.party_id = p.id
             WHERE p.is_active = 1
             GROUP BY p.id
             ORDER BY p.created_at DESC
             LIMIT 100'
        );
    }
}
