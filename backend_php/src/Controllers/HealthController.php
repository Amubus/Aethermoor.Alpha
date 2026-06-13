<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Bootstrap;
use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;

final class HealthController
{
    public function status(Request $req, ?array $auth = null): void
    {
        $db = 'unknown';
        $schema = null;
        try {
            $row = Database::fetch('SELECT MAX(version) AS v FROM schema_version');
            $db = 'ok';
            $schema = $row ? (int)$row['v'] : null;
        } catch (\Throwable $e) {
            $db = 'unavailable';
        }
        Response::ok([
            'service' => 'aethermoor-api',
            'version' => Bootstrap::config('app.version'),
            'env'     => Bootstrap::config('app.env'),
            'db'      => $db,
            'schema_version' => $schema,
            'time'    => gmdate('c'),
        ]);
    }
}
