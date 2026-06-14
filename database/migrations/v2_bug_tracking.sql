-- ============================================================================
--  Aethermoor — Migration v2: Bug Tracking Foundation (Phase 1.5 Task 10)
--  Additive + idempotent. Applied by the installer after schema_v1.sql.
-- ============================================================================

CREATE TABLE IF NOT EXISTS bug_reports (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    reporter_id     BIGINT UNSIGNED NULL,                 -- account id (NULL = anonymous)
    reporter_name   VARCHAR(64)     NULL,
    title           VARCHAR(160)    NOT NULL,
    description     TEXT            NOT NULL,
    severity        VARCHAR(12)     NOT NULL DEFAULT 'medium',  -- low/medium/high/critical
    status          VARCHAR(16)     NOT NULL DEFAULT 'open',    -- open/triaged/in_progress/resolved/closed
    assignee_id     BIGINT UNSIGNED NULL,                 -- account id of assigned admin
    resolution      TEXT            NULL,
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_bugs_status (status),
    KEY idx_bugs_severity (severity),
    KEY idx_bugs_reporter (reporter_id),
    CONSTRAINT fk_bugs_reporter FOREIGN KEY (reporter_id)
        REFERENCES accounts (id) ON DELETE SET NULL,
    CONSTRAINT fk_bugs_assignee FOREIGN KEY (assignee_id)
        REFERENCES accounts (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_version (version, description)
VALUES (2, 'Bug tracking foundation: bug_reports')
ON DUPLICATE KEY UPDATE description = VALUES(description), applied_at = CURRENT_TIMESTAMP;
