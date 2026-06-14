# Quest Builder Manual

Aethermoor Phase 3 — Administrator Reference

---

## Overview

The Quest Builder creates quest chains, individual quests, their objectives, rewards, and dependency relationships. All quest content is versioned and can be published without code changes.

All endpoints require `admin_level >= 2`.

---

## Quest Chains

Quest chains group related quests into a narrative sequence. Chains enable sequential unlocking and branch tracking.

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/quest-chains` | List chains |
| GET | `/api/admin/builder/quest-chains/{key}` | Get chain with quests |
| POST | `/api/admin/builder/quest-chains` | Create chain |
| PUT | `/api/admin/builder/quest-chains/{key}` | Update chain |
| DELETE | `/api/admin/builder/quest-chains/{key}` | Delete chain |

### Create Quest Chain

```json
POST /api/admin/builder/quest-chains
{
  "chain_key": "troll_menace",
  "name": "The Troll Menace",
  "description": "Drive back the forest troll incursion.",
  "metadata": { "icon": "chain_troll.png", "repeatable": false }
}
```

---

## Quests

### Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/quests` | List quests |
| GET | `/api/admin/builder/quests/{key}` | Get quest detail |
| POST | `/api/admin/builder/quests` | Create quest |
| PUT | `/api/admin/builder/quests/{key}` | Update quest |
| DELETE | `/api/admin/builder/quests/{key}` | Delete quest |
| POST | `/api/admin/builder/quests/{key}/publish` | Publish quest |

### Create Quest

```json
POST /api/admin/builder/quests
{
  "quest_key": "troll_menace_1",
  "name": "Thin the Herd",
  "description": "The trolls grow bold. Kill enough to send a message.",
  "chain_key": "troll_menace",
  "chain_order": 1,
  "level_min": 5,
  "level_max": 10,
  "giver_npc_key": "ranger_aldric",
  "turn_in_npc_key": "ranger_aldric",
  "metadata": { "repeatable": false }
}
```

`chain_order` determines the sequential position within the chain. Leave `null` for standalone quests.

### Publish Quest

```json
POST /api/admin/builder/quests/{key}/publish
{}
```

Moves the quest to `published` status and upserts it into the live `quests` table.

---

## Objectives

Objectives define what the player must do to complete the quest.

### Endpoint

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/quests/{key}/objectives` | List objectives |
| POST | `/api/admin/builder/quests/{key}/objectives` | Add objective |
| PUT | `/api/admin/builder/quests/{key}/objectives/{id}` | Update objective |
| DELETE | `/api/admin/builder/quests/{key}/objectives/{id}` | Remove objective |

### Objective Types

| Type | Required Fields | Description |
|------|----------------|-------------|
| `kill` | `target_key`, `target_count` | Kill N of a monster type |
| `collect` | `target_key`, `target_count` | Collect N of an item |
| `talk` | `target_key` | Speak to an NPC |
| `reach` | `target_key` | Reach a zone or location |
| `escort` | `target_key` | Escort an NPC to safety |

### Add Objective

```json
POST /api/admin/builder/quests/{key}/objectives
{
  "objective_type": "kill",
  "target_key": "forest_troll",
  "target_count": 8,
  "description": "Slay 8 Forest Trolls",
  "optional": false
}
```

Multiple objectives can exist. The quest is complete when all non-optional objectives are satisfied.

---

## Rewards

Rewards are granted when the quest is turned in.

### Endpoint

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/quests/{key}/rewards` | List rewards |
| POST | `/api/admin/builder/quests/{key}/rewards` | Add reward |
| PUT | `/api/admin/builder/quests/{key}/rewards/{id}` | Update reward |
| DELETE | `/api/admin/builder/quests/{key}/rewards/{id}` | Remove reward |

### Reward Types

| Type | Required Fields |
|------|----------------|
| `xp` | `quantity` |
| `gold` | `quantity` |
| `item` | `target_key`, `quantity` |
| `faction_rep` | `target_key` (faction), `quantity` |

### Add Reward

```json
POST /api/admin/builder/quests/{key}/rewards
{
  "reward_type": "xp",
  "quantity": 500
}
```

```json
POST /api/admin/builder/quests/{key}/rewards
{
  "reward_type": "item",
  "target_key": "ranger_badge",
  "quantity": 1
}
```

---

## Prerequisites

Prerequisites lock a quest behind other quests or conditions.

### Endpoint

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/builder/quests/{key}/prerequisites` | List prerequisites |
| POST | `/api/admin/builder/quests/{key}/prerequisites` | Add prerequisite |
| DELETE | `/api/admin/builder/quests/{key}/prerequisites/{id}` | Remove prerequisite |

### Add Prerequisite

```json
POST /api/admin/builder/quests/{key}/prerequisites
{
  "required_quest_key": "intro_ranger_quest",
  "notes": "Player must meet Aldric first"
}
```

A quest cannot list itself as its own prerequisite (self-reference guard is enforced server-side).

---

## Version History

Every publish creates a version snapshot. History is accessible at:

```
GET /api/admin/content/quest/{key}/history
```

See [content_versioning.md](content_versioning.md).
