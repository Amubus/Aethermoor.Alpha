<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Persistence layer for ai_generation_jobs and ai_generated_drafts. */
final class AIGenerationRepository
{
    // ─── Jobs ────────────────────────────────────────────────────────────────

    public static function createJob(array $fields): int
    {
        Database::run(
            'INSERT INTO ai_generation_jobs
               (job_key, content_type, provider_key, model, system_prompt, user_prompt,
                status, actor_id, generation_metadata)
             VALUES (?, ?, ?, ?, ?, ?, "pending", ?, ?)',
            [
                $fields['job_key'],
                $fields['content_type'],
                $fields['provider_key'],
                $fields['model'],
                $fields['system_prompt'] ?? null,
                $fields['user_prompt'],
                $fields['actor_id'],
                isset($fields['generation_metadata']) ? json_encode($fields['generation_metadata']) : null,
            ]
        );
        return (int)Database::fetch('SELECT LAST_INSERT_ID() AS id')['id'];
    }

    public static function completeJob(int $jobId, array $fields): void
    {
        Database::run(
            'UPDATE ai_generation_jobs
                SET status = ?, tokens_in = ?, tokens_out = ?, cost_estimate = ?,
                    generation_ms = ?, error_message = ?, raw_response = ?,
                    completed_at = NOW()
              WHERE id = ?',
            [
                $fields['status'],
                $fields['tokens_in']     ?? 0,
                $fields['tokens_out']    ?? 0,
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
        return Database::fetch('SELECT * FROM ai_generation_jobs WHERE id = ? LIMIT 1', [$jobId]) ?: null;
    }

    public static function findJobByKey(string $jobKey): ?array
    {
        return Database::fetch('SELECT * FROM ai_generation_jobs WHERE job_key = ? LIMIT 1', [$jobKey]) ?: null;
    }

    public static function listJobs(
        ?string $contentType = null,
        ?int    $actorId     = null,
        ?string $status      = null,
        int     $limit       = 50
    ): array {
        $where  = ['1=1'];
        $params = [];
        if ($contentType) { $where[] = 'content_type = ?'; $params[] = $contentType; }
        if ($actorId)     { $where[] = 'actor_id = ?';     $params[] = $actorId; }
        if ($status)      { $where[] = 'status = ?';       $params[] = $status; }
        $params[] = $limit;

        return Database::fetchAll(
            'SELECT j.*, a.username AS actor_username
               FROM ai_generation_jobs j
               JOIN accounts a ON a.id = j.actor_id
              WHERE ' . implode(' AND ', $where) . '
              ORDER BY j.created_at DESC LIMIT ?',
            $params
        );
    }

    // ─── Drafts ───────────────────────────────────────────────────────────────

    public static function createDraft(array $fields): int
    {
        Database::run(
            'INSERT INTO ai_generated_drafts
               (draft_key, job_id, content_type, content_key, title, draft_data,
                inputs_snapshot, status, version_number, parent_draft_id, quality_warnings)
             VALUES (?, ?, ?, ?, ?, ?, ?, "generated", ?, ?, ?)',
            [
                $fields['draft_key'],
                $fields['job_id'],
                $fields['content_type'],
                $fields['content_key']     ?? null,
                $fields['title'],
                is_array($fields['draft_data']) ? json_encode($fields['draft_data']) : $fields['draft_data'],
                isset($fields['inputs_snapshot']) ? json_encode($fields['inputs_snapshot']) : null,
                $fields['version_number']  ?? 1,
                $fields['parent_draft_id'] ?? null,
                isset($fields['quality_warnings']) ? json_encode($fields['quality_warnings']) : null,
            ]
        );
        return (int)Database::fetch('SELECT LAST_INSERT_ID() AS id')['id'];
    }

    public static function findDraft(int $draftId): ?array
    {
        $row = Database::fetch(
            'SELECT d.*, j.provider_key, j.model, j.system_prompt, j.user_prompt,
                    j.tokens_in, j.tokens_out, j.cost_estimate, j.created_at AS job_created_at,
                    a.username AS actor_username
               FROM ai_generated_drafts d
               JOIN ai_generation_jobs j ON j.id = d.job_id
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
            'SELECT d.*, j.provider_key, j.model, j.system_prompt, j.user_prompt,
                    j.tokens_in, j.tokens_out, j.cost_estimate, j.created_at AS job_created_at,
                    a.username AS actor_username
               FROM ai_generated_drafts d
               JOIN ai_generation_jobs j ON j.id = d.job_id
               JOIN accounts a ON a.id = j.actor_id
              WHERE d.draft_key = ? LIMIT 1',
            [$draftKey]
        );
        if ($row) { $row = self::decodeDraft($row); }
        return $row ?: null;
    }

    public static function listDrafts(
        ?string $contentType = null,
        ?string $status      = null,
        int     $limit       = 50,
        int     $offset      = 0
    ): array {
        $where  = ['1=1'];
        $params = [];
        if ($contentType) { $where[] = 'd.content_type = ?'; $params[] = $contentType; }
        if ($status)      { $where[] = 'd.status = ?';       $params[] = $status; }
        $params[] = $limit;
        $params[] = $offset;

        $rows = Database::fetchAll(
            'SELECT d.id, d.draft_key, d.content_type, d.content_key, d.title,
                    d.status, d.version_number, d.created_at, d.updated_at,
                    j.provider_key, j.model, a.username AS actor_username
               FROM ai_generated_drafts d
               JOIN ai_generation_jobs j ON j.id = d.job_id
               JOIN accounts a ON a.id = j.actor_id
              WHERE ' . implode(' AND ', $where) . '
              ORDER BY d.created_at DESC LIMIT ? OFFSET ?',
            $params
        );
        return $rows;
    }

    public static function countDraftsByStatus(string $contentType): array
    {
        $rows = Database::fetchAll(
            'SELECT status, COUNT(*) AS cnt FROM ai_generated_drafts
              WHERE content_type = ? GROUP BY status',
            [$contentType]
        );
        $out = [];
        foreach ($rows as $r) { $out[$r['status']] = (int)$r['cnt']; }
        return $out;
    }

    public static function updateDraftData(int $draftId, array $data): void
    {
        Database::run(
            'UPDATE ai_generated_drafts SET draft_data = ?, updated_at = NOW() WHERE id = ?',
            [json_encode($data), $draftId]
        );
    }

    public static function transitionDraft(int $draftId, string $newStatus, array $extra = []): void
    {
        $sets   = ['status = ?', 'updated_at = NOW()'];
        $params = [$newStatus];

        $statusFields = [
            'reviewed'  => ['reviewed_by',  'reviewed_at',  'review_notes'],
            'approved'  => ['approved_by',  'approved_at'],
            'published' => ['published_by', 'published_at'],
            'rejected'  => ['rejected_by',  'rejected_at',  'rejection_reason'],
        ];
        foreach (($statusFields[$newStatus] ?? []) as $f) {
            if (isset($extra[$f])) {
                $sets[]   = "$f = ?";
                $params[] = $extra[$f];
            } elseif (str_ends_with($f, '_at')) {
                $sets[]   = "$f = NOW()";
            }
        }
        if (isset($extra['content_key'])) {
            $sets[]   = 'content_key = ?';
            $params[] = $extra['content_key'];
        }

        $params[] = $draftId;
        Database::run('UPDATE ai_generated_drafts SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
    }

    public static function versionHistory(string $contentType, string $contentKey): array
    {
        return Database::fetchAll(
            'SELECT d.id, d.draft_key, d.title, d.status, d.version_number,
                    d.reviewed_by, d.approved_by, d.published_by,
                    d.created_at, d.published_at, j.provider_key, j.model
               FROM ai_generated_drafts d
               JOIN ai_generation_jobs j ON j.id = d.job_id
              WHERE d.content_type = ? AND d.content_key = ?
              ORDER BY d.version_number DESC',
            [$contentType, $contentKey]
        );
    }

    private static function decodeDraft(array $row): array
    {
        foreach (['draft_data', 'inputs_snapshot', 'quality_warnings'] as $f) {
            if (isset($row[$f]) && is_string($row[$f])) {
                $row[$f] = json_decode($row[$f], true) ?? $row[$f];
            }
        }
        return $row;
    }
}
