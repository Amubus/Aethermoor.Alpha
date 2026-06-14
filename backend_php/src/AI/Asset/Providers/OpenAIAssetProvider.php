<?php
namespace Aethermoor\AI\Asset\Providers;

use Aethermoor\AI\Asset\AssetProviderInterface;
use Aethermoor\AI\Asset\AssetRequest;
use Aethermoor\AI\Asset\AssetResponse;

/**
 * OpenAI DALL-E 3 provider.
 * Uses dall-e-3 for high-quality asset generation.
 * Estimated cost: $0.040 per 1024×1024 standard image.
 */
final class OpenAIAssetProvider implements AssetProviderInterface
{
    public function __construct(private readonly string $apiKey) {}

    public function providerKey(): string { return 'openai'; }
    public function name(): string        { return 'OpenAI DALL-E 3'; }

    public function supportsCategory(string $category): bool { return true; }

    public function resolveModel(AssetRequest $request): string
    {
        return 'dall-e-3';
    }

    public function generate(AssetRequest $request): AssetResponse
    {
        $start = microtime(true);

        if (empty($this->apiKey)) {
            return AssetResponse::failure('OpenAI API key not configured', $this->providerKey());
        }

        $size = $this->resolveSize($request->width, $request->height);

        $payload = [
            'model'           => $this->resolveModel($request),
            'prompt'          => $this->buildFullPrompt($request),
            'n'               => 1,
            'size'            => $size,
            'response_format' => 'b64_json',
        ];

        $ctx = stream_context_create(['http' => [
            'method'        => 'POST',
            'header'        => "Content-Type: application/json\r\nAuthorization: Bearer {$this->apiKey}\r\n",
            'content'       => json_encode($payload),
            'ignore_errors' => true,
            'timeout'       => 120,
        ]]);
        $raw = @file_get_contents('https://api.openai.com/v1/images/generations', false, $ctx);
        $ms  = (int)((microtime(true) - $start) * 1000);

        if ($raw === false) {
            return AssetResponse::failure('Network error contacting OpenAI', $this->providerKey());
        }

        $data = json_decode($raw, true);
        if (!empty($data['error'])) {
            return AssetResponse::failure($data['error']['message'] ?? 'OpenAI error', $this->providerKey());
        }

        $b64 = $data['data'][0]['b64_json'] ?? null;
        if (!$b64) {
            return AssetResponse::failure('No image data in OpenAI response', $this->providerKey());
        }

        // Cost: $0.040 per standard 1024×1024 DALL-E 3 image
        $cost = $this->estimateCost($size);

        return new AssetResponse(
            true, $this->providerKey(), $this->resolveModel($request),
            $b64, null, 'png',
            $request->width, $request->height,
            $cost, $ms,
            null, $data
        );
    }

    public function health(): array
    {
        if (empty($this->apiKey)) {
            return ['status' => 'down', 'latency_ms' => 0, 'detail' => 'API key not configured'];
        }
        return ['status' => 'healthy', 'latency_ms' => 0, 'detail' => 'Key configured (no live check)'];
    }

    private function buildFullPrompt(AssetRequest $request): string
    {
        $style = match ($request->style) {
            'pixel_art'     => 'pixel art style, 16-bit SNES-era sprite style, clean pixels, transparent background',
            'painted'       => 'hand-painted fantasy art style, rich colors, detailed brush strokes',
            'photorealistic'=> 'photorealistic, highly detailed, professional photography',
            default         => $request->style,
        };
        return "{$request->prompt}. Style: $style. {$request->negativePrompt}";
    }

    private function resolveSize(int $w, int $h): string
    {
        if ($w <= 512 && $h <= 512) { return '1024x1024'; }
        if ($w > $h)               { return '1792x1024'; }
        if ($h > $w)               { return '1024x1792'; }
        return '1024x1024';
    }

    private function estimateCost(string $size): float
    {
        return match ($size) {
            '1024x1024' => 0.040,
            '1792x1024', '1024x1792' => 0.080,
            default     => 0.040,
        };
    }
}
