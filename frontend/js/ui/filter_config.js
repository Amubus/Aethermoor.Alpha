/** Aethermoor - Filter Configuration UI */
class FilterConfigUI {
    constructor() { this.filter = window.LootFilter; }
    init() { this.render(); }
    render() {
        const el = document.getElementById('filter-config-content');
        if (!el) return;
        const f = this.filter;
        el.innerHTML = `
            <div class="setting-group"><h4>Preset</h4>
                <select onchange="window.FilterConfigUI.setPreset(this.value)">
                    ${Object.entries(f.presets).map(([k,v]) => `<option value="${k}" ${f.activePreset===k?'selected':''}>${v.name}</option>`).join('')}
                </select>
            </div>
            <div class="setting-group"><h4>Rarity Rules</h4>
                ${['common','magic','rare','unique','legendary'].map(r => `
                    <div class="setting-row"><label style="text-transform:capitalize;color:${f.getRarityColor?.(r) || '#fff'}">${r}</label>
                    <select onchange="window.FilterConfigUI.setRule('${r}',this.value)">
                        <option value="show" ${f.rules[r]==='show'?'selected':''}>Show</option>
                        <option value="beam" ${f.rules[r]==='beam'?'selected':''}>Beam</option>
                        <option value="glow" ${f.rules[r]==='glow'?'selected':''}>Glow</option>
                        <option value="hide" ${f.rules[r]==='hide'?'selected':''}>Hide</option>
                    </select></div>
                `).join('')}
            </div>
            <div class="setting-group"><h4>Auto-Pickup Rarities</h4>
                ${['common','magic','rare','unique','legendary'].map(r => `
                    <label style="display:flex;align-items:center;gap:0.5rem;padding:0.25rem 0;font-size:0.85rem;">
                        <input type="checkbox" ${f.autoPickupRarities.includes(r)?'checked':''} onchange="window.FilterConfigUI.toggleAutoPickup('${r}')">
                        <span style="text-transform:capitalize">${r}</span>
                    </label>
                `).join('')}
            </div>
            <div class="setting-group"><h4>Value Threshold</h4>
                <div class="setting-row"><label>Min value to beam</label><input type="number" value="${f.valueThreshold}" onchange="window.FilterConfigUI.setValueThreshold(this.value)" style="width:80px"></div>
            </div>
            <div class="setting-group"><h4>Import/Export</h4>
                <button class="btn btn-sm btn-outline" onclick="window.FilterConfigUI.export()">Export Config</button>
                <button class="btn btn-sm btn-outline" onclick="window.FilterConfigUI.importConfig()">Import Config</button>
            </div>
        `;
    }
    setPreset(name) { this.filter.setPreset(name); this.render(); }
    setRule(rarity, action) { this.filter.rules[rarity] = action; this.filter.saveConfig(); }
    toggleAutoPickup(rarity) {
        const idx = this.filter.autoPickupRarities.indexOf(rarity);
        if (idx >= 0) this.filter.autoPickupRarities.splice(idx, 1);
        else this.filter.autoPickupRarities.push(rarity);
        this.filter.saveConfig();
    }
    setValueThreshold(val) { this.filter.valueThreshold = parseInt(val) || 0; this.filter.saveConfig(); }
    export() {
        const config = this.filter.exportConfig();
        if (window.showDialog) window.showDialog.alert('Filter Config', `<textarea readonly style="width:100%;height:200px;background:#2a1540;color:#e0d0f0;border:1px solid #4a0e4e;border-radius:4px">${config}</textarea>`);
    }
    importConfig() {
        window.showDialog.prompt('Paste filter config JSON:').then(json => {
            if (json && this.filter.importConfig(json)) {
                this.render();
                if (window.showNotification) window.showNotification('Config imported!', 'success');
            }
        });
    }
}
window.FilterConfigUI = new FilterConfigUI();
