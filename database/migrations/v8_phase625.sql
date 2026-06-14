-- Phase 6.25 Migration
-- Adds world_data_imports tracking table
-- Fixes characters default starting zone
-- Safe to run multiple times (IF NOT EXISTS / default value change only touches new rows)

-- ─── World Data Import Log ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS world_data_imports (
    id              INT UNSIGNED      NOT NULL AUTO_INCREMENT,
    content_version VARCHAR(16)       NOT NULL,
    imported_at     DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    results_json    JSON              NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_version (content_version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Fix Default Starting Zone ────────────────────────────────────────────────
-- New characters now start in ashfall_crossing (the Act 1 hub); pos 1024,1024 = center of 2048×2048 grid.
-- We alter the column DEFAULT only; existing characters are not touched.

ALTER TABLE characters
    ALTER COLUMN zone_key SET DEFAULT 'ashfall_crossing';

-- ─── Ensure monster_spawns has respawn columns (added in v5, guarded here) ────

ALTER TABLE monster_spawns
    ADD COLUMN IF NOT EXISTS killed_at  DATETIME NULL,
    ADD COLUMN IF NOT EXISTS respawn_at DATETIME NULL;

-- ─── Index for live-spawn queries (zone × alive) ─────────────────────────────

ALTER TABLE monster_spawns
    ADD INDEX IF NOT EXISTS idx_zone_alive (zone_key, is_alive);

-- ─── Index for npc_templates zone queries ─────────────────────────────────────

ALTER TABLE npc_templates
    ADD INDEX IF NOT EXISTS idx_zone_status (zone_key, status);
