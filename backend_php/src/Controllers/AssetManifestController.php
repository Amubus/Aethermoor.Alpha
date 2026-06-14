<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;

/**
 * Asset manifest and entity-asset lookup.
 * The manifest tells the client which entities have approved server-side PNGs.
 * Everything else falls back to SpriteGenerator (procedural, client-side).
 */
final class AssetManifestController
{
    /**
     * GET /api/assets/entity/{type}/{key}
     * Returns asset info for a single entity (monster / npc / item).
     * Client uses this to decide: load sprite_path or use procedural fallback.
     */
    public function entityAsset(Request $req, ?array $auth = null): void
    {
        $type = strtolower($req->params['type'] ?? '');
        $key  = $req->params['key']  ?? '';

        [$table, $keyCol, $nameCol] = match ($type) {
            'monster' => ['monster_templates', 'monster_key', 'name'],
            'npc'     => ['npc_templates',     'npc_key',     'name'],
            'item'    => ['item_templates',     'template_key','name'],
            default   => [null, null, null],
        };

        if ($table === null) {
            Response::error('invalid_type', "Unknown entity type '$type'. Valid: monster, npc, item", 422);
        }

        // Check whether the asset columns exist (v11 migration may not be applied yet)
        $hasAssetCols = $this->hasAssetColumns($table);

        if ($hasAssetCols) {
            $row = Database::fetch(
                "SELECT $keyCol AS entity_key, $nameCol AS name,
                        sprite_path, thumbnail_path, asset_status, asset_version
                 FROM `$table` WHERE $keyCol = ? LIMIT 1",
                [$key]
            );
        } else {
            $row = Database::fetch(
                "SELECT $keyCol AS entity_key, $nameCol AS name FROM `$table` WHERE $keyCol = ? LIMIT 1",
                [$key]
            );
        }

        if (!$row) {
            Response::error('not_found', "Entity '$key' not found", 404);
        }

        Response::ok([
            'entity_key'    => $row['entity_key'],
            'entity_type'   => $type,
            'name'          => $row['name'],
            'sprite_path'   => $row['sprite_path'] ?? null,
            'thumbnail'     => $row['thumbnail_path'] ?? null,
            'asset_status'  => $row['asset_status']  ?? 'pending',
            'asset_version' => (int)($row['asset_version'] ?? 0),
            'procedural'    => ($row['sprite_path'] ?? null) === null,
        ]);
    }

    /**
     * GET /api/assets/entities — batch entity asset status for the client manifest.
     * Returns only entities with approved sprites (procedural fallback is implicit).
     * Optional ?type=monster|npc|item filter.
     */
    public function entityAssets(Request $req, ?array $auth = null): void
    {
        $type = strtolower($req->input('type', ''));

        $results = [];

        $sources = $type
            ? [$this->sourceConfig($type)]
            : [$this->sourceConfig('monster'), $this->sourceConfig('npc'), $this->sourceConfig('item')];

        foreach (array_filter($sources) as [$table, $keyCol, $nameCol, $entityType]) {
            if (!$this->hasAssetColumns($table)) continue;

            $rows = Database::fetchAll(
                "SELECT $keyCol AS entity_key, $nameCol AS name,
                        sprite_path, thumbnail_path, asset_version
                 FROM `$table`
                 WHERE asset_status = 'approved' AND sprite_path IS NOT NULL
                 ORDER BY $keyCol",
                []
            );

            foreach ($rows as $r) {
                $results[] = [
                    'entity_type'   => $entityType,
                    'entity_key'    => $r['entity_key'],
                    'name'          => $r['name'],
                    'sprite_path'   => $r['sprite_path'],
                    'thumbnail'     => $r['thumbnail_path'],
                    'asset_version' => (int)$r['asset_version'],
                ];
            }
        }

        Response::ok(['assets' => $results, 'count' => count($results), 'procedural_fallback' => true]);
    }

    /**
     * POST /api/admin/assets/entity/{type}/{key}/link — link a published asset path to an entity.
     * Called by the admin panel after approving a generated sprite.
     */
    public function linkEntityAsset(Request $req, ?array $auth = null): void
    {
        $type       = strtolower($req->params['type'] ?? '');
        $key        = $req->params['key'] ?? '';
        $spritePath = $req->input('sprite_path');
        $thumbPath  = $req->input('thumbnail_path');
        $status     = $req->input('status', 'approved');

        [$table, $keyCol] = match ($type) {
            'monster' => ['monster_templates', 'monster_key'],
            'npc'     => ['npc_templates',     'npc_key'],
            'item'    => ['item_templates',     'template_key'],
            default   => [null, null],
        };

        if ($table === null) {
            Response::error('invalid_type', "Unknown entity type '$type'", 422);
        }

        if (!$spritePath) {
            Response::error('missing_field', 'sprite_path is required', 422);
        }

        if (!$this->hasAssetColumns($table)) {
            Response::error('migration_needed', 'v11 migration (asset_system) has not been applied. Run migrations first.', 503);
        }

        $validStatuses = ['pending', 'generated', 'approved', 'rejected'];
        if (!in_array($status, $validStatuses, true)) {
            Response::error('invalid_status', 'status must be one of: ' . implode(', ', $validStatuses), 422);
        }

        Database::run(
            "UPDATE `$table`
             SET sprite_path = ?, thumbnail_path = ?, asset_status = ?,
                 asset_version = asset_version + 1, asset_generated_at = NOW()
             WHERE $keyCol = ?",
            [$spritePath, $thumbPath, $status, $key]
        );

        AuditRepository::log(
            (int)($auth['account_id'] ?? 0),
            'admin.link_entity_asset',
            "$type:$key",
            ['sprite_path' => $spritePath, 'status' => $status],
            $req->ip()
        );

        Response::ok(['linked' => true, 'entity_key' => $key, 'sprite_path' => $spritePath]);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private function sourceConfig(string $type): ?array
    {
        return match ($type) {
            'monster' => ['monster_templates', 'monster_key', 'name', 'monster'],
            'npc'     => ['npc_templates',     'npc_key',     'name', 'npc'],
            'item'    => ['item_templates',     'template_key','name', 'item'],
            default   => null,
        };
    }

    private function hasAssetColumns(string $table): bool
    {
        try {
            $row = Database::fetch("SELECT asset_status FROM `$table` LIMIT 1");
            return true;
        } catch (\Throwable $e) {
            return false;
        }
    }
}
