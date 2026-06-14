<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Skill templates, character skills, cooldowns, hotbar, and buffs. */
final class SkillRepository
{
    public static function template(string $key): ?array
    {
        return Database::fetch('SELECT * FROM skill_templates WHERE skill_key = ? LIMIT 1', [$key]);
    }

    public static function allTemplates(): array
    {
        return Database::fetchAll('SELECT skill_key, name, skill_type, class_key, data FROM skill_templates ORDER BY name');
    }

    public static function characterSkills(int $characterId): array
    {
        return Database::fetchAll(
            'SELECT cs.skill_key, cs.level, st.name, st.skill_type, st.data
             FROM character_skills cs
             JOIN skill_templates st ON st.skill_key = cs.skill_key
             WHERE cs.character_id = ?
             ORDER BY st.name',
            [$characterId]
        );
    }

    public static function characterSkill(int $characterId, string $skillKey): ?array
    {
        return Database::fetch(
            'SELECT cs.skill_key, cs.level, st.name, st.skill_type, st.data
             FROM character_skills cs
             JOIN skill_templates st ON st.skill_key = cs.skill_key
             WHERE cs.character_id = ? AND cs.skill_key = ? LIMIT 1',
            [$characterId, $skillKey]
        );
    }

    public static function learnSkill(int $characterId, string $skillKey, int $level = 1): void
    {
        Database::run(
            'INSERT INTO character_skills (character_id, skill_key, level) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE level = VALUES(level)',
            [$characterId, $skillKey, $level]
        );
    }

    /** Returns null if skill is ready, or the ready_at datetime string if on cooldown. */
    public static function cooldownReadyAt(int $characterId, string $skillKey): ?string
    {
        $row = Database::fetch(
            'SELECT ready_at FROM character_skill_cooldowns
             WHERE character_id = ? AND skill_key = ? AND ready_at > NOW() LIMIT 1',
            [$characterId, $skillKey]
        );
        return $row ? $row['ready_at'] : null;
    }

    public static function setCooldown(int $characterId, string $skillKey, int $seconds): void
    {
        if ($seconds <= 0) {
            return;
        }
        Database::run(
            'INSERT INTO character_skill_cooldowns (character_id, skill_key, ready_at)
             VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))
             ON DUPLICATE KEY UPDATE used_at = NOW(), ready_at = DATE_ADD(NOW(), INTERVAL ? SECOND)',
            [$characterId, $skillKey, $seconds, $seconds]
        );
    }

    /** Returns cooldowns that are still active (not yet ready). */
    public static function activeCooldowns(int $characterId): array
    {
        return Database::fetchAll(
            'SELECT skill_key, ready_at FROM character_skill_cooldowns
             WHERE character_id = ? AND ready_at > NOW()
             ORDER BY skill_key',
            [$characterId]
        );
    }

    // --- Hotbar ---

    public static function hotbar(int $characterId): array
    {
        return Database::fetchAll(
            'SELECT slot, skill_key FROM character_hotbar WHERE character_id = ? ORDER BY slot',
            [$characterId]
        );
    }

    public static function setHotbarSlot(int $characterId, int $slot, string $skillKey): void
    {
        Database::run(
            'INSERT INTO character_hotbar (character_id, slot, skill_key) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE skill_key = VALUES(skill_key)',
            [$characterId, $slot, $skillKey]
        );
    }

    public static function clearHotbarSlot(int $characterId, int $slot): void
    {
        Database::run(
            'DELETE FROM character_hotbar WHERE character_id = ? AND slot = ?',
            [$characterId, $slot]
        );
    }

    // --- Buffs ---

    public static function activeBuffs(int $characterId): array
    {
        return Database::fetchAll(
            'SELECT * FROM character_buffs WHERE character_id = ? AND expires_at > NOW() ORDER BY expires_at',
            [$characterId]
        );
    }

    public static function applyBuff(int $characterId, string $buffKey, ?string $sourceSkill,
                                     int $durationSeconds, array $stats, bool $isDebuff = false,
                                     int $maxStacks = 1): int
    {
        $existing = Database::fetch(
            'SELECT id, stacks FROM character_buffs WHERE character_id = ? AND buff_key = ? AND expires_at > NOW() LIMIT 1',
            [$characterId, $buffKey]
        );
        if ($existing) {
            $newStacks = min($maxStacks, (int)$existing['stacks'] + 1);
            Database::run(
                'UPDATE character_buffs SET stacks = ?, expires_at = DATE_ADD(NOW(), INTERVAL ? SECOND)
                 WHERE id = ?',
                [$newStacks, $durationSeconds, (int)$existing['id']]
            );
            return (int)$existing['id'];
        }
        return Database::insert(
            'INSERT INTO character_buffs (character_id, buff_key, source_skill, stacks, expires_at, stats, is_debuff)
             VALUES (?, ?, ?, 1, DATE_ADD(NOW(), INTERVAL ? SECOND), ?, ?)',
            [$characterId, $buffKey, $sourceSkill, $durationSeconds, json_encode($stats), $isDebuff ? 1 : 0]
        );
    }

    public static function removeExpiredBuffs(int $characterId): void
    {
        Database::run(
            'DELETE FROM character_buffs WHERE character_id = ? AND expires_at <= NOW()',
            [$characterId]
        );
    }
}
