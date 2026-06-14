<?php
/**
 * API v1 route table. Paths are versioned under /api. Options:
 *   'auth'  => true        require a valid Bearer token
 *   'admin' => <minLevel>  require admin_level >= minLevel (implies auth)
 *   'rate'  => 'auth'      use the stricter auth rate-limit profile
 *
 * Handlers are [Controller::class, 'method']. See docs/api_v1.md.
 */

use Aethermoor\Core\Router;
use Aethermoor\Controllers\HealthController;
use Aethermoor\Controllers\AuthController;
use Aethermoor\Controllers\CharacterController;
use Aethermoor\Controllers\WorldController;
use Aethermoor\Controllers\CombatController;
use Aethermoor\Controllers\InventoryController;
use Aethermoor\Controllers\AdminController;
use Aethermoor\Controllers\BugController;

$r = new Router();

// --- Health ---
$r->get('/api/health', [HealthController::class, 'status']);

// --- Auth (stricter rate limit) ---
$r->post('/api/auth/register', [AuthController::class, 'register'], ['rate' => 'auth']);
$r->post('/api/auth/login',    [AuthController::class, 'login'],    ['rate' => 'auth']);
$r->post('/api/auth/logout',   [AuthController::class, 'logout'],   ['auth' => true]);
$r->get('/api/auth/me',        [AuthController::class, 'me'],       ['auth' => true]);

// --- Characters ---
$r->get('/api/characters',              [CharacterController::class, 'index'],  ['auth' => true]);
$r->post('/api/characters',             [CharacterController::class, 'create'], ['auth' => true]);
$r->get('/api/characters/{id}',         [CharacterController::class, 'show'],   ['auth' => true]);
$r->post('/api/characters/{id}/save',   [CharacterController::class, 'save'],   ['auth' => true]);
$r->delete('/api/characters/{id}',      [CharacterController::class, 'delete'], ['auth' => true]);
$r->get('/api/characters/{id}/inventory', [InventoryController::class, 'index'], ['auth' => true]);

// --- World ---
$r->get('/api/world/zones',      [WorldController::class, 'zones'],    ['auth' => true]);
$r->post('/api/world/zone/load', [WorldController::class, 'loadZone'], ['auth' => true]);
$r->post('/api/world/move',      [WorldController::class, 'move'],     ['auth' => true]);

// --- Combat ---
$r->post('/api/combat/attack',  [CombatController::class, 'attack'],  ['auth' => true]);
$r->post('/api/combat/respawn', [CombatController::class, 'respawn'], ['auth' => true]);

// --- Inventory / Equipment ---
$r->post('/api/inventory/equip',   [InventoryController::class, 'equip'],   ['auth' => true]);
$r->post('/api/inventory/unequip', [InventoryController::class, 'unequip'], ['auth' => true]);

// --- Bug tracking (players submit; admins manage) ---
$r->post('/api/bugs',      [BugController::class, 'submit'], ['auth' => true]);
$r->get('/api/bugs/mine',  [BugController::class, 'mine'],   ['auth' => true]);

// --- Admin (admin_level >= 2; access-level change requires superadmin = 3) ---
$r->get('/api/admin/dashboard',  [AdminController::class, 'dashboard'], ['admin' => 2]);
$r->get('/api/admin/users',      [AdminController::class, 'users'],     ['admin' => 2]);
$r->put('/api/admin/users/{id}/access-level', [AdminController::class, 'setAccessLevel'], ['admin' => 3]);
$r->get('/api/admin/world',      [AdminController::class, 'world'],     ['admin' => 2]);
$r->get('/api/admin/monsters',   [AdminController::class, 'monsters'],  ['admin' => 2]);
$r->get('/api/admin/items',      [AdminController::class, 'items'],     ['admin' => 2]);
$r->get('/api/admin/audit-log',  [AdminController::class, 'auditLog'],  ['admin' => 2]);
$r->post('/api/admin/world/respawn', [AdminController::class, 'forceRespawn'], ['admin' => 2]);
$r->get('/api/admin/bugs',       [BugController::class, 'adminList'],   ['admin' => 2]);
$r->put('/api/admin/bugs/{id}',  [BugController::class, 'adminUpdate'], ['admin' => 2]);

return $r;
