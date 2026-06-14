# NPC Builder Manual

Aethermoor Phase 3 — Administrator Reference

---

## Overview

The NPC Builder creates non-player characters that exist in the game world. It covers four subsystems: NPC Templates, Dialogue Trees, Shops, and Factions.

All endpoints require `admin_level >= 2`.

---

## NPC Types

| Type | Behaviour |
|------|-----------|
| `generic` | Non-interactive ambient NPC |
| `vendor` | Opens a shop when interacted with |
| `quest_giver` | Offers / completes quests |
| `guard` | Patrol NPC; attacks hostile players |
| `trainer` | Teaches skills |
| `banker` | Opens storage/banking interface |

---

## NPC Templates

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/npcs` | List NPC templates |
| GET | `/api/admin/builder/npcs/{key}` | Get NPC detail |
| POST | `/api/admin/builder/npcs` | Create NPC |
| PUT | `/api/admin/builder/npcs/{key}` | Update NPC |
| DELETE | `/api/admin/builder/npcs/{key}` | Delete NPC |
| POST | `/api/admin/builder/npcs/{key}/publish` | Publish NPC |

### Create NPC

```json
POST /api/admin/builder/npcs
{
  "npc_key": "elara_merchant",
  "name": "Elara the Merchant",
  "npc_type": "vendor",
  "zone_key": "whispering_forest",
  "pos_x": 42,
  "pos_y": 37,
  "dialogue_key": "elara_greeting",
  "shop_key": "elara_shop",
  "faction_key": "traders_guild",
  "metadata": { "portrait": "elara.png" }
}
```

### Publish NPC

Publishing moves the NPC to `status = 'published'` and upserts it into the live `npc_templates` table. It becomes visible to all players in the zone on the next zone snapshot poll.

```json
POST /api/admin/builder/npcs/{key}/publish
{}
```

---

## Dialogue Trees

Dialogue trees are structured conversation flows. They use a node-based model where each node has text, optional choices, and optional action triggers.

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/dialogues` | List dialogue trees |
| GET | `/api/admin/builder/dialogues/{key}` | Get dialogue with nodes |
| POST | `/api/admin/builder/dialogues` | Create dialogue |
| PUT | `/api/admin/builder/dialogues/{key}` | Update dialogue |
| DELETE | `/api/admin/builder/dialogues/{key}` | Delete dialogue |

### Create Dialogue

```json
POST /api/admin/builder/dialogues
{
  "dialogue_key": "elara_greeting",
  "name": "Elara Greeting",
  "nodes": [
    {
      "id": "root",
      "text": "Welcome, traveller! What can I do for you?",
      "choices": [
        { "text": "I'd like to buy something.", "next": "shop_prompt" },
        { "text": "Nothing, thanks.", "next": null }
      ]
    },
    {
      "id": "shop_prompt",
      "text": "Of course! Here are my wares.",
      "action": "open_shop",
      "next": null
    }
  ]
}
```

Nodes are stored as JSON. The client dialogue engine walks the tree using `id` references.

---

## Shops

Shops are inventory lists shown to the player when they interact with a vendor NPC.

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/shops` | List shops |
| GET | `/api/admin/builder/shops/{key}` | Get shop with items |
| POST | `/api/admin/builder/shops` | Create shop |
| PUT | `/api/admin/builder/shops/{key}` | Update shop |
| DELETE | `/api/admin/builder/shops/{key}` | Delete shop |
| POST | `/api/admin/builder/shops/{key}/items` | Add item to shop |
| DELETE | `/api/admin/builder/shops/{key}/items/{template_key}` | Remove item from shop |

### Create Shop

```json
POST /api/admin/builder/shops
{
  "shop_key": "elara_shop",
  "name": "Elara's General Goods",
  "currency": "gold",
  "metadata": { "restock_hours": 24 }
}
```

### Add Item to Shop

```json
POST /api/admin/builder/shops/{key}/items
{
  "template_key": "health_potion_minor",
  "buy_price": 50,
  "sell_price": 20,
  "stock": -1
}
```

`stock: -1` means unlimited. A positive integer limits available quantity.

---

## Factions

Factions track player reputation with NPC groups. NPCs can belong to one faction.

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/factions` | List factions |
| GET | `/api/admin/builder/factions/{key}` | Get faction detail |
| POST | `/api/admin/builder/factions` | Create faction |
| PUT | `/api/admin/builder/factions/{key}` | Update faction |
| DELETE | `/api/admin/builder/factions/{key}` | Delete faction |

### Create Faction

```json
POST /api/admin/builder/factions
{
  "faction_key": "traders_guild",
  "name": "Traders' Guild",
  "description": "Merchants and traders of the realm.",
  "default_reputation": 0,
  "tiers": [
    { "min": -1000, "max": -500, "label": "Hostile" },
    { "min": -499,  "max": 0,    "label": "Unfriendly" },
    { "min": 1,     "max": 500,  "label": "Neutral" },
    { "min": 501,   "max": 1000, "label": "Friendly" },
    { "min": 1001,  "max": 9999, "label": "Exalted" }
  ]
}
```

---

## Approval Workflow

NPCs start in `draft` status. The recommended flow before publishing:

1. Create NPC (status = `draft`)
2. Transition to `review` via `/api/admin/content/versions/{id}/transition`
3. Transition to `approved`
4. Call `/api/admin/builder/npcs/{key}/publish` — transitions to `published` and makes the NPC live

See [content_versioning.md](content_versioning.md) for full workflow details.
