/**
 * SkillEffectRenderer — canvas 2D visual effects for skill usage.
 *
 * Renders four effect types per skill activation:
 *   cast     — glow ring at the caster's feet
 *   projectile — moving projectile from caster to target
 *   impact   — expanding ring + 8 particles at the hit point
 *   cooldown — pie-timer overlay drawn over the skill icon
 *
 * Usage:
 *   window.SkillEffectRenderer.spawnCastEffect(x, y, 'fire');
 *   window.SkillEffectRenderer.spawnProjectile(x1, y1, x2, y2, 'fire');
 *   window.SkillEffectRenderer.spawnImpactEffect(x, y, 'fire');
 *   // Inside the game loop:
 *   window.SkillEffectRenderer.update(deltaMs);
 *   window.SkillEffectRenderer.render(ctx);
 *   // Hotbar cooldown overlay:
 *   window.SkillEffectRenderer.drawCooldownIndicator(ctx, x, y, size, progress);
 */
(function (global) {
    'use strict';

    // ─── Colour palette per skill type ───────────────────────────────────────
    var SKILL_COLORS = {
        fire:      { primary: '#FF4500', secondary: '#FF8C00', glow: '#FFD700' },
        ice:       { primary: '#00BFFF', secondary: '#87CEEB', glow: '#E0F8FF' },
        frost:     { primary: '#00BFFF', secondary: '#87CEEB', glow: '#E0F8FF' },
        holy:      { primary: '#FFD700', secondary: '#FFFACD', glow: '#FFFFFF' },
        divine:    { primary: '#FFD700', secondary: '#FFFACD', glow: '#FFFFFF' },
        dark:      { primary: '#4B0082', secondary: '#8B008B', glow: '#DA70D6' },
        shadow:    { primary: '#2F0045', secondary: '#6A0DAD', glow: '#9B59B6' },
        poison:    { primary: '#32CD32', secondary: '#006400', glow: '#7CFC00' },
        lightning: { primary: '#FFD700', secondary: '#FFFF00', glow: '#FFFACD' },
        thunder:   { primary: '#FFD700', secondary: '#FFFF00', glow: '#FFFACD' },
        earth:     { primary: '#8B4513', secondary: '#A0522D', glow: '#D2691E' },
        water:     { primary: '#1E90FF', secondary: '#87CEEB', glow: '#B0E0E6' },
        blood:     { primary: '#8B0000', secondary: '#DC143C', glow: '#FF6347' },
        summon:    { primary: '#8B008B', secondary: '#FF00FF', glow: '#EE82EE' },
        arrow:     { primary: '#8B6914', secondary: '#DAA520', glow: '#F5DEB3' },
        slash:     { primary: '#C0C0C0', secondary: '#FFFFFF', glow: '#E8E8E8' },
        strike:    { primary: '#808080', secondary: '#D3D3D3', glow: '#FFFFFF' },
        spell:     { primary: '#9B59B6', secondary: '#D2B4DE', glow: '#F5EEF8' },
        default:   { primary: '#9B59B6', secondary: '#D2B4DE', glow: '#F5EEF8' },
    };

    // ─── Active effect pools ──────────────────────────────────────────────────
    var _casts        = [];
    var _projectiles  = [];
    var _impacts      = [];

    // ─── Public API ───────────────────────────────────────────────────────────
    var SkillEffectRenderer = {

        /**
         * Spawn a cast glow ring at the caster's world position.
         * @param {number} x
         * @param {number} y
         * @param {string} skillType   e.g. 'fire', 'ice', 'holy'
         * @param {object} [options]   { radius: 20, duration: 400 }
         */
        spawnCastEffect: function (x, y, skillType, options) {
            var opts   = options || {};
            var colors = _colorsFor(skillType);
            _casts.push({
                x:        x,
                y:        y,
                colors:   colors,
                radius:   opts.radius   || 20,
                maxAge:   opts.duration || 400,
                age:      0,
            });
        },

        /**
         * Spawn a moving projectile from (fromX, fromY) to (toX, toY).
         * @param {number} fromX
         * @param {number} fromY
         * @param {number} toX
         * @param {number} toY
         * @param {string} skillType
         * @param {object} [options]   { speed: 300, size: 6 }   (speed in px/sec)
         */
        spawnProjectile: function (fromX, fromY, toX, toY, skillType, options) {
            var opts   = options || {};
            var dx     = toX - fromX;
            var dy     = toY - fromY;
            var dist   = Math.sqrt(dx * dx + dy * dy) || 1;
            var speed  = opts.speed || 300;   // pixels per second
            _projectiles.push({
                x:       fromX,
                y:       fromY,
                toX:     toX,
                toY:     toY,
                vx:      (dx / dist) * speed,
                vy:      (dy / dist) * speed,
                dist:    dist,
                trav:    0,
                size:    opts.size || 6,
                colors:  _colorsFor(skillType),
                trail:   [],
                done:    false,
            });
        },

        /**
         * Spawn an impact explosion at (x, y).
         * @param {number} x
         * @param {number} y
         * @param {string} skillType
         * @param {object} [options]   { radius: 24, particles: 8, duration: 500 }
         */
        spawnImpactEffect: function (x, y, skillType, options) {
            var opts   = options || {};
            var colors = _colorsFor(skillType);
            var count  = opts.particles || 8;
            var parts  = [];
            for (var i = 0; i < count; i++) {
                var angle = (i / count) * Math.PI * 2;
                var speed = 40 + Math.random() * 40;
                parts.push({
                    x: x, y: y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    life: 1.0,
                    decay: 0.9 + Math.random() * 0.5,
                });
            }
            _impacts.push({
                x:      x,
                y:      y,
                colors: colors,
                ring:   0,
                maxRing: opts.radius || 24,
                age:    0,
                maxAge: opts.duration || 500,
                parts:  parts,
            });
        },

        /**
         * Draw a pie-timer cooldown overlay over a hotbar skill icon.
         * Call from the HUD render loop.
         *
         * @param {CanvasRenderingContext2D} ctx
         * @param {number} x      Top-left x of the icon cell
         * @param {number} y      Top-left y of the icon cell
         * @param {number} size   Width/height of the cell
         * @param {number} progress  0.0 (just used, full cooldown) → 1.0 (ready)
         */
        drawCooldownIndicator: function (ctx, x, y, size, progress) {
            if (progress >= 1) return;

            var cx = x + size / 2;
            var cy = y + size / 2;
            var r  = size / 2;

            // Dark overlay
            ctx.save();
            ctx.globalAlpha = 0.55;
            ctx.fillStyle   = '#000000';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            // remaining cooldown arc (clock starts at 12 o'clock = -π/2)
            var start = -Math.PI / 2;
            var end   = start + (1 - progress) * Math.PI * 2;
            ctx.arc(cx, cy, r, start, end, false);
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;

            // Thin progress arc (shows how much is left)
            ctx.strokeStyle = 'rgba(255,255,255,0.7)';
            ctx.lineWidth   = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, r - 1, start, end, false);
            ctx.stroke();
            ctx.restore();
        },

        /**
         * Generate a procedural skill icon canvas for a skill key + type.
         * Used when no server PNG exists and no hotbar icon is available.
         *
         * @param {string} skillKey    e.g. 'fireball'
         * @param {string} skillType   e.g. 'fire'
         * @param {object} [options]   { size: 32 }
         * @returns {HTMLCanvasElement}
         */
        generateSkillIcon: function (skillKey, skillType, options) {
            var opts   = options || {};
            var size   = opts.size || 32;
            var colors = _colorsFor(skillType);

            var canvas = _createCanvas(size, size);
            var ctx    = canvas.getContext('2d');

            // Background gradient
            var grad = ctx.createRadialGradient(size/2, size/2, 2, size/2, size/2, size/2);
            grad.addColorStop(0, colors.glow);
            grad.addColorStop(1, colors.primary);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(size/2, size/2, size/2 - 1, 0, Math.PI * 2);
            ctx.fill();

            // Border
            ctx.strokeStyle = colors.secondary;
            ctx.lineWidth   = 1.5;
            ctx.stroke();

            // Skill type icon overlay (simple symbol)
            ctx.fillStyle   = 'rgba(255,255,255,0.85)';
            ctx.font        = Math.floor(size * 0.45) + 'px sans-serif';
            ctx.textAlign   = 'center';
            ctx.textBaseline= 'middle';
            var symbol = _symbolFor(skillType);
            ctx.fillText(symbol, size / 2, size / 2 + 1);

            return canvas;
        },

        /**
         * Advance all active effects.
         * @param {number} deltaMs   Milliseconds since last frame
         */
        update: function (deltaMs) {
            _updateCasts(deltaMs);
            _updateProjectiles(deltaMs);
            _updateImpacts(deltaMs);
        },

        /**
         * Render all active effects onto the world canvas.
         * Call after entity rendering (above effects layer) in the render loop.
         * @param {CanvasRenderingContext2D} ctx
         */
        render: function (ctx) {
            _renderCasts(ctx);
            _renderProjectiles(ctx);
            _renderImpacts(ctx);
        },

        /** Returns the colour set for a skill type (for external use). */
        colorForSkill: function (skillType) {
            return _colorsFor(skillType);
        },

        /** Returns count of currently active effects (useful for perf debugging). */
        activeCount: function () {
            return _casts.length + _projectiles.length + _impacts.length;
        },
    };

    // ─── Update helpers ───────────────────────────────────────────────────────

    function _updateCasts(dt) {
        for (var i = _casts.length - 1; i >= 0; i--) {
            _casts[i].age += dt;
            if (_casts[i].age >= _casts[i].maxAge) {
                _casts.splice(i, 1);
            }
        }
    }

    function _updateProjectiles(dt) {
        var dtSec = dt / 1000;
        for (var i = _projectiles.length - 1; i >= 0; i--) {
            var p = _projectiles[i];
            if (p.done) { _projectiles.splice(i, 1); continue; }

            // Save trail point
            p.trail.push({ x: p.x, y: p.y });
            if (p.trail.length > 8) p.trail.shift();

            p.x    += p.vx * dtSec;
            p.y    += p.vy * dtSec;
            p.trav += Math.sqrt(p.vx * p.vx + p.vy * p.vy) * dtSec;

            if (p.trav >= p.dist) {
                p.x    = p.toX;
                p.y    = p.toY;
                p.done = true;
            }
        }
    }

    function _updateImpacts(dt) {
        for (var i = _impacts.length - 1; i >= 0; i--) {
            var imp = _impacts[i];
            imp.age  += dt;
            imp.ring += (imp.maxRing / imp.maxAge) * dt;

            // Update particles
            var dtSec = dt / 1000;
            imp.parts.forEach(function (part) {
                part.x    += part.vx * dtSec;
                part.y    += part.vy * dtSec;
                part.vx   *= 0.92;
                part.vy   *= 0.92;
                part.life -= part.decay * dtSec;
            });

            if (imp.age >= imp.maxAge) {
                _impacts.splice(i, 1);
            }
        }
    }

    // ─── Render helpers ───────────────────────────────────────────────────────

    function _renderCasts(ctx) {
        _casts.forEach(function (c) {
            var progress = c.age / c.maxAge;
            var alpha    = Math.sin(progress * Math.PI);       // fade in then out
            var r        = c.radius * (0.4 + progress * 0.6); // expand
            var r2       = r * 1.5;

            ctx.save();
            ctx.globalAlpha = alpha * 0.7;

            // Outer glow
            var glow = ctx.createRadialGradient(c.x, c.y, r * 0.3, c.x, c.y, r2);
            glow.addColorStop(0, c.colors.glow);
            glow.addColorStop(1, 'transparent');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(c.x, c.y, r2, 0, Math.PI * 2);
            ctx.fill();

            // Inner ring
            ctx.strokeStyle = c.colors.primary;
            ctx.lineWidth   = 3 * (1 - progress * 0.5);
            ctx.beginPath();
            ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
            ctx.stroke();

            ctx.restore();
        });
    }

    function _renderProjectiles(ctx) {
        _projectiles.forEach(function (p) {
            if (!p.trail.length) return;
            ctx.save();

            // Trail
            p.trail.forEach(function (pt, idx) {
                var a = (idx / p.trail.length) * 0.5;
                ctx.globalAlpha = a;
                ctx.fillStyle   = p.colors.secondary;
                var sz = (idx / p.trail.length) * p.size * 0.8;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, sz, 0, Math.PI * 2);
                ctx.fill();
            });

            // Head
            ctx.globalAlpha = 1;
            var glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
            glow.addColorStop(0, '#FFFFFF');
            glow.addColorStop(0.4, p.colors.glow);
            glow.addColorStop(1, p.colors.primary);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        });
    }

    function _renderImpacts(ctx) {
        _impacts.forEach(function (imp) {
            var progress = imp.age / imp.maxAge;
            var alpha    = 1 - progress;

            ctx.save();

            // Expanding ring
            ctx.globalAlpha = alpha * 0.9;
            ctx.strokeStyle = imp.colors.primary;
            ctx.lineWidth   = 3 * alpha;
            ctx.beginPath();
            ctx.arc(imp.x, imp.y, imp.ring, 0, Math.PI * 2);
            ctx.stroke();

            // Secondary outer ring (offset)
            ctx.globalAlpha = alpha * 0.4;
            ctx.strokeStyle = imp.colors.glow;
            ctx.lineWidth   = 2 * alpha;
            ctx.beginPath();
            ctx.arc(imp.x, imp.y, imp.ring * 1.3, 0, Math.PI * 2);
            ctx.stroke();

            // Particles
            imp.parts.forEach(function (pt) {
                if (pt.life <= 0) return;
                ctx.globalAlpha = Math.max(0, pt.life) * alpha;
                ctx.fillStyle   = imp.colors.glow;
                var r = 2 + pt.life * 3;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
                ctx.fill();
            });

            ctx.restore();
        });
    }

    // ─── Util ─────────────────────────────────────────────────────────────────

    function _colorsFor(skillType) {
        var key = (skillType || '').toLowerCase();
        return SKILL_COLORS[key] || SKILL_COLORS['default'];
    }

    function _symbolFor(skillType) {
        var symbols = {
            fire: '🔥', ice: '❄', frost: '❄', holy: '✦', divine: '✦',
            dark: '☽',  shadow: '☽', poison: '☠', lightning: '⚡', thunder: '⚡',
            earth: '⬟', water: '≋',  blood: '♥',  summon: '∑',
            arrow: '→',  slash: '⟋',  strike: '✕',  spell: '✦',
        };
        return symbols[(skillType || '').toLowerCase()] || '✦';
    }

    function _createCanvas(w, h) {
        if (typeof OffscreenCanvas !== 'undefined') {
            return new OffscreenCanvas(w, h);
        }
        var c = document.createElement('canvas');
        c.width  = w;
        c.height = h;
        return c;
    }

    // ─── Export ───────────────────────────────────────────────────────────────
    global.SkillEffectRenderer = SkillEffectRenderer;

}(window));
