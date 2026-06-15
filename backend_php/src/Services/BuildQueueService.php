<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;

/**
 * Build Queue Service — business logic for build job lifecycle.
 */
final class BuildQueueService
{
    /**
     * Publish a completed build job as a launcher release.
     * Creates/updates a launcher_releases row and links artifacts.
     */
    public static function publishJobAsRelease(int $jobId, int $publishedBy): array
    {
        $job = Database::fetch("SELECT * FROM build_jobs WHERE id = ? LIMIT 1", [$jobId]);
        if (!$job || $job['status'] !== 'completed') {
            throw new \RuntimeException('Job not found or not completed');
        }

        $artifacts = Database::fetchAll(
            "SELECT * FROM build_artifacts WHERE job_id = ?",
            [$jobId]
        );

        $installerUrl      = null;
        $installerChecksum = null;
        $installerSize     = 0;
        $portableUrl       = null;
        $portableChecksum  = null;
        $portableSize      = 0;
        $manifestUrl       = null;
        $patchNotes        = $job['patch_notes'] ?? '';

        foreach ($artifacts as $a) {
            switch ($a['artifact_type']) {
                case 'installer':
                    $installerUrl      = $a['download_url'];
                    $installerChecksum = $a['checksum_sha256'];
                    $installerSize     = (int)$a['file_size'];
                    break;
                case 'portable':
                    $portableUrl      = $a['download_url'];
                    $portableChecksum = $a['checksum_sha256'];
                    $portableSize     = (int)$a['file_size'];
                    break;
                case 'manifest':
                    $manifestUrl = $a['download_url'];
                    break;
                case 'release_notes':
                    // Not overwriting patch_notes from the job
                    break;
            }
        }

        $version = $job['version_string'];

        // Upsert into launcher_releases
        $existing = Database::fetch(
            "SELECT id FROM launcher_releases WHERE version_string = ? LIMIT 1",
            [$version]
        );

        if ($existing) {
            Database::run(
                "UPDATE launcher_releases
                 SET is_published = 1,
                     download_url = ?,
                     installer_checksum = ?,
                     installer_size = ?,
                     portable_url = ?,
                     portable_checksum = ?,
                     portable_size = ?,
                     manifest_url = ?,
                     patch_notes = ?,
                     build_job_id = ?,
                     published_at = NOW(),
                     published_by = ?,
                     updated_at = NOW()
                 WHERE version_string = ?",
                [
                    $installerUrl, $installerChecksum, $installerSize,
                    $portableUrl, $portableChecksum, $portableSize,
                    $manifestUrl, $patchNotes, $jobId,
                    $publishedBy, $version,
                ]
            );
            $releaseId = (int)$existing['id'];
        } else {
            $releaseId = Database::insert(
                "INSERT INTO launcher_releases
                    (version_string, release_type, is_published, patch_notes,
                     download_url, installer_checksum, installer_size,
                     portable_url, portable_checksum, portable_size,
                     manifest_url, build_job_id, published_at, published_by, created_at)
                 VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW())",
                [
                    $version, $job['release_type'], $patchNotes,
                    $installerUrl, $installerChecksum, $installerSize,
                    $portableUrl, $portableChecksum, $portableSize,
                    $manifestUrl, $jobId, $publishedBy,
                ]
            );
        }

        return [
            'release_id'     => $releaseId,
            'version_string' => $version,
            'published'      => true,
            'installer_url'  => $installerUrl,
            'portable_url'   => $portableUrl,
            'manifest_url'   => $manifestUrl,
        ];
    }

    /**
     * Get current queue stats.
     */
    public static function queueStats(): array
    {
        $rows = Database::fetchAll(
            "SELECT status, COUNT(*) AS c FROM build_jobs GROUP BY status"
        );
        $map = ['queued' => 0, 'claimed' => 0, 'building' => 0, 'uploading' => 0,
                'completed' => 0, 'failed' => 0, 'cancelled' => 0];
        foreach ($rows as $r) {
            $map[$r['status']] = (int)$r['c'];
        }
        return $map;
    }
}
