/** Aethermoor - Gathering UI */
class GatheringUI {
    constructor() { this.activeNode = null; this.minigameProgress = 0; this.minigameTarget = 0.5; this.toolDurability = {}; }
    init() {}
    startGathering(node) {
        this.activeNode = node;
        this.minigameProgress = 0;
        this.minigameTarget = 0.3 + Math.random() * 0.4;
        if (window.showNotification) window.showNotification(`Gathering ${node.name}...`, 'info');
    }
    update(deltaTime) {
        if (!this.activeNode) return;
        this.minigameProgress += deltaTime * 0.001;
        if (this.minigameProgress >= 1) {
            this.completeGathering();
        }
    }
    completeGathering() {
        if (window.GameAPI && this.activeNode) {
            window.GameAPI.gatherNode({ nodeId: this.activeNode.id, toolSlot: this.activeNode.toolSlot });
        }
        this.activeNode = null;
    }
    renderMinigame(ctx, x, y) {
        if (!this.activeNode) return;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(x - 50, y - 10, 100, 20);
        ctx.fillStyle = '#ffd700';
        ctx.fillRect(x - 50, y - 10, 100 * this.minigameProgress, 20);
        ctx.strokeStyle = '#2ecc71';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 50 + this.minigameTarget * 100, y - 15);
        ctx.lineTo(x - 50 + this.minigameTarget * 100, y + 15);
        ctx.stroke();
    }
    getToolDurability(toolType) { return this.toolDurability[toolType] || 100; }
    reduceToolDurability(toolType, amount) {
        this.toolDurability[toolType] = Math.max(0, (this.toolDurability[toolType] || 100) - amount);
    }
}
window.GatheringUI = new GatheringUI();
