/**
 * Aethermoor Admin Panel - Server Settings Module
 * Game balance, events, maintenance, broadcasts, rate limiting, database
 */

(function() {
    'use strict';

    let currentSettings = {};

    async function load() {
        await loadSettings();
        setupEventListeners();
    }

    async function loadSettings() {
        try {
            const data = await window.adminApi('/settings');
            currentSettings = data.settings || {};
            populateSettings(currentSettings);
        } catch (error) {
            console.error('Failed to load settings:', error);
        }
    }

    function populateSettings(settings) {
        // Game Balance
        const balance = settings.gameBalance || {};
        setVal('xpMultiplier', balance.xpMultiplier || 1.0);
        setVal('dropRateMultiplier', balance.dropRateMultiplier || 1.0);
        setVal('goldMultiplier', balance.goldMultiplier || 1.0);
        setVal('hpMultiplier', balance.hpMultiplier || 1.0);
        setVal('damageMultiplier', balance.damageMultiplier || 1.0);
        setVal('critMultiplier', balance.critMultiplier || 1.0);

        // Server
        const server = settings.server || {};
        const maintToggle = document.getElementById('maintenanceToggle');
        if (maintToggle) {
            maintToggle.checked = server.maintenanceMode || false;
            updateMaintenanceUI(server.maintenanceMode);
        }
        setVal('maintenanceMessage', server.maintenanceMessage || '');

        // Rate Limiting
        const rateLimit = settings.rateLimiting || {};
        setVal('rateLogin', rateLimit.login || 5);
        setVal('rateChat', rateLimit.chat || 30);
        setVal('rateTrade', rateLimit.trade || 10);
        setVal('rateExchange', rateLimit.exchange || 5);
        setVal('rateApi', rateLimit.api || 60);
        setVal('rateBanDuration', rateLimit.banDuration || 30);

        // Database
        if (settings.database) {
            setVal('lastBackupTime', settings.database.lastBackup ? formatDate(settings.database.lastBackup) : 'No backup recorded');
            if (settings.database.stats) {
                document.getElementById('dbStats').innerHTML = `
                    <div class="form-row">
                        <div class="form-group">
                            <label>Tables</label>
                            <input type="text" value="${settings.database.stats.tables || 0}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Total Rows</label>
                            <input type="text" value="${formatNumber(settings.database.stats.totalRows || 0)}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Size</label>
                            <input type="text" value="${settings.database.stats.size || 'Unknown'}" readonly>
                        </div>
                    </div>
                `;
            }
        }

        // Load events
        loadEventsList(settings.events || []);
    }

    function setVal(id, value) {
        const el = document.getElementById(id);
        if (el) el.value = value;
    }

    function setupEventListeners() {
        // Tab switching
        document.querySelectorAll('.tab-btn[data-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.settings-panel').forEach(p => p.classList.remove('active'));
                btn.classList.add('active');
                const tabId = `tab-${btn.dataset.tab}`;
                const panel = document.getElementById(tabId);
                if (panel) panel.classList.add('active');
            });
        });

        // Game Balance Form
        const balanceForm = document.getElementById('gameBalanceForm');
        if (balanceForm) {
            balanceForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                await saveGameBalance();
            });
        }

        // Maintenance Toggle
        const maintToggle = document.getElementById('maintenanceToggle');
        if (maintToggle) {
            maintToggle.addEventListener('change', () => {
                updateMaintenanceUI(maintToggle.checked);
            });
        }

        const applyMaintBtn = document.getElementById('applyMaintenanceBtn');
        if (applyMaintBtn) {
            applyMaintBtn.addEventListener('click', applyMaintenance);
        }

        // Broadcast Form
        const broadcastForm = document.getElementById('broadcastForm');
        if (broadcastForm) {
            broadcastForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                await sendBroadcast();
            });
        }

        // Rate Limit Form
        const rateLimitForm = document.getElementById('rateLimitForm');
        if (rateLimitForm) {
            rateLimitForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                await saveRateLimits();
            });
        }

        // Event Form
        const eventForm = document.getElementById('createEventForm');
        if (eventForm) {
            eventForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                await createEvent();
            });
        }

        // Database Backup
        const backupBtn = document.getElementById('dbBackupBtn');
        if (backupBtn) {
            backupBtn.addEventListener('click', triggerBackup);
        }
    }

    function updateMaintenanceUI(enabled) {
        const msgGroup = document.getElementById('maintenanceMessageGroup');
        const statusEl = document.getElementById('maintenanceStatus');
        if (msgGroup) msgGroup.style.display = enabled ? 'block' : 'none';
        if (statusEl) statusEl.textContent = enabled ? 'Enabled' : 'Disabled';
    }

    async function saveGameBalance() {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        try {
            await window.adminApi('/settings/game-balance', {
                method: 'PUT',
                body: JSON.stringify({
                    xpMultiplier: parseFloat(document.getElementById('xpMultiplier').value),
                    dropRateMultiplier: parseFloat(document.getElementById('dropRateMultiplier').value),
                    goldMultiplier: parseFloat(document.getElementById('goldMultiplier').value),
                    hpMultiplier: parseFloat(document.getElementById('hpMultiplier').value),
                    damageMultiplier: parseFloat(document.getElementById('damageMultiplier').value),
                    critMultiplier: parseFloat(document.getElementById('critMultiplier').value)
                })
            });
            showToast('success', 'Balance Updated', 'Game balance multipliers have been saved.');
        } catch (error) {
            showToast('error', 'Save Failed', error.message);
        }
    }

    async function applyMaintenance() {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const enabled = document.getElementById('maintenanceToggle').checked;
        const message = document.getElementById('maintenanceMessage').value;

        const confirmed = await window.confirmAction(
            enabled ?
                `Enable maintenance mode? Players will be kicked and unable to log in.` :
                `Disable maintenance mode? Players will be able to log in again.`
        );
        if (!confirmed) return;

        try {
            await window.adminApi('/settings/maintenance', {
                method: 'PUT',
                body: JSON.stringify({ enabled, message })
            });
            showToast('success', 'Maintenance Updated', `Maintenance mode ${enabled ? 'enabled' : 'disabled'}.`);
        } catch (error) {
            showToast('error', 'Update Failed', error.message);
        }
    }

    async function sendBroadcast() {
        if (!window.checkPermission(1)) {
            showToast('error', 'Access Denied', 'This action requires moderator level 1+.');
            return;
        }

        const message = document.getElementById('broadcastMessage').value.trim();
        if (!message) {
            showToast('error', 'Error', 'Broadcast message cannot be empty.');
            return;
        }

        try {
            await window.adminApi('/settings/broadcast', {
                method: 'POST',
                body: JSON.stringify({
                    message,
                    color: document.getElementById('broadcastColor').value,
                    duration: parseInt(document.getElementById('broadcastDuration').value)
                })
            });
            showToast('success', 'Broadcast Sent', 'Message has been broadcast to all players.');
            document.getElementById('broadcastMessage').value = '';
        } catch (error) {
            showToast('error', 'Broadcast Failed', error.message);
        }
    }

    async function saveRateLimits() {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        try {
            await window.adminApi('/settings/rate-limiting', {
                method: 'PUT',
                body: JSON.stringify({
                    login: parseInt(document.getElementById('rateLogin').value),
                    chat: parseInt(document.getElementById('rateChat').value),
                    trade: parseInt(document.getElementById('rateTrade').value),
                    exchange: parseInt(document.getElementById('rateExchange').value),
                    api: parseInt(document.getElementById('rateApi').value),
                    banDuration: parseInt(document.getElementById('rateBanDuration').value)
                })
            });
            showToast('success', 'Rate Limits Updated', 'Rate limiting configuration has been saved.');
        } catch (error) {
            showToast('error', 'Save Failed', error.message);
        }
    }

    async function loadEventsList(events) {
        const container = document.getElementById('eventsList');
        if (!container) return;

        container.innerHTML = events.length === 0 ?
            '<p class="text-muted">No scheduled events</p>' :
            events.map(event => `
                <div class="event-item">
                    <div class="event-info">
                        <h4>${escapeHtml(event.name)}</h4>
                        <p>${formatDate(event.startDate)} → ${formatDate(event.endDate)}</p>
                    </div>
                    <div class="flex gap-5">
                        ${event.active ?
                            `<button class="btn btn-xs btn-warning" onclick="window.AdminSettings.toggleEvent('${event.id}', false)">Deactivate</button>` :
                            `<button class="btn btn-xs btn-success" onclick="window.AdminSettings.toggleEvent('${event.id}', true)">Activate</button>`
                        }
                        <button class="btn btn-xs btn-danger" onclick="window.AdminSettings.deleteEvent('${event.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `).join('');
    }

    async function createEvent() {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const eventName = document.getElementById('eventName').value;
        const start = document.getElementById('eventStart').value;
        const end = document.getElementById('eventEnd').value;

        if (!start || !end) {
            showToast('error', 'Error', 'Both start and end dates are required.');
            return;
        }

        try {
            await window.adminApi('/settings/events', {
                method: 'POST',
                body: JSON.stringify({
                    name: eventName,
                    startDate: start,
                    endDate: end
                })
            });
            showToast('success', 'Event Scheduled', `${eventName} has been scheduled.`);
            document.getElementById('eventStart').value = '';
            document.getElementById('eventEnd').value = '';
            await loadSettings();
        } catch (error) {
            showToast('error', 'Schedule Failed', error.message);
        }
    }

    async function toggleEvent(eventId, active) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        try {
            await window.adminApi(`/settings/events/${eventId}`, {
                method: 'PUT',
                body: JSON.stringify({ active })
            });
            showToast('success', 'Event Updated', `Event has been ${active ? 'activated' : 'deactivated'}.`);
            await loadSettings();
        } catch (error) {
            showToast('error', 'Update Failed', error.message);
        }
    }

    async function deleteEvent(eventId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const confirmed = await window.confirmAction('Delete this scheduled event?');
        if (!confirmed) return;

        try {
            await window.adminApi(`/settings/events/${eventId}`, { method: 'DELETE' });
            showToast('success', 'Event Deleted', 'Scheduled event has been removed.');
            await loadSettings();
        } catch (error) {
            showToast('error', 'Delete Failed', error.message);
        }
    }

    async function triggerBackup() {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const confirmed = await window.confirmAction('Trigger a full database backup? This may take a moment.');
        if (!confirmed) return;

        const btn = document.getElementById('dbBackupBtn');
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Backing up...';
        }

        try {
            const data = await window.adminApi('/settings/database/backup', { method: 'POST' });
            showToast('success', 'Backup Complete', `Backup created: ${data.filename || 'backup.sql'}`);
            document.getElementById('lastBackupTime').textContent = formatDate(new Date().toISOString());
        } catch (error) {
            showToast('error', 'Backup Failed', error.message);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-database"></i> Trigger Backup';
            }
        }
    }

    function formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        return new Date(dateStr).toLocaleString();
    }

    function formatNumber(num) {
        return Number(num).toLocaleString();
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

    window.AdminSettings = {
        load, loadSettings, toggleEvent, deleteEvent, triggerBackup
    };
})();
