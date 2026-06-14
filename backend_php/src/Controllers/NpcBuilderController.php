<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\NpcBuilderRepository;
use Aethermoor\Services\NpcBuilderService;

/** NPC builder: NPC templates, dialogues, shops, factions. All admin-gated. */
final class NpcBuilderController
{
    // ─── NPC Templates ────────────────────────────────────────────────────────

    public function listNpcs(Request $req, ?array $auth = null): void
    {
        $status  = $req->input('status');
        $zoneKey = $req->input('zone_key');
        Response::ok(['npcs' => NpcBuilderRepository::allNpcs($status, $zoneKey)]);
    }

    public function createNpc(Request $req, ?array $auth = null): void
    {
        $result = NpcBuilderService::createNpc($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['npc' => $result['npc']]);
    }

    public function showNpc(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        $npc = NpcBuilderRepository::findNpc($key);
        if (!$npc) {
            Response::error('not_found', "NPC '$key' not found", 404);
        }
        Response::ok(['npc' => $npc]);
    }

    public function updateNpc(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::updateNpc($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['npc' => $result['npc']]);
    }

    public function deleteNpc(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::deleteNpc($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 404);
        }
        Response::ok($result);
    }

    public function publishNpc(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::publishNpc($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['npc' => $result['npc']]);
    }

    // ─── Dialogues ────────────────────────────────────────────────────────────

    public function listDialogues(Request $req, ?array $auth = null): void
    {
        Response::ok(['dialogues' => NpcBuilderRepository::allDialogues()]);
    }

    public function createDialogue(Request $req, ?array $auth = null): void
    {
        $result = NpcBuilderService::createDialogue($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['dialogue' => $result['dialogue']]);
    }

    public function showDialogue(Request $req, ?array $auth = null): void
    {
        $key      = $req->params['key'] ?? '';
        $dialogue = NpcBuilderRepository::findDialogue($key);
        if (!$dialogue) {
            Response::error('not_found', "Dialogue '$key' not found", 404);
        }
        Response::ok(['dialogue' => $dialogue]);
    }

    public function updateDialogue(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::updateDialogue($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['dialogue' => $result['dialogue']]);
    }

    public function deleteDialogue(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::deleteDialogue($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 404);
        }
        Response::ok($result);
    }

    // ─── Shops ────────────────────────────────────────────────────────────────

    public function listShops(Request $req, ?array $auth = null): void
    {
        Response::ok(['shops' => NpcBuilderRepository::allShops()]);
    }

    public function createShop(Request $req, ?array $auth = null): void
    {
        $result = NpcBuilderService::createShop($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['shop' => $result['shop']]);
    }

    public function showShop(Request $req, ?array $auth = null): void
    {
        $key  = $req->params['key'] ?? '';
        $shop = NpcBuilderRepository::findShop($key);
        if (!$shop) {
            Response::error('not_found', "Shop '$key' not found", 404);
        }
        Response::ok(['shop' => $shop]);
    }

    public function updateShop(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::updateShop($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['shop' => $result['shop']]);
    }

    public function deleteShop(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::deleteShop($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 404);
        }
        Response::ok($result);
    }

    public function addShopItem(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::addShopItem($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['shop' => $result['shop']]);
    }

    public function removeShopItem(Request $req, ?array $auth = null): void
    {
        $key     = $req->params['key'] ?? '';
        $itemKey = $req->params['item_key'] ?? '';
        $result  = NpcBuilderService::removeShopItem($key, $itemKey, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 404);
        }
        Response::ok(['shop' => $result['shop']]);
    }

    // ─── Factions ─────────────────────────────────────────────────────────────

    public function listFactions(Request $req, ?array $auth = null): void
    {
        Response::ok(['factions' => NpcBuilderRepository::allFactions()]);
    }

    public function createFaction(Request $req, ?array $auth = null): void
    {
        $result = NpcBuilderService::createFaction($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['faction' => $result['faction']]);
    }

    public function showFaction(Request $req, ?array $auth = null): void
    {
        $key     = $req->params['key'] ?? '';
        $faction = NpcBuilderRepository::findFaction($key);
        if (!$faction) {
            Response::error('not_found', "Faction '$key' not found", 404);
        }
        Response::ok(['faction' => $faction]);
    }

    public function updateFaction(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::updateFaction($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['faction' => $result['faction']]);
    }

    public function deleteFaction(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = NpcBuilderService::deleteFaction($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 404);
        }
        Response::ok($result);
    }
}
