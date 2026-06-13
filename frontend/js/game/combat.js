/**
 * Aethermoor - Combat UI System (Phase 2)
 *
 * Renders floating damage numbers, buff/debuff icons, skill cooldown
 * overlays, target indicators, attack range circles, combat log entries,
 * and spell hit effects. All visuals are drawn directly to the canvas
 * effect layer for maximum performance.
 *
 * Design decisions:
 * - Damage numbers use a pooled approach with explicit lifetime tracking.
 *   Each number floats upward and fades out over 1.5 seconds, with
 *   different colors for different hit types (crit, miss, block, dodge).
 *   Critical hits are larger and use a golden color for immediate visual
 *   feedback.
 * - Buff/debuff icons are rendered as small squares with a duration bar
 *   underneath. Debuffs get a red border to distinguish them from buffs.
 * - The combat log stores the last 50 entries and categorizes them by
 *   type (info, damage, heal, loot, system) for color-coded display.
 * - Cooldown overlays are drawn as semi-transparent fills on skill bar
 *   slots, showing remaining time as a fraction of max cooldown.
 * - All rendering is done in world space (not screen space) so the
 *   camera can move and the visuals stay anchored to their entities.
 */

class CombatUI {
    constructor() {
        this.damageNumbers = [];
        this.effectIndicators = [];
        this.cooldownOverlays = [];
        this.targetIndicator = null;
        this.attackRangeIndicator = null;
        this.combatLog = [];
        this.maxCombatLog = 50;

        // Damage number colors by type
        this.damageColors = {
            normal: '#ffffff',
            critical: '#ffd700',
            miss: '#808080',
            blocked: '#4a90d9',
            dodged: '#2ecc71'
        };

        // Combat log colors by type
        this.logColors = {
            info: '#a0a0a0',
            damage: '#e74c3c',
            heal: '#2ecc71',
            loot: '#ffd700',
            system: '#4a90d9'
        };

        // Buff/debuff icon registry
        this.buffIcons = {};
        this.debuffIcons = {};

        // Target indicator pulse animation
        this._targetPulse = 0;

        // Range indicator visibility
        this._showRange = false;
    }

    // ============================================================
    // Damage Numbers
    // ============================================================

    showDamageNumber(x, y, amount, type, isCrit, isBlocked, isDodged) {
        let color, text, size;

        if (isDodged) {
            color = this.damageColors.dodged;
            text = 'DODGE';
            size = 14;
        } else if (isBlocked) {
            color = this.damageColors.blocked;
            text = 'BLOCKED';
            size = 12;
        } else if (amount === 0 || amount === 'miss') {
            color = this.damageColors.miss;
            text = 'MISS';
            size = 12;
        } else if (isCrit) {
            color = this.damageColors.critical;
            text = Math.floor(amount).toString();
            size = 20;
        } else {
            color = this.damageColors.normal;
            text = Math.floor(amount).toString();
            size = 14;
        }

        // Add slight random offset so overlapping hits don't stack perfectly
        const offsetX = (Math.random() - 0.5) * 20;
        const offsetY = (Math.random() - 0.5) * 10;

        this.damageNumbers.push({
            x: x + offsetX,
            y: y + offsetY,
            text: text,
            color: color,
            size: size,
            startTime: performance.now(),
            duration: 1500,
            type: type || 'normal'
        });

        // Cap damage numbers to prevent memory issues during heavy combat
        if (this.damageNumbers.length > 100) {
            this.damageNumbers = this.damageNumbers.slice(-80);
        }
    }

    // ============================================================
    // Skill Cooldown Overlays
    // ============================================================

    showSkillCooldown(slotIndex, duration, maxDuration) {
        // Remove existing cooldown for this slot
        this.cooldownOverlays = this.cooldownOverlays.filter(cd => cd.slot !== slotIndex);

        this.cooldownOverlays.push({
            slot: slotIndex,
            duration: duration,
            maxDuration: maxDuration,
            startTime: performance.now()
        });

        // Also update the DOM skill bar if it exists
        this._updateSkillBarDOM(slotIndex, duration, maxDuration);
    }

    _updateSkillBarDOM(slotIndex, duration, maxDuration) {
        const slotEl = document.querySelector(`.skill-slot[data-slot="${slotIndex}"]`);
        if (!slotEl) return;

        let cdEl = slotEl.querySelector('.skill-cooldown-overlay');
        if (!cdEl) {
            cdEl = document.createElement('div');
            cdEl.className = 'skill-cooldown-overlay';
            cdEl.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:bold;pointer-events:none;';
            slotEl.style.position = 'relative';
            slotEl.appendChild(cdEl);
        }

        if (duration > 0) {
            cdEl.style.display = 'flex';
            cdEl.textContent = Math.ceil(duration) + 's';
            // Fill from bottom to show remaining time
            const pct = (duration / maxDuration) * 100;
            cdEl.style.background = `linear-gradient(to top, rgba(0,0,0,0.7) ${pct}%, transparent ${pct}%)`;
        } else {
            cdEl.style.display = 'none';
        }
    }

    // ============================================================
    // Buff/Debuff Icons
    // ============================================================

    showBuffIcon(x, y, buff) {
        // Remove existing buff icon with same id
        this.effectIndicators = this.effectIndicators.filter(
            ind => !(ind.type === 'buff' && ind.id === buff.id)
        );

        this.effectIndicators.push({
            type: 'buff',
            id: buff.id || buff.name,
            x: x,
            y: y,
            name: buff.name || 'Buff',
            icon: buff.icon || null,
            duration: buff.duration || 0,
            maxDuration: buff.maxDuration || buff.duration || 0,
            startTime: performance.now(),
            color: buff.color || '#4a90d9'
        });
    }

    showDebuffIcon(x, y, debuff) {
        // Remove existing debuff icon with same id
        this.effectIndicators = this.effectIndicators.filter(
            ind => !(ind.type === 'debuff' && ind.id === debuff.id)
        );

        this.effectIndicators.push({
            type: 'debuff',
            id: debuff.id || debuff.name,
            x: x,
            y: y,
            name: debuff.name || 'Debuff',
            icon: debuff.icon || null,
            duration: debuff.duration || 0,
            maxDuration: debuff.maxDuration || debuff.duration || 0,
            startTime: performance.now(),
            color: debuff.color || '#e74c3c'
        });
    }

    // ============================================================
    // Target Indicator
    // ============================================================

    showTargetIndicator(entity) {
        if (!entity) {
            this.targetIndicator = null;
            return;
        }

        this.targetIndicator = {
            x: entity.x,
            y: entity.y,
            width: entity.width || 32,
            height: entity.height || 48,
            color: entity.isEnemy ? '#e74c3c' : '#4a90d9',
            startTime: performance.now()
        };
    }

    // ============================================================
    // Attack Range Indicator
    // ============================================================

    showAttackRange(x, y, range) {
        this.attackRangeIndicator = {
            x: x,
            y: y,
            range: range,
            visible: true
        };
    }

    hideAttackRange() {
        this.attackRangeIndicator = null;
    }

    toggleAttackRange() {
        this._showRange = !this._showRange;
    }

    // ============================================================
    // Combat Log
    // ============================================================

    addCombatLogEntry(message, type) {
        type = type || 'info';
        this.combatLog.unshift({
            message: message,
            type: type,
            timestamp: Date.now(),
            color: this.logColors[type] || this.logColors.info
        });

        // Trim to max entries
        if (this.combatLog.length > this.maxCombatLog) {
            this.combatLog.length = this.maxCombatLog;
        }

        // Also update DOM combat log if it exists
        this._updateCombatLogDOM(message, type);
    }

    _updateCombatLogDOM(message, type) {
        const logEl = document.getElementById('combat-log');
        if (!logEl) return;

        const entry = document.createElement('div');
        entry.className = 'combat-log-entry';
        entry.style.color = this.logColors[type] || '#a0a0a0';
        entry.textContent = message;
        logEl.appendChild(entry);

        // Keep only last 50 DOM entries
        while (logEl.children.length > 50) {
            logEl.removeChild(logEl.firstChild);
        }

        // Auto-scroll to bottom
        logEl.scrollTop = logEl.scrollHeight;
    }

    // ============================================================
    // Visual Effects
    // ============================================================

    showEffectEffect(x, y, effectType, color) {
        // Spawn particle effect for spell hits, explosions, etc.
        if (window.ParticleSystem) {
            const templateMap = {
                spell_hit: 'explosion',
                explosion: 'explosion',
                heal: 'holy',
                shield: 'ice',
                poison: 'shadow',
                fire: 'fire',
                lightning: 'lightning'
            };
            const template = templateMap[effectType] || 'fire';
            window.ParticleSystem.emitBurst(x, y, 15, {
                template: template,
                spreadX: 30,
                spreadY: 30
            });
        }
    }

    // ============================================================
    // Update — called every fixed timestep
    // ============================================================

    update(dt) {
        const now = performance.now();

        // Update damage numbers (float up and fade)
        this.damageNumbers = this.damageNumbers.filter(dn => {
            const age = now - dn.startTime;
            return age < dn.duration;
        });

        // Update buff/debuff durations and remove expired
        this.effectIndicators = this.effectIndicators.filter(ind => {
            const age = (now - ind.startTime) / 1000; // convert to seconds
            return age < ind.maxDuration;
        });

        // Update cooldown overlays
        this.cooldownOverlays = this.cooldownOverlays.filter(cd => {
            const elapsed = (now - cd.startTime) / 1000;
            const remaining = cd.duration - elapsed;
            if (remaining <= 0) {
                this._updateSkillBarDOM(cd.slot, 0, cd.maxDuration);
                return false;
            }
            // Update DOM periodically (every 250ms to avoid excessive DOM writes)
            if (Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) {
                this._updateSkillBarDOM(cd.slot, remaining, cd.maxDuration);
            }
            return true;
        });

        // Update target indicator pulse
        this._targetPulse += dt * 3;

        // Update attack range indicator position to follow player
        if (this._showRange && window.GameState) {
            const player = window.GameState.player;
            this.showAttackRange(player.x, player.y, 80);
        }
    }

    // ============================================================
    // Render — draws all combat visuals to the effects layer
    // ============================================================

    render(ctx, camera) {
        if (!ctx || !camera) return;

        const zoom = camera.zoom || 1;

        // Draw target indicator
        this._renderTargetIndicator(ctx, camera, zoom);

        // Draw attack range indicator
        this._renderAttackRange(ctx, camera, zoom);

        // Draw damage numbers
        this._renderDamageNumbers(ctx, camera, zoom);

        // Draw buff/debuff icons
        this._renderEffectIndicators(ctx, camera, zoom);

        // Draw telegraph indicators for monster attacks
        this._renderTelegraphs(ctx, camera, zoom);
    }

    _renderTargetIndicator(ctx, camera, zoom) {
        if (!this.targetIndicator) return;

        const ti = this.targetIndicator;
        const screenX = (ti.x - camera.x) * zoom;
        const screenY = (ti.y - camera.y) * zoom;
        const w = (ti.width || 32) * zoom;
        const h = (ti.height || 48) * zoom;

        // Pulsing border
        const pulse = 0.5 + Math.sin(this._targetPulse) * 0.3;
        ctx.save();
        ctx.strokeStyle = ti.color;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 2 * zoom;
        ctx.setLineDash([4 * zoom, 4 * zoom]);
        ctx.lineDashOffset = -this._targetPulse * 10;
        ctx.strokeRect(screenX - 2 * zoom, screenY - 2 * zoom, w + 4 * zoom, h + 4 * zoom);
        ctx.restore();

        // Corner brackets
        ctx.save();
        ctx.strokeStyle = ti.color;
        ctx.lineWidth = 2 * zoom;
        const bracketLen = 8 * zoom;

        // Top-left
        ctx.beginPath();
        ctx.moveTo(screenX - 4 * zoom, screenY + bracketLen);
        ctx.lineTo(screenX - 4 * zoom, screenY - 4 * zoom);
        ctx.lineTo(screenX + bracketLen, screenY - 4 * zoom);
        ctx.stroke();

        // Top-right
        ctx.beginPath();
        ctx.moveTo(screenX + w - bracketLen, screenY - 4 * zoom);
        ctx.lineTo(screenX + w + 4 * zoom, screenY - 4 * zoom);
        ctx.lineTo(screenX + w + 4 * zoom, screenY + bracketLen);
        ctx.stroke();

        // Bottom-left
        ctx.beginPath();
        ctx.moveTo(screenX - 4 * zoom, screenY + h - bracketLen);
        ctx.lineTo(screenX - 4 * zoom, screenY + h + 4 * zoom);
        ctx.lineTo(screenX + bracketLen, screenY + h + 4 * zoom);
        ctx.stroke();

        // Bottom-right
        ctx.beginPath();
        ctx.moveTo(screenX + w - bracketLen, screenY + h + 4 * zoom);
        ctx.lineTo(screenX + w + 4 * zoom, screenY + h + 4 * zoom);
        ctx.lineTo(screenX + w + 4 * zoom, screenY + h - bracketLen);
        ctx.stroke();

        ctx.restore();
    }

    _renderAttackRange(ctx, camera, zoom) {
        if (!this.attackRangeIndicator || !this.attackRangeIndicator.visible) return;

        const ri = this.attackRangeIndicator;
        const screenX = (ri.x - camera.x) * zoom;
        const screenY = (ri.y - camera.y) * zoom;
        const radius = ri.range * zoom;

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.25)';
        ctx.lineWidth = 1.5 * zoom;
        ctx.setLineDash([6 * zoom, 6 * zoom]);
        ctx.beginPath();
        ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Subtle fill
        ctx.fillStyle = 'rgba(255, 215, 0, 0.05)';
        ctx.fill();
        ctx.restore();
    }

    _renderDamageNumbers(ctx, camera, zoom) {
        const now = performance.now();

        for (let i = 0; i < this.damageNumbers.length; i++) {
            const dn = this.damageNumbers[i];
            const age = now - dn.startTime;
            if (age > dn.duration) continue;

            const progress = age / dn.duration;
            const alpha = 1 - progress;
            // Float upward with easing
            const yOffset = -progress * progress * 60;

            const screenX = (dn.x - camera.x) * zoom;
            const screenY = (dn.y - camera.y) * zoom + yOffset * zoom;

            // Skip off-screen
            if (screenX < -100 || screenX > camera.screenWidth + 100 ||
                screenY < -100 || screenY > camera.screenHeight + 100) continue;

            ctx.save();
            ctx.globalAlpha = alpha;

            // Text shadow for readability
            ctx.font = 'bold ' + (dn.size * zoom) + 'px Consolas, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            // Black outline
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
            ctx.lineWidth = 3 * zoom;
            ctx.strokeText(dn.text, screenX, screenY);

            // Main text
            ctx.fillStyle = dn.color;
            ctx.fillText(dn.text, screenX, screenY);

            // Extra glow for critical hits
            if (dn.size >= 20) {
                ctx.globalAlpha = alpha * 0.3;
                ctx.fillStyle = '#fff';
                ctx.fillText(dn.text, screenX, screenY);
            }

            ctx.restore();
        }
    }

    _renderEffectIndicators(ctx, camera, zoom) {
        const now = performance.now();
        const iconSize = 24 * zoom;
        const barHeight = 3 * zoom;
        const gap = 2 * zoom;

        for (let i = 0; i < this.effectIndicators.length; i++) {
            const ind = this.effectIndicators[i];
            const age = (now - ind.startTime) / 1000;
            const remaining = Math.max(0, ind.maxDuration - age);
            const pct = ind.maxDuration > 0 ? remaining / ind.maxDuration : 0;

            // Position: stack horizontally above entity
            const baseX = (ind.x - camera.x) * zoom;
            const baseY = (ind.y - camera.y) * zoom - iconSize - 10 * zoom;
            const offsetX = i * (iconSize + gap);
            const screenX = baseX + offsetX;
            const screenY = baseY;

            // Skip off-screen
            if (screenX < -50 || screenX > camera.screenWidth + 50) continue;

            ctx.save();

            // Icon background
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.fillRect(screenX, screenY, iconSize, iconSize);

            // Icon border
            ctx.strokeStyle = ind.type === 'debuff' ? '#e74c3c' : ind.color;
            ctx.lineWidth = ind.type === 'debuff' ? 2 * zoom : 1 * zoom;
            ctx.strokeRect(screenX, screenY, iconSize, iconSize);

            // Icon (placeholder colored square if no sprite)
            if (ind.icon && window.AssetLoader) {
                const img = window.AssetLoader.get(ind.icon);
                if (img) {
                    ctx.drawImage(img, screenX, screenY, iconSize, iconSize);
                } else {
                    ctx.fillStyle = ind.color;
                    ctx.fillRect(screenX + 2 * zoom, screenY + 2 * zoom, iconSize - 4 * zoom, iconSize - 4 * zoom);
                }
            } else {
                ctx.fillStyle = ind.color;
                ctx.globalAlpha = 0.5;
                ctx.fillRect(screenX + 2 * zoom, screenY + 2 * zoom, iconSize - 4 * zoom, iconSize - 4 * zoom);
                ctx.globalAlpha = 1;
            }

            // Duration bar
            const barY = screenY + iconSize + 1 * zoom;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(screenX, barY, iconSize, barHeight);
            ctx.fillStyle = ind.type === 'debuff' ? '#e74c3c' : '#2ecc71';
            ctx.fillRect(screenX, barY, iconSize * pct, barHeight);

            // Duration text
            ctx.font = (8 * zoom) + 'px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fff';
            ctx.fillText(Math.ceil(remaining) + 's', screenX + iconSize / 2, barY + barHeight + 8 * zoom);

            ctx.restore();
        }
    }

    _renderTelegraphs(ctx, camera, zoom) {
        // Render telegraph indicators from MonsterManager
        if (!window.MonsterManager) return;

        for (const monster of window.MonsterManager.monsters.values()) {
            if (!monster.executingAttack || !monster.currentAbility) continue;

            const screenX = (monster.x - camera.x) * zoom;
            const screenY = (monster.y - camera.y) * zoom;

            // Telegraph progress (0 = just started, 1 = about to hit)
            const progress = 1 - (monster.telegraphTimer / monster.telegraphDuration);
            const alpha = 0.3 + progress * 0.5;
            const radius = (monster.currentAbility.range || monster.attackRange) * zoom;

            ctx.save();
            ctx.globalAlpha = alpha;

            // Red warning circle
            const color = monster.currentAbility.telegraphColor || '#ff0000';
            ctx.strokeStyle = color;
            ctx.lineWidth = 3 * zoom;
            ctx.setLineDash([8 * zoom, 4 * zoom]);
            ctx.lineDashOffset = -progress * 20;
            ctx.beginPath();
            ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
            ctx.stroke();

            // Filling circle that grows with progress
            ctx.fillStyle = color;
            ctx.globalAlpha = alpha * progress * 0.3;
            ctx.beginPath();
            ctx.arc(screenX, screenY, radius * progress, 0, Math.PI * 2);
            ctx.fill();

            // Warning text
            ctx.globalAlpha = alpha;
            ctx.font = 'bold ' + (12 * zoom) + 'px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff0000';
            ctx.strokeStyle = 'rgba(0,0,0,0.8)';
            ctx.lineWidth = 2 * zoom;
            ctx.strokeText('!', screenX, screenY - radius - 10 * zoom);
            ctx.fillText('!', screenX, screenY - radius - 10 * zoom);

            ctx.restore();
        }
    }

    // ============================================================
    // Utility
    // ============================================================

    clearDamageNumbers() {
        this.damageNumbers = [];
    }

    clearAll() {
        this.damageNumbers = [];
        this.effectIndicators = [];
        this.cooldownOverlays = [];
        this.targetIndicator = null;
        this.attackRangeIndicator = null;
        this.combatLog = [];
    }

    getCombatLog() {
        return this.combatLog;
    }
}

window.CombatUI = new CombatUI();
