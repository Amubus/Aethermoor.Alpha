-- v11: Asset System — entity sprite tracking, generation jobs, asset linking
-- Adds asset status/path columns to entity tables so the client knows whether
-- a server-side PNG exists (load it) or should fall back to procedural generation.

-- ─── Monster Templates ────────────────────────────────────────────────────────
ALTER TABLE monster_templates
    ADD COLUMN asset_status   ENUM('pending','generated','approved','rejected') NOT NULL DEFAULT 'pending' AFTER loot_table,
    ADD COLUMN sprite_path    VARCHAR(255) DEFAULT NULL AFTER asset_status,
    ADD COLUMN thumbnail_path VARCHAR(255) DEFAULT NULL AFTER sprite_path,
    ADD COLUMN asset_version  INT UNSIGNED NOT NULL DEFAULT 0 AFTER thumbnail_path,
    ADD COLUMN asset_generated_at DATETIME DEFAULT NULL AFTER asset_version;

-- ─── NPC Templates ───────────────────────────────────────────────────────────
ALTER TABLE npc_templates
    ADD COLUMN asset_status   ENUM('pending','generated','approved','rejected') NOT NULL DEFAULT 'pending',
    ADD COLUMN sprite_path    VARCHAR(255) DEFAULT NULL,
    ADD COLUMN thumbnail_path VARCHAR(255) DEFAULT NULL,
    ADD COLUMN asset_version  INT UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN asset_generated_at DATETIME DEFAULT NULL;

-- ─── Item Templates ───────────────────────────────────────────────────────────
ALTER TABLE item_templates
    ADD COLUMN asset_status   ENUM('pending','generated','approved','rejected') NOT NULL DEFAULT 'pending',
    ADD COLUMN icon_path      VARCHAR(255) DEFAULT NULL,
    ADD COLUMN sprite_path    VARCHAR(255) DEFAULT NULL,
    ADD COLUMN thumbnail_path VARCHAR(255) DEFAULT NULL,
    ADD COLUMN asset_version  INT UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN asset_generated_at DATETIME DEFAULT NULL;

-- ─── Zones (tileset tracking) ────────────────────────────────────────────────
ALTER TABLE zones
    ADD COLUMN tileset_path    VARCHAR(255) DEFAULT NULL,
    ADD COLUMN tileset_version INT UNSIGNED NOT NULL DEFAULT 0;

-- ─── Asset Generation Jobs ────────────────────────────────────────────────────
-- Tracks every AI/procedural generation request for audit and retry purposes.
CREATE TABLE IF NOT EXISTS asset_generation_jobs (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    entity_type   ENUM('monster','npc','item','tile','ui','effect') NOT NULL,
    entity_key    VARCHAR(100) NOT NULL,
    prompt        TEXT NOT NULL,
    provider      VARCHAR(50) NOT NULL DEFAULT 'procedural',
    status        ENUM('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
    result_path   VARCHAR(255) DEFAULT NULL,
    error_message TEXT DEFAULT NULL,
    actor_id      BIGINT UNSIGNED DEFAULT NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (actor_id) REFERENCES accounts(id) ON DELETE SET NULL,
    INDEX idx_entity (entity_type, entity_key),
    INDEX idx_status (status),
    INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Schema version ───────────────────────────────────────────────────────────
INSERT INTO schema_version (version, description)
VALUES (11, 'Asset system: entity sprite tracking, generation jobs table');
