<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

final class CharacterRepository
{
    public static function create(array $c): int
    {
        return Database::insert(
            'INSERT INTO characters
              (account_id, name, class_key, level, experience,
               strength, dexterity, intelligence, vitality,
               hp, max_hp, mana, max_mana, zone_key, pos_x, pos_y, gold)
             VALUES (:account_id, :name, :class_key, 1, 0,
               :strength, :dexterity, :intelligence, :vitality,
               :hp, :max_hp, :mana, :max_mana, :zone_key, :pos_x, :pos_y, 0)',
            $c
        );
    }

    public static function findById(int $id): ?array
    {
        return Database::fetch('SELECT * FROM characters WHERE id = ? LIMIT 1', [$id]);
    }

    /** Alias for findOwned — used by GameController and poll endpoints. */
    public static function find(int $id, int $accountId): ?array
    {
        return self::findOwned($id, $accountId);
    }

    /** Find by id AND owner — the authorization check for all character actions. */
    public static function findOwned(int $id, int $accountId): ?array
    {
        return Database::fetch(
            'SELECT * FROM characters WHERE id = ? AND account_id = ? LIMIT 1',
            [$id, $accountId]
        );
    }

    public static function listForAccount(int $accountId): array
    {
        return Database::fetchAll(
            'SELECT * FROM characters WHERE account_id = ? ORDER BY last_played DESC, id DESC',
            [$accountId]
        );
    }

    public static function nameExists(string $name): bool
    {
        return (bool)Database::fetch('SELECT id FROM characters WHERE name = ? LIMIT 1', [$name]);
    }

    public static function save(int $id, array $fields): void
    {
        $allowed = ['level','experience','strength','dexterity','intelligence','vitality',
                    'hp','max_hp','mana','max_mana','zone_key','pos_x','pos_y','gold','is_dead'];
        $set = [];
        $params = [];
        foreach ($fields as $k => $v) {
            if (in_array($k, $allowed, true)) {
                $set[] = "$k = ?";
                $params[] = $v;
            }
        }
        if (!$set) {
            return;
        }
        $params[] = $id;
        Database::run('UPDATE characters SET ' . implode(', ', $set) . ', last_played = NOW() WHERE id = ?', $params);
    }

    public static function delete(int $id, int $accountId): bool
    {
        $stmt = Database::run('DELETE FROM characters WHERE id = ? AND account_id = ?', [$id, $accountId]);
        return $stmt->rowCount() > 0;
    }
}
