<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Client version management for the publishing pipeline. */
final class ClientVersionRepository
{
    public static function all(?string $status = null, int $limit = 50): array
    {
        if ($status) {
            $rows = Database::fetchAll(
                'SELECT id, version_string, version_type, status, published_at, created_at
                 FROM client_versions WHERE status = ? ORDER BY created_at DESC LIMIT ?',
                [$status, $limit]
            );
        } else {
            $rows = Database::fetchAll(
                'SELECT id, version_string, version_type, status, published_at, created_at
                 FROM client_versions ORDER BY created_at DESC LIMIT ?',
                [$limit]
            );
        }
        return $rows;
    }

    public static function find(int $id): ?array
    {
        $row = Database::fetch('SELECT * FROM client_versions WHERE id = ? LIMIT 1', [$id]);
        return $row ? self::decode($row) : null;
    }

    public static function findByVersion(string $versionString): ?array
    {
        $row = Database::fetch(
            'SELECT * FROM client_versions WHERE version_string = ? LIMIT 1', [$versionString]
        );
        return $row ? self::decode($row) : null;
    }

    public static function latestPublished(): ?array
    {
        $row = Database::fetch(
            "SELECT * FROM client_versions WHERE status = 'published' ORDER BY published_at DESC LIMIT 1"
        );
        return $row ? self::decode($row) : null;
    }

    public static function create(string $versionString, string $versionType = 'minor', ?int $createdBy = null): int
    {
        return Database::insert(
            'INSERT INTO client_versions (version_string, version_type, status, created_by) VALUES (?, ?, ?, ?)',
            [$versionString, $versionType, 'draft', $createdBy]
        );
    }

    public static function update(int $id, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['version_string', 'version_type', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        foreach (['manifest', 'patch_notes', 'assets'] as $key) {
            if (array_key_exists($key, $data)) {
                $col = match ($key) {
                    'manifest'    => 'manifest_json',
                    'patch_notes' => 'patch_notes_md',
                    'assets'      => 'assets_json',
                };
                $fields[] = "$col = ?";
                $params[] = is_array($data[$key]) ? json_encode($data[$key]) : $data[$key];
            }
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $id;
        Database::run('UPDATE client_versions SET ' . implode(', ', $fields) . ' WHERE id = ?', $params);
    }

    public static function publish(int $id): void
    {
        Database::run(
            "UPDATE client_versions SET status = 'published', published_at = NOW() WHERE id = ?", [$id]
        );
    }

    public static function delete(int $id): void
    {
        Database::run("DELETE FROM client_versions WHERE id = ? AND status = 'draft'", [$id]);
    }

    private static function decode(array $row): array
    {
        foreach (['manifest_json', 'assets_json'] as $col) {
            $key = str_replace('_json', '', $col);
            if (isset($row[$col]) && is_string($row[$col])) {
                $row[$key] = json_decode($row[$col], true) ?? [];
                unset($row[$col]);
            }
        }
        return $row;
    }
}
