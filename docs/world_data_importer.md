# World Data Importer
**Phase 6.25 — System 2–3 Reference**  
**Date:** 2026-06-14

---

## Overview

The World Data Importer converts Phase 6 design-schema JSON files into the production DB rows consumed by the runtime engine. It is idempotent: running it multiple times produces the same result.

---

## Architecture

```
world_data/*.json          ← Design source of truth (Phase 6)
       ↓
ContentService::load()     ← Path-relative JSON loader with caching
       ↓
Seeder::run()              ← Per-table upsert logic
       ↓
WorldDataService           ← Facade: ensureSeeded() / importAll()
       ↓
DB tables                  ← zones, monster_templates, monster_spawns,
                              npc_templates, item_templates, skill_templates
```

---

## Source File → DB Table Mapping

| Source File | DB Table | Upsert Key |
|---|---|---|
| `world_data/zones/act1_zones.json` | `zones` | `zone_key` |
| `world_data/monsters/act1_monsters.json` | `monster_templates` | `monster_key` |
| `world_data/monsters/act1_monsters.json` | `monster_spawns` | (rebuilt, no key — DELETE+INSERT) |
| `world_data/npcs/act1_npcs.json` | `npc_templates` | `npc_key` |
| `world_data/items/act1_items.json` | `item_templates` | `template_key` |
| `world_data/skills/act1_skills.json` | `skill_templates` | `skill_key` |

Legacy `world_data/templates/*.json` files are also read as fallback but act1_* takes priority.

---

## Triggering an Import

### Automatic (on first game join)
`WorldDataService::ensureSeeded()` is called from `GameController::join()` and `WorldController::loadZone()`. If `zones` table is empty, it runs the full seeder automatically. Subsequent calls are no-ops (memoized).

### Manual (admin panel)
```
POST /api/admin/world/seed
Authorization: Bearer <admin_token>
```
Returns per-table counts. Requires `admin_level >= 2`.

### CLI (Afrihost SSH)
```bash
php -r "require 'backend_php/vendor/autoload.php'; \Aethermoor\Services\Seeder::run();"
```

---

## Import Versioning

Every import records itself in `world_data_imports`:
```sql
CREATE TABLE world_data_imports (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    content_version VARCHAR(16) NOT NULL,
    imported_at     DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    results_json    JSON        NULL,
    UNIQUE KEY (content_version)
);
```

Current version: `6.25.0`. Bump `WorldDataService::CONTENT_VERSION` when content changes are breaking.

---

## NPC Position Assignment

`act1_npcs.json` has no x/y positions (design-level data). `Seeder::seedNpcs()` calculates positions using:
- Zone spawn point from `act1_zones.json` (as center)
- Grid layout: 4 columns, 140px x-spacing, 120px y-spacing
- Clamped to zone bounds (64px margin from edges)
- Stored in `npc_templates.pos_x/pos_y`

Same calculation used by `ZoneRuntimeGenerator::zoneNpcs()` for live runtime placement.

---

## Monster Spawn Seeding

`seedSpawns()` **deletes all existing spawns and rebuilds** to ensure clean state. This means:
- Any monsters killed during testing are reset on next seed
- Boss monsters get exactly 1 spawn; pack monsters get `pack_size.min` spawns
- Positions use a seeded PRNG for deterministic placement

---

## Idempotency Guarantees

| Table | Method | Re-run behavior |
|---|---|---|
| `zones` | ON DUPLICATE KEY UPDATE | Existing zones updated with fresh data |
| `monster_templates` | ON DUPLICATE KEY UPDATE | Templates refreshed |
| `monster_spawns` | DELETE + INSERT | Always rebuilt from scratch |
| `npc_templates` | ON DUPLICATE KEY UPDATE | NPC data refreshed |
| `item_templates` | ON DUPLICATE KEY UPDATE | Items refreshed |
| `skill_templates` | ON DUPLICATE KEY UPDATE | Skills refreshed |
