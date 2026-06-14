# Quest Generator Manual

## Endpoint

```
POST /api/admin/ai/generate/quest
Authorization: Bearer {token}   (admin_level >= 2)
```

## Input Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `zone` | string | Yes | Target zone key (e.g. `ashwood_forest`) |
| `theme` | string | Yes | Quest theme (betrayal, rescue, exploration, etc.) |
| `difficulty` | string | Yes | easy / normal / hard / elite |
| `level_min` | int | Yes | Minimum player level |
| `level_max` | int | Yes | Maximum player level |
| `quest_type` | string | Yes | kill / retrieval / escort / delivery / discovery / dungeon |
| `chain_length` | int | No | Number of quests in a chain (default 1) |
| `provider_key` | string | No | Override AI provider |

## Generated Output Structure

```json
{
  "quest_key": "the_missing_merchant",
  "name": "The Missing Merchant",
  "description": "...",
  "lore": "...",
  "zone_key": "ashwood_forest",
  "quest_type": "retrieval",
  "level_min": 3,
  "level_max": 7,
  "objectives": [
    {"type": "find", "target": "merchants_ledger", "count": 1, "description": "..."},
    {"type": "talk", "target": "npc_thordin", "description": "..."}
  ],
  "rewards": {
    "xp": 450,
    "gold": 120,
    "items": ["reward_amulet_01"]
  },
  "dialogue": {
    "offer": "...",
    "in_progress": "...",
    "complete": "..."
  },
  "chain": [
    {"chain_key": "missing_merchant_chain", "order": 1, "next_quest_key": "the_bandits_lair"}
  ],
  "npc_references": ["npc_guildmaster_heron"],
  "world_references": ["ashwood_shrine"],
  "balance_notes": "Retrieval quest, mid-chain. XP tuned for 1–2 players at level 5."
}
```

## Quest Chains

Set `chain_length > 1` to generate a multi-part quest chain. The AI will produce a series of quests with increasing stakes, shared dialogue continuity, and a `chain_key`. Each quest in the chain references `next_quest_key` to link them in the game engine.

## Quality Checks (Advisory)

- `level_min > level_max` — error (must fix before publish)
- `objectives` empty — error
- `zone_key` not in `zones` table — warning
- No XP, gold, or item rewards — warning

## Publish Effect

Published to the `quests` table and any associated chain rows. Quest chain linking is handled by the quest engine at runtime.

## Example

```bash
curl -X POST http://localhost:8000/api/admin/ai/generate/quest \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "zone": "ironhold",
    "theme": "corruption in the city guard",
    "difficulty": "normal",
    "level_min": 5,
    "level_max": 10,
    "quest_type": "discovery",
    "chain_length": 3,
    "provider_key": "null"
  }'
```
