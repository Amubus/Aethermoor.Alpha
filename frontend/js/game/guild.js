/**
 * Aethermoor - Guild UI (Phase 3)
 * 
 * Guild management panel with:
 * - Member list with ranks, online status, promotion/demotion/kick
 * - Mission board with acceptance, progress tracking, and rewards
 * - Guild chat with message history
 * - Guild stash with deposit/withdraw permissions
 * - Guild creation form
 * - Guild info and settings
 * 
 * References:
 * - window.GameState: Player guild membership, permissions
 * - window.GameAPI: Server communication (guild actions)
 * - window.PanelManager: Panel open/close management
 * - window.NotificationManager: Toast notifications
 * - window.TooltipManager: Item tooltip display for stash
 */
class GuildUI {
  constructor() {
    this.guild = null;
    this.members = [];
    this.missions = [];
    this.stash = [];
    this.chatMessages = [];
    this.activeTab = 'members'; // members, missions, chat, stash, info
    this.isCreating = false;
    this.creationForm = { name: '', tag: '', description: '' };
    this.creationErrors = [];
    this.chatInput = '';
    this.missionFilter = 'all'; // all, available, active, completed
    this.memberSort = 'rank'; // rank, level, name, online
    this.memberSortDir = 'asc';
    this.isLoading = false;
    this.pendingInvite = null;
    this._chatAutoScroll = true;
    this._chatUnreadCount = 0;
  }

  // ─── Initialization ───────────────────────────────────────────────

  /**
   * Build the guild panel DOM, bind events, and load initial data.
   */
  init() {
    this._buildPanel();
    this._bindEvents();
    this._registerGuildUpdateHandler();
    this.loadGuildData();
  }

  /**
   * Construct the full guild panel HTML structure.
   * Creates: guild header, tab navigation, member list, mission board,
   * chat area, stash grid, creation form, and info/settings panel.
   */
  _buildPanel() {
    const container = document.getElementById('guild-panel');
    if (!container) return;

    container.innerHTML = `
      <!-- Guild Panel Header -->
      <div class="guild-panel-header">
        <div class="guild-header-info">
          <div id="guild-icon" class="guild-icon hidden"></div>
          <div class="guild-title-area">
            <h2 id="guild-name-display" class="guild-name">No Guild</h2>
            <span id="guild-tag-display" class="guild-tag hidden">[TAG]</span>
            <span id="guild-level-display" class="guild-level hidden">Level 1</span>
            <span id="guild-member-count" class="guild-member-count hidden">0 / 50 Members</span>
          </div>
        </div>
        <div class="guild-header-actions">
          <button id="guild-create-btn" class="btn btn-gold hidden" title="Create a new guild">
            + Create Guild
          </button>
          <button id="guild-invite-btn" class="btn btn-primary hidden" title="Invite a player">
            Invite Player
          </button>
          <button id="guild-close-btn" class="btn btn-close" title="Close guild panel">&times;</button>
        </div>
      </div>

      <!-- Tab Navigation -->
      <div class="guild-tabs">
        <button class="tab-btn active" data-tab="members" title="View guild members">
          Members
          <span id="tab-members-count" class="tab-badge hidden">0</span>
        </button>
        <button class="tab-btn" data-tab="missions" title="View guild missions">
          Missions
          <span id="tab-missions-count" class="tab-badge hidden">0</span>
        </button>
        <button class="tab-btn" data-tab="chat" title="Guild chat">
          Chat
          <span id="tab-chat-count" class="tab-badge hidden">0</span>
        </button>
        <button class="tab-btn" data-tab="stash" title="Guild stash">
          Stash
        </button>
        <button class="tab-btn" data-tab="info" title="Guild info and settings">
          Info
        </button>
      </div>

      <!-- Tab Content Area -->
      <div class="guild-tab-content">
        <!-- Members Tab -->
        <div id="guild-tab-members" class="guild-tab-panel active">
          <div class="members-toolbar">
            <select id="member-sort-select" class="filter-select" title="Sort members by">
              <option value="rank">Sort: Rank</option>
              <option value="level">Sort: Level</option>
              <option value="name">Sort: Name</option>
              <option value="online">Sort: Online Status</option>
            </select>
            <button id="member-sort-dir-btn" class="btn btn-icon" title="Toggle sort direction">
              &#x2191;
            </button>
            <input
              type="text"
              id="member-search-input"
              class="search-input"
              placeholder="Search members..."
              autocomplete="off"
            />
          </div>
          <div id="guild-members-list" class="guild-members-list">
            <div class="guild-loading">Loading members...</div>
          </div>
        </div>

        <!-- Missions Tab -->
        <div id="guild-tab-missions" class="guild-tab-panel">
          <div class="missions-toolbar">
            <select id="mission-filter-select" class="filter-select" title="Filter missions">
              <option value="all">All Missions</option>
              <option value="available">Available</option>
              <option value="active">In Progress</option>
              <option value="completed">Completed</option>
            </select>
            <button id="mission-refresh-btn" class="btn btn-secondary" title="Refresh missions">
              Refresh
            </button>
          </div>
          <div id="guild-missions-list" class="guild-missions-list">
            <div class="guild-loading">Loading missions...</div>
          </div>
        </div>

        <!-- Chat Tab -->
        <div id="guild-tab-chat" class="guild-tab-panel">
          <div id="guild-chat-messages" class="guild-chat-messages">
            <div class="chat-system-message">Welcome to guild chat!</div>
          </div>
          <div class="guild-chat-input-area">
            <input
              type="text"
              id="guild-chat-input"
              class="chat-input"
              placeholder="Type a message..."
              maxlength="500"
              autocomplete="off"
            />
            <button id="guild-chat-send-btn" class="btn btn-gold">Send</button>
          </div>
        </div>

        <!-- Stash Tab -->
        <div id="guild-tab-stash" class="guild-tab-panel">
          <div class="stash-toolbar">
            <span id="stash-info" class="stash-info-text">Stash: 0 / 100 slots used</span>
            <select id="stash-filter-select" class="filter-select" title="Filter stash items">
              <option value="all">All Items</option>
              <option value="weapon">Weapons</option>
              <option value="armor">Armor</option>
              <option value="jewel">Jewels</option>
              <option value="currency">Currency</option>
              <option value="flask">Flasks</option>
              <option value="gem">Gems</option>
            </select>
          </div>
          <div id="guild-stash-grid" class="guild-stash-grid">
            <div class="guild-loading">Loading stash...</div>
          </div>
          <div id="guild-stash-actions" class="guild-stash-actions hidden">
            <button id="stash-deposit-btn" class="btn btn-primary">Deposit Item</button>
            <button id="stash-withdraw-btn" class="btn btn-gold hidden">Withdraw Selected</button>
          </div>
        </div>

        <!-- Info Tab -->
        <div id="guild-tab-info" class="guild-tab-panel">
          <div id="guild-info-content" class="guild-info-content">
            <div class="guild-loading">Loading guild info...</div>
          </div>
        </div>
      </div>

      <!-- Guild Creation Form (overlay) -->
      <div id="guild-create-form" class="guild-create-form hidden">
        <div class="create-form-header">
          <h3>Create New Guild</h3>
          <button id="create-form-close" class="btn btn-close">&times;</button>
        </div>
        <div class="create-form-body">
          <div class="form-section">
            <label class="form-label" for="guild-create-name">Guild Name</label>
            <input
              type="text"
              id="guild-create-name"
              class="form-input"
              placeholder="Enter guild name"
              maxlength="30"
            />
            <span class="form-hint">3-30 characters, letters, numbers, and spaces only</span>
          </div>
          <div class="form-section">
            <label class="form-label" for="guild-create-tag">Guild Tag</label>
            <input
              type="text"
              id="guild-create-tag"
              class="form-input"
              placeholder="e.g. AET"
              maxlength="6"
            />
            <span class="form-hint">2-6 characters, letters and numbers only</span>
          </div>
          <div class="form-section">
            <label class="form-label" for="guild-create-description">Description</label>
            <textarea
              id="guild-create-description"
              class="form-textarea"
              placeholder="Describe your guild's purpose and goals..."
              maxlength="500"
              rows="4"
            ></textarea>
          </div>
          <div id="guild-create-errors" class="form-errors hidden"></div>
          <div class="guild-create-cost">
            Cost: <strong>1000 Gold</strong>
          </div>
          <button id="guild-create-submit-btn" class="btn btn-gold btn-block">
            Create Guild (1000 Gold)
          </button>
        </div>
      </div>

      <!-- Invite Player Modal (overlay) -->
      <div id="guild-invite-modal" class="guild-invite-modal hidden">
        <div class="modal-header">
          <h3>Invite Player</h3>
          <button id="invite-modal-close" class="btn btn-close">&times;</button>
        </div>
        <div class="modal-body">
          <div class="form-section">
            <label class="form-label" for="invite-player-input">Player Name</label>
            <input
              type="text"
              id="invite-player-input"
              class="form-input"
              placeholder="Enter player name"
              autocomplete="off"
            />
          </div>
          <button id="guild-invite-submit-btn" class="btn btn-gold btn-block">
            Send Invite
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Bind all DOM event listeners for the guild panel.
   */
  _bindEvents() {
    // Tab switching
    document.querySelectorAll('.guild-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._switchTab(btn.dataset.tab);
      });
    });

    // Member sorting
    document.getElementById('member-sort-select')?.addEventListener('change', (e) => {
      this.memberSort = e.target.value;
      this._renderMembers();
    });
    document.getElementById('member-sort-dir-btn')?.addEventListener('click', () => {
      this.memberSortDir = this.memberSortDir === 'asc' ? 'desc' : 'asc';
      const btn = document.getElementById('member-sort-dir-btn');
      if (btn) btn.textContent = this.memberSortDir === 'asc' ? '\u2191' : '\u2193';
      this._renderMembers();
    });
    document.getElementById('member-search-input')?.addEventListener('input', (e) => {
      this._renderMembers(e.target.value);
    });

    // Mission filtering
    document.getElementById('mission-filter-select')?.addEventListener('change', (e) => {
      this.missionFilter = e.target.value;
      this._renderMissions();
    });
    document.getElementById('mission-refresh-btn')?.addEventListener('click', () => {
      this.loadMissions();
    });

    // Chat
    document.getElementById('guild-chat-send-btn')?.addEventListener('click', () => {
      this._sendChatMessage();
    });
    document.getElementById('guild-chat-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this._sendChatMessage();
      }
    });

    // Stash
    document.getElementById('stash-filter-select')?.addEventListener('change', () => {
      this._renderStash();
    });
    document.getElementById('stash-deposit-btn')?.addEventListener('click', () => {
      this._openDepositItemSelector();
    });
    document.getElementById('stash-withdraw-btn')?.addEventListener('click', () => {
      this._withdrawSelectedItem();
    });

    // Create guild
    document.getElementById('guild-create-btn')?.addEventListener('click', () => {
      this._openCreateForm();
    });
    document.getElementById('create-form-close')?.addEventListener('click', () => {
      this._closeCreateForm();
    });
    document.getElementById('guild-create-submit-btn')?.addEventListener('click', () => {
      this._submitCreateGuild();
    });

    // Invite player
    document.getElementById('guild-invite-btn')?.addEventListener('click', () => {
      this._openInviteModal();
    });
    document.getElementById('invite-modal-close')?.addEventListener('click', () => {
      this._closeInviteModal();
    });
    document.getElementById('guild-invite-submit-btn')?.addEventListener('click', () => {
      this._submitInvite();
    });
    document.getElementById('invite-player-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this._submitInvite();
      }
    });

    // Close button
    document.getElementById('guild-close-btn')?.addEventListener('click', () => {
      if (window.PanelManager) {
        window.PanelManager.close('guild');
      }
    });
  }

  /**
   * Register a WebSocket handler for real-time guild updates.
   */
  _registerGuildUpdateHandler() {
    if (!window.GameAPI || !window.GameAPI.onGuildUpdate) return;

    this._guildUpdateHandler = (data) => {
      switch (data.type) {
        case 'member_joined':
          this.members.push(data.member);
          this._addChatSystemMessage(`${data.member.name} joined the guild`);
          this.render();
          break;
        case 'member_left':
          this.members = this.members.filter(m => m.id !== data.memberId);
          this._addChatSystemMessage(`${data.memberName} left the guild`);
          this.render();
          break;
        case 'member_kicked':
          this.members = this.members.filter(m => m.id !== data.memberId);
          this._addChatSystemMessage(`${data.memberName} was removed from the guild`);
          this.render();
          break;
        case 'member_promoted':
          const member = this.members.find(m => m.id === data.memberId);
          if (member) member.rank = data.newRank;
          this._addChatSystemMessage(`${data.memberName} was promoted to ${data.newRank}`);
          this._renderMembers();
          break;
        case 'member_demoted':
          const demotedMember = this.members.find(m => m.id === data.memberId);
          if (demotedMember) demotedMember.rank = data.newRank;
          this._addChatSystemMessage(`${data.memberName} was demoted to ${data.newRank}`);
          this._renderMembers();
          break;
        case 'mission_accepted':
          this._updateMissionStatus(data.missionId, 'active');
          break;
        case 'mission_completed':
          this._updateMissionStatus(data.missionId, 'completed');
          this._addChatSystemMessage(`Guild mission "${data.missionName}" completed!`);
          break;
        case 'mission_progress':
          this._updateMissionProgress(data.missionId, data.progress);
          break;
        case 'stash_updated':
          this.stash = data.stash || [];
          this._renderStash();
          break;
        case 'chat_message':
          this._addChatMessage(data.message);
          break;
        case 'guild_disbanded':
          this._handleGuildDisbanded();
          break;
        case 'invite_received':
          this._handleGuildInvite(data.fromPlayer, data.guildName);
          break;
      }
    };

    window.GameAPI.onGuildUpdate(this._guildUpdateHandler);
  }

  // ─── Data Loading ─────────────────────────────────────────────────

  /**
   * Load all guild data from the server.
   * If the player is not in a guild, shows the create guild option.
   */
  async loadGuildData() {
    if (this.isLoading) return;
    this.isLoading = true;

    try {
      let response;
      if (window.GameAPI && window.GameAPI.getGuildData) {
        response = await window.GameAPI.getGuildData();
      } else {
        // Fallback: check GameState
        response = window.GameState?.player?.guild || null;
      }

      if (response && response.guild) {
        this.guild = response.guild;
        this.members = response.members || [];
        this.missions = response.missions || [];
        this.stash = response.stash || [];
        this.chatMessages = response.chatMessages || [];
        this._updateHeader();
        this.render();
      } else {
        this._showNoGuildState();
      }
    } catch (error) {
      console.error('[GuildUI] Failed to load guild data:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to load guild data', 'error');
      }
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Load guild missions from the server.
   */
  async loadMissions() {
    try {
      let response;
      if (window.GameAPI && window.GameAPI.getGuildMissions) {
        response = await window.GameAPI.getGuildMissions();
      } else {
        response = { missions: this.missions };
      }
      this.missions = response.missions || [];
      this._renderMissions();
    } catch (error) {
      console.error('[GuildUI] Failed to load missions:', error);
    }
  }

  // ─── Rendering ────────────────────────────────────────────────────

  /**
   * Master render function. Updates the active tab content.
   */
  render() {
    this._updateHeader();
    this._updateTabCounts();

    switch (this.activeTab) {
      case 'members':
        this._renderMembers();
        break;
      case 'missions':
        this._renderMissions();
        break;
      case 'chat':
        this._renderChat();
        break;
      case 'stash':
        this._renderStash();
        break;
      case 'info':
        this._renderInfo();
        break;
    }
  }

  /**
   * Update the guild header with name, tag, level, and member count.
   */
  _updateHeader() {
    const nameDisplay = document.getElementById('guild-name-display');
    const tagDisplay = document.getElementById('guild-tag-display');
    const levelDisplay = document.getElementById('guild-level-display');
    const memberCount = document.getElementById('guild-member-count');
    const guildIcon = document.getElementById('guild-icon');
    const createBtn = document.getElementById('guild-create-btn');
    const inviteBtn = document.getElementById('guild-invite-btn');

    if (this.guild) {
      if (nameDisplay) nameDisplay.textContent = this.guild.name;
      if (tagDisplay) {
        tagDisplay.textContent = `[${this.guild.tag}]`;
        tagDisplay.classList.remove('hidden');
      }
      if (levelDisplay) {
        levelDisplay.textContent = `Level ${this.guild.level || 1}`;
        levelDisplay.classList.remove('hidden');
      }
      if (memberCount) {
        memberCount.textContent = `${this.members.length} / ${this.guild.maxMembers || 50} Members`;
        memberCount.classList.remove('hidden');
      }
      if (guildIcon && this.guild.icon) {
        guildIcon.style.backgroundImage = `url(${this.guild.icon})`;
        guildIcon.classList.remove('hidden');
      }
      createBtn?.classList.add('hidden');
      inviteBtn?.classList.remove('hidden');
    } else {
      if (nameDisplay) nameDisplay.textContent = 'No Guild';
      tagDisplay?.classList.add('hidden');
      levelDisplay?.classList.add('hidden');
      memberCount?.classList.add('hidden');
      guildIcon?.classList.add('hidden');
      createBtn?.classList.remove('hidden');
      inviteBtn?.classList.add('hidden');
    }
  }

  /**
   * Update the tab badge counts.
   */
  _updateTabCounts() {
    const membersCount = document.getElementById('tab-members-count');
    const missionsCount = document.getElementById('tab-missions-count');

    if (membersCount) {
      membersCount.textContent = this.members.length;
      membersCount.classList.toggle('hidden', this.members.length === 0);
    }

    const availableMissions = this.missions.filter(m => m.status === 'available').length;
    if (missionsCount) {
      missionsCount.textContent = availableMissions;
      missionsCount.classList.toggle('hidden', availableMissions === 0);
    }
  }

  /**
   * Show the "no guild" state with a create guild button.
   */
  _showNoGuildState() {
    const membersList = document.getElementById('guild-members-list');
    if (membersList) {
      membersList.innerHTML = `
        <div class="guild-empty-state">
          <div class="empty-icon">&#x1F3F0;</div>
          <h3>You are not in a guild</h3>
          <p>Create your own guild or ask to be invited to one</p>
          <button class="btn btn-gold" onclick="window.GuildUI._openCreateForm()">
            Create Guild
          </button>
        </div>
      `;
    }
  }

  // ─── Tab Management ───────────────────────────────────────────────

  /**
   * Switch to a different tab and render its content.
   *
   * @param {string} tabName - The tab to switch to
   */
  _switchTab(tabName) {
    this.activeTab = tabName;

    // Update tab button states
    document.querySelectorAll('.guild-tabs .tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Update tab panel visibility
    document.querySelectorAll('.guild-tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `guild-tab-${tabName}`);
    });

    // Reset chat unread count when viewing chat tab
    if (tabName === 'chat') {
      this._chatUnreadCount = 0;
      const chatBadge = document.getElementById('tab-chat-count');
      if (chatBadge) chatBadge.classList.add('hidden');
    }

    this.render();
  }

  // ─── Members Tab ──────────────────────────────────────────────────

  /**
   * Render the member list with sorting, filtering, and action buttons.
   * Members are sorted by rank, then online status, then level by default.
   *
   * @param {string} searchTerm - Optional search term to filter members
   */
  _renderMembers(searchTerm = '') {
    const container = document.getElementById('guild-members-list');
    if (!container) return;

    if (!this.guild || this.members.length === 0) {
      container.innerHTML = '<div class="guild-empty-state"><p>No members yet</p></div>';
      return;
    }

    // Filter by search term
    let filtered = this.members;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = this.members.filter(m =>
        m.name.toLowerCase().includes(term) ||
        (m.class && m.class.toLowerCase().includes(term))
      );
    }

    // Sort members
    const playerRank = this._getPlayerRank();
    const rankOrder = { 'leader': 0, 'officer': 1, 'veteran': 2, 'member': 3, 'recruit': 4 };

    filtered.sort((a, b) => {
      let comparison = 0;

      switch (this.memberSort) {
        case 'rank':
          comparison = (rankOrder[a.rank] || 99) - (rankOrder[b.rank] || 99);
          break;
        case 'level':
          comparison = (b.level || 0) - (a.level || 0);
          break;
        case 'name':
          comparison = (a.name || '').localeCompare(b.name || '');
          break;
        case 'online':
          comparison = (b.online ? 1 : 0) - (a.online ? 1 : 0);
          break;
      }

      return this.memberSortDir === 'desc' ? -comparison : comparison;
    });

    container.innerHTML = `
      <div class="members-header">
        <span class="col-name">Name</span>
        <span class="col-rank">Rank</span>
        <span class="col-class">Class</span>
        <span class="col-level">Level</span>
        <span class="col-status">Status</span>
        <span class="col-actions">Actions</span>
      </div>
      ${filtered.map(member => this._renderMemberRow(member, playerRank)).join('')}
    `;
  }

  /**
   * Render a single member row with action buttons based on permissions.
   *
   * @param {Object} member - The member data
   * @param {string} playerRank - The current player's rank
   * @returns {string} HTML for the member row
   */
  _renderMemberRow(member, playerRank) {
    const rankOrder = { 'leader': 0, 'officer': 1, 'veteran': 2, 'member': 3, 'recruit': 4 };
    const playerRankValue = rankOrder[playerRank] || 99;
    const memberRankValue = rankOrder[member.rank] || 99;

    // Determine available actions
    const canPromote = playerRankValue < memberRankValue && playerRankValue <= 1; // Leader or Officer
    const canDemote = playerRankValue < memberRankValue && playerRankValue <= 1 && memberRankValue > 2;
    const canKick = playerRankValue < memberRankValue && playerRankValue <= 1 && memberRankValue > 1;

    const statusClass = member.online ? 'online' : 'offline';
    const statusText = member.online ? 'Online' : (member.lastSeen ? `Last seen: ${this._timeAgo(member.lastSeen)}` : 'Offline');

    return `
      <div class="member-row ${member.online ? 'online' : ''}" data-member-id="${member.id}">
        <span class="col-name">
          <span class="status-dot ${statusClass}"></span>
          <span class="member-name rarity-${member.rarity || 'normal'}">${member.name}</span>
          ${member.isYou ? '<span class="you-badge">You</span>' : ''}
        </span>
        <span class="col-rank">
          <span class="rank-badge rank-${member.rank}">${member.rank}</span>
        </span>
        <span class="col-class">${member.class || 'Unknown'}</span>
        <span class="col-level">${member.level || 1}</span>
        <span class="col-status">
          <span class="status-text ${statusClass}">${statusText}</span>
        </span>
        <span class="col-actions">
          ${canPromote ? `<button class="btn btn-sm btn-primary" onclick="window.GuildUI.promoteMember('${member.id}')">Promote</button>` : ''}
          ${canDemote ? `<button class="btn btn-sm btn-secondary" onclick="window.GuildUI.demoteMember('${member.id}')">Demote</button>` : ''}
          ${canKick ? `<button class="btn btn-sm btn-danger" onclick="window.GuildUI.kickMember('${member.id}')">Kick</button>` : ''}
          ${!member.online ? `<button class="btn btn-sm btn-secondary" onclick="window.GuildUI._whisperMember('${member.name}')">Whisper</button>` : ''}
        </span>
      </div>
    `;
  }

  // ─── Missions Tab ─────────────────────────────────────────────────

  /**
   * Render the guild mission board with filtering by status.
   * Shows mission name, description, requirements, rewards, and progress.
   */
  _renderMissions() {
    const container = document.getElementById('guild-missions-list');
    if (!container) return;

    if (!this.guild) {
      container.innerHTML = '<div class="guild-empty-state"><p>Join a guild to see missions</p></div>';
      return;
    }

    // Filter missions
    let filtered = this.missions;
    if (this.missionFilter !== 'all') {
      filtered = this.missions.filter(m => m.status === this.missionFilter);
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="guild-empty-state">
          <p>No ${this.missionFilter === 'all' ? '' : this.missionFilter + ' '}missions found</p>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(mission => {
      const progressPercent = Math.min(100, ((mission.currentProgress || 0) / (mission.requiredProgress || 1)) * 100);
      const isComplete = progressPercent >= 100;
      const canClaim = isComplete && mission.status === 'active';
      const canAccept = mission.status === 'available';
      const playerProgress = mission.playerProgress || 0;

      return `
        <div class="mission-card ${mission.status}">
          <div class="mission-header">
            <h4 class="mission-name ${mission.difficulty}">${mission.name}</h4>
            <span class="mission-status-badge status-${mission.status}">${mission.status}</span>
          </div>
          <div class="mission-body">
            <p class="mission-description">${mission.description || ''}</p>
            ${mission.requirements ? `
              <div class="mission-requirements">
                <strong>Requirements:</strong> ${mission.requirements}
              </div>
            ` : ''}
            <div class="mission-progress-section">
              <div class="progress-bar">
                <div class="progress-fill" style="width: ${progressPercent}%"></div>
              </div>
              <span class="progress-text">
                ${mission.currentProgress || 0} / ${mission.requiredProgress || '?'}
                ${mission.status === 'active' ? ` (Your contribution: ${playerProgress})` : ''}
              </span>
            </div>
          </div>
          <div class="mission-footer">
            <div class="mission-rewards">
              <strong>Rewards:</strong> ${mission.rewards || 'None'}
            </div>
            <div class="mission-actions">
              ${canAccept ? `
                <button class="btn btn-gold btn-sm" onclick="window.GuildUI.acceptMission('${mission.id}')">
                  Accept Mission
                </button>
              ` : ''}
              ${canClaim ? `
                <button class="btn btn-gold btn-sm" onclick="window.GuildUI.claimMission('${mission.id}')">
                  Claim Reward
                </button>
              ` : ''}
              ${mission.status === 'active' ? `
                <button class="btn btn-danger btn-sm" onclick="window.GuildUI.abandonMission('${mission.id}')">
                  Abandon
                </button>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Accept a guild mission.
   *
   * @param {string} missionId - The ID of the mission to accept
   */
  async acceptMission(missionId) {
    try {
      let result;
      if (window.GameAPI && window.GameAPI.acceptGuildMission) {
        result = await window.GameAPI.acceptGuildMission(missionId);
      } else {
        throw new Error('GameAPI.acceptGuildMission not available');
      }

      if (result && result.success) {
        this._updateMissionStatus(missionId, 'active');

        if (window.NotificationManager) {
          const mission = this.missions.find(m => m.id === missionId);
          window.NotificationManager.show(`Mission accepted: ${mission?.name || missionId}`, 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to accept mission', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Accept mission failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to accept mission: ' + error.message, 'error');
      }
    }
  }

  /**
   * Abandon an active guild mission.
   *
   * @param {string} missionId - The ID of the mission to abandon
   */
  async abandonMission(missionId) {
    const confirmed = await this._showAbandonMissionConfirmation(missionId);
    if (!confirmed) return;

    try {
      let result;
      if (window.GameAPI && window.GameAPI.abandonGuildMission) {
        result = await window.GameAPI.abandonGuildMission(missionId);
      } else {
        throw new Error('GameAPI.abandonGuildMission not available');
      }

      if (result && result.success) {
        this._updateMissionStatus(missionId, 'available');

        if (window.NotificationManager) {
          window.NotificationManager.show('Mission abandoned', 'info');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to abandon mission', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Abandon mission failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to abandon mission: ' + error.message, 'error');
      }
    }
  }

  /**
   * Claim rewards for a completed guild mission.
   *
   * @param {string} missionId - The ID of the mission to claim
   */
  async claimMission(missionId) {
    try {
      let result;
      if (window.GameAPI && window.GameAPI.claimGuildMission) {
        result = await window.GameAPI.claimGuildMission(missionId);
      } else {
        throw new Error('GameAPI.claimGuildMission not available');
      }

      if (result && result.success) {
        this._updateMissionStatus(missionId, 'completed');

        if (window.NotificationManager) {
          window.NotificationManager.show('Mission rewards claimed!', 'success');
        }

        // Update player state with rewards
        if (window.GameState && result.rewards) {
          if (result.rewards.gold) window.GameState.player.gold += result.rewards.gold;
          if (result.rewards.xp) window.GameState.player.xp += result.rewards.xp;
          if (result.rewards.items) {
            result.rewards.items.forEach(item => window.GameState.addItemToInventory(item));
          }
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to claim rewards', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Claim mission failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to claim rewards: ' + error.message, 'error');
      }
    }
  }

  /**
   * Update a mission's status locally.
   *
   * @param {string} missionId - The mission ID
   * @param {string} status - The new status
   */
  _updateMissionStatus(missionId, status) {
    const mission = this.missions.find(m => m.id === missionId);
    if (mission) {
      mission.status = status;
    }
    this._renderMissions();
  }

  /**
   * Update a mission's progress locally.
   *
   * @param {string} missionId - The mission ID
   * @param {number} progress - The new progress value
   */
  _updateMissionProgress(missionId, progress) {
    const mission = this.missions.find(m => m.id === missionId);
    if (mission) {
      mission.currentProgress = progress;
      if (mission.currentProgress >= mission.requiredProgress && mission.status === 'active') {
        mission.status = 'completed';
      }
    }
    this._renderMissions();
  }

  /**
   * Show confirmation dialog for abandoning a mission.
   *
   * @param {string} missionId
   * @returns {Promise<boolean>}
   */
  _showAbandonMissionConfirmation(missionId) {
    const mission = this.missions.find(m => m.id === missionId);
    if (!mission) return Promise.resolve(false);

    return new Promise((resolve) => {
      if (window.showDialog && window.showDialog.confirm) {
        window.showDialog.confirm(
          `Abandon mission "${mission.name}"? Progress will be lost.`,
          () => resolve(true),
          () => resolve(false)
        );
      } else {
        resolve(window.confirm(`Abandon mission "${mission.name}"?`));
      }
    });
  }

  // ─── Chat Tab ─────────────────────────────────────────────────────

  /**
   * Render the guild chat messages area.
   */
  _renderChat() {
    const container = document.getElementById('guild-chat-messages');
    if (!container) return;

    if (this.chatMessages.length === 0) {
      container.innerHTML = '<div class="chat-empty">No messages yet. Start the conversation!</div>';
      return;
    }

    container.innerHTML = this.chatMessages.map(msg => {
      if (msg.system) {
        return `<div class="chat-system-message">${msg.text}</div>`;
      }

      const timeStr = msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      const rankClass = msg.rank ? `rank-${msg.rank}` : '';

      return `
        <div class="chat-message">
          <span class="chat-time">${timeStr}</span>
          <span class="chat-sender ${rankClass}">${msg.sender}</span>
          <span class="chat-text">${this._escapeHtml(msg.text)}</span>
        </div>
      `;
    }).join('');

    // Auto-scroll to bottom if enabled
    if (this._chatAutoScroll) {
      container.scrollTop = container.scrollHeight;
    }
  }

  /**
   * Send a chat message to the guild.
   */
  _sendChatMessage() {
    const input = document.getElementById('guild-chat-input');
    if (!input) return;

    const text = input.value.trim();
    if (!text) return;

    // Prevent spam (basic rate limiting)
    const now = Date.now();
    if (this._lastChatTime && now - this._lastChatTime < 1000) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Please wait before sending another message', 'warning');
      }
      return;
    }
    this._lastChatTime = now;

    // Add to local messages immediately for responsiveness
    this._addChatMessage({
      sender: window.GameState?.player?.name || 'You',
      text: text,
      timestamp: new Date().toISOString(),
      rank: this._getPlayerRank()
    });

    // Clear input
    input.value = '';

    // Send to server
    if (window.GameAPI && window.GameAPI.sendGuildChat) {
      window.GameAPI.sendGuildChat(text);
    }
  }

  /**
   * Add a chat message to the local message array and render.
   *
   * @param {Object} message - The chat message data
   */
  _addChatMessage(message) {
    this.chatMessages.push(message);

    // Keep only the last 200 messages to prevent memory issues
    if (this.chatMessages.length > 200) {
      this.chatMessages = this.chatMessages.slice(-200);
    }

    // If not on chat tab, increment unread badge
    if (this.activeTab !== 'chat') {
      this._chatUnreadCount++;
      const chatBadge = document.getElementById('tab-chat-count');
      if (chatBadge) {
        chatBadge.textContent = this._chatUnreadCount;
        chatBadge.classList.remove('hidden');
      }
    }

    this._renderChat();
  }

  /**
   * Add a system message to the guild chat.
   *
   * @param {string} text - The system message text
   */
  _addChatSystemMessage(text) {
    this._addChatMessage({
      system: true,
      text: text,
      timestamp: new Date().toISOString()
    });
  }

  // ─── Stash Tab ────────────────────────────────────────────────────

  /**
   * Render the guild stash grid with items.
   * Shows deposit/withdraw buttons based on player permissions.
   */
  _renderStash() {
    const container = document.getElementById('guild-stash-grid');
    if (!container) return;

    const stashInfo = document.getElementById('stash-info');
    if (stashInfo) {
      const maxSlots = this.guild?.stashSlots || 100;
      stashInfo.textContent = `Stash: ${this.stash.length} / ${maxSlots} slots used`;
    }

    if (!this.guild) {
      container.innerHTML = '<div class="guild-empty-state"><p>Join a guild to access the stash</p></div>';
      return;
    }

    // Check permissions
    const canDeposit = this._hasPermission('stash_deposit');
    const canWithdraw = this._hasPermission('stash_withdraw');

    const actionsContainer = document.getElementById('guild-stash-actions');
    if (actionsContainer) {
      actionsContainer.classList.toggle('hidden', !canDeposit && !canWithdraw);
      const depositBtn = document.getElementById('stash-deposit-btn');
      const withdrawBtn = document.getElementById('stash-withdraw-btn');
      if (depositBtn) depositBtn.classList.toggle('hidden', !canDeposit);
      if (withdrawBtn) withdrawBtn.classList.toggle('hidden', !canWithdraw);
    }

    // Filter stash items
    const filterType = document.getElementById('stash-filter-select')?.value || 'all';
    let filtered = this.stash;
    if (filterType !== 'all') {
      filtered = this.stash.filter(item => item.type === filterType);
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="guild-empty-state">
          <p>The guild stash is ${filterType !== 'all' ? 'empty for this filter' : 'empty'}</p>
          ${canDeposit ? '<button class="btn btn-primary btn-sm" onclick="window.GuildUI._openDepositItemSelector()">Deposit Items</button>' : ''}
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map((item, index) => {
      const rarityClass = `rarity-${item.rarity || 'normal'}`;
      return `
        <div
          class="stash-item-slot ${rarityClass}"
          data-item-index="${index}"
          onclick="window.GuildUI._selectStashItem(${index})"
          onmouseenter="window.TooltipManager?.show(event, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
          onmouseleave="window.TooltipManager?.hide()"
        >
          ${item.icon ? `<img src="${item.icon}" alt="${item.name}" />` : `<div class="item-placeholder"></div>`}
          <span class="stash-item-name">${item.name}</span>
          ${item.depositedBy ? `<span class="stash-depositor">by ${item.depositedBy}</span>` : ''}
        </div>
      `;
    }).join('');
  }

  /**
   * Select a stash item for potential withdrawal.
   *
   * @param {number} index - Index in the stash array
   */
  _selectStashItem(index) {
    this.selectedStashItem = this.stash[index];
    const withdrawBtn = document.getElementById('stash-withdraw-btn');
    if (withdrawBtn && this._hasPermission('stash_withdraw')) {
      withdrawBtn.classList.remove('hidden');
      withdrawBtn.textContent = `Withdraw: ${this.selectedStashItem.name}`;
    }
  }

  /**
   * Open the deposit item selector (shows player inventory).
   */
  _openDepositItemSelector() {
    if (!this._hasPermission('stash_deposit')) {
      if (window.NotificationManager) {
        window.NotificationManager.show('You do not have permission to deposit items', 'error');
      }
      return;
    }

    // Open a modal or panel to select items from inventory
    if (window.PanelManager) {
      window.PanelManager.open('stash_deposit');
    }

    // Alternatively, show an inline selector
    const container = document.getElementById('guild-stash-grid');
    if (!container) return;

    const inventory = window.GameState?.player?.inventory || [];
    container.innerHTML = `
      <div class="deposit-selector">
        <div class="deposit-selector-header">
          <h4>Select Item to Deposit</h4>
          <button class="btn btn-close" onclick="window.GuildUI._renderStash()">&times;</button>
        </div>
        <div class="deposit-item-grid">
          ${inventory.map((item, index) => {
            if (item.soulbound || item.questItem) return '';
            return `
              <div
                class="deposit-item-slot rarity-${item.rarity || 'normal'}"
                onclick="window.GuildUI.depositItem(${index})"
                onmouseenter="window.TooltipManager?.show(event, ${JSON.stringify(item).replace(/"/g, '&quot;')})"
                onmouseleave="window.TooltipManager?.hide()"
              >
                ${item.icon ? `<img src="${item.icon}" alt="${item.name}" />` : `<div class="item-placeholder"></div>`}
                <span class="deposit-item-name">${item.name}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  /**
   * Deposit an item from the player's inventory into the guild stash.
   *
   * @param {number} inventoryIndex - Index in the player's inventory
   */
  async depositItem(inventoryIndex) {
    const inventory = window.GameState?.player?.inventory || [];
    const item = inventory[inventoryIndex];
    if (!item) return;

    if (item.soulbound || item.questItem) {
      if (window.NotificationManager) {
        window.NotificationManager.show('This item cannot be deposited', 'error');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.depositGuildStash) {
        result = await window.GameAPI.depositGuildStash(item.id);
      } else {
        throw new Error('GameAPI.depositGuildStash not available');
      }

      if (result && result.success) {
        // Remove from player inventory
        if (window.GameState) {
          window.GameState.removeItemFromInventory(item.id);
        }

        // Add to stash
        this.stash.push({
          ...item,
          depositedBy: window.GameState?.player?.name,
          depositedAt: new Date().toISOString()
        });

        this._renderStash();

        if (window.NotificationManager) {
          window.NotificationManager.show(`Deposited ${item.name} to guild stash`, 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to deposit item', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Deposit item failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to deposit item: ' + error.message, 'error');
      }
    }
  }

  /**
   * Withdraw the selected item from the guild stash.
   */
  async _withdrawSelectedItem() {
    if (!this.selectedStashItem) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Select an item to withdraw', 'warning');
      }
      return;
    }

    if (!this._hasPermission('stash_withdraw')) {
      if (window.NotificationManager) {
        window.NotificationManager.show('You do not have permission to withdraw items', 'error');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.withdrawGuildStash) {
        result = await window.GameAPI.withdrawGuildStash(this.selectedStashItem.id);
      } else {
        throw new Error('GameAPI.withdrawGuildStash not available');
      }

      if (result && result.success) {
        // Add to player inventory
        if (window.GameState) {
          window.GameState.addItemToInventory(this.selectedStashItem);
        }

        // Remove from stash
        this.stash = this.stash.filter(i => i.id !== this.selectedStashItem.id);
        this.selectedStashItem = null;

        this._renderStash();

        if (window.NotificationManager) {
          window.NotificationManager.show('Item withdrawn from guild stash', 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to withdraw item', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Withdraw item failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to withdraw item: ' + error.message, 'error');
      }
    }
  }

  // ─── Guild Creation ───────────────────────────────────────────────

  /**
   * Open the guild creation form.
   */
  _openCreateForm() {
    this.isCreating = true;
    this.creationForm = { name: '', tag: '', description: '' };
    this.creationErrors = [];

    const form = document.getElementById('guild-create-form');
    if (form) form.classList.remove('hidden');

    // Reset form fields
    const nameInput = document.getElementById('guild-create-name');
    if (nameInput) nameInput.value = '';
    const tagInput = document.getElementById('guild-create-tag');
    if (tagInput) tagInput.value = '';
    const descInput = document.getElementById('guild-create-description');
    if (descInput) descInput.value = '';

    const errorsEl = document.getElementById('guild-create-errors');
    if (errorsEl) {
      errorsEl.classList.add('hidden');
      errorsEl.innerHTML = '';
    }
  }

  /**
   * Close the guild creation form.
   */
  _closeCreateForm() {
    this.isCreating = false;
    const form = document.getElementById('guild-create-form');
    if (form) form.classList.add('hidden');
  }

  /**
   * Validate and submit the guild creation form.
   */
  async _submitCreateGuild() {
    this.creationErrors = [];

    const nameInput = document.getElementById('guild-create-name');
    const tagInput = document.getElementById('guild-create-tag');
    const descInput = document.getElementById('guild-create-description');

    const name = nameInput?.value.trim() || '';
    const tag = tagInput?.value.trim().toUpperCase() || '';
    const description = descInput?.value.trim() || '';

    // Validate name
    if (name.length < 3 || name.length > 30) {
      this.creationErrors.push('Guild name must be 3-30 characters');
    } else if (!/^[a-zA-Z0-9\s]+$/.test(name)) {
      this.creationErrors.push('Guild name can only contain letters, numbers, and spaces');
    }

    // Validate tag
    if (tag.length < 2 || tag.length > 6) {
      this.creationErrors.push('Guild tag must be 2-6 characters');
    } else if (!/^[a-zA-Z0-9]+$/.test(tag)) {
      this.creationErrors.push('Guild tag can only contain letters and numbers');
    }

    // Check gold
    const playerGold = window.GameState?.player?.gold || 0;
    const guildCost = 1000;
    if (playerGold < guildCost) {
      this.creationErrors.push(`Not enough gold. Guild creation costs ${guildCost} gold`);
    }

    // Display errors
    if (this.creationErrors.length > 0) {
      const errorsEl = document.getElementById('guild-create-errors');
      if (errorsEl) {
        errorsEl.innerHTML = this.creationErrors.map(e => `<div class="form-error">${e}</div>`).join('');
        errorsEl.classList.remove('hidden');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.createGuild) {
        result = await window.GameAPI.createGuild({ name, tag, description });
      } else {
        throw new Error('GameAPI.createGuild not available');
      }

      if (result && result.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show(`Guild "${name}" created successfully!`, 'success');
        }

        this._closeCreateForm();
        this.loadGuildData();
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to create guild', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Create guild failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to create guild: ' + error.message, 'error');
      }
    }
  }

  // ─── Member Management ────────────────────────────────────────────

  /**
   * Open the invite player modal.
   */
  _openInviteModal() {
    const modal = document.getElementById('guild-invite-modal');
    if (modal) modal.classList.remove('hidden');

    const input = document.getElementById('invite-player-input');
    if (input) {
      input.value = '';
      input.focus();
    }
  }

  /**
   * Close the invite player modal.
   */
  _closeInviteModal() {
    const modal = document.getElementById('guild-invite-modal');
    if (modal) modal.classList.add('hidden');
  }

  /**
   * Submit a player invite request.
   */
  async _submitInvite() {
    const input = document.getElementById('invite-player-input');
    if (!input) return;

    const playerName = input.value.trim();
    if (!playerName) {
      if (window.NotificationManager) {
        window.NotificationManager.show('Enter a player name to invite', 'warning');
      }
      return;
    }

    try {
      let result;
      if (window.GameAPI && window.GameAPI.inviteToGuild) {
        result = await window.GameAPI.inviteToGuild(playerName);
      } else {
        throw new Error('GameAPI.inviteToGuild not available');
      }

      if (result && result.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show(`Invite sent to ${playerName}`, 'success');
        }
        this._closeInviteModal();
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to send invite', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Invite player failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to send invite: ' + error.message, 'error');
      }
    }
  }

  /**
   * Handle receiving a guild invite from another player.
   *
   * @param {string} fromPlayer - Player who sent the invite
   * @param {string} guildName - Name of the guild
   */
  _handleGuildInvite(fromPlayer, guildName) {
    this.pendingInvite = { fromPlayer, guildName };

    if (window.NotificationManager) {
      window.NotificationManager.show(`${fromPlayer} invited you to join "${guildName}"`, 'info');
    }

    // Show accept/decline dialog
    if (window.showDialog) {
      window.showDialog.confirm(
        `${fromPlayer} invited you to join "${guildName}". Accept?`,
        async () => {
          if (window.GameAPI && window.GameAPI.acceptGuildInvite) {
            await window.GameAPI.acceptGuildInvite(fromPlayer);
          }
          this.loadGuildData();
        },
        () => {
          if (window.GameAPI && window.GameAPI.declineGuildInvite) {
            window.GameAPI.declineGuildInvite(fromPlayer);
          }
        }
      );
    }
  }

  /**
   * Kick a member from the guild.
   *
   * @param {string} memberId - The ID of the member to kick
   */
  async kickMember(memberId) {
    const member = this.members.find(m => m.id === memberId);
    if (!member) return;

    const confirmed = await this._showKickConfirmation(member.name);
    if (!confirmed) return;

    try {
      let result;
      if (window.GameAPI && window.GameAPI.kickGuildMember) {
        result = await window.GameAPI.kickGuildMember(memberId);
      } else {
        throw new Error('GameAPI.kickGuildMember not available');
      }

      if (result && result.success) {
        this.members = this.members.filter(m => m.id !== memberId);
        this._addChatSystemMessage(`${member.name} was removed from the guild`);
        this._renderMembers();

        if (window.NotificationManager) {
          window.NotificationManager.show(`${member.name} has been kicked from the guild`, 'info');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to kick member', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Kick member failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to kick member: ' + error.message, 'error');
      }
    }
  }

  /**
   * Promote a member to the next rank.
   *
   * @param {string} memberId - The ID of the member to promote
   */
  async promoteMember(memberId) {
    try {
      let result;
      if (window.GameAPI && window.GameAPI.promoteGuildMember) {
        result = await window.GameAPI.promoteGuildMember(memberId);
      } else {
        throw new Error('GameAPI.promoteGuildMember not available');
      }

      if (result && result.success) {
        const member = this.members.find(m => m.id === memberId);
        if (member) member.rank = result.newRank;
        this._renderMembers();

        if (window.NotificationManager) {
          const member = this.members.find(m => m.id === memberId);
          window.NotificationManager.show(`${member?.name || 'Member'} promoted to ${result.newRank}`, 'success');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to promote member', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Promote member failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to promote member: ' + error.message, 'error');
      }
    }
  }

  /**
   * Demote a member to the previous rank.
   *
   * @param {string} memberId - The ID of the member to demote
   */
  async demoteMember(memberId) {
    try {
      let result;
      if (window.GameAPI && window.GameAPI.demoteGuildMember) {
        result = await window.GameAPI.demoteGuildMember(memberId);
      } else {
        throw new Error('GameAPI.demoteGuildMember not available');
      }

      if (result && result.success) {
        const member = this.members.find(m => m.id === memberId);
        if (member) member.rank = result.newRank;
        this._renderMembers();

        if (window.NotificationManager) {
          const member = this.members.find(m => m.id === memberId);
          window.NotificationManager.show(`${member?.name || 'Member'} demoted to ${result.newRank}`, 'info');
        }
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to demote member', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Demote member failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to demote member: ' + error.message, 'error');
      }
    }
  }

  /**
   * Send a whisper to an offline guild member.
   *
   * @param {string} playerName - The name of the player to whisper
   */
  _whisperMember(playerName) {
    if (window.ChatUI && window.ChatUI.openWhisper) {
      window.ChatUI.openWhisper(playerName);
    } else if (window.NotificationManager) {
      window.NotificationManager.show(`Whisper to ${playerName} (chat not available)`, 'info');
    }
  }

  /**
   * Show confirmation dialog for kicking a member.
   *
   * @param {string} memberName
   * @returns {Promise<boolean>}
   */
  _showKickConfirmation(memberName) {
    return new Promise((resolve) => {
      if (window.showDialog && window.showDialog.confirm) {
        window.showDialog.confirm(
          `Are you sure you want to kick ${memberName} from the guild?`,
          () => resolve(true),
          () => resolve(false)
        );
      } else {
        resolve(window.confirm(`Kick ${memberName} from the guild?`));
      }
    });
  }

  // ─── Info Tab ─────────────────────────────────────────────────────

  /**
   * Render the guild info and settings panel.
   */
  _renderInfo() {
    const container = document.getElementById('guild-info-content');
    if (!container) return;

    if (!this.guild) {
      container.innerHTML = '<div class="guild-empty-state"><p>No guild info available</p></div>';
      return;
    }

    const playerRank = this._getPlayerRank();
    const isLeader = playerRank === 'leader';
    const isOfficer = playerRank === 'officer' || isLeader;

    container.innerHTML = `
      <div class="guild-info-section">
        <h3>Guild Information</h3>
        <div class="info-grid">
          <div class="info-row">
            <span class="info-label">Name:</span>
            <span class="info-value">${this.guild.name}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Tag:</span>
            <span class="info-value">[${this.guild.tag}]</span>
          </div>
          <div class="info-row">
            <span class="info-label">Level:</span>
            <span class="info-value">${this.guild.level || 1}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Members:</span>
            <span class="info-value">${this.members.length} / ${this.guild.maxMembers || 50}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Created:</span>
            <span class="info-value">${this.guild.createdAt ? new Date(this.guild.createdAt).toLocaleDateString() : 'Unknown'}</span>
          </div>
          ${this.guild.description ? `
            <div class="info-row info-row-full">
              <span class="info-label">Description:</span>
              <span class="info-value">${this._escapeHtml(this.guild.description)}</span>
            </div>
          ` : ''}
        </div>
      </div>

      ${isOfficer ? `
        <div class="guild-info-section">
          <h3>Guild Settings</h3>
          <div class="settings-group">
            <div class="setting-row">
              <span class="setting-label">Minimum Level to Join:</span>
              <input type="number" class="form-input form-input-sm" value="${this.guild.minLevel || 1}" min="1" max="100" />
            </div>
            <div class="setting-row">
              <span class="setting-label">Auto-Accept Invites:</span>
              <input type="checkbox" ${this.guild.autoAccept ? 'checked' : ''} />
            </div>
            <div class="setting-row">
              <span class="setting-label">Stash Permissions:</span>
              <select class="form-select form-select-sm">
                <option value="all" ${this.guild.stashPermission === 'all' ? 'selected' : ''}>All Members</option>
                <option value="veteran+" ${this.guild.stashPermission === 'veteran+' ? 'selected' : ''}>Veteran+</option>
                <option value="officer+" ${this.guild.stashPermission === 'officer+' ? 'selected' : ''}>Officer+</option>
              </select>
            </div>
          </div>
          <button class="btn btn-primary" onclick="window.GuildUI._saveGuildSettings()">Save Settings</button>
        </div>
      ` : ''}

      <div class="guild-info-section">
        <h3>Your Rank: <span class="rank-badge rank-${playerRank}">${playerRank}</span></h3>
        <div class="rank-permissions">
          ${this._renderRankPermissions(playerRank)}
        </div>
      </div>

      <div class="guild-info-section guild-danger-zone">
        <h3>Danger Zone</h3>
        <button class="btn btn-danger" onclick="window.GuildUI._leaveGuild()">Leave Guild</button>
        ${isLeader ? `
          <button class="btn btn-danger" onclick="window.GuildUI._disbandGuild()">Disband Guild</button>
        ` : ''}
      </div>
    `;
  }

  /**
   * Render the permissions list for a given rank.
   *
   * @param {string} rank - The rank to show permissions for
   * @returns {string} HTML list of permissions
   */
  _renderRankPermissions(rank) {
    const permissions = {
      leader: ['All permissions', 'Manage guild settings', 'Promote/demote any rank', 'Kick any member', 'Disband guild', 'Full stash access'],
      officer: ['Invite members', 'Promote/demote recruits and members', 'Kick recruits and members', 'Full stash access', 'Manage missions'],
      veteran: ['Invite members', 'Deposit and withdraw from stash', 'Accept missions'],
      member: ['Deposit to stash', 'Accept missions', 'Use guild chat'],
      recruit: ['Use guild chat']
    };

    return (permissions[rank] || []).map(p => `<div class="permission-item">&#x2713; ${p}</div>`).join('');
  }

  /**
   * Save guild settings.
   */
  async _saveGuildSettings() {
    // Collect settings from form
    const settings = {};
    // ... (implementation depends on form structure)

    try {
      if (window.GameAPI && window.GameAPI.updateGuildSettings) {
        const result = await window.GameAPI.updateGuildSettings(settings);
        if (result && result.success) {
          if (window.NotificationManager) {
            window.NotificationManager.show('Guild settings saved', 'success');
          }
        }
      }
    } catch (error) {
      console.error('[GuildUI] Save settings failed:', error);
    }
  }

  /**
   * Leave the current guild.
   */
  async _leaveGuild() {
    const confirmed = await this._showLeaveGuildConfirmation();
    if (!confirmed) return;

    try {
      let result;
      if (window.GameAPI && window.GameAPI.leaveGuild) {
        result = await window.GameAPI.leaveGuild();
      } else {
        throw new Error('GameAPI.leaveGuild not available');
      }

      if (result && result.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show('You have left the guild', 'info');
        }

        // Reset state
        this.guild = null;
        this.members = [];
        this.missions = [];
        this.stash = [];
        this.chatMessages = [];

        this._showNoGuildState();
        this._updateHeader();
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to leave guild', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Leave guild failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to leave guild: ' + error.message, 'error');
      }
    }
  }

  /**
   * Disband the guild (leader only).
   */
  async _disbandGuild() {
    const confirmed = await this._showDisbandGuildConfirmation();
    if (!confirmed) return;

    try {
      let result;
      if (window.GameAPI && window.GameAPI.disbandGuild) {
        result = await window.GameAPI.disbandGuild();
      } else {
        throw new Error('GameAPI.disbandGuild not available');
      }

      if (result && result.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show('Guild has been disbanded', 'warning');
        }

        this.guild = null;
        this.members = [];
        this.missions = [];
        this.stash = [];
        this.chatMessages = [];

        this._showNoGuildState();
        this._updateHeader();
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(result?.message || 'Failed to disband guild', 'error');
        }
      }
    } catch (error) {
      console.error('[GuildUI] Disband guild failed:', error);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to disband guild: ' + error.message, 'error');
      }
    }
  }

  /**
   * Handle guild being disbanded (by leader or server).
   */
  _handleGuildDisbanded() {
    if (window.NotificationManager) {
      window.NotificationManager.show('Your guild has been disbanded', 'warning');
    }

    this.guild = null;
    this.members = [];
    this.missions = [];
    this.stash = [];
    this.chatMessages = [];

    this._showNoGuildState();
    this._updateHeader();
  }

  /**
   * Show confirmation dialog for leaving the guild.
   *
   * @returns {Promise<boolean>}
   */
  _showLeaveGuildConfirmation() {
    return new Promise((resolve) => {
      if (window.showDialog && window.showDialog.confirm) {
        window.showDialog.confirm(
          'Are you sure you want to leave this guild? You will lose access to the guild stash and missions.',
          () => resolve(true),
          () => resolve(false)
        );
      } else {
        resolve(window.confirm('Leave this guild?'));
      }
    });
  }

  /**
   * Show confirmation dialog for disbanding the guild.
   *
   * @returns {Promise<boolean>}
   */
  _showDisbandGuildConfirmation() {
    return new Promise((resolve) => {
      if (window.showDialog && window.showDialog.confirm) {
        window.showDialog.confirm(
          'WARNING: This will permanently disband the guild and remove all members. This cannot be undone. Are you sure?',
          () => resolve(true),
          () => resolve(false)
        );
      } else {
        resolve(window.confirm('Disband this guild? This cannot be undone!'));
      }
    });
  }

  // ─── Utility Methods ──────────────────────────────────────────────

  /**
   * Get the current player's rank in the guild.
   *
   * @returns {string} The player's rank
   */
  _getPlayerRank() {
    const playerName = window.GameState?.player?.name;
    if (!playerName) return 'recruit';

    const playerMember = this.members.find(m => m.name === playerName || m.isYou);
    return playerMember?.rank || 'recruit';
  }

  /**
   * Check if the current player has a specific guild permission.
   *
   * @param {string} permission - The permission to check
   * @returns {boolean} Whether the player has the permission
   */
  _hasPermission(permission) {
    const rank = this._getPlayerRank();
    const rankOrder = { 'leader': 0, 'officer': 1, 'veteran': 2, 'member': 3, 'recruit': 4 };
    const playerRankValue = rankOrder[rank] || 99;

    const permissionRequirements = {
      stash_deposit: 3,   // Member+
      stash_withdraw: 2,  // Veteran+
      invite_member: 2,   // Veteran+
      kick_member: 1,     // Officer+
      promote_member: 1,  // Officer+
      demote_member: 1,   // Officer+
      manage_missions: 1, // Officer+
      manage_settings: 1, // Officer+
      disband_guild: 0    // Leader only
    };

    return playerRankValue <= (permissionRequirements[permission] ?? 99);
  }

  /**
   * Format a date into a human-readable relative time string.
   *
   * @param {string|Date} date
   * @returns {string}
   */
  _timeAgo(date) {
    if (!date) return 'Unknown';
    const now = new Date();
    const then = new Date(date);
    const diffMs = now - then;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${diffDay}d ago`;
  }

  /**
   * Escape HTML special characters to prevent XSS.
   *
   * @param {string} text - The text to escape
   * @returns {string} Escaped text
   */
  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ─── Cleanup ──────────────────────────────────────────────────────

  /**
   * Clean up all event listeners, timers, and state.
   */
  destroy() {
    if (this._guildUpdateHandler && window.GameAPI && window.GameAPI.offGuildUpdate) {
      window.GameAPI.offGuildUpdate(this._guildUpdateHandler);
    }

    this.guild = null;
    this.members = [];
    this.missions = [];
    this.stash = [];
    this.chatMessages = [];
    this.selectedStashItem = null;
    this.pendingInvite = null;
  }
}

// Export as global singleton
window.GuildUI = new GuildUI();
