/**
 * Aethermoor Admin Panel - User Management Module
 * User list, ban/unban, mute, premium, linked accounts, export
 */

(function() {
    'use strict';

    let usersTable = null;
    let allUsers = [];
    let currentPage = 1;
    let pageSize = 25;

    function getRoleName(adminLevel) {
        const levels = { 0: 'player', 1: 'mod', 2: 'admin', 3: 'superadmin' };
        return levels[adminLevel] || 'player';
    }

    async function load() {
        await loadUsers();
        setupEventListeners();
    }

    async function loadUsers() {
        try {
            const data = await window.adminApi('/users');
            allUsers = data.users || [];
            renderTable(allUsers);
        } catch (error) {
            console.error('Failed to load users:', error);
            showToast('error', 'Error', 'Failed to load user list.');
        }
    }

    function renderTable(users) {
        const container = document.getElementById('usersTableContainer');
        if (!container) return;

        const totalPages = Math.ceil(users.length / pageSize);
        const start = (currentPage - 1) * pageSize;
        const pageUsers = users.slice(start, start + pageSize);

        let html = `
            <table class="data-table" id="usersDataTable">
                <thead>
                    <tr>
                        <th data-sort="id">ID <i class="fas fa-sort sort-icon"></i></th>
                        <th data-sort="username">Username <i class="fas fa-sort sort-icon"></i></th>
                        <th data-sort="email">Email <i class="fas fa-sort sort-icon"></i></th>
                        <th data-sort="status">Status <i class="fas fa-sort sort-icon"></i></th>
                        <th data-sort="role">Role <i class="fas fa-sort sort-icon"></i></th>
                        <th data-sort="characters">Characters <i class="fas fa-sort sort-icon"></i></th>
                        <th data-sort="lastLogin">Last Login <i class="fas fa-sort sort-icon"></i></th>
                        <th data-sort="createdAt">Created <i class="fas fa-sort sort-icon"></i></th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${pageUsers.length === 0 ? '<tr><td colspan="9" class="text-center text-muted">No users found</td></tr>' :
                        pageUsers.map(user => `
                        <tr>
                            <td>${user.id}</td>
                            <td>${escapeHtml(user.username)}</td>
                            <td class="truncate" title="${escapeHtml(user.email)}">${escapeHtml(user.email)}</td>
                            <td>${getStatusBadge(user.status)}</td>
                            <td><span class="badge badge-info">${escapeHtml(getRoleName(user.admin_level))}</span></td>
                            <td>${user.characterCount || 0}</td>
                            <td>${formatDate(user.lastLogin)}</td>
                            <td>${formatDate(user.createdAt)}</td>
                            <td class="actions-cell">
                                <button class="btn btn-sm btn-secondary" onclick="window.AdminUsers.inspectUser('${user.id}')" title="Inspect">
                                    <i class="fas fa-eye"></i>
                                </button>
                                ${user.status === 'banned' ?
                                    `<button class="btn btn-sm btn-success" onclick="window.AdminUsers.unbanUser('${user.id}')" title="Unban">
                                        <i class="fas fa-unlock"></i>
                                    </button>` :
                                    `<button class="btn btn-sm btn-danger" onclick="window.AdminUsers.banUser('${user.id}')" title="Ban">
                                        <i class="fas fa-ban"></i>
                                    </button>`
                                }
                                ${user.status !== 'muted' ?
                                    `<button class="btn btn-sm btn-warning" onclick="window.AdminUsers.muteUser('${user.id}')" title="Mute">
                                        <i class="fas fa-volume-mute"></i>
                                    </button>` :
                                    `<button class="btn btn-sm btn-secondary" onclick="window.AdminUsers.unmuteUser('${user.id}')" title="Unmute">
                                        <i class="fas fa-volume-up"></i>
                                    </button>`
                                }
                                <button class="btn btn-sm btn-primary" onclick="window.AdminUsers.grantPremium('${user.id}')" title="Grant Premium" ${!window.checkPermission(2) ? 'disabled' : ''}>
                                    <i class="fas fa-crown"></i>
                                </button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <div class="pagination">
                <div class="pagination-info">Showing ${start + 1}-${Math.min(start + pageSize, users.length)} of ${users.length} users</div>
                <div class="pagination-controls">
                    <button class="page-btn" onclick="window.AdminUsers.goToPage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>
                        <i class="fas fa-chevron-left"></i>
                    </button>
                    ${generatePageButtons(totalPages)}
                    <button class="page-btn" onclick="window.AdminUsers.goToPage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
            </div>
        `;

        container.innerHTML = html;

        // Setup column sorting
        container.querySelectorAll('th[data-sort]').forEach(th => {
            th.addEventListener('click', () => {
                const sortField = th.dataset.sort;
                sortUsers(sortField);
            });
        });
    }

    function generatePageButtons(totalPages) {
        let buttons = '';
        const maxVisible = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
        let endPage = Math.min(totalPages, startPage + maxVisible - 1);
        if (endPage - startPage < maxVisible - 1) {
            startPage = Math.max(1, endPage - maxVisible + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            buttons += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="window.AdminUsers.goToPage(${i})">${i}</button>`;
        }
        return buttons;
    }

    function setupEventListeners() {
        const searchInput = document.getElementById('userSearch');
        if (searchInput) {
            let debounceTimer;
            searchInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => filterUsers(), 300);
            });
        }

        const statusFilter = document.getElementById('userStatusFilter');
        if (statusFilter) {
            statusFilter.addEventListener('change', () => filterUsers());
        }

        const exportBtn = document.getElementById('exportUsersBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', exportUsers);
        }
    }

    function filterUsers() {
        const search = (document.getElementById('userSearch')?.value || '').toLowerCase();
        const status = document.getElementById('userStatusFilter')?.value || 'all';

        let filtered = allUsers;

        if (search) {
            filtered = filtered.filter(u =>
                u.username.toLowerCase().includes(search) ||
                (u.email && u.email.toLowerCase().includes(search))
            );
        }

        if (status !== 'all') {
            filtered = filtered.filter(u => u.status === status);
        }

        currentPage = 1;
        renderTable(filtered);
    }

    let sortField = null;
    let sortAsc = true;

    function sortUsers(field) {
        if (sortField === field) {
            sortAsc = !sortAsc;
        } else {
            sortField = field;
            sortAsc = true;
        }

        allUsers.sort((a, b) => {
            let valA = a[field];
            let valB = b[field];

            if (typeof valA === 'string') valA = valA.toLowerCase();
            if (typeof valB === 'string') valB = valB.toLowerCase();

            if (valA < valB) return sortAsc ? -1 : 1;
            if (valA > valB) return sortAsc ? 1 : -1;
            return 0;
        });

        filterUsers();
    }

    function goToPage(page) {
        const totalPages = Math.ceil(allUsers.length / pageSize);
        if (page < 1 || page > totalPages) return;
        currentPage = page;
        filterUsers();
    }

    async function inspectUser(userId) {
        try {
            const data = await window.adminApi(`/users/${userId}`);
            const user = data.user;

            const modalContent = `
                <div class="user-detail">
                    <div class="form-row">
                        <div class="form-group">
                            <label>Username</label>
                            <input type="text" value="${escapeHtml(user.username)}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Email</label>
                            <input type="text" value="${escapeHtml(user.email)}" readonly>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Status</label>
                            <input type="text" value="${escapeHtml(user.status)}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Role</label>
                            <input type="text" value="${escapeHtml(getRoleName(user.admin_level))}" readonly>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Last Login</label>
                            <input type="text" value="${formatDate(user.lastLogin)}" readonly>
                        </div>
                        <div class="form-group">
                            <label>Account Created</label>
                            <input type="text" value="${formatDate(user.createdAt)}" readonly>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Characters (${user.characters?.length || 0})</label>
                        <div class="char-list">
                            ${(user.characters || []).map(c => `<span class="badge badge-primary">${escapeHtml(c.name)} - ${escapeHtml(c.class)} (Lv.${c.level})</span>`).join(' ')}
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Linked Accounts (by IP)</label>
                        <div class="linked-accounts">
                            ${(user.linkedAccounts || []).map(a => `
                                <div class="linked-account-item">
                                    <span>${escapeHtml(a.username)}</span>
                                    <span class="text-muted">IP: ${escapeHtml(a.ip)}</span>
                                    <span class="badge ${a.status === 'banned' ? 'badge-danger' : 'badge-success'}">${a.status}</span>
                                </div>
                            `).join('') || '<p class="text-muted">No linked accounts found</p>'}
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Exchange Slots</label>
                        <div class="flex gap-10">
                            <input type="number" id="exchangeSlotsInput" value="${user.exchangeSlots || 3}" min="1" max="20" style="width:80px;">
                            <button class="btn btn-sm btn-primary" onclick="window.AdminUsers.adjustExchangeSlots('${userId}')">Update</button>
                        </div>
                    </div>
                    <div class="form-group" style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #333;">
                        <label>Admin Access Level</label>
                        <div class="flex gap-10" style="align-items: center;">
                            <select id="accessLevelSelect" style="width: 150px;">
                                <option value="0" ${user.admin_level === 0 ? 'selected' : ''}>Player</option>
                                <option value="1" ${user.admin_level === 1 ? 'selected' : ''}>Moderator</option>
                                <option value="2" ${user.admin_level === 2 ? 'selected' : ''}>Admin</option>
                                <option value="3" ${user.admin_level === 3 ? 'selected' : ''}>Super Admin</option>
                            </select>
                            <button class="btn btn-sm btn-warning" onclick="window.AdminUsers.setAccessLevel('${userId}')" ${!window.checkPermission(3) ? 'disabled' : ''}>
                                <i class="fas fa-shield-alt"></i> Set Access
                            </button>
                        </div>
                        <p class="text-muted" style="font-size: 11px; margin-top: 5px;">
                            ${!window.checkPermission(3) ? 'You need Super Admin level to change access.' : 'Warning: Changing access levels affects admin permissions.'}
                        </p>
                    </div>
                </div>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: `User: ${user.username}`,
                    content: modalContent,
                    footer: `<button class="btn btn-secondary" onclick="window.AdminModal.close()">Close</button>`
                });
            }
        } catch (error) {
            console.error('Failed to load user details:', error);
            showToast('error', 'Error', 'Failed to load user details.');
        }
    }

    async function banUser(userId) {
        const confirmed = await window.confirmAction('Are you sure you want to ban this user?');
        if (!confirmed) return;

        const reason = prompt('Ban reason:', '');
        if (reason === null) return;

        const durationStr = prompt('Ban duration (hours, 0 for permanent):', '24');
        if (durationStr === null) return;

        try {
            await window.adminApi(`/users/${userId}/ban`, {
                method: 'POST',
                body: JSON.stringify({
                    reason: reason || 'No reason provided',
                    duration: parseInt(durationStr) || 0
                })
            });
            showToast('success', 'User Banned', 'The user has been banned successfully.');
            await loadUsers();
        } catch (error) {
            showToast('error', 'Ban Failed', error.message);
        }
    }

    async function unbanUser(userId) {
        const confirmed = await window.confirmAction('Are you sure you want to unban this user?');
        if (!confirmed) return;

        try {
            await window.adminApi(`/users/${userId}/unban`, { method: 'POST' });
            showToast('success', 'User Unbanned', 'The user has been unbanned successfully.');
            await loadUsers();
        } catch (error) {
            showToast('error', 'Unban Failed', error.message);
        }
    }

    async function muteUser(userId) {
        const confirmed = await window.confirmAction('Mute this user\'s chat access?');
        if (!confirmed) return;

        const durationStr = prompt('Mute duration (hours, 0 for permanent):', '24');
        if (durationStr === null) return;

        try {
            await window.adminApi(`/users/${userId}/mute`, {
                method: 'POST',
                body: JSON.stringify({ duration: parseInt(durationStr) || 0 })
            });
            showToast('success', 'User Muted', 'Chat access has been muted.');
            await loadUsers();
        } catch (error) {
            showToast('error', 'Mute Failed', error.message);
        }
    }

    async function unmuteUser(userId) {
        const confirmed = await window.confirmAction('Unmute this user\'s chat access?');
        if (!confirmed) return;

        try {
            await window.adminApi(`/users/${userId}/unmute`, { method: 'POST' });
            showToast('success', 'User Unmuted', 'Chat access has been restored.');
            await loadUsers();
        } catch (error) {
            showToast('error', 'Unmute Failed', error.message);
        }
    }

    async function grantPremium(userId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const confirmed = await window.confirmAction('Grant premium status to this user?');
        if (!confirmed) return;

        const durationStr = prompt('Premium duration (days):', '30');
        if (durationStr === null) return;

        try {
            await window.adminApi(`/users/${userId}/premium`, {
                method: 'POST',
                body: JSON.stringify({ duration: parseInt(durationStr) || 30 })
            });
            showToast('success', 'Premium Granted', `Premium granted for ${durationStr} days.`);
            await loadUsers();
        } catch (error) {
            showToast('error', 'Premium Failed', error.message);
        }
    }

    async function adjustExchangeSlots(userId) {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const slots = parseInt(document.getElementById('exchangeSlotsInput')?.value);
        if (isNaN(slots) || slots < 1 || slots > 20) {
            showToast('error', 'Invalid Input', 'Exchange slots must be between 1 and 20.');
            return;
        }

        try {
            await window.adminApi(`/users/${userId}/exchange-slots`, {
                method: 'PUT',
                body: JSON.stringify({ slots })
            });
            showToast('success', 'Slots Updated', `Exchange slots set to ${slots}.`);
        } catch (error) {
            showToast('error', 'Update Failed', error.message);
        }
    }

    async function setAccessLevel(userId) {
        if (!window.checkPermission(3)) {
            showToast('error', 'Access Denied', 'This action requires Super Admin level (3).');
            return;
        }

        const level = parseInt(document.getElementById('accessLevelSelect')?.value);
        if (isNaN(level) || level < 0 || level > 3) {
            showToast('error', 'Invalid Input', 'Access level must be 0-3.');
            return;
        }

        const levelNames = { 0: 'Player', 1: 'Moderator', 2: 'Admin', 3: 'Super Admin' };
        const confirmed = await window.confirmAction(`Set this user's access level to ${levelNames[level]}?`);
        if (!confirmed) return;

        try {
            await window.adminApi(`/users/${userId}/access-level`, {
                method: 'PUT',
                body: JSON.stringify({ admin_level: level })
            });
            showToast('success', 'Access Updated', `User access level set to ${levelNames[level]}.`);
            window.AdminModal.close();
            await loadUsers();
        } catch (error) {
            showToast('error', 'Update Failed', error.message);
        }
    }

    function exportUsers() {
        const headers = ['ID', 'Username', 'Email', 'Status', 'Role', 'Characters', 'Last Login', 'Created At'];
        const rows = allUsers.map(u => [
            u.id, u.username, u.email, u.status, getRoleName(u.admin_level),
            u.characterCount || 0, u.lastLogin, u.createdAt
        ]);

        let csv = headers.join(',') + '\n';
        rows.forEach(row => {
            csv += row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(',') + '\n';
        });

        downloadFile(csv, 'users_export.csv', 'text/csv');
        showToast('success', 'Export Complete', `${allUsers.length} users exported to CSV.`);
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

    function getStatusBadge(status) {
        const badges = {
            active: '<span class="badge badge-success">Active</span>',
            banned: '<span class="badge badge-danger">Banned</span>',
            muted: '<span class="badge badge-warning">Muted</span>',
            suspended: '<span class="badge badge-danger">Suspended</span>',
            inactive: '<span class="badge badge-info">Inactive</span>'
        };
        return badges[status] || `<span class="badge badge-info">${escapeHtml(status || 'unknown')}</span>`;
    }

    function formatDate(dateStr) {
        if (!dateStr) return 'Never';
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

    window.AdminUsers = {
        load, loadUsers, inspectUser, banUser, unbanUser,
        muteUser, unmuteUser, grantPremium, adjustExchangeSlots,
        setAccessLevel, exportUsers, goToPage, filterUsers
    };
})();
