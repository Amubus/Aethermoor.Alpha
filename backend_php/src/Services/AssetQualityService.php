<?php
namespace Aethermoor\Services;

/** Advisory-only quality checks for generated asset images. Never throws on failure. */
final class AssetQualityService
{
    private const MIN_FILE_SIZE = 100;    // bytes

    private const EXPECTED_DIMENSIONS = [
        'sprite'    => ['w' => 64,  'h' => 64],
        'portrait'  => ['w' => 256, 'h' => 256],
        'item_icon' => ['w' => 64,  'h' => 64],
        'equipment' => ['w' => 128, 'h' => 128],
        'monster'   => ['w' => 256, 'h' => 256],
        'npc_art'   => ['w' => 256, 'h' => 512],
        'boss_art'  => ['w' => 512, 'h' => 512],
        'world'     => ['w' => 128, 'h' => 128],
        'tile'      => ['w' => 128, 'h' => 128],
    ];

    /**
     * Run all advisory checks on a saved asset file.
     * Returns array of ['code'=>'WARN_...','message'=>'...'] entries.
     * An empty array means no issues found.
     */
    public static function check(string $assetType, string $filePath, array $inputs = []): array
    {
        $warnings = [];

        $warnings = array_merge($warnings, self::checkFileSize($filePath));
        $warnings = array_merge($warnings, self::checkDimensions($assetType, $filePath));
        $warnings = array_merge($warnings, self::checkFormat($filePath));
        $warnings = array_merge($warnings, self::checkTransparency($assetType, $filePath));
        $warnings = array_merge($warnings, self::checkNaming($assetType, $inputs));

        return $warnings;
    }

    private static function checkFileSize(string $path): array
    {
        if (!file_exists($path)) {
            return [['code' => 'WARN_FILE_MISSING', 'message' => 'Asset file does not exist']];
        }
        $size = filesize($path);
        if ($size < self::MIN_FILE_SIZE) {
            return [['code' => 'WARN_TINY_FILE', 'message' => "File suspiciously small ({$size} bytes)"]];
        }
        return [];
    }

    private static function checkDimensions(string $assetType, string $path): array
    {
        if (!function_exists('getimagesize') || !file_exists($path)) { return []; }
        $info = @getimagesize($path);
        if (!$info) { return [['code' => 'WARN_UNREADABLE_IMAGE', 'message' => 'Cannot read image dimensions']]; }

        $expected = self::EXPECTED_DIMENSIONS[$assetType] ?? null;
        if (!$expected) { return []; }

        [$w, $h] = [(int)$info[0], (int)$info[1]];
        if ($w < $expected['w'] || $h < $expected['h']) {
            return [[
                'code'    => 'WARN_LOW_RESOLUTION',
                'message' => "Expected {$expected['w']}×{$expected['h']}, got {$w}×{$h}",
            ]];
        }
        return [];
    }

    private static function checkFormat(string $path): array
    {
        if (!file_exists($path)) { return []; }
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        if (!in_array($ext, ['png', 'webp'])) {
            return [['code' => 'WARN_FORMAT', 'message' => "Unexpected format: $ext (expected png or webp)"]];
        }
        return [];
    }

    private static function checkTransparency(string $assetType, string $path): array
    {
        // Only sprite/item assets need transparency; world/terrain do not
        $needsTransparency = in_array($assetType, ['sprite', 'item_icon', 'equipment', 'portrait', 'monster', 'npc_art', 'boss_art']);
        if (!$needsTransparency || !file_exists($path) || !function_exists('imagecreatefrompng')) { return []; }

        $img = @imagecreatefrompng($path);
        if (!$img) { return []; }

        // Sample corners for non-transparent pixels — a rough proxy
        $w = imagesx($img); $h = imagesy($img);
        $alpha = imagecolorsforindex($img, imagecolorat($img, 0, 0))['alpha'] ?? 0;
        imagedestroy($img);

        // GD alpha: 0 = fully opaque, 127 = fully transparent
        if ($alpha === 0) {
            return [[
                'code'    => 'WARN_NO_TRANSPARENCY',
                'message' => 'Top-left corner pixel is fully opaque — background may not be transparent',
            ]];
        }
        return [];
    }

    private static function checkNaming(string $assetType, array $inputs): array
    {
        $name = $inputs['name'] ?? $inputs['title'] ?? null;
        if (!$name) {
            return [['code' => 'WARN_NO_NAME', 'message' => 'No name provided in generation inputs']];
        }
        if (strlen($name) < 2) {
            return [['code' => 'WARN_SHORT_NAME', 'message' => 'Asset name is very short']];
        }
        return [];
    }
}
