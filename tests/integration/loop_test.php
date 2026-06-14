<?php
/**
 * Aethermoor — playable-loop integration test (Phase 1.5).
 * Drives the FULL loop over the real HTTP API and asserts persistence against the
 * real database. Repeatable; runs N fresh-account playthroughs.
 *
 * Prereqraw: API server running + installed DB + config.php present.
 *   php -c <ini> -S 127.0.0.1:8099 backend_php/public/index.php   (in another shell)
 *   php -c <ini> tests/integration/loop_test.php [rounds] [BASE_URL]
 *
 * Exit 0 = all assertions pass.
 */

declare(strict_types=1);

require dirname(__DIR__, 2) . '/backend_php/src/Core/Bootstrap.php';
\Aethermoor\Core\Bootstrap::init();
use Aethermoor\Core\Database;

$BASE   = $argv[2] ?? (getenv('BASE_URL') ?: 'http://127.0.0.1:8099');
$ROUNDS = (int)($argv[1] ?? 3);

$pass = 0; $fail = 0; $failed = [];
function check(bool $cond, string $name): bool {
    global $pass, $fail, $failed;
    if ($cond) { $pass++; echo "    PASS  $name\n"; }
    else { $fail++; $failed[] = $name; echo "    FAIL  $name\n"; }
    return $cond;
}

function api(string $method, string $path, ?array $body = null, ?string $token = null): array {
    global $BASE;
    $headers = ["Content-Type: application/json", "Accept: application/json"];
    if ($token) { $headers[] = "Authorization: Bearer $token"; }
    $opts = ['http' => [
        'method' => $method,
        'header' => implode("\r\n", $headers),
        'ignore_errors' => true,
        'timeout' => 20,
    ]];
    if ($body !== null) { $opts['http']['content'] = json_encode($body); }
    $raw = @file_get_contents($BASE . $path, false, stream_context_create($opts));
    $code = 0;
    foreach (($http_response_header ?? []) as $h) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) { $code = (int)$m[1]; }
    }
    return ['code' => $code, 'body' => json_decode((string)$raw, true), 'raw' => $raw];
}

echo "=== Aethermoor Playable-Loop Integration Test ===\n";
echo "Base URL: $BASE | Rounds: $ROUNDS\n";

$summary = [];

for ($round = 1; $round <= $ROUNDS; $round++) {
    echo "\n----- Playthrough #$round -----\n";
    $uname = 'tester_' . substr(md5(uniqid('', true)), 0, 10);
    $email = $uname . '@aethermoor.test';
    $pw = 'LoopPass123';

    // 1. Register
    $r = api('POST', '/api/auth/register', ['username' => $uname, 'email' => $email, 'password' => $pw]);
    check($r['code'] === 201 && !empty($r['body']['data']['token']), 'register returns 201 + token');
    $token = $r['body']['data']['token'] ?? null;

    // DB: account row exists
    $acc = Database::fetch('SELECT * FROM accounts WHERE username = ?', [$uname]);
    check($acc !== null, 'account persisted in DB');

    // 2. Login (fresh token)
    $r = api('POST', '/api/auth/login', ['username' => $uname, 'password' => $pw]);
    check($r['code'] === 200 && !empty($r['body']['data']['token']), 'login returns token');
    $token = $r['body']['data']['token'];

    // audit log captured login
    $auditLogin = Database::fetch("SELECT COUNT(*) c FROM audit_logs WHERE action='account.login' AND actor_id=?", [(int)$acc['id']]);
    check(((int)($auditLogin['c'] ?? 0)) >= 1, 'audit_logs records login');

    // 3. Create character (discover a valid class if 'warrior' is rejected)
    $r = api('POST', '/api/characters', ['name' => 'Hero' . substr($uname, 7), 'class' => 'warrior'], $token);
    if ($r['code'] === 422 && !empty($r['body']['error']['available'])) {
        $cls = $r['body']['error']['available'][0];
        $r = api('POST', '/api/characters', ['name' => 'Hero' . substr($uname, 7), 'class' => $cls], $token);
    }
    check($r['code'] === 201 && !empty($r['body']['data']['character']['id']), 'character created');
    $char = $r['body']['data']['character'];
    $cid = (int)$char['id'];
    $startLevel = (int)$char['level'];

    // DB: character persisted
    check(Database::fetch('SELECT id FROM characters WHERE id=? AND account_id=?', [$cid, (int)$acc['id']]) !== null,
        'character persisted in DB (owned)');

    // 4. Enter world
    $r = api('POST', '/api/world/zone/load', ['character_id' => $cid], $token);
    check($r['code'] === 200 && !empty($r['body']['data']['monsters']), 'zone load returns living monsters');

    // World reset helper (test isolation): revive all spawns in a zone so repeated
    // playthroughs are independent and killable targets are available. This only
    // resets live world STATE (not content/design).
    $resetZone = function (string $zoneKey): void {
        Database::run(
            'UPDATE monster_spawns s JOIN monster_templates t ON t.monster_key = s.monster_key
             SET s.is_alive = 1, s.current_hp = t.max_hp, s.respawn_at = NULL
             WHERE s.zone_key = ?',
            [$zoneKey]
        );
    };
    $zoneKey = $after['zone'] ?? ($char['zone'] ?? 'whispering_woods');
    $resetZone($zoneKey);

    // 5. Kill loop — like a real player, target the weakest reachable monster.
    $kills = 0; $loot = 0; $levelUps = 0; $attacks = 0; $deaths = 0;
    $cap = 600;
    while ($kills < 10 && $attacks < $cap) {
        $z = api('POST', '/api/world/zone/load', ['character_id' => $cid], $token);
        $monsters = $z['body']['data']['monsters'] ?? [];
        // Keep only monsters a fresh character can plausibly defeat; refill if none.
        $charLevel = (int)(api('GET', "/api/characters/$cid", null, $token)['body']['data']['character']['level'] ?? 1);
        $killable = array_filter($monsters, fn($m) => (int)$m['level'] <= $charLevel + 3);
        if (!$killable) { $resetZone($zoneKey); continue; }
        usort($killable, fn($a, $b) => [$a['level'], $a['hp']] <=> [$b['level'], $b['hp']]);
        $spawnId = (int)array_values($killable)[0]['spawn_id'];
        // attack this spawn until it dies or we die
        $guard = 0;
        while ($guard++ < 60) {
            $attacks++;
            $a = api('POST', '/api/combat/attack', ['character_id' => $cid, 'spawn_id' => $spawnId], $token);
            $data = $a['body']['data'] ?? [];
            if (isset($data['kill'])) {
                $kills++;
                $loot += count($data['kill']['loot'] ?? []);
                $levelUps += (int)($data['kill']['levels_gained'] ?? 0);
                break;
            }
            if (!empty($data['monster_attack']['player_died'])) {
                $deaths++;
                api('POST', '/api/combat/respawn', ['character_id' => $cid], $token);
                break;
            }
            if ($a['code'] !== 200) { break; }
        }
    }
    check($kills >= 10, "killed 10 monsters (got $kills in $attacks attacks, $deaths deaths)");

    // 6. XP / level / gold persisted
    $after = api('GET', "/api/characters/$cid", null, $token)['body']['data']['character'] ?? [];
    check(((int)$after['experience'] > 0) || ((int)$after['level'] > $startLevel), 'gained experience');
    check((int)$after['gold'] > 0, "gained gold ({$after['gold']})");
    $dbChar = Database::fetch('SELECT level, experience, gold FROM characters WHERE id=?', [$cid]);
    check((int)$dbChar['gold'] === (int)$after['gold'], 'gold matches DB');

    // 7. Loot + equip. Use organic loot if an equippable dropped; else seed a
    //    deterministic equippable fixture so equip mechanics are always exercised.
    $inv = api('GET', "/api/characters/$cid/inventory", null, $token)['body']['data'] ?? [];
    check(is_array($inv['inventory'] ?? null), 'inventory endpoint returns list');
    $equipItemId = null;
    foreach (($inv['inventory'] ?? []) as $it) {
        if (!empty($it['equip_slot'])) { $equipItemId = (int)$it['item_id']; break; }
    }
    if ($equipItemId === null) {
        // deterministic fixture: give the character a known level-appropriate
        // equippable item (test setup) so equip mechanics are always exercised.
        $tpl = Database::fetch(
            "SELECT template_key FROM item_templates
             WHERE equip_slot='main_hand' AND level_req <= ? ORDER BY level_req LIMIT 1",
            [max(1, (int)$after['level'])]
        );
        if ($tpl) {
            $iid = \Aethermoor\Repositories\ItemRepository::createInstance($tpl['template_key'], $cid);
            \Aethermoor\Repositories\ItemRepository::addToInventory($cid, $iid);
            $equipItemId = $iid;
        }
    }
    check($equipItemId !== null, 'have an equippable item (looted or fixtured)');

    if ($equipItemId) {
        $eq = api('POST', '/api/inventory/equip', ['character_id' => $cid, 'item_id' => $equipItemId], $token);
        check($eq['code'] === 200, 'equip succeeds');
        $equipped = Database::fetch('SELECT item_id FROM equipment WHERE character_id=? AND item_id=?', [$cid, $equipItemId]);
        check($equipped !== null, 'equipped item persisted in equipment table');
        $stillInBag = Database::fetch('SELECT 1 FROM inventory WHERE character_id=? AND item_id=?', [$cid, $equipItemId]);
        check($stillInBag === null, 'equipped item removed from inventory');
    }

    // 8. Logout -> token revoked
    api('POST', '/api/auth/logout', null, $token);
    $meAfterLogout = api('GET', '/api/auth/me', null, $token);
    check($meAfterLogout['code'] === 401, 'token revoked after logout');

    // 9. Login again -> progress persisted
    $r = api('POST', '/api/auth/login', ['username' => $uname, 'password' => $pw]);
    $token2 = $r['body']['data']['token'] ?? null;
    check($token2 !== null && $token2 !== $token, 're-login issues new token');
    $reload = api('GET', "/api/characters/$cid", null, $token2)['body']['data']['character'] ?? [];
    check((int)$reload['level'] === (int)$after['level']
        && (int)$reload['experience'] === (int)$after['experience']
        && (int)$reload['gold'] === (int)$after['gold'], 'character progress persisted across re-login');

    $summary[] = [
        'round' => $round, 'kills' => $kills, 'attacks' => $attacks, 'deaths' => $deaths,
        'loot' => $loot, 'level_ups' => $levelUps,
        'final_level' => (int)$reload['level'], 'final_xp' => (int)$reload['experience'], 'final_gold' => (int)$reload['gold'],
    ];
}

echo "\n================ SUMMARY ================\n";
foreach ($summary as $s) {
    echo sprintf("Round %d: kills=%d attacks=%d deaths=%d loot=%d levelUps=%d -> L%d xp=%d gold=%d\n",
        $s['round'], $s['kills'], $s['attacks'], $s['deaths'], $s['loot'], $s['level_ups'],
        $s['final_level'], $s['final_xp'], $s['final_gold']);
}
echo str_repeat('=', 40) . "\n";
echo "RESULT: $pass passed, $fail failed\n";
if ($failed) { echo "Failures:\n  - " . implode("\n  - ", $failed) . "\n"; }
exit($fail === 0 ? 0 : 1);
