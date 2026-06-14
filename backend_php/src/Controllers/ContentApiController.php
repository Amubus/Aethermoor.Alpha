<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Services\ContentApiService;

/**
 * Content API — read-only, auth-required, returns published content.
 * Used by the game client and external integrations.
 */
final class ContentApiController
{
    /** GET /api/content/world */
    public function world(Request $req, ?array $auth = null): void
    {
        Response::ok(ContentApiService::world());
    }

    /** GET /api/content/world/zones/{key} */
    public function zone(Request $req, ?array $auth = null): void
    {
        $key  = $req->params['key'] ?? '';
        $zone = ContentApiService::zone($key);
        if (!$zone) {
            Response::error('not_found', "Zone '$key' not found", 404);
        }
        Response::ok(['zone' => $zone]);
    }

    /** GET /api/content/npcs */
    public function npcs(Request $req, ?array $auth = null): void
    {
        $zoneKey = $req->input('zone_key');
        Response::ok(['npcs' => ContentApiService::npcs($zoneKey)]);
    }

    /** GET /api/content/npcs/{key} */
    public function npc(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        $npc = ContentApiService::npc($key);
        if (!$npc) {
            Response::error('not_found', "NPC '$key' not found", 404);
        }
        Response::ok(['npc' => $npc]);
    }

    /** GET /api/content/monsters */
    public function monsters(Request $req, ?array $auth = null): void
    {
        $zoneKey = $req->input('zone_key');
        Response::ok(['monsters' => ContentApiService::monsters($zoneKey)]);
    }

    /** GET /api/content/monsters/{key} */
    public function monster(Request $req, ?array $auth = null): void
    {
        $key     = $req->params['key'] ?? '';
        $monster = ContentApiService::monster($key);
        if (!$monster) {
            Response::error('not_found', "Monster '$key' not found", 404);
        }
        Response::ok(['monster' => $monster]);
    }

    /** GET /api/content/items */
    public function items(Request $req, ?array $auth = null): void
    {
        $itemType = $req->input('item_type');
        Response::ok(['items' => ContentApiService::items($itemType)]);
    }

    /** GET /api/content/items/{key} */
    public function item(Request $req, ?array $auth = null): void
    {
        $key  = $req->params['key'] ?? '';
        $item = ContentApiService::item($key);
        if (!$item) {
            Response::error('not_found', "Item '$key' not found", 404);
        }
        Response::ok(['item' => $item]);
    }

    /** GET /api/content/skills */
    public function skills(Request $req, ?array $auth = null): void
    {
        Response::ok(['skills' => ContentApiService::skills()]);
    }

    /** GET /api/content/skills/{key} */
    public function skill(Request $req, ?array $auth = null): void
    {
        $key   = $req->params['key'] ?? '';
        $skill = ContentApiService::skill($key);
        if (!$skill) {
            Response::error('not_found', "Skill '$key' not found", 404);
        }
        Response::ok(['skill' => $skill]);
    }

    /** GET /api/content/quests */
    public function quests(Request $req, ?array $auth = null): void
    {
        $chainKey = $req->input('chain_key');
        Response::ok([
            'quests' => ContentApiService::quests($chainKey),
            'chains' => ContentApiService::questChains(),
        ]);
    }

    /** GET /api/content/quests/{key} */
    public function quest(Request $req, ?array $auth = null): void
    {
        $key   = $req->params['key'] ?? '';
        $quest = ContentApiService::quest($key);
        if (!$quest) {
            Response::error('not_found', "Quest '$key' not found", 404);
        }
        Response::ok(['quest' => $quest]);
    }

    /** GET /api/content/events */
    public function events(Request $req, ?array $auth = null): void
    {
        $zoneKey = $req->input('zone_key');
        Response::ok(['events' => ContentApiService::events($zoneKey)]);
    }

    /** GET /api/content/lore */
    public function lore(Request $req, ?array $auth = null): void
    {
        $type   = $req->query['lore_type']  ?? null;
        $region = $req->query['region_key'] ?? null;
        $limit  = min((int)($req->query['limit'] ?? 50), 200);
        $entries = \Aethermoor\Repositories\LoreRepository::list($type, $region, 'published', $limit);
        Response::ok(['lore' => $entries]);
    }

    /** GET /api/content/lore/{key} */
    public function loreEntry(Request $req, ?array $auth = null): void
    {
        $key   = $req->params['key'] ?? '';
        $entry = \Aethermoor\Repositories\LoreRepository::find($key);
        if (!$entry || $entry['status'] !== 'published') {
            Response::error('not_found', "Lore '$key' not found", 404);
            return;
        }
        Response::ok(['lore' => $entry]);
    }

    /** GET /api/content/version — latest published client version */
    public function version(Request $req, ?array $auth = null): void
    {
        $version = ContentApiService::latestVersion();
        if (!$version) {
            Response::ok(['version' => null]);
            return;
        }
        Response::ok([
            'version' => [
                'version_string' => $version['version_string'],
                'version_type'   => $version['version_type'],
                'published_at'   => $version['published_at'],
            ],
        ]);
    }
}
