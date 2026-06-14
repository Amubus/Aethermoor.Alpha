<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Snapshot-based version history for any content type. */
final class ContentVersionRepository
{
    /** Create a new version snapshot. Returns the new version id. */
    public static function create(
        string $contentType,
        string $contentKey,
        array  $data,
        string $status    = 'draft',
        ?int   $createdBy = null,
        ?string $notes    = null
    ): int {
        $row     = Database::fetch(
            'SELECT MAX(version_number) AS v FROM content_versions
             WHERE content_type = ? AND content_key = ?',
            [$contentType, $contentKey]
        );
        $version = (int)($row['v'] ?? 0) + 1;
        return Database::insert(
            'INSERT INTO content_versions
             (content_type, content_key, version_number, status, data_json, notes, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$contentType, $contentKey, $version, $status, json_encode($data), $notes, $createdBy]
        );
    }

    public static function find(int $id): ?array
    {
        $row = Database::fetch('SELECT * FROM content_versions WHERE id = ? LIMIT 1', [$id]);
        return $row ? self::decode($row) : null;
    }

    /** Latest version record for a given content item. */
    public static function latest(string $contentType, string $contentKey): ?array
    {
        $row = Database::fetch(
            'SELECT * FROM content_versions WHERE content_type = ? AND content_key = ?
             ORDER BY version_number DESC LIMIT 1',
            [$contentType, $contentKey]
        );
        return $row ? self::decode($row) : null;
    }

    /** Full version history (newest first). */
    public static function history(string $contentType, string $contentKey): array
    {
        $rows = Database::fetchAll(
            'SELECT * FROM content_versions WHERE content_type = ? AND content_key = ?
             ORDER BY version_number DESC',
            [$contentType, $contentKey]
        );
        return array_map([self::class, 'decode'], $rows);
    }

    /** List the latest version of every item of a content type, optionally filtered by status. */
    public static function listLatest(string $contentType, ?string $status = null, int $limit = 100, int $offset = 0): array
    {
        if ($status !== null) {
            $rows = Database::fetchAll(
                'SELECT cv.* FROM content_versions cv
                 INNER JOIN (
                   SELECT content_key, MAX(version_number) AS maxv
                   FROM content_versions WHERE content_type = ?
                   GROUP BY content_key
                 ) latest ON latest.content_key = cv.content_key
                   AND latest.maxv = cv.version_number
                 WHERE cv.content_type = ? AND cv.status = ?
                 ORDER BY cv.updated_at DESC LIMIT ? OFFSET ?',
                [$contentType, $contentType, $status, $limit, $offset]
            );
        } else {
            $rows = Database::fetchAll(
                'SELECT cv.* FROM content_versions cv
                 INNER JOIN (
                   SELECT content_key, MAX(version_number) AS maxv
                   FROM content_versions WHERE content_type = ?
                   GROUP BY content_key
                 ) latest ON latest.content_key = cv.content_key
                   AND latest.maxv = cv.version_number
                 WHERE cv.content_type = ?
                 ORDER BY cv.updated_at DESC LIMIT ? OFFSET ?',
                [$contentType, $contentType, $limit, $offset]
            );
        }
        return array_map([self::class, 'decode'], $rows);
    }

    /**
     * Transition a version to a new status.
     * Allowed transitions: draft→review, review→approved, approved→published, *→archived
     */
    public static function transition(int $id, string $newStatus, ?int $actorId = null): void
    {
        $set    = 'status = ?';
        $params = [$newStatus];

        if ($newStatus === 'review' && $actorId) {
            $set     .= ', reviewed_by = ?';
            $params[] = $actorId;
        } elseif ($newStatus === 'approved' && $actorId) {
            $set     .= ', approved_by = ?';
            $params[] = $actorId;
        } elseif ($newStatus === 'published') {
            $set .= ', published_at = NOW()';
            if ($actorId) {
                $set     .= ', approved_by = ?';
                $params[] = $actorId;
            }
        }
        $params[] = $id;
        Database::run("UPDATE content_versions SET $set WHERE id = ?", $params);
    }

    /** Valid workflow transitions. */
    public static function allowedTransitions(string $currentStatus): array
    {
        return match ($currentStatus) {
            'draft'     => ['review', 'archived'],
            'review'    => ['approved', 'draft', 'archived'],
            'approved'  => ['published', 'review', 'archived'],
            'published' => ['archived'],
            'archived'  => [],
            default     => [],
        };
    }

    private static function decode(array $row): array
    {
        if (isset($row['data_json']) && is_string($row['data_json'])) {
            $row['data'] = json_decode($row['data_json'], true) ?? [];
            unset($row['data_json']);
        }
        return $row;
    }
}
