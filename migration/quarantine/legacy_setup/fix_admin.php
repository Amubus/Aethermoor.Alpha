<?php
/**
 * Fix admin account - enable is_active
 */
$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_password — real value in gitignored setup/secrets.php

try {
    $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
    $db = new PDO($dsn, $db_user, $db_password);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    $result = $db->query("SELECT id, username, is_active, is_admin, admin_level FROM users");
    $users = $result->fetchAll(PDO::FETCH_ASSOC);
    
    echo "<h2>Users in database:</h2>";
    foreach ($users as $u) {
        echo "<p>{$u['username']}: is_active={$u['is_active']}, is_admin={$u['is_admin']}, admin_level={$u['admin_level']}</p>";
    }
    
    $db->exec("UPDATE users SET is_active = 1, is_admin = 1, admin_level = 2 WHERE username = 'admin'");
    echo "<p style='color:green'>Updated admin user - set is_active=1, is_admin=1, admin_level=2</p>";
    
    $stmt = $db->query("SELECT id, username, is_active, is_admin, admin_level FROM users WHERE username = 'admin'");
    $admin = $stmt->fetch(PDO::FETCH_ASSOC);
    echo "<h2>Admin user now:</h2>";
    echo "<p>{$admin['username']}: is_active={$admin['is_active']}, is_admin={$admin['is_admin']}, admin_level={$admin['admin_level']}</p>";
    
} catch (PDOException $e) {
    echo "<p style='color:red'>Error: " . $e->getMessage() . "</p>";
}
?>
