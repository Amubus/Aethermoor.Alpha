/**
 * Aethermoor Admin Panel - Toast Notification System
 * Success, error, warning, info types. Auto-dismiss, manual dismiss, action buttons
 */

(function() {
    'use strict';

    const DEFAULT_DURATION = 5000;
    const MAX_TOASTS = 5;
    let toastQueue = [];

    /**
     * Show a toast notification
     * @param {string} type - Type: 'success', 'error', 'warning', 'info'
     * @param {string} title - Toast title
     * @param {string} message - Toast message body
     * @param {Object} [options] - Additional options
     * @param {number} [options.duration] - Auto-dismiss duration in ms (0 = no auto-dismiss)
     * @param {string} [options.actionText] - Action button text
     * @param {Function} [options.onAction] - Action button callback
     * @param {string} [options.id] - Unique ID for the toast (for deduplication)
     * @returns {string} Toast ID
     */
    function showToast(type, title, message, options = {}) {
        const id = options.id || generateId();

        // Deduplicate: if a toast with same ID exists, update it instead
        const existingIdx = toastQueue.findIndex(t => t.id === id);
        if (existingIdx !== -1) {
            removeToast(toastQueue[existingIdx].id);
        }

        // Limit max toasts
        if (toastQueue.length >= MAX_TOASTS) {
            const oldest = toastQueue.shift();
            removeToastElement(oldest.id);
        }

        const toast = {
            id,
            type: type || 'info',
            title: title || 'Notification',
            message: message || '',
            duration: options.duration !== undefined ? options.duration : DEFAULT_DURATION,
            actionText: options.actionText || null,
            onAction: options.onAction || null,
            createdAt: Date.now()
        };

        toastQueue.push(toast);
        renderToast(toast);

        // Auto-dismiss
        if (toast.duration > 0) {
            setTimeout(() => {
                removeToast(toast.id);
            }, toast.duration);
        }

        return id;
    }

    /**
     * Render a toast element
     */
    function renderToast(toast) {
        const container = document.getElementById('toastContainer');
        if (!container) {
            console.warn('Toast container not found');
            return;
        }

        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle',
            info: 'fas fa-info-circle'
        };

        const titles = {
            success: 'Success',
            error: 'Error',
            warning: 'Warning',
            info: 'Info'
        };

        const toastEl = document.createElement('div');
        toastEl.className = `toast toast-${toast.type}`;
        toastEl.id = `toast-${toast.id}`;
        toastEl.style.setProperty('--toast-duration', `${toast.duration}ms`);
        toastEl.style.position = 'relative';

        toastEl.innerHTML = `
            <div class="toast-icon">
                <i class="${icons[toast.type] || icons.info}"></i>
            </div>
            <div class="toast-content">
                <div class="toast-title">${escapeHtml(toast.title)}</div>
                ${toast.message ? `<div class="toast-message">${escapeHtml(toast.message)}</div>` : ''}
                ${toast.actionText ? `<button class="btn btn-sm btn-secondary toast-action-btn" style="margin-top: 8px;">${escapeHtml(toast.actionText)}</button>` : ''}
            </div>
            <button class="toast-close" aria-label="Dismiss">
                <i class="fas fa-times"></i>
            </button>
            <div class="toast-progress"></div>
        `;

        container.appendChild(toastEl);

        // Close button
        toastEl.querySelector('.toast-close').addEventListener('click', () => {
            removeToast(toast.id);
        });

        // Action button
        const actionBtn = toastEl.querySelector('.toast-action-btn');
        if (actionBtn && toast.onAction) {
            actionBtn.addEventListener('click', () => {
                toast.onAction();
                removeToast(toast.id);
            });
        }

        // Click to dismiss (except action button)
        toastEl.addEventListener('click', (e) => {
            if (!e.target.closest('.toast-action-btn') && !e.target.closest('.toast-close')) {
                removeToast(toast.id);
            }
        });
    }

    /**
     * Remove a toast by ID
     */
    function removeToast(id) {
        // Remove from queue
        const idx = toastQueue.findIndex(t => t.id === id);
        if (idx !== -1) {
            toastQueue.splice(idx, 1);
        }

        removeToastElement(id);
    }

    /**
     * Remove toast element with animation
     */
    function removeToastElement(id) {
        const el = document.getElementById(`toast-${id}`);
        if (!el) return;

        el.classList.add('removing');
        el.addEventListener('animationend', () => {
            el.remove();
        });

        // Fallback removal
        setTimeout(() => {
            if (el.parentNode) el.remove();
        }, 350);
    }

    /**
     * Remove all toasts
     */
    function clearAll() {
        [...toastQueue].forEach(toast => removeToast(toast.id));
    }

    /**
     * Convenience methods for each type
     */
    function success(title, message, options) {
        return showToast('success', title, message, options);
    }

    function error(title, message, options) {
        return showToast('error', title, message, options);
    }

    function warning(title, message, options) {
        return showToast('warning', title, message, options);
    }

    function info(title, message, options) {
        return showToast('info', title, message, options);
    }

    /**
     * Generate unique ID
     */
    function generateId() {
        return 'toast_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * Escape HTML
     */
    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // Export public API
    window.showToast = showToast;
    window.showToast.success = success;
    window.showToast.error = error;
    window.showToast.warning = warning;
    window.showToast.info = info;
    window.showToast.clearAll = clearAll;
    window.showToast.remove = removeToast;

})();
