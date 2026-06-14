# World Builder Manual

Aethermoor Phase 3 — Administrator Reference

---

## Overview

The World Builder lets administrators create and manage every geographic element of Aethermoor without touching code. It covers six subsystems: Regions, Zones, Weather Templates, World Events, Spawn Rules, and Zone Weather assignments.

All endpoints require `admin_level >= 2`.

---

## Regions

Regions group zones thematically (e.g. "Verdant Lowlands", "Frostpeak Mountains"). Each region carries a level range and optional metadata.

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/regions` | List all regions |
| GET | `/api/admin/builder/regions/{key}` | Get region detail |
| POST | `/api/admin/builder/regions` | Create region |
| PUT | `/api/admin/builder/regions/{key}` | Update region |
| DELETE | `/api/admin/builder/regions/{key}` | Delete region |
| POST | `/api/admin/builder/regions/{key}/clone` | Clone region |

### Create Region

```json
POST /api/admin/builder/regions
{
  "region_key": "verdant_lowlands",
  "name": "Verdant Lowlands",
  "description": "Rolling farmland south of the capital.",
  "level_min": 1,
  "level_max": 15,
  "metadata": { "biome": "grassland", "pvp": false }
}
```

`region_key` must be unique, lowercase, and use underscores only.

### Clone Region

Copies the region row to a new key. Does **not** clone child zones.

```json
POST /api/admin/builder/regions/{key}/clone
{ "new_key": "verdant_lowlands_copy" }
```

---

## Zones

Zones are individual areas players inhabit. Each zone belongs to a region and carries its own level band.

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/zones` | List zones (optional `?region_key=`) |
| POST | `/api/admin/builder/zones` | Create zone |
| PUT | `/api/admin/builder/zones/{key}` | Update zone |
| POST | `/api/admin/builder/zones/{key}/clone` | Clone zone |
| PUT | `/api/admin/builder/zones/{key}/weather` | Assign weather template |

### Create Zone

```json
POST /api/admin/builder/zones
{
  "zone_key": "whispering_forest",
  "name": "Whispering Forest",
  "region_key": "verdant_lowlands",
  "level_min": 3,
  "level_max": 8,
  "weather_enabled": true,
  "metadata": { "ambient": "forest_birds" }
}
```

### Assign Weather to Zone

```json
PUT /api/admin/builder/zones/{key}/weather
{ "weather_key": "light_rain" }
```

Pass `null` for `weather_key` to clear the zone's weather.

---

## Weather Templates

Weather templates define atmospheric effects. They are assigned to zones.

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/weather` | List templates |
| POST | `/api/admin/builder/weather` | Create template |
| PUT | `/api/admin/builder/weather/{key}` | Update template |
| DELETE | `/api/admin/builder/weather/{key}` | Delete template |

### Create Weather Template

```json
POST /api/admin/builder/weather
{
  "weather_key": "heavy_rain",
  "name": "Heavy Rain",
  "effects": {
    "visibility": 60,
    "movement_speed_modifier": 0.9,
    "fire_damage_modifier": 0.8
  }
}
```

The `effects` object is freeform JSON consumed by the game client.

---

## World Events

Timed or triggered events that alter zone behaviour (boss invasions, holiday events, etc.).

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/events` | List events |
| GET | `/api/admin/builder/events/{key}` | Get event detail |
| POST | `/api/admin/builder/events` | Create event |
| PUT | `/api/admin/builder/events/{key}` | Update event |
| DELETE | `/api/admin/builder/events/{key}` | Delete event |

### Create World Event

```json
POST /api/admin/builder/events
{
  "event_key": "goblin_invasion_2026",
  "name": "Goblin Invasion",
  "event_type": "timed",
  "zone_key": "whispering_forest",
  "start_at": "2026-07-01 00:00:00",
  "end_at": "2026-07-07 23:59:59",
  "config": {
    "spawn_multiplier": 3,
    "special_drops": ["goblin_crown"],
    "boss_key": "goblin_warlord"
  }
}
```

`event_type` is one of: `timed`, `triggered`, `recurring`.

---

## Spawn Rules

Spawn rules define which monsters appear in a zone, how many, and how fast they respawn.

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/spawn-rules` | List rules (optional `?zone_key=`) |
| GET | `/api/admin/builder/spawn-rules/{key}` | Get rule detail |
| POST | `/api/admin/builder/spawn-rules` | Create rule |
| PUT | `/api/admin/builder/spawn-rules/{key}` | Update rule |
| DELETE | `/api/admin/builder/spawn-rules/{key}` | Delete rule |

### Create Spawn Rule

```json
POST /api/admin/builder/spawn-rules
{
  "rule_key": "forest_goblins",
  "zone_key": "whispering_forest",
  "monster_key": "goblin_scout",
  "min_count": 3,
  "max_count": 6,
  "respawn_seconds": 60,
  "spawn_config": {
    "patrol": true,
    "aggro_range": 3
  }
}
```

---

## Content Versioning Integration

Creating a region or zone automatically creates a `draft` content version. Use the Content Versioning system to promote it through `draft → review → approved → published`. Publishing a zone writes it back to the live `zones` table so it appears in the game.

See [content_versioning.md](content_versioning.md) for the full workflow.

---

## Audit Logging

Every create / update / delete / clone operation is recorded in `audit_logs` with:
- `actor_id` — admin account ID
- `action` — e.g. `create_region`, `update_zone`
- `target_type` / `target_key`
- `changes` — JSON diff of before/after
- `created_at`

Logs are immutable and cannot be deleted through the API.
