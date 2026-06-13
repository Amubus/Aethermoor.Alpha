/**
 * Aethermoor Admin Panel - Dashboard Module
 * Stats cards, charts, and real-time overview
 */

(function() {
    'use strict';

    const API_BASE = window.location.origin;
    let charts = {};

    /**
     * Load all dashboard data
     */
    async function load() {
        await loadStats();
        await loadCharts();
        await loadRecentActions();
    }

    /**
     * Load statistics cards
     */
    async function loadStats() {
        try {
            const data = await window.adminApi('/dashboard/stats');

            document.getElementById('statTotalUsers').textContent = formatNumber(data.totalUsers || 0);
            document.getElementById('statUsersChange').textContent = `+${data.newUsersToday || 0} today`;
            document.getElementById('statUsersChange').className = `stat-change ${(data.newUsersToday || 0) >= 0 ? 'positive' : 'negative'}`;

            document.getElementById('statActiveToday').textContent = formatNumber(data.activeToday || 0);
            const activePct = data.totalUsers ? ((data.activeToday / data.totalUsers) * 100).toFixed(1) : 0;
            document.getElementById('statActivePct').textContent = `${activePct}% of total`;

            document.getElementById('statBanned').textContent = formatNumber(data.bannedUsers || 0);
            document.getElementById('statBannedChange').textContent = `+${data.newBansWeek || 0} this week`;

            document.getElementById('statTotalChars').textContent = formatNumber(data.totalCharacters || 0);
            if (data.charactersByClass) {
                const topClasses = Object.entries(data.charactersByClass)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 3)
                    .map(([cls, count]) => `${cls}: ${count}`)
                    .join(', ');
                document.getElementById('statCharsByClass').textContent = topClasses || 'No data';
            }

            document.getElementById('statItemsInCirc').textContent = formatNumber(data.itemsInCirculation || 0);
            document.getElementById('statItemsChange').textContent = `+${data.newItemsToday || 0} today`;

            document.getElementById('statExchanges').textContent = formatNumber(data.totalExchanges || 0);
            document.getElementById('statExchangesToday').textContent = `${data.exchangesToday || 0} today`;

            document.getElementById('statOpenBugs').textContent = formatNumber(data.openBugReports || 0);
            if (data.bugsBySeverity) {
                const sevText = Object.entries(data.bugsBySeverity)
                    .filter(([, count]) => count > 0)
                    .map(([sev, count]) => `${sev}: ${count}`)
                    .join(', ');
                document.getElementById('statBugSeverity').textContent = sevText || 'None';
            }

            document.getElementById('statServerPerf').textContent = `${data.avgResponseTime || 0}ms`;
            document.getElementById('statServerUptime').textContent = `Uptime: ${formatUptime(data.uptimeSeconds || 0)}`;

            const statusEl = document.getElementById('serverStatus');
            if (statusEl) {
                const dot = statusEl.querySelector('.status-dot');
                const text = statusEl.querySelector('.status-text');
                if (dot && text) {
                    if (data.serverOnline) {
                        dot.className = 'status-dot online';
                        text.textContent = 'Online';
                    } else {
                        dot.className = 'status-dot offline';
                        text.textContent = 'Offline';
                    }
                }
            }
        } catch (error) {
            console.error('Failed to load dashboard stats:', error);
            showToast('error', 'Dashboard Error', 'Failed to load statistics.');
        }
    }

    /**
     * Load and render all charts
     */
    async function loadCharts() {
        try {
            const data = await window.adminApi('/dashboard/charts');

            if (data.userActivity) {
                renderUserActivityChart(data.userActivity);
            }
            if (data.itemCirculation) {
                renderItemPieChart(data.itemCirculation);
            }
            if (data.bugSeverity) {
                renderBugSeverityChart(data.bugSeverity);
            }
            if (data.serverMetrics) {
                renderServerMetricsChart(data.serverMetrics);
            }
        } catch (error) {
            console.error('Failed to load chart data:', error);
        }
    }

    /**
     * Render user activity line chart
     */
    function renderUserActivityChart(activityData) {
        const canvas = document.getElementById('userActivityChart');
        if (!canvas) return;

        const labels = activityData.labels || [];
        const logins = activityData.logins || [];
        const playtime = activityData.playtime || [];

        charts.userActivity = new AdminChart(canvas, {
            type: 'line',
            labels,
            datasets: [
                {
                    label: 'Logins',
                    data: logins,
                    borderColor: '#ffd700',
                    backgroundColor: 'rgba(255, 215, 0, 0.1)',
                    fill: true,
                    tension: 0.4
                },
                {
                    label: 'Playtime (hrs)',
                    data: playtime,
                    borderColor: '#4a0e4e',
                    backgroundColor: 'rgba(74, 14, 78, 0.1)',
                    fill: true,
                    tension: 0.4
                }
            ],
            options: {
                showGrid: true,
                gridColor: 'rgba(255, 255, 255, 0.05)',
                textColor: '#a0a0b0',
                legendPosition: 'top'
            }
        });
    }

    /**
     * Render item circulation pie chart
     */
    function renderItemPieChart(circData) {
        const canvas = document.getElementById('itemPieChart');
        if (!canvas) return;

        const rarityColors = {
            common: '#9d9d9d',
            uncommon: '#1eff00',
            rare: '#0070ff',
            epic: '#a335ee',
            legendary: '#ff8000',
            mythic: '#e6cc80'
        };

        const labels = Object.keys(circData);
        const data = Object.values(circData);
        const colors = labels.map(l => rarityColors[l] || '#888');

        charts.itemPie = new AdminChart(canvas, {
            type: 'pie',
            labels,
            datasets: [{ data, backgroundColor: colors }],
            options: {
                showLegend: true,
                legendPosition: 'right',
                textColor: '#a0a0b0'
            }
        });
    }

    /**
     * Render bug severity bar chart
     */
    function renderBugSeverityChart(sevData) {
        const canvas = document.getElementById('bugSeverityChart');
        if (!canvas) return;

        const severityColors = {
            critical: '#ff4757',
            high: '#ff6b6b',
            medium: '#ffc107',
            low: '#28a745'
        };

        const labels = Object.keys(sevData);
        const data = Object.values(sevData);
        const colors = labels.map(l => severityColors[l] || '#888');

        charts.bugSeverity = new AdminChart(canvas, {
            type: 'bar',
            labels,
            datasets: [{ data, backgroundColor: colors, label: 'Reports' }],
            options: {
                showGrid: true,
                gridColor: 'rgba(255, 255, 255, 0.05)',
                textColor: '#a0a0b0'
            }
        });
    }

    /**
     * Render server metrics line chart
     */
    function renderServerMetricsChart(metricsData) {
        const canvas = document.getElementById('serverMetricsChart');
        if (!canvas) return;

        charts.serverMetrics = new AdminChart(canvas, {
            type: 'line',
            labels: metricsData.labels || [],
            datasets: [
                {
                    label: 'CPU %',
                    data: metricsData.cpu || [],
                    borderColor: '#ff6b6b',
                    backgroundColor: 'rgba(255, 107, 107, 0.1)',
                    fill: false,
                    tension: 0.3
                },
                {
                    label: 'Memory %',
                    data: metricsData.memory || [],
                    borderColor: '#4a0e4e',
                    backgroundColor: 'rgba(74, 14, 78, 0.1)',
                    fill: false,
                    tension: 0.3
                },
                {
                    label: 'Connections',
                    data: metricsData.connections || [],
                    borderColor: '#ffd700',
                    backgroundColor: 'rgba(255, 215, 0, 0.1)',
                    fill: false,
                    tension: 0.3
                }
            ],
            options: {
                showGrid: true,
                gridColor: 'rgba(255, 255, 255, 0.05)',
                textColor: '#a0a0b0',
                legendPosition: 'top'
            }
        });
    }

    /**
     * Load recent admin actions
     */
    async function loadRecentActions() {
        try {
            const data = await window.adminApi('/dashboard/recent-actions?limit=10');
            const tbody = document.getElementById('recentActionsBody');

            if (!data.actions || data.actions.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No recent actions</td></tr>';
                return;
            }

            tbody.innerHTML = data.actions.map(action => `
                <tr>
                    <td>${formatDate(action.timestamp)}</td>
                    <td>${escapeHtml(action.admin)}</td>
                    <td><span class="badge badge-primary">${escapeHtml(action.action)}</span></td>
                    <td>${escapeHtml(action.target || 'N/A')}</td>
                    <td class="truncate" title="${escapeHtml(action.details || '')}">${escapeHtml(action.details || 'N/A')}</td>
                </tr>
            `).join('');
        } catch (error) {
            console.error('Failed to load recent actions:', error);
            document.getElementById('recentActionsBody').innerHTML =
                '<tr><td colspan="5" class="text-center text-muted">Failed to load actions</td></tr>';
        }
    }

    /**
     * Format number with commas
     */
    function formatNumber(num) {
        return Number(num).toLocaleString();
    }

    /**
     * Format uptime seconds to readable string
     */
    function formatUptime(seconds) {
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        if (days > 0) return `${days}d ${hours}h`;
        if (hours > 0) return `${hours}h ${mins}m`;
        return `${mins}m`;
    }

    /**
     * Format date string
     */
    function formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        const date = new Date(dateStr);
        return date.toLocaleString();
    }

    /**
     * Escape HTML to prevent XSS
     */
    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    /**
     * Show toast notification
     */
    function showToast(type, title, message) {
        if (window.showToast) {
            window.showToast(type, title, message);
        }
    }

    window.AdminDashboard = { load, loadStats, loadCharts };
})();
