/**
 * Aethermoor - Friends UI System
 * Friends list with online status, add/remove, block, quick whisper, and pending requests.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class FriendsUI {
  constructor() {
    this.friends = [];
    this.blocks = [];
    this.pendingRequests = [];
    this.activeTab = 'friends';
    this.searchTerm = '';
    this.maxFriends = 100;
    this.container = null;
    this._boundHandlers = {};
    this._statusUpdateInterval = null;
  }

  init() {
    this.container = document.getElementById('friends-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'friends-panel';
      this.container.className = 'panel friends-panel';
      document.body.appendChild(this.container);
    }

    this._buildTabs();
    this._buildFriendList();
    this._buildBlockList();
    this._buildPendingRequests();
    this._buildAddFriendForm();
    this._bindEvents();
    this._loadFromServer();
    this._startStatusUpdates();
  }

  _buildTabs() {
    const tabsContainer = document.createElement('div');
    tabsContainer.id = 'friends-tabs';
    tabsContainer.className = 'friends-tabs';
    tabsContainer.innerHTML = `
      <button class="tab-btn active" data-tab="friends">
        Friends <span id="friends-count" class="tab-count">0</span>
      </button>
      <button class="tab-btn" data-tab="blocks">
        Blocked <span id="blocks-count" class="tab-count">0</span>
      </button>
      <button class="tab-btn" data-tab="requests">
        Requests <span id="requests-count" class="tab-count">0</span>
      </button>
    `;
    this.container.appendChild(tabsContainer);
  }

  _buildFriendList() {
    const section = document.createElement('div');
    section.id = 'friends-list-section';
    section.className = 'friends-list-section';
    section.innerHTML = `
      <div class="friends-search">
        <input type="text" id="friends-search-input" class="form-input" placeholder="Search friends..." />
      </div>
      <div id="friends-list" class="friends-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildBlockList() {
    const section = document.createElement('div');
    section.id = 'blocks-list-section';
    section.className = 'blocks-list-section hidden';
    section.innerHTML = `
      <div class="blocks-header">
        <h3>Blocked Players</h3>
      </div>
      <div id="blocks-list" class="blocks-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildPendingRequests() {
    const section = document.createElement('div');
    section.id = 'requests-list-section';
    section.className = 'requests-list-section hidden';
    section.innerHTML = `
      <div class="requests-header">
        <h3>Pending Requests</h3>
      </div>
      <div id="requests-list" class="requests-list"></div>
      <div class="send-request-section">
        <h3>Send Friend Request</h3>
        <div class="send-request-form">
          <input type="text" id="send-request-input" class="form-input" placeholder="Player name..." />
          <button id="send-request-btn" class="btn btn-primary btn-small">Send Request</button>
        </div>
      </div>
    `;
    this.container.appendChild(section);
  }

  _buildAddFriendForm() {
    const section = document.createElement('div');
    section.id = 'add-friend-section';
    section.className = 'add-friend-section';
    section.innerHTML = `
      <div class="add-friend-form">
        <input type="text" id="add-friend-input" class="form-input" placeholder="Enter player name..." />
        <button id="add-friend-btn" class="btn btn-primary btn-small">Add Friend</button>
      </div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    const handler = (id, event, fn) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener(event, fn);
        this._boundHandlers[id + event] = fn;
      }
    };

    document.querySelectorAll('#friends-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        document.querySelectorAll('#friends-tabs .tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._updateTabVisibility();
        this.render();
      });
    });

    handler('add-friend-btn', 'click', () => {
      const input = document.getElementById('add-friend-input');
      if (input) this.addFriend(input.value);
    });

    handler('send-request-btn', 'click', () => {
      const input = document.getElementById('send-request-input');
      if (input) this.addFriend(input.value);
    });

    const searchInput = document.getElementById('friends-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchTerm = e.target.value.toLowerCase();
        this.render();
      });
    }
  }

  render() {
    if (this.activeTab === 'friends') {
      this._renderFriendList();
    } else if (this.activeTab === 'blocks') {
      this._renderBlockList();
    } else if (this.activeTab === 'requests') {
      this._renderPendingRequests();
    }
    this._updateCounts();
  }

  _renderFriendList() {
    const listEl = document.getElementById('friends-list');
    if (!listEl) return;

    let filtered = this.friends;
    if (this.searchTerm) {
      filtered = filtered.filter(f => f.name.toLowerCase().includes(this.searchTerm));
    }

    filtered.sort((a, b) => {
      if (a.isOnline && !b.isOnline) return -1;
      if (!a.isOnline && b.isOnline) return 1;
      return (b.level || 0) - (a.level || 0);
    });

    if (filtered.length === 0) {
      listEl.innerHTML = this.searchTerm
        ? '<div class="empty-state">No friends match your search</div>'
        : '<div class="empty-state">No friends yet. Add someone above!</div>';
      return;
    }

    listEl.innerHTML = filtered.map(friend => `
      <div class="friend-item ${friend.isOnline ? 'online' : 'offline'}" data-friend-id="${friend.id}">
        <div class="friend-avatar">
          <span class="status-indicator ${friend.isOnline ? 'online' : 'offline'}"></span>
          <span class="friend-icon">${this._getClassIcon(friend.class)}</span>
        </div>
        <div class="friend-info">
          <div class="friend-name">${this._escapeHtml(friend.name)}</div>
          <div class="friend-details">
            <span class="friend-level">Lv.${friend.level || 1}</span>
            <span class="friend-class">${this._escapeHtml(friend.class || 'Unknown')}</span>
            ${friend.isOnline
              ? `<span class="friend-zone">${this._escapeHtml(friend.zone || 'Unknown Zone')}</span>`
              : `<span class="friend-last-seen">Last seen: ${this._formatLastSeen(friend.lastSeen)}</span>`
            }
          </div>
        </div>
        <div class="friend-actions">
          ${friend.isOnline ? `
            <button class="btn btn-small btn-whisper" data-action="whisper" data-friend-id="${friend.id}" title="Whisper">
              \u{1F4AC}
            </button>
            <button class="btn btn-small btn-invite" data-action="invite" data-friend-id="${friend.id}" title="Invite to Party">
              \u{1F465}
            </button>
          ` : ''}
          <button class="btn btn-small btn-remove" data-action="remove" data-friend-id="${friend.id}" title="Remove Friend">
            \u2716
          </button>
        </div>
      </div>
    `).join('');

    listEl.querySelectorAll('.btn-whisper').forEach(btn => {
      btn.addEventListener('click', () => this.whisperFriend(btn.dataset.friendId));
    });
    listEl.querySelectorAll('.btn-invite').forEach(btn => {
      btn.addEventListener('click', () => this._inviteFriend(btn.dataset.friendId));
    });
    listEl.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', () => this.removeFriend(btn.dataset.friendId));
    });
  }

  _renderBlockList() {
    const listEl = document.getElementById('blocks-list');
    if (!listEl) return;

    if (this.blocks.length === 0) {
      listEl.innerHTML = '<div class="empty-state">No blocked players</div>';
      return;
    }

    listEl.innerHTML = this.blocks.map(blocked => `
      <div class="block-item" data-block-id="${blocked.id}">
        <div class="block-info">
          <span class="block-name">${this._escapeHtml(blocked.name)}</span>
          <span class="block-reason">${this._escapeHtml(blocked.reason || 'Blocked')}</span>
        </div>
        <button class="btn btn-small btn-unblock" data-block-id="${blocked.id}">Unblock</button>
      </div>
    `).join('');

    listEl.querySelectorAll('.btn-unblock').forEach(btn => {
      btn.addEventListener('click', () => this.unblockPlayer(btn.dataset.blockId));
    });
  }

  _renderPendingRequests() {
    const listEl = document.getElementById('requests-list');
    if (!listEl) return;

    if (this.pendingRequests.length === 0) {
      listEl.innerHTML = '<div class="empty-state">No pending friend requests</div>';
    } else {
      listEl.innerHTML = this.pendingRequests.map(req => `
        <div class="request-item" data-request-id="${req.id}">
          <div class="request-info">
            <span class="request-name">${this._escapeHtml(req.name)}</span>
            <span class="request-date">${this._formatDate(req.date)}</span>
          </div>
          <div class="request-actions">
            <button class="btn btn-small btn-accept" data-request-id="${req.id}">Accept</button>
            <button class="btn btn-small btn-decline" data-request-id="${req.id}">Decline</button>
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('.btn-accept').forEach(btn => {
        btn.addEventListener('click', () => this.acceptRequest(btn.dataset.requestId));
      });
      listEl.querySelectorAll('.btn-decline').forEach(btn => {
        btn.addEventListener('click', () => this.declineRequest(btn.dataset.requestId));
      });
    }
  }

  async addFriend(playerName) {
    const name = playerName.trim();
    if (!name) {
      if (window.NotificationManager) window.NotificationManager.show('Please enter a player name', 'error');
      return;
    }

    const existingFriend = this.friends.find(f => f.name.toLowerCase() === name.toLowerCase());
    if (existingFriend) {
      if (window.NotificationManager) window.NotificationManager.show(`${name} is already your friend`, 'error');
      return;
    }

    if (this.friends.length >= this.maxFriends) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Friend list is full (max ${this.maxFriends})`, 'error');
      }
      return;
    }

    const blockedPlayer = this.blocks.find(b => b.name.toLowerCase() === name.toLowerCase());
    if (blockedPlayer) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`You have blocked ${name}. Unblock them first.`, 'error');
      }
      return;
    }

    try {
      const response = await window.GameAPI.sendFriendRequest(name);
      if (response && response.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show(`Friend request sent to ${name}`, 'success');
        }
        const input = document.getElementById('add-friend-input');
        if (input) input.value = '';
        const sendInput = document.getElementById('send-request-input');
        if (sendInput) sendInput.value = '';
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(response.message || 'Failed to send friend request', 'error');
        }
      }
    } catch (err) {
      console.error('[FriendsUI] Failed to send friend request:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to send friend request', 'error');
      }
    }
  }

  async removeFriend(friendId) {
    if (!confirm('Are you sure you want to remove this friend?')) return;

    try {
      const response = await window.GameAPI.removeFriend(friendId);
      if (response && response.success) {
        this.friends = this.friends.filter(f => f.id !== friendId);
        this.render();
        if (window.NotificationManager) window.NotificationManager.show('Friend removed', 'success');
      }
    } catch (err) {
      console.error('[FriendsUI] Failed to remove friend:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to remove friend', 'error');
      }
    }
  }

  async blockPlayer(playerName) {
    const name = playerName.trim();
    if (!name) return;

    try {
      const response = await window.GameAPI.blockPlayer(name);
      if (response && response.success) {
        const existingFriend = this.friends.find(f => f.name.toLowerCase() === name.toLowerCase());
        if (existingFriend) {
          await this.removeFriend(existingFriend.id);
        }
        this.blocks.push({ id: response.blockId || Date.now().toString(), name: name });
        this.render();
        if (window.NotificationManager) {
          window.NotificationManager.show(`${name} has been blocked`, 'success');
        }
      }
    } catch (err) {
      console.error('[FriendsUI] Failed to block player:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to block player', 'error');
      }
    }
  }

  async unblockPlayer(blockId) {
    try {
      const response = await window.GameAPI.unblockPlayer(blockId);
      if (response && response.success) {
        this.blocks = this.blocks.filter(b => b.id !== blockId);
        this.render();
        if (window.NotificationManager) window.NotificationManager.show('Player unblocked', 'success');
      }
    } catch (err) {
      console.error('[FriendsUI] Failed to unblock player:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to unblock player', 'error');
      }
    }
  }

  async acceptRequest(requestId) {
    try {
      const response = await window.GameAPI.acceptFriendRequest(requestId);
      if (response && response.success) {
        this.pendingRequests = this.pendingRequests.filter(r => r.id !== requestId);
        if (response.friend) {
          this.friends.push(response.friend);
        }
        this.render();
        if (window.NotificationManager) window.NotificationManager.show('Friend request accepted', 'success');
      }
    } catch (err) {
      console.error('[FriendsUI] Failed to accept request:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to accept friend request', 'error');
      }
    }
  }

  async declineRequest(requestId) {
    try {
      const response = await window.GameAPI.declineFriendRequest(requestId);
      if (response && response.success) {
        this.pendingRequests = this.pendingRequests.filter(r => r.id !== requestId);
        this.render();
        if (window.NotificationManager) window.NotificationManager.show('Friend request declined', 'success');
      }
    } catch (err) {
      console.error('[FriendsUI] Failed to decline request:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to decline friend request', 'error');
      }
    }
  }

  whisperFriend(friendId) {
    const friend = this.friends.find(f => f.id === friendId);
    if (!friend) return;

    if (!friend.isOnline) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`${friend.name} is offline`, 'error');
      }
      return;
    }

    if (window.GameState && window.GameState.chat) {
      window.GameState.chat.openWhisper(friend.name);
    } else if (window.PanelManager && window.PanelManager.open) {
      window.PanelManager.open('chat', { whisperTarget: friend.name });
    } else {
      console.log(`[FriendsUI] Opening whisper to ${friend.name}`);
    }
  }

  getOnlineFriends() {
    return this.friends.filter(f => f.isOnline);
  }

  updateFriendStatus(friendId, status) {
    const friend = this.friends.find(f => f.id === friendId);
    if (!friend) return;

    if (status.isOnline !== undefined) friend.isOnline = status.isOnline;
    if (status.level !== undefined) friend.level = status.level;
    if (status.zone !== undefined) friend.zone = status.zone;
    if (status.lastSeen !== undefined) friend.lastSeen = status.lastSeen;

    if (this.activeTab === 'friends') {
      this._renderFriendList();
    }
  }

  _updateTabVisibility() {
    const friendsSection = document.getElementById('friends-list-section');
    const blocksSection = document.getElementById('blocks-list-section');
    const requestsSection = document.getElementById('requests-list-section');
    const addFriendSection = document.getElementById('add-friend-section');

    if (friendsSection) friendsSection.classList.toggle('hidden', this.activeTab !== 'friends');
    if (blocksSection) blocksSection.classList.toggle('hidden', this.activeTab !== 'blocks');
    if (requestsSection) requestsSection.classList.toggle('hidden', this.activeTab !== 'requests');
    if (addFriendSection) addFriendSection.classList.toggle('hidden', this.activeTab !== 'friends');
  }

  _updateCounts() {
    const friendsCount = document.getElementById('friends-count');
    const blocksCount = document.getElementById('blocks-count');
    const requestsCount = document.getElementById('requests-count');

    if (friendsCount) friendsCount.textContent = this.friends.length;
    if (blocksCount) blocksCount.textContent = this.blocks.length;
    if (requestsCount) requestsCount.textContent = this.pendingRequests.length;
  }

  async _loadFromServer() {
    try {
      const response = await window.GameAPI.getFriendsList();
      if (response && response.success) {
        this.friends = response.friends || [];
        this.blocks = response.blocks || [];
        this.pendingRequests = response.pendingRequests || [];
        this.render();
      }
    } catch (err) {
      console.error('[FriendsUI] Failed to load friends:', err);
    }
  }

  _startStatusUpdates() {
    this._statusUpdateInterval = setInterval(async () => {
      try {
        const response = await window.GameAPI.getFriendStatuses();
        if (response && response.success && response.statuses) {
          response.statuses.forEach(status => {
            this.updateFriendStatus(status.id, status);
          });
        }
      } catch (err) {
        console.error('[FriendsUI] Status update failed:', err);
      }
    }, 30000);
  }

  _inviteFriend(friendId) {
    const friend = this.friends.find(f => f.id === friendId);
    if (!friend || !friend.isOnline) return;

    if (window.GameAPI && window.GameAPI.inviteToParty) {
      window.GameAPI.inviteToParty(friend.name).then(response => {
        if (response && response.success) {
          if (window.NotificationManager) {
            window.NotificationManager.show(`Invited ${friend.name} to party`, 'success');
          }
        }
      }).catch(err => {
        console.error('[FriendsUI] Failed to invite friend:', err);
      });
    }
  }

  _getClassIcon(className) {
    const classIcons = {
      warrior: '\u2694\uFE0F', mage: '\U0001F52E', ranger: '\U0001F3F9',
      rogue: '\U0001F5E1\uFE0F', healer: '\u2728', paladin: '\U0001F6E1\uFE0F',
      necromancer: '\U0001F480', druid: '\U0001F33F'
    };
    return classIcons[(className || '').toLowerCase()] || '\U0001F464';
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  _formatLastSeen(dateStr) {
    if (!dateStr) return 'Unknown';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  }

  _formatDate(dateStr) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString();
  }

  destroy() {
    if (this._statusUpdateInterval) {
      clearInterval(this._statusUpdateInterval);
      this._statusUpdateInterval = null;
    }
  }
}

if (window.PanelManager) {
  window.PanelManager.register('friends', FriendsUI);
}

window.FriendsUI = window.FriendsUI || new FriendsUI();
