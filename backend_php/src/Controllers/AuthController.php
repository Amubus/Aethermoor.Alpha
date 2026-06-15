<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Auth;
use Aethermoor\Core\Database;
use Aethermoor\Core\Request;
use Aethermoor\Core\Response;
use Aethermoor\Core\Validator;
use Aethermoor\Repositories\AccountRepository;
use Aethermoor\Repositories\AuditRepository;

final class AuthController
{
    public function register(Request $req, ?array $auth = null): void
    {
        Validator::make($req->body)
            ->required('username')->string('username', 3, 32)
            ->pattern('username', '/^[A-Za-z0-9_]+$/', 'may contain only letters, numbers, underscore')
            ->required('email')->email('email')
            ->required('password')->string('password', 8, 100)
            ->validate();

        $username = trim($req->input('username'));
        $email    = strtolower(trim($req->input('email')));

        if (AccountRepository::findByUsername($username)) {
            Response::error('username_taken', 'Username already in use', 409);
        }
        if (AccountRepository::findByEmail($email)) {
            Response::error('email_taken', 'Email already registered', 409);
        }

        $id      = AccountRepository::create($username, $email, Auth::hashPassword($req->input('password')));
        AuditRepository::log($id, 'account.register', "account:$id", null, $req->ip());

        $account = AccountRepository::findById($id);
        $tok     = Auth::issue($account, $req->ip(), $req->userAgent());
        Response::ok([
            'account'    => self::publicAccount($account),
            'token'      => $tok['token'],
            'expires_at' => $tok['expires_at'],
        ], 201);
    }

    public function login(Request $req, ?array $auth = null): void
    {
        Validator::make($req->body)
            ->required('username')->required('password')->validate();

        $login   = trim($req->input('username'));
        $account = AccountRepository::findByUsername($login)
                ?? AccountRepository::findByEmail(strtolower($login));

        if (!$account || !Auth::checkPassword($req->input('password'), $account['password_hash'])) {
            AuditRepository::log($account['id'] ?? null, 'account.login_failed', "login:$login", null, $req->ip());
            Response::error('invalid_credentials', 'Invalid username or password', 401);
        }
        if ((int)$account['is_active'] !== 1) {
            Response::error('account_disabled', 'This account has been disabled', 403);
        }

        AccountRepository::touchLogin((int)$account['id']);
        AuditRepository::log((int)$account['id'], 'account.login', null, null, $req->ip());
        $tok = Auth::issue($account, $req->ip(), $req->userAgent());
        Response::ok([
            'account'    => self::publicAccount($account),
            'token'      => $tok['token'],
            'expires_at' => $tok['expires_at'],
        ]);
    }

    public function logout(Request $req, ?array $auth = null): void
    {
        if ($auth && !empty($auth['token'])) {
            Auth::revoke($auth['token']);
            AuditRepository::log((int)$auth['account_id'], 'account.logout', null, null, $req->ip());
        }
        Response::ok(['logged_out' => true]);
    }

    public function me(Request $req, ?array $auth = null): void
    {
        $account = AccountRepository::findById((int)$auth['account_id']);
        if (!$account) Response::error('not_found', 'Account not found', 404);
        Response::ok(['account' => self::publicAccount($account)]);
    }

    /** GET /api/auth/verify-session — confirm the Bearer token is still valid. */
    public function verifySession(Request $req, ?array $auth = null): void
    {
        Response::ok([
            'valid'    => true,
            'playerId' => (int)$auth['account_id'],
        ]);
    }

    /**
     * POST /api/auth/check-username
     * Real-time availability check used by the registration form.
     */
    public function checkUsername(Request $req, ?array $auth = null): void
    {
        $username = trim($req->input('username', ''));
        if (strlen($username) < 3 || strlen($username) > 32 || !preg_match('/^[A-Za-z0-9_]+$/', $username)) {
            Response::ok(['available' => false, 'reason' => 'invalid_format']);
        }
        Response::ok(['available' => !AccountRepository::findByUsername($username)]);
    }

    /**
     * POST /api/auth/check-email
     * Real-time availability check used by the registration form.
     */
    public function checkEmail(Request $req, ?array $auth = null): void
    {
        $email = strtolower(trim($req->input('email', '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::ok(['available' => false, 'reason' => 'invalid_email']);
        }
        Response::ok(['available' => !AccountRepository::findByEmail($email)]);
    }

    /**
     * POST /api/auth/forgot-password
     * Issues a password reset token. Alpha: token returned in response body
     * so it can be distributed without email infrastructure.
     */
    public function forgotPassword(Request $req, ?array $auth = null): void
    {
        $email   = strtolower(trim($req->input('email', '')));
        $account = AccountRepository::findByEmail($email);

        // Always respond success to prevent email enumeration
        if (!$account || (int)$account['is_active'] !== 1) {
            Response::ok([
                'sent' => true,
                'note' => 'If that email is registered, a reset link has been sent.',
            ]);
        }

        $token     = bin2hex(random_bytes(32));
        $expiresAt = date('Y-m-d H:i:s', time() + 3600);

        try {
            Database::run(
                "INSERT INTO password_reset_tokens (account_id, token, expires_at, used, created_at)
                 VALUES (?, ?, ?, 0, NOW())
                 ON DUPLICATE KEY UPDATE token = VALUES(token), expires_at = VALUES(expires_at), used = 0",
                [(int)$account['id'], $token, $expiresAt]
            );
        } catch (\Throwable) {
            // Table may not exist yet — create it on the fly
            Database::run(
                "CREATE TABLE IF NOT EXISTS password_reset_tokens (
                    id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                    account_id INT UNSIGNED NOT NULL,
                    token      VARCHAR(64)  NOT NULL UNIQUE,
                    expires_at DATETIME     NOT NULL,
                    used       TINYINT(1)   NOT NULL DEFAULT 0,
                    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    INDEX idx_prt_account (account_id)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            Database::run(
                "INSERT INTO password_reset_tokens (account_id, token, expires_at, used, created_at)
                 VALUES (?, ?, ?, 0, NOW())",
                [(int)$account['id'], $token, $expiresAt]
            );
        }

        AuditRepository::log((int)$account['id'], 'account.forgot_password', null, null, $req->ip());

        $proto    = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $host     = $_SERVER['HTTP_HOST'] ?? 'localhost';
        $resetUrl = "$proto://$host/website/reset-password.html?token=$token";

        Response::ok([
            'sent'     => true,
            'note'     => 'If that email is registered, a reset link has been sent.',
            '_dev_url' => $resetUrl,  // alpha only — remove before public launch
        ]);
    }

    /**
     * POST /api/auth/reset-password
     * Consumes a reset token and sets a new password.
     */
    public function resetPassword(Request $req, ?array $auth = null): void
    {
        $token       = trim($req->input('token', ''));
        $newPassword = $req->input('new_password', '');

        if (!$token)                    Response::error('missing_field', 'token is required', 422);
        if (strlen($newPassword) < 8)   Response::error('validation', 'Password must be at least 8 characters', 422);

        $row = null;
        try {
            $row = Database::fetch(
                "SELECT * FROM password_reset_tokens WHERE token = ? AND used = 0 AND expires_at > NOW() LIMIT 1",
                [$token]
            );
        } catch (\Throwable) {}

        if (!$row) Response::error('invalid_token', 'Reset token is invalid or has expired', 400);

        $accountId = (int)$row['account_id'];
        Database::run("UPDATE accounts SET password_hash = ? WHERE id = ?", [Auth::hashPassword($newPassword), $accountId]);
        Database::run("UPDATE password_reset_tokens SET used = 1 WHERE token = ?", [$token]);

        // Revoke all existing sessions for this account
        try { Database::run("DELETE FROM sessions WHERE account_id = ?", [$accountId]); } catch (\Throwable) {}

        AuditRepository::log($accountId, 'account.password_reset', null, null, $req->ip());
        Response::ok(['reset' => true]);
    }

    /**
     * POST /api/auth/recover
     * Manual account recovery — submits a support ticket for admin review.
     */
    public function recover(Request $req, ?array $auth = null): void
    {
        $username       = trim($req->input('username', ''));
        $oldEmail       = strtolower(trim($req->input('old_email', '')));
        $newEmail       = strtolower(trim($req->input('new_email', '')));
        $accountDetails = trim($req->input('account_details', ''));

        if (!$username && !$oldEmail) {
            Response::error('missing_field', 'username or old_email is required', 422);
        }

        $description = implode("\n", array_filter([
            $username       ? "Username: $username" : null,
            $oldEmail       ? "Old Email: $oldEmail" : null,
            $newEmail       ? "New Email: $newEmail" : null,
            $accountDetails ? "Details: $accountDetails" : null,
        ]));

        try {
            Database::run(
                "INSERT INTO bug_reports (account_id, subject, description, category, status, created_at)
                 VALUES (NULL, ?, ?, 'account_recovery', 'open', NOW())",
                ["Account Recovery: " . ($username ?: $oldEmail), $description]
            );
        } catch (\Throwable) {}

        Response::ok([
            'submitted' => true,
            'note'      => 'Recovery request received. An admin will review it within 48 hours.',
        ]);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private static function publicAccount(array $a): array
    {
        return [
            'id'             => (int)$a['id'],
            'username'       => $a['username'],
            'email'          => $a['email'],
            'admin_level'    => (int)$a['admin_level'],
            'email_verified' => (bool)$a['email_verified'],
        ];
    }
}
