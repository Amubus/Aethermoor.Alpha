<?php
/**
 * Creates a test admin account for integration testing.
 * Usage: php tools/create_test_admin.php
 */
require __DIR__ . '/../backend_php/src/Core/Bootstrap.php';
\Aethermoor\Core\Bootstrap::init();

use Aethermoor\Core\Database;

$username = 'admin';
$email    = 'admin@aethermoor.local';
$password = 'Admin@Test123!';
$hash     = password_hash($password, PASSWORD_BCRYPT);

// Upsert: insert or update existing
$existing = Database::fetch('SELECT id FROM accounts WHERE username = ?', [$username]);
if ($existing) {
    Database::run(
        'UPDATE accounts SET password_hash = ?, admin_level = 3, is_admin = 1 WHERE username = ?',
        [$hash, $username]
    );
    echo "Updated existing account '$username' to admin_level=3\n";
} else {
    $id = Database::insert(
        'INSERT INTO accounts (username, email, password_hash, is_admin, admin_level)
         VALUES (?, ?, ?, 1, 3)',
        [$username, $email, $hash]
    );
    echo "Created admin account '$username' (id=$id)\n";
}
echo "Username: $username\nPassword: $password\n";
