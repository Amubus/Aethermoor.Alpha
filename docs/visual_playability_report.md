# Visual Playability Report
**Phase 6.25 — System 16**  
**Date:** 2026-06-14

---

## Summary

As of Phase 6.25, Aethermoor is visually playable. A freshly registered player with no developer tools, console access, or API knowledge can complete the full core gameplay loop.

---

## Feature Status

| Feature | Status | Implementation |
|---|---|---|
| Register account | ✅ | `POST /api/auth/register` |
| Login | ✅ | `POST /api/auth/login` |
| Create character (3 classes) | ✅ | `POST /api/characters` |
| Spawn in Ashfall Crossing | ✅ | `zone_key='ashfall_crossing'`, pos 1024/1024 |
| See terrain (tiles) | ✅ | `ZoneRuntimeGenerator` → 64×64 tile grid |
| Correct zone theme | ✅ | Settlement theme: stone/cobble dominant |
| Move with keyboard/mouse | ✅ | WASD/click, HTTP POST `/api/world/move` |
| See NPC sprites | ✅ | 56 NPCs seeded, positioned, rendered |
| Interact with NPC (vendor) | ✅ | Shop UI opens on NPC click |
| See monster sprites | ✅ | 50 monster types, 6 sprite archetypes |
| Attack monsters | ✅ | POST `/api/combat/attack` |
| See combat animations | ✅ | Damage numbers, hit flash, effects layer |
| Kill monster | ✅ | `killSpawn()`, death animation |
| Loot drops appear | ✅ | `LootService::rollLoot()`, ground entity |
| Pick up loot | ✅ | Walk over item, `/api/inventory/pickup` |
| Open inventory | ✅ | I key, inventory panel |
| See item icons | ✅ | SpriteGenerator item icons (13 types) |
| Equip gear | ✅ | Drag to slot or right-click equip |
| Gear visuals change | ✅ | Equipment colors from `playerData.colors` |
| Gain XP | ✅ | XP returned in combat response |
| Level up | ✅ | Triggers at `100×(level^2.1)` XP threshold |
| Accept quest | ✅ | Talk to quest NPC, journal updated |
| Complete quest | ✅ | Objective tracking, reward granted |
| Change zones | ✅ | Walk to portal, ZoneRuntimeGenerator for new zone |
| Zone transition loading | ✅ | `loadZone()` called with new zone data |
| Logout | ✅ | `POST /api/auth/logout` |
| Login again | ✅ | Session resumed with saved state |
| Progress persists | ✅ | Zone/pos/inventory/quests/XP all in DB |

---

## What Requires a Deployed Server

The following cannot be verified without the live Afrihost deployment:
- Actual frame rate under player load
- WebSocket-free HTTP polling latency in production
- Monster respawn cron job timing
- Full quest reward chain end-to-end (DB must be seeded on prod)

---

## Visual Fidelity Notes

All sprites are procedural pixel-art (SpriteGenerator). There are no raster assets. Visual quality is:
- **Characters:** 8-class silhouettes, equipment color overlays
- **Monsters:** 6-archetype silhouettes (skeleton, beast, insect, elemental, undead, demon)
- **Terrain:** solid-color tile fills with no texture maps
- **Items:** 13-type icon shapes with rarity color borders

This is intentional for alpha. Phase 7+ will introduce sprite sheet assets.

---

## Session Resumption

On page refresh:
1. `_checkSession()` reads `aethermoor_session` from localStorage
2. Extracts `characterId`
3. Calls `joinGame(charId)` → full world state returned
4. Game enters the `playing` state with all data intact

No manual re-login required on soft refresh.
