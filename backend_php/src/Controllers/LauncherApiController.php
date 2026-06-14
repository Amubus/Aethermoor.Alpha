<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Core\Database;
use Aethermoor\Services\LauncherNewsService;
use Aethermoor\Services\AssetManifestService;
use Aethermoor\Services\ReleaseManagementService;

/**
 * Public launcher API — called by the Tauri desktop launcher.
 * No authentication required (launcher needs to work before login).
 */
final class LauncherApiController
{
    /**
     * Overall launcher status: server health, latest version, update urgency.
     * GET /api/launcher/status
     */
    public static function status(Request $req, array $auth): void
    {
        $latest = ReleaseManagementService::latestPublished();
        Response::ok([
            'server_ok'     => true,
            'server_time'   => date('c'),
            'latest_version'=> $latest['version_string'] ?? null,
            'is_mandatory'  => (bool)($latest['is_mandatory'] ?? false),
            'min_launcher'  => $latest['min_launcher_ver'] ?? '1.0.0',
            'patch_notes'   => $latest['patch_notes'] ?? null,
        ]);
    }

    /**
     * Version check: given the current client version, should we update?
     * GET /api/launcher/version?current=1.0.0
     */
    public static function versionCheck(Request $req, array $auth): void
    {
        $current = trim($req->query()['current'] ?? '0.0.0');
        $latest  = ReleaseManagementService::latestPublished();
        if (!$latest) {
            Response::ok([
                'update_available' => false,
                'latest_version'   => null,
                'current_version'  => $current,
            ]);
            return;
        }
        $needsUpdate = version_compare($current, $latest['version_string'], '<');
        Response::ok([
            'update_available'   => $needsUpdate,
            'current_version'    => $current,
            'latest_version'     => $latest['version_string'],
            'is_mandatory'       => (bool)$latest['is_mandatory'],
            'patch_notes'        => $latest['patch_notes'],
            'installer_url'      => $latest['download_url'],
            'installer_checksum' => $latest['installer_checksum'],
            'installer_size'     => (int)$latest['installer_size'],
        ]);
    }

    /**
     * News feed for launcher main screen.
     * GET /api/launcher/news?limit=5
     */
    public static function news(Request $req, array $auth): void
    {
        $limit = min((int)($req->query()['limit'] ?? 5), 20);
        Response::ok(['news' => LauncherNewsService::latest($limit)]);
    }

    /**
     * Asset manifest for launcher sync.
     * GET /api/launcher/manifest
     * Returns same data as /api/assets/manifest but includes per-file download URLs.
     */
    public static function manifest(Request $req, array $auth): void
    {
        $manifest = AssetManifestService::readManifestFile();
        // Inject absolute download URL for each asset (client needs full URL to download)
        $baseUrl  = self::assetBaseUrl();
        if (isset($manifest['assets']) && $baseUrl) {
            foreach ($manifest['assets'] as $type => &$keys) {
                foreach ($keys as $key => &$meta) {
                    $meta['download_url'] = rtrim($baseUrl, '/') . '/' . ltrim($meta['path'], '/');
                }
            }
        }
        Response::ok($manifest);
    }

    /**
     * Patch info between two versions.
     * GET /api/launcher/patch?from=1.0.0&to=1.1.0
     */
    public static function patchInfo(Request $req, array $auth): void
    {
        $from = $req->query()['from'] ?? '';
        $to   = $req->query()['to']   ?? '';
        if (!$from || !$to) { Response::error('from and to required', 422); return; }
        $patch = Database::fetch(
            'SELECT * FROM launcher_patches WHERE from_version = ? AND to_version = ? AND is_ready = 1',
            [$from, $to]
        );
        if (!$patch) {
            // No delta patch available — return full manifest URL so client does full sync
            $latest = ReleaseManagementService::latestPublished();
            Response::ok([
                'has_delta'     => false,
                'patch_url'     => null,
                'full_manifest' => self::assetBaseUrl() . '/assets/manifest.json',
                'to_version'    => $to,
            ]);
            return;
        }
        Response::ok([
            'has_delta'     => true,
            'patch_url'     => $patch['patch_url'],
            'patch_checksum'=> $patch['patch_checksum'],
            'patch_size'    => (int)$patch['patch_size'],
            'file_count'    => (int)$patch['file_count'],
            'to_version'    => $to,
        ]);
    }

    /**
     * Opt-in telemetry — crash/error reports from launcher.
     * POST /api/launcher/telemetry
     */
    public static function telemetry(Request $req, array $auth): void
    {
        $body = $req->body();
        $type = $body['event_type'] ?? 'other';
        $allowed = ['crash', 'update_fail', 'download_fail', 'launch_fail', 'repair', 'other'];
        if (!in_array($type, $allowed)) { $type = 'other'; }

        Database::run(
            'INSERT INTO launcher_telemetry
               (event_type, launcher_ver, os_info, error_code, error_message, context_json)
             VALUES (?, ?, ?, ?, ?, ?)',
            [
                $type,
                substr($body['launcher_ver'] ?? '0.0.0', 0, 32),
                substr($body['os_info']       ?? '', 0, 128),
                substr($body['error_code']    ?? '', 0, 64),
                substr($body['error_message'] ?? '', 0, 4000),
                isset($body['context'])       ? json_encode($body['context']) : null,
            ]
        );
        Response::ok(['received' => true]);
    }

    private static function assetBaseUrl(): string
    {
        // Derive base URL from request origin or config
        $proto  = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $host   = $_SERVER['HTTP_HOST'] ?? 'localhost';
        return "$proto://$host";
    }
}
