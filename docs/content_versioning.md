# Content Versioning Manual

Aethermoor Phase 3 — Administrator Reference

---

## Overview

Content versioning tracks every change to game content through a controlled approval workflow. Every builder-created entity (monster, item, skill, NPC, quest, zone, region, event, weather, shop) participates in this system.

All endpoints require `admin_level >= 2`.

---

## The Content Lifecycle

```
draft → review → approved → published → archived
                              ↗
          review → draft (reject back)
```

| Status | Meaning |
|--------|---------|
| `draft` | Work in progress. Visible only to admins. Not in-game. |
| `review` | Submitted for approval. Locked from edits. |
| `approved` | Cleared for publishing. Not yet live. |
| `published` | Live in-game. Synced to authoritative tables. |
| `archived` | Retired. Hidden from normal lists. Not in-game. |

### Allowed Transitions

| From | To (allowed) |
|------|-------------|
| `draft` | `review`, `archived` |
| `review` | `approved`, `draft`, `archived` |
| `approved` | `published`, `review`, `archived` |
| `published` | `archived` |

A published version cannot be moved back to draft. To make changes, create a new draft version.

---

## Content Types

The versioning system covers:

`zone`, `region`, `monster`, `item`, `skill`, `npc`, `quest`, `event`, `weather`, `shop`

---

## Endpoints

| Method | Path | Action |
|--------|------|--------|
| GET | `/api/admin/content/versions` | List versions |
| GET | `/api/admin/content/versions/{id}` | Get version detail |
| POST | `/api/admin/content/versions` | Create draft |
| POST | `/api/admin/content/versions/{id}/transition` | Transition status |
| GET | `/api/admin/content/versions/{id}/allowed` | List allowed transitions |
| GET | `/api/admin/content/{type}/{key}/history` | Full history for entity |

---

## Creating a Draft

In normal builder workflows, drafts are created automatically when you create a new entity. You can also create manual snapshots for fine-grained version control.

```json
POST /api/admin/content/versions
{
  "content_type": "monster",
  "content_key": "forest_troll",
  "data": {
    "name": "Forest Troll",
    "level": 6,
    "max_hp": 320,
    "damage": 28
  },
  "notes": "Bumped HP for rebalance"
}
```

The response includes the `id` you need for subsequent transitions.

---

## Transitioning Status

```json
POST /api/admin/content/versions/{id}/transition
{ "status": "review" }
```

To reject a review back to draft:

```json
POST /api/admin/content/versions/{id}/transition
{ "status": "draft" }
```

To publish (makes the content live):

```json
POST /api/admin/content/versions/{id}/transition
{ "status": "published" }
```

On publish, `ContentVersioningService::syncLiveTable()` runs automatically. It upserts the version's JSON snapshot into the authoritative table for that content type:

| Content type | Authoritative table |
|---|---|
| `monster` | `monster_templates` |
| `item` | `item_templates` |
| `skill` | `skill_templates` |
| `npc` | `npc_templates` |
| `quest` | `quests` |
| `zone` | `zones` |
| `region` | `regions` |

The change is visible to players on the next API poll.

---

## Listing Versions

```
GET /api/admin/content/versions?type=monster&status=draft
```

Query parameters:
- `type` — filter by content type
- `status` — filter by status
- `limit` — max results (default 100, max 100)
- `offset` — pagination offset

---

## Version History for an Entity

```
GET /api/admin/content/monster/forest_troll/history
```

Returns all versions for a specific entity, newest first. Each version includes the full JSON snapshot, status, creator, and timestamps.

---

## Checking Allowed Transitions

```
GET /api/admin/content/versions/{id}/allowed
```

Returns the list of statuses this version can transition to given its current state. Useful for building admin UI conditionals.

---

## Builder Shortcuts

Each builder has a direct publish endpoint that handles the full draft → published transition in one step:

- `POST /api/admin/builder/monsters/{key}/publish`
- `POST /api/admin/builder/npcs/{key}/publish`
- `POST /api/admin/builder/items/{key}/publish`
- `POST /api/admin/builder/skills/{key}/publish`
- `POST /api/admin/builder/quests/{key}/publish`

These bypass the review/approval steps. For content that requires a multi-person approval workflow, use the versioning endpoints instead.

---

## Audit Trail

Every transition is logged in `audit_logs` with the actor's ID and a timestamp. Version history is immutable — once written, snapshots cannot be deleted.
