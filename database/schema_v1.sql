-- ============================================================================
--  Aethermoor — MySQL Schema v1 (Phase 1 Foundation)
-- ----------------------------------------------------------------------------
--  Target: MySQL/MariaDB on shared hosting. Engine: InnoDB. Charset: utf8mb4.
--  Scope: the minimum schema for the playable loop —
--    register / login / create character / enter world / move / fight /
--    kill monster / loot / equip / gain XP / level up / persist.
--  Content (templates) is SEEDED from world_data/ JSON by the installer.
--  Idempotent: safe to run repeatedly (CREATE TABLE IF NOT EXISTS).
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------------
--  Version tracking
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS schema_version (
    version      INT           NOT NULL PRIMARY KEY,
    description  VARCHAR(255)  NOT NULL,
    applied_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Accounts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS accounts (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username        VARCHAR(32)     NOT NULL,
    email           VARCHAR(190)    NOT NULL,
    password_hash   VARCHAR(255)    NOT NULL,          -- PHP password_hash() (bcrypt)
    is_admin        TINYINT(1)      NOT NULL DEFAULT 0,
    admin_level     TINYINT         NOT NULL DEFAULT 0, -- 0 player /1 mod /2 admin /3 superadmin
    is_active       TINYINT(1)      NOT NULL DEFAULT 1,
    email_verified  TINYINT(1)      NOT NULL DEFAULT 0,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login      DATETIME        NULL,
    UNIQUE KEY uq_accounts_username (username),
    UNIQUE KEY uq_accounts_email (email),
    KEY idx_accounts_admin (admin_level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Sessions (DB-backed; enables stateless shared-host auth + JWT revocation)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    account_id   BIGINT UNSIGNED NOT NULL,
    token_hash   CHAR(64)        NOT NULL,             -- sha256 of the issued token
    issued_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at   DATETIME        NOT NULL,
    last_seen    DATETIME        NULL,
    ip           VARCHAR(45)     NULL,
    user_agent   VARCHAR(255)    NULL,
    revoked      TINYINT(1)      NOT NULL DEFAULT 0,
    UNIQUE KEY uq_sessions_token (token_hash),
    KEY idx_sessions_account (account_id),
    KEY idx_sessions_expires (expires_at),
    CONSTRAINT fk_sessions_account FOREIGN KEY (account_id)
        REFERENCES accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Characters
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS characters (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    account_id      BIGINT UNSIGNED NOT NULL,
    name            VARCHAR(24)     NOT NULL,
    class_key       VARCHAR(32)     NOT NULL,          -- references world_data class id
    level           INT             NOT NULL DEFAULT 1,
    experience      BIGINT UNSIGNED NOT NULL DEFAULT 0,
    -- core attributes
    strength        INT             NOT NULL DEFAULT 10,
    dexterity       INT             NOT NULL DEFAULT 10,
    intelligence    INT             NOT NULL DEFAULT 10,
    vitality        INT             NOT NULL DEFAULT 10,
    -- vitals
    hp              INT             NOT NULL DEFAULT 50,
    max_hp          INT             NOT NULL DEFAULT 50,
    mana            INT             NOT NULL DEFAULT 20,
    max_mana        INT             NOT NULL DEFAULT 20,
    -- world position
    zone_key        VARCHAR(48)     NOT NULL DEFAULT 'whispering_woods',
    pos_x           INT             NOT NULL DEFAULT 0,
    pos_y           INT             NOT NULL DEFAULT 0,
    gold            BIGINT UNSIGNED NOT NULL DEFAULT 0,
    is_dead         TINYINT(1)      NOT NULL DEFAULT 0,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_played     DATETIME        NULL,
    UNIQUE KEY uq_characters_name (name),
    KEY idx_characters_account (account_id),
    KEY idx_characters_zone (zone_key),
    CONSTRAINT fk_characters_account FOREIGN KEY (account_id)
        REFERENCES accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Item templates (seeded from world_data/templates/items.json)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS item_templates (
    template_key   VARCHAR(64)     NOT NULL PRIMARY KEY,
    name           VARCHAR(128)    NOT NULL,
    item_type      VARCHAR(32)     NOT NULL DEFAULT 'misc',   -- weapon/armor/consumable/misc
    equip_slot     VARCHAR(24)     NULL,                       -- main_hand/chest/... NULL = not equippable
    level_req      INT             NOT NULL DEFAULT 1,
    rarity         VARCHAR(16)     NOT NULL DEFAULT 'common',
    base_stats     JSON            NULL,                       -- {"damage":5,"armor":0,"strength":2,...}
    vendor_value   INT             NOT NULL DEFAULT 0,
    stackable      TINYINT(1)      NOT NULL DEFAULT 0,
    max_stack      INT             NOT NULL DEFAULT 1,
    KEY idx_item_templates_slot (equip_slot),
    KEY idx_item_templates_type (item_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Item instances
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS items (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    template_key  VARCHAR(64)     NOT NULL,
    owner_id      BIGINT UNSIGNED NULL,                 -- character id (NULL = unowned/world drop)
    quantity      INT             NOT NULL DEFAULT 1,
    rolled_stats  JSON            NULL,                  -- instance affixes on top of base_stats
    rarity        VARCHAR(16)     NOT NULL DEFAULT 'common',
    created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_items_owner (owner_id),
    KEY idx_items_template (template_key),
    CONSTRAINT fk_items_template FOREIGN KEY (template_key)
        REFERENCES item_templates (template_key) ON DELETE RESTRICT,
    CONSTRAINT fk_items_owner FOREIGN KEY (owner_id)
        REFERENCES characters (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Inventory (backpack placement) — item in a numbered slot
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory (
    character_id  BIGINT UNSIGNED NOT NULL,
    slot_index    INT             NOT NULL,             -- 0..(bag size-1)
    item_id       BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (character_id, slot_index),
    UNIQUE KEY uq_inventory_item (item_id),
    CONSTRAINT fk_inventory_char FOREIGN KEY (character_id)
        REFERENCES characters (id) ON DELETE CASCADE,
    CONSTRAINT fk_inventory_item FOREIGN KEY (item_id)
        REFERENCES items (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Equipment (equipped placement) — item in an equip slot
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS equipment (
    character_id  BIGINT UNSIGNED NOT NULL,
    equip_slot    VARCHAR(24)     NOT NULL,             -- main_hand/off_hand/head/chest/...
    item_id       BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (character_id, equip_slot),
    UNIQUE KEY uq_equipment_item (item_id),
    CONSTRAINT fk_equipment_char FOREIGN KEY (character_id)
        REFERENCES characters (id) ON DELETE CASCADE,
    CONSTRAINT fk_equipment_item FOREIGN KEY (item_id)
        REFERENCES items (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Zones (seeded from world_data/zones + respawn/zone_configs)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS zones (
    zone_key     VARCHAR(48)     NOT NULL PRIMARY KEY,
    name         VARCHAR(128)    NOT NULL,
    region       VARCHAR(64)     NULL,
    level_min    INT             NOT NULL DEFAULT 1,
    level_max    INT             NOT NULL DEFAULT 10,
    width        INT             NOT NULL DEFAULT 1000,
    height       INT             NOT NULL DEFAULT 1000,
    is_active    TINYINT(1)      NOT NULL DEFAULT 1,
    data         JSON            NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Monster templates (seeded from world_data/templates/monsters + monsters/*)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS monster_templates (
    monster_key   VARCHAR(64)     NOT NULL PRIMARY KEY,
    name          VARCHAR(128)    NOT NULL,
    level         INT             NOT NULL DEFAULT 1,
    max_hp        INT             NOT NULL DEFAULT 30,
    damage        INT             NOT NULL DEFAULT 5,
    armor         INT             NOT NULL DEFAULT 0,
    resistances   JSON            NULL,                 -- {"fire":0,"cold":0,...}
    xp_reward     INT             NOT NULL DEFAULT 10,
    gold_min      INT             NOT NULL DEFAULT 0,
    gold_max      INT             NOT NULL DEFAULT 5,
    loot_table    JSON            NULL,                 -- [{"template_key":"..","chance":0.2}]
    data          JSON            NULL,
    KEY idx_monster_templates_level (level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Monster spawns (live world state; advanced by cron + lazy respawn)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS monster_spawns (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    zone_key      VARCHAR(48)     NOT NULL,
    monster_key   VARCHAR(64)     NOT NULL,
    spawn_group   VARCHAR(64)     NULL,
    pos_x         INT             NOT NULL DEFAULT 0,
    pos_y         INT             NOT NULL DEFAULT 0,
    current_hp    INT             NOT NULL DEFAULT 30,
    is_alive      TINYINT(1)      NOT NULL DEFAULT 1,
    killed_at     DATETIME        NULL,
    respawn_at    DATETIME        NULL,
    KEY idx_spawns_zone (zone_key),
    KEY idx_spawns_alive (zone_key, is_alive),
    KEY idx_spawns_respawn (respawn_at),
    CONSTRAINT fk_spawns_template FOREIGN KEY (monster_key)
        REFERENCES monster_templates (monster_key) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Skills (minimal v1; seeded from world_data/templates/skills.json)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS skill_templates (
    skill_key    VARCHAR(64)     NOT NULL PRIMARY KEY,
    name         VARCHAR(128)    NOT NULL,
    skill_type   VARCHAR(32)     NOT NULL DEFAULT 'active',
    class_key    VARCHAR(32)     NULL,
    data         JSON            NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_skills (
    character_id  BIGINT UNSIGNED NOT NULL,
    skill_key     VARCHAR(64)     NOT NULL,
    level         INT             NOT NULL DEFAULT 1,
    PRIMARY KEY (character_id, skill_key),
    CONSTRAINT fk_charskills_char FOREIGN KEY (character_id)
        REFERENCES characters (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Audit log (admin + security actions)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    actor_id       BIGINT UNSIGNED NULL,                -- account id (NULL = system)
    action         VARCHAR(64)     NOT NULL,
    target         VARCHAR(128)    NULL,
    detail         JSON            NULL,
    ip             VARCHAR(45)     NULL,
    created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_audit_actor (actor_id),
    KEY idx_audit_action (action),
    KEY idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Rate limiting (per identity+route window)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rate_limits (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    bucket        VARCHAR(190)    NOT NULL,             -- e.g. "ip:1.2.3.4|/api/auth/login"
    window_start  DATETIME        NOT NULL,
    hits          INT             NOT NULL DEFAULT 0,
    UNIQUE KEY uq_rate_bucket (bucket)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Mark schema version
-- ---------------------------------------------------------------------------
INSERT INTO schema_version (version, description)
VALUES (1, 'Phase 1 foundation: accounts, sessions, characters, items, inventory, equipment, zones, monsters, skills, audit, rate_limits')
ON DUPLICATE KEY UPDATE description = VALUES(description), applied_at = CURRENT_TIMESTAMP;
