<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AccountRepository;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\WorldRepository;

/**
 * Admin foundation API. Every method runs behind AuthMiddleware + AdminMiddleware
 * (admin_level gate set per-route). These are the data-management foundations;
 * full editors are built on top in later phases.
 */
final class AdminController
{
    /** GET /api/admin/dashboard — high-level counts. */
    public function dashboard(Request $req, ?array $auth = null): void
    {
        $counts = [];
        foreach (['accounts', 'characters', 'items', 'monster_templates', 'monster_spawns', 'zones'] as $t) {
            $row = Database::fetch("SELECT COUNT(*) AS c FROM `$t`");
            $counts[$t] = $row ? (int)$row['c'] : 0;
        }
        Response::ok(['stats' => $counts]);
    }

    /** GET /api/admin/users */
    public function users(Request $req, ?array $auth = null): void
    {
        $limit = max(1, min(200, (int)$req->input('limit', 100)));
        $offset = max(0, (int)$req->input('offset', 0));
        Response::ok(['users' => AccountRepository::all($limit, $offset)]);
    }

    /** PUT /api/admin/users/{id}/access-level {level} — superadmin only (route-gated). */
    public function setAccessLevel(Request $req, ?array $auth = null): void
    {
        $targetId = (int)($req->params['id'] ?? 0);
        $level = (int)$req->input('level');
        if ($level < 0 || $level > 3) {
            Response::error('invalid_level', 'admin_level must be 0..3', 422);
        }
        if (!AccountRepository::findById($targetId)) {
            Response::error('not_found', 'Account not found', 404);
        }
        AccountRepository::setAdminLevel($targetId, $level);
        AuditRepository::log((int)$auth['account_id'], 'admin.set_access_level',
            "account:$targetId", ['level' => $level], $req->ip());
        Response::ok(['account_id' => $targetId, 'admin_level' => $level]);
    }

    /** GET /api/admin/world — zones overview (World/Zone Manager foundation). */
    public function world(Request $req, ?array $auth = null): void
    {
        Response::ok(['zones' => WorldRepository::zones()]);
    }

    /** GET /api/admin/monsters — monster template list (Monster Manager foundation). */
    public function monsters(Request $req, ?array $auth = null): void
    {
        $rows = Database::fetchAll('SELECT monster_key, name, level, max_hp, damage, armor, xp_reward FROM monster_templates ORDER BY level');
        Response::ok(['monsters' => $rows]);
    }

    /** GET /api/admin/items — item template list (Item Manager foundation). */
    public function items(Request $req, ?array $auth = null): void
    {
        $rows = Database::fetchAll('SELECT template_key, name, item_type, equip_slot, level_req, rarity, vendor_value FROM item_templates ORDER BY level_req');
        Response::ok(['items' => $rows]);
    }

    /** GET /api/admin/audit-log — recent audit entries (Audit Log Viewer). */
    public function auditLog(Request $req, ?array $auth = null): void
    {
        $limit = max(1, min(500, (int)$req->input('limit', 100)));
        Response::ok(['entries' => AuditRepository::recent($limit)]);
    }

    /** POST /api/admin/world/respawn — force a world respawn tick (Realm control). */
    public function forceRespawn(Request $req, ?array $auth = null): void
    {
        $n = WorldRepository::respawnDue();
        AuditRepository::log((int)$auth['account_id'], 'admin.force_respawn', null, ['respawned' => $n], $req->ip());
        Response::ok(['respawned' => $n]);
    }
}
