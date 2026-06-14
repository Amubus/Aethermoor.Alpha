<?php
namespace Aethermoor\AI;

use Aethermoor\Core\Database;

/** Records and queries per-provider, per-day usage aggregates. */
final class ProviderUsageTracking
{
    /**
     * Record one completed generation into the daily aggregate.
     * Called automatically by AIAuditService after every successful/failed generation.
     */
    public static function record(
        string $providerKey,
        string $contentType,
        int    $tokensIn,
        int    $tokensOut,
        float  $cost,
        bool   $isError = false
    ): void {
        $today = date('Y-m-d');
        Database::run(
            'INSERT INTO ai_provider_usage
               (provider_key, content_type, period_date, request_count, tokens_in, tokens_out, cost_total, error_count)
             VALUES (?, ?, ?, 1, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               request_count = request_count + 1,
               tokens_in     = tokens_in     + VALUES(tokens_in),
               tokens_out    = tokens_out    + VALUES(tokens_out),
               cost_total    = cost_total    + VALUES(cost_total),
               error_count   = error_count   + VALUES(error_count)',
            [$providerKey, $contentType, $today, $tokensIn, $tokensOut, $cost, (int)$isError]
        );
    }

    /** Usage for all providers, optionally filtered by provider or content type, for N days back. */
    public static function summary(
        ?string $providerKey  = null,
        ?string $contentType  = null,
        int     $daysBack     = 30
    ): array {
        $where  = ['period_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)'];
        $params = [$daysBack];

        if ($providerKey) {
            $where[]  = 'provider_key = ?';
            $params[] = $providerKey;
        }
        if ($contentType) {
            $where[]  = 'content_type = ?';
            $params[] = $contentType;
        }

        return Database::fetchAll(
            'SELECT provider_key, content_type, period_date,
                    request_count, tokens_in, tokens_out, cost_total, error_count
               FROM ai_provider_usage
              WHERE ' . implode(' AND ', $where) . '
              ORDER BY period_date DESC, provider_key ASC',
            $params
        );
    }

    /** Aggregate totals grouped by provider (for the dashboard overview card). */
    public static function totals(int $daysBack = 30): array
    {
        return Database::fetchAll(
            'SELECT provider_key,
                    SUM(request_count) AS total_requests,
                    SUM(tokens_in)     AS total_tokens_in,
                    SUM(tokens_out)    AS total_tokens_out,
                    SUM(cost_total)    AS total_cost,
                    SUM(error_count)   AS total_errors
               FROM ai_provider_usage
              WHERE period_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
              GROUP BY provider_key
              ORDER BY total_requests DESC',
            [$daysBack]
        );
    }
}
