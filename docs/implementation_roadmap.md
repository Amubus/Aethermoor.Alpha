# Aethermoor — Implementation Roadmap (Protocol Stage 7)

> **Status:** Planning only. No code modified.
> **Date:** 2026-06-13
> **Premise:** Re-platform the canonical Python/Flask backend to **PHP/MySQL** for Afrihost shared hosting, preserving content and the existing JS client. Five phases, each independently shippable/testable, each with a rollback.

## Conventions
- **Parity rule:** for every ported subsystem, the Python module is the behavioral spec; "done" means PHP output matches Python output on agreed test vectors.
- **No-secrets rule:** no credentials in committed code from Phase 1 onward.
- **Gate rule:** no dev/cheat/setup surface is publicly reachable in any shipped phase.
- **Rollback baseline:** the current Python app + existing files remain untouched in a separate path until each phase is verified; "rollback" = repoint `.htaccess`/DNS back to the previous state. Take a DB dump before every migration.

---

## Phase 0 — Security triage & safety net (prerequisite, ~3–5 days)

**Objectives:** Close the critical security holes and create a baseline before any porting. (Mostly deletions/config — lowest risk, highest payoff.)

- **Files affected:** delete from deployable tree → `setup/promote_admin.php`, `setup/phpmyadmin.php`, `setup/{diagnostic,test_db,fix_admin,clear_sessions,cleanup_wal}.php`, `routes/compiler.py`, `admin/js/client_compiler.js`, `routes/dev.py` (or hard-gate), `website/downloads/**`, backend scratch scripts, `Aethermoor.zip`; **rotate the leaked DB password** (DB-side) and remove it from `config.py` + all `setup/*.php`; add a path-traversal guard to `index.php`.
- **Database changes:** rotate DB user password; no schema change.
- **API changes:** remove/gate dev + compiler endpoints.
- **Testing:** confirm the deleted URLs 404; confirm `index.php` rejects `../` traversal; confirm app still boots with the new credential source.
- **Acceptance criteria:** no public privilege-escalation or DB-admin URL exists; no secret in the repo; old credential invalidated.
- **Rollback:** restore files from git; restore previous credential (not desired, but possible).
- **Establish git:** first real commit of the current state (so there is history), then a branch for the PHP port.

## Phase 1 — Foundation: PHP skeleton, MySQL schema, secured installer (~1.5–2 weeks)

**Objectives:** Stand up the PHP app shell, the database, and a safe installer/seeder — the platform everything else builds on.

- **Files affected:** new `app/Core/*` (Router, Request/Response, DB(PDO), Auth/JWT, Session, Json), `config/config.php` (env-based, secret-free), `public_html/index.php` front controller, `migrations/*.sql`, `install/` (one-time, auth-gated, self-locking), `cron/tick.php` (stub).
- **Database changes:** create the **~58-table MySQL schema** (DDL translated from `backend/models/*`, Stage 1 §4) on InnoDB/utf8mb4 with indexes + FKs; add `sessions`, `presence`, `world_events`. Seed template tables from `world_data/*`.
- **API changes:** `GET /api/health`; `/api/setup/*` behind the installer gate only.
- **Testing:** PHPUnit for Router/DB/JWT; run migrations on a clean DB; verify seed row counts match `world_data` JSON; verify installer self-locks.
- **Acceptance criteria:** clean install produces a fully-seeded DB; `/api/health` returns ok; no secrets committed; installer cannot run twice.
- **Rollback:** drop the new DB schema; remove PHP app dir; DNS/`.htaccess` still point at the old app.

## Phase 2 — Auth, accounts & admin gating (~1.5 weeks)

**Objectives:** Secure identity layer + admin access control. Make the site usable/loggable-in on PHP.

- **Files affected:** `app/Controllers/{Auth,Account,Admin}Controller`, `app/Middleware/{Auth,Admin,RateLimit}`, `app/Services/AuthService`, email transport (`MailService`), admin-side promotion action.
- **Database changes:** use `users`, `sessions`; add `rate_limits` (optional); ensure `admin_level` column present.
- **API changes:** `/api/auth/*` (register, login, logout, verify, **forgot/reset-password — now implemented**, session list/revoke), `/api/account/*` (settings, email/password change, 2FA), `/api/admin/login|verify`. Admin promotion via gated `/api/admin/users/<id>/access-level`.
- **Testing:** PHPUnit for hashing/JWT/2FA; integration tests for register→login→reset→login; verify every `/api/admin/*` rejects non-admins; verify email send (or queued).
- **Acceptance criteria:** full account lifecycle works incl. password reset; admin endpoints unreachable without `admin_level`; all admin mutations audit-logged.
- **Rollback:** disable `/api/auth` route group; revert to previous auth.

## Phase 3 — Core gameplay loop (~4–6 weeks, largest phase)

**Objectives:** The playable core: characters, world/zones, combat, inventory/items, skills. This is the highest-risk port (procedural items + passive-tree math).

- **Files affected:** `Controllers/{Character,World,Combat,Inventory,Items,Skills,Death,Navigation}`, `Services/{Classes,Leveling,Combat,Elemental,Items,Crafting,Procedural,Pricing,Skills,Realm,Navigation,Respawn}`, `Repositories/*`, client `js/api.js` (repoint), `js/encryption.js`.
- **Database changes:** `characters`, `inventory`, `equipment`, `stash_tabs`, `items`, `item_templates`, `skill_*`, `character_*`, `zone_configs`, `monster_*`, `respawn_trackers`, `character_waypoints`.
- **API changes:** `/api/character/*`, `/api/world/*` (+ `GET /api/world/state?since=` polling), `/api/combat/*`, `/api/inventory/*` & `/api/items/*` (consolidated), `/api/game/skills/*`, `/api/game/death|respawn|waypoints`.
- **Testing:** **parity test vectors** comparing PHP vs Python for combat damage, loot/item generation, leveling curves, passive-tree allocation/respec; integration playthrough: create character → enter zone → kill monster → loot → equip → allocate skill.
- **Acceptance criteria:** a character can be created, enter a zone, fight, loot, equip, and spend skill points end-to-end in the browser client against the PHP API, with math matching the Python reference.
- **Rollback:** feature-flag the gameplay route groups off; client falls back to a "maintenance" state.

## Phase 4 — Economy, social, activities, endgame + real-time replacement (~3–4 weeks)

**Objectives:** Round out the multiplayer/world systems and replace WebSockets with polling + cron.

- **Files affected:** `Controllers/{Vendors,Trade,Guild,Friends,Mail,Chat,Gathering,Fishing,Cooking,Pet,Minions,Housing,Quests,Story,Codex,Challenge,Rift}`, `Services/{Economy,Vendors,Quests,Story,Discovery,Events,Announcements}`, `cron/tick.php` (full), client polling code.
- **Database changes:** `vendors`, `exchange_listings`, `trades`, `transaction_logs`, `guilds`, `guild_members`, `friends`, `mail`, `chat_messages`, `gathering_nodes`, `proficiencies`, `fishing_spots`, `cooking_recipes`, `pets`, `housing`, `quests`, `character_quests`, `story_progress`, `cutscenes`, `codex_entries`, `challenges`, `challenge_progress`, `world_events`, `presence`.
- **API changes:** `/api/vendors/*`, `/api/exchange/*`, `/api/trade/*` (transactional), `/api/guild/*`, `/api/friends/*`, `/api/mail/*`, `/api/chat/* + /poll`, activity endpoints, `/api/quests/*` (consolidated), `/api/story/*`, `/api/rift/*`. `cron/tick.php` advances spawns/respawn/events.
- **Testing:** concurrency/exploit tests for trade & exchange (no item/gold duplication under parallel requests); verify chat poll delivers messages; verify cron tick respawns monsters; verify quest accept→progress→turn-in.
- **Acceptance criteria:** two players can trade safely, chat via polling, complete quests; world respawns via cron; no duplication exploits under load test.
- **Rollback:** disable affected route groups + cron entry; core loop (Phase 3) stays live.

## Phase 5 — Admin parity, media, asset generation, hardening, docs, launch (~2–3 weeks)

**Objectives:** Full admin parity, secure media/assets, production hardening, complete documentation, go-live.

- **Files affected:** `Controllers/{Admin (all 38),Media}`, admin SPA repoint (drop client_compiler), `Services/SpriteGenerator` (PHP-GD) or client-side generation, `.htaccess` security headers, `storage/` layout, docs regeneration.
- **Database changes:** `admin_settings`, `admin_audit_log`, `media_uploads`, `media_share_tokens`; realm-control flags in `admin_settings`/`zone_configs`.
- **API changes:** complete `/api/admin/*` (realm-control → flag toggles honored by cron), `/api/media/*` (hardened: MIME/size validation, storage outside webroot), `/api/admin/sprites/*`.
- **Testing:** every admin endpoint authz test; media upload abuse tests (oversize, wrong MIME, traversal); sprite generation produces static files without overwriting existing; full regression playthrough; security re-scan against Stage 3 backlog.
- **Acceptance criteria:** admin panel reaches parity; media is safe; sprites render; all Stage 3 critical/high items closed; per-feature docs (tech spec, user, admin, DB, API, testing, changelog) exist for each shipped subsystem.
- **Rollback:** disable admin/media route groups; game remains playable without admin UI.

---

## Cross-phase testing requirements

- **PHPUnit** unit + integration suites grow each phase; CI runs them on every commit.
- **Parity harness** (Phase 3+): JSON fixtures of Python inputs→outputs, asserted against PHP.
- **Security regression**: re-run the Stage 3 backlog checklist before each release.
- **Load/exploit**: economy & auth endpoints tested under parallel requests.
- **Manual playthrough**: scripted end-to-end smoke test each phase.

## Milestone summary

| Phase | Theme | Effort | Shippable result |
|---|---|---|---|
| 0 | Security triage + git baseline | 3–5 d | Safe-to-touch repo, no public exploits |
| 1 | PHP foundation + MySQL + installer | 1.5–2 wk | Installable empty platform |
| 2 | Auth/accounts/admin gating | 1.5 wk | Login + secure admin access |
| 3 | Core gameplay loop | 4–6 wk | Playable single-player core |
| 4 | Economy/social/activities + real-time | 3–4 wk | Multiplayer world via polling/cron |
| 5 | Admin/media/assets/hardening/docs | 2–3 wk | Production launch |
| **Total** | | **~13–20 wk** | Full PHP/MySQL game on Afrihost |
