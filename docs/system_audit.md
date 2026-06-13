# Aethermoor — System Audit (Protocol Stage 2)

> **Status:** Audit only. No code modified.
> **Date:** 2026-06-13
> **Classifications:** WORKING · PARTIALLY WORKING · BROKEN · PLACEHOLDER · ABANDONED · UNKNOWN

## How to read this audit

Two important qualifiers apply project-wide and are **not** repeated per row:

- **Unverified at runtime.** There are **zero git commits, no automated tests, and a clean working tree**, yet the backend root is littered with firefighting scripts (`fix_admin.py`, `debug_session.py`, `check_sessions.py`/`2`, `migrate_sessions.py`). This is strong evidence the app has been debugged live against a host and is *not* in a known-green state. Where logic is fully written but its runtime correctness cannot be confirmed from static reading, it is marked **WORKING\*** (implemented, unverified) rather than plain WORKING.
- **Target-host incompatible.** "WORKING" describes the code against a *Python-capable* host. Per the chosen goal (pure PHP/MySQL shared hosting), every Python system is ultimately **REBUILD** — that disposition lives in Stage 5, not here. Stage 2 judges *current* functional state.

Implementation depth is genuinely high (≈9k lines of routes, ≈7.5k lines of engine, ~58 DB tables, 69 front-end JS modules). This is **not** an empty skeleton; it is a largely-built game whose problems are *verification, security, and deployability* — not absence of features.

---

## Backend systems

### 1. Authentication & Sessions — **PARTIALLY WORKING**
- **Purpose:** Register/login/logout, JWT verify, sessions, 2FA, password reset, account recovery, session list/revoke.
- **Current state:** Login/register/verify/session logic fully implemented (`routes/auth.py`, 15 endpoints, bcrypt + PyJWT). **`/api/auth/reset-password` raises `NotImplementedError`** ("requires email service integration") — password reset is **BROKEN**. Filesystem sessions; multiple session-repair scripts indicate prior session breakage.
- **Dependencies:** `bcrypt`, `PyJWT`, `Flask-Session` (filesystem), `users` table, email service (absent).
- **Risk:** **High** — no email service ⇒ users cannot self-recover; session reliability historically shaky.
- **Recommendation:** Rebuild on PHP sessions; add a real mail path (PHP `mail()`/SMTP). Treat password-reset as a first-class feature, not a placeholder.

### 2. Account Management — **PARTIALLY WORKING**
- **Purpose:** Settings, email change/verify, password change, 2FA enable/disable/verify, character listing.
- **Current state:** Implemented except **two `# For now, placeholder` paths** in `routes/account.py` (email-history/verify-related). 2FA endpoints present.
- **Dependencies:** §1, `users`.
- **Risk:** Medium.
- **Recommendation:** Finish the placeholder paths during the PHP rebuild; verify 2FA secret storage.

### 3. Character System — **WORKING\***
- **Purpose:** Create/list/get/save/delete characters, 8 classes, reputation.
- **Current state:** Full CRUD (`routes/character.py`), class definitions sourced from `world_data/`. Save endpoint persists character state.
- **Dependencies:** `characters`, `factions`, `character_reputation`, `world_data/characters/*`.
- **Risk:** Medium (data-integrity of save path unverified).
- **Recommendation:** Keep design; rebuild in PHP; add server-side validation on `/save`.

### 4. Combat & Real-time Sync — **PARTIALLY WORKING** 🔴
- **Purpose:** Attack/skill/resolve (HTTP) + live world-state sync, skill use, combat events (WebSocket).
- **Current state:** HTTP combat resolves server-side (`routes/combat.py`, `engine/combat.py`, `elemental.py`). **Real-time layer (`servers/game_server.py`) is a Flask-SocketIO/gevent WebSocket server** — implemented but **cannot run on shared hosting** and is a separate process from the API.
- **Dependencies:** `Flask-SocketIO`, `gevent`, JWT auth, `monster_spawns`, `engine/*`.
- **Risk:** **Critical for deployment** — the real-time architecture is fundamentally incompatible with the target host.
- **Recommendation:** Rebuild combat resolution in PHP (stateless HTTP); replace WebSocket sync with AJAX polling / SSE / cron-tick world model (Stage 6).

### 5. Items, Inventory & Loot — **WORKING\***
- **Purpose:** Item templates/instances, equip/unequip, stash tabs, generation, crafting, enchanting, loot filters.
- **Current state:** Broad implementation across `routes/{inventory,items,filter}.py` + `engine/{items,crafting,procedural,pricing}.py`. Loot-filter import/export present.
- **Dependencies:** `item_templates`, `items`, `inventory`, `equipment`, `stash_tabs`, `world_data/items`, `world_data/templates/items.json`.
- **Risk:** Medium.
- **Recommendation:** Keep; port engine logic faithfully (procedural item generation is the trickiest piece).

### 6. Skills & Passive Tree — **WORKING\***
- **Purpose:** Skill gems, passive tree allocation, jewels, keystones, ascendancy, respec, gem socketing.
- **Current state:** Rich implementation (`routes/skills.py`, 11 endpoints; `engine/skills.py`; `world_data/skills/*` incl. `passive_tree.json`, `jewels.json`, `keystone_nodes.json`). Path-of-Exile-style depth.
- **Dependencies:** `skill_gems`, `passive_tree_nodes`, `character_passive_allocations`, `character_skill_gems`.
- **Risk:** Medium-High (complex rules ⇒ high port-risk).
- **Recommendation:** Keep; port carefully with test vectors for allocation/respec math.

### 7. Quests & Story — **WORKING\***
- **Purpose:** Quest accept/turn-in/abandon/progress, main story chains, side quests, cutscenes, codex.
- **Current state:** Two overlapping route families (`/api/game/quests/*` and `/api/quests/*`) — **possible duplication** to consolidate. Content in `world_data/quests/*`, `world_data/story/*`.
- **Dependencies:** `quests`, `character_quests`, `story_progress`, `cutscenes`, `codex_entries`.
- **Risk:** Medium (duplicate quest APIs risk divergence).
- **Recommendation:** Consolidate to one quest API during rebuild.

### 8. World, Navigation & Death — **WORKING\***
- **Purpose:** Zone load, movement, interaction, chest auto-open, waypoints, death/respawn/spawn-points.
- **Current state:** Implemented (`routes/{world,navigation,death}.py`, `engine/{navigation,realm,respawn}.py`). Only **1 zone config** in `world_data/zones` — world *content* is thin.
- **Dependencies:** `zone_configs`, `respawn_trackers`, `character_waypoints`, `character_exploration`.
- **Risk:** Medium; content sparsity limits playability.
- **Recommendation:** Keep system; expand zone content (separate content effort).

### 9. Economy (Vendors / Exchange / Trade) — **WORKING\***
- **Purpose:** NPC buy/sell, auction-style exchange, direct player trade, transaction logging, dynamic pricing.
- **Current state:** Implemented (`routes/{vendors,trade}.py`, `engine/{economy,pricing,vendors}.py`); `transaction_logs` for audit.
- **Dependencies:** `vendors`, `exchange_listings`, `trades`, `transaction_logs`.
- **Risk:** Medium-High — economy/trade are prime exploit targets; need server-authoritative checks.
- **Recommendation:** Keep; harden atomicity (currency/item transfer must be transactional in PHP/MySQL).

### 10. Social (Guilds / Friends / Chat / Mail) — **PARTIALLY WORKING**
- **Purpose:** Guild create/join/missions, friends, chat channels/whisper, in-game mail.
- **Current state:** HTTP CRUD implemented. **Chat real-time depends on `servers/chat_server.py` (separate long-running port 5003)** — incompatible with target host; chat history via HTTP works.
- **Dependencies:** `guilds`, `guild_members`, `friends`, `chat_messages`, `mail`; chat_server.
- **Risk:** High (real-time chat won't deploy as-is).
- **Recommendation:** Keep guild/friends/mail; rebuild chat on polling/SSE.

### 11. Activities (Gathering / Fishing / Cooking / Pets / Minions / Housing) — **WORKING\***
- **Purpose:** Harvest/mine, fishing, cooking, pet management, minion summon/AI, player housing.
- **Current state:** All implemented as HTTP endpoints with matching engines and `world_data` (`gathering/*`, `minions/*`). Minion `ai-update` endpoint implies client-driven AI ticks.
- **Dependencies:** `gathering_nodes`, `proficiencies`, `fishing_spots`, `fish_catches`, `cooking_recipes`, `pets`, `housing`, `minions` model.
- **Risk:** Medium.
- **Recommendation:** Keep; straightforward HTTP port.

### 12. Rift / Endgame & Challenges — **WORKING\***
- **Purpose:** Rift run start/advance/abandon/status; daily challenges + claim.
- **Current state:** Implemented (`routes/{rift,challenge}.py`).
- **Dependencies:** `challenges`, `challenge_progress`, `engine/events`.
- **Risk:** Low-Medium.
- **Recommendation:** Keep; port.

### 13. Admin Panel API — **WORKING\*** ⚠️
- **Purpose:** 38 endpoints — user/ban/access-level, item CRUD, reports, realm control (zone start/stop, spawn rates), server settings, logs, sprite generation.
- **Current state:** Extensive. **Realm-control endpoints assume a running realm simulation/process** (start/stop zones) — depends on long-running server semantics that won't exist on shared hosting.
- **Dependencies:** §15, `admin_settings`, `admin_audit_log`, JWT admin auth (`admin_level`).
- **Risk:** **High** — powerful surface; access-control correctness is critical (see Stage 3).
- **Recommendation:** Keep features; re-map realm-control onto a cron-tick model; rigorously gate every endpoint.

### 14. Media Uploads — **WORKING\***
- **Purpose:** Image/avatar uploads, forum attachments, share tokens, my-uploads, delete.
- **Current state:** Implemented (`routes/media.py`, `media_uploads`, `media_share_tokens`).
- **Dependencies:** filesystem write, `werkzeug` upload handling.
- **Risk:** **High** — file upload is a classic RCE/XSS vector; needs type/size/path validation review.
- **Recommendation:** Keep; security-harden during PHP port (validate MIME, store outside webroot or sanitize).

### 15. Realm / World Simulation — **PARTIALLY WORKING** 🔴
- **Purpose:** Spawns, respawn timers, world events, announcements, ambient world state.
- **Current state:** `engine/{realm,respawn,events,announcements,monsters}.py` implement simulation logic, but it presumes a **persistent process / ticking loop** (admin "start/stop realm"). No such loop survives on shared hosting.
- **Dependencies:** `monster_spawns`, `respawn_trackers`, `zone_configs`.
- **Risk:** **Critical for deployment.**
- **Recommendation:** Rebuild as **on-demand + cron-tick** (compute spawn/respawn state lazily per request, advance timers via scheduled cron).

### 16. Client Compiler / Distribution — **UNKNOWN / likely ABANDONED**
- **Purpose:** `routes/compiler.py` builds and serves a downloadable client/installer; `admin/js/client_compiler.js` UI; `website/downloads/` ships `Play-Aethermoor.bat`.
- **Current state:** Ties to the **abandoned C# desktop client**. On a browser-first PHP host this is dead weight and a **security risk** (`/build`, `/build-installer`, `/download/<path>` = path traversal surface).
- **Dependencies:** build toolchain, filesystem.
- **Risk:** **High** (arbitrary build/download endpoints).
- **Recommendation:** **REMOVE** (or fully gate) — out of scope for the browser PHP target.

### 17. Dev / Cheat Endpoints — **WORKING (and dangerous)** ⚠️
- **Purpose:** `routes/dev.py` — `/grant-xp`, `/grant-gold`, `/create-item`, `/force-level-up`, `/spawn-monster`, `/teleport`, `/trigger-event`, `/test-login`.
- **Current state:** Functional cheat surface. `/test-login` is an auth-bypass risk.
- **Risk:** **Critical** if reachable in production.
- **Recommendation:** Gate behind a build flag / remove from production; never port `/test-login` to prod.

### 18. Setup / Install Tooling (PHP) — **PARTIALLY WORKING / INSECURE**
- **Purpose:** `setup/*.php` — install wizard, MySQL setup, schema fix, seed, **`promote_admin.php`**, **`phpmyadmin.php`**, diagnostics.
- **Current state:** Functional PHP/PDO scripts, **but unguarded** (see Stage 3): `promote_admin.php?username=X` grants admin to anyone with no auth; DB password hardcoded in every script.
- **Risk:** **Critical** — privilege escalation + credential exposure.
- **Recommendation:** **REBUILD** as a one-time, self-deleting/locked installer; never ship `promote_admin.php`/`phpmyadmin.php` to production.

---

## Frontend / Web systems

### 19. Browser Game Client — **WORKING\* (with placeholder art)**
- **Purpose:** Canvas game (renderer, physics, camera, input, particles, audio) + full UI for every backend system.
- **Current state:** 69 JS modules, cohesive engine + game-system modules mirroring the API. **Art is placeholder** — `engine/assets.js` draws colored rectangles when sprites are missing; real sprites depend on the Python sprite generator.
- **Dependencies:** backend API (`js/api.js`), `js/encryption.js` (client crypto), WebSocket for live sync.
- **Risk:** Medium — depends on WebSocket layer being replaced; needs API base-URL/auth rework for PHP.
- **Recommendation:** Keep; repoint `api.js` to PHP endpoints; replace WebSocket calls with polling; supply real sprites.

### 20. Website (Landing / Forum / Account / Support / Shop) — **PARTIALLY WORKING**
- **Purpose:** Marketing + forum + account self-service + support tickets + shop.
- **Current state:** Full set of HTML pages + JS. Forum/shop/support backends partly depend on backend routes (support tickets exist in `auth.py`); **forum backend not clearly present in Python routes** (no `forum.py`) — likely **PLACEHOLDER** UI.
- **Dependencies:** backend APIs, media uploads.
- **Risk:** Medium.
- **Recommendation:** Keep UI; implement forum/shop endpoints in PHP or descope.

### 21. Admin SPA — **WORKING\***
- **Purpose:** Admin UI for every admin API (dashboard, users, items, reports, logs, realm control, zone/sprite/skin editors, dev tools, client compiler).
- **Current state:** 25 JS files mapping to the admin API.
- **Dependencies:** §13.
- **Risk:** Medium (only as safe as the admin API auth).
- **Recommendation:** Keep; drop `client_compiler` module; repoint to PHP admin API.

### 22. Asset / Sprite Generation — **PARTIALLY WORKING**
- **Purpose:** Generate class/character sprites (`backend/generate_sprites.py` via Pillow; `frontend/js/engine/sprite_generator.js`).
- **Current state:** Python generator exists; **Pillow won't run on PHP shared hosting**. JS generator can produce sprites client-side.
- **Dependencies:** Pillow (Python) — incompatible; or GD/Imagick (PHP) — needs confirmation on Afrihost.
- **Risk:** Medium.
- **Recommendation:** Move asset generation client-side (JS) or to PHP-GD; pre-generate and store sprites as static files.

### 23. Game Content (`world_data/`) — **WORKING (data) but THIN**
- **Purpose:** JSON content for monsters, quests, skills, items, NPCs, dialogue, story, factions, vendors, etc.
- **Current state:** Structurally valid and reusable, but **sparse**: 11 monster files (richest), but only 1 items file, 3 quests, 4 NPCs, 1 zone. Enough to demo, not to ship a full game.
- **Dependencies:** consumed by engine + frontend.
- **Risk:** Low (technical) / High (player-facing depth).
- **Recommendation:** **KEEP verbatim**; schedule a separate content-authoring effort.

---

## Abandoned

### 24. C# MonoGame Stack (`Game/`) — **ABANDONED**
- **Purpose:** Parallel desktop client + microservices + multi-DB.
- **Current state:** Large, compiled, unrelated to the browser/PHP direction; inherently shared-host-incompatible.
- **Risk:** Low if left untouched; High if accidentally deployed.
- **Recommendation:** **REMOVE from deployment** (archive/keep out of webroot). Mine `Game/Data/lore` + `Game/Data/*` for reusable content before discarding.

---

## Classification roll-up

| Class | Systems |
|---|---|
| WORKING\* (implemented, unverified) | Character, Items/Inventory, Skills, Quests, World/Nav, Economy, Activities, Rift/Challenges, Admin API, Media, Dev cheats, Admin SPA, Game client (core), world_data |
| PARTIALLY WORKING | Auth/Sessions, Account, Combat+real-time, Social/Chat, Realm simulation, Setup tooling, Website, Asset generation |
| BROKEN | Password reset (`NotImplementedError`) |
| PLACEHOLDER | Two account-settings paths; placeholder sprite art; (likely) forum backend |
| UNKNOWN / likely abandoned | Client compiler/distribution |
| ABANDONED | C# `Game/` stack |

**Headline:** The project is **~feature-complete on a Python host but not deployment-viable on the target host, not security-safe, and not verified.** The work ahead is re-platforming + hardening + verification, not green-field building.
