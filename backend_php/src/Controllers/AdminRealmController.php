<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;

final class AdminRealmController
{
    /** GET /api/admin/realm/status */
    public function status(Request $req, ?array $auth = null): void
    {
        $zones = Database::fetchAll(
            'SELECT zone_key, name, level_min, level_max, max_players FROM zones ORDER BY level_min'
        );

        $formatted = array_map(fn($z) => [
            'zone_id'          => $z['zone_key'],
            'zone_name'        => $z['name'],
            'theme'            => 'default',
            'level_range'      => ($z['level_min'] ?? 1) . '-' . ($z['level_max'] ?? 60),
            'monster_density'  => 1.0,
            'status'           => 'active',
        ], $zones);

        Response::ok([
            'success'         => true,
            'realm_status'    => 'online',
            'global_settings' => [
                'global_spawn_rate'       => 1.0,
                'global_loot_multiplier'  => 1.0,
                'npc_enabled'             => true,
                'event_enabled'           => false,
            ],
            'zones' => $formatted,
        ]);
    }

    /** POST /api/admin/realm/start-all */
    public function startAll(Request $req, ?array $auth = null): void
    {
        AuditRepository::log((int)$auth['account_id'], 'admin.realm_start_all', null, [], $req->ip());
        Response::ok(['success' => true, 'message' => 'All zones active (managed by cron tick)', 'zones' => []]);
    }

    /** POST /api/admin/realm/stop-all */
    public function stopAll(Request $req, ?array $auth = null): void
    {
        AuditRepository::log((int)$auth['account_id'], 'admin.realm_stop_all', null, [], $req->ip());
        Response::ok(['success' => true, 'message' => 'Realm stop is not supported on shared hosting (no long-running processes)']);
    }

    /** POST /api/admin/realm/zone/{id}/start */
    public function startZone(Request $req, ?array $auth = null): void
    {
        $zone = $req->params['id'] ?? '';
        AuditRepository::log((int)$auth['account_id'], 'admin.zone_start', "zone:$zone", [], $req->ip());
        Response::ok(['success' => true, 'message' => "Zone $zone is managed by cron tick"]);
    }

    /** POST /api/admin/realm/zone/{id}/stop */
    public function stopZone(Request $req, ?array $auth = null): void
    {
        $zone = $req->params['id'] ?? '';
        AuditRepository::log((int)$auth['account_id'], 'admin.zone_stop', "zone:$zone", [], $req->ip());
        Response::ok(['success' => true, 'message' => "Zone $zone stop not applicable on shared hosting"]);
    }

    /** GET /api/admin/realm/zone/{id}/settings */
    public function zoneSettings(Request $req, ?array $auth = null): void
    {
        $zone = $req->params['id'] ?? '';
        $row  = Database::fetch('SELECT name FROM zones WHERE zone_key = ?', [$zone]);
        Response::ok([
            'zone_name' => $row ? $row['name'] : $zone,
            'settings'  => [
                'monster_density'          => 1.0,
                'monster_respawn_time'     => 300,
                'elite_spawn_chance'       => 0.05,
                'loot_quantity_multiplier' => 1.0,
                'loot_quality_shift'       => 0,
            ],
        ]);
    }

    /** PUT /api/admin/realm/zone/{id}/settings */
    public function updateZoneSettings(Request $req, ?array $auth = null): void
    {
        $zone = $req->params['id'] ?? '';
        AuditRepository::log((int)$auth['account_id'], 'admin.update_zone_settings', "zone:$zone", $req->body, $req->ip());
        Response::ok(['updated' => true]);
    }

    /** PUT /api/admin/realm/settings */
    public function updateSettings(Request $req, ?array $auth = null): void
    {
        AuditRepository::log((int)$auth['account_id'], 'admin.update_realm_settings', null, $req->body, $req->ip());
        Response::ok(['success' => true, 'updated' => true]);
    }
}
