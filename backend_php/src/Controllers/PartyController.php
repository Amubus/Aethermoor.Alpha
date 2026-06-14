<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\PartyRepository;
use Aethermoor\Services\PartyService;

/**
 * Party management endpoints. All require auth.
 *
 * POST   /api/party               — Create a new party
 * GET    /api/party               — Get your current party
 * DELETE /api/party               — Leave your current party
 * POST   /api/party/invite        — Invite a character (leader only)
 * POST   /api/party/kick          — Kick a member (leader only)
 * POST   /api/party/promote       — Promote a member to leader
 * DELETE /api/party/disband       — Disband the party (leader only)
 * PUT    /api/party/loot-rule     — Set loot rule (leader only)
 * POST   /api/party/chat          — Send a party chat message
 * GET    /api/party/chat          — Get recent party chat
 */
final class PartyController
{
    /** POST /api/party {character_id, loot_rule?} */
    public function create(Request $req, ?array $auth = null): void
    {
        $char      = $this->myChar($req, $auth);
        $lootRule  = (string)($req->input('loot_rule') ?? 'free_for_all');
        $result    = PartyService::create((int)$char['id'], $lootRule);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 409);
        }
        Response::ok($result['party'], 201);
    }

    /** GET /api/party?character_id=N */
    public function show(Request $req, ?array $auth = null): void
    {
        $char  = $this->myChar($req, $auth);
        $party = PartyRepository::findCharacterParty((int)$char['id']);
        if (!$party) {
            Response::error('not_in_party', 'You are not in a party', 404);
        }
        Response::ok($party);
    }

    /** DELETE /api/party {character_id} — leave current party */
    public function leave(Request $req, ?array $auth = null): void
    {
        $char   = $this->myChar($req, $auth);
        $result = PartyService::leave((int)$char['id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 409);
        }
        Response::ok(['left' => true]);
    }

    /** POST /api/party/invite {character_id, invitee_id} */
    public function invite(Request $req, ?array $auth = null): void
    {
        $char      = $this->myChar($req, $auth);
        $inviteeId = (int)$req->input('invitee_id');
        if (!$inviteeId) {
            Response::error('missing_field', 'invitee_id is required', 422);
        }
        $party = PartyRepository::findCharacterParty((int)$char['id']);
        if (!$party) {
            Response::error('not_in_party', 'You are not in a party', 409);
        }
        $result = PartyService::invite((int)$party['id'], (int)$char['id'], $inviteeId);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 409);
        }
        Response::ok($result['party']);
    }

    /** POST /api/party/kick {character_id, target_id} */
    public function kick(Request $req, ?array $auth = null): void
    {
        $char     = $this->myChar($req, $auth);
        $targetId = (int)$req->input('target_id');
        $party    = PartyRepository::findCharacterParty((int)$char['id']);
        if (!$party) {
            Response::error('not_in_party', 'You are not in a party', 409);
        }
        if ((int)$party['leader_id'] !== (int)$char['id']) {
            Response::error('not_leader', 'Only the leader can kick members', 403);
        }
        if ($targetId === (int)$char['id']) {
            Response::error('cannot_kick_self', 'You cannot kick yourself', 409);
        }
        if (!PartyRepository::isMember((int)$party['id'], $targetId)) {
            Response::error('not_member', 'That player is not in your party', 409);
        }
        PartyRepository::removeMember((int)$party['id'], $targetId);
        Response::ok(['kicked' => $targetId, 'party' => PartyRepository::findWithMembers((int)$party['id'])]);
    }

    /** POST /api/party/promote {character_id, new_leader_id} */
    public function promote(Request $req, ?array $auth = null): void
    {
        $char        = $this->myChar($req, $auth);
        $newLeaderId = (int)$req->input('new_leader_id');
        $party       = PartyRepository::findCharacterParty((int)$char['id']);
        if (!$party) {
            Response::error('not_in_party', 'You are not in a party', 409);
        }
        $result = PartyService::promoteLeader((int)$party['id'], (int)$char['id'], $newLeaderId);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 409);
        }
        Response::ok(['new_leader' => $newLeaderId, 'party' => PartyRepository::findWithMembers((int)$party['id'])]);
    }

    /** DELETE /api/party/disband {character_id} */
    public function disband(Request $req, ?array $auth = null): void
    {
        $char   = $this->myChar($req, $auth);
        $party  = PartyRepository::findCharacterParty((int)$char['id']);
        if (!$party) {
            Response::error('not_in_party', 'You are not in a party', 409);
        }
        $result = PartyService::disband((int)$party['id'], (int)$char['id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 409);
        }
        Response::ok(['disbanded' => true]);
    }

    /** PUT /api/party/loot-rule {character_id, loot_rule} */
    public function setLootRule(Request $req, ?array $auth = null): void
    {
        $char  = $this->myChar($req, $auth);
        $rule  = (string)$req->input('loot_rule');
        $party = PartyRepository::findCharacterParty((int)$char['id']);
        if (!$party) {
            Response::error('not_in_party', 'You are not in a party', 409);
        }
        $result = PartyService::setLootRule((int)$party['id'], (int)$char['id'], $rule);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 409);
        }
        Response::ok(['loot_rule' => $rule]);
    }

    /** POST /api/party/chat {character_id, message} */
    public function sendChat(Request $req, ?array $auth = null): void
    {
        $char    = $this->myChar($req, $auth);
        $message = (string)$req->input('message', '');
        $result  = PartyService::chat((int)$char['id'], $char['name'], $message);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 409);
        }
        Response::ok(['sent' => true]);
    }

    /** GET /api/party/chat?character_id=N&limit=50 */
    public function getChat(Request $req, ?array $auth = null): void
    {
        $char  = $this->myChar($req, $auth);
        $party = PartyRepository::findCharacterParty((int)$char['id']);
        if (!$party) {
            Response::error('not_in_party', 'You are not in a party', 404);
        }
        $limit = max(1, min(100, (int)($req->input('limit') ?? 50)));
        $msgs  = PartyRepository::recentChat((int)$party['id'], $limit);
        Response::ok(['messages' => array_reverse($msgs)]);
    }

    // -------------------------------------------------------------------------

    private function myChar(Request $req, ?array $auth): array
    {
        $id   = (int)($req->input('character_id') ?? $req->params['id'] ?? 0);
        $char = CharacterRepository::findOwned($id, (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        return $char;
    }
}
