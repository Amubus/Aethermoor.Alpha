# Aethermoor — Database Schema v1 (Phase 1)

> **Source of truth:** [`database/schema_v1.sql`](../database/schema_v1.sql)
> **Engine:** InnoDB · **Charset:** utf8mb4 · **Version row:** `schema_version = 1`
> **Scope:** the minimum schema for the playable loop. Content templates are
> **seeded from `world_data/`** by the installer (see `backend_php/src/Services/Seeder.php`).

## Entity overview

```
accounts ──< sessions
accounts ──< characters ──< inventory >── items >── item_templates
                       └──< equipment >── items
                       └──< character_skills >── skill_templates
zones ──(content)
monster_templates ──< monster_spawns
audit_logs, rate_limits, schema_version
```

## Tables

### accounts
Player/admin accounts. `password_hash` = PHP bcrypt. `admin_level`: 0 player / 1 mod / 2 admin / 3 superadmin. Unique `username`, `email`.

### sessions
DB-backed sessions for stateless auth + JWT revocation. `token_hash` = sha256 of the issued JWT (the raw token is never stored). `revoked`/`expires_at` gate validity. FK → accounts (CASCADE).

### characters
One row per character. Attributes (`strength/dexterity/intelligence/vitality`), vitals (`hp/max_hp/mana/max_mana`), world position (`zone_key/pos_x/pos_y`), `level/experience`, `gold`, `is_dead`. Unique `name`. FK → accounts (CASCADE). Indexed on `account_id`, `zone_key`.

### item_templates  *(seeded)*
Item definitions from `world_data/templates/items.json`. `equip_slot` NULL = not equippable. `base_stats` JSON (e.g. `{"damage":5,"armor":3,"strength":2}`). Keyed by `template_key`.

### items
Item **instances**. `owner_id` → characters (CASCADE), `template_key` → item_templates (RESTRICT). `rolled_stats` JSON for instance affixes.

### inventory / equipment
Placement of an item instance. `inventory(character_id, slot_index)` = backpack; `equipment(character_id, equip_slot)` = worn. Both `UNIQUE(item_id)` so an instance is in exactly one place. Equipping moves the row from inventory→equipment atomically.

### zones  *(seeded)*
From `world_data/zones/zone_definitions.json`. `level_min/max`, `width/height`, `is_active`, raw `data` JSON.

### monster_templates  *(seeded)*
From `world_data/templates/monsters.json`. `max_hp/damage/armor/resistances`, `xp_reward` (derived `level*12`), `gold_min/max`, `loot_table` JSON (`[{template_key,chance}]`).

### monster_spawns
**Live world state.** One row per spawned monster: `zone_key`, `monster_key` (FK→templates, CASCADE), position, `current_hp`, `is_alive`, `respawn_at`. Cron/lazy respawn revives rows whose `respawn_at` passed. Indexed on `(zone_key,is_alive)` and `respawn_at`.

### skill_templates / character_skills  *(skills seeded)*
`skill_templates` from `world_data/templates/skills.json` (minimal v1). `character_skills` links a character to learned skills + level.

### audit_logs
Security/admin action trail: `actor_id`, `action`, `target`, `detail` JSON, `ip`. Written on register/login/logout, character create/delete, admin actions, install.

### rate_limits
Fixed-window limiter store: `bucket` (UNIQUE, e.g. `ip|route`), `window_start`, `hits`.

### schema_version
Migration tracking. Row `(1, '…')` inserted by the schema; the installer/health endpoint read `MAX(version)`.

## Conventions & integrity
- All FKs use `ON DELETE CASCADE` except `items.template_key` (RESTRICT — can't delete a template that instances reference).
- Money/item moves run inside `Database::transaction()` (reentrant) to prevent duplication.
- JSON columns hold flexible content; relational columns hold queried/indexed fields.
- Idempotent: re-running the schema is safe (`CREATE TABLE IF NOT EXISTS`, upserts on version).

## Migrations
v1 is the baseline. Future changes add `database/schema_vN.sql` + bump `schema_version`. The installer applies the latest; an incremental migrator is Phase 2 work.
