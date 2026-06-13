/**
 * Aethermoor - Skill Layout Editor
 * 
 * Allows players to customize their skill bar layout:
 * - Drag and drop skill reordering
 * - Multiple skill bar pages
 * - Skill slot customization
 * - Save/load layouts
 */

class SkillLayoutEditor {
    constructor() {
        this.currentPage = 0;
        this.maxPages = 3;
        this.skillSlots = [];
        this.availableSkills = [];
        this.isDragging = false;
        this.draggedSkill = null;
        this.draggedFromSlot = null;
        this.dragOverSlot = null;
        
        this.layouts = [];
        this.currentLayoutName = 'default';
        
        this.settings = {
            showSkillIcons: true,
            showKeybinds: true,
            showCooldowns: true,
            slotSize: 48,
            showTooltips: true
        };
        
        this.container = null;
        this.isOpen = false;
    }
    
    init() {
        this._loadFromStorage();
        this._createContainer();
        this._bindEvents();
        console.log('[SkillLayoutEditor] Initialized');
    }
    
    _loadFromStorage() {
        try {
            const saved = localStorage.getItem('aethermoor_skill_layouts');
            if (saved) {
                this.layouts = JSON.parse(saved);
            } else {
                this._createDefaultLayouts();
            }
        } catch (e) {
            this._createDefaultLayouts();
        }
    }
    
    _saveToStorage() {
        try {
            localStorage.setItem('aethermoor_skill_layouts', JSON.stringify(this.layouts));
        } catch (e) {
            console.warn('[SkillLayoutEditor] Failed to save layouts');
        }
    }
    
    _createDefaultLayouts() {
        this.layouts = [
            {
                name: 'Combat',
                page: 0,
                slots: [
                    { slot: 0, skillId: 'strike', key: '1' },
                    { slot: 1, skillId: 'cleave', key: '2' },
                    { slot: 2, skillId: 'charge', key: '3' },
                    { slot: 3, skillId: 'shield_bash', key: '4' },
                    { slot: 4, skillId: 'battle_cry', key: '5' },
                    { slot: 5, skillId: 'whirlwind', key: '6' },
                    { slot: 6, skillId: 'rend', key: '7' },
                    { slot: 7, skillId: 'execute', key: '8' }
                ]
            },
            {
                name: 'Defense',
                page: 1,
                slots: [
                    { slot: 0, skillId: 'block', key: '1' },
                    { slot: 1, skillId: 'parry', key: '2' },
                    { slot: 2, skillId: 'dodge', key: '3' },
                    { slot: 3, skillId: 'fortify', key: '4' },
                    { slot: 4, skillId: 'taunt', key: '5' },
                    { slot: 5, skillId: 'shield_wall', key: '6' },
                    { slot: 6, skillId: 'retaliate', key: '7' },
                    { slot: 7, skillId: 'last_stand', key: '8' }
                ]
            },
            {
                name: 'Utility',
                page: 2,
                slots: [
                    { slot: 0, skillId: 'sprint', key: '1' },
                    { slot: 1, skillId: 'dash', key: '2' },
                    { slot: 2, skillId: 'jump', key: '3' },
                    { slot: 3, skillId: 'mount', key: '4' },
                    { slot: 4, skillId: 'stealth', key: '5' },
                    { slot: 5, skillId: 'trap', key: '6' },
                    { slot: 6, skillId: 'bandage', key: '7' },
                    { slot: 7, skillId: 'flare', key: '8' }
                ]
            }
        ];
    }
    
    _createContainer() {
        this.container = document.createElement('div');
        this.container.id = 'skill-layout-editor';
        this.container.className = 'skill-layout-editor hidden';
        this.container.innerHTML = `
            <div class="sle-header">
                <h2>Skill Bar Layout</h2>
                <div class="sle-header-actions">
                    <select id="sle-layout-select" class="sle-select">
                        ${this.layouts.map((l, i) => `<option value="${i}">${l.name}</option>`).join('')}
                    </select>
                    <button class="btn btn-sm btn-outline" id="sle-new-layout">New Layout</button>
                    <button class="btn btn-sm btn-outline" id="sle-delete-layout">Delete</button>
                    <button class="btn btn-sm btn-primary" id="sle-save">Save & Close</button>
                </div>
            </div>
            <div class="sle-content">
                <div class="sle-preview">
                    <h3>Preview</h3>
                    <div class="sle-skill-bar" id="sle-skill-bar">
                        ${this._renderSkillSlots()}
                    </div>
                    <div class="sle-page-indicator">
                        ${Array(this.maxPages).fill(0).map((_, i) => 
                            `<button class="sle-page-btn ${i === this.currentPage ? 'active' : ''}" data-page="${i}">${i + 1}</button>`
                        ).join('')}
                    </div>
                </div>
                <div class="sle-skills-library">
                    <h3>Available Skills</h3>
                    <input type="text" id="sle-search" class="sle-search" placeholder="Search skills...">
                    <div class="sle-skills-list" id="sle-skills-list">
                        ${this._renderAvailableSkills()}
                    </div>
                </div>
            </div>
            <div class="sle-instructions">
                <p><strong>How to use:</strong> Drag skills from the library to slots, or drag between slots to reorder. Right-click a slot to clear it.</p>
            </div>
        `;
        
        document.body.appendChild(this.container);
    }
    
    _renderSkillSlots() {
        const layout = this.layouts[this.currentPage];
        if (!layout) return '';
        
        let slotsHtml = '';
        for (let i = 0; i < 8; i++) {
            const slotData = layout.slots.find(s => s.slot === i);
            const skill = slotData ? this._getSkillById(slotData.skillId) : null;
            
            slotsHtml += `
                <div class="sle-skill-slot ${skill ? 'filled' : ''}" 
                     data-slot="${i}"
                     draggable="${skill ? 'true' : 'false'}">
                    ${skill ? `
                        <div class="sle-skill-icon" style="background: ${skill.color || '#444'}">
                            <span class="sle-skill-key">${slotData?.key || ''}</span>
                        </div>
                        <div class="sle-skill-name">${skill.name}</div>
                    ` : `
                        <div class="sle-slot-empty">+</div>
                    `}
                </div>
            `;
        }
        return slotsHtml;
    }
    
    _renderAvailableSkills() {
        return this.availableSkills.map(skill => `
            <div class="sle-skill-item" draggable="true" data-skill-id="${skill.id}">
                <div class="sle-skill-icon" style="background: ${skill.color || '#444'}">
                    ${skill.icon || skill.name.charAt(0)}
                </div>
                <div class="sle-skill-info">
                    <span class="sle-skill-name">${skill.name}</span>
                    <span class="sle-skill-type">${skill.type}</span>
                </div>
            </div>
        `).join('');
    }
    
    _getSkillById(skillId) {
        return this.availableSkills.find(s => s.id === skillId);
    }
    
    _bindEvents() {
        document.getElementById('sle-save')?.addEventListener('click', () => this.saveAndClose());
        document.getElementById('sle-new-layout')?.addEventListener('click', () => this.createNewLayout());
        document.getElementById('sle-delete-layout')?.addEventListener('click', () => this.deleteLayout());
        document.getElementById('sle-search')?.addEventListener('input', (e) => this.filterSkills(e.target.value));
        
        document.querySelectorAll('.sle-page-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.currentPage = parseInt(btn.dataset.page);
                this._updatePreview();
            });
        });
        
        this.container.addEventListener('dragstart', (e) => this.handleDragStart(e));
        this.container.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.container.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.container.addEventListener('drop', (e) => this.handleDrop(e));
        this.container.addEventListener('dragend', (e) => this.handleDragEnd(e));
        
        this.container.addEventListener('contextmenu', (e) => this.handleRightClick(e));
    }
    
    handleDragStart(e) {
        const skillItem = e.target.closest('.sle-skill-item');
        const skillSlot = e.target.closest('.sle-skill-slot');
        
        if (skillItem) {
            this.isDragging = true;
            this.draggedSkill = skillItem.dataset.skillId;
            this.draggedFromSlot = null;
            e.dataTransfer.effectAllowed = 'copy';
            skillItem.classList.add('dragging');
        } else if (skillSlot && skillSlot.classList.contains('filled')) {
            this.isDragging = true;
            this.draggedSkill = skillSlot.querySelector('.sle-skill-name')?.textContent;
            this.draggedFromSlot = parseInt(skillSlot.dataset.slot);
            e.dataTransfer.effectAllowed = 'move';
            skillSlot.classList.add('dragging');
        }
    }
    
    handleDragOver(e) {
        e.preventDefault();
        const slot = e.target.closest('.sle-skill-slot');
        if (slot) {
            this.dragOverSlot = parseInt(slot.dataset.slot);
            slot.classList.add('drag-over');
        }
    }
    
    handleDragLeave(e) {
        const slot = e.target.closest('.sle-skill-slot');
        if (slot) {
            slot.classList.remove('drag-over');
        }
    }
    
    handleDrop(e) {
        e.preventDefault();
        
        const slot = e.target.closest('.sle-skill-slot');
        if (!slot) return;
        
        const targetSlot = parseInt(slot.dataset.slot);
        
        if (this.draggedFromSlot !== null) {
            this._swapSlots(this.draggedFromSlot, targetSlot);
        } else if (this.draggedSkill) {
            this._assignSkillToSlot(this.draggedSkill, targetSlot);
        }
        
        this._updatePreview();
    }
    
    handleDragEnd(e) {
        this.isDragging = false;
        this.draggedSkill = null;
        this.draggedFromSlot = null;
        this.dragOverSlot = null;
        
        document.querySelectorAll('.dragging, .drag-over').forEach(el => {
            el.classList.remove('dragging', 'drag-over');
        });
    }
    
    handleRightClick(e) {
        e.preventDefault();
        const slot = e.target.closest('.sle-skill-slot');
        if (slot && slot.classList.contains('filled')) {
            this._clearSlot(parseInt(slot.dataset.slot));
            this._updatePreview();
        }
    }
    
    _swapSlots(from, to) {
        const layout = this.layouts[this.currentPage];
        if (!layout) return;
        
        const fromSlot = layout.slots.find(s => s.slot === from);
        const toSlot = layout.slots.find(s => s.slot === to);
        
        if (fromSlot && toSlot) {
            const tempSkill = { ...fromSlot };
            fromSlot.skillId = toSlot.skillId;
            fromSlot.key = toSlot.key;
            toSlot.skillId = tempSkill.skillId;
            toSlot.key = tempSkill.key;
        } else if (fromSlot) {
            fromSlot.slot = to;
            if (!toSlot) {
                layout.slots = layout.slots.filter(s => s.slot !== from);
                layout.slots.push({ slot: to, skillId: fromSlot.skillId, key: fromSlot.key });
            }
        }
    }
    
    _assignSkillToSlot(skillId, slot) {
        const layout = this.layouts[this.currentPage];
        if (!layout) return;
        
        const existingSlot = layout.slots.find(s => s.slot === slot);
        if (existingSlot) {
            existingSlot.skillId = skillId;
        } else {
            layout.slots.push({ slot, skillId, key: (slot + 1).toString() });
        }
    }
    
    _clearSlot(slot) {
        const layout = this.layouts[this.currentPage];
        if (!layout) return;
        
        layout.slots = layout.slots.filter(s => s.slot !== slot);
    }
    
    _updatePreview() {
        const bar = document.getElementById('sle-skill-bar');
        if (bar) {
            bar.innerHTML = this._renderSkillSlots();
        }
        
        document.querySelectorAll('.sle-page-btn').forEach((btn, i) => {
            btn.classList.toggle('active', i === this.currentPage);
        });
    }
    
    filterSkills(query) {
        const items = document.querySelectorAll('.sle-skill-item');
        const lowerQuery = query.toLowerCase();
        
        items.forEach(item => {
            const name = item.querySelector('.sle-skill-name')?.textContent.toLowerCase() || '';
            const type = item.querySelector('.sle-skill-type')?.textContent.toLowerCase() || '';
            const matches = name.includes(lowerQuery) || type.includes(lowerQuery);
            item.classList.toggle('hidden', !matches);
        });
    }
    
    createNewLayout() {
        const name = prompt('Enter layout name:', `Layout ${this.layouts.length + 1}`);
        if (!name) return;
        
        this.layouts.push({
            name,
            page: this.layouts.length,
            slots: []
        });
        
        const select = document.getElementById('sle-layout-select');
        if (select) {
            select.innerHTML = this.layouts.map((l, i) => `<option value="${i}">${l.name}</option>`).join('');
            select.value = this.layouts.length - 1;
        }
        
        this.currentPage = this.layouts.length - 1;
        this._updatePreview();
    }
    
    deleteLayout() {
        if (this.layouts.length <= 1) {
            alert('Cannot delete the last layout');
            return;
        }
        
        const select = document.getElementById('sle-layout-select');
        const index = parseInt(select?.value || 0);
        
        if (confirm(`Delete layout "${this.layouts[index].name}"?`)) {
            this.layouts.splice(index, 1);
            
            const newSelect = document.getElementById('sle-layout-select');
            if (newSelect) {
                newSelect.innerHTML = this.layouts.map((l, i) => `<option value="${i}">${l.name}</option>`).join('');
            }
            
            this.currentPage = 0;
            this._updatePreview();
        }
    }
    
    saveAndClose() {
        this._saveToStorage();
        this._applyToGame();
        this.close();
    }
    
    _applyToGame() {
        if (window.GameState?.player) {
            const layout = this.layouts[this.currentPage];
            if (layout) {
                window.GameState.player.skillLayout = layout.slots;
            }
        }
        
        if (window.SkillBar) {
            window.SkillBar.loadLayout(this.layouts[this.currentPage]?.slots || []);
        }
    }
    
    open() {
        this.isOpen = true;
        this.container.classList.remove('hidden');
        this._loadAvailableSkills();
        this._updatePreview();
    }
    
    close() {
        this.isOpen = false;
        this.container.classList.add('hidden');
    }
    
    toggle() {
        if (this.isOpen) {
            this.close();
        } else {
            this.open();
        }
    }
    
    _loadAvailableSkills() {
        if (window.SkillDatabase) {
            this.availableSkills = window.SkillDatabase.getAllSkills();
        } else {
            this.availableSkills = this._getDefaultSkills();
        }
        
        const list = document.getElementById('sle-skills-list');
        if (list) {
            list.innerHTML = this._renderAvailableSkills();
        }
    }
    
    _getDefaultSkills() {
        return [
            { id: 'strike', name: 'Strike', type: 'Attack', color: '#e74c3c' },
            { id: 'cleave', name: 'Cleave', type: 'Attack', color: '#e74c3c' },
            { id: 'charge', name: 'Charge', type: 'Movement', color: '#3498db' },
            { id: 'shield_bash', name: 'Shield Bash', type: 'Defense', color: '#f1c40f' },
            { id: 'battle_cry', name: 'Battle Cry', type: 'Buff', color: '#9b59b6' },
            { id: 'whirlwind', name: 'Whirlwind', type: 'Attack', color: '#e74c3c' },
            { id: 'rend', name: 'Rend', type: 'Debuff', color: '#e67e22' },
            { id: 'execute', name: 'Execute', type: 'Attack', color: '#c0392b' },
            { id: 'block', name: 'Block', type: 'Defense', color: '#f1c40f' },
            { id: 'parry', name: 'Parry', type: 'Defense', color: '#f1c40f' },
            { id: 'dodge', name: 'Dodge', type: 'Defense', color: '#2ecc71' },
            { id: 'fortify', name: 'Fortify', type: 'Buff', color: '#9b59b6' },
            { id: 'taunt', name: 'Taunt', type: 'Control', color: '#e67e22' },
            { id: 'shield_wall', name: 'Shield Wall', type: 'Defense', color: '#f1c40f' },
            { id: 'retaliate', name: 'Retaliate', type: 'Counter', color: '#e74c3c' },
            { id: 'last_stand', name: 'Last Stand', type: 'Ultimate', color: '#c0392b' },
            { id: 'sprint', name: 'Sprint', type: 'Movement', color: '#3498db' },
            { id: 'dash', name: 'Dash', type: 'Movement', color: '#3498db' },
            { id: 'jump', name: 'Jump', type: 'Movement', color: '#3498db' },
            { id: 'mount', name: 'Mount', type: 'Utility', color: '#95a5a6' },
            { id: 'stealth', name: 'Stealth', type: 'Utility', color: '#2ecc71' },
            { id: 'trap', name: 'Trap', type: 'Utility', color: '#9b59b6' },
            { id: 'bandage', name: 'Bandage', type: 'Healing', color: '#2ecc71' },
            { id: 'flare', name: 'Flare', type: 'Utility', color: '#f39c12' }
        ];
    }
    
    getCurrentLayout() {
        return this.layouts[this.currentPage];
    }
    
    setLayout(layoutIndex) {
        if (layoutIndex >= 0 && layoutIndex < this.layouts.length) {
            this.currentPage = layoutIndex;
            this._updatePreview();
            this._applyToGame();
        }
    }
}

window.SkillLayoutEditor = new SkillLayoutEditor();
