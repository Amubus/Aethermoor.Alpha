<?php
/**
 * Aethermoor Database Setup Script
 * Run this via browser: https://aethermoor.tech/setup/init_db.php
 * 
 * Uses MySQL for production multiplayer support.
 */

error_reporting(E_ALL);
ini_set('display_errors', 1);

echo "<h1>Aethermoor Database Setup</h1>";

$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_password — real value in gitignored setup/secrets.php

echo "<p>Connecting to MySQL at $db_host:$db_port/$db_name...</p>";

try {
    $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
    $db = new PDO($dsn, $db_user, $db_password);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    echo "<p style='color:green'>Connected to MySQL successfully!</p>";
    
    $tables = $db->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
    echo "<p>Found " . count($tables) . " existing tables</p>";
    
    if (!in_array('users', $tables)) {
        echo "<p style='color:red'>Creating users table...</p>";
        $db->exec("CREATE TABLE users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(64) UNIQUE NOT NULL,
            email VARCHAR(254) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_login TIMESTAMP NULL,
            is_banned TINYINT DEFAULT 0,
            ban_reason TEXT,
            ban_expires TIMESTAMP NULL,
            is_admin TINYINT DEFAULT 0,
            admin_level INT DEFAULT 0,
            premium_until TIMESTAMP NULL,
            exchange_slots INT DEFAULT 20,
            is_active TINYINT DEFAULT 1,
            failed_login_attempts INT DEFAULT 0,
            locked_until TIMESTAMP NULL,
            two_factor_enabled TINYINT DEFAULT 0,
            two_factor_secret VARCHAR(64),
            recovery_email VARCHAR(254),
            email_verified TINYINT DEFAULT 0,
            ip_address VARCHAR(45),
            last_password_change TIMESTAMP NULL
        ) ENGINE=InnoDB");
        echo "<p style='color:green'>Created users table</p>";
    } else {
        echo "<p>users table already exists</p>";
    }
    
    if (!in_array('characters', $tables)) {
        echo "<p style='color:red'>Creating characters table...</p>";
        $db->exec("CREATE TABLE characters (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            name VARCHAR(64) UNIQUE NOT NULL,
            class_primary VARCHAR(32) NOT NULL,
            class_secondary VARCHAR(32),
            ascendancy_class VARCHAR(64),
            level INT DEFAULT 1,
            xp INT DEFAULT 0,
            xp_banked INT DEFAULT 0,
            skill_points INT DEFAULT 0,
            ascendancy_points INT DEFAULT 0,
            stat_points INT DEFAULT 0,
            hp INT DEFAULT 100,
            max_hp INT DEFAULT 100,
            mana INT DEFAULT 50,
            max_mana INT DEFAULT 50,
            strength INT DEFAULT 10,
            dexterity INT DEFAULT 10,
            intelligence INT DEFAULT 10,
            position_x FLOAT DEFAULT 0,
            position_y FLOAT DEFAULT 0,
            current_zone VARCHAR(64) DEFAULT 'tutorial',
            zone_seed INT,
            spawn_zone VARCHAR(64) DEFAULT 'coastal_village',
            spawn_x FLOAT DEFAULT 50.0,
            spawn_y FLOAT DEFAULT 50.0,
            spawn_waypoint_id INT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_played TIMESTAMP NULL,
            deaths INT DEFAULT 0,
            is_hardcore TINYINT DEFAULT 0,
            is_alive TINYINT DEFAULT 1,
            playtime_minutes INT DEFAULT 0,
            last_save TIMESTAMP NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB");
        echo "<p style='color:green'>Created characters table</p>";
    } else {
        echo "<p>characters table already exists</p>";
    }
    
    if (!in_array('sessions', $tables)) {
        echo "<p style='color:red'>Creating sessions table...</p>";
        $db->exec("CREATE TABLE sessions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            token VARCHAR(64) UNIQUE NOT NULL,
            user_id INT NOT NULL,
            ip_address VARCHAR(45),
            user_agent TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            is_valid TINYINT DEFAULT 1,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB");
        echo "<p style='color:green'>Created sessions table</p>";
    } else {
        echo "<p>sessions table already exists</p>";
    }
    
    if (!in_array('admin_audit_log', $tables)) {
        echo "<p style='color:red'>Creating admin_audit_log table...</p>";
        $db->exec("CREATE TABLE admin_audit_log (
            id INT AUTO_INCREMENT PRIMARY KEY,
            admin_id INT NOT NULL,
            action VARCHAR(64) NOT NULL,
            target_type VARCHAR(32),
            target_id VARCHAR(64),
            details JSON,
            ip_address VARCHAR(45),
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB");
        echo "<p style='color:green'>Created admin_audit_log table</p>";
    } else {
        echo "<p>admin_audit_log table already exists</p>";
    }
    
    if (!in_array('admin_settings', $tables)) {
        echo "<p style='color:red'>Creating admin_settings table...</p>";
        $db->exec("CREATE TABLE admin_settings (
            id INT AUTO_INCREMENT PRIMARY KEY,
            setting_key VARCHAR(64) UNIQUE NOT NULL,
            setting_value TEXT NOT NULL,
            setting_type VARCHAR(32) DEFAULT 'string',
            description TEXT,
            last_modified_by INT,
            last_modified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (last_modified_by) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB");
        
        $default_settings = json_encode([
            'global_xp_multiplier' => 1.0,
            'global_loot_quantity' => 1.0,
            'global_loot_quality' => 0,
            'global_currency_multiplier' => 1.0,
            'realm_name' => 'Aethermoor',
            'realm_description' => 'A roguelike ARPG',
            'maintenance_mode' => false,
            'registration_enabled' => true,
            'max_characters_per_account' => 10
        ]);
        $stmt = $db->prepare("INSERT INTO admin_settings (setting_key, setting_value, setting_type, description) VALUES (?, ?, 'json', 'Global realm settings')");
        $stmt->execute(['realm_settings', $default_settings]);
        echo "<p style='color:green'>Created admin_settings table with default settings</p>";
    } else {
        echo "<p>admin_settings table already exists</p>";
    }
    
    echo "<h2 style='color:green'>MySQL database setup completed!</h2>";
    echo "<p>Tables created: users, characters, sessions, admin_audit_log, admin_settings</p>";
    echo "<p>Restart the Python app from LiteSpeed to apply changes.</p>";
    
} catch (PDOException $e) {
    echo "<p style='color:red'>MySQL error: " . htmlspecialchars($e->getMessage()) . "</p>";
}
?>
