<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;
use Aethermoor\Core\Logger;

/**
 * Facade over the Seeder for runtime use.
 *
 * - Provides ensureSeeded() for lazy one-time import of world_data/.
 * - Provides importAll() for admin-triggered full reseed.
 * - Tracks import version so future Acts can be added without manual DB edits.
 */
final class WorldDataService
{
    /** Current world-data schema version. Bump when content changes are breaking. */
    const CONTENT_VERSION = '6.25.0';

    /** Ensure world_data content is loaded into the DB. Safe to call on every request. */
    public static function ensureSeeded(): void
    {
        static $done = false;
        if ($done) return;
        $done = true;

        // Check if any zones are present; if not, run the seeder.
        try {
            $count = (int)(Database::fetch('SELECT COUNT(*) AS c FROM zones')['c'] ?? 0);
            if ($count === 0) {
                Logger::info('WorldDataService: empty world — running seeder');
                self::importAll();
            }
        } catch (\Throwable $e) {
            Logger::error('WorldDataService::ensureSeeded failed: ' . $e->getMessage());
        }
    }

    /**
     * Full idempotent import from all world_data/ content files.
     * Returns per-table counts.
     */
    public static function importAll(): array
    {
        Logger::info('WorldDataService: starting importAll()');
        $results = Seeder::run();
        Logger::info('WorldDataService: importAll() done', $results);
        self::recordVersion($results);
        return $results;
    }

    /** Returns the last recorded import summary (or null). */
    public static function lastImport(): ?array
    {
        try {
            $row = Database::fetch(
                "SELECT * FROM world_data_imports ORDER BY id DESC LIMIT 1"
            );
            if ($row && isset($row['results_json'])) {
                $row['results'] = json_decode($row['results_json'], true);
            }
            return $row ?: null;
        } catch (\Throwable $e) {
            return null;
        }
    }

    private static function recordVersion(array $counts): void
    {
        try {
            Database::run(
                "INSERT INTO world_data_imports (content_version, results_json)
                 VALUES (?, ?)
                 ON DUPLICATE KEY UPDATE results_json = VALUES(results_json), imported_at = NOW()",
                [self::CONTENT_VERSION, json_encode($counts)]
            );
        } catch (\Throwable $e) {
            // world_data_imports table may not exist yet; non-fatal
        }
    }
}
