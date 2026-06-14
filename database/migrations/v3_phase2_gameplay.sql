-- ============================================================================
--  Aethermoor - Migration v3: Phase 2 Core Gameplay Systems
--  Additive + idempotent. Applied by the installer after v2.
--  Adds: skill cooldowns, hotbar, buffs, parties, instances, AI state,
--        ground loot. No column changes to v1/v2 tables.
-- ============================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------------
--  Skill Execution Engine support
-- ---------------------------------------------------------------------------

-- Per-character skill cooldown tracking
CREATE TABLE IF NOT EXISTS character_skill_cooldowns (
    character_id  BIGINT UNSIGNED NOT NULL,
    skill_key     VARCHAR(64)     NOT NULL,
    used_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ready_at      DATETIME        NOT NULL,
    PRIMARY KEY (character_id, skill_key),
    KEY idx_scd_ready (character_id, ready_at),
    CONSTRAINT fk_scd_char FOREIGN KEY (character_id)
        REFERENCES characters (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Skill hotbar slots (0-9)
CREATE TABLE IF NOT EXISTS character_hotbar (
    character_id  BIGINT UNSIGNED  NOT NULL,
    slot          TINYINT UNSIGNED NOT NULL,
    skill_key     VARCHAR(64)      NOT NULL,
    PRIMARY KEY (character_id, slot),
    CONSTRAINT fk_hotbar_char FOREIGN KEY (character_id)
        REFERENCES characters (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Active buffs and debuffs on a character
CREATE TABLE IF NOT EXISTS character_buffs (
    id            BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT PRIMARY KEY,
    character_id  BIGINT UNSIGNED  NOT NULL,
    buff_key      VARCHAR(64)      NOT NULL,
    source_skill  VARCHAR(64)      NULL,
    stacks        TINYINT UNSIGNED NOT NULL DEFAULT 1,
    expires_at    DATETIME         NOT NULL,
    stats         JSON             NULL,
    is_debuff     TINYINT(1)       NOT NULL DEFAULT 0,
    KEY idx_buffs_char (character_id, expires_at),
    CONSTRAINT fk_buffs_char FOREIGN KEY (character_id)
        REFERENCES characters (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Party System
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS parties (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    leader_id    BIGINT UNSIGNED NOT NULL,
    loot_rule    VARCHAR(24)     NOT NULL DEFAULT 'free_for_all',
    max_size     TINYINT UNSIGNED NOT NULL DEFAULT 4,
    is_active    TINYINT(1)      NOT NULL DEFAULT 1,
    created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_party_leader FOREIGN KEY (leader_id)
        REFERENCES characters (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS party_members (
    party_id     BIGINT UNSIGNED NOT NULL,
    character_id BIGINT UNSIGNED NOT NULL,
    joined_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (party_id, character_id),
    UNIQUE KEY uq_party_member_char (character_id),
    KEY idx_pm_party (party_id),
    CONSTRAINT fk_pm_party FOREIGN KEY (party_id)
        REFERENCES parties (id) ON DELETE CASCADE,
    CONSTRAINT fk_pm_char FOREIGN KEY (character_id)
        REFERENCES characters (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS party_chat (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    party_id      BIGINT UNSIGNED NOT NULL,
    character_id  BIGINT UNSIGNED NOT NULL,
    character_name VARCHAR(24)    NOT NULL,
    message       TEXT            NOT NULL,
    sent_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_pchat (party_id, sent_at),
    CONSTRAINT fk_pchat_party FOREIGN KEY (party_id)
        REFERENCES parties (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Instance System
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS instances (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    zone_key      VARCHAR(48)     NOT NULL,
    instance_type VARCHAR(24)     NOT NULL DEFAULT 'dungeon',
    party_id      BIGINT UNSIGNED NULL,
    is_active     TINYINT(1)      NOT NULL DEFAULT 1,
    created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at    DATETIME        NOT NULL,
    boss_killed   TINYINT(1)      NOT NULL DEFAULT 0,
    KEY idx_instances_party (party_id),
    KEY idx_instances_expires (expires_at),
    KEY idx_instances_zone (zone_key, is_active),
    CONSTRAINT fk_instance_party FOREIGN KEY (party_id)
        REFERENCES parties (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Per-instance monster spawns (isolated from world monster_spawns)
CREATE TABLE IF NOT EXISTS instance_spawns (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    instance_id   BIGINT UNSIGNED NOT NULL,
    monster_key   VARCHAR(64)     NOT NULL,
    pos_x         INT             NOT NULL DEFAULT 0,
    pos_y         INT             NOT NULL DEFAULT 0,
    current_hp    INT             NOT NULL DEFAULT 30,
    max_hp        INT             NOT NULL DEFAULT 30,
    is_alive      TINYINT(1)      NOT NULL DEFAULT 1,
    is_boss       TINYINT(1)      NOT NULL DEFAULT 0,
    killed_at     DATETIME        NULL,
    KEY idx_ispawns_instance (instance_id, is_alive),
    CONSTRAINT fk_ispawns_instance FOREIGN KEY (instance_id)
        REFERENCES instances (id) ON DELETE CASCADE,
    CONSTRAINT fk_ispawns_template FOREIGN KEY (monster_key)
        REFERENCES monster_templates (monster_key) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Monster AI State
-- ---------------------------------------------------------------------------

-- AI state for world spawns
CREATE TABLE IF NOT EXISTS monster_ai_state (
    spawn_id      BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    state         VARCHAR(24)     NOT NULL DEFAULT 'idle',
    target_id     BIGINT UNSIGNED NULL,
    leash_x       INT             NOT NULL DEFAULT 0,
    leash_y       INT             NOT NULL DEFAULT 0,
    threat        JSON            NULL,
    updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_ai_spawn FOREIGN KEY (spawn_id)
        REFERENCES monster_spawns (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI state for instance spawns
CREATE TABLE IF NOT EXISTS instance_ai_state (
    spawn_id      BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    state         VARCHAR(24)     NOT NULL DEFAULT 'idle',
    target_id     BIGINT UNSIGNED NULL,
    threat        JSON            NULL,
    updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_iai_spawn FOREIGN KEY (spawn_id)
        REFERENCES instance_spawns (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Ground loot (items dropped in zone/instance, visible before pickup)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS ground_items (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    item_id       BIGINT UNSIGNED NOT NULL,
    zone_key      VARCHAR(48)     NULL,
    instance_id   BIGINT UNSIGNED NULL,
    pos_x         INT             NOT NULL DEFAULT 0,
    pos_y         INT             NOT NULL DEFAULT 0,
    dropped_by    BIGINT UNSIGNED NULL,
    expires_at    DATETIME        NOT NULL,
    KEY idx_ground_zone (zone_key),
    KEY idx_ground_instance (instance_id),
    KEY idx_ground_expires (expires_at),
    CONSTRAINT fk_ground_item FOREIGN KEY (item_id)
        REFERENCES items (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
--  Version bump
-- ---------------------------------------------------------------------------

INSERT INTO schema_version (version, description)
VALUES (3, 'Phase 2: skill cooldowns, hotbar, buffs, parties, instances, AI state, ground loot')
ON DUPLICATE KEY UPDATE description = VALUES(description), applied_at = CURRENT_TIMESTAMP;
