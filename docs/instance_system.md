# Aethermoor — Instance System (Phase 2 · System 7)

> **Status:** Implemented. `InstanceService`, `InstanceRepository`, `InstanceController`.
> Dungeon/boss/party instances with isolated monsters, boss encounter, and cleanup.

## Concept

An **instance** is a private copy of a dungeon zone. Each party gets their own
instance; monsters are isolated from the world (in `instance_spawns`, not
`monster_spawns`). Players in different parties cannot see or affect each other's
instance mobs.

## Instance types

| Type | Lifetime | Boss? | Description |
|---|:---:|:---:|---|
| `dungeon` | 2 hours | Yes | Full dungeon run — boss at end |
| `boss` | 30 minutes | Yes | Single boss encounter only |
| `party` | 1 hour | No | General party-only area |

## Data model

```sql
instances (id, zone_key, instance_type, party_id, is_active, created_at, expires_at, boss_killed)
instance_spawns (id, instance_id, monster_key, pos_x, pos_y, current_hp, max_hp, is_alive, is_boss, killed_at)
instance_ai_state (spawn_id, state, target_id, threat JSON, updated_at)
```

## Lifecycle

```
POST /api/instance/enter {character_id, zone_key, instance_type}
  ├─ Check for existing party instance (reuse if found)
  ├─ InstanceService::enter() → InstanceRepository::create()
  ├─ InstanceService::populate() → load spawns from dungeon_definitions.json
  ├─ ensureBoss() → create boss spawn (3× HP)
  └─ Return {instance, entities_snapshot}

  Players fight monsters via POST /api/instance/{id}/attack
  Boss is killed → instance.boss_killed = 1
  Players exit via POST /api/instance/{id}/exit → returned to zone entrance

  Cleanup:
  └─ cron/tick.php calls InstanceService::cleanExpired() every tick
  └─ POST /api/admin/instances/cleanup (manual)
```

## Monster population

1. Load from `world_data/dungeons/dungeon_definitions.json` filtered by `zone_key`.
2. If no dungeon definition exists for the zone, fall back to sampling 8 random
   `monster_templates` in the zone's level range.
3. `ensureBoss()` always creates a boss spawn at (500, 500):
   - Named boss from `BOSS_MONSTERS` map if the monster_key exists in `monster_templates`.
   - Otherwise, the highest-level template becomes a pseudo-boss.
   - Boss HP = template max_hp × 3.

## Boss encounter

- Boss stats: 3× HP, 1.5× damage (applied in `InstanceService::attack()`).
- Boss XP: 5× normal XP reward.
- Boss gold: 5× normal gold.
- Boss guaranteed drop: 1 rare+ item from `bossGuaranteedDrop()` map + full loot roll.
- `instance.boss_killed = 1` is set atomically in the kill transaction.

## Instance zones

Currently instanced:
- `crystal_caverns` → boss: `cave_troll_king`
- `haunted_manor` → boss: `shade_lord`
- `sunken_temple` → boss: `sea_serpent_elder`
- `the_void_rift` → boss: `void_sentinel`
- `whispering_woods` → boss: `ancient_treant` (also instancable)

To add a new instance zone: add an entry to `dungeon_definitions.json` and
optionally add the zone to the `DUNGEON_ZONES` array in `InstanceService`.

## Zone isolation

Players in an instance:
- Use `instance_spawns` table (not `monster_spawns`).
- `EntityService::snapshot(zoneKey, instanceId)` filters monsters by `instanceId`.
- World monsters are unaffected.

## API

| Endpoint | Method | Description |
|---|---|---|
| `/api/instance/enter` | POST | Create or join instance |
| `/api/instance/{id}` | GET | Get instance entity snapshot |
| `/api/instance/{id}/attack` | POST | Attack an instance spawn |
| `/api/instance/{id}/exit` | POST | Exit instance (return to zone entrance) |

## Admin

```
GET    /api/admin/instances              — list active instances
DELETE /api/admin/instances/{id}         — force-expire an instance
POST   /api/admin/instances/cleanup      — expire all stale instances
```
