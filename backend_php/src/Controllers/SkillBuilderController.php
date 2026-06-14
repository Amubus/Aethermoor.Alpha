<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Services\SkillBuilderService;

/** Skill builder: CRUD, effects, scaling, cooldown, resource costs. */
final class SkillBuilderController
{
    public function list(Request $req, ?array $auth = null): void
    {
        $status = $req->input('status', '');
        $sql    = 'SELECT skill_key, name, tags, mana_cost, cooldown_seconds,
                          damage_effectiveness, element, max_level, required_level, status
                   FROM skill_templates';
        $params = [];
        if ($status) {
            $sql   .= ' WHERE status = ?';
            $params[] = $status;
        }
        $sql .= ' ORDER BY required_level, name';
        Response::ok(['skills' => Database::fetchAll($sql, $params)]);
    }

    public function show(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        $tpl = Database::fetch('SELECT * FROM skill_templates WHERE skill_key = ? LIMIT 1', [$key]);
        if (!$tpl) {
            Response::error('not_found', "Skill '$key' not found", 404);
        }
        if (isset($tpl['tags'])) {
            $tpl['tags_array'] = array_values(array_filter(explode(',', (string)$tpl['tags'])));
        }
        Response::ok(['skill' => $tpl]);
    }

    public function create(Request $req, ?array $auth = null): void
    {
        $result = SkillBuilderService::create($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['skill' => $result['skill']]);
    }

    public function update(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = SkillBuilderService::update($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['skill' => $result['skill']]);
    }

    public function delete(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = SkillBuilderService::delete($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    public function publish(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = SkillBuilderService::publish($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['skill' => $result['skill']]);
    }

    public function setEffects(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $tags   = $req->input('tags', []);
        if (!is_array($tags)) {
            $tags = explode(',', (string)$tags);
        }
        $element = $req->input('element');
        $dmgEff  = (float)$req->input('damage_effectiveness', 100.0);
        $result  = SkillBuilderService::setEffects($key, $tags, $element ?: null, $dmgEff, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['skill' => $result['skill']]);
    }

    public function setScaling(Request $req, ?array $auth = null): void
    {
        $key     = $req->params['key'] ?? '';
        $scaling = $req->input('scaling', []);
        if (!is_array($scaling)) {
            Response::error('validation_failed', 'scaling must be an array', 422);
        }
        $result = SkillBuilderService::setScaling($key, $scaling, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    public function setCooldown(Request $req, ?array $auth = null): void
    {
        $key     = $req->params['key'] ?? '';
        $seconds = (int)$req->input('cooldown_seconds', 0);
        $result  = SkillBuilderService::setCooldown($key, $seconds, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['skill' => $result['skill']]);
    }

    public function setManaCost(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $mana   = (int)$req->input('mana_cost', 0);
        $result = SkillBuilderService::setManaCost($key, $mana, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['skill' => $result['skill']]);
    }
}
