/**
 * Aethermoor Admin Panel - Audit Log Viewer Module
 * Filter by admin, action type, date range. Search, export, real-time streaming
 */

(function() {
    'use strict';

    let allLogs = [];
    let currentPage = 1;
    const pageSize = 50;
    let streamInterval = null;
    let isStreaming = false;

    async function load() {
        await loadLogs();
        loadAdminFilter();
        setupEventListeners();
    }

    async function loadLogs() {
        try {
            const params = new URLSearchParams();
            const adminFilter = document.getElementById('logAdminFilter')?.value;
            const actionFilter = document.getElementById('logActionFilter')?.value;
            const dateFrom = document.getElementById('logDateFrom')?.value;
            const dateTo = document.getElementById('logDateTo')?.value;
            const search = document.getElementById('logSearch')?.value;

            if (adminFilter && adminFilter !== 'all') params.set('adminId', adminFilter);
            if (actionFilter && actionFilter !== 'all') params.set('action', actionFilter);
            if (dateFrom) params.set('from', dateFrom);
            if (dateTo) params.set('to', dateTo);
            if (search) params.set('search', search);
            params.set('limit', pageSize);
            params.set('offset', (currentPage - 1) * pageSize);

            const data = await window.adminApi(`/logs?${params.toString()}`);
            allLogs = data.logs || [];
            renderTable(allLogs, data.total || allLogs.length);
        } catch (error) {
            console.error('Failed to load logs:', error);
            showToast('error', 'Error', 'Failed to load audit logs.');
        }
    }

    async function loadAdminFilter() {
        try {
            const data = await window.adminApi('/users');
            const select = document.getElementById('logAdminFilter');
            if (!select) return;

            const admins = data.users || [];
            select.innerHTML = '<option value="all">All Admins</option>' +
                admins.map(a => `<option value="${a.id}">${escapeHtml(a.username)}</option>`).join('');
        } catch (e) {
            console.warn('Failed to load admin filter:', e);
        }
    }

    function renderTable(logs, total) {
        const container = document.getElementById('logsTableContainer');
        if (!container) return;

        const totalPages = Math.ceil((total || logs.length) / pageSize);
        const start = (currentPage - 1) * pageSize;

        container.innerHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Timestamp</th>
                        <th>Admin</th>
                        <th>Action</th>
                        <th>Target</th>
                        <th>Request ID</th>
                        <th>Details</th>
                        <th>IP Address</th>
                    </tr>
                </thead>
                <tbody>
                    ${logs.length === 0 ? '<tr><td colspan="7" class="text-center text-muted">No logs found</td></tr>' :
                        logs.map(log => `
                        <tr>
                            <td style="white-space: nowrap;">${formatDate(log.timestamp)}</td>
                            <td>${escapeHtml(log.admin)}</td>
                            <td><span class="badge badge-${getActionBadgeColor(log.action)}">${escapeHtml(log.action)}</span></td>
                            <td>${escapeHtml(log.target || 'N/A')}</td>
                            <td style="font-family: monospace; font-size: 12px;">${escapeHtml(log.requestId || 'N/A')}</td>
                            <td class="truncate" title="${escapeHtml(log.details || '')}" style="max-width: 250px;">${escapeHtml(log.details || 'N/A')}</td>
                            <td style="font-family: monospace; font-size: 12px;">${escapeHtml(log.ipAddress || 'N/A')}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <div class="pagination">
                <div class="pagination-info">Showing ${start + 1}-${Math.min(start + pageSize, total || logs.length)} of ${total || logs.length}</div>
                <div class="pagination-controls">
                    <button class="page-btn" onclick="window.AdminLogs.goToPage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>
                        <i class="fas fa-chevron-left"></i>
                    </button>
                    ${generatePageButtons(totalPages)}
                    <button class="page-btn" onclick="window.AdminLogs.goToPage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
            </div>
        `;
    }

    function generatePageButtons(totalPages) {
        let buttons = '';
        const maxVisible = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
        let endPage = Math.min(totalPages, startPage + maxVisible - 1);
        if (endPage - startPage < maxVisible - 1) startPage = Math.max(1, endPage - maxVisible + 1);
        for (let i = startPage; i <= endPage; i++) {
            buttons += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="window.AdminLogs.goToPage(${i})">${i}</button>`;
        }
        return buttons;
    }

    function getActionBadgeColor(action) {
        const colors = {
            ban: 'danger',
            unban: 'success',
            mute: 'warning',
            edit_character: 'info',
            edit_item: 'info',
            teleport: 'primary',
            reset_skills: 'warning',
            grant_premium: 'primary',
            settings_change: 'warning',
            login: 'info',
            delete: 'danger',
            create: 'success'
        };
        return colors[action] || 'info';
    }

    function setupEventListeners() {
        const searchInput = document.getElementById('logSearch');
        if (searchInput) {
            let debounceTimer;
            searchInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    currentPage = 1;
                    loadLogs();
                }, 500);
            });
        }

        ['logAdminFilter', 'logActionFilter', 'logDateFrom', 'logDateTo'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => {
                currentPage = 1;
                loadLogs();
            });
        });

        const exportBtn = document.getElementById('exportLogsBtn');
        if (exportBtn) exportBtn.addEventListener('click', exportLogs);

        const streamBtn = document.getElementById('streamLogsBtn');
        if (streamBtn) streamBtn.addEventListener('click', toggleStream);
    }

    function goToPage(page) {
        const totalPages = Math.ceil(allLogs.length / pageSize);
        if (page < 1 || page > totalPages) return;
        currentPage = page;
        loadLogs();
    }

    function toggleStream() {
        const btn = document.getElementById('streamLogsBtn');
        if (!btn) return;

        if (isStreaming) {
            stopStream();
            btn.innerHTML = '<i class="fas fa-broadcast-tower"></i> Stream';
            btn.classList.remove('btn-danger');
            btn.classList.add('btn-warning');
        } else {
            startStream();
            btn.innerHTML = '<i class="fas fa-stop"></i> Stop Stream';
            btn.classList.remove('btn-warning');
            btn.classList.add('btn-danger');
        }
    }

    function startStream() {
        isStreaming = true;
        streamInterval = setInterval(async () => {
            try {
                const data = await window.adminApi('/logs/stream?limit=10');
                if (data.logs && data.logs.length > 0) {
                    // Prepend new logs
                    allLogs = [...data.logs, ...allLogs].slice(0, 500);
                    renderTable(allLogs.slice(0, pageSize), allLogs.length);
                }
            } catch (e) {
                console.error('Stream error:', e);
            }
        }, 3000);
    }

    function stopStream() {
        isStreaming = false;
        if (streamInterval) {
            clearInterval(streamInterval);
            streamInterval = null;
        }
    }

    function exportLogs() {
        const format = prompt('Export format? (json/csv)', 'csv');
        if (!format) return;

        if (format.toLowerCase() === 'json') {
            const json = JSON.stringify(allLogs, null, 2);
            downloadFile(json, 'audit_logs.json', 'application/json');
        } else {
            const headers = ['Timestamp', 'Admin', 'Action', 'Target', 'Request ID', 'Details', 'IP Address'];
            const rows = allLogs.map(log => [
                log.timestamp, log.admin, log.action,
                log.target || '', log.requestId || '',
                log.details || '', log.ipAddress || ''
            ]);

            let csv = headers.join(',') + '\n';
            rows.forEach(row => {
                csv += row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(',') + '\n';
            });
            downloadFile(csv, 'audit_logs.csv', 'text/csv');
        }

        showToast('success', 'Export Complete', `${allLogs.length} log entries exported as ${format.toUpperCase()}.`);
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

    function formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        return new Date(dateStr).toLocaleString();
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

    window.AdminLogs = {
        load, loadLogs, goToPage, toggleStream, startStream, stopStream, exportLogs
    };
})();
