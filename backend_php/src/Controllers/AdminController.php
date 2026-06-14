<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AccountRepository;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\SkillRepository;
use Aethermoor\Repositories\PartyRepository;
use Aethermoor\Repositories\InstanceRepository;
use Aethermoor\Repositories\WorldRepository;
use Aethermoor\Services\EntityService;
use Aethermoor\Services\InstanceService;

/**
 * Admin API. All methods run behind AuthMiddleware + AdminMiddleware.
 * Phase 1 foundations (users, world, monsters, items, audit, respawn)
 * plus Phase 2 expansions (skills, parties, instances, loot, entities, version).
 */
final class AdminController
{
    // -------------------------------------------------------------------------
    //  Phase 1 — original endpoints
    // -------------------------------------------------------------------------

    /** GET /api/admin/dashboard — high-level counts. */
    public function dashboard(Request $req, ?array $auth = null): void
    {
        $counts = [];
        $tables = ['accounts', 'characters', 'items', 'monster_templates', 'monster_spawns',
                   'zones', 'parties', 'instances', 'skill_templates'];
        foreach ($tables as $t) {
            $row = Database::fetch("SELECT COUNT(*) AS c FROM `$t`");
            $counts[$t] = $row ? (int)$row['c'] : 0;
        }
        Response::ok(['stats' => $counts]);
    }

    /** GET /api/admin/users */
    public function users(Request $req, ?array $auth = null): void
    {
        $limit  = max(1, min(200, (int)$req->input('limit', 100)));
        $offset = max(0, (int)$req->input('offset', 0));
        Response::ok(['users' => AccountRepository::all($limit, $offset)]);
    }

    /** PUT /api/admin/users/{id}/access-level {level} */
    public function setAccessLevel(Request $req, ?array $auth = null): void
    {
        $targetId = (int)($req->params['id'] ?? 0);
        $level    = (int)$req->input('level');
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

    /** GET /api/admin/world */
    public function world(Request $req, ?array $auth = null): void
    {
        Response::ok(['zones' => WorldRepository::zones()]);
    }

    /** GET /api/admin/monsters */
    public function monsters(Request $req, ?array $auth = null): void
    {
        $rows = Database::fetchAll(
            'SELECT monster_key, name, level, max_hp, damage, armor, xp_reward
             FROM monster_templates ORDER BY level'
        );
        Response::ok(['monsters' => $rows]);
    }

    /** GET /api/admin/items */
    public function items(Request $req, ?array $auth = null): void
    {
        $rows = Database::fetchAll(
            'SELECT template_key, name, item_type, equip_slot, level_req, rarity, vendor_value
             FROM item_templates ORDER BY level_req'
        );
        Response::ok(['items' => $rows]);
    }

    /** GET /api/admin/audit-log */
    public function auditLog(Request $req, ?array $auth = null): void
    {
        $limit = max(1, min(500, (int)$req->input('limit', 100)));
        Response::ok(['entries' => AuditRepository::recent($limit)]);
    }

    /** POST /api/admin/world/respawn */
    public function forceRespawn(Request $req, ?array $auth = null): void
    {
        $n = WorldRepository::respawnDue();
        AuditRepository::log((int)$auth['account_id'], 'admin.force_respawn', null,
            ['respawned' => $n], $req->ip());
        Response::ok(['respawned' => $n]);
    }

    /** POST /api/admin/world/seed — (re)seed world_data/ into DB. */
    public function seedWorldData(Request $req, ?array $auth = null): void
    {
        $results = \Aethermoor\Services\WorldDataService::importAll();
        AuditRepository::log((int)$auth['account_id'], 'admin.seed_world_data', null,
            $results, $req->ip());
        Response::ok(['seeded' => $results]);
    }

    // -------------------------------------------------------------------------
    //  Phase 2 — Skill Manager
    // -------------------------------------------------------------------------

    /** GET /api/admin/skills?class_key=&skill_type= */
    public function skills(Request $req, ?array $auth = null): void
    {
        $classKey  = $req->input('class_key');
        $skillType = $req->input('skill_type');
        $sql   = 'SELECT skill_key, name, skill_type, class_key, data FROM skill_templates WHERE 1=1';
        $params = [];
        if ($classKey) {
            $sql .= ' AND class_key = ?';
            $params[] = $classKey;
        }
        if ($skillType) {
            $sql .= ' AND skill_type = ?';
            $params[] = $skillType;
        }
        $sql .= ' ORDER BY name';
        Response::ok(['skills' => Database::fetchAll($sql, $params)]);
    }

    /** GET /api/admin/skills/{key} */
    public function skillDetail(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        $row = SkillRepository::template($key);
        if (!$row) {
            Response::error('not_found', "Skill '$key' not found", 404);
        }
        Response::ok(['skill' => $row]);
    }

    /** PUT /api/admin/skills/{key} {data} — update skill template data JSON */
    public function updateSkill(Request $req, ?array $auth = null): void
    {
        $key  = $req->params['key'] ?? '';
        $row  = SkillRepository::template($key);
        if (!$row) {
            Response::error('not_found', "Skill '$key' not found", 404);
        }
        $data = $req->input('data');
        if (!is_array($data)) {
            Response::error('invalid_data', 'data must be a JSON object', 422);
        }
        Database::run('UPDATE skill_templates SET data = ? WHERE skill_key = ?',
            [json_encode($data), $key]);
        AuditRepository::log((int)$auth['account_id'], 'admin.update_skill',
            "skill:$key", ['data' => $data], $req->ip());
        Response::ok(['updated' => $key]);
    }

    // -------------------------------------------------------------------------
    //  Phase 2 — Party Manager
    // -------------------------------------------------------------------------

    /** GET /api/admin/parties */
    public function parties(Request $req, ?array $auth = null): void
    {
        Response::ok(['parties' => PartyRepository::activeParties()]);
    }

    /** DELETE /api/admin/parties/{id} — admin disband */
    public function disbandParty(Request $req, ?array $auth = null): void
    {
        $id = (int)($req->params['id'] ?? 0);
        if (!PartyRepository::find($id)) {
            Response::error('not_found', 'Party not found', 404);
        }
        PartyRepository::disband($id);
        AuditRepository::log((int)$auth['account_id'], 'admin.disband_party',
            "party:$id", [], $req->ip());
        Response::ok(['disbanded' => $id]);
    }

    // -------------------------------------------------------------------------
    //  Phase 2 — Instance Manager
    // -------------------------------------------------------------------------

    /** GET /api/admin/instances */
    public function instances(Request $req, ?array $auth = null): void
    {
        Response::ok(['instances' => InstanceRepository::activeInstances()]);
    }

    /** DELETE /api/admin/instances/{id} — admin force-expire */
    public function expireInstance(Request $req, ?array $auth = null): void
    {
        $id = (int)($req->params['id'] ?? 0);
        if (!InstanceRepository::find($id)) {
            Response::error('not_found', 'Instance not found', 404);
        }
        InstanceRepository::expire($id);
        AuditRepository::log((int)$auth['account_id'], 'admin.expire_instance',
            "instance:$id", [], $req->ip());
        Response::ok(['expired' => $id]);
    }

    /** POST /api/admin/instances/cleanup — expire all stale instances */
    public function cleanInstances(Request $req, ?array $auth = null): void
    {
        $n = InstanceService::cleanExpired();
        AuditRepository::log((int)$auth['account_id'], 'admin.clean_instances',
            null, ['cleaned' => $n], $req->ip());
        Response::ok(['cleaned' => $n]);
    }

    // -------------------------------------------------------------------------
    //  Phase 2 — Loot Manager
    // -------------------------------------------------------------------------

    /** GET /api/admin/loot/{monster_key} — view a monster's loot table */
    public function lootTable(Request $req, ?array $auth = null): void
    {
        $key = $req->params['monster_key'] ?? '';
        $row = Database::fetch(
            'SELECT monster_key, name, loot_table FROM monster_templates WHERE monster_key = ? LIMIT 1',
            [$key]
        );
        if (!$row) {
            Response::error('not_found', "Monster '$key' not found", 404);
        }
        $table = is_string($row['loot_table'])
            ? json_decode($row['loot_table'], true)
            : ($row['loot_table'] ?? []);
        Response::ok(['monster_key' => $key, 'name' => $row['name'], 'loot_table' => $table]);
    }

    // -------------------------------------------------------------------------
    //  Phase 2 — Entity Manager (read-only zone/instance snapshot)
    // -------------------------------------------------------------------------

    /** GET /api/admin/entities/{zone_key}?instance_id= */
    public function entities(Request $req, ?array $auth = null): void
    {
        $zoneKey    = $req->params['zone_key'] ?? '';
        $instanceId = (int)($req->input('instance_id') ?? 0) ?: null;
        if (!$zoneKey) {
            Response::error('missing_field', 'zone_key is required', 422);
        }
        Response::ok([
            'zone_key'    => $zoneKey,
            'instance_id' => $instanceId,
            'entities'    => EntityService::snapshot($zoneKey, $instanceId),
        ]);
    }

    // -------------------------------------------------------------------------
    //  Logs (rich alias for audit-log, with filters)
    // -------------------------------------------------------------------------

    /** GET /api/admin/logs?adminId=&action=&from=&to=&search=&limit=&offset= */
    public function logs(Request $req, ?array $auth = null): void
    {
        $limit   = min(500, max(1, (int)$req->input('limit', 50)));
        $offset  = max(0, (int)$req->input('offset', 0));
        $adminId = (int)$req->input('adminId', 0) ?: null;
        $action  = $req->input('action');
        $from    = $req->input('from');
        $to      = $req->input('to');
        $search  = $req->input('search');

        $sql    = 'SELECT al.id, al.created_at AS timestamp, al.action, al.target,
                          al.detail AS details, al.ip AS ipAddress, a.username AS admin
                   FROM audit_logs al LEFT JOIN accounts a ON a.id = al.actor_id WHERE 1=1';
        $params = [];
        if ($adminId) { $sql .= ' AND al.actor_id = ?'; $params[] = $adminId; }
        if ($action)  { $sql .= ' AND al.action LIKE ?'; $params[] = "%$action%"; }
        if ($from)    { $sql .= ' AND al.created_at >= ?'; $params[] = $from; }
        if ($to)      { $sql .= ' AND al.created_at <= ?'; $params[] = $to; }
        if ($search)  { $sql .= ' AND (al.action LIKE ? OR al.target LIKE ?)'; $params[] = "%$search%"; $params[] = "%$search%"; }

        $countSql    = str_replace('SELECT al.id, al.created_at AS timestamp, al.action, al.target,
                          al.detail AS details, al.ip AS ipAddress, a.username AS admin', 'SELECT COUNT(*) AS c', $sql);
        $total       = (int)(Database::fetch($countSql, $params)['c'] ?? 0);

        $sql .= ' ORDER BY al.created_at DESC LIMIT ? OFFSET ?';
        $params[] = $limit;
        $params[] = $offset;
        $rows  = Database::fetchAll($sql, $params);

        foreach ($rows as &$r) {
            $r['details']   = $r['details'] ? json_decode($r['details'], true) : null;
            $r['requestId'] = null;
        }
        unset($r);

        Response::ok(['logs' => $rows, 'total' => $total]);
    }

    /** GET /api/admin/logs/stream?limit=10 */
    public function logsStream(Request $req, ?array $auth = null): void
    {
        $limit = min(50, max(1, (int)$req->input('limit', 10)));
        $rows  = Database::fetchAll(
            'SELECT al.id, al.created_at AS timestamp, al.action, al.target,
                    al.detail AS details, al.ip AS ipAddress, a.username AS admin
             FROM audit_logs al LEFT JOIN accounts a ON a.id = al.actor_id
             ORDER BY al.created_at DESC LIMIT ?',
            [$limit]
        );
        foreach ($rows as &$r) {
            $r['details']   = $r['details'] ? json_decode($r['details'], true) : null;
            $r['requestId'] = null;
        }
        unset($r);
        Response::ok(['logs' => array_reverse($rows)]);
    }

    // -------------------------------------------------------------------------
    //  Notifications
    // -------------------------------------------------------------------------

    /** GET /api/admin/notifications */
    public function notifications(Request $req, ?array $auth = null): void
    {
        $openBugs = (int)(Database::fetch(
            "SELECT COUNT(*) AS c FROM bug_reports WHERE status NOT IN ('resolved','closed')"
        )['c'] ?? 0);
        Response::ok(['count' => $openBugs, 'bugs' => $openBugs]);
    }

    // -------------------------------------------------------------------------
    //  Phase 2 — Version Manager
    // -------------------------------------------------------------------------

    /** GET /api/admin/version — schema version and build info */
    public function version(Request $req, ?array $auth = null): void
    {
        $versions = Database::fetchAll(
            'SELECT version, description, applied_at FROM schema_version ORDER BY version'
        );
        $latest = !empty($versions) ? end($versions) : null;
        Response::ok([
            'schema_version' => $latest ? (int)$latest['version'] : 0,
            'applied_at'     => $latest ? $latest['applied_at'] : null,
            'history'        => $versions,
            'php_version'    => PHP_VERSION,
        ]);
    }
}
