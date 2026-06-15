/**
 * Aethermoor - Navigation UI System
 * Navigation with waypoints, path display, direction arrow, and fast travel.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class NavigationUI {
  constructor() {
    this.waypoints = [];
    this.activeWaypoint = null;
    this.path = [];
    this.showPath = true;
    this.directionArrow = { visible: false, angle: 0, distance: 0 };
    this.container = null;
    this.minimapCanvas = null;
    this.minimapCtx = null;
    this._customWaypointColor = '#ffaa00';
    this._fastTravelCosts = {};
  }

  init() {
    this.container = document.getElementById('navigation-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'navigation-panel';
      this.container.className = 'panel navigation-panel';
      document.body.appendChild(this.container);
    }

    this._buildWaypointList();
    this._buildAddWaypointForm();
    this._buildFastTravelSection();
    this._buildDirectionDisplay();
    this._bindEvents();
    this._loadWaypoints();
    this._setupMinimapIntegration();
  }

  _buildWaypointList() {
    const section = document.createElement('div');
    section.className = 'navigation-section';
    section.innerHTML = `
      <div class="waypoint-list-header">
        <h3>Waypoints</h3>
        <button id="clear-active-waypoint-btn" class="btn btn-small btn-danger hidden">Clear Active</button>
      </div>
      <div id="navigation-waypoint-list" class="navigation-waypoint-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildAddWaypointForm() {
    const section = document.createElement('div');
    section.className = 'navigation-section';
    section.innerHTML = `
      <h3>Add Custom Waypoint</h3>
      <form id="add-waypoint-form" class="add-waypoint-form">
        <div class="form-group">
          <label for="waypoint-name-input">Name</label>
          <input type="text" id="waypoint-name-input" class="form-input" placeholder="Waypoint name..." maxlength="50" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="waypoint-x-input">X</label>
            <input type="number" id="waypoint-x-input" class="form-input" placeholder="X" />
          </div>
          <div class="form-group">
            <label for="waypoint-y-input">Y</label>
            <input type="number" id="waypoint-y-input" class="form-input" placeholder="Y" />
          </div>
        </div>
        <div class="form-group">
          <label for="waypoint-color-input">Color</label>
          <input type="color" id="waypoint-color-input" class="form-input form-color" value="#ffaa00" />
        </div>
        <button type="submit" id="add-waypoint-submit-btn" class="btn btn-primary">Add Waypoint</button>
        <button type="button" id="use-current-pos-btn" class="btn btn-secondary">Use Current Position</button>
      </form>
    `;
    this.container.appendChild(section);
  }

  _buildFastTravelSection() {
    const section = document.createElement('div');
    section.className = 'navigation-section';
    section.innerHTML = `
      <h3>Fast Travel</h3>
      <div id="fast-travel-list" class="fast-travel-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildDirectionDisplay() {
    const section = document.createElement('div');
    section.className = 'navigation-section';
    section.innerHTML = `
      <h3>Direction</h3>
      <div id="direction-display" class="direction-display">
        <div id="direction-arrow" class="direction-arrow">
          <span id="direction-arrow-icon">\u2191</span>
        </div>
        <div id="direction-distance" class="direction-distance">No active waypoint</div>
      </div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    const form = document.getElementById('add-waypoint-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this._handleAddWaypoint();
      });
    }

    const useCurrentBtn = document.getElementById('use-current-pos-btn');
    if (useCurrentBtn) {
      useCurrentBtn.addEventListener('click', () => this._useCurrentPosition());
    }

    const clearBtn = document.getElementById('clear-active-waypoint-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => this.clearWaypoint());
    }
  }

  render() {
    this._renderWaypointList();
    this._renderFastTravelList();
    this._renderDirectionDisplay();
  }

  _renderWaypointList() {
    const list = document.getElementById('navigation-waypoint-list');
    if (!list) return;

    if (this.waypoints.length === 0 && !this.activeWaypoint) {
      list.innerHTML = '<div class="empty-state">No waypoints. Add one or click on the minimap.</div>';
      return;
    }

    const player = window.GameState?.player;
    const playerX = player?.x || 0;
    const playerY = player?.y || 0;
    const currentZone = player?.zone || '';

    list.innerHTML = this.waypoints.map(wp => {
      const dx = wp.x - playerX;
      const dy = wp.y - playerY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const isActive = this.activeWaypoint && this.activeWaypoint.id === wp.id;
      const isSameZone = wp.zone === currentZone;

      return `
        <div class="waypoint-item ${isActive ? 'active' : ''} ${wp.isCustom ? 'custom' : ''}" data-waypoint-id="${wp.id}">
          <div class="waypoint-color-indicator" style="background-color: ${wp.color || '#ffaa00'}"></div>
          <div class="waypoint-info">
            <div class="waypoint-name">${this._escapeHtml(wp.name)}</div>
            <div class="waypoint-meta">
              <span class="waypoint-zone">${this._escapeHtml(wp.zone || 'Unknown')}</span>
              <span class="waypoint-distance">${Math.round(distance)}m</span>
              ${!isSameZone ? '<span class="waypoint-different-zone">Different Zone</span>' : ''}
            </div>
          </div>
          <div class="waypoint-actions">
            ${isSameZone ? `
              <button class="btn btn-small btn-navigate" data-waypoint-id="${wp.id}" title="Navigate">
                \U0001F9ED
              </button>
            ` : ''}
            ${wp.isCustom ? `
              <button class="btn btn-small btn-delete-waypoint" data-waypoint-id="${wp.id}" title="Delete">
                \u2716
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('.btn-navigate').forEach(btn => {
      btn.addEventListener('click', () => {
        const wpId = btn.dataset.waypointId;
        const wp = this.waypoints.find(w => w.id === wpId);
        if (wp) this.setWaypoint(wp.x, wp.y, wp.zone, wp.name);
      });
    });

    list.querySelectorAll('.btn-delete-waypoint').forEach(btn => {
      btn.addEventListener('click', () => {
        this.removeWaypoint(btn.dataset.waypointId);
      });
    });

    const clearBtn = document.getElementById('clear-active-waypoint-btn');
    if (clearBtn) clearBtn.classList.toggle('hidden', !this.activeWaypoint);
  }

  _renderFastTravelList() {
    const list = document.getElementById('fast-travel-list');
    if (!list) return;

    const zones = this._getFastTravelZones();

    if (zones.length === 0) {
      list.innerHTML = '<div class="empty-state">No fast travel destinations available</div>';
      return;
    }

    list.innerHTML = zones.map(zone => `
      <div class="fast-travel-item" data-zone-id="${zone.id}">
        <div class="fast-travel-info">
          <span class="fast-travel-icon">${zone.icon || '\U0001F3F0'}</span>
          <span class="fast-travel-name">${this._escapeHtml(zone.name)}</span>
          <span class="fast-travel-cost">${zone.cost || 0} gold</span>
        </div>
        <button class="btn btn-small btn-fast-travel" data-zone-id="${zone.id}" data-cost="${zone.cost || 0}">
          Travel
        </button>
      </div>
    `).join('');

    list.querySelectorAll('.btn-fast-travel').forEach(btn => {
      btn.addEventListener('click', () => {
        const zoneId = btn.dataset.zoneId;
        const cost = parseInt(btn.dataset.cost, 10);
        const zone = zones.find(z => z.id === zoneId);
        if (zone) this.fastTravel(zoneId, zone.waypointId || zoneId, cost);
      });
    });
  }

  _renderDirectionDisplay() {
    const arrowIcon = document.getElementById('direction-arrow-icon');
    const distanceText = document.getElementById('direction-distance');

    if (!this.activeWaypoint) {
      if (arrowIcon) arrowIcon.textContent = '\u2191';
      if (distanceText) distanceText.textContent = 'No active waypoint';
      return;
    }

    const angle = this.directionArrow.angle;
    const distance = this.directionArrow.distance;

    if (arrowIcon) {
      const degrees = angle * (180 / Math.PI);
      arrowIcon.style.transform = `rotate(${degrees}deg)`;
      arrowIcon.textContent = '\u2191';
    }

    if (distanceText) {
      if (distance < 1000) {
        distanceText.textContent = `${Math.round(distance)}m to ${this._escapeHtml(this.activeWaypoint.name)}`;
      } else {
        distanceText.textContent = `${(distance / 1000).toFixed(1)}km to ${this._escapeHtml(this.activeWaypoint.name)}`;
      }
    }
  }

  setWaypoint(x, y, zone, name) {
    this.activeWaypoint = { x, y, zone, name };

    const player = window.GameState?.player;
    if (player && player.zone === zone) {
      this.calculatePath(player.x, player.y, x, y);
    } else {
      this.path = [];
    }

    this.updateDirectionArrow(player?.x || 0, player?.y || 0);
    this.render();

    if (window.NotificationManager) {
      window.NotificationManager.show(`Waypoint set: ${name}`, 'info');
    }

    if (window.GameAPI && window.GameAPI.setWaypoint) {
      window.GameAPI.setWaypoint({ x, y, zone, name }).catch(err => {
        console.error('[NavigationUI] Failed to set waypoint on server:', err);
      });
    }
  }

  clearWaypoint() {
    this.activeWaypoint = null;
    this.path = [];
    this.directionArrow.visible = false;
    this.render();
  }

  updateDirectionArrow(playerX, playerY) {
    if (!this.activeWaypoint) return;

    const dx = this.activeWaypoint.x - playerX;
    const dy = this.activeWaypoint.y - playerY;
    this.directionArrow.angle = Math.atan2(dy, dx);
    this.directionArrow.distance = Math.sqrt(dx * dx + dy * dy);
    this.directionArrow.visible = true;
  }

  calculatePath(fromX, fromY, toX, toY) {
    if (window.PhysicsEngine && window.PhysicsEngine.findPath) {
      try {
        this.path = window.PhysicsEngine.findPath(
          { x: Math.floor(fromX / 32), y: Math.floor(fromY / 32) },
          { x: Math.floor(toX / 32), y: Math.floor(toY / 32) }
        );
      } catch (err) {
        console.error('[NavigationUI] Path calculation failed:', err);
        this.path = [];
      }
    } else {
      this.path = [];
    }
  }

  async fastTravel(zoneId, waypointId, cost) {
    if (!zoneId) return;

    const playerGold = window.GameState?.gold || 0;
    if (playerGold < cost) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Not enough gold. Fast travel costs ${cost} gold.`, 'error');
      }
      return;
    }

    if (!confirm(`Fast travel to ${zoneId} for ${cost} gold?`)) return;

    try {
      const response = await window.GameAPI.fastTravel(zoneId, waypointId);
      if (response && response.zone_key) {
        if (window.GameState) {
          window.GameState.gold = playerGold - cost;
        }
        if (window.NotificationManager) {
          window.NotificationManager.show(`Fast traveled to ${zoneId}`, 'success');
        }
        if (window.PanelManager && window.PanelManager.close) {
          window.PanelManager.close('navigation');
        }
      }
    } catch (err) {
      console.error('[NavigationUI] Failed to fast travel:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to fast travel', 'error');
      }
    }
  }

  addCustomWaypoint(x, y, name, color) {
    if (!name || !name.trim()) {
      if (window.NotificationManager) window.NotificationManager.show('Waypoint name is required', 'error');
      return;
    }

    const waypoint = {
      id: `custom_wp_${Date.now()}`,
      x,
      y,
      name: name.trim(),
      color: color || this._customWaypointColor,
      zone: window.GameState?.player?.zone || 'unknown',
      isCustom: true,
      createdAt: new Date().toISOString()
    };

    this.waypoints.push(waypoint);
    this._saveWaypoints();
    this.render();

    if (window.NotificationManager) {
      window.NotificationManager.show(`Waypoint "${waypoint.name}" added`, 'success');
    }
  }

  removeWaypoint(waypointId) {
    this.waypoints = this.waypoints.filter(w => w.id !== waypointId);

    if (this.activeWaypoint && this.activeWaypoint.id === waypointId) {
      this.clearWaypoint();
    }

    this._saveWaypoints();
    this.render();

    if (window.NotificationManager) {
      window.NotificationManager.show('Waypoint removed', 'success');
    }
  }

  renderOnMinimap(ctx, camera) {
    if (!ctx) return;

    if (this.activeWaypoint) {
      this._drawDirectionArrow(ctx, camera);
    }

    if (this.showPath && this.path.length > 0) {
      this._drawPath(ctx, camera);
    }

    this.waypoints.forEach(wp => {
      this._drawWaypointMarker(ctx, wp, camera);
    });
  }

  _drawDirectionArrow(ctx, camera) {
    if (!this.directionArrow.visible) return;

    const arrowSize = 20;
    const margin = 30;
    const angle = this.directionArrow.angle;

    const cx = window.innerWidth - margin;
    const cy = margin + arrowSize;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    ctx.fillStyle = '#ffaa00';
    ctx.beginPath();
    ctx.moveTo(0, -arrowSize);
    ctx.lineTo(-arrowSize / 2, arrowSize / 2);
    ctx.lineTo(arrowSize / 2, arrowSize / 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    const dist = this.directionArrow.distance;
    const distText = dist < 1000 ? `${Math.round(dist)}m` : `${(dist / 1000).toFixed(1)}km`;
    ctx.fillText(distText, cx, cy + arrowSize + 15);
  }

  _drawPath(ctx, camera) {
    if (this.path.length < 2) return;

    ctx.strokeStyle = 'rgba(255, 170, 0, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();

    this.path.forEach((point, index) => {
      const screenX = (point.x * 32 - camera.x) * camera.scale + ctx.canvas.width / 2;
      const screenY = (point.y * 32 - camera.y) * camera.scale + ctx.canvas.height / 2;

      if (index === 0) {
        ctx.moveTo(screenX, screenY);
      } else {
        ctx.lineTo(screenX, screenY);
      }
    });

    ctx.stroke();
    ctx.setLineDash([]);

    const lastPoint = this.path[this.path.length - 1];
    if (lastPoint) {
      const screenX = (lastPoint.x * 32 - camera.x) * camera.scale + ctx.canvas.width / 2;
      const screenY = (lastPoint.y * 32 - camera.y) * camera.scale + ctx.canvas.height / 2;

      ctx.fillStyle = '#ffaa00';
      ctx.beginPath();
      ctx.arc(screenX, screenY, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawWaypointMarker(ctx, wp, camera) {
    const screenX = (wp.x - camera.x) * camera.scale + ctx.canvas.width / 2;
    const screenY = (wp.y - camera.y) * camera.scale + ctx.canvas.height / 2;

    if (screenX < -50 || screenX > ctx.canvas.width + 50 || screenY < -50 || screenY > ctx.canvas.height + 50) return;

    const color = wp.color || '#ffaa00';
    const isActive = this.activeWaypoint && this.activeWaypoint.id === wp.id;
    const radius = isActive ? 6 : 4;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
    ctx.fill();

    if (isActive) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (camera.scale >= 1) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(wp.name, screenX, screenY - radius - 4);
    }
  }

  _handleAddWaypoint() {
    const nameInput = document.getElementById('waypoint-name-input');
    const xInput = document.getElementById('waypoint-x-input');
    const yInput = document.getElementById('waypoint-y-input');
    const colorInput = document.getElementById('waypoint-color-input');

    const name = nameInput?.value?.trim();
    const x = xInput ? parseInt(xInput.value, 10) : 0;
    const y = yInput ? parseInt(yInput.value, 10) : 0;
    const color = colorInput?.value || this._customWaypointColor;

    if (!name) {
      if (window.NotificationManager) window.NotificationManager.show('Waypoint name is required', 'error');
      return;
    }

    if (isNaN(x) || isNaN(y)) {
      if (window.NotificationManager) window.NotificationManager.show('Invalid coordinates', 'error');
      return;
    }

    this.addCustomWaypoint(x, y, name, color);

    if (nameInput) nameInput.value = '';
    if (xInput) xInput.value = '';
    if (yInput) yInput.value = '';
  }

  _useCurrentPosition() {
    const player = window.GameState?.player;
    if (!player) {
      if (window.NotificationManager) window.NotificationManager.show('Player position not available', 'error');
      return;
    }

    const xInput = document.getElementById('waypoint-x-input');
    const yInput = document.getElementById('waypoint-y-input');

    if (xInput) xInput.value = Math.round(player.x);
    if (yInput) yInput.value = Math.round(player.y);
  }

  _getFastTravelZones() {
    if (window.GameState?.fastTravelZones) {
      return window.GameState.fastTravelZones;
    }

    return [
      { id: 'town_center', name: 'Town Center', icon: '\U0001F3D8\uFE0F', cost: 0, waypointId: 'town_center' },
      { id: 'market', name: 'Market District', icon: '\U0001F6D2', cost: 50, waypointId: 'market' },
      { id: 'dungeon_entrance', name: 'Dungeon Entrance', icon: '\U0001F3F0', cost: 100, waypointId: 'dungeon_entrance' },
      { id: 'forest_edge', name: 'Forest Edge', icon: '\U0001F332', cost: 75, waypointId: 'forest_edge' },
      { id: 'mountain_pass', name: 'Mountain Pass', icon: '\u26F0\uFE0F', cost: 150, waypointId: 'mountain_pass' }
    ];
  }

  _setupMinimapIntegration() {
    const minimapCanvas = document.getElementById('minimap-canvas');
    if (minimapCanvas) {
      this.minimapCanvas = minimapCanvas;
      this.minimapCtx = minimapCanvas.getContext('2d');

      minimapCanvas.addEventListener('click', (e) => {
        const rect = minimapCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const player = window.GameState?.player;
        if (!player) return;

        const worldX = player.x + (x - rect.width / 2) / (minimapCanvas.width / 200);
        const worldY = player.y + (y - rect.height / 2) / (minimapCanvas.height / 200);

        this.setWaypoint(worldX, worldY, player.zone, 'Custom Waypoint');
      });
    }
  }

  async _loadWaypoints() {
    try {
      const response = await window.GameAPI.getWaypoints();
      if (response && response.success) {
        this.waypoints = response.waypoints || [];
        this.render();
      }
    } catch (err) {
      console.error('[NavigationUI] Failed to load waypoints:', err);

      try {
        const saved = localStorage.getItem('aethermoor_waypoints');
        if (saved) {
          this.waypoints = JSON.parse(saved);
          this.render();
        }
      } catch (localErr) {
        console.error('[NavigationUI] Failed to load waypoints from localStorage:', localErr);
      }
    }
  }

  _saveWaypoints() {
    try {
      if (window.GameAPI && window.GameAPI.saveWaypoints) {
        window.GameAPI.saveWaypoints(this.waypoints).catch(err => {
          console.error('[NavigationUI] Failed to save waypoints to server:', err);
        });
      }

      localStorage.setItem('aethermoor_waypoints', JSON.stringify(this.waypoints));
    } catch (err) {
      console.error('[NavigationUI] Failed to save waypoints:', err);
    }
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

if (window.PanelManager) {
  window.PanelManager.register('navigation', NavigationUI);
}

window.NavigationUI = window.NavigationUI || new NavigationUI();
