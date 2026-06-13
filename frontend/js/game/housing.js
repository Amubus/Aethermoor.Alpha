/**
 * Aethermoor - Housing UI System
 * Housing editor with decoration placement, crafting stations, level progress.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class HousingUI {
  constructor() {
    this.house = null;
    this.activeTab = 'view';
    this.availableDecorations = [];
    this.selectedDecoration = null;
    this.isPlacing = false;
    this.placementGrid = [];
    this.container = null;
    this._boundHandlers = {};
    this.gridWidth = 20;
    this.gridHeight = 20;
    this.gridCellSize = 32;
  }

  init() {
    this.container = document.getElementById('housing-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'housing-panel';
      this.container.className = 'panel housing-panel';
      document.body.appendChild(this.container);
    }

    this._buildTabs();
    this._buildHouseView();
    this._buildDecorationCatalog();
    this._buildCraftingStationDisplay();
    this._buildSettingsPanel();
    this._bindEvents();
    this._loadHousingData();
  }

  _buildTabs() {
    const tabsContainer = document.createElement('div');
    tabsContainer.className = 'housing-tabs';
    tabsContainer.innerHTML = `
      <button class="tab-btn active" data-tab="view">House View</button>
      <button class="tab-btn" data-tab="decorate">Decorate</button>
      <button class="tab-btn" data-tab="stations">Crafting Stations</button>
      <button class="tab-btn" data-tab="settings">Settings</button>
    `;
    this.container.appendChild(tabsContainer);
  }

  _buildHouseView() {
    const section = document.createElement('div');
    section.id = 'housing-view-section';
    section.className = 'housing-view-section';
    section.innerHTML = `
      <div class="house-header">
        <div class="house-info">
          <h3 id="house-name-display">My House</h3>
          <div class="house-level-info">
            <span id="house-level-display">Level 1</span>
            <button id="house-upgrade-btn" class="btn btn-small btn-primary">Upgrade</button>
          </div>
        </div>
        <div class="house-progress">
          <div class="progress-label">
            <span>House Progress</span>
            <span id="house-progress-text">0%</span>
          </div>
          <div class="progress-bar housing-progress">
            <div id="house-progress-fill" class="progress-fill" style="width: 0%"></div>
          </div>
        </div>
      </div>
      <div id="house-canvas-container" class="house-canvas-container">
        <canvas id="house-canvas" width="640" height="640"></canvas>
        <div id="placement-overlay" class="placement-overlay hidden"></div>
      </div>
      <div class="house-actions">
        <button id="house-portal-btn" class="btn btn-primary">Go to House</button>
        <button id="house-visitor-btn" class="btn btn-secondary">Visitor Mode: OFF</button>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildDecorationCatalog() {
    const section = document.createElement('div');
    section.id = 'housing-decorate-section';
    section.className = 'housing-decorate-section hidden';
    section.innerHTML = `
      <div class="decorate-header">
        <h3>Decoration Catalog</h3>
        <div class="decorate-filters">
          <select id="decoration-category-filter" class="form-select">
            <option value="all">All Categories</option>
            <option value="furniture">Furniture</option>
            <option value="lighting">Lighting</option>
            <option value="plants">Plants</option>
            <option value="trophies">Trophies</option>
            <option value="rugs">Rugs & Carpets</option>
            <option value="wallpaper">Wallpaper</option>
            <option value="flooring">Flooring</option>
          </select>
          <input type="text" id="decoration-search" class="form-input" placeholder="Search decorations..." />
        </div>
      </div>
      <div class="decorate-layout">
        <div id="decoration-catalog" class="decoration-catalog"></div>
        <div id="decoration-preview" class="decoration-preview hidden">
          <h4 id="preview-name">Select a decoration</h4>
          <div id="preview-icon" class="preview-icon"></div>
          <p id="preview-desc" class="preview-desc"></p>
          <div id="preview-stats" class="preview-stats"></div>
          <button id="place-decoration-btn" class="btn btn-primary">Place Decoration</button>
          <button id="cancel-place-btn" class="btn btn-secondary hidden">Cancel Placement</button>
        </div>
      </div>
      <div id="placed-decorations-list" class="placed-decorations-list">
        <h4>Placed Decorations</h4>
        <div id="placed-decorations" class="placed-decorations"></div>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildCraftingStationDisplay() {
    const section = document.createElement('div');
    section.id = 'housing-stations-section';
    section.className = 'housing-stations-section hidden';
    section.innerHTML = `
      <h3>Crafting Stations</h3>
      <p class="stations-description">Crafting stations in your house provide bonus efficiency for certain professions.</p>
      <div id="crafting-stations-list" class="crafting-stations-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildSettingsPanel() {
    const section = document.createElement('div');
    section.id = 'housing-settings-section';
    section.className = 'housing-settings-section hidden';
    section.innerHTML = `
      <h3>House Settings</h3>
      <div class="settings-group">
        <div class="setting-row">
          <label for="house-name-input">House Name</label>
          <div class="setting-control">
            <input type="text" id="house-name-input" class="form-input" maxlength="30" />
            <button id="save-house-name-btn" class="btn btn-small">Save</button>
          </div>
        </div>
        <div class="setting-row">
          <label>Visitor Mode</label>
          <div class="setting-control">
            <label class="toggle-switch">
              <input type="checkbox" id="visitor-mode-toggle" />
              <span class="toggle-slider"></span>
            </label>
            <span id="visitor-mode-label">Disabled</span>
          </div>
        </div>
        <div class="setting-row">
          <label>Allow Friends to Visit</label>
          <div class="setting-control">
            <label class="toggle-switch">
              <input type="checkbox" id="friends-visit-toggle" />
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>
        <div class="setting-row">
          <label>Show on Housing Directory</label>
          <div class="setting-control">
            <label class="toggle-switch">
              <input type="checkbox" id="directory-listing-toggle" />
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>
      </div>
      <div class="settings-actions">
        <button id="reset-house-btn" class="btn btn-danger">Reset House Layout</button>
      </div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    this.container.querySelectorAll('.housing-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        this.container.querySelectorAll('.housing-tabs .tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._updateTabVisibility();
        this.render();
      });
    });

    const portalBtn = document.getElementById('house-portal-btn');
    if (portalBtn) portalBtn.addEventListener('click', () => this.openPortal());

    const visitorBtn = document.getElementById('house-visitor-btn');
    if (visitorBtn) visitorBtn.addEventListener('click', () => {
      const currentMode = visitorBtn.textContent.includes('ON');
      this.toggleVisitorMode(!currentMode);
    });

    const upgradeBtn = document.getElementById('house-upgrade-btn');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => this.upgradeHouse());

    const placeBtn = document.getElementById('place-decoration-btn');
    if (placeBtn) placeBtn.addEventListener('click', () => {
      if (this.selectedDecoration) {
        this.enterPlacementMode(this.selectedDecoration);
      }
    });

    const cancelPlaceBtn = document.getElementById('cancel-place-btn');
    if (cancelPlaceBtn) cancelPlaceBtn.addEventListener('click', () => this._cancelPlacement());

    const saveNameBtn = document.getElementById('save-house-name-btn');
    if (saveNameBtn) saveNameBtn.addEventListener('click', () => this._saveHouseName());

    const visitorToggle = document.getElementById('visitor-mode-toggle');
    if (visitorToggle) visitorToggle.addEventListener('change', (e) => {
      this.toggleVisitorMode(e.target.checked);
    });

    const categoryFilter = document.getElementById('decoration-category-filter');
    if (categoryFilter) categoryFilter.addEventListener('change', () => this._renderDecorationCatalog());

    const searchInput = document.getElementById('decoration-search');
    if (searchInput) searchInput.addEventListener('input', () => this._renderDecorationCatalog());

    const resetBtn = document.getElementById('reset-house-btn');
    if (resetBtn) resetBtn.addEventListener('click', () => this._resetHouse());

    const canvas = document.getElementById('house-canvas');
    if (canvas) {
      canvas.addEventListener('click', (e) => this._handleCanvasClick(e));
      canvas.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this._cancelPlacement();
      });
    }
  }

  render() {
    if (!this.house) {
      this._renderNoHouseState();
      return;
    }

    if (this.activeTab === 'view') {
      this._renderHouseView();
    } else if (this.activeTab === 'decorate') {
      this._renderDecorationCatalog();
      this._renderPlacedDecorations();
    } else if (this.activeTab === 'stations') {
      this._renderCraftingStations();
    } else if (this.activeTab === 'settings') {
      this._renderSettings();
    }
  }

  _renderNoHouseState() {
    const nameDisplay = document.getElementById('house-name-display');
    if (nameDisplay) nameDisplay.textContent = 'No House Owned';
  }

  _renderHouseView() {
    const house = this.house;
    const nameDisplay = document.getElementById('house-name-display');
    const levelDisplay = document.getElementById('house-level-display');
    const progressFill = document.getElementById('house-progress-fill');
    const progressText = document.getElementById('house-progress-text');
    const visitorBtn = document.getElementById('house-visitor-btn');

    if (nameDisplay) nameDisplay.textContent = house.name || 'My House';
    if (levelDisplay) levelDisplay.textContent = `Level ${house.level || 1}`;

    if (house.level !== undefined && house.maxLevel !== undefined) {
      const pct = Math.min(100, ((house.level - 1) / (house.maxLevel - 1)) * 100);
      if (progressFill) progressFill.style.width = `${pct}%`;
      if (progressText) progressText.textContent = `${Math.round(pct)}%`;
    }

    if (visitorBtn) {
      const mode = house.visitorMode ? 'ON' : 'OFF';
      visitorBtn.textContent = `Visitor Mode: ${mode}`;
      visitorBtn.classList.toggle('btn-active', house.visitorMode);
    }

    this._drawHouseCanvas();
  }

  _renderDecorationCatalog() {
    const catalog = document.getElementById('decoration-catalog');
    if (!catalog) return;

    const categoryFilter = document.getElementById('decoration-category-filter');
    const searchInput = document.getElementById('decoration-search');

    let decorations = this.availableDecorations.length > 0
      ? this.availableDecorations
      : (window.GameState?.housingDecorations || []);

    if (categoryFilter && categoryFilter.value !== 'all') {
      decorations = decorations.filter(d => d.category === categoryFilter.value);
    }

    if (searchInput && searchInput.value) {
      const term = searchInput.value.toLowerCase();
      decorations = decorations.filter(d => d.name.toLowerCase().includes(term));
    }

    const placedIds = (this.house?.placedDecorations || []).map(d => d.id);
    const available = decorations.filter(d => !placedIds.includes(d.id));

    if (available.length === 0) {
      catalog.innerHTML = '<div class="empty-state">No decorations available</div>';
      return;
    }

    catalog.innerHTML = available.map(dec => `
      <div class="decoration-item" data-decoration-id="${dec.id}">
        <span class="decoration-icon">${dec.icon || '\U0001F6CB\uFE0F'}</span>
        <span class="decoration-name">${this._escapeHtml(dec.name)}</span>
        <span class="decoration-category">${this._escapeHtml(dec.category || 'misc')}</span>
      </div>
    `).join('');

    catalog.querySelectorAll('.decoration-item').forEach(item => {
      item.addEventListener('click', () => {
        const decId = item.dataset.decorationId;
        const dec = available.find(d => d.id === decId);
        if (dec) this._selectDecoration(dec);
      });
    });
  }

  _renderPlacedDecorations() {
    const container = document.getElementById('placed-decorations');
    if (!container || !this.house) return;

    const placed = this.house.placedDecorations || [];
    if (placed.length === 0) {
      container.innerHTML = '<div class="empty-state">No decorations placed yet</div>';
      return;
    }

    container.innerHTML = placed.map(dec => `
      <div class="placed-decoration-item" data-placed-id="${dec.id}">
        <span class="placed-icon">${dec.icon || '\U0001F6CB\uFE0F'}</span>
        <span class="placed-name">${this._escapeHtml(dec.name)}</span>
        <span class="placed-position">(${dec.x}, ${dec.y})</span>
        ${dec.rotation ? `<span class="placed-rotation">${dec.rotation}\u00B0</span>` : ''}
        <button class="btn btn-small btn-remove-decor" data-placed-id="${dec.id}">Remove</button>
      </div>
    `).join('');

    container.querySelectorAll('.btn-remove-decor').forEach(btn => {
      btn.addEventListener('click', () => {
        this.removeDecoration(btn.dataset.placedId);
      });
    });
  }

  _renderCraftingStations() {
    const container = document.getElementById('crafting-stations-list');
    if (!container) return;

    const stations = this.house?.craftingStations || [];
    if (stations.length === 0) {
      container.innerHTML = '<div class="empty-state">No crafting stations installed. Upgrade your house to unlock stations.</div>';
      return;
    }

    container.innerHTML = stations.map(station => `
      <div class="crafting-station-item">
        <span class="station-icon">${station.icon || '\u2692\uFE0F'}</span>
        <div class="station-info">
          <span class="station-name">${this._escapeHtml(station.name)}</span>
          <span class="station-bonus">${this._escapeHtml(station.bonus || '')}</span>
        </div>
        <span class="station-level">Lv.${station.level || 1}</span>
      </div>
    `).join('');
  }

  _renderSettings() {
    if (!this.house) return;

    const nameInput = document.getElementById('house-name-input');
    if (nameInput) nameInput.value = this.house.name || '';

    const visitorToggle = document.getElementById('visitor-mode-toggle');
    if (visitorToggle) visitorToggle.checked = !!this.house.visitorMode;

    const visitorLabel = document.getElementById('visitor-mode-label');
    if (visitorLabel) visitorLabel.textContent = this.house.visitorMode ? 'Enabled' : 'Disabled';
  }

  enterPlacementMode(decoration) {
    this.selectedDecoration = decoration;
    this.isPlacing = true;

    const overlay = document.getElementById('placement-overlay');
    if (overlay) overlay.classList.remove('hidden');

    const cancelBtn = document.getElementById('cancel-place-btn');
    if (cancelBtn) cancelBtn.classList.remove('hidden');

    const placeBtn = document.getElementById('place-decoration-btn');
    if (placeBtn) placeBtn.textContent = 'Click on grid to place';

    this._drawHouseCanvas();

    if (window.NotificationManager) {
      window.NotificationManager.show(`Click on the grid to place ${decoration.name}. Right-click to cancel.`, 'info');
    }
  }

  _cancelPlacement() {
    this.isPlacing = false;
    this.selectedDecoration = null;

    const overlay = document.getElementById('placement-overlay');
    if (overlay) overlay.classList.add('hidden');

    const cancelBtn = document.getElementById('cancel-place-btn');
    if (cancelBtn) cancelBtn.classList.add('hidden');

    const placeBtn = document.getElementById('place-decoration-btn');
    if (placeBtn) placeBtn.textContent = 'Place Decoration';

    this._drawHouseCanvas();
  }

  placeDecoration(x, y, rotation = 0) {
    if (!this.selectedDecoration) return;

    if (x < 0 || x >= this.gridWidth || y < 0 || y >= this.gridHeight) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Cannot place outside the grid', 'error');
      }
      return;
    }

    const placed = this.house?.placedDecorations || [];
    const overlap = placed.some(d => d.x === x && d.y === y);
    if (overlap) {
      if (window.NotificationManager) {
        window.NotificationManager.show('A decoration is already placed there', 'error');
      }
      return;
    }

    const decorationData = {
      id: this.selectedDecoration.id,
      name: this.selectedDecoration.name,
      icon: this.selectedDecoration.icon,
      x, y, rotation,
      category: this.selectedDecoration.category
    };

    window.GameAPI.placeHouseDecoration(this.house.id, decorationData).then(response => {
      if (response && response.success) {
        if (!this.house.placedDecorations) this.house.placedDecorations = [];
        this.house.placedDecorations.push(decorationData);
        this._cancelPlacement();
        this.render();
        if (window.NotificationManager) {
          window.NotificationManager.show(`Placed ${decorationData.name}`, 'success');
        }
      }
    }).catch(err => {
      console.error('[HousingUI] Failed to place decoration:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to place decoration', 'error');
      }
    });
  }

  async removeDecoration(decorationId) {
    if (!this.house) return;

    try {
      const response = await window.GameAPI.removeHouseDecoration(this.house.id, decorationId);
      if (response && response.success) {
        this.house.placedDecorations = (this.house.placedDecorations || []).filter(d => d.id !== decorationId);
        this.render();
        if (window.NotificationManager) {
          window.NotificationManager.show('Decoration removed', 'success');
        }
      }
    } catch (err) {
      console.error('[HousingUI] Failed to remove decoration:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to remove decoration', 'error');
      }
    }
  }

  async upgradeHouse() {
    if (!this.house) return;

    const currentLevel = this.house.level || 1;
    const maxLevel = this.house.maxLevel || 10;

    if (currentLevel >= maxLevel) {
      if (window.NotificationManager) {
        window.NotificationManager.show('House is at maximum level', 'info');
      }
      return;
    }

    const upgradeCost = this.house.upgradeCost || { gold: 1000 * currentLevel };
    const goldCost = upgradeCost.gold || 0;

    if (window.GameState && window.GameState.gold < goldCost) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Not enough gold. Upgrade costs ${goldCost} gold.`, 'error');
      }
      return;
    }

    if (!confirm(`Upgrade house to level ${currentLevel + 1} for ${goldCost} gold?`)) return;

    try {
      const response = await window.GameAPI.upgradeHouse(this.house.id);
      if (response && response.success) {
        this.house = response.house || this.house;
        this.render();
        if (window.NotificationManager) {
          window.NotificationManager.show(`House upgraded to level ${this.house.level}!`, 'success');
        }
      }
    } catch (err) {
      console.error('[HousingUI] Failed to upgrade house:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to upgrade house', 'error');
      }
    }
  }

  async toggleVisitorMode(enabled) {
    if (!this.house) return;

    try {
      const response = await window.GameAPI.toggleVisitorMode(this.house.id, enabled);
      if (response && response.success) {
        this.house.visitorMode = enabled;
        this.render();
        if (window.NotificationManager) {
          window.NotificationManager.show(`Visitor mode ${enabled ? 'enabled' : 'disabled'}`, 'success');
        }
      }
    } catch (err) {
      console.error('[HousingUI] Failed to toggle visitor mode:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to toggle visitor mode', 'error');
      }
    }
  }

  async openPortal() {
    try {
      const response = await window.GameAPI.teleportToHouse();
      if (response && response.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show('Teleporting to your house...', 'success');
        }
        if (window.PanelManager && window.PanelManager.close) {
          window.PanelManager.close('housing');
        }
      }
    } catch (err) {
      console.error('[HousingUI] Failed to teleport to house:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to teleport to house', 'error');
      }
    }
  }

  _selectDecoration(decoration) {
    this.selectedDecoration = decoration;

    const preview = document.getElementById('decoration-preview');
    const previewName = document.getElementById('preview-name');
    const previewIcon = document.getElementById('preview-icon');
    const previewDesc = document.getElementById('preview-desc');
    const previewStats = document.getElementById('preview-stats');

    if (preview) preview.classList.remove('hidden');
    if (previewName) previewName.textContent = decoration.name;
    if (previewIcon) previewIcon.textContent = decoration.icon || '\U0001F6CB\uFE0F';
    if (previewDesc) previewDesc.textContent = decoration.description || '';
    if (previewStats && decoration.stats) {
      previewStats.innerHTML = Object.entries(decoration.stats).map(([key, val]) => `
        <span class="preview-stat">${this._formatStatName(key)}: +${val}</span>
      `).join('');
    }
  }

  _handleCanvasClick(e) {
    if (!this.isPlacing) return;

    const canvas = document.getElementById('house-canvas');
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / this.gridCellSize);
    const y = Math.floor((e.clientY - rect.top) / this.gridCellSize);

    this.placeDecoration(x, y, 0);
  }

  _drawHouseCanvas() {
    const canvas = document.getElementById('house-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#2a2a4e';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.gridWidth; x++) {
      ctx.beginPath();
      ctx.moveTo(x * this.gridCellSize, 0);
      ctx.lineTo(x * this.gridCellSize, h);
      ctx.stroke();
    }
    for (let y = 0; y <= this.gridHeight; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * this.gridCellSize);
      ctx.lineTo(w, y * this.gridCellSize);
      ctx.stroke();
    }

    const placed = this.house?.placedDecorations || [];
    placed.forEach(dec => {
      const px = dec.x * this.gridCellSize;
      const py = dec.y * this.gridCellSize;

      ctx.fillStyle = 'rgba(74, 158, 255, 0.3)';
      ctx.fillRect(px + 2, py + 2, this.gridCellSize - 4, this.gridCellSize - 4);

      ctx.font = '20px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dec.icon || '\U0001F6CB\uFE0F', px + this.gridCellSize / 2, py + this.gridCellSize / 2);
    });

    if (this.isPlacing && this.selectedDecoration) {
      ctx.strokeStyle = '#4aff7e';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(0, 0, w, h);
      ctx.setLineDash([]);
    }
  }

  async _saveHouseName() {
    const input = document.getElementById('house-name-input');
    if (!input || !this.house) return;

    const name = input.value.trim();
    if (!name) {
      if (window.NotificationManager) window.NotificationManager.show('House name cannot be empty', 'error');
      return;
    }

    try {
      const response = await window.GameAPI.renameHouse(this.house.id, name);
      if (response && response.success) {
        this.house.name = name;
        this.render();
        if (window.NotificationManager) {
          window.NotificationManager.show(`House renamed to ${name}`, 'success');
        }
      }
    } catch (err) {
      console.error('[HousingUI] Failed to rename house:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to rename house', 'error');
      }
    }
  }

  async _resetHouse() {
    if (!this.house) return;
    if (!confirm('Are you sure you want to reset your house layout? All placed decorations will be returned to your inventory.')) return;

    try {
      const response = await window.GameAPI.resetHouseLayout(this.house.id);
      if (response && response.success) {
        this.house.placedDecorations = [];
        this.render();
        if (window.NotificationManager) {
          window.NotificationManager.show('House layout reset', 'success');
        }
      }
    } catch (err) {
      console.error('[HousingUI] Failed to reset house:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to reset house', 'error');
      }
    }
  }

  _updateTabVisibility() {
    const views = this.container.querySelectorAll('[class$="-section"]');
    views.forEach(view => {
      const viewId = view.id;
      let tabName;
      if (viewId.includes('view-section')) tabName = 'view';
      else if (viewId.includes('decorate-section')) tabName = 'decorate';
      else if (viewId.includes('stations-section')) tabName = 'stations';
      else if (viewId.includes('settings-section')) tabName = 'settings';
      else return;

      view.classList.toggle('hidden', tabName !== this.activeTab);
    });
  }

  async _loadHousingData() {
    try {
      const response = await window.GameAPI.getHousingData();
      if (response && response.success) {
        this.house = response.house || null;
        this.availableDecorations = response.decorations || [];
        this.render();
      }
    } catch (err) {
      console.error('[HousingUI] Failed to load housing data:', err);
    }
  }

  _formatStatName(key) {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

if (window.PanelManager) {
  window.PanelManager.register('housing', HousingUI);
}

window.HousingUI = window.HousingUI || new HousingUI();
