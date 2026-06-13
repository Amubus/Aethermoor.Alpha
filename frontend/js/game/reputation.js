/**
 * Aethermoor - Reputation UI System
 * Reputation panel with factions, standing tiers, progress, and vendor access.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class ReputationUI {
  constructor() {
    this.factions = [];
    this.selectedFaction = null;
    this.container = null;
    this.tiers = [
      { id: 'hated', name: 'Hated', minPoints: -36000, color: '#ff4444', icon: '\u2764\uFE0F\u200D\U0001F525' },
      { id: 'hostile', name: 'Hostile', minPoints: -12000, color: '#ff6644', icon: '\u2694\uFE0F' },
      { id: 'unfriendly', name: 'Unfriendly', minPoints: -3000, color: '#ff8844', icon: '\U0001F620' },
      { id: 'neutral', name: 'Neutral', minPoints: 0, color: '#aaaaaa', icon: '\U0001F610' },
      { id: 'friendly', name: 'Friendly', minPoints: 3000, color: '#44aaff', icon: '\U0001F60A' },
      { id: 'honored', name: 'Honored', minPoints: 9000, color: '#44ff44', icon: '\U0001F91D' },
      { id: 'revered', name: 'Revered', minPoints: 21000, color: '#aa44ff', icon: '\U0001F451' },
      { id: 'exalted', name: 'Exalted', minPoints: 42000, color: '#ffaa00', icon: '\U0001F31F' }
    ];
  }

  init() {
    this.container = document.getElementById('reputation-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'reputation-panel';
      this.container.className = 'panel reputation-panel';
      document.body.appendChild(this.container);
    }

    this._buildFactionList();
    this._buildFactionDetail();
    this._buildVendorAccessDisplay();
    this._buildRepGainHints();
    this._bindEvents();
    this._loadReputation();
  }

  _buildFactionList() {
    const section = document.createElement('div');
    section.id = 'reputation-faction-list-section';
    section.className = 'reputation-faction-list-section';
    section.innerHTML = `
      <div class="faction-list-header">
        <h3>Factions</h3>
        <div class="faction-list-filters">
          <select id="rep-faction-filter" class="form-select">
            <option value="all">All Factions</option>
            <option value="available">Available</option>
            <option value="locked">Locked</option>
          </select>
        </div>
      </div>
      <div id="reputation-faction-list" class="reputation-faction-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildFactionDetail() {
    const section = document.createElement('div');
    section.id = 'reputation-detail-section';
    section.className = 'reputation-detail-section hidden';
    section.innerHTML = `
      <div class="detail-header">
        <button id="rep-back-btn" class="btn btn-small">&larr; Back</button>
      </div>
      <div id="reputation-faction-detail" class="reputation-faction-detail"></div>
    `;
    this.container.appendChild(section);
  }

  _buildVendorAccessDisplay() {
    const section = document.createElement('div');
    section.id = 'reputation-vendor-section';
    section.className = 'reputation-vendor-section hidden';
    section.innerHTML = `
      <h3>Vendor Access</h3>
      <div id="reputation-vendor-list" class="reputation-vendor-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildRepGainHints() {
    const section = document.createElement('div');
    section.id = 'reputation-hints-section';
    section.className = 'reputation-hints-section hidden';
    section.innerHTML = `
      <h3>How to Gain Reputation</h3>
      <div id="reputation-gain-methods" class="reputation-gain-methods"></div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    const backBtn = document.getElementById('rep-back-btn');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        this.selectedFaction = null;
        this._updateDetailVisibility();
        this.render();
      });
    }

    const filterSelect = document.getElementById('rep-faction-filter');
    if (filterSelect) {
      filterSelect.addEventListener('change', () => this._renderFactionList());
    }
  }

  render() {
    this._renderFactionList();
    this._renderFactionDetail();
    this._renderVendorAccess();
    this._renderRepGainHints();
  }

  _renderFactionList() {
    const list = document.getElementById('reputation-faction-list');
    if (!list) return;

    const filter = document.getElementById('rep-faction-filter');
    let factions = this.factions;

    if (filter && filter.value === 'available') {
      factions = factions.filter(f => f.isDiscovered !== false);
    } else if (filter && filter.value === 'locked') {
      factions = factions.filter(f => f.isDiscovered === false);
    }

    if (factions.length === 0) {
      list.innerHTML = '<div class="empty-state">No factions available</div>';
      return;
    }

    list.innerHTML = factions.map(faction => {
      const tier = this._getTierForPoints(faction.points || 0);
      const isSelected = this.selectedFaction && this.selectedFaction.id === faction.id;
      const nextTier = this._getNextTier(faction.points || 0);
      const progressToNext = nextTier
        ? Math.min(100, ((faction.points || 0) - tier.minPoints) / (nextTier.minPoints - tier.minPoints) * 100)
        : 100;

      return `
        <div class="faction-item ${isSelected ? 'selected' : ''}" data-faction-id="${faction.id}">
          <div class="faction-header">
            <div class="faction-icon">${faction.icon || '\U0001F3F0'}</div>
            <div class="faction-info">
              <div class="faction-name">${this._escapeHtml(faction.name)}</div>
              <div class="faction-tier" style="color: ${tier.color}">
                ${tier.icon} ${tier.name}
              </div>
            </div>
            <div class="faction-points">
              <span class="points-value">${this._formatPoints(faction.points || 0)}</span>
            </div>
          </div>
          <div class="faction-progress-bar">
            <div class="faction-progress-fill" style="width: ${progressToNext}%; background-color: ${tier.color}"></div>
          </div>
          ${nextTier ? `<div class="faction-progress-text">Next: ${nextTier.name} (${this._formatPoints(nextTier.minPoints - (faction.points || 0))} pts)</div>` : '<div class="faction-progress-text">Maximum reputation reached</div>'}
        </div>
      `;
    }).join('');

    list.querySelectorAll('.faction-item').forEach(item => {
      item.addEventListener('click', () => {
        const factionId = item.dataset.factionId;
        const faction = this.factions.find(f => f.id === factionId);
        if (faction) this._selectFaction(faction);
      });
    });
  }

  _renderFactionDetail() {
    const detail = document.getElementById('reputation-faction-detail');
    if (!detail || !this.selectedFaction) return;

    const faction = this.selectedFaction;
    const tier = this._getTierForPoints(faction.points || 0);
    const nextTier = this._getNextTier(faction.points || 0);
    const progressToNext = nextTier
      ? Math.min(100, ((faction.points || 0) - tier.minPoints) / (nextTier.minPoints - tier.minPoints) * 100)
      : 100;

    detail.innerHTML = `
      <div class="faction-detail-content">
        <div class="faction-detail-header">
          <span class="faction-detail-icon">${faction.icon || '\U0001F3F0'}</span>
          <div class="faction-detail-info">
            <h3>${this._escapeHtml(faction.name)}</h3>
            <div class="faction-detail-tier" style="color: ${tier.color}">
              ${tier.icon} ${tier.name}
            </div>
          </div>
        </div>
        ${faction.description ? `<div class="faction-detail-description">${this._escapeHtml(faction.description)}</div>` : ''}
        <div class="faction-detail-progress">
          <div class="detail-progress-bar">
            <div class="detail-progress-fill" style="width: ${progressToNext}%; background-color: ${tier.color}"></div>
          </div>
          <div class="detail-progress-text">
            <span>${this._formatPoints(faction.points || 0)} / ${nextTier ? this._formatPoints(nextTier.minPoints) : 'MAX'} points</span>
            <span>${Math.round(progressToNext)}%</span>
          </div>
        </div>
        <div class="faction-tier-breakdown">
          <h4>Reputation Tiers</h4>
          <div class="tier-list">
            ${this.tiers.map(t => {
              const isCurrentTier = t.id === tier.id;
              const isReached = (faction.points || 0) >= t.minPoints;
              return `
                <div class="tier-item ${isCurrentTier ? 'current' : ''} ${isReached ? 'reached' : ''}">
                  <span class="tier-icon">${t.icon}</span>
                  <span class="tier-name" style="color: ${t.color}">${t.name}</span>
                  <span class="tier-points">${this._formatPoints(t.minPoints)}</span>
                  ${isCurrentTier ? '<span class="tier-current-badge">Current</span>' : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  _renderVendorAccess() {
    const list = document.getElementById('reputation-vendor-list');
    if (!list || !this.selectedFaction) return;

    const vendors = this.getVendorAccess(this.selectedFaction);

    if (vendors.length === 0) {
      list.innerHTML = '<div class="empty-state">No vendors available for this faction</div>';
      return;
    }

    list.innerHTML = vendors.map(vendor => `
      <div class="vendor-item ${vendor.unlocked ? 'unlocked' : 'locked'}">
        <div class="vendor-icon">${vendor.icon || '\U0001F6D2'}</div>
        <div class="vendor-info">
          <div class="vendor-name">${this._escapeHtml(vendor.name)}</div>
          <div class="vendor-tier-req">Requires: ${this._escapeHtml(vendor.requiredTier)}</div>
          ${vendor.description ? `<div class="vendor-desc">${this._escapeHtml(vendor.description)}</div>` : ''}
        </div>
        <div class="vendor-status">
          ${vendor.unlocked
            ? '<span class="vendor-unlocked">\u2714 Unlocked</span>'
            : '<span class="vendor-locked">\U0001F512 Locked</span>'
          }
        </div>
      </div>
    `).join('');
  }

  _renderRepGainHints() {
    const container = document.getElementById('reputation-gain-methods');
    if (!container || !this.selectedFaction) return;

    const methods = this.getRepGainMethods(this.selectedFaction);

    if (methods.length === 0) {
      container.innerHTML = '<div class="empty-state">No reputation gain methods known</div>';
      return;
    }

    container.innerHTML = methods.map(method => `
      <div class="rep-method-item">
        <span class="method-icon">${method.icon || '\U0001F4CB'}</span>
        <div class="method-info">
          <div class="method-name">${this._escapeHtml(method.name)}</div>
          <div class="method-desc">${this._escapeHtml(method.description || '')}</div>
          <div class="method-amount">+${method.amount || '?'} reputation</div>
        </div>
      </div>
    `).join('');
  }

  _selectFaction(faction) {
    this.selectedFaction = faction;
    this._updateDetailVisibility();
    this.render();
  }

  updateReputation(factionId, points, tier) {
    const faction = this.factions.find(f => f.id === factionId);
    if (!faction) return;

    const oldTier = this._getTierForPoints(faction.points || 0);
    faction.points = points;

    if (tier) {
      faction.tier = tier;
    }

    const newTier = this._getTierForPoints(points);
    if (newTier.id !== oldTier.id && this.tiers.indexOf(newTier) > this.tiers.indexOf(oldTier)) {
      if (window.NotificationManager) {
        window.NotificationManager.show(
          `${faction.name} reputation increased to ${newTier.name}!`,
          'success'
        );
      }
    }

    this.render();
  }

  getVendorAccess(faction) {
    if (!faction) return [];

    const currentTier = this._getTierForPoints(faction.points || 0);
    const tierOrder = this.tiers.map(t => t.id);
    const currentTierIndex = tierOrder.indexOf(currentTier.id);

    return (faction.vendors || []).map(vendor => {
      const requiredTierIndex = tierOrder.indexOf(vendor.requiredTier?.toLowerCase());
      return {
        ...vendor,
        unlocked: requiredTierIndex <= currentTierIndex
      };
    });
  }

  getRepGainMethods(faction) {
    if (!faction) return [];

    if (faction.repGainMethods && faction.repGainMethods.length > 0) {
      return faction.repGainMethods;
    }

    const defaultMethods = [
      { name: 'Complete Faction Quests', icon: '\U0001F4DC', description: 'Look for quests offered by faction members', amount: '50-500' },
      { name: 'Turn in Faction Items', icon: '\U0001F4E6', description: 'Collect and turn in specific items for the faction', amount: '25-200' },
      { name: 'Defeat Faction Enemies', icon: '\u2694\uFE0F', description: 'Kill enemies hostile to this faction', amount: '5-25' },
      { name: 'Complete Faction Dungeons', icon: '\U0001F3F0', description: 'Clear dungeons associated with this faction', amount: '200-1000' }
    ];

    return defaultMethods;
  }

  _getTierForPoints(points) {
    let currentTier = this.tiers[0];
    for (const tier of this.tiers) {
      if (points >= tier.minPoints) {
        currentTier = tier;
      }
    }
    return currentTier;
  }

  _getNextTier(points) {
    const currentTier = this._getTierForPoints(points);
    const currentIndex = this.tiers.indexOf(currentTier);
    if (currentIndex < this.tiers.length - 1) {
      return this.tiers[currentIndex + 1];
    }
    return null;
  }

  _formatPoints(points) {
    if (points >= 1000) return `${(points / 1000).toFixed(1)}k`;
    return points.toString();
  }

  _updateDetailVisibility() {
    const listSection = document.getElementById('reputation-faction-list-section');
    const detailSection = document.getElementById('reputation-detail-section');
    const vendorSection = document.getElementById('reputation-vendor-section');
    const hintsSection = document.getElementById('reputation-hints-section');

    const hasSelection = !!this.selectedFaction;

    if (listSection) listSection.classList.toggle('hidden', hasSelection);
    if (detailSection) detailSection.classList.toggle('hidden', !hasSelection);
    if (vendorSection) vendorSection.classList.toggle('hidden', !hasSelection);
    if (hintsSection) hintsSection.classList.toggle('hidden', !hasSelection);
  }

  async _loadReputation() {
    try {
      const response = await window.GameAPI.getReputation();
      if (response && response.success) {
        this.factions = response.factions || [];
        this.render();
      }
    } catch (err) {
      console.error('[ReputationUI] Failed to load reputation:', err);
    }
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

if (window.PanelManager) {
  window.PanelManager.register('reputation', ReputationUI);
}

window.ReputationUI = window.ReputationUI || new ReputationUI();
