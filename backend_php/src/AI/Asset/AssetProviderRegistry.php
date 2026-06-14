<?php
namespace Aethermoor\AI\Asset;

use Aethermoor\Core\Database;

/**
 * Singleton registry for all asset providers.
 * Lazy-boots via AssetProviderFactory on first access.
 */
final class AssetProviderRegistry
{
    /** @var array<string, AssetProviderInterface> */
    private static array $providers = [];
    private static bool $booted     = false;

    public static function register(AssetProviderInterface $provider): void
    {
        self::$providers[$provider->providerKey()] = $provider;
    }

    public static function get(string $providerKey): ?AssetProviderInterface
    {
        self::boot();
        return self::$providers[$providerKey] ?? null;
    }

    /**
     * Return providers that support a given category, sorted by DB priority.
     * Only returns providers that are enabled in asset_providers table.
     *
     * @return AssetProviderInterface[]
     */
    public static function forCategory(string $category): array
    {
        self::boot();
        $rows = Database::fetchAll(
            'SELECT provider_key, priority FROM asset_providers
              WHERE is_enabled = 1 AND JSON_CONTAINS(capabilities, ?, "$")
              ORDER BY priority ASC',
            [json_encode($category)]
        );
        $ordered = [];
        foreach ($rows as $row) {
            $key = $row['provider_key'];
            if (isset(self::$providers[$key])) {
                $ordered[] = self::$providers[$key];
            }
        }
        return $ordered;
    }

    /** All registered provider keys (regardless of DB state). */
    public static function keys(): array
    {
        self::boot();
        return array_keys(self::$providers);
    }

    /** All DB rows (for admin dashboard). */
    public static function all(): array
    {
        return Database::fetchAll('SELECT * FROM asset_providers ORDER BY priority ASC');
    }

    public static function setEnabled(string $providerKey, bool $enabled): void
    {
        Database::run(
            'UPDATE asset_providers SET is_enabled = ? WHERE provider_key = ?',
            [(int)$enabled, $providerKey]
        );
    }

    private static function boot(): void
    {
        if (self::$booted) { return; }
        self::$booted = true;
        AssetProviderFactory::registerAll();
    }
}
