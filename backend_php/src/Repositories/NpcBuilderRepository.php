<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** DB-backed NPC templates, dialogues, shops, and factions for the NPC builder. */
final class NpcBuilderRepository
{
    // ─── NPC Templates ────────────────────────────────────────────────────────

    public static function allNpcs(?string $status = null, ?string $zoneKey = null): array
    {
        $where  = [];
        $params = [];
        if ($status !== null) {
            $where[] = 'status = ?';
            $params[] = $status;
        }
        if ($zoneKey !== null) {
            $where[] = 'zone_key = ?';
            $params[] = $zoneKey;
        }
        $sql = 'SELECT * FROM npc_templates';
        if ($where) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY name';
        return Database::fetchAll($sql, $params);
    }

    public static function findNpc(string $npcKey): ?array
    {
        return Database::fetch('SELECT * FROM npc_templates WHERE npc_key = ? LIMIT 1', [$npcKey]);
    }

    public static function createNpc(array $data): int
    {
        return Database::insert(
            'INSERT INTO npc_templates
             (npc_key, name, zone_key, npc_type, level, faction_key,
              dialogue_key, shop_key, pos_x, pos_y, status, data_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $data['npc_key'], $data['name'], $data['zone_key'] ?? null,
                $data['npc_type'] ?? 'generic', (int)($data['level'] ?? 1),
                $data['faction_key'] ?? null, $data['dialogue_key'] ?? null,
                $data['shop_key'] ?? null,
                (int)($data['pos_x'] ?? 0), (int)($data['pos_y'] ?? 0),
                $data['status'] ?? 'published',
                isset($data['data']) ? json_encode($data['data']) : null,
            ]
        );
    }

    public static function updateNpc(string $npcKey, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['name', 'zone_key', 'npc_type', 'level', 'faction_key',
                  'dialogue_key', 'shop_key', 'pos_x', 'pos_y', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (array_key_exists('data', $data)) {
            $fields[] = 'data_json = ?';
            $params[] = json_encode($data['data']);
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $npcKey;
        Database::run('UPDATE npc_templates SET ' . implode(', ', $fields) . ' WHERE npc_key = ?', $params);
    }

    public static function deleteNpc(string $npcKey): void
    {
        Database::run('DELETE FROM npc_templates WHERE npc_key = ?', [$npcKey]);
    }

    // ─── Dialogues ────────────────────────────────────────────────────────────

    public static function allDialogues(): array
    {
        return Database::fetchAll('SELECT id, dialogue_key, npc_key, name, status FROM dialogue_trees ORDER BY name');
    }

    public static function findDialogue(string $dialogueKey): ?array
    {
        $row = Database::fetch('SELECT * FROM dialogue_trees WHERE dialogue_key = ? LIMIT 1', [$dialogueKey]);
        if ($row && is_string($row['nodes_json'])) {
            $row['nodes'] = json_decode($row['nodes_json'], true) ?? [];
            unset($row['nodes_json']);
        }
        return $row;
    }

    public static function createDialogue(array $data): int
    {
        return Database::insert(
            'INSERT INTO dialogue_trees (dialogue_key, npc_key, name, nodes_json, status)
             VALUES (?, ?, ?, ?, ?)',
            [
                $data['dialogue_key'], $data['npc_key'] ?? null, $data['name'],
                json_encode($data['nodes'] ?? []), $data['status'] ?? 'published',
            ]
        );
    }

    public static function updateDialogue(string $dialogueKey, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['npc_key', 'name', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (array_key_exists('nodes', $data)) {
            $fields[] = 'nodes_json = ?';
            $params[] = json_encode($data['nodes']);
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $dialogueKey;
        Database::run('UPDATE dialogue_trees SET ' . implode(', ', $fields) . ' WHERE dialogue_key = ?', $params);
    }

    public static function deleteDialogue(string $dialogueKey): void
    {
        Database::run('DELETE FROM dialogue_trees WHERE dialogue_key = ?', [$dialogueKey]);
    }

    // ─── Shops ────────────────────────────────────────────────────────────────

    public static function allShops(): array
    {
        return Database::fetchAll('SELECT * FROM shops ORDER BY name');
    }

    public static function findShop(string $shopKey): ?array
    {
        $shop = Database::fetch('SELECT * FROM shops WHERE shop_key = ? LIMIT 1', [$shopKey]);
        if ($shop) {
            $shop['items'] = Database::fetchAll(
                'SELECT si.*, t.name, t.item_type
                 FROM shop_items si
                 JOIN item_templates t ON t.template_key = si.template_key
                 WHERE si.shop_key = ? ORDER BY si.sort_order, t.name',
                [$shopKey]
            );
        }
        return $shop;
    }

    public static function createShop(array $data): int
    {
        return Database::insert(
            'INSERT INTO shops (shop_key, name, npc_key, status) VALUES (?, ?, ?, ?)',
            [$data['shop_key'], $data['name'], $data['npc_key'] ?? null, $data['status'] ?? 'published']
        );
    }

    public static function updateShop(string $shopKey, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['name', 'npc_key', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $shopKey;
        Database::run('UPDATE shops SET ' . implode(', ', $fields) . ' WHERE shop_key = ?', $params);
    }

    public static function deleteShop(string $shopKey): void
    {
        Database::run('DELETE FROM shop_items WHERE shop_key = ?', [$shopKey]);
        Database::run('DELETE FROM shops WHERE shop_key = ?', [$shopKey]);
    }

    public static function addShopItem(string $shopKey, string $templateKey, int $buyPrice,
                                       int $sellPrice = 0, ?int $stockQty = null, int $sortOrder = 0): int
    {
        return Database::insert(
            'INSERT INTO shop_items (shop_key, template_key, buy_price, sell_price, stock_qty, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE buy_price = VALUES(buy_price),
               sell_price = VALUES(sell_price), stock_qty = VALUES(stock_qty)',
            [$shopKey, $templateKey, $buyPrice, $sellPrice, $stockQty, $sortOrder]
        );
    }

    public static function removeShopItem(string $shopKey, string $templateKey): void
    {
        Database::run(
            'DELETE FROM shop_items WHERE shop_key = ? AND template_key = ?',
            [$shopKey, $templateKey]
        );
    }

    // ─── Factions ─────────────────────────────────────────────────────────────

    public static function allFactions(?string $status = null): array
    {
        if ($status) {
            return Database::fetchAll(
                'SELECT * FROM factions WHERE status = ? ORDER BY name', [$status]
            );
        }
        return Database::fetchAll('SELECT * FROM factions ORDER BY name');
    }

    public static function findFaction(string $factionKey): ?array
    {
        return Database::fetch('SELECT * FROM factions WHERE faction_key = ? LIMIT 1', [$factionKey]);
    }

    public static function createFaction(array $data): int
    {
        return Database::insert(
            'INSERT INTO factions (faction_key, name, description, status) VALUES (?, ?, ?, ?)',
            [$data['faction_key'], $data['name'], $data['description'] ?? null, $data['status'] ?? 'published']
        );
    }

    public static function updateFaction(string $factionKey, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['name', 'description', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $factionKey;
        Database::run('UPDATE factions SET ' . implode(', ', $fields) . ' WHERE faction_key = ?', $params);
    }

    public static function deleteFaction(string $factionKey): void
    {
        Database::run('DELETE FROM factions WHERE faction_key = ?', [$factionKey]);
    }
}
