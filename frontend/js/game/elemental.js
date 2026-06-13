/** Aethermoor - Elemental Damage Display */
class ElementalDisplay {
    constructor() {
        this.elements = {
            fire: { name: 'Fire', icon: '🔥', color: '#e74c3c' },
            cold: { name: 'Cold', icon: '❄', color: '#3498db' },
            lightning: { name: 'Lightning', icon: '⚡', color: '#f1c40f' },
            poison: { name: 'Poison', icon: '☠', color: '#2ecc71' },
            shadow: { name: 'Shadow', icon: '🌑', color: '#8e44ad' },
            physical: { name: 'Physical', icon: '⚔', color: '#b0b0b0' },
            holy: { name: 'Holy', icon: '✦', color: '#ffd700' }
        };
        this.hoveredMonster = null;
    }
    getEffectiveness(resistance) {
        if (resistance >= 75) return { text: 'Immune', color: '#808080' };
        if (resistance >= 50) return { text: 'Resistant', color: '#3498db' };
        if (resistance <= -50) return { text: 'Super Effective', color: '#e74c3c' };
        if (resistance <= -25) return { text: 'Weak', color: '#f39c12' };
        return { text: 'Normal', color: '#e0d0f0' };
    }
    renderResistanceTooltip(element, resistance, x, y) {
        if (!window.TooltipManager) return;
        const eff = this.getEffectiveness(resistance);
        const el = this.elements[element];
        if (!el) return;
        window.TooltipManager.showCustom(`
            <div style="color:${el.color}">${el.icon} ${el.name}</div>
            <div>Resistance: ${resistance}%</div>
            <div style="color:${eff.color}">${eff.text}</div>
        `, x, y);
    }
    renderElementIcon(element, size = 16) {
        const el = this.elements[element];
        if (!el) return '';
        return `<span style="color:${el.color}; font-size:${size}px" title="${el.name}">${el.icon}</span>`;
    }
}
window.ElementalDisplay = new ElementalDisplay();
