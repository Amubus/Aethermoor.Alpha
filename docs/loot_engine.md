# Aethermoor — Loot Engine (Phase 2 · System 4)

> **Status:** Implemented. `LootEngine` replaces `LootService` with full rarity
> rolling, affix generation, and smart-loot scaling. `LootService` is retained
> as a thin backwards-compatible shim.

## Architecture

```
Monster kill
  └─► LootEngine::rollDrops($lootTable, $charLevel, $magicFind)
        ├─ For each entry: roll chance (0..1 vs entry.chance)
        ├─ Roll item level (charLevel ± 3, clamped to min/max_ilvl)
        ├─ rollRarity() → Normal/Magic/Rare/Epic/Legendary/Unique
        └─ rollAffixes() → prefix + suffix stats
              ├─ Load pool from world_data/items/item_system_expanded.json
              ├─ Also merges game_data_mined/Items/item_modifiers.json (prefixes/suffixes)
              └─ Falls back to synthetic affixes when no pool data
  └─► LootEngine::createAndGrant($specs, $characterId)
        ├─ ItemRepository::createInstance(key, owner, qty, rolled_stats, rarity)
        └─ ItemRepository::addToInventory()
```

## Rarity tiers

| Rarity | Weight (of 1000) | Affix count | Description |
|---|:---:|:---:|---|
| Normal | 620 | 0 | Base item, no affixes |
| Magic | 280 | 1–2 | Blue item, light affixes |
| Rare | 75 | 3–4 | Yellow item, significant affixes |
| Epic | 18 | 4–5 | Purple item, powerful affixes |
| Legendary | 5 | 5–6 | Orange item, exceptional affixes |
| Unique | 2 | 0 (fixed stats) | Specific legendary with fixed mods |
| Set | — | Fixed per set | Phase 3 (set bonus tracking) |

Magic Find (`$magicFind` 0–300) shifts up to 80 weight points from Normal/Magic
into Rare/Epic/Legendary/Unique. At 300 MF, Legendary chance triples.

## Affixes

Affixes are loaded from two sources (merged):
1. `world_data/items/item_system_expanded.json` → `affix_pools.{item_type}[]`
2. `game_data_mined/Items/item_modifiers.json` → `prefixes[]` + `suffixes[]`

Each affix entry:
```json
{
  "id": "prefix_shaper",
  "type": "prefix",
  "tier": "t1",
  "ilvl_required": 1,
  "item_types": ["weapon", "armor"],
  "spawn_weight": 100,
  "mods": [{"stat": "physical_damage", "min": 3, "max": 5}]
}
```

Affixes are picked by **weighted random selection** (`spawn_weight`), filtered by
`ilvl_required ≤ item_level`. Each affix can appear only once per item.
Stat values are rolled in `[min, max]` and stored in `items.rolled_stats` JSON.

## Smart loot

The item level is constrained to `charLevel ± 3`, clamped to `[min_ilvl, max_ilvl]`
from the drop table entry. This ensures characters don't receive items that are
drastically under- or over-leveled.

## Item instance data

```json
// items.rolled_stats example (Rare sword with 3 affixes)
{
  "physical_damage": 8,
  "strength": 5,
  "crit_chance": 3
}
```

`items.rarity` stores the rolled rarity string. Both are visible to
`ItemRepository::inventory()` and `ItemRepository::equipment()`.

## Drop table format

```json
// monster_templates.loot_table
[
  {"template_key": "sword_iron",    "chance": 0.15, "min_ilvl": 1, "max_ilvl": 10},
  {"template_key": "potion_health", "chance": 0.40, "min_ilvl": 1, "max_ilvl": 5},
  {"template_key": "boots_leather", "chance": 0.10, "min_ilvl": 2, "max_ilvl": 15}
]
```

## Boss loot

Bosses receive 5× XP and 5× gold. Additionally:
- Loot engine runs with full affix rolling.
- A guaranteed rare+ item is added from the boss loot map (defined in `InstanceService`).
- Boss loot items are placed directly in inventory (Phase 2 MVP; Phase 3 adds
  loot window for party need/greed roll).
