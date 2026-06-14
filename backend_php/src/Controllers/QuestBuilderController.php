<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\QuestRepository;
use Aethermoor\Services\QuestBuilderService;

/** Quest builder: chains, quests, objectives, rewards, prerequisites. */
final class QuestBuilderController
{
    // ─── Quest Chains ─────────────────────────────────────────────────────────

    public function listChains(Request $req, ?array $auth = null): void
    {
        Response::ok(['chains' => QuestRepository::allChains($req->input('status'))]);
    }

    public function createChain(Request $req, ?array $auth = null): void
    {
        $result = QuestBuilderService::createChain($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['chain' => $result['chain']]);
    }

    public function showChain(Request $req, ?array $auth = null): void
    {
        $key   = $req->params['key'] ?? '';
        $chain = QuestRepository::findChain($key);
        if (!$chain) {
            Response::error('not_found', "Quest chain '$key' not found", 404);
        }
        Response::ok(['chain' => $chain]);
    }

    public function updateChain(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = QuestBuilderService::updateChain($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['chain' => $result['chain']]);
    }

    public function deleteChain(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = QuestBuilderService::deleteChain($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 404);
        }
        Response::ok($result);
    }

    // ─── Quests ───────────────────────────────────────────────────────────────

    public function listQuests(Request $req, ?array $auth = null): void
    {
        $status   = $req->input('status');
        $chainKey = $req->input('chain_key');
        Response::ok(['quests' => QuestRepository::allQuests($status, $chainKey)]);
    }

    public function createQuest(Request $req, ?array $auth = null): void
    {
        $result = QuestBuilderService::createQuest($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['quest' => $result['quest']]);
    }

    public function showQuest(Request $req, ?array $auth = null): void
    {
        $key   = $req->params['key'] ?? '';
        $quest = QuestRepository::findQuest($key);
        if (!$quest) {
            Response::error('not_found', "Quest '$key' not found", 404);
        }
        Response::ok(['quest' => $quest]);
    }

    public function updateQuest(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = QuestBuilderService::updateQuest($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['quest' => $result['quest']]);
    }

    public function deleteQuest(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = QuestBuilderService::deleteQuest($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 404);
        }
        Response::ok($result);
    }

    public function publishQuest(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = QuestBuilderService::publishQuest($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['quest' => $result['quest']]);
    }

    // ─── Objectives ───────────────────────────────────────────────────────────

    public function listObjectives(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        Response::ok(['objectives' => QuestRepository::objectives($key)]);
    }

    public function addObjective(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = QuestBuilderService::addObjective($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created($result);
    }

    public function removeObjective(Request $req, ?array $auth = null): void
    {
        $key         = $req->params['key'] ?? '';
        $objectiveId = (int)($req->params['id'] ?? 0);
        $result      = QuestBuilderService::removeObjective($key, $objectiveId, (int)$auth['account_id']);
        Response::ok($result);
    }

    // ─── Rewards ──────────────────────────────────────────────────────────────

    public function listRewards(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        Response::ok(['rewards' => QuestRepository::rewards($key)]);
    }

    public function addReward(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = QuestBuilderService::addReward($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created($result);
    }

    public function removeReward(Request $req, ?array $auth = null): void
    {
        $key      = $req->params['key'] ?? '';
        $rewardId = (int)($req->params['id'] ?? 0);
        $result   = QuestBuilderService::removeReward($key, $rewardId, (int)$auth['account_id']);
        Response::ok($result);
    }

    // ─── Prerequisites ────────────────────────────────────────────────────────

    public function listPrerequisites(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        Response::ok(['prerequisites' => QuestRepository::prerequisites($key)]);
    }

    public function addPrerequisite(Request $req, ?array $auth = null): void
    {
        $key         = $req->params['key'] ?? '';
        $requiredKey = $req->input('required_quest_key', '');
        if (!$requiredKey) {
            Response::error('validation_failed', 'required_quest_key is required', 422);
        }
        $result = QuestBuilderService::addPrerequisite($key, $requiredKey, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    public function removePrerequisite(Request $req, ?array $auth = null): void
    {
        $key         = $req->params['key'] ?? '';
        $requiredKey = $req->params['req_key'] ?? '';
        $result      = QuestBuilderService::removePrerequisite($key, $requiredKey, (int)$auth['account_id']);
        Response::ok($result);
    }
}
