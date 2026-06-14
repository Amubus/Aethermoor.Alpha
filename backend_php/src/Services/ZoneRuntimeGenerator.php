<?php
namespace Aethermoor\Services;

use Aethermoor\Repositories\WorldRepository;

/**
 * Converts Act 1 zone definitions (world_data/zones/act1_zones.json) into the
 * runtime tile-grid + entity-spawn format consumed by the frontend GameEngine.
 *
 * loadZone() in main.js expects:
 *   { id, name, tiles:[{x,y,type,color,solid}], spawnPoint:{x,y},
 *     width (tiles), height (tiles), entities, npcs, portals, music, weather }
 *
 * Tile coordinates are in tile-space; pixel positions = tile × TILE_PX.
 * Deterministic: same zoneKey always produces the same map (no Math.random).
 */
final class ZoneRuntimeGenerator
{
    const GRID_W   = 64;    // tiles wide
    const GRID_H   = 64;    // tiles tall
    const TILE_PX  = 32;    // pixels per tile
    const ZONE_WIDTH  = self::GRID_W * self::TILE_PX;  // 2048
    const ZONE_HEIGHT = self::GRID_H * self::TILE_PX;  // 2048

    // Tile type → renderer fallback color
    private const TILE_COLORS = [
        'grass'  => '#4a7a3a',
        'stone'  => '#888888',
        'cobble' => '#999966',
        'dirt'   => '#8b6914',
        'water'  => '#1a4a7a',
        'void'   => '#1a1a2a',
        'wood'   => '#6b4226',
        'sand'   => '#c8a83a',
        'snow'   => '#dde8f0',
        'lava'   => '#cc4400',
    ];

    // Zone theme → weighted tile distribution [type => weight]
    private const THEME_TILES = [
        'settlement' => ['stone'=>40,'cobble'=>25,'dirt'=>20,'grass'=>15],
        'town'       => ['stone'=>40,'cobble'=>25,'dirt'=>20,'grass'=>15],
        'hub'        => ['stone'=>40,'cobble'=>25,'dirt'=>20,'grass'=>15],
        'farmland'   => ['grass'=>50,'dirt'=>35,'stone'=>10,'cobble'=>5],
        'wilderness' => ['grass'=>50,'dirt'=>30,'stone'=>15,'cobble'=>5],
        'dark_forest'=> ['grass'=>40,'dirt'=>30,'stone'=>20,'wood'=>10],
        'forest'     => ['grass'=>45,'dirt'=>30,'stone'=>15,'wood'=>10],
        'dungeon'    => ['stone'=>50,'cobble'=>20,'void'=>20,'dirt'=>10],
        'barrows'    => ['stone'=>45,'cobble'=>15,'void'=>25,'dirt'=>15],
        'industrial' => ['stone'=>50,'cobble'=>30,'dirt'=>20],
        'quarry'     => ['stone'=>55,'cobble'=>25,'dirt'=>20],
        'swamp'      => ['dirt'=>30,'water'=>35,'grass'=>25,'stone'=>10],
        'marsh'      => ['dirt'=>30,'water'=>35,'grass'=>25,'stone'=>10],
        'military'   => ['stone'=>40,'dirt'=>30,'cobble'=>20,'grass'=>10],
        'ancient'    => ['stone'=>40,'cobble'=>30,'void'=>20,'dirt'=>10],
        'boss'       => ['stone'=>50,'void'=>30,'cobble'=>20],
        'default'    => ['grass'=>40,'dirt'=>30,'stone'=>20,'cobble'=>10],
    ];

    // Portal edge placements per connection index (tile coords relative to grid)
    private const PORTAL_EDGES = [
        ['x' => self::GRID_W - 2, 'y' => self::GRID_H / 2, 'dir' => 'east'],
        ['x' => self::GRID_W / 2, 'y' => self::GRID_H - 2, 'dir' => 'south'],
        ['x' => 1,                'y' => self::GRID_H / 2, 'dir' => 'west'],
        ['x' => self::GRID_W / 2, 'y' => 1,                'dir' => 'north'],
    ];

    /**
     * Generate the complete runtime zone data for a given zone key.
     * $char is optional character row (for entity relevance).
     */
    public static function generate(string $zoneKey, ?array $char = null): array
    {
        $zones = ContentService::load('zones/act1_zones.json')['zones'] ?? [];
        $def   = null;
        foreach ($zones as $z) {
            if (($z['id'] ?? '') === $zoneKey) { $def = $z; break; }
        }
        if (!$def) {
            // Fallback: look in legacy zone_definitions
            $allDefs = ContentService::load('zones/zone_definitions.json');
            $legacy  = $allDefs['zones'] ?? $allDefs;
            if (is_array($legacy)) {
                foreach ($legacy as $z) {
                    if (is_array($z) && ($z['id'] ?? $z['zone_key'] ?? '') === $zoneKey) {
                        $def = $z;
                        break;
                    }
                }
            }
        }

        $theme     = $def['theme'] ?? ($def['type'] ?? 'default');
        $music     = $def['music'] ?? null;
        $weather   = $def['weather'][0] ?? null;
        $name      = $def['name'] ?? $zoneKey;
        $isSafe    = (bool)($def['is_safe_zone'] ?? false);
        $spawnXPct = (float)($def['spawn_x'] ?? 50);
        $spawnYPct = (float)($def['spawn_y'] ?? 50);
        $spawnPx   = [
            'x' => (int)round($spawnXPct / 100 * self::ZONE_WIDTH),
            'y' => (int)round($spawnYPct / 100 * self::ZONE_HEIGHT),
        ];

        // If character already has a position in this zone, use it
        if ($char && (int)$char['pos_x'] > 0) {
            $spawnPx = ['x' => (int)$char['pos_x'], 'y' => (int)$char['pos_y']];
        }

        $tiles   = self::generateTiles($zoneKey, $theme);
        $portals = self::generatePortals($def['connections'] ?? []);
        $entities = self::liveEntities($zoneKey);
        $npcs    = self::zoneNpcs($zoneKey, $def);

        return [
            'id'         => $zoneKey,
            'name'       => $name,
            'tiles'      => $tiles,
            'spawnPoint' => $spawnPx,
            'width'      => self::GRID_W,
            'height'     => self::GRID_H,
            'entities'   => $entities,
            'npcs'       => $npcs,
            'portals'    => $portals,
            'music'      => $music,
            'weather'    => $weather,
            'is_safe'    => $isSafe,
        ];
    }

    // ---- Tile generation -------------------------------------------------------

    private static function generateTiles(string $zoneKey, string $theme): array
    {
        $dist  = self::THEME_TILES[$theme] ?? self::THEME_TILES['default'];
        $types = [];
        $total = array_sum($dist);
        foreach ($dist as $t => $w) {
            for ($i = 0; $i < (int)round($w / $total * 100); $i++) {
                $types[] = $t;
            }
        }
        if (empty($types)) $types = ['stone'];

        // Seeded PRNG based on zone key so the map is deterministic
        $seed = crc32($zoneKey);

        $tiles = [];
        for ($ty = 0; $ty < self::GRID_H; $ty++) {
            for ($tx = 0; $tx < self::GRID_W; $tx++) {
                $seed  = ($seed * 48271 + 1) & 0x7fffffff;
                $idx   = $seed % count($types);
                $type  = $types[$idx];
                $solid = ($type === 'water' || $type === 'void' || $type === 'lava');
                $tiles[] = [
                    'x'     => $tx,
                    'y'     => $ty,
                    'type'  => $type,
                    'color' => self::TILE_COLORS[$type] ?? '#444444',
                    'solid' => $solid,
                ];
            }
        }
        return $tiles;
    }

    // ---- Portal placement -------------------------------------------------------

    private static function generatePortals(array $connections): array
    {
        $portals = [];
        foreach (array_values($connections) as $idx => $targetZone) {
            if ($idx >= count(self::PORTAL_EDGES)) break;
            $edge = self::PORTAL_EDGES[$idx];
            $portals[] = [
                'id'         => 'portal_' . $targetZone,
                'x'          => $edge['x'] * self::TILE_PX,
                'y'          => $edge['y'] * self::TILE_PX,
                'width'      => self::TILE_PX * 2,
                'height'     => self::TILE_PX * 2,
                'targetZone' => $targetZone,
                'label'      => ucwords(str_replace('_', ' ', $targetZone)),
                'dir'        => $edge['dir'],
            ];
        }
        return $portals;
    }

    // ---- Live entities from DB --------------------------------------------------

    private static function liveEntities(string $zoneKey): array
    {
        try {
            $spawns = WorldRepository::aliveSpawns($zoneKey);
        } catch (\Throwable $e) {
            return [];
        }
        $entities = [];
        foreach ($spawns as $s) {
            $entities[] = [
                'type'       => 'monster',
                'id'         => (int)$s['id'],
                'monster_key'=> $s['monster_key'],
                'name'       => $s['name'] ?? $s['monster_key'],
                'level'      => (int)($s['level'] ?? 1),
                'hp'         => (int)$s['current_hp'],
                'maxHp'      => (int)($s['max_hp'] ?? 30),
                'x'          => (int)$s['pos_x'],
                'y'          => (int)$s['pos_y'],
                'width'      => 32,
                'height'     => 40,
                'sprite'     => self::monsterSprite($s['monster_key'] ?? ''),
                'animation'  => 'idle',
            ];
        }
        return $entities;
    }

    private static function monsterSprite(string $key): string
    {
        if (str_contains($key, 'skeleton') || str_contains($key, 'risen') || str_contains($key, 'barrow')) return 'skeleton';
        if (str_contains($key, 'shade') || str_contains($key, 'ghost'))  return 'undead';
        if (str_contains($key, 'wolf') || str_contains($key, 'dog') || str_contains($key, 'stag')) return 'beast';
        if (str_contains($key, 'spider') || str_contains($key, 'crawler')) return 'insect';
        if (str_contains($key, 'treant') || str_contains($key, 'plant'))   return 'elemental';
        if (str_contains($key, 'golem') || str_contains($key, 'arbiter') || str_contains($key, 'construct')) return 'elemental';
        if (str_contains($key, 'shade') || str_contains($key, 'wraith'))   return 'undead';
        if (str_contains($key, 'ignathar') || str_contains($key, 'void'))  return 'demon';
        if (str_contains($key, 'crow') || str_contains($key, 'rat'))       return 'beast';
        return 'demon'; // default enemy silhouette
    }

    // ---- NPC placement ---------------------------------------------------------

    private static function zoneNpcs(string $zoneKey, ?array $zoneDef): array
    {
        $allNpcs  = ContentService::load('npcs/act1_npcs.json')['npcs'] ?? [];
        $zoneNpcs = array_values(array_filter($allNpcs, fn($n) => ($n['zone'] ?? '') === $zoneKey));

        // Also check older per-zone files
        if (empty($zoneNpcs)) {
            $legacy = ContentService::load("npcs/{$zoneKey}.json")['npcs'] ?? [];
            $zoneNpcs = array_values($legacy);
        }

        $result = [];
        // Spread NPCs across the zone in a grid pattern around the spawn point
        $spawnXPct = (float)(($zoneDef['spawn_x'] ?? 50));
        $spawnYPct = (float)(($zoneDef['spawn_y'] ?? 50));
        $cx = (int)round($spawnXPct / 100 * self::ZONE_WIDTH);
        $cy = (int)round($spawnYPct / 100 * self::ZONE_HEIGHT);

        $cols = 4;
        foreach ($zoneNpcs as $i => $npc) {
            if (!isset($npc['id'])) continue;
            $col  = $i % $cols;
            $row  = (int)($i / $cols);
            $nx   = $cx + ($col - $cols / 2) * 120 + 60;
            $ny   = $cy + $row * 100 + 80;
            $nx   = max(64, min(self::ZONE_WIDTH  - 64, $nx));
            $ny   = max(64, min(self::ZONE_HEIGHT - 64, $ny));

            $result[] = [
                'id'       => $npc['id'],
                'name'     => $npc['name'] ?? $npc['id'],
                'role'     => $npc['role'] ?? 'generic',
                'faction'  => $npc['faction'] ?? null,
                'services' => $npc['services'] ?? [],
                'x'        => $nx,
                'y'        => $ny,
                'width'    => 32,
                'height'   => 48,
                'sprite'   => 'npc',
                'interact' => self::npcInteract($npc),
            ];
        }

        // Also load DB-backed NPCs (from NPC builder, published)
        try {
            $dbNpcs = \Aethermoor\Core\Database::fetchAll(
                "SELECT * FROM npc_templates WHERE zone_key = ? AND status = 'published' ORDER BY name",
                [$zoneKey]
            );
            foreach ($dbNpcs as $n) {
                $result[] = [
                    'id'       => $n['npc_key'],
                    'name'     => $n['name'],
                    'role'     => $n['npc_type'],
                    'faction'  => $n['faction_key'],
                    'x'        => (int)$n['pos_x'],
                    'y'        => (int)$n['pos_y'],
                    'width'    => 32,
                    'height'   => 48,
                    'sprite'   => 'npc',
                    'interact' => $n['shop_key'] ? 'shop' : ($n['dialogue_key'] ? 'talk' : 'generic'),
                ];
            }
        } catch (\Throwable $e) {}

        return $result;
    }

    private static function npcInteract(array $npc): string
    {
        $services = $npc['services'] ?? [];
        if (in_array('vendor', $services, true) || str_contains(implode(',', $services), 'vendor')) return 'shop';
        $role = $npc['role'] ?? '';
        if (str_contains($role, 'vendor') || str_contains($role, 'merchant')) return 'shop';
        if (str_contains($role, 'trainer') || str_contains($role, 'skill'))   return 'train';
        return 'talk';
    }
}
