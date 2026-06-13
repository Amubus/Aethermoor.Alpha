/**
 * Aethermoor - Trade UI (Phase 3)
 * 
 * Exchange/trade panel with:
 * - Listing grid with search, filters, sorting, pagination
 * - Create listing form with item selection and pricing
 * - Purchase flow with confirmation dialogs
 * - Player-to-player trade window with 3-second countdown
 * - Real-time updates via WebSocket events
 * 
 * References:
 * - window.GameState: Player inventory, gold, trade state
 * - window.GameAPI: Server communication (listings, trades)
 * - window.PanelManager: Panel open/close management
 * - window.NotificationManager: Toast notifications
 * - window.TooltipManager: Item tooltip display
 */
class TradeUI {
  constructor() {
    this.listings = [];
    this.myListings = [];
    this.searchTerm = '';
    this.filters = {
      type: 'all',       // all, weapon, armor, jewel, currency, flask, gem
      rarity: 'all',     // all, normal, magic, rare, unique
      minPrice: 0,
      maxPrice: Infinity,
      sortBy: 'price',   // price, name, ilvl, date
      sortDir: 'asc'     // asc, desc
    };
    this.selectedListing = null;
    this.isCreatingListing = false;
    this.listingItem = null;
    this.listingPrice = 0;
    this.listingCurrency = 'gold';
    this.tradeWindow = null;
    this.currentPage = 1;
    this.perPage = 20;
    this.totalPages = 1;
    this.isLoading = false;
    this.listingFormErrors = [];
    this.tradeCountdown = 0;
    this.tradeCountdownTimer = null;
    this.tradeLocked = false;
    this._haggleCooldowns = new Map();
    this._restockTimers = new Map();
    this._tradeUpdateHandler = null;
  }

  // ─── Initialization ───────────────────────────────────────────────

  /**
   * Build the trade panel DOM, bind events, load initial data.
   * Called once during game boot or when the trade panel is first opened.
   */
  init() {
    this._buildPanel();
    this._bindEvents();
    this._registerTradeUpdateHandler();
    this.loadListings();
  }

  /**
   * Construct the full trade panel HTML structure and inject it.
   * Creates: search bar, filter controls, listing grid, pagination,
   * create listing form, selected listing details, trade window.
   */
  _buildPanel() {
    const container = document.getElementById('trade-panel');
    if (!container) return;

    container.innerHTML = `
      <!-- Trade Panel Header -->
      <div class="trade-panel-header">
        <h2 class="panel-title">Trade Exchange</h2>
        <div class="trade-panel-actions">
          <button id="trade-create-listing-btn" class="btn btn-gold" title="Create a new listing">
            + Create Listing
          </button>
          <button id="trade-my-listings-btn" class="btn btn-secondary" title="View your active listings">
            My Listings
          </button>
          <button id="trade-close-btn" class="btn btn-close" title="Close trade panel">&times;</button>
        </div>
      </div>

      <!-- Search & Filter Bar -->
      <div class="trade-search-bar">
        <div class="trade-search-input-wrapper">
          <input
            type="text"
            id="trade-search-input"
            class="search-input"
            placeholder="Search items by name..."
            autocomplete="off"
          />
          <button id="trade-search-clear" class="search-clear-btn hidden">&times;</button>
        </div>

        <div class="trade-filters">
          <select id="trade-filter-type" class="filter-select" title="Filter by item type">
            <option value="all">All Types</option>
            <option value="weapon">Weapons</option>
            <option value="armor">Armor</option>
            <option value="jewel">Jewels</option>
            <option value="currency">Currency</option>
            <option value="flask">Flasks</option>
            <option value="gem">Gems</option>
          </select>

          <select id="trade-filter-rarity" class="filter-select" title="Filter by rarity">
            <option value="all">All Rarities</option>
            <option value="normal">Normal</option>
            <option value="magic">Magic</option>
            <option value="rare">Rare</option>
            <option value="unique">Unique</option>
          </select>

          <div class="price-range-inputs">
            <input
              type="number"
              id="trade-filter-min-price"
              class="price-input"
              placeholder="Min price"
              min="0"
              title="Minimum price filter"
            />
            <span class="price-separator">-</span>
            <input
              type="number"
              id="trade-filter-max-price"
              class="price-input"
              placeholder="Max price"
              min="0"
              title="Maximum price filter"
            />
          </div>

          <select id="trade-sort-by" class="filter-select" title="Sort listings by">
            <option value="price">Sort: Price</option>
            <option value="name">Sort: Name</option>
            <option value="ilvl">Sort: Item Level</option>
            <option value="date">Sort: Date Listed</option>
          </select>

          <button id="trade-sort-dir-btn" class="btn btn-icon" title="Toggle sort direction">
            &#x2191;
          </button>

          <button id="trade-apply-filters-btn" class="btn btn-primary" title="Apply filters">
            Apply
          </button>
        </div>
      </div>

      <!-- Main Content Area -->
      <div class="trade-main-content">
        <!-- Listing Grid -->
        <div class="trade-listing-grid-wrapper">
          <div id="trade-listing-grid" class="trade-listing-grid">
            <div class="trade-loading-indicator">Loading listings...</div>
          </div>

          <!-- Pagination -->
          <div id="trade-pagination" class="trade-pagination">
            <button id="trade-page-prev" class="btn btn-page" disabled>&laquo; Prev</button>
            <span id="trade-page-info" class="page-info">Page 1 of 1</span>
            <button id="trade-page-next" class="btn btn-page" disabled>Next &raquo;</button>
          </div>
        </div>

        <!-- Selected Listing Details -->
        <div id="trade-listing-details" class="trade-listing-details hidden">
          <div class="listing-details-header">
            <h3 id="listing-detail-name" class="listing-name">Item Name</h3>
            <button id="listing-detail-close" class="btn btn-close">&times;</button>
          </div>
          <div id="listing-detail-tooltip" class="listing-tooltip"></div>
          <div class="listing-seller-info">
            <span>Seller: <strong id="listing-seller-name">Unknown</strong></span>
            <span>Listed: <strong id="listing-date">-</strong></span>
          </div>
          <div class="listing-purchase-section">
            <span class="listing-price-display" id="listing-price-display">0 gold</span>
            <button id="listing-buy-btn" class="btn btn-gold btn-buy">
              Purchase
            </button>
          </div>
        </div>
      </div>

      <!-- Create Listing Form (overlay) -->
      <div id="trade-create-listing-form" class="trade-create-form hidden">
        <div class="create-form-header">
          <h3>Create New Listing</h3>
          <button id="create-form-close" class="btn btn-close">&times;</button>
        </div>
        <div class="create-form-body">
          <div class="form-section">
            <label class="form-label">Select Item from Inventory</label>
            <div id="create-form-item-grid" class="create-form-item-grid"></div>
            <div id="create-form-selected-item" class="create-form-selected-item hidden">
              <span>Selected: <strong id="create-form-item-name">-</strong></span>
              <span class="item-tradeable-status" id="create-form-tradeable-status"></span>
            </div>
          </div>
          <div class="form-section">
            <label class="form-label" for="create-form-price">Price</label>
            <div class="price-input-row">
              <input
                type="number"
                id="create-form-price"
                class="form-input"
                placeholder="Enter price"
                min="1"
                value="0"
              />
              <select id="create-form-currency" class="form-select">
                <option value="gold">Gold</option>
                <option value="silver">Silver</option>
                <option value="platinum">Platinum</option>
              </select>
            </div>
          </div>
          <div class="form-section">
            <label class="form-label" for="create-form-duration">Listing Duration</label>
            <select id="create-form-duration" class="form-select">
              <option value="24">24 hours</option>
              <option value="72" selected>3 days</option>
              <option value="168">7 days</option>
            </select>
          </div>
          <div id="create-form-errors" class="form-errors hidden"></div>
          <button id="create-form-submit-btn" class="btn btn-gold btn-block">
            Create Listing
          </button>
        </div>
      </div>

      <!-- My Listings View (overlay) -->
      <div id="trade-my-listings-view" class="trade-my-listings hidden">
        <div class="my-listings-header">
          <h3>My Active Listings</h3>
          <button id="my-listings-close" class="btn btn-close">&times;</button>
        </div>
        <div id="trade-my-listings-grid" class="trade-my-listings-grid"></div>
      </div>

      <!-- Player-to-Player Trade Window (overlay) -->
      <div id="trade-window" class="trade-window hidden">
        <div class="trade-window-header">
          <h3>Trade with <span id="trade-window-partner-name">Player</span></h3>
          <button id="trade-window-close" class="btn btn-close">&times;</button>
        </div>
        <div class="trade-window-body">
          <!-- Player's Offer Side -->
          <div class="trade-side" id="trade-side-player">
            <div class="trade-side-header">
              <span class="trade-side-title">Your Offer</span>
              <label class="trade-accept-checkbox">
                <input type="checkbox" id="trade-player-accept" />
                Accept
              </label>
            </div>
            <div id="trade-player-items" class="trade-items-grid">
              <!-- Item slots populated from inventory -->
            </div>
            <div class="trade-gold-input">
              <label>Gold:</label>
              <input
                type="number"
                id="trade-player-gold-input"
                class="form-input"
                min="0"
                value="0"
                placeholder="0"
              />
            </div>
          </div>

          <!-- Trade Status / Countdown -->
          <div class="trade-center-panel">
            <div id="trade-countdown-display" class="trade-countdown hidden">
              <span class="countdown-number" id="trade-countdown-number">3</span>
              <span class="countdown-label">seconds remaining</span>
            </div>
            <div id="trade-status-text" class="trade-status-text">
              Both players must accept to trade
            </div>
            <div class="trade-actions">
              <button id="trade-lock-btn" class="btn btn-primary">Lock Trade</button>
              <button id="trade-cancel-btn" class="btn btn-danger">Cancel Trade</button>
            </div>
          </div>

          <!-- Partner's Offer Side -->
          <div class="trade-side" id="trade-side-partner">
            <div class="trade-side-header">
              <span class="trade-side-title" id="trade-partner-side-title">Partner's Offer</span>
              <span id="trade-partner-accept-status" class="trade-accept-status">Not Accepted</span>
            </div>
            <div id="trade-partner-items" class="trade-items-grid">
              <!-- Partner's offered items (read-only) -->
            </div>
            <div class="trade-gold-display">
              <label>Gold:</label>
              <span id="trade-partner-gold-display">0</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Bind all DOM event listeners for the trade panel.
   * Handles search, filters, pagination, listing selection,
   * purchase, creation, cancellation, and player-to-player trade.
   */
  _bindEvents() {
    // Search
    const searchInput = document.getElementById('trade-search-input');
    const searchClear = document.getElementById('trade-search-clear');
    searchInput?.addEventListener('input', (e) => {
      this.searchTerm = e.target.value.trim();
      searchClear?.classList.toggle('hidden', !this.searchTerm);
      this._debounceSearch();
    });
    searchClear?.addEventListener('click', () => {
      searchInput.value = '';
      this.searchTerm = '';
      searchClear.classList.add('hidden');
      this.currentPage = 1;
      this.loadListings({ search: '', ...this.filters });
    });

    // Filters
    document.getElementById('trade-filter-type')?.addEventListener('change', (e) => {
      this.filters.type = e.target.value;
      this.applyFilters();
    });
    document.getElementById('trade-filter-rarity')?.addEventListener('change', (e) => {
      this.filters.rarity = e.target.value;
      this.applyFilters();
    });
    document.getElementById('trade-sort-by')?.addEventListener('change', (e) => {
      this.filters.sortBy = e.target.value;
      this.applyFilters();
    });
    document.getElementById('trade-sort-dir-btn')?.addEventListener('click', () => {
      this.filters.sortDir = this.filters.sortDir === 'asc' ? 'desc' : 'asc';
      const btn = document.getElementById('trade-sort-dir-btn');
      if (btn) btn.textContent = this.filters.sortDir === 'asc' ? '\u2191' : '\u2193';
      this.applyFilters();
    });
    document.getElementById('trade-apply-filters-btn')?.addEventListener('click', () => {
      const minPrice = parseFloat(document.getElementById('trade-filter-min-price')?.value || '0');
      const maxPrice = parseFloat(document.getElementById('trade-filter-max-price')?.value || 'Infinity');
      this.filters.minPrice = isNaN(minPrice) ? 0 : minPrice;
      this.filters.maxPrice = isNaN(maxPrice) ? Infinity : maxPrice;
      this.applyFilters();
    });

    // Pagination
    document.getElementById('trade-page-prev')?.addEventListener('click', () => {
      if (this.currentPage > 1) {
        this.currentPage--;
        this.loadListings({ page: this.currentPage, ...this.filters });
      }
    });
    document.getElementById('trade-page-next')?.addEventListener('click', () => {
      if (this.currentPage < this.totalPages) {
        this.currentPage++;
        this.loadListings({ page: this.currentPage, ...this.filters });
      }
    });

    // Create listing
    document.getElementById('trade-create-listing-btn')?.addEventListener('click', () => {
      this._openCreateListingForm();
    });
    document.getElementById('create-form-close')?.addEventListener('click', () => {
      this._closeCreateListingForm();
    });
    document.getElementById('create-form-submit-btn')?.addEventListener('click', () => {
      this._submitCreateListing();
    });

    // My listings
    document.getElementById('trade-my-listings-btn')?.addEventListener('click', () => {
      this._openMyListings();
    });
    document.getElementById('my-listings-close')?.addEventListener('click', () => {
      this._closeMyListings();
    });

    // Listing details
    document.getElementById('listing-detail-close')?.addEventListener('click', () => {
      this._closeListingDetails();
    });
    document.getElementById('listing-buy-btn')?.addEventListener('click', () => {
      if (this.selectedListing) {
        this.purchaseListing(this.selectedListing.id);
      }
    });

    // Trade window
    document.getElementById('trade-window-close')?.addEventListener('click', () => {
      this.cancelTrade();
    });
    document.getElementById('trade-lock-btn')?.addEventListener('click', () => {
      this.acceptTrade();
    });
    document.getElementById('trade-cancel-btn')?.addEventListener('click', () => {
      this.cancelTrade();
    });
    document.getElementById('trade-player-gold-input')?.addEventListener('input', (e) => {
      const amount = Math.max(0, parseInt(e.target.value) || 0);
      this.setTradeGold(amount);
    });
    document.getElementById('trade-player-accept')?.addEventListener('change', (e) => {
      if (e.target.checked) {
        this.acceptTrade();
      } else {
        this.tradeLocked = false;
        this._updateTradeStatus('Trade unlocked');
      }
    });

    // Close button
    document.getElementById('trade-close-btn')?.addEventListener('click', () => {
      if (window.PanelManager) {
        window.PanelManager.close('trade');
      }
    });
  }

  /**
   * Register a WebSocket handler to receive real-time trade updates
   * from the server (new listings, purchases, trade invites, etc.).
   */
  _registerTradeUpdateHandler() {
    if (!window.GameAPI || !window.GameAPI.onTradeUpdate) return;

    this._tradeUpdateHandler = (data) => {
      switch (data.type) {
        case 'new_listing':
          this.listings.unshift(data.listing);
          this.render();
          if (window.NotificationManager) {
            window.NotificationManager.show(`New listing: ${data.listing.itemName}`, 'info');
          }
          break;
        case 'listing_sold':
          this._handleListingSold(data.listingId, data.buyer);
          break;
        case 'listing_expired':
          this._handleListingExpired(data.listingId);
          break;
        case 'listing_cancelled':
          this._handleListingCancelled(data.listingId);
          break;
        case 'trade_invite':
          this._handleTradeInvite(data.fromPlayer, data.tradeData);
          break;
        case 'trade_update':
          this._handleTradeUpdate(data.tradeData);
          break;
        case 'trade_completed':
          this._handleTradeCompleted(data.tradeData);
          break;
        case 'trade_cancelled':
          this._handleTradeCancelled(data.reason);
          break;
      }
    };

    window.GameAPI.onTradeUpdate(this._tradeUpdateHandler);
  }

  // ─── Search & Filter ──────────────────────────────────────────────

  /**
   * Debounced search to avoid excessive server requests while typing.
   * Waits 300ms after the last keystroke before triggering a search.
   */
  _debounceSearch() {
    clearTimeout(this._searchDebounceTimer);
    this._searchDebounceTimer = setTimeout(() => {
      this.currentPage = 1;
      this.loadListings({ search: this.searchTerm, ...this.filters });
    }, 300);
  }

  /**
   * Apply current filter settings and reload listings from server.
   * Resets to page 1 whenever filters change.
   */
  applyFilters() {
    this.currentPage = 1;
    this.loadListings({ ...this.filters });
  }

  // ─── Data Loading ─────────────────────────────────────────────────

  /**
   * Fetch trade listings from the server with the given parameters.
   * Handles loading state, pagination calculation, and renders results.
   *
   * @param {Object} params - Query parameters for the server request
   */
  async loadListings(params = {}) {
    if (this.isLoading) return;
    this.isLoading = true;

    const grid = document.getElementById('trade-listing-grid');
    if (grid) {
      grid.innerHTML = '<div class="trade-loading-indicator">Loading listings...</div>';
    }

    try {
      const query = {
        page: params.page || this.currentPage,
        perPage: this.perPage,
        search: params.search || this.searchTerm,
        type: params.type || this.filters.type,
        rarity: params.rarity || this.filters.rarity,
        minPrice: params.minPrice ?? this.filters.minPrice,
        maxPrice: params.maxPrice ?? this.filters.maxPrice,
        sortBy: params.sortBy || this.filters.sortBy,
        sortDir: params.sortDir || this.filters.sortDir
      };

      let response;
      if (window.GameAPI && window.GameAPI.getTradeListings) {
        response = await window.GameAPI.getTradeListings(query);
      } else {
        // Fallback: use local listings if no API available
        response = { listings: this.listings, total: this.listings.length, page: 1, totalPages: 1 };
      }

      this.listings = response.listings || [];
      this.totalPages = response.totalPages || 1;
      this.currentPage = response.page || 1;

      this.render();
    } catch (error) {
      console.error('[TradeUI] Failed to load listings:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to load trade listings', 'error');
      }
      if (grid) {
        grid.innerHTML = '<div class="trade-error">Failed to load listings. Please try again.</div>';
      }
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Load the player's own active listings from the server.
   */
  async loadMyListings() {
    try {
      let response;
      if (window.GameAPI && window.GameAPI.getMyListings) {
        response = await window.GameAPI.getMyListings();
      } else {
        response = { listings: this.myListings };
      }
      this.myListings = response.listings || [];
      this._renderMyListings();
    } catch (error) {
      console.error('[TradeUI] Failed to load my listings:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to load your listings', 'error');
      }
    }
  }

  // ─── Rendering ────────────────────────────────────────────────────

  /**
   * Master render function. Updates all visible parts of the trade panel
   * based on current state: listing grid, pagination, selected details, forms.
   */
  render() {
    this._renderListingGrid();
    this._renderPagination();
    this._renderListingDetails();
    this._renderCreateListingForm();
    if (this.tradeWindow) {
      this._renderTradeWindow();
    }
  }

  /**
   * Render the filtered and sorted listing grid.
   * Each listing shows item icon, name, rarity color, price, and seller.
   */
  _renderListingGrid() {
    const grid = document.getElementById('trade-listing-grid');
    if (!grid) return;

    if (this.listings.length === 0) {
      grid.innerHTML = `
        <div class="trade-empty-state">
          <div class="empty-icon">&#x1F4E6;</div>
          <p>No listings found</p>
          <p class="empty-hint">Try adjusting your filters or create a new listing</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = this.listings.map((listing) => {
      const rarityClass = `rarity-${listing.rarity || 'normal'}`;
      const typeIcon = this._getTypeIcon(listing.type);
      const priceDisplay = this._formatPrice(listing.price, listing.currency);
      const timeAgo = this._timeAgo(listing.createdAt);
      const isSelected = this.selectedListing && this.selectedListing.id === listing.id;

      return `
        <div
          class="trade-listing-card ${rarityClass} ${isSelected ? 'selected' : ''}"
          data-listing-id="${listing.id}"
          onclick="window.TradeUI.selectListing('${listing.id}')"
        >
          <div class="listing-card-icon">
            <span class="item-type-icon">${typeIcon}</span>
            ${listing.itemImage ? `<img src="${listing.itemImage}" alt="${listing.itemName}" class="item-thumbnail" />` : ''}
          </div>
          <div class="listing-card-info">
            <div class="listing-card-name ${rarityClass}">${listing.itemName || 'Unknown Item'}</div>
            <div class="listing-card-meta">
              <span class="listing-card-type">${listing.type || 'item'}</span>
              ${listing.itemLevel ? `<span class="listing-card-ilvl">ilvl ${listing.itemLevel}</span>` : ''}
            </div>
            <div class="listing-card-seller">
              Seller: ${listing.sellerName || 'Unknown'}
            </div>
          </div>
          <div class="listing-card-price">
            <div class="price-amount">${priceDisplay}</div>
            <div class="price-time">${timeAgo}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Render pagination controls based on current page and total pages.
   */
  _renderPagination() {
    const prevBtn = document.getElementById('trade-page-prev');
    const nextBtn = document.getElementById('trade-page-next');
    const pageInfo = document.getElementById('trade-page-info');

    if (prevBtn) prevBtn.disabled = this.currentPage <= 1;
    if (nextBtn) nextBtn.disabled = this.currentPage >= this.totalPages;
    if (pageInfo) pageInfo.textContent = `Page ${this.currentPage} of ${this.totalPages}`;
  }

  /**
   * Render the selected listing details panel with full item tooltip,
   * seller information, and purchase button.
   */
  _renderListingDetails() {
    const container = document.getElementById('trade-listing-details');
    if (!container) return;

    if (!this.selectedListing) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');

    const listing = this.selectedListing;
    const nameEl = document.getElementById('listing-detail-name');
    const tooltipEl = document.getElementById('listing-detail-tooltip');
    const sellerEl = document.getElementById('listing-seller-name');
    const dateEl = document.getElementById('listing-date');
    const priceEl = document.getElementById('listing-price-display');
    const buyBtn = document.getElementById('listing-buy-btn');

    if (nameEl) {
      nameEl.textContent = listing.itemName || 'Unknown Item';
      nameEl.className = `listing-name rarity-${listing.rarity || 'normal'}`;
    }
    if (tooltipEl) {
      tooltipEl.innerHTML = this._buildItemTooltip(listing);
    }
    if (sellerEl) sellerEl.textContent = listing.sellerName || 'Unknown';
    if (dateEl) dateEl.textContent = this._formatDate(listing.createdAt);
    if (priceEl) priceEl.textContent = this._formatPrice(listing.price, listing.currency);

    // Check if player can afford the item
    const playerGold = window.GameState?.player?.gold || 0;
    const canAfford = listing.currency === 'gold' ? playerGold >= listing.price : true;

    if (buyBtn) {
      buyBtn.disabled = !canAfford;
      buyBtn.textContent = canAfford ? 'Purchase' : 'Not Enough Gold';
      buyBtn.classList.toggle('btn-disabled', !canAfford);
    }
  }

  /**
   * Render the create listing form with the player's inventory items
   * available for listing.
   */
  _renderCreateListingForm() {
    if (!this.isCreatingListing) return;

    const itemGrid = document.getElementById('create-form-item-grid');
    if (!itemGrid) return;

    const inventory = window.GameState?.player?.inventory || [];
    const tradeableItems = inventory.filter(item => {
      // Skip items that are already listed, soulbound, or quest items
      if (item.soulbound || item.questItem || item.isListed) return false;
      // Skip items currently in a trade
      if (this.tradeWindow && this.tradeWindow.playerItems?.some(i => i.id === item.id)) return false;
      return true;
    });

    if (tradeableItems.length === 0) {
      itemGrid.innerHTML = '<div class="create-form-empty">No tradeable items in inventory</div>';
      return;
    }

    itemGrid.innerHTML = tradeableItems.map((item, index) => {
      const isSelected = this.listingItem && this.listingItem.id === item.id;
      return `
        <div
          class="create-form-item-slot rarity-${item.rarity || 'normal'} ${isSelected ? 'selected' : ''}"
          data-item-index="${index}"
          onclick="window.TradeUI._selectListingItem(${index})"
          onmouseenter="window.TooltipManager?.show(event, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
          onmouseleave="window.TooltipManager?.hide()"
        >
          ${item.icon ? `<img src="${item.icon}" alt="${item.name}" />` : `<div class="item-placeholder"></div>`}
          <span class="item-name-label">${item.name}</span>
        </div>
      `;
    }).join('');

    // Update selected item display
    const selectedContainer = document.getElementById('create-form-selected-item');
    const selectedName = document.getElementById('create-form-item-name');
    const tradeableStatus = document.getElementById('create-form-tradeable-status');

    if (this.listingItem) {
      selectedContainer?.classList.remove('hidden');
      if (selectedName) selectedName.textContent = this.listingItem.name;
      if (tradeableStatus) {
        tradeableStatus.textContent = 'Tradeable';
        tradeableStatus.className = 'item-tradeable-status tradeable';
      }
    } else {
      selectedContainer?.classList.add('hidden');
    }
  }

  // ─── Listing Selection ────────────────────────────────────────────

  /**
   * Select a listing to view its details in the side panel.
   * Shows full item tooltip, seller info, and purchase button.
   *
   * @param {string} listingId - The ID of the listing to select
   */
  selectListing(listingId) {
    const listing = this.listings.find(l => l.id === listingId);
    if (!listing) {
      console.warn('[TradeUI] Listing not found:', listingId);
      return;
    }

    this.selectedListing = listing;

    // Show tooltip via TooltipManager if available
    if (window.TooltipManager) {
      const tooltipEl = document.getElementById('listing-detail-tooltip');
      if (tooltipEl) {
        window.TooltipManager.showForElement(listing.item || listing, tooltipEl);
      }
    }

    this._renderListingDetails();
    this._renderListingGrid(); // Re-render to update selection highlight
  }

  /**
   * Close the listing details panel and deselect.
   */
  _closeListingDetails() {
    this.selectedListing = null;
    const container = document.getElementById('trade-listing-details');
    if (container) container.classList.add('hidden');
    this._renderListingGrid();
  }

  // ─── Purchase ─────────────────────────────────────────────────────

  /**
   * Purchase a listing. Shows a confirmation dialog with the item details
   * and price, then sends the purchase request to the server.
   *
   * @param {string} listingId - The ID of the listing to purchase
   */
  async purchaseListing(listingId) {
    const listing = this.listings.find(l => l.id === listingId);
    if (!listing) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Listing not found', 'error');
      }
      return;
    }

    // Verify the player has enough currency
    const playerGold = window.GameState?.player?.gold || 0;
    if (listing.currency === 'gold' && playerGold < listing.price) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Not enough gold to purchase this item', 'error');
      }
      return;
    }

    // Show confirmation dialog
    const confirmed = await this._showPurchaseConfirmation(listing);
    if (!confirmed) return;

    try {
      let result;
      if (window.GameAPI && window.GameAPI.purchaseListing) {
        result = await window.GameAPI.purchaseListing(listingId);
      } else {
        throw new Error('GameAPI.purchaseListing not available');
      }

      if (result && result.success) {
        // Remove the listing from the grid
        this.listings = this.listings.filter(l => l.id !== listingId);

        // Add the item to player inventory via GameState
        if (window.GameState && result.item) {
          window.GameState.addItemToInventory(result.item);
        }

        // Deselect if this was the selected listing
        if (this.selectedListing && this.selectedListing.id === listingId) {
          this._closeListingDetails();
        }

        this.render();

        if (window.NotificationManager) {
          window.NotificationManager.show(`Purchased ${listing.itemName} for ${this._formatPrice(listing.price, listing.currency)}`, 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Purchase failed', 'error');
        }
      }
    } catch (error) {
      console.error('[TradeUI] Purchase failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Purchase failed: ' + error.message, 'error');
      }
    }
  }

  /**
   * Show a confirmation dialog before purchasing.
   * Returns a Promise that resolves to true/false.
   *
   * @param {Object} listing - The listing being purchased
   * @returns {Promise<boolean>}
   */
  _showPurchaseConfirmation(listing) {
    return new Promise((resolve) => {
      if (window.showDialog && window.showDialog.confirm) {
        window.showDialog.confirm(
          `Purchase ${listing.itemName} for ${this._formatPrice(listing.price, listing.currency)}?`,
          () => resolve(true),
          () => resolve(false)
        );
      } else {
        // Fallback: simple confirm
        resolve(window.confirm(`Purchase ${listing.itemName} for ${this._formatPrice(listing.price, listing.currency)}?`));
      }
    });
  }

  // ─── Create Listing ───────────────────────────────────────────────

  /**
   * Open the create listing form overlay and populate with player inventory.
   */
  _openCreateListingForm() {
    this.isCreatingListing = true;
    this.listingItem = null;
    this.listingPrice = 0;
    this.listingCurrency = 'gold';
    this.listingFormErrors = [];

    const form = document.getElementById('trade-create-listing-form');
    if (form) form.classList.remove('hidden');

    // Reset form fields
    const priceInput = document.getElementById('create-form-price');
    if (priceInput) priceInput.value = '0';
    const currencySelect = document.getElementById('create-form-currency');
    if (currencySelect) currencySelect.value = 'gold';
    const durationSelect = document.getElementById('create-form-duration');
    if (durationSelect) durationSelect.value = '72';

    this._renderCreateListingForm();
  }

  /**
   * Close the create listing form and reset state.
   */
  _closeCreateListingForm() {
    this.isCreatingListing = false;
    this.listingItem = null;
    this.listingPrice = 0;
    this.listingFormErrors = [];

    const form = document.getElementById('trade-create-listing-form');
    if (form) form.classList.add('hidden');

    const errorsEl = document.getElementById('create-form-errors');
    if (errorsEl) {
      errorsEl.classList.add('hidden');
      errorsEl.innerHTML = '';
    }
  }

  /**
   * Select an item from inventory to list for sale.
   *
   * @param {number} inventoryIndex - Index in the player's inventory
   */
  _selectListingItem(inventoryIndex) {
    const inventory = window.GameState?.player?.inventory || [];
    const tradeableItems = inventory.filter(item => {
      if (item.soulbound || item.questItem || item.isListed) return false;
      if (this.tradeWindow && this.tradeWindow.playerItems?.some(i => i.id === item.id)) return false;
      return true;
    });

    const item = tradeableItems[inventoryIndex];
    if (!item) return;

    this.listingItem = item;

    // Auto-suggest a price based on item properties
    if (item.basePrice) {
      this.listingPrice = Math.ceil(item.basePrice * 1.5);
    } else {
      this.listingPrice = 0;
    }

    const priceInput = document.getElementById('create-form-price');
    if (priceInput) priceInput.value = this.listingPrice;

    this._renderCreateListingForm();
  }

  /**
   * Validate and submit the create listing form.
   * Checks for required fields, valid price, and item tradeability.
   */
  async _submitCreateListing() {
    this.listingFormErrors = [];

    // Validate item selection
    if (!this.listingItem) {
      this.listingFormErrors.push('Please select an item to list');
    }

    // Validate price
    const priceInput = document.getElementById('create-form-price');
    const price = parseInt(priceInput?.value || '0');
    if (price <= 0) {
      this.listingFormErrors.push('Price must be greater than 0');
    }

    // Validate currency
    const currencySelect = document.getElementById('create-form-currency');
    const currency = currencySelect?.value || 'gold';

    // Validate duration
    const durationSelect = document.getElementById('create-form-duration');
    const duration = parseInt(durationSelect?.value || '72');

    // Display errors
    if (this.listingFormErrors.length > 0) {
      const errorsEl = document.getElementById('create-form-errors');
      if (errorsEl) {
        errorsEl.innerHTML = this.listingFormErrors.map(e => `<div class="form-error">${e}</div>`).join('');
        errorsEl.classList.remove('hidden');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.createListing) {
        result = await window.GameAPI.createListing({
          itemId: this.listingItem.id,
          price: price,
          currency: currency,
          duration: duration
        });
      } else {
        throw new Error('GameAPI.createListing not available');
      }

      if (result && result.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show(`Listing created: ${this.listingItem.name} for ${this._formatPrice(price, currency)}`, 'success');
        }

        // Mark item as listed in inventory
        if (window.GameState && this.listingItem) {
          this.listingItem.isListed = true;
        }

        this._closeCreateListingForm();
        this.loadListings();
        this.loadMyListings();
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to create listing', 'error');
        }
      }
    } catch (error) {
      console.error('[TradeUI] Create listing failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to create listing: ' + error.message, 'error');
      }
    }
  }

  // ─── Cancel Listing ───────────────────────────────────────────────

  /**
   * Cancel an active listing and return the item to the player's inventory.
   *
   * @param {string} listingId - The ID of the listing to cancel
   */
  async cancelListing(listingId) {
    const confirmed = await this._showCancelConfirmation(listingId);
    if (!confirmed) return;

    try {
      let result;
      if (window.GameAPI && window.GameAPI.cancelListing) {
        result = await window.GameAPI.cancelListing(listingId);
      } else {
        throw new Error('GameAPI.cancelListing not available');
      }

      if (result && result.success) {
        // Remove from my listings
        this.myListings = this.myListings.filter(l => l.id !== listingId);

        // Unmark item in inventory
        if (window.GameState && result.item) {
          const invItem = window.GameState.player?.inventory?.find(i => i.id === result.item.id);
          if (invItem) invItem.isListed = false;
        }

        this._renderMyListings();

        if (window.NotificationManager) {
          window.NotificationManager.show('Listing cancelled, item returned to inventory', 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to cancel listing', 'error');
        }
      }
    } catch (error) {
      console.error('[TradeUI] Cancel listing failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to cancel listing: ' + error.message, 'error');
      }
    }
  }

  /**
   * Show confirmation dialog for cancelling a listing.
   *
   * @param {string} listingId
   * @returns {Promise<boolean>}
   */
  _showCancelConfirmation(listingId) {
    const listing = this.myListings.find(l => l.id === listingId);
    if (!listing) return Promise.resolve(false);

    return new Promise((resolve) => {
      if (window.showDialog && window.showDialog.confirm) {
        window.showDialog.confirm(
          `Cancel listing for ${listing.itemName}? The item will be returned to your inventory.`,
          () => resolve(true),
          () => resolve(false)
        );
      } else {
        resolve(window.confirm(`Cancel listing for ${listing.itemName}?`));
      }
    });
  }

  // ─── My Listings ──────────────────────────────────────────────────

  /**
   * Open the "My Listings" overlay showing the player's active listings.
   */
  _openMyListings() {
    const view = document.getElementById('trade-my-listings-view');
    if (view) view.classList.remove('hidden');
    this.loadMyListings();
  }

  /**
   * Close the "My Listings" overlay.
   */
  _closeMyListings() {
    const view = document.getElementById('trade-my-listings-view');
    if (view) view.classList.add('hidden');
  }

  /**
   * Render the player's own listings with cancel buttons.
   */
  _renderMyListings() {
    const grid = document.getElementById('trade-my-listings-grid');
    if (!grid) return;

    if (this.myListings.length === 0) {
      grid.innerHTML = '<div class="trade-empty-state"><p>You have no active listings</p></div>';
      return;
    }

    grid.innerHTML = this.myListings.map((listing) => {
      const timeLeft = this._timeRemaining(listing.expiresAt);
      return `
        <div class="my-listing-card rarity-${listing.rarity || 'normal'}">
          <div class="my-listing-info">
            <div class="my-listing-name rarity-${listing.rarity || 'normal'}">${listing.itemName}</div>
            <div class="my-listing-price">${this._formatPrice(listing.price, listing.currency)}</div>
            <div class="my-listing-time">Time left: ${timeLeft}</div>
          </div>
          <button
            class="btn btn-danger btn-sm"
            onclick="event.stopPropagation(); window.TradeUI.cancelListing('${listing.id}')"
          >
            Cancel
          </button>
        </div>
      `;
    }).join('');
  }

  // ─── Player-to-Player Trade ───────────────────────────────────────

  /**
   * Open the player-to-player trade window.
   * Both players see a mirrored UI with item slots and gold input.
   *
   * @param {string} otherPlayerId - The ID of the player to trade with
   * @param {Object} tradeData - Optional initial trade data from server
   */
  openTradeWindow(otherPlayerId, tradeData = null) {
    this.tradeWindow = {
      partnerId: otherPlayerId,
      partnerName: tradeData?.partnerName || otherPlayerId,
      playerItems: [],
      partnerItems: tradeData?.partnerItems || [],
      playerGold: 0,
      partnerGold: tradeData?.partnerGold || 0,
      playerAccepted: false,
      partnerAccepted: tradeData?.partnerAccepted || false,
      phase: 'negotiating', // negotiating, countdown, executing
      countdown: 0
    };

    const tradeWindow = document.getElementById('trade-window');
    if (tradeWindow) tradeWindow.classList.remove('hidden');

    const partnerNameEl = document.getElementById('trade-window-partner-name');
    if (partnerNameEl) partnerNameEl.textContent = this.tradeWindow.partnerName;

    // Reset accept checkbox
    const acceptCheckbox = document.getElementById('trade-player-accept');
    if (acceptCheckbox) acceptCheckbox.checked = false;

    this._renderTradeWindow();
    this._renderPlayerTradeItems();
  }

  /**
   * Render the trade window with current state.
   */
  _renderTradeWindow() {
    if (!this.tradeWindow) return;

    // Player items grid
    this._renderPlayerTradeItems();

    // Partner items grid (read-only)
    const partnerItemsGrid = document.getElementById('trade-partner-items');
    if (partnerItemsGrid) {
      partnerItemsGrid.innerHTML = this.tradeWindow.partnerItems.map((item, index) => `
        <div
          class="trade-item-slot rarity-${item.rarity || 'normal'}"
          onmouseenter="window.TooltipManager?.show(event, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
          onmouseleave="window.TooltipManager?.hide()"
        >
          ${item.icon ? `<img src="${item.icon}" alt="${item.name}" />` : `<div class="item-placeholder"></div>`}
          <span class="trade-item-name">${item.name}</span>
        </div>
      `).join('') || '<div class="trade-item-slot empty">No items offered</div>';
    }

    // Gold displays
    const partnerGoldDisplay = document.getElementById('trade-partner-gold-display');
    if (partnerGoldDisplay) partnerGoldDisplay.textContent = this.tradeWindow.partnerGold;

    // Accept status
    const acceptStatus = document.getElementById('trade-partner-accept-status');
    if (acceptStatus) {
      acceptStatus.textContent = this.tradeWindow.partnerAccepted ? 'Accepted' : 'Not Accepted';
      acceptStatus.className = `trade-accept-status ${this.tradeWindow.partnerAccepted ? 'accepted' : 'pending'}`;
    }

    // Countdown display
    const countdownDisplay = document.getElementById('trade-countdown-display');
    const countdownNumber = document.getElementById('trade-countdown-number');
    if (this.tradeWindow.phase === 'countdown') {
      countdownDisplay?.classList.remove('hidden');
      if (countdownNumber) countdownNumber.textContent = this.tradeWindow.countdown;
    } else {
      countdownDisplay?.classList.add('hidden');
    }
  }

  /**
   * Render the player's trade item slots with inventory items available for trade.
   */
  _renderPlayerTradeItems() {
    const playerItemsGrid = document.getElementById('trade-player-items');
    if (!playerItemsGrid) return;

    const inventory = window.GameState?.player?.inventory || [];
    const tradeableItems = inventory.filter(item => {
      if (item.soulbound || item.questItem || item.isListed) return false;
      return !this.tradeWindow?.playerItems?.some(i => i.id === item.id);
    });

    // Show offered items first, then empty slots for adding
    const slots = [];

    // Render items already in the trade
    this.tradeWindow.playerItems.forEach((item, index) => {
      slots.push(`
        <div
          class="trade-item-slot rarity-${item.rarity || 'normal'} offered"
          onclick="window.TradeUI.removeTradeItem(${index})"
          onmouseenter="window.TooltipManager?.show(event, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
          onmouseleave="window.TooltipManager?.hide()"
        >
          ${item.icon ? `<img src="${item.icon}" alt="${item.name}" />` : `<div class="item-placeholder"></div>`}
          <span class="trade-item-name">${item.name}</span>
          <span class="remove-hint">Click to remove</span>
        </div>
      `);
    });

    // Render available items to add
    tradeableItems.slice(0, 12).forEach((item, index) => {
      slots.push(`
        <div
          class="trade-item-slot rarity-${item.rarity || 'normal'} available"
          onclick="window.TradeUI.addTradeItem(${this.tradeWindow.playerItems.length + index}, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
          onmouseenter="window.TooltipManager?.show(event, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
          onmouseleave="window.TooltipManager?.hide()"
        >
          ${item.icon ? `<img src="${item.icon}" alt="${item.name}" />` : `<div class="item-placeholder"></div>`}
          <span class="trade-item-name">${item.name}</span>
        </div>
      `);
    });

    playerItemsGrid.innerHTML = slots.join('') || '<div class="trade-item-slot empty">Click items to add to trade</div>';
  }

  /**
   * Add an item to the player's trade offer.
   * Resets acceptance state since the offer changed.
   *
   * @param {number} slotIndex - The slot index (not used directly, item is added to end)
   * @param {Object} item - The item to add to the trade
   */
  addTradeItem(slotIndex, item) {
    if (!this.tradeWindow || this.tradeWindow.phase !== 'negotiating') {
      if (window.NotificationManager) {
        window.NotificationManager.show('Cannot modify trade during countdown', 'warning');
      }
      return;
    }

    // Validate item is tradeable
    if (item.soulbound || item.questItem) {
      if (window.NotificationManager) {
        window.NotificationManager.show('This item cannot be traded', 'error');
      }
      return;
    }

    // Check for duplicates
    if (this.tradeWindow.playerItems.some(i => i.id === item.id)) return;

    this.tradeWindow.playerItems.push(item);

    // Reset acceptance when offer changes
    this.tradeWindow.playerAccepted = false;
    const acceptCheckbox = document.getElementById('trade-player-accept');
    if (acceptCheckbox) acceptCheckbox.checked = false;

    this._updateTradeStatus('Offer modified - both players must re-accept');
    this._renderTradeWindow();

    // Notify server
    if (window.GameAPI && window.GameAPI.updateTrade) {
      window.GameAPI.updateTrade({
        partnerId: this.tradeWindow.partnerId,
        playerItems: this.tradeWindow.playerItems,
        playerGold: this.tradeWindow.playerGold
      });
    }
  }

  /**
   * Remove an item from the player's trade offer.
   * Resets acceptance state since the offer changed.
   *
   * @param {number} index - Index in the playerItems array
   */
  removeTradeItem(index) {
    if (!this.tradeWindow || this.tradeWindow.phase !== 'negotiating') return;

    this.tradeWindow.playerItems.splice(index, 1);

    // Reset acceptance
    this.tradeWindow.playerAccepted = false;
    const acceptCheckbox = document.getElementById('trade-player-accept');
    if (acceptCheckbox) acceptCheckbox.checked = false;

    this._updateTradeStatus('Offer modified - both players must re-accept');
    this._renderTradeWindow();

    if (window.GameAPI && window.GameAPI.updateTrade) {
      window.GameAPI.updateTrade({
        partnerId: this.tradeWindow.partnerId,
        playerItems: this.tradeWindow.playerItems,
        playerGold: this.tradeWindow.playerGold
      });
    }
  }

  /**
   * Set the gold amount the player is offering in the trade.
   * Validates against player's actual gold balance.
   *
   * @param {number} amount - Gold amount to offer
   */
  setTradeGold(amount) {
    if (!this.tradeWindow || this.tradeWindow.phase !== 'negotiating') return;

    const playerGold = window.GameState?.player?.gold || 0;
    amount = Math.max(0, Math.min(amount, playerGold));

    this.tradeWindow.playerGold = amount;

    // Reset acceptance
    this.tradeWindow.playerAccepted = false;
    const acceptCheckbox = document.getElementById('trade-player-accept');
    if (acceptCheckbox) acceptCheckbox.checked = false;

    this._updateTradeStatus('Offer modified - both players must re-accept');

    if (window.GameAPI && window.GameAPI.updateTrade) {
      window.GameAPI.updateTrade({
        partnerId: this.tradeWindow.partnerId,
        playerItems: this.tradeWindow.playerItems,
        playerGold: this.tradeWindow.playerGold
      });
    }
  }

  /**
   * Accept the trade. If both players have accepted, start the 3-second
   * confirmation countdown. Either player can cancel during countdown.
   */
  acceptTrade() {
    if (!this.tradeWindow) return;

    if (this.tradeWindow.phase === 'countdown') {
      // Already in countdown, this is just confirming
      return;
    }

    if (this.tradeWindow.phase === 'executing') return;

    this.tradeWindow.playerAccepted = true;

    // Check if both players have accepted
    if (this.tradeWindow.partnerAccepted) {
      this._startTradeCountdown();
    } else {
      this._updateTradeStatus('Waiting for partner to accept...');

      // Send accept to server
      if (window.GameAPI && window.GameAPI.acceptTrade) {
        window.GameAPI.acceptTrade(this.tradeWindow.partnerId);
      }
    }
  }

  /**
   * Start the 3-second trade confirmation countdown.
   * During this time, either player can cancel the trade.
   */
  _startTradeCountdown() {
    this.tradeWindow.phase = 'countdown';
    this.tradeWindow.countdown = 3;

    this._updateTradeStatus('Trade executing in 3 seconds...');

    // Show countdown UI
    const countdownDisplay = document.getElementById('trade-countdown-display');
    const countdownNumber = document.getElementById('trade-countdown-number');
    if (countdownDisplay) countdownDisplay.classList.remove('hidden');
    if (countdownNumber) countdownNumber.textContent = '3';

    // Disable modifying the trade
    const lockBtn = document.getElementById('trade-lock-btn');
    if (lockBtn) {
      lockBtn.disabled = true;
      lockBtn.textContent = 'Executing...';
    }

    this.tradeCountdownTimer = setInterval(() => {
      this.tradeWindow.countdown--;

      if (countdownNumber) countdownNumber.textContent = this.tradeWindow.countdown;

      if (this.tradeWindow.countdown <= 0) {
        clearInterval(this.tradeCountdownTimer);
        this.tradeCountdownTimer = null;
        this._executeTrade();
      }
    }, 1000);
  }

  /**
   * Execute the trade after the countdown completes.
   * Sends the final trade execution request to the server.
   */
  async _executeTrade() {
    if (!this.tradeWindow) return;

    this.tradeWindow.phase = 'executing';
    this._updateTradeStatus('Executing trade...');

    try {
      let result;
      if (window.GameAPI && window.GameAPI.executeTrade) {
        result = await window.GameAPI.executeTrade(this.tradeWindow.partnerId);
      } else {
        throw new Error('GameAPI.executeTrade not available');
      }

      if (result && result.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show('Trade completed successfully!', 'success');
        }

        // Update local state
        if (window.GameState) {
          // Remove traded items from inventory
          this.tradeWindow.playerItems.forEach(tradedItem => {
            window.GameState.removeItemFromInventory(tradedItem.id);
          });

          // Add received items to inventory
          if (result.receivedItems) {
            result.receivedItems.forEach(item => {
              window.GameState.addItemToInventory(item);
            });
          }

          // Update gold
          if (result.goldChange !== undefined) {
            window.GameState.player.gold += result.goldChange;
          }
        }

        this._closeTradeWindow();
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Trade execution failed', 'error');
        }
        this.tradeWindow.phase = 'negotiating';
        this._updateTradeStatus('Trade failed - you can modify your offer');
        this._renderTradeWindow();
      }
    } catch (error) {
      console.error('[TradeUI] Trade execution failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Trade execution failed: ' + error.message, 'error');
      }
      this.tradeWindow.phase = 'negotiating';
      this._updateTradeStatus('Trade failed - you can modify your offer');
      this._renderTradeWindow();
    }
  }

  /**
   * Cancel the current trade. Can be done at any point, including
   * during the countdown phase.
   */
  cancelTrade() {
    if (!this.tradeWindow) return;

    // Clear countdown timer if active
    if (this.tradeCountdownTimer) {
      clearInterval(this.tradeCountdownTimer);
      this.tradeCountdownTimer = null;
    }

    // Notify server
    if (window.GameAPI && window.GameAPI.cancelTrade) {
      window.GameAPI.cancelTrade(this.tradeWindow.partnerId);
    }

    this._closeTradeWindow();

    if (window.NotificationManager) {
      window.NotificationManager.show('Trade cancelled', 'info');
    }
  }

  /**
   * Close the trade window and reset all trade state.
   */
  _closeTradeWindow() {
    if (this.tradeCountdownTimer) {
      clearInterval(this.tradeCountdownTimer);
      this.tradeCountdownTimer = null;
    }

    this.tradeWindow = null;

    const tradeWindow = document.getElementById('trade-window');
    if (tradeWindow) tradeWindow.classList.add('hidden');

    // Reset accept checkbox
    const acceptCheckbox = document.getElementById('trade-player-accept');
    if (acceptCheckbox) acceptCheckbox.checked = false;
  }

  /**
   * Update the trade status text displayed in the center panel.
   *
   * @param {string} message - Status message to display
   */
  _updateTradeStatus(message) {
    const statusEl = document.getElementById('trade-status-text');
    if (statusEl) statusEl.textContent = message;
  }

  // ─── WebSocket Event Handlers ─────────────────────────────────────

  /**
   * Handle a trade invite from another player.
   *
   * @param {string} fromPlayer - Player name who sent the invite
   * @param {Object} tradeData - Initial trade data
   */
  _handleTradeInvite(fromPlayer, tradeData) {
    if (window.NotificationManager) {
      window.NotificationManager.show(`${fromPlayer} wants to trade with you`, 'info');
    }

    // Auto-open trade window
    this.openTradeWindow(fromPlayer, tradeData);
  }

  /**
   * Handle a trade update from the server (partner modified their offer).
   *
   * @param {Object} tradeData - Updated trade data
   */
  _handleTradeUpdate(tradeData) {
    if (!this.tradeWindow) return;

    this.tradeWindow.partnerItems = tradeData.partnerItems || [];
    this.tradeWindow.partnerGold = tradeData.partnerGold || 0;
    this.tradeWindow.partnerAccepted = tradeData.partnerAccepted || false;

    // Reset player acceptance when partner modifies offer
    this.tradeWindow.playerAccepted = false;
    const acceptCheckbox = document.getElementById('trade-player-accept');
    if (acceptCheckbox) acceptCheckbox.checked = false;

    this._updateTradeStatus('Partner modified their offer');
    this._renderTradeWindow();
  }

  /**
   * Handle trade completion notification from server.
   *
   * @param {Object} tradeData - Final trade result data
   */
  _handleTradeCompleted(tradeData) {
    if (!this.tradeWindow) return;

    if (window.NotificationManager) {
      window.NotificationManager.show('Trade completed!', 'success');
    }

    // Update local state
    if (window.GameState) {
      this.tradeWindow.playerItems.forEach(tradedItem => {
        window.GameState.removeItemFromInventory(tradedItem.id);
      });
      if (tradeData.receivedItems) {
        tradeData.receivedItems.forEach(item => {
          window.GameState.addItemToInventory(item);
        });
      }
      if (tradeData.goldChange !== undefined) {
        window.GameState.player.gold += tradeData.goldChange;
      }
    }

    this._closeTradeWindow();
  }

  /**
   * Handle trade cancellation from server (partner cancelled).
   *
   * @param {string} reason - Reason for cancellation
   */
  _handleTradeCancelled(reason) {
    if (this.tradeCountdownTimer) {
      clearInterval(this.tradeCountdownTimer);
      this.tradeCountdownTimer = null;
    }

    if (window.NotificationManager) {
      window.NotificationManager.show(`Trade cancelled: ${reason || 'Partner cancelled'}`, 'warning');
    }

    this._closeTradeWindow();
  }

  /**
   * Handle a listing being sold (player's listing was purchased).
   *
   * @param {string} listingId - ID of the sold listing
   * @param {string} buyer - Name of the buyer
   */
  _handleListingSold(listingId, buyer) {
    // Remove from my listings
    this.myListings = this.myListings.filter(l => l.id !== listingId);

    if (window.NotificationManager) {
      const listing = this.listings.find(l => l.id === listingId);
      if (listing) {
        window.NotificationManager.show(`Your listing "${listing.itemName}" was sold to ${buyer}`, 'success');
      } else {
        window.NotificationManager.show(`One of your listings was sold to ${buyer}`, 'success');
      }
    }

    this._renderMyListings();
  }

  /**
   * Handle a listing expiring.
   *
   * @param {string} listingId - ID of the expired listing
   */
  _handleListingExpired(listingId) {
    this.listings = this.listings.filter(l => l.id !== listingId);
    this.myListings = this.myListings.filter(l => l.id !== listingId);

    if (this.selectedListing && this.selectedListing.id === listingId) {
      this._closeListingDetails();
    }

    if (window.NotificationManager) {
      window.NotificationManager.show('One of your listings has expired', 'warning');
    }

    this.render();
    this._renderMyListings();
  }

  /**
   * Handle a listing being cancelled.
   *
   * @param {string} listingId - ID of the cancelled listing
   */
  _handleListingCancelled(listingId) {
    this.listings = this.listings.filter(l => l.id !== listingId);
    this.myListings = this.myListings.filter(l => l.id !== listingId);

    if (this.selectedListing && this.selectedListing.id === listingId) {
      this._closeListingDetails();
    }

    this.render();
    this._renderMyListings();
  }

  // ─── Utility Methods ──────────────────────────────────────────────

  /**
   * Format a price with the appropriate currency symbol.
   *
   * @param {number} price - The price amount
   * @param {string} currency - Currency type (gold, silver, platinum)
   * @returns {string} Formatted price string
   */
  _formatPrice(price, currency = 'gold') {
    const symbols = { gold: 'g', silver: 's', platinum: 'p' };
    const symbol = symbols[currency] || 'g';
    return `${price.toLocaleString()} ${symbol}`;
  }

  /**
   * Format a date into a human-readable relative time string.
   *
   * @param {string|Date} date - The date to format
   * @returns {string} Human-readable time ago string
   */
  _timeAgo(date) {
    if (!date) return 'Unknown';
    const now = new Date();
    const then = new Date(date);
    const diffMs = now - then;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    if (diffSec < 60) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${diffDay}d ago`;
  }

  /**
   * Calculate remaining time on a listing.
   *
   * @param {string|Date} expiresAt - The expiration date
   * @returns {string} Human-readable time remaining
   */
  _timeRemaining(expiresAt) {
    if (!expiresAt) return 'Unknown';
    const now = new Date();
    const expires = new Date(expiresAt);
    const diffMs = expires - now;

    if (diffMs <= 0) return 'Expired';

    const diffHr = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDay = Math.floor(diffHr / 24);

    if (diffDay > 0) return `${diffDay}d ${diffHr % 24}h`;
    return `${diffHr}h ${Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))}m`;
  }

  /**
   * Format a date for display in the listing details.
   *
   * @param {string|Date} date - The date to format
   * @returns {string} Formatted date string
   */
  _formatDate(date) {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Get an icon character based on item type.
   *
   * @param {string} type - The item type
   * @returns {string} Unicode icon character
   */
  _getTypeIcon(type) {
    const icons = {
      weapon: '\u2694\uFE0F',
      armor: '\u{1F6E1}\uFE0F',
      jewel: '\u{1F48E}',
      currency: '\u{1FA99}',
      flask: '\u{1F9EA}',
      gem: '\u{1F537}'
    };
    return icons[type] || '\u{1F4E6}';
  }

  /**
   * Build an HTML tooltip string for an item in the listing details panel.
   *
   * @param {Object} listing - The listing containing item data
   * @returns {string} HTML tooltip content
   */
  _buildItemTooltip(listing) {
    const item = listing.item || listing;
    const rarityClass = `rarity-${item.rarity || 'normal'}`;

    let html = `<div class="tooltip ${rarityClass}">`;
    html += `<div class="tooltip-header">`;
    html += `<h4 class="${rarityClass}">${item.name || listing.itemName || 'Unknown'}</h4>`;
    if (item.type) html += `<span class="tooltip-type">${item.type}</span>`;
    html += `</div>`;

    if (item.itemLevel) html += `<div class="tooltip-ilvl">Item Level: ${item.itemLevel}</div>`;
    if (item.baseType) html += `<div class="tooltip-base">${item.baseType}</div>`;

    if (item.stats && item.stats.length > 0) {
      html += `<div class="tooltip-stats">`;
      item.stats.forEach(stat => {
        html += `<div class="stat-line">${stat}</div>`;
      });
      html += `</div>`;
    }

    if (item.description) {
      html += `<div class="tooltip-desc">${item.description}</div>`;
    }

    if (item.requirements) {
      html += `<div class="tooltip-requirements">`;
      if (item.requirements.level) html += `<div>Required Level: ${item.requirements.level}</div>`;
      if (item.requirements.strength) html += `<div>Required Strength: ${item.requirements.strength}</div>`;
      if (item.requirements.dexterity) html += `<div>Required Dexterity: ${item.requirements.dexterity}</div>`;
      if (item.requirements.intelligence) html += `<div>Required Intelligence: ${item.requirements.intelligence}</div>`;
      html += `</div>`;
    }

    html += `</div>`;
    return html;
  }

  // ─── Cleanup ──────────────────────────────────────────────────────

  /**
   * Clean up all event listeners, timers, and state.
   * Called when the trade panel is permanently closed or the game exits.
   */
  destroy() {
    if (this.tradeCountdownTimer) {
      clearInterval(this.tradeCountdownTimer);
      this.tradeCountdownTimer = null;
    }

    if (this._searchDebounceTimer) {
      clearTimeout(this._searchDebounceTimer);
    }

    if (this._tradeUpdateHandler && window.GameAPI && window.GameAPI.offTradeUpdate) {
      window.GameAPI.offTradeUpdate(this._tradeUpdateHandler);
    }

    this.listings = [];
    this.myListings = [];
    this.selectedListing = null;
    this.tradeWindow = null;
  }
}

// Export as global singleton
window.TradeUI = new TradeUI();
