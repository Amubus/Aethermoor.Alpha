<?php
$pdo = new PDO('mysql:host=127.0.0.1;port=3307;dbname=aethermoor;charset=utf8mb4', 'aethermoor', 'verify_pw_123',
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
echo "skill_templates columns:\n";
foreach ($pdo->query('DESCRIBE skill_templates')->fetchAll(PDO::FETCH_ASSOC) as $c) {
    echo '  ' . $c['Field'] . "\n";
}
