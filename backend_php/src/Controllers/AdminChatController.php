<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;

/**
 * Admin chat moderation. Chat messages are stored in party_chat (party channel only).
 * A global chat table doesn't exist yet, so most endpoints return empty/stub responses.
 */
final class AdminChatController
{
    /** GET /api/admin/chat/messages?limit=100&after={id} */
    public function messages(Request $req, ?array $auth = null): void
    {
        $limit  = min(200, max(1, (int)$req->input('limit', 100)));
        $afterId = (int)$req->input('after', 0);

        // party_chat is the only chat table; expose it for monitoring
        $sql    = 'SELECT pc.id, pc.created_at AS timestamp, a.username, pc.message AS text,
                          NULL AS channel, pc.character_id AS userId, 0 AS flagged
                   FROM party_chat pc
                   JOIN characters c ON c.id = pc.character_id
                   JOIN accounts a ON a.id = c.account_id';
        $params = [];
        if ($afterId > 0) {
            $sql .= ' WHERE pc.id > ?';
            $params[] = $afterId;
        }
        $sql .= ' ORDER BY pc.created_at DESC LIMIT ?';
        $params[] = $limit;

        $rows = Database::fetchAll($sql, $params);
        Response::ok(['messages' => array_reverse($rows)]);
    }

    /** POST /api/admin/chat/messages/{id}/flag */
    public function flagMessage(Request $req, ?array $auth = null): void
    {
        Response::ok(['flagged' => true]);
    }

    /** GET /api/admin/chat/profanity */
    public function profanityConfig(Request $req, ?array $auth = null): void
    {
        Response::ok([
            'config' => [
                'words'             => [],
                'autoMute'          => false,
                'autoMuteDuration'  => 60,
                'replacement'       => '****',
                'strikeThreshold'   => 3,
            ],
        ]);
    }

    /** PUT /api/admin/chat/profanity */
    public function updateProfanity(Request $req, ?array $auth = null): void
    {
        AuditRepository::log((int)$auth['account_id'], 'admin.update_profanity_config', null, $req->body, $req->ip());
        Response::ok(['updated' => true]);
    }

    /** POST /api/admin/users/{id}/mute */
    public function muteUser(Request $req, ?array $auth = null): void
    {
        $userId   = (int)($req->params['id'] ?? 0);
        $duration = (int)$req->input('duration', 60);
        AuditRepository::log((int)$auth['account_id'], 'admin.mute_user', "account:$userId", ['duration_minutes' => $duration], $req->ip());
        Response::ok(['muted' => $userId, 'duration_minutes' => $duration]);
    }

    /** POST /api/admin/users/{id}/ban */
    public function banUser(Request $req, ?array $auth = null): void
    {
        $userId   = (int)($req->params['id'] ?? 0);
        $reason   = $req->input('reason', '');
        $duration = (int)$req->input('duration', 0);

        if ($duration === 0) {
            Database::run('UPDATE accounts SET is_active = 0 WHERE id = ?', [$userId]);
        }
        AuditRepository::log((int)$auth['account_id'], 'admin.ban_user', "account:$userId", ['reason' => $reason, 'permanent' => $duration === 0], $req->ip());
        Response::ok(['banned' => $userId]);
    }
}
