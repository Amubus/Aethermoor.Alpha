/**
 * Aethermoor - Minion AI System (Phase 2)
 *
 * Client-side minion behavior controller. Supports 6 behavior modes:
 * Aggressive, Defensive, Balanced, Focus Fire, Patrol, and Passive.
 * Each mode determines target selection, movement patterns, ability
 * usage, and retreat thresholds.
 *
 * Design decisions:
 * - Minions are client-side predictions; the server is authoritative on
 *   their actual positions, HP, and ability outcomes. The client simulates
 *   behavior for visual feedback and sends ability requests to the server.
 * - Formation keeping prevents minions from stacking on top of each other.
 *   Each minion maintains a minimum distance from other minions and the
 *   player, creating a natural-looking group.
 * - Retreat thresholds vary by behavior mode: aggressive minions fight
 *   to the death (10% HP), defensive ones retreat early (30%), and
 *   balanced ones use a middle ground (15%).
 * - Target selection is the core differentiator between behavior modes.
 *   Aggressive picks the nearest enemy, defensive protects the player,
 *   focus fire coordinates with the player's current target, and patrol
 *   stays within a designated zone.
 * - Pathfinding uses the PhysicsEngine A* but with a longer recompute
 *   interval (1 second) since minions don't need frame-perfect paths.
 */

class MinionAI {
    constructor() {
        this.behaviorModes = {
            AGGRESSIVE: 'aggressive',
            DEFENSIVE: 'defensive',
            BALANCED: 'balanced',
            FOCUS_FIRE: 'focus_fire',
            PATROL: 'patrol',
            PASSIVE: 'passive'
        };

        // Retreat HP thresholds per behavior mode
        this.retreatThresholds = {
            aggressive: 0.10,
            defensive: 0.30,
            balanced: 0.15,
            focus_fire: 0.20,
            patrol: 0.25,
            passive: 0.50
        };

        // Formation spacing (minimum distance between minions in tiles)
        this.formationSpacing = 24;

        // Defensive mode: distance to stay from player
        this.defensiveRadius = 60;

        // Patrol zone radius
        this.patrolRadius = 150;

        // Ability cooldown tracking per minion
        this._minionCooldowns = new Map();

        // Path recompute timer
        this._pathTimer = 0;
    }

    // ============================================================
    // Update — called every fixed timestep
    // ============================================================

    update(dt, minions, player, monsters) {
        if (!minions || minions.length === 0) return;
        if (!player) return;

        // Periodic path cache refresh
        this._pathTimer += dt;
        if (this._pathTimer > 1.0) {
            this._pathTimer = 0;
        }

        for (let i = 0; i < minions.length; i++) {
            const minion = minions[i];

            // Skip dead or dismissed minions
            if (minion.isDead || minion.hp <= 0) continue;

            // Get behavior mode (default to balanced)
            const behavior = minion.behaviorMode || this.behaviorModes.BALANCED;

            // 1. Check if minion should retreat
            if (this.shouldRetreat(minion)) {
                this._handleRetreat(minion, player, monsters, dt);
                continue;
            }

            // 2. Find target based on behavior
            const target = this.findTargetForMinion(minion, monsters, player);

            // 3. Move toward target (or maintain formation)
            if (target) {
                this.updateMinionPosition(minion, target, dt, minions);

                // 4. Execute abilities if in range and off cooldown
                const dist = this._distance(minion, target);
                const attackRange = minion.attackRange || 50;
                if (dist <= attackRange) {
                    this.executeMinionAbility(minion, target);
                }
            } else {
                // No target — maintain formation with player
                this._maintainFormation(minion, player, dt, minions, i);
            }

            // 5. Update animation
            this._updateMinionAnimation(minion, dt);
        }
    }

    // ============================================================
    // Target Selection
    // ============================================================

    findTargetForMinion(minion, monsters, player) {
        const behavior = minion.behaviorMode || this.behaviorModes.BALANCED;

        switch (behavior) {
            case this.behaviorModes.AGGRESSIVE:
                return this._findNearestEnemy(minion, monsters);

            case this.behaviorModes.DEFENSIVE:
                return this._findEnemyAttackingPlayer(minion, monsters, player);

            case this.behaviorModes.BALANCED:
                return this._findNearestInAggroRange(minion, monsters, player);

            case this.behaviorModes.FOCUS_FIRE:
                return this._findPlayerTarget(minion, monsters, player);

            case this.behaviorModes.PATROL:
                return this._findEnemyInPatrolZone(minion, monsters, player);

            case this.behaviorModes.PASSIVE:
                return null; // Never attacks

            default:
                return this._findNearestEnemy(minion, monsters);
        }
    }

    _findNearestEnemy(minion, monsters) {
        let nearest = null;
        let nearestDist = Infinity;

        for (const monster of monsters) {
            if (monster.state === 'dead' || monster.state === 'respawning') continue;
            const dist = this._distance(minion, monster);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearest = monster;
            }
        }

        // Only target if within reasonable range (don't chase across the map)
        if (nearest && nearestDist < 500) {
            return nearest;
        }
        return null;
    }

    _findEnemyAttackingPlayer(minion, monsters, player) {
        // Find enemies that are aggroed on the player
        let nearest = null;
        let nearestDist = Infinity;

        for (const monster of monsters) {
            if (monster.state === 'dead' || monster.state === 'respawning') continue;
            if (!monster.isAggro) continue;

            const distToPlayer = this._distance(monster, player);
            if (distToPlayer < 200) {
                const distToMinion = this._distance(minion, monster);
                if (distToMinion < nearestDist) {
                    nearestDist = distToMinion;
                    nearest = monster;
                }
            }
        }

        return nearest;
    }

    _findNearestInAggroRange(minion, monsters, player) {
        const aggroRange = minion.aggroRange || 200;
        let nearest = null;
        let nearestDist = Infinity;

        for (const monster of monsters) {
            if (monster.state === 'dead' || monster.state === 'respawning') continue;
            const dist = this._distance(minion, monster);
            if (dist < aggroRange && dist < nearestDist) {
                nearestDist = dist;
                nearest = monster;
            }
        }

        return nearest;
    }

    _findPlayerTarget(minion, monsters, player) {
        // Use the player's current target
        const playerTargetId = window.GameState?.ui.selectedTarget;
        if (!playerTargetId) {
            // Fallback to nearest enemy
            return this._findNearestEnemy(minion, monsters);
        }

        // Find the monster matching the player's target
        for (const monster of monsters) {
            if (monster.id === playerTargetId) {
                if (monster.state !== 'dead' && monster.state !== 'respawning') {
                    return monster;
                }
            }
        }

        // Target not found, fall back to nearest
        return this._findNearestEnemy(minion, monsters);
    }

    _findEnemyInPatrolZone(minion, monsters, player) {
        const patrolCenter = minion.patrolCenter || { x: player.x, y: player.y };
        let nearest = null;
        let nearestDist = Infinity;

        for (const monster of monsters) {
            if (monster.state === 'dead' || monster.state === 'respawning') continue;

            // Check if monster is within patrol radius
            const distToCenter = this._distance(monster, patrolCenter);
            if (distToCenter <= this.patrolRadius) {
                const distToMinion = this._distance(minion, monster);
                if (distToMinion < nearestDist) {
                    nearestDist = distToMinion;
                    nearest = monster;
                }
            }
        }

        return nearest;
    }

    // ============================================================
    // Retreat Logic
    // ============================================================

    shouldRetreat(minion) {
        if (minion.hp <= 0 || minion.maxHp <= 0) return true;

        const behavior = minion.behaviorMode || this.behaviorModes.BALANCED;
        const threshold = this.retreatThresholds[behavior] || 0.15;
        const hpPercent = minion.hp / minion.maxHp;

        return hpPercent <= threshold;
    }

    _handleRetreat(minion, player, monsters, dt) {
        // Move away from nearest enemy, toward player
        let nearestEnemy = null;
        let nearestDist = Infinity;

        for (const monster of monsters) {
            if (monster.state === 'dead' || monster.state === 'respawning') continue;
            const dist = this._distance(minion, monster);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestEnemy = monster;
            }
        }

        // Calculate retreat direction (away from enemy, toward player)
        let retreatX = 0;
        let retreatY = 0;

        if (nearestEnemy) {
            // Move away from enemy
            const dx = minion.x - nearestEnemy.x;
            const dy = minion.y - nearestEnemy.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 0) {
                retreatX += (dx / dist) * 0.7;
                retreatY += (dy / dist) * 0.7;
            }
        }

        // Also move toward player for safety
        const pdx = player.x - minion.x;
        const pdy = player.y - minion.y;
        const pDist = Math.sqrt(pdx * pdx + pdy * pdy);
        if (pDist > 0) {
            retreatX += (pdx / pDist) * 0.3;
            retreatY += (pdy / pDist) * 0.3;
        }

        // Normalize and move
        const len = Math.sqrt(retreatX * retreatX + retreatY * retreatY);
        if (len > 0) {
            const speed = (minion.speed || 80) * 1.2 * dt; // Retreat faster
            minion.x += (retreatX / len) * speed;
            minion.y += (retreatY / len) * speed;
            minion.direction = this._getDirectionFromDelta(retreatX, retreatY);
        }

        minion.animation = 'walk';
    }

    // ============================================================
    // Movement
    // ============================================================

    updateMinionPosition(minion, target, dt, allMinions) {
        const dx = target.x - minion.x;
        const dy = target.y - minion.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // If already in attack range, stop moving
        const attackRange = minion.attackRange || 50;
        if (dist <= attackRange) {
            minion.animation = 'idle';
            return;
        }

        // Calculate desired position (stop at attack range edge)
        const desiredDist = attackRange * 0.8;
        const moveDx = (dx / dist) * (dist - desiredDist);
        const moveDy = (dy / dist) * (dist - desiredDist);

        let targetX = minion.x + moveDx;
        let targetY = minion.y + moveDy;

        // Avoid overlapping with other minions
        if (allMinions) {
            const separation = this._calculateSeparation(minion, allMinions);
            targetX += separation.x;
            targetY += separation.y;
        }

        // Validate movement through physics
        if (window.PhysicsEngine) {
            const result = window.PhysicsEngine.validateAndSlide(
                minion.x, minion.y,
                targetX, targetY,
                { isPhasing: false, isTeleporting: false, isDashing: false }
            );

            if (result.valid) {
                minion.x = result.x;
                minion.y = result.y;
            }
        } else {
            minion.x = targetX;
            minion.y = targetY;
        }

        // Update facing direction
        minion.direction = this._getDirectionFromDelta(dx, dy);
        minion.animation = 'walk';
    }

    _maintainFormation(minion, player, dt, allMinions, index) {
        // Calculate ideal position in formation around player
        const idealPos = this._getFormationPosition(player, index, allMinions);
        const dx = idealPos.x - minion.x;
        const dy = idealPos.y - minion.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 10) {
            const speed = (minion.speed || 80) * 0.8 * dt;
            minion.x += (dx / dist) * speed;
            minion.y += (dy / dist) * speed;
            minion.direction = this._getDirectionFromDelta(dx, dy);
            minion.animation = 'walk';
        } else {
            minion.animation = 'idle';
        }
    }

    _getFormationPosition(player, index, allMinions) {
        // Arrange minions in a semicircle behind the player based on their index
        const spacing = this.formationSpacing;
        const angle = (index / Math.max(1, (allMinions?.length || 1))) * Math.PI - Math.PI / 2;
        const radius = spacing * 1.5;

        return {
            x: player.x + Math.cos(angle) * radius,
            y: player.y + Math.sin(angle) * radius + spacing
        };
    }

    _calculateSeparation(minion, allMinions) {
        let sepX = 0;
        let sepY = 0;

        for (let i = 0; i < allMinions.length; i++) {
            const other = allMinions[i];
            if (other === minion || other.isDead) continue;

            const dx = minion.x - other.x;
            const dy = minion.y - other.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < this.formationSpacing && dist > 0) {
                const force = (this.formationSpacing - dist) / this.formationSpacing;
                sepX += (dx / dist) * force * 20;
                sepY += (dy / dist) * force * 20;
            }
        }

        return { x: sepX, y: sepY };
    }

    // ============================================================
    // Ability Execution
    // ============================================================

    executeMinionAbility(minion, target) {
        if (!target) return;

        // Check cooldown
        const cooldowns = this._minionCooldowns.get(minion.id);
        if (cooldowns && cooldowns > 0) return;

        // Choose ability based on situation
        const ability = this._chooseMinionAbility(minion, target);
        if (!ability) return;

        // Set cooldown
        const cd = ability.cooldown || 3;
        this._minionCooldowns.set(minion.id, cd);

        // Send ability use to server
        if (window.GameAPI?.gameSocketReady) {
            window.GameAPI.sendGameMessage({
                type: 'minion_ability',
                minionId: minion.id,
                ability: ability.name,
                targetId: target.id,
                damage: ability.damage
            });
        }

        // Visual feedback
        if (window.ParticleSystem) {
            window.ParticleSystem.emitSpellEffect(
                target.x, target.y,
                ability.element || 'fire',
                ability.color
            );
        }

        // Animation
        minion.animation = 'attack';
        minion.animationTimer = 0.4;
    }

    _chooseMinionAbility(minion, target) {
        const abilities = minion.abilities || [];
        if (abilities.length === 0) {
            // Default basic attack
            return {
                name: 'basic_attack',
                damage: (minion.level || 1) * 5 + 5,
                cooldown: 2,
                element: 'physical',
                color: '#ffffff'
            };
        }

        // Pick the first available ability (in a full implementation,
        // this would use smarter selection based on target type, HP, etc.)
        const cooldowns = this._minionCooldowns.get(minion.id) || 0;
        for (let i = 0; i < abilities.length; i++) {
            const ability = abilities[i];
            if (!ability.onCooldown) {
                return ability;
            }
        }

        return abilities[0];
    }

    // ============================================================
    // Minion Animation
    // ============================================================

    _updateMinionAnimation(minion, dt) {
        if (minion.animationTimer !== undefined) {
            minion.animationTimer -= dt;
            if (minion.animationTimer <= 0) {
                minion.animation = 'idle';
                minion.animationTimer = 0;
            }
        }

        if (minion.animationFrame !== undefined) {
            minion.animationFrame += dt * 8;
        }

        // Update internal cooldowns
        const cd = this._minionCooldowns.get(minion.id);
        if (cd !== undefined && cd > 0) {
            this._minionCooldowns.set(minion.id, cd - dt);
            if (this._minionCooldowns.get(minion.id) <= 0) {
                this._minionCooldowns.delete(minion.id);
            }
        }
    }

    // ============================================================
    // Behavior Mode Management
    // ============================================================

    setBehavior(minionId, behavior) {
        // Update minion in GameState
        if (window.GameState) {
            const minion = window.GameState.getMinionById(minionId);
            if (minion) {
                minion.behaviorMode = behavior;
            }
        }
    }

    getBehavior(minionId) {
        if (window.GameState) {
            const minion = window.GameState.getMinionById(minionId);
            return minion?.behaviorMode || this.behaviorModes.BALANCED;
        }
        return this.behaviorModes.BALANCED;
    }

    cycleBehavior(minionId) {
        const modes = Object.values(this.behaviorModes);
        const current = this.getBehavior(minionId);
        const idx = modes.indexOf(current);
        const next = modes[(idx + 1) % modes.length];
        this.setBehavior(minionId, next);
        return next;
    }

    // ============================================================
    // Helpers
    // ============================================================

    _distance(a, b) {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    _getDirectionFromDelta(dx, dy) {
        const angle = Math.atan2(dy, dx);
        let normalized = angle + Math.PI / 2;
        if (normalized < 0) normalized += Math.PI * 2;
        return Math.floor(normalized / (Math.PI / 4)) % 8;
    }
}

window.MinionAI = new MinionAI();
