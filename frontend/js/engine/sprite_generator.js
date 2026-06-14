/**
 * Aethermoor - Procedural Sprite Generator
 * 
 * Generates game sprites programmatically using HTML5 Canvas.
 * Creates character, monster, item, and tile sprites on-demand.
 * All sprites are generated client-side and cached for performance.
 */

class SpriteGenerator {
    constructor() {
        this.cache = new Map();
        this.defaultSize = 32;
        this.characterColors = {
            skin: ['#f5d0a9', '#d4a574', '#8d5524', '#5c3a21', '#3b2417'],
            hair: ['#090806', '#2c222b', '#71635a', '#b7a69e', '#d6c4c2', '#cabfb1', '#e8d7c7', '#c28569'],
            armor: ['#4a4a4a', '#6b6b6b', '#8b8b8b', '#3d3d5c', '#4a4a6b', '#5c5c7a', '#6b6b8b', '#8b4513', '#654321', '#8b0000', '#2f4f4f', '#228b22'],
            weapon: ['#c0c0c0', '#ffd700', '#b8860b', '#cd853f', '#4169e1', '#dc143c', '#808080']
        };
    }

    /**
     * Generate a sprite key for caching
     */
    getKey(type, subtype, colors, options = {}) {
        return `${type}_${subtype}_${JSON.stringify(colors)}_${JSON.stringify(options)}`;
    }

    /**
     * Create a canvas element
     */
    createCanvas(width, height) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return canvas;
    }

    /**
     * Draw a pixel art character sprite
     */
    generateCharacter(classType, colors = {}, direction = 0, animation = 'idle', frame = 0) {
        const key = this.getKey('character', classType, colors, { direction, animation, frame });
        
        if (this.cache.has(key)) {
            return this.cache.get(key);
        }

        const size = 32;
        const canvas = this.createCanvas(size, size * 1.5);
        const ctx = canvas.getContext('2d');
        
        const skinColor = colors.skin || this.characterColors.skin[0];
        const hairColor = colors.hair || this.characterColors.hair[0];
        const armorColor = colors.armor || this.characterColors.armor[0];
        const weaponColor = colors.weapon || this.characterColors.weapon[0];
        
        // Body proportions
        const headSize = 8;
        const bodyHeight = 12;
        const legHeight = 10;
        
        const centerX = size / 2;
        const headY = 4;
        const bodyY = headY + headSize;
        const legY = bodyY + bodyHeight;
        
        // Animation offsets
        const bobOffset = animation === 'walk' ? Math.sin(frame * 0.5) * 2 : 0;
        const armSwing = animation === 'walk' ? Math.sin(frame * 0.5) * 3 : 0;
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(centerX, size * 1.5 - 2, 10, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Legs
        ctx.fillStyle = '#2a2a3a';
        const legSpread = animation === 'walk' ? Math.sin(frame * 0.5) * 3 : 0;
        ctx.fillRect(centerX - 4 - legSpread, legY + bobOffset, 3, legHeight);
        ctx.fillRect(centerX + 1 + legSpread, legY + bobOffset, 3, legHeight);
        
        // Body/Armor
        ctx.fillStyle = armorColor;
        ctx.fillRect(centerX - 6, bodyY + bobOffset, 12, bodyHeight);
        
        // Armor detail
        ctx.fillStyle = this.lightenColor(armorColor, 20);
        ctx.fillRect(centerX - 5, bodyY + 2 + bobOffset, 10, 2);
        ctx.fillRect(centerX - 2, bodyY + bobOffset, 4, bodyHeight);
        
        // Arms
        ctx.fillStyle = skinColor;
        ctx.fillRect(centerX - 9, bodyY + 2 + bobOffset + armSwing, 3, 8);
        ctx.fillRect(centerX + 6, bodyY + 2 + bobOffset - armSwing, 3, 8);
        
        // Weapon
        ctx.fillStyle = weaponColor;
        ctx.fillRect(centerX + 8, bodyY - 2 + bobOffset, 2, 14);
        ctx.fillStyle = this.lightenColor(weaponColor, 30);
        ctx.fillRect(centerX + 8, bodyY - 2 + bobOffset, 2, 2);
        
        // Head
        ctx.fillStyle = skinColor;
        ctx.fillRect(centerX - headSize/2, headY + bobOffset, headSize, headSize);
        
        // Hair
        ctx.fillStyle = hairColor;
        ctx.fillRect(centerX - headSize/2, headY - 1 + bobOffset, headSize, 3);
        if (direction === 0 || direction === 4) {
            // Front/Back hair
            ctx.fillRect(centerX - headSize/2 - 1, headY + bobOffset, 1, 2);
            ctx.fillRect(centerX + headSize/2, headY + bobOffset, 1, 2);
        }
        
        // Eyes
        ctx.fillStyle = '#000';
        if (direction !== 4) { // Not facing away
            ctx.fillRect(centerX - 2, headY + 3 + bobOffset, 1, 2);
            ctx.fillRect(centerX + 1, headY + 3 + bobOffset, 1, 2);
        }
        
        // Class-specific decorations
        this.drawClassDecoration(ctx, classType, centerX, bodyY, armorColor, bobOffset);
        
        const dataUrl = canvas.toDataURL('image/png');
        this.cache.set(key, dataUrl);
        
        return dataUrl;
    }

    /**
     * Draw class-specific armor decorations
     */
    drawClassDecoration(ctx, classType, centerX, bodyY, armorColor, bobOffset) {
        ctx.fillStyle = this.lightenColor(armorColor, 40);
        
        switch(classType) {
            case 'warrior':
                // Shoulder pads
                ctx.fillRect(centerX - 8, bodyY - 1 + bobOffset, 3, 3);
                ctx.fillRect(centerX + 5, bodyY - 1 + bobOffset, 3, 3);
                break;
            case 'mage':
                // Robe trim
                ctx.fillStyle = '#9b59b6';
                ctx.fillRect(centerX - 6, bodyY + 8 + bobOffset, 12, 2);
                break;
            case 'rogue':
                // Hood
                ctx.fillStyle = '#2c3e50';
                ctx.fillRect(centerX - 5, bodyY - 4 + bobOffset, 10, 3);
                break;
            case 'ranger':
                // Quiver hint
                ctx.fillStyle = '#8b4513';
                ctx.fillRect(centerX + 7, bodyY + bobOffset, 3, 6);
                break;
            case 'paladin':
                // Holy symbol
                ctx.fillStyle = '#f1c40f';
                ctx.fillRect(centerX - 1, bodyY + 2 + bobOffset, 2, 6);
                break;
            case 'necromancer':
                // Skull emblem
                ctx.fillStyle = '#ecf0f1';
                ctx.fillRect(centerX - 2, bodyY + 3 + bobOffset, 4, 4);
                break;
            case 'druid':
                // Leaf pattern
                ctx.fillStyle = '#27ae60';
                ctx.fillRect(centerX - 4, bodyY + 1 + bobOffset, 2, 2);
                ctx.fillRect(centerX + 2, bodyY + 1 + bobOffset, 2, 2);
                break;
            case 'monk':
                // Headband
                ctx.fillStyle = '#e74c3c';
                ctx.fillRect(centerX - 4, bodyY - 2 + bobOffset, 8, 1);
                break;
        }
    }

    /**
     * Generate a monster sprite
     */
    generateMonster(monsterType, tier = 'normal', colors = {}) {
        const key = this.getKey('monster', monsterType, colors, { tier });
        
        if (this.cache.has(key)) {
            return this.cache.get(key);
        }

        const size = 32;
        const canvas = this.createCanvas(size, size * 1.5);
        const ctx = canvas.getContext('2d');
        
        const bodyColor = colors.body || this.getMonsterColor(monsterType);
        const accentColor = colors.accent || this.lightenColor(bodyColor, 30);
        
        const centerX = size / 2;
        const centerY = size * 0.75;
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(centerX, size * 1.5 - 2, 12, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw based on monster type
        switch(monsterType) {
            case 'slime':
                this.drawSlime(ctx, centerX, centerY, bodyColor, accentColor, tier);
                break;
            case 'skeleton':
                this.drawSkeleton(ctx, centerX, centerY, bodyColor, accentColor, tier);
                break;
            case 'demon':
                this.drawDemon(ctx, centerX, centerY, bodyColor, accentColor, tier);
                break;
            case 'dragon':
                this.drawDragon(ctx, centerX, centerY, bodyColor, accentColor, tier);
                break;
            case 'undead':
                this.drawUndead(ctx, centerX, centerY, bodyColor, accentColor, tier);
                break;
            case 'elemental':
                this.drawElemental(ctx, centerX, centerY, bodyColor, accentColor, tier);
                break;
            case 'beast':
                this.drawBeast(ctx, centerX, centerY, bodyColor, accentColor, tier);
                break;
            case 'insect':
                this.drawInsect(ctx, centerX, centerY, bodyColor, accentColor, tier);
                break;
            default:
                this.drawGenericMonster(ctx, centerX, centerY, bodyColor, accentColor, tier);
        }
        
        // Add tier indicator
        if (tier === 'elite') {
            ctx.fillStyle = '#f39c12';
            ctx.fillRect(centerX - 12, 2, 24, 3);
        } else if (tier === 'boss') {
            ctx.fillStyle = '#e74c3c';
            ctx.beginPath();
            ctx.moveTo(centerX, 0);
            ctx.lineTo(centerX - 5, 5);
            ctx.lineTo(centerX + 5, 5);
            ctx.closePath();
            ctx.fill();
        }
        
        const dataUrl = canvas.toDataURL('image/png');
        this.cache.set(key, dataUrl);
        
        return dataUrl;
    }

    getMonsterColor(type) {
        const colors = {
            slime: '#27ae60',
            skeleton: '#bdc3c7',
            demon: '#c0392b',
            dragon: '#8e44ad',
            undead: '#7f8c8d',
            elemental: '#3498db',
            beast: '#d35400',
            insect: '#9b59b6',
            default: '#34495e'
        };
        return colors[type] || colors.default;
    }

    drawSlime(ctx, x, y, bodyColor, accentColor, tier) {
        const bounce = tier === 'boss' ? 8 : 4;
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.ellipse(x, y + bounce, 14, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Shine
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.ellipse(x - 4, y - 2 + bounce, 4, 3, -0.3, 0, Math.PI * 2);
        ctx.fill();
        
        // Eyes
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 6, y - 2 + bounce, 4, 4);
        ctx.fillRect(x + 2, y - 2 + bounce, 4, 4);
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 5, y - 1 + bounce, 2, 2);
        ctx.fillRect(x + 3, y - 1 + bounce, 2, 2);
    }

    drawSkeleton(ctx, x, y, bodyColor, accentColor, tier) {
        ctx.fillStyle = bodyColor;
        // Skull
        ctx.fillRect(x - 5, y - 12, 10, 10);
        ctx.fillRect(x - 6, y - 8, 12, 6);
        // Eye sockets
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 4, y - 10, 3, 3);
        ctx.fillRect(x + 1, y - 10, 3, 3);
        // Ribcage
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 4, y - 2, 8, 10);
        ctx.fillStyle = '#000';
        for (let i = 0; i < 3; i++) {
            ctx.fillRect(x - 3, y + i * 3, 6, 1);
        }
        // Arms
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 10, y, 4, 8);
        ctx.fillRect(x + 6, y, 4, 8);
    }

    drawDemon(ctx, x, y, bodyColor, accentColor, tier) {
        ctx.fillStyle = bodyColor;
        // Body
        ctx.fillRect(x - 8, y - 8, 16, 18);
        // Horns
        ctx.fillRect(x - 10, y - 14, 4, 8);
        ctx.fillRect(x + 6, y - 14, 4, 8);
        ctx.fillStyle = accentColor;
        ctx.fillRect(x - 10, y - 14, 4, 2);
        ctx.fillRect(x + 6, y - 14, 4, 2);
        // Face
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 5, y - 6, 3, 3);
        ctx.fillRect(x + 2, y - 6, 3, 3);
        ctx.fillRect(x - 3, y, 6, 2);
        // Wings (boss only)
        if (tier === 'boss') {
            ctx.fillStyle = accentColor;
            ctx.fillRect(x - 18, y - 10, 10, 14);
            ctx.fillRect(x + 8, y - 10, 10, 14);
        }
    }

    drawDragon(ctx, x, y, bodyColor, accentColor, tier) {
        ctx.fillStyle = bodyColor;
        // Body
        ctx.fillRect(x - 10, y - 6, 20, 14);
        // Head
        ctx.fillRect(x - 6, y - 14, 12, 10);
        // Snout
        ctx.fillRect(x - 3, y - 10, 6, 4);
        // Wings
        ctx.fillStyle = accentColor;
        ctx.fillRect(x - 16, y - 12, 8, 12);
        ctx.fillRect(x + 8, y - 12, 8, 12);
        // Eyes
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(x - 4, y - 12, 3, 3);
        ctx.fillRect(x + 1, y - 12, 3, 3);
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 3, y - 11, 1, 1);
        ctx.fillRect(x + 2, y - 11, 1, 1);
        // Tail
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 2, y + 8, 4, 10);
        ctx.fillRect(x - 6, y + 14, 8, 4);
    }

    drawUndead(ctx, x, y, bodyColor, accentColor, tier) {
        ctx.fillStyle = bodyColor;
        // Torn robes
        ctx.fillRect(x - 7, y - 6, 14, 16);
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(x - 7, y + 6, 14, 4);
        // Skull face
        ctx.fillStyle = '#ecf0f1';
        ctx.fillRect(x - 4, y - 12, 8, 8);
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 3, y - 10, 2, 3);
        ctx.fillRect(x + 1, y - 10, 2, 3);
        ctx.fillRect(x - 2, y - 5, 4, 1);
        // Glowing eyes
        ctx.fillStyle = tier === 'boss' ? '#e74c3c' : '#27ae60';
        ctx.fillRect(x - 3, y - 9, 2, 1);
        ctx.fillRect(x + 1, y - 9, 2, 1);
    }

    drawElemental(ctx, x, y, bodyColor, accentColor, tier) {
        // Ethereal body
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, 16);
        gradient.addColorStop(0, accentColor);
        gradient.addColorStop(1, bodyColor);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.fill();
        // Core
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y - 2, 4, 0, Math.PI * 2);
        ctx.fill();
        // Swirling particles
        ctx.fillStyle = accentColor;
        for (let i = 0; i < 4; i++) {
            const angle = (Date.now() / 500 + i * Math.PI / 2) % (Math.PI * 2);
            const px = x + Math.cos(angle) * 10;
            const py = y + Math.sin(angle) * 10;
            ctx.fillRect(px - 2, py - 2, 4, 4);
        }
    }

    drawBeast(ctx, x, y, bodyColor, accentColor, tier) {
        ctx.fillStyle = bodyColor;
        // Body
        ctx.fillRect(x - 10, y - 4, 20, 12);
        // Head
        ctx.fillRect(x - 14, y - 8, 8, 10);
        // Ears
        ctx.fillRect(x - 14, y - 12, 3, 5);
        ctx.fillRect(x - 7, y - 12, 3, 5);
        // Legs
        ctx.fillRect(x - 8, y + 8, 4, 8);
        ctx.fillRect(x + 4, y + 8, 4, 8);
        // Eyes
        ctx.fillStyle = tier === 'boss' ? '#e74c3c' : '#f1c40f';
        ctx.fillRect(x - 12, y - 6, 2, 2);
        ctx.fillRect(x - 9, y - 6, 2, 2);
    }

    drawInsect(ctx, x, y, bodyColor, accentColor, tier) {
        ctx.fillStyle = bodyColor;
        // Segmented body
        ctx.fillRect(x - 4, y - 8, 8, 6);
        ctx.fillRect(x - 6, y - 2, 12, 8);
        ctx.fillRect(x - 4, y + 6, 8, 6);
        // Head
        ctx.fillRect(x - 3, y - 12, 6, 5);
        // Mandibles
        ctx.fillStyle = accentColor;
        ctx.fillRect(x - 6, y - 10, 3, 3);
        ctx.fillRect(x + 3, y - 10, 3, 3);
        // Legs
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 10, y - 4, 4, 2);
        ctx.fillRect(x + 6, y - 4, 4, 2);
        ctx.fillRect(x - 10, y + 2, 4, 2);
        ctx.fillRect(x + 6, y + 2, 4, 2);
        // Antennae
        ctx.fillStyle = accentColor;
        ctx.fillRect(x - 2, y - 16, 1, 5);
        ctx.fillRect(x + 1, y - 16, 1, 5);
    }

    drawGenericMonster(ctx, x, y, bodyColor, accentColor, tier) {
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 8, y - 10, 16, 20);
        // Eyes
        ctx.fillStyle = tier === 'boss' ? '#e74c3c' : '#f1c40f';
        ctx.fillRect(x - 5, y - 6, 4, 4);
        ctx.fillRect(x + 1, y - 6, 4, 4);
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 4, y - 5, 2, 2);
        ctx.fillRect(x + 2, y - 5, 2, 2);
    }

    /**
     * Generate an item sprite
     */
    generateItem(itemType, rarity = 'common', colors = {}) {
        const key = this.getKey('item', itemType, colors, { rarity });
        
        if (this.cache.has(key)) {
            return this.cache.get(key);
        }

        const size = 24;
        const canvas = this.createCanvas(size, size);
        const ctx = canvas.getContext('2d');
        
        const baseColor = colors.base || '#888';
        const rarityColor = this.getRarityColor(rarity);
        
        // Background glow for rare items
        if (rarity !== 'common') {
            ctx.shadowColor = rarityColor;
            ctx.shadowBlur = 8;
        }
        
        // Draw based on item type
        switch(itemType) {
            case 'sword':
                this.drawSword(ctx, size, baseColor);
                break;
            case 'axe':
                this.drawAxe(ctx, size, baseColor);
                break;
            case 'bow':
                this.drawBow(ctx, size, baseColor);
                break;
            case 'staff':
                this.drawStaff(ctx, size, baseColor);
                break;
            case 'shield':
                this.drawShield(ctx, size, baseColor);
                break;
            case 'helmet':
                this.drawHelmet(ctx, size, baseColor);
                break;
            case 'armor':
                this.drawArmor(ctx, size, baseColor);
                break;
            case 'ring':
                this.drawRing(ctx, size, rarityColor);
                break;
            case 'amulet':
                this.drawAmulet(ctx, size, rarityColor);
                break;
            case 'potion':
                this.drawPotion(ctx, size, colors.potion || '#e74c3c');
                break;
            case 'gem':
                this.drawGem(ctx, size, rarityColor);
                break;
            case 'scroll':
                this.drawScroll(ctx, size, '#f4d03f');
                break;
            case 'key':
                this.drawKey(ctx, size, '#f1c40f');
                break;
            default:
                this.drawGenericItem(ctx, size, baseColor);
        }
        
        // Rarity border
        ctx.strokeStyle = rarityColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, size - 2, size - 2);
        
        const dataUrl = canvas.toDataURL('image/png');
        this.cache.set(key, dataUrl);
        
        return dataUrl;
    }

    getRarityColor(rarity) {
        const colors = {
            common: '#888',
            uncommon: '#27ae60',
            rare: '#3498db',
            epic: '#9b59b6',
            legendary: '#f39c12',
            mythical: '#e74c3c'
        };
        return colors[rarity] || colors.common;
    }

    drawSword(ctx, size, color) {
        // Blade
        ctx.fillStyle = color;
        ctx.fillRect(size/2 - 2, 2, 4, size - 8);
        // Tip
        ctx.beginPath();
        ctx.moveTo(size/2 - 2, 2);
        ctx.lineTo(size/2, 0);
        ctx.lineTo(size/2 + 2, 2);
        ctx.fill();
        // Guard
        ctx.fillStyle = '#654321';
        ctx.fillRect(size/2 - 6, size - 8, 12, 3);
        // Handle
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(size/2 - 2, size - 5, 4, 5);
    }

    drawAxe(ctx, size, color) {
        // Handle
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(size/2 - 2, 4, 4, size - 6);
        // Head
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(size/2 - 2, 4);
        ctx.lineTo(2, size/2 - 4);
        ctx.lineTo(2, size/2 + 4);
        ctx.lineTo(size/2 - 2, 8);
        ctx.fill();
    }

    drawBow(ctx, size, color) {
        // Limbs
        ctx.strokeStyle = '#8b4513';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(4, 2);
        ctx.quadraticCurveTo(size/2, size/2, 4, size - 2);
        ctx.stroke();
        // String
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(4, 2);
        ctx.lineTo(4, size - 2);
        ctx.stroke();
    }

    drawStaff(ctx, size, color) {
        // Shaft
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(size/2 - 2, 2, 4, size - 4);
        // Orb
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(size/2, 4, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    drawShield(ctx, size, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(size/2, 2);
        ctx.lineTo(size - 2, 6);
        ctx.lineTo(size - 2, size - 8);
        ctx.lineTo(size/2, size - 2);
        ctx.lineTo(2, size - 8);
        ctx.lineTo(2, 6);
        ctx.closePath();
        ctx.fill();
        // Emblem
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(size/2 - 3, size/2 - 3, 6, 6);
    }

    drawHelmet(ctx, size, color) {
        // Dome
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(size/2, size/2 + 2, 8, Math.PI, 0);
        ctx.fill();
        // Visor
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(4, size/2, size - 8, 4);
        // Plume
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(size/2 - 1, 2, 2, 6);
    }

    drawArmor(ctx, size, color) {
        ctx.fillStyle = color;
        // Body
        ctx.fillRect(4, 4, size - 8, size - 4);
        // Shoulders
        ctx.fillRect(2, 4, 6, 4);
        ctx.fillRect(size - 8, 4, 6, 4);
        // Detail
        ctx.fillStyle = this.lightenColor(color, 30);
        ctx.fillRect(size/2 - 1, 6, 2, size - 8);
    }

    drawRing(ctx, size, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(size/2, size/2, 6, 0, Math.PI * 2);
        ctx.stroke();
        // Gem
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(size/2, size/2 - 6, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    drawAmulet(ctx, size, color) {
        // Chain
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(size/2, 2, 6, 0, Math.PI);
        ctx.stroke();
        // Gem
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(size/2, 8);
        ctx.lineTo(size/2 + 5, 14);
        ctx.lineTo(size/2, size - 2);
        ctx.lineTo(size/2 - 5, 14);
        ctx.closePath();
        ctx.fill();
    }

    drawPotion(ctx, size, color) {
        // Bottle
        ctx.fillStyle = this.lightenColor(color, 50);
        ctx.fillRect(size/2 - 4, 6, 8, 14);
        // Neck
        ctx.fillRect(size/2 - 2, 2, 4, 5);
        // Cork
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(size/2 - 3, 0, 6, 3);
        // Liquid shine
        ctx.fillStyle = '#fff';
        ctx.fillRect(size/2 - 2, 10, 2, 4);
    }

    drawGem(ctx, size, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(size/2, 2);
        ctx.lineTo(size - 4, size/2 - 2);
        ctx.lineTo(size - 4, size/2 + 2);
        ctx.lineTo(size/2, size - 2);
        ctx.lineTo(4, size/2 + 2);
        ctx.lineTo(4, size/2 - 2);
        ctx.closePath();
        ctx.fill();
        // Shine
        ctx.fillStyle = '#fff';
        ctx.fillRect(6, size/2 - 4, 3, 3);
    }

    drawScroll(ctx, size, color) {
        ctx.fillStyle = color;
        ctx.fillRect(4, 2, size - 8, size - 4);
        // Rolled edges
        ctx.fillStyle = '#d4a574';
        ctx.fillRect(4, 2, size - 8, 3);
        ctx.fillRect(4, size - 5, size - 8, 3);
        // Text lines
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(6, 8, size - 12, 1);
        ctx.fillRect(6, 12, size - 14, 1);
        ctx.fillRect(6, 16, size - 16, 1);
    }

    drawKey(ctx, size, color) {
        ctx.fillStyle = color;
        // Ring
        ctx.beginPath();
        ctx.arc(8, size/2, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2c3e50';
        ctx.beginPath();
        ctx.arc(8, size/2, 2, 0, Math.PI * 2);
        ctx.fill();
        // Shaft
        ctx.fillStyle = color;
        ctx.fillRect(12, size/2 - 1, 10, 2);
        // Teeth
        ctx.fillRect(18, size/2 + 1, 2, 3);
        ctx.fillRect(21, size/2 + 1, 2, 2);
    }

    drawGenericItem(ctx, size, color) {
        ctx.fillStyle = color;
        ctx.fillRect(4, 4, size - 8, size - 8);
        ctx.fillStyle = '#fff';
        ctx.fillRect(6, 6, 4, 4);
    }

    /**
     * Generate a tile sprite
     */
    generateTile(tileType, variation = 0) {
        const key = `tile_${tileType}_${variation}`;
        
        if (this.cache.has(key)) {
            return this.cache.get(key);
        }

        const size = 32;
        const canvas = this.createCanvas(size, size);
        const ctx = canvas.getContext('2d');
        
        switch(tileType) {
            case 'grass':
                this.drawGrass(ctx, size, variation);
                break;
            case 'stone':
                this.drawStone(ctx, size, variation);
                break;
            case 'water':
                this.drawWater(ctx, size, variation);
                break;
            case 'dirt':
                this.drawDirt(ctx, size, variation);
                break;
            case 'sand':
                this.drawSand(ctx, size, variation);
                break;
            case 'snow':
                this.drawSnow(ctx, size, variation);
                break;
            case 'lava':
                this.drawLava(ctx, size, variation);
                break;
            case 'void':
                this.drawVoid(ctx, size, variation);
                break;
            case 'wood':
                this.drawWood(ctx, size, variation);
                break;
            case 'cobble':
                this.drawCobble(ctx, size, variation);
                break;
            default:
                this.drawGrass(ctx, size, variation);
        }
        
        const dataUrl = canvas.toDataURL('image/png');
        this.cache.set(key, dataUrl);
        
        return dataUrl;
    }

    drawGrass(ctx, size, variation) {
        const green = ['#2d5a27', '#3d6b37', '#4d7c47', '#2e5c28'][variation % 4];
        ctx.fillStyle = green;
        ctx.fillRect(0, 0, size, size);
        // Grass blades
        ctx.fillStyle = '#4d8c47';
        for (let i = 0; i < 6; i++) {
            const x = (i * 7 + variation * 3) % size;
            ctx.fillRect(x, size - 8, 2, 8);
            ctx.fillRect(x + 1, size - 10, 1, 3);
        }
    }

    drawStone(ctx, size, variation) {
        ctx.fillStyle = ['#555', '#666', '#777', '#646'][variation % 4];
        ctx.fillRect(0, 0, size, size);
        // Stone pattern
        ctx.fillStyle = ['#444', '#555', '#666', '#5a5'][variation % 4];
        ctx.fillRect(2, 2, 12, 10);
        ctx.fillRect(16, 4, 14, 12);
        ctx.fillRect(4, 14, 10, 8);
        ctx.fillRect(16, 18, 12, 10);
        // Cracks
        ctx.fillStyle = '#333';
        ctx.fillRect(8, 10, 1, 6);
        ctx.fillRect(20, 14, 1, 4);
    }

    drawWater(ctx, size, variation) {
        const waterColor = ['#2980b9', '#3498db', '#5dade2', '#2e86ab'][variation % 4];
        ctx.fillStyle = waterColor;
        ctx.fillRect(0, 0, size, size);
        // Waves
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        const waveOffset = (Date.now() / 1000 + variation) % size;
        ctx.fillRect(0, (waveOffset % 8) + 4, size, 2);
        ctx.fillRect(0, (waveOffset % 12) + 16, size, 2);
        ctx.fillRect(0, (waveOffset % 10) + 26, size, 2);
    }

    drawDirt(ctx, size, variation) {
        ctx.fillStyle = ['#6b4423', '#7a5030', '#5c3d1e', '#8b5a2b'][variation % 4];
        ctx.fillRect(0, 0, size, size);
        // Dirt specks
        ctx.fillStyle = ['#5a3a1a', '#4a2a10', '#7a5030', '#6b4423'][variation % 4];
        for (let i = 0; i < 8; i++) {
            ctx.fillRect((i * 5 + variation * 2) % size, (i * 7 + variation * 3) % size, 3, 2);
        }
    }

    drawSand(ctx, size, variation) {
        ctx.fillStyle = ['#d4a574', '#e8c99b', '#c9956c', '#f0d9a8'][variation % 4];
        ctx.fillRect(0, 0, size, size);
        // Sand ripples
        ctx.fillStyle = ['#c9956c', '#d4a574', '#e8c99b', '#dab68a'][variation % 4];
        for (let i = 0; i < 4; i++) {
            ctx.fillRect(0, i * 9 + 4, size, 1);
        }
    }

    drawSnow(ctx, size, variation) {
        ctx.fillStyle = ['#ecf0f1', '#d5dbdb', '#bdc3c7', '#f7f9f9'][variation % 4];
        ctx.fillRect(0, 0, size, size);
        // Snow patches
        ctx.fillStyle = ['#fff', '#f8f8f8', '#f0f0f0', '#fff'][variation % 4];
        ctx.fillRect(4, 4, 8, 6);
        ctx.fillRect(18, 12, 10, 8);
        ctx.fillRect(6, 22, 12, 6);
    }

    drawLava(ctx, size, variation) {
        const lavaColor = ['#c0392b', '#e74c3c', '#d35400', '#e67e22'][variation % 4];
        ctx.fillStyle = lavaColor;
        ctx.fillRect(0, 0, size, size);
        // Glow
        ctx.fillStyle = 'rgba(255,200,0,0.5)';
        ctx.fillRect(0, 0, size, size);
        // Bubbles
        const bubbleOffset = (Date.now() / 500 + variation) % 8;
        ctx.fillStyle = '#f1c40f';
        ctx.beginPath();
        ctx.arc(8 + bubbleOffset, 8, 4, 0, Math.PI * 2);
        ctx.arc(24 - bubbleOffset, 20, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    drawVoid(ctx, size, variation) {
        ctx.fillStyle = '#0a0a12';
        ctx.fillRect(0, 0, size, size);
        // Stars
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 6; i++) {
            const x = (i * 7 + variation * 3) % size;
            const y = (i * 11 + variation * 5) % size;
            ctx.fillRect(x, y, 1, 1);
        }
        // Swirl
        ctx.fillStyle = '#1a1a2e';
        ctx.beginPath();
        ctx.arc(size/2, size/2, 8, 0, Math.PI * 2);
        ctx.fill();
    }

    drawWood(ctx, size, variation) {
        ctx.fillStyle = ['#8b4513', '#a0522d', '#6b3e12', '#9a4c2a'][variation % 4];
        ctx.fillRect(0, 0, size, size);
        // Wood grain
        ctx.fillStyle = ['#6b3e12', '#5a310f', '#7a4515', '#6b3e12'][variation % 4];
        ctx.fillRect(0, 6, size, 2);
        ctx.fillRect(0, 14, size, 2);
        ctx.fillRect(0, 22, size, 2);
        ctx.fillRect(0, 30, size, 2);
        // Knots
        ctx.fillStyle = ['#5a310f', '#4a2508', '#6b3e12', '#5a310f'][variation % 4];
        ctx.fillRect(8, 8, 4, 4);
        ctx.fillRect(20, 20, 5, 5);
    }

    drawCobble(ctx, size, variation) {
        ctx.fillStyle = ['#555', '#666', '#4a4a4a', '#5a5a5a'][variation % 4];
        ctx.fillRect(0, 0, size, size);
        // Cobblestones
        ctx.fillStyle = ['#666', '#777', '#5a5a5a', '#6a6a6a'][variation % 4];
        ctx.fillRect(1, 1, 14, 10);
        ctx.fillRect(17, 1, 14, 12);
        ctx.fillRect(1, 13, 12, 10);
        ctx.fillRect(15, 15, 16, 8);
        ctx.fillRect(3, 25, 10, 6);
        ctx.fillRect(15, 25, 14, 6);
    }

    // ─── NPC Sprite Generation ───────────────────────────────────────────────

    generateNPC(npcType = 'villager', colors = {}, direction = 0) {
        const key = this.getKey('npc', npcType, colors, { direction });
        if (this.cache.has(key)) return this.cache.get(key);

        const size = 32;
        const canvas = this.createCanvas(size, size * 1.5);
        const ctx = canvas.getContext('2d');
        const cx = size / 2;
        const skinColor = colors.skin || this.characterColors.skin[0];

        const typeStyles = {
            merchant:    { body: '#8b5e3c', trim: '#ffd700', hat: '#5c3a1e' },
            blacksmith:  { body: '#4a4a4a', trim: '#8b8b8b', hat: '#2a2a2a' },
            quest_giver: { body: '#1a3a5c', trim: '#c0a060', hat: '#0d1f2d' },
            innkeeper:   { body: '#7a5c3a', trim: '#c8a060', hat: '#5a3a1a' },
            guard:       { body: '#3a4a5a', trim: '#8090a0', hat: '#2a3a4a' },
            villager:    { body: '#8b6b4a', trim: '#c4a070', hat: '#6b4a2a' },
        };
        const style = typeStyles[npcType] || typeStyles.villager;

        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(cx, size * 1.5 - 2, 9, 3, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3a3a4a';
        ctx.fillRect(cx - 4, 32, 3, 10);
        ctx.fillRect(cx + 1, 32, 3, 10);

        ctx.fillStyle = style.body;
        ctx.fillRect(cx - 5, 20, 10, 12);
        ctx.fillStyle = style.trim;
        ctx.fillRect(cx - 5, 20, 10, 2);
        ctx.fillRect(cx - 5, 30, 10, 2);

        ctx.fillStyle = style.body;
        ctx.fillRect(cx - 8, 21, 3, 8);
        ctx.fillRect(cx + 5, 21, 3, 8);
        ctx.fillStyle = skinColor;
        ctx.fillRect(cx - 8, 28, 3, 3);
        ctx.fillRect(cx + 5, 28, 3, 3);
        ctx.fillRect(cx - 2, 16, 4, 5);

        ctx.fillStyle = skinColor;
        ctx.fillRect(cx - 4, 8, 8, 8);
        ctx.fillStyle = style.hat;
        ctx.fillRect(cx - 5, 5, 10, 5);
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(cx - 3, 11, 2, 2);
        ctx.fillRect(cx + 1, 11, 2, 2);

        if (npcType === 'merchant') {
            ctx.fillStyle = '#8b6914';
            ctx.fillRect(cx - 12, 24, 5, 6);
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(cx - 11, 25, 3, 1);
        } else if (npcType === 'blacksmith') {
            ctx.fillStyle = '#5a3a1a';
            ctx.fillRect(cx - 4, 22, 8, 10);
            ctx.fillStyle = '#8b8b8b';
            ctx.fillRect(cx + 5, 20, 2, 9);
            ctx.fillRect(cx + 4, 18, 4, 3);
        } else if (npcType === 'quest_giver') {
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(cx, 2, 2, 4);
            ctx.fillRect(cx, 7, 2, 1);
            ctx.fillStyle = style.trim;
            ctx.fillRect(cx - 6, 20, 2, 10);
            ctx.fillRect(cx + 4, 20, 2, 10);
        } else if (npcType === 'guard') {
            ctx.fillStyle = '#6a8a9a';
            ctx.fillRect(cx - 12, 20, 5, 8);
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(cx - 11, 22, 3, 2);
            ctx.fillStyle = '#8b4513';
            ctx.fillRect(cx + 7, 10, 2, 22);
            ctx.fillStyle = '#c0c0c0';
            ctx.fillRect(cx + 6, 8, 4, 4);
        }

        this.cache.set(key, canvas);
        return canvas;
    }

    // ─── Environment Object Generation ───────────────────────────────────────

    generateEnvironmentObject(objectType = 'tree', variant = 0) {
        const key = this.getKey('env', objectType, {}, { variant });
        if (this.cache.has(key)) return this.cache.get(key);

        const size = 32;
        const canvas = this.createCanvas(size, size * 1.5);
        const ctx = canvas.getContext('2d');

        switch (objectType) {
            case 'tree':       this._drawTree(ctx, size, variant);     break;
            case 'rock':       this._drawRock(ctx, size, variant);     break;
            case 'chest':      this._drawChest(ctx, size, 0);          break;
            case 'chest_open': this._drawChest(ctx, size, 1);          break;
            case 'door':       this._drawDoor(ctx, size, 0);           break;
            case 'door_open':  this._drawDoor(ctx, size, 1);           break;
            case 'portal':     this._drawPortal(ctx, size, variant);   break;
            case 'ruins':      this._drawRuins(ctx, size, variant);    break;
            case 'barrel':     this._drawBarrel(ctx, size, variant);   break;
            case 'crate':      this._drawCrate(ctx, size, variant);    break;
            case 'building':   this._drawBuilding(ctx, size, variant); break;
            default:           this._drawRock(ctx, size, 0);           break;
        }

        this.cache.set(key, canvas);
        return canvas;
    }

    _drawTree(ctx, size, v) {
        const trunk  = ['#8b4513','#a0522d','#7a3a10'][v % 3];
        const leaves = [['#228b22','#2e8b2e','#1a6b1a'],['#006400','#228b22','#004d00'],['#8b4513','#cd853f','#a0522d']][v % 3];
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(size/2, size*1.5-2, 10, 3, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = trunk;
        ctx.fillRect(size/2-3, 24, 6, 20);
        ctx.fillRect(size/2-5, 38, 3, 4);
        ctx.fillRect(size/2+2, 38, 3, 4);
        ctx.fillStyle = leaves[2];
        ctx.beginPath(); ctx.arc(size/2, 22, 12, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = leaves[1];
        ctx.beginPath(); ctx.arc(size/2, 16, 10, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = leaves[0];
        ctx.beginPath(); ctx.arc(size/2, 10, 8, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.beginPath(); ctx.arc(size/2-2, 8, 4, 0, Math.PI*2); ctx.fill();
    }

    _drawRock(ctx, size, v) {
        const c = [['#7a7a7a','#9a9a9a','#5a5a5a'],['#6a6a7a','#8a8a9a','#4a4a5a'],['#8a7a6a','#aaa090','#6a5a4a']][v % 3];
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(size/2, size*1.5-3, 11, 4, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = c[0];
        ctx.beginPath(); ctx.arc(size/2, size/2, 12, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = c[1];
        ctx.beginPath(); ctx.arc(size/2-2, size/2-2, 8, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = c[2];
        ctx.beginPath(); ctx.arc(size/2+4, size/2+4, 6, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.beginPath(); ctx.arc(size/2-3, size/2-4, 3, 0, Math.PI*2); ctx.fill();
    }

    _drawChest(ctx, size, isOpen) {
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(size/2, size*1.5-3, 12, 4, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#8b4513'; ctx.fillRect(4, 22, 24, 14);
        ctx.fillStyle = '#c0a000';
        ctx.fillRect(4, 22, 24, 2); ctx.fillRect(4, 33, 24, 2); ctx.fillRect(14, 22, 4, 13);
        ctx.fillStyle = '#ffd700'; ctx.fillRect(size/2-2, 27, 4, 4);
        if (isOpen) {
            ctx.fillStyle = '#6b3a0f'; ctx.fillRect(4, 10, 24, 13);
            ctx.fillStyle = '#c0a000'; ctx.fillRect(4, 10, 24, 2);
            ctx.fillStyle = 'rgba(255,220,50,0.3)';
            ctx.beginPath(); ctx.moveTo(size/2, 16); ctx.lineTo(2, 2); ctx.lineTo(size-2, 2); ctx.closePath(); ctx.fill();
        } else {
            ctx.fillStyle = '#6b3a0f'; ctx.fillRect(4, 17, 24, 6);
            ctx.fillStyle = '#c0a000'; ctx.fillRect(4, 17, 24, 2);
        }
    }

    _drawDoor(ctx, size, isOpen) {
        ctx.fillStyle = '#5a4a2a'; ctx.fillRect(6, 8, 20, 30);
        ctx.fillStyle = '#7a6a3a';
        ctx.fillRect(6, 8, 3, 30); ctx.fillRect(23, 8, 3, 30); ctx.fillRect(6, 8, 20, 3);
        if (isOpen) {
            ctx.fillStyle = '#3a2a1a'; ctx.fillRect(6, 11, 8, 27);
            ctx.fillStyle = '#5a4a2a'; ctx.fillRect(6, 11, 3, 27);
        } else {
            ctx.fillStyle = '#8b6b3a'; ctx.fillRect(9, 11, 14, 12); ctx.fillRect(9, 25, 14, 12);
            ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.arc(20, 22, 2, 0, Math.PI*2); ctx.fill();
        }
    }

    _drawPortal(ctx, size, v) {
        const palettes = [
            ['#6600ff','#8833ff','#aa66ff','#cc99ff'],
            ['#ff6600','#ff8833','#ffaa66','#ffcc99'],
            ['#00ff66','#33ff88','#66ffaa','#99ffcc'],
        ];
        const c = palettes[v % 3];
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(size/2, size*1.5-2, 12, 4, 0, 0, Math.PI*2); ctx.fill();
        for (let i = 3; i >= 0; i--) {
            ctx.fillStyle = c[i]; ctx.globalAlpha = 0.3 + i * 0.15;
            ctx.beginPath(); ctx.arc(size/2, size/2-4, (i+1)*4, 0, Math.PI*2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#000022'; ctx.beginPath(); ctx.arc(size/2, size/2-4, 5, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        [[size/2-8,size/2-10],[size/2+9,size/2-4],[size/2-2,size/2+8],[size/2+5,size/2-14]].forEach(([px,py]) => ctx.fillRect(px, py, 2, 2));
    }

    _drawRuins(ctx, size, v) {
        const sc = ['#7a7a7a','#6a7a6a','#8a7a6a'][v % 3];
        const dc = ['#5a5a5a','#4a5a4a','#6a5a4a'][v % 3];
        ctx.fillStyle = sc; ctx.fillRect(2, 20, 10, 18); ctx.fillRect(20, 14, 10, 24);
        ctx.fillStyle = dc;
        ctx.fillRect(2, 24, 10, 2); ctx.fillRect(2, 32, 10, 2);
        ctx.fillRect(20, 18, 10, 2); ctx.fillRect(20, 26, 10, 2);
        ctx.fillStyle = sc; ctx.fillRect(10, 34, 12, 4); ctx.fillRect(8, 36, 4, 2); ctx.fillRect(18, 36, 5, 2);
        ctx.fillStyle = '#3a6a3a'; ctx.fillRect(3, 21, 2, 2); ctx.fillRect(7, 26, 2, 2); ctx.fillRect(21, 16, 2, 2);
    }

    _drawBarrel(ctx, size, v) {
        const wc = ['#8b4513','#a0522d','#7a3a10'][v % 3];
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(size/2, size*1.5-3, 9, 3, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = wc; ctx.beginPath(); ctx.ellipse(size/2, 22, 10, 14, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#c0a000';
        ctx.fillRect(size/2-10, 14, 20, 2); ctx.fillRect(size/2-10, 28, 20, 2); ctx.fillRect(size/2-10, 21, 20, 2);
        ctx.fillStyle = this.lightenColor(wc, 15);
        ctx.beginPath(); ctx.ellipse(size/2, 14, 10, 3, 0, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#c0a000'; ctx.lineWidth = 1; ctx.stroke();
    }

    _drawCrate(ctx, size, v) {
        const wc = ['#8b6914','#a07820','#7a5a10'][v % 3];
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(size/2, size*1.5-3, 11, 4, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = wc; ctx.fillRect(4, 14, 24, 22);
        ctx.fillStyle = this.lightenColor(wc, 10);
        ctx.fillRect(4, 14, 24, 3); ctx.fillRect(4, 23, 24, 3); ctx.fillRect(4, 32, 24, 3);
        ctx.fillStyle = wc;
        ctx.fillRect(4, 14, 3, 22); ctx.fillRect(25, 14, 3, 22); ctx.fillRect(14, 14, 4, 22);
        ctx.fillStyle = '#8b8b8b';
        ctx.fillRect(4, 14, 3, 3); ctx.fillRect(25, 14, 3, 3); ctx.fillRect(4, 33, 3, 3); ctx.fillRect(25, 33, 3, 3);
    }

    _drawBuilding(ctx, size, v) {
        const wc = ['#c8b89a','#b8a88a','#d8c8aa'][v % 3];
        const rc = ['#6a3a2a','#5a2a1a','#7a4a3a'][v % 3];
        ctx.fillStyle = wc; ctx.fillRect(2, 8, 28, 28);
        ctx.fillStyle = rc; ctx.fillRect(6, 12, 20, 20);
        ctx.fillStyle = '#ffeeaa';
        ctx.fillRect(4, 12, 4, 5); ctx.fillRect(24, 12, 4, 5);
        ctx.fillRect(4, 24, 4, 5); ctx.fillRect(24, 24, 4, 5);
        ctx.fillStyle = '#5a3a1a'; ctx.fillRect(13, 33, 6, 3);
        ctx.fillStyle = this.lightenColor(wc, 10);
        ctx.fillRect(2, 8, 28, 3); ctx.fillRect(2, 8, 3, 28); ctx.fillRect(27, 8, 3, 28);
    }

    // ─── Equipment Layer Generation ──────────────────────────────────────────

    generateEquipmentLayer(slot, tier = 1, colors = {}) {
        const key = this.getKey('equip', slot, colors, { tier });
        if (this.cache.has(key)) return this.cache.get(key);

        const size = 32;
        const canvas = this.createCanvas(size, size * 1.5);
        const ctx = canvas.getContext('2d');

        const tierPalette = {
            1: { primary: '#8b8b8b', accent: '#aaaaaa', shine: '#cccccc' },
            2: { primary: '#1a6b1a', accent: '#2a9b2a', shine: '#4acb4a' },
            3: { primary: '#00448b', accent: '#0066cc', shine: '#4499ff' },
            4: { primary: '#6b006b', accent: '#9900cc', shine: '#cc44ff' },
            5: { primary: '#8b6b00', accent: '#cc9900', shine: '#ffcc33' },
        };
        const tp = tierPalette[Math.min(tier, 5)] || tierPalette[1];
        const primary = colors.primary || tp.primary;
        const accent  = colors.accent  || tp.accent;

        switch (slot) {
            case 'helm': {
                ctx.fillStyle = primary; ctx.fillRect(10, 4, 12, 9);
                ctx.fillStyle = accent; ctx.fillRect(10, 4, 12, 2); ctx.fillRect(10, 10, 12, 2);
                ctx.fillStyle = '#0a0a1a'; ctx.fillRect(11, 7, 10, 2);
                break;
            }
            case 'chest': {
                ctx.fillStyle = primary;
                ctx.fillRect(11, 20, 10, 12); ctx.fillRect(7, 19, 5, 6); ctx.fillRect(20, 19, 5, 6);
                ctx.fillStyle = accent;
                ctx.fillRect(11, 20, 10, 2); ctx.fillRect(7, 19, 5, 2); ctx.fillRect(20, 19, 5, 2);
                break;
            }
            case 'gloves': {
                ctx.fillStyle = primary; ctx.fillRect(8, 26, 5, 5); ctx.fillRect(19, 26, 5, 5);
                ctx.fillStyle = accent; ctx.fillRect(8, 26, 5, 1); ctx.fillRect(19, 26, 5, 1);
                break;
            }
            case 'boots': {
                ctx.fillStyle = primary; ctx.fillRect(10, 36, 5, 7); ctx.fillRect(17, 36, 5, 7);
                ctx.fillStyle = accent; ctx.fillRect(10, 36, 5, 2); ctx.fillRect(17, 36, 5, 2);
                break;
            }
            case 'weapon_main':
            case 'weapon': {
                ctx.fillStyle = primary; ctx.fillRect(22, 16, 3, 18);
                ctx.fillStyle = accent; ctx.fillRect(20, 23, 7, 2);
                ctx.fillStyle = colors.handle || '#8b4513'; ctx.fillRect(23, 25, 1, 5);
                ctx.fillStyle = tp.shine; ctx.fillRect(22, 16, 1, 10);
                break;
            }
            case 'weapon_off':
            case 'shield': {
                ctx.fillStyle = primary;
                ctx.beginPath(); ctx.moveTo(8, 20); ctx.lineTo(14, 20); ctx.lineTo(14, 34);
                ctx.lineTo(11, 37); ctx.lineTo(8, 34); ctx.closePath(); ctx.fill();
                ctx.fillStyle = accent; ctx.fillRect(9, 21, 4, 2);
                ctx.fillStyle = tp.shine; ctx.fillRect(10, 27, 2, 2);
                break;
            }
            case 'cloak': {
                ctx.fillStyle = primary; ctx.globalAlpha = 0.85;
                ctx.fillRect(9, 20, 14, 20); ctx.globalAlpha = 1;
                ctx.fillStyle = accent; ctx.fillRect(9, 20, 14, 2);
                ctx.fillStyle = primary; ctx.globalAlpha = 0.7;
                ctx.beginPath(); ctx.arc(16, 10, 7, 0, Math.PI*2); ctx.fill();
                ctx.globalAlpha = 1;
                break;
            }
            case 'amulet': {
                ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(16, 20, 2, 0, Math.PI*2); ctx.fill();
                ctx.strokeStyle = primary; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.moveTo(14, 12); ctx.lineTo(16, 18); ctx.moveTo(18, 12); ctx.lineTo(16, 18); ctx.stroke();
                break;
            }
            case 'ring': {
                ctx.fillStyle = accent; ctx.fillRect(6, 28, 3, 3); ctx.fillRect(23, 28, 3, 3);
                ctx.fillStyle = tp.shine; ctx.fillRect(7, 28, 1, 1); ctx.fillRect(24, 28, 1, 1);
                break;
            }
        }

        this.cache.set(key, canvas);
        return canvas;
    }

    // ─── Monster Family Variants ─────────────────────────────────────────────

    generateMonsterVariant(family, variant = 'warrior', tier = 1, colors = {}) {
        const key = this.getKey('monvar', `${family}_${variant}`, colors, { tier });
        if (this.cache.has(key)) return this.cache.get(key);

        const base = this.generateMonster(family, tier, colors);
        const canvas = this.createCanvas(base.width, base.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(base, 0, 0);

        switch (variant) {
            case 'archer': {
                ctx.strokeStyle = '#8b4513'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.arc(24, 18, 7, -0.8, 0.8); ctx.stroke();
                ctx.strokeStyle = '#c8c8a0'; ctx.lineWidth = 0.5;
                ctx.beginPath(); ctx.moveTo(24, 11); ctx.lineTo(24, 25); ctx.stroke();
                break;
            }
            case 'mage': {
                ctx.fillStyle = '#8b4513'; ctx.fillRect(24, 8, 2, 22);
                ctx.fillStyle = '#aa44ff'; ctx.beginPath(); ctx.arc(25, 8, 3, 0, Math.PI*2); ctx.fill();
                ctx.fillStyle = 'rgba(100,0,200,0.3)'; ctx.fillRect(8, 22, 16, 10);
                break;
            }
            case 'champion': {
                ctx.fillStyle = '#ffd700'; ctx.fillRect(8, 4, 16, 4); ctx.fillRect(10, 2, 12, 3);
                ctx.fillStyle = '#c0c0c0'; ctx.fillRect(22, 10, 4, 18); ctx.fillRect(20, 14, 8, 3);
                break;
            }
            default: {
                ctx.fillStyle = '#6a8a9a'; ctx.fillRect(6, 16, 5, 9);
                ctx.fillStyle = '#c0c0c0'; ctx.fillRect(22, 12, 2, 16); ctx.fillRect(20, 18, 6, 2);
                break;
            }
        }

        this.cache.set(key, canvas);
        return canvas;
    }

    // ─── Palette Swap ────────────────────────────────────────────────────────

    applyPaletteSwap(sourceCanvas, palette) {
        const canvas = this.createCanvas(sourceCanvas.width, sourceCanvas.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(sourceCanvas, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        for (const [fromHex, toHex] of Object.entries(palette)) {
            const fr = parseInt(fromHex.slice(1,3), 16), fg = parseInt(fromHex.slice(3,5), 16), fb = parseInt(fromHex.slice(5,7), 16);
            const tr = parseInt(toHex.slice(1,3), 16),  tg = parseInt(toHex.slice(3,5), 16),  tb = parseInt(toHex.slice(5,7), 16);
            for (let i = 0; i < data.length; i += 4) {
                if (Math.abs(data[i]-fr) < 20 && Math.abs(data[i+1]-fg) < 20 && Math.abs(data[i+2]-fb) < 20) {
                    data[i] = tr; data[i+1] = tg; data[i+2] = tb;
                }
            }
        }
        ctx.putImageData(imageData, 0, 0);
        return canvas;
    }

    // ─── Unified Sprite Resolution ───────────────────────────────────────────

    resolveSprite(spriteId, options = {}) {
        if (!spriteId) return null;
        const id    = String(spriteId).toLowerCase();
        const dir   = options.direction || 0;
        const anim  = options.animation || 'idle';
        const frame = options.frame || 0;
        const col   = options.colors || {};

        // Player / character classes
        const classMap = { player:'warrior', warrior:'warrior', mage:'mage', rogue:'rogue',
            ranger:'ranger', paladin:'paladin', necromancer:'necromancer', druid:'druid', monk:'monk', summoner:'mage' };
        for (const [k, cls] of Object.entries(classMap)) {
            if (id === k || id.startsWith(k+'_') || id.startsWith('player_'+k)) {
                return this.generateCharacter(cls, col, dir, anim, frame);
            }
        }

        // NPCs
        const npcTypes = ['merchant','blacksmith','quest_giver','innkeeper','guard','villager'];
        if (id === 'npc' || id === 'npc_generic') return this.generateNPC('villager', col, dir);
        for (const t of npcTypes) {
            if (id === t || id === 'npc_'+t || id.startsWith('npc_'+t)) {
                return this.generateNPC(t, col, dir);
            }
        }

        // Monster family variants (skeleton_archer, skeleton_mage, etc.)
        const monsterMap = { skeleton:'skeleton', zombie:'undead', undead:'undead', demon:'demon',
            dragon:'demon', slime:'slime', beast:'beast', golem:'elemental', insect:'insect',
            spider:'insect', ghost:'undead', spectre:'undead', lich:'skeleton', elemental:'elemental', werewolf:'beast' };
        const variantSuffixes = ['_archer','_mage','_champion','_warrior'];
        for (const [pattern, type] of Object.entries(monsterMap)) {
            if (id === pattern || id.startsWith(pattern+'_') || id.includes('_'+pattern)) {
                const tier = options.tier || 1;
                const suffix = variantSuffixes.find(s => id.endsWith(s));
                if (suffix) return this.generateMonsterVariant(type, suffix.slice(1), tier, col);
                return this.generateMonster(type, tier, col);
            }
        }

        // Environment objects (check longer matches first)
        const envTypes = ['chest_open','door_open','tree','rock','chest','door','portal','ruins','barrel','crate','building'];
        for (const obj of envTypes) {
            if (id === obj || id.startsWith(obj+'_')) {
                return this.generateEnvironmentObject(obj, options.variant || 0);
            }
        }

        // Items
        const itemMap = { sword:'sword', axe:'axe', bow:'bow', staff:'staff', shield:'shield',
            helmet:'helmet', helm:'helmet', armor:'armor', ring:'ring', amulet:'amulet',
            potion:'potion', gem:'gem', scroll:'scroll', key:'key' };
        for (const [pattern, type] of Object.entries(itemMap)) {
            if (id === pattern || id.startsWith(pattern+'_') || id.endsWith('_'+pattern)) {
                const rarity = id.includes('rare') ? 'rare' : id.includes('magic') ? 'magic' : id.includes('unique') ? 'unique' : 'common';
                return this.generateItem(type, rarity, col);
            }
        }

        // Tiles
        const tileMap = { grass:'grass', stone:'stone', water:'water', dirt:'dirt', sand:'sand',
            snow:'snow', lava:'lava', void:'void', wood:'wood', cobble:'cobble', tile:'stone' };
        for (const [pattern, type] of Object.entries(tileMap)) {
            if (id === pattern || id.startsWith(pattern+'_') || id.endsWith('_'+pattern)) {
                return this.generateTile(type, options.variant || 0);
            }
        }

        return null;
    }

    /**
     * Utility: lighten a hex color
     */
    lightenColor(hex, percent) {
        const num = parseInt(hex.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.min(255, (num >> 16) + amt);
        const G = Math.min(255, ((num >> 8) & 0x00FF) + amt);
        const B = Math.min(255, (num & 0x0000FF) + amt);
        return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
    }

    /**
     * Clear the sprite cache
     */
    clearCache() {
        this.cache.clear();
    }

    /**
     * Export all cached sprites as a sprite sheet
     */
    exportSpriteSheet(sprites, tileSize = 32) {
        const cols = Math.ceil(Math.sqrt(sprites.length));
        const rows = Math.ceil(sprites.length / cols);
        
        const canvas = this.createCanvas(cols * tileSize, rows * tileSize);
        const ctx = canvas.getContext('2d');
        
        sprites.forEach((sprite, index) => {
            const col = index % cols;
            const row = Math.floor(index / cols);
            const img = new Image();
            img.src = sprite.dataUrl;
            ctx.drawImage(img, col * tileSize, row * tileSize, tileSize, tileSize);
        });
        
        return canvas.toDataURL('image/png');
    }
}

// Global instance
window.SpriteGenerator = new SpriteGenerator();
