<?php
namespace Aethermoor\Services;

use Aethermoor\Core\Bootstrap;
use Aethermoor\Repositories\AssetManifestRepository;

/** Builds and writes the JSON manifest file consumed by the launcher/client. */
final class AssetManifestService
{
    /**
     * Rebuild and write {world_data}/assets/manifest.json from the asset_manifest table.
     * Called automatically after every publish or rollback.
     */
    public static function rebuildManifestFile(): void
    {
        $data    = AssetManifestRepository::exportManifest();
        $manifest = [
            'version'      => date('Y-m-d\TH:i:s\Z'),
            'generated_at' => time(),
            'assets'       => $data,
        ];
        $dir  = Bootstrap::$config['paths']['world_data'] . DIRECTORY_SEPARATOR . 'assets';
        if (!is_dir($dir)) { mkdir($dir, 0755, true); }
        $path = $dir . DIRECTORY_SEPARATOR . 'manifest.json';
        file_put_contents($path, json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
    }

    /** Return the current manifest as parsed array (reads from file). */
    public static function readManifestFile(): array
    {
        $path = Bootstrap::$config['paths']['world_data'] . DIRECTORY_SEPARATOR . 'assets' . DIRECTORY_SEPARATOR . 'manifest.json';
        if (!file_exists($path)) { return []; }
        $json = file_get_contents($path);
        return $json ? (json_decode($json, true) ?? []) : [];
    }

    /** Return summary stats: total active assets per type. */
    public static function summary(): array
    {
        $manifest = self::readManifestFile();
        $assets   = $manifest['assets'] ?? [];
        $summary  = [];
        foreach ($assets as $type => $keys) {
            $summary[$type] = count($keys);
        }
        return [
            'version'      => $manifest['version']      ?? null,
            'generated_at' => $manifest['generated_at'] ?? null,
            'total_assets' => array_sum(array_column($summary, null)) ?? array_sum($summary),
            'by_type'      => $summary,
        ];
    }

    /**
     * Package all published assets for a given version tag into a patch directory.
     * Returns ['ok'=>true,'path'=>...,'file_count'=>N] or ['ok'=>false,'error'=>...].
     */
    public static function packagePatch(string $versionTag): array
    {
        $worldData = Bootstrap::$config['paths']['world_data'];
        $srcDir    = $worldData . DIRECTORY_SEPARATOR . 'assets';
        $patchDir  = $worldData . DIRECTORY_SEPARATOR . 'patches' . DIRECTORY_SEPARATOR . $versionTag;

        if (!is_dir($srcDir)) {
            return ['ok' => false, 'error' => 'Published assets directory does not exist'];
        }

        if (!is_dir($patchDir) && !mkdir($patchDir, 0755, true)) {
            return ['ok' => false, 'error' => 'Could not create patch directory'];
        }

        // Copy manifest
        $manifestSrc = $srcDir . DIRECTORY_SEPARATOR . 'manifest.json';
        if (file_exists($manifestSrc)) {
            copy($manifestSrc, $patchDir . DIRECTORY_SEPARATOR . 'manifest.json');
        }

        // Copy all asset subdirectories
        $count = 0;
        foreach (glob($srcDir . DIRECTORY_SEPARATOR . '*', GLOB_ONLYDIR) as $typeDir) {
            $typeName  = basename($typeDir);
            $destType  = $patchDir . DIRECTORY_SEPARATOR . $typeName;
            if (!is_dir($destType)) { mkdir($destType, 0755, true); }
            foreach (glob($typeDir . DIRECTORY_SEPARATOR . '*.{png,webp}', GLOB_BRACE) as $file) {
                copy($file, $destType . DIRECTORY_SEPARATOR . basename($file));
                $count++;
            }
        }

        return ['ok' => true, 'path' => $patchDir, 'file_count' => $count];
    }
}
