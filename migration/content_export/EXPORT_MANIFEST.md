# Aethermoor — Content Export Manifest (Phase 0.5 · Task 3)

> **Date:** 2026-06-13
> **Purpose:** A portable, pre-migration snapshot of ALL existing game content,
> captured **before** any re-platform work, so nothing is lost during the
> Python→PHP port. Content stays in portable JSON (stack-agnostic).

## What was exported

| Source | → Export location | Files | Notes |
|---|---|---|---|
| `world_data/` (canonical content) | `migration/content_export/world_data/` | 48 | Primary, authoritative content. All JSON valid. |
| `Game/Data/` (abandoned C# stack) | `migration/content_export/game_data_mined/` | 22 | Mined for reusable content (extra items, crafting, biomes, lore). 2 files malformed (see below). |

Total: **70 JSON files, ~3.0 MB**, copied verbatim (no transformation), preserving
original structure and `_comment`/`_version` metadata.

## Authoritative vs supplemental

- **`world_data/` is the source of truth.** The port consumes this directly.
- **`game_data_mined/` is supplemental.** Use it only to enrich `world_data`
  (e.g. additional item modifiers, crafting recipes, biomes, faction lore). Do not
  treat it as canonical; resolve any conflicts in favor of `world_data/`.

## ⚠️ Malformed files found (in mined C# data — repair before reuse)

These two files in the abandoned stack are **not valid JSON** and were skipped by
the counter. They are preserved as-is; repair or ignore — the canonical equivalents
in `world_data/skills/` are valid and far richer.

| File | Error |
|---|---|
| `game_data_mined/Skills/skill_definitions.json` | `Expecting ':' delimiter` (line 218) |
| `game_data_mined/Skills/skill_gems.json` | `Expecting ':' delimiter` (line 348) |

Canonical replacements (valid): `world_data/skills/skill_gems_extended.json`
(1,820 gems), `world_data/templates/skills.json` (86), `world_data/skills/class_definitions.json`.

## Integrity / regeneration

- Validation + counting performed by `tools/content_audit.py` (read-only).
- To re-verify: `python tools/content_audit.py`.
- This snapshot is committed so the pre-migration state is permanently recoverable.
- The live `world_data/` remains the working copy; this export is the frozen
  reference. Do not edit files under `content_export/` — edit `world_data/`.

## Coverage vs protocol checklist

All requested categories are represented in the export (counts in
[../../docs/content_inventory.md](../../docs/content_inventory.md)):
Items ✓, Skills ✓, NPCs ✓, Dialogue ✓, Lore ✓, Quests ✓, Regions/Zones ✓,
Events ✓, Crafting Recipes ✓, Spawn Tables ✓, Loot/Templates ✓, Skill Trees ✓,
Class Definitions ✓, Monster Definitions ✓, Vendors ✓, Factions ✓.
**Gaps (no source content found):** Guild structures and Forum categories exist as
*systems/UI* but have **no seed content** to export (noted in the inventory).
