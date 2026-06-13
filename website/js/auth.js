/** Aethermoor - Website Auth JS */
document.addEventListener('DOMContentLoaded', () => {
    // Dynamic API base URL - auto-detects current server
    const API_BASE = '/api';

    // Login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('username')?.value;
            const password = document.getElementById('password')?.value;
            const errorEl = document.getElementById('login-error');
            const twofaSection = document.getElementById('twofa-section');
            const twofaCode = document.getElementById('twofa-code')?.value;

            try {
                const response = await fetch(`${API_BASE}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });
                const data = await response.json();

                if (!response.ok) throw new Error(data.error || 'Login failed');

                if (data.requires2FA) {
                    twofaSection.classList.remove('hidden');
                    return;
                }

                if (twofaCode) {
                    const verifyResp = await fetch(`${API_BASE}/auth/verify-2fa`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ code: twofaCode, sessionId: data.sessionId })
                    });
                    const verifyData = await verifyResp.json();
                    if (!verifyResp.ok) throw new Error(verifyData.error);
                    localStorage.setItem('aethermoor_session', JSON.stringify(verifyData));
                } else {
                    localStorage.setItem('aethermoor_session', JSON.stringify(data));
                }

                window.location.href = 'index.html';
            } catch (error) {
                if (errorEl) { errorEl.textContent = error.message; errorEl.classList.remove('hidden'); }
            }
        });
    }

    // Register form
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('username')?.value;
            const email = document.getElementById('email')?.value;
            const password = document.getElementById('password')?.value;
            const confirmPassword = document.getElementById('confirm-password')?.value;
            const errorEl = document.getElementById('register-error');

            if (password !== confirmPassword) {
                if (errorEl) { errorEl.textContent = 'Passwords do not match'; errorEl.classList.remove('hidden'); }
                return;
            }

            try {
                const response = await fetch(`${API_BASE}/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, email, password })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || 'Registration failed');
                window.location.href = 'login.html';
            } catch (error) {
                if (errorEl) { errorEl.textContent = error.message; errorEl.classList.remove('hidden'); }
            }
        });
    }

    // Forgot password form
    const forgotForm = document.getElementById('forgot-form');
    if (forgotForm) {
        forgotForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email')?.value;
            const errorEl = document.getElementById('forgot-error');
            const successEl = document.getElementById('forgot-success');

            try {
                const response = await fetch(`${API_BASE}/auth/forgot-password`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error);
                if (successEl) { successEl.textContent = 'Reset link sent! Check your email.'; successEl.classList.remove('hidden'); }
            } catch (error) {
                if (errorEl) { errorEl.textContent = error.message; errorEl.classList.remove('hidden'); }
            }
        });
    }

    // Reset password form
    const resetForm = document.getElementById('reset-form');
    if (resetForm) {
        resetForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const token = new URLSearchParams(window.location.search).get('token');
            const newPassword = document.getElementById('new-password')?.value;
            const confirmPassword = document.getElementById('confirm-password')?.value;
            const errorEl = document.getElementById('reset-error');

            if (newPassword !== confirmPassword) {
                if (errorEl) { errorEl.textContent = 'Passwords do not match'; errorEl.classList.remove('hidden'); }
                return;
            }

            try {
                const response = await fetch(`${API_BASE}/auth/reset-password`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token, newPassword })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error);
                window.location.href = 'login.html';
            } catch (error) {
                if (errorEl) { errorEl.textContent = error.message; errorEl.classList.remove('hidden'); }
            }
        });
    }

    // Account recovery form
    const recoveryForm = document.getElementById('recovery-form');
    if (recoveryForm) {
        recoveryForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const data = {
                username: document.getElementById('username')?.value,
                oldEmail: document.getElementById('old-email')?.value,
                newEmail: document.getElementById('new-email')?.value,
                accountDetails: document.getElementById('account-details')?.value,
                proof: document.getElementById('proof')?.value
            };
            const errorEl = document.getElementById('recovery-error');
            const successEl = document.getElementById('recovery-success');

            try {
                const response = await fetch(`${API_BASE}/auth/recover`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                const result = await response.json();
                if (!response.ok) throw new Error(result.error);
                if (successEl) { successEl.textContent = 'Recovery request submitted! We\'ll review it within 48 hours.'; successEl.classList.remove('hidden'); }
            } catch (error) {
                if (errorEl) { errorEl.textContent = error.message; errorEl.classList.remove('hidden'); }
            }
        });
    }
});
