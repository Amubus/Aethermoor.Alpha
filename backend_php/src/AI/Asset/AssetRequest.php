<?php
namespace Aethermoor\AI\Asset;

/**
 * Immutable value object passed to every asset provider.
 * Constructed by AssetAuditService; never modified after creation.
 */
final class AssetRequest
{
    public readonly string $jobKey;

    public function __construct(
        public readonly string  $assetType,       // sprite, portrait, item_icon, …
        public readonly string  $prompt,
        public readonly string  $negativePrompt,
        public readonly string  $style,           // pixel_art, painted, photorealistic
        public readonly int     $width,
        public readonly int     $height,
        public readonly string  $model,
        public readonly array   $metadata,
    ) {
        $this->jobKey = $this->uuid4();
    }

    private function uuid4(): string
    {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }
}
