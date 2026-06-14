<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Request;
use Aethermoor\Core\Response;

/**
 * Stub for the client compiler feature.
 * PyInstaller compilation is not available on shared PHP hosting.
 * These routes exist so the admin panel loads without 404 noise.
 */
final class CompilerController
{
    public function status(Request $req, ?array $auth = null): void
    {
        Response::ok([
            'available'            => false,
            'reason'               => 'PyInstaller compilation is not available on shared PHP hosting. Use the .bat launcher in the downloads/ folder.',
            'python_version'       => null,
            'pyinstaller_available'=> false,
            'last_build'           => null,
            'downloads'            => [],
        ]);
    }

    public function build(Request $req, ?array $auth = null): void
    {
        Response::error(
            'feature_unavailable',
            'Client compilation requires a dedicated server with Python/PyInstaller. Not available on shared hosting.',
            503
        );
    }

    public function buildInstaller(Request $req, ?array $auth = null): void
    {
        Response::error(
            'feature_unavailable',
            'Installer compilation requires a dedicated server with Python/PyInstaller. Not available on shared hosting.',
            503
        );
    }

    // --- Sprites / Model Generator stubs ---

    public function spritesStatus(Request $req, ?array $auth = null): void
    {
        Response::ok(['success' => true, 'sprite_count' => 0, 'sprites' => []]);
    }

    public function generateSprites(Request $req, ?array $auth = null): void
    {
        Response::error('feature_unavailable', 'Sprite generation not implemented on this server.', 503);
    }

    public function updateClassSprite(Request $req, ?array $auth = null): void
    {
        Response::error('feature_unavailable', 'Sprite management not implemented on this server.', 503);
    }

    public function createTemplate(Request $req, ?array $auth = null): void
    {
        Response::error('feature_unavailable', 'Model templates not implemented on this server.', 503);
    }

    // --- Skins stubs ---

    public function skinsList(Request $req, ?array $auth = null): void
    {
        Response::ok(['skins' => []]);
    }

    public function skinsCreate(Request $req, ?array $auth = null): void
    {
        Response::error('feature_unavailable', 'Skin management not implemented yet.', 503);
    }

    public function skinsShow(Request $req, ?array $auth = null): void
    {
        Response::error('not_found', 'Skin not found', 404);
    }

    public function skinsUpdate(Request $req, ?array $auth = null): void
    {
        Response::error('feature_unavailable', 'Skin management not implemented yet.', 503);
    }

    public function skinsDelete(Request $req, ?array $auth = null): void
    {
        Response::error('feature_unavailable', 'Skin management not implemented yet.', 503);
    }

    public function skinsAssign(Request $req, ?array $auth = null): void
    {
        Response::error('feature_unavailable', 'Skin management not implemented yet.', 503);
    }

    public function skinsUnlock(Request $req, ?array $auth = null): void
    {
        Response::error('feature_unavailable', 'Skin management not implemented yet.', 503);
    }

    public function skinsExport(Request $req, ?array $auth = null): void
    {
        Response::error('not_found', 'Skin not found', 404);
    }
}
