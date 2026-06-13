# Aethermoor — Recovery Plan (Protocol Stage 5)

> **Status:** Planning only. No code modified.
> **Date:** 2026-06-13
> **Dispositions:** KEEP · REFACTOR · REBUILD · REMOVE
> **Goal:** A single, secure, maintainable **PHP/MySQL** game that runs on Afrihost shared hosting, preserving all existing content and the existing front-end where possible.

## Guiding principles

1. **Preserve content & front-end; re-platform logic.** The expensive, valuable assets — `world_data/` content, the 69-module JS game client, the admin SPA, the website — are largely KEEP/REFACTOR. The Python backend is the thing that must become PHP.
2. **Port behavior, not files.** "REBUILD" means re-express the *proven logic* of a Python module in PHP — using it as the executable spec — not invent new mechanics. The Python source stays as reference until parity is verified.
3. **Security first, then parity, then content.** Nothing deploys publicly until the credential/escalation issues (Stage 3) are closed.
4. **One stack, one API.** Consolidate duplicate API families; retire the C# stack and the Python servers.

## Disposition legend
- **KEEP** — use as-is (maybe minor config repoint).
- **REFACTOR** — keep the artifact, change/secure/repoint it.
- **REBUILD** — re-implement the behavior in PHP/MySQL (Python kept as reference spec).
- **REMOVE** — delete from the deployable project (may archive outside webroot).

---

## A. Content & Data

| Item | Disposition | Justification | Effort |
|---|---|---|---|
| `world_data/**` (all JSON) | **KEEP** | Stack-agnostic; PHP reads via `json_decode`. The game's content soul. Preserve verbatim. | XS |
| MySQL schema (from `backend/models/*`, ~58 tables) | **REBUILD** as MySQL DDL | The SQLAlchemy models are the schema spec; translate to a single migration. Standardize types/indexes. | M |
| SQLite remnants (`cleanup_wal.php`, SQLite paths in `database.py`/`check_db_path.py`) | **REMOVE** | Inconsistent with MySQL target; concurrency-poor. | XS |
| `Game/Data/**` (C# content, incl. `lore`) | **REFACTOR (mine, then archive)** | May hold reusable lore/items absent from `world_data`; extract useful bits, then exclude. | S |

## B. Backend — Python → PHP

> Every backend module below is **REBUILD** (re-express in PHP). Grouped by priority. The Python file is the behavioral spec.

| Subsystem (Python source) | Disposition | Notes / risk | Effort |
|---|---|---|---|
| `app.py` app-factory + blueprint autoload | REBUILD | PHP front controller + route table under `/api/*`. | M |
| `config.py` | REBUILD | PHP `config.php` reading from **env / file outside webroot**; **no committed secrets**. | S |
| `database.py`, models | REBUILD | PHP PDO data layer + the MySQL schema (A). Transactions for currency/item moves. | L |
| `routes/auth.py` + `servers/login_server.py` | REBUILD (consolidate) | PHP `/api/auth/*`; native sessions (DB-backed); **implement password reset + email**; keep bcrypt/JWT semantics. | L |
| `routes/account.py` | REBUILD | Finish the 2 placeholder paths; 2FA. | M |
| `routes/character.py` + `engine/classes,leveling` | REBUILD | CRUD + class/leveling math; server-side save validation. | L |
| `routes/combat.py` + `engine/{combat,elemental}` | REBUILD | Stateless HTTP combat resolution; the math is the spec. | L |
| `routes/{inventory,items,filter}.py` + `engine/{items,crafting,procedural,pricing}` | REBUILD | Procedural generation is the highest-risk port — build test vectors. | XL |
| `routes/skills.py` + `engine/skills` + skill `world_data` | REBUILD | Passive tree/jewel/ascendancy/respec math — high complexity, needs test vectors. | XL |
| `routes/{quests,story,codex,challenge}.py` + `engine/{quests,story,discovery}` | REBUILD (consolidate dup quest APIs) | Merge `/api/game/quests/*` and `/api/quests/*` into one. | L |
| `routes/{world,navigation,death}.py` + `engine/{realm,navigation,respawn}` | REBUILD + cron | Lazy world state on request; **cron tick** for spawns/respawns. | L |
| `routes/{vendors,trade}.py` + `engine/{economy,vendors,pricing}` | REBUILD | Transactional, server-authoritative trades/exchange. | L |
| `routes/{gathering,fishing,cooking,pet,minions,housing}.py` + engines | REBUILD | Straightforward HTTP ports. | L (sum) |
| `routes/{guild,friends,mail}.py` | REBUILD | Standard CRUD. | M |
| `routes/chat.py` + `servers/chat_server.py` | REBUILD (poll model) | DB-backed chat + `/api/chat/poll?since=`. | M |
| `routes/rift.py` + `engine/events` | REBUILD | Endgame loop. | M |
| `routes/admin.py` + admin engines | REBUILD | 38 endpoints; **gate every one**; realm-control → cron semantics. | XL |
| `routes/media.py` | REBUILD (harden) | Validate MIME/size; store outside webroot. | M |
| `servers/game_server.py` (WebSocket) | REBUILD as polling/SSE | Replace `/ws/game` with `/api/world/state?since=` deltas. | L |
| `engine/{announcements,crash_recovery,filter_engine,alchemy,monsters}` | REBUILD | Support logic; port with their consumers. | M |
| `generate_sprites.py` (Pillow) | REBUILD (client JS or PHP-GD) | Pre-render to static files. | M |
| `routes/dev.py` (cheats) | **REMOVE** from prod (REBUILD as gated dev-only) | `/test-login` etc. are security holes. Keep behind a hard-off flag for local dev only. | S |
| `routes/compiler.py` + `admin/js/client_compiler.js` | **REMOVE** | Desktop-client build/download; abandoned + insecure. | XS |
| Firefighting scripts (`fix_admin.py`, `debug_session.py`, `check_sessions*.py`, `migrate_sessions.py`, `verify_admin.py`, `list_*.py`, `app_minimal.py`, `test.py`) | **REMOVE** | One-off scratch; not part of the product. | XS |

## C. PHP layer (existing)

| Item | Disposition | Justification | Effort |
|---|---|---|---|
| `index.php` router | **REFACTOR** | Keep as front door; **add path-traversal guard**; route `/api/*` to the new PHP controller. | S |
| `.htaccess` (root/frontend/website) | **REFACTOR** | Repoint to PHP API; add security headers; deny `setup/` post-install. | S |
| `setup/install.php`, `init_db.php`, `setup_mysql.php`, `seed_zones.php`, `fix_db.php`, `check_db_schema.php` | **REBUILD** as one secured installer | Consolidate into a single, **auth-gated, one-time, self-locking** installer; no embedded secrets. | M |
| `setup/promote_admin.php` | **REMOVE** | Public privilege escalation. Replace with an admin-panel action. | XS |
| `setup/phpmyadmin.php` | **REMOVE** | Exposed DB tool. | XS |
| `setup/{diagnostic,test_db,clear_sessions,cleanup_wal,fix_admin}.php` | **REMOVE** (rebuild as gated admin tools if needed) | Scratch/insecure. | XS |

## D. Front-end / Web / Admin

| Item | Disposition | Justification | Effort |
|---|---|---|---|
| `frontend/**` game client | **KEEP + REFACTOR** | Reuse the whole engine + UI; repoint `js/api.js` to PHP; replace WebSocket calls with polling; supply real sprites. | M |
| `frontend/js/encryption.js` | **REFACTOR** | Must match the new PHP crypto/JWT scheme. | S |
| `admin/**` SPA | **KEEP + REFACTOR** | Reuse; drop `client_compiler` module; repoint to PHP admin API. | M |
| `website/**` (landing/account/support/shop) | **KEEP + REFACTOR** | Reuse pages; wire to PHP APIs. | M |
| `website/forum/**` | **REFACTOR or descope** | No Python forum backend found; either build a PHP forum API or mark forum "coming soon". | M |
| `website/downloads/**` (launcher, game-guide.pdf) | **REMOVE** | Tied to abandoned desktop client. | XS |

## E. Abandoned stack

| Item | Disposition | Justification | Effort |
|---|---|---|---|
| `Game/**` (C# MonoGame, microservices, multi-DB) | **REMOVE from deployment** (archive externally) | Incompatible with PHP shared hosting; superseded by browser client. Mine content first (A). | S |
| `Aethermoor.zip` | **REMOVE** | Stale snapshot artifact. | XS |

---

## Implementation order (dependency-driven)

1. **Security triage (do first, even before porting):** rotate leaked DB password; remove `promote_admin.php`/`phpmyadmin.php`/`compiler`/dev cheats/scratch scripts from the deployable tree; add `index.php` traversal guard. *(These are deletions/config — low risk, high payoff.)*
2. **Foundation:** PHP `config.php` (secret-free) → MySQL schema migration → PDO data layer → secured installer/seeder (loads `world_data` + schema).
3. **Auth & accounts:** sessions, login/register/JWT, **password reset + email**, 2FA, admin auth/`admin_level` gating.
4. **Core gameplay loop:** character → world/zone load → combat → inventory/items → skills. (Highest-value, highest-risk; needs test vectors.)
5. **Economy & social:** vendors/exchange/trade (transactional) → guild/friends/mail → chat (polling).
6. **Activities & endgame:** gathering/fishing/cooking/pets/minions/housing → quests/story/codex/challenges → rift.
7. **Real-time replacement:** world-state polling endpoint + cron tick (spawns/respawn/events/announcements).
8. **Admin parity:** all 38 admin endpoints (realm-control → cron) + media (hardened).
9. **Front-end repoint:** `api.js`/encryption to PHP; remove WebSocket usage; supply sprites.
10. **Verification & docs:** PHPUnit + manual playthrough; regenerate per-feature docs.

## Effort estimate (rough, single experienced dev)

| Band | Subsystems | Effort |
|---|---|---|
| Security triage + foundation | §1–2 | ~1–2 weeks |
| Auth/accounts | §3 | ~1 week |
| Core gameplay (char/world/combat/items/skills) | §4 | ~4–6 weeks (skills + procedural items dominate) |
| Economy/social/activities/endgame | §5–6 | ~3–4 weeks |
| Real-time replacement + admin parity + media | §7–8 | ~2–3 weeks |
| Front-end repoint + sprites | §9 | ~1–2 weeks |
| Verification + docs | §10 | ~1–2 weeks |
| **Total backend re-platform** | | **~13–20 weeks** |

> Content depth expansion (more zones/quests/items) is a **separate, ongoing** effort and is not in this estimate.
