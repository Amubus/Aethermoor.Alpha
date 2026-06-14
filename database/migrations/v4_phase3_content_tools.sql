-- =============================================================================
-- Aethermoor v4 Phase 3 — Content Tooling & World Administration
-- Additive + idempotent. All tables use IF NOT EXISTS.
-- =============================================================================

-- ─── Content Versioning (System 7) ───────────────────────────────────────────

CREATE TABLE IF NOT EXISTS content_versions (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    content_type    VARCHAR(32)     NOT NULL,
    content_key     VARCHAR(64)     NOT NULL,
    version_number  INT UNSIGNED    NOT NULL DEFAULT 1,
    status          VARCHAR(16)     NOT NULL DEFAULT 'draft',
    data_json       LONGTEXT        NOT NULL,
    notes           TEXT            NULL,
    created_by      BIGINT UNSIGNED NULL,
    reviewed_by     BIGINT UNSIGNED NULL,
    approved_by     BIGINT UNSIGNED NULL,
    published_at    DATETIME        NULL,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_content_version (content_type, content_key, version_number),
    KEY idx_type_key   (content_type, content_key),
    KEY idx_status     (status),
    KEY idx_type_status(content_type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── System 1 — World Builder ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS regions (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    region_key  VARCHAR(48)     NOT NULL UNIQUE,
    name        VARCHAR(64)     NOT NULL,
    description TEXT            NULL,
    level_min   INT UNSIGNED    NOT NULL DEFAULT 1,
    level_max   INT UNSIGNED    NOT NULL DEFAULT 10,
    status      VARCHAR(16)     NOT NULL DEFAULT 'published',
    data_json   JSON            NULL,
    created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE zones ADD COLUMN IF NOT EXISTS region_key     VARCHAR(48) NULL AFTER zone_key;
ALTER TABLE zones ADD COLUMN IF NOT EXISTS status         VARCHAR(16) NOT NULL DEFAULT 'published' AFTER description;
ALTER TABLE zones ADD COLUMN IF NOT EXISTS weather_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER status;

CREATE TABLE IF NOT EXISTS weather_templates (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    weather_key VARCHAR(48)     NOT NULL UNIQUE,
    name        VARCHAR(64)     NOT NULL,
    description TEXT            NULL,
    effects_json JSON           NULL,
    visual_key  VARCHAR(48)     NULL,
    status      VARCHAR(16)     NOT NULL DEFAULT 'published',
    created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zone_weather (
    zone_key    VARCHAR(48)     NOT NULL,
    weather_key VARCHAR(48)     NOT NULL,
    started_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ends_at     DATETIME        NULL,
    PRIMARY KEY (zone_key),
    KEY idx_ends_at (ends_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS world_events (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    event_key   VARCHAR(48)     NOT NULL UNIQUE,
    name        VARCHAR(64)     NOT NULL,
    description TEXT            NULL,
    zone_key    VARCHAR(48)     NULL,
    event_type  VARCHAR(24)     NOT NULL DEFAULT 'timed',
    starts_at   DATETIME        NULL,
    ends_at     DATETIME        NULL,
    status      VARCHAR(16)     NOT NULL DEFAULT 'draft',
    data_json   JSON            NULL,
    created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_zone_key (zone_key),
    KEY idx_status   (status),
    KEY idx_ends_at  (ends_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS spawn_rules (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    rule_key        VARCHAR(64)     NOT NULL UNIQUE,
    zone_key        VARCHAR(48)     NOT NULL,
    monster_key     VARCHAR(64)     NOT NULL,
    min_count       INT UNSIGNED    NOT NULL DEFAULT 1,
    max_count       INT UNSIGNED    NOT NULL DEFAULT 3,
    respawn_seconds INT UNSIGNED    NOT NULL DEFAULT 60,
    level_offset    INT             NOT NULL DEFAULT 0,
    conditions_json JSON            NULL,
    status          VARCHAR(16)     NOT NULL DEFAULT 'active',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_zone_key    (zone_key),
    KEY idx_monster_key (monster_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Status columns on existing content tables ────────────────────────────────

ALTER TABLE monster_templates ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'published';
ALTER TABLE item_templates    ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'published';
ALTER TABLE skill_templates   ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'published';

-- ─── System 2 — NPC Builder ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS npc_templates (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    npc_key      VARCHAR(64)     NOT NULL UNIQUE,
    name         VARCHAR(64)     NOT NULL,
    zone_key     VARCHAR(48)     NULL,
    npc_type     VARCHAR(24)     NOT NULL DEFAULT 'generic',
    level        INT UNSIGNED    NOT NULL DEFAULT 1,
    faction_key  VARCHAR(48)     NULL,
    dialogue_key VARCHAR(64)     NULL,
    shop_key     VARCHAR(64)     NULL,
    pos_x        INT             NOT NULL DEFAULT 0,
    pos_y        INT             NOT NULL DEFAULT 0,
    status       VARCHAR(16)     NOT NULL DEFAULT 'published',
    data_json    JSON            NULL,
    created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_zone_key (zone_key),
    KEY idx_status   (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dialogue_trees (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    dialogue_key VARCHAR(64)     NOT NULL UNIQUE,
    npc_key      VARCHAR(64)     NULL,
    name         VARCHAR(64)     NOT NULL,
    nodes_json   LONGTEXT        NOT NULL,
    status       VARCHAR(16)     NOT NULL DEFAULT 'published',
    created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_npc_key (npc_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shops (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    shop_key    VARCHAR(64)     NOT NULL UNIQUE,
    name        VARCHAR(64)     NOT NULL,
    npc_key     VARCHAR(64)     NULL,
    status      VARCHAR(16)     NOT NULL DEFAULT 'published',
    created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shop_items (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    shop_key     VARCHAR(64)     NOT NULL,
    template_key VARCHAR(64)     NOT NULL,
    buy_price    INT UNSIGNED    NOT NULL DEFAULT 0,
    sell_price   INT UNSIGNED    NOT NULL DEFAULT 0,
    stock_qty    INT             NULL,
    sort_order   INT             NOT NULL DEFAULT 0,
    UNIQUE KEY uq_shop_item (shop_key, template_key),
    KEY idx_shop_key (shop_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS factions (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    faction_key VARCHAR(48)     NOT NULL UNIQUE,
    name        VARCHAR(64)     NOT NULL,
    description TEXT            NULL,
    status      VARCHAR(16)     NOT NULL DEFAULT 'published',
    created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_factions (
    character_id BIGINT UNSIGNED NOT NULL,
    faction_key  VARCHAR(48)     NOT NULL,
    reputation   INT             NOT NULL DEFAULT 0,
    PRIMARY KEY  (character_id, faction_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── System 3 — Monster Builder ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS monster_skills (
    monster_key VARCHAR(64)     NOT NULL,
    skill_key   VARCHAR(64)     NOT NULL,
    use_chance  TINYINT UNSIGNED NOT NULL DEFAULT 30,
    PRIMARY KEY (monster_key, skill_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── System 4 — Quest Builder ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS quest_chains (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    chain_key   VARCHAR(64)     NOT NULL UNIQUE,
    name        VARCHAR(128)    NOT NULL,
    description TEXT            NULL,
    status      VARCHAR(16)     NOT NULL DEFAULT 'published',
    created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quests (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    quest_key       VARCHAR(64)     NOT NULL UNIQUE,
    chain_key       VARCHAR(64)     NULL,
    chain_order     INT UNSIGNED    NOT NULL DEFAULT 0,
    name            VARCHAR(128)    NOT NULL,
    description     TEXT            NULL,
    level_min       INT UNSIGNED    NOT NULL DEFAULT 1,
    giver_npc_key   VARCHAR(64)     NULL,
    turn_in_npc_key VARCHAR(64)     NULL,
    status          VARCHAR(16)     NOT NULL DEFAULT 'published',
    data_json       JSON            NULL,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_chain_key (chain_key),
    KEY idx_status    (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quest_objectives (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    quest_key       VARCHAR(64)     NOT NULL,
    objective_type  VARCHAR(24)     NOT NULL DEFAULT 'kill',
    target_key      VARCHAR(64)     NOT NULL,
    target_count    INT UNSIGNED    NOT NULL DEFAULT 1,
    description     VARCHAR(255)    NOT NULL DEFAULT '',
    sort_order      INT             NOT NULL DEFAULT 0,
    KEY idx_quest_key (quest_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quest_rewards (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    quest_key   VARCHAR(64)     NOT NULL,
    reward_type VARCHAR(24)     NOT NULL DEFAULT 'item',
    target_key  VARCHAR(64)     NULL,
    quantity    INT UNSIGNED    NOT NULL DEFAULT 1,
    KEY idx_quest_key (quest_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quest_prerequisites (
    quest_key          VARCHAR(64) NOT NULL,
    required_quest_key VARCHAR(64) NOT NULL,
    PRIMARY KEY (quest_key, required_quest_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS character_quests (
    character_id  BIGINT UNSIGNED NOT NULL,
    quest_key     VARCHAR(64)     NOT NULL,
    status        VARCHAR(16)     NOT NULL DEFAULT 'active',
    started_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at  DATETIME        NULL,
    progress_json JSON            NULL,
    PRIMARY KEY (character_id, quest_key),
    KEY idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── System 8 — Client Publishing Pipeline ───────────────────────────────────

CREATE TABLE IF NOT EXISTS client_versions (
    id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    version_string VARCHAR(32)     NOT NULL UNIQUE,
    version_type   VARCHAR(16)     NOT NULL DEFAULT 'minor',
    status         VARCHAR(16)     NOT NULL DEFAULT 'draft',
    manifest_json  LONGTEXT        NULL,
    patch_notes_md LONGTEXT        NULL,
    assets_json    LONGTEXT        NULL,
    published_at   DATETIME        NULL,
    created_by     BIGINT UNSIGNED NULL,
    created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Schema version bump ─────────────────────────────────────────────────────

UPDATE schema_version SET version = 4, applied_at = NOW() WHERE version = 3;
