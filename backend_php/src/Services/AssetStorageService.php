<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Bootstrap;

/**
 * Handles all image file I/O for the asset generation pipeline.
 * Staging area: {storage}/assets/{typeDir}/{draftKey}.{format}
 * Published area: {world_data}/assets/{typeDir}/{contentKey}.{format}
 */
final class AssetStorageService
{
    private static array $typeDirs = [
        'sprite'    => 'sprites',
        'portrait'  => 'portraits',
        'item_icon' => 'items',
        'equipment' => 'equipment',
        'monster'   => 'monsters',
        'npc_art'   => 'npcs',
        'boss_art'  => 'bosses',
        'world'     => 'world',
        'tile'      => 'tiles',
    ];

    /**
     * Decode base64 image and write to the staging directory.
     * Returns the absolute file path on success.
     */
    public static function save(
        string $base64,
        string $assetType,
        string $draftKey,
        string $format = 'png'
    ): string {
        $dir  = self::stagingDir($assetType);
        self::ensureDir($dir);
        $path = $dir . DIRECTORY_SEPARATOR . $draftKey . '.' . $format;
        $data = base64_decode($base64, true);
        if ($data === false) {
            throw new \RuntimeException('Invalid base64 image data for draft ' . $draftKey);
        }
        if (file_put_contents($path, $data) === false) {
            throw new \RuntimeException('Failed to write staging file: ' . $path);
        }
        return $path;
    }

    /**
     * Copy from staging to world_data published directory.
     * Computes SHA-256 checksum.
     * Returns ['path', 'relative_path', 'checksum', 'size', 'width', 'height'].
     */
    public static function publish(
        string $stagingPath,
        string $assetType,
        string $contentKey,
        string $format = 'png'
    ): array {
        $dir  = self::publishedDir($assetType);
        self::ensureDir($dir);
        $dest = $dir . DIRECTORY_SEPARATOR . $contentKey . '.' . $format;

        if (!file_exists($stagingPath)) {
            throw new \RuntimeException('Staging file not found: ' . $stagingPath);
        }

        if (!copy($stagingPath, $dest)) {
            throw new \RuntimeException('Failed to copy to published path: ' . $dest);
        }

        $size     = filesize($dest);
        $checksum = hash_file('sha256', $dest);
        $relative = 'assets/' . self::typeDir($assetType) . '/' . $contentKey . '.' . $format;

        [$width, $height] = self::imageDimensions($dest);

        return [
            'path'          => $dest,
            'relative_path' => $relative,
            'checksum'      => $checksum,
            'size'          => $size,
            'width'         => $width,
            'height'        => $height,
        ];
    }

    /**
     * Delete a staging file (after publication or rejection).
     */
    public static function deleteStagingFile(string $path): void
    {
        if ($path && file_exists($path)) {
            @unlink($path);
        }
    }

    /**
     * Delete a published file (for rollback).
     */
    public static function deletePublishedFile(string $path): void
    {
        if ($path && file_exists($path)) {
            @unlink($path);
        }
    }

    public static function stagingDir(string $assetType): string
    {
        return Bootstrap::$config['paths']['storage'] . DIRECTORY_SEPARATOR . 'assets'
            . DIRECTORY_SEPARATOR . self::typeDir($assetType);
    }

    public static function publishedDir(string $assetType): string
    {
        return Bootstrap::$config['paths']['world_data'] . DIRECTORY_SEPARATOR . 'assets'
            . DIRECTORY_SEPARATOR . self::typeDir($assetType);
    }

    public static function typeDir(string $assetType): string
    {
        return self::$typeDirs[$assetType] ?? $assetType;
    }

    private static function ensureDir(string $dir): void
    {
        if (!is_dir($dir) && !mkdir($dir, 0755, true)) {
            throw new \RuntimeException('Cannot create directory: ' . $dir);
        }
    }

    private static function imageDimensions(string $path): array
    {
        if (function_exists('getimagesize')) {
            $info = @getimagesize($path);
            if ($info) { return [(int)$info[0], (int)$info[1]]; }
        }
        return [0, 0];
    }
}
