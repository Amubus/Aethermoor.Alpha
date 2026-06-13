# Aethermoor — Content Inventory (Phase 0.5 · Task 4)

> **Date:** 2026-06-13
> **Method:** Programmatic count via `tools/content_audit.py` over the frozen
> export snapshot (`migration/content_export/`). Counts are entity-level (array
> lengths / entity-map sizes), not file counts. **All `world_data/` JSON is valid;**
> 2 mined C# files are malformed and excluded.
> **Correction to the Stage 1 audit:** the earlier "thin content" note reflected
> *file counts*, not entities. By entity count the content is **substantial** —
> especially the skill system.

## Headline totals (canonical `world_data/` unless noted)

| Category | Count | Source (key) |
|---|---:|---|
| **Skill gems** | **1,820** | `skills/skill_gems_extended.json` (support 800, auras 300, minion 200, special 200, curses 160) |
| **Passive tree nodes** | **1,362** | `skills/passive_tree.json` (+ 8 class roots) |
| **Keystone nodes** | **120** | `skills/keystone_nodes.json` |
| **Jewels** | **47** (+15 combos) | `skills/jewels.json` |
| **Skill templates** | **86** | `templates/skills.json` |
| **Quests** | **51** | `quests/main_story.json` (27) + `quests/side_quests.json` (24) |
| **Quest chains** | **6** | `quests/chains.json` |
| **Item templates** | **58** | `templates/items.json` |
| **Class items / set system** | **16 class_items** + socket/rarity system | `items/item_system_expanded.json` |
| **Vendors** | **37** | 6 `vendors/*` files (area 9, class 8, specialty 7, faction 6, hidden 5, general 2) |
| **NPCs** | **15** (+12 vendor-NPCs) | `npcs/*` (coastal 5, crossroads 6, woods 4) |
| **Classes** | **16** (+4 hybrid) | `characters/class_definitions_expanded.json`; 8 base in `skills/class_definitions.json` |
| **Zones** | **12** | `zones/zone_definitions.json` |
| **Zone spawn configs** | **12** | `respawn/zone_configs.json` |
| **Monster templates** | **10** | `templates/monsters.json` |
| **Monster zone spawn groups** | **~34** | 11 `monsters/*.json` (3–4 spawn groups each) |
| **Monster system types** | **28** | `monsters/monster_system.json` (damage/combat/movement/primary types) |
| **Crafting recipes** | **27** | `templates/recipes.json` |
| **Minion templates / system** | **50** | `minions/minion_system_expanded.json` (16 presets + groups/AI/armor/weapons) |
| **Dialogue entries** | **24** | `dialogue/npc_dialogue.json` (15) + `combat_lines.json` (9) |
| **Story acts** | **4** | `story/acts.json` |
| **Cutscenes** | **18** | `story/cutscenes.json` |
| **Codex / lore entries** | **17** | `story/codex.json` |
| **Factions** | **6** | `factions/factions.json` |
| **Events** | **6** | `events/event_definitions.json` |
| **Dungeons** | **5** | `dungeons/dungeon_definitions.json` |
| **Gathering nodes** | **35** | `gathering/plants.json` (20) + `minerals.json` (15) |

**Heuristic grand total: ~4,400 catalogued entities across 70 files** (skills
dominate at ~3,400).

## Per protocol checklist

| Requested metric | Total | Notes |
|---|---:|---|
| Total Items | **58 templates** + 16 class items + mined extras (base 17, currency 27, modifiers 30) | Rich item system w/ sockets, rarity, affixes |
| Total Skills | **1,820 gems / 86 templates / 1,362 passive nodes / 120 keystones / 47 jewels** | Deep PoE-style system — the project's standout asset |
| Total NPCs | **27** (15 named + 12 vendor NPCs) | Spread across 3 starter zones |
| Total Quests | **51** (+6 chains) | 27 main-story, 24 side |
| Total Regions | folded into Zones | No separate "region" layer; zones are the unit |
| Total Zones | **12** | Defined; spawn configs for 12 |
| Total Monsters | **10 templates / 8 enemy types / 15 codex** + ~34 spawn groups | Templates thin vs spawn coverage |
| Total Dialogue Entries | **24** | NPC + combat lines |
| Total Crafting Recipes | **27** (+115-entry crafting system mined from C#) | Crafting materials/stations/skills available to mine |
| Total Guild Systems | **0 seed entries** | Guild *system/tables/UI* exist; **no guild content** to seed |
| Total Forum Systems | **0 seed entries** | Forum *UI* exists; **no forum backend/content**; likely placeholder |

## Supplemental content available to mine (`game_data_mined/`, from abandoned C# stack)

Use to enrich `world_data`, not as canonical: **crafting_system** (115 entries:
41 materials, 24 recipes, 21 stations), **item_modifiers** (30: 15 prefixes/15 suffixes),
**currency_items** (27), **base_items** (17), **biomes** (13), **monster_codex** (15),
**faction lore** (8), **waypoints** (7). Two skill files malformed (see export manifest).

## Gaps & risks for the port

1. **Guild & forum content is absent** — systems exist but have no data. Either
   author content or descope for the playable-loop milestone (Phase 1 doesn't need them).
2. **Monster templates (10) are thin** relative to spawn coverage — expand during content work.
3. **Skill system is huge** (~3,400 entities) — porting its rules (allocation,
   gems, jewels, keystones) is the highest-effort, highest-value port (see feasibility).
4. **2 malformed mined JSON files** — repair or ignore (canonical equivalents exist).
5. Counts are **heuristic** (array-length based); treat as accurate to ±a few per file.

> Preservation status: **100% of existing content is exported and committed**
> (`migration/content_export/`). Nothing needs to be recreated; the port consumes
> `world_data/` directly.
