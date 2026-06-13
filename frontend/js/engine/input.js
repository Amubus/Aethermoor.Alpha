/**
 * Aethermoor - Input Manager (Phase 2)
 *
 * Handles all player input: keyboard, mouse, gamepad, and touch.
 * Provides an action-based abstraction layer so game logic never checks
 * raw key codes — it asks "is 'move_up' active?" and the manager resolves
 * the current keybindings, gamepad state, and touch input into that answer.
 *
 * Design decisions:
 * - Action resolution decouples game logic from specific keys. Players
 *   can rebind everything without touching game code.
 * - Debouncing prevents double-triggering on actions like "open inventory"
 *   where a key held for 2 seconds should fire once, not 120 times.
 * - Just-pressed / just-released flags are cleared at the start of each
 *   frame so they only fire for a single update tick.
 * - Gamepad uses the standard HTML5 Gamepad API with polling each frame
 *   (no event-based approach because gamepad button events are unreliable
 *   across browsers).
 * - Touch events are mapped to mouse equivalents so the rest of the engine
 *   doesn't need separate touch handling logic.
 */

class InputManager {
    constructor() {
        // --- Keyboard state ---
        // keys: currently held down (true/false)
        // keysJustPressed: true for exactly one frame after press
        // keysJustReleased: true for exactly one frame after release
        this.keys = {};
        this.keysJustPressed = {};
        this.keysJustReleased = {};

        // --- Modifier keys ---
        this.modifiers = {
            shift: false,
            ctrl: false,
            alt: false
        };

        // --- Mouse state ---
        this.mouse = {
            x: 0,               // Screen X
            y: 0,               // Screen Y
            worldX: 0,          // World X (converted via camera)
            worldY: 0,          // World Y (converted via camera)
            left: false,
            right: false,
            middle: false,
            leftJustPressed: false,
            rightJustPressed: false,
            middleJustPressed: false,
            wheelDelta: 0,
            clickCount: 0,      // For double-click detection
            lastClickTime: 0,
            dragging: false,
            dragStartX: 0,
            dragStartY: 0,
            dragItem: null
        };

        // --- Touch state ---
        this.touches = [];
        this.touchStartPos = null;
        this.touchJoystick = { active: false, originX: 0, originY: 0, dx: 0, dy: 0 };

        // --- Gamepad state ---
        this.gamepad = null;
        this.gamepadConnected = false;
        this.gamepadButtons = {};
        this.gamepadAxes = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };

        // --- Action debouncing ---
        // Prevents an action from firing more than once within its cooldown.
        // { actionName: timestampOfLastFire }
        this.actionCooldowns = {};
        this.actionDebounceTimes = {};

        // --- Key bindings ---
        // Maps action names to arrays of key strings.
        // Multiple keys can trigger the same action.
        this.bindings = this._getDefaultBindings();

        // --- Action callbacks ---
        // Registered callbacks fired when an action is triggered.
        this.actions = {};

        // --- State flags ---
        this.chatFocused = false;
        this.panelOpen = false;
        this.gamePaused = false;

        // --- Mouse canvas reference ---
        this._canvas = null;
    }

    // ============================================================
    // Default Keybindings
    // ============================================================

    _getDefaultBindings() {
        return {
            // Movement
            move_up:    ['w', 'arrowup'],
            move_down:  ['s', 'arrowdown'],
            move_left:  ['a', 'arrowleft'],
            move_right: ['d', 'arrowright'],

            // Skills (1-8)
            skill_1: ['1'],
            skill_2: ['2'],
            skill_3: ['3'],
            skill_4: ['4'],
            skill_5: ['5'],
            skill_6: ['6'],
            skill_7: ['7'],
            skill_8: ['8'],

            // Flasks (QWER)
            flask_1: ['q'],
            flask_2: ['w'],
            flask_3: ['e'],
            flask_4: ['r'],

            // Panels
            inventory:   ['i'],
            character:   ['c'],
            skills:      ['p'],
            quests:      ['j'],
            map:         ['m'],

            // Social
            interact:    ['e'],
            minions:     ['tab'],
            friends:     ['f'],
            guild:       ['g'],
            trade:       ['t'],

            // System
            chat:        ['enter'],
            settings:    ['escape'],

            // Utility
            center_camera: [' '],    // Space
            zoom_in:       ['='],
            zoom_out:      ['-'],

            // Special
            toggle_filter: ['alt+z'],
            guide:         ['f1'],
            debug:         ['`', '~'],

            // Mouse actions (bound internally, not via keys)
            attack:        ['mouse0'],
            interact_mouse:['mouse2'],  // Right click
        };
    }

    // ============================================================
    // Initialization
    // ============================================================

    /**
     * Set up all input event listeners.
     * Call once during engine boot.
     */
    init() {
        this._bindKeyboard();
        this._bindMouse();
        this._bindTouch();
        this._bindGamepad();
        this._loadBindings();
        this._setupDefaultDebounceTimes();
    }

    _setupDefaultDebounceTimes() {
        // Default cooldowns in milliseconds.
        // Panel toggles get a longer cooldown to prevent accidental double-toggles.
        const defaults = {
            inventory:   300,
            character:   300,
            skills:      300,
            quests:      300,
            map:         300,
            settings:    300,
            friends:     300,
            guild:       300,
            trade:       300,
            minions:     300,
            chat:        200,
            debug:       500,
            toggle_filter: 500,
            guide:       500,
            skill_1:     100,
            skill_2:     100,
            skill_3:     100,
            skill_4:     100,
            skill_5:     100,
            skill_6:     100,
            skill_7:     100,
            skill_8:     100,
            flask_1:     200,
            flask_2:     200,
            flask_3:     200,
            flask_4:     200,
        };
        this.actionDebounceTimes = { ...defaults };
    }

    // ============================================================
    // Keyboard
    // ============================================================

    _bindKeyboard() {
        window.addEventListener('keydown', (e) => this._handleKeyDown(e));
        window.addEventListener('keyup',   (e) => this._handleKeyUp(e));
    }

    _handleKeyDown(e) {
        // Don't process game input when chat is focused (except Escape to unfocus)
        if (this.chatFocused && e.key !== 'Escape') return;

        const key = e.key.toLowerCase();

        // Track modifiers
        if (key === 'shift')   this.modifiers.shift = true;
        if (key === 'control') this.modifiers.ctrl = true;
        if (key === 'alt')     this.modifiers.alt = true;

        // Build composite key for combos like Alt+Z
        let compositeKey = key;
        if (this.modifiers.alt && key !== 'alt')   compositeKey = 'alt+' + key;
        if (this.modifiers.ctrl && key !== 'control') compositeKey = 'ctrl+' + key;
        if (this.modifiers.shift && key !== 'shift') compositeKey = 'shift+' + key;

        // Track key state
        if (!this.keys[key]) {
            this.keysJustPressed[key] = true;
        }
        this.keys[key] = true;

        // Also track composite key
        if (compositeKey !== key && !this.keys[compositeKey]) {
            this.keysJustPressed[compositeKey] = true;
        }
        this.keys[compositeKey] = true;

        // Prevent default for game keys (arrow keys, space, tab, etc.)
        if (this._isGameKey(key)) {
            e.preventDefault();
        }

        // Resolve and dispatch actions
        this._resolveKeyActions(key, compositeKey);
    }

    _handleKeyUp(e) {
        const key = e.key.toLowerCase();

        if (key === 'shift')   this.modifiers.shift = false;
        if (key === 'control') this.modifiers.ctrl = false;
        if (key === 'alt')     this.modifiers.alt = false;

        this.keys[key] = false;
        this.keysJustReleased[key] = true;

        // Clear composite keys too
        if (this.modifiers.alt)   this.keys['alt+' + key] = false;
        if (this.modifiers.ctrl)  this.keys['ctrl+' + key] = false;
        if (this.modifiers.shift) this.keys['shift+' + key] = false;
    }

    /**
     * Check if a key should have its default browser behavior prevented.
     * Arrow keys, space, and tab scroll the page if not prevented.
     */
    _isGameKey(key) {
        return [
            'arrowup', 'arrowdown', 'arrowleft', 'arrowright',
            ' ', 'tab', 'f1', 'f2', 'f3', 'f4', 'f5',
            'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12'
        ].includes(key);
    }

    /**
     * Resolve a key press into game actions and dispatch them.
     * Checks both the raw key and any composite key (with modifiers).
     */
    _resolveKeyActions(key, compositeKey) {
        // Check composite keys first (they're more specific)
        this._dispatchActionsForKey(compositeKey);
        // Then check raw key
        if (compositeKey !== key) {
            this._dispatchActionsForKey(key);
        }
    }

    _dispatchActionsForKey(key) {
        for (const [action, boundKeys] of Object.entries(this.bindings)) {
            if (boundKeys.includes(key)) {
                this._triggerAction(action);
                // Don't break — a single key could theoretically trigger
                // multiple actions (though we avoid that in defaults).
            }
        }
    }

    // ============================================================
    // Mouse
    // ============================================================

    _bindMouse() {
        // Try to find the game canvas; fall back to window if not found
        this._canvas = document.getElementById('game-canvas');
        const target = this._canvas || window;

        target.addEventListener('mousemove',    (e) => this._handleMouseMove(e));
        target.addEventListener('mousedown',    (e) => this._handleMouseDown(e));
        target.addEventListener('mouseup',      (e) => this._handleMouseUp(e));
        target.addEventListener('contextmenu',  (e) => e.preventDefault());
        target.addEventListener('wheel',        (e) => this._handleWheel(e), { passive: false });
        target.addEventListener('dblclick',     (e) => this._handleDoubleClick(e));
    }

    _handleMouseMove(e) {
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;

        // Convert to world coordinates using camera
        this._updateMouseWorldPos();

        // Update drag position if dragging an item
        if (this.mouse.dragging) {
            this._triggerAction('drag_move');
        }
    }

    _handleMouseDown(e) {
        e.preventDefault();

        if (e.button === 0) {
            this.mouse.left = true;
            this.mouse.leftJustPressed = true;
            this._triggerAction('attack');
        } else if (e.button === 2) {
            this.mouse.right = true;
            this.mouse.rightJustPressed = true;
            this._triggerAction('interact_mouse');
        } else if (e.button === 1) {
            this.mouse.middle = true;
            this.mouse.middleJustPressed = true;
        }

        // Track drag start
        this.mouse.dragStartX = e.clientX;
        this.mouse.dragStartY = e.clientY;
    }

    _handleMouseUp(e) {
        if (e.button === 0) {
            this.mouse.left = false;
            if (this.mouse.dragging) {
                this._triggerAction('drag_end');
                this.mouse.dragging = false;
            }
        } else if (e.button === 2) {
            this.mouse.right = false;
        } else if (e.button === 1) {
            this.mouse.middle = false;
        }
    }

    _handleDoubleClick(e) {
        this._triggerAction('double_click');
    }

    _handleWheel(e) {
        e.preventDefault();
        this.mouse.wheelDelta = e.deltaY;

        if (e.deltaY < 0) {
            this._triggerAction('zoom_in');
        } else {
            this._triggerAction('zoom_out');
        }

        // Reset delta after a short delay so it's not read as continuous
        setTimeout(() => { this.mouse.wheelDelta = 0; }, 50);
    }

    /**
     * Update mouse world position using the current camera.
     * Called every mouse move and every frame to handle camera movement.
     */
    _updateMouseWorldPos() {
        const cam = window.Camera;
        if (cam) {
            const world = cam.screenToWorld(this.mouse.x, this.mouse.y);
            this.mouse.worldX = world.x;
            this.mouse.worldY = world.y;
        }
    }

    // ============================================================
    // Touch Support
    // ============================================================

    _bindTouch() {
        const canvas = document.getElementById('game-canvas');
        if (!canvas) return;

        canvas.addEventListener('touchstart',  (e) => this._handleTouchStart(e),  { passive: false });
        canvas.addEventListener('touchmove',   (e) => this._handleTouchMove(e),   { passive: false });
        canvas.addEventListener('touchend',    (e) => this._handleTouchEnd(e),    { passive: false });
        canvas.addEventListener('touchcancel', (e) => this._handleTouchEnd(e),    { passive: false });
    }

    _handleTouchStart(e) {
        e.preventDefault();
        const touch = e.touches[0];
        if (!touch) return;

        this.touchStartPos = { x: touch.clientX, y: touch.clientY };
        this.mouse.x = touch.clientX;
        this.mouse.y = touch.clientY;

        // Activate virtual joystick
        this.touchJoystick.active = true;
        this.touchJoystick.originX = touch.clientX;
        this.touchJoystick.originY = touch.clientY;
        this.touchJoystick.dx = 0;
        this.touchJoystick.dy = 0;

        // Map touch to mouse left press
        this.mouse.left = true;
        this.mouse.leftJustPressed = true;
        this._triggerAction('attack');
    }

    _handleTouchMove(e) {
        e.preventDefault();
        const touch = e.touches[0];
        if (!touch) return;

        this.mouse.x = touch.clientX;
        this.mouse.y = touch.clientY;
        this._updateMouseWorldPos();

        if (this.touchJoystick.active) {
            const maxDist = 50;
            let dx = touch.clientX - this.touchJoystick.originX;
            let dy = touch.clientY - this.touchJoystick.originY;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist > maxDist) {
                dx = (dx / dist) * maxDist;
                dy = (dy / dist) * maxDist;
            }

            this.touchJoystick.dx = dx / maxDist; // Normalized -1 to 1
            this.touchJoystick.dy = dy / maxDist;
        }
    }

    _handleTouchEnd(e) {
        e.preventDefault();
        this.touchJoystick.active = false;
        this.touchJoystick.dx = 0;
        this.touchJoystick.dy = 0;
        this.touchStartPos = null;
        this.mouse.left = false;

        // Tap = click to move / interact
        this._triggerAction('click_to_move');
    }

    // ============================================================
    // Gamepad Support
    // ============================================================

    _bindGamepad() {
        window.addEventListener('gamepadconnected', (e) => {
            this.gamepadConnected = true;
            this.gamepad = e.gamepad;
            console.log('Gamepad connected:', e.gamepad.id);
        });

        window.addEventListener('gamepaddisconnected', () => {
            this.gamepadConnected = false;
            this.gamepad = null;
            this.gamepadButtons = {};
            this.gamepadAxes = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
        });
    }

    /**
     * Poll gamepad state. Call this every frame from update().
     * The Gamepad API requires polling — events are unreliable.
     */
    _pollGamepad() {
        if (!this.gamepadConnected) return;

        const gamepads = navigator.getGamepads();
        if (!gamepads) return;

        for (const gp of gamepads) {
            if (!gp) continue;
            this.gamepad = gp;

            // --- Axes (with deadzone) ---
            const deadzone = 0.2;
            this.gamepadAxes.leftX  = Math.abs(gp.axes[0]) > deadzone ? gp.axes[0] : 0;
            this.gamepadAxes.leftY  = Math.abs(gp.axes[1]) > deadzone ? gp.axes[1] : 0;
            this.gamepadAxes.rightX = Math.abs(gp.axes[2]) > deadzone ? gp.axes[2] : 0;
            this.gamepadAxes.rightY = Math.abs(gp.axes[3]) > deadzone ? gp.axes[3] : 0;

            // --- Buttons ---
            // Standard gamepad layout (Xbox-style):
            // 0=A, 1=B, 2=X, 3=Y, 4=LB, 5=RB, 6=LT, 7=RT
            // 8=Back/Select, 9=Start, 10=L Stick, 11=R Stick
            // 12=DPad Up, 13=DPad Down, 14=DPad Left, 15=DPad Right
            const buttonMap = {
                0:  'skill_1',       // A
                1:  'skill_2',       // B
                2:  'skill_3',       // X
                3:  'skill_4',       // Y
                4:  'flask_1',       // LB
                5:  'flask_2',       // RB
                8:  'settings',      // Back/Select
                9:  'map',           // Start
                10: 'center_camera', // L Stick click
                12: 'move_up',       // DPad Up
                13: 'move_down',     // DPad Down
                14: 'move_left',     // DPad Left
                15: 'move_right',    // DPad Right
            };

            for (const [btnIdx, action] of Object.entries(buttonMap)) {
                const pressed = gp.buttons[btnIdx]?.pressed || false;
                const prevPressed = this.gamepadButtons[btnIdx] || false;

                if (pressed && !prevPressed) {
                    // Just pressed this frame
                    this._triggerAction(action);
                }

                this.gamepadButtons[btnIdx] = pressed;
            }
        }
    }

    /**
     * Get the current gamepad state for external use.
     * @returns {object|null} Gamepad state or null if not connected
     */
    getGamepadState() {
        if (!this.gamepadConnected || !this.gamepad) return null;

        return {
            connected: true,
            axes: { ...this.gamepadAxes },
            buttons: { ...this.gamepadButtons },
            id: this.gamepad.id
        };
    }

    // ============================================================
    // Action System
    // ============================================================

    /**
     * Trigger an action by name, respecting debounce cooldowns.
     * @param {string} actionName - The action to trigger
     */
    _triggerAction(actionName) {
        // Check debounce cooldown
        const cooldown = this.actionDebounceTimes[actionName] || 0;
        const now = performance.now();
        const lastFire = this.actionCooldowns[actionName] || 0;

        if (now - lastFire < cooldown) {
            return; // Still on cooldown
        }

        this.actionCooldowns[actionName] = now;

        // Fire registered callback
        if (this.actions[actionName]) {
            this.actions[actionName]();
        }
    }

    /**
     * Register a callback for an action.
     * @param {string} actionName
     * @param {Function} callback
     */
    onAction(actionName, callback) {
        this.actions[actionName] = callback;
    }

    /**
     * Check if an action is currently active (key held down or gamepad button pressed).
     * @param {string} actionName
     * @returns {boolean}
     */
    isActionActive(actionName) {
        // Check keyboard bindings
        const boundKeys = this.bindings[actionName];
        if (boundKeys) {
            for (const key of boundKeys) {
                if (this.keys[key]) return true;
            }
        }

        // Check gamepad
        if (this.gamepadConnected) {
            const gpState = this.getGamepadState();
            if (gpState) {
                // Check if any gamepad button maps to this action
                const buttonMap = {
                    0: 'skill_1', 1: 'skill_2', 2: 'skill_3', 3: 'skill_4',
                    4: 'flask_1', 5: 'flask_2', 8: 'settings', 9: 'map',
                    10: 'center_camera', 12: 'move_up', 13: 'move_down',
                    14: 'move_left', 15: 'move_right',
                };
                for (const [btn, act] of Object.entries(buttonMap)) {
                    if (act === actionName && gpState.buttons[btn]) return true;
                }

                // Check axes for movement
                if (actionName === 'move_up'    && gpState.axes.leftY < -0.2) return true;
                if (actionName === 'move_down'  && gpState.axes.leftY >  0.2) return true;
                if (actionName === 'move_left'  && gpState.axes.leftX < -0.2) return true;
                if (actionName === 'move_right' && gpState.axes.leftX >  0.2) return true;
            }
        }

        // Check touch joystick for movement
        if (this.touchJoystick.active) {
            if (actionName === 'move_up'    && this.touchJoystick.dy < -0.2) return true;
            if (actionName === 'move_down'  && this.touchJoystick.dy >  0.2) return true;
            if (actionName === 'move_left'  && this.touchJoystick.dx < -0.2) return true;
            if (actionName === 'move_right' && this.touchJoystick.dx >  0.2) return true;
        }

        return false;
    }

    /**
     * Check if an action was just pressed this frame.
     * @param {string} actionName
     * @returns {boolean}
     */
    wasActionJustPressed(actionName) {
        const boundKeys = this.bindings[actionName];
        if (boundKeys) {
            for (const key of boundKeys) {
                if (this.keysJustPressed[key]) return true;
            }
        }
        return false;
    }

    // ============================================================
    // Keybinding Management
    // ============================================================

    /**
     * Get the current key bindings for an action.
     * @param {string} action
     * @returns {string[]} Array of key strings
     */
    getActionBinding(action) {
        return this.bindings[action] || [];
    }

    /**
     * Set a new key binding for an action.
     * @param {string} action - Action name
     * @param {string} key    - Key string (e.g., 'k', 'arrowup', 'f1')
     */
    setBinding(action, key) {
        key = key.toLowerCase();

        // Check for conflicts
        const conflict = this._findKeyConflict(key, action);
        if (conflict) {
            // Remove the key from the conflicting action
            this.bindings[conflict] = this.bindings[conflict].filter(k => k !== key);
        }

        if (!this.bindings[action]) {
            this.bindings[action] = [];
        }

        // Don't add duplicates
        if (!this.bindings[action].includes(key)) {
            this.bindings[action].push(key);
        }

        this._saveBindings();
    }

    /**
     * Find which action (if any) currently uses a given key.
     * @param {string} key
     * @param {string} excludeAction - Action to ignore (for rebinding)
     * @returns {string|null} Conflicting action name or null
     */
    _findKeyConflict(key, excludeAction) {
        for (const [action, keys] of Object.entries(this.bindings)) {
            if (action === excludeAction) continue;
            if (keys.includes(key)) return action;
        }
        return null;
    }

    /**
     * Reset all bindings to defaults.
     */
    resetBindings() {
        this.bindings = this._getDefaultBindings();
        this._saveBindings();
    }

    /**
     * Load saved bindings from localStorage.
     */
    _loadBindings() {
        try {
            const saved = localStorage.getItem('aethermoor_keybindings');
            if (saved) {
                const parsed = JSON.parse(saved);
                // Merge with defaults so new actions get their defaults
                this.bindings = { ...this._getDefaultBindings(), ...parsed };
            }
        } catch (e) {
            // Corrupted save — use defaults
            console.warn('Failed to load keybindings, using defaults');
        }
    }

    /**
     * Save current bindings to localStorage.
     */
    _saveBindings() {
        try {
            localStorage.setItem('aethermoor_keybindings', JSON.stringify(this.bindings));
        } catch (e) {
            console.warn('Failed to save keybindings');
        }
    }

    // ============================================================
    // Movement Helpers
    // ============================================================

    /**
     * Check if any movement input is currently active.
     * @returns {boolean}
     */
    isMoving() {
        return (
            this.isActionActive('move_up') ||
            this.isActionActive('move_down') ||
            this.isActionActive('move_left') ||
            this.isActionActive('move_right')
        );
    }

    /**
     * Get the current movement direction as a normalized vector.
     * Combines keyboard, gamepad, and touch input.
     * @returns {object} { dx, dy } normalized to length 1 (or 0 if no input)
     */
    getMovementDirection() {
        let dx = 0;
        let dy = 0;

        // Keyboard
        if (this.isActionActive('move_right')) dx += 1;
        if (this.isActionActive('move_left'))  dx -= 1;
        if (this.isActionActive('move_down'))  dy += 1;
        if (this.isActionActive('move_up'))    dy -= 1;

        // Gamepad left stick
        if (this.gamepadConnected) {
            dx += this.gamepadAxes.leftX;
            dy += this.gamepadAxes.leftY;
        }

        // Touch joystick
        if (this.touchJoystick.active) {
            dx += this.touchJoystick.dx;
            dy += this.touchJoystick.dy;
        }

        // Normalize
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len > 0) {
            dx /= len;
            dy /= len;
        }

        return { dx, dy };
    }

    // ============================================================
    // Mouse World Position
    // ============================================================

    /**
     * Get the current mouse position in world coordinates.
     * @returns {object} { x, y }
     */
    getMouseWorldPos() {
        return { x: this.mouse.worldX, y: this.mouse.worldY };
    }

    // ============================================================
    // Frame Update
    // ============================================================

    /**
     * Call at the start of each game frame.
     * Clears just-pressed/released flags and polls gamepad.
     * @param {number} dt - Delta time in seconds (unused but kept for API consistency)
     */
    update(dt) {
        // Clear just-pressed / just-released flags
        // These are only true for a single frame
        this.keysJustPressed = {};
        this.keysJustReleased = {};
        this.mouse.leftJustPressed = false;
        this.mouse.rightJustPressed = false;
        this.mouse.middleJustPressed = false;

        // Update mouse world position (camera may have moved)
        this._updateMouseWorldPos();

        // Poll gamepad
        this._pollGamepad();
    }

    // ============================================================
    // State Management
    // ============================================================

    /**
     * Set chat focus state. When focused, game input is disabled
     * (except Escape to unfocus).
     * @param {boolean} focused
     */
    setChatFocus(focused) {
        this.chatFocused = focused;
    }

    /**
     * Set panel open state. Can be used to disable certain inputs
     * when a panel is open.
     * @param {boolean} open
     */
    setPanelOpen(open) {
        this.panelOpen = open;
    }

    /**
     * Set game paused state.
     * @param {boolean} paused
     */
    setGamePaused(paused) {
        this.gamePaused = paused;
    }
}

// Global input manager instance
if (!window.InputManager || !(window.InputManager instanceof InputManager)) {
    window.InputManager = new InputManager();
}
