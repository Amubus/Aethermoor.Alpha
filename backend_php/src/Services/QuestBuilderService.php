<?php
namespace Aethermoor\Services;

use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\QuestRepository;

/** Quest chain, quest, objective, reward, and prerequisite management. */
final class QuestBuilderService
{
    private const OBJECTIVE_TYPES = ['kill', 'collect', 'talk', 'reach', 'escort'];
    private const REWARD_TYPES    = ['item', 'xp', 'gold', 'faction_rep'];

    // ─── Quest Chains ─────────────────────────────────────────────────────────

    public static function createChain(array $data, int $actorId): array
    {
        if (empty($data['chain_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'chain_key and name are required');
        }
        if (QuestRepository::findChain($data['chain_key'])) {
            return self::err('duplicate_key', "Chain '{$data['chain_key']}' already exists");
        }
        $id = QuestRepository::createChain($data);
        AuditRepository::log($actorId, 'quest_chain.create', $data['chain_key'], ['id' => $id], '');
        return ['ok' => true, 'chain' => QuestRepository::findChain($data['chain_key'])];
    }

    public static function updateChain(string $chainKey, array $data, int $actorId): array
    {
        if (!QuestRepository::findChain($chainKey)) {
            return self::err('not_found', "Chain '$chainKey' not found");
        }
        QuestRepository::updateChain($chainKey, $data);
        AuditRepository::log($actorId, 'quest_chain.update', $chainKey, $data, '');
        return ['ok' => true, 'chain' => QuestRepository::findChain($chainKey)];
    }

    public static function deleteChain(string $chainKey, int $actorId): array
    {
        if (!QuestRepository::findChain($chainKey)) {
            return self::err('not_found', "Chain '$chainKey' not found");
        }
        QuestRepository::deleteChain($chainKey);
        AuditRepository::log($actorId, 'quest_chain.delete', $chainKey, [], '');
        return ['ok' => true, 'deleted' => $chainKey];
    }

    // ─── Quests ───────────────────────────────────────────────────────────────

    public static function createQuest(array $data, int $actorId): array
    {
        if (empty($data['quest_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'quest_key and name are required');
        }
        if (QuestRepository::findQuest($data['quest_key'])) {
            return self::err('duplicate_key', "Quest '{$data['quest_key']}' already exists");
        }
        $id = QuestRepository::createQuest($data);
        ContentVersioningService::draft('quest', $data['quest_key'], $data, $actorId, 'Initial creation');
        AuditRepository::log($actorId, 'quest.create', $data['quest_key'], ['id' => $id], '');
        return ['ok' => true, 'quest' => QuestRepository::findQuest($data['quest_key'])];
    }

    public static function updateQuest(string $questKey, array $data, int $actorId): array
    {
        if (!QuestRepository::findQuest($questKey)) {
            return self::err('not_found', "Quest '$questKey' not found");
        }
        QuestRepository::updateQuest($questKey, $data);
        AuditRepository::log($actorId, 'quest.update', $questKey, $data, '');
        return ['ok' => true, 'quest' => QuestRepository::findQuest($questKey)];
    }

    public static function deleteQuest(string $questKey, int $actorId): array
    {
        if (!QuestRepository::findQuest($questKey)) {
            return self::err('not_found', "Quest '$questKey' not found");
        }
        QuestRepository::deleteQuest($questKey);
        AuditRepository::log($actorId, 'quest.delete', $questKey, [], '');
        return ['ok' => true, 'deleted' => $questKey];
    }

    public static function publishQuest(string $questKey, int $actorId): array
    {
        if (!QuestRepository::findQuest($questKey)) {
            return self::err('not_found', "Quest '$questKey' not found");
        }
        QuestRepository::updateQuest($questKey, ['status' => 'published']);
        AuditRepository::log($actorId, 'quest.publish', $questKey, [], '');
        return ['ok' => true, 'quest' => QuestRepository::findQuest($questKey)];
    }

    // ─── Objectives ───────────────────────────────────────────────────────────

    public static function addObjective(string $questKey, array $data, int $actorId): array
    {
        if (!QuestRepository::findQuest($questKey)) {
            return self::err('not_found', "Quest '$questKey' not found");
        }
        if (empty($data['target_key'])) {
            return self::err('validation_failed', 'target_key is required');
        }
        if (isset($data['objective_type']) && !in_array($data['objective_type'], self::OBJECTIVE_TYPES, true)) {
            return self::err('invalid_type', 'Valid objective types: ' . implode(', ', self::OBJECTIVE_TYPES));
        }
        $id = QuestRepository::addObjective($questKey, $data);
        AuditRepository::log($actorId, 'quest.objective.add', $questKey, ['id' => $id], '');
        return ['ok' => true, 'objective_id' => $id, 'objectives' => QuestRepository::objectives($questKey)];
    }

    public static function removeObjective(string $questKey, int $objectiveId, int $actorId): array
    {
        QuestRepository::removeObjective($objectiveId);
        AuditRepository::log($actorId, 'quest.objective.remove', $questKey, ['id' => $objectiveId], '');
        return ['ok' => true, 'objectives' => QuestRepository::objectives($questKey)];
    }

    // ─── Rewards ──────────────────────────────────────────────────────────────

    public static function addReward(string $questKey, array $data, int $actorId): array
    {
        if (!QuestRepository::findQuest($questKey)) {
            return self::err('not_found', "Quest '$questKey' not found");
        }
        if (isset($data['reward_type']) && !in_array($data['reward_type'], self::REWARD_TYPES, true)) {
            return self::err('invalid_type', 'Valid reward types: ' . implode(', ', self::REWARD_TYPES));
        }
        $id = QuestRepository::addReward($questKey, $data);
        AuditRepository::log($actorId, 'quest.reward.add', $questKey, ['id' => $id], '');
        return ['ok' => true, 'reward_id' => $id, 'rewards' => QuestRepository::rewards($questKey)];
    }

    public static function removeReward(string $questKey, int $rewardId, int $actorId): array
    {
        QuestRepository::removeReward($rewardId);
        AuditRepository::log($actorId, 'quest.reward.remove', $questKey, ['id' => $rewardId], '');
        return ['ok' => true, 'rewards' => QuestRepository::rewards($questKey)];
    }

    // ─── Prerequisites ────────────────────────────────────────────────────────

    public static function addPrerequisite(string $questKey, string $requiredKey, int $actorId): array
    {
        if (!QuestRepository::findQuest($questKey)) {
            return self::err('not_found', "Quest '$questKey' not found");
        }
        if (!QuestRepository::findQuest($requiredKey)) {
            return self::err('not_found', "Required quest '$requiredKey' not found");
        }
        if ($questKey === $requiredKey) {
            return self::err('invalid_prerequisite', 'A quest cannot require itself');
        }
        QuestRepository::addPrerequisite($questKey, $requiredKey);
        AuditRepository::log($actorId, 'quest.prereq.add', $questKey, ['required' => $requiredKey], '');
        return ['ok' => true, 'prerequisites' => QuestRepository::prerequisites($questKey)];
    }

    public static function removePrerequisite(string $questKey, string $requiredKey, int $actorId): array
    {
        QuestRepository::removePrerequisite($questKey, $requiredKey);
        AuditRepository::log($actorId, 'quest.prereq.remove', $questKey, ['required' => $requiredKey], '');
        return ['ok' => true, 'prerequisites' => QuestRepository::prerequisites($questKey)];
    }

    private static function err(string $code, string $msg): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $msg];
    }
}
