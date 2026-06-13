/**
 * Aethermoor - Camera System (Phase 2)
 *
 * Top-down view with 30-degree isometric tilt. The camera follows the player
 * with smooth lerp interpolation, supports edge panning when the mouse nears
 * screen borders, and provides 3 discrete zoom levels. Constraints prevent the
 * camera from panning beyond zone boundaries so the player never sees void.
 *
 * Design decisions:
 * - Lerp at 8 units/sec for position, 5 units/sec for zoom gives a snappy
 *   but not jarring follow feel. Distance-based scaling means the camera
 *   catches up faster when the player dashes, but still eases in gently.
 * - Edge panning uses a linear falloff so the pan speed ramps up the closer
 *   the cursor gets to the edge — this feels more natural than binary on/off.
 * - Zoom levels are stored as a named map so the UI can reference them by
 *   index (1=close, 2=medium, 3=far) without hardcoding values everywhere.
 * - World-to-screen and screen-to-world conversions account for the current
 *   zoom level so mouse picking stays accurate at every zoom distance.
 */

class Camera {
    constructor(config = {}) {
        // --- Position ---
        // Camera top-left corner in world space
        this.x = 0;
        this.y = 0;

        // Where the camera is trying to look at (world coords)
        this.targetX = 0;
        this.targetY = 0;

        // --- Smooth follow ---
        // Lerp speed in world-units per second. Higher = snappier follow.
        // We multiply by dt each frame so the speed is frame-rate independent.
        this.lerpSpeed = config.lerpSpeed || 8;
        this.zoomLerpSpeed = config.zoomLerpSpeed || 5;

        // --- Zoom ---
        // 3 discrete zoom levels. Values are multipliers: 1.0 = native,
        // 0.5 = zoomed out (see 2x area), 1.5 = zoomed in (see 2/3 area).
        this.zoomLevels = config.zoomLevels || {
            close: 1.0,
            medium: 0.7,
            far: 0.5
        };
        this.minZoom = config.minZoom || 0.3;
        this.maxZoom = config.maxZoom || 2.0;
        this.zoom = 1.0;
        this.targetZoom = 1.0;
        this.currentZoomLevel = 'medium';

        // --- Constraints (zone boundaries in world space) ---
        this.minX = config.minX !== undefined ? config.minX : 0;
        this.minY = config.minY !== undefined ? config.minY : 0;
        this.maxX = config.maxX !== undefined ? config.maxX : Infinity;
        this.maxY = config.maxY !== undefined ? config.maxY : Infinity;
        this.constrained = config.constrained !== undefined ? config.constrained : true;

        // --- Edge panning ---
        // When the mouse is within this many pixels of a screen edge, pan.
        this.edgePanThreshold = config.edgePanThreshold || 30;
        // Maximum pan speed in world units per second
        this.edgePanSpeed = config.edgePanSpeed || 300;
        this.edgePanActive = config.edgePanActive !== undefined ? config.edgePanActive : true;

        // --- Screen dimensions ---
        this.screenWidth = config.screenWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
        this.screenHeight = config.screenHeight || (typeof window !== 'undefined' ? window.innerHeight : 720);

        // --- Follow target ---
        this.target = null;       // { x, y } object we follow
        this.targetOffsetX = 0;   // Offset from target (for cinematic offset)
        this.targetOffsetY = 0;

        // --- Camera shake ---
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeTimer = 0;
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;

        // --- Special modes ---
        this.cutsceneMode = false;
        this.cutsceneTarget = null;
        this.cutsceneLerp = 0.02;
        this.bossFightMode = false;
        this.bossFightZoom = 0.6;
        this.deathMode = false;
        this.deathZoom = 0.4;

        // --- Isometric tilt angle (30 degrees) ---
        // Used for the isometric projection offset when rendering.
        // The camera itself is top-down, but sprites are drawn with
        // a 30-degree tilt to give depth.
        this.isoAngle = 30 * (Math.PI / 180);
    }

    // ============================================================
    // Initialization
    // ============================================================

    /**
     * Initialize the camera to follow a target entity.
     * Snaps the camera so the target is centered on screen.
     * @param {object} target - Entity with { x, y } properties
     */
    init(target) {
        this.target = target;
        this.targetX = target.x;
        this.targetY = target.y;
        this.x = target.x - this.screenWidth / 2 / this.zoom;
        this.y = target.y - this.screenHeight / 2 / this.zoom;
        this.constrainToBounds(this.maxX - this.minX, this.maxY - this.minY);
    }

    /**
     * Set the zone boundaries. The camera will not pan beyond these limits.
     * @param {number} worldWidth  - Total width of the zone in world units
     * @param {number} worldHeight - Total height of the zone in world units
     */
    setBounds(minX, minY, maxX, maxY) {
        this.minX = minX;
        this.minY = minY;
        this.maxX = maxX;
        this.maxY = maxY;
        this.constrained = true;
    }

    disableConstraints() {
        this.constrained = false;
    }

    // ============================================================
    // Update (called every frame)
    // ============================================================

    /**
     * Update camera position, zoom, and shake for this frame.
     * @param {number} dt - Delta time in seconds
     */
    update(dt) {
        // Clamp dt to avoid huge jumps after tab-switching
        if (dt > 0.1) dt = 0.1;

        if (this.cutsceneMode) {
            this._updateCutscene(dt);
            return;
        }

        if (this.deathMode) {
            this._updateDeath(dt);
            return;
        }

        // --- Follow target ---
        if (this.target) {
            this.targetX = this.target.x + this.targetOffsetX;
            this.targetY = this.target.y + this.targetOffsetY;
        }

        // --- Edge panning (adds to target position) ---
        // Edge panning is handled externally via handleEdgePanning() which
        // modifies targetX/targetY directly. We just apply the follow here.

        // --- Smooth lerp to target ---
        // We use distance-based lerp so the camera moves at a constant speed
        // regardless of how far away the target is. This prevents the camera
        // from feeling "mushy" when the player dashes far away.
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 0.01) {
            // Move at most lerpSpeed * dt toward target
            const maxMove = this.lerpSpeed * dt;
            const move = Math.min(dist, maxMove);
            const ratio = move / dist;
            this.x += dx * ratio;
            this.y += dy * ratio;
        }

        // --- Smooth zoom interpolation ---
        const zoomDiff = this.targetZoom - this.zoom;
        if (Math.abs(zoomDiff) > 0.001) {
            const zoomMove = Math.min(Math.abs(zoomDiff), this.zoomLerpSpeed * dt);
            this.zoom += Math.sign(zoomDiff) * zoomMove;
        } else {
            this.zoom = this.targetZoom;
        }

        // --- Constrain to zone boundaries ---
        if (this.constrained) {
            this.constrainToBounds(this.maxX - this.minX, this.maxY - this.minY);
        }

        // --- Camera shake ---
        this._updateShake(dt);
    }

    // ============================================================
    // Edge Panning
    // ============================================================

    /**
     * Handle edge panning based on mouse position.
     * Call this from the input handler or game loop when the mouse moves.
     * Modifies targetX/targetY so the follow logic picks it up naturally.
     *
     * @param {number} mouseX       - Mouse X in screen coordinates
     * @param {number} mouseY       - Mouse Y in screen coordinates
     * @param {number} screenWidth  - Current screen width
     * @param {number} screenHeight - Current screen height
     */
    handleEdgePanning(mouseX, mouseY, screenWidth, screenHeight) {
        if (!this.edgePanActive) return;

        this.screenWidth = screenWidth;
        this.screenHeight = screenHeight;

        const threshold = this.edgePanThreshold;
        const speed = this.edgePanSpeed / this.zoom; // Pan in world units

        let panX = 0;
        let panY = 0;

        // Horizontal panning with linear falloff
        if (mouseX < threshold) {
            // Mouse is on the left edge — pan left
            const ratio = 1 - (mouseX / threshold);
            panX = -speed * ratio;
        } else if (mouseX > screenWidth - threshold) {
            // Mouse is on the right edge — pan right
            const ratio = (mouseX - (screenWidth - threshold)) / threshold;
            panX = speed * ratio;
        }

        // Vertical panning with linear falloff
        if (mouseY < threshold) {
            // Mouse is on the top edge — pan up
            const ratio = 1 - (mouseY / threshold);
            panY = -speed * ratio;
        } else if (mouseY > screenHeight - threshold) {
            // Mouse is on the bottom edge — pan down
            const ratio = (mouseY - (screenHeight - threshold)) / threshold;
            panY = speed * ratio;
        }

        this.targetX += panX;
        this.targetY += panY;
    }

    setEdgePan(enabled) {
        this.edgePanActive = enabled;
    }

    // ============================================================
    // Zoom
    // ============================================================

    /**
     * Set zoom level by index (1=close, 2=medium, 3=far).
     * @param {number} level - 1, 2, or 3
     */
    setZoom(level) {
        const levelNames = ['close', 'medium', 'far'];
        const idx = level - 1; // Convert 1-based to 0-based
        if (idx >= 0 && idx < levelNames.length) {
            const name = levelNames[idx];
            this.currentZoomLevel = name;
            this.targetZoom = this.zoomLevels[name];
        }
    }

    /**
     * Set zoom by level name.
     * @param {string} name - 'close', 'medium', or 'far'
     */
    setZoomLevel(name) {
        if (this.zoomLevels[name] !== undefined) {
            this.currentZoomLevel = name;
            this.targetZoom = this.zoomLevels[name];
        }
    }

    zoomIn() {
        const levels = ['far', 'medium', 'close'];
        const idx = levels.indexOf(this.currentZoomLevel);
        if (idx < levels.length - 1) {
            this.setZoomLevel(levels[idx + 1]);
        }
    }

    zoomOut() {
        const levels = ['far', 'medium', 'close'];
        const idx = levels.indexOf(this.currentZoomLevel);
        if (idx > 0) {
            this.setZoomLevel(levels[idx - 1]);
        }
    }

    // ============================================================
    // Coordinate Conversion
    // ============================================================

    /**
     * Convert screen coordinates to world coordinates.
     * Accounts for camera position and current zoom level.
     *
     * @param {number} screenX - X position on screen (pixels)
     * @param {number} screenY - Y position on screen (pixels)
     * @returns {object} { x, y } in world space
     */
    screenToWorld(screenX, screenY) {
        return {
            x: screenX / this.zoom + this.x,
            y: screenY / this.zoom + this.y
        };
    }

    /**
     * Convert world coordinates to screen coordinates.
     * The inverse of screenToWorld.
     *
     * @param {number} worldX - X position in world space
     * @param {number} worldY - Y position in world space
     * @returns {object} { x, y } on screen (pixels)
     */
    worldToScreen(worldX, worldY) {
        return {
            x: (worldX - this.x) * this.zoom,
            y: (worldY - this.y) * this.zoom
        };
    }

    // ============================================================
    // Target Management
    // ============================================================

    /**
     * Set a new follow target with optional offset.
     * @param {number} x - World X of the target
     * @param {number} y - World Y of the target
     * @param {number} offsetX - Optional X offset from target
     * @param {number} offsetY - Optional Y offset from target
     */
    setTarget(x, y, offsetX = 0, offsetY = 0) {
        this.target = { x, y };
        this.targetOffsetX = offsetX;
        this.targetOffsetY = offsetY;
    }

    /**
     * Clear the follow target. Camera stays at current position.
     */
    clearTarget() {
        this.target = null;
        this.targetOffsetX = 0;
        this.targetOffsetY = 0;
    }

    // ============================================================
    // Constraints
    // ============================================================

    /**
     * Constrain the camera so it cannot show areas outside the zone.
     * The camera viewport (screen size / zoom) must stay within bounds.
     *
     * @param {number} worldWidth  - Total width of the zone
     * @param {number} worldHeight - Total height of the zone
     */
    constrainToBounds(worldWidth, worldHeight) {
        if (!this.constrained) return;

        // The visible area in world units at current zoom
        const viewW = this.screenWidth / this.zoom;
        const viewH = this.screenHeight / this.zoom;

        // Camera should not show area before min bounds
        this.x = Math.max(this.minX, this.x);
        this.y = Math.max(this.minY, this.y);

        // Camera should not show area after max bounds
        // The rightmost visible point is x + viewW, which must be <= maxX
        this.x = Math.min(this.maxX - viewW, this.x);
        this.y = Math.min(this.maxY - viewH, this.y);
    }

    // ============================================================
    // Visibility Checks
    // ============================================================

    /**
     * Check if a world position is currently visible on screen.
     * Useful for culling entities, effects, and tiles that are off-screen.
     *
     * @param {number} worldX  - World X to check
     * @param {number} worldY  - World Y to check
     * @param {number} padding - Extra margin in world units (default 64)
     * @returns {boolean} True if the position is on screen
     */
    isOnScreen(worldX, worldY, padding = 64) {
        const screen = this.worldToScreen(worldX, worldY);
        const pad = padding * this.zoom; // Convert padding to screen space

        return (
            screen.x >= -pad &&
            screen.x <= this.screenWidth + pad &&
            screen.y >= -pad &&
            screen.y <= this.screenHeight + pad
        );
    }

    /**
     * Get the visible world rectangle (including optional padding).
     * @param {number} padding - Extra margin in world units
     * @returns {object} { minX, minY, maxX, maxY }
     */
    getVisibleBounds(padding = 64) {
        const topLeft = this.screenToWorld(-padding, -padding);
        const bottomRight = this.screenToWorld(
            this.screenWidth + padding,
            this.screenHeight + padding
        );
        return {
            minX: topLeft.x,
            minY: topLeft.y,
            maxX: bottomRight.x,
            maxY: bottomRight.y
        };
    }

    // ============================================================
    // Camera Shake
    // ============================================================

    /**
     * Trigger a camera shake effect.
     * @param {number} intensity - Max shake offset in pixels
     * @param {number} duration  - Duration in milliseconds
     */
    shake(intensity = 5, duration = 300) {
        this.shakeIntensity = intensity;
        this.shakeDuration = duration;
        this.shakeTimer = 0;
    }

    _updateShake(dt) {
        if (this.shakeTimer < this.shakeDuration) {
            this.shakeTimer += dt * 1000;
            const progress = this.shakeTimer / this.shakeDuration;
            // Exponential decay so the shake tapers off smoothly
            const decay = Math.pow(1 - progress, 2);

            this.shakeOffsetX = (Math.random() - 0.5) * this.shakeIntensity * decay * 2;
            this.shakeOffsetY = (Math.random() - 0.5) * this.shakeIntensity * decay * 2;
        } else {
            this.shakeOffsetX = 0;
            this.shakeOffsetY = 0;
        }
    }

    /**
     * Get the final render position including shake offset.
     * Use this when rendering to get the actual camera position.
     * @returns {object} { x, y, zoom }
     */
    getRenderPosition() {
        return {
            x: this.x + this.shakeOffsetX,
            y: this.y + this.shakeOffsetY,
            zoom: this.zoom
        };
    }

    // ============================================================
    // Special Modes
    // ============================================================

    enterCutscene(target) {
        this.cutsceneMode = true;
        this.cutsceneTarget = target;
        this.cutsceneLerp = 0.02;
    }

    _updateCutscene(dt) {
        if (this.cutsceneTarget) {
            const dx = this.cutsceneTarget.x - this.screenWidth / 2 / this.zoom - this.x;
            const dy = this.cutsceneTarget.y - this.screenHeight / 2 / this.zoom - this.y;
            this.x += dx * this.cutsceneLerp;
            this.y += dy * this.cutsceneLerp;
        }
    }

    exitCutscene() {
        this.cutsceneMode = false;
        this.cutsceneTarget = null;
    }

    enterBossFight() {
        this.bossFightMode = true;
        this.targetZoom = this.bossFightZoom;
        this.lerpSpeed = 10; // Smoother, wider follow
    }

    exitBossFight() {
        this.bossFightMode = false;
        this.setZoomLevel(this.currentZoomLevel);
        this.lerpSpeed = 8;
    }

    enterDeath() {
        this.deathMode = true;
        this.targetZoom = this.deathZoom;
    }

    _updateDeath(dt) {
        const zoomDiff = this.targetZoom - this.zoom;
        this.zoom += zoomDiff * 0.02;
    }

    exitDeath() {
        this.deathMode = false;
        this.setZoomLevel('medium');
    }

    // ============================================================
    // Reset
    // ============================================================

    /**
     * Snap the camera directly to the target with no interpolation.
     * Useful after teleportation or zone transitions.
     */
    reset() {
        if (this.target) {
            this.x = this.target.x + this.targetOffsetX - this.screenWidth / 2 / this.zoom;
            this.y = this.target.y + this.targetOffsetY - this.screenHeight / 2 / this.zoom;
            this.targetX = this.target.x + this.targetOffsetX;
            this.targetY = this.target.y + this.targetOffsetY;
        }
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;
        this.shakeTimer = this.shakeDuration; // Kill any active shake
    }

    /**
     * Update screen dimensions (call on window resize).
     * @param {number} width
     * @param {number} height
     */
    setScreenSize(width, height) {
        this.screenWidth = width;
        this.screenHeight = height;
    }
}

// Global camera instance — accessible as window.Camera throughout the engine.
// If a Camera already exists (e.g., from a previous script), preserve it.
if (!window.Camera || !(window.Camera instanceof Camera)) {
    window.Camera = new Camera();
}
