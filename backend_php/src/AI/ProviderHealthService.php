<?php
namespace Aethermoor\AI;

use Aethermoor\Core\Database;

/** Runs health checks against all registered providers and persists results to the DB. */
final class ProviderHealthService
{
    /**
     * Check a single provider and update ai_providers.health_status.
     * Returns the health array: ['status', 'latency_ms', 'detail'].
     */
    public static function check(string $providerKey): array
    {
        $provider = ProviderRegistry::get($providerKey);
        if (!$provider) {
            return ['status' => 'unknown', 'latency_ms' => 0, 'detail' => "Provider '$providerKey' not registered"];
        }

        $result = $provider->health();
        $status = $result['status'] ?? 'unknown';

        Database::run(
            'UPDATE ai_providers SET health_status = ?, last_health_check = NOW() WHERE provider_key = ?',
            [$status, $providerKey]
        );

        return $result;
    }

    /**
     * Check all enabled providers and return an aggregate status map.
     * keyed by provider_key.
     */
    public static function checkAll(): array
    {
        $rows    = Database::fetchAll('SELECT provider_key FROM ai_providers WHERE is_enabled = 1');
        $results = [];
        foreach ($rows as $row) {
            $results[$row['provider_key']] = self::check($row['provider_key']);
        }
        return $results;
    }

    /** Return the last recorded health state for all providers (DB read, no HTTP). */
    public static function status(): array
    {
        return Database::fetchAll(
            'SELECT provider_key, name, health_status, last_health_check, is_enabled, priority
               FROM ai_providers ORDER BY priority ASC'
        );
    }
}
