# Aethermoor — Project Inventory (Protocol Stage 1)

> **Status:** Discovery only. No code modified.
> **Date:** 2026-06-13
> **Scope decision:** Python/Flask `backend/` is **canonical**. C# `Game/` is **ABANDONED** (inventoried, not deep-audited). Target deployment is **pure PHP/MySQL shared hosting (Afrihost)**.

---

## 1. Folder Inventory (top level)

| Folder | Stack | Role | Canonical? |
|---|---|---|---|
| `backend/` | Python 3 / Flask | Game API + engine + servers | ✅ Canonical (source of truth for logic) |
| `frontend/` | HTML / JS | Browser game client (canvas engine + UI) | ✅ Keep |
| `website/` | HTML / JS | Landing, forum, account, support, shop | ✅ Keep |
| `admin/` | HTML / JS | Admin SPA (users, items, realm control, dev tools) | ✅ Keep |
| `setup/` | PHP | Install/repair wizard + DB scripts | ⚠️ Keep concept, **rebuild** (security) |
| `world_data/` | JSON | Game content (monsters, quests, skills, lore…) | ✅ Keep (reusable as-is) |
| `Game/` | C# / MonoGame | Parallel desktop client + microservices | ❌ **ABANDONED** |
| `docs/` | Markdown | Existing project docs + these audit docs | ✅ Keep |
| `index.php`, `.htaccess` | PHP / Apache | Shared-host router | ⚠️ Refactor |
| `Aethermoor.zip` | archive | 1.1 MB snapshot | 🔸 Artifact, ignore |
| `test.py` | Python | Trivial scratch file | 🔸 Remove |

**File totals (excl. `.git`):** ~1,768 files. By type: 674 `.dll`, 232 `.json`, 167 `.cs`, 132 `.py`, 97 `.js`, plus PHP/HTML/CSS. The `.dll`/`.cs`/`.exe`/`.pdb` mass is almost entirely inside the abandoned `Game/` tree.

**Git:** repository initialized on branch `master` with **zero commits** — there is no history to mine for intent or regressions.

---

## 2. Canonical Backend Inventory (`backend/`)

### 2.1 Entry points & infrastructure
| File | Purpose |
|---|---|
| `app.py` (189 ln) | Flask app factory; **auto-discovers and registers all `routes/*.py` blueprints** |
| `app_minimal.py` | Stripped Flask app (likely a fallback/diagnostic) |
| `config.py` | Env-based config; **default DB = MySQL via `mysql+pymysql`**; filesystem sessions |
| `database.py`, `database_seed.py` | DB engine setup + seed routines |
| `init_database.py` | Table creation |
| `passenger_wsgi.py` | LiteSpeed/Passenger WSGI entry point |
| `requirements.txt` | Python dependencies (see §6) |
| `install.py` / `install.sh` | Installation scripts |
| `generate_sprites.py` | Pillow-based sprite generation |

**Firefighting / scratch scripts at backend root** (signal of instability — candidates for REMOVE): `check_db_path.py`, `check_sessions.py`, `check_sessions2.py`, `clear_sessions.py`, `migrate_sessions.py`, `debug_admin.py`, `debug_session.py`, `fix_admin.py`, `fix_imports.py`, `verify_admin.py`, `list_routes.py`, `list_users.py`.

### 2.2 Servers (`backend/servers/`) — long-running processes
| File | Role | Shared-host blocker? |
|---|---|---|
| `game_server.py` | **Flask-SocketIO** WebSocket server (`async_mode='gevent'`, namespace `/ws/game`); world-state sync, skills, combat events | 🔴 **Yes** — persistent WebSocket + gevent |
| `chat_server.py` | Chat service, `app.run(port=5003)` | 🔴 Yes — separate long-running port |
| `login_server.py` | Auth/login service | 🔴 Yes — separate process |

### 2.3 Engine (`backend/engine/`) — game logic (pure Python, to be ported)
`alchemy, announcements, classes, combat, cooking, crafting, crash_recovery, discovery, economy, elemental, events, filter_engine, gathering, items, leveling, minions, monsters, navigation, pets, pricing, procedural, quests, realm, respawn, skills, story, vendors` (~28 modules).

### 2.4 Models (`backend/models/`) — SQLAlchemy ORM → see Database Inventory §4
31 model files defining ~58 tables.

---

## 3. API Inventory (≈200 endpoints across 38 route modules)

Blueprints are auto-registered by `app.py`. Endpoints by module:

| Module | # | Representative endpoints |
|---|---|---|
| `auth.py` | 15 | `/api/auth/register`, `/login`, `/logout`, `/verify`, `/forgot-password`, `/reset-password`, `/session/list`, `/session/revoke`, `/api/support/tickets`, `/api/bugs/report` |
| `admin.py` | 38 | `/api/admin/login`, `/dashboard`, `/users`, `/users/<id>/ban`, `/users/<id>/access-level`, `/items` (GET/POST), `/reports`, `/sprites/generate`, `/realm/status`, `/realm/zone/<id>/start|stop`, `/realm/settings`, `/server/settings`, `/logs` |
| `account.py` | 9 | `/api/account/settings`, `/email/change`, `/password/change`, `/2fa/enable|disable|verify` |
| `character.py` | 6 | `/api/character/create`, `/list`, `/<id>` (GET/DELETE), `/<id>/save`, `/api/game/reputation` |
| `combat.py` | 3 | `/api/combat/attack`, `/skill`, `/resolve` |
| `inventory.py` | 6 | `/api/game/inventory`, `/move`, `/inventory/<id>`, `/equip`, `/unequip` |
| `items.py` | 4 | `/api/items/generate`, `/craft`, `/enchant`, `/filter/data` |
| `skills.py` | 11 | `/api/game/skills`, `/allocate`, `/respec`, `/insert-jewel`, `/ascendancy/allocate`, `/gem/socket|unsocket` |
| `quests.py` | 9 | `/api/game/quests` (+accept/turnin/abandon), `/api/quests/available|accept|active|progress|complete` |
| `world.py` | 4 | `/api/world/zone/load`, `/move`, `/interact`, `/chest/auto-open` |
| `death.py` | 7 | `/api/game/death`, `/respawn`, `/set-spawn-point`, `/waypoints`, `/waypoints/unlock` |
| `minions.py` | 6 | `/api/game/minions/summon|dismiss|recover|raise-boss|ai-update|list` |
| `guild.py` | 6 | `/api/guild/create|info|join|leave|members`, `/mission/accept` |
| `trade.py` | 8 | `/api/exchange/list|buy|cancel|search`, `/api/trade/request|accept|cancel` |
| `vendors.py` | 6 | `/api/game/npc/buy|sell`, `/api/vendors/list`, `/<id>/inventory|buy|sell` |
| `gathering.py` | 4 | `/api/gathering/harvest|mine|proficiency`, `/api/game/proficiencies` |
| `fishing.py` | 3 | `/api/fishing/cast|reel|spots` |
| `cooking.py` | 2 | `/api/cooking/prepare|recipes` |
| `housing.py` | 4 | `/api/housing/info|update|decorate|portal` |
| `pet.py` | 5 | `/api/pets/list|summon|dismiss|feed|train` |
| `friends.py` | 5 | `/api/friends/request|accept|remove|list|online` |
| `chat.py` | 5 | `/api/chat/connect|send|history|channels|whisper` |
| `mail.py` | 5 | `/api/mail/send|inbox|<id>|delete|claim` |
| `quests/story/codex/challenge/rift/navigation/filter/media/setup/dev/compiler` | ~50 | story progress, codex, daily challenges, rift runs, map nav, loot filters, media uploads, setup endpoints, **dev cheats** (`/grant-xp`, `/grant-gold`, `/spawn-monster`, `/teleport`, `/test-login`), and a **client `compiler`** (`/build`, `/build-installer`, `/download/<file>`) |

> ⚠️ `routes/dev.py` exposes cheat endpoints and `routes/compiler.py` exposes build/download — both **must be access-gated or removed** before production (see Stage 3).

---

## 4. Database Inventory (~58 tables, SQLAlchemy → MySQL)

> `config.py` default URI: `mysql+pymysql://…@localhost:3306/…?charset=utf8mb4` with connection pooling. **However**, several scripts (`check_db_path.py`, `database.py`) and PHP (`cleanup_wal.php` → SQLite WAL) reference **SQLite** — the datastore is **inconsistent** and must be standardized on MySQL (Stage 4/5).

| Domain | Tables |
|---|---|
| Accounts/Admin | `users`, `admin_settings`, `admin_audit_log`, `bug_reports`, `support_tickets`, `support_ticket_replies` |
| Characters | `characters`, `character_quests`, `character_reputation`, `character_exploration`, `character_waypoints`, `character_passive_allocations`, `character_skill_gems` |
| Items/Inventory | `item_templates`, `items`, `inventory`, `equipment`, `stash_tabs` |
| Combat/World | `monster_templates`, `monster_spawns`, `zone_configs`, `respawn_trackers`, `npcs`, `vendors`, `factions` |
| Skills | `skill_gems`, `passive_tree_nodes`, `recipes` |
| Quests/Story | `quests`, `story_progress`, `cutscenes`, `codex_entries`, `challenges`, `challenge_progress` |
| Economy/Social | `exchange_listings`, `trades`, `transaction_logs`, `mail`, `guilds`, `guild_members`, `friends`, `chat_messages` |
| Activities | `gathering_nodes`, `proficiencies`, `fishing_spots`, `fish_catches`, `cooking_recipes`, `pets`, `housing` |
| Media | `media_uploads`, `media_share_tokens` |

---

## 5. Frontend / Web / Admin Inventory

### `frontend/` (browser game client) — 75 files, 69 JS
- **Engine** (`js/engine/`): `renderer, physics, camera, input, particles, audio, assets, sprite_generator, bug_report_system`
- **Game systems** (`js/game/`): `combat, character, inventory, crafting, cooking, fishing, gathering, guild, housing, chat, codex, challenges, discovery, elemental, loot_filter, hud, dps_meter, auto_pickup, game_state, friends`
- **Core**: `api.js`, `auth.js`, `encryption.js`, `error_handler.js`, `debug_console.js`; entry `index.html`; CSS: `game.css, panels.css, ui.css`

### `website/` — landing + forum + account + support + shop
- Pages: `index, login, register, forgot/reset/recover-password, shop, download`
- `forum/` (index, category, thread, create-thread, profile), `account/` (settings, security, billing, characters, email-history), `support/` (faq, guides, keybindings, known-issues, create-ticket)
- JS: `website.js, auth.js, forum.js, shop.js, support.js`
- `downloads/` ships a Windows launcher (`Play-Aethermoor.bat`) + `game-guide.pdf` (ties to abandoned C# client)

### `admin/` — admin SPA — 25 files
- Components: `chart, form, modal, table, toast`
- Modules: `dashboard, users, characters, items, reports, logs, settings, chat, realm_control, zone_editor, dev_tools, client_compiler, model_generator, sprite_editor, skin_manager`
- Entry: `index.html`, `login.html`

---

## 6. Dependency Inventory

### Python (`backend/requirements.txt`)
`Flask 3.1`, `Flask-CORS 5.0`, `Flask-Session 0.6`, **`Flask-SocketIO 5.4`**, **`gevent 25.9` + `gevent-websocket`**, `SQLAlchemy 2.0`, `bcrypt 4.2`, `PyJWT 2.10`, `cryptography 44.0`, `python-dotenv`, `Werkzeug 3.1`, `python-json-logger`, `gunicorn 25.3`.

> 🔴 **Shared-host-incompatible deps:** `Flask-SocketIO`, `gevent`, `gevent-websocket`, `gunicorn` (all require long-running processes / WebSockets). See Stage 4.

### PHP (`setup/`, `index.php`)
Uses PDO + MySQL only (no Composer/framework). 14 PHP scripts in `setup/` including `install.php`, `setup_mysql.php`, `init_db.php`, `fix_db.php`, `check_db_schema.php`, `seed_zones.php`, `promote_admin.php`, `phpmyadmin.php`, `test_db.php`, `diagnostic.php`, `clear_sessions.php`, `cleanup_wal.php`.

### Apache
`.htaccess` files at root, `frontend/`, `website/` perform routing.

---

## 7. Abandoned Stack Inventory (`Game/`) — listed, not audited

C# MonoGame project. Subtrees: `client/` (desktop game: `src`, `Content`, `bin`, `obj`, `publish`), `server/` (microservices: `auth-server`, `game-server`, `lobby-server`, `shop-server`, `forum-server`, `all-in-one`, `shared`, `database`), `database/` (mongodb, mysql, postgresql, redis), `web/` (admin-panel, web-forum, web-shop), `Data/` (Classes, Combat, Crafting, Economy, Enemies, Items, Quests, Skills, World, lore, Localization), `deploy/`.

**Classification: ABANDONED.** Inherently incompatible with PHP/MySQL shared hosting (compiled desktop client + multi-DB microservices). Retained for reference/content-mining only (its `Data/lore` and `Data/*` JSON may contain reusable content). No deep audit per scope decision.

---

## 8. System Inventory (summary — full audit in Stage 2)

1. Authentication & accounts (register/login/2FA/sessions/password reset)
2. Character management (create/list/save/delete, classes, reputation)
3. Combat (attack/skill/resolve) + real-time sync (WebSocket)
4. Items & inventory (templates, equip, stash, loot filters, crafting, enchant)
5. Skills & passive tree (gems, jewels, ascendancy, respec)
6. Quests & story (chains, main story, side, cutscenes, codex)
7. World & navigation (zones, movement, interaction, waypoints, death/respawn)
8. Economy (vendors, exchange/auction, player trade, transaction logs, pricing)
9. Social (guilds, friends, chat, mail)
10. Activities (gathering, mining, fishing, cooking, pets, minions, housing)
11. Rift / endgame & daily challenges
12. Admin panel (users, items, reports, realm control, zone editor, dev tools)
13. Realm/world simulation (spawns, respawn, events, announcements)
14. Media (uploads, avatars, share tokens)
15. Client compiler / download distribution
16. Setup/install tooling (PHP)
17. Website (forum, account, support, shop)
18. Asset generation (sprite generator — Python Pillow + JS)
