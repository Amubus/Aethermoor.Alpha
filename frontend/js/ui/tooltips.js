/**
 * Aethermoor - Rich Tooltip System (Phase 3)
 *
 * Comprehensive tooltip manager for items, skills, monsters, nodes, vendors,
 * and gathering nodes. Supports comparison tooltips, viewport boundary checks,
 * and mouse-follow behavior.
 *
 * Dependencies: window.GameState, window.GameAPI, window.TooltipManager
 */
class TooltipManager {
  constructor() {
    this.element = null;
    this.currentTooltip = null;
    this.isVisible = false;
    this.followMouse = true;
    this.offsetX = 15;
    this.offsetY = 15;
    this.maxWidth = 350;
    this.delay = 0;
    this.timer = null;
    this.boundMouseMove = null;
    this.boundMouseOut = null;
    this.activeHoverTarget = null;
    this.tooltipQueue = [];
    this.isProcessing = false;
  }

  /**
   * Initialize tooltip element, bind mouse move and global mouse out events
   */
  init() {
    if (this.element) return;

    this.element = document.createElement('div');
    this.element.id = 'game-tooltip';
    this.element.className = 'game-tooltip hidden';
    this.element.style.cssText = `
      position: fixed;
      z-index: 10000;
      pointer-events: none;
      max-width: ${this.maxWidth}px;
      background: rgba(20, 18, 25, 0.95);
      border: 1px solid rgba(200, 168, 78, 0.4);
      border-radius: 4px;
      padding: 10px 14px;
      color: #e0d0f0;
      font-size: 13px;
      line-height: 1.5;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.6);
      transition: opacity 0.1s ease;
      backdrop-filter: blur(8px);
    `;
    document.body.appendChild(this.element);

    this.boundMouseMove = (e) => this._onMouseMove(e);
    this.boundMouseOut = (e) => this._onMouseOut(e);

    document.addEventListener('mousemove', this.boundMouseMove);
    document.addEventListener('mouseout', this.boundMouseOut);

    console.log('[TooltipManager] Initialized');
  }

  /**
   * Show a tooltip of the given type with data at position (x, y)
   *
   * @param {string} type - Tooltip type: 'item', 'skill', 'monster', 'node', 'vendor', 'gathering'
   * @param {object} data - Data object specific to the tooltip type
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  show(type, data, x, y) {
    if (!this.element) this.init();

    clearTimeout(this.timer);

    if (this.delay > 0) {
      this.timer = setTimeout(() => {
        this._buildAndShow(type, data, x, y);
      }, this.delay);
    } else {
      this._buildAndShow(type, data, x, y);
    }
  }

  /**
   * Internal: build HTML and show the tooltip
   */
  _buildAndShow(type, data, x, y) {
    let html = '';

    switch (type) {
      case 'item':
        html = this._buildItemHTML(data);
        break;
      case 'skill':
        html = this._buildSkillHTML(data);
        break;
      case 'monster':
        html = this._buildMonsterHTML(data);
        break;
      case 'node':
        html = this._buildNodeHTML(data);
        break;
      case 'vendor':
        html = this._buildVendorHTML(data);
        break;
      case 'gathering':
        html = this._buildGatheringHTML(data);
        break;
      default:
        html = this._buildCustomHTML(data);
    }

    if (!html) return;

    this.element.innerHTML = html;
    this.element.classList.remove('hidden');
    this.element.style.display = 'block';
    this.currentTooltip = { type, data };
    this.isVisible = true;

    this.position(x, y);
  }

  /**
   * Show an item tooltip with full stat details, sockets, requirements,
   * equipped comparison, and market value
   *
   * @param {object} item - Item data object
   * @param {object} equippedItem - Currently equipped item in the same slot (for comparison)
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  showItemTooltip(item, equippedItem = null, x, y) {
    if (!x || !y) {
      x = (window.event?.clientX || 0);
      y = (window.event?.clientY || 0);
    }

    const data = { ...item, equippedItem };
    this.show('item', data, x, y);
  }

  /**
   * Build the full HTML for an item tooltip
   */
  _buildItemHTML(data) {
    const { equippedItem } = data;
    let html = '';

    // Item name with rarity color
    const rarityColor = this._getRarityColor(data.rarity);
    const rarityName = this._getRarityName(data.rarity);
    html += `<div class="tt-item-name" style="color: ${rarityColor}; font-weight: bold; font-size: 15px;">${this._escapeHtml(data.name)}</div>`;
    html += `<div class="tt-item-rarity" style="color: ${rarityColor}; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">${rarityName}</div>`;

    // Item type and ilvl
    html += `<div class="tt-item-type" style="color: #888; font-size: 12px;">`;
    if (data.baseType) html += this._escapeHtml(data.baseType);
    if (data.type && data.type !== data.baseType) html += ` (${this._escapeHtml(data.type)})`;
    html += `</div>`;
    if (data.itemLevel) html += `<div class="tt-item-ilvl" style="color: #888; font-size: 11px;">Item Level: ${data.itemLevel}</div>`;

    html += `<div class="tt-divider"></div>`;

    // Implicit mods (blue text)
    if (data.implicitMods && data.implicitMods.length > 0) {
      html += `<div class="tt-mods-section">`;
      data.implicitMods.forEach(mod => {
        html += `<div class="tt-mod tt-implicit" style="color: #8888cc;">${this._formatMod(mod)}</div>`;
      });
      html += `</div><div class="tt-divider"></div>`;
    }

    // Explicit mods (colored by tier)
    if (data.explicitMods && data.explicitMods.length > 0) {
      html += `<div class="tt-mods-section">`;
      data.explicitMods.forEach(mod => {
        const tierColor = this._getModTierColor(mod.tier);
        html += `<div class="tt-mod tt-explicit" style="color: ${tierColor};">${this._formatMod(mod)}</div>`;
      });
      html += `</div><div class="tt-divider"></div>`;
    }

    // Crafted mods (blue)
    if (data.craftedMods && data.craftedMods.length > 0) {
      html += `<div class="tt-mods-section">`;
      html += `<div class="tt-mod-header" style="color: #6699cc; font-size: 11px;">Crafted Modifiers</div>`;
      data.craftedMods.forEach(mod => {
        html += `<div class="tt-mod tt-crafted" style="color: #6699cc;">${this._formatMod(mod)}</div>`;
      });
      html += `</div><div class="tt-divider"></div>`;
    }

    // Enchanted mods (purple)
    if (data.enchantedMods && data.enchantedMods.length > 0) {
      html += `<div class="tt-mods-section">`;
      html += `<div class="tt-mod-header" style="color: #cc66cc; font-size: 11px;">Enchanted Modifiers</div>`;
      data.enchantedMods.forEach(mod => {
        html += `<div class="tt-mod tt-enchanted" style="color: #cc66cc;">${this._formatMod(mod)}</div>`;
      });
      html += `</div><div class="tt-divider"></div>`;
    }

    // Sockets
    if (data.sockets && data.sockets.length > 0) {
      html += `<div class="tt-sockets">`;
      html += `<span style="color: #888; font-size: 11px;">Sockets: </span>`;
      let socketGroup = '';
      data.sockets.forEach((socket, i) => {
        if (socket.linked && i > 0) {
          html += `<span style="color: #555;">-</span>`;
        }
        const color = this._getSocketColor(socket.color);
        html += `<span class="tt-socket" style="display:inline-block; width:14px; height:14px; border-radius:50%; background:${color}; border:1px solid rgba(255,255,255,0.2); margin:0 1px;"></span>`;
      });
      html += `</div><div class="tt-divider"></div>`;
    }

    // Requirements
    if (data.requirements) {
      const reqs = data.requirements;
      const reqParts = [];
      if (reqs.level) reqParts.push(`<span style="color:#ddd;">Level ${reqs.level}</span>`);
      if (reqs.str) reqParts.push(`<span style="color:#cc6644;">Str: ${reqs.str}</span>`);
      if (reqs.dex) reqParts.push(`<span style="color:#66cc44;">Dex: ${reqs.dex}</span>`);
      if (reqs.int) reqParts.push(`<span style="color:#4466cc;">Int: ${reqs.int}</span>`);

      if (reqParts.length > 0) {
        html += `<div class="tt-requirements" style="color: #888; font-size: 12px;">`;
        html += `Requirements: ${reqParts.join(', ')}`;
        html += `</div>`;
        html += `<div class="tt-divider"></div>`;
      }
    }

    // Quality
    if (data.quality && data.quality !== 0) {
      const qColor = data.quality > 0 ? '#66cc66' : '#cc6666';
      html += `<div class="tt-quality" style="color: ${qColor}; font-size: 12px;">`;
      html += `Quality: ${data.quality > 0 ? '+' : ''}${data.quality}%`;
      html += `</div>`;
    }

    // Corrupted
    if (data.corrupted) {
      html += `<div class="tt-corrupted" style="color: #cc2222; font-size: 12px;">Corrupted</div>`;
    }

    // Equipped item comparison
    if (equippedItem) {
      html += `<div class="tt-divider"></div>`;
      html += `<div class="tt-compare-header" style="color: #888; font-size: 11px; text-transform: uppercase;">Compare with Equipped</div>`;
      html += `<div class="tt-compare-name" style="color: ${this._getRarityColor(equippedItem.rarity)}; font-size: 13px;">${this._escapeHtml(equippedItem.name)}</div>`;

      const allStatKeys = new Set();
      if (data.stats) data.stats.forEach(s => allStatKeys.add(s.name));
      if (equippedItem.stats) equippedItem.stats.forEach(s => allStatKeys.add(s.name));

      allStatKeys.forEach(statName => {
        const currentStat = data.stats?.find(s => s.name === statName);
        const equippedStat = equippedItem.stats?.find(s => s.name === statName);
        const currentVal = currentStat?.value || 0;
        const equippedVal = equippedStat?.value || 0;
        const diff = currentVal - equippedVal;

        if (diff > 0) {
          html += `<div class="tt-compare-stat" style="color: #44cc44;">+${currentVal} ${this._escapeHtml(statName)} <span style="color:#888;">(upgrade +${diff})</span></div>`;
        } else if (diff < 0) {
          html += `<div class="tt-compare-stat" style="color: #cc4444;">+${currentVal} ${this._escapeHtml(statName)} <span style="color:#888;">(downgrade ${diff})</span></div>`;
        } else {
          html += `<div class="tt-compare-stat" style="color: #aaa;">+${currentVal} ${this._escapeHtml(statName)}</div>`;
        }
      });

      html += `<div class="tt-divider"></div>`;
    }

    // Estimated market value
    if (data.estimatedValue) {
      html += `<div class="tt-value" style="color: #c8a84e; font-size: 12px;">`;
      html += `Estimated Value: ${data.estimatedValue} gold`;
      html += `</div>`;
    }

    // Flavor text
    if (data.flavorText) {
      html += `<div class="tt-divider"></div>`;
      html += `<div class="tt-flavor" style="color: #cc8844; font-style: italic; font-size: 12px;">"${this._escapeHtml(data.flavorText)}"</div>`;
    }

    return html;
  }

  /**
   * Show a skill tooltip with stats, tags, level progression, and quality bonus
   *
   * @param {object} skill - Skill data object
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  showSkillTooltip(skill, x, y) {
    if (!x || !y) {
      x = (window.event?.clientX || 0);
      y = (window.event?.clientY || 0);
    }
    this.show('skill', skill, x, y);
  }

  /**
   * Build the full HTML for a skill tooltip
   */
  _buildSkillHTML(data) {
    let html = '';

    // Skill name and level
    html += `<div class="tt-skill-name" style="color: #ffd700; font-weight: bold; font-size: 15px;">${this._escapeHtml(data.name)}</div>`;
    html += `<div class="tt-skill-type" style="color: #888; font-size: 12px;">`;
    if (data.type) html += this._escapeHtml(data.type);
    if (data.level) html += ` - Level ${data.level}`;
    html += `</div>`;

    html += `<div class="tt-divider"></div>`;

    // Description
    if (data.description) {
      html += `<div class="tt-skill-desc" style="color: #ccc; font-size: 13px; margin-bottom: 6px;">${this._escapeHtml(data.description)}</div>`;
    }

    // Stats
    html += `<div class="tt-skill-stats">`;
    if (data.manaCost !== undefined) {
      html += `<div class="tt-skill-stat" style="color: #6699ff;">Mana Cost: ${data.manaCost}</div>`;
    }
    if (data.cooldown !== undefined) {
      html += `<div class="tt-skill-stat" style="color: #ff9966;">Cooldown: ${data.cooldown}s</div>`;
    }
    if (data.castTime !== undefined) {
      html += `<div class="tt-skill-stat" style="color: #ffcc66;">Cast Time: ${data.castTime}s</div>`;
    }
    if (data.damageEffectiveness !== undefined) {
      html += `<div class="tt-skill-stat" style="color: #ff6666;">Damage Effectiveness: ${data.damageEffectiveness}%</div>`;
    }
    if (data.attackSpeed !== undefined) {
      html += `<div class="tt-skill-stat" style="color: #99cc66;">Attack Speed: ${data.attackSpeed}/s</div>`;
    }
    if (data.criticalChance !== undefined) {
      html += `<div class="tt-skill-stat" style="color: #ff66ff;">Critical Chance: ${data.criticalChance}%</div>`;
    }
    if (data.range !== undefined) {
      html += `<div class="tt-skill-stat" style="color: #66cccc;">Range: ${data.range}</div>`;
    }
    if (data.aoeRadius !== undefined) {
      html += `<div class="tt-skill-stat" style="color: #66cccc;">AoE Radius: ${data.aoeRadius}</div>`;
    }
    html += `</div>`;

    html += `<div class="tt-divider"></div>`;

    // Tags
    if (data.tags && data.tags.length > 0) {
      html += `<div class="tt-skill-tags">`;
      data.tags.forEach(tag => {
        html += `<span class="tt-tag" style="display:inline-block; background:rgba(255,255,255,0.08); padding:2px 6px; border-radius:3px; font-size:10px; margin:2px; color:#aaa;">${this._escapeHtml(tag)}</span>`;
      });
      html += `</div>`;
      html += `<div class="tt-divider"></div>`;
    }

    // Level progression
    if (data.levelProgression && data.levelProgression.next) {
      const next = data.levelProgression.next;
      html += `<div class="tt-skill-next-level" style="color: #888; font-size: 11px; text-transform: uppercase;">Next Level (${next.level})</div>`;
      if (next.manaCost) html += `<div style="color:#6699ff; font-size:12px;">Mana Cost: ${next.manaCost}</div>`;
      if (next.damage) html += `<div style="color:#ff6666; font-size:12px;">Damage: ${next.damage}</div>`;
      if (next.cooldown) html += `<div style="color:#ff9966; font-size:12px;">Cooldown: ${next.cooldown}s</div>`;
      html += `<div class="tt-divider"></div>`;
    }

    // Quality bonus
    if (data.quality && data.quality > 0) {
      html += `<div class="tt-skill-quality" style="color: #66cc66; font-size: 12px;">`;
      html += `Quality: +${data.quality}% ${this._escapeHtml(data.qualityBonus || 'bonus')}`;
      html += `</div>`;
    }

    return html;
  }

  /**
   * Show a monster tooltip with level, elite/boss status, HP, resistances, abilities, and drop hints
   *
   * @param {object} monster - Monster data object
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  showMonsterTooltip(monster, x, y) {
    if (!x || !y) {
      x = (window.event?.clientX || 0);
      y = (window.event?.clientY || 0);
    }
    this.show('monster', monster, x, y);
  }

  /**
   * Build the full HTML for a monster tooltip
   */
  _buildMonsterHTML(data) {
    let html = '';

    // Monster name with boss/elite indicator
    let nameColor = '#e0d0f0';
    let prefix = '';
    if (data.isBoss) {
      nameColor = '#a335ee';
      prefix = 'Boss - ';
    } else if (data.isElite) {
      nameColor = '#ff8c00';
      prefix = 'Elite - ';
    } else if (data.isChampion) {
      nameColor = '#4488ff';
      prefix = 'Champion - ';
    }

    html += `<div class="tt-monster-name" style="color: ${nameColor}; font-weight: bold; font-size: 15px;">${prefix}${this._escapeHtml(data.name)}</div>`;
    html += `<div class="tt-monster-level" style="color: #888; font-size: 12px;">Level ${data.level ?? '?'}</div>`;

    html += `<div class="tt-divider"></div>`;

    // HP bar
    if (data.hp !== undefined && data.maxHp !== undefined && data.maxHp > 0) {
      const hpPercent = (data.hp / data.maxHp) * 100;
      const hpColor = hpPercent > 60 ? '#44cc44' : hpPercent > 30 ? '#cccc44' : '#cc4444';
      html += `<div class="tt-monster-hp">`;
      html += `<div style="display:flex; justify-content:space-between; font-size:11px; color:#888;">`;
      html += `<span>HP</span><span>${data.hp.toLocaleString()} / ${data.maxHp.toLocaleString()}</span>`;
      html += `</div>`;
      html += `<div style="width:100%; height:6px; background:rgba(0,0,0,0.4); border-radius:3px; margin-top:3px;">`;
      html += `<div style="width:${hpPercent}%; height:100%; background:${hpColor}; border-radius:3px;"></div>`;
      html += `</div></div>`;
      html += `<div class="tt-divider"></div>`;
    }

    // Resistances
    if (data.resistances && Object.keys(data.resistances).length > 0) {
      html += `<div class="tt-monster-resistances">`;
      html += `<div style="color:#888; font-size:11px; text-transform:uppercase; margin-bottom:4px;">Resistances</div>`;
      Object.entries(data.resistances).forEach(([type, value]) => {
        let resColor;
        if (value <= 0) resColor = '#44cc44';
        else if (value < 30) resColor = '#cccc44';
        else if (value < 75) resColor = '#cc8844';
        else if (value >= 100) resColor = '#888888';
        else resColor = '#cc4444';

        const label = value >= 100 ? 'Immune' : value > 0 ? `+${value}%` : `${value}%`;
        html += `<div class="tt-resistance" style="color:${resColor}; font-size:12px;">`;
        html += `${this._escapeHtml(type)}: ${label}`;
        html += `</div>`;
      });
      html += `</div>`;
      html += `<div class="tt-divider"></div>`;
    }

    // Known abilities
    if (data.abilities && data.abilities.length > 0) {
      html += `<div class="tt-monster-abilities">`;
      html += `<div style="color:#888; font-size:11px; text-transform:uppercase; margin-bottom:4px;">Known Abilities</div>`;
      data.abilities.forEach(ability => {
        html += `<div style="color:#ffaa66; font-size:12px;">&#9658; ${this._escapeHtml(ability)}</div>`;
      });
      html += `</div>`;
      html += `<div class="tt-divider"></div>`;
    }

    // Drop hints (only if codex level is high enough)
    if (data.dropHints) {
      const codexLevel = window.GameState?.codexLevel || 0;
      if (codexLevel >= (data.requiredCodexLevel || 0)) {
        html += `<div class="tt-monster-drops">`;
        html += `<div style="color:#888; font-size:11px; text-transform:uppercase; margin-bottom:4px;">Known Drops</div>`;
        data.dropHints.forEach(drop => {
          html += `<div style="color:#c8a84e; font-size:12px;">&#9679; ${this._escapeHtml(drop)}</div>`;
        });
        html += `</div>`;
      } else {
        html += `<div style="color:#666; font-size:11px; font-style:italic;">Increase Codex level to reveal drops</div>`;
      }
    }

    return html;
  }

  /**
   * Show a passive skill tree node tooltip
   *
   * @param {object} node - Node data object
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  showNodeTooltip(node, x, y) {
    if (!x || !y) {
      x = (window.event?.clientX || 0);
      y = (window.event?.clientY || 0);
    }
    this.show('node', node, x, y);
  }

  /**
   * Build the full HTML for a passive skill tree node tooltip
   */
  _buildNodeHTML(data) {
    let html = '';

    // Node name and type
    let nameColor = '#aaa';
    let typeLabel = 'Normal';
    if (data.isKeystone) {
      nameColor = '#ff8c00';
      typeLabel = 'Keystone';
    } else if (data.isNotable) {
      nameColor = '#ffd700';
      typeLabel = 'Notable';
    } else if (data.isJewelSocket) {
      nameColor = '#cc66cc';
      typeLabel = 'Jewel Socket';
    }

    html += `<div class="tt-node-name" style="color: ${nameColor}; font-weight: bold; font-size: 14px;">${this._escapeHtml(data.name)}</div>`;
    html += `<div class="tt-node-type" style="color: ${nameColor}; font-size: 11px; text-transform: uppercase;">${typeLabel}</div>`;

    html += `<div class="tt-divider"></div>`;

    // Stats granted
    if (data.stats && data.stats.length > 0) {
      data.stats.forEach(stat => {
        html += `<div class="tt-node-stat" style="color: #ccc; font-size: 12px;">${this._formatMod(stat)}</div>`;
      });
    }

    html += `<div class="tt-divider"></div>`;

    // Allocation status
    if (data.allocated) {
      html += `<div class="tt-node-allocated" style="color: #44cc44; font-size: 12px;">&#10004; Allocated</div>`;
    } else if (data.reachable) {
      html += `<div class="tt-node-reachable" style="color: #c8a84e; font-size: 12px;">Click to allocate (${data.pointCost || 1} point${data.pointCost !== 1 ? 's' : ''})</div>`;
    } else {
      html += `<div class="tt-node-unreachable" style="color: #666; font-size: 12px;">Not reachable</div>`;
    }

    // Jewel socket info
    if (data.isJewelSocket && data.insertedJewel) {
      html += `<div class="tt-divider"></div>`;
      html += `<div style="color:#cc66cc; font-size:11px; text-transform:uppercase;">Inserted Jewel</div>`;
      html += `<div style="color:${this._getRarityColor(data.insertedJewel.rarity)}; font-size:13px;">${this._escapeHtml(data.insertedJewel.name)}</div>`;
      if (data.insertedJewel.stats) {
        data.insertedJewel.stats.forEach(stat => {
          html += `<div style="color:#ccc; font-size:12px;">${this._formatMod(stat)}</div>`;
        });
      }
    }

    return html;
  }

  /**
   * Show a vendor tooltip with name, faction, reputation, discount, restock timer, and services
   *
   * @param {object} vendor - Vendor data object
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  showVendorTooltip(vendor, x, y) {
    if (!x || !y) {
      x = (window.event?.clientX || 0);
      y = (window.event?.clientY || 0);
    }
    this.show('vendor', vendor, x, y);
  }

  /**
   * Build the full HTML for a vendor tooltip
   */
  _buildVendorHTML(data) {
    let html = '';

    // Vendor name and type
    html += `<div class="tt-vendor-name" style="color: #c8a84e; font-weight: bold; font-size: 15px;">${this._escapeHtml(data.name)}</div>`;
    if (data.type) {
      html += `<div class="tt-vendor-type" style="color: #888; font-size: 12px;">${this._escapeHtml(data.type)}</div>`;
    }

    html += `<div class="tt-divider"></div>`;

    // Faction and reputation
    if (data.faction) {
      html += `<div class="tt-vendor-faction" style="color: #aaa; font-size: 12px;">Faction: ${this._escapeHtml(data.faction)}</div>`;
    }
    if (data.reputationTier) {
      const tierColors = { 1: '#888', 2: '#44cc44', 3: '#4488ff', 4: '#cc66cc', 5: '#ffd700' };
      const tierNames = { 1: 'Neutral', 2: 'Friendly', 3: 'Honored', 4: 'Revered', 5: 'Exalted' };
      html += `<div class="tt-vendor-rep" style="color: ${tierColors[data.reputationTier] || '#888'}; font-size: 12px;">`;
      html += `Reputation: ${tierNames[data.reputationTier] || 'Unknown'} (${data.reputationTier})`;
      html += `</div>`;
    }

    // Discount
    if (data.discount) {
      html += `<div class="tt-vendor-discount" style="color: #44cc44; font-size: 12px;">`;
      html += `Discount: -${data.discount}%`;
      html += `</div>`;
    }

    html += `<div class="tt-divider"></div>`;

    // Restock timer
    if (data.restockTimer) {
      html += `<div class="tt-vendor-restock" style="color: #888; font-size: 12px;">`;
      html += `Restock: ${data.restockTimer}`;
      html += `</div>`;
    }

    // Services
    if (data.services && data.services.length > 0) {
      html += `<div class="tt-divider"></div>`;
      html += `<div style="color:#888; font-size:11px; text-transform:uppercase; margin-bottom:4px;">Services</div>`;
      data.services.forEach(service => {
        html += `<div style="color:#ccc; font-size:12px;">&#9658; ${this._escapeHtml(service)}</div>`;
      });
    }

    return html;
  }

  /**
   * Show a gathering node tooltip with type, rarity, proficiency, yield, and respawn timer
   *
   * @param {object} node - Gathering node data object
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  showNodeGatheringTooltip(node, x, y) {
    if (!x || !y) {
      x = (window.event?.clientX || 0);
      y = (window.event?.clientY || 0);
    }
    this.show('gathering', node, x, y);
  }

  /**
   * Build the full HTML for a gathering node tooltip
   */
  _buildGatheringHTML(data) {
    let html = '';

    // Node type and rarity
    const rarityColor = this._getRarityColor(data.rarity);
    html += `<div class="tt-gather-name" style="color: ${rarityColor}; font-weight: bold; font-size: 14px;">${this._escapeHtml(data.name)}</div>`;
    html += `<div class="tt-gather-type" style="color: #888; font-size: 12px;">${this._escapeHtml(data.nodeType || 'Gathering Node')}</div>`;

    html += `<div class="tt-divider"></div>`;

    // Required proficiency
    if (data.requiredProficiency) {
      const playerProf = window.GameState?.proficiency?.[data.proficiencyType] || 0;
      const canGather = playerProf >= data.requiredProficiency;
      html += `<div class="tt-gather-prof" style="color: ${canGather ? '#44cc44' : '#cc4444'}; font-size: 12px;">`;
      html += `Required ${this._escapeHtml(data.proficiencyType || 'Proficiency')}: ${data.requiredProficiency}`;
      if (!canGather) html += ` <span style="color:#888;">(Your: ${playerProf})</span>`;
      html += `</div>`;
    }

    // Expected yield
    if (data.expectedYield) {
      html += `<div class="tt-divider"></div>`;
      html += `<div style="color:#888; font-size:11px; text-transform:uppercase;">Expected Yield</div>`;
      if (Array.isArray(data.expectedYield)) {
        data.expectedYield.forEach(yieldItem => {
          html += `<div style="color:#ccc; font-size:12px;">&#9679; ${this._escapeHtml(yieldItem.name)} x${yieldItem.min}-${yieldItem.max}</div>`;
        });
      } else {
        html += `<div style="color:#ccc; font-size:12px;">${this._escapeHtml(String(data.expectedYield))}</div>`;
      }
    }

    // Respawn timer
    if (data.respawnTimer) {
      html += `<div class="tt-divider"></div>`;
      html += `<div class="tt-gather-respawn" style="color: #888; font-size: 12px;">`;
      html += `Respawn: ${data.respawnTimer}`;
      html += `</div>`;
    }

    return html;
  }

  /**
   * Hide the tooltip element and clear the timer
   */
  hide() {
    clearTimeout(this.timer);
    if (this.element) {
      this.element.classList.add('hidden');
      this.element.style.display = 'none';
    }
    this.isVisible = false;
    this.currentTooltip = null;
    this.activeHoverTarget = null;
  }

  /**
   * Position the tooltip at (x, y) with viewport boundary checks
   * Flips to the other side if it would go off-screen
   *
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  position(x, y) {
    if (!this.element) return;

    const rect = this.element.getBoundingClientRect();
    const tooltipWidth = rect.width || this.maxWidth;
    const tooltipHeight = rect.height || 200;

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = x + this.offsetX;
    let top = y + this.offsetY;

    // Check right edge
    if (left + tooltipWidth > viewportWidth - 10) {
      left = x - tooltipWidth - this.offsetX;
    }

    // Check bottom edge
    if (top + tooltipHeight > viewportHeight - 10) {
      top = y - tooltipHeight - this.offsetY;
    }

    // Check left edge
    if (left < 10) {
      left = 10;
    }

    // Check top edge
    if (top < 10) {
      top = 10;
    }

    this.element.style.left = `${left}px`;
    this.element.style.top = `${top}px`;
  }

  /**
   * Handle mouse move event to follow cursor when followMouse is enabled
   */
  _onMouseMove(e) {
    if (!this.followMouse || !this.isVisible) return;
    this.position(e.clientX, e.clientY);
  }

  /**
   * Handle mouse out event to hide tooltip when leaving game area
   */
  _onMouseOut(e) {
    if (e.relatedTarget === null) {
      this.hide();
    }
  }

  /**
   * Get the color for a given item rarity
   */
  _getRarityColor(rarity) {
    const colors = {
      common: '#b0b0b0',
      normal: '#b0b0b0',
      magic: '#4a90d9',
      rare: '#ffd700',
      unique: '#ff8c00',
      legendary: '#a335ee',
      set: '#00ff00',
      artifact: '#ff4444'
    };
    return colors[rarity?.toLowerCase()] || '#b0b0b0';
  }

  /**
   * Get the human-readable name for a rarity
   */
  _getRarityName(rarity) {
    const names = {
      common: 'Common',
      normal: 'Normal',
      magic: 'Magic',
      rare: 'Rare',
      unique: 'Unique',
      legendary: 'Legendary',
      set: 'Set Item',
      artifact: 'Artifact'
    };
    return names[rarity?.toLowerCase()] || 'Unknown';
  }

  /**
   * Get the color for a mod tier
   */
  _getModTierColor(tier) {
    if (!tier) return '#ffffff';
    if (tier === 1) return '#ffcc00';
    if (tier === 2) return '#ffaa44';
    if (tier === 3) return '#88aaff';
    return '#ffffff';
  }

  /**
   * Get the color for a socket gem
   */
  _getSocketColor(color) {
    const colors = {
      red: '#cc3333',
      green: '#33cc33',
      blue: '#3333cc',
      white: '#cccccc',
      abyss: '#8844cc'
    };
    return colors[color?.toLowerCase()] || '#666666';
  }

  /**
   * Format a modifier object into a display string
   */
  _formatMod(mod) {
    if (typeof mod === 'string') return this._escapeHtml(mod);
    if (typeof mod === 'object') {
      const prefix = mod.value > 0 ? '+' : '';
      return `${prefix}${mod.value} ${this._escapeHtml(mod.name || mod.stat || '')}`;
    }
    return this._escapeHtml(String(mod));
  }

  /**
   * Escape HTML to prevent XSS in tooltip content
   */
  _escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
  }

  /**
   * Build a custom tooltip with arbitrary HTML
   */
  _buildCustomHTML(data) {
    if (typeof data === 'string') return data;
    if (data.html) return data.html;
    if (data.content) return data.content;
    return this._escapeHtml(JSON.stringify(data));
  }
}

window.TooltipManager = new TooltipManager();
