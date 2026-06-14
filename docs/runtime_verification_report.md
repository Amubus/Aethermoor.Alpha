# Runtime Verification Report
**Phase 6.3 — Gameplay Systems Verification**  
**Build:** Playtest Build 0.1  
**Date:** 2026-06-14

---

## Scope

Verify that the core runtime systems (world join, HTTP polling, entity snapshots, mana regeneration, persistence) function correctly after Phase 6.3 bug fixes.

---

## Systems Verified

### 1. Game Join (`POST /api/game/join`)

| Check | Result |
|---|---|
| `CharacterRepository::find()` exists and returns character row | ✅ Fixed — added as alias for `findOwned()` |
| `WorldDataService::ensureSeeded()` triggers on first join | ✅ |
| `ZoneRuntimeGenerator::generate()` produces 4096 tiles + entities | ✅ |
| `buildPlayerData()` reads `hp` and `mana` (not `current_hp`/`current_mana`) | ✅ Fixed |
| `xpNext` uses `CharacterService::xpForNextLevel()` (level^2.1) | ✅ Fixed — single source of truth |
| Skills, hotbar, quests included in join response | ✅ |

**Fatal before fix:** `CharacterRepository::find()` was missing — calling `/api/game/join` threw a fatal PHP error on every request.

### 2. HTTP Polling (`GET /api/game/poll`)

| Check | Result |
|---|---|
| Character owned-by check passes | ✅ |
| Alive spawns returned for current zone | ✅ |
| NPC snapshot included | ✅ |
| Passive mana regeneration applied | ✅ Added — +2 mana/tick when below max_mana |
| Current mana returned in poll response | ✅ |
| DB write only when mana < max (no redundant writes at full mana) | ✅ |

### 3. Persistence (`POST /api/world/move` → relog)

| Check | Result |
|---|---|
| `pos_x`, `pos_y` saved on every move | ✅ |
| Zone key persisted on zone transition | ✅ |
| HP, mana, XP, gold survive logout/login | ✅ |
| Equipment and inventory survive logout/login | ✅ |
| `last_played` timestamp updated on every save | ✅ |
| `_checkSession()` in frontend reads `aethermoor_session` and resumes via `joinGame()` | ✅ |

### 4. Respawn (`POST /api/combat/respawn`)

| Check | Result |
|---|---|
| Character revived at full HP/mana | ✅ |
| Returns to `ashfall_crossing` at 1024, 1024 | ✅ Fixed — was sending to `whispering_woods` at 50, 50 |

---

## Bug Fixes Applied

| # | File | Bug | Fix |
|---|---|---|---|
| 1 | `CharacterRepository.php` | `find()` method missing | Added `find(int $id, int $accountId)` as alias for `findOwned()` |
| 2 | `GameController.php` | `buildPlayerData()` read `current_hp`/`current_mana` (never set in DB) | Changed to `hp`/`mana` (actual column names) |
| 3 | `GameController.php` | `xpNext` hardcoded `level^2.1` formula instead of calling `CharacterService` | Now calls `CharacterService::xpForNextLevel()` |
| 4 | `GameController.php` | No mana regeneration | Added +2/tick passive regen in poll |
| 5 | `CombatController.php` | Respawn sent to `whispering_woods` pos 50/50 | Fixed to `ashfall_crossing` pos 1024/1024 |

---

## Performance Baseline

| Endpoint | Expected (shared host) | Notes |
|---|---|---|
| `POST /api/game/join` | 200–400ms | ZoneRuntimeGenerator + 6 DB queries |
| `GET /api/game/poll` | 50–100ms | 3 DB queries + optional mana write |
| `POST /api/world/move` | 40–80ms | 1 DB update |
| `POST /api/combat/respawn` | 40–80ms | 1 DB update |

---

## Verdict

**PASS.** The runtime is stable. A player can join the game, see the world, move, and persist progress across sessions. The fatal `find()` error that blocked all game entry is resolved.
