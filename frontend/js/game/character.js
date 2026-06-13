/**
 * Aethermoor - Character Panel UI (Phase 3)
 *
 * Character sheet with stats, resistances, offense, defense tabs,
 * equipment paper doll, derived stat calculations, and equipment management.
 *
 * Integrates with: GameState, GameAPI, PanelManager, TooltipManager, NotificationManager
 */

class CharacterUI {
    constructor() {
        this.activeTab = 'stats'; // stats, resistances, offense, defense, equipment
        this.equipmentSlots = {
            head: null,
            body: null,
            gloves: null,
            boots: null,
            amulet: null,
            ring1: null,
            ring2: null,
            belt: null,
            mainHand: null,
            offHand: null
        };
        this.baseStats = {};
        this.derivedStats = {};
        this.panelElement = null;
        this.paperDollSlots = {};
    }

    // ============================================================
    // Initialization
    // ============================================================

    init() {
        this.buildPanel();
        this.bindEvents();
        this.loadData();
        this.startUpdateLoop();
    }

    /**
     * Build the character panel DOM structure
     */
    buildPanel() {
        const container = document.getElementById('character-panel');
        if (!container) return;

        this.panelElement = container;

        // Character header with name, level, class
        const header = document.createElement('div');
        header.id = 'character-header';
        header.className = 'character-header';
        header.innerHTML = `
            <div class="char-name" id="char-display-name">Unknown</div>
            <div class="char-info">
                <span class="char-level" id="char-display-level">Level 1</span>
                <span class="char-class" id="char-display-class">No Class</span>
            </div>
        `;
        container.appendChild(header);

        // Tab navigation
        const tabNav = document.createElement('div');
        tabNav.id = 'character-tabs';
        tabNav.className = 'character-tabs';
        const tabs = [
            { key: 'stats', label: 'Stats' },
            { key: 'resistances', label: 'Resistances' },
            { key: 'offense', label: 'Offense' },
            { key: 'defense', label: 'Defense' },
            { key: 'equipment', label: 'Equipment' }
        ];
        tabs.forEach(tab => {
            const btn = document.createElement('button');
            btn.className = `char-tab-btn ${this.activeTab === tab.key ? 'active' : ''}`;
            btn.dataset.tab = tab.key;
            btn.textContent = tab.label;
            tabNav.appendChild(btn);
        });
        container.appendChild(tabNav);

        // Tab content containers
        this.buildStatsTab(container);
        this.buildResistancesTab(container);
        this.buildOffenseTab(container);
        this.buildDefenseTab(container);
        this.buildEquipmentTab(container);
    }

    /**
     * Build the Stats tab content
     */
    buildStatsTab(container) {
        const tab = document.createElement('div');
        tab.id = 'character-tab-stats';
        tab.className = 'character-tab-content';
        tab.innerHTML = `
            <div class="char-section">
                <div class="char-section-title">Core Attributes</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Strength</span>
                    <span class="char-stat-value" id="char-str">10</span>
                    <span class="char-stat-bonus" id="char-str-bonus"></span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Dexterity</span>
                    <span class="char-stat-value" id="char-dex">10</span>
                    <span class="char-stat-bonus" id="char-dex-bonus"></span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Intelligence</span>
                    <span class="char-stat-value" id="char-int">10</span>
                    <span class="char-stat-bonus" id="char-int-bonus"></span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Vitals</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Life</span>
                    <span class="char-stat-value" id="char-life">100 / 100</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Mana</span>
                    <span class="char-stat-value" id="char-mana">50 / 50</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Energy Shield</span>
                    <span class="char-stat-value" id="char-es">0</span>
                    <span class="char-stat-bonus" id="char-es-bonus"></span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Resources</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Life Regen</span>
                    <span class="char-stat-value" id="char-life-regen">0/s</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Mana Regen</span>
                    <span class="char-stat-value" id="char-mana-regen">0/s</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Life Leech</span>
                    <span class="char-stat-value" id="char-life-leech">0%</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Mana Leech</span>
                    <span class="char-stat-value" id="char-mana-leech">0%</span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Movement</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Speed</span>
                    <span class="char-stat-value" id="char-speed">120</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Dodge Chance</span>
                    <span class="char-stat-value" id="char-dodge">0%</span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Points</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Stat Points</span>
                    <span class="char-stat-value highlight" id="char-stat-points">0</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Skill Points</span>
                    <span class="char-stat-value highlight" id="char-skill-points">0</span>
                </div>
            </div>
        `;
        container.appendChild(tab);
    }

    /**
     * Build the Resistances tab content
     */
    buildResistancesTab(container) {
        const tab = document.createElement('div');
        tab.id = 'character-tab-resistances';
        tab.className = 'character-tab-content';
        tab.style.display = 'none';

        const resistanceTypes = [
            { key: 'physical', label: 'Physical', color: '#888' },
            { key: 'fire', label: 'Fire', color: '#e74c3c' },
            { key: 'cold', label: 'Cold', color: '#3498db' },
            { key: 'lightning', label: 'Lightning', color: '#f1c40f' },
            { key: 'chaos', label: 'Chaos', color: '#2ecc71' },
            { key: 'holy', label: 'Holy', color: '#f39c12' },
            { key: 'dark', label: 'Dark', color: '#8e44ad' },
            { key: 'arcane', label: 'Arcane', color: '#1abc9c' },
            { key: 'void', label: 'Void', color: '#95a5a6' }
        ];

        let html = `
            <div class="char-section">
                <div class="char-section-title">Elemental Resistances</div>
                <div class="char-res-note" style="color:#888;font-size:11px;margin-bottom:8px;">
                    Max Resistance: 75% (can be increased by passives)
                </div>
        `;

        resistanceTypes.forEach(res => {
            html += `
                <div class="char-res-row">
                    <span class="char-res-label" style="color:${res.color}">${res.label}</span>
                    <div class="char-res-bar-container">
                        <div class="char-res-bar" id="char-res-bar-${res.key}" style="width:0%;background:${res.color};"></div>
                    </div>
                    <span class="char-res-value" id="char-res-${res.key}">0%</span>
                    <span class="char-res-cap" style="color:#555;font-size:10px;">/ 75%</span>
                </div>
            `;
        });

        html += `</div>`;

        // Resistance summary
        html += `
            <div class="char-section">
                <div class="char-section-title">Resistance Summary</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Lowest Resistance</span>
                    <span class="char-stat-value" id="char-res-lowest" style="color:#e74c3c;">-</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Highest Resistance</span>
                    <span class="char-stat-value" id="char-res-highest" style="color:#2ecc71;">-</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Average Resistance</span>
                    <span class="char-stat-value" id="char-res-average">-</span>
                </div>
            </div>
        `;

        tab.innerHTML = html;
        container.appendChild(tab);
    }

    /**
     * Build the Offense tab content
     */
    buildOffenseTab(container) {
        const tab = document.createElement('div');
        tab.id = 'character-tab-offense';
        tab.className = 'character-tab-content';
        tab.style.display = 'none';
        tab.innerHTML = `
            <div class="char-section">
                <div class="char-section-title">Damage</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Total DPS</span>
                    <span class="char-stat-value highlight" id="char-dps">0</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Physical DPS</span>
                    <span class="char-stat-value" id="char-phys-dps">0</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Elemental DPS</span>
                    <span class="char-stat-value" id="char-elem-dps">0</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Chaos DPS</span>
                    <span class="char-stat-value" id="char-chaos-dps">0</span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Attack Stats</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Attack Speed</span>
                    <span class="char-stat-value" id="char-atk-speed">0.00/s</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Accuracy</span>
                    <span class="char-stat-value" id="char-accuracy">50</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Hit Chance</span>
                    <span class="char-stat-value" id="char-hit-chance">95%</span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Spell Stats</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Cast Speed</span>
                    <span class="char-stat-value" id="char-cast-speed">0.00/s</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Spell Damage</span>
                    <span class="char-stat-value" id="char-spell-dmg">+0%</span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Critical Strikes</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Crit Chance</span>
                    <span class="char-stat-value" id="char-crit-chance">5%</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Crit Multiplier</span>
                    <span class="char-stat-value" id="char-crit-multi">x1.50</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Effective DPS (with Crits)</span>
                    <span class="char-stat-value highlight" id="char-effective-dps">0</span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Penetration</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Armor Penetration</span>
                    <span class="char-stat-value" id="char-armor-pen">0%</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Elemental Penetration</span>
                    <span class="char-stat-value" id="char-elem-pen">0%</span>
                </div>
            </div>
        `;
        container.appendChild(tab);
    }

    /**
     * Build the Defense tab content
     */
    buildDefenseTab(container) {
        const tab = document.createElement('div');
        tab.id = 'character-tab-defense';
        tab.className = 'character-tab-content';
        tab.style.display = 'none';
        tab.innerHTML = `
            <div class="char-section">
                <div class="char-section-title">Mitigation</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Armor</span>
                    <span class="char-stat-value" id="char-armor">10</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Physical Damage Reduction</span>
                    <span class="char-stat-value" id="char-phys-reduction">0%</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Evasion Rating</span>
                    <span class="char-stat-value" id="char-evasion">5</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Evasion Chance</span>
                    <span class="char-stat-value" id="char-evasion-chance">0%</span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Blocking</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Block Chance</span>
                    <span class="char-stat-value" id="char-block-chance">0%</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Block Reduction</span>
                    <span class="char-stat-value" id="char-block-reduction">30%</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Spell Block Chance</span>
                    <span class="char-stat-value" id="char-spell-block">0%</span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Energy Shield</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Max Energy Shield</span>
                    <span class="char-stat-value" id="char-max-es">0</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">ES Regen</span>
                    <span class="char-stat-value" id="char-es-regen">0/s</span>
                </div>
            </div>
            <div class="char-section">
                <div class="char-section-title">Effective HP</div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Effective HP (vs Physical)</span>
                    <span class="char-stat-value highlight" id="char-ehp-phys">100</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Effective HP (vs Elemental)</span>
                    <span class="char-stat-value highlight" id="char-ehp-elem">100</span>
                </div>
                <div class="char-stat-row">
                    <span class="char-stat-label">Effective HP (vs Chaos)</span>
                    <span class="char-stat-value highlight" id="char-ehp-chaos">100</span>
                </div>
            </div>
        `;
        container.appendChild(tab);
    }

    /**
     * Build the Equipment tab with paper doll
     */
    buildEquipmentTab(container) {
        const tab = document.createElement('div');
        tab.id = 'character-tab-equipment';
        tab.className = 'character-tab-content';
        tab.style.display = 'none';

        // Paper doll layout
        const paperDoll = document.createElement('div');
        paperDoll.id = 'character-paper-doll';
        paperDoll.className = 'character-paper-doll';
        paperDoll.style.cssText = `
            display: grid;
            grid-template-columns: 60px 1fr 60px;
            grid-template-rows: repeat(5, 60px);
            gap: 6px;
            justify-items: center;
            align-items: center;
            padding: 10px;
        `;

        // Equipment slot layout:
        // Row 0: [head]  [character silhouette]  [amulet]
        // Row 1: [body]  [character silhouette]  [ring1]
        // Row 2: [gloves] [character silhouette] [ring2]
        // Row 3: [belt]  [character silhouette]  [offHand]
        // Row 4: [boots] [character silhouette]  [mainHand]

        const slotLayout = [
            { row: 0, col: 0, slot: 'head', label: 'Head' },
            { row: 0, col: 2, slot: 'amulet', label: 'Amulet' },
            { row: 1, col: 0, slot: 'body', label: 'Body' },
            { row: 1, col: 2, slot: 'ring1', label: 'Ring 1' },
            { row: 2, col: 0, slot: 'gloves', label: 'Gloves' },
            { row: 2, col: 2, slot: 'ring2', label: 'Ring 2' },
            { row: 3, col: 0, slot: 'belt', label: 'Belt' },
            { row: 3, col: 2, slot: 'offHand', label: 'Off Hand' },
            { row: 4, col: 0, slot: 'boots', label: 'Boots' },
            { row: 4, col: 2, slot: 'mainHand', label: 'Main Hand' }
        ];

        slotLayout.forEach(layout => {
            const slotEl = document.createElement('div');
            slotEl.className = 'equipment-slot';
            slotEl.dataset.equipSlot = layout.slot;
            slotEl.style.cssText = `
                width: 56px;
                height: 56px;
                border: 2px solid #3a3a5e;
                border-radius: 6px;
                background: #1a1a2e;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                position: relative;
                transition: border-color 0.2s;
            `;

            slotEl.innerHTML = `
                <span class="eq-slot-label" style="font-size:8px;color:#666;position:absolute;top:2px;">${layout.label}</span>
                <span class="eq-slot-icon" style="font-size:22px;">${this.getEquipmentIcon(layout.slot)}</span>
                <span class="eq-slot-empty" style="font-size:7px;color:#444;position:absolute;bottom:2px;">Empty</span>
            `;

            // Hover events for tooltip
            slotEl.addEventListener('mouseenter', (e) => {
                this.showEquipmentTooltip(layout.slot, e);
            });
            slotEl.addEventListener('mouseleave', () => {
                this.hideEquipmentTooltip();
            });

            // Click events
            slotEl.addEventListener('click', (e) => {
                this.handleEquipmentClick(layout.slot, e);
            });

            // Right-click to unequip
            slotEl.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                this.handleEquipmentRightClick(layout.slot, e);
            });

            paperDoll.appendChild(slotEl);
            this.paperDollSlots[layout.slot] = slotEl;
        });

        tab.appendChild(paperDoll);

        // Equipment summary
        const summary = document.createElement('div');
        summary.id = 'equipment-summary';
        summary.className = 'char-section';
        summary.innerHTML = `
            <div class="char-section-title">Equipment Summary</div>
            <div class="char-stat-row">
                <span class="char-stat-label">Items Equipped</span>
                <span class="char-stat-value" id="char-equip-count">0 / 10</span>
            </div>
            <div class="char-stat-row">
                <span class="char-stat-label">Average Item Level</span>
                <span class="char-stat-value" id="char-avg-ilvl">0</span>
            </div>
            <div class="char-stat-row">
                <span class="char-stat-label">Total Item Value</span>
                <span class="char-stat-value" id="char-equip-value">0</span>
            </div>
        `;
        tab.appendChild(summary);

        container.appendChild(tab);
    }

    /**
     * Bind all event listeners
     */
    bindEvents() {
        // Tab switching
        document.querySelectorAll('.char-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchTab(btn.dataset.tab);
            });
        });

        // Listen for equipment changes from GameState
        if (window.GameState) {
            window.GameState.on('equipment.changed', (data) => {
                this.updateEquipmentSlot(data.slot, data.item);
                this.updateStats();
            });
            window.GameState.on('player.stats', () => {
                this.updateStats();
            });
            window.GameState.on('player.levelup', () => {
                this.render();
            });
        }
    }

    // ============================================================
    // Data Loading
    // ============================================================

    /**
     * Load character data from GameState and server
     */
    async loadData() {
        // Load from GameState if available
        if (window.GameState && window.GameState.player) {
            this.updateFromGameState();
        }

        // Fetch equipment from server
        try {
            if (window.GameAPI) {
                const equipment = await window.GameAPI.getEquipment();
                if (equipment) {
                    Object.keys(this.equipmentSlots).forEach(slot => {
                        this.equipmentSlots[slot] = equipment[slot] || null;
                    });
                    this.updateAllEquipmentSlots();
                }
            }
        } catch (err) {
            console.error('Failed to load equipment:', err);
        }

        this.updateStats();
        this.render();
    }

    /**
     * Update local state from GameState
     */
    updateFromGameState() {
        const player = window.GameState.player;
        if (!player) return;

        // Update base stats
        this.baseStats = {
            strength: player.strength || 10,
            dexterity: player.dexterity || 10,
            intelligence: player.intelligence || 10
        };

        // Update equipment from GameState
        if (player.equipment) {
            Object.keys(this.equipmentSlots).forEach(slot => {
                this.equipmentSlots[slot] = player.equipment[slot] || null;
            });
        }
    }

    // ============================================================
    // Tab Management
    // ============================================================

    /**
     * Switch the active tab
     */
    switchTab(tabName) {
        this.activeTab = tabName;

        // Update tab buttons
        document.querySelectorAll('.char-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Show/hide tab content
        const tabs = ['stats', 'resistances', 'offense', 'defense', 'equipment'];
        tabs.forEach(t => {
            const el = document.getElementById(`character-tab-${t}`);
            if (el) {
                el.style.display = t === tabName ? 'block' : 'none';
            }
        });

        // Update stats when switching tabs
        this.updateStats();
    }

    // ============================================================
    // Rendering
    // ============================================================

    /**
     * Full render of the character panel
     */
    render() {
        this.updateFromGameState();
        this.renderHeader();
        this.updateStats();
        this.updateAllEquipmentSlots();
    }

    /**
     * Update the character header (name, level, class)
     */
    renderHeader() {
        const player = window.GameState?.player;
        if (!player) return;

        const nameEl = document.getElementById('char-display-name');
        if (nameEl) nameEl.textContent = player.name || 'Unknown';

        const levelEl = document.getElementById('char-display-level');
        if (levelEl) levelEl.textContent = `Level ${player.level || 1}`;

        const classEl = document.getElementById('char-display-class');
        if (classEl) {
            const classText = player.classPrimary || 'No Class';
            classEl.textContent = player.classSecondary
                ? `${classText} / ${player.classSecondary}`
                : classText;
        }
    }

    /**
     * Calculate and display all derived stats
     */
    updateStats() {
        const player = window.GameState?.player;
        if (!player) return;

        // Calculate derived stats from base + equipment
        this.derivedStats = this.calculateDerivedStats(player);

        // Update based on active tab
        switch (this.activeTab) {
            case 'stats':
                this.updateStatsTab();
                break;
            case 'resistances':
                this.updateResistancesTab();
                break;
            case 'offense':
                this.updateOffenseTab();
                break;
            case 'defense':
                this.updateDefenseTab();
                break;
            case 'equipment':
                this.updateEquipmentSummary();
                break;
        }
    }

    /**
     * Calculate derived stats from base stats and equipment bonuses
     */
    calculateDerivedStats(player) {
        const stats = {
            // Core attributes (base + equipment)
            strength: player.strength || 10,
            dexterity: player.dexterity || 10,
            intelligence: player.intelligence || 10,

            // Vitals
            maxLife: player.maxHp || 100,
            maxMana: player.maxMana || 50,
            maxES: 0,

            // Regen
            lifeRegen: 0,
            manaRegen: 0,
            lifeLeech: 0,
            manaLeech: 0,

            // Movement
            speed: player.speed || 120,
            dodge: 0,

            // Offense
            totalDPS: 0,
            physDPS: 0,
            elemDPS: 0,
            chaosDPS: 0,
            attackSpeed: 1.0,
            castSpeed: 1.0,
            accuracy: player.accuracy || 50,
            hitChance: 95,
            spellDamage: 0,
            critChance: player.critChance || 5,
            critMultiplier: player.critMultiplier || 0.5,
            effectiveDPS: 0,
            armorPen: 0,
            elemPen: 0,

            // Defense
            armor: player.armor || 10,
            physReduction: 0,
            evasion: player.evasion || 5,
            evasionChance: 0,
            blockChance: player.blockChance || 0,
            blockReduction: player.blockReduction || 0.3,
            spellBlock: 0,
            esRegen: 0,

            // Resistances
            resistances: { ...player.resistances }
        };

        // Add equipment bonuses
        Object.values(this.equipmentSlots).forEach(item => {
            if (!item) return;

            // Stat bonuses
            if (item.bonuses) {
                if (item.bonuses.strength) stats.strength += item.bonuses.strength;
                if (item.bonuses.dexterity) stats.dexterity += item.bonuses.dexterity;
                if (item.bonuses.intelligence) stats.intelligence += item.bonuses.intelligence;
                if (item.bonuses.maxLife) stats.maxLife += item.bonuses.maxLife;
                if (item.bonuses.maxMana) stats.maxMana += item.bonuses.maxMana;
                if (item.bonuses.maxES) stats.maxES += item.bonuses.maxES;
                if (item.bonuses.lifeRegen) stats.lifeRegen += item.bonuses.lifeRegen;
                if (item.bonuses.manaRegen) stats.manaRegen += item.bonuses.manaRegen;
                if (item.bonuses.lifeLeech) stats.lifeLeech += item.bonuses.lifeLeech;
                if (item.bonuses.manaLeech) stats.manaLeech += item.bonuses.manaLeech;
                if (item.bonuses.speed) stats.speed += item.bonuses.speed;
                if (item.bonuses.dodge) stats.dodge += item.bonuses.dodge;
                if (item.bonuses.attackSpeed) stats.attackSpeed += item.bonuses.attackSpeed;
                if (item.bonuses.castSpeed) stats.castSpeed += item.bonuses.castSpeed;
                if (item.bonuses.accuracy) stats.accuracy += item.bonuses.accuracy;
                if (item.bonuses.spellDamage) stats.spellDamage += item.bonuses.spellDamage;
                if (item.bonuses.critChance) stats.critChance += item.bonuses.critChance;
                if (item.bonuses.critMultiplier) stats.critMultiplier += item.bonuses.critMultiplier;
                if (item.bonuses.armor) stats.armor += item.bonuses.armor;
                if (item.bonuses.evasion) stats.evasion += item.bonuses.evasion;
                if (item.bonuses.blockChance) stats.blockChance += item.bonuses.blockChance;
                if (item.bonuses.spellBlock) stats.spellBlock += item.bonuses.spellBlock;
                if (item.bonuses.armorPen) stats.armorPen += item.bonuses.armorPen;
                if (item.bonuses.elemPen) stats.elemPen += item.bonuses.elemPen;
                if (item.bonuses.esRegen) stats.esRegen += item.bonuses.esRegen;
            }

            // Resistance bonuses
            if (item.resistances) {
                Object.keys(item.resistances).forEach(res => {
                    if (stats.resistances[res] !== undefined) {
                        stats.resistances[res] += item.resistances[res];
                    }
                });
            }

            // DPS from weapon
            if (item.damage) {
                const minDmg = item.damage.min || 0;
                const maxDmg = item.damage.max || 0;
                const avgDmg = (minDmg + maxDmg) / 2;
                const dps = avgDmg * stats.attackSpeed;

                if (item.damage.type === 'physical') {
                    stats.physDPS += dps;
                } else if (item.damage.type === 'chaos') {
                    stats.chaosDPS += dps;
                } else {
                    stats.elemDPS += dps;
                }
            }
        });

        // Calculate totals
        stats.totalDPS = stats.physDPS + stats.elemDPS + stats.chaosDPS;

        // Effective DPS with crits
        const critChanceDecimal = Math.min(stats.critChance / 100, 1);
        const critMultiTotal = 1 + stats.critMultiplier;
        stats.effectiveDPS = stats.totalDPS * (1 + critChanceDecimal * critMultiTotal);

        // Physical damage reduction from armor
        // Formula: reduction = armor / (armor + 10 * attackerLevel)
        const attackerLevel = player.level || 1;
        stats.physReduction = stats.armor / (stats.armor + 10 * attackerLevel) * 100;

        // Evasion chance
        // Formula: chance = evasion / (evasion + 5 * attackerLevel) * 100
        stats.evasionChance = stats.evasion / (stats.evasion + 5 * attackerLevel) * 100;
        stats.evasionChance = Math.min(stats.evasionChance, 95); // Cap at 95%

        // Hit chance
        stats.hitChance = Math.min(stats.accuracy / (stats.accuracy + 50) * 100, 100);

        // Cap resistances at 75% (unless explicitly overridden)
        const maxRes = player.maxResistance || 75;
        Object.keys(stats.resistances).forEach(res => {
            stats.resistances[res] = Math.min(stats.resistances[res], maxRes);
            stats.resistances[res] = Math.max(stats.resistances[res], -75); // Can go negative
        });

        // Effective HP calculations
        const totalEffectiveHP = stats.maxLife + stats.maxES;
        stats.ehpPhys = totalEffectiveHP / (1 - stats.physReduction / 100);
        stats.ehpElem = totalEffectiveHP; // Resistances handled separately
        stats.ehpChaos = totalEffectiveHP; // Chaos bypasses ES typically

        return stats;
    }

    /**
     * Update the Stats tab display
     */
    updateStatsTab() {
        const s = this.derivedStats;
        const player = window.GameState?.player;
        if (!player) return;

        // Core attributes with bonus display
        this.setStat('char-str', s.strength, player.strength);
        this.setStat('char-dex', s.dexterity, player.dexterity);
        this.setStat('char-int', s.intelligence, player.intelligence);

        // Vitals
        const lifeEl = document.getElementById('char-life');
        if (lifeEl) lifeEl.textContent = `${player.hp} / ${s.maxLife}`;

        const manaEl = document.getElementById('char-mana');
        if (manaEl) manaEl.textContent = `${player.mana} / ${s.maxMana}`;

        const esEl = document.getElementById('char-es');
        if (esEl) {
            esEl.textContent = s.maxES > 0 ? s.maxES.toString() : '0';
            if (s.maxES > 0) {
                esEl.style.color = '#a335ee';
            }
        }

        // Resources
        this.setText('char-life-regen', `${s.lifeRegen.toFixed(1)}/s`);
        this.setText('char-mana-regen', `${s.manaRegen.toFixed(1)}/s`);
        this.setText('char-life-leech', `${(s.lifeLeech * 100).toFixed(1)}%`);
        this.setText('char-mana-leech', `${(s.manaLeech * 100).toFixed(1)}%`);

        // Movement
        this.setText('char-speed', s.speed.toString());
        this.setText('char-dodge', `${s.dodge.toFixed(1)}%`);

        // Points
        const spEl = document.getElementById('char-stat-points');
        if (spEl) {
            spEl.textContent = player.statPoints || 0;
            spEl.style.color = (player.statPoints || 0) > 0 ? '#ffd700' : '#888';
        }

        const skpEl = document.getElementById('char-skill-points');
        if (skpEl) {
            skpEl.textContent = player.skillPoints || 0;
            skpEl.style.color = (player.skillPoints || 0) > 0 ? '#ffd700' : '#888';
        }
    }

    /**
     * Update the Resistances tab display
     */
    updateResistancesTab() {
        const s = this.derivedStats;
        const resValues = [];

        Object.keys(s.resistances).forEach(res => {
            const value = s.resistances[res];
            resValues.push(value);

            // Update bar
            const barEl = document.getElementById(`char-res-bar-${res}`);
            if (barEl) {
                const percent = Math.max(0, (value / 75) * 100);
                barEl.style.width = `${percent}%`;
            }

            // Update value text
            const valEl = document.getElementById(`char-res-${res}`);
            if (valEl) {
                valEl.textContent = `${value.toFixed(1)}%`;
                if (value < 0) {
                    valEl.style.color = '#e74c3c';
                } else if (value >= 75) {
                    valEl.style.color = '#ffd700';
                } else {
                    valEl.style.color = '#fff';
                }
            }
        });

        // Summary stats
        if (resValues.length > 0) {
            const lowest = Math.min(...resValues);
            const highest = Math.max(...resValues);
            const average = resValues.reduce((a, b) => a + b, 0) / resValues.length;

            this.setText('char-res-lowest', `${lowest.toFixed(1)}%`);
            this.setText('char-res-highest', `${highest.toFixed(1)}%`);
            this.setText('char-res-average', `${average.toFixed(1)}%`);
        }
    }

    /**
     * Update the Offense tab display
     */
    updateOffenseTab() {
        const s = this.derivedStats;

        this.setText('char-dps', this.formatNumber(s.totalDPS));
        this.setText('char-phys-dps', this.formatNumber(s.physDPS));
        this.setText('char-elem-dps', this.formatNumber(s.elemDPS));
        this.setText('char-chaos-dps', this.formatNumber(s.chaosDPS));

        this.setText('char-atk-speed', `${s.attackSpeed.toFixed(2)}/s`);
        this.setText('char-accuracy', s.accuracy.toString());
        this.setText('char-hit-chance', `${s.hitChance.toFixed(1)}%`);

        this.setText('char-cast-speed', `${s.castSpeed.toFixed(2)}/s`);
        this.setText('char-spell-dmg', `+${s.spellDamage.toFixed(0)}%`);

        this.setText('char-crit-chance', `${s.critChance.toFixed(1)}%`);
        this.setText('char-crit-multi', `x${(1 + s.critMultiplier).toFixed(2)}`);
        this.setText('char-effective-dps', this.formatNumber(s.effectiveDPS));

        this.setText('char-armor-pen', `${s.armorPen.toFixed(1)}%`);
        this.setText('char-elem-pen', `${s.elemPen.toFixed(1)}%`);
    }

    /**
     * Update the Defense tab display
     */
    updateDefenseTab() {
        const s = this.derivedStats;

        this.setText('char-armor', this.formatNumber(s.armor));
        this.setText('char-phys-reduction', `${s.physReduction.toFixed(1)}%`);
        this.setText('char-evasion', this.formatNumber(s.evasion));
        this.setText('char-evasion-chance', `${s.evasionChance.toFixed(1)}%`);

        this.setText('char-block-chance', `${s.blockChance.toFixed(1)}%`);
        this.setText('char-block-reduction', `${(s.blockReduction * 100).toFixed(0)}%`);
        this.setText('char-spell-block', `${s.spellBlock.toFixed(1)}%`);

        this.setText('char-max-es', s.maxES.toString());
        this.setText('char-es-regen', `${s.esRegen.toFixed(1)}/s`);

        this.setText('char-ehp-phys', this.formatNumber(Math.round(s.ehpPhys)));
        this.setText('char-ehp-elem', this.formatNumber(Math.round(s.ehpElem)));
        this.setText('char-ehp-chaos', this.formatNumber(Math.round(s.ehpChaos)));
    }

    // ============================================================
    // Equipment Management
    // ============================================================

    /**
     * Update all equipment slot displays in the paper doll
     */
    updateAllEquipmentSlots() {
        Object.keys(this.equipmentSlots).forEach(slot => {
            this.updateEquipmentSlot(slot, this.equipmentSlots[slot]);
        });
    }

    /**
     * Update a single equipment slot display
     */
    updateEquipmentSlot(slotName, item) {
        this.equipmentSlots[slotName] = item;

        const slotEl = this.paperDollSlots[slotName];
        if (!slotEl) return;

        const iconEl = slotEl.querySelector('.eq-slot-icon');
        const emptyEl = slotEl.querySelector('.eq-slot-empty');

        if (item) {
            // Show equipped item
            slotEl.style.borderColor = window.InventoryUI?.getRarityColor(item.rarity) || '#ffd700';
            slotEl.style.boxShadow = `0 0 8px ${(window.InventoryUI?.getRarityColor(item.rarity) || '#ffd700')}33`;

            if (iconEl) {
                iconEl.textContent = item.icon || window.InventoryUI?.getDefaultIcon(item.type) || '📦';
            }
            if (emptyEl) {
                emptyEl.textContent = item.name || '';
                emptyEl.style.color = window.InventoryUI?.getRarityColor(item.rarity) || '#fff';
                emptyEl.style.fontSize = '7px';
                emptyEl.style.maxWidth = '52px';
                emptyEl.style.overflow = 'hidden';
                emptyEl.style.textOverflow = 'ellipsis';
                emptyEl.style.whiteSpace = 'nowrap';
            }
        } else {
            // Show empty slot
            slotEl.style.borderColor = '#3a3a5e';
            slotEl.style.boxShadow = 'none';

            if (iconEl) {
                iconEl.textContent = this.getEquipmentIcon(slotName);
                iconEl.style.opacity = '0.3';
            }
            if (emptyEl) {
                emptyEl.textContent = 'Empty';
                emptyEl.style.color = '#444';
                emptyEl.style.fontSize = '7px';
            }
        }

        // Update equipment summary
        this.updateEquipmentSummary();
    }

    /**
     * Show tooltip for equipped item
     */
    showEquipmentTooltip(slotName, e) {
        const item = this.equipmentSlots[slotName];
        if (!item) return;

        if (window.TooltipManager) {
            window.TooltipManager.showItem(item, e.clientX, e.clientY);
        }
    }

    /**
     * Hide equipment tooltip
     */
    hideEquipmentTooltip() {
        if (window.TooltipManager) {
            window.TooltipManager.hide();
        }
    }

    /**
     * Handle left-click on equipment slot
     */
    handleEquipmentClick(slotName, e) {
        const item = this.equipmentSlots[slotName];

        if (item) {
            // Show tooltip on click (alternative to hover)
            this.showEquipmentTooltip(slotName, e);
        } else {
            // Open inventory panel to select replacement
            if (window.PanelManager) {
                window.PanelManager.open('inventory');
                if (window.NotificationManager) {
                    window.NotificationManager.show(`Select an item to equip in ${slotName}.`, 'info');
                }
            }
        }
    }

    /**
     * Handle right-click on equipment slot - unequip
     */
    async handleEquipmentRightClick(slotName, e) {
        const item = this.equipmentSlots[slotName];
        if (!item) return;

        // Check if inventory has space
        if (window.InventoryUI && !window.InventoryUI.hasSpace()) {
            if (window.NotificationManager) {
                window.NotificationManager.show('Inventory is full! Cannot unequip.', 'error');
            }
            return;
        }

        try {
            const response = await window.GameAPI.unequipItem({
                slot: slotName,
                itemId: item.id
            });

            if (response.success) {
                this.updateEquipmentSlot(slotName, null);
                this.updateStats();

                if (window.NotificationManager) {
                    window.NotificationManager.show(`Unequipped: ${item.name}`, 'info');
                }

                if (window.GameState) {
                    window.GameState.emit('equipment.changed', { slot: slotName, item: null });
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
     * Update equipment summary stats
     */
    updateEquipmentSummary() {
        const equipped = Object.values(this.equipmentSlots).filter(i => i !== null);
        const count = equipped.length;

        this.setText('char-equip-count', `${count} / 10`);

        if (count > 0) {
            const avgIlvl = equipped.reduce((sum, item) => sum + (item.itemLevel || 0), 0) / count;
            const totalValue = equipped.reduce((sum, item) => sum + (item.value || 0), 0);

            this.setText('char-avg-ilvl', Math.round(avgIlvl).toString());
            this.setText('char-equip-value', this.formatNumber(totalValue));
        } else {
            this.setText('char-avg-ilvl', '0');
            this.setText('char-equip-value', '0');
        }
    }

    // ============================================================
    // Auto Update Loop
    // ============================================================

    /**
     * Start periodic stat update loop
     */
    startUpdateLoop() {
        this._updateInterval = setInterval(() => {
            if (window.GameState?.game?.state === 'playing') {
                this.updateStats();
            }
        }, 1000); // Update every second
    }

    /**
     * Stop the update loop
     */
    stopUpdateLoop() {
        if (this._updateInterval) {
            clearInterval(this._updateInterval);
            this._updateInterval = null;
        }
    }

    // ============================================================
    // Utility Helpers
    // ============================================================

    /**
     * Set stat text with bonus indicator
     */
    setStat(elementId, total, base) {
        const el = document.getElementById(elementId);
        const bonusEl = document.getElementById(`${elementId}-bonus`);

        if (el) {
            el.textContent = total.toString();
            if (total > base) {
                el.style.color = '#00ff88';
            } else {
                el.style.color = '#fff';
            }
        }

        if (bonusEl) {
            const bonus = total - base;
            if (bonus > 0) {
                bonusEl.textContent = `(+${bonus})`;
                bonusEl.style.color = '#00ff88';
                bonusEl.style.fontSize = '10px';
            } else if (bonus < 0) {
                bonusEl.textContent = `(${bonus})`;
                bonusEl.style.color = '#e74c3c';
                bonusEl.style.fontSize = '10px';
            } else {
                bonusEl.textContent = '';
            }
        }
    }

    /**
     * Set text content of an element
     */
    setText(elementId, text) {
        const el = document.getElementById(elementId);
        if (el) el.textContent = text;
    }

    /**
     * Format large numbers with commas
     */
    formatNumber(num) {
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
        if (num >= 10000) return `${(num / 1000).toFixed(1)}K`;
        return Math.round(num).toLocaleString();
    }

    /**
     * Get icon for an equipment slot
     */
    getEquipmentIcon(slotName) {
        const icons = {
            head: '⛑️',
            body: '👕',
            gloves: '🧤',
            boots: '👢',
            amulet: '📿',
            ring1: '💍',
            ring2: '💍',
            belt: '🎗️',
            mainHand: '⚔️',
            offHand: '🛡️'
        };
        return icons[slotName] || '📦';
    }

    /**
     * Clean up resources
     */
    destroy() {
        this.stopUpdateLoop();
        this.hideEquipmentTooltip();
    }
}

// Register globally
window.CharacterUI = new CharacterUI();
