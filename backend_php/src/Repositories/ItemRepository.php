<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Item templates, instances, inventory placement, and equipment. */
final class ItemRepository
{
    public static function template(string $key): ?array
    {
        return Database::fetch('SELECT * FROM item_templates WHERE template_key = ? LIMIT 1', [$key]);
    }

    /** Create an item instance owned by a character. */
    public static function createInstance(string $templateKey, int $ownerId, int $qty = 1, ?array $rolled = null, string $rarity = 'common'): int
    {
        return Database::insert(
            'INSERT INTO items (template_key, owner_id, quantity, rolled_stats, rarity)
             VALUES (?, ?, ?, ?, ?)',
            [$templateKey, $ownerId, $qty, $rolled ? json_encode($rolled) : null, $rarity]
        );
    }

    public static function instance(int $itemId): ?array
    {
        return Database::fetch(
            'SELECT i.*, t.name, t.item_type, t.equip_slot, t.base_stats, t.level_req
             FROM items i JOIN item_templates t ON t.template_key = i.template_key
             WHERE i.id = ? LIMIT 1',
            [$itemId]
        );
    }

    /** Place an item into the first free backpack slot. */
    public static function addToInventory(int $characterId, int $itemId, int $bagSize = 40): int
    {
        return Database::transaction(function () use ($characterId, $itemId, $bagSize) {
            $used = Database::fetchAll('SELECT slot_index FROM inventory WHERE character_id = ?', [$characterId]);
            $taken = array_column($used, 'slot_index');
            for ($slot = 0; $slot < $bagSize; $slot++) {
                if (!in_array($slot, $taken, false)) {
                    Database::run('INSERT INTO inventory (character_id, slot_index, item_id) VALUES (?, ?, ?)',
                        [$characterId, $slot, $itemId]);
                    return $slot;
                }
            }
            return -1; // bag full
        });
    }

    public static function inventory(int $characterId): array
    {
        return Database::fetchAll(
            'SELECT inv.slot_index, i.id AS item_id, i.template_key, i.quantity, i.rarity,
                    t.name, t.item_type, t.equip_slot, t.base_stats, i.rolled_stats
             FROM inventory inv
             JOIN items i ON i.id = inv.item_id
             JOIN item_templates t ON t.template_key = i.template_key
             WHERE inv.character_id = ? ORDER BY inv.slot_index',
            [$characterId]
        );
    }

    public static function equipment(int $characterId): array
    {
        return Database::fetchAll(
            'SELECT e.equip_slot, i.id AS item_id, i.template_key, i.rarity,
                    t.name, t.base_stats, i.rolled_stats
             FROM equipment e
             JOIN items i ON i.id = e.item_id
             JOIN item_templates t ON t.template_key = i.template_key
             WHERE e.character_id = ?',
            [$characterId]
        );
    }

    public static function inventorySlotOfItem(int $characterId, int $itemId): ?array
    {
        return Database::fetch(
            'SELECT slot_index FROM inventory WHERE character_id = ? AND item_id = ? LIMIT 1',
            [$characterId, $itemId]
        );
    }

    /** Move item from backpack into an equip slot (atomic). */
    public static function equip(int $characterId, int $itemId, string $slot): void
    {
        Database::transaction(function () use ($characterId, $itemId, $slot) {
            // Unequip anything currently in that slot back to the bag.
            $current = Database::fetch('SELECT item_id FROM equipment WHERE character_id = ? AND equip_slot = ?',
                [$characterId, $slot]);
            Database::run('DELETE FROM inventory WHERE character_id = ? AND item_id = ?', [$characterId, $itemId]);
            Database::run('DELETE FROM equipment WHERE character_id = ? AND equip_slot = ?', [$characterId, $slot]);
            Database::run('INSERT INTO equipment (character_id, equip_slot, item_id) VALUES (?, ?, ?)',
                [$characterId, $slot, $itemId]);
            if ($current) {
                self::addToInventory($characterId, (int)$current['item_id']);
            }
        });
    }

    public static function unequip(int $characterId, string $slot): bool
    {
        return Database::transaction(function () use ($characterId, $slot) {
            $row = Database::fetch('SELECT item_id FROM equipment WHERE character_id = ? AND equip_slot = ?',
                [$characterId, $slot]);
            if (!$row) {
                return false;
            }
            Database::run('DELETE FROM equipment WHERE character_id = ? AND equip_slot = ?', [$characterId, $slot]);
            self::addToInventory($characterId, (int)$row['item_id']);
            return true;
        });
    }
}
