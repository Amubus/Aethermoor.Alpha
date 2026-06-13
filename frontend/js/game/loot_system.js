/**
 * Aethermoor - Loot System (Phase 2)
 *
 * Manages ground items, loot beams, item labels, auto-pickup queue,
 * ownership timers, despawn timers, and loot filter integration.
 *
 * Design decisions:
 * - Ground items are stored in a flat array for simple iteration. Each
 *   item tracks its own ownership and despawn timers independently so
 *   that items dropped at different times expire correctly.
 * - Ownership works in two phases: exclusive (30 seconds where only the
 *   killer can pick up) then free (anyone can pick up). This prevents
 *   loot stealing while still allowing friends to grab drops after a
 *   reasonable window.
 * - Despawn is set to 5 minutes to give players time to return to a
 *   death location without cluttering the world indefinitely.
 * - Loot beams use the existing renderer's beam system but are also
 *   tracked here for animation updates. High-value items (rare+) get
 *   persistent beams while common/magic items only get a brief flash.
 * - The filter evaluation delegates to LootFilter when available, but
 *   has its own fallback logic so the system works even if LootFilter
 *   hasn't been initialized.
 * - Auto-pickup processes items sequentially with a small delay between
 *   each to avoid flooding the server with pickup requests.
 */

class LootSystem {
    constructor() {
        this.groundItems = [];
        this.autoPickupQueue = [];
        this.pickupCooldown = 0;
        this.lootBeams = [];
        this.itemLabels = [];
        this.ownershipTimers = new Map();
        this.despawnTimers = new Map();

        // Timing constants
        this.ownershipExclusiveTime = 30;    // 30 seconds exclusive ownership
        this.despawnTime = 300;              // 5 minutes until despawn
        this.autoPickupDelay = 0.15;         // 150ms between auto-pickups
        this.autoPickupRange = 80;           // Range for auto-pickup
        this.pickupCooldownTime = 0.2;       // Cooldown between pickup attempts

        // Loot beam duration by rarity (seconds)
        this.beamDurations = {
            common: 1.5,
            magic: 2.5,
            rare: 4.0,
            unique: 6.0,
            legendary: 10.0,
            set: 6.0
        };

        // Loot beam colors by rarity (RGB for canvas)
        this.beamColors = {
            common: '176, 176, 176',
            magic: '74, 144, 217',
            rare: '255, 215, 0',
            unique: '255, 140, 0',
            legendary: '163, 53, 238',
            set: '0, 255, 0'
        };

        // Item label text colors by rarity
        this.labelColors = {
            common: '#b0b0b0',
            magic: '#4a90d9',
            rare: '#ffd700',
            unique: '#ff8c00',
            legendary: '#a335ee',
            set: '#00ff00'
        };

        // Auto-pickup state
        this._isProcessingPickup = false;
        this._pickupTimer = 0;
        this._beamTimer = 0;

        // Player ID for ownership checks
        this._playerId = null;
    }

    // ============================================================
    // Add Loot Drop
    // ============================================================

    addLootDrop(item) {
        if (!item) return;

        // Ensure item has required fields
        const lootItem = {
            id: item.id || 'loot_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
            name: item.name || 'Unknown Item',
            baseType: item.baseType || 'item',
            rarity: item.rarity || 'common',
            x: item.x || 0,
            y: item.y || 0,
            value: item.value || 0,
            ilvl: item.ilvl || 1,
            sockets: item.sockets || 0,
            mods: item.mods || [],
            icon: item.icon || null,
            ownerId: item.ownerId || null,
            droppedAt: Date.now(),
            age: 0,
            pickedUp: false,
            despawned: false
        };

        // Evaluate against filter
        const filterAction = this.evaluateFilter(lootItem);
        lootItem.filterAction = filterAction;

        // Add to ground items
        this.groundItems.push(lootItem);

        // Start ownership timer
        if (lootItem.ownerId) {
            this.ownershipTimers.set(lootItem.id, this.ownershipExclusiveTime);
        }

        // Start despawn timer
        this.despawnTimers.set(lootItem.id, this.despawnTime);

        // Create loot beam for high-value items
        if (filterAction === 'highlight' || filterAction === 'auto_pickup') {
            this._createLootBeam(lootItem);
        }

        // Create item label
        this._createItemLabel(lootItem);

        // Add to auto-pickup queue if filter says so
        if (filterAction === 'auto_pickup') {
            this.autoPickupQueue.push(lootItem.id);
        }

        // Emit to GameState
        if (window.GameState) {
            window.GameState.addLoot(lootItem);
        }

        // Notify combat log
        if (window.CombatUI && (lootItem.rarity === 'rare' || lootItem.rarity === 'unique' || lootItem.rarity === 'legendary')) {
            window.CombatUI.addCombatLogEntry(
                'Loot dropped: ' + lootItem.name + ' (' + lootItem.rarity + ')',
                'loot'
            );
        }

        return lootItem;
    }

    // ============================================================
    // Update — called every fixed timestep
    // ============================================================

    update(dt, playerX, playerY) {
        // Update ownership timers
        this._updateOwnershipTimers(dt);

        // Update despawn timers and remove expired items
        this._updateDespawnTimers(dt);

        // Process auto-pickup queue
        this._processAutoPickup(dt, playerX, playerY);

        // Update loot beam animations
        this._updateLootBeams(dt);

        // Update item label positions
        this._updateItemLabels();

        // Update pickup cooldown
        if (this.pickupCooldown > 0) {
            this.pickupCooldown -= dt;
        }
    }

    // ============================================================
    // Ownership Timers
    // ============================================================

    _updateOwnershipTimers(dt) {
        const expired = [];

        for (const [itemId, timer] of this.ownershipTimers) {
            const remaining = timer - dt;
            if (remaining <= 0) {
                expired.push(itemId);
            } else {
                this.ownershipTimers.set(itemId, remaining);
            }
        }

        // Remove expired ownership (item becomes free for all)
        for (const itemId of expired) {
            this.ownershipTimers.delete(itemId);
        }
    }

    canPickup(itemId, playerId) {
        // If no ownership timer, item is free for all
        if (!this.ownershipTimers.has(itemId)) return true;

        // If player is the owner, always allow
        const item = this.groundItems.find(i => i.id === itemId);
        if (item && item.ownerId === playerId) return true;

        // Otherwise, only owner can pick up during exclusive window
        return false;
    }

    // ============================================================
    // Despawn Timers
    // ============================================================

    _updateDespawnTimers(dt) {
        const expired = [];

        for (const [itemId, timer] of this.despawnTimers) {
            const remaining = timer - dt;
            if (remaining <= 0) {
                expired.push(itemId);
            } else {
                this.despawnTimers.set(itemId, remaining);
            }
        }

        // Remove expired items
        for (const itemId of expired) {
            this._removeGroundItem(itemId);
        }
    }

    _removeGroundItem(itemId) {
        const idx = this.groundItems.findIndex(i => i.id === itemId);
        if (idx !== -1) {
            this.groundItems[idx].despawned = true;
            this.groundItems.splice(idx, 1);
        }

        this.despawnTimers.delete(itemId);
        this.ownershipTimers.delete(itemId);

        // Remove from auto-pickup queue
        const queueIdx = this.autoPickupQueue.indexOf(itemId);
        if (queueIdx !== -1) {
            this.autoPickupQueue.splice(queueIdx, 1);
        }

        // Remove from GameState
        if (window.GameState) {
            window.GameState.removeLoot(itemId);
        }
    }

    // ============================================================
    // Auto-Pickup
    // ============================================================

    _processAutoPickup(dt, playerX, playerY) {
        if (this.autoPickupQueue.length === 0) return;
        if (this._isProcessingPickup) return;

        this._pickupTimer += dt;
        if (this._pickupTimer < this.autoPickupDelay) return;
        this._pickupTimer = 0;

        // Process next item in queue
        const itemId = this.autoPickupQueue[0];
        const item = this.groundItems.find(i => i.id === itemId);

        if (!item || item.despawned || item.pickedUp) {
            this.autoPickupQueue.shift();
            return;
        }

        // Check distance to player
        const dx = item.x - playerX;
        const dy = item.y - playerY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > this.autoPickupRange) return; // Too far

        // Check ownership
        const playerId = window.GameState?.player.id || this._playerId;
        if (!this.canPickup(itemId, playerId)) return;

        // Attempt pickup
        this._isProcessingPickup = true;
        this.tryAutoPickup(item);
    }

    tryAutoPickup(item) {
        if (!item || item.pickedUp || item.despawned) {
            this._isProcessingPickup = false;
            this.autoPickupQueue.shift();
            return;
        }

        // Check inventory space
        if (window.GameInventory) {
            const usedSlots = window.GameInventory.items.filter(i => i).length;
            const maxSlots = window.GameInventory.capacity || 60;
            if (usedSlots >= maxSlots) {
                // Inventory full — show warning and skip
                if (window.showNotification) {
                    window.showNotification('Inventory full! Cannot pick up ' + item.name, 'warning');
                }
                if (window.CombatUI) {
                    window.CombatUI.addCombatLogEntry(
                        'Inventory full — could not pick up ' + item.name,
                        'system'
                    );
                }
                this._isProcessingPickup = false;
                // Remove from queue so we don't retry
                const idx = this.autoPickupQueue.indexOf(item.id);
                if (idx !== -1) this.autoPickupQueue.splice(idx, 1);
                return;
            }
        }

        // Send pickup request to server
        if (window.GameAPI?.gameSocketReady) {
            window.GameAPI.sendGameMessage({
                type: 'pickup_loot',
                dropId: item.id,
                x: item.x,
                y: item.y
            });

            // Mark as picked up (server will confirm)
            item.pickedUp = true;
            this._removeGroundItem(item.id);

            // Remove loot beam
            this._removeLootBeam(item.id);

            // Play pickup sound
            if (window.AudioManager) {
                window.AudioManager.playLootSound?.(item.rarity);
            }

            // Notification
            if (window.showNotification) {
                window.showNotification('Picked up: ' + item.name, 'loot');
            }

            if (window.CombatUI) {
                window.CombatUI.addCombatLogEntry(
                    'Picked up: ' + item.name,
                    'loot'
                );
            }
        } else {
            // Server not connected — can't pick up
            if (window.CombatUI) {
                window.CombatUI.addCombatLogEntry(
                    'Cannot pick up — not connected to server',
                    'system'
                );
            }
        }

        this._isProcessingPickup = false;
        const idx = this.autoPickupQueue.indexOf(item.id);
        if (idx !== -1) this.autoPickupQueue.shift();
    }

    // ============================================================
    // Loot Filter Evaluation
    // ============================================================

    evaluateFilter(item) {
        // Delegate to LootFilter if available
        if (window.LootFilter) {
            const action = window.LootFilter.evaluateItem(item);
            // Map LootFilter actions to our actions
            switch (action) {
                case 'beam': return 'highlight';
                case 'hide': return 'hide';
                case 'show': return 'show';
                default: return 'show';
            }
        }

        // Fallback filter logic
        const rarity = item.rarity || 'common';

        // Check rarity-based rules
        const rarityActions = {
            legendary: 'highlight',
            unique: 'highlight',
            rare: 'highlight',
            magic: 'show',
            common: 'show',
            set: 'highlight'
        };

        let action = rarityActions[rarity] || 'show';

        // Check value threshold
        if (item.value >= 100 && item.value < 500) {
            action = 'highlight';
        } else if (item.value >= 500) {
            action = 'auto_pickup';
        }

        // Check base type whitelist/blacklist
        if (this.baseTypeBlacklist && this.baseTypeBlacklist.includes(item.baseType)) {
            return 'hide';
        }
        if (this.baseTypeWhitelist && this.baseTypeWhitelist.includes(item.baseType)) {
            return 'highlight';
        }

        // Check mods against highlight list
        if (item.mods) {
            for (const mod of item.mods) {
                if (this.highlightMods && this.highlightMods.includes(mod)) {
                    return 'highlight';
                }
            }
        }

        // Check sockets
        if (item.sockets >= 5) return 'highlight';
        if (item.sockets >= 4) return 'auto_pickup';

        return action;
    }

    // ============================================================
    // Loot Beams
    // ============================================================

    _createLootBeam(item) {
        const duration = this.beamDurations[item.rarity] || 2;
        const color = this.beamColors[item.rarity] || this.beamColors.common;

        const beam = {
            id: item.id,
            x: item.x,
            y: item.y,
            color: color,
            startTime: performance.now(),
            duration: duration * 1000,
            rarity: item.rarity
        };

        this.lootBeams.push(beam);

        // Also add to renderer for persistent rendering
        if (window.GameRenderer) {
            window.GameRenderer.addLootBeam(item.x, item.y, item.rarity);
        }
    }

    _updateLootBeams(dt) {
        const now = performance.now();

        this.lootBeams = this.lootBeams.filter(beam => {
            const age = now - beam.startTime;
            return age < beam.duration;
        });
    }

    _removeLootBeam(itemId) {
        const idx = this.lootBeams.findIndex(b => b.id === itemId);
        if (idx !== -1) {
            this.lootBeams.splice(idx, 1);
        }
    }

    // ============================================================
    // Item Labels
    // ============================================================

    _createItemLabel(item) {
        this.itemLabels.push({
            id: item.id,
            x: item.x,
            y: item.y,
            name: item.name,
            rarity: item.rarity,
            color: this.labelColors[item.rarity] || this.labelColors.common
        });
    }

    _updateItemLabels() {
        // Sync label positions with ground items
        const validIds = new Set(this.groundItems.map(i => i.id));

        this.itemLabels = this.itemLabels.filter(label => {
            if (!validIds.has(label.id)) return false;

            // Update position from ground item
            const item = this.groundItems.find(i => i.id === label.id);
            if (item) {
                label.x = item.x;
                label.y = item.y;
            }
            return true;
        });
    }

    // ============================================================
    // Render
    // ============================================================

    render(ctx, camera) {
        if (!ctx || !camera) return;

        const zoom = camera.zoom || 1;

        // Draw ground items
        this._renderGroundItems(ctx, camera, zoom);

        // Draw loot beams
        this._renderLootBeams(ctx, camera, zoom);

        // Draw item labels
        this._renderItemLabels(ctx, camera, zoom);
    }

    _renderGroundItems(ctx, camera, zoom) {
        const now = performance.now();

        for (let i = 0; i < this.groundItems.length; i++) {
            const item = this.groundItems[i];
            if (item.pickedUp || item.despawned) continue;

            const screenX = (item.x - camera.x) * zoom;
            const screenY = (item.y - camera.y) * zoom;

            // Cull off-screen items
            if (screenX < -50 || screenX > camera.screenWidth + 50 ||
                screenY < -50 || screenY > camera.screenHeight + 50) continue;

            // Skip hidden items
            if (item.filterAction === 'hide') continue;

            ctx.save();

            // Glow effect based on filter action
            if (item.filterAction === 'highlight' || item.filterAction === 'auto_pickup') {
                const pulse = 0.3 + Math.sin(now * 0.003 + i) * 0.15;
                ctx.globalAlpha = pulse;
                ctx.fillStyle = this.beamColors[item.rarity] || '176, 176, 176';
                ctx.beginPath();
                ctx.arc(screenX, screenY, 16 * zoom, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 1;
            }

            // Draw item icon
            const iconSize = 24 * zoom;
            if (item.icon && window.AssetLoader) {
                const img = window.AssetLoader.get(item.icon);
                if (img) {
                    ctx.drawImage(img, screenX - iconSize / 2, screenY - iconSize / 2, iconSize, iconSize);
                } else {
                    this._drawItemPlaceholder(ctx, screenX, screenY, iconSize, item);
                }
            } else {
                this._drawItemPlaceholder(ctx, screenX, screenY, iconSize, item);
            }

            ctx.restore();
        }
    }

    _drawItemPlaceholder(ctx, screenX, screenY, size, item) {
        // Colored square as placeholder
        const color = this.labelColors[item.rarity] || '#b0b0b0';
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(screenX - size / 2, screenY - size / 2, size, size);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.strokeRect(screenX - size / 2, screenY - size / 2, size, size);
    }

    _renderLootBeams(ctx, camera, zoom) {
        const now = performance.now();

        for (let i = 0; i < this.lootBeams.length; i++) {
            const beam = this.lootBeams[i];
            const age = now - beam.startTime;
            if (age > beam.duration) continue;

            const progress = age / beam.duration;
            const alpha = (1 - progress) * 0.5;

            const screenX = (beam.x - camera.x) * zoom;
            const screenY = (beam.y - camera.y) * zoom;
            const beamH = 120 * zoom;
            const beamW = 6 * zoom;

            // Skip off-screen
            if (screenX < -20 || screenX > camera.screenWidth + 20) continue;

            ctx.save();

            // Gradient beam
            const gradient = ctx.createLinearGradient(screenX, screenY - beamH, screenX, screenY);
            gradient.addColorStop(0, 'rgba(' + beam.color + ', 0)');
            gradient.addColorStop(0.7, 'rgba(' + beam.color + ', ' + (alpha * 0.5) + ')');
            gradient.addColorStop(1, 'rgba(' + beam.color + ', ' + alpha + ')');

            ctx.fillStyle = gradient;
            ctx.fillRect(screenX - beamW / 2, screenY - beamH, beamW, beamH);

            // Base glow circle
            ctx.globalAlpha = alpha * 0.4;
            ctx.fillStyle = 'rgba(' + beam.color + ', 1)';
            ctx.beginPath();
            ctx.arc(screenX, screenY, 18 * zoom, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }
    }

    _renderItemLabels(ctx, camera, zoom) {
        for (let i = 0; i < this.itemLabels.length; i++) {
            const label = this.itemLabels[i];

            const screenX = (label.x - camera.x) * zoom;
            const screenY = (label.y - camera.y) * zoom;

            // Cull off-screen
            if (screenX < -200 || screenX > camera.screenWidth + 200 ||
                screenY < -50 || screenY > camera.screenHeight + 50) continue;

            ctx.save();

            // Text shadow
            ctx.font = 'bold ' + (10 * zoom) + 'px Consolas, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';

            ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
            ctx.lineWidth = 3 * zoom;
            ctx.strokeText(label.name, screenX, screenY + 16 * zoom);

            ctx.fillStyle = label.color;
            ctx.fillText(label.name, screenX, screenY + 16 * zoom);

            ctx.restore();
        }
    }

    // ============================================================
    // Utility
    // ============================================================

    /**
     * Get all ground items within range of a position.
     * @param {number} x
     * @param {number} y
     * @param {number} range
     * @returns {Array}
     */
    getItemsInRange(x, y, range) {
        const rangeSq = range * range;
        return this.groundItems.filter(item => {
            if (item.pickedUp || item.despawned) return false;
            const dx = item.x - x;
            const dy = item.y - y;
            return dx * dx + dy * dy <= rangeSq;
        });
    }

    /**
     * Get the nearest ground item to a position.
     * @param {number} x
     * @param {number} y
     * @param {number} maxRange
     * @returns {object|null}
     */
    getNearestItem(x, y, maxRange) {
        let nearest = null;
        let nearestDist = maxRange * maxRange;

        for (const item of this.groundItems) {
            if (item.pickedUp || item.despawned) continue;
            const dx = item.x - x;
            const dy = item.y - y;
            const distSq = dx * dx + dy * dy;
            if (distSq < nearestDist) {
                nearestDist = distSq;
                nearest = item;
            }
        }

        return nearest;
    }

    /**
     * Clear all ground items (e.g., on zone change).
     */
    clearAll() {
        this.groundItems = [];
        this.autoPickupQueue = [];
        this.lootBeams = [];
        this.itemLabels = [];
        this.ownershipTimers.clear();
        this.despawnTimers.clear();
        this._isProcessingPickup = false;
        this._pickupTimer = 0;
    }

    /**
     * Set the player ID for ownership checks.
     * @param {string} playerId
     */
    setPlayerId(playerId) {
        this._playerId = playerId;
    }

    /**
     * Get the number of ground items.
     * @returns {number}
     */
    getGroundItemCount() {
        return this.groundItems.filter(i => !i.pickedUp && !i.despawned).length;
    }
}

window.LootSystem = new LootSystem();
