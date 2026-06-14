# Item Generator Manual

## Endpoint

```
POST /api/admin/ai/generate/item
Authorization: Bearer {token}   (admin_level >= 2)
```

## Input Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | Yes | weapon / armor / accessory / consumable / material |
| `level` | int | Yes | Item level (1–100) |
| `theme` | string | Yes | Thematic style (dark enchanted, holy light, nature, etc.) |
| `rarity` | string | Yes | normal / magic / rare / unique / legendary |
| `class` | string | No | Intended class (warrior, mage, ranger, etc.) |
| `damage_style` | string | No | melee_physical / melee_elemental / ranged / spell |
| `provider_key` | string | No | Override AI provider |

## Generated Output Structure

```json
{
  "template_key": "shadowbite_axe",
  "name": "Shadowbite",
  "item_type": "weapon",
  "rarity": "rare",
  "level_req": 10,
  "class_req": null,
  "base_stats": {
    "damage_min": 28,
    "damage_max": 45,
    "attack_speed": 1.3
  },
  "affixes": [
    {"type": "prefix", "name": "Shadow", "stat": "life_leech_pct", "value": 3},
    {"type": "suffix", "name": "of the Hunt", "stat": "attack_speed_pct", "value": 10}
  ],
  "lore": "Forged in the shadows of the Ashwood, this blade hungers for life force.",
  "vendor_value": 840,
  "drop_suggestions": ["ashwood_forest_chest_rare", "bandit_captain"],
  "balance_notes": "Strong for level 10, borderline if attack speed stacks. Cap affixes at 2.",
  "visual_prompt": "A dark steel axe with shadow wisps trailing from the blade, glowing runes on handle."
}
```

The `visual_prompt` field is stored in `draft_data` and consumed by Phase 5 asset generation to automatically create item artwork.

## Quality Checks (Advisory)

- `vendor_value` exceeds `level × 200` — balance warning
- `rarity` is magic/rare/unique/legendary but `affixes` is empty — warning
- `item_type = weapon` but no damage stat in `base_stats` — warning

## Publish Effect

Published to `item_templates`. The `template_key` is the canonical game identifier.

## Rarity × Affix Guidelines (Suggested)

| Rarity | Max Affixes | Notes |
|--------|-------------|-------|
| normal | 0 | No magical properties |
| magic | 1–2 | 1 prefix or 1 suffix or both |
| rare | 3–6 | Mix of prefixes and suffixes |
| unique | fixed | Named item, fixed modifiers |
| legendary | 4–8 | Unique modifiers only on legendary |

These are AI guidance values — the admin can edit before approval.

## Example

```bash
curl -X POST http://localhost:8000/api/admin/ai/generate/item \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "armor",
    "level": 25,
    "theme": "ancient dwarven forge",
    "rarity": "unique",
    "class": "warrior",
    "provider_key": "null"
  }'
```
