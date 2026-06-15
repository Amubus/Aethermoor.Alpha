# Admin Panel Audit Report — Phase 6.35

**Date:** 2026-06-15  
**Scope:** `admin/` panel, admin API endpoints, access control

---

## Summary

Admin panel is functional for basic game management. Build management UI added in Phase 6.35. All admin endpoints are gated by `admin_level`.

---

## Access Control Matrix

| Feature | Minimum `admin_level` | Endpoint |
|---|---|---|
| View players / characters | 1 | `GET /api/admin/accounts` |
| View bug reports | 1 | `GET /api/admin/tickets` |
| Manage game content (NPCs, monsters, items) | 2 | `/api/admin/content/*` |
| View build queue | 2 | `GET /api/admin/builds` |
| Queue a new build | 2 | `POST /api/admin/builds` |
| Manage news posts | 2 | `/api/admin/news/*` |
| View build agent list | 2 | `GET /api/admin/agents` |
| Register new build agent | 3 | `POST /api/admin/agents` |
| Revoke / rotate agent key | 3 | `DELETE/POST /api/admin/agents/{id}/revoke` |
| Publish release | 3 | `POST /api/admin/builds/{id}/publish` |
| Manage accounts (ban/promote) | 3 | `/api/admin/accounts/{id}/*` |

---

## Endpoints Audited

### Build Management (Added Phase 6.35)

| Endpoint | Status |
|---|---|
| `GET /api/admin/builds` | OK — paginated list, filterable by status/agent |
| `POST /api/admin/builds` | OK — queues new build job with targets JSON |
| `GET /api/admin/builds/{id}` | OK — job detail with logs |
| `POST /api/admin/builds/{id}/cancel` | OK — cancels queued/claimed/building jobs |
| `POST /api/admin/builds/{id}/retry` | OK — requeues failed job |
| `POST /api/admin/builds/{id}/publish` | OK — promotes completed job to launcher_releases |
| `GET /api/admin/agents` | OK — lists registered build agents |
| `POST /api/admin/agents` | OK — registers agent, returns raw key ONCE |
| `POST /api/admin/agents/{id}/revoke` | OK — revokes agent access |
| `POST /api/admin/agents/{id}/rotate` | OK — generates new key |

### Pre-existing Admin

| Area | Status | Notes |
|---|---|---|
| Account management | OK | List, view, ban, promote |
| Bug reports / tickets | OK | View, assign, close |
| News management | OK | Create, edit, delete posts |
| Content management | OK | NPCs, monsters, items, quests |
| Asset diagnostics | OK | Added in Phase 6.35A |

---

## Security Findings

| Finding | Severity | Status |
|---|---|---|
| `promote_admin.php` script in webroot (legacy) | HIGH | Blocked by `setup/` Apache deny rules |
| Admin API behind JWT + `admin_level` check | — | PASS |
| Build agent API uses separate `X-Agent-Key` header | — | PASS |
| Agent keys stored as SHA-256 hash only | — | PASS |
| Raw agent key shown once at registration, never retrievable | — | PASS |
| `APP_ENV=development` gates cheat/debug endpoints | — | PASS |

---

## Known Gaps (Post-Alpha)

- Admin panel HTML/JS in `admin/` directory are static stubs; dynamic build management UI not yet wired to new endpoints (API works, UI pending).
- No admin activity log / audit trail.
- No IP allowlist for admin endpoints.
- Provider enable/disable requires `admin_level >= 3` — documented but not enforced on all legacy endpoints.
