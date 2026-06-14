<?php
/**
 * Aethermoor — configuration TEMPLATE.
 *
 * The installer copies this to `config.php` (gitignored) and fills real values,
 * or you may set the environment variables below. NEVER commit real secrets.
 *
 * All values fall back to environment variables so the same file works on a host
 * that injects env (cPanel) or via a generated config.php.
 */
return [
    'app' => [
        'env'   => getenv('APP_ENV') ?: 'production',
        'debug' => (getenv('APP_DEBUG') === 'true'),
        'name'  => 'Aethermoor',
        'version' => '1.0.0-foundation',
    ],
    'db' => [
        'host'    => getenv('DB_HOST') ?: 'localhost',
        'port'    => getenv('DB_PORT') ?: '3306',
        'name'    => getenv('DB_NAME') ?: 'aethermoor',
        'user'    => getenv('DB_USER') ?: 'root',
        'pass'    => getenv('DB_PASS') ?: '',
        'charset' => 'utf8mb4',
    ],
    'jwt' => [
        'secret' => getenv('JWT_SECRET') ?: '',   // set by installer (hex, 32+ bytes)
        'ttl'    => 86400,                          // 24h
        'iss'    => 'aethermoor',
    ],
    'paths' => [
        'world_data' => dirname(__DIR__, 2) . '/world_data',
        'storage'    => dirname(__DIR__) . '/storage',
        'logs'       => dirname(__DIR__) . '/storage/logs',
        'cache'      => dirname(__DIR__) . '/storage/cache',
    ],
    'cors' => [
        // Tighten to your game origin(s) in production. '*' is dev-only.
        'allowed_origins' => array_filter(explode(',', getenv('CORS_ORIGINS') ?: '*')),
    ],
    'rate_limits' => [
        'default' => ['limit' => 120, 'window' => 60],
        'auth'    => ['limit' => 10,  'window' => 60],
        'ai'      => ['limit' => 20,  'window' => 60],   // AI generation (heavier requests)
    ],

    // ── AI Provider Keys ──────────────────────────────────────────────────────
    // Set these in config.php (gitignored) or via environment variables.
    // All providers default to disabled until a key is provided and the provider
    // is enabled via PUT /api/admin/ai/providers/{key}/enabled.
    'ai' => [
        'openai_key'     => getenv('OPENAI_API_KEY')     ?: '',
        'anthropic_key'  => getenv('ANTHROPIC_API_KEY')  ?: '',
        'google_key'     => getenv('GOOGLE_API_KEY')     ?: '',
        'local_base_url' => getenv('LOCAL_AI_URL')       ?: 'http://localhost:11434/v1',
    ],
];
