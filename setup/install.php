<?php
/**
 * Aethermoor Setup Installer
 * Complete installation and configuration wizard
 * 
 * Uses MySQL for production multiplayer support.
 */

error_reporting(E_ALL);
ini_set('display_errors', 1);

$step = $_GET['step'] ?? 'welcome';
$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_password — real value in gitignored setup/secrets.php
$backend_path = '/home/aetherz1l2j4/public_html/backend/';
$setup_path = dirname($_SERVER['SCRIPT_FILENAME']);
$frontend_path = dirname($setup_path) . '/frontend/';

$messages = [];
$success = true;

function check_file($path, $description) {
    global $messages, $success;
    if (file_exists($path)) {
        $messages[] = ['success', "$description: Found"];
        return true;
    } else {
        $messages[] = ['error', "$description: NOT FOUND at $path"];
        $success = false;
        return false;
    }
}

function check_mysql_connection() {
    global $db_host, $db_port, $db_name, $db_user, $db_password, $messages, $success;
    try {
        $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
        $db = new PDO($dsn, $db_user, $db_password);
        $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        return $db;
    } catch (PDOException $e) {
        $messages[] = ['error', "MySQL connection failed: " . $e->getMessage()];
        $success = false;
        return null;
    }
}

function check_mysql_table($db, $table) {
    $result = $db->query("SHOW TABLES LIKE '$table'");
    return $result->rowCount() > 0;
}

function check_mysql_column($db, $table, $column) {
    $result = $db->query("DESCRIBE $table");
    $columns = $result->fetchAll(PDO::FETCH_COLUMN);
    return in_array($column, $columns);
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
        .btn-primary { background: #3498db; }
        .btn-primary:hover { background: #5dade2; }
        .check-list { list-style: none; }
        .check-list li { padding: 8px 0; border-bottom: 1px solid #1a1a2e; }
        .check-list li:before { content: '→ '; color: #ffd700; }
        .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        .alert { padding: 15px 20px; border-radius: 5px; margin: 15px 0; }
        .alert-success { background: rgba(46, 204, 113, 0.2); border: 1px solid #2ecc71; }
        .alert-error { background: rgba(231, 76, 60, 0.2); border: 1px solid #e74c3c; }
        .alert-warning { background: rgba(243, 156, 18, 0.2); border: 1px solid #f39c12; }
        .progress { height: 30px; background: #0f0f23; border-radius: 5px; overflow: hidden; margin: 20px 0; }
        .progress-bar { height: 100%; background: linear-gradient(90deg, #e94560, #ffd700); transition: width 0.5s; display: flex; align-items: center; justify-content: center; font-weight: bold; }
        input[type="text"], input[type="number"], textarea { width: 100%; padding: 10px; background: #0f0f23; border: 1px solid #333; border-radius: 5px; color: #fff; font-size: 14px; margin: 5px 0; }
        label { display: block; margin-top: 15px; color: #aaa; }
        .nav-steps { display: flex; justify-content: center; gap: 10px; margin: 30px 0; }
        .step { padding: 10px 20px; background: #333; border-radius: 5px; font-size: 14px; }
        .step.active { background: #e94560; font-weight: bold; }
        .step.done { background: #27ae60; }
    </style>
</head>
<body>
<div class="container">
    <h1>Aethermoor Setup</h1>
    <p class="subtitle">Roguelike ARPG - Complete Installation Wizard</p>

<?php if ($step === 'welcome'): ?>
    <div class="card">
        <h2>Welcome to Aethermoor</h2>
        <p style="margin: 15px 0; line-height: 1.6;">This wizard will help you set up your Aethermoor game server on LiteSpeed hosting with MySQL.</p>
        
        <h3>Pre-Requirements</h3>
        <ul class="check-list" style="margin: 15px 0;">
            <li>LiteSpeed Web Hosting with Python support</li>
            <li>SSH or File Manager access to public_html</li>
            <li>Python 3.8+ available on your host</li>
            <li>MySQL database enabled on your hosting account</li>
        </ul>
        
        <div class="alert alert-warning">
            <strong>Important:</strong> Before running this installer, you must configure Python in your LiteSpeed WebAdmin panel.
        </div>
    </div>

    <div class="card">
        <h2>Step 1: LiteSpeed Python Configuration</h2>
        <p style="margin: 15px 0;">Follow these steps BEFORE running the installer:</p>
        
        <h3>1.1 Access LiteSpeed WebAdmin</h3>
        <ul class="check-list">
            <li>Log into your hosting control panel (cPanel or DirectAdmin)</li>
            <li>Find "LiteSpeed WebAdmin" or "Python Apps"</li>
            <li>Navigate to: <strong>External App</strong> → <strong>Add an Application</strong></li>
        </ul>
        
        <h3>1.2 Configure Python Application</h3>
        <pre>
Settings:
  - Name:                    python_aethermoor
  - Address:                 uds://home/username/public_html/backend/
  - Command:                  /usr/local/bin/python3:uwsgi
  - Instances:               1
  - Run As:                  username:username
  - Environment:             PYTHONHOME=/usr/local
                              LD_LIBRARY_PATH=/usr/local/lib
  - Startup File:            passenger_wsgi.py
  - PID File:                tmp/python.pid
  - Log File:                logs/python.log</pre>
    </div>

    <div class="card">
        <h2>Step 2: Run Database Setup</h2>
        <p style="margin: 10px 0;">Create all required MySQL tables:</p>
        <a href="setup_mysql.php" class="btn btn-success">Run Database Setup →</a>
    </div>

    <div class="card">
        <h2>Step 3: Promote Admin User</h2>
        <p style="margin: 10px 0;">Make a user an admin:</p>
        <form action="promote_admin.php" method="get">
            <input type="text" name="username" placeholder="Username to promote" required>
            <button type="submit" class="btn btn-primary" style="margin-top: 10px;">Promote to Admin</button>
        </form>
    </div>

    <div class="card">
        <h2>Step 4: Restart Python App</h2>
        <p style="margin: 10px 0;">After setting up the database, restart the Python app in LiteSpeed WebAdmin.</p>
    </div>

    <div class="card">
        <h2>Step 5: Complete!</h2>
        <div class="alert alert-success">Your Aethermoor server is ready!</div>
        
        <h3>Next Steps:</h3>
        <ul class="check-list">
            <li>Visit your game at: <a href="https://aethermoor.tech/" style="color: #3498db;">https://aethermoor.tech/</a></li>
            <li>Visit admin panel: <a href="https://aethermoor.tech/admin/" style="color: #3498db;">https://aethermoor.tech/admin/</a></li>
            <li>Log in with your admin account</li>
            <li>Test creating items and characters</li>
        </ul>
    </div>

<?php endif; ?>

</div>
</body>
</html>
