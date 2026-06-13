<?php
namespace Aethermoor\Core;

/** Fixed-window rate limiter backed by the rate_limits table (shared-host safe). */
final class RateLimiter
{
    /** Returns true if allowed; sends 429 and halts if exceeded. */
    public static function check(string $identity, string $route, string $profile = 'default'): void
    {
        $cfg = Bootstrap::config("rate_limits.$profile", Bootstrap::config('rate_limits.default'));
        $limit  = (int)($cfg['limit'] ?? 120);
        $window = (int)($cfg['window'] ?? 60);
        $bucket = substr($identity . '|' . $route, 0, 190);
        $now = time();
        $windowStart = $now - ($now % $window);

        try {
            Database::run(
                'INSERT INTO rate_limits (bucket, window_start, hits)
                 VALUES (?, FROM_UNIXTIME(?), 1)
                 ON DUPLICATE KEY UPDATE
                   hits = IF(window_start = FROM_UNIXTIME(?), hits + 1, 1),
                   window_start = IF(window_start = FROM_UNIXTIME(?), window_start, FROM_UNIXTIME(?))',
                [$bucket, $windowStart, $windowStart, $windowStart, $windowStart]
            );
            $row = Database::fetch('SELECT hits FROM rate_limits WHERE bucket = ?', [$bucket]);
        } catch (\Throwable $e) {
            // Fail open (availability) but log — never block legitimate traffic on limiter errors.
            Logger::warn('RateLimiter error: ' . $e->getMessage());
            return;
        }

        if ($row && (int)$row['hits'] > $limit) {
            header('Retry-After: ' . $window);
            Response::error('rate_limited', 'Too many requests', 429);
        }
    }
}
