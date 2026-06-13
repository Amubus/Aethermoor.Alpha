/**
 * Aethermoor - Pet UI System
 * Pet panel with stats, skills, loyalty, feeding, equipment, and training.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class PetUI {
  constructor() {
    this.pet = null;
    this.activeTab = 'stats';
    this.foodItems = [];
    this.trainingOptions = [];
    this.container = null;
    this._boundHandlers = {};
  }

  init() {
    this.container = document.getElementById('pet-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'pet-panel';
      this.container.className = 'panel pet-panel';
      document.body.appendChild(this.container);
    }

    this._buildTabs();
    this._buildStatsView();
    this._buildSkillsView();
    this._buildEquipmentView();
    this._buildTrainingView();
    this._bindEvents();
    this._loadPetData();
  }

  _buildTabs() {
    const tabsContainer = document.createElement('div');
    tabsContainer.className = 'pet-tabs';
    tabsContainer.innerHTML = `
      <button class="tab-btn active" data-tab="stats">Stats</button>
      <button class="tab-btn" data-tab="skills">Skills</button>
      <button class="tab-btn" data-tab="equipment">Equipment</button>
      <button class="tab-btn" data-tab="training">Training</button>
    `;
    this.container.appendChild(tabsContainer);
  }

  _buildStatsView() {
    const section = document.createElement('div');
    section.id = 'pet-stats-view';
    section.className = 'pet-view-section';
    section.innerHTML = `
      <div class="pet-header">
        <div class="pet-portrait-container">
          <div id="pet-portrait" class="pet-portrait"></div>
          <span id="pet-summoned-indicator" class="pet-summoned-indicator hidden">Summoned</span>
        </div>
        <div class="pet-info-header">
          <div class="pet-name-row">
            <h3 id="pet-name-display">No Pet</h3>
            <button id="pet-rename-btn" class="btn btn-small btn-ghost" title="Rename Pet">\u270E</button>
          </div>
          <div class="pet-type-level">
            <span id="pet-type-display" class="pet-type"></span>
            <span id="pet-level-display" class="pet-level"></span>
          </div>
        </div>
      </div>
      <div id="pet-xp-section" class="pet-xp-section hidden">
        <div class="xp-bar-container">
          <div class="xp-label">
            <span id="pet-xp-text">0 / 0 XP</span>
          </div>
          <div class="xp-bar">
            <div id="pet-xp-fill" class="xp-fill" style="width: 0%"></div>
          </div>
        </div>
      </div>
      <div id="pet-loyalty-section" class="pet-loyalty-section hidden">
        <div class="loyalty-bar-container">
          <div class="loyalty-label">
            <span>Loyalty</span>
            <span id="pet-loyalty-text">0%</span>
            <span id="pet-loyalty-effectiveness" class="loyalty-effectiveness"></span>
          </div>
          <div class="loyalty-bar">
            <div id="pet-loyalty-fill" class="loyalty-fill" style="width: 0%"></div>
          </div>
        </div>
      </div>
      <div id="pet-stats-grid" class="pet-stats-grid"></div>
      <div class="pet-actions">
        <button id="pet-summon-btn" class="btn btn-primary">Summon</button>
        <button id="pet-dismiss-btn" class="btn btn-secondary hidden">Dismiss</button>
      </div>
      <div class="pet-feeding-section">
        <h4>Feed Pet</h4>
        <div id="pet-food-list" class="pet-food-list"></div>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildSkillsView() {
    const section = document.createElement('div');
    section.id = 'pet-skills-view';
    section.className = 'pet-view-section hidden';
    section.innerHTML = `
      <h3>Pet Skills</h3>
      <p class="pet-skills-description">Equip skill gems to enhance your pet's abilities. Your pet has 3 skill slots.</p>
      <div id="pet-skill-slots" class="pet-skill-slots">
        <div class="pet-skill-slot" data-slot="0">
          <span class="slot-label">Slot 1</span>
          <div class="slot-content empty">
            <span class="slot-placeholder">Empty</span>
          </div>
        </div>
        <div class="pet-skill-slot" data-slot="1">
          <span class="slot-label">Slot 2</span>
          <div class="slot-content empty">
            <span class="slot-placeholder">Empty</span>
          </div>
        </div>
        <div class="pet-skill-slot" data-slot="2">
          <span class="slot-label">Slot 3</span>
          <div class="slot-content empty">
            <span class="slot-placeholder">Empty</span>
          </div>
        </div>
      </div>
      <h4>Available Skills</h4>
      <div id="pet-available-skills" class="pet-available-skills"></div>
    `;
    this.container.appendChild(section);
  }

  _buildEquipmentView() {
    const section = document.createElement('div');
    section.id = 'pet-equipment-view';
    section.className = 'pet-view-section hidden';
    section.innerHTML = `
      <h3>Pet Equipment</h3>
      <p class="pet-equipment-description">Equip items to boost your pet's stats. Your pet has 2 equipment slots.</p>
      <div id="pet-equipment-slots" class="pet-equipment-slots">
        <div class="pet-equip-slot" data-slot="accessory">
          <span class="slot-label">Accessory</span>
          <div class="slot-content empty">
            <span class="slot-placeholder">Empty</span>
          </div>
        </div>
        <div class="pet-equip-slot" data-slot="armor">
          <span class="slot-label">Armor</span>
          <div class="slot-content empty">
            <span class="slot-placeholder">Empty</span>
          </div>
        </div>
      </div>
      <h4>Available Equipment</h4>
      <div id="pet-available-equipment" class="pet-available-equipment"></div>
    `;
    this.container.appendChild(section);
  }

  _buildTrainingView() {
    const section = document.createElement('div');
    section.id = 'pet-training-view';
    section.className = 'pet-view-section hidden';
    section.innerHTML = `
      <h3>Pet Training</h3>
      <p class="pet-training-description">Train your pet to learn new skills and improve its abilities.</p>
      <div id="pet-training-options" class="pet-training-options"></div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    this.container.querySelectorAll('.pet-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        this.container.querySelectorAll('.pet-tabs .tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._updateTabVisibility();
        this.render();
      });
    });

    const summonBtn = document.getElementById('pet-summon-btn');
    if (summonBtn) summonBtn.addEventListener('click', () => this.summonPet());

    const dismissBtn = document.getElementById('pet-dismiss-btn');
    if (dismissBtn) dismissBtn.addEventListener('click', () => this.dismissPet());

    const renameBtn = document.getElementById('pet-rename-btn');
    if (renameBtn) renameBtn.addEventListener('click', () => this._promptRename());
  }

  render() {
    if (!this.pet) {
      this._renderNoPetState();
      return;
    }

    if (this.activeTab === 'stats') {
      this._renderStatsView();
    } else if (this.activeTab === 'skills') {
      this._renderSkillsView();
    } else if (this.activeTab === 'equipment') {
      this._renderEquipmentView();
    } else if (this.activeTab === 'training') {
      this._renderTrainingView();
    }
  }

  _renderNoPetState() {
    const nameDisplay = document.getElementById('pet-name-display');
    if (nameDisplay) nameDisplay.textContent = 'No Pet';

    const statsGrid = document.getElementById('pet-stats-grid');
    if (statsGrid) statsGrid.innerHTML = '<div class="empty-state">You do not have a pet. Visit a Pet Trainer to get one.</div>';

    const foodList = document.getElementById('pet-food-list');
    if (foodList) foodList.innerHTML = '';

    const summonBtn = document.getElementById('pet-summon-btn');
    if (summonBtn) summonBtn.disabled = true;
  }

  _renderStatsView() {
    const pet = this.pet;
    const nameDisplay = document.getElementById('pet-name-display');
    const typeDisplay = document.getElementById('pet-type-display');
    const levelDisplay = document.getElementById('pet-level-display');
    const portrait = document.getElementById('pet-portrait');
    const summonedIndicator = document.getElementById('pet-summoned-indicator');

    if (nameDisplay) nameDisplay.textContent = pet.name || 'Unnamed Pet';
    if (typeDisplay) typeDisplay.textContent = pet.type || 'Unknown';
    if (levelDisplay) levelDisplay.textContent = `Level ${pet.level || 1}`;
    if (portrait) portrait.style.backgroundImage = pet.portraitUrl ? `url(${pet.portraitUrl})` : '';
    if (summonedIndicator) {
      summonedIndicator.classList.toggle('hidden', !pet.isSummoned);
    }

    const xpSection = document.getElementById('pet-xp-section');
    const xpFill = document.getElementById('pet-xp-fill');
    const xpText = document.getElementById('pet-xp-text');

    if (xpSection) xpSection.classList.remove('hidden');
    if (pet.xp !== undefined && pet.xpToNext !== undefined) {
      const pct = Math.min(100, (pet.xp / pet.xpToNext) * 100);
      if (xpFill) xpFill.style.width = `${pct}%`;
      if (xpText) xpText.textContent = `${pet.xp} / ${pet.xpToNext} XP`;
    }

    const loyaltySection = document.getElementById('pet-loyalty-section');
    const loyaltyFill = document.getElementById('pet-loyalty-fill');
    const loyaltyText = document.getElementById('pet-loyalty-text');
    const loyaltyEffectiveness = document.getElementById('pet-loyalty-effectiveness');

    if (loyaltySection) loyaltySection.classList.remove('hidden');
    if (pet.loyalty !== undefined) {
      const loyaltyPct = Math.min(100, Math.max(0, pet.loyalty));
      if (loyaltyFill) loyaltyFill.style.width = `${loyaltyPct}%`;
      if (loyaltyText) loyaltyText.textContent = `${loyaltyPct}%`;
      if (loyaltyEffectiveness) {
        const effectiveness = this._calculateLoyaltyEffectiveness(loyaltyPct);
        loyaltyEffectiveness.textContent = `(${effectiveness}% effectiveness)`;
      }

      if (loyaltyFill) {
        loyaltyFill.classList.remove('loyalty-low', 'loyalty-medium', 'loyalty-high');
        if (loyaltyPct < 30) loyaltyFill.classList.add('loyalty-low');
        else if (loyaltyPct < 70) loyaltyFill.classList.add('loyalty-medium');
        else loyaltyFill.classList.add('loyalty-high');
      }
    }

    const statsGrid = document.getElementById('pet-stats-grid');
    if (statsGrid && pet.stats) {
      statsGrid.innerHTML = Object.entries(pet.stats).map(([key, value]) => `
        <div class="pet-stat">
          <span class="stat-name">${this._formatStatName(key)}</span>
          <span class="stat-value">${value}</span>
        </div>
      `).join('');
    }

    const summonBtn = document.getElementById('pet-summon-btn');
    const dismissBtn = document.getElementById('pet-dismiss-btn');
    if (summonBtn) summonBtn.classList.toggle('hidden', pet.isSummoned);
    if (dismissBtn) dismissBtn.classList.toggle('hidden', !pet.isSummoned);

    this._renderFoodList();
  }

  _renderFoodList() {
    const foodList = document.getElementById('pet-food-list');
    if (!foodList) return;

    const foods = this.foodItems.length > 0
      ? this.foodItems
      : (window.GameState?.inventory?.getPetFoodItems?.() || []);

    if (foods.length === 0) {
      foodList.innerHTML = '<div class="empty-state">No pet food in inventory</div>';
      return;
    }

    foodList.innerHTML = foods.map(food => `
      <div class="pet-food-item" data-food-id="${food.id}">
        <span class="food-icon">${food.icon || '\U0001F356'}</span>
        <span class="food-name">${this._escapeHtml(food.name)}</span>
        <span class="food-loyalty">+${food.loyaltyValue || 5} Loyalty</span>
        <span class="food-qty">x${food.quantity || 1}</span>
        <button class="btn btn-small btn-feed" data-food-id="${food.id}">Feed</button>
      </div>
    `).join('');

    foodList.querySelectorAll('.btn-feed').forEach(btn => {
      btn.addEventListener('click', () => {
        const foodId = btn.dataset.foodId;
        const food = foods.find(f => f.id === foodId);
        if (food) this.feedPet(food);
      });
    });
  }

  _renderSkillsView() {
    const skillSlots = document.getElementById('pet-skill-slots');
    const availableSkills = document.getElementById('pet-available-skills');

    if (skillSlots && this.pet && this.pet.skills) {
      const slots = skillSlots.querySelectorAll('.pet-skill-slot');
      slots.forEach((slot, index) => {
        const skill = this.pet.skills[index];
        const content = slot.querySelector('.slot-content');
        if (skill) {
          content.classList.remove('empty');
          content.innerHTML = `
            <span class="skill-gem-icon" style="background-color: ${skill.color || '#4a9eff'}">${skill.icon || '\U0001F48E'}</span>
            <span class="skill-name">${this._escapeHtml(skill.name)}</span>
            <button class="btn btn-small btn-unequip-skill" data-slot="${index}">Unequip</button>
          `;
          if (window.TooltipManager) {
            window.TooltipManager.attach(content, `<strong>${this._escapeHtml(skill.name)}</strong><br>${this._escapeHtml(skill.description || '')}`);
          }
        } else {
          content.classList.add('empty');
          content.innerHTML = '<span class="slot-placeholder">Empty</span>';
        }
      });

      skillSlots.querySelectorAll('.btn-unequip-skill').forEach(btn => {
        btn.addEventListener('click', () => {
          const slotIndex = parseInt(btn.dataset.slot, 10);
          this._unequipSkill(slotIndex);
        });
      });
    }

    if (availableSkills) {
      const allSkills = this.trainingOptions.length > 0
        ? this.trainingOptions
        : (window.GameState?.petSkills || []);

      const equippedSkillIds = (this.pet?.skills || []).filter(Boolean).map(s => s.id);
      const available = allSkills.filter(s => !equippedSkillIds.includes(s.id));

      if (available.length === 0) {
        availableSkills.innerHTML = '<div class="empty-state">No additional skills available</div>';
      } else {
        availableSkills.innerHTML = available.map(skill => `
          <div class="pet-skill-item" data-skill-id="${skill.id}">
            <span class="skill-gem-icon" style="background-color: ${skill.color || '#4a9eff'}">${skill.icon || '\U0001F48E'}</span>
            <span class="skill-name">${this._escapeHtml(skill.name)}</span>
            <span class="skill-desc">${this._escapeHtml(skill.description || '')}</span>
            <button class="btn btn-small btn-equip-skill" data-skill-id="${skill.id}">Equip</button>
          </div>
        `).join('');

        availableSkills.querySelectorAll('.btn-equip-skill').forEach(btn => {
          btn.addEventListener('click', () => {
            const skillId = btn.dataset.skillId;
            this._equipSkillToFirstEmptySlot(skillId);
          });
        });
      }
    }
  }

  _renderEquipmentView() {
    const equipSlots = document.getElementById('pet-equipment-slots');
    const availableEquipment = document.getElementById('pet-available-equipment');

    if (equipSlots && this.pet && this.pet.equipment) {
      const slots = equipSlots.querySelectorAll('.pet-equip-slot');
      slots.forEach(slot => {
        const slotType = slot.dataset.slot;
        const item = this.pet.equipment[slotType];
        const content = slot.querySelector('.slot-content');
        if (item) {
          content.classList.remove('empty');
          content.innerHTML = `
            <span class="equip-icon">${this._getItemIcon(item)}</span>
            <span class="equip-name">${this._escapeHtml(item.name)}</span>
            <button class="btn btn-small btn-unequip-item" data-slot="${slotType}">Unequip</button>
          `;
          if (window.TooltipManager) {
            window.TooltipManager.attach(content, this._getItemTooltip(item));
          }
        } else {
          content.classList.add('empty');
          content.innerHTML = '<span class="slot-placeholder">Empty</span>';
        }
      });

      equipSlots.querySelectorAll('.btn-unequip-item').forEach(btn => {
        btn.addEventListener('click', () => {
          this.equipPetItem(btn.dataset.slot, null);
        });
      });
    }

    if (availableEquipment) {
      const allPetItems = window.GameState?.inventory?.getPetEquipment?.() || [];
      const equippedItemIds = Object.values(this.pet?.equipment || {}).filter(Boolean).map(i => i.id);
      const available = allPetItems.filter(item => !equippedItemIds.includes(item.id));

      if (available.length === 0) {
        availableEquipment.innerHTML = '<div class="empty-state">No pet equipment in inventory</div>';
      } else {
        availableEquipment.innerHTML = available.map(item => `
          <div class="pet-equip-item" data-item-id="${item.id}">
            <span class="equip-icon">${this._getItemIcon(item)}</span>
            <span class="equip-name">${this._escapeHtml(item.name)}</span>
            <span class="equip-slot">${this._escapeHtml(item.slot)}</span>
            <button class="btn btn-small btn-equip-item" data-item-id="${item.id}" data-slot="${item.slot}">Equip</button>
          </div>
        `).join('');

        availableEquipment.querySelectorAll('.btn-equip-item').forEach(btn => {
          btn.addEventListener('click', () => {
            const itemId = btn.dataset.itemId;
            const slot = btn.dataset.slot;
            const item = available.find(i => i.id === itemId);
            if (item) this.equipPetItem(slot, item);
          });
        });
      }
    }
  }

  _renderTrainingView() {
    const trainingOptions = document.getElementById('pet-training-options');
    if (!trainingOptions) return;

    const options = this.trainingOptions.length > 0
      ? this.trainingOptions
      : (window.GameState?.petTrainingOptions || []);

    if (options.length === 0) {
      trainingOptions.innerHTML = '<div class="empty-state">No training options available</div>';
      return;
    }

    trainingOptions.innerHTML = options.map(option => `
      <div class="pet-training-item" data-training-id="${option.id}">
        <div class="training-info">
          <span class="training-name">${this._escapeHtml(option.name)}</span>
          <span class="training-desc">${this._escapeHtml(option.description || '')}</span>
          ${option.cost ? `<span class="training-cost">Cost: ${option.cost}</span>` : ''}
          ${option.requiredLevel ? `<span class="training-req">Requires Pet Lv.${option.requiredLevel}</span>` : ''}
        </div>
        <button class="btn btn-small btn-train" data-training-id="${option.id}"
          ${this.pet && option.requiredLevel && this.pet.level < option.requiredLevel ? 'disabled' : ''}>
          Train
        </button>
      </div>
    `).join('');

    trainingOptions.querySelectorAll('.btn-train').forEach(btn => {
      btn.addEventListener('click', () => {
        const trainingId = btn.dataset.trainingId;
        this.trainPet(trainingId);
      });
    });
  }

  async feedPet(foodItem) {
    if (!this.pet) {
      if (window.NotificationManager) window.NotificationManager.show('You do not have a pet', 'error');
      return;
    }

    try {
      const response = await window.GameAPI.feedPet(this.pet.id, foodItem.id);
      if (response && response.success) {
        this.pet.loyalty = Math.min(100, (this.pet.loyalty || 0) + (foodItem.loyaltyValue || 5));
        if (window.NotificationManager) {
          window.NotificationManager.show(`Fed ${this.pet.name}. Loyalty increased!`, 'success');
        }
        this._showLoyaltyAnimation();
        this.render();
      }
    } catch (err) {
      console.error('[PetUI] Failed to feed pet:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to feed pet', 'error');
      }
    }
  }

  async trainPet(skillId) {
    if (!this.pet) return;

    try {
      const response = await window.GameAPI.trainPet(this.pet.id, skillId);
      if (response && response.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show(`${this.pet.name} learned a new skill!`, 'success');
        }
        if (response.pet) {
          this.pet = response.pet;
        }
        this.render();
      }
    } catch (err) {
      console.error('[PetUI] Failed to train pet:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to train pet', 'error');
      }
    }
  }

  async equipPetItem(slot, item) {
    if (!this.pet) return;

    try {
      const response = await window.GameAPI.equipPetItem(this.pet.id, slot, item ? item.id : null);
      if (response && response.success) {
        if (item) {
          if (!this.pet.equipment) this.pet.equipment = {};
          this.pet.equipment[slot] = item;
        } else {
          if (this.pet.equipment) delete this.pet.equipment[slot];
        }
        if (window.NotificationManager) {
          window.NotificationManager.show(item ? `Equipped ${item.name}` : `Unequipped ${slot}`, 'success');
        }
        this.render();
      }
    } catch (err) {
      console.error('[PetUI] Failed to equip pet item:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to equip pet item', 'error');
      }
    }
  }

  async summonPet() {
    if (!this.pet) return;

    try {
      const response = await window.GameAPI.summonPet(this.pet.id);
      if (response && response.success) {
        this.pet.isSummoned = true;
        if (window.NotificationManager) {
          window.NotificationManager.show(`${this.pet.name} has been summoned!`, 'success');
        }
        this.render();
      }
    } catch (err) {
      console.error('[PetUI] Failed to summon pet:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to summon pet', 'error');
      }
    }
  }

  async dismissPet() {
    if (!this.pet) return;

    try {
      const response = await window.GameAPI.dismissPet(this.pet.id);
      if (response && response.success) {
        this.pet.isSummoned = false;
        if (window.NotificationManager) {
          window.NotificationManager.show(`${this.pet.name} has been dismissed`, 'success');
        }
        this.render();
      }
    } catch (err) {
      console.error('[PetUI] Failed to dismiss pet:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to dismiss pet', 'error');
      }
    }
  }

  async renamePet(newName) {
    if (!this.pet) return;

    const name = newName.trim();
    if (!name) {
      if (window.NotificationManager) window.NotificationManager.show('Name cannot be empty', 'error');
      return;
    }

    if (name.length > 20) {
      if (window.NotificationManager) window.NotificationManager.show('Name is too long (max 20 characters)', 'error');
      return;
    }

    try {
      const response = await window.GameAPI.renamePet(this.pet.id, name);
      if (response && response.success) {
        this.pet.name = name;
        if (window.NotificationManager) {
          window.NotificationManager.show(`Pet renamed to ${name}`, 'success');
        }
        this.render();
      }
    } catch (err) {
      console.error('[PetUI] Failed to rename pet:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to rename pet', 'error');
      }
    }
  }

  _promptRename() {
    const currentName = this.pet?.name || '';
    const newName = prompt('Enter new pet name:', currentName);
    if (newName !== null) {
      this.renamePet(newName);
    }
  }

  _equipSkillToFirstEmptySlot(skillId) {
    if (!this.pet) return;
    if (!this.pet.skills) this.pet.skills = [null, null, null];

    const emptyIndex = this.pet.skills.findIndex(s => s === null || s === undefined);
    if (emptyIndex === -1) {
      if (window.NotificationManager) {
        window.NotificationManager.show('All skill slots are full', 'error');
      }
      return;
    }

    const skill = this.trainingOptions.find(s => s.id === skillId)
      || (window.GameState?.petSkills || []).find(s => s.id === skillId);

    if (!skill) return;

    this.pet.skills[emptyIndex] = skill;
    this.render();
  }

  _unequipSkill(slotIndex) {
    if (!this.pet || !this.pet.skills) return;
    this.pet.skills[slotIndex] = null;
    this.render();
  }

  _showLoyaltyAnimation() {
    const loyaltyFill = document.getElementById('pet-loyalty-fill');
    if (!loyaltyFill) return;

    loyaltyFill.classList.add('loyalty-increase');
    setTimeout(() => loyaltyFill.classList.remove('loyalty-increase'), 1000);
  }

  _calculateLoyaltyEffectiveness(loyalty) {
    if (loyalty >= 90) return 100;
    if (loyalty >= 70) return 85;
    if (loyalty >= 50) return 65;
    if (loyalty >= 30) return 40;
    return 20;
  }

  _updateTabVisibility() {
    const views = this.container.querySelectorAll('.pet-view-section');
    views.forEach(view => {
      const viewId = view.id;
      const tabName = viewId.replace('pet-', '').replace('-view', '');
      view.classList.toggle('hidden', tabName !== this.activeTab);
    });
  }

  async _loadPetData() {
    try {
      const response = await window.GameAPI.getPetData();
      if (response && response.success) {
        this.pet = response.pet || null;
        this.foodItems = response.foodItems || [];
        this.trainingOptions = response.trainingOptions || [];
        this.render();
      }
    } catch (err) {
      console.error('[PetUI] Failed to load pet data:', err);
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

  _getItemIcon(item) {
    if (item.icon) return item.icon;
    return '\U0001F48E';
  }

  _getItemTooltip(item) {
    let tooltip = `<strong>${this._escapeHtml(item.name)}</strong>`;
    if (item.rarity) tooltip += `<br><span class="rarity-${item.rarity}">${item.rarity}</span>`;
    if (item.stats) {
      Object.entries(item.stats).forEach(([key, val]) => {
        tooltip += `<br>+${val} ${this._formatStatName(key)}`;
      });
    }
    return tooltip;
  }
}

if (window.PanelManager) {
  window.PanelManager.register('pet', PetUI);
}

window.PetUI = window.PetUI || new PetUI();
