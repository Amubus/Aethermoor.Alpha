<?php
namespace Aethermoor\Core;

/**
 * Bootstrap: PSR-4 autoloader, config loading, error handling.
 * Included once by the front controller (public/index.php) and by the installer.
 */
final class Bootstrap
{
    public static array $config = [];

    public static function init(): void
    {
        // ---- Autoloader: Aethermoor\Foo\Bar -> src/Foo/Bar.php ----
        spl_autoload_register(static function (string $class): void {
            $prefix = 'Aethermoor\\';
            if (strncmp($class, $prefix, strlen($prefix)) !== 0) {
                return;
            }
            $rel = str_replace('\\', '/', substr($class, strlen($prefix)));
            $file = dirname(__DIR__) . '/' . $rel . '.php';
            if (is_file($file)) {
                require $file;
            }
        });

        // ---- Config: prefer gitignored config.php, fall back to template ----
        $cfgDir = dirname(__DIR__, 2) . '/config';
        $cfgFile = is_file($cfgDir . '/config.php') ? $cfgDir . '/config.php'
                                                     : $cfgDir . '/config.example.php';
        self::$config = require $cfgFile;

        // ---- Storage dirs ----
        foreach (['logs', 'cache'] as $k) {
            $dir = self::$config['paths'][$k] ?? null;
            if ($dir && !is_dir($dir)) {
                @mkdir($dir, 0775, true);
            }
        }

        // ---- Error handling -> JSON, logged ----
        $debug = (bool)(self::$config['app']['debug'] ?? false);
        error_reporting(E_ALL);
        ini_set('display_errors', $debug ? '1' : '0');

        set_exception_handler(static function (\Throwable $e): void {
            Logger::error('Unhandled: ' . $e->getMessage(), [
                'file' => $e->getFile(), 'line' => $e->getLine(),
            ]);
            $debug = (bool)(self::$config['app']['debug'] ?? false);
            Response::error(
                'server_error',
                $debug ? $e->getMessage() : 'Internal server error',
                500
            );
        });
    }

    public static function config(string $path, $default = null)
    {
        $node = self::$config;
        foreach (explode('.', $path) as $key) {
            if (!is_array($node) || !array_key_exists($key, $node)) {
                return $default;
            }
            $node = $node[$key];
        }
        return $node;
    }
}
