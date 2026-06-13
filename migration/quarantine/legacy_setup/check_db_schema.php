<?php
/**
 * Check MySQL database schema
 * Run this via browser: https://aethermoor.tech/setup/check_db_schema.php
 */

error_reporting(E_ALL);
ini_set('display_errors', 1);

echo "<h1>Aethermoor Database Schema Check</h1>";

$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_password — real value in gitignored setup/secrets.php

echo "<p>Connecting to MySQL...</p>";

try {
    $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
    $db = new PDO($dsn, $db_user, $db_password);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    echo "<p style='color:green'>Connected successfully!</p>";
    
    $tables = $db->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
    
    echo "<h2>Tables in database: " . count($tables) . "</h2>";
    echo "<ul>";
    foreach ($tables as $table) {
        echo "<li>$table</li>";
    }
    echo "</ul>";
    
    echo "<h2>Table Details</h2>";
    
    $important_tables = ['users', 'characters', 'sessions', 'admin_settings', 'zone_configs'];
    
    foreach ($important_tables as $table) {
        if (in_array($table, $tables)) {
            echo "<h3>$table</h3>";
            $columns = $db->query("DESCRIBE $table")->fetchAll(PDO::FETCH_ASSOC);
            
            echo "<table border='1' cellpadding='4' style='border-collapse: collapse;'>";
            echo "<tr><th>Column</th><th>Type</th><th>Nullable</th><th>Default</th></tr>";
            foreach ($columns as $col) {
                echo "<tr>";
                echo "<td>" . htmlspecialchars($col['Field']) . "</td>";
                echo "<td>" . htmlspecialchars($col['Type']) . "</td>";
                echo "<td>" . ($col['Null'] === 'YES' ? 'NULL' : 'NOT NULL') . "</td>";
                echo "<td>" . htmlspecialchars($col['Default'] ?? '') . "</td>";
                echo "</tr>";
            }
            echo "</table>";
        } else {
            echo "<p style='color:red'>Missing table: $table</p>";
        }
    }
    
    echo "<h2 style='color:green'>Schema check complete!</h2>";
    
} catch (PDOException $e) {
    echo "<p style='color:red'>MySQL error: " . htmlspecialchars($e->getMessage()) . "</p>";
}
?>
