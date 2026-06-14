/**
 * Aethermoor — frontend API client integration test (Phase 1.5 Task 5).
 * Runs the ACTUAL browser client (frontend/js/api_client.js) under Node against
 * the live API to verify the frontend↔/api/* integration end-to-end:
 *   login -> character select/create -> world entry -> combat -> loot ->
 *   inventory -> equip -> logout -> reconnect (persistence).
 *
 *   node tests/integration/frontend_client_test.js [BASE_URL]
 * Exit 0 = all pass. Requires the API server running.
 */
const { AethermoorAPI } = require('../../frontend/js/api_client.js');

const BASE = process.argv[2] || 'http://127.0.0.1:8099';
let pass = 0, fail = 0; const failed = [];
function check(cond, name) { if (cond) { pass++; console.log('  PASS  ' + name); } else { fail++; failed.push(name); console.log('  FAIL  ' + name); } }

(async () => {
  console.log('=== Frontend Client Integration (Node, real api_client.js) ===');
  console.log('Base:', BASE, '\n');
  const api = new AethermoorAPI(BASE);
  const u = 'fe_' + Math.random().toString(36).slice(2, 10);

  // Register + login (client stores token internally)
  await api.register(u, u + '@a.test', 'WebPass123');
  check(api.isLoggedIn(), 'client logged in after register');
  await api.login(u, 'WebPass123');
  check(!!api.token, 'login set a token');
  const me = await api.me();
  check(me.username === u, 'me() returns the account');

  // Character select/create
  let ch;
  try { ch = await api.createCharacter('Fe' + Math.floor(Math.random() * 9999), 'warrior'); }
  catch (e) { ch = await api.createCharacter('Fe' + Math.floor(Math.random() * 9999), e.available[0]); }
  check(!!ch.id, 'character created');
  const list = await api.listCharacters();
  check(list.some(c => c.id === ch.id), 'character appears in list (character select)');

  // World entry
  const zone = await api.loadZone(ch.id);
  check(Array.isArray(zone.monsters), 'world entry returns monsters (polling source)');

  // Combat + loot (target weakest; refill via API respawn fallback not needed locally)
  let kills = 0, guard = 0, level = ch.level;
  while (kills < 5 && guard++ < 200) {
    const z = await api.loadZone(ch.id);
    const killable = (z.monsters || []).filter(m => m.level <= level + 3).sort((a, b) => a.level - b.level || a.hp - b.hp);
    if (!killable.length) break;
    const r = await api.attack(ch.id, killable[0].spawn_id);
    if (r.kill) { kills++; }
    else if (r.monster_attack && r.monster_attack.player_died) { await api.respawn(ch.id); }
    const c = await api.getCharacter(ch.id); level = c.level;
  }
  check(kills >= 5, 'combat loop produced kills (got ' + kills + ')');

  // Inventory + equip
  const inv = await api.getInventory(ch.id);
  check(Array.isArray(inv.inventory), 'inventory retrievable');
  const eq = inv.inventory.find(i => i.equip_slot);
  if (eq) {
    await api.equip(ch.id, eq.item_id);
    const after = await api.getInventory(ch.id);
    check(after.equipment.some(e => e.item_id === eq.item_id), 'equipped item via client');
  } else {
    console.log('  NOTE  no equippable loot this run (equip path covered by loop_test.php fixture)');
  }

  // Logout -> reconnect (persistence)
  const before = await api.getCharacter(ch.id);
  await api.logout();
  let revoked = false;
  try { await api.me(); } catch (e) { revoked = (e.status === 401); }
  check(revoked, 'token revoked after logout');
  await api.login(u, 'WebPass123');
  const reloaded = await api.getCharacter(ch.id);
  check(reloaded.level === before.level && reloaded.experience === before.experience && reloaded.gold === before.gold,
    'progress persisted across reconnect');

  console.log('\n' + '='.repeat(40));
  console.log('RESULT: ' + pass + ' passed, ' + fail + ' failed');
  if (failed.length) console.log('Failures:\n  - ' + failed.join('\n  - '));
  process.exit(fail === 0 ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
