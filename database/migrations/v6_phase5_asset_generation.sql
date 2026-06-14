-- ============================================================
-- Phase 5: AI Asset Generation Platform
-- ============================================================

-- Asset providers (separate table from text AI providers)
CREATE TABLE IF NOT EXISTS asset_providers (
    id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    provider_key  VARCHAR(50)   NOT NULL,
    name          VARCHAR(100)  NOT NULL,
    is_enabled    TINYINT(1)   DEFAULT 0,
    capabilities  JSON         DEFAULT '[]',
    priority      INT          DEFAULT 100,
    config        JSON         DEFAULT NULL,
    health_status JSON         DEFAULT NULL,
    created_at    DATETIME     DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_asset_provider_key (provider_key)
) ENGINE=InnoDB;

INSERT INTO asset_providers (provider_key, name, is_enabled, capabilities, priority) VALUES
('null',   'Null Provider (Test Stub)',  1, '["sprite","portrait","item_icon","equipment","monster","npc_art","boss_art","world","tile"]', 0),
('openai', 'OpenAI DALL-E 3',           0, '["sprite","portrait","item_icon","equipment","monster","npc_art","boss_art","world","tile"]', 10),
('google', 'Google Imagen',             0, '["sprite","portrait","item_icon","equipment","monster","npc_art","boss_art","world","tile"]', 20),
('local',  'Local Stable Diffusion',    0, '["sprite","portrait","item_icon","equipment","monster","npc_art","boss_art","world","tile"]', 30);

-- Generation jobs: one row per provider call regardless of success/failure
CREATE TABLE IF NOT EXISTS asset_generation_jobs (
    id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
    job_key             CHAR(36)     NOT NULL,
    asset_type          VARCHAR(50)  NOT NULL,
    provider_key        VARCHAR(50)  NOT NULL,
    model               VARCHAR(100) NOT NULL,
    prompt              TEXT         NOT NULL,
    negative_prompt     TEXT         DEFAULT NULL,
    style               VARCHAR(50)  DEFAULT 'pixel_art',
    width               SMALLINT UNSIGNED DEFAULT 64,
    height              SMALLINT UNSIGNED DEFAULT 64,
    status              ENUM('pending','completed','failed') DEFAULT 'pending',
    actor_id            BIGINT UNSIGNED NOT NULL,
    cost_estimate       DECIMAL(10,6) DEFAULT 0,
    generation_ms       INT          DEFAULT 0,
    error_message       TEXT         DEFAULT NULL,
    raw_response        JSON         DEFAULT NULL,
    generation_metadata JSON         DEFAULT NULL,
    completed_at        DATETIME     DEFAULT NULL,
    created_at          DATETIME     DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_asset_job_key (job_key),
    KEY idx_asset_job_type (asset_type),
    FOREIGN KEY (actor_id) REFERENCES accounts(id)
) ENGINE=InnoDB;

-- Asset drafts: full lifecycle from generation through publish
CREATE TABLE IF NOT EXISTS asset_drafts (
    id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
    draft_key        CHAR(36)     NOT NULL,
    job_id           INT UNSIGNED NOT NULL,
    asset_type       VARCHAR(50)  NOT NULL,
    content_key      VARCHAR(200) DEFAULT NULL,
    title            VARCHAR(255) NOT NULL,
    file_path        VARCHAR(500) DEFAULT NULL,
    file_size        INT UNSIGNED DEFAULT 0,
    width            SMALLINT UNSIGNED DEFAULT 0,
    height           SMALLINT UNSIGNED DEFAULT 0,
    format           VARCHAR(10)  DEFAULT 'png',
    asset_metadata   JSON         DEFAULT NULL,
    inputs_snapshot  JSON         DEFAULT NULL,
    status           ENUM('generated','reviewed','approved','published','rejected','archived') DEFAULT 'generated',
    version_number   TINYINT UNSIGNED DEFAULT 1,
    parent_draft_id  INT UNSIGNED DEFAULT NULL,
    quality_warnings JSON         DEFAULT NULL,
    reviewed_by      BIGINT UNSIGNED DEFAULT NULL,
    reviewed_at      DATETIME     DEFAULT NULL,
    review_notes     TEXT         DEFAULT NULL,
    approved_by      BIGINT UNSIGNED DEFAULT NULL,
    approved_at      DATETIME     DEFAULT NULL,
    published_by     BIGINT UNSIGNED DEFAULT NULL,
    published_at     DATETIME     DEFAULT NULL,
    published_path   VARCHAR(500) DEFAULT NULL,
    rejected_by      BIGINT UNSIGNED DEFAULT NULL,
    rejected_at      DATETIME     DEFAULT NULL,
    rejection_reason TEXT         DEFAULT NULL,
    created_at       DATETIME     DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_asset_draft_key (draft_key),
    KEY idx_asset_draft_status (status),
    KEY idx_asset_draft_type_key (asset_type, content_key),
    FOREIGN KEY (job_id) REFERENCES asset_generation_jobs(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_draft_id) REFERENCES asset_drafts(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Published asset manifest (canonical record of what is live)
CREATE TABLE IF NOT EXISTS asset_manifest (
    id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
    asset_type     VARCHAR(50)  NOT NULL,
    content_key    VARCHAR(200) NOT NULL,
    published_path VARCHAR(500) NOT NULL,
    relative_path  VARCHAR(500) NOT NULL,
    file_size      INT UNSIGNED DEFAULT 0,
    checksum       VARCHAR(64)  DEFAULT NULL,
    draft_id       INT UNSIGNED DEFAULT NULL,
    published_at   DATETIME     DEFAULT CURRENT_TIMESTAMP,
    published_by   BIGINT UNSIGNED DEFAULT NULL,
    is_active      TINYINT(1)  DEFAULT 1,
    metadata       JSON         DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_manifest_type_key (asset_type, content_key),
    KEY idx_manifest_type (asset_type),
    FOREIGN KEY (draft_id) REFERENCES asset_drafts(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Provider usage aggregates (one row per provider+type+day)
CREATE TABLE IF NOT EXISTS asset_provider_usage (
    id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
    provider_key     VARCHAR(50)  NOT NULL,
    asset_type       VARCHAR(50)  NOT NULL,
    usage_date       DATE         NOT NULL,
    generation_count INT          DEFAULT 0,
    success_count    INT          DEFAULT 0,
    error_count      INT          DEFAULT 0,
    total_cost       DECIMAL(12,6) DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uq_asset_usage (provider_key, asset_type, usage_date)
) ENGINE=InnoDB;
