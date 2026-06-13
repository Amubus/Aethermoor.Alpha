# Aethermoor — Admin Foundation (Phase 1)

> **Code:** `backend_php/src/Controllers/AdminController.php`,
> `backend_php/src/Middleware/AdminMiddleware.php`, `Repositories/*`.
> **Principle:** every admin action is **gated by `admin_level`** and **audited**.
> This is the data-management foundation; rich editors build on it in later phases.

## Access model
`admin_level`: **0** player · **1** mod · **2** admin · **3** superadmin.
Routes declare a minimum level (`['admin' => N]`); `AuthMiddleware` then `AdminMiddleware` enforce it before the controller runs. There is **no public promotion path** (the legacy `promote_admin.php` was removed in Phase 0.5) — elevation happens only via the gated endpoint below or the installer's first-admin step.

## Foundation modules (endpoints)
| Module | Endpoint | Min level | Purpose |
|---|---|---|---|
| Dashboard | `GET /api/admin/dashboard` | 2 | Entity counts (accounts, characters, items, monsters, spawns, zones). |
| User Manager | `GET /api/admin/users` | 2 | List accounts (paginated). |
| User Manager | `PUT /api/admin/users/{id}/access-level` | **3** | Set `admin_level` (0–3). **Audited.** |
| World/Zone Manager | `GET /api/admin/world` | 2 | Zones overview. |
| Monster Manager | `GET /api/admin/monsters` | 2 | Monster template list. |
| Item Manager | `GET /api/admin/items` | 2 | Item template list. |
| Audit Log Viewer | `GET /api/admin/audit-log` | 2 | Recent audit entries (actor, action, target, detail, ip, time). |
| Realm Control | `POST /api/admin/world/respawn` | 2 | Force a respawn tick. **Audited.** |

> Skill/NPC managers are represented in the data layer (templates seeded) and are
> read-listable via the same pattern; their dedicated admin endpoints + editors are
> the immediate next increment.

## Auditing
`AuditRepository::log(actor_id, action, target, detail, ip)` writes to `audit_logs`. Logged events include: account register/login/logout, character create/delete, admin access-level changes, forced respawns, and installer admin creation. The Audit Log Viewer surfaces these with the actor username joined in.

## Realm control without a daemon
The legacy admin "start/stop realm" assumed a long-running process. On shared hosting that's replaced by:
- **Flags/state in the DB** (`zones.is_active`, future `admin_settings`) honored by `cron/tick.php` and request-time logic.
- **`POST /api/admin/world/respawn`** to force an immediate world tick.

This keeps admin control meaningful without any persistent process.

## Front-end
The existing admin SPA (`admin/`) is reused; in later phases its modules repoint from the old Python endpoints to these `/api/admin/*` endpoints, and the `client_compiler` module is dropped (compiler removed in Phase 0.5).

## Phase 1 scope vs later
- **In v1:** gated read dashboards/lists for users/world/monsters/items, audit viewer, access-level management, forced respawn.
- **Later:** create/update/delete editors (item/monster/zone/skill/NPC) writing to DB + JSON export, ban/unban, server settings, spawn-rate tuning, sprite/model tools, and SPA wiring.
