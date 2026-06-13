# Aethermoor — Target Architecture (Protocol Stage 6)

> **Status:** Design only. No code modified.
> **Date:** 2026-06-13
> **Target runtime:** PHP 8.1+ · MySQL/MariaDB · Apache/LiteSpeed (`.htaccess`) · cron · Afrihost shared hosting.

## 1. Target architecture (overview)

A **single PHP application**, stateless per request, fronted by `.htaccess` rewrites, talking to MySQL, serving a static JS game client. Real-time is simulated with **AJAX polling** and a **cron-driven world tick**. No Python, no WebSockets, no long-running processes, one database.

```
                 Browser (static JS client / admin SPA / website)
                                  │  HTTPS
                                  ▼
                 Apache/LiteSpeed  +  .htaccess  (routing, security headers)
                                  │
                 ┌────────────────┼─────────────────────┐
        static files        /api/* → PHP front controller (public/index.php)
   (frontend, website,             │
    admin, world_data)             ▼
                          App layer (PHP, namespaced)
                   Controllers → Services (game logic) → Repositories (PDO)
                                  │
                                  ▼
                            MySQL / MariaDB
                                  ▲
                                  │  (writes spawns/respawn/events)
                   cron/tick.php  ┘  (every 1–5 min, world simulation)
```

**Design tenets:** stateless requests · server-authoritative game logic · all state in MySQL · content from JSON · secrets outside webroot · every admin/dev surface gated · poll instead of push.

## 2. Folder structure (target)

```
public_html/                      ← webroot (Afrihost document root)
├── .htaccess                     ← routing + security headers; denies /app, /config, /storage
├── index.php                     ← front controller (routes static + /api/*)
├── assets/                       ← built static client (was frontend/) + sprites
│   ├── game/  (js, css, index.html)
│   ├── sprites/ (pre-generated PNGs)
│   └── ...
├── admin/                        ← admin SPA (static), calls /api/admin/*
├── website/                      ← landing, account, support, (forum), shop
├── api/                          ← optional thin entry; usually handled by front controller
└── install/                      ← one-time, auth-gated installer (self-locks/deletes)

app/                              ← OUTSIDE webroot (not web-accessible)
├── Controllers/                  ← one per subsystem (Auth, Character, Combat, …)
├── Services/                     ← ported game logic (was backend/engine/*)
├── Repositories/                 ← PDO data access (was backend/models/*)
├── Core/                         ← Router, Request, Response, Auth/JWT, DB, Session, Json
├── Middleware/                   ← auth, admin-gate, rate-limit, CSRF
└── helpers.php

config/                           ← OUTSIDE webroot
├── config.php                    ← reads env; NO committed secrets
└── routes.php                    ← route table

storage/                          ← OUTSIDE webroot
├── uploads/  (media, validated)
├── sessions/ (if file sessions) — prefer DB sessions
├── cache/    (parsed world_data, derived data)
└── logs/

world_data/                       ← KEEP verbatim (read-only content)
cron/
└── tick.php                      ← world simulation tick (spawns/respawn/events)
migrations/                       ← MySQL DDL + seed
tests/                            ← PHPUnit
docs/                             ← these + regenerated per-feature docs
```

> `app/`, `config/`, `storage/` live **above** the webroot (or are `.htaccess`-denied) so source and secrets are never served.

## 3. Database architecture

- **Engine:** MySQL/MariaDB, InnoDB, `utf8mb4`. **Single database** (matches `config.py` default DB).
- **Schema:** the ~58 tables from `backend/models/*` translated to DDL migrations (see Stage 1 §4 for the table list). Add explicit **indexes** on `user_id`, `character_id`, `zone_id`, `item_template_id`, and foreign keys with `ON DELETE` semantics.
- **New/added tables:** `sessions` (DB-backed sessions), `presence` (`character_id`, `last_seen`, `zone_id` — replaces in-memory player maps), `world_events` (cron-managed), `rate_limits` (optional).
- **Transactions:** all currency/item transfers (trade, vendor, exchange, mail-claim, loot) wrapped in `START TRANSACTION … COMMIT` with row locking to prevent duplication exploits.
- **Migrations:** plain SQL files in `migrations/`, applied by the installer; idempotent; versioned.
- **Seeding:** installer loads `world_data/*` JSON into template tables (`item_templates`, `monster_templates`, `npcs`, `vendors`, `zone_configs`, `quests`, `factions`, etc.).

## 4. API architecture

- **Style:** JSON over HTTP under `/api/*`, mirroring the existing ~200 endpoints (Stage 1 §3) so the **existing JS client needs only base-URL/transport changes**.
- **Front controller:** `public_html/index.php` → `Core/Router` matches method+path → Controller method.
- **Auth:** JWT (HS256, `firebase/php-jwt` or equivalent) in `Authorization: Bearer` header (avoids CSRF on API); admin routes additionally require `admin_level` via `AdminMiddleware`. Sessions (DB-backed) for the website.
- **Consolidation:** merge duplicate families — one `/api/quests/*`, one `/api/inventory/*` — with backward-compatible aliases during transition.
- **Responses:** uniform envelope `{ ok, data, error }`; consistent HTTP status codes.
- **Security middleware:** auth → admin-gate → rate-limit → input validation; CORS restricted to the game origin; security headers via `.htaccess`.
- **Removed from public API:** `dev.py` cheats (dev-only, hard-off in prod), `compiler.py` (deleted).

## 5. Combat architecture

- **Stateless, server-authoritative HTTP.** `POST /api/combat/attack|skill|resolve` compute outcomes server-side via `Services/Combat` (ported from `engine/combat.py` + `elemental.py`). Client never decides damage.
- **No WebSocket.** Combat is request/response; the client polls `/api/world/state` for nearby actors/effects.
- **Determinism for tests:** combat math isolated in a pure service with injectable RNG seed → enables PHPUnit test vectors mirroring the Python results (parity verification).
- **Monsters/spawns:** read from `monster_templates`/`monster_spawns`; current spawn state derived lazily + advanced by cron.

## 6. World architecture

- **Zones:** defined by `world_data/zones` + `zone_configs`; loaded on `POST /api/world/zone/load`.
- **Movement/interaction:** `/api/world/move`, `/interact`, `/chest/auto-open` — validated server-side against zone data.
- **State sync (replaces WebSocket):** `GET /api/world/state?zone=&since=<ts>` returns deltas (nearby players from `presence`, monster states, recent events) since the client's last poll. Client polls at a sensible cadence (e.g. 1–3 s in combat, slower idle).
- **World simulation:** `cron/tick.php` (every 1–5 min) advances respawn timers, rolls spawns, fires scheduled `world_events`/announcements, writing results to MySQL. Requests also lazily resolve "should this have respawned by now?" so the world feels live between ticks.
- **Death/respawn:** `/api/game/death|respawn|set-spawn-point|waypoints` — DB-backed.

## 7. Admin architecture

- **Admin SPA** (existing `admin/`) served statically; calls `/api/admin/*` (38 endpoints) behind JWT + `admin_level` (0 player /1 mod /2 admin /3 superadmin, per `SETUP.md`).
- **Every admin endpoint gated** by `AdminMiddleware`; all mutations written to `admin_audit_log`.
- **Realm control** ("start/stop zone/realm") re-mapped: instead of starting processes, it toggles **flags in `admin_settings`/`zone_configs`** that `cron/tick.php` and request-time logic honor (e.g. `zone.active`, spawn-rate multipliers).
- **Promotion to admin** is an **admin-panel action** (replaces the deleted public `promote_admin.php`), itself audit-logged and superadmin-gated.
- **Dev tools** available only when a server-side `APP_ENV=dev` flag is set; never in production.

## 8. Content generation architecture

- **Content = JSON in `world_data/`**, read by PHP and cached. Authoring is file-based (human-editable) — preserves the existing modding model (`docs/modding-guide.md`).
- **Admin content editors** (items, zones, sprites already have SPA modules) write to either JSON or DB template tables via gated `/api/admin/*` endpoints; export/import keeps JSON as the portable source of truth.
- **Procedural generation** (items/loot/monsters) ported into `Services/Procedural`, `Services/Items`, seeded from `world_data/templates/*` — deterministic + testable.
- **No hardcoded content** in code (protocol rule): all numbers/strings live in `world_data` or DB.

## 9. Asset generation architecture

- **Sprites pre-generated to static PNGs** under `assets/sprites/` (served directly). Generation runs **client-side (JS `sprite_generator.js`)** or **server-side via PHP-GD/Imagick** (whichever Afrihost supports) — invoked from the admin **Model Generator**, then saved as files.
- **No Pillow / no runtime Python.** The placeholder-sprite fallback in `frontend/js/engine/assets.js` remains as a graceful degrade.
- **Never overwrite generated assets** (protocol rule): generation writes new/missing files; existing sprites are preserved unless explicitly regenerated by an admin.

## 10. Deployment architecture

- **Upload** `public_html/` to the Afrihost document root; `app/`, `config/`, `storage/`, `world_data/`, `cron/`, `migrations/` above webroot (or `.htaccess`-denied if the plan forces a single root).
- **Install** via the one-time gated installer: create DB user, run `migrations/`, seed from `world_data`, create first admin, then **self-lock/delete `install/`**.
- **Secrets** in environment (cPanel env / `config/config.php` outside webroot), never in the repo.
- **Cron** registered for `cron/tick.php` at the smallest allowed interval (≤5 min).
- **HTTPS** enforced; security headers (`X-Frame-Options`, `X-Content-Type-Options`, CSP for the client, HSTS) via `.htaccess`.
- **Static caching** headers for `assets/`, `world_data/` (immutable content), short cache for `/api/*`.
- **Logs** to `storage/logs`, rotated; quotas respected.

## 11. What this architecture deliberately eliminates

| Old (Python) | New (PHP shared host) |
|---|---|
| Flask app + 3 socket servers on custom ports | One PHP app under `/api/*` |
| Flask-SocketIO `/ws/game` real-time | AJAX polling `/api/world/state?since=` + optional SSE |
| In-process player/world state | MySQL (`presence`, `world_events`) |
| Always-on realm tick loop | `cron/tick.php` + lazy on-request resolution |
| SQLite ↔ MySQL inconsistency | MySQL only |
| Pillow sprite generation | JS or PHP-GD, pre-rendered static files |
| Public `promote_admin.php` / `phpmyadmin.php` / cheats / compiler | Gated admin actions; dev tools dev-only; compiler removed |
| Committed DB password / default SECRET_KEY | Secrets in env outside webroot |
| C# desktop client + microservices | (removed) browser client only |
