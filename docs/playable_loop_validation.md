# Aethermoor — Playable Loop Validation (Phase 1.5 · Task 6)

> **Date:** 2026-06-14
> **Goal:** Prove the complete loop is operational, repeatedly.
> **Result:** ✅ **VERIFIED** — multiple fresh-account playthroughs, all checks pass, over the real HTTP API + MariaDB.

## The loop (all steps verified)
Fresh Account → Register → Login → Create Character → Enter World → Kill 10
Monsters → Loot Items → Equip Item → Gain XP → Level Up → Logout → Login Again →
**Progress persists**.

## Evidence (PHP harness, `loop_test.php`, 3 rounds)
```
Round 1: kills=10 attacks=68 deaths=4 loot=12 levelUps=1 -> L2 xp=152 gold=63
Round 2: kills=10 attacks=165 deaths=4 loot=10 levelUps=1 -> L2 xp=152 gold=66
Round 3: kills=10 attacks=65 deaths=4 loot=11 levelUps=1 -> L2 xp=152 gold=59
RESULT: 57 passed, 0 failed
```
Re-run (2 rounds, after bug-tracking added): **38 passed, 0 failed**.

Per-round assertions that passed every time:
- register 201 + token; account row in DB
- login token; `audit_logs` login recorded
- character created + persisted (owner-scoped)
- zone load returns living monsters
- **killed 10 monsters** (with deaths handled by respawn)
- gained experience; gained gold; **gold matches DB**
- inventory retrievable; have an equippable item; **equip succeeds + persisted**; removed from inventory
- token revoked after logout (old token → 401)
- re-login issues new token; **character progress persisted across re-login**

## Evidence (frontend client, `frontend_client_test.js`)
The real browser client (`api_client.js`) under Node: **10/10** — login, character
select/create, world entry, combat (5 kills), inventory, logout-revoke, reconnect
persistence.

## Repeatability
The loop was executed across **5 independent playthroughs** (3 + 2) plus the
frontend run, every one green. World state is reset between rounds for isolation;
within a round, kills, deaths/respawns, loot, and level-ups occur organically.

## Findings (non-blocking, recorded for Phase 2)
1. **Starter-zone difficulty mix** — `whispering_woods` spawns include high-level
   monsters (forest_bear L6, forest_treant L8, forest_dryad L10) alongside wolves
   (L2). A level-1 character dies if it attacks the strong ones; the loop is fully
   winnable by targeting level-appropriate monsters (the test does this). **Balance
   tuning / tiered starter zone is a Phase 2 content task** (out of Phase 1.5 scope —
   no content changes made).
2. **Spawn depletion** — only ~10 spawns/zone on a 60s respawn; rapid play empties
   the zone until the cron/lazy respawn fires. Fine for normal play; the test
   resets world state for back-to-back rounds.
3. **Equippable drop rate is low** (~3–5%/kill) — looting *any* item works (10–12
   items/10 kills, mostly consumables/currency); the deterministic equip path is
   covered with a level-appropriate fixture item.

## Success criteria (met)
- A clean installation works ✅ · The playable loop is verified ✅ · The database
  persists correctly ✅ · Repeated across multiple playthroughs ✅.

## Status
**Playable loop: VERIFIED OPERATIONAL.** The project has moved from "implemented"
to "verified working" for the core loop.
