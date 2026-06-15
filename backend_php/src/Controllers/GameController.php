<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\ItemRepository;
use Aethermoor\Repositories\SkillRepository;
use Aethermoor\Repositories\QuestRepository;
use Aethermoor\Repositories\WorldRepository;
use Aethermoor\Services\CharacterService;
use Aethermoor\Services\WorldDataService;
use Aethermoor\Services\ZoneRuntimeGenerator;

/**
 * Handles the HTTP-polling game session endpoints.
 *
 * POST /api/game/join  — full world-state bootstrap (called once on character select)
 * GET  /api/game/poll  — lightweight entity snapshot (called every 500ms during play)
 * POST /api/game/sync  — alias for poll, accepts optional position update
 */
final class GameController
{
    // ── join ────────────────────────────────────────────────────────────────────

    public function join(Request $req, Response $res): void
    {
        $userId = (int)($req->user['id'] ?? 0);
        $charId = (int)($req->body['character_id'] ?? $req->query['character_id'] ?? 0);
        if (!$charId) {
            $res->json(['error' => 'character_id required'], 400);
            return;
        }

        $char = CharacterRepository::find($charId, $userId);
        if (!$char) {
            $res->json(['error' => 'Character not found'], 404);
            return;
        }

        // Ensure world data is present in DB (lazy seeding on first join)
        WorldDataService::ensureSeeded();

        $zoneKey  = $char['zone_key'] ?? 'ashfall_crossing';
        $zoneData = ZoneRuntimeGenerator::generate($zoneKey, $char);

        $inventory = ItemRepository::inventory($charId);
        $equipment = ItemRepository::equipment($charId);
        $skills    = SkillRepository::characterSkills($charId);
        $hotbar    = SkillRepository::hotbar($charId);
        $quests    = QuestRepository::characterQuests($charId);

        $res->json([
            'ok'         => true,
            'playerData' => self::buildPlayerData($char, $equipment),
            'zoneData'   => $zoneData,
            // Normalised shape: { items: [...], gold: N } — matches startGame() in main.js
            'inventory'  => ['items' => $inventory, 'gold' => (int)($char['gold'] ?? 0)],
            'equipment'  => $equipment,
            'skills'     => $skills,
            'hotbar'     => $hotbar,
            'quests'     => $quests,
        ]);
    }

    // ── poll ────────────────────────────────────────────────────────────────────

    public function poll(Request $req, Response $res): void
    {
        $userId = (int)($req->user['id'] ?? 0);
        $charId = (int)($req->query['character_id'] ?? 0);
        if (!$charId) {
            $res->json(['error' => 'character_id required'], 400);
            return;
        }

        $char = CharacterRepository::find($charId, $userId);
        if (!$char) {
            $res->json(['error' => 'Character not found'], 404);
            return;
        }

        $zoneKey  = $char['zone_key'] ?? 'ashfall_crossing';
        $entities = WorldRepository::aliveSpawns($zoneKey);
        $npcs     = WorldRepository::zoneNpcs($zoneKey);

        // Passive mana regeneration: +2/tick when below max
        $mana    = (int)$char['mana'];
        $maxMana = (int)$char['max_mana'];
        if ($mana < $maxMana) {
            $mana = min($maxMana, $mana + 2);
            CharacterRepository::save($charId, ['mana' => $mana]);
        }

        // Pseudo-cron: run world tick (monster respawns etc.) if >5 min since last tick.
        // Fallback for shared hosts without cron access.
        self::maybeTick();

        $res->json([
            'ok'       => true,
            'tick'     => time(),
            'zone'     => $zoneKey,
            'pos'      => ['x' => (int)$char['pos_x'], 'y' => (int)$char['pos_y']],
            'mana'     => $mana,
            'entities' => self::entitySnapshot($entities),
            'npcs'     => $npcs,
        ]);
    }

    // ── sync (position update + entity snapshot) ─────────────────────────────

    public function sync(Request $req, Response $res): void
    {
        // Delegate to poll for entity refresh; position is updated by WorldController::move()
        $this->poll($req, $res);
    }

    // ── Helpers ─────────────────────────────────────────────────────────────────

    private static function buildPlayerData(array $char, array $equipment): array
    {
        $level  = (int)($char['level'] ?? 1);
        $xpNext = \Aethermoor\Services\CharacterService::xpForNextLevel($level);

        // Build equipment color map for the sprite generator
        $colors = [];
        foreach ($equipment as $slot => $item) {
            if (empty($item)) continue;
            $colors[$slot] = self::itemColor($item);
        }

        return [
            'id'          => (int)$char['id'],
            'name'        => $char['name'] ?? '',
            'class'       => $char['class_key'] ?? 'warrior',
            'level'       => $level,
            'xp'          => (int)($char['experience'] ?? 0),
            'xpNext'      => $xpNext,
            'hp'          => (int)($char['hp'] ?? $char['max_hp'] ?? 100),
            'maxHp'       => (int)($char['max_hp'] ?? 100),
            'mana'        => (int)($char['mana'] ?? $char['max_mana'] ?? 50),
            'maxMana'     => (int)($char['max_mana'] ?? 50),
            'strength'    => (int)($char['strength'] ?? 10),
            'dexterity'   => (int)($char['dexterity'] ?? 10),
            'intelligence'=> (int)($char['intelligence'] ?? 10),
            'vitality'    => (int)($char['vitality'] ?? 10),
            'gold'        => (int)($char['gold'] ?? 0),
            'zone'        => $char['zone_key'] ?? 'ashfall_crossing',
            'pos_x'       => (int)($char['pos_x'] ?? 1024),
            'pos_y'       => (int)($char['pos_y'] ?? 1024),
            'colors'      => $colors,  // Equipment color data for sprite generator
        ];
    }

    /** Map an equipped item to a hex color for the sprite painter. */
    private static function itemColor(array $item): string
    {
        $rarity = strtolower($item['rarity'] ?? 'common');
        // Use rarity-based tint if no explicit color; each tier has an iconic hue
        return match ($rarity) {
            'unique'  => '#e8c84a', // gold
            'epic'    => '#9b59b6', // purple
            'rare'    => '#e8c43e', // yellow
            'magic'   => '#4a9be8', // blue
            default   => '#aaaaaa', // grey
        };
    }

    /**
     * Pseudo-cron: run world tick if the last tick was more than 5 minutes ago.
     * Writes a lightweight timestamp file rather than hitting the DB on every poll.
     * When a real cron job exists, this is a no-op (tick file is always fresh).
     */
    private static function maybeTick(): void
    {
        $tickFile = \Aethermoor\Core\Bootstrap::config('paths.storage') . '/world_tick.txt';
        $last = is_file($tickFile) ? (int)file_get_contents($tickFile) : 0;
        if (time() - $last < 300) {
            return;
        }
        // Update the file first to prevent concurrent requests from double-ticking.
        @file_put_contents($tickFile, (string)time());
        try {
            WorldRepository::respawnDue();
        } catch (\Throwable) {
            // Never let the tick crash the poll response.
        }
    }

    private static function entitySnapshot(array $spawns): array
    {
        return array_map(static fn($s) => [
            'id'          => (int)$s['id'],
            'type'        => 'monster',
            'monster_key' => $s['monster_key'],
            'name'        => $s['name'] ?? $s['monster_key'],
            'level'       => (int)($s['level'] ?? 1),
            'hp'          => (int)$s['current_hp'],
            'maxHp'       => (int)($s['max_hp'] ?? 30),
            'x'           => (int)$s['pos_x'],
            'y'           => (int)$s['pos_y'],
            'is_alive'    => (bool)$s['is_alive'],
        ], $spawns);
    }
}
