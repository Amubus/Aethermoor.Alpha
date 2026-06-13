/**
 * Aethermoor - Vendor UI (Phase 3)
 * 
 * Vendor interaction panel with:
 * - Buy tab with vendor inventory grid, search, and filtering
 * - Sell tab with player inventory for selling items
 * - Buyback tab for repurchasing recently sold items (2-hour window)
 * - Reputation system with faction tiers and discounts
 * - Restock timer showing when vendor inventory refreshes
 * - Haggling mini-game for additional discounts
 * 
 * References:
 * - window.GameState: Player inventory, gold, reputation
 * - window.GameAPI: Server communication (vendor transactions)
 * - window.PanelManager: Panel open/close management
 * - window.NotificationManager: Toast notifications
 * - window.TooltipManager: Item tooltip display
 */
class VendorUI {
  constructor() {
    this.currentVendor = null;
    this.inventory = [];        // Vendor's stock
    this.playerInventory = [];  // Player's inventory for selling
    this.activeTab = 'buy';     // buy, sell, buyback
    this.buybackItems = [];     // Items sold to vendor (2-hour window)
    this.searchTerm = '';
    this.filterType = 'all';
    this.reputation = { faction: '', points: 0, tier: 'neutral' };
    this.discount = 0;
    this.restockTimer = 0;
    this.isHaggling = false;
    this.haggleResult = null;
    this.haggleCooldown = 0;
    this.selectedSellItem = null;
    this.selectedBuybackItem = null;
    this.isLoading = false;
    this._restockInterval = null;
    this._haggleAnimationId = null;
    this._haggleBarPosition = 0;
    this._haggleBarDirection = 1;
    this._haggleBarSpeed = 2;
    this._haggleTargetZone = { start: 0.4, end: 0.6 };
    this._haggleAttempts = 0;
    this._dailyHaggleUsed = false;
  }

  // ─── Initialization ───────────────────────────────────────────────

  /**
   * Build the vendor panel DOM and bind events.
   * Called once during game boot.
   */
  init() {
    this._buildPanel();
    this._bindEvents();
    this._loadPlayerInventory();
  }

  /**
   * Construct the full vendor panel HTML structure.
   * Creates: vendor header with reputation, tab navigation,
   * buy grid, sell grid, buyback list, haggle button, gold display.
   */
  _buildPanel() {
    const container = document.getElementById('vendor-panel');
    if (!container) return;

    container.innerHTML = `
      <!-- Vendor Panel Header -->
      <div class="vendor-panel-header">
        <div class="vendor-header-info">
          <div id="vendor-portrait" class="vendor-portrait"></div>
          <div class="vendor-title-area">
            <h2 id="vendor-name-display" class="vendor-name">Vendor Name</h2>
            <span id="vendor-faction-display" class="vendor-faction hidden">Faction</span>
            <span id="vendor-reputation-tier" class="vendor-reputation-tier hidden">Neutral</span>
          </div>
        </div>
        <div class="vendor-header-actions">
          <div id="vendor-greeting" class="vendor-greeting">Welcome, traveler.</div>
          <button id="vendor-close-btn" class="btn btn-close" title="Close vendor">&times;</button>
        </div>
      </div>

      <!-- Reputation & Gold Bar -->
      <div class="vendor-status-bar">
        <div class="vendor-reputation-bar">
          <span class="rep-label">Reputation:</span>
          <div class="rep-bar-container">
            <div id="vendor-rep-bar" class="rep-bar" style="width: 0%"></div>
          </div>
          <span id="vendor-rep-points" class="rep-points">0</span>
          <span id="vendor-discount" class="vendor-discount hidden">Discount: 0%</span>
        </div>
        <div class="vendor-gold-display">
          <span class="gold-label">Your Gold:</span>
          <span id="vendor-player-gold" class="gold-amount">0</span>
        </div>
        <div id="vendor-restock-timer" class="vendor-restock-timer hidden">
          <span class="restock-label">Restock:</span>
          <span id="vendor-restock-countdown" class="restock-countdown">--:--</span>
        </div>
      </div>

      <!-- Tab Navigation -->
      <div class="vendor-tabs">
        <button class="tab-btn active" data-tab="buy" title="Buy items from vendor">
          Buy
        </button>
        <button class="tab-btn" data-tab="sell" title="Sell items to vendor">
          Sell
        </button>
        <button class="tab-btn" data-tab="buyback" title="Buy back recently sold items">
          Buyback
          <span id="tab-buyback-count" class="tab-badge hidden">0</span>
        </button>
      </div>

      <!-- Tab Content Area -->
      <div class="vendor-tab-content">
        <!-- Buy Tab -->
        <div id="vendor-tab-buy" class="vendor-tab-panel active">
          <div class="vendor-buy-toolbar">
            <input
              type="text"
              id="vendor-buy-search"
              class="search-input"
              placeholder="Search vendor inventory..."
              autocomplete="off"
            />
            <select id="vendor-buy-filter" class="filter-select" title="Filter by item type">
              <option value="all">All Types</option>
              <option value="weapon">Weapons</option>
              <option value="armor">Armor</option>
              <option value="jewel">Jewels</option>
              <option value="currency">Currency</option>
              <option value="flask">Flasks</option>
              <option value="gem">Gems</option>
              <option value="misc">Misc</option>
            </select>
            <button id="vendor-haggle-btn" class="btn btn-gold hidden" title="Try to haggle for a discount">
              Haggle
            </button>
          </div>
          <div id="vendor-buy-grid" class="vendor-inventory-grid">
            <div class="vendor-loading">Loading inventory...</div>
          </div>
        </div>

        <!-- Sell Tab -->
        <div id="vendor-tab-sell" class="vendor-tab-panel">
          <div class="vendor-sell-toolbar">
            <input
              type="text"
              id="vendor-sell-search"
              class="search-input"
              placeholder="Search your inventory..."
              autocomplete="off"
            />
            <select id="vendor-sell-filter" class="filter-select" title="Filter by item type">
              <option value="all">All Types</option>
              <option value="weapon">Weapons</option>
              <option value="armor">Armor</option>
              <option value="jewel">Jewels</option>
              <option value="currency">Currency</option>
              <option value="flask">Flasks</option>
              <option value="gem">Gems</option>
              <option value="misc">Misc</option>
            </select>
          </div>
          <div id="vendor-sell-grid" class="vendor-inventory-grid">
            <div class="vendor-loading">Loading your inventory...</div>
          </div>
          <div id="vendor-sell-info" class="vendor-sell-info hidden">
            <span>Sell price: <strong id="vendor-sell-price-display">0 gold</strong></span>
            <button id="vendor-sell-confirm-btn" class="btn btn-gold">Sell Item</button>
          </div>
        </div>

        <!-- Buyback Tab -->
        <div id="vendor-tab-buyback" class="vendor-tab-panel">
          <div class="vendor-buyback-info">
            <p>Items you sold to this vendor appear here for 2 hours at the same price.</p>
          </div>
          <div id="vendor-buyback-list" class="vendor-buyback-list">
            <div class="vendor-loading">Loading buyback items...</div>
          </div>
        </div>
      </div>

      <!-- Haggle Mini-Game Overlay -->
      <div id="vendor-haggle-overlay" class="haggle-overlay hidden">
        <div class="haggle-dialog">
          <h3>Haggle with the Vendor</h3>
          <p class="haggle-instructions">Click the button when the marker is in the green zone!</p>
          <div class="haggle-bar-container">
            <div id="haggle-bar" class="haggle-bar">
              <div id="haggle-marker" class="haggle-marker"></div>
              <div id="haggle-target-zone" class="haggle-target-zone"></div>
            </div>
          </div>
          <div class="haggle-attempts">
            Attempts: <span id="haggle-attempts-count">0</span> / 3
          </div>
          <div id="haggle-result" class="haggle-result hidden"></div>
          <button id="haggle-click-btn" class="btn btn-gold btn-block">Stop!</button>
          <button id="haggle-close-btn" class="btn btn-secondary btn-block">Close</button>
        </div>
      </div>
    `;
  }

  /**
   * Bind all DOM event listeners for the vendor panel.
   */
  _bindEvents() {
    // Tab switching
    document.querySelectorAll('.vendor-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._switchTab(btn.dataset.tab);
      });
    });

    // Buy tab search and filter
    document.getElementById('vendor-buy-search')?.addEventListener('input', (e) => {
      this.searchTerm = e.target.value.trim();
      this._renderBuyGrid();
    });
    document.getElementById('vendor-buy-filter')?.addEventListener('change', (e) => {
      this.filterType = e.target.value;
      this._renderBuyGrid();
    });

    // Sell tab search and filter
    document.getElementById('vendor-sell-search')?.addEventListener('input', () => {
      this._renderSellGrid();
    });
    document.getElementById('vendor-sell-filter')?.addEventListener('change', () => {
      this._renderSellGrid();
    });

    // Sell confirm button
    document.getElementById('vendor-sell-confirm-btn')?.addEventListener('click', () => {
      if (this.selectedSellItem !== null) {
        this.sellItem(this.selectedSellItem);
      }
    });

    // Haggle button
    document.getElementById('vendor-haggle-btn')?.addEventListener('click', () => {
      this.haggle();
    });

    // Haggle mini-game
    document.getElementById('haggle-click-btn')?.addEventListener('click', () => {
      this._executeHaggleAttempt();
    });
    document.getElementById('haggle-close-btn')?.addEventListener('click', () => {
      this._closeHaggleOverlay();
    });

    // Close button
    document.getElementById('vendor-close-btn')?.addEventListener('click', () => {
      this.close();
    });
  }

  // ─── Open / Close ─────────────────────────────────────────────────

  /**
   * Open the vendor panel with the given vendor data.
   * Loads vendor inventory, player reputation, and calculates discounts.
   *
   * @param {Object} vendorData - The vendor's data from the server
   */
  async open(vendorData) {
    this.currentVendor = vendorData;
    this.activeTab = 'buy';
    this.searchTerm = '';
    this.filterType = 'all';
    this.selectedSellItem = null;
    this.selectedBuybackItem = null;

    // Reset haggle state
    this._haggleAttempts = 0;
    this.haggleResult = null;

    try {
      // Load vendor inventory
      if (window.GameAPI && window.GameAPI.getVendorInventory) {
        const inventoryResponse = await window.GameAPI.getVendorInventory(vendorData.id);
        this.inventory = inventoryResponse.items || [];
        this.restockTimer = inventoryResponse.restockTimer || 0;
        this.buybackItems = inventoryResponse.buybackItems || [];
      } else {
        this.inventory = vendorData.inventory || [];
        this.restockTimer = vendorData.restockTimer || 0;
        this.buybackItems = vendorData.buybackItems || [];
      }

      // Load player reputation with vendor's faction
      if (vendorData.faction && window.GameAPI && window.GameAPI.getReputation) {
        const repResponse = await window.GameAPI.getReputation(vendorData.faction);
        this.reputation = repResponse || { faction: vendorData.faction, points: 0, tier: 'neutral' };
      } else if (vendorData.faction) {
        this.reputation = { faction: vendorData.faction, points: 0, tier: 'neutral' };
      }

      // Calculate discount based on reputation
      this.discount = this._calculateDiscount();

      // Load player inventory for sell tab
      this._loadPlayerInventory();

      // Update header
      this._updateVendorHeader();

      // Start restock timer if active
      this._startRestockTimer();

      // Open panel
      if (window.PanelManager) {
        window.PanelManager.open('vendor');
      }

      this.render();
    } catch (error) {
      console.error('[VendorUI] Failed to open vendor:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to load vendor data', 'error');
      }
    }
  }

  /**
   * Close the vendor panel and clean up timers.
   */
  close() {
    this._stopRestockTimer();
    this._closeHaggleOverlay();
    this.currentVendor = null;
    this.inventory = [];
    this.buybackItems = [];
    this.selectedSellItem = null;
    this.selectedBuybackItem = null;

    if (window.PanelManager) {
      window.PanelManager.close('vendor');
    }
  }

  // ─── Rendering ────────────────────────────────────────────────────

  /**
   * Master render function. Updates all visible parts of the vendor panel.
   */
  render() {
    this._updateVendorHeader();
    this._updateGoldDisplay();
    this._updateReputationBar();
    this._updateRestockTimer();
    this._updateBuybackBadge();

    switch (this.activeTab) {
      case 'buy':
        this._renderBuyGrid();
        break;
      case 'sell':
        this._renderSellGrid();
        break;
      case 'buyback':
        this._renderBuybackList();
        break;
    }

    // Show/hide haggle button based on cooldown
    const haggleBtn = document.getElementById('vendor-haggle-btn');
    if (haggleBtn) {
      if (this._dailyHaggleUsed) {
        haggleBtn.classList.add('hidden');
      } else {
        haggleBtn.classList.remove('hidden');
      }
    }
  }

  /**
   * Update the vendor header with name, faction, reputation tier, and greeting.
   */
  _updateVendorHeader() {
    if (!this.currentVendor) return;

    const nameDisplay = document.getElementById('vendor-name-display');
    const factionDisplay = document.getElementById('vendor-faction-display');
    const repTier = document.getElementById('vendor-reputation-tier');
    const greeting = document.getElementById('vendor-greeting');
    const portrait = document.getElementById('vendor-portrait');

    if (nameDisplay) nameDisplay.textContent = this.currentVendor.name || 'Unknown Vendor';
    if (factionDisplay && this.currentVendor.faction) {
      factionDisplay.textContent = this.currentVendor.faction;
      factionDisplay.classList.remove('hidden');
    }
    if (repTier) {
      repTier.textContent = this._getTierLabel(this.reputation.tier);
      repTier.classList.remove('hidden');
    }
    if (portrait && this.currentVendor.portrait) {
      portrait.style.backgroundImage = `url(${this.currentVendor.portrait})`;
    }
    if (greeting) {
      greeting.textContent = this._getGreeting();
    }
  }

  /**
   * Update the player's gold display.
   */
  _updateGoldDisplay() {
    const goldEl = document.getElementById('vendor-player-gold');
    if (goldEl) {
      const gold = window.GameState?.player?.gold || 0;
      goldEl.textContent = gold.toLocaleString();
    }
  }

  /**
   * Update the reputation bar with current points and tier.
   */
  _updateReputationBar() {
    const repBar = document.getElementById('vendor-rep-bar');
    const repPoints = document.getElementById('vendor-rep-points');
    const discountEl = document.getElementById('vendor-discount');

    if (repBar) {
      const tierThresholds = this._getTierThresholds();
      const currentTierIndex = tierThresholds.findIndex(t => t.tier === this.reputation.tier);
      const nextTier = tierThresholds[currentTierIndex + 1];

      let progress = 0;
      if (nextTier) {
        const currentThreshold = tierThresholds[currentTierIndex]?.points || 0;
        const range = nextTier.points - currentThreshold;
        progress = ((this.reputation.points - currentThreshold) / range) * 100;
      } else {
        progress = 100; // Max tier
      }

      repBar.style.width = `${Math.min(100, Math.max(0, progress))}%`;
    }

    if (repPoints) {
      repPoints.textContent = this.reputation.points;
    }

    if (discountEl && this.discount > 0) {
      discountEl.textContent = `Discount: ${this.discount}%`;
      discountEl.classList.remove('hidden');
    } else if (discountEl) {
      discountEl.classList.add('hidden');
    }
  }

  /**
   * Update the restock timer display.
   */
  _updateRestockTimer() {
    const timerContainer = document.getElementById('vendor-restock-timer');
    const countdownEl = document.getElementById('vendor-restock-countdown');

    if (this.restockTimer > 0) {
      timerContainer?.classList.remove('hidden');
      if (countdownEl) {
        const minutes = Math.floor(this.restockTimer / 60);
        const seconds = this.restockTimer % 60;
        countdownEl.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
      }
    } else {
      timerContainer?.classList.add('hidden');
    }
  }

  /**
   * Update the buyback tab badge count.
   */
  _updateBuybackBadge() {
    const badge = document.getElementById('tab-buyback-count');
    if (badge) {
      // Filter out expired items
      const now = Date.now();
      const validItems = this.buybackItems.filter(item => {
        const expiresAt = item.soldAt + (2 * 60 * 60 * 1000); // 2 hours
        return now < expiresAt;
      });

      badge.textContent = validItems.length;
      badge.classList.toggle('hidden', validItems.length === 0);
    }
  }

  // ─── Tab Management ───────────────────────────────────────────────

  /**
   * Switch to a different tab and render its content.
   *
   * @param {string} tabName - The tab to switch to
   */
  _switchTab(tabName) {
    this.activeTab = tabName;

    // Update tab button states
    document.querySelectorAll('.vendor-tabs .tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Update tab panel visibility
    document.querySelectorAll('.vendor-tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `vendor-tab-${tabName}`);
    });

    this.render();
  }

  // ─── Buy Tab ──────────────────────────────────────────────────────

  /**
   * Render the vendor's inventory grid with filtered items.
   * Each item shows icon, name, rarity color, and buy price.
   */
  _renderBuyGrid() {
    const grid = document.getElementById('vendor-buy-grid');
    if (!grid) return;

    // Filter items
    let filtered = this.inventory;

    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(item =>
        (item.name && item.name.toLowerCase().includes(term)) ||
        (item.type && item.type.toLowerCase().includes(term))
      );
    }

    if (this.filterType !== 'all') {
      filtered = filtered.filter(item => item.type === this.filterType);
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="vendor-empty-state">
          <div class="empty-icon">&#x1F6D2;</div>
          <p>${this.searchTerm || this.filterType !== 'all' ? 'No items match your filters' : 'This vendor has no items in stock'}</p>
        </div>
      `;
      return;
    }

    const playerGold = window.GameState?.player?.gold || 0;

    grid.innerHTML = filtered.map((item, index) => {
      const originalIndex = this.inventory.indexOf(item);
      const buyPrice = this.getBuyPrice(item);
      const canAfford = playerGold >= buyPrice;
      const rarityClass = `rarity-${item.rarity || 'normal'}`;

      return `
        <div
          class="vendor-item-slot ${rarityClass} ${!canAfford ? 'unaffordable' : ''}"
          data-item-index="${originalIndex}"
          onclick="window.VendorUI._showBuyItemDetails(${originalIndex})"
          onmouseenter="window.TooltipManager?.show(event, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
          onmouseleave="window.TooltipManager?.hide()"
        >
          ${item.icon ? `<img src="${item.icon}" alt="${item.name}" class="item-icon-img" />` : `<div class="item-placeholder"></div>`}
          <div class="vendor-item-info">
            <span class="vendor-item-name ${rarityClass}">${item.name || 'Unknown'}</span>
            <span class="vendor-item-price">${buyPrice} gold</span>
          </div>
          ${item.stock !== undefined ? `<span class="vendor-item-stock">x${item.stock}</span>` : ''}
        </div>
      `;
    }).join('');
  }

  /**
   * Show item details and buy confirmation for a specific item.
   *
   * @param {number} index - Index in the vendor inventory
   */
  _showBuyItemDetails(index) {
    const item = this.inventory[index];
    if (!item) return;

    const buyPrice = this.getBuyPrice(item);
    const playerGold = window.GameState?.player?.gold || 0;

    if (playerGold < buyPrice) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Not enough gold. Need ${buyPrice} gold.`, 'error');
      }
      return;
    }

    // Show confirmation dialog
    if (window.showDialog && window.showDialog.confirm) {
      window.showDialog.confirm(
        `Buy ${item.name} for ${buyPrice} gold?`,
        () => this.buyItem(item.id || index)
      );
    } else if (window.confirm(`Buy ${item.name} for ${buyPrice} gold?`)) {
      this.buyItem(item.id || index);
    }
  }

  /**
   * Buy an item from the vendor.
   * Checks gold, sends request to server, updates inventory.
   *
   * @param {string|number} itemId - The item ID or index to buy
   */
  async buyItem(itemId) {
    const item = this.inventory.find(i => i.id === itemId) || this.inventory[itemId];
    if (!item) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Item not found', 'error');
      }
      return;
    }

    const buyPrice = this.getBuyPrice(item);
    const playerGold = window.GameState?.player?.gold || 0;

    if (playerGold < buyPrice) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Not enough gold. Need ${buyPrice} gold.`, 'error');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.buyFromVendor) {
        result = await window.GameAPI.buyFromVendor({
          vendorId: this.currentVendor?.id,
          itemId: item.id,
          quantity: 1
        });
      } else {
        throw new Error('GameAPI.buyFromVendor not available');
      }

      if (result && result.success) {
        // Deduct gold
        if (window.GameState) {
          window.GameState.player.gold -= buyPrice;
        }

        // Add item to player inventory
        if (window.GameState && result.item) {
          window.GameState.addItemToInventory(result.item);
        }

        // Remove from vendor stock (or decrease stack)
        if (item.stock !== undefined && item.stock > 1) {
          item.stock--;
        } else {
          this.inventory = this.inventory.filter(i => i.id !== item.id);
        }

        this._updateGoldDisplay();
        this._renderBuyGrid();

        if (window.NotificationManager) {
          window.NotificationManager.show(`Purchased ${item.name} for ${buyPrice} gold`, 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Purchase failed', 'error');
        }
      }
    } catch (error) {
      console.error('[VendorUI] Buy item failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Purchase failed: ' + error.message, 'error');
      }
    }
  }

  // ─── Sell Tab ─────────────────────────────────────────────────────

  /**
   * Load the player's inventory for the sell tab.
   */
  _loadPlayerInventory() {
    this.playerInventory = window.GameState?.player?.inventory || [];
  }

  /**
   * Render the player's inventory grid for selling items.
   * Each item shows icon, name, rarity, and sell price.
   */
  _renderSellGrid() {
    const grid = document.getElementById('vendor-sell-grid');
    if (!grid) return;

    const searchInput = document.getElementById('vendor-sell-search');
    const filterSelect = document.getElementById('vendor-sell-filter');

    let filtered = this.playerInventory;

    if (searchInput && searchInput.value.trim()) {
      const term = searchInput.value.trim().toLowerCase();
      filtered = filtered.filter(item =>
        (item.name && item.name.toLowerCase().includes(term)) ||
        (item.type && item.type.toLowerCase().includes(term))
      );
    }

    if (filterSelect && filterSelect.value !== 'all') {
      filtered = filtered.filter(item => item.type === filterSelect.value);
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="vendor-empty-state">
          <div class="empty-icon">&#x1F392;</div>
          <p>No items to sell</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map((item) => {
      const invIndex = this.playerInventory.indexOf(item);
      const sellPrice = this.getSellPrice(item);
      const rarityClass = `rarity-${item.rarity || 'normal'}`;
      const isSelected = this.selectedSellItem === invIndex;

      return `
        <div
          class="vendor-item-slot ${rarityClass} ${isSelected ? 'selected' : ''}"
          data-item-index="${invIndex}"
          onclick="window.VendorUI._selectSellItem(${invIndex})"
          onmouseenter="window.TooltipManager?.show(event, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
          onmouseleave="window.TooltipManager?.hide()"
        >
          ${item.icon ? `<img src="${item.icon}" alt="${item.name}" class="item-icon-img" />` : `<div class="item-placeholder"></div>`}
          <div class="vendor-item-info">
            <span class="vendor-item-name ${rarityClass}">${item.name || 'Unknown'}</span>
            <span class="vendor-item-price">${sellPrice} gold</span>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Select an item for selling and show the sell price.
   *
   * @param {number} slotIndex - Index in the player's inventory
   */
  _selectSellItem(slotIndex) {
    const item = this.playerInventory[slotIndex];
    if (!item) return;

    // Check if item is sellable
    if (item.soulbound || item.questItem || item.noSell) {
      if (window.NotificationManager) {
        window.NotificationManager.show('This item cannot be sold', 'warning');
      }
      return;
    }

    this.selectedSellItem = slotIndex;

    // Update sell info bar
    const sellInfo = document.getElementById('vendor-sell-info');
    const sellPriceDisplay = document.getElementById('vendor-sell-price-display');
    const sellConfirmBtn = document.getElementById('vendor-sell-confirm-btn');

    if (sellInfo) sellInfo.classList.remove('hidden');
    if (sellPriceDisplay) {
      sellPriceDisplay.textContent = `${this.getSellPrice(item)} gold`;
    }
    if (sellConfirmBtn) {
      sellConfirmBtn.textContent = `Sell ${item.name}`;
    }

    this._renderSellGrid();
  }

  /**
   * Sell an item to the vendor.
   * Calculates sell price, sends request, adds to buyback.
   *
   * @param {number} slotIndex - Index in the player's inventory
   */
  async sellItem(slotIndex) {
    const item = this.playerInventory[slotIndex];
    if (!item) return;

    if (item.soulbound || item.questItem || item.noSell) {
      if (window.NotificationManager) {
        window.NotificationManager.show('This item cannot be sold', 'error');
      }
      return;
    }

    const sellPrice = this.getSellPrice(item);

    try {
      let result;
      if (window.GameAPI && window.GameAPI.sellToVendor) {
        result = await window.GameAPI.sellToVendor({
          vendorId: this.currentVendor?.id,
          itemId: item.id,
          slotIndex: slotIndex
        });
      } else {
        throw new Error('GameAPI.sellToVendor not available');
      }

      if (result && result.success) {
        // Add gold to player
        if (window.GameState) {
          window.GameState.player.gold += sellPrice;
        }

        // Add to buyback list with 2-hour expiry
        this.buybackItems.push({
          ...item,
          buybackPrice: sellPrice,
          soldAt: Date.now(),
          expiresAt: Date.now() + (2 * 60 * 60 * 1000) // 2 hours
        });

        // Remove from player inventory
        if (window.GameState) {
          window.GameState.removeItemFromInventory(item.id);
        }

        // Reset selection
        this.selectedSellItem = null;
        const sellInfo = document.getElementById('vendor-sell-info');
        if (sellInfo) sellInfo.classList.add('hidden');

        // Refresh inventory
        this._loadPlayerInventory();
        this._updateGoldDisplay();
        this._renderSellGrid();
        this._updateBuybackBadge();

        if (window.NotificationManager) {
          window.NotificationManager.show(`Sold ${item.name} for ${sellPrice} gold`, 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to sell item', 'error');
        }
      }
    } catch (error) {
      console.error('[VendorUI] Sell item failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to sell item: ' + error.message, 'error');
      }
    }
  }

  // ─── Buyback Tab ──────────────────────────────────────────────────

  /**
   * Render the buyback list with items sold to this vendor.
   * Expired items (older than 2 hours) are filtered out.
   */
  _renderBuybackList() {
    const container = document.getElementById('vendor-buyback-list');
    if (!container) return;

    // Filter out expired items
    const now = Date.now();
    const validItems = this.buybackItems.filter(item => now < item.expiresAt);

    // Clean up expired items
    this.buybackItems = validItems;

    if (validItems.length === 0) {
      container.innerHTML = `
        <div class="vendor-empty-state">
          <div class="empty-icon">&#x21A9;\uFE0F</div>
          <p>No items available for buyback</p>
          <p class="empty-hint">Items you sell appear here for 2 hours</p>
        </div>
      `;
      return;
    }

    const playerGold = window.GameState?.player?.gold || 0;

    container.innerHTML = validItems.map((item, index) => {
      const buybackPrice = item.buybackPrice || this.getSellPrice(item);
      const canAfford = playerGold >= buybackPrice;
      const rarityClass = `rarity-${item.rarity || 'normal'}`;
      const timeLeft = this._formatTimeRemaining(item.expiresAt);

      return `
        <div
          class="buyback-item ${rarityClass} ${!canAfford ? 'unaffordable' : ''}"
          onclick="window.VendorUI.buybackItem(${index})"
          onmouseenter="window.TooltipManager?.show(event, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
          onmouseleave="window.TooltipManager?.hide()"
        >
          ${item.icon ? `<img src="${item.icon}" alt="${item.name}" class="item-icon-img" />` : `<div class="item-placeholder"></div>`}
          <div class="buyback-item-info">
            <span class="buyback-item-name ${rarityClass}">${item.name || 'Unknown'}</span>
            <span class="buyback-item-price">${buybackPrice} gold</span>
            <span class="buyback-item-time">Expires in: ${timeLeft}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Buy back an item from the buyback list at the same price it was sold for.
   *
   * @param {number} index - Index in the buyback items array
   */
  async buybackItem(index) {
    const item = this.buybackItems[index];
    if (!item) return;

    // Check if expired
    if (Date.now() >= item.expiresAt) {
      if (window.NotificationManager) {
        window.NotificationManager.show('This item has expired from buyback', 'error');
      }
      this.buybackItems.splice(index, 1);
      this._renderBuybackList();
      return;
    }

    const buybackPrice = item.buybackPrice || this.getSellPrice(item);
    const playerGold = window.GameState?.player?.gold || 0;

    if (playerGold < buybackPrice) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Not enough gold. Need ${buybackPrice} gold.`, 'error');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.buybackFromVendor) {
        result = await window.GameAPI.buybackFromVendor({
          vendorId: this.currentVendor?.id,
          itemId: item.id
        });
      } else {
        throw new Error('GameAPI.buybackFromVendor not available');
      }

      if (result && result.success) {
        // Deduct gold
        if (window.GameState) {
          window.GameState.player.gold -= buybackPrice;
        }

        // Add item back to player inventory
        if (window.GameState) {
          const buybackItem = { ...item };
          delete buybackItem.buybackPrice;
          delete buybackItem.soldAt;
          delete buybackItem.expiresAt;
          window.GameState.addItemToInventory(buybackItem);
        }

        // Remove from buyback
        this.buybackItems.splice(index, 1);

        this._updateGoldDisplay();
        this._renderBuybackList();
        this._updateBuybackBadge();

        if (window.NotificationManager) {
          window.NotificationManager.show(`Bought back ${item.name} for ${buybackPrice} gold`, 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Buyback failed', 'error');
        }
      }
    } catch (error) {
      console.error('[VendorUI] Buyback failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Buyback failed: ' + error.message, 'error');
      }
    }
  }

  // ─── Pricing ──────────────────────────────────────────────────────

  /**
   * Calculate the buy price for an item from this vendor.
   * Formula: base_price * reputation_modifier * proficiency_bonus
   *
   * @param {Object} item - The item to price
   * @returns {number} The calculated buy price
   */
  getBuyPrice(item) {
    const basePrice = item.basePrice || item.price || 0;
    const reputationModifier = this._getReputationModifier();
    const proficiencyBonus = this._getProficiencyBonus(item);

    return Math.ceil(basePrice * reputationModifier * proficiencyBonus);
  }

  /**
   * Calculate the sell price for an item to this vendor.
   * Formula: buy_price * 0.25 + reputation_bonus + proficiency_bonus
   *
   * @param {Object} item - The item to price
   * @returns {number} The calculated sell price
   */
  getSellPrice(item) {
    const buyPrice = this.getBuyPrice(item);
    const baseSell = Math.floor(buyPrice * 0.25);
    const reputationBonus = this._getReputationSellBonus();
    const proficiencyBonus = this._getProficiencySellBonus(item);

    return Math.max(1, baseSell + reputationBonus + proficiencyBonus);
  }

  /**
   * Get the reputation discount percentage for buy prices.
   * Higher reputation = bigger discount.
   *
   * @returns {number} Discount percentage (0-50)
   */
  _calculateDiscount() {
    const tierDiscounts = {
      'hated': 0,
      'hostile': 0,
      'unfriendly': 0,
      'neutral': 0,
      'friendly': 5,
      'honored': 10,
      'revered': 15,
      'exalted': 25
    };

    return tierDiscounts[this.reputation.tier] || 0;
  }

  /**
   * Get the reputation modifier for buy prices.
   * Exalted = 0.75x (25% discount), Neutral = 1.0x
   *
   * @returns {number} Price multiplier
   */
  _getReputationModifier() {
    const tierModifiers = {
      'hated': 1.5,
      'hostile': 1.3,
      'unfriendly': 1.15,
      'neutral': 1.0,
      'friendly': 0.95,
      'honored': 0.9,
      'revered': 0.85,
      'exalted': 0.75
    };

    let modifier = tierModifiers[this.reputation.tier] || 1.0;

    // Apply haggle discount if active
    if (this.haggleResult === 'success') {
      modifier *= 0.95; // Additional 5% off
    }

    return modifier;
  }

  /**
   * Get the reputation bonus added to sell prices.
   *
   * @returns {number} Bonus gold amount
   */
  _getReputationSellBonus() {
    const tierBonuses = {
      'friendly': 1,
      'honored': 3,
      'revered': 5,
      'exalted': 10
    };

    return tierBonuses[this.reputation.tier] || 0;
  }

  /**
   * Get the proficiency bonus for buying items.
   * If the player has proficiency in the item's category, they get a discount.
   *
   * @param {Object} item - The item to check
   * @returns {number} Proficiency multiplier
   */
  _getProficiencyBonus(item) {
    if (!item.type || !window.GameState?.player?.proficiencies) return 1.0;

    const proficiencies = window.GameState.player.proficiencies;
    const proficiencyLevel = proficiencies[item.type] || 0;

    // Each proficiency level gives 1% discount, max 10%
    const discount = Math.min(0.10, proficiencyLevel * 0.01);
    return 1.0 - discount;
  }

  /**
   * Get the proficiency bonus added to sell prices.
   *
   * @param {Object} item
   * @returns {number} Bonus gold amount
   */
  _getProficiencySellBonus(item) {
    if (!item.type || !window.GameState?.player?.proficiencies) return 0;

    const proficiencies = window.GameState.player.proficiencies;
    const proficiencyLevel = proficiencies[item.type] || 0;

    return Math.min(5, proficiencyLevel);
  }

  // ─── Haggling Mini-Game ───────────────────────────────────────────

  /**
   * Start the haggling mini-game.
   * A timing-based bar where the player must click when the marker
   * is in the green zone to get an additional 5% discount.
   * Can only be used once per vendor per day.
   */
  haggle() {
    if (this._dailyHaggleUsed) {
      if (window.NotificationManager) {
        window.NotificationManager.show('You have already haggled with this vendor today', 'warning');
      }
      return;
    }

    if (!this.currentVendor) return;

    this.isHaggling = true;
    this._haggleAttempts = 0;
    this.haggleResult = null;

    // Randomize target zone position for each attempt
    this._randomizeTargetZone();

    const overlay = document.getElementById('vendor-haggle-overlay');
    if (overlay) overlay.classList.remove('hidden');

    const resultEl = document.getElementById('haggle-result');
    if (resultEl) resultEl.classList.add('hidden');

    const attemptsEl = document.getElementById('haggle-attempts-count');
    if (attemptsEl) attemptsEl.textContent = '0';

    // Start the bar animation
    this._startHaggleAnimation();
  }

  /**
   * Start the haggle bar animation loop.
   */
  _startHaggleAnimation() {
    this._haggleBarPosition = 0;
    this._haggleBarDirection = 1;
    this._haggleBarSpeed = 2 + (this._haggleAttempts * 0.5); // Gets faster each attempt

    const animate = () => {
      if (!this.isHaggling) return;

      this._haggleBarPosition += this._haggleBarDirection * this._haggleBarSpeed;

      if (this._haggleBarPosition >= 100) {
        this._haggleBarPosition = 100;
        this._haggleBarDirection = -1;
      } else if (this._haggleBarPosition <= 0) {
        this._haggleBarPosition = 0;
        this._haggleBarDirection = 1;
      }

      const marker = document.getElementById('haggle-marker');
      if (marker) {
        marker.style.left = `${this._haggleBarPosition}%`;
      }

      this._haggleAnimationId = requestAnimationFrame(animate);
    };

    this._haggleAnimationId = requestAnimationFrame(animate);
  }

  /**
   * Execute a haggle attempt when the player clicks "Stop!".
   * Checks if the marker is within the target zone.
   */
  _executeHaggleAttempt() {
    if (!this.isHaggling) return;

    this._haggleAttempts++;

    const attemptsEl = document.getElementById('haggle-attempts-count');
    if (attemptsEl) attemptsEl.textContent = this._haggleAttempts;

    // Check if marker is in target zone
    const inZone = this._haggleBarPosition >= (this._haggleTargetZone.start * 100) &&
                   this._haggleBarPosition <= (this._haggleTargetZone.end * 100);

    const resultEl = document.getElementById('haggle-result');

    if (inZone) {
      this.haggleResult = 'success';
      this.isHaggling = false;
      this._dailyHaggleUsed = true;

      if (this._haggleAnimationId) {
        cancelAnimationFrame(this._haggleAnimationId);
        this._haggleAnimationId = null;
      }

      if (resultEl) {
        resultEl.textContent = 'Success! You got a 5% discount!';
        resultEl.className = 'haggle-result haggle-success';
        resultEl.classList.remove('hidden');
      }

      // Update discount
      this.discount = this._calculateDiscount();
      this._updateReputationBar();
      this._renderBuyGrid();

      if (window.NotificationManager) {
        window.NotificationManager.show('Haggling successful! 5% discount applied.', 'success');
      }
    } else if (this._haggleAttempts >= 3) {
      this.haggleResult = 'failed';
      this.isHaggling = false;
      this._dailyHaggleUsed = true;

      if (this._haggleAnimationId) {
        cancelAnimationFrame(this._haggleAnimationId);
        this._haggleAnimationId = null;
      }

      if (resultEl) {
        resultEl.textContent = 'Failed! The vendor is not amused.';
        resultEl.className = 'haggle-result haggle-failed';
        resultEl.classList.remove('hidden');
      }

      if (window.NotificationManager) {
        window.NotificationManager.show('Haggling failed. No discount applied.', 'warning');
      }
    } else {
      // Missed - randomize target zone and continue
      this._randomizeTargetZone();

      if (resultEl) {
        resultEl.textContent = 'Miss! Try again...';
        resultEl.className = 'haggle-result haggle-miss';
        resultEl.classList.remove('hidden');
        setTimeout(() => resultEl.classList.add('hidden'), 1000);
      }
    }
  }

  /**
   * Randomize the target zone position for the haggle mini-game.
   * Gets smaller with each attempt to increase difficulty.
   */
  _randomizeTargetZone() {
    const zoneSize = Math.max(0.1, 0.2 - (this._haggleAttempts * 0.03)); // Shrinks each attempt
    const start = Math.random() * (1 - zoneSize);
    this._haggleTargetZone = { start, end: start + zoneSize };

    const zoneEl = document.getElementById('haggle-target-zone');
    if (zoneEl) {
      zoneEl.style.left = `${start * 100}%`;
      zoneEl.style.width = `${zoneSize * 100}%`;
    }
  }

  /**
   * Close the haggle overlay and stop the animation.
   */
  _closeHaggleOverlay() {
    this.isHaggling = false;

    if (this._haggleAnimationId) {
      cancelAnimationFrame(this._haggleAnimationId);
      this._haggleAnimationId = null;
    }

    const overlay = document.getElementById('vendor-haggle-overlay');
    if (overlay) overlay.classList.add('hidden');
  }

  // ─── Greeting ─────────────────────────────────────────────────────

  /**
   * Get a greeting message based on the player's reputation tier.
   *
   * @returns {string} The greeting message
   */
  _getGreeting() {
    const greetings = {
      'hated': '"Get out of my sight before I call the guards."',
      'hostile': '"I don\'t serve your kind here. Browse quickly and leave."',
      'unfriendly': '"I suppose I can tolerate your presence. Look, but don\'t touch."',
      'neutral': '"Welcome, traveler. Take a look at my wares."',
      'friendly': '"Ah, good to see you again! I have some new stock in."',
      'honored': '"Welcome back, friend! I\'ve set aside some special items for you."',
      'revered': '"A valued customer! Let me show you my finest goods."',
      'exalted': '"My most honored patron! Everything in this shop is at your disposal."'
    };

    return greetings[this.reputation.tier] || greetings['neutral'];
  }

  /**
   * Get a human-readable label for a reputation tier.
   *
   * @param {string} tier - The reputation tier
   * @returns {string} Formatted tier label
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
   * Get the reputation tier thresholds for the progress bar.
   *
   * @returns {Array} Array of {tier, points} objects
   */
  _getTierThresholds() {
    return [
      { tier: 'hated', points: -36000 },
      { tier: 'hostile', points: -12000 },
      { tier: 'unfriendly', points: -3000 },
      { tier: 'neutral', points: 0 },
      { tier: 'friendly', points: 3000 },
      { tier: 'honored', points: 9000 },
      { tier: 'revered', points: 21000 },
      { tier: 'exalted', points: 42000 }
    ];
  }

  // ─── Restock Timer ────────────────────────────────────────────────

  /**
   * Start the restock timer countdown.
   * Updates the display every second and refreshes inventory when it hits 0.
   */
  _startRestockTimer() {
    this._stopRestockTimer();

    if (this.restockTimer <= 0) return;

    this._restockInterval = setInterval(() => {
      this.restockTimer--;

      this._updateRestockTimer();

      if (this.restockTimer <= 0) {
        this._onRestockComplete();
      }
    }, 1000);
  }

  /**
   * Stop the restock timer.
   */
  _stopRestockTimer() {
    if (this._restockInterval) {
      clearInterval(this._restockInterval);
      this._restockInterval = null;
    }
  }

  /**
   * Handle restock timer completion.
   * Reloads vendor inventory from server.
   */
  async _onRestockComplete() {
    this._stopRestockTimer();

    if (window.NotificationManager) {
      window.NotificationManager.show(`${this.currentVendor?.name || 'Vendor'} inventory has been restocked!`, 'info');
    }

    // Reload inventory
    if (window.GameAPI && window.GameAPI.getVendorInventory) {
      try {
        const response = await window.GameAPI.getVendorInventory(this.currentVendor?.id);
        this.inventory = response.items || [];
        this.restockTimer = response.restockTimer || 0;

        if (this.restockTimer > 0) {
          this._startRestockTimer();
        }

        this._renderBuyGrid();
      } catch (error) {
        console.error('[VendorUI] Restock failed:', error);
      }
    }
  }

  // ─── Utility Methods ──────────────────────────────────────────────

  /**
   * Format remaining time until an item expires from buyback.
   *
   * @param {number} expiresAt - Timestamp when the item expires
   * @returns {string} Human-readable time remaining
   */
  _formatTimeRemaining(expiresAt) {
    const now = Date.now();
    const diffMs = expiresAt - now;

    if (diffMs <= 0) return 'Expired';

    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMin / 60);

    if (diffHr > 0) {
      const remainingMin = diffMin % 60;
      return `${diffHr}h ${remainingMin}m`;
    }

    return `${diffMin}m`;
  }

  // ─── Cleanup ──────────────────────────────────────────────────────

  /**
   * Clean up all timers, animations, and state.
   */
  destroy() {
    this._stopRestockTimer();
    this._closeHaggleOverlay();

    this.currentVendor = null;
    this.inventory = [];
    this.playerInventory = [];
    this.buybackItems = [];
    this.selectedSellItem = null;
    this.selectedBuybackItem = null;
  }
}

// Export as global singleton
window.VendorUI = new VendorUI();
