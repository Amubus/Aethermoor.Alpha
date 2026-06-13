/**
 * Aethermoor - Draggable Panel System
 * Panel creation, dragging, resizing, minimizing, closing, position memory, z-index management.
 */
class PanelManager {
    constructor() {
        this.panels = {};
        this.zIndexCounter = 200;
        this.dragState = null;
        this.resizeState = null;
        this.panelPositions = {};
        this.loadPositions();
    }

    init() {
        this.bindGlobalEvents();
        this.registerPanels();
    }

    registerPanels() {
        const panelDefs = [
            'inventory', 'character', 'skill-tree', 'quests', 'map', 'chat',
            'minions', 'vendor', 'crafting', 'trade', 'guild', 'housing',
            'fishing', 'cooking', 'challenges', 'filter-config', 'bug-report',
            'settings', 'game-guide', 'codex', 'proficiency', 'reputation',
            'mail', 'friends', 'pet', 'navigation'
        ];

        panelDefs.forEach(name => {
            const el = document.getElementById(`panel-${name}`);
            if (el) {
                this.panels[name] = { element: el, visible: false, minimized: false };
                this.bindPanelEvents(name, el);
                // Restore position
                const pos = this.panelPositions[name];
                if (pos) {
                    el.style.left = pos.left;
                    el.style.top = pos.top;
                }
            }
        });
    }

    bindPanelEvents(name, el) {
        const header = el.querySelector('.panel-header');
        if (header) {
            header.addEventListener('mousedown', (e) => {
                if (e.target.closest('.panel-controls')) return;
                this.startDrag(e, el, name);
            });
        }

        // Close button
        el.querySelector('.panel-close')?.addEventListener('click', () => this.close(name));

        // Minimize button
        el.querySelector('.panel-minimize')?.addEventListener('click', () => this.toggleMinimize(name));

        // Click to bring to front
        el.addEventListener('mousedown', () => this.bringToFront(name));
    }

    bindGlobalEvents() {
        document.addEventListener('mousemove', (e) => {
            if (this.dragState) this.onDrag(e);
            if (this.resizeState) this.onResize(e);
        });

        document.addEventListener('mouseup', () => {
            if (this.dragState) this.endDrag();
            if (this.resizeState) this.endResize();
        });
    }

    open(name) {
        const panel = this.panels[name];
        if (!panel) return;

        panel.element.classList.remove('hidden');
        panel.visible = true;
        this.bringToFront(name);

        // Trigger panel-specific init
        const initFn = this.getPanelInitFn(name);
        if (initFn) initFn();

        if (window.AudioManager) window.AudioManager.playClick();
    }

    close(name) {
        const panel = this.panels[name];
        if (!panel) return;

        panel.element.classList.add('hidden');
        panel.visible = false;
        this.savePosition(name, panel.element);

        if (window.AudioManager) window.AudioManager.playClick();
    }

    toggle(name) {
        const panel = this.panels[name];
        if (!panel) return;

        if (panel.visible) {
            this.close(name);
        } else {
            this.open(name);
        }
    }

    toggleMinimize(name) {
        const panel = this.panels[name];
        if (!panel) return;

        panel.minimized = !panel.minimized;
        panel.element.classList.toggle('minimized', panel.minimized);

        if (window.AudioManager) window.AudioManager.playClick();
    }

    bringToFront(name) {
        const panel = this.panels[name];
        if (!panel) return;

        this.zIndexCounter++;
        panel.element.style.zIndex = this.zIndexCounter;
    }

    startDrag(e, el, name) {
        this.dragState = {
            element: el,
            name: name,
            startX: e.clientX,
            startY: e.clientY,
            startLeft: parseInt(el.style.left) || el.offsetLeft,
            startTop: parseInt(el.style.top) || el.offsetTop
        };
        el.classList.add('dragging');
        e.preventDefault();
    }

    onDrag(e) {
        if (!this.dragState) return;

        const dx = e.clientX - this.dragState.startX;
        const dy = e.clientY - this.dragState.startY;

        this.dragState.element.style.left = `${this.dragState.startLeft + dx}px`;
        this.dragState.element.style.top = `${this.dragState.startTop + dy}px`;
    }

    endDrag() {
        if (!this.dragState) return;
        this.dragState.element.classList.remove('dragging');
        this.savePosition(this.dragState.name, this.dragState.element);
        this.dragState = null;
    }

    savePosition(name, el) {
        this.panelPositions[name] = {
            left: el.style.left,
            top: el.style.top
        };
        try {
            localStorage.setItem('aethermoor_panel_positions', JSON.stringify(this.panelPositions));
        } catch (e) {}
    }

    loadPositions() {
        try {
            const data = localStorage.getItem('aethermoor_panel_positions');
            if (data) this.panelPositions = JSON.parse(data);
        } catch (e) {}
    }

    getPanelInitFn(name) {
        const initMap = {
            'inventory': () => window.GameInventory?.init?.(),
            'character': () => {},
            'skill-tree': () => window.GameSkills?.init?.(),
            'quests': () => window.QuestJournal?.init?.(),
            'map': () => window.MapUI?.init?.(),
            'chat': () => window.ChatUI?.init?.(),
            'vendor': () => window.VendorUI?.init?.(),
            'crafting': () => window.CraftingUI?.init?.(),
            'guild': () => window.GuildUI?.init?.(),
            'settings': () => window.SettingsUI?.init?.(),
            'codex': () => window.CodexUI?.init?.(),
            'challenges': () => window.ChallengesUI?.init?.(),
            'mail': () => window.MailUI?.init?.(),
            'friends': () => window.FriendsUI?.init?.(),
            'pet': () => window.PetUI?.init?.(),
            'fishing': () => window.FishingUI?.init?.(),
            'cooking': () => window.CookingUI?.init?.(),
            'housing': () => window.HousingUI?.init?.(),
            'trade': () => window.TradeUI?.init?.(),
            'proficiency': () => window.ProficiencyUI?.init?.(),
            'reputation': () => window.ReputationUI?.init?.(),
            'navigation': () => window.Navigation?.init?.(),
            'filter-config': () => window.FilterConfigUI?.init?.(),
            'bug-report': () => window.BugReportUI?.init?.(),
            'game-guide': () => window.GameGuideUI?.init?.(),
            'minions': () => {}
        };
        return initMap[name];
    }

    toggleAll() {
        const anyVisible = Object.values(this.panels).some(p => p.visible);
        Object.keys(this.panels).forEach(name => {
            if (anyVisible) this.close(name);
            else this.open(name);
        });
    }

    isVisible(name) {
        return this.panels[name]?.visible || false;
    }
}

window.PanelManager = new PanelManager();
