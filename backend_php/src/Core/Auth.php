<?php
namespace Aethermoor\Core;

/**
 * JWT (HS256) issue/verify, plus DB-backed session tracking for revocation.
 * Tokens carry the account id + admin level; the session row lets us revoke.
 */
final class Auth
{
    private static function b64url(string $bin): string
    {
        return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
    }

    private static function b64urlDecode(string $s): string
    {
        return base64_decode(strtr($s, '-_', '+/')) ?: '';
    }

    private static function secret(): string
    {
        $s = Bootstrap::config('jwt.secret', '');
        if ($s === '') {
            Logger::error('JWT secret not configured');
            Response::error('server_misconfigured', 'Auth not configured', 500);
        }
        return $s;
    }

    /** Issue a token for an account and record a session row. */
    public static function issue(array $account, string $ip = '', string $ua = ''): array
    {
        $ttl = (int)Bootstrap::config('jwt.ttl', 86400);
        $now = time();
        $payload = [
            'iss' => Bootstrap::config('jwt.iss', 'aethermoor'),
            'sub' => (int)$account['id'],
            'usr' => $account['username'],
            'lvl' => (int)$account['admin_level'],
            'iat' => $now,
            'exp' => $now + $ttl,
            'jti' => bin2hex(random_bytes(16)),
        ];
        $header = ['alg' => 'HS256', 'typ' => 'JWT'];
        $segments = [
            self::b64url(json_encode($header)),
            self::b64url(json_encode($payload)),
        ];
        $signing = implode('.', $segments);
        $sig = hash_hmac('sha256', $signing, self::secret(), true);
        $token = $signing . '.' . self::b64url($sig);

        Database::run(
            'INSERT INTO sessions (account_id, token_hash, expires_at, ip, user_agent)
             VALUES (?, ?, FROM_UNIXTIME(?), ?, ?)',
            [(int)$account['id'], hash('sha256', $token), $payload['exp'], $ip, $ua]
        );
        return ['token' => $token, 'expires_at' => $payload['exp']];
    }

    /** Verify a token's signature, expiry, and active (non-revoked) session. */
    public static function verify(?string $token): ?array
    {
        if (!$token || substr_count($token, '.') !== 2) {
            return null;
        }
        [$h, $p, $s] = explode('.', $token);
        $expected = self::b64url(hash_hmac('sha256', "$h.$p", self::secret(), true));
        if (!hash_equals($expected, $s)) {
            return null;
        }
        $payload = json_decode(self::b64urlDecode($p), true);
        if (!is_array($payload) || ($payload['exp'] ?? 0) < time()) {
            return null;
        }
        $session = Database::fetch(
            'SELECT id, revoked FROM sessions WHERE token_hash = ? LIMIT 1',
            [hash('sha256', $token)]
        );
        if (!$session || (int)$session['revoked'] === 1) {
            return null;
        }
        Database::run('UPDATE sessions SET last_seen = NOW() WHERE id = ?', [(int)$session['id']]);
        return $payload;
    }

    public static function revoke(string $token): void
    {
        Database::run('UPDATE sessions SET revoked = 1 WHERE token_hash = ?', [hash('sha256', $token)]);
    }

    public static function hashPassword(string $plain): string
    {
        return password_hash($plain, PASSWORD_BCRYPT);
    }

    public static function checkPassword(string $plain, string $hash): bool
    {
        return password_verify($plain, $hash);
    }
}
