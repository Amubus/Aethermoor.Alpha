-- =============================================================================
-- Aethermoor v7 — Phase 5.5: Launcher & Distribution Infrastructure
-- =============================================================================

-- Launcher news feed (admin-controlled)
CREATE TABLE IF NOT EXISTS launcher_news (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title        VARCHAR(255)  NOT NULL,
    body         TEXT          NOT NULL,
    category     ENUM('news','update','maintenance','event') NOT NULL DEFAULT 'news',
    is_published TINYINT(1)    NOT NULL DEFAULT 0,
    published_at DATETIME      NULL,
    pinned       TINYINT(1)    NOT NULL DEFAULT 0,
    author_id    INT UNSIGNED  NOT NULL,
    created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_launcher_news_published (is_published, pinned, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Launcher release registry (thin wrapper extending client_versions for launcher-specific metadata)
CREATE TABLE IF NOT EXISTS launcher_releases (
    id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    version_string     VARCHAR(32)  NOT NULL UNIQUE,    -- e.g. 1.2.3
    client_version_id  INT UNSIGNED NULL,               -- FK to client_versions.id
    release_type       ENUM('major','minor','patch','hotfix') NOT NULL DEFAULT 'patch',
    is_published       TINYINT(1)   NOT NULL DEFAULT 0,
    is_mandatory       TINYINT(1)   NOT NULL DEFAULT 0, -- forces update on launcher startup
    min_launcher_ver   VARCHAR(32)  NOT NULL DEFAULT '1.0.0', -- minimum launcher version to play
    patch_notes        TEXT         NULL,
    download_url       VARCHAR(512) NULL,               -- installer .exe download URL
    installer_checksum VARCHAR(64)  NULL,               -- SHA-256 of installer .exe
    installer_size     BIGINT       NOT NULL DEFAULT 0, -- bytes
    published_at       DATETIME     NULL,
    published_by       INT UNSIGNED NULL,
    created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_launcher_releases_published (is_published, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Launcher telemetry (opt-in, no personal data)
CREATE TABLE IF NOT EXISTS launcher_telemetry (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    event_type     ENUM('crash','update_fail','download_fail','launch_fail','repair','other') NOT NULL,
    launcher_ver   VARCHAR(32)  NOT NULL,
    os_info        VARCHAR(128) NOT NULL DEFAULT '',
    error_code     VARCHAR(64)  NULL,
    error_message  TEXT         NULL,
    context_json   JSON         NULL,
    reported_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_telemetry_type (event_type, reported_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Patch packages (one per version, stores what changed)
CREATE TABLE IF NOT EXISTS launcher_patches (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    from_version   VARCHAR(32)  NOT NULL,
    to_version     VARCHAR(32)  NOT NULL,
    patch_url      VARCHAR(512) NULL,
    patch_checksum VARCHAR(64)  NULL,
    patch_size     BIGINT       NOT NULL DEFAULT 0,
    file_count     INT UNSIGNED NOT NULL DEFAULT 0,
    is_ready       TINYINT(1)   NOT NULL DEFAULT 0,
    created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_patch (from_version, to_version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed: initial game version
INSERT IGNORE INTO launcher_releases
  (version_string, release_type, is_published, patch_notes, published_at)
VALUES
  ('1.0.0', 'major', 1, 'Aethermoor 1.0.0 — Initial release.\n\n- Core gameplay\n- All Phase 1–5 systems', NOW());

-- Seed: welcome news post
INSERT IGNORE INTO launcher_news
  (title, body, category, is_published, published_at, pinned, author_id)
VALUES
  (
    'Welcome to Aethermoor!',
    'Aethermoor has launched! Begin your adventure in this fantasy MMORPG.\n\nCreate your character, explore zones, fight monsters, complete quests, and level up your skills.\n\nWelcome to the world of Aethermoor.',
    'news',
    1,
    NOW(),
    1,
    1
  );
