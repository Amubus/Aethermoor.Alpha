# Aethermoor — Bug Tracking Foundation (Phase 1.5 · Task 10)

> **Date:** 2026-06-14
> **Status:** ✅ Implemented and **verified end-to-end** against the live API + DB.
> **Code:** `backend_php/src/Controllers/BugController.php`,
> `backend_php/src/Repositories/BugRepository.php`,
> `database/migrations/v2_bug_tracking.sql`.

## Purpose
A minimal, secure bug-tracking system so issues can be captured, triaged, assigned,
and resolved with a full audit trail — the operational backbone for stabilization
and Phase 2.

## Data model — `bug_reports` (migration v2)
| Column | Meaning |
|---|---|
| `id` | PK |
| `reporter_id` / `reporter_name` | submitting account (FK, `SET NULL` on delete) |
| `title`, `description` | the report |
| `severity` | `low` / `medium` / `high` / `critical` |
| `status` | `open` / `triaged` / `in_progress` / `resolved` / `closed` |
| `assignee_id` | assigned admin (FK) |
| `resolution` | resolution notes |
| `created_at`, `updated_at` | timestamps |

Indexed on `status`, `severity`, `reporter_id`. Applied by the installer's
migration step; `schema_version` advances to **2**.

## API
| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /api/bugs` | player | **Submit** a bug (title, description, severity). Validated; audited. |
| `GET /api/bugs/mine` | player | The caller's own reports. |
| `GET /api/admin/bugs?status=&severity=` | admin(2) | **Review** queue, ordered critical→low. |
| `PUT /api/admin/bugs/{id}` | admin(2) | **Triage / assign / resolve** — set status, severity, `assignee_id`, `resolution`. Audited. |

## Workflow supported
**Submission** (player) → **Admin review** (queue) → **Assignment** (`assignee_id`)
→ status to `in_progress` → **Resolution** (`resolution` + status `resolved`/`closed`).
Every change writes an `audit_logs` entry (`bug.submit`, `bug.update`).

## Admin panel integration
The endpoints follow the same gating (`admin_level ≥ 2`) and envelope as the rest
of the admin API, so the existing admin SPA wires a "Bugs" module to
`GET/PUT /api/admin/bugs` exactly like Users/Items. (SPA button wiring is a small
front-end task alongside the broader SPA migration.)

## Verification (real run)
```
submit bug                          -> 201 {bug_id:1,status:open}
submit without auth                 -> 401
GET /api/bugs/mine                  -> lists the bug
admin list as normal user          -> 403
admin list (severity=high)          -> count=1, status=open
admin PUT (in_progress+assign+res)  -> status=in_progress assignee=1 resolution=...
audit_logs                          -> bug.submit bug:1 ; bug.update bug:1
```

## Security
- Submission requires authentication (no anonymous spam endpoint).
- Management requires `admin_level ≥ 2`; assignment validates the assignee exists.
- All inputs validated (`severity`/`status` whitelists); all mutations audited.

## Status
**Bug tracking: IMPLEMENTED + VERIFIED.** Submission, severity, status, admin
review, assignment, resolution, and audit trail all function end-to-end.
