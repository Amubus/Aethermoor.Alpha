# Sprite Generator Manual

## Overview

The Sprite Generator produces top-down RPG character sprites for player classes, monsters, bosses, and NPCs. Each sprite is a single animation frame at 64×64 pixels in pixel art style with a transparent background.

## Endpoint

```
POST /api/admin/assets/generate/sprite
Authorization: Bearer {admin_token}
```

## Request Body

```json
{
  "subject_type": "player_class",
  "name": "Warrior",
  "variant": "idle",
  "direction": "south",
  "style": "pixel_art",
  "rarity": "common",
  "content_key": "sprite_warrior_idle_south"
}
```

### Parameters

| Field | Required | Values | Default | Description |
|-------|----------|--------|---------|-------------|
| `subject_type` | Yes | `player_class`, `monster`, `boss`, `npc`, `enemy` | — | Type of subject |
| `name` | Yes | string | — | Entity name (e.g. "Warrior", "Goblin Scout") |
| `variant` | No | `idle`, `walk`, `attack`, `cast`, `hit`, `death` | `idle` | Animation frame |
| `direction` | No | `south`, `north`, `east`, `west` | `south` | Facing direction |
| `style` | No | `pixel_art`, `painted`, `photorealistic` | `pixel_art` | Art style |
| `rarity` | No | `common`, `uncommon`, `rare`, `epic`, `legendary` | `common` | Visual rarity flair |
| `content_key` | No | string | — | Game entity key; set before publish |

## Output Dimensions

64×64 pixels, PNG with transparent background.

## Animation Variants

All 24 combinations of variant × direction form a complete sprite sheet for a single entity:

| Variant | Description |
|---------|-------------|
| idle | Resting stand pose |
| walk | Mid-step walking animation frame |
| attack | Weapon swing pose |
| cast | Spellcasting with magical effect |
| hit | Recoil from damage |
| death | Fallen/death pose |

## Batch Generation

To generate all 24 animation frames for one character, call the endpoint 24 times, once per `{variant, direction}` combination. Use `SpriteGeneratorService::allVariants()` for the full list. Set `content_key` to `sprite_{entity}_{variant}_{direction}` (e.g. `sprite_warrior_idle_south`).

## Subject Types

### `player_class`
Use the character class name as `name`. The prompt describes a humanoid hero with class-appropriate equipment.

### `monster`
Use the monster key name. Generates an enemy creature in a combat-ready pose.

### `boss`
Similar to monster but with "powerful and imposing" emphasis.

### `npc`
Friendly townsperson appearance, non-combat pose.

### `enemy`
Generic hostile combatant.

## Naming Convention

Recommended `content_key` format: `sprite_{entity_key}_{variant}_{direction}`

Examples:
- `sprite_warrior_idle_south`
- `sprite_goblin_scout_attack_west`
- `sprite_elder_dragon_death_north`

## Response

```json
{
  "ok": true,
  "data": {
    "draft": {
      "id": 42,
      "draft_key": "a1b2c3d4e5f6...",
      "asset_type": "sprite",
      "title": "Player_class: Warrior — Idle (South)",
      "status": "generated",
      "file_path": "/path/to/storage/assets/sprites/a1b2c3d4.png",
      "width": 64,
      "height": 64,
      "format": "png",
      "provider_key": "null",
      "model": "null-asset-v1"
    },
    "warnings": []
  }
}
```

## Workflow After Generation

1. Review: `POST /api/admin/assets/drafts/{id}/review` with `{notes}`
2. Approve: `POST /api/admin/assets/drafts/{id}/approve`
3. Publish: `POST /api/admin/assets/drafts/{id}/publish` with `{content_key}`

## Future: Automatic Generation

When a new player class, monster, boss, or NPC entity is created in the content builders, the sprite system can automatically generate all 24 animation variants with no architectural changes. The `SpriteGeneratorService::allVariants()` method returns the full variant matrix. Batch calls to the generate endpoint with the correct `content_key` per variant populate the manifest automatically.
