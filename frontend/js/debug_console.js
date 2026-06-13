/**
 * Aethermoor - Debug Console
 *
 * An in-game debug console for development and admin testing. Provides
 * command execution, history navigation, output logging, and a rich set
 * of default commands for inspecting game state, spawning entities,
 * teleporting, and more.
 *
 * Toggle the console with the tilde (`) key. Commands support arguments
 * and admin-only restrictions.
 *
 * @module DebugConsole
 */

class DebugConsole {
  /**
   * Creates a new DebugConsole instance.
   */
  constructor() {
    /** @type {boolean} Whether the console is currently visible */
    this.isVisible = false;
    /** @type {HTMLElement|null} The root console DOM element */
    this.element = null;
    /** @type {HTMLInputElement|null} The command input field */
    this.input = null;
    /** @type {HTMLElement|null} The output log container */
    this.output = null;
    /** @type {Array<string>} History of executed commands */
    this.history = [];
    /** @type {number} Current position in the command history (-1 = new entry) */
    this.historyIndex = -1;
    /** @type {Object<string, {description: string, handler: Function, adminOnly: boolean}>} Registered commands */
    this.commands = {};
    /** @type {boolean} Whether the current user has admin privileges */
    this.isAdmin = false;
    /** @type {boolean} Whether the console has been initialized */
    this._initialized = false;
  }

  /**
   * Initializes the debug console: creates the DOM, binds keyboard events,
   * and registers all default commands.
   */
  init() {
    if (this._initialized) return;

    this._createDOM();
    this._bindKeyboard();
    this.registerDefaultCommands();
    this._initialized = true;

    this.log('Debug console initialized. Press ` to toggle. Type "help" for commands.', 'info');
  }

  /**
   * Creates the console's DOM structure and appends it to the document body.
   * The console is hidden by default.
   * @private
   */
  _createDOM() {
    // Root container
    this.element = document.createElement('div');
    this.element.id = 'aethermoor-debug-console';
    this.element.className = 'hidden';
    this.element.style.cssText = `
      position: fixed;
      bottom: 0;
      left: 0;
      width: 100%;
      height: 350px;
      background: rgba(10, 10, 15, 0.95);
      border-top: 2px solid #4a0e4e;
      font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
      font-size: 13px;
      color: #ffffff;
      z-index: 10000;
      display: flex;
      flex-direction: column;
    `;

    // Output area (scrollable log)
    this.output = document.createElement('div');
    this.output.className = 'debug-console-output';
    this.output.style.cssText = `
      flex: 1;
      overflow-y: auto;
      padding: 8px 12px;
      line-height: 1.5;
      white-space: pre-wrap;
      word-break: break-word;
    `;
    this.element.appendChild(this.output);

    // Input area
    const inputWrapper = document.createElement('div');
    inputWrapper.style.cssText = `
      display: flex;
      align-items: center;
      padding: 6px 12px;
      border-top: 1px solid #2a1a3e;
      background: rgba(15, 10, 25, 0.9);
    `;

    const prompt = document.createElement('span');
    prompt.textContent = '> ';
    prompt.style.color = '#4a9eff';
    prompt.style.marginRight = '4px';
    inputWrapper.appendChild(prompt);

    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.className = 'debug-console-input';
    this.input.style.cssText = `
      flex: 1;
      background: transparent;
      border: none;
      outline: none;
      color: #ffffff;
      font-family: inherit;
      font-size: inherit;
    `;
    this.input.placeholder = 'Enter command...';
    this.input.spellcheck = false;
    this.input.autocomplete = 'off';
    inputWrapper.appendChild(this.input);

    this.element.appendChild(inputWrapper);

    // Bind input events
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const value = this.input.value;
        this.input.value = '';
        if (value.trim()) {
          this.execute(value);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.cycleHistory(-1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.cycleHistory(1);
      } else if (e.key === 'Escape') {
        this.toggle();
      }
    });

    // Prevent game input when console is focused
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
    });

    document.body.appendChild(this.element);
  }

  /**
   * Binds the tilde key to toggle the console visibility.
   * @private
   */
  _bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      // Tilde/backtick key toggles the console
      if (e.key === '`' || e.key === '~') {
        // Only toggle if not already typing in an input
        const tag = document.activeElement.tagName.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          this.toggle();
        }
      }
    });
  }

  /**
   * Toggles the console visibility. Focuses the input when shown.
   */
  toggle() {
    this.isVisible = !this.isVisible;

    if (this.element) {
      this.element.classList.toggle('hidden', !this.isVisible);
      this.element.style.display = this.isVisible ? 'flex' : 'none';
    }

    if (this.isVisible && this.input) {
      this.input.focus();
    }
  }

  /**
   * Registers a command that can be executed from the console.
   *
   * @param {string} name - The command name (case-insensitive).
   * @param {string} description - A short description of the command.
   * @param {Function} handler - The function to execute when the command is called.
   * @param {boolean} [adminOnly=false] - Whether the command requires admin access.
   */
  registerCommand(name, description, handler, adminOnly = false) {
    this.commands[name.toLowerCase()] = { description, handler, adminOnly };
  }

  /**
   * Executes a command string. Parses the input, looks up the command,
   * checks admin access, runs the handler, and logs the result.
   *
   * @param {string} input - The raw command string from the user.
   */
  execute(input) {
    const parts = input.trim().split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    // Echo the command in the output
    this.log(`> ${input}`, 'command');

    // Look up the command
    if (!this.commands[cmd]) {
      this.log(`Unknown command: ${cmd}. Type "help" for available commands.`, 'error');
      return;
    }

    // Check admin access
    if (this.commands[cmd].adminOnly && !this.isAdmin) {
      this.log('Admin access required.', 'error');
      return;
    }

    // Execute the handler
    try {
      const result = this.commands[cmd].handler(...args);

      // If the handler returns a Promise, handle it asynchronously
      if (result && typeof result.then === 'function') {
        result
          .then(res => {
            if (res) this.log(String(res), 'result');
          })
          .catch(err => {
            this.log(`Error: ${err.message}`, 'error');
          });
      } else if (result !== undefined && result !== null) {
        this.log(String(result), 'result');
      }
    } catch (e) {
      this.log(`Error: ${e.message}`, 'error');
    }

    // Add to history
    this.history.push(input);
    this.historyIndex = this.history.length;
  }

  /**
   * Appends a message to the console output with color coding based on type.
   *
   * @param {string} message - The message to display.
   * @param {string} [type='info'] - Message type for color coding.
   *   One of: 'command', 'result', 'error', 'warning', 'info'.
   */
  log(message, type = 'info') {
    const colors = {
      command: '#888888',
      result: '#4a9eff',
      error: '#e74c3c',
      warning: '#ffd700',
      info: '#ffffff'
    };

    const line = document.createElement('div');
    line.style.color = colors[type] || colors.info;
    line.style.marginBottom = '2px';
    line.textContent = message;

    if (this.output) {
      this.output.appendChild(line);
      this.output.scrollTop = this.output.scrollHeight;
    }
  }

  /**
   * Registers all default debug commands.
   * Includes inspection commands (fps, entities, position, inventory, network, memory),
   * error handling commands (errors, upload_errors, export_log),
   * admin commands (teleport, spawn, item, level, god),
   * and utility commands (help, clear, state).
   */
  registerDefaultCommands() {
    // help - Show available commands
    this.registerCommand('help', 'Show available commands', () => {
      let output = 'Available commands:\n';
      for (const [name, cmd] of Object.entries(this.commands)) {
        const adminTag = cmd.adminOnly ? ' [ADMIN]' : '';
        output += `  ${name}${adminTag}: ${cmd.description}\n`;
      }
      return output;
    });

    // debug - Toggle debug mode
    this.registerCommand('debug', 'Toggle debug mode', () => {
      if (window.GameState && window.GameState.ui) {
        window.GameState.ui.debugMode = !window.GameState.ui.debugMode;
        return `Debug mode: ${window.GameState.ui.debugMode ? 'ON' : 'OFF'}`;
      }
      return 'GameState.ui not available';
    });

    // fps - Show FPS counter
    this.registerCommand('fps', 'Show FPS counter', () => {
      const fps = window.GameEngine?.game?.fps || 'N/A';
      return `Current FPS: ${fps}`;
    });

    // entities - List all entities in view
    this.registerCommand('entities', 'List all entities in view', () => {
      const entities = window.GameState?.world?.entities || [];
      if (entities.length === 0) return 'No entities in view';

      const lines = entities.map(e => {
        const x = e.x !== undefined ? e.x.toFixed(1) : '?';
        const y = e.y !== undefined ? e.y.toFixed(1) : '?';
        return `  ${e.id}: ${e.type} at (${x}, ${y})`;
      });

      return `Entities: ${entities.length}\n${lines.join('\n')}`;
    });

    // position - Show exact player position
    this.registerCommand('position', 'Show exact player position', () => {
      const p = window.GameState?.player;
      if (!p) return 'Player data not available';

      const x = p.x !== undefined ? p.x.toFixed(2) : '?';
      const y = p.y !== undefined ? p.y.toFixed(2) : '?';
      const zone = p.zone || 'N/A';
      const direction = p.direction || 'N/A';

      return `Position: (${x}, ${y}) Zone: ${zone} Direction: ${direction}`;
    });

    // inventory - Dump inventory state
    this.registerCommand('inventory', 'Dump inventory state', () => {
      const inv = window.GameInventory?.items || [];
      const count = inv.filter(i => i !== null && i !== undefined).length;
      const total = inv.length;
      const gold = window.GameInventory?.gold || 0;

      return `Inventory: ${count}/${total} slots used | Gold: ${gold}`;
    });

    // network - Show network stats
    this.registerCommand('network', 'Show network stats', () => {
      const api = window.GameAPI;
      if (!api) return 'GameAPI not available';

      const connected = api.isConnected !== undefined ? api.isConnected : 'N/A';
      const ping = api.lastPing !== undefined ? `${api.lastPing}ms` : 'N/A';
      const queue = api.requestQueue?.length || 0;

      return `Connected: ${connected}\nPing: ${ping}\nQueue: ${queue}`;
    });

    // memory - Show memory usage
    this.registerCommand('memory', 'Show memory usage', () => {
      if (performance.memory) {
        const m = performance.memory;
        const usedMB = (m.usedJSHeapSize / 1048576).toFixed(1);
        const limitMB = (m.jsHeapSizeLimit / 1048576).toFixed(1);
        return `JS Heap: ${usedMB}MB / ${limitMB}MB`;
      }
      return 'Memory API not available';
    });

    // errors - Show recent error buffer
    this.registerCommand('errors', 'Show recent error buffer', () => {
      const errors = window.ErrorHandler?.getErrors() || [];
      if (errors.length === 0) return 'No errors in buffer';

      return errors.slice(-10).map(e => {
        const severity = e.severity || 'unknown';
        const message = e.message || 'No message';
        return `[${severity}] ${message}`;
      }).join('\n');
    });

    // upload_errors - Manually upload error buffer
    this.registerCommand('upload_errors', 'Manually upload error buffer', async () => {
      await window.ErrorHandler?.uploadPending();
      return 'Error upload triggered';
    });

    // export_log - Download full client log
    this.registerCommand('export_log', 'Download full client log', () => {
      const log = window.ErrorHandler?.getFormattedLog() || 'No log available';
      const blob = new Blob([log], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aethermoor-log-${Date.now()}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      return 'Log exported';
    });

    // teleport - Teleport to coordinates (admin only)
    this.registerCommand('teleport', 'Teleport to coordinates (x y)', (x, y) => {
      const px = parseFloat(x);
      const py = parseFloat(y);

      if (isNaN(px) || isNaN(py)) {
        return 'Usage: teleport <x> <y>';
      }

      if (window.GameState && typeof window.GameState.updatePlayerPosition === 'function') {
        window.GameState.updatePlayerPosition(px, py);
        return `Teleported to (${px}, ${py})`;
      }

      return 'updatePlayerPosition not available';
    }, true);

    // spawn - Spawn a monster (admin only)
    this.registerCommand('spawn', 'Spawn a monster (type)', (type) => {
      if (!type) return 'Usage: spawn <monster_type>';

      // Send spawn request to server (admin only)
      if (window.GameAPI && typeof window.GameAPI.send === 'function') {
        window.GameAPI.send({ type: 'admin_spawn', monsterType: type });
      }

      return `Spawn request sent for: ${type}`;
    }, true);

    // item - Generate an item (admin only)
    this.registerCommand('item', 'Generate an item (template_id)', (templateId) => {
      if (!templateId) return 'Usage: item <template_id>';

      if (window.GameAPI && typeof window.GameAPI.send === 'function') {
        window.GameAPI.send({ type: 'admin_item', templateId: templateId });
      }

      return `Item generation request sent for: ${templateId}`;
    }, true);

    // level - Set player level (admin only)
    this.registerCommand('level', 'Set player level', (level) => {
      const lvl = parseInt(level);

      if (isNaN(lvl) || lvl < 1 || lvl > 100) {
        return 'Usage: level <1-100>';
      }

      if (window.GameAPI && typeof window.GameAPI.send === 'function') {
        window.GameAPI.send({ type: 'admin_level', level: lvl });
      }

      return `Level change request sent: ${lvl}`;
    }, true);

    // god - Toggle god mode (admin only)
    this.registerCommand('god', 'Toggle god mode (invincibility)', () => {
      window._godMode = !window._godMode;
      return `God mode: ${window._godMode ? 'ON' : 'OFF'}`;
    }, true);

    // clear - Clear console output
    this.registerCommand('clear', 'Clear console output', () => {
      if (this.output) {
        this.output.innerHTML = '';
      }
      return null;
    });

    // state - Show full game state snapshot
    this.registerCommand('state', 'Show full game state snapshot', () => {
      if (window.GameState && typeof window.GameState.getSnapshot === 'function') {
        const snapshot = window.GameState.getSnapshot();
        return JSON.stringify(snapshot, null, 2);
      }
      return 'GameState.getSnapshot not available';
    });
  }

  /**
   * Navigates through the command history with arrow keys.
   *
   * @param {number} direction - Direction to move: -1 for up (older), 1 for down (newer).
   */
  cycleHistory(direction) {
    if (this.history.length === 0) return;

    this.historyIndex += direction;
    this.historyIndex = Math.max(-1, Math.min(this.history.length - 1, this.historyIndex));

    if (this.input) {
      this.input.value = this.historyIndex >= 0 ? this.history[this.historyIndex] : '';
    }
  }

  /**
   * Sets the admin status for this console session.
   *
   * @param {boolean} isAdmin - Whether the user has admin privileges.
   */
  setAdmin(isAdmin) {
    this.isAdmin = !!isAdmin;
  }

  /**
   * Clears the command history.
   */
  clearHistory() {
    this.history = [];
    this.historyIndex = -1;
  }

  /**
   * Destroys the console DOM and unbinds events.
   */
  destroy() {
    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
    this.element = null;
    this.input = null;
    this.output = null;
    this.commands = {};
    this.history = [];
    this.historyIndex = -1;
    this._initialized = false;
  }
}
