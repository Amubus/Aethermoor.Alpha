/**
 * Aethermoor - Monster Manager (Phase 2)
 *
 * Handles monster AI, aggro logic, pathfinding, attack telegraphing,
 * death/respawn cycles, elite modifiers, and boss phase transitions.
 *
 * Design decisions:
 * - Aggro is checked every update tick using distance + line of sight.
 *   Monsters transition through a state machine: idle -> alert -> chase ->
 *   attack -> flee -> dead. This prevents instant aggression and gives
 *   players a visual warning (alert state shows '?' indicator).
 * - Attack telegraphing shows a red warning circle before the attack lands,
 *   giving players time to dodge. Telegraph duration scales with monster
 *   tier (elites and bosses have longer telegraphs but more dangerous attacks).
 * - Elite modifiers add visual effects (glow, larger size, purple/orange
 *   aura) and stat bonuses. Bosses have multiple phases triggered by
 *   HP thresholds, each with different ability sets and behavior patterns.
 * - Pathfinding uses the PhysicsEngine's A* implementation for chase state,
 *   but falls back to direct movement when the path is simple or when
 *   pathfinding fails (prevents monsters from freezing).
 * - Death and respawn are handled client-side for visual continuity, but
 *   the server is authoritative on loot drops and XP grants.
 */

class MonsterManager {
    constructor() {
        this.monsters = new Map();
        this.aggroRanges = new Map();
        this.attackTimers = new Map();
        this.deathTimers = new Map();
        this.lootDrops = new Map();
        this.respawnTimers = new Map();
        this.pathCache = new Map();
        this.pathCacheTimer = 0;

        // Monster state constants
        this.States = {
            IDLE: 'idle',
            ALERT: 'alert',
            CHASE: 'chase',
            ATTACK: 'attack',
            FLEE: 'flee',
            DEAD: 'dead',
            RESPAWNING: 'respawning'
        };

        // Elite modifier visual configurations
        this.eliteModifiers = {
            flaming: { color: '#ff4500', glow: '#ff6347', scale: 1.2, name: 'Flaming' },
            frozen: { color: '#87ceeb', glow: '#b0e0e6', scale: 1.15, name: 'Frozen' },
            arcane: { color: '#8a4ac4', glow: '#a335ee', scale: 1.15, name: 'Arcane' },
            shadow: { color: '#2d0a30', glow: '#6b1f6f', scale: 1.2, name: 'Shadow' },
            toxic: { color: '#4ac44a', glow: '#7aff7a', scale: 1.1, name: 'Toxic' },
            lightning: { color: '#ffd700', glow: '#ffff00', scale: 1.15, name: 'Lightning' }
        };
    }

    // ============================================================
    // Update — called every fixed timestep
    // ============================================================

    update(dt) {
        if (!window.GameState) return;

        const player = window.GameState.player;
        if (player.isDead) {
            // When player is dead, monsters return to idle
            for (const [id, monster] of this.monsters) {
                if (monster.state !== this.States.DEAD && monster.state !== this.States.RESPAWNING) {
                    monster.state = this.States.IDLE;
                    monster.path = null;
                }
            }
            return;
        }

        // Periodically clear path cache to prevent stale paths
        this.pathCacheTimer += dt;
        if (this.pathCacheTimer > 5.0) {
            this.pathCache.clear();
            this.pathCacheTimer = 0;
        }

        for (const [id, monster] of this.monsters) {
            // Skip dead and respawning monsters
            if (monster.state === this.States.DEAD || monster.state === this.States.RESPAWNING) {
                this._updateDeadOrRespawn(id, monster, dt);
                continue;
            }

            // 1. Update aggro check
            this.updateAggro(id, player.x, player.y);

            // 2. State-based behavior
            switch (monster.state) {
                case this.States.IDLE:
                    this._updateIdle(monster, dt);
                    break;
                case this.States.ALERT:
                    this._updateAlert(monster, dt);
                    break;
                case this.States.CHASE:
                    this._updateChase(monster, player, dt);
                    break;
                case this.States.ATTACK:
                    this._updateAttack(monster, player, dt);
                    break;
                case this.States.FLEE:
                    this._updateFlee(monster, player, dt);
                    break;
            }

            // 3. Update animation state
            this._updateMonsterAnimation(monster, dt);

            // 4. Update telegraph indicators
            this._updateTelegraphs(monster, dt);

            // 5. Boss phase transitions
            if (monster.isBoss) {
                this._checkBossPhase(monster);
            }
        }
    }

    // ============================================================
    // Monster Management
    // ============================================================

    addMonster(data) {
        const monster = {
            id: data.id,
            type: data.type || 'generic',
            name: data.name || 'Monster',
            x: data.x || 0,
            y: data.y || 0,
            hp: data.hp || 100,
            maxHp: data.maxHp || 100,
            level: data.level || 1,
            width: data.width || 32,
            height: data.height || 48,
            sprite: data.sprite || 'monster_' + (data.type || 'generic'),

            // State
            state: this.States.IDLE,
            stateTimer: 0,
            animation: 'idle',
            animationFrame: 0,
            animationTimer: 0,
            direction: 4,

            // Aggro
            aggroRange: data.aggroRange || (data.isBoss ? 300 : data.isElite ? 200 : 120),
            deaggroRange: data.deaggroRange || (data.aggroRange || 120) * 1.5,
            alertRange: data.alertRange || (data.aggroRange || 120) * 0.7,
            isAggro: false,
            isAlert: false,
            aggroTarget: null,

            // Combat
            attackRange: data.attackRange || 40,
            attackCooldown: 0,
            attackCooldownMax: data.attackCooldownMax || 2.0,
            abilities: data.abilities || [],
            currentAbility: null,
            telegraphTimer: 0,
            telegraphDuration: 0,
            executingAttack: false,
            attackExecuteTimer: 0,

            // Movement
            speed: data.speed || 60,
            path: null,
            pathIndex: 0,
            pathTimer: 0,
            wanderTarget: null,
            wanderTimer: 0,
            homeX: data.x || 0,
            homeY: data.y || 0,
            leashRange: data.leashRange || 200,

            // Elite/Boss
            isElite: data.isElite || false,
            isBoss: data.isBoss || false,
            eliteModifier: data.eliteModifier || null,
            bossPhase: 0,
            bossPhaseThresholds: data.bossPhaseThresholds || [0.66, 0.33],

            // Flee
            fleeThreshold: data.fleeThreshold || 0.1,
            isFleeing: false,

            // Death/Respawn
            deathTimer: 0,
            respawnTimer: 0,
            respawnTime: data.respawnTime || 30,
            lootGenerated: false,

            // Visual
            glowPhase: Math.random() * Math.PI * 2,
            hitFlash: 0
        };

        this.monsters.set(data.id, monster);
        this.aggroRanges.set(data.id, monster.aggroRange);
        this.attackTimers.set(data.id, 0);

        return monster;
    }

    getMonsterById(id) {
        return this.monsters.get(id);
    }

    getActiveMonsters() {
        const active = [];
        for (const monster of this.monsters.values()) {
            if (monster.state !== this.States.DEAD && monster.state !== this.States.RESPAWNING) {
                active.push(monster);
            }
        }
        return active;
    }

    getMonstersInRadius(x, y, radius) {
        const result = [];
        const radiusSq = radius * radius;
        for (const monster of this.monsters.values()) {
            if (monster.state === this.States.DEAD || monster.state === this.States.RESPAWNING) continue;
            const dx = monster.x - x;
            const dy = monster.y - y;
            if (dx * dx + dy * dy <= radiusSq) {
                result.push(monster);
            }
        }
        return result;
    }

    removeMonster(id) {
        this.monsters.delete(id);
        this.aggroRanges.delete(id);
        this.attackTimers.delete(id);
        this.deathTimers.delete(id);
        this.lootDrops.delete(id);
        this.respawnTimers.delete(id);
    }

    // ============================================================
    // Aggro System
    // ============================================================

    updateAggro(monsterId, playerX, playerY) {
        const monster = this.monsters.get(monsterId);
        if (!monster) return;
        if (monster.state === this.States.DEAD || monster.state === this.States.RESPAWNING) return;

        const dx = playerX - monster.x;
        const dy = playerY - monster.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Check leash — if player is too far from monster's home, deaggro
        const homeDist = Math.sqrt(
            (monster.x - monster.homeX) ** 2 + (monster.y - monster.homeY) ** 2
        );
        if (homeDist > monster.leashRange) {
            if (monster.state === this.States.CHASE || monster.state === this.States.ATTACK) {
                monster.state = this.States.IDLE;
                monster.isAggro = false;
                monster.isAlert = false;
                monster.path = null;
            }
            return;
        }

        // Check if already aggroed — use deaggro range to prevent flickering
        if (monster.isAggro) {
            if (dist > monster.deaggroRange) {
                monster.isAggro = false;
                monster.state = this.States.IDLE;
                monster.path = null;
            }
            return;
        }

        // Check alert range (warning before aggro)
        if (dist < monster.alertRange && !monster.isAlert) {
            // Line of sight check for alert
            if (window.PhysicsEngine) {
                const fromTile = { x: Math.floor(monster.x / 32), y: Math.floor(monster.y / 32) };
                const toTile = { x: Math.floor(playerX / 32), y: Math.floor(playerY / 32) };
                if (window.PhysicsEngine.hasLineOfSight(fromTile, toTile)) {
                    monster.isAlert = true;
                    monster.state = this.States.ALERT;
                    monster.stateTimer = 1.0; // Alert for 1 second before chasing
                }
            } else {
                monster.isAlert = true;
                monster.state = this.States.ALERT;
                monster.stateTimer = 1.0;
            }
            return;
        }

        // Check aggro range
        if (dist < monster.aggroRange && !monster.isAggro) {
            // Line of sight check
            if (window.PhysicsEngine) {
                const fromTile = { x: Math.floor(monster.x / 32), y: Math.floor(monster.y / 32) };
                const toTile = { x: Math.floor(playerX / 32), y: Math.floor(playerY / 32) };
                if (!window.PhysicsEngine.hasLineOfSight(fromTile, toTile)) return;
            }

            monster.isAggro = true;
            monster.isAlert = false;
            monster.aggroTarget = { x: playerX, y: playerY };

            // Transition to chase
            if (dist > monster.attackRange) {
                monster.state = this.States.CHASE;
            } else {
                monster.state = this.States.ATTACK;
            }
        }
    }

    // ============================================================
    // State Updates
    // ============================================================

    _updateIdle(monster, dt) {
        monster.wanderTimer -= dt;
        if (monster.wanderTimer <= 0) {
            monster.wanderTimer = 2 + Math.random() * 3;
            // Pick a random wander point near home
            const angle = Math.random() * Math.PI * 2;
            const dist = 30 + Math.random() * 50;
            monster.wanderTarget = {
                x: monster.homeX + Math.cos(angle) * dist,
                y: monster.homeY + Math.sin(angle) * dist
            };
        }

        // Move toward wander target
        if (monster.wanderTarget) {
            const dx = monster.wanderTarget.x - monster.x;
            const dy = monster.wanderTarget.y - monster.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 5) {
                const speed = monster.speed * 0.3 * dt;
                monster.x += (dx / dist) * speed;
                monster.y += (dy / dist) * speed;
                monster.direction = this._getDirectionFromDelta(dx, dy);
            } else {
                monster.wanderTarget = null;
            }
        }
    }

    _updateAlert(monster, dt) {
        monster.stateTimer -= dt;
        if (monster.stateTimer <= 0) {
            // Transition to chase
            monster.state = this.States.CHASE;
        }
    }

    _updateChase(monster, player, dt) {
        const dx = player.x - monster.x;
        const dy = player.y - monster.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // If in attack range, transition to attack
        if (dist <= monster.attackRange) {
            monster.state = this.States.ATTACK;
            return;
        }

        // Pathfinding — recompute every 0.5 seconds
        monster.pathTimer -= dt;
        if (monster.pathTimer <= 0) {
            monster.pathTimer = 0.5;
            this._computePath(monster, player.x, player.y);
        }

        // Follow path or move directly
        if (monster.path && monster.path.length > 0) {
            const target = monster.path[monster.pathIndex];
            const tx = target.x * 32 + 16; // Convert grid to world
            const ty = target.y * 32 + 16;
            const tdx = tx - monster.x;
            const tdy = ty - monster.y;
            const tdist = Math.sqrt(tdx * tdx + tdy * tdy);

            if (tdist < 16) {
                monster.pathIndex++;
                if (monster.pathIndex >= monster.path.length) {
                    monster.path = null;
                }
            } else {
                const speed = monster.speed * dt;
                monster.x += (tdx / tdist) * speed;
                monster.y += (tdy / tdist) * speed;
                monster.direction = this._getDirectionFromDelta(tdx, tdy);
            }
        } else {
            // Direct movement as fallback
            if (dist > 10) {
                const speed = monster.speed * dt;
                monster.x += (dx / dist) * speed;
                monster.y += (dy / dist) * speed;
                monster.direction = this._getDirectionFromDelta(dx, dy);
            }
        }
    }

    _updateAttack(monster, player, dt) {
        const dx = player.x - monster.x;
        const dy = player.y - monster.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Face the player
        monster.direction = this._getDirectionFromDelta(dx, dy);

        // If player moved out of attack range, chase
        if (dist > monster.attackRange * 1.3) {
            monster.state = this.States.CHASE;
            return;
        }

        // Check flee condition
        if (monster.hp / monster.maxHp <= monster.fleeThreshold && !monster.isBoss) {
            monster.state = this.States.FLEE;
            return;
        }

        // Execute attack logic
        this.executeAttack(monster.id);
    }

    _updateFlee(monster, player, dt) {
        // Run away from player
        const dx = monster.x - player.x;
        const dy = monster.y - player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 0) {
            const speed = monster.speed * 1.3 * dt; // Flee faster
            monster.x += (dx / dist) * speed;
            monster.y += (dy / dist) * speed;
            monster.direction = this._getDirectionFromDelta(dx, dy);
        }

        // If fled far enough or HP recovered, return to idle
        if (dist > monster.leashRange * 0.8) {
            monster.state = this.States.IDLE;
            monster.isFleeing = false;
        }
    }

    _updateDeadOrRespawn(id, monster, dt) {
        if (monster.state === this.States.DEAD) {
            monster.deathTimer -= dt;
            if (monster.deathTimer <= 0) {
                monster.state = this.States.RESPAWNING;
                monster.respawnTimer = monster.respawnTime;
            }
        } else if (monster.state === this.States.RESPAWNING) {
            monster.respawnTimer -= dt;
            if (monster.respawnTimer <= 0) {
                // Reset monster to full state
                monster.state = this.States.IDLE;
                monster.hp = monster.maxHp;
                monster.x = monster.homeX;
                monster.y = monster.homeY;
                monster.isAggro = false;
                monster.isAlert = false;
                monster.path = null;
                monster.attackCooldown = 0;
                monster.bossPhase = 0;
                monster.lootGenerated = false;
                monster.telegraphTimer = 0;
                monster.executingAttack = false;
            }
        }
    }

    // ============================================================
    // Pathfinding
    // ============================================================

    _computePath(monster, targetX, targetY) {
        if (!window.PhysicsEngine) return;

        const fromTile = {
            x: Math.floor(monster.x / 32),
            y: Math.floor(monster.y / 32)
        };
        const toTile = {
            x: Math.floor(targetX / 32),
            y: Math.floor(targetY / 32)
        };

        // Cache key
        const cacheKey = fromTile.x + ',' + fromTile.y + '->' + toTile.x + ',' + toTile.y;
        if (this.pathCache.has(cacheKey)) {
            monster.path = this.pathCache.get(cacheKey);
            monster.pathIndex = 0;
            return;
        }

        const path = window.PhysicsEngine.findPath(fromTile, toTile);
        if (path.length > 1) {
            monster.path = path.slice(1); // Skip first node (current position)
            monster.pathIndex = 0;
            this.pathCache.set(cacheKey, monster.path);
        } else {
            monster.path = null;
        }
    }

    // ============================================================
    // Attack Execution with Telegraphing
    // ============================================================

    executeAttack(monsterId) {
        const monster = this.monsters.get(monsterId);
        if (!monster) return;

        // Check attack cooldown
        if (monster.attackCooldown > 0) return;

        // If already executing an attack, skip
        if (monster.executingAttack) return;

        // Choose ability
        const ability = this._chooseAbility(monster);
        if (!ability) return;

        monster.currentAbility = ability;
        monster.attackCooldown = monster.attackCooldownMax;

        // Telegraph duration based on monster tier
        if (monster.isBoss) {
            monster.telegraphDuration = 1.0;
        } else if (monster.isElite) {
            monster.telegraphDuration = 0.6;
        } else {
            monster.telegraphDuration = 0.35;
        }

        monster.telegraphTimer = monster.telegraphDuration;
        monster.executingAttack = true;
        monster.attackExecuteTimer = 0;

        // Play telegraph sound
        if (window.AudioManager) {
            window.AudioManager.playSFX?.('monster_telegraph');
        }
    }

    _updateTelegraphs(monster, dt) {
        if (!monster.executingAttack) return;

        monster.telegraphTimer -= dt;

        if (monster.telegraphTimer <= 0) {
            // Telegraph complete — execute the attack
            this._executeAbility(monster);
            monster.executingAttack = false;
            monster.currentAbility = null;
        }
    }

    _chooseAbility(monster) {
        // Use abilities from the monster's ability list
        if (monster.abilities && monster.abilities.length > 0) {
            // Pick a random ability, weighted by cooldown availability
            const available = monster.abilities.filter(a => !a.onCooldown);
            if (available.length > 0) {
                return available[Math.floor(Math.random() * available.length)];
            }
        }

        // Default basic attack
        return {
            name: 'basic_attack',
            damage: monster.level * 5 + 10,
            type: 'physical',
            range: monster.attackRange,
            telegraphColor: '#ff0000',
            duration: 0.3
        };
    }

    _executeAbility(monster) {
        const ability = monster.currentAbility;
        if (!ability) return;

        const player = window.GameState?.player;
        if (!player || player.isDead) return;

        // Check if player is in range
        const dx = player.x - monster.x;
        const dy = player.y - monster.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > (ability.range || monster.attackRange) * 1.5) {
            // Player moved out of range — attack misses
            return;
        }

        // Send damage to server for resolution
        if (window.GameAPI?.gameSocketReady) {
            window.GameAPI.sendGameMessage({
                type: 'monster_attack',
                monsterId: monster.id,
                ability: ability.name,
                damage: ability.damage,
                type: ability.type,
                targetX: player.x,
                targetY: player.y
            });
        }

        // Visual effect for the attack
        if (window.ParticleSystem) {
            const template = this._abilityToParticleTemplate(ability.type);
            window.ParticleSystem.emitBurst(
                player.x, player.y, 10,
                { template: template, spreadX: 20, spreadY: 20 }
            );
        }

        // Camera shake for heavy attacks
        if (ability.damage > 30 && window.Camera) {
            window.Camera.shake(5, 250);
        }

        // Animation
        monster.animation = 'attack';
        monster.animationTimer = 0.4;
    }

    _abilityToParticleTemplate(type) {
        const map = {
            fire: 'fire',
            ice: 'ice',
            lightning: 'lightning',
            shadow: 'shadow',
            holy: 'holy',
            physical: 'blood',
            chaos: 'explosion',
            arcane: 'portal'
        };
        return map[type] || 'fire';
    }

    // ============================================================
    // Death Handling
    // ============================================================

    handleDeath(monsterId) {
        const monster = this.monsters.get(monsterId);
        if (!monster) return;

        monster.state = this.States.DEAD;
        monster.deathTimer = 2.0; // 2 second death animation
        monster.animation = 'death';
        monster.animationTimer = 2.0;
        monster.isAggro = false;
        monster.isAlert = false;

        // Death particles
        if (window.ParticleSystem) {
            const theme = monster.isBoss ? 'demonic' :
                          monster.isElite ? 'arcane' : 'default';
            window.ParticleSystem.emitDeathEffect(monster.x, monster.y, theme);
        }

        // Death sound
        if (window.AudioManager) {
            window.AudioManager.playSFX?.('monster_death');
        }

        // Generate loot drops
        if (!monster.lootGenerated) {
            monster.lootGenerated = true;
            this._generateLoot(monster);
        }

        // Grant XP to player
        const xpReward = this._calculateXPReward(monster);
        if (window.GameState) {
            window.GameState.gainXP(xpReward);
        }

        // Show XP gain notification
        if (window.CombatUI) {
            window.CombatUI.addCombatLogEntry(
                'Defeated ' + monster.name + ' — +' + xpReward + ' XP',
                'loot'
            );
        }
    }

    _generateLoot(monster) {
        // Loot generation is server-authoritative, but we predict drops
        // for visual feedback. Server will confirm/override.
        const dropCount = monster.isBoss ? 5 : monster.isElite ? 3 : 1;
        const drops = [];

        for (let i = 0; i < dropCount; i++) {
            const rarityRoll = Math.random();
            let rarity;
            if (monster.isBoss) {
                rarity = rarityRoll < 0.1 ? 'legendary' :
                         rarityRoll < 0.3 ? 'unique' :
                         rarityRoll < 0.6 ? 'rare' :
                         rarityRoll < 0.85 ? 'magic' : 'common';
            } else if (monster.isElite) {
                rarity = rarityRoll < 0.05 ? 'unique' :
                         rarityRoll < 0.2 ? 'rare' :
                         rarityRoll < 0.5 ? 'magic' : 'common';
            } else {
                rarity = rarityRoll < 0.02 ? 'rare' :
                         rarityRoll < 0.15 ? 'magic' : 'common';
            }

            drops.push({
                id: 'loot_' + monster.id + '_' + i + '_' + Date.now(),
                name: monster.type + ' Drop',
                rarity: rarity,
                x: monster.x + (Math.random() - 0.5) * 60,
                y: monster.y + (Math.random() - 0.5) * 60,
                monsterId: monster.id
            });
        }

        this.lootDrops.set(monster.id, drops);

        // Notify loot system
        for (const drop of drops) {
            if (window.LootSystem) {
                window.LootSystem.addLootDrop(drop);
            }
        }
    }

    _calculateXPReward(monster) {
        const baseXP = monster.level * 20;
        const eliteMultiplier = monster.isElite ? 2.5 : 1;
        const bossMultiplier = monster.isBoss ? 10 : 1;
        return Math.floor(baseXP * eliteMultiplier * bossMultiplier);
    }

    // ============================================================
    // Boss Phase Transitions
    // ============================================================

    _checkBossPhase(monster) {
        if (!monster.isBoss) return;

        const hpPercent = monster.hp / monster.maxHp;
        const thresholds = monster.bossPhaseThresholds;

        for (let i = 0; i < thresholds.length; i++) {
            if (hpPercent <= thresholds[i] && monster.bossPhase <= i) {
                monster.bossPhase = i + 1;
                this._onBossPhaseChange(monster);
                break;
            }
        }
    }

    _onBossPhaseChange(monster) {
        // Visual effect for phase transition
        if (window.ParticleSystem) {
            window.ParticleSystem.emitBurst(
                monster.x, monster.y, 40,
                { template: 'explosion', spreadX: 60, spreadY: 60 }
            );
        }

        // Camera shake
        if (window.Camera) {
            window.Camera.shake(8, 500);
        }

        // Boss enters boss fight mode (zooms out camera)
        if (window.Camera) {
            window.Camera.enterBossFight();
        }

        // Show dialogue
        if (window.CombatUI) {
            window.CombatUI.addCombatLogEntry(
                monster.name + ' enters Phase ' + (monster.bossPhase + 1) + '!',
                'system'
            );
        }

        // Increase attack speed in later phases
        monster.attackCooldownMax = Math.max(0.5, monster.attackCooldownMax - 0.3 * monster.bossPhase);

        // Add new abilities in later phases
        if (monster.bossPhase >= 2) {
            monster.abilities.push({
                name: 'phase_' + monster.bossPhase + '_ability',
                damage: monster.level * 15,
                type: 'chaos',
                range: monster.attackRange * 2,
                telegraphColor: '#a335ee'
            });
        }

        // Sound
        if (window.AudioManager) {
            window.AudioManager.playSFX?.('boss_phase');
        }
    }

    // ============================================================
    // Monster Animations
    // ============================================================

    _updateMonsterAnimation(monster, dt) {
        monster.glowPhase += dt * 2;
        if (monster.hitFlash > 0) monster.hitFlash -= dt;

        monster.animationTimer -= dt;
        if (monster.animationTimer <= 0) {
            switch (monster.state) {
                case this.States.IDLE:
                    monster.animation = 'idle';
                    monster.animationTimer = 0.8;
                    break;
                case this.States.ALERT:
                    monster.animation = 'idle';
                    monster.animationTimer = 0.3;
                    break;
                case this.States.CHASE:
                case this.States.FLEE:
                    monster.animation = 'walk';
                    monster.animationTimer = 0.15;
                    break;
                case this.States.ATTACK:
                    if (!monster.executingAttack) {
                        monster.animation = 'idle';
                        monster.animationTimer = 0.5;
                    }
                    break;
                case this.States.DEAD:
                    monster.animation = 'death';
                    break;
            }
        }

        monster.animationFrame += dt * 8;
    }

    // ============================================================
    // Helpers
    // ============================================================

    _getDirectionFromDelta(dx, dy) {
        const angle = Math.atan2(dy, dx);
        let normalized = angle + Math.PI / 2;
        if (normalized < 0) normalized += Math.PI * 2;
        return Math.floor(normalized / (Math.PI / 4)) % 8;
    }

    /**
     * Mark a monster as dead (called when server confirms death).
     * @param {string} monsterId
     */
    markDead(monsterId) {
        const monster = this.monsters.get(monsterId);
        if (monster && monster.state !== this.States.DEAD) {
            this.handleDeath(monsterId);
        }
    }

    /**
     * Update monster HP from server data.
     * @param {string} monsterId
     * @param {number} hp
     */
    updateMonsterHP(monsterId, hp) {
        const monster = this.monsters.get(monsterId);
        if (monster) {
            const wasAlive = monster.hp > 0;
            monster.hp = Math.max(0, hp);
            monster.hitFlash = 0.15;

            if (wasAlive && monster.hp <= 0) {
                this.handleDeath(monsterId);
            }
        }
    }

    /**
     * Update monster position from server.
     * @param {string} monsterId
     * @param {number} x
     * @param {number} y
     */
    updateMonsterPosition(monsterId, x, y) {
        const monster = this.monsters.get(monsterId);
        if (monster) {
            monster.x = x;
            monster.y = y;
        }
    }

    /**
     * Update monster state from server.
     * @param {string} monsterId
     * @param {object} updates
     */
    updateMonster(monsterId, updates) {
        const monster = this.monsters.get(monsterId);
        if (monster) {
            Object.assign(monster, updates);
        }
    }
}

window.MonsterManager = new MonsterManager();
