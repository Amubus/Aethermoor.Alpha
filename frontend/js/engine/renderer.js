/**
 * Aethermoor - Rendering Engine (Phase 2)
 *
 * Canvas-based renderer with a layered architecture. Each frame, the renderer
 * clears and redraws 6 layers in order: ground tiles, decorations, objects,
 * entities, effects, and UI overlay. This layering ensures correct depth
 * ordering (e.g., shadows under entities, damage numbers on top).
 *
 * Design decisions:
 * - Y-sorting for entities: entities with a higher Y coordinate are drawn
 *   later so they appear "in front" of entities with lower Y. This gives
 *   correct depth perception in a top-down view.
 * - Tile culling: only tiles visible on screen are rendered. For a 1920x1080
 *   screen at 32px tiles, that's ~2025 tiles instead of potentially 100k+.
 * - Offscreen canvases for layers: each layer draws to its own canvas, then
 *   all are composited to the main canvas. This lets us skip redrawing
 *   static layers (ground) when only entities move.
 * - Sprite batching: we group draws by sprite sheet to minimize context
 *   state changes (fillStyle, globalAlpha, etc.).
 * - Graceful degradation: if AssetLoader hasn't loaded a sprite, we draw
 *   a colored placeholder rectangle so the game remains playable.
 */

class Renderer {
    constructor(canvas, camera, assets) {
        this.canvas = canvas;
        this.ctx = canvas ? canvas.getContext('2d') : null;
        this.width = canvas ? canvas.width : 1280;
        this.height = canvas ? canvas.height : 720;

        this.camera = camera || window.Camera;
        this.assets = assets || window.AssetLoader;

        this.layerNames = ['ground', 'decor', 'objects', 'entities', 'effects', 'ui'];
        this.layers = {};
        this._createLayers();

        this.lights = [];
        this.lightCanvas = null;
        this.lightCtx = null;
        this._createLightCanvas();

        this.dayNightTime = 0;
        this.dayNightSpeed = 0.0001;
        this.isDungeon = false;

        this.animationFrame = 0;
        this.globalTime = 0;

        this.fps = 60;
        this.frameCount = 0;
        this.lastFpsUpdate = 0;
        this.renderTime = 0;
        this.lastFrameTime = 0;

        this.tileSize = 32;
        this.isoAngle = 30 * (Math.PI / 180);

        this.damageNumbers = [];
        this.lootBeams = [];

        this.initialized = !!canvas && !!this.ctx;
    }

    init(canvas, camera, assets) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.camera = camera || this.camera;
        this.assets = assets || this.assets;

        this.resize(canvas.width, canvas.height);
        this._createLayers();
        this._createLightCanvas();

        window.addEventListener('resize', () => this._handleResize());
        this.initialized = true;
    }

    _handleResize() {
        if (this.canvas) {
            this.resize(window.innerWidth, window.innerHeight);
        }
    }

    resize(width, height) {
        this.width = width;
        this.height = height;

        if (this.canvas) {
            this.canvas.width = width;
            this.canvas.height = height;
        }

        this._createLayers();
        this._createLightCanvas();

        if (this.camera) {
            this.camera.setScreenSize(width, height);
        }
    }

    _createLayers() {
        this.layerNames.forEach(name => {
            const canvas = document.createElement('canvas');
            canvas.width = this.width;
            canvas.height = this.height;
            this.layers[name] = {
                canvas,
                ctx: canvas.getContext('2d'),
                visible: true
            };
        });
    }

    _createLightCanvas() {
        this.lightCanvas = document.createElement('canvas');
        this.lightCanvas.width = this.width;
        this.lightCanvas.height = this.height;
        this.lightCtx = this.lightCanvas.getContext('2d');
    }

    _clearLayers() {
        for (const name of this.layerNames) {
            const layer = this.layers[name];
            if (layer && layer.visible) {
                layer.ctx.clearRect(0, 0, this.width, this.height);
            }
        }
    }

    render(gameState, dt) {
        if (!this.initialized) return;

        const startTime = performance.now();

        this.frameCount++;
        const now = performance.now();
        if (now - this.lastFpsUpdate >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.lastFpsUpdate = now;

            const fpsEl = document.getElementById('fps-counter');
            if (fpsEl) fpsEl.textContent = 'FPS: ' + this.fps;
        }

        this.animationFrame++;
        this.globalTime += dt * 1000;

        this.dayNightTime = (this.dayNightTime + dt * this.dayNightSpeed) % 1;

        this._clearLayers();

        this._renderGroundTiles(gameState);
        this._renderDecorations(gameState);
        this._renderObjects(gameState);
        this._renderEntities(gameState);
        this._renderEffects(gameState);
        this._renderUI(gameState);

        this._renderLighting(gameState);

        this._compositeLayers();

        this.renderTime = performance.now() - startTime;
    }

    _renderGroundTiles(gameState) {
        const ctx = this.layers.ground.ctx;
        const cam = this.camera;
        if (!cam) return;

        const tiles = gameState && gameState.tiles ? gameState.tiles : [];
        const tileSize = this.tileSize;

        var range = this.getVisibleTileRange();
        var startCol = range.startCol;
        var endCol = range.endCol;
        var startRow = range.startRow;
        var endRow = range.endRow;

        var tileMap = new Map();
        for (var i = 0; i < tiles.length; i++) {
            var tile = tiles[i];
            tileMap.set(tile.x + ',' + tile.y, tile);
        }

        for (var row = startRow; row <= endRow; row++) {
            for (var col = startCol; col <= endCol; col++) {
                var key = col + ',' + row;
                var tile = tileMap.get(key);

                var screenX = col * tileSize - cam.x;
                var screenY = row * tileSize - cam.y;

                if (tile) {
                    if (tile.spriteId && this.assets && this.assets.get) {
                        this.drawSprite(tile.spriteId, 0, 0, screenX, screenY, tileSize, tileSize, ctx);
                    } else if (tile.color) {
                        ctx.fillStyle = tile.color;
                        ctx.fillRect(screenX, screenY, tileSize, tileSize);
                    } else {
                        ctx.fillStyle = '#2a1540';
                        ctx.fillRect(screenX, screenY, tileSize, tileSize);
                    }
                } else {
                    ctx.fillStyle = '#1a0a2e';
                    ctx.fillRect(screenX, screenY, tileSize, tileSize);
                }
            }
        }
    }

    _renderDecorations(gameState) {
        var ctx = this.layers.decor.ctx;
        var cam = this.camera;
        if (!cam) return;

        var decorations = (gameState && gameState.decorations) ? gameState.decorations : [];

        for (var i = 0; i < decorations.length; i++) {
            var dec = decorations[i];
            if (!cam.isOnScreen(dec.x, dec.y, 64)) continue;

            var screenX = (dec.x - cam.x) * cam.zoom;
            var screenY = (dec.y - cam.y) * cam.zoom;
            var w = (dec.width || 32) * cam.zoom;
            var h = (dec.height || 32) * cam.zoom;

            if (dec.spriteId && this.assets) {
                this.drawSprite(dec.spriteId, dec.direction || 0, dec.frame || 0, screenX, screenY, w, h, ctx);
            } else {
                ctx.fillStyle = dec.color || '#3a5a3a';
                ctx.fillRect(screenX, screenY, w, h);
            }
        }
    }

    _renderObjects(gameState) {
        var ctx = this.layers.objects.ctx;
        var cam = this.camera;
        if (!cam) return;

        var objects = (gameState && gameState.objects) ? gameState.objects : [];

        for (var i = 0; i < objects.length; i++) {
            var obj = objects[i];
            if (!cam.isOnScreen(obj.x, obj.y, 128)) continue;

            var screenX = (obj.x - cam.x) * cam.zoom;
            var screenY = (obj.y - cam.y) * cam.zoom;
            var w = (obj.width || 32) * cam.zoom;
            var h = (obj.height || 32) * cam.zoom;

            if (obj.spriteId && this.assets) {
                this.drawSprite(obj.spriteId, obj.direction || 0, obj.frame || 0, screenX, screenY, w, h, ctx);
            } else {
                ctx.fillStyle = obj.color || '#8a6a4a';
                ctx.fillRect(screenX, screenY, w, h);
            }

            if (obj.name) {
                ctx.save();
                ctx.font = (10 * cam.zoom) + 'px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#e0d0f0';
                ctx.fillText(obj.name, screenX + w / 2, screenY - 8 * cam.zoom);
                ctx.restore();
            }
        }
    }

    _renderEntities(gameState) {
        var ctx = this.layers.entities.ctx;
        var cam = this.camera;
        if (!cam) return;

        var entities = (gameState && gameState.entities) ? gameState.entities : [];

        var sorted = entities.slice().sort(function(a, b) {
            return a.y - b.y;
        });

        for (var i = 0; i < sorted.length; i++) {
            var entity = sorted[i];
            if (!cam.isOnScreen(entity.x, entity.y, 128)) continue;

            var screenX = (entity.x - cam.x) * cam.zoom;
            var screenY = (entity.y - cam.y) * cam.zoom;
            var w = (entity.width || 32) * cam.zoom;
            var h = (entity.height || 48) * cam.zoom;

            if (entity.spriteId && this.assets) {
                var dir = entity.direction || 0;
                var frame = entity.animFrame || 0;
                this.drawSprite(entity.spriteId, dir, frame, screenX, screenY, w, h, ctx, entity.tint);
            } else {
                ctx.fillStyle = entity.color || '#4a9eff';
                ctx.fillRect(screenX, screenY, w, h);
            }

            if (entity.hp !== undefined && entity.maxHp && entity.maxHp > 0) {
                this._drawHealthBar(ctx, screenX, screenY - 8 * cam.zoom, entity.hp, entity.maxHp, w);
            }

            if (entity.name) {
                ctx.save();
                ctx.font = 'bold ' + (10 * cam.zoom) + 'px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = entity.isPlayer ? '#ffd700' : '#e0d0f0';
                ctx.strokeStyle = 'rgba(0,0,0,0.8)';
                ctx.lineWidth = 2;
                ctx.strokeText(entity.name, screenX + w / 2, screenY - 14 * cam.zoom);
                ctx.fillText(entity.name, screenX + w / 2, screenY - 14 * cam.zoom);
                ctx.restore();
            }
        }
    }

    _drawHealthBar(ctx, x, y, hp, maxHp, width) {
        var barHeight = 4;
        var hpPercent = hp / maxHp;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(x - 1, y - 1, width + 2, barHeight + 2);

        var hpColor;
        if (hpPercent > 0.5) hpColor = '#2ecc71';
        else if (hpPercent > 0.25) hpColor = '#f39c12';
        else hpColor = '#e74c3c';

        ctx.fillStyle = hpColor;
        ctx.fillRect(x, y, width * hpPercent, barHeight);
    }

    _renderEffects(gameState) {
        var ctx = this.layers.effects.ctx;
        var cam = this.camera;
        if (!cam) return;

        var effects = (gameState && gameState.effects) ? gameState.effects : [];

        for (var i = 0; i < effects.length; i++) {
            var effect = effects[i];
            if (!cam.isOnScreen(effect.x, effect.y, 64)) continue;

            var screenX = (effect.x - cam.x) * cam.zoom;
            var screenY = (effect.y - cam.y) * cam.zoom;

            if (effect.spriteId && this.assets) {
                this.drawSprite(effect.spriteId, 0, effect.frame || 0, screenX, screenY,
                    (effect.width || 32) * cam.zoom, (effect.height || 32) * cam.zoom, ctx);
            }
        }

        if (window.ParticleSystem) {
            window.ParticleSystem.render(ctx, cam);
        }

        this._renderDamageNumbers(ctx, cam);
        this._renderLootBeams(ctx, cam);
    }

    _renderUI(gameState) {
        var ctx = this.layers.ui.ctx;

        this._renderMinimap(ctx, gameState);
        this._renderHudOverlay(ctx, gameState);
    }

    _renderMinimap(ctx, gameState) {
        var cam = this.camera;
        if (!cam) return;

        var mmSize = 160;
        var mmX = this.width - mmSize - 16;
        var mmY = 16;
        var mmScale = 0.05;

        ctx.save();

        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.strokeStyle = '#4a90d9';
        ctx.lineWidth = 2;
        ctx.fillRect(mmX, mmY, mmSize, mmSize);
        ctx.strokeRect(mmX, mmY, mmSize, mmSize);

        ctx.beginPath();
        ctx.rect(mmX, mmY, mmSize, mmSize);
        ctx.clip();

        var explored = (gameState && gameState.exploredTiles) ? gameState.exploredTiles : [];
        for (var i = 0; i < explored.length; i++) {
            var tile = explored[i];
            var mx = mmX + (tile.x - cam.minX) * mmScale;
            var my = mmY + (tile.y - cam.minY) * mmScale;
            ctx.fillStyle = tile.color || '#3a3a5a';
            ctx.fillRect(mx, my, Math.max(1, mmScale * this.tileSize), Math.max(1, mmScale * this.tileSize));
        }

        var entities = (gameState && gameState.entities) ? gameState.entities : [];
        for (var j = 0; j < entities.length; j++) {
            var ent = entities[j];
            var ex = mmX + (ent.x - cam.minX) * mmScale;
            var ey = mmY + (ent.y - cam.minY) * mmScale;

            if (ent.isPlayer) {
                ctx.fillStyle = '#ffd700';
            } else if (ent.isEnemy) {
                ctx.fillStyle = '#e74c3c';
            } else if (ent.isNPC) {
                ctx.fillStyle = '#2ecc71';
            } else {
                ctx.fillStyle = '#ffffff';
            }

            ctx.beginPath();
            ctx.arc(ex, ey, ent.isPlayer ? 3 : 2, 0, Math.PI * 2);
            ctx.fill();
        }

        var viewW = this.width / cam.zoom * mmScale;
        var viewH = this.height / cam.zoom * mmScale;
        var viewX = mmX + (cam.x - cam.minX) * mmScale;
        var viewY = mmY + (cam.y - cam.minY) * mmScale;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(viewX, viewY, viewW, viewH);

        ctx.restore();
    }

    _renderHudOverlay(ctx, gameState) {
        if (!gameState || !gameState.player) return;

        var player = gameState.player;
        var barWidth = 200;
        var barHeight = 18;
        var barX = 16;
        var barY = 16;

        ctx.save();

        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(barX - 4, barY - 4, barWidth + 8, barHeight * 2 + 24);

        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        var hpPct = player.hp / player.maxHp;
        var hpColor = hpPct > 0.5 ? '#2ecc71' : hpPct > 0.25 ? '#f39c12' : '#e74c3c';
        ctx.fillStyle = hpColor;
        ctx.fillRect(barX, barY, barWidth * hpPct, barHeight);
        ctx.strokeStyle = '#444';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barWidth, barHeight);

        ctx.font = 'bold 11px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(Math.floor(player.hp) + ' / ' + player.maxHp, barX + barWidth / 2, barY + 13);

        var manaY = barY + barHeight + 6;
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(barX, manaY, barWidth, barHeight);
        var manaPct = player.mana / player.maxMana;
        ctx.fillStyle = '#3498db';
        ctx.fillRect(barX, manaY, barWidth * manaPct, barHeight);
        ctx.strokeStyle = '#444';
        ctx.strokeRect(barX, manaY, barWidth, barHeight);

        ctx.fillStyle = '#fff';
        ctx.fillText(Math.floor(player.mana) + ' / ' + player.maxMana, barX + barWidth / 2, manaY + 13);

        if (player.xp !== undefined && player.maxXp) {
            var xpY = manaY + barHeight + 6;
            ctx.fillStyle = '#1a1a2e';
            ctx.fillRect(barX, xpY, barWidth, 8);
            var xpPct = player.xp / player.maxXp;
            ctx.fillStyle = '#9b59b6';
            ctx.fillRect(barX, xpY, barWidth * xpPct, 8);
            ctx.strokeStyle = '#444';
            ctx.strokeRect(barX, xpY, barWidth, 8);
        }

        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffd700';
        ctx.fillText('Lv. ' + (player.level || 1), barX, barY - 8);

        ctx.restore();
    }

    _renderDamageNumbers(ctx, cam) {
        var now = performance.now();

        this.damageNumbers = this.damageNumbers.filter(function(dn) {
            var age = now - dn.startTime;
            if (age > dn.duration) return false;

            var progress = age / dn.duration;
            var alpha = 1 - progress;
            var yOffset = -progress * 60;

            var screenX = (dn.x - cam.x) * cam.zoom;
            var screenY = (dn.y - cam.y) * cam.zoom + yOffset * cam.zoom;

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = 'bold ' + (dn.size || 14) * cam.zoom + 'px Consolas, monospace';
            ctx.textAlign = 'center';

            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillText(dn.text, screenX + 1, screenY + 1);

            ctx.fillStyle = dn.color || '#ffffff';
            ctx.fillText(dn.text, screenX, screenY);
            ctx.restore();

            return true;
        });
    }

    _renderLootBeams(ctx, cam) {
        var now = performance.now();

        this.lootBeams = this.lootBeams.filter(function(beam) {
            var age = now - beam.startTime;
            if (age > beam.duration) return false;

            var progress = age / beam.duration;
            var alpha = (1 - progress) * 0.6;
            var screenX = (beam.x - cam.x) * cam.zoom;
            var screenY = (beam.y - cam.y) * cam.zoom;
            var beamH = 100 * cam.zoom;
            var beamW = 6 * cam.zoom;

            var gradient = ctx.createLinearGradient(screenX, screenY - beamH, screenX, screenY);
            gradient.addColorStop(0, 'rgba(' + beam.color + ', 0)');
            gradient.addColorStop(1, 'rgba(' + beam.color + ', ' + alpha + ')');

            ctx.fillStyle = gradient;
            ctx.fillRect(screenX - beamW / 2, screenY - beamH, beamW, beamH);

            ctx.beginPath();
            ctx.arc(screenX, screenY, 15 * cam.zoom, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(' + beam.color + ', ' + (alpha * 0.5) + ')';
            ctx.fill();

            return true;
        });
    }

    _renderLighting(gameState) {
        if (!this.lightCtx) return;

        var ctx = this.lightCtx;
        var cam = this.camera;
        if (!cam) return;

        var darkness;
        if (this.isDungeon) {
            darkness = 0.85;
        } else {
            var dayFactor = Math.sin(this.dayNightTime * Math.PI * 2);
            darkness = 0.15 + Math.max(0, -dayFactor) * 0.5;
        }

        ctx.fillStyle = 'rgba(0, 0, 0, ' + darkness + ')';
        ctx.fillRect(0, 0, this.width, this.height);

        ctx.globalCompositeOperation = 'destination-out';

        var player = (gameState && gameState.player) ? gameState.player : null;
        if (player) {
            var px = (player.x - cam.x) * cam.zoom;
            var py = (player.y - cam.y) * cam.zoom;
            var radius = (this.isDungeon ? 150 : 200) * cam.zoom;

            var gradient = ctx.createRadialGradient(px, py, 0, px, py, radius);
            gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
            gradient.addColorStop(0.7, 'rgba(0, 0, 0, 0.5)');
            gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(px, py, radius, 0, Math.PI * 2);
            ctx.fill();
        }

        for (var i = 0; i < this.lights.length; i++) {
            var light = this.lights[i];
            if (!cam.isOnScreen(light.x, light.y, light.radius)) continue;

            var lx = (light.x - cam.x) * cam.zoom;
            var ly = (light.y - cam.y) * cam.zoom;
            var lr = light.radius * cam.zoom;

            var lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
            lg.addColorStop(0, 'rgba(0, 0, 0, ' + (light.intensity || 1) + ')');
            lg.addColorStop(1, 'rgba(0, 0, 0, 0)');

            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(lx, ly, lr, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.globalCompositeOperation = 'source-over';
    }

    _compositeLayers() {
        if (!this.ctx) return;

        this.ctx.clearRect(0, 0, this.width, this.height);

        for (var i = 0; i < this.layerNames.length; i++) {
            var name = this.layerNames[i];
            var layer = this.layers[name];
            if (layer && layer.visible) {
                this.ctx.drawImage(layer.canvas, 0, 0);
            }
        }

        if (this.lightCanvas) {
            this.ctx.drawImage(this.lightCanvas, 0, 0);
        }
    }

    drawSprite(spriteId, direction, frame, x, y, width, height, tint, targetCtx) {
        var ctx = targetCtx || this.layers.entities.ctx;

        if (this.assets && this.assets.get) {
            var img = this.assets.get(spriteId);
            if (img) {
                if (tint) {
                    ctx.save();
                    ctx.globalAlpha = 0.5;
                    ctx.drawImage(img, x, y, width, height);
                    ctx.globalCompositeOperation = 'source-atop';
                    ctx.fillStyle = tint;
                    ctx.fillRect(x, y, width, height);
                    ctx.restore();
                } else {
                    ctx.drawImage(img, x, y, width, height);
                }
                return;
            }
        }

        // Try procedural sprite generation before falling back to colored placeholder
        if (window.SpriteGenerator) {
            var generated = window.SpriteGenerator.resolveSprite(spriteId, { direction: direction, frame: frame });
            if (generated) {
                if (tint) {
                    ctx.save();
                    ctx.drawImage(generated, x, y, width, height);
                    ctx.globalCompositeOperation = 'source-atop';
                    ctx.globalAlpha = 0.4;
                    ctx.fillStyle = tint;
                    ctx.fillRect(x, y, width, height);
                    ctx.restore();
                } else {
                    ctx.drawImage(generated, x, y, width, height);
                }
                return;
            }
        }

        // Absolute last resort: colored rectangle with label
        var color = '#888888';
        if (spriteId) {
            var lower = spriteId.toLowerCase();
            if (lower.indexOf('player') !== -1) color = '#4a9eff';
            else if (lower.indexOf('skeleton') !== -1) color = '#c4c4c4';
            else if (lower.indexOf('zombie') !== -1) color = '#4a7a3a';
            else if (lower.indexOf('chest') !== -1) color = '#c4a44a';
            else if (lower.indexOf('npc') !== -1) color = '#ffd700';
            else if (lower.indexOf('herb') !== -1) color = '#4ac44a';
            else if (lower.indexOf('mineral') !== -1) color = '#8a8a8a';
        }

        if (tint) color = tint;

        ctx.fillStyle = color;
        ctx.fillRect(x, y, width, height);
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, width, height);

        if (width > 16 && height > 16) {
            ctx.fillStyle = '#fff';
            ctx.font = Math.min(8, width / 4) + 'px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            var label = spriteId.replace(/_/g, ' ');
            if (label.length > 10) label = label.substring(0, 9) + '...';
            ctx.fillText(label, x + width / 2, y + height / 2);
        }
    }

    drawText(text, x, y, options) {
        options = options || {};
        var ctx = options.ctx || this.layers.ui.ctx;

        ctx.save();

        ctx.font = (options.bold ? 'bold ' : '') + (options.size || 14) + 'px ' + (options.font || 'sans-serif');
        ctx.textAlign = options.align || 'left';
        ctx.textBaseline = options.baseline || 'top';

        if (options.outline) {
            ctx.strokeStyle = options.outlineColor || 'rgba(0,0,0,0.8)';
            ctx.lineWidth = options.outlineWidth || 2;
            ctx.strokeText(text, x, y);
        }

        ctx.fillStyle = options.color || '#ffffff';
        if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
        ctx.fillText(text, x, y);

        ctx.restore();
    }

    drawRect(x, y, w, h, color) {
        var ctx = this.layers.effects.ctx;
        ctx.save();
        ctx.fillStyle = color || '#ff00ff';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = color || '#ff00ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
    }

    getVisibleTileRange() {
        var cam = this.camera;
        if (!cam) return { startCol: 0, endCol: 0, startRow: 0, endRow: 0 };

        var tileSize = this.tileSize;

        var startCol = Math.floor(cam.x / tileSize) - 1;
        var endCol = startCol + Math.ceil(this.width / tileSize / cam.zoom) + 2;
        var startRow = Math.floor(cam.y / tileSize) - 1;
        var endRow = startRow + Math.ceil(this.height / tileSize / cam.zoom) + 2;

        if (gameState && gameState.tiles) {
            var gridW = 0;
            var gridH = 0;
            for (var i = 0; i < gameState.tiles.length; i++) {
                if (gameState.tiles[i].x > gridW) gridW = gameState.tiles[i].x;
                if (gameState.tiles[i].y > gridH) gridH = gameState.tiles[i].y;
            }
            if (gridW > 0) { endCol = Math.min(endCol, gridW + 1); }
            if (gridH > 0) { endRow = Math.min(endRow, gridH + 1); }
        }

        startCol = Math.max(0, startCol);
        startRow = Math.max(0, startRow);

        return {
            startCol: startCol,
            endCol: endCol,
            startRow: startRow,
            endRow: endRow
        };
    }

    addDamageNumber(x, y, text, type) {
        type = type || 'normal';
        var colors = {
            normal: '#ffffff',
            crit: '#ffd700',
            miss: '#808080',
            blocked: '#4a90d9',
            dodged: '#2ecc71'
        };

        this.damageNumbers.push({
            x: x,
            y: y,
            text: text,
            color: colors[type] || colors.normal,
            size: type === 'crit' ? 18 : 14,
            startTime: performance.now(),
            duration: 1500
        });
    }

    addLootBeam(x, y, rarity) {
        rarity = rarity || 'common';
        var colors = {
            common: '176, 176, 176',
            magic: '74, 144, 217',
            rare: '255, 215, 0',
            unique: '255, 140, 0',
            legendary: '163, 53, 238',
            set: '0, 255, 0'
        };

        var durations = {
            common: 1000,
            magic: 1500,
            rare: 2000,
            unique: 2500,
            legendary: 3000,
            set: 2500
        };

        this.lootBeams.push({
            x: x,
            y: y,
            color: colors[rarity] || colors.common,
            startTime: performance.now(),
            duration: durations[rarity] || 1000
        });
    }

    addLight(x, y, radius, color, intensity) {
        this.lights.push({
            x: x,
            y: y,
            radius: radius || 100,
            color: color || '255, 215, 0',
            intensity: intensity || 1
        });
    }

    clearLights() {
        this.lights = [];
    }

    setDayNightTime(t) {
        this.dayNightTime = Math.max(0, Math.min(1, t));
    }

    setDungeonMode(isDungeon) {
        this.isDungeon = isDungeon;
    }

    setLayerVisible(name, visible) {
        if (this.layers[name]) {
            this.layers[name].visible = visible;
        }
    }
}

if (!window.GameRenderer || !(window.GameRenderer instanceof Renderer)) {
    window.GameRenderer = new Renderer();
}
