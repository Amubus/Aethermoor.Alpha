<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Repositories\RegionRepository;

/** CRUD + versioning for regions, zones, events, spawn rules, and weather. */
final class WorldBuilderService
{
    // ─── Regions ─────────────────────────────────────────────────────────────

    public static function createRegion(array $data, int $actorId): array
    {
        if (empty($data['region_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'region_key and name are required');
        }
        if (Database::fetch('SELECT 1 FROM regions WHERE region_key = ? LIMIT 1', [$data['region_key']])) {
            return self::err('duplicate_key', "Region '{$data['region_key']}' already exists");
        }
        $id = RegionRepository::createRegion($data);
        ContentVersioningService::draft('region', $data['region_key'], $data, $actorId, 'Initial creation');
        AuditRepository::log($actorId, 'world.region.create', $data['region_key'], ['id' => $id], '');
        return ['ok' => true, 'region' => RegionRepository::findRegion($data['region_key'])];
    }

    public static function updateRegion(string $regionKey, array $data, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM regions WHERE region_key = ? LIMIT 1', [$regionKey])) {
            return self::err('not_found', "Region '$regionKey' not found");
        }
        RegionRepository::updateRegion($regionKey, $data);
        AuditRepository::log($actorId, 'world.region.update', $regionKey, $data, '');
        return ['ok' => true, 'region' => RegionRepository::findRegion($regionKey)];
    }

    public static function deleteRegion(string $regionKey, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM regions WHERE region_key = ? LIMIT 1', [$regionKey])) {
            return self::err('not_found', "Region '$regionKey' not found");
        }
        RegionRepository::deleteRegion($regionKey);
        AuditRepository::log($actorId, 'world.region.delete', $regionKey, [], '');
        return ['ok' => true, 'deleted' => $regionKey];
    }

    public static function cloneRegion(string $sourceKey, string $newKey, string $newName, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM regions WHERE region_key = ? LIMIT 1', [$sourceKey])) {
            return self::err('not_found', "Source region '$sourceKey' not found");
        }
        if (Database::fetch('SELECT 1 FROM regions WHERE region_key = ? LIMIT 1', [$newKey])) {
            return self::err('duplicate_key', "Region '$newKey' already exists");
        }
        RegionRepository::cloneRegion($sourceKey, $newKey, $newName);
        AuditRepository::log($actorId, 'world.region.clone', $newKey, ['source' => $sourceKey], '');
        return ['ok' => true, 'region' => RegionRepository::findRegion($newKey)];
    }

    // ─── Zones ────────────────────────────────────────────────────────────────

    public static function createZone(array $data, int $actorId): array
    {
        if (empty($data['zone_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'zone_key and name are required');
        }
        if (Database::fetch('SELECT 1 FROM zones WHERE zone_key = ? LIMIT 1', [$data['zone_key']])) {
            return self::err('duplicate_key', "Zone '{$data['zone_key']}' already exists");
        }
        $extraData = array_diff_key($data, array_flip(['zone_key','name','level_min','level_max','region_key','status','weather_enabled']));
        Database::run(
            'INSERT INTO zones (zone_key, name, level_min, level_max, region_key, status, data)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                $data['zone_key'], $data['name'],
                (int)($data['level_min'] ?? 1), (int)($data['level_max'] ?? 5),
                $data['region_key'] ?? null, $data['status'] ?? 'draft',
                $extraData ? json_encode($extraData) : null,
            ]
        );
        ContentVersioningService::draft('zone', $data['zone_key'], $data, $actorId, 'Initial creation');
        AuditRepository::log($actorId, 'world.zone.create', $data['zone_key'], $data, '');
        $zone = Database::fetch('SELECT * FROM zones WHERE zone_key = ? LIMIT 1', [$data['zone_key']]);
        return ['ok' => true, 'zone' => $zone];
    }

    public static function updateZone(string $zoneKey, array $data, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM zones WHERE zone_key = ? LIMIT 1', [$zoneKey])) {
            return self::err('not_found', "Zone '$zoneKey' not found");
        }
        $sets   = [];
        $params = [];
        foreach (['name', 'level_min', 'level_max', 'region_key', 'status', 'weather_enabled'] as $f) {
            if (array_key_exists($f, $data)) {
                $sets[]   = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if ($sets) {
            $params[] = $zoneKey;
            Database::run('UPDATE zones SET ' . implode(', ', $sets) . ' WHERE zone_key = ?', $params);
        }
        AuditRepository::log($actorId, 'world.zone.update', $zoneKey, $data, '');
        return ['ok' => true, 'zone' => Database::fetch('SELECT * FROM zones WHERE zone_key = ? LIMIT 1', [$zoneKey])];
    }

    public static function cloneZone(string $sourceKey, string $newKey, string $newName, int $actorId): array
    {
        $src = Database::fetch('SELECT * FROM zones WHERE zone_key = ? LIMIT 1', [$sourceKey]);
        if (!$src) {
            return self::err('not_found', "Zone '$sourceKey' not found");
        }
        if (Database::fetch('SELECT 1 FROM zones WHERE zone_key = ? LIMIT 1', [$newKey])) {
            return self::err('duplicate_key', "Zone '$newKey' already exists");
        }
        Database::run(
            'INSERT INTO zones (zone_key, name, level_min, level_max, region_key, status, data)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$newKey, $newName, $src['level_min'], $src['level_max'],
             $src['region_key'], 'draft', $src['data']]
        );
        AuditRepository::log($actorId, 'world.zone.clone', $newKey, ['source' => $sourceKey], '');
        return ['ok' => true, 'zone' => Database::fetch('SELECT * FROM zones WHERE zone_key = ? LIMIT 1', [$newKey])];
    }

    // ─── Weather ─────────────────────────────────────────────────────────────

    public static function createWeather(array $data, int $actorId): array
    {
        if (empty($data['weather_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'weather_key and name are required');
        }
        if (Database::fetch('SELECT 1 FROM weather_templates WHERE weather_key = ? LIMIT 1', [$data['weather_key']])) {
            return self::err('duplicate_key', "Weather '{$data['weather_key']}' already exists");
        }
        $id = RegionRepository::createWeather($data);
        AuditRepository::log($actorId, 'world.weather.create', $data['weather_key'], ['id' => $id], '');
        return ['ok' => true, 'weather' => RegionRepository::findWeather($data['weather_key'])];
    }

    public static function setZoneWeather(string $zoneKey, string $weatherKey, ?int $durationMinutes, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM zones WHERE zone_key = ? LIMIT 1', [$zoneKey])) {
            return self::err('not_found', "Zone '$zoneKey' not found");
        }
        if (!Database::fetch('SELECT 1 FROM weather_templates WHERE weather_key = ? LIMIT 1', [$weatherKey])) {
            return self::err('not_found', "Weather '$weatherKey' not found");
        }
        RegionRepository::setZoneWeather($zoneKey, $weatherKey, $durationMinutes);
        AuditRepository::log($actorId, 'world.zone_weather.set', $zoneKey,
            ['weather_key' => $weatherKey, 'duration_minutes' => $durationMinutes], '');
        return ['ok' => true, 'zone_key' => $zoneKey, 'weather_key' => $weatherKey];
    }

    // ─── World Events ─────────────────────────────────────────────────────────

    public static function createEvent(array $data, int $actorId): array
    {
        if (empty($data['event_key']) || empty($data['name'])) {
            return self::err('validation_failed', 'event_key and name are required');
        }
        if (Database::fetch('SELECT 1 FROM world_events WHERE event_key = ? LIMIT 1', [$data['event_key']])) {
            return self::err('duplicate_key', "Event '{$data['event_key']}' already exists");
        }
        $id = RegionRepository::createEvent($data);
        ContentVersioningService::draft('event', $data['event_key'], $data, $actorId, 'Initial creation');
        AuditRepository::log($actorId, 'world.event.create', $data['event_key'], ['id' => $id], '');
        return ['ok' => true, 'event' => RegionRepository::findEvent($data['event_key'])];
    }

    public static function updateEvent(string $eventKey, array $data, int $actorId): array
    {
        if (!Database::fetch('SELECT 1 FROM world_events WHERE event_key = ? LIMIT 1', [$eventKey])) {
            return self::err('not_found', "Event '$eventKey' not found");
        }
        RegionRepository::updateEvent($eventKey, $data);
        AuditRepository::log($actorId, 'world.event.update', $eventKey, $data, '');
        return ['ok' => true, 'event' => RegionRepository::findEvent($eventKey)];
    }

    // ─── Spawn Rules ──────────────────────────────────────────────────────────

    public static function createSpawnRule(array $data, int $actorId): array
    {
        if (empty($data['rule_key']) || empty($data['zone_key']) || empty($data['monster_key'])) {
            return self::err('validation_failed', 'rule_key, zone_key, and monster_key are required');
        }
        if (Database::fetch('SELECT 1 FROM spawn_rules WHERE rule_key = ? LIMIT 1', [$data['rule_key']])) {
            return self::err('duplicate_key', "Rule '{$data['rule_key']}' already exists");
        }
        $id = RegionRepository::createSpawnRule($data);
        AuditRepository::log($actorId, 'world.spawn_rule.create', $data['rule_key'], ['id' => $id], '');
        return ['ok' => true, 'spawn_rule' => RegionRepository::findSpawnRule($id)];
    }

    public static function updateSpawnRule(int $id, array $data, int $actorId): array
    {
        if (!RegionRepository::findSpawnRule($id)) {
            return self::err('not_found', "Spawn rule $id not found");
        }
        RegionRepository::updateSpawnRule($id, $data);
        AuditRepository::log($actorId, 'world.spawn_rule.update', (string)$id, $data, '');
        return ['ok' => true, 'spawn_rule' => RegionRepository::findSpawnRule($id)];
    }

    public static function deleteSpawnRule(int $id, int $actorId): array
    {
        if (!RegionRepository::findSpawnRule($id)) {
            return self::err('not_found', "Spawn rule $id not found");
        }
        RegionRepository::deleteSpawnRule($id);
        AuditRepository::log($actorId, 'world.spawn_rule.delete', (string)$id, [], '');
        return ['ok' => true, 'deleted' => $id];
    }

    private static function err(string $code, string $msg): array
    {
        return ['ok' => false, 'error' => $code, 'message' => $msg];
    }
}
