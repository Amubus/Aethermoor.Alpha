/**
 * Aethermoor Admin Panel - Main App Router
 * Handles navigation, auth checks, and real-time updates
 */

(function() {
    'use strict';

    const API_BASE = window.location.origin;
    const POLL_INTERVAL = 30000;
    let pollTimer = null;
    let currentSection = 'dashboard';

    document.addEventListener('DOMContentLoaded', () => {
        initAuth();
        initNavigation();
        initTopBar();
        startPolling();
    });

    /**
     * Initialize authentication check
     */
    function initAuth() {
        const token = sessionStorage.getItem('adminToken');
        const user = sessionStorage.getItem('adminUser');
        
        console.log('admin.js initAuth - token:', token);
        console.log('admin.js initAuth - user:', user);

        if (!token || !user) {
            window.location.href = 'login.html';
            return;
        }

        try {
            const adminUser = JSON.parse(user);
            const levelNames = { 0: 'player', 1: 'mod', 2: 'admin', 3: 'superadmin' };
            document.getElementById('adminName').textContent = adminUser.username || 'Admin';
            document.getElementById('adminRole').textContent = levelNames[adminUser.admin_level] || 'player';
        } catch (e) {
            console.error('Failed to parse admin user:', e);
            window.location.href = 'login.html';
        }

        document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    }

    /**
     * Handle admin logout
     */
    function handleLogout() {
        if (confirm('Are you sure you want to logout?')) {
            fetch(`${API_BASE}/api/admin/logout`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${sessionStorage.getItem('adminToken')}` }
            }).catch(() => {});

            sessionStorage.removeItem('adminToken');
            sessionStorage.removeItem('adminUser');
            sessionStorage.removeItem('adminLastActivity');
            stopPolling();
            window.location.href = 'login.html';
        }
    }

    /**
     * Initialize sidebar navigation
     */
    function initNavigation() {
        const navLinks = document.querySelectorAll('.nav-link[data-section]');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = link.dataset.section;
                navigateTo(section);
            });
        });

        document.getElementById('sidebarToggle').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('open');
        });

        document.getElementById('refreshBtn').addEventListener('click', () => {
            refreshCurrentSection();
        });
    }

    /**
     * Navigate to a section
     */
    function navigateTo(section) {
        const sectionEl = document.getElementById(`section-${section}`);
        if (!sectionEl) {
            console.warn(`Section "${section}" not found`);
            return;
        }

        document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

        sectionEl.classList.add('active');
        const activeLink = document.querySelector(`.nav-link[data-section="${section}"]`);
        if (activeLink) activeLink.classList.add('active');

        const titles = {
            'dashboard': 'Dashboard',
            'users': 'User Management',
            'characters': 'Character Management',
            'items': 'Item Management',
            'reports': 'Bug Reports',
            'chat': 'Chat Monitor',
            'model-generator': 'Model Generator',
            'skin-manager': 'Skin Manager',
            'logs': 'Audit Logs',
            'settings': 'Server Settings'
        };

        document.getElementById('pageTitle').textContent = titles[section] || section;
        currentSection = section;

        loadSection(section);

        if (window.innerWidth <= 768) {
            document.getElementById('sidebar').classList.remove('open');
        }
    }

    /**
     * Load section-specific data
     */
    function loadSection(section) {
        const loaders = {
            'dashboard': () => window.AdminDashboard && window.AdminDashboard.load(),
            'users': () => window.AdminUsers && window.AdminUsers.load(),
            'characters': () => window.AdminCharacters && window.AdminCharacters.load(),
            'items': () => window.AdminItems && window.AdminItems.load(),
            'reports': () => window.AdminReports && window.AdminReports.load(),
            'chat': () => window.AdminChat && window.AdminChat.load(),
            'model-generator': () => window.ModelGenerator && window.ModelGenerator.init(),
            'skin-manager': () => window.SkinManager && window.SkinManager.load(),
            'logs': () => window.AdminLogs && window.AdminLogs.load(),
            'realm-control': () => window.RealmControl && window.RealmControl.init(),
            'settings': () => window.AdminSettings && window.AdminSettings.load(),
            'client-compiler': () => window.ClientCompiler && window.ClientCompiler.init()
        };

        if (loaders[section]) {
            loaders[section]();
        }
    }

    /**
     * Refresh current section data
     */
    function refreshCurrentSection() {
        const icon = document.querySelector('#refreshBtn i');
        icon.classList.add('fa-spin');
        loadSection(currentSection);
        setTimeout(() => icon.classList.remove('fa-spin'), 1000);
    }

    /**
     * Initialize top bar controls
     */
    function initTopBar() {
        const notifBell = document.getElementById('notifBell');
        notifBell.addEventListener('click', () => {
            loadNotifications();
        });
    }

    /**
     * Load notification count
     */
    async function loadNotifications() {
        try {
            const response = await fetch(`${API_BASE}/api/admin/notifications`, {
                headers: { 'Authorization': `Bearer ${sessionStorage.getItem('adminToken')}` }
            });
            if (response.ok) {
                const data = await response.json();
                const badge = document.getElementById('notifBadge');
                const count = data.count || 0;
                badge.textContent = count;
                badge.dataset.count = count;
            }
        } catch (e) {
            console.error('Failed to load notifications:', e);
        }
    }

    /**
     * Start polling for real-time updates
     */
    function startPolling() {
        pollTimer = setInterval(() => {
            if (currentSection === 'dashboard') {
                window.AdminDashboard && window.AdminDashboard.loadStats();
            }
            loadNotifications();
            updateActivityTimestamp();
        }, POLL_INTERVAL);
    }

    /**
     * Stop polling
     */
    function stopPolling() {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    }

    /**
     * Update last activity timestamp for auto-logout
     */
    function updateActivityTimestamp() {
        sessionStorage.setItem('adminLastActivity', Date.now().toString());
    }

    document.addEventListener('click', updateActivityTimestamp);
    document.addEventListener('keydown', updateActivityTimestamp);
    document.addEventListener('mousemove', updateActivityTimestamp);

    /**
     * Make API request with auth header
     */
    window.adminApi = async function(endpoint, options = {}) {
        const token = sessionStorage.getItem('adminToken');
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            ...options.headers
        };

        try {
            const response = await fetch(`${API_BASE}/api/admin${endpoint}`, {
                ...options,
                headers
            });

            if (response.status === 401) {
                sessionStorage.removeItem('adminToken');
                sessionStorage.removeItem('adminUser');
                window.location.href = 'login.html';
                throw new Error('Session expired');
            }

            if (response.status === 403) {
                throw new Error('Insufficient permissions');
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || `API error: ${response.status}`);
            }

            return data;
        } catch (error) {
            console.error(`API request failed: ${endpoint}`, error);
            throw error;
        }
    };

    /**
     * Check permission level
     */
    window.checkPermission = function(requiredLevel) {
        try {
            const user = JSON.parse(sessionStorage.getItem('adminUser'));
            return (user.admin_level || 0) >= requiredLevel;
        } catch {
            return false;
        }
    };

    /**
     * Get current admin user
     */
    window.getCurrentAdmin = function() {
        try {
            return JSON.parse(sessionStorage.getItem('adminUser'));
        } catch {
            return null;
        }
    };

    /**
     * Confirmation dialog
     */
    window.confirmAction = function(message) {
        return new Promise((resolve) => {
            if (window.AdminModal && window.AdminModal.confirm) {
                window.AdminModal.confirm(message).then(resolve);
            } else {
                resolve(confirm(message));
            }
        });
    };

})();
