/**
 * Aethermoor - Phase 3 World Map & Zone Map UI
 * 
 * Full world map with zone nodes, connections, search, filtering,
 * fast travel, waypoints, zone detail view, POI markers, explored
 * vs unexplored areas, and level range display.
 * 
 * Integrates with: GameState, GameAPI, PanelManager, TooltipManager, NotificationManager
 */

class MapUI {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.viewMode = 'world';
    this.zones = [];
    this.currentZone = null;
    this.exploredZones = new Set();
    this.waypoints = [];
    this.selectedZone = null;
    this.searchTerm = '';
    this.searchResults = [];
    this.filterType = 'all';
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.showLevelRanges = true;
    this.showConnections = true;
    this.showUnexplored = true;
    this._isInitialized = false;
    this._animFrame = null;
    this._lastRenderTime = 0;
    this._hoveredZone = null;
    this._zoneMap = new Map();
    this._zonePOIs = new Map();
    this._deathMarkers = [];
    this._gatheringNodes = [];
    this._vendorLocations = [];
    this._displayWidth = 0;
    this._displayHeight = 0;
    this._worldBounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    this._fastTravelCosts = {};
    this._pendingFastTravel = null;
  }

  /**
   * Initialize the map UI. Sets up canvas, loads zone data, binds events.
   */
  async init() {
    if (this._isInitialized) return;

    this.canvas = document.getElementById('world-map-canvas');
    if (!this.canvas) {
      console.error('[MapUI] Canvas element #world-map-canvas not found');
      return;
    }

    this.ctx = this.canvas.getContext('2d');
    this._resizeCanvas();
    this._bindEvents();
    this._bindUIControls();

    try {
      await this._loadZoneData();
    } catch (err) {
      console.error('[MapUI] Failed to load zone data:', err);
      this._showError('Failed to load map data.');
    }

    this._isInitialized = true;
    this._startRenderLoop();
  }

  /**
   * Resize canvas to match its display size.
   */
  _resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.scale(dpr, dpr);
    this._displayWidth = rect.width;
    this._displayHeight = rect.height;
  }

  /**
   * Bind mouse events on the canvas.
   */
  _bindEvents() {
    this.canvas.addEventListener('mousedown', (e) => this._handleMouseDown(e));
    this.canvas.addEventListener('mousemove', (e) => this._handleMouseMove(e));
    this.canvas.addEventListener('mouseup', (e) => this._handleMouseUp(e));
    this.canvas.addEventListener('mouseleave', (e) => this._handleMouseLeave(e));
    this.canvas.addEventListener('wheel', (e) => this._handleWheel(e), { passive: false });
    this.canvas.addEventListener('click', (e) => this._handleClick(e));
    this.canvas.addEventListener('dblclick', (e) => this._handleDoubleClick(e));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('resize', () => this._resizeCanvas());
  }

  /**
   * Bind UI controls: search, filter buttons, view mode toggle, settings.
   */
  _bindUIControls() {
    const searchInput = document.getElementById('map-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchTerm = e.target.value.toLowerCase().trim();
        this._searchZones(this.searchTerm);
        this.render();
      });
    }

    const filterButtons = document.querySelectorAll('.map-filter-btn');
    filterButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        this.filterByType(btn.dataset.filter);
        filterButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    const viewToggle = document.getElementById('map-view-toggle');
    if (viewToggle) {
      viewToggle.addEventListener('click', () => this.toggleViewMode());
    }

    const levelRangeToggle = document.getElementById('map-level-range-toggle');
    if (levelRangeToggle) {
      levelRangeToggle.addEventListener('change', (e) => {
        this.showLevelRanges = e.target.checked;
        this.render();
      });
    }

    const connectionsToggle = document.getElementById('map-connections-toggle');
    if (connectionsToggle) {
      connectionsToggle.addEventListener('change', (e) => {
        this.showConnections = e.target.checked;
        this.render();
      });
    }

    const unexploredToggle = document.getElementById('map-unexplored-toggle');
    if (unexploredToggle) {
      unexploredToggle.addEventListener('change', (e) => {
        this.showUnexplored = e.target.checked;
        this.render();
      });
    }

    const resetViewBtn = document.getElementById('map-reset-view');
    if (resetViewBtn) {
      resetViewBtn.addEventListener('click', () => this._resetView());
    }
  }

  /**
   * Load zone data from the server. Falls back to GameState.
   */
  async _loadZoneData() {
    let data = null;

    if (window.GameAPI) {
      try {
        data = await window.GameAPI.getWorldMap();
      } catch (err) {
        console.warn('[MapUI] GameAPI.getWorldMap failed:', err);
      }
    }

    if (!data && window.GameState?.world) {
      data = {
        zones: window.GameState.world.zoneData?.zones || [],
        connections: window.GameState.world.zoneData?.connections || [],
        exploredZones: Array.from(window.GameState.exploredZones || []),
        waypoints: window.GameState.waypoints || [],
        currentZone: window.GameState.world.currentZone
      };
    }

    if (!data) {
      data = { zones: [], connections: [], exploredZones: [], waypoints: [], currentZone: null };
    }

    this.zones = data.zones || [];
    this._connections = data.connections || [];
    this.exploredZones = new Set(data.exploredZones || []);
    this.waypoints = data.waypoints || [];
    this.currentZone = data.currentZone;
    this._deathMarkers = data.deathMarkers || [];
    this._gatheringNodes = data.gatheringNodes || [];
    this._vendorLocations = data.vendorLocations || [];
    this._fastTravelCosts = data.fastTravelCosts || {};

    this._buildZoneMap();
    this._computeWorldBounds();
    this._resetView();
  }

  /**
   * Build a Map of zoneId -> zone for O(1) lookups.
   */
  _buildZoneMap() {
    this._zoneMap.clear();
    for (const zone of this.zones) {
      this._zoneMap.set(zone.id, zone);
    }
  }

  /**
   * Compute the bounding box of all zones for reset view and minimap.
   */
  _computeWorldBounds() {
    if (this.zones.length === 0) {
      this._worldBounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
      return;
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const zone of this.zones) {
      const x = zone.x || 0;
      const y = zone.y || 0;
      const r = this._getZoneRadius(zone);
      if (x - r < minX) minX = x - r;
      if (y - r < minY) minY = y - r;
      if (x + r > maxX) maxX = x + r;
      if (y + r > maxY) maxY = y + r;
    }

    const padding = 100;
    this._worldBounds = {
      minX: minX - padding,
      minY: minY - padding,
      maxX: maxX + padding,
      maxY: maxY + padding
    };
  }

  /**
   * Get the visual radius of a zone node based on its type/importance.
   */
  _getZoneRadius(zone) {
    switch (zone.type) {
      case 'city': return 30;
      case 'town': return 24;
      case 'dungeon': return 20;
      case 'rift': return 18;
      case 'boss': return 22;
      default: return 16;
    }
  }

  /**
   * Get the color for a zone based on its theme.
   */
  _getZoneThemeColor(zone) {
    if (!this.exploredZones.has(zone.id) && !this.showUnexplored) return null;

    if (!this.exploredZones.has(zone.id)) {
      return { fill: 'rgba(60, 60, 60, 0.5)', stroke: 'rgba(100, 100, 100, 0.6)' };
    }

    const themeColors = {
      forest: { fill: 'rgba(34, 120, 34, 0.6)', stroke: '#4caf50' },
      swamp: { fill: 'rgba(80, 40, 80, 0.6)', stroke: '#9c27b0' },
      desert: { fill: 'rgba(180, 140, 60, 0.6)', stroke: '#ff9800' },
      mountain: { fill: 'rgba(100, 100, 120, 0.6)', stroke: '#9e9e9e' },
      ocean: { fill: 'rgba(20, 60, 120, 0.6)', stroke: '#2196f3' },
      volcano: { fill: 'rgba(140, 30, 10, 0.6)', stroke: '#f44336' },
      tundra: { fill: 'rgba(180, 200, 220, 0.4)', stroke: '#b0bec5' },
      city: { fill: 'rgba(120, 80, 40, 0.6)', stroke: '#ffd700' },
      town: { fill: 'rgba(100, 80, 60, 0.5)', stroke: '#bcaaa4' },
      dungeon: { fill: 'rgba(80, 20, 20, 0.6)', stroke: '#e53935' },
      rift: { fill: 'rgba(100, 0, 120, 0.5)', stroke: '#e040fb' },
      graveyard: { fill: 'rgba(50, 50, 70, 0.6)', stroke: '#78909c' },
      cave: { fill: 'rgba(40, 40, 50, 0.6)', stroke: '#607d8b' }
    };

    return themeColors[zone.theme] || themeColors[zone.type] || { fill: 'rgba(74, 14, 78, 0.5)', stroke: '#4a0e4e' };
  }

  // ============================================================
  // Event Handlers
  // ============================================================

  _handleMouseDown(e) {
    if (e.button === 0) {
      this.isDragging = true;
      this.dragStart = { x: e.clientX - this.camera.x, y: e.clientY - this.camera.y };
      this.canvas.style.cursor = 'grabbing';
    }
  }

  _handleMouseMove(e) {
    if (this.isDragging) {
      this.camera.x = e.clientX - this.dragStart.x;
      this.camera.y = e.clientY - this.dragStart.y;
      return;
    }

    const zone = this._getZoneAtPosition(e.clientX, e.clientY);
    if (zone !== this._hoveredZone) {
      this._hoveredZone = zone;
      if (zone) {
        this._showZoneTooltip(zone, e.clientX, e.clientY);
      } else {
        this._hideTooltip();
      }
    }
  }

  _handleMouseUp(e) {
    this.isDragging = false;
    this.canvas.style.cursor = 'default';
  }

  _handleMouseLeave(e) {
    this.isDragging = false;
    this._hoveredZone = null;
    this._hideTooltip();
  }

  _handleWheel(e) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    this._zoomAt(delta, e.clientX, e.clientY);
  }

  _handleClick(e) {
    if (this.isDragging) return;

    const zone = this._getZoneAtPosition(e.clientX, e.clientY);
    if (zone) {
      this.handleZoneClick(zone);
    }
  }

  _handleDoubleClick(e) {
    if (this.isDragging) return;

    const zone = this._getZoneAtPosition(e.clientX, e.clientY);
    if (zone) {
      this.handleZoneDoubleClick(zone);
    }
  }

  /**
   * Find the zone at the given screen position.
   */
  _getZoneAtPosition(sx, sy) {
    const world = this._screenToWorld(sx, sy);

    for (const zone of this.zones) {
      const dx = world.x - (zone.x || 0);
      const dy = world.y - (zone.y || 0);
      const dist = Math.sqrt(dx * dx + dy * dy);
      const radius = this._getZoneRadius(zone);
      if (dist <= radius) {
        return zone;
      }
    }
    return null;
  }

  /**
   * Convert screen coordinates to world coordinates.
   */
  _screenToWorld(sx, sy) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (sx - rect.left - this.camera.x) / this.camera.zoom,
      y: (sy - rect.top - this.camera.y) / this.camera.zoom
    };
  }

  /**
   * Zoom at a specific screen point.
   */
  _zoomAt(delta, screenX, screenY) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = screenX - rect.left;
    const my = screenY - rect.top;

    const oldZoom = this.camera.zoom;
    const newZoom = Math.max(0.3, Math.min(3.0, oldZoom + delta));

    if (newZoom === oldZoom) return;

    const scale = newZoom / oldZoom;
    this.camera.x = mx - (mx - this.camera.x) * scale;
    this.camera.y = my - (my - this.camera.y) * scale;
    this.camera.zoom = newZoom;
  }

  // ============================================================
  // Zone Interactions
  // ============================================================

  /**
   * Handle single click on a zone: select it and show details panel.
   */
  handleZoneClick(zone) {
    this.selectedZone = zone;
    this._showZoneDetails(zone);

    if (window.PanelManager) {
      window.PanelManager.open('map');
    }
  }

  /**
   * Handle double click on a zone: initiate fast travel if waypoint unlocked.
   */
  handleZoneDoubleClick(zone) {
    if (!this.exploredZones.has(zone.id)) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Cannot travel to an unexplored zone.', 'warning');
      }
      return;
    }

    const hasWaypoint = this.waypoints.some(wp => wp.zoneId === zone.id);
    if (!hasWaypoint && zone.type !== 'town' && zone.type !== 'city') {
      if (window.NotificationManager) {
        window.NotificationManager.show('No waypoint in this zone. Discover a waypoint first.', 'warning');
      }
      return;
    }

    const cost = this._fastTravelCosts[zone.id] || this._calculateTravelCost(zone);
    const playerGold = window.GameState?.player?.gold ?? 0;

    if (playerGold < cost) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Not enough gold for fast travel. Cost: ${cost}g`, 'warning');
      }
      return;
    }

    this._showFastTravelConfirmation(zone, cost);
  }

  /**
   * Show zone details in a side panel or overlay.
   */
  _showZoneDetails(zone) {
    const panel = document.getElementById('map-zone-details');
    if (!panel) return;

    const hasWaypoint = this.waypoints.some(wp => wp.zoneId === zone.id);
    const isCurrentZone = this.currentZone === zone.id;
    const cost = this._fastTravelCosts[zone.id] || this._calculateTravelCost(zone);

    let html = `
      <div class="zone-details-header">
        <h3>${zone.name}</h3>
        <span class="zone-type-badge ${zone.type}">${zone.type}</span>
        ${isCurrentZone ? '<span class="zone-current-badge">Current Location</span>' : ''}
      </div>
    `;

    if (zone.description) {
      html += `<div class="zone-description">${zone.description}</div>`;
    }

    html += `<div class="zone-info-grid">`;

    if (zone.minLevel !== undefined && zone.maxLevel !== undefined) {
      html += `<div class="zone-info-row"><span class="zone-info-label">Level Range:</span><span class="zone-info-value">${zone.minLevel} - ${zone.maxLevel}</span></div>`;
    }

    if (zone.theme) {
      html += `<div class="zone-info-row"><span class="zone-info-label">Theme:</span><span class="zone-info-value">${zone.theme}</span></div>`;
    }

    if (zone.difficulty) {
      html += `<div class="zone-info-row"><span class="zone-info-label">Difficulty:</span><span class="zone-info-value">${zone.difficulty}</span></div>`;
    }

    html += `</div>`;

    if (zone.bosses && zone.bosses.length > 0) {
      html += `<div class="zone-bosses"><h4>Bosses</h4>`;
      for (const boss of zone.bosses) {
        html += `<div class="zone-boss">${boss.name} ${boss.level ? `(Lv.${boss.level})` : ''}</div>`;
      }
      html += `</div>`;
    }

    if (zone.connections && zone.connections.length > 0) {
      html += `<div class="zone-connections"><h4>Connected Zones</h4>`;
      for (const connId of zone.connections) {
        const connZone = this._zoneMap.get(connId);
        const connName = connZone ? connZone.name : connId;
        const connExplored = this.exploredZones.has(connId);
        html += `<div class="zone-connection ${connExplored ? 'explored' : 'unexplored'}">${connName}</div>`;
      }
      html += `</div>`;
    }

    html += `<div class="zone-actions">`;

    if (!isCurrentZone && (hasWaypoint || zone.type === 'town' || zone.type === 'city')) {
      html += `<button class="btn btn-gold zone-fast-travel-btn" data-zone-id="${zone.id}" data-cost="${cost}">Fast Travel (${cost}g)</button>`;
    }

    if (!isCurrentZone) {
      html += `<button class="btn btn-purple zone-set-waypoint-btn" data-zone-id="${zone.id}">Set Waypoint</button>`;
    }

    html += `</div>`;

    panel.innerHTML = html;
    panel.classList.remove('hidden');

    panel.querySelector('.zone-fast-travel-btn')?.addEventListener('click', (e) => {
      const zId = e.target.dataset.zoneId;
      const cost = parseInt(e.target.dataset.cost);
      const targetZone = this._zoneMap.get(zId);
      if (targetZone) {
        this._showFastTravelConfirmation(targetZone, cost);
      }
    });

    panel.querySelector('.zone-set-waypoint-btn')?.addEventListener('click', (e) => {
      const zId = e.target.dataset.zoneId;
      this._setZoneWaypoint(zId);
    });
  }

  /**
   * Show a confirmation dialog for fast travel with gold cost.
   */
  _showFastTravelConfirmation(zone, cost) {
    const dialog = document.getElementById('fast-travel-dialog');
    if (!dialog) {
      this._createFastTravelDialog(zone, cost);
      return;
    }

    const body = document.getElementById('fast-travel-body');
    if (body) {
      body.innerHTML = `
        <p>Travel to <strong>${zone.name}</strong>?</p>
        <div class="travel-cost">Cost: <strong>${cost} gold</strong></div>
        ${zone.minLevel !== undefined ? `<div class="travel-level">Level Range: ${zone.minLevel} - ${zone.maxLevel}</div>` : ''}
      `;
    }

    const confirmBtn = document.getElementById('fast-travel-confirm');
    if (confirmBtn) {
      confirmBtn.onclick = () => {
        this._executeFastTravel(zone, cost);
        dialog.classList.add('hidden');
      };
    }

    dialog.classList.remove('hidden');
  }

  /**
   * Create the fast travel dialog dynamically if it doesn't exist.
   */
  _createFastTravelDialog(zone, cost) {
    const dialog = document.createElement('div');
    dialog.id = 'fast-travel-dialog';
    dialog.className = 'modal-overlay hidden';
    dialog.innerHTML = `
      <div class="modal-dialog">
        <div class="modal-header">
          <h3>Fast Travel</h3>
          <button class="modal-close" onclick="document.getElementById('fast-travel-dialog')?.classList.add('hidden')">&times;</button>
        </div>
        <div class="modal-body" id="fast-travel-body">
          <p>Travel to <strong>${zone.name}</strong>?</p>
          <div class="travel-cost">Cost: <strong>${cost} gold</strong></div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-sm btn-grey" onclick="document.getElementById('fast-travel-dialog')?.classList.add('hidden')">Cancel</button>
          <button class="btn btn-sm btn-gold" id="fast-travel-confirm">Confirm</button>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);

    const confirmBtn = document.getElementById('fast-travel-confirm');
    if (confirmBtn) {
      confirmBtn.onclick = () => {
        this._executeFastTravel(zone, cost);
        dialog.classList.add('hidden');
      };
    }

    dialog.classList.remove('hidden');
  }

  /**
   * Execute fast travel: send to server, update state.
   */
  async _executeFastTravel(zone, cost) {
    if (window.GameAPI) {
      try {
        const result = await window.GameAPI.fastTravel({ zoneId: zone.id, cost });
        if (result && result.zone_key) {
          this.currentZone = result.zone_key;
          if (window.NotificationManager) {
            window.NotificationManager.show(`Traveled to ${zone.name}`, 'success');
          }
        }
      } catch (err) {
        console.error('[MapUI] Fast travel failed:', err);
        if (window.NotificationManager) {
          window.NotificationManager.show(`Fast travel failed: ${err.message}`, 'error');
        }
      }
    } else {
      this.currentZone = zone.id;
      if (window.NotificationManager) {
        window.NotificationManager.show(`Traveled to ${zone.name}`, 'success');
      }
    }
  }

  /**
   * Calculate the gold cost for fast travel to a zone.
   * Based on distance from current zone and zone level.
   */
  _calculateTravelCost(zone) {
    const currentZone = this._zoneMap.get(this.currentZone);
    if (!currentZone) return 10;

    const dx = (zone.x || 0) - (currentZone.x || 0);
    const dy = (zone.y || 0) - (currentZone.y || 0);
    const distance = Math.sqrt(dx * dx + dy * dy);

    const baseCost = 5;
    const distanceCost = Math.floor(distance / 100);
    const levelCost = Math.floor((zone.minLevel || 1) / 10);

    return Math.max(1, baseCost + distanceCost + levelCost);
  }

  /**
   * Set a waypoint in a zone.
   */
  _setZoneWaypoint(zoneId) {
    const zone = this._zoneMap.get(zoneId);
    if (!zone) return;

    this.addWaypoint(zoneId, zone.x || 0, zone.y || 0, zone.name);

    if (window.NotificationManager) {
      window.NotificationManager.show(`Waypoint set: ${zone.name}`, 'info');
    }
  }

  // ============================================================
  // Search & Filter
  // ============================================================

  /**
   * Search zones by name, type, theme, or level range.
   */
  _searchZones(term) {
    this.searchResults = [];
    if (!term) return;

    for (const zone of this.zones) {
      const nameMatch = zone.name && zone.name.toLowerCase().includes(term);
      const typeMatch = zone.type && zone.type.toLowerCase().includes(term);
      const themeMatch = zone.theme && zone.theme.toLowerCase().includes(term);
      const levelMatch = zone.minLevel !== undefined && term.match(/^\d+$/) &&
        parseInt(term) >= zone.minLevel && parseInt(term) <= zone.maxLevel;

      if (nameMatch || typeMatch || themeMatch || levelMatch) {
        this.searchResults.push(zone.id);
      }
    }
  }

  /**
   * Filter zones by type (all, town, dungeon, rift, etc.).
   */
  filterByType(type) {
    this.filterType = type;
    this.render();
  }

  /**
   * Toggle between world map and zone map view.
   */
  toggleViewMode() {
    this.viewMode = this.viewMode === 'world' ? 'zone' : 'world';

    const toggleBtn = document.getElementById('map-view-toggle');
    if (toggleBtn) {
      toggleBtn.textContent = this.viewMode === 'world' ? 'World Map' : 'Zone Map';
    }

    if (this.viewMode === 'zone' && !this.currentZone) {
      if (window.NotificationManager) {
        window.NotificationManager.show('No current zone to display.', 'warning');
      }
      this.viewMode = 'world';
      if (toggleBtn) toggleBtn.textContent = 'World Map';
      return;
    }

    this._resetView();
    this.render();
  }

  // ============================================================
  // Rendering
  // ============================================================

  /**
   * Start the render loop.
   */
  _startRenderLoop() {
    const loop = (time) => {
      if (time - this._lastRenderTime > 33) {
        this.render();
        this._lastRenderTime = time;
      }
      this._animFrame = requestAnimationFrame(loop);
    };
    this._animFrame = requestAnimationFrame(loop);
  }

  /**
   * Main render function. Dispatches to world or zone map rendering.
   */
  render() {
    if (!this.ctx || !this._displayWidth) return;

    const ctx = this.ctx;
    const w = this._displayWidth;
    const h = this._displayHeight;

    ctx.clearRect(0, 0, w, h);

    if (this.viewMode === 'world') {
      this.renderWorldMap();
    } else {
      this.renderZoneMap();
    }
  }

  /**
   * Render the world map showing all zones, connections, and waypoints.
   */
  renderWorldMap() {
    const ctx = this.ctx;

    ctx.save();
    ctx.translate(this.camera.x, this.camera.y);
    ctx.scale(this.camera.zoom, this.camera.zoom);

    this._drawWorldBackground();
    this._drawWorldConnections();
    this._drawWorldZones();
    this._drawWorldWaypoints();
    this._drawWorldPlayerMarker();
    this._drawSearchHighlights();

    ctx.restore();

    this._drawWorldMapLegend();
  }

  /**
   * Draw the world map background with a subtle grid.
   */
  _drawWorldBackground() {
    const ctx = this.ctx;
    const gridSize = 200;
    const startX = Math.floor(-this.camera.x / this.camera.zoom / gridSize) * gridSize;
    const startY = Math.floor(-this.camera.y / this.camera.zoom / gridSize) * gridSize;
    const endX = startX + this._displayWidth / this.camera.zoom + gridSize * 2;
    const endY = startY + this._displayHeight / this.camera.zoom + gridSize * 2;

    ctx.fillStyle = '#0d0520';
    ctx.fillRect(startX, startY, endX - startX, endY - startY);

    ctx.strokeStyle = 'rgba(74, 14, 78, 0.1)';
    ctx.lineWidth = 1 / this.camera.zoom;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += gridSize) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += gridSize) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
  }

  /**
   * Draw connections between zones as lines.
   */
  _drawWorldConnections() {
    if (!this.showConnections) return;

    const ctx = this.ctx;

    for (const conn of this._connections) {
      const [aId, bId] = Array.isArray(conn) ? conn : [conn.from, conn.to];
      const zoneA = this._zoneMap.get(aId);
      const zoneB = this._zoneMap.get(bId);
      if (!zoneA || !zoneB) continue;

      const bothExplored = this.exploredZones.has(aId) && this.exploredZones.has(bId);

      ctx.beginPath();
      ctx.moveTo(zoneA.x || 0, zoneA.y || 0);
      ctx.lineTo(zoneB.x || 0, zoneB.y || 0);

      if (bothExplored) {
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.2)';
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = 'rgba(100, 100, 100, 0.15)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  /**
   * Draw all zone nodes on the world map.
   */
  _drawWorldZones() {
    const ctx = this.ctx;

    for (const zone of this.zones) {
      if (this.filterType !== 'all' && zone.type !== this.filterType) continue;

      const isHovered = this._hoveredZone?.id === zone.id;
      const isSelected = this.selectedZone?.id === zone.id;
      const isCurrent = this.currentZone === zone.id;
      const isSearchResult = this.searchResults.includes(zone.id);
      const hasWaypoint = this.waypoints.some(wp => wp.zoneId === zone.id);

      this._drawZoneNode(zone, isHovered, isSelected, isCurrent, isSearchResult, hasWaypoint);
    }
  }

  /**
   * Draw a single zone node with appropriate styling.
   */
  _drawZoneNode(zone, isHovered, isSelected, isCurrent, isSearchResult, hasWaypoint) {
    const ctx = this.ctx;
    const x = zone.x || 0;
    const y = zone.y || 0;
    const radius = this._getZoneRadius(zone);
    const colors = this._getZoneThemeColor(zone);

    if (!colors) return;

    const pulse = (Math.sin(Date.now() / 500) + 1) / 2;

    if (isCurrent) {
      ctx.beginPath();
      ctx.arc(x, y, radius + 10 + pulse * 5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 215, 0, ${0.3 + pulse * 0.2})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (isSearchResult) {
      ctx.beginPath();
      ctx.arc(x, y, radius + 8 + pulse * 3, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0, 255, 200, ${0.4 + pulse * 0.3})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = colors.fill;
    ctx.fill();

    ctx.strokeStyle = isHovered || isSelected ? '#ffd700' : colors.stroke;
    ctx.lineWidth = isHovered || isSelected ? 3 : 1.5;
    ctx.stroke();

    if (hasWaypoint) {
      ctx.beginPath();
      ctx.arc(x, y - radius - 6, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#2ecc71';
      ctx.fill();
    }

    ctx.fillStyle = this.exploredZones.has(zone.id) ? '#ffd700' : '#808080';
    ctx.font = `bold ${Math.max(9, 11)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(zone.name, x, y + radius + 4);

    if (this.showLevelRanges && zone.minLevel !== undefined) {
      ctx.fillStyle = '#a090b0';
      ctx.font = '9px sans-serif';
      ctx.fillText(`Lv.${zone.minLevel}-${zone.maxLevel}`, x, y + radius + 18);
    }
  }

  /**
   * Draw waypoint markers on the world map.
   */
  _drawWorldWaypoints() {
    const ctx = this.ctx;

    for (const wp of this.waypoints) {
      const zone = this._zoneMap.get(wp.zoneId);
      if (!zone) continue;

      const x = wp.x ?? (zone.x || 0);
      const y = wp.y ?? (zone.y || 0);

      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#2ecc71';
      ctx.fill();
      ctx.strokeStyle = '#27ae60';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (wp.name) {
        ctx.fillStyle = '#2ecc71';
        ctx.font = '8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(wp.name, x, y - 7);
      }
    }
  }

  /**
   * Draw the player's current location marker (pulsing).
   */
  _drawWorldPlayerMarker() {
    if (!this.currentZone) return;

    const zone = this._zoneMap.get(this.currentZone);
    if (!zone) return;

    const ctx = this.ctx;
    const x = zone.x || 0;
    const y = zone.y || 0;
    const pulse = (Math.sin(Date.now() / 300) + 1) / 2;

    ctx.beginPath();
    ctx.arc(x, y, 6 + pulse * 2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(100, 200, 255, ${0.5 + pulse * 0.3})`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#64c8ff';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  /**
   * Draw search result highlights.
   */
  _drawSearchHighlights() {
    if (this.searchResults.length === 0) return;

    const ctx = this.ctx;
    const pulse = (Math.sin(Date.now() / 300) + 1) / 2;

    for (const zoneId of this.searchResults) {
      const zone = this._zoneMap.get(zoneId);
      if (!zone) continue;

      const x = zone.x || 0;
      const y = zone.y || 0;
      const radius = this._getZoneRadius(zone) + 8;

      ctx.beginPath();
      ctx.arc(x, y, radius + pulse * 3, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0, 255, 200, ${0.4 + pulse * 0.3})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  /**
   * Draw the world map legend showing filter colors and symbols.
   */
  _drawWorldMapLegend() {
    const legend = document.getElementById('map-legend');
    if (!legend) return;

    const types = [
      { type: 'city', label: 'City', color: '#ffd700' },
      { type: 'town', label: 'Town', color: '#bcaaa4' },
      { type: 'dungeon', label: 'Dungeon', color: '#e53935' },
      { type: 'rift', label: 'Rift', color: '#e040fb' }
    ];

    legend.innerHTML = types.map(t =>
      `<span class="legend-item"><span class="legend-dot" style="background:${t.color}"></span>${t.label}</span>`
    ).join('');
  }

  /**
   * Render the zone map showing the current zone's interior layout.
   */
  renderZoneMap() {
    const ctx = this.ctx;

    ctx.save();
    ctx.translate(this.camera.x, this.camera.y);
    ctx.scale(this.camera.zoom, this.camera.zoom);

    this._drawZoneBackground();
    this._drawZoneExploredAreas();
    this._drawZonePOIs();
    this._drawZonePlayerPosition();
    this._drawZoneWaypoints();
    this._drawZoneGatheringNodes();
    this._drawZoneVendors();
    this._drawZoneDeathMarkers();

    ctx.restore();

    this._drawZoneMapInfo();
  }

  /**
   * Draw the zone background.
   */
  _drawZoneBackground() {
    const ctx = this.ctx;
    const zone = this._zoneMap.get(this.currentZone);
    if (!zone) return;

    const w = zone.width || 2000;
    const h = zone.height || 2000;

    ctx.fillStyle = '#0d0520';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(74, 14, 78, 0.2)';
    ctx.lineWidth = 1;
    const gridSize = 100;
    ctx.beginPath();
    for (let x = 0; x <= w; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y <= h; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 215, 0, 0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w, h);
  }

  /**
   * Draw explored vs unexplored areas within the zone.
   */
  _drawZoneExploredAreas() {
    const ctx = this.ctx;
    const zone = this._zoneMap.get(this.currentZone);
    if (!zone) return;

    const explored = zone.exploredAreas || [];
    for (const area of explored) {
      ctx.fillStyle = 'rgba(74, 14, 78, 0.15)';
      ctx.fillRect(area.x, area.y, area.w, area.h);
    }

    const unexplored = zone.unexploredAreas || [];
    for (const area of unexplored) {
      ctx.fillStyle = 'rgba(30, 15, 45, 0.6)';
      ctx.fillRect(area.x, area.y, area.w, area.h);
      ctx.strokeStyle = 'rgba(100, 100, 100, 0.3)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(area.x, area.y, area.w, area.h);
      ctx.setLineDash([]);
    }
  }

  /**
   * Draw POIs (NPCs, chests, exits, shrines) within the zone.
   */
  _drawZonePOIs() {
    const ctx = this.ctx;
    const zone = this._zoneMap.get(this.currentZone);
    if (!zone) return;

    const pois = zone.pois || [];
    for (const poi of pois) {
      let color, icon;

      switch (poi.type) {
        case 'npc': color = '#ffd700'; icon = 'N'; break;
        case 'chest': color = '#ff8c00'; icon = 'C'; break;
        case 'exit': color = '#2ecc71'; icon = 'E'; break;
        case 'shrine': color = '#9c27b0'; icon = 'S'; break;
        case 'portal': color = '#e040fb'; icon = 'P'; break;
        default: color = '#a090b0'; icon = '?';
      }

      ctx.beginPath();
      ctx.arc(poi.x, poi.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      ctx.fillStyle = '#1a0a2e';
      ctx.font = 'bold 7px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icon, poi.x, poi.y);

      if (poi.name) {
        ctx.fillStyle = color;
        ctx.font = '8px sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(poi.name, poi.x, poi.y + 8);
      }
    }
  }

  /**
   * Draw the player's current position within the zone.
   */
  _drawZonePlayerPosition() {
    const ctx = this.ctx;
    const player = window.GameState?.player;
    if (!player) return;

    const x = player.x || 0;
    const y = player.y || 0;
    const pulse = (Math.sin(Date.now() / 300) + 1) / 2;

    ctx.beginPath();
    ctx.arc(x, y, 8 + pulse * 2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(100, 200, 255, ${0.3 + pulse * 0.2})`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#64c8ff';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (player.name) {
      ctx.fillStyle = '#64c8ff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(player.name, x, y - 10);
    }
  }

  /**
   * Draw waypoint markers within the zone.
   */
  _drawZoneWaypoints() {
    const ctx = this.ctx;
    const zoneWaypoints = this.waypoints.filter(wp => wp.zoneId === this.currentZone);

    for (const wp of zoneWaypoints) {
      const x = wp.x || 0;
      const y = wp.y || 0;

      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#2ecc71';
      ctx.fill();
      ctx.strokeStyle = '#27ae60';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (wp.name) {
        ctx.fillStyle = '#2ecc71';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(wp.name, x, y - 8);
      }
    }
  }

  /**
   * Draw gathering nodes if the player has Sense unlocked.
   */
  _drawZoneGatheringNodes() {
    const ctx = this.ctx;
    if (!window.GameState?.player?.skills?.includes('Sense')) return;

    for (const node of this._gatheringNodes) {
      if (node.zoneId !== this.currentZone) continue;
      if (node.depleted) continue;

      let color;
      switch (node.resourceType) {
        case 'herb': color = '#4caf50'; break;
        case 'ore': color = '#9e9e9e'; break;
        case 'wood': color = '#8d6e63'; break;
        default: color = '#a090b0';
      }

      ctx.beginPath();
      ctx.arc(node.x, node.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  /**
   * Draw vendor locations if discovered.
   */
  _drawZoneVendors() {
    const ctx = this.ctx;

    for (const vendor of this._vendorLocations) {
      if (vendor.zoneId !== this.currentZone) continue;
      if (!vendor.discovered) continue;

      ctx.beginPath();
      ctx.arc(vendor.x, vendor.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd700';
      ctx.fill();
      ctx.strokeStyle = '#ff8c00';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (vendor.name) {
        ctx.fillStyle = '#ffd700';
        ctx.font = '8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(vendor.name, vendor.x, vendor.y - 7);
      }
    }
  }

  /**
   * Draw death markers showing where the player previously died.
   */
  _drawZoneDeathMarkers() {
    const ctx = this.ctx;
    const zoneDeaths = this._deathMarkers.filter(m => m.zoneId === this.currentZone);

    for (const marker of zoneDeaths) {
      ctx.beginPath();
      ctx.arc(marker.x, marker.y, 8, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 0, 0, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(255, 0, 0, 0.15)';
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✕', marker.x, marker.y);
    }
  }

  /**
   * Draw zone map info overlay (zone name, level range).
   */
  _drawZoneMapInfo() {
    const info = document.getElementById('map-zone-info');
    if (!info) return;

    const zone = this._zoneMap.get(this.currentZone);
    if (!zone) {
      info.innerHTML = '<div class="zone-info-empty">No zone loaded</div>';
      return;
    }

    let html = `<div class="zone-info-name">${zone.name}</div>`;
    if (zone.minLevel !== undefined) {
      html += `<div class="zone-info-level">Level ${zone.minLevel} - ${zone.maxLevel}</div>`;
    }
    if (zone.type) {
      html += `<div class="zone-info-type">${zone.type}</div>`;
    }

    info.innerHTML = html;
  }

  // ============================================================
  // Tooltips
  // ============================================================

  /**
   * Show a tooltip for the hovered zone.
   */
  _showZoneTooltip(zone, x, y) {
    if (!window.TooltipManager) return;

    const isExplored = this.exploredZones.has(zone.id);
    const hasWaypoint = this.waypoints.some(wp => wp.zoneId === zone.id);
    const isCurrent = this.currentZone === zone.id;

    const lines = [
      { text: zone.name, color: '#ffd700', bold: true },
      { text: `Type: ${zone.type || 'Unknown'}`, color: '#c0b0d0' },
    ];

    if (zone.minLevel !== undefined) {
      lines.push({ text: `Level: ${zone.minLevel} - ${zone.maxLevel}`, color: '#a090b0' });
    }

    if (zone.theme) {
      lines.push({ text: `Theme: ${zone.theme}`, color: '#a090b0' });
    }

    if (zone.difficulty) {
      lines.push({ text: `Difficulty: ${zone.difficulty}`, color: '#ff8c00' });
    }

    lines.push({ text: '─'.repeat(20), color: '#666' });
    lines.push({ text: isExplored ? 'Explored' : 'Unexplored', color: isExplored ? '#64c896' : '#808080' });

    if (isCurrent) {
      lines.push({ text: 'Current Location', color: '#64c8ff' });
    }
    if (hasWaypoint) {
      lines.push({ text: 'Waypoint Available', color: '#2ecc71' });
    }

    if (zone.bosses && zone.bosses.length > 0) {
      lines.push({ text: '─'.repeat(20), color: '#666' });
      lines.push({ text: `Bosses: ${zone.bosses.map(b => b.name).join(', ')}`, color: '#e53935' });
    }

    window.TooltipManager.show(lines, x, y);
  }

  _hideTooltip() {
    if (window.TooltipManager) {
      window.TooltipManager.hide();
    }
  }

  // ============================================================
  // Waypoint Management
  // ============================================================

  /**
   * Add a waypoint to the list.
   */
  addWaypoint(zoneId, x, y, name) {
    const existing = this.waypoints.findIndex(wp => wp.zoneId === zoneId && wp.x === x && wp.y === y);
    if (existing !== -1) {
      this.waypoints[existing].name = name;
      return;
    }

    this.waypoints.push({ zoneId, x, y, name });
    this.render();
  }

  /**
   * Mark a zone as explored.
   */
  markZoneExplored(zoneId) {
    this.exploredZones.add(zoneId);
    this.render();
  }

  /**
   * Get detailed info about a zone.
   */
  getZoneInfo(zoneId) {
    const zone = this._zoneMap.get(zoneId);
    if (!zone) return null;

    return {
      id: zone.id,
      name: zone.name,
      type: zone.type,
      theme: zone.theme,
      minLevel: zone.minLevel,
      maxLevel: zone.maxLevel,
      difficulty: zone.difficulty,
      description: zone.description,
      bosses: zone.bosses || [],
      connections: zone.connections || [],
      isExplored: this.exploredZones.has(zoneId),
      hasWaypoint: this.waypoints.some(wp => wp.zoneId === zoneId),
      isCurrentZone: this.currentZone === zoneId
    };
  }

  // ============================================================
  // View Management
  // ============================================================

  /**
   * Reset the camera to show the full world map or current zone.
   */
  _resetView() {
    if (this.viewMode === 'world') {
      const bounds = this._worldBounds;
      const treeW = bounds.maxX - bounds.minX;
      const treeH = bounds.maxY - bounds.minY;

      if (treeW === 0 || treeH === 0) {
        this.camera = { x: 0, y: 0, zoom: 1 };
        return;
      }

      const scaleX = this._displayWidth / treeW;
      const scaleY = this._displayHeight / treeH;
      this.camera.zoom = Math.min(scaleX, scaleY, 1.5);

      const centerX = (bounds.minX + bounds.maxX) / 2;
      const centerY = (bounds.minY + bounds.maxY) / 2;

      this.camera.x = this._displayWidth / 2 - centerX * this.camera.zoom;
      this.camera.y = this._displayHeight / 2 - centerY * this.camera.zoom;
    } else {
      const zone = this._zoneMap.get(this.currentZone);
      if (!zone) {
        this.camera = { x: 0, y: 0, zoom: 1 };
        return;
      }

      const w = zone.width || 2000;
      const h = zone.height || 2000;

      const scaleX = this._displayWidth / w;
      const scaleY = this._displayHeight / h;
      this.camera.zoom = Math.min(scaleX, scaleY, 1.5);

      this.camera.x = this._displayWidth / 2 - (w / 2) * this.camera.zoom;
      this.camera.y = this._displayHeight / 2 - (h / 2) * this.camera.zoom;
    }
  }

  // ============================================================
  // Helpers
  // ============================================================

  /**
   * Show an error message.
   */
  _showError(message) {
    if (window.NotificationManager) {
      window.NotificationManager.show(message, 'error');
    } else {
      console.error('[MapUI]', message);
    }
  }

  /**
   * Destroy the map UI and cancel render loop.
   */
  destroy() {
    if (this._animFrame) {
      cancelAnimationFrame(this._animFrame);
      this._animFrame = null;
    }
    this._isInitialized = false;
    this._hoveredZone = null;
    this._hideTooltip();
  }
}

window.MapUI = new MapUI();
