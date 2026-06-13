/** Aethermoor - Reputation Panel */
class ReputationUI {
    constructor() { this.factions = []; }
    init() { this.loadData(); }
    loadData(data) {
        this.factions = data || [
            { name: 'Ironforge Guard', standing: 0, tier: 'Neutral', nextTier: 'Friendly', repToNext: 3000, vendors: ['Weaponsmith'], hint: 'Complete quests in the starting zone' },
            { name: 'Shadow Council', standing: 0, tier: 'Neutral', nextTier: 'Friendly', repToNext: 3000, vendors: ['Dark Merchant'], hint: 'Defeat shadow creatures in the crypts' },
            { name: 'Merchant Guild', standing: 0, tier: 'Neutral', nextTier: 'Friendly', repToNext: 3000, vendors: ['Trade Vendor'], hint: 'Complete trade missions' },
            { name: 'Nature Wardens', standing: 0, tier: 'Neutral', nextTier: 'Friendly', repToNext: 3000, vendors: ['Herbalist'], hint: 'Harvest plants and complete nature quests' },
            { name: 'Arcane Order', standing: 0, tier: 'Neutral', nextTier: 'Friendly', repToNext: 3000, vendors: ['Enchanter'], hint: 'Collect magical artifacts' }
        ];
        this.render();
    }
    render() {
        const el = document.getElementById('reputation-list');
        if (!el) return;
        el.innerHTML = this.factions.map(f => `
            <div class="reputation-item">
                <div class="rep-name">${f.name}</div>
                <div class="rep-tier">${f.standing} / ${f.repToNext} - ${f.tier} → ${f.nextTier}</div>
                <div class="progress-bar reputation"><div class="progress-fill" style="width:${(f.standing/f.repToNext)*100}%"></div></div>
                ${f.vendors?.length ? `<div style="font-size:0.75rem;color:#a090b0;margin-top:0.25rem;">Vendors: ${f.vendors.join(', ')}</div>` : ''}
                <details style="font-size:0.75rem;color:#a090b0;margin-top:0.25rem;">
                    <summary>How to gain rep</summary>
                    <p>${f.hint}</p>
                </details>
            </div>
        `).join('');
    }
}
window.ReputationUI = new ReputationUI();
