/**
 * Aethermoor - Particle System (Phase 2)
 *
 * Efficient particle system with object pooling. Pre-allocates particles
 * at startup and reuses dead ones instead of creating/destroying objects
 * every frame, which prevents garbage collection spikes during combat.
 *
 * Design decisions:
 * - Pool of 500 particles is enough for typical combat scenes. When the
 *   pool is exhausted, new emissions are silently dropped rather than
 *   allocating new objects (this keeps memory bounded).
 * - Each particle stores its own velocity, lifetime, color, size curve,
 *   gravity, and rotation so effects can be highly varied without
 *   needing separate particle classes.
 * - Shape rendering (circle/square/star) is done with simple canvas paths
 *   rather than sprites for performance. If sprite particles are needed
 *   later, the pool can be extended.
 * - Environmental particles (rain, snow) use a separate array so they
 *   don't compete with combat particles for pool slots.
 * - Templates define common effect configurations so callers just pass
 *   a template name instead of 15 individual parameters.
 */

class ParticleSystem {
    constructor() {
        this.particles = [];
        this.maxParticles = 500;
        this.activeCount = 0;

        this.emitters = [];

        this.environmentalParticles = [];
        this.currentWeather = 'none';

        this.templates = {};

        this._initPool();
        this._initTemplates();
    }

    _initPool() {
        for (var i = 0; i < this.maxParticles; i++) {
            this.particles.push(this._createParticle());
        }
    }

    _createParticle() {
        return {
            active: false,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            lifetime: 0,
            maxLifetime: 0,
            age: 0,
            color: '#ffffff',
            size: 2,
            startSize: 2,
            endSize: 0,
            gravity: 0,
            fade: true,
            shape: 'circle',
            rotation: 0,
            rotationSpeed: 0,
            blend: 'source-over'
        };
    }

    _getParticle() {
        for (var i = 0; i < this.particles.length; i++) {
            if (!this.particles[i].active) {
                return this.particles[i];
            }
        }
        return null;
    }

    _initTemplates() {
        this.templates.fire = {
            color: ['#ff4500', '#ff6347', '#ff8c00', '#ffd700'],
            size: [2, 6],
            speed: [1, 3],
            lifetime: [300, 800],
            gravity: -0.02,
            fade: true,
            blend: 'lighter',
            shape: 'circle'
        };

        this.templates.ice = {
            color: ['#87ceeb', '#b0e0e6', '#e0ffff', '#ffffff'],
            size: [2, 5],
            speed: [0.5, 2],
            lifetime: [400, 1000],
            gravity: 0.01,
            fade: true,
            blend: 'lighter',
            shape: 'circle'
        };

        this.templates.lightning = {
            color: ['#ffff00', '#ffd700', '#ffffff'],
            size: [1, 3],
            speed: [3, 8],
            lifetime: [100, 300],
            gravity: 0,
            fade: true,
            blend: 'lighter',
            shape: 'circle'
        };

        this.templates.shadow = {
            color: ['#4a0e4e', '#6b1f6f', '#2d0a30', '#800080'],
            size: [3, 8],
            speed: [0.5, 2],
            lifetime: [500, 1200],
            gravity: 0,
            fade: true,
            blend: 'source-over',
            shape: 'circle'
        };

        this.templates.holy = {
            color: ['#fff8dc', '#ffd700', '#ffffff', '#fffacd'],
            size: [2, 6],
            speed: [0.5, 2],
            lifetime: [500, 1200],
            gravity: -0.01,
            fade: true,
            blend: 'lighter',
            shape: 'star'
        };

        this.templates.blood = {
            color: ['#8b0000', '#a52a2a', '#c0392b', '#e74c3c'],
            size: [1, 4],
            speed: [1, 4],
            lifetime: [400, 800],
            gravity: 0.1,
            fade: true,
            blend: 'source-over',
            shape: 'circle'
        };

        this.templates.loot = {
            color: ['#ffd700', '#ff8c00', '#a335ee', '#00ff00'],
            size: [1, 3],
            speed: [0.2, 0.8],
            lifetime: [500, 1500],
            gravity: -0.01,
            fade: true,
            blend: 'lighter',
            shape: 'circle'
        };

        this.templates.levelup = {
            color: ['#ffd700', '#ffffff', '#ffec8b'],
            size: [2, 5],
            speed: [1, 4],
            lifetime: [800, 2000],
            gravity: -0.03,
            fade: true,
            blend: 'lighter',
            shape: 'star'
        };

        this.templates.portal = {
            color: ['#4a90d9', '#6bb5ff', '#a335ee', '#ffffff'],
            size: [2, 6],
            speed: [0.5, 2],
            lifetime: [600, 1500],
            gravity: 0,
            fade: true,
            blend: 'lighter',
            shape: 'circle'
        };

        this.templates.death = {
            color: ['#808080', '#a0a0a0', '#606060'],
            size: [2, 5],
            speed: [0.5, 3],
            lifetime: [600, 1500],
            gravity: 0.02,
            fade: true,
            blend: 'source-over',
            shape: 'circle'
        };

        this.templates.rain = {
            color: ['#87ceeb', '#b0c4de'],
            size: [1, 2],
            speed: [8, 12],
            lifetime: [1000, 2000],
            gravity: 0.2,
            fade: false,
            blend: 'source-over',
            shape: 'circle'
        };

        this.templates.snow = {
            color: ['#ffffff', '#f0f0f0'],
            size: [2, 4],
            speed: [0.5, 1.5],
            lifetime: [3000, 6000],
            gravity: 0.02,
            fade: false,
            blend: 'source-over',
            shape: 'circle'
        };

        this.templates.dust = {
            color: ['#d2b48c', '#c4a882', '#b8956a'],
            size: [1, 3],
            speed: [0.2, 0.8],
            lifetime: [1000, 3000],
            gravity: 0,
            fade: true,
            blend: 'source-over',
            shape: 'circle'
        };

        this.templates.trail = {
            color: ['#4a9eff', '#6bb5ff', '#a335ee'],
            size: [1, 3],
            speed: [0.1, 0.5],
            lifetime: [200, 500],
            gravity: 0,
            fade: true,
            blend: 'lighter',
            shape: 'circle'
        };

        this.templates.explosion = {
            color: ['#ff4500', '#ff6347', '#ffd700', '#ffffff'],
            size: [3, 10],
            speed: [2, 8],
            lifetime: [300, 800],
            gravity: 0.05,
            fade: true,
            blend: 'lighter',
            shape: 'circle'
        };
    }

    /**
     * Emit a single particle with the given config.
     * @param {number} x - World X
     * @param {number} y - World Y
     * @param {object} config - Particle configuration
     */
    emit(x, y, config) {
        config = config || {};

        var p = this._getParticle();
        if (!p) return;

        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = config.vx || 0;
        p.vy = config.vy || 0;
        p.lifetime = config.lifetime || 1000;
        p.maxLifetime = p.lifetime;
        p.age = 0;
        p.color = config.color || '#ffffff';
        p.size = config.size || 2;
        p.startSize = config.startSize !== undefined ? config.startSize : p.size;
        p.endSize = config.endSize !== undefined ? config.endSize : 0;
        p.gravity = config.gravity || 0;
        p.fade = config.fade !== undefined ? config.fade : true;
        p.shape = config.shape || 'circle';
        p.rotation = config.rotation || 0;
        p.rotationSpeed = config.rotationSpeed || 0;
        p.blend = config.blend || 'source-over';

        this.activeCount++;
    }

    /**
     * Emit multiple particles at once with randomized properties from a template.
     * @param {number} x - World X
     * @param {number} y - World Y
     * @param {number} count - Number of particles to emit
     * @param {object} config - Base config merged with template values
     */
    emitBurst(x, y, count, config) {
        config = config || {};
        var template = config.template ? this.templates[config.template] : null;

        for (var i = 0; i < count; i++) {
            var p = this._getParticle();
            if (!p) break;

            var angle = config.angle !== undefined ? config.angle : Math.random() * Math.PI * 2;
            var spread = config.spread || Math.PI * 2;
            var emitAngle = angle + (Math.random() - 0.5) * spread;

            var speedMin = (template && template.speed) ? template.speed[0] : (config.speedMin || 1);
            var speedMax = (template && template.speed) ? template.speed[1] : (config.speedMax || 3);
            var speed = speedMin + Math.random() * (speedMax - speedMin);

            var colors = (template && template.color) ? template.color : (config.colors || ['#ffffff']);
            var color = Array.isArray(colors) ? colors[Math.floor(Math.random() * colors.length)] : colors;

            var sizeMin = (template && template.size) ? template.size[0] : (config.sizeMin || 1);
            var sizeMax = (template && template.size) ? template.size[1] : (config.sizeMax || 3);
            var size = sizeMin + Math.random() * (sizeMax - sizeMin);

            var lifeMin = (template && template.lifetime) ? template.lifetime[0] : (config.lifeMin || 300);
            var lifeMax = (template && template.lifetime) ? template.lifetime[1] : (config.lifeMax || 800);
            var lifetime = lifeMin + Math.random() * (lifeMax - lifeMin);

            p.active = true;
            p.x = x + (Math.random() - 0.5) * (config.spreadX || 0);
            p.y = y + (Math.random() - 0.5) * (config.spreadY || 0);
            p.vx = Math.cos(emitAngle) * speed;
            p.vy = Math.sin(emitAngle) * speed;
            p.lifetime = lifetime;
            p.maxLifetime = lifetime;
            p.age = 0;
            p.color = color;
            p.size = size;
            p.startSize = config.startSize !== undefined ? config.startSize : size;
            p.endSize = config.endSize !== undefined ? config.endSize : 0;
            p.gravity = config.gravity !== undefined ? config.gravity : (template ? template.gravity : 0);
            p.fade = config.fade !== undefined ? config.fade : (template ? template.fade : true);
            p.shape = config.shape || (template ? template.shape : 'circle');
            p.rotation = Math.random() * Math.PI * 2;
            p.rotationSpeed = (Math.random() - 0.5) * 0.1;
            p.blend = config.blend || (template ? template.blend : 'source-over');

            this.activeCount++;
        }
    }

    /**
     * Emit a particle at a position for movement trails.
     * @param {number} x - World X
     * @param {number} y - World Y
     * @param {object} config - Optional overrides
     */
    emitTrail(x, y, config) {
        config = config || {};
        var template = this.templates.trail;

        var colors = config.colors || template.color;
        var color = colors[Math.floor(Math.random() * colors.length)];

        this.emit(x, y, {
            vx: (Math.random() - 0.5) * 0.3,
            vy: (Math.random() - 0.5) * 0.3,
            lifetime: 200 + Math.random() * 300,
            color: color,
            size: 1 + Math.random() * 2,
            gravity: 0,
            fade: true,
            shape: 'circle',
            blend: 'lighter'
        });
    }

    /**
     * Emit an explosion effect.
     * @param {number} x - World X
     * @param {number} y - World Y
     * @param {object} config - Optional overrides (count, colors, speed, etc.)
     */
    emitExplosion(x, y, config) {
        config = config || {};
        var count = config.count || 30;

        this.emitBurst(x, y, count, {
            template: 'explosion',
            spreadX: config.spreadX || 10,
            spreadY: config.spreadY || 10,
            speedMin: config.speedMin || 2,
            speedMax: config.speedMax || 8,
            sizeMin: config.sizeMin || 3,
            sizeMax: config.sizeMax || 10,
            lifeMin: config.lifeMin || 300,
            lifeMax: config.lifeMax || 800,
            colors: config.colors || ['#ff4500', '#ff6347', '#ffd700', '#ffffff'],
            gravity: 0.05,
            blend: 'lighter'
        });
    }

    /**
     * Emit a spell-specific effect.
     * @param {number} x - World X
     * @param {number} y - World Y
     * @param {string} type - Spell type: fire, ice, lightning, shadow, holy
     * @param {string} color - Override color (optional)
     */
    emitSpellEffect(x, y, type, color) {
        var template = this.templates[type];
        if (!template) {
            template = this.templates.fire;
        }

        var count = 15;
        var colors = color ? [color] : template.color;

        this.emitBurst(x, y, count, {
            template: type,
            spreadX: 20,
            spreadY: 20,
            colors: colors,
            gravity: template.gravity,
            blend: template.blend,
            shape: template.shape
        });
    }

    /**
     * Emit a loot glow effect based on item rarity.
     * @param {number} x - World X
     * @param {number} y - World Y
     * @param {string} rarity - Item rarity: common, magic, rare, unique, legendary, set
     */
    emitLootGlow(x, y, rarity) {
        var rarityColors = {
            common: '#b0b0b0',
            magic: '#4a90d9',
            rare: '#ffd700',
            unique: '#ff8c00',
            legendary: '#a335ee',
            set: '#00ff00'
        };

        var color = rarityColors[rarity] || rarityColors.common;

        this.emitBurst(x, y, 8, {
            template: 'loot',
            spreadX: 15,
            spreadY: 15,
            colors: [color],
            blend: 'lighter'
        });
    }

    /**
     * Emit a monster death effect.
     * @param {number} x - World X
     * @param {number} y - World Y
     * @param {string} theme - Optional theme (undead, demonic, etc.)
     */
    emitDeathEffect(x, y, theme) {
        var themeColors = {
            undead: ['#5a6a7a', '#8a9aaa', '#3a4a5a'],
            demonic: ['#c44a4a', '#ff6347', '#8b0000'],
            arcane: ['#8a4ac4', '#a335ee', '#6b1f6f'],
            void: ['#3a2a5a', '#6b4a8a', '#1a0a3a'],
            default: ['#808080', '#a0a0a0', '#606060']
        };

        var colors = themeColors[theme] || themeColors.default;

        this.emitBurst(x, y, 20, {
            template: 'death',
            spreadX: 30,
            spreadY: 30,
            colors: colors,
            speedMin: 0.5,
            speedMax: 3,
            sizeMin: 2,
            sizeMax: 5,
            gravity: 0.02
        });

        if (theme === 'demonic' || theme === 'void') {
            this.emitBurst(x, y, 10, {
                template: 'fire',
                spreadX: 20,
                spreadY: 20,
                colors: theme === 'demonic' ? ['#ff4500', '#ff6347'] : ['#6b1f6f', '#4a0e4e'],
                speedMin: 1,
                speedMax: 4,
                gravity: -0.02,
                blend: 'lighter'
            });
        }
    }

    /**
     * Emit a player level-up effect.
     * @param {number} x - World X
     * @param {number} y - World Y
     */
    emitLevelUpEffect(x, y) {
        this.emitBurst(x, y, 30, {
            template: 'levelup',
            spreadX: 40,
            spreadY: 40,
            speedMin: 1,
            speedMax: 4,
            sizeMin: 2,
            sizeMax: 5,
            gravity: -0.03,
            blend: 'lighter',
            shape: 'star'
        });

        this.emitBurst(x, y, 15, {
            template: 'levelup',
            spreadX: 60,
            spreadY: 60,
            speedMin: 2,
            speedMax: 6,
            sizeMin: 1,
            sizeMax: 3,
            gravity: -0.05,
            blend: 'lighter',
            shape: 'circle'
        });
    }

    /**
     * Emit a portal spawn effect.
     * @param {number} x - World X
     * @param {number} y - World Y
     */
    emitPortalEffect(x, y) {
        this.emitBurst(x, y, 5, {
            template: 'portal',
            spreadX: 30,
            spreadY: 30,
            speedMin: 0.5,
            speedMax: 2,
            sizeMin: 2,
            sizeMax: 6,
            gravity: 0,
            blend: 'lighter'
        });
    }

    /**
     * Update all active particles. Call every frame.
     * @param {number} dt - Delta time in milliseconds
     */
    update(dt) {
        for (var i = 0; i < this.particles.length; i++) {
            var p = this.particles[i];
            if (!p.active) continue;

            p.age += dt;

            if (p.age >= p.lifetime) {
                p.active = false;
                this.activeCount--;
                continue;
            }

            p.vy += p.gravity;
            p.x += p.vx;
            p.y += p.vy;
            p.rotation += p.rotationSpeed;

            p.vx *= 0.98;
            p.vy *= 0.98;

            if (p.startSize !== p.endSize) {
                var lifeRatio = p.age / p.lifetime;
                p.size = p.startSize + (p.endSize - p.startSize) * lifeRatio;
            }
        }

        this._updateEmitters(dt);
        this._updateEnvironmental(dt);
    }

    /**
     * Render all active particles.
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {Camera} camera - Camera for world-to-screen conversion
     */
    render(ctx, camera) {
        if (!camera) return;

        var zoom = camera.zoom || 1;

        for (var i = 0; i < this.particles.length; i++) {
            var p = this.particles[i];
            if (!p.active) continue;

            var screenX = (p.x - camera.x) * zoom;
            var screenY = (p.y - camera.y) * zoom;

            if (screenX < -50 || screenX > camera.screenWidth + 50 ||
                screenY < -50 || screenY > camera.screenHeight + 50) continue;

            var alpha = 1;
            if (p.fade) {
                alpha = 1 - (p.age / p.lifetime);
            }

            var size = p.size * zoom;
            if (size < 0.5) continue;

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.globalCompositeOperation = p.blend || 'source-over';
            ctx.translate(screenX, screenY);
            ctx.rotate(p.rotation);

            ctx.fillStyle = p.color;

            if (p.shape === 'circle') {
                ctx.beginPath();
                ctx.arc(0, 0, size, 0, Math.PI * 2);
                ctx.fill();
            } else if (p.shape === 'square') {
                ctx.fillRect(-size, -size, size * 2, size * 2);
            } else if (p.shape === 'star') {
                this._drawStar(ctx, 0, 0, 5, size, size * 0.5);
            }

            ctx.restore();
        }

        this._renderEnvironmental(ctx, camera);
    }

    _drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
        var rot = Math.PI / 2 * 3;
        var step = Math.PI / spikes;

        ctx.beginPath();
        ctx.moveTo(cx, cy - outerRadius);

        for (var i = 0; i < spikes; i++) {
            ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
            rot += step;
            ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
            rot += step;
        }

        ctx.lineTo(cx, cy - outerRadius);
        ctx.closePath();
        ctx.fill();
    }

    /**
     * Remove all active particles and emitters.
     */
    clear() {
        for (var i = 0; i < this.particles.length; i++) {
            this.particles[i].active = false;
        }
        this.activeCount = 0;
        this.emitters = [];
        this.environmentalParticles = [];
    }

    /**
     * Get the number of currently active particles.
     * @returns {number}
     */
    getActiveCount() {
        return this.activeCount;
    }

    _updateEmitters(dt) {
        for (var i = this.emitters.length - 1; i >= 0; i--) {
            var emitter = this.emitters[i];
            emitter.timer += dt;
            emitter.age += dt;

            if (emitter.duration > 0 && emitter.age >= emitter.duration) {
                this.emitters.splice(i, 1);
                continue;
            }

            if (emitter.timer >= emitter.rate) {
                emitter.timer = 0;
                this.emitBurst(emitter.x, emitter.y, emitter.count, {
                    template: emitter.template,
                    spreadX: emitter.spreadX || 10,
                    spreadY: emitter.spreadY || 10,
                    speedMin: emitter.speedMin,
                    speedMax: emitter.speedMax,
                    sizeMin: emitter.sizeMin,
                    sizeMax: emitter.sizeMax,
                    colors: emitter.colors,
                    gravity: emitter.gravity,
                    blend: emitter.blend,
                    shape: emitter.shape
                });
            }
        }
    }

    addEmitter(options) {
        this.emitters.push({
            x: options.x || 0,
            y: options.y || 0,
            template: options.template || 'fire',
            rate: options.rate || 100,
            count: options.count || 1,
            timer: 0,
            duration: options.duration || 0,
            age: 0,
            spreadX: options.spreadX || 10,
            spreadY: options.spreadY || 10,
            speedMin: options.speedMin,
            speedMax: options.speedMax,
            sizeMin: options.sizeMin,
            sizeMax: options.sizeMax,
            colors: options.colors,
            gravity: options.gravity,
            blend: options.blend,
            shape: options.shape
        });
    }

    clearEmitters() {
        this.emitters = [];
    }

    setWeather(type) {
        if (this.currentWeather === type) return;
        this.currentWeather = type;
        this.environmentalParticles = [];

        if (type === 'none') return;

        var count = type === 'rain' ? 200 : type === 'snow' ? 100 : 50;
        var template = this.templates[type];
        if (!template) return;

        for (var i = 0; i < count; i++) {
            this.environmentalParticles.push({
                x: Math.random() * 2000,
                y: Math.random() * 2000,
                vx: type === 'rain' ? -1 : (Math.random() - 0.5) * 0.5,
                vy: template.speed[0] + Math.random() * (template.speed[1] - template.speed[0]),
                size: template.size[0] + Math.random() * (template.size[1] - template.size[0]),
                color: template.color[Math.floor(Math.random() * template.color.length)],
                lifetime: template.lifetime[0] + Math.random() * (template.lifetime[1] - template.lifetime[0]),
                age: Math.random() * template.lifetime[1],
                gravity: template.gravity
            });
        }
    }

    _updateEnvironmental(dt) {
        if (this.currentWeather === 'none') return;

        for (var i = 0; i < this.environmentalParticles.length; i++) {
            var p = this.environmentalParticles[i];
            p.age += dt;
            p.vy += p.gravity;
            p.x += p.vx;
            p.y += p.vy;

            if (p.y > 2000) {
                p.y = -10;
                p.x = Math.random() * 2000;
            }
            if (p.x < -10) p.x = 2000;
            if (p.x > 2000) p.x = -10;
        }
    }

    _renderEnvironmental(ctx, camera) {
        if (this.currentWeather === 'none') return;

        var zoom = camera.zoom || 1;

        for (var i = 0; i < this.environmentalParticles.length; i++) {
            var p = this.environmentalParticles[i];
            var screenX = (p.x - camera.x) * zoom;
            var screenY = (p.y - camera.y) * zoom;

            if (screenX < -10 || screenX > camera.screenWidth + 10 ||
                screenY < -10 || screenY > camera.screenHeight + 10) continue;

            ctx.fillStyle = p.color;
            ctx.globalAlpha = 0.6;

            if (this.currentWeather === 'rain') {
                ctx.fillRect(screenX, screenY, 1, p.size * 4 * zoom);
            } else {
                ctx.beginPath();
                ctx.arc(screenX, screenY, p.size * zoom, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.globalAlpha = 1;
    }
}

if (!window.ParticleSystem || !(window.ParticleSystem instanceof ParticleSystem)) {
    window.ParticleSystem = new ParticleSystem();
}
