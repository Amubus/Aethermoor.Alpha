/**
 * Aethermoor - NPC Interaction UI (Phase 3)
 * 
 * NPC interaction panel with:
 * - Dialogue system with typewriter text effect
 * - Service buttons (vendor, crafter, healer, transporter, etc.)
 * - Quest indicators and quest management
 * - Reputation-based dialogue variations
 * - Multi-branch dialogue trees
 * 
 * References:
 * - window.GameState: Player state, active quests, reputation
 * - window.GameAPI: Server communication (quests, NPC interactions)
 * - window.PanelManager: Panel open/close management
 * - window.NotificationManager: Toast notifications
 * - window.TooltipManager: Item tooltip display
 */
class NPCUI {
  constructor() {
    this.currentNPC = null;
    this.dialogueQueue = [];
    this.currentDialogue = '';
    this.typewriterIndex = 0;
    this.typewriterTimer = null;
    this.typewriterSpeed = 30; // ms per character
    this.isTyping = false;
    this.availableServices = [];
    this.availableQuests = [];
    this.activeQuests = [];
    this.completedQuests = [];
    this.reputation = { faction: '', tier: 'neutral' };
    this.currentDialogueNode = null;
    this.dialogueHistory = [];
    this.hasInteractedToday = false;
    this._dailyInteractionKey = '';
  }

  // ─── Initialization ───────────────────────────────────────────────

  /**
   * Build the NPC interaction panel DOM and bind events.
   * Called once during game boot.
   */
  init() {
    this._buildPanel();
    this._bindEvents();
  }

  /**
   * Construct the full NPC interaction panel HTML structure.
   * Creates: NPC portrait, name, dialogue area with typewriter effect,
   * response options, service buttons, quest indicators.
   */
  _buildPanel() {
    const container = document.getElementById('npc-panel');
    if (!container) return;

    container.innerHTML = `
      <!-- NPC Panel Header -->
      <div class="npc-panel-header">
        <div class="npc-header-info">
          <div id="npc-portrait" class="npc-portrait"></div>
          <div class="npc-title-area">
            <h2 id="npc-name-display" class="npc-name">NPC Name</h2>
            <span id="npc-title-display" class="npc-title hidden">Title</span>
            <span id="npc-faction-display" class="npc-faction hidden">Faction</span>
            <span id="npc-reputation-tier" class="npc-reputation-tier hidden">Neutral</span>
          </div>
        </div>
        <div class="npc-header-actions">
          <button id="npc-close-btn" class="btn btn-close" title="Close dialogue">&times;</button>
        </div>
      </div>

      <!-- Quest Indicators -->
      <div id="npc-quest-indicators" class="npc-quest-indicators hidden">
        <!-- Dynamically populated with quest icons -->
      </div>

      <!-- Dialogue Display Area -->
      <div class="npc-dialogue-area">
        <div id="npc-dialogue-text" class="npc-dialogue-text" onclick="window.NPCUI.advanceDialogue()">
          <span id="npc-dialogue-content"></span>
          <span id="npc-typewriter-cursor" class="typewriter-cursor hidden">&#x2588;</span>
        </div>
        <div id="npc-dialogue-skip" class="npc-dialogue-skip hidden">
          Click to skip
        </div>
      </div>

      <!-- Response Options -->
      <div id="npc-response-options" class="npc-response-options hidden">
        <!-- Dynamically populated with response buttons -->
      </div>

      <!-- Services Section -->
      <div id="npc-services" class="npc-services hidden">
        <h3 class="services-title">Services</h3>
        <div id="npc-services-grid" class="npc-services-grid">
          <!-- Dynamically populated with service buttons -->
        </div>
      </div>

      <!-- Quest Section -->
      <div id="npc-quests" class="npc-quests hidden">
        <!-- Available Quests -->
        <div id="npc-available-quests" class="npc-quest-section hidden">
          <h3 class="quest-section-title">
            Available Quests
            <span id="npc-available-quest-count" class="quest-count">0</span>
          </h3>
          <div id="npc-available-quests-list" class="npc-quest-list">
            <!-- Dynamically populated -->
          </div>
        </div>

        <!-- Active Quests with this NPC -->
        <div id="npc-active-quests" class="npc-quest-section hidden">
          <h3 class="quest-section-title">
            Active Quests
            <span id="npc-active-quest-count" class="quest-count">0</span>
          </h3>
          <div id="npc-active-quests-list" class="npc-quest-list">
            <!-- Dynamically populated -->
          </div>
        </div>

        <!-- Turn-in Quests -->
        <div id="npc-turnin-quests" class="npc-quest-section hidden">
          <h3 class="quest-section-title">
            Ready to Turn In
            <span id="npc-turnin-quest-count" class="quest-count">0</span>
          </h3>
          <div id="npc-turnin-quests-list" class="npc-quest-list">
            <!-- Dynamically populated -->
          </div>
        </div>
      </div>

      <!-- Daily Interaction Indicator -->
      <div id="npc-daily-interaction" class="npc-daily-interaction hidden">
        <span id="npc-daily-text" class="daily-text"></span>
      </div>
    `;
  }

  /**
   * Bind all DOM event listeners for the NPC panel.
   */
  _bindEvents() {
    // Close button
    document.getElementById('npc-close-btn')?.addEventListener('click', () => {
      this.close();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', this._keyHandler = (e) => {
      if (!this.currentNPC) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      } else if (e.key === ' ' || e.key === 'Enter') {
        // Only prevent default if the NPC panel is focused
        const panel = document.getElementById('npc-panel');
        if (panel && !panel.classList.contains('hidden')) {
          e.preventDefault();
          this.advanceDialogue();
        }
      }
    });

    // Cleanup on panel close
    this._cleanupHandler = () => {
      this._cleanupTimers();
    };
  }

  // ─── Open / Close ─────────────────────────────────────────────────

  /**
   * Open the NPC interaction panel with the given NPC data.
   * Loads dialogue, quests, services, and reputation.
   *
   * @param {Object} npcData - The NPC's data from the server or world
   */
  async open(npcData) {
    this.currentNPC = npcData;
    this.dialogueQueue = [];
    this.dialogueHistory = [];
    this.currentDialogueNode = null;
    this.isTyping = false;

    try {
      // Load NPC data from server if needed
      if (window.GameAPI && window.GameAPI.getNPCData) {
        const fullData = await window.GameAPI.getNPCData(npcData.id);
        if (fullData) {
          this.currentNPC = { ...npcData, ...fullData };
        }
      }

      // Load reputation with NPC's faction
      if (this.currentNPC.faction && window.GameAPI && window.GameAPI.getReputation) {
        const repResponse = await window.GameAPI.getReputation(this.currentNPC.faction);
        this.reputation = repResponse || { faction: this.currentNPC.faction, tier: 'neutral' };
      } else if (this.currentNPC.faction) {
        this.reputation = { faction: this.currentNPC.faction, tier: 'neutral' };
      }

      // Load available quests
      this._loadQuests();

      // Load services
      this.availableServices = this.currentNPC.services || [];

      // Check daily interaction
      this._checkDailyInteraction();

      // Update header
      this._updateNPCHeader();

      // Show greeting dialogue
      this._showGreeting();

      // Open panel
      if (window.PanelManager) {
        window.PanelManager.open('npc');
      }

      this.render();
    } catch (error) {
      console.error('[NPCUI] Failed to open NPC:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to load NPC data', 'error');
      }
    }
  }

  /**
   * Close the NPC interaction panel and clean up.
   */
  close() {
    this._cleanupTimers();
    this.currentNPC = null;
    this.dialogueQueue = [];
    this.dialogueHistory = [];
    this.currentDialogue = '';
    this.typewriterIndex = 0;
    this.isTyping = false;
    this.currentDialogueNode = null;

    if (window.PanelManager) {
      window.PanelManager.close('npc');
    }
  }

  // ─── Rendering ────────────────────────────────────────────────────

  /**
   * Master render function. Updates all visible parts of the NPC panel.
   */
  render() {
    this._updateNPCHeader();
    this._renderQuestIndicators();
    this._renderDialogue();
    this._renderServices();
    this._renderQuests();
    this._renderDailyInteraction();
  }

  /**
   * Update the NPC header with name, title, faction, and reputation.
   */
  _updateNPCHeader() {
    if (!this.currentNPC) return;

    const nameDisplay = document.getElementById('npc-name-display');
    const titleDisplay = document.getElementById('npc-title-display');
    const factionDisplay = document.getElementById('npc-faction-display');
    const repTier = document.getElementById('npc-reputation-tier');
    const portrait = document.getElementById('npc-portrait');

    if (nameDisplay) nameDisplay.textContent = this.currentNPC.name || 'Unknown';
    if (titleDisplay && this.currentNPC.title) {
      titleDisplay.textContent = this.currentNPC.title;
      titleDisplay.classList.remove('hidden');
    } else if (titleDisplay) {
      titleDisplay.classList.add('hidden');
    }
    if (factionDisplay && this.currentNPC.faction) {
      factionDisplay.textContent = this.currentNPC.faction;
      factionDisplay.classList.remove('hidden');
    } else if (factionDisplay) {
      factionDisplay.classList.add('hidden');
    }
    if (repTier) {
      repTier.textContent = this._getTierLabel(this.reputation.tier);
      repTier.classList.remove('hidden');
    }
    if (portrait && this.currentNPC.portrait) {
      portrait.style.backgroundImage = `url(${this.currentNPC.portrait})`;
    }
  }

  /**
   * Render quest indicators above the NPC dialogue.
   * Shows: ! for available quests, ? for turn-in ready, - for active quests.
   */
  _renderQuestIndicators() {
    const container = document.getElementById('npc-quest-indicators');
    if (!container) return;

    const indicators = [];

    // Check for available quests
    if (this.availableQuests.length > 0) {
      indicators.push({
        type: 'available',
        icon: '!',
        label: `${this.availableQuests.length} available quest${this.availableQuests.length > 1 ? 's' : ''}`,
        class: 'quest-indicator-available'
      });
    }

    // Check for turn-in ready quests
    const turnInQuests = this.activeQuests.filter(q => q.canTurnIn && q.turnInNPC === this.currentNPC?.id);
    if (turnInQuests.length > 0) {
      indicators.push({
        type: 'turnin',
        icon: '?',
        label: `${turnInQuests.length} quest${turnInQuests.length > 1 ? 's' : ''} ready to turn in`,
        class: 'quest-indicator-turnin'
      });
    }

    // Check for active quests with this NPC
    const activeWithNPC = this.activeQuests.filter(q => q.relatedNPCs?.includes(this.currentNPC?.id));
    if (activeWithNPC.length > 0) {
      indicators.push({
        type: 'active',
        icon: '-',
        label: `${activeWithNPC.length} active quest${activeWithNPC.length > 1 ? 's' : ''}`,
        class: 'quest-indicator-active'
      });
    }

    if (indicators.length === 0) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    container.innerHTML = indicators.map(ind => `
      <div class="quest-indicator ${ind.class}" title="${ind.label}">
        <span class="indicator-icon">${ind.icon}</span>
        <span class="indicator-label">${ind.label}</span>
      </div>
    `).join('');
  }

  /**
   * Render the dialogue text with typewriter effect.
   */
  _renderDialogue() {
    const contentEl = document.getElementById('npc-dialogue-content');
    const cursorEl = document.getElementById('npc-typewriter-cursor');
    const skipEl = document.getElementById('npc-dialogue-skip');
    const responseOptions = document.getElementById('npc-response-options');

    if (!contentEl) return;

    if (this.isTyping) {
      // Show partial text with cursor
      contentEl.textContent = this.currentDialogue.substring(0, this.typewriterIndex);
      cursorEl?.classList.remove('hidden');
      skipEl?.classList.remove('hidden');
      responseOptions?.classList.add('hidden');
    } else if (this.currentDialogue) {
      // Show full text
      contentEl.textContent = this.currentDialogue;
      cursorEl?.classList.add('hidden');
      skipEl?.classList.add('hidden');
      responseOptions?.classList.remove('hidden');
      this._renderResponseOptions();
    } else {
      contentEl.textContent = '';
      cursorEl?.classList.add('hidden');
      skipEl?.classList.add('hidden');
    }
  }

  /**
   * Render the service buttons for the current NPC.
   */
  _renderServices() {
    const container = document.getElementById('npc-services');
    const grid = document.getElementById('npc-services-grid');

    if (!container || !grid) return;

    if (this.availableServices.length === 0) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');

    grid.innerHTML = this.availableServices.map((service, index) => {
      const icon = this._getServiceIcon(service.type);
      const isLocked = service.minReputation && this._isReputationBelow(service.minReputation);

      return `
        <button
          class="service-btn ${service.type} ${isLocked ? 'locked' : ''}"
          onclick="window.NPCUI.useService(${index})"
          title="${isLocked ? `Requires ${service.minReputation} reputation` : service.description || service.type}"
          ${isLocked ? 'disabled' : ''}
        >
          <span class="service-icon">${icon}</span>
          <span class="service-name">${service.name || service.type}</span>
          ${isLocked ? '<span class="service-locked-icon">&#x1F512;</span>' : ''}
        </button>
      `;
    }).join('');
  }

  /**
   * Render the quest sections (available, active, turn-in).
   */
  _renderQuests() {
    const questsContainer = document.getElementById('npc-quests');
    if (!questsContainer) return;

    // Available quests
    const availableSection = document.getElementById('npc-available-quests');
    const availableList = document.getElementById('npc-available-quests-list');
    const availableCount = document.getElementById('npc-available-quest-count');

    if (availableList && this.availableQuests.length > 0) {
      availableSection?.classList.remove('hidden');
      if (availableCount) availableCount.textContent = this.availableQuests.length;

      availableList.innerHTML = this.availableQuests.map(quest => `
        <div class="quest-item quest-available" data-quest-id="${quest.id}">
          <div class="quest-item-header">
            <span class="quest-indicator">!</span>
            <h4 class="quest-name ${quest.difficulty || 'normal'}">${quest.name}</h4>
            <span class="quest-difficulty-badge ${quest.difficulty || 'normal'}">${quest.difficulty || 'Normal'}</span>
          </div>
          <p class="quest-brief">${quest.brief || quest.description?.substring(0, 100) || ''}</p>
          <div class="quest-item-footer">
            <span class="quest-reward">Reward: ${quest.rewards?.summary || quest.reward || 'Unknown'}</span>
            <button class="btn btn-gold btn-sm" onclick="window.NPCUI.acceptQuest('${quest.id}')">
              Accept Quest
            </button>
          </div>
        </div>
      `).join('');
    } else {
      availableSection?.classList.add('hidden');
    }

    // Active quests with this NPC
    const activeSection = document.getElementById('npc-active-quests');
    const activeList = document.getElementById('npc-active-quests-list');
    const activeCount = document.getElementById('npc-active-quest-count');

    const relatedActiveQuests = this.activeQuests.filter(q =>
      q.relatedNPCs?.includes(this.currentNPC?.id) || q.giverNPC === this.currentNPC?.id
    );

    if (activeList && relatedActiveQuests.length > 0) {
      activeSection?.classList.remove('hidden');
      if (activeCount) activeCount.textContent = relatedActiveQuests.length;

      activeList.innerHTML = relatedActiveQuests.map(quest => {
        const progressPercent = quest.requiredObjectives
          ? Math.round((quest.completedObjectives || 0) / quest.requiredObjectives * 100)
          : 0;

        return `
          <div class="quest-item quest-active" data-quest-id="${quest.id}">
            <div class="quest-item-header">
              <span class="quest-indicator">-</span>
              <h4 class="quest-name">${quest.name}</h4>
            </div>
            <div class="quest-progress-bar">
              <div class="quest-progress-fill" style="width: ${progressPercent}%"></div>
            </div>
            <span class="quest-progress-text">${quest.completedObjectives || 0} / ${quest.requiredObjectives || '?'}</span>
          </div>
        `;
      }).join('');
    } else {
      activeSection?.classList.add('hidden');
    }

    // Turn-in quests
    const turninSection = document.getElementById('npc-turnin-quests');
    const turninList = document.getElementById('npc-turnin-quests-list');
    const turninCount = document.getElementById('npc-turnin-quest-count');

    const turnInQuests = this.activeQuests.filter(q => q.canTurnIn && q.turnInNPC === this.currentNPC?.id);

    if (turninList && turnInQuests.length > 0) {
      turninSection?.classList.remove('hidden');
      if (turninCount) turninCount.textContent = turnInQuests.length;

      turninList.innerHTML = turnInQuests.map(quest => `
        <div class="quest-item quest-turnin" data-quest-id="${quest.id}">
          <div class="quest-item-header">
            <span class="quest-indicator">?</span>
            <h4 class="quest-name">${quest.name}</h4>
          </div>
          <p class="quest-brief">Quest complete! Turn in to receive your rewards.</p>
          <div class="quest-item-footer">
            <span class="quest-reward">Reward: ${quest.rewards?.summary || quest.reward || 'Unknown'}</span>
            <button class="btn btn-gold btn-sm" onclick="window.NPCUI.turnInQuest('${quest.id}')">
              Turn In Quest
            </button>
          </div>
        </div>
      `).join('');
    } else {
      turninSection?.classList.add('hidden');
    }

    // Show/hide the entire quests container
    const hasAnyQuests = this.availableQuests.length > 0 ||
                         relatedActiveQuests.length > 0 ||
                         turnInQuests.length > 0;
    questsContainer.classList.toggle('hidden', !hasAnyQuests);
  }

  /**
   * Render daily interaction indicator.
   */
  _renderDailyInteraction() {
    const container = document.getElementById('npc-daily-interaction');
    const textEl = document.getElementById('npc-daily-text');

    if (!container || !textEl) return;

    if (this.hasInteractedToday) {
      container.classList.remove('hidden');
      textEl.textContent = 'You have already spoken with this NPC today.';
    } else {
      container.classList.add('hidden');
    }
  }

  // ─── Dialogue System ──────────────────────────────────────────────

  /**
   * Show the initial greeting dialogue based on reputation and quest state.
   */
  _showGreeting() {
    const greeting = this._getGreetingDialogue();

    if (greeting) {
      this.startDialogue(greeting);
    } else {
      // No greeting dialogue, show services/quests directly
      this.currentDialogue = '';
      this._renderDialogue();
    }
  }

  /**
   * Get a greeting dialogue string based on the NPC's state and player reputation.
   *
   * @returns {string|null} The greeting text, or null if no greeting
   */
  _getGreetingDialogue() {
    if (!this.currentNPC) return null;

    // Check for turn-in quests first (highest priority)
    const turnInQuests = this.activeQuests.filter(q => q.canTurnIn && q.turnInNPC === this.currentNPC?.id);
    if (turnInQuests.length > 0 && this.currentNPC.dialogue?.turnIn) {
      return this.currentNPC.dialogue.turnIn;
    }

    // Check for available quests
    if (this.availableQuests.length > 0 && this.currentNPC.dialogue?.questAvailable) {
      return this.currentNPC.dialogue.questAvailable;
    }

    // Check for reputation-based greetings
    if (this.currentNPC.dialogue?.greetings) {
      const greetings = this.currentNPC.dialogue.greetings;
      return greetings[this.reputation.tier] || greetings['neutral'] || null;
    }

    // Default greeting
    return this.currentNPC.dialogue?.default || null;
  }

  /**
   * Start a new dialogue with typewriter effect.
   *
   * @param {string} text - The dialogue text to display
   */
  startDialogue(text) {
    this.currentDialogue = text;
    this.typewriterIndex = 0;
    this.isTyping = true;

    // Hide response options while typing
    const responseOptions = document.getElementById('npc-response-options');
    if (responseOptions) responseOptions.classList.add('hidden');

    // Show cursor
    const cursorEl = document.getElementById('npc-typewriter-cursor');
    if (cursorEl) cursorEl.classList.remove('hidden');

    // Show skip hint
    const skipEl = document.getElementById('npc-dialogue-skip');
    if (skipEl) skipEl.classList.remove('hidden');

    // Start typewriter timer
    this._startTypewriter();
  }

  /**
   * Start the typewriter animation timer.
   * Adds one character every `typewriterSpeed` milliseconds.
   */
  _startTypewriter() {
    this._cleanupTypewriterTimer();

    this.typewriterTimer = setInterval(() => {
      if (this.typewriterIndex < this.currentDialogue.length) {
        this.typewriterIndex++;
        this._renderDialogue();
      } else {
        // Typing complete
        this.isTyping = false;
        this._cleanupTypewriterTimer();
        this._renderDialogue();
      }
    }, this.typewriterSpeed);
  }

  /**
   * Skip the typewriter effect and show the full text immediately.
   */
  skipTypewriter() {
    this.typewriterIndex = this.currentDialogue.length;
    this.isTyping = false;
    this._cleanupTypewriterTimer();
    this._renderDialogue();
  }

  /**
   * Advance the dialogue. If currently typing, skip to full text.
   * If finished typing, show response options or close if no more dialogue.
   */
  advanceDialogue() {
    if (this.isTyping) {
      this.skipTypewriter();
      return;
    }

    // If there's a dialogue queue, show the next line
    if (this.dialogueQueue.length > 0) {
      const nextLine = this.dialogueQueue.shift();
      this.startDialogue(nextLine);
      return;
    }

    // If there are response options, they're already rendered
    // If there are services or quests, they're already rendered
    // Nothing more to show - the player can interact with buttons
  }

  /**
   * Queue additional dialogue lines to be shown after the current one.
   *
   * @param {string[]} lines - Array of dialogue lines to queue
   */
  queueDialogue(lines) {
    if (Array.isArray(lines)) {
      this.dialogueQueue.push(...lines);
    } else if (typeof lines === 'string') {
      this.dialogueQueue.push(lines);
    }
  }

  /**
   * Render response options (dialogue choices) for the player.
   */
  _renderResponseOptions() {
    const container = document.getElementById('npc-response-options');
    if (!container) return;

    // Get response options from the current NPC's dialogue tree
    const options = this._getResponseOptions();

    if (options.length === 0) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    container.innerHTML = options.map((option, index) => `
      <button
        class="response-option ${option.class || ''}"
        onclick="window.NPCUI._selectResponse(${index})"
        ${option.disabled ? 'disabled' : ''}
      >
        ${option.text}
      </button>
    `).join('');
  }

  /**
   * Get response options based on the current NPC state.
   *
   * @returns {Array} Array of response option objects
   */
  _getResponseOptions() {
    if (!this.currentNPC) return [];

    const options = [];

    // Check for dialogue tree options
    if (this.currentNPC.dialogue?.options) {
      const dialogueOptions = this.currentNPC.dialogue.options;

      // Filter options based on conditions
      dialogueOptions.forEach(opt => {
        if (opt.condition && !this._checkCondition(opt.condition)) return;

        options.push({
          text: opt.text,
          action: opt.action,
          class: opt.class,
          disabled: opt.disabled || false,
          data: opt.data
        });
      });
    }

    // Add default "Goodbye" option if no other options exist
    if (options.length === 0) {
      options.push({
        text: 'Goodbye',
        action: 'close',
        class: 'response-goodbye'
      });
    }

    return options;
  }

  /**
   * Handle the player selecting a response option.
   *
   * @param {number} index - Index of the selected option
   */
  _selectResponse(index) {
    const options = this._getResponseOptions();
    const option = options[index];
    if (!option) return;

    switch (option.action) {
      case 'quest':
        if (option.data?.questId) {
          this.acceptQuest(option.data.questId);
        }
        break;
      case 'trade':
        this.useService({ type: 'vendor' });
        break;
      case 'craft':
        this.useService({ type: 'crafter' });
        break;
      case 'heal':
        this.useService({ type: 'healer' });
        break;
      case 'transport':
        this.useService({ type: 'transporter' });
        break;
      case 'close':
        this.close();
        return;
      case 'dialogue':
        if (option.data?.text) {
          this.startDialogue(option.data.text);
          if (option.data?.followUp) {
            this.queueDialogue(option.data.followUp);
          }
        }
        return;
    }

    // Show follow-up dialogue if available
    if (option.data?.followUpDialogue) {
      this.startDialogue(option.data.followUpDialogue);
    }
  }

  /**
   * Check if a condition is met for a dialogue option.
   *
   * @param {Object} condition - The condition to check
   * @returns {boolean} Whether the condition is met
   */
  _checkCondition(condition) {
    if (!condition) return true;

    if (condition.minLevel) {
      const playerLevel = window.GameState?.player?.level || 1;
      if (playerLevel < condition.minLevel) return false;
    }

    if (condition.minReputation) {
      if (this._isReputationBelow(condition.minReputation)) return false;
    }

    if (condition.questCompleted) {
      const completed = this.completedQuests.includes(condition.questCompleted);
      if (!completed) return false;
    }

    if (condition.questActive) {
      const active = this.activeQuests.some(q => q.id === condition.questActive);
      if (!active) return false;
    }

    if (condition.class) {
      const playerClass = window.GameState?.player?.classPrimary;
      if (playerClass !== condition.class) return false;
    }

    if (condition.custom && typeof condition.custom === 'function') {
      return condition.custom();
    }

    return true;
  }

  // ─── Quest Management ─────────────────────────────────────────────

  /**
   * Load quests associated with this NPC.
   * Separates into available, active, and completed categories.
   */
  _loadQuests() {
    if (!this.currentNPC) return;

    // Get quests from GameState
    const allQuests = window.GameState?.quests || [];
    const playerActiveQuests = window.GameState?.player?.activeQuests || [];
    const playerCompletedQuests = window.GameState?.player?.completedQuests || [];

    this.completedQuests = playerCompletedQuests;

    // Available quests: offered by this NPC and not yet accepted or completed
    this.availableQuests = (this.currentNPC.quests || []).filter(quest => {
      if (playerCompletedQuests.includes(quest.id)) return false;
      if (playerActiveQuests.includes(quest.id)) return false;
      if (quest.minLevel && (window.GameState?.player?.level || 1) < quest.minLevel) return false;
      if (quest.prerequisite && !playerCompletedQuests.includes(quest.prerequisite)) return false;
      return true;
    });

    // Active quests: accepted by player and related to this NPC
    this.activeQuests = allQuests.filter(quest => {
      if (!playerActiveQuests.includes(quest.id)) return false;
      if (quest.giverNPC === this.currentNPC?.id) return true;
      if (quest.turnInNPC === this.currentNPC?.id) return true;
      if (quest.relatedNPCs?.includes(this.currentNPC?.id)) return true;
      return false;
    });
  }

  /**
   * Accept a quest from this NPC.
   *
   * @param {string} questId - The ID of the quest to accept
   */
  async acceptQuest(questId) {
    const quest = this.availableQuests.find(q => q.id === questId);
    if (!quest) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Quest not found', 'error');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.acceptQuest) {
        result = await window.GameAPI.acceptQuest(questId);
      } else {
        throw new Error('GameAPI.acceptQuest not available');
      }

      if (result && result.success) {
        // Update local state
        if (window.GameState) {
          if (!window.GameState.player.activeQuests) {
            window.GameState.player.activeQuests = [];
          }
          window.GameState.player.activeQuests.push(questId);
        }

        // Move from available to active
        this.availableQuests = this.availableQuests.filter(q => q.id !== questId);
        this.activeQuests.push({
          ...quest,
          completedObjectives: 0,
          canTurnIn: false
        });

        // Show quest accepted dialogue
        const acceptedDialogue = this.currentNPC?.dialogue?.questAccepted ||
          `I entrust this task to you, ${window.GameState?.player?.name || 'adventurer'}. May fortune favor you.`;
        this.startDialogue(acceptedDialogue);

        // Update quest journal
        if (window.QuestUI && window.QuestUI.update) {
          window.QuestUI.update();
        }

        if (window.NotificationManager) {
          window.NotificationManager.show(`Quest accepted: ${quest.name}`, 'success');
        }

        this.render();
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to accept quest', 'error');
        }
      }
    } catch (error) {
      console.error('[NPCUI] Accept quest failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to accept quest: ' + error.message, 'error');
      }
    }
  }

  /**
   * Turn in a completed quest to this NPC.
   *
   * @param {string} questId - The ID of the quest to turn in
   */
  async turnInQuest(questId) {
    const quest = this.activeQuests.find(q => q.id === questId && q.canTurnIn);
    if (!quest) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Quest is not ready to turn in', 'error');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.turnInQuest) {
        result = await window.GameAPI.turnInQuest(questId);
      } else {
        throw new Error('GameAPI.turnInQuest not available');
      }

      if (result && result.success) {
        // Update local state
        if (window.GameState) {
          window.GameState.player.activeQuests = (window.GameState.player.activeQuests || []).filter(id => id !== questId);
          if (!window.GameState.player.completedQuests) {
            window.GameState.player.completedQuests = [];
          }
          window.GameState.player.completedQuests.push(questId);

          // Apply rewards
          if (result.rewards) {
            if (result.rewards.xp) window.GameState.player.xp += result.rewards.xp;
            if (result.rewards.gold) window.GameState.player.gold += result.rewards.gold;
            if (result.rewards.items) {
              result.rewards.items.forEach(item => window.GameState.addItemToInventory(item));
            }
          }
        }

        // Move from active to completed
        this.activeQuests = this.activeQuests.filter(q => q.id !== questId);
        this.completedQuests.push(questId);

        // Show quest completion dialogue
        const completionDialogue = this.currentNPC?.dialogue?.questCompleted ||
          'Well done! You have my gratitude and your reward.';
        this.startDialogue(completionDialogue);

        // Show reward screen
        if (result.rewards) {
          this._showRewardScreen(result.rewards);
        }

        // Update quest journal
        if (window.QuestUI && window.QuestUI.update) {
          window.QuestUI.update();
        }

        if (window.NotificationManager) {
          window.NotificationManager.show(`Quest completed: ${quest.name}`, 'success');
        }

        this.render();
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to turn in quest', 'error');
        }
      }
    } catch (error) {
      console.error('[NPCUI] Turn in quest failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to turn in quest: ' + error.message, 'error');
      }
    }
  }

  /**
   * Show a reward screen after completing a quest.
   *
   * @param {Object} rewards - The rewards object
   */
  _showRewardScreen(rewards) {
    // This could be expanded to show a dedicated reward popup
    const rewardParts = [];
    if (rewards.xp) rewardParts.push(`${rewards.xp} XP`);
    if (rewards.gold) rewardParts.push(`${rewards.gold} Gold`);
    if (rewards.items) rewardParts.push(`${rewards.items.length} Item(s)`);

    if (window.NotificationManager && rewardParts.length > 0) {
      window.NotificationManager.show(`Rewards: ${rewardParts.join(', ')}`, 'success');
    }
  }

  // ─── Services ─────────────────────────────────────────────────────

  /**
   * Use a service provided by this NPC.
   * Opens the appropriate panel (vendor, crafting, healer, etc.).
   *
   * @param {Object|number} service - The service object or index
   */
  useService(service) {
    if (typeof service === 'number') {
      service = this.availableServices[service];
    }
    if (!service) return;

    // Check reputation requirement
    if (service.minReputation && this._isReputationBelow(service.minReputation)) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`This service requires ${service.minReputation} reputation`, 'error');
      }
      return;
    }

    switch (service.type) {
      case 'vendor':
        if (window.VendorUI) {
          window.VendorUI.open({
            id: this.currentNPC?.id,
            name: this.currentNPC?.name,
            faction: this.currentNPC?.faction,
            portrait: this.currentNPC?.portrait,
            inventory: service.inventory || []
          });
        }
        break;

      case 'crafter':
        if (window.CraftingUI) {
          window.CraftingUI.open({
            npcId: this.currentNPC?.id,
            recipes: service.recipes || [],
            craftingType: service.craftingTypes || ['blacksmithing', 'tailoring']
          });
        }
        break;

      case 'healer':
        this._useHealerService(service);
        break;

      case 'transporter':
        this._useTransporterService(service);
        break;

      case 'trainer':
        if (window.SkillsUI) {
          window.SkillsUI.open({
            npcId: this.currentNPC?.id,
            skills: service.skills || []
          });
        }
        break;

      case 'banker':
        if (window.BankUI) {
          window.BankUI.open({
            npcId: this.currentNPC?.id
          });
        }
        break;

      case 'quest_giver':
        // Already handled through quest system
        break;

      default:
        if (window.NotificationManager) {
          window.NotificationManager.show(`Service "${service.type}" is not available`, 'warning');
        }
    }
  }

  /**
   * Use the healer service. Restores HP and MP, removes debuffs.
   *
   * @param {Object} service - The healer service config
   */
  async _useHealerService(service) {
    const player = window.GameState?.player;
    if (!player) return;

    const cost = service.cost || 0;
    const isFullHealth = player.hp >= player.maxHp && player.mana >= player.maxMana;

    if (cost > 0 && (player.gold || 0) < cost) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Healing costs ${cost} gold. You don't have enough.`, 'error');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.useHealer) {
        result = await window.GameAPI.useHealer({
          npcId: this.currentNPC?.id,
          cost: cost
        });
      } else {
        // Local healing
        result = { success: true };
      }

      if (result && result.success) {
        // Deduct cost
        if (cost > 0 && window.GameState) {
          window.GameState.player.gold -= cost;
        }

        // Restore HP and MP
        if (window.GameState) {
          window.GameState.player.hp = window.GameState.player.maxHp;
          window.GameState.player.mana = window.GameState.player.maxMana;
          window.GameState.player.debuffs = [];
        }

        // Show healing dialogue
        const healingDialogue = this.currentNPC?.dialogue?.healed ||
          'Your wounds are mended. Go forth with renewed strength.';
        this.startDialogue(healingDialogue);

        if (window.NotificationManager) {
          window.NotificationManager.show(isFullHealth ? 'Fully restored!' : 'Health and mana restored!', 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Healing failed', 'error');
        }
      }
    } catch (error) {
      console.error('[NPCUI] Healing failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Healing failed: ' + error.message, 'error');
      }
    }
  }

  /**
   * Use the transporter service. Shows available destinations.
   *
   * @param {Object} service - The transporter service config
   */
  _useTransporterService(service) {
    const destinations = service.destinations || [];
    if (destinations.length === 0) {
      if (window.NotificationManager) {
        window.NotificationManager.show('No destinations available', 'warning');
      }
      return;
    }

    // Show destination selection
    const dialogue = this.currentNPC?.dialogue?.transport ||
      'Where would you like to travel?';
    this.startDialogue(dialogue);

    // Add response options for each destination
    const options = destinations.map(dest => ({
      text: `${dest.name} (${dest.cost || 0} gold)`,
      action: 'dialogue',
      data: {
        text: `Traveling to ${dest.name}...`,
        followUp: ['Safe travels, adventurer.']
      },
      disabled: (dest.cost || 0) > (window.GameState?.player?.gold || 0),
      class: 'response-transport'
    }));

    options.push({
      text: 'Never mind',
      action: 'close',
      class: 'response-goodbye'
    });

    // Override response options
    const container = document.getElementById('npc-response-options');
    if (container) {
      container.classList.remove('hidden');
      container.innerHTML = options.map((option, index) => `
        <button
          class="response-option ${option.class || ''}"
          onclick="window.NPCUI._selectTransportDestination(${JSON.stringify(destinations[index]?.id || '').replace(/"/g, '&quot;')})"
          ${option.disabled ? 'disabled' : ''}
        >
          ${option.text}
        </button>
      `).join('');
    }
  }

  /**
   * Handle selecting a transport destination.
   *
   * @param {string} destinationId - The ID of the destination
   */
  async _selectTransportDestination(destinationId) {
    const service = this.availableServices.find(s => s.type === 'transporter');
    if (!service) return;

    const destination = service.destinations?.find(d => d.id === destinationId);
    if (!destination) return;

    const cost = destination.cost || 0;
    const playerGold = window.GameState?.player?.gold || 0;

    if (playerGold < cost) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Not enough gold for travel to ${destination.name}`, 'error');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.useTransporter) {
        result = await window.GameAPI.useTransporter({
          npcId: this.currentNPC?.id,
          destinationId: destinationId,
          cost: cost
        });
      } else {
        throw new Error('GameAPI.useTransporter not available');
      }

      if (result && result.success) {
        if (window.GameState) {
          window.GameState.player.gold -= cost;
          window.GameState.player.zone = destination.zone;
          window.GameState.player.x = destination.x || 0;
          window.GameState.player.y = destination.y || 0;
        }

        if (window.NotificationManager) {
          window.NotificationManager.show(`Traveled to ${destination.name}`, 'success');
        }

        this.close();

        // Trigger zone change in map system
        if (window.MapUI && window.MapUI.loadZone) {
          window.MapUI.loadZone(destination.zone);
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Travel failed', 'error');
        }
      }
    } catch (error) {
      console.error('[NPCUI] Transport failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Travel failed: ' + error.message, 'error');
      }
    }
  }

  // ─── Daily Interaction ────────────────────────────────────────────

  /**
   * Check if the player has already interacted with this NPC today.
   * Some NPCs have daily limits on interactions.
   */
  _checkDailyInteraction() {
    if (!this.currentNPC) return;

    const today = new Date().toDateString();
    this._dailyInteractionKey = `npc_interaction_${this.currentNPC.id}_${today}`;

    // Check localStorage for daily interaction flag
    try {
      this.hasInteractedToday = localStorage.getItem(this._dailyInteractionKey) === 'true';
    } catch (e) {
      this.hasInteractedToday = false;
    }

    // Mark as interacted
    if (!this.hasInteractedToday) {
      try {
        localStorage.setItem(this._dailyInteractionKey, 'true');
      } catch (e) {
        // Silently fail if localStorage is unavailable
      }
    }
  }

  // ─── Utility Methods ──────────────────────────────────────────────

  /**
   * Get an icon for a service type.
   *
   * @param {string} type - The service type
   * @returns {string} Unicode icon character
   */
  _getServiceIcon(type) {
    const icons = {
      vendor: '\u{1F6D2}',
      crafter: '\u{1F528}',
      healer: '\u{2764}\uFE0F',
      transporter: '\u{1F680}',
      trainer: '\u{1F4DA}',
      banker: '\u{1F3E6}',
      quest_giver: '\u{1F4DC}',
      innkeeper: '\u{1F3E0}',
      barber: '\u{2702}\uFE0F',
      transmogrifier: '\u{1F3AD}'
    };
    return icons[type] || '\u{1F4E6}';
  }

  /**
   * Get a human-readable label for a reputation tier.
   *
   * @param {string} tier
   * @returns {string}
   */
  _getTierLabel(tier) {
    const labels = {
      'hated': 'Hated',
      'hostile': 'Hostile',
      'unfriendly': 'Unfriendly',
      'neutral': 'Neutral',
      'friendly': 'Friendly',
      'honored': 'Honored',
      'revered': 'Revered',
      'exalted': 'Exalted'
    };
    return labels[tier] || 'Neutral';
  }

  /**
   * Check if the player's reputation is below the required tier.
   *
   * @param {string} requiredTier - The minimum required tier
   * @returns {boolean}
   */
  _isReputationBelow(requiredTier) {
    const tierOrder = ['hated', 'hostile', 'unfriendly', 'neutral', 'friendly', 'honored', 'revered', 'exalted'];
    const currentTierIndex = tierOrder.indexOf(this.reputation.tier);
    const requiredTierIndex = tierOrder.indexOf(requiredTier);

    return currentTierIndex < requiredTierIndex;
  }

  /**
   * Clean up the typewriter timer.
   */
  _cleanupTypewriterTimer() {
    if (this.typewriterTimer) {
      clearInterval(this.typewriterTimer);
      this.typewriterTimer = null;
    }
  }

  /**
   * Clean up all timers and event listeners.
   */
  _cleanupTimers() {
    this._cleanupTypewriterTimer();

    if (this._keyHandler) {
      document.removeEventListener('keydown', this._keyHandler);
    }
  }

  // ─── Cleanup ──────────────────────────────────────────────────────

  /**
   * Clean up all state and event listeners.
   */
  destroy() {
    this._cleanupTimers();
    this.close();
  }
}

// Export as global singleton
window.NPCUI = new NPCUI();
