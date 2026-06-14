<?php
namespace Aethermoor\AI\Asset\Providers;

use Aethermoor\AI\Asset\AssetProviderInterface;
use Aethermoor\AI\Asset\AssetRequest;
use Aethermoor\AI\Asset\AssetResponse;

/**
 * Local Stable Diffusion provider (AUTOMATIC1111 / Forge / ComfyUI WebUI compatible).
 * Calls POST /sdapi/v1/txt2img on the configured base URL.
 * No API key required; assumes the local endpoint is accessible.
 */
final class LocalAssetProvider implements AssetProviderInterface
{
    public function __construct(private readonly string $baseUrl) {}

    public function providerKey(): string { return 'local'; }
    public function name(): string        { return 'Local Stable Diffusion'; }

    public function supportsCategory(string $category): bool { return true; }

    public function resolveModel(AssetRequest $request): string { return 'sd-local'; }

    public function generate(AssetRequest $request): AssetResponse
    {
        $start = microtime(true);
        $url   = rtrim($this->baseUrl, '/') . '/txt2img';

        $payload = [
            'prompt'          => $this->buildFullPrompt($request),
            'negative_prompt' => $request->negativePrompt ?: 'blurry, low quality, watermark',
            'width'           => $request->width,
            'height'          => $request->height,
            'steps'           => 20,
            'cfg_scale'       => 7,
            'sampler_name'    => 'DPM++ 2M Karras',
            'n_iter'          => 1,
            'batch_size'      => 1,
        ];

        $ctx = stream_context_create(['http' => [
            'method'        => 'POST',
            'header'        => "Content-Type: application/json\r\n",
            'content'       => json_encode($payload),
            'ignore_errors' => true,
            'timeout'       => 300,
        ]]);
        $raw = @file_get_contents($url, false, $ctx);
        $ms  = (int)((microtime(true) - $start) * 1000);

        if ($raw === false) {
            return AssetResponse::failure("Cannot reach local SD at $url", $this->providerKey());
        }

        $data = json_decode($raw, true);
        $b64  = $data['images'][0] ?? null;
        if (!$b64) {
            return AssetResponse::failure('No image in local SD response', $this->providerKey());
        }

        return new AssetResponse(
            true, $this->providerKey(), 'sd-local',
            $b64, null, 'png',
            $request->width, $request->height,
            0.0, $ms,
            null, ['info' => $data['info'] ?? null]
        );
    }

    public function health(): array
    {
        $url = rtrim($this->baseUrl, '/') . '/progress';
        $ctx = stream_context_create(['http' => ['method' => 'GET', 'ignore_errors' => true, 'timeout' => 5]]);
        $start = microtime(true);
        $raw   = @file_get_contents($url, false, $ctx);
        $ms    = (int)((microtime(true) - $start) * 1000);

        if ($raw === false) {
            return ['status' => 'down', 'latency_ms' => $ms, 'detail' => 'Cannot reach SD WebUI'];
        }
        return ['status' => 'healthy', 'latency_ms' => $ms, 'detail' => 'SD WebUI responding'];
    }

    private function buildFullPrompt(AssetRequest $request): string
    {
        $styleTag = match ($request->style) {
            'pixel_art'     => '(pixel art:1.4), retro SNES style, clean pixels, sharp edges',
            'painted'       => '(hand painted:1.3), fantasy art, oil painting, detailed',
            'photorealistic'=> '(photorealistic:1.3), highly detailed, 8k, sharp focus',
            default         => $request->style,
        };
        return "{$request->prompt}, $styleTag, fantasy game asset, high quality";
    }
}
