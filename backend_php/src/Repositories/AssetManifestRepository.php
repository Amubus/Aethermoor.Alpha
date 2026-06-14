<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Persistence layer for the asset_manifest table. */
final class AssetManifestRepository
{
    public static function upsert(array $fields): int
    {
        // Insert or update on (asset_type, content_key) unique key
        $existing = self::findByKey($fields['asset_type'], $fields['content_key']);
        if ($existing) {
            Database::run(
                'UPDATE asset_manifest
                    SET draft_id = ?, relative_path = ?, file_size = ?,
                        width = ?, height = ?, format = ?, checksum = ?,
                        published_by = ?, published_at = NOW(), is_active = 1,
                        asset_metadata = ?
                  WHERE id = ?',
                [
                    $fields['draft_id'],
                    $fields['relative_path'],
                    $fields['file_size']      ?? 0,
                    $fields['width']          ?? 0,
                    $fields['height']         ?? 0,
                    $fields['format']         ?? 'png',
                    $fields['checksum']       ?? null,
                    $fields['published_by']   ?? 0,
                    isset($fields['asset_metadata']) ? json_encode($fields['asset_metadata']) : null,
                    $existing['id'],
                ]
            );
            return $existing['id'];
        }

        return Database::insert(
            'INSERT INTO asset_manifest
               (asset_type, content_key, draft_id, relative_path, file_size,
                width, height, format, checksum, published_by, is_active, asset_metadata)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)',
            [
                $fields['asset_type'],
                $fields['content_key'],
                $fields['draft_id'],
                $fields['relative_path'],
                $fields['file_size']      ?? 0,
                $fields['width']          ?? 0,
                $fields['height']         ?? 0,
                $fields['format']         ?? 'png',
                $fields['checksum']       ?? null,
                $fields['published_by']   ?? 0,
                isset($fields['asset_metadata']) ? json_encode($fields['asset_metadata']) : null,
            ]
        );
    }

    public static function findByKey(string $assetType, string $contentKey): ?array
    {
        $row = Database::fetch(
            'SELECT m.*, a.username AS published_by_username
               FROM asset_manifest m
               LEFT JOIN accounts a ON a.id = m.published_by
              WHERE m.asset_type = ? AND m.content_key = ? AND m.is_active = 1 LIMIT 1',
            [$assetType, $contentKey]
        );
        return $row ? self::decode($row) : null;
    }

    public static function deactivate(string $assetType, string $contentKey): void
    {
        Database::run(
            'UPDATE asset_manifest SET is_active = 0 WHERE asset_type = ? AND content_key = ?',
            [$assetType, $contentKey]
        );
    }

    public static function listActive(?string $assetType = null, int $limit = 200): array
    {
        $where  = ['m.is_active = 1'];
        $params = [];
        if ($assetType) { $where[] = 'm.asset_type = ?'; $params[] = $assetType; }
        $params[] = $limit;
        return Database::fetchAll(
            'SELECT m.*, a.username AS published_by_username
               FROM asset_manifest m
               LEFT JOIN accounts a ON a.id = m.published_by
              WHERE ' . implode(' AND ', $where) . '
              ORDER BY m.asset_type, m.content_key LIMIT ?',
            $params
        );
    }

    public static function exportManifest(): array
    {
        $rows   = self::listActive(null, 10000);
        $result = [];
        foreach ($rows as $row) {
            $result[$row['asset_type']][$row['content_key']] = [
                'path'         => $row['relative_path'],
                'checksum'     => $row['checksum'],
                'width'        => (int)$row['width'],
                'height'       => (int)$row['height'],
                'format'       => $row['format'],
                'published_at' => $row['published_at'],
            ];
        }
        return $result;
    }

    private static function decode(array $row): array
    {
        if (isset($row['asset_metadata']) && is_string($row['asset_metadata'])) {
            $row['asset_metadata'] = json_decode($row['asset_metadata'], true) ?? [];
        }
        return $row;
    }
}
