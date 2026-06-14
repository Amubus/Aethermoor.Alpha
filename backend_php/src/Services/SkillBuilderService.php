<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\AuditRepository;

/**
 * Skill template CRUD.
 * skill_templates table: skill_key, name, skill_type, class_key, data (JSON), status
 * All extra fields (tags, mana_cost, cooldown, damage_effectiveness, etc.) live in data JSON.
 */
final class SkillBuilderService
{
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
            return self::err('invalid_element', 'Valid elements: fire, cold, lightning, physical, holy, shadow');
        }

        $extraFields = array_diff_key($data, array_flip(['skill_key', 'name', 'skill_type', 'class_key', 'status']));
        if (isset($extraFields['tags']) && is_array($extraFields['tags'])) {
            $extraFields['tags'] = implode(',', array_filter($extraFields['tags']));
        }

        Database::run(
            'INSERT INTO skill_templates (skill_key, name, skill_type, class_key, data, status)
             VALUES (?, ?, ?, ?, ?, ?)',
            [
                $data['skill_key'], $data['name'],
                $data['skill_type'] ?? 'active',
                $data['class_key']  ?? null,
                $extraFields ? json_encode($extraFields) : null,
                $data['status'] ?? 'draft',
            ]
        );
        ContentVersioningService::draft('skill', $data['skill_key'], $data, $actorId, 'Initial creation');
        AuditRepository::log($actorId, 'skill.create', $data['skill_key'], $data, '');
        return ['ok' => true, 'skill' => self::findFull($data['skill_key'])];
    }

    public static function update(string $skillKey, array $data, int $actorId): array
    {
        $row = Database::fetch('SELECT * FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey]);
        if (!$row) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }

        $sets = [];
        $params = [];
        foreach (['name', 'skill_type', 'class_key', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $sets[]   = "$f = ?";
                $params[] = $data[$f];
            }
        }

        // Merge extra fields into data JSON
        $extra = $row['data'] ? (json_decode($row['data'], true) ?? []) : [];
        $extraKeys = array_diff(array_keys($data), ['skill_key', 'name', 'skill_type', 'class_key', 'status']);
        foreach ($extraKeys as $k) {
            $val = $data[$k];
            if ($k === 'tags' && is_array($val)) {
                $val = implode(',', array_filter($val));
            }
            $extra[$k] = $val;
        }
        if ($extraKeys) {
            $sets[]   = 'data = ?';
            $params[] = json_encode($extra);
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
        Database::run('DELETE FROM monster_skills  WHERE skill_key = ?', [$skillKey]);
        Database::run('DELETE FROM skill_templates WHERE skill_key = ?', [$skillKey]);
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
        return self::mergeData($skillKey, [
            'tags'                 => implode(',', array_filter($tags)),
            'element'              => $element,
            'damage_effectiveness' => $damageEffectiveness,
        ], 'skill.effects', $actorId);
    }

    // ─── Scaling Rules ────────────────────────────────────────────────────────

    public static function setScaling(string $skillKey, array $scaling, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey])) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        $latest = \Aethermoor\Repositories\ContentVersionRepository::latest('skill', $skillKey);
        $vdata  = $latest['data'] ?? [];
        $vdata['scaling'] = $scaling;
        ContentVersioningService::draft('skill', $skillKey, $vdata, $actorId, 'Scaling rules updated');
        AuditRepository::log($actorId, 'skill.scaling', $skillKey, ['levels' => count($scaling)], '');
        return ['ok' => true, 'skill_key' => $skillKey, 'scaling' => $scaling];
    }

    // ─── Cooldown & Resource Costs ────────────────────────────────────────────

    public static function setCooldown(string $skillKey, int $cooldownSeconds, int $actorId): array
    {
        return self::mergeData($skillKey, ['cooldown_seconds' => max(0, $cooldownSeconds)], 'skill.cooldown', $actorId);
    }

    public static function setManaCost(string $skillKey, int $manaCost, int $actorId): array
    {
        return self::mergeData($skillKey, ['mana_cost' => max(0, $manaCost)], 'skill.mana_cost', $actorId);
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private static function mergeData(string $skillKey, array $fields, string $auditAction, int $actorId): array
    {
        $row = Database::fetch('SELECT * FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey]);
        if (!$row) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        $extra = $row['data'] ? (json_decode($row['data'], true) ?? []) : [];
        foreach ($fields as $k => $v) {
            $extra[$k] = $v;
        }
        Database::run('UPDATE skill_templates SET data = ? WHERE skill_key = ?', [json_encode($extra), $skillKey]);
        AuditRepository::log($actorId, $auditAction, $skillKey, $fields, '');
        return ['ok' => true, 'skill' => self::findFull($skillKey)];
    }

    private static function findFull(string $skillKey): ?array
    {
        $row = Database::fetch('SELECT * FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey]);
        if ($row && isset($row['data'])) {
            $decoded = json_decode($row['data'], true) ?? [];
            $row = array_merge($decoded, $row);
            if (isset($row['tags']) && is_string($row['tags'])) {
                $row['tags_array'] = array_filter(explode(',', $row['tags']));
            }
        }
        return $row;
    }

    private static function err(string $code, string $msg): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $msg];
    }
}
