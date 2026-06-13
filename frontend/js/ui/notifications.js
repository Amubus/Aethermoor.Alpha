/**
 * Aethermoor - Toast Notification System (Phase 3)
 *
 * Comprehensive notification manager with support for multiple types,
 * action buttons, stacking, auto-dismissal, and specialized notifications
 * for loot, achievements, and errors.
 *
 * Dependencies: window.GameState, window.AudioManager, window.SettingsUI,
 *               window.TooltipManager, window.BugReport, window.GameAPI
 */
class NotificationManager {
  constructor() {
    this.notifications = [];
    this.maxNotifications = 5;
    this.defaultDuration = 3000;
    this.position = 'top-center';
    this.container = null;
    this.notificationIdCounter = 0;
    this.isPaused = false;
  }

  /**
   * Initialize the notification container element
   */
  init() {
    if (this.container) return;

    this.container = document.createElement('div');
    this.container.id = 'notification-container';
    this.container.className = 'notification-container';
    this._updateContainerPosition();

    this.container.style.cssText = `
      position: fixed;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      align-items: center;
      pointer-events: none;
      max-width: 420px;
      width: 100%;
      padding: 8px;
      gap: 8px;
      transition: all 0.3s ease;
    `;

    document.body.appendChild(this.container);

    // Load position from settings if available
    if (window.SettingsUI?.settings?.ui?.notificationPosition) {
      this.position = window.SettingsUI.settings.ui.notificationPosition;
      this._updateContainerPosition();
    }
    if (window.SettingsUI?.settings?.ui?.notificationMax) {
      this.maxNotifications = window.SettingsUI.settings.ui.notificationMax;
    }
    if (window.SettingsUI?.settings?.ui?.notificationDuration) {
      this.defaultDuration = window.SettingsUI.settings.ui.notificationDuration;
    }

    console.log('[NotificationManager] Initialized');
  }

  /**
   * Update the container position based on the current position setting
   */
  _updateContainerPosition() {
    if (!this.container) return;

    const positions = {
      'top-center': { top: '20px', left: '50%', transform: 'translateX(-50%)', right: 'auto', bottom: 'auto' },
      'top-right': { top: '20px', right: '20px', left: 'auto', bottom: 'auto', transform: 'none' },
      'top-left': { top: '20px', left: '20px', right: 'auto', bottom: 'auto', transform: 'none' },
      'bottom-center': { bottom: '20px', left: '50%', transform: 'translateX(-50%)', top: 'auto', right: 'auto' },
      'bottom-right': { bottom: '20px', right: '20px', left: 'auto', top: 'auto', transform: 'none' },
      'bottom-left': { bottom: '20px', left: '20px', right: 'auto', top: 'auto', transform: 'none' },
      'center': { top: '50%', left: '50%', transform: 'translate(-50%, -50%)', right: 'auto', bottom: 'auto' }
    };

    const pos = positions[this.position] || positions['top-center'];

    Object.entries(pos).forEach(([prop, value]) => {
      this.container.style[prop] = value;
    });
  }

  /**
   * Show a notification toast
   *
   * @param {string} message - The notification message
   * @param {string} type - Notification type: 'info', 'success', 'warning', 'error', 'loot'
   * @param {number} duration - Auto-dismiss duration in ms (null for default)
   * @param {Array} actions - Optional action buttons [{ label, callback }]
   * @returns {string} The notification ID for manual dismissal
   */
  show(message, type = 'info', duration = null, actions = []) {
    this.init();

    // Enforce max notifications: remove oldest if at limit
    while (this.notifications.length >= this.maxNotifications) {
      const oldest = this.notifications.shift();
      this._removeElement(oldest.id);
    }

    const id = `notif-${++this.notificationIdCounter}`;
    const dur = duration !== null ? duration : this.defaultDuration;

    const typeConfig = this._getTypeConfig(type);

    const el = document.createElement('div');
    el.id = id;
    el.className = `notification notification-${type}`;
    el.style.cssText = `
      pointer-events: auto;
      background: ${typeConfig.background};
      border: 1px solid ${typeConfig.border};
      border-left: 3px solid ${typeConfig.borderLeft};
      border-radius: 4px;
      padding: 12px 16px;
      color: ${typeConfig.color};
      font-size: 13px;
      line-height: 1.4;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      backdrop-filter: blur(8px);
      animation: notifSlideIn 0.3s ease forwards;
      display: flex;
      flex-direction: column;
      gap: 8px;
      opacity: 0;
      transform: translateY(-10px);
    `;

    // Message content
    const msgEl = document.createElement('div');
    msgEl.className = 'notification-message';
    msgEl.innerHTML = this._formatMessage(message, type);
    el.appendChild(msgEl);

    // Action buttons
    if (actions && actions.length > 0) {
      const actionsEl = document.createElement('div');
      actionsEl.className = 'notification-actions';
      actionsEl.style.cssText = 'display: flex; gap: 8px; margin-top: 4px;';

      actions.forEach(action => {
        const btn = document.createElement('button');
        btn.className = `notification-action-btn notification-action-${action.type || 'default'}`;
        btn.textContent = action.label;
        btn.style.cssText = `
          background: rgba(255,255,255,0.1);
          border: 1px solid rgba(255,255,255,0.2);
          color: #e0d0f0;
          padding: 4px 12px;
          border-radius: 3px;
          cursor: pointer;
          font-size: 12px;
          transition: background 0.2s;
        `;
        btn.addEventListener('mouseenter', () => {
          btn.style.background = 'rgba(255,255,255,0.2)';
        });
        btn.addEventListener('mouseleave', () => {
          btn.style.background = 'rgba(255,255,255,0.1)';
        });
        btn.addEventListener('click', () => {
          if (action.callback) action.callback();
          this.dismiss(id);
        });
        actionsEl.appendChild(btn);
      });

      el.appendChild(actionsEl);
    }

    // Close button
    const closeBtn = document.createElement('span');
    closeBtn.className = 'notification-close';
    closeBtn.innerHTML = '&times;';
    closeBtn.style.cssText = `
      position: absolute;
      top: 8px;
      right: 10px;
      cursor: pointer;
      font-size: 16px;
      color: rgba(255,255,255,0.4);
      transition: color 0.2s;
      line-height: 1;
    `;
    closeBtn.addEventListener('mouseenter', () => { closeBtn.style.color = 'rgba(255,255,255,0.8)'; });
    closeBtn.addEventListener('mouseleave', () => { closeBtn.style.color = 'rgba(255,255,255,0.4)'; });
    closeBtn.addEventListener('click', () => this.dismiss(id));
    el.style.position = 'relative';
    el.appendChild(closeBtn);

    // Click to dismiss
    el.addEventListener('click', (e) => {
      if (e.target.tagName !== 'BUTTON') {
        this.dismiss(id);
      }
    });

    this.container.appendChild(el);

    const notif = { id, element: el, type, timer: null, duration: dur };
    this.notifications.push(notif);

    // Trigger slide-in animation
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    });

    // Auto-dismiss timer
    if (dur > 0) {
      notif.timer = setTimeout(() => {
        this.dismiss(id);
      }, dur);
    }

    // Play sound
    this._playNotificationSound(type);

    return id;
  }

  /**
   * Dismiss a specific notification by ID with fade-out animation
   *
   * @param {string} id - The notification ID
   */
  dismiss(id) {
    const index = this.notifications.findIndex(n => n.id === id);
    if (index === -1) return;

    const notif = this.notifications[index];
    clearTimeout(notif.timer);

    this._removeElement(id);
    this.notifications.splice(index, 1);
  }

  /**
   * Dismiss all active notifications
   */
  dismissAll() {
    [...this.notifications].forEach(notif => {
      clearTimeout(notif.timer);
      this._removeElement(notif.id);
    });
    this.notifications = [];
  }

  /**
   * Show a specialized loot notification with item name and rarity color
   *
   * @param {object} item - The looted item
   * @param {number} duration - Override duration (default 5000ms)
   * @returns {string} Notification ID
   */
  showLootNotification(item, duration = 5000) {
    const rarityColor = this._getRarityColor(item?.rarity);
    const itemName = item?.name || 'Unknown Item';

    const message = `<span style="color:${rarityColor}; font-weight:bold;">${this._escapeHtml(itemName)}</span> acquired`;

    const actions = [];
    if (item) {
      actions.push({
        label: 'View',
        callback: () => {
          if (window.TooltipManager && window.event) {
            window.TooltipManager.showItemTooltip(item, null, window.event.clientX, window.event.clientY);
          }
        }
      });
    }

    return this.show(message, 'loot', duration, actions);
  }

  /**
   * Show a large, centered achievement notification with gold border
   *
   * @param {string} text - Achievement text
   * @param {string} title - Achievement title (optional)
   * @returns {string} Notification ID
   */
  showAchievementNotification(text, title = 'Achievement Unlocked') {
    this.init();

    const id = `notif-${++this.notificationIdCounter}`;

    const el = document.createElement('div');
    el.id = id;
    el.className = 'notification notification-achievement';
    el.style.cssText = `
      pointer-events: auto;
      background: linear-gradient(135deg, rgba(30, 25, 15, 0.95), rgba(50, 40, 20, 0.95));
      border: 2px solid #c8a84e;
      border-radius: 6px;
      padding: 20px 30px;
      color: #ffd700;
      font-size: 16px;
      text-align: center;
      box-shadow: 0 0 30px rgba(200, 168, 78, 0.3), 0 4px 20px rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(8px);
      animation: achievementPulse 0.5s ease;
      opacity: 0;
      transform: scale(0.9);
      position: relative;
      max-width: 500px;
      margin: 0 auto;
    `;

    // Title
    const titleEl = document.createElement('div');
    titleEl.style.cssText = 'font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #c8a84e; margin-bottom: 6px;';
    titleEl.textContent = title;
    el.appendChild(titleEl);

    // Achievement text
    const textEl = document.createElement('div');
    textEl.style.cssText = 'font-size: 18px; font-weight: bold; color: #ffd700;';
    textEl.textContent = text;
    el.appendChild(textEl);

    // Close button
    const closeBtn = document.createElement('span');
    closeBtn.innerHTML = '&times;';
    closeBtn.style.cssText = `
      position: absolute;
      top: 8px;
      right: 12px;
      cursor: pointer;
      font-size: 18px;
      color: rgba(200, 168, 78, 0.5);
      transition: color 0.2s;
    `;
    closeBtn.addEventListener('click', () => this.dismiss(id));
    el.appendChild(closeBtn);

    el.addEventListener('click', (e) => {
      if (e.target !== closeBtn) this.dismiss(id);
    });

    this.container.appendChild(el);

    const notif = { id, element: el, type: 'achievement', timer: null, duration: 8000 };
    this.notifications.push(notif);

    // Trigger animation
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'scale(1)';
    });

    // Auto-dismiss after 8 seconds
    notif.timer = setTimeout(() => {
      this.dismiss(id);
    }, 8000);

    // Play achievement sound
    if (window.AudioManager) {
      window.AudioManager.playSFX?.('achievement');
    }

    return id;
  }

  /**
   * Show an error notification with detail and a "Report Bug" action button
   *
   * @param {string|Error} error - Error message or Error object
   * @returns {string} Notification ID
   */
  showErrorMessage(error) {
    let message = 'An error occurred';
    let detail = '';

    if (error instanceof Error) {
      message = error.message || message;
      detail = error.stack || '';
    } else if (typeof error === 'object' && error.message) {
      message = error.message;
      detail = error.detail || error.stack || '';
    } else if (typeof error === 'string') {
      message = error;
    }

    const actions = [
      {
        label: 'Report Bug',
        type: 'danger',
        callback: () => {
          if (window.BugReport) {
            window.BugReport.open?.(message, detail);
          } else if (window.GameAPI) {
            window.GameAPI.reportBug?.(message, detail);
          } else {
            console.error('[Bug Report]', message, detail);
          }
        }
      },
      {
        label: 'Copy Details',
        callback: () => {
          const text = `Error: ${message}\n${detail}`;
          navigator.clipboard?.writeText(text).then(() => {
            this.show('Error details copied to clipboard', 'info', 2000);
          }).catch(() => {});
        }
      }
    ];

    return this.show(message, 'error', 10000, actions);
  }

  /**
   * Show a warning notification (shortcut method)
   */
  showWarning(message, duration = null) {
    return this.show(message, 'warning', duration);
  }

  /**
   * Show a success notification (shortcut method)
   */
  showSuccess(message, duration = null) {
    return this.show(message, 'success', duration);
  }

  /**
   * Show an info notification (shortcut method)
   */
  showInfo(message, duration = null) {
    return this.show(message, 'info', duration);
  }

  /**
   * Update the notification position from settings
   */
  updatePosition(position) {
    this.position = position;
    this._updateContainerPosition();
  }

  /**
   * Pause all auto-dismiss timers (e.g. when settings panel is open)
   */
  pause() {
    this.isPaused = true;
    this.notifications.forEach(notif => {
      clearTimeout(notif.timer);
    });
  }

  /**
   * Resume auto-dismiss timers
   */
  resume() {
    this.isPaused = false;
    this.notifications.forEach(notif => {
      if (notif.duration > 0) {
        notif.timer = setTimeout(() => {
          this.dismiss(notif.id);
        }, notif.duration);
      }
    });
  }

  /**
   * Remove a notification element with fade-out animation
   */
  _removeElement(id) {
    const el = document.getElementById(id);
    if (!el) return;

    el.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateX(20px)';

    setTimeout(() => {
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }, 300);
  }

  /**
   * Get the color configuration for a notification type
   */
  _getTypeConfig(type) {
    const configs = {
      info: {
        background: 'rgba(30, 50, 80, 0.95)',
        border: 'rgba(74, 144, 217, 0.4)',
        borderLeft: '#4a90d9',
        color: '#c0d8f0'
      },
      success: {
        background: 'rgba(20, 60, 30, 0.95)',
        border: 'rgba(68, 204, 68, 0.4)',
        borderLeft: '#44cc44',
        color: '#c0f0c0'
      },
      warning: {
        background: 'rgba(60, 50, 15, 0.95)',
        border: 'rgba(255, 200, 50, 0.4)',
        borderLeft: '#ffc832',
        color: '#f0e0c0'
      },
      error: {
        background: 'rgba(60, 20, 20, 0.95)',
        border: 'rgba(204, 68, 68, 0.4)',
        borderLeft: '#cc4444',
        color: '#f0c0c0'
      },
      loot: {
        background: 'rgba(50, 35, 15, 0.95)',
        border: 'rgba(200, 168, 78, 0.4)',
        borderLeft: '#c8a84e',
        color: '#f0e0c0'
      }
    };
    return configs[type] || configs.info;
  }

  /**
   * Format the message with an optional icon prefix based on type
   */
  _formatMessage(message, type) {
    const icons = {
      info: '&#9432;',
      success: '&#10004;',
      warning: '&#9888;',
      error: '&#10008;',
      loot: '&#9733;'
    };
    const icon = icons[type] || '';
    return icon ? `<span style="margin-right:6px;">${icon}</span>${message}` : message;
  }

  /**
   * Get the color for an item rarity (for loot notifications)
   */
  _getRarityColor(rarity) {
    const colors = {
      common: '#b0b0b0',
      normal: '#b0b0b0',
      magic: '#4a90d9',
      rare: '#ffd700',
      unique: '#ff8c00',
      legendary: '#a335ee',
      set: '#00ff00'
    };
    return colors[rarity?.toLowerCase()] || '#b0b0b0';
  }

  /**
   * Escape HTML to prevent XSS in notification content
   */
  _escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
  }

  /**
   * Play a notification sound based on type
   */
  _playNotificationSound(type) {
    if (!window.AudioManager) return;
    if (window.SettingsUI?.settings?.audio?.uiVolume === 0) return;

    const sounds = {
      info: 'notif_info',
      success: 'notif_success',
      warning: 'notif_warning',
      error: 'notif_error',
      loot: 'notif_loot'
    };

    const sound = sounds[type];
    if (sound) {
      window.AudioManager.playSFX?.(sound);
    }
  }
}

window.NotificationManager = new NotificationManager();
