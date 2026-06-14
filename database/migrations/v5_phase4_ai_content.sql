-- ============================================================================
--  Aethermoor — Schema v5 (Phase 4: AI Content Generation Platform)
--  All tables are IF NOT EXISTS / INSERT IGNORE — safe to re-run.
-- ============================================================================

SET NAMES utf8mb4;

-- --------------------------------------------------------------------------
-- AI provider registry
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_providers (
    id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    provider_key      VARCHAR(32)     NOT NULL,
    name              VARCHAR(100)    NOT NULL,
    api_base_url      VARCHAR(255)    NULL,
    is_enabled        TINYINT(1)      NOT NULL DEFAULT 0,
    priority          TINYINT         NOT NULL DEFAULT 10,
    capabilities      JSON            NULL,
    config            JSON            NULL,
    health_status     ENUM('healthy','degraded','down','unknown') NOT NULL DEFAULT 'unknown',
    last_health_check DATETIME        NULL,
    created_at        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ai_providers_key (provider_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------------------
-- AI generation jobs — every call to a provider, for full audit trail
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_generation_jobs (
    id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    job_key             CHAR(36)        NOT NULL,
    content_type        VARCHAR(32)     NOT NULL,
    provider_key        VARCHAR(32)     NOT NULL,
    model               VARCHAR(100)    NOT NULL,
    system_prompt       TEXT            NULL,
    user_prompt         TEXT            NOT NULL,
    status              ENUM('pending','running','completed','failed','cancelled') NOT NULL DEFAULT 'pending',
    actor_id            BIGINT UNSIGNED NOT NULL,
    tokens_in           INT UNSIGNED    NULL,
    tokens_out          INT UNSIGNED    NULL,
    cost_estimate       DECIMAL(10,6)   NULL,
    generation_ms       INT UNSIGNED    NULL,
    error_message       TEXT            NULL,
    generation_metadata JSON            NULL,
    raw_response        MEDIUMTEXT      NULL,
    created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at        DATETIME        NULL,
    UNIQUE KEY uq_ai_jobs_key    (job_key),
    KEY idx_ai_jobs_type    (content_type),
    KEY idx_ai_jobs_actor   (actor_id),
    KEY idx_ai_jobs_status  (status),
    KEY idx_ai_jobs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------------------
-- Generated content drafts — workflow: generated → reviewed → approved →
--   published → archived  (or → rejected at any pre-published stage)
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_generated_drafts (
    id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    draft_key        CHAR(36)        NOT NULL,
    job_id           BIGINT UNSIGNED NOT NULL,
    content_type     VARCHAR(32)     NOT NULL,
    content_key      VARCHAR(128)    NULL,
    title            VARCHAR(255)    NOT NULL,
    draft_data       MEDIUMTEXT      NOT NULL,
    inputs_snapshot  JSON            NULL,
    status           ENUM('generated','reviewed','approved','published','rejected','archived') NOT NULL DEFAULT 'generated',
    version_number   INT UNSIGNED    NOT NULL DEFAULT 1,
    parent_draft_id  BIGINT UNSIGNED NULL,
    review_notes     TEXT            NULL,
    reviewed_by      BIGINT UNSIGNED NULL,
    reviewed_at      DATETIME        NULL,
    approved_by      BIGINT UNSIGNED NULL,
    approved_at      DATETIME        NULL,
    published_by     BIGINT UNSIGNED NULL,
    published_at     DATETIME        NULL,
    rejected_by      BIGINT UNSIGNED NULL,
    rejected_at      DATETIME        NULL,
    rejection_reason TEXT            NULL,
    quality_warnings JSON            NULL,
    created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ai_drafts_key   (draft_key),
    KEY idx_ai_drafts_type        (content_type),
    KEY idx_ai_drafts_status      (status),
    KEY idx_ai_drafts_job         (job_id),
    KEY idx_ai_drafts_content_key (content_key),
    KEY idx_ai_drafts_parent      (parent_draft_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------------------
-- Provider usage aggregates (daily rollup for the dashboard)
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_provider_usage (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    provider_key  VARCHAR(32)     NOT NULL,
    content_type  VARCHAR(32)     NOT NULL,
    period_date   DATE            NOT NULL,
    request_count INT UNSIGNED    NOT NULL DEFAULT 0,
    tokens_in     BIGINT UNSIGNED NOT NULL DEFAULT 0,
    tokens_out    BIGINT UNSIGNED NOT NULL DEFAULT 0,
    cost_total    DECIMAL(10,4)   NOT NULL DEFAULT 0.0000,
    error_count   INT UNSIGNED    NOT NULL DEFAULT 0,
    UNIQUE KEY uq_ai_usage_period (provider_key, content_type, period_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------------------
-- Lore entries (new Phase 4 content type)
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lore_entries (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    lore_key     VARCHAR(128)    NOT NULL,
    title        VARCHAR(255)    NOT NULL,
    lore_type    ENUM('history','book','journal','legend','rumor','political','faction','world') NOT NULL DEFAULT 'history',
    region_key   VARCHAR(64)     NULL,
    faction_key  VARCHAR(64)     NULL,
    content      MEDIUMTEXT      NOT NULL,
    tags         VARCHAR(512)    NULL,
    status       ENUM('draft','review','approved','published','archived') NOT NULL DEFAULT 'draft',
    data         JSON            NULL,
    created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_lore_key  (lore_key),
    KEY idx_lore_type       (lore_type),
    KEY idx_lore_region     (region_key),
    KEY idx_lore_status     (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------------------
-- Seed default provider rows (all disabled until API keys are configured)
-- --------------------------------------------------------------------------
INSERT IGNORE INTO ai_providers
    (provider_key, name, api_base_url, is_enabled, priority, capabilities, config)
VALUES
('openai',    'OpenAI',              'https://api.openai.com/v1',                0, 10,
 '["text","image"]',
 '{"default_model":"gpt-4o-mini","text_models":["gpt-4o","gpt-4o-mini","gpt-3.5-turbo"],"image_models":["dall-e-3"]}'),
('anthropic', 'Anthropic',          'https://api.anthropic.com/v1',             0, 20,
 '["text"]',
 '{"default_model":"claude-haiku-4-5-20251001","text_models":["claude-sonnet-4-6","claude-haiku-4-5-20251001"]}'),
('google',    'Google Gemini',      'https://generativelanguage.googleapis.com', 0, 30,
 '["text","image"]',
 '{"default_model":"gemini-1.5-flash","text_models":["gemini-1.5-pro","gemini-1.5-flash"],"image_models":["imagen-3.0-generate-001"]}'),
('local',     'Local Model',        'http://localhost:11434/v1',                 0, 40,
 '["text"]',
 '{"default_model":"llama3","text_models":["llama3","mistral","phi3","qwen2"]}'),
('null',      'Null (Test Stub)',    NULL,                                        1, 99,
 '["text","image"]',
 '{"default_model":"null-v1","note":"Returns deterministic stub responses for testing. Never calls an external API."}');

INSERT IGNORE INTO schema_version (version, description)
VALUES (5, 'Phase 4: AI content generation platform (providers, audit, generators, workspace, QC)');
