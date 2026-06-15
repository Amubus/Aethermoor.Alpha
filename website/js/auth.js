/** Aethermoor — Website Auth JS
 *
 * API envelope: { ok: true, data: {...} } or { ok: false, error: { code, message } }
 * HTTP status: 4xx for errors, 2xx for success.
 *
 * Session stored in localStorage as: { token, account, expires_at }
 */

const API_BASE = '/api';

// ─── Helper ───────────────────────────────────────────────────────────────────

function apiError(data) {
    // error is { code, message } object when ok=false
    if (data && data.error && data.error.message) return data.error.message;
    if (data && data.error && typeof data.error === 'string') return data.error;
    return 'An unexpected error occurred.';
}

function saveSession(data) {
    // data is the full API response data object: { account, token, expires_at }
    const session = {
        token:      data.token,
        account:    data.account,
        expires_at: data.expires_at,
    };
    localStorage.setItem('aethermoor_session', JSON.stringify(session));
}

function getSession() {
    try {
        return JSON.parse(localStorage.getItem('aethermoor_session') || 'null');
    } catch (_) { return null; }
}

function clearSession() {
    localStorage.removeItem('aethermoor_session');
}

function isLoggedIn() {
    const s = getSession();
    if (!s || !s.token) return false;
    if (s.expires_at && new Date(s.expires_at) < new Date()) {
        clearSession();
        return false;
    }
    return true;
}

// Expose on window for other scripts
window.AmAuth = { getSession, clearSession, isLoggedIn, API_BASE };

// ─── Guards ───────────────────────────────────────────────────────────────────

// If on an auth page and already logged in → go to account
if (['login.html', 'register.html'].some(p => location.pathname.endsWith(p))) {
    if (isLoggedIn()) {
        location.href = 'account/characters.html';
    }
}

// ─── Forms ───────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {

    // ── Login ─────────────────────────────────────────────────────────────────
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('username')?.value?.trim();
            const password = document.getElementById('password')?.value;
            const errorEl  = document.getElementById('login-error');
            const btn      = loginForm.querySelector('[type=submit]');

            if (errorEl) errorEl.classList.add('hidden');
            if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }

            try {
                const resp = await fetch(`${API_BASE}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password }),
                });
                const body = await resp.json();

                if (!resp.ok || !body.ok) throw new Error(apiError(body));

                saveSession(body.data);

                // Redirect to account dashboard or ?redirect param
                const redirect = new URLSearchParams(location.search).get('redirect');
                location.href = redirect || 'account/characters.html';
            } catch (err) {
                if (errorEl) { errorEl.textContent = err.message; errorEl.classList.remove('hidden'); }
                if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
            }
        });
    }

    // ── Register ──────────────────────────────────────────────────────────────
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username  = document.getElementById('username')?.value?.trim();
            const email     = document.getElementById('email')?.value?.trim();
            const password  = document.getElementById('password')?.value;
            const confirm   = document.getElementById('confirm-password')?.value;
            const tos       = document.getElementById('tos')?.checked;
            const errorEl   = document.getElementById('register-error');
            const successEl = document.getElementById('register-success');
            const btn       = registerForm.querySelector('[type=submit]');

            if (errorEl)   errorEl.classList.add('hidden');
            if (successEl) successEl.classList.add('hidden');

            if (password !== confirm) {
                if (errorEl) { errorEl.textContent = 'Passwords do not match.'; errorEl.classList.remove('hidden'); }
                return;
            }
            if (!tos) {
                if (errorEl) { errorEl.textContent = 'You must accept the Terms of Service.'; errorEl.classList.remove('hidden'); }
                return;
            }

            if (btn) { btn.disabled = true; btn.textContent = 'Creating account…'; }

            try {
                const resp = await fetch(`${API_BASE}/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, email, password }),
                });
                const body = await resp.json();

                if (!resp.ok || !body.ok) throw new Error(apiError(body));

                // Auto-login after registration
                saveSession(body.data);

                if (successEl) {
                    successEl.textContent = 'Account created! Redirecting…';
                    successEl.classList.remove('hidden');
                }
                setTimeout(() => { location.href = 'account/characters.html'; }, 1200);
            } catch (err) {
                if (errorEl) { errorEl.textContent = err.message; errorEl.classList.remove('hidden'); }
                if (btn) { btn.disabled = false; btn.textContent = 'Create Account'; }
            }
        });
    }

    // ── Forgot Password ───────────────────────────────────────────────────────
    const forgotForm = document.getElementById('forgot-form');
    if (forgotForm) {
        forgotForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email     = document.getElementById('email')?.value?.trim();
            const errorEl   = document.getElementById('forgot-error');
            const successEl = document.getElementById('forgot-success');
            const btn       = forgotForm.querySelector('[type=submit]');

            if (errorEl)   errorEl.classList.add('hidden');
            if (successEl) successEl.classList.add('hidden');
            if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }

            try {
                const resp = await fetch(`${API_BASE}/auth/forgot-password`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email }),
                });
                const body = await resp.json();
                if (!resp.ok || !body.ok) throw new Error(apiError(body));
                if (successEl) {
                    successEl.textContent = 'If that email is registered, a reset link has been sent. Check your inbox (and spam folder).';
                    successEl.classList.remove('hidden');
                }
                if (btn) btn.textContent = 'Sent!';
            } catch (err) {
                if (errorEl) { errorEl.textContent = err.message; errorEl.classList.remove('hidden'); }
                if (btn) { btn.disabled = false; btn.textContent = 'Send Reset Link'; }
            }
        });
    }

    // ── Reset Password ────────────────────────────────────────────────────────
    const resetForm = document.getElementById('reset-form');
    if (resetForm) {
        const urlToken = new URLSearchParams(location.search).get('token');
        if (!urlToken) {
            const errorEl = document.getElementById('reset-error');
            if (errorEl) { errorEl.textContent = 'Invalid or missing reset token. Please request a new link.'; errorEl.classList.remove('hidden'); }
        }

        resetForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const newPassword = document.getElementById('new-password')?.value;
            const confirm     = document.getElementById('confirm-password')?.value;
            const errorEl     = document.getElementById('reset-error');
            const successEl   = document.getElementById('reset-success');
            const btn         = resetForm.querySelector('[type=submit]');

            if (errorEl) errorEl.classList.add('hidden');

            if (newPassword !== confirm) {
                if (errorEl) { errorEl.textContent = 'Passwords do not match.'; errorEl.classList.remove('hidden'); }
                return;
            }
            if (btn) { btn.disabled = true; btn.textContent = 'Resetting…'; }

            try {
                const resp = await fetch(`${API_BASE}/auth/reset-password`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token: urlToken, new_password: newPassword }),
                });
                const body = await resp.json();
                if (!resp.ok || !body.ok) throw new Error(apiError(body));
                if (successEl) {
                    successEl.textContent = 'Password reset! Redirecting to login…';
                    successEl.classList.remove('hidden');
                }
                setTimeout(() => { location.href = 'login.html'; }, 1800);
            } catch (err) {
                if (errorEl) { errorEl.textContent = err.message; errorEl.classList.remove('hidden'); }
                if (btn) { btn.disabled = false; btn.textContent = 'Reset Password'; }
            }
        });
    }

    // ── Account Recovery ──────────────────────────────────────────────────────
    const recoveryForm = document.getElementById('recovery-form');
    if (recoveryForm) {
        recoveryForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = {
                username:        document.getElementById('username')?.value?.trim(),
                old_email:       document.getElementById('old-email')?.value?.trim(),
                new_email:       document.getElementById('new-email')?.value?.trim(),
                account_details: document.getElementById('account-details')?.value?.trim(),
            };
            const errorEl   = document.getElementById('recovery-error');
            const successEl = document.getElementById('recovery-success');
            const btn       = recoveryForm.querySelector('[type=submit]');

            if (errorEl)   errorEl.classList.add('hidden');
            if (successEl) successEl.classList.add('hidden');
            if (btn) { btn.disabled = true; btn.textContent = 'Submitting…'; }

            try {
                const resp = await fetch(`${API_BASE}/auth/recover`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
                const body = await resp.json();
                if (!resp.ok || !body.ok) throw new Error(apiError(body));
                if (successEl) {
                    successEl.textContent = 'Recovery request submitted. We will review it within 48 hours and contact you at the provided email.';
                    successEl.classList.remove('hidden');
                }
                if (btn) btn.textContent = 'Submitted';
            } catch (err) {
                if (errorEl) { errorEl.textContent = err.message; errorEl.classList.remove('hidden'); }
                if (btn) { btn.disabled = false; btn.textContent = 'Submit Recovery Request'; }
            }
        });
    }

    // ── Logout (on any page with logout button) ───────────────────────────────
    document.querySelectorAll('[data-action="logout"]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            const session = getSession();
            if (session?.token) {
                await fetch(`${API_BASE}/auth/logout`, {
                    method: 'POST',
                    headers: { 'Authorization': 'Bearer ' + session.token },
                }).catch(() => {});
            }
            clearSession();
            location.href = '/website/login.html';
        });
    });

    // ── Real-time checks (register page inline checks) ────────────────────────
    // These are also triggered inline in register.html, but we handle them here
    // in case the page uses this script without inline handlers.

    const usernameInput = document.getElementById('username');
    const usernameStatus = document.getElementById('username-status');
    if (usernameInput && usernameStatus && registerForm) {
        let usernameTimeout;
        usernameInput.addEventListener('input', function () {
            const val = this.value.trim();
            clearTimeout(usernameTimeout);
            if (val.length < 3) {
                usernameStatus.textContent = val.length ? 'Too short (min 3 chars)' : '';
                usernameStatus.className = 'input-status';
                return;
            }
            usernameStatus.textContent = 'Checking…';
            usernameStatus.className = 'input-status checking';
            usernameTimeout = setTimeout(async () => {
                try {
                    const resp = await fetch(`${API_BASE}/auth/check-username`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username: val }),
                    });
                    const body = await resp.json();
                    if (body.ok && body.data.available) {
                        usernameStatus.textContent = '✓ Username available';
                        usernameStatus.className = 'input-status available';
                    } else {
                        usernameStatus.textContent = '✗ Username taken';
                        usernameStatus.className = 'input-status taken';
                    }
                } catch (_) {
                    usernameStatus.textContent = '';
                }
            }, 400);
        });
    }
});
