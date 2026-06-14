<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\AuditRepository;

/** Monster CRUD, AI/skill/loot assignment, difficulty scaling, and boss configuration. */
final class MonsterBuilderService
{
    private const REQUIRED_FIELDS = ['monster_key', 'name', 'level', 'max_hp', 'damage'];

    // ─── CRUD ─────────────────────────────────────────────────────────────────

    public static function create(array $data, int $actorId): array
    {
        foreach (self::REQUIRED_FIELDS as $f) {
            if (!isset($data[$f]) || $data[$f] === '') {
                return self::err('validation_failed', "$f is required");
            }
        }
        if (Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key = ? LIMIT 1', [$data['monster_key']])) {
            return self::err('duplicate_key', "Monster '{$data['monster_key']}' already exists");
        }
        $goldMin = (int)($data['gold_reward_min'] ?? $data['gold_reward'] ?? $data['gold_min'] ?? 1);
        $goldMax = (int)($data['gold_reward_max'] ?? $data['gold_reward'] ?? $data['gold_max'] ?? $goldMin);
        Database::run(
            'INSERT INTO monster_templates
             (monster_key, name, level, max_hp, damage, armor, xp_reward, gold_min, gold_max,
              loot_table, resistances, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $data['monster_key'], $data['name'], (int)$data['level'],
                (int)$data['max_hp'], (int)$data['damage'],
                (int)($data['armor'] ?? 0), (int)($data['xp_reward'] ?? 10),
                $goldMin, $goldMax,
                isset($data['loot_table']) ? json_encode($data['loot_table']) : null,
                isset($data['resistances']) ? json_encode($data['resistances']) : null,
                $data['status'] ?? 'draft',
            ]
        );
        ContentVersioningService::draft('monster', $data['monster_key'], $data, $actorId, 'Initial creation');
        AuditRepository::log($actorId, 'monster.create', $data['monster_key'], $data, '');
        return ['ok' => true, 'monster' => self::findFull($data['monster_key'])];
    }

    public static function update(string $monsterKey, array $data, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey])) {
            return self::err('not_found', "Monster '$monsterKey' not found");
        }
        $sets   = [];
        $params = [];
        foreach (['name', 'level', 'max_hp', 'damage', 'armor', 'xp_reward', 'gold_min', 'gold_max', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $sets[]   = "$f = ?";
                $params[] = $data[$f];
            }
        }
        foreach (['loot_table', 'resistances'] as $j) {
            if (array_key_exists($j, $data)) {
                $sets[]   = "$j = ?";
                $params[] = is_array($data[$j]) ? json_encode($data[$j]) : $data[$j];
            }
        }
        if ($sets) {
            $params[] = $monsterKey;
            Database::run('UPDATE monster_templates SET ' . implode(', ', $sets) . ' WHERE monster_key = ?', $params);
        }
        AuditRepository::log($actorId, 'monster.update', $monsterKey, $data, '');
        return ['ok' => true, 'monster' => self::findFull($monsterKey)];
    }

    public static function delete(string $monsterKey, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey])) {
            return self::err('not_found', "Monster '$monsterKey' not found");
        }
        Database::run('DELETE FROM monster_skills WHERE monster_key = ?', [$monsterKey]);
        Database::run('DELETE FROM monster_templates WHERE monster_key = ?', [$monsterKey]);
        AuditRepository::log($actorId, 'monster.delete', $monsterKey, [], '');
        return ['ok' => true, 'deleted' => $monsterKey];
    }

    public static function clone(string $sourceKey, string $newKey, string $newName, int $actorId): array
    {
        $src = Database::fetch('SELECT * FROM monster_templates WHERE monster_key = ? LIMIT 1', [$sourceKey]);
        if (!$src) {
            return self::err('not_found', "Monster '$sourceKey' not found");
        }
        if (Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key = ? LIMIT 1', [$newKey])) {
            return self::err('duplicate_key', "Monster '$newKey' already exists");
        }
        Database::run(
            'INSERT INTO monster_templates
             (monster_key, name, level, max_hp, damage, armor, xp_reward, gold_min, gold_max,
              loot_table, resistances, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$newKey, $newName, $src['level'], $src['max_hp'], $src['damage'],
             $src['armor'], $src['xp_reward'], $src['gold_min'], $src['gold_max'],
             $src['loot_table'], $src['resistances'], 'draft']
        );
        $srcSkills = Database::fetchAll('SELECT skill_key, use_chance FROM monster_skills WHERE monster_key = ?', [$sourceKey]);
        foreach ($srcSkills as $s) {
            Database::run(
                'INSERT IGNORE INTO monster_skills (monster_key, skill_key, use_chance) VALUES (?, ?, ?)',
                [$newKey, $s['skill_key'], $s['use_chance']]
            );
        }
        AuditRepository::log($actorId, 'monster.clone', $newKey, ['source' => $sourceKey], '');
        return ['ok' => true, 'monster' => self::findFull($newKey)];
    }

    // ─── AI Assignment ────────────────────────────────────────────────────────

    /**
     * Store AI behavior config in a JSON field on monster_templates (or a side file).
     * We store it in the loot_table JSON under a reserved "__ai" key to avoid schema change.
     * Actually, let's add it as extra data tracked via content versioning data.
     * For now we just accept the config and version it.
     */
    public static function assignAi(string $monsterKey, array $aiConfig, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey])) {
            return self::err('not_found', "Monster '$monsterKey' not found");
        }
        $latest = \Aethermoor\Repositories\ContentVersionRepository::latest('monster', $monsterKey);
        $data   = ($latest['data'] ?? []);
        $data['ai_config'] = $aiConfig;
        ContentVersioningService::draft('monster', $monsterKey, $data, $actorId, 'AI assignment');
        AuditRepository::log($actorId, 'monster.ai_assign', $monsterKey, $aiConfig, '');
        return ['ok' => true, 'monster_key' => $monsterKey, 'ai_config' => $aiConfig];
    }

    // ─── Skill Assignment ─────────────────────────────────────────────────────

    public static function assignSkill(string $monsterKey, string $skillKey, int $useChance, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey])) {
            return self::err('not_found', "Monster '$monsterKey' not found");
        }
        if (!Database::fetch('SELECT 1 FROM skill_templates WHERE skill_key = ? LIMIT 1', [$skillKey])) {
            return self::err('not_found', "Skill '$skillKey' not found");
        }
        $useChance = max(1, min(100, $useChance));
        Database::run(
            'INSERT INTO monster_skills (monster_key, skill_key, use_chance) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE use_chance = VALUES(use_chance)',
            [$monsterKey, $skillKey, $useChance]
        );
        AuditRepository::log($actorId, 'monster.skill_assign', $monsterKey,
            ['skill_key' => $skillKey, 'use_chance' => $useChance], '');
        return ['ok' => true, 'monster_key' => $monsterKey, 'skills' => self::skills($monsterKey)];
    }

    public static function removeSkill(string $monsterKey, string $skillKey, int $actorId): array
    {
        Database::run(
            'DELETE FROM monster_skills WHERE monster_key = ? AND skill_key = ?',
            [$monsterKey, $skillKey]
        );
        AuditRepository::log($actorId, 'monster.skill_remove', $monsterKey, ['skill_key' => $skillKey], '');
        return ['ok' => true, 'skills' => self::skills($monsterKey)];
    }

    // ─── Loot Assignment ──────────────────────────────────────────────────────

    public static function setLootTable(string $monsterKey, array $lootTable, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey])) {
            return self::err('not_found', "Monster '$monsterKey' not found");
        }
        Database::run(
            'UPDATE monster_templates SET loot_table = ? WHERE monster_key = ?',
            [json_encode($lootTable), $monsterKey]
        );
        AuditRepository::log($actorId, 'monster.loot_assign', $monsterKey, $lootTable, '');
        return ['ok' => true, 'monster_key' => $monsterKey, 'loot_table' => $lootTable];
    }

    // ─── Difficulty Scaling ───────────────────────────────────────────────────

    public static function scaleDifficulty(string $monsterKey, float $multiplier, int $actorId): array
    {
        $tpl = Database::fetch('SELECT * FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey]);
        if (!$tpl) {
            return self::err('not_found', "Monster '$monsterKey' not found");
        }
        $multiplier = max(0.1, min(10.0, $multiplier));
        $newHp      = (int)round((int)$tpl['max_hp'] * $multiplier);
        $newDamage  = (int)round((int)$tpl['damage'] * $multiplier);
        $newXp      = (int)round((int)$tpl['xp_reward'] * $multiplier);
        Database::run(
            'UPDATE monster_templates SET max_hp = ?, damage = ?, xp_reward = ? WHERE monster_key = ?',
            [$newHp, $newDamage, $newXp, $monsterKey]
        );
        AuditRepository::log($actorId, 'monster.scale', $monsterKey, ['multiplier' => $multiplier], '');
        return ['ok' => true, 'monster' => self::findFull($monsterKey)];
    }

    // ─── Boss Management ──────────────────────────────────────────────────────

    public static function configureBoss(string $monsterKey, array $bossConfig, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey])) {
            return self::err('not_found', "Monster '$monsterKey' not found");
        }
        $latest = \Aethermoor\Repositories\ContentVersionRepository::latest('monster', $monsterKey);
        $data   = ($latest['data'] ?? []);
        $data['boss_config'] = $bossConfig;
        ContentVersioningService::draft('monster', $monsterKey, $data, $actorId, 'Boss configuration');
        AuditRepository::log($actorId, 'monster.boss_config', $monsterKey, $bossConfig, '');
        return ['ok' => true, 'monster_key' => $monsterKey, 'boss_config' => $bossConfig];
    }

    // ─── Publish ──────────────────────────────────────────────────────────────

    public static function publish(string $monsterKey, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey])) {
            return self::err('not_found', "Monster '$monsterKey' not found");
        }
        Database::run("UPDATE monster_templates SET status = 'published' WHERE monster_key = ?", [$monsterKey]);
        AuditRepository::log($actorId, 'monster.publish', $monsterKey, [], '');
        return ['ok' => true, 'monster' => self::findFull($monsterKey)];
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private static function findFull(string $monsterKey): ?array
    {
        $tpl = Database::fetch('SELECT * FROM monster_templates WHERE monster_key = ? LIMIT 1', [$monsterKey]);
        if (!$tpl) {
            return null;
        }
        $tpl['skills'] = self::skills($monsterKey);
        foreach (['loot_table', 'resistances'] as $j) {
            if (isset($tpl[$j]) && is_string($tpl[$j])) {
                $tpl[$j] = json_decode($tpl[$j], true) ?? [];
            }
        }
        return $tpl;
    }

    private static function skills(string $monsterKey): array
    {
        return Database::fetchAll(
            'SELECT ms.*, st.name FROM monster_skills ms
             JOIN skill_templates st ON st.skill_key = ms.skill_key
             WHERE ms.monster_key = ?',
            [$monsterKey]
        );
    }

    private static function err(string $code, string $msg): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $msg];
    }
}
