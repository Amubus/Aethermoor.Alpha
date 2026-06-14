<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Instance and instance spawn persistence. */
final class InstanceRepository
{
    public static function find(int $id): ?array
    {
        return Database::fetch('SELECT * FROM instances WHERE id = ? LIMIT 1', [$id]);
    }

    public static function findActive(int $id): ?array
    {
        return Database::fetch(
            'SELECT * FROM instances WHERE id = ? AND is_active = 1 AND expires_at > NOW() LIMIT 1',
            [$id]
        );
    }

    public static function findPartyInstance(int $partyId, string $zoneKey): ?array
    {
        return Database::fetch(
            'SELECT * FROM instances WHERE party_id = ? AND zone_key = ? AND is_active = 1 AND expires_at > NOW() LIMIT 1',
            [$partyId, $zoneKey]
        );
    }

    public static function create(string $zoneKey, string $type, ?int $partyId, int $lifetimeSeconds = 7200): int
    {
        return Database::insert(
            'INSERT INTO instances (zone_key, instance_type, party_id, expires_at)
             VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))',
            [$zoneKey, $type, $partyId, $lifetimeSeconds]
        );
    }

    public static function expire(int $id): void
    {
        Database::run(
            'UPDATE instances SET is_active = 0 WHERE id = ?',
            [$id]
        );
    }

    public static function markBossKilled(int $id): void
    {
        Database::run('UPDATE instances SET boss_killed = 1 WHERE id = ?', [$id]);
    }

    /** Clean up instances whose expiry time has passed. Returns count cleaned. */
    public static function cleanExpired(): int
    {
        $stmt = Database::run(
            'UPDATE instances SET is_active = 0 WHERE is_active = 1 AND expires_at <= NOW()'
        );
        return $stmt->rowCount();
    }

    // --- Instance spawns ---

    public static function createSpawn(int $instanceId, string $monsterKey, int $x, int $y,
                                       int $hp, bool $isBoss = false): int
    {
        return Database::insert(
            'INSERT INTO instance_spawns (instance_id, monster_key, pos_x, pos_y, current_hp, max_hp, is_alive, is_boss)
             VALUES (?, ?, ?, ?, ?, ?, 1, ?)',
            [$instanceId, $monsterKey, $x, $y, $hp, $hp, $isBoss ? 1 : 0]
        );
    }

    public static function aliveSpawns(int $instanceId): array
    {
        return Database::fetchAll(
            'SELECT s.*, t.name, t.level, t.max_hp AS template_max_hp, t.damage, t.armor,
                    t.xp_reward, t.gold_min, t.gold_max, t.loot_table, t.resistances
             FROM instance_spawns s
             JOIN monster_templates t ON t.monster_key = s.monster_key
             WHERE s.instance_id = ? AND s.is_alive = 1
             ORDER BY s.is_boss DESC, t.level',
            [$instanceId]
        );
    }

    public static function spawn(int $spawnId): ?array
    {
        return Database::fetch(
            'SELECT s.*, t.name, t.level, t.max_hp AS template_max_hp, t.damage, t.armor,
                    t.xp_reward, t.gold_min, t.gold_max, t.loot_table, t.resistances
             FROM instance_spawns s
             JOIN monster_templates t ON t.monster_key = s.monster_key
             WHERE s.id = ? LIMIT 1',
            [$spawnId]
        );
    }

    public static function damageSpawn(int $spawnId, int $newHp): void
    {
        Database::run('UPDATE instance_spawns SET current_hp = ? WHERE id = ?', [$newHp, $spawnId]);
    }

    public static function killSpawn(int $spawnId): void
    {
        Database::run(
            'UPDATE instance_spawns SET is_alive = 0, current_hp = 0, killed_at = NOW() WHERE id = ?',
            [$spawnId]
        );
    }

    public static function allAlive(int $instanceId): bool
    {
        $row = Database::fetch(
            'SELECT COUNT(*) AS c FROM instance_spawns WHERE instance_id = ? AND is_alive = 1',
            [$instanceId]
        );
        return $row && (int)$row['c'] > 0;
    }

    public static function bossAlive(int $instanceId): bool
    {
        $row = Database::fetch(
            'SELECT COUNT(*) AS c FROM instance_spawns WHERE instance_id = ? AND is_boss = 1 AND is_alive = 1',
            [$instanceId]
        );
        return $row && (int)$row['c'] > 0;
    }

    public static function activeInstances(): array
    {
        return Database::fetchAll(
            'SELECT i.id, i.zone_key, i.instance_type, i.party_id, i.created_at, i.expires_at,
                    i.boss_killed,
                    COUNT(s.id) AS total_spawns,
                    SUM(s.is_alive) AS alive_spawns
             FROM instances i
             LEFT JOIN instance_spawns s ON s.instance_id = i.id
             WHERE i.is_active = 1 AND i.expires_at > NOW()
             GROUP BY i.id
             ORDER BY i.created_at DESC
             LIMIT 100'
        );
    }

    // --- Ground items ---

    public static function dropItem(int $itemId, ?string $zoneKey, ?int $instanceId,
                                    int $x, int $y, ?int $droppedBy, int $expireSeconds = 300): int
    {
        return Database::insert(
            'INSERT INTO ground_items (item_id, zone_key, instance_id, pos_x, pos_y, dropped_by, expires_at)
             VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))',
            [$itemId, $zoneKey, $instanceId, $x, $y, $droppedBy, $expireSeconds]
        );
    }

    public static function groundItems(string $zoneKey, ?int $instanceId): array
    {
        if ($instanceId) {
            return Database::fetchAll(
                'SELECT gi.*, it.template_key, it.rarity, t.name, t.item_type
                 FROM ground_items gi
                 JOIN items it ON it.id = gi.item_id
                 JOIN item_templates t ON t.template_key = it.template_key
                 WHERE gi.instance_id = ? AND gi.expires_at > NOW()
                 ORDER BY gi.id',
                [$instanceId]
            );
        }
        return Database::fetchAll(
            'SELECT gi.*, it.template_key, it.rarity, t.name, t.item_type
             FROM ground_items gi
             JOIN items it ON it.id = gi.item_id
             JOIN item_templates t ON t.template_key = it.template_key
             WHERE gi.zone_key = ? AND gi.instance_id IS NULL AND gi.expires_at > NOW()
             ORDER BY gi.id',
            [$zoneKey]
        );
    }

    public static function pickupItem(int $groundItemId, int $characterId): ?array
    {
        return Database::fetch(
            'SELECT gi.item_id FROM ground_items gi WHERE gi.id = ? AND gi.expires_at > NOW() LIMIT 1',
            [$groundItemId]
        );
    }

    public static function removeGroundItem(int $groundItemId): void
    {
        Database::run('DELETE FROM ground_items WHERE id = ?', [$groundItemId]);
    }

    public static function cleanExpiredGroundItems(): int
    {
        $rows = Database::fetchAll(
            'SELECT gi.item_id FROM ground_items gi WHERE gi.expires_at <= NOW()'
        );
        if (empty($rows)) {
            return 0;
        }
        Database::run('DELETE FROM ground_items WHERE expires_at <= NOW()');
        foreach ($rows as $row) {
            Database::run('DELETE FROM items WHERE id = ? AND owner_id IS NULL', [(int)$row['item_id']]);
        }
        return count($rows);
    }
}
