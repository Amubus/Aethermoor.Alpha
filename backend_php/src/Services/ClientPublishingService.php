<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\ClientVersionRepository;

/**
 * Client Publishing Pipeline.
 * Manages version records, generates asset manifests, and tracks client releases.
 */
final class ClientPublishingService
{
    private const VALID_TYPES   = ['major', 'minor', 'patch'];
    private const VALID_STATUSES = ['draft', 'review', 'published'];

    // ─── Version Management ───────────────────────────────────────────────────

    public static function createVersion(string $versionString, string $type = 'minor', int $actorId = 0): array
    {
        if (!preg_match('/^\d+\.\d+\.\d+$/', $versionString)) {
            return self::err('invalid_version', 'Version must be in semver format: MAJOR.MINOR.PATCH');
        }
        if (!in_array($type, self::VALID_TYPES, true)) {
            return self::err('invalid_type', 'Valid types: ' . implode(', ', self::VALID_TYPES));
        }
        if (ClientVersionRepository::findByVersion($versionString)) {
            return self::err('duplicate_version', "Version '$versionString' already exists");
        }
        $id = ClientVersionRepository::create($versionString, $type, $actorId);
        AuditRepository::log($actorId, 'client_version.create', $versionString, ['type' => $type], '');
        return ['ok' => true, 'version' => ClientVersionRepository::find($id)];
    }

    public static function updateVersion(int $id, array $data, int $actorId): array
    {
        $version = ClientVersionRepository::find($id);
        if (!$version) {
            return self::err('not_found', "Version $id not found");
        }
        if ($version['status'] === 'published') {
            return self::err('already_published', 'Cannot edit a published version');
        }
        ClientVersionRepository::update($id, $data);
        AuditRepository::log($actorId, 'client_version.update', (string)$id, $data, '');
        return ['ok' => true, 'version' => ClientVersionRepository::find($id)];
    }

    public static function publishVersion(int $id, int $actorId): array
    {
        $version = ClientVersionRepository::find($id);
        if (!$version) {
            return self::err('not_found', "Version $id not found");
        }
        if ($version['status'] === 'published') {
            return self::err('already_published', "Version '{$version['version_string']}' is already published");
        }
        // Auto-generate manifest if not already set
        if (empty($version['manifest'])) {
            $manifest = self::generateManifest($version['version_string']);
            ClientVersionRepository::update($id, ['manifest' => $manifest]);
        }
        ClientVersionRepository::publish($id);
        AuditRepository::log($actorId, 'client_version.publish', $version['version_string'], [], '');
        return ['ok' => true, 'version' => ClientVersionRepository::find($id)];
    }

    public static function deleteVersion(int $id, int $actorId): array
    {
        $version = ClientVersionRepository::find($id);
        if (!$version) {
            return self::err('not_found', "Version $id not found");
        }
        if ($version['status'] === 'published') {
            return self::err('cannot_delete', 'Cannot delete a published version');
        }
        ClientVersionRepository::delete($id);
        AuditRepository::log($actorId, 'client_version.delete', (string)$id, [], '');
        return ['ok' => true, 'deleted' => $id];
    }

    // ─── Manifest Generation ──────────────────────────────────────────────────

    /**
     * Generate the asset manifest for a given version.
     * Scans frontend/assets/ for files and builds a checksum-keyed manifest.
     */
    public static function generateManifest(string $versionString): array
    {
        $frontendPath = dirname(__DIR__, 3) . '/frontend/assets';
        $assets       = [];

        if (is_dir($frontendPath)) {
            $iter = new \RecursiveIteratorIterator(
                new \RecursiveDirectoryIterator($frontendPath, \FilesystemIterator::SKIP_DOTS)
            );
            foreach ($iter as $file) {
                if (!$file->isFile()) {
                    continue;
                }
                $relPath  = ltrim(str_replace($frontendPath, '', $file->getPathname()), '/\\');
                $relPath  = str_replace('\\', '/', $relPath);
                $checksum = 'sha256:' . hash_file('sha256', $file->getPathname());
                $assets[] = [
                    'path'     => $relPath,
                    'checksum' => $checksum,
                    'size'     => $file->getSize(),
                ];
            }
        }

        // Schema content summary for client-side cache invalidation
        $schemaRow = Database::fetch('SELECT MAX(version) AS v FROM schema_version');
        $dbContent = [
            'monsters' => (int)(Database::fetch("SELECT COUNT(*) AS c FROM monster_templates WHERE status='published'")['c'] ?? 0),
            'items'    => (int)(Database::fetch("SELECT COUNT(*) AS c FROM item_templates WHERE status='published'")['c'] ?? 0),
            'skills'   => (int)(Database::fetch("SELECT COUNT(*) AS c FROM skill_templates WHERE status='published'")['c'] ?? 0),
            'zones'    => (int)(Database::fetch("SELECT COUNT(*) AS c FROM zones")['c'] ?? 0),
        ];

        return [
            'version'        => $versionString,
            'generated_at'   => date('Y-m-d H:i:s'),
            'schema_version' => (int)($schemaRow['v'] ?? 0),
            'content_counts' => $dbContent,
            'assets'         => $assets,
            'total_assets'   => count($assets),
        ];
    }

    // ─── Patch Notes ──────────────────────────────────────────────────────────

    public static function setPatchNotes(int $id, string $markdown, int $actorId): array
    {
        $version = ClientVersionRepository::find($id);
        if (!$version) {
            return self::err('not_found', "Version $id not found");
        }
        if ($version['status'] === 'published') {
            return self::err('already_published', 'Cannot edit patch notes on a published version');
        }
        ClientVersionRepository::update($id, ['patch_notes' => $markdown]);
        AuditRepository::log($actorId, 'client_version.patch_notes', (string)$id, [], '');
        return ['ok' => true, 'version' => ClientVersionRepository::find($id)];
    }

    // ─── Asset Publishing ─────────────────────────────────────────────────────

    /**
     * Set the asset list for a version (typically uploaded/registered by the deploy pipeline).
     */
    public static function setAssets(int $id, array $assets, int $actorId): array
    {
        $version = ClientVersionRepository::find($id);
        if (!$version) {
            return self::err('not_found', "Version $id not found");
        }
        ClientVersionRepository::update($id, ['assets' => $assets]);
        AuditRepository::log($actorId, 'client_version.assets', (string)$id, ['count' => count($assets)], '');
        return ['ok' => true, 'version' => ClientVersionRepository::find($id)];
    }

    // ─── Latest Published ─────────────────────────────────────────────────────

    public static function latestPublished(): ?array
    {
        return ClientVersionRepository::latestPublished();
    }

    private static function err(string $code, string $msg): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $msg];
    }
}
