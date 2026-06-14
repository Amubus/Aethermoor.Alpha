-- Aethermoor Phase 6.3 — Gameplay Systems Verification
-- Applied after v8_phase625.sql
-- Run on: Afrihost MariaDB 12.3

-- Ensure characters start in ashfall_crossing (defense against hosts that didn't run v8)
ALTER TABLE characters
    ALTER COLUMN zone_key SET DEFAULT 'ashfall_crossing';

-- Add mana regen timestamp so we can throttle regen to once per second in future.
-- For Playtest Build 0.1, regen happens per poll tick (~500ms); this column is a Phase 7 hook.
ALTER TABLE characters
    ADD COLUMN IF NOT EXISTS last_mana_regen DATETIME NULL AFTER max_mana;
