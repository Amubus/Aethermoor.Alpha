# Content Quality Control System

## Design Philosophy

Quality checks are **advisory only**. No check ever blocks generation, editing, or manual publishing. Administrators retain full control over all content decisions. The purpose of QC is to surface likely problems before they reach players, not to enforce constraints automatically.

## When Checks Run

1. **Automatically at generation time** — after the AI response is parsed, before the draft is saved. Warnings are stored in `draft.quality_warnings` (JSON array).
2. **On demand** — via `POST /api/admin/ai/workspace/qc` with any content type and data payload.

## Warning Structure

```json
{
  "code": "WARN_QUEST_LEVEL_RANGE",
  "severity": "info | warn | error",
  "message": "Human-readable explanation of the issue and suggested fix."
}
```

Severity levels:
- `info` — minor issue or missing optional content; safe to publish
- `warn` — potential balance or consistency issue; review recommended
- `error` — data problem that will likely break the game (e.g. min > max, missing key) — fix before publish

## Checks by Content Type

### NPC Checks

| Code | Severity | Condition |
|------|----------|-----------|
| `WARN_MISSING_KEY` | warn | `npc_key` absent from generated data |
| `WARN_DUPLICATE_KEY` | error | Key already exists in `npc_templates` |
| `WARN_DUPLICATE_NAME` | warn | Name already used by another NPC |
| `WARN_FACTION_UNKNOWN` | info | `faction_alignment` not in `factions` table |
| `WARN_NO_WORLD_NOTES` | info | `world_notes` field missing or empty |
| `WARN_ITEM_NOT_FOUND` | info | Item key in `shop_suggestions` not in `item_templates` |

### Quest Checks

| Code | Severity | Condition |
|------|----------|-----------|
| `WARN_QUEST_LEVEL_RANGE` | error | `level_min > level_max` |
| `WARN_ZONE_NOT_FOUND` | warn | `zone_key` not in `zones` table |
| `WARN_QUEST_NO_REWARD` | warn | Zero XP, gold, and items |
| `WARN_QUEST_NO_OBJECTIVES` | error | `objectives` array is empty |

### Item Checks

| Code | Severity | Condition |
|------|----------|-----------|
| `WARN_ITEM_HIGH_VALUE` | warn | `vendor_value > level * 200` |
| `WARN_ITEM_NO_AFFIXES` | warn | magic/rare/unique/legendary item with no affixes |
| `WARN_WEAPON_NO_DAMAGE` | warn | Weapon with no damage stat in `base_stats` |

### Skill Checks

| Code | Severity | Condition |
|------|----------|-----------|
| `WARN_SKILL_NO_COST` | warn | Active skill with zero mana cost and zero cooldown |
| `WARN_SKILL_NO_SCALING` | warn | `scaling` array is empty |
| `WARN_SKILL_SCALING_FLAT` | info | Damage does not increase at some scaling rank |
| `WARN_SKILL_SYNERGY_MISSING` | info | Synergy skill key not in `skill_templates` |

### Lore Checks

| Code | Severity | Condition |
|------|----------|-----------|
| `WARN_LORE_SHORT` | info | Content under 50 words |
| `WARN_LORE_REGION_MISSING` | warn | `region_key` not in `regions` table |
| `WARN_LORE_FACTION_MISSING` | info | `faction_key` not in `factions` table |

### Common Checks (all types)

| Code | Severity | Condition |
|------|----------|-----------|
| `WARN_MISSING_KEY` | warn | Primary key field absent |
| `WARN_DUPLICATE_KEY` | error | Key already exists in live table |
| `WARN_DUPLICATE_NAME` | warn | Name/title already used |
| `WARN_QC_ERROR` | info | QC check itself threw an exception (never fatal) |

## On-Demand QC Endpoint

```
POST /api/admin/ai/workspace/qc
{
  "content_type": "quest",
  "data": { ... }
}
```

Returns `{"warnings": [...]}`. Use this to check manual edits before approving, or to validate imported content.

## Implementation Note

QC is wrapped in a `try/catch` inside `AIAuditService::createDraft()`. If any database error occurs during a check (e.g. a table doesn't exist yet), the check is skipped and a `WARN_QC_ERROR` info warning is recorded instead. This ensures QC can never prevent a draft from being created.
