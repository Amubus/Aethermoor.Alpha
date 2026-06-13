# Aethermoor — API v1 (Phase 1)

> **Base:** all endpoints under `/api`. **Transport:** JSON. **Auth:** `Authorization: Bearer <token>` (JWT HS256).
> **Route table:** [`backend_php/routes.php`](../backend_php/routes.php). **Front controller:** `backend_php/public/index.php`.

## Response envelope
Success: `{ "ok": true, "data": { ... } }`
Error: `{ "ok": false, "error": { "code": "string", "message": "string", ...extra } }`

Common error codes: `validation_failed` (422, includes `fields`), `unauthorized` (401), `forbidden` (403), `not_found` (404), `method_not_allowed` (405), `rate_limited` (429), `server_error` (500), `db_unavailable` (503).

## Cross-cutting
- **Auth middleware** validates the Bearer token + active session. **Admin middleware** enforces `admin_level`.
- **Rate limiting** per IP+route (default 120/60s; `auth` profile 10/60s).
- **CORS** + security headers sent on every response; `OPTIONS` short-circuits to 204.
- **Versioning:** this is v1; breaking changes will introduce `/api/v2/...`.

## Endpoints

### Health
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | — | Service status, app version, DB status, schema version. |

### Auth
| Method | Path | Auth | Body | Description |
|---|---|---|---|---|
| POST | `/api/auth/register` | — | `username, email, password` | Create account; returns account + token. 201. |
| POST | `/api/auth/login` | — | `username` (or email), `password` | Returns account + token. |
| POST | `/api/auth/logout` | ✓ | — | Revokes the current session token. |
| GET | `/api/auth/me` | ✓ | — | Current account. |

### Characters
| Method | Path | Auth | Body/Params | Description |
|---|---|---|---|---|
| GET | `/api/characters` | ✓ | — | List the account's characters. |
| POST | `/api/characters` | ✓ | `name, class` | Create a character (class validated vs content). 201. |
| GET | `/api/characters/{id}` | ✓ | — | Character detail (owner-checked). |
| POST | `/api/characters/{id}/save` | ✓ | `pos_x,pos_y,hp,mana` | Persist position/vitals (server-clamped). |
| DELETE | `/api/characters/{id}` | ✓ | — | Delete (owner-checked). |
| GET | `/api/characters/{id}/inventory` | ✓ | — | Inventory + equipment. |

### World
| Method | Path | Auth | Body | Description |
|---|---|---|---|---|
| GET | `/api/world/zones` | ✓ | — | List zones. |
| POST | `/api/world/zone/load` | ✓ | `character_id` | Zone info + living monsters (triggers lazy respawn). |
| POST | `/api/world/move` | ✓ | `character_id,x,y` | Validated reposition (bounds + anti-teleport ≤300/move). |

### Combat
| Method | Path | Auth | Body | Description |
|---|---|---|---|---|
| POST | `/api/combat/attack` | ✓ | `character_id, spawn_id` | One server-resolved round: player hit, possible kill (XP/gold/loot), else monster counter. |
| POST | `/api/combat/respawn` | ✓ | `character_id` | Revive at full HP in the starter zone. |

### Inventory / Equipment
| Method | Path | Auth | Body | Description |
|---|---|---|---|---|
| POST | `/api/inventory/equip` | ✓ | `character_id, item_id` | Equip an owned item into its slot (level-checked). |
| POST | `/api/inventory/unequip` | ✓ | `character_id, slot` | Unequip a slot back to the bag. |

### Admin (gated by `admin_level`)
| Method | Path | Min level | Description |
|---|---|---|---|
| GET | `/api/admin/dashboard` | 2 | Entity counts. |
| GET | `/api/admin/users` | 2 | List accounts. |
| PUT | `/api/admin/users/{id}/access-level` | 3 | Set `admin_level` (0–3). Audited. |
| GET | `/api/admin/world` | 2 | Zones overview. |
| GET | `/api/admin/monsters` | 2 | Monster templates. |
| GET | `/api/admin/items` | 2 | Item templates. |
| GET | `/api/admin/audit-log` | 2 | Recent audit entries. |
| POST | `/api/admin/world/respawn` | 2 | Force a respawn tick. Audited. |

## Example: the playable loop
```
POST /api/auth/register {username,email,password}      -> {token}
POST /api/characters     {name, class:"warrior"}        (Bearer) -> {character.id}
POST /api/world/zone/load {character_id}                -> {monsters:[{spawn_id}]}
POST /api/combat/attack  {character_id, spawn_id}       -> repeat until {kill:{xp,gold,loot,new_level}}
POST /api/inventory/equip {character_id, item_id}       -> {equipment}
POST /api/auth/logout                                   -> token revoked
POST /api/auth/login {username,password}                -> new token; progress persisted
```

## Notes / Phase 1 limits
- Password reset, email verification, 2FA: not in v1 (auth email is a P0 follow-up).
- Skills are stored/seeded but skill-based combat is minimal in v1 (basic attack loop).
- Real-time is polling (`/world/zone/load`); no WebSockets by design.
