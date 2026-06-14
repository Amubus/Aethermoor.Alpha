<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Services\ItemBuilderService;

/** Item builder: templates, affixes, drop assignment, clone, approval. */
final class ItemBuilderController
{
    public function list(Request $req, ?array $auth = null): void
    {
        $status   = $req->input('status', '');
        $itemType = $req->input('item_type', '');
        $where    = [];
        $params   = [];
        if ($status) {
            $where[]  = 'status = ?';
            $params[] = $status;
        }
        if ($itemType) {
            $where[]  = 'item_type = ?';
            $params[] = $itemType;
        }
        $sql = 'SELECT template_key, name, item_type, equip_slot, level_req, value, status FROM item_templates';
        if ($where) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY item_type, name';
        Response::ok(['items' => Database::fetchAll($sql, $params)]);
    }

    public function show(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        $tpl = Database::fetch('SELECT * FROM item_templates WHERE template_key = ? LIMIT 1', [$key]);
        if (!$tpl) {
            Response::error('not_found', "Item '$key' not found", 404);
        }
        if (isset($tpl['base_stats']) && is_string($tpl['base_stats'])) {
            $tpl['base_stats'] = json_decode($tpl['base_stats'], true) ?? [];
        }
        Response::ok(['item' => $tpl]);
    }

    public function create(Request $req, ?array $auth = null): void
    {
        $result = ItemBuilderService::create($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['item' => $result['item']]);
    }

    public function update(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = ItemBuilderService::update($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['item' => $result['item']]);
    }

    public function delete(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = ItemBuilderService::delete($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    public function clone(Request $req, ?array $auth = null): void
    {
        $key     = $req->params['key'] ?? '';
        $newKey  = $req->input('new_key', '');
        $newName = $req->input('new_name', '');
        if (!$newKey || !$newName) {
            Response::error('validation_failed', 'new_key and new_name are required', 422);
        }
        $result = ItemBuilderService::clone($key, $newKey, $newName, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['item' => $result['item']]);
    }

    public function publish(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = ItemBuilderService::publish($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['item' => $result['item']]);
    }

    public function affixPool(Request $req, ?array $auth = null): void
    {
        $itemType = $req->params['item_type'] ?? $req->input('item_type', 'weapon');
        Response::ok(ItemBuilderService::affixPool($itemType));
    }

    public function assignDrop(Request $req, ?array $auth = null): void
    {
        $key        = $req->params['key'] ?? '';
        $monsterKey = $req->input('monster_key', '');
        $chance     = (float)$req->input('chance', 0.05);
        if (!$monsterKey) {
            Response::error('validation_failed', 'monster_key is required', 422);
        }
        $result = ItemBuilderService::assignDrop($key, $monsterKey, $chance, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }
}
