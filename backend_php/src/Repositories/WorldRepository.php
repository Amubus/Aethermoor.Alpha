<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Zones, monster templates, and live monster spawns. */
final class WorldRepository
{
    public static function zone(string $key): ?array
    {
        return Database::fetch('SELECT * FROM zones WHERE zone_key = ? LIMIT 1', [$key]);
    }

    public static function zones(): array
    {
        return Database::fetchAll('SELECT zone_key, name, region, level_min, level_max, is_active FROM zones ORDER BY level_min');
    }

    public static function monsterTemplate(string $key): ?array
    {
        return Database::fetch('SELECT * FROM monster_templates WHERE monster_key = ? LIMIT 1', [$key]);
    }

    /** Living monsters currently in a zone. */
    public static function aliveSpawns(string $zoneKey): array
    {
        return Database::fetchAll(
            'SELECT s.*, t.name, t.level, t.max_hp, t.damage, t.armor, t.xp_reward
             FROM monster_spawns s
             JOIN monster_templates t ON t.monster_key = s.monster_key
             WHERE s.zone_key = ? AND s.is_alive = 1',
            [$zoneKey]
        );
    }

    public static function spawn(int $id): ?array
    {
        return Database::fetch(
            'SELECT s.*, t.name, t.level, t.max_hp, t.damage, t.armor, t.resistances,
                    t.xp_reward, t.gold_min, t.gold_max, t.loot_table
             FROM monster_spawns s
             JOIN monster_templates t ON t.monster_key = s.monster_key
             WHERE s.id = ? LIMIT 1',
            [$id]
        );
    }

    public static function damageSpawn(int $id, int $newHp): void
    {
        Database::run('UPDATE monster_spawns SET current_hp = ? WHERE id = ?', [$newHp, $id]);
    }

    public static function killSpawn(int $id, int $respawnSeconds = 60): void
    {
        Database::run(
            'UPDATE monster_spawns
             SET is_alive = 0, current_hp = 0, killed_at = NOW(),
                 respawn_at = DATE_ADD(NOW(), INTERVAL ? SECOND)
             WHERE id = ?',
            [$respawnSeconds, $id]
        );
    }

    /** Lazy + cron respawn: revive any spawns whose respawn_at has passed. */
    public static function respawnDue(): int
    {
        $stmt = Database::run(
            'UPDATE monster_spawns s
             JOIN monster_templates t ON t.monster_key = s.monster_key
             SET s.is_alive = 1, s.current_hp = t.max_hp, s.respawn_at = NULL
             WHERE s.is_alive = 0 AND s.respawn_at IS NOT NULL AND s.respawn_at <= NOW()'
        );
        return $stmt->rowCount();
    }

    public static function createSpawn(string $zoneKey, string $monsterKey, int $x, int $y, int $hp, ?string $group = null): int
    {
        return Database::insert(
            'INSERT INTO monster_spawns (zone_key, monster_key, spawn_group, pos_x, pos_y, current_hp, is_alive)
             VALUES (?, ?, ?, ?, ?, ?, 1)',
            [$zoneKey, $monsterKey, $group, $x, $y, $hp]
        );
    }

    /** Published NPCs for a zone (from npc_templates). */
    public static function zoneNpcs(string $zoneKey): array
    {
        return Database::fetchAll(
            "SELECT npc_key, name, npc_type, pos_x, pos_y, shop_key, dialogue_key, faction_key, data_json
             FROM npc_templates
             WHERE zone_key = ? AND status = 'published'
             ORDER BY name",
            [$zoneKey]
        );
    }
}
