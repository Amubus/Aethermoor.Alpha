# Aethermoor — Itemization Framework (Phase 2 · System 5)

> **Status:** Implemented. Fully data-driven itemization across 6 rarity tiers
> with affixes, prefixes, suffixes, and unique item detection.

## Rarity tiers

| Tier | Key | Visual (game convention) | Affixes |
|---|---|---|---|
| Normal | `normal` | White | 0 — base stats only |
| Magic | `magic` | Blue | 1–2 affixes |
| Rare | `rare` | Yellow | 3–4 affixes |
| Epic | `epic` | Purple | 4–5 affixes |
| Legendary | `legendary` | Orange | 5–6 affixes |
| Set | `set` | Green | Fixed per set (Phase 3) |
| Unique | `unique` | Unique art | Fixed mods, no affixes |

## Data model

```sql
-- Item template (base type)
item_templates (template_key, name, item_type, equip_slot, level_req, rarity, base_stats JSON, ...)

-- Item instance (rolled copy)
items (id, template_key, owner_id, quantity, rolled_stats JSON, rarity)
```

`base_stats` — fixed stats from the template (from `world_data/templates/items.json`).
`rolled_stats` — instance-specific affixes rolled at drop time by `LootEngine`.

## Item types and equipment slots

| Item type | Equip slots |
|---|---|
| weapon | `main_hand`, `off_hand` |
| armor | `head`, `chest`, `hands`, `legs`, `feet` |
| jewelry | `ring_left`, `ring_right`, `amulet` |
| consumable | Not equippable (stackable) |
| misc | Not equippable |

## Affix system

Each item instance can have rolled affixes stored in `rolled_stats`:

```json
{
  "physical_damage": 8,
  "attack_speed": 3,
  "strength": 5,
  "crit_chance": 2
}
```

Stats from `rolled_stats` are **additive** to `base_stats` when computing combat stats.
`CharacterService::combatStats()` merges equipped `base_stats` + `rolled_stats`.

## Unique items

Uniques are defined in `world_data/items/item_system_expanded.json` under `uniques[]`.
A unique item has fixed `rolled_stats` (not random) and a unique name. In Phase 2,
unique detection uses `rarity = 'unique'` in the items table.

## Set items (Phase 3)

Set items are grouped by `set_bonuses` in `item_system_expanded.json`. Full set bonus
tracking (counting how many pieces a character has equipped and applying set bonuses)
is Phase 3 content work. The data definitions exist in world_data already.

## Admin item management

```
GET  /api/admin/items             — list all item templates
GET  /api/admin/loot/{monster_key} — view a monster's drop table
```

Item templates are seeded from `world_data/templates/items.json` by the installer.
To add/modify items: edit the JSON file, re-run the seeder, or update the DB directly.
