<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Database;

/**
 * Manages schema migration files in database/migrations/.
 * Tracks which have been applied in the schema_migrations table.
 * Used by SystemController (admin panel) and the web installer.
 */
final class MigrationService
{
    /** Absolute path to the migrations directory. */
    private static function dir(): string
    {
        return dirname(__DIR__, 4) . '/database/migrations';
    }

    /** All .sql files in migrations dir, sorted by filename (v2, v3, ... v10, ...). */
    public static function allFiles(): array
    {
        $files = glob(self::dir() . '/*.sql') ?: [];
        usort($files, static fn($a, $b) => self::version($a) <=> self::version($b));
        return array_map('basename', $files);
    }

    /** Migration files that have NOT yet been recorded as applied. */
    public static function pending(): array
    {
        $applied = array_column(self::applied(), 'migration');
        return array_values(array_filter(self::allFiles(), fn($f) => !in_array($f, $applied, true)));
    }

    /** Migration files that have been applied (from schema_migrations table). */
    public static function applied(): array
    {
        try {
            return Database::fetchAll(
                'SELECT migration, applied_at FROM schema_migrations ORDER BY applied_at, migration'
            );
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * Apply a single migration file (idempotent — skips if already applied).
     * Returns true on success, throws on SQL error.
     */
    public static function apply(string $filename): bool
    {
        $applied = array_column(self::applied(), 'migration');
        if (in_array($filename, $applied, true)) {
            return false; // already done
        }

        $path = self::dir() . '/' . $filename;
        if (!is_file($path)) {
            throw new \RuntimeException("Migration file not found: $filename");
        }

        $sql = file_get_contents($path);
        // Split on ; (skip blank statements and pure-comment lines)
        foreach (self::splitStatements($sql) as $stmt) {
            Database::run($stmt);
        }

        Database::run(
            'INSERT IGNORE INTO schema_migrations (migration) VALUES (?)',
            [$filename]
        );
        return true;
    }

    /** Apply all pending migrations in order. Returns list of applied filenames. */
    public static function applyAll(): array
    {
        $applied = [];
        foreach (self::pending() as $file) {
            self::apply($file);
            $applied[] = $file;
        }
        return $applied;
    }

    // ── helpers ─────────────────────────────────────────────────────────────────

    private static function version(string $path): int
    {
        $base = basename($path, '.sql');
        if (preg_match('/^v(\d+)/', $base, $m)) {
            return (int)$m[1];
        }
        if ($base === 'schema_v1') {
            return 1;
        }
        return 999;
    }

    private static function splitStatements(string $sql): array
    {
        // Remove single-line comments, then split on ;
        $sql = preg_replace('/--[^\n]*/', '', $sql);
        $parts = explode(';', $sql);
        $out = [];
        foreach ($parts as $p) {
            $p = trim($p);
            if ($p !== '') {
                $out[] = $p;
            }
        }
        return $out;
    }
}
