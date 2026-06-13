/** Aethermoor - Proficiency Panel */
class ProficiencyUI {
    constructor() { this.proficiencies = []; }
    init() { this.loadData(); }
    loadData(data) {
        this.proficiencies = data || [
            { name: 'Mining', level: 1, xp: 0, xpToNext: 100, recipes: [], tool: null },
            { name: 'Harvesting', level: 1, xp: 0, xpToNext: 100, recipes: [], tool: null },
            { name: 'Woodcutting', level: 1, xp: 0, xpToNext: 100, recipes: [], tool: null },
            { name: 'Fishing', level: 1, xp: 0, xpToNext: 100, recipes: [], tool: null },
            { name: 'Cooking', level: 1, xp: 0, xpToNext: 100, recipes: [], tool: null },
            { name: 'Alchemy', level: 1, xp: 0, xpToNext: 100, recipes: [], tool: null },
            { name: 'Enchanting', level: 1, xp: 0, xpToNext: 100, recipes: [], tool: null },
            { name: 'Blacksmithing', level: 1, xp: 0, xpToNext: 100, recipes: [], tool: null }
        ];
        this.render();
    }
    render() {
        const el = document.getElementById('proficiency-list');
        if (!el) return;
        el.innerHTML = this.proficiencies.map(p => `
            <div class="proficiency-item">
                <div class="prof-name"><span>${p.name}</span><span>Level ${p.level}</span></div>
                <div class="progress-bar proficiency"><div class="progress-fill" style="width:${(p.xp/p.xpToNext)*100}%"></div></div>
                <div class="prof-level">${p.xp}/${p.xpToNext} XP</div>
                ${p.recipes?.length ? `<div style="margin-top:0.35rem;font-size:0.8rem;color:#a090b0;">Recipes: ${p.recipes.length}</div>` : ''}
                ${p.tool ? `<div style="margin-top:0.25rem;font-size:0.8rem;color:#ffd700;">Tool: ${p.tool}</div>` : ''}
            </div>
        `).join('');
    }
}
window.ProficiencyUI = new ProficiencyUI();
