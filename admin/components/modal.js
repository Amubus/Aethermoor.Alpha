/**
 * Aethermoor Admin Panel - Reusable Modal Component
 * Open/close, title, content, confirm/cancel, overlay click, escape key, focus trap
 */

(function() {
    'use strict';

    let activeModal = null;
    let previousFocus = null;

    /**
     * Open a modal with configuration
     * @param {Object} options - Modal configuration
     * @param {string} options.title - Modal title
     * @param {string} options.content - Modal body HTML content
     * @param {string} [options.footer] - Modal footer HTML (buttons)
     * @param {string} [options.size] - Modal size: 'sm', 'md', 'lg', 'xl'
     * @param {boolean} [options.closable=true] - Allow closing via overlay/escape
     * @param {Function} [options.onClose] - Callback on close
     */
    function open(options) {
        // Close any existing modal first
        close();

        previousFocus = document.activeElement;

        const sizeClasses = {
            sm: 'modal-sm',
            md: 'modal-md',
            lg: 'modal-lg',
            xl: 'modal-xl'
        };

        const sizeClass = sizeClasses[options.size] || '';

        const modalHTML = `
            <div class="modal-overlay" id="activeModalOverlay" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
                <div class="modal ${sizeClass}" id="activeModal">
                    <div class="modal-header">
                        <h3 id="modalTitle">${escapeHtml(options.title || 'Modal')}</h3>
                        <button class="modal-close" id="modalCloseBtn" aria-label="Close modal">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="modal-body" id="modalBody">
                        ${options.content || ''}
                    </div>
                    ${options.footer !== null ? `
                        <div class="modal-footer" id="modalFooter">
                            ${options.footer || `
                                <button class="btn btn-secondary" id="modalCancelBtn">Cancel</button>
                                <button class="btn btn-primary" id="modalConfirmBtn">Confirm</button>
                            `}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;

        const container = document.getElementById('modalContainer');
        if (container) {
            container.innerHTML = modalHTML;
        } else {
            // Fallback: create container
            const div = document.createElement('div');
            div.id = 'modalContainer';
            div.className = 'modal-container';
            div.innerHTML = modalHTML;
            document.body.appendChild(div);
        }

        activeModal = {
            overlay: document.getElementById('activeModalOverlay'),
            element: document.getElementById('activeModal'),
            options
        };

        // Setup event listeners
        setupModalListeners(options);

        // Focus trap
        trapFocus(activeModal.element);

        // Focus first input or close button
        const firstInput = activeModal.element.querySelector('input, select, textarea, button');
        if (firstInput) {
            setTimeout(() => firstInput.focus(), 50);
        }

        // Prevent body scroll
        document.body.style.overflow = 'hidden';
    }

    /**
     * Close the active modal
     */
    function close() {
        if (!activeModal) return;

        const container = document.getElementById('modalContainer');
        if (container) {
            container.innerHTML = '';
        }

        if (activeModal.options && typeof activeModal.options.onClose === 'function') {
            activeModal.options.onClose();
        }

        activeModal = null;

        // Restore body scroll
        document.body.style.overflow = '';

        // Restore focus
        if (previousFocus && previousFocus.focus) {
            previousFocus.focus();
        }
        previousFocus = null;
    }

    /**
     * Setup modal event listeners
     */
    function setupModalListeners(options) {
        const overlay = activeModal.overlay;
        const closeBtn = document.getElementById('modalCloseBtn');
        const cancelBtn = document.getElementById('modalCancelBtn');
        const confirmBtn = document.getElementById('modalConfirmBtn');

        // Close button
        if (closeBtn) {
            closeBtn.addEventListener('click', close);
        }

        // Cancel button
        if (cancelBtn) {
            cancelBtn.addEventListener('click', close);
        }

        // Confirm button
        if (confirmBtn && options.onConfirm) {
            confirmBtn.addEventListener('click', () => {
                options.onConfirm();
            });
        }

        // Overlay click to close
        if (options.closable !== false) {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    close();
                }
            });
        }

        // Escape key to close
        if (options.closable !== false) {
            const escapeHandler = (e) => {
                if (e.key === 'Escape') {
                    close();
                    document.removeEventListener('keydown', escapeHandler);
                }
            };
            document.addEventListener('keydown', escapeHandler);
        }
    }

    /**
     * Trap focus within the modal
     */
    function trapFocus(modalElement) {
        const focusableElements = modalElement.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );

        if (focusableElements.length === 0) return;

        const firstFocusable = focusableElements[0];
        const lastFocusable = focusableElements[focusableElements.length - 1];

        modalElement.addEventListener('keydown', (e) => {
            if (e.key !== 'Tab') return;

            if (e.shiftKey) {
                if (document.activeElement === firstFocusable) {
                    e.preventDefault();
                    lastFocusable.focus();
                }
            } else {
                if (document.activeElement === lastFocusable) {
                    e.preventDefault();
                    firstFocusable.focus();
                }
            }
        });
    }

    /**
     * Show a simple confirmation dialog
     */
    function confirm(message) {
        return new Promise((resolve) => {
            open({
                title: 'Confirm Action',
                content: `<p style="font-size: 15px;">${escapeHtml(message)}</p>`,
                footer: `
                    <button class="btn btn-secondary" id="modalCancelBtn">Cancel</button>
                    <button class="btn btn-danger" id="modalConfirmBtn">Confirm</button>
                `,
                onConfirm: () => {
                    close();
                    resolve(true);
                },
                onClose: () => resolve(false)
            });

            document.getElementById('modalCancelBtn')?.addEventListener('click', () => {
                close();
                resolve(false);
            });
        });
    }

    /**
     * Show a simple alert/information dialog
     */
    function alert(message, title = 'Information') {
        return new Promise((resolve) => {
            open({
                title,
                content: `<p style="font-size: 15px;">${escapeHtml(message)}</p>`,
                footer: `<button class="btn btn-primary" id="modalOkBtn">OK</button>`,
                closable: true,
                onClose: () => resolve()
            });

            document.getElementById('modalOkBtn')?.addEventListener('click', () => {
                close();
                resolve();
            });
        });
    }

    /**
     * Show a prompt dialog
     */
    function prompt(message, defaultValue = '') {
        return new Promise((resolve) => {
            const content = `
                <p style="margin-bottom: 15px;">${escapeHtml(message)}</p>
                <input type="text" id="modalPromptInput" value="${escapeHtml(defaultValue)}" style="width: 100%; padding: 10px; background: var(--bg-tertiary); border: 1px solid var(--border-color); border-radius: 4px; color: var(--text-primary);">
            `;

            open({
                title: 'Input Required',
                content,
                footer: `
                    <button class="btn btn-secondary" id="modalCancelBtn">Cancel</button>
                    <button class="btn btn-primary" id="modalPromptConfirm">OK</button>
                `,
                onClose: () => resolve(null)
            });

            setTimeout(() => {
                const input = document.getElementById('modalPromptInput');
                if (input) input.focus();
            }, 50);

            document.getElementById('modalCancelBtn')?.addEventListener('click', () => {
                close();
                resolve(null);
            });

            document.getElementById('modalPromptConfirm')?.addEventListener('click', () => {
                const value = document.getElementById('modalPromptInput')?.value;
                close();
                resolve(value);
            });

            // Enter key submits
            document.getElementById('modalPromptInput')?.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    const value = document.getElementById('modalPromptInput')?.value;
                    close();
                    resolve(value);
                }
            });
        });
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

    // Export public API
    window.AdminModal = {
        open,
        close,
        confirm,
        alert,
        prompt,
        isOpen: () => !!activeModal
    };

})();
