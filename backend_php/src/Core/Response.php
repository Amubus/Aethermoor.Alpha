<?php
namespace Aethermoor\Core;

/** Uniform JSON response envelope: {ok, data} or {ok, error:{code,message}}. */
final class Response
{
    public static function sendCors(): void
    {
        $origins = Bootstrap::config('cors.allowed_origins', ['*']);
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if (in_array('*', $origins, true)) {
            header('Access-Control-Allow-Origin: *');
        } elseif ($origin && in_array($origin, $origins, true)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
        }
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
    }

    public static function securityHeaders(): void
    {
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: no-referrer');
    }

    public static function json($data, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json');
        echo json_encode($data, JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function ok($data = null, int $status = 200): void
    {
        self::json(['ok' => true, 'data' => $data], $status);
    }

    public static function created($data = null): void
    {
        self::ok($data, 201);
    }

    public static function error(string $code, string $message, int $status = 400, array $extra = []): void
    {
        self::json(['ok' => false, 'error' => array_merge(
            ['code' => $code, 'message' => $message], $extra
        )], $status);
    }
}
