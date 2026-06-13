<?php
/**
 * Aethermoor MySQL Connection Test
 * Run via browser: https://aethermoor.tech/setup/test_db.php
 */

error_reporting(E_ALL);
ini_set('display_errors', 1);

echo "<h1>Aethermoor MySQL Connection Test</h1>";

$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_pass — real value in gitignored setup/secrets.php

echo "<h2>Connection Details</h2>";
echo "<ul>";
echo "<li>Host: $db_host</li>";
echo "<li>Port: $db_port</li>";
echo "<li>Database: $db_name</li>";
echo "<li>User: $db_user</li>";
echo "</ul>";

echo "<h2>Testing Connection...</h2>";

try {
    $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
    $db = new PDO($dsn, $db_user, $db_pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    echo "<p style='color:green'>✓ Connected successfully!</p>";
    
    echo "<h2>Database Info</h2>";
    $db_version = $db->query("SELECT VERSION()")->fetchColumn();
    echo "<p>MySQL Version: $db_version</p>";
    
    $tables = $db->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
    echo "<p>Tables in database: " . count($tables) . "</p>";
    
    if (count($tables) > 0) {
        echo "<ul>";
        foreach ($tables as $table) {
            echo "<li>$table</li>";
        }
        echo "</ul>";
    } else {
        echo "<p style='color:orange'>No tables found. Run setup_mysql.php to create tables.</p>";
    }
    
} catch (PDOException $e) {
    echo "<p style='color:red'>✗ Connection failed!</p>";
    echo "<p style='color:red'>Error: " . htmlspecialchars($e->getMessage()) . "</p>";
    
    echo "<h2>Troubleshooting</h2>";
    echo "<ul>";
    echo "<li>Verify MySQL username and password in cPanel</li>";
    echo "<li>Ensure user has access to the database</li>";
    echo "<li>Check if password contains special characters that need escaping</li>";
    echo "</ul>";
}
?>
