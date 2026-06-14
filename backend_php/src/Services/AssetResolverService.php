<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Repositories\AssetManifestRepository;

/**
 * Runtime asset resolution pipeline.
 *
 * Content object (entity type + key)
 *   → asset_manifest table lookup (published server-side PNG)
 *   → entity table metadata (name, fallback hints)
 *   → full descriptor for the client
 *
 * The client uses the descriptor to decide:
 *   sprite_path != null  → load server PNG
 *   sprite_path == null  → SpriteGenerator.resolveSprite(fallback_type)
 *   SpriteGenerator miss → AssetManager.getPlaceholder(missing_{type})
 */
final class AssetResolverService
{
    /** Animation sets per entity type. */
    private const ANIMATION_SETS = [
        'monster'   => ['idle' => ['frames'=>4,'fps'=>4], 'walk' => ['frames'=>8,'fps'=>8],
                        'attack' => ['frames'=>6,'fps'=>10], 'death' => ['frames'=>5,'fps'=>6],
                        'hurt'   => ['frames'=>2,'fps'=>8]],
        'npc'       => ['idle' => ['frames'=>4,'fps'=>3], 'walk' => ['frames'=>8,'fps'=>8],
                        'talk' => ['frames'=>4,'fps'=>6]],
        'player'    => ['idle' => ['frames'=>4,'fps'=>4], 'walk' => ['frames'=>8,'fps'=>10],
                        'attack' => ['frames'=>6,'fps'=>12], 'cast' => ['frames'=>8,'fps'=>10],
                        'death'  => ['frames'=>6,'fps'=>8],  'hurt' => ['frames'=>2,'fps'=>8]],
        'item'      => ['idle' => ['frames'=>1,'fps'=>1], 'pickup' => ['frames'=>4,'fps'=>8]],
        'equipment' => ['idle' => ['frames'=>1,'fps'=>1]],
        'skill'     => ['cast' => ['frames'=>6,'fps'=>12], 'travel' => ['frames'=>4,'fps'=>10],
                        'impact' => ['frames'=>5,'fps'=>12], 'cooldown' => ['frames'=>1,'fps'=>1]],
    ];

    /** Maps entity type → asset_manifest.asset_type used when publishing. */
    private const MANIFEST_ASSET_TYPE = [
        'monster'   => 'sprite',
        'npc'       => 'npc_art',
        'item'      => 'item_icon',
        'equipment' => 'equipment',
        'skill'     => 'sprite',
        'tile'      => 'tile',
    ];

    /**
     * Resolve a single entity to its complete runtime asset descriptor.
     *
     * @param string $entityType  'monster' | 'npc' | 'item' | 'equipment' | 'skill'
     * @param string $entityKey   The content key (e.g. 'skeleton_warrior')
     * @return array              Full descriptor
     */
    public static function resolve(string $entityType, string $entityKey): array
    {
        // 1. Look up published asset in the manifest table
        $manifestAssetType = self::MANIFEST_ASSET_TYPE[$entityType] ?? 'sprite';
        $manifestEntry     = AssetManifestRepository::findByKey($manifestAssetType, $entityKey);

        // 2. Fetch entity metadata from its content table
        $entityRow = self::fetchEntityRow($entityType, $entityKey);

        // 3. Determine asset path and status
        $spritePath = $manifestEntry ? $manifestEntry['relative_path'] : null;
        $thumbPath  = null; // thumbnails not yet in manifest table

        // Check v11 asset columns for direct path overrides
        if (!$spritePath && isset($entityRow['sprite_path'])) {
            $spritePath = $entityRow['sprite_path'];
            $thumbPath  = $entityRow['thumbnail_path'] ?? null;
        }

        $assetVersion = $manifestEntry
            ? (int)($manifestEntry['version'] ?? 1)
            : (int)($entityRow['asset_version'] ?? 0);

        $assetStatus  = $manifestEntry ? 'published' : ($entityRow['asset_status'] ?? 'pending');

        // 4. Determine fallback type for SpriteGenerator.resolveSprite()
        $fallbackType = self::detectFallbackType($entityType, $entityKey, $entityRow);

        // 5. Build manifest version from schema_version table
        static $schemaVersion = null;
        if ($schemaVersion === null) {
            try {
                $row = Database::fetch('SELECT MAX(version) AS v FROM schema_version');
                $schemaVersion = (int)($row['v'] ?? 0);
            } catch (\Throwable) {
                $schemaVersion = 0;
            }
        }

        return [
            'asset_id'        => "{$manifestAssetType}_{$entityKey}",
            'asset_type'      => $manifestAssetType,
            'entity_key'      => $entityKey,
            'entity_type'     => $entityType,
            'name'            => $entityRow['name'] ?? $entityKey,
            'sprite_path'     => $spritePath,
            'thumbnail_path'  => $thumbPath,
            'asset_status'    => $assetStatus,
            'asset_version'   => $assetVersion,
            'animation_set'   => self::ANIMATION_SETS[$entityType] ?? self::ANIMATION_SETS['item'],
            'manifest_version'=> $schemaVersion,
            'procedural'      => $spritePath === null,
            'fallback_type'   => $fallbackType,
            'directions'      => in_array($entityType, ['monster','npc','player']) ? 8 : 1,
            'published_at'    => $manifestEntry ? ($manifestEntry['published_at'] ?? null) : null,
        ];
    }

    /**
     * Resolve multiple entities in one call.
     * @param array $entities  [['type' => 'monster', 'key' => 'skeleton_warrior'], ...]
     * @return array           Keyed by "{type}_{key}"
     */
    public static function resolveMany(array $entities): array
    {
        $results = [];
        foreach ($entities as $e) {
            $type = $e['type'] ?? $e['entity_type'] ?? '';
            $key  = $e['key']  ?? $e['entity_key']  ?? '';
            if ($type && $key) {
                $results["{$type}_{$key}"] = self::resolve($type, $key);
            }
        }
        return $results;
    }

    /**
     * Build the client-optimised manifest: all published assets, keyed for fast lookup.
     * Structure the client expects: { "sprite": { "skeleton_warrior": { "path": "..." } }, ... }
     */
    public static function clientManifest(): array
    {
        // Try the pre-built manifest.json first (fastest path)
        $fileManifest = AssetManifestService::readManifestFile();
        if (!empty($fileManifest['assets'])) {
            return [
                'version'             => $fileManifest['version']       ?? '0',
                'generated_at'        => $fileManifest['generated_at']  ?? 0,
                'assets'              => $fileManifest['assets'],
                'procedural_fallback' => true,
            ];
        }

        // Fallback: build from the DB on the fly (manifest.json hasn't been generated yet)
        $data = \Aethermoor\Repositories\AssetManifestRepository::exportManifest();
        return [
            'version'             => date('Y-m-d\TH:i:s\Z'),
            'generated_at'        => time(),
            'assets'              => $data ?: new \stdClass(),
            'procedural_fallback' => true,
        ];
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private static function fetchEntityRow(string $entityType, string $entityKey): array
    {
        $hasV11 = self::v11Applied();

        try {
            switch ($entityType) {
                case 'monster': {
                    $cols = $hasV11
                        ? 'monster_key AS entity_key, name, sprite_path, thumbnail_path, asset_status, asset_version'
                        : 'monster_key AS entity_key, name';
                    $row = Database::fetch("SELECT $cols FROM monster_templates WHERE monster_key = ? LIMIT 1", [$entityKey]);
                    break;
                }
                case 'npc': {
                    $cols = $hasV11
                        ? 'npc_key AS entity_key, name, sprite_path, thumbnail_path, asset_status, asset_version'
                        : 'npc_key AS entity_key, name';
                    $row = Database::fetch("SELECT $cols FROM npc_templates WHERE npc_key = ? LIMIT 1", [$entityKey]);
                    break;
                }
                case 'item':
                case 'equipment': {
                    $cols = $hasV11
                        ? 'template_key AS entity_key, name, item_type, equip_slot, sprite_path, thumbnail_path, asset_status, asset_version'
                        : 'template_key AS entity_key, name, item_type, equip_slot';
                    $row = Database::fetch("SELECT $cols FROM item_templates WHERE template_key = ? LIMIT 1", [$entityKey]);
                    break;
                }
                case 'skill': {
                    $row = Database::fetch(
                        'SELECT skill_key AS entity_key, name, skill_type FROM skill_templates WHERE skill_key = ? LIMIT 1',
                        [$entityKey]
                    );
                    break;
                }
                default:
                    $row = null;
            }
        } catch (\Throwable) {
            $row = null;
        }

        return $row ?: ['entity_key' => $entityKey, 'name' => $entityKey];
    }

    private static function detectFallbackType(string $entityType, string $entityKey, array $row): string
    {
        $key = strtolower($entityKey);

        if ($entityType === 'monster') {
            foreach (['skeleton','zombie','demon','dragon','slime','beast','insect','spider','ghost','spectre','elemental','werewolf','golem'] as $f) {
                if (str_contains($key, $f)) return $f;
            }
            return 'skeleton';
        }

        if ($entityType === 'npc') {
            foreach (['merchant','blacksmith','quest','innkeeper','guard','healer','banker','trainer'] as $t) {
                if (str_contains($key, $t)) return $t;
            }
            return 'villager';
        }

        if ($entityType === 'skill') {
            $sType = strtolower($row['skill_type'] ?? '');
            $checks = ['fire','ice','frost','holy','divine','dark','shadow','poison','lightning','thunder','earth','water','blood','summon','arrow','slash','strike'];
            foreach ($checks as $c) {
                if (str_contains($sType, $c) || str_contains($key, $c)) return $c;
            }
            return 'spell';
        }

        if (in_array($entityType, ['item','equipment'])) {
            $itemStr = strtolower(($row['item_type'] ?? '') . ' ' . ($row['equip_slot'] ?? ''));
            foreach (['sword','axe','bow','staff','shield','helmet','helm','armor','ring','amulet','potion','scroll','key','gem'] as $t) {
                if (str_contains($itemStr, $t) || str_contains($key, $t)) return $t;
            }
            return 'sword';
        }

        return 'generic';
    }

    private static function v11Applied(): bool
    {
        static $checked = null;
        if ($checked !== null) return $checked;
        try {
            Database::fetch('SELECT asset_status FROM monster_templates LIMIT 1');
            $checked = true;
        } catch (\Throwable) {
            $checked = false;
        }
        return $checked;
    }
}
