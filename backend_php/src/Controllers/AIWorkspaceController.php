<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Services\AIWorkspaceService;
use Aethermoor\Services\ContentQualityService;

/**
 * Admin AI Workspace controller.
 *
 * Routes:
 *   GET /api/admin/ai/workspace              — overview (queue counts)
 *   GET /api/admin/ai/workspace/queue/{status} — queue listing
 *   GET /api/admin/ai/workspace/compare      — side-by-side comparison
 *   GET /api/admin/ai/workspace/history      — generation history / prompt viewer
 *   GET /api/admin/ai/workspace/providers    — provider usage dashboard
 *   POST /api/admin/ai/workspace/qc          — run QC checks on arbitrary data
 */
final class AIWorkspaceController
{
    public function overview(Request $req, ?array $auth = null): void
    {
        Response::ok([
            'queue_counts'   => AIWorkspaceService::queueCounts(),
            'provider_status' => \Aethermoor\AI\ProviderHealthService::status(),
        ]);
    }

    public function queue(Request $req, ?array $auth = null): void
    {
        $status      = $req->params['status']          ?? 'generated';
        $contentType = $req->query['content_type']     ?? null;
        $limit       = min((int)($req->query['limit']  ?? 50), 200);

        $result = AIWorkspaceService::queue($status, $contentType, $limit);
        if (!($result['ok'] ?? false)) {
            Response::error('invalid_status', $result['error'] ?? 'Invalid status', 422);
            return;
        }
        Response::ok($result);
    }

    public function compare(Request $req, ?array $auth = null): void
    {
        $idA = (int)($req->query['a'] ?? 0);
        $idB = (int)($req->query['b'] ?? 0);
        if (!$idA || !$idB) {
            Response::error('validation_failed', 'Query params a and b (draft IDs) are required', 422);
            return;
        }
        $result = AIWorkspaceService::compare($idA, $idB);
        if (!($result['ok'] ?? false)) {
            Response::error('compare_failed', $result['error'] ?? 'Compare failed', 422);
            return;
        }
        Response::ok($result);
    }

    public function history(Request $req, ?array $auth = null): void
    {
        $contentType = $req->query['content_type'] ?? null;
        $limit       = min((int)($req->query['limit'] ?? 50), 200);
        $jobs        = AIWorkspaceService::generationHistory($contentType, $limit);
        Response::ok(['jobs' => $jobs, 'count' => count($jobs)]);
    }

    public function providerDashboard(Request $req, ?array $auth = null): void
    {
        Response::ok(AIWorkspaceService::providerDashboard());
    }

    public function runQc(Request $req, ?array $auth = null): void
    {
        $contentType = $req->body['content_type'] ?? '';
        $data        = $req->body['data']         ?? [];

        if (!$contentType || !$data) {
            Response::error('validation_failed', 'content_type and data are required', 422);
            return;
        }

        $warnings = ContentQualityService::check($contentType, $data);
        Response::ok(['content_type' => $contentType, 'warnings' => $warnings, 'warning_count' => count($warnings)]);
    }
}
