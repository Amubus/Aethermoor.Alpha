/**
 * Aethermoor Admin - Zone Editor
 * Visual canvas-based zone editor for creating and modifying game zones
 */

(function() {
    'use strict';

    const ZoneEditor = {
        canvas: null,
        ctx: null,
        overlay: null,
        
        currentZone: null,
        zoneData: null,
        
        viewOffset: { x: 0, y: 0 },
        zoom: 1,
        tileSize: 16,
        
        currentTool: 'select',
        currentTile: 'floor',
        
        selectedRoom: null,
        selectedEntity: null,
        
        rooms: [],
        connectors: [],
        entities: [],
        pois: [],
        tiles: [],
        
        isDragging: false,
        isDrawing: false,
        lastMousePos: { x: 0, y: 0 },
        drawStartPos: null,
        
        TILE_COLORS: {
            floor: '#3a3a3a',
            wall: '#1a1a1a',
            water: '#1a4a6e',
            lava: '#6e1a1a',
            door: '#4a3a1a',
            secret: '#2a2a3a'
        },
        
        ROOM_TYPES: ['spawn', 'normal', 'treasure', 'shrine', 'trap', 'elite', 'boss'],
        POI_TYPES: ['chest', 'shrine', 'altar', 'fountain', 'waypoint', 'npc', 'vendor'],
        ENTITY_TYPES: ['monster', 'npc', 'item_spawn', 'trigger', 'portal'],
        
        init: function() {
            this.canvas = document.getElementById('zoneCanvas');
            this.ctx = this.canvas.getContext('2d');
            this.overlay = document.getElementById('zoneCanvasOverlay');
            
            this.bindEvents();
            this.populateZoneSelect();
            this.updateTilePalette();
            
            console.log('[ZoneEditor] Initialized');
        },
        
        bindEvents: function() {
            const self = this;
            
            document.getElementById('loadZoneBtn').addEventListener('click', () => self.loadZone());
            document.getElementById('newZoneBtn').addEventListener('click', () => self.createNewZone());
            document.getElementById('saveZoneBtn').addEventListener('click', () => self.saveZone());
            document.getElementById('regenerateZoneBtn').addEventListener('click', () => self.regenerateZone());
            
            document.querySelectorAll('.ze-tool-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    document.querySelectorAll('.ze-tool-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    self.currentTool = btn.dataset.tool;
                });
            });
            
            this.canvas.addEventListener('mousedown', (e) => self.handleMouseDown(e));
            this.canvas.addEventListener('mousemove', (e) => self.handleMouseMove(e));
            this.canvas.addEventListener('mouseup', (e) => self.handleMouseUp(e));
            this.canvas.addEventListener('wheel', (e) => self.handleWheel(e));
            this.canvas.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                self.handleRightClick(e);
            });
            
            document.addEventListener('keydown', (e) => self.handleKeyDown(e));
            
            document.getElementById('zoneWidth').addEventListener('change', () => self.updateZoneDimensions());
            document.getElementById('zoneHeight').addEventListener('change', () => self.updateZoneDimensions());
        },
        
        populateZoneSelect: function() {
            const select = document.getElementById('zoneSelect');
            
            const zones = this.getAvailableZones();
            select.innerHTML = '<option value="">Select Zone...</option>';
            
            zones.forEach(zone => {
                const option = document.createElement('option');
                option.value = zone.id;
                option.textContent = zone.name;
                select.appendChild(option);
            });
        },
        
        getAvailableZones: function() {
            return [
                { id: 'darkwood_forest', name: 'Darkwood Forest' },
                { id: 'misty_mountains', name: 'Misty Mountains' },
                { id: 'sunshine_plains', name: 'Sunshine Plains' },
                { id: 'crystal_caverns', name: 'Crystal Caverns' },
                { id: 'shadow_reach', name: 'Shadow Reach' },
                { id: 'lavaridge_volcano', name: 'Lavaraidge Volcano' },
                { id: 'frozen_wastes', name: 'Frozen Wastes' },
                { id: 'ancient_ruins', name: 'Ancient Ruins' },
                { id: 'endless_rift', name: 'Endless Rift' },
                { id: 'labyrinth', name: 'Labyrinth' }
            ];
        },
        
        updateTilePalette: function() {
            const self = this;
            document.querySelectorAll('.ze-tile').forEach(tile => {
                tile.addEventListener('click', () => {
                    document.querySelectorAll('.ze-tile').forEach(t => t.classList.remove('selected'));
                    tile.classList.add('selected');
                    self.currentTile = tile.dataset.tile;
                });
            });
        },
        
        loadZone: function() {
            const zoneId = document.getElementById('zoneSelect').value;
            if (!zoneId) {
                this.showToast('Please select a zone to load', 'warning');
                return;
            }
            
            this.fetchZoneData(zoneId).then(data => {
                if (data) {
                    this.zoneData = data;
                    this.currentZone = zoneId;
                    this.rooms = data.rooms || [];
                    this.connectors = data.connectors || [];
                    this.entities = data.entities || [];
                    this.pois = data.pois || [];
                    this.tiles = data.tiles || this.generateDefaultTiles();
                    
                    this.applyZoneToForm();
                    this.render();
                    this.overlay.style.display = 'none';
                    document.getElementById('zoneStatus').textContent = `Loaded: ${zoneId}`;
                }
            });
        },
        
        createNewZone: function() {
            const name = prompt('Enter new zone name:', 'NewZone');
            if (!name) return;
            
            const zoneId = name.toLowerCase().replace(/\s+/g, '_');
            const width = parseInt(document.getElementById('zoneWidth').value) || 200;
            const height = parseInt(document.getElementById('zoneHeight').value) || 200;
            
            this.currentZone = zoneId;
            this.zoneData = {
                zone_id: zoneId,
                name: name,
                width: width,
                height: height,
                difficulty: 1,
                level_min: 1,
                level_max: 10,
                rooms: [],
                connectors: [],
                entities: [],
                pois: [],
                tiles: this.generateDefaultTiles(width, height),
                spawn: { x: width / 2, y: height / 2 }
            };
            
            this.rooms = [];
            this.connectors = [];
            this.entities = [];
            this.pois = [];
            this.tiles = this.zoneData.tiles;
            
            this.applyZoneToForm();
            this.render();
            this.overlay.style.display = 'none';
            document.getElementById('zoneStatus').textContent = `New zone: ${zoneId}`;
            
            this.showToast(`Created new zone: ${name}`, 'success');
        },
        
        generateDefaultTiles: function(width = 200, height = 200) {
            const tiles = [];
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    const distFromEdge = Math.min(x, y, width - x, height - y);
                    tiles.push({
                        x: x,
                        y: y,
                        type: distFromEdge < 5 ? 'wall' : 'floor'
                    });
                }
            }
            return tiles;
        },
        
        saveZone: function() {
            if (!this.currentZone) {
                this.showToast('No zone to save', 'warning');
                return;
            }
            
            this.updateZoneFromForm();
            
            const zonePayload = {
                zone_id: this.currentZone,
                name: this.zoneData.name,
                width: this.zoneData.width,
                height: this.zoneData.height,
                difficulty: this.zoneData.difficulty,
                level_min: this.zoneData.level_min,
                level_max: this.zoneData.level_max,
                rooms: this.rooms,
                connectors: this.connectors,
                entities: this.entities,
                pois: this.pois,
                tiles: this.tiles,
                spawn: this.zoneData.spawn
            };
            
            this.saveZoneData(this.currentZone, zonePayload).then(success => {
                if (success) {
                    this.showToast('Zone saved successfully', 'success');
                } else {
                    this.showToast('Failed to save zone', 'error');
                }
            });
        },
        
        regenerateZone: function() {
            if (!this.currentZone) {
                this.showToast('No zone to regenerate', 'warning');
                return;
            }
            
            if (!confirm('Regenerate zone layout? This will reset rooms and connectors but preserve entities and POIs.')) {
                return;
            }
            
            this.regenerateZoneLayout().then(data => {
                if (data) {
                    this.rooms = data.rooms || [];
                    this.connectors = data.connectors || [];
                    this.tiles = data.tiles || this.tiles;
                    this.render();
                    this.showToast('Zone regenerated', 'success');
                }
            });
        },
        
        fetchZoneData: function(zoneId) {
            return fetch(`/api/admin/zones/${zoneId}`)
                .then(res => res.json())
                .catch(() => null);
        },
        
        saveZoneData: function(zoneId, data) {
            return fetch(`/api/admin/zones/${zoneId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            }).then(res => res.ok).catch(() => false);
        },
        
        regenerateZoneLayout: function() {
            return fetch(`/api/admin/zones/${this.currentZone}/regenerate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            }).then(res => res.json()).catch(() => null);
        },
        
        applyZoneToForm: function() {
            if (!this.zoneData) return;
            
            document.getElementById('zoneName').value = this.zoneData.name || '';
            document.getElementById('zoneWidth').value = this.zoneData.width || 200;
            document.getElementById('zoneHeight').value = this.zoneData.height || 200;
            document.getElementById('zoneDifficulty').value = this.zoneData.difficulty || 1;
            document.getElementById('zoneLevelMin').value = this.zoneData.level_min || 1;
            document.getElementById('zoneLevelMax').value = this.zoneData.level_max || 10;
        },
        
        updateZoneFromForm: function() {
            if (!this.zoneData) return;
            
            this.zoneData.name = document.getElementById('zoneName').value;
            this.zoneData.width = parseInt(document.getElementById('zoneWidth').value) || 200;
            this.zoneData.height = parseInt(document.getElementById('zoneHeight').value) || 200;
            this.zoneData.difficulty = parseInt(document.getElementById('zoneDifficulty').value) || 1;
            this.zoneData.level_min = parseInt(document.getElementById('zoneLevelMin').value) || 1;
            this.zoneData.level_max = parseInt(document.getElementById('zoneLevelMax').value) || 10;
        },
        
        updateZoneDimensions: function() {
            if (!this.zoneData) return;
            
            const width = parseInt(document.getElementById('zoneWidth').value) || 200;
            const height = parseInt(document.getElementById('zoneHeight').value) || 200;
            
            this.zoneData.width = width;
            this.zoneData.height = height;
            this.tiles = this.generateDefaultTiles(width, height);
            this.render();
        },
        
        handleMouseDown: function(e) {
            const pos = this.getCanvasPos(e);
            this.lastMousePos = pos;
            this.drawStartPos = pos;
            
            if (this.currentTool === 'select') {
                this.isDragging = true;
                this.checkSelection(pos);
            } else if (this.currentTool === 'pan') {
                this.isDragging = true;
            } else if (this.currentTool === 'room') {
                this.isDrawing = true;
            } else if (this.currentTool === 'tile') {
                this.isDrawing = true;
                this.paintTile(pos);
            } else if (this.currentTool === 'entity') {
                this.placeEntity(pos);
            } else if (this.currentTool === 'poi') {
                this.placePOI(pos);
            } else if (this.currentTool === 'spawn') {
                this.setSpawn(pos);
            }
        },
        
        handleMouseMove: function(e) {
            const pos = this.getCanvasPos(e);
            document.getElementById('zoneCursorPos').textContent = `X: ${Math.floor(pos.x)}, Y: ${Math.floor(pos.y)}`;
            
            if (this.isDragging && this.currentTool === 'pan') {
                const dx = pos.x - this.lastMousePos.x;
                const dy = pos.y - this.lastMousePos.y;
                this.viewOffset.x += dx;
                this.viewOffset.y += dy;
                this.render();
            } else if (this.isDrawing && this.currentTool === 'room') {
                this.updateRoomPreview(pos);
            } else if (this.isDrawing && this.currentTool === 'tile') {
                this.paintTile(pos);
            }
            
            this.lastMousePos = pos;
        },
        
        handleMouseUp: function(e) {
            if (this.isDrawing && this.currentTool === 'room' && this.drawStartPos) {
                this.finishRoom(this.lastMousePos);
            }
            
            this.isDragging = false;
            this.isDrawing = false;
            this.drawStartPos = null;
            this.roomPreview = null;
        },
        
        handleWheel: function(e) {
            e.preventDefault();
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            const newZoom = Math.max(0.25, Math.min(4, this.zoom * delta));
            
            const pos = this.getCanvasPos(e);
            const scale = newZoom / this.zoom;
            this.viewOffset.x = pos.x - (pos.x - this.viewOffset.x) * scale;
            this.viewOffset.y = pos.y - (pos.y - this.viewOffset.y) * scale;
            
            this.zoom = newZoom;
            document.getElementById('zoneZoom').textContent = `Zoom: ${Math.round(this.zoom * 100)}%`;
            this.render();
        },
        
        handleRightClick: function(e) {
            const pos = this.getCanvasPos(e);
            this.deleteAtPosition(pos);
        },
        
        handleKeyDown: function(e) {
            if (e.key === 'Delete' || e.key === 'Backspace') {
                if (this.selectedRoom || this.selectedEntity) {
                    this.deleteSelection();
                }
            } else if (e.key === 'Escape') {
                this.selectedRoom = null;
                this.selectedEntity = null;
                this.updateSelectionInfo();
                this.render();
            } else if (e.key === 's' && e.ctrlKey) {
                e.preventDefault();
                this.saveZone();
            }
        },
        
        getCanvasPos: function(e) {
            const rect = this.canvas.getBoundingClientRect();
            return {
                x: (e.clientX - rect.left - this.viewOffset.x) / this.zoom,
                y: (e.clientY - rect.top - this.viewOffset.y) / this.zoom
            };
        },
        
        checkSelection: function(pos) {
            this.selectedRoom = null;
            this.selectedEntity = null;
            
            for (let i = this.rooms.length - 1; i >= 0; i--) {
                const room = this.rooms[i];
                if (this.pointInRect(pos, room)) {
                    this.selectedRoom = room;
                    break;
                }
            }
            
            if (!this.selectedRoom) {
                for (let i = this.entities.length - 1; i >= 0; i--) {
                    const entity = this.entities[i];
                    const dist = Math.hypot(pos.x - entity.x, pos.y - entity.y);
                    if (dist < 10) {
                        this.selectedEntity = entity;
                        break;
                    }
                }
            }
            
            this.updateSelectionInfo();
            this.render();
        },
        
        pointInRect: function(point, rect) {
            return point.x >= rect.x && 
                   point.x <= rect.x + rect.width &&
                   point.y >= rect.y && 
                   point.y <= rect.y + rect.height;
        },
        
        updateRoomPreview: function(pos) {
            if (!this.drawStartPos) return;
            
            this.roomPreview = {
                x: Math.min(this.drawStartPos.x, pos.x),
                y: Math.min(this.drawStartPos.y, pos.y),
                width: Math.abs(pos.x - this.drawStartPos.x),
                height: Math.abs(pos.y - this.drawStartPos.y)
            };
            
            this.render();
        },
        
        finishRoom: function(pos) {
            if (!this.roomPreview) return;
            if (this.roomPreview.width < 5 || this.roomPreview.height < 5) return;
            
            const room = {
                ...this.roomPreview,
                id: `room_${Date.now()}`,
                type: 'normal',
                center: [
                    this.roomPreview.x + this.roomPreview.width / 2,
                    this.roomPreview.y + this.roomPreview.height / 2
                ]
            };
            
            this.rooms.push(room);
            this.selectedRoom = room;
            this.roomPreview = null;
            this.updateSelectionInfo();
            this.render();
        },
        
        paintTile: function(pos) {
            const tileX = Math.floor(pos.x);
            const tileY = Math.floor(pos.y);
            
            const existingTile = this.tiles.find(t => t.x === tileX && t.y === tileY);
            if (existingTile) {
                existingTile.type = this.currentTile;
            } else {
                this.tiles.push({ x: tileX, y: tileY, type: this.currentTile });
            }
            
            this.render();
        },
        
        placeEntity: function(pos) {
            const type = prompt('Entity type (monster/npc/item_spawn/trigger/portal):', 'monster');
            if (!type) return;
            
            const entity = {
                id: `entity_${Date.now()}`,
                type: type,
                x: pos.x,
                y: pos.y,
                config: {}
            };
            
            this.entities.push(entity);
            this.selectedEntity = entity;
            this.updateSelectionInfo();
            this.render();
        },
        
        placePOI: function(pos) {
            const type = prompt('POI type (chest/shrine/altar/fountain/waypoint/npc/vendor):', 'chest');
            if (!type) return;
            
            const poi = {
                id: `poi_${Date.now()}`,
                type: type,
                x: pos.x,
                y: pos.y,
                config: {}
            };
            
            this.pois.push(poi);
            this.render();
        },
        
        setSpawn: function(pos) {
            this.zoneData.spawn = { x: pos.x, y: pos.y };
            this.render();
            this.showToast('Spawn point set', 'success');
        },
        
        deleteAtPosition: function(pos) {
            for (let i = this.rooms.length - 1; i >= 0; i--) {
                if (this.pointInRect(pos, this.rooms[i])) {
                    this.rooms.splice(i, 1);
                    this.render();
                    return;
                }
            }
            
            for (let i = this.entities.length - 1; i >= 0; i--) {
                const entity = this.entities[i];
                const dist = Math.hypot(pos.x - entity.x, pos.y - entity.y);
                if (dist < 10) {
                    this.entities.splice(i, 1);
                    this.render();
                    return;
                }
            }
            
            for (let i = this.pois.length - 1; i >= 0; i--) {
                const poi = this.pois[i];
                const dist = Math.hypot(pos.x - poi.x, pos.y - poi.y);
                if (dist < 10) {
                    this.pois.splice(i, 1);
                    this.render();
                    return;
                }
            }
        },
        
        deleteSelection: function() {
            if (this.selectedRoom) {
                const idx = this.rooms.indexOf(this.selectedRoom);
                if (idx >= 0) {
                    this.rooms.splice(idx, 1);
                }
                this.selectedRoom = null;
            }
            
            if (this.selectedEntity) {
                const idx = this.entities.indexOf(this.selectedEntity);
                if (idx >= 0) {
                    this.entities.splice(idx, 1);
                }
                this.selectedEntity = null;
            }
            
            this.updateSelectionInfo();
            this.render();
        },
        
        updateSelectionInfo: function() {
            const info = document.getElementById('selectionInfo');
            
            if (this.selectedRoom) {
                info.innerHTML = `
                    <p><strong>Room Selected</strong></p>
                    <p>ID: ${this.selectedRoom.id}</p>
                    <p>Type: <select id="roomTypeSelect">
                        ${this.ROOM_TYPES.map(t => `<option value="${t}" ${this.selectedRoom.type === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select></p>
                    <p>Position: ${Math.round(this.selectedRoom.x)}, ${Math.round(this.selectedRoom.y)}</p>
                    <p>Size: ${Math.round(this.selectedRoom.width)} x ${Math.round(this.selectedRoom.height)}</p>
                    <button class="btn btn-sm btn-danger" onclick="ZoneEditor.deleteSelection()">Delete Room</button>
                `;
                document.getElementById('roomTypeSelect').addEventListener('change', (e) => {
                    this.selectedRoom.type = e.target.value;
                    this.render();
                });
            } else if (this.selectedEntity) {
                info.innerHTML = `
                    <p><strong>Entity Selected</strong></p>
                    <p>ID: ${this.selectedEntity.id}</p>
                    <p>Type: ${this.selectedEntity.type}</p>
                    <p>Position: ${Math.round(this.selectedEntity.x)}, ${Math.round(this.selectedEntity.y)}</p>
                    <button class="btn btn-sm btn-danger" onclick="ZoneEditor.deleteSelection()">Delete Entity</button>
                `;
            } else {
                info.innerHTML = '<p class="text-muted">No selection</p>';
            }
        },
        
        render: function() {
            if (!this.ctx) return;
            
            const ctx = this.ctx;
            const width = this.canvas.width;
            const height = this.canvas.height;
            
            ctx.fillStyle = '#1a1a2e';
            ctx.fillRect(0, 0, width, height);
            
            ctx.save();
            ctx.translate(this.viewOffset.x, this.viewOffset.y);
            ctx.scale(this.zoom, this.zoom);
            
            this.renderTiles(ctx);
            this.renderRooms(ctx);
            this.renderConnectors(ctx);
            this.renderPOIs(ctx);
            this.renderEntities(ctx);
            this.renderSpawn(ctx);
            this.renderRoomPreview(ctx);
            this.renderSelection(ctx);
            
            ctx.restore();
        },
        
        renderTiles: function(ctx) {
            const tileSize = this.tileSize;
            
            this.tiles.forEach(tile => {
                ctx.fillStyle = this.TILE_COLORS[tile.type] || this.TILE_COLORS.floor;
                ctx.fillRect(tile.x * tileSize, tile.y * tileSize, tileSize, tileSize);
            });
            
            if (this.zoneData) {
                ctx.strokeStyle = '#0f0f1a';
                ctx.lineWidth = 1;
                for (let x = 0; x < this.zoneData.width; x += tileSize) {
                    ctx.beginPath();
                    ctx.moveTo(x, 0);
                    ctx.lineTo(x, this.zoneData.height * tileSize);
                    ctx.stroke();
                }
                for (let y = 0; y < this.zoneData.height; y += tileSize) {
                    ctx.beginPath();
                    ctx.moveTo(0, y);
                    ctx.lineTo(this.zoneData.width * tileSize, y);
                    ctx.stroke();
                }
            }
        },
        
        renderRooms: function(ctx) {
            const tileSize = this.tileSize;
            
            this.rooms.forEach(room => {
                const x = room.x * tileSize;
                const y = room.y * tileSize;
                const w = room.width * tileSize;
                const h = room.height * tileSize;
                
                const colors = {
                    spawn: '#2a5a2a',
                    normal: '#3a3a5a',
                    treasure: '#5a5a2a',
                    shrine: '#2a4a5a',
                    trap: '#5a2a2a',
                    elite: '#5a2a5a',
                    boss: '#8a1a1a'
                };
                
                ctx.fillStyle = colors[room.type] || colors.normal;
                ctx.fillRect(x, y, w, h);
                
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.strokeRect(x, y, w, h);
                
                ctx.fillStyle = '#ffffff';
                ctx.font = '12px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(room.type, x + w / 2, y + h / 2);
                ctx.fillText(`Room ${room.id}`, x + w / 2, y + h / 2 + 14);
            });
        },
        
        renderConnectors: function(ctx) {
            const tileSize = this.tileSize;
            
            ctx.strokeStyle = '#6a6a8a';
            ctx.lineWidth = 4;
            
            this.connectors.forEach(conn => {
                const fromRoom = this.rooms.find(r => r.id === conn.from || r.id === `room_${conn.from}`);
                const toRoom = this.rooms.find(r => r.id === conn.to || r.id === `room_${conn.to}`);
                
                if (fromRoom && toRoom) {
                    ctx.beginPath();
                    ctx.moveTo(fromRoom.center[0] * tileSize, fromRoom.center[1] * tileSize);
                    ctx.lineTo(toRoom.center[0] * tileSize, toRoom.center[1] * tileSize);
                    ctx.stroke();
                }
            });
        },
        
        renderPOIs: function(ctx) {
            const tileSize = this.tileSize;
            
            this.pois.forEach(poi => {
                const x = poi.x * tileSize;
                const y = poi.y * tileSize;
                
                ctx.fillStyle = '#ffd700';
                ctx.beginPath();
                ctx.arc(x, y, 8, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.fillStyle = '#000';
                ctx.font = '10px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(poi.type.charAt(0).toUpperCase(), x, y + 3);
            });
        },
        
        renderEntities: function(ctx) {
            this.entities.forEach(entity => {
                const x = entity.x * this.tileSize;
                const y = entity.y * this.tileSize;
                
                ctx.fillStyle = entity.type === 'monster' ? '#ff4444' : 
                               entity.type === 'npc' ? '#44ff44' : '#4488ff';
                ctx.beginPath();
                ctx.arc(x, y, 6, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1;
                ctx.stroke();
            });
        },
        
        renderSpawn: function(ctx) {
            if (!this.zoneData || !this.zoneData.spawn) return;
            
            const x = this.zoneData.spawn.x * this.tileSize;
            const y = this.zoneData.spawn.y * this.tileSize;
            
            ctx.fillStyle = '#00ff00';
            ctx.beginPath();
            ctx.moveTo(x, y - 10);
            ctx.lineTo(x + 8, y + 6);
            ctx.lineTo(x - 8, y + 6);
            ctx.closePath();
            ctx.fill();
            
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.stroke();
        },
        
        renderRoomPreview: function(ctx) {
            if (!this.roomPreview) return;
            
            const tileSize = this.tileSize;
            const x = this.roomPreview.x * tileSize;
            const y = this.roomPreview.y * tileSize;
            const w = this.roomPreview.width * tileSize;
            const h = this.roomPreview.height * tileSize;
            
            ctx.fillStyle = 'rgba(90, 90, 140, 0.5)';
            ctx.fillRect(x, y, w, h);
            
            ctx.strokeStyle = '#aaaaee';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(x, y, w, h);
            ctx.setLineDash([]);
        },
        
        renderSelection: function(ctx) {
            const tileSize = this.tileSize;
            
            if (this.selectedRoom) {
                const room = this.selectedRoom;
                const x = room.x * tileSize - 2;
                const y = room.y * tileSize - 2;
                const w = room.width * tileSize + 4;
                const h = room.height * tileSize + 4;
                
                ctx.strokeStyle = '#00ffff';
                ctx.lineWidth = 3;
                ctx.strokeRect(x, y, w, h);
                
                ctx.fillStyle = '#00ffff';
                for (let i = 0; i < 4; i++) {
                    const cx = i < 2 ? (i === 0 ? x : x + w) : (i === 2 ? x + w : x);
                    const cy = i < 2 ? (i === 0 ? y : y) : (i === 2 ? y + h : y + h);
                    ctx.beginPath();
                    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            
            if (this.selectedEntity) {
                const x = this.selectedEntity.x * tileSize;
                const y = this.selectedEntity.y * tileSize;
                
                ctx.strokeStyle = '#00ffff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(x, y, 12, 0, Math.PI * 2);
                ctx.stroke();
            }
        },
        
        showToast: function(message, type = 'info') {
            if (typeof Toast !== 'undefined') {
                Toast.show(message, type);
            } else {
                alert(message);
            }
        }
    };
    
    window.ZoneEditor = ZoneEditor;
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => ZoneEditor.init());
    } else {
        ZoneEditor.init();
    }
})();
