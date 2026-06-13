/**
 * Aethermoor - API Communication Layer
 * 
 * Handles all server communication with the 3 backend servers:
 * - Login Server: port 5001 (authentication, account management)
 * - Game Server: port 5002 (game state, world data, entities)
 * - Chat Server: port 5003 (messaging, guild chat, trade chat)
 * 
 * Features:
 * - Request queue with retry logic (max 3 retries)
 * - Session token management with auto-refresh
 * - Auto-save timer (every 60 seconds)
 * - Position sync (every 200ms)
 * - Reconnection logic with exponential backoff
 * - Encryption wrapper for all requests
 * - Error handling with auto-ticket generation for critical errors
 */

class GameAPI {
    constructor() {
        // Server endpoints - dynamically detected from current location
        // For single-server deployment (shared hosting), all routes use same origin
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.hostname;
        const port = window.location.port || (window.location.protocol === 'https:' ? '443' : '80');
        
        this.servers = {
            // Single server mode: all API calls go through same origin
            login: { host: host, port: port, protocol: window.location.protocol.replace(':',''), baseUrl: '' },
            game: { host: host, port: port, protocol: protocol, baseUrl: '' },
            chat: { host: host, port: port, protocol: protocol, baseUrl: '' }
        };

        // Session management
        this.sessionToken = null;
        this.sessionExpiry = null;
        this.refreshToken = null;
        this.playerId = null;
        this.characterId = null;

        // Request queue
        this.requestQueue = [];
        this.maxRetries = 3;
        this.retryDelay = 1000; // Base delay in ms
        this.isProcessingQueue = false;

        // WebSocket connections
        this.gameSocket = null;
        this.chatSocket = null;
        this.gameSocketReady = false;
        this.chatSocketReady = false;

        // Timers
        this.autoSaveTimer = null;
        this.positionSyncTimer = null;
        this.sessionRefreshTimer = null;
        this.pingTimer = null;

        // State
        this.isConnected = false;
        this.isReconnecting = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 10;
        this.lastPing = 0;
        this.messageHandlers = {};
        this.pendingRequests = new Map();
        this.requestIdCounter = 0;

        // Encryption reference (set after encryption.js loads)
        this.encryption = null;
        this.errorHandler = null;
    }

    /**
     * Initialize the API layer
     * Sets up encryption and error handler references
     */
    init(encryption, errorHandler) {
        this.encryption = encryption;
        this.errorHandler = errorHandler;
        this.loadSession();
    }

    // ============================================================
    // URL Helpers
    // ============================================================

    /** Build URL for API endpoints - uses relative path for single-server deployment */
    _loginUrl(path) {
        // Single server mode: use relative URLs
        return `/api${path}`;
    }

    /** Build URL for API endpoints - uses relative path for single-server deployment */
    _gameUrl(path) {
        // Single server mode: use relative URLs
        return `/api${path}`;
    }

    // ============================================================
    // Session Management
    // ============================================================

    /** Load session from localStorage */
    loadSession() {
        try {
            const data = JSON.parse(localStorage.getItem('aethermoor_session'));
            if (data && data.token && data.expiry > Date.now()) {
                this.sessionToken = data.token;
                this.sessionExpiry = data.expiry;
                this.refreshToken = data.refreshToken;
                this.playerId = data.playerId;
                this.characterId = data.characterId;
                return true;
            }
        } catch (e) {
            // Session invalid or corrupted
        }
        this.clearSession();
        return false;
    }

    /** Save session to localStorage */
    saveSession(data) {
        const session = {
            token: data.token,
            expiry: data.expiry,
            refreshToken: data.refreshToken,
            playerId: data.playerId,
            characterId: data.characterId
        };
        localStorage.setItem('aethermoor_session', JSON.stringify(session));
        this.sessionToken = data.token;
        this.sessionExpiry = data.expiry;
        this.refreshToken = data.refreshToken;
        this.playerId = data.playerId;
        this.characterId = data.characterId;
    }

    /** Clear session data */
    clearSession() {
        this.sessionToken = null;
        this.sessionExpiry = null;
        this.refreshToken = null;
        this.playerId = null;
        this.characterId = null;
        localStorage.removeItem('aethermoor_session');
    }

    /** Check if session is valid */
    isSessionValid() {
        return this.sessionToken && this.sessionExpiry > Date.now();
    }

    // ============================================================
    // HTTP Request Helper with Encryption
    // ============================================================

    /**
     * Make an encrypted HTTP request
     * @param {string} method - HTTP method
     * @param {string} url - Full URL
     * @param {object} body - Request body (will be encrypted)
     * @param {object} headers - Additional headers
     * @returns {Promise<object>} Decrypted response
     */
    async request(method, url, body = null, headers = {}) {
        const requestId = ++this.requestIdCounter;

        // Add auth header
        headers['Authorization'] = `Bearer ${this.sessionToken}`;
        headers['Content-Type'] = 'application/json';
        headers['X-Request-Id'] = requestId;

        // Encrypt body if present
        let encryptedBody = null;
        if (body && this.encryption) {
            encryptedBody = await this.encryption.encrypt(JSON.stringify(body));
        } else if (body) {
            encryptedBody = JSON.stringify(body);
        }

        const fetchOptions = {
            method,
            headers,
            credentials: 'include'
        };

        if (encryptedBody && method !== 'GET') {
            fetchOptions.body = typeof encryptedBody === 'string' ? encryptedBody : JSON.stringify(encryptedBody);
        }

        try {
            const response = await fetch(url, fetchOptions);
            const data = await response.json();

            // Decrypt response if encrypted
            let decryptedData = data;
            if (data.encrypted && this.encryption) {
                decryptedData = JSON.parse(await this.encryption.decrypt(data.encrypted));
            }

            // Handle session expiry
            if (response.status === 401) {
                await this.handleSessionExpired();
                throw new Error('Session expired');
            }

            // Handle errors
            if (!response.ok) {
                throw new Error(decryptedData.error || `HTTP ${response.status}`);
            }

            return decryptedData;
        } catch (error) {
            this.errorHandler?.capture(error, { context: { url, method, requestId } });
            throw error;
        }
    }

    // ============================================================
    // Request Queue with Retry
    // ============================================================

    /**
     * Add a request to the queue
     * @param {string} method - HTTP method
     * @param {string} url - URL
     * @param {object} body - Request body
     * @param {number} retries - Remaining retries
     * @returns {Promise}
     */
    queueRequest(method, url, body = null, retries = this.maxRetries) {
        return new Promise((resolve, reject) => {
            this.requestQueue.push({
                method, url, body, retries,
                resolve, reject,
                timestamp: Date.now()
            });
            this.processQueue();
        });
    }

    /** Process queued requests sequentially */
    async processQueue() {
        if (this.isProcessingQueue || this.requestQueue.length === 0) return;
        this.isProcessingQueue = true;

        while (this.requestQueue.length > 0) {
            const req = this.requestQueue[0];

            // Skip stale requests (older than 30s)
            if (Date.now() - req.timestamp > 30000) {
                this.requestQueue.shift();
                req.reject(new Error('Request timeout'));
                continue;
            }

            try {
                const result = await this.request(req.method, req.url, req.body);
                this.requestQueue.shift();
                req.resolve(result);
            } catch (error) {
                if (req.retries > 0) {
                    req.retries--;
                    // Exponential backoff
                    const delay = this.retryDelay * Math.pow(2, this.maxRetries - req.retries);
                    await new Promise(r => setTimeout(r, delay));
                } else {
                    this.requestQueue.shift();
                    req.reject(error);
                }
            }
        }

        this.isProcessingQueue = false;
    }

    // ============================================================
    // Session Refresh
    // ============================================================

    async handleSessionExpired() {
        if (this.refreshToken) {
            try {
                const response = await fetch(this._loginUrl('/auth/refresh'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ refreshToken: this.refreshToken })
                });
                const data = await response.json();
                if (data.token) {
                    this.saveSession({
                        token: data.token,
                        expiry: Date.now() + (data.expiresIn * 1000),
                        refreshToken: data.refreshToken || this.refreshToken,
                        playerId: this.playerId,
                        characterId: this.characterId
                    });
                    return;
                }
            } catch (e) {
                // Refresh failed, will need re-login
            }
        }
        this.clearSession();
        // Redirect to login
        if (window.AuthManager) {
            window.AuthManager.showLogin();
        }
    }

    // ============================================================
    // LOGIN SERVER API (Port 5001)
    // ============================================================

    /**
     * POST /api/auth/login
     * Authenticate user credentials
     * @param {string} username
     * @param {string} password
     * @returns {object} { token, expiresIn, refreshToken, playerId, requires2FA }
     */
    async login(username, password) {
        return this.request('POST', this._loginUrl('/auth/login'), { username, password });
    }

    /**
     * POST /api/auth/register
     * Create a new account
     * @param {string} username
     * @param {string} email
     * @param {string} password
     * @returns {object} { success, playerId }
     */
    async register(username, email, password) {
        return this.request('POST', this._loginUrl('/auth/register'), { username, email, password });
    }

    /**
     * POST /api/auth/forgot-password
     * Request password reset email
     * @param {string} email
     * @returns {object} { success, message }
     */
    async forgotPassword(email) {
        return this.request('POST', this._loginUrl('/auth/forgot-password'), { email });
    }

    /**
     * POST /api/auth/reset-password
     * Reset password with token
     * @param {string} token
     * @param {string} newPassword
     * @returns {object} { success }
     */
    async resetPassword(token, newPassword) {
        return this.request('POST', this._loginUrl('/auth/reset-password'), { token, newPassword });
    }

    /**
     * POST /api/auth/recover
     * Account recovery request
     * @param {object} recoveryData
     * @returns {object} { success, ticketId }
     */
    async recoverAccount(recoveryData) {
        return this.request('POST', this._loginUrl('/auth/recover'), recoveryData);
    }

    /**
     * POST /api/auth/verify-2fa
     * Verify 2FA code
     * @param {string} code
     * @param {string} sessionId
     * @returns {object} { token, expiresIn, refreshToken, playerId }
     */
    async verify2FA(code, sessionId) {
        return this.request('POST', this._loginUrl('/auth/verify-2fa'), { code, sessionId });
    }

    /**
     * GET /api/auth/verify-session
     * Check if current session is valid
     * @returns {object} { valid, playerId, characterId }
     */
    async verifySession() {
        return this.request('GET', this._loginUrl('/auth/verify-session'));
    }

    /**
     * POST /api/auth/logout
     * Invalidate session
     * @returns {object} { success }
     */
    async logout() {
        try {
            await this.request('POST', this._loginUrl('/auth/logout'));
        } catch (e) {
            // Ignore errors on logout
        }
        this.clearSession();
        this.disconnect();
    }

    // ============================================================
    // GAME SERVER API (Port 5002) - REST Endpoints
    // ============================================================

    /**
     * GET /api/characters
     * List all characters for the player
     * @returns {object} { characters: [{ id, name, class, level, zone, lastPlayed }] }
     */
    async getCharacters() {
        return this.request('GET', this._gameUrl('/characters'));
    }

    /**
     * POST /api/characters
     * Create a new character
     * @param {object} data { name, class, difficulty }
     * @returns {object} { characterId, name, class, level }
     */
    async createCharacter(data) {
        return this.request('POST', this._gameUrl('/characters'), data);
    }

    /**
     * DELETE /api/characters/:id
     * Delete a character
     * @param {string} characterId
     * @returns {object} { success }
     */
    async deleteCharacter(characterId) {
        return this.request('DELETE', this._gameUrl(`/characters/${characterId}`));
    }

    /**
     * POST /api/game/join
     * Join the game world with a character
     * @param {string} characterId
     * @returns {object} { worldState, playerData, inventory, skills, quests }
     */
    async joinGame(characterId) {
        return this.request('POST', this._gameUrl('/game/join'), { characterId });
    }

    /**
     * POST /api/game/save
     * Save game state (auto-save)
     * @param {object} gameState
     * @returns {object} { success, timestamp }
     */
    async saveGame(gameState) {
        return this.request('POST', this._gameUrl('/game/save'), gameState);
    }

    /**
     * GET /api/game/world/:zoneId
     * Get zone data
     * @param {string} zoneId
     * @returns {object} { zone, tiles, entities, exits, npcs }
     */
    async getZoneData(zoneId) {
        return this.request('GET', this._gameUrl(`/game/world/${zoneId}`));
    }

    /**
     * GET /api/game/inventory
     * Get player inventory
     * @returns {object} { items, gold, capacity }
     */
    async getInventory() {
        return this.request('GET', this._gameUrl('/game/inventory'));
    }

    /**
     * POST /api/game/inventory/move
     * Move item in inventory
     * @param {object} data { fromSlot, toSlot }
     * @returns {object} { success, inventory }
     */
    async moveInventoryItem(data) {
        return this.request('POST', this._gameUrl('/game/inventory/move'), data);
    }

    /**
     * POST /api/game/inventory/equip
     * Equip an item
     * @param {object} data { slot, itemId }
     * @returns {object} { success, stats }
     */
    async equipItem(data) {
        return this.request('POST', this._gameUrl('/game/inventory/equip'), data);
    }

    /**
     * POST /api/game/inventory/use
     * Use a consumable item
     * @param {object} data { slot }
     * @returns {object} { success, effect }
     */
    async useItem(data) {
        return this.request('POST', this._gameUrl('/game/inventory/use'), data);
    }

    /**
     * POST /api/game/inventory/drop
     * Drop an item
     * @param {object} data { slot, quantity }
     * @returns {object} { success }
     */
    async dropItem(data) {
        return this.request('POST', this._gameUrl('/game/inventory/drop'), data);
    }

    /**
     * GET /api/game/skills
     * Get player skills and skill tree
     * @returns {object} { skills, skillPoints, allocatedNodes }
     */
    async getSkills() {
        return this.request('GET', this._gameUrl('/game/skills'));
    }

    /**
     * POST /api/game/skills/allocate
     * Allocate a skill point
     * @param {object} data { nodeId }
     * @returns {object} { success, skillPoints, stats }
     */
    async allocateSkill(data) {
        return this.request('POST', this._gameUrl('/game/skills/allocate'), data);
    }

    /**
     * POST /api/game/skills/respec
     * Respec all skill points
     * @returns {object} { success, skillPoints }
     */
    async respecSkills() {
        return this.request('POST', this._gameUrl('/game/skills/respec'));
    }

    /**
     * GET /api/game/skills/tree-data
     * Get passive tree definition (nodes, connections)
     * @returns {object} { nodes, connections, classes, total_nodes }
     */
    async getSkillTree() {
        return this.request('GET', this._gameUrl('/game/skills/tree-data'));
    }

    /**
     * POST /api/game/skills/partial-respec
     * Partial respec: refund specific nodes
     * @param {object} data { nodeIds }
     * @returns {object} { success, skillPoints, refunded }
     */
    async partialRespec(data) {
        return this.request('POST', this._gameUrl('/game/skills/partial-respec'), data);
    }

    /**
     * POST /api/game/skills/insert-jewel
     * Insert a jewel into a socket
     * @param {object} data { socketNodeId, jewelId }
     * @returns {object} { success, socketNodeId, jewel, synergy }
     */
    async insertJewel(data) {
        return this.request('POST', this._gameUrl('/game/skills/insert-jewel'), data);
    }

    /**
     * POST /api/game/skills/remove-jewel
     * Remove a jewel from a socket
     * @param {object} data { socketNodeId }
     * @returns {object} { success, jewel }
     */
    async removeJewel(data) {
        return this.request('POST', this._gameUrl('/game/skills/remove-jewel'), data);
    }

    /**
     * POST /api/game/skills/ascendancy/allocate
     * Allocate an ascendancy node
     * @param {object} data { nodeId, ascendancyId }
     * @returns {object} { success, ascendancyPoints, nodeId }
     */
    async allocateAscendancy(data) {
        return this.request('POST', this._gameUrl('/game/skills/ascendancy/allocate'), data);
    }

    /**
     * POST /api/game/skills/gem/socket
     * Socket a skill gem into an item
     * @param {object} data { gemId, itemId, socketIndex }
     * @returns {object} { success, gem }
     */
    async socketGem(data) {
        return this.request('POST', this._gameUrl('/game/skills/gem/socket'), data);
    }

    /**
     * POST /api/game/skills/gem/unsocket
     * Unsocket a skill gem from an item
     * @param {object} data { gemId }
     * @returns {object} { success, gem }
     */
    async unsocketGem(data) {
        return this.request('POST', this._gameUrl('/game/skills/gem/unsocket'), data);
    }

    /**
     * GET /api/game/quests
     * Get player quests
     * @returns {object} { active, completed, failed }
     */
    async getQuests() {
        return this.request('GET', this._gameUrl('/game/quests'));
    }

    /**
     * POST /api/game/quests/accept
     * Accept a quest
     * @param {string} questId
     * @returns {object} { success, quest }
     */
    async acceptQuest(questId) {
        return this.request('POST', this._gameUrl('/game/quests/accept'), { questId });
    }

    /**
     * POST /api/game/quests/turnin
     * Turn in a completed quest
     * @param {string} questId
     * @returns {object} { success, rewards }
     */
    async turnInQuest(questId) {
        return this.request('POST', this._gameUrl('/game/quests/turnin'), { questId });
    }

    /**
     * GET /api/game/codex
     * Get codex entries
     * @returns {object} { entries, categories }
     */
    async getCodex() {
        return this.request('GET', this._gameUrl('/game/codex'));
    }

    /**
     * GET /api/game/proficiencies
     * Get proficiency levels
     * @returns {object} { proficiencies }
     */
    async getProficiencies() {
        return this.request('GET', this._gameUrl('/game/proficiencies'));
    }

    /**
     * GET /api/game/reputation
     * Get faction reputation
     * @returns {object} { factions }
     */
    async getReputation() {
        return this.request('GET', this._gameUrl('/game/reputation'));
    }

    /**
     * GET /api/game/challenges
     * Get daily/weekly challenges
     * @returns {object} { daily, weekly }
     */
    async getChallenges() {
        return this.request('GET', this._gameUrl('/game/challenges'));
    }

    /**
     * POST /api/game/challenges/claim
     * Claim challenge reward
     * @param {string} challengeId
     * @returns {object} { success, rewards }
     */
    async claimChallenge(challengeId) {
        return this.request('POST', this._gameUrl('/game/challenges/claim'), { challengeId });
    }

    /**
     * GET /api/game/mail
     * Get player mail
     * @returns {object} { mails }
     */
    async getMail() {
        return this.request('GET', this._gameUrl('/game/mail'));
    }

    /**
     * POST /api/game/mail/claim
     * Claim mail attachment
     * @param {string} mailId
     * @returns {object} { success, items }
     */
    async claimMail(mailId) {
        return this.request('POST', this._gameUrl('/game/mail/claim'), { mailId });
    }

    /**
     * POST /api/game/mail/send
     * Send mail to another player
     * @param {object} data { recipient, subject, body, items, gold }
     * @returns {object} { success }
     */
    async sendMail(data) {
        return this.request('POST', this._gameUrl('/game/mail/send'), data);
    }

    /**
     * GET /api/game/friends
     * Get friends list
     * @returns {object} { friends, blocked }
     */
    async getFriends() {
        return this.request('GET', this._gameUrl('/game/friends'));
    }

    /**
     * POST /api/game/friends/add
     * Add a friend
     * @param {string} playerName
     * @returns {object} { success }
     */
    async addFriend(playerName) {
        return this.request('POST', this._gameUrl('/game/friends/add'), { playerName });
    }

    /**
     * POST /api/game/friends/remove
     * Remove a friend
     * @param {string} friendId
     * @returns {object} { success }
     */
    async removeFriend(friendId) {
        return this.request('POST', this._gameUrl('/game/friends/remove'), { friendId });
    }

    /**
     * POST /api/game/friends/block
     * Block a player
     * @param {string} playerName
     * @returns {object} { success }
     */
    async blockPlayer(playerName) {
        return this.request('POST', this._gameUrl('/game/friends/block'), { playerName });
    }

    /**
     * GET /api/game/guild
     * Get guild info
     * @returns {object} { guild, members, missions }
     */
    async getGuild() {
        return this.request('GET', this._gameUrl('/game/guild'));
    }

    /**
     * POST /api/game/guild/create
     * Create a guild
     * @param {object} data { name, tag }
     * @returns {object} { success, guild }
     */
    async createGuild(data) {
        return this.request('POST', this._gameUrl('/game/guild/create'), data);
    }

    /**
     * GET /api/game/trade/listings
     * Get trade listings
     * @param {object} params { search, filters }
     * @returns {object} { listings, total }
     */
    async getTradeListings(params) {
        const query = new URLSearchParams(params).toString();
        return this.request('GET', this._gameUrl(`/game/trade/listings?${query}`));
    }

    /**
     * POST /api/game/trade/create
     * Create a trade listing
     * @param {object} data { itemId, price, quantity }
     * @returns {object} { success, listingId }
     */
    async createTradeListing(data) {
        return this.request('POST', this._gameUrl('/game/trade/create'), data);
    }

    /**
     * POST /api/game/trade/purchase
     * Purchase a listing
     * @param {string} listingId
     * @returns {object} { success, item }
     */
    async purchaseListing(listingId) {
        return this.request('POST', this._gameUrl('/game/trade/purchase'), { listingId });
    }

    /**
     * POST /api/game/npc/interact
     * Interact with an NPC
     * @param {object} data { npcId, action }
     * @returns {object} { dialogue, options, vendorInventory }
     */
    async interactNPC(data) {
        return this.request('POST', this._gameUrl('/game/npc/interact'), data);
    }

    /**
     * POST /api/game/npc/buy
     * Buy from vendor
     * @param {object} data { npcId, itemId, quantity }
     * @returns {object} { success, item, gold }
     */
    async buyFromVendor(data) {
        return this.request('POST', this._gameUrl('/game/npc/buy'), data);
    }

    /**
     * POST /api/game/npc/sell
     * Sell to vendor
     * @param {object} data { npcId, slot }
     * @returns {object} { success, gold }
     */
    async sellToVendor(data) {
        return this.request('POST', this._gameUrl('/game/npc/sell'), data);
    }

    /**
     * POST /api/game/craft
     * Craft an item
     * @param {object} data { recipeId, materials }
     * @returns {object} { success, item }
     */
    async craftItem(data) {
        return this.request('POST', this._gameUrl('/game/craft'), data);
    }

    /**
     * POST /api/game/cook
     * Cook food
     * @param {object} data { recipeId }
     * @returns {object} { success, item }
     */
    async cookFood(data) {
        return this.request('POST', this._gameUrl('/game/cook'), data);
    }

    /**
     * POST /api/game/gather
     * Gather from a node
     * @param {object} data { nodeId, toolSlot }
     * @returns {object} { success, items, proficiencyXP }
     */
    async gatherNode(data) {
        return this.request('POST', this._gameUrl('/game/gather'), data);
    }

    /**
     * POST /api/game/fishing/cast
     * Cast fishing line
     * @param {object} data { spotId }
     * @returns {object} { success }
     */
    async castFishingLine(data) {
        return this.request('POST', this._gameUrl('/game/fishing/cast'), data);
    }

    /**
     * POST /api/game/fishing/reel
     * Reel in fish (timing mini-game result)
     * @param {object} data { accuracy }
     * @returns {object} { success, catch }
     */
    async reelFish(data) {
        return this.request('POST', this._gameUrl('/game/fishing/reel'), data);
    }

    /**
     * POST /api/game/report-bug
     * Submit a bug report
     * @param {object} data
     * @returns {object} { success, reportId }
     */
    async reportBug(data) {
        return this.request('POST', this._gameUrl('/game/report-bug'), data);
    }

    /**
     * POST /api/game/settings/save
     * Save player settings
     * @param {object} settings
     * @returns {object} { success }
     */
    async saveSettings(settings) {
        return this.request('POST', this._gameUrl('/game/settings/save'), settings);
    }

    /**
     * GET /api/game/settings
     * Load player settings
     * @returns {object} { settings }
     */
    async loadSettings() {
        return this.request('GET', this._gameUrl('/game/settings'));
    }

    // ============================================================
    // DEATH & RESPAWN (Port 5002)
    // ============================================================

    /**
     * POST /api/game/death
     * Handle character death
     * @param {object} data { character_id, cause }
     * @returns {object} { success, xp_loss, death_count }
     */
    async handleDeath(data) {
        return this.request('POST', this._gameUrl('/game/death'), data);
    }

    /**
     * POST /api/game/respawn
     * Respawn at saved spawn point
     * @param {object} data { character_id }
     * @returns {object} { success, position, zone, hp, max_hp, mana, max_mana }
     */
    async respawn(data) {
        return this.request('POST', this._gameUrl('/game/respawn'), data);
    }

    /**
     * POST /api/game/respawn-at
     * Respawn at a specific waypoint
     * @param {object} data { character_id, waypoint_id }
     * @returns {object} { success, position, zone }
     */
    async respawnAt(data) {
        return this.request('POST', this._gameUrl('/game/respawn-at'), data);
    }

    /**
     * POST /api/game/set-spawn-point
     * Set the character's spawn point
     * @param {object} data { character_id, waypoint_id?, zone_id?, default? }
     * @returns {object} { success, message }
     */
    async setSpawnPoint(data) {
        return this.request('POST', this._gameUrl('/game/set-spawn-point'), data);
    }

    /**
     * GET /api/game/get-spawn-point
     * Get current spawn point
     * @param {number} characterId
     * @returns {object} { success, spawn_zone, spawn_x, spawn_y, current_zone, is_alive }
     */
    async getSpawnPoint(characterId) {
        return this.request('GET', this._gameUrl(`/game/get-spawn-point?character_id=${characterId}`));
    }

    /**
     * GET /api/game/waypoints
     * List unlocked waypoints
     * @param {number} characterId
     * @returns {object} { success, waypoints, spawn_point }
     */
    async getWaypoints(characterId) {
        return this.request('GET', this._gameUrl(`/game/waypoints?character_id=${characterId}`));
    }

    /**
     * POST /api/game/waypoints/unlock
     * Unlock a waypoint in current zone
     * @param {object} data { character_id, zone_id }
     * @returns {object} { success, message, waypoint }
     */
    async unlockWaypoint(data) {
        return this.request('POST', this._gameUrl('/game/waypoints/unlock'), data);
    }

    // ============================================================
    // WEBSOCKET - Game Server (Port 5002)
    // ============================================================

    /** Connect to game server WebSocket */
    connectGameServer() {
        return new Promise((resolve, reject) => {
            const wsUrl = `${this.servers.game.protocol}://${this.servers.game.host}:${this.servers.game.port}/ws/game`;

            try {
                this.gameSocket = new WebSocket(wsUrl);

                this.gameSocket.onopen = () => {
                    this.gameSocketReady = true;
                    this.reconnectAttempts = 0;
                    // Authenticate the WebSocket connection
                    this.gameSocket.send(JSON.stringify({
                        type: 'auth',
                        token: this.sessionToken,
                        characterId: this.characterId
                    }));
                    resolve();
                };

                this.gameSocket.onmessage = (event) => {
                    try {
                        const message = JSON.parse(event.data);
                        this.handleGameMessage(message);
                    } catch (e) {
                        this.errorHandler?.capture(e, { context: 'game_ws_parse' });
                    }
                };

                this.gameSocket.onclose = (event) => {
                    this.gameSocketReady = false;
                    this.handleGameDisconnect(event);
                };

                this.gameSocket.onerror = (error) => {
                    this.errorHandler?.capture(error, { context: 'game_ws_error' });
                    reject(error);
                };
            } catch (error) {
                this.errorHandler?.capture(error, { context: 'game_ws_connect' });
                reject(error);
            }
        });
    }

    /** Send a message to the game server */
    sendGameMessage(data) {
        if (this.gameSocket && this.gameSocket.readyState === WebSocket.OPEN) {
            const message = JSON.stringify({
                ...data,
                timestamp: Date.now(),
                requestId: ++this.requestIdCounter
            });
            this.gameSocket.send(message);
            return true;
        }
        return false;
    }

    /** Handle incoming game server messages */
    handleGameMessage(message) {
        const { type, data } = message;

        // Route to registered handlers
        if (this.messageHandlers[type]) {
            this.messageHandlers[type].forEach(handler => handler(data));
        }

        // Handle specific message types
        switch (type) {
            case 'pong':
                this.lastPing = Date.now() - (data?.timestamp || Date.now());
                break;
            case 'entity_update':
                // Handled by game engine
                break;
            case 'damage':
                // Handled by combat system
                break;
            case 'loot_drop':
                // Handled by inventory/loot system
                break;
            case 'chat':
                // Forward to chat system
                break;
            case 'error':
                this.errorHandler?.capture(new Error(data.message), { context: 'game_server_error', severity: data.severity });
                break;
        }
    }

    /** Handle game server disconnect */
    handleGameDisconnect(event) {
        this.isConnected = false;
        this.showConnectionStatus('Reconnecting...');

        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
            setTimeout(() => this.reconnectGameServer(), delay);
        } else {
            this.showConnectionStatus('Connection lost. Please refresh.');
            this.errorHandler?.capture(new Error('Max reconnect attempts reached'), { severity: 'critical' });
        }
    }

    /** Reconnect to game server */
    async reconnectGameServer() {
        if (this.isReconnecting) return;
        this.isReconnecting = true;

        try {
            await this.connectGameServer();
            this.isConnected = true;
            this.hideConnectionStatus();
            // Re-sync state
            this.sendGameMessage({ type: 'sync_request' });
        } catch (e) {
            this.handleGameDisconnect(e);
        } finally {
            this.isReconnecting = false;
        }
    }

    // ============================================================
    // WEBSOCKET - Chat Server (Port 5003)
    // ============================================================

    /** Connect to chat server WebSocket */
    connectChatServer() {
        return new Promise((resolve, reject) => {
            const wsUrl = `${this.servers.chat.protocol}://${this.servers.chat.host}:${this.servers.chat.port}/ws/chat`;

            try {
                this.chatSocket = new WebSocket(wsUrl);

                this.chatSocket.onopen = () => {
                    this.chatSocketReady = true;
                    this.chatSocket.send(JSON.stringify({
                        type: 'auth',
                        token: this.sessionToken,
                        playerId: this.playerId
                    }));
                    resolve();
                };

                this.chatSocket.onmessage = (event) => {
                    try {
                        const message = JSON.parse(event.data);
                        this.handleChatMessage(message);
                    } catch (e) {
                        this.errorHandler?.capture(e, { context: 'chat_ws_parse' });
                    }
                };

                this.chatSocket.onclose = () => {
                    this.chatSocketReady = false;
                    setTimeout(() => this.reconnectChatServer(), 5000);
                };

                this.chatSocket.onerror = (error) => {
                    this.errorHandler?.capture(error, { context: 'chat_ws_error' });
                    reject(error);
                };
            } catch (error) {
                this.errorHandler?.capture(error, { context: 'chat_ws_connect' });
                reject(error);
            }
        });
    }

    /** Send a chat message */
    sendChatMessage(channel, content) {
        if (this.chatSocket && this.chatSocket.readyState === WebSocket.OPEN) {
            this.chatSocket.send(JSON.stringify({
                type: 'message',
                channel,
                content,
                timestamp: Date.now()
            }));
            return true;
        }
        return false;
    }

    /** Handle incoming chat messages */
    handleChatMessage(message) {
        const { type, data } = message;
        if (this.messageHandlers[`chat_${type}`]) {
            this.messageHandlers[`chat_${type}`].forEach(handler => handler(data));
        }
    }

    /** Reconnect to chat server */
    async reconnectChatServer() {
        try {
            await this.connectChatServer();
        } catch (e) {
            setTimeout(() => this.reconnectChatServer(), 10000);
        }
    }

    // ============================================================
    // Message Handler Registration
    // ============================================================

    /**
     * Register a handler for a message type
     * @param {string} type - Message type
     * @param {function} handler - Callback function
     */
    on(type, handler) {
        if (!this.messageHandlers[type]) {
            this.messageHandlers[type] = [];
        }
        this.messageHandlers[type].push(handler);
    }

    /** Remove a handler */
    off(type, handler) {
        if (this.messageHandlers[type]) {
            this.messageHandlers[type] = this.messageHandlers[type].filter(h => h !== handler);
        }
    }

    // ============================================================
    // Timers & Sync
    // ============================================================

    /** Start all periodic timers */
    startTimers() {
        // Auto-save every 60 seconds
        this.autoSaveTimer = setInterval(() => this.autoSave(), 60000);

        // Position sync every 200ms
        this.positionSyncTimer = setInterval(() => this.syncPosition(), 200);

        // Session refresh check every 5 minutes
        this.sessionRefreshTimer = setInterval(() => this.checkSessionRefresh(), 300000);

        // Ping every 15 seconds
        this.pingTimer = setInterval(() => this.sendPing(), 15000);
    }

    /** Stop all timers */
    stopTimers() {
        clearInterval(this.autoSaveTimer);
        clearInterval(this.positionSyncTimer);
        clearInterval(this.sessionRefreshTimer);
        clearInterval(this.pingTimer);
    }

    /** Auto-save game state */
    async autoSave() {
        if (!this.characterId || !this.isConnected) return;

        try {
            const gameState = {
                characterId: this.characterId,
                timestamp: Date.now(),
                // Game state collected from various systems
                playerState: window.GamePlayer?.getState?.() || null,
                inventory: window.GameInventory?.getState?.() || null,
                skills: window.GameSkills?.getState?.() || null,
                quests: window.GameQuests?.getState?.() || null
            };
            await this.saveGame(gameState);
        } catch (e) {
            // Auto-save failure is non-critical
            console.warn('Auto-save failed:', e);
        }
    }

    /** Sync player position to server */
    syncPosition() {
        if (!this.isConnected || !this.gameSocketReady) return;

        const player = window.GamePlayer;
        if (player) {
            this.sendGameMessage({
                type: 'position_update',
                x: player.x,
                y: player.y,
                zone: player.currentZone,
                direction: player.direction
            });
        }
    }

    /** Check if session needs refresh */
    async checkSessionRefresh() {
        if (this.sessionExpiry && this.sessionExpiry - Date.now() < 300000) {
            // Less than 5 minutes until expiry, try to refresh
            if (this.refreshToken) {
                try {
                    await this.handleSessionExpired();
                } catch (e) {
                    console.warn('Session refresh failed');
                }
            }
        }
    }

    /** Send ping to game server */
    sendPing() {
        if (this.gameSocketReady) {
            this.sendGameMessage({ type: 'ping', timestamp: Date.now() });
        }
    }

    // ============================================================
    // Connection Status UI
    // ============================================================

    showConnectionStatus(text) {
        const el = document.getElementById('connection-status');
        const textEl = document.getElementById('connection-text');
        if (el) {
            el.classList.remove('hidden');
            if (textEl) textEl.textContent = text;
        }
    }

    hideConnectionStatus() {
        const el = document.getElementById('connection-status');
        if (el) el.classList.add('hidden');
    }

    // ============================================================
    // Disconnect
    // ============================================================

    /** Disconnect all connections */
    disconnect() {
        this.stopTimers();

        if (this.gameSocket) {
            this.gameSocket.close();
            this.gameSocket = null;
        }
        if (this.chatSocket) {
            this.chatSocket.close();
            this.chatSocket = null;
        }

        this.gameSocketReady = false;
        this.chatSocketReady = false;
        this.isConnected = false;
    }

    /** Full connection sequence */
    async connect() {
        try {
            await this.connectGameServer();
            await this.connectChatServer();
            this.isConnected = true;
            this.startTimers();
            return true;
        } catch (e) {
            this.errorHandler?.capture(e, { context: 'connect', severity: 'critical' });
            return false;
        }
    }
}

// Global API instance
window.GameAPI = new GameAPI();
