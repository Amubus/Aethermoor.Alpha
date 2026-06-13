<?php
/**
 * Seed zone configurations for MySQL
 */
$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_password — real value in gitignored setup/secrets.php

echo "<h1>Seed Zone Configurations</h1>";

try {
    $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
    $db = new PDO($dsn, $db_user, $db_password);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    echo "<p style='color:green'>Connected to MySQL</p>";
    
    $tables = $db->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
    
    if (!in_array('zone_configs', $tables)) {
        echo "<p style='color:red'>Creating zone_configs table...</p>";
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
    }
    
    $count = $db->query("SELECT COUNT(*) FROM zone_configs")->fetchColumn();
    echo "<p>Current zones: $count</p>";
    
    if ($count == 0) {
        echo "<p>Seeding default zones...</p>";
        
        $zones = [
            ['coastal_village', 'Coastal Village', 'ocean', 1, 5, 'A peaceful starting area by the sea', 'ambient_sea'],
            ['tutorial', 'Training Grounds', 'stone', 1, 3, 'Learn the basics of combat', 'ambient_training'],
            ['darkwood', 'Darkwood Forest', 'forest', 5, 15, 'A mysterious forest filled with danger', 'ambient_forest'],
            ['kings_road', "King's Road", 'plains', 3, 10, 'The main highway connecting towns', 'ambient_wind'],
            ['silverkeep', 'Silverkeep', 'dungeon', 15, 25, 'An ancient dwarven fortress', 'ambient_dungeon'],
            ['crimson_mines', 'Crimson Mines', 'volcanic', 20, 35, 'Abandoned mines with fire creatures', 'ambient_lava'],
            ['sunken_temple', 'Sunken Temple', 'underwater', 25, 45, 'An underwater temple of an ancient civilization', 'ambient_underwater'],
            ['frostpeak_mountain', 'Frostpeak Mountain', 'snow', 30, 50, 'A treacherous mountain range', 'ambient_wind'],
            ['abyssal_plains', 'Abyssal Plains', 'demonic', 40, 60, 'A corrupted wasteland', 'ambient_corruption'],
            ['void_rift', 'Void Rift', 'void', 50, 70, 'A tear in reality itself', 'ambient_void'],
            ['crystal_caverns', 'Crystal Caverns', 'arcane', 10, 20, 'Caves filled with magical crystals', 'ambient_crystal'],
            ['blackmarsh', 'Blackmarsh', 'swamp', 18, 30, 'A dark swamp teeming with poison', 'ambient_swamp'],
        ];
        
        $stmt = $db->prepare("INSERT INTO zone_configs (zone_id, zone_name, theme, level_min, level_max, description, music_track) VALUES (?, ?, ?, ?, ?, ?, ?)");
        
        foreach ($zones as $z) {
            $stmt->execute($z);
            echo "<p>Added zone: {$z[1]}</p>";
        }
        
        echo "<p style='color:green'>Seeded " . count($zones) . " zones</p>";
    } else {
        echo "<p style='color:green'>Zones already exist ($count zones found)</p>";
    }
    
} catch (PDOException $e) {
    echo "<p style='color:red'>Error: " . $e->getMessage() . "</p>";
}
?>
