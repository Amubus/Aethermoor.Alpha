/**
 * Aethermoor - Phase 3 Quest Journal UI
 * 
 * Full quest journal with active/completed/available tabs, objective tracking,
 * quest guide with monster/item info, waypoint integration, always-visible
 * objective tracker overlay, and quest progress management.
 * 
 * Integrates with: GameState, GameAPI, PanelManager, TooltipManager, NotificationManager
 */

class QuestJournal {
  constructor() {
    this.activeQuests = [];
    this.completedQuests = [];
    this.availableQuests = [];
    this.selectedQuest = null;
    this.activeTab = 'active';
    this.objectiveTracker = [];
    this._isInitialized = false;
    this._questDetailsCache = new Map();
    this._expandedGuides = new Set();
    this._trackerVisible = true;
    this._trackerPinned = true;
    this._lastUpdate = 0;
  }

  /**
   * Initialize the quest journal. Builds UI, binds events, loads quest data.
   * Also sets up the always-visible objective tracker overlay.
   */
  async init() {
    if (this._isInitialized) return;

    this._buildUI();
    this._bindEvents();

    try {
      await this._loadQuests();
    } catch (err) {
      console.error('[QuestJournal] Failed to load quest data:', err);
      this._showError('Failed to load quest data.');
    }

    this._isInitialized = true;
    this.render();
    this.updateObjectiveTracker();
  }

  /**
   * Build the quest journal DOM structure if it doesn't exist.
   * Creates tabs, quest list, detail panel, and tracker overlay.
   */
  _buildUI() {
    this._ensureContainer('quest-journal-tabs', 'quest-tabs');
    this._ensureContainer('quest-list-container', 'quest-list');
    this._ensureContainer('quest-detail-container', 'quest-detail');
    this._ensureContainer('objective-tracker', 'objective-tracker');
  }

  /**
   * Ensure a container element exists, creating it if needed.
   */
  _ensureContainer(id, className) {
    if (!document.getElementById(id)) {
      const el = document.createElement('div');
      el.id = id;
      el.className = className;
      document.body.appendChild(el);
    }
  }

  /**
   * Bind all event listeners for tabs, quest selection, buttons, etc.
   */
  _bindEvents() {
    this._bindTabs();
    this._bindQuestList();
    this._bindDetailButtons();
    this._bindTrackerEvents();

    if (window.GameState) {
      window.GameState.on('quest.update', (data) => this._onQuestUpdate(data));
      window.GameState.on('quest.complete', (data) => this._onQuestComplete(data));
      window.GameState.on('quest.accept', (data) => this._onQuestAccept(data));
    }
  }

  /**
   * Bind tab switching buttons.
   */
  _bindTabs() {
    const tabsContainer = document.getElementById('quest-tabs');
    if (!tabsContainer) return;

    const tabs = [
      { id: 'active', label: 'Active', icon: '!' },
      { id: 'completed', label: 'Completed', icon: '✓' },
      { id: 'available', label: 'Available', icon: '?' }
    ];

    tabsContainer.innerHTML = tabs.map(tab => `
      <button class="quest-tab-btn ${tab.id === this.activeTab ? 'active' : ''}" data-tab="${tab.id}">
        <span class="tab-icon">${tab.icon}</span>
        <span class="tab-label">${tab.label}</span>
        <span class="tab-count" data-count="${tab.id}"></span>
      </button>
    `).join('');

    tabsContainer.querySelectorAll('.quest-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._switchTab(btn.dataset.tab);
      });
    });
  }

  /**
   * Bind click events on quest list items.
   */
  _bindQuestList() {
    const list = document.getElementById('quest-list');
    if (!list) return;

    list.addEventListener('click', (e) => {
      const item = e.target.closest('.quest-item');
      if (!item) return;

      const questId = item.dataset.questId;
      if (questId) {
        this.selectQuest(questId);
      }
    });
  }

  /**
   * Bind buttons in the quest detail panel (turn in, set waypoint, etc.).
   */
  _bindDetailButtons() {
    const detail = document.getElementById('quest-detail');
    if (!detail) return;

    detail.addEventListener('click', (e) => {
      const turnInBtn = e.target.closest('.quest-turn-in-btn');
      if (turnInBtn) {
        this.turnInQuest(turnInBtn.dataset.questId);
        return;
      }

      const waypointBtn = e.target.closest('.quest-waypoint-btn');
      if (waypointBtn) {
        this.setWaypoint(waypointBtn.dataset.questId);
        return;
      }

      const abandonBtn = e.target.closest('.quest-abandon-btn');
      if (abandonBtn) {
        this.abandonQuest(abandonBtn.dataset.questId);
        return;
      }

      const guideToggle = e.target.closest('.quest-guide-toggle');
      if (guideToggle) {
        this._toggleGuide(guideToggle.dataset.questId);
        return;
      }

      const monsterInfo = e.target.closest('.monster-info-link');
      if (monsterInfo) {
        this._showMonsterInfo(monsterInfo.dataset.monsterId);
        return;
      }

      const itemInfo = e.target.closest('.item-info-link');
      if (itemInfo) {
        this._showItemInfo(itemInfo.dataset.itemId);
        return;
      }
    });
  }

  /**
   * Bind events for the objective tracker overlay.
   */
  _bindTrackerEvents() {
    const tracker = document.getElementById('objective-tracker');
    if (!tracker) return;

    tracker.addEventListener('click', (e) => {
      const questBtn = e.target.closest('.tracker-quest-btn');
      if (questBtn) {
        this.selectQuest(questBtn.dataset.questId);
        if (window.PanelManager) {
          window.PanelManager.open('quests');
        }
        return;
      }

      const trackerWaypoint = e.target.closest('.tracker-waypoint-btn');
      if (trackerWaypoint) {
        this.setWaypoint(trackerWaypoint.dataset.questId);
        return;
      }

      const trackerCollapse = e.target.closest('.tracker-collapse-btn');
      if (trackerCollapse) {
        this._toggleTrackerQuest(trackerCollapse.dataset.questId);
        return;
      }

      const trackerHide = e.target.closest('.tracker-hide-btn');
      if (trackerHide) {
        this._toggleTrackerVisibility();
        return;
      }

      const trackerPin = e.target.closest('.tracker-pin-btn');
      if (trackerPin) {
        this._toggleTrackerPin();
        return;
      }
    });
  }

  /**
   * Load all quest data from the server. Falls back to GameState.
   */
  async _loadQuests() {
    let data = null;

    if (window.GameAPI) {
      try {
        data = await window.GameAPI.getQuests();
      } catch (err) {
        console.warn('[QuestJournal] GameAPI.getQuests failed:', err);
      }
    }

    if (!data && window.GameState?.player?.quests) {
      data = window.GameState.player.quests;
    }

    if (!data) {
      data = { active: [], completed: [], available: [] };
    }

    this.activeQuests = data.active || [];
    this.completedQuests = data.completed || [];
    this.availableQuests = data.available || [];

    this._buildQuestDetailsCache();
    this._updateTabCounts();
  }

  /**
   * Build a cache of quest details for fast lookups.
   */
  _buildQuestDetailsCache() {
    this._questDetailsCache.clear();
    const allQuests = [...this.activeQuests, ...this.completedQuests, ...this.availableQuests];
    for (const quest of allQuests) {
      this._questDetailsCache.set(quest.id, quest);
    }
  }

  /**
   * Update the quest count badges on each tab.
   */
  _updateTabCounts() {
    const activeCount = document.querySelector('[data-count="active"]');
    const completedCount = document.querySelector('[data-count="completed"]');
    const availableCount = document.querySelector('[data-count="available"]');

    if (activeCount) activeCount.textContent = this.activeQuests.length;
    if (completedCount) completedCount.textContent = this.completedQuests.length;
    if (availableCount) availableCount.textContent = this.availableQuests.length;
  }

  /**
   * Switch the active tab and re-render.
   */
  _switchTab(tabId) {
    this.activeTab = tabId;

    document.querySelectorAll('.quest-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    this.selectedQuest = null;
    this.render();
  }

  // ============================================================
  // Rendering
  // ============================================================

  /**
   * Main render function. Updates quest list, detail panel, and tab counts.
   */
  render() {
    this._renderQuestList();
    this._renderQuestDetail();
    this._updateTabCounts();
  }

  /**
   * Render the quest list based on the active tab.
   */
  _renderQuestList() {
    const list = document.getElementById('quest-list');
    if (!list) return;

    let quests;
    switch (this.activeTab) {
      case 'active':
        quests = this.activeQuests;
        break;
      case 'completed':
        quests = this.completedQuests;
        break;
      case 'available':
        quests = this.availableQuests;
        break;
      default:
        quests = [];
    }

    if (quests.length === 0) {
      const messages = {
        active: 'No active quests. Explore the world to find quests!',
        completed: 'No completed quests yet.',
        available: 'No available quests right now.'
      };
      list.innerHTML = `<div class="quest-empty">${messages[this.activeTab] || 'No quests.'}</div>`;
      return;
    }

    list.innerHTML = quests.map(quest => {
      const isSelected = this.selectedQuest?.id === quest.id;
      const progress = this._getQuestProgress(quest);
      const isComplete = progress.current >= progress.required && progress.required > 0;
      const isTurnInReady = this.activeTab === 'active' && isComplete && quest.turnInNpc;

      return `
        <div class="quest-item ${isSelected ? 'selected' : ''} ${isTurnInReady ? 'turn-in-ready' : ''}" data-quest-id="${quest.id}">
          <div class="quest-item-header">
            <span class="quest-item-title">${quest.title}</span>
            ${quest.level ? `<span class="quest-item-level">Lv.${quest.level}</span>` : ''}
            ${quest.type ? `<span class="quest-item-type">${quest.type}</span>` : ''}
            ${isTurnInReady ? '<span class="quest-turn-in-badge">!</span>' : ''}
          </div>
          <div class="quest-item-desc">${quest.description ? quest.description.substring(0, 100) + (quest.description.length > 100 ? '...' : '') : ''}</div>
          <div class="quest-item-progress">
            <div class="quest-progress-bar">
              <div class="quest-progress-fill" style="width: ${progress.required > 0 ? Math.min(100, (progress.current / progress.required) * 100) : 0}%"></div>
            </div>
            <span class="quest-progress-text">${progress.current}/${progress.required}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Render the selected quest's detail panel.
   */
  _renderQuestDetail() {
    const detail = document.getElementById('quest-detail');
    if (!detail) return;

    if (!this.selectedQuest) {
      detail.innerHTML = '<div class="quest-detail-empty">Select a quest to view details</div>';
      detail.classList.add('hidden');
      return;
    }

    detail.classList.remove('hidden');
    const quest = this.selectedQuest;
    const progress = this._getQuestProgress(quest);
    const isComplete = progress.current >= progress.required && progress.required > 0;
    const isTurnInReady = isComplete && quest.turnInNpc;
    const isGuideExpanded = this._expandedGuides.has(quest.id);

    let html = `
      <div class="quest-detail-header">
        <h3 class="quest-detail-title">${quest.title}</h3>
        ${quest.level ? `<span class="quest-detail-level">Level ${quest.level}</span>` : ''}
        ${quest.type ? `<span class="quest-detail-type">${quest.type}</span>` : ''}
        ${quest.reward ? `<div class="quest-detail-reward">Reward: ${quest.reward}</div>` : ''}
        ${quest.xpReward ? `<div class="quest-detail-xp">XP: ${quest.xpReward}</div>` : ''}
      </div>
    `;

    if (quest.description) {
      html += `<div class="quest-detail-description">${quest.description}</div>`;
    }

    if (quest.objectives && quest.objectives.length > 0) {
      html += `<div class="quest-detail-objectives"><h4>Objectives</h4>`;
      for (let i = 0; i < quest.objectives.length; i++) {
        const obj = quest.objectives[i];
        const objComplete = obj.complete || (obj.current >= obj.required);
        const objProgress = obj.current !== undefined ? `${obj.current}/${obj.required}` : '';

        html += `
          <div class="quest-objective ${objComplete ? 'complete' : ''}">
            <span class="objective-check">${objComplete ? '✓' : '○'}</span>
            <span class="objective-text">${obj.text}</span>
            ${objProgress ? `<span class="objective-progress">${objProgress}</span>` : ''}
            ${obj.location ? `<span class="objective-location">📍 ${obj.location}</span>` : ''}
          </div>
        `;
      }
      html += `</div>`;
    }

    if (quest.monsters && quest.monsters.length > 0) {
      html += `<div class="quest-detail-monsters"><h4>Target Monsters</h4>`;
      for (const monster of quest.monsters) {
        html += `
          <div class="monster-entry">
            <span class="monster-info-link" data-monster-id="${monster.id}">${monster.name}</span>
            <span class="monster-count">${monster.killed || 0}/${monster.required || '?'}</span>
          </div>
        `;
      }
      html += `</div>`;
    }

    if (quest.items && quest.items.length > 0) {
      html += `<div class quest-detail-items"><h4>Required Items</h4>`;
      for (const item of quest.items) {
        html += `
          <div class="item-entry">
            <span class="item-info-link" data-item-id="${item.id}">${item.name}</span>
            <span class="item-count">${item.collected || 0}/${item.required || '?'}</span>
          </div>
        `;
      }
      html += `</div>`;
    }

    if (quest.guide || quest.monsters || quest.items || quest.locationHint) {
      html += `
        <div class="quest-guide-section">
          <button class="quest-guide-toggle" data-quest-id="${quest.id}">
            ${isGuideExpanded ? '▼' : '▶'} Guide & Hints
          </button>
          ${isGuideExpanded ? this._renderGuideContent(quest) : ''}
        </div>
      `;
    }

    html += `<div class="quest-detail-actions">`;

    if (isTurnInReady) {
      html += `<button class="btn btn-gold quest-turn-in-btn" data-quest-id="${quest.id}">Turn In Quest</button>`;
    }

    if (quest.locationHint || quest.objectives?.some(o => o.location)) {
      html += `<button class="btn btn-purple quest-waypoint-btn" data-quest-id="${quest.id}">Set Waypoint</button>`;
    }

    if (this.activeTab === 'active' && !isTurnInReady) {
      html += `<button class="btn btn-grey quest-abandon-btn" data-quest-id="${quest.id}">Abandon Quest</button>`;
    }

    html += `</div>`;

    detail.innerHTML = html;
  }

  /**
   * Render the guide content for a quest (monster info, item info, map hints).
   */
  _renderGuideContent(quest) {
    let html = '<div class="guide-content">';

    if (quest.guide) {
      html += `<div class="guide-text">${quest.guide}</div>`;
    }

    if (quest.locationHint) {
      html += `<div class="guide-location"><strong>Location:</strong> ${quest.locationHint}</div>`;
    }

    if (quest.monsters && quest.monsters.length > 0) {
      html += `<div class="guide-monsters"><h5>Monster Info</h5>`;
      for (const monster of quest.monsters) {
        html += `
          <div class="guide-monster">
            <strong>${monster.name}</strong>
            ${monster.level ? ` (Level ${monster.level})` : ''}
            ${monster.location ? ` — Found in: ${monster.location}` : ''}
            ${monster.weakness ? ` — Weakness: ${monster.weakness}` : ''}
            ${monster.tips ? `<br><em>Tips: ${monster.tips}</em>` : ''}
          </div>
        `;
      }
      html += `</div>`;
    }

    if (quest.items && quest.items.length > 0) {
      html += `<div class="guide-items"><h5>Item Info</h5>`;
      for (const item of quest.items) {
        html += `
          <div class="guide-item">
            <strong>${item.name}</strong>
            ${item.description ? ` — ${item.description}` : ''}
            ${item.howToFind ? `<br><em>How to find: ${item.howToFind}</em>` : ''}
          </div>
        `;
      }
      html += `</div>`;
    }

    html += '</div>';
    return html;
  }

  // ============================================================
  // Quest Actions
  // ============================================================

  /**
   * Select a quest to view its details.
   */
  selectQuest(questId) {
    const quest = this._questDetailsCache.get(questId);
    if (!quest) {
      console.warn('[QuestJournal] Quest not found:', questId);
      return;
    }

    this.selectedQuest = quest;
    this.render();
  }

  /**
   * Accept a quest from the available list.
   */
  async acceptQuest(questId) {
    const quest = this.availableQuests.find(q => q.id === questId);
    if (!quest) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Quest not found.', 'warning');
      }
      return;
    }

    if (window.GameAPI) {
      try {
        const result = await window.GameAPI.acceptQuest({ questId });
        if (result) {
          this.addActiveQuest(result.quest || quest);
          this.availableQuests = this.availableQuests.filter(q => q.id !== questId);
          this._buildQuestDetailsCache();
          this.render();
          this.updateObjectiveTracker();

          if (window.NotificationManager) {
            window.NotificationManager.show(`Quest accepted: ${quest.title}`, 'success');
          }
        }
      } catch (err) {
        console.error('[QuestJournal] Failed to accept quest:', err);
        if (window.NotificationManager) {
          window.NotificationManager.show(`Failed to accept quest: ${err.message}`, 'error');
        }
      }
    } else {
      this.addActiveQuest(quest);
      this.availableQuests = this.availableQuests.filter(q => q.id !== questId);
      this._buildQuestDetailsCache();
      this.render();
      this.updateObjectiveTracker();
    }
  }

  /**
   * Turn in a completed quest to receive rewards.
   */
  async turnInQuest(questId) {
    const quest = this.activeQuests.find(q => q.id === questId);
    if (!quest) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Quest not found.', 'warning');
      }
      return;
    }

    const progress = this._getQuestProgress(quest);
    if (progress.current < progress.required) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Quest objectives are not complete.', 'warning');
      }
      return;
    }

    if (window.GameAPI) {
      try {
        const result = await window.GameAPI.turnInQuest({ questId });
        if (result) {
          this._completeQuest(quest, result);
        }
      } catch (err) {
        console.error('[QuestJournal] Failed to turn in quest:', err);
        if (window.NotificationManager) {
          window.NotificationManager.show(`Failed to turn in quest: ${err.message}`, 'error');
        }
      }
    } else {
      this._completeQuest(quest);
    }
  }

  /**
   * Mark a quest as completed, move it to the completed list, show rewards.
   */
  _completeQuest(quest, serverData = null) {
    this.activeQuests = this.activeQuests.filter(q => q.id !== quest.id);

    const completedQuest = {
      ...quest,
      completedAt: Date.now(),
      rewards: serverData?.rewards || quest.rewards || []
    };

    this.completedQuests.push(completedQuest);
    this._questDetailsCache.set(quest.id, completedQuest);

    if (this.selectedQuest?.id === quest.id) {
      this.selectedQuest = completedQuest;
    }

    this._removeFromTracker(quest.id);
    this._updateTabCounts();
    this.render();
    this.updateObjectiveTracker();

    if (window.NotificationManager) {
      const rewardText = completedQuest.rewards.length > 0
        ? `Rewards: ${completedQuest.rewards.join(', ')}`
        : 'Quest completed!';
      window.NotificationManager.show(`Quest Complete: ${quest.title} — ${rewardText}`, 'success');
    }
  }

  /**
   * Abandon an active quest.
   */
  async abandonQuest(questId) {
    const quest = this.activeQuests.find(q => q.id === questId);
    if (!quest) return;

    if (window.GameAPI) {
      try {
        await window.GameAPI.abandonQuest({ questId });
      } catch (err) {
        console.error('[QuestJournal] Failed to abandon quest:', err);
        if (window.NotificationManager) {
          window.NotificationManager.show(`Failed to abandon quest: ${err.message}`, 'error');
        }
        return;
      }
    }

    this.activeQuests = this.activeQuests.filter(q => q.id !== questId);
    this._questDetailsCache.delete(quest.id);

    if (this.selectedQuest?.id === questId) {
      this.selectedQuest = null;
    }

    this._removeFromTracker(questId);
    this._updateTabCounts();
    this.render();
    this.updateObjectiveTracker();

    if (window.NotificationManager) {
      window.NotificationManager.show(`Quest abandoned: ${quest.title}`, 'info');
    }
  }

  /**
   * Set a waypoint to the quest's objective location.
   * Delegates to the Navigation system.
   */
  setWaypoint(questId) {
    const quest = this._questDetailsCache.get(questId);
    if (!quest) return;

    let targetLocation = null;

    if (quest.locationHint) {
      targetLocation = quest.locationHint;
    } else if (quest.objectives) {
      const incompleteObj = quest.objectives.find(o => !o.complete && o.location);
      if (incompleteObj) {
        targetLocation = incompleteObj.location;
      }
    }

    if (!targetLocation && quest.zoneId) {
      targetLocation = quest.zoneId;
    }

    if (!targetLocation) {
      if (window.NotificationManager) {
        window.NotificationManager.show('No waypoint location available for this quest.', 'warning');
      }
      return;
    }

    if (window.Navigation) {
      window.Navigation.setWaypoint(targetLocation, quest.title);
    } else if (window.GameAPI) {
      window.GameAPI.setWaypoint({ location: targetLocation, label: quest.title });
    }

    if (window.NotificationManager) {
      window.NotificationManager.show(`Waypoint set: ${quest.title}`, 'info');
    }
  }

  // ============================================================
  // Objective Tracking
  // ============================================================

  /**
   * Update a specific objective's progress.
   */
  updateObjective(questId, objectiveIndex, current, required) {
    const quest = this.activeQuests.find(q => q.id === questId);
    if (!quest || !quest.objectives || !quest.objectives[objectiveIndex]) return;

    const obj = quest.objectives[objectiveIndex];
    obj.current = current;
    obj.required = required;
    obj.complete = current >= required;

    this._questDetailsCache.set(questId, quest);

    if (this.selectedQuest?.id === questId) {
      this.render();
    }

    this.updateObjectiveTracker();

    if (obj.complete && window.NotificationManager) {
      window.NotificationManager.show(`Objective complete: ${obj.text}`, 'success');
    }

    const progress = this._getQuestProgress(quest);
    if (progress.current >= progress.required && progress.required > 0) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Quest ready to turn in: ${quest.title}`, 'success');
      }
    }
  }

  /**
   * Update the always-visible objective tracker overlay.
   * Shows quest name, objective text, progress, and action buttons.
   */
  updateObjectiveTracker() {
    const tracker = document.getElementById('objective-tracker');
    if (!tracker) return;

    if (!this._trackerVisible) {
      tracker.classList.add('hidden');
      return;
    }

    tracker.classList.remove('hidden');

    if (this.activeQuests.length === 0) {
      tracker.innerHTML = `
        <div class="tracker-header">
          <span>Objective Tracker</span>
          <div class="tracker-controls">
            <button class="tracker-hide-btn" title="Hide Tracker">✕</button>
          </div>
        </div>
        <div class="tracker-empty">No active objectives</div>
      `;
      return;
    }

    let html = `
      <div class="tracker-header">
        <span>Objective Tracker (${this.activeQuests.length})</span>
        <div class="tracker-controls">
          <button class="tracker-pin-btn" title="${this._trackerPinned ? 'Unpin' : 'Pin'}">${this._trackerPinned ? '📌' : '📍'}</button>
          <button class="tracker-hide-btn" title="Hide Tracker">✕</button>
        </div>
      </div>
    `;

    for (const quest of this.activeQuests) {
      const isCollapsed = this._trackerCollapsed?.has(quest.id);
      const progress = this._getQuestProgress(quest);
      const isComplete = progress.current >= progress.required && progress.required > 0;

      html += `
        <div class="tracker-quest ${isComplete ? 'tracker-complete' : ''}" data-quest-id="${quest.id}">
          <div class="tracker-quest-header">
            <button class="tracker-collapse-btn" data-quest-id="${quest.id}">${isCollapsed ? '▶' : '▼'}</button>
            <button class="tracker-quest-btn" data-quest-id="${quest.id}">${quest.title}</button>
            ${isComplete ? '<span class="tracker-complete-badge">!</span>' : ''}
            <button class="tracker-waypoint-btn" data-quest-id="${quest.id}" title="Set Waypoint">📍</button>
          </div>
      `;

      if (!isCollapsed && quest.objectives) {
        for (const obj of quest.objectives) {
          const objComplete = obj.complete || (obj.current >= obj.required);
          const objProgress = obj.current !== undefined ? `${obj.current}/${obj.required}` : '';

          html += `
            <div class="tracker-objective ${objComplete ? 'tracker-obj-complete' : ''}">
              <span class="tracker-obj-check">${objComplete ? '✓' : '○'}</span>
              <span class="tracker-obj-text">${obj.text}</span>
              ${objProgress ? `<span class="tracker-obj-progress">${objProgress}</span>` : ''}
            </div>
          `;
        }
      }

      html += '</div>';
    }

    tracker.innerHTML = html;
  }

  /**
   * Toggle the visibility of the objective tracker.
   */
  _toggleTrackerVisibility() {
    this._trackerVisible = !this._trackerVisible;
    this.updateObjectiveTracker();
  }

  /**
   * Toggle whether the tracker is pinned (stays visible) or auto-hides.
   */
  _toggleTrackerPin() {
    this._trackerPinned = !this._trackerPinned;
    this.updateObjectiveTracker();
  }

  /**
   * Toggle collapse/expand of a specific quest in the tracker.
   */
  _toggleTrackerQuest(questId) {
    if (!this._trackerCollapsed) {
      this._trackerCollapsed = new Set();
    }

    if (this._trackerCollapsed.has(questId)) {
      this._trackerCollapsed.delete(questId);
    } else {
      this._trackerCollapsed.add(questId);
    }

    this.updateObjectiveTracker();
  }

  /**
   * Remove a quest from the objective tracker.
   */
  _removeFromTracker(questId) {
    this.activeQuests = this.activeQuests.filter(q => q.id !== questId);
    if (this._trackerCollapsed) {
      this._trackerCollapsed.delete(questId);
    }
    this.updateObjectiveTracker();
  }

  // ============================================================
  // Guide
  // ============================================================

  /**
   * Toggle the guide/hints section for a quest.
   */
  _toggleGuide(questId) {
    if (this._expandedGuides.has(questId)) {
      this._expandedGuides.delete(questId);
    } else {
      this._expandedGuides.add(questId);
    }
    this._renderQuestDetail();
  }

  /**
   * Show monster info in a tooltip.
   */
  _showMonsterInfo(monsterId) {
    if (!window.TooltipManager) return;

    const quest = this.selectedQuest;
    if (!quest || !quest.monsters) return;

    const monster = quest.monsters.find(m => m.id === monsterId);
    if (!monster) return;

    const lines = [
      { text: monster.name, color: '#ff6347', bold: true },
      { text: `Level: ${monster.level || '???'}`, color: '#c0b0d0' },
    ];

    if (monster.location) {
      lines.push({ text: `Location: ${monster.location}`, color: '#a090b0' });
    }
    if (monster.weakness) {
      lines.push({ text: `Weakness: ${monster.weakness}`, color: '#64c896' });
    }
    if (monster.resistances) {
      lines.push({ text: `Resistances: ${monster.resistances}`, color: '#ff8c00' });
    }
    if (monster.tips) {
      lines.push({ text: '─'.repeat(20), color: '#666' });
      lines.push({ text: monster.tips, color: '#a090b0', italic: true });
    }

    window.TooltipManager.show(lines);
  }

  /**
   * Show item info in a tooltip.
   */
  _showItemInfo(itemId) {
    if (!window.TooltipManager) return;

    const quest = this.selectedQuest;
    if (!quest || !quest.items) return;

    const item = quest.items.find(i => i.id === itemId);
    if (!item) return;

    const lines = [
      { text: item.name, color: '#ffd700', bold: true },
    ];

    if (item.description) {
      lines.push({ text: item.description, color: '#a090b0', italic: true });
    }
    if (item.howToFind) {
      lines.push({ text: '─'.repeat(20), color: '#666' });
      lines.push({ text: `How to find: ${item.howToFind}`, color: '#64c896' });
    }
    if (item.dropLocation) {
      lines.push({ text: `Drops from: ${item.dropLocation}`, color: '#a090b0' });
    }

    window.TooltipManager.show(lines);
  }

  // ============================================================
  // Quest Management
  // ============================================================

  /**
   * Add a quest to the active list and update the tracker.
   */
  addActiveQuest(quest) {
    if (!this.activeQuests.find(q => q.id === quest.id)) {
      this.activeQuests.push(quest);
      this._questDetailsCache.set(quest.id, quest);
      this._updateTabCounts();
      this.updateObjectiveTracker();
    }
  }

  /**
   * Remove a quest from the active list.
   */
  removeActiveQuest(questId) {
    this.activeQuests = this.activeQuests.filter(q => q.id !== questId);
    this._questDetailsCache.delete(questId);
    this._updateTabCounts();
    this.updateObjectiveTracker();
  }

  /**
   * Calculate progress for a quest based on its objectives.
   * Returns { current, required } totals.
   */
  _getQuestProgress(quest) {
    if (!quest.objectives || quest.objectives.length === 0) {
      return { current: 0, required: 0 };
    }

    let current = 0;
    let required = 0;

    for (const obj of quest.objectives) {
      if (obj.complete) {
        current += obj.required || 1;
        required += obj.required || 1;
      } else if (obj.current !== undefined && obj.required !== undefined) {
        current += obj.current;
        required += obj.required;
      } else {
        required += 1;
      }
    }

    return { current, required };
  }

  // ============================================================
  // Event Handlers
  // ============================================================

  /**
   * Handle quest update events from GameState.
   */
  _onQuestUpdate(data) {
    if (!data || !data.questId) return;

    const quest = this.activeQuests.find(q => q.id === data.questId);
    if (!quest) return;

    if (data.objectiveIndex !== undefined) {
      this.updateObjective(data.questId, data.objectiveIndex, data.current, data.required);
    }
  }

  /**
   * Handle quest completion events from GameState.
   */
  _onQuestComplete(data) {
    if (!data || !data.questId) return;

    const quest = this.activeQuests.find(q => q.id === data.questId);
    if (quest) {
      this._completeQuest(quest, data);
    }
  }

  /**
   * Handle quest acceptance events from GameState.
   */
  _onQuestAccept(data) {
    if (!data || !data.quest) return;
    this.addActiveQuest(data.quest);
    this.render();
  }

  // ============================================================
  // State & Helpers
  // ============================================================

  /**
   * Get the full quest state for saving/serialization.
   */
  getState() {
    return {
      active: this.activeQuests,
      completed: this.completedQuests,
      available: this.availableQuests
    };
  }

  /**
   * Show an error message in the quest panel.
   */
  _showError(message) {
    const container = document.getElementById('quest-list');
    if (container) {
      container.innerHTML = `<div class="quest-error">${message}</div>`;
    } else if (window.NotificationManager) {
      window.NotificationManager.show(message, 'error');
    }
  }

  /**
   * Destroy the quest journal UI and unbind events.
   */
  destroy() {
    this._isInitialized = false;
    this.selectedQuest = null;
    this._expandedGuides.clear();
    this._questDetailsCache.clear();
  }
}

window.QuestJournal = new QuestJournal();
