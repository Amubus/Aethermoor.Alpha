<?php
namespace Aethermoor\Core;

/** Minimal append-only JSON-lines logger to storage/logs/app.log. */
final class Logger
{
    public static function log(string $level, string $message, array $context = []): void
    {
        $dir = Bootstrap::config('paths.logs');
        if (!$dir) {
            return;
        }
        $line = json_encode([
            'ts'      => gmdate('c'),
            'level'   => $level,
            'message' => $message,
            'context' => $context,
        ], JSON_UNESCAPED_SLASHES) . "\n";
        @file_put_contents(rtrim($dir, '/') . '/app.log', $line, FILE_APPEND | LOCK_EX);
    }

    public static function info(string $m, array $c = []): void  { self::log('info', $m, $c); }
    public static function warn(string $m, array $c = []): void  { self::log('warning', $m, $c); }
    public static function error(string $m, array $c = []): void { self::log('error', $m, $c); }
}
