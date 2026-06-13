<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\WorldRepository;

final class WorldController
{
    public function zones(Request $req, ?array $auth = null): void
    {
        Response::ok(['zones' => WorldRepository::zones()]);
    }

    /** POST /api/world/zone/load {character_id} -> zone data + living monsters. */
    public function loadZone(Request $req, ?array $auth = null): void
    {
        $char = self::ownedChar($req, $auth);
        // Lazy respawn so the world feels alive between cron ticks.
        WorldRepository::respawnDue();

        $zone = WorldRepository::zone($char['zone_key']);
        if (!$zone) {
            Response::error('zone_not_found', 'Zone not found', 404);
        }
        $spawns = WorldRepository::aliveSpawns($char['zone_key']);
        Response::ok([
            'zone' => [
                'key' => $zone['zone_key'],
                'name' => $zone['name'],
                'region' => $zone['region'],
                'level_range' => [(int)$zone['level_min'], (int)$zone['level_max']],
                'size' => ['width' => (int)$zone['width'], 'height' => (int)$zone['height']],
            ],
            'character_pos' => ['x' => (int)$char['pos_x'], 'y' => (int)$char['pos_y']],
            'monsters' => array_map(static fn($s) => [
                'spawn_id' => (int)$s['id'],
                'monster_key' => $s['monster_key'],
                'name' => $s['name'],
                'level' => (int)$s['level'],
                'hp' => (int)$s['current_hp'],
                'max_hp' => (int)$s['max_hp'],
                'pos' => ['x' => (int)$s['pos_x'], 'y' => (int)$s['pos_y']],
            ], $spawns),
        ]);
    }

    /** POST /api/world/move {character_id,x,y} -> validated reposition. */
    public function move(Request $req, ?array $auth = null): void
    {
        $char = self::ownedChar($req, $auth);
        if ((int)$char['is_dead'] === 1) {
            Response::error('character_dead', 'Cannot move while dead', 409);
        }
        $zone = WorldRepository::zone($char['zone_key']);
        $w = $zone ? (int)$zone['width'] : 1000;
        $h = $zone ? (int)$zone['height'] : 1000;

        $x = max(0, min($w, (int)$req->input('x', $char['pos_x'])));
        $y = max(0, min($h, (int)$req->input('y', $char['pos_y'])));

        // Anti-teleport: cap single-move distance (server authority).
        $dist = sqrt(pow($x - (int)$char['pos_x'], 2) + pow($y - (int)$char['pos_y'], 2));
        if ($dist > 300) {
            Response::error('move_too_far', 'Move distance exceeds limit', 422);
        }

        CharacterRepository::save((int)$char['id'], ['pos_x' => $x, 'pos_y' => $y]);
        Response::ok(['pos' => ['x' => $x, 'y' => $y]]);
    }

    private static function ownedChar(Request $req, array $auth): array
    {
        $id = (int)($req->input('character_id') ?? $req->params['id'] ?? 0);
        $char = CharacterRepository::findOwned($id, (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        return $char;
    }
}
