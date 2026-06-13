/** Aethermoor - Discovery System */
class DiscoverySystem {
    constructor() { this.discoveries = []; this.pendingPopups = []; this.hintTriggers = {}; }
    init() { this.bindEvents(); }
    bindEvents() {}
    triggerDiscovery(id, name, description, bonus = null) {
        if (this.discoveries.includes(id)) return;
        this.discoveries.push(id);
        const popup = { id, name, description, bonus, time: Date.now() };
        this.pendingPopups.push(popup);
        this.showDiscoveryPopup(popup);
        // Add to codex
        if (window.CodexUI) {
            const entry = window.CodexUI.entries.find(e => e.id === id);
            if (entry) entry.discovered = true;
        }
        // Grant bonus
        if (bonus && window.GamePlayer) {
            if (bonus.xp) window.GamePlayer.gainXP(bonus.xp);
            if (bonus.gold) window.GamePlayer.gold += bonus.gold;
        }
    }
    showDiscoveryPopup(popup) {
        if (window.showNotification) {
            window.showNotification(`Discovery: ${popup.name}!`, 'loot');
        }
        if (window.AudioManager) window.AudioManager.playSFX('levelup');
    }
    registerHintTrigger(triggerId, callback) { this.hintTriggers[triggerId] = callback; }
    checkHintTrigger(triggerId) {
        if (this.hintTriggers[triggerId] && !this.discoveries.includes(triggerId)) {
            this.hintTriggers[triggerId]();
        }
    }
}
window.DiscoverySystem = new DiscoverySystem();
