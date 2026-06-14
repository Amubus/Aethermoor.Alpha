<?php
// Register a temp player and call the skills content API
$BASE = 'http://127.0.0.1:8099';

function apiPost($path, $body, $token = null) {
    global $BASE;
    $ctx = stream_context_create(['http' => [
        'method' => 'POST', 'ignore_errors' => true,
        'header' => "Content-Type: application/json\r\n" . ($token ? "Authorization: Bearer $token\r\n" : ''),
        'content' => json_encode($body),
    ]]);
    return json_decode(file_get_contents($BASE . $path, false, $ctx) ?: '{}', true) ?? [];
}
function apiGet($path, $token = null) {
    global $BASE;
    $ctx = stream_context_create(['http' => [
        'method' => 'GET', 'ignore_errors' => true,
        'header' => $token ? "Authorization: Bearer $token\r\n" : '',
    ]]);
    $body = file_get_contents($BASE . $path, false, $ctx);
    echo "RAW: $body\n";
    return json_decode($body ?: '{}', true) ?? [];
}

$ts  = time();
$reg = apiPost('/api/auth/register', ['username' => "dbg_$ts", 'email' => "dbg$ts@t.com", 'password' => 'Test@1234!']);
$tok = $reg['data']['token'] ?? null;
echo "Token: " . ($tok ? 'OK' : 'FAIL') . "\n\n";

echo "GET /api/content/skills:\n";
apiGet('/api/content/skills', $tok);
