<?php
/**
 * Phase 5.5 Smoke Test — Client Distribution, Launcher & Deployment Verification
 *
 * Tests all public launcher API endpoints and admin release management.
 *
 * Usage: php tests/integration/phase55_smoke_test.php
 *
 * Requires: dev server running on http://localhost:8000
 *           Admin account (admin/Admin@Test123!) seeded in DB
 *           Phase 5.5 migration (v7_phase55_launcher.sql) applied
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

$pass = 0;
$fail = 0;

function assert_true(bool $cond, string $label): void
{
    global $pass, $fail;
    if ($cond) {
        echo "  [PASS] $label\n";
        $pass++;
    } else {
        echo "  [FAIL] $label\n";
        $fail++;
    }
}

function section(string $title): void
{
    echo "\n── $title\n";
}

// ─── Login ────────────────────────────────────────────────────────────────────
section('Auth');
[$lr, $lc] = req('POST', '/api/auth/login', ['username' => 'admin', 'password' => 'Admin@Test123!']);
assert_true($lc === 200 && ($lr['ok'] ?? false), 'Admin login → 200 ok');
$adminToken = $lr['data']['token'] ?? '';
assert_true($adminToken !== '', 'Admin token returned');

// ─── System 1: Public Launcher API ───────────────────────────────────────────
section('System 1 – Public Launcher API: /api/launcher/status');
[$sr, $sc] = req('GET', '/api/launcher/status');
assert_true($sc === 200 && ($sr['ok'] ?? false), 'GET /api/launcher/status → 200');
assert_true(isset($sr['data']['status']), 'status field present');
assert_true(isset($sr['data']['game_version']), 'game_version field present');

section('System 1 – Public Launcher API: /api/launcher/version-check');
[$vr, $vc] = req('GET', '/api/launcher/version-check', ['current' => '0.0.0']);
assert_true($vc === 200 && ($vr['ok'] ?? false), 'GET /api/launcher/version-check → 200');
$latestVer = $vr['data']['latest']['version_string'] ?? null;
assert_true($latestVer !== null, 'latest.version_string present');
assert_true(isset($vr['data']['update_available']), 'update_available flag present');

section('System 1 – Public Launcher API: /api/launcher/news');
[$nr, $nc] = req('GET', '/api/launcher/news');
assert_true($nc === 200 && ($nr['ok'] ?? false), 'GET /api/launcher/news → 200');
assert_true(is_array($nr['data']['items'] ?? null), 'news items is array');

section('System 1 – Public Launcher API: /api/launcher/manifest');
[$mr, $mc] = req('GET', '/api/launcher/manifest');
assert_true($mc === 200 && ($mr['ok'] ?? false), 'GET /api/launcher/manifest → 200');
assert_true(isset($mr['data']['assets']), 'manifest has assets key');
assert_true(isset($mr['data']['generated_at']), 'manifest has generated_at');

section('System 1 – Public Launcher API: /api/launcher/patch-info');
[$pr, $pc] = req('GET', '/api/launcher/patch-info', ['from' => '0.0.0', 'to' => $latestVer ?? '1.0.0']);
assert_true($pc === 200 && ($pr['ok'] ?? false), 'GET /api/launcher/patch-info → 200');

// ─── System 1: Telemetry (opt-in, no personal data) ──────────────────────────
section('System 9 – Client Telemetry');
[$tr, $tc] = req('POST', '/api/launcher/telemetry', [
    'event_type'   => 'login',
    'launcher_ver' => '1.0.0',
    'os_info'      => 'TestSuite/1.0',
]);
assert_true($tc === 200 && ($tr['ok'] ?? false), 'POST /api/launcher/telemetry → 200');

// Invalid event type rejected
[$tr2, $tc2] = req('POST', '/api/launcher/telemetry', [
    'event_type'   => 'rm_rf',
    'launcher_ver' => '1.0.0',
]);
assert_true($tc2 === 422, 'Invalid event_type → 422');

// ─── System 10: Admin Release Management ─────────────────────────────────────
section('System 10 – Release Management: list releases');
[$rr, $rc] = req('GET', '/api/admin/releases', [], $adminToken);
assert_true($rc === 200 && ($rr['ok'] ?? false), 'GET /api/admin/releases → 200');
assert_true(is_array($rr['data']['releases'] ?? null), 'releases is array');

section('System 10 – Release Management: create release');
$newVer = '99.0.' . rand(1, 999);
[$cr, $cc] = req('POST', '/api/admin/releases', [
    'version_string'   => $newVer,
    'release_notes'    => 'Test release from smoke test.',
    'download_url'     => 'https://example.com/AethermoorSetup-' . $newVer . '.exe',
    'installer_size'   => 5_000_000,
], $adminToken);
assert_true($cc === 200 && ($cr['ok'] ?? false), "Create release $newVer → 200");
$newReleaseId = $cr['data']['release']['id'] ?? null;
assert_true($newReleaseId !== null, 'New release has id');

section('System 10 – Release Management: show release');
[$sr2, $sc2] = req('GET', "/api/admin/releases/$newReleaseId", [], $adminToken);
assert_true($sc2 === 200 && ($sr2['ok'] ?? false), "GET /api/admin/releases/{$newReleaseId} → 200");
assert_true(($sr2['data']['release']['version_string'] ?? '') === $newVer, 'version_string matches');

section('System 10 – Release Management: duplicate version rejected');
[$dr, $dc] = req('POST', '/api/admin/releases', [
    'version_string' => $newVer,
    'download_url'   => 'https://example.com/dup.exe',
], $adminToken);
assert_true($dc === 409, 'Duplicate version → 409');

section('System 10 – Release Management: invalid semver rejected');
[$ir, $ic] = req('POST', '/api/admin/releases', [
    'version_string' => 'not-semver',
    'download_url'   => 'https://example.com/x.exe',
], $adminToken);
assert_true($ic === 422, 'Invalid semver → 422');

section('System 10 – Release Management: publish requires admin_level 3');
// Use same admin token — admin seeded with admin_level 3
[$pub, $pubc] = req('POST', "/api/admin/releases/$newReleaseId/publish", [], $adminToken);
assert_true($pubc === 200 && ($pub['ok'] ?? false), "Publish release $newReleaseId → 200");
assert_true(($pub['data']['release']['is_published'] ?? false) === true, 'is_published = true after publish');

section('System 10 – Release Management: rollback');
[$rb, $rbc] = req('POST', "/api/admin/releases/$newReleaseId/rollback", [], $adminToken);
assert_true($rbc === 200 && ($rb['ok'] ?? false), "Rollback release $newReleaseId → 200");
assert_true(($rb['data']['release']['is_published'] ?? true) === false, 'is_published = false after rollback');

section('System 10 – Release Management: release history');
[$hr, $hc] = req('GET', "/api/admin/releases/$newReleaseId/history", [], $adminToken);
assert_true($hc === 200 && ($hr['ok'] ?? false), "GET release history → 200");
assert_true(is_array($hr['data']['history'] ?? null), 'history is array');

section('System 10 – Release Management: register patch');
[$preg, $pregc] = req('POST', '/api/admin/releases/patches', [
    'from_version'   => '0.0.0',
    'to_version'     => $newVer,
    'patch_url'      => 'https://example.com/patch-0.0.0-to-' . $newVer . '.zip',
    'patch_checksum' => hash('sha256', 'fake-patch-bytes'),
    'patch_size'     => 100_000,
], $adminToken);
assert_true($pregc === 200 && ($preg['ok'] ?? false), 'Register patch → 200');

section('System 10 – Admin News: create');
[$an, $anc] = req('POST', '/api/admin/launcher/news', [
    'title'        => 'Smoke Test News Item',
    'body'         => 'This item was created by the Phase 5.5 smoke test.',
    'category'     => 'update',
    'is_published' => true,
    'pinned'       => false,
], $adminToken);
assert_true($anc === 200 && ($an['ok'] ?? false), 'Admin create news → 200');
$newsId = $an['data']['item']['id'] ?? null;
assert_true($newsId !== null, 'News item has id');

section('System 10 – Admin News: update');
[$un, $unc] = req('PUT', "/api/admin/launcher/news/$newsId", [
    'title' => 'Smoke Test News Item (updated)',
], $adminToken);
assert_true($unc === 200 && ($un['ok'] ?? false), "Update news $newsId → 200");

section('System 10 – Admin News: list');
[$nl, $nlc] = req('GET', '/api/admin/launcher/news', [], $adminToken);
assert_true($nlc === 200 && ($nl['ok'] ?? false), 'List admin news → 200');
assert_true(is_array($nl['data']['items'] ?? null), 'news list is array');

section('System 10 – Admin News: delete');
[$dn, $dnc] = req('DELETE', "/api/admin/launcher/news/$newsId", [], $adminToken);
assert_true($dnc === 200 && ($dn['ok'] ?? false), "Delete news $newsId → 200");

section('System 10 – Admin Dashboard');
[$dash, $dashc] = req('GET', '/api/admin/releases/dashboard', [], $adminToken);
assert_true($dashc === 200 && ($dash['ok'] ?? false), 'Admin dashboard → 200');
assert_true(isset($dash['data']['latest_release']), 'dashboard has latest_release');
assert_true(isset($dash['data']['total_releases']), 'dashboard has total_releases');

// ─── Auth guards ──────────────────────────────────────────────────────────────
section('Security – Auth guards');
[$ug, $ugc] = req('GET', '/api/admin/releases');
assert_true($ugc === 401, 'Unauthenticated releases → 401');

[$ug2, $ugc2] = req('POST', '/api/admin/releases', ['version_string' => '9.9.9', 'download_url' => 'x']);
assert_true($ugc2 === 401, 'Unauthenticated create → 401');

// ─── Summary ──────────────────────────────────────────────────────────────────
echo "\n";
echo "════════════════════════════════════════════════\n";
echo " Phase 5.5 Smoke Test Complete\n";
echo " PASS: $pass   FAIL: $fail\n";
echo "════════════════════════════════════════════════\n";

exit($fail > 0 ? 1 : 0);
