<?php
/**
 * Clear all active sessions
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
    
    $count = $db->query("SELECT COUNT(*) FROM sessions")->fetchColumn();
    echo "<p>Current sessions: $count</p>";
    
    $db->exec("DELETE FROM sessions WHERE is_valid = 0");
    echo "<p>Cleared invalid sessions</p>";
    
    $db->exec("DELETE FROM sessions");
    echo "<p style='color:green'>Cleared all sessions!</p>";
    
    $remaining = $db->query("SELECT COUNT(*) FROM sessions")->fetchColumn();
    echo "<p>Remaining sessions: $remaining</p>";
    
} catch (PDOException $e) {
    echo "<p style='color:red'>Error: " . $e->getMessage() . "</p>";
}
?>
