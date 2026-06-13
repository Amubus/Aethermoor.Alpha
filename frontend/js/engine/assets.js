/**
 * Aethermoor - Asset Loader & Sprite System
 * 
 * Manages loading, caching, and rendering of all game assets.
 * Uses placeholder sprites (colored rectangles with labels) when
 * actual sprite sheets aren't available, so the game is playable
 * immediately without external assets.
 * 
 * Features:
 * - Sprite sheet loading with progress tracking
 * - Placeholder sprite generation (colored rectangles)
 * - Sprite caching and memory management
 * - Animation frame extraction from sprite sheets
 * - 8-directional sprite support
 * - Asset manifest for batch loading
 */

class AssetLoader {
    constructor() {
        this.images = new Map();
        this.spriteSheets = new Map();
        this.placeholders = new Map();
        this.loadingQueue = [];
        this.loadedCount = 0;
        this.totalCount = 0;
        this.onProgress = null;
        this.onComplete = null;

        // Sprite dimensions constants
        this.TILE_SIZE = 32;
        this.PLAYER_WIDTH = 32;
        this.PLAYER_HEIGHT = 48;
        this.DIRECTIONS = 8; // N, NE, E, SE, S, SW, W, NW

        // Color scheme for placeholder sprites
        this.colors = {
            player: '#4a9eff',
            monster_forest: '#2d8a4e',
            monster_swamp: '#6b4a8a',
            monster_desert: '#c4a35a',
            monster_mountain: '#8a7a6a',
            monster_undead: '#5a6a7a',
            monster_demonic: '#c44a4a',
            monster_ocean: '#4a7ac4',
            monster_arcane: '#8a4ac4',
            monster_void: '#3a2a5a',
            monster_labyrinth: '#c4a44a',
            npc: '#ffd700',
            item_normal: '#ffffff',
            item_magic: '#4a9eff',
            item_rare: '#ffd700',
            item_unique: '#ff8c00',
            chest: '#c4a44a',
            door: '#8a6a4a',
            herb: '#4ac44a',
            mineral: '#8a8a8a',
            projectile: '#ff4444',
            effect: '#44ffff',
            particle: '#ffffff'
        };
    }

    /**
     * Load all assets from manifest
     * @param {object} manifest - Asset manifest with categories
     * @returns {Promise} Resolves when all assets loaded
     */
    async loadManifest(manifest) {
        const allAssets = [];

        // Flatten manifest into load queue
        for (const [category, assets] of Object.entries(manifest)) {
            for (const asset of assets) {
                allAssets.push({ category, ...asset });
            }
        }

        this.totalCount = allAssets.length;
        this.loadedCount = 0;

        // Load all assets in parallel (batches of 10 to avoid overwhelming)
        const batchSize = 10;
        for (let i = 0; i < allAssets.length; i += batchSize) {
            const batch = allAssets.slice(i, i + batchSize);
            await Promise.all(batch.map(asset => this.loadAsset(asset)));
            this.loadedCount += batch.length;
            if (this.onProgress) {
                this.onProgress(this.loadedCount, this.totalCount);
            }
        }

        if (this.onComplete) {
            this.onComplete();
        }
    }

    /**
     * Load a single asset
     */
    async loadAsset(asset) {
        const { id, src, type = 'image' } = asset;

        if (this.images.has(id)) return this.images.get(id);

        try {
            if (type === 'image') {
                const img = await this.loadImage(src);
                this.images.set(id, img);
                return img;
            } else if (type === 'spritesheet') {
                const sheet = await this.loadSpriteSheet(src, asset);
                this.spriteSheets.set(id, sheet);
                return sheet;
            } else if (type === 'audio') {
                const audio = await this.loadAudio(src);
                this.images.set(id, audio);
                return audio;
            } else if (type === 'json') {
                const data = await this.loadJSON(src);
                this.images.set(id, data);
                return data;
            }
        } catch (e) {
            console.warn(`Failed to load asset ${id} (${src}), using placeholder`);
            this.createPlaceholder(id, asset);
        }
    }

    /**
     * Load an image with promise wrapper
     */
    loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
            img.src = src;
        });
    }

    /**
     * Load a sprite sheet and extract frame data
     */
    async loadSpriteSheet(src, config) {
        const img = await this.loadImage(src);

        return {
            image: img,
            frameWidth: config.frameWidth || this.TILE_SIZE,
            frameHeight: config.frameHeight || this.TILE_SIZE,
            directions: config.directions || this.DIRECTIONS,
            animations: config.animations || {},
            originX: config.originX || 0,
            originY: config.originY || 0
        };
    }

    /**
     * Load audio element
     */
    loadAudio(src) {
        return new Promise((resolve, reject) => {
            const audio = new Audio(src);
            audio.oncanplaythrough = () => resolve(audio);
            audio.onerror = () => reject(new Error(`Failed to load audio: ${src}`));
            audio.load();
        });
    }

    /**
     * Load JSON data
     */
    async loadJSON(src) {
        const response = await fetch(src);
        if (!response.ok) throw new Error(`Failed to load JSON: ${src}`);
        return response.json();
    }

    /**
     * Create a placeholder sprite for missing assets
     * This generates a colored rectangle with text label on a canvas
     */
    createPlaceholder(id, config) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        const width = config?.width || this.TILE_SIZE;
        const height = config?.height || this.TILE_SIZE;
        canvas.width = width;
        canvas.height = height;

        // Determine color based on id
        let color = '#888888';
        const idLower = id.toLowerCase();
        for (const [key, c] of Object.entries(this.colors)) {
            if (idLower.includes(key)) {
                color = c;
                break;
            }
        }

        // Draw background
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, width, height);

        // Draw border
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, width, height);

        // Draw label
        ctx.fillStyle = '#ffffff';
        ctx.font = `${Math.min(8, width / 3)}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Truncate label if too long
        let label = id.replace(/_/g, ' ');
        if (label.length > 10) label = label.substring(0, 9) + '…';
        ctx.fillText(label, width / 2, height / 2);

        // Store as image-like object
        const placeholder = {
            image: canvas,
            width: width,
            height: height,
            isPlaceholder: true
        };

        this.placeholders.set(id, placeholder);
        this.images.set(id, canvas);
    }

    /**
     * Get an image by ID (returns placeholder if not loaded)
     */
    get(id) {
        if (this.images.has(id)) return this.images.get(id);

        // Try to create placeholder on demand
        this.createPlaceholder(id, {});
        return this.images.get(id);
    }

    /**
     * Get a sprite sheet by ID
     */
    getSpriteSheet(id) {
        return this.spriteSheets.get(id);
    }

    /**
     * Draw a sprite frame to a canvas context
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} spriteId - Sprite sheet ID
     * @param {number} frameX - Frame column
     * @param {number} frameY - Frame row
     * @param {number} x - Destination X
     * @param {number} y - Destination Y
     * @param {number} width - Destination width
     * @param {number} height - Destination height
     */
    drawFrame(ctx, spriteId, frameX, frameY, x, y, width, height) {
        const sheet = this.spriteSheets.get(spriteId);

        if (sheet && sheet.image) {
            ctx.drawImage(
                sheet.image,
                frameX * sheet.frameWidth,
                frameY * sheet.frameHeight,
                sheet.frameWidth,
                sheet.frameHeight,
                x, y, width, height
            );
        } else {
            // Draw placeholder
            const placeholder = this.placeholders.get(spriteId);
            if (placeholder) {
                ctx.drawImage(placeholder.image, x, y, width, height);
            } else {
                // Generic placeholder
                ctx.fillStyle = '#ff00ff';
                ctx.fillRect(x, y, width, height);
                ctx.strokeStyle = '#000';
                ctx.strokeRect(x, y, width, height);
            }
        }
    }

    /**
     * Draw a directional sprite (8-directional support)
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} spriteId
     * @param {number} direction - 0-7 (N, NE, E, SE, S, SW, W, NW)
     * @param {number} frame - Animation frame index
     * @param {number} x - Destination X
     * @param {number} y - Destination Y
     * @param {number} width
     * @param {number} height
     */
    drawDirectionalSprite(ctx, spriteId, direction, frame, x, y, width, height) {
        const sheet = this.spriteSheets.get(spriteId);

        if (sheet && sheet.image) {
            // Sprite sheets are organized as: rows = directions, columns = frames
            ctx.drawImage(
                sheet.image,
                frame * sheet.frameWidth,
                direction * sheet.frameHeight,
                sheet.frameWidth,
                sheet.frameHeight,
                x, y, width, height
            );
        } else {
            this.drawFrame(ctx, spriteId, frame, direction, x, y, width, height);
        }
    }

    /**
     * Get animation frames for a specific animation
     */
    getAnimationFrames(spriteId, animationName) {
        const sheet = this.spriteSheets.get(spriteId);
        if (!sheet || !sheet.animations[animationName]) {
            return { frames: [0], duration: 200, loop: true };
        }
        return sheet.animations[animationName];
    }

    /**
     * Preload all default assets
     */
    async loadDefaults() {
        const manifest = {
            tiles: [
                { id: 'tile_grass', src: 'assets/tiles/grass.png', type: 'image' },
                { id: 'tile_stone', src: 'assets/tiles/stone.png', type: 'image' },
                { id: 'tile_water', src: 'assets/tiles/water.png', type: 'image' },
                { id: 'tile_sand', src: 'assets/tiles/sand.png', type: 'image' },
                { id: 'tile_wall', src: 'assets/tiles/wall.png', type: 'image' },
                { id: 'tile_door', src: 'assets/tiles/door.png', type: 'image' },
                { id: 'tile_chest', src: 'assets/tiles/chest.png', type: 'image' }
            ],
            sprites: [
                { id: 'player', src: 'assets/sprites/player.png', type: 'spritesheet',
                  frameWidth: 32, frameHeight: 48, directions: 8,
                  animations: {
                      idle: { frames: [0], duration: 800, loop: true },
                      walk: { frames: [0, 1, 2, 3], duration: 400, loop: true },
                      attack: { frames: [0, 1, 2, 3, 4, 5], duration: 300, loop: false },
                      cast: { frames: [0, 1, 2, 3, 4, 5, 6, 7], duration: 600, loop: false },
                      death: { frames: [0, 1, 2, 3, 4, 5], duration: 500, loop: false },
                      hurt: { frames: [0, 1, 2], duration: 150, loop: false }
                  }
                },
                { id: 'skeleton', src: 'assets/sprites/skeleton.png', type: 'spritesheet',
                  frameWidth: 32, frameHeight: 48, directions: 8,
                  animations: {
                      idle: { frames: [0], duration: 800, loop: true },
                      walk: { frames: [0, 1, 2, 3], duration: 500, loop: true },
                      attack: { frames: [0, 1, 2, 3, 4], duration: 350, loop: false },
                      death: { frames: [0, 1, 2, 3], duration: 400, loop: false }
                  }
                },
                { id: 'zombie', src: 'assets/sprites/zombie.png', type: 'spritesheet',
                  frameWidth: 32, frameHeight: 48, directions: 8 },
                { id: 'golem', src: 'assets/sprites/golem.png', type: 'spritesheet',
                  frameWidth: 48, frameHeight: 64, directions: 8 },
                { id: 'spectre', src: 'assets/sprites/spectre.png', type: 'spritesheet',
                  frameWidth: 32, frameHeight: 48, directions: 8 },
                { id: 'npc_generic', src: 'assets/sprites/npc.png', type: 'spritesheet',
                  frameWidth: 32, frameHeight: 48, directions: 4 }
            ],
            items: [
                { id: 'item_sword', src: 'assets/sprites/items/sword.png', type: 'image' },
                { id: 'item_staff', src: 'assets/sprites/items/staff.png', type: 'image' },
                { id: 'item_armor', src: 'assets/sprites/items/armor.png', type: 'image' },
                { id: 'item_potion', src: 'assets/sprites/items/potion.png', type: 'image' },
                { id: 'item_gem', src: 'assets/sprites/items/gem.png', type: 'image' }
            ],
            effects: [
                { id: 'effect_hit', src: 'assets/sprites/effects/hit.png', type: 'spritesheet',
                  frameWidth: 32, frameHeight: 32 },
                { id: 'effect_loot_beam', src: 'assets/sprites/effects/loot_beam.png', type: 'spritesheet',
                  frameWidth: 32, frameHeight: 64 },
                { id: 'effect_portal', src: 'assets/sprites/effects/portal.png', type: 'spritesheet',
                  frameWidth: 64, frameHeight: 64 }
            ],
            ui: [
                { id: 'ui_panel', src: 'assets/ui/panel.png', type: 'image' },
                { id: 'ui_button', src: 'assets/ui/button.png', type: 'image' },
                { id: 'ui_slot', src: 'assets/ui/slot.png', type: 'image' }
            ]
        };

        await this.loadManifest(manifest);
    }

    /**
     * Get loading progress (0.0 to 1.0)
     */
    getProgress() {
        return this.totalCount > 0 ? this.loadedCount / this.totalCount : 0;
    }

    /**
     * Clear all loaded assets (for memory management)
     */
    clear() {
        this.images.clear();
        this.spriteSheets.clear();
        this.placeholders.clear();
        this.loadingQueue = [];
        this.loadedCount = 0;
        this.totalCount = 0;
    }

    /**
     * Get memory usage estimate
     */
    getMemoryUsage() {
        let bytes = 0;
        this.images.forEach(img => {
            if (img instanceof HTMLImageElement || img instanceof HTMLCanvasElement) {
                bytes += (img.width || 32) * (img.height || 32) * 4; // RGBA
            }
        });
        return bytes;
    }
}

window.AssetLoader = new AssetLoader();
