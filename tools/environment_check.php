<?php
/**
 * Aethermoor — environment check (Phase 1.5 Task 1).
 * Verifies a host can run the game. Works from CLI or web.
 *   php tools/environment_check.php
 * Exit 0 = all required checks pass.
 */

declare(strict_types=1);

$cli = (PHP_SAPI === 'cli');
if (!$cli) { header('Content-Type: text/plain'); }

$pass = 0; $fail = 0; $warn = 0;
function row(string $status, string $name, string $detail = ''): void {
    global $pass, $fail, $warn;
    if ($status === 'PASS') $pass++; elseif ($status === 'FAIL') $fail++; else $warn++;
    printf("  [%-4s] %-32s %s\n", $status, $name, $detail);
}

echo "=== Aethermoor Environment Check ===\n";
echo "Generated: " . gmdate('c') . "\n\n";

echo "PHP\n";
row(version_compare(PHP_VERSION, '8.1.0', '>=') ? 'PASS' : 'FAIL', 'PHP >= 8.1', 'found ' . PHP_VERSION);

echo "\nRequired extensions\n";
foreach (['pdo', 'pdo_mysql', 'json', 'mbstring', 'openssl'] as $ext) {
    row(extension_loaded($ext) ? 'PASS' : 'FAIL', "ext: $ext", extension_loaded($ext) ? 'loaded' : 'MISSING');
}
echo "\nRecommended extensions\n";
foreach (['fileinfo', 'gd', 'curl'] as $ext) {
    row(extension_loaded($ext) ? 'PASS' : 'WARN', "ext: $ext", extension_loaded($ext) ? 'loaded' : 'not loaded (optional)');
}

echo "\nJWT / crypto requirements\n";
row(function_exists('hash_hmac') ? 'PASS' : 'FAIL', 'hash_hmac (JWT signing)');
row(function_exists('random_bytes') ? 'PASS' : 'FAIL', 'random_bytes (CSPRNG)');
row(function_exists('password_hash') ? 'PASS' : 'FAIL', 'password_hash (bcrypt)');

echo "\nFilesystem write access\n";
$root = dirname(__DIR__);
foreach ([
    'backend_php/config' => 'config (install writes config.php)',
    'backend_php/storage/logs' => 'logs',
    'backend_php/storage/cache' => 'cache',
] as $rel => $label) {
    $dir = $root . '/' . $rel;
    if (!is_dir($dir)) { @mkdir($dir, 0775, true); }
    $writable = is_dir($dir) && is_writable($dir);
    row($writable ? 'PASS' : 'FAIL', "writable: $rel", $label);
}

echo "\nContent presence\n";
$wd = $root . '/world_data';
row(is_dir($wd) ? 'PASS' : 'FAIL', 'world_data/ present', $wd);
foreach (['templates/items.json', 'templates/monsters.json', 'zones/zone_definitions.json'] as $f) {
    row(is_file("$wd/$f") ? 'PASS' : 'FAIL', "content: $f");
}

echo "\nDatabase connectivity (if config.php present)\n";
$cfgFile = $root . '/backend_php/config/config.php';
if (is_file($cfgFile)) {
    $cfg = require $cfgFile;
    try {
        $db = $cfg['db'];
        $dsn = "mysql:host={$db['host']};port={$db['port']};dbname={$db['name']};charset={$db['charset']}";
        $pdo = new PDO($dsn, $db['user'], $db['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $v = $pdo->query('SELECT VERSION()')->fetchColumn();
        row('PASS', 'DB connect', $v);
        $sv = $pdo->query('SELECT MAX(version) FROM schema_version')->fetchColumn();
        row($sv ? 'PASS' : 'WARN', 'schema installed', $sv ? "schema v$sv" : 'no schema_version row');
    } catch (Throwable $e) {
        row('FAIL', 'DB connect', $e->getMessage());
    }
} else {
    row('WARN', 'config.php', 'not present (run the installer)');
}

echo "\nPHP limits (informational)\n";
row('INFO', 'memory_limit', (string)ini_get('memory_limit'));
row('INFO', 'max_execution_time', (string)ini_get('max_execution_time'));
row('INFO', 'upload_max_filesize', (string)ini_get('upload_max_filesize'));

echo "\n" . str_repeat('=', 44) . "\n";
echo "RESULT: $pass passed, $warn warnings, $fail failed\n";
echo $fail === 0 ? "ENVIRONMENT OK\n" : "ENVIRONMENT NOT READY — resolve FAIL items above\n";
exit($fail === 0 ? 0 : 1);
