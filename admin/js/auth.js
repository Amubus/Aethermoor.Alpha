/**
 * Aethermoor Admin Panel - Authentication Module
 * Handles login verification, session management, and permission validation
 */

(function() {
    'use strict';

    const API_BASE = window.location.origin;
    const INACTIVITY_TIMEOUT = 30 * 60 * 1000;

    const PERMISSION_LEVELS = {
        VIEWER: 1,
        MODERATOR: 2,
        ADMIN: 3,
        SUPER_ADMIN: 4
    };

    /**
     * Verify admin login credentials
     */
    async function login(username, password, twoFA) {
        try {
            const response = await fetch(`${API_BASE}/api/admin/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password, twoFA })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Authentication failed');
            }

            sessionStorage.setItem('adminToken', data.token);
            sessionStorage.setItem('adminUser', JSON.stringify(data.user));
            sessionStorage.setItem('adminLastActivity', Date.now().toString());

            return data;
        } catch (error) {
            console.error('Login failed:', error);
            throw error;
        }
    }

    /**
     * Verify current session is valid
     */
    async function verifySession() {
        const token = sessionStorage.getItem('adminToken');
        if (!token) return false;

        try {
            const response = await fetch(`${API_BASE}/api/admin/verify`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) {
                clearSession();
                return false;
            }

            const data = await response.json();
            sessionStorage.setItem('adminUser', JSON.stringify(data.user));
            sessionStorage.setItem('adminLastActivity', Date.now().toString());
            return true;
        } catch (error) {
            console.error('Session verification failed:', error);
            clearSession();
            return false;
        }
    }

    /**
     * Clear all session data
     */
    function clearSession() {
        sessionStorage.removeItem('adminToken');
        sessionStorage.removeItem('adminUser');
        sessionStorage.removeItem('adminLastActivity');
    }

    /**
     * Logout current admin
     */
    async function logout() {
        const token = sessionStorage.getItem('adminToken');
        if (token) {
            try {
                await fetch(`${API_BASE}/api/admin/logout`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` }
                });
            } catch (e) {
                console.error('Logout request failed:', e);
            }
        }
        clearSession();
        window.location.href = 'login.html';
    }

    /**
     * Get current admin user data
     */
    function getCurrentUser() {
        try {
            return JSON.parse(sessionStorage.getItem('adminUser'));
        } catch {
            return null;
        }
    }

    /**
     * Get current admin permission level
     */
    function getPermissionLevel() {
        const user = getCurrentUser();
        return user?.admin_level || 0;
    }

    /**
     * Check if current user has required permission level
     */
    function hasPermission(requiredLevel) {
        const currentLevel = getPermissionLevel();
        return currentLevel >= requiredLevel;
    }

    /**
     * Check if current user has a specific admin_level
     */
    function hasRole(adminLevel) {
        const user = getCurrentUser();
        return user && user.admin_level === adminLevel;
    }

    /**
     * Check if user is logged in
     */
    function isLoggedIn() {
        return !!sessionStorage.getItem('adminToken');
    }

    /**
     * Require authentication - redirect to login if not authenticated
     */
    function requireAuth() {
        if (!isLoggedIn()) {
            window.location.href = 'login.html';
            return false;
        }
        return true;
    }

    /**
     * Require specific permission level
     */
    function requirePermission(level) {
        if (!requireAuth()) return false;
        if (!hasPermission(level)) {
            showToast('error', 'Access Denied', 'You do not have permission to perform this action.');
            return false;
        }
        return true;
    }

    /**
     * Auto-logout on inactivity
     */
    function setupInactivityTimer() {
        let lastActivity = parseInt(sessionStorage.getItem('adminLastActivity')) || Date.now();

        function checkInactivity() {
            const now = Date.now();
            const elapsed = now - lastActivity;

            if (elapsed >= INACTIVITY_TIMEOUT && isLoggedIn()) {
                showToast('warning', 'Session Expired', 'You have been logged out due to inactivity.');
                logout();
            }
        }

        function updateActivity() {
            lastActivity = Date.now();
            sessionStorage.setItem('adminLastActivity', lastActivity.toString());
        }

        document.addEventListener('click', updateActivity);
        document.addEventListener('keydown', updateActivity);
        document.addEventListener('mousemove', updateActivity);
        document.addEventListener('scroll', updateActivity);

        setInterval(checkInactivity, 60000);
    }

    /**
     * Show toast notification
     */
    function showToast(type, title, message) {
        if (window.showToast) {
            window.showToast(type, title, message);
        } else {
            console.log(`[${type.toUpperCase()}] ${title}: ${message}`);
        }
    }

    // Initialize inactivity timer on document load
    document.addEventListener('DOMContentLoaded', () => {
        if (isLoggedIn()) {
            setupInactivityTimer();
        }
    });

    // Clear session on window close
    window.addEventListener('beforeunload', () => {
        if (isLoggedIn()) {
            clearSession();
        }
    });

    // Export public API
    window.AdminAuth = {
        login,
        logout,
        verifySession,
        getCurrentUser,
        getPermissionLevel,
        hasPermission,
        hasRole,
        isLoggedIn,
        requireAuth,
        requirePermission,
        PERMISSION_LEVELS
    };

})();
