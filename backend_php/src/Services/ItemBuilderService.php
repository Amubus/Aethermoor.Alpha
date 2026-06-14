<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\AuditRepository;

/** Item template creation, affix editor, drop assignment, clone, and approval workflow. */
final class ItemBuilderService
{
    private const EQUIP_SLOTS = [
        'head', 'chest', 'hands', 'legs', 'feet', 'main_hand',
        'off_hand', 'ring', 'amulet', 'belt',
    ];
    private const ITEM_TYPES = [
        'weapon', 'armor', 'accessory', 'consumable', 'material', 'quest', 'misc',
    ];

    // ─── CRUD ─────────────────────────────────────────────────────────────────

    public static function create(array $data, int $actorId): array
    {
        if (empty($data['template_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'template_key and name are required');
        }
        if (Database::fetch('SELECT 1 FROM item_templates WHERE template_key = ? LIMIT 1', [$data['template_key']])) {
            return self::err('duplicate_key', "Item '{$data['template_key']}' already exists");
        }
        if (isset($data['item_type']) && !in_array($data['item_type'], self::ITEM_TYPES, true)) {
            return self::err('invalid_item_type', 'Valid types: ' . implode(', ', self::ITEM_TYPES));
        }
        if (isset($data['equip_slot']) && $data['equip_slot'] !== null
                && !in_array($data['equip_slot'], self::EQUIP_SLOTS, true)) {
            return self::err('invalid_equip_slot', 'Valid slots: ' . implode(', ', self::EQUIP_SLOTS));
        }
        Database::run(
            'INSERT INTO item_templates
             (template_key, name, item_type, equip_slot, base_stats, level_req, vendor_value, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $data['template_key'], $data['name'],
                $data['item_type'] ?? 'misc', $data['equip_slot'] ?? null,
                isset($data['base_stats']) ? json_encode($data['base_stats']) : null,
                (int)($data['level_req'] ?? 1), (int)($data['vendor_value'] ?? $data['value'] ?? 0),
                $data['status'] ?? 'draft',
            ]
        );
        ContentVersioningService::draft('item', $data['template_key'], $data, $actorId, 'Initial creation');
        AuditRepository::log($actorId, 'item.create', $data['template_key'], $data, '');
        return ['ok' => true, 'item' => self::findFull($data['template_key'])];
    }

    public static function update(string $templateKey, array $data, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM item_templates WHERE template_key = ? LIMIT 1', [$templateKey])) {
            return self::err('not_found', "Item '$templateKey' not found");
        }
        $sets   = [];
        $params = [];
        foreach (['name', 'item_type', 'equip_slot', 'level_req', 'vendor_value', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $sets[]   = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (array_key_exists('base_stats', $data)) {
            $sets[]   = 'base_stats = ?';
            $params[] = is_array($data['base_stats']) ? json_encode($data['base_stats']) : $data['base_stats'];
        }
        if ($sets) {
            $params[] = $templateKey;
            Database::run('UPDATE item_templates SET ' . implode(', ', $sets) . ' WHERE template_key = ?', $params);
        }
        AuditRepository::log($actorId, 'item.update', $templateKey, $data, '');
        return ['ok' => true, 'item' => self::findFull($templateKey)];
    }

    public static function delete(string $templateKey, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM item_templates WHERE template_key = ? LIMIT 1', [$templateKey])) {
            return self::err('not_found', "Item '$templateKey' not found");
        }
        Database::run('DELETE FROM item_templates WHERE template_key = ?', [$templateKey]);
        AuditRepository::log($actorId, 'item.delete', $templateKey, [], '');
        return ['ok' => true, 'deleted' => $templateKey];
    }

    public static function clone(string $sourceKey, string $newKey, string $newName, int $actorId): array
    {
        $src = Database::fetch('SELECT * FROM item_templates WHERE template_key = ? LIMIT 1', [$sourceKey]);
        if (!$src) {
            return self::err('not_found', "Item '$sourceKey' not found");
        }
        if (Database::fetch('SELECT 1 FROM item_templates WHERE template_key = ? LIMIT 1', [$newKey])) {
            return self::err('duplicate_key', "Item '$newKey' already exists");
        }
        Database::run(
            'INSERT INTO item_templates
             (template_key, name, item_type, equip_slot, base_stats, level_req, vendor_value, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [$newKey, $newName, $src['item_type'], $src['equip_slot'],
             $src['base_stats'], $src['level_req'], $src['vendor_value'] ?? 0, 'draft']
        );
        AuditRepository::log($actorId, 'item.clone', $newKey, ['source' => $sourceKey], '');
        return ['ok' => true, 'item' => self::findFull($newKey)];
    }

    public static function publish(string $templateKey, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM item_templates WHERE template_key = ? LIMIT 1', [$templateKey])) {
            return self::err('not_found', "Item '$templateKey' not found");
        }
        Database::run("UPDATE item_templates SET status = 'published' WHERE template_key = ?", [$templateKey]);
        AuditRepository::log($actorId, 'item.publish', $templateKey, [], '');
        return ['ok' => true, 'item' => self::findFull($templateKey)];
    }

    // ─── Affix Editor ─────────────────────────────────────────────────────────

    /**
     * View affix pools for an item type from world_data.
     * Returns a merged view of world_data + game_data_mined affix pools.
     */
    public static function affixPool(string $itemType): array
    {
        $expanded = ContentService::load('items/item_system_expanded.json');
        $pools    = ($expanded['affix_pools'] ?? [])[$itemType] ?? [];

        $minedPath = dirname(__DIR__, 3) . '/game_data_mined/Items/item_modifiers.json';
        $mined     = [];
        if (file_exists($minedPath)) {
            $raw = json_decode(file_get_contents($minedPath), true) ?? [];
            foreach (($raw['prefixes'] ?? []) as $m) {
                if (!isset($m['item_types']) || in_array($itemType, (array)$m['item_types'], true)) {
                    $mined[] = array_merge($m, ['source' => 'mined', 'affix_type' => 'prefix']);
                }
            }
            foreach (($raw['suffixes'] ?? []) as $m) {
                if (!isset($m['item_types']) || in_array($itemType, (array)$m['item_types'], true)) {
                    $mined[] = array_merge($m, ['source' => 'mined', 'affix_type' => 'suffix']);
                }
            }
        }
        return ['item_type' => $itemType, 'world_data_pool' => $pools, 'mined_pool' => $mined];
    }

    /**
     * Assign drop of this item to a monster's loot table.
     * Adds or updates the entry in monster_templates.loot_table JSON.
     */
    public static function assignDrop(string $templateKey, string $monsterKey, float $chance, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM item_templates WHERE template_key = ? LIMIT 1', [$templateKey])) {
            return self::err('not_found', "Item '$templateKey' not found");
        }
        $tpl = Database::fetch('SELECT loot_table FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey]);
        if (!$tpl) {
            return self::err('not_found', "Monster '$monsterKey' not found");
        }
        $table  = json_decode((string)($tpl['loot_table'] ?? '{}'), true) ?? [];
        $drops  = $table['drops'] ?? [];
        $found  = false;
        foreach ($drops as &$d) {
            if (($d['template_key'] ?? '') === $templateKey) {
                $d['chance'] = $chance;
                $found = true;
                break;
            }
        }
        unset($d);
        if (!$found) {
            $drops[] = ['template_key' => $templateKey, 'chance' => $chance];
        }
        $table['drops'] = $drops;
        Database::run(
            'UPDATE monster_templates SET loot_table = ? WHERE monster_key = ?',
            [json_encode($table), $monsterKey]
        );
        AuditRepository::log($actorId, 'item.drop_assign', $templateKey,
            ['monster_key' => $monsterKey, 'chance' => $chance], '');
        return ['ok' => true, 'template_key' => $templateKey, 'monster_key' => $monsterKey, 'chance' => $chance];
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private static function findFull(string $templateKey): ?array
    {
        $row = Database::fetch('SELECT * FROM item_templates WHERE template_key = ? LIMIT 1', [$templateKey]);
        if ($row && isset($row['base_stats']) && is_string($row['base_stats'])) {
            $row['base_stats'] = json_decode($row['base_stats'], true) ?? [];
        }
        return $row;
    }

    private static function err(string $code, string $msg): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $msg];
    }
}
