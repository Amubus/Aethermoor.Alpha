# World Asset Generator Manual

## Overview

The World Asset Generator produces environment art for the game world: terrain patches, buildings, props, dungeon segments, decorations, and seamlessly tileable textures. Monster art and NPC full-body art each have their own dedicated endpoints but share the same audit workflow.

## Endpoints

```
POST /api/admin/assets/generate/monster     — Monster battle art
POST /api/admin/assets/generate/npc-art     — NPC full-body display art
POST /api/admin/assets/generate/world-asset — Terrain/buildings/props/dungeons/tiles
```

---

## Monster Art Generator

`MonsterArtGeneratorService` — 256×256, transparent background, dynamic battle stance.

### Request Body

```json
{
  "name": "Goblin Scout",
  "monster_type": "humanoid",
  "level_tier": 1,
  "biome": "forest",
  "elite": false,
  "style": "painted",
  "content_key": "monster_goblin_scout"
}
```

### Parameters

| Field | Values | Default | Description |
|-------|--------|---------|-------------|
| `name` | string | — | Monster name |
| `monster_type` | `beast`, `undead`, `demon`, `elemental`, `humanoid`, `construct`, `dragon`, `aberration` | `beast` | Visual archetype |
| `level_tier` | 1–4 | 2 | Power level: 1=weak, 2=standard, 3=powerful, 4=boss-tier |
| `biome` | `forest`, `dungeon`, `desert`, `ocean`, `mountain`, `volcanic`, `shadow`, `celestial` | `dungeon` | Environmental coloring |
| `elite` | bool | false | Adds glowing elite aura |
| `style` | `painted`, `pixel_art` | `painted` | Art style |

### `content_key` Convention

`monster_{monster_key}` — e.g. `monster_goblin_scout`, `monster_fire_elemental`

---

## NPC Art Generator

`NpcArtGeneratorService` — 256×512 (tall portrait), transparent background, standing idle.

### Request Body

```json
{
  "name": "Blacksmith Joe",
  "npc_role": "blacksmith",
  "faction": "Ironworkers Guild",
  "mood": "friendly",
  "special_trait": "scarred from forge accident",
  "style": "painted",
  "content_key": "npc_art_blacksmith_joe"
}
```

### Parameters

| Field | Values | Default | Description |
|-------|--------|---------|-------------|
| `name` | string | — | NPC name |
| `npc_role` | `merchant`, `guard`, `innkeeper`, `blacksmith`, `wizard`, `farmer`, `noble`, `priest`, `thief`, `quest_giver` | `townsperson` | Visual archetype and props |
| `faction` | string or null | null | Faction affiliation for prompt |
| `mood` | `neutral`, `friendly`, `stern`, `mysterious`, `worried` | `neutral` | Demeanor |
| `special_trait` | string or null | null | Unique visual detail |
| `style` | string | `painted` | Art style |

### `content_key` Convention

`npc_art_{npc_key}` — e.g. `npc_art_blacksmith_joe`, `npc_art_elder_mira`

---

## World Asset Generator

`WorldAssetGeneratorService` — 128×128 (props/buildings) or 256×256 (terrain/dungeons).

### Request Body

```json
{
  "world_category": "building",
  "name": "Inn",
  "biome": "town",
  "time_of_day": "day",
  "damaged": false,
  "asset_subtype": null,
  "style": "pixel_art",
  "content_key": "world_inn"
}
```

### Parameters

| Field | Values | Default | Description |
|-------|--------|---------|-------------|
| `world_category` | `terrain`, `building`, `prop`, `dungeon`, `decoration`, `tile` | `prop` | Asset category |
| `name` | string | — | Asset name |
| `biome` | `forest`, `dungeon`, `desert`, `ocean`, `mountain`, `volcanic`, `shadow`, `celestial`, `town`, `grassland`, `swamp` | `forest` | Environmental context |
| `time_of_day` | `day`, `dusk`, `night`, `dawn`, `stormy` | `day` | Lighting variant |
| `damaged` | bool | false | Ruined/overgrown appearance |
| `asset_subtype` | string or null | null | Additional detail |
| `style` | string | `pixel_art` | Art style |

### Output Dimensions

| Category | Dimensions |
|----------|-----------|
| `terrain`, `dungeon` | 256×256 |
| `building`, `prop`, `decoration` | 128×128 |
| `tile` | 128×128 (seamlessly tileable) |

Note: `tile` assets are stored as `asset_type = 'tile'`; all others as `asset_type = 'world'`.

### `content_key` Convention

`world_{category}_{name_key}` — e.g. `world_building_inn`, `world_tile_stone_floor`, `world_terrain_forest_clearing`

---

## Future: Automatic World Generation

When new regions, zones, dungeons, or events are created:
- Terrain assets auto-generate from the zone's `biome` field
- Buildings auto-generate from zone `building_list`
- Dungeon segments auto-generate from dungeon `theme` and `tier`
- All auto-generated assets go through the same audit workflow before publication

The `WorldAssetGeneratorService::buildPrompt()` accepts the same fields the content builders produce, requiring no changes to the generator.
