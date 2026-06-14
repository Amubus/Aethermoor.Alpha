# NPC Generator Manual

## Endpoint

```
POST /api/admin/ai/generate/npc
Authorization: Bearer {token}   (admin_level >= 2)
```

## Input Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `race` | string | Yes | Character race (human, elf, dwarf, orc, etc.) |
| `region` | string | Yes | Home region or zone key |
| `role` | string | Yes | Occupation/role (blacksmith, innkeeper, guard captain, etc.) |
| `personality` | string | No | Personality traits (gruff, cheerful, mysterious, etc.) |
| `faction` | string | No | Faction affiliation |
| `theme` | string | No | Thematic angle (war veteran, noble exile, etc.) |
| `difficulty` | string | No | Intended challenge/power level |
| `provider_key` | string | No | Override AI provider (default: highest-priority enabled) |
| `model` | string | No | Override model name |
| `temperature` | float | No | Generation temperature 0.0–1.0 (default 0.8) |

## Generated Output Structure

The AI is instructed to return a JSON object with these fields:

```json
{
  "name": "Theron Ashvale",
  "npc_key": "theron_ashvale",
  "race": "human",
  "role": "blacksmith",
  "biography": "...",
  "background": "...",
  "personality": "Gruff but fair, hides a war-scarred heart behind brusque words.",
  "dialogue": {
    "greeting": "...",
    "quest_offer": "...",
    "farewell": "..."
  },
  "quest_hooks": ["...", "..."],
  "shop_suggestions": ["iron_sword", "chain_mail"],
  "faction_alignment": "iron_covenant",
  "world_notes": "Placed in Ironhold smithy district, near the forge district gate.",
  "balance_notes": "Mid-tier vendor, no rare stock until player reaches level 10."
}
```

## Quality Checks (Advisory)

After generation the system automatically checks:
- Duplicate `npc_key` in `npc_templates` — blocks publish until resolved
- Duplicate `name` in `npc_templates` — warns, does not block
- `faction_alignment` existence in `factions` table — info if faction not yet created
- `shop_suggestions` item key existence in `item_templates` — info if items not yet created
- Presence of `world_notes` — info if missing

Warnings appear in `draft.quality_warnings` and are advisory only.

## Publish Effect

When approved and published, the draft data is passed to `NpcBuilderService::create()` which inserts/updates a row in `npc_templates`. The `npc_key` becomes the canonical identifier for the NPC in the game world.

## Example Request

```bash
curl -X POST http://localhost:8000/api/admin/ai/generate/npc \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "race": "dwarf",
    "region": "stonehold",
    "role": "merchant",
    "personality": "shrewd, boisterous",
    "faction": "Merchant League",
    "theme": "travelling trader with secrets",
    "provider_key": "null"
  }'
```

## Editing Before Publish

Draft data can be edited before approval:

```bash
curl -X PUT http://localhost:8000/api/admin/ai/drafts/{id} \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "Thordin Ironpurse", "npc_key": "thordin_ironpurse"}'
```

Only non-published, non-archived drafts can be edited.
