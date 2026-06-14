# Portrait Generator Manual

## Overview

The Portrait Generator produces 256×256 bust-shot portraits for player characters, NPCs, bosses, merchants, quest givers, and faction leaders. Portraits are used in dialogue windows, character screens, and story events.

## Endpoint

```
POST /api/admin/assets/generate/portrait
Authorization: Bearer {admin_token}
```

## Request Body

```json
{
  "subject_type": "npc",
  "name": "Elder Mira",
  "mood": "wise",
  "faction": "Mage Council",
  "style": "painted",
  "content_key": "portrait_elder_mira"
}
```

### Parameters

| Field | Required | Values | Default | Description |
|-------|----------|--------|---------|-------------|
| `subject_type` | Yes | `player`, `npc`, `boss`, `merchant`, `quest_giver`, `faction_leader` | — | Character role |
| `name` | Yes | string | — | Character name |
| `mood` | No | `neutral`, `friendly`, `stern`, `fearsome`, `wise`, `mysterious` | `neutral` | Facial expression/mood |
| `faction` | No | string | — | Optional faction affiliation shown in prompt |
| `class` | No | string | — | For player characters: class name |
| `style` | No | `painted`, `pixel_art`, `photorealistic` | `painted` | Art style |
| `content_key` | No | string | — | Game entity key |

## Output Dimensions

256×256 pixels, PNG, close-up bust shot.

## Subject Types

| Type | Use Case |
|------|----------|
| `player` | Player character's avatar in character screen |
| `npc` | Generic NPC shown in dialogue window |
| `boss` | Boss character before/after encounter |
| `merchant` | Shop owner portrait |
| `quest_giver` | Quest origin NPC |
| `faction_leader` | Major faction head |

## Mood Reference

| Mood | Generated Look |
|------|---------------|
| neutral | Calm and composed |
| friendly | Warm, welcoming smile |
| stern | Serious, no-nonsense |
| fearsome | Intimidating, menacing |
| wise | Thoughtful, knowing |
| mysterious | Enigmatic |

## Recommended `content_key` Format

`portrait_{entity_key}` — e.g. `portrait_elder_mira`, `portrait_goblin_king`, `portrait_player_warrior`

## Response

```json
{
  "ok": true,
  "data": {
    "draft": {
      "id": 43,
      "asset_type": "portrait",
      "title": "Npc Portrait: Elder Mira",
      "status": "generated",
      "width": 256,
      "height": 256
    },
    "warnings": []
  }
}
```

## Future: Automatic Generation

When a new NPC or faction leader is created via NpcBuilderController, the portrait system can auto-generate their portrait. The `subject_type` maps directly to NPC roles, and `mood` can be derived from the NPC's personality field.
