/**
 * Aethermoor Admin Panel - Skin Manager Module
 * List, create, assign, configure unlock methods, export, delete skins
 */

(function() {
    'use strict';

    let allSkins = [];

    async function load() {
        await loadSkins();
        setupEventListeners();
    }

    async function loadSkins() {
        try {
            const data = await window.adminApi('/skins');
            allSkins = data.skins || [];
            renderSkinsGrid(allSkins);
        } catch (error) {
            console.error('Failed to load skins:', error);
            showToast('error', 'Error', 'Failed to load skins.');
        }
    }

    function renderSkinsGrid(skins) {
        const grid = document.getElementById('skinsGrid');
        if (!grid) return;

        grid.innerHTML = skins.length === 0 ?
            '<div class="text-center text-muted" style="padding: 40px; grid-column: 1/-1;">No skins found</div>' :
            skins.map(skin => `
                <div class="skin-card">
                    <div class="skin-preview">
                        ${skin.thumbnail ?
                            `<img src="${escapeHtml(skin.thumbnail)}" alt="${escapeHtml(skin.name)}">` :
                            `<div style="color: var(--text-muted); font-size: 48px;"><i class="fas fa-tshirt"></i></div>`
                        }
                    </div>
                    <div class="skin-info">
                        <h4 class="rarity-${skin.rarity || 'common'}">${escapeHtml(skin.name)}</h4>
                        <p>${escapeHtml(skin.description || 'No description')}</p>
                        <div class="flex gap-5 mb-10">
                            <span class="badge badge-${getUnlockBadgeColor(skin.unlockMethod)}">${escapeHtml(skin.unlockMethod || 'default')}</span>
                            ${skin.class ? `<span class="badge badge-primary">${escapeHtml(skin.class)}</span>` : ''}
                        </div>
                        <div class="skin-actions">
                            <button class="btn btn-xs btn-secondary" onclick="window.SkinManager.editSkin('${skin.id}')" title="Edit">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn btn-xs btn-primary" onclick="window.SkinManager.assignSkin('${skin.id}')" title="Assign">
                                <i class="fas fa-user-plus"></i>
                            </button>
                            <button class="btn btn-xs btn-warning" onclick="window.SkinManager.changeUnlock('${skin.id}')" title="Change Unlock">
                                <i class="fas fa-key"></i>
                            </button>
                            <button class="btn btn-xs btn-secondary" onclick="window.SkinManager.exportSkin('${skin.id}')" title="Export">
                                <i class="fas fa-download"></i>
                            </button>
                            <button class="btn btn-xs btn-danger" onclick="window.SkinManager.deleteSkin('${skin.id}')" title="Delete" ${!window.checkPermission(2) ? 'disabled' : ''}>
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `).join('');
    }

    function getUnlockBadgeColor(method) {
        const colors = {
            default: 'success',
            drop: 'warning',
            event: 'info',
            premium: 'danger'
        };
        return colors[method] || 'info';
    }

    function setupEventListeners() {
        const searchInput = document.getElementById('skinSearch');
        if (searchInput) {
            let debounceTimer;
            searchInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => filterSkins(), 300);
            });
        }

        const unlockFilter = document.getElementById('skinUnlockFilter');
        if (unlockFilter) unlockFilter.addEventListener('change', () => filterSkins());

        const createBtn = document.getElementById('createSkinBtn');
        if (createBtn) createBtn.addEventListener('click', createNewSkin);
    }

    function filterSkins() {
        const search = (document.getElementById('skinSearch')?.value || '').toLowerCase();
        const unlock = document.getElementById('skinUnlockFilter')?.value || 'all';

        let filtered = allSkins.filter(skin => {
            if (search && !skin.name.toLowerCase().includes(search)) return false;
            if (unlock !== 'all' && (skin.unlockMethod || 'default') !== unlock) return false;
            return true;
        });

        renderSkinsGrid(filtered);
    }

    async function editSkin(skinId) {
        try {
            const data = await window.adminApi(`/skins/${skinId}`);
            const skin = data.skin;

            const content = `
                <form id="editSkinForm">
                    <div class="form-group">
                        <label>Name</label>
                        <input type="text" id="editSkinName" value="${escapeHtml(skin.name)}" required>
                    </div>
                    <div class="form-group">
                        <label>Description</label>
                        <textarea id="editSkinDesc" rows="3">${escapeHtml(skin.description || '')}</textarea>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Rarity</label>
                            <select id="editSkinRarity">
                                ${['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].map(r =>
                                    `<option value="${r}" ${skin.rarity === r ? 'selected' : ''}>${r}</option>`
                                ).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Class</label>
                            <select id="editSkinClass">
                                <option value="">Any Class</option>
                                ${['warrior', 'mage', 'ranger', 'rogue', 'cleric', 'necromancer', 'berserker', 'paladin'].map(c =>
                                    `<option value="${c}" ${skin.class === c ? 'selected' : ''}>${c}</option>`
                                ).join('')}
                            </select>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Sprite Data (JSON)</label>
                        <textarea id="editSkinSprite" rows="6">${JSON.stringify(skin.spriteData || {}, null, 2)}</textarea>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save</button>
                        <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                    </div>
                </form>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: `Edit Skin: ${skin.name}`,
                    content,
                    footer: null
                });
            }

            document.getElementById('editSkinForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                try {
                    await window.adminApi(`/skins/${skinId}`, {
                        method: 'PUT',
                        body: JSON.stringify({
                            name: document.getElementById('editSkinName').value,
                            description: document.getElementById('editSkinDesc').value,
                            rarity: document.getElementById('editSkinRarity').value,
                            class: document.getElementById('editSkinClass').value,
                            spriteData: JSON.parse(document.getElementById('editSkinSprite').value)
                        })
                    });
                    showToast('success', 'Skin Updated', 'Skin has been updated.');
                    window.AdminModal.close();
                    await loadSkins();
                } catch (error) {
                    showToast('error', 'Update Failed', error.message);
                }
            });
        } catch (error) {
            showToast('error', 'Error', 'Failed to load skin data.');
        }
    }

    async function assignSkin(skinId) {
        try {
            const data = await window.adminApi(`/skins/${skinId}`);
            const skin = data.skin;

            const content = `
                <form id="assignSkinForm">
                    <div class="form-group">
                        <label>Assign To</label>
                        <select id="assignSkinTarget" required>
                            <option value="">Select target...</option>
                            <option value="class">Class (all characters of a class)</option>
                            <option value="character">Specific Character</option>
                        </select>
                    </div>
                    <div class="form-group" id="assignSkinClassGroup" style="display:none;">
                        <label>Class</label>
                        <select id="assignSkinClass">
                            ${['warrior', 'mage', 'ranger', 'rogue', 'cleric', 'necromancer', 'berserker', 'paladin'].map(c =>
                                `<option value="${c}">${c}</option>`
                            ).join('')}
                        </select>
                    </div>
                    <div class="form-group" id="assignSkinCharGroup" style="display:none;">
                        <label>Character ID</label>
                        <input type="text" id="assignSkinCharId" placeholder="Enter character ID">
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary"><i class="fas fa-user-plus"></i> Assign</button>
                        <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                    </div>
                </form>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: `Assign Skin: ${skin.name}`,
                    content,
                    footer: null
                });
            }

            document.getElementById('assignSkinTarget').addEventListener('change', (e) => {
                document.getElementById('assignSkinClassGroup').style.display = e.target.value === 'class' ? 'block' : 'none';
                document.getElementById('assignSkinCharGroup').style.display = e.target.value === 'character' ? 'block' : 'none';
            });

            document.getElementById('assignSkinForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const target = document.getElementById('assignSkinTarget').value;

                try {
                    await window.adminApi(`/skins/${skinId}/assign`, {
                        method: 'POST',
                        body: JSON.stringify({
                            targetType: target,
                            targetClass: target === 'class' ? document.getElementById('assignSkinClass').value : null,
                            targetCharId: target === 'character' ? document.getElementById('assignSkinCharId').value : null
                        })
                    });
                    showToast('success', 'Skin Assigned', 'Skin has been assigned.');
                    window.AdminModal.close();
                } catch (error) {
                    showToast('error', 'Assign Failed', error.message);
                }
            });
        } catch (error) {
            showToast('error', 'Error', 'Failed to load skin data.');
        }
    }

    async function changeUnlock(skinId) {
        const methods = ['default', 'drop', 'event', 'premium'];
        const skin = allSkins.find(s => s.id === skinId);

        const content = `
            <form id="changeUnlockForm">
                <div class="form-group">
                    <label>Unlock Method</label>
                    <select id="newUnlockMethod" required>
                        ${methods.map(m => `<option value="${m}" ${skin?.unlockMethod === m ? 'selected' : ''}>${m.charAt(0).toUpperCase() + m.slice(1)}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group" id="unlockDropGroup" style="display:none;">
                    <label>Drop Source</label>
                    <input type="text" id="unlockDropSource" placeholder="e.g. boss_name, zone_name">
                </div>
                <div class="form-group" id="unlockEventGroup" style="display:none;">
                    <label>Event Name</label>
                    <input type="text" id="unlockEventName" placeholder="e.g. harvest_festival">
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save</button>
                    <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                </div>
            </form>
        `;

        if (window.AdminModal) {
            window.AdminModal.open({
                title: `Change Unlock Method: ${skin?.name || skinId}`,
                content,
                footer: null
            });
        }

        document.getElementById('newUnlockMethod').addEventListener('change', (e) => {
            document.getElementById('unlockDropGroup').style.display = e.target.value === 'drop' ? 'block' : 'none';
            document.getElementById('unlockEventGroup').style.display = e.target.value === 'event' ? 'block' : 'none';
        });

        document.getElementById('changeUnlockForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const method = document.getElementById('newUnlockMethod').value;

            try {
                await window.adminApi(`/skins/${skinId}/unlock`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        method,
                        dropSource: method === 'drop' ? document.getElementById('unlockDropSource').value : null,
                        eventName: method === 'event' ? document.getElementById('unlockEventName').value : null
                    })
                });
                showToast('success', 'Unlock Updated', 'Skin unlock method has been changed.');
                window.AdminModal.close();
                await loadSkins();
            } catch (error) {
                showToast('error', 'Update Failed', error.message);
            }
        });
    }

    async function exportSkin(skinId) {
        try {
            const data = await window.adminApi(`/skins/${skinId}/export`);
            const skin = data.skin;

            // Export JSON definition
            const jsonBlob = new Blob([JSON.stringify(skin, null, 2)], { type: 'application/json' });
            const jsonUrl = URL.createObjectURL(jsonBlob);
            const jsonA = document.createElement('a');
            jsonA.href = jsonUrl;
            jsonA.download = `${skin.name}_skin.json`;
            jsonA.click();
            URL.revokeObjectURL(jsonUrl);

            // Export PNG if sprite data exists
            if (skin.spriteData && skin.spriteData.imageData) {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = skin.spriteData.width || 64;
                canvas.height = skin.spriteData.height || 64;

                const imageData = ctx.createImageData(canvas.width, canvas.height);
                const pixels = skin.spriteData.imageData;
                for (let i = 0; i < pixels.length; i++) {
                    imageData.data[i] = pixels[i];
                }
                ctx.putImageData(imageData, 0, 0);

                canvas.toBlob((blob) => {
                    const pngUrl = URL.createObjectURL(blob);
                    const pngA = document.createElement('a');
                    pngA.href = pngUrl;
                    pngA.download = `${skin.name}_skin.png`;
                    pngA.click();
                    URL.revokeObjectURL(pngUrl);
                });
            }

            showToast('success', 'Exported', `Skin "${skin.name}" exported as JSON and PNG.`);
        } catch (error) {
            showToast('error', 'Export Failed', error.message);
        }
    }

    async function deleteSkin(skinId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const skin = allSkins.find(s => s.id === skinId);
        const confirmed = await window.confirmAction(`Delete skin "${skin?.name}"? This cannot be undone.`);
        if (!confirmed) return;

        try {
            await window.adminApi(`/skins/${skinId}`, { method: 'DELETE' });
            showToast('success', 'Skin Deleted', 'Skin has been removed.');
            await loadSkins();
        } catch (error) {
            showToast('error', 'Delete Failed', error.message);
        }
    }

    async function createNewSkin() {
        const content = `
            <form id="createSkinForm">
                <div class="form-group">
                    <label>Name *</label>
                    <input type="text" id="newSkinName" required>
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="newSkinDesc" rows="2"></textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Rarity</label>
                        <select id="newSkinRarity">
                            ${['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].map(r =>
                                `<option value="${r}">${r}</option>`
                            ).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Class</label>
                        <select id="newSkinClass">
                            <option value="">Any Class</option>
                            ${['warrior', 'mage', 'ranger', 'rogue', 'cleric', 'necromancer', 'berserker', 'paladin'].map(c =>
                                `<option value="${c}">${c}</option>`
                            ).join('')}
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label>Unlock Method</label>
                    <select id="newSkinUnlock">
                        <option value="default">Default</option>
                        <option value="drop">Drop</option>
                        <option value="event">Event</option>
                        <option value="premium">Premium</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Sprite Data (JSON) or use Model Generator</label>
                    <textarea id="newSkinSprite" rows="6" placeholder='{"width": 64, "height": 64, "frames": []}'></textarea>
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn btn-primary"><i class="fas fa-plus"></i> Create Skin</button>
                    <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                </div>
            </form>
        `;

        if (window.AdminModal) {
            window.AdminModal.open({
                title: 'Create New Skin',
                content,
                footer: null
            });
        }

        document.getElementById('createSkinForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                let spriteData = {};
                try {
                    const raw = document.getElementById('newSkinSprite').value.trim();
                    if (raw) spriteData = JSON.parse(raw);
                } catch (parseError) {
                    showToast('warning', 'Invalid JSON', 'Sprite data will be empty. Please fix the JSON.');
                }

                await window.adminApi('/skins', {
                    method: 'POST',
                    body: JSON.stringify({
                        name: document.getElementById('newSkinName').value,
                        description: document.getElementById('newSkinDesc').value,
                        rarity: document.getElementById('newSkinRarity').value,
                        class: document.getElementById('newSkinClass').value,
                        unlockMethod: document.getElementById('newSkinUnlock').value,
                        spriteData
                    })
                });
                showToast('success', 'Skin Created', 'New skin has been created.');
                window.AdminModal.close();
                await loadSkins();
            } catch (error) {
                showToast('error', 'Create Failed', error.message);
            }
        });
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

    window.SkinManager = {
        load, loadSkins, editSkin, assignSkin, changeUnlock,
        exportSkin, deleteSkin, createNewSkin, filterSkins
    };
})();
