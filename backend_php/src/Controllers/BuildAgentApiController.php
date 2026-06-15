<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;

/**
 * Build Agent API — endpoints consumed by the local Python build agent.
 *
 * All endpoints require X-Agent-Key header (raw API key, verified by SHA-256 hash).
 *
 * POST /api/agent/auth          — verify API key, update last_seen
 * GET  /api/agent/jobs/next     — poll for the next queued job
 * POST /api/agent/jobs/{id}/claim   — atomically claim a job
 * POST /api/agent/jobs/{id}/log     — stream log lines
 * POST /api/agent/jobs/{id}/artifact — upload artifact metadata (file POSTed separately)
 * POST /api/agent/jobs/{id}/complete — mark job done or failed
 */
final class BuildAgentApiController
{
    // ─── Auth helper ──────────────────────────────────────────────────────────

    private static function requireAgent(Request $req): array
    {
        $apiKey = trim($req->header('X-Agent-Key') ?? $req->header('x-agent-key') ?? '');
        if (!$apiKey) {
            Response::error('unauthorized', 'X-Agent-Key header required', 401);
        }

        $keyHash = hash('sha256', $apiKey);
        $agent   = Database::fetch(
            "SELECT * FROM build_agents WHERE api_key_hash = ? AND is_active = 1 LIMIT 1",
            [$keyHash]
        );

        if (!$agent) {
            Response::error('unauthorized', 'Invalid or revoked agent API key', 401);
        }

        // Touch last_seen
        Database::run(
            "UPDATE build_agents SET last_seen = NOW(), last_ip = ? WHERE id = ?",
            [$req->ip(), (int)$agent['id']]
        );

        return $agent;
    }

    // ─── Endpoints ────────────────────────────────────────────────────────────

    /**
     * POST /api/agent/auth
     * Verify the agent's API key and return agent info.
     */
    public function auth(Request $req, ?array $auth = null): void
    {
        $agent = self::requireAgent($req);
        Response::ok([
            'agent_id'   => $agent['id'],
            'name'       => $agent['name'],
            'platform'   => $agent['platform'],
            'server_time'=> date('Y-m-d\TH:i:s\Z'),
        ]);
    }

    /**
     * GET /api/agent/jobs/next
     * Returns the highest-priority queued job, or null if queue is empty.
     */
    public function nextJob(Request $req, ?array $auth = null): void
    {
        $agent = self::requireAgent($req);
        $job   = Database::fetch(
            "SELECT * FROM build_jobs
             WHERE status = 'queued'
             ORDER BY priority ASC, created_at ASC
             LIMIT 1"
        );
        Response::ok(['job' => $job]);
    }

    /**
     * POST /api/agent/jobs/{id}/claim
     * Atomically claims a job for this agent (prevents double-claiming).
     */
    public function claimJob(Request $req, ?array $auth = null): void
    {
        $agent = self::requireAgent($req);
        $id    = (int)($req->params['id'] ?? 0);

        // Atomic claim via UPDATE WHERE status = 'queued'
        $result = Database::run(
            "UPDATE build_jobs
             SET status = 'claimed', agent_id = ?, claimed_at = NOW(), updated_at = NOW()
             WHERE id = ? AND status = 'queued'",
            [(int)$agent['id'], $id]
        );

        if ($result->rowCount() === 0) {
            Response::error('conflict', 'Job is not available (already claimed or not found)', 409);
        }

        $job = Database::fetch("SELECT * FROM build_jobs WHERE id = ? LIMIT 1", [$id]);
        self::log($id, 'info', "Job claimed by agent: {$agent['name']} ({$agent['platform']})");
        Response::ok(['job' => $job]);
    }

    /**
     * POST /api/agent/jobs/{id}/start
     * Signal that build is actively running (status: building).
     */
    public function startJob(Request $req, ?array $auth = null): void
    {
        $agent = self::requireAgent($req);
        $id    = (int)($req->params['id'] ?? 0);

        Database::run(
            "UPDATE build_jobs
             SET status = 'building', started_at = NOW(), updated_at = NOW()
             WHERE id = ? AND agent_id = ? AND status = 'claimed'",
            [$id, (int)$agent['id']]
        );
        self::log($id, 'info', 'Build started.');
        Response::ok(['started' => true]);
    }

    /**
     * POST /api/agent/jobs/{id}/log
     * Append log lines from the agent. Body: { lines: [{level, message}] }
     */
    public function appendLog(Request $req, ?array $auth = null): void
    {
        $agent = self::requireAgent($req);
        $id    = (int)($req->params['id'] ?? 0);
        $lines = $req->input('lines', []);

        if (!is_array($lines) || empty($lines)) {
            Response::error('missing_field', 'lines array is required', 422);
        }

        $insertSql = "INSERT INTO build_logs (job_id, level, message, logged_at) VALUES ";
        $placeholders = [];
        $params       = [];
        foreach (array_slice($lines, 0, 500) as $line) {
            $placeholders[] = '(?, ?, ?, NOW(3))';
            $params[]       = $id;
            $params[]       = $line['level'] ?? 'info';
            $params[]       = substr((string)($line['message'] ?? ''), 0, 4096);
        }
        Database::run($insertSql . implode(',', $placeholders), $params);

        Response::ok(['appended' => count($placeholders)]);
    }

    /**
     * POST /api/agent/jobs/{id}/artifact
     * Register an uploaded artifact. The actual file is stored in /releases/
     * by the agent; we record its metadata here.
     */
    public function registerArtifact(Request $req, ?array $auth = null): void
    {
        $agent = self::requireAgent($req);
        $jobId = (int)($req->params['id'] ?? 0);

        $type     = $req->input('artifact_type', '');
        $filename = $req->input('filename', '');
        $relPath  = $req->input('relative_path', '');
        $size     = (int)$req->input('file_size', 0);
        $checksum = $req->input('checksum_sha256', '');
        $dlUrl    = $req->input('download_url');
        $isPublic = (bool)$req->input('is_public', false);

        $allowed = ['installer','portable','manifest','checksums','release_notes','patch','icon','screenshot'];
        if (!in_array($type, $allowed, true)) {
            Response::error('validation', 'Invalid artifact_type', 422);
        }
        if (!$filename) Response::error('missing_field', 'filename is required', 422);

        // Update job status to 'uploading' if still 'building'
        Database::run(
            "UPDATE build_jobs SET status = 'uploading', updated_at = NOW()
             WHERE id = ? AND status IN ('building','uploading')",
            [$jobId]
        );

        $artifactId = Database::insert(
            "INSERT INTO build_artifacts
                (job_id, artifact_type, filename, relative_path, file_size, checksum_sha256, download_url, is_public, uploaded_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())",
            [$jobId, $type, $filename, $relPath, $size, $checksum, $dlUrl, $isPublic ? 1 : 0]
        );

        self::log($jobId, 'info', "Artifact registered: $filename ($type, " . number_format($size) . " bytes)");
        Response::ok(['artifact_id' => $artifactId], 201);
    }

    /**
     * POST /api/agent/jobs/{id}/complete
     * Mark the job as completed or failed.
     * Body: { success: true|false, error_message?: string }
     */
    public function completeJob(Request $req, ?array $auth = null): void
    {
        $agent   = self::requireAgent($req);
        $id      = (int)($req->params['id'] ?? 0);
        $success = (bool)$req->input('success', false);
        $errMsg  = $req->input('error_message');

        $job = Database::fetch("SELECT * FROM build_jobs WHERE id = ? LIMIT 1", [$id]);
        if (!$job) Response::error('not_found', 'Build job not found', 404);

        $status = $success ? 'completed' : 'failed';
        Database::run(
            "UPDATE build_jobs
             SET status = ?, completed_at = NOW(), error_message = ?, updated_at = NOW()
             WHERE id = ?",
            [$status, $errMsg, $id]
        );

        // Update agent stats
        Database::run(
            "UPDATE build_agents
             SET total_builds = total_builds + 1,
                 successful_builds = successful_builds + " . ($success ? 1 : 0) . ",
                 updated_at = NOW()
             WHERE id = ?",
            [(int)$agent['id']]
        );

        // Write build history entry
        if ($job['started_at']) {
            $durationSec = max(0, strtotime('now') - strtotime($job['started_at']));
        } else {
            $durationSec = 0;
        }

        $artifacts    = Database::fetchAll("SELECT * FROM build_artifacts WHERE job_id = ?", [$id]);
        $installerUrl = null;
        $portableUrl  = null;
        $manifestUrl  = null;
        foreach ($artifacts as $a) {
            if ($a['artifact_type'] === 'installer') $installerUrl = $a['download_url'];
            if ($a['artifact_type'] === 'portable')  $portableUrl  = $a['download_url'];
            if ($a['artifact_type'] === 'manifest')  $manifestUrl  = $a['download_url'];
        }

        try {
            Database::run(
                "INSERT IGNORE INTO build_history
                    (job_id, version_string, status, duration_sec, artifact_count,
                     installer_url, portable_url, manifest_url, agent_name, completed_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())",
                [
                    $id, $job['version_string'], $status, $durationSec,
                    count($artifacts), $installerUrl, $portableUrl, $manifestUrl,
                    $agent['name'],
                ]
            );
        } catch (\Throwable) {}

        self::log($id, $success ? 'info' : 'error',
            $success ? 'Build completed successfully.' : "Build FAILED: $errMsg");

        Response::ok(['status' => $status, 'version' => $job['version_string']]);
    }

    // ─── Private ──────────────────────────────────────────────────────────────

    private static function log(int $jobId, string $level, string $message): void
    {
        try {
            Database::run(
                "INSERT INTO build_logs (job_id, level, message, logged_at) VALUES (?, ?, ?, NOW(3))",
                [$jobId, $level, $message]
            );
        } catch (\Throwable) {}
    }
}
