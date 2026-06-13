/**
 * Aethermoor - Codex UI System
 * Codex with categories, discovery levels, search, and progress tracking.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class CodexUI {
  constructor() {
    this.entries = {};
    this.activeCategory = 'all';
    this.searchTerm = '';
    this.selectedEntry = null;
    this.totalEntries = 0;
    this.discoveredEntries = 0;
    this.container = null;
    this.categories = ['all', 'bestiary', 'items', 'zones', 'npcs', 'recipes', 'mechanics', 'story', 'achievements'];
  }

  init() {
    this.container = document.getElementById('codex-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'codex-panel';
      this.container.className = 'panel codex-panel';
      document.body.appendChild(this.container);
    }

    this._buildCategoryTabs();
    this._buildEntryList();
    this._buildEntryDetail();
    this._buildProgressDisplay();
    this._buildSearchBar();
    this._bindEvents();
    this._loadCodex();
  }

  _buildCategoryTabs() {
    const tabsContainer = document.createElement('div');
    tabsContainer.className = 'codex-tabs';
    tabsContainer.innerHTML = this.categories.map(cat => `
      <button class="tab-btn ${cat === 'all' ? 'active' : ''}" data-category="${cat}">
        ${this._formatCategoryName(cat)}
        <span id="codex-count-${cat}" class="tab-count">0</span>
      </button>
    `).join('');
    this.container.appendChild(tabsContainer);
  }

  _buildEntryList() {
    const section = document.createElement('div');
    section.id = 'codex-entry-list-section';
    section.className = 'codex-entry-list-section';
    section.innerHTML = `
      <div id="codex-entry-list" class="codex-entry-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildEntryDetail() {
    const section = document.createElement('div');
    section.id = 'codex-entry-detail-section';
    section.className = 'codex-entry-detail-section hidden';
    section.innerHTML = `
      <div class="entry-detail-header">
        <button id="codex-back-btn" class="btn btn-small">&larr; Back</button>
      </div>
      <div id="codex-entry-detail" class="codex-entry-detail"></div>
    `;
    this.container.appendChild(section);
  }

  _buildProgressDisplay() {
    const section = document.createElement('div');
    section.id = 'codex-progress-section';
    section.className = 'codex-progress-section';
    section.innerHTML = `
      <div class="codex-overall-progress">
        <div class="progress-label">
          <span>Overall Discovery</span>
          <span id="codex-overall-percent">0%</span>
        </div>
        <div class="progress-bar codex-progress">
          <div id="codex-overall-fill" class="progress-fill" style="width: 0%"></div>
        </div>
        <div class="progress-text">
          <span id="codex-discovered-count">0</span> / <span id="codex-total-count">0</span> discovered
        </div>
      </div>
      <div id="codex-category-progress" class="codex-category-progress"></div>
    `;
    this.container.appendChild(section);
  }

  _buildSearchBar() {
    const section = document.createElement('div');
    section.id = 'codex-search-section';
    section.className = 'codex-search-section';
    section.innerHTML = `
      <div class="codex-search-bar">
        <input type="text" id="codex-search-input" class="form-input" placeholder="Search the codex..." />
        <button id="codex-clear-search" class="btn btn-small btn-ghost hidden">&times;</button>
      </div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    this.container.querySelectorAll('.codex-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.activeCategory = btn.dataset.category;
        this.container.querySelectorAll('.codex-tabs .tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedEntry = null;
        this._updateDetailVisibility();
        this.render();
      });
    });

    const searchInput = document.getElementById('codex-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchEntries(e.target.value);
        const clearBtn = document.getElementById('codex-clear-search');
        if (clearBtn) clearBtn.classList.toggle('hidden', !e.target.value);
      });
    }

    const clearBtn = document.getElementById('codex-clear-search');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        const searchInput = document.getElementById('codex-search-input');
        if (searchInput) searchInput.value = '';
        this.searchTerm = '';
        clearBtn.classList.add('hidden');
        this.render();
      });
    }

    const backBtn = document.getElementById('codex-back-btn');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        this.selectedEntry = null;
        this._updateDetailVisibility();
        this.render();
      });
    }
  }

  render() {
    this._renderEntryList();
    this._renderEntryDetail();
    this._renderProgressDisplay();
    this._updateCategoryCounts();
  }

  _renderEntryList() {
    const list = document.getElementById('codex-entry-list');
    if (!list) return;

    let entries = this._getFilteredEntries();

    if (entries.length === 0) {
      list.innerHTML = this.searchTerm
        ? '<div class="empty-state">No entries match your search</div>'
        : '<div class="empty-state">No entries in this category yet</div>';
      return;
    }

    list.innerHTML = entries.map(entry => {
      const isDiscovered = entry.discovered;
      const progress = entry.progress || 0;

      return `
        <div class="codex-entry-item ${isDiscovered ? 'discovered' : 'undiscovered'}" data-entry-id="${entry.id}">
          <div class="entry-icon">
            ${isDiscovered ? (entry.icon || '\U0001F4D6') : '\u2753'}
          </div>
          <div class="entry-info">
            <div class="entry-name">${isDiscovered ? this._escapeHtml(entry.name) : '???'}</div>
            <div class="entry-meta">
              <span class="entry-category">${this._formatCategoryName(entry.category || 'unknown')}</span>
              ${isDiscovered && entry.discoveryLevel ? `<span class="entry-discovery-level">Discovery Lv.${entry.discoveryLevel}</span>` : ''}
            </div>
            ${isDiscovered && entry.progress !== undefined ? `
              <div class="entry-progress-bar">
                <div class="entry-progress-fill" style="width: ${progress}%"></div>
              </div>
              <span class="entry-progress-text">${progress}% complete</span>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('.codex-entry-item.discovered').forEach(item => {
      item.addEventListener('click', () => {
        this.selectEntry(item.dataset.entryId);
      });
    });
  }

  _renderEntryDetail() {
    const detail = document.getElementById('codex-entry-detail');
    if (!detail || !this.selectedEntry) return;

    const entry = this.selectedEntry;

    detail.innerHTML = `
      <div class="entry-detail-content">
        <div class="entry-detail-header-info">
          <span class="entry-detail-icon">${entry.icon || '\U0001F4D6'}</span>
          <div class="entry-detail-title">
            <h3>${this._escapeHtml(entry.name)}</h3>
            <span class="entry-detail-category">${this._formatCategoryName(entry.category || 'unknown')}</span>
          </div>
        </div>
        ${entry.description ? `<div class="entry-detail-description">${this._escapeHtml(entry.description)}</div>` : ''}
        ${entry.fullDescription ? `<div class="entry-detail-full-description">${this._formatText(entry.fullDescription)}</div>` : ''}
        ${entry.stats ? `
          <div class="entry-detail-stats">
            ${Object.entries(entry.stats).map(([key, val]) => `
              <div class="entry-stat">
                <span class="stat-name">${this._formatStatName(key)}</span>
                <span class="stat-value">${val}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${entry.discoveryLevel ? `
          <div class="entry-discovery-info">
            <span>Discovery Level: ${entry.discoveryLevel}</span>
            <span>Progress: ${entry.progress || 0}%</span>
          </div>
        ` : ''}
        ${entry.relatedEntries && entry.relatedEntries.length > 0 ? `
          <div class="entry-related">
            <h4>Related Entries</h4>
            <div class="related-entries-list">
              ${entry.relatedEntries.map(rel => `
                <div class="related-entry" data-entry-id="${rel.id}">
                  <span class="related-icon">${rel.icon || '\U0001F4D6'}</span>
                  <span class="related-name">${this._escapeHtml(rel.name)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    detail.querySelectorAll('.related-entry').forEach(item => {
      item.addEventListener('click', () => {
        const relId = item.dataset.entryId;
        const relEntry = this.entries[relId];
        if (relEntry && relEntry.discovered) {
          this.selectEntry(relId);
        }
      });
    });
  }

  _renderProgressDisplay() {
    const overallFill = document.getElementById('codex-overall-fill');
    const overallPercent = document.getElementById('codex-overall-percent');
    const discoveredCount = document.getElementById('codex-discovered-count');
    const totalCount = document.getElementById('codex-total-count');
    const categoryProgress = document.getElementById('codex-category-progress');

    const pct = this.getCompletionPercentage();

    if (overallFill) overallFill.style.width = `${pct}%`;
    if (overallPercent) overallPercent.textContent = `${Math.round(pct)}%`;
    if (discoveredCount) discoveredCount.textContent = this.discoveredEntries;
    if (totalCount) totalCount.textContent = this.totalEntries;

    if (categoryProgress) {
      const progressByCategory = this.getProgressByCategory();
      categoryProgress.innerHTML = this.categories
        .filter(cat => cat !== 'all')
        .map(cat => {
          const data = progressByCategory[cat];
          if (!data || data.total === 0) return '';
          const catPct = (data.discovered / data.total) * 100;
          return `
            <div class="category-progress-row">
              <span class="category-progress-name">${this._formatCategoryName(cat)}</span>
              <div class="category-progress-bar">
                <div class="category-progress-fill" style="width: ${catPct}%"></div>
              </div>
              <span class="category-progress-text">${data.discovered}/${data.total}</span>
            </div>
          `;
        }).join('');
    }
  }

  _updateCategoryCounts() {
    this.categories.forEach(cat => {
      const countEl = document.getElementById(`codex-count-${cat}`);
      if (!countEl) return;

      if (cat === 'all') {
        countEl.textContent = this.discoveredEntries;
      } else {
        const entries = Object.values(this.entries).filter(e => e.category === cat && e.discovered);
        countEl.textContent = entries.length;
      }
    });
  }

  _updateDetailVisibility() {
    const listSection = document.getElementById('codex-entry-list-section');
    const detailSection = document.getElementById('codex-entry-detail-section');

    if (listSection) listSection.classList.toggle('hidden', !!this.selectedEntry);
    if (detailSection) detailSection.classList.toggle('hidden', !this.selectedEntry);
  }

  addEntry(type, id, data) {
    const entryId = `${type}_${id}`;
    const existing = this.entries[entryId];

    if (existing) {
      if (!existing.discovered) {
        existing.discovered = true;
        this.discoveredEntries++;
        if (window.NotificationManager) {
          window.NotificationManager.show(`New codex discovery: ${data.name || id}`, 'success');
        }
      }
      existing.discoveryLevel = (existing.discoveryLevel || 0) + 1;
      if (data.progress !== undefined) existing.progress = data.progress;
      Object.assign(existing, data);
    } else {
      this.entries[entryId] = {
        id: entryId,
        type,
        category: type,
        discovered: true,
        discoveryLevel: 1,
        progress: data.progress || 0,
        ...data
      };
      this.discoveredEntries++;
      this.totalEntries = Math.max(this.totalEntries, this._countTotalEntries());

      if (window.NotificationManager) {
        window.NotificationManager.show(`New codex discovery: ${data.name || id}`, 'success');
      }
    }

    this.render();
  }

  selectEntry(entryId) {
    const entry = this.entries[entryId];
    if (!entry || !entry.discovered) return;

    this.selectedEntry = entry;
    this._updateDetailVisibility();
    this.render();
  }

  searchEntries(term) {
    this.searchTerm = term.toLowerCase();
    this.render();
  }

  getProgressByCategory() {
    const progress = {};

    this.categories.forEach(cat => {
      if (cat === 'all') return;

      const categoryEntries = Object.values(this.entries).filter(e => e.category === cat);
      progress[cat] = {
        total: categoryEntries.length,
        discovered: categoryEntries.filter(e => e.discovered).length
      };
    });

    return progress;
  }

  getCompletionPercentage() {
    return this.totalEntries > 0 ? (this.discoveredEntries / this.totalEntries * 100) : 0;
  }

  _getFilteredEntries() {
    let entries = Object.values(this.entries);

    if (this.activeCategory !== 'all') {
      entries = entries.filter(e => e.category === this.activeCategory);
    }

    if (this.searchTerm) {
      entries = entries.filter(e => {
        if (!e.discovered) return false;
        const name = (e.name || '').toLowerCase();
        const desc = (e.description || '').toLowerCase();
        const tags = (e.tags || []).join(' ').toLowerCase();
        return name.includes(this.searchTerm)
          || desc.includes(this.searchTerm)
          || tags.includes(this.searchTerm);
      });
    }

    entries.sort((a, b) => {
      if (a.discovered && !b.discovered) return -1;
      if (!a.discovered && b.discovered) return 1;
      return (a.name || '').localeCompare(b.name || '');
    });

    return entries;
  }

  _countTotalEntries() {
    return Object.keys(this.entries).length;
  }

  async _loadCodex() {
    try {
      const response = await window.GameAPI.getCodex();
      if (response && response.success) {
        const entries = response.entries || [];
        entries.forEach(entry => {
          const entryId = `${entry.category}_${entry.id}`;
          this.entries[entryId] = { id: entryId, ...entry };
          if (entry.discovered) this.discoveredEntries++;
        });

        this.totalEntries = response.totalEntries || this._countTotalEntries();
        this.render();
      }
    } catch (err) {
      console.error('[CodexUI] Failed to load codex:', err);
    }
  }

  _formatCategoryName(cat) {
    const names = {
      all: 'All',
      bestiary: 'Bestiary',
      items: 'Items',
      zones: 'Zones',
      npcs: 'NPCs',
      recipes: 'Recipes',
      mechanics: 'Mechanics',
      story: 'Story',
      achievements: 'Achievements'
    };
    return names[cat] || cat;
  }

  _formatStatName(key) {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  _formatText(text) {
    return this._escapeHtml(text).replace(/\n/g, '<br>');
  }
}

if (window.PanelManager) {
  window.PanelManager.register('codex', CodexUI);
}

window.CodexUI = window.CodexUI || new CodexUI();
