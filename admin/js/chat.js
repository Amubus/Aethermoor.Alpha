/**
 * Aethermoor Admin Panel - Chat Monitoring Module
 * Real-time chat feed, search, profanity filter, mute/ban, export logs
 */

(function() {
    'use strict';

    let chatMessages = [];
    let chatPollInterval = null;
    let profanityConfig = {};

    async function load() {
        await loadChatMessages();
        await loadProfanityConfig();
        setupEventListeners();
        startChatPolling();
    }

    async function loadChatMessages() {
        try {
            const data = await window.adminApi('/chat/messages?limit=100');
            chatMessages = data.messages || [];
            renderChatFeed(chatMessages);
        } catch (error) {
            console.error('Failed to load chat messages:', error);
        }
    }

    function renderChatFeed(messages) {
        const feed = document.getElementById('chatFeed');
        if (!feed) return;

        feed.innerHTML = messages.length === 0 ?
            '<div class="text-center text-muted" style="padding: 40px;">No messages found</div>' :
            messages.map(msg => `
                <div class="chat-message ${msg.flagged ? 'flagged' : ''}" data-msg-id="${msg.id}">
                    <span class="msg-time">${formatTime(msg.timestamp)}</span>
                    <span class="msg-user">${escapeHtml(msg.username)}</span>
                    <span class="msg-channel">[${escapeHtml(msg.channel || 'global')}]</span>
                    <span class="msg-text">${highlightKeywords(escapeHtml(msg.text))}</span>
                    <div class="msg-actions">
                        <button class="btn btn-xs btn-warning" onclick="window.AdminChat.muteUser('${msg.userId}', '${escapeHtml(msg.username)}')" title="Mute">
                            <i class="fas fa-volume-mute"></i>
                        </button>
                        <button class="btn btn-xs btn-danger" onclick="window.AdminChat.banUser('${msg.userId}', '${escapeHtml(msg.username)}')" title="Ban">
                            <i class="fas fa-ban"></i>
                        </button>
                        <button class="btn btn-xs btn-secondary" onclick="window.AdminChat.flagMessage('${msg.id}')" title="Flag">
                            <i class="fas fa-flag"></i>
                        </button>
                    </div>
                </div>
            `).join('');

        feed.scrollTop = feed.scrollHeight;
    }

    function setupEventListeners() {
        const searchInput = document.getElementById('chatSearch');
        if (searchInput) {
            let debounceTimer;
            searchInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => filterChat(), 300);
            });
        }

        const userFilter = document.getElementById('chatUserFilter');
        if (userFilter) userFilter.addEventListener('input', () => filterChat());

        const dateFilter = document.getElementById('chatDateFilter');
        if (dateFilter) dateFilter.addEventListener('change', () => filterChat());

        const exportBtn = document.getElementById('exportChatBtn');
        if (exportBtn) exportBtn.addEventListener('click', exportChatLogs);

        const profanityBtn = document.getElementById('profanityConfigBtn');
        if (profanityBtn) profanityBtn.addEventListener('click', openProfanityConfig);
    }

    function filterChat() {
        const search = (document.getElementById('chatSearch')?.value || '').toLowerCase();
        const userFilter = (document.getElementById('chatUserFilter')?.value || '').toLowerCase();
        const dateFilter = document.getElementById('chatDateFilter')?.value;

        let filtered = chatMessages.filter(msg => {
            if (search && !msg.text.toLowerCase().includes(search)) return false;
            if (userFilter && !(msg.username || '').toLowerCase().includes(userFilter)) return false;
            if (dateFilter) {
                const msgDate = new Date(msg.timestamp).toISOString().split('T')[0];
                if (msgDate !== dateFilter) return false;
            }
            return true;
        });

        renderChatFeed(filtered);
    }

    function startChatPolling() {
        if (chatPollInterval) clearInterval(chatPollInterval);
        chatPollInterval = setInterval(async () => {
            try {
                const lastId = chatMessages.length > 0 ? chatMessages[chatMessages.length - 1].id : 0;
                const data = await window.adminApi(`/chat/messages?after=${lastId}&limit=50`);
                if (data.messages && data.messages.length > 0) {
                    chatMessages = [...chatMessages, ...data.messages];
                    renderChatFeed(chatMessages);
                }
            } catch (e) {
                console.error('Chat poll error:', e);
            }
        }, 5000);
    }

    function stopChatPolling() {
        if (chatPollInterval) {
            clearInterval(chatPollInterval);
            chatPollInterval = null;
        }
    }

    async function muteUser(userId, username) {
        const confirmed = await window.confirmAction(`Mute ${username}'s chat access?`);
        if (!confirmed) return;

        const durationStr = prompt('Mute duration (hours, 0 for permanent):', '24');
        if (durationStr === null) return;

        try {
            await window.adminApi(`/users/${userId}/mute`, {
                method: 'POST',
                body: JSON.stringify({ duration: parseInt(durationStr) || 0, source: 'chat_monitor' })
            });
            showToast('success', 'User Muted', `${username} has been muted.`);
        } catch (error) {
            showToast('error', 'Mute Failed', error.message);
        }
    }

    async function banUser(userId, username) {
        const confirmed = await window.confirmAction(`Ban ${username} from the server?`);
        if (!confirmed) return;

        const reason = prompt('Ban reason:', 'Chat violation');
        if (reason === null) return;

        try {
            await window.adminApi(`/users/${userId}/ban`, {
                method: 'POST',
                body: JSON.stringify({ reason: reason || 'Chat violation', duration: 0, source: 'chat_monitor' })
            });
            showToast('success', 'User Banned', `${username} has been banned.`);
        } catch (error) {
            showToast('error', 'Ban Failed', error.message);
        }
    }

    async function flagMessage(msgId) {
        try {
            await window.adminApi(`/chat/messages/${msgId}/flag`, { method: 'POST' });
            showToast('success', 'Flagged', 'Message has been flagged for review.');
            const msg = chatMessages.find(m => m.id == msgId);
            if (msg) msg.flagged = true;
            filterChat();
        } catch (error) {
            showToast('error', 'Flag Failed', error.message);
        }
    }

    async function loadProfanityConfig() {
        try {
            const data = await window.adminApi('/chat/profanity');
            profanityConfig = data.config || { words: [], autoMute: false, autoMuteDuration: 1, replacement: '***' };
        } catch (error) {
            console.error('Failed to load profanity config:', error);
            profanityConfig = { words: [], autoMute: false, autoMuteDuration: 1, replacement: '***' };
        }
    }

    function openProfanityConfig() {
        const content = `
            <form id="profanityConfigForm">
                <div class="form-group">
                    <label>Filtered Words (one per line)</label>
                    <textarea id="profanityWords" rows="8">${(profanityConfig.words || []).join('\n')}</textarea>
                </div>
                <div class="form-group">
                    <label>Replacement Text</label>
                    <input type="text" id="profanityReplacement" value="${escapeHtml(profanityConfig.replacement || '***')}">
                </div>
                <div class="form-group">
                    <label class="checkbox-label">
                        <input type="checkbox" id="profanityAutoMute" ${profanityConfig.autoMute ? 'checked' : ''}>
                        Auto-mute on profanity detection
                    </label>
                </div>
                <div class="form-group">
                    <label>Auto-mute Duration (minutes)</label>
                    <input type="number" id="profanityMuteDuration" value="${profanityConfig.autoMuteDuration || 1}" min="1">
                </div>
                <div class="form-group">
                    <label>Strike Threshold (mutes after X violations)</label>
                    <input type="number" id="profanityStrikeThreshold" value="${profanityConfig.strikeThreshold || 3}" min="1">
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save Filter</button>
                    <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                </div>
            </form>
        `;

        if (window.AdminModal) {
            window.AdminModal.open({
                title: 'Profanity Filter Configuration',
                content,
                footer: null
            });
        }

        document.getElementById('profanityConfigForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const words = document.getElementById('profanityWords').value
                .split('\n')
                .map(w => w.trim().toLowerCase())
                .filter(w => w.length > 0);

            try {
                await window.adminApi('/chat/profanity', {
                    method: 'PUT',
                    body: JSON.stringify({
                        words,
                        replacement: document.getElementById('profanityReplacement').value,
                        autoMute: document.getElementById('profanityAutoMute').checked,
                        autoMuteDuration: parseInt(document.getElementById('profanityMuteDuration').value),
                        strikeThreshold: parseInt(document.getElementById('profanityStrikeThreshold').value)
                    })
                });
                showToast('success', 'Filter Updated', 'Profanity filter has been updated.');
                window.AdminModal.close();
                await loadProfanityConfig();
            } catch (error) {
                showToast('error', 'Update Failed', error.message);
            }
        });
    }

    function exportChatLogs() {
        const filteredMessages = chatMessages;
        const headers = ['Timestamp', 'Username', 'Channel', 'Message', 'Flagged'];
        const rows = filteredMessages.map(msg => [
            msg.timestamp, msg.username, msg.channel || 'global',
            msg.text, msg.flagged ? 'Yes' : 'No'
        ]);

        let csv = headers.join(',') + '\n';
        rows.forEach(row => {
            csv += row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(',') + '\n';
        });

        downloadFile(csv, 'chat_logs_export.csv', 'text/csv');
        showToast('success', 'Export Complete', `${filteredMessages.length} messages exported.`);
    }

    function downloadFile(content, filename, type) {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    }

    function formatTime(dateStr) {
        if (!dateStr) return '';
        return new Date(dateStr).toLocaleTimeString();
    }

    function highlightKeywords(text) {
        const search = document.getElementById('chatSearch')?.value?.trim();
        if (!search || !text) return text;

        const regex = new RegExp(`(${escapeRegex(search)})`, 'gi');
        return text.replace(regex, '<mark style="background: var(--gold-primary); color: #000;">$1</mark>');
    }

    function escapeRegex(str) {
        return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function showToast(type, title, message) {
        if (window.showToast) window.showToast(type, title, message);
    }

    window.AdminChat = {
        load, loadChatMessages, muteUser, banUser, flagMessage,
        openProfanityConfig, exportChatLogs, filterChat, stopChatPolling
    };
})();
