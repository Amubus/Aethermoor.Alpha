<?php
namespace Aethermoor\Core;

/** Encapsulates the incoming HTTP request (method, path, JSON body, auth header). */
final class Request
{
    public string $method;
    public string $path;
    public array $query;
    public array $body;
    public array $params = [];   // route params (e.g. {id})

    public function __construct()
    {
        $this->method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        // Strip a leading /api prefix-agnostic base if the app lives in a subdir.
        $this->path = '/' . trim($uri, '/');
        $this->query = $_GET ?? [];

        $raw = file_get_contents('php://input') ?: '';
        $decoded = json_decode($raw, true);
        $this->body = is_array($decoded) ? $decoded : ($_POST ?? []);
    }

    public function input(string $key, $default = null)
    {
        return $this->body[$key] ?? $this->query[$key] ?? $default;
    }

    /** Return the full merged body + query array (body takes precedence). */
    public function all(): array
    {
        return array_merge($this->query, $this->body);
    }

    public function bearerToken(): ?string
    {
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $auth = $headers['Authorization'] ?? $headers['authorization']
              ?? ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if (stripos($auth, 'Bearer ') === 0) {
            return trim(substr($auth, 7));
        }
        return null;
    }

    public function ip(): string
    {
        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }

    public function userAgent(): string
    {
        return substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255);
    }
}
