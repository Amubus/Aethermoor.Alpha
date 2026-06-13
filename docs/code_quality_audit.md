# Aethermoor — Code Quality Audit (Protocol Stage 3)

> **Status:** Audit only. No code modified.
> **Date:** 2026-06-13
> **Scoring:** 0–10 per category (10 = production-excellent). Scores judge the **current canonical (Python/PHP/JS) codebase** as it stands.

## Score summary

| Category | Score | One-line verdict |
|---|---:|---|
| Architecture | **6.5 / 10** | Clean, modular design — undermined by 3 competing stacks and process-coupled real-time. |
| Security | **2.5 / 10** | Good ORM/PDO hygiene, but committed prod credentials, an open admin-promotion script, and unguarded dev/setup endpoints. |
| Performance | **6.0 / 10** | Sensible per-request logic + DB pooling; no caching; sprite/asset path heavy. |
| Scalability | **4.0 / 10** | Stateful WebSocket servers + filesystem sessions block horizontal scale. |
| Maintainability | **5.0 / 10** | Readable, consistent modules — but no tests, no commits, and firefighting-script sprawl. |
| Deployment | **2.0 / 10** | Designed for Python/LiteSpeed; cannot run on the chosen pure-PHP shared host. |
| **Overall** | **4.3 / 10** | A well-structured, feature-rich game that is insecure, unverified, and undeployable on target. |

---

## 1. Architecture — 6.5 / 10

**Strengths**
- Clean Flask **app-factory + auto-blueprint-registration** (`app.py`), 38 cohesive route modules, a parallel `engine/` layer, and a well-normalized **~58-table SQLAlchemy schema**. Separation of routes (HTTP) vs engine (rules) vs models (persistence) is genuinely good.
- Front-end mirrors the back-end cleanly (engine vs game-system modules).
- Content externalized to `world_data/` JSON — moddable and stack-agnostic.

**Weaknesses**
- **Three overlapping implementations** (Python `backend/`, C# `Game/`, PHP `setup/`) violate single-source-of-truth.
- **Duplicate API families** (`/api/game/quests/*` vs `/api/quests/*`; `/api/game/inventory` vs `/api/inventory/*`) risk divergence.
- Real-time tier is **coupled to long-running processes** (3 separate servers on distinct ports) rather than a stateless request model.

**Remediation:** Consolidate to one PHP/MySQL stack (Stage 6); collapse duplicate API families; replace process-coupled real-time with stateless HTTP + polling/cron.

## 2. Security — 2.5 / 10  🔴 (most urgent category)

**Critical findings**
1. **Hardcoded production DB credentials in 14 files** — `backend/config.py` default URI *and* every `setup/*.php` embed `aetherz1l2j4_admin` + the live password. Committed to the repo. → Rotate immediately; move to env/secret outside webroot.
2. **Public privilege escalation:** `setup/promote_admin.php?username=X` sets `admin_level=2, is_admin=1` for **any** username with **no authentication**. Anyone who finds the URL becomes admin. → Remove from production; rebuild installer as one-time/locked.
3. **Exposed DB admin tooling:** `setup/phpmyadmin.php`, `setup_mysql.php`, `fix_db.php`, `init_db.php`, `diagnostic.php` ship in webroot — remote schema/data manipulation surface.
4. **Dev/cheat endpoints reachable:** `routes/dev.py` (`/grant-gold`, `/grant-xp`, `/spawn-monster`, `/teleport`, **`/test-login`** auth-bypass) and `routes/compiler.py` (`/build`, `/build-installer`, `/download/<path:filename>` — path-traversal-shaped). → Gate behind build flag or remove.
5. **Wildcard CORS** on the socket/chat servers: `CORS(..., origins:"*")` and `SocketIO(cors_allowed_origins="*")`. → Restrict to known origins.
6. **Path traversal risk in `index.php`:** static handler does `readfile(__DIR__.'/website/'.$path)` with no `realpath`/`basename` containment — `../` traversal must be verified/blocked.
7. **No CSRF protection** anywhere; **filesystem sessions** + cookies → CSRF-exposed for any cookie-authenticated route.
8. **Broken account recovery:** password reset throws `NotImplementedError` → users locked out, encourages insecure manual `promote_admin`-style fixes.

**Strengths (genuinely present)**
- **No SQL injection found** in the canonical backend — SQLAlchemy ORM throughout; PHP uses **PDO prepared statements**. (Verified: no f-string/`%`/concatenation in `execute()`.)
- bcrypt password hashing, PyJWT tokens, a `cryptography`-based encryption module, 2FA scaffolding, and `transaction_logs`/`admin_audit_log` for auditability.

**Remediation (priority order):** rotate+externalize credentials → delete `promote_admin.php`/`phpmyadmin.php`/dev/compiler from prod → add auth to all setup tooling → lock CORS → add path-traversal guard → add CSRF tokens (or strictly header-based JWT) → finish password reset.

## 3. Performance — 6.0 / 10

**Strengths:** SQLAlchemy **connection pooling configured** (`pool_size=10, max_overflow=20, pool_pre_ping, pool_recycle=300`); per-request logic is reasonably scoped; content loaded from JSON (cacheable).

**Weaknesses:** No application caching layer (every request likely re-reads `world_data` JSON and hits DB); procedural item/loot generation is CPU-ish; sprite generation is heavy (Pillow). On shared hosting, repeated JSON parsing + uncached DB reads will dominate.

**Remediation:** Cache parsed `world_data` (APCu/opcode cache or static include); add per-request memoization; pre-generate sprites to static files; index hot columns (character_id, user_id, zone_id).

## 4. Scalability — 4.0 / 10

**Weaknesses:** **Stateful WebSocket servers** (in-memory `connected_players` per process) and **filesystem sessions** prevent running more than one app instance. Realm simulation assumes a single ticking process. These are exactly the patterns shared hosting forbids and that block horizontal scaling generally.

**Strengths:** The data model itself is stateless-friendly; pooling is in place; logic is mostly request-scoped.

**Remediation:** Move sessions to DB/MySQL; make real-time stateless (poll/SSE + DB-backed presence); move world ticks to cron writing to DB; keep all per-player state in MySQL.

## 5. Maintainability — 5.0 / 10

**Strengths:** Consistent module naming, readable Python, docstrings/headers, clear route→engine→model layering, externalized content, and existing `docs/` (architecture, api-reference, database-schema, modding-guide).

**Weaknesses:**
- **Zero automated tests** and **zero git commits** — no safety net, no history.
- **Firefighting-script sprawl** at `backend/` root (`fix_admin.py`, `debug_session.py`, `check_sessions.py`/`2`, `migrate_sessions.py`, `verify_admin.py`, …) — undocumented, one-off, confusing to a new maintainer.
- Duplicate API families and three stacks increase cognitive load.
- Existing docs predate current state (dated Apr 2026; describe partly-aspirational features).

**Remediation:** Establish git discipline (commit, branch, PR); add a test suite (PHPUnit post-port); delete/relocate scratch scripts; regenerate docs from the rebuilt PHP code (this audit set is step one).

## 6. Deployment — 2.0 / 10  🔴

**Weaknesses (decisive):** The canonical runtime is **Python/Flask + gevent + Flask-SocketIO + 3 long-running servers**, with `passenger_wsgi.py`/LiteSpeed assumptions. **None of this runs on pure PHP/MySQL/Apache shared hosting** (the chosen target). `DEPLOY.md` itself recommends a VPS/PythonAnywhere. SQLite-vs-MySQL inconsistency adds a migration hazard.

**Strengths:** A PHP routing shim (`index.php` + `.htaccess`) and PHP installer already exist as the seed of a shared-host front door; content/front-end/admin are static and host-portable.

**Remediation:** This is the central project effort — **re-platform the backend to PHP/MySQL** with stateless requests + cron + polling (Stages 5–7). Standardize on MySQL. Replace Python tooling with PHP equivalents.

---

## Cross-cutting remediation backlog (ranked)

| # | Action | Category | Severity |
|---|---|---|---|
| 1 | Rotate the leaked DB password; remove it from all 14 files; load from env/`config.php` outside webroot | Security | 🔴 Critical |
| 2 | Remove `promote_admin.php`, `phpmyadmin.php`, dev/compiler endpoints from any deployable artifact | Security | 🔴 Critical |
| 3 | Decide & enforce **MySQL-only**; kill SQLite paths | Deployment | 🔴 Critical |
| 4 | Re-platform real-time (WebSocket→poll/SSE) and realm ticks (process→cron) | Scalability/Deploy | 🔴 Critical |
| 5 | Add auth to all setup tooling; make installer one-time/self-locking | Security | 🟠 High |
| 6 | Path-traversal guard in `index.php`; lock CORS; add CSRF/strict JWT-header auth | Security | 🟠 High |
| 7 | Implement password reset + email path | Functionality | 🟠 High |
| 8 | Establish git history + PHPUnit tests + CI discipline | Maintainability | 🟠 High |
| 9 | Move sessions to MySQL; cache `world_data` | Performance/Scale | 🟡 Medium |
| 10 | Consolidate duplicate API families; delete scratch scripts | Maintainability | 🟡 Medium |
