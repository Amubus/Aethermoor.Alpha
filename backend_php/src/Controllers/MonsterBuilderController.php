<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Services\MonsterBuilderService;

/** Monster builder: CRUD, AI/skill/loot assignment, difficulty scaling, boss config. */
final class MonsterBuilderController
{
    public function list(Request $req, ?array $auth = null): void
    {
        $status = $req->input('status', '');
        $sql    = 'SELECT monster_key, name, level, max_hp, damage, armor, xp_reward, gold_reward, status
                   FROM monster_templates';
        $params = [];
        if ($status) {
            $sql   .= ' WHERE status = ?';
            $params[] = $status;
        }
        $sql .= ' ORDER BY level, name';
        Response::ok(['monsters' => Database::fetchAll($sql, $params)]);
    }

    public function show(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        $tpl = Database::fetch('SELECT * FROM monster_templates WHERE monster_key = ? LIMIT 1', [$key]);
        if (!$tpl) {
            Response::error('not_found', "Monster '$key' not found", 404);
        }
        foreach (['loot_table', 'resistances'] as $j) {
            if (isset($tpl[$j]) && is_string($tpl[$j])) {
                $tpl[$j] = json_decode($tpl[$j], true) ?? [];
            }
        }
        $tpl['skills'] = Database::fetchAll(
            'SELECT ms.*, st.name FROM monster_skills ms
             JOIN skill_templates st ON st.skill_key = ms.skill_key
             WHERE ms.monster_key = ?',
            [$key]
        );
        Response::ok(['monster' => $tpl]);
    }

    public function create(Request $req, ?array $auth = null): void
    {
        $result = MonsterBuilderService::create($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['monster' => $result['monster']]);
    }

    public function update(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = MonsterBuilderService::update($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['monster' => $result['monster']]);
    }

    public function delete(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = MonsterBuilderService::delete($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    public function clone(Request $req, ?array $auth = null): void
    {
        $key     = $req->params['key'] ?? '';
        $newKey  = $req->input('new_key', '');
        $newName = $req->input('new_name', '');
        if (!$newKey || !$newName) {
            Response::error('validation_failed', 'new_key and new_name are required', 422);
        }
        $result = MonsterBuilderService::clone($key, $newKey, $newName, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['monster' => $result['monster']]);
    }

    public function publish(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = MonsterBuilderService::publish($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['monster' => $result['monster']]);
    }

    public function assignAi(Request $req, ?array $auth = null): void
    {
        $key      = $req->params['key'] ?? '';
        $aiConfig = $req->input('ai_config', []);
        if (!is_array($aiConfig)) {
            $aiConfig = (array)json_decode($aiConfig, true);
        }
        $result = MonsterBuilderService::assignAi($key, $aiConfig, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    public function listSkills(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $skills = Database::fetchAll(
            'SELECT ms.*, st.name FROM monster_skills ms
             JOIN skill_templates st ON st.skill_key = ms.skill_key
             WHERE ms.monster_key = ?',
            [$key]
        );
        Response::ok(['monster_key' => $key, 'skills' => $skills]);
    }

    public function assignSkill(Request $req, ?array $auth = null): void
    {
        $key       = $req->params['key'] ?? '';
        $skillKey  = $req->input('skill_key', '');
        $useChance = (int)$req->input('use_chance', 30);
        if (!$skillKey) {
            Response::error('validation_failed', 'skill_key is required', 422);
        }
        $result = MonsterBuilderService::assignSkill($key, $skillKey, $useChance, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    public function removeSkill(Request $req, ?array $auth = null): void
    {
        $key      = $req->params['key'] ?? '';
        $skillKey = $req->params['skill_key'] ?? '';
        $result   = MonsterBuilderService::removeSkill($key, $skillKey, (int)$auth['account_id']);
        Response::ok($result);
    }

    public function setLootTable(Request $req, ?array $auth = null): void
    {
        $key       = $req->params['key'] ?? '';
        $lootTable = $req->input('loot_table', []);
        if (!is_array($lootTable)) {
            $lootTable = (array)json_decode((string)$lootTable, true);
        }
        $result = MonsterBuilderService::setLootTable($key, $lootTable, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    public function scaleDifficulty(Request $req, ?array $auth = null): void
    {
        $key        = $req->params['key'] ?? '';
        $multiplier = (float)$req->input('multiplier', 1.0);
        $result     = MonsterBuilderService::scaleDifficulty($key, $multiplier, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['monster' => $result['monster']]);
    }

    public function configureBoss(Request $req, ?array $auth = null): void
    {
        $key        = $req->params['key'] ?? '';
        $bossConfig = $req->input('boss_config', []);
        if (!is_array($bossConfig)) {
            $bossConfig = (array)json_decode((string)$bossConfig, true);
        }
        $result = MonsterBuilderService::configureBoss($key, $bossConfig, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }
}
