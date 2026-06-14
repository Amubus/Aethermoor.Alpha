<?php
namespace Aethermoor\AI\Asset\Providers;

use Aethermoor\AI\Asset\AssetProviderInterface;
use Aethermoor\AI\Asset\AssetRequest;
use Aethermoor\AI\Asset\AssetResponse;

/**
 * Deterministic stub provider — returns colored placeholder images.
 * Never calls any external API. Used for all integration tests.
 */
final class NullAssetProvider implements AssetProviderInterface
{
    public function providerKey(): string { return 'null'; }
    public function name(): string        { return 'Null Provider (Test Stub)'; }

    public function supportsCategory(string $category): bool { return true; }

    public function resolveModel(AssetRequest $request): string { return 'null-asset-v1'; }

    public function generate(AssetRequest $request): AssetResponse
    {
        $imgData  = $this->placeholder($request->assetType, $request->width, $request->height);
        $b64      = base64_encode($imgData);

        return new AssetResponse(
            true, $this->providerKey(), 'null-asset-v1',
            $b64, null, 'png',
            $request->width, $request->height,
            0.0, 1,
            null, ['stub' => true, 'asset_type' => $request->assetType]
        );
    }

    public function health(): array
    {
        return ['status' => 'healthy', 'latency_ms' => 0, 'detail' => 'Null asset provider always healthy'];
    }

    /**
     * Generate a colored placeholder PNG using GD (if available) or
     * return a hardcoded minimal 1×1 PNG.
     */
    private function placeholder(string $assetType, int $w, int $h): string
    {
        if (function_exists('imagecreatetruecolor')) {
            $img = imagecreatetruecolor(max(1, $w), max(1, $h));
            [$r, $g, $b] = $this->typeColor($assetType);
            $fill = imagecolorallocate($img, $r, $g, $b);
            imagefill($img, 0, 0, $fill);
            // Draw a simple border so it's clearly a placeholder
            $border = imagecolorallocate($img, 0, 0, 0);
            imagerectangle($img, 0, 0, max(1, $w) - 1, max(1, $h) - 1, $border);
            ob_start();
            imagepng($img);
            $data = ob_get_clean();
            imagedestroy($img);
            return $data;
        }

        // Minimal valid 1×1 PNG (fallback when GD not available)
        return base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQI12NgAAIABQAABjAAAAAASUVORK5CYII='
        );
    }

    private function typeColor(string $assetType): array
    {
        return match ($assetType) {
            'sprite'    => [64,  128, 255],
            'portrait'  => [255, 128, 64],
            'item_icon' => [255, 215, 0],
            'equipment' => [192, 192, 192],
            'monster'   => [200, 50,  50],
            'npc_art'   => [100, 200, 100],
            'boss_art'  => [150, 0,   200],
            'world'     => [80,  160, 80],
            'tile'      => [100, 80,  60],
            default     => [128, 128, 128],
        };
    }
}
