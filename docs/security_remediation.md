# Aethermoor — Security Remediation Log (Phase 0.5 · Task 1)

> **Date:** 2026-06-13
> **Scope:** Remove/disable all dangerous development, debug, and unauthenticated
> administrative endpoints before any re-platform work begins.
> **Principle:** Disable by relocation/gating (reversible, documented) rather than
> destructive deletion, except where a script has no legitimate future use.

This log records **every** change. It complements [credential_rotation_guide.md](credential_rotation_guide.md)
(secret rotation) and builds on the earlier credential externalization (commit `9d97485`).

---

## 1. Legacy PHP setup scripts — QUARANTINED (disabled)

All 14 scripts in `setup/` were moved out of the web-served path into
`migration/quarantine/legacy_setup/` via `git mv` (history preserved). The web
`setup/` directory now contains **no tracked PHP** and is reserved for the new
secure installer (Phase 1 Task 3).

| Script | Prior risk | Action | New status |
|---|---|---|---|
| `promote_admin.php` | 🔴 Public privilege escalation (`?username=X` → admin_level=2, no auth) | Quarantined | Not web-reachable |
| `phpmyadmin.php` | 🔴 Unauthenticated DB export/SQL | Quarantined | Not web-reachable |
| `setup_mysql.php` | 🔴 Unauthenticated schema creation | Quarantined | Not web-reachable |
| `init_db.php` | 🔴 Unauthenticated DB init | Quarantined | Not web-reachable |
| `fix_db.php` | 🔴 Unauthenticated schema alteration | Quarantined | Not web-reachable |
| `check_db_schema.php` | 🟠 Schema/info disclosure | Quarantined | Not web-reachable |
| `fix_admin.php` | 🔴 Unauthenticated account modification | Quarantined | Not web-reachable |
| `clear_sessions.php` | 🟠 Unauthenticated mass logout | Quarantined | Not web-reachable |
| `diagnostic.php` | 🟠 Env/DB detail disclosure | Quarantined | Not web-reachable |
| `test_db.php` | 🟠 DB connection disclosure | Quarantined | Not web-reachable |
| `cleanup_wal.php` | 🟡 Obsolete SQLite maintenance | Quarantined | Not web-reachable |
| `seed_zones.php` | 🟠 Unauthenticated data seeding | Quarantined | Not web-reachable |
| `index.php` (setup wizard) | 🟠 Unauthenticated installer | Quarantined | Not web-reachable |
| `install.php` | 🟠 Unauthenticated installer | Quarantined | Not web-reachable |

A `README.md` in the quarantine folder documents why each was disabled and warns
against restoring them.

## 2. Orphaned secret file — REMOVED from disk

`setup/secrets.php` (gitignored, held the real DB password to support the now-quarantined
scripts) was deleted from disk to shrink the on-disk secret footprint. The Python
backend continues to read credentials from the gitignored `backend/.env`. The
password must still be **rotated** (see credential_rotation_guide.md).

## 3. Python dev/cheat & compiler endpoints — DISABLED in production

`backend/app.py` blueprint registration now **refuses to register** the dangerous
blueprints unless `APP_ENV=development` is explicitly set:

```python
DEV_ONLY_BLUEPRINTS = {"dev_bp", "compiler_bp"}
app_env = os.environ.get("APP_ENV", "production").strip().lower()
dev_mode = app_env in ("development", "dev", "local")
# ... skipped (with a logged SECURITY warning) when not in dev_mode
```

Endpoints thereby disabled by default:

| Source | Endpoints | Risk |
|---|---|---|
| `routes/dev.py` (`dev_bp`) | `/create-item`, `/grant-xp`, `/grant-gold`, `/force-level-up`, `/trigger-event`, `/stop-event`, `/teleport`, `/spawn-monster`, **`/test-login`** (auth bypass), `/get-zone-data` | 🔴 Cheating + auth bypass |
| `routes/compiler.py` (`compiler_bp`) | `/status`, `/build`, `/build-installer`, `/download/<path:filename>` (path-traversal-shaped) | 🔴 Arbitrary build/download |

> The default of `production` means a misconfigured/unset environment is **safe by
> default** — the dangerous routes stay off unless someone opts in.

## 4. Carried-forward items (already done in prior commit `9d97485`)

- Hardcoded production DB password removed from `backend/config.py` + 13 setup scripts; credentials externalized to gitignored `backend/.env` / (former) `setup/secrets.php`.
- Secret purged from git history (root commit amended + gc).
- `.gitignore` added (secrets, `.pyc`, logs, `Game/` build output).

## 5. Still outstanding (tracked elsewhere — NOT closed by this task)

| Item | Where it's handled |
|---|---|
| **Rotate** the leaked DB password on the server | credential_rotation_guide.md |
| New **secure, self-locking installer** | Phase 1 Task 3 |
| Path-traversal guard in root `index.php` | Phase 1 (API/front controller) |
| Restrict wildcard CORS (`origins:"*"`) | Phase 1 (API foundation) |
| CSRF / strict header-JWT enforcement | Phase 1 (API foundation) |
| Implement real password reset (currently `NotImplementedError`) | Phase 1 (auth) |
| Harden media upload validation | later phase |
| Defense-in-depth in-file guards on `dev.py`/`compiler.py` | optional follow-up |

## 6. Verification

- `git ls-files setup/` → empty (no tracked PHP in webroot setup path).
- `git ls-files migration/quarantine/legacy_setup/` → 14 scripts + README + template.
- `backend/app.py` logs `SECURITY: blueprint 'dev_bp' ... disabled` when `APP_ENV` is unset/`production`.
- No secret remains in tracked files or history (`git grep '6PLnj' $(git rev-list --all)` → empty).
