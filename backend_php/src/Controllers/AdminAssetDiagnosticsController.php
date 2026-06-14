<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Services\AssetManifestService;

/**
 * Admin asset diagnostics and one-click repair.
 *
 * GET  /api/admin/assets/diagnostics         — health summary
 * GET  /api/admin/assets/diagnostics/missing — list of unlinked / missing entities
 * POST /api/admin/assets/diagnostics/repair  — reset failed jobs, re-queue missing
 */
final class AdminAssetDiagnosticsController
{
    /**
     * GET /api/admin/assets/diagnostics
     * Returns a full health summary for all asset types.
     */
    public function diagnostics(Request $req, ?array $auth = null): void
    {
        $v11 = $this->v11Applied();

        $summary = [
            'manifest_status'     => $this->manifestStatus(),
            'entity_coverage'     => $this->entityCoverage($v11),
            'generation_jobs'     => $this->jobStats(),
            'orphaned_paths'      => $this->orphanedCount($v11),
            'schema_version'      => $this->schemaVersion(),
            'v11_migration'       => $v11,
            'procedural_fallback' => true,
            'note'                => 'Entities with procedural=true will use SpriteGenerator in-client. No manual generation needed for gameplay.',
        ];

        Response::ok($summary);
    }

    /**
     * GET /api/admin/assets/diagnostics/missing
     * List of entities that have NO published asset in asset_manifest AND no sprite_path set.
     */
    public function missingAssets(Request $req, ?array $auth = null): void
    {
        $v11   = $this->v11Applied();
        $limit = min((int)($req->input('limit', 100)), 500);
        $type  = strtolower($req->input('type', ''));
        $missing = [];

        $sources = [
            ['monster', 'monster_templates', 'monster_key', 'sprite'],
            ['npc',     'npc_templates',     'npc_key',     'npc_art'],
            ['item',    'item_templates',     'template_key','item_icon'],
        ];

        foreach ($sources as [$entityType, $table, $keyCol, $manifestType]) {
            if ($type && $type !== $entityType) continue;

            try {
                // Entities that have no active entry in asset_manifest for their key
                $rows = Database::fetchAll(
                    "SELECT e.$keyCol AS entity_key, e.name,
                            " . ($v11 ? "e.asset_status, e.sprite_path" : "'pending' AS asset_status, NULL AS sprite_path") . "
                     FROM `$table` e
                     LEFT JOIN asset_manifest am
                            ON am.content_key = e.$keyCol
                           AND am.asset_type  = ?
                           AND am.is_active   = 1
                     WHERE am.id IS NULL
                       AND " . ($v11 ? "(e.sprite_path IS NULL OR e.sprite_path = '')" : "1=1") . "
                     LIMIT $limit",
                    [$manifestType]
                );
                foreach ($rows as $r) {
                    $missing[] = [
                        'entity_type'  => $entityType,
                        'entity_key'   => $r['entity_key'],
                        'name'         => $r['name'],
                        'asset_status' => $r['asset_status'] ?? 'pending',
                        'has_procedural_fallback' => true,
                    ];
                }
            } catch (\Throwable) {
                // table doesn't exist yet — skip
            }
        }

        Response::ok([
            'missing'       => $missing,
            'count'         => count($missing),
            'note'          => 'These entities use SpriteGenerator procedural fallback in-client. They are visible but not pixel-perfect.',
            'repair_action' => 'POST /api/admin/assets/diagnostics/repair to queue AI generation for all missing entities.',
        ]);
    }

    /**
     * POST /api/admin/assets/diagnostics/repair
     * Resets failed generation jobs to 'pending' and optionally re-queues missing entities.
     * Does NOT call any external AI API — just resets state so the generation cron can pick them up.
     */
    public function repair(Request $req, ?array $auth = null): void
    {
        $actorId = (int)($auth['account_id'] ?? 0);
        $actions = [];

        // 1. Reset failed generation jobs
        try {
            $result = Database::run(
                "UPDATE asset_drafts SET status = 'pending', error_message = NULL, updated_at = NOW()
                 WHERE status IN ('failed','error')"
            );
            $resetCount = $result->rowCount();
            $actions[] = ['action' => 'reset_failed_jobs', 'count' => $resetCount];
        } catch (\Throwable $e) {
            $actions[] = ['action' => 'reset_failed_jobs', 'error' => $e->getMessage()];
        }

        // 2. Reset asset_generation_jobs table as well (v11)
        if ($this->v11Applied()) {
            try {
                $result = Database::run(
                    "UPDATE asset_generation_jobs SET status = 'pending', error_message = NULL, updated_at = NOW()
                     WHERE status IN ('failed','error')"
                );
                $actions[] = ['action' => 'reset_generation_jobs', 'count' => $result->rowCount()];
            } catch (\Throwable $e) {
                $actions[] = ['action' => 'reset_generation_jobs', 'error' => $e->getMessage()];
            }
        }

        // 3. Queue missing monsters
        $queued = 0;
        foreach ([
            ['monster_templates', 'monster_key', 'monster'],
            ['npc_templates',     'npc_key',     'npc'],
            ['item_templates',    'template_key', 'item'],
        ] as [$table, $keyCol, $entityType]) {
            try {
                // Find entities without a published manifest entry and no active job
                $pending = Database::fetchAll(
                    "SELECT e.$keyCol AS entity_key FROM `$table` e
                     LEFT JOIN asset_manifest am ON am.content_key = e.$keyCol AND am.is_active = 1
                     WHERE am.id IS NULL
                     LIMIT 200"
                );
                foreach ($pending as $p) {
                    try {
                        Database::run(
                            "INSERT IGNORE INTO asset_generation_jobs
                                (entity_type, entity_key, status, actor_id, created_at, updated_at)
                             VALUES (?, ?, 'pending', ?, NOW(), NOW())",
                            [$entityType, $p['entity_key'], $actorId]
                        );
                        $queued++;
                    } catch (\Throwable) { /* already queued — skip */ }
                }
            } catch (\Throwable) { /* table or column doesn't exist */ }
        }
        if ($queued > 0) {
            $actions[] = ['action' => 'queue_missing', 'count' => $queued];
        }

        // 4. Rebuild manifest.json from DB
        try {
            AssetManifestService::rebuildManifestFile();
            $actions[] = ['action' => 'rebuild_manifest', 'ok' => true];
        } catch (\Throwable $e) {
            $actions[] = ['action' => 'rebuild_manifest', 'error' => $e->getMessage()];
        }

        AuditRepository::log($actorId, 'admin.asset_diagnostics_repair', 'all', ['actions' => $actions], $req->ip());

        Response::ok([
            'repaired' => true,
            'actions'  => $actions,
            'note'     => 'All failed jobs reset to pending. Missing entities queued for AI generation. Manifest rebuilt.',
        ]);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private function manifestStatus(): array
    {
        try {
            $summary = AssetManifestService::summary();
        } catch (\Throwable) {
            $summary = [];
        }

        // Check manifest.json file on disk
        $manifestPath = __DIR__ . '/../../../../world_data/assets/manifest.json';
        $fileExists   = file_exists($manifestPath);
        $fileSize     = $fileExists ? filesize($manifestPath) : 0;
        $fileAge      = $fileExists ? (time() - filemtime($manifestPath)) : null;

        return [
            'file_exists'   => $fileExists,
            'file_size'     => $fileSize,
            'age_seconds'   => $fileAge,
            'summary'       => $summary,
        ];
    }

    private function entityCoverage(bool $v11): array
    {
        $coverage = [];

        $sources = [
            ['monster', 'monster_templates', 'monster_key', 'sprite'],
            ['npc',     'npc_templates',     'npc_key',     'npc_art'],
            ['item',    'item_templates',     'template_key','item_icon'],
        ];

        foreach ($sources as [$entityType, $table, $keyCol, $manifestType]) {
            try {
                $total = (int)(Database::fetch("SELECT COUNT(*) AS c FROM `$table`")['c'] ?? 0);
                $published = (int)(Database::fetch(
                    "SELECT COUNT(DISTINCT am.content_key) AS c
                     FROM asset_manifest am
                     WHERE am.asset_type = ? AND am.is_active = 1",
                    [$manifestType]
                )['c'] ?? 0);

                $approved   = 0;
                $rejected   = 0;
                $pending    = 0;
                $withSprite = 0;

                if ($v11) {
                    $statRow = Database::fetchAll(
                        "SELECT asset_status, COUNT(*) AS c FROM `$table` GROUP BY asset_status"
                    );
                    foreach ($statRow as $r) {
                        match($r['asset_status']) {
                            'approved'  => $approved  = (int)$r['c'],
                            'rejected'  => $rejected  = (int)$r['c'],
                            default     => $pending   += (int)$r['c'],
                        };
                    }
                    $withSprite = (int)(Database::fetch(
                        "SELECT COUNT(*) AS c FROM `$table` WHERE sprite_path IS NOT NULL AND sprite_path != ''"
                    )['c'] ?? 0);
                }

                $missing    = $total - $published;
                $procedural = $missing; // those will use SpriteGenerator

                $coverage[$entityType] = [
                    'total'      => $total,
                    'published'  => $published,
                    'missing'    => $missing,
                    'procedural' => $procedural,
                    'coverage_pct' => $total > 0 ? round($published / $total * 100, 1) : 100.0,
                    'approved'   => $approved,
                    'rejected'   => $rejected,
                    'pending'    => $pending,
                    'with_direct_sprite' => $withSprite,
                ];
            } catch (\Throwable) {
                $coverage[$entityType] = ['error' => 'table not found or migration not applied'];
            }
        }

        return $coverage;
    }

    private function jobStats(): array
    {
        $stats = ['pending' => 0, 'processing' => 0, 'completed' => 0, 'failed' => 0];

        foreach (['asset_drafts', 'asset_generation_jobs'] as $table) {
            try {
                $rows = Database::fetchAll("SELECT status, COUNT(*) AS c FROM `$table` GROUP BY status");
                foreach ($rows as $r) {
                    $s = match($r['status']) {
                        'pending','queued'         => 'pending',
                        'processing','in_progress' => 'processing',
                        'completed','approved','published' => 'completed',
                        'failed','error','rejected' => 'failed',
                        default => 'pending',
                    };
                    $stats[$s] += (int)$r['c'];
                }
            } catch (\Throwable) { /* table might not exist */ }
        }

        return $stats;
    }

    private function orphanedCount(bool $v11): array
    {
        if (!$v11) return ['count' => 0, 'note' => 'v11 migration not applied'];

        $count = 0;
        foreach ([
            ['monster_templates', 'monster_key'],
            ['npc_templates',     'npc_key'],
            ['item_templates',    'template_key'],
        ] as [$table, $keyCol]) {
            try {
                // Entities that have sprite_path set but no matching active manifest entry
                $c = (int)(Database::fetch(
                    "SELECT COUNT(*) AS c FROM `$table` e
                     LEFT JOIN asset_manifest am ON am.content_key = e.$keyCol AND am.is_active = 1
                     WHERE e.sprite_path IS NOT NULL
                       AND e.sprite_path != ''
                       AND am.id IS NULL"
                )['c'] ?? 0);
                $count += $c;
            } catch (\Throwable) { /* skip */ }
        }

        return ['count' => $count, 'note' => 'Entities with sprite_path set but not in active asset_manifest'];
    }

    private function schemaVersion(): int
    {
        try {
            $row = Database::fetch('SELECT MAX(version) AS v FROM schema_version');
            return (int)($row['v'] ?? 0);
        } catch (\Throwable) {
            return 0;
        }
    }

    private function v11Applied(): bool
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
