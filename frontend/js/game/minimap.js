/**
 * Aethermoor - Minimap UI (Phase 3)
 *
 * Canvas-based minimap rendering with explored areas, fog of war,
 * player/NPC/monster markers, waypoints, quest objectives, death markers,
 * custom player-placed markers, zoom, and zone name overlay.
 *
 * Integrates with: GameState, GameAPI, PanelManager, TooltipManager, NotificationManager
 */

class MinimapUI {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.size = 200; // pixels (canvas width/height)
        this.zoom = 1; // tiles per pixel ratio
        this.minZoom = 0.25;
        this.maxZoom = 3;
        this.rotation = 0; // fixed cardinal (0 = north up)
        this.markers = []; // Dynamic markers (NPCs, monsters, exits)
        this.waypoints = []; // Player-set waypoints
        this.questMarkers = []; // Quest objective markers
        this.deathMarkers = []; // Death location markers
        this.customMarkers = []; // Player-placed custom markers
        this.showMonsters = false;
        this.showNPCs = true;
        this.showExits = true;
        this.showGathering = false;
        this.showQuestMarkers = true;
        this.showDeathMarkers = true;
        this.showCustomMarkers = true;
        this.showWaypoints = true;
        this.showFogOfWar = true;
        this.showGrid = false;
        this.playerMarkerPulse = 0; // Animation phase for player marker
        this.lastRenderTime = 0;
        this.renderInterval = 100; // ms between renders (throttled)
        this.isDragging = false;
        this.dragOffsetX = 0;
        this.dragOffsetY = 0;
        this.cameraOffsetX = 0; // Pan offset in world coords
        this.cameraOffsetY = 0;
        this.markerIdCounter = 0; // Unique ID generator for markers
        this.zoneNameDisplayTime = 0;
        this.currentZoneName = '';
    }

    // ============================================================
    // Initialization
    // ============================================================

    init() {
        this.canvas = document.getElementById('minimap-canvas');
        if (!this.canvas) {
            console.warn('MinimapUI: Canvas element #minimap-canvas not found.');
            return;
        }

        this.ctx = this.canvas.getContext('2d');

        // Set canvas size
        this.canvas.width = this.size;
        this.canvas.height = this.size;

        this.bindEvents();
        this.loadSavedMarkers();
        this.startRenderLoop();
    }

    /**
     * Bind all event listeners for the minimap
     */
    bindEvents() {
        if (!this.canvas) return;

        // Left-click: set waypoint
        this.canvas.addEventListener('click', (e) => {
            e.preventDefault();
            const rect = this.canvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            const worldPos = this.minimapToWorld(mx, my);
            this.addWaypoint(worldPos.x, worldPos.y, 'Waypoint', '#ffd700');
        });

        // Right-click: toggle custom marker menu
        this.canvas.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            const rect = this.canvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            const worldPos = this.minimapToWorld(mx, my);
            this.showCustomMarkerMenu(e.clientX, e.clientY, worldPos.x, worldPos.y);
        });

        // Mouse wheel: zoom in/out
        this.canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.1 : 0.1;
            this.setZoom(this.zoom + delta);
        }, { passive: false });

        // Middle mouse drag: pan the minimap
        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 1) {
                e.preventDefault();
                this.isDragging = true;
                this.dragStartX = e.clientX;
                this.dragStartY = e.clientY;
                this.dragOffsetStartX = this.cameraOffsetX;
                this.dragOffsetStartY = this.cameraOffsetY;
                this.canvas.style.cursor = 'grabbing';
            }
        });

        window.addEventListener('mousemove', (e) => {
            if (!this.isDragging) return;
            const dx = e.clientX - this.dragStartX;
            const dy = e.clientY - this.dragStartY;
            // Convert pixel drag to world offset
            const worldScale = this.zoom;
            this.cameraOffsetX = this.dragOffsetStartX - dx / worldScale;
            this.cameraOffsetY = this.dragOffsetStartY - dy / worldScale;
        });

        window.addEventListener('mouseup', (e) => {
            if (this.isDragging && e.button === 1) {
                this.isDragging = false;
                this.canvas.style.cursor = 'default';
            }
        });

        // Double-click: remove nearest waypoint
        this.canvas.addEventListener('dblclick', (e) => {
            e.preventDefault();
            const rect = this.canvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            this.removeNearestWaypoint(mx, my);
        });

        // Listen for game events
        if (window.GameState) {
            window.GameState.on('player.move', () => {
                // Minimap auto-updates on next render
            });
            window.GameState.on('player.death', (data) => {
                const player = window.GameState.player;
                this.addDeathMarker(player.x, player.y);
            });
            window.GameState.on('world.zoneChange', (data) => {
                this.currentZoneName = data.zone || '';
                this.zoneNameDisplayTime = Date.now();
            });
        }
    }

    // ============================================================
    // Render Loop
    // ============================================================

    /**
     * Start the minimap render loop
     */
    startRenderLoop() {
        const loop = () => {
            const now = Date.now();
            if (now - this.lastRenderTime >= this.renderInterval) {
                this.render();
                this.lastRenderTime = now;
            }
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }

    /**
     * Main render method - draws everything on the canvas
     */
    render() {
        if (!this.ctx || !this.canvas) return;

        const c = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        const player = window.GameState?.player;
        const world = window.GameState?.world;

        if (!player) return;

        // Clear canvas
        c.clearRect(0, 0, w, h);

        // Background (unexplored = dark)
        c.fillStyle = '#0a0a14';
        c.fillRect(0, 0, w, h);

        const halfW = w / 2;
        const halfH = h / 2;
        const tileSize = 8 * this.zoom;

        // ============================================================
        // Draw explored tiles
        // ============================================================
        if (world && world.exploredTiles && world.exploredTiles.size > 0) {
            for (const key of world.exploredTiles) {
                const [tx, ty] = key.split(',').map(Number);
                const { x: sx, y: sy } = this.worldToMinimap(tx, ty);

                // Skip if off-screen
                if (sx < -tileSize || sx > w + tileSize || sy < -tileSize || sy > h + tileSize) continue;

                // Explored tile color (slightly lighter than background)
                c.fillStyle = '#1a1a2e';
                c.fillRect(sx, sy, tileSize - 0.5, tileSize - 0.5);

                // Draw tile type if available
                if (world.tiles && world.tiles[ty] && world.tiles[ty][tx]) {
                    const tile = world.tiles[ty][tx];
                    if (tile.type === 'water') {
                        c.fillStyle = 'rgba(52, 152, 219, 0.3)';
                        c.fillRect(sx, sy, tileSize - 0.5, tileSize - 0.5);
                    } else if (tile.type === 'lava') {
                        c.fillStyle = 'rgba(231, 76, 60, 0.3)';
                        c.fillRect(sx, sy, tileSize - 0.5, tileSize - 0.5);
                    } else if (tile.type === 'path') {
                        c.fillStyle = 'rgba(139, 119, 101, 0.2)';
                        c.fillRect(sx, sy, tileSize - 0.5, tileSize - 0.5);
                    }
                }
            }
        }

        // ============================================================
        // Draw grid (if enabled)
        // ============================================================
        if (this.showGrid) {
            c.strokeStyle = 'rgba(255, 255, 255, 0.05)';
            c.lineWidth = 0.5;
            for (let gx = 0; gx < w; gx += tileSize) {
                c.beginPath();
                c.moveTo(gx, 0);
                c.lineTo(gx, h);
                c.stroke();
            }
            for (let gy = 0; gy < h; gy += tileSize) {
                c.beginPath();
                c.moveTo(0, gy);
                c.lineTo(w, gy);
                c.stroke();
            }
        }

        // ============================================================
        // Draw fog of war (darken unexplored edges)
        // ============================================================
        if (this.showFogOfWar && world && world.exploredTiles) {
            this.drawFogOfWar(c, w, h, tileSize, player, world.exploredTiles);
        }

        // ============================================================
        // Draw exit/portal markers
        // ============================================================
        if (this.showExits && world) {
            // Draw portals
            if (world.portals) {
                world.portals.forEach(portal => {
                    const { x: sx, y: sy } = this.worldToMinimap(portal.x, portal.y);
                    if (this.isOnScreen(sx, sy, w, h)) {
                        this.drawPortalMarker(c, sx, sy, portal);
                    }
                });
            }

            // Draw doors
            if (world.doors) {
                world.doors.forEach(door => {
                    const { x: sx, y: sy } = this.worldToMinimap(door.x, door.y);
                    if (this.isOnScreen(sx, sy, w, h)) {
                        this.drawDoorMarker(c, sx, sy, door);
                    }
                });
            }
        }

        // ============================================================
        // Draw NPC markers (gold dots)
        // ============================================================
        if (this.showNPCs && world && world.npcs) {
            world.npcs.forEach(npc => {
                const { x: sx, y: sy } = this.worldToMinimap(npc.x, npc.y);
                if (this.isOnScreen(sx, sy, w, h)) {
                    this.drawNPCMarker(c, sx, sy, npc);
                }
            });
        }

        // ============================================================
        // Draw monster markers (red squares, if enabled)
        // ============================================================
        if (this.showMonsters && world && world.entities) {
            world.entities.forEach(entity => {
                if (entity.hostile) {
                    const { x: sx, y: sy } = this.worldToMinimap(entity.x, entity.y);
                    if (this.isOnScreen(sx, sy, w, h)) {
                        this.drawMonsterMarker(c, sx, sy, entity);
                    }
                }
            });
        }

        // ============================================================
        // Draw gathering nodes (if enabled)
        // ============================================================
        if (this.showGathering && world && world.gatheringNodes) {
            world.gatheringNodes.forEach(node => {
                const { x: sx, y: sy } = this.worldToMinimap(node.x, node.y);
                if (this.isOnScreen(sx, sy, w, h)) {
                    this.drawGatheringMarker(c, sx, sy, node);
                }
            });
        }

        // ============================================================
        // Draw quest objective markers (yellow exclamation)
        // ============================================================
        if (this.showQuestMarkers) {
            this.questMarkers.forEach(qm => {
                const { x: sx, y: sy } = this.worldToMinimap(qm.x, qm.y);
                if (this.isOnScreen(sx, sy, w, h)) {
                    this.drawQuestMarker(c, sx, sy, qm);
                }
            });
        }

        // ============================================================
        // Draw death markers (grey tombstones)
        // ============================================================
        if (this.showDeathMarkers) {
            this.deathMarkers.forEach(dm => {
                const { x: sx, y: sy } = this.worldToMinimap(dm.x, dm.y);
                if (this.isOnScreen(sx, sy, w, h)) {
                    this.drawDeathMarker(c, sx, sy, dm);
                }
            });
        }

        // ============================================================
        // Draw waypoints (colored flags)
        // ============================================================
        if (this.showWaypoints) {
            this.waypoints.forEach(wp => {
                const { x: sx, y: sy } = this.worldToMinimap(wp.x, wp.y);
                if (this.isOnScreen(sx, sy, w, h)) {
                    this.drawWaypointMarker(c, sx, sy, wp);
                }
            });
        }

        // ============================================================
        // Draw custom markers (player-placed)
        // ============================================================
        if (this.showCustomMarkers) {
            this.customMarkers.forEach(cm => {
                const { x: sx, y: sy } = this.worldToMinimap(cm.x, cm.y);
                if (this.isOnScreen(sx, sy, w, h)) {
                    this.drawCustomMarker(c, sx, sy, cm);
                }
            });
        }

        // ============================================================
        // Draw loot on ground (small colored dots)
        // ============================================================
        if (world && world.loot) {
            world.loot.forEach(loot => {
                const { x: sx, y: sy } = this.worldToMinimap(loot.x, loot.y);
                if (this.isOnScreen(sx, sy, w, h)) {
                    c.fillStyle = '#ffffff44';
                    c.beginPath();
                    c.arc(sx, sy, 1.5, 0, Math.PI * 2);
                    c.fill();
                }
            });
        }

        // ============================================================
        // Draw player marker (center, arrow pointing in direction)
        // ============================================================
        this.drawPlayerMarker(c, halfW, halfH, player);

        // ============================================================
        // Draw zone name overlay
        // ============================================================
        this.drawZoneNameOverlay(c, w, h);

        // ============================================================
        // Draw minimap border
        // ============================================================
        c.strokeStyle = '#4a0e4e';
        c.lineWidth = 2;
        c.strokeRect(0, 0, w, h);

        // Corner accents
        const cornerSize = 8;
        c.strokeStyle = '#7b2d8e';
        c.lineWidth = 2;

        // Top-left
        c.beginPath();
        c.moveTo(0, cornerSize);
        c.lineTo(0, 0);
        c.lineTo(cornerSize, 0);
        c.stroke();

        // Top-right
        c.beginPath();
        c.moveTo(w - cornerSize, 0);
        c.lineTo(w, 0);
        c.lineTo(w, cornerSize);
        c.stroke();

        // Bottom-left
        c.beginPath();
        c.moveTo(0, h - cornerSize);
        c.lineTo(0, h);
        c.lineTo(cornerSize, h);
        c.stroke();

        // Bottom-right
        c.beginPath();
        c.moveTo(w - cornerSize, h);
        c.lineTo(w, h);
        c.lineTo(w, h - cornerSize);
        c.stroke();

        // ============================================================
        // Draw zoom level indicator
        // ============================================================
        c.fillStyle = 'rgba(0,0,0,0.5)';
        c.fillRect(w - 35, h - 16, 32, 14);
        c.fillStyle = '#aaa';
        c.font = '9px monospace';
        c.textAlign = 'center';
        c.fillText(`${this.zoom.toFixed(1)}x`, w - 19, h - 6);
    }

    // ============================================================
    // Marker Drawing Methods
    // ============================================================

    /**
     * Draw the player marker with direction arrow and pulse animation
     */
    drawPlayerMarker(c, x, y, player) {
        // Pulse animation
        this.playerMarkerPulse += 0.05;
        const pulseSize = 1 + Math.sin(this.playerMarkerPulse) * 0.15;

        // Outer glow
        c.fillStyle = 'rgba(255, 255, 255, 0.15)';
        c.beginPath();
        c.arc(x, y, 8 * pulseSize, 0, Math.PI * 2);
        c.fill();

        // Player dot
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(x, y, 3, 0, Math.PI * 2);
        c.fill();

        // Direction arrow
        const dirAngle = this.getDirectionAngle(player.direction);
        const arrowLen = 10;
        const arrowX = x + Math.cos(dirAngle) * arrowLen;
        const arrowY = y + Math.sin(dirAngle) * arrowLen;

        c.strokeStyle = '#ffd700';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(arrowX, arrowY);
        c.stroke();

        // Arrowhead
        const headLen = 4;
        const headAngle = 0.5;
        c.beginPath();
        c.moveTo(arrowX, arrowY);
        c.lineTo(
            arrowX - headLen * Math.cos(dirAngle - headAngle),
            arrowY - headLen * Math.sin(dirAngle - headAngle)
        );
        c.moveTo(arrowX, arrowY);
        c.lineTo(
            arrowX - headLen * Math.cos(dirAngle + headAngle),
            arrowY - headLen * Math.sin(dirAngle + headAngle)
        );
        c.stroke();

        // Player name label
        if (this.zoom >= 1.5) {
            c.fillStyle = '#ffffff';
            c.font = '8px sans-serif';
            c.textAlign = 'center';
            c.fillText(player.name || '', x, y - 10);
        }
    }

    /**
     * Draw fog of war around unexplored areas
     */
    drawFogOfWar(c, w, h, tileSize, player, exploredTiles) {
        // Draw a radial gradient from player position to darken edges
        const gradient = c.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.55);
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(0.7, 'rgba(0, 0, 0, 0.3)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.7)');
        c.fillStyle = gradient;
        c.fillRect(0, 0, w, h);
    }

    /**
     * Draw NPC marker (gold circle with optional label)
     */
    drawNPCMarker(c, x, y, npc) {
        // Gold dot
        c.fillStyle = '#ffd700';
        c.beginPath();
        c.arc(x, y, 3, 0, Math.PI * 2);
        c.fill();

        // Glow
        c.fillStyle = 'rgba(255, 215, 0, 0.2)';
        c.beginPath();
        c.arc(x, y, 5, 0, Math.PI * 2);
        c.fill();

        // Label if zoomed in
        if (this.zoom >= 1.5 && npc.name) {
            c.fillStyle = '#ffd700';
            c.font = '7px sans-serif';
            c.textAlign = 'center';
            c.fillText(npc.name, x, y - 7);
        }
    }

    /**
     * Draw monster marker (red square)
     */
    drawMonsterMarker(c, x, y, entity) {
        const size = entity.elite ? 4 : 3;
        const color = entity.elite ? '#ff4444' : '#e74c3c';

        c.fillStyle = color;
        c.fillRect(x - size / 2, y - size / 2, size, size);

        // Elite monster glow
        if (entity.elite) {
            c.fillStyle = 'rgba(255, 68, 68, 0.3)';
            c.beginPath();
            c.arc(x, y, 6, 0, Math.PI * 2);
            c.fill();
        }
    }

    /**
     * Draw exit/portal marker (purple diamond)
     */
    drawPortalMarker(c, x, y, portal) {
        const size = 5;

        // Diamond shape
        c.fillStyle = '#9b59b6';
        c.beginPath();
        c.moveTo(x, y - size);
        c.lineTo(x + size, y);
        c.lineTo(x, y + size);
        c.lineTo(x - size, y);
        c.closePath();
        c.fill();

        // Glow
        c.fillStyle = 'rgba(155, 89, 182, 0.3)';
        c.beginPath();
        c.arc(x, y, 7, 0, Math.PI * 2);
        c.fill();

        // Label
        if (this.zoom >= 1 && portal.name) {
            c.fillStyle = '#9b59b6';
            c.font = '7px sans-serif';
            c.textAlign = 'center';
            c.fillText(portal.name, x, y - 8);
        }
    }

    /**
     * Draw door marker (brown rectangle)
     */
    drawDoorMarker(c, x, y, door) {
        c.fillStyle = door.open ? '#2ecc71' : '#8b7765';
        c.fillRect(x - 3, y - 2, 6, 4);

        if (this.zoom >= 1.5) {
            c.fillStyle = door.open ? '#2ecc71' : '#8b7765';
            c.font = '7px sans-serif';
            c.textAlign = 'center';
            c.fillText(door.open ? 'Open' : 'Door', x, y - 5);
        }
    }

    /**
     * Draw waypoint marker (colored flag/cross)
     */
    drawWaypointMarker(c, x, y, wp) {
        const color = wp.color || '#ffd700';

        // Flag pole
        c.strokeStyle = color;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x, y - 8);
        c.lineTo(x, y + 3);
        c.stroke();

        // Flag triangle
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x, y - 8);
        c.lineTo(x + 6, y - 5);
        c.lineTo(x, y - 2);
        c.closePath();
        c.fill();

        // Base dot
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y + 3, 1.5, 0, Math.PI * 2);
        c.fill();

        // Label
        if (wp.name && this.zoom >= 0.8) {
            c.fillStyle = color;
            c.font = '7px sans-serif';
            c.textAlign = 'left';
            c.fillText(wp.name, x + 4, y - 4);
        }
    }

    /**
     * Draw quest objective marker (yellow exclamation)
     */
    drawQuestMarker(c, x, y, qm) {
        const color = qm.completed ? '#2ecc71' : '#ffd700';
        const size = 6;

        // Circle background
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, size, 0, Math.PI * 2);
        c.fill();

        // Exclamation mark
        c.fillStyle = '#000';
        c.font = 'bold 9px sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(qm.completed ? '✓' : '!', x, y + 1);
        c.textBaseline = 'alphabetic';

        // Pulsing glow for active quests
        if (!qm.completed) {
            const pulse = Math.sin(Date.now() / 300) * 0.3 + 0.3;
            c.fillStyle = `rgba(255, 215, 0, ${pulse})`;
            c.beginPath();
            c.arc(x, y, size + 3, 0, Math.PI * 2);
            c.fill();
        }

        // Label
        if (qm.name && this.zoom >= 1) {
            c.fillStyle = color;
            c.font = '7px sans-serif';
            c.textAlign = 'center';
            c.fillText(qm.name, x, y - size - 3);
        }
    }

    /**
     * Draw death marker (grey tombstone)
     */
    drawDeathMarker(c, x, y, dm) {
        // Tombstone shape
        c.fillStyle = '#666';
        c.beginPath();
        c.moveTo(x - 4, y + 3);
        c.lineTo(x - 4, y - 2);
        c.arc(x, y - 2, 4, Math.PI, 0);
        c.lineTo(x + 4, y + 3);
        c.closePath();
        c.fill();

        // RIP text
        c.fillStyle = '#999';
        c.font = '5px sans-serif';
        c.textAlign = 'center';
        c.fillText('RIP', x, y + 1);

        // Timestamp label
        if (dm.time && this.zoom >= 1.5) {
            const timeStr = this.formatTimeAgo(dm.time);
            c.fillStyle = '#888';
            c.font = '6px sans-serif';
            c.fillText(timeStr, x, y + 10);
        }
    }

    /**
     * Draw custom player-placed marker
     */
    drawCustomMarker(c, x, y, cm) {
        const color = cm.color || '#3498db';

        // Circle with border
        c.strokeStyle = color;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x, y, 5, 0, Math.PI * 2);
        c.stroke();

        // Inner fill
        c.fillStyle = `${color}44`;
        c.beginPath();
        c.arc(x, y, 5, 0, Math.PI * 2);
        c.fill();

        // Icon based on marker type
        if (cm.type) {
            c.fillStyle = color;
            c.font = '7px sans-serif';
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            const icons = { danger: '⚠', treasure: '💎', note: '📝', camp: '🏕', boss: '💀' };
            c.fillText(icons[cm.type] || '📌', x, y);
            c.textBaseline = 'alphabetic';
        }

        // Label
        if (cm.name) {
            c.fillStyle = color;
            c.font = '7px sans-serif';
            c.textAlign = 'left';
            c.fillText(cm.name, x + 7, y + 3);
        }
    }

    /**
     * Draw gathering node marker
     */
    drawGatheringMarker(c, x, y, node) {
        const colors = {
            herb: '#2ecc71',
            ore: '#95a5a6',
            wood: '#8b4513',
            fish: '#3498db'
        };
        const color = colors[node.type] || '#2ecc71';

        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, 3, 0, Math.PI * 2);
        c.fill();

        if (this.zoom >= 1.5 && node.type) {
            c.fillStyle = color;
            c.font = '7px sans-serif';
            c.textAlign = 'center';
            c.fillText(node.type, x, y - 6);
        }
    }

    /**
     * Draw zone name overlay (brief display on zone change)
     */
    drawZoneNameOverlay(c, w, h) {
        const elapsed = Date.now() - this.zoneNameDisplayTime;
        if (!this.currentZoneName || elapsed > 5000) return;

        // Fade in/out
        let alpha = 1;
        if (elapsed < 500) {
            alpha = elapsed / 500;
        } else if (elapsed > 4000) {
            alpha = 1 - (elapsed - 4000) / 1000;
        }
        alpha = Math.max(0, Math.min(1, alpha));

        // Background
        c.fillStyle = `rgba(0, 0, 0, ${alpha * 0.7})`;
        c.fillRect(0, h - 30, w, 30);

        // Text
        c.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        c.font = 'bold 12px sans-serif';
        c.textAlign = 'center';
        c.fillText(this.currentZoneName, w / 2, h - 12);
    }

    // ============================================================
    // Coordinate Conversion
    // ============================================================

    /**
     * Convert world coordinates to minimap pixel coordinates
     * Accounts for camera offset and zoom
     */
    worldToMinimap(worldX, worldY) {
        const player = window.GameState?.player;
        if (!player) return { x: 0, y: 0 };

        const tileSize = 8 * this.zoom;
        const halfW = this.size / 2;
        const halfH = this.size / 2;

        // Relative to player position, with camera offset
        const relX = (worldX - player.x + this.cameraOffsetX) * tileSize;
        const relY = (worldY - player.y + this.cameraOffsetY) * tileSize;

        return {
            x: halfW + relX,
            y: halfH + relY
        };
    }

    /**
     * Convert minimap pixel coordinates to world coordinates
     */
    minimapToWorld(minimapX, minimapY) {
        const player = window.GameState?.player;
        if (!player) return { x: 0, y: 0 };

        const tileSize = 8 * this.zoom;
        const halfW = this.size / 2;
        const halfH = this.size / 2;

        const worldX = player.x + (minimapX - halfW) / tileSize - this.cameraOffsetX;
        const worldY = player.y + (minimapY - halfH) / tileSize - this.cameraOffsetY;

        return { x: Math.round(worldX), y: Math.round(worldY) };
    }

    // ============================================================
    // Marker Management
    // ============================================================

    /**
     * Add a waypoint marker
     */
    addWaypoint(x, y, name = 'Waypoint', color = '#ffd700') {
        const waypoint = {
            id: ++this.markerIdCounter,
            x,
            y,
            name,
            color,
            createdAt: Date.now()
        };
        this.waypoints.push(waypoint);

        if (window.NotificationManager) {
            window.NotificationManager.show(`Waypoint set: ${name}`, 'info');
        }

        this.saveMarkers();
        return waypoint;
    }

    /**
     * Add a custom player-placed marker
     */
    addCustomMarker(x, y, name = '', color = '#3498db', type = '') {
        const marker = {
            id: ++this.markerIdCounter,
            x,
            y,
            name,
            color,
            type,
            createdAt: Date.now()
        };
        this.customMarkers.push(marker);

        if (window.NotificationManager && name) {
            window.NotificationManager.show(`Marker placed: ${name}`, 'info');
        }

        this.saveMarkers();
        return marker;
    }

    /**
     * Add a death location marker
     */
    addDeathMarker(x, y) {
        const marker = {
            id: ++this.markerIdCounter,
            x,
            y,
            time: Date.now(),
            createdAt: Date.now()
        };
        this.deathMarkers.push(marker);

        if (window.NotificationManager) {
            window.NotificationManager.show('Death location marked on minimap.', 'warning');
        }

        this.saveMarkers();
        return marker;
    }

    /**
     * Add a quest objective marker
     */
    addQuestMarker(x, y, name = '', completed = false) {
        const marker = {
            id: ++this.markerIdCounter,
            x,
            y,
            name,
            completed,
            createdAt: Date.now()
        };
        this.questMarkers.push(marker);
        this.saveMarkers();
        return marker;
    }

    /**
     * Remove a marker by ID
     */
    removeMarker(id) {
        // Search all marker arrays
        this.waypoints = this.waypoints.filter(m => m.id !== id);
        this.customMarkers = this.customMarkers.filter(m => m.id !== id);
        this.questMarkers = this.questMarkers.filter(m => m.id !== id);
        this.deathMarkers = this.deathMarkers.filter(m => m.id !== id);
        this.saveMarkers();
    }

    /**
     * Remove the nearest waypoint to a minimap position
     */
    removeNearestWaypoint(mx, my) {
        const worldPos = this.minimapToWorld(mx, my);
        let nearest = null;
        let nearestDist = Infinity;

        this.waypoints.forEach(wp => {
            const dx = wp.x - worldPos.x;
            const dy = wp.y - worldPos.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearest = wp;
            }
        });

        if (nearest && nearestDist < 20) { // Within 20 tiles
            this.removeMarker(nearest.id);
            if (window.NotificationManager) {
                window.NotificationManager.show(`Removed waypoint: ${nearest.name}`, 'info');
            }
        }
    }

    /**
     * Clear all markers
     */
    clearAllMarkers() {
        this.waypoints = [];
        this.customMarkers = [];
        this.questMarkers = [];
        this.deathMarkers = [];
        this.saveMarkers();
        if (window.NotificationManager) {
            window.NotificationManager.show('All markers cleared.', 'info');
        }
    }

    // ============================================================
    // Custom Marker Context Menu
    // ============================================================

    /**
     * Show custom marker placement menu on right-click
     */
    showCustomMarkerMenu(screenX, screenY, worldX, worldY) {
        const menu = document.createElement('div');
        menu.style.cssText = `
            position: fixed;
            left: ${screenX}px;
            top: ${screenY}px;
            background: #1a1a2e;
            border: 1px solid #4a4a6e;
            border-radius: 6px;
            padding: 4px 0;
            z-index: 10000;
            min-width: 160px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.5);
        `;

        const markerTypes = [
            { type: 'danger', label: '⚠️ Danger', color: '#e74c3c' },
            { type: 'treasure', label: '💎 Treasure', color: '#f1c40f' },
            { type: 'note', label: '📝 Note', color: '#3498db' },
            { type: 'camp', label: '🏕️ Camp', color: '#2ecc71' },
            { type: 'boss', label: '💀 Boss', color: '#9b59b6' },
            { type: '', label: '📌 Pin', color: '#95a5a6' }
        ];

        markerTypes.forEach(mt => {
            const item = document.createElement('div');
            item.style.cssText = `
                padding: 6px 12px;
                cursor: pointer;
                font-size: 12px;
                color: #ddd;
                transition: background 0.1s;
            `;
            item.textContent = mt.label;
            item.addEventListener('mouseenter', () => { item.style.background = '#2a2a4e'; });
            item.addEventListener('mouseleave', () => { item.style.background = 'transparent'; });
            item.addEventListener('click', () => {
                const name = prompt('Marker name (optional):', '');
                this.addCustomMarker(worldX, worldY, name || '', mt.color, mt.type);
                menu.remove();
            });
            menu.appendChild(item);
        });

        // Separator
        const sep = document.createElement('div');
        sep.style.cssText = 'border-top: 1px solid #333; margin: 4px 0;';
        menu.appendChild(sep);

        // Clear all markers option
        const clearItem = document.createElement('div');
        clearItem.style.cssText = `
            padding: 6px 12px;
            cursor: pointer;
            font-size: 12px;
            color: #e74c3c;
            transition: background 0.1s;
        `;
        clearItem.textContent = '🗑️ Clear All Markers';
        clearItem.addEventListener('mouseenter', () => { clearItem.style.background = '#2a2a4e'; });
        clearItem.addEventListener('mouseleave', () => { clearItem.style.background = 'transparent'; });
        clearItem.addEventListener('click', () => {
            if (confirm('Remove all markers?')) {
                this.clearAllMarkers();
            }
            menu.remove();
        });
        menu.appendChild(clearItem);

        document.body.appendChild(menu);

        // Auto-remove menu on outside click
        setTimeout(() => {
            const handler = (e) => {
                if (!menu.contains(e.target)) {
                    menu.remove();
                    window.removeEventListener('mousedown', handler);
                }
            };
            window.addEventListener('mousedown', handler);
        }, 10);
    }

    // ============================================================
    // Zoom
    // ============================================================

    /**
     * Set the minimap zoom level
     */
    setZoom(newZoom) {
        this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, newZoom));
    }

    // ============================================================
    // Persistence
    // ============================================================

    /**
     * Save markers to localStorage
     */
    saveMarkers() {
        try {
            const data = {
                waypoints: this.waypoints,
                customMarkers: this.customMarkers,
                deathMarkers: this.deathMarkers,
                questMarkers: this.questMarkers
            };
            localStorage.setItem('aethermoor_minimap_markers', JSON.stringify(data));
        } catch (err) {
            console.warn('Failed to save minimap markers:', err);
        }
    }

    /**
     * Load saved markers from localStorage
     */
    loadSavedMarkers() {
        try {
            const raw = localStorage.getItem('aethermoor_minimap_markers');
            if (raw) {
                const data = JSON.parse(raw);
                this.waypoints = data.waypoints || [];
                this.customMarkers = data.customMarkers || [];
                this.deathMarkers = data.deathMarkers || [];
                this.questMarkers = data.questMarkers || [];

                // Restore marker ID counter
                const allIds = [
                    ...this.waypoints,
                    ...this.customMarkers,
                    ...this.deathMarkers,
                    ...this.questMarkers
                ].map(m => m.id);
                this.markerIdCounter = allIds.length > 0 ? Math.max(...allIds) : 0;
            }
        } catch (err) {
            console.warn('Failed to load minimap markers:', err);
        }
    }

    // ============================================================
    // Utility Helpers
    // ============================================================

    /**
     * Check if a point is on the minimap screen
     */
    isOnScreen(x, y, w, h) {
        return x >= -10 && x <= w + 10 && y >= -10 && y <= h + 10;
    }

    /**
     * Convert player direction number to angle in radians
     * 0=N, 1=NE, 2=E, 3=SE, 4=S, 5=SW, 6=W, 7=NW
     */
    getDirectionAngle(direction) {
        const angles = [
            -Math.PI / 2,       // 0 = North (up)
            -Math.PI / 4,       // 1 = Northeast
            0,                   // 2 = East (right)
            Math.PI / 4,        // 3 = Southeast
            Math.PI / 2,        // 4 = South (down)
            3 * Math.PI / 4,    // 5 = Southwest
            Math.PI,             // 6 = West (left)
            -3 * Math.PI / 4    // 7 = Northwest
        ];
        return angles[direction] || 0;
    }

    /**
     * Format a timestamp as "Xm ago" or "Xh ago"
     */
    formatTimeAgo(timestamp) {
        const diff = Date.now() - timestamp;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);

        if (hours > 0) return `${hours}h ago`;
        if (minutes > 0) return `${minutes}m ago`;
        return 'Just now';
    }

    /**
     * Clean up resources
     */
    destroy() {
        this.saveMarkers();
        if (this.canvas) {
            this.canvas.style.cursor = 'default';
        }
    }
}

// Register globally
window.MinimapUI = new MinimapUI();
