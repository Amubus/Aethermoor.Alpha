<?php
$sqlFile = __DIR__ . '/../database/migrations/v4_phase3_content_tools.sql';
$sql     = file_get_contents($sqlFile);

try {
    $pdo = new PDO(
        'mysql:host=127.0.0.1;port=3307;dbname=aethermoor;charset=utf8mb4',
        'aethermoor', 'verify_pw_123',
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );

    // Split on statement boundaries (semicolon + newline to avoid splitting inside JSON defaults)
    $statements = array_filter(
        array_map('trim', preg_split('/;\s*\n/', $sql)),
        fn($s) => $s !== '' && !preg_match('/^--/', $s)
    );

    $ok   = 0;
    $skip = 0;
    foreach ($statements as $stmt) {
        try {
            $pdo->exec($stmt);
            $ok++;
        } catch (PDOException $e) {
            // 1060 = duplicate column, 1061 = duplicate key, 1050 = table exists — all safe to skip
            if (in_array($e->errorInfo[1], [1060, 1061, 1050])) {
                $skip++;
            } else {
                echo "ERROR on statement:\n$stmt\n\nMessage: " . $e->getMessage() . "\n";
                exit(1);
            }
        }
    }

    echo "Migration applied: $ok executed, $skip skipped (already exist).\n";

    $ver = $pdo->query('SELECT version FROM schema_version ORDER BY version DESC LIMIT 1')->fetchColumn();
    echo "schema_version now: $ver\n";

    $tables = $pdo->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
    echo "Total tables: " . count($tables) . "\n";

} catch (PDOException $e) {
    echo "FATAL: " . $e->getMessage() . "\n";
    exit(1);
}
