<?php
/**
 * Aethermoor - phpMyAdmin Database Export
 * 
 * If you can't connect via PHP, use this alternative:
 * 1. Log into cPanel → phpMyAdmin
 * 2. Select database aetherz1l2j4_aethermoor
 * 3. Click "Export" tab
 * 4. Save the .sql file
 * 
 * Or use this script to generate SQL you can import.
 */

error_reporting(E_ALL);
ini_set('display_errors', 1);

$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_pass — real value in gitignored setup/secrets.php

$action = $_GET['action'] ?? 'show';

if ($action === 'export') {
    header('Content-Type: text/plain');
    header('Content-Disposition: attachment; filename="aethermoor_mysql.sql"');
    
    echo "-- Aethermoor MySQL Database Schema\n";
    echo "-- Generated: " . date('Y-m-d H:i:s') . "\n\n";
    
    try {
        $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
        $db = new PDO($dsn, $db_user, $db_pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        
        $tables = $db->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
        
        foreach ($tables as $table) {
            echo "\n-- Table: $table\n";
            
            $create = $db->query("SHOW CREATE TABLE `$table`")->fetch(PDO::FETCH_NUM);
            echo $create[1] . ";\n";
            
            $count = $db->query("SELECT COUNT(*) FROM `$table`")->fetchColumn();
            if ($count > 0 && $count <= 100) {
                echo "\n-- Data for $table ($count rows)\n";
                $rows = $db->query("SELECT * FROM `$table`");
                while ($row = $rows->fetch(PDO::FETCH_ASSOC)) {
                    $values = array_map(function($v) use ($db) {
                        return $v === null ? 'NULL' : $db->quote($v);
                    }, array_values($row));
                    echo "INSERT INTO `$table` VALUES (" . implode(', ', $values) . ");\n";
                }
            }
        }
        
        echo "\n-- End of export\n";
        
    } catch (PDOException $e) {
        echo "Error: " . $e->getMessage();
    }
    exit;
}

?>
<!DOCTYPE html>
<html>
<head>
    <title>Aethermoor - phpMyAdmin Export</title>
    <style>
        body { font-family: Arial, sans-serif; background: #1a1a2e; color: #eee; padding: 20px; }
        .container { max-width: 800px; margin: 0 auto; }
        h1 { color: #ffd700; }
        .card { background: #16213e; padding: 20px; border-radius: 10px; margin: 20px 0; }
        .btn { display: inline-block; padding: 12px 24px; background: #e94560; color: #fff; 
               text-decoration: none; border-radius: 5px; font-weight: bold; }
        .btn:hover { background: #ff6b6b; }
        .btn-success { background: #27ae60; }
        pre { background: #0f0f23; padding: 15px; border-radius: 5px; overflow-x: auto; }
    </style>
</head>
<body>
<div class="container">
    <h1>Aethermoor - Database Setup</h1>
    
    <div class="card">
        <h2>Option 1: Direct PHP Connection</h2>
        <p>If PHP can connect to MySQL:</p>
        <a href="setup_mysql.php" class="btn btn-success">Run Setup →</a>
    </div>
    
    <div class="card">
        <h2>Option 2: phpMyAdmin</h2>
        <p>If PHP connection fails, use phpMyAdmin:</p>
        <ol>
            <li>Log into <strong>cPanel</strong></li>
            <li>Open <strong>phpMyAdmin</strong></li>
            <li>Select database: <code>aetherz1l2j4_aethermoor</code></li>
            <li>Click <strong>Import</strong> tab</li>
            <li>Upload this SQL file:</li>
        </ol>
        <a href="?action=export" class="btn">Download SQL Export →</a>
    </div>
    
    <div class="card">
        <h2>Option 3: Quick Test</h2>
        <p>Test database connection:</p>
        <a href="test_db.php" class="btn">Test Connection →</a>
    </div>
    
    <div class="card">
        <h2>Manual SQL (copy and run in phpMyAdmin)</h2>
        <pre>
-- Run these in phpMyAdmin SQL tab

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(64) UNIQUE NOT NULL,
    email VARCHAR(254) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_admin TINYINT DEFAULT 0,
    admin_level INT DEFAULT 0,
    is_active TINYINT DEFAULT 1,
    is_banned TINYINT DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    token VARCHAR(64) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_valid TINYINT DEFAULT 1
) ENGINE=InnoDB;
        </pre>
    </div>
</div>
</body>
</html>
