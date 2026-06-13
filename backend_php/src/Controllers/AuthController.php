<?php
namespace Aethermoor\Controllers;

use Aethermoor\Core\Auth;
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
        $email = strtolower(trim($req->input('email')));

        if (AccountRepository::findByUsername($username)) {
            Response::error('username_taken', 'Username already in use', 409);
        }
        if (AccountRepository::findByEmail($email)) {
            Response::error('email_taken', 'Email already registered', 409);
        }

        $id = AccountRepository::create($username, $email, Auth::hashPassword($req->input('password')));
        AuditRepository::log($id, 'account.register', "account:$id", null, $req->ip());

        $account = AccountRepository::findById($id);
        $tok = Auth::issue($account, $req->ip(), $req->userAgent());
        Response::ok([
            'account' => self::publicAccount($account),
            'token'   => $tok['token'],
            'expires_at' => $tok['expires_at'],
        ], 201);
    }

    public function login(Request $req, ?array $auth = null): void
    {
        Validator::make($req->body)
            ->required('username')->required('password')->validate();

        $login = trim($req->input('username'));
        $account = AccountRepository::findByUsername($login)
                ?? AccountRepository::findByEmail(strtolower($login));

        if (!$account || !Auth::checkPassword($req->input('password'), $account['password_hash'])) {
            AuditRepository::log($account['id'] ?? null, 'account.login_failed', "login:$login", null, $req->ip());
            Response::error('invalid_credentials', 'Invalid username or password', 401);
        }
        if ((int)$account['is_active'] !== 1) {
            Response::error('account_disabled', 'This account is disabled', 403);
        }

        AccountRepository::touchLogin((int)$account['id']);
        AuditRepository::log((int)$account['id'], 'account.login', null, null, $req->ip());
        $tok = Auth::issue($account, $req->ip(), $req->userAgent());
        Response::ok([
            'account' => self::publicAccount($account),
            'token'   => $tok['token'],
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
        if (!$account) {
            Response::error('not_found', 'Account not found', 404);
        }
        Response::ok(['account' => self::publicAccount($account)]);
    }

    private static function publicAccount(array $a): array
    {
        return [
            'id' => (int)$a['id'],
            'username' => $a['username'],
            'email' => $a['email'],
            'admin_level' => (int)$a['admin_level'],
            'email_verified' => (bool)$a['email_verified'],
        ];
    }
}
