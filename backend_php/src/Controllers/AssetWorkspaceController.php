<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Services\AssetAuditService;
use Aethermoor\Services\AssetWorkspaceService;
use Aethermoor\Services\AssetManifestService;
use Aethermoor\Repositories\AssetGenerationRepository;

final class AssetWorkspaceController
{
    // ─── Queues / browse ─────────────────────────────────────────────────────

    public static function queues(Request $req, array $auth): void
    {
        $assetType = $req->query()['asset_type'] ?? 'sprite';
        Response::ok(['queues' => AssetWorkspaceService::queues($assetType)]);
    }

    public static function statusOverview(Request $req, array $auth): void
    {
        Response::ok(['overview' => AssetWorkspaceService::statusOverview()]);
    }

    public static function search(Request $req, array $auth): void
    {
        $q = $req->query();
        if (empty($q['q'])) { Response::error('Missing search query', 422); return; }
        $results = AssetWorkspaceService::search(
            $q['q'],
            $q['asset_type'] ?? null,
            min((int)($q['limit'] ?? 50), 200)
        );
        Response::ok(['results' => $results]);
    }

    // ─── Version history / comparison ────────────────────────────────────────

    public static function versionHistory(Request $req, array $auth): void
    {
        $q = $req->query();
        if (empty($q['asset_type']) || empty($q['content_key'])) {
            Response::error('asset_type and content_key required', 422); return;
        }
        $history = AssetWorkspaceService::versionHistory($q['asset_type'], $q['content_key']);
        Response::ok(['history' => $history]);
    }

    public static function compare(Request $req, array $auth): void
    {
        $q = $req->query();
        $a = (int)($q['a'] ?? 0);
        $b = (int)($q['b'] ?? 0);
        if (!$a || !$b) { Response::error('Both draft IDs (a, b) required', 422); return; }
        Response::ok(AssetWorkspaceService::compare($a, $b));
    }

    // ─── Workflow actions ─────────────────────────────────────────────────────

    public static function review(Request $req, array $auth, array $params): void
    {
        $draftId = (int)($params['id'] ?? 0);
        $body    = $req->body();
        $result  = AssetAuditService::review($draftId, $auth['account_id'], $body['notes'] ?? '');
        self::respond($result);
    }

    public static function approve(Request $req, array $auth, array $params): void
    {
        $draftId = (int)($params['id'] ?? 0);
        $result  = AssetAuditService::approve($draftId, $auth['account_id']);
        self::respond($result);
    }

    public static function reject(Request $req, array $auth, array $params): void
    {
        $draftId = (int)($params['id'] ?? 0);
        $body    = $req->body();
        if (empty($body['reason'])) { Response::error('Rejection reason required', 422); return; }
        $result  = AssetAuditService::reject($draftId, $auth['account_id'], $body['reason']);
        self::respond($result);
    }

    public static function publish(Request $req, array $auth, array $params): void
    {
        $draftId = (int)($params['id'] ?? 0);
        $body    = $req->body();
        // Allow setting content_key at publish time if not set during generation
        if (!empty($body['content_key'])) {
            $draft = AssetGenerationRepository::findDraft($draftId);
            if ($draft && !$draft['content_key']) {
                AssetGenerationRepository::transitionDraft($draftId, $draft['status'], [
                    'content_key' => $body['content_key'],
                ]);
            }
        }
        $result = AssetAuditService::publish($draftId, $auth['account_id']);
        self::respond($result);
    }

    public static function archive(Request $req, array $auth, array $params): void
    {
        $draftId = (int)($params['id'] ?? 0);
        $result  = AssetAuditService::archive($draftId, $auth['account_id']);
        self::respond($result);
    }

    public static function rollback(Request $req, array $auth): void
    {
        $body = $req->body();
        if (empty($body['asset_type']) || empty($body['content_key'])) {
            Response::error('asset_type and content_key required', 422); return;
        }
        $result = AssetAuditService::rollback(
            $body['asset_type'], $body['content_key'], $auth['account_id']
        );
        self::respond($result);
    }

    // ─── Usage + manifest ────────────────────────────────────────────────────

    public static function usageSummary(Request $req, array $auth): void
    {
        $days = (int)($req->query()['days'] ?? 30);
        Response::ok(AssetWorkspaceService::usageSummary($days));
    }

    public static function manifestSummary(Request $req, array $auth): void
    {
        Response::ok(AssetWorkspaceService::manifestSummary());
    }

    public static function activeAssets(Request $req, array $auth): void
    {
        $assetType = $req->query()['asset_type'] ?? null;
        Response::ok(['assets' => AssetWorkspaceService::activeAssets($assetType)]);
    }

    public static function packagePatch(Request $req, array $auth): void
    {
        $body    = $req->body();
        $version = trim($body['version'] ?? '');
        if (!$version || !preg_match('/^[\w.\-]+$/', $version)) {
            Response::error('Valid version tag required', 422); return;
        }
        $result = AssetManifestService::packagePatch($version);
        self::respond($result);
    }

    // ─── Helper ──────────────────────────────────────────────────────────────

    private static function respond(array $result): void
    {
        if ($result['ok']) { Response::ok($result); }
        else               { Response::error($result['error'] ?? 'Operation failed', 422); }
    }
}
