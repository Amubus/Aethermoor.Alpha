# Aethermoor — Performance Baseline (Phase 1.5 · Task 8)

> **Date:** 2026-06-14
> **Environment:** PHP 8.3 built-in server + MariaDB 12.3 on loopback (local dev).
> **Note:** These are *baselines for comparison*, not production figures. **No
> premature optimization performed** — bottlenecks are documented only.

## Endpoint latency (avg of 12 requests each)
| Endpoint | Avg | Notes |
|---|---:|---|
| `GET /api/health` | **10.8 ms** | DB ping + version. Floor for a PHP request here. |
| `POST /api/auth/login` | **15.3 ms** | Dominated by **bcrypt** verify (intentional cost). |
| `GET /api/characters` | **14.2 ms** | Single indexed query. |
| `GET /api/characters/{id}` | **13.9 ms** | Single row by PK. |
| `POST /api/world/zone/load` | **17.7 ms** | Zone row + alive-spawns join + lazy respawn UPDATE. |
| `GET /api/characters/{id}/inventory` | **15.0 ms** | Two joins (inventory + equipment). |
| `POST /api/combat/attack` | **17.4 ms** | Transaction: combat calc + spawn/char updates (+loot on kill). |

All endpoints respond in **~11–18 ms** locally. Login/combat are the heaviest, as
expected (bcrypt; transactional writes).

## Database query profile (per request, from code)
| Endpoint | Approx queries |
|---|---:|
| health | 1 |
| login | 2–3 (lookup, update last_login, insert session) |
| character detail | 1 |
| zone load | 3 (respawn update, zone, alive spawns) |
| inventory | 2 |
| combat attack (no kill) | ~4 (char, equipment, spawn, update) |
| combat attack (kill) | ~6–8 (+ xp/gold update, loot insert(s), inventory insert) |

No N+1 loops were found in the hot paths. Hot columns are indexed
(`account_id`, `character_id`, `zone_key`, `monster_key`, `(zone_key,is_alive)`,
`respawn_at`, `token_hash`).

## Memory
- PHP `memory_limit` = 128M (typical shared-host default); per-request usage is
  small (no large in-memory content load on the loop paths). The big content files
  (passive_tree.json ~915KB, skill_gems ~1MB) are **not** read on loop endpoints.

## Identified bottlenecks (documented, NOT optimized)
1. **`world/zone/load` runs a respawn `UPDATE` every call** (lazy respawn). Cheap
   now; under load, move more of this to the cron tick and make load read-only.
2. **`world_data` JSON parsing** happens per request when content is needed
   (`ContentService` memoizes per-request only). Add an opcode/APCu or file cache
   for the large files before any content-heavy endpoints go hot.
3. **bcrypt cost** on login (~5–10 ms) — correct for security; just note it for
   capacity planning.
4. **Per-request reconnect to MySQL** (no persistent connections on shared hosting)
   — inherent to the model; keep queries few and indexed.

## Recommendations (for later, not now)
- Cache parsed `world_data` (APCu/opcache) when content endpoints expand.
- Consider read-only zone-load + cron-only respawn under load.
- Add simple timing/logging hooks to capture production p95 once deployed.

## Status
**Baseline captured.** Loop endpoints are fast (~11–18 ms locally) with no
pathological queries. Bottlenecks are noted for future, not prematurely optimized.
