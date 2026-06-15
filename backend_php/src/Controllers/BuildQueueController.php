<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Services\BuildQueueService;

/**
 * Admin Build Queue Management.
 *
 * GET  /api/admin/builds                — list all build jobs
 * POST /api/admin/builds                — create a new build job
 * GET  /api/admin/builds/{id}           — show job detail + logs
 * POST /api/admin/builds/{id}/cancel    — cancel a queued/building job
 * POST /api/admin/builds/{id}/retry     — retry a failed job
 * POST /api/admin/builds/{id}/publish   — publish build as a release
 * GET  /api/admin/builds/agents         — list registered agents
 * POST /api/admin/builds/agents         — register new agent (returns API key)
 * DELETE /api/admin/builds/agents/{id}  — revoke agent
 * GET  /api/admin/builds/history        — completed builds
 * GET  /api/admin/builds/artifacts/{id} — list artifacts for a job
 */
final class BuildQueueController
{
    // ─── Jobs ─────────────────────────────────────────────────────────────────

    public function index(Request $req, ?array $auth = null): void
    {
        $status = $req->input('status');
        $limit  = min((int)$req->input('limit', 25), 100);

        $where  = $status ? "WHERE bj.status = ?" : "WHERE 1=1";
        $params = $status ? [$status] : [];

        $jobs = Database::fetchAll(
            "SELECT bj.*, ba.name AS agent_name,
                    (SELECT COUNT(*) FROM build_artifacts ba2 WHERE ba2.job_id = bj.id) AS artifact_count
             FROM build_jobs bj
             LEFT JOIN build_agents ba ON ba.id = bj.agent_id
             $where
             ORDER BY bj.priority ASC, bj.created_at DESC
             LIMIT $limit",
            $params
        );

        $counts = Database::fetchAll(
            "SELECT status, COUNT(*) AS c FROM build_jobs GROUP BY status"
        );
        $statusMap = [];
        foreach ($counts as $r) $statusMap[$r['status']] = (int)$r['c'];

        Response::ok(['jobs' => $jobs, 'status_counts' => $statusMap]);
    }

    public function create(Request $req, ?array $auth = null): void
    {
        $version     = trim($req->input('version_string', ''));
        $releaseType = $req->input('release_type', 'patch');
        $targets     = $req->input('targets', ['nsis', 'portable']);
        $patchNotes  = $req->input('patch_notes', '');
        $priority    = max(1, min(10, (int)$req->input('priority', 5)));

        if (!$version || !preg_match('/^\d+\.\d+\.\d+/', $version)) {
            Response::error('validation', 'version_string must be in semver format (e.g. 0.2.0)', 422);
        }
        if (!in_array($releaseType, ['major','minor','patch','hotfix','alpha','beta'], true)) {
            Response::error('validation', 'Invalid release_type', 422);
        }

        $jobKey = 'build-' . date('Ymd') . '-' . bin2hex(random_bytes(4));

        $id = Database::insert(
            "INSERT INTO build_jobs
                (job_key, version_string, release_type, targets, patch_notes, status, priority, created_by, created_at)
             VALUES (?, ?, ?, ?, ?, 'queued', ?, ?, NOW())",
            [
                $jobKey,
                $version,
                $releaseType,
                json_encode(is_array($targets) ? $targets : ['nsis','portable']),
                $patchNotes,
                $priority,
                (int)$auth['account_id'],
            ]
        );

        AuditRepository::log((int)$auth['account_id'], 'build.create', "job:$id:$version", ['job_key' => $jobKey], $req->ip());
        Response::ok(Database::fetch("SELECT * FROM build_jobs WHERE id = ?", [$id]), 201);
    }

    public function show(Request $req, ?array $auth = null): void
    {
        $id  = (int)($req->params['id'] ?? 0);
        $job = Database::fetch(
            "SELECT bj.*, ba.name AS agent_name FROM build_jobs bj
             LEFT JOIN build_agents ba ON ba.id = bj.agent_id
             WHERE bj.id = ? LIMIT 1",
            [$id]
        );
        if (!$job) Response::error('not_found', 'Build job not found', 404);

        $logs = Database::fetchAll(
            "SELECT level, message, logged_at FROM build_logs WHERE job_id = ? ORDER BY logged_at ASC LIMIT 2000",
            [$id]
        );
        $artifacts = Database::fetchAll(
            "SELECT * FROM build_artifacts WHERE job_id = ? ORDER BY uploaded_at ASC",
            [$id]
        );

        Response::ok(['job' => $job, 'logs' => $logs, 'artifacts' => $artifacts]);
    }

    public function cancel(Request $req, ?array $auth = null): void
    {
        $id  = (int)($req->params['id'] ?? 0);
        $job = Database::fetch("SELECT * FROM build_jobs WHERE id = ? LIMIT 1", [$id]);
        if (!$job) Response::error('not_found', 'Build job not found', 404);
        if (!in_array($job['status'], ['queued','claimed','building'], true)) {
            Response::error('invalid_state', 'Only queued or building jobs can be cancelled', 409);
        }

        Database::run(
            "UPDATE build_jobs SET status = 'cancelled', updated_at = NOW() WHERE id = ?",
            [$id]
        );
        AuditRepository::log((int)$auth['account_id'], 'build.cancel', "job:$id", null, $req->ip());
        Response::ok(['cancelled' => true]);
    }

    public function retry(Request $req, ?array $auth = null): void
    {
        $id  = (int)($req->params['id'] ?? 0);
        $job = Database::fetch("SELECT * FROM build_jobs WHERE id = ? LIMIT 1", [$id]);
        if (!$job) Response::error('not_found', 'Build job not found', 404);
        if (!in_array($job['status'], ['failed','cancelled'], true)) {
            Response::error('invalid_state', 'Only failed or cancelled jobs can be retried', 409);
        }
        if ((int)$job['retry_count'] >= (int)$job['max_retries']) {
            Response::error('max_retries', 'Maximum retry attempts reached', 409);
        }

        Database::run(
            "UPDATE build_jobs
             SET status = 'queued', agent_id = NULL, claimed_at = NULL, started_at = NULL,
                 completed_at = NULL, error_message = NULL,
                 retry_count = retry_count + 1, updated_at = NOW()
             WHERE id = ?",
            [$id]
        );
        AuditRepository::log((int)$auth['account_id'], 'build.retry', "job:$id", null, $req->ip());
        Response::ok(['retried' => true]);
    }

    public function publish(Request $req, ?array $auth = null): void
    {
        $id  = (int)($req->params['id'] ?? 0);
        $job = Database::fetch("SELECT * FROM build_jobs WHERE id = ? LIMIT 1", [$id]);
        if (!$job) Response::error('not_found', 'Build job not found', 404);
        if ($job['status'] !== 'completed') {
            Response::error('invalid_state', 'Only completed builds can be published', 409);
        }

        $result = BuildQueueService::publishJobAsRelease($id, (int)$auth['account_id']);
        AuditRepository::log((int)$auth['account_id'], 'build.publish', "job:$id:v{$job['version_string']}", null, $req->ip());
        Response::ok($result);
    }

    // ─── Agents ───────────────────────────────────────────────────────────────

    public function listAgents(Request $req, ?array $auth = null): void
    {
        $agents = Database::fetchAll(
            "SELECT id, name, description, platform, capabilities, is_active,
                    last_seen, total_builds, successful_builds, created_at
             FROM build_agents ORDER BY id ASC"
        );
        Response::ok(['agents' => $agents]);
    }

    public function registerAgent(Request $req, ?array $auth = null): void
    {
        $name        = trim($req->input('name', ''));
        $description = trim($req->input('description', ''));
        $platform    = $req->input('platform', 'windows');

        if (!$name) Response::error('missing_field', 'name is required', 422);
        if (!in_array($platform, ['windows','linux','macos'], true)) {
            Response::error('validation', 'platform must be windows|linux|macos', 422);
        }

        // Generate a secret API key — shown once, only hash stored
        $apiKey     = 'bak_' . bin2hex(random_bytes(24));
        $keyHash    = hash('sha256', $apiKey);

        $id = Database::insert(
            "INSERT INTO build_agents (name, api_key_hash, description, platform, registered_by, created_at)
             VALUES (?, ?, ?, ?, ?, NOW())",
            [$name, $keyHash, $description, $platform, (int)$auth['account_id']]
        );

        AuditRepository::log((int)$auth['account_id'], 'build_agent.register', "agent:$id:$name", null, $req->ip());

        Response::ok([
            'id'       => $id,
            'name'     => $name,
            'platform' => $platform,
            'api_key'  => $apiKey,  // shown ONCE — store it securely, cannot be recovered
            'note'     => 'Store this API key securely. It will not be shown again.',
        ], 201);
    }

    public function revokeAgent(Request $req, ?array $auth = null): void
    {
        $id = (int)($req->params['id'] ?? 0);
        $agent = Database::fetch("SELECT id, name FROM build_agents WHERE id = ? LIMIT 1", [$id]);
        if (!$agent) Response::error('not_found', 'Agent not found', 404);

        Database::run("UPDATE build_agents SET is_active = 0, updated_at = NOW() WHERE id = ?", [$id]);
        AuditRepository::log((int)$auth['account_id'], 'build_agent.revoke', "agent:$id:{$agent['name']}", null, $req->ip());
        Response::ok(['revoked' => true]);
    }

    public function rotateAgentKey(Request $req, ?array $auth = null): void
    {
        $id    = (int)($req->params['id'] ?? 0);
        $agent = Database::fetch("SELECT id, name FROM build_agents WHERE id = ? LIMIT 1", [$id]);
        if (!$agent) Response::error('not_found', 'Agent not found', 404);

        $apiKey  = 'bak_' . bin2hex(random_bytes(24));
        $keyHash = hash('sha256', $apiKey);
        Database::run("UPDATE build_agents SET api_key_hash = ?, updated_at = NOW() WHERE id = ?", [$keyHash, $id]);
        AuditRepository::log((int)$auth['account_id'], 'build_agent.rotate_key', "agent:$id", null, $req->ip());

        Response::ok([
            'api_key' => $apiKey,
            'note'    => 'New API key generated. Previous key is now invalid. Store this securely.',
        ]);
    }

    // ─── History & Artifacts ──────────────────────────────────────────────────

    public function history(Request $req, ?array $auth = null): void
    {
        $limit  = min((int)$req->input('limit', 20), 100);
        $rows   = Database::fetchAll(
            "SELECT bh.*, bj.release_type, bj.patch_notes, bj.created_by
             FROM build_history bh
             JOIN build_jobs bj ON bj.id = bh.job_id
             ORDER BY bh.completed_at DESC LIMIT $limit"
        );
        Response::ok(['history' => $rows]);
    }

    public function artifacts(Request $req, ?array $auth = null): void
    {
        $id        = (int)($req->params['id'] ?? 0);
        $artifacts = Database::fetchAll(
            "SELECT * FROM build_artifacts WHERE job_id = ? ORDER BY uploaded_at ASC",
            [$id]
        );
        Response::ok(['artifacts' => $artifacts, 'job_id' => $id]);
    }
}
