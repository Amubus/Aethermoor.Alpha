/**
 * Aethermoor Admin - Developer Tools
 * 
 * Provides admin-only developer tools for testing:
 * - Item Creator: Create custom items and grant to players
 * - XP & Events: Grant XP, gold, trigger events
 * - World Debug: Load zones, teleport players, spawn monsters
 * - Test Login: Login as any player without their password
 */

class DevTools {
    constructor() {
        this.apiBase = '/api';
        this.currentTestPlayer = null;
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.setupTabs();
    }
    
    bindEvents() {
        // Item Creator
        document.getElementById('itemCreatorForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.createItem();
        });
        
        // XP Events
        document.getElementById('devGrantXpBtn')?.addEventListener('click', () => this.grantXp());
        document.getElementById('devGrantGoldBtn')?.addEventListener('click', () => this.grantGold());
        document.getElementById('devForceLevelUpBtn')?.addEventListener('click', () => this.forceLevelUp());
        document.getElementById('devTriggerEventBtn')?.addEventListener('click', () => this.triggerEvent());
        document.getElementById('devStopEventBtn')?.addEventListener('click', () => this.stopEvent());
        
        document.getElementById('devEventType')?.addEventListener('change', (e) => {
            const customGroup = document.getElementById('devCustomEventGroup');
            if (customGroup) {
                customGroup.style.display = e.target.value === 'custom' ? '' : 'none';
            }
        });
        
        // World Debug
        document.getElementById('devLoadZoneBtn')?.addEventListener('click', () => this.loadZoneData());
        document.getElementById('devTeleportBtn')?.addEventListener('click', () => this.teleportPlayer());
        document.getElementById('devSpawnMonsterBtn')?.addEventListener('click', () => this.spawnMonster());
        
        // Test Login
        document.getElementById('testLoginForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.testLogin();
        });
        document.getElementById('devExitTestBtn')?.addEventListener('click', () => this.exitTestMode());
    }
    
    setupTabs() {
        document.querySelectorAll('.dev-tools-tabs .tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab;
                
                // Update active tab button
                document.querySelectorAll('.dev-tools-tabs .tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                
                // Show corresponding panel
                document.querySelectorAll('.dev-panel').forEach(p => p.classList.remove('active'));
                document.getElementById(`tab-${tab}`)?.classList.add('active');
            });
        });
    }
    
    // ========================================
    // Item Creator
    // ========================================
    
    async createItem() {
        const name = document.getElementById('devItemName')?.value;
        const type = document.getElementById('devItemType')?.value;
        const rarity = document.getElementById('devItemRarity')?.value;
        const level = parseInt(document.getElementById('devItemLevel')?.value) || 1;
        const damage = parseInt(document.getElementById('devItemDamage')?.value) || 0;
        const armor = parseInt(document.getElementById('devItemArmor')?.value) || 0;
        const hp = parseInt(document.getElementById('devItemHp')?.value) || 0;
        const str = parseInt(document.getElementById('devItemStr')?.value) || 0;
        const dex = parseInt(document.getElementById('devItemDex')?.value) || 0;
        const intel = parseInt(document.getElementById('devItemInt')?.value) || 0;
        const desc = document.getElementById('devItemDesc')?.value || '';
        const target = document.getElementById('devItemTarget')?.value;
        
        if (!name) {
            this.showToast('Item name is required', 'error');
            return;
        }
        
        try {
            const response = await fetch(`${this.apiBase}/admin/dev/create-item`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAdminToken()}`
                },
                body: JSON.stringify({
                    name, type, rarity, level, damage, armor, hp, str, dex, intel, desc, target
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showToast(`Item "${name}" created successfully`, 'success');
                document.getElementById('itemCreatorForm')?.reset();
            } else {
                this.showToast(data.error || 'Failed to create item', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    // ========================================
    // XP & Events
    // ========================================
    
    async grantXp() {
        const target = document.getElementById('devXpTarget')?.value;
        const amount = parseInt(document.getElementById('devXpAmount')?.value) || 0;
        
        if (!target) {
            this.showToast('Target character is required', 'error');
            return;
        }
        
        try {
            const response = await fetch(`${this.apiBase}/admin/dev/grant-xp`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAdminToken()}`
                },
                body: JSON.stringify({ character_name: target, amount })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showToast(`Granted ${amount} XP to ${target}`, 'success');
            } else {
                this.showToast(data.error || 'Failed to grant XP', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    async grantGold() {
        const target = document.getElementById('devXpTarget')?.value;
        const amount = parseInt(document.getElementById('devGoldAmount')?.value) || 0;
        
        if (!target) {
            this.showToast('Target character is required', 'error');
            return;
        }
        
        try {
            const response = await fetch(`${this.apiBase}/admin/dev/grant-gold`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAdminToken()}`
                },
                body: JSON.stringify({ character_name: target, amount })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showToast(`Granted ${amount} gold to ${target}`, 'success');
            } else {
                this.showToast(data.error || 'Failed to grant gold', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    async forceLevelUp() {
        const target = document.getElementById('devXpTarget')?.value;
        
        if (!target) {
            this.showToast('Target character is required', 'error');
            return;
        }
        
        try {
            const response = await fetch(`${this.apiBase}/admin/dev/force-level-up`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAdminToken()}`
                },
                body: JSON.stringify({ character_name: target })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showToast(`${target} leveled up to ${data.new_level}`, 'success');
            } else {
                this.showToast(data.error || 'Failed to level up', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    async triggerEvent() {
        const eventType = document.getElementById('devEventType')?.value;
        const customName = document.getElementById('devCustomEvent')?.value;
        const duration = parseInt(document.getElementById('devEventDuration')?.value) || 60;
        
        try {
            const response = await fetch(`${this.apiBase}/admin/dev/trigger-event`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAdminToken()}`
                },
                body: JSON.stringify({
                    event_type: eventType,
                    custom_name: customName,
                    duration_minutes: duration
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showToast(`Event "${eventType}" triggered for ${duration} minutes`, 'success');
            } else {
                this.showToast(data.error || 'Failed to trigger event', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    async stopEvent() {
        try {
            const response = await fetch(`${this.apiBase}/admin/dev/stop-event`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAdminToken()}`
                }
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showToast('Current event stopped', 'success');
            } else {
                this.showToast(data.error || 'No active event to stop', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    // ========================================
    // World Debug
    // ========================================
    
    async loadZoneData() {
        const zoneId = document.getElementById('devZoneId')?.value;
        
        if (!zoneId) {
            this.showToast('Zone ID is required', 'error');
            return;
        }
        
        try {
            const response = await fetch(`${this.apiBase}/game/world/${zoneId}`, {
                headers: {
                    'Authorization': `Bearer ${this.getAdminToken()}`
                }
            });
            
            const data = await response.json();
            
            if (data.zone) {
                const infoEl = document.getElementById('devZoneInfo');
                if (infoEl) {
                    infoEl.innerHTML = `<pre>${JSON.stringify({
                        id: data.zone.zone_id,
                        name: data.zone.name,
                        level_range: data.zone.level_range,
                        monsters: data.entities?.filter(e => e.type === 'monster').length || 0,
                        npcs: data.npcs?.length || 0,
                        width: data.zone.width,
                        height: data.zone.height
                    }, null, 2)}</pre>`;
                }
                this.showToast(`Zone "${data.zone.name}" loaded`, 'success');
            } else {
                this.showToast('Zone not found', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    async teleportPlayer() {
        const target = document.getElementById('devTeleportTarget')?.value;
        const zoneId = document.getElementById('devZoneId')?.value;
        const x = parseFloat(document.getElementById('devSpawnX')?.value) || 50;
        const y = parseFloat(document.getElementById('devSpawnY')?.value) || 50;
        
        if (!target) {
            this.showToast('Target character is required', 'error');
            return;
        }
        
        if (!zoneId) {
            this.showToast('Zone ID is required', 'error');
            return;
        }
        
        try {
            const response = await fetch(`${this.apiBase}/admin/dev/teleport`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAdminToken()}`
                },
                body: JSON.stringify({ character_name: target, zone_id: zoneId, x, y })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showToast(`Teleported ${target} to ${zoneId}`, 'success');
            } else {
                this.showToast(data.error || 'Failed to teleport', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    async spawnMonster() {
        const zoneId = document.getElementById('devZoneId')?.value;
        const x = parseFloat(document.getElementById('devSpawnX')?.value) || 50;
        const y = parseFloat(document.getElementById('devSpawnY')?.value) || 50;
        const monsterType = 'test_monster';
        
        if (!zoneId) {
            this.showToast('Zone ID is required', 'error');
            return;
        }
        
        try {
            const response = await fetch(`${this.apiBase}/admin/dev/spawn-monster`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAdminToken()}`
                },
                body: JSON.stringify({ zone_id: zoneId, x, y, monster_type: monsterType })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showToast(`Spawned ${monsterType} at (${x}, ${y})`, 'success');
            } else {
                this.showToast(data.error || 'Failed to spawn monster', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    // ========================================
    // Test Login
    // ========================================
    
    async testLogin() {
        const username = document.getElementById('devTestUsername')?.value;
        const charName = document.getElementById('devTestChar')?.value;
        
        if (!username) {
            this.showToast('Username is required', 'error');
            return;
        }
        
        try {
            const response = await fetch(`${this.apiBase}/admin/dev/test-login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAdminToken()}`
                },
                body: JSON.stringify({ username, character_name: charName })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.currentTestPlayer = { username, character: charName, token: data.token };
                document.getElementById('devTestLoginInfo').innerHTML = `
                    <pre style="color: #27ae60;">Test Mode Active
====================
Username: ${username}
Character: ${charName || 'Any'}
Token: ${data.token?.substring(0, 20)}...
                    </pre>
                `;
                document.getElementById('devExitTestBtn').style.display = '';
                this.showToast(`Now testing as ${username}`, 'success');
                
                // Open game in test mode
                window.open(`/game?test_token=${data.token}`, '_blank');
            } else {
                this.showToast(data.error || 'Failed to enter test mode', 'error');
            }
        } catch (e) {
            this.showToast('Network error: ' + e.message, 'error');
        }
    }
    
    exitTestMode() {
        this.currentTestPlayer = null;
        document.getElementById('devTestLoginInfo').innerHTML = `
            <pre>Not currently logged in as any player.</pre>
        `;
        document.getElementById('devExitTestBtn').style.display = 'none';
        this.showToast('Exited test mode', 'info');
    }
    
    // ========================================
    // Utilities
    // ========================================
    
    getAdminToken() {
        return localStorage.getItem('admin_token') || '';
    }
    
    showToast(message, type = 'info') {
        if (window.AdminToast) {
            AdminToast.show(message, type);
        } else {
            alert(message);
        }
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    window.DevTools = new DevTools();
});
