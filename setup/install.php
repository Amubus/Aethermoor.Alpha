<?php
/**
 * Aethermoor — Secure Installer (Phase 1 Task 3).
 *
 * Replaces the quarantined unauthenticated legacy installer. It:
 *   1. Refuses to run if already installed (config/install.lock present).
 *   2. Requires an install token (proof of filesystem access) — create
 *      backend_php/config/INSTALL_TOKEN with a random string first.
 *   3. Validates the environment (PHP version + required extensions).
 *   4. Connects to MySQL with operator-supplied credentials.
 *   5. Applies database/schema_v1.sql.
 *   6. Seeds content from world_data/ (Seeder).
 *   7. Creates the first admin (admin_level=3, bcrypt).
 *   8. Writes backend_php/config/config.php (gitignored) with a generated
 *      JWT secret, then writes install.lock and self-disables.
 *
 * Usage (CLI, recommended):
 *   php setup/install.php --token=XXX \
 *     --db-host=localhost --db-port=3306 --db-name=DB --db-user=USER --db-pass=PASS \
 *     --admin-user=admin --admin-email=a@b.c --admin-pass=Secret123
 *
 * Web: POST the same fields (plus token) to /setup/install.php. After success,
 * DELETE the setup/ directory.
 */

declare(strict_types=1);

header('Content-Type: text/plain');

$ROOT     = dirname(__DIR__);
$CFG_DIR  = $ROOT . '/backend_php/config';
$LOCK     = $CFG_DIR . '/install.lock';
$TOKEN_F  = $CFG_DIR . '/INSTALL_TOKEN';
$SCHEMA   = $ROOT . '/database/schema_v1.sql';

function out(string $m): void { echo $m . "\n"; }
function fail(string $m, int $code = 400): never { http_response_code($code); out('ERROR: ' . $m); exit; }

// --- 0. Already installed? ---
if (is_file($LOCK)) {
    fail('Already installed (install.lock present). Remove the setup/ directory.', 409);
}

// --- 1. Gather input (CLI args or POST) ---
$in = [];
if (PHP_SAPI === 'cli') {
    foreach ($argv ?? [] as $arg) {
        if (preg_match('/^--([a-z\-]+)=(.*)$/', $arg, $mm)) {
            $in[str_replace('-', '_', $mm[1])] = $mm[2];
        }
    }
} else {
    $in = $_POST;
}
$get = static fn(string $k, $d = '') => trim((string)($in[$k] ?? $d));

// --- 2. Install token guard (proof of filesystem access) ---
if (!is_file($TOKEN_F)) {
    fail("Create $TOKEN_F containing a random secret, then re-run with --token=<that secret>.", 403);
}
$expected = trim((string)file_get_contents($TOKEN_F));
if ($expected === '' || !hash_equals($expected, $get('token'))) {
    fail('Invalid or missing install token.', 403);
}

// --- 3. Environment validation ---
out('== Aethermoor Installer ==');
out('Checking environment...');
if (version_compare(PHP_VERSION, '8.1.0', '<')) {
    fail('PHP 8.1+ required; found ' . PHP_VERSION);
}
foreach (['pdo_mysql', 'json', 'mbstring', 'openssl'] as $ext) {
    if (!extension_loaded($ext)) {
        fail("Required PHP extension missing: $ext");
    }
}
out('  PHP ' . PHP_VERSION . ' OK; extensions OK.');

// --- 4. Validate inputs ---
foreach (['db_name', 'db_user', 'admin_user', 'admin_email', 'admin_pass'] as $req) {
    if ($get($req) === '') fail("Missing required field: $req");
}
if (!filter_var($get('admin_email'), FILTER_VALIDATE_EMAIL)) fail('admin_email is invalid');
if (strlen($get('admin_pass')) < 8) fail('admin_pass must be at least 8 characters');

$dbHost = $get('db_host', 'localhost');
$dbPort = $get('db_port', '3306');
$dbName = $get('db_name');
$dbUser = $get('db_user');
$dbPass = $get('db_pass');

// --- 5. Connect ---
out("Connecting to MySQL $dbHost:$dbPort/$dbName ...");
try {
    $pdo = new PDO(
        "mysql:host=$dbHost;port=$dbPort;dbname=$dbName;charset=utf8mb4",
        $dbUser, $dbPass,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]
    );
} catch (PDOException $e) {
    fail('DB connection failed: ' . $e->getMessage(), 502);
}
out('  Connected.');

// --- 6. Apply schema ---
out('Applying schema_v1.sql ...');
if (!is_file($SCHEMA)) fail('Schema file not found: ' . $SCHEMA);
$sql = file_get_contents($SCHEMA);
// Strip "--" line comments first, THEN split on ';' so commented statements
// (every CREATE TABLE is preceded by a comment block) are not lost.
$sql = preg_replace('/^\s*--.*$/m', '', $sql);
$statements = array_filter(array_map('trim', explode(';', $sql)), static fn($s) => $s !== '');
foreach ($statements as $stmt) {
    try {
        $pdo->exec($stmt);
    } catch (PDOException $e) {
        fail('Schema statement failed: ' . $e->getMessage() . "\n-- in: " . substr($stmt, 0, 120));
    }
}
out('  Schema applied (' . count($statements) . ' statements).');

// --- 6b. Apply incremental migrations (database/migrations/*.sql, sorted) ---
$migDir = $ROOT . '/database/migrations';
if (is_dir($migDir)) {
    $migrations = glob($migDir . '/*.sql');
    sort($migrations);
    foreach ($migrations as $mig) {
        $msql = preg_replace('/^\s*--.*$/m', '', (string)file_get_contents($mig));
        foreach (array_filter(array_map('trim', explode(';', $msql)), static fn($s) => $s !== '') as $stmt) {
            try {
                $pdo->exec($stmt);
            } catch (PDOException $e) {
                fail('Migration failed (' . basename($mig) . '): ' . $e->getMessage());
            }
        }
        out('  Migration applied: ' . basename($mig));
    }
}

// --- 7. Write config.php (so app classes can seed) ---
out('Writing config.php ...');
$jwtSecret = bin2hex(random_bytes(32));
$cfg = "<?php\n// Generated by the Aethermoor installer. DO NOT COMMIT (gitignored).\nreturn "
     . var_export([
        'app' => ['env' => 'production', 'debug' => false, 'name' => 'Aethermoor', 'version' => '1.0.0-foundation'],
        'db'  => ['host' => $dbHost, 'port' => $dbPort, 'name' => $dbName, 'user' => $dbUser, 'pass' => $dbPass, 'charset' => 'utf8mb4'],
        'jwt' => ['secret' => $jwtSecret, 'ttl' => 86400, 'iss' => 'aethermoor'],
        'paths' => [
            'world_data' => $ROOT . '/world_data',
            'storage'    => $ROOT . '/backend_php/storage',
            'logs'       => $ROOT . '/backend_php/storage/logs',
            'cache'      => $ROOT . '/backend_php/storage/cache',
        ],
        'cors' => ['allowed_origins' => ['*']],
        'rate_limits' => ['default' => ['limit' => 120, 'window' => 60], 'auth' => ['limit' => 10, 'window' => 60]],
     ], true) . ";\n";
if (file_put_contents($CFG_DIR . '/config.php', $cfg) === false) {
    fail('Could not write config.php (check permissions on ' . $CFG_DIR . ')');
}
out('  config.php written (JWT secret generated).');

// --- 8. Boot app + seed content + create admin ---
require $ROOT . '/backend_php/src/Core/Bootstrap.php';
\Aethermoor\Core\Bootstrap::init();

out('Seeding content from world_data/ ...');
$counts = \Aethermoor\Services\Seeder::run();
foreach ($counts as $table => $c) {
    out("  $table: $c rows");
}

out('Creating admin account ...');
$existing = \Aethermoor\Repositories\AccountRepository::findByUsername($get('admin_user'));
if ($existing) {
    \Aethermoor\Repositories\AccountRepository::setAdminLevel((int)$existing['id'], 3);
    out('  Existing user promoted to superadmin.');
} else {
    $aid = \Aethermoor\Repositories\AccountRepository::create(
        $get('admin_user'), strtolower($get('admin_email')),
        \Aethermoor\Core\Auth::hashPassword($get('admin_pass')),
        true, 3
    );
    \Aethermoor\Repositories\AuditRepository::log($aid, 'install.admin_created', "account:$aid");
    out('  Admin created (admin_level=3).');
}

// --- 9. Lock + self-disable ---
file_put_contents($LOCK, json_encode(['installed_at' => gmdate('c'), 'schema' => 1]));
@unlink($TOKEN_F);  // consume the one-time token
out('');
out('== INSTALL COMPLETE ==');
out('Next steps:');
out('  1. DELETE the setup/ directory (the installer is now locked but should be removed).');
out('  2. Point your web server / .htaccess so /api/* serves backend_php/public/index.php.');
out('  3. Add the cron job:  */5 * * * * php ' . $ROOT . '/cron/tick.php');
out('  4. Verify:  GET /api/health');
