/**
 * Aethermoor - Collision Detection & Physics
 *
 * Tile-based collision system for the isometric game world.
 *
 * Features:
 * - Tile-based collision (32x32 grid)
 * - AABB entity collision
 * - Door/chest interaction zones
 * - Terrain modifiers (slow, damage, healing)
 * - Wall blocking (except dash/teleport skills)
 * - Pathfinding grid generation
 */

class PhysicsEngine {
    constructor() {
        // Tile grid
        this.grid = [];
        this.gridWidth = 0;
        this.gridHeight = 0;
        this.tileSize = 32;

        // Collision types
        this.CollisionType = {
            EMPTY: 0,
            WALL: 1,
            DOOR: 2,
            WATER: 3,
            LAVA: 4,
            TRAP: 5,
            INTERACTABLE: 6,
            TELEPORT: 7
        };

        // Terrain modifiers
        this.TerrainModifiers = {
            NONE: 0,
            SLOW: 0.5,
            SPEED_BOOST: 1.5,
            DAMAGE: -10,
            HEAL: 5,
            POISON: -3
        };

        // Entity collision boxes
        this.entityBoxes = [];

        // Interaction zones
        this.interactionZones = [];

        // Pathfinding grid
        this.pathGrid = [];
    }

    // ============================================================
    // Grid Initialization
    // ============================================================

    /**
     * Initialize the collision grid from tile data
     * @param {number} width - Grid width in tiles
     * @param {number} height - Grid height in tiles
     * @param {Array} tiles - Tile data array
     */
    initGrid(width, height, tiles) {
        this.gridWidth = width;
        this.gridHeight = height;
        this.grid = new Array(width * height).fill(this.CollisionType.EMPTY);

        tiles.forEach(tile => {
            const idx = tile.y * width + tile.x;
            if (idx >= 0 && idx < this.grid.length) {
                this.grid[idx] = tile.collisionType || this.CollisionType.EMPTY;
            }
        });

        this.generatePathGrid();
    }

    /** Generate the pathfinding grid (binary walkable/blocked) */
    generatePathGrid() {
        this.pathGrid = new Array(this.gridWidth * this.gridHeight).fill(1); // 1 = walkable

        for (let i = 0; i < this.grid.length; i++) {
            const type = this.grid[i];
            if (type === this.CollisionType.WALL ||
                type === this.CollisionType.WATER ||
                type === this.CollisionType.LAVA) {
                this.pathGrid[i] = 0; // Blocked
            }
        }
    }

    // ============================================================
    // Tile Collision
    // ============================================================

    /**
     * Check if a tile at grid coordinates is walkable
     * @param {number} x - Grid X
     * @param {number} y - Grid Y
     * @param {boolean} allowDash - Whether dash skills can pass through
     * @returns {boolean}
     */
    isWalkable(x, y, allowDash = false) {
        if (x < 0 || x >= this.gridWidth || y < 0 || y >= this.gridHeight) return false;

        const idx = y * this.gridWidth + x;
        const type = this.grid[idx];

        if (type === this.CollisionType.EMPTY) return true;
        if (type === this.CollisionType.DOOR) return true; // Doors are walkable when open
        if (type === this.CollisionType.INTERACTABLE) return true;
        if (type === this.CollisionType.TELEPORT) return true;

        // Dash/teleport skills can pass through walls
        if (allowDash && type === this.CollisionType.WALL) return true;

        return false;
    }

    /**
     * Get the collision type at grid coordinates
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    getTileType(x, y) {
        if (x < 0 || x >= this.gridWidth || y < 0 || y >= this.gridHeight) {
            return this.CollisionType.WALL; // Out of bounds = wall
        }
        return this.grid[y * this.gridWidth + x];
    }

    /**
     * Get terrain modifier at grid coordinates
     * @param {number} x
     * @param {number} y
     * @returns {number} Modifier value
     */
    getTerrainModifier(x, y) {
        const type = this.getTileType(x, y);
        switch (type) {
            case this.CollisionType.WATER: return this.TerrainModifiers.SLOW;
            case this.CollisionType.LAVA: return this.TerrainModifiers.DAMAGE;
            case this.CollisionType.TELEPORT: return this.TerrainModifiers.SPEED_BOOST;
            case this.CollisionType.TRAP: return this.TerrainModifiers.DAMAGE;
            default: return this.TerrainModifiers.NONE;
        }
    }

    // ============================================================
    // AABB Entity Collision
    // ============================================================

    /**
     * Check if two AABBs overlap
     * @param {object} a - { x, y, width, height }
     * @param {object} b - { x, y, width, height }
     * @returns {boolean}
     */
    aabbOverlap(a, b) {
        return a.x < b.x + b.width &&
               a.x + a.width > b.x &&
               a.y < b.y + b.height &&
               a.y + a.height > b.y;
    }

    /**
     * Check if an entity collides with any other entity
     * @param {object} entity - { x, y, width, height, id }
     * @param {Array} entities - Other entities to check against
     * @returns {object|null} Colliding entity or null
     */
    checkEntityCollision(entity, entities) {
        for (const other of entities) {
            if (other.id === entity.id) continue; // Skip self

            const boxA = { x: entity.x, y: entity.y, width: entity.width, height: entity.height };
            const boxB = { x: other.x, y: other.y, width: other.width, height: other.height };

            if (this.aabbOverlap(boxA, boxB)) {
                return other;
            }
        }
        return null;
    }

    /**
     * Check if a position is valid for an entity (tile + entity collision)
     * @param {number} x - World X
     * @param {number} y - World Y
     * @param {number} width - Entity width
     * @param {number} height - Entity height
     * @param {boolean} allowDash
     * @returns {boolean}
     */
    isValidPosition(x, y, width, height, allowDash = false) {
        const tileSize = this.tileSize;

        // Check all tiles the entity would occupy
        const startTileX = Math.floor(x / tileSize);
        const startTileY = Math.floor(y / tileSize);
        const endTileX = Math.floor((x + width) / tileSize);
        const endTileY = Math.floor((y + height) / tileSize);

        for (let ty = startTileY; ty <= endTileY; ty++) {
            for (let tx = startTileX; tx <= endTileX; tx++) {
                if (!this.isWalkable(tx, ty, allowDash)) {
                    return false;
                }
            }
        }

        return true;
    }

    // ============================================================
    // Interaction Zones
    // ============================================================

    /**
     * Register an interaction zone (door, chest, NPC, etc.)
     * @param {object} zone - { x, y, width, height, type, targetId }
     */
    addInteractionZone(zone) {
        this.interactionZones.push(zone);
    }

    /**
     * Clear all interaction zones
     */
    clearInteractionZones() {
        this.interactionZones = [];
    }

    /**
     * Find interaction zones near a position
     * @param {number} x - World X
     * @param {number} y - World Y
     * @param {number} range - Search range
     * @returns {Array} Matching zones
     */
    getNearbyZones(x, y, range = 64) {
        const playerBox = { x: x - range, y: y - range, width: range * 2, height: range * 2 };

        return this.interactionZones.filter(zone => {
            const zoneBox = { x: zone.x, y: zone.y, width: zone.width, height: zone.height };
            return this.aabbOverlap(playerBox, zoneBox);
        });
    }

    // ============================================================
    // Pathfinding (A*)
    // ============================================================

    /**
     * Find a path from start to end using A* algorithm
     * @param {object} start - { x, y } grid coordinates
     * @param {object} end - { x, y } grid coordinates
     * @returns {Array} Path as array of { x, y } or empty if no path
     */
    findPath(start, end) {
        // Clamp to grid bounds
        start.x = Math.max(0, Math.min(this.gridWidth - 1, start.x));
        start.y = Math.max(0, Math.min(this.gridHeight - 1, start.y));
        end.x = Math.max(0, Math.min(this.gridWidth - 1, end.x));
        end.y = Math.max(0, Math.min(this.gridHeight - 1, end.y));

        const startIdx = start.y * this.gridWidth + start.x;
        const endIdx = end.y * this.gridWidth + end.x;

        if (this.pathGrid[endIdx] === 0) return []; // End is blocked

        // A* implementation
        const openSet = [startIdx];
        const cameFrom = new Map();
        const gScore = new Map();
        const fScore = new Map();

        gScore.set(startIdx, 0);
        fScore.set(startIdx, this.heuristic(start, end));

        const directions = [
            { dx: 0, dy: -1 }, // Up
            { dx: 1, dy: 0 },  // Right
            { dx: 0, dy: 1 },  // Down
            { dx: -1, dy: 0 }, // Left
            { dx: 1, dy: -1 }, // Diagonal
            { dx: 1, dy: 1 },
            { dx: -1, dy: 1 },
            { dx: -1, dy: -1 }
        ];

        while (openSet.length > 0) {
            // Find node with lowest fScore
            let currentIdx = openSet[0];
            let lowestF = fScore.get(currentIdx) || Infinity;

            for (let i = 1; i < openSet.length; i++) {
                const f = fScore.get(openSet[i]) || Infinity;
                if (f < lowestF) {
                    lowestF = f;
                    currentIdx = openSet[i];
                }
            }

            // Reached goal
            if (currentIdx === endIdx) {
                return this.reconstructPath(cameFrom, currentIdx);
            }

            // Remove from open set
            const idx = openSet.indexOf(currentIdx);
            openSet.splice(idx, 1);

            const cx = currentIdx % this.gridWidth;
            const cy = Math.floor(currentIdx / this.gridWidth);

            // Check neighbors
            for (const dir of directions) {
                const nx = cx + dir.dx;
                const ny = cy + dir.dy;

                if (nx < 0 || nx >= this.gridWidth || ny < 0 || ny >= this.gridHeight) continue;

                const neighborIdx = ny * this.gridWidth + nx;
                if (this.pathGrid[neighborIdx] === 0) continue; // Blocked

                const diagonal = dir.dx !== 0 && dir.dy !== 0;
                const moveCost = diagonal ? 1.414 : 1;
                const tentativeG = (gScore.get(currentIdx) || 0) + moveCost;

                if (tentativeG < (gScore.get(neighborIdx) || Infinity)) {
                    cameFrom.set(neighborIdx, currentIdx);
                    gScore.set(neighborIdx, tentativeG);
                    fScore.set(neighborIdx, tentativeG + this.heuristic(
                        { x: nx, y: ny }, end
                    ));

                    if (!openSet.includes(neighborIdx)) {
                        openSet.push(neighborIdx);
                    }
                }
            }
        }

        return []; // No path found
    }

    /** Heuristic function (Manhattan distance) */
    heuristic(a, b) {
        return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    }

    /** Reconstruct path from cameFrom map */
    reconstructPath(cameFrom, currentIdx) {
        const path = [];
        let idx = currentIdx;

        while (idx !== undefined) {
            path.unshift({
                x: idx % this.gridWidth,
                y: Math.floor(idx / this.gridWidth)
            });
            idx = cameFrom.get(idx);
        }

        return path;
    }

    // ============================================================
    // Line of Sight
    // ============================================================

    /**
     * Check if there's a clear line of sight between two points
     * Uses Bresenham's line algorithm
     * @param {object} from - { x, y } grid coordinates
     * @param {object} to - { x, y } grid coordinates
     * @returns {boolean}
     */
    hasLineOfSight(from, to) {
        let dx = Math.abs(to.x - from.x);
        let dy = Math.abs(to.y - from.y);
        let sx = from.x < to.x ? 1 : -1;
        let sy = from.y < to.y ? 1 : -1;
        let err = dx - dy;

        let x = from.x;
        let y = from.y;

        while (true) {
            if (x === to.x && y === to.y) return true;

            const tileType = this.getTileType(x, y);
            if (tileType === this.CollisionType.WALL) return false;

            const e2 = 2 * err;
            if (e2 > -dy) { err -= dy; x += sx; }
            if (e2 < dx) { err += dx; y += sy; }
        }
    }

    // ============================================================
    // Movement Validation & Sliding
    // ============================================================

    /**
     * Validate a movement request and return the corrected position.
     * This prevents players from walking through walls while allowing
     * smooth sliding along walls for better feel.
     * @param {number} fromX - Current world X
     * @param {number} fromY - Current world Y
     * @param {number} toX - Desired world X
     * @param {number} toY - Desired world Y
     * @param {object} entity - The moving entity (for dash/teleport check)
     * @returns {object} { valid, x, y, slid, reason }
     */
    validateAndSlide(fromX, fromY, toX, toY, entity = null) {
        const tileSize = this.tileSize;
        const allowDash = entity && (entity.isPhasing || entity.isTeleporting || entity.isDashing);

        // Convert to grid coordinates
        const fromTileX = Math.floor(fromX / tileSize);
        const fromTileY = Math.floor(fromY / tileSize);
        const toTileX = Math.floor(toX / tileSize);
        const toTileY = Math.floor(toY / tileSize);

        // Check destination tile
        if (!this.isWalkable(toTileX, toTileY, allowDash)) {
            // Try sliding: X only
            if (this.isWalkable(toTileX, fromTileY, allowDash)) {
                return { valid: true, x: toX, y: fromY, slid: true, reason: 'slid_x' };
            }
            // Try sliding: Y only
            if (this.isWalkable(fromTileX, toTileY, allowDash)) {
                return { valid: true, x: fromX, y: toY, slid: true, reason: 'slid_y' };
            }
            // Completely blocked
            return { valid: false, x: fromX, y: fromY, slid: false, reason: 'blocked' };
        }

        // Check intermediate tiles to prevent tunneling through thin walls
        const dx = toX - fromX;
        const dy = toY - fromY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.max(1, Math.ceil(dist / (tileSize * 0.5)));

        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const checkX = Math.floor((fromX + dx * t) / tileSize);
            const checkY = Math.floor((fromY + dy * t) / tileSize);

            if (!this.isWalkable(checkX, checkY, allowDash)) {
                return { valid: false, x: fromX, y: fromY, slid: false, reason: 'path_blocked' };
            }
        }

        return { valid: true, x: toX, y: toY, slid: false, reason: null };
    }

    /**
     * Get the terrain speed modifier at a world position
     * @param {number} worldX
     * @param {number} worldY
     * @returns {number} Speed multiplier (1.0 = normal, 0.5 = half speed)
     */
    getTerrainSpeed(worldX, worldY) {
        const tileSize = this.tileSize;
        const tileX = Math.floor(worldX / tileSize);
        const tileY = Math.floor(worldY / tileSize);
        return this.getTerrainModifier(tileX, tileY) === 0 ? 1.0 : Math.abs(this.getTerrainModifier(tileX, tileY));
    }

    /**
     * Check if a world position deals terrain damage
     * @param {number} worldX
     * @param {number} worldY
     * @returns {number} Damage per second (0 if safe)
     */
    getTerrainDamage(worldX, worldY) {
        const tileSize = this.tileSize;
        const tileX = Math.floor(worldX / tileSize);
        const tileY = Math.floor(worldY / tileSize);
        const mod = this.getTerrainModifier(tileX, tileY);
        return mod < 0 ? Math.abs(mod) : 0;
    }

    // ============================================================
    // Update
    // ============================================================

    /** Update entity collision boxes */
    updateEntityBoxes(entities) {
        this.entityBoxes = entities.map(e => ({
            id: e.id,
            x: e.x,
            y: e.y,
            width: e.width || 32,
            height: e.height || 32
        }));
    }
}

// Global physics instance
window.PhysicsEngine = new PhysicsEngine();
