/**
 * Aethermoor - Game State Manager
 * 
 * Central state management for the entire game.
 * All game systems read from and write to this single source of truth.
 * 
 * This prevents state desync between systems and makes debugging easier.
 * Every change to game state emits an event that other systems can listen to.
 */

class GameState {
    constructor() {
        // Player state
        this.player = {
            id: null,
            name: '',
            classPrimary: '',
            classSecondary: null,
            level: 1,
            xp: 0,
            xpToNext: 200,
            hp: 100,
            maxHp: 100,
            mana: 50,
            maxMana: 50,
            strength: 10,
            dexterity: 10,
            intelligence: 10,
            x: 0,
            y: 0,
            direction: 4, // 0=N, 1=NE, 2=E, 3=SE, 4=S, 5=SW, 6=W, 7=NW
            zone: 'coastal_village',
            zoneSeed: 0,
            isMoving: false,
            isAttacking: false,
            isCasting: false,
            isDead: false,
            speed: 120, // tiles per second
            accuracy: 50,
            evasion: 5,
            armor: 10,
            blockChance: 0,
            blockReduction: 0.3,
            critChance: 5,
            critMultiplier: 0.5,
            resistances: {
                physical: 0, fire: 0, cold: 0, lightning: 0,
                chaos: 0, holy: 0, dark: 0, arcane: 0, void: 0
            },
            buffs: [],
            debuffs: [],
            skillPoints: 0,
            statPoints: 0
        };

        // World state
        this.world = {
            currentZone: null,
            zoneData: null,
            tiles: [], // 2D array of tile types
            width: 0,
            height: 0,
            entities: [], // All entities in current zone
            loot: [], // Items on the ground
            projectiles: [],
            particles: [],
            npcs: [],
            chests: [],
            doors: [],
            portals: [],
            gatheringNodes: [],
            respawnTimers: new Map(),
            exploredTiles: new Set(),
            timeOfDay: 0.5, // 0=midnight, 0.5=noon, 1=midnight
            weather: 'clear',
            activeEvents: []
        };

        // Camera state
        this.camera = {
            x: 0,
            y: 0,
            targetX: 0,
            targetY: 0,
            zoom: 1.0,
            targetZoom: 1.0,
            offsetX: 0,
            offsetY: 0,
            isPanning: false,
            panStartX: 0,
            panStartY: 0
        };

        // Input state
        this.input = {
            keys: new Set(),
            mouse: { x: 0, y: 0, worldX: 0, worldY: 0, left: false, right: false, middle: false },
            gamepad: null,
            lastActionTime: 0
        };

        // Minion state
        this.minions = [];
        this.minionBank = [];
        this.activeMinionSlots = 1;

        // Pet state
        this.pet = null;

        // UI state
        this.ui = {
            activePanels: new Set(),
            hoveredEntity: null,
            hoveredItem: null,
            hoveredNode: null,
            selectedTarget: null,
            tooltip: null,
            notifications: [],
            debugMode: false,
            settings: {}
        };

        // Game state
        this.game = {
            state: 'loading', // loading, auth, character_select, playing, paused, dead, disconnected
            lastSaveTime: 0,
            playTime: 0,
            fps: 0,
            frameCount: 0,
            lastFpsTime: 0,
            isRunning: false
        };

        // Event system
        this.listeners = {};
        this.eventQueue = [];
    }

    /**
     * Subscribe to a state change event
     * @param {string} event - Event name (e.g., 'player.move', 'entity.add')
     * @param {function} callback - Handler function
     */
    on(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }

    /**
     * Unsubscribe from an event
     */
    off(event, callback) {
        if (this.listeners[event]) {
            this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
        }
    }

    /**
     * Emit an event with data
     */
    emit(event, data = {}) {
        this.eventQueue.push({ event, data, timestamp: Date.now() });

        if (this.listeners[event]) {
            this.listeners[event].forEach(cb => {
                try {
                    cb(data);
                } catch (e) {
                    console.error(`Error in event handler for ${event}:`, e);
                }
            });
        }
    }

    /**
     * Process all queued events
     */
    processEvents() {
        while (this.eventQueue.length > 0) {
            const { event, data } = this.eventQueue.shift();
            // Events already emitted in emit(), this just clears the queue
        }
    }

    // ============================================================
    // Player State Methods
    // ============================================================

    updatePlayerPosition(x, y, zone = null) {
        const oldX = this.player.x;
        const oldY = this.player.y;
        this.player.x = x;
        this.player.y = y;
        if (zone) this.player.zone = zone;

        this.emit('player.move', { x, y, zone, oldX, oldY });
    }

    updatePlayerDirection(direction) {
        this.player.direction = direction;
        this.emit('player.direction', { direction });
    }

    updatePlayerStats(stats) {
        Object.assign(this.player, stats);
        this.emit('player.stats', { ...stats });
    }

    addPlayerBuff(buff) {
        this.player.buffs.push({ ...buff, appliedAt: Date.now() });
        this.emit('player.buff.add', buff);
    }

    removePlayerBuff(buffId) {
        this.player.buffs = this.player.buffs.filter(b => b.id !== buffId);
        this.emit('player.buff.remove', { id: buffId });
    }

    addPlayerDebuff(debuff) {
        this.player.debuffs.push({ ...debuff, appliedAt: Date.now() });
        this.emit('player.debuff.add', debuff);
    }

    removePlayerDebuff(debuffId) {
        this.player.debuffs = this.player.debuffs.filter(d => d.id !== debuffId);
        this.emit('player.debuff.remove', { id: debuffId });
    }

    takeDamage(amount, type = 'physical', source = null) {
        this.player.hp = Math.max(0, this.player.hp - amount);
        this.emit('player.damage', { amount, type, source, hp: this.player.hp });

        if (this.player.hp <= 0 && !this.player.isDead) {
            this.playerDeath();
        }
    }

    heal(amount) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount);
        this.emit('player.heal', { amount, hp: this.player.hp });
    }

    restoreMana(amount) {
        this.player.mana = Math.min(this.player.maxMana, this.player.mana + amount);
        this.emit('player.mana.restore', { amount, mana: this.player.mana });
    }

    playerDeath() {
        this.player.isDead = true;
        this.emit('player.death', {
            level: this.player.level,
            xp: this.player.xp,
            xpLoss: Math.floor(this.player.xpToNext * 0.10)
        });
    }

    playerRespawn(x, y) {
        this.player.isDead = false;
        this.player.hp = this.player.maxHp;
        this.player.mana = this.player.maxMana;
        this.player.buffs = [];
        this.player.debuffs = [];
        this.updatePlayerPosition(x, y);
        this.emit('player.respawn', { x, y });
    }

    gainXP(amount) {
        this.player.xp += amount;

        while (this.player.xp >= this.player.xpToNext && this.player.level < 100) {
            this.player.xp -= this.player.xpToNext;
            this.player.level++;
            this.player.skillPoints++;
            this.player.statPoints++;
            this.player.xpToNext = this._calculateXPForLevel(this.player.level);
            this.emit('player.levelup', { level: this.player.level });
        }

        this.emit('player.xp', { xp: this.player.xp, xpToNext: this.player.xpToNext });
    }

    _calculateXPForLevel(level) {
        return Math.floor(100 * Math.pow(level, 1.8) + level * 100);
    }

    // ============================================================
    // World State Methods
    // ============================================================

    setZoneData(zoneData) {
        this.world.currentZone = zoneData.id;
        this.world.zoneData = zoneData;
        this.world.tiles = zoneData.tiles || [];
        this.world.width = zoneData.width || 0;
        this.world.height = zoneData.height || 0;
        this.world.entities = [];
        this.world.loot = [];
        this.world.projectiles = [];
        this.world.particles = [];
        this.world.npcs = zoneData.npcs || [];
        this.world.chests = zoneData.chests || [];
        this.world.doors = zoneData.doors || [];
        this.world.portals = zoneData.portals || [];
        this.world.gatheringNodes = zoneData.gatheringNodes || [];
        this.world.exploredTiles.clear();
        this.world.respawnTimers.clear();

        this.emit('world.zoneChange', { zone: zoneData.id });
    }

    addEntity(entity) {
        this.world.entities.push(entity);
        this.emit('entity.add', entity);
    }

    removeEntity(entityId) {
        const idx = this.world.entities.findIndex(e => e.id === entityId);
        if (idx !== -1) {
            const entity = this.world.entities.splice(idx, 1)[0];
            this.emit('entity.remove', entity);
        }
    }

    updateEntity(entityId, updates) {
        const entity = this.world.entities.find(e => e.id === entityId);
        if (entity) {
            Object.assign(entity, updates);
            this.emit('entity.update', { id: entityId, ...updates });
        }
    }

    addLoot(item) {
        this.world.loot.push(item);
        this.emit('loot.drop', item);
    }

    removeLoot(itemId) {
        const idx = this.world.loot.findIndex(l => l.id === itemId);
        if (idx !== -1) {
            const item = this.world.loot.splice(idx, 1)[0];
            this.emit('loot.pickup', item);
        }
    }

    addProjectile(projectile) {
        this.world.projectiles.push(projectile);
        this.emit('projectile.add', projectile);
    }

    removeProjectile(projectileId) {
        this.world.projectiles = this.world.projectiles.filter(p => p.id !== projectileId);
        this.emit('projectile.remove', { id: projectileId });
    }

    addParticle(particle) {
        this.world.particles.push(particle);
    }

    clearParticles() {
        this.world.particles = [];
    }

    markTileExplored(x, y) {
        this.world.exploredTiles.add(`${x},${y}`);
    }

    isTileExplored(x, y) {
        return this.world.exploredTiles.has(`${x},${y}`);
    }

    // ============================================================
    // Minion Methods
    // ============================================================

    addMinion(minion) {
        this.minions.push(minion);
        this.emit('minion.summon', minion);
    }

    removeMinion(minionId) {
        const idx = this.minions.findIndex(m => m.id === minionId);
        if (idx !== -1) {
            const minion = this.minions.splice(idx, 1)[0];
            this.emit('minion.dismiss', minion);
        }
    }

    updateMinion(minionId, updates) {
        const minion = this.minions.find(m => m.id === minionId);
        if (minion) {
            Object.assign(minion, updates);
            this.emit('minion.update', { id: minionId, ...updates });
        }
    }

    getMinionById(minionId) {
        return this.minions.find(m => m.id === minionId);
    }

    // ============================================================
    // Entity Query Methods
    // ============================================================

    getEntitiesInRadius(x, y, radius) {
        return this.world.entities.filter(e => {
            const dx = e.x - x;
            const dy = e.y - y;
            return Math.sqrt(dx * dx + dy * dy) <= radius;
        });
    }

    getLootInRadius(x, y, radius) {
        return this.world.loot.filter(l => {
            const dx = l.x - x;
            const dy = l.y - y;
            return Math.sqrt(dx * dx + dy * dy) <= radius;
        });
    }

    getNPCAt(x, y, range = 2) {
        return this.world.npcs.find(n => {
            const dx = n.x - x;
            const dy = n.y - y;
            return Math.sqrt(dx * dx + dy * dy) <= range;
        });
    }

    getChestAt(x, y, range = 2) {
        return this.world.chests.find(c => {
            const dx = c.x - x;
            const dy = c.y - y;
            return Math.sqrt(dx * dx + dy * dy) <= range;
        });
    }

    getGatheringNodeAt(x, y, range = 2) {
        return this.world.gatheringNodes.find(n => {
            const dx = n.x - x;
            const dy = n.y - y;
            return Math.sqrt(dx * dx + dy * dy) <= range;
        });
    }

    // ============================================================
    // Tile Access
    // ============================================================

    getTileAt(x, y) {
        const tileX = Math.floor(x);
        const tileY = Math.floor(y);
        if (tileY >= 0 && tileY < this.world.tiles.length &&
            tileX >= 0 && tileX < (this.world.tiles[tileY]?.length || 0)) {
            return this.world.tiles[tileY][tileX];
        }
        return { type: 'void', solid: true };
    }

    isTileSolid(worldX, worldY) {
        const tile = this.getTileAt(worldX, worldY);
        return tile && tile.solid;
    }

    // ============================================================
    // Game State Transitions
    // ============================================================

    setState(newState) {
        const oldState = this.game.state;
        this.game.state = newState;
        this.emit('game.stateChange', { from: oldState, to: newState });
    }

    startGame() {
        this.game.isRunning = true;
        this.game.state = 'playing';
        this.game.lastFpsTime = performance.now();
        this.game.frameCount = 0;
        this.emit('game.start');
    }

    pauseGame() {
        this.game.state = 'paused';
        this.emit('game.pause');
    }

    resumeGame() {
        this.game.state = 'playing';
        this.emit('game.resume');
    }

    // ============================================================
    // Snapshot for save/load
    // ============================================================

    getSnapshot() {
        return {
            player: { ...this.player, buffs: [...this.player.buffs], debuffs: [...this.player.debuffs] },
            minions: this.minions.map(m => ({ ...m })),
            pet: this.pet ? { ...this.pet } : null,
            world: {
                currentZone: this.world.currentZone,
                exploredTiles: Array.from(this.world.exploredTiles)
            },
            game: {
                playTime: this.game.playTime,
                lastSaveTime: this.game.lastSaveTime
            }
        };
    }

    /**
     * Reset all state (for logout or character switch)
     */
    reset() {
        this.player = {
            id: null, name: '', classPrimary: '', classSecondary: null,
            level: 1, xp: 0, xpToNext: 200, hp: 100, maxHp: 100,
            mana: 50, maxMana: 50, strength: 10, dexterity: 10, intelligence: 10,
            x: 0, y: 0, direction: 4, zone: '', zoneSeed: 0,
            isMoving: false, isAttacking: false, isCasting: false, isDead: false,
            speed: 120, accuracy: 50, evasion: 5, armor: 10,
            blockChance: 0, blockReduction: 0.3, critChance: 5, critMultiplier: 0.5,
            resistances: { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0, holy: 0, dark: 0, arcane: 0, void: 0 },
            buffs: [], debuffs: [], skillPoints: 0, statPoints: 0
        };
        this.world = {
            currentZone: null, zoneData: null, tiles: [], width: 0, height: 0,
            entities: [], loot: [], projectiles: [], particles: [],
            npcs: [], chests: [], doors: [], portals: [], gatheringNodes: [],
            respawnTimers: new Map(), exploredTiles: new Set(),
            timeOfDay: 0.5, weather: 'clear', activeEvents: []
        };
        this.minions = [];
        this.minionBank = [];
        this.pet = null;
        this.ui.activePanels.clear();
        this.game.state = 'loading';
        this.game.isRunning = false;
        this.game.playTime = 0;
        this.game.lastSaveTime = 0;
        this.listeners = {};
        this.eventQueue = [];
    }
}

window.GameState = new GameState();
