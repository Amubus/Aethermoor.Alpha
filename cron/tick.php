<?php
/**
 * Aethermoor world tick — run by cron on the smallest allowed interval (<=5 min).
 * Replaces the old always-on Python realm loop. Idempotent and fast.
 *
 * cPanel cron: run every 5 minutes with schedule "[slash]5 * * * *" then:
 *   /usr/bin/php /home/USER/aethermoor/cron/tick.php
 * (see docs/afrihost_deployment_guide.md for the exact crontab line)
 */

declare(strict_types=1);

use Aethermoor\Core\Bootstrap;
use Aethermoor\Core\Logger;
use Aethermoor\Repositories\WorldRepository;

require dirname(__DIR__) . '/backend_php/src/Core/Bootstrap.php';

Bootstrap::init();

$start = microtime(true);

// 1) Respawn any monsters whose timer has elapsed.
$respawned = WorldRepository::respawnDue();

// (Future ticks: world events, announcements, decay, scheduled spawns.)

$ms = (int)round((microtime(true) - $start) * 1000);
Logger::info('cron.tick', ['respawned' => $respawned, 'ms' => $ms]);

if (PHP_SAPI === 'cli') {
    fwrite(STDOUT, "tick: respawned=$respawned ({$ms}ms)\n");
}
