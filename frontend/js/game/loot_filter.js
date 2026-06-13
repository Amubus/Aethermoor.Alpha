/**
 * Aethermoor - Loot Filter Configuration UI
 * Item filter with presets, rules, import/export, and configuration.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class FilterConfigUI {
  constructor() {
    this.filter = {
      mode: 'normal',
      rules: {
        rarity: {
          unique: 'auto_pickup',
          rare: 'highlight',
          magic: 'show',
          normal: 'hide'
        },
        valueThreshold: 50,
        autoPickupThreshold: 500,
        baseTypes: [],
        mods: [],
        minIlvl: 0,
        highlightT1: true,
        sockets: {
          sixSocket: true,
          fiveLink: true
        },
        autoOpen: {
          chests: true,
          strongboxes: true
        },
        classSpecific: false
      }
    };

    this.presets = {
      strict: {
        rarity: { unique: 'auto_pickup', rare: 'auto_pickup', magic: 'highlight', normal: 'hide' },
        valueThreshold: 200,
        autoPickupThreshold: 1000,
        baseTypes: [],
        mods: [],
        minIlvl: 50,
        highlightT1: true,
        sockets: { sixSocket: true, fiveLink: true },
        autoOpen: { chests: true, strongboxes: true },
        classSpecific: false
      },
      normal: {
        rarity: { unique: 'auto_pickup', rare: 'highlight', magic: 'show', normal: 'hide' },
        valueThreshold: 50,
        autoPickupThreshold: 500,
        baseTypes: [],
        mods: [],
        minIlvl: 0,
        highlightT1: true,
        sockets: { sixSocket: true, fiveLink: true },
        autoOpen: { chests: true, strongboxes: true },
        classSpecific: false
      },
      loose: {
        rarity: { unique: 'auto_pickup', rare: 'auto_pickup', magic: 'auto_pickup', normal: 'show' },
        valueThreshold: 0,
        autoPickupThreshold: 0,
        baseTypes: [],
        mods: [],
        minIlvl: 0,
        highlightT1: true,
        sockets: { sixSocket: true, fiveLink: true },
        autoOpen: { chests: true, strongboxes: true },
        classSpecific: false
      }
    };

    this.container = null;
    this._baseTypeSearchTerm = '';
    this._modSearchTerm = '';
  }

  init() {
    this.container = document.getElementById('loot-filter-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'loot-filter-panel';
      this.container.className = 'panel loot-filter-panel';
      document.body.appendChild(this.container);
    }

    this.load();
    this._buildPresetSelector();
    this._buildRarityRules();
    this._buildValueThresholds();
    this._buildBaseTypeRules();
    this._buildModRules();
    this._buildIlvlRule();
    this._buildSocketRules();
    this._buildAutoOpenRules();
    this._buildClassSpecificToggle();
    this._buildImportExport();
    this._bindEvents();
    this.render();
  }

  _buildPresetSelector() {
    const section = document.createElement('div');
    section.className = 'filter-section preset-section';
    section.innerHTML = `
      <h3>Filter Preset</h3>
      <div class="preset-selector">
        <button class="preset-btn ${this.filter.mode === 'strict' ? 'active' : ''}" data-preset="strict">Strict</button>
        <button class="preset-btn ${this.filter.mode === 'normal' ? 'active' : ''}" data-preset="normal">Normal</button>
        <button class="preset-btn ${this.filter.mode === 'loose' ? 'active' : ''}" data-preset="loose">Loose</button>
        <button class="preset-btn ${this.filter.mode === 'custom' ? 'active' : ''}" data-preset="custom">Custom</button>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildRarityRules() {
    const section = document.createElement('div');
    section.className = 'filter-section rarity-section';
    section.innerHTML = `
      <h3>Rarity Rules</h3>
      <div class="rarity-rules">
        <div class="rarity-rule">
          <span class="rarity-label rarity-unique">Unique</span>
          <select class="form-select rarity-action" data-rarity="unique">
            <option value="auto_pickup">Auto Pickup</option>
            <option value="highlight">Highlight</option>
            <option value="show">Show</option>
            <option value="hide">Hide</option>
          </select>
        </div>
        <div class="rarity-rule">
          <span class="rarity-label rarity-rare">Rare</span>
          <select class="form-select rarity-action" data-rarity="rare">
            <option value="auto_pickup">Auto Pickup</option>
            <option value="highlight">Highlight</option>
            <option value="show">Show</option>
            <option value="hide">Hide</option>
          </select>
        </div>
        <div class="rarity-rule">
          <span class="rarity-label rarity-magic">Magic</span>
          <select class="form-select rarity-action" data-rarity="magic">
            <option value="auto_pickup">Auto Pickup</option>
            <option value="highlight">Highlight</option>
            <option value="show">Show</option>
            <option value="hide">Hide</option>
          </select>
        </div>
        <div class="rarity-rule">
          <span class="rarity-label rarity-normal">Normal</span>
          <select class="form-select rarity-action" data-rarity="normal">
            <option value="auto_pickup">Auto Pickup</option>
            <option value="highlight">Highlight</option>
            <option value="show">Show</option>
            <option value="hide">Hide</option>
          </select>
        </div>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildValueThresholds() {
    const section = document.createElement('div');
    section.className = 'filter-section value-section';
    section.innerHTML = `
      <h3>Value Thresholds</h3>
      <div class="threshold-row">
        <label for="value-threshold-slider">Minimum Value to Show</label>
        <div class="threshold-control">
          <input type="range" id="value-threshold-slider" class="form-range" min="0" max="5000" step="10" value="${this.filter.rules.valueThreshold}" />
          <span id="value-threshold-display" class="threshold-value">${this.filter.rules.valueThreshold} gold</span>
        </div>
      </div>
      <div class="threshold-row">
        <label for="auto-pickup-slider">Auto Pickup Threshold</label>
        <div class="threshold-control">
          <input type="range" id="auto-pickup-slider" class="form-range" min="0" max="10000" step="50" value="${this.filter.rules.autoPickupThreshold}" />
          <span id="auto-pickup-display" class="threshold-value">${this.filter.rules.autoPickupThreshold} gold</span>
        </div>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildBaseTypeRules() {
    const section = document.createElement('div');
    section.className = 'filter-section base-types-section';
    section.innerHTML = `
      <h3>Base Type Rules</h3>
      <div class="base-type-controls">
        <input type="text" id="base-type-search" class="form-input" placeholder="Search base types..." />
        <button id="add-base-type-btn" class="btn btn-small">+ Add</button>
      </div>
      <div id="base-type-list" class="base-type-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildModRules() {
    const section = document.createElement('div');
    section.className = 'filter-section mod-rules-section';
    section.innerHTML = `
      <h3>Mod Rules</h3>
      <div class="mod-controls">
        <input type="text" id="mod-search" class="form-input" placeholder="Search mods..." />
        <button id="add-mod-btn" class="btn btn-small">+ Add</button>
      </div>
      <div id="mod-list" class="mod-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildIlvlRule() {
    const section = document.createElement('div');
    section.className = 'filter-section ilvl-section';
    section.innerHTML = `
      <h3>Minimum Item Level</h3>
      <div class="threshold-control">
        <input type="range" id="ilvl-slider" class="form-range" min="0" max="100" step="1" value="${this.filter.rules.minIlvl}" />
        <span id="ilvl-display" class="threshold-value">Level ${this.filter.rules.minIlvl}</span>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildSocketRules() {
    const section = document.createElement('div');
    section.className = 'filter-section sockets-section';
    section.innerHTML = `
      <h3>Socket Rules</h3>
      <div class="socket-rules">
        <label class="toggle-rule">
          <input type="checkbox" id="six-socket-toggle" ${this.filter.rules.sockets.sixSocket ? 'checked' : ''} />
          <span class="toggle-label">Always show 6-socket items</span>
        </label>
        <label class="toggle-rule">
          <input type="checkbox" id="five-link-toggle" ${this.filter.rules.sockets.fiveLink ? 'checked' : ''} />
          <span class="toggle-label">Always show 5-linked items</span>
        </label>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildAutoOpenRules() {
    const section = document.createElement('div');
    section.className = 'filter-section auto-open-section';
    section.innerHTML = `
      <h3>Auto Open</h3>
      <div class="auto-open-rules">
        <label class="toggle-rule">
          <input type="checkbox" id="auto-chests-toggle" ${this.filter.rules.autoOpen.chests ? 'checked' : ''} />
          <span class="toggle-label">Auto open chests</span>
        </label>
        <label class="toggle-rule">
          <input type="checkbox" id="auto-strongboxes-toggle" ${this.filter.rules.autoOpen.strongboxes ? 'checked' : ''} />
          <span class="toggle-label">Auto open strongboxes</span>
        </label>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildClassSpecificToggle() {
    const section = document.createElement('div');
    section.className = 'filter-section class-specific-section';
    section.innerHTML = `
      <h3>Class Specific</h3>
      <div class="class-specific-rules">
        <label class="toggle-rule">
          <input type="checkbox" id="class-specific-toggle" ${this.filter.rules.classSpecific ? 'checked' : ''} />
          <span class="toggle-label">Only show items usable by current class</span>
        </label>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildImportExport() {
    const section = document.createElement('div');
    section.className = 'filter-section import-export-section';
    section.innerHTML = `
      <h3>Import / Export</h3>
      <div class="import-export-actions">
        <button id="export-filter-btn" class="btn btn-secondary">Export Filter</button>
        <button id="import-filter-btn" class="btn btn-secondary">Import Filter</button>
        <button id="reset-filter-btn" class="btn btn-danger">Reset to Default</button>
      </div>
      <div id="import-export-area" class="import-export-area hidden">
        <textarea id="filter-import-text" class="form-input form-textarea" placeholder="Paste filter string here..." rows="5"></textarea>
        <button id="apply-import-btn" class="btn btn-primary">Apply Imported Filter</button>
      </div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    this.container.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => this.applyPreset(btn.dataset.preset));
    });

    this.container.querySelectorAll('.rarity-action').forEach(select => {
      select.addEventListener('change', () => {
        const rarity = select.dataset.rarity;
        this.filter.rules.rarity[rarity] = select.value;
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this.save();
      });
    });

    const valueSlider = document.getElementById('value-threshold-slider');
    if (valueSlider) {
      valueSlider.addEventListener('input', () => {
        this.filter.rules.valueThreshold = parseInt(valueSlider.value, 10);
        const display = document.getElementById('value-threshold-display');
        if (display) display.textContent = `${valueSlider.value} gold`;
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this.save();
      });
    }

    const autoPickupSlider = document.getElementById('auto-pickup-slider');
    if (autoPickupSlider) {
      autoPickupSlider.addEventListener('input', () => {
        this.filter.rules.autoPickupThreshold = parseInt(autoPickupSlider.value, 10);
        const display = document.getElementById('auto-pickup-display');
        if (display) display.textContent = `${autoPickupSlider.value} gold`;
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this.save();
      });
    }

    const ilvlSlider = document.getElementById('ilvl-slider');
    if (ilvlSlider) {
      ilvlSlider.addEventListener('input', () => {
        this.filter.rules.minIlvl = parseInt(ilvlSlider.value, 10);
        const display = document.getElementById('ilvl-display');
        if (display) display.textContent = `Level ${ilvlSlider.value}`;
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this.save();
      });
    }

    const sixSocketToggle = document.getElementById('six-socket-toggle');
    if (sixSocketToggle) {
      sixSocketToggle.addEventListener('change', () => {
        this.filter.rules.sockets.sixSocket = sixSocketToggle.checked;
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this.save();
      });
    }

    const fiveLinkToggle = document.getElementById('five-link-toggle');
    if (fiveLinkToggle) {
      fiveLinkToggle.addEventListener('change', () => {
        this.filter.rules.sockets.fiveLink = fiveLinkToggle.checked;
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this.save();
      });
    }

    const autoChestsToggle = document.getElementById('auto-chests-toggle');
    if (autoChestsToggle) {
      autoChestsToggle.addEventListener('change', () => {
        this.filter.rules.autoOpen.chests = autoChestsToggle.checked;
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this.save();
      });
    }

    const autoStrongboxesToggle = document.getElementById('auto-strongboxes-toggle');
    if (autoStrongboxesToggle) {
      autoStrongboxesToggle.addEventListener('change', () => {
        this.filter.rules.autoOpen.strongboxes = autoStrongboxesToggle.checked;
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this.save();
      });
    }

    const classSpecificToggle = document.getElementById('class-specific-toggle');
    if (classSpecificToggle) {
      classSpecificToggle.addEventListener('change', () => {
        this.filter.rules.classSpecific = classSpecificToggle.checked;
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this.save();
      });
    }

    const addBaseTypeBtn = document.getElementById('add-base-type-btn');
    if (addBaseTypeBtn) {
      addBaseTypeBtn.addEventListener('click', () => this._addBaseType());
    }

    const baseTypeSearch = document.getElementById('base-type-search');
    if (baseTypeSearch) {
      baseTypeSearch.addEventListener('input', (e) => {
        this._baseTypeSearchTerm = e.target.value.toLowerCase();
        this._renderBaseTypeList();
      });
    }

    const addModBtn = document.getElementById('add-mod-btn');
    if (addModBtn) {
      addModBtn.addEventListener('click', () => this._addMod());
    }

    const modSearch = document.getElementById('mod-search');
    if (modSearch) {
      modSearch.addEventListener('input', (e) => {
        this._modSearchTerm = e.target.value.toLowerCase();
        this._renderModList();
      });
    }

    const exportBtn = document.getElementById('export-filter-btn');
    if (exportBtn) exportBtn.addEventListener('click', () => this.exportFilter());

    const importBtn = document.getElementById('import-filter-btn');
    if (importBtn) importBtn.addEventListener('click', () => this._toggleImportArea());

    const applyImportBtn = document.getElementById('apply-import-btn');
    if (applyImportBtn) applyImportBtn.addEventListener('click', () => this._applyImport());

    const resetBtn = document.getElementById('reset-filter-btn');
    if (resetBtn) resetBtn.addEventListener('click', () => this._resetFilter());
  }

  render() {
    this._renderRarityRules();
    this._renderValueThresholds();
    this._renderBaseTypeList();
    this._renderModList();
    this._renderIlvlRule();
    this._renderSocketRules();
    this._renderAutoOpenRules();
    this._renderClassSpecificToggle();
    this._updatePresetButtons();
  }

  _renderRarityRules() {
    this.container.querySelectorAll('.rarity-action').forEach(select => {
      const rarity = select.dataset.rarity;
      if (this.filter.rules.rarity[rarity]) {
        select.value = this.filter.rules.rarity[rarity];
      }
    });
  }

  _renderValueThresholds() {
    const valueSlider = document.getElementById('value-threshold-slider');
    const valueDisplay = document.getElementById('value-threshold-display');
    if (valueSlider) valueSlider.value = this.filter.rules.valueThreshold;
    if (valueDisplay) valueDisplay.textContent = `${this.filter.rules.valueThreshold} gold`;

    const autoPickupSlider = document.getElementById('auto-pickup-slider');
    const autoPickupDisplay = document.getElementById('auto-pickup-display');
    if (autoPickupSlider) autoPickupSlider.value = this.filter.rules.autoPickupThreshold;
    if (autoPickupDisplay) autoPickupDisplay.textContent = `${this.filter.rules.autoPickupThreshold} gold`;
  }

  _renderBaseTypeList() {
    const list = document.getElementById('base-type-list');
    if (!list) return;

    let baseTypes = this.filter.rules.baseTypes || [];

    if (this._baseTypeSearchTerm) {
      baseTypes = baseTypes.filter(bt => bt.toLowerCase().includes(this._baseTypeSearchTerm));
    }

    if (baseTypes.length === 0) {
      list.innerHTML = this._baseTypeSearchTerm
        ? '<div class="empty-state">No matching base types</div>'
        : '<div class="empty-state">No base type rules configured</div>';
      return;
    }

    list.innerHTML = baseTypes.map(bt => `
      <div class="base-type-item">
        <span class="base-type-name">${this._escapeHtml(bt)}</span>
        <button class="btn btn-small btn-remove" data-base-type="${this._escapeHtml(bt)}">&times;</button>
      </div>
    `).join('');

    list.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const bt = btn.dataset.baseType;
        this.filter.rules.baseTypes = this.filter.rules.baseTypes.filter(b => b !== bt);
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this._renderBaseTypeList();
        this.save();
      });
    });
  }

  _renderModList() {
    const list = document.getElementById('mod-list');
    if (!list) return;

    let mods = this.filter.rules.mods || [];

    if (this._modSearchTerm) {
      mods = mods.filter(m => m.toLowerCase().includes(this._modSearchTerm));
    }

    if (mods.length === 0) {
      list.innerHTML = this._modSearchTerm
        ? '<div class="empty-state">No matching mods</div>'
        : '<div class="empty-state">No mod rules configured</div>';
      return;
    }

    list.innerHTML = mods.map(mod => `
      <div class="mod-item">
        <span class="mod-name">${this._escapeHtml(mod)}</span>
        <button class="btn btn-small btn-remove" data-mod="${this._escapeHtml(mod)}">&times;</button>
      </div>
    `).join('');

    list.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const mod = btn.dataset.mod;
        this.filter.rules.mods = this.filter.rules.mods.filter(m => m !== mod);
        this.filter.mode = 'custom';
        this._updatePresetButtons();
        this._renderModList();
        this.save();
      });
    });
  }

  _renderIlvlRule() {
    const slider = document.getElementById('ilvl-slider');
    const display = document.getElementById('ilvl-display');
    if (slider) slider.value = this.filter.rules.minIlvl;
    if (display) display.textContent = `Level ${this.filter.rules.minIlvl}`;
  }

  _renderSocketRules() {
    const sixSocket = document.getElementById('six-socket-toggle');
    const fiveLink = document.getElementById('five-link-toggle');
    if (sixSocket) sixSocket.checked = this.filter.rules.sockets.sixSocket;
    if (fiveLink) fiveLink.checked = this.filter.rules.sockets.fiveLink;
  }

  _renderAutoOpenRules() {
    const chests = document.getElementById('auto-chests-toggle');
    const strongboxes = document.getElementById('auto-strongboxes-toggle');
    if (chests) chests.checked = this.filter.rules.autoOpen.chests;
    if (strongboxes) strongboxes.checked = this.filter.rules.autoOpen.strongboxes;
  }

  _renderClassSpecificToggle() {
    const toggle = document.getElementById('class-specific-toggle');
    if (toggle) toggle.checked = this.filter.rules.classSpecific;
  }

  _updatePresetButtons() {
    this.container.querySelectorAll('.preset-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === this.filter.mode);
    });
  }

  applyPreset(presetName) {
    if (!this.presets[presetName]) return;

    this.filter.mode = presetName;
    this.filter.rules = JSON.parse(JSON.stringify(this.presets[presetName]));
    this.render();
    this.save();

    if (window.NotificationManager) {
      window.NotificationManager.show(`Applied ${presetName} filter preset`, 'success');
    }
  }

  save() {
    try {
      if (window.GameAPI && window.GameAPI.saveLootFilter) {
        window.GameAPI.saveLootFilter(this.filter).catch(err => {
          console.error('[FilterConfigUI] Failed to save filter to server:', err);
        });
      }

      localStorage.setItem('aethermoor_loot_filter', JSON.stringify(this.filter));
    } catch (err) {
      console.error('[FilterConfigUI] Failed to save filter:', err);
    }
  }

  load() {
    try {
      const saved = localStorage.getItem('aethermoor_loot_filter');
      if (saved) {
        const parsed = JSON.parse(saved);
        this.filter = { ...this.filter, ...parsed };
        this.filter.rules = { ...this.filter.rules, ...(parsed.rules || {}) };
      }
    } catch (err) {
      console.error('[FilterConfigUI] Failed to load filter from localStorage:', err);
    }

    if (window.GameAPI && window.GameAPI.getLootFilter) {
      window.GameAPI.getLootFilter().then(response => {
        if (response && response.success && response.filter) {
          this.filter = { ...this.filter, ...response.filter };
          this.filter.rules = { ...this.filter.rules, ...(response.filter.rules || {}) };
          this.render();
        }
      }).catch(err => {
        console.error('[FilterConfigUI] Failed to load filter from server:', err);
      });
    }
  }

  exportFilter() {
    try {
      const filterString = btoa(JSON.stringify(this.filter));

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(filterString).then(() => {
          if (window.NotificationManager) {
            window.NotificationManager.show('Filter copied to clipboard', 'success');
          }
        }).catch(() => {
          this._showExportText(filterString);
        });
      } else {
        this._showExportText(filterString);
      }
    } catch (err) {
      console.error('[FilterConfigUI] Failed to export filter:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to export filter', 'error');
      }
    }
  }

  _showExportText(filterString) {
    const importArea = document.getElementById('import-export-area');
    const importText = document.getElementById('filter-import-text');

    if (importArea) importArea.classList.remove('hidden');
    if (importText) {
      importText.value = filterString;
      importText.select();
    }

    if (window.NotificationManager) {
      window.NotificationManager.show('Filter string generated. Copy it from the text area.', 'info');
    }
  }

  importFilter(filterString) {
    try {
      const decoded = atob(filterString.trim());
      const parsed = JSON.parse(decoded);

      if (!parsed.rules || !parsed.mode) {
        throw new Error('Invalid filter format');
      }

      this.filter = parsed;
      this.filter.rules = { ...this.filter.rules, ...(parsed.rules || {}) };
      this.render();
      this.save();

      if (window.NotificationManager) {
        window.NotificationManager.show('Filter imported successfully', 'success');
      }

      return true;
    } catch (err) {
      console.error('[FilterConfigUI] Failed to import filter:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Invalid filter string. Please check the format.', 'error');
      }
      return false;
    }
  }

  _applyImport() {
    const importText = document.getElementById('filter-import-text');
    if (!importText || !importText.value.trim()) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Please paste a filter string first', 'error');
      }
      return;
    }

    const success = this.importFilter(importText.value.trim());
    if (success) {
      const importArea = document.getElementById('import-export-area');
      if (importArea) importArea.classList.add('hidden');
    }
  }

  _toggleImportArea() {
    const importArea = document.getElementById('import-export-area');
    if (importArea) importArea.classList.toggle('hidden');
  }

  _resetFilter() {
    if (!confirm('Reset filter to default (Normal preset)?')) return;

    this.applyPreset('normal');

    if (window.NotificationManager) {
      window.NotificationManager.show('Filter reset to default', 'success');
    }
  }

  _addBaseType() {
    const searchInput = document.getElementById('base-type-search');
    if (!searchInput || !searchInput.value.trim()) return;

    const baseType = searchInput.value.trim();
    if (this.filter.rules.baseTypes.includes(baseType)) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`${baseType} is already in the list`, 'error');
      }
      return;
    }

    this.filter.rules.baseTypes.push(baseType);
    this.filter.mode = 'custom';
    this._updatePresetButtons();
    searchInput.value = '';
    this._renderBaseTypeList();
    this.save();

    if (window.NotificationManager) {
      window.NotificationManager.show(`Added ${baseType} to base type rules`, 'success');
    }
  }

  _addMod() {
    const searchInput = document.getElementById('mod-search');
    if (!searchInput || !searchInput.value.trim()) return;

    const mod = searchInput.value.trim();
    if (this.filter.rules.mods.includes(mod)) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`${mod} is already in the list`, 'error');
      }
      return;
    }

    this.filter.rules.mods.push(mod);
    this.filter.mode = 'custom';
    this._updatePresetButtons();
    searchInput.value = '';
    this._renderModList();
    this.save();

    if (window.NotificationManager) {
      window.NotificationManager.show(`Added ${mod} to mod rules`, 'success');
    }
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

if (window.PanelManager) {
  window.PanelManager.register('loot_filter', FilterConfigUI);
}

window.FilterConfigUI = window.FilterConfigUI || new FilterConfigUI();
