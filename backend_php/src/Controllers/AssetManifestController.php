<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Services\AssetResolverService;

/**
 * Asset manifest and entity-asset lookup.
 *
 * Public endpoints (no auth):
 *   GET /api/assets/manifest/client      — full manifest for the game client
 *   GET /api/assets/entity/{type}/{key}  — single entity asset descriptor
 *   GET /api/assets/entities             — batch approved-asset list
 *   GET /api/assets/monster/{id}
 *   GET /api/assets/npc/{id}
 *   GET /api/assets/item/{id}
 *   GET /api/assets/equipment/{id}
 *   GET /api/assets/skill/{id}
 *
 * Admin endpoints (admin_level >= 2):
 *   POST /api/admin/assets/entity/{type}/{key}/link  — link approved asset to entity
 */
final class AssetManifestController
{
    /**
     * GET /api/assets/manifest/client
     * Full asset manifest for the game client.
     * Returns all published assets by type + key so the client knows what PNGs exist.
     * Everything absent from the manifest falls back to SpriteGenerator (procedural).
     */
    public function clientManifest(Request $req, ?array $auth = null): void
    {
        Response::ok(AssetResolverService::clientManifest());
    }

    /**
     * GET /api/assets/entity/{type}/{key}
     * Full asset descriptor for one entity.
     * Required response fields (per spec):
     *   asset_id, asset_type, asset_version, thumbnail_path, sprite_path,
     *   animation_set, manifest_version
     */
    public function entityAsset(Request $req, ?array $auth = null): void
    {
        $type = strtolower($req->params['type'] ?? '');
        $key  = $req->params['key']  ?? '';

        if (!in_array($type, ['monster','npc','item','equipment','skill','player'])) {
            Response::error('invalid_type', "Unknown entity type '$type'", 422);
        }
        if (!$key) {
            Response::error('missing_field', 'entity key is required', 422);
        }

        Response::ok(AssetResolverService::resolve($type, $key));
    }

    // ─── Type-specific shortcuts ──────────────────────────────────────────────

    /** GET /api/assets/monster/{id} */
    public function monsterAsset(Request $req, ?array $auth = null): void
    {
        $req->params['type'] = 'monster';
        $req->params['key']  = $req->params['id'] ?? $req->params['key'] ?? '';
        $this->entityAsset($req, $auth);
    }

    /** GET /api/assets/npc/{id} */
    public function npcAsset(Request $req, ?array $auth = null): void
    {
        $req->params['type'] = 'npc';
        $req->params['key']  = $req->params['id'] ?? $req->params['key'] ?? '';
        $this->entityAsset($req, $auth);
    }

    /** GET /api/assets/item/{id} */
    public function itemAsset(Request $req, ?array $auth = null): void
    {
        $req->params['type'] = 'item';
        $req->params['key']  = $req->params['id'] ?? $req->params['key'] ?? '';
        $this->entityAsset($req, $auth);
    }

    /** GET /api/assets/equipment/{id} */
    public function equipmentAsset(Request $req, ?array $auth = null): void
    {
        $req->params['type'] = 'equipment';
        $req->params['key']  = $req->params['id'] ?? $req->params['key'] ?? '';
        $this->entityAsset($req, $auth);
    }

    /** GET /api/assets/skill/{id} */
    public function skillAsset(Request $req, ?array $auth = null): void
    {
        $req->params['type'] = 'skill';
        $req->params['key']  = $req->params['id'] ?? $req->params['key'] ?? '';
        $this->entityAsset($req, $auth);
    }

    /**
     * GET /api/assets/entities
     * Batch list of all entities with approved server-side assets.
     * Optional ?type=monster|npc|item filter.
     * Client uses this for preloading; absent entities use procedural fallback.
     */
    public function entityAssets(Request $req, ?array $auth = null): void
    {
        $typeFilter = strtolower($req->input('type', ''));
        $results    = [];

        $sources = $typeFilter
            ? [[$typeFilter, $this->manifestAssetType($typeFilter), $this->entityTable($typeFilter), $this->keyCol($typeFilter)]]
            : [
                ['monster',   'sprite',     'monster_templates', 'monster_key'],
                ['npc',       'npc_art',    'npc_templates',     'npc_key'],
                ['item',      'item_icon',  'item_templates',    'template_key'],
                ['equipment', 'equipment',  'item_templates',    'template_key'],
              ];

        foreach ($sources as [$entityType, $manifestType, $table, $keyCol]) {
            try {
                $rows = Database::fetchAll(
                    "SELECT am.content_key AS entity_key, am.relative_path AS sprite_path,
                            am.published_at, am.width, am.height, e.name
                     FROM asset_manifest am
                     LEFT JOIN `$table` e ON e.$keyCol = am.content_key
                     WHERE am.asset_type = ? AND am.is_active = 1
                     ORDER BY am.content_key",
                    [$manifestType]
                );
                foreach ($rows as $r) {
                    $results[] = [
                        'entity_type'  => $entityType,
                        'entity_key'   => $r['entity_key'],
                        'name'         => $r['name'] ?? $r['entity_key'],
                        'sprite_path'  => $r['sprite_path'],
                        'published_at' => $r['published_at'],
                    ];
                }
            } catch (\Throwable) {
                // Table or column doesn't exist — skip silently
            }
        }

        Response::ok([
            'assets'              => $results,
            'count'               => count($results),
            'procedural_fallback' => true,
            'note'                => 'Entities absent from this list will use SpriteGenerator procedural fallback.',
        ]);
    }

    /**
     * POST /api/admin/assets/entity/{type}/{key}/link
     * Link an approved asset path directly to an entity (requires v11 migration).
     * Use this when manually uploading a PNG outside the AI generation pipeline.
     */
    public function linkEntityAsset(Request $req, ?array $auth = null): void
    {
        $type       = strtolower($req->params['type'] ?? '');
        $key        = $req->params['key']             ?? '';
        $spritePath = $req->input('sprite_path');
        $thumbPath  = $req->input('thumbnail_path');
        $status     = $req->input('status', 'approved');

        $table  = $this->entityTable($type);
        $keyCol = $this->keyCol($type);

        if (!$table) {
            Response::error('invalid_type', "Unknown entity type '$type'", 422);
        }
        if (!$spritePath) {
            Response::error('missing_field', 'sprite_path is required', 422);
        }

        if (!in_array($status, ['pending','generated','approved','rejected'], true)) {
            Response::error('invalid_status', 'status must be: pending|generated|approved|rejected', 422);
        }

        try {
            $result = Database::fetch("SELECT asset_status FROM `$table` LIMIT 1");
        } catch (\Throwable) {
            Response::error(
                'migration_needed',
                'v11_asset_system migration not applied. Run database/migrations/v11_asset_system.sql first.',
                503
            );
        }

        try {
            Database::run(
                "UPDATE `$table`
                 SET sprite_path = ?, thumbnail_path = ?, asset_status = ?,
                     asset_version = asset_version + 1, asset_generated_at = NOW()
                 WHERE $keyCol = ?",
                [$spritePath, $thumbPath, $status, $key]
            );
        } catch (\Throwable $e) {
            Response::error('db_error', 'Update failed: ' . $e->getMessage(), 500);
        }

        AuditRepository::log(
            (int)($auth['account_id'] ?? 0),
            'admin.link_entity_asset',
            "$type:$key",
            ['sprite_path' => $spritePath, 'status' => $status],
            $req->ip()
        );

        Response::ok([
            'linked'      => true,
            'entity_key'  => $key,
            'sprite_path' => $spritePath,
            'asset'       => AssetResolverService::resolve($type, $key),
        ]);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private function manifestAssetType(string $entityType): string
    {
        return match ($entityType) {
            'npc'       => 'npc_art',
            'item'      => 'item_icon',
            'equipment' => 'equipment',
            'skill'     => 'sprite',
            default     => 'sprite',
        };
    }

    private function entityTable(string $entityType): ?string
    {
        return match ($entityType) {
            'monster', 'player' => 'monster_templates',
            'npc'               => 'npc_templates',
            'item', 'equipment' => 'item_templates',
            default             => null,
        };
    }

    private function keyCol(string $entityType): string
    {
        return match ($entityType) {
            'monster', 'player' => 'monster_key',
            'npc'               => 'npc_key',
            default             => 'template_key',
        };
    }
}
