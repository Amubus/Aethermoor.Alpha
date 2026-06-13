/**
 * Aethermoor - HUD Overlay (Phase 3)
 *
 * Persistent heads-up display with HP/Mana/XP bars, skill bar with
 * cooldown overlays, flask charge indicators, buff/debuff icon bars,
 * zone name display, FPS counter, gold display, and level display.
 *
 * Integrates with: GameState, GameAPI, PanelManager, TooltipManager, NotificationManager
 */

class HUDOverlay {
    constructor() {
        // Buff/debuff tracking
        this.buffs = [];
        this.debuffs = [];

        // Skill cooldowns (8 skill slots)
        this.skillCooldowns = [0, 0, 0, 0, 0, 0, 0, 0];
        this.skillMaxCooldowns = [0, 0, 0, 0, 0, 0, 0, 0];
        this.skillBindings = ['', '', '', '', '', '', '', ''];
        this.skillIcons = ['', '', '', '', '', '', '', ''];

        // Flask charges (4 flask slots)
        this.flaskCharges = [3, 3, 3, 3];
        this.flaskMaxCharges = [3, 3, 3, 3];
        this.flaskCooldowns = [0, 0, 0, 0];
        this.flaskMaxCooldowns = [0, 0, 0, 0];
        this.flaskItems = [null, null, null, null];

        // Display settings
        this.showNumbers = true;
        this.showPercentages = false;
        this.showXPNumbers = true;
        this.showXPRate = false;
        this.xpRate = 0; // XP per hour
        this.lastXP = 0;
        this.xpRateTimer = 0;
        this.xpRateSamples = []; // Track XP samples for rate calculation

        // Zone name display
        this.zoneNameDisplayTime = 0;
        this.currentZoneName = '';
        this.zoneNameAlpha = 0;

        // FPS tracking
        this.fps = 0;
        this.frameCount = 0;
        this.lastFpsTime = performance.now();
        this.fpsHistory = [];

        // DOM element references
        this.elements = {};

        // Animation frame ID
        this._animFrameId = null;

        // Update interval
        this._updateInterval = null;

        // Is HUD visible
        this.isVisible = true;

        // Mini-map reference
        this.minimapVisible = true;
    }

    // ============================================================
    // Initialization
    // ============================================================

    init() {
        this.buildHUD();
        this.bindEvents();
        this.startAnimationLoop();
        this.startUpdateLoop();
        this.startXPTracking();
    }

    /**
     * Build all HUD DOM elements
     */
    buildHUD() {
        // Create main HUD container if it doesn't exist
        let hudContainer = document.getElementById('hud-overlay');
        if (!hudContainer) {
            hudContainer = document.createElement('div');
            hudContainer.id = 'hud-overlay';
            hudContainer.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                pointer-events: none;
                z-index: 1000;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            `;
            document.body.appendChild(hudContainer);
        }

        this.elements.container = hudContainer;

        // ============================================================
        // HP Bar (bottom-left)
        // ============================================================
        const hpBarContainer = this.createElement('hud-hp-bar', {
            position: 'absolute',
            bottom: '60px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '320px',
            height: '28px',
            pointerEvents: 'auto'
        });

        hpBarContainer.innerHTML = `
            <div class="hud-bar-bg" style="
                position: absolute;
                top: 0; left: 0; right: 0; bottom: 0;
                background: #1a0a0a;
                border: 2px solid #4a1a1a;
                border-radius: 4px;
                overflow: hidden;
            ">
                <div class="hud-bar-fill" id="hud-hp-fill" style="
                    position: absolute;
                    top: 0; left: 0; bottom: 0;
                    width: 100%;
                    background: linear-gradient(180deg, #4a2, #2a1);
                    transition: width 0.3s ease;
                "></div>
            </div>
            <div class="hud-bar-text" id="hud-hp-text" style="
                position: absolute;
                top: 0; left: 0; right: 0; bottom: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #fff;
                font-size: 12px;
                font-weight: bold;
                text-shadow: 1px 1px 2px #000;
                pointer-events: none;
            ">100 / 100</div>
            <div class="hud-bar-label" style="
                position: absolute;
                top: -16px;
                left: 4px;
                color: #e74c3c;
                font-size: 10px;
                font-weight: bold;
                text-shadow: 1px 1px 1px #000;
            ">HP</div>
        `;
        hudContainer.appendChild(hpBarContainer);
        this.elements.hpFill = document.getElementById('hud-hp-fill');
        this.elements.hpText = document.getElementById('hud-hp-text');

        // ============================================================
        // Mana Bar (bottom-left, below HP)
        // ============================================================
        const manaBarContainer = this.createElement('hud-mana-bar', {
            position: 'absolute',
            bottom: '30px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '320px',
            height: '22px',
            pointerEvents: 'auto'
        });

        manaBarContainer.innerHTML = `
            <div class="hud-bar-bg" style="
                position: absolute;
                top: 0; left: 0; right: 0; bottom: 0;
                background: #0a0a1a;
                border: 2px solid #1a1a4a;
                border-radius: 4px;
                overflow: hidden;
            ">
                <div class="hud-bar-fill" id="hud-mana-fill" style="
                    position: absolute;
                    top: 0; left: 0; bottom: 0;
                    width: 100%;
                    background: linear-gradient(180deg, #48c, #248);
                    transition: width 0.3s ease;
                "></div>
            </div>
            <div class="hud-bar-text" id="hud-mana-text" style="
                position: absolute;
                top: 0; left: 0; right: 0; bottom: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #fff;
                font-size: 11px;
                font-weight: bold;
                text-shadow: 1px 1px 2px #000;
                pointer-events: none;
            ">50 / 50</div>
            <div class="hud-bar-label" style="
                position: absolute;
                top: -14px;
                left: 4px;
                color: #3498db;
                font-size: 10px;
                font-weight: bold;
                text-shadow: 1px 1px 1px #000;
            ">Mana</div>
        `;
        hudContainer.appendChild(manaBarContainer);
        this.elements.manaFill = document.getElementById('hud-mana-fill');
        this.elements.manaText = document.getElementById('hud-mana-text');

        // ============================================================
        // XP Bar (bottom, very bottom)
        // ============================================================
        const xpBarContainer = this.createElement('hud-xp-bar', {
            position: 'absolute',
            bottom: '4px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '320px',
            height: '18px',
            pointerEvents: 'auto'
        });

        xpBarContainer.innerHTML = `
            <div class="hud-bar-bg" style="
                position: absolute;
                top: 0; left: 0; right: 0; bottom: 0;
                background: #1a1a0a;
                border: 1px solid #4a4a1a;
                border-radius: 3px;
                overflow: hidden;
            ">
                <div class="hud-bar-fill" id="hud-xp-fill" style="
                    position: absolute;
                    top: 0; left: 0; bottom: 0;
                    width: 0%;
                    background: linear-gradient(180deg, #a85, #642);
                    transition: width 0.3s ease;
                "></div>
            </div>
            <div class="hud-bar-text" id="hud-xp-text" style="
                position: absolute;
                top: 0; left: 0; right: 0; bottom: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #ffd700;
                font-size: 9px;
                font-weight: bold;
                text-shadow: 1px 1px 1px #000;
                pointer-events: none;
            ">Level 1 - 0%</div>
            <div class="hud-bar-label" style="
                position: absolute;
                top: -12px;
                left: 4px;
                color: #ffd700;
                font-size: 9px;
                font-weight: bold;
                text-shadow: 1px 1px 1px #000;
            ">XP</div>
        `;
        hudContainer.appendChild(xpBarContainer);
        this.elements.xpFill = document.getElementById('hud-xp-fill');
        this.elements.xpText = document.getElementById('hud-xp-text');

        // ============================================================
        // Level Display (above HP bar, centered)
        // ============================================================
        const levelDisplay = this.createElement('hud-level', {
            position: 'absolute',
            bottom: '92px',
            left: '50%',
            transform: 'translateX(-50%)',
            textAlign: 'center'
        });

        levelDisplay.innerHTML = `
            <div id="hud-level-text" style="
                color: #ffd700;
                font-size: 16px;
                font-weight: bold;
                text-shadow: 2px 2px 4px #000;
            ">Level 1</div>
            <div id="hud-class-text" style="
                color: #aaa;
                font-size: 10px;
                text-shadow: 1px 1px 2px #000;
            ">No Class</div>
        `;
        hudContainer.appendChild(levelDisplay);
        this.elements.levelText = document.getElementById('hud-level-text');
        this.elements.classText = document.getElementById('hud-class-text');

        // ============================================================
        // Skill Bar (bottom-center, above XP bar)
        // ============================================================
        const skillBar = this.createElement('hud-skill-bar', {
            position: 'absolute',
            bottom: '88px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: '4px',
            pointerEvents: 'auto'
        });

        for (let i = 0; i < 8; i++) {
            const skillSlot = document.createElement('div');
            skillSlot.id = `hud-skill-${i}`;
            skillSlot.className = 'hud-skill-slot';
            skillSlot.style.cssText = `
                width: 44px;
                height: 44px;
                background: #1a1a2e;
                border: 2px solid #3a3a5e;
                border-radius: 6px;
                position: relative;
                cursor: pointer;
                overflow: hidden;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: border-color 0.1s;
            `;
            skillSlot.innerHTML = `
                <span class="skill-icon" id="hud-skill-icon-${i}" style="font-size:20px;">-</span>
                <span class="skill-key" style="
                    position: absolute;
                    top: 1px;
                    left: 3px;
                    font-size: 9px;
                    color: #888;
                    font-weight: bold;
                ">${i + 1}</span>
                <canvas class="skill-cooldown-overlay" id="hud-skill-cooldown-${i}"
                    width="44" height="44" style="
                        position: absolute;
                        top: 0;
                        left: 0;
                        pointer-events: none;
                    "></canvas>
                <span class="skill-cooldown-text" id="hud-skill-cd-text-${i}" style="
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    font-size: 11px;
                    font-weight: bold;
                    color: #fff;
                    text-shadow: 1px 1px 2px #000;
                    display: none;
                "></span>
            `;

            skillSlot.addEventListener('click', () => this.onSkillClick(i));
            skillSlot.addEventListener('mouseenter', (e) => this.onSkillHover(i, e));
            skillSlot.addEventListener('mouseleave', () => this.onSkillLeave());

            skillBar.appendChild(skillSlot);
        }
        hudContainer.appendChild(skillBar);

        // ============================================================
        // Flask Bar (bottom-right)
        // ============================================================
        const flaskBar = this.createElement('hud-flask-bar', {
            position: 'absolute',
            bottom: '30px',
            right: '16px',
            display: 'flex',
            gap: '4px',
            pointerEvents: 'auto'
        });

        const flaskKeys = ['Q', 'W', 'E', 'R'];
        for (let i = 0; i < 4; i++) {
            const flaskSlot = document.createElement('div');
            flaskSlot.id = `hud-flask-${i}`;
            flaskSlot.className = 'hud-flask-slot';
            flaskSlot.style.cssText = `
                width: 40px;
                height: 56px;
                background: #1a1a2e;
                border: 2px solid #3a3a5e;
                border-radius: 6px;
                position: relative;
                cursor: pointer;
                overflow: hidden;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: flex-end;
                padding-bottom: 2px;
                transition: border-color 0.1s;
            `;
            flaskSlot.innerHTML = `
                <span class="flask-icon" id="hud-flask-icon-${i}" style="font-size:18px;">🧪</span>
                <div class="flask-charges" id="hud-flask-charges-${i}" style="
                    display: flex;
                    gap: 1px;
                    margin-bottom: 2px;
                "></div>
                <span class="flask-key" style="
                    position: absolute;
                    top: 1px;
                    left: 3px;
                    font-size: 8px;
                    color: #888;
                    font-weight: bold;
                ">${flaskKeys[i]}</span>
                <span class="flask-cooldown-text" id="hud-flask-cd-text-${i}" style="
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    font-size: 10px;
                    font-weight: bold;
                    color: #e74c3c;
                    text-shadow: 1px 1px 2px #000;
                    display: none;
                "></span>
            `;

            flaskSlot.addEventListener('click', () => this.onFlaskClick(i));
            flaskSlot.addEventListener('mouseenter', (e) => this.onFlaskHover(i, e));
            flaskSlot.addEventListener('mouseleave', () => this.onFlaskLeave());

            flaskBar.appendChild(flaskSlot);
        }
        hudContainer.appendChild(flaskBar);

        // ============================================================
        // Buff Bar (top-left, below zone name)
        // ============================================================
        const buffBar = this.createElement('hud-buff-bar', {
            position: 'absolute',
            top: '40px',
            left: '16px',
            display: 'flex',
            gap: '2px',
            flexWrap: 'wrap',
            maxWidth: '200px',
            pointerEvents: 'auto'
        });
        hudContainer.appendChild(buffBar);
        this.elements.buffBar = buffBar;

        // ============================================================
        // Debuff Bar (top-right, below zone name)
        // ============================================================
        const debuffBar = this.createElement('hud-debuff-bar', {
            position: 'absolute',
            top: '40px',
            right: '16px',
            display: 'flex',
            gap: '2px',
            flexWrap: 'wrap',
            maxWidth: '200px',
            justifyContent: 'flex-end',
            pointerEvents: 'auto'
        });
        hudContainer.appendChild(debuffBar);
        this.elements.debuffBar = debuffBar;

        // ============================================================
        // Zone Name Display (top-center)
        // ============================================================
        const zoneDisplay = this.createElement('hud-zone', {
            position: 'absolute',
            top: '8px',
            left: '50%',
            transform: 'translateX(-50%)',
            textAlign: 'center',
            opacity: '0',
            transition: 'opacity 0.5s'
        });

        zoneDisplay.innerHTML = `
            <div id="hud-zone-name" style="
                color: #ffd700;
                font-size: 18px;
                font-weight: bold;
                text-shadow: 2px 2px 4px #000;
            "></div>
            <div id="hud-zone-subtitle" style="
                color: #aaa;
                font-size: 11px;
                text-shadow: 1px 1px 2px #000;
            "></div>
        `;
        hudContainer.appendChild(zoneDisplay);
        this.elements.zoneDisplay = zoneDisplay;
        this.elements.zoneName = document.getElementById('hud-zone-name');
        this.elements.zoneSubtitle = document.getElementById('hud-zone-subtitle');

        // ============================================================
        // FPS Counter (top-right corner)
        // ============================================================
        const fpsDisplay = this.createElement('hud-fps', {
            position: 'absolute',
            top: '4px',
            right: '8px',
            color: '#0f0',
            fontSize: '10px',
            fontFamily: 'monospace',
            textShadow: '1px 1px 1px #000'
        });
        fpsDisplay.textContent = '60 FPS';
        hudContainer.appendChild(fpsDisplay);
        this.elements.fpsDisplay = fpsDisplay;

        // ============================================================
        // Gold Display (top-left corner)
        // ============================================================
        const goldDisplay = this.createElement('hud-gold', {
            position: 'absolute',
            top: '4px',
            left: '8px',
            color: '#ffd700',
            fontSize: '12px',
            fontWeight: 'bold',
            textShadow: '1px 1px 2px #000'
        });
        goldDisplay.innerHTML = '💰 <span id="hud-gold-amount">0</span>';
        hudContainer.appendChild(goldDisplay);
        this.elements.goldDisplay = goldDisplay;
        this.elements.goldAmount = document.getElementById('hud-gold-amount');

        // ============================================================
        // XP Rate Display (below XP bar, right side)
        // ============================================================
        const xpRateDisplay = this.createElement('hud-xp-rate', {
            position: 'absolute',
            bottom: '24px',
            left: '50%',
            transform: 'translateX(170px)',
            color: '#ffd700',
            fontSize: '9px',
            textShadow: '1px 1px 1px #000',
            display: 'none'
        });
        hudContainer.appendChild(xpRateDisplay);
        this.elements.xpRateDisplay = xpRateDisplay;

        // ============================================================
        // Energy Shield Bar (above HP bar, if player has ES)
        // ============================================================
        const esBarContainer = this.createElement('hud-es-bar', {
            position: 'absolute',
            bottom: '92px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '320px',
            height: '12px',
            pointerEvents: 'auto',
            display: 'none'
        });

        esBarContainer.innerHTML = `
            <div class="hud-bar-bg" style="
                position: absolute;
                top: 0; left: 0; right: 0; bottom: 0;
                background: #1a0a2e;
                border: 1px solid #4a1a6e;
                border-radius: 3px;
                overflow: hidden;
            ">
                <div class="hud-bar-fill" id="hud-es-fill" style="
                    position: absolute;
                    top: 0; left: 0; bottom: 0;
                    width: 100%;
                    background: linear-gradient(180deg, #a335ee, #6a1a9e);
                    transition: width 0.3s ease;
                "></div>
            </div>
            <div class="hud-bar-text" id="hud-es-text" style="
                position: absolute;
                top: 0; left: 0; right: 0; bottom: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #d8b4fe;
                font-size: 8px;
                font-weight: bold;
                text-shadow: 1px 1px 1px #000;
                pointer-events: none;
            ">0</div>
        `;
        hudContainer.appendChild(esBarContainer);
        this.elements.esFill = document.getElementById('hud-es-fill');
        this.elements.esText = document.getElementById('hud-es-text');
        this.elements.esBar = esBarContainer;
    }

    /**
     * Helper to create a styled element and add to HUD container
     */
    createElement(id, styles) {
        let el = document.getElementById(id);
        if (!el) {
            el = document.createElement('div');
            el.id = id;
        }
        Object.assign(el.style, styles);
        return el;
    }

    /**
     * Bind all HUD event listeners
     */
    bindEvents() {
        // Flask hotkeys
        document.addEventListener('keydown', (e) => {
            if (!window.GameState || window.GameState.game.state !== 'playing') return;

            const key = e.key.toLowerCase();
            const flaskKeys = { q: 0, w: 1, e: 2, r: 3 };

            if (flaskKeys[key] !== undefined) {
                e.preventDefault();
                this.onFlaskClick(flaskKeys[key]);
            }

            // Skill hotkeys 1-8
            const skillIndex = parseInt(key) - 1;
            if (skillIndex >= 0 && skillIndex < 8) {
                e.preventDefault();
                this.onSkillClick(skillIndex);
            }

            // Toggle HUD visibility with F4
            if (key === 'f4') {
                e.preventDefault();
                this.toggleVisibility();
            }

            // Toggle XP rate display with F5
            if (key === 'f5') {
                e.preventDefault();
                this.showXPRate = !this.showXPRate;
                this.elements.xpRateDisplay.style.display = this.showXPRate ? 'block' : 'none';
                if (window.NotificationManager) {
                    window.NotificationManager.show(
                        `XP rate display ${this.showXPRate ? 'enabled' : 'disabled'}`,
                        'info'
                    );
                }
            }
        });

        // Listen for game state events
        if (window.GameState) {
            window.GameState.on('player.damage', () => this.render());
            window.GameState.on('player.heal', () => this.render());
            window.GameState.on('player.mana.restore', () => this.render());
            window.GameState.on('player.xp', () => this.render());
            window.GameState.on('player.levelup', () => this.onLevelUp());
            window.GameState.on('player.buff.add', (data) => this.addBuff(data));
            window.GameState.on('player.buff.remove', (data) => this.removeBuff(data.id));
            window.GameState.on('player.debuff.add', (data) => this.addDebuff(data));
            window.GameState.on('player.debuff.remove', (data) => this.removeDebuff(data.id));
            window.GameState.on('world.zoneChange', (data) => this.showZoneName(data.zone));
        }
    }

    // ============================================================
    // Animation Loop
    // ============================================================

    /**
     * Start the HUD animation loop (runs every frame)
     */
    startAnimationLoop() {
        const animate = () => {
            this.updateFPS();
            this.updateSkillCooldowns();
            this.updateFlaskCooldowns();
            this.updateBuffTimers();
            this.updateDebuffTimers();
            this._animFrameId = requestAnimationFrame(animate);
        };
        this._animFrameId = requestAnimationFrame(animate);
    }

    /**
     * Start periodic HUD update loop (runs every 500ms)
     */
    startUpdateLoop() {
        this._updateInterval = setInterval(() => {
            if (window.GameState?.game?.state === 'playing') {
                this.render();
            }
        }, 500);
    }

    /**
     * Start XP rate tracking
     */
    startXPTracking() {
        this.lastXP = window.GameState?.player?.xp || 0;
        this.xpRateTimer = Date.now();

        setInterval(() => {
            const player = window.GameState?.player;
            if (!player) return;

            const currentXP = player.xp + (player.level - 1) * 1000000; // Approximate total XP
            const now = Date.now();
            const elapsed = (now - this.xpRateTimer) / 3600000; // Hours

            if (elapsed > 0.01) { // At least ~36 seconds
                const xpGained = currentXP - this.lastXP;
                if (xpGained > 0) {
                    this.xpRateSamples.push({ xp: xpGained, time: elapsed });

                    // Keep last 10 samples
                    if (this.xpRateSamples.length > 10) {
                        this.xpRateSamples.shift();
                    }

                    // Calculate average rate
                    const totalXP = this.xpRateSamples.reduce((sum, s) => sum + s.xp, 0);
                    const totalTime = this.xpRateSamples.reduce((sum, s) => sum + s.time, 0);
                    this.xpRate = totalTime > 0 ? Math.round(totalXP / totalTime) : 0;
                }

                this.lastXP = currentXP;
                this.xpRateTimer = now;
            }
        }, 10000); // Update every 10 seconds
    }

    // ============================================================
    // Main Render
    // ============================================================

    /**
     * Full HUD render - update all displays from GameState
     */
    render() {
        const player = window.GameState?.player;
        if (!player) return;

        // Update HP bar
        this.updateHPBar(player.hp, player.maxHp);

        // Update Mana bar
        this.updateManaBar(player.mana, player.maxMana);

        // Update XP bar
        this.updateXPBar(player.xp, player.xpToNext, player.level);

        // Update Energy Shield bar
        this.updateESBar();

        // Update level display
        this.elements.levelText.textContent = `Level ${player.level}`;
        const classText = player.classSecondary
            ? `${player.classPrimary} / ${player.classSecondary}`
            : player.classPrimary || 'No Class';
        this.elements.classText.textContent = classText;

        // Update gold display
        const gold = player.gold || 0;
        this.elements.goldAmount.textContent = this.formatNumber(gold);

        // Update XP rate display
        if (this.showXPRate) {
            this.elements.xpRateDisplay.textContent = `${this.formatNumber(this.xpRate)} XP/hr`;
        }

        // Update zone name display timer
        this.updateZoneNameFade();
    }

    // ============================================================
    // HP Bar
    // ============================================================

    /**
     * Update HP bar width, color, and text
     * Color: green > 50%, yellow 25-50%, red < 25%
     */
    updateHPBar(hp, maxHp) {
        if (!this.elements.hpFill || !this.elements.hpText) return;

        const percent = maxHp > 0 ? (hp / maxHp) * 100 : 0;
        this.elements.hpFill.style.width = `${percent}%`;

        // Color based on HP percentage
        if (percent > 50) {
            this.elements.hpFill.style.background = 'linear-gradient(180deg, #4a2, #2a1)';
        } else if (percent > 25) {
            this.elements.hpFill.style.background = 'linear-gradient(180deg, #a82, #641)';
        } else {
            this.elements.hpFill.style.background = 'linear-gradient(180deg, #a22, #611)';
            // Pulse effect when critically low
            if (percent < 10) {
                const pulse = Math.sin(Date.now() / 200) * 0.3 + 0.7;
                this.elements.hpFill.style.opacity = pulse;
            } else {
                this.elements.hpFill.style.opacity = '1';
            }
        }

        // Text display
        if (this.showPercentages) {
            this.elements.hpText.textContent = `${Math.round(percent)}%`;
        } else if (this.showNumbers) {
            this.elements.hpText.textContent = `${Math.round(hp)} / ${maxHp}`;
        } else {
            this.elements.hpText.textContent = '';
        }
    }

    // ============================================================
    // Mana Bar
    // ============================================================

    /**
     * Update mana bar (blue gradient)
     */
    updateManaBar(mana, maxMana) {
        if (!this.elements.manaFill || !this.elements.manaText) return;

        const percent = maxMana > 0 ? (mana / maxMana) * 100 : 0;
        this.elements.manaFill.style.width = `${percent}%`;

        // Color shifts when low
        if (percent < 15) {
            this.elements.manaFill.style.background = 'linear-gradient(180deg, #448, #224)';
        } else {
            this.elements.manaFill.style.background = 'linear-gradient(180deg, #48c, #248)';
        }

        if (this.showPercentages) {
            this.elements.manaText.textContent = `${Math.round(percent)}%`;
        } else if (this.showNumbers) {
            this.elements.manaText.textContent = `${Math.round(mana)} / ${maxMana}`;
        } else {
            this.elements.manaText.textContent = '';
        }
    }

    // ============================================================
    // Energy Shield Bar
    // ============================================================

    /**
     * Update ES bar (purple, only shown if player has ES)
     */
    updateESBar() {
        if (!this.elements.esBar) return;

        const player = window.GameState?.player;
        if (!player) return;

        // Calculate max ES from character stats
        const maxES = window.CharacterUI?.derivedStats?.maxES || 0;

        if (maxES <= 0) {
            this.elements.esBar.style.display = 'none';
            return;
        }

        this.elements.esBar.style.display = 'block';

        const currentES = player.energyShield || maxES; // Simplified
        const percent = maxES > 0 ? (currentES / maxES) * 100 : 0;
        this.elements.esFill.style.width = `${percent}%`;

        if (this.showNumbers) {
            this.elements.esText.textContent = `${Math.round(currentES)} / ${maxES}`;
        }
    }

    // ============================================================
    // XP Bar
    // ============================================================

    /**
     * Update XP bar with level, percentage, and XP rate
     */
    updateXPBar(xp, xpToNext, level) {
        if (!this.elements.xpFill || !this.elements.xpText) return;

        const percent = xpToNext > 0 ? (xp / xpToNext) * 100 : 0;
        this.elements.xpFill.style.width = `${percent}%`;

        // Color based on level milestones
        if (level >= 90) {
            this.elements.xpFill.style.background = 'linear-gradient(180deg, #da4, #a62)';
        } else if (level >= 50) {
            this.elements.xpFill.style.background = 'linear-gradient(180deg, #a85, #642)';
        } else {
            this.elements.xpFill.style.background = 'linear-gradient(180deg, #875, #531)';
        }

        if (this.showXPNumbers) {
            this.elements.xpText.textContent = `Level ${level} - ${Math.round(percent)}% (${this.formatNumber(xp)} / ${this.formatNumber(xpToNext)})`;
        } else {
            this.elements.xpText.textContent = `Level ${level} - ${Math.round(percent)}%`;
        }
    }

    // ============================================================
    // Skill Cooldowns
    // ============================================================

    /**
     * Update all skill cooldown overlays
     */
    updateSkillCooldowns() {
        for (let i = 0; i < 8; i++) {
            const remaining = this.skillCooldowns[i];
            const maxDuration = this.skillMaxCooldowns[i];
            const canvas = document.getElementById(`hud-skill-cooldown-${i}`);
            const textEl = document.getElementById(`hud-skill-cd-text-${i}`);
            const slotEl = document.getElementById(`hud-skill-${i}`);

            if (!canvas || !textEl || !slotEl) continue;

            if (remaining > 0 && maxDuration > 0) {
                // Draw cooldown sweep
                this.drawCooldownSweep(canvas, remaining, maxDuration);

                // Show remaining time
                textEl.style.display = 'block';
                textEl.textContent = remaining > 10
                    ? `${Math.ceil(remaining)}s`
                    : remaining.toFixed(1);

                // Dim the slot
                slotEl.style.opacity = '0.6';
                slotEl.style.borderColor = '#555';
            } else {
                // Clear cooldown
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                textEl.style.display = 'none';
                slotEl.style.opacity = '1';
                slotEl.style.borderColor = '#3a3a5e';
            }
        }
    }

    /**
     * Set cooldown for a skill slot
     */
    updateSkillCooldown(slotIndex, remaining, maxDuration) {
        if (slotIndex < 0 || slotIndex >= 8) return;
        this.skillCooldowns[slotIndex] = remaining;
        this.skillMaxCooldowns[slotIndex] = maxDuration;
    }

    /**
     * Draw a radial cooldown sweep on a canvas
     */
    drawCooldownSweep(canvas, remaining, maxDuration) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const radius = w / 2;

        ctx.clearRect(0, 0, w, h);

        const progress = remaining / maxDuration;
        const startAngle = -Math.PI / 2; // Start from top
        const endAngle = startAngle + (progress * Math.PI * 2);

        // Draw cooldown overlay
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle, false);
        ctx.closePath();
        ctx.fill();
    }

    /**
     * Handle skill slot click
     */
    onSkillClick(slotIndex) {
        if (this.skillCooldowns[slotIndex] > 0) {
            if (window.NotificationManager) {
                window.NotificationManager.show('Skill is on cooldown.', 'warning');
            }
            return;
        }

        // Send skill use request to server
        if (window.GameAPI) {
            window.GameAPI.useSkill({ slot: slotIndex });
        }
    }

    /**
     * Handle skill slot hover - show tooltip
     */
    onSkillHover(slotIndex, e) {
        const slotEl = document.getElementById(`hud-skill-${slotIndex}`);
        if (slotEl) {
            slotEl.style.borderColor = '#ffd700';
        }

        // Show skill tooltip
        if (window.TooltipManager && this.skillIcons[slotIndex]) {
            window.TooltipManager.showSkill(this.skillIcons[slotIndex], e.clientX, e.clientY);
        }
    }

    onSkillLeave() {
        if (window.TooltipManager) {
            window.TooltipManager.hide();
        }
    }

    // ============================================================
    // Flask Charges
    // ============================================================

    /**
     * Update flask charge indicators
     */
    updateFlaskCharges(slotIndex, charges, maxCharges) {
        if (slotIndex < 0 || slotIndex >= 4) return;

        this.flaskCharges[slotIndex] = charges;
        this.flaskMaxCharges[slotIndex] = maxCharges;

        const chargesContainer = document.getElementById(`hud-flask-charges-${slotIndex}`);
        if (!chargesContainer) return;

        chargesContainer.innerHTML = '';

        for (let i = 0; i < maxCharges; i++) {
            const pip = document.createElement('div');
            pip.style.cssText = `
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: ${i < charges ? '#ffd700' : '#333'};
                border: 1px solid ${i < charges ? '#b8960f' : '#444'};
            `;
            chargesContainer.appendChild(pip);
        }

        // Grey out if on cooldown
        const slotEl = document.getElementById(`hud-flask-${slotIndex}`);
        if (slotEl) {
            if (this.flaskCooldowns[slotIndex] > 0) {
                slotEl.style.opacity = '0.5';
                slotEl.style.borderColor = '#555';
            } else {
                slotEl.style.opacity = '1';
                slotEl.style.borderColor = '#3a3a5e';
            }
        }
    }

    /**
     * Update flask cooldowns
     */
    updateFlaskCooldowns() {
        for (let i = 0; i < 4; i++) {
            if (this.flaskCooldowns[i] > 0) {
                this.flaskCooldowns[i] = Math.max(0, this.flaskCooldowns[i] - 0.016); // ~60fps delta

                const textEl = document.getElementById(`hud-flask-cd-text-${i}`);
                if (textEl) {
                    textEl.style.display = 'block';
                    textEl.textContent = this.flaskCooldowns[i] > 10
                        ? `${Math.ceil(this.flaskCooldowns[i])}s`
                        : this.flaskCooldowns[i].toFixed(1);
                }
            } else {
                const textEl = document.getElementById(`hud-flask-cd-text-${i}`);
                if (textEl) {
                    textEl.style.display = 'none';
                }
            }
        }
    }

    /**
     * Handle flask click - use flask
     */
    async onFlaskClick(slotIndex) {
        if (this.flaskCharges[slotIndex] <= 0) {
            if (window.NotificationManager) {
                window.NotificationManager.show('No charges remaining.', 'warning');
            }
            return;
        }

        if (this.flaskCooldowns[slotIndex] > 0) {
            if (window.NotificationManager) {
                window.NotificationManager.show('Flask is on cooldown.', 'warning');
            }
            return;
        }

        try {
            const response = await window.GameAPI.useFlask({ slot: slotIndex });

            if (response.success) {
                // Decrement charges
                this.flaskCharges[slotIndex]--;
                this.updateFlaskCharges(slotIndex, this.flaskCharges[slotIndex], this.flaskMaxCharges[slotIndex]);

                // Set cooldown
                if (response.cooldown) {
                    this.flaskCooldowns[slotIndex] = response.cooldown;
                }

                this.render();
            } else {
                throw new Error(response.error || 'Flask use failed');
            }
        } catch (err) {
            console.error('Flask use error:', err);
            if (window.NotificationManager) {
                window.NotificationManager.show(`Cannot use flask: ${err.message}`, 'error');
            }
        }
    }

    onFlaskHover(slotIndex, e) {
        const slotEl = document.getElementById(`hud-flask-${slotIndex}`);
        if (slotEl) {
            slotEl.style.borderColor = '#ffd700';
        }

        // Show flask tooltip
        const flask = this.flaskItems[slotIndex];
        if (flask && window.TooltipManager) {
            window.TooltipManager.showItem(flask, e.clientX, e.clientY);
        }
    }

    onFlaskLeave() {
        if (window.TooltipManager) {
            window.TooltipManager.hide();
        }
    }

    // ============================================================
    // Buffs
    // ============================================================

    /**
     * Add a buff icon to the buff bar
     */
    addBuff(buff) {
        // Check if buff already exists
        const existingIndex = this.buffs.findIndex(b => b.id === buff.id);
        if (existingIndex !== -1) {
            // Update existing buff
            this.buffs[existingIndex] = { ...buff, addedAt: Date.now() };
            this.renderBuffs();
            return;
        }

        this.buffs.push({ ...buff, addedAt: Date.now() });
        this.renderBuffs();
    }

    /**
     * Remove a buff by ID
     */
    removeBuff(buffId) {
        this.buffs = this.buffs.filter(b => b.id !== buffId);
        this.renderBuffs();
    }

    /**
     * Update buff timers and remove expired buffs
     */
    updateBuffTimers() {
        const now = Date.now();
        let changed = false;

        this.buffs = this.buffs.filter(buff => {
            if (buff.duration && buff.duration > 0) {
                const elapsed = (now - buff.addedAt) / 1000;
                if (elapsed >= buff.duration) {
                    changed = true;
                    return false; // Remove expired buff
                }
            }
            return true;
        });

        if (changed) {
            this.renderBuffs();
        }
    }

    /**
     * Render buff icons
     */
    renderBuffs() {
        if (!this.elements.buffBar) return;

        this.elements.buffBar.innerHTML = '';

        this.buffs.forEach(buff => {
            const iconEl = document.createElement('div');
            iconEl.style.cssText = `
                width: 28px;
                height: 28px;
                border: 1px solid #00ff88;
                border-radius: 4px;
                background: #1a2e1a;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 14px;
                position: relative;
                cursor: pointer;
            `;
            iconEl.textContent = buff.icon || '✨';

            // Duration text
            if (buff.duration && buff.duration > 0) {
                const elapsed = (Date.now() - buff.addedAt) / 1000;
                const remaining = buff.duration - elapsed;
                if (remaining > 0) {
                    const durText = document.createElement('span');
                    durText.style.cssText = `
                        position: absolute;
                        bottom: 0;
                        right: 1px;
                        font-size: 7px;
                        color: #fff;
                        text-shadow: 1px 1px 1px #000;
                        font-weight: bold;
                    `;
                    durText.textContent = remaining > 60
                        ? `${Math.ceil(remaining / 60)}m`
                        : `${Math.ceil(remaining)}s`;
                    iconEl.appendChild(durText);
                }
            }

            // Stack count
            if (buff.stacks > 1) {
                const stackText = document.createElement('span');
                stackText.style.cssText = `
                    position: absolute;
                    top: 0;
                    right: 1px;
                    font-size: 8px;
                    color: #ffd700;
                    text-shadow: 1px 1px 1px #000;
                    font-weight: bold;
                `;
                stackText.textContent = buff.stacks;
                iconEl.appendChild(stackText);
            }

            // Tooltip on hover
            iconEl.addEventListener('mouseenter', (e) => {
                if (window.TooltipManager) {
                    window.TooltipManager.showBuff(buff, e.clientX, e.clientY);
                }
            });
            iconEl.addEventListener('mouseleave', () => {
                if (window.TooltipManager) {
                    window.TooltipManager.hide();
                }
            });

            this.elements.buffBar.appendChild(iconEl);
        });
    }

    // ============================================================
    // Debuffs
    // ============================================================

    /**
     * Add a debuff icon with red border
     */
    addDebuff(debuff) {
        const existingIndex = this.debuffs.findIndex(d => d.id === debuff.id);
        if (existingIndex !== -1) {
            this.debuffs[existingIndex] = { ...debuff, addedAt: Date.now() };
            this.renderDebuffs();
            return;
        }

        this.debuffs.push({ ...debuff, addedAt: Date.now() });
        this.renderDebuffs();

        // Show notification for dangerous debuffs
        if (debuff.dangerous && window.NotificationManager) {
            window.NotificationManager.show(`Debuff applied: ${debuff.name}`, 'warning');
        }
    }

    /**
     * Remove a debuff by ID
     */
    removeDebuff(debuffId) {
        this.debuffs = this.debuffs.filter(d => d.id !== debuffId);
        this.renderDebuffs();
    }

    /**
     * Update debuff timers and remove expired debuffs
     */
    updateDebuffTimers() {
        const now = Date.now();
        let changed = false;

        this.debuffs = this.debuffs.filter(debuff => {
            if (debuff.duration && debuff.duration > 0) {
                const elapsed = (now - debuff.addedAt) / 1000;
                if (elapsed >= debuff.duration) {
                    changed = true;
                    return false;
                }
            }
            return true;
        });

        if (changed) {
            this.renderDebuffs();
        }
    }

    /**
     * Render debuff icons with red borders
     */
    renderDebuffs() {
        if (!this.elements.debuffBar) return;

        this.elements.debuffBar.innerHTML = '';

        this.debuffs.forEach(debuff => {
            const iconEl = document.createElement('div');
            iconEl.style.cssText = `
                width: 28px;
                height: 28px;
                border: 1px solid #e74c3c;
                border-radius: 4px;
                background: #2e1a1a;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 14px;
                position: relative;
                cursor: pointer;
            `;
            iconEl.textContent = debuff.icon || '💀';

            // Duration text
            if (debuff.duration && debuff.duration > 0) {
                const elapsed = (Date.now() - debuff.addedAt) / 1000;
                const remaining = debuff.duration - elapsed;
                if (remaining > 0) {
                    const durText = document.createElement('span');
                    durText.style.cssText = `
                        position: absolute;
                        bottom: 0;
                        right: 1px;
                        font-size: 7px;
                        color: #e74c3c;
                        text-shadow: 1px 1px 1px #000;
                        font-weight: bold;
                    `;
                    durText.textContent = remaining > 60
                        ? `${Math.ceil(remaining / 60)}m`
                        : `${Math.ceil(remaining)}s`;
                    iconEl.appendChild(durText);

                    // Flash when about to expire
                    if (remaining < 3) {
                        const pulse = Math.sin(Date.now() / 100) * 0.3 + 0.7;
                        iconEl.style.opacity = pulse;
                    }
                }
            }

            // Stack count
            if (debuff.stacks > 1) {
                const stackText = document.createElement('span');
                stackText.style.cssText = `
                    position: absolute;
                    top: 0;
                    right: 1px;
                    font-size: 8px;
                    color: #e74c3c;
                    text-shadow: 1px 1px 1px #000;
                    font-weight: bold;
                `;
                stackText.textContent = debuff.stacks;
                iconEl.appendChild(stackText);
            }

            // Tooltip on hover
            iconEl.addEventListener('mouseenter', (e) => {
                if (window.TooltipManager) {
                    window.TooltipManager.showDebuff(debuff, e.clientX, e.clientY);
                }
            });
            iconEl.addEventListener('mouseleave', () => {
                if (window.TooltipManager) {
                    window.TooltipManager.hide();
                }
            });

            this.elements.debuffBar.appendChild(iconEl);
        });
    }

    // ============================================================
    // Zone Name Display
    // ============================================================

    /**
     * Show zone name briefly on zone change
     */
    showZoneName(name, subtitle = '') {
        this.currentZoneName = name;
        this.zoneNameDisplayTime = Date.now();
        this.zoneNameAlpha = 1;

        if (this.elements.zoneName) {
            this.elements.zoneName.textContent = this.formatZoneName(name);
        }
        if (this.elements.zoneSubtitle) {
            this.elements.zoneSubtitle.textContent = subtitle;
        }
        if (this.elements.zoneDisplay) {
            this.elements.zoneDisplay.style.opacity = '1';
        }
    }

    /**
     * Update zone name fade-in/out
     */
    updateZoneNameFade() {
        if (!this.zoneNameDisplayTime) return;

        const elapsed = Date.now() - this.zoneNameDisplayTime;

        if (elapsed < 500) {
            // Fade in
            this.zoneNameAlpha = elapsed / 500;
        } else if (elapsed > 4000) {
            // Fade out
            this.zoneNameAlpha = 1 - (elapsed - 4000) / 1000;
        } else {
            this.zoneNameAlpha = 1;
        }

        if (this.zoneNameAlpha <= 0 && this.elements.zoneDisplay) {
            this.elements.zoneDisplay.style.opacity = '0';
            this.zoneNameDisplayTime = 0;
        } else if (this.elements.zoneDisplay) {
            this.elements.zoneDisplay.style.opacity = Math.max(0, this.zoneNameAlpha);
        }
    }

    /**
     * Format zone name for display (snake_case to Title Case)
     */
    formatZoneName(name) {
        if (!name) return '';
        return name
            .split('_')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }

    // ============================================================
    // Level Up Effect
    // ============================================================

    /**
     * Handle level up - show notification and visual effect
     */
    onLevelUp() {
        const player = window.GameState?.player;
        if (!player) return;

        if (window.NotificationManager) {
            window.NotificationManager.show(
                `Level Up! You are now level ${player.level}!`,
                'success'
            );
        }

        // Flash the level display
        if (this.elements.levelText) {
            this.elements.levelText.style.color = '#00ff88';
            this.elements.levelText.style.fontSize = '24px';
            setTimeout(() => {
                this.elements.levelText.style.color = '#ffd700';
                this.elements.levelText.style.fontSize = '16px';
            }, 2000);
        }
    }

    // ============================================================
    // FPS Counter
    // ============================================================

    /**
     * Update FPS counter
     */
    updateFPS() {
        this.frameCount++;
        const now = performance.now();

        if (now - this.lastFpsTime >= 1000) {
            this.fps = Math.round(this.frameCount * 1000 / (now - this.lastFpsTime));
            this.frameCount = 0;
            this.lastFpsTime = now;

            // Update FPS display
            if (this.elements.fpsDisplay) {
                this.elements.fpsDisplay.textContent = `${this.fps} FPS`;

                // Color based on FPS
                if (this.fps >= 55) {
                    this.elements.fpsDisplay.style.color = '#0f0';
                } else if (this.fps >= 30) {
                    this.elements.fpsDisplay.style.color = '#ff0';
                } else {
                    this.elements.fpsDisplay.style.color = '#f00';
                }
            }

            // Track FPS history
            this.fpsHistory.push(this.fps);
            if (this.fpsHistory.length > 60) {
                this.fpsHistory.shift();
            }
        }
    }

    // ============================================================
    // Visibility
    // ============================================================

    /**
     * Toggle HUD visibility
     */
    toggleVisibility() {
        this.isVisible = !this.isVisible;
        this.elements.container.style.display = this.isVisible ? 'block' : 'none';

        if (window.NotificationManager) {
            window.NotificationManager.show(
                `HUD ${this.isVisible ? 'shown' : 'hidden'} (F4 to toggle)`,
                'info'
            );
        }
    }

    // ============================================================
    // Utility Helpers
    // ============================================================

    /**
     * Format large numbers with commas
     */
    formatNumber(num) {
        if (num === undefined || num === null) return '0';
        if (num >= 1000000000) return `${(num / 1000000000).toFixed(1)}B`;
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
        if (num >= 10000) return `${(num / 1000).toFixed(1)}K`;
        return Math.round(num).toLocaleString();
    }

    /**
     * Set skill icon for a slot
     */
    setSkillIcon(slotIndex, icon) {
        if (slotIndex < 0 || slotIndex >= 8) return;
        this.skillIcons[slotIndex] = icon;

        const iconEl = document.getElementById(`hud-skill-icon-${slotIndex}`);
        if (iconEl) {
            iconEl.textContent = icon;
        }
    }

    /**
     * Set skill keybinding
     */
    setSkillBinding(slotIndex, key) {
        if (slotIndex < 0 || slotIndex >= 8) return;
        this.skillBindings[slotIndex] = key;
    }

    /**
     * Set flask item for a slot
     */
    setFlaskItem(slotIndex, item) {
        if (slotIndex < 0 || slotIndex >= 4) return;
        this.flaskItems[slotIndex] = item;

        const iconEl = document.getElementById(`hud-flask-icon-${slotIndex}`);
        if (iconEl && item) {
            iconEl.textContent = item.icon || '🧪';
        }
    }

    /**
     * Set flask charges directly
     */
    setFlask(slotIndex, charges, maxCharges, cooldown = 0, maxCooldown = 0) {
        if (slotIndex < 0 || slotIndex >= 4) return;
        this.flaskCharges[slotIndex] = charges;
        this.flaskMaxCharges[slotIndex] = maxCharges;
        this.flaskCooldowns[slotIndex] = cooldown;
        this.flaskMaxCooldowns[slotIndex] = maxCooldown;
        this.updateFlaskCharges(slotIndex, charges, maxCharges);
    }

    /**
     * Clear all buffs and debuffs
     */
    clearAllEffects() {
        this.buffs = [];
        this.debuffs = [];
        this.renderBuffs();
        this.renderDebuffs();
    }

    /**
     * Clean up resources
     */
    destroy() {
        if (this._animFrameId) {
            cancelAnimationFrame(this._animFrameId);
        }
        if (this._updateInterval) {
            clearInterval(this._updateInterval);
        }
    }
}

// Register globally
window.HUDOverlay = new HUDOverlay();
