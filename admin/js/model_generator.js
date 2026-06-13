/**
 * Aethermoor Admin Panel - Character Model Generator
 * Prompt-based sprite generation interface with full sprite_definition.json structure
 */

(function() {
    'use strict';

    let currentDefinition = null;
    let generatedSprites = [];

    function init() {
        setupEventListeners();
        checkSpriteStatus();
    }

    function setupEventListeners() {
        const generateBtn = document.getElementById('mgGenerateBtn');
        if (generateBtn) generateBtn.addEventListener('click', generatePreview);

        const saveTemplateBtn = document.getElementById('mgSaveTemplateBtn');
        if (saveTemplateBtn) saveTemplateBtn.addEventListener('click', saveTemplate);

        const exportSheetBtn = document.getElementById('mgExportSheetBtn');
        if (exportSheetBtn) exportSheetBtn.addEventListener('click', exportSpriteSheet);

        const exportJsonBtn = document.getElementById('mgExportJsonBtn');
        if (exportJsonBtn) exportJsonBtn.addEventListener('click', exportJsonDefinition);

        const assignClassBtn = document.getElementById('mgAssignClassBtn');
        if (assignClassBtn) assignClassBtn.addEventListener('click', assignToClass);
    }

    /**
     * Generate sprite preview from parameters
     */
    async function generatePreview() {
        const prompt = document.getElementById('mgPrompt')?.value?.trim();
        const charClass = document.getElementById('mgClass')?.value;
        const gender = document.getElementById('mgGender')?.value;
        const style = document.getElementById('mgStyle')?.value;
        const size = document.getElementById('mgSize')?.value;

        const colors = {
            primary: document.getElementById('mgColorPrimary')?.value,
            secondary: document.getElementById('mgColorSecondary')?.value,
            accent: document.getElementById('mgColorAccent')?.value,
            skin: document.getElementById('mgColorSkin')?.value,
            hair: document.getElementById('mgColorHair')?.value
        };

        const animations = {
            idle: document.getElementById('mgFrameIdle')?.checked,
            walk: document.getElementById('mgFrameWalk')?.checked,
            attack: document.getElementById('mgFrameAttack')?.checked,
            hurt: document.getElementById('mgFrameHurt')?.checked,
            death: document.getElementById('mgFrameDeath')?.checked,
            cast: document.getElementById('mgFrameCast')?.checked,
            victory: document.getElementById('mgFrameVictory')?.checked
        };

        const layers = {
            body: document.getElementById('mgLayerBody')?.checked,
            armor: document.getElementById('mgLayerArmor')?.checked,
            weapon: document.getElementById('mgLayerWeapon')?.checked,
            effects: document.getElementById('mgLayerEffects')?.checked,
            companions: document.getElementById('mgLayerCompanions')?.checked,
            mount: document.getElementById('mgLayerMount')?.checked,
            aura: document.getElementById('mgLayerAura')?.checked
        };

        if (!prompt && !charClass) {
            showToast('warning', 'Missing Parameters', 'Please enter a description or select a class.');
            return;
        }

        const [width, height] = size.split('x').map(Number);

        // Build sprite definition structure
        currentDefinition = {
            metadata: {
                name: prompt || `${charClass}_${gender}_sprite`,
                class: charClass || 'unknown',
                gender: gender,
                style: style,
                version: '1.0.0',
                createdAt: new Date().toISOString(),
                author: window.getCurrentAdmin()?.username || 'admin'
            },
            sprite: {
                dimensions: { width, height },
                pixel_ratio: 1,
                color_palette: colors
            },
            layers: Object.entries(layers)
                .filter(([, enabled]) => enabled)
                .map(([name]) => ({
                    name,
                    order: Object.keys(layers).indexOf(name),
                    visible: true,
                    blend_mode: name === 'effects' || name === 'aura' ? 'additive' : 'normal',
                    offset: { x: 0, y: 0 }
                })),
            animations: Object.entries(animations)
                .filter(([, enabled]) => enabled)
                .reduce((acc, [name]) => {
                    acc[name] = {
                        frames: getFrameCount(name),
                        frame_duration: 100,
                        loop: name !== 'death' && name !== 'victory',
                        pivot: { x: Math.floor(width / 2), y: Math.floor(height / 2) }
                    };
                    return acc;
                }, {}),
            generation_params: {
                prompt,
                style,
                seed: Math.floor(Math.random() * 999999),
                parameters: {
                    class: charClass,
                    gender,
                    colors,
                    layers: Object.keys(layers).filter(k => layers[k]),
                    animations: Object.keys(animations).filter(k => animations[k])
                }
            }
        };

        // Render preview on canvas
        renderPreviewCanvas(currentDefinition);

        // Update JSON output
        const outputJson = document.getElementById('mgOutputJson');
        if (outputJson) {
            outputJson.textContent = JSON.stringify(currentDefinition, null, 2);
        }

        // Update preview info
        const previewInfo = document.getElementById('mgPreviewInfo');
        if (previewInfo) {
            const animCount = Object.keys(currentDefinition.animations).length;
            const layerCount = currentDefinition.layers.length;
            previewInfo.innerHTML = `
                <div class="form-row">
                    <div><strong>Size:</strong> ${width}x${height}</div>
                    <div><strong>Animations:</strong> ${animCount}</div>
                    <div><strong>Layers:</strong> ${layerCount}</div>
                    <div><strong>Total Frames:</strong> ${Object.values(currentDefinition.animations).reduce((sum, a) => sum + a.frames, 0)}</div>
                </div>
            `;
        }

        // Hide placeholder, show canvas
        const placeholder = document.querySelector('.mg-preview-placeholder');
        const canvas = document.getElementById('mgPreviewCanvas');
        if (placeholder) placeholder.style.display = 'none';
        if (canvas) canvas.style.display = 'block';

        showToast('success', 'Preview Generated', `Sprite definition created with ${animCount} animations.`);
    }

    /**
     * Get frame count for animation type
     */
    function getFrameCount(animType) {
        const frameCounts = {
            idle: 4,
            walk: 6,
            attack: 4,
            hurt: 3,
            death: 6,
            cast: 5,
            victory: 4
        };
        return frameCounts[animType] || 4;
    }

    /**
     * Render sprite preview on canvas
     */
    function renderPreviewCanvas(definition) {
        const canvas = document.getElementById('mgPreviewCanvas');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const { width, height } = definition.sprite.dimensions;
        const { primary, secondary, accent, skin, hair } = definition.sprite.color_palette;

        canvas.width = Math.max(256, width * 4);
        canvas.height = Math.max(256, height * 4);

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw grid background
        ctx.fillStyle = '#0f1629';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const scale = Math.min(canvas.width / (width * 4), canvas.height / (height * 4));
        const offsetX = (canvas.width - width * scale) / 2;
        const offsetY = (canvas.height - height * scale) / 2;

        // Draw character silhouette based on class
        drawCharacterSilhouette(ctx, definition, offsetX, offsetY, scale);

        // Draw animation frame indicator
        const animNames = Object.keys(definition.animations);
        if (animNames.length > 0) {
            ctx.fillStyle = '#ffd700';
            ctx.font = '12px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`Animation: ${animNames[0]} (${definition.animations[animNames[0]].frames} frames)`, canvas.width / 2, canvas.height - 15);
        }
    }

    /**
     * Draw a character silhouette on the canvas
     */
    function drawCharacterSilhouette(ctx, definition, offsetX, offsetY, scale) {
        const { width, height } = definition.sprite.dimensions;
        const { primary, secondary, skin, hair } = definition.sprite.color_palette;
        const charClass = definition.metadata.class;

        const cx = offsetX + (width * scale) / 2;
        const baseY = offsetY + height * scale;

        // Body
        ctx.fillStyle = skin;
        const bodyWidth = width * 0.3 * scale;
        const bodyHeight = height * 0.4 * scale;
        ctx.fillRect(cx - bodyWidth / 2, baseY - bodyHeight * 1.5, bodyWidth, bodyHeight);

        // Head
        ctx.fillStyle = skin;
        const headSize = width * 0.2 * scale;
        ctx.beginPath();
        ctx.arc(cx, baseY - bodyHeight * 1.5 - headSize / 2, headSize / 2, 0, Math.PI * 2);
        ctx.fill();

        // Hair
        ctx.fillStyle = hair;
        ctx.beginPath();
        ctx.arc(cx, baseY - bodyHeight * 1.5 - headSize / 2, headSize / 2, Math.PI, Math.PI * 2);
        ctx.fill();

        // Legs
        ctx.fillStyle = primary;
        const legWidth = width * 0.1 * scale;
        const legHeight = height * 0.35 * scale;
        ctx.fillRect(cx - bodyWidth / 2, baseY - bodyHeight, legWidth, legHeight);
        ctx.fillRect(cx + bodyWidth / 2 - legWidth, baseY - bodyHeight, legWidth, legHeight);

        // Class-specific features
        ctx.fillStyle = secondary;
        switch (charClass) {
            case 'warrior':
                // Shield and sword
                ctx.fillRect(cx - bodyWidth, baseY - bodyHeight * 1.3, bodyWidth * 0.5, bodyHeight * 0.6);
                ctx.fillRect(cx + bodyWidth / 2, baseY - bodyHeight * 1.8, bodyWidth * 0.15, bodyHeight * 0.8);
                break;
            case 'mage':
                // Staff
                ctx.fillRect(cx + bodyWidth / 2, baseY - bodyHeight * 2, bodyWidth * 0.1, bodyHeight * 1.2);
                // Glow effect
                ctx.fillStyle = 'rgba(255, 215, 0, 0.3)';
                ctx.beginPath();
                ctx.arc(cx + bodyWidth / 2 + bodyWidth * 0.05, baseY - bodyHeight * 2, bodyWidth * 0.3, 0, Math.PI * 2);
                ctx.fill();
                break;
            case 'ranger':
                // Bow
                ctx.strokeStyle = secondary;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(cx + bodyWidth, baseY - bodyHeight * 1.3, bodyHeight * 0.4, -Math.PI / 2, Math.PI / 2);
                ctx.stroke();
                break;
            case 'rogue':
                // Dual daggers
                ctx.fillRect(cx - bodyWidth * 0.8, baseY - bodyHeight * 1.2, bodyWidth * 0.1, bodyHeight * 0.4);
                ctx.fillRect(cx + bodyWidth * 0.7, baseY - bodyHeight * 1.2, bodyWidth * 0.1, bodyHeight * 0.4);
                break;
            case 'cleric':
                // Holy symbol
                ctx.fillStyle = 'rgba(255, 215, 0, 0.4)';
                ctx.beginPath();
                ctx.arc(cx, baseY - bodyHeight * 1.8, bodyWidth * 0.3, 0, Math.PI * 2);
                ctx.fill();
                break;
            case 'necromancer':
                // Dark aura
                ctx.fillStyle = 'rgba(74, 14, 78, 0.3)';
                ctx.beginPath();
                ctx.arc(cx, baseY - bodyHeight, bodyWidth * 1.5, 0, Math.PI * 2);
                ctx.fill();
                break;
        }

        // Armor layer
        if (definition.layers.find(l => l.name === 'armor')) {
            ctx.fillStyle = primary;
            ctx.globalAlpha = 0.7;
            ctx.fillRect(cx - bodyWidth * 0.6, baseY - bodyHeight * 1.4, bodyWidth * 1.2, bodyHeight * 0.7);
            ctx.globalAlpha = 1;
        }

        // Weapon layer
        if (definition.layers.find(l => l.name === 'weapon')) {
            ctx.fillStyle = secondary;
            ctx.fillRect(cx + bodyWidth * 0.8, baseY - bodyHeight * 1.8, bodyWidth * 0.12, bodyHeight * 0.9);
        }

        // Effects layer
        if (definition.layers.find(l => l.name === 'effects')) {
            ctx.fillStyle = 'rgba(255, 215, 0, 0.15)';
            ctx.beginPath();
            ctx.arc(cx, baseY - bodyHeight, bodyWidth * 2, 0, Math.PI * 2);
            ctx.fill();
        }

        // Aura layer
        if (definition.layers.find(l => l.name === 'aura')) {
            const gradient = ctx.createRadialGradient(cx, baseY - bodyHeight, 0, cx, baseY - bodyHeight, bodyWidth * 2.5);
            gradient.addColorStop(0, 'rgba(74, 14, 78, 0.3)');
            gradient.addColorStop(1, 'rgba(74, 14, 78, 0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(cx, baseY - bodyHeight, bodyWidth * 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    /**
     * Save as template
     */
    async function saveTemplate() {
        if (!currentDefinition) {
            showToast('warning', 'No Definition', 'Generate a preview first before saving.');
            return;
        }

        const name = prompt('Template name:', currentDefinition.metadata.name);
        if (!name) return;

        try {
            await window.adminApi('/model-generator/templates', {
                method: 'POST',
                body: JSON.stringify({
                    name,
                    definition: currentDefinition
                })
            });
            showToast('success', 'Template Saved', `Template "${name}" has been saved.`);
        } catch (error) {
            showToast('error', 'Save Failed', error.message);
        }
    }

    /**
     * Export sprite sheet as PNG
     */
    function exportSpriteSheet() {
        if (!currentDefinition) {
            showToast('warning', 'No Definition', 'Generate a preview first.');
            return;
        }

        const canvas = document.getElementById('mgPreviewCanvas');
        if (!canvas) return;

        canvas.toBlob((blob) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${currentDefinition.metadata.name}_spritesheet.png`;
            a.click();
            URL.revokeObjectURL(url);
            showToast('success', 'Exported', 'Sprite sheet exported as PNG.');
        }, 'image/png');
    }

    /**
     * Export JSON definition
     */
    function exportJsonDefinition() {
        if (!currentDefinition) {
            showToast('warning', 'No Definition', 'Generate a preview first.');
            return;
        }

        const json = JSON.stringify(currentDefinition, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${currentDefinition.metadata.name}_definition.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('success', 'Exported', 'Sprite definition exported as JSON.');
    }

    /**
     * Assign sprite to class
     */
    async function assignToClass() {
        if (!currentDefinition) {
            showToast('warning', 'No Definition', 'Generate a preview first.');
            return;
        }

        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return;
        }

        const charClass = currentDefinition.metadata.class;
        if (!charClass) {
            showToast('error', 'No Class', 'Please select a class before assigning.');
            return;
        }

        const confirmed = await window.confirmAction(`Assign this sprite definition to the "${charClass}" class? This will overwrite the existing definition.`);
        if (!confirmed) return;

        try {
            await window.adminApi(`/model-generator/classes/${charClass}/sprite`, {
                method: 'PUT',
                body: JSON.stringify({ definition: currentDefinition })
            });
            showToast('success', 'Assigned', `Sprite definition assigned to ${charClass} class.`);
        } catch (error) {
            showToast('error', 'Assign Failed', error.message);
        }
    }

    /**
     * Build complete sprite_definition.json structure
     */
    function buildSpriteDefinition(params) {
        return {
            version: '1.0.0',
            metadata: {
                name: params.name,
                class: params.class,
                gender: params.gender,
                author: params.author,
                createdAt: new Date().toISOString()
            },
            sprite: {
                dimensions: params.dimensions,
                pixel_ratio: params.pixelRatio || 1,
                color_palette: params.colors
            },
            layers: params.layers.map((layer, i) => ({
                name: layer.name,
                order: i,
                visible: layer.visible !== false,
                blend_mode: layer.blendMode || 'normal',
                offset: layer.offset || { x: 0, y: 0 }
            })),
            animations: params.animations.reduce((acc, anim) => {
                acc[anim.name] = {
                    frames: anim.frames,
                    frame_duration: anim.frameDuration || 100,
                    loop: anim.loop !== false,
                    pivot: anim.pivot || { x: 0, y: 0 }
                };
                return acc;
            }, {}),
            generation_params: params.generationParams || {}
        };
    }

    function showToast(type, title, message) {
        if (window.showToast) window.showToast(type, title, message);
    }

    /**
     * Generate base class sprites server-side
     */
    async function generateBaseSprites() {
        if (!window.checkPermission(2)) {
            showToast('error', 'Access Denied', 'This action requires admin level 2+.');
            return { success: false, error: 'Insufficient permissions' };
        }

        try {
            showToast('info', 'Generating...', 'Generating base class sprites. This may take a moment...');
            
            const response = await window.adminApi('/sprites/generate', {
                method: 'POST'
            });

            if (response.success) {
                showToast('success', 'Sprites Generated', 'Base class sprites have been generated successfully!');
                await checkSpriteStatus();
            } else {
                showToast('error', 'Generation Failed', response.error || 'Unknown error');
            }
            
            return response;
        } catch (error) {
            showToast('error', 'Generation Failed', error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Check sprite generation status
     */
    async function checkSpriteStatus() {
        try {
            const response = await window.adminApi('/sprites/status');
            if (response.success) {
                const statusEl = document.getElementById('spriteStatus');
                if (statusEl) {
                    statusEl.innerHTML = `
                        <div class="form-group">
                            <label>Generated Sprites (${response.sprite_count} files)</label>
                            <div style="max-height: 200px; overflow-y: auto;">
                                ${response.sprites.map(s => `<span class="badge badge-info" style="margin: 2px;">${escapeHtml(s)}</span>`).join('')}
                                ${response.sprite_count > 20 ? `<p class="text-muted">...and ${response.sprite_count - 20} more</p>` : ''}
                            </div>
                        </div>
                    `;
                }
            }
            return response;
        } catch (error) {
            showToast('error', 'Status Check Failed', error.message);
            return { success: false, error: error.message };
        }
    }

    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    window.ModelGenerator = {
        init,
        generatePreview,
        saveTemplate,
        exportSpriteSheet,
        exportJsonDefinition,
        assignToClass,
        generateBaseSprites,
        checkSpriteStatus,
        buildSpriteDefinition,
        getCurrentDefinition: () => currentDefinition
    };
})();
