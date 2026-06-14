<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\RegionRepository;
use Aethermoor\Services\WorldBuilderService;

/** World builder: regions, zones, events, spawn rules, weather. All admin-gated. */
final class WorldBuilderController
{
    // ─── Regions ─────────────────────────────────────────────────────────────

    public function listRegions(Request $req, ?array $auth = null): void
    {
        $status = $req->input('status', '');
        Response::ok(['regions' => RegionRepository::allRegions($status)]);
    }

    public function createRegion(Request $req, ?array $auth = null): void
    {
        $data   = $req->all();
        $result = WorldBuilderService::createRegion($data, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['region' => $result['region']]);
    }

    public function showRegion(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $region = RegionRepository::findRegion($key);
        if (!$region) {
            Response::error('not_found', "Region '$key' not found", 404);
        }
        Response::ok(['region' => $region]);
    }

    public function updateRegion(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = WorldBuilderService::updateRegion($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['region' => $result['region']]);
    }

    public function deleteRegion(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = WorldBuilderService::deleteRegion($key, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 404);
        }
        Response::ok($result);
    }

    public function cloneRegion(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $newKey = $req->input('new_key', '');
        $newName = $req->input('new_name', '');
        if (!$newKey || !$newName) {
            Response::error('validation_failed', 'new_key and new_name are required', 422);
        }
        $result = WorldBuilderService::cloneRegion($key, $newKey, $newName, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['region' => $result['region']]);
    }

    // ─── Zones ────────────────────────────────────────────────────────────────

    public function listZones(Request $req, ?array $auth = null): void
    {
        $rows = Database::fetchAll('SELECT * FROM zones ORDER BY level_min, name');
        Response::ok(['zones' => $rows]);
    }

    public function createZone(Request $req, ?array $auth = null): void
    {
        $result = WorldBuilderService::createZone($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['zone' => $result['zone']]);
    }

    public function updateZone(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = WorldBuilderService::updateZone($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['zone' => $result['zone']]);
    }

    public function cloneZone(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $newKey  = $req->input('new_key', '');
        $newName = $req->input('new_name', '');
        if (!$newKey || !$newName) {
            Response::error('validation_failed', 'new_key and new_name are required', 422);
        }
        $result = WorldBuilderService::cloneZone($key, $newKey, $newName, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['zone' => $result['zone']]);
    }

    // ─── World Events ─────────────────────────────────────────────────────────

    public function listEvents(Request $req, ?array $auth = null): void
    {
        $status = $req->input('status');
        Response::ok(['events' => RegionRepository::allEvents($status)]);
    }

    public function createEvent(Request $req, ?array $auth = null): void
    {
        $result = WorldBuilderService::createEvent($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['event' => $result['event']]);
    }

    public function showEvent(Request $req, ?array $auth = null): void
    {
        $key   = $req->params['key'] ?? '';
        $event = RegionRepository::findEvent($key);
        if (!$event) {
            Response::error('not_found', "Event '$key' not found", 404);
        }
        Response::ok(['event' => $event]);
    }

    public function updateEvent(Request $req, ?array $auth = null): void
    {
        $key    = $req->params['key'] ?? '';
        $result = WorldBuilderService::updateEvent($key, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['event' => $result['event']]);
    }

    public function deleteEvent(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        if (!RegionRepository::findEvent($key)) {
            Response::error('not_found', "Event '$key' not found", 404);
        }
        RegionRepository::deleteEvent($key);
        Response::ok(['deleted' => $key]);
    }

    // ─── Weather ─────────────────────────────────────────────────────────────

    public function listWeather(Request $req, ?array $auth = null): void
    {
        Response::ok(['weather_templates' => RegionRepository::allWeather()]);
    }

    public function createWeather(Request $req, ?array $auth = null): void
    {
        $result = WorldBuilderService::createWeather($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['weather' => $result['weather']]);
    }

    public function updateWeather(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        RegionRepository::updateWeather($key, $req->all());
        $weather = RegionRepository::findWeather($key);
        if (!$weather) {
            Response::error('not_found', "Weather '$key' not found", 404);
        }
        Response::ok(['weather' => $weather]);
    }

    public function deleteWeather(Request $req, ?array $auth = null): void
    {
        $key = $req->params['key'] ?? '';
        if (!RegionRepository::findWeather($key)) {
            Response::error('not_found', "Weather '$key' not found", 404);
        }
        RegionRepository::deleteWeather($key);
        Response::ok(['deleted' => $key]);
    }

    public function setZoneWeather(Request $req, ?array $auth = null): void
    {
        $zoneKey   = $req->params['key'] ?? '';
        $weatherKey = $req->input('weather_key', '');
        $duration  = $req->input('duration_minutes') ? (int)$req->input('duration_minutes') : null;
        if (!$weatherKey) {
            Response::error('validation_failed', 'weather_key is required', 422);
        }
        $result = WorldBuilderService::setZoneWeather($zoneKey, $weatherKey, $duration, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok($result);
    }

    // ─── Spawn Rules ──────────────────────────────────────────────────────────

    public function listSpawnRules(Request $req, ?array $auth = null): void
    {
        $zoneKey = $req->input('zone_key');
        Response::ok(['spawn_rules' => RegionRepository::allSpawnRules($zoneKey)]);
    }

    public function createSpawnRule(Request $req, ?array $auth = null): void
    {
        $result = WorldBuilderService::createSpawnRule($req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::created(['spawn_rule' => $result['spawn_rule']]);
    }

    public function updateSpawnRule(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $result = WorldBuilderService::updateSpawnRule($id, $req->all(), (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 422);
        }
        Response::ok(['spawn_rule' => $result['spawn_rule']]);
    }

    public function deleteSpawnRule(Request $req, ?array $auth = null): void
    {
        $id     = (int)($req->params['id'] ?? 0);
        $result = WorldBuilderService::deleteSpawnRule($id, (int)$auth['account_id']);
        if (!$result['ok']) {
            Response::error($result['error'], $result['message'], 404);
        }
        Response::ok($result);
    }
}
