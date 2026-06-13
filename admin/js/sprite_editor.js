/**
 * Aethermoor Admin - Sprite Editor
 * 
 * Provides a visual sprite editor for generating and managing game sprites.
 * Uses canvas-based procedural sprite generation.
 */

class SpriteEditor {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.currentSprite = null;
        this.sprites = [];
        
        this.colors = {
            primary: '#4a0e4e',
            secondary: '#ffd700',
            accent: '#1a1a2e',
            skin: '#e8b89d',
            hair: '#2c1810'
        };
        
        this.init();
    }
    
    init() {
        this.canvas = document.getElementById('sePreviewCanvas');
        if (this.canvas) {
            this.ctx = this.canvas.getContext('2d');
        }
        
        this.bindEvents();
        this.loadSpriteLibrary();
    }
    
    bindEvents() {
        document.getElementById('seGenerateBtn')?.addEventListener('click', () => this.generateSprite());
        document.getElementById('seRandomizeBtn')?.addEventListener('click', () => this.randomizeColors());
        document.getElementById('seExportPngBtn')?.addEventListener('click', () => this.exportPng());
        document.getElementById('seExportJsonBtn')?.addEventListener('click', () => this.exportJson());
        
        document.getElementById('seSpriteType')?.addEventListener('change', (e) => this.updateSubtypes(e.target.value));
        document.getElementById('seColorPrimary')?.addEventListener('input', (e) => this.colors.primary = e.target.value);
        document.getElementById('seColorSecondary')?.addEventListener('input', (e) => this.colors.secondary = e.target.value);
        document.getElementById('seColorAccent')?.addEventListener('input', (e) => this.colors.accent = e.target.value);
        
        document.getElementById('seLibraryFilter')?.addEventListener('change', (e) => this.filterLibrary(e.target.value));
        document.getElementById('seLibrarySearch')?.addEventListener('input', (e) => this.searchLibrary(e.target.value));
    }
    
    updateSubtypes(type) {
        const subtypeSelect = document.getElementById('seSubtype');
        if (!subtypeSelect) return;
        
        const options = {
            character: [
                { value: 'warrior', label: 'Warrior' },
                { value: 'mage', label: 'Mage' },
                { value: 'ranger', label: 'Ranger' },
                { value: 'rogue', label: 'Rogue' },
                { value: 'paladin', label: 'Paladin' },
                { value: 'necromancer', label: 'Necromancer' },
                { value: 'druid', label: 'Druid' },
                { value: 'monk', label: 'Monk' }
            ],
            monster: [
                { value: 'slime', label: 'Slime' },
                { value: 'skeleton', label: 'Skeleton' },
                { value: 'demon', label: 'Demon' },
                { value: 'dragon', label: 'Dragon' },
                { value: 'undead', label: 'Undead' },
                { value: 'elemental', label: 'Elemental' },
                { value: 'beast', label: 'Beast' },
                { value: 'insect', label: 'Insect' }
            ],
            item: [
                { value: 'sword', label: 'Sword' },
                { value: 'axe', label: 'Axe' },
                { value: 'bow', label: 'Bow' },
                { value: 'staff', label: 'Staff' },
                { value: 'shield', label: 'Shield' },
                { value: 'helmet', label: 'Helmet' },
                { value: 'armor', label: 'Armor' },
                { value: 'ring', label: 'Ring' },
                { value: 'amulet', label: 'Amulet' },
                { value: 'potion', label: 'Potion' },
                { value: 'gem', label: 'Gem' },
                { value: 'scroll', label: 'Scroll' }
            ],
            tile: [
                { value: 'grass', label: 'Grass' },
                { value: 'stone', label: 'Stone' },
                { value: 'water', label: 'Water' },
                { value: 'dirt', label: 'Dirt' },
                { value: 'sand', label: 'Sand' },
                { value: 'snow', label: 'Snow' },
                { value: 'lava', label: 'Lava' },
                { value: 'void', label: 'Void' },
                { value: 'wood', label: 'Wood' },
                { value: 'cobble', label: 'Cobblestone' }
            ]
        };
        
        subtypeSelect.innerHTML = options[type]?.map(o => 
            `<option value="${o.value}">${o.label}</option>`
        ).join('') || '';
    }
    
    generateSprite() {
        const type = document.getElementById('seSpriteType')?.value || 'character';
        const subtype = document.getElementById('seSubtype')?.value || 'warrior';
        const tier = document.getElementById('seTier')?.value || 'normal';
        const rarity = document.getElementById('seRarity')?.value || 'common';
        
        this.clearCanvas();
        
        switch (type) {
            case 'character':
                this.drawCharacter(subtype);
                break;
            case 'monster':
                this.drawMonster(subtype, tier);
                break;
            case 'item':
                this.drawItem(subtype, rarity);
                break;
            case 'tile':
                this.drawTile(subtype);
                break;
        }
        
        document.getElementById('sePreviewPlaceholder')?.style.setProperty('display', 'none');
        
        this.currentSprite = {
            type,
            subtype,
            tier,
            rarity,
            colors: { ...this.colors },
            dataUrl: this.canvas.toDataURL('image/png')
        };
        
        this.updatePreviewInfo(type, subtype, tier, rarity);
    }
    
    clearCanvas() {
        if (!this.ctx) return;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    
    drawCharacter(classType) {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        const skinColor = this.colors.skin;
        const armorColor = this.colors.primary;
        const hairColor = this.colors.secondary;
        const weaponColor = this.colors.accent;
        
        const centerX = w / 2;
        const headY = 20;
        const bodyY = 50;
        const legY = 100;
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(centerX, h - 10, 30, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Legs
        ctx.fillStyle = '#2a2a3a';
        ctx.fillRect(centerX - 12, legY, 10, 50);
        ctx.fillRect(centerX + 2, legY, 10, 50);
        
        // Body
        ctx.fillStyle = armorColor;
        ctx.fillRect(centerX - 18, bodyY, 36, 50);
        
        // Armor details
        ctx.fillStyle = this.lightenColor(armorColor, 30);
        ctx.fillRect(centerX - 15, bodyY + 5, 30, 5);
        ctx.fillRect(centerX - 5, bodyY, 10, 50);
        
        // Arms
        ctx.fillStyle = skinColor;
        ctx.fillRect(centerX - 28, bodyY + 5, 12, 30);
        ctx.fillRect(centerX + 16, bodyY + 5, 12, 30);
        
        // Weapon
        ctx.fillStyle = weaponColor;
        ctx.fillRect(centerX + 26, bodyY - 10, 6, 60);
        ctx.fillStyle = this.lightenColor(weaponColor, 50);
        ctx.fillRect(centerX + 26, bodyY - 10, 6, 8);
        
        // Head
        ctx.fillStyle = skinColor;
        ctx.fillRect(centerX - 15, headY, 30, 30);
        
        // Hair
        ctx.fillStyle = hairColor;
        ctx.fillRect(centerX - 16, headY - 5, 32, 10);
        
        // Eyes
        ctx.fillStyle = '#000';
        ctx.fillRect(centerX - 8, headY + 10, 5, 5);
        ctx.fillRect(centerX + 3, headY + 10, 5, 5);
        
        // Class decoration
        this.drawClassDecoration(ctx, centerX, bodyY, classType);
    }
    
    drawClassDecoration(ctx, x, y, classType) {
        ctx.fillStyle = this.lightenColor(this.colors.primary, 40);
        
        switch (classType) {
            case 'warrior':
                ctx.fillRect(x - 25, y - 5, 8, 8);
                ctx.fillRect(x + 17, y - 5, 8, 8);
                break;
            case 'mage':
                ctx.fillStyle = '#9b59b6';
                ctx.fillRect(x - 18, y + 40, 36, 4);
                break;
            case 'rogue':
                ctx.fillStyle = '#2c3e50';
                ctx.fillRect(x - 15, y - 15, 30, 10);
                break;
            case 'ranger':
                ctx.fillStyle = '#8b4513';
                ctx.fillRect(x + 20, y, 10, 20);
                break;
            case 'paladin':
                ctx.fillStyle = '#f1c40f';
                ctx.fillRect(x - 4, y + 10, 8, 25);
                break;
            case 'necromancer':
                ctx.fillStyle = '#ecf0f1';
                ctx.fillRect(x - 6, y + 10, 12, 12);
                break;
            case 'druid':
                ctx.fillStyle = '#27ae60';
                ctx.fillRect(x - 12, y + 5, 8, 8);
                ctx.fillRect(x + 4, y + 5, 8, 8);
                break;
            case 'monk':
                ctx.fillStyle = '#e74c3c';
                ctx.fillRect(x - 14, y - 10, 28, 4);
                break;
        }
    }
    
    drawMonster(type, tier) {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        const bodyColor = this.colors.primary;
        const accentColor = this.colors.secondary;
        
        const centerX = w / 2;
        const centerY = h / 2 + 20;
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(centerX, h - 15, 35, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw monster based on type
        switch (type) {
            case 'slime':
                this.drawSlime(ctx, centerX, centerY, bodyColor, accentColor);
                break;
            case 'skeleton':
                this.drawSkeleton(ctx, centerX, centerY, bodyColor);
                break;
            case 'demon':
                this.drawDemon(ctx, centerX, centerY, bodyColor, accentColor, tier);
                break;
            case 'dragon':
                this.drawDragon(ctx, centerX, centerY, bodyColor, accentColor);
                break;
            default:
                this.drawGenericMonster(ctx, centerX, centerY, bodyColor, accentColor, tier);
        }
        
        // Tier indicator
        if (tier === 'elite') {
            ctx.fillStyle = '#f39c12';
            ctx.fillRect(centerX - 30, 5, 60, 6);
        } else if (tier === 'boss') {
            ctx.fillStyle = '#e74c3c';
            ctx.beginPath();
            ctx.moveTo(centerX, 0);
            ctx.lineTo(centerX - 15, 15);
            ctx.lineTo(centerX + 15, 15);
            ctx.closePath();
            ctx.fill();
        }
    }
    
    drawSlime(ctx, x, y, bodyColor, accentColor) {
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.ellipse(x, y + 15, 45, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.ellipse(x - 15, y, 12, 8, -0.3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 20, y + 5, 12, 12);
        ctx.fillRect(x + 8, y + 5, 12, 12);
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 17, y + 8, 6, 6);
        ctx.fillRect(x + 11, y + 8, 6, 6);
    }
    
    drawSkeleton(ctx, x, y, bodyColor) {
        ctx.fillStyle = bodyColor;
        // Skull
        ctx.fillRect(x - 18, y - 40, 36, 35);
        ctx.fillRect(x - 22, y - 30, 44, 20);
        // Eye sockets
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 14, y - 35, 10, 12);
        ctx.fillRect(x + 4, y - 35, 10, 12);
        // Ribcage
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 15, y, 30, 40);
        ctx.fillStyle = '#000';
        for (let i = 0; i < 5; i++) {
            ctx.fillRect(x - 12, y + 5 + i * 8, 24, 3);
        }
        // Arms
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 35, y + 5, 20, 8);
        ctx.fillRect(x + 15, y + 5, 20, 8);
    }
    
    drawDemon(ctx, x, y, bodyColor, accentColor, tier) {
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 30, y - 25, 60, 70);
        // Horns
        ctx.fillRect(x - 38, y - 55, 15, 35);
        ctx.fillRect(x + 23, y - 55, 15, 35);
        ctx.fillStyle = accentColor;
        ctx.fillRect(x - 38, y - 55, 15, 8);
        ctx.fillRect(x + 23, y - 55, 15, 8);
        // Face
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 18, y - 18, 12, 10);
        ctx.fillRect(x + 6, y - 18, 12, 10);
        ctx.fillRect(x - 12, y + 5, 24, 8);
        // Wings
        if (tier === 'boss') {
            ctx.fillStyle = accentColor;
            ctx.fillRect(x - 70, y - 35, 40, 50);
            ctx.fillRect(x + 30, y - 35, 40, 50);
        }
    }
    
    drawDragon(ctx, x, y, bodyColor, accentColor) {
        ctx.fillStyle = bodyColor;
        // Body
        ctx.fillRect(x - 35, y - 15, 70, 50);
        // Head
        ctx.fillRect(x - 20, y - 50, 40, 40);
        // Snout
        ctx.fillRect(x - 10, y - 35, 20, 15);
        // Wings
        ctx.fillStyle = accentColor;
        ctx.fillRect(x - 60, y - 40, 30, 45);
        ctx.fillRect(x + 30, y - 40, 30, 45);
        // Eyes
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(x - 14, y - 42, 10, 10);
        ctx.fillRect(x + 4, y - 42, 10, 10);
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 12, y - 40, 4, 4);
        ctx.fillRect(x + 6, y - 40, 4, 4);
        // Tail
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 5, y + 35, 10, 40);
        ctx.fillRect(x - 20, y + 60, 40, 15);
    }
    
    drawGenericMonster(ctx, x, y, bodyColor, accentColor, tier) {
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x - 28, y - 35, 56, 70);
        // Eyes
        ctx.fillStyle = tier === 'boss' ? '#e74c3c' : '#f1c40f';
        ctx.fillRect(x - 18, y - 22, 14, 14);
        ctx.fillRect(x + 4, y - 22, 14, 14);
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 15, y - 18, 6, 6);
        ctx.fillRect(x + 7, y - 18, 6, 6);
    }
    
    drawItem(type, rarity) {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        const size = Math.min(w, h) - 20;
        const x = w / 2;
        const y = h / 2;
        
        const baseColor = this.colors.primary;
        const rarityColor = this.getRarityColor(rarity);
        
        // Glow for rare items
        if (rarity !== 'common') {
            ctx.shadowColor = rarityColor;
            ctx.shadowBlur = 15;
        }
        
        switch (type) {
            case 'sword':
                this.drawSwordItem(ctx, x, y, baseColor, rarityColor);
                break;
            case 'axe':
                this.drawAxeItem(ctx, x, y, baseColor);
                break;
            case 'bow':
                this.drawBowItem(ctx, x, y);
                break;
            case 'staff':
                this.drawStaffItem(ctx, x, y, baseColor, rarityColor);
                break;
            case 'shield':
                this.drawShieldItem(ctx, x, y, baseColor, rarityColor);
                break;
            case 'helmet':
                this.drawHelmetItem(ctx, x, y, baseColor);
                break;
            case 'armor':
                this.drawArmorItem(ctx, x, y, baseColor);
                break;
            case 'ring':
            case 'amulet':
                this.drawAccessoryItem(ctx, x, y, rarityColor);
                break;
            case 'potion':
                this.drawPotionItem(ctx, x, y, rarityColor);
                break;
            case 'gem':
                this.drawGemItem(ctx, x, y, rarityColor);
                break;
            default:
                this.drawGenericItem(ctx, x, y, baseColor);
        }
        
        // Rarity border
        ctx.shadowBlur = 0;
        ctx.strokeStyle = rarityColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(5, 5, size + 5, size + 5);
    }
    
    drawSwordItem(ctx, x, y, color, rarity) {
        ctx.fillStyle = color;
        ctx.fillRect(x - 3, 15, 6, 90);
        ctx.beginPath();
        ctx.moveTo(x - 3, 15);
        ctx.lineTo(x, 5);
        ctx.lineTo(x + 3, 15);
        ctx.fill();
        ctx.fillStyle = '#654321';
        ctx.fillRect(x - 15, 100, 30, 8);
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(x - 3, 108, 6, 20);
    }
    
    drawAxeItem(ctx, x, y, color) {
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(x - 3, 20, 6, 90);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x - 3, 20);
        ctx.lineTo(x - 30, y - 15);
        ctx.lineTo(x - 30, y + 25);
        ctx.lineTo(x - 3, 35);
        ctx.fill();
    }
    
    drawBowItem(ctx, x, y) {
        ctx.strokeStyle = '#8b4513';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(x, y, 40, Math.PI, 0);
        ctx.stroke();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 40, 20);
        ctx.lineTo(x - 40, y * 2 - 20);
        ctx.stroke();
    }
    
    drawStaffItem(ctx, x, y, color, rarity) {
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(x - 4, 20, 8, 95);
        ctx.fillStyle = rarity;
        ctx.beginPath();
        ctx.arc(x, y - 25, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(x - 5, y - 30, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
    
    drawShieldItem(ctx, x, y, color, rarity) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x, 15);
        ctx.lineTo(x + 40, 30);
        ctx.lineTo(x + 40, 75);
        ctx.lineTo(x, 105);
        ctx.lineTo(x - 40, 75);
        ctx.lineTo(x - 40, 30);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(x - 10, y - 5, 20, 20);
    }
    
    drawHelmetItem(ctx, x, y, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 35, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(x - 30, y - 5, 60, 15);
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(x - 4, 10, 8, 20);
    }
    
    drawArmorItem(ctx, x, y, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x - 30, 25, 60, 70);
        ctx.fillRect(x - 40, 25, 15, 15);
        ctx.fillRect(x + 25, 25, 15, 15);
        ctx.fillStyle = this.lightenColor(color, 30);
        ctx.fillRect(x - 25, 30, 50, 8);
        ctx.fillRect(x - 4, 30, 8, 60);
    }
    
    drawAccessoryItem(ctx, x, y, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(x, y, 25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y - 25, 12, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawPotionItem(ctx, x, y, color) {
        ctx.fillStyle = this.lightenColor(color, 50);
        ctx.fillRect(x - 15, 35, 30, 55);
        ctx.fillRect(x - 8, 20, 16, 18);
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(x - 10, 12, 20, 10);
        ctx.fillStyle = '#fff';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x - 10, 45, 8, 15);
        ctx.globalAlpha = 1;
    }
    
    drawGemItem(ctx, x, y, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x, 15);
        ctx.lineTo(x + 35, y - 10);
        ctx.lineTo(x + 35, y + 15);
        ctx.lineTo(x, y + 40);
        ctx.lineTo(x - 35, y + 15);
        ctx.lineTo(x - 35, y - 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x - 25, y - 20, 15, 15);
        ctx.globalAlpha = 1;
    }
    
    drawGenericItem(ctx, x, y, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x - 25, y - 25, 50, 50);
        ctx.fillStyle = '#fff';
        ctx.globalAlpha = 0.3;
        ctx.fillRect(x - 20, y - 20, 15, 15);
        ctx.globalAlpha = 1;
    }
    
    drawTile(type) {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        
        switch (type) {
            case 'grass':
                ctx.fillStyle = '#2d5a27';
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = '#4d8c47';
                for (let i = 0; i < 12; i++) {
                    const x = (i * 13) % w;
                    ctx.fillRect(x, h - 20, 3, 15);
                }
                break;
            case 'stone':
                ctx.fillStyle = '#555';
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = '#444';
                ctx.fillRect(5, 5, 50, 40);
                ctx.fillRect(60, 10, 55, 45);
                ctx.fillRect(10, 50, 45, 35);
                ctx.fillRect(60, 60, 50, 40);
                break;
            case 'water':
                ctx.fillStyle = '#2980b9';
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = 'rgba(255,255,255,0.3)';
                ctx.fillRect(0, 15, w, 4);
                ctx.fillRect(0, 40, w, 4);
                ctx.fillRect(0, 65, w, 4);
                break;
            case 'dirt':
                ctx.fillStyle = '#6b4423';
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = '#5a3a1a';
                for (let i = 0; i < 15; i++) {
                    ctx.fillRect((i * 11) % w, (i * 17) % h, 8, 5);
                }
                break;
            case 'sand':
                ctx.fillStyle = '#d4a574';
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = '#c9956c';
                for (let i = 0; i < 8; i++) {
                    ctx.fillRect(0, i * 15 + 8, w, 2);
                }
                break;
            case 'lava':
                ctx.fillStyle = '#c0392b';
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = 'rgba(255,200,0,0.5)';
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = '#f1c40f';
                ctx.beginPath();
                ctx.arc(30, 30, 12, 0, Math.PI * 2);
                ctx.arc(90, 70, 10, 0, Math.PI * 2);
                ctx.fill();
                break;
            case 'void':
                ctx.fillStyle = '#0a0a12';
                ctx.fillRect(0, 0, w, h);
                ctx.fillStyle = '#fff';
                for (let i = 0; i < 20; i++) {
                    ctx.fillRect((i * 17) % w, (i * 23) % h, 2, 2);
                }
                break;
            default:
                ctx.fillStyle = '#444';
                ctx.fillRect(0, 0, w, h);
        }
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
    
    lightenColor(hex, percent) {
        const num = parseInt(hex.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.min(255, (num >> 16) + amt);
        const G = Math.min(255, ((num >> 8) & 0x00FF) + amt);
        const B = Math.min(255, (num & 0x0000FF) + amt);
        return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
    }
    
    randomizeColors() {
        const randomColor = () => '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
        
        this.colors.primary = randomColor();
        this.colors.secondary = randomColor();
        this.colors.accent = randomColor();
        this.colors.skin = randomColor();
        this.colors.hair = randomColor();
        
        document.getElementById('seColorPrimary').value = this.colors.primary;
        document.getElementById('seColorSecondary').value = this.colors.secondary;
        document.getElementById('seColorAccent').value = this.colors.accent;
        
        this.generateSprite();
    }
    
    updatePreviewInfo(type, subtype, tier, rarity) {
        const info = document.getElementById('sePreviewInfo');
        if (!info) return;
        
        info.innerHTML = `
            <div class="preview-info-item">
                <span class="label">Type:</span>
                <span class="value">${type}</span>
            </div>
            <div class="preview-info-item">
                <span class="label">Subtype:</span>
                <span class="value">${subtype}</span>
            </div>
            ${tier !== 'normal' ? `
            <div class="preview-info-item">
                <span class="label">Tier:</span>
                <span class="value" style="color: ${tier === 'boss' ? '#e74c3c' : '#f39c12'}">${tier.toUpperCase()}</span>
            </div>
            ` : ''}
            ${rarity !== 'common' ? `
            <div class="preview-info-item">
                <span class="label">Rarity:</span>
                <span class="value" style="color: ${this.getRarityColor(rarity)}">${rarity}</span>
            </div>
            ` : ''}
        `;
    }
    
    exportPng() {
        if (!this.currentSprite) {
            this.showToast('Generate a sprite first', 'warning');
            return;
        }
        
        const link = document.createElement('a');
        link.download = `${this.currentSprite.type}_${this.currentSprite.subtype}.png`;
        link.href = this.currentSprite.dataUrl;
        link.click();
        
        this.showToast('PNG exported', 'success');
    }
    
    exportJson() {
        if (!this.currentSprite) {
            this.showToast('Generate a sprite first', 'warning');
            return;
        }
        
        const data = {
            type: this.currentSprite.type,
            subtype: this.currentSprite.subtype,
            tier: this.currentSprite.tier,
            rarity: this.currentSprite.rarity,
            colors: this.currentSprite.colors,
            sprite_id: `${this.currentSprite.type}_${this.currentSprite.subtype}_${Date.now()}`,
            created_at: new Date().toISOString()
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.download = `sprite_${this.currentSprite.subtype}.json`;
        link.href = URL.createObjectURL(blob);
        link.click();
        
        this.showToast('JSON exported', 'success');
    }
    
    loadSpriteLibrary() {
        const grid = document.getElementById('seLibraryGrid');
        if (!grid) return;
        
        // Generate initial sprites
        const initialSprites = [
            { type: 'character', subtype: 'warrior' },
            { type: 'character', subtype: 'mage' },
            { type: 'monster', subtype: 'slime' },
            { type: 'monster', subtype: 'skeleton' },
            { type: 'monster', subtype: 'demon' },
            { type: 'item', subtype: 'sword' },
            { type: 'item', subtype: 'potion' },
            { type: 'item', subtype: 'gem' },
            { type: 'tile', subtype: 'grass' },
            { type: 'tile', subtype: 'stone' }
        ];
        
        grid.innerHTML = initialSprites.map(s => `
            <div class="sprite-item" data-type="${s.type}" data-subtype="${s.subtype}">
                <div class="sprite-preview" style="background: ${this.colors.primary}20;">
                    <span>${s.subtype}</span>
                </div>
                <span class="sprite-name">${s.subtype}</span>
            </div>
        `).join('');
        
        // Add click handlers
        grid.querySelectorAll('.sprite-item').forEach(item => {
            item.addEventListener('click', () => {
                const type = item.dataset.type;
                const subtype = item.dataset.subtype;
                
                document.getElementById('seSpriteType').value = type;
                this.updateSubtypes(type);
                setTimeout(() => {
                    document.getElementById('seSubtype').value = subtype;
                }, 0);
                this.generateSprite();
            });
        });
    }
    
    filterLibrary(filter) {
        const grid = document.getElementById('seLibraryGrid');
        if (!grid) return;
        
        grid.querySelectorAll('.sprite-item').forEach(item => {
            if (filter === 'all' || item.dataset.type === filter) {
                item.style.display = '';
            } else {
                item.style.display = 'none';
            }
        });
    }
    
    searchLibrary(query) {
        const grid = document.getElementById('seLibraryGrid');
        if (!grid) return;
        
        const q = query.toLowerCase();
        grid.querySelectorAll('.sprite-item').forEach(item => {
            const name = item.dataset.subtype.toLowerCase();
            if (name.includes(q)) {
                item.style.display = '';
            } else {
                item.style.display = 'none';
            }
        });
    }
    
    showToast(message, type = 'info') {
        if (window.AdminToast) {
            AdminToast.show(message, type);
        }
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    window.SpriteEditor = new SpriteEditor();
});
