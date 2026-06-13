/**
 * Aethermoor - Settings Panel (Phase 3)
 * 
 * Comprehensive settings management with 6 tabs: Graphics, Audio, Controls,
 * Gameplay, Server, and UI. Includes keybinding search with conflict detection
 * and PDF export integration.
 * 
 * Dependencies: window.GameState, window.GameAPI, window.PanelManager,
 *               window.AudioManager, window.PDFExportKeybindings
 */
class SettingsUI {
  constructor() {
    this.activeTab = 'graphics';
    this.settings = {};
    this.defaults = {};
    this.pendingChanges = {};
    this.keybindings = {};
    this.defaultKeybindings = {};
    this.searchTerm = '';
    this.searchResults = [];
    this.conflicts = [];
    this.keyboardLayout = 'qwerty';
    this.listeningForBinding = null;
    this.container = null;
    this.hasUnsavedChanges = false;

    this._initDefaults();
    this._initDefaultKeybindings();
  }

  /**
   * Initialize all default settings values
   */
  _initDefaults() {
    this.defaults = {
      graphics: {
        resolution: 'auto',
        renderScale: 100,
        fpsCap: 60,
        vsync: false,
        fullscreen: false,
        borderlessWindow: true,
        lightingEffects: true,
        particleQuality: 'high',
        screenShake: true,
        damageNumbers: true,
        damageNumberStyle: 'floating',
        itemLabels: true,
        healthBars: true,
        healthBarStyle: 'classic',
        minimapEnabled: true,
        minimapSize: 220,
        minimapOpacity: 85,
        fpsCounter: false,
        shadowQuality: 'medium',
        antiAliasing: 'fxaa',
        textureQuality: 'high',
        postProcessing: true,
        bloom: true,
        motionBlur: false,
        depthOfField: false,
        weatherEffects: true,
        grassDensity: 'medium',
        waterQuality: 'high'
      },
      audio: {
        masterVolume: 80,
        musicVolume: 60,
        sfxVolume: 70,
        uiVolume: 50,
        ambientVolume: 40,
        chatSound: true,
        lootSound: true,
        combatDialogue: true,
        muteWhenInactive: true,
        audioOutputDevice: 'default',
        dynamicRange: 'normal',
        lowPassFilter: true,
        directionalAudio: true
      },
      controls: {
        mouseSensitivity: 50,
        invertY: false,
        clickToMove: false,
        doubleTapDash: true,
        holdToChannel: true,
        controllerEnabled: false,
        controllerDetect: true,
        controllerLayout: 'default',
        controllerVibration: true,
        deadzone: 15,
        aimAssist: false
      },
      gameplay: {
        autoTarget: false,
        showRange: true,
        showCooldowns: true,
        showManaCosts: true,
        autoPickupCurrency: false,
        autoPickupQuest: true,
        showItemLevel: true,
        showDPS: true,
        compareOnHover: true,
        minionAutoSummon: false,
        minionShowHP: true,
        minionDeathNotification: true,
        minionAutoRecover: true,
        autoQuestWaypoint: true,
        deathMarkers: true,
        gatheringNodes: true,
        vendorMarkers: true,
        chatFontSize: 13,
        chatBackground: 70,
        chatTimestamps: true,
        profanityFilter: true,
        tutorialHints: true,
        hintFrequency: 'normal',
        tooltipsEnabled: true,
        colorblindMode: 'none',
        highContrast: false,
        largeText: false,
        reduceMotion: false,
        screenReader: false
      },
      server: {
        region: 'auto',
        serverAddress: 'auto',
        port: 0,
        protocol: 'wss',
        autoReconnect: true,
        reconnectAttempts: 5,
        reconnectDelay: 3000,
        autoSaveInterval: 30,
        positionSyncRate: 100,
        websocketEnabled: true,
        compressionEnabled: true,
        connectionTimeout: 15000,
        logTraffic: false
      },
      ui: {
        hudScale: 100,
        hudOpacity: 90,
        hudLocked: false,
        hpBarStyle: 'classic',
        hpBarPosition: 'bottom-left',
        hpBarSize: 100,
        hpShowNumbers: true,
        hpShowPercentages: false,
        manaBarStyle: 'classic',
        manaBarPosition: 'bottom-left',
        manaBarSize: 100,
        manaShowNumbers: true,
        skillBarPosition: 'bottom-center',
        skillBarSize: 100,
        skillShowCooldowns: true,
        skillShowMana: true,
        skillFlashReady: true,
        xpBarPosition: 'bottom-center',
        xpShowNumbers: true,
        xpShowRate: false,
        buffBarPosition: 'top-right',
        buffBarSize: 100,
        buffMaxRows: 2,
        buffShowDuration: true,
        panelAnimations: true,
        panelAnimationSpeed: 'normal',
        panelRememberPositions: true,
        panelTransparency: 85,
        notificationPosition: 'top-right',
        notificationDuration: 4000,
        notificationMax: 5,
        notificationStack: true,
        uiTheme: 'dark',
        accentColor: '#c8a84e',
        uiFont: 'Cinzel',
        uiFontSize: 14
      }
    };
    this.settings = JSON.parse(JSON.stringify(this.defaults));
  }

  /**
   * Initialize all default key bindings organized by category
   */
  _initDefaultKeybindings() {
    this.defaultKeybindings = {
      // Movement
      moveUp: { action: 'Move Up', key: 'W', category: 'Movement', description: 'Move character forward' },
      moveDown: { action: 'Move Down', key: 'S', category: 'Movement', description: 'Move character backward' },
      moveLeft: { action: 'Move Left', key: 'A', category: 'Movement', description: 'Move character left' },
      moveRight: { action: 'Move Right', key: 'D', category: 'Movement', description: 'Move character right' },
      dash: { action: 'Dash', key: 'Shift', category: 'Movement', description: 'Quick dodge/dash movement' },
      sprint: { action: 'Sprint', key: 'Ctrl', category: 'Movement', description: 'Hold to sprint' },

      // Camera
      cameraZoomIn: { action: 'Zoom In', key: 'MouseWheelUp', category: 'Camera', description: 'Zoom camera in' },
      cameraZoomOut: { action: 'Zoom Out', key: 'MouseWheelDown', category: 'Camera', description: 'Zoom camera out' },
      cameraReset: { action: 'Reset Camera', key: 'Home', category: 'Camera', description: 'Reset camera to default position' },
      cameraLock: { action: 'Lock Camera', key: 'Space', category: 'Camera', description: 'Lock camera on character' },

      // Combat
      skill1: { action: 'Skill Slot 1', key: '1', category: 'Combat', description: 'Use skill in slot 1' },
      skill2: { action: 'Skill Slot 2', key: '2', category: 'Combat', description: 'Use skill in slot 2' },
      skill3: { action: 'Skill Slot 3', key: '3', category: 'Combat', description: 'Use skill in slot 3' },
      skill4: { action: 'Skill Slot 4', key: '4', category: 'Combat', description: 'Use skill in slot 4' },
      skill5: { action: 'Skill Slot 5', key: '5', category: 'Combat', description: 'Use skill in slot 5' },
      skill6: { action: 'Skill Slot 6', key: '6', category: 'Combat', description: 'Use skill in slot 6' },
      skill7: { action: 'Skill Slot 7', key: '7', category: 'Combat', description: 'Use skill in slot 7' },
      skill8: { action: 'Skill Slot 8', key: '8', category: 'Combat', description: 'Use skill in slot 8' },
      attack: { action: 'Basic Attack', key: 'Mouse0', category: 'Combat', description: 'Perform basic attack' },
      heavyAttack: { action: 'Heavy Attack', key: 'Mouse2', category: 'Combat', description: 'Perform heavy/charged attack' },
      targetEnemy: { action: 'Target Enemy', key: 'Tab', category: 'Combat', description: 'Cycle through nearby enemies' },
      targetSelf: { action: 'Target Self', key: 'F1', category: 'Combat', description: 'Target own character' },
      targetPet: { action: 'Target Pet', key: 'F2', category: 'Combat', description: 'Target your pet/minion' },
      targetParty: { action: 'Target Party', key: 'F3', category: 'Combat', description: 'Cycle through party members' },

      // Interaction
      interact: { action: 'Interact', key: 'E', category: 'Interaction', description: 'Interact with NPCs, objects, doors' },
      pickup: { action: 'Pick Up Item', key: 'Alt', category: 'Interaction', description: 'Pick up items on ground' },
      autoPickup: { action: 'Toggle Auto-Pickup', key: 'Z', category: 'Interaction', description: 'Toggle automatic item pickup' },
      talk: { action: 'Talk to NPC', key: 'F', category: 'Interaction', description: 'Initiate dialogue with NPC' },
      openChest: { action: 'Open Chest', key: 'F', category: 'Interaction', description: 'Open chests and containers' },

      // UI Panels
      inventory: { action: 'Inventory', key: 'I', category: 'UI Panels', description: 'Open inventory panel' },
      characterSheet: { action: 'Character Sheet', key: 'C', category: 'UI Panels', description: 'Open character sheet' },
      skillTree: { action: 'Skill Tree', key: 'T', category: 'UI Panels', description: 'Open passive skill tree' },
      questLog: { action: 'Quest Log', key: 'J', category: 'UI Panels', description: 'Open quest log' },
      worldMap: { action: 'World Map', key: 'M', category: 'UI Panels', description: 'Open world map' },
      codex: { action: 'Codex', key: 'K', category: 'UI Panels', description: 'Open monster/item codex' },
      settings: { action: 'Settings', key: 'Escape', category: 'UI Panels', description: 'Open settings panel' },
      closePanel: { action: 'Close Panel', key: 'Escape', category: 'UI Panels', description: 'Close current panel' },

      // Minions
      minionAttack: { action: 'Minion Attack', key: 'Q', category: 'Minions', description: 'Command minions to attack target' },
      minionFollow: { action: 'Minion Follow', key: 'G', category: 'Minions', description: 'Command minions to follow' },
      minionHold: { action: 'Minion Hold Position', key: 'H', category: 'Minions', description: 'Command minions to hold position' },
      minionDismiss: { action: 'Dismiss Minions', key: 'V', category: 'Minions', description: 'Dismiss all active minions' },
      minionRecall: { action: 'Recall Minions', key: 'B', category: 'Minions', description: 'Recall minions to your position' },

      // Social
      chat: { action: 'Open Chat', key: 'Enter', category: 'Social', description: 'Open chat input' },
      partyChat: { action: 'Party Chat', key: 'F5', category: 'Social', description: 'Switch to party chat channel' },
      guildChat: { action: 'Guild Chat', key: 'F6', category: 'Social', description: 'Switch to guild chat channel' },
      tradeChat: { action: 'Trade Chat', key: 'F7', category: 'Social', description: 'Switch to trade chat channel' },
      guildPanel: { action: 'Guild Panel', key: 'U', category: 'Social', description: 'Open guild management panel' },
      friendsList: { action: 'Friends List', key: 'O', category: 'Social', description: 'Open friends list' },
      tradeWindow: { action: 'Trade Window', key: 'P', category: 'Social', description: 'Open trade with target' },

      // System
      screenshot: { action: 'Screenshot', key: 'F12', category: 'System', description: 'Take a screenshot' },
      toggleHUD: { action: 'Toggle HUD', key: 'F9', category: 'System', description: 'Show/hide all HUD elements' },
      toggleFPS: { action: 'Toggle FPS Counter', key: 'F10', category: 'System', description: 'Show/hide FPS counter' },
      toggleDebug: { action: 'Toggle Debug', key: '`', category: 'System', description: 'Toggle debug overlay' },
      reloadUI: { action: 'Reload UI', key: 'F5', category: 'System', description: 'Reload the user interface' }
    };
    this.keybindings = JSON.parse(JSON.stringify(this.defaultKeybindings));
  }

  /**
   * Main initialization: load settings, build UI, bind events, apply settings
   */
  init() {
    this._loadSettings();
    this._buildContainer();
    this._buildTabs();
    this._buildTabPanels();
    this._bindEvents();
    this._applyLoadedSettings();
    this.render();

    if (window.PanelManager) {
      window.PanelManager.registerHandler('settings', this);
    }

    console.log('[SettingsUI] Initialized with 6 tabs and keybinding system');
  }

  /**
   * Load settings from server API, fall back to localStorage
   */
  _loadSettings() {
    try {
      const local = localStorage.getItem('aethermoor_settings_v3');
      if (local) {
        const parsed = JSON.parse(local);
        this.settings = this._deepMerge(JSON.parse(JSON.stringify(this.defaults)), parsed);
      }

      const localKB = localStorage.getItem('aethermoor_keybindings_v3');
      if (localKB) {
        const parsed = JSON.parse(localKB);
        this.keybindings = this._deepMerge(
          JSON.parse(JSON.stringify(this.defaultKeybindings)),
          parsed
        );
      }
    } catch (e) {
      console.warn('[SettingsUI] Failed to load local settings:', e);
    }

    if (window.GameAPI && window.GameState && window.GameState.playerId) {
      window.GameAPI.getSettings()
        .then(serverSettings => {
          if (serverSettings) {
            this.settings = this._deepMerge(this.settings, serverSettings);
            this.render();
          }
        })
        .catch(() => {
          console.log('[SettingsUI] Using local settings (server unavailable)');
        });
    }
  }

  /**
   * Build the main settings container element
   */
  _buildContainer() {
    let container = document.getElementById('settings-panel');
    if (!container) {
      container = document.createElement('div');
      container.id = 'settings-panel';
      container.className = 'settings-panel';
      container.innerHTML = `
        <div class="settings-header">
          <h2>Settings</h2>
          <div class="settings-header-actions">
            <span class="unsaved-indicator" id="unsaved-indicator" style="display:none;">Unsaved changes</span>
            <button class="btn btn-sm btn-outline" id="btn-import-settings" title="Import settings">Import</button>
            <button class="btn btn-sm btn-outline" id="btn-export-settings" title="Export settings">Export</button>
            <button class="btn btn-sm btn-outline" id="btn-reset-defaults" title="Reset all to defaults">Reset Defaults</button>
            <button class="btn btn-sm btn-primary" id="btn-apply-settings">Apply</button>
            <button class="btn btn-sm btn-close" id="btn-close-settings">&times;</button>
          </div>
        </div>
        <div class="settings-body">
          <div class="settings-tabs" id="settings-tabs"></div>
          <div class="settings-content" id="settings-content"></div>
        </div>
      `;
      document.body.appendChild(container);
    }
    this.container = container;
  }

  /**
   * Build the 6 tab navigation buttons
   */
  _buildTabs() {
    const tabsContainer = document.getElementById('settings-tabs');
    if (!tabsContainer) return;

    const tabs = [
      { id: 'graphics', label: 'Graphics', icon: '&#9881;' },
      { id: 'audio', label: 'Audio', icon: '&#9835;' },
      { id: 'controls', label: 'Controls', icon: '&#9000;' },
      { id: 'gameplay', label: 'Gameplay', icon: '&#9733;' },
      { id: 'server', label: 'Server', icon: '&#9679;' },
      { id: 'ui', label: 'UI', icon: '&#9635;' }
    ];

    tabsContainer.innerHTML = tabs.map(tab =>
      `<button class="settings-tab-btn ${tab.id === this.activeTab ? 'active' : ''}" data-tab="${tab.id}">
        <span class="tab-icon">${tab.icon}</span>
        <span class="tab-label">${tab.label}</span>
      </button>`
    ).join('');
  }

  /**
   * Build all 6 tab panel containers
   */
  _buildTabPanels() {
    const content = document.getElementById('settings-content');
    if (!content) return;

    content.innerHTML = `
      <div class="settings-tab-panel" id="panel-graphics"></div>
      <div class="settings-tab-panel" id="panel-audio" style="display:none;"></div>
      <div class="settings-tab-panel" id="panel-controls" style="display:none;"></div>
      <div class="settings-tab-panel" id="panel-gameplay" style="display:none;"></div>
      <div class="settings-tab-panel" id="panel-server" style="display:none;"></div>
      <div class="settings-tab-panel" id="panel-ui" style="display:none;"></div>
    `;
  }

  /**
   * Bind all event listeners for tabs, buttons, and global keyboard
   */
  _bindEvents() {
    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.switchTab(btn.dataset.tab);
      });
    });

    const applyBtn = document.getElementById('btn-apply-settings');
    if (applyBtn) applyBtn.addEventListener('click', () => this.applySettings());

    const resetBtn = document.getElementById('btn-reset-defaults');
    if (resetBtn) resetBtn.addEventListener('click', () => this.resetToDefaults());

    const closeBtn = document.getElementById('btn-close-settings');
    if (closeBtn) closeBtn.addEventListener('click', () => this._closePanel());

    const importBtn = document.getElementById('btn-import-settings');
    if (importBtn) importBtn.addEventListener('click', () => this._importSettingsFromFile());

    const exportBtn = document.getElementById('btn-export-settings');
    if (exportBtn) exportBtn.addEventListener('click', () => this.exportSettings());

    document.addEventListener('keydown', (e) => {
      if (this.listeningForBinding) {
        e.preventDefault();
        this._onBindingKeyPress(e);
        return;
      }
      if (e.key === 'Escape' && this.container && this.container.style.display !== 'none') {
        this._closePanel();
      }
    });
  }

  /**
   * Switch the active tab and update UI
   */
  switchTab(tabId) {
    this.activeTab = tabId;

    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    document.querySelectorAll('.settings-tab-panel').forEach(panel => {
      panel.style.display = 'none';
    });

    const targetPanel = document.getElementById(`panel-${tabId}`);
    if (targetPanel) targetPanel.style.display = 'block';

    this.render();
  }

  /**
   * Update all form controls to match current settings, render active tab
   */
  render() {
    this._updateUnsavedIndicator();

    switch (this.activeTab) {
      case 'graphics': this.renderGraphicsTab(); break;
      case 'audio': this.renderAudioTab(); break;
      case 'controls': this.renderControlsTab(); break;
      case 'gameplay': this.renderGameplayTab(); break;
      case 'server': this.renderServerTab(); break;
      case 'ui': this.renderUITab(); break;
    }
  }

  // ============================================================================
  // GRAPHICS TAB
  // ============================================================================

  /**
   * Render the Graphics tab with all display, effects, and quality settings
   */
  renderGraphicsTab() {
    const panel = document.getElementById('panel-graphics');
    if (!panel) return;
    const s = this.settings.graphics;

    panel.innerHTML = `
      <div class="settings-section">
        <h3>Display</h3>
        <div class="setting-row">
          <label for="graphics-resolution">Resolution</label>
          <select id="graphics-resolution" data-cat="graphics" data-key="resolution">
            <option value="auto" ${s.resolution === 'auto' ? 'selected' : ''}>Auto (Native)</option>
            <option value="1920x1080" ${s.resolution === '1920x1080' ? 'selected' : ''}>1920 x 1080</option>
            <option value="1920x1200" ${s.resolution === '1920x1200' ? 'selected' : ''}>1920 x 1200</option>
            <option value="2560x1440" ${s.resolution === '2560x1440' ? 'selected' : ''}>2560 x 1440</option>
            <option value="3840x2160" ${s.resolution === '3840x2160' ? 'selected' : ''}>3840 x 2160 (4K)</option>
            <option value="1280x720" ${s.resolution === '1280x720' ? 'selected' : ''}>1280 x 720</option>
            <option value="1600x900" ${s.resolution === '1600x900' ? 'selected' : ''}>1600 x 900</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="graphics-renderScale">Render Scale: <span id="val-renderScale">${s.renderScale}%</span></label>
          <input type="range" id="graphics-renderScale" min="50" max="150" step="5" value="${s.renderScale}"
                 data-cat="graphics" data-key="renderScale" data-display="val-renderScale" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="graphics-fpsCap">FPS Cap</label>
          <select id="graphics-fpsCap" data-cat="graphics" data-key="fpsCap">
            <option value="30" ${s.fpsCap === 30 ? 'selected' : ''}>30 FPS</option>
            <option value="60" ${s.fpsCap === 60 ? 'selected' : ''}>60 FPS</option>
            <option value="75" ${s.fpsCap === 75 ? 'selected' : ''}>75 FPS</option>
            <option value="90" ${s.fpsCap === 90 ? 'selected' : ''}>90 FPS</option>
            <option value="120" ${s.fpsCap === 120 ? 'selected' : ''}>120 FPS</option>
            <option value="144" ${s.fpsCap === 144 ? 'selected' : ''}>144 FPS</option>
            <option value="0" ${s.fpsCap === 0 ? 'selected' : ''}>Uncapped</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="graphics-vsync">V-Sync</label>
          <input type="checkbox" id="graphics-vsync" data-cat="graphics" data-key="vsync" ${s.vsync ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-fullscreen">Fullscreen</label>
          <input type="checkbox" id="graphics-fullscreen" data-cat="graphics" data-key="fullscreen" ${s.fullscreen ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-borderlessWindow">Borderless Window</label>
          <input type="checkbox" id="graphics-borderlessWindow" data-cat="graphics" data-key="borderlessWindow" ${s.borderlessWindow ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Quality</h3>
        <div class="setting-row">
          <label for="graphics-shadowQuality">Shadow Quality</label>
          <select id="graphics-shadowQuality" data-cat="graphics" data-key="shadowQuality">
            <option value="off" ${s.shadowQuality === 'off' ? 'selected' : ''}>Off</option>
            <option value="low" ${s.shadowQuality === 'low' ? 'selected' : ''}>Low</option>
            <option value="medium" ${s.shadowQuality === 'medium' ? 'selected' : ''}>Medium</option>
            <option value="high" ${s.shadowQuality === 'high' ? 'selected' : ''}>High</option>
            <option value="ultra" ${s.shadowQuality === 'ultra' ? 'selected' : ''}>Ultra</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="graphics-particleQuality">Particle Quality</label>
          <select id="graphics-particleQuality" data-cat="graphics" data-key="particleQuality">
            <option value="low" ${s.particleQuality === 'low' ? 'selected' : ''}>Low</option>
            <option value="medium" ${s.particleQuality === 'medium' ? 'selected' : ''}>Medium</option>
            <option value="high" ${s.particleQuality === 'high' ? 'selected' : ''}>High</option>
            <option value="ultra" ${s.particleQuality === 'ultra' ? 'selected' : ''}>Ultra</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="graphics-antiAliasing">Anti-Aliasing</label>
          <select id="graphics-antiAliasing" data-cat="graphics" data-key="antiAliasing">
            <option value="none" ${s.antiAliasing === 'none' ? 'selected' : ''}>Off</option>
            <option value="fxaa" ${s.antiAliasing === 'fxaa' ? 'selected' : ''}>FXAA</option>
            <option value="msaa2" ${s.antiAliasing === 'msaa2' ? 'selected' : ''}>MSAA 2x</option>
            <option value="msaa4" ${s.antiAliasing === 'msaa4' ? 'selected' : ''}>MSAA 4x</option>
            <option value="msaa8" ${s.antiAliasing === 'msaa8' ? 'selected' : ''}>MSAA 8x</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="graphics-textureQuality">Texture Quality</label>
          <select id="graphics-textureQuality" data-cat="graphics" data-key="textureQuality">
            <option value="low" ${s.textureQuality === 'low' ? 'selected' : ''}>Low</option>
            <option value="medium" ${s.textureQuality === 'medium' ? 'selected' : ''}>Medium</option>
            <option value="high" ${s.textureQuality === 'high' ? 'selected' : ''}>High</option>
            <option value="ultra" ${s.textureQuality === 'ultra' ? 'selected' : ''}>Ultra</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="graphics-grassDensity">Grass Density</label>
          <select id="graphics-grassDensity" data-cat="graphics" data-key="grassDensity">
            <option value="off" ${s.grassDensity === 'off' ? 'selected' : ''}>Off</option>
            <option value="low" ${s.grassDensity === 'low' ? 'selected' : ''}>Low</option>
            <option value="medium" ${s.grassDensity === 'medium' ? 'selected' : ''}>Medium</option>
            <option value="high" ${s.grassDensity === 'high' ? 'selected' : ''}>High</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="graphics-waterQuality">Water Quality</label>
          <select id="graphics-waterQuality" data-cat="graphics" data-key="waterQuality">
            <option value="low" ${s.waterQuality === 'low' ? 'selected' : ''}>Low</option>
            <option value="medium" ${s.waterQuality === 'medium' ? 'selected' : ''}>Medium</option>
            <option value="high" ${s.waterQuality === 'high' ? 'selected' : ''}>High</option>
          </select>
        </div>
      </div>

      <div class="settings-section">
        <h3>Effects</h3>
        <div class="setting-row">
          <label for="graphics-lightingEffects">Lighting Effects</label>
          <input type="checkbox" id="graphics-lightingEffects" data-cat="graphics" data-key="lightingEffects" ${s.lightingEffects ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-postProcessing">Post Processing</label>
          <input type="checkbox" id="graphics-postProcessing" data-cat="graphics" data-key="postProcessing" ${s.postProcessing ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-bloom">Bloom</label>
          <input type="checkbox" id="graphics-bloom" data-cat="graphics" data-key="bloom" ${s.bloom ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-motionBlur">Motion Blur</label>
          <input type="checkbox" id="graphics-motionBlur" data-cat="graphics" data-key="motionBlur" ${s.motionBlur ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-depthOfField">Depth of Field</label>
          <input type="checkbox" id="graphics-depthOfField" data-cat="graphics" data-key="depthOfField" ${s.depthOfField ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-screenShake">Screen Shake</label>
          <input type="checkbox" id="graphics-screenShake" data-cat="graphics" data-key="screenShake" ${s.screenShake ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-weatherEffects">Weather Effects</label>
          <input type="checkbox" id="graphics-weatherEffects" data-cat="graphics" data-key="weatherEffects" ${s.weatherEffects ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>HUD Graphics</h3>
        <div class="setting-row">
          <label for="graphics-damageNumbers">Damage Numbers</label>
          <input type="checkbox" id="graphics-damageNumbers" data-cat="graphics" data-key="damageNumbers" ${s.damageNumbers ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-damageNumberStyle">Damage Number Style</label>
          <select id="graphics-damageNumberStyle" data-cat="graphics" data-key="damageNumberStyle">
            <option value="floating" ${s.damageNumberStyle === 'floating' ? 'selected' : ''}>Floating</option>
            <option value="static" ${s.damageNumberStyle === 'static' ? 'selected' : ''}>Static</option>
            <option value="popup" ${s.damageNumberStyle === 'popup' ? 'selected' : ''}>Popup</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="graphics-itemLabels">Item Labels</label>
          <input type="checkbox" id="graphics-itemLabels" data-cat="graphics" data-key="itemLabels" ${s.itemLabels ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-healthBars">Health Bars</label>
          <input type="checkbox" id="graphics-healthBars" data-cat="graphics" data-key="healthBars" ${s.healthBars ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-healthBarStyle">Health Bar Style</label>
          <select id="graphics-healthBarStyle" data-cat="graphics" data-key="healthBarStyle">
            <option value="classic" ${s.healthBarStyle === 'classic' ? 'selected' : ''}>Classic</option>
            <option value="modern" ${s.healthBarStyle === 'modern' ? 'selected' : ''}>Modern</option>
            <option value="minimal" ${s.healthBarStyle === 'minimal' ? 'selected' : ''}>Minimal</option>
          </select>
        </div>
      </div>

      <div class="settings-section">
        <h3>Minimap</h3>
        <div class="setting-row">
          <label for="graphics-minimapEnabled">Enable Minimap</label>
          <input type="checkbox" id="graphics-minimapEnabled" data-cat="graphics" data-key="minimapEnabled" ${s.minimapEnabled ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="graphics-minimapSize">Minimap Size: <span id="val-minimapSize">${s.minimapSize}px</span></label>
          <input type="range" id="graphics-minimapSize" min="150" max="350" step="10" value="${s.minimapSize}"
                 data-cat="graphics" data-key="minimapSize" data-display="val-minimapSize" data-suffix="px">
        </div>
        <div class="setting-row">
          <label for="graphics-minimapOpacity">Minimap Opacity: <span id="val-minimapOpacity">${s.minimapOpacity}%</span></label>
          <input type="range" id="graphics-minimapOpacity" min="30" max="100" step="5" value="${s.minimapOpacity}"
                 data-cat="graphics" data-key="minimapOpacity" data-display="val-minimapOpacity" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="graphics-fpsCounter">Show FPS Counter</label>
          <input type="checkbox" id="graphics-fpsCounter" data-cat="graphics" data-key="fpsCounter" ${s.fpsCounter ? 'checked' : ''}>
        </div>
      </div>
    `;

    this._bindSettingsControls(panel);
  }

  // ============================================================================
  // AUDIO TAB
  // ============================================================================

  /**
   * Render the Audio tab with volume sliders and sound toggles
   */
  renderAudioTab() {
    const panel = document.getElementById('panel-audio');
    if (!panel) return;
    const s = this.settings.audio;

    panel.innerHTML = `
      <div class="settings-section">
        <h3>Volume</h3>
        <div class="setting-row">
          <label for="audio-masterVolume">Master Volume: <span id="val-masterVolume">${s.masterVolume}%</span></label>
          <input type="range" id="audio-masterVolume" min="0" max="100" step="1" value="${s.masterVolume}"
                 data-cat="audio" data-key="masterVolume" data-display="val-masterVolume" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="audio-musicVolume">Music Volume: <span id="val-musicVolume">${s.musicVolume}%</span></label>
          <input type="range" id="audio-musicVolume" min="0" max="100" step="1" value="${s.musicVolume}"
                 data-cat="audio" data-key="musicVolume" data-display="val-musicVolume" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="audio-sfxVolume">SFX Volume: <span id="val-sfxVolume">${s.sfxVolume}%</span></label>
          <input type="range" id="audio-sfxVolume" min="0" max="100" step="1" value="${s.sfxVolume}"
                 data-cat="audio" data-key="sfxVolume" data-display="val-sfxVolume" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="audio-uiVolume">UI Sounds Volume: <span id="val-uiVolume">${s.uiVolume}%</span></label>
          <input type="range" id="audio-uiVolume" min="0" max="100" step="1" value="${s.uiVolume}"
                 data-cat="audio" data-key="uiVolume" data-display="val-uiVolume" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="audio-ambientVolume">Ambient Volume: <span id="val-ambientVolume">${s.ambientVolume}%</span></label>
          <input type="range" id="audio-ambientVolume" min="0" max="100" step="1" value="${s.ambientVolume}"
                 data-cat="audio" data-key="ambientVolume" data-display="val-ambientVolume" data-suffix="%">
        </div>
      </div>

      <div class="settings-section">
        <h3>Sound Toggles</h3>
        <div class="setting-row">
          <label for="audio-chatSound">Chat Message Sound</label>
          <input type="checkbox" id="audio-chatSound" data-cat="audio" data-key="chatSound" ${s.chatSound ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="audio-lootSound">Loot Pickup Sound</label>
          <input type="checkbox" id="audio-lootSound" data-cat="audio" data-key="lootSound" ${s.lootSound ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="audio-combatDialogue">Combat Dialogue</label>
          <input type="checkbox" id="audio-combatDialogue" data-cat="audio" data-key="combatDialogue" ${s.combatDialogue ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="audio-muteWhenInactive">Mute When Window Inactive</label>
          <input type="checkbox" id="audio-muteWhenInactive" data-cat="audio" data-key="muteWhenInactive" ${s.muteWhenInactive ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Advanced Audio</h3>
        <div class="setting-row">
          <label for="audio-audioOutputDevice">Output Device</label>
          <select id="audio-audioOutputDevice" data-cat="audio" data-key="audioOutputDevice">
            <option value="default" ${s.audioOutputDevice === 'default' ? 'selected' : ''}>Default</option>
            <option value="headphones" ${s.audioOutputDevice === 'headphones' ? 'selected' : ''}>Headphones</option>
            <option value="speakers" ${s.audioOutputDevice === 'speakers' ? 'selected' : ''}>Speakers</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="audio-dynamicRange">Dynamic Range</label>
          <select id="audio-dynamicRange" data-cat="audio" data-key="dynamicRange">
            <option value="compressed" ${s.dynamicRange === 'compressed' ? 'selected' : ''}>Compressed</option>
            <option value="normal" ${s.dynamicRange === 'normal' ? 'selected' : ''}>Normal</option>
            <option value="wide" ${s.dynamicRange === 'wide' ? 'selected' : ''}>Wide</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="audio-lowPassFilter">Low Pass Filter (underwater)</label>
          <input type="checkbox" id="audio-lowPassFilter" data-cat="audio" data-key="lowPassFilter" ${s.lowPassFilter ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="audio-directionalAudio">Directional Audio (HRTF)</label>
          <input type="checkbox" id="audio-directionalAudio" data-cat="audio" data-key="directionalAudio" ${s.directionalAudio ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <button class="btn btn-sm btn-outline" id="audio-test-sfx">Test SFX</button>
        <button class="btn btn-sm btn-outline" id="audio-test-music">Test Music</button>
      </div>
    `;

    this._bindSettingsControls(panel);

    const testSfx = document.getElementById('audio-test-sfx');
    if (testSfx) testSfx.addEventListener('click', () => {
      if (window.AudioManager) window.AudioManager.playSFX('test_click');
    });

    const testMusic = document.getElementById('audio-test-music');
    if (testMusic) testMusic.addEventListener('click', () => {
      if (window.AudioManager) window.AudioManager.playMusic('test_track');
    });
  }

  // ============================================================================
  // CONTROLS TAB
  // ============================================================================

  /**
   * Render the Controls tab with keybinding table, search, and mouse/controller settings
   */
  renderControlsTab() {
    const panel = document.getElementById('panel-controls');
    if (!panel) return;
    const s = this.settings.controls;

    panel.innerHTML = `
      <div class="settings-section">
        <h3>Key Bindings</h3>
        <div class="keybinding-search-bar">
          <input type="text" id="keybinding-search" placeholder="Search actions, keys, or categories..."
                 value="${this.searchTerm}" class="input">
          <button class="btn btn-sm btn-outline" id="keybinding-clear-search">&times; Clear</button>
          <span class="keybinding-search-count" id="keybinding-search-count"></span>
        </div>
        <div class="keybinding-conflicts" id="keybinding-conflicts"></div>
        <div class="keybinding-table-wrapper">
          <table class="keybinding-table" id="keybinding-table">
            <thead>
              <tr>
                <th class="kb-col-action">Action</th>
                <th class="kb-col-category">Category</th>
                <th class="kb-col-key">Key</th>
                <th class="kb-col-actions">Actions</th>
              </tr>
            </thead>
            <tbody id="keybinding-tbody"></tbody>
          </table>
        </div>
        <div class="keybinding-actions-bar">
          <div class="keybinding-layout-selector">
            <label>Keyboard Layout:</label>
            <select id="keyboard-layout" data-layout="true">
              <option value="qwerty" ${this.keyboardLayout === 'qwerty' ? 'selected' : ''}>QWERTY</option>
              <option value="azerty" ${this.keyboardLayout === 'azerty' ? 'selected' : ''}>AZERTY</option>
              <option value="qwertz" ${this.keyboardLayout === 'qwertz' ? 'selected' : ''}>QWERTZ</option>
              <option value="dvorak" ${this.keyboardLayout === 'dvorak' ? 'selected' : ''}>DVORAK</option>
            </select>
          </div>
          <div class="keybinding-buttons">
            <button class="btn btn-sm btn-outline" id="kb-reset-defaults">Reset to Default</button>
            <button class="btn btn-sm btn-outline" id="kb-import-layout">Import Layout</button>
            <button class="btn btn-sm btn-outline" id="kb-export-layout">Export Layout</button>
            <button class="btn btn-sm btn-outline" id="kb-export-pdf">Print PDF</button>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <h3>Mouse</h3>
        <div class="setting-row">
          <label for="controls-mouseSensitivity">Sensitivity: <span id="val-mouseSensitivity">${s.mouseSensitivity}</span></label>
          <input type="range" id="controls-mouseSensitivity" min="1" max="100" step="1" value="${s.mouseSensitivity}"
                 data-cat="controls" data-key="mouseSensitivity" data-display="val-mouseSensitivity">
        </div>
        <div class="setting-row">
          <label for="controls-invertY">Invert Y Axis</label>
          <input type="checkbox" id="controls-invertY" data-cat="controls" data-key="invertY" ${s.invertY ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="controls-clickToMove">Click to Move</label>
          <input type="checkbox" id="controls-clickToMove" data-cat="controls" data-key="clickToMove" ${s.clickToMove ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="controls-doubleTapDash">Double-Tap to Dash</label>
          <input type="checkbox" id="controls-doubleTapDash" data-cat="controls" data-key="doubleTapDash" ${s.doubleTapDash ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="controls-holdToChannel">Hold to Channel Skills</label>
          <input type="checkbox" id="controls-holdToChannel" data-cat="controls" data-key="holdToChannel" ${s.holdToChannel ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Controller</h3>
        <div class="setting-row">
          <label for="controls-controllerEnabled">Enable Controller</label>
          <input type="checkbox" id="controls-controllerEnabled" data-cat="controls" data-key="controllerEnabled" ${s.controllerEnabled ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="controls-controllerDetect">Auto-Detect Controller</label>
          <input type="checkbox" id="controls-controllerDetect" data-cat="controls" data-key="controllerDetect" ${s.controllerDetect ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="controls-controllerLayout">Controller Layout</label>
          <select id="controls-controllerLayout" data-cat="controls" data-key="controllerLayout">
            <option value="default" ${s.controllerLayout === 'default' ? 'selected' : ''}>Default</option>
            <option value="southpaw" ${s.controllerLayout === 'southpaw' ? 'selected' : ''}>Southpaw</option>
            <option value="custom" ${s.controllerLayout === 'custom' ? 'selected' : ''}>Custom</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="controls-controllerVibration">Controller Vibration</label>
          <input type="checkbox" id="controls-controllerVibration" data-cat="controls" data-key="controllerVibration" ${s.controllerVibration ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="controls-deadzone">Deadzone: <span id="val-deadzone">${s.deadzone}%</span></label>
          <input type="range" id="controls-deadzone" min="0" max="50" step="1" value="${s.deadzone}"
                 data-cat="controls" data-key="deadzone" data-display="val-deadzone" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="controls-aimAssist">Aim Assist</label>
          <input type="checkbox" id="controls-aimAssist" data-cat="controls" data-key="aimAssist" ${s.aimAssist ? 'checked' : ''}>
        </div>
      </div>
    `;

    this._bindSettingsControls(panel);
    this.renderKeybindingTable();
    this._bindKeybindingEvents();
  }

  /**
   * Render the keybinding table with search filtering and conflict highlighting
   */
  renderKeybindingTable() {
    const tbody = document.getElementById('keybinding-tbody');
    const searchCount = document.getElementById('keybinding-search-count');
    const conflictsEl = document.getElementById('keybinding-conflicts');
    if (!tbody) return;

    this.detectConflicts();

    const allEntries = Object.entries(this.keybindings);
    let filtered = allEntries;

    if (this.searchTerm) {
      filtered = allEntries.filter(([id, binding]) => {
        return binding.action.toLowerCase().includes(this.searchTerm) ||
               binding.key.toLowerCase().includes(this.searchTerm) ||
               binding.category.toLowerCase().includes(this.searchTerm) ||
               id.toLowerCase().includes(this.searchTerm);
      });
    }

    if (searchCount) {
      searchCount.textContent = this.searchTerm
        ? `${filtered.length} of ${allEntries.length} bindings shown`
        : `${allEntries.length} bindings`;
    }

    if (conflictsEl) {
      if (this.conflicts.length > 0) {
        conflictsEl.innerHTML = this.conflicts.map(conflict => {
          const key = conflict[0].binding.key;
          const actions = conflict.map(c => c.binding.action).join(', ');
          return `<div class="conflict-warning">&#9888; Key "${key}" is bound to multiple actions: ${actions}</div>`;
        }).join('');
      } else {
        conflictsEl.innerHTML = '';
      }
    }

    const categories = ['Movement', 'Camera', 'Combat', 'Interaction', 'UI Panels', 'Minions', 'Social', 'System'];

    let html = '';
    let lastCategory = '';

    filtered.forEach(([id, binding]) => {
      if (binding.category !== lastCategory) {
        lastCategory = binding.category;
        const catIndex = categories.indexOf(binding.category);
        html += `<tr class="kb-category-header" data-category="${binding.category}">
          <td colspan="4">${binding.category}</td>
        </tr>`;
      }

      const isConflicted = this.conflicts.some(c => c.some(item => item.key === id));
      const isListening = this.listeningForBinding === id;
      let displayName = binding.action;

      if (this.searchTerm) {
        const regex = new RegExp(`(${this._escapeRegex(this.searchTerm)})`, 'gi');
        displayName = displayName.replace(regex, '<mark>$1</mark>');
      }

      html += `<tr class="kb-row ${isConflicted ? 'kb-conflict' : ''} ${isListening ? 'kb-listening' : ''}" data-id="${id}">
        <td class="kb-col-action">${displayName}</td>
        <td class="kb-col-category">${binding.category}</td>
        <td class="kb-col-key">
          <span class="kb-key-badge ${isListening ? 'listening' : ''}" data-action="${id}">
            ${isListening ? 'Press key...' : this._formatKey(binding.key)}
          </span>
        </td>
        <td class="kb-col-actions">
          <button class="btn btn-xs btn-outline kb-rebind-btn" data-action="${id}" title="Rebind">
            ${isListening ? 'Listening...' : 'Rebind'}
          </button>
          <button class="btn btn-xs btn-outline kb-clear-btn" data-action="${id}" title="Clear binding">&times;</button>
        </td>
      </tr>`;
    });

    tbody.innerHTML = html;
  }

  /**
   * Search keybindings by action name, key, or category
   */
  searchKeybindings(term) {
    this.searchTerm = term.toLowerCase().trim();
    this.detectConflicts();
    this.renderKeybindingTable();
  }

  /**
   * Detect key conflicts where the same key is bound to multiple actions
   */
  detectConflicts() {
    const keyMap = {};

    Object.entries(this.keybindings).forEach(([id, binding]) => {
      if (!binding.key || binding.key === '') return;
      const k = binding.key.toLowerCase();
      if (!keyMap[k]) keyMap[k] = [];
      keyMap[k].push({ key: id, binding });
    });

    this.conflicts = Object.values(keyMap).filter(arr => arr.length > 1);
  }

  /**
   * Start listening for a key press to rebind an action
   */
  startRebinding(actionId) {
    this.listeningForBinding = actionId;
    this.renderKeybindingTable();
  }

  /**
   * Handle key press during rebinding mode
   */
  _onBindingKeyPress(e) {
    if (!this.listeningForBinding) return;

    e.preventDefault();
    const actionId = this.listeningForBinding;
    let keyName = e.key;

    if (keyName === ' ') keyName = 'Space';
    if (keyName === 'Escape') {
      this.listeningForBinding = null;
      this.renderKeybindingTable();
      return;
    }

    const binding = this.keybindings[actionId];
    if (!binding) {
      this.listeningForBinding = null;
      return;
    }

    binding.key = keyName;
    this.listeningForBinding = null;

    this._markPending('keybindings', actionId, binding);
    this.detectConflicts();
    this.renderKeybindingTable();
  }

  /**
   * Change a key binding for a specific action
   */
  changeBinding(action, newKey) {
    const binding = this.keybindings[action];
    if (!binding) {
      console.warn(`[SettingsUI] Unknown binding action: ${action}`);
      return;
    }

    binding.key = newKey;
    this._markPending('keybindings', action, binding);
    this.detectConflicts();
    this.renderKeybindingTable();
  }

  /**
   * Clear a key binding for a specific action
   */
  clearBinding(action) {
    const binding = this.keybindings[action];
    if (!binding) return;

    binding.key = '';
    this._markPending('keybindings', action, binding);
    this.detectConflicts();
    this.renderKeybindingTable();
  }

  /**
   * Reset all keybindings to their default values
   */
  resetKeybindings() {
    this.keybindings = JSON.parse(JSON.stringify(this.defaultKeybindings));
    this._markPending('keybindings', '__all__', this.keybindings);
    this.detectConflicts();
    this.renderKeybindingTable();
  }

  /**
   * Export keybindings as a PDF document
   */
  exportKeybindingsPDF() {
    if (window.PDFExportKeybindings) {
      window.PDFExportKeybindings.generate(this.keybindings);
    } else if (window.PDFExport) {
      window.PDFExport.exportKeybindings(this.keybindings);
    } else {
      console.warn('[SettingsUI] PDF export module not available');
      this.exportSettings();
    }
  }

  /**
   * Bind events for keybinding search, rebind, clear, and export buttons
   */
  _bindKeybindingEvents() {
    const searchInput = document.getElementById('keybinding-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchKeybindings(e.target.value);
      });
    }

    const clearSearch = document.getElementById('keybinding-clear-search');
    if (clearSearch) {
      clearSearch.addEventListener('click', () => {
        this.searchTerm = '';
        const input = document.getElementById('keybinding-search');
        if (input) input.value = '';
        this.renderKeybindingTable();
      });
    }

    document.querySelectorAll('.kb-rebind-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.startRebinding(btn.dataset.action);
      });
    });

    document.querySelectorAll('.kb-clear-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.clearBinding(btn.dataset.action);
      });
    });

    const resetBtn = document.getElementById('kb-reset-defaults');
    if (resetBtn) resetBtn.addEventListener('click', () => this.resetKeybindings());

    const importBtn = document.getElementById('kb-import-layout');
    if (importBtn) importBtn.addEventListener('click', () => this._importKeybindingsFromFile());

    const exportBtn = document.getElementById('kb-export-layout');
    if (exportBtn) exportBtn.addEventListener('click', () => this._exportKeybindingsToFile());

    const pdfBtn = document.getElementById('kb-export-pdf');
    if (pdfBtn) pdfBtn.addEventListener('click', () => this.exportKeybindingsPDF());

    const layoutSelect = document.getElementById('keyboard-layout');
    if (layoutSelect) {
      layoutSelect.addEventListener('change', (e) => {
        this.keyboardLayout = e.target.value;
        console.log(`[SettingsUI] Keyboard layout changed to: ${this.keyboardLayout}`);
      });
    }
  }

  // ============================================================================
  // GAMEPLAY TAB
  // ============================================================================

  /**
   * Render the Gameplay tab with combat, loot, minions, map, chat, tutorial, and accessibility settings
   */
  renderGameplayTab() {
    const panel = document.getElementById('panel-gameplay');
    if (!panel) return;
    const s = this.settings.gameplay;

    panel.innerHTML = `
      <div class="settings-section">
        <h3>Combat</h3>
        <div class="setting-row">
          <label for="gameplay-autoTarget">Auto-Target Nearest Enemy</label>
          <input type="checkbox" id="gameplay-autoTarget" data-cat="gameplay" data-key="autoTarget" ${s.autoTarget ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-showRange">Show Attack/Spell Range</label>
          <input type="checkbox" id="gameplay-showRange" data-cat="gameplay" data-key="showRange" ${s.showRange ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-showCooldowns">Show Skill Cooldowns</label>
          <input type="checkbox" id="gameplay-showCooldowns" data-cat="gameplay" data-key="showCooldowns" ${s.showCooldowns ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-showManaCosts">Show Mana Costs</label>
          <input type="checkbox" id="gameplay-showManaCosts" data-cat="gameplay" data-key="showManaCosts" ${s.showManaCosts ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Loot</h3>
        <div class="setting-row">
          <label for="gameplay-autoPickupCurrency">Auto-Pickup Currency</label>
          <input type="checkbox" id="gameplay-autoPickupCurrency" data-cat="gameplay" data-key="autoPickupCurrency" ${s.autoPickupCurrency ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-autoPickupQuest">Auto-Pickup Quest Items</label>
          <input type="checkbox" id="gameplay-autoPickupQuest" data-cat="gameplay" data-key="autoPickupQuest" ${s.autoPickupQuest ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-showItemLevel">Show Item Level</label>
          <input type="checkbox" id="gameplay-showItemLevel" data-cat="gameplay" data-key="showItemLevel" ${s.showItemLevel ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-showDPS">Show DPS on Items</label>
          <input type="checkbox" id="gameplay-showDPS" data-cat="gameplay" data-key="showDPS" ${s.showDPS ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-compareOnHover">Compare Items on Hover</label>
          <input type="checkbox" id="gameplay-compareOnHover" data-cat="gameplay" data-key="compareOnHover" ${s.compareOnHover ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Minions</h3>
        <div class="setting-row">
          <label for="gameplay-minionAutoSummon">Auto-Summon Minions</label>
          <input type="checkbox" id="gameplay-minionAutoSummon" data-cat="gameplay" data-key="minionAutoSummon" ${s.minionAutoSummon ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-minionShowHP">Show Minion HP Bars</label>
          <input type="checkbox" id="gameplay-minionShowHP" data-cat="gameplay" data-key="minionShowHP" ${s.minionShowHP ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-minionDeathNotification">Minion Death Notification</label>
          <input type="checkbox" id="gameplay-minionDeathNotification" data-cat="gameplay" data-key="minionDeathNotification" ${s.minionDeathNotification ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-minionAutoRecover">Auto-Recover Minions</label>
          <input type="checkbox" id="gameplay-minionAutoRecover" data-cat="gameplay" data-key="minionAutoRecover" ${s.minionAutoRecover ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Map</h3>
        <div class="setting-row">
          <label for="gameplay-autoQuestWaypoint">Auto Quest Waypoint</label>
          <input type="checkbox" id="gameplay-autoQuestWaypoint" data-cat="gameplay" data-key="autoQuestWaypoint" ${s.autoQuestWaypoint ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-deathMarkers">Show Death Markers</label>
          <input type="checkbox" id="gameplay-deathMarkers" data-cat="gameplay" data-key="deathMarkers" ${s.deathMarkers ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-gatheringNodes">Show Gathering Nodes on Map</label>
          <input type="checkbox" id="gameplay-gatheringNodes" data-cat="gameplay" data-key="gatheringNodes" ${s.gatheringNodes ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-vendorMarkers">Show Vendor Markers on Map</label>
          <input type="checkbox" id="gameplay-vendorMarkers" data-cat="gameplay" data-key="vendorMarkers" ${s.vendorMarkers ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Chat</h3>
        <div class="setting-row">
          <label for="gameplay-chatFontSize">Chat Font Size: <span id="val-chatFontSize">${s.chatFontSize}px</span></label>
          <input type="range" id="gameplay-chatFontSize" min="10" max="20" step="1" value="${s.chatFontSize}"
                 data-cat="gameplay" data-key="chatFontSize" data-display="val-chatFontSize" data-suffix="px">
        </div>
        <div class="setting-row">
          <label for="gameplay-chatBackground">Chat Background Opacity: <span id="val-chatBackground">${s.chatBackground}%</span></label>
          <input type="range" id="gameplay-chatBackground" min="0" max="100" step="5" value="${s.chatBackground}"
                 data-cat="gameplay" data-key="chatBackground" data-display="val-chatBackground" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="gameplay-chatTimestamps">Show Timestamps</label>
          <input type="checkbox" id="gameplay-chatTimestamps" data-cat="gameplay" data-key="chatTimestamps" ${s.chatTimestamps ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-profanityFilter">Profanity Filter</label>
          <input type="checkbox" id="gameplay-profanityFilter" data-cat="gameplay" data-key="profanityFilter" ${s.profanityFilter ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Tutorial</h3>
        <div class="setting-row">
          <label for="gameplay-tutorialHints">Show Tutorial Hints</label>
          <input type="checkbox" id="gameplay-tutorialHints" data-cat="gameplay" data-key="tutorialHints" ${s.tutorialHints ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-hintFrequency">Hint Frequency</label>
          <select id="gameplay-hintFrequency" data-cat="gameplay" data-key="hintFrequency">
            <option value="frequent" ${s.hintFrequency === 'frequent' ? 'selected' : ''}>Frequent</option>
            <option value="normal" ${s.hintFrequency === 'normal' ? 'selected' : ''}>Normal</option>
            <option value="minimal" ${s.hintFrequency === 'minimal' ? 'selected' : ''}>Minimal</option>
            <option value="off" ${s.hintFrequency === 'off' ? 'selected' : ''}>Off</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="gameplay-tooltipsEnabled">Enable Tooltips</label>
          <input type="checkbox" id="gameplay-tooltipsEnabled" data-cat="gameplay" data-key="tooltipsEnabled" ${s.tooltipsEnabled ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Accessibility</h3>
        <div class="setting-row">
          <label for="gameplay-colorblindMode">Colorblind Mode</label>
          <select id="gameplay-colorblindMode" data-cat="gameplay" data-key="colorblindMode">
            <option value="none" ${s.colorblindMode === 'none' ? 'selected' : ''}>Off</option>
            <option value="deuteranopia" ${s.colorblindMode === 'deuteranopia' ? 'selected' : ''}>Deuteranopia</option>
            <option value="protanopia" ${s.colorblindMode === 'protanopia' ? 'selected' : ''}>Protanopia</option>
            <option value="tritanopia" ${s.colorblindMode === 'tritanopia' ? 'selected' : ''}>Tritanopia</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="gameplay-highContrast">High Contrast Mode</label>
          <input type="checkbox" id="gameplay-highContrast" data-cat="gameplay" data-key="highContrast" ${s.highContrast ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-largeText">Large Text</label>
          <input type="checkbox" id="gameplay-largeText" data-cat="gameplay" data-key="largeText" ${s.largeText ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-reduceMotion">Reduce Motion</label>
          <input type="checkbox" id="gameplay-reduceMotion" data-cat="gameplay" data-key="reduceMotion" ${s.reduceMotion ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="gameplay-screenReader">Screen Reader Support</label>
          <input type="checkbox" id="gameplay-screenReader" data-cat="gameplay" data-key="screenReader" ${s.screenReader ? 'checked' : ''}>
        </div>
      </div>
    `;

    this._bindSettingsControls(panel);
  }

  // ============================================================================
  // SERVER TAB
  // ============================================================================

  /**
   * Render the Server tab with connection, status, auto-reconnect, data sync, and cache settings
   */
  renderServerTab() {
    const panel = document.getElementById('panel-server');
    if (!panel) return;
    const s = this.settings.server;

    const isConnected = window.GameState?.connected || false;
    const ping = window.GameState?.ping || 0;
    const serverVersion = window.GameState?.serverVersion || 'unknown';
    const clientVersion = window.GameState?.clientVersion || 'unknown';
    const versionMatch = serverVersion === clientVersion;

    panel.innerHTML = `
      <div class="settings-section">
        <h3>Connection</h3>
        <div class="setting-row">
          <label for="server-region">Region</label>
          <select id="server-region" data-cat="server" data-key="region">
            <option value="auto" ${s.region === 'auto' ? 'selected' : ''}>Auto (Best)</option>
            <option value="na-east" ${s.region === 'na-east' ? 'selected' : ''}>North America (East)</option>
            <option value="na-west" ${s.region === 'na-west' ? 'selected' : ''}>North America (West)</option>
            <option value="eu-west" ${s.region === 'eu-west' ? 'selected' : ''}>Europe (West)</option>
            <option value="eu-central" ${s.region === 'eu-central' ? 'selected' : ''}>Europe (Central)</option>
            <option value="asia" ${s.region === 'asia' ? 'selected' : ''}>Asia Pacific</option>
            <option value="oceania" ${s.region === 'oceania' ? 'selected' : ''}>Oceania</option>
            <option value="south-america" ${s.region === 'south-america' ? 'selected' : ''}>South America</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="server-protocol">Protocol</label>
          <select id="server-protocol" data-cat="server" data-key="protocol">
            <option value="wss" ${s.protocol === 'wss' ? 'selected' : ''}>WSS (Secure)</option>
            <option value="ws" ${s.protocol === 'ws' ? 'selected' : ''}>WS (Insecure)</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="server-serverAddress">Server Address</label>
          <input type="text" id="server-serverAddress" value="${s.serverAddress}"
                 data-cat="server" data-key="serverAddress" placeholder="auto">
        </div>
        <div class="setting-row">
          <label for="server-port">Port</label>
          <input type="number" id="server-port" value="${s.port}"
                 data-cat="server" data-key="port" min="1" max="65535" placeholder="Auto">
        </div>
      </div>

      <div class="settings-section">
        <h3>Status</h3>
        <div class="server-status-grid">
          <div class="status-item">
            <span class="status-label">Connection</span>
            <span class="status-value ${isConnected ? 'connected' : 'disconnected'}">
              ${isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <div class="status-item">
            <span class="status-label">Ping</span>
            <span class="status-value">${ping}ms</span>
          </div>
          <div class="status-item">
            <span class="status-label">Server Time</span>
            <span class="status-value" id="server-time-display">--:--:--</span>
          </div>
          <div class="status-item">
            <span class="status-label">Version</span>
            <span class="status-value ${versionMatch ? 'version-ok' : 'version-warn'}">
              ${versionMatch ? 'Match' : 'Mismatch'} (${clientVersion} / ${serverVersion})
            </span>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <h3>Auto-Reconnect</h3>
        <div class="setting-row">
          <label for="server-autoReconnect">Enable Auto-Reconnect</label>
          <input type="checkbox" id="server-autoReconnect" data-cat="server" data-key="autoReconnect" ${s.autoReconnect ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="server-reconnectAttempts">Max Retry Attempts</label>
          <input type="number" id="server-reconnectAttempts" value="${s.reconnectAttempts}"
                 data-cat="server" data-key="reconnectAttempts" min="0" max="50">
        </div>
        <div class="setting-row">
          <label for="server-reconnectDelay">Retry Delay (ms)</label>
          <input type="number" id="server-reconnectDelay" value="${s.reconnectDelay}"
                 data-cat="server" data-key="reconnectDelay" min="500" max="30000" step="500">
        </div>
      </div>

      <div class="settings-section">
        <h3>Data & Sync</h3>
        <div class="setting-row">
          <label for="server-autoSaveInterval">Auto-Save Interval (seconds)</label>
          <input type="number" id="server-autoSaveInterval" value="${s.autoSaveInterval}"
                 data-cat="server" data-key="autoSaveInterval" min="5" max="300">
        </div>
        <div class="setting-row">
          <label for="server-positionSyncRate">Position Sync Rate (ms)</label>
          <input type="number" id="server-positionSyncRate" value="${s.positionSyncRate}"
                 data-cat="server" data-key="positionSyncRate" min="50" max="1000" step="50">
        </div>
        <div class="setting-row">
          <label>Last Save Status</label>
          <span class="status-value" id="last-save-status">No saves yet</span>
        </div>
      </div>

      <div class="settings-section">
        <h3>Encryption</h3>
        <div class="server-status-grid">
          <div class="status-item">
            <span class="status-label">Status</span>
            <span class="status-value ${s.protocol === 'wss' ? 'connected' : 'version-warn'}">
              ${s.protocol === 'wss' ? 'TLS Active' : 'Insecure'}
            </span>
          </div>
          <div class="status-item">
            <span class="status-label">Session</span>
            <span class="status-value" id="session-status">Checking...</span>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <h3>Cache</h3>
        <div class="server-status-grid">
          <div class="status-item">
            <span class="status-label">Cache Size</span>
            <span class="status-value" id="cache-size">Calculating...</span>
          </div>
        </div>
        <div class="setting-row">
          <button class="btn btn-sm btn-outline" id="btn-clear-cache">Clear Cache</button>
          <button class="btn btn-sm btn-outline" id="btn-verify-files">Verify Files</button>
        </div>
      </div>

      <div class="settings-section">
        <h3>Advanced</h3>
        <div class="setting-row">
          <label for="server-websocketEnabled">WebSocket Enabled</label>
          <input type="checkbox" id="server-websocketEnabled" data-cat="server" data-key="websocketEnabled" ${s.websocketEnabled ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="server-compressionEnabled">Compression Enabled</label>
          <input type="checkbox" id="server-compressionEnabled" data-cat="server" data-key="compressionEnabled" ${s.compressionEnabled ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="server-connectionTimeout">Connection Timeout (ms)</label>
          <input type="number" id="server-connectionTimeout" value="${s.connectionTimeout}"
                 data-cat="server" data-key="connectionTimeout" min="1000" max="60000" step="1000">
        </div>
        <div class="setting-row">
          <label for="server-logTraffic">Log Network Traffic (Debug)</label>
          <input type="checkbox" id="server-logTraffic" data-cat="server" data-key="logTraffic" ${s.logTraffic ? 'checked' : ''}>
        </div>
      </div>
    `;

    this._bindSettingsControls(panel);
    this._bindServerTabEvents();
    this._startServerTimeDisplay();
    this._updateCacheSize();
  }

  /**
   * Bind server tab specific events (clear cache, verify files, etc.)
   */
  _bindServerTabEvents() {
    const clearCache = document.getElementById('btn-clear-cache');
    if (clearCache) {
      clearCache.addEventListener('click', async () => {
        try {
          if (window.GameAPI) {
            await window.GameAPI.clearCache();
          }
          caches.keys().then(names => names.forEach(name => caches.delete(name)));
          localStorage.removeItem('aethermoor_cache_meta');
          this._updateCacheSize();
          if (window.NotificationManager) {
            window.NotificationManager.show('Cache cleared successfully', 'success');
          }
        } catch (e) {
          console.error('[SettingsUI] Failed to clear cache:', e);
        }
      });
    }

    const verifyFiles = document.getElementById('btn-verify-files');
    if (verifyFiles) {
      verifyFiles.addEventListener('click', async () => {
        if (window.NotificationManager) {
          window.NotificationManager.show('Verifying game files...', 'info');
        }
        try {
          if (window.GameAPI) {
            const result = await window.GameAPI.verifyFiles();
            if (window.NotificationManager) {
              window.NotificationManager.show(
                result.valid ? 'All files verified successfully' : `${result.invalid} files need repair`,
                result.valid ? 'success' : 'warning'
              );
            }
          }
        } catch (e) {
          console.error('[SettingsUI] File verification failed:', e);
        }
      });
    }
  }

  /**
   * Start updating the server time display every second
   */
  _startServerTimeDisplay() {
    const el = document.getElementById('server-time-display');
    if (!el) return;

    const update = () => {
      if (!document.getElementById('server-time-display')) return;
      const now = new Date();
      el.textContent = now.toLocaleTimeString();
      requestAnimationFrame(() => setTimeout(update, 1000));
    };
    update();
  }

  /**
   * Estimate and display the current cache size
   */
  async _updateCacheSize() {
    const el = document.getElementById('cache-size');
    if (!el) return;

    try {
      let totalSize = 0;
      if (caches) {
        const names = await caches.keys();
        for (const name of names) {
          const cache = await caches.open(name);
          const requests = await cache.keys();
          for (const req of requests) {
            const response = await cache.match(req);
            if (response) {
              const blob = await response.blob();
              totalSize += blob.size;
            }
          }
        }
      }
      const localSize = new Blob(Object.values(localStorage)).size;
      totalSize += localSize;

      const formatted = totalSize > 1048576
        ? `${(totalSize / 1048576).toFixed(1)} MB`
        : `${(totalSize / 1024).toFixed(0)} KB`;
      el.textContent = formatted;
    } catch {
      el.textContent = 'Unknown';
    }
  }

  // ============================================================================
  // UI TAB
  // ============================================================================

  /**
   * Render the UI tab with HUD, bars, panels, notifications, and theme settings
   */
  renderUITab() {
    const panel = document.getElementById('panel-ui');
    if (!panel) return;
    const s = this.settings.ui;

    panel.innerHTML = `
      <div class="settings-section">
        <h3>HUD</h3>
        <div class="setting-row">
          <label for="ui-hudScale">HUD Scale: <span id="val-hudScale">${s.hudScale}%</span></label>
          <input type="range" id="ui-hudScale" min="50" max="150" step="5" value="${s.hudScale}"
                 data-cat="ui" data-key="hudScale" data-display="val-hudScale" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="ui-hudOpacity">HUD Opacity: <span id="val-hudOpacity">${s.hudOpacity}%</span></label>
          <input type="range" id="ui-hudOpacity" min="30" max="100" step="5" value="${s.hudOpacity}"
                 data-cat="ui" data-key="hudOpacity" data-display="val-hudOpacity" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="ui-hudLocked">Lock HUD Position</label>
          <input type="checkbox" id="ui-hudLocked" data-cat="ui" data-key="hudLocked" ${s.hudLocked ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <button class="btn btn-sm btn-outline" id="ui-reset-hud">Reset HUD Layout</button>
        </div>
      </div>

      <div class="settings-section">
        <h3>HP / Mana Bars</h3>
        <div class="setting-row">
          <label for="ui-hpBarStyle">HP Bar Style</label>
          <select id="ui-hpBarStyle" data-cat="ui" data-key="hpBarStyle">
            <option value="classic" ${s.hpBarStyle === 'classic' ? 'selected' : ''}>Classic</option>
            <option value="modern" ${s.hpBarStyle === 'modern' ? 'selected' : ''}>Modern</option>
            <option value="orb" ${s.hpBarStyle === 'orb' ? 'selected' : ''}>Orb</option>
            <option value="minimal" ${s.hpBarStyle === 'minimal' ? 'selected' : ''}>Minimal</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-hpBarPosition">HP Bar Position</label>
          <select id="ui-hpBarPosition" data-cat="ui" data-key="hpBarPosition">
            <option value="bottom-left" ${s.hpBarPosition === 'bottom-left' ? 'selected' : ''}>Bottom Left</option>
            <option value="bottom-center" ${s.hpBarPosition === 'bottom-center' ? 'selected' : ''}>Bottom Center</option>
            <option value="top-left" ${s.hpBarPosition === 'top-left' ? 'selected' : ''}>Top Left</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-hpBarSize">HP Bar Size: <span id="val-hpBarSize">${s.hpBarSize}%</span></label>
          <input type="range" id="ui-hpBarSize" min="50" max="150" step="5" value="${s.hpBarSize}"
                 data-cat="ui" data-key="hpBarSize" data-display="val-hpBarSize" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="ui-hpShowNumbers">Show HP Numbers</label>
          <input type="checkbox" id="ui-hpShowNumbers" data-cat="ui" data-key="hpShowNumbers" ${s.hpShowNumbers ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="ui-hpShowPercentages">Show HP Percentages</label>
          <input type="checkbox" id="ui-hpShowPercentages" data-cat="ui" data-key="hpShowPercentages" ${s.hpShowPercentages ? 'checked' : ''}>
        </div>

        <div class="setting-row">
          <label for="ui-manaBarStyle">Mana Bar Style</label>
          <select id="ui-manaBarStyle" data-cat="ui" data-key="manaBarStyle">
            <option value="classic" ${s.manaBarStyle === 'classic' ? 'selected' : ''}>Classic</option>
            <option value="modern" ${s.manaBarStyle === 'modern' ? 'selected' : ''}>Modern</option>
            <option value="orb" ${s.manaBarStyle === 'orb' ? 'selected' : ''}>Orb</option>
            <option value="minimal" ${s.manaBarStyle === 'minimal' ? 'selected' : ''}>Minimal</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-manaBarPosition">Mana Bar Position</label>
          <select id="ui-manaBarPosition" data-cat="ui" data-key="manaBarPosition">
            <option value="bottom-left" ${s.manaBarPosition === 'bottom-left' ? 'selected' : ''}>Bottom Left</option>
            <option value="bottom-center" ${s.manaBarPosition === 'bottom-center' ? 'selected' : ''}>Bottom Center</option>
            <option value="top-left" ${s.manaBarPosition === 'top-left' ? 'selected' : ''}>Top Left</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-manaBarSize">Mana Bar Size: <span id="val-manaBarSize">${s.manaBarSize}%</span></label>
          <input type="range" id="ui-manaBarSize" min="50" max="150" step="5" value="${s.manaBarSize}"
                 data-cat="ui" data-key="manaBarSize" data-display="val-manaBarSize" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="ui-manaShowNumbers">Show Mana Numbers</label>
          <input type="checkbox" id="ui-manaShowNumbers" data-cat="ui" data-key="manaShowNumbers" ${s.manaShowNumbers ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Skill Bar</h3>
        <div class="setting-row">
          <label for="ui-skillBarPosition">Skill Bar Position</label>
          <select id="ui-skillBarPosition" data-cat="ui" data-key="skillBarPosition">
            <option value="bottom-center" ${s.skillBarPosition === 'bottom-center' ? 'selected' : ''}>Bottom Center</option>
            <option value="bottom-left" ${s.skillBarPosition === 'bottom-left' ? 'selected' : ''}>Bottom Left</option>
            <option value="bottom-right" ${s.skillBarPosition === 'bottom-right' ? 'selected' : ''}>Bottom Right</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-skillBarSize">Skill Bar Size: <span id="val-skillBarSize">${s.skillBarSize}%</span></label>
          <input type="range" id="ui-skillBarSize" min="50" max="150" step="5" value="${s.skillBarSize}"
                 data-cat="ui" data-key="skillBarSize" data-display="val-skillBarSize" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="ui-skillShowCooldowns">Show Cooldowns</label>
          <input type="checkbox" id="ui-skillShowCooldowns" data-cat="ui" data-key="skillShowCooldowns" ${s.skillShowCooldowns ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="ui-skillShowMana">Show Mana Cost</label>
          <input type="checkbox" id="ui-skillShowMana" data-cat="ui" data-key="skillShowMana" ${s.skillShowMana ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="ui-skillFlashReady">Flash When Ready</label>
          <input type="checkbox" id="ui-skillFlashReady" data-cat="ui" data-key="skillFlashReady" ${s.skillFlashReady ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>XP Bar</h3>
        <div class="setting-row">
          <label for="ui-xpBarPosition">XP Bar Position</label>
          <select id="ui-xpBarPosition" data-cat="ui" data-key="xpBarPosition">
            <option value="bottom-center" ${s.xpBarPosition === 'bottom-center' ? 'selected' : ''}>Bottom Center</option>
            <option value="top-center" ${s.xpBarPosition === 'top-center' ? 'selected' : ''}>Top Center</option>
            <option value="hidden" ${s.xpBarPosition === 'hidden' ? 'selected' : ''}>Hidden</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-xpShowNumbers">Show XP Numbers</label>
          <input type="checkbox" id="ui-xpShowNumbers" data-cat="ui" data-key="xpShowNumbers" ${s.xpShowNumbers ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="ui-xpShowRate">Show XP Rate</label>
          <input type="checkbox" id="ui-xpShowRate" data-cat="ui" data-key="xpShowRate" ${s.xpShowRate ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Buffs / Debuffs</h3>
        <div class="setting-row">
          <label for="ui-buffBarPosition">Buff Bar Position</label>
          <select id="ui-buffBarPosition" data-cat="ui" data-key="buffBarPosition">
            <option value="top-right" ${s.buffBarPosition === 'top-right' ? 'selected' : ''}>Top Right</option>
            <option value="top-left" ${s.buffBarPosition === 'top-left' ? 'selected' : ''}>Top Left</option>
            <option value="top-center" ${s.buffBarPosition === 'top-center' ? 'selected' : ''}>Top Center</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-buffBarSize">Buff Icon Size: <span id="val-buffBarSize">${s.buffBarSize}%</span></label>
          <input type="range" id="ui-buffBarSize" min="50" max="150" step="5" value="${s.buffBarSize}"
                 data-cat="ui" data-key="buffBarSize" data-display="val-buffBarSize" data-suffix="%">
        </div>
        <div class="setting-row">
          <label for="ui-buffMaxRows">Max Rows</label>
          <select id="ui-buffMaxRows" data-cat="ui" data-key="buffMaxRows">
            <option value="1" ${s.buffMaxRows === 1 ? 'selected' : ''}>1 Row</option>
            <option value="2" ${s.buffMaxRows === 2 ? 'selected' : ''}>2 Rows</option>
            <option value="3" ${s.buffMaxRows === 3 ? 'selected' : ''}>3 Rows</option>
            <option value="4" ${s.buffMaxRows === 4 ? 'selected' : ''}>4 Rows</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-buffShowDuration">Show Duration</label>
          <input type="checkbox" id="ui-buffShowDuration" data-cat="ui" data-key="buffShowDuration" ${s.buffShowDuration ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Panels</h3>
        <div class="setting-row">
          <label for="ui-panelAnimations">Panel Animations</label>
          <input type="checkbox" id="ui-panelAnimations" data-cat="ui" data-key="panelAnimations" ${s.panelAnimations ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="ui-panelAnimationSpeed">Animation Speed</label>
          <select id="ui-panelAnimationSpeed" data-cat="ui" data-key="panelAnimationSpeed">
            <option value="instant" ${s.panelAnimationSpeed === 'instant' ? 'selected' : ''}>Instant</option>
            <option value="fast" ${s.panelAnimationSpeed === 'fast' ? 'selected' : ''}>Fast</option>
            <option value="normal" ${s.panelAnimationSpeed === 'normal' ? 'selected' : ''}>Normal</option>
            <option value="slow" ${s.panelAnimationSpeed === 'slow' ? 'selected' : ''}>Slow</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-panelRememberPositions">Remember Panel Positions</label>
          <input type="checkbox" id="ui-panelRememberPositions" data-cat="ui" data-key="panelRememberPositions" ${s.panelRememberPositions ? 'checked' : ''}>
        </div>
        <div class="setting-row">
          <label for="ui-panelTransparency">Panel Transparency: <span id="val-panelTransparency">${s.panelTransparency}%</span></label>
          <input type="range" id="ui-panelTransparency" min="0" max="100" step="5" value="${s.panelTransparency}"
                 data-cat="ui" data-key="panelTransparency" data-display="val-panelTransparency" data-suffix="%">
        </div>
      </div>

      <div class="settings-section">
        <h3>Notifications</h3>
        <div class="setting-row">
          <label for="ui-notificationPosition">Notification Position</label>
          <select id="ui-notificationPosition" data-cat="ui" data-key="notificationPosition">
            <option value="top-right" ${s.notificationPosition === 'top-right' ? 'selected' : ''}>Top Right</option>
            <option value="top-center" ${s.notificationPosition === 'top-center' ? 'selected' : ''}>Top Center</option>
            <option value="top-left" ${s.notificationPosition === 'top-left' ? 'selected' : ''}>Top Left</option>
            <option value="bottom-right" ${s.notificationPosition === 'bottom-right' ? 'selected' : ''}>Bottom Right</option>
            <option value="bottom-center" ${s.notificationPosition === 'bottom-center' ? 'selected' : ''}>Bottom Center</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-notificationDuration">Duration (ms)</label>
          <input type="number" id="ui-notificationDuration" value="${s.notificationDuration}"
                 data-cat="ui" data-key="notificationDuration" min="1000" max="30000" step="500">
        </div>
        <div class="setting-row">
          <label for="ui-notificationMax">Max Visible</label>
          <input type="number" id="ui-notificationMax" value="${s.notificationMax}"
                 data-cat="ui" data-key="notificationMax" min="1" max="10">
        </div>
        <div class="setting-row">
          <label for="ui-notificationStack">Stack Similar Notifications</label>
          <input type="checkbox" id="ui-notificationStack" data-cat="ui" data-key="notificationStack" ${s.notificationStack ? 'checked' : ''}>
        </div>
      </div>

      <div class="settings-section">
        <h3>Theme</h3>
        <div class="setting-row">
          <label for="ui-uiTheme">UI Theme</label>
          <select id="ui-uiTheme" data-cat="ui" data-key="uiTheme">
            <option value="dark" ${s.uiTheme === 'dark' ? 'selected' : ''}>Dark</option>
            <option value="darker" ${s.uiTheme === 'darker' ? 'selected' : ''}>Darker</option>
            <option value="light" ${s.uiTheme === 'light' ? 'selected' : ''}>Light</option>
            <option value="auto" ${s.uiTheme === 'auto' ? 'selected' : ''}>Auto (System)</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-accentColor">Accent Color</label>
          <div class="color-picker-row">
            <input type="color" id="ui-accentColor" value="${s.accentColor}"
                   data-cat="ui" data-key="accentColor">
            <span class="color-value">${s.accentColor}</span>
            <button class="btn btn-xs btn-outline" id="ui-reset-accent">Reset</button>
          </div>
        </div>
        <div class="setting-row">
          <label for="ui-uiFont">Font</label>
          <select id="ui-uiFont" data-cat="ui" data-key="uiFont">
            <option value="Cinzel" ${s.uiFont === 'Cinzel' ? 'selected' : ''}>Cinzel</option>
            <option value="Roboto" ${s.uiFont === 'Roboto' ? 'selected' : ''}>Roboto</option>
            <option value="Open Sans" ${s.uiFont === 'Open Sans' ? 'selected' : ''}>Open Sans</option>
            <option value="Inter" ${s.uiFont === 'Inter' ? 'selected' : ''}>Inter</option>
            <option value="Noto Sans" ${s.uiFont === 'Noto Sans' ? 'selected' : ''}>Noto Sans</option>
          </select>
        </div>
        <div class="setting-row">
          <label for="ui-uiFontSize">Font Size: <span id="val-uiFontSize">${s.uiFontSize}px</span></label>
          <input type="range" id="ui-uiFontSize" min="10" max="20" step="1" value="${s.uiFontSize}"
                 data-cat="ui" data-key="uiFontSize" data-display="val-uiFontSize" data-suffix="px">
        </div>
      </div>
    `;

    this._bindSettingsControls(panel);
    this._bindUITabEvents();
  }

  /**
   * Bind UI tab specific events (reset HUD, accent color, etc.)
   */
  _bindUITabEvents() {
    const resetHUD = document.getElementById('ui-reset-hud');
    if (resetHUD) {
      resetHUD.addEventListener('click', () => {
        this.settings.ui.hudScale = this.defaults.ui.hudScale;
        this.settings.ui.hudOpacity = this.defaults.ui.hudOpacity;
        this.settings.ui.hudLocked = this.defaults.ui.hudLocked;
        this.settings.ui.hpBarPosition = this.defaults.ui.hpBarPosition;
        this.settings.ui.manaBarPosition = this.defaults.ui.manaBarPosition;
        this.settings.ui.skillBarPosition = this.defaults.ui.skillBarPosition;
        this.settings.ui.xpBarPosition = this.defaults.ui.xpBarPosition;
        this.settings.ui.buffBarPosition = this.defaults.ui.buffBarPosition;
        this._markPending('ui', '__all__', this.settings.ui);
        this.renderUITab();
        if (window.NotificationManager) {
          window.NotificationManager.show('HUD layout reset to default', 'info');
        }
      });
    }

    const resetAccent = document.getElementById('ui-reset-accent');
    if (resetAccent) {
      resetAccent.addEventListener('click', () => {
        const colorInput = document.getElementById('ui-accentColor');
        if (colorInput) {
          colorInput.value = this.defaults.ui.accentColor;
          this.settings.ui.accentColor = this.defaults.ui.accentColor;
          this._markPending('ui', 'accentColor', this.defaults.ui.accentColor);
        }
      });
    }

    const colorInput = document.getElementById('ui-accentColor');
    if (colorInput) {
      colorInput.addEventListener('input', (e) => {
        const span = document.querySelector('.color-value');
        if (span) span.textContent = e.target.value;
      });
    }
  }

  // ============================================================================
  // SETTINGS MANAGEMENT
  // ============================================================================

  /**
   * Bind all settings controls (selects, inputs, checkboxes) to change handlers
   */
  _bindSettingsControls(panel) {
    if (!panel) return;

    panel.querySelectorAll('select[data-cat][data-key]').forEach(el => {
      el.addEventListener('change', (e) => {
        const cat = e.target.dataset.cat;
        const key = e.target.dataset.key;
        let value = e.target.value;
        if (e.target.type === 'number') value = Number(value);
        this._updateSetting(cat, key, value);
      });
    });

    panel.querySelectorAll('input[type="range"][data-cat][data-key]').forEach(el => {
      el.addEventListener('input', (e) => {
        const cat = e.target.dataset.cat;
        const key = e.target.dataset.key;
        const displayId = e.target.dataset.display;
        const suffix = e.target.dataset.suffix || '';
        const value = Number(e.target.value);

        this._updateSetting(cat, key, value);

        if (displayId) {
          const display = document.getElementById(displayId);
          if (display) display.textContent = `${value}${suffix}`;
        }
      });
    });

    panel.querySelectorAll('input[type="checkbox"][data-cat][data-key]').forEach(el => {
      el.addEventListener('change', (e) => {
        const cat = e.target.dataset.cat;
        const key = e.target.dataset.key;
        this._updateSetting(cat, key, e.target.checked);
      });
    });

    panel.querySelectorAll('input[type="text"][data-cat][data-key]').forEach(el => {
      el.addEventListener('change', (e) => {
        const cat = e.target.dataset.cat;
        const key = e.target.dataset.key;
        this._updateSetting(cat, key, e.target.value);
      });
    });

    panel.querySelectorAll('input[type="number"][data-cat][data-key]').forEach(el => {
      el.addEventListener('change', (e) => {
        const cat = e.target.dataset.cat;
        const key = e.target.dataset.key;
        this._updateSetting(cat, key, Number(e.target.value));
      });
    });

    panel.querySelectorAll('input[type="color"][data-cat][data-key]').forEach(el => {
      el.addEventListener('input', (e) => {
        const cat = e.target.dataset.cat;
        const key = e.target.dataset.key;
        this._updateSetting(cat, key, e.target.value);
      });
    });
  }

  /**
   * Update a setting value and mark as pending
   */
  _updateSetting(category, key, value) {
    if (!this.settings[category]) this.settings[category] = {};
    this.settings[category][key] = value;
    this._markPending(category, key, value);

    this._applyImmediate(category, key, value);
  }

  /**
   * Mark a change as pending for later apply
   */
  _markPending(category, key, value) {
    if (!this.pendingChanges[category]) this.pendingChanges[category] = {};
    this.pendingChanges[category][key] = value;
    this.hasUnsavedChanges = true;
    this._updateUnsavedIndicator();
  }

  /**
   * Apply certain settings immediately for live preview (audio, some graphics)
   */
  _applyImmediate(category, key, value) {
    if (category === 'audio' && window.AudioManager) {
      const volumeKeys = ['masterVolume', 'musicVolume', 'sfxVolume', 'uiVolume', 'ambientVolume'];
      if (volumeKeys.includes(key)) {
        const audioKey = key.replace('Volume', '').toLowerCase();
        window.AudioManager.setVolume?.(audioKey, value / 100);
      }
    }

    if (category === 'graphics') {
      if (key === 'fpsCounter' && window.GameState) {
        window.GameState.showFPS = value;
      }
    }

    if (category === 'gameplay') {
      if (key === 'chatFontSize' && window.PanelManager) {
        window.PanelManager.updateChatFontSize?.(value);
      }
    }
  }

  /**
   * Update the unsaved changes indicator visibility
   */
  _updateUnsavedIndicator() {
    const indicator = document.getElementById('unsaved-indicator');
    if (indicator) {
      indicator.style.display = this.hasUnsavedChanges ? 'inline' : 'none';
    }
  }

  /**
   * Apply all pending settings: save to server, localStorage, and apply immediately
   */
  async applySettings() {
    try {
      if (window.GameAPI && window.GameState?.playerId) {
        await window.GameAPI.saveSettings(this.settings);
      }

      localStorage.setItem('aethermoor_settings_v3', JSON.stringify(this.settings));
      localStorage.setItem('aethermoor_keybindings_v3', JSON.stringify(this.keybindings));

      this._applyGraphicsSettings();
      this._applyAudioSettings();
      this._applyInputSettings();
      this._applyUISettings();

      this.pendingChanges = {};
      this.hasUnsavedChanges = false;
      this._updateUnsavedIndicator();

      if (window.NotificationManager) {
        window.NotificationManager.show('Settings applied successfully', 'success');
      }

      console.log('[SettingsUI] All settings applied and saved');
    } catch (e) {
      console.error('[SettingsUI] Failed to apply settings:', e);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to save settings', 'error');
      }
    }
  }

  /**
   * Apply graphics-related settings to the renderer
   */
  _applyGraphicsSettings() {
    const g = this.settings.graphics;

    if (window.GameRenderer) {
      window.GameRenderer.setRenderScale?.(g.renderScale / 100);
      window.GameRenderer.setFPSLimit?.(g.fpsCap);
      window.GameRenderer.setVSync?.(g.vsync);
      window.GameRenderer.setShadowQuality?.(g.shadowQuality);
      window.GameRenderer.setParticleQuality?.(g.particleQuality);
      window.GameRenderer.setAntiAliasing?.(g.antiAliasing);
      window.GameRenderer.setTextureQuality?.(g.textureQuality);
      window.GameRenderer.enableLighting?.(g.lightingEffects);
      window.GameRenderer.enablePostProcessing?.(g.postProcessing);
      window.GameRenderer.enableBloom?.(g.bloom);
      window.GameRenderer.enableMotionBlur?.(g.motionBlur);
      window.GameRenderer.enableDepthOfField?.(g.depthOfField);
      window.GameRenderer.enableScreenShake?.(g.screenShake);
      window.GameRenderer.enableWeather?.(g.weatherEffects);
      window.GameRenderer.setGrassDensity?.(g.grassDensity);
      window.GameRenderer.setWaterQuality?.(g.waterQuality);
    }

    if (window.GameState) {
      window.GameState.showFPS = g.fpsCounter;
      window.GameState.showDamageNumbers = g.damageNumbers;
      window.GameState.damageNumberStyle = g.damageNumberStyle;
      window.GameState.showItemLabels = g.itemLabels;
      window.GameState.showHealthBars = g.healthBars;
      window.GameState.healthBarStyle = g.healthBarStyle;
    }
  }

  /**
   * Apply audio settings to the audio manager
   */
  _applyAudioSettings() {
    if (!window.AudioManager) return;
    const a = this.settings.audio;

    window.AudioManager.setVolume?.('master', a.masterVolume / 100);
    window.AudioManager.setVolume?.('music', a.musicVolume / 100);
    window.AudioManager.setVolume?.('sfx', a.sfxVolume / 100);
    window.AudioManager.setVolume?.('ui', a.uiVolume / 100);
    window.AudioManager.setVolume?.('ambient', a.ambientVolume / 100);
    window.AudioManager.setMuteInactive?.(a.muteWhenInactive);
  }

  /**
   * Apply input settings to the input manager
   */
  _applyInputSettings() {
    if (window.InputManager) {
      const c = this.settings.controls;
      window.InputManager.setSensitivity?.(c.mouseSensitivity);
      window.InputManager.setInvertY?.(c.invertY);
      window.InputManager.setClickToMove?.(c.clickToMove);
      window.InputManager.updateBindings?.(this.keybindings);
    }
  }

  /**
   * Apply UI settings to the panel manager and HUD
   */
  _applyUISettings() {
    if (window.PanelManager) {
      const u = this.settings.ui;
      window.PanelManager.setHUDScale?.(u.hudScale / 100);
      window.PanelManager.setHUDOpacity?.(u.hudOpacity / 100);
      window.PanelManager.setHUDLocked?.(u.hudLocked);
      window.PanelManager.setPanelTransparency?.(u.panelTransparency / 100);
      window.PanelManager.setPanelAnimations?.(u.panelAnimations);
      window.PanelManager.setNotificationPosition?.(u.notificationPosition);
      window.PanelManager.setTheme?.(u.uiTheme, u.accentColor);
    }

    if (document.body) {
      const u = this.settings.ui;
      document.body.style.fontFamily = `'${u.uiFont}', sans-serif`;
      document.body.style.fontSize = `${u.uiFontSize}px`;
      document.body.style.setProperty('--accent-color', u.accentColor);
    }
  }

  /**
   * Apply loaded settings to the game state and managers
   */
  _applyLoadedSettings() {
    this._applyGraphicsSettings();
    this._applyAudioSettings();
    this._applyInputSettings();
    this._applyUISettings();
  }

  /**
   * Reset all settings and keybindings to their default values
   */
  resetToDefaults() {
    this.settings = JSON.parse(JSON.stringify(this.defaults));
    this.keybindings = JSON.parse(JSON.stringify(this.defaultKeybindings));
    this.pendingChanges = {};
    this.hasUnsavedChanges = false;
    this.searchTerm = '';
    this.conflicts = [];

    this._updateUnsavedIndicator();
    this.render();

    if (window.NotificationManager) {
      window.NotificationManager.show('All settings reset to defaults', 'info');
    }
  }

  /**
   * Import settings from a JSON file selected by the user
   */
  _importSettingsFromFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = JSON.parse(event.target.result);
          this.importSettings(data);
        } catch (err) {
          console.error('[SettingsUI] Failed to parse settings file:', err);
          if (window.NotificationManager) {
            window.NotificationManager.show('Invalid settings file', 'error');
          }
        }
      };
      reader.readAsText(file);
    });
    input.click();
  }

  /**
   * Import keybindings from a JSON file
   */
  _importKeybindingsFromFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = JSON.parse(event.target.result);
          if (data.keybindings) {
            this.keybindings = this._deepMerge(
              JSON.parse(JSON.stringify(this.defaultKeybindings)),
              data.keybindings
            );
            this._markPending('keybindings', '__all__', this.keybindings);
            this.detectConflicts();
            this.renderKeybindingTable();
            if (window.NotificationManager) {
              window.NotificationManager.show('Keybindings imported successfully', 'success');
            }
          }
        } catch (err) {
          console.error('[SettingsUI] Failed to parse keybindings file:', err);
        }
      };
      reader.readAsText(file);
    });
    input.click();
  }

  /**
   * Import settings data from a parsed object
   */
  importSettings(data) {
    try {
      if (data.settings) {
        this.settings = this._deepMerge(
          JSON.parse(JSON.stringify(this.defaults)),
          data.settings
        );
      }
      if (data.keybindings) {
        this.keybindings = this._deepMerge(
          JSON.parse(JSON.stringify(this.defaultKeybindings)),
          data.keybindings
        );
      }

      this._markPending('__all__', 'import', data);
      this.render();
      this._applyLoadedSettings();

      if (window.NotificationManager) {
        window.NotificationManager.show('Settings imported successfully', 'success');
      }
    } catch (e) {
      console.error('[SettingsUI] Failed to import settings:', e);
    }
  }

  /**
   * Export all settings as a JSON file download
   */
  exportSettings() {
    const data = {
      version: '3.0',
      timestamp: new Date().toISOString(),
      settings: this.settings,
      keybindings: this.keybindings,
      keyboardLayout: this.keyboardLayout
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aethermoor-settings-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    if (window.NotificationManager) {
      window.NotificationManager.show('Settings exported', 'success');
    }
  }

  /**
   * Export keybindings as a standalone JSON file
   */
  _exportKeybindingsToFile() {
    const data = {
      version: '3.0',
      timestamp: new Date().toISOString(),
      keyboardLayout: this.keyboardLayout,
      keybindings: this.keybindings
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aethermoor-keybindings-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Close the settings panel
   */
  _closePanel() {
    if (this.container) {
      this.container.style.display = 'none';
    }
    if (window.PanelManager) {
      window.PanelManager.close?.('settings');
    }
  }

  /**
   * Deep merge two objects, preserving nested structures
   */
  _deepMerge(target, source) {
    const result = { ...target };
    for (const key of Object.keys(source)) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = this._deepMerge(result[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }
    return result;
  }

  /**
   * Format a key name for display (e.g. "Mouse0" -> "Left Click")
   */
  _formatKey(key) {
    const keyMap = {
      'Mouse0': 'Left Click',
      'Mouse1': 'Right Click',
      'Mouse2': 'Middle Click',
      'MouseWheelUp': 'Scroll Up',
      'MouseWheelDown': 'Scroll Down',
      ' ': 'Space',
      'Escape': 'Esc',
      'Control': 'Ctrl',
      'Alt': 'Alt',
      'Shift': 'Shift',
      'ArrowUp': 'Up',
      'ArrowDown': 'Down',
      'ArrowLeft': 'Left',
      'ArrowRight': 'Right',
      'Backquote': '`',
      'BracketLeft': '[',
      'BracketRight': ']',
      'Semicolon': ';',
      'Quote': "'",
      'Backslash': '\\',
      'Comma': ',',
      'Period': '.',
      'Slash': '/',
      'Minus': '-',
      'Equal': '=',
      'Tab': 'Tab',
      'CapsLock': 'Caps',
      'Enter': 'Enter',
      'Backspace': 'Backspace',
      'Delete': 'Del',
      'Insert': 'Ins',
      'Home': 'Home',
      'End': 'End',
      'PageUp': 'PgUp',
      'PageDown': 'PgDn',
      'F1': 'F1', 'F2': 'F2', 'F3': 'F3', 'F4': 'F4',
      'F5': 'F5', 'F6': 'F6', 'F7': 'F7', 'F8': 'F8',
      'F9': 'F9', 'F10': 'F10', 'F11': 'F11', 'F12': 'F12'
    };
    return keyMap[key] || key.toUpperCase();
  }

  /**
   * Escape special regex characters in a string
   */
  _escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}

window.SettingsUI = new SettingsUI();
