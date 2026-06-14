<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Repositories\AuditRepository;
use Aethermoor\Services\MigrationService;
use Aethermoor\Services\Seeder;
use Aethermoor\Services\WorldDataService;

/**
 * Admin system management: migrations, per-category seeding, world validation.
 *
 * GET  /api/admin/system/migrations          — list all migrations (applied + pending)
 * POST /api/admin/system/migrations/apply    — apply all pending migrations
 * GET  /api/admin/world/validate             — row counts per content table
 * POST /api/admin/world/seed/zones
 * POST /api/admin/world/seed/monsters
 * POST /api/admin/world/seed/npcs
 * POST /api/admin/world/seed/items
 * POST /api/admin/world/seed/skills
 * POST /api/admin/world/seed/quests
 */
final class SystemController
{
    // ── Migrations ───────────────────────────────────────────────────────────────

    /** GET /api/admin/system/migrations */
    public function migrations(Request $req, ?array $auth = null): void
    {
        $applied = array_column(MigrationService::applied(), null, 'migration');
        $all     = MigrationService::allFiles();

        $list = array_map(static function (string $f) use ($applied) {
            return [
                'migration'  => $f,
                'applied'    => isset($applied[$f]),
                'applied_at' => $applied[$f]['applied_at'] ?? null,
            ];
        }, $all);

        Response::ok([
            'migrations' => $list,
            'pending'    => count(MigrationService::pending()),
        ]);
    }

    /** POST /api/admin/system/migrations/apply */
    public function applyMigrations(Request $req, ?array $auth = null): void
    {
        $pending = MigrationService::pending();
        if (!$pending) {
            Response::ok(['message' => 'All migrations already applied.', 'applied' => []]);
            return;
        }

        $applied = [];
        $errors  = [];
        foreach ($pending as $file) {
            try {
                MigrationService::apply($file);
                $applied[] = $file;
            } catch (\Throwable $e) {
                $errors[$file] = $e->getMessage();
                break; // stop on first error to avoid cascading failures
            }
        }

        AuditRepository::log(
            (int)$auth['account_id'], 'admin.apply_migrations', null,
            ['applied' => $applied, 'errors' => $errors], $req->ip()
        );

        if ($errors) {
            Response::ok(['applied' => $applied, 'errors' => $errors, 'ok' => false], 207);
        } else {
            Response::ok(['applied' => $applied, 'message' => count($applied) . ' migration(s) applied.']);
        }
    }

    // ── World validation ─────────────────────────────────────────────────────────

    /** GET /api/admin/world/validate */
    public function validateWorld(Request $req, ?array $auth = null): void
    {
        $counts = Seeder::validate();

        // Flag any table that looks dangerously empty
        $warnings = [];
        $minimums = [
            'zones'             => 1,
            'monster_templates' => 1,
            'monster_spawns'    => 1,
            'npc_templates'     => 1,
            'item_templates'    => 1,
            'skill_templates'   => 1,
        ];
        foreach ($minimums as $table => $min) {
            if (($counts[$table] ?? 0) < $min) {
                $warnings[] = "$table is empty — run seed first";
            }
        }

        Response::ok([
            'counts'   => $counts,
            'warnings' => $warnings,
            'ok'       => empty($warnings),
        ]);
    }

    // ── Per-category seeding ─────────────────────────────────────────────────────

    /** POST /api/admin/world/seed/zones */
    public function seedZones(Request $req, ?array $auth = null): void
    {
        $n = Seeder::runZones();
        AuditRepository::log((int)$auth['account_id'], 'admin.seed.zones', null, ['count' => $n], $req->ip());
        Response::ok(['seeded' => $n, 'category' => 'zones']);
    }

    /** POST /api/admin/world/seed/monsters */
    public function seedMonsters(Request $req, ?array $auth = null): void
    {
        $n = Seeder::runMonsters();
        AuditRepository::log((int)$auth['account_id'], 'admin.seed.monsters', null, ['count' => $n], $req->ip());
        Response::ok(['seeded' => $n, 'category' => 'monsters']);
    }

    /** POST /api/admin/world/seed/npcs */
    public function seedNpcs(Request $req, ?array $auth = null): void
    {
        $n = Seeder::runNpcs();
        AuditRepository::log((int)$auth['account_id'], 'admin.seed.npcs', null, ['count' => $n], $req->ip());
        Response::ok(['seeded' => $n, 'category' => 'npcs']);
    }

    /** POST /api/admin/world/seed/items */
    public function seedItems(Request $req, ?array $auth = null): void
    {
        $n = Seeder::runItems();
        AuditRepository::log((int)$auth['account_id'], 'admin.seed.items', null, ['count' => $n], $req->ip());
        Response::ok(['seeded' => $n, 'category' => 'items']);
    }

    /** POST /api/admin/world/seed/skills */
    public function seedSkills(Request $req, ?array $auth = null): void
    {
        $n = Seeder::runSkills();
        AuditRepository::log((int)$auth['account_id'], 'admin.seed.skills', null, ['count' => $n], $req->ip());
        Response::ok(['seeded' => $n, 'category' => 'skills']);
    }

    /** POST /api/admin/world/seed/quests */
    public function seedQuests(Request $req, ?array $auth = null): void
    {
        $n = Seeder::runQuests();
        AuditRepository::log((int)$auth['account_id'], 'admin.seed.quests', null, ['count' => $n], $req->ip());
        Response::ok(['seeded' => $n, 'category' => 'quests']);
    }
}
