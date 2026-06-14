<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Quest chains, quests, objectives, rewards, prerequisites, and character progress. */
final class QuestRepository
{
    // ─── Quest Chains ─────────────────────────────────────────────────────────

    public static function allChains(?string $status = null): array
    {
        if ($status) {
            return Database::fetchAll(
                'SELECT * FROM quest_chains WHERE status = ? ORDER BY name', [$status]
            );
        }
        return Database::fetchAll('SELECT * FROM quest_chains ORDER BY name');
    }

    public static function findChain(string $chainKey): ?array
    {
        $chain = Database::fetch('SELECT * FROM quest_chains WHERE chain_key = ? LIMIT 1', [$chainKey]);
        if ($chain) {
            $chain['quests'] = self::questsByChain($chainKey);
        }
        return $chain;
    }

    public static function createChain(array $data): int
    {
        return Database::insert(
            'INSERT INTO quest_chains (chain_key, name, description, status) VALUES (?, ?, ?, ?)',
            [$data['chain_key'], $data['name'], $data['description'] ?? null, $data['status'] ?? 'published']
        );
    }

    public static function updateChain(string $chainKey, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['name', 'description', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $chainKey;
        Database::run('UPDATE quest_chains SET ' . implode(', ', $fields) . ' WHERE chain_key = ?', $params);
    }

    public static function deleteChain(string $chainKey): void
    {
        Database::run('DELETE FROM quest_chains WHERE chain_key = ?', [$chainKey]);
    }

    // ─── Quests ───────────────────────────────────────────────────────────────

    public static function allQuests(?string $status = null, ?string $chainKey = null): array
    {
        $where  = [];
        $params = [];
        if ($status !== null) {
            $where[] = 'status = ?';
            $params[] = $status;
        }
        if ($chainKey !== null) {
            $where[] = 'chain_key = ?';
            $params[] = $chainKey;
        }
        $sql = 'SELECT * FROM quests';
        if ($where) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY chain_key, chain_order, name';
        return Database::fetchAll($sql, $params);
    }

    public static function questsByChain(string $chainKey): array
    {
        return Database::fetchAll(
            'SELECT * FROM quests WHERE chain_key = ? ORDER BY chain_order', [$chainKey]
        );
    }

    public static function findQuest(string $questKey): ?array
    {
        $quest = Database::fetch('SELECT * FROM quests WHERE quest_key = ? LIMIT 1', [$questKey]);
        if (!$quest) {
            return null;
        }
        $quest['objectives']    = self::objectives($questKey);
        $quest['rewards']       = self::rewards($questKey);
        $quest['prerequisites'] = self::prerequisites($questKey);
        if ($quest['data_json']) {
            $quest['data'] = json_decode((string)$quest['data_json'], true) ?? [];
            unset($quest['data_json']);
        }
        return $quest;
    }

    public static function createQuest(array $data): int
    {
        return Database::insert(
            'INSERT INTO quests
             (quest_key, chain_key, chain_order, name, description, level_min,
              giver_npc_key, turn_in_npc_key, status, data_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $data['quest_key'], $data['chain_key'] ?? null,
                (int)($data['chain_order'] ?? 0), $data['name'],
                $data['description'] ?? null, (int)($data['level_min'] ?? 1),
                $data['giver_npc_key'] ?? null, $data['turn_in_npc_key'] ?? null,
                $data['status'] ?? 'published',
                isset($data['data']) ? json_encode($data['data']) : null,
            ]
        );
    }

    public static function updateQuest(string $questKey, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['chain_key', 'chain_order', 'name', 'description', 'level_min',
                  'giver_npc_key', 'turn_in_npc_key', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (array_key_exists('data', $data)) {
            $fields[] = 'data_json = ?';
            $params[] = json_encode($data['data']);
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $questKey;
        Database::run('UPDATE quests SET ' . implode(', ', $fields) . ' WHERE quest_key = ?', $params);
    }

    public static function deleteQuest(string $questKey): void
    {
        Database::run('DELETE FROM quest_objectives   WHERE quest_key = ?', [$questKey]);
        Database::run('DELETE FROM quest_rewards      WHERE quest_key = ?', [$questKey]);
        Database::run('DELETE FROM quest_prerequisites WHERE quest_key = ?', [$questKey]);
        Database::run('DELETE FROM quests             WHERE quest_key = ?', [$questKey]);
    }

    // ─── Objectives ───────────────────────────────────────────────────────────

    public static function objectives(string $questKey): array
    {
        return Database::fetchAll(
            'SELECT * FROM quest_objectives WHERE quest_key = ? ORDER BY sort_order', [$questKey]
        );
    }

    public static function addObjective(string $questKey, array $data): int
    {
        return Database::insert(
            'INSERT INTO quest_objectives
             (quest_key, objective_type, target_key, target_count, description, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)',
            [
                $questKey, $data['objective_type'] ?? 'kill', $data['target_key'],
                (int)($data['target_count'] ?? 1), $data['description'] ?? '',
                (int)($data['sort_order'] ?? 0),
            ]
        );
    }

    public static function removeObjective(int $objectiveId): void
    {
        Database::run('DELETE FROM quest_objectives WHERE id = ?', [$objectiveId]);
    }

    // ─── Rewards ──────────────────────────────────────────────────────────────

    public static function rewards(string $questKey): array
    {
        return Database::fetchAll(
            'SELECT * FROM quest_rewards WHERE quest_key = ? ORDER BY reward_type', [$questKey]
        );
    }

    public static function addReward(string $questKey, array $data): int
    {
        return Database::insert(
            'INSERT INTO quest_rewards (quest_key, reward_type, target_key, quantity) VALUES (?, ?, ?, ?)',
            [$questKey, $data['reward_type'] ?? 'item', $data['target_key'] ?? null, (int)($data['quantity'] ?? 1)]
        );
    }

    public static function removeReward(int $rewardId): void
    {
        Database::run('DELETE FROM quest_rewards WHERE id = ?', [$rewardId]);
    }

    // ─── Prerequisites ────────────────────────────────────────────────────────

    public static function prerequisites(string $questKey): array
    {
        return Database::fetchAll(
            'SELECT required_quest_key FROM quest_prerequisites WHERE quest_key = ?', [$questKey]
        );
    }

    public static function addPrerequisite(string $questKey, string $requiredQuestKey): void
    {
        Database::run(
            'INSERT IGNORE INTO quest_prerequisites (quest_key, required_quest_key) VALUES (?, ?)',
            [$questKey, $requiredQuestKey]
        );
    }

    public static function removePrerequisite(string $questKey, string $requiredQuestKey): void
    {
        Database::run(
            'DELETE FROM quest_prerequisites WHERE quest_key = ? AND required_quest_key = ?',
            [$questKey, $requiredQuestKey]
        );
    }

    // ─── Character quest progress ─────────────────────────────────────────────

    public static function characterQuests(int $characterId, ?string $status = null): array
    {
        if ($status) {
            return Database::fetchAll(
                'SELECT cq.*, q.name, q.description FROM character_quests cq
                 JOIN quests q ON q.quest_key = cq.quest_key
                 WHERE cq.character_id = ? AND cq.status = ? ORDER BY cq.started_at DESC',
                [$characterId, $status]
            );
        }
        return Database::fetchAll(
            'SELECT cq.*, q.name, q.description FROM character_quests cq
             JOIN quests q ON q.quest_key = cq.quest_key
             WHERE cq.character_id = ? ORDER BY cq.started_at DESC',
            [$characterId]
        );
    }

    public static function characterQuestProgress(int $characterId, string $questKey): ?array
    {
        $row = Database::fetch(
            'SELECT * FROM character_quests WHERE character_id = ? AND quest_key = ? LIMIT 1',
            [$characterId, $questKey]
        );
        if ($row && is_string($row['progress_json'])) {
            $row['progress'] = json_decode($row['progress_json'], true) ?? [];
            unset($row['progress_json']);
        }
        return $row;
    }

    public static function startQuest(int $characterId, string $questKey): void
    {
        Database::run(
            'INSERT IGNORE INTO character_quests (character_id, quest_key, status) VALUES (?, ?, ?)',
            [$characterId, $questKey, 'active']
        );
    }

    public static function updateQuestProgress(int $characterId, string $questKey, array $progress): void
    {
        Database::run(
            'UPDATE character_quests SET progress_json = ? WHERE character_id = ? AND quest_key = ?',
            [json_encode($progress), $characterId, $questKey]
        );
    }

    public static function completeQuest(int $characterId, string $questKey): void
    {
        Database::run(
            "UPDATE character_quests SET status = 'completed', completed_at = NOW()
             WHERE character_id = ? AND quest_key = ?",
            [$characterId, $questKey]
        );
    }
}
