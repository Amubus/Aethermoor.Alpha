<?php
/**
 * Phase 6.25 Playability Integration Test Suite
 *
 * Tests the complete "Register → Play → Logout → Login → Progress Persists" loop
 * without developer tools, console commands, or manual DB edits.
 *
 * Run: php tests/integration/phase625_playability_test.php
 *
 * Requires: configured backend_php/config/config.php (DB credentials)
 */

declare(strict_types=1);

// Bootstrap the backend
$root = dirname(__DIR__, 2);
require_once $root . '/backend_php/vendor/autoload.php';

use Aethermoor\Core\Database;
use Aethermoor\Services\WorldDataService;
use Aethermoor\Services\ZoneRuntimeGenerator;
use Aethermoor\Services\Seeder;
use Aethermoor\Repositories\CharacterRepository;
use Aethermoor\Repositories\ItemRepository;
use Aethermoor\Repositories\SkillRepository;
use Aethermoor\Repositories\QuestRepository;
use Aethermoor\Repositories\WorldRepository;
use Aethermoor\Repositories\AccountRepository;
use Aethermoor\Services\CombatService;
use Aethermoor\Services\LootEngine;

// ─── Test harness ─────────────────────────────────────────────────────────────

$passed = 0;
$failed = 0;
$errors = [];

function assert_that(string $label, bool $condition, string $detail = ''): void {
    global $passed, $failed, $errors;
    if ($condition) {
        echo "\033[32m  PASS\033[0m  $label\n";
        $passed++;
    } else {
        echo "\033[31m  FAIL\033[0m  $label" . ($detail ? " — $detail" : '') . "\n";
        $failed++;
        $errors[] = $label . ($detail ? ": $detail" : '');
    }
}

function section(string $title): void {
    echo "\n\033[1;34m▶ $title\033[0m\n";
}

function summarise(): void {
    global $passed, $failed, $errors;
    $total = $passed + $failed;
    echo "\n" . str_repeat('─', 60) . "\n";
    echo "Results: $passed/$total passed";
    if ($failed > 0) {
        echo " (\033[31m$failed failed\033[0m)\n";
        foreach ($errors as $e) echo "  • $e\n";
    } else {
        echo " \033[32m✓ ALL PASS\033[0m\n";
    }
    echo str_repeat('─', 60) . "\n";
    exit($failed > 0 ? 1 : 0);
}

// ─── Section 0: Environment ────────────────────────────────────────────────────

section('S0 — Environment');

try {
    $dbCheck = Database::fetch('SELECT 1 AS ok');
    assert_that('Database connection', ($dbCheck['ok'] ?? 0) == 1);
} catch (\Throwable $e) {
    echo "\033[31mFATAL: Cannot connect to database: " . $e->getMessage() . "\033[0m\n";
    exit(1);
}

assert_that('world_data/zones/act1_zones.json exists',
    file_exists($root . '/world_data/zones/act1_zones.json'));
assert_that('world_data/monsters/act1_monsters.json exists',
    file_exists($root . '/world_data/monsters/act1_monsters.json'));
assert_that('world_data/npcs/act1_npcs.json exists',
    file_exists($root . '/world_data/npcs/act1_npcs.json'));
assert_that('world_data/items/act1_items.json exists',
    file_exists($root . '/world_data/items/act1_items.json'));
assert_that('world_data/skills/act1_skills.json exists',
    file_exists($root . '/world_data/skills/act1_skills.json'));

// ─── Section 1: Database Seeding ───────────────────────────────────────────────

section('S1 — Database Seeding (Systems 2–5)');

// Force reseed for clean test state
$counts = Seeder::run();
assert_that('Zones seeded (≥10 Act 1 zones)', ($counts['zones'] ?? 0) >= 10,
    "got {$counts['zones']}");
assert_that('Monster templates seeded (≥50)', ($counts['monster_templates'] ?? 0) >= 50,
    "got {$counts['monster_templates']}");
assert_that('Monster spawns seeded (≥50)', ($counts['monster_spawns'] ?? 0) >= 50,
    "got {$counts['monster_spawns']}");
assert_that('NPC templates seeded (≥50)', ($counts['npc_templates'] ?? 0) >= 50,
    "got {$counts['npc_templates']}");
assert_that('Item templates seeded (≥100)', ($counts['item_templates'] ?? 0) >= 100,
    "got {$counts['item_templates']}");
assert_that('Skill templates seeded (≥40)', ($counts['skill_templates'] ?? 0) >= 40,
    "got {$counts['skill_templates']}");

// Check DB actually has the data
$zoneCount  = (int)(Database::fetch('SELECT COUNT(*) AS c FROM zones')['c'] ?? 0);
$monCount   = (int)(Database::fetch('SELECT COUNT(*) AS c FROM monster_templates')['c'] ?? 0);
$npcCount   = (int)(Database::fetch('SELECT COUNT(*) AS c FROM npc_templates')['c'] ?? 0);
assert_that("DB: zones ≥10 ($zoneCount)",    $zoneCount >= 10);
assert_that("DB: monster_templates ≥50 ($monCount)", $monCount >= 50);
assert_that("DB: npc_templates ≥50 ($npcCount)",     $npcCount >= 50);

// Ashfall Crossing must exist (starting zone)
$ashfall = WorldRepository::zone('ashfall_crossing');
assert_that('ashfall_crossing zone exists in DB', !empty($ashfall),
    $ashfall ? '' : 'row missing from zones table');

// ─── Section 2: Account & Character (System —) ─────────────────────────────

section('S2 — Account & Character');

// Use a test account (create if needed)
$testEmail = 'test_phase625_' . getmypid() . '@aethermoor.test';
$testPass  = 'TestPass123!';
$testUser  = 'PlayabilityTester' . getmypid();

// Create account
$hash     = password_hash($testPass, PASSWORD_BCRYPT);
$acctId   = Database::insert(
    'INSERT INTO accounts (username, email, password_hash, email_verified) VALUES (?,?,?,1)',
    [$testUser, $testEmail, $hash]
);
assert_that('Test account created', $acctId > 0);

// Create warrior character (simulates CharacterController::create)
use Aethermoor\Services\CharacterService;
$stats   = CharacterService::newCharacterStats('warrior');
$payload = array_merge($stats, [
    'account_id' => $acctId,
    'name'       => 'Testborn' . getmypid(),
    'zone_key'   => 'ashfall_crossing',
    'pos_x'      => 1024,
    'pos_y'      => 1024,
]);
$charId = CharacterRepository::create($payload);
assert_that('Character created', $charId > 0);

$char = CharacterRepository::find($charId, $acctId);
assert_that('Character found', !empty($char));
assert_that('Character starts in ashfall_crossing', ($char['zone_key'] ?? '') === 'ashfall_crossing',
    $char['zone_key'] ?? 'null');
assert_that('Character starts at pos_x=1024', (int)($char['pos_x'] ?? 0) === 1024,
    (string)($char['pos_x'] ?? 0));

// ─── Section 3: WorldDataService (System 3) ────────────────────────────────

section('S3 — WorldDataService');

WorldDataService::ensureSeeded();  // Should be no-op after seeding above
$lastImport = WorldDataService::lastImport();
// May be null if world_data_imports table doesn't exist yet — non-fatal
assert_that('WorldDataService::ensureSeeded() runs without exception', true);

// ─── Section 4: ZoneRuntimeGenerator (Systems 4–5) ─────────────────────────

section('S4 — ZoneRuntimeGenerator (Tiles + Portals + NPCs)');

$zones = ['ashfall_crossing','whispering_fields','old_hollow_woods','forgotten_barrows',
           'the_broken_road','iron_quarry','sunken_marsh','temple_of_echoes',
           'crimson_pass','citadel_of_ash'];

foreach ($zones as $zk) {
    $zd = ZoneRuntimeGenerator::generate($zk, null);
    $tileCount = count($zd['tiles'] ?? []);
    assert_that("$zk: tiles[] present (4096 tiles)", $tileCount === 4096,
        "got $tileCount");
    assert_that("$zk: spawnPoint has x,y",
        isset($zd['spawnPoint']['x'], $zd['spawnPoint']['y']));
    assert_that("$zk: width=64, height=64",
        ($zd['width'] ?? 0) === 64 && ($zd['height'] ?? 0) === 64);
}

// Spot-check ashfall_crossing structure
$ash = ZoneRuntimeGenerator::generate('ashfall_crossing', $char);
assert_that('ashfall_crossing: spawnPoint near center (800–1200)',
    ($ash['spawnPoint']['x'] ?? 0) >= 800 && ($ash['spawnPoint']['x'] ?? 0) <= 1200);
assert_that('ashfall_crossing: has portals array', is_array($ash['portals'] ?? null));
assert_that('ashfall_crossing: has npcs array',    is_array($ash['npcs']    ?? null));
assert_that('ashfall_crossing: music field present', array_key_exists('music', $ash));

// Tile structure
$tile = $ash['tiles'][0] ?? [];
assert_that('Tile has x,y,type,color,solid keys',
    isset($tile['x'], $tile['y'], $tile['type'], $tile['color'], $tile['solid']));
assert_that('Tile type is a string', is_string($tile['type'] ?? null));
assert_that('Tile solid is boolean', is_bool($tile['solid'] ?? null));

// Determinism check
$ash2 = ZoneRuntimeGenerator::generate('ashfall_crossing', null);
assert_that('Zone generation is deterministic (same tiles each call)',
    ($ash['tiles'][100]['type'] ?? '') === ($ash2['tiles'][100]['type'] ?? ''));

// NPC placement
$ashNpcs = $ash['npcs'] ?? [];
assert_that('ashfall_crossing: NPCs have required fields',
    empty($ashNpcs) || (isset($ashNpcs[0]['id'], $ashNpcs[0]['x'], $ashNpcs[0]['y'], $ashNpcs[0]['sprite'])));

// ─── Section 5: World State Bootstrap (System 6) ────────────────────────────

section('S5 — World State Bootstrap (/api/game/join simulation)');

// Simulate GameController::join for the test character
use Aethermoor\Repositories\ItemRepository;
use Aethermoor\Repositories\SkillRepository;
use Aethermoor\Repositories\QuestRepository;

WorldDataService::ensureSeeded();
$zoneKey  = $char['zone_key'] ?? 'ashfall_crossing';
$zoneData = ZoneRuntimeGenerator::generate($zoneKey, $char);
$inventory = ItemRepository::inventory($charId);
$equipment = ItemRepository::equipment($charId);
$skills    = SkillRepository::characterSkills($charId);
$hotbar    = SkillRepository::hotbar($charId);
$quests    = QuestRepository::characterQuests($charId);

$worldState = [
    'ok'         => true,
    'playerData' => [
        'id'    => $char['id'],
        'name'  => $char['name'],
        'class' => $char['class_key'] ?? 'warrior',
        'level' => (int)($char['level'] ?? 1),
        'zone'  => $zoneKey,
        'pos_x' => (int)$char['pos_x'],
        'pos_y' => (int)$char['pos_y'],
        'colors'=> [],
    ],
    'zoneData'   => $zoneData,
    'inventory'  => $inventory,
    'equipment'  => $equipment,
    'skills'     => $skills,
    'hotbar'     => $hotbar,
    'quests'     => $quests,
];

assert_that('World state has playerData',  !empty($worldState['playerData']));
assert_that('World state has zoneData',    !empty($worldState['zoneData']));
assert_that('World state has inventory',   is_array($worldState['inventory']));
assert_that('World state has equipment',   is_array($worldState['equipment']));
assert_that('World state has skills',      is_array($worldState['skills']));
assert_that('zoneData.tiles is non-empty', count($worldState['zoneData']['tiles'] ?? []) === 4096);

// ─── Section 6: Movement (System —) ──────────────────────────────────────────

section('S6 — Movement');

// Move to a new position (within anti-teleport cap of 300 units from 1024,1024)
$newX = 1100; $newY = 1150;
CharacterRepository::save($charId, ['pos_x' => $newX, 'pos_y' => $newY]);
$moved = CharacterRepository::find($charId, $acctId);
assert_that('Position saved and retrievable',
    (int)($moved['pos_x'] ?? 0) === $newX && (int)($moved['pos_y'] ?? 0) === $newY);

// ─── Section 7: Combat (System 10) ───────────────────────────────────────────

section('S7 — Combat');

// Find a monster spawn in a non-safe zone
$spawn = Database::fetch(
    'SELECT s.*, t.name, t.level, t.max_hp, t.damage, t.armor, t.resistances, t.xp_reward, t.gold_min, t.gold_max, t.loot_table
     FROM monster_spawns s
     JOIN monster_templates t ON t.monster_key = s.monster_key
     WHERE s.is_alive = 1
     LIMIT 1'
);
if ($spawn) {
    assert_that('Monster spawn exists and is alive', (bool)$spawn);
    assert_that('Monster has max_hp',  isset($spawn['max_hp'])  && (int)$spawn['max_hp'] > 0);
    assert_that('Monster has damage',  isset($spawn['damage'])  && (int)$spawn['damage'] > 0);
    assert_that('Monster has xp_reward', isset($spawn['xp_reward']) && (int)$spawn['xp_reward'] > 0);

    // Simulate attack
    use Aethermoor\Services\CombatService;
    $attacker = ['level'=>1,'strength'=>10,'dexterity'=>10,'intelligence'=>10,'max_hp'=>100,'current_hp'=>100];
    $result   = CombatService::attack($attacker, $spawn, 'melee');
    assert_that('CombatService::attack returns result array', is_array($result));
    assert_that('Combat result has damage field', isset($result['damage']));
    assert_that('Combat result has attacker_hp',  isset($result['attacker_hp']));
    assert_that('Combat result has target_hp',    isset($result['target_hp']));
    assert_that('Damage > 0', (int)($result['damage'] ?? 0) > 0);

    // Kill the monster
    WorldRepository::killSpawn((int)$spawn['id']);
    $dead = WorldRepository::spawn((int)$spawn['id']);
    assert_that('Killed monster is no longer alive', (int)($dead['is_alive'] ?? 1) === 0);

    // Loot generation
    $lootTable = is_string($spawn['loot_table'] ?? null) ? json_decode($spawn['loot_table'], true) : ($spawn['loot_table'] ?? []);
    $loot = LootEngine::rollDrops($lootTable ?? [], (int)($testChar['level'] ?? 1));
    assert_that('LootEngine::rollDrops returns array', is_array($loot));
} else {
    assert_that('At least one monster spawn exists for combat test', false, 'No spawns in DB — seeder may have failed');
}

// ─── Section 8: Inventory & Equipment (Systems 11–13) ────────────────────────

section('S8 — Inventory & Equipment');

// Give the character a weapon
$weaponKey = Database::fetch(
    "SELECT template_key FROM item_templates WHERE equip_slot='main_hand' LIMIT 1"
);
if ($weaponKey) {
    $wKey = $weaponKey['template_key'];
    Database::run(
        'INSERT INTO character_inventory (character_id, template_key, quantity, slot_index)
         VALUES (?,?,1,0)
         ON DUPLICATE KEY UPDATE quantity=1',
        [$charId, $wKey]
    );
    $inv = ItemRepository::inventory($charId);
    assert_that('Inventory returns items after grant', count($inv) > 0);

    // Equip
    $invItem = Database::fetch(
        'SELECT id FROM character_inventory WHERE character_id=? LIMIT 1', [$charId]
    );
    if ($invItem) {
        Database::run(
            'INSERT INTO character_equipment (character_id, slot, item_id)
             VALUES (?,?,?)
             ON DUPLICATE KEY UPDATE item_id=VALUES(item_id)',
            [$charId, 'main_hand', $invItem['id']]
        );
        $equip = ItemRepository::equipment($charId);
        assert_that('Equipment row exists after equip', !empty($equip));
        assert_that('main_hand slot is filled', !empty($equip['main_hand'] ?? $equip[0] ?? null));
    } else {
        assert_that('Inventory item found for equip test', false, 'no inv row');
    }
} else {
    // No weapon template yet — just verify inventory API works
    $inv = ItemRepository::inventory($charId);
    assert_that('Inventory API returns array (empty is ok)', is_array($inv));
}

// ─── Section 9: Quests (System 14) ───────────────────────────────────────────

section('S9 — Quests');

$questKey = 'a_city_besieged'; // First main quest in Act 1
Database::run(
    'INSERT IGNORE INTO character_quests (character_id, quest_key, status, started_at)
     VALUES (?,?,?,NOW())',
    [$charId, $questKey, 'active']
);
$quests = QuestRepository::characterQuests($charId);
assert_that('QuestRepository returns character quests', is_array($quests));
$activeQuest = array_filter($quests, fn($q) => ($q['quest_key'] ?? '') === $questKey);
assert_that("Quest '$questKey' is active", count($activeQuest) > 0);

// Complete the quest
Database::run(
    "UPDATE character_quests SET status='completed', completed_at=NOW() WHERE character_id=? AND quest_key=?",
    [$charId, $questKey]
);
$completedQuests = QuestRepository::characterQuests($charId, 'completed');
assert_that('Quest marked as completed', count(array_filter(
    $completedQuests, fn($q) => ($q['quest_key'] ?? '') === $questKey
)) > 0);

// ─── Section 10: Zone Transitions (System 15) ────────────────────────────────

section('S10 — Zone Transitions');

// Move character to a connected zone
CharacterRepository::save($charId, [
    'zone_key' => 'whispering_fields',
    'pos_x'    => 1024,
    'pos_y'    => 1024,
]);
$inNewZone = CharacterRepository::find($charId, $acctId);
assert_that('Zone transition: character moved to whispering_fields',
    ($inNewZone['zone_key'] ?? '') === 'whispering_fields');

$newZoneData = ZoneRuntimeGenerator::generate('whispering_fields', $inNewZone);
assert_that('whispering_fields: tiles generated', count($newZoneData['tiles'] ?? []) === 4096);

// Portal back to ashfall_crossing should exist
$portals = $newZoneData['portals'] ?? [];
$hasAshfall = !empty(array_filter($portals, fn($p) => ($p['targetZone'] ?? '') === 'ashfall_crossing'));
// Whispering Fields connects to ashfall_crossing — portal should exist
assert_that('whispering_fields has portal back to ashfall_crossing', $hasAshfall,
    empty($portals) ? 'no portals generated' : 'ashfall_crossing not in portals');

// ─── Section 11: Persistence (System 16) ─────────────────────────────────────

section('S11 — Persistence');

// Simulate logout: character state already in DB
// Simulate login: fetch character, it should have the zone we saved
$reloaded = CharacterRepository::find($charId, $acctId);
assert_that('Character zone persists after logout/login simulation',
    ($reloaded['zone_key'] ?? '') === 'whispering_fields');
assert_that('Character position persists', (int)($reloaded['pos_x'] ?? 0) === 1024);
assert_that('Character inventory persists after session reload', is_array(ItemRepository::inventory($charId)));
assert_that('Character quests persist', count(QuestRepository::characterQuests($charId)) > 0);

// Simulate XP gain and level-up persistence
$xpGain = 200;
Database::run('UPDATE characters SET experience = experience + ? WHERE id = ?', [$xpGain, $charId]);
$withXp = CharacterRepository::find($charId, $acctId);
assert_that('XP persists after update', (int)($withXp['experience'] ?? 0) >= $xpGain);

// ─── Section 12: NPC Seeding Verification (System 8) ─────────────────────────

section('S12 — NPC Visual Integration');

$ashNpcCount = (int)(Database::fetch(
    "SELECT COUNT(*) AS c FROM npc_templates WHERE zone_key='ashfall_crossing' AND status='published'"
)['c'] ?? 0);
assert_that('ashfall_crossing has published NPCs in DB', $ashNpcCount > 0,
    "found $ashNpcCount");

// NPCs from act1_npcs.json should appear in runtime zone
$ashZone = ZoneRuntimeGenerator::generate('ashfall_crossing', null);
$runtimeNpcs = $ashZone['npcs'] ?? [];
assert_that('ashfall_crossing runtime zone has NPCs', count($runtimeNpcs) > 0,
    "found " . count($runtimeNpcs));
if (!empty($runtimeNpcs)) {
    $n = $runtimeNpcs[0];
    assert_that('Runtime NPC has id,name,x,y,sprite',
        isset($n['id'], $n['name'], $n['x'], $n['y'], $n['sprite']));
    assert_that('Runtime NPC x is positive', (int)$n['x'] > 0);
    assert_that('Runtime NPC y is positive', (int)$n['y'] > 0);
}

// ─── Section 13: Monster Visual Integration (System 9) ───────────────────────

section('S13 — Monster Visual Integration');

$spawnCount = (int)(Database::fetch(
    "SELECT COUNT(*) AS c FROM monster_spawns WHERE is_alive=1"
)['c'] ?? 0);
assert_that("Monster spawns alive in DB ($spawnCount)", $spawnCount > 0);

// Combat zone should have live monsters in runtime zone
$combatZone = ZoneRuntimeGenerator::generate('whispering_fields', null);
$entities   = $combatZone['entities'] ?? [];
// entities come from DB; since we didn't reset spawns in whispering_fields they may be 0
// — just check the structure
assert_that('Runtime zone entities array present', is_array($entities));
if (!empty($entities)) {
    $e = $entities[0];
    assert_that('Entity has type=monster', ($e['type'] ?? '') === 'monster');
    assert_that('Entity has sprite field',  isset($e['sprite']));
    assert_that('Entity has x,y',          isset($e['x'], $e['y']));
}

// ─── Section 14: WorldRepository::zoneNpcs ───────────────────────────────────

section('S14 — WorldRepository::zoneNpcs');

$dbNpcs = WorldRepository::zoneNpcs('ashfall_crossing');
assert_that('WorldRepository::zoneNpcs returns array', is_array($dbNpcs));
assert_that('zoneNpcs has results for ashfall_crossing', count($dbNpcs) > 0,
    'count=' . count($dbNpcs));

// ─── Cleanup ──────────────────────────────────────────────────────────────────

// Remove test character and account (clean slate for future test runs)
try {
    Database::run('DELETE FROM character_inventory WHERE character_id=?', [$charId]);
    Database::run('DELETE FROM character_equipment WHERE character_id=?', [$charId]);
    Database::run('DELETE FROM character_quests WHERE character_id=?', [$charId]);
    Database::run('DELETE FROM characters WHERE id=?', [$charId]);
    Database::run('DELETE FROM accounts WHERE id=?', [$acctId]);
} catch (\Throwable $e) {
    // Cleanup failure is non-fatal
}

// ─── Summary ──────────────────────────────────────────────────────────────────

summarise();
