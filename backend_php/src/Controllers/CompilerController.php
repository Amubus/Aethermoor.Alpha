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
}
