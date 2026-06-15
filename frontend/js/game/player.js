/**
 * Aethermoor - Player Controller (Phase 2)
 *
 * Handles all player-side game logic: movement input processing, animation
 * state machine, combat actions (attack, skills, flasks, dash), HP/Mana
 * regeneration, cooldown management, and combat dialogue display.
 *
 * Design decisions:
 * - Movement direction uses 8-way indexing (0-7) to match the 8-directional
 *   sprite system in AssetLoader. This ensures the correct sprite row is
 *   selected for the player's facing direction.
 * - Cooldowns are tracked in seconds and decremented each update tick. This
 *   is simpler than timestamp-based cooldowns and works correctly with the
 *   fixed timestep game loop.
 * - The dash mechanic bypasses wall collision by setting isPhasing on the
 *   movement request, which the PhysicsEngine respects for isValidPosition.
 * - All server-bound actions (attack, skill, flask, dash) are sent via
 *   GameAPI.sendGameMessage() and the server is the authority on outcomes.
 *   The client only predicts animations and visual feedback.
 * - Combat dialogue is queued rather than overwritten, so rapid triggers
 *   (e.g., consecutive hits) don't lose messages.
 */

class PlayerController {
    constructor() {
        // Movement state
        this.moveDir = { x: 0, y: 0 };
        this.isMoving = false;
        this.moveSpeed = 120;
        this.currentSpeed = 120;

        // Animation state machine
        this.animationState = 'idle';
        this.animationFrame = 0;
        this.animationTimer = 0;
        this.direction = 4; // 0=N, 1=NE, 2=E, 3=SE, 4=S, 5=SW, 6=W, 7=NW

        // Combat state
        this.isAttacking = false;
        this.attackCooldown = 0;
        this.attackDuration = 0;
        this.attackTimer = 0;
        this.isCasting = false;
        this.castCooldown = 0;
        this.castDuration = 0;
        this.castTimer = 0;

        // Skill cooldowns (8 skill slots)
        this.skillCooldowns = [0, 0, 0, 0, 0, 0, 0, 0];
        this.skillCooldownMax = [0, 0, 0, 0, 0, 0, 0, 0];

        // Flask state (4 flasks)
        this.flaskCooldowns = [0, 0, 0, 0];
        this.flaskCharges = [3, 3, 3, 3];
        this.flaskMaxCharges = [3, 3, 3, 3];
        this.flaskRechargeRate = [0.05, 0.05, 0.05, 0.05];

        // Dash/teleport
        this.isDashing = false;
        this.dashTimer = 0;
        this.dashDuration = 0.2;
        this.dashCooldown = 0;
        this.dashDistance = 5;
        this.dashDirection = { x: 0, y: 0 };

        // HP/Mana regen
        this.hpRegenTimer = 0;
        this.manaRegenTimer = 0;
        this.hpRegenRate = 1;
        this.manaRegenRate = 2;

        // Combat dialogue
        this.dialogueQueue = [];
        this.currentDialogue = null;
        this.dialogueTimer = 0;

        // Movement trail timer for particle emission
        this._trailTimer = 0;

        // Reference to GameState player data
        this._stateRef = null;
    }

    // ============================================================
    // Update — called every fixed timestep (60 Hz)
    // ============================================================

    update(dt) {
        // Guard against null state
        if (!window.GameState) return;

        const state = window.GameState;
        if (state.player.isDead) {
            // Dead player only processes respawn logic
            return;
        }

        // 1. Update all cooldowns
        this._updateCooldowns(dt);

        // 2. Process input into movement direction (keyboard takes priority over click-to-move)
        if (!this.isDashing) {
            const input = window.InputManager?.getMovementDirection();
            const hasKeyInput = input && (Math.abs(input.dx) > 0.1 || Math.abs(input.dy) > 0.1);
            if (hasKeyInput) {
                this.moveTarget = null; // keyboard cancels click-to-move
                this.handleMovementInput(input.dx, input.dy);
            } else if (this.moveTarget) {
                const player = window.GameState?.player;
                if (player) {
                    const dx = this.moveTarget.x - player.x;
                    const dy = this.moveTarget.y - player.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist > 10) {
                        this.handleMovementInput(dx / dist, dy / dist);
                    } else {
                        this.moveTarget = null;
                    }
                }
            } else if (input) {
                this.handleMovementInput(input.dx, input.dy);
            }
        }

        // 3. Apply movement with physics validation
        this._applyMovement(dt);

        // 4. Update animation state machine
        this._updateAnimation(dt);

        // 5. Handle active attacks and casts
        this._updateCombat(dt);

        // 6. HP/Mana regeneration
        this._updateRegen(dt);

        // 7. Process combat dialogue queue
        this._updateDialogue(dt);

        // 8. Emit movement trail particles
        this._updateTrail(dt);

        // 9. Sync state to GameState
        this._syncToGameState();
    }

    // ============================================================
    // Cooldown Updates
    // ============================================================

    _updateCooldowns(dt) {
        // Attack cooldown
        if (this.attackCooldown > 0) this.attackCooldown -= dt;
        if (this.castCooldown > 0) this.castCooldown -= dt;
        if (this.dashCooldown > 0) this.dashCooldown -= dt;

        // Skill cooldowns
        for (let i = 0; i < 8; i++) {
            if (this.skillCooldowns[i] > 0) {
                this.skillCooldowns[i] -= dt;
                if (this.skillCooldowns[i] <= 0) {
                    this.skillCooldowns[i] = 0;
                }
            }
        }

        // Flask cooldowns and charge recharge
        for (let i = 0; i < 4; i++) {
            if (this.flaskCooldowns[i] > 0) {
                this.flaskCooldowns[i] -= dt;
                if (this.flaskCooldowns[i] <= 0) this.flaskCooldowns[i] = 0;
            }
            // Recharge charges when not on cooldown
            if (this.flaskCooldowns[i] <= 0 && this.flaskCharges[i] < this.flaskMaxCharges[i]) {
                this.flaskCharges[i] += this.flaskRechargeRate[i] * dt;
                if (this.flaskCharges[i] > this.flaskMaxCharges[i]) {
                    this.flaskCharges[i] = this.flaskMaxCharges[i];
                }
            }
        }
    }

    // ============================================================
    // Movement
    // ============================================================

    /** Right-click / click-to-move: walk toward (x, y) world coordinates */
    moveTo(x, y) {
        this.moveTarget = { x, y };
    }

    handleMovementInput(dx, dy) {
        // If dashing, ignore normal movement input
        if (this.isDashing) return;

        this.moveDir.x = dx;
        this.moveDir.y = dy;
        this.isMoving = Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1;

        if (this.isMoving) {
            this.direction = this.getDirectionFromMovement(dx, dy);
        }
    }

    _applyMovement(dt) {
        const state = window.GameState;
        const player = state.player;

        // Dash movement bypasses wall collision
        if (this.isDashing) {
            this.dashTimer -= dt;
            const dashSpeed = this.dashDistance / this.dashDuration;
            const newX = player.x + this.dashDirection.x * dashSpeed * dt;
            const newY = player.y + this.dashDirection.y * dashSpeed * dt;

            // Dash passes through walls — use allowDash flag
            if (window.PhysicsEngine) {
                const tileX = Math.floor(newX / 32);
                const tileY = Math.floor(newY / 32);
                if (window.PhysicsEngine.isWalkable(tileX, tileY, true)) {
                    state.updatePlayerPosition(newX, newY);
                }
            } else {
                state.updatePlayerPosition(newX, newY);
            }

            if (this.dashTimer <= 0) {
                this.isDashing = false;
                this.dashTimer = 0;
            }
            return;
        }

        // Normal movement with physics validation
        if (!this.isMoving) return;

        // Apply terrain speed modifier
        let speedMultiplier = 1.0;
        if (window.PhysicsEngine) {
            speedMultiplier = window.PhysicsEngine.getTerrainSpeed(player.x, player.y);
        }

        const effectiveSpeed = this.currentSpeed * speedMultiplier;
        const moveX = this.moveDir.x * effectiveSpeed * dt;
        const moveY = this.moveDir.y * effectiveSpeed * dt;

        const targetX = player.x + moveX;
        const targetY = player.y + moveY;

        // Validate movement through physics engine (wall sliding)
        if (window.PhysicsEngine) {
            const result = window.PhysicsEngine.validateAndSlide(
                player.x, player.y,
                targetX, targetY,
                { isPhasing: false, isTeleporting: false, isDashing: false }
            );

            if (result.valid) {
                state.updatePlayerPosition(result.x, result.y);
            }
            // If blocked, player stays at current position
        } else {
            // Fallback without physics engine
            state.updatePlayerPosition(targetX, targetY);
        }
    }

    getDirectionFromMovement(dx, dy) {
        // Convert dx/dy to 8-way direction index
        // 0=N, 1=NE, 2=E, 3=SE, 4=S, 5=SW, 6=W, 7=NW
        const angle = Math.atan2(dy, dx); // -PI to PI
        // atan2: right=0, down=PI/2, left=PI/-PI, up=-PI/2
        // We need: N(0)=up, NE(1), E(2), SE(3), S(4), SW(5), W(6), NW(7)
        // Map angle so that up (-PI/2) = 0, and it increases clockwise
        let normalized = angle + Math.PI / 2; // shift so up = 0
        if (normalized < 0) normalized += Math.PI * 2; // wrap negative
        // Now: up=0, right=PI/2, down=PI, left=3PI/2
        // Divide into 8 sectors of PI/4 each
        const sector = Math.floor(normalized / (Math.PI / 4)) % 8;
        // Map: 0=up(N), 1=up-right(NE), 2=right(E), 3=down-right(SE),
        //      4=down(S), 5=down-left(SW), 6=left(W), 7=up-left(NW)
        return sector;
    }

    // ============================================================
    // Animation State Machine
    // ============================================================

    _updateAnimation(dt) {
        this.animationTimer -= dt;

        if (this.animationTimer <= 0) {
            // Transition logic based on current state
            switch (this.animationState) {
                case 'attack':
                    this.animationState = 'idle';
                    this.isAttacking = false;
                    break;
                case 'cast':
                    this.animationState = 'idle';
                    this.isCasting = false;
                    break;
                case 'hurt':
                    this.animationState = 'idle';
                    break;
                case 'death':
                    // Stay on death frame
                    break;
                case 'idle':
                case 'walk':
                    // Update frame based on movement
                    if (this.isMoving && !this.isDashing) {
                        this.animationState = 'walk';
                        this.animationTimer = 0.1; // 10 FPS walk animation
                    } else {
                        this.animationState = 'idle';
                        this.animationTimer = 0.2; // 5 FPS idle animation
                    }
                    break;
            }
        }

        // Advance animation frame
        this.animationFrame += dt * 10;
    }

    // ============================================================
    // Combat
    // ============================================================

    handleAttack() {
        if (this.attackCooldown > 0 || this.isDashing) return;
        if (window.GameState?.player.isDead) return;

        this.isAttacking = true;
        this.attackTimer = 0.3; // 300ms attack animation
        this.animationState = 'attack';
        this.animationTimer = 0.3;
        this.animationFrame = 0;
        this.attackCooldown = 0.5; // 500ms base cooldown

        // Send attack to server and handle result
        const targetId = window.GameState?.ui.selectedTarget;
        if (targetId && window.GameAPI) {
            window.GameAPI.attackMonster(targetId).then(result => {
                if (!result) return;
                const ma = result.monster_attack;
                if (ma) {
                    window.GameState?.takeDamage?.(ma.damage, 'physical');
                }
                if (result.kill) {
                    const k = result.kill;
                    if (window.GameState?.player) {
                        window.GameState.player.gold = (window.GameState.player.gold || 0) + (k.gold_gained || 0);
                        if (k.xp_gained && window.GameState.player.xp !== undefined) {
                            window.GameState.player.xp += k.xp_gained;
                        }
                        if (k.levels_gained > 0) {
                            window.GameState.player.level = k.new_level;
                            window.NotificationManager?.show(`Level Up! Now level ${k.new_level}`, 'level');
                        }
                    }
                    if (k.xp_gained) window.NotificationManager?.show(`+${k.xp_gained} XP`, 'xp');
                    if (k.gold_gained) window.NotificationManager?.show(`+${k.gold_gained} Gold`, 'gold');
                    if (k.loot?.length && window.GameInventory) {
                        for (const item of k.loot) window.GameInventory.addItem?.(item);
                    }
                }
            }).catch(() => {});
        }

        // Play attack sound
        if (window.AudioManager) {
            window.AudioManager.playSFX?.('attack');
        }
    }

    handleSkill(slotIndex) {
        if (slotIndex < 0 || slotIndex > 7) return;
        if (this.skillCooldowns[slotIndex] > 0) return;
        if (this.isDashing) return;
        if (window.GameState?.player.isDead) return;

        const player = window.GameState.player;
        const skillData = this._getSkillData(slotIndex);

        // Check mana cost
        if (skillData.manaCost && player.mana < skillData.manaCost) {
            this.showDialogue('Not enough mana!', 1500);
            return;
        }

        // Start cast animation for channeling skills, attack for instant
        if (skillData.castTime > 0) {
            this.isCasting = true;
            this.castTimer = skillData.castTime;
            this.castCooldown = skillData.castTime + 0.2;
            this.animationState = 'cast';
            this.animationTimer = skillData.castTime;
            this.animationFrame = 0;
        } else {
            this.isAttacking = true;
            this.attackTimer = 0.3;
            this.animationState = 'attack';
            this.animationTimer = 0.3;
            this.animationFrame = 0;
        }

        // Deduct mana
        if (skillData.manaCost) {
            window.GameState.restoreMana(-skillData.manaCost);
        }

        // Set cooldown
        this.skillCooldowns[slotIndex] = skillData.cooldown;
        this.skillCooldownMax[slotIndex] = skillData.cooldown;

        // Send skill request to server
        if (window.GameAPI?.gameSocketReady) {
            const targetId = window.GameState?.ui.selectedTarget;
            window.GameAPI.sendGameMessage({
                type: 'use_skill',
                skill: slotIndex,
                targetId: targetId || null,
                direction: this.direction,
                x: window.GameState.player.x,
                y: window.GameState.player.y
            });
        }

        // Play cast sound
        if (window.AudioManager) {
            window.AudioManager.playSFX?.('skill_cast');
        }
    }

    _getSkillData(slotIndex) {
        // Default skill data — actual values come from server/GameSkills
        const defaults = [
            { cooldown: 3, manaCost: 10, castTime: 0 },
            { cooldown: 5, manaCost: 20, castTime: 0.5 },
            { cooldown: 8, manaCost: 30, castTime: 1.0 },
            { cooldown: 4, manaCost: 15, castTime: 0 },
            { cooldown: 12, manaCost: 50, castTime: 1.5 },
            { cooldown: 6, manaCost: 25, castTime: 0.3 },
            { cooldown: 15, manaCost: 60, castTime: 2.0 },
            { cooldown: 10, manaCost: 40, castTime: 0.8 }
        ];
        return defaults[slotIndex] || defaults[0];
    }

    handleFlask(slotIndex) {
        if (slotIndex < 0 || slotIndex > 3) return;
        if (this.flaskCharges[slotIndex] < 1) return;
        if (this.flaskCooldowns[slotIndex] > 0) return;
        if (window.GameState?.player.isDead) return;

        // Consume a charge
        this.flaskCharges[slotIndex] -= 1;
        this.flaskCooldowns[slotIndex] = 1.0; // 1 second global flask cooldown

        // Apply flask effect based on slot
        const effects = ['heal', 'mana', 'speed', 'armor'];
        const effect = effects[slotIndex];
        const player = window.GameState.player;

        switch (effect) {
            case 'heal':
                window.GameState.heal(player.maxHp * 0.3);
                break;
            case 'mana':
                window.GameState.restoreMana(player.maxMana * 0.4);
                break;
            case 'speed':
                this.currentSpeed = this.moveSpeed * 1.5;
                setTimeout(() => { this.currentSpeed = this.moveSpeed; }, 5000);
                break;
            case 'armor':
                window.GameState.addPlayerBuff({
                    id: 'flask_armor',
                    name: 'Iron Flask',
                    duration: 8000,
                    icon: 'flask_armor',
                    stats: { armor: 50 }
                });
                break;
        }

        // Send flask use to server
        if (window.GameAPI?.gameSocketReady) {
            window.GameAPI.sendGameMessage({
                type: 'use_flask',
                flask: slotIndex,
                effect: effect
            });
        }

        // Play flask sound
        if (window.AudioManager) {
            window.AudioManager.playSFX?.('flask');
        }

        // Visual feedback
        if (window.ParticleSystem) {
            window.ParticleSystem.emitBurst(
                player.x, player.y, 10,
                { template: 'loot', spreadX: 20, spreadY: 20 }
            );
        }
    }

    handleDash() {
        if (this.dashCooldown > 0) return;
        if (this.isDashing) return;
        if (window.GameState?.player.isDead) return;

        // Use current movement direction, or face direction if standing still
        let dx = this.moveDir.x;
        let dy = this.moveDir.y;

        if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) {
            // Not moving — dash in facing direction
            const dirMap = [
                { x: 0, y: -1 },  // N
                { x: 1, y: -1 },  // NE
                { x: 1, y: 0 },   // E
                { x: 1, y: 1 },   // SE
                { x: 0, y: 1 },   // S
                { x: -1, y: 1 },  // SW
                { x: -1, y: 0 },  // W
                { x: -1, y: -1 }  // NW
            ];
            const dir = dirMap[this.direction];
            dx = dir.x;
            dy = dir.y;
        }

        // Normalize
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len > 0) {
            dx /= len;
            dy /= len;
        }

        this.isDashing = true;
        this.dashTimer = this.dashDuration;
        this.dashCooldown = 2.0; // 2 second dash cooldown
        this.dashDirection = { x: dx, y: dy };

        // Update facing direction
        this.direction = this.getDirectionFromMovement(dx, dy);

        // Send dash to server
        if (window.GameAPI?.gameSocketReady) {
            window.GameAPI.sendGameMessage({
                type: 'dash',
                direction: this.direction,
                distance: this.dashDistance
            });
        }

        // Dash particles
        if (window.ParticleSystem) {
            const player = window.GameState.player;
            window.ParticleSystem.emitBurst(
                player.x, player.y, 8,
                { template: 'trail', spreadX: 10, spreadY: 10 }
            );
        }

        // Dash sound
        if (window.AudioManager) {
            window.AudioManager.playSFX?.('dash');
        }
    }

    _updateCombat(dt) {
        // Update attack timer
        if (this.isAttacking) {
            this.attackTimer -= dt;
            if (this.attackTimer <= 0) {
                this.isAttacking = false;
                if (this.animationState === 'attack') {
                    this.animationState = 'idle';
                }
            }
        }

        // Update cast timer
        if (this.isCasting) {
            this.castTimer -= dt;
            if (this.castTimer <= 0) {
                this.isCasting = false;
                if (this.animationState === 'cast') {
                    this.animationState = 'idle';
                }
            }
        }
    }

    // ============================================================
    // Damage & Death
    // ============================================================

    takeDamage(amount, type, source) {
        const state = window.GameState;
        if (!state || state.player.isDead) return;

        // Update HP in GameState
        state.takeDamage(amount, type, source);

        // Play hurt animation
        this.animationState = 'hurt';
        this.animationTimer = 0.25;
        this.animationFrame = 0;

        // Show damage number
        if (window.CombatUI) {
            const player = state.player;
            const isCrit = source && source.isCrit;
            const isBlocked = source && source.isBlocked;
            const isDodged = source && source.isDodged;
            window.CombatUI.showDamageNumber(
                player.x, player.y - 20,
                amount, type, isCrit, isBlocked, isDodged
            );
        }

        // Camera shake on significant damage
        if (amount > 20 && window.Camera) {
            window.Camera.shake(4, 200);
        }

        // Blood particles
        if (window.ParticleSystem) {
            const player = state.player;
            window.ParticleSystem.emitBurst(
                player.x, player.y, 5,
                { template: 'blood', spreadX: 15, spreadY: 15 }
            );
        }

        // Show combat dialogue for boss hits
        if (source && source.isBoss) {
            this.showDialogue(source.name + ' hits you!', 2000);
        }
    }

    // ============================================================
    // HP/Mana Regeneration
    // ============================================================

    _updateRegen(dt) {
        const state = window.GameState;
        const player = state.player;
        if (player.isDead) return;

        // HP regen
        this.hpRegenTimer += dt;
        if (this.hpRegenTimer >= 1.0) {
            this.hpRegenTimer -= 1.0;
            if (player.hp < player.maxHp) {
                window.GameState.heal(this.hpRegenRate);
            }
        }

        // Mana regen
        this.manaRegenTimer += dt;
        if (this.manaRegenTimer >= 1.0) {
            this.manaRegenTimer -= 1.0;
            if (player.mana < player.maxMana) {
                window.GameState.restoreMana(this.manaRegenRate);
            }
        }
    }

    // ============================================================
    // Combat Dialogue
    // ============================================================

    showDialogue(text, duration) {
        duration = duration || 3000;
        this.dialogueQueue.push({ text: text, duration: duration });

        // If nothing is currently showing, start displaying immediately
        if (!this.currentDialogue) {
            this._processNextDialogue();
        }
    }

    _processNextDialogue() {
        if (this.dialogueQueue.length === 0) {
            this.currentDialogue = null;
            this.dialogueTimer = 0;
            return;
        }

        const next = this.dialogueQueue.shift();
        this.currentDialogue = next;
        this.dialogueTimer = next.duration / 1000; // convert ms to seconds
    }

    _updateDialogue(dt) {
        if (!this.currentDialogue) return;

        this.dialogueTimer -= dt;
        if (this.dialogueTimer <= 0) {
            this._processNextDialogue();
        }
    }

    // ============================================================
    // Movement Trail Particles
    // ============================================================

    _updateTrail(dt) {
        if (!this.isMoving || this.isDashing) return;

        this._trailTimer += dt;
        if (this._trailTimer >= 0.08) {
            this._trailTimer = 0;
            const player = window.GameState.player;
            if (window.ParticleSystem) {
                window.ParticleSystem.emitTrail(player.x, player.y);
            }
        }
    }

    // ============================================================
    // GameState Sync
    // ============================================================

    _syncToGameState() {
        const state = window.GameState;
        if (!state) return;

        const player = state.player;

        // Sync direction
        if (player.direction !== this.direction) {
            state.updatePlayerDirection(this.direction);
        }

        // Sync movement state
        player.isMoving = this.isMoving;
        player.isAttacking = this.isAttacking;
        player.isCasting = this.isCasting;

        // Sync speed (may be modified by buffs/flasks)
        player.speed = this.currentSpeed;
    }

    // ============================================================
    // State Serialization
    // ============================================================

    getState() {
        return {
            moveDir: { ...this.moveDir },
            isMoving: this.isMoving,
            moveSpeed: this.moveSpeed,
            currentSpeed: this.currentSpeed,
            animationState: this.animationState,
            animationFrame: this.animationFrame,
            direction: this.direction,
            isAttacking: this.isAttacking,
            attackCooldown: this.attackCooldown,
            isCasting: this.isCasting,
            castCooldown: this.castCooldown,
            skillCooldowns: [...this.skillCooldowns],
            skillCooldownMax: [...this.skillCooldownMax],
            flaskCooldowns: [...this.flaskCooldowns],
            flaskCharges: [...this.flaskCharges],
            flaskMaxCharges: [...this.flaskMaxCharges],
            flaskRechargeRate: [...this.flaskRechargeRate],
            isDashing: this.isDashing,
            dashCooldown: this.dashCooldown,
            hpRegenRate: this.hpRegenRate,
            manaRegenRate: this.manaRegenRate
        };
    }

    loadState(data) {
        if (!data) return;
        Object.assign(this, data);
    }
}

window.PlayerController = new PlayerController();
