# Aethermoor — Shared Hosting Compatibility Audit (Protocol Stage 4)

> **Status:** Audit only. No code modified.
> **Date:** 2026-06-13
> **Target:** Afrihost shared hosting — **PHP + MySQL + Apache/LiteSpeed only**. No persistent processes, no shell daemons, no WebSockets, limited execution time/memory.
> **Goal (owner decision):** Run the game on **pure PHP/MySQL shared hosting**. This document enumerates every blocker that decision must overcome.

## Verdict

**The canonical Python/Flask runtime is fundamentally incompatible with the target.** Nothing in `backend/` (the real game engine) can run on Afrihost shared hosting as written. The only currently host-native code is the thin PHP shim (`index.php`, `setup/*.php`) and the static assets (`frontend/`, `website/`, `admin/`, `world_data/`). Reaching the goal therefore requires **re-implementing the backend in PHP** — this audit defines exactly what that must replace.

Afrihost shared plans run PHP (typically 7.4–8.x) on LiteSpeed/Apache with MySQL/MariaDB, `.htaccess` support, and (usually) cron jobs. They do **not** provide a Python app server, persistent sockets, root, or background daemons on standard shared tiers.

---

## 1. Hard Blockers (cannot run on shared hosting at all)

| # | Component | Why it blocks | Evidence | Required replacement |
|---|---|---|---|---|
| B1 | **Python/Flask runtime** | Shared hosting serves PHP, not a Flask WSGI app. No `passenger_wsgi`/LiteSpeed-Python on standard Afrihost tiers. | `backend/app.py`, `passenger_wsgi.py`, `requirements.txt` | Re-implement API in **PHP** |
| B2 | **WebSockets (Flask-SocketIO)** | Shared hosting terminates requests; no persistent socket server. | `servers/game_server.py` (`SocketIO(..., async_mode='gevent', '/ws/game')`) | **AJAX polling / SSE** over short PHP requests |
| B3 | **`gevent` / `gevent-websocket`** | Requires a long-lived async process. | `requirements.txt` | Remove; stateless PHP requests |
| B4 | **Long-running servers (3 separate ports)** | `game_server` (5000), `chat_server` (5003), `login_server` — daemons on custom ports. Shared hosting exposes only 80/443 via the web server. | `backend/servers/*.py` | Fold all into the single PHP app under `/api/*` |
| B5 | **`gunicorn`** | Alternative WSGI server — still a persistent Python process. | `requirements.txt` | N/A (PHP-FPM/LiteSpeed handles PHP) |
| B6 | **Realm simulation tick loop** | Admin "start/stop realm", continuous spawn/respawn ticking presumes an always-on process. | `engine/{realm,respawn,events}.py`, admin realm-control endpoints | **Cron job** (e.g. every 1–5 min) + lazy on-request computation |
| B7 | **C# MonoGame stack** | Compiled desktop client + microservices + Mongo/Postgres/Redis. None deployable to PHP shared hosting. | `Game/**` | **Exclude from deployment** (ABANDONED) |

## 2. Soft Blockers (run on PHP, but need rework/verification)

| # | Component | Concern | Resolution |
|---|---|---|---|
| S1 | **SQLite usage** | Some scripts use SQLite (`cleanup_wal.php`, `check_db_path.py`); concurrency-poor and inconsistent with the MySQL config. | **Standardize on MySQL/MariaDB** (already the `config.py` default + all `setup/*.php`). |
| S2 | **Filesystem sessions** | `SESSION_TYPE='filesystem'` doesn't scale and can collide; PHP has native sessions but DB-backed is safer. | Use PHP native sessions, ideally **MySQL-backed session store**. |
| S3 | **Sprite generation (Pillow)** | Pillow is a Python C-extension; unavailable in PHP. | Generate sprites **client-side (JS)** or via **PHP-GD/Imagick** (verify Afrihost has GD — usually yes); pre-render to static files. |
| S4 | **`cryptography`/PyJWT encryption** | Python crypto modules. | PHP has `openssl_*`, `password_hash` (bcrypt), and `firebase/php-jwt` (or hand-rolled HS256). Re-express the encryption module in PHP/OpenSSL. |
| S5 | **Media uploads** | Need size/MIME limits and storage outside webroot; shared hosting has disk quotas. | Enforce `upload_max_filesize`/`post_max_size`-aware validation; store under a non-executable dir; quota-aware cleanup. |
| S6 | **Client compiler/download** | `routes/compiler.py` builds binaries — no build toolchain on shared hosting. | **Remove** (desktop client is abandoned). |
| S7 | **Email (password reset, verify, tickets)** | Currently `NotImplementedError`; needs an email transport. | PHP `mail()` or SMTP (Afrihost provides mail). Implement during port. |
| S8 | **`.htaccess` routing** | Already present and is the correct shared-host mechanism — but must front a PHP API, not proxy to Flask. | Rewrite `/api/*` to a PHP front controller. |

## 3. Resource Concerns

| Concern | Detail | Mitigation |
|---|---|---|
| **PHP `max_execution_time`** (often 30–60s) | Procedural generation, bulk seeding, sprite gen could exceed limits. | Keep requests short; chunk seeding; offload heavy work to cron. |
| **Memory limit** (often 128–256 MB) | Loading all `world_data` JSON per request is wasteful. | Cache parsed JSON (APCu/opcode) or load lazily per subsystem. |
| **MySQL connection/query limits** | Shared DBs cap concurrent connections. | Use short-lived connections (PHP closes per request); index hot columns; avoid N+1. |
| **Disk quota** | Media uploads + sprites + logs grow. | Quotas, cleanup jobs, cap upload sizes. |
| **CPU throttling** | Combat/loot math per request. | Keep per-request work bounded; cache derived data. |
| **No persistent in-memory state** | Player presence, chat rooms, world state were in-process. | Persist all of it in MySQL; derive presence from a `last_seen` timestamp. |

## 4. Long-running Process Dependencies (must all be eliminated)

- `servers/game_server.py` — WebSocket world-state loop → **cron tick + polling**.
- `servers/chat_server.py` — chat daemon (port 5003) → **DB-backed chat + polling** (`/api/chat/poll?since=…`).
- `servers/login_server.py` — separate auth process → **fold into PHP `/api/auth/*`**.
- `engine/realm.py` realm simulation → **cron** (`cron/tick.php`) advancing spawns/respawns/events; requests compute current state lazily.
- Any in-memory presence/session maps → **MySQL tables** (`sessions`, `presence`).

## 5. WebSocket Dependencies (explicit)

The front-end expects a live socket (`/ws/game`) for world sync, skill use, and combat events (`game_server.py` handlers: `connect`, `auth`, `sync_request`, `use_skill`, `world_state`). On shared hosting these must become:
- **Polling endpoints**: `GET /api/world/state?since=…` (delta sync), `POST /api/combat/*` (already HTTP), `GET /api/chat/poll`.
- **Optional SSE** (`text/event-stream`) for server→client push *if* Afrihost permits longer-lived connections (verify; many LiteSpeed shared plans allow short SSE). Default to **polling** for safety.
- Front-end `js/api.js` + socket calls must be repointed accordingly.

## 6. Dedicated-Server Assumptions Found

- Binding custom ports (5000/5003) and `host="0.0.0.0"` (`chat_server.py`).
- Admin "start/stop realm / start-all / stop-all" implying process control.
- `passenger_wsgi.py` + LiteSpeed-Python external-app setup (`SETUP.md`).
- `gunicorn` for production.
- Multi-database microservice topology in the abandoned `Game/` stack (Mongo/Postgres/Redis).

All of these assume more control than a shared plan grants and must be removed or re-expressed.

## 7. What IS already shared-host-compatible (preserve)

- ✅ `frontend/`, `website/`, `admin/` — static HTML/CSS/JS (serve directly).
- ✅ `world_data/**` JSON content — read by PHP with `json_decode`.
- ✅ `index.php` + `.htaccess` routing shim — correct mechanism (needs hardening + PHP API behind it).
- ✅ `setup/*.php` — *concept* is right (PHP/PDO/MySQL); must be **secured & rebuilt**.
- ✅ MySQL schema design (~58 tables) — portable to MySQL DDL.

## 8. Pre-flight checklist to confirm with Afrihost

1. PHP version available (target **8.1+**) and enabled extensions: **PDO_MySQL, GD/Imagick, OpenSSL, mbstring, JSON, fileinfo**.
2. **Cron jobs** available and minimum interval (need ≤5 min for world ticks).
3. `.htaccess` rewrite enabled (LiteSpeed honors it).
4. MySQL/MariaDB version, max connections, max DB size.
5. `max_execution_time`, `memory_limit`, `upload_max_filesize`, `post_max_size`.
6. Outbound **mail** (SMTP/`mail()`) for account email.
7. Whether **SSE / long-poll** is tolerated (affects real-time approach).

> **Bottom line for Stage 5:** every Hard Blocker (B1–B7) maps to a **REBUILD** in PHP or a **REMOVE**; every Soft Blocker maps to a **REFACTOR**. The static front-ends and JSON content map to **KEEP**.
