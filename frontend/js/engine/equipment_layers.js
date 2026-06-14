/**
 * Aethermoor - Equipment Layer Renderer
 *
 * Composites equipment slot overlays onto a base character canvas.
 * Layer order: cloak (behind) → base character → boots → chest →
 * gloves → weapon → shield → helm → amulet → ring.
 */

class EquipmentLayerRenderer {
    constructor(spriteGenerator) {
        this.gen = spriteGenerator || window.SpriteGenerator;
    }

    /**
     * Composite equipment layers onto a base character canvas.
     * @param {HTMLCanvasElement} baseCanvas - Output of SpriteGenerator.generateCharacter()
     * @param {Object} slots - Map of slot name → {tier, colors, type}
     *   Valid keys: helm, chest, gloves, boots, weapon, weapon_main, weapon_off,
     *               shield, cloak, amulet, ring
     * @returns {HTMLCanvasElement} New composited canvas
     */
    composite(baseCanvas, slots) {
        if (!slots || Object.keys(slots).length === 0) return baseCanvas;

        const canvas = this.gen.createCanvas(baseCanvas.width, baseCanvas.height);
        const ctx = canvas.getContext('2d');

        // Cloak first (behind character body)
        const cloakData = slots.cloak || slots.back;
        if (cloakData) {
            const layer = this.gen.generateEquipmentLayer('cloak', cloakData.tier || 1, cloakData.colors || {});
            ctx.globalAlpha = 0.85;
            ctx.drawImage(layer, 0, 0, canvas.width, canvas.height);
            ctx.globalAlpha = 1;
        }

        // Base character
        ctx.drawImage(baseCanvas, 0, 0);

        // Equipment layers on top (order matters for correct Z)
        const SLOT_ORDER = ['boots', 'chest', 'gloves', 'weapon_main', 'weapon', 'weapon_off', 'shield', 'helm', 'amulet', 'ring'];
        for (const slotName of SLOT_ORDER) {
            const slotData = slots[slotName];
            if (!slotData) continue;
            const layer = this.gen.generateEquipmentLayer(slotName, slotData.tier || 1, slotData.colors || {});
            ctx.drawImage(layer, 0, 0, canvas.width, canvas.height);
        }

        return canvas;
    }

    /**
     * Generate a fully-equipped character sprite from a character object.
     * @param {Object} character - { classType, colors, direction, animation, frame, equipment }
     * @returns {HTMLCanvasElement}
     */
    compositeFromCharacter(character) {
        const base = this.gen.generateCharacter(
            character.classType || 'warrior',
            character.colors    || {},
            character.direction || 0,
            character.animation || 'idle',
            character.frame     || 0
        );
        return this.composite(base, character.equipment || {});
    }

    /**
     * Helper: build a slot descriptor from an inventory item row.
     * @param {Object} item - { equip_slot, rarity, colors }
     * @returns {{ tier, colors }}
     */
    static slotFromItem(item) {
        const rarityTier = { common: 1, magic: 2, rare: 3, unique: 4, legendary: 5 };
        return {
            tier: rarityTier[(item.rarity || 'common').toLowerCase()] || 1,
            colors: item.colors || {},
        };
    }

    /**
     * Build a full equipment slots map from an equipped-items list.
     * @param {Array} equippedItems - Array of item rows with equip_slot set
     * @returns {Object} slots map
     */
    static slotsFromEquipped(equippedItems) {
        const slots = {};
        const slotAliases = {
            head: 'helm', body: 'chest', hands: 'gloves', feet: 'boots',
            main_hand: 'weapon_main', off_hand: 'weapon_off',
            neck: 'amulet', back: 'cloak', finger: 'ring',
        };
        for (const item of equippedItems) {
            const raw  = (item.equip_slot || '').toLowerCase();
            const slot = slotAliases[raw] || raw;
            if (slot) {
                slots[slot] = EquipmentLayerRenderer.slotFromItem(item);
            }
        }
        return slots;
    }
}

window.EquipmentLayerRenderer = new EquipmentLayerRenderer();
