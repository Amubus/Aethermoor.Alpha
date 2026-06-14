<?php
/**
 * Forwards to the Phase 6.35 web installer.
 * Handles the case where Apache serves this file directly (no mod_rewrite,
 * or AllowOverride not set) instead of routing /setup/ via .htaccess.
 * __DIR__ inside the installer file resolves to its own location, so all
 * installer paths (install.lock, config.php, migrations/) remain correct.
 */
require __DIR__ . '/../backend_php/public/setup/index.php';
