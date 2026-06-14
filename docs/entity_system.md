# Aethermoor — Entity System (Phase 2 · System 1)

> **Status:** Implemented. `EntityService` provides a unified snapshot API consumed
> by the polling zone-load endpoint.

## Overview

The Entity System defines and manages all in-game objects that exist in space:
players, monsters, NPCs, projectiles, ground loot, and interactive objects.
On the shared-hosting PHP architecture, entities are served as **polling snapshots**
rather than pushed via WebSockets.

## Entity Types

| Type | Backing store | Lifecycle | Notes |
|---|---|---|---|
| **Player** | `characters` table | Persistent | Loaded by `zone_key` |
| **Monster** | `monster_spawns` + `monster_templates` | World-persistent + respawn | AI state in `monster_ai_state` |
| **NPC** | `world_data/npcs/*.json` | Static (in-memory) | No DB row; loaded from content each request |
| **Projectile** | Transient (in-memory) | Single-request lifetime | Resolved server-side; included in skill result |
| **Loot** | `ground_items` | Expires after 5 min | Items waiting to be picked up |
| **Interactive Object** | `world_data/zones/zone_definitions.json` | Static per-zone | Chests, portals, switches |
| **Instance Monster** | `instance_spawns` | Instance-lifetime | Isolated copy per instance |

## EntityService API

```php
EntityService::snapshot(string $zoneKey, ?int $instanceId): array
```

Returns a complete entity snapshot:

```json
{
  "players":       [{"entity_type":"player","id":1,"name":"Hero",...}],
  "monsters":      [{"entity_type":"monster","id":5,"name":"Goblin",...}],
  "npcs":          [{"entity_type":"npc","id":"npc_smith","name":"Blacksmith",...}],
  "ground_items":  [{"entity_type":"loot","ground_id":3,"template_key":"sword_iron",...}],
  "interactables": [{"entity_type":"interactive_obj","obj_type":"chest",...}]
}
```

Called by:
- `POST /api/world/zone/load` — world zone snapshot (polling)
- `GET  /api/instance/{id}` — instance snapshot
- `GET  /api/admin/entities/{zone_key}` — admin read-only view

## Data flow (polling model)

```
Client (every ~500ms)
  └─► POST /api/world/zone/load {character_id}
        └─► WorldController::loadZone()
              ├─ WorldRepository::respawnDue()        lazy respawn tick
              ├─ MonsterAIService::evaluate()          AI transitions per monster
              └─ EntityService::snapshot()            full entity list
```

## Projectile entities

Projectiles are **transient** — the server resolves the hit before returning the
response. The client receives `entity_type: "projectile"` in the skill result and
animates it visually. No DB persistence is needed.

## Ground loot

When a monster is killed:
1. `LootEngine::rollDrops()` determines what drops.
2. Items are created in the `items` table (`owner_id = NULL`).
3. A `ground_items` row links the item to a zone position.
4. Items expire after 5 minutes (cleaned by `cron/tick.php`).
5. Players pick up items via `POST /api/world/pickup` (Phase 3 UI endpoint).

## Interactive objects

Interactive objects are defined in `world_data/zones/zone_definitions.json` under
the `interactables` array per zone. They are static (no DB row). The client shows
an interaction prompt when the player walks near one. Server-side handling (opening
a chest, entering a portal) is Phase 3 content work.
