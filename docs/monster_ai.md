# Aethermoor — Monster AI (Phase 2 · System 3)

> **Status:** Implemented. `MonsterAIService` provides a lazy-evaluated, polling-friendly
> AI state machine. No persistent threads; state is stored in `monster_ai_state`.

## State machine

```
           detect player
idle ──────────────────► aggro ──► chase ──► attack
  ▲                                            │
  │  leash exceeded OR                         │ HP < 20%
  │  all targets gone                          ▼
reset ◄──────────────────────────────────── retreat
```

### Boss states
```
idle ──► boss_phase1 ──► boss_phase2 (< 50% HP) ──► boss_enrage (< 20% HP)
```
Boss monsters do not retreat and deal 1.5× damage in all phases.

## States

| State | Description | Transition |
|---|---|---|
| `idle` | Passive, standing at spawn point | → `aggro` when player within AGGRO_RANGE |
| `patrol` | Wandering (cron tick; Phase 3 full impl) | → `aggro` on player detect |
| `aggro` | Monster detected a player; targeting | → `chase` |
| `chase` | Moving toward highest-threat target | → `attack` when in range; → `reset` if leash exceeded |
| `attack` | In melee/ranged range, dealing damage | → `retreat` if HP < 20% |
| `retreat` | Fleeing — tries to disengage | → `reset` after movement |
| `reset` | Returning home; transitions to `idle` next tick | HP regenerates during reset |
| `boss_phase1` | Boss active, 50-100% HP | → `boss_phase2` |
| `boss_phase2` | Boss enhanced, 20-50% HP | → `boss_enrage` |
| `boss_enrage` | Boss frenzied, < 20% HP | → `dead` on kill |

## Threat system

Each monster maintains a threat table: `{character_id → threat_value}`.
Threat accumulates from:
- Direct attacks (threat = damage dealt)
- Skill usage (threat recorded via `MonsterAIService::addThreat()`)
- Healing (healing generates 50% of the heal amount as threat — Phase 3)

The highest-threat character is the primary target. When the target dies or leaves
the zone, the next-highest-threat character becomes the target. When the threat table
is empty, the monster resets.

## Leashing

`LEASH_RADIUS = 500 px`. If a monster chases a player more than 500 px from its
spawn position (`leash_x`, `leash_y` in `monster_ai_state`), it enters `reset` state,
clears its threat table, and walks back to its home position.

This prevents players from kiting monsters through zone boundaries.

## Aggro range

`AGGRO_RANGE = 200 px`. Monsters within 200 px of an alive, non-dead player
transition from `idle` → `aggro`.

## Lazy evaluation

AI state transitions are **evaluated lazily**:
1. During `POST /api/world/zone/load` — runs `MonsterAIService::evaluate()` for every
   alive monster in the zone. AI states are persisted to `monster_ai_state`.
2. During `POST /api/combat/attack` — `addThreat()` updates the monster's threat table
   and transitions `idle` → `aggro` if needed.
3. During `cron/tick.php` — will run respawn + reset healing in the background.

This approach requires no background threads and is fully compatible with shared hosting.

## Instance AI

Instance monsters use the `instance_ai_state` table and `instance_spawns.id` as the
foreign key. The same `MonsterAIService` methods work for both world and instance spawns
via the `$isInstanceSpawn` boolean flag on `addThreat()`.

## Admin control

```
POST /api/admin/world/respawn   — force a respawn tick (resets dead spawns)
```

Zone-level AI reset (for GMs) is available via `MonsterAIService::resetZone($zoneKey)`.
