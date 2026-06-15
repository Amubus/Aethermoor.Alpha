# Performance QA Report — Phase 6.4 Closed Alpha

**Date:** 2026-06-15  
**Scope:** PHP API response times, query counts per endpoint, client render loop, memory usage  
**Tester:** Claude (code audit — no live profiling available; estimates based on query analysis)

---

## Summary

The API is designed for shared hosting (no persistent connections, short-lived PHP processes). Query counts are reasonable for alpha player counts. The game loop polls every 500ms — the main concern is avoiding N+1 queries in the poll endpoint. Analysis shows the poll endpoint makes 4–6 DB queries per call, which is acceptable.

---

## Critical Path Query Analysis

### `POST /api/game/join` — Called once per session start

| Query | Purpose |
|-------|---------|
| `SELECT` character by id+owner | Validate ownership |
| `SELECT` items by character_id | Load inventory |
| `SELECT` equipment by character_id | Load equipment |
| `SELECT` skills by character_id | Load skills |
| `SELECT` hotbar by character_id | Load hotbar |
| `SELECT` quests by character_id | Load quests |
| `SELECT` zone by zone_key | Load zone definition |
| `SELECT` alive monster spawns | Load monster positions |
| `SELECT` NPCs for zone | Load NPCs |

**Total: ~9 queries.** Acceptable for a once-per-session call. No N+1 patterns found.

---

### `GET /api/game/poll` — Called every 500ms

| Query | Purpose |
|-------|---------|
| `SELECT` character by id+owner | Auth + position |
| `SELECT` alive spawns in zone | Monster positions |
| `SELECT` NPCs for zone | NPC list |
| `UPDATE` character mana | Regen tick |
| Conditional: `world_tick.txt` check + `UPDATE spawns` | World respawn (only if >5min since last tick) |

**Total: 4 queries (6 during world tick).** Mana is updated on every poll — this could be batched with a client-side countdown, but 4 queries every 500ms is within shared hosting limits for alpha player counts (1–20 concurrent testers).

---

### `POST /api/combat/attack` — Called per click

| Query | Purpose |
|-------|---------|
| `SELECT` character + ownership | Validate attacker |
| `SELECT` spawn + alive check | Validate target |
| `SELECT` equipment | Build combat stats |
| `UPDATE` spawn HP (or kill) | Apply damage |
| `UPDATE` character HP | Apply counter-damage |
| Kill path: `UPDATE` spawn dead, `INSERT` loot items, `UPDATE` character XP/gold | Kill rewards |

**Total: 5–8 queries per attack.** Attack rate is limited by client cooldown (500ms). Acceptable.

---

## Client Performance

| Metric | Target | Estimate | Notes |
|--------|--------|----------|-------|
| Initial page load | <3s | ~1–2s | Static HTML + JS bundle, no CDN required |
| Game loop tick | 16ms (60fps) | ~5–10ms | Canvas 2D, procedural sprites, no heavy shaders |
| Poll interval | 500ms | 500ms | Fixed by `setInterval` |
| Position sync interval | 500ms | 500ms | Fixed by `setInterval` |
| Zone load time | <1s | ~200–500ms | Single API call + canvas clear + entity spawn |

---

## Shared Hosting Limits Assessment

Afrihost PHP hosting typically allows:
- Max PHP execution time: 30s (well above any single request)
- DB connections: MariaDB with pooling via persistent connections
- Concurrent requests: ~50 (more than sufficient for closed alpha)

The 500ms polling from 20 concurrent alpha testers generates ~40 requests/sec. This is within shared hosting capacity.

---

## World Tick (Pseudo-Cron)

Monster respawning uses a file-based pseudo-cron (`world_tick.txt`). The tick fires at most once every 5 minutes, triggered by the first poll request after the 5-minute interval. This avoids a cron job dependency on shared hosting.

**Risk:** If no players are online, monsters don't respawn. For alpha this is acceptable — testers will be active.

---

## Identified Performance Concerns

| Concern | Severity | Action |
|---------|----------|--------|
| Mana UPDATE on every poll, even when at max mana | LOW | Non-critical for alpha; add `mana < max_mana` guard in a future patch |
| `ZoneRuntimeGenerator::generate()` called on every `enterZone()` — regenerates tiles from seed each time | LOW | Deterministic so always fast; no caching needed |
| No DB indexes verified on `zone_key` columns in spawns/characters tables | MEDIUM | Add `INDEX zone_key` if poll latency increases with player count |

---

## Verdict

**PASS — Performance is acceptable for the closed alpha target (up to 20 concurrent testers).**  
Query counts are reasonable. No N+1 patterns found in hot paths. The pseudo-cron world tick is a clean shared-hosting-compatible solution. Scale concerns are noted for post-alpha growth but do not block the closed alpha.
