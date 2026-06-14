# Aethermoor — Change Log

All notable changes to the project. Newest first.

## [Phase 1.5 — Verification, Deployment & Stabilization] — 2026-06-14
Tag: `phase-1.5-complete`

### Verified by actually running the stack (PHP 8.3 + MariaDB 12.3)
- Installed PHP 8.3 + MariaDB locally and executed the full system end-to-end.
- **Playable loop VERIFIED**: register→login→create→world→kill 10→loot→equip→
  level→logout→reconnect→persist, across 5 playthroughs (57/57, 38/38) + frontend
  client 10/10. Project moved from *Implemented* to *Verified Working*.

### Bugs found by execution & fixed
- Seeder: monsters JSON is nested theme→list (seeded 0 monsters) → flattened;
  loot drop chances were percent vs 0–1 → normalized.
- `cron/tick.php`: `*/5` in docblock closed the PHP comment → parse error.
- (Phase 1 review) reentrant transactions; installer SQL comment-splitter.

### Added
- `tools/environment_check.php`; `tests/integration/loop_test.php` (HTTP+DB);
  `tests/integration/frontend_client_test.js` (real client under Node).
- **Bug Tracking Foundation**: `bug_reports` (migration v2) + Bug controller/repo +
  API (submit/mine/admin list/update) with audit trail; installer migration support.
- **Frontend REST client** `frontend/js/api_client.js` (JWT + polling, no WebSockets)
  + `frontend/play.html` playable verification page.
- 12 verification docs: environment_validation, installer_verification,
  database_integration_testing, api_validation_report, frontend_integration_report,
  playable_loop_validation, security_validation, performance_baseline,
  afrihost_deployment_guide, bug_tracking_foundation, content_preservation_report,
  phase2_readiness_report.

### Verified
- Security probes (401/403/SQLi→401/XSS→422/JWT→401/ratelimit→429/installer-lock):
  no open Critical/High. Performance baseline 11–18 ms/endpoint. Content preserved
  (4,406 entities, unchanged). **Verdict: READY FOR PHASE 2** (operator: rotate DB
  password + set CORS before public deploy).

## [Phase 1 — Playable Foundation] — 2026-06-13
Tag: `phase-1-foundation-complete`

### Added — PHP backend foundation (`backend_php/`)
- **Core** (`src/Core/`): Bootstrap (PSR-4 autoloader + config + error handling),
  Database (PDO, reentrant transactions), Request/Response (JSON envelope + CORS +
  security headers), Router (param routes + middleware), Auth (JWT HS256 + DB
  sessions), Validator, RateLimiter (DB fixed-window), Logger.
- **Middleware**: AuthMiddleware (Bearer), AdminMiddleware (`admin_level` gate).
- **Controllers**: Health, Auth, Character, World, Combat, Inventory, Admin.
- **Services**: ContentService (world_data loader), CharacterService (stats/leveling),
  CombatService (data-driven, seedable), LootService, Seeder (world_data → DB).
- **Repositories**: Account, Character, Item, World, Audit.
- **API v1** under `/api` with uniform `{ok,data|error}` envelope.
- `routes.php`, `public/index.php` front controller, `public/.htaccess`.
- `config/config.example.php` (env-driven template).

### Added — database
- `database/schema_v1.sql`: 12 InnoDB/utf8mb4 tables (accounts, sessions,
  characters, item_templates, items, inventory, equipment, zones,
  monster_templates, monster_spawns, skill_templates, character_skills,
  audit_logs, rate_limits, schema_version) with FKs + indexes; idempotent.

### Added — installer & ops
- `setup/install.php`: secure, token-gated, self-locking installer (env check,
  schema apply, content seed, admin creation, JWT generation, `install.lock`).
- `cron/tick.php`: world tick (monster respawn) replacing the always-on realm loop.

### Added — tests & docs
- `tests/`: zero-dependency runner + 23 unit/validation cases; integration spec.
- Docs: `database_schema_v1`, `api_v1`, `world_foundation`, `combat_foundation`,
  `admin_foundation`, `testing_report_phase1`, `ai_content_pipeline`,
  `ai_asset_pipeline`, `developer_guide`, this CHANGELOG.

### Fixed (during review, no PHP runtime in build env)
- Reentrant DB transactions (nested BEGIN would have failed equip/kill flows).
- Installer SQL splitter no longer drops comment-preceded `CREATE TABLE` statements.

### Notes
- Code is hand-reviewed but **not executed** here (no PHP CLI). Run
  `php tests/run.php` + the DB integration loop on a PHP 8.1+ host. See
  `docs/phase1_completion_report.md`.

## [Phase 0.5 — Security & Content Preservation] — 2026-06-13
Tag: `phase-0.5-complete`
- Quarantined 14 unauthenticated PHP setup scripts; disabled dev/compiler
  endpoints in production (`backend/app.py`).
- Added `docs/security_remediation.md`, `docs/credential_rotation_guide.md`.
- Exported all content to `migration/content_export/` (70 files) + `EXPORT_MANIFEST.md`;
  `tools/content_audit.py`; `docs/content_inventory.md` (~4,400 entities).
- `docs/replatform_feasibility.md` (KEEP/PORT/REBUILD/REMOVE). `.gitattributes`.

## [Initial] — 2026-06-13
Tag: (root commit)
- Imported existing project + Stage 1–8 audit docs.
- Removed hardcoded DB credentials from source; externalized to gitignored env;
  purged the secret from git history; added `.gitignore`.
