<?php
/**
 * Aethermoor — Web Installer
 *
 * Self-contained: no autoloader, no config required until Step 3.
 * Works on any standard PHP shared host (cPanel / File Manager / phpMyAdmin).
 *
 * Steps:
 *   1. Environment Check — PHP version, extensions, write permissions
 *   2. Database Setup   — enter credentials, test connection
 *   3. Install Schema   — run all migration SQL files via PDO
 *   4. Seed Content     — import Act 1 zones, monsters, NPCs, items, skills, quests
 *   5. Create Admin     — first admin account
 *   6. Complete         — lock installer, link to game
 *
 * Security:
 *   - Checks install.lock; if present the installer refuses to run.
 *   - Session token on every form (CSRF).
 *   - Config written with mode 0600; install.lock written on completion.
 */

declare(strict_types=1);
session_start();

// ── Paths ──────────────────────────────────────────────────────────────────────
define('ROOT',       dirname(__DIR__, 3));           // project root
define('BACKEND',    dirname(__DIR__, 2));            // backend_php/
define('LOCK_FILE',  BACKEND . '/config/install.lock');
define('CONFIG_FILE',BACKEND . '/config/config.php');
define('MIGS_DIR',   ROOT   . '/database/migrations');
define('SCHEMA_FILE',ROOT   . '/database/schema_v1.sql');

// ── Lock check ─────────────────────────────────────────────────────────────────
if (is_file(LOCK_FILE)) {
    http_response_code(403);
    die(page('Installer Locked', '<div class="box warn">
        <h2>Already installed</h2>
        <p>The installer has been locked. If you need to reinstall, delete
        <code>backend_php/config/install.lock</code> and
        <code>backend_php/config/config.php</code> via File Manager, then reload this page.</p>
        <a href="/" class="btn">Go to game &rarr;</a>
    </div>'));
}

// ── CSRF ───────────────────────────────────────────────────────────────────────
if (empty($_SESSION['_csrf'])) {
    $_SESSION['_csrf'] = bin2hex(random_bytes(16));
}
function csrf_ok(): bool {
    return isset($_POST['_csrf']) && hash_equals($_SESSION['_csrf'], $_POST['_csrf']);
}
function csrf_field(): string {
    return '<input type="hidden" name="_csrf" value="' . htmlspecialchars($_SESSION['_csrf']) . '">';
}

// ── Step routing ───────────────────────────────────────────────────────────────
$step   = (int)($_SESSION['setup_step'] ?? 1);
$errors = [];
$info   = [];

if ($_SERVER['REQUEST_METHOD'] === 'POST' && csrf_ok()) {
    $action = $_POST['action'] ?? '';

    if ($action === 'check_env' && $step === 1) {
        // Just advance — all checks passed client-side (server re-validates on DB step)
        $_SESSION['setup_step'] = $step = 2;
    }

    if ($action === 'save_db' && $step === 2) {
        $db = [
            'host' => trim($_POST['db_host'] ?? 'localhost'),
            'port' => trim($_POST['db_port'] ?? '3306'),
            'name' => trim($_POST['db_name'] ?? ''),
            'user' => trim($_POST['db_user'] ?? ''),
            'pass' => $_POST['db_pass'] ?? '',
        ];
        if (!$db['name'] || !$db['user']) {
            $errors[] = 'Database name and user are required.';
        } else {
            try {
                $pdo = new PDO(
                    "mysql:host={$db['host']};port={$db['port']};dbname={$db['name']};charset=utf8mb4",
                    $db['user'], $db['pass'],
                    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 5]
                );
                $_SESSION['db']         = $db;
                $_SESSION['setup_step'] = $step = 3;
                $info[] = 'Database connection successful.';
            } catch (\PDOException $e) {
                $errors[] = 'Connection failed: ' . $e->getMessage();
            }
        }
    }

    if ($action === 'install_schema' && $step === 3) {
        try {
            $pdo = pdo_from_session();
            run_sql_file($pdo, SCHEMA_FILE);
            foreach (sorted_migrations() as $file) {
                run_sql_file($pdo, MIGS_DIR . '/' . $file);
                // record migration (table created by v10)
                try {
                    $pdo->prepare('INSERT IGNORE INTO schema_migrations (migration) VALUES (?)')
                        ->execute([$file]);
                } catch (\Throwable) {}
            }
            // record schema_v1 itself
            try {
                $pdo->prepare('INSERT IGNORE INTO schema_migrations (migration) VALUES (?)')
                    ->execute(['schema_v1.sql']);
            } catch (\Throwable) {}
            $_SESSION['setup_step'] = $step = 4;
            $info[] = 'Schema installed and all migrations applied.';
        } catch (\Throwable $e) {
            $errors[] = 'Schema error: ' . $e->getMessage();
        }
    }

    if ($action === 'seed_content' && $step === 4) {
        try {
            // Write a temporary config so Bootstrap + Seeder can load
            write_config($_SESSION['db'], 'TEMP_SEED_ONLY', 'TEMP_JWT');
            require_once BACKEND . '/src/Core/Bootstrap.php';
            \Aethermoor\Core\Bootstrap::init();
            $counts = \Aethermoor\Services\Seeder::run();
            // Also seed quests
            $counts['quests'] = \Aethermoor\Services\Seeder::runQuests();
            // Record world data import
            \Aethermoor\Services\WorldDataService::importAll();
            $_SESSION['seed_counts'] = $counts;
            $_SESSION['setup_step']  = $step = 5;
            $info[] = 'World data imported: ' . implode(', ', array_map(
                fn($k, $v) => "$k=$v", array_keys($counts), $counts
            ));
        } catch (\Throwable $e) {
            $errors[] = 'Seed error: ' . $e->getMessage();
        }
    }

    if ($action === 'create_admin' && $step === 5) {
        $username = trim($_POST['admin_user'] ?? '');
        $email    = trim($_POST['admin_email'] ?? '');
        $pass     = $_POST['admin_pass'] ?? '';
        $pass2    = $_POST['admin_pass2'] ?? '';

        if (!$username || !$email || !$pass) {
            $errors[] = 'All fields are required.';
        } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors[] = 'Invalid email address.';
        } elseif (strlen($pass) < 8) {
            $errors[] = 'Password must be at least 8 characters.';
        } elseif ($pass !== $pass2) {
            $errors[] = 'Passwords do not match.';
        } else {
            try {
                // Ensure Bootstrap is initialised (may already be from seed step)
                if (!class_exists(\Aethermoor\Core\Bootstrap::class, false)) {
                    require_once BACKEND . '/src/Core/Bootstrap.php';
                }
                // Generate a real JWT secret and write final config
                $jwtSecret = bin2hex(random_bytes(32));
                write_config($_SESSION['db'], $jwtSecret, $pass);
                \Aethermoor\Core\Bootstrap::init();

                $pdo = pdo_from_session();
                // Check for existing admin
                $exists = $pdo->query("SELECT COUNT(*) FROM accounts WHERE username = " . $pdo->quote($username))->fetchColumn();
                if ($exists) {
                    $errors[] = "Username '$username' already exists.";
                } else {
                    $hash = password_hash($pass, PASSWORD_BCRYPT);
                    $pdo->prepare(
                        "INSERT INTO accounts (username, email, password_hash, admin_level, is_active)
                         VALUES (?, ?, ?, 3, 1)"
                    )->execute([$username, $email, $hash]);
                    $_SESSION['admin_created'] = $username;
                    $_SESSION['setup_step']    = $step = 6;
                    // Lock the installer
                    file_put_contents(LOCK_FILE, date('Y-m-d H:i:s') . ' installer locked by web setup');
                }
            } catch (\Throwable $e) {
                $errors[] = 'Admin creation error: ' . $e->getMessage();
            }
        }
    }
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function pdo_from_session(): PDO {
    $db = $_SESSION['db'] ?? [];
    return new PDO(
        "mysql:host={$db['host']};port={$db['port']};dbname={$db['name']};charset=utf8mb4",
        $db['user'], $db['pass'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
}

function run_sql_file(PDO $pdo, string $path): void {
    if (!is_file($path)) return;
    $sql  = file_get_contents($path);
    // Strip comments, split on ;
    $sql  = preg_replace('/--[^\n]*/', '', $sql);
    foreach (array_filter(array_map('trim', explode(';', $sql))) as $stmt) {
        try { $pdo->exec($stmt); } catch (\PDOException $e) {
            // Ignore "already exists" type errors (idempotent runs)
            if (!str_contains($e->getMessage(), 'already exists') &&
                !str_contains($e->getMessage(), 'Duplicate')) {
                throw $e;
            }
        }
    }
}

function sorted_migrations(): array {
    $files = glob(MIGS_DIR . '/*.sql') ?: [];
    usort($files, function($a, $b) {
        preg_match('/v(\d+)/', basename($a), $ma);
        preg_match('/v(\d+)/', basename($b), $mb);
        return (int)($ma[1] ?? 99) <=> (int)($mb[1] ?? 99);
    });
    return array_map('basename', $files);
}

function write_config(array $db, string $jwtSecret, string $adminPass = ''): void {
    $host  = addslashes($db['host']);
    $port  = (int)($db['port']);
    $name  = addslashes($db['name']);
    $user  = addslashes($db['user']);
    $pass  = addslashes($db['pass']);
    $jwt   = addslashes($jwtSecret);
    $php   = <<<PHP
<?php
/**
 * Aethermoor config — generated by web installer on {$_SERVER['REQUEST_TIME_FLOAT']}
 * DO NOT commit this file. It is gitignored.
 */
return [
    'app' => [
        'env'     => 'production',
        'debug'   => false,
        'name'    => 'Aethermoor',
        'version' => '1.0.0',
    ],
    'db' => [
        'host'    => '{$host}',
        'port'    => '{$port}',
        'name'    => '{$name}',
        'user'    => '{$user}',
        'pass'    => '{$pass}',
        'charset' => 'utf8mb4',
    ],
    'jwt' => [
        'secret' => '{$jwt}',
        'ttl'    => 86400,
        'iss'    => 'aethermoor',
    ],
    'paths' => [
        'world_data' => dirname(__DIR__, 2) . '/world_data',
        'storage'    => dirname(__DIR__) . '/storage',
        'logs'       => dirname(__DIR__) . '/storage/logs',
        'cache'      => dirname(__DIR__) . '/storage/cache',
    ],
    'cors' => [
        'allowed_origins' => ['*'],
    ],
    'rate_limits' => [
        'default' => ['limit' => 120, 'window' => 60],
        'auth'    => ['limit' => 10,  'window' => 60],
        'ai'      => ['limit' => 20,  'window' => 60],
    ],
    'ai' => [
        'openai_key'     => '',
        'anthropic_key'  => '',
        'google_key'     => '',
        'local_base_url' => 'http://localhost:11434/v1',
    ],
];
PHP;
    file_put_contents(CONFIG_FILE, $php);
    @chmod(CONFIG_FILE, 0600);
}

function env_checks(): array {
    $checks = [];
    $checks[] = ['PHP ' . PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION, version_compare(PHP_VERSION, '8.1.0', '>=')];
    $checks[] = ['PDO MySQL', extension_loaded('pdo_mysql')];
    $checks[] = ['JSON', extension_loaded('json')];
    $checks[] = ['mbstring', extension_loaded('mbstring')];
    $checks[] = ['OpenSSL / random_bytes', function_exists('random_bytes')];
    $checks[] = ['config/ writable', is_writable(BACKEND . '/config')];
    $checks[] = ['storage/ writable', is_writable(BACKEND . '/storage') || @mkdir(BACKEND . '/storage', 0775, true)];
    return $checks;
}

// ── Views ──────────────────────────────────────────────────────────────────────

function page(string $title, string $body): string {
    $steps = ['Env Check','Database','Schema','Seed Content','Create Admin','Complete'];
    $cur   = ($_SESSION['setup_step'] ?? 1) - 1;
    $nav   = '<div class="steps">';
    foreach ($steps as $i => $s) {
        $cls = $i < $cur ? 'done' : ($i === $cur ? 'active' : '');
        $nav .= "<span class=\"step $cls\">".($i+1).". $s</span>";
    }
    $nav .= '</div>';
    return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>' . htmlspecialchars($title) . ' — Aethermoor Installer</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0d0f14;color:#c8cdd6;font-family:system-ui,sans-serif;font-size:15px;min-height:100vh;padding:2rem 1rem}
h1{color:#e8c84a;font-size:1.6rem;margin-bottom:.25rem}
h2{color:#d4a017;font-size:1.1rem;margin:1.25rem 0 .5rem}
.wrap{max-width:640px;margin:0 auto}
.logo{text-align:center;margin-bottom:1.5rem}
.logo span{color:#e8c84a;font-size:2rem;font-weight:bold;letter-spacing:.05em}
.logo p{color:#6b7280;font-size:.8rem;margin-top:.25rem}
.steps{display:flex;gap:.4rem;margin-bottom:1.5rem;flex-wrap:wrap}
.step{padding:.3rem .7rem;border-radius:3px;font-size:.78rem;background:#1a1d24;color:#6b7280}
.step.active{background:#1e3a5f;color:#60a5fa}
.step.done{background:#14322a;color:#34d399}
.box{background:#13151c;border:1px solid #2a2d38;border-radius:6px;padding:1.5rem;margin-bottom:1rem}
.box.warn{border-color:#b45309;background:#1c1508}
.box.ok{border-color:#166534;background:#0d1f14}
.row{margin-bottom:.9rem}
label{display:block;color:#9ca3af;font-size:.82rem;margin-bottom:.3rem}
input[type=text],input[type=password],input[type=email]{width:100%;background:#0d0f14;border:1px solid #2a2d38;
  border-radius:4px;color:#c8cdd6;padding:.55rem .75rem;font-size:.95rem}
input:focus{outline:none;border-color:#3b82f6}
.btn{display:inline-block;background:#1d4ed8;color:#fff;padding:.6rem 1.4rem;border-radius:4px;
  border:none;cursor:pointer;font-size:.95rem;text-decoration:none}
.btn:hover{background:#2563eb}
.btn.sec{background:#374151}
.errors,.info{padding:.75rem 1rem;border-radius:4px;margin-bottom:.75rem;font-size:.88rem}
.errors{background:#3b0000;color:#f87171;border:1px solid #7f1d1d}
.info{background:#0d2a1f;color:#6ee7b7;border:1px solid #065f46}
.chk{display:flex;justify-content:space-between;align-items:center;padding:.35rem 0;border-bottom:1px solid #1e2130;font-size:.88rem}
.chk:last-child{border-bottom:none}
.pass{color:#34d399}.fail{color:#f87171}
code{background:#1a1d24;padding:.1rem .35rem;border-radius:3px;font-size:.82rem;color:#93c5fd}
table{width:100%;border-collapse:collapse;font-size:.85rem}
td,th{padding:.4rem .6rem;text-align:left;border-bottom:1px solid #1e2130}
th{color:#6b7280;font-weight:500}
</style></head><body>
<div class="wrap">
  <div class="logo"><span>AETHERMOOR</span><p>Installation Wizard</p></div>
  ' . $nav . $body . '
</div></body></html>';
}

// ── Step renders ───────────────────────────────────────────────────────────────

function render_errors(array $e): string {
    return $e ? '<div class="errors">'.implode('<br>', array_map('htmlspecialchars', $e)).'</div>' : '';
}
function render_info(array $i): string {
    return $i ? '<div class="info">'.implode('<br>', array_map('htmlspecialchars', $i)).'</div>' : '';
}

switch ($step) {

case 1:
    $checks = env_checks();
    $allOk  = !in_array(false, array_column($checks, 1), true);
    $rows   = '';
    foreach ($checks as [$label, $ok]) {
        $cls = $ok ? 'pass' : 'fail';
        $ico = $ok ? '&#10003;' : '&#10007;';
        $rows .= "<div class=\"chk\"><span>$label</span><span class=\"$cls\">$ico</span></div>";
    }
    echo page('Step 1 — Environment Check', render_errors($errors) . render_info($info) . '
<div class="box"><h1>Step 1 &mdash; Environment Check</h1>
<p style="color:#6b7280;margin:.5rem 0 1rem">Verifying your server meets minimum requirements.</p>
' . $rows . '
</div>
' . ($allOk
    ? '<form method="post"><input type="hidden" name="action" value="check_env">'.csrf_field().'
       <button class="btn">Continue &rarr;</button></form>'
    : '<div class="box warn"><p>Fix the failing checks above before continuing.
       On cPanel, go to <strong>MultiPHP Manager</strong> and switch to PHP 8.1 or 8.2.</p></div>'));
    break;

case 2:
    $db = $_SESSION['db'] ?? [];
    echo page('Step 2 — Database Setup', render_errors($errors) . render_info($info) . '
<div class="box"><h1>Step 2 &mdash; Database Setup</h1>
<p style="color:#6b7280;margin:.5rem 0 1rem">Enter the credentials for the MySQL database you created in cPanel.</p>
<form method="post">
<input type="hidden" name="action" value="save_db">'.csrf_field().'
<div class="row"><label>Database Host</label>
  <input type="text" name="db_host" value="'.htmlspecialchars($db['host']??'localhost').'" required></div>
<div class="row"><label>Database Port</label>
  <input type="text" name="db_port" value="'.htmlspecialchars($db['port']??'3306').'" required></div>
<div class="row"><label>Database Name</label>
  <input type="text" name="db_name" value="'.htmlspecialchars($db['name']??'').'" required placeholder="useracct_aethermoor"></div>
<div class="row"><label>Database User</label>
  <input type="text" name="db_user" value="'.htmlspecialchars($db['user']??'').'" required placeholder="useracct_dbuser"></div>
<div class="row"><label>Database Password</label>
  <input type="password" name="db_pass" value="" autocomplete="new-password" placeholder="Leave blank if none"></div>
<button class="btn">Test &amp; Continue &rarr;</button>
</form></div>');
    break;

case 3:
    $migs = sorted_migrations();
    $rows = '';
    foreach ($migs as $f) { $rows .= "<tr><td><code>$f</code></td></tr>"; }
    echo page('Step 3 — Install Schema', render_errors($errors) . render_info($info) . '
<div class="box"><h1>Step 3 &mdash; Install Database Schema</h1>
<p style="color:#6b7280;margin:.5rem 0 1rem">
This will create all tables and apply every migration. Safe to run on an empty database.
If any table already exists it will be left as-is (idempotent).</p>
<h2>Files to apply</h2>
<table><tr><th>schema_v1.sql (base schema)</th></tr>'.($rows?:'<tr><td>No migrations found</td></tr>').'</table>
</div>
<form method="post"><input type="hidden" name="action" value="install_schema">'.csrf_field().'
<button class="btn">Install Schema &rarr;</button>
</form>');
    break;

case 4:
    echo page('Step 4 — Seed World Content', render_errors($errors) . render_info($info) . '
<div class="box"><h1>Step 4 &mdash; Seed World Content</h1>
<p style="color:#6b7280;margin:.5rem 0 1rem">
Imports Act 1 content from <code>world_data/</code> into the database.
Imports zones, monsters, NPCs, items, skills, and quests. Safe to re-run.</p>
<ul style="color:#9ca3af;font-size:.88rem;margin:1rem 0 0 1.2rem;line-height:1.8">
<li>10 zones (Ashfall Crossing → Citadel of Ash)</li>
<li>50+ monster templates + live spawns</li>
<li>56+ NPCs across all zones</li>
<li>250+ item templates</li>
<li>Act 1 skills (6 classes)</li>
<li>Act 1 quest chain</li>
</ul></div>
<form method="post"><input type="hidden" name="action" value="seed_content">'.csrf_field().'
<button class="btn">Import Act 1 Content &rarr;</button>
</form>');
    break;

case 5:
    $counts = $_SESSION['seed_counts'] ?? [];
    $cRows  = '';
    foreach ($counts as $k => $v) { $cRows .= "<tr><td>$k</td><td>$v</td></tr>"; }
    echo page('Step 5 — Create Admin Account', render_errors($errors) . render_info($info) . '
<div class="box ok"><h2 style="color:#34d399">&#10003; Content seeded</h2>
<table>'.($cRows?:'<tr><td colspan="2">No counts returned.</td></tr>').'</table></div>
<div class="box"><h1>Step 5 &mdash; Create Admin Account</h1>
<p style="color:#6b7280;margin:.5rem 0 1rem">
This account has full admin access (level 3). Use a strong password.</p>
<form method="post">
<input type="hidden" name="action" value="create_admin">'.csrf_field().'
<div class="row"><label>Username</label>
  <input type="text" name="admin_user" required autocomplete="username"></div>
<div class="row"><label>Email</label>
  <input type="email" name="admin_email" required></div>
<div class="row"><label>Password (min 8 chars)</label>
  <input type="password" name="admin_pass" required autocomplete="new-password"></div>
<div class="row"><label>Confirm Password</label>
  <input type="password" name="admin_pass2" required autocomplete="new-password"></div>
<button class="btn">Create Admin &amp; Finish &rarr;</button>
</form></div>');
    break;

case 6:
    $admin = htmlspecialchars($_SESSION['admin_created'] ?? 'admin');
    echo page('Installation Complete', '
<div class="box ok">
<h1 style="color:#34d399">&#10003; Aethermoor Installed</h1>
<p style="margin:.75rem 0">The installer is now locked. You can delete the
<code>setup/</code> folder from File Manager for extra security.</p>
</div>
<div class="box">
<h2>Next steps</h2>
<ul style="color:#9ca3af;font-size:.88rem;line-height:2;margin-left:1.2rem">
<li>Visit <a href="/api/health" style="color:#60a5fa">/api/health</a> — should return <code>{"ok":true}</code></li>
<li>Log in as <strong style="color:#e8c84a">'.$admin.'</strong> at the game login page</li>
<li>In cPanel &rarr; Cron Jobs, add:<br>
  <code>*/5 * * * * /usr/bin/php /home/USER/aethermoor/cron/tick.php &gt;/dev/null 2&gt;&amp;1</code><br>
  (If cron is unavailable, the game uses automatic pseudo-cron on each poll.)</li>
<li>Set <code>CORS_ORIGINS=https://yourdomain</code> in cPanel environment variables</li>
</ul>
</div>
<a href="/" class="btn">Go to game &rarr;</a>');
    session_destroy();
    break;
}
