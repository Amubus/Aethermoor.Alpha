/**
 * Aethermoor - Mail UI System
 * In-game mail system with inbox, reading, attachments, claim, and compose functionality.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class MailUI {
  constructor() {
    this.inbox = [];
    this.selectedMail = null;
    this.activeView = 'inbox';
    this.maxInbox = 50;
    this.currentPage = 1;
    this.perPage = 10;
    this.container = null;
    this._pendingAttachments = [];
    this._boundHandlers = {};
  }

  init() {
    this.container = document.getElementById('mail-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'mail-panel';
      this.container.className = 'panel mail-panel';
      document.body.appendChild(this.container);
    }

    this._buildInboxList();
    this._buildMailReader();
    this._buildComposeForm();
    this._bindEvents();
    this.loadInbox();
  }

  _buildInboxList() {
    const inboxSection = document.createElement('div');
    inboxSection.id = 'mail-inbox';
    inboxSection.className = 'mail-inbox';
    inboxSection.innerHTML = `
      <div class="mail-header">
        <h3>Inbox</h3>
        <div class="mail-header-actions">
          <button id="mail-compose-btn" class="btn btn-primary">Compose</button>
          <span id="mail-unread-count" class="unread-badge">0</span>
        </div>
      </div>
      <div id="mail-list" class="mail-list"></div>
      <div id="mail-pagination" class="mail-pagination">
        <button id="mail-prev-page" class="btn btn-small" disabled>&laquo; Prev</button>
        <span id="mail-page-info">Page 1</span>
        <button id="mail-next-page" class="btn btn-small">Next &raquo;</button>
      </div>
    `;
    this.container.appendChild(inboxSection);
  }

  _buildMailReader() {
    const readerSection = document.createElement('div');
    readerSection.id = 'mail-reader';
    readerSection.className = 'mail-reader hidden';
    readerSection.innerHTML = `
      <div class="mail-reader-header">
        <button id="mail-back-to-inbox" class="btn btn-small">&larr; Back</button>
        <button id="mail-reply-btn" class="btn btn-small">Reply</button>
        <button id="mail-delete-btn" class="btn btn-small btn-danger">Delete</button>
      </div>
      <div id="mail-reader-content" class="mail-reader-content">
        <div class="mail-meta">
          <div class="mail-meta-row">
            <span class="mail-meta-label">From:</span>
            <span id="mail-sender" class="mail-meta-value"></span>
          </div>
          <div class="mail-meta-row">
            <span class="mail-meta-label">Subject:</span>
            <span id="mail-subject" class="mail-meta-value"></span>
          </div>
          <div class="mail-meta-row">
            <span class="mail-meta-label">Date:</span>
            <span id="mail-date" class="mail-meta-value"></span>
          </div>
        </div>
        <div id="mail-body" class="mail-body"></div>
        <div id="mail-attachments" class="mail-attachments hidden">
          <h4>Attachments</h4>
          <div id="mail-attachment-list" class="mail-attachment-list"></div>
          <button id="mail-claim-all-btn" class="btn btn-primary">Claim All Attachments</button>
        </div>
      </div>
    `;
    this.container.appendChild(readerSection);
  }

  _buildComposeForm() {
    const composeSection = document.createElement('div');
    composeSection.id = 'mail-compose';
    composeSection.className = 'mail-compose hidden';
    composeSection.innerHTML = `
      <div class="mail-compose-header">
        <button id="mail-cancel-compose" class="btn btn-small">&larr; Cancel</button>
        <h3>Compose Mail</h3>
      </div>
      <form id="mail-compose-form" class="mail-compose-form">
        <div class="form-group">
          <label for="mail-recipient">Recipient</label>
          <input type="text" id="mail-recipient" class="form-input" placeholder="Player name" autocomplete="off" />
          <div id="mail-recipient-suggestions" class="suggestions-dropdown hidden"></div>
        </div>
        <div class="form-group">
          <label for="mail-subject-input">Subject</label>
          <input type="text" id="mail-subject-input" class="form-input" placeholder="Subject" maxlength="100" />
        </div>
        <div class="form-group">
          <label for="mail-body-input">Message</label>
          <textarea id="mail-body-input" class="form-input form-textarea" placeholder="Write your message..." maxlength="2000"></textarea>
        </div>
        <div class="form-group">
          <label>Attachments (from inventory)</label>
          <div id="mail-attachment-picker" class="mail-attachment-picker">
            <button type="button" id="mail-add-attachment-btn" class="btn btn-small">+ Add Item</button>
            <div id="mail-selected-attachments" class="mail-selected-attachments"></div>
          </div>
        </div>
        <div class="form-group">
          <label for="mail-gold-input">Gold to Send</label>
          <input type="number" id="mail-gold-input" class="form-input" min="0" value="0" placeholder="0" />
        </div>
        <div class="form-actions">
          <button type="submit" id="mail-send-btn" class="btn btn-primary">Send Mail</button>
        </div>
      </form>
    `;
    this.container.appendChild(composeSection);
  }

  _bindEvents() {
    const handler = (id, event, fn) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener(event, fn);
        this._boundHandlers[id + event] = fn;
      }
    };

    handler('mail-compose-btn', 'click', () => this._showComposeView());
    handler('mail-back-to-inbox', 'click', () => this._showInboxView());
    handler('mail-cancel-compose', 'click', () => this._showInboxView());
    handler('mail-reply-btn', 'click', () => this.selectedMail && this.replyToMail(this.selectedMail.id));
    handler('mail-delete-btn', 'click', () => this.selectedMail && this.deleteMail(this.selectedMail.id));
    handler('mail-claim-all-btn', 'click', () => this.selectedMail && this.claimAttachments(this.selectedMail.id));
    handler('mail-prev-page', 'click', () => {
      if (this.currentPage > 1) { this.currentPage--; this.render(); }
    });
    handler('mail-next-page', 'click', () => {
      if (this.currentPage < this._getTotalPages()) { this.currentPage++; this.render(); }
    });

    const composeForm = document.getElementById('mail-compose-form');
    if (composeForm) {
      composeForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this._handleComposeSubmit();
      });
    }

    const addAttachmentBtn = document.getElementById('mail-add-attachment-btn');
    if (addAttachmentBtn) {
      addAttachmentBtn.addEventListener('click', () => this._openAttachmentPicker());
    }

    const recipientInput = document.getElementById('mail-recipient');
    if (recipientInput) {
      recipientInput.addEventListener('input', (e) => this._onRecipientInput(e.target.value));
    }
  }

  render() {
    if (this.activeView === 'inbox') {
      this._renderInboxList();
    } else if (this.activeView === 'read') {
      this._renderMailReader();
    } else if (this.activeView === 'compose') {
      this._renderComposeForm();
    }
    this._updateUnreadCount();
  }

  _renderInboxList() {
    const listEl = document.getElementById('mail-list');
    if (!listEl) return;

    const sorted = [...this.inbox].sort((a, b) => new Date(b.date) - new Date(a.date));
    const totalPages = this._getTotalPages();
    const start = (this.currentPage - 1) * this.perPage;
    const pageItems = sorted.slice(start, start + this.perPage);

    if (pageItems.length === 0) {
      listEl.innerHTML = '<div class="mail-empty-state">Your inbox is empty</div>';
    } else {
      listEl.innerHTML = pageItems.map(mail => `
        <div class="mail-item ${mail.isRead ? '' : 'unread'} ${mail.hasAttachments ? 'has-attachments' : ''}" data-mail-id="${mail.id}">
          <div class="mail-item-sender">${this._escapeHtml(mail.sender)}</div>
          <div class="mail-item-subject">${this._escapeHtml(mail.subject)}</div>
          <div class="mail-item-date">${this._formatDate(mail.date)}</div>
          ${mail.hasAttachments ? '<span class="mail-item-attachment-icon" title="Has attachments">\u{1F4CE}</span>' : ''}
          ${mail.goldAmount > 0 ? '<span class="mail-item-gold-icon" title="' + mail.goldAmount + ' gold attached">\u{1F4B0}</span>' : ''}
        </div>
      `).join('');

      listEl.querySelectorAll('.mail-item').forEach(el => {
        el.addEventListener('click', () => {
          const mailId = el.dataset.mailId;
          this.readMail(mailId);
        });
      });
    }

    const pageInfo = document.getElementById('mail-page-info');
    if (pageInfo) pageInfo.textContent = `Page ${this.currentPage} of ${totalPages}`;

    const prevBtn = document.getElementById('mail-prev-page');
    if (prevBtn) prevBtn.disabled = this.currentPage <= 1;

    const nextBtn = document.getElementById('mail-next-page');
    if (nextBtn) nextBtn.disabled = this.currentPage >= totalPages;
  }

  _renderMailReader() {
    if (!this.selectedMail) return;

    const mail = this.selectedMail;
    const senderEl = document.getElementById('mail-sender');
    const subjectEl = document.getElementById('mail-subject');
    const dateEl = document.getElementById('mail-date');
    const bodyEl = document.getElementById('mail-body');
    const attachmentsSection = document.getElementById('mail-attachments');
    const attachmentList = document.getElementById('mail-attachment-list');
    const claimAllBtn = document.getElementById('mail-claim-all-btn');

    if (senderEl) senderEl.textContent = mail.sender;
    if (subjectEl) subjectEl.textContent = mail.subject;
    if (dateEl) dateEl.textContent = this._formatDate(mail.date);
    if (bodyEl) bodyEl.innerHTML = this._formatMailBody(mail.body);

    if (mail.attachments && mail.attachments.length > 0) {
      if (attachmentsSection) attachmentsSection.classList.remove('hidden');
      if (attachmentList) {
        attachmentList.innerHTML = mail.attachments.map(att => `
          <div class="mail-attachment-item" data-attachment-id="${att.id}">
            <span class="mail-attachment-icon">${this._getItemIcon(att)}</span>
            <span class="mail-attachment-name">${this._escapeHtml(att.name)}</span>
            ${att.quantity > 1 ? `<span class="mail-attachment-qty">x${att.quantity}</span>` : ''}
            <button class="btn btn-small mail-claim-btn" data-attachment-id="${att.id}">Claim</button>
          </div>
        `).join('');

        attachmentList.querySelectorAll('.mail-claim-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const attId = btn.dataset.attachmentId;
            this._claimSingleAttachment(mail.id, attId);
          });
        });
      }
      if (claimAllBtn) {
        const unclaimed = mail.attachments.filter(a => !a.claimed);
        claimAllBtn.style.display = unclaimed.length > 0 ? 'inline-block' : 'none';
        if (mail.attachments.every(a => a.claimed)) {
          claimAllBtn.textContent = 'All Claimed';
          claimAllBtn.disabled = true;
        } else {
          claimAllBtn.textContent = 'Claim All Attachments';
          claimAllBtn.disabled = false;
        }
      }
    } else {
      if (attachmentsSection) attachmentsSection.classList.add('hidden');
    }

    if (mail.goldAmount > 0 && !mail.goldClaimed) {
      let goldSection = document.getElementById('mail-gold-section');
      if (!goldSection) {
        goldSection = document.createElement('div');
        goldSection.id = 'mail-gold-section';
        goldSection.className = 'mail-gold-attachment';
        if (attachmentsSection) attachmentsSection.appendChild(goldSection);
      }
      goldSection.innerHTML = `
        <span class="mail-gold-amount">${mail.goldAmount} Gold</span>
        <button id="mail-claim-gold-btn" class="btn btn-small">Claim Gold</button>
      `;
      const claimGoldBtn = document.getElementById('mail-claim-gold-btn');
      if (claimGoldBtn) {
        claimGoldBtn.addEventListener('click', () => this._claimGold(mail.id));
      }
    }
  }

  _renderComposeForm() {
    const attachmentContainer = document.getElementById('mail-selected-attachments');
    if (attachmentContainer) {
      attachmentContainer.innerHTML = this._pendingAttachments.map(att => `
        <div class="pending-attachment" data-item-id="${att.id}">
          <span>${this._escapeHtml(att.name)}</span>
          <button type="button" class="btn-remove-attachment" data-item-id="${att.id}">&times;</button>
        </div>
      `).join('');

      attachmentContainer.querySelectorAll('.btn-remove-attachment').forEach(btn => {
        btn.addEventListener('click', () => {
          const itemId = btn.dataset.itemId;
          this._pendingAttachments = this._pendingAttachments.filter(a => a.id !== itemId);
          this._renderComposeForm();
        });
      });
    }
  }

  async loadInbox() {
    try {
      const response = await window.GameAPI.getMailInbox();
      if (response && response.success) {
        this.inbox = response.mails || [];
        if (this.inbox.length > this.maxInbox) {
          this.inbox = this.inbox.slice(0, this.maxInbox);
        }
        this.render();
      }
    } catch (err) {
      console.error('[MailUI] Failed to load inbox:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to load mail inbox', 'error');
      }
    }
  }

  async readMail(mailId) {
    const mail = this.inbox.find(m => m.id === mailId);
    if (!mail) {
      if (window.NotificationManager) window.NotificationManager.show('Mail not found', 'error');
      return;
    }

    if (!mail.isRead) {
      try {
        await window.GameAPI.markMailRead(mailId);
        mail.isRead = true;
      } catch (err) {
        console.error('[MailUI] Failed to mark mail as read:', err);
      }
    }

    this.selectedMail = mail;
    this.activeView = 'read';
    this._showReaderView();
    this.render();
  }

  async claimAttachments(mailId) {
    const mail = this.inbox.find(m => m.id === mailId);
    if (!mail || !mail.attachments || mail.attachments.length === 0) return;

    const unclaimed = mail.attachments.filter(a => !a.claimed);
    if (unclaimed.length === 0) {
      if (window.NotificationManager) window.NotificationManager.show('All attachments already claimed', 'info');
      return;
    }

    try {
      const response = await window.GameAPI.claimMailAttachments(mailId);
      if (response && response.success) {
        mail.attachments.forEach(a => a.claimed = true);
        if (window.NotificationManager) {
          window.NotificationManager.show(`Claimed ${unclaimed.length} attachment(s)`, 'success');
        }
        if (window.GameState && window.GameState.inventory) {
          window.GameState.inventory.addItems(unclaimed);
        }
        this.render();
      }
    } catch (err) {
      console.error('[MailUI] Failed to claim attachments:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to claim attachments', 'error');
      }
    }
  }

  async _claimSingleAttachment(mailId, attachmentId) {
    const mail = this.inbox.find(m => m.id === mailId);
    if (!mail) return;

    const attachment = mail.attachments.find(a => a.id === attachmentId);
    if (!attachment || attachment.claimed) return;

    try {
      const response = await window.GameAPI.claimMailAttachment(mailId, attachmentId);
      if (response && response.success) {
        attachment.claimed = true;
        if (window.NotificationManager) {
          window.NotificationManager.show(`Claimed ${attachment.name}`, 'success');
        }
        if (window.GameState && window.GameState.inventory) {
          window.GameState.inventory.addItem(attachment);
        }
        this.render();
      }
    } catch (err) {
      console.error('[MailUI] Failed to claim attachment:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to claim attachment', 'error');
      }
    }
  }

  async _claimGold(mailId) {
    const mail = this.inbox.find(m => m.id === mailId);
    if (!mail || mail.goldAmount <= 0 || mail.goldClaimed) return;

    try {
      const response = await window.GameAPI.claimMailGold(mailId);
      if (response && response.success) {
        mail.goldClaimed = true;
        if (window.NotificationManager) {
          window.NotificationManager.show(`Claimed ${mail.goldAmount} gold`, 'success');
        }
        if (window.GameState) {
          window.GameState.gold = (window.GameState.gold || 0) + mail.goldAmount;
        }
        this.render();
      }
    } catch (err) {
      console.error('[MailUI] Failed to claim gold:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to claim gold', 'error');
      }
    }
  }

  async deleteMail(mailId) {
    if (!confirm('Are you sure you want to delete this mail?')) return;

    try {
      const response = await window.GameAPI.deleteMail(mailId);
      if (response && response.success) {
        this.inbox = this.inbox.filter(m => m.id !== mailId);
        if (this.selectedMail && this.selectedMail.id === mailId) {
          this.selectedMail = null;
        }
        this._showInboxView();
        this.render();
        if (window.NotificationManager) window.NotificationManager.show('Mail deleted', 'success');
      }
    } catch (err) {
      console.error('[MailUI] Failed to delete mail:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to delete mail', 'error');
      }
    }
  }

  async composeMail(recipient, subject, body, attachments = [], gold = 0) {
    if (!recipient || recipient.trim() === '') {
      if (window.NotificationManager) window.NotificationManager.show('Recipient is required', 'error');
      return false;
    }

    if (!subject || subject.trim() === '') {
      if (window.NotificationManager) window.NotificationManager.show('Subject is required', 'error');
      return false;
    }

    if (gold < 0) {
      if (window.NotificationManager) window.NotificationManager.show('Invalid gold amount', 'error');
      return false;
    }

    if (window.GameState && window.GameState.gold < gold) {
      if (window.NotificationManager) window.NotificationManager.show('Not enough gold', 'error');
      return false;
    }

    const playerName = window.GameState?.player?.name || '';
    if (recipient.toLowerCase() === playerName.toLowerCase()) {
      if (window.NotificationManager) window.NotificationManager.show('Cannot send mail to yourself', 'error');
      return false;
    }

    try {
      const response = await window.GameAPI.sendMail({
        recipient: recipient.trim(),
        subject: subject.trim(),
        body: body.trim(),
        attachments: attachments.map(a => ({ id: a.id, quantity: a.quantity || 1 })),
        gold
      });

      if (response && response.success) {
        if (window.NotificationManager) {
          window.NotificationManager.show(`Mail sent to ${recipient}`, 'success');
        }
        this._pendingAttachments = [];
        this._showInboxView();
        this.loadInbox();
        return true;
      } else {
        if (window.NotificationManager) {
          window.NotificationManager.show(response.message || 'Failed to send mail', 'error');
        }
        return false;
      }
    } catch (err) {
      console.error('[MailUI] Failed to send mail:', err);
      if (window.NotificationManager) {
        window.NotificationManager.show('Failed to send mail', 'error');
      }
      return false;
    }
  }

  replyToMail(mailId) {
    const mail = this.inbox.find(m => m.id === mailId);
    if (!mail) return;

    this._showComposeView();

    const recipientInput = document.getElementById('mail-recipient');
    const subjectInput = document.getElementById('mail-subject-input');
    const bodyInput = document.getElementById('mail-body-input');

    if (recipientInput) recipientInput.value = mail.sender;
    if (subjectInput) {
      subjectInput.value = mail.subject.startsWith('Re:') ? mail.subject : `Re: ${mail.subject}`;
    }
    if (bodyInput) {
      bodyInput.value = `\n\n--- Original Message ---\nFrom: ${mail.sender}\nDate: ${this._formatDate(mail.date)}\n\n${mail.body}`;
    }
  }

  getUnreadCount() {
    return this.inbox.filter(m => !m.isRead).length;
  }

  _showInboxView() {
    this.activeView = 'inbox';
    this.selectedMail = null;
    this._pendingAttachments = [];
    this._updateViewVisibility();
    this.render();
  }

  _showComposeView() {
    this.activeView = 'compose';
    this._pendingAttachments = this._pendingAttachments || [];
    this._updateViewVisibility();
    this.render();
  }

  _showReaderView() {
    this._updateViewVisibility();
  }

  _updateViewVisibility() {
    const inbox = document.getElementById('mail-inbox');
    const reader = document.getElementById('mail-reader');
    const compose = document.getElementById('mail-compose');

    if (inbox) inbox.classList.toggle('hidden', this.activeView !== 'inbox');
    if (reader) reader.classList.toggle('hidden', this.activeView !== 'read');
    if (compose) compose.classList.toggle('hidden', this.activeView !== 'compose');
  }

  async _handleComposeSubmit() {
    const recipient = document.getElementById('mail-recipient')?.value || '';
    const subject = document.getElementById('mail-subject-input')?.value || '';
    const body = document.getElementById('mail-body-input')?.value || '';
    const gold = parseInt(document.getElementById('mail-gold-input')?.value || '0', 10);

    const success = await this.composeMail(recipient, subject, body, this._pendingAttachments || [], gold);
    if (success) {
      const form = document.getElementById('mail-compose-form');
      if (form) form.reset();
      this._pendingAttachments = [];
    }
  }

  _openAttachmentPicker() {
    if (!window.GameState || !window.GameState.inventory) {
      if (window.NotificationManager) window.NotificationManager.show('Inventory not available', 'error');
      return;
    }

    const items = window.GameState.inventory.getTradeableItems();
    if (items.length === 0) {
      if (window.NotificationManager) window.NotificationManager.show('No tradeable items in inventory', 'info');
      return;
    }

    this._pendingAttachments = this._pendingAttachments || [];
    const availableItems = items.filter(item => !this._pendingAttachments.some(a => a.id === item.id));

    if (availableItems.length === 0) {
      if (window.NotificationManager) window.NotificationManager.show('All tradeable items already attached', 'info');
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal mail-attachment-modal">
        <div class="modal-header">
          <h3>Select Attachment</h3>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <div class="item-grid">
            ${availableItems.map(item => `
              <div class="item-slot" data-item-id="${item.id}">
                <span class="item-icon">${this._getItemIcon(item)}</span>
                <span class="item-name">${this._escapeHtml(item.name)}</span>
                ${item.quantity > 1 ? `<span class="item-qty">x${item.quantity}</span>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector('.modal-close').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

    overlay.querySelectorAll('.item-slot').forEach(slot => {
      slot.addEventListener('click', () => {
        const itemId = slot.dataset.itemId;
        const item = items.find(i => i.id === itemId);
        if (item) {
          this._pendingAttachments.push({ id: item.id, name: item.name, quantity: 1 });
          this._renderComposeForm();
          if (window.NotificationManager) {
            window.NotificationManager.show(`Added ${item.name} as attachment`, 'info');
          }
        }
        overlay.remove();
      });
    });
  }

  _onRecipientInput(value) {
    const suggestionsEl = document.getElementById('mail-recipient-suggestions');
    if (!suggestionsEl || !value) {
      if (suggestionsEl) suggestionsEl.classList.add('hidden');
      return;
    }

    const friends = window.GameState?.friends?.getOnlineFriends?.() || [];
    const matches = friends.filter(f => f.name.toLowerCase().includes(value.toLowerCase())).slice(0, 5);

    if (matches.length === 0) {
      suggestionsEl.classList.add('hidden');
      return;
    }

    suggestionsEl.innerHTML = matches.map(f => `
      <div class="suggestion-item" data-name="${this._escapeHtml(f.name)}">${this._escapeHtml(f.name)}</div>
    `).join('');
    suggestionsEl.classList.remove('hidden');

    suggestionsEl.querySelectorAll('.suggestion-item').forEach(item => {
      item.addEventListener('click', () => {
        document.getElementById('mail-recipient').value = item.dataset.name;
        suggestionsEl.classList.add('hidden');
      });
    });
  }

  _updateUnreadCount() {
    const badge = document.getElementById('mail-unread-count');
    if (badge) {
      const count = this.getUnreadCount();
      badge.textContent = count > 0 ? count : '';
      badge.style.display = count > 0 ? 'inline' : 'none';
    }
  }

  _getTotalPages() {
    return Math.max(1, Math.ceil(this.inbox.length / this.perPage));
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  _formatDate(dateStr) {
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

  _formatMailBody(body) {
    return this._escapeHtml(body).replace(/\n/g, '<br>');
  }

  _getItemIcon(item) {
    if (item.icon) return item.icon;
    const typeIcons = {
      weapon: '\u2694\uFE0F', armor: '\U0001F6E1\uFE0F', potion: '\U0001F9EA', material: '\U0001FAA8',
      gem: '\U0001F48E', food: '\U0001F356', scroll: '\U0001F4DC', misc: '\U0001F4E6'
    };
    return typeIcons[item.type] || '\U0001F4E6';
  }
}

if (window.PanelManager) {
  window.PanelManager.register('mail', MailUI);
}

window.MailUI = window.MailUI || new MailUI();
