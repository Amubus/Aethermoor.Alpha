<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\ContentVersionRepository;
use Aethermoor\Services\ContentVersioningService;

/** Content versioning: list, create drafts, transition status, view history. */
final class ContentVersionController
{
    /** GET /api/admin/content/versions?type=monster&status=review */
    public function list(Request $req, ?array $auth = null): void
    {
        $type   = $req->input('type', '');
        $status = $req->input('status');
        $limit  = max(1, min(200, (int)$req->input('limit', 50)));
        if (!$type) {
            Response::error('validation_failed', 'type parameter is required', 422);
        }
        try {
            $versions = ContentVersioningService::list($type, $status, $limit);
        } catch (\InvalidArgumentException $e) {
            Response::error('invalid_type', $e->getMessage(), 422);
        }
        Response::ok(['versions' => $versions]);
    }

    /** GET /api/admin/content/versions/{id} */
    public function show(Request $req, ?array $auth = null): void
    {
        $id      = (int)($req->params['id'] ?? 0);
        $version = ContentVersionRepository::find($id);
        if (!$version) {
            Response::error('not_found', "Version $id not found", 404);
        }
        Response::ok(['version' => $version]);
    }

    /** POST /api/admin/content/versions — create a draft */
    public function createDraft(Request $req, ?array $auth = null): void
    {
        $type    = $req->input('content_type', '');
        $key     = $req->input('content_key', '');
        $data    = $req->input('data', []);
        $notes   = $req->input('notes');
        if (!$type || !$key) {
            Response::error('validation_failed', 'content_type and content_key are required', 422);
        }
        if (!is_array($data)) {
            $data = (array)json_decode((string)$data, true);
        }
        try {
            $result = ContentVersioningService::draft($type, $key, $data, (int)$auth['account_id'], $notes);
        } catch (\InvalidArgumentException $e) {
            Response::error('invalid_type', $e->getMessage(), 422);
        }
        Response::created(['version' => $result['version']]);
    }

    /** POST /api/admin/content/versions/{id}/transition */
    public function transition(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $status = $req->input('status', '');
        if (!$status) {
            Response::error('validation_failed', 'status is required', 422);
        }
        $result = ContentVersioningService::transition($id, $status, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['version' => $result['version']]);
    }

    /** GET /api/admin/content/{type}/{key}/history */
    public function history(Request $req, ?array $auth = null): void
    {
        $type = $req->params['type'] ?? '';
        $key  = $req->params['key']  ?? '';
        try {
            $history = ContentVersioningService::history($type, $key);
        } catch (\InvalidArgumentException $e) {
            Response::error('invalid_type', $e->getMessage(), 422);
        }
        Response::ok(['content_type' => $type, 'content_key' => $key, 'history' => $history]);
    }

    /** GET /api/admin/content/versions/{id}/allowed-transitions */
    public function allowedTransitions(Request $req, ?array $auth = null): void
    {
        $id      = (int)($req->params['id'] ?? 0);
        $version = ContentVersionRepository::find($id);
        if (!$version) {
            Response::error('not_found', "Version $id not found", 404);
        }
        $allowed = ContentVersionRepository::allowedTransitions($version['status']);
        Response::ok(['current_status' => $version['status'], 'allowed_transitions' => $allowed]);
    }
}
