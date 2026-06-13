<?php
namespace Aethermoor\Core;

/**
 * Tiny path router. Routes are [method, pattern, handler, options].
 * Pattern supports {param} segments. Handler is [ControllerClass, 'method'].
 * Options may include 'auth' => true and 'admin' => <minLevel>.
 */
final class Router
{
    /** @var array<int, array> */
    private array $routes = [];

    public function add(string $method, string $pattern, array $handler, array $opts = []): void
    {
        $this->routes[] = [strtoupper($method), $pattern, $handler, $opts];
    }

    public function get(string $p, array $h, array $o = []): void    { $this->add('GET', $p, $h, $o); }
    public function post(string $p, array $h, array $o = []): void   { $this->add('POST', $p, $h, $o); }
    public function put(string $p, array $h, array $o = []): void    { $this->add('PUT', $p, $h, $o); }
    public function delete(string $p, array $h, array $o = []): void { $this->add('DELETE', $p, $h, $o); }

    private function matchPath(string $pattern, string $path, array &$params): bool
    {
        $pSegs = explode('/', trim($pattern, '/'));
        $uSegs = explode('/', trim($path, '/'));
        if (count($pSegs) !== count($uSegs)) {
            return false;
        }
        foreach ($pSegs as $i => $seg) {
            if (strlen($seg) > 1 && $seg[0] === '{' && substr($seg, -1) === '}') {
                $params[trim($seg, '{}')] = $uSegs[$i];
            } elseif ($seg !== $uSegs[$i]) {
                return false;
            }
        }
        return true;
    }

    public function dispatch(Request $req): void
    {
        $allowedMethods = [];
        foreach ($this->routes as [$method, $pattern, $handler, $opts]) {
            $params = [];
            if ($this->matchPath($pattern, $req->path, $params)) {
                if ($method !== $req->method) {
                    $allowedMethods[] = $method;
                    continue;
                }
                $req->params = $params;

                // Rate limiting
                $profile = $opts['rate'] ?? 'default';
                RateLimiter::check($req->ip(), $pattern, $profile);

                // Auth + authorization middleware
                $authCtx = null;
                if (!empty($opts['auth']) || isset($opts['admin'])) {
                    $authCtx = \Aethermoor\Middleware\AuthMiddleware::handle($req);
                    if (isset($opts['admin'])) {
                        \Aethermoor\Middleware\AdminMiddleware::handle($authCtx, (int)$opts['admin']);
                    }
                }

                [$class, $action] = $handler;
                $controller = new $class();
                $controller->$action($req, $authCtx);
                return;
            }
        }

        if ($allowedMethods) {
            header('Allow: ' . implode(', ', array_unique($allowedMethods)));
            Response::error('method_not_allowed', 'Method not allowed', 405);
        }
        Response::error('not_found', 'Route not found', 404);
    }
}
