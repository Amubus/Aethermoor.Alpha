<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\InstanceRepository;
use Aethermoor\Repositories\SkillRepository;
use Aethermoor\Repositories\WorldRepository;

/**
 * Entity System — unified interface for all entities in a zone or instance.
 *
 * Entity types and their backing tables:
 *   player           — characters (live, in zone_key)
 *   monster          — monster_spawns + monster_templates
 *   npc              — world_data/npcs/ (static, no DB row; loaded from content)
 *   projectile       — transient; computed from pending skill effects, not persisted
 *   loot             — ground_items
 *   interactive_obj  — world_data/zones/zone_definitions.json interactables
 *
 * The entity snapshot returned by snapshot() is consumed by the frontend polling loop
 * to render the current zone state without WebSockets.
 */
final class EntityService
{
    /**
     * Return a full entity snapshot for a zone (or instance within a zone).
     * This is what GET /api/world/zone/load returns after Phase 2.
     */
    public static function snapshot(string $zoneKey, ?int $instanceId = null): array
    {
        return [
            'players'      => self::players($zoneKey),
            'monsters'     => $instanceId
                                ? self::instanceMonsters($instanceId)
                                : self::worldMonsters($zoneKey),
            'npcs'         => self::npcs($zoneKey),
            'ground_items' => self::groundItems($zoneKey, $instanceId),
            'interactables'=> self::interactables($zoneKey),
        ];
    }

    // -------------------------------------------------------------------------
    // Player entities
    // -------------------------------------------------------------------------

    /** All alive characters currently in the given zone (for zone presence). */
    public static function players(string $zoneKey): array
    {
        $rows = Database::fetchAll(
            'SELECT id, name, class_key, level, hp, max_hp, mana, max_mana,
                    pos_x, pos_y, is_dead, zone_key
             FROM characters WHERE zone_key = ? AND is_dead = 0
             ORDER BY name',
            [$zoneKey]
        );
        return array_map(fn($r) => self::playerEntity($r), $rows);
    }

    public static function playerEntity(array $char): array
    {
        return [
            'entity_type' => 'player',
            'id'          => (int)$char['id'],
            'name'        => $char['name'],
            'class'       => $char['class_key'],
            'level'       => (int)$char['level'],
            'hp'          => (int)$char['hp'],
            'max_hp'      => (int)$char['max_hp'],
            'mana'        => (int)$char['mana'],
            'max_mana'    => (int)$char['max_mana'],
            'pos_x'       => (int)$char['pos_x'],
            'pos_y'       => (int)$char['pos_y'],
            'is_dead'     => (bool)$char['is_dead'],
        ];
    }

    // -------------------------------------------------------------------------
    // Monster entities
    // -------------------------------------------------------------------------

    public static function worldMonsters(string $zoneKey): array
    {
        $spawns = WorldRepository::aliveSpawns($zoneKey);
        return array_map(fn($s) => self::monsterEntity($s), $spawns);
    }

    public static function instanceMonsters(int $instanceId): array
    {
        $spawns = InstanceRepository::aliveSpawns($instanceId);
        return array_map(fn($s) => self::monsterEntity($s, true), $spawns);
    }

    public static function monsterEntity(array $spawn, bool $isInstance = false): array
    {
        return [
            'entity_type' => 'monster',
            'id'          => (int)$spawn['id'],
            'is_instance' => $isInstance,
            'monster_key' => $spawn['monster_key'],
            'name'        => $spawn['name'] ?? $spawn['monster_key'],
            'level'       => (int)($spawn['level'] ?? 1),
            'hp'          => (int)$spawn['current_hp'],
            'max_hp'      => (int)($spawn['max_hp'] ?? $spawn['template_max_hp'] ?? 30),
            'pos_x'       => (int)$spawn['pos_x'],
            'pos_y'       => (int)$spawn['pos_y'],
            'is_alive'    => (bool)$spawn['is_alive'],
            'is_boss'     => (bool)($spawn['is_boss'] ?? false),
        ];
    }

    // -------------------------------------------------------------------------
    // NPC entities (static; loaded from world_data)
    // -------------------------------------------------------------------------

    public static function npcs(string $zoneKey): array
    {
        $npcs = [];

        // 1. JSON-backed content (existing world_data NPCs)
        $allNpcs = ContentService::load('npcs/merchant_npcs')
                   ?? ContentService::load('npcs/npcs')
                   ?? [];
        foreach ($allNpcs as $npc) {
            if (($npc['zone'] ?? null) !== $zoneKey) {
                continue;
            }
            $npcs[] = [
                'entity_type' => 'npc',
                'id'          => $npc['id'] ?? $npc['npc_id'] ?? null,
                'name'        => $npc['name'] ?? 'NPC',
                'role'        => $npc['role'] ?? $npc['type'] ?? 'generic',
                'pos_x'       => (int)($npc['pos_x'] ?? $npc['x'] ?? 0),
                'pos_y'       => (int)($npc['pos_y'] ?? $npc['y'] ?? 0),
                'interact'    => $npc['interact_type'] ?? 'talk',
                'source'      => 'world_data',
            ];
        }

        // 2. DB-backed NPCs created via the NPC builder (published only)
        $dbNpcs = Database::fetchAll(
            "SELECT * FROM npc_templates WHERE zone_key = ? AND status = 'published' ORDER BY name",
            [$zoneKey]
        );
        foreach ($dbNpcs as $npc) {
            $npcs[] = [
                'entity_type' => 'npc',
                'id'          => $npc['npc_key'],
                'name'        => $npc['name'],
                'role'        => $npc['npc_type'],
                'pos_x'       => (int)$npc['pos_x'],
                'pos_y'       => (int)$npc['pos_y'],
                'interact'    => $npc['shop_key'] ? 'shop' : ($npc['dialogue_key'] ? 'talk' : 'generic'),
                'shop_key'    => $npc['shop_key'],
                'dialogue_key'=> $npc['dialogue_key'],
                'faction_key' => $npc['faction_key'],
                'source'      => 'db',
            ];
        }

        return $npcs;
    }

    // -------------------------------------------------------------------------
    // Ground items (loot)
    // -------------------------------------------------------------------------

    public static function groundItems(string $zoneKey, ?int $instanceId): array
    {
        $rows = InstanceRepository::groundItems($zoneKey, $instanceId);
        return array_map(fn($r) => [
            'entity_type'  => 'loot',
            'ground_id'    => (int)$r['id'],
            'item_id'      => (int)$r['item_id'],
            'template_key' => $r['template_key'],
            'name'         => $r['name'] ?? $r['template_key'],
            'item_type'    => $r['item_type'] ?? 'misc',
            'rarity'       => $r['rarity'],
            'pos_x'        => (int)$r['pos_x'],
            'pos_y'        => (int)$r['pos_y'],
        ], $rows);
    }

    // -------------------------------------------------------------------------
    // Interactive objects (chests, portals, etc.)
    // -------------------------------------------------------------------------

    public static function interactables(string $zoneKey): array
    {
        $zoneData = ContentService::load('zones/zone_definitions');
        if (!$zoneData) {
            return [];
        }
        $zones = $zoneData['zones'] ?? $zoneData;
        foreach ((array)$zones as $z) {
            if (($z['zone_key'] ?? $z['id'] ?? null) !== $zoneKey) {
                continue;
            }
            $objects = [];
            foreach ((array)($z['interactables'] ?? []) as $obj) {
                $objects[] = [
                    'entity_type' => 'interactive_obj',
                    'id'          => $obj['id'] ?? null,
                    'name'        => $obj['name'] ?? 'Object',
                    'obj_type'    => $obj['type'] ?? 'chest',
                    'pos_x'       => (int)($obj['pos_x'] ?? $obj['x'] ?? 0),
                    'pos_y'       => (int)($obj['pos_y'] ?? $obj['y'] ?? 0),
                    'interact'    => $obj['interact'] ?? 'open',
                ];
            }
            return $objects;
        }
        return [];
    }

    // -------------------------------------------------------------------------
    // Projectiles (transient — computed, not persisted)
    // -------------------------------------------------------------------------

    /**
     * Build a projectile entity descriptor for a ranged skill use.
     * Projectiles are not stored in DB; they are included in the skill result
     * and the client animates them. The server has already resolved the hit.
     */
    public static function projectileEntity(int $fromCharId, array $fromPos,
                                            array $toPos, string $skillKey, int $damage): array
    {
        return [
            'entity_type' => 'projectile',
            'from_char_id'=> $fromCharId,
            'from_x'      => $fromPos[0],
            'from_y'      => $fromPos[1],
            'to_x'        => $toPos[0],
            'to_y'        => $toPos[1],
            'skill_key'   => $skillKey,
            'damage'      => $damage,
        ];
    }
}
