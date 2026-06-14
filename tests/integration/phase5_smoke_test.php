<?php
/**
 * Phase 5 Smoke Test — AI Asset Generation Platform
 *
 * Tests all Phase 5 systems end-to-end via HTTP using the Null asset provider
 * (deterministic stub — never calls any external AI API or image service).
 *
 * Usage:  php tests/integration/phase5_smoke_test.php
 *
 * Requires: dev server running on http://localhost:8000
 *           Admin account (admin/Admin@Test123!) seeded in DB
 *           Phase 5 migration (v6_phase5_asset_generation.sql) applied
 */

declare(strict_types=1);

const BASE = 'http://localhost:8000';

function req(string $method, string $path, array $data = [], string $token = ''): array
{
    $isBody = in_array($method, ['POST', 'PUT', 'PATCH'], true);
    $ctx    = stream_context_create([
        'http' => [
            'method'        => $method,
            'header'        => "Content-Type: application/json\r\n"
                             . ($token ? "Authorization: Bearer $token\r\n" : ''),
            'content'       => $isBody ? json_encode($data) : null,
            'ignore_errors' => true,
            'timeout'       => 60,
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

$passed = 0; $failed = 0; $total = 0;

function test(string $desc, bool $condition, mixed $debug = null): void
{
    global $passed, $failed, $total;
    $total++;
    if ($condition) {
        echo "  \u{2713} $desc\n";
        $passed++;
    } else {
        echo "  \u{2717} $desc\n";
        if ($debug !== null) {
            echo '    DEBUG: ' . json_encode($debug, JSON_UNESCAPED_UNICODE) . "\n";
        }
        $failed++;
    }
}

function section(string $title): void
{
    echo "\n\u{25B6} $title\n";
}

// ─── Bootstrap: login as superadmin ──────────────────────────────────────────

section('Bootstrap — Admin login');
[$body, $code] = req('POST', '/api/auth/login', ['username' => 'admin', 'password' => 'Admin@Test123!']);
$d     = $body['data'] ?? [];
$token = $d['token'] ?? '';
test('Login succeeds',        $code === 200,   $body);
test('JWT token returned',    !empty($token),  $d);

if (!$token) { exit("No token — cannot proceed\n"); }

// ─── System 1: Asset Provider Layer ──────────────────────────────────────────

section('System 1 — Asset Provider Layer');
[$body, $code] = req('GET', '/api/admin/assets/providers', [], $token);
$d = $body['data'] ?? [];
test('List providers returns 200',      $code === 200,              $body);
test('Providers array returned',        is_array($d['providers'] ?? null), $d);
test('Null provider exists in DB',      !empty(array_filter($d['providers'] ?? [], fn($p) => $p['provider_key'] === 'null')), $d);
test('Null provider is enabled',
    !empty(array_filter($d['providers'] ?? [], fn($p) => $p['provider_key'] === 'null' && $p['is_enabled'])),
    $d
);

// Health check (null provider always healthy)
[$body, $code] = req('GET', '/api/admin/assets/providers/null/health', [], $token);
$d = $body['data'] ?? [];
test('Health check returns 200',        $code === 200,                $body);
test('Null provider health is healthy', ($d['health']['status'] ?? '') === 'healthy', $d);

// ─── System 3: Sprite Generator ──────────────────────────────────────────────

section('System 3 — Sprite Generator');
[$body, $code] = req('POST', '/api/admin/assets/generate/sprite', [
    'subject_type' => 'player_class',
    'name'         => 'Warrior',
    'variant'      => 'idle',
    'direction'    => 'south',
    'content_key'  => 'sprite_warrior_idle_south',
], $token);
$d        = $body['data'] ?? [];
$spriteDraft = $d['draft'] ?? [];
test('Sprite generation returns 200',    $code === 200,                     $body);
test('Draft created',                    !empty($spriteDraft['id']),        $d);
test('Draft status is generated',        ($spriteDraft['status'] ?? '') === 'generated', $spriteDraft);
test('Draft asset_type is sprite',       ($spriteDraft['asset_type'] ?? '') === 'sprite', $spriteDraft);
test('Draft title contains Warrior',     str_contains($spriteDraft['title'] ?? '', 'Warrior'), $spriteDraft);
test('Draft file_path set',              !empty($spriteDraft['file_path']),  $spriteDraft);
$spriteDraftId = $spriteDraft['id'] ?? 0;

// ─── System 4: Portrait Generator ────────────────────────────────────────────

section('System 4 — Portrait Generator');
[$body, $code] = req('POST', '/api/admin/assets/generate/portrait', [
    'subject_type' => 'npc',
    'name'         => 'Elder Mira',
    'mood'         => 'wise',
    'content_key'  => 'portrait_elder_mira',
], $token);
$d              = $body['data'] ?? [];
$portraitDraft  = $d['draft'] ?? [];
test('Portrait generation returns 200',  $code === 200,                      $body);
test('Portrait draft created',           !empty($portraitDraft['id']),       $d);
test('Portrait asset_type is portrait',  ($portraitDraft['asset_type'] ?? '') === 'portrait', $portraitDraft);
$portraitDraftId = $portraitDraft['id'] ?? 0;

// ─── System 5: Item Icon Generator ───────────────────────────────────────────

section('System 5 — Item Icon Generator');
[$body, $code] = req('POST', '/api/admin/assets/generate/item-icon', [
    'item_category' => 'weapon',
    'name'          => 'Iron Sword',
    'rarity'        => 'common',
    'content_key'   => 'icon_iron_sword',
], $token);
$d          = $body['data'] ?? [];
$iconDraft  = $d['draft'] ?? [];
test('Item icon generation returns 200', $code === 200,                     $body);
test('Item icon draft created',          !empty($iconDraft['id']),          $d);
test('Asset type is item_icon',          ($iconDraft['asset_type'] ?? '') === 'item_icon', $iconDraft);
$iconDraftId = $iconDraft['id'] ?? 0;

// ─── System 6: Equipment Generator ───────────────────────────────────────────

section('System 6 — Equipment Generator');
[$body, $code] = req('POST', '/api/admin/assets/generate/equipment', [
    'slot'        => 'chest',
    'name'        => 'Chain Mail',
    'rarity'      => 'uncommon',
    'content_key' => 'equip_chain_mail',
], $token);
$d           = $body['data'] ?? [];
$equipDraft  = $d['draft'] ?? [];
test('Equipment generation returns 200', $code === 200, $body);
test('Equipment draft created',          !empty($equipDraft['id']), $d);
test('Asset type is equipment',          ($equipDraft['asset_type'] ?? '') === 'equipment', $equipDraft);
$equipDraftId = $equipDraft['id'] ?? 0;

// ─── Monster + NPC + World ────────────────────────────────────────────────────

section('Systems 3-9 — Monster / NPC / World generators');
[$body, $code] = req('POST', '/api/admin/assets/generate/monster', [
    'name'         => 'Goblin Scout',
    'monster_type' => 'humanoid',
    'level_tier'   => 1,
    'content_key'  => 'monster_goblin_scout',
], $token);
$d = $body['data'] ?? [];
test('Monster generation returns 200',  $code === 200, $body);
test('Monster draft created',           !empty(($d['draft'] ?? [])['id']), $d);

[$body, $code] = req('POST', '/api/admin/assets/generate/npc-art', [
    'name'       => 'Blacksmith Joe',
    'npc_role'   => 'blacksmith',
    'content_key'=> 'npc_art_blacksmith_joe',
], $token);
$d = $body['data'] ?? [];
test('NPC art generation returns 200',  $code === 200, $body);
test('NPC art draft created',           !empty(($d['draft'] ?? [])['id']), $d);

[$body, $code] = req('POST', '/api/admin/assets/generate/world-asset', [
    'world_category' => 'building',
    'name'           => 'Inn',
    'biome'          => 'town',
    'content_key'    => 'world_inn',
], $token);
$d = $body['data'] ?? [];
test('World asset generation returns 200', $code === 200, $body);
test('World asset draft created',          !empty(($d['draft'] ?? [])['id']), $d);

// ─── System 2: Asset Audit / Workflow ────────────────────────────────────────

section('System 2 — Asset Audit Workflow (sprite draft)');

// Review
[$body, $code] = req('POST', "/api/admin/assets/drafts/{$spriteDraftId}/review", [
    'notes' => 'Looks good for a warrior sprite.',
], $token);
$d = $body['data'] ?? [];
test('Review returns 200',             $code === 200,                             $body);
test('Status is now reviewed',         ($d['draft']['status'] ?? '') === 'reviewed', $d);

// Approve
[$body, $code] = req('POST', "/api/admin/assets/drafts/{$spriteDraftId}/approve", [], $token);
$d = $body['data'] ?? [];
test('Approve returns 200',            $code === 200,                             $body);
test('Status is now approved',         ($d['draft']['status'] ?? '') === 'approved', $d);

// Publish
[$body, $code] = req('POST', "/api/admin/assets/drafts/{$spriteDraftId}/publish", [
    'content_key' => 'sprite_warrior_idle_south',
], $token);
$d = $body['data'] ?? [];
test('Publish returns 200',            $code === 200,                             $body);
test('Status is now published',        ($d['draft']['status'] ?? '') === 'published', $d);
test('Published path returned',        !empty($d['published']['path'] ?? null),   $d);

// ─── Reject flow ─────────────────────────────────────────────────────────────

section('System 2 — Reject flow (portrait draft)');
[$body, $code] = req('POST', "/api/admin/assets/drafts/{$portraitDraftId}/reject", [
    'reason' => 'Wrong mood — looked too stern.',
], $token);
$d = $body['data'] ?? [];
test('Reject returns 200',             $code === 200,                             $body);
test('Status is now rejected',         ($d['draft']['status'] ?? '') === 'rejected', $d);

// ─── System 8: Admin Asset Workspace ─────────────────────────────────────────

section('System 8 — Admin Asset Workspace');

[$body, $code] = req('GET', '/api/admin/assets/workspace/overview', [], $token);
$d = $body['data'] ?? [];
test('Status overview returns 200',   $code === 200, $body);
test('Overview has sprite stats',     isset($d['overview']['sprite']), $d);

[$body, $code] = req('GET', '/api/admin/assets/workspace/queues', ['asset_type' => 'item_icon'], $token);
$d = $body['data'] ?? [];
test('Queues returns 200',            $code === 200, $body);
test('Queues has generated key',      array_key_exists('generated', $d['queues'] ?? []), $d);

[$body, $code] = req('GET', '/api/admin/assets/workspace/search', ['q' => 'Warrior'], $token);
$d = $body['data'] ?? [];
test('Search returns 200',            $code === 200, $body);
test('Search results is array',       is_array($d['results'] ?? null), $d);

[$body, $code] = req('GET', '/api/admin/assets/workspace/history', [
    'asset_type'  => 'sprite',
    'content_key' => 'sprite_warrior_idle_south',
], $token);
$d = $body['data'] ?? [];
test('Version history returns 200',   $code === 200, $body);
test('History is array',              is_array($d['history'] ?? null), $d);
test('History has >=1 entry',         count($d['history'] ?? []) >= 1, $d);

// ─── System 9: Asset Quality Control ─────────────────────────────────────────

section('System 9 — Quality warnings surfaced');
[$body, $code] = req('POST', '/api/admin/assets/generate/sprite', [
    'subject_type' => 'monster',
    'name'         => 'X',   // very short name → should trigger WARN_SHORT_NAME
    'variant'      => 'idle',
], $token);
$d = $body['data'] ?? [];
test('Short-name generation succeeds (advisory only)', $code === 200, $body);
test('Warnings array present',         is_array($d['warnings'] ?? null), $d);

// ─── System 10-11: Launcher / Manifest ───────────────────────────────────────

section('System 10-11 — Launcher Manifest');
[$body, $code] = req('GET', '/api/admin/assets/manifest', [], $token);
$d = $body['data'] ?? [];
test('Manifest summary returns 200',  $code === 200, $body);
test('Manifest has by_type key',      array_key_exists('by_type', $d), $d);
test('Manifest has total_assets',     array_key_exists('total_assets', $d), $d);

// Public endpoint (no auth)
[$body, $code] = req('GET', '/api/assets/manifest');
test('Public manifest endpoint 200',  $code === 200, $body);

[$body, $code] = req('GET', '/api/admin/assets/active', ['asset_type' => 'sprite'], $token);
$d = $body['data'] ?? [];
test('Active assets returns 200',     $code === 200, $body);
test('Active assets is array',        is_array($d['assets'] ?? null), $d);

// ─── System 12: API surface ───────────────────────────────────────────────────

section('System 12 — API surface checks');
[$body, $code] = req('GET', '/api/admin/assets/drafts', ['asset_type' => 'sprite', 'status' => 'published'], $token);
$d = $body['data'] ?? [];
test('List published drafts 200',     $code === 200, $body);
test('Drafts list is array',          is_array($d['drafts'] ?? null), $d);
test('Published sprite appears',      count(array_filter($d['drafts'] ?? [], fn($x) => $x['status'] === 'published')) >= 1, $d);

[$body, $code] = req('GET', "/api/admin/assets/drafts/{$spriteDraftId}", [], $token);
$d = $body['data'] ?? [];
test('Get draft by ID returns 200',   $code === 200, $body);
test('Draft ID matches',              ($d['draft']['id'] ?? 0) === $spriteDraftId, $d);

[$body, $code] = req('GET', '/api/admin/assets/workspace/usage', ['days' => 7], $token);
$d = $body['data'] ?? [];
test('Usage summary returns 200',     $code === 200, $body);
test('Usage has by_provider key',     array_key_exists('by_provider', $d), $d);

// ─── Done ─────────────────────────────────────────────────────────────────────

echo "\n";
echo str_repeat('─', 60) . "\n";
echo "Phase 5 Smoke Test: $passed passed, $failed failed, $total total\n";
if ($failed === 0) {
    echo "ALL PHASE 5 TESTS PASSED\n";
} else {
    echo "$failed TESTS FAILED\n";
    exit(1);
}
