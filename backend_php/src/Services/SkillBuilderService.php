<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\AuditRepository;

/** Skill template CRUD, effect assignment, scaling rules, cooldown and resource cost management. */
final class SkillBuilderService
{
    private const VALID_TAGS = [
        'attack', 'spell', 'aoe', 'heal', 'buff', 'debuff', 'summon', 'projectile', 'passive',
    ];
    private const VALID_ELEMENTS = ['fire', 'cold', 'lightning', 'physical', 'holy', 'shadow', null];

    // ─── CRUD ─────────────────────────────────────────────────────────────────

    public static function create(array $data, int $actorId): array
    {
        if (empty($data['skill_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'skill_key and name are required');
        }
        if (Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$data['skill_key']])) {
            return self::err('duplicate_key', "Skill '{$data['skill_key']}' already exists");
        }
        if (isset($data['element']) && !in_array($data['element'], self::VALID_ELEMENTS, true)) {
            return self::err('invalid_element', 'Valid elements: ' . implode(', ', array_filter(self::VALID_ELEMENTS)));
        }
        $tags = self::normalizeTags($data['tags'] ?? []);
        Database::run(
            'INSERT INTO skill_templates
             (skill_key, name, description, tags, mana_cost, cooldown_seconds,
              damage_effectiveness, element, max_level, required_level, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $data['skill_key'], $data['name'], $data['description'] ?? null,
                $tags, (int)($data['mana_cost'] ?? 0),
                (int)($data['cooldown_seconds'] ?? 0),
                (float)($data['damage_effectiveness'] ?? 100),
                $data['element'] ?? null,
                (int)($data['max_level'] ?? 5), (int)($data['required_level'] ?? 1),
                $data['status'] ?? 'draft',
            ]
        );
        ContentVersioningService::draft('skill', $data['skill_key'], $data, $actorId, 'Initial creation');
        AuditRepository::log($actorId, 'skill.create', $data['skill_key'], $data, '');
        return ['ok' => true, 'skill' => self::findFull($data['skill_key'])];
    }

    public static function update(string $skillKey, array $data, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey])) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        $sets   = [];
        $params = [];
        foreach (['name', 'description', 'mana_cost', 'cooldown_seconds',
                  'damage_effectiveness', 'element', 'max_level', 'required_level', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $sets[]   = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (array_key_exists('tags', $data)) {
            $sets[]   = 'tags = ?';
            $params[] = self::normalizeTags($data['tags']);
        }
        if ($sets) {
            $params[] = $skillKey;
            Database::run('UPDATE skill_templates SET ' . implode(', ', $sets) . ' WHERE skill_key = ?', $params);
        }
        AuditRepository::log($actorId, 'skill.update', $skillKey, $data, '');
        return ['ok' => true, 'skill' => self::findFull($skillKey)];
    }

    public static function delete(string $skillKey, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey])) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        Database::run('DELETE FROM monster_skills   WHERE skill_key = ?', [$skillKey]);
        Database::run('DELETE FROM skill_templates  WHERE skill_key = ?', [$skillKey]);
        AuditRepository::log($actorId, 'skill.delete', $skillKey, [], '');
        return ['ok' => true, 'deleted' => $skillKey];
    }

    public static function publish(string $skillKey, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey])) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        Database::run("UPDATE skill_templates SET status = 'published' WHERE skill_key = ?", [$skillKey]);
        AuditRepository::log($actorId, 'skill.publish', $skillKey, [], '');
        return ['ok' => true, 'skill' => self::findFull($skillKey)];
    }

    // ─── Effect Assignment ────────────────────────────────────────────────────

    public static function setEffects(string $skillKey, array $tags, ?string $element,
                                       float $damageEffectiveness, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey])) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        Database::run(
            'UPDATE skill_templates SET tags = ?, element = ?, damage_effectiveness = ? WHERE skill_key = ?',
            [self::normalizeTags($tags), $element, $damageEffectiveness, $skillKey]
        );
        AuditRepository::log($actorId, 'skill.effects', $skillKey,
            ['tags' => $tags, 'element' => $element, 'damage_effectiveness' => $damageEffectiveness], '');
        return ['ok' => true, 'skill' => self::findFull($skillKey)];
    }

    // ─── Scaling Rules ────────────────────────────────────────────────────────

    /**
     * Store per-level scaling as a version draft with a 'scaling' key.
     * Format: [[damage_mult, mana_cost, cooldown], ...]  one entry per level.
     */
    public static function setScaling(string $skillKey, array $scaling, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey])) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        $latest = \Aethermoor\Repositories\ContentVersionRepository::latest('skill', $skillKey);
        $data   = $latest['data'] ?? [];
        $data['scaling'] = $scaling;
        ContentVersioningService::draft('skill', $skillKey, $data, $actorId, 'Scaling rules updated');
        AuditRepository::log($actorId, 'skill.scaling', $skillKey, ['levels' => count($scaling)], '');
        return ['ok' => true, 'skill_key' => $skillKey, 'scaling' => $scaling];
    }

    // ─── Cooldown & Resource Costs ────────────────────────────────────────────

    public static function setCooldown(string $skillKey, int $cooldownSeconds, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey])) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        Database::run(
            'UPDATE skill_templates SET cooldown_seconds = ? WHERE skill_key = ?',
            [max(0, $cooldownSeconds), $skillKey]
        );
        AuditRepository::log($actorId, 'skill.cooldown', $skillKey, ['cooldown_seconds' => $cooldownSeconds], '');
        return ['ok' => true, 'skill' => self::findFull($skillKey)];
    }

    public static function setManaCost(string $skillKey, int $manaCost, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey])) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        Database::run(
            'UPDATE skill_templates SET mana_cost = ? WHERE skill_key = ?',
            [max(0, $manaCost), $skillKey]
        );
        AuditRepository::log($actorId, 'skill.mana_cost', $skillKey, ['mana_cost' => $manaCost], '');
        return ['ok' => true, 'skill' => self::findFull($skillKey)];
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private static function normalizeTags(mixed $tags): string
    {
        if (is_array($tags)) {
            return implode(',', array_filter($tags));
        }
        return (string)$tags;
    }

    private static function findFull(string $skillKey): ?array
    {
        $row = Database::fetch('SELECT * FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey]);
        if ($row && isset($row['tags'])) {
            $row['tags_array'] = array_filter(explode(',', (string)$row['tags']));
        }
        return $row;
    }

    private static function err(string $code, string $msg): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $msg];
    }
}
