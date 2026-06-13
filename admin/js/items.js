/**
 * Aethermoor Admin Panel - Item Management Module
 * Item browser, circulation stats, UUID tracking, drop rates, templates, tradeability
 */

(function() {
    'use strict';

    let allItems = [];
    let currentPage = 1;
    const pageSize = 25;

    async function load() {
        await loadItems();
        setupEventListeners();
    }

    async function loadItems() {
        try {
            const data = await window.adminApi('/items');
            allItems = data.items || [];
            renderTable(allItems);
        } catch (error) {
            console.error('Failed to load items:', error);
            showToast('error', 'Error', 'Failed to load item list.');
        }
    }

    function renderTable(items) {
        const container = document.getElementById('itemsTableContainer');
        if (!container) return;

        const totalPages = Math.ceil(items.length / pageSize);
        const start = (currentPage - 1) * pageSize;
        const pageItems = items.slice(start, start + pageSize);

        container.innerHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Type</th>
                        <th>Rarity</th>
                        <th>In Circulation</th>
                        <th>Tradeable</th>
                        <th>Drop Rate</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${pageItems.length === 0 ? '<tr><td colspan="8" class="text-center text-muted">No items found</td></tr>' :
                        pageItems.map(item => `
                        <tr>
                            <td>${item.id}</td>
                            <td class="rarity-${item.rarity || 'common'}">${escapeHtml(item.name)}</td>
                            <td><span class="badge badge-info">${escapeHtml(item.type)}</span></td>
                            <td><span class="badge rarity-${item.rarity || 'common'}">${escapeHtml(item.rarity || 'common')}</span></td>
                            <td>${formatNumber(item.circulationCount || 0)}</td>
                            <td>${item.tradeable ? '<span class="badge badge-success">Yes</span>' : '<span class="badge badge-danger">No</span>'}</td>
                            <td>${item.dropRate ? (item.dropRate * 100).toFixed(2) + '%' : 'N/A'}</td>
                            <td class="actions-cell">
                                <button class="btn btn-sm btn-secondary" onclick="window.AdminItems.inspect('${item.id}')" title="Inspect">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-sm btn-warning" onclick="window.AdminItems.editItem('${item.id}')" title="Edit" ${!window.checkPermission(2) ? 'disabled' : ''}>
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-sm btn-primary" onclick="window.AdminItems.trackItem('${item.id}')" title="Track by UUID">
                                    <i class="fas fa-search-location"></i>
                                </button>
                                <button class="btn btn-sm btn-secondary" onclick="window.AdminItems.configureDropRates('${item.id}')" title="Drop Rates" ${!window.checkPermission(2) ? 'disabled' : ''}>
                                    <i class="fas fa-percentage"></i>
                                </button>
                                <button class="btn btn-sm ${item.tradeable ? 'btn-danger' : 'btn-success'}" onclick="window.AdminItems.toggleTradeable('${item.id}')" title="${item.tradeable ? 'Make Non-Tradeable' : 'Make Tradeable'}" ${!window.checkPermission(2) ? 'disabled' : ''}>
                                    <i class="fas fa-exchange-alt"></i>
                                </button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <div class="pagination">
                <div class="pagination-info">Showing ${start + 1}-${Math.min(start + pageSize, items.length)} of ${items.length}</div>
                <div class="pagination-controls">
                    <button class="page-btn" onclick="window.AdminItems.goToPage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>
                        <i class="fas fa-chevron-left"></i>
                    </button>
                    ${generatePageButtons(totalPages)}
                    <button class="page-btn" onclick="window.AdminItems.goToPage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
            </div>
        `;
    }

    function generatePageButtons(totalPages) {
        let buttons = '';
        const maxVisible = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
        let endPage = Math.min(totalPages, startPage + maxVisible - 1);
        if (endPage - startPage < maxVisible - 1) startPage = Math.max(1, endPage - maxVisible + 1);
        for (let i = startPage; i <= endPage; i++) {
            buttons += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="window.AdminItems.goToPage(${i})">${i}</button>`;
        }
        return buttons;
    }

    function setupEventListeners() {
        const searchInput = document.getElementById('itemSearch');
        if (searchInput) {
            let debounceTimer;
            searchInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => filterItems(), 300);
            });
        }

        ['itemRarityFilter', 'itemTypeFilter'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => filterItems());
        });

        const createBtn = document.getElementById('createItemBtn');
        if (createBtn) createBtn.addEventListener('click', () => createNewItem());

        const exportBtn = document.getElementById('exportItemsBtn');
        if (exportBtn) exportBtn.addEventListener('click', exportItems);
    }

    function filterItems() {
        const search = (document.getElementById('itemSearch')?.value || '').toLowerCase();
        const rarity = document.getElementById('itemRarityFilter')?.value || 'all';
        const type = document.getElementById('itemTypeFilter')?.value || 'all';

        let filtered = allItems.filter(item => {
            if (search && !item.name.toLowerCase().includes(search)) return false;
            if (rarity !== 'all' && (item.rarity || '').toLowerCase() !== rarity) return false;
            if (type !== 'all' && (item.type || '').toLowerCase() !== type) return false;
            return true;
        });

        currentPage = 1;
        renderTable(filtered);
    }

    function goToPage(page) {
        const totalPages = Math.ceil(allItems.length / pageSize);
        if (page < 1 || page > totalPages) return;
        currentPage = page;
        filterItems();
    }

    async function inspect(itemId) {
        try {
            const data = await window.adminApi(`/items/${itemId}`);
            const item = data.item;

            const content = `
                <div class="item-detail">
                    <h4 class="rarity-${item.rarity || 'common'}" style="margin-bottom: 15px;">${escapeHtml(item.name)}</h4>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Type</label>
                            <input type="text" value="${escapeHtml(item.type)}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Rarity</label>
                            <input type="text" value="${escapeHtml(item.rarity)}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Tradeable</label>
                            <input type="text" value="${item.tradeable ? 'Yes' : 'No'}" readonly>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>In Circulation</label>
                            <input type="text" value="${formatNumber(item.circulationCount || 0)}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Base Drop Rate</label>
                            <input type="text" value="${item.dropRate ? (item.dropRate * 100).toFixed(4) + '%' : 'N/A'}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Stackable</label>
                            <input type="text" value="${item.stackable ? 'Yes (max ' + (item.maxStack || 99) + ')' : 'No'}" readonly>
                        </div>
                    </div>
                    ${item.description ? `
                        <div class="form-group">
                            <label>Description</label>
                            <textarea readonly rows="3">${escapeHtml(item.description)}</textarea>
                        </div>
                    ` : ''}
                    ${item.stats ? `
                        <div class="form-group">
                            <label>Stats</label>
                            <div>
                                ${Object.entries(item.stats).map(([k, v]) => `<span class="badge badge-primary">${escapeHtml(k)}: +${v}</span>`).join(' ')}
                            </div>
                        </div>
                    ` : ''}
                </div>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: 'Item Details',
                    content,
                    footer: '<button class="btn btn-secondary" onclick="window.AdminModal.close()">Close</button>'
                });
            }
        } catch (error) {
            showToast('error', 'Error', 'Failed to load item details.');
        }
    }

    async function editItem(itemId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        try {
            const data = await window.adminApi(`/items/${itemId}`);
            const item = data.item;

            const content = `
                <form id="editItemForm">
                    <div class="form-row">
                        <div class="form-group">
                            <label>Name</label>
                            <input type="text" id="editItemName" value="${escapeHtml(item.name)}" required>
                        </div>
                        <div class="form-group">
                            <label>Type</label>
                            <select id="editItemType">
                                ${['weapon', 'armor', 'accessory', 'consumable', 'material', 'quest'].map(t =>
                                    `<option value="${t}" ${item.type === t ? 'selected' : ''}>${t}</option>`
                                ).join('')}
                            </select>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Rarity</label>
                            <select id="editItemRarity">
                                ${['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].map(r =>
                                    `<option value="${r}" ${item.rarity === r ? 'selected' : ''}>${r}</option>`
                                ).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Drop Rate (0-1)</label>
                            <input type="number" id="editItemDropRate" step="0.0001" min="0" max="1" value="${item.dropRate || 0}">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Description</label>
                        <textarea id="editItemDesc" rows="3">${escapeHtml(item.description || '')}</textarea>
                    </div>
                    <div class="form-group">
                        <label>Reason (for audit log)</label>
                        <textarea id="editItemReason" rows="2" required placeholder="Why are you editing this item?"></textarea>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save</button>
                        <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                    </div>
                </form>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: `Edit Item: ${item.name}`,
                    content,
                    footer: null
                });
            }

            document.getElementById('editItemForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                try {
                    await window.adminApi(`/items/${itemId}`, {
                        method: 'PUT',
                        body: JSON.stringify({
                            name: document.getElementById('editItemName').value,
                            type: document.getElementById('editItemType').value,
                            rarity: document.getElementById('editItemRarity').value,
                            dropRate: parseFloat(document.getElementById('editItemDropRate').value),
                            description: document.getElementById('editItemDesc').value,
                            reason: document.getElementById('editItemReason').value
                        })
                    });
                    showToast('success', 'Item Updated', 'Item has been updated successfully.');
                    window.AdminModal.close();
                    await loadItems();
                } catch (error) {
                    showToast('error', 'Update Failed', error.message);
                }
            });
        } catch (error) {
            showToast('error', 'Error', 'Failed to load item data.');
        }
    }

    async function trackItem(itemId) {
        try {
            const uuid = prompt('Enter item UUID to track:');
            if (!uuid) return;

            const data = await window.adminApi(`/items/${itemId}/track/${uuid}`);
            const history = data.history || [];

            const content = `
                <h4 style="color: var(--gold-primary); margin-bottom: 15px;">UUID: ${escapeHtml(uuid)}</h4>
                <table class="data-table">
                    <thead><tr><th>Date</th><th>Event</th><th>From</th><th>To</th></tr></thead>
                    <tbody>
                        ${history.length === 0 ? '<tr><td colspan="4" class="text-center text-muted">No ownership history</td></tr>' :
                            history.map(h => `
                                <tr>
                                    <td>${formatDate(h.timestamp)}</td>
                                    <td><span class="badge badge-primary">${escapeHtml(h.event)}</span></td>
                                    <td>${escapeHtml(h.from || 'System')}</td>
                                    <td>${escapeHtml(h.to || 'System')}</td>
                                </tr>
                            `).join('')}
                    </tbody>
                </table>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: 'Item Ownership History',
                    content,
                    footer: '<button class="btn btn-secondary" onclick="window.AdminModal.close()">Close</button>'
                });
            }
        } catch (error) {
            showToast('error', 'Track Failed', error.message);
        }
    }

    async function configureDropRates(itemId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        try {
            const data = await window.adminApi(`/items/${itemId}/drop-rates`);
            const rates = data.rates || [];

            const content = `
                <form id="dropRatesForm">
                    <div class="form-group">
                        <label>Zone Drop Rates</label>
                        <table class="data-table">
                            <thead><tr><th>Zone</th><th>Rate (%)</th><th>Action</th></tr></thead>
                            <tbody id="dropRatesBody">
                                ${rates.map((r, i) => `
                                    <tr>
                                        <td><input type="text" value="${escapeHtml(r.zone)}" class="drop-rate-zone" style="width:100%;"></td>
                                        <td><input type="number" step="0.01" min="0" max="100" value="${(r.rate * 100).toFixed(2)}" class="drop-rate-value" style="width:80px;"></td>
                                        <td><button type="button" class="btn btn-xs btn-danger" onclick="this.closest('tr').remove()"><i class="fas fa-trash"></i></button></td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                        <button type="button" class="btn btn-sm btn-secondary mt-10" onclick="window.AdminItems.addDropRateRow()">
                            <i class="fas fa-plus"></i> Add Zone
                        </button>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save Drop Rates</button>
                        <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                    </div>
                </form>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: `Configure Drop Rates: ${data.itemName || itemId}`,
                    content,
                    footer: null
                });
            }

            document.getElementById('dropRatesForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const zones = [];
                document.querySelectorAll('#dropRatesBody tr').forEach(tr => {
                    const zone = tr.querySelector('.drop-rate-zone')?.value;
                    const rate = parseFloat(tr.querySelector('.drop-rate-value')?.value) / 100;
                    if (zone && !isNaN(rate)) zones.push({ zone, rate });
                });

                try {
                    await window.adminApi(`/items/${itemId}/drop-rates`, {
                        method: 'PUT',
                        body: JSON.stringify({ rates: zones })
                    });
                    showToast('success', 'Drop Rates Updated', 'Zone drop rates have been saved.');
                    window.AdminModal.close();
                } catch (error) {
                    showToast('error', 'Update Failed', error.message);
                }
            });
        } catch (error) {
            showToast('error', 'Error', 'Failed to load drop rates.');
        }
    }

    function addDropRateRow() {
        const tbody = document.getElementById('dropRatesBody');
        if (!tbody) return;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><input type="text" placeholder="Zone name" class="drop-rate-zone" style="width:100%;"></td>
            <td><input type="number" step="0.01" min="0" max="100" value="0" class="drop-rate-value" style="width:80px;"></td>
            <td><button type="button" class="btn btn-xs btn-danger" onclick="this.closest('tr').remove()"><i class="fas fa-trash"></i></button></td>
        `;
        tbody.appendChild(tr);
    }

    async function createNewItem() {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const content = `
            <form id="createItemForm">
                <div class="form-row">
                    <div class="form-group">
                        <label>Name *</label>
                        <input type="text" id="newItemName" required>
                    </div>
                    <div class="form-group">
                        <label>Type *</label>
                        <select id="newItemType" required>
                            <option value="weapon">Weapon</option>
                            <option value="armor">Armor</option>
                            <option value="accessory">Accessory</option>
                            <option value="consumable">Consumable</option>
                            <option value="material">Material</option>
                            <option value="quest">Quest Item</option>
                        </select>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Rarity *</label>
                        <select id="newItemRarity" required>
                            <option value="common">Common</option>
                            <option value="uncommon">Uncommon</option>
                            <option value="rare">Rare</option>
                            <option value="epic">Epic</option>
                            <option value="legendary">Legendary</option>
                            <option value="mythic">Mythic</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Drop Rate (0-1)</label>
                        <input type="number" id="newItemDropRate" step="0.0001" min="0" max="1" value="0.01">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Stackable</label>
                        <select id="newItemStackable">
                            <option value="true">Yes</option>
                            <option value="false">No</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Max Stack</label>
                        <input type="number" id="newItemMaxStack" value="99" min="1">
                    </div>
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="newItemDesc" rows="3"></textarea>
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn btn-primary"><i class="fas fa-plus"></i> Create Item</button>
                    <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                </div>
            </form>
        `;

        if (window.AdminModal) {
            window.AdminModal.open({
                title: 'Create New Item Template',
                content,
                footer: null
            });
        }

        document.getElementById('createItemForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await window.adminApi('/items', {
                    method: 'POST',
                    body: JSON.stringify({
                        name: document.getElementById('newItemName').value,
                        type: document.getElementById('newItemType').value,
                        rarity: document.getElementById('newItemRarity').value,
                        dropRate: parseFloat(document.getElementById('newItemDropRate').value),
                        stackable: document.getElementById('newItemStackable').value === 'true',
                        maxStack: parseInt(document.getElementById('newItemMaxStack').value),
                        description: document.getElementById('newItemDesc').value
                    })
                });
                showToast('success', 'Item Created', 'New item template has been created.');
                window.AdminModal.close();
                await loadItems();
            } catch (error) {
                showToast('error', 'Create Failed', error.message);
            }
        });
    }

    async function toggleTradeable(itemId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const item = allItems.find(i => i.id === itemId);
        const action = item?.tradeable ? 'make non-tradeable' : 'make tradeable';
        const confirmed = await window.confirmAction(`Are you sure you want to ${action} this item?`);
        if (!confirmed) return;

        try {
            await window.adminApi(`/items/${itemId}/tradeable`, {
                method: 'PUT',
                body: JSON.stringify({ tradeable: !item?.tradeable })
            });
            showToast('success', 'Updated', `Item is now ${!item?.tradeable ? 'tradeable' : 'non-tradeable'}.`);
            await loadItems();
        } catch (error) {
            showToast('error', 'Update Failed', error.message);
        }
    }

    function exportItems() {
        const headers = ['ID', 'Name', 'Type', 'Rarity', 'In Circulation', 'Tradeable', 'Drop Rate', 'Description'];
        const rows = allItems.map(item => [
            item.id, item.name, item.type, item.rarity,
            item.circulationCount || 0, item.tradeable ? 'Yes' : 'No',
            item.dropRate || 0, item.description || ''
        ]);

        let csv = headers.join(',') + '\n';
        rows.forEach(row => {
            csv += row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(',') + '\n';
        });

        downloadFile(csv, 'items_export.csv', 'text/csv');
        showToast('success', 'Export Complete', `${allItems.length} items exported.`);
    }

    function downloadFile(content, filename, type) {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    }

    function formatNumber(num) {
        return Number(num).toLocaleString();
    }

    function formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        return new Date(dateStr).toLocaleString();
    }

    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function showToast(type, title, message) {
        if (window.showToast) window.showToast(type, title, message);
    }

    window.AdminItems = {
        load, loadItems, inspect, editItem, trackItem, configureDropRates,
        addDropRateRow, createNewItem, toggleTradeable, exportItems, goToPage, filterItems
    };
})();
