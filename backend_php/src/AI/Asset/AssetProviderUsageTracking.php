<?php
namespace Aethermoor\AI\Asset;

use Aethermoor\Core\Database;

/** Upserts daily usage aggregates in asset_provider_usage. */
final class AssetProviderUsageTracking
{
    public static function record(
        string $providerKey,
        string $assetType,
        float  $cost,
        bool   $failed = false
    ): void {
        $today = date('Y-m-d');
        Database::run(
            'INSERT INTO asset_provider_usage
               (provider_key, asset_type, usage_date, generation_count, success_count, error_count, total_cost)
             VALUES (?, ?, ?, 1, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               generation_count = generation_count + 1,
               success_count = success_count + VALUES(success_count),
               error_count   = error_count   + VALUES(error_count),
               total_cost    = total_cost    + VALUES(total_cost)',
            [$providerKey, $assetType, $today, $failed ? 0 : 1, $failed ? 1 : 0, $cost]
        );
    }

    public static function summary(?string $providerKey = null, int $days = 30): array
    {
        $where  = 'usage_date >= CURDATE() - INTERVAL ? DAY';
        $params = [$days];
        if ($providerKey) {
            $where  .= ' AND provider_key = ?';
            $params[] = $providerKey;
        }
        return Database::fetchAll(
            "SELECT provider_key, asset_type, usage_date,
                    generation_count, success_count, error_count, total_cost
               FROM asset_provider_usage
              WHERE $where
              ORDER BY usage_date DESC, provider_key",
            $params
        );
    }

    public static function totals(int $days = 30): array
    {
        return Database::fetchAll(
            'SELECT provider_key,
                    SUM(generation_count) AS total_generations,
                    SUM(success_count)    AS total_success,
                    SUM(error_count)      AS total_errors,
                    SUM(total_cost)       AS total_cost
               FROM asset_provider_usage
              WHERE usage_date >= CURDATE() - INTERVAL ? DAY
              GROUP BY provider_key',
            [$days]
        );
    }
}
