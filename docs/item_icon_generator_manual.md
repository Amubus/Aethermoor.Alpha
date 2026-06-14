# Item Icon Generator Manual

## Overview

The Item Icon Generator produces 64×64 inventory icons for weapons, armor, consumables, crafting materials, and quest items. Icons use an isometric single-item view with transparent background.

## Endpoint

```
POST /api/admin/assets/generate/item-icon
Authorization: Bearer {admin_token}
```

## Request Body

```json
{
  "item_category": "weapon",
  "name": "Iron Sword",
  "rarity": "common",
  "enchanted": false,
  "style": "pixel_art",
  "content_key": "icon_iron_sword"
}
```

### Parameters

| Field | Required | Values | Default | Description |
|-------|----------|--------|---------|-------------|
| `item_category` | Yes | `weapon`, `armor`, `consumable`, `material`, `quest_item`, `crafting_component` | — | Item category |
| `name` | Yes | string | — | Item name |
| `rarity` | No | `common`, `uncommon`, `rare`, `epic`, `legendary` | `common` | Controls border glow/aura in prompt |
| `enchanted` | No | bool | `false` | Adds arcane glow/rune effects |
| `style` | No | `pixel_art`, `painted`, `photorealistic` | `pixel_art` | Art style |
| `content_key` | No | string | — | Game item key |

## Rarity Visual Treatment

| Rarity | Prompt Effect |
|--------|--------------|
| common | Grey border, plain |
| uncommon | Green subtle glow |
| rare | Blue magical aura |
| epic | Purple radiant glow |
| legendary | Golden aura, ornate frame |
| + enchanted | Arcane runes added |

## Item Categories

| Category | Examples |
|----------|---------|
| `weapon` | Swords, bows, staves, axes |
| `armor` | Helmets, chestplates (as icons, not equipment display) |
| `consumable` | Potions, food, scrolls |
| `material` | Ore, wood, cloth, gems |
| `quest_item` | Unique story items with glow |
| `crafting_component` | Ingredients, components |

## Recommended `content_key` Format

`icon_{item_key}` — e.g. `icon_iron_sword`, `icon_health_potion_small`, `icon_dragon_scale`

## Response

```json
{
  "ok": true,
  "data": {
    "draft": {
      "id": 44,
      "asset_type": "item_icon",
      "title": "Iron Sword (Common Weapon)",
      "status": "generated",
      "width": 64,
      "height": 64
    },
    "warnings": []
  }
}
```

## Future: Automatic Generation

When new items are created via ItemBuilderController, item icons can be auto-generated using the item's `item_type`, `rarity`, and `name` fields. The `enchanted` flag maps to the item's `has_enchantment` property.
