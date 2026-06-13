# Aethermoor — World Foundation (Phase 1)

> **Code:** `backend_php/src/Controllers/WorldController.php`,
> `backend_php/src/Repositories/WorldRepository.php`, `cron/tick.php`.
> **Principle:** stateless requests + a cron tick replace the old always-on
> Python realm loop and WebSocket world server (impossible on shared hosting).

## Concepts
- **Zone** — a playable area (`zones` table, seeded from `world_data/zones/zone_definitions.json`). Has a level range, dimensions, and `is_active`. Regions are represented by the zone `theme`/`region` field (no separate region layer in v1).
- **Spawn** — a live monster instance in a zone (`monster_spawns`). Created at install from `world_data/monsters/<zone>.json` spawn groups; has position, current HP, alive flag, and a respawn timer.
- **Instance support** — v1 uses a single shared world (one set of spawns per zone). The schema (per-row spawn state) is instance-ready; sharded/instanced zones are a later enhancement.

## Loading a zone (`POST /api/world/zone/load`)
1. Authorize the character (owner check).
2. **Lazy respawn:** `WorldRepository::respawnDue()` revives any spawns whose timer elapsed — so the world feels live between cron ticks.
3. Return zone metadata + the character's position + all **living** monsters (`spawn_id`, key, name, level, hp, position).

The client polls this endpoint (and `/api/world/move`) instead of holding a WebSocket — the shared-host-compatible real-time model.

## Movement (`POST /api/world/move`)
- Server-authoritative. New `(x,y)` is **clamped to zone bounds** and rejected if the single-move distance exceeds **300** (anti-teleport).
- Blocked while `is_dead`.
- Position persists to `characters`.

## Spawning & respawn
- **Seeding:** `Seeder::seedSpawns()` reads each `world_data/monsters/<zone>.json`, and for every spawn group/monster creates `min_count` spawns at deterministically spread positions. Only monsters that exist as `monster_templates` are spawned (FK safety).
- **Death:** `WorldRepository::killSpawn()` sets `is_alive=0`, `respawn_at = now + 60s`.
- **Respawn:** `respawnDue()` (run by both the cron tick and lazy zone-load) flips due spawns back to alive at full HP. Idempotent and indexed on `respawn_at`.

## The cron tick (`cron/tick.php`)
Replaces the persistent realm process. Registered as a cron job (≤5 min):
```
*/5 * * * * php /home/USER/aethermoor/cron/tick.php
```
v1 tick: respawn due monsters + log. Future ticks: world events, announcements, scheduled spawns, decay. Fast and idempotent so overlapping runs are harmless.

## Why this shape (shared hosting)
| Old (Python) | New (PHP) |
|---|---|
| WebSocket world server, in-memory state | Poll `/world/zone/load`; state in `monster_spawns` |
| Always-on tick loop | `cron/tick.php` + lazy respawn on load |
| Per-process player maps | DB rows (`characters`, future `presence`) |

## Phase 1 scope vs later
- **In v1:** zones, single shared world, spawn/respawn, validated movement, polling load, cron respawn.
- **Later:** instanced zones, presence/visibility of other players, server-driven monster AI/patrol, dynamic spawn density from admin settings, zone transitions/connections (the `connections` data is seeded and ready).
