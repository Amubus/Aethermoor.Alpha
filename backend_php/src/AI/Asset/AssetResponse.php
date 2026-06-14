<?php
namespace Aethermoor\AI\Asset;

/** Immutable result returned by every asset provider's generate() call. */
final class AssetResponse
{
    public function __construct(
        public readonly bool    $success,
        public readonly string  $providerKey,
        public readonly string  $model,
        public readonly ?string $imageBase64,   // base64-encoded PNG/JPG bytes
        public readonly ?string $imageUrl,      // remote URL (provider may return this instead)
        public readonly string  $format,        // 'png', 'jpg', 'webp'
        public readonly int     $width,
        public readonly int     $height,
        public readonly float   $costEstimate,
        public readonly int     $generationMs,
        public readonly ?string $errorMessage,
        public readonly ?array  $rawResponse,
    ) {}

    public static function failure(string $msg, string $providerKey): self
    {
        return new self(
            false, $providerKey, '', null, null,
            'png', 0, 0, 0.0, 0, $msg, null
        );
    }
}
