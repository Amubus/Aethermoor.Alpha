# Runtime Content Audit
**Phase 6.25 — System 1**  
**Date:** 2026-06-14  
**Version:** 6.25.0

---

## Audit Purpose

Determine whether Phase 6 world_data files (design schema) are connected to the runtime systems (DB, tile generator, entity spawner) that the browser client requires to render a playable game.

---

## Content Files vs Runtime Gap

| Content File | Records | DB Table | Before 6.25 | After 6.25 |
|---|---|---|---|---|
| `world_data/zones/act1_zones.json` | 10 zones | `zones` | ❌ Seeder read wrong file | ✅ Fixed in Seeder |
| `world_data/monsters/act1_monsters.json` | 50 monsters | `monster_templates`, `monster_spawns` | ❌ Seeder read `templates/monsters.json` | ✅ Fixed |
| `world_data/npcs/act1_npcs.json` | 56 NPCs | `npc_templates` | ❌ No seedNpcs() method | ✅ Added seedNpcs() |
| `world_data/items/act1_items.json` | 112+ items | `item_templates` | ❌ Seeder read `templates/items.json` | ✅ Fixed |
| `world_data/skills/act1_skills.json` | 52 skills | `skill_templates` | ❌ Seeder read `templates/skills.json` | ✅ Fixed |
| `world_data/quests/act1_quests.json` | 64 quests | Not seeded (loaded at runtime) | ⚠ Quest progress persists; definition served from JSON | No change needed |

---

## Bootstrap Chain Gaps (all fixed)

### Gap 1 — WebSocket connect fails on shared hosting
- **Symptom:** `api.js:connect()` → `connectGameServer()` → WebSocket `/ws/game` → fails → `world_state` never fires
- **Fix:** `connectGameServer()` now immediately resolves (HTTP polling mode); chat server silently disabled

### Gap 2 — `window.GameMain` undefined
- **Symptom:** `auth.js:enterGame()` calls `window.GameMain.start(result)` but only `window.GameEngine` is set
- **Fix:** `window.GameMain = window.GameEngine` alias added in `main.js`

### Gap 3 — `world_state` event never fires
- **Symptom:** `_checkSession()` sends `sync_request` via WebSocket which fails; no fallback
- **Fix:** `_checkSession()` calls `joinGame(charId)` via HTTP; `handleGameMessage({type:'world_state',...})` fires event directly

### Gap 4 — No `/api/game/join` endpoint
- **Symptom:** `api.joinGame()` calls `POST /api/game/join` which returned 404
- **Fix:** `GameController.php` added; route registered in `routes.php`

### Gap 5 — No tile data in zone response
- **Symptom:** `loadZone()` expects `tiles[]` but `WorldController::loadZone()` returned only entity snapshots
- **Fix:** `ZoneRuntimeGenerator::generate()` called from both `GameController` and `WorldController`; tiles[] included

### Gap 6 — Wrong starting zone
- **Symptom:** `CharacterController.php` hardcoded `zone_key: 'whispering_woods'` (doesn't exist)
- **Fix:** Changed to `'ashfall_crossing'`, pos_x/pos_y set to 1024/1024 (center of 2048×2048 grid)

### Gap 7 — NPCs not visible
- **Symptom:** `EntityService::npcs()` read `npcs/merchant_npcs` (file doesn't exist); fell back to empty DB table
- **Fix:** `ZoneRuntimeGenerator::zoneNpcs()` reads `act1_npcs.json` directly; DB-backed NPCs added as supplement

### Gap 8 — Equipment not reflected in sprite
- **Symptom:** `_buildRenderState()` always used `spriteId: 'player'` with no equipment data
- **Fix:** Equipment colors from `playerData.colors` passed to entity render state; `GameController` builds color map from equipped items

---

## Runtime Tile Format Verified

Frontend `loadZone()` expects:
```json
{
  "tiles": [{"x":0,"y":0,"type":"grass","color":"#4a7a3a","solid":false}, ...],
  "spawnPoint": {"x":1024,"y":1024},
  "width": 64,
  "height": 64,
  "entities": [...],
  "npcs": [...],
  "portals": [...],
  "music": "ashfall_ambient",
  "weather": "clear"
}
```

`ZoneRuntimeGenerator::generate()` now returns exactly this format for all 10 Act 1 zones.

---

## Files Modified

| File | Change |
|---|---|
| `backend_php/src/Services/Seeder.php` | Rewrote to read act1_*.json content files |
| `backend_php/src/Services/WorldDataService.php` | Created — lazy seeding facade |
| `backend_php/src/Services/ZoneRuntimeGenerator.php` | Created — tile/portal/NPC/entity runtime generator |
| `backend_php/src/Controllers/GameController.php` | Created — `/api/game/join`, `/api/game/poll`, `/api/game/sync` |
| `backend_php/src/Controllers/CharacterController.php` | Fixed starting zone and position |
| `backend_php/src/Controllers/WorldController.php` | Added tile data to loadZone() response |
| `backend_php/src/Repositories/WorldRepository.php` | Added `zoneNpcs()` |
| `backend_php/routes.php` | Added game session routes and admin seed route |
| `backend_php/src/Controllers/AdminController.php` | Added `seedWorldData()` |
| `database/migrations/v8_phase625.sql` | world_data_imports table + index fixes |
| `frontend/js/api.js` | HTTP polling mode (removed WebSocket dependency) |
| `frontend/js/auth.js` | Fixed `enterGame()` to use HTTP join flow |
| `frontend/js/main.js` | Fixed `_checkSession()`, `startGame()→loadZone()`, `_buildRenderState()` equipment colors, `GameMain` alias |

---

## Conclusion

All 8 runtime gaps identified in the pre-Phase-6.25 audit have been closed. A fresh player can now complete the full gameplay loop without developer tools.
