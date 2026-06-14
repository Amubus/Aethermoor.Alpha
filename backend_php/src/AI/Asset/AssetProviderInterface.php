<?php
namespace Aethermoor\AI\Asset;

/**
 * Contract every image/asset provider must fulfil.
 *
 * Adding a new provider requires only:
 *   1. A class implementing this interface
 *   2. A row in asset_providers
 *   3. Registration in AssetProviderFactory::registerAll()
 */
interface AssetProviderInterface
{
    /** Unique machine key matching asset_providers.provider_key */
    public function providerKey(): string;

    /** Human-readable label for the admin UI */
    public function name(): string;

    /** Generate an asset and return the result (never throws — use AssetResponse::failure) */
    public function generate(AssetRequest $request): AssetResponse;

    /** Whether this provider supports the given asset type (sprite, portrait, etc.) */
    public function supportsCategory(string $category): bool;

    /** @return array{status: string, latency_ms: int, detail: string} */
    public function health(): array;

    /** Resolve the actual model name to use for this request */
    public function resolveModel(AssetRequest $request): string;
}
