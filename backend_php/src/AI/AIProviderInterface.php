<?php
namespace Aethermoor\AI;

/**
 * Contract every AI provider must fulfill.
 *
 * Adding a new provider = implement this interface, register in ProviderRegistry.
 * No existing code changes required.
 */
interface AIProviderInterface
{
    /** Unique slug that matches the ai_providers.provider_key column. */
    public function providerKey(): string;

    /** Human-readable name for admin UIs and logs. */
    public function name(): string;

    /**
     * Run an inference call and return a populated AIResponse.
     * Must never throw — catch all internal errors and return AIResponse::failure().
     */
    public function generate(AIRequest $request): AIResponse;

    /**
     * Return true if this provider can handle the given capability.
     * Standard capabilities: 'text', 'image'.
     */
    public function supportsCapability(string $capability): bool;

    /**
     * Lightweight health-check.  Returns:
     *   ['status' => 'healthy'|'degraded'|'down', 'latency_ms' => int, 'detail' => string]
     */
    public function health(): array;

    /**
     * Return the resolved model string for a given AIRequest.
     * Allows providers to apply their own model-selection logic (e.g. default model if
     * request->model is empty or unsupported).
     */
    public function resolveModel(AIRequest $request): string;
}
