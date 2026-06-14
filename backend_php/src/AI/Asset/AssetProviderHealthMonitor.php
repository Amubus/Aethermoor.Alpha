<?php
namespace Aethermoor\AI\Asset;

use Aethermoor\Core\Database;

/** Runs health checks on asset providers and caches results in asset_providers.health_status. */
final class AssetProviderHealthMonitor
{
    public static function check(string $providerKey): array
    {
        $provider = AssetProviderRegistry::get($providerKey);
        if (!$provider) {
            return ['status' => 'unknown', 'latency_ms' => 0, 'detail' => 'Provider not registered'];
        }
        $health = $provider->health();
        Database::run(
            'UPDATE asset_providers SET health_status = ?, updated_at = NOW() WHERE provider_key = ?',
            [json_encode($health), $providerKey]
        );
        return $health;
    }

    public static function checkAll(): array
    {
        $results = [];
        $rows = Database::fetchAll('SELECT provider_key FROM asset_providers WHERE is_enabled = 1');
        foreach ($rows as $row) {
            $results[$row['provider_key']] = self::check($row['provider_key']);
        }
        return $results;
    }

    /** Read cached status from DB (no HTTP call). */
    public static function status(string $providerKey): array
    {
        $row = Database::fetch('SELECT health_status FROM asset_providers WHERE provider_key = ?', [$providerKey]);
        if (!$row || !$row['health_status']) {
            return ['status' => 'unknown', 'latency_ms' => 0, 'detail' => 'Not yet checked'];
        }
        return json_decode($row['health_status'], true) ?? ['status' => 'unknown'];
    }
}
