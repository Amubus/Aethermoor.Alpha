/**
 * Aethermoor - Authentication UI Manager
 * 
 * Handles all authentication-related UI:
 * - Login form
 * - Registration form
 * - Forgot password form
 * - Reset password form
 * - Account recovery form
 * - 2FA verification
 * - Session verification on page load
 * - Redirect to game on success
 */

class AuthManager {
    constructor() {
        this.currentForm = 'login';
        this.pendingLoginData = null;
    }

    // ============================================================
    // Initialization
    // ============================================================

    /** Initialize auth manager and check existing session */
    async init() {
        this.bindEvents();

        // Check for existing valid session
        const api = window.GameAPI;
        if (api && api.isSessionValid()) {
            try {
                const result = await api.verifySession();
                if (result.valid) {
                    // Session valid, go straight to character select
                    this.showCharacterSelect();
                    return;
                }
            } catch (e) {
                // Session invalid, show login
                api.clearSession();
            }
        }

        // Show login screen
        this.showLogin();
    }

    // ============================================================
    // Event Binding
    // ============================================================

    bindEvents() {
        // Login form
        const loginBtn = document.getElementById('login-btn');
        if (loginBtn) loginBtn.addEventListener('click', () => this.handleLogin());

        // Enter key on login fields
        const loginFields = ['login-username', 'login-password'];
        loginFields.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.handleLogin();
            });
        });

        // Register form
        const registerBtn = document.getElementById('register-btn');
        if (registerBtn) registerBtn.addEventListener('click', () => this.handleRegister());

        // Forgot password form
        const forgotBtn = document.getElementById('forgot-btn');
        if (forgotBtn) forgotBtn.addEventListener('click', () => this.handleForgotPassword());

        // 2FA form
        const twofaBtn = document.getElementById('twofa-btn');
        if (twofaBtn) twofaBtn.addEventListener('click', () => this.handle2FA());

        const twofaInput = document.getElementById('twofa-code');
        if (twofaInput) {
            twofaInput.addEventListener('input', (e) => {
                // Auto-submit when 6 digits entered
                if (e.target.value.length === 6) {
                    this.handle2FA();
                }
            });
        }

        // Navigation links
        this.bindNav('show-register', () => this.showForm('register'));
        this.bindNav('show-login', () => this.showForm('login'));
        this.bindNav('forgot-password-link', () => this.showForm('forgot'));
        this.bindNav('back-to-login', () => this.showForm('login'));
        this.bindNav('back-to-login-2fa', () => this.showForm('login'));

        // Character selection
        const enterBtn = document.getElementById('enter-game-btn');
        if (enterBtn) enterBtn.addEventListener('click', () => this.enterGame());

        // "Create New Character" button (opens modal)
        const createBtn = document.getElementById('create-character-btn');
        if (createBtn) createBtn.addEventListener('click', () => {
            document.getElementById('create-character-modal')?.classList.remove('hidden');
            document.getElementById('char-name')?.focus();
        });

        // Cancel button in modal
        const cancelBtn = document.getElementById('char-cancel-btn');
        if (cancelBtn) cancelBtn.addEventListener('click', () => {
            document.getElementById('create-character-modal')?.classList.add('hidden');
        });

        // Submit character creation
        const charCreateBtn = document.getElementById('char-create-btn');
        if (charCreateBtn) charCreateBtn.addEventListener('click', () => this.handleCreateCharacter());

        // Enter key in char name field submits
        const charNameInput = document.getElementById('char-name');
        if (charNameInput) charNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleCreateCharacter();
        });
    }

    /** Handle character creation form submission */
    async handleCreateCharacter() {
        const name      = document.getElementById('char-name')?.value?.trim();
        const classKey  = document.getElementById('char-class')?.value;
        const errorEl   = document.getElementById('char-create-error');
        const submitBtn = document.getElementById('char-create-btn');

        if (errorEl) { errorEl.textContent = ''; errorEl.classList.add('hidden'); }

        if (!name || name.length < 3) {
            if (errorEl) { errorEl.textContent = 'Name must be at least 3 characters.'; errorEl.classList.remove('hidden'); }
            return;
        }
        if (!classKey) {
            if (errorEl) { errorEl.textContent = 'Please select a class.'; errorEl.classList.remove('hidden'); }
            return;
        }

        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Creating…'; }

        try {
            const api = window.GameAPI;
            await api.createCharacter({ name, class: classKey });

            // Close modal and refresh character list
            document.getElementById('create-character-modal')?.classList.add('hidden');
            if (document.getElementById('char-name')) document.getElementById('char-name').value = '';
            await this.loadCharacters();
        } catch (err) {
            if (errorEl) {
                errorEl.textContent = err.message || 'Failed to create character.';
                errorEl.classList.remove('hidden');
            }
        } finally {
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Create'; }
        }
    }

    /** Bind a navigation link to a callback */
    bindNav(elementId, callback) {
        const el = document.getElementById(elementId);
        if (el) {
            el.addEventListener('click', (e) => {
                e.preventDefault();
                callback();
            });
        }
    }

    // ============================================================
    // Form Display
    // ============================================================

    /** Show the auth screen */
    showAuthScreen() {
        document.getElementById('auth-screen')?.classList.remove('hidden');
        document.getElementById('loading-screen')?.classList.add('hidden');
        document.getElementById('character-select')?.classList.add('hidden');
        document.getElementById('game-container')?.classList.add('hidden');
    }

    /** Show a specific form within the auth screen */
    showForm(formName) {
        this.currentForm = formName;

        // Hide all forms
        ['login-form', 'register-form', 'forgot-form', 'twofa-form'].forEach(id => {
            document.getElementById(id)?.classList.add('hidden');
        });

        // Show requested form
        const formId = `${formName}-form`;
        document.getElementById(formId)?.classList.remove('hidden');

        // Clear errors
        this.clearErrors();
    }

    showLogin() {
        this.showAuthScreen();
        this.showForm('login');
    }

    showRegister() {
        this.showAuthScreen();
        this.showForm('register');
    }

    showForgotPassword() {
        this.showAuthScreen();
        this.showForm('forgot');
    }

    show2FA() {
        this.showAuthScreen();
        this.showForm('twofa');
    }

    /** Show character selection screen */
    showCharacterSelect() {
        document.getElementById('auth-screen')?.classList.add('hidden');
        document.getElementById('loading-screen')?.classList.add('hidden');
        document.getElementById('character-select')?.classList.remove('hidden');
        document.getElementById('game-container')?.classList.add('hidden');

        // Load characters
        this.loadCharacters();
    }

    /** Show the game container */
    showGame() {
        document.getElementById('auth-screen')?.classList.add('hidden');
        document.getElementById('loading-screen')?.classList.add('hidden');
        document.getElementById('character-select')?.classList.add('hidden');
        document.getElementById('game-container')?.classList.remove('hidden');
    }

    // ============================================================
    // Error Display
    // ============================================================

    /** Show error on a specific form */
    showError(formName, message) {
        const errorEl = document.getElementById(`${formName}-error`);
        if (errorEl) {
            errorEl.textContent = message;
            errorEl.classList.remove('hidden');
        }
    }

    /** Clear all error displays */
    clearErrors() {
        document.querySelectorAll('.auth-error').forEach(el => {
            el.classList.add('hidden');
            el.textContent = '';
        });
        document.querySelectorAll('.auth-success').forEach(el => {
            el.classList.add('hidden');
            el.textContent = '';
        });
    }

    /** Show success message on a form */
    showSuccess(formName, message) {
        const successEl = document.getElementById(`${formName}-success`);
        if (successEl) {
            successEl.textContent = message;
            successEl.classList.remove('hidden');
        }
    }

    // ============================================================
    // Login Handler
    // ============================================================

    async handleLogin() {
        const username = document.getElementById('login-username')?.value?.trim();
        const password = document.getElementById('login-password')?.value;
        const rememberMe = document.getElementById('remember-me')?.checked;

        if (!username || !password) {
            this.showError('login', 'Please enter both username and password.');
            return;
        }

        try {
            const api = window.GameAPI;
            const result = await api.login(username, password);

            if (result.requires2FA) {
                // Store session ID for 2FA verification
                this.pendingLoginData = { sessionId: result.sessionId };
                this.show2FA();
                return;
            }

            // Save session — normalise PHP format { token, account, expires_at } to game format
            const expiry = result.expires_at
                ? new Date(result.expires_at).getTime()
                : result.expiresIn
                    ? Date.now() + result.expiresIn * 1000
                    : Date.now() + 30 * 24 * 3600 * 1000; // 30 days fallback
            api.saveSession({
                token: result.token,
                expiry,
                refreshToken: result.refreshToken || null,
                playerId: result.playerId || (result.account && result.account.id) || null,
                characterId: result.characterId || null,
            });

            // Perform encryption handshake
            if (window.EncryptionManager) {
                await window.EncryptionManager.handshake(api);
            }

            // Go to character select
            this.showCharacterSelect();

        } catch (error) {
            const message = error.message || 'Login failed. Please check your credentials.';
            this.showError('login', message);
            window.ErrorHandler?.capture(error, { type: 'auth', severity: 'medium' });
        }
    }

    // ============================================================
    // Registration Handler
    // ============================================================

    async handleRegister() {
        const username = document.getElementById('reg-username')?.value?.trim();
        const email = document.getElementById('reg-email')?.value?.trim();
        const password = document.getElementById('reg-password')?.value;
        const confirmPassword = document.getElementById('reg-password-confirm')?.value;
        const tosAccepted = document.getElementById('reg-tos')?.checked;

        // Validation
        if (!username || !email || !password || !confirmPassword) {
            this.showError('register', 'Please fill in all fields.');
            return;
        }

        if (username.length < 3 || username.length > 20) {
            this.showError('register', 'Username must be 3-20 characters.');
            return;
        }

        if (!email.includes('@') || !email.includes('.')) {
            this.showError('register', 'Please enter a valid email address.');
            return;
        }

        if (password.length < 8) {
            this.showError('register', 'Password must be at least 8 characters.');
            return;
        }

        if (password !== confirmPassword) {
            this.showError('register', 'Passwords do not match.');
            return;
        }

        if (!tosAccepted) {
            this.showError('register', 'You must accept the Terms of Service.');
            return;
        }

        try {
            const api = window.GameAPI;
            await api.register(username, email, password);

            this.showSuccess('register', 'Account created! You can now log in.');
            this.showForm('login');

            // Pre-fill username
            const loginUsername = document.getElementById('login-username');
            if (loginUsername) loginUsername.value = username;

        } catch (error) {
            this.showError('register', error.message || 'Registration failed. Please try again.');
            window.ErrorHandler?.capture(error, { type: 'auth', severity: 'medium' });
        }
    }

    // ============================================================
    // Forgot Password Handler
    // ============================================================

    async handleForgotPassword() {
        const email = document.getElementById('forgot-email')?.value?.trim();

        if (!email) {
            this.showError('forgot', 'Please enter your email address.');
            return;
        }

        try {
            const api = window.GameAPI;
            await api.forgotPassword(email);
            this.showSuccess('forgot', 'If an account exists with that email, a reset link has been sent.');
        } catch (error) {
            this.showError('forgot', error.message || 'Failed to send reset email.');
        }
    }

    // ============================================================
    // 2FA Handler
    // ============================================================

    async handle2FA() {
        const code = document.getElementById('twofa-code')?.value?.trim();

        if (!code || code.length !== 6) {
            this.showError('twofa', 'Please enter a valid 6-digit code.');
            return;
        }

        try {
            const api = window.GameAPI;
            const result = await api.verify2FA(code, this.pendingLoginData?.sessionId);

            api.saveSession({
                token: result.token,
                expiry: Date.now() + (result.expiresIn * 1000),
                refreshToken: result.refreshToken,
                playerId: result.playerId,
                characterId: null
            });

            this.pendingLoginData = null;
            this.showCharacterSelect();

        } catch (error) {
            this.showError('twofa', error.message || 'Invalid 2FA code. Please try again.');
        }
    }

    // ============================================================
    // Character Selection
    // ============================================================

    async loadCharacters() {
        const listEl = document.getElementById('character-list');
        if (!listEl) return;

        listEl.innerHTML = '<div class="spinner"></div>';

        try {
            const api = window.GameAPI;
            const result = await api.getCharacters();

            if (result.characters && result.characters.length > 0) {
                listEl.innerHTML = result.characters.map(char => `
                    <div class="character-card" data-id="${char.id}" onclick="window.AuthManager.selectCharacter('${char.id}')">
                        <div class="char-name">${this.escapeHtml(char.name)}</div>
                        <div class="char-class">${this.escapeHtml(char.class || char.classPrimary || 'Unknown')}</div>
                        <div class="char-level">Level ${char.level}</div>
                        <div class="char-zone">${this.escapeHtml(char.currentZone || 'New Game')}</div>
                    </div>
                `).join('');
            } else {
                listEl.innerHTML = '<p style="color: #a090b0; text-align: center;">No characters found. Create one to begin!</p>';
            }
        } catch (error) {
            listEl.innerHTML = '<p style="color: #e74c3c; text-align: center;">Failed to load characters.</p>';
            window.ErrorHandler?.capture(error, { type: 'auth', severity: 'medium' });
        }
    }

    selectCharacter(characterId) {
        document.querySelectorAll('.character-card').forEach(card => {
            card.classList.toggle('selected', card.dataset.id === characterId);
        });

        this.selectedCharacterId = characterId;

        const enterBtn = document.getElementById('enter-game-btn');
        if (enterBtn) enterBtn.disabled = false;
    }

    /** Enter the game with selected character */
    async enterGame() {
        if (!this.selectedCharacterId) {
            const errorEl = document.getElementById('character-select-error');
            if (errorEl) {
                errorEl.textContent = 'Please select a character.';
                errorEl.classList.remove('hidden');
            }
            return;
        }

        try {
            const api = window.GameAPI;
            const charId = parseInt(this.selectedCharacterId, 10);

            // Store character ID on API so timers and sync can use it
            api.characterId = charId;

            // Persist character ID in session so resume on refresh works
            try {
                const session = JSON.parse(localStorage.getItem('aethermoor_session') || '{}');
                session.characterId = charId;
                localStorage.setItem('aethermoor_session', JSON.stringify(session));
            } catch (_) {}

            // Fetch full world state via HTTP (no WebSocket needed)
            const result = await api.joinGame(charId);
            api.isConnected = true;
            api.gameSocketReady = true;
            api.startTimers();

            // Show game canvas
            this.showGame();

            // Bootstrap the game engine via the world_state event pipeline
            api.handleGameMessage({ type: 'world_state', data: result });

        } catch (error) {
            const errorEl = document.getElementById('character-select-error');
            if (errorEl) {
                errorEl.textContent = error.message || 'Failed to join game.';
                errorEl.classList.remove('hidden');
            }
            window.ErrorHandler?.capture(error, { type: 'game_logic', severity: 'high' });
        }
    }

    // ============================================================
    // Utility
    // ============================================================

    /** Escape HTML to prevent XSS */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Global auth manager instance
window.AuthManager = new AuthManager();
