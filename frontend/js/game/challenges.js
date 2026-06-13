/**
 * Aethermoor - Challenges UI System
 * Daily/weekly challenges with progress bars, rewards, and claim functionality.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class ChallengesUI {
  constructor() {
    this.dailyChallenges = [];
    this.weeklyChallenges = [];
    this.activeTab = 'daily';
    this.container = null;
    this._refreshTimer = null;
  }

  init() {
    this.container = document.getElementById('challenges-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'challenges-panel';
      this.container.className = 'panel challenges-panel';
      document.body.appendChild(this.container);
    }

    this._buildTabs();
    this._buildChallengeList();
    this._buildRewardsDisplay();
    this._bindEvents();
    this.loadChallenges();
    this._startRefreshTimer();
  }

  _buildTabs() {
    const tabsContainer = document.createElement('div');
    tabsContainer.className = 'challenges-tabs';
    tabsContainer.innerHTML = `
      <button class="tab-btn active" data-tab="daily">
        Daily Challenges
        <span id="daily-reset-timer" class="reset-timer"></span>
      </button>
      <button class="tab-btn" data-tab="weekly">
        Weekly Challenges
        <span id="weekly-reset-timer" class="reset-timer"></span>
      </button>
    `;
    this.container.appendChild(tabsContainer);
  }

  _buildChallengeList() {
    const section = document.createElement('div');
    section.id = 'challenge-list-container';
    section.className = 'challenge-list-container';
    section.innerHTML = `
      <div id="challenge-list" class="challenge-list"></div>
    `;
    this.container.appendChild(section);
  }

  _buildRewardsDisplay() {
    const section = document.createElement('div');
    section.id = 'challenges-rewards-section';
    section.className = 'challenges-rewards-section';
    section.innerHTML = `
      <h3>Challenge Rewards Summary</h3>
      <div id="rewards-summary" class="rewards-summary"></div>
    `;
    this.container.appendChild(section);
  }

  _bindEvents() {
    this.container.querySelectorAll('.challenges-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        this.container.querySelectorAll('.challenges-tabs .tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.render();
      });
    });
  }

  render() {
    this._renderChallengeList();
    this._renderRewardsSummary();
    this._updateResetTimers();
  }

  _renderChallengeList() {
    const list = document.getElementById('challenge-list');
    if (!list) return;

    const challenges = this.activeTab === 'daily' ? this.dailyChallenges : this.weeklyChallenges;

    if (challenges.length === 0) {
      list.innerHTML = `<div class="empty-state">No ${this.activeTab} challenges available</div>`;
      return;
    }

    list.innerHTML = challenges.map(challenge => {
      const allComplete = this._areAllObjectivesComplete(challenge);
      const canClaim = allComplete && !challenge.claimed;

      return `
        <div class="challenge-item ${allComplete ? 'completed' : ''} ${challenge.claimed ? 'claimed' : ''}" data-challenge-id="${challenge.id}">
          <div class="challenge-header">
            <div class="challenge-title-row">
              <span class="challenge-icon">${challenge.icon || '\U0001F3C6'}</span>
              <h4 class="challenge-title">${this._escapeHtml(challenge.title)}</h4>
              ${challenge.claimed ? '<span class="challenge-claimed-badge">Claimed</span>' : ''}
              ${canClaim ? '<span class="challenge-ready-badge">Ready to Claim</span>' : ''}
            </div>
            <div class="challenge-time">
              ${this.getTimeRemaining(challenge)}
            </div>
          </div>
          <p class="challenge-description">${this._escapeHtml(challenge.description || '')}</p>
          <div class="challenge-objectives">
            ${(challenge.objectives || []).map((obj, idx) => {
              const progress = Math.min(1, (obj.current || 0) / (obj.target || 1));
              const isComplete = progress >= 1;
              return `
                <div class="objective-row ${isComplete ? 'objective-complete' : ''}">
                  <span class="objective-status">${isComplete ? '\u2714' : '\u25CB'}</span>
                  <span class="objective-text">${this._escapeHtml(obj.description || obj.name || '')}</span>
                  <span class="objective-progress">${obj.current || 0} / ${obj.target}</span>
                  <div class="objective-progress-bar">
                    <div class="objective-progress-fill" style="width: ${progress * 100}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="challenge-rewards">
            <span class="rewards-label">Rewards:</span>
            ${(challenge.rewards || []).map(reward => `
              <span class="reward-item" title="${this._escapeHtml(reward.name || '')}">
                <span class="reward-icon">${reward.icon || '\U0001F4B0'}</span>
                <span class="reward-text">${reward.amount || ''} ${this._escapeHtml(reward.name || '')}</span>
              </span>
            `).join('')}
          </div>
          ${canClaim ? `
            <button class="btn btn-primary claim-reward-btn" data-challenge-id="${challenge.id}">
              Claim Reward
            </button>
          ` : ''}
        </div>
      `;
    }).join('');

    list.querySelectorAll('.claim-reward-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.claimReward(btn.dataset.challengeId);
      });
    });
  }

  _renderRewardsSummary() {
    const summary = document.getElementById('rewards-summary');
    if (!summary) return;

    const allChallenges = [...this.dailyChallenges, ...this.weeklyChallenges];
    const totalRewards = {};
    const claimableCount = allChallenges.filter(c => this._areAllObjectivesComplete(c) && !c.claimed).length;
    const completedCount = allChallenges.filter(c => this._areAllObjectivesComplete(c)).length;

    allChallenges.forEach(c => {
      if (c.claimed && c.rewards) {
        c.rewards.forEach(reward => {
          const key = reward.name || 'unknown';
          if (!totalRewards[key]) {
            totalRewards[key] = { name: key, icon: reward.icon, total: 0 };
          }
          totalRewards[key].total += reward.amount || 0;
        });
      }
    });

    const rewardEntries = Object.values(totalRewards);

    summary.innerHTML = `
      <div class="summary-stats">
        <span class="stat-item">Completed: <strong>${completedCount}/${allChallenges.length}</strong></span>
        <span class="stat-item">Claimable: <strong>${claimableCount}</strong></span>
      </div>
      ${rewardEntries.length > 0 ? `
        <div class="claimed-rewards">
          ${rewardEntries.map(r => `
            <span class="claimed-reward-item">
              <span class="reward-icon">${r.icon || '\U0001F4B0'}</span>
              <span class="reward-total">${r.total} ${this._escapeHtml(r.name)}</span>
            </span>
          `).join('')}
        </div>
      ` : '<div class="empty-state">No rewards claimed yet</div>'}
    `;
  }

  _updateResetTimers() {
    const dailyTimer = document.getElementById('daily-reset-timer');
    const weeklyTimer = document.getElementById('weekly-reset-timer');

    if (dailyTimer) {
      const dailyReset = this._getNextDailyReset();
      dailyTimer.textContent = dailyReset ? `(${dailyReset})` : '';
    }

    if (weeklyTimer) {
      const weeklyReset = this._getNextWeeklyReset();
      weeklyTimer.textContent = weeklyReset ? `(${weeklyReset})` : '';
    }
  }

  async loadChallenges() {
    try {
      const response = await window.GameAPI.getChallenges();
      if (response && response.success) {
        this.dailyChallenges = response.daily || [];
        this.weeklyChallenges = response.weekly || [];
        this.render();
      }
    } catch (err) {
      console.error('[ChallengesUI] Failed to load challenges:', err);
    }
  }

  async claimReward(challengeId) {
    const challenges = this.activeTab === 'daily' ? this.dailyChallenges : this.weeklyChallenges;
    const challenge = challenges.find(c => c.id === challengeId);

    if (!challenge) {
      if (window.NotificationManager) window.NotificationManager.show('Challenge not found', 'error');
      return;
    }

    if (!this._areAllObjectivesComplete(challenge)) {
      if (window.NotificationManager) window.NotificationManager.show('Challenge objectives not complete', 'error');
      return;
    }

    if (challenge.claimed) {
      if (window.NotificationManager) window.NotificationManager.show('Reward already claimed', 'error');
      return;
    }

    try {
      const response = await window.GameAPI.claimChallengeReward(challengeId);
      if (response && response.success) {
        challenge.claimed = true;

        if (response.rewards) {
          response.rewards.forEach(reward => {
            if (reward.type === 'gold' && window.GameState) {
              window.GameState.gold = (window.GameState.gold || 0) + (reward.amount || 0);
            } else if (reward.type === 'xp' && window.GameState) {
              window.GameState.player.xp = (window.GameState.player?.xp || 0) + (reward.amount || 0);
            } else if (reward.type === 'item' && window.GameState?.inventory) {
              window.GameState.inventory.addItem(reward.item);
            }
          });
        }

        this.render();

        const rewardNames = (challenge.rewards || []).map(r => `${r.amount} ${r.name}`).join(', ');
        if (window.NotificationManager) {
          window.NotificationManager.show(`Claimed: ${rewardNames}`, 'success');
        }
      }
    } catch (err) {
      console.error('[ChallengesUI] Failed to claim reward:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to claim reward', 'error');
      }
    }
  }

  updateProgress(challengeId, objectiveIndex, current) {
    const allChallenges = [...this.dailyChallenges, ...this.weeklyChallenges];
    const challenge = allChallenges.find(c => c.id === challengeId);

    if (!challenge || !challenge.objectives || !challenge.objectives[objectiveIndex]) return;

    challenge.objectives[objectiveIndex].current = current;

    const allComplete = this._areAllObjectivesComplete(challenge);
    if (allComplete && !challenge.claimed) {
      if (window.NotificationManager) {
        window.NotificationManager.show(`Challenge complete: ${challenge.title}`, 'success');
      }
    }

    this.render();
  }

  getTimeRemaining(challenge) {
    if (!challenge) return '';

    const resetTime = challenge.resetTime || (this.activeTab === 'daily'
      ? this._getNextDailyResetTimestamp()
      : this._getNextWeeklyResetTimestamp());

    if (!resetTime) return '';

    const now = Date.now();
    const diff = resetTime - now;

    if (diff <= 0) return 'Expired';

    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);

    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days}d ${hours % 24}h`;
    }

    return `${hours}h ${minutes}m ${seconds}s`;
  }

  _areAllObjectivesComplete(challenge) {
    if (!challenge || !challenge.objectives) return false;
    return challenge.objectives.every(obj => (obj.current || 0) >= (obj.target || 1));
  }

  _getNextDailyReset() {
    const now = new Date();
    const reset = new Date(now);
    reset.setHours(24, 0, 0, 0);
    reset.setDate(reset.getDate() + 1);

    const diff = reset - now;
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);

    return `${hours}h ${minutes}m`;
  }

  _getNextWeeklyReset() {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysUntilMonday = (8 - dayOfWeek) % 7 || 7;
    const reset = new Date(now);
    reset.setDate(reset.getDate() + daysUntilMonday);
    reset.setHours(0, 0, 0, 0);

    const diff = reset - now;
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);

    return `${days}d ${hours}h`;
  }

  _getNextDailyResetTimestamp() {
    const now = new Date();
    const reset = new Date(now);
    reset.setHours(24, 0, 0, 0);
    reset.setDate(reset.getDate() + 1);
    return reset.getTime();
  }

  _getNextWeeklyResetTimestamp() {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysUntilMonday = (8 - dayOfWeek) % 7 || 7;
    const reset = new Date(now);
    reset.setDate(reset.getDate() + daysUntilMonday);
    reset.setHours(0, 0, 0, 0);
    return reset.getTime();
  }

  _startRefreshTimer() {
    this._refreshTimer = setInterval(() => {
      this._updateResetTimers();
    }, 1000);
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  destroy() {
    if (this._refreshTimer) {
      clearInterval(this._refreshTimer);
      this._refreshTimer = null;
    }
  }
}

if (window.PanelManager) {
  window.PanelManager.register('challenges', ChallengesUI);
}

window.ChallengesUI = window.ChallengesUI || new ChallengesUI();
