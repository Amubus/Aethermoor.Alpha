<?php
namespace Aethermoor\Middleware;

use Aethermoor\Core\Auth;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;

/** Requires a valid Bearer token. Returns the decoded auth context. */
final class AuthMiddleware
{
    public static function handle(Request $req): array
    {
        $token = $req->bearerToken();
        $payload = Auth::verify($token);
        if (!$payload) {
            Response::error('unauthorized', 'Authentication required', 401);
        }
        return [
            'account_id'  => (int)$payload['sub'],
            'username'    => $payload['usr'] ?? '',
            'admin_level' => (int)($payload['lvl'] ?? 0),
            'token'       => $token,
        ];
    }
}
