<?php
namespace Aethermoor\Middleware;

use Aethermoor\Core\Response;

/** Requires admin_level >= minLevel. Run after AuthMiddleware. */
final class AdminMiddleware
{
    public static function handle(?array $authCtx, int $minLevel = 2): void
    {
        if (!$authCtx || ($authCtx['admin_level'] ?? 0) < $minLevel) {
            Response::error('forbidden', 'Administrator access required', 403);
        }
    }
}
