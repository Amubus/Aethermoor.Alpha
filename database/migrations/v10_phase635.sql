-- Aethermoor Phase 6.35 — Shared Hosting Deployment Compatibility
-- Applied after v9_phase63.sql
-- Adds migration tracking table (web installer / admin panel use this)

CREATE TABLE IF NOT EXISTS schema_migrations (
    id           INT UNSIGNED    NOT NULL AUTO_INCREMENT PRIMARY KEY,
    migration    VARCHAR(255)    NOT NULL,
    applied_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_migration (migration)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed the known-applied migrations so the admin panel shows clean history
-- (all migrations prior to v10 were applied by the old CLI installer or phpMyAdmin)
INSERT IGNORE INTO schema_migrations (migration) VALUES
    ('schema_v1.sql'),
    ('v2_bug_tracking.sql'),
    ('v3_phase2_gameplay.sql'),
    ('v4_phase3_content_tools.sql'),
    ('v5_phase4_ai_content.sql'),
    ('v6_phase5_asset_generation.sql'),
    ('v7_phase55_launcher.sql'),
    ('v8_phase625.sql'),
    ('v9_phase63.sql'),
    ('v10_phase635.sql');
