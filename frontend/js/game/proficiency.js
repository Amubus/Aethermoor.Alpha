/**
 * Aethermoor - Proficiency UI System
 * Proficiency panel with all 8 types, level bars, recipes, and tool equipment.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class ProficiencyUI {
  constructor() {
    this.proficiencies = {};
    this.selectedProficiency = null;
    this.activeTab = 'overview';
    this.container = null;
    this.proficiencyTypes = [
      { id: 'mining', name: 'Mining', icon: '\u26CF\uFE0F' },
      { id: 'woodcutting', name: 'Woodcutting', icon: '\U0001FAB5' },
      { id: 'herbalism', name: 'Herbalism', icon: '\U0001F33F' },
      { id: 'fishing', name: 'Fishing', icon: '\U0001F3A3' },
      { id: 'cooking', name: 'Cooking', icon: '\U0001F372' },
      { id: 'blacksmithing', name: 'Blacksmithing', icon: '\u2692\uFE0F' },
      { id: 'alchemy', name: 'Alchemy', icon: '\U0001F9EA' },
      { id: 'enchanting', name: 'Enchanting', icon: '\u2728' }
    ];
  }

  init() {
    this.container = document.getElementById('proficiency-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'proficiency-panel';
      this.container.className = 'panel proficiency-panel';
      document.body.appendChild(this.container);
    }

    this._buildTabs();
    this._buildOverviewGrid();
    this._buildRecipeList();
    this._buildToolDisplay();
    this._bindEvents();
    this._loadProficiencyData();
  }

  _buildTabs() {
    const tabsContainer = document.createElement('div');
    tabsContainer.className = 'proficiency-tabs';
    tabsContainer.innerHTML = `
      <button class="tab-btn active" data-tab="overview">Overview</button>
      <button class="tab-btn" data-tab="recipes">Recipes</button>
      <button class="tab-btn" data-tab="tools">Tools</button>
    `;
    this.container.appendChild(tabsContainer);
  }

  _buildOverviewGrid() {
    const section = document.createElement('div');
    section.id = 'proficiency-overview-section';
    section.className = 'proficiency-overview-section';
    section.innerHTML = `
      <div id="proficiency-grid" class="proficiency-grid"></div>
      <div id="proficiency-detail" class="proficiency-detail hidden"></div>
    `;
    this.container.appendChild(section);
  }

  _buildRecipeList() {
    const section = document.createElement('div');
    section.id = 'proficiency-recipes-section';
    section.className = 'proficiency-recipes-section hidden';
    section.innerHTML = `
      <div class="recipe-proficiency-selector">
        <select id="recipe-proficiency-select" class="form-select">
          ${this.proficiencyTypes.map(p => `<option value="${p.id}">${p.icon} ${p.name}</option>`).join('')}
        </select>
      </div>
      <div id="proficiency-recipe-list" class="proficiency-recipe-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildToolDisplay() {
    const section = document.createElement('div');
    section.id = 'proficiency-tools-section';
    section.className = 'proficiency-tools-section hidden';
    section.innerHTML = `
      <div class="tool-proficiency-selector">
        <select id="tool-proficiency-select" class="form-select">
          ${this.proficiencyTypes.map(p => `<option value="${p.id}">${p.icon} ${p.name}</option>`).join('')}
        </select>
      </div>
      <div id="proficiency-tool-list" class="proficiency-tool-list"></div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    this.container.querySelectorAll('.proficiency-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        this.container.querySelectorAll('.proficiency-tabs .tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._updateTabVisibility();
        this.render();
      });
    });

    const recipeSelect = document.getElementById('recipe-proficiency-select');
    if (recipeSelect) {
      recipeSelect.addEventListener('change', () => this._renderRecipeList());
    }

    const toolSelect = document.getElementById('tool-proficiency-select');
    if (toolSelect) {
      toolSelect.addEventListener('change', () => this._renderToolDisplay());
    }
  }

  render() {
    if (this.activeTab === 'overview') {
      this._renderOverviewGrid();
      this._renderProficiencyDetail();
    } else if (this.activeTab === 'recipes') {
      this._renderRecipeList();
    } else if (this.activeTab === 'tools') {
      this._renderToolDisplay();
    }
  }

  _renderOverviewGrid() {
    const grid = document.getElementById('proficiency-grid');
    if (!grid) return;

    grid.innerHTML = this.proficiencyTypes.map(type => {
      const prof = this.proficiencies[type.id] || { level: 0, xp: 0, xpToNext: 100 };
      const pct = prof.xpToNext > 0 ? Math.min(100, (prof.xp / prof.xpToNext) * 100) : 0;
      const isSelected = this.selectedProficiency === type.id;

      return `
        <div class="proficiency-card ${isSelected ? 'selected' : ''}" data-proficiency="${type.id}">
          <div class="proficiency-card-header">
            <span class="proficiency-icon">${type.icon}</span>
            <div class="proficiency-card-info">
              <span class="proficiency-name">${type.name}</span>
              <span class="proficiency-level">Level ${prof.level || 0}</span>
            </div>
          </div>
          <div class="proficiency-xp-bar">
            <div class="proficiency-xp-fill" style="width: ${pct}%"></div>
          </div>
          <div class="proficiency-xp-text">
            <span>${prof.xp || 0} / ${prof.xpToNext || 100} XP</span>
            <span class="proficiency-bonus">${this._getBonusLabel(type.id, prof.level || 0)}</span>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.proficiency-card').forEach(card => {
      card.addEventListener('click', () => {
        const profType = card.dataset.proficiency;
        if (this.selectedProficiency === profType) {
          this.selectedProficiency = null;
        } else {
          this.selectedProficiency = profType;
        }
        this._renderOverviewGrid();
        this._renderProficiencyDetail();
      });
    });
  }

  _renderProficiencyDetail() {
    const detail = document.getElementById('proficiency-detail');
    if (!detail) return;

    if (!this.selectedProficiency) {
      detail.classList.add('hidden');
      return;
    }

    detail.classList.remove('hidden');
    const prof = this.proficiencies[this.selectedProficiency] || { level: 0, xp: 0, xpToNext: 100 };
    const type = this.proficiencyTypes.find(p => p.id === this.selectedProficiency);

    if (!type) return;

    const pct = prof.xpToNext > 0 ? Math.min(100, (prof.xp / prof.xpToNext) * 100) : 0;
    const bonus = this.getProficiencyBonus(this.selectedProficiency, prof.level || 0);

    detail.innerHTML = `
      <div class="proficiency-detail-content">
        <div class="detail-header">
          <span class="detail-icon">${type.icon}</span>
          <h3>${type.name}</h3>
          <span class="detail-level">Level ${prof.level || 0}</span>
        </div>
        <div class="detail-xp-section">
          <div class="detail-xp-bar">
            <div class="detail-xp-fill" style="width: ${pct}%"></div>
          </div>
          <span class="detail-xp-text">${prof.xp || 0} / ${prof.xpToNext || 100} XP to next level</span>
        </div>
        <div class="detail-bonuses">
          <h4>Active Bonuses</h4>
          <div class="bonus-list">
            ${bonus.yieldBonus > 0 ? `<div class="bonus-item">\u{1F4C8} +${bonus.yieldBonus}% Yield</div>` : ''}
            ${bonus.hasSense ? `<div class="bonus-item">\u{1F50D} Resource Sense Ability</div>` : ''}
            ${bonus.hasAdvanced ? `<div class="bonus-item">\u26A1 Advanced ${type.name} Ability</div>` : ''}
            ${bonus.guaranteedBonus ? `<div class="bonus-item">\u2B50 Guaranteed Bonus Resources</div>` : ''}
            ${bonus.bonusChance > 0 ? `<div class="bonus-item">\u{1F3B2} +${bonus.bonusChance}% Bonus Chance</div>` : ''}
            ${Object.keys(bonus).length === 0 || (!bonus.yieldBonus && !bonus.hasSense && !bonus.hasAdvanced && !bonus.guaranteedBonus && !bonus.bonusChance)
              ? '<div class="bonus-item empty">No bonuses yet. Keep leveling!</div>'
              : ''}
          </div>
        </div>
        <div class="detail-milestones">
          <h4>Milestone Progress</h4>
          <div class="milestone-list">
            ${this._renderMilestones(this.selectedProficiency, prof.level || 0)}
          </div>
        </div>
      </div>
    `;
  }

  _renderRecipeList() {
    const list = document.getElementById('proficiency-recipe-list');
    if (!list) return;

    const select = document.getElementById('recipe-proficiency-select');
    const profType = select ? select.value : this.proficiencyTypes[0].id;

    const recipes = this._getRecipesForProficiency(profType);

    if (recipes.length === 0) {
      list.innerHTML = '<div class="empty-state">No recipes available for this proficiency</div>';
      return;
    }

    const playerProfLevel = this.proficiencies[profType]?.level || 0;

    list.innerHTML = recipes.map(recipe => {
      const canCraft = playerProfLevel >= (recipe.requiredLevel || 0);

      return `
        <div class="proficiency-recipe-item ${canCraft ? 'available' : 'locked'}">
          <div class="recipe-icon">${recipe.icon || '\U0001F4DC'}</div>
          <div class="recipe-info">
            <div class="recipe-name">${this._escapeHtml(recipe.name)}</div>
            <div class="recipe-meta">
              <span class="recipe-req-level">Requires Lv.${recipe.requiredLevel || 1}</span>
              ${canCraft ? '<span class="recipe-available">\u2714 Available</span>' : '<span class="recipe-locked">\u{1F512} Locked</span>'}
            </div>
            ${recipe.ingredients ? `
              <div class="recipe-ingredients">
                ${Object.entries(recipe.ingredients).map(([ing, count]) => `
                  <span class="recipe-ingredient">${this._escapeHtml(ing)} x${count}</span>
                `).join('')}
              </div>
            ` : ''}
            ${recipe.output ? `<div class="recipe-output">Output: ${this._escapeHtml(recipe.output)}</div>` : ''}
          </div>
          ${canCraft && recipe.action ? `
            <button class="btn btn-small btn-craft" data-recipe-id="${recipe.id}">Craft</button>
          ` : ''}
        </div>
      `;
    }).join('');

    list.querySelectorAll('.btn-craft').forEach(btn => {
      btn.addEventListener('click', () => {
        const recipeId = btn.dataset.recipeId;
        this._craftRecipe(profType, recipeId);
      });
    });
  }

  _renderToolDisplay() {
    const list = document.getElementById('proficiency-tool-list');
    if (!list) return;

    const select = document.getElementById('tool-proficiency-select');
    const profType = select ? select.value : this.proficiencyTypes[0].id;

    const tools = this._getToolsForProficiency(profType);

    if (tools.length === 0) {
      list.innerHTML = '<div class="empty-state">No tools available for this proficiency</div>';
      return;
    }

    const equippedTool = this.proficiencies[profType]?.equippedTool;

    list.innerHTML = tools.map(tool => {
      const isEquipped = equippedTool && equippedTool.id === tool.id;
      const durabilityPct = tool.maxDurability > 0 ? (tool.durability / tool.maxDurability) * 100 : 100;

      return `
        <div class="proficiency-tool-item ${isEquipped ? 'equipped' : ''}">
          <div class="tool-icon">${tool.icon || '\U0001F527'}</div>
          <div class="tool-info">
            <div class="tool-name">${this._escapeHtml(tool.name)}</div>
            <div class="tool-meta">
              <span class="tool-tier">Tier ${tool.tier || 1}</span>
              <span class="tool-durability">${tool.durability || 0} / ${tool.maxDurability || 100}</span>
            </div>
            <div class="tool-durability-bar">
              <div class="tool-durability-fill" style="width: ${durabilityPct}%"></div>
            </div>
            ${tool.bonuses ? `
              <div class="tool-bonuses">
                ${Object.entries(tool.bonuses).map(([key, val]) => `
                  <span class="tool-bonus">+${val} ${this._formatStatName(key)}</span>
                `).join('')}
              </div>
            ` : ''}
          </div>
          ${isEquipped
            ? '<span class="tool-equipped-badge">Equipped</span>'
            : `<button class="btn btn-small btn-equip-tool" data-tool-id="${tool.id}" data-proficiency="${profType}">Equip</button>`
          }
        </div>
      `;
    }).join('');

    list.querySelectorAll('.btn-equip-tool').forEach(btn => {
      btn.addEventListener('click', () => {
        const toolId = btn.dataset.toolId;
        const proficiency = btn.dataset.proficiency;
        const tool = tools.find(t => t.id === toolId);
        if (tool) this.equipTool(proficiency, tool);
      });
    });
  }

  updateProficiency(type, data) {
    this.proficiencies[type] = { ...this.proficiencies[type], ...data };
    this.render();
  }

  async equipTool(proficiencyType, toolItem) {
    if (!toolItem) return;

    try {
      const response = await window.GameAPI.equipProficiencyTool(proficiencyType, toolItem.id);
      if (response && response.success) {
        if (!this.proficiencies[proficiencyType]) {
          this.proficiencies[proficiencyType] = {};
        }
        this.proficiencies[proficiencyType].equippedTool = toolItem;
        this.render();
        if (window.NotificationManager) {
          window.NotificationManager.show(`Equipped ${toolItem.name}`, 'success');
        }
      }
    } catch (err) {
      console.error('[ProficiencyUI] Failed to equip tool:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to equip tool', 'error');
      }
    }
  }

  getProficiencyBonus(type, level) {
    const bonus = {
      yieldBonus: 0,
      hasSense: false,
      hasAdvanced: false,
      guaranteedBonus: false,
      bonusChance: 0
    };

    if (level >= 10) bonus.yieldBonus += 10;
    if (level >= 25) bonus.hasSense = true;
    if (level >= 50) {
      bonus.yieldBonus += 15;
      bonus.bonusChance = 10;
    }
    if (level >= 75) bonus.hasAdvanced = true;
    if (level >= 100) {
      bonus.yieldBonus += 15;
      bonus.guaranteedBonus = true;
    }

    return bonus;
  }

  _getBonusLabel(type, level) {
    if (level >= 100) return 'Master';
    if (level >= 75) return 'Expert';
    if (level >= 50) return 'Skilled';
    if (level >= 25) return 'Apprentice';
    if (level >= 10) return 'Novice';
    return 'Beginner';
  }

  _renderMilestones(profType, level) {
    const milestones = [
      { level: 10, label: 'Novice: +10% Yield', reached: level >= 10 },
      { level: 25, label: 'Sense Ability Unlocked', reached: level >= 25 },
      { level: 50, label: 'Skilled: +25% Yield, +10% Bonus', reached: level >= 50 },
      { level: 75, label: 'Expert: Advanced Ability', reached: level >= 75 },
      { level: 100, label: 'Master: +50% Yield, Guaranteed Bonus', reached: level >= 100 }
    ];

    return milestones.map(m => `
      <div class="milestone-item ${m.reached ? 'reached' : 'unreached'}">
        <span class="milestone-status">${m.reached ? '\u2714' : '\u25CB'}</span>
        <span class="milestone-label">Lv.${m.level}: ${m.label}</span>
      </div>
    `).join('');
  }

  _getRecipesForProficiency(profType) {
    const allRecipes = window.GameState?.proficiencyRecipes?.[profType] || [];
    return allRecipes;
  }

  _getToolsForProficiency(profType) {
    const allTools = window.GameState?.proficiencyTools?.[profType] || [];
    return allTools;
  }

  async _craftRecipe(profType, recipeId) {
    try {
      const response = await window.GameAPI.craftProficiencyRecipe(profType, recipeId);
      if (response && response.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show('Crafting successful!', 'success');
        }
      }
    } catch (err) {
      console.error('[ProficiencyUI] Failed to craft recipe:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to craft recipe', 'error');
      }
    }
  }

  _updateTabVisibility() {
    const overviewSection = document.getElementById('proficiency-overview-section');
    const recipesSection = document.getElementById('proficiency-recipes-section');
    const toolsSection = document.getElementById('proficiency-tools-section');

    if (overviewSection) overviewSection.classList.toggle('hidden', this.activeTab !== 'overview');
    if (recipesSection) recipesSection.classList.toggle('hidden', this.activeTab !== 'recipes');
    if (toolsSection) toolsSection.classList.toggle('hidden', this.activeTab !== 'tools');
  }

  async _loadProficiencyData() {
    try {
      const response = await window.GameAPI.getProficiencies();
      if (response && response.success) {
        this.proficiencies = response.proficiencies || {};
        this.render();
      }
    } catch (err) {
      console.error('[ProficiencyUI] Failed to load proficiencies:', err);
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
  window.PanelManager.register('proficiency', ProficiencyUI);
}

window.ProficiencyUI = window.ProficiencyUI || new ProficiencyUI();
