<?php
/**
 * Promote a user to admin
 */
$db_host = 'localhost';
$db_port = '3306';
$db_name = 'aetherz1l2j4_aethermoor';
$db_user = 'aetherz1l2j4_admin';
require_once __DIR__ . '/secrets.php';  // sets $db_password — real value in gitignored setup/secrets.php

$username = $_GET['username'] ?? '';

if (empty($username)) {
    echo "<p style='color:red'>No username provided. Usage: promote_admin.php?username=yourname</p>";
    exit(1);
}

try {
    $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name";
    $db = new PDO($dsn, $db_user, $db_password);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    $stmt = $db->prepare("UPDATE users SET admin_level = 2, is_admin = 1, is_active = 1 WHERE username = ?");
    $stmt->execute([$username]);
    $count = $stmt->rowCount();
    
    if ($count > 0) {
        echo "<p style='color:green'>User '$username' promoted to admin_level=2!</p>";
    } else {
        echo "<p style='color:orange'>User '$username' not found.</p>";
    }
    
} catch (PDOException $e) {
    echo "<p style='color:red'>Error: " . $e->getMessage() . "</p>";
}
?>
