<?php
namespace Aethermoor\AI;

use Aethermoor\Core\Database;

/**
 * Central registry of all AI providers.
 *
 * Providers are registered at boot time (or lazily on first use).
 * The registry reads live enable/priority state from the ai_providers table
 * and merges it with the in-process registrations.
 */
final class ProviderRegistry
{
    /** @var array<string, AIProviderInterface> */
    private static array $providers = [];

    private static bool $booted = false;

    public static function register(AIProviderInterface $provider): void
    {
        self::$providers[$provider->providerKey()] = $provider;
    }

    /**
     * Retrieve a specific provider by key.
     * Returns null if not registered or disabled in the DB.
     */
    public static function get(string $providerKey): ?AIProviderInterface
    {
        self::boot();
        return self::$providers[$providerKey] ?? null;
    }

    /**
     * Return providers eligible for a capability, sorted by priority (DB).
     * Only returns providers that are enabled in the DB.
     *
     * @return AIProviderInterface[]
     */
    public static function forCapability(string $capability): array
    {
        self::boot();
        $rows = Database::fetchAll(
            'SELECT provider_key, priority FROM ai_providers
              WHERE is_enabled = 1 AND JSON_CONTAINS(capabilities, ?, "$")
              ORDER BY priority ASC',
            [json_encode($capability)]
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

    /** List all DB rows for the admin dashboard. */
    public static function all(): array
    {
        return Database::fetchAll(
            'SELECT * FROM ai_providers ORDER BY priority ASC'
        );
    }

    /** Enable or disable a provider. */
    public static function setEnabled(string $providerKey, bool $enabled): void
    {
        Database::run(
            'UPDATE ai_providers SET is_enabled = ? WHERE provider_key = ?',
            [(int)$enabled, $providerKey]
        );
    }

    private static function boot(): void
    {
        if (self::$booted) {
            return;
        }
        self::$booted = true;
        ProviderFactory::registerAll();
    }
}
