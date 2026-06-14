<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;

final class AdminCharacterController
{
    /** GET /api/admin/characters?class=&zone=&search=&limit=&offset= */
    public function index(Request $req, ?array $auth = null): void
    {
        $limit  = min(200, max(1, (int)$req->input('limit', 100)));
        $offset = max(0, (int)$req->input('offset', 0));
        $class  = $req->input('class');
        $zone   = $req->input('zone');
        $search = $req->input('search');

        $sql    = 'SELECT c.id, c.name, c.class_key AS class, c.level, c.zone_key AS zone,
                          c.is_dead, c.last_played, a.username AS owner,
                          (SELECT 1 FROM sessions s WHERE s.account_id = c.account_id
                           AND s.revoked = 0 AND s.last_seen >= DATE_SUB(NOW(), INTERVAL 15 MINUTE)
                           LIMIT 1) AS isOnline
                   FROM characters c
                   JOIN accounts a ON a.id = c.account_id
                   WHERE 1=1';
        $params = [];

        if ($class) {
            $sql .= ' AND c.class_key = ?';
            $params[] = $class;
        }
        if ($zone) {
            $sql .= ' AND c.zone_key = ?';
            $params[] = $zone;
        }
        if ($search) {
            $sql .= ' AND (c.name LIKE ? OR a.username LIKE ?)';
            $params[] = "%$search%";
            $params[] = "%$search%";
        }
        $sql .= ' ORDER BY c.level DESC, c.name LIMIT ? OFFSET ?';
        $params[] = $limit;
        $params[] = $offset;

        $rows = Database::fetchAll($sql, $params);
        $chars = array_map(fn($r) => [
            'id'             => (int)$r['id'],
            'name'           => $r['name'],
            'class'          => $r['class'],
            'level'          => (int)$r['level'],
            'owner'          => $r['owner'],
            'zone'           => $r['zone'],
            'playtimeMinutes'=> 0,
            'deathCount'     => 0,
            'isOnline'       => (bool)$r['isOnline'],
        ], $rows);

        Response::ok(['characters' => $chars]);
    }

    /** GET /api/admin/characters/classes */
    public function classes(Request $req, ?array $auth = null): void
    {
        $rows    = Database::fetchAll('SELECT DISTINCT class_key FROM characters ORDER BY class_key');
        $classes = array_column($rows, 'class_key');
        Response::ok(['classes' => $classes]);
    }

    /** GET /api/admin/characters/{id} */
    public function show(Request $req, ?array $auth = null): void
    {
        $id  = (int)($req->params['id'] ?? 0);
        $row = Database::fetch(
            'SELECT c.*, a.username AS owner_name FROM characters c JOIN accounts a ON a.id = c.account_id WHERE c.id = ?',
            [$id]
        );
        if (!$row) {
            Response::error('not_found', 'Character not found', 404);
        }

        $inv  = Database::fetchAll('SELECT * FROM inventory WHERE character_id = ?', [$id]);
        $equip = Database::fetchAll('SELECT * FROM equipment WHERE character_id = ?', [$id]);

        Response::ok([
            'character' => [
                'id'        => (int)$row['id'],
                'name'      => $row['name'],
                'class'     => $row['class_key'],
                'level'     => (int)$row['level'],
                'owner'     => $row['owner_name'],
                'zone'      => $row['zone_key'],
                'stats'     => [
                    'strength'     => (int)$row['strength'],
                    'dexterity'    => (int)$row['dexterity'],
                    'intelligence' => (int)$row['intelligence'],
                    'vitality'     => (int)$row['vitality'],
                    'hp'           => (int)$row['hp'],
                    'max_hp'       => (int)$row['max_hp'],
                    'mana'         => (int)$row['mana'],
                    'max_mana'     => (int)$row['max_mana'],
                    'experience'   => (int)$row['experience'],
                    'gold'         => (int)$row['gold'],
                ],
                'equipment' => $equip ?: [],
                'inventory' => $inv   ?: [],
                'skillTree' => [],
            ],
        ]);
    }

    /** PUT /api/admin/characters/{id}/stats */
    public function updateStats(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $stats  = $req->input('stats') ?? [];
        $reason = $req->input('reason', 'Admin adjustment');

        $allowed = ['strength', 'dexterity', 'intelligence', 'vitality', 'hp', 'max_hp', 'mana', 'max_mana', 'experience', 'gold', 'level'];
        $sets    = [];
        $params  = [];
        foreach ($allowed as $field) {
            if (isset($stats[$field])) {
                $sets[]   = "`$field` = ?";
                $params[] = (int)$stats[$field];
            }
        }
        if (empty($sets)) {
            Response::error('missing_field', 'No valid stat fields provided', 422);
        }
        $params[] = $id;
        Database::run('UPDATE characters SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
        AuditRepository::log((int)$auth['account_id'], 'admin.update_char_stats', "character:$id", ['reason' => $reason], $req->ip());
        Response::ok(['updated' => $id]);
    }

    /** POST /api/admin/characters/{id}/teleport */
    public function teleport(Request $req, ?array $auth = null): void
    {
        $id   = (int)($req->params['id'] ?? 0);
        $zone = $req->input('zone', 'whispering_woods');
        Database::run('UPDATE characters SET zone_key = ?, pos_x = 0, pos_y = 0 WHERE id = ?', [$zone, $id]);
        AuditRepository::log((int)$auth['account_id'], 'admin.teleport_char', "character:$id", ['zone' => $zone], $req->ip());
        Response::ok(['teleported' => $id, 'zone' => $zone]);
    }

    /** POST /api/admin/characters/{id}/reset-skills */
    public function resetSkills(Request $req, ?array $auth = null): void
    {
        $id = (int)($req->params['id'] ?? 0);
        Database::run('DELETE FROM character_skills WHERE character_id = ?', [$id]);
        AuditRepository::log((int)$auth['account_id'], 'admin.reset_char_skills', "character:$id", [], $req->ip());
        Response::ok(['reset' => $id]);
    }

    /** GET /api/admin/characters/{id}/deaths */
    public function deaths(Request $req, ?array $auth = null): void
    {
        Response::ok(['deaths' => []]);
    }

    /** GET /api/admin/characters/{id}/combat */
    public function combat(Request $req, ?array $auth = null): void
    {
        Response::ok([
            'combat' => [
                'totalKills' => 0, 'totalDeaths' => 0, 'kdRatio' => 0,
                'totalDamageDealt' => 0, 'totalDamageTaken' => 0,
                'highestHit' => 0, 'bossKills' => 0, 'pvpKills' => 0, 'pvpDeaths' => 0,
            ],
        ]);
    }

    /** POST /api/admin/characters/{id}/items */
    public function addItem(Request $req, ?array $auth = null): void
    {
        $id      = (int)($req->params['id'] ?? 0);
        $itemKey = $req->input('itemId') ?? '';
        $qty     = max(1, (int)$req->input('quantity', 1));

        $template = Database::fetch('SELECT * FROM item_templates WHERE template_key = ?', [$itemKey]);
        if (!$template) {
            Response::error('not_found', "Item template '$itemKey' not found", 404);
        }
        for ($i = 0; $i < $qty; $i++) {
            Database::run(
                'INSERT INTO inventory (character_id, template_key, quantity, slot) VALUES (?, ?, 1, NULL)',
                [$id, $itemKey]
            );
        }
        AuditRepository::log((int)$auth['account_id'], 'admin.add_item', "character:$id", ['item' => $itemKey, 'qty' => $qty], $req->ip());
        Response::ok(['added' => $itemKey, 'quantity' => $qty]);
    }

    /** DELETE /api/admin/characters/{id}/items/{index} */
    public function removeItem(Request $req, ?array $auth = null): void
    {
        $id    = (int)($req->params['id'] ?? 0);
        $index = (int)($req->params['index'] ?? 0);
        Database::run('DELETE FROM inventory WHERE character_id = ? LIMIT 1 OFFSET ' . $index, [$id]);
        AuditRepository::log((int)$auth['account_id'], 'admin.remove_item', "character:$id", ['index' => $index], $req->ip());
        Response::ok(['removed' => true]);
    }
}
