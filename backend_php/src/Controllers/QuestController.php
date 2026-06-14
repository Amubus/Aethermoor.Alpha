<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\QuestRepository;

/**
 * Player-facing quest endpoints.
 *
 * GET  /api/quests                 — list quests available to the character
 * POST /api/quests/start           — accept a quest {character_id, quest_key}
 * POST /api/quests/progress        — update objective progress {character_id, quest_key, progress:{}}
 * POST /api/quests/complete        — turn in a completed quest {character_id, quest_key}
 */
final class QuestController
{
    /** GET /api/quests?character_id=N — list all quests with character progress overlay. */
    public function index(Request $req, ?array $auth = null): void
    {
        $char = $this->ownedChar($req->query['character_id'] ?? 0, $auth);

        $allQuests = QuestRepository::allQuests('published');
        $charQuests = QuestRepository::characterQuests((int)$char['id']);
        $progressMap = array_column($charQuests, null, 'quest_key');

        $out = array_map(static function (array $q) use ($progressMap, $char) {
            $prog = $progressMap[$q['quest_key']] ?? null;
            return [
                'quest_key'   => $q['quest_key'],
                'name'        => $q['name'],
                'description' => $q['description'],
                'level_min'   => (int)$q['level_min'],
                'giver_npc'   => $q['giver_npc_key'],
                'status'      => $prog['status'] ?? 'available',
                'progress'    => $prog ? (json_decode($prog['progress_json'] ?? '{}', true) ?? []) : [],
                'available'   => (int)$char['level'] >= (int)$q['level_min'],
            ];
        }, $allQuests);

        Response::ok(['quests' => $out]);
    }

    /** POST /api/quests/start {character_id, quest_key} */
    public function start(Request $req, ?array $auth = null): void
    {
        $char     = $this->ownedChar($req->input('character_id'), $auth);
        $questKey = (string)$req->input('quest_key');

        $quest = QuestRepository::findQuest($questKey);
        if (!$quest) {
            Response::error('quest_not_found', 'Unknown quest', 404);
        }
        if ((int)$char['level'] < (int)($quest['level_min'] ?? 1)) {
            Response::error('level_too_low', 'Character level too low for this quest', 409);
        }

        $existing = QuestRepository::characterQuestProgress((int)$char['id'], $questKey);
        if ($existing) {
            Response::error('already_started', 'Quest already started or completed', 409);
        }

        QuestRepository::startQuest((int)$char['id'], $questKey);
        Response::ok(['started' => $questKey]);
    }

    /** POST /api/quests/progress {character_id, quest_key, progress:{}} */
    public function progress(Request $req, ?array $auth = null): void
    {
        $char       = $this->ownedChar($req->input('character_id'), $auth);
        $questKey   = (string)$req->input('quest_key');
        $newProgress = $req->input('progress');

        if (!is_array($newProgress)) {
            Response::error('invalid_progress', 'progress must be an object', 422);
        }

        $existing = QuestRepository::characterQuestProgress((int)$char['id'], $questKey);
        if (!$existing || $existing['status'] !== 'active') {
            Response::error('quest_not_active', 'Quest is not active', 409);
        }

        $merged = array_merge(json_decode($existing['progress_json'] ?? '{}', true) ?? [], $newProgress);
        QuestRepository::updateQuestProgress((int)$char['id'], $questKey, $merged);
        Response::ok(['quest_key' => $questKey, 'progress' => $merged]);
    }

    /** POST /api/quests/complete {character_id, quest_key} */
    public function complete(Request $req, ?array $auth = null): void
    {
        $char     = $this->ownedChar($req->input('character_id'), $auth);
        $questKey = (string)$req->input('quest_key');

        $existing = QuestRepository::characterQuestProgress((int)$char['id'], $questKey);
        if (!$existing || $existing['status'] !== 'active') {
            Response::error('quest_not_active', 'Quest is not active', 409);
        }

        QuestRepository::completeQuest((int)$char['id'], $questKey);

        // Collect and return quest rewards for the client to display.
        $quest   = QuestRepository::findQuest($questKey);
        $rewards = $quest['rewards'] ?? [];

        Response::ok([
            'completed' => $questKey,
            'rewards'   => $rewards,
        ]);
    }

    private function ownedChar($characterId, ?array $auth): array
    {
        $char = CharacterRepository::findOwned((int)$characterId, (int)$auth['account_id']);
        if (!$char) {
            Response::error('not_found', 'Character not found', 404);
        }
        return $char;
    }
}
