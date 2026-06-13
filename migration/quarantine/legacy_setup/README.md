# QUARANTINE — Legacy Setup Scripts (DISABLED)

> ⚠️ **These PHP scripts are quarantined and MUST NOT be placed in a web-served
> directory.** They were moved here from `setup/` during Phase 0.5 security
> lockdown (2026-06-13). They are retained for reference only while the backend
> is re-platformed.

## Why they were quarantined

Every script here connected to MySQL using a hardcoded production password (since
externalized/rotated) and **none of them enforced authentication**. Several were
directly exploitable:

| Script | Danger |
|---|---|
| `promote_admin.php` | **Public privilege escalation** — `?username=X` set any account to `admin_level=2` with no auth. |
| `phpmyadmin.php` | Unauthenticated DB export / SQL surface. |
| `setup_mysql.php`, `init_db.php`, `fix_db.php`, `check_db_schema.php` | Unauthenticated schema creation/alteration. |
| `fix_admin.php` | Unauthenticated account modification. |
| `clear_sessions.php` | Unauthenticated mass session invalidation. |
| `diagnostic.php`, `test_db.php` | Leaked environment/DB connection details. |
| `cleanup_wal.php` | SQLite WAL maintenance (obsolete — target is MySQL). |
| `seed_zones.php` | Unauthenticated data seeding. |
| `index.php`, `install.php` | Unauthenticated installer wizard. |

## Replacement

A new, secure, self-locking installer is delivered in Phase 1 Task 3 under a fresh
`setup/` (auth-gated, one-time, removes/disables itself after install). Do **not**
restore these files. If a specific routine is still needed, port it into the new
installer or an admin-gated tool.
