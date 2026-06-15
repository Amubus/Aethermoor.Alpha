/**
 * Aethermoor - Inventory UI System (Phase 3)
 *
 * Full 60-slot inventory grid with drag-and-drop, item tooltips with
 * stat comparison, search, sort, context menus, stack splitting,
 * socket visualization, corruption tracking, and auto-pickup indicators.
 *
 * Integrates with: GameState, GameAPI, PanelManager, TooltipManager, NotificationManager
 */

class InventoryUI {
    constructor() {
        this.slots = 60; // 6 columns x 10 rows
        this.items = new Array(60).fill(null); // null or item object
        this.draggedItem = null;
        this.dragSourceSlot = null;
        this.hoveredSlot = null;
        this.searchTerm = '';
        this.sortMode = 'default'; // default, rarity, value, type, name, ilvl
        this.filterMode = 'all'; // all, weapon, armor, consumable, material, quest
        this.contextMenu = null;
        this.itemCompare = null; // For comparing hovered item with equipped
        this.splitStackDialog = null;
        this.dropConfirmDialog = null;
        this.isDragging = false;
        this.dragGhostEl = null;
        this.lockedSlots = new Set(); // Slots that cannot be moved/dropped
        this.autoPickupSlots = new Set(); // Slots with auto-pickup enabled
    }

    // ============================================================
    // Initialization
    // ============================================================

    init() {
        this.buildGrid();
        this.bindEvents();
        this.loadFromServer();
    }

    /** Load items from server join response array [{slot_index, item_id, name, ...}] */
    setItems(items) {
        if (!Array.isArray(items)) return;
        this.items = new Array(this.slots).fill(null);
        for (const item of items) {
            const slot = item.slot_index ?? item.slot;
            if (slot >= 0 && slot < this.slots) {
                this.items[slot] = item;
            }
        }
        this.renderGrid?.();
    }

    /** Update displayed gold amount */
    setGold(gold) {
        this.gold = gold ?? 0;
        const el = document.getElementById('inventory-gold');
        if (el) el.textContent = (this.gold || 0).toLocaleString();
    }

    /** Return a serialisable snapshot for auto-save */
    getState() {
        return { items: this.items.filter(Boolean), gold: this.gold ?? 0 };
    }

    /**
     * Build the 60-slot inventory grid in the DOM
     */
    buildGrid() {
        const container = document.getElementById('inventory-panel');
        if (!container) return;

        // Search bar
        const searchBar = document.createElement('div');
        searchBar.className = 'inventory-search-bar';
        searchBar.innerHTML = `
            <input type="text" id="inventory-search" placeholder="Search items..." class="inv-search-input" />
            <button id="inv-clear-search" class="inv-search-clear" title="Clear search">X</button>
        `;
        container.appendChild(searchBar);

        // Sort controls
        const sortBar = document.createElement('div');
        sortBar.className = 'inventory-sort-bar';
        const sortModes = [
            { key: 'default', label: 'Default' },
            { key: 'rarity', label: 'Rarity' },
            { key: 'value', label: 'Value' },
            { key: 'type', label: 'Type' },
            { key: 'name', label: 'Name' },
            { key: 'ilvl', label: 'Item Level' }
        ];
        sortModes.forEach(mode => {
            const btn = document.createElement('button');
            btn.className = `inv-sort-btn ${this.sortMode === mode.key ? 'active' : ''}`;
            btn.dataset.sortMode = mode.key;
            btn.textContent = mode.label;
            sortBar.appendChild(btn);
        });
        container.appendChild(sortBar);

        // Filter controls
        const filterBar = document.createElement('div');
        filterBar.className = 'inventory-filter-bar';
        const filterModes = [
            { key: 'all', label: 'All' },
            { key: 'weapon', label: 'Weapons' },
            { key: 'armor', label: 'Armor' },
            { key: 'consumable', label: 'Consumables' },
            { key: 'material', label: 'Materials' },
            { key: 'quest', label: 'Quest Items' }
        ];
        filterModes.forEach(mode => {
            const btn = document.createElement('button');
            btn.className = `inv-filter-btn ${this.filterMode === mode.key ? 'active' : ''}`;
            btn.dataset.filterMode = mode.key;
            btn.textContent = mode.label;
            filterBar.appendChild(btn);
        });
        container.appendChild(filterBar);

        // Grid container
        const grid = document.createElement('div');
        grid.id = 'inventory-grid';
        grid.className = 'inventory-grid';
        grid.style.display = 'grid';
        grid.style.gridTemplateColumns = 'repeat(6, 1fr)';
        grid.style.gridTemplateRows = 'repeat(10, 1fr)';
        grid.style.gap = '2px';
        container.appendChild(grid);

        // Create 60 slot elements
        for (let i = 0; i < this.slots; i++) {
            const slotEl = document.createElement('div');
            slotEl.className = 'inventory-slot';
            slotEl.dataset.slotIndex = i;
            slotEl.draggable = false; // We handle drag manually for better control
            grid.appendChild(slotEl);
        }

        // Gold display
        const goldBar = document.createElement('div');
        goldBar.id = 'inventory-gold-bar';
        goldBar.className = 'inventory-gold-bar';
        goldBar.innerHTML = `<span id="inventory-gold">Gold: 0</span>`;
        container.appendChild(goldBar);

        // Capacity display
        const capacityBar = document.createElement('div');
        capacityBar.id = 'inventory-capacity-bar';
        capacityBar.className = 'inventory-capacity-bar';
        capacityBar.innerHTML = `<span id="inventory-count">0 / 60</span>`;
        container.appendChild(capacityBar);

        // Context menu container (hidden by default)
        if (!document.getElementById('inventory-context-menu')) {
            const ctxMenu = document.createElement('div');
            ctxMenu.id = 'inventory-context-menu';
            ctxMenu.className = 'inventory-context-menu hidden';
            document.body.appendChild(ctxMenu);
            this.contextMenu = ctxMenu;
        } else {
            this.contextMenu = document.getElementById('inventory-context-menu');
        }
    }

    /**
     * Bind all event listeners for the inventory panel
     */
    bindEvents() {
        // Search input
        const searchInput = document.getElementById('inventory-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchTerm = e.target.value.toLowerCase().trim();
                this.render();
            });
        }

        // Clear search button
        const clearSearchBtn = document.getElementById('inv-clear-search');
        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', () => {
                this.searchTerm = '';
                const input = document.getElementById('inventory-search');
                if (input) input.value = '';
                this.render();
            });
        }

        // Sort buttons
        document.querySelectorAll('.inv-sort-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.dataset.sortMode;
                this.sortBy(mode);
            });
        });

        // Filter buttons
        document.querySelectorAll('.inv-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.dataset.filterMode;
                this.filterMode = mode;
                document.querySelectorAll('.inv-filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.render();
            });
        });

        // Grid-level mouse events (event delegation for performance)
        const grid = document.getElementById('inventory-grid');
        if (grid) {
            grid.addEventListener('mousedown', (e) => this.onGridMouseDown(e));
            grid.addEventListener('mousemove', (e) => this.onGridMouseMove(e));
            grid.addEventListener('mouseup', (e) => this.onGridMouseUp(e));
            grid.addEventListener('contextmenu', (e) => this.onGridContextMenu(e));
            grid.addEventListener('mouseenter', (e) => this.onSlotHover(e), true);
            grid.addEventListener('mouseleave', () => this.onSlotLeave(), true);
        }

        // Close context menu on outside click
        document.addEventListener('mousedown', (e) => {
            if (this.contextMenu && !this.contextMenu.classList.contains('hidden')) {
                if (!this.contextMenu.contains(e.target)) {
                    this.hideContextMenu();
                }
            }
            // Close drop confirm dialog on outside click
            if (this.dropConfirmDialog && !this.dropConfirmDialog.contains(e.target)) {
                this.hideDropConfirm();
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.hideContextMenu();
                this.hideDropConfirm();
                this.cancelDrag();
            }
        });

        // Listen for inventory updates from server via GameState events
        if (window.GameState) {
            window.GameState.on('inventory.update', (data) => {
                this.loadFromServer(data);
            });
            window.GameState.on('inventory.itemAdded', (data) => {
                this.updateItem(data.slot, data.item);
                if (window.NotificationManager) {
                    window.NotificationManager.show(`Picked up: ${data.item.name}`, 'success');
                }
            });
            window.GameState.on('inventory.itemRemoved', (data) => {
                this.updateItem(data.slot, null);
            });
        }
    }

    // ============================================================
    // Rendering
    // ============================================================

    /**
     * Render all 60 slots with items, applying search filter and sort order
     */
    render() {
        const grid = document.getElementById('inventory-grid');
        if (!grid) return;

        // Get sorted/filtered item order
        const displayOrder = this.getDisplayOrder();

        grid.innerHTML = '';

        for (let displayIdx = 0; displayIdx < this.slots; displayIdx++) {
            const slotIndex = displayOrder[displayIdx];
            const item = this.items[slotIndex];
            const slotEl = this.createSlotElement(slotIndex, item, displayIdx);
            grid.appendChild(slotEl);
        }

        // Update gold display
        const goldEl = document.getElementById('inventory-gold');
        if (goldEl) {
            goldEl.textContent = `Gold: ${this.formatGold(window.GameState?.player?.gold || 0)}`;
        }

        // Update capacity display
        const countEl = document.getElementById('inventory-count');
        if (countEl) {
            countEl.textContent = `${this.getItemCount()} / ${this.slots}`;
        }
    }

    /**
     * Create a single slot DOM element with item visualization
     */
    createSlotElement(slotIndex, item, displayIdx) {
        const slotEl = document.createElement('div');
        slotEl.className = 'inventory-slot';
        slotEl.dataset.slotIndex = slotIndex;
        slotEl.style.position = 'relative';
        slotEl.style.width = '48px';
        slotEl.style.height = '48px';
        slotEl.style.borderRadius = '4px';
        slotEl.style.cursor = 'default';

        // Base slot styling
        slotEl.style.background = '#1a1a2e';
        slotEl.style.border = '1px solid #2a2a4e';
        slotEl.style.display = 'flex';
        slotEl.style.alignItems = 'center';
        slotEl.style.justifyContent = 'center';
        slotEl.style.overflow = 'hidden';

        // Highlight if this is the drag source
        if (this.dragSourceSlot === slotIndex) {
            slotEl.style.border = '2px dashed #ffd700';
            slotEl.style.opacity = '0.5';
        }

        // Highlight if this is a valid drop target during drag
        if (this.isDragging && this.dragSourceSlot !== slotIndex && this.isValidDropTarget(slotIndex)) {
            slotEl.style.border = '2px solid #00ff88';
            slotEl.style.background = '#1a3a2e';
        }

        if (!item) {
            // Empty slot - show slot number faintly
            slotEl.innerHTML = `<span style="color: #333; font-size: 8px; user-select: none;">${slotIndex + 1}</span>`;
            return slotEl;
        }

        // Apply search filter - dim non-matching items
        const matchesSearch = this.matchesSearch(item);
        const matchesFilter = this.matchesFilter(item);
        if (!matchesSearch || !matchesFilter) {
            slotEl.style.opacity = '0.25';
            slotEl.style.filter = 'grayscale(80%)';
        }

        // Rarity border color
        const rarityColor = this.getRarityColor(item.rarity);
        slotEl.style.border = `2px solid ${rarityColor}`;
        slotEl.style.boxShadow = `inset 0 0 8px ${rarityColor}33`;

        // Locked slot indicator
        if (this.lockedSlots.has(slotIndex)) {
            slotEl.style.border = `2px solid #888`;
            const lockIcon = document.createElement('div');
            lockIcon.style.cssText = 'position:absolute;top:1px;right:1px;font-size:8px;color:#aaa;z-index:2;';
            lockIcon.textContent = '🔒';
            slotEl.appendChild(lockIcon);
        }

        // Auto-pickup indicator
        if (this.autoPickupSlots.has(slotIndex)) {
            const pickupIcon = document.createElement('div');
            pickupIcon.style.cssText = 'position:absolute;top:1px;left:1px;font-size:8px;color:#00ff88;z-index:2;';
            pickupIcon.textContent = '⚡';
            slotEl.appendChild(pickupIcon);
        }

        // Item icon
        const iconEl = document.createElement('div');
        iconEl.style.cssText = 'width:36px;height:36px;border-radius:3px;display:flex;align-items:center;justify-content:center;font-size:20px;';
        iconEl.style.background = item.iconBg || this.getItemBackground(item);
        iconEl.textContent = item.icon || this.getDefaultIcon(item.type);
        slotEl.appendChild(iconEl);

        // Stack count display
        if (item.quantity && item.quantity > 1) {
            const stackEl = document.createElement('span');
            stackEl.className = 'item-stack-count';
            stackEl.style.cssText = 'position:absolute;bottom:1px;right:2px;font-size:10px;font-weight:bold;color:#fff;text-shadow:1px 1px 1px #000;z-index:2;';
            stackEl.textContent = this.formatStackCount(item.quantity);
            slotEl.appendChild(stackEl);
        }

        // Socket visualization
        if (item.sockets && item.sockets.length > 0) {
            const socketContainer = document.createElement('div');
            socketContainer.style.cssText = 'position:absolute;top:1px;left:1px;display:flex;gap:1px;z-index:2;';
            item.sockets.forEach((socket, si) => {
                const socketDot = document.createElement('div');
                socketDot.style.cssText = `width:5px;height:5px;border-radius:50%;border:1px solid #555;`;
                if (socket.gem) {
                    socketDot.style.background = this.getGemColor(socket.gem.color);
                    socketDot.style.boxShadow = `0 0 3px ${this.getGemColor(socket.gem.color)}`;
                } else {
                    socketDot.style.background = '#222';
                }
                socketContainer.appendChild(socketDot);
            });
            slotEl.appendChild(socketContainer);
        }

        // Quality bar (for items with quality stat)
        if (item.quality && item.quality !== 0) {
            const qualityBar = document.createElement('div');
            qualityBar.style.cssText = 'position:absolute;bottom:0;left:0;right:0;height:2px;background:#333;z-index:2;';
            const qualityFill = document.createElement('div');
            const qualityPercent = Math.abs(item.quality) / 20 * 100; // Max quality is typically 20
            qualityFill.style.cssText = `height:100%;width:${qualityPercent}%;background:${item.quality > 0 ? '#00ff88' : '#ff4444'};`;
            qualityBar.appendChild(qualityFill);
            slotEl.appendChild(qualityBar);
        }

        // Corruption indicator
        if (item.corrupted) {
            const corruptionOverlay = document.createElement('div');
            corruptionOverlay.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(180,0,0,0.15);pointer-events:none;z-index:1;';
            slotEl.appendChild(corruptionOverlay);

            const corruptionIcon = document.createElement('div');
            corruptionIcon.style.cssText = 'position:absolute;bottom:1px;left:2px;font-size:7px;color:#b40000;z-index:2;';
            corruptionIcon.textContent = '💀';
            slotEl.appendChild(corruptionIcon);
        }

        // Item level indicator (for equipment)
        if (item.itemLevel && item.itemLevel > 0) {
            const ilvlEl = document.createElement('span');
            ilvlEl.style.cssText = 'position:absolute;top:1px;right:2px;font-size:7px;color:#aaa;z-index:2;';
            ilvlEl.textContent = item.itemLevel;
            slotEl.appendChild(ilvlEl);
        }

        return slotEl;
    }

    /**
     * Get the display order of slots based on current sort mode
     */
    getDisplayOrder() {
        if (this.sortMode === 'default') {
            return Array.from({ length: this.slots }, (_, i) => i);
        }

        // Build array of {slotIndex, item} pairs
        const indexed = this.items.map((item, i) => ({ slotIndex: i, item }));

        // Sort non-null items
        const nonNull = indexed.filter(x => x.item !== null);
        const nullSlots = indexed.filter(x => x.item === null);

        const rarityOrder = { legendary: 0, unique: 1, rare: 2, magic: 3, common: 4, white: 5 };

        switch (this.sortMode) {
            case 'rarity':
                nonNull.sort((a, b) => (rarityOrder[a.item.rarity] || 5) - (rarityOrder[b.item.rarity] || 5));
                break;
            case 'value':
                nonNull.sort((a, b) => (b.item.value || 0) - (a.item.value || 0));
                break;
            case 'type':
                nonNull.sort((a, b) => (a.item.type || '').localeCompare(b.item.type || ''));
                break;
            case 'name':
                nonNull.sort((a, b) => (a.item.name || '').localeCompare(b.item.name || ''));
                break;
            case 'ilvl':
                nonNull.sort((a, b) => (b.item.itemLevel || 0) - (a.item.itemLevel || 0));
                break;
        }

        return [...nonNull, ...nullSlots].map(x => x.slotIndex);
    }

    // ============================================================
    // Drag and Drop
    // ============================================================

    /**
     * Handle mouse down on grid - start drag or process click
     */
    onGridMouseDown(e) {
        const slotEl = e.target.closest('.inventory-slot');
        if (!slotEl) return;

        const slotIndex = parseInt(slotEl.dataset.slotIndex);
        const item = this.items[slotIndex];

        if (e.button === 0) {
            // Left click - start drag if item exists and slot not locked
            if (item && !this.lockedSlots.has(slotIndex)) {
                this.startDrag(slotIndex, e);
            }
        }
    }

    /**
     * Start dragging an item from a slot
     */
    startDrag(slotIndex, e) {
        const item = this.items[slotIndex];
        if (!item) return;

        this.isDragging = true;
        this.dragSourceSlot = slotIndex;
        this.draggedItem = { ...item, sourceSlot: slotIndex };

        // Create ghost element that follows cursor
        this.dragGhostEl = document.createElement('div');
        this.dragGhostEl.style.cssText = `
            position: fixed;
            pointer-events: none;
            z-index: 10000;
            width: 48px;
            height: 48px;
            border: 2px solid ${this.getRarityColor(item.rarity)};
            border-radius: 4px;
            background: ${item.iconBg || this.getItemBackground(item)};
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24px;
            opacity: 0.85;
            box-shadow: 0 4px 12px rgba(0,0,0,0.5);
            transform: translate(-50%, -50%);
        `;
        this.dragGhostEl.textContent = item.icon || this.getDefaultIcon(item.type);
        document.body.appendChild(this.dragGhostEl);

        // Update ghost position
        this.updateDragGhost(e.clientX, e.clientY);

        // Re-render to highlight valid drop targets
        this.render();

        // Prevent text selection during drag
        e.preventDefault();
    }

    /**
     * Update ghost element position during drag
     */
    updateDragGhost(x, y) {
        if (this.dragGhostEl) {
            this.dragGhostEl.style.left = `${x}px`;
            this.dragGhostEl.style.top = `${y}px`;
        }
    }

    /**
     * Handle mouse move on grid - update drag ghost and highlight targets
     */
    onGridMouseMove(e) {
        if (!this.isDragging) return;

        this.updateDragGhost(e.clientX, e.clientY);

        // Determine which slot we're hovering over
        const slotEl = e.target.closest('.inventory-slot');
        if (slotEl) {
            const slotIndex = parseInt(slotEl.dataset.slotIndex);
            if (slotIndex !== this.hoveredSlot) {
                this.hoveredSlot = slotIndex;
                this.render(); // Re-render to update highlight
            }
        }
    }

    /**
     * Handle mouse up on grid - complete drag operation
     */
    onGridMouseUp(e) {
        if (!this.isDragging) return;

        const slotEl = e.target.closest('.inventory-slot');
        if (slotEl) {
            const targetSlotIndex = parseInt(slotEl.dataset.slotIndex);
            this.handleDrop(targetSlotIndex);
        } else {
            // Dropped outside grid - cancel drag
            this.cancelDrag();
        }
    }

    /**
     * Cancel the current drag operation
     */
    cancelDrag() {
        this.isDragging = false;
        this.dragSourceSlot = null;
        this.draggedItem = null;
        this.hoveredSlot = null;

        if (this.dragGhostEl) {
            this.dragGhostEl.remove();
            this.dragGhostEl = null;
        }

        this.render();
    }

    /**
     * Check if a slot is a valid drop target
     */
    isValidDropTarget(slotIndex) {
        // Cannot drop on locked slots
        if (this.lockedSlots.has(slotIndex)) return false;

        const targetItem = this.items[slotIndex];
        const sourceItem = this.draggedItem;

        if (!sourceItem) return false;

        // Empty slot is always valid
        if (!targetItem) return true;

        // Can stack if same item ID and stackable
        if (sourceItem.id === targetItem.id && targetItem.stackable &&
            targetItem.quantity < (targetItem.maxStack || 999)) {
            return true;
        }

        // Can swap any two items
        return true;
    }

    /**
     * Handle dropping an item onto a target slot
     */
    async handleDrop(targetSlotIndex) {
        if (!this.draggedItem) {
            this.cancelDrag();
            return;
        }

        const sourceSlot = this.dragSourceSlot;
        const sourceItem = this.draggedItem;
        const targetItem = this.items[targetSlotIndex];

        // Cannot drop on self
        if (sourceSlot === targetSlotIndex) {
            this.cancelDrag();
            return;
        }

        // Cannot drop on locked slot
        if (this.lockedSlots.has(targetSlotIndex)) {
            this.cancelDrag();
            if (window.NotificationManager) {
                window.NotificationManager.show('This item is locked.', 'warning');
            }
            return;
        }

        try {
            // Check if stacking is possible
            if (targetItem && sourceItem.id === targetItem.id && targetItem.stackable &&
                targetItem.quantity < (targetItem.maxStack || 999)) {
                // Stack items
                const amountToAdd = Math.min(
                    sourceItem.quantity,
                    (targetItem.maxStack || 999) - targetItem.quantity
                );

                const response = await window.GameAPI.moveItem({
                    fromSlot: sourceSlot,
                    toSlot: targetSlotIndex,
                    stackAmount: amountToAdd
                });

                if (response.success) {
                    // Update local state
                    targetItem.quantity += amountToAdd;
                    if (sourceItem.quantity > amountToAdd) {
                        sourceItem.quantity -= amountToAdd;
                        this.items[targetSlotIndex] = targetItem;
                        this.items[sourceSlot] = sourceItem;
                    } else {
                        this.items[targetSlotIndex] = targetItem;
                        this.items[sourceSlot] = null;
                    }
                    this.render();
                    if (window.NotificationManager) {
                        window.NotificationManager.show(`Stacked ${amountToAdd} ${targetItem.name}`, 'info');
                    }
                } else {
                    throw new Error(response.error || 'Move failed');
                }
            } else {
                // Swap items
                const response = await window.GameAPI.moveItem({
                    fromSlot: sourceSlot,
                    toSlot: targetSlotIndex
                });

                if (response.success) {
                    // Swap in local state
                    this.items[targetSlotIndex] = sourceItem;
                    this.items[sourceSlot] = targetItem;
                    this.render();
                } else {
                    throw new Error(response.error || 'Move failed');
                }
            }
        } catch (err) {
            console.error('Inventory move error:', err);
            if (window.NotificationManager) {
                window.NotificationManager.show(`Failed to move item: ${err.message}`, 'error');
            }
        }

        this.cancelDrag();
    }

    // ============================================================
    // Context Menu
    // ============================================================

    /**
     * Handle right-click on grid - show context menu
     */
    onGridContextMenu(e) {
        e.preventDefault();

        const slotEl = e.target.closest('.inventory-slot');
        if (!slotEl) {
            this.hideContextMenu();
            return;
        }

        const slotIndex = parseInt(slotEl.dataset.slotIndex);
        const item = this.items[slotIndex];

        if (item) {
            this.showContextMenu(e.clientX, e.clientY, slotIndex, item);
        } else {
            this.hideContextMenu();
        }
    }

    /**
     * Show context menu for an item
     */
    showContextMenu(x, y, slotIndex, item) {
        if (!this.contextMenu) return;

        // Build menu HTML based on item properties
        let html = '';

        // Equip option for equippable items
        if (item.equipSlot && !item.equipped) {
            html += `<div class="ctx-item ctx-action" data-action="equip" data-slot="${slotIndex}">
                <span class="ctx-icon">👤</span> Equip
            </div>`;
        }

        // Unequip option for equipped items
        if (item.equipped) {
            html += `<div class="ctx-item ctx-action" data-action="unequip" data-slot="${slotIndex}">
                <span class="ctx-icon">📦</span> Unequip
            </div>`;
        }

        // Use option for consumables
        if (item.type === 'consumable' || item.usable) {
            html += `<div class="ctx-item ctx-action" data-action="use" data-slot="${slotIndex}">
                <span class="ctx-icon">🧪</span> Use
            </div>`;
        }

        // Compare option for equipment
        if (item.equipSlot) {
            html += `<div class="ctx-item ctx-action" data-action="compare" data-slot="${slotIndex}">
                <span class="ctx-icon">⚖️</span> Compare
            </div>`;
        }

        // Separator
        html += `<div class="ctx-separator"></div>`;

        // Split stack for stackable items
        if (item.quantity > 1 && item.stackable) {
            html += `<div class="ctx-item ctx-action" data-action="split" data-slot="${slotIndex}">
                <span class="ctx-icon">✂️</span> Split Stack (${item.quantity})
            </div>`;
        }

        // Lock/Unlock toggle
        if (this.lockedSlots.has(slotIndex)) {
            html += `<div class="ctx-item ctx-action" data-action="unlock" data-slot="${slotIndex}">
                <span class="ctx-icon">🔓</span> Unlock Item
            </div>`;
        } else {
            html += `<div class="ctx-item ctx-action" data-action="lock" data-slot="${slotIndex}">
                <span class="ctx-icon">🔒</span> Lock Item
            </div>`;
        }

        // Auto-pickup toggle
        if (this.autoPickupSlots.has(slotIndex)) {
            html += `<div class="ctx-item ctx-action" data-action="unmark-autopickup" data-slot="${slotIndex}">
                <span class="ctx-icon">⚡</span> Remove Auto-Pickup
            </div>`;
        } else {
            html += `<div class="ctx-item ctx-action" data-action="mark-autopickup" data-slot="${slotIndex}">
                <span class="ctx-icon">⚡</span> Mark Auto-Pickup
            </div>`;
        }

        // Separator
        html += `<div class="ctx-separator"></div>`;

        // Drop option (not for quest items)
        if (item.type !== 'quest') {
            html += `<div class="ctx-item ctx-danger" data-action="drop" data-slot="${slotIndex}">
                <span class="ctx-icon">🗑️</span> Drop
            </div>`;
        }

        // Destroy option (for corrupted items, extra warning)
        if (item.corrupted) {
            html += `<div class="ctx-item ctx-danger" data-action="destroy" data-slot="${slotIndex}">
                <span class="ctx-icon">💀</span> Destroy (Corrupted)
            </div>`;
        }

        this.contextMenu.innerHTML = html;
        this.contextMenu.classList.remove('hidden');

        // Position menu, keeping it within viewport
        const menuWidth = 200;
        const menuHeight = this.contextMenu.scrollHeight || 300;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        let posX = x;
        let posY = y;

        if (posX + menuWidth > viewportWidth) posX = viewportWidth - menuWidth - 5;
        if (posY + menuHeight > viewportHeight) posY = viewportHeight - menuHeight - 5;
        if (posX < 5) posX = 5;
        if (posY < 5) posY = 5;

        this.contextMenu.style.left = `${posX}px`;
        this.contextMenu.style.top = `${posY}px`;

        // Bind menu item clicks
        this.contextMenu.querySelectorAll('.ctx-item').forEach(itemEl => {
            itemEl.addEventListener('click', (e) => {
                e.stopPropagation();
                const action = itemEl.dataset.action;
                const slot = parseInt(itemEl.dataset.slot);
                this.handleContextAction(action, slot);
                this.hideContextMenu();
            });
        });
    }

    /**
     * Hide the context menu
     */
    hideContextMenu() {
        if (this.contextMenu) {
            this.contextMenu.classList.add('hidden');
        }
    }

    /**
     * Handle a context menu action
     */
    async handleContextAction(action, slotIndex) {
        const item = this.items[slotIndex];
        if (!item && action !== 'lock' && action !== 'unlock') return;

        switch (action) {
            case 'equip':
                await this.equipItem(slotIndex);
                break;
            case 'unequip':
                await this.unequipItem(slotIndex);
                break;
            case 'use':
                await this.useItem(slotIndex);
                break;
            case 'compare':
                this.showComparison(slotIndex);
                break;
            case 'split':
                this.showSplitDialog(slotIndex);
                break;
            case 'lock':
                this.lockedSlots.add(slotIndex);
                this.render();
                if (window.NotificationManager) {
                    window.NotificationManager.show(`${item.name} locked.`, 'info');
                }
                break;
            case 'unlock':
                this.lockedSlots.delete(slotIndex);
                this.render();
                if (window.NotificationManager) {
                    window.NotificationManager.show('Item unlocked.', 'info');
                }
                break;
            case 'mark-autopickup':
                this.autoPickupSlots.add(slotIndex);
                this.render();
                break;
            case 'unmark-autopickup':
                this.autoPickupSlots.delete(slotIndex);
                this.render();
                break;
            case 'drop':
                this.showDropConfirm(slotIndex);
                break;
            case 'destroy':
                this.showDropConfirm(slotIndex, true);
                break;
        }
    }

    // ============================================================
    // Item Actions
    // ============================================================

    /**
     * Equip an item from inventory
     */
    async equipItem(slotIndex) {
        const item = this.items[slotIndex];
        if (!item || !item.equipSlot) return;

        try {
            const response = await window.GameAPI.equipItem({
                slot: slotIndex,
                itemId: item.id
            });

            if (response && (response.equipped || response.success)) {
                // Update local state - mark as equipped
                item.equipped = true;
                this.items[slotIndex] = item;
                this.render();

                if (window.NotificationManager) {
                    window.NotificationManager.show(`Equipped: ${item.name}`, 'success');
                }

                // Notify character panel to update
                if (window.GameState) {
                    window.GameState.emit('equipment.changed', { slot: item.equipSlot, item });
                }
            } else {
                throw new Error(response.error || 'Equip failed');
            }
        } catch (err) {
            console.error('Equip error:', err);
            if (window.NotificationManager) {
                window.NotificationManager.show(`Cannot equip: ${err.message}`, 'error');
            }
        }
    }

    /**
     * Unequip an item back to inventory
     */
    async unequipItem(slotIndex) {
        const item = this.items[slotIndex];
        if (!item) return;

        // Find an empty slot in inventory
        const emptySlot = this.items.findIndex(i => i === null);
        if (emptySlot === -1) {
            if (window.NotificationManager) {
                window.NotificationManager.show('Inventory is full!', 'error');
            }
            return;
        }

        try {
            const response = await window.GameAPI.unequipItem({
                slot: slotIndex,
                targetSlot: emptySlot,
                itemId: item.id
            });

            if (response && (response.unequipped !== undefined || response.success)) {
                item.equipped = false;
                this.items[emptySlot] = item;
                this.items[slotIndex] = null;
                this.render();

                if (window.NotificationManager) {
                    window.NotificationManager.show(`Unequipped: ${item.name}`, 'info');
                }

                if (window.GameState) {
                    window.GameState.emit('equipment.changed', { slot: item.equipSlot, item: null });
                }
            } else {
                throw new Error(response.error || 'Unequip failed');
            }
        } catch (err) {
            console.error('Unequip error:', err);
            if (window.NotificationManager) {
                window.NotificationManager.show(`Cannot unequip: ${err.message}`, 'error');
            }
        }
    }

    /**
     * Use a consumable item
     */
    async useItem(slotIndex) {
        const item = this.items[slotIndex];
        if (!item) return;

        if (item.type !== 'consumable' && !item.usable) {
            if (window.NotificationManager) {
                window.NotificationManager.show('This item cannot be used.', 'warning');
            }
            return;
        }

        try {
            const response = await window.GameAPI.useItem({
                slot: slotIndex,
                itemId: item.id
            });

            if (response.success) {
                // Decrement stack or remove item
                if (item.quantity > 1) {
                    item.quantity--;
                    this.items[slotIndex] = item;
                } else {
                    this.items[slotIndex] = null;
                }
                this.render();

                if (window.NotificationManager) {
                    window.NotificationManager.show(`Used: ${item.name}`, 'success');
                }
            } else {
                throw new Error(response.error || 'Use failed');
            }
        } catch (err) {
            console.error('Use item error:', err);
            if (window.NotificationManager) {
                window.NotificationManager.show(`Cannot use: ${err.message}`, 'error');
            }
        }
    }

    /**
     * Show drop confirmation dialog
     */
    showDropConfirm(slotIndex, isDestroy = false) {
        const item = this.items[slotIndex];
        if (!item) return;

        // Remove existing dialog if any
        this.hideDropConfirm();

        const dialog = document.createElement('div');
        dialog.id = 'drop-confirm-dialog';
        dialog.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #1a1a2e;
            border: 2px solid ${isDestroy ? '#b40000' : '#ff4444'};
            border-radius: 8px;
            padding: 20px;
            z-index: 10001;
            min-width: 280px;
            text-align: center;
            box-shadow: 0 8px 32px rgba(0,0,0,0.7);
        `;

        const actionText = isDestroy ? 'destroy' : 'drop';
        const warningText = item.corrupted ? 'This item is corrupted and cannot be recovered!' : '';

        dialog.innerHTML = `
            <div style="color:#fff;font-size:16px;margin-bottom:8px;">Confirm ${actionText.charAt(0).toUpperCase() + actionText.slice(1)}</div>
            <div style="color:${this.getRarityColor(item.rarity)};font-size:14px;margin-bottom:4px;">${item.name}</div>
            ${item.quantity > 1 ? `<div style="color:#aaa;font-size:12px;margin-bottom:4px;">Quantity: ${item.quantity}</div>` : ''}
            ${warningText ? `<div style="color:#b40000;font-size:11px;margin-bottom:8px;">⚠ ${warningText}</div>` : ''}
            <div style="color:#888;font-size:12px;margin-bottom:16px;">Are you sure you want to ${actionText} this item?</div>
            <div style="display:flex;gap:8px;justify-content:center;">
                <button id="drop-confirm-yes" style="padding:6px 20px;background:#b40000;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;">
                    ${isDestroy ? 'Destroy' : 'Drop'}
                </button>
                <button id="drop-confirm-no" style="padding:6px 20px;background:#333;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;">
                    Cancel
                </button>
            </div>
        `;

        document.body.appendChild(dialog);
        this.dropConfirmDialog = dialog;

        document.getElementById('drop-confirm-yes').addEventListener('click', async () => {
            await this.confirmDrop(slotIndex, isDestroy);
            this.hideDropConfirm();
        });

        document.getElementById('drop-confirm-no').addEventListener('click', () => {
            this.hideDropConfirm();
        });
    }

    /**
     * Hide drop confirmation dialog
     */
    hideDropConfirm() {
        if (this.dropConfirmDialog) {
            this.dropConfirmDialog.remove();
            this.dropConfirmDialog = null;
        }
    }

    /**
     * Confirm and execute item drop
     */
    async confirmDrop(slotIndex, isDestroy = false) {
        const item = this.items[slotIndex];
        if (!item) return;

        try {
            const response = isDestroy
                ? await window.GameAPI.destroyItem({ slot: slotIndex, itemId: item.id })
                : await window.GameAPI.dropItem({ slot: slotIndex, itemId: item.id });

            if (response.success) {
                this.items[slotIndex] = null;
                this.render();

                if (window.NotificationManager) {
                    window.NotificationManager.show(
                        isDestroy ? `Destroyed: ${item.name}` : `Dropped: ${item.name}`,
                        'warning'
                    );
                }
            } else {
                throw new Error(response.error || 'Action failed');
            }
        } catch (err) {
            console.error('Drop error:', err);
            if (window.NotificationManager) {
                window.NotificationManager.show(`Failed: ${err.message}`, 'error');
            }
        }
    }

    // ============================================================
    // Split Stack Dialog
    // ============================================================

    /**
     * Show split stack dialog
     */
    showSplitDialog(slotIndex) {
        const item = this.items[slotIndex];
        if (!item || item.quantity <= 1) return;

        // Find empty slots available
        const emptySlots = this.items.filter(i => i === null).length;
        if (emptySlots === 0) {
            if (window.NotificationManager) {
                window.NotificationManager.show('No empty slots to split into.', 'error');
            }
            return;
        }

        const dialog = document.createElement('div');
        dialog.id = 'split-stack-dialog';
        dialog.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #1a1a2e;
            border: 2px solid #4a90d9;
            border-radius: 8px;
            padding: 20px;
            z-index: 10001;
            min-width: 260px;
            text-align: center;
            box-shadow: 0 8px 32px rgba(0,0,0,0.7);
        `;

        dialog.innerHTML = `
            <div style="color:#fff;font-size:16px;margin-bottom:8px;">Split Stack</div>
            <div style="color:${this.getRarityColor(item.rarity)};font-size:14px;margin-bottom:12px;">${item.name}</div>
            <div style="color:#aaa;font-size:12px;margin-bottom:12px;">Current stack: ${item.quantity}</div>
            <div style="margin-bottom:16px;">
                <label style="color:#ccc;font-size:13px;">Split amount:</label><br/>
                <input type="number" id="split-amount-input" min="1" max="${item.quantity - 1}" value="1"
                    style="width:80px;padding:4px 8px;background:#222;color:#fff;border:1px solid #444;border-radius:3px;text-align:center;margin-top:4px;" />
            </div>
            <div style="display:flex;gap:8px;justify-content:center;">
                <button id="split-confirm" style="padding:6px 20px;background:#4a90d9;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;">
                    Split
                </button>
                <button id="split-cancel" style="padding:6px 20px;background:#333;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;">
                    Cancel
                </button>
            </div>
        `;

        document.body.appendChild(dialog);

        const input = document.getElementById('split-amount-input');
        input.focus();
        input.select();

        document.getElementById('split-confirm').addEventListener('click', async () => {
            const amount = parseInt(input.value);
            if (amount >= 1 && amount < item.quantity) {
                await this.confirmSplit(slotIndex, amount);
            }
            dialog.remove();
        });

        document.getElementById('split-cancel').addEventListener('click', () => {
            dialog.remove();
        });

        // Enter key to confirm
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                document.getElementById('split-confirm').click();
            }
            if (e.key === 'Escape') {
                dialog.remove();
            }
        });
    }

    /**
     * Confirm and execute stack split
     */
    async confirmSplit(slotIndex, amount) {
        const item = this.items[slotIndex];
        if (!item) return;

        // Find empty slot
        const emptySlot = this.items.findIndex(i => i === null);
        if (emptySlot === -1) {
            if (window.NotificationManager) {
                window.NotificationManager.show('No empty slots available.', 'error');
            }
            return;
        }

        try {
            const response = await window.GameAPI.splitStack({
                fromSlot: slotIndex,
                toSlot: emptySlot,
                amount: amount
            });

            if (response.success) {
                // Update local state
                const splitItem = { ...item, quantity: amount };
                item.quantity -= amount;
                this.items[slotIndex] = item;
                this.items[emptySlot] = splitItem;
                this.render();

                if (window.NotificationManager) {
                    window.NotificationManager.show(`Split ${item.name}: ${amount} moved.`, 'info');
                }
            } else {
                throw new Error(response.error || 'Split failed');
            }
        } catch (err) {
            console.error('Split stack error:', err);
            if (window.NotificationManager) {
                window.NotificationManager.show(`Failed to split: ${err.message}`, 'error');
            }
        }
    }

    // ============================================================
    // Comparison
    // ============================================================

    /**
     * Show item comparison with currently equipped item
     */
    showComparison(slotIndex) {
        const item = this.items[slotIndex];
        if (!item || !item.equipSlot) return;

        // Get currently equipped item in the same slot
        const equippedItem = window.GameState?.player?.equipment?.[item.equipSlot] || null;

        if (!equippedItem) {
            // No equipped item - just show the inventory item tooltip
            this.showTooltip(slotIndex);
            return;
        }

        // Build comparison tooltip
        this.itemCompare = { inventory: item, equipped: equippedItem };

        if (window.TooltipManager) {
            window.TooltipManager.showComparison(item, equippedItem);
        }
    }

    // ============================================================
    // Tooltips
    // ============================================================

    /**
     * Show tooltip for an item in a slot
     */
    showTooltip(slotIndex, e) {
        const item = this.items[slotIndex];
        if (!item) return;

        this.hoveredSlot = slotIndex;

        if (window.TooltipManager) {
            const clientX = e ? e.clientX : window.innerWidth / 2;
            const clientY = e ? e.clientY : window.innerHeight / 2;

            // Check if we should show comparison
            if (item.equipSlot) {
                const equippedItem = window.GameState?.player?.equipment?.[item.equipSlot] || null;
                if (equippedItem) {
                    window.TooltipManager.showComparison(item, equippedItem, clientX, clientY);
                    return;
                }
            }

            window.TooltipManager.showItem(item, clientX, clientY);
        }
    }

    /**
     * Hide the current tooltip
     */
    hideTooltip() {
        this.hoveredSlot = null;
        this.itemCompare = null;

        if (window.TooltipManager) {
            window.TooltipManager.hide();
        }
    }

    // ============================================================
    // Search and Filter
    // ============================================================

    /**
     * Check if an item matches the current search term
     */
    matchesSearch(item) {
        if (!this.searchTerm) return true;

        const term = this.searchTerm;
        const searchable = [
            item.name,
            item.type,
            item.rarity,
            item.baseType,
            item.description,
            ...(item.modifiers || []).map(m => m.text)
        ].filter(Boolean).join(' ').toLowerCase();

        return searchable.includes(term);
    }

    /**
     * Check if an item matches the current filter mode
     */
    matchesFilter(item) {
        if (this.filterMode === 'all') return true;

        switch (this.filterMode) {
            case 'weapon':
                return item.type === 'weapon' || ['sword', 'axe', 'mace', 'bow', 'staff', 'wand', 'dagger', 'spear'].includes(item.subtype);
            case 'armor':
                return item.type === 'armor' || ['helmet', 'chest', 'gloves', 'boots', 'belt', 'shield', 'amulet', 'ring'].includes(item.subtype);
            case 'consumable':
                return item.type === 'consumable' || item.type === 'potion' || item.type === 'scroll';
            case 'material':
                return item.type === 'material' || item.type === 'crafting';
            case 'quest':
                return item.type === 'quest';
            default:
                return true;
        }
    }

    /**
     * Search items by term
     */
    search(term) {
        this.searchTerm = term.toLowerCase().trim();
        const input = document.getElementById('inventory-search');
        if (input) input.value = this.searchTerm;
        this.render();
    }

    // ============================================================
    // Sort
    // ============================================================

    /**
     * Sort items by the given mode
     */
    sortBy(mode) {
        this.sortMode = mode;

        // Update button states
        document.querySelectorAll('.inv-sort-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.sortMode === mode);
        });

        if (mode === 'default') {
            // Reload from server to restore original order
            this.loadFromServer();
        } else {
            this.render();
        }
    }

    // ============================================================
    // Server Communication
    // ============================================================

    /**
     * Load inventory data from server
     */
    async loadFromServer(data) {
        try {
            let inventoryData = data;
            if (!inventoryData && window.GameAPI) {
                inventoryData = await window.GameAPI.getInventory();
            }

            if (inventoryData) {
                if (inventoryData.items) {
                    this.items = inventoryData.items;
                } else if (Array.isArray(inventoryData)) {
                    this.items = inventoryData;
                }

                if (inventoryData.gold !== undefined) {
                    if (window.GameState) {
                        window.GameState.player.gold = inventoryData.gold;
                    }
                }

                // Ensure array is exactly 60 slots
                while (this.items.length < this.slots) {
                    this.items.push(null);
                }
                this.items = this.items.slice(0, this.slots);

                this.render();
            }
        } catch (err) {
            console.error('Failed to load inventory:', err);
            if (window.NotificationManager) {
                window.NotificationManager.show('Failed to load inventory.', 'error');
            }
        }
    }

    /**
     * Update a single slot
     */
    updateItem(slotIndex, item) {
        if (slotIndex < 0 || slotIndex >= this.slots) return;
        this.items[slotIndex] = item;
        this.render();
    }

    // ============================================================
    // Utility Methods
    // ============================================================

    /**
     * Get the number of items in inventory
     */
    getItemCount() {
        return this.items.filter(i => i !== null).length;
    }

    /**
     * Check if there is at least one empty slot
     */
    hasSpace() {
        return this.items.some(i => i === null);
    }

    /**
     * Find a slot by item ID
     */
    findItemById(itemId) {
        return this.items.findIndex(i => i && i.id === itemId);
    }

    /**
     * Find all slots containing a specific item type
     */
    findItemsByType(type) {
        return this.items
            .map((item, i) => ({ item, slot: i }))
            .filter(x => x.item && x.item.type === type);
    }

    /**
     * Count items of a specific type
     */
    countItemsByType(type) {
        return this.items.filter(i => i && i.type === type).length;
    }

    /**
     * Get total gold value of all items
     */
    getTotalValue() {
        return this.items.reduce((sum, item) => sum + (item?.value || 0), 0);
    }

    /**
     * Format gold amount with commas
     */
    formatGold(amount) {
        return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    /**
     * Format stack count (e.g., 1000 -> "1k")
     */
    formatStackCount(count) {
        if (count >= 1000000) return `${(count / 1000000).toFixed(1)}m`;
        if (count >= 10000) return `${(count / 1000).toFixed(1)}k`;
        return count.toString();
    }

    // ============================================================
    // Color Helpers
    // ============================================================

    /**
     * Get the border color for an item rarity
     * White=common, Blue=magic, Yellow=rare, Orange=unique, Purple=legendary
     */
    getRarityColor(rarity) {
        const colors = {
            common: '#ffffff',    // White
            magic: '#4a90d9',     // Blue
            rare: '#ffd700',      // Yellow
            unique: '#ff8c00',    // Orange
            legendary: '#a335ee', // Purple
            set: '#00ff00'        // Green (set items)
        };
        return colors[rarity] || colors.common;
    }

    /**
     * Get gem color for socket visualization
     */
    getGemColor(color) {
        const colors = {
            red: '#e74c3c',
            green: '#2ecc71',
            blue: '#3498db',
            white: '#ecf0f1',
            yellow: '#f1c40f',
            purple: '#9b59b6'
        };
        return colors[color] || '#888';
    }

    /**
     * Get default icon character for an item type
     */
    getDefaultIcon(type) {
        const icons = {
            weapon: '⚔️',
            armor: '🛡️',
            helmet: '⛑️',
            chest: '👕',
            gloves: '🧤',
            boots: '👢',
            belt: '🎗️',
            amulet: '📿',
            ring: '💍',
            shield: '🛡️',
            consumable: '🧪',
            potion: '🧪',
            scroll: '📜',
            material: '🔧',
            crafting: '⚒️',
            quest: '📋',
            gem: '💎',
            rune: '✦',
            key: '🔑'
        };
        return icons[type] || '📦';
    }

    /**
     * Get background color/gradient for item icon based on rarity
     */
    getItemBackground(item) {
        const rarity = item.rarity || 'common';
        const backgrounds = {
            common: '#2a2a3e',
            magic: '#1a2a4e',
            rare: '#3a3a1e',
            unique: '#3a2a1e',
            legendary: '#2a1a3e',
            set: '#1a3a1e'
        };
        return backgrounds[rarity] || backgrounds.common;
    }

    /**
     * Clean up resources when panel is closed
     */
    destroy() {
        this.cancelDrag();
        this.hideContextMenu();
        this.hideDropConfirm();
        this.hideTooltip();

        const grid = document.getElementById('inventory-grid');
        if (grid) grid.innerHTML = '';
    }
}

// Register globally
window.InventoryUI = new InventoryUI();
