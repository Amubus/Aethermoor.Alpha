<?php
/**
 * Aethermoor API — front controller.
 * All /api/* requests route here (see .htaccess). Stateless per request.
 */

declare(strict_types=1);

use Aethermoor\Core\Bootstrap;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;

require dirname(__DIR__) . '/src/Core/Bootstrap.php';

Bootstrap::init();

// CORS + security headers, and short-circuit preflight.
Response::sendCors();
Response::securityHeaders();
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

/** @var \Aethermoor\Core\Router $router */
$router = require dirname(__DIR__) . '/routes.php';
$router->dispatch(new Request());
