<?php
/**
 * Aethermoor MySQL Diagnostic
 * Run via browser: https://aethermoor.tech/setup/diagnostic.php
 */

error_reporting(E_ALL);
ini_set('display_errors', 1);

echo "<h1>Aethermoor MySQL Diagnostic</h1>";

echo "<h2>1. Check PDO MySQL Extension</h2>";
echo "<pre>";
var_dump(extension_loaded('pdo_mysql'));
echo "</pre>";

echo "<h2>2. Available PDO Drivers</h2>";
echo "<pre>";
print_r(PDO::getAvailableDrivers());
echo "</pre>";

echo "<h2>3. Test Different Connection Methods</h2>";

$tests = [
    ['localhost', 3306, 'localhost:3306'],
    ['127.0.0.1', 3306, '127.0.0.1:3306'],
    ['localhost', 3306, 'localhost via socket'],
];

$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_pass — real value in gitignored setup/secrets.php
$db_name = 'aetherz1l2j4_aethermoor';

foreach ($tests as $test) {
    list($host, $port, $label) = $test;
    
    echo "<h3>Test: $label</h3>";
    
    try {
        if ($host === 'localhost') {
            $dsn = "mysql:unix_socket=/var/lib/mysql/mysql.sock;dbname=$db_name";
        } else {
            $dsn = "mysql:host=$host;port=$port;dbname=$db_name";
        }
        
        $start = microtime(true);
        $db = new PDO($dsn, $db_user, $db_pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_TIMEOUT => 5
        ]);
        $time = round((microtime(true) - $start) * 1000, 2);
        
        echo "<p style='color:green'>✓ Connected in {$time}ms</p>";
        
        $version = $db->query("SELECT VERSION()")->fetchColumn();
        echo "<p>Version: $version</p>";
        
        break;
        
    } catch (PDOException $e) {
        echo "<p style='color:red'>✗ Failed: " . htmlspecialchars($e->getMessage()) . "</p>";
    }
}

echo "<h2>4. cPanel MySQL Info</h2>";
echo "<p>If none of the above work:</p>";
echo "<ul>";
echo "<li>Go to <strong>cPanel → MySQL Databases</strong></li>";
echo "<li>Check the username: <code>$db_user</code></li>";
echo "<li>Verify user is added to database: <code>$db_name</code></li>";
echo "<li>Check password - special chars may need escaping</li>";
echo "</ul>";

echo "<h2>5. Alternative: Check phpMyAdmin</h2>";
echo "<p>Try logging into phpMyAdmin through cPanel to verify credentials work there.</p>";
?>
