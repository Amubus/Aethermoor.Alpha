<?php
namespace Aethermoor\AI\Asset\Providers;

use Aethermoor\AI\Asset\AssetProviderInterface;
use Aethermoor\AI\Asset\AssetRequest;
use Aethermoor\AI\Asset\AssetResponse;

/**
 * Google Imagen provider via Vertex AI.
 * Requires GOOGLE_API_KEY with Vertex AI / Imagen access.
 */
final class GoogleAssetProvider implements AssetProviderInterface
{
    private const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict';

    public function __construct(private readonly string $apiKey) {}

    public function providerKey(): string { return 'google'; }
    public function name(): string        { return 'Google Imagen'; }

    public function supportsCategory(string $category): bool { return true; }

    public function resolveModel(AssetRequest $request): string { return 'imagen-3.0-generate-002'; }

    public function generate(AssetRequest $request): AssetResponse
    {
        $start = microtime(true);

        if (empty($this->apiKey)) {
            return AssetResponse::failure('Google API key not configured', $this->providerKey());
        }

        $payload = [
            'instances'  => [['prompt' => $this->buildFullPrompt($request)]],
            'parameters' => [
                'sampleCount'     => 1,
                'aspectRatio'     => $this->aspectRatio($request->width, $request->height),
                'negativePrompt'  => $request->negativePrompt,
                'outputMimeType'  => 'image/png',
            ],
        ];

        $url = self::ENDPOINT . '?key=' . urlencode($this->apiKey);
        $ctx = stream_context_create(['http' => [
            'method'        => 'POST',
            'header'        => "Content-Type: application/json\r\n",
            'content'       => json_encode($payload),
            'ignore_errors' => true,
            'timeout'       => 120,
        ]]);
        $raw = @file_get_contents($url, false, $ctx);
        $ms  = (int)((microtime(true) - $start) * 1000);

        if ($raw === false) {
            return AssetResponse::failure('Network error contacting Google Imagen', $this->providerKey());
        }

        $data = json_decode($raw, true);
        if (!empty($data['error'])) {
            return AssetResponse::failure($data['error']['message'] ?? 'Google error', $this->providerKey());
        }

        $b64 = $data['predictions'][0]['bytesBase64Encoded'] ?? null;
        if (!$b64) {
            return AssetResponse::failure('No image data in Google response', $this->providerKey());
        }

        return new AssetResponse(
            true, $this->providerKey(), $this->resolveModel($request),
            $b64, null, 'png',
            $request->width, $request->height,
            0.030, $ms,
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
        return "{$request->prompt}. {$request->style} style. Fantasy game asset.";
    }

    private function aspectRatio(int $w, int $h): string
    {
        if ($w === $h)   { return '1:1'; }
        if ($w > $h * 1.5) { return '16:9'; }
        if ($h > $w * 1.5) { return '9:16'; }
        return '1:1';
    }
}
