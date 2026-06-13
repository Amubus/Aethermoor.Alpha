/**
 * Aethermoor - Client Error Handler
 * 
 * Centralized error handling for the frontend application.
 * 
 * Error Types:
 * - NETWORK: Connection failures, timeouts, API errors
 * - GAME_LOGIC: Invalid game state, rule violations
 * - RENDERING: Canvas errors, sprite loading failures
 * - INPUT: Invalid input, event handling errors
 * 
 * Features:
 * - Error buffer (max 100 entries)
 * - Auto-upload for critical errors
 * - Pending upload queue for offline errors
 * - User-friendly error messages
 * - Debug console integration
 */

class ErrorHandler {
    constructor() {
        // Error types
        this.Types = {
            NETWORK: 'network',
            GAME_LOGIC: 'game_logic',
            RENDERING: 'rendering',
            INPUT: 'input',
            AUTH: 'auth',
            ENCRYPTION: 'encryption',
            UNKNOWN: 'unknown'
        };

        // Severity levels
        this.Severity = {
            LOW: 'low',
            MEDIUM: 'medium',
            HIGH: 'high',
            CRITICAL: 'critical'
        };

        // Error buffer
        this.errors = [];
        this.maxErrors = 100;

        // Pending upload queue (for offline errors)
        this.pendingUploads = [];

        // Upload state
        this.isUploading = false;
        this.uploadEndpoint = '/api/game/report-bug';

        // User-friendly messages
        this.userMessages = {
            network: 'Connection issue detected. Trying to reconnect...',
            network_timeout: 'Request timed out. Please try again.',
            network_offline: 'You appear to be offline. Check your connection.',
            game_logic: 'An unexpected game error occurred.',
            rendering: 'A visual error occurred. Try refreshing the page.',
            input: 'Input error. Please try again.',
            auth: 'Authentication error. Please log in again.',
            encryption: 'Security error. Refresh the page to reconnect securely.',
            unknown: 'An unexpected error occurred.'
        };

        // Debug mode
        this.debugMode = false;

        // Error notification callback
        this.onNotify = null;

        // Load pending uploads from localStorage
        this.loadPendingUploads();
    }

    // ============================================================
    // Error Capture
    // ============================================================

    /**
     * Capture and log an error
     * @param {Error|string} error - The error object or message
     * @param {object} context - Additional context { type, severity, metadata }
     * @returns {object} The logged error entry
     */
    capture(error, context = {}) {
        const errorEntry = {
            id: Date.now() + Math.random().toString(36).substr(2, 9),
            timestamp: new Date().toISOString(),
            type: context.type || this.Types.UNKNOWN,
            severity: context.severity || this._determineSeverity(error, context),
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : null,
            context: context.metadata || {},
            url: window.location.href,
            userAgent: navigator.userAgent,
            uploaded: false
        };

        // Add to buffer
        this.errors.push(errorEntry);

        // Trim buffer if exceeds max
        if (this.errors.length > this.maxErrors) {
            this.errors = this.errors.slice(-this.maxErrors);
        }

        // Log to console in debug mode
        if (this.debugMode) {
            this._logToConsole(errorEntry);
        }

        // Show user notification for high/critical errors
        if (errorEntry.severity === this.Severity.HIGH || errorEntry.severity === this.Severity.CRITICAL) {
            this._showUserNotification(errorEntry);
        }

        // Auto-upload critical errors
        if (errorEntry.severity === this.Severity.CRITICAL) {
            this.queueForUpload(errorEntry);
        }

        // Dispatch custom event for debug console
        window.dispatchEvent(new CustomEvent('aethermoor:error', { detail: errorEntry }));

        return errorEntry;
    }

    /**
     * Capture a network error with additional context
     * @param {string} endpoint - The API endpoint that failed
     * @param {number} status - HTTP status code
     * @param {string} message - Error message
     */
    captureNetwork(endpoint, status, message) {
        const severity = status >= 500 ? this.Severity.HIGH : this.Severity.MEDIUM;
        return this.capture(new Error(message), {
            type: this.Types.NETWORK,
            severity,
            metadata: { endpoint, status }
        });
    }

    /**
     * Capture a rendering error
     * @param {string} component - The rendering component that failed
     * @param {Error} error - The error
     */
    captureRendering(component, error) {
        return this.capture(error, {
            type: this.Types.RENDERING,
            severity: this.Severity.MEDIUM,
            metadata: { component }
        });
    }

    /**
     * Capture a game logic error
     * @param {string} action - The action that failed
     * @param {object} state - Current game state snapshot
     */
    captureGameLogic(action, state) {
        return this.capture(new Error(`Game logic error: ${action}`), {
            type: this.Types.GAME_LOGIC,
            severity: this.Severity.HIGH,
            metadata: { action, stateSnapshot: state }
        });
    }

    // ============================================================
    // Severity Determination
    // ============================================================

    /** Determine error severity from error type and context */
    _determineSeverity(error, context) {
        const message = error instanceof Error ? error.message : String(error);

        // Critical: crashes, security issues
        if (message.includes('crypto') || message.includes('encryption') ||
            message.includes('out of memory') || message.includes('fatal')) {
            return this.Severity.CRITICAL;
        }

        // High: game-breaking issues
        if (message.includes('unauthorized') || message.includes('forbidden') ||
            message.includes('game state') || message.includes('corrupt')) {
            return this.Severity.HIGH;
        }

        // Medium: recoverable issues
        if (message.includes('timeout') || message.includes('retry') ||
            message.includes('not found')) {
            return this.Severity.MEDIUM;
        }

        return this.Severity.LOW;
    }

    // ============================================================
    // User Notifications
    // ============================================================

    /** Show a user-friendly notification for the error */
    _showUserNotification(errorEntry) {
        const message = this.userMessages[errorEntry.type] || this.userMessages.unknown;

        if (this.onNotify) {
            this.onNotify(message, errorEntry.severity);
        } else if (window.showNotification) {
            window.showNotification(message, errorEntry.severity);
        } else {
            console.warn(`[Aethermoor] ${message}`);
        }
    }

    // ============================================================
    // Upload Queue
    // ============================================================

    /** Queue an error for upload */
    queueForUpload(errorEntry) {
        this.pendingUploads.push(errorEntry);
        this.savePendingUploads();

        // Try to upload immediately if online
        if (navigator.onLine && !this.isUploading) {
            this.uploadPending();
        }
    }

    /** Upload all pending errors */
    async uploadPending() {
        if (this.isUploading || this.pendingUploads.length === 0) return;

        this.isUploading = true;

        try {
            const api = window.GameAPI;
            if (!api) {
                console.warn('API not available for error upload');
                return;
            }

            const errorsToUpload = [...this.pendingUploads];
            const response = await api.request('POST', api._gameUrl(this.uploadEndpoint), {
                errors: errorsToUpload.map(e => ({
                    type: e.type,
                    severity: e.severity,
                    message: e.message,
                    stack: e.stack,
                    context: e.context,
                    timestamp: e.timestamp
                }))
            });

            if (response.success) {
                // Mark uploaded errors
                this.pendingUploads = this.pendingUploads.filter(
                    e => !errorsToUpload.find(u => u.id === e.id)
                );
                this.savePendingUploads();
                console.log(`Uploaded ${errorsToUpload.length} error(s)`);
            }
        } catch (error) {
            console.warn('Failed to upload errors, will retry later');
        } finally {
            this.isUploading = false;
        }
    }

    /** Save pending uploads to localStorage */
    savePendingUploads() {
        try {
            localStorage.setItem('aethermoor_pending_errors', JSON.stringify(this.pendingUploads));
        } catch (e) {
            // localStorage full or unavailable
        }
    }

    /** Load pending uploads from localStorage */
    loadPendingUploads() {
        try {
            const data = localStorage.getItem('aethermoor_pending_errors');
            if (data) {
                this.pendingUploads = JSON.parse(data);
            }
        } catch (e) {
            this.pendingUploads = [];
        }
    }

    // ============================================================
    // Debug Console Integration
    // ============================================================

    /** Log error to console in debug format */
    _logToConsole(errorEntry) {
        const prefix = `[AETHERMOOR ${errorEntry.type.toUpperCase()}]`;
        const color = {
            low: '#808080',
            medium: '#ffd700',
            high: '#e74c3c',
            critical: '#ff0000'
        }[errorEntry.severity] || '#808080';

        console.log(`%c${prefix}`, `color: ${color}`, errorEntry.message);
        if (errorEntry.stack) {
            console.log(errorEntry.stack);
        }
        if (Object.keys(errorEntry.context).length > 0) {
            console.log('Context:', errorEntry.context);
        }
    }

    // ============================================================
    // Error Retrieval
    // ============================================================

    /** Get all errors, optionally filtered by type */
    getErrors(type = null) {
        if (type) {
            return this.errors.filter(e => e.type === type);
        }
        return [...this.errors];
    }

    /** Get error count by severity */
    getErrorCounts() {
        const counts = { low: 0, medium: 0, high: 0, critical: 0 };
        this.errors.forEach(e => {
            if (counts[e.severity] !== undefined) counts[e.severity]++;
        });
        return counts;
    }

    /** Get formatted error log for export */
    getFormattedLog() {
        let log = '=== AETHERMOOR ERROR LOG ===\n';
        log += `Generated: ${new Date().toISOString()}\n`;
        log += `Total Errors: ${this.errors.length}\n`;
        log += `Pending Uploads: ${this.pendingUploads.length}\n\n`;

        this.errors.forEach((e, i) => {
            log += `[${i + 1}] ${e.timestamp} | ${e.type.toUpperCase()} | ${e.severity.toUpperCase()}\n`;
            log += `    Message: ${e.message}\n`;
            if (e.stack) log += `    Stack: ${e.stack.split('\n').slice(0, 3).join('\n    ')}\n`;
            if (Object.keys(e.context).length > 0) log += `    Context: ${JSON.stringify(e.context)}\n`;
            log += '\n';
        });

        return log;
    }

    /** Clear all errors */
    clear() {
        this.errors = [];
        this.pendingUploads = [];
        this.savePendingUploads();
    }

    /** Enable/disable debug mode */
    setDebug(enabled) {
        this.debugMode = enabled;
    }

    /** Set notification callback */
    setNotifyCallback(callback) {
        this.onNotify = callback;
    }
}

// Global error handler instance
window.ErrorHandler = new ErrorHandler();

// Global error capture
window.onerror = function (message, source, lineno, colno, error) {
    window.ErrorHandler.capture(error || new Error(message), {
        type: window.ErrorHandler.Types.UNKNOWN,
        metadata: { source, line: lineno, column: colno }
    });
    return false;
};

// Unhandled promise rejection capture
window.addEventListener('unhandledrejection', function (event) {
    window.ErrorHandler.capture(event.reason || new Error('Unhandled promise rejection'), {
        type: window.ErrorHandler.Types.UNKNOWN,
        severity: window.ErrorHandler.Severity.HIGH
    });
});
