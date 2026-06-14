<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Persistence layer for asset_generation_jobs and asset_drafts. */
final class AssetGenerationRepository
{
    // ─── Jobs ────────────────────────────────────────────────────────────────

    public static function createJob(array $fields): int
    {
        return Database::insert(
            'INSERT INTO asset_generation_jobs
               (job_key, asset_type, provider_key, model, prompt, negative_prompt,
                style, width, height, status, actor_id, generation_metadata)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, "pending", ?, ?)',
            [
                $fields['job_key'],
                $fields['asset_type'],
                $fields['provider_key'],
                $fields['model'],
                $fields['prompt'],
                $fields['negative_prompt'] ?? null,
                $fields['style']           ?? 'pixel_art',
                $fields['width']           ?? 64,
                $fields['height']          ?? 64,
                $fields['actor_id'],
                isset($fields['generation_metadata']) ? json_encode($fields['generation_metadata']) : null,
            ]
        );
    }

    public static function completeJob(int $jobId, array $fields): void
    {
        Database::run(
            'UPDATE asset_generation_jobs
                SET status = ?, cost_estimate = ?, generation_ms = ?,
                    error_message = ?, raw_response = ?, completed_at = NOW()
              WHERE id = ?',
            [
                $fields['status'],
                $fields['cost_estimate'] ?? 0.0,
                $fields['generation_ms'] ?? 0,
                $fields['error_message'] ?? null,
                isset($fields['raw_response']) ? json_encode($fields['raw_response']) : null,
                $jobId,
            ]
        );
    }

    public static function findJob(int $jobId): ?array
    {
        return Database::fetch('SELECT * FROM asset_generation_jobs WHERE id = ? LIMIT 1', [$jobId]) ?: null;
    }

    public static function listJobs(
        ?string $assetType = null,
        ?string $status    = null,
        int     $limit     = 50
    ): array {
        $where  = ['1=1'];
        $params = [];
        if ($assetType) { $where[] = 'j.asset_type = ?'; $params[] = $assetType; }
        if ($status)    { $where[] = 'j.status = ?';     $params[] = $status; }
        $params[] = $limit;
        return Database::fetchAll(
            'SELECT j.*, a.username AS actor_username
               FROM asset_generation_jobs j
               JOIN accounts a ON a.id = j.actor_id
              WHERE ' . implode(' AND ', $where) . '
              ORDER BY j.created_at DESC LIMIT ?',
            $params
        );
    }

    // ─── Drafts ──────────────────────────────────────────────────────────────

    public static function createDraft(array $fields): int
    {
        return Database::insert(
            'INSERT INTO asset_drafts
               (draft_key, job_id, asset_type, content_key, title, file_path,
                file_size, width, height, format, asset_metadata, inputs_snapshot,
                version_number, parent_draft_id, quality_warnings)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $fields['draft_key'],
                $fields['job_id'],
                $fields['asset_type'],
                $fields['content_key']    ?? null,
                $fields['title'],
                $fields['file_path']      ?? null,
                $fields['file_size']      ?? 0,
                $fields['width']          ?? 0,
                $fields['height']         ?? 0,
                $fields['format']         ?? 'png',
                isset($fields['asset_metadata'])   ? json_encode($fields['asset_metadata'])   : null,
                isset($fields['inputs_snapshot'])   ? json_encode($fields['inputs_snapshot'])   : null,
                $fields['version_number'] ?? 1,
                $fields['parent_draft_id'] ?? null,
                isset($fields['quality_warnings'])  ? json_encode($fields['quality_warnings'])  : null,
            ]
        );
    }

    public static function findDraft(int $draftId): ?array
    {
        $row = Database::fetch(
            'SELECT d.*, j.provider_key, j.model, j.prompt, j.negative_prompt,
                    j.style, j.width AS req_width, j.height AS req_height,
                    j.cost_estimate, j.generation_ms, j.created_at AS job_created_at,
                    a.username AS actor_username
               FROM asset_drafts d
               JOIN asset_generation_jobs j ON j.id = d.job_id
               JOIN accounts a ON a.id = j.actor_id
              WHERE d.id = ? LIMIT 1',
            [$draftId]
        );
        if ($row) { $row = self::decodeDraft($row); }
        return $row ?: null;
    }

    public static function findDraftByKey(string $draftKey): ?array
    {
        $row = Database::fetch(
            'SELECT d.*, j.provider_key, j.model, j.prompt, j.negative_prompt,
                    j.style, j.cost_estimate, j.created_at AS job_created_at,
                    a.username AS actor_username
               FROM asset_drafts d
               JOIN asset_generation_jobs j ON j.id = d.job_id
               JOIN accounts a ON a.id = j.actor_id
              WHERE d.draft_key = ? LIMIT 1',
            [$draftKey]
        );
        if ($row) { $row = self::decodeDraft($row); }
        return $row ?: null;
    }

    public static function listDrafts(
        ?string $assetType = null,
        ?string $status    = null,
        int     $limit     = 50,
        int     $offset    = 0
    ): array {
        $where  = ['1=1'];
        $params = [];
        if ($assetType) { $where[] = 'd.asset_type = ?'; $params[] = $assetType; }
        if ($status)    { $where[] = 'd.status = ?';     $params[] = $status; }
        $params[] = $limit;
        $params[] = $offset;
        return Database::fetchAll(
            'SELECT d.id, d.draft_key, d.asset_type, d.content_key, d.title,
                    d.file_path, d.status, d.version_number, d.width, d.height,
                    d.format, d.created_at, d.updated_at,
                    j.provider_key, j.model, a.username AS actor_username
               FROM asset_drafts d
               JOIN asset_generation_jobs j ON j.id = d.job_id
               JOIN accounts a ON a.id = j.actor_id
              WHERE ' . implode(' AND ', $where) . '
              ORDER BY d.created_at DESC LIMIT ? OFFSET ?',
            $params
        );
    }

    public static function countByStatus(string $assetType): array
    {
        $rows = Database::fetchAll(
            'SELECT status, COUNT(*) AS cnt FROM asset_drafts WHERE asset_type = ? GROUP BY status',
            [$assetType]
        );
        $out = [];
        foreach ($rows as $r) { $out[$r['status']] = (int)$r['cnt']; }
        return $out;
    }

    public static function transitionDraft(int $draftId, string $newStatus, array $extra = []): void
    {
        $sets   = ['status = ?', 'updated_at = NOW()'];
        $params = [$newStatus];

        $statusFields = [
            'reviewed'  => ['reviewed_by',  'reviewed_at',  'review_notes'],
            'approved'  => ['approved_by',  'approved_at'],
            'published' => ['published_by', 'published_at', 'published_path'],
            'rejected'  => ['rejected_by',  'rejected_at',  'rejection_reason'],
        ];
        foreach (($statusFields[$newStatus] ?? []) as $f) {
            if (isset($extra[$f])) {
                $sets[]   = "$f = ?";
                $params[] = $extra[$f];
            } elseif (str_ends_with($f, '_at')) {
                $sets[] = "$f = NOW()";
            }
        }
        if (isset($extra['content_key'])) {
            $sets[]   = 'content_key = ?';
            $params[] = $extra['content_key'];
        }
        $params[] = $draftId;
        Database::run('UPDATE asset_drafts SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
    }

    public static function searchDrafts(string $query, ?string $assetType = null, int $limit = 50): array
    {
        $like   = '%' . $query . '%';
        $where  = ['(d.title LIKE ? OR d.content_key LIKE ? OR d.asset_type LIKE ?)'];
        $params = [$like, $like, $like];
        if ($assetType) { $where[] = 'd.asset_type = ?'; $params[] = $assetType; }
        $params[] = $limit;
        return Database::fetchAll(
            'SELECT d.id, d.draft_key, d.asset_type, d.content_key, d.title,
                    d.file_path, d.status, d.version_number, d.width, d.height,
                    d.format, d.created_at, j.provider_key, a.username AS actor_username
               FROM asset_drafts d
               JOIN asset_generation_jobs j ON j.id = d.job_id
               JOIN accounts a ON a.id = j.actor_id
              WHERE ' . implode(' AND ', $where) . '
              ORDER BY d.created_at DESC LIMIT ?',
            $params
        );
    }

    public static function versionHistory(string $assetType, string $contentKey): array
    {
        return Database::fetchAll(
            'SELECT d.id, d.draft_key, d.title, d.status, d.version_number,
                    d.file_path, d.width, d.height, d.format,
                    d.reviewed_by, d.approved_by, d.published_by,
                    d.created_at, d.published_at, j.provider_key, j.model
               FROM asset_drafts d
               JOIN asset_generation_jobs j ON j.id = d.job_id
              WHERE d.asset_type = ? AND d.content_key = ?
              ORDER BY d.version_number DESC',
            [$assetType, $contentKey]
        );
    }

    private static function decodeDraft(array $row): array
    {
        foreach (['asset_metadata', 'inputs_snapshot', 'quality_warnings'] as $f) {
            if (isset($row[$f]) && is_string($row[$f])) {
                $row[$f] = json_decode($row[$f], true) ?? $row[$f];
            }
        }
        return $row;
    }
}
