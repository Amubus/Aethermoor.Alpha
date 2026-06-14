/**
 * Aethermoor — REST API Client (Phase 1.5 frontend rewire).
 *
 * Replaces the legacy 3-server WebSocket GameAPI. Targets the single-origin
 * PHP REST API under /api/* with JWT Bearer auth and AJAX polling (no WebSockets,
 * no encryption wrapper, no Python-port assumptions) — the shared-host model.
 *
 * Usage:
 *   const api = new AethermoorAPI('');            // same-origin
 *   const api = new AethermoorAPI('http://host'); // explicit base
 *   await api.register(u,e,p); await api.login(u,p);
 *   await api.createCharacter(name, classKey);
 *   await api.loadZone(charId); await api.attack(charId, spawnId);
 */
class AethermoorAPI {
    constructor(baseUrl = '') {
        this.base = baseUrl.replace(/\/$/, '');
        // localStorage exists in browsers; fall back to in-memory under Node/tests.
        this._store = (typeof localStorage !== 'undefined') ? localStorage : null;
        this.token = (this._store ? this._store.getItem('aeth_token') : null) || null;
        this.account = null;
    }

    setToken(t) {
        this.token = t;
        if (!this._store) return;
        if (t) this._store.setItem('aeth_token', t);
        else this._store.removeItem('aeth_token');
    }

    /** Core request. Throws {code, message, status, fields?} on API error. */
    async request(method, path, body = null) {
        const headers = { 'Accept': 'application/json' };
        if (body !== null) headers['Content-Type'] = 'application/json';
        if (this.token) headers['Authorization'] = 'Bearer ' + this.token;

        const res = await fetch(this.base + '/api' + path, {
            method,
            headers,
            body: body !== null ? JSON.stringify(body) : undefined,
        });
        let json = null;
        try { json = await res.json(); } catch (_) { /* non-JSON */ }

        if (!res.ok || !json || json.ok === false) {
            const err = (json && json.error) || { code: 'http_' + res.status, message: 'Request failed' };
            throw Object.assign(new Error(err.message), { code: err.code, status: res.status, fields: err.fields, available: err.available });
        }
        return json.data;
    }

    // ---- Auth ----
    async register(username, email, password) {
        const d = await this.request('POST', '/auth/register', { username, email, password });
        this.setToken(d.token); this.account = d.account; return d;
    }
    async login(username, password) {
        const d = await this.request('POST', '/auth/login', { username, password });
        this.setToken(d.token); this.account = d.account; return d;
    }
    async me() { return (await this.request('GET', '/auth/me')).account; }
    async logout() {
        try { await this.request('POST', '/auth/logout'); } finally { this.setToken(null); this.account = null; }
    }
    isLoggedIn() { return !!this.token; }

    // ---- Characters ----
    listCharacters() { return this.request('GET', '/characters').then(d => d.characters); }
    async createCharacter(name, classKey) {
        try {
            return (await this.request('POST', '/characters', { name, class: classKey })).character;
        } catch (e) {
            // surface available classes for the picker
            if (e.code === 'invalid_class' || (e.available && e.available.length)) throw e;
            throw e;
        }
    }
    getCharacter(id) { return this.request('GET', '/characters/' + id).then(d => d.character); }
    saveCharacter(id, fields) { return this.request('POST', '/characters/' + id + '/save', fields); }
    deleteCharacter(id) { return this.request('DELETE', '/characters/' + id); }
    getInventory(id) { return this.request('GET', '/characters/' + id + '/inventory'); }

    // ---- World ----
    listZones() { return this.request('GET', '/world/zones').then(d => d.zones); }
    loadZone(characterId) { return this.request('POST', '/world/zone/load', { character_id: characterId }); }
    move(characterId, x, y) { return this.request('POST', '/world/move', { character_id: characterId, x, y }); }

    // ---- Combat ----
    attack(characterId, spawnId) { return this.request('POST', '/combat/attack', { character_id: characterId, spawn_id: spawnId }); }
    respawn(characterId) { return this.request('POST', '/combat/respawn', { character_id: characterId }); }

    // ---- Inventory ----
    equip(characterId, itemId) { return this.request('POST', '/inventory/equip', { character_id: characterId, item_id: itemId }); }
    unequip(characterId, slot) { return this.request('POST', '/inventory/unequip', { character_id: characterId, slot }); }

    // ---- Bugs ----
    submitBug(title, description, severity = 'medium') { return this.request('POST', '/bugs', { title, description, severity }); }

    /**
     * Polling helper — replaces the legacy WebSocket world stream.
     * Calls onState(zoneData) every intervalMs; returns a stop() function.
     */
    pollZone(characterId, onState, intervalMs = 2000) {
        let stopped = false;
        const tick = async () => {
            if (stopped) return;
            try { onState(await this.loadZone(characterId)); } catch (e) { /* keep polling */ }
            if (!stopped) setTimeout(tick, intervalMs);
        };
        tick();
        return () => { stopped = true; };
    }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { AethermoorAPI };
