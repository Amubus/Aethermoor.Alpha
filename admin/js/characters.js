/**
 * Aethermoor Admin Panel - Character Management Module
 * Character list, inspection, stat editing, items, teleport, skill reset, death history, combat stats
 */

(function() {
    'use strict';

    let allCharacters = [];
    let currentPage = 1;
    const pageSize = 25;

    async function load() {
        await loadCharacters();
        loadClassFilters();
        setupEventListeners();
    }

    async function loadCharacters() {
        try {
            const data = await window.adminApi('/characters');
            allCharacters = data.characters || [];
            renderTable(allCharacters);
        } catch (error) {
            console.error('Failed to load characters:', error);
            showToast('error', 'Error', 'Failed to load character list.');
        }
    }

    async function loadClassFilters() {
        try {
            const data = await window.adminApi('/characters/classes');
            const select = document.getElementById('charClassFilter');
            if (!select) return;

            const classes = data.classes || ['Warrior', 'Mage', 'Ranger', 'Rogue', 'Cleric', 'Necromancer', 'Berserker', 'Paladin'];
            select.innerHTML = '<option value="all">All Classes</option>' +
                classes.map(c => `<option value="${c.toLowerCase()}">${c}</option>`).join('');
        } catch (e) {
            console.warn('Failed to load class filters:', e);
        }
    }

    function renderTable(characters) {
        const container = document.getElementById('charactersTableContainer');
        if (!container) return;

        const totalPages = Math.ceil(characters.length / pageSize);
        const start = (currentPage - 1) * pageSize;
        const pageChars = characters.slice(start, start + pageSize);

        container.innerHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Class</th>
                        <th>Level</th>
                        <th>Owner</th>
                        <th>Zone</th>
                        <th>Playtime</th>
                        <th>Deaths</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${pageChars.length === 0 ? '<tr><td colspan="10" class="text-center text-muted">No characters found</td></tr>' :
                        pageChars.map(c => `
                        <tr>
                            <td>${c.id}</td>
                            <td>${escapeHtml(c.name)}</td>
                            <td><span class="badge badge-primary">${escapeHtml(c.class)}</span></td>
                            <td>${c.level}</td>
                            <td>${escapeHtml(c.owner)}</td>
                            <td>${escapeHtml(c.zone || 'Tutorial')}</td>
                            <td>${formatPlaytime(c.playtimeMinutes || 0)}</td>
                            <td>${c.deathCount || 0}</td>
                            <td>${c.isOnline ? '<span class="badge badge-success">Online</span>' : '<span class="badge badge-info">Offline</span>'}</td>
                            <td class="actions-cell">
                                <button class="btn btn-sm btn-secondary" onclick="window.AdminCharacters.inspect('${c.id}')" title="Inspect">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-sm btn-warning" onclick="window.AdminCharacters.editStats('${c.id}')" title="Edit Stats" ${!window.checkPermission(2) ? 'disabled' : ''}>
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-sm btn-primary" onclick="window.AdminCharacters.teleport('${c.id}')" title="Teleport to Safe" ${!window.checkPermission(2) ? 'disabled' : ''}>
                                    <i class="fas fa-map-marker-alt"></i>
                                </button>
                                <button class="btn btn-sm btn-danger" onclick="window.AdminCharacters.resetSkills('${c.id}')" title="Reset Skill Tree" ${!window.checkPermission(2) ? 'disabled' : ''}>
                                    <i class="fas fa-undo"></i>
                                </button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <div class="pagination">
                <div class="pagination-info">Showing ${start + 1}-${Math.min(start + pageSize, characters.length)} of ${characters.length}</div>
                <div class="pagination-controls">
                    <button class="page-btn" onclick="window.AdminCharacters.goToPage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>
                        <i class="fas fa-chevron-left"></i>
                    </button>
                    ${generatePageButtons(totalPages)}
                    <button class="page-btn" onclick="window.AdminCharacters.goToPage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>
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
            buttons += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="window.AdminCharacters.goToPage(${i})">${i}</button>`;
        }
        return buttons;
    }

    function setupEventListeners() {
        const searchInput = document.getElementById('charSearch');
        if (searchInput) {
            let debounceTimer;
            searchInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => filterCharacters(), 300);
            });
        }

        ['charClassFilter', 'charLevelMin', 'charLevelMax'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => filterCharacters());
        });

        const exportBtn = document.getElementById('exportCharsBtn');
        if (exportBtn) exportBtn.addEventListener('click', exportCharacters);
    }

    function filterCharacters() {
        const search = (document.getElementById('charSearch')?.value || '').toLowerCase();
        const classFilter = document.getElementById('charClassFilter')?.value || 'all';
        const levelMin = parseInt(document.getElementById('charLevelMin')?.value) || 0;
        const levelMax = parseInt(document.getElementById('charLevelMax')?.value) || 999;

        let filtered = allCharacters.filter(c => {
            if (search && !c.name.toLowerCase().includes(search) && !(c.owner || '').toLowerCase().includes(search)) return false;
            if (classFilter !== 'all' && c.class.toLowerCase() !== classFilter) return false;
            if (c.level < levelMin || c.level > levelMax) return false;
            return true;
        });

        currentPage = 1;
        renderTable(filtered);
    }

    function goToPage(page) {
        const totalPages = Math.ceil(allCharacters.length / pageSize);
        if (page < 1 || page > totalPages) return;
        currentPage = page;
        filterCharacters();
    }

    async function inspect(charId) {
        try {
            const data = await window.adminApi(`/characters/${charId}`);
            const char = data.character;

            const content = `
                <div class="char-inspect">
                    <h4 style="color: var(--gold-primary); margin-bottom: 15px;">${escapeHtml(char.name)} - Lv.${char.level} ${escapeHtml(char.class)}</h4>

                    <h5 style="color: var(--text-primary); margin: 15px 0 10px;">Stats</h5>
                    <div class="form-row">
                        ${Object.entries(char.stats || {}).map(([key, val]) => `
                            <div class="form-group">
                                <label>${escapeHtml(key)}</label>
                                <input type="text" value="${val}" readonly>
                            </div>
                        `).join('')}
                    </div>

                    <h5 style="color: var(--text-primary); margin: 15px 0 10px;">Equipment</h5>
                    <div class="equip-grid">
                        ${Object.entries(char.equipment || {}).map(([slot, item]) => `
                            <div class="equip-slot">
                                <span class="text-muted">${escapeHtml(slot)}</span>
                                <span class="${item ? 'rarity-' + (item.rarity || 'common') : ''}">${item ? escapeHtml(item.name) : 'Empty'}</span>
                            </div>
                        `).join('')}
                    </div>

                    <h5 style="color: var(--text-primary); margin: 15px 0 10px;">Inventory (${(char.inventory || []).length} items)</h5>
                    <div class="inventory-list">
                        ${(char.inventory || []).slice(0, 20).map(item => `
                            <span class="badge rarity-${item.rarity || 'common'}">${escapeHtml(item.name)}</span>
                        `).join(' ')}
                        ${(char.inventory || []).length > 20 ? `<span class="text-muted">+${char.inventory.length - 20} more</span>` : ''}
                    </div>

                    <h5 style="color: var(--text-primary); margin: 15px 0 10px;">Skill Tree</h5>
                    <div class="skill-tree">
                        ${(char.skillTree || []).map(skill => `
                            <span class="badge badge-primary">${escapeHtml(skill.name)} (${skill.level}/${skill.maxLevel})</span>
                        `).join(' ') || '<span class="text-muted">No skills learned</span>'}
                    </div>

                    ${char.minion ? `
                        <h5 style="color: var(--text-primary); margin: 15px 0 10px;">Minion</h5>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Name</label>
                                <input type="text" value="${escapeHtml(char.minion.name)}" readonly>
                            </div>
                            <div class="form-group">
                                <label>Type</label>
                                <input type="text" value="${escapeHtml(char.minion.type)}" readonly>
                            </div>
                            <div class="form-group">
                                <label>Level</label>
                                <input type="text" value="${char.minion.level}" readonly>
                            </div>
                        </div>
                    ` : ''}

                    <div style="margin-top: 20px; display: flex; gap: 10px;">
                        <button class="btn btn-sm btn-warning" onclick="window.AdminCharacters.viewDeathHistory('${charId}')">
                            <i class="fas fa-skull"></i> Death History
                        </button>
                        <button class="btn btn-sm btn-info" onclick="window.AdminCharacters.viewCombatStats('${charId}')">
                            <i class="fas fa-swords"></i> Combat Stats
                        </button>
                        <button class="btn btn-sm btn-secondary" onclick="window.AdminCharacters.manageItems('${charId}')">
                            <i class="fas fa-box"></i> Manage Items
                        </button>
                    </div>
                </div>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: 'Character Inspection',
                    content,
                    footer: '<button class="btn btn-secondary" onclick="window.AdminModal.close()">Close</button>'
                });
            }
        } catch (error) {
            console.error('Failed to inspect character:', error);
            showToast('error', 'Error', 'Failed to load character details.');
        }
    }

    async function editStats(charId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        try {
            const data = await window.adminApi(`/characters/${charId}`);
            const char = data.character;

            const content = `
                <form id="editStatsForm">
                    <div class="form-row">
                        ${Object.entries(char.stats || {}).map(([key, val]) => `
                            <div class="form-group">
                                <label for="stat_${key}">${escapeHtml(key)}</label>
                                <input type="number" id="stat_${key}" value="${val}" min="0" max="9999">
                            </div>
                        `).join('')}
                    </div>
                    <div class="form-group">
                        <label for="editReason">Reason (for audit log)</label>
                        <textarea id="editReason" rows="2" placeholder="Why are you editing these stats?" required></textarea>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save Changes</button>
                        <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                    </div>
                </form>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: `Edit Stats: ${char.name}`,
                    content,
                    footer: null
                });
            }

            document.getElementById('editStatsForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const reason = document.getElementById('editReason').value;
                const stats = {};

                Object.keys(char.stats || {}).forEach(key => {
                    const input = document.getElementById(`stat_${key}`);
                    if (input) stats[key] = parseInt(input.value);
                });

                try {
                    await window.adminApi(`/characters/${charId}/stats`, {
                        method: 'PUT',
                        body: JSON.stringify({ stats, reason })
                    });
                    showToast('success', 'Stats Updated', 'Character stats have been updated.');
                    window.AdminModal.close();
                    await loadCharacters();
                } catch (error) {
                    showToast('error', 'Update Failed', error.message);
                }
            });
        } catch (error) {
            showToast('error', 'Error', 'Failed to load character data.');
        }
    }

    async function teleport(charId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const confirmed = await window.confirmAction('Teleport this character to the safe spawn location?');
        if (!confirmed) return;

        try {
            await window.adminApi(`/characters/${charId}/teleport`, {
                method: 'POST',
                body: JSON.stringify({ zone: 'safe_spawn' })
            });
            showToast('success', 'Teleported', 'Character has been teleported to safe spawn.');
        } catch (error) {
            showToast('error', 'Teleport Failed', error.message);
        }
    }

    async function resetSkills(charId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const confirmed = await window.confirmAction('Reset all skills for this character? This cannot be undone.');
        if (!confirmed) return;

        try {
            await window.adminApi(`/characters/${charId}/reset-skills`, { method: 'POST' });
            showToast('success', 'Skills Reset', 'All skill points have been refunded.');
        } catch (error) {
            showToast('error', 'Reset Failed', error.message);
        }
    }

    async function viewDeathHistory(charId) {
        try {
            const data = await window.adminApi(`/characters/${charId}/deaths`);
            const deaths = data.deaths || [];

            const content = `
                <table class="data-table">
                    <thead>
                        <tr><th>Date</th><th>Killer</th><th>Zone</th><th>Level</th></tr>
                    </thead>
                    <tbody>
                        ${deaths.length === 0 ? '<tr><td colspan="4" class="text-center text-muted">No deaths recorded</td></tr>' :
                            deaths.map(d => `
                                <tr>
                                    <td>${formatDate(d.timestamp)}</td>
                                    <td>${escapeHtml(d.killer || 'Environment')}</td>
                                    <td>${escapeHtml(d.zone)}</td>
                                    <td>${d.level}</td>
                                </tr>
                            `).join('')}
                    </tbody>
                </table>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: 'Death History',
                    content,
                    footer: '<button class="btn btn-secondary" onclick="window.AdminModal.close()">Close</button>'
                });
            }
        } catch (error) {
            showToast('error', 'Error', 'Failed to load death history.');
        }
    }

    async function viewCombatStats(charId) {
        try {
            const data = await window.adminApi(`/characters/${charId}/combat`);
            const combat = data.combat || {};

            const content = `
                <div class="form-row">
                    <div class="form-group">
                        <label>Total Kills</label>
                        <input type="text" value="${combat.totalKills || 0}" readonly>
                    </div>
                    <div class="form-group">
                        <label>Deaths</label>
                        <input type="text" value="${combat.totalDeaths || 0}" readonly>
                    </div>
                    <div class="form-group">
                        <label>K/D Ratio</label>
                        <input type="text" value="${combat.kdRatio || '0.00'}" readonly>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Total Damage Dealt</label>
                        <input type="text" value="${formatNumber(combat.totalDamageDealt || 0)}" readonly>
                    </div>
                    <div class="form-group">
                        <label>Total Damage Taken</label>
                        <input type="text" value="${formatNumber(combat.totalDamageTaken || 0)}" readonly>
                    </div>
                    <div class="form-group">
                        <label>Highest Single Hit</label>
                        <input type="text" value="${formatNumber(combat.highestHit || 0)}" readonly>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Bosses Defeated</label>
                        <input type="text" value="${combat.bossKills || 0}" readonly>
                    </div>
                    <div class="form-group">
                        <label>PvP Kills</label>
                        <input type="text" value="${combat.pvpKills || 0}" readonly>
                    </div>
                    <div class="form-group">
                        <label>PvP Deaths</label>
                        <input type="text" value="${combat.pvpDeaths || 0}" readonly>
                    </div>
                </div>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: 'Combat Statistics',
                    content,
                    footer: '<button class="btn btn-secondary" onclick="window.AdminModal.close()">Close</button>'
                });
            }
        } catch (error) {
            showToast('error', 'Error', 'Failed to load combat statistics.');
        }
    }

    async function manageItems(charId) {
        try {
            const data = await window.adminApi(`/characters/${charId}`);
            const char = data.character;

            const content = `
                <div class="form-group">
                    <label>Add Item</label>
                    <div class="flex gap-10">
                        <input type="text" id="addItemId" placeholder="Item ID or name">
                        <input type="number" id="addItemQty" value="1" min="1" max="999" style="width:80px;">
                        <button class="btn btn-sm btn-primary" onclick="window.AdminCharacters.addItem('${charId}')">Add</button>
                    </div>
                </div>
                <h5 style="color: var(--text-primary); margin: 15px 0 10px;">Current Inventory</h5>
                <table class="data-table">
                    <thead><tr><th>Item</th><th>Rarity</th><th>Qty</th><th>Action</th></tr></thead>
                    <tbody>
                        ${(char.inventory || []).map((item, idx) => `
                            <tr>
                                <td class="rarity-${item.rarity || 'common'}">${escapeHtml(item.name)}</td>
                                <td><span class="badge rarity-${item.rarity || 'common'}">${escapeHtml(item.rarity || 'common')}</span></td>
                                <td>${item.quantity || 1}</td>
                                <td>
                                    <button class="btn btn-xs btn-danger" onclick="window.AdminCharacters.removeItem('${charId}', ${idx})">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </td>
                            </tr>
                        `).join('') || '<tr><td colspan="4" class="text-center text-muted">No items</td></tr>'}
                    </tbody>
                </table>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: `Manage Items: ${char.name}`,
                    content,
                    footer: '<button class="btn btn-secondary" onclick="window.AdminModal.close()">Close</button>'
                });
            }
        } catch (error) {
            showToast('error', 'Error', 'Failed to load character inventory.');
        }
    }

    async function addItem(charId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const itemId = document.getElementById('addItemId')?.value?.trim();
        const qty = parseInt(document.getElementById('addItemQty')?.value) || 1;

        if (!itemId) {
            showToast('error', 'Error', 'Please enter an item ID or name.');
            return;
        }

        try {
            await window.adminApi(`/characters/${charId}/items`, {
                method: 'POST',
                body: JSON.stringify({ itemId, quantity: qty })
            });
            showToast('success', 'Item Added', `${qty}x ${itemId} added to inventory.`);
            manageItems(charId);
        } catch (error) {
            showToast('error', 'Add Failed', error.message);
        }
    }

    async function removeItem(charId, itemIndex) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const confirmed = await window.confirmAction('Remove this item from the character\'s inventory?');
        if (!confirmed) return;

        try {
            await window.adminApi(`/characters/${charId}/items/${itemIndex}`, { method: 'DELETE' });
            showToast('success', 'Item Removed', 'Item has been removed from inventory.');
            manageItems(charId);
        } catch (error) {
            showToast('error', 'Remove Failed', error.message);
        }
    }

    function exportCharacters() {
        const headers = ['ID', 'Name', 'Class', 'Level', 'Owner', 'Zone', 'Playtime (min)', 'Deaths', 'Online'];
        const rows = allCharacters.map(c => [
            c.id, c.name, c.class, c.level, c.owner, c.zone || 'Tutorial',
            c.playtimeMinutes || 0, c.deathCount || 0, c.isOnline ? 'Yes' : 'No'
        ]);

        let csv = headers.join(',') + '\n';
        rows.forEach(row => {
            csv += row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(',') + '\n';
        });

        downloadFile(csv, 'characters_export.csv', 'text/csv');
        showToast('success', 'Export Complete', `${allCharacters.length} characters exported.`);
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

    function formatPlaytime(minutes) {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        if (hours > 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
        if (hours > 0) return `${hours}h ${mins}m`;
        return `${mins}m`;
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

    window.AdminCharacters = {
        load, loadCharacters, inspect, editStats, teleport, resetSkills,
        viewDeathHistory, viewCombatStats, manageItems, addItem, removeItem,
        exportCharacters, goToPage, filterCharacters
    };
})();
