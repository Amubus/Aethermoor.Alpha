/** Aethermoor - Auto-Pickup Logic */
class AutoPickup {
    constructor() { this.enabled = false; this.range = 64; this.pickupQueue = []; this.isProcessing = false; }
    init() {
        window.InputManager?.onAction('autoPickup', () => this.toggle());
    }
    toggle() {
        this.enabled = !this.enabled;
        if (window.showNotification) window.showNotification(`Auto-pickup ${this.enabled ? 'enabled' : 'disabled'}`, 'info');
    }
    update() {
        if (!this.enabled || !window.GamePlayer) return;
        const player = window.GamePlayer;
        const loot = window.MonsterRenderer?.getNearbyLoot?.(player.x, player.y, this.range);
        if (!loot || loot.length === 0) return;

        for (const drop of loot) {
            if (window.LootFilter?.shouldAutoPickup(drop) && !this.pickupQueue.includes(drop)) {
                // Check inventory space
                if (window.GameInventory?.items.filter(i => i).length >= 60) {
                    if (window.showNotification) window.showNotification('Inventory full!', 'warning');
                    return;
                }
                this.pickupQueue.push(drop);
            }
        }
        this.processQueue();
    }
    async processQueue() {
        if (this.isProcessing || this.pickupQueue.length === 0) return;
        this.isProcessing = true;

        const drop = this.pickupQueue.shift();
        if (window.GameAPI) {
            window.GameAPI.sendGameMessage({ type: 'pickup_loot', dropId: drop.id });
        }
        if (window.AudioManager) window.AudioManager.playLootSound(drop.rarity);
        if (window.showNotification) window.showNotification(`Picked up: ${drop.name}`, 'loot');

        this.isProcessing = false;
        setTimeout(() => this.processQueue(), 100);
    }
}
window.AutoPickup = new AutoPickup();
