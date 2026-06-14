<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\ClientVersionRepository;
use Aethermoor\Services\ClientPublishingService;

/** Client publishing pipeline: version management, manifest, patch notes, asset publishing. */
final class ClientPublishingController
{
    /** GET /api/admin/publishing/versions */
    public function list(Request $req, ?array $auth = null): void
    {
        $status = $req->input('status');
        $limit  = max(1, min(100, (int)$req->input('limit', 25)));
        Response::ok(['versions' => ClientVersionRepository::all($status, $limit)]);
    }

    /** POST /api/admin/publishing/versions */
    public function create(Request $req, ?array $auth = null): void
    {
        $version = $req->input('version', '');
        $type    = $req->input('version_type', 'minor');
        if (!$version) {
            Response::error('validation_failed', 'version is required', 422);
        }
        $result = ClientPublishingService::createVersion($version, $type, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['version' => $result['version']]);
    }

    /** GET /api/admin/publishing/versions/{id} */
    public function show(Request $req, ?array $auth = null): void
    {
        $id      = (int)($req->params['id'] ?? 0);
        $version = ClientVersionRepository::find($id);
        if (!$version) {
            Response::error('not_found', "Version $id not found", 404);
        }
        Response::ok(['version' => $version]);
    }

    /** PUT /api/admin/publishing/versions/{id} */
    public function update(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $result = ClientPublishingService::updateVersion($id, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['version' => $result['version']]);
    }

    /** POST /api/admin/publishing/versions/{id}/publish */
    public function publish(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $result = ClientPublishingService::publishVersion($id, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['version' => $result['version']]);
    }

    /** DELETE /api/admin/publishing/versions/{id} */
    public function delete(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $result = ClientPublishingService::deleteVersion($id, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    /** GET /api/admin/publishing/versions/{id}/manifest */
    public function manifest(Request $req, ?array $auth = null): void
    {
        $id      = (int)($req->params['id'] ?? 0);
        $version = ClientVersionRepository::find($id);
        if (!$version) {
            Response::error('not_found', "Version $id not found", 404);
        }
        // Regenerate manifest on demand
        $manifest = ClientPublishingService::generateManifest($version['version_string']);
        Response::ok(['manifest' => $manifest]);
    }

    /** GET /api/admin/publishing/versions/{id}/patch-notes */
    public function getPatchNotes(Request $req, ?array $auth = null): void
    {
        $id      = (int)($req->params['id'] ?? 0);
        $version = ClientVersionRepository::find($id);
        if (!$version) {
            Response::error('not_found', "Version $id not found", 404);
        }
        Response::ok([
            'version_string' => $version['version_string'],
            'patch_notes_md' => $version['patch_notes_md'] ?? '',
        ]);
    }

    /** PUT /api/admin/publishing/versions/{id}/patch-notes */
    public function setPatchNotes(Request $req, ?array $auth = null): void
    {
        $id       = (int)($req->params['id'] ?? 0);
        $markdown = $req->input('markdown', '');
        $result   = ClientPublishingService::setPatchNotes($id, $markdown, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['version' => $result['version']]);
    }

    /** PUT /api/admin/publishing/versions/{id}/assets */
    public function setAssets(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $assets = $req->input('assets', []);
        if (!is_array($assets)) {
            Response::error('validation_failed', 'assets must be an array', 422);
        }
        $result = ClientPublishingService::setAssets($id, $assets, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['version' => $result['version']]);
    }

    /** GET /api/publishing/latest — public endpoint for launcher to check for updates */
    public function latestPublic(Request $req, ?array $auth = null): void
    {
        $version = ClientPublishingService::latestPublished();
        if (!$version) {
            Response::ok(['version' => null, 'message' => 'No published version yet']);
            return;
        }
        // Strip private fields for public consumption
        $public = [
            'version_string' => $version['version_string'],
            'version_type'   => $version['version_type'],
            'published_at'   => $version['published_at'],
            'manifest'       => $version['manifest'] ?? null,
            'patch_notes_md' => $version['patch_notes_md'] ?? '',
        ];
        Response::ok(['version' => $public]);
    }
}
