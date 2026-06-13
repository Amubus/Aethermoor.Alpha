/**
 * Aethermoor Admin Panel - Realm Control
 * 
 * Controls game world zones, NPCs, spawns, and server stability.
 */

(function() {
    'use strict';

    let realmData = {
        zones: [],
        global_settings: {}
    };

    function init() {
        setupEventListeners();
        loadRealmStatus();
    }

    function setupEventListeners() {
        document.getElementById('refreshRealmStatus')?.addEventListener('click', loadRealmStatus);
        document.getElementById('startAllZones')?.addEventListener('click', () => startAllZones(false));
        document.getElementById('startZonesSequential')?.addEventListener('click', () => startAllZones(true));
        document.getElementById('stopAllZones')?.addEventListener('click', stopAllZones);
        document.getElementById('realmGlobalSettings')?.addEventListener('submit', saveGlobalSettings);
    }

    async function loadRealmStatus() {
        try {
            const data = await window.adminApi('/realm/status');
            
            if (!data || !data.success) {
                throw new Error(data?.error || 'Failed to load realm status');
            }
            
            realmData.zones = data.zones || [];
            realmData.global_settings = data.global_settings || {};
            
            document.getElementById('realmStatusText').textContent = data.realm_status === 'online' ? 'Online' : 'Offline';
            const statusIndicator = document.querySelector('.status-indicator');
            if (statusIndicator) {
                statusIndicator.className = `status-indicator ${data.realm_status === 'online' ? 'online' : 'offline'}`;
            }

            document.getElementById('globalSpawnRate').value = realmData.global_settings.global_spawn_rate || 1.0;
            document.getElementById('globalLootMultiplier').value = realmData.global_settings.global_loot_multiplier || 1.0;
            document.getElementById('npcEnabled').value = realmData.global_settings.npc_enabled ? 'true' : 'false';
            document.getElementById('eventsEnabled').value = realmData.global_settings.event_enabled ? 'true' : 'false';

            renderZoneList();
            logMessage(`Loaded ${realmData.zones.length} zones`);
        } catch (error) {
            console.error('Failed to load realm status:', error);
            showToast('error', 'Error', error.message || 'Failed to load realm status. Check console for details.');
        }
    }

    function renderZoneList() {
        const container = document.getElementById('zoneListContainer');
        if (!container) return;

        if (realmData.zones.length === 0) {
            container.innerHTML = '<p class="text-muted">No zones configured.</p>';
            return;
        }

        const html = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Zone</th>
                        <th>Theme</th>
                        <th>Level</th>
                        <th>Density</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${realmData.zones.map(zone => `
                        <tr>
                            <td>${escapeHtml(zone.zone_name)}</td>
                            <td><span class="badge badge-info">${escapeHtml(zone.theme)}</span></td>
                            <td>${zone.level_range}</td>
                            <td>${zone.monster_density}x</td>
                            <td>
                                <span class="badge ${zone.status === 'active' ? 'badge-success' : 'badge-secondary'}">
                                    ${zone.status || 'inactive'}
                                </span>
                            </td>
                            <td class="actions-cell">
                                <button class="btn btn-xs btn-success" onclick="window.RealmControl.startZone('${zone.zone_id}')" title="Start Zone">
                                    <i class="fas fa-play"></i>
                                </button>
                                <button class="btn btn-xs btn-warning" onclick="window.RealmControl.stopZone('${zone.zone_id}')" title="Stop Zone">
                                    <i class="fas fa-stop"></i>
                                </button>
                                <button class="btn btn-xs btn-secondary" onclick="window.RealmControl.zoneSettings('${zone.zone_id}')" title="Zone Settings">
                                    <i class="fas fa-cog"></i>
                                </button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        container.innerHTML = html;
    }

    async function startAllZones(sequential = false) {
        const delay = parseFloat(document.getElementById('sequentialDelay')?.value) || 1.0;

        logMessage(`Starting all zones (${sequential ? 'sequential' : 'parallel'}, delay: ${delay}s)...`);

        try {
            const data = await window.adminApi('/realm/start-all', {
                method: 'POST',
                body: JSON.stringify({ sequential, delay })
            });

            if (data.success) {
                logMessage(data.message);
                showToast('success', 'Zones Starting', data.message);

                if (sequential && data.zones) {
                    for (const zone of data.zones) {
                        await new Promise(resolve => setTimeout(resolve, delay * 1000));
                        logMessage(`Started zone ${zone.order}/${data.zones.length}: ${zone.zone_name}`);
                    }
                }

                logMessage('All zones started successfully!');
                await loadRealmStatus();
            }
        } catch (error) {
            logMessage(`Error: ${error.message}`);
            showToast('error', 'Start Failed', error.message);
        }
    }

    async function stopAllZones() {
        if (!await window.confirmAction('Stop all active zones? This will remove all monsters and NPCs.')) {
            return;
        }

        logMessage('Stopping all zones...');

        try {
            const data = await window.adminApi('/realm/stop-all', { method: 'POST' });

            if (data.success) {
                logMessage(data.message);
                showToast('success', 'Zones Stopped', data.message);
                await loadRealmStatus();
            }
        } catch (error) {
            logMessage(`Error: ${error.message}`);
            showToast('error', 'Stop Failed', error.message);
        }
    }

    async function startZone(zoneId) {
        logMessage(`Starting zone: ${zoneId}...`);

        try {
            const data = await window.adminApi(`/realm/zone/${zoneId}/start`, {
                method: 'POST',
                body: JSON.stringify({
                    load_npcs: true,
                    load_spawns: true,
                    load_dungeons: true
                })
            });

            if (data.success) {
                logMessage(data.message);
                showToast('success', 'Zone Started', data.message);
                await loadRealmStatus();
            }
        } catch (error) {
            logMessage(`Error: ${error.message}`);
            showToast('error', 'Start Failed', error.message);
        }
    }

    async function stopZone(zoneId) {
        if (!await window.confirmAction('Stop this zone? Monsters and NPCs will be removed.')) {
            return;
        }

        logMessage(`Stopping zone: ${zoneId}...`);

        try {
            const data = await window.adminApi(`/realm/zone/${zoneId}/stop`, { method: 'POST' });

            if (data.success) {
                logMessage(data.message);
                showToast('success', 'Zone Stopped', data.message);
                await loadRealmStatus();
            }
        } catch (error) {
            logMessage(`Error: ${error.message}`);
            showToast('error', 'Stop Failed', error.message);
        }
    }

    async function zoneSettings(zoneId) {
        try {
            const data = await window.adminApi(`/realm/zone/${zoneId}/settings`);

            const content = `
                <form id="zoneSettingsForm">
                    <div class="form-group">
                        <label>Zone: ${escapeHtml(data.zone_name)}</label>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Monster Density</label>
                            <input type="number" id="zsDensity" step="0.1" min="0" max="5" value="${data.settings.monster_density || 1.0}">
                        </div>
                        <div class="form-group">
                            <label>Respawn Time (sec)</label>
                            <input type="number" id="zsRespawn" step="5" min="5" max="600" value="${data.settings.monster_respawn_time || 30}">
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Elite Spawn Chance</label>
                            <input type="number" id="zsEliteChance" step="0.01" min="0" max="1" value="${data.settings.elite_spawn_chance || 0.05}">
                        </div>
                        <div class="form-group">
                            <label>Loot Multiplier</label>
                            <input type="number" id="zsLootMult" step="0.1" min="0" max="10" value="${data.settings.loot_quantity_multiplier || 1.0}">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Loot Quality Shift</label>
                        <input type="number" id="zsLootShift" step="1" min="-3" max="3" value="${data.settings.loot_quality_shift || 0}">
                        <small>Shift rarity tier (-3 to +3)</small>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save</button>
                        <button type="button" class="btn btn-secondary" onclick="window.AdminModal.close()">Cancel</button>
                    </div>
                </form>
            `;

            if (window.AdminModal) {
                window.AdminModal.open({
                    title: `Zone Settings: ${data.zone_name}`,
                    content,
                    footer: null
                });

                document.getElementById('zoneSettingsForm').addEventListener('submit', async (e) => {
                    e.preventDefault();
                    try {
                        await window.adminApi(`/realm/zone/${zoneId}/settings`, {
                            method: 'PUT',
                            body: JSON.stringify({
                                monster_density: parseFloat(document.getElementById('zsDensity').value),
                                monster_respawn_time: parseInt(document.getElementById('zsRespawn').value),
                                elite_spawn_chance: parseFloat(document.getElementById('zsEliteChance').value),
                                loot_quantity_multiplier: parseFloat(document.getElementById('zsLootMult').value),
                                loot_quality_shift: parseInt(document.getElementById('zsLootShift').value),
                            })
                        });
                        showToast('success', 'Settings Saved', 'Zone settings updated.');
                        window.AdminModal.close();
                    } catch (error) {
                        showToast('error', 'Save Failed', error.message);
                    }
                });
            }
        } catch (error) {
            showToast('error', 'Error', 'Failed to load zone settings.');
        }
    }

    async function saveGlobalSettings(e) {
        e.preventDefault();

        const settings = {
            global_spawn_rate: parseFloat(document.getElementById('globalSpawnRate').value),
            global_loot_multiplier: parseFloat(document.getElementById('globalLootMultiplier').value),
            npc_enabled: document.getElementById('npcEnabled').value === 'true',
            event_enabled: document.getElementById('eventsEnabled').value === 'true',
        };

        try {
            const data = await window.adminApi('/realm/settings', {
                method: 'PUT',
                body: JSON.stringify(settings)
            });

            if (data.success) {
                showToast('success', 'Settings Saved', 'Global realm settings updated.');
                logMessage('Global settings updated');
            }
        } catch (error) {
            showToast('error', 'Save Failed', error.message);
        }
    }

    function logMessage(message) {
        const logEl = document.getElementById('realmStartupLog');
        if (!logEl) return;

        const pre = logEl.querySelector('pre');
        if (pre) {
            const timestamp = new Date().toLocaleTimeString();
            pre.textContent += `\n[${timestamp}] ${message}`;
            logEl.scrollTop = logEl.scrollHeight;
        }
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

    window.RealmControl = {
        init,
        startZone,
        stopZone,
        zoneSettings,
        startAllZones,
        stopAllZones,
    };
})();
