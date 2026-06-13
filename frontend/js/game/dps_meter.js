/**
 * Aethermoor - DPS Meter / Combat Stats Display
 * 
 * Tracks and displays real-time damage statistics including:
 * - Current DPS (rolling average)
 * - Peak DPS
 * - Damage breakdown by type
 * - Healing statistics
 * - Combat duration
 * - Threat generated
 */

class DPSMeter {
    constructor() {
        this.enabled = true;
        this.damageHistory = [];
        this.healingHistory = [];
        this.lastUpdateTime = Date.now();
        this.combatStartTime = null;
        this.isInCombat = false;
        
        this.currentDPS = 0;
        this.peakDPS = 0;
        this.totalDamage = 0;
        this.totalHealing = 0;
        this.totalHits = 0;
        this.criticalHits = 0;
        
        this.damageByType = {};
        this.hitsByType = {};
        
        this.damageWindow = 5000;
        this.dpsUpdateInterval = 250;
        this.lastDPSUpdate = Date.now();
        
        this.displaySettings = {
            showDPS: true,
            showPeak: true,
            showTotal: true,
            showBreakdown: true,
            showTime: true,
            showHPS: true,
            position: 'right',
            opacity: 90,
            scale: 100
        };
        
        this.history = [];
        this.maxHistoryLength = 3600;
        
        this.overlay = null;
    }
    
    init() {
        this._createOverlay();
        this._startUpdateLoop();
        
        if (window.GameState) {
            window.GameState.on('player.damage', (data) => this.recordDamage(data));
            window.GameState.on('player.heal', (data) => this.recordHealing(data));
            window.GameState.on('game.stateChange', (data) => {
                if (data.from === 'playing' && data.to === 'dead') {
                    this.endCombat();
                }
            });
            window.GameState.on('game.start', () => {
                this.reset();
            });
        }
        
        console.log('[DPSMeter] Initialized');
    }
    
    _createOverlay() {
        if (this.overlay) return;
        
        this.overlay = document.createElement('div');
        this.overlay.id = 'dps-meter';
        this.overlay.className = 'dps-meter';
        this.overlay.innerHTML = `
            <div class="dps-header">
                <span class="dps-title">Combat Stats</span>
                <button class="dps-toggle" id="dps-toggle">-</button>
            </div>
            <div class="dps-content" id="dps-content">
                <div class="dps-main">
                    <div class="dps-current">
                        <span class="dps-value" id="dps-value">0</span>
                        <span class="dps-label">DPS</span>
                    </div>
                    <div class="dps-peak">
                        <span class="dps-value-small" id="dps-peak-value">0</span>
                        <span class="dps-label-small">Peak</span>
                    </div>
                </div>
                <div class="dps-hps">
                    <span class="dps-value-small" id="dps-hps-value">0</span>
                    <span class="dps-label-small">HPS</span>
                </div>
                <div class="dps-total">
                    <span class="dps-label">Total Damage:</span>
                    <span class="dps-total-value" id="dps-total-damage">0</span>
                </div>
                <div class="dps-total">
                    <span class="dps-label">Total Healing:</span>
                    <span class="dps-total-value" id="dps-total-healing">0</span>
                </div>
                <div class="dps-time">
                    <span class="dps-label">Combat Time:</span>
                    <span class="dps-time-value" id="dps-combat-time">00:00</span>
                </div>
                <div class="dps-breakdown" id="dps-breakdown"></div>
            </div>
        `;
        
        document.body.appendChild(this.overlay);
        
        document.getElementById('dps-toggle').addEventListener('click', () => this.toggle());
    }
    
    _startUpdateLoop() {
        setInterval(() => this._update(), this.dpsUpdateInterval);
    }
    
    _update() {
        if (!this.enabled) return;
        
        const now = Date.now();
        this._pruneOldData(now);
        this._calculateDPS(now);
        this._updateDisplay();
    }
    
    _pruneOldData(now) {
        const cutoff = now - this.damageWindow;
        this.damageHistory = this.damageHistory.filter(d => d.time > cutoff);
        this.healingHistory = this.healingHistory.filter(h => h.time > cutoff);
    }
    
    _calculateDPS(now) {
        if (this.damageHistory.length === 0) {
            this.currentDPS = 0;
            return;
        }
        
        const totalDamage = this.damageHistory.reduce((sum, d) => sum + d.amount, 0);
        const windowDuration = Math.min(now - this.damageHistory[0].time, this.damageWindow) / 1000;
        
        if (windowDuration > 0) {
            this.currentDPS = totalDamage / windowDuration;
        }
        
        if (this.currentDPS > this.peakDPS) {
            this.peakDPS = this.currentDPS;
        }
    }
    
    _updateDisplay() {
        if (!this.overlay) return;
        
        document.getElementById('dps-value').textContent = Math.round(this.currentDPS);
        document.getElementById('dps-peak-value').textContent = Math.round(this.peakDPS);
        document.getElementById('dps-total-damage').textContent = this._formatNumber(this.totalDamage);
        document.getElementById('dps-total-healing').textContent = this._formatNumber(this.totalHealing);
        
        const hps = this._calculateHPS();
        document.getElementById('dps-hps-value').textContent = Math.round(hps);
        
        if (this.displaySettings.showTime && this.combatStartTime) {
            const elapsed = Math.floor((Date.now() - this.combatStartTime) / 1000);
            document.getElementById('dps-combat-time').textContent = this._formatTime(elapsed);
        }
        
        this._updateBreakdown();
    }
    
    _calculateHPS() {
        if (this.healingHistory.length === 0) return 0;
        
        const now = Date.now();
        const cutoff = now - this.damageWindow;
        const recentHealing = this.healingHistory.filter(h => h.time > cutoff);
        
        if (recentHealing.length === 0) return 0;
        
        const totalHealing = recentHealing.reduce((sum, h) => sum + h.amount, 0);
        const windowDuration = Math.min(now - recentHealing[0].time, this.damageWindow) / 1000;
        
        return windowDuration > 0 ? totalHealing / windowDuration : 0;
    }
    
    _updateBreakdown() {
        const breakdownEl = document.getElementById('dps-breakdown');
        if (!breakdownEl) return;
        
        let html = '<div class="dps-breakdown-title">Damage by Type</div>';
        
        const sortedTypes = Object.entries(this.damageByType)
            .sort((a, b) => b[1] - a[1]);
        
        sortedTypes.forEach(([type, amount]) => {
            const percent = this.totalDamage > 0 ? (amount / this.totalDamage * 100) : 0;
            const color = this._getDamageTypeColor(type);
            
            html += `
                <div class="dps-breakdown-row">
                    <span class="dps-breakdown-type" style="color: ${color}">${type}</span>
                    <span class="dps-breakdown-value">${this._formatNumber(amount)}</span>
                    <span class="dps-breakdown-percent">${percent.toFixed(1)}%</span>
                </div>
            `;
        });
        
        breakdownEl.innerHTML = html;
    }
    
    _getDamageTypeColor(type) {
        const colors = {
            physical: '#ffffff',
            fire: '#ff6600',
            cold: '#00ccff',
            lightning: '#ffff00',
            chaos: '#9933ff',
            holy: '#ffffff',
            shadow: '#660066',
            nature: '#33cc33',
            arcane: '#cc00ff'
        };
        return colors[type] || '#ffffff';
    }
    
    _formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return Math.round(num).toString();
    }
    
    _formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    
    // ============================================================
    // Public API
    // ============================================================
    
    recordDamage(data) {
        const now = Date.now();
        
        this.damageHistory.push({
            amount: data.amount,
            type: data.type || 'physical',
            time: now,
            isCrit: data.isCrit || false,
            target: data.target
        });
        
        this.totalDamage += data.amount;
        this.totalHits++;
        
        if (data.isCrit) {
            this.criticalHits++;
        }
        
        if (!this.damageByType[data.type]) {
            this.damageByType[data.type] = 0;
            this.hitsByType[data.type] = 0;
        }
        this.damageByType[data.type] += data.amount;
        this.hitsByType[data.type]++;
        
        this.history.push({
            type: 'damage',
            amount: data.amount,
            damageType: data.type,
            isCrit: data.isCrit,
            time: now
        });
        
        if (this.history.length > this.maxHistoryLength) {
            this.history.shift();
        }
        
        if (!this.isInCombat) {
            this.startCombat();
        }
        
        this.lastUpdateTime = now;
    }
    
    recordHealing(data) {
        const now = Date.now();
        
        this.healingHistory.push({
            amount: data.amount,
            type: data.type || 'normal',
            time: now,
            isCrit: data.isCrit || false,
            target: data.target
        });
        
        this.totalHealing += data.amount;
        
        this.history.push({
            type: 'heal',
            amount: data.amount,
            healType: data.type,
            isCrit: data.isCrit,
            time: now
        });
        
        if (this.history.length > this.maxHistoryLength) {
            this.history.shift();
        }
    }
    
    startCombat() {
        if (this.isInCombat) return;
        
        this.isInCombat = true;
        this.combatStartTime = Date.now();
        this.totalDamage = 0;
        this.totalHealing = 0;
        this.totalHits = 0;
        this.criticalHits = 0;
        this.peakDPS = 0;
        this.currentDPS = 0;
        this.damageByType = {};
        this.hitsByType = {};
        this.damageHistory = [];
        this.healingHistory = [];
    }
    
    endCombat() {
        this.isInCombat = false;
    }
    
    reset() {
        this.totalDamage = 0;
        this.totalHealing = 0;
        this.totalHits = 0;
        this.criticalHits = 0;
        this.peakDPS = 0;
        this.currentDPS = 0;
        this.damageByType = {};
        this.hitsByType = {};
        this.damageHistory = [];
        this.healingHistory = [];
        this.history = [];
        this.combatStartTime = null;
        this.isInCombat = false;
        this._updateDisplay();
    }
    
    toggle() {
        this.enabled = !this.enabled;
        this.overlay.classList.toggle('hidden', !this.enabled);
    }
    
    show() {
        this.enabled = true;
        this.overlay.classList.remove('hidden');
    }
    
    hide() {
        this.enabled = false;
        this.overlay.classList.add('hidden');
    }
    
    setPosition(position) {
        this.displaySettings.position = position;
        this.overlay.className = `dps-meter dps-position-${position}`;
    }
    
    setOpacity(opacity) {
        this.displaySettings.opacity = opacity;
        this.overlay.style.opacity = opacity / 100;
    }
    
    getStats() {
        return {
            currentDPS: this.currentDPS,
            peakDPS: this.peakDPS,
            totalDamage: this.totalDamage,
            totalHealing: this.totalHealing,
            totalHits: this.totalHits,
            criticalHits: this.criticalHits,
            critPercent: this.totalHits > 0 ? (this.criticalHits / this.totalHits * 100) : 0,
            damageByType: this.damageByType,
            combatTime: this.combatStartTime ? Date.now() - this.combatStartTime : 0
        };
    }
    
    getHistory() {
        return [...this.history];
    }
}

window.DPSMeter = new DPSMeter();
