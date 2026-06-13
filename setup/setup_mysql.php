<?php
/**
 * Aethermoor MySQL Database Setup
 * Run via browser: https://aethermoor.tech/setup/setup_mysql.php
 */

error_reporting(E_ALL);
ini_set('display_errors', 1);

echo "<h1>Aethermoor MySQL Database Setup</h1>";

$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_pass — real value in gitignored setup/secrets.php

echo "<p>Connecting to MySQL at $db_host:$db_port/$db_name...</p>";

try {
    $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
    $db = new PDO($dsn, $db_user, $db_pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    echo "<p style='color:green'>Connected to MySQL successfully!</p>";
    
    $tables = $db->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
    echo "<p>Found " . count($tables) . " existing tables</p>";
    
    // USERS TABLE
    if (!in_array('users', $tables)) {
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
    
    // CHARACTERS TABLE
    if (!in_array('characters', $tables)) {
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
    
    // ZONE_CONFIGS TABLE
    if (!in_array('zone_configs', $tables)) {
        $db->exec("CREATE TABLE zone_configs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            zone_id VARCHAR(64) UNIQUE NOT NULL,
            zone_name VARCHAR(128) NOT NULL,
            theme VARCHAR(64) NOT NULL,
            level_min INT DEFAULT 1,
            level_max INT DEFAULT 10,
            is_safe_zone TINYINT DEFAULT 0,
            is_tutorial TINYINT DEFAULT 0,
            is_instanced TINYINT DEFAULT 0,
            spawn_x FLOAT DEFAULT 50.0,
            spawn_y FLOAT DEFAULT 50.0,
            monster_density FLOAT DEFAULT 1.0,
            monster_respawn_time INT DEFAULT 30,
            monster_respawn_variance INT DEFAULT 10,
            elite_spawn_chance FLOAT DEFAULT 0.05,
            elite_respawn_time INT DEFAULT 120,
            boss_respawn_time INT DEFAULT 3600,
            chest_respawn_time INT DEFAULT 300,
            herb_respawn_time INT DEFAULT 180,
            mineral_respawn_time INT DEFAULT 240,
            loot_quantity_multiplier FLOAT DEFAULT 1.0,
            loot_quality_shift INT DEFAULT 0,
            currency_drop_multiplier FLOAT DEFAULT 1.0,
            xp_multiplier FLOAT DEFAULT 1.0,
            connections JSON,
            world_event_eligible JSON,
            sprite_theme VARCHAR(64),
            music_track VARCHAR(128),
            ambient_sounds JSON,
            description TEXT
        ) ENGINE=InnoDB");
        echo "<p style='color:green'>Created zone_configs table</p>";
        
        $zones = [
            ['coastal_village', 'Coastal Village', 'ocean', 1, 5, 'A peaceful starting area by the sea'],
            ['tutorial', 'Training Grounds', 'stone', 1, 3, 'Learn the basics of combat'],
            ['darkwood', 'Darkwood Forest', 'forest', 5, 15, 'A mysterious forest filled with danger'],
            ['kings_road', "King's Road", 'plains', 3, 10, 'The main highway connecting towns'],
            ['silverkeep', 'Silverkeep', 'dungeon', 15, 25, 'An ancient dwarven fortress'],
            ['crimson_mines', 'Crimson Mines', 'volcanic', 20, 35, 'Abandoned mines with fire creatures'],
            ['sunken_temple', 'Sunken Temple', 'underwater', 25, 45, 'An underwater temple of an ancient civilization'],
            ['frostpeak_mountain', 'Frostpeak Mountain', 'snow', 30, 50, 'A treacherous mountain range'],
            ['abyssal_plains', 'Abyssal Plains', 'demonic', 40, 60, 'A corrupted wasteland'],
            ['void_rift', 'Void Rift', 'void', 50, 70, 'A tear in reality itself'],
            ['crystal_caverns', 'Crystal Caverns', 'arcane', 10, 20, 'Caves filled with magical crystals'],
            ['blackmarsh', 'Blackmarsh', 'swamp', 18, 30, 'A dark swamp teeming with poison'],
        ];
        
        $stmt = $db->prepare("INSERT INTO zone_configs (zone_id, zone_name, theme, level_min, level_max, description) VALUES (?, ?, ?, ?, ?, ?)");
        foreach ($zones as $z) {
            $stmt->execute($z);
        }
        echo "<p style='color:green'>Seeded " . count($zones) . " default zones</p>";
    } else {
        echo "<p>zone_configs table already exists</p>";
    }
    
    // ITEMS TABLE
    if (!in_array('items', $tables)) {
        $db->exec("CREATE TABLE items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            uuid VARCHAR(64) UNIQUE NOT NULL,
            template_id INT,
            owner_id INT,
            rarity VARCHAR(16) DEFAULT 'common',
            item_level INT DEFAULT 1,
            name VARCHAR(128) NOT NULL,
            implicit_mods TEXT,
            explicit_mods TEXT,
            crafted_mods TEXT,
            enchant_mods TEXT,
            sockets INT DEFAULT 0,
            linked_groups TEXT,
            jewels TEXT,
            quality INT DEFAULT 0,
            corrupted TINYINT DEFAULT 0,
            locked_mod_category VARCHAR(32),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            created_by INT,
            trade_locked TINYINT DEFAULT 0,
            identification_status VARCHAR(16) DEFAULT 'unidentified',
            durability INT,
            max_durability INT,
            FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB");
        echo "<p style='color:green'>Created items table</p>";
    } else {
        echo "<p>items table already exists</p>";
    }
    
    // SESSIONS TABLE
    if (!in_array('sessions', $tables)) {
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
    
    // ADMIN_AUDIT_LOG TABLE
    if (!in_array('admin_audit_log', $tables)) {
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
    
    // ADMIN_SETTINGS TABLE
    if (!in_array('admin_settings', $tables)) {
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
        echo "<p style='color:green'>Created admin_settings table</p>";
        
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
        echo "<p style='color:green'>Inserted default realm_settings</p>";
    } else {
        echo "<p>admin_settings table already exists</p>";
    }
    
    // SUPPORT TABLES
    if (!in_array('support_tickets', $tables)) {
        $db->exec("CREATE TABLE support_tickets (
            id INT AUTO_INCREMENT PRIMARY KEY,
            ticket_number VARCHAR(16) UNIQUE NOT NULL,
            user_id INT,
            email VARCHAR(255) NOT NULL,
            subject VARCHAR(255) NOT NULL,
            category VARCHAR(32) DEFAULT 'general',
            priority VARCHAR(16) DEFAULT 'normal',
            description TEXT NOT NULL,
            status VARCHAR(32) DEFAULT 'open',
            assigned_admin_id INT,
            admin_notes TEXT,
            resolution TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NULL,
            closed_at TIMESTAMP NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB");
        echo "<p style='color:green'>Created support_tickets table</p>";
    }
    
    if (!in_array('support_ticket_replies', $tables)) {
        $db->exec("CREATE TABLE support_ticket_replies (
            id INT AUTO_INCREMENT PRIMARY KEY,
            ticket_id INT NOT NULL,
            user_id INT,
            message TEXT NOT NULL,
            is_staff_reply TINYINT DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE
        ) ENGINE=InnoDB");
        echo "<p style='color:green'>Created support_ticket_replies table</p>";
    }
    
    // BUG_REPORTS TABLE
    if (!in_array('bug_reports', $tables)) {
        $db->exec("CREATE TABLE bug_reports (
            id INT AUTO_INCREMENT PRIMARY KEY,
            reporter_id INT,
            character_id INT,
            category VARCHAR(32) NOT NULL,
            severity VARCHAR(16) NOT NULL,
            title VARCHAR(256) NOT NULL,
            description TEXT NOT NULL,
            steps_to_reproduce TEXT,
            expected_behavior TEXT,
            actual_behavior TEXT,
            location_zone VARCHAR(64),
            screenshot_data TEXT,
            client_logs TEXT,
            status VARCHAR(16) DEFAULT 'open',
            assigned_admin_id INT,
            admin_notes TEXT,
            resolution TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NULL,
            closed_at TIMESTAMP NULL
        ) ENGINE=InnoDB");
        echo "<p style='color:green'>Created bug_reports table</p>";
    }
    
    echo "<h2 style='color:green'>MySQL database setup completed!</h2>";
    echo "<p>All tables have been created. You can now restart the Python app.</p>";
    echo "<p><strong>Next steps:</strong></p>";
    echo "<ul>";
    echo "<li>Restart the Python App in LiteSpeed</li>";
    echo "<li>Log into the admin panel at <a href='https://aethermoor.tech/admin/'>https://aethermoor.tech/admin/</a></li>";
    echo "</ul>";
    
} catch (PDOException $e) {
    echo "<p style='color:red'>MySQL error: " . htmlspecialchars($e->getMessage()) . "</p>";
}
?>
