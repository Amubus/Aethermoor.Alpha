/**
 * Aethermoor - Client-Side Encryption Layer
 * 
 * Implements hybrid RSA/AES encryption for all client-server communications.
 * 
 * Flow:
 * 1. On connection: Generate AES session key
 * 2. RSA-encrypt the AES key with server's public key
 * 3. Send encrypted AES key to server (handshake)
 * 4. Server responds with its own encrypted AES key
 * 5. All subsequent messages use AES encryption
 * 6. Key rotation handled periodically
 * 
 * Features:
 * - RSA key pair generation (for client identity)
 * - AES-256-GCM session encryption
 * - Message signature generation/verification
 * - Nonce tracking to prevent replay attacks
 * - Key rotation handling
 * - Stale key recovery on reconnect
 */

class EncryptionManager {
    constructor() {
        // RSA key pair for client identity
        this.clientKeyPair = null;
        // Server's RSA public key (received during handshake)
        this.serverPublicKey = null;
        // AES session key (shared secret)
        this.sessionKey = null;
        // Session key IV
        this.sessionIV = null;
        // Nonce counter for AES-GCM
        this.nonceCounter = 0;
        // Used nonces for replay protection
        this.usedNonces = new Set();
        this.maxNonces = 10000;
        // Key rotation timer
        this.keyRotationTimer = null;
        this.keyRotationInterval = 3600000; // 1 hour
        // Handshake state
        this.handshakeComplete = false;
        // Crypto subtle reference
        this.crypto = window.crypto?.subtle || window.msCrypto?.subtle;
    }

    // ============================================================
    // Initialization
    // ============================================================

    /**
     * Initialize encryption manager
     * Generates client RSA key pair
     */
    async init() {
        if (!this.crypto) {
            console.warn('Web Crypto API not available, using fallback encryption');
            this._useFallback = true;
            return;
        }

        // Generate RSA key pair for client identity
        this.clientKeyPair = await this.crypto.generateKey(
            {
                name: 'RSA-OAEP',
                modulusLength: 2048,
                publicExponent: new Uint8Array([1, 0, 1]),
                hash: 'SHA-256'
            },
            true,
            ['encrypt', 'decrypt']
        );

        // Generate initial AES session key
        await this.generateSessionKey();
    }

    // ============================================================
    // Key Generation
    // ============================================================

    /** Generate a new AES-256 session key */
    async generateSessionKey() {
        if (this._useFallback) {
            this.sessionKey = this._generateFallbackKey();
            this.sessionIV = new Uint8Array(12);
            window.crypto.getRandomValues(this.sessionIV);
            return;
        }

        this.sessionKey = await this.crypto.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );

        // Generate random IV
        this.sessionIV = new Uint8Array(12);
        window.crypto.getRandomValues(this.sessionIV);

        // Reset nonce counter
        this.nonceCounter = 0;
        this.usedNonces.clear();
    }

    /** Fallback key generation (when Web Crypto unavailable) */
    _generateFallbackKey() {
        const key = new Uint8Array(32);
        window.crypto?.getRandomValues?.(key);
        return key;
    }

    // ============================================================
    // Handshake
    // ============================================================

    /**
     * Perform encryption handshake with server
     * 1. Send client RSA public key
     * 2. Receive server RSA public key
     * 3. Encrypt session key with server's public key
     * 4. Send encrypted session key
     * 5. Receive confirmation
     * 
     * @param {object} api - Reference to GameAPI for sending messages
     * @returns {boolean} Handshake success
     */
    async handshake(api) {
        try {
            // Export client public key
            const clientPublicKey = await this.crypto.exportKey(
                'spki',
                this.clientKeyPair.publicKey
            );

            // Send public key to server
            const response = await api.request('POST', api._loginUrl('/auth/handshake'), {
                clientPublicKey: this._arrayBufferToBase64(clientPublicKey)
            });

            // Import server's public key
            const serverKeyBuffer = this._base64ToArrayBuffer(response.serverPublicKey);
            this.serverPublicKey = await this.crypto.importKey(
                'spki',
                serverKeyBuffer,
                { name: 'RSA-OAEP', hash: 'SHA-256' },
                true,
                ['encrypt']
            );

            // Export session key for encryption
            const rawSessionKey = await this.crypto.exportKey('raw', this.sessionKey);

            // Encrypt session key with server's RSA public key
            const encryptedSessionKey = await this.crypto.encrypt(
                { name: 'RSA-OAEP' },
                this.serverPublicKey,
                rawSessionKey
            );

            // Send encrypted session key to server
            await api.request('POST', api._loginUrl('/auth/handshake/complete'), {
                encryptedSessionKey: this._arrayBufferToBase64(encryptedSessionKey),
                iv: this._arrayBufferToBase64(this.sessionIV)
            });

            this.handshakeComplete = true;

            // Start key rotation timer
            this.startKeyRotation();

            return true;
        } catch (error) {
            console.error('Encryption handshake failed:', error);
            return false;
        }
    }

    // ============================================================
    // Encryption / Decryption
    // ============================================================

    /**
     * Encrypt a message using AES-GCM with the session key
     * @param {string} plaintext - The message to encrypt
     * @returns {object} { encrypted, iv, nonce }
     */
    async encrypt(plaintext) {
        if (this._useFallback) {
            return this._fallbackEncrypt(plaintext);
        }

        // Generate nonce
        const nonce = this._generateNonce();

        // Encode plaintext
        const encoded = new TextEncoder().encode(plaintext);

        // Encrypt
        const encrypted = await this.crypto.encrypt(
            { name: 'AES-GCM', iv: nonce },
            this.sessionKey,
            encoded
        );

        return {
            encrypted: this._arrayBufferToBase64(encrypted),
            iv: this._arrayBufferToBase64(nonce),
            nonce: nonce[nonce.length - 1] // Last byte as nonce identifier
        };
    }

    /**
     * Decrypt a message using AES-GCM with the session key
     * @param {object} data - { encrypted, iv }
     * @returns {string} Decrypted plaintext
     */
    async decrypt(data) {
        if (this._useFallback) {
            return this._fallbackDecrypt(data);
        }

        const encryptedBuffer = this._base64ToArrayBuffer(data.encrypted);
        const iv = this._base64ToArrayBuffer(data.iv);

        // Check for replay attack
        const nonceKey = data.iv;
        if (this.usedNonces.has(nonceKey)) {
            throw new Error('Replay attack detected: duplicate nonce');
        }
        this.usedNonces.add(nonceKey);

        // Prevent memory leak from nonce set
        if (this.usedNonces.size > this.maxNonces) {
            const arr = Array.from(this.usedNonces);
            this.usedNonces = new Set(arr.slice(-this.maxNonces / 2));
        }

        const decrypted = await this.crypto.decrypt(
            { name: 'AES-GCM', iv },
            this.sessionKey,
            encryptedBuffer
        );

        return new TextDecoder().decode(decrypted);
    }

    // ============================================================
    // Signature Generation / Verification
    // ============================================================

    /**
     * Sign a message with the client's RSA private key
     * @param {string} message
     * @returns {string} Base64 signature
     */
    async sign(message) {
        if (this._useFallback || !this.clientKeyPair) return '';

        const encoded = new TextEncoder().encode(message);
        const signature = await this.crypto.sign(
            { name: 'RSA-PSS', saltLength: 32 },
            this.clientKeyPair.privateKey,
            encoded
        );

        return this._arrayBufferToBase64(signature);
    }

    /**
     * Verify a signature with the server's public key
     * @param {string} message
     * @param {string} signature - Base64 signature
     * @returns {boolean}
     */
    async verifySignature(message, signature) {
        if (this._useFallback || !this.serverPublicKey) return true;

        const encoded = new TextEncoder().encode(message);
        const sigBuffer = this._base64ToArrayBuffer(signature);

        try {
            return await this.crypto.verify(
                { name: 'RSA-PSS', saltLength: 32 },
                this.serverPublicKey,
                sigBuffer,
                encoded
            );
        } catch {
            return false;
        }
    }

    // ============================================================
    // Key Rotation
    // ============================================================

    /** Start automatic key rotation */
    startKeyRotation() {
        this.stopKeyRotation();
        this.keyRotationTimer = setInterval(() => this.rotateKey(), this.keyRotationInterval);
    }

    /** Stop key rotation timer */
    stopKeyRotation() {
        if (this.keyRotationTimer) {
            clearInterval(this.keyRotationTimer);
            this.keyRotationTimer = null;
        }
    }

    /** Rotate the session key */
    async rotateKey() {
        try {
            const oldSessionKey = this.sessionKey;

            // Generate new session key
            await this.generateSessionKey();

            // Export and encrypt new key with server's public key
            const rawNewKey = await this.crypto.exportKey('raw', this.sessionKey);
            const encryptedNewKey = await this.crypto.encrypt(
                { name: 'RSA-OAEP' },
                this.serverPublicKey,
                rawNewKey
            );

            // Notify server of key rotation
            if (window.GameAPI) {
                window.GameAPI.sendGameMessage({
                    type: 'key_rotation',
                    encryptedSessionKey: this._arrayBufferToBase64(encryptedNewKey),
                    iv: this._arrayBufferToBase64(this.sessionIV)
                });
            }

            console.log('Session key rotated successfully');
        } catch (error) {
            console.error('Key rotation failed:', error);
            // Revert to old key on failure
            if (oldSessionKey) {
                this.sessionKey = oldSessionKey;
            }
        }
    }

    // ============================================================
    // Reconnect with Stale Key Recovery
    // ============================================================

    /**
     * Attempt to recover session with stale key after reconnect
     * @param {object} api - GameAPI reference
     * @returns {boolean} Recovery success
     */
    async recoverSession(api) {
        try {
            if (!this.sessionKey) {
                // No stale key, full handshake needed
                return this.handshake(api);
            }

            // Try to use existing session key
            const testMessage = 'reconnect_test';
            const encrypted = await this.encrypt(testMessage);

            // Send test to server
            const response = await api.request('POST', api._loginUrl('/auth/recover-session'), {
                encryptedTest: encrypted
            });

            if (response.valid) {
                console.log('Session recovered with stale key');
                return true;
            }

            // Server rejected stale key, full handshake
            return this.handshake(api);
        } catch {
            return this.handshake(api);
        }
    }

    // ============================================================
    // Fallback Encryption (when Web Crypto unavailable)
    // ============================================================

    _fallbackEncrypt(plaintext) {
        // Simple XOR-based fallback (NOT secure, only for non-crypto environments)
        const key = this.sessionKey || this._generateFallbackKey();
        const encoded = new TextEncoder().encode(plaintext);
        const encrypted = new Uint8Array(encoded.length);

        for (let i = 0; i < encoded.length; i++) {
            encrypted[i] = encoded[i] ^ key[i % key.length];
        }

        return {
            encrypted: this._arrayBufferToBase64(encrypted.buffer),
            iv: '',
            nonce: 0
        };
    }

    _fallbackDecrypt(data) {
        const key = this.sessionKey || new Uint8Array(32);
        const encrypted = this._base64ToArrayBuffer(data.encrypted);
        const decrypted = new Uint8Array(encrypted.byteLength);

        for (let i = 0; i < encrypted.byteLength; i++) {
            decrypted[i] = encrypted[i] ^ key[i % key.length];
        }

        return new TextDecoder().decode(decrypted);
    }

    // ============================================================
    // Utility Methods
    // ============================================================

    /** Convert ArrayBuffer to Base64 string */
    _arrayBufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }

    /** Convert Base64 string to ArrayBuffer */
    _base64ToArrayBuffer(base64) {
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes.buffer;
    }

    /** Generate a unique nonce */
    _generateNonce() {
        const nonce = new Uint8Array(12);
        window.crypto.getRandomValues(nonce);
        // Set counter portion (last 4 bytes)
        const view = new DataView(nonce.buffer);
        view.setUint32(8, ++this.nonceCounter);
        return nonce;
    }

    /** Destroy all keys and reset state */
    destroy() {
        this.stopKeyRotation();
        this.sessionKey = null;
        this.sessionIV = null;
        this.clientKeyPair = null;
        this.serverPublicKey = null;
        this.nonceCounter = 0;
        this.usedNonces.clear();
        this.handshakeComplete = false;
    }
}

// Global encryption instance
window.EncryptionManager = new EncryptionManager();
