<?php
/**
 * Phase 4 Smoke Test — AI Content Generation Platform
 *
 * Tests all 13 systems end-to-end via HTTP using the Null provider
 * (deterministic stub — never calls any external AI API).
 *
 * Usage:  php tests/integration/phase4_smoke_test.php
 *
 * Requires: dev server running on http://localhost:8000
 *           Admin account (admin/Admin@Test123!) seeded in DB
 */

declare(strict_types=1);

const BASE = 'http://localhost:8000';

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

function req(string $method, string $path, array $data = [], string $token = ''): array
{
    $isBody = in_array($method, ['POST','PUT','PATCH'], true);
    $ctx    = stream_context_create([
        'http' => [
            'method'        => $method,
            'header'        => "Content-Type: application/json\r\n"
                             . ($token ? "Authorization: Bearer $token\r\n" : ''),
            'content'       => $isBody ? json_encode($data) : null,
            'ignore_errors' => true,
            'timeout'       => 30,
        ],
    ]);
    $url  = BASE . $path . (!$isBody && $data ? '?' . http_build_query($data) : '');
    $raw  = @file_get_contents($url, false, $ctx);
    $body = $raw ? (json_decode($raw, true) ?? ['_raw' => $raw]) : [];
    $code = 0;
    foreach ((array)($http_response_header ?? []) as $h) {
        if (preg_match('#HTTP/\S+\s+(\d+)#', $h, $m)) { $code = (int)$m[1]; }
    }
    return [$body, $code];
}

// ─── Test runner ──────────────────────────────────────────────────────────────

$passed = 0; $failed = 0; $total = 0;

function test(string $desc, bool $condition, mixed $debug = null): void
{
    global $passed, $failed, $total;
    $total++;
    if ($condition) {
        echo "  ✓ $desc\n";
        $passed++;
    } else {
        echo "  ✗ $desc\n";
        if ($debug !== null) {
            echo "    DEBUG: " . json_encode($debug, JSON_UNESCAPED_UNICODE) . "\n";
        }
        $failed++;
    }
}

function section(string $title): void
{
    echo "\n[$title]\n";
}

// ─── Login ────────────────────────────────────────────────────────────────────

section('Auth');
[$body, $code] = req('POST', '/api/auth/login', ['username' => 'admin', 'password' => 'Admin@Test123!']);
test('Admin login succeeds', $code === 200 && !empty($body['data']['token']));
$TOKEN = $body['data']['token'] ?? '';
if (empty($TOKEN)) {
    echo "\nFATAL: Cannot get admin token. Aborting.\n";
    exit(1);
}

// ─── System 1: Provider registry ──────────────────────────────────────────────

section('System 1: AI Provider Management');
[$body, $code] = req('GET', '/api/admin/ai/providers', [], $TOKEN);
$d = $body['data'] ?? [];
test('List providers returns 200',           $code === 200);
test('Providers array present',              is_array($d['providers'] ?? null));
$providerKeys = array_column($d['providers'] ?? [], 'provider_key');
test('Null provider present',                in_array('null', $providerKeys, true));
test('OpenAI provider present',              in_array('openai', $providerKeys, true));
test('Anthropic provider present',           in_array('anthropic', $providerKeys, true));
test('Google provider present',              in_array('google', $providerKeys, true));
test('Local provider present',               in_array('local', $providerKeys, true));

// Health check (null provider)
[$body, $code] = req('GET', '/api/admin/ai/providers/null/health', [], $TOKEN);
$d = $body['data'] ?? [];
test('Null provider health check 200',       $code === 200);
test('Null provider is healthy',             ($d['health']['status'] ?? '') === 'healthy');

// Usage stats
[$body, $code] = req('GET', '/api/admin/ai/providers/usage', [], $TOKEN);
$d = $body['data'] ?? [];
test('Usage endpoint returns 200',           $code === 200);
test('Totals array present',                 isset($d['totals']));

// Enable/disable requires admin_level 3
[$body, $code] = req('PUT', '/api/admin/ai/providers/null/enabled', ['enabled' => true], $TOKEN);
test('Enable null provider (superadmin)',     $code === 200);

// ─── System 2: Audit system (implicit — tested via generation) ────────────────
// Full audit trail is validated in generation tests below

// ─── System 3: NPC Generator ─────────────────────────────────────────────────

section('System 3: NPC Generator');
$npcInputs = [
    'race'        => 'human',
    'region'      => 'ironhold',
    'role'        => 'blacksmith',
    'personality' => 'gruff',
    'faction'     => 'Iron Covenant',
    'theme'       => 'war veteran',
    'provider_key'=> 'null',
];
[$body, $code] = req('POST', '/api/admin/ai/generate/npc', $npcInputs, $TOKEN);
$d = $body['data'] ?? [];
test('NPC generation returns 201',           $code === 201, $body);
test('NPC draft created',                    isset($d['draft']['id']));
test('NPC draft status is generated',        ($d['draft']['status'] ?? '') === 'generated');
test('NPC draft has job data',               isset($d['job']['id']));
test('NPC draft has provider info',          ($d['draft']['provider_key'] ?? '') === 'null');
test('NPC draft has inputs snapshot',        is_array($d['draft']['inputs_snapshot'] ?? null));
$npcDraftId = $d['draft']['id'] ?? 0;
test('NPC quality warnings present',         isset($d['draft']['quality_warnings']));

// ─── System 4: Quest Generator ────────────────────────────────────────────────

section('System 4: Quest Generator');
$questInputs = [
    'zone'         => 'ashwood_forest',
    'theme'        => 'betrayal',
    'difficulty'   => 'normal',
    'level_min'    => 3,
    'level_max'    => 7,
    'quest_type'   => 'retrieval',
    'chain_length' => 1,
    'provider_key' => 'null',
];
[$body, $code] = req('POST', '/api/admin/ai/generate/quest', $questInputs, $TOKEN);
$d = $body['data'] ?? [];
test('Quest generation returns 201',         $code === 201, $body);
test('Quest draft created',                  isset($d['draft']['id']));
test('Quest draft status is generated',      ($d['draft']['status'] ?? '') === 'generated');
$questDraftId = $d['draft']['id'] ?? 0;

// ─── System 5: Item Generator ─────────────────────────────────────────────────

section('System 5: Item Generator');
$itemInputs = [
    'type'         => 'weapon',
    'level'        => 10,
    'theme'        => 'dark enchanted',
    'rarity'       => 'magic',
    'class'        => 'warrior',
    'damage_style' => 'melee_physical',
    'provider_key' => 'null',
];
[$body, $code] = req('POST', '/api/admin/ai/generate/item', $itemInputs, $TOKEN);
$d = $body['data'] ?? [];
test('Item generation returns 201',          $code === 201, $body);
test('Item draft created',                   isset($d['draft']['id']));
$itemDraftId = $d['draft']['id'] ?? 0;

// ─── System 6: Skill Generator ────────────────────────────────────────────────

section('System 6: Skill Generator');
$skillInputs = [
    'class'        => 'warrior',
    'theme'        => 'berserker',
    'level'        => 15,
    'combat_style' => 'melee',
    'damage_type'  => 'physical',
    'provider_key' => 'null',
];
[$body, $code] = req('POST', '/api/admin/ai/generate/skill', $skillInputs, $TOKEN);
$d = $body['data'] ?? [];
test('Skill generation returns 201',         $code === 201, $body);
test('Skill draft created',                  isset($d['draft']['id']));
$skillDraftId = $d['draft']['id'] ?? 0;

// ─── System 7: Lore Generator ─────────────────────────────────────────────────

section('System 7: Lore Generator');
$loreInputs = [
    'region'       => 'ironhold',
    'faction'      => 'Iron Covenant',
    'theme'        => 'founding war',
    'event'        => 'Battle of Crestfall',
    'category'     => 'history',
    'provider_key' => 'null',
];
[$body, $code] = req('POST', '/api/admin/ai/generate/lore', $loreInputs, $TOKEN);
$d = $body['data'] ?? [];
test('Lore generation returns 201',          $code === 201, $body);
test('Lore draft created',                   isset($d['draft']['id']));
$loreDraftId = $d['draft']['id'] ?? 0;

// ─── System 2: Audit + review workflow ───────────────────────────────────────

section('System 2: Audit Trail & Workflow (using NPC draft)');

// Show draft detail (contains full audit info)
[$body, $code] = req('GET', "/api/admin/ai/drafts/$npcDraftId", [], $TOKEN);
$d = $body['data'] ?? [];
test('Draft detail returns 200',             $code === 200);
test('Draft contains job_id',                isset($d['draft']['job_id']));
test('Draft contains system_prompt',         isset($d['draft']['system_prompt']));
test('Draft contains user_prompt',           isset($d['draft']['user_prompt']));
test('Draft contains provider_key',          isset($d['draft']['provider_key']));
test('Draft contains model',                 isset($d['draft']['model']));
test('Draft contains tokens_in',             isset($d['draft']['tokens_in']));
test('Draft contains actor_username',        isset($d['draft']['actor_username']));

// Edit draft data
$editedData = ['name' => 'Theron Ashvale (Edited)', 'role' => 'blacksmith'];
[$body, $code] = req('PUT', "/api/admin/ai/drafts/$npcDraftId", $editedData, $TOKEN);
$d = $body['data'] ?? [];
test('Edit draft returns 200',               $code === 200);
test('Edit persisted in draft',              str_contains(json_encode($d['draft']['draft_data'] ?? ''), 'Edited'));

// Review
[$body, $code] = req('POST', "/api/admin/ai/drafts/$npcDraftId/review", ['notes' => 'Looks good, minor edit made'], $TOKEN);
$d = $body['data'] ?? [];
test('Review draft returns 200',             $code === 200);
test('Draft status is reviewed',             ($d['draft']['status'] ?? '') === 'reviewed');
test('Reviewer recorded',                    !empty($d['draft']['reviewed_by']));

// Approve
[$body, $code] = req('POST', "/api/admin/ai/drafts/$npcDraftId/approve", [], $TOKEN);
$d = $body['data'] ?? [];
test('Approve draft returns 200',            $code === 200);
test('Draft status is approved',             ($d['draft']['status'] ?? '') === 'approved');

// Invalid transition (approved → reviewed should fail)
[$body, $code] = req('POST', "/api/admin/ai/drafts/$npcDraftId/review", [], $TOKEN);
test('Invalid transition blocked (approved→reviewed)', $code === 422);

// Reject quest draft (skip publish — we have no matching quest chain)
[$body, $code] = req('POST', "/api/admin/ai/drafts/$questDraftId/reject", ['reason' => 'Needs rework — objectives too vague'], $TOKEN);
$d = $body['data'] ?? [];
test('Reject draft returns 200',             $code === 200);
test('Draft status is rejected',             ($d['draft']['status'] ?? '') === 'rejected');
test('Rejection reason stored',              !empty($d['draft']['rejection_reason']));

// ─── System 8: Admin AI Workspace ────────────────────────────────────────────

section('System 8: AI Workspace');
[$body, $code] = req('GET', '/api/admin/ai/workspace', [], $TOKEN);
$d = $body['data'] ?? [];
test('Workspace overview returns 200',       $code === 200);
test('Queue counts present',                 isset($d['queue_counts']));
test('Queue counts has npc key',             isset($d['queue_counts']['npc']));
test('Provider status present',              isset($d['provider_status']));

// Queue view
[$body, $code] = req('GET', '/api/admin/ai/workspace/queue/generated', ['content_type' => 'skill'], $TOKEN);
$d = $body['data'] ?? [];
test('Workspace queue returns 200',          $code === 200);
test('Queue drafts array present',           isset($d['drafts']));

// Comparison
[$body, $code] = req('GET', '/api/admin/ai/workspace/compare', ['a' => $itemDraftId, 'b' => $skillDraftId], $TOKEN);
// Different content types — should fail gracefully
test('Cross-type compare returns 422',       $code === 422);

// History / prompt viewer
[$body, $code] = req('GET', '/api/admin/ai/workspace/history', [], $TOKEN);
$d = $body['data'] ?? [];
test('Generation history returns 200',       $code === 200);
test('Jobs array present',                   isset($d['jobs']));

// Provider usage dashboard
[$body, $code] = req('GET', '/api/admin/ai/workspace/providers', [], $TOKEN);
$d = $body['data'] ?? [];
test('Provider dashboard returns 200',       $code === 200);
test('Dashboard health key present',         isset($d['health']));
test('Dashboard totals key present',         isset($d['totals']));

// ─── System 9: Content Quality Control ────────────────────────────────────────

section('System 9: Content Quality Control');
[$body, $code] = req('POST', '/api/admin/ai/workspace/qc', [
    'content_type' => 'quest',
    'data'         => [
        'quest_key'  => 'test_qc_quest',
        'level_min'  => 10,
        'level_max'  => 5,   // intentionally wrong — min > max
        'objectives' => [],  // empty — should warn
        'rewards'    => ['xp' => 0, 'gold' => 0],
    ],
], $TOKEN);
$d = $body['data'] ?? [];
test('QC endpoint returns 200',              $code === 200);
test('QC warnings array present',            is_array($d['warnings'] ?? null));
test('QC found level range error',           count(array_filter($d['warnings'] ?? [], fn($w) => $w['code'] === 'WARN_QUEST_LEVEL_RANGE')) > 0);
test('QC found no-objectives error',         count(array_filter($d['warnings'] ?? [], fn($w) => $w['code'] === 'WARN_QUEST_NO_OBJECTIVES')) > 0);
test('QC found no-reward warning',           count(array_filter($d['warnings'] ?? [], fn($w) => $w['code'] === 'WARN_QUEST_NO_REWARD')) > 0);

// Item QC
[$body, $code] = req('POST', '/api/admin/ai/workspace/qc', [
    'content_type' => 'item',
    'data'         => ['template_key' => 'qc_test_sword', 'item_type' => 'weapon', 'rarity' => 'rare', 'level_req' => 5, 'base_stats' => []],
], $TOKEN);
$d = $body['data'] ?? [];
test('Item QC warns on missing affixes for rare',   in_array('WARN_ITEM_NO_AFFIXES', array_column($d['warnings'] ?? [], 'code')));
test('Item QC warns on missing weapon damage',       in_array('WARN_WEAPON_NO_DAMAGE', array_column($d['warnings'] ?? [], 'code')));

// ─── System 10: AI Content API ────────────────────────────────────────────────

section('System 10: AI Content API (draft list / history)');
[$body, $code] = req('GET', '/api/admin/ai/drafts', [], $TOKEN);
$d = $body['data'] ?? [];
test('List all drafts returns 200',          $code === 200);
test('Drafts count > 0',                     count($d['drafts'] ?? []) > 0);

// Filter by content type
[$body, $code] = req('GET', '/api/admin/ai/drafts', ['content_type' => 'npc'], $TOKEN);
test('Filtered drafts by npc returns 200',   $code === 200);

// Version history
[$body, $code] = req('GET', '/api/admin/ai/history/npc/nonexistent_key', [], $TOKEN);
$d = $body['data'] ?? [];
test('Version history empty for new key',    $code === 200 && is_array($d['history']));

// ─── System 12 & 13: Lore Builder + Storage ────────────────────────────────────

section('Systems 12 & 13: Lore Builder & Content Storage');
$ts = time();
[$body, $code] = req('POST', '/api/admin/builder/lore', [
    'lore_key'   => "lore_crestfall_$ts",
    'title'      => 'The Battle of Crestfall',
    'lore_type'  => 'history',
    'content'    => 'In the darkest hour of the Third Age, the armies of the Iron Covenant clashed with the shadow host at Crestfall Pass. For three days and nights the battle raged...',
    'tags'       => 'history,ironhold,war',
    'region_key' => 'ironhold',
], $TOKEN);
$d = $body['data'] ?? [];
test('Manual lore create returns 201',       $code === 201, $body);
test('Lore entry created',                   isset($d['lore']['lore_key']));
$loreKey = $d['lore']['lore_key'] ?? '';

// Show
[$body, $code] = req('GET', "/api/admin/builder/lore/$loreKey", [], $TOKEN);
test('Lore show returns 200',                $code === 200);

// Update
[$body, $code] = req('PUT', "/api/admin/builder/lore/$loreKey", ['tags' => 'history,ironhold,war,founding'], $TOKEN);
test('Lore update returns 200',              $code === 200);

// Publish
[$body, $code] = req('POST', "/api/admin/builder/lore/$loreKey/publish", [], $TOKEN);
$d = $body['data'] ?? [];
test('Lore publish returns 200',             $code === 200);
test('Lore status is published',             ($d['lore']['status'] ?? '') === 'published');

// Published lore accessible to auth player via Content API
[$body, $code] = req('GET', '/api/content/lore', [], $TOKEN);
$d = $body['data'] ?? [];
test('Content API lore list returns 200',    $code === 200);
test('Published lore appears in API',        count($d['lore'] ?? []) > 0);

[$body, $code] = req('GET', "/api/content/lore/$loreKey", [], $TOKEN);
$d = $body['data'] ?? [];
test('Content API single lore returns 200',  $code === 200);
test('Lore content present',                 !empty($d['lore']['content'] ?? ''));

// ─── System 11: Future Asset Compatibility (structure check) ──────────────────

section('System 11: Future Asset Generation Compatibility');
// The null provider supports "image" mode — verify the contract is honoured
[$body, $code] = req('GET', '/api/admin/ai/providers', [], $TOKEN);
$d = $body['data'] ?? [];
$nullProvider = array_values(array_filter($d['providers'] ?? [], fn($p) => $p['provider_key'] === 'null'))[0] ?? null;
$caps = json_decode($nullProvider['capabilities'] ?? '[]', true) ?? [];
test('Null provider declares text capability',  in_array('text', $caps));
test('Null provider declares image capability', in_array('image', $caps));

// Validate draft storage includes inputs_snapshot (required for rollback + asset gen parity)
[$body, $code] = req('GET', "/api/admin/ai/drafts/$itemDraftId", [], $TOKEN);
$d = $body['data'] ?? [];
test('Draft stores inputs_snapshot',            is_array($d['draft']['inputs_snapshot'] ?? null));
test('Draft stores quality_warnings',           isset($d['draft']['quality_warnings']));

// ─── Rollback ─────────────────────────────────────────────────────────────────

section('Rollback (re-generate from same inputs)');
[$body, $code] = req('POST', "/api/admin/ai/drafts/$itemDraftId/rollback", ['provider_key' => 'null'], $TOKEN);
$d = $body['data'] ?? [];
test('Rollback returns 201',                 $code === 201, $body);
test('Rollback created a new draft',         isset($d['draft']['id']) && $d['draft']['id'] !== $itemDraftId);

// Archive original item draft
[$body, $code] = req('POST', "/api/admin/ai/drafts/$itemDraftId/archive", [], $TOKEN);
$d = $body['data'] ?? [];
test('Archive draft returns 200',            $code === 200);
test('Draft status is archived',             ($d['draft']['status'] ?? '') === 'archived');

// Cannot further transition an archived draft
[$body, $code] = req('POST', "/api/admin/ai/drafts/$itemDraftId/approve", [], $TOKEN);
test('Cannot approve archived draft',        $code === 422);

// ─── Result ───────────────────────────────────────────────────────────────────

echo "\n" . str_repeat('=', 50) . "\n";
echo "RESULT: $passed passed, $failed failed ($total total)\n";
exit($failed > 0 ? 1 : 0);
