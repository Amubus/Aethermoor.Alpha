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
use Aethermoor\Controllers\GameController;
use Aethermoor\Controllers\CombatController;
use Aethermoor\Controllers\InventoryController;
use Aethermoor\Controllers\AdminController;
use Aethermoor\Controllers\BugController;
use Aethermoor\Controllers\SkillController;
use Aethermoor\Controllers\PartyController;
use Aethermoor\Controllers\InstanceController;
use Aethermoor\Controllers\WorldBuilderController;
use Aethermoor\Controllers\NpcBuilderController;
use Aethermoor\Controllers\MonsterBuilderController;
use Aethermoor\Controllers\QuestBuilderController;
use Aethermoor\Controllers\ItemBuilderController;
use Aethermoor\Controllers\SkillBuilderController;
use Aethermoor\Controllers\ContentVersionController;
use Aethermoor\Controllers\ClientPublishingController;
use Aethermoor\Controllers\ContentApiController;
use Aethermoor\Controllers\QuestController;
use Aethermoor\Controllers\SystemController;

$r = new Router();

// --- Health ---
$r->get('/api/health', [HealthController::class, 'status']);

// --- Auth (stricter rate limit) ---
$r->post('/api/auth/register',        [AuthController::class, 'register'],      ['rate' => 'auth']);
$r->post('/api/auth/login',           [AuthController::class, 'login'],         ['rate' => 'auth']);
$r->post('/api/auth/logout',          [AuthController::class, 'logout'],        ['auth' => true]);
$r->get('/api/auth/me',               [AuthController::class, 'me'],            ['auth' => true]);
$r->post('/api/auth/check-username',  [AuthController::class, 'checkUsername'], ['rate' => 'auth']);
$r->post('/api/auth/check-email',     [AuthController::class, 'checkEmail'],    ['rate' => 'auth']);
$r->post('/api/auth/forgot-password', [AuthController::class, 'forgotPassword'],['rate' => 'auth']);
$r->post('/api/auth/reset-password',  [AuthController::class, 'resetPassword'], ['rate' => 'auth']);
$r->post('/api/auth/recover',         [AuthController::class, 'recover'],       ['rate' => 'auth']);
$r->get('/api/auth/verify-session',   [AuthController::class, 'verifySession'], ['auth' => true]);

// --- Characters ---
$r->get('/api/characters',              [CharacterController::class, 'index'],  ['auth' => true]);
$r->post('/api/characters',             [CharacterController::class, 'create'], ['auth' => true]);
$r->get('/api/characters/{id}',         [CharacterController::class, 'show'],   ['auth' => true]);
$r->post('/api/characters/{id}/save',   [CharacterController::class, 'save'],   ['auth' => true]);
$r->delete('/api/characters/{id}',      [CharacterController::class, 'delete'], ['auth' => true]);
$r->get('/api/characters/{id}/inventory', [InventoryController::class, 'index'], ['auth' => true]);

// --- Skills ---
$r->get('/api/characters/{id}/skills',              [SkillController::class, 'listSkills'],    ['auth' => true]);
$r->post('/api/characters/{id}/skills/learn',       [SkillController::class, 'learnSkill'],    ['auth' => true]);
$r->get('/api/characters/{id}/hotbar',              [SkillController::class, 'getHotbar'],     ['auth' => true]);
$r->put('/api/characters/{id}/hotbar/{slot}',       [SkillController::class, 'setHotbarSlot'], ['auth' => true]);
$r->delete('/api/characters/{id}/hotbar/{slot}',    [SkillController::class, 'clearHotbarSlot'],['auth' => true]);

// --- Game session (HTTP polling, replaces WebSocket) ---
$r->post('/api/game/join', [GameController::class, 'join'], ['auth' => true]);
$r->get('/api/game/poll',  [GameController::class, 'poll'], ['auth' => true]);
$r->post('/api/game/sync', [GameController::class, 'sync'], ['auth' => true]);

// --- World ---
$r->get('/api/world/zones',       [WorldController::class, 'zones'],    ['auth' => true]);
$r->post('/api/world/zone/load',  [WorldController::class, 'loadZone'], ['auth' => true]);
$r->post('/api/world/zone/enter', [WorldController::class, 'enterZone'],['auth' => true]);
$r->post('/api/world/move',       [WorldController::class, 'move'],     ['auth' => true]);

// --- Combat ---
$r->post('/api/combat/attack',  [CombatController::class, 'attack'],  ['auth' => true]);
$r->post('/api/combat/respawn', [CombatController::class, 'respawn'], ['auth' => true]);
$r->post('/api/combat/skill',   [SkillController::class,  'useSkill'],['auth' => true]);

// --- Inventory / Equipment ---
$r->post('/api/inventory/equip',   [InventoryController::class, 'equip'],   ['auth' => true]);
$r->post('/api/inventory/unequip', [InventoryController::class, 'unequip'], ['auth' => true]);

// --- Party ---
$r->post('/api/party',               [PartyController::class, 'create'],     ['auth' => true]);
$r->get('/api/party',                [PartyController::class, 'show'],       ['auth' => true]);
$r->delete('/api/party',             [PartyController::class, 'leave'],      ['auth' => true]);
$r->post('/api/party/invite',        [PartyController::class, 'invite'],     ['auth' => true]);
$r->post('/api/party/kick',          [PartyController::class, 'kick'],       ['auth' => true]);
$r->post('/api/party/promote',       [PartyController::class, 'promote'],    ['auth' => true]);
$r->delete('/api/party/disband',     [PartyController::class, 'disband'],    ['auth' => true]);
$r->put('/api/party/loot-rule',      [PartyController::class, 'setLootRule'],['auth' => true]);
$r->post('/api/party/chat',          [PartyController::class, 'sendChat'],   ['auth' => true]);
$r->get('/api/party/chat',           [PartyController::class, 'getChat'],    ['auth' => true]);

// --- Instances ---
$r->post('/api/instance/enter',        [InstanceController::class, 'enter'],       ['auth' => true]);
$r->get('/api/instance/{id}',          [InstanceController::class, 'show'],        ['auth' => true]);
$r->post('/api/instance/{id}/attack',  [InstanceController::class, 'attack'],      ['auth' => true]);
$r->post('/api/instance/{id}/exit',    [InstanceController::class, 'exitInstance'],['auth' => true]);

// --- Quests (player-facing) ---
$r->get('/api/quests',             [QuestController::class, 'index'],    ['auth' => true]);
$r->post('/api/quests/start',      [QuestController::class, 'start'],    ['auth' => true]);
$r->post('/api/quests/progress',   [QuestController::class, 'progress'], ['auth' => true]);
$r->post('/api/quests/complete',   [QuestController::class, 'complete'], ['auth' => true]);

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
$r->post('/api/admin/world/seed',    [AdminController::class, 'seedWorldData'], ['admin' => 2]);

// --- System: migrations + per-category seed + validation ---
$r->get('/api/admin/system/migrations',         [SystemController::class, 'migrations'],       ['admin' => 2]);
$r->post('/api/admin/system/migrations/apply',  [SystemController::class, 'applyMigrations'],  ['admin' => 2]);
$r->get('/api/admin/world/validate',            [SystemController::class, 'validateWorld'],     ['admin' => 2]);
$r->post('/api/admin/world/seed/zones',         [SystemController::class, 'seedZones'],         ['admin' => 2]);
$r->post('/api/admin/world/seed/monsters',      [SystemController::class, 'seedMonsters'],      ['admin' => 2]);
$r->post('/api/admin/world/seed/npcs',          [SystemController::class, 'seedNpcs'],          ['admin' => 2]);
$r->post('/api/admin/world/seed/items',         [SystemController::class, 'seedItems'],         ['admin' => 2]);
$r->post('/api/admin/world/seed/skills',        [SystemController::class, 'seedSkills'],        ['admin' => 2]);
$r->post('/api/admin/world/seed/quests',        [SystemController::class, 'seedQuests'],        ['admin' => 2]);
$r->get('/api/admin/bugs',       [BugController::class, 'adminList'],   ['admin' => 2]);
$r->put('/api/admin/bugs/{id}',  [BugController::class, 'adminUpdate'], ['admin' => 2]);

// --- Admin Phase 2 expansion ---
$r->get('/api/admin/skills',          [AdminController::class, 'skills'],         ['admin' => 2]);
$r->get('/api/admin/skills/{key}',    [AdminController::class, 'skillDetail'],    ['admin' => 2]);
$r->put('/api/admin/skills/{key}',    [AdminController::class, 'updateSkill'],    ['admin' => 2]);
$r->get('/api/admin/parties',         [AdminController::class, 'parties'],        ['admin' => 2]);
$r->delete('/api/admin/parties/{id}', [AdminController::class, 'disbandParty'],   ['admin' => 2]);
$r->get('/api/admin/instances',       [AdminController::class, 'instances'],      ['admin' => 2]);
$r->delete('/api/admin/instances/{id}',[AdminController::class, 'expireInstance'],['admin' => 2]);
$r->post('/api/admin/instances/cleanup',[AdminController::class, 'cleanInstances'],['admin' => 2]);
$r->get('/api/admin/loot/{monster_key}', [AdminController::class, 'lootTable'],  ['admin' => 2]);
$r->get('/api/admin/entities/{zone_key}',[AdminController::class, 'entities'],   ['admin' => 2]);
$r->get('/api/admin/version',          [AdminController::class, 'version'],      ['admin' => 2]);

// ─────────────────────────────────────────────────────────────────────────────
// Phase 3 — Content Tooling & World Administration
// ─────────────────────────────────────────────────────────────────────────────

// --- Content API (read-only, auth required) ---
$r->get('/api/content/world',            [ContentApiController::class, 'world'],    ['auth' => true]);
$r->get('/api/content/world/zones/{key}',[ContentApiController::class, 'zone'],     ['auth' => true]);
$r->get('/api/content/npcs',             [ContentApiController::class, 'npcs'],     ['auth' => true]);
$r->get('/api/content/npcs/{key}',       [ContentApiController::class, 'npc'],      ['auth' => true]);
$r->get('/api/content/monsters',         [ContentApiController::class, 'monsters'], ['auth' => true]);
$r->get('/api/content/monsters/{key}',   [ContentApiController::class, 'monster'],  ['auth' => true]);
$r->get('/api/content/items',            [ContentApiController::class, 'items'],    ['auth' => true]);
$r->get('/api/content/items/{key}',      [ContentApiController::class, 'item'],     ['auth' => true]);
$r->get('/api/content/skills',           [ContentApiController::class, 'skills'],   ['auth' => true]);
$r->get('/api/content/skills/{key}',     [ContentApiController::class, 'skill'],    ['auth' => true]);
$r->get('/api/content/quests',           [ContentApiController::class, 'quests'],   ['auth' => true]);
$r->get('/api/content/quests/{key}',     [ContentApiController::class, 'quest'],    ['auth' => true]);
$r->get('/api/content/events',           [ContentApiController::class, 'events'],   ['auth' => true]);
$r->get('/api/content/version',          [ContentApiController::class, 'version'],  ['auth' => true]);

// Public launcher endpoint (no auth — launcher calls before login)
$r->get('/api/publishing/latest', [ClientPublishingController::class, 'latestPublic']);

// --- System 1: World Builder ---
$r->get('/api/admin/builder/regions',           [WorldBuilderController::class, 'listRegions'],  ['admin' => 2]);
$r->post('/api/admin/builder/regions',          [WorldBuilderController::class, 'createRegion'], ['admin' => 2]);
$r->get('/api/admin/builder/regions/{key}',     [WorldBuilderController::class, 'showRegion'],   ['admin' => 2]);
$r->put('/api/admin/builder/regions/{key}',     [WorldBuilderController::class, 'updateRegion'], ['admin' => 2]);
$r->delete('/api/admin/builder/regions/{key}',  [WorldBuilderController::class, 'deleteRegion'], ['admin' => 2]);
$r->post('/api/admin/builder/regions/{key}/clone', [WorldBuilderController::class, 'cloneRegion'], ['admin' => 2]);

$r->get('/api/admin/builder/zones',             [WorldBuilderController::class, 'listZones'],    ['admin' => 2]);
$r->post('/api/admin/builder/zones',            [WorldBuilderController::class, 'createZone'],   ['admin' => 2]);
$r->put('/api/admin/builder/zones/{key}',       [WorldBuilderController::class, 'updateZone'],   ['admin' => 2]);
$r->post('/api/admin/builder/zones/{key}/clone',[WorldBuilderController::class, 'cloneZone'],    ['admin' => 2]);
$r->post('/api/admin/builder/zones/{key}/weather', [WorldBuilderController::class, 'setZoneWeather'], ['admin' => 2]);

$r->get('/api/admin/builder/events',            [WorldBuilderController::class, 'listEvents'],   ['admin' => 2]);
$r->post('/api/admin/builder/events',           [WorldBuilderController::class, 'createEvent'],  ['admin' => 2]);
$r->get('/api/admin/builder/events/{key}',      [WorldBuilderController::class, 'showEvent'],    ['admin' => 2]);
$r->put('/api/admin/builder/events/{key}',      [WorldBuilderController::class, 'updateEvent'],  ['admin' => 2]);
$r->delete('/api/admin/builder/events/{key}',   [WorldBuilderController::class, 'deleteEvent'],  ['admin' => 2]);

$r->get('/api/admin/builder/weather',           [WorldBuilderController::class, 'listWeather'],  ['admin' => 2]);
$r->post('/api/admin/builder/weather',          [WorldBuilderController::class, 'createWeather'],['admin' => 2]);
$r->put('/api/admin/builder/weather/{key}',     [WorldBuilderController::class, 'updateWeather'],['admin' => 2]);
$r->delete('/api/admin/builder/weather/{key}',  [WorldBuilderController::class, 'deleteWeather'],['admin' => 2]);

$r->get('/api/admin/builder/spawn-rules',       [WorldBuilderController::class, 'listSpawnRules'],  ['admin' => 2]);
$r->post('/api/admin/builder/spawn-rules',      [WorldBuilderController::class, 'createSpawnRule'], ['admin' => 2]);
$r->put('/api/admin/builder/spawn-rules/{id}',  [WorldBuilderController::class, 'updateSpawnRule'], ['admin' => 2]);
$r->delete('/api/admin/builder/spawn-rules/{id}',[WorldBuilderController::class,'deleteSpawnRule'], ['admin' => 2]);

// --- System 2: NPC Builder ---
$r->get('/api/admin/builder/npcs',              [NpcBuilderController::class, 'listNpcs'],       ['admin' => 2]);
$r->post('/api/admin/builder/npcs',             [NpcBuilderController::class, 'createNpc'],      ['admin' => 2]);
$r->get('/api/admin/builder/npcs/{key}',        [NpcBuilderController::class, 'showNpc'],        ['admin' => 2]);
$r->put('/api/admin/builder/npcs/{key}',        [NpcBuilderController::class, 'updateNpc'],      ['admin' => 2]);
$r->delete('/api/admin/builder/npcs/{key}',     [NpcBuilderController::class, 'deleteNpc'],      ['admin' => 2]);
$r->post('/api/admin/builder/npcs/{key}/publish',[NpcBuilderController::class, 'publishNpc'],    ['admin' => 2]);

$r->get('/api/admin/builder/dialogues',          [NpcBuilderController::class, 'listDialogues'],  ['admin' => 2]);
$r->post('/api/admin/builder/dialogues',         [NpcBuilderController::class, 'createDialogue'], ['admin' => 2]);
$r->get('/api/admin/builder/dialogues/{key}',    [NpcBuilderController::class, 'showDialogue'],   ['admin' => 2]);
$r->put('/api/admin/builder/dialogues/{key}',    [NpcBuilderController::class, 'updateDialogue'], ['admin' => 2]);
$r->delete('/api/admin/builder/dialogues/{key}', [NpcBuilderController::class, 'deleteDialogue'], ['admin' => 2]);

$r->get('/api/admin/builder/shops',              [NpcBuilderController::class, 'listShops'],     ['admin' => 2]);
$r->post('/api/admin/builder/shops',             [NpcBuilderController::class, 'createShop'],    ['admin' => 2]);
$r->get('/api/admin/builder/shops/{key}',        [NpcBuilderController::class, 'showShop'],      ['admin' => 2]);
$r->put('/api/admin/builder/shops/{key}',        [NpcBuilderController::class, 'updateShop'],    ['admin' => 2]);
$r->delete('/api/admin/builder/shops/{key}',     [NpcBuilderController::class, 'deleteShop'],    ['admin' => 2]);
$r->post('/api/admin/builder/shops/{key}/items',              [NpcBuilderController::class, 'addShopItem'],    ['admin' => 2]);
$r->delete('/api/admin/builder/shops/{key}/items/{item_key}', [NpcBuilderController::class, 'removeShopItem'], ['admin' => 2]);

$r->get('/api/admin/builder/factions',           [NpcBuilderController::class, 'listFactions'],  ['admin' => 2]);
$r->post('/api/admin/builder/factions',          [NpcBuilderController::class, 'createFaction'], ['admin' => 2]);
$r->get('/api/admin/builder/factions/{key}',     [NpcBuilderController::class, 'showFaction'],   ['admin' => 2]);
$r->put('/api/admin/builder/factions/{key}',     [NpcBuilderController::class, 'updateFaction'], ['admin' => 2]);
$r->delete('/api/admin/builder/factions/{key}',  [NpcBuilderController::class, 'deleteFaction'], ['admin' => 2]);

// --- System 3: Monster Builder ---
$r->get('/api/admin/builder/monsters',           [MonsterBuilderController::class, 'list'],          ['admin' => 2]);
$r->post('/api/admin/builder/monsters',          [MonsterBuilderController::class, 'create'],        ['admin' => 2]);
$r->get('/api/admin/builder/monsters/{key}',     [MonsterBuilderController::class, 'show'],          ['admin' => 2]);
$r->put('/api/admin/builder/monsters/{key}',     [MonsterBuilderController::class, 'update'],        ['admin' => 2]);
$r->delete('/api/admin/builder/monsters/{key}',  [MonsterBuilderController::class, 'delete'],        ['admin' => 2]);
$r->post('/api/admin/builder/monsters/{key}/clone',     [MonsterBuilderController::class, 'clone'],        ['admin' => 2]);
$r->post('/api/admin/builder/monsters/{key}/publish',   [MonsterBuilderController::class, 'publish'],      ['admin' => 2]);
$r->put('/api/admin/builder/monsters/{key}/ai',         [MonsterBuilderController::class, 'assignAi'],     ['admin' => 2]);
$r->get('/api/admin/builder/monsters/{key}/skills',     [MonsterBuilderController::class, 'listSkills'],   ['admin' => 2]);
$r->post('/api/admin/builder/monsters/{key}/skills',    [MonsterBuilderController::class, 'assignSkill'],  ['admin' => 2]);
$r->delete('/api/admin/builder/monsters/{key}/skills/{skill_key}', [MonsterBuilderController::class, 'removeSkill'], ['admin' => 2]);
$r->put('/api/admin/builder/monsters/{key}/loot',       [MonsterBuilderController::class, 'setLootTable'], ['admin' => 2]);
$r->put('/api/admin/builder/monsters/{key}/difficulty', [MonsterBuilderController::class, 'scaleDifficulty'], ['admin' => 2]);
$r->put('/api/admin/builder/monsters/{key}/boss',       [MonsterBuilderController::class, 'configureBoss'], ['admin' => 2]);

// --- System 4: Quest Builder ---
$r->get('/api/admin/builder/quest-chains',             [QuestBuilderController::class, 'listChains'],  ['admin' => 2]);
$r->post('/api/admin/builder/quest-chains',            [QuestBuilderController::class, 'createChain'], ['admin' => 2]);
$r->get('/api/admin/builder/quest-chains/{key}',       [QuestBuilderController::class, 'showChain'],   ['admin' => 2]);
$r->put('/api/admin/builder/quest-chains/{key}',       [QuestBuilderController::class, 'updateChain'], ['admin' => 2]);
$r->delete('/api/admin/builder/quest-chains/{key}',    [QuestBuilderController::class, 'deleteChain'], ['admin' => 2]);

$r->get('/api/admin/builder/quests',                   [QuestBuilderController::class, 'listQuests'],       ['admin' => 2]);
$r->post('/api/admin/builder/quests',                  [QuestBuilderController::class, 'createQuest'],      ['admin' => 2]);
$r->get('/api/admin/builder/quests/{key}',             [QuestBuilderController::class, 'showQuest'],        ['admin' => 2]);
$r->put('/api/admin/builder/quests/{key}',             [QuestBuilderController::class, 'updateQuest'],      ['admin' => 2]);
$r->delete('/api/admin/builder/quests/{key}',          [QuestBuilderController::class, 'deleteQuest'],      ['admin' => 2]);
$r->post('/api/admin/builder/quests/{key}/publish',    [QuestBuilderController::class, 'publishQuest'],     ['admin' => 2]);
$r->get('/api/admin/builder/quests/{key}/objectives',  [QuestBuilderController::class, 'listObjectives'],   ['admin' => 2]);
$r->post('/api/admin/builder/quests/{key}/objectives', [QuestBuilderController::class, 'addObjective'],     ['admin' => 2]);
$r->delete('/api/admin/builder/quests/{key}/objectives/{id}', [QuestBuilderController::class, 'removeObjective'], ['admin' => 2]);
$r->get('/api/admin/builder/quests/{key}/rewards',     [QuestBuilderController::class, 'listRewards'],      ['admin' => 2]);
$r->post('/api/admin/builder/quests/{key}/rewards',    [QuestBuilderController::class, 'addReward'],        ['admin' => 2]);
$r->delete('/api/admin/builder/quests/{key}/rewards/{id}', [QuestBuilderController::class, 'removeReward'], ['admin' => 2]);
$r->get('/api/admin/builder/quests/{key}/prerequisites',   [QuestBuilderController::class, 'listPrerequisites'], ['admin' => 2]);
$r->post('/api/admin/builder/quests/{key}/prerequisites',  [QuestBuilderController::class, 'addPrerequisite'],   ['admin' => 2]);
$r->delete('/api/admin/builder/quests/{key}/prerequisites/{req_key}', [QuestBuilderController::class, 'removePrerequisite'], ['admin' => 2]);

// --- System 5: Item Builder ---
$r->get('/api/admin/builder/items',              [ItemBuilderController::class, 'list'],       ['admin' => 2]);
$r->post('/api/admin/builder/items',             [ItemBuilderController::class, 'create'],     ['admin' => 2]);
$r->get('/api/admin/builder/items/{key}',        [ItemBuilderController::class, 'show'],       ['admin' => 2]);
$r->put('/api/admin/builder/items/{key}',        [ItemBuilderController::class, 'update'],     ['admin' => 2]);
$r->delete('/api/admin/builder/items/{key}',     [ItemBuilderController::class, 'delete'],     ['admin' => 2]);
$r->post('/api/admin/builder/items/{key}/clone', [ItemBuilderController::class, 'clone'],      ['admin' => 2]);
$r->post('/api/admin/builder/items/{key}/publish',[ItemBuilderController::class, 'publish'],   ['admin' => 2]);
$r->post('/api/admin/builder/items/{key}/drop',  [ItemBuilderController::class, 'assignDrop'], ['admin' => 2]);
$r->get('/api/admin/builder/affixes/{item_type}',[ItemBuilderController::class, 'affixPool'],  ['admin' => 2]);

// --- System 6: Skill Builder ---
$r->get('/api/admin/builder/skills',              [SkillBuilderController::class, 'list'],        ['admin' => 2]);
$r->post('/api/admin/builder/skills',             [SkillBuilderController::class, 'create'],      ['admin' => 2]);
$r->get('/api/admin/builder/skills/{key}',        [SkillBuilderController::class, 'show'],        ['admin' => 2]);
$r->put('/api/admin/builder/skills/{key}',        [SkillBuilderController::class, 'update'],      ['admin' => 2]);
$r->delete('/api/admin/builder/skills/{key}',     [SkillBuilderController::class, 'delete'],      ['admin' => 2]);
$r->post('/api/admin/builder/skills/{key}/publish',  [SkillBuilderController::class, 'publish'],   ['admin' => 2]);
$r->put('/api/admin/builder/skills/{key}/effects',   [SkillBuilderController::class, 'setEffects'], ['admin' => 2]);
$r->put('/api/admin/builder/skills/{key}/scaling',   [SkillBuilderController::class, 'setScaling'], ['admin' => 2]);
$r->put('/api/admin/builder/skills/{key}/cooldown',  [SkillBuilderController::class, 'setCooldown'],['admin' => 2]);
$r->put('/api/admin/builder/skills/{key}/mana-cost', [SkillBuilderController::class, 'setManaCost'],['admin' => 2]);

// --- System 7: Content Versioning ---
$r->get('/api/admin/content/versions',              [ContentVersionController::class, 'list'],               ['admin' => 2]);
$r->post('/api/admin/content/versions',             [ContentVersionController::class, 'createDraft'],        ['admin' => 2]);
$r->get('/api/admin/content/versions/{id}',         [ContentVersionController::class, 'show'],               ['admin' => 2]);
$r->post('/api/admin/content/versions/{id}/transition', [ContentVersionController::class, 'transition'],     ['admin' => 2]);
$r->get('/api/admin/content/versions/{id}/transitions', [ContentVersionController::class, 'allowedTransitions'], ['admin' => 2]);
$r->get('/api/admin/content/{type}/{key}/history',  [ContentVersionController::class, 'history'],            ['admin' => 2]);

// --- System 8: Client Publishing Pipeline ---
$r->get('/api/admin/publishing/versions',              [ClientPublishingController::class, 'list'],           ['admin' => 2]);
$r->post('/api/admin/publishing/versions',             [ClientPublishingController::class, 'create'],         ['admin' => 2]);
$r->get('/api/admin/publishing/versions/{id}',         [ClientPublishingController::class, 'show'],           ['admin' => 2]);
$r->put('/api/admin/publishing/versions/{id}',         [ClientPublishingController::class, 'update'],         ['admin' => 2]);
$r->delete('/api/admin/publishing/versions/{id}',      [ClientPublishingController::class, 'delete'],         ['admin' => 2]);
$r->post('/api/admin/publishing/versions/{id}/publish',[ClientPublishingController::class, 'publish'],        ['admin' => 2]);
$r->get('/api/admin/publishing/versions/{id}/manifest',[ClientPublishingController::class, 'manifest'],       ['admin' => 2]);
$r->get('/api/admin/publishing/versions/{id}/patch-notes', [ClientPublishingController::class, 'getPatchNotes'], ['admin' => 2]);
$r->put('/api/admin/publishing/versions/{id}/patch-notes', [ClientPublishingController::class, 'setPatchNotes'], ['admin' => 2]);
$r->put('/api/admin/publishing/versions/{id}/assets',  [ClientPublishingController::class, 'setAssets'],      ['admin' => 2]);

// ─────────────────────────────────────────────────────────────────────────────
// Phase 4 — AI Content Generation Platform
// ─────────────────────────────────────────────────────────────────────────────

use Aethermoor\Controllers\AIGeneratorController;
use Aethermoor\Controllers\AIWorkspaceController;
use Aethermoor\Controllers\AIProviderController;
use Aethermoor\Controllers\LoreBuilderController;

// --- System 1: AI Provider Management (superadmin = 3 for enable/disable) ---
$r->get('/api/admin/ai/providers',               [AIProviderController::class, 'index'],          ['admin' => 2]);
$r->get('/api/admin/ai/providers/{key}/health',  [AIProviderController::class, 'healthCheck'],    ['admin' => 2]);
$r->post('/api/admin/ai/providers/health',       [AIProviderController::class, 'healthCheckAll'], ['admin' => 2]);
$r->put('/api/admin/ai/providers/{key}/enabled', [AIProviderController::class, 'setEnabled'],     ['admin' => 3]);
$r->get('/api/admin/ai/providers/usage',         [AIProviderController::class, 'usage'],          ['admin' => 2]);

// --- Systems 3-7: AI Generators (generate any content type) ---
$r->post('/api/admin/ai/generate/{type}',           [AIGeneratorController::class, 'generate'],       ['admin' => 2, 'rate' => 'ai']);

// --- System 2 & 10: Draft workflow + AI Content API ---
$r->get('/api/admin/ai/drafts',                     [AIGeneratorController::class, 'listDrafts'],     ['admin' => 2]);
$r->get('/api/admin/ai/drafts/{id}',                [AIGeneratorController::class, 'showDraft'],      ['admin' => 2]);
$r->put('/api/admin/ai/drafts/{id}',                [AIGeneratorController::class, 'updateDraft'],    ['admin' => 2]);
$r->post('/api/admin/ai/drafts/{id}/review',        [AIGeneratorController::class, 'reviewDraft'],    ['admin' => 2]);
$r->post('/api/admin/ai/drafts/{id}/approve',       [AIGeneratorController::class, 'approveDraft'],   ['admin' => 2]);
$r->post('/api/admin/ai/drafts/{id}/reject',        [AIGeneratorController::class, 'rejectDraft'],    ['admin' => 2]);
$r->post('/api/admin/ai/drafts/{id}/publish',       [AIGeneratorController::class, 'publishDraft'],   ['admin' => 2]);
$r->post('/api/admin/ai/drafts/{id}/archive',       [AIGeneratorController::class, 'archiveDraft'],   ['admin' => 2]);
$r->post('/api/admin/ai/drafts/{id}/rollback',      [AIGeneratorController::class, 'rollbackDraft'],  ['admin' => 2, 'rate' => 'ai']);
$r->get('/api/admin/ai/history/{type}/{key}',       [AIGeneratorController::class, 'versionHistory'], ['admin' => 2]);

// --- System 8: AI Workspace ---
$r->get('/api/admin/ai/workspace',                  [AIWorkspaceController::class, 'overview'],        ['admin' => 2]);
$r->get('/api/admin/ai/workspace/queue/{status}',   [AIWorkspaceController::class, 'queue'],           ['admin' => 2]);
$r->get('/api/admin/ai/workspace/compare',          [AIWorkspaceController::class, 'compare'],         ['admin' => 2]);
$r->get('/api/admin/ai/workspace/history',          [AIWorkspaceController::class, 'history'],         ['admin' => 2]);
$r->get('/api/admin/ai/workspace/providers',        [AIWorkspaceController::class, 'providerDashboard'],['admin' => 2]);
$r->post('/api/admin/ai/workspace/qc',              [AIWorkspaceController::class, 'runQc'],           ['admin' => 2]);

// --- Lore Builder (manual + AI-assisted) ---
$r->get('/api/admin/builder/lore',                  [LoreBuilderController::class, 'index'],   ['admin' => 2]);
$r->post('/api/admin/builder/lore',                 [LoreBuilderController::class, 'create'],  ['admin' => 2]);
$r->get('/api/admin/builder/lore/{key}',            [LoreBuilderController::class, 'show'],    ['admin' => 2]);
$r->put('/api/admin/builder/lore/{key}',            [LoreBuilderController::class, 'update'],  ['admin' => 2]);
$r->delete('/api/admin/builder/lore/{key}',         [LoreBuilderController::class, 'delete'],  ['admin' => 2]);
$r->post('/api/admin/builder/lore/{key}/publish',   [LoreBuilderController::class, 'publish'], ['admin' => 2]);

// Published lore accessible to authenticated players
$r->get('/api/content/lore',                        [ContentApiController::class, 'lore'],     ['auth' => true]);
$r->get('/api/content/lore/{key}',                  [ContentApiController::class, 'loreEntry'],['auth' => true]);

// ─────────────────────────────────────────────────────────────────────────────
// Phase 5 — AI Asset Generation Platform
// ─────────────────────────────────────────────────────────────────────────────

use Aethermoor\Controllers\AssetGeneratorController;
use Aethermoor\Controllers\AssetWorkspaceController;
use Aethermoor\Controllers\AssetProviderController;
use Aethermoor\Controllers\AssetManifestController;
use Aethermoor\Controllers\AdminAssetDiagnosticsController;

// --- Asset Provider Management (enable/disable requires superadmin = 3) ---
$r->get('/api/admin/assets/providers',                [AssetProviderController::class, 'listProviders'],  ['admin' => 2]);
$r->get('/api/admin/assets/providers/{key}/health',   [AssetProviderController::class, 'healthCheck'],    ['admin' => 2]);
$r->post('/api/admin/assets/providers/health',        [AssetProviderController::class, 'healthCheckAll'], ['admin' => 2]);
$r->put('/api/admin/assets/providers/{key}/enabled',  [AssetProviderController::class, 'setEnabled'],     ['admin' => 3]);
$r->get('/api/admin/assets/providers/{key}/usage',    [AssetProviderController::class, 'usageSummary'],   ['admin' => 2]);

// --- Asset Generators (one route per asset type, rate-limited) ---
$r->post('/api/admin/assets/generate/sprite',         [AssetGeneratorController::class, 'generateSprite'],     ['admin' => 2, 'rate' => 'ai']);
$r->post('/api/admin/assets/generate/portrait',       [AssetGeneratorController::class, 'generatePortrait'],   ['admin' => 2, 'rate' => 'ai']);
$r->post('/api/admin/assets/generate/item-icon',      [AssetGeneratorController::class, 'generateItemIcon'],   ['admin' => 2, 'rate' => 'ai']);
$r->post('/api/admin/assets/generate/equipment',      [AssetGeneratorController::class, 'generateEquipment'],  ['admin' => 2, 'rate' => 'ai']);
$r->post('/api/admin/assets/generate/monster',        [AssetGeneratorController::class, 'generateMonster'],    ['admin' => 2, 'rate' => 'ai']);
$r->post('/api/admin/assets/generate/npc-art',        [AssetGeneratorController::class, 'generateNpcArt'],     ['admin' => 2, 'rate' => 'ai']);
$r->post('/api/admin/assets/generate/world-asset',    [AssetGeneratorController::class, 'generateWorldAsset'], ['admin' => 2, 'rate' => 'ai']);

// --- Asset Draft management ---
$r->get('/api/admin/assets/drafts',                   [AssetGeneratorController::class, 'listDrafts'],     ['admin' => 2]);
$r->get('/api/admin/assets/drafts/{id}',              [AssetGeneratorController::class, 'getDraft'],       ['admin' => 2]);
$r->get('/api/admin/assets/drafts/by-key/{key}',      [AssetGeneratorController::class, 'getDraftByKey'],  ['admin' => 2]);

// --- Asset Workspace (review/approve/publish/rollback queue) ---
$r->get('/api/admin/assets/workspace/queues',         [AssetWorkspaceController::class, 'queues'],        ['admin' => 2]);
$r->get('/api/admin/assets/workspace/overview',       [AssetWorkspaceController::class, 'statusOverview'],['admin' => 2]);
$r->get('/api/admin/assets/workspace/search',         [AssetWorkspaceController::class, 'search'],        ['admin' => 2]);
$r->get('/api/admin/assets/workspace/history',        [AssetWorkspaceController::class, 'versionHistory'],['admin' => 2]);
$r->get('/api/admin/assets/workspace/compare',        [AssetWorkspaceController::class, 'compare'],       ['admin' => 2]);
$r->get('/api/admin/assets/workspace/usage',          [AssetWorkspaceController::class, 'usageSummary'],  ['admin' => 2]);

// --- Asset workflow transitions ---
$r->post('/api/admin/assets/drafts/{id}/review',      [AssetWorkspaceController::class, 'review'],  ['admin' => 2]);
$r->post('/api/admin/assets/drafts/{id}/approve',     [AssetWorkspaceController::class, 'approve'], ['admin' => 2]);
$r->post('/api/admin/assets/drafts/{id}/reject',      [AssetWorkspaceController::class, 'reject'],  ['admin' => 2]);
$r->post('/api/admin/assets/drafts/{id}/publish',     [AssetWorkspaceController::class, 'publish'], ['admin' => 2]);
$r->post('/api/admin/assets/drafts/{id}/archive',     [AssetWorkspaceController::class, 'archive'], ['admin' => 2]);
$r->post('/api/admin/assets/rollback',                [AssetWorkspaceController::class, 'rollback'],['admin' => 2]);

// --- Manifest / distribution ---
$r->get('/api/admin/assets/manifest',                 [AssetWorkspaceController::class, 'manifestSummary'],['admin' => 2]);
$r->get('/api/admin/assets/active',                   [AssetWorkspaceController::class, 'activeAssets'],   ['admin' => 2]);
$r->post('/api/admin/assets/package-patch',           [AssetWorkspaceController::class, 'packagePatch'],   ['admin' => 2]);

// Public asset manifest endpoint (launcher calls before login)
$r->get('/api/assets/manifest', [AssetWorkspaceController::class, 'manifestSummary']);

// --- Entity asset lookup (public: client needs this to decide procedural vs PNG) ---
$r->get('/api/assets/manifest/client',     [AssetManifestController::class, 'clientManifest']);
$r->get('/api/assets/entity/{type}/{key}', [AssetManifestController::class, 'entityAsset']);
$r->get('/api/assets/entities',            [AssetManifestController::class, 'entityAssets']);
$r->get('/api/assets/monster/{id}',        [AssetManifestController::class, 'monsterAsset']);
$r->get('/api/assets/npc/{id}',            [AssetManifestController::class, 'npcAsset']);
$r->get('/api/assets/item/{id}',           [AssetManifestController::class, 'itemAsset']);
$r->get('/api/assets/equipment/{id}',      [AssetManifestController::class, 'equipmentAsset']);
$r->get('/api/assets/skill/{id}',          [AssetManifestController::class, 'skillAsset']);

// --- Admin: link approved asset paths back to entity tables (requires v11 migration) ---
$r->post('/api/admin/assets/entity/{type}/{key}/link', [AssetManifestController::class, 'linkEntityAsset'], ['admin' => 2]);

// --- Asset Diagnostics (admin_level >= 2) ---
$r->get('/api/admin/assets/diagnostics',         [AdminAssetDiagnosticsController::class, 'diagnostics'],   ['admin' => 2]);
$r->get('/api/admin/assets/diagnostics/missing', [AdminAssetDiagnosticsController::class, 'missingAssets'], ['admin' => 2]);
$r->post('/api/admin/assets/diagnostics/repair', [AdminAssetDiagnosticsController::class, 'repair'],        ['admin' => 2]);

// ─────────────────────────────────────────────────────────────────────────────
// Phase 5.5 — Launcher, Client Distribution & Release Management
// ─────────────────────────────────────────────────────────────────────────────

use Aethermoor\Controllers\LauncherApiController;
use Aethermoor\Controllers\ReleaseManagementController;
use Aethermoor\Controllers\CompilerController;
use Aethermoor\Controllers\AdminDashboardController;
use Aethermoor\Controllers\AdminCharacterController;
use Aethermoor\Controllers\AdminReportController;
use Aethermoor\Controllers\AdminChatController;
use Aethermoor\Controllers\AdminRealmController;
use Aethermoor\Controllers\AdminSettingsController;

// --- Public Launcher API (no auth — called by desktop launcher before login) ---
$r->get('/api/launcher/status',   [LauncherApiController::class, 'status']);
$r->get('/api/launcher/version',  [LauncherApiController::class, 'versionCheck']);
$r->get('/api/launcher/news',     [LauncherApiController::class, 'news']);
$r->get('/api/launcher/manifest', [LauncherApiController::class, 'manifest']);
$r->get('/api/launcher/patch',    [LauncherApiController::class, 'patchInfo']);
$r->post('/api/launcher/telemetry', [LauncherApiController::class, 'telemetry']);

// --- Admin Release Management Dashboard ---
$r->get('/api/admin/releases/dashboard',            [ReleaseManagementController::class, 'dashboard'],       ['admin' => 2]);
$r->get('/api/admin/releases',                      [ReleaseManagementController::class, 'listReleases'],    ['admin' => 2]);
$r->post('/api/admin/releases',                     [ReleaseManagementController::class, 'createRelease'],   ['admin' => 2]);
$r->get('/api/admin/releases/history',              [ReleaseManagementController::class, 'releaseHistory'],  ['admin' => 2]);
$r->get('/api/admin/releases/{id}',                 [ReleaseManagementController::class, 'showRelease'],     ['admin' => 2]);
$r->put('/api/admin/releases/{id}',                 [ReleaseManagementController::class, 'updateRelease'],   ['admin' => 2]);
$r->post('/api/admin/releases/{id}/publish',        [ReleaseManagementController::class, 'publishRelease'],  ['admin' => 3]);
$r->post('/api/admin/releases/{id}/rollback',       [ReleaseManagementController::class, 'rollbackRelease'], ['admin' => 3]);
$r->post('/api/admin/releases/patches',             [ReleaseManagementController::class, 'registerPatch'],   ['admin' => 2]);

// --- Admin Dashboard ---
$r->get('/api/admin/dashboard/stats',          [AdminDashboardController::class, 'stats'],         ['admin' => 2]);
$r->get('/api/admin/dashboard/charts',         [AdminDashboardController::class, 'charts'],        ['admin' => 2]);
$r->get('/api/admin/dashboard/recent-actions', [AdminDashboardController::class, 'recentActions'], ['admin' => 2]);

// --- Admin Characters ---
$r->get('/api/admin/characters',                      [AdminCharacterController::class, 'index'],       ['admin' => 2]);
$r->get('/api/admin/characters/classes',              [AdminCharacterController::class, 'classes'],     ['admin' => 2]);
$r->get('/api/admin/characters/{id}',                 [AdminCharacterController::class, 'show'],        ['admin' => 2]);
$r->put('/api/admin/characters/{id}/stats',           [AdminCharacterController::class, 'updateStats'], ['admin' => 2]);
$r->post('/api/admin/characters/{id}/teleport',       [AdminCharacterController::class, 'teleport'],    ['admin' => 2]);
$r->post('/api/admin/characters/{id}/reset-skills',   [AdminCharacterController::class, 'resetSkills'], ['admin' => 2]);
$r->get('/api/admin/characters/{id}/deaths',          [AdminCharacterController::class, 'deaths'],      ['admin' => 2]);
$r->get('/api/admin/characters/{id}/combat',          [AdminCharacterController::class, 'combat'],      ['admin' => 2]);
$r->post('/api/admin/characters/{id}/items',          [AdminCharacterController::class, 'addItem'],     ['admin' => 2]);
$r->delete('/api/admin/characters/{id}/items/{index}',[AdminCharacterController::class, 'removeItem'],  ['admin' => 2]);

// --- Admin Reports (maps to bug_reports) ---
$r->get('/api/admin/reports',              [AdminReportController::class, 'index'],        ['admin' => 2]);
$r->get('/api/admin/reports/search',       [AdminReportController::class, 'search'],       ['admin' => 2]);
$r->get('/api/admin/reports/{id}',         [AdminReportController::class, 'show'],         ['admin' => 2]);
$r->put('/api/admin/reports/{id}/assign',  [AdminReportController::class, 'assign'],       ['admin' => 2]);
$r->put('/api/admin/reports/{id}/status',  [AdminReportController::class, 'updateStatus'], ['admin' => 2]);
$r->post('/api/admin/reports/{id}/notes',  [AdminReportController::class, 'addNote'],      ['admin' => 2]);
$r->put('/api/admin/reports/{id}/links',   [AdminReportController::class, 'updateLinks'],  ['admin' => 2]);

// --- Admin Chat Moderation ---
$r->get('/api/admin/chat/messages',              [AdminChatController::class, 'messages'],        ['admin' => 2]);
$r->post('/api/admin/chat/messages/{id}/flag',   [AdminChatController::class, 'flagMessage'],     ['admin' => 2]);
$r->get('/api/admin/chat/profanity',             [AdminChatController::class, 'profanityConfig'], ['admin' => 2]);
$r->put('/api/admin/chat/profanity',             [AdminChatController::class, 'updateProfanity'], ['admin' => 3]);
$r->post('/api/admin/users/{id}/mute',           [AdminChatController::class, 'muteUser'],        ['admin' => 2]);
$r->post('/api/admin/users/{id}/ban',            [AdminChatController::class, 'banUser'],         ['admin' => 2]);

// --- Admin Logs ---
$r->get('/api/admin/logs',        [AdminController::class, 'logs'],       ['admin' => 2]);
$r->get('/api/admin/logs/stream', [AdminController::class, 'logsStream'], ['admin' => 2]);

// --- Admin Notifications ---
$r->get('/api/admin/notifications', [AdminController::class, 'notifications'], ['admin' => 2]);

// --- Admin Realm Control ---
$r->get('/api/admin/realm/status',               [AdminRealmController::class, 'status'],             ['admin' => 2]);
$r->post('/api/admin/realm/start-all',           [AdminRealmController::class, 'startAll'],           ['admin' => 3]);
$r->post('/api/admin/realm/stop-all',            [AdminRealmController::class, 'stopAll'],            ['admin' => 3]);
$r->post('/api/admin/realm/zone/{id}/start',     [AdminRealmController::class, 'startZone'],          ['admin' => 2]);
$r->post('/api/admin/realm/zone/{id}/stop',      [AdminRealmController::class, 'stopZone'],           ['admin' => 2]);
$r->get('/api/admin/realm/zone/{id}/settings',   [AdminRealmController::class, 'zoneSettings'],       ['admin' => 2]);
$r->put('/api/admin/realm/zone/{id}/settings',   [AdminRealmController::class, 'updateZoneSettings'], ['admin' => 2]);
$r->put('/api/admin/realm/settings',             [AdminRealmController::class, 'updateSettings'],     ['admin' => 3]);

// --- Admin Settings ---
$r->get('/api/admin/settings',                     [AdminSettingsController::class, 'index'],        ['admin' => 2]);
$r->put('/api/admin/settings/game-balance',        [AdminSettingsController::class, 'gameBalance'],  ['admin' => 3]);
$r->put('/api/admin/settings/maintenance',         [AdminSettingsController::class, 'maintenance'],  ['admin' => 3]);
$r->post('/api/admin/settings/broadcast',          [AdminSettingsController::class, 'broadcast'],    ['admin' => 2]);
$r->put('/api/admin/settings/rate-limiting',       [AdminSettingsController::class, 'rateLimiting'], ['admin' => 3]);
$r->post('/api/admin/settings/events',             [AdminSettingsController::class, 'createEvent'],  ['admin' => 2]);
$r->put('/api/admin/settings/events/{id}',         [AdminSettingsController::class, 'updateEvent'],  ['admin' => 2]);
$r->delete('/api/admin/settings/events/{id}',      [AdminSettingsController::class, 'deleteEvent'],  ['admin' => 3]);
$r->post('/api/admin/settings/database/backup',    [AdminSettingsController::class, 'backup'],       ['admin' => 3]);

// --- Admin Skins (stub — no skin system yet) ---
$r->get('/api/admin/skins',             [CompilerController::class, 'skinsList'],   ['admin' => 2]);
$r->post('/api/admin/skins',            [CompilerController::class, 'skinsCreate'], ['admin' => 3]);
$r->get('/api/admin/skins/{id}',        [CompilerController::class, 'skinsShow'],   ['admin' => 2]);
$r->put('/api/admin/skins/{id}',        [CompilerController::class, 'skinsUpdate'], ['admin' => 3]);
$r->delete('/api/admin/skins/{id}',     [CompilerController::class, 'skinsDelete'], ['admin' => 3]);
$r->post('/api/admin/skins/{id}/assign',[CompilerController::class, 'skinsAssign'], ['admin' => 2]);
$r->put('/api/admin/skins/{id}/unlock', [CompilerController::class, 'skinsUnlock'], ['admin' => 3]);
$r->get('/api/admin/skins/{id}/export', [CompilerController::class, 'skinsExport'], ['admin' => 2]);

// --- Admin Sprites / Model Generator (stub) ---
$r->get('/api/admin/sprites/status',                          [CompilerController::class, 'spritesStatus'],   ['admin' => 2]);
$r->post('/api/admin/sprites/generate',                       [CompilerController::class, 'generateSprites'], ['admin' => 3]);
$r->put('/api/admin/model-generator/classes/{class}/sprite',  [CompilerController::class, 'updateClassSprite'], ['admin' => 3]);
$r->post('/api/admin/model-generator/templates',              [CompilerController::class, 'createTemplate'],  ['admin' => 3]);

// --- Admin Client Compiler (stub — PyInstaller not available on shared hosting) ---
$r->get('/api/admin/compiler/status',           [CompilerController::class, 'status'],          ['admin' => 2]);
$r->post('/api/admin/compiler/build',           [CompilerController::class, 'build'],           ['admin' => 3]);
$r->post('/api/admin/compiler/build-installer', [CompilerController::class, 'buildInstaller'],  ['admin' => 3]);

// --- Admin Launcher News ---
$r->get('/api/admin/launcher/news',                 [ReleaseManagementController::class, 'listNews'],   ['admin' => 2]);
$r->post('/api/admin/launcher/news',                [ReleaseManagementController::class, 'createNews'], ['admin' => 2]);
$r->put('/api/admin/launcher/news/{id}',            [ReleaseManagementController::class, 'updateNews'], ['admin' => 2]);
$r->delete('/api/admin/launcher/news/{id}',         [ReleaseManagementController::class, 'deleteNews'], ['admin' => 2]);

// ─────────────────────────────────────────────────────────────────────────────
// Phase 6.35 — Build Queue, Agent API, Release Management
// ─────────────────────────────────────────────────────────────────────────────

use Aethermoor\Controllers\BuildQueueController;
use Aethermoor\Controllers\BuildAgentApiController;

// --- Build Agent API (no admin auth — uses X-Agent-Key header instead) ---
$r->post('/api/agent/auth',                    [BuildAgentApiController::class, 'auth']);
$r->get('/api/agent/jobs/next',                [BuildAgentApiController::class, 'nextJob']);
$r->post('/api/agent/jobs/{id}/claim',         [BuildAgentApiController::class, 'claimJob']);
$r->post('/api/agent/jobs/{id}/start',         [BuildAgentApiController::class, 'startJob']);
$r->post('/api/agent/jobs/{id}/log',           [BuildAgentApiController::class, 'appendLog']);
$r->post('/api/agent/jobs/{id}/artifact',      [BuildAgentApiController::class, 'registerArtifact']);
$r->post('/api/agent/jobs/{id}/complete',      [BuildAgentApiController::class, 'completeJob']);

// --- Admin Build Queue (admin_level >= 2) ---
$r->get('/api/admin/builds',                   [BuildQueueController::class, 'index'],        ['admin' => 2]);
$r->post('/api/admin/builds',                  [BuildQueueController::class, 'create'],       ['admin' => 2]);
$r->get('/api/admin/builds/history',           [BuildQueueController::class, 'history'],      ['admin' => 2]);
$r->get('/api/admin/builds/agents',            [BuildQueueController::class, 'listAgents'],   ['admin' => 2]);
$r->post('/api/admin/builds/agents',           [BuildQueueController::class, 'registerAgent'],['admin' => 3]);
$r->delete('/api/admin/builds/agents/{id}',    [BuildQueueController::class, 'revokeAgent'],  ['admin' => 3]);
$r->post('/api/admin/builds/agents/{id}/rotate-key', [BuildQueueController::class, 'rotateAgentKey'], ['admin' => 3]);
$r->get('/api/admin/builds/{id}',              [BuildQueueController::class, 'show'],         ['admin' => 2]);
$r->get('/api/admin/builds/{id}/artifacts',    [BuildQueueController::class, 'artifacts'],    ['admin' => 2]);
$r->post('/api/admin/builds/{id}/cancel',      [BuildQueueController::class, 'cancel'],       ['admin' => 2]);
$r->post('/api/admin/builds/{id}/retry',       [BuildQueueController::class, 'retry'],        ['admin' => 2]);
$r->post('/api/admin/builds/{id}/publish',     [BuildQueueController::class, 'publish'],      ['admin' => 2]);

return $r;
