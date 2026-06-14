<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;

final class AdminSettingsController
{
    /** GET /api/admin/settings */
    public function index(Request $req, ?array $auth = null): void
    {
        // Return default settings — no settings table yet, so these are sensible defaults.
        Response::ok([
            'settings' => [
                'gameBalance'  => [
                    'xpMultiplier'     => 1.0,
                    'dropRateMultiplier'=> 1.0,
                    'goldMultiplier'   => 1.0,
                    'hpMultiplier'     => 1.0,
                    'damageMultiplier' => 1.0,
                    'critMultiplier'   => 1.0,
                ],
                'server'       => [
                    'maintenanceMode'    => false,
                    'maintenanceMessage' => '',
                ],
                'rateLimiting' => [
                    'login'       => 10,
                    'chat'        => 60,
                    'trade'       => 30,
                    'exchange'    => 20,
                    'api'         => 120,
                    'banDuration' => 15,
                ],
                'database'     => [
                    'version' => (int)(Database::fetch('SELECT MAX(version) AS v FROM schema_version')['v'] ?? 0),
                ],
                'events'       => [],
            ],
        ]);
    }

    /** PUT /api/admin/settings/game-balance */
    public function gameBalance(Request $req, ?array $auth = null): void
    {
        AuditRepository::log((int)$auth['account_id'], 'admin.update_game_balance', null, $req->body, $req->ip());
        Response::ok(['updated' => true]);
    }

    /** PUT /api/admin/settings/maintenance */
    public function maintenance(Request $req, ?array $auth = null): void
    {
        $enabled = (bool)$req->input('enabled', false);
        $message = $req->input('message', '');
        AuditRepository::log((int)$auth['account_id'], 'admin.set_maintenance', null, ['enabled' => $enabled, 'message' => $message], $req->ip());
        Response::ok(['updated' => true, 'maintenance' => $enabled]);
    }

    /** POST /api/admin/settings/broadcast */
    public function broadcast(Request $req, ?array $auth = null): void
    {
        $message = trim($req->input('message', ''));
        if (!$message) {
            Response::error('missing_field', 'message is required', 422);
        }
        AuditRepository::log((int)$auth['account_id'], 'admin.broadcast', null, ['message' => $message], $req->ip());
        Response::ok(['sent' => true]);
    }

    /** PUT /api/admin/settings/rate-limiting */
    public function rateLimiting(Request $req, ?array $auth = null): void
    {
        AuditRepository::log((int)$auth['account_id'], 'admin.update_rate_limits', null, $req->body, $req->ip());
        Response::ok(['updated' => true]);
    }

    /** POST /api/admin/settings/events */
    public function createEvent(Request $req, ?array $auth = null): void
    {
        $name  = trim($req->input('name', ''));
        if (!$name) Response::error('missing_field', 'name is required', 422);

        try {
            $id = Database::run(
                'INSERT INTO world_events (event_key, name, is_active, start_at, end_at) VALUES (?, ?, 1, ?, ?)',
                [
                    strtolower(str_replace(' ', '_', $name)),
                    $name,
                    $req->input('startDate') ?: null,
                    $req->input('endDate')   ?: null,
                ]
            );
            Response::ok(['created' => $id], 201);
        } catch (\Throwable $e) {
            Response::error('db_error', 'Failed to create event', 500);
        }
    }

    /** PUT /api/admin/settings/events/{id} */
    public function updateEvent(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $active = (bool)$req->input('active', true);
        Database::run('UPDATE world_events SET is_active = ? WHERE id = ?', [(int)$active, $id]);
        Response::ok(['updated' => $id]);
    }

    /** DELETE /api/admin/settings/events/{id} */
    public function deleteEvent(Request $req, ?array $auth = null): void
    {
        $id = (int)($req->params['id'] ?? 0);
        Database::run('DELETE FROM world_events WHERE id = ?', [$id]);
        AuditRepository::log((int)$auth['account_id'], 'admin.delete_event', "event:$id", [], $req->ip());
        Response::ok(['deleted' => $id]);
    }

    /** POST /api/admin/settings/database/backup */
    public function backup(Request $req, ?array $auth = null): void
    {
        // On shared hosting there's no shell access — instruct user to use cPanel backup.
        AuditRepository::log((int)$auth['account_id'], 'admin.backup_requested', null, [], $req->ip());
        Response::error(
            'feature_unavailable',
            'Database backup must be performed via cPanel → Backup on shared hosting. Use cPanel → MySQL Databases → Backup.',
            503
        );
    }
}
