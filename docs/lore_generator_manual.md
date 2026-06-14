# Lore Generator Manual

## Endpoint

```
POST /api/admin/ai/generate/lore
Authorization: Bearer {token}   (admin_level >= 2)
```

## Input Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `region` | string | Yes | Region or zone key the lore pertains to |
| `faction` | string | No | Faction the lore centers on |
| `theme` | string | Yes | Thematic focus (founding war, ancient curse, political intrigue) |
| `event` | string | No | Specific historical event to detail |
| `category` | string | Yes | history / book / journal / legend / rumor / political / faction / world |
| `provider_key` | string | No | Override AI provider |

## Categories

| Category | Description | Typical Length |
|----------|-------------|----------------|
| `history` | In-world historical account | 200–600 words |
| `book` | A book or scroll a player might find | 300–800 words |
| `journal` | Personal diary entries | 150–400 words |
| `legend` | Oral tradition / folk myth | 200–500 words |
| `rumor` | Short rumor NPC might whisper | 50–150 words |
| `political` | Formal proclamation or treaty | 200–500 words |
| `faction` | Faction history or doctrine | 200–600 words |
| `world` | Encyclopedic world knowledge | 300–700 words |

## Generated Output Structure

```json
{
  "lore_key": "iron_covenant_founding",
  "title": "The Iron Covenant: Birth of an Alliance",
  "lore_type": "history",
  "content": "In the third year of the Age of Ash, when the Shadowlords' armies swept...",
  "region_key": "ironhold",
  "faction_key": "iron_covenant",
  "tags": ["history", "ironhold", "war", "covenant"],
  "world_references": ["crestfall_pass", "the_ashening"],
  "writing_notes": "Written as an official chronicle. Mentions founding members by name for NPC hooks."
}
```

## Lore Builder (Manual)

For hand-authored lore use the builder API:

```
POST   /api/admin/builder/lore               — Create manually
GET    /api/admin/builder/lore               — List (filter by type, region, status)
GET    /api/admin/builder/lore/{key}         — Show
PUT    /api/admin/builder/lore/{key}         — Update
DELETE /api/admin/builder/lore/{key}         — Delete (unpublished only)
POST   /api/admin/builder/lore/{key}/publish — Publish
```

Builder lore bypasses the AI audit workflow and publishes directly. Use for world-building documents that don't need AI assistance.

## Quality Checks (Advisory)

- `content` under 50 words — info (lore content is very short)
- `region_key` not in `regions` table — warning
- `faction_key` not in `factions` table — info

## Publish Effect

AI-generated lore is published to the `lore_entries` table with status `published`. The `lore_key` is the canonical identifier.

Published lore is available to clients via:
- `GET /api/content/lore` — paginated list (filter by `lore_type`, `region_key`)
- `GET /api/content/lore/{key}` — single entry

## Example

```bash
curl -X POST http://localhost:8000/api/admin/ai/generate/lore \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "region": "ironhold",
    "faction": "Iron Covenant",
    "theme": "founding war",
    "event": "Battle of Crestfall",
    "category": "history",
    "provider_key": "null"
  }'
```
