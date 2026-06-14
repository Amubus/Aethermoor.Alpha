<?php
namespace Aethermoor\Repositories;

use Aethermoor\Core\Database;

/** Regions, weather templates, zone weather, and world events. */
final class RegionRepository
{
    // ─── Regions ─────────────────────────────────────────────────────────────

    public static function allRegions(string $status = ''): array
    {
        if ($status) {
            return Database::fetchAll('SELECT * FROM regions WHERE status = ? ORDER BY name', [$status]);
        }
        return Database::fetchAll('SELECT * FROM regions ORDER BY name');
    }

    public static function findRegion(string $regionKey): ?array
    {
        $region = Database::fetch('SELECT * FROM regions WHERE region_key = ? LIMIT 1', [$regionKey]);
        if ($region) {
            $region['zones'] = Database::fetchAll(
                'SELECT * FROM zones WHERE region_key = ? ORDER BY name', [$regionKey]
            );
        }
        return $region;
    }

    public static function createRegion(array $data): int
    {
        return Database::insert(
            'INSERT INTO regions (region_key, name, description, level_min, level_max, status, data_json)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                $data['region_key'], $data['name'], $data['description'] ?? null,
                (int)($data['level_min'] ?? 1), (int)($data['level_max'] ?? 10),
                $data['status'] ?? 'published',
                isset($data['data_json']) ? json_encode($data['data_json']) : null,
            ]
        );
    }

    public static function updateRegion(string $regionKey, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['name', 'description', 'level_min', 'level_max', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (array_key_exists('data_json', $data)) {
            $fields[] = 'data_json = ?';
            $params[] = is_array($data['data_json']) ? json_encode($data['data_json']) : $data['data_json'];
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $regionKey;
        Database::run('UPDATE regions SET ' . implode(', ', $fields) . ' WHERE region_key = ?', $params);
    }

    public static function deleteRegion(string $regionKey): void
    {
        Database::run('DELETE FROM regions WHERE region_key = ?', [$regionKey]);
    }

    public static function cloneRegion(string $sourceKey, string $newKey, string $newName): int
    {
        $src = Database::fetch('SELECT * FROM regions WHERE region_key = ? LIMIT 1', [$sourceKey]);
        if (!$src) {
            throw new \RuntimeException("Region '$sourceKey' not found");
        }
        return Database::insert(
            'INSERT INTO regions (region_key, name, description, level_min, level_max, status, data_json)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$newKey, $newName, $src['description'], $src['level_min'], $src['level_max'],
             'draft', $src['data_json']]
        );
    }

    // ─── Weather ─────────────────────────────────────────────────────────────

    public static function allWeather(): array
    {
        return Database::fetchAll('SELECT * FROM weather_templates ORDER BY name');
    }

    public static function findWeather(string $weatherKey): ?array
    {
        return Database::fetch('SELECT * FROM weather_templates WHERE weather_key = ? LIMIT 1', [$weatherKey]);
    }

    public static function createWeather(array $data): int
    {
        return Database::insert(
            'INSERT INTO weather_templates (weather_key, name, description, effects_json, visual_key, status)
             VALUES (?, ?, ?, ?, ?, ?)',
            [
                $data['weather_key'], $data['name'], $data['description'] ?? null,
                isset($data['effects']) ? json_encode($data['effects']) : null,
                $data['visual_key'] ?? null, $data['status'] ?? 'published',
            ]
        );
    }

    public static function updateWeather(string $weatherKey, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['name', 'description', 'visual_key', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (array_key_exists('effects', $data)) {
            $fields[] = 'effects_json = ?';
            $params[] = json_encode($data['effects']);
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $weatherKey;
        Database::run('UPDATE weather_templates SET ' . implode(', ', $fields) . ' WHERE weather_key = ?', $params);
    }

    public static function deleteWeather(string $weatherKey): void
    {
        Database::run('DELETE FROM weather_templates WHERE weather_key = ?', [$weatherKey]);
    }

    public static function setZoneWeather(string $zoneKey, string $weatherKey, ?int $durationMinutes = null): void
    {
        $endsAt = $durationMinutes ? date('Y-m-d H:i:s', time() + $durationMinutes * 60) : null;
        Database::run(
            'INSERT INTO zone_weather (zone_key, weather_key, started_at, ends_at)
             VALUES (?, ?, NOW(), ?)
             ON DUPLICATE KEY UPDATE weather_key = VALUES(weather_key),
               started_at = NOW(), ends_at = VALUES(ends_at)',
            [$zoneKey, $weatherKey, $endsAt]
        );
    }

    public static function zoneWeather(string $zoneKey): ?array
    {
        return Database::fetch(
            'SELECT zw.*, wt.name, wt.effects_json, wt.visual_key
             FROM zone_weather zw
             JOIN weather_templates wt ON wt.weather_key = zw.weather_key
             WHERE zw.zone_key = ? AND (zw.ends_at IS NULL OR zw.ends_at > NOW()) LIMIT 1',
            [$zoneKey]
        );
    }

    // ─── World Events ─────────────────────────────────────────────────────────

    public static function allEvents(?string $status = null): array
    {
        if ($status !== null) {
            return Database::fetchAll(
                'SELECT * FROM world_events WHERE status = ? ORDER BY starts_at DESC', [$status]
            );
        }
        return Database::fetchAll('SELECT * FROM world_events ORDER BY starts_at DESC');
    }

    public static function activeEvents(?string $zoneKey = null): array
    {
        if ($zoneKey) {
            return Database::fetchAll(
                "SELECT * FROM world_events
                 WHERE status = 'published'
                   AND (zone_key = ? OR zone_key IS NULL)
                   AND (starts_at IS NULL OR starts_at <= NOW())
                   AND (ends_at IS NULL OR ends_at > NOW())
                 ORDER BY starts_at",
                [$zoneKey]
            );
        }
        return Database::fetchAll(
            "SELECT * FROM world_events
             WHERE status = 'published'
               AND (starts_at IS NULL OR starts_at <= NOW())
               AND (ends_at IS NULL OR ends_at > NOW())
             ORDER BY starts_at"
        );
    }

    public static function findEvent(string $eventKey): ?array
    {
        return Database::fetch('SELECT * FROM world_events WHERE event_key = ? LIMIT 1', [$eventKey]);
    }

    public static function createEvent(array $data): int
    {
        return Database::insert(
            'INSERT INTO world_events
             (event_key, name, description, zone_key, event_type, starts_at, ends_at, status, data_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $data['event_key'], $data['name'], $data['description'] ?? null,
                $data['zone_key'] ?? null, $data['event_type'] ?? 'timed',
                $data['starts_at'] ?? null, $data['ends_at'] ?? null,
                $data['status'] ?? 'draft',
                isset($data['data']) ? json_encode($data['data']) : null,
            ]
        );
    }

    public static function updateEvent(string $eventKey, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['name', 'description', 'zone_key', 'event_type', 'starts_at', 'ends_at', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (array_key_exists('data', $data)) {
            $fields[] = 'data_json = ?';
            $params[] = json_encode($data['data']);
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $eventKey;
        Database::run('UPDATE world_events SET ' . implode(', ', $fields) . ' WHERE event_key = ?', $params);
    }

    public static function deleteEvent(string $eventKey): void
    {
        Database::run('DELETE FROM world_events WHERE event_key = ?', [$eventKey]);
    }

    // ─── Spawn Rules ──────────────────────────────────────────────────────────

    public static function allSpawnRules(?string $zoneKey = null): array
    {
        if ($zoneKey) {
            return Database::fetchAll(
                'SELECT * FROM spawn_rules WHERE zone_key = ? ORDER BY zone_key, monster_key',
                [$zoneKey]
            );
        }
        return Database::fetchAll('SELECT * FROM spawn_rules ORDER BY zone_key, monster_key');
    }

    public static function findSpawnRule(int $id): ?array
    {
        return Database::fetch('SELECT * FROM spawn_rules WHERE id = ? LIMIT 1', [$id]);
    }

    public static function createSpawnRule(array $data): int
    {
        return Database::insert(
            'INSERT INTO spawn_rules
             (rule_key, zone_key, monster_key, min_count, max_count, respawn_seconds,
              level_offset, conditions_json, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $data['rule_key'], $data['zone_key'], $data['monster_key'],
                (int)($data['min_count'] ?? 1), (int)($data['max_count'] ?? 3),
                (int)($data['respawn_seconds'] ?? 60), (int)($data['level_offset'] ?? 0),
                isset($data['conditions']) ? json_encode($data['conditions']) : null,
                $data['status'] ?? 'active',
            ]
        );
    }

    public static function updateSpawnRule(int $id, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['zone_key', 'monster_key', 'min_count', 'max_count',
                  'respawn_seconds', 'level_offset', 'status'] as $f) {
            if (array_key_exists($f, $data)) {
                $fields[] = "$f = ?";
                $params[] = $data[$f];
            }
        }
        if (array_key_exists('conditions', $data)) {
            $fields[] = 'conditions_json = ?';
            $params[] = json_encode($data['conditions']);
        }
        if (empty($fields)) {
            return;
        }
        $params[] = $id;
        Database::run('UPDATE spawn_rules SET ' . implode(', ', $fields) . ' WHERE id = ?', $params);
    }

    public static function deleteSpawnRule(int $id): void
    {
        Database::run('DELETE FROM spawn_rules WHERE id = ?', [$id]);
    }
}
