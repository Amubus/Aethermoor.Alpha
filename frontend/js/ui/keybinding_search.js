/**
 * Aethermoor - Key Binding Search UI
 *
 * Provides real-time filtering of key bindings with conflict detection,
 * highlighted search matches, and category-grouped display.
 *
 * @module KeybindingSearch
 */

class KeybindingSearch {
  /**
   * Creates a new KeybindingSearch instance.
   *
   * @param {Array<Object>} keybindings - Array of key binding objects.
   *   Each binding should have: { action, currentKey, category, description, modified, defaultKey }
   */
  constructor(keybindings) {
    /** @type {Array<Object>} All original key bindings */
    this.allBindings = keybindings || [];
    /** @type {Array<Object>} Filtered bindings based on current search term */
    this.filteredBindings = [...this.allBindings];
    /** @type {string} Current search term (lowercased) */
    this.searchTerm = '';
    /** @type {Array<{key: string, bindings: Array<Object>}>} Detected key conflicts */
    this.conflicts = [];
    /** @type {HTMLElement|null} Container element for rendering */
    this.container = null;
    /** @type {HTMLInputElement|null} Search input element */
    this.searchInput = null;
    /** @type {HTMLElement|null} Results count display element */
    this.resultsCountEl = null;
    /** @type {HTMLElement|null} Conflicts display element */
    this.conflictsEl = null;
    /** @type {HTMLElement|null} Bindings list display element */
    this.bindingsListEl = null;
  }

  /**
   * Initializes the key binding search UI within the given container.
   * Creates the search input, results count, conflicts area, and bindings list.
   * Binds event listeners for real-time filtering.
   *
   * @param {HTMLElement} containerElement - The DOM element to render into.
   */
  init(containerElement) {
    if (!containerElement) {
      console.error('[KeybindingSearch] No container element provided.');
      return;
    }

    this.container = containerElement;
    this._buildDOM();
    this.bindSearchInput();
    this.render();
  }

  /**
   * Builds the internal DOM structure for the search UI.
   * Creates: search input, results count, conflicts warning area, and bindings list.
   * @private
   */
  _buildDOM() {
    // Search input wrapper with clear button
    const searchWrapper = document.createElement('div');
    searchWrapper.className = 'keybinding-search-wrapper';
    searchWrapper.innerHTML = `
      <input
        type="text"
        class="keybinding-search-input"
        placeholder="Search actions, keys, or categories..."
        autocomplete="off"
        spellcheck="false"
      />
      <button class="keybinding-search-clear" title="Clear search">&times;</button>
    `;
    this.container.appendChild(searchWrapper);

    this.searchInput = searchWrapper.querySelector('.keybinding-search-input');
    const clearBtn = searchWrapper.querySelector('.keybinding-search-clear');

    // Clear button handler
    clearBtn.addEventListener('click', () => {
      this.searchInput.value = '';
      this.search('');
      this.searchInput.focus();
    });

    // Results count display
    this.resultsCountEl = document.createElement('div');
    this.resultsCountEl.className = 'keybinding-results-count';
    this.container.appendChild(this.resultsCountEl);

    // Conflicts warning area (hidden by default)
    this.conflictsEl = document.createElement('div');
    this.conflictsEl.className = 'keybinding-conflicts';
    this.conflictsEl.style.display = 'none';
    this.container.appendChild(this.conflictsEl);

    // Bindings list container
    this.bindingsListEl = document.createElement('div');
    this.bindingsListEl.className = 'keybinding-bindings-list';
    this.container.appendChild(this.bindingsListEl);
  }

  /**
   * Binds the input event listener to the search input field.
   * Triggers filtering, conflict detection, and re-rendering on every keystroke.
   * Uses debouncing to avoid excessive re-renders on rapid typing.
   */
  bindSearchInput() {
    if (!this.searchInput) return;

    let debounceTimer = null;

    this.searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        this.search(e.target.value);
      }, 100);
    });

    // Handle Escape key to clear search
    this.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.searchInput.value = '';
        this.search('');
      }
    });
  }

  /**
   * Filters key bindings based on the search term and triggers re-render.
   * Searches across action name, current key, category, and description fields.
   *
   * @param {string} term - The search term entered by the user.
   */
  search(term) {
    this.searchTerm = (term || '').toLowerCase().trim();

    if (!this.searchTerm) {
      this.filteredBindings = [...this.allBindings];
    } else {
      this.filteredBindings = this.allBindings.filter(binding => {
        if (!binding) return false;
        const actionMatch = (binding.action || '').toLowerCase().includes(this.searchTerm);
        const keyMatch = (binding.currentKey || '').toLowerCase().includes(this.searchTerm);
        const categoryMatch = (binding.category || '').toLowerCase().includes(this.searchTerm);
        const descMatch = (binding.description || '').toLowerCase().includes(this.searchTerm);
        return actionMatch || keyMatch || categoryMatch || descMatch;
      });
    }

    this.detectConflicts();
    this.render();
  }

  /**
   * Detects key conflicts within the currently filtered bindings.
   * A conflict occurs when the same key is assigned to multiple actions.
   * Results are stored in this.conflicts.
   */
  detectConflicts() {
    const keyMap = {};

    this.filteredBindings.forEach(binding => {
      if (!binding || !binding.currentKey) return;
      const key = binding.currentKey.toLowerCase();
      if (!keyMap[key]) keyMap[key] = [];
      keyMap[key].push(binding);
    });

    this.conflicts = Object.entries(keyMap)
      .filter(([key, bindings]) => bindings.length > 1)
      .map(([key, bindings]) => ({ key, bindings }));
  }

  /**
   * Returns the given text with the search term wrapped in <mark> tags for highlighting.
   * If no search term is active, returns the escaped text as-is.
   *
   * @param {string} text - The text to highlight.
   * @returns {string} HTML string with highlighted matches.
   */
  getHighlightedText(text) {
    if (!text) return '';
    if (!this.searchTerm) return this._escapeHtml(text);

    const escaped = this._escapeHtml(text);
    const regex = new RegExp(`(${this._escapeRegex(this.searchTerm)})`, 'gi');
    return escaped.replace(regex, '<mark>$1</mark>');
  }

  /**
   * Renders the complete search UI: results count, conflict warnings, and grouped bindings.
   * Called automatically after each search/filter operation.
   */
  render() {
    if (!this.container) return;

    this._renderResultsCount();
    this._renderConflicts();
    this._renderBindingsList();
  }

  /**
   * Updates the results count display.
   * @private
   */
  _renderResultsCount() {
    if (!this.resultsCountEl) return;

    const filtered = this.filteredBindings.length;
    const total = this.allBindings.length;

    if (this.searchTerm) {
      this.resultsCountEl.textContent = `Showing ${filtered} of ${total} bindings`;
      this.resultsCountEl.className = 'keybinding-results-count active';
    } else {
      this.resultsCountEl.textContent = `${total} key bindings`;
      this.resultsCountEl.className = 'keybinding-results-count';
    }
  }

  /**
   * Renders conflict warnings at the top of the results if any exist.
   * Hides the conflicts area when no conflicts are detected.
   * @private
   */
  _renderConflicts() {
    if (!this.conflictsEl) return;

    if (this.conflicts.length === 0) {
      this.conflictsEl.style.display = 'none';
      this.conflictsEl.innerHTML = '';
      return;
    }

    this.conflictsEl.style.display = 'block';
    this.conflictsEl.className = 'keybinding-conflicts has-conflicts';

    let html = '<div class="conflicts-header">Key Conflicts Detected</div>';
    html += '<ul class="conflicts-list">';

    this.conflicts.forEach(conflict => {
      const actions = conflict.bindings.map(b => this._escapeHtml(b.action)).join(', ');
      html += `<li><strong>${this._escapeHtml(conflict.key)}</strong> -> ${actions}</li>`;
    });

    html += '</ul>';
    this.conflictsEl.innerHTML = html;
  }

  /**
   * Renders the filtered bindings grouped by category into the bindings list.
   * Shows a "No matches found" message if the filtered set is empty.
   * @private
   */
  _renderBindingsList() {
    if (!this.bindingsListEl) return;

    if (this.filteredBindings.length === 0) {
      this.bindingsListEl.innerHTML = `
        <div class="no-results">
          <p>No bindings match "<strong>${this._escapeHtml(this.searchTerm)}</strong>"</p>
          <p>Try searching for an action name, key, or category.</p>
        </div>
      `;
      return;
    }

    // Group bindings by category, preserving original order
    const categories = {};
    const categoryOrder = [];

    this.filteredBindings.forEach(binding => {
      const cat = binding.category || 'Uncategorized';
      if (!categories[cat]) {
        categories[cat] = [];
        categoryOrder.push(cat);
      }
      categories[cat].push(binding);
    });

    let html = '';

    categoryOrder.forEach(category => {
      html += `<div class="binding-category">`;
      html += `<h3 class="category-title">${this.getHighlightedText(category)}</h3>`;
      html += `<table class="binding-table">`;
      html += `<thead><tr><th>Action</th><th>Key</th><th>Description</th></tr></thead>`;
      html += `<tbody>`;

      categories[category].forEach(binding => {
        const isModified = binding.modified && binding.currentKey !== binding.defaultKey;
        const rowClass = isModified ? 'binding-row modified' : 'binding-row';

        html += `<tr class="${rowClass}" data-action="${this._escapeHtml(binding.action)}" data-key="${this._escapeHtml(binding.currentKey)}">`;
        html += `<td class="action-cell">${this.getHighlightedText(binding.action || '')}</td>`;
        html += `<td class="key-cell"><kbd>${this.getHighlightedText(binding.currentKey || '')}</kbd></td>`;
        html += `<td class="desc-cell">${this.getHighlightedText(binding.description || '')}</td>`;
        html += `</tr>`;
      });

      html += `</tbody></table></div>`;
    });

    this.bindingsListEl.innerHTML = html;
  }

  /**
   * Escapes HTML special characters to prevent XSS.
   *
   * @param {string} text - Raw text to escape.
   * @returns {string} HTML-safe string.
   * @private
   */
  _escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
  }

  /**
   * Escapes special regex characters in a string so it can be safely used in a RegExp.
   *
   * @param {string} string - Raw string to escape.
   * @returns {string} Regex-safe string.
   * @private
   */
  _escapeRegex(string) {
    return String(string).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Returns the currently detected key conflicts.
   *
   * @returns {Array<{key: string, bindings: Array<Object>}>}
   */
  getConflicts() {
    return [...this.conflicts];
  }

  /**
   * Returns the number of bindings currently shown after filtering.
   *
   * @returns {number}
   */
  getFilteredCount() {
    return this.filteredBindings.length;
  }

  /**
   * Returns the total number of key bindings.
   *
   * @returns {number}
   */
  getTotalCount() {
    return this.allBindings.length;
  }

  /**
   * Resets the search to its initial state (no filter, no conflicts).
   */
  reset() {
    this.searchTerm = '';
    this.filteredBindings = [...this.allBindings];
    this.conflicts = [];
    if (this.searchInput) this.searchInput.value = '';
    this.render();
  }

  /**
   * Updates the internal binding data and re-renders.
   * Useful when bindings are changed externally (e.g., user remaps a key).
   *
   * @param {Array<Object>} keybindings - Updated bindings array.
   */
  updateBindings(keybindings) {
    this.allBindings = keybindings || [];
    this.search(this.searchTerm);
  }
}
