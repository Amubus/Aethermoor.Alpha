<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Bootstrap;
use Aethermoor\Core\Logger;

/**
 * Loads and caches world_data/*.json content. Content is the source of truth for
 * classes, items, monsters, zones, etc. Parsed once per request (memoized); an
 * optional on-disk cache avoids re-parsing the large skill files.
 */
final class ContentService
{
    private static array $memo = [];

    /** Load a world_data JSON file relative to the world_data dir, e.g. "characters/class_definitions_expanded.json". */
    public static function load(string $relative): array
    {
        if (isset(self::$memo[$relative])) {
            return self::$memo[$relative];
        }
        $base = Bootstrap::config('paths.world_data');
        $file = rtrim($base, '/\\') . '/' . ltrim($relative, '/');
        if (!is_file($file)) {
            Logger::warn("Content file missing: $relative");
            return self::$memo[$relative] = [];
        }
        $data = json_decode(file_get_contents($file), true);
        if (!is_array($data)) {
            Logger::error("Content parse failed: $relative");
            $data = [];
        }
        return self::$memo[$relative] = $data;
    }

    /** Class definitions keyed by class id (merged base + expanded). */
    public static function classes(): array
    {
        $out = [];
        $expanded = self::load('characters/class_definitions_expanded.json');
        $classes = $expanded['classes'] ?? [];
        foreach ($classes as $key => $c) {
            if (!is_array($c)) {
                continue;
            }
            $id = $c['id']
                ?? (is_string($key) ? $key : (isset($c['name']) ? self::slug($c['name']) : null));
            if ($id) {
                $out[$id] = $c;
            }
        }
        return $out;
    }

    public static function class(string $key): ?array
    {
        return self::classes()[$key] ?? null;
    }

    /** Look up a monster template from world_data JSON (does not hit the DB). */
    public static function monsterTemplate(string $key): ?array
    {
        if (!$key) {
            return null;
        }
        $data = self::load('monsters/act1_monsters.json');
        // Flatten nested theme→list or direct list
        $monsters = $data['monsters'] ?? $data;
        $flat = self::flattenMonsters($monsters);
        foreach ($flat as $m) {
            if (($m['id'] ?? null) === $key) {
                return $m;
            }
        }
        return null;
    }

    private static function flattenMonsters($node): array
    {
        if (!is_array($node)) {
            return [];
        }
        if (isset($node['id'])) {
            return [$node];
        }
        $out = [];
        foreach ($node as $value) {
            if (is_array($value)) {
                $out = array_merge($out, self::flattenMonsters($value));
            }
        }
        return $out;
    }

    public static function slug(string $s): string
    {
        return preg_replace('/[^a-z0-9_]+/', '_', strtolower(trim($s)));
    }
}
