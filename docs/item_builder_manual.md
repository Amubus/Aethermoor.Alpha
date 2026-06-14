# Item Builder Manual

Aethermoor Phase 3 — Administrator Reference

---

## Overview

The Item Builder creates weapon, armor, accessory, consumable, and miscellaneous item templates. It supports affix assignment, cloning, version control, and drop table integration.

All endpoints require `admin_level >= 2`.

---

## Item Types and Equipment Slots

### Item Types

`weapon`, `armor`, `accessory`, `consumable`, `material`, `quest`, `misc`

### Equipment Slots

`main_hand`, `off_hand`, `head`, `chest`, `legs`, `feet`, `hands`, `ring`, `neck`, `back`

Non-equippable item types (`consumable`, `material`, `quest`, `misc`) should omit `equip_slot`.

---

## Item Templates

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/items` | List items |
| GET | `/api/admin/builder/items/{key}` | Get item detail |
| POST | `/api/admin/builder/items` | Create item |
| PUT | `/api/admin/builder/items/{key}` | Update item |
| DELETE | `/api/admin/builder/items/{key}` | Delete item |
| POST | `/api/admin/builder/items/{key}/clone` | Clone item |
| POST | `/api/admin/builder/items/{key}/publish` | Publish item |

### Create Item

```json
POST /api/admin/builder/items
{
  "template_key": "sword_forest_guardian",
  "name": "Forest Guardian Sword",
  "item_type": "weapon",
  "equip_slot": "main_hand",
  "rarity": "uncommon",
  "level_req": 5,
  "base_stats": {
    "damage": 22,
    "attack_speed": 1.2
  },
  "description": "A blade carved from ancient oak, blessed by forest spirits.",
  "icon": "sword_oak.png",
  "metadata": {
    "stackable": false,
    "max_stack": 1,
    "tradeable": true
  }
}
```

### Rarity Values

`common`, `uncommon`, `rare`, `epic`, `legendary`

### Publish Item

```json
POST /api/admin/builder/items/{key}/publish
{}
```

Moves the item to `status = 'published'` and upserts it into the live `item_templates` table. Published items immediately become available for drops, shops, and rewards.

### Clone Item

```json
POST /api/admin/builder/items/{key}/clone
{
  "new_key": "sword_forest_guardian_t2",
  "new_name": "Ancient Forest Guardian Sword"
}
```

Cloning copies all base stats and metadata. The clone starts in `draft` status.

---

## Affix Pool

Affixes are randomized stat bonuses applied when the item drops. The affix pool for an item type comes from game data files.

```
GET /api/admin/builder/affixes/{item_type}
```

Returns the available affixes and their value ranges for the given item type. Use these when configuring drop assignments or item variants.

Example response:

```json
{
  "affixes": [
    { "key": "life_bonus",    "label": "Life",        "min": 10, "max": 50 },
    { "key": "damage_bonus",  "label": "Damage",      "min": 3,  "max": 15 },
    { "key": "crit_chance",   "label": "Crit Chance", "min": 1,  "max": 5 }
  ]
}
```

---

## Drop Assignment

Assign an item as a drop on a specific monster's loot table.

```
POST /api/admin/builder/items/{key}/assign-drop
```

```json
POST /api/admin/builder/items/sword_forest_guardian/assign-drop
{
  "monster_key": "forest_troll",
  "chance": 0.05
}
```

`chance` is a decimal from `0.0` (never) to `1.0` (always). This updates the monster's `loot_table` JSON directly.

To remove a drop, set `chance` to `0` or use the Monster Builder's loot table endpoint to edit the full table.

---

## Version History

Every publish creates a version snapshot. History is accessible at:

```
GET /api/admin/content/item/{key}/history
```

See [content_versioning.md](content_versioning.md).

---

## Approval Workflow

Items start in `draft` status. Recommended workflow before publishing to live:

1. Create item (`draft`)
2. Internal review → transition to `review`
3. Senior admin approval → transition to `approved`
4. Publish → `published`; item is live

The approval steps are optional for faster workflows — you can publish directly from `draft` if your team's process allows it.
