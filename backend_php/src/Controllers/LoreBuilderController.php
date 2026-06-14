<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\LoreRepository;

/**
 * Manual lore CRUD (complementing the AI-assisted generator).
 * Admins can also author lore by hand.
 */
final class LoreBuilderController
{
    public function index(Request $req, ?array $auth = null): void
    {
        $type   = $req->query['lore_type']  ?? null;
        $region = $req->query['region_key'] ?? null;
        $status = $req->query['status']     ?? null;
        $limit  = min((int)($req->query['limit'] ?? 50), 200);
        Response::ok(['lore' => LoreRepository::list($type, $region, $status, $limit)]);
    }

    public function show(Request $req, ?array $auth = null): void
    {
        $entry = LoreRepository::find($req->params['key'] ?? '');
        if (!$entry) { Response::error('not_found', 'Lore entry not found', 404); return; }
        Response::ok(['lore' => $entry]);
    }

    public function create(Request $req, ?array $auth = null): void
    {
        $data = $req->all();
        if (empty($data['lore_key']) || empty($data['title']) || empty($data['content'])) {
            Response::error('validation_failed', 'lore_key, title, and content are required', 422);
            return;
        }
        if (LoreRepository::exists($data['lore_key'])) {
            Response::error('duplicate_key', "Lore '{$data['lore_key']}' already exists", 409);
            return;
        }
        LoreRepository::create($data);
        AuditRepository::log((int)$auth['account_id'], 'lore.create', $data['lore_key'], $data, '');
        Response::created(['lore' => LoreRepository::find($data['lore_key'])]);
    }

    public function update(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        if (!LoreRepository::exists($key)) {
            Response::error('not_found', 'Lore entry not found', 404);
            return;
        }
        LoreRepository::update($key, $req->all());
        AuditRepository::log((int)$auth['account_id'], 'lore.update', $key, $req->all(), '');
        Response::ok(['lore' => LoreRepository::find($key)]);
    }

    public function delete(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        if (!LoreRepository::exists($key)) {
            Response::error('not_found', 'Lore entry not found', 404);
            return;
        }
        LoreRepository::delete($key);
        AuditRepository::log((int)$auth['account_id'], 'lore.delete', $key, [], '');
        Response::ok(['deleted' => $key]);
    }

    public function publish(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        if (!LoreRepository::exists($key)) {
            Response::error('not_found', 'Lore entry not found', 404);
            return;
        }
        LoreRepository::update($key, ['status' => 'published']);
        AuditRepository::log((int)$auth['account_id'], 'lore.publish', $key, [], '');
        Response::ok(['lore' => LoreRepository::find($key)]);
    }
}
