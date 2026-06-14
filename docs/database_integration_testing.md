# Aethermoor — Database Integration Testing (Phase 1.5 · Task 3)

> **Date:** 2026-06-14
> **Harness:** [`tests/integration/loop_test.php`](../tests/integration/loop_test.php) — drives the HTTP API and asserts persistence directly against MySQL.
> **Result:** ✅ **57/57** (3 rounds) and **38/38** (2 rounds) on a clean install. All persistence verified.

## Approach
Each assertion either calls the live API or queries the database (via the app's
`Database` layer) to confirm rows were written/updated correctly. Tests run N
fresh-account playthroughs and reset live world state between rounds for isolation.

## Verified persistence

| Concern | How verified | Result |
|---|---|---|
| **Registration** | POST `/auth/register` → row in `accounts` (`SELECT ... WHERE username`) | PASS |
| **Login** | POST `/auth/login` → token; `accounts.last_login` updated | PASS |
| **Session persistence** | token row in `sessions`; logout sets `revoked=1`; revoked token → 401 | PASS |
| **Character creation** | POST `/characters` → row in `characters` with correct `account_id` (ownership) | PASS |
| **Character loading** | GET `/characters/{id}` returns DB state | PASS |
| **Character saving** | POST `/characters/{id}/save` → `pos_x/pos_y/hp/mana` persisted (server-clamped) | PASS |
| **Experience persistence** | kills award XP; `characters.level/experience` updated; re-login shows same | PASS |
| **World persistence** | `monster_spawns` flips `is_alive=0` on kill + `respawn_at`; respawn revives | PASS |
| **Inventory persistence** | loot → rows in `items` + `inventory`; survive reload | PASS |
| **Equipment persistence** | equip moves row inventory→`equipment`; removed from `inventory` (verified both tables) | PASS |
| **Gold persistence** | `characters.gold` matches API after combat (`SELECT gold` == API) | PASS |
| **Audit logging** | `audit_logs` rows for `account.login`, `character.create`, `bug.*`, admin actions | PASS |

## Transaction integrity
- Kill rewards (XP + gold + loot inserts + spawn death) run inside a single
  `Database::transaction()` — verified the **reentrant** fix (equip and loot both
  nest transaction calls; previously this threw, now joins the outer transaction).
- Equip/unequip move items atomically between `inventory` and `equipment`
  (`UNIQUE(item_id)` on both prevents duplication).

## Representative real output
```
Round 1: kills=10 attacks=66 deaths=3 loot=12 levelUps=1 -> L2 xp=152 gold=53
Round 2: kills=10 attacks=66 deaths=4 loot=10 levelUps=1 -> L2 xp=152 gold=66
RESULT: 38 passed, 0 failed
```
Assertions include `gold matches DB`, `character persisted in DB (owned)`,
`audit_logs records login`, and `character progress persisted across re-login`.

## How to run
```
# 1) install against a (throwaway) DB; 2) start the API; 3):
php tests/integration/loop_test.php 3 http://127.0.0.1:8099
```

## Status
**Database integration: VERIFIED.** Every required persistence concern
(registration, login, character CRUD, inventory, equipment, experience, world
state, sessions, audit logging) is asserted against the real database and passes.
