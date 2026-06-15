/**
 * Aethermoor - Main Game Engine (Phase 2)
 *
 * Core game loop with fixed timestep updates and variable rendering.
 * Initializes all systems in the correct dependency order, manages
 * game state transitions, handles zone loading, and coordinates
 * rendering across all layers.
 *
 * Design decisions:
 * - Fixed timestep (60 Hz) for updates ensures deterministic physics
 *   and game logic regardless of frame rate. The accumulator pattern
 *   catches up with multiple update ticks if rendering falls behind,
 *   but caps at maxFrameTime to prevent the spiral of death.
 * - Variable rendering with interpolation factor allows smooth visual
 *   movement between update ticks. The interp value (0-1) represents
 *   how far we are between the last and next fixed update.
 * - Systems are initialized in dependency order: error handler and
 *   encryption first (needed by API), then API, then rendering, then
 *   game logic systems. This prevents null reference errors during boot.
 * - State transitions (loading -> auth -> character_select -> playing)
 *   are managed through handleStateChange which shows/hides the
 *   appropriate UI panels and initializes/cleans up systems.
 * - Zone loading clears all transient state (particles, loot, entities)
 *   and reinitializes the physics grid so the new zone has correct
 *   collision data.
 */

class GameEngine {
    constructor() {
        this.isRunning = false;
        this.lastTime = 0;
        this.accumulator = 0;
        this.fixedTimeStep = 1000 / 60; // 60 FPS fixed update
        this.maxFrameTime = 250; // Cap delta to prevent spiral of death

        // Systems (initialized in order)
        this.assetLoader = null;
        this.renderer = null;
        this.camera = null;
        this.physics = null;
        this.input = null;
        this.particles = null;
        this.player = null;
        this.monsters = null;
        this.combatUI = null;
        this.minionAI = null;
        this.lootSystem = null;

        // Canvas
        this.canvas = null;
        this.ctx = null;

        // State
        this.currentState = 'loading';
        this.loadingProgress = 0;
        this.previousState = null;

        // FPS tracking
        this.fpsFrames = 0;
        this.fpsTime = 0;
        this.currentFPS = 0;

        // World data
        this.worldState = null;
        this.currentZone = null;

        // Session check
        this._sessionChecked = false;
    }

    // ============================================================
    // Initialization
    // ============================================================

    async init() {
        try {
            // 1. Initialize error handler and encryption
            this._updateLoading('Initializing security...', 5);
            if (window.ErrorHandler) {
                window.ErrorHandler.setNotifyCallback?.((msg, type) => {
                    window.NotificationSystem?.show?.(msg, type);
                });
            }

            this._updateLoading('Setting up encryption...', 10);
            if (window.EncryptionManager) {
                await window.EncryptionManager.init();
            }

            // 2. Initialize API layer
            this._updateLoading('Connecting to servers...', 20);
            if (window.GameAPI) {
                window.GameAPI.init(window.EncryptionManager, window.ErrorHandler);
            }

            // 3. Load assets with progress tracking
            this._updateLoading('Loading assets...', 30);
            await this._loadAssets();

            // 4. Set up canvas and renderer
            this._updateLoading('Initializing renderer...', 50);
            this._setupRenderer();

            // 5. Initialize all game systems
            this._updateLoading('Initializing game systems...', 60);
            this._initializeSystems();

            // 6. Check for existing session
            this._updateLoading('Checking session...', 80);
            await this._checkSession();

            this._updateLoading('Ready!', 100);

            // Hide loading screen
            setTimeout(() => {
                const loadingScreen = document.getElementById('loading-screen');
                if (loadingScreen) {
                    loadingScreen.classList.add('fade-out');
                    setTimeout(() => {
                        loadingScreen.classList.add('hidden');
                    }, 500);
                }
            }, 300);

        } catch (error) {
            console.error('Game initialization failed:', error);
            window.ErrorHandler?.capture(error, { severity: 'critical', context: 'init' });
            this._updateLoading('Initialization failed. Please refresh.', 0);
        }
    }

    async _loadAssets() {
        // Use AssetLoader if available
        if (window.AssetLoader) {
            this.assetLoader = window.AssetLoader;

            // Set up progress callback
            window.AssetLoader.onProgress = (loaded, total) => {
                this.loadingProgress = 30 + (loaded / total) * 20;
                this._updateLoading(
                    'Loading assets... (' + loaded + '/' + total + ')',
                    this.loadingProgress
                );
            };

            try {
                await window.AssetLoader.loadDefaults();
            } catch (e) {
                console.warn('Some assets failed to load, using placeholders:', e);
            }
        }
    }

    _setupRenderer() {
        this.canvas = document.getElementById('game-canvas');
        if (!this.canvas) {
            console.warn('Game canvas not found, creating one');
            this.canvas = document.createElement('canvas');
            this.canvas.id = 'game-canvas';
            this.canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;';
            document.body.appendChild(this.canvas);
        }

        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.ctx = this.canvas.getContext('2d');

        // Initialize or configure renderer
        if (window.GameRenderer) {
            this.renderer = window.GameRenderer;
            if (!this.renderer.initialized) {
                this.renderer.init(this.canvas, window.Camera, window.AssetLoader);
            }
        }

        // Handle resize
        window.addEventListener('resize', () => {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
            if (this.renderer) {
                this.renderer.resize(window.innerWidth, window.innerHeight);
            }
            if (window.Camera) {
                window.Camera.setScreenSize(window.innerWidth, window.innerHeight);
            }
        });
    }

    _initializeSystems() {
        // Resolve naming mismatches: main.js references legacy names that differ from each
        // module's actual window export. Aliases are set here so all downstream code works.
        window.GameInventory    = window.InventoryUI;
        window.GameSkills       = window.SkillTreeUI;
        window.GamePlayer       = window.PlayerController;
        window.MinimapRenderer  = window.MinimapUI;
        window.NPCInteraction   = window.NPCUI;
        window.NotificationSystem = window.NotificationManager;

        // Cache system references
        this.camera = window.Camera;
        this.physics = window.PhysicsEngine;
        this.input = window.InputManager;
        this.particles = window.ParticleSystem;
        this.player = window.PlayerController;
        this.monsters = window.MonsterManager;
        this.combatUI = window.CombatUI;
        this.minionAI = window.MinionAI;
        this.lootSystem = window.LootSystem;

        // Initialize camera
        if (this.camera) {
            this.camera.screenWidth = window.innerWidth;
            this.camera.screenHeight = window.innerHeight;
        }

        // Initialize input
        if (this.input) {
            this.input.init();
            this._bindInputActions();
        }

        // Register API message handlers
        this._registerMessageHandlers();

        // Initialize UI systems
        if (window.PanelManager) window.PanelManager.init();
        if (window.ChatUI) window.ChatUI.init();
        if (window.CombatUI) window.CombatUI.init();
        if (window.MinimapRenderer) window.MinimapRenderer.init();
        if (window.DebugConsole) window.DebugConsole.init();
        if (window.LootFilter) window.LootFilter.init();
        if (window.AutoPickup) window.AutoPickup.init();
        if (window.StoryPlayer) window.StoryPlayer.init();
        if (window.NPCInteraction) window.NPCInteraction.init();
        if (window.TargetingSystem) window.TargetingSystem.init();
        if (window.DPSMeter) window.DPSMeter.init();
        if (window.SkillLayoutEditor) window.SkillLayoutEditor.init();

        // Skill layout editor button
        document.getElementById('skill-layout-btn')?.addEventListener('click', () => {
            if (window.SkillLayoutEditor) window.SkillLayoutEditor.toggle();
        });

        // Shift+Click on skill bar opens layout editor
        document.getElementById('skill-bar')?.addEventListener('click', (e) => {
            if (e.shiftKey && window.SkillLayoutEditor) {
                e.preventDefault();
                window.SkillLayoutEditor.toggle();
            }
        });

        // Death screen button events
        document.getElementById('respawn-btn')?.addEventListener('click', () => {
            this.respawnAtCheckpoint();
        });

        document.getElementById('waypoint-btn')?.addEventListener('click', () => {
            this.showWaypointSelection();
        });

        document.getElementById('waypoint-modal-close')?.addEventListener('click', () => {
            document.getElementById('waypoint-modal')?.classList.add('hidden');
        });
    }

    _bindInputActions() {
        const input = this.input;
        if (!input) return;

        // Movement is handled by PlayerController reading InputManager directly

        // Skills (1-8)
        for (let i = 1; i <= 8; i++) {
            input.onAction('skill_' + i, () => {
                if (this.currentState === 'playing' && this.player) {
                    this.player.handleSkill(i - 1);
                }
            });
        }

        // Flasks (Q, W, E, R mapped to flask_1 through flask_4)
        const flaskKeys = ['flask_1', 'flask_2', 'flask_3', 'flask_4'];
        for (let i = 0; i < flaskKeys.length; i++) {
            input.onAction(flaskKeys[i], () => {
                if (this.currentState === 'playing' && this.player) {
                    this.player.handleFlask(i);
                }
            });
        }

        // Attack (left click)
        input.onAction('attack', () => {
            if (this.currentState === 'playing' && this.player) {
                this.player.handleAttack();
            }
        });

        // Dash (space or dedicated key)
        input.onAction('center_camera', () => {
            if (this.currentState === 'playing' && this.player) {
                this.player.handleDash();
            }
        });

        // Panel toggles
        input.onAction('inventory', () => window.PanelManager?.toggle('inventory'));
        input.onAction('character', () => window.PanelManager?.toggle('character'));
        input.onAction('skills', () => window.PanelManager?.toggle('skill-tree'));
        input.onAction('quests', () => window.PanelManager?.toggle('quests'));
        input.onAction('map', () => window.PanelManager?.toggle('map'));
        input.onAction('chat', () => {
            window.PanelManager?.toggle('chat');
            if (window.PanelManager?.isVisible('chat')) {
                document.getElementById('chat-input')?.focus();
            }
        });
        input.onAction('guild', () => window.PanelManager?.toggle('guild'));
        input.onAction('friends', () => window.PanelManager?.toggle('friends'));
        input.onAction('settings', () => window.PanelManager?.toggle('settings'));
        input.onAction('pet', () => window.PanelManager?.toggle('pet'));
        input.onAction('mail', () => window.PanelManager?.toggle('mail'));
        input.onAction('codex', () => window.PanelManager?.toggle('codex'));
        input.onAction('proficiency', () => window.PanelManager?.toggle('proficiency'));
        input.onAction('reputation', () => window.PanelManager?.toggle('reputation'));
        input.onAction('challenges', () => window.PanelManager?.toggle('challenges'));
        input.onAction('minions', () => window.PanelManager?.toggle('minions'));
        input.onAction('waypoint', () => this.showWaypointMenu());

        // Zoom
        input.onAction('zoom_in', () => this.camera?.zoomIn());
        input.onAction('zoom_out', () => this.camera?.zoomOut());

        // Right click — interact or move
        input.onAction('interact_mouse', () => this._handleRightClick());

        // Debug
        input.onAction('debug', () => {
            if (window.DebugConsole) window.DebugConsole.toggle();
        });
    }

    _handleRightClick() {
        if (this.currentState !== 'playing') return;

        const mouse = this.input?.mouse;
        if (!mouse) return;

        // Check for monster click
        if (this.monsters) {
            const nearby = this.monsters.getMonstersInRadius(mouse.worldX, mouse.worldY, 32);
            if (nearby.length > 0) {
                const target = nearby[0];
                if (window.GameState) {
                    window.GameState.ui.selectedTarget = target.id;
                }
                if (this.combatUI) {
                    this.combatUI.showTargetIndicator(target);
                }
                // Attack the target
                if (this.player) {
                    this.player.handleAttack();
                }
                return;
            }
        }

        // Check for loot click
        if (this.lootSystem) {
            const nearestItem = this.lootSystem.getNearestItem(mouse.worldX, mouse.worldY, 40);
            if (nearestItem) {
                this.lootSystem.tryAutoPickup(nearestItem);
                return;
            }
        }

        // Otherwise move toward click position
        if (window.GamePlayer) {
            window.GamePlayer.moveTo(mouse.worldX, mouse.worldY);
        }
    }

    // ============================================================
    // Message Handlers
    // ============================================================

    _registerMessageHandlers() {
        const api = window.GameAPI;
        if (!api) return;

        api.on('entity_update', (data) => {
            if (data.type === 'monster' && this.monsters) {
                this.monsters.updateMonster(data.id, data);
            }
        });

        api.on('damage', (data) => {
            // Show damage number
            if (this.combatUI) {
                this.combatUI.showDamageNumber(
                    data.x, data.y,
                    data.amount, data.type,
                    data.isCrit, data.isBlocked, data.isDodged
                );
            }

            // Particle effect
            if (window.ParticleSystem && data.element) {
                window.ParticleSystem.emitSpellEffect(data.x, data.y, data.element);
            }

            // DPS Meter tracking
            if (window.DPSMeter) {
                window.DPSMeter.recordDamage({
                    amount: data.amount,
                    type: data.type || 'physical',
                    isCrit: data.isCrit || false,
                    isBlocked: data.isBlocked || false,
                    isDodged: data.isDodged || false,
                    targetId: data.targetId,
                    source: data.source || 'unknown'
                });
            }

            // Camera shake on player damage
            if (data.targetId === window.GameState?.player.id) {
                this.camera?.shake(3, 200);
                if (this.player) {
                    this.player.takeDamage(data.amount, data.type, data.source);
                }
            }

            // Update monster HP
            if (data.targetId && this.monsters) {
                this.monsters.updateMonsterHP(data.targetId, data.remainingHP);
            }
        });

        api.on('loot_drop', (data) => {
            if (this.lootSystem) {
                this.lootSystem.addLootDrop(data);
            }
        });

        api.on('chat', (data) => {
            window.ChatUI?.addMessage(data.channel, data.sender, data.text);
        });

        api.on('player_stats', (data) => {
            if (window.GameState) {
                window.GameState.updatePlayerStats(data);
            }
        });

        api.on('inventory_update', (data) => {
            window.GameInventory?.setItems?.(data.items);
            window.GameInventory?.setGold?.(data.gold);
        });

        api.on('skill_cooldown', (data) => {
            if (this.combatUI && this.player) {
                this.player.skillCooldowns[data.skill] = data.duration;
                this.player.skillCooldownMax[data.skill] = data.maxDuration;
                this.combatUI.showSkillCooldown(data.skill, data.duration, data.maxDuration);
            }
        });

        api.on('zone_change', (data) => {
            const zoneEl = document.getElementById('zone-name');
            if (zoneEl) zoneEl.textContent = data.name;
            if (window.AudioManager) {
                window.AudioManager.playMusic?.(data.id);
                window.AudioManager.playAmbient?.(data.id, data.ambient);
            }
            if (window.ParticleSystem) {
                window.ParticleSystem.setWeather?.(data.weather || 'none');
            }
        });

        api.on('quest_update', (data) => {
            window.QuestJournal?.loadData?.(data);
        });

        api.on('death', (data) => {
            if (window.GameState) {
                window.GameState.playerDeath();
            }
            this.camera?.enterDeath();
            const deathScreen = document.getElementById('death-screen');
            if (deathScreen) {
                deathScreen.classList.remove('hidden');
                const causeEl = document.getElementById('death-cause');
                if (causeEl) causeEl.textContent = data.cause || 'You have been slain.';
            }
            this.handleStateChange('dead');
        });

        api.on('respawn', (data) => {
            this.handleRespawn(data);
        });

        api.on('xp_gain', (data) => {
            if (window.GameState) {
                window.GameState.gainXP(data.amount);
            }
            const xpText = document.getElementById('xp-text');
            if (xpText) {
                xpText.textContent = `+${data.amount} XP`;
                setTimeout(() => {
                    if (xpText) xpText.textContent = '';
                }, 2000);
            }
        });

        api.on('level_up', (data) => {
            if (window.showNotification) {
                window.showNotification('Level Up! You are now level ' + data.level, 'success');
            }
            if (window.ParticleSystem && window.GameState) {
                window.ParticleSystem.emitLevelUpEffect(
                    window.GameState.player.x,
                    window.GameState.player.y
                );
            }
        });

        api.on('npc_dialogue', (data) => {
            window.NPCInteraction?.startDialogue?.(data.npc, data.lines, data.options);
        });

        api.on('cutscene', (data) => {
            window.StoryPlayer?.play?.(data);
        });

        api.on('error', (data) => {
            window.ErrorHandler?.capture?.(new Error(data.message), { severity: data.severity });
        });

        api.on('monster_death', (data) => {
            if (this.monsters) {
                this.monsters.markDead(data.monsterId);
            }
        });

        api.on('minion_update', (data) => {
            if (window.GameState) {
                window.GameState.updateMinion(data.id, data);
            }
        });

        api.on('buff_add', (data) => {
            if (window.GameState) {
                window.GameState.addPlayerBuff(data);
            }
            if (this.combatUI && window.GameState) {
                this.combatUI.showBuffIcon(window.GameState.player.x, window.GameState.player.y, data);
            }
        });

        api.on('debuff_add', (data) => {
            if (window.GameState) {
                window.GameState.addPlayerDebuff(data);
            }
            if (this.combatUI && window.GameState) {
                this.combatUI.showDebuffIcon(window.GameState.player.x, window.GameState.player.y, data);
            }
        });

        api.on('world_state', (data) => {
            this.worldState = data;
            this.startGame(data);
        });
    }

    // ============================================================
    // Session Check
    // ============================================================

    async _checkSession() {
        if (window.GameAPI?.isSessionValid()) {
            this._sessionChecked = true;
            // Try to resume the session from saved character ID (HTTP polling mode)
            let charId = window.GameAPI.characterId;
            if (!charId) {
                try {
                    const session = JSON.parse(localStorage.getItem('aethermoor_session') || '{}');
                    charId = session.characterId || 0;
                } catch (_) {}
            }
            if (charId) {
                try {
                    window.GameAPI.characterId = charId;
                    const result = await window.GameAPI.joinGame(charId);
                    window.GameAPI.isConnected = true;
                    window.GameAPI.gameSocketReady = true;
                    window.GameAPI.startTimers();
                    // Show game and fire world_state
                    document.getElementById('game-container')?.classList.remove('hidden');
                    document.getElementById('auth-container')?.classList.add('hidden');
                    window.GameAPI.handleGameMessage({ type: 'world_state', data: result });
                } catch (e) {
                    this.handleStateChange('auth');
                }
            } else {
                // Logged in but no character selected — go to character select
                this.handleStateChange('character_select');
            }
        } else {
            this.handleStateChange('auth');
        }
    }

    // ============================================================
    // Game Loop
    // ============================================================

    gameLoop(timestamp) {
        if (!this.isRunning) return;

        // Calculate delta time
        let dt = timestamp - this.lastTime;
        this.lastTime = timestamp;

        // Cap delta to prevent spiral of death (tab switching, etc.)
        if (dt > this.maxFrameTime) dt = this.maxFrameTime;
        if (dt < 0) dt = 0; // Guard against clock adjustments

        // Fixed timestep update
        this.accumulator += dt;
        let updateCount = 0;
        const maxUpdates = 5; // Prevent runaway updates

        while (this.accumulator >= this.fixedTimeStep && updateCount < maxUpdates) {
            this.update(this.fixedTimeStep / 1000);
            this.accumulator -= this.fixedTimeStep;
            updateCount++;
        }

        // If we hit the update cap, reset accumulator to prevent spiral
        if (updateCount >= maxUpdates) {
            this.accumulator = 0;
        }

        // Render with interpolation factor
        const interp = this.accumulator / this.fixedTimeStep;
        this.render(interp);

        // FPS tracking
        this.updateFPS(timestamp);

        // Continue loop
        requestAnimationFrame((t) => this.gameLoop(t));
    }

    // ============================================================
    // Update — fixed timestep (60 Hz)
    // ============================================================

    update(dt) {
        // Only update during playing state
        if (this.currentState !== 'playing') return;

        // Update order matters — dependencies must be updated first

        // 1. Input processing (clear just-pressed flags, poll gamepad)
        if (this.input) {
            this.input.update(dt);
        }

        // 2. Player update (movement, combat, cooldowns, animation)
        if (this.player) {
            this.player.update(dt);
        }

        // 3. Monster AI update (aggro, pathfinding, attacks)
        if (this.monsters) {
            this.monsters.update(dt);
        }

        // 4. Minion AI update (behavior, targeting, formation)
        if (this.minionAI && window.GameState) {
            const minions = window.GameState.minions;
            const player = window.GameState.player;
            const monsters = this.monsters ? this.monsters.getActiveMonsters() : [];
            this.minionAI.update(dt, minions, player, monsters);
        }

        // 5. Physics update (entity collision boxes)
        if (this.physics && this.monsters) {
            this.physics.updateEntityBoxes(this.monsters.getActiveMonsters());
        }

        // 6. Loot system update (timers, auto-pickup, beams)
        if (this.lootSystem && window.GameState) {
            this.lootSystem.update(dt, window.GameState.player.x, window.GameState.player.y);
        }

        // 7. Particle system update
        if (this.particles) {
            this.particles.update(dt * 1000); // Particles expect ms
        }

        // 8. Combat UI update (damage numbers, cooldowns, indicators)
        if (this.combatUI) {
            this.combatUI.update(dt);
        }

        // 9. Camera update (follow target, shake, edge pan)
        if (this.camera) {
            this.camera.update(dt);
            // Edge panning
            if (this.input) {
                this.camera.handleEdgePanning(
                    this.input.mouse.x,
                    this.input.mouse.y,
                    this.camera.screenWidth,
                    this.camera.screenHeight
                );
            }
        }

        // 10. GameState event processing
        if (window.GameState) {
            window.GameState.processEvents();
            // Update play time
            window.GameState.game.playTime += dt;
        }

        // 11. Auto-pickup (legacy system)
        if (window.AutoPickup) {
            window.AutoPickup.update();
        }

        // 12. Other UI systems
        if (window.GatheringUI) window.GatheringUI.update(dt);
        if (window.FishingUI) window.FishingUI.update(dt);
    }

    // ============================================================
    // Render — variable timestep with interpolation
    // ============================================================

    render(interp) {
        if (!this.renderer) return;

        // Clear canvas
        if (this.ctx) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // Build game state snapshot for renderer
        const gameState = this._buildRenderState();

        // Render through the layered renderer
        this.renderer.render(gameState, 1 / 60);

        // Additional overlay rendering on the effects layer
        const effectsCtx = this.renderer.layers?.effects?.ctx;
        if (effectsCtx && this.camera) {
            // Combat UI overlays (damage numbers, telegraphs, target indicator)
            if (this.combatUI) {
                this.combatUI.render(effectsCtx, this.camera);
            }

            // Loot system overlays (beams, labels)
            if (this.lootSystem) {
                this.lootSystem.render(effectsCtx, this.camera);
            }
        }

        // Render minimap
        if (window.MinimapRenderer) {
            window.MinimapRenderer.render(null, gameState);
        }

        // Debug overlay
        if (window.DebugConsole?.visible) {
            this._renderDebugOverlay();
        }
    }

    _buildRenderState() {
        const state = window.GameState;
        if (!state) return { tiles: [], objects: [], entities: [] };

        const entities = [];

        // Add player entity with equipment color data for sprite painter
        const player = state.player;
        if (player && !player.isDead) {
            // Collect equipment colors from current world state (set on joinGame)
            const equipColors = this.worldState?.playerData?.colors || {};
            entities.push({
                id: player.id || 'player',
                x: player.x,
                y: player.y,
                width: 32,
                height: 48,
                spriteId: 'player',
                direction: player.direction,
                animation: this.player?.animationState || 'idle',
                animFrame: this.player?.animationFrame || 0,
                hp: player.hp,
                maxHp: player.maxHp,
                name: player.name,
                isPlayer: true,
                colors: equipColors,     // Equipment visual state
                classKey: player.classKey || state.classKey || 'warrior',
            });
        }

        // Add monster entities
        if (this.monsters) {
            for (const monster of this.monsters.monsters.values()) {
                if (monster.state === 'dead' || monster.state === 'respawning') continue;
                if (!this.camera?.isOnScreen?.(monster.x, monster.y, 128)) continue;

                entities.push({
                    id: monster.id,
                    x: monster.x,
                    y: monster.y,
                    width: monster.width,
                    height: monster.height,
                    spriteId: monster.sprite,
                    direction: monster.direction,
                    animation: monster.animation,
                    animFrame: monster.animationFrame,
                    hp: monster.hp,
                    maxHp: monster.maxHp,
                    name: monster.name,
                    isEnemy: true,
                    isElite: monster.isElite,
                    isBoss: monster.isBoss,
                    tint: monster.hitFlash > 0 ? '#ff0000' : null
                });
            }
        }

        // Add minion entities
        if (state.minions) {
            for (const minion of state.minions) {
                if (minion.isDead || minion.hp <= 0) continue;

                entities.push({
                    id: minion.id,
                    x: minion.x,
                    y: minion.y,
                    width: minion.width || 24,
                    height: minion.height || 36,
                    spriteId: minion.sprite || 'minion',
                    direction: minion.direction,
                    animation: minion.animation || 'idle',
                    animFrame: minion.animationFrame || 0,
                    hp: minion.hp,
                    maxHp: minion.maxHp,
                    name: minion.name,
                    isMinion: true
                });
            }
        }

        // Add ground loot as entities (for rendering on entity layer)
        if (this.lootSystem) {
            for (const item of this.lootSystem.groundItems) {
                if (item.pickedUp || item.despawned) continue;
                if (item.filterAction === 'hide') continue;
                if (!this.camera?.isOnScreen?.(item.x, item.y, 32)) continue;

                entities.push({
                    id: item.id,
                    x: item.x,
                    y: item.y,
                    width: 16,
                    height: 16,
                    spriteId: 'item_' + item.rarity,
                    name: item.name,
                    isLoot: true,
                    rarity: item.rarity
                });
            }
        }

        return {
            tiles: state.world.tiles || [],
            objects: [
                ...(state.world.chests || []),
                ...(state.world.doors || []),
                ...(state.world.portals || []),
                ...(state.world.gatheringNodes || [])
            ],
            decorations: state.world.decorations || [],
            entities: entities,
            effects: state.world.projectiles || [],
            exploredTiles: state.world.exploredTiles ? Array.from(state.world.exploredTiles).map(key => {
                const [x, y] = key.split(',').map(Number);
                return { x, y, color: '#2a2a4a' };
            }) : [],
            player: player,
            timeOfDay: state.world.timeOfDay
        };
    }

    _renderDebugOverlay() {
        if (!this.ctx) return;

        ctx.save();
        ctx.font = '12px Consolas, monospace';
        ctx.fillStyle = '#00ff00';
        ctx.textAlign = 'left';

        const lines = [
            'FPS: ' + this.currentFPS,
            'State: ' + this.currentState,
            'Player: ' + (window.GameState?.player.x.toFixed(0) || 0) + ', ' + (window.GameState?.player.y.toFixed(0) || 0),
            'Monsters: ' + (this.monsters?.getActiveMonsters().length || 0),
            'Particles: ' + (this.particles?.getActiveCount() || 0),
            'Ground Items: ' + (this.lootSystem?.getGroundItemCount() || 0),
            'Zone: ' + (this.currentZone || 'none'),
            'Camera: ' + (this.camera?.x.toFixed(0) || 0) + ', ' + (this.camera?.y.toFixed(0) || 0) + ' zoom=' + (this.camera?.zoom.toFixed(2) || 1)
        ];

        const lineHeight = 16;
        const startY = 20;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(10, startY - 4, 280, lines.length * lineHeight + 8);

        ctx.fillStyle = '#00ff00';
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], 16, startY + i * lineHeight);
        }

        ctx.restore();
    }

    // ============================================================
    // FPS Tracking
    // ============================================================

    updateFPS(timestamp) {
        this.fpsFrames++;
        if (timestamp - this.fpsTime >= 1000) {
            this.currentFPS = this.fpsFrames;
            this.fpsFrames = 0;
            this.fpsTime = timestamp;

            // Update FPS display element
            const fpsEl = document.getElementById('fps-counter');
            if (fpsEl) fpsEl.textContent = 'FPS: ' + this.currentFPS;

            // Update GameState
            if (window.GameState) {
                window.GameState.game.fps = this.currentFPS;
            }
        }
    }

    // ============================================================
    // Game Lifecycle
    // ============================================================

    startGame(worldState) {
        this.worldState = worldState;

        // Initialize player controller from world state
        if (worldState.playerData && this.player) {
            this.player.loadState(worldState.playerData);
        }

        // Initialize camera to follow player
        if (this.camera && window.GameState) {
            const player = window.GameState.player;
            this.camera.init(player);
            this.camera.setBounds(
                0, 0,
                worldState.worldWidth || 2000,
                worldState.worldHeight || 2000
            );
        }

        // Load inventory
        if (worldState.inventory && window.GameInventory) {
            window.GameInventory.setItems(worldState.inventory.items);
            window.GameInventory.setGold(worldState.inventory.gold);
        }

        // Load skills
        if (worldState.skills && window.GameSkills) {
            window.GameSkills.loadData(worldState.skills);
        }

        // Load quests
        if (worldState.quests && window.QuestJournal) {
            window.QuestJournal.loadData(worldState.quests);
        }

        // Set game state to playing
        if (window.GameState) {
            window.GameState.startGame();
        }

        // Load zone terrain, NPCs, monsters, and portals
        if (worldState.zoneData) {
            this.loadZone(worldState.zoneData);
        }

        // Start the game loop
        this.isRunning = true;
        this.lastTime = performance.now();
        this.accumulator = 0;
        requestAnimationFrame((t) => this.gameLoop(t));

        // Initialize audio (requires user interaction, already happened via login)
        if (window.AudioManager) {
            window.AudioManager.init();
        }

        this.handleStateChange('playing');
    }

    stopGame() {
        this.isRunning = false;
        window.GameAPI?.stopTimers?.();
        window.GameAPI?.disconnect?.();
    }

    pauseGame() {
        if (this.currentState !== 'playing') return;
        this.previousState = this.currentState;
        this.handleStateChange('paused');
    }

    resumeGame() {
        if (this.currentState !== 'paused') return;
        this.handleStateChange('playing');
    }

    // ============================================================
    // State Transitions
    // ============================================================

    handleStateChange(newState) {
        const oldState = this.currentState;
        this.previousState = oldState;
        this.currentState = newState;

        // Update GameState
        if (window.GameState) {
            window.GameState.setState(newState);
        }

        // Show/hide UI elements based on state
        switch (newState) {
            case 'loading':
                this._showElement('loading-screen');
                this._hideElement('game-ui');
                this._hideElement('death-screen');
                break;

            case 'auth':
                this._hideElement('loading-screen');
                this._hideElement('game-ui');
                this._hideElement('death-screen');
                this._showElement('auth-screen');
                if (window.AuthManager) window.AuthManager.showLogin();
                break;

            case 'character_select':
                this._hideElement('loading-screen');
                this._hideElement('auth-screen');
                this._hideElement('game-ui');
                this._hideElement('death-screen');
                this._showElement('character-select-screen');
                if (window.AuthManager) window.AuthManager.showCharacterSelect();
                break;

            case 'playing':
                this._hideElement('loading-screen');
                this._hideElement('auth-screen');
                this._hideElement('character-select-screen');
                this._hideElement('death-screen');
                this._showElement('game-ui');
                this.isRunning = true;
                break;

            case 'paused':
                this._showElement('pause-overlay');
                break;

            case 'dead':
                this._showElement('death-screen');
                this.isRunning = false;
                break;

            case 'disconnected':
                this._showElement('disconnect-overlay');
                break;
        }
    }

    _showElement(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('hidden');
    }

    _hideElement(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    }

    // ============================================================
    // Zone Loading
    // ============================================================

    loadZone(zoneData) {
        if (!zoneData) return;

        this.currentZone = zoneData.id;

        // Clear transient state
        if (this.particles) this.particles.clear();
        if (this.lootSystem) this.lootSystem.clearAll();
        if (this.combatUI) this.combatUI.clearAll();

        // Clear monsters
        if (this.monsters) {
            const ids = Array.from(this.monsters.monsters.keys());
            for (const id of ids) {
                this.monsters.removeMonster(id);
            }
        }

        // Set up zone data in GameState
        if (window.GameState) {
            window.GameState.setZoneData(zoneData);
        }

        // Initialize physics grid
        if (this.physics && zoneData.tiles) {
            this.physics.initGrid(
                zoneData.width || 0,
                zoneData.height || 0,
                zoneData.tiles
            );
        }

        // Add monsters from zone data
        if (this.monsters && zoneData.entities) {
            for (const entity of zoneData.entities) {
                if (entity.type === 'monster') {
                    this.monsters.addMonster(entity);
                }
            }
        }

        // Add NPCs from zone data
        if (zoneData.npcs && window.GameState) {
            window.GameState.world.npcs = zoneData.npcs;
        }

        // Position player
        if (window.GameState && zoneData.spawnPoint) {
            window.GameState.updatePlayerPosition(
                zoneData.spawnPoint.x,
                zoneData.spawnPoint.y
            );
        }

        // Reset camera
        if (this.camera && window.GameState) {
            this.camera.reset();
            this.camera.setBounds(
                0, 0,
                (zoneData.width || 50) * 32,
                (zoneData.height || 50) * 32
            );
        }

        // Update zone display
        const zoneEl = document.getElementById('zone-name');
        if (zoneEl) zoneEl.textContent = zoneData.name || 'Unknown Zone';

        // Play zone music
        if (window.AudioManager && zoneData.music) {
            window.AudioManager.playMusic?.(zoneData.music);
        }

        // Set weather
        if (window.ParticleSystem && zoneData.weather) {
            window.ParticleSystem.setWeather?.(zoneData.weather);
        }

        // Add interaction zones for doors, chests, etc.
        if (this.physics) {
            this.physics.clearInteractionZones();
            if (zoneData.doors) {
                for (const door of zoneData.doors) {
                    this.physics.addInteractionZone({
                        x: door.x, y: door.y,
                        width: door.width || 32, height: door.height || 32,
                        type: 'door', targetId: door.id
                    });
                }
            }
            if (zoneData.chests) {
                for (const chest of zoneData.chests) {
                    this.physics.addInteractionZone({
                        x: chest.x, y: chest.y,
                        width: chest.width || 32, height: chest.height || 32,
                        type: 'chest', targetId: chest.id
                    });
                }
            }
        }

        if (window.CombatUI) {
            window.CombatUI.addCombatLogEntry('Entered: ' + (zoneData.name || 'Unknown Zone'), 'system');
        }
    }

    // ============================================================
    // Save Game
    // ============================================================

    saveGame() {
        if (!window.GameAPI?.isConnected) return;

        const snapshot = window.GameState?.getSnapshot?.();
        if (!snapshot) return;

        window.GameAPI.saveGame({
            characterId: window.GameAPI.characterId,
            timestamp: Date.now(),
            playerState: snapshot.player,
            minions: snapshot.minions,
            pet: snapshot.pet,
            world: snapshot.world,
            game: snapshot.game,
            inventory: window.GameInventory?.getState?.(),
            skills: window.GameSkills?.getState?.(),
            quests: window.QuestJournal?.getState?.()
        }).then(() => {
            if (window.GameState) {
                window.GameState.game.lastSaveTime = Date.now();
            }
            if (window.showNotification) {
                window.showNotification('Game saved', 'info');
            }
        }).catch(e => {
            console.warn('Save failed:', e);
            if (window.showNotification) {
                window.showNotification('Save failed — will retry', 'warning');
            }
        });
    }

    // ============================================================
    // Loading Screen
    // ============================================================

    _updateLoading(text, progress) {
        this.loadingProgress = progress;
        const textEl = document.getElementById('loading-text');
        const barEl = document.getElementById('loading-bar');
        if (textEl) textEl.textContent = text;
        if (barEl) barEl.style.width = progress + '%';
    }

    // ============================================================
    // Death & Respawn
    // ============================================================

    async handleRespawn(data) {
        const deathScreen = document.getElementById('death-screen');
        if (deathScreen) deathScreen.classList.add('hidden');

        const waypointModal = document.getElementById('waypoint-modal');
        if (waypointModal) waypointModal.classList.add('hidden');

        if (window.GameState) {
            window.GameState.playerRespawn(data.position.x, data.position.y);
        }

        this.camera?.exitDeath();

        this.handleStateChange('playing');

        window.GameAPI?.sendGameMessage({ type: 'sync_request' });
    }

    async respawnAtCheckpoint() {
        try {
            const result = await window.GameAPI.respawn({
                character_id: window.GameAPI.characterId
            });
            this.handleRespawn(result);
        } catch (e) {
            console.error('Respawn failed:', e);
            window.NotificationSystem?.show?.('Respawn failed: ' + e.message, 'error');
        }
    }

    async respawnAtWaypoint(waypointId) {
        try {
            const result = await window.GameAPI.respawnAt({
                character_id: window.GameAPI.characterId,
                waypoint_id: waypointId
            });
            this.handleRespawn(result);
        } catch (e) {
            console.error('Respawn at waypoint failed:', e);
            window.NotificationSystem?.show?.('Respawn failed: ' + e.message, 'error');
        }
    }

    async showWaypointSelection() {
        const modal = document.getElementById('waypoint-modal');
        const list = document.getElementById('waypoint-list');
        if (!modal || !list) return;

        list.innerHTML = '<div class="loading">Loading waypoints...</div>';

        try {
            const data = await window.GameAPI.getWaypoints(window.GameAPI.characterId);
            this._renderWaypointList(data.waypoints, data.spawn_point);
        } catch (e) {
            list.innerHTML = '<div class="error">Failed to load waypoints</div>';
        }

        modal.classList.remove('hidden');
    }

    _renderWaypointList(waypoints, spawnPoint) {
        const list = document.getElementById('waypoint-list');
        if (!list) return;

        if (!waypoints || waypoints.length === 0) {
            list.innerHTML = '<div class="no-waypoints">No waypoints unlocked. Explore the world to find waypoints!</div>';
            return;
        }

        let html = '<div class="waypoint-grid">';

        html += `<div class="waypoint-item default-spawn" data-waypoint-id="">
            <div class="waypoint-icon">⌂</div>
            <div class="waypoint-name">Coastal Village (Default)</div>
            <div class="waypoint-status">${spawnPoint?.zone === 'coastal_village' ? '✓ Current Spawn' : ''}</div>
        </div>`;

        for (const wp of waypoints) {
            const isCurrentSpawn = spawnPoint?.zone === wp.waypoint_name;
            html += `<div class="waypoint-item" data-waypoint-id="${wp.id}">
                <div class="waypoint-icon">◇</div>
                <div class="waypoint-name">${wp.waypoint_name}</div>
                <div class="waypoint-status">${isCurrentSpawn ? '✓ Current Spawn' : 'Respawn Here'}</div>
            </div>`;
        }

        html += '</div>';
        list.innerHTML = html;

        list.querySelectorAll('.waypoint-item').forEach(item => {
            item.addEventListener('click', () => {
                const waypointId = item.dataset.waypointId;
                const modal = document.getElementById('waypoint-modal');
                if (modal) modal.classList.add('hidden');

                if (waypointId) {
                    this.respawnAtWaypoint(parseInt(waypointId));
                } else {
                    this.respawnAtCheckpoint();
                }
            });
        });
    }

    async setSpawnPoint(waypointId) {
        try {
            const result = await window.GameAPI.setSpawnPoint({
                character_id: window.GameAPI.characterId,
                waypoint_id: waypointId
            });
            window.NotificationSystem?.show?.(result.message, 'success');
        } catch (e) {
            window.NotificationSystem?.show?.('Failed to set spawn point: ' + e.message, 'error');
        }
    }

    // ============================================================
    // Waypoint Menu
    // ============================================================

    showWaypointMenu() {
        if (this.currentState !== 'playing') return;
        window.PanelManager?.toggle('waypoint');
    }
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    window.GameEngine = new GameEngine();
    window.GameMain = window.GameEngine; // alias expected by auth.js enterGame
    window.GameEngine.init();
});
