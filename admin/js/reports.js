/**
 * Aethermoor Admin Panel - Bug Report Management Module
 * Report queue, filtering, assignment, status changes, internal notes, linking, export
 */

(function() {
    'use strict';

    let allReports = [];
    let currentPage = 1;
    const pageSize = 25;

    async function load() {
        await loadReports();
        setupEventListeners();
    }

    async function loadReports() {
        try {
            const data = await window.adminApi('/reports');
            allReports = data.reports || [];
            renderTable(allReports);
        } catch (error) {
            console.error('Failed to load reports:', error);
            showToast('error', 'Error', 'Failed to load bug reports.');
        }
    }

    function renderTable(reports) {
        const container = document.getElementById('reportsTableContainer');
        if (!container) return;

        const totalPages = Math.ceil(reports.length / pageSize);
        const start = (currentPage - 1) * pageSize;
        const pageReports = reports.slice(start, start + pageSize);

        container.innerHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Title</th>
                        <th>Category</th>
                        <th>Severity</th>
                        <th>Status</th>
                        <th>Reporter</th>
                        <th>Assigned To</th>
                        <th>Created</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${pageReports.length === 0 ? '<tr><td colspan="9" class="text-center text-muted">No reports found</td></tr>' :
                        pageReports.map(r => `
                        <tr>
                            <td>#${r.id}</td>
                            <td class="truncate" title="${escapeHtml(r.title)}" style="max-width:200px;">${escapeHtml(r.title)}</td>
                            <td><span class="badge badge-info">${escapeHtml(r.category)}</span></td>
                            <td><span class="badge badge-${r.severity}">${escapeHtml(r.severity)}</span></td>
                            <td>${getStatusBadge(r.status)}</td>
                            <td>${escapeHtml(r.reporter)}</td>
                            <td>${r.assignedTo ? escapeHtml(r.assignedTo) : '<span class="text-muted">Unassigned</span>'}</td>
                            <td>${formatDate(r.createdAt)}</td>
                            <td class="actions-cell">
                                <button class="btn btn-sm btn-secondary" onclick="window.AdminReports.viewReport('${r.id}')" title="View">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-sm btn-primary" onclick="window.AdminReports.assignReport('${r.id}')" title="Assign" ${!window.checkPermission(1) ? 'disabled' : ''}>
                                    <i class="fas fa-user-plus"></i>
                                </button>
                                <button class="btn btn-sm btn-warning" onclick="window.AdminReports.changeStatus('${r.id}')" title="Change Status">
                                    <i class="fas fa-exchange-alt"></i>
                                </button>
                                <button class="btn btn-sm btn-secondary" onclick="window.AdminReports.linkReports('${r.id}')" title="Link Reports">
                                    <i class="fas fa-link"></i>
                                </button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <div class="pagination">
                <div class="pagination-info">Showing ${start + 1}-${Math.min(start + pageSize, reports.length)} of ${reports.length}</div>
                <div class="pagination-controls">
                    <button class="page-btn" onclick="window.AdminReports.goToPage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>
                        <i class="fas fa-chevron-left"></i>
                    </button>
                    ${generatePageButtons(totalPages)}
                    <button class="page-btn" onclick="window.AdminReports.goToPage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>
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
            buttons += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="window.AdminReports.goToPage(${i})">${i}</button>`;
        }
        return buttons;
    }

    function getStatusBadge(status) {
        const badges = {
            open: '<span class="badge badge-danger">Open</span>',
            investigating: '<span class="badge badge-warning">Investigating</span>',
            fixed: '<span class="badge badge-success">Fixed</span>',
            wontfix: '<span class="badge badge-info">Won\'t Fix</span>',
            duplicate: '<span class="badge badge-info">Duplicate</span>',
            closed: '<span class="badge badge-primary">Closed</span>'
        };
        return badges[status] || `<span class="badge badge-info">${escapeHtml(status)}</span>`;
    }

    function setupEventListeners() {
        const searchInput = document.getElementById('reportSearch');
        if (searchInput) {
            let debounceTimer;
            searchInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => filterReports(), 300);
            });
        }

        ['reportStatusFilter', 'reportSeverityFilter', 'reportCategoryFilter'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => filterReports());
        });

        const exportBtn = document.getElementById('exportReportsBtn');
        if (exportBtn) exportBtn.addEventListener('click', exportReports);
    }

    function filterReports() {
        const search = (document.getElementById('reportSearch')?.value || '').toLowerCase();
        const status = document.getElementById('reportStatusFilter')?.value || 'all';
        const severity = document.getElementById('reportSeverityFilter')?.value || 'all';
        const category = document.getElementById('reportCategoryFilter')?.value || 'all';

        let filtered = allReports.filter(r => {
            if (search && !r.title.toLowerCase().includes(search) && !(r.description || '').toLowerCase().includes(search)) return false;
            if (status !== 'all' && r.status !== status) return false;
            if (severity !== 'all' && r.severity !== severity) return false;
            if (category !== 'all' && r.category !== category) return false;
            return true;
        });

        currentPage = 1;
        renderTable(filtered);
    }

    function goToPage(page) {
        const totalPages = Math.ceil(allReports.length / pageSize);
        if (page < 1 || page > totalPages) return;
        currentPage = page;
        filterReports();
    }

    async function viewReport(reportId) {
        try {
            const data = await window.adminApi(`/reports/${reportId}`);
            const report = data.report;

            const content = `
                <div class="report-detail">
                    <div class="flex gap-10 mb-20" style="align-items: center;">
                        <h4 style="color: var(--gold-primary); margin: 0;">${escapeHtml(report.title)}</h4>
                        ${getStatusBadge(report.status)}
                        <span class="badge badge-${report.severity}">${escapeHtml(report.severity)}</span>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label>Reporter</label>
                            <input type="text" value="${escapeHtml(report.reporter)}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Category</label>
                            <input type="text" value="${escapeHtml(report.category)}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Assigned To</label>
                            <input type="text" value="${report.assignedTo ? escapeHtml(report.assignedTo) : 'Unassigned'}" readonly>
                        </div>
                    </div>

                    <div class="form-group">
                        <label>Description</label>
                        <textarea readonly rows="4">${escapeHtml(report.description)}</textarea>
                    </div>

                    ${report.steps ? `
                        <div class="form-group">
                            <label>Steps to Reproduce</label>
                            <textarea readonly rows="3">${escapeHtml(report.steps)}</textarea>
                        </div>
                    ` : ''}

                    ${report.screenshots && report.screenshots.length > 0 ? `
                        <div class="form-group">
                            <label>Screenshots</label>
                            <div class="flex gap-10">
                                ${report.screenshots.map(s => `<a href="${escapeHtml(s)}" target="_blank" class="btn btn-sm btn-secondary"><i class="fas fa-image"></i> View</a>`).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <h5 style="color: var(--text-primary); margin: 20px 0 10px;">Internal Notes</h5>
                    <div id="reportNotes">
                        ${(report.notes || []).map(n => `
                            <div class="note-item" style="padding: 10px; background: var(--bg-tertiary); border-radius: 4px; margin-bottom: 8px;">
                                <div class="flex gap-10" style="align-items: center; margin-bottom: 5px;">
                                    <span class="badge badge-primary">${escapeHtml(n.admin)}</span>
                                    <span class="text-muted" style="font-size: 12px;">${formatDate(n.timestamp)}</span>
                                </div>
                                <p style="font-size: 14px;">${escapeHtml(n.text)}</p>
                            </div>
                        `).join('') || '<p class="text-muted">No internal notes</p>'}
                    </div>
                    <div class="form-group mt-10">
                        <textarea id="newNoteText" rows="2" placeholder="Add internal note..."></textarea>
                        <button class="btn btn-sm btn-primary mt-10" onclick="window.AdminReports.addNote('${reportId}')">
                            <i class="fas fa-plus"></i> Add Note
                        </button>
                    </div>

                    ${report.linkedReports && report.linkedReports.length > 0 ? `
                        <h5 style="color: var(--text-primary); margin: 20px 0 10px;">Linked Reports</h5>
                        <div>
                            ${report.linkedReports.map(lr => `
                                <span class="badge badge-info" style="cursor:pointer;" onclick="window.AdminReports.viewReport('${lr.id}')">
                                    #${lr.id}: ${escapeHtml(lr.title)}
                                </span>
                            `).join(' ')}
                        </div>
                    ` : ''}
                </div>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: `Report #${reportId}`,
                    content,
                    footer: '<button class="btn btn-secondary" onclick="window.AdminModal.close()">Close</button>'
                });
            }
        } catch (error) {
            showToast('error', 'Error', 'Failed to load report details.');
        }
    }

    async function assignReport(reportId) {
        if (!window.checkPermission(1)) {
            showToast('error', 'Access Denied', 'This action requires moderator level 1+.');
            return;
        }

        try {
            const data = await window.adminApi('/admin/users?admin_level=2');
            const admins = data.users || [];

            const content = `
                <form id="assignReportForm">
                    <div class="form-group">
                        <label>Assign to Admin</label>
                        <select id="assignAdminSelect" required>
                            <option value="">Select admin...</option>
                            ${admins.map(a => `<option value="${a.id}">${escapeHtml(a.username)} (admin)</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary"><i class="fas fa-user-plus"></i> Assign</button>
                        <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                    </div>
                </form>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: 'Assign Report',
                    content,
                    footer: null
                });
            }

            document.getElementById('assignReportForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const adminId = document.getElementById('assignAdminSelect').value;
                if (!adminId) return;

                try {
                    await window.adminApi(`/reports/${reportId}/assign`, {
                        method: 'PUT',
                        body: JSON.stringify({ adminId })
                    });
                    showToast('success', 'Assigned', 'Report has been assigned.');
                    window.AdminModal.close();
                    await loadReports();
                } catch (error) {
                    showToast('error', 'Assign Failed', error.message);
                }
            });
        } catch (error) {
            showToast('error', 'Error', 'Failed to load admin list.');
        }
    }

    async function changeStatus(reportId) {
        const statuses = ['open', 'investigating', 'fixed', 'wontfix', 'duplicate', 'closed'];
        const currentReport = allReports.find(r => r.id == reportId);

        const content = `
            <form id="changeStatusForm">
                <div class="form-group">
                    <label>New Status</label>
                    <select id="newStatusSelect" required>
                        ${statuses.map(s => `<option value="${s}" ${currentReport?.status === s ? 'selected' : ''}>${s.charAt(0).toUpperCase() + s.slice(1)}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Resolution Note</label>
                    <textarea id="statusNote" rows="3" placeholder="Explain the status change..."></textarea>
                </div>
                <div class="form-group">
                    <label class="checkbox-label">
                        <input type="checkbox" id="notifyUser" checked>
                        Notify reporter of status change
                    </label>
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Update Status</button>
                    <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                </div>
            </form>
        `;

        if (window.AdminModal) {
            window.AdminModal.open({
                title: `Change Status: Report #${reportId}`,
                content,
                footer: null
            });
        }

        document.getElementById('changeStatusForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await window.adminApi(`/reports/${reportId}/status`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        status: document.getElementById('newStatusSelect').value,
                        note: document.getElementById('statusNote').value,
                        notifyUser: document.getElementById('notifyUser').checked
                    })
                });
                showToast('success', 'Status Updated', 'Report status has been changed.');
                window.AdminModal.close();
                await loadReports();
            } catch (error) {
                showToast('error', 'Update Failed', error.message);
            }
        });
    }

    async function addNote(reportId) {
        const text = document.getElementById('newNoteText')?.value?.trim();
        if (!text) {
            showToast('error', 'Error', 'Note text cannot be empty.');
            return;
        }

        try {
            await window.adminApi(`/reports/${reportId}/notes`, {
                method: 'POST',
                body: JSON.stringify({ text })
            });
            showToast('success', 'Note Added', 'Internal note has been added.');
            viewReport(reportId);
        } catch (error) {
            showToast('error', 'Add Failed', error.message);
        }
    }

    async function linkReports(reportId) {
        try {
            const searchQuery = prompt('Enter report ID or title to search for linking:');
            if (!searchQuery) return;

            const data = await window.adminApi(`/reports/search?q=${encodeURIComponent(searchQuery)}`);
            const results = data.reports || [];

            if (results.length === 0) {
                showToast('info', 'No Results', 'No matching reports found.');
                return;
            }

            const content = `
                <p style="margin-bottom: 15px; color: var(--text-secondary);">Select reports to link:</p>
                <div style="max-height: 300px; overflow-y: auto;">
                    ${results.filter(r => r.id != reportId).map(r => `
                        <label class="checkbox-label" style="padding: 8px; display: block;">
                            <input type="checkbox" value="${r.id}" class="link-report-cb">
                            #${r.id}: ${escapeHtml(r.title)} <span class="badge badge-${r.severity}">${r.severity}</span>
                        </label>
                    `).join('')}
                </div>
                <div class="form-actions">
                    <button class="btn btn-primary" onclick="window.AdminReports.submitLinks('${reportId}')">
                        <i class="fas fa-link"></i> Link Selected
                    </button>
                    <button class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                </div>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: 'Link Related Reports',
                    content,
                    footer: null
                });
            }
        } catch (error) {
            showToast('error', 'Search Failed', error.message);
        }
    }

    async function submitLinks(reportId) {
        const selected = [];
        document.querySelectorAll('.link-report-cb:checked').forEach(cb => {
            selected.push(parseInt(cb.value));
        });

        if (selected.length === 0) {
            showToast('info', 'No Selection', 'No reports selected for linking.');
            return;
        }

        try {
            await window.adminApi(`/reports/${reportId}/links`, {
                method: 'PUT',
                body: JSON.stringify({ linkedIds: selected })
            });
            showToast('success', 'Reports Linked', `${selected.length} report(s) linked.`);
            window.AdminModal.close();
        } catch (error) {
            showToast('error', 'Link Failed', error.message);
        }
    }

    function exportReports() {
        const headers = ['ID', 'Title', 'Category', 'Severity', 'Status', 'Reporter', 'Assigned To', 'Created', 'Description'];
        const rows = allReports.map(r => [
            r.id, r.title, r.category, r.severity, r.status,
            r.reporter, r.assignedTo || 'Unassigned', r.createdAt,
            (r.description || '').replace(/"/g, '""')
        ]);

        let csv = headers.join(',') + '\n';
        rows.forEach(row => {
            csv += row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(',') + '\n';
        });

        downloadFile(csv, 'bug_reports_export.csv', 'text/csv');
        showToast('success', 'Export Complete', `${allReports.length} reports exported.`);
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

    window.AdminReports = {
        load, loadReports, viewReport, assignReport, changeStatus,
        addNote, linkReports, submitLinks, exportReports, goToPage, filterReports
    };
})();
