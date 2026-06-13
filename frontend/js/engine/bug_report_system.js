/**
 * Aethermoor - Game Bug Report System
 * Auto-captures client details, interactions, screenshots for bug reports.
 */

class BugReportSystem {
    constructor() {
        this.interactionLog = [];
        this.maxInteractions = 100;
        this.captureDuration = 5 * 60 * 1000; // 5 minutes in ms
        this.enabled = true;
    }

    init() {
        this.startInteractionLogger();
        console.log('[BugReport] System initialized');
    }

    startInteractionLogger() {
        setInterval(() => {
            if (this.enabled) {
                this.logInteraction('heartbeat', { timestamp: Date.now() });
            }
        }, 30000); // Log heartbeat every 30 seconds
    }

    logInteraction(type, data) {
        const entry = {
            type,
            timestamp: Date.now(),
            ...data
        };
        
        // Add current game state context
        if (window.GameState) {
            const player = window.GameState.player;
            if (player) {
                entry.player = {
                    name: player.name || 'Unknown',
                    zone: player.zone || player.currentZone || 'Unknown',
                    position: player.position ? { x: player.position.x, y: player.position.y } : null,
                    level: player.level || 1,
                    hp: player.hp || 0,
                    maxHp: player.maxHp || 100,
                    mana: player.mana || 0,
                    maxMana: player.maxMana || 50
                };
            }
        }

        this.interactionLog.push(entry);
        
        // Keep only last N interactions
        if (this.interactionLog.length > this.maxInteractions) {
            this.interactionLog = this.interactionLog.slice(-this.maxInteractions);
        }
    }

    getRecentInteractions() {
        const cutoff = Date.now() - this.captureDuration;
        return this.interactionLog.filter(i => i.timestamp >= cutoff);
    }

    getClientInfo() {
        return {
            clientVersion: window.VERSION || '1.0.0',
            gameVersion: window.GAME_VERSION || '0.1.0',
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            language: navigator.language,
            screenResolution: `${screen.width}x${screen.height}`,
            windowSize: `${window.innerWidth}x${window.innerHeight}`,
            browser: this.getBrowserInfo(),
            connectionStatus: navigator.onLine ? 'online' : 'offline',
            cookiesEnabled: navigator.cookieEnabled,
            javascriptEnabled: true,
            webglSupported: this.checkWebGL(),
            webglRenderer: this.getWebGLRenderer(),
            localStorage: typeof Storage !== 'undefined',
            sessionStorage: typeof sessionStorage !== 'undefined',
        };
    }

    getBrowserInfo() {
        const ua = navigator.userAgent;
        let browser = 'Unknown';
        let version = '';

        if (ua.includes('Firefox/')) {
            browser = 'Firefox';
            version = ua.match(/Firefox\/(\d+)/)?.[1] || '';
        } else if (ua.includes('Edg/')) {
            browser = 'Edge';
            version = ua.match(/Edg\/(\d+)/)?.[1] || '';
        } else if (ua.includes('Chrome/')) {
            browser = 'Chrome';
            version = ua.match(/Chrome\/(\d+)/)?.[1] || '';
        } else if (ua.includes('Safari/') && !ua.includes('Chrome')) {
            browser = 'Safari';
            version = ua.match(/Version\/(\d+)/)?.[1] || '';
        }

        return `${browser} ${version}`;
    }

    checkWebGL() {
        try {
            const canvas = document.createElement('canvas');
            return !!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
        } catch (e) {
            return false;
        }
    }

    getWebGLRenderer() {
        try {
            const canvas = document.createElement('canvas');
            const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
            if (gl) {
                const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
                if (debugInfo) {
                    return gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
                }
            }
            return 'Unknown';
        } catch (e) {
            return 'Error getting WebGL info';
        }
    }

    async captureScreenshot() {
        return new Promise((resolve) => {
            try {
                // Try to capture from canvas
                const canvas = document.querySelector('canvas');
                if (canvas) {
                    try {
                        const dataUrl = canvas.toDataURL('image/png', 0.8);
                        resolve(dataUrl);
                        return;
                    } catch (e) {
                        console.warn('[BugReport] Canvas capture failed:', e);
                    }
                }

                // Fallback: capture DOM as image using html2canvas-like approach
                // For now, return a placeholder
                resolve(this.createPlaceholderImage());
            } catch (e) {
                console.error('[BugReport] Screenshot capture failed:', e);
                resolve(null);
            }
        });
    }

    createPlaceholderImage() {
        // Create a simple SVG placeholder
        const svg = `
            <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
                <rect fill="#1a1a2e" width="800" height="600"/>
                <text fill="#ffd700" font-family="Arial" font-size="24" x="400" y="300" text-anchor="middle">
                    Screenshot capture not available
                </text>
                <text fill="#888" font-family="Arial" font-size="14" x="400" y="330" text-anchor="middle">
                    Client: ${navigator.userAgent.substring(0, 50)}...
                </text>
            </svg>
        `;
        return 'data:image/svg+xml;base64,' + btoa(svg);
    }

    getPerformanceMetrics() {
        const perf = window.performance || {};
        const memory = perf.memory || {};
        const timing = perf.timing || {};

        return {
            memoryUsed: memory.usedJSHeapSize ? Math.round(memory.usedJSHeapSize / 1048576) + ' MB' : 'N/A',
            memoryTotal: memory.totalJSHeapSize ? Math.round(memory.totalJSHeapSize / 1048576) + ' MB' : 'N/A',
            memoryLimit: memory.jsHeapSizeLimit ? Math.round(memory.jsHeapSizeLimit / 1048576) + ' MB' : 'N/A',
            fps: window.currentFPS || 0,
            ping: window.serverPing || 'N/A',
            entitiesRendered: window.entitiesRendered || 0,
            particlesActive: window.particlesActive || 0,
            loadTime: timing.loadEventEnd ? timing.loadEventEnd - timing.navigationStart + 'ms' : 'N/A'
        };
    }

    getRecentCombatLog() {
        // Try to get combat log from GameState if available
        if (window.GameState && window.GameState.combatLog) {
            return window.GameState.combatLog.slice(-50);
        }
        return [];
    }

    getNetworkRequests() {
        // Return recent API calls if tracked
        if (window.GameAPI && window.GameAPI.requestLog) {
            const cutoff = Date.now() - this.captureDuration;
            return window.GameAPI.requestLog.filter(r => r.timestamp >= cutoff);
        }
        return [];
    }

    async generateFullReport(title, description, severity = 'medium') {
        const screenshot = await this.captureScreenshot();
        const clientInfo = this.getClientInfo();
        const interactions = this.getRecentInteractions();
        const performance = this.getPerformanceMetrics();
        const combatLog = this.getRecentCombatLog();
        const networkRequests = this.getNetworkRequests();

        // Get current character info from game state
        let characterInfo = {};
        if (window.GameState && window.GameState.player) {
            const p = window.GameState.player;
            characterInfo = {
                name: p.name || 'Unknown',
                level: p.level || 1,
                class: p.class || p.classType || 'Unknown',
                zone: p.zone || p.currentZone || 'Unknown',
                position: p.position ? { x: Math.round(p.position.x), y: Math.round(p.position.y) } : null,
                hp: `${p.hp || 0}/${p.maxHp || 100}`,
                mana: `${p.mana || 0}/${p.maxMana || 50}`,
                stamina: p.stamina || 0,
                experience: p.xp || 0,
            };
        }

        const report = {
            // Bug report details
            title,
            description,
            severity,
            category: 'gameplay',
            
            // Screenshots
            screenshot,
            
            // Client info
            client: clientInfo,
            
            // Character info at time of bug
            character: characterInfo,
            
            // Performance at time of bug
            performance,
            
            // Interaction timeline (last 5 minutes)
            interactions,
            
            // Combat log
            combatLog,
            
            // Network requests
            networkRequests,
            
            // Metadata
            reportedAt: new Date().toISOString(),
            clientVersion: clientInfo.clientVersion,
            zone: characterInfo.zone || 'Unknown',
        };

        return report;
    }

    async submitReport(report) {
        try {
            // Submit to the API
            const response = await fetch('/api/bugs/report', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Session-Token': this.getSessionToken()
                },
                body: JSON.stringify({
                    title: report.title,
                    description: report.description,
                    severity: report.severity,
                    category: report.category,
                    steps_to_reproduce: JSON.stringify(report.interactions.slice(0, 20)),
                    expected_behavior: 'N/A',
                    actual_behavior: report.description,
                    client_version: report.clientVersion,
                    zone: report.zone,
                    character_name: report.character?.name,
                    screenshot_data: report.screenshot?.substring(0, 100000), // Limit size
                    client_logs: JSON.stringify({
                        client: report.client,
                        performance: report.performance,
                        character: report.character,
                        interactionCount: report.interactions.length
                    })
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();
            console.log('[BugReport] Submitted successfully:', result);
            return result;
        } catch (error) {
            console.error('[BugReport] Submit failed:', error);
            throw error;
        }
    }

    getSessionToken() {
        try {
            const session = JSON.parse(localStorage.getItem('aethermoor_session') || sessionStorage.getItem('aethermoor_session') || '{}');
            return session.session_token || session.token || '';
        } catch {
            return '';
        }
    }
}

// Global instance
window.BugReportSystem = new BugReportSystem();

// Initialize when game loads
document.addEventListener('DOMContentLoaded', () => {
    window.BugReportSystem.init();
});
