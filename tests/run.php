<?php
/**
 * Aethermoor — zero-dependency test runner (no PHPUnit/composer required).
 * Usage:  php tests/run.php
 * Discovers test files in tests/unit and tests/validation. Each returns an
 * array of ['name' => string, 'test' => callable] entries; a test passes if its
 * callable runs without throwing. Integration tests (DB) live separately and
 * are documented in tests/integration/README.md.
 */

declare(strict_types=1);

require dirname(__DIR__) . '/backend_php/src/Core/Bootstrap.php';
require __DIR__ . '/Assert.php';

// Register the app autoloader (no DB connection happens here).
\Aethermoor\Core\Bootstrap::init();

$suites = [];
foreach (['unit', 'validation'] as $group) {
    foreach (glob(__DIR__ . "/$group/*.php") as $file) {
        $cases = require $file;
        foreach ($cases as $case) {
            $suites[] = [$group, $case['name'], $case['test']];
        }
    }
}

$pass = 0;
$fail = 0;
$failures = [];
foreach ($suites as [$group, $name, $test]) {
    try {
        $test();
        $pass++;
        echo "  PASS [$group] $name\n";
    } catch (\Throwable $e) {
        $fail++;
        $failures[] = "[$group] $name -> " . $e->getMessage();
        echo "  FAIL [$group] $name\n";
    }
}

echo "\n" . str_repeat('=', 50) . "\n";
echo "RESULT: $pass passed, $fail failed (" . count($suites) . " total)\n";
if ($failures) {
    echo "\nFailures:\n";
    foreach ($failures as $f) {
        echo "  - $f\n";
    }
}
exit($fail === 0 ? 0 : 1);
