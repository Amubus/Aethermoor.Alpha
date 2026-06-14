<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;

/**
 * Data-driven Monster AI state machine.
 *
 * States: idle → aggro → chase → attack → (low HP) retreat → reset → idle
 *         Boss: idle → boss_phase1 → boss_phase2 (< 50% HP) → enrage (< 20% HP)
 *
 * On shared hosting, AI transitions are evaluated lazily:
 *   - During zone load (WorldController::loadZone)
 *   - During combat (CombatController::attack)
 *   - During cron/tick.php for background patrol/reset
 *
 * Threat system: each monster tracks accumulated threat per character.
 * The highest-threat character becomes the primary target.
 * Leashing: if a monster chases beyond LEASH_RADIUS tiles it resets.
 */
final class MonsterAIService
{
    private const AGGRO_RANGE    = 200; // px — monster detects players within this range
    private const LEASH_RADIUS   = 500; // px — monsters reset if they chase beyond this
    private const RETREAT_HP_PCT = 0.20; // retreat below 20% HP (non-boss)
    private const BOSS_PHASE2    = 0.50; // boss enters phase 2 below 50% HP
    private const BOSS_ENRAGE    = 0.20; // boss enrages below 20% HP

    /**
     * Evaluate AI state for a world spawn given the current game context.
     * Returns the updated AI state array and any actions the monster takes.
     *
     * @param array $spawn        Row from monster_spawns JOIN monster_templates
     * @param array $playersInZone Rows of characters currently in the zone
     * @return array ['state'=>string, 'action'=>string|null, 'target_id'=>int|null,
     *               'damage'=>int|null, 'threat'=>array]
     */
    public static function evaluate(array $spawn, array $playersInZone): array
    {
        if (!(int)$spawn['is_alive']) {
            return self::state('dead', null, null, []);
        }

        $aiState   = self::loadState($spawn);
        $state     = $aiState['state'];
        $threat    = $aiState['threat'] ?? [];
        $isBoss    = (bool)($spawn['is_boss'] ?? false);
        $hpPct     = $spawn['max_hp'] > 0
            ? (int)$spawn['current_hp'] / (int)$spawn['max_hp']
            : 1.0;

        // Boss-specific phase transitions override normal states
        if ($isBoss) {
            if ($hpPct <= self::BOSS_ENRAGE && $state !== 'boss_enrage' && $state !== 'idle') {
                $state = 'boss_enrage';
            } elseif ($hpPct <= self::BOSS_PHASE2 && $state === 'boss_phase1') {
                $state = 'boss_phase2';
            }
        } else {
            // Non-boss retreat below threshold
            if ($hpPct <= self::RETREAT_HP_PCT && !in_array($state, ['retreat', 'reset', 'idle'], true)) {
                $state = 'retreat';
            }
        }

        // Accumulate threat for nearby alive players
        $spawnX = (int)$spawn['pos_x'];
        $spawnY = (int)$spawn['pos_y'];

        foreach ($playersInZone as $player) {
            if ((int)$player['is_dead']) {
                continue;
            }
            $dist = self::distance($spawnX, $spawnY, (int)$player['pos_x'], (int)$player['pos_y']);
            if ($dist <= self::AGGRO_RANGE && $state === 'idle') {
                // Player in aggro range — enter aggro state
                $state = $isBoss ? 'boss_phase1' : 'aggro';
                $charId = (int)$player['id'];
                $threat[$charId] = ($threat[$charId] ?? 0) + 1;
            }
        }

        // Select highest-threat target
        $targetId = null;
        if (!empty($threat)) {
            arsort($threat);
            $targetId = (int)array_key_first($threat);
            // Verify target is still alive in zone
            $targetAlive = false;
            foreach ($playersInZone as $player) {
                if ((int)$player['id'] === $targetId && !(int)$player['is_dead']) {
                    $targetAlive = true;
                    break;
                }
            }
            if (!$targetAlive) {
                unset($threat[$targetId]);
                $targetId = empty($threat) ? null : (int)array_key_first($threat);
                if ($targetId === null) {
                    $state = 'reset';
                }
            }
        }

        // Leash check: if in chase/attack state and too far from home, reset
        if (in_array($state, ['chase', 'attack', 'aggro'], true) && $targetId !== null) {
            $leashX = (int)($aiState['leash_x'] ?? $spawnX);
            $leashY = (int)($aiState['leash_y'] ?? $spawnY);
            $leashDist = self::distance($spawnX, $spawnY, $leashX, $leashY);
            if ($leashDist > self::LEASH_RADIUS) {
                $state = 'reset';
                $threat = [];
                $targetId = null;
            }
        }

        // State action
        $action = null;
        $damage = null;
        if ($state === 'reset') {
            // Monster is resetting — will heal slowly (handled by cron tick)
            $state = 'idle';
            $threat = [];
            $targetId = null;
        }

        $action = match ($state) {
            'aggro', 'chase'               => 'chase',
            'attack', 'boss_phase1',
            'boss_phase2', 'boss_enrage'   => 'attack',
            'retreat'                      => 'retreat',
            'idle', 'patrol'               => 'idle',
            default                        => 'idle',
        };

        // Persist updated state
        self::saveState($spawn['id'], $state, $targetId, $aiState['leash_x'] ?? $spawnX,
                        $aiState['leash_y'] ?? $spawnY, $threat);

        return [
            'state'     => $state,
            'action'    => $action,
            'target_id' => $targetId,
            'threat'    => $threat,
            'is_boss'   => $isBoss,
        ];
    }

    /**
     * Record threat generated by a player action (attack, skill, heal).
     * Call this after every player action that targets a monster.
     */
    public static function addThreat(int $spawnId, int $characterId, int $amount,
                                     bool $isInstanceSpawn = false): void
    {
        $table = $isInstanceSpawn ? 'instance_ai_state' : 'monster_ai_state';
        $row = Database::fetch("SELECT threat, state FROM $table WHERE spawn_id = ? LIMIT 1", [$spawnId]);
        if (!$row) {
            Database::run(
                "INSERT INTO $table (spawn_id, state, target_id, threat) VALUES (?, 'aggro', ?, ?)",
                [$spawnId, $characterId, json_encode([$characterId => $amount])]
            );
            return;
        }
        $threat = is_string($row['threat']) ? json_decode($row['threat'], true) : ($row['threat'] ?? []);
        if (!is_array($threat)) {
            $threat = [];
        }
        $threat[$characterId] = ($threat[$characterId] ?? 0) + $amount;
        $state = ($row['state'] === 'idle' || $row['state'] === 'reset') ? 'aggro' : $row['state'];
        Database::run(
            "UPDATE $table SET state = ?, target_id = ?, threat = ? WHERE spawn_id = ?",
            [$state, $characterId, json_encode($threat), $spawnId]
        );
    }

    /**
     * Reset all AI state for monsters in a zone (called on instance teardown or GM reset).
     */
    public static function resetZone(string $zoneKey): int
    {
        $stmt = Database::run(
            'UPDATE monster_ai_state ai
             JOIN monster_spawns s ON s.id = ai.spawn_id
             SET ai.state = "idle", ai.target_id = NULL, ai.threat = NULL
             WHERE s.zone_key = ?',
            [$zoneKey]
        );
        return $stmt->rowCount();
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private static function loadState(array $spawn): array
    {
        $row = Database::fetch(
            'SELECT state, target_id, leash_x, leash_y, threat
             FROM monster_ai_state WHERE spawn_id = ? LIMIT 1',
            [(int)$spawn['id']]
        );
        if (!$row) {
            return [
                'state'    => 'idle',
                'target_id' => null,
                'leash_x'  => (int)$spawn['pos_x'],
                'leash_y'  => (int)$spawn['pos_y'],
                'threat'   => [],
            ];
        }
        $row['threat'] = is_string($row['threat'])
            ? (json_decode($row['threat'], true) ?? [])
            : ($row['threat'] ?? []);
        return $row;
    }

    private static function saveState(int $spawnId, string $state, ?int $targetId,
                                      int $leashX, int $leashY, array $threat): void
    {
        Database::run(
            'INSERT INTO monster_ai_state (spawn_id, state, target_id, leash_x, leash_y, threat)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE state = VALUES(state), target_id = VALUES(target_id),
                                     threat = VALUES(threat)',
            [$spawnId, $state, $targetId, $leashX, $leashY, json_encode($threat)]
        );
    }

    private static function distance(int $x1, int $y1, int $x2, int $y2): float
    {
        return sqrt(($x2 - $x1) ** 2 + ($y2 - $y1) ** 2);
    }

    private static function state(string $state, ?string $action, ?int $targetId, array $threat): array
    {
        return ['state' => $state, 'action' => $action, 'target_id' => $targetId, 'threat' => $threat, 'is_boss' => false];
    }
}
