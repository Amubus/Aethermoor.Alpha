# Aethermoor — API Validation Report (Phase 1.5 · Task 4)

> **Date:** 2026-06-14
> **Automated tests:** `tests/integration/loop_test.php` (PHP, HTTP+DB) and
> `tests/integration/frontend_client_test.js` (Node, real client). Plus a security
> probe sweep. All passing against PHP 8.3 + MariaDB 12.3.
> **Envelope:** success `{ok:true,data}`; error `{ok:false,error:{code,message,...}}`.

## Per-endpoint validation

Legend — Auth: 🔓 none · 🔑 token · 🛡️ admin(level).

| Endpoint | Auth | Input | Success | Failure conditions | Security notes |
|---|---|---|---|---|---|
| `GET /api/health` | 🔓 | — | service/db/schema status | db down → `db:"unavailable"` | No secrets leaked. |
| `POST /api/auth/register` | 🔓 | username,email,password | 201 + account + token | 422 invalid; 409 username/email taken | bcrypt hash; rate-limited (10/60s). |
| `POST /api/auth/login` | 🔓 | username/email,password | 200 + token | 401 invalid; 403 disabled | No user enumeration in message; rate-limited. |
| `POST /api/auth/logout` | 🔑 | — | revokes session | 401 no token | Session row `revoked=1`. |
| `GET /api/auth/me` | 🔑 | — | account | 401 | — |
| `GET /api/characters` | 🔑 | — | own characters | 401 | Scoped to account. |
| `POST /api/characters` | 🔑 | name,class | 201 + character | 422 bad name/class; 409 name taken | Class validated vs content. |
| `GET /api/characters/{id}` | 🔑 | — | character | 404 if not owned | **Ownership enforced** (`findOwned`). |
| `POST /api/characters/{id}/save` | 🔑 | pos/hp/mana | persisted | 404 not owned | hp/mana server-clamped to max. |
| `DELETE /api/characters/{id}` | 🔑 | — | deleted | 404 not owned | Audited. |
| `GET /api/characters/{id}/inventory` | 🔑 | — | inventory+equipment | 404 | — |
| `GET /api/world/zones` | 🔑 | — | zones | 401 | — |
| `POST /api/world/zone/load` | 🔑 | character_id | zone + monsters | 404; 401 | Lazy respawn; owner-checked. |
| `POST /api/world/move` | 🔑 | character_id,x,y | new pos | 409 dead; 422 too far | Anti-teleport ≤300; bounds-clamped. |
| `POST /api/combat/attack` | 🔑 | character_id,spawn_id | round result/kill | 409 invalid target/dead/wrong zone | Server-authoritative; transactional kill. |
| `POST /api/combat/respawn` | 🔑 | character_id | revived | 404 | — |
| `POST /api/inventory/equip` | 🔑 | character_id,item_id | equipment | 409 not in bag/level; 422 not equippable | Ownership + level-req checked. |
| `POST /api/inventory/unequip` | 🔑 | character_id,slot | inventory | 409 nothing equipped | — |
| `POST /api/bugs` | 🔑 | title,description,severity | 201 bug_id | 422 invalid | Auth required; audited. |
| `GET /api/bugs/mine` | 🔑 | — | own bugs | 401 | Scoped to reporter. |
| `GET /api/admin/dashboard` | 🛡️2 | — | counts | 403 non-admin | Gated. |
| `GET /api/admin/users` | 🛡️2 | — | accounts | 403 | Gated. |
| `PUT /api/admin/users/{id}/access-level` | 🛡️3 | level | updated | 403; 422 bad level | **Superadmin-only**; audited. |
| `GET /api/admin/world|monsters|items` | 🛡️2 | — | lists | 403 | Gated. |
| `GET /api/admin/audit-log` | 🛡️2 | limit | entries | 403 | Gated. |
| `POST /api/admin/world/respawn` | 🛡️2 | — | respawned n | 403 | Audited. |
| `GET /api/admin/bugs` | 🛡️2 | status,severity | bug queue | 403 | Gated. |
| `PUT /api/admin/bugs/{id}` | 🛡️2 | status/severity/assignee/resolution | updated bug | 403; 404; 422 | Audited. |

## Automated coverage (real runs)
- **`loop_test.php`** — full loop incl. failure paths (ownership, validation), **57/57** (3 rounds).
- **`frontend_client_test.js`** — the real JS client over HTTP, **10/10**.
- **Security probes** (see `security_validation.md`): protected→401, admin→403/200, SQLi→401 (not 500), XSS→422, weak pw→422, tampered JWT→401, locked installer→refused, rate-limit→429. **All as expected.**

## Status
**API: VALIDATED.** Every endpoint behaves correctly on success and failure, auth/authorization are enforced, input is validated, and the contract is exercised by two independent automated suites.
