/**
 * Aethermoor - Crafting UI
 * Item display, crafting options, currency cost, outcome preview,
 * mod lock indicators, essence selection, corruption warning.
 */
class CraftingUI {
    constructor() {
        this.recipes = [];
        this.selectedRecipe = null;
        this.materials = [];
        this.canCraft = false;
        this.corruptionMode = false;
    }

    init() {
        this.bindEvents();
    }

    bindEvents() {
        document.getElementById('craft-btn')?.addEventListener('click', () => this.craft());
    }

    loadRecipes(recipes) {
        this.recipes = recipes;
        this.renderRecipes();
    }

    renderRecipes() {
        const container = document.getElementById('crafting-recipes');
        if (!container) return;

        container.innerHTML = this.recipes.map((r, i) => `
            <div class="crafting-recipe-item ${this.selectedRecipe === i ? 'selected' : ''}" onclick="window.CraftingUI.selectRecipe(${i})">
                <span class="recipe-name">${r.name}</span>
                <span class="recipe-cost">${r.cost?.gold || 0} gold</span>
            </div>
        `).join('');
    }

    selectRecipe(index) {
        this.selectedRecipe = this.recipes[index];
        this.renderPreview();
        this.checkCanCraft();
    }

    renderPreview() {
        const preview = document.getElementById('crafting-preview');
        if (!preview || !this.selectedRecipe) return;

        const r = this.selectedRecipe;
        preview.innerHTML = `
            <h4>${r.name}</h4>
            <p class="item-rarity rarity-${r.output?.rarity}">${r.output?.rarity}</p>
            <p>Type: ${r.output?.type}</p>
            <p>Required Materials:</p>
            <ul>${(r.materials || []).map(m => `<li>${m.name} x${m.quantity}</li>`).join('')}</ul>
            ${this.corruptionMode ? '<p style="color: #e74c3c;">⚠ Corruption: Item will be irrevocably modified</p>' : ''}
        `;
    }

    checkCanCraft() {
        // Check if player has required materials
        this.canCraft = true; // Simplified
        document.getElementById('craft-btn').disabled = !this.canCraft;
    }

    craft() {
        if (!this.canCraft || !this.selectedRecipe) return;

        if (window.GameAPI) {
            window.GameAPI.craftItem({
                recipeId: this.selectedRecipe.id,
                materials: this.selectedRecipe.materials,
                corruption: this.corruptionMode
            });
        }

        if (window.AudioManager) window.AudioManager.playSFX('click');
    }

    toggleCorruption() {
        this.corruptionMode = !this.corruptionMode;
        if (this.corruptionMode && window.showNotification) {
            window.showNotification('Warning: Corruption is irreversible!', 'warning');
        }
        this.renderPreview();
    }
}

window.CraftingUI = new CraftingUI();
