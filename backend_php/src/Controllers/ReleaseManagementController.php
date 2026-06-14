<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Services\ReleaseManagementService;
use Aethermoor\Services\LauncherNewsService;
use Aethermoor\Services\AssetManifestService;

/**
 * Admin release management: versions, news, patches, distribution dashboard.
 * Requires admin_level >= 2. Publishing requires admin_level >= 3.
 */
final class ReleaseManagementController
{
    // ─── Releases ────────────────────────────────────────────────────────────

    public static function listReleases(Request $req, array $auth): void
    {
        Response::ok(['releases' => ReleaseManagementService::list(true)]);
    }

    public static function createRelease(Request $req, array $auth): void
    {
        $body = $req->body();
        if (empty($body['version_string'])) { Response::error('version_string required', 422); return; }
        try {
            $id      = ReleaseManagementService::create($body);
            $release = ReleaseManagementService::find($id);
            Response::ok(['release' => $release]);
        } catch (\InvalidArgumentException $e) {
            Response::error($e->getMessage(), 422);
        }
    }

    public static function showRelease(Request $req, array $auth, array $params): void
    {
        $id      = (int)($params['id'] ?? 0);
        $release = ReleaseManagementService::find($id);
        if (!$release) { Response::error('Release not found', 404); return; }
        Response::ok(['release' => $release]);
    }

    public static function updateRelease(Request $req, array $auth, array $params): void
    {
        $id      = (int)($params['id'] ?? 0);
        $release = ReleaseManagementService::find($id);
        if (!$release) { Response::error('Release not found', 404); return; }
        if ($release['is_published']) { Response::error('Cannot edit a published release', 422); return; }
        ReleaseManagementService::update($id, $req->body());
        Response::ok(['release' => ReleaseManagementService::find($id)]);
    }

    public static function publishRelease(Request $req, array $auth, array $params): void
    {
        // requires admin_level >= 3 enforced in route
        $id = (int)($params['id'] ?? 0);
        try {
            ReleaseManagementService::publish($id, $auth['account_id']);
            Response::ok(['release' => ReleaseManagementService::find($id)]);
        } catch (\RuntimeException $e) {
            Response::error($e->getMessage(), 422);
        }
    }

    public static function rollbackRelease(Request $req, array $auth, array $params): void
    {
        $id = (int)($params['id'] ?? 0);
        try {
            ReleaseManagementService::rollback($id, $auth['account_id']);
            Response::ok(['release' => ReleaseManagementService::find($id)]);
        } catch (\RuntimeException $e) {
            Response::error($e->getMessage(), 422);
        }
    }

    public static function releaseHistory(Request $req, array $auth): void
    {
        Response::ok(['history' => ReleaseManagementService::history()]);
    }

    public static function registerPatch(Request $req, array $auth): void
    {
        $body = $req->body();
        if (empty($body['from_version']) || empty($body['to_version'])) {
            Response::error('from_version and to_version required', 422); return;
        }
        ReleaseManagementService::registerPatch($body['from_version'], $body['to_version'], $body);
        Response::ok(['registered' => true]);
    }

    // ─── News ────────────────────────────────────────────────────────────────

    public static function listNews(Request $req, array $auth): void
    {
        Response::ok(['news' => LauncherNewsService::list(true)]);
    }

    public static function createNews(Request $req, array $auth): void
    {
        $body = $req->body();
        if (empty($body['title']) || empty($body['body'])) {
            Response::error('title and body required', 422); return;
        }
        $id   = LauncherNewsService::create($body, $auth['account_id']);
        Response::ok(['news' => LauncherNewsService::find($id)]);
    }

    public static function updateNews(Request $req, array $auth, array $params): void
    {
        $id   = (int)($params['id'] ?? 0);
        $item = LauncherNewsService::find($id);
        if (!$item) { Response::error('News not found', 404); return; }
        LauncherNewsService::update($id, $req->body());
        Response::ok(['news' => LauncherNewsService::find($id)]);
    }

    public static function deleteNews(Request $req, array $auth, array $params): void
    {
        $id = (int)($params['id'] ?? 0);
        LauncherNewsService::delete($id);
        Response::ok(['deleted' => $id]);
    }

    // ─── Dashboard ───────────────────────────────────────────────────────────

    public static function dashboard(Request $req, array $auth): void
    {
        Response::ok([
            'latest_release'  => ReleaseManagementService::latestPublished(),
            'total_releases'  => count(ReleaseManagementService::list(true)),
            'manifest_summary'=> AssetManifestService::summary(),
            'recent_news'     => LauncherNewsService::latest(5),
        ]);
    }
}
