<?php
/**
 * Aethermoor Setup - MySQL Version
 * 
 * Browser-based setup for LiteSpeed hosting with MySQL.
 * Run: https://aethermoor.tech/setup/
 */

error_reporting(E_ALL);
ini_set('display_errors', 1);

$step = $_GET['step'] ?? 'welcome';

$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_password — real value in gitignored setup/secrets.php

function check_mysql_connection() {
    global $db_host, $db_port, $db_name, $db_user, $db_password;
    try {
        $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
        $db = new PDO($dsn, $db_user, $db_password);
        $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        return $db;
    } catch (PDOException $e) {
        return null;
    }
}

?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Aethermoor Setup</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #1a1a2e; color: #eee; min-height: 100vh; }
        .container { max-width: 900px; margin: 0 auto; padding: 40px 20px; }
        h1 { color: #ffd700; text-align: center; margin-bottom: 10px; }
        h2 { color: #e94560; margin: 30px 0 15px; border-bottom: 1px solid #333; padding-bottom: 10px; }
        .subtitle { text-align: center; color: #888; margin-bottom: 40px; }
        .card { background: #16213e; border-radius: 10px; padding: 30px; margin-bottom: 20px; box-shadow: 0 4px 20px rgba(0,0,0,0.3); }
        .success { color: #2ecc71; }
        .error { color: #e74c3c; }
        .warning { color: #f39c12; }
        .info { color: #3498db; }
        pre { background: #0f0f23; padding: 15px; border-radius: 5px; overflow-x: auto; font-size: 13px; line-height: 1.4; margin: 10px 0; }
        code { background: #0f0f23; padding: 2px 6px; border-radius: 3px; font-family: 'Consolas', monospace; }
        .btn { display: inline-block; padding: 12px 30px; background: #e94560; color: #fff; text-decoration: none; border-radius: 5px; font-weight: bold; transition: background 0.3s; border: none; cursor: pointer; font-size: 16px; }
        .btn:hover { background: #ff6b6b; }
        .btn-success { background: #27ae60; }
        .btn-success:hover { background: #2ecc71; }
        .check-list { list-style: none; }
        .check-list li { padding: 8px 0; border-bottom: 1px solid #1a1a2e; }
        .check-list li:before { content: '→ '; color: #ffd700; }
        .alert { padding: 15px 20px; border-radius: 5px; margin: 15px 0; }
        .alert-success { background: rgba(46, 204, 113, 0.2); border: 1px solid #2ecc71; }
        .alert-error { background: rgba(231, 76, 60, 0.2); border: 1px solid #e74c3c; }
        .alert-warning { background: rgba(243, 156, 18, 0.2); border: 1px solid #f39c12; }
    </style>
</head>
<body>
<div class="container">
    <h1>Aethermoor Setup</h1>
    <p class="subtitle">Roguelike ARPG - MySQL Edition</p>

<?php if ($step === 'welcome'): ?>
    <div class="card">
        <h2>MySQL Database Setup</h2>
        <p style="margin: 15px 0;">This wizard will set up your Aethermoor game server with MySQL.</p>
        
        <h3>Prerequisites</h3>
        <ul class="check-list" style="margin: 15px 0;">
            <li>MySQL database created on your host</li>
            <li>Database credentials available</li>
            <li>Python 3.8+ available on your LiteSpeed host</li>
        </ul>
        
        <div class="alert alert-success">
            <strong>MySQL</strong> provides concurrent connection handling - no more database locks!
        </div>
    </div>

    <div class="card">
        <h2>Step 1: Create Database Tables</h2>
        <p style="margin: 15px 0;">Run the database setup script to create all required tables:</p>
        <a href="setup_mysql.php" class="btn btn-success">Run Database Setup →</a>
    </div>

    <div class="card">
        <h2>Step 2: Check Database Schema</h2>
        <p style="margin: 15px 0;">Verify tables were created correctly:</p>
        <a href="check_db_schema.php" class="btn btn-primary">Check Schema →</a>
    </div>

    <div class="card">
        <h2>Step 3: Promote Admin User</h2>
        <p style="margin: 15px 0;">Make a user an admin:</p>
        <a href="promote_admin.php" class="btn">Promote Admin →</a>
    </div>

<?php elseif ($step === 'test'): ?>
    <?php
    $db = check_mysql_connection();
    if ($db): ?>
        <div class="card">
            <h2 class="success">MySQL Connection Successful!</h2>
            <p>Connected to <?= htmlspecialchars($db_name) ?> on <?= htmlspecialchars($db_host) ?></p>
        </div>
    <?php else: ?>
        <div class="card">
            <h2 class="error">MySQL Connection Failed</h2>
            <p>Could not connect to <?= htmlspecialchars($db_host) ?>:<?= htmlspecialchars($db_port) ?>/<?= htmlspecialchars($db_name) ?></p>
            <p>Please check:</p>
            <ul class="check-list">
                <li>MySQL is enabled on your hosting account</li>
                <li>Database <?= htmlspecialchars($db_name) ?> exists</li>
                <li>User <?= htmlspecialchars($db_user) ?> has access to the database</li>
            </ul>
        </div>
    <?php endif; ?>
    
    <div class="card">
        <a href="?" class="btn">← Back to Welcome</a>
    </div>
<?php endif; ?>

</div>
</body>
</html>
