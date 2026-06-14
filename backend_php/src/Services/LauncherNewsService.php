<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;

/** CRUD for the launcher_news table. */
final class LauncherNewsService
{
    public static function latest(int $limit = 5): array
    {
        return Database::fetchAll(
            'SELECT id, title, body, category, published_at, pinned
               FROM launcher_news
              WHERE is_published = 1
              ORDER BY pinned DESC, published_at DESC LIMIT ?',
            [$limit]
        );
    }

    public static function list(bool $includeUnpublished = false, int $limit = 50): array
    {
        $where  = $includeUnpublished ? '1=1' : 'is_published = 1';
        return Database::fetchAll(
            "SELECT n.*, a.username AS author_username
               FROM launcher_news n
               LEFT JOIN accounts a ON a.id = n.author_id
              WHERE $where
              ORDER BY n.pinned DESC, n.created_at DESC LIMIT ?",
            [$limit]
        );
    }

    public static function find(int $id): ?array
    {
        return Database::fetch('SELECT * FROM launcher_news WHERE id = ? LIMIT 1', [$id]) ?: null;
    }

    public static function create(array $fields, int $authorId): int
    {
        return Database::insert(
            'INSERT INTO launcher_news (title, body, category, is_published, published_at, pinned, author_id)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                $fields['title'],
                $fields['body'],
                $fields['category']     ?? 'news',
                (int)($fields['is_published'] ?? 0),
                !empty($fields['is_published']) ? date('Y-m-d H:i:s') : null,
                (int)($fields['pinned'] ?? 0),
                $authorId,
            ]
        );
    }

    public static function update(int $id, array $fields): void
    {
        $sets = []; $params = [];
        foreach (['title', 'body', 'category', 'pinned'] as $f) {
            if (array_key_exists($f, $fields)) { $sets[] = "$f = ?"; $params[] = $fields[$f]; }
        }
        if (isset($fields['is_published'])) {
            $sets[]   = 'is_published = ?';
            $params[] = (int)$fields['is_published'];
            if ($fields['is_published'] && empty($fields['published_at'])) {
                $sets[]   = 'published_at = NOW()';
            }
        }
        if (empty($sets)) { return; }
        $params[] = $id;
        Database::run('UPDATE launcher_news SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
    }

    public static function delete(int $id): void
    {
        Database::run('DELETE FROM launcher_news WHERE id = ?', [$id]);
    }
}
