-- =============================================================================
-- Aethermoor v12 — Build Queue, Agent, and Release Artifact System
-- =============================================================================
-- Run after v11_asset_system.sql
-- Applied by: Admin Panel → System → Apply Migrations
-- =============================================================================

-- ─── Build Agents ────────────────────────────────────────────────────────────
-- Registered build agents (Windows machines that compile launchers)

CREATE TABLE IF NOT EXISTS build_agents (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(128)  NOT NULL,
    api_key_hash    VARCHAR(64)   NOT NULL UNIQUE,  -- SHA-256 of API key (never store raw)
    description     VARCHAR(255)  NOT NULL DEFAULT '',
    platform        ENUM('windows','linux','macos') NOT NULL DEFAULT 'windows',
    capabilities    JSON          NOT NULL DEFAULT ('["tauri","nsis"]'),
    is_active       TINYINT(1)    NOT NULL DEFAULT 1,
    last_seen       DATETIME      NULL,
    last_ip         VARCHAR(45)   NULL,
    total_builds    INT UNSIGNED  NOT NULL DEFAULT 0,
    successful_builds INT UNSIGNED NOT NULL DEFAULT 0,
    registered_by   INT UNSIGNED  NOT NULL,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_build_agents_active (is_active, last_seen)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Build Jobs ──────────────────────────────────────────────────────────────
-- Work queue consumed by build agents

CREATE TABLE IF NOT EXISTS build_jobs (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    job_key         VARCHAR(64)   NOT NULL UNIQUE,   -- e.g. 'build-20260615-001'
    version_string  VARCHAR(32)   NOT NULL,           -- e.g. '0.2.0'
    release_type    ENUM('major','minor','patch','hotfix','alpha','beta') NOT NULL DEFAULT 'patch',
    targets         JSON          NOT NULL DEFAULT ('["nsis","portable"]'),  -- build targets
    patch_notes     TEXT          NULL,
    build_config    JSON          NULL,               -- env vars, flags for the agent
    status          ENUM('queued','claimed','building','uploading','completed','failed','cancelled') NOT NULL DEFAULT 'queued',
    priority        TINYINT       NOT NULL DEFAULT 5, -- 1=highest, 10=lowest
    agent_id        INT UNSIGNED  NULL,               -- FK: claimed by which agent
    claimed_at      DATETIME      NULL,
    started_at      DATETIME      NULL,
    completed_at    DATETIME      NULL,
    error_message   TEXT          NULL,
    retry_count     TINYINT       NOT NULL DEFAULT 0,
    max_retries     TINYINT       NOT NULL DEFAULT 2,
    created_by      INT UNSIGNED  NOT NULL,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_build_jobs_status  (status, priority, created_at),
    INDEX idx_build_jobs_agent   (agent_id, status),
    INDEX idx_build_jobs_version (version_string)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Build Artifacts ─────────────────────────────────────────────────────────
-- Artifacts produced by a completed build job

CREATE TABLE IF NOT EXISTS build_artifacts (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    job_id          INT UNSIGNED  NOT NULL,
    artifact_type   ENUM('installer','portable','manifest','checksums','release_notes','patch','icon','screenshot') NOT NULL,
    filename        VARCHAR(255)  NOT NULL,
    relative_path   VARCHAR(512)  NOT NULL,   -- e.g. 'releases/v0.2.0/AethermoorSetup.exe'
    file_size       BIGINT UNSIGNED NOT NULL DEFAULT 0,
    checksum_sha256 VARCHAR(64)   NOT NULL DEFAULT '',
    download_url    VARCHAR(1024) NULL,
    is_public       TINYINT(1)    NOT NULL DEFAULT 0,
    uploaded_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_build_artifacts_job  (job_id, artifact_type),
    INDEX idx_build_artifacts_type (artifact_type, is_public)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Build Logs ──────────────────────────────────────────────────────────────
-- Streaming build output, stored as chunks

CREATE TABLE IF NOT EXISTS build_logs (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    job_id      INT UNSIGNED  NOT NULL,
    level       ENUM('info','warning','error','debug') NOT NULL DEFAULT 'info',
    message     TEXT          NOT NULL,
    logged_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX idx_build_logs_job  (job_id, logged_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Build History ───────────────────────────────────────────────────────────
-- Summary snapshots of completed builds (denormalised for fast admin queries)

CREATE TABLE IF NOT EXISTS build_history (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    job_id          INT UNSIGNED  NOT NULL UNIQUE,
    version_string  VARCHAR(32)   NOT NULL,
    status          ENUM('completed','failed') NOT NULL,
    duration_sec    INT UNSIGNED  NOT NULL DEFAULT 0,
    artifact_count  TINYINT       NOT NULL DEFAULT 0,
    installer_url   VARCHAR(1024) NULL,
    portable_url    VARCHAR(1024) NULL,
    manifest_url    VARCHAR(1024) NULL,
    agent_name      VARCHAR(128)  NULL,
    build_log_url   VARCHAR(1024) NULL,
    completed_at    DATETIME      NOT NULL,
    INDEX idx_build_history_ver (version_string),
    INDEX idx_build_history_ts  (completed_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Password Reset Tokens ────────────────────────────────────────────────────
-- Referenced by AuthController::forgotPassword()

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id  INT UNSIGNED NOT NULL,
    token       VARCHAR(64)  NOT NULL UNIQUE,
    expires_at  DATETIME     NOT NULL,
    used        TINYINT(1)   NOT NULL DEFAULT 0,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_prt_account (account_id),
    INDEX idx_prt_token   (token, used, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Release Packages ────────────────────────────────────────────────────────
-- Published release metadata (extends launcher_releases with build linkage)

ALTER TABLE launcher_releases
    ADD COLUMN IF NOT EXISTS build_job_id  INT UNSIGNED NULL AFTER installer_checksum,
    ADD COLUMN IF NOT EXISTS portable_url  VARCHAR(512) NULL AFTER download_url,
    ADD COLUMN IF NOT EXISTS portable_checksum VARCHAR(64) NULL AFTER portable_url,
    ADD COLUMN IF NOT EXISTS portable_size BIGINT NOT NULL DEFAULT 0 AFTER portable_checksum,
    ADD COLUMN IF NOT EXISTS manifest_url  VARCHAR(512) NULL AFTER portable_size,
    ADD COLUMN IF NOT EXISTS release_metadata JSON NULL AFTER manifest_url;

-- ─── Schema version ───────────────────────────────────────────────────────────
INSERT IGNORE INTO schema_version (version, description, applied_at)
VALUES (12, 'Build queue, agent registry, artifact storage, password reset tokens', NOW());

INSERT IGNORE INTO schema_migrations (migration) VALUES ('v12_build_queue.sql');
