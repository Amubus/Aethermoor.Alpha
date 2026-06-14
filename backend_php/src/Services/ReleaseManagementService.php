<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;

/**
 * Manages the launcher_releases table.
 * Wraps and extends the Phase 3 client_versions system with
 * launcher-specific metadata (mandatory updates, installer URLs, etc).
 */
final class ReleaseManagementService
{
    public static function latestPublished(): ?array
    {
        $rows = Database::fetchAll(
            'SELECT * FROM launcher_releases WHERE is_published = 1 ORDER BY published_at DESC LIMIT 1'
        );
        return $rows[0] ?? null;
    }

    public static function list(bool $includeUnpublished = true, int $limit = 50): array
    {
        $where = $includeUnpublished ? '1=1' : 'is_published = 1';
        return Database::fetchAll(
            "SELECT r.*, a.username AS published_by_username
               FROM launcher_releases r
               LEFT JOIN accounts a ON a.id = r.published_by
              WHERE $where
              ORDER BY r.published_at DESC, r.created_at DESC LIMIT ?",
            [$limit]
        );
    }

    public static function find(int $id): ?array
    {
        return Database::fetch('SELECT * FROM launcher_releases WHERE id = ? LIMIT 1', [$id]) ?: null;
    }

    public static function findByVersion(string $version): ?array
    {
        return Database::fetch(
            'SELECT * FROM launcher_releases WHERE version_string = ? LIMIT 1',
            [$version]
        ) ?: null;
    }

    public static function create(array $fields): int
    {
        if (!self::validSemver($fields['version_string'] ?? '')) {
            throw new \InvalidArgumentException('Version must follow MAJOR.MINOR.PATCH semver format');
        }
        return Database::insert(
            'INSERT INTO launcher_releases
               (version_string, client_version_id, release_type, is_mandatory,
                min_launcher_ver, patch_notes, download_url, installer_checksum, installer_size)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $fields['version_string'],
                $fields['client_version_id'] ?? null,
                $fields['release_type']      ?? 'patch',
                (int)($fields['is_mandatory'] ?? 0),
                $fields['min_launcher_ver']  ?? '1.0.0',
                $fields['patch_notes']       ?? null,
                $fields['download_url']      ?? null,
                $fields['installer_checksum']?? null,
                (int)($fields['installer_size'] ?? 0),
            ]
        );
    }

    public static function update(int $id, array $fields): void
    {
        $allowed = [
            'release_type', 'is_mandatory', 'min_launcher_ver', 'patch_notes',
            'download_url', 'installer_checksum', 'installer_size', 'client_version_id',
        ];
        $sets = []; $params = [];
        foreach ($allowed as $f) {
            if (array_key_exists($f, $fields)) { $sets[] = "$f = ?"; $params[] = $fields[$f]; }
        }
        if (empty($sets)) { return; }
        $params[] = $id;
        Database::run('UPDATE launcher_releases SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
    }

    public static function publish(int $id, int $publisherId): void
    {
        $release = self::find($id);
        if (!$release) { throw new \RuntimeException('Release not found'); }
        if ($release['is_published']) { throw new \RuntimeException('Already published'); }
        Database::run(
            'UPDATE launcher_releases SET is_published = 1, published_at = NOW(), published_by = ? WHERE id = ?',
            [$publisherId, $id]
        );
    }

    public static function rollback(int $id, int $actorId): void
    {
        Database::run(
            'UPDATE launcher_releases SET is_published = 0 WHERE id = ?',
            [$id]
        );
    }

    public static function history(): array
    {
        return Database::fetchAll(
            'SELECT r.*, a.username AS published_by_username
               FROM launcher_releases r
               LEFT JOIN accounts a ON a.id = r.published_by
              ORDER BY r.published_at DESC, r.created_at DESC'
        );
    }

    /** Register a patch package between two versions. */
    public static function registerPatch(string $fromVer, string $toVer, array $meta): void
    {
        Database::run(
            'INSERT INTO launcher_patches
               (from_version, to_version, patch_url, patch_checksum, patch_size, file_count, is_ready)
             VALUES (?, ?, ?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE
               patch_url = VALUES(patch_url), patch_checksum = VALUES(patch_checksum),
               patch_size = VALUES(patch_size), file_count = VALUES(file_count), is_ready = 1',
            [
                $fromVer,
                $toVer,
                $meta['patch_url']      ?? null,
                $meta['patch_checksum'] ?? null,
                (int)($meta['patch_size'] ?? 0),
                (int)($meta['file_count'] ?? 0),
            ]
        );
    }

    /** Return all patch packages for a given target version. */
    public static function patchesTo(string $toVersion): array
    {
        return Database::fetchAll(
            'SELECT * FROM launcher_patches WHERE to_version = ? AND is_ready = 1',
            [$toVersion]
        );
    }

    private static function validSemver(string $v): bool
    {
        return (bool)preg_match('/^\d+\.\d+\.\d+(-[\w.]+)?(\+[\w.]+)?$/', $v);
    }
}
