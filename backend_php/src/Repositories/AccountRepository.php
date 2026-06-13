<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

final class AccountRepository
{
    public static function findByUsername(string $username): ?array
    {
        return Database::fetch('SELECT * FROM accounts WHERE username = ? LIMIT 1', [$username]);
    }

    public static function findByEmail(string $email): ?array
    {
        return Database::fetch('SELECT * FROM accounts WHERE email = ? LIMIT 1', [$email]);
    }

    public static function findById(int $id): ?array
    {
        return Database::fetch('SELECT * FROM accounts WHERE id = ? LIMIT 1', [$id]);
    }

    public static function create(string $username, string $email, string $passwordHash, bool $isAdmin = false, int $adminLevel = 0): int
    {
        return Database::insert(
            'INSERT INTO accounts (username, email, password_hash, is_admin, admin_level)
             VALUES (?, ?, ?, ?, ?)',
            [$username, $email, $passwordHash, $isAdmin ? 1 : 0, $adminLevel]
        );
    }

    public static function touchLogin(int $id): void
    {
        Database::run('UPDATE accounts SET last_login = NOW() WHERE id = ?', [$id]);
    }

    public static function setAdminLevel(int $id, int $level): void
    {
        Database::run('UPDATE accounts SET admin_level = ?, is_admin = ? WHERE id = ?',
            [$level, $level > 0 ? 1 : 0, $id]);
    }

    public static function all(int $limit = 100, int $offset = 0): array
    {
        return Database::fetchAll(
            'SELECT id, username, email, admin_level, is_active, created_at, last_login
             FROM accounts ORDER BY id DESC LIMIT ? OFFSET ?',
            [$limit, $offset]
        );
    }
}
