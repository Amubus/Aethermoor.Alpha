# Equipment Generator Manual

## Overview

The Equipment Generator produces 128×128 display images of equipped gear — armor pieces, weapons in display stance, rings, necklaces. These are used in character doll/paper-doll screens and item detail views.

## Endpoint

```
POST /api/admin/assets/generate/equipment
Authorization: Bearer {admin_token}
```

## Request Body

```json
{
  "slot": "chest",
  "name": "Chain Mail",
  "rarity": "uncommon",
  "damaged": false,
  "upgraded": false,
  "class_restriction": null,
  "style": "painted",
  "content_key": "equip_chain_mail"
}
```

### Parameters

| Field | Required | Values | Default | Description |
|-------|----------|--------|---------|-------------|
| `slot` | Yes | See slot list below | — | Equipment slot |
| `name` | Yes | string | — | Equipment name |
| `rarity` | No | `common`, `uncommon`, `rare`, `epic`, `legendary` | `common` | Rarity level |
| `damaged` | No | bool | `false` | Shows worn/cracked appearance |
| `upgraded` | No | bool | `false` | Shows upgrade runes/enhancements |
| `class_restriction` | No | string or null | `null` | Class that can equip this (shown in prompt) |
| `style` | No | `painted`, `pixel_art`, `photorealistic` | `painted` | Art style |
| `content_key` | No | string | — | Game equipment key |

## Equipment Slots

`head`, `chest`, `hands`, `legs`, `feet`, `main_hand`, `off_hand`, `two_hand`, `ring`, `necklace`, `cloak`, `belt`

## Variant Flags

### Damaged
Shows battle-scarred appearance: cracks, rust, torn fabric. Used for looted or durability-depleted items.

### Upgraded
Shows upgrade runes, superior craftsmanship, enhanced glow. Used for `+1`, `+2`, etc. tiers.

### Damaged + Upgraded
Combination: heavily repaired with visible upgrades (salvaged and reinforced look).

## Recommended `content_key` Format

`equip_{item_key}` — e.g. `equip_chain_mail`, `equip_iron_sword_main_hand`, `equip_ring_of_fire`

For variants: `equip_{item_key}_damaged`, `equip_{item_key}_upgraded`

## Response

```json
{
  "ok": true,
  "data": {
    "draft": {
      "id": 45,
      "asset_type": "equipment",
      "title": "Chain Mail — Uncommon Chest",
      "status": "generated",
      "width": 128,
      "height": 128
    },
    "warnings": []
  }
}
```

## Future: Automatic Generation

When new items are added via ItemBuilderController, equipment display images can be auto-generated from the item's slot, rarity, and name. The damaged/upgraded variants can be triggered by item condition/tier fields.
