/**
 * Aethermoor - Cooking UI System
 * Cooking with recipe selection, ingredients, station interface, and buff preview.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class CookingUI {
  constructor() {
    this.recipes = [];
    this.selectedRecipe = null;
    this.availableIngredients = {};
    this.cookingStation = null;
    this.cookingProgress = 0;
    this.isCooking = false;
    this.cookingResult = null;
    this.container = null;
    this._cookingInterval = null;
    this._cookingStartTime = 0;
    this._cookDuration = 3;
  }

  init() {
    this.container = document.getElementById('cooking-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'cooking-panel';
      this.container.className = 'panel cooking-panel';
      document.body.appendChild(this.container);
    }

    this._buildRecipeList();
    this._buildIngredientDisplay();
    this._buildCookingStation();
    this._buildBuffPreview();
    this._bindEvents();
    this._loadRecipes();
    this._updateIngredients();
  }

  _buildRecipeList() {
    const section = document.createElement('div');
    section.id = 'cooking-recipe-section';
    section.className = 'cooking-recipe-section';
    section.innerHTML = `
      <div class="recipe-header">
        <h3>Recipes</h3>
        <div class="recipe-filters">
          <select id="recipe-category-filter" class="form-select">
            <option value="all">All Recipes</option>
            <option value="food">Food</option>
            <option value="potion">Potions</option>
            <option value="feast">Feasts</option>
          </select>
          <label class="filter-checkbox">
            <input type="checkbox" id="recipe-can-cook-filter" />
            <span>Only show craftable</span>
          </label>
        </div>
      </div>
      <div id="recipe-list" class="recipe-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildIngredientDisplay() {
    const section = document.createElement('div');
    section.id = 'cooking-ingredients-section';
    section.className = 'cooking-ingredients-section';
    section.innerHTML = `
      <h3>Available Ingredients</h3>
      <div id="ingredient-list" class="ingredient-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildCookingStation() {
    const section = document.createElement('div');
    section.id = 'cooking-station-section';
    section.className = 'cooking-station-section';
    section.innerHTML = `
      <div class="station-header">
        <h3 id="cooking-station-name">Cooking Station</h3>
        <span id="cooking-station-level" class="station-level"></span>
      </div>
      <div id="selected-recipe-display" class="selected-recipe-display hidden">
        <h4 id="selected-recipe-name"></h4>
        <div id="selected-recipe-ingredients" class="selected-recipe-ingredients"></div>
        <div id="selected-recipe-output" class="selected-recipe-output"></div>
        <div class="cooking-actions">
          <div class="cook-quantity">
            <label>Quantity:</label>
            <button id="cook-qty-decrease" class="btn btn-small">-</button>
            <input type="number" id="cook-quantity-input" class="form-input cook-qty" value="1" min="1" max="10" />
            <button id="cook-qty-increase" class="btn btn-small">+</button>
          </div>
          <button id="start-cooking-btn" class="btn btn-primary">Start Cooking</button>
        </div>
      </div>
      <div id="cooking-progress-section" class="cooking-progress-section hidden">
        <div class="cooking-progress-bar-container">
          <div class="cooking-progress-label">
            <span>Cooking...</span>
            <span id="cooking-progress-text">0%</span>
          </div>
          <div class="cooking-progress-bar">
            <div id="cooking-progress-fill" class="cooking-progress-fill" style="width: 0%"></div>
          </div>
        </div>
        <button id="cancel-cooking-btn" class="btn btn-small btn-danger">Cancel</button>
      </div>
      <div id="cooking-result-section" class="cooking-result-section hidden">
        <h4>Cooking Complete!</h4>
        <div id="cooking-result-display" class="cooking-result-display"></div>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildBuffPreview() {
    const section = document.createElement('div');
    section.id = 'cooking-buff-preview-section';
    section.className = 'cooking-buff-preview-section';
    section.innerHTML = `
      <h3>Buff Preview</h3>
      <div id="buff-preview" class="buff-preview">
        <div class="empty-state">Select a recipe to see its buff</div>
      </div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    const categoryFilter = document.getElementById('recipe-category-filter');
    if (categoryFilter) categoryFilter.addEventListener('change', () => this._renderRecipeList());

    const canCookFilter = document.getElementById('recipe-can-cook-filter');
    if (canCookFilter) canCookFilter.addEventListener('change', () => this._renderRecipeList());

    const startCookingBtn = document.getElementById('start-cooking-btn');
    if (startCookingBtn) startCookingBtn.addEventListener('click', () => {
      if (this.selectedRecipe) this.startCooking(this.selectedRecipe.id);
    });

    const cancelCookingBtn = document.getElementById('cancel-cooking-btn');
    if (cancelCookingBtn) cancelCookingBtn.addEventListener('click', () => this._cancelCooking());

    const qtyDecrease = document.getElementById('cook-qty-decrease');
    if (qtyDecrease) qtyDecrease.addEventListener('click', () => {
      const input = document.getElementById('cook-quantity-input');
      if (input && parseInt(input.value, 10) > 1) input.value = parseInt(input.value, 10) - 1;
    });

    const qtyIncrease = document.getElementById('cook-qty-increase');
    if (qtyIncrease) qtyIncrease.addEventListener('click', () => {
      const input = document.getElementById('cook-quantity-input');
      if (input && parseInt(input.value, 10) < 10) input.value = parseInt(input.value, 10) + 1;
    });
  }

  render() {
    this._renderRecipeList();
    this._renderIngredientDisplay();
    this._renderBuffPreview();
    this._renderCookingProgress();
  }

  _renderRecipeList() {
    const list = document.getElementById('recipe-list');
    if (!list) return;

    const categoryFilter = document.getElementById('recipe-category-filter');
    const canCookFilter = document.getElementById('recipe-can-cook-filter');

    let filtered = this.recipes;

    if (categoryFilter && categoryFilter.value !== 'all') {
      filtered = filtered.filter(r => r.category === categoryFilter.value);
    }

    if (canCookFilter && canCookFilter.checked) {
      filtered = filtered.filter(r => this.canCook(r));
    }

    if (filtered.length === 0) {
      list.innerHTML = '<div class="empty-state">No recipes available</div>';
      return;
    }

    list.innerHTML = filtered.map(recipe => {
      const canMake = this.canCook(recipe);
      const isSelected = this.selectedRecipe && this.selectedRecipe.id === recipe.id;

      return `
        <div class="recipe-item ${isSelected ? 'selected' : ''} ${canMake ? 'craftable' : 'uncraftable'}" data-recipe-id="${recipe.id}">
          <div class="recipe-icon">${recipe.icon || '\U0001F372'}</div>
          <div class="recipe-info">
            <div class="recipe-name">${this._escapeHtml(recipe.name)}</div>
            <div class="recipe-meta">
              <span class="recipe-level">Lv.${recipe.requiredLevel || 1}</span>
              <span class="recipe-category">${this._escapeHtml(recipe.category || 'food')}</span>
            </div>
          </div>
          <div class="recipe-ingredients-preview">
            ${Object.entries(recipe.ingredients || {}).slice(0, 3).map(([ing, count]) => {
              const has = this.availableIngredients[ing] || 0;
              const hasEnough = has >= count;
              return `<span class="ingredient-tag ${hasEnough ? 'has' : 'missing'}">${this._escapeHtml(ing)}: ${has}/${count}</span>`;
            }).join('')}
            ${Object.keys(recipe.ingredients || {}).length > 3 ? `<span class="ingredient-tag">+${Object.keys(recipe.ingredients).length - 3} more</span>` : ''}
          </div>
          ${recipe.buff ? `<div class="recipe-buff-preview">${this._escapeHtml(recipe.buff.name)} (${recipe.buff.duration}s)</div>` : ''}
        </div>
      `;
    }).join('');

    list.querySelectorAll('.recipe-item').forEach(item => {
      item.addEventListener('click', () => {
        const recipeId = item.dataset.recipeId;
        this.selectRecipe(recipeId);
      });
    });
  }

  _renderIngredientDisplay() {
    const list = document.getElementById('ingredient-list');
    if (!list) return;

    const ingredients = Object.entries(this.availableIngredients);

    if (ingredients.length === 0) {
      list.innerHTML = '<div class="empty-state">No ingredients in inventory</div>';
      return;
    }

    list.innerHTML = ingredients.map(([name, count]) => `
      <div class="ingredient-item">
        <span class="ingredient-name">${this._escapeHtml(name)}</span>
        <span class="ingredient-count">x${count}</span>
      </div>
    `).join('');
  }

  _renderBuffPreview() {
    const preview = document.getElementById('buff-preview');
    if (!preview) return;

    if (!this.selectedRecipe || !this.selectedRecipe.buff) {
      preview.innerHTML = '<div class="empty-state">Select a recipe to see its buff</div>';
      return;
    }

    const buff = this.selectedRecipe.buff;
    preview.innerHTML = `
      <div class="buff-card">
        <div class="buff-header">
          <span class="buff-icon">${buff.icon || '\u2728'}</span>
          <span class="buff-name">${this._escapeHtml(buff.name)}</span>
        </div>
        <div class="buff-details">
          <span class="buff-duration">Duration: ${buff.duration}s</span>
          ${buff.stats ? Object.entries(buff.stats).map(([key, val]) => `
            <span class="buff-stat">+${val} ${this._formatStatName(key)}</span>
          `).join('') : ''}
        </div>
        <div class="buff-description">${this._escapeHtml(buff.description || '')}</div>
      </div>
    `;
  }

  _renderCookingProgress() {
    const progressSection = document.getElementById('cooking-progress-section');
    const progressFill = document.getElementById('cooking-progress-fill');
    const progressText = document.getElementById('cooking-progress-text');

    if (this.isCooking) {
      if (progressSection) progressSection.classList.remove('hidden');
      const pct = Math.min(100, (this.cookingProgress / this._cookDuration) * 100);
      if (progressFill) progressFill.style.width = `${pct}%`;
      if (progressText) progressText.textContent = `${Math.round(pct)}%`;
    } else {
      if (progressSection) progressSection.classList.add('hidden');
    }
  }

  selectRecipe(recipeId) {
    this.selectedRecipe = this.recipes.find(r => r.id === recipeId);
    if (!this.selectedRecipe) return;

    const display = document.getElementById('selected-recipe-display');
    const nameEl = document.getElementById('selected-recipe-name');
    const ingredientsEl = document.getElementById('selected-recipe-ingredients');
    const outputEl = document.getElementById('selected-recipe-output');
    const startBtn = document.getElementById('start-cooking-btn');

    if (display) display.classList.remove('hidden');
    if (nameEl) nameEl.textContent = this.selectedRecipe.name;

    if (ingredientsEl) {
      ingredientsEl.innerHTML = Object.entries(this.selectedRecipe.ingredients || {}).map(([ing, count]) => {
        const has = this.availableIngredients[ing] || 0;
        const hasEnough = has >= count;
        return `
          <div class="recipe-ingredient-row ${hasEnough ? 'has' : 'missing'}">
            <span class="ingredient-name">${this._escapeHtml(ing)}</span>
            <span class="ingredient-required">Need: ${count}</span>
            <span class="ingredient-have">Have: ${has}</span>
            <span class="ingredient-status">${hasEnough ? '\u2714' : '\u2716'}</span>
          </div>
        `;
      }).join('');
    }

    if (outputEl) {
      const recipe = this.selectedRecipe;
      outputEl.innerHTML = `
        <div class="recipe-output">
          <span class="output-icon">${recipe.icon || '\U0001F372'}</span>
          <span class="output-name">${this._escapeHtml(recipe.name)}</span>
          <span class="output-count">x1</span>
        </div>
      `;
    }

    if (startBtn) {
      startBtn.disabled = !this.canCook(this.selectedRecipe);
      startBtn.textContent = this.canCook(this.selectedRecipe) ? 'Start Cooking' : 'Missing Ingredients';
    }

    this._renderBuffPreview();
    this._renderRecipeList();
  }

  canCook(recipe) {
    if (!recipe || !recipe.ingredients) return false;
    for (const [ingredient, count] of Object.entries(recipe.ingredients)) {
      if ((this.availableIngredients[ingredient] || 0) < count) return false;
    }
    return true;
  }

  startCooking(recipeId) {
    const recipe = this.recipes.find(r => r.id === recipeId);
    if (!recipe) return;

    if (!this.canCook(recipe)) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Missing required ingredients', 'error');
      }
      return;
    }

    const qtyInput = document.getElementById('cook-quantity-input');
    const qty = qtyInput ? Math.max(1, Math.min(10, parseInt(qtyInput.value, 10) || 1)) : 1;

    this.isCooking = true;
    this.cookingProgress = 0;
    this._cookingStartTime = performance.now();
    this._cookDuration = (recipe.cookTime || 3) * qty;
    this.cookingResult = null;

    const resultSection = document.getElementById('cooking-result-section');
    if (resultSection) resultSection.classList.add('hidden');

    const startBtn = document.getElementById('start-cooking-btn');
    if (startBtn) startBtn.disabled = true;

    this._cookingInterval = setInterval(() => {
      const elapsed = (performance.now() - this._cookingStartTime) / 1000;
      this.cookingProgress = elapsed;

      if (this.cookingProgress >= this._cookDuration) {
        this.finishCooking(recipe, qty);
      }

      this._renderCookingProgress();
    }, 50);

    if (window.NotificationManager) {
      window.NotificationManager.show(`Started cooking ${recipe.name}...`, 'info');
    }
  }

  updateCooking(dt) {
    if (!this.isCooking) return;
    this.cookingProgress += dt;
    if (this.cookingProgress >= this._cookDuration) {
      this.finishCooking(this.selectedRecipe, 1);
    }
  }

  finishCooking(recipe, qty = 1) {
    this.isCooking = false;
    if (this._cookingInterval) {
      clearInterval(this._cookingInterval);
      this._cookingInterval = null;
    }

    const isCritical = Math.random() < 0.1;
    const resultQty = isCritical ? qty * 2 : qty;

    this.cookingResult = {
      recipe: recipe,
      quantity: resultQty,
      isCritical
    };

    if (window.GameAPI && window.GameAPI.cookFood) {
      window.GameAPI.cookFood({
        recipeId: recipe.id,
        quantity: qty
      }).catch(err => {
        console.error('[CookingUI] Failed to submit cooking result:', err);
      });
    }

    if (window.GameState && window.GameState.inventory) {
      for (let i = 0; i < resultQty; i++) {
        window.GameState.inventory.addItem({
          id: `${recipe.id}_cooked_${Date.now()}_${i}`,
          name: recipe.name,
          type: 'cooked_food',
          icon: recipe.icon,
          rarity: isCritical ? 'rare' : 'common',
          buff: recipe.buff,
          quantity: 1
        });
      }
    }

    Object.entries(recipe.ingredients || {}).forEach(([ing, count]) => {
      this.availableIngredients[ing] = (this.availableIngredients[ing] || 0) - (count * qty);
    });

    const resultSection = document.getElementById('cooking-result-section');
    const resultDisplay = document.getElementById('cooking-result-display');

    if (resultSection) resultSection.classList.remove('hidden');
    if (resultDisplay) {
      resultDisplay.innerHTML = `
        <div class="cooking-result-item ${isCritical ? 'critical' : ''}">
          <span class="result-icon">${recipe.icon || '\U0001F372'}</span>
          <div class="result-info">
            <span class="result-name">${this._escapeHtml(recipe.name)}</span>
            <span class="result-quantity">x${resultQty}</span>
            ${isCritical ? '<span class="result-critical">\u2B50 Critical Success!</span>' : ''}
          </div>
        </div>
      `;
    }

    const startBtn = document.getElementById('start-cooking-btn');
    if (startBtn) startBtn.disabled = !this.canCook(recipe);

    this._updateIngredients();
    this.render();

    if (window.NotificationManager) {
      const msg = isCritical
        ? `Critical success! Cooked ${resultQty}x ${recipe.name}`
        : `Cooked ${resultQty}x ${recipe.name}`;
      window.NotificationManager.show(msg, 'success');
    }
  }

  _cancelCooking() {
    this.isCooking = false;
    if (this._cookingInterval) {
      clearInterval(this._cookingInterval);
      this._cookingInterval = null;
    }
    this.cookingProgress = 0;

    const startBtn = document.getElementById('start-cooking-btn');
    if (startBtn) startBtn.disabled = !this.canCook(this.selectedRecipe);

    this._renderCookingProgress();

    if (window.NotificationManager) {
      window.NotificationManager.show('Cooking cancelled', 'info');
    }
  }

  loadRecipes(data) {
    this.recipes = data || [];
    this.render();
  }

  updateIngredients(inventory) {
    if (!inventory) {
      if (window.GameState && window.GameState.inventory) {
        inventory = window.GameState.inventory.getIngredients?.() || {};
      }
    }

    if (inventory) {
      this.availableIngredients = inventory;
      this._renderIngredientDisplay();

      if (this.selectedRecipe) {
        const startBtn = document.getElementById('start-cooking-btn');
        if (startBtn) {
          startBtn.disabled = !this.canCook(this.selectedRecipe);
          startBtn.textContent = this.canCook(this.selectedRecipe) ? 'Start Cooking' : 'Missing Ingredients';
        }
      }

      this._renderRecipeList();
    }
  }

  async _loadRecipes() {
    try {
      const response = await window.GameAPI.getCookingRecipes();
      if (response && response.success) {
        this.recipes = response.recipes || [];
        this.cookingStation = response.station || null;

        const stationName = document.getElementById('cooking-station-name');
        const stationLevel = document.getElementById('cooking-station-level');
        if (stationName) stationName.textContent = this.cookingStation?.name || 'Cooking Station';
        if (stationLevel) stationLevel.textContent = this.cookingStation ? `Lv.${this.cookingStation.level}` : '';

        this.render();
      }
    } catch (err) {
      console.error('[CookingUI] Failed to load recipes:', err);
    }
  }

  _formatStatName(key) {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

if (window.PanelManager) {
  window.PanelManager.register('cooking', CookingUI);
}

window.CookingUI = window.CookingUI || new CookingUI();
