# Aethermoor — Change Log

All notable changes to the project. Newest first.

## [Phase 2 — Core Gameplay Systems] — 2026-06-14
Tag: `phase-2-complete`

### Added — 9 core systems

**1. Entity System** (`EntityService`)
- Unified entity snapshot API: players, monsters, NPCs, projectiles, ground loot, interactive objects.
- Consumed by `POST /api/world/zone/load` and `GET /api/instance/{id}` (polling replaces WebSockets).

**2. Skill Execution Engine** (`SkillService`, `SkillRepository`, `SkillController`)
- Fully data-driven: mana cost, cooldown, damage_effectiveness, element, AoE, heal, buff, debuff, summon,
  projectile — all from `skill_templates.data` JSON. Zero hardcoded skills.
- Cooldowns in `character_skill_cooldowns`; hotbar (0-9) in `character_hotbar`; buffs in `character_buffs`.
- 6 new API endpoints; admin skill editor (`GET/PUT /api/admin/skills`).

**3. Monster AI** (`MonsterAIService`)
- State machine: idle → aggro → chase → attack → retreat → reset → idle.
- Boss states: boss_phase1 → boss_phase2 → boss_enrage.
- Threat system (per-character threat table); leashing (500px from home).
- Lazy evaluation on each zone-load poll; state persisted in `monster_ai_state`.

**4. Loot Engine** (`LootEngine`)
- Full rarity rolling: Normal/Magic/Rare/Epic/Legendary/Unique (weighted table, magic-find scaling).
- Affix rolling: prefixes + suffixes from `world_data/items/item_system_expanded.json`
  + `game_data_mined/Items/item_modifiers.json`; weighted picks; synthetic fallback.
- Smart loot: item level = character level ± 3, clamped to drop table bounds.
- Affixes stored in `items.rolled_stats` JSON.

**5. Itemization Framework**
- `items.rarity` + `items.rolled_stats` columns carry the full affix stack.
- Rarity tiers: Normal/Magic/Rare/Epic/Legendary/Set/Unique. Set = Phase 3.
- `CharacterService::combatStats()` merges `base_stats + rolled_stats` for combat.

**6. Party System** (`PartyService`, `PartyRepository`, `PartyController`)
- Max 4, `parties` + `party_members` + `party_chat` tables.
- Create/invite/leave/kick/promote/disband; loot rules (free_for_all/round_robin/need_greed/leader_assign).
- `PartyService::shareXP()` computes equal XP split among zone-members.
- 10 new API endpoints; admin party manager.

**7. Instance System** (`InstanceService`, `InstanceRepository`, `InstanceController`)
- Private dungeon copy per party: `instances` + `instance_spawns` + `instance_ai_state`.
- Boss spawn: 3× HP; 1.5× damage; 5× XP/gold; guaranteed rare+ drop; `boss_killed` flag.
- Instance zones: `crystal_caverns`, `haunted_manor`, `sunken_temple`, `the_void_rift`.
- Lifetime: dungeon 2h, boss 30m, party 1h. `cron/tick.php` cleans expired instances.
- 4 new API endpoints; admin instance manager.

**8. Client Distribution Architecture** (documentation)
- `docs/client_architecture.md` — browser client (working) + Electron client (Phase 3 spec).
- `docs/launcher_architecture.md` — launcher UI, IPC channels, server list, preferences.
- `docs/patching_architecture.md` — version endpoint, patch ZIP format, rollback.
- `docs/asset_distribution.md` — asset types, local cache, CDN strategy for Afrihost.

**9. Admin Expansion** (11 new endpoints)
- Skill manager (list, detail, update data JSON).
- Party manager (list active, admin disband).
- Instance manager (list active, force-expire, bulk cleanup).
- Loot manager (view monster drop table).
- Entity manager (admin zone snapshot).
- Version manager (schema history + PHP version).

### Schema — v3 migration (10 new tables)
`character_skill_cooldowns`, `character_hotbar`, `character_buffs`,
`parties`, `party_members`, `party_chat`,
`instances`, `instance_spawns`, `monster_ai_state`, `instance_ai_state`, `ground_items`.
Schema version bumped to **3**.

### Verified
- 32/32 Phase 2 smoke tests (all 9 systems).
- 57/57 Phase 1 integration loop tests (no regressions).
- 23/23 unit tests.
- PHP lint: 17 new files, 0 errors.
- Performance: skill use ~14ms, party create ~12ms, instance enter ~28ms.
- Acceptance test PASS: Login→Create→World→Fight→Skill→Loot→Equip→Party→Instance→Boss→Reward→Persist.

### Fixed
- `InstanceService::ensureBoss()` — was inserting named boss key (`cave_troll_king`)
  that didn't exist in `monster_templates`; now verifies existence and falls back to
  the highest-level template.
- `LootEngine::createAndGrant()` — fixed wrong parameter order in `createInstance()` call.
- `ContentService::load()` — added `monsterTemplate()` helper; fixed `.json` extension in
  `LootEngine` content paths.

---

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
