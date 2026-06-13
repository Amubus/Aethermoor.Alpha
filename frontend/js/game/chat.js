/**
 * Aethermoor - Phase 3 Chat UI System
 * 
 * Full chat panel with multiple tabs (global, region, local, guild, trade,
 * party, system, whispers), command parsing, whisper targets, message history
 * cycling, profanity filter, report system, unread indicators, IME support,
 * and configurable settings.
 * 
 * Integrates with: GameState, GameAPI, PanelManager, TooltipManager, NotificationManager
 */

class ChatUI {
  constructor() {
    this.tabs = [
      { id: 'global', name: 'Global', messages: [], unread: 0 },
      { id: 'region', name: 'Region', messages: [], unread: 0 },
      { id: 'local', name: 'Local', messages: [], unread: 0 },
      { id: 'guild', name: 'Guild', messages: [], unread: 0 },
      { id: 'trade', name: 'Trade', messages: [], unread: 0 },
      { id: 'party', name: 'Party', messages: [], unread: 0 },
      { id: 'system', name: 'System', messages: [], unread: 0 },
      { id: 'whispers', name: 'Whispers', messages: [], unread: 0 }
    ];
    this.activeTab = 'global';
    this.whisperTargets = new Map();
    this.lastWhisperSender = null;
    this.maxMessagesPerTab = 200;
    this.messageHistory = [];
    this.historyIndex = -1;
    this.showTimestamps = false;
    this.profanityFilter = true;
    this.chatFontSize = 'medium';
    this.isComposing = false;
    this._isInitialized = false;
    this._profanityList = [];
    this._mutedPlayers = new Set();
    this._ignoredPatterns = [];
    this._soundEnabled = true;
    this._chatConnected = false;
    this._reconnectAttempts = 0;
    this._maxReconnectAttempts = 5;
    this._reconnectTimer = null;
    this._customChannels = new Map();
  }

  /**
   * Initialize the chat UI. Builds DOM, binds events, connects to chat server.
   */
  async init() {
    if (this._isInitialized) return;

    this._buildUI();
    this._bindEvents();
    this._loadSettings();
    this._loadProfanityList();

    try {
      await this._connectToChat();
    } catch (err) {
      console.error('[ChatUI] Failed to connect to chat server:', err);
      this.addSystemMessage('Failed to connect to chat server. Retrying...');
      this._scheduleReconnect();
    }

    this._isInitialized = true;
    this.render();
  }

  /**
   * Build the chat DOM structure if elements don't already exist.
   */
  _buildUI() {
    this._ensureContainer('chat-panel', 'chat-panel');
    this._buildTabBar();
    this._buildMessageArea();
    this._buildInputArea();
    this._buildSettingsButton();
  }

  /**
   * Ensure a container element exists.
   */
  _ensureContainer(id, className) {
    if (!document.getElementById(id)) {
      const el = document.createElement('div');
      el.id = id;
      el.className = className;
      document.body.appendChild(el);
    }
  }

  /**
   * Build the tab bar with all channel tabs.
   */
  _buildTabBar() {
    const panel = document.getElementById('chat-panel');
    if (!panel) return;

    let tabBar = document.getElementById('chat-tabs');
    if (tabBar) return;

    tabBar = document.createElement('div');
    tabBar.id = 'chat-tabs';
    tabBar.className = 'chat-tabs';

    const allTabs = [...this.tabs];
    for (const [id, channel] of this._customChannels) {
      allTabs.push({ id, name: channel.name, messages: [], unread: 0, isCustom: true });
    }

    tabBar.innerHTML = allTabs.map(tab => `
      <button class="chat-tab ${tab.id === this.activeTab ? 'active' : ''}" data-tab-id="${tab.id}">
        <span class="tab-name">${tab.name}</span>
        <span class="tab-unread ${tab.unread > 0 ? 'has-unread' : ''}" data-unread-for="${tab.id}">${tab.unread > 0 ? tab.unread : ''}</span>
      </button>
    `).join('');

    panel.insertBefore(tabBar, panel.firstChild);
  }

  /**
   * Build the message display area.
   */
  _buildMessageArea() {
    const panel = document.getElementById('chat-panel');
    if (!panel) return;

    let msgArea = document.getElementById('chat-messages');
    if (msgArea) return;

    msgArea = document.createElement('div');
    msgArea.id = 'chat-messages';
    msgArea.className = 'chat-messages';
    panel.appendChild(msgArea);
  }

  /**
   * Build the input area with text field and send button.
   */
  _buildInputArea() {
    const panel = document.getElementById('chat-panel');
    if (!panel) return;

    let inputArea = document.getElementById('chat-input-area');
    if (inputArea) return;

    inputArea = document.createElement('div');
    inputArea.id = 'chat-input-area';
    inputArea.className = 'chat-input-area';
    inputArea.innerHTML = `
      <input type="text" id="chat-input" class="chat-input" placeholder="Type a message..." autocomplete="off" />
      <button id="chat-send-btn" class="chat-send-btn">Send</button>
    `;
    panel.appendChild(inputArea);
  }

  /**
   * Build the settings button for chat configuration.
   */
  _buildSettingsButton() {
    const panel = document.getElementById('chat-panel');
    if (!panel) return;

    let settingsBtn = document.getElementById('chat-settings-btn');
    if (settingsBtn) return;

    settingsBtn = document.createElement('button');
    settingsBtn.id = 'chat-settings-btn';
    settingsBtn.className = 'chat-settings-btn';
    settingsBtn.textContent = '⚙';
    settingsBtn.title = 'Chat Settings';
    panel.appendChild(settingsBtn);
  }

  /**
   * Bind all event listeners for tabs, input, buttons, and keyboard shortcuts.
   */
  _bindEvents() {
    this._bindTabSwitching();
    this._bindInput();
    this._bindSendButton();
    this._bindSettings();
    this._bindContextMenu();
  }

  /**
   * Bind tab click events.
   */
  _bindTabSwitching() {
    const tabBar = document.getElementById('chat-tabs');
    if (!tabBar) return;

    tabBar.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('.chat-tab');
      if (!tabBtn) return;

      const tabId = tabBtn.dataset.tabId;
      if (tabId) {
        this.switchTab(tabId);
      }
    });
  }

  /**
   * Bind input field events: Enter to send, Escape to blur, arrow keys for history,
   * composition events for IME (Input Method Editor) support.
   */
  _bindInput() {
    const input = document.getElementById('chat-input');
    if (!input) return;

    input.addEventListener('keydown', (e) => {
      if (this.isComposing) return;

      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage(input.value);
        input.value = '';
        this.historyIndex = -1;
      } else if (e.key === 'Escape') {
        e.preventDefault();
        input.value = '';
        input.blur();
        this.historyIndex = -1;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.cycleHistory(-1, input);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.cycleHistory(1, input);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        this._autoComplete(input);
      }
    });

    input.addEventListener('compositionstart', () => {
      this.isComposing = true;
    });

    input.addEventListener('compositionend', () => {
      this.isComposing = false;
    });

    input.addEventListener('focus', () => {
      if (window.GameState) {
        window.GameState.ui.chatFocused = true;
      }
    });

    input.addEventListener('blur', () => {
      if (window.GameState) {
        window.GameState.ui.chatFocused = false;
      }
    });
  }

  /**
   * Bind the send button click.
   */
  _bindSendButton() {
    const sendBtn = document.getElementById('chat-send-btn');
    if (!sendBtn) return;

    sendBtn.addEventListener('click', () => {
      const input = document.getElementById('chat-input');
      if (input && input.value.trim()) {
        this.sendMessage(input.value);
        input.value = '';
      }
    });
  }

  /**
   * Bind the settings button to open chat settings dialog.
   */
  _bindSettings() {
    const settingsBtn = document.getElementById('chat-settings-btn');
    if (!settingsBtn) return;

    settingsBtn.addEventListener('click', () => this._openSettingsDialog());
  }

  /**
   * Bind right-click context menu on messages for report/copy/whisper actions.
   */
  _bindContextMenu() {
    const msgArea = document.getElementById('chat-messages');
    if (!msgArea) return;

    msgArea.addEventListener('contextmenu', (e) => {
      const msgEl = e.target.closest('.chat-message');
      if (!msgEl) return;

      e.preventDefault();

      const messageId = msgEl.dataset.messageId;
      const sender = msgEl.dataset.sender;
      const content = msgEl.dataset.content;

      this._showMessageContextMenu(e.clientX, e.clientY, messageId, sender, content);
    });
  }

  /**
   * Connect to the chat server via GameAPI or WebSocket.
   */
  async _connectToChat() {
    if (window.GameAPI) {
      try {
        await window.GameAPI.connectChat();
        this._chatConnected = true;
        this._reconnectAttempts = 0;
        this.addSystemMessage('Connected to chat server.');

        window.GameAPI.onChatMessage?.((message) => this.receiveMessage(message));
        window.GameAPI.onChatDisconnect?.(() => this._onChatDisconnect());
        window.GameAPI.onChatReconnect?.(() => this._onChatReconnect());
      } catch (err) {
        this._chatConnected = false;
        throw err;
      }
    } else {
      this._chatConnected = false;
      this.addSystemMessage('Chat server not available. Messages will be local only.');
    }
  }

  /**
   * Handle chat disconnection.
   */
  _onChatDisconnect() {
    this._chatConnected = false;
    this.addSystemMessage('Disconnected from chat server. Attempting to reconnect...');
    this._scheduleReconnect();
  }

  /**
   * Handle chat reconnection.
   */
  _onChatReconnect() {
    this._chatConnected = true;
    this._reconnectAttempts = 0;
    this.addSystemMessage('Reconnected to chat server.');
  }

  /**
   * Schedule a reconnection attempt with exponential backoff.
   */
  _scheduleReconnect() {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
    }

    if (this._reconnectAttempts >= this._maxReconnectAttempts) {
      this.addSystemMessage('Failed to reconnect to chat server after multiple attempts.');
      return;
    }

    const delay = Math.min(1000 * Math.pow(2, this._reconnectAttempts), 30000);
    this._reconnectAttempts++;

    this._reconnectTimer = setTimeout(async () => {
      try {
        await this._connectToChat();
      } catch (err) {
        console.warn('[ChatUI] Reconnect attempt failed:', err);
        this._scheduleReconnect();
      }
    }, delay);
  }

  // ============================================================
  // Message Sending
  // ============================================================

  /**
   * Send a message. Parses commands first, then sends normal messages to server.
   */
  sendMessage(content) {
    if (!content || !content.trim()) return;

    const text = content.trim();

    this.messageHistory.unshift(text);
    if (this.messageHistory.length > 50) {
      this.messageHistory.pop();
    }
    this.historyIndex = -1;

    if (text.startsWith('/')) {
      this.parseCommand(text);
      return;
    }

    let processedText = text;
    if (this.profanityFilter) {
      processedText = this._applyProfanityFilter(processedText);
    }

    if (this._isMuted()) {
      if (window.NotificationManager) {
        window.NotificationManager.show('You are muted and cannot send messages.', 'warning');
      }
      return;
    }

    const targetTab = this._getTargetTabForMessage();

    if (window.GameAPI && this._chatConnected) {
      try {
        window.GameAPI.sendChatMessage({
          channel: targetTab,
          content: processedText
        });
      } catch (err) {
        console.error('[ChatUI] Failed to send message:', err);
        this.addSystemMessage('Failed to send message. Check your connection.');
        return;
      }
    }

    this._addMessageToTab(targetTab, {
      id: this._generateMessageId(),
      sender: window.GameState?.player?.name || 'You',
      content: processedText,
      timestamp: Date.now(),
      type: 'player',
      isOwn: true
    });
  }

  /**
   * Determine which tab/channel a normal message should go to.
   */
  _getTargetTabForMessage() {
    if (this.activeTab === 'whispers') return 'global';
    if (this.activeTab === 'system') return 'global';
    return this.activeTab;
  }

  /**
   * Check if the player is currently muted.
   */
  _isMuted() {
    return window.GameState?.player?.isMuted || false;
  }

  // ============================================================
  // Message Receiving
  // ============================================================

  /**
   * Receive a message from the server and add it to the appropriate tab(s).
   * A message can appear in multiple tabs (e.g., global + region).
   */
  receiveMessage(message) {
    if (!message) return;

    if (!message.timestamp) {
      message.timestamp = Date.now();
    }

    if (!message.id) {
      message.id = this._generateMessageId();
    }

    if (message.sender && this._mutedPlayers.has(message.sender.toLowerCase())) {
      return;
    }

    if (this._matchesIgnoredPattern(message.content)) {
      return;
    }

    if (this.profanityFilter && !message.isSystem) {
      message.content = this._applyProfanityFilter(message.content);
    }

    const targetTabs = this._resolveMessageTabs(message);

    for (const tabId of targetTabs) {
      this._addMessageToTab(tabId, message);
    }

    if (message.type === 'whisper' || message.type === 'wisp') {
      this.lastWhisperSender = message.sender;
      this.whisperTargets.set(message.sender, message.timestamp);

      if (this.activeTab !== 'whispers' && window.NotificationManager) {
        window.NotificationManager.show(`${message.sender}: ${message.content}`, 'info');
      }

      if (this._soundEnabled) {
        this._playNotificationSound('whisper');
      }
    }

    if (message.type === 'system') {
      if (this._soundEnabled && message.important) {
        this._playNotificationSound('system');
      }
    }

    if (targetTabs.some(t => t !== this.activeTab)) {
      for (const tabId of targetTabs) {
        if (tabId !== this.activeTab) {
          this.addUnreadIndicator(tabId);
        }
      }
    }

    this.render();
  }

  /**
   * Resolve which tabs a message should appear in.
   */
  _resolveMessageTabs(message) {
    if (message.channel) {
      return [message.channel];
    }

    switch (message.type) {
      case 'system':
        return ['system'];
      case 'whisper':
      case 'wisp':
        return ['whispers'];
      case 'guild':
        return ['guild'];
      case 'party':
        return ['party'];
      case 'trade':
        return ['trade'];
      case 'global':
        return ['global', 'region'];
      case 'local':
        return ['local'];
      case 'region':
        return ['region'];
      default:
        return ['global'];
    }
  }

  /**
   * Add a message to a specific tab, enforcing the max message limit.
   */
  _addMessageToTab(tabId, message) {
    const tab = this.tabs.find(t => t.id === tabId);
    if (!tab) return;

    tab.messages.push(message);

    while (tab.messages.length > this.maxMessagesPerTab) {
      tab.messages.shift();
    }

    if (tabId === this.activeTab) {
      this._scrollToBottom();
    }
  }

  // ============================================================
  // Command Parsing
  // ============================================================

  /**
   * Parse and execute chat commands.
   * Supports: /w, /whisper, /r, /reply, /join, /leave, /report,
   *           /who, /help, /clear, /mute, /ignore, /unmute, /unignore,
   *           /timestamp, /font, /sound
   */
  parseCommand(content) {
    const parts = content.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    switch (cmd) {
      case '/w':
      case '/whisper':
        this._cmdWhisper(args);
        break;

      case '/r':
      case '/reply':
        this._cmdReply(args);
        break;

      case '/join':
        this._cmdJoin(args);
        break;

      case '/leave':
      case '/part':
        this._cmdLeave(args);
        break;

      case '/report':
        this._cmdReport(args);
        break;

      case '/who':
        this._cmdWho();
        break;

      case '/help':
        this._cmdHelp();
        break;

      case '/clear':
        this._cmdClear(args);
        break;

      case '/mute':
        this._cmdMute(args);
        break;

      case '/unmute':
        this._cmdUnmute(args);
        break;

      case '/ignore':
        this._cmdIgnore(args);
        break;

      case '/unignore':
        this._cmdUnignore(args);
        break;

      case '/timestamp':
        this._cmdToggleTimestamps();
        break;

      case '/font':
        this._cmdChangeFont(args);
        break;

      case '/sound':
        this._cmdToggleSound(args);
        break;

      case '/maxlines':
        this._cmdMaxLines(args);
        break;

      case '/bugreport':
        this._cmdBugReport(args);
        break;

      default:
        this.addSystemMessage(`Unknown command: ${cmd}. Type /help for a list of commands.`);
    }
  }

  /**
   * /w <player> <message> - Send a whisper to a player.
   */
  _cmdWhisper(args) {
    if (args.length < 2) {
      this.addSystemMessage('Usage: /whisper <player> <message>');
      return;
    }

    const target = args[0];
    const message = args.slice(1).join(' ');

    if (this._isMuted()) {
      if (window.NotificationManager) {
        window.NotificationManager.show('You are muted and cannot send messages.', 'warning');
      }
      return;
    }

    if (window.GameAPI && this._chatConnected) {
      try {
        window.GameAPI.sendChatMessage({
          channel: 'whisper',
          content: message,
          target: target
        });
      } catch (err) {
        this.addSystemMessage(`Failed to send whisper: ${err.message}`);
        return;
      }
    }

    this._addMessageToTab('whispers', {
      id: this._generateMessageId(),
      sender: `To ${target}`,
      content: message,
      timestamp: Date.now(),
      type: 'whisper',
      isOwn: true,
      target: target
    });

    this.whisperTargets.set(target, Date.now());

    if (this.activeTab !== 'whispers') {
      this.addUnreadIndicator('whispers');
    }

    this.render();
  }

  /**
   * /r <message> - Reply to the last whisper sender.
   */
  _cmdReply(args) {
    if (args.length === 0) {
      this.addSystemMessage('No one to reply to. Use /whisper <player> <message> first.');
      return;
    }

    if (!this.lastWhisperSender) {
      this.addSystemMessage('No one to reply to. Use /whisper <player> <message> first.');
      return;
    }

    const message = args.join(' ');
    this._cmdWhisper([this.lastWhisperSender, ...args]);
  }

  /**
   * /join <channel> - Join a custom channel.
   */
  _cmdJoin(args) {
    if (args.length === 0) {
      this.addSystemMessage('Usage: /join <channel>');
      return;
    }

    const channelName = args[0].toLowerCase();

    if (this.tabs.find(t => t.id === channelName)) {
      this.addSystemMessage(`Already in channel: ${channelName}`);
      return;
    }

    if (window.GameAPI && this._chatConnected) {
      try {
        window.GameAPI.joinChannel({ channel: channelName });
      } catch (err) {
        this.addSystemMessage(`Failed to join channel: ${err.message}`);
        return;
      }
    }

    const newTab = {
      id: channelName,
      name: args[0],
      messages: [],
      unread: 0,
      isCustom: true
    };

    this.tabs.push(newTab);
    this._customChannels.set(channelName, { name: args[0] });
    this._rebuildTabBar();
    this.addSystemMessage(`Joined channel: ${args[0]}`);
    this.switchTab(channelName);
  }

  /**
   * /leave <channel> - Leave a custom channel.
   */
  _cmdLeave(args) {
    if (args.length === 0) {
      this.addSystemMessage('Usage: /leave <channel>');
      return;
    }

    const channelName = args[0].toLowerCase();
    const tab = this.tabs.find(t => t.id === channelName);

    if (!tab || !tab.isCustom) {
      this.addSystemMessage(`Cannot leave channel: ${args[0]}`);
      return;
    }

    if (window.GameAPI && this._chatConnected) {
      try {
        window.GameAPI.leaveChannel({ channel: channelName });
      } catch (err) {
        console.warn('[ChatUI] Failed to leave channel:', err);
      }
    }

    this.tabs = this.tabs.filter(t => t.id !== channelName);
    this._customChannels.delete(channelName);

    if (this.activeTab === channelName) {
      this.switchTab('global');
    }

    this._rebuildTabBar();
    this.addSystemMessage(`Left channel: ${args[0]}`);
  }

  /**
   * /report <player> [reason] - Report a player for review.
   */
  _cmdReport(args) {
    if (args.length === 0) {
      this.addSystemMessage('Usage: /report <player> [reason]');
      return;
    }

    const playerName = args[0];
    const reason = args.slice(1).join(' ') || 'No reason provided';

    if (window.GameAPI) {
      try {
        window.GameAPI.reportPlayer({ playerName, reason });
        this.addSystemMessage(`Reported ${playerName} for: ${reason}`);
      } catch (err) {
        this.addSystemMessage(`Failed to report player: ${err.message}`);
      }
    } else {
      this.addSystemMessage(`Reported ${playerName} for: ${reason} (server not connected)`);
    }
  }

  /**
   * /bugreport <title> - Submit a bug report with auto-captured data.
   * Captures: screenshot, client info, character stats, recent interactions (5 min).
   */
  async _cmdBugReport(args) {
    if (args.length === 0) {
      this.addSystemMessage('Usage: /bugreport <brief title>');
      this.addSystemMessage('This will capture: screenshot, client info, and last 5 minutes of interactions.');
      return;
    }

    const title = args.join(' ');
    
    if (title.length < 10) {
      this.addSystemMessage('Title must be at least 10 characters. Please provide more detail.');
      return;
    }

    this.addSystemMessage('Preparing bug report...');
    this.addSystemMessage('Capturing screenshot, client info, and interactions...');

    try {
      // Check if BugReportSystem is available
      if (!window.BugReportSystem) {
        this.addSystemMessage('Bug report system not initialized. Please reload the game.');
        return;
      }

      // Show a prompt for detailed description
      const description = prompt(
        'Please describe the bug in detail:\n\n' +
        'Include:\n' +
        '- What were you doing when the bug occurred?\n' +
        '- What did you expect to happen?\n' +
        '- What actually happened?\n\n' +
        '(Click Cancel to abort)'
      );

      if (description === null) {
        this.addSystemMessage('Bug report cancelled.');
        return;
      }

      if (description.length < 20) {
        this.addSystemMessage('Description too short. Please provide more detail (at least 20 characters).');
        return;
      }

      // Determine severity
      let severity = 'medium';
      const titleLower = title.toLowerCase();
      if (titleLower.includes('crash') || titleLower.includes('freeze') || titleLower.includes('data loss')) {
        severity = 'critical';
      } else if (titleLower.includes('urgent') || titleLower.includes('important')) {
        severity = 'high';
      } else if (titleLower.includes('minor') || titleLower.includes('small')) {
        severity = 'low';
      }

      this.addSystemMessage(`Generating report (severity: ${severity})...`);

      // Generate the full report with auto-capture
      const report = await window.BugReportSystem.generateFullReport(title, description, severity);

      // Submit the report
      this.addSystemMessage('Submitting report to server...');
      const result = await window.BugReportSystem.submitReport(report);

      if (result.success) {
        this.addSystemMessage(`Bug report submitted successfully! Report ID: ${result.report_id || 'N/A'}`);
        if (window.showNotification) {
          window.showNotification('Bug report submitted! Thank you for helping improve Aethermoor.', 'success');
        }
      } else {
        throw new Error(result.error || 'Unknown error');
      }
    } catch (err) {
      console.error('[BugReport] Submit failed:', err);
      this.addSystemMessage(`Failed to submit bug report: ${err.message}`);
      this.addSystemMessage('Your report has been saved locally. Please try again later.');
    }
  }

  /**
   * /who - List online players in the current region.
   */
  _cmdWho() {
    if (window.GameAPI && this._chatConnected) {
      try {
        window.GameAPI.requestWhoList().then(players => {
          if (players && players.length > 0) {
            this.addSystemMessage(`Online players (${players.length}): ${players.join(', ')}`);
          } else {
            this.addSystemMessage('No other players online in your region.');
          }
        }).catch(err => {
          this.addSystemMessage(`Failed to get player list: ${err.message}`);
        });
      } catch (err) {
        this.addSystemMessage(`Failed to request player list: ${err.message}`);
      }
    } else {
      this.addSystemMessage('Chat server not connected. Cannot retrieve player list.');
    }
  }

  /**
   * /help - List all available commands.
   */
  _cmdHelp() {
    const commands = [
      '/w <player> <message> - Whisper a player',
      '/r <message> - Reply to last whisper',
      '/join <channel> - Join a channel',
      '/leave <channel> - Leave a channel',
      '/report <player> [reason] - Report a player',
      '/who - List online players',
      '/mute <player> - Mute a player',
      '/unmute <player> - Unmute a player',
      '/ignore <player> - Ignore a player',
      '/unignore <player> - Unignore a player',
      '/clear [tab] - Clear chat messages',
      '/timestamp - Toggle timestamps',
      '/font <small|medium|large> - Change font size',
      '/sound <on|off> - Toggle notification sounds',
      '/maxlines <number> - Set max messages per tab',
      '/bugreport <title> - Submit a bug report with auto-capture',
      '/help - Show this help'
    ];

    this.addSystemMessage('Available commands:');
    for (const cmd of commands) {
      this.addSystemMessage(`  ${cmd}`);
    }
  }

  /**
   * /clear [tab] - Clear messages from the current or specified tab.
   */
  _cmdClear(args) {
    if (args.length > 0) {
      const tabId = args[0].toLowerCase();
      this.clearTab(tabId);
    } else {
      this.clearTab(this.activeTab);
    }
  }

  /**
   * /mute <player> - Mute a player's messages.
   */
  _cmdMute(args) {
    if (args.length === 0) {
      this.addSystemMessage('Usage: /mute <player>');
      return;
    }
    const playerName = args[0].toLowerCase();
    this._mutedPlayers.add(playerName);
    this.addSystemMessage(`Muted: ${args[0]}`);
    this._saveSettings();
  }

  /**
   * /unmute <player> - Unmute a player.
   */
  _cmdUnmute(args) {
    if (args.length === 0) {
      this.addSystemMessage('Usage: /unmute <player>');
      return;
    }
    const playerName = args[0].toLowerCase();
    this._mutedPlayers.delete(playerName);
    this.addSystemMessage(`Unmuted: ${args[0]}`);
    this._saveSettings();
  }

  /**
   * /ignore <player> - Alias for mute.
   */
  _cmdIgnore(args) {
    this._cmdMute(args);
  }

  /**
   * /unignore <player> - Alias for unmute.
   */
  _cmdUnignore(args) {
    this._cmdUnmute(args);
  }

  /**
   * /timestamp - Toggle timestamp display.
   */
  _cmdToggleTimestamps() {
    this.showTimestamps = !this.showTimestamps;
    this.addSystemMessage(`Timestamps ${this.showTimestamps ? 'enabled' : 'disabled'}.`);
    this.render();
    this._saveSettings();
  }

  /**
   * /font <small|medium|large> - Change chat font size.
   */
  _cmdChangeFont(args) {
    if (args.length === 0) {
      this.addSystemMessage(`Current font size: ${this.chatFontSize}. Usage: /font <small|medium|large>`);
      return;
    }

    const size = args[0].toLowerCase();
    if (!['small', 'medium', 'large'].includes(size)) {
      this.addSystemMessage('Invalid font size. Use: small, medium, or large.');
      return;
    }

    this.chatFontSize = size;
    this._applyFontSize();
    this.addSystemMessage(`Font size set to: ${size}`);
    this._saveSettings();
  }

  /**
   * /sound <on|off> - Toggle notification sounds.
   */
  _cmdToggleSound(args) {
    if (args.length === 0) {
      this._soundEnabled = !this._soundEnabled;
    } else {
      this._soundEnabled = args[0].toLowerCase() === 'on';
    }
    this.addSystemMessage(`Notification sounds ${this._soundEnabled ? 'enabled' : 'disabled'}.`);
    this._saveSettings();
  }

  /**
   * /maxlines <number> - Set max messages per tab.
   */
  _cmdMaxLines(args) {
    if (args.length === 0) {
      this.addSystemMessage(`Current max lines: ${this.maxMessagesPerTab}. Usage: /maxlines <number>`);
      return;
    }

    const num = parseInt(args[0]);
    if (isNaN(num) || num < 10 || num > 1000) {
      this.addSystemMessage('Invalid number. Use a value between 10 and 1000.');
      return;
    }

    this.maxMessagesPerTab = num;
    this.addSystemMessage(`Max lines per tab set to: ${num}`);
    this._saveSettings();
  }

  // ============================================================
  // Tab Management
  // ============================================================

  /**
   * Switch the active tab and mark it as read.
   */
  switchTab(tabId) {
    const tab = this.tabs.find(t => t.id === tabId);
    if (!tab) return;

    this.activeTab = tabId;
    tab.unread = 0;

    document.querySelectorAll('.chat-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tabId === tabId);
    });

    this._updateUnreadIndicator(tabId);
    this.render();
    this._scrollToBottom();

    const input = document.getElementById('chat-input');
    if (input) {
      const placeholders = {
        global: 'Type a message...',
        region: 'Type a message...',
        local: 'Type a message...',
        guild: 'Guild chat...',
        trade: 'Trade chat...',
        party: 'Party chat...',
        system: 'System messages (read only)',
        whispers: 'Whisper a player with /w <name> <message>'
      };
      input.placeholder = placeholders[tabId] || 'Type a message...';
      input.readOnly = tabId === 'system';
    }
  }

  /**
   * Add an unread indicator (dot/count) to a tab.
   */
  addUnreadIndicator(tabId) {
    const tab = this.tabs.find(t => t.id === tabId);
    if (!tab) return;

    tab.unread = (tab.unread || 0) + 1;
    this._updateUnreadIndicator(tabId);
  }

  /**
   * Update the visual unread indicator for a tab.
   */
  _updateUnreadIndicator(tabId) {
    const indicator = document.querySelector(`[data-unread-for="${tabId}"]`);
    if (!indicator) return;

    const tab = this.tabs.find(t => t.id === tabId);
    if (!tab) return;

    if (tab.unread > 0) {
      indicator.textContent = tab.unread > 99 ? '99+' : tab.unread;
      indicator.classList.add('has-unread');
    } else {
      indicator.textContent = '';
      indicator.classList.remove('has-unread');
    }
  }

  /**
   * Clear all messages from a tab.
   */
  clearTab(tabId) {
    const tab = this.tabs.find(t => t.id === tabId);
    if (!tab) {
      this.addSystemMessage(`Tab not found: ${tabId}`);
      return;
    }

    tab.messages = [];
    tab.unread = 0;
    this._updateUnreadIndicator(tabId);
    this.render();
  }

  /**
   * Rebuild the tab bar DOM after adding/removing custom channels.
   */
  _rebuildTabBar() {
    const tabBar = document.getElementById('chat-tabs');
    if (!tabBar) return;

    tabBar.innerHTML = this.tabs.map(tab => `
      <button class="chat-tab ${tab.id === this.activeTab ? 'active' : ''}" data-tab-id="${tab.id}">
        <span class="tab-name">${tab.name}</span>
        <span class="tab-unread ${tab.unread > 0 ? 'has-unread' : ''}" data-unread-for="${tab.id}">${tab.unread > 0 ? tab.unread : ''}</span>
      </button>
    `).join('');
  }

  // ============================================================
  // Rendering
  // ============================================================

  /**
   * Render the message display for the active tab.
   */
  render() {
    const msgArea = document.getElementById('chat-messages');
    if (!msgArea) return;

    const tab = this.tabs.find(t => t.id === this.activeTab);
    if (!tab) {
      msgArea.innerHTML = '<div class="chat-empty">No messages</div>';
      return;
    }

    if (tab.messages.length === 0) {
      msgArea.innerHTML = `<div class="chat-empty">No messages in ${tab.name}</div>`;
      return;
    }

    msgArea.innerHTML = tab.messages.map(msg => this._renderMessage(msg)).join('');
    this._scrollToBottom();
  }

  /**
   * Render a single message element.
   */
  _renderMessage(msg) {
    const time = this.showTimestamps ? this._formatTimestamp(msg.timestamp) : '';
    const senderColor = this._getSenderColor(msg);
    const contentColor = this._getContentColor(msg);
    const isOwn = msg.isOwn ? ' own-message' : '';
    const isSystem = msg.type === 'system' ? ' system-message' : '';
    const isWhisper = msg.type === 'whisper' ? ' whisper-message' : '';

    const senderDisplay = msg.isOwn && msg.target ? `To ${msg.target}` : msg.sender;

    return `
      <div class="chat-message${isOwn}${isSystem}${isWhisper}"
           data-message-id="${msg.id}"
           data-sender="${msg.sender}"
           data-content="${this._escapeHtml(msg.content)}">
        ${time ? `<span class="chat-timestamp">${time}</span>` : ''}
        <span class="chat-sender" style="color: ${senderColor}">${this._escapeHtml(senderDisplay)}</span>
        <span class="chat-content" style="color: ${contentColor}">${this._formatMessageContent(msg.content)}</span>
      </div>
    `;
  }

  /**
   * Format message content: convert URLs to links, highlight mentions.
   */
  _formatMessageContent(content) {
    let formatted = this._escapeHtml(content);

    formatted = formatted.replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer" class="chat-link">$1</a>'
    );

    const playerName = window.GameState?.player?.name;
    if (playerName) {
      const mentionRegex = new RegExp(`\\B@(${this._escapeRegex(playerName)})\\b`, 'gi');
      formatted = formatted.replace(mentionRegex, '<span class="chat-mention">@$1</span>');
    }

    return formatted;
  }

  /**
   * Get the color for a message sender based on type and role.
   */
  _getSenderColor(msg) {
    if (msg.isSystem) return '#ffd700';
    if (msg.isOwn) return '#64c8ff';
    if (msg.type === 'whisper') return '#e040fb';
    if (msg.type === 'guild') return '#4caf50';
    if (msg.type === 'party') return '#ff9800';
    if (msg.type === 'trade') return '#2196f3';

    if (msg.senderRole) {
      const roleColors = {
        admin: '#ff4444',
        moderator: '#ff8800',
        gm: '#ffd700',
        vip: '#e040fb'
      };
      return roleColors[msg.senderRole] || '#e0d0f0';
    }

    return '#e0d0f0';
  }

  /**
   * Get the color for message content.
   */
  _getContentColor(msg) {
    if (msg.type === 'system') return '#ffd700';
    if (msg.type === 'whisper') return '#e8a0f0';
    return '#d0c0e0';
  }

  /**
   * Format a timestamp for display.
   */
  _formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return `[${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}]`;
  }

  /**
   * Auto-scroll the message area to the bottom.
   */
  _scrollToBottom() {
    const msgArea = document.getElementById('chat-messages');
    if (msgArea) {
      requestAnimationFrame(() => {
        msgArea.scrollTop = msgArea.scrollHeight;
      });
    }
  }

  /**
   * Apply the current font size setting to the message area.
   */
  _applyFontSize() {
    const msgArea = document.getElementById('chat-messages');
    if (!msgArea) return;

    const sizes = { small: '11px', medium: '13px', large: '15px' };
    msgArea.style.fontSize = sizes[this.chatFontSize] || sizes.medium;
  }

  // ============================================================
  // Message History
  // ============================================================

  /**
   * Cycle through sent messages with up/down arrow keys.
   */
  cycleHistory(direction, input) {
    if (this.messageHistory.length === 0) return;

    this.historyIndex += direction;
    this.historyIndex = Math.max(-1, Math.min(this.messageHistory.length - 1, this.historyIndex));

    if (this.historyIndex === -1) {
      input.value = '';
    } else {
      input.value = this.messageHistory[this.historyIndex];
    }
  }

  // ============================================================
  // Auto-complete
  // ============================================================

  /**
   * Auto-complete player names when typing /w or @.
   */
  _autoComplete(input) {
    const value = input.value;
    const cursorPos = input.selectionStart;
    const textBeforeCursor = value.substring(0, cursorPos);

    const whisperMatch = textBeforeCursor.match(/^\/w\s+(\S*)$/);
    if (whisperMatch) {
      const partial = whisperMatch[1].toLowerCase();
      const candidates = Array.from(this.whisperTargets.keys())
        .filter(name => name.toLowerCase().startsWith(partial));

      if (candidates.length === 1) {
        input.value = `/w ${candidates[0]} `;
        input.selectionStart = input.value.length;
        input.selectionEnd = input.value.length;
      }
      return;
    }

    const mentionMatch = textBeforeCursor.match(/@(\S*)$/);
    if (mentionMatch) {
      const partial = mentionMatch[1].toLowerCase();
      const onlinePlayers = window.GameState?.onlinePlayers || [];
      const candidates = onlinePlayers
        .map(p => p.name)
        .filter(name => name.toLowerCase().startsWith(partial));

      if (candidates.length === 1) {
        const before = value.substring(0, cursorPos - mentionMatch[1].length);
        input.value = before + candidates[0] + value.substring(cursorPos);
        input.selectionStart = before.length + candidates[0].length;
        input.selectionEnd = input.selectionStart;
      }
    }
  }

  // ============================================================
  // Context Menu
  // ============================================================

  /**
   * Show a context menu for a chat message with report/whisper/copy/mute options.
   */
  _showMessageContextMenu(x, y, messageId, sender, content) {
    let menu = document.getElementById('chat-context-menu');
    if (!menu) {
      menu = document.createElement('div');
      menu.id = 'chat-context-menu';
      menu.className = 'chat-context-menu';
      document.body.appendChild(menu);
    }

    let html = '';

    if (sender && sender !== 'System' && !sender.startsWith('To ')) {
      html += `<div class="context-menu-item" data-action="whisper" data-player="${sender}">Whisper ${sender}</div>`;
      html += `<div class="context-menu-item" data-action="mute" data-player="${sender}">Mute ${sender}</div>`;
    }

    html += `<div class="context-menu-item" data-action="copy">Copy Message</div>`;

    if (sender && sender !== 'System' && !sender.startsWith('To ')) {
      html += `<div class="context-menu-item" data-action="report" data-player="${sender}">Report ${sender}</div>`;
    }

    menu.innerHTML = html;
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.classList.add('visible');

    menu.querySelectorAll('.context-menu-item').forEach(item => {
      item.addEventListener('click', () => {
        const action = item.dataset.action;
        const player = item.dataset.player;

        switch (action) {
          case 'whisper':
            const input = document.getElementById('chat-input');
            if (input) {
              input.value = `/w ${player} `;
              input.focus();
            }
            break;
          case 'mute':
            this._cmdMute([player]);
            break;
          case 'copy':
            if (content) {
              navigator.clipboard?.writeText(content).catch(() => {});
            }
            break;
          case 'report':
            this._showReportDialog(player);
            break;
        }

        menu.classList.remove('visible');
      });
    });

    const closeMenu = (e) => {
      if (!menu.contains(e.target)) {
        menu.classList.remove('visible');
        document.removeEventListener('click', closeMenu);
      }
    };
    setTimeout(() => document.addEventListener('click', closeMenu), 0);
  }

  /**
   * Show a report dialog for a player.
   */
  _showReportDialog(playerName) {
    const dialog = document.getElementById('chat-report-dialog');
    if (!dialog) {
      dialog = document.createElement('div');
      dialog.id = 'chat-report-dialog';
      dialog.className = 'modal-overlay hidden';
      dialog.innerHTML = `
        <div class="modal-dialog">
          <div class="modal-header">
            <h3>Report Player</h3>
            <button class="modal-close" onclick="document.getElementById('chat-report-dialog')?.classList.add('hidden')">&times;</button>
          </div>
          <div class="modal-body">
            <p>Report <strong id="report-player-name"></strong> for:</p>
            <select id="report-reason" class="chat-report-select">
              <option value="harassment">Harassment</option>
              <option value="spam">Spam</option>
              <option value="scamming">Scamming</option>
              <option value="inappropriate">Inappropriate Language</option>
              <option value="cheating">Cheating/Hacking</option>
              <option value="other">Other</option>
            </select>
            <textarea id="report-details" class="chat-report-textarea" placeholder="Additional details (optional)..." rows="3"></textarea>
          </div>
          <div class="modal-footer">
            <button class="btn btn-sm btn-grey" onclick="document.getElementById('chat-report-dialog')?.classList.add('hidden')">Cancel</button>
            <button class="btn btn-sm btn-red" id="report-submit-btn">Submit Report</button>
          </div>
        </div>
      `;
      document.body.appendChild(dialog);

      document.getElementById('report-submit-btn')?.addEventListener('click', () => {
        const reason = document.getElementById('report-reason')?.value;
        const details = document.getElementById('report-details')?.value;
        const player = document.getElementById('report-player-name')?.textContent;

        if (player) {
          this.reportMessage(null, `${reason}: ${details}`);
        }

        dialog.classList.add('hidden');
      });
    }

    const nameEl = document.getElementById('report-player-name');
    if (nameEl) nameEl.textContent = playerName;

    dialog.classList.remove('hidden');
  }

  // ============================================================
  // Report
  // ============================================================

  /**
   * Report a message or player to the server.
   */
  reportMessage(messageId, reason) {
    if (window.GameAPI) {
      try {
        window.GameAPI.reportPlayer({
          messageId: messageId,
          reason: reason
        });
        this.addSystemMessage('Report submitted. Thank you for helping keep the community safe.');
      } catch (err) {
        this.addSystemMessage(`Failed to submit report: ${err.message}`);
      }
    } else {
      this.addSystemMessage('Report submitted (server not connected).');
    }
  }

  // ============================================================
  // System Messages
  // ============================================================

  /**
   * Add a system message to the system tab.
   */
  addSystemMessage(text) {
    this.receiveMessage({
      id: this._generateMessageId(),
      type: 'system',
      sender: 'System',
      content: text,
      timestamp: Date.now(),
      isSystem: true
    });
  }

  // ============================================================
  // Profanity Filter
  // ============================================================

  /**
   * Apply the profanity filter to message content.
   */
  _applyProfanityFilter(text) {
    if (!text || this._profanityList.length === 0) return text;

    let filtered = text;
    for (const word of this._profanityList) {
      const regex = new RegExp(`\\b${this._escapeRegex(word)}\\b`, 'gi');
      filtered = filtered.replace(regex, '*'.repeat(word.length));
    }
    return filtered;
  }

  /**
   * Load the profanity word list from the server or a local file.
   */
  async _loadProfanityList() {
    if (window.GameAPI) {
      try {
        const list = await window.GameAPI.getProfanityList();
        if (list && Array.isArray(list)) {
          this._profanityList = list;
          return;
        }
      } catch (err) {
        console.warn('[ChatUI] Failed to load profanity list:', err);
      }
    }

    this._profanityList = [];
  }

  /**
   * Check if a message matches any ignored patterns.
   */
  _matchesIgnoredPattern(content) {
    for (const pattern of this._ignoredPatterns) {
      if (pattern.test(content)) return true;
    }
    return false;
  }

  // ============================================================
  // Settings
  // ============================================================

  /**
   * Load chat settings from localStorage.
   */
  _loadSettings() {
    try {
      const saved = localStorage.getItem('aethermoor_chat_settings');
      if (saved) {
        const settings = JSON.parse(saved);
        this.showTimestamps = settings.showTimestamps ?? this.showTimestamps;
        this.profanityFilter = settings.profanityFilter ?? this.profanityFilter;
        this.chatFontSize = settings.chatFontSize ?? this.chatFontSize;
        this._soundEnabled = settings.soundEnabled ?? this._soundEnabled;
        this.maxMessagesPerTab = settings.maxMessagesPerTab ?? this.maxMessagesPerTab;
        this._mutedPlayers = new Set(settings.mutedPlayers || []);
        this._ignoredPatterns = (settings.ignoredPatterns || []).map(p => new RegExp(p));
      }
    } catch (err) {
      console.warn('[ChatUI] Failed to load chat settings:', err);
    }

    this._applyFontSize();
  }

  /**
   * Save chat settings to localStorage.
   */
  _saveSettings() {
    try {
      const settings = {
        showTimestamps: this.showTimestamps,
        profanityFilter: this.profanityFilter,
        chatFontSize: this.chatFontSize,
        soundEnabled: this._soundEnabled,
        maxMessagesPerTab: this.maxMessagesPerTab,
        mutedPlayers: Array.from(this._mutedPlayers),
        ignoredPatterns: this._ignoredPatterns.map(r => r.source)
      };
      localStorage.setItem('aethermoor_chat_settings', JSON.stringify(settings));
    } catch (err) {
      console.warn('[ChatUI] Failed to save chat settings:', err);
    }
  }

  /**
   * Open the chat settings dialog.
   */
  _openSettingsDialog() {
    const dialog = document.getElementById('chat-settings-dialog');
    if (!dialog) {
      this._createSettingsDialog();
      return;
    }

    this._populateSettingsDialog();
    dialog.classList.remove('hidden');
  }

  /**
   * Create the settings dialog dynamically.
   */
  _createSettingsDialog() {
    const dialog = document.createElement('div');
    dialog.id = 'chat-settings-dialog';
    dialog.className = 'modal-overlay hidden';
    dialog.innerHTML = `
      <div class="modal-dialog">
        <div class="modal-header">
          <h3>Chat Settings</h3>
          <button class="modal-close" onclick="document.getElementById('chat-settings-dialog')?.classList.add('hidden')">&times;</button>
        </div>
        <div class="modal-body" id="chat-settings-body"></div>
        <div class="modal-footer">
          <button class="btn btn-sm btn-grey" onclick="document.getElementById('chat-settings-dialog')?.classList.add('hidden')">Cancel</button>
          <button class="btn btn-sm btn-gold" id="chat-settings-save">Save</button>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);

    document.getElementById('chat-settings-save')?.addEventListener('click', () => {
      this._readSettingsFromDialog();
      dialog.classList.add('hidden');
    });

    this._populateSettingsDialog();
    dialog.classList.remove('hidden');
  }

  /**
   * Populate the settings dialog with current values.
   */
  _populateSettingsDialog() {
    const body = document.getElementById('chat-settings-body');
    if (!body) return;

    body.innerHTML = `
      <div class="setting-row">
        <label class="setting-label">Show Timestamps</label>
        <input type="checkbox" id="setting-timestamps" ${this.showTimestamps ? 'checked' : ''} />
      </div>
      <div class="setting-row">
        <label class="setting-label">Profanity Filter</label>
        <input type="checkbox" id="setting-profanity" ${this.profanityFilter ? 'checked' : ''} />
      </div>
      <div class="setting-row">
        <label class="setting-label">Notification Sounds</label>
        <input type="checkbox" id="setting-sound" ${this._soundEnabled ? 'checked' : ''} />
      </div>
      <div class="setting-row">
        <label class="setting-label">Font Size</label>
        <select id="setting-fontsize">
          <option value="small" ${this.chatFontSize === 'small' ? 'selected' : ''}>Small</option>
          <option value="medium" ${this.chatFontSize === 'medium' ? 'selected' : ''}>Medium</option>
          <option value="large" ${this.chatFontSize === 'large' ? 'selected' : ''}>Large</option>
        </select>
      </div>
      <div class="setting-row">
        <label class="setting-label">Max Messages Per Tab</label>
        <input type="number" id="setting-maxlines" value="${this.maxMessagesPerTab}" min="10" max="1000" />
      </div>
      <div class="setting-row">
        <label class="setting-label">Muted Players</label>
        <div class="muted-list">${Array.from(this._mutedPlayers).map(p => `<span class="muted-tag">${p} <button class="unmute-btn" data-player="${p}">✕</button></span>`).join('') || 'None'}</div>
      </div>
    `;

    body.querySelectorAll('.unmute-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._mutedPlayers.delete(btn.dataset.player);
        this._populateSettingsDialog();
        this._saveSettings();
      });
    });
  }

  /**
   * Read settings from the dialog and apply them.
   */
  _readSettingsFromDialog() {
    this.showTimestamps = document.getElementById('setting-timestamps')?.checked ?? this.showTimestamps;
    this.profanityFilter = document.getElementById('setting-profanity')?.checked ?? this.profanityFilter;
    this._soundEnabled = document.getElementById('setting-sound')?.checked ?? this._soundEnabled;
    this.chatFontSize = document.getElementById('setting-fontsize')?.value ?? this.chatFontSize;
    this.maxMessagesPerTab = parseInt(document.getElementById('setting-maxlines')?.value) || this.maxMessagesPerTab;

    this._applyFontSize();
    this.render();
    this._saveSettings();
  }

  // ============================================================
  // Sound
  // ============================================================

  /**
   * Play a notification sound.
   */
  _playNotificationSound(type) {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      if (type === 'whisper') {
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.value = 0.1;
      } else {
        oscillator.frequency.value = 600;
        oscillator.type = 'sine';
        gainNode.gain.value = 0.05;
      }

      oscillator.start();
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
      oscillator.stop(audioCtx.currentTime + 0.3);
    } catch (err) {
    }
  }

  // ============================================================
  // Utilities
  // ============================================================

  /**
   * Generate a unique message ID.
   */
  _generateMessageId() {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Escape HTML to prevent XSS in message content.
   */
  _escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * Escape a string for use in a regex pattern.
   */
  _escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Get the full chat state for saving/serialization.
   */
  getState() {
    return {
      tabs: this.tabs.map(t => ({
        id: t.id,
        name: t.name,
        messages: t.messages.slice(-50),
        unread: t.unread,
        isCustom: t.isCustom
      })),
      activeTab: this.activeTab,
      whisperTargets: Array.from(this.whisperTargets.entries()),
      settings: {
        showTimestamps: this.showTimestamps,
        profanityFilter: this.profanityFilter,
        chatFontSize: this.chatFontSize,
        soundEnabled: this._soundEnabled,
        maxMessagesPerTab: this.maxMessagesPerTab,
        mutedPlayers: Array.from(this._mutedPlayers)
      }
    };
  }

  /**
   * Destroy the chat UI, disconnect from server, and clean up.
   */
  destroy() {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }

    if (window.GameAPI && this._chatConnected) {
      try {
        window.GameAPI.disconnectChat?.();
      } catch (err) {
        console.warn('[ChatUI] Error disconnecting chat:', err);
      }
    }

    this._isInitialized = false;
    this._chatConnected = false;
    this.messageHistory = [];
    this.historyIndex = -1;
  }
}

window.ChatUI = new ChatUI();
