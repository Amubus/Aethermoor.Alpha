/**
 * Aethermoor - Targeting System
 * 
 * Handles single target selection, AoE targeting (cone, circle, line, rectangle),
 * target validation, and target indicators.
 */

class TargetingSystem {
    constructor() {
        this.currentTarget = null;
        this.targetMode = 'single'; // single, cone, circle, line, rectangle
        this.targetPosition = null;
        this.targetEntities = [];
        
        this.targetIndicators = new Map();
        this.rangeIndicator = null;
        this.aoeIndicator = null;
        
        this.settings = {
            autoTargetLastHit: false,
            showTargetHealth: true,
            showTargetName: true,
            showTargetLevel: true,
            targetSortOrder: 'distance', // distance, health, threat
            assistOnTarget: true
        };
        
        this.skillRanges = new Map();
        this.aoeShapes = new Map();
        
        this.callbacks = {
            onTargetChange: [],
            onTargetValid: [],
            onTargetInvalid: [],
            onAoESelect: []
        };
        
        this._boundAoEMouseMove = null;
        this._boundAoEClick = null;
    }
    
    init() {
        this._bindEvents();
        console.log('[TargetingSystem] Initialized');
    }
    
    _bindEvents() {
        const canvas = document.getElementById('game-canvas');
        
        if (canvas) {
            canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        }
    }
    
    // ============================================================
    // Target Selection
    // ============================================================
    
    handleTargetSelect(data) {
        const entity = data.entity;
        if (entity && this.isValidTarget(entity)) {
            this.setTarget(entity);
        }
    }
    
    handleCanvasClick(e) {
        if (this.targetMode !== 'single') return;
        
        const worldPos = this.screenToWorld(e.clientX, e.clientY);
        const entity = this.getEntityAtPosition(worldPos.x, worldPos.y);
        
        if (entity && this.isValidTarget(entity)) {
            this.setTarget(entity);
        } else if (!e.shiftKey) {
            this.clearTarget();
        }
    }
    
    setTarget(entity) {
        const previousTarget = this.currentTarget;
        this.currentTarget = entity;
        
        this._triggerCallbacks('onTargetChange', { previous: previousTarget, current: entity });
        
        if (entity) {
            this._triggerCallbacks('onTargetValid', entity);
            this.showTargetIndicator(entity);
        }
    }
    
    clearTarget() {
        const previousTarget = this.currentTarget;
        this.currentTarget = null;
        
        this._triggerCallbacks('onTargetChange', { previous: previousTarget, current: null });
        this.hideTargetIndicator();
    }
    
    getTarget() {
        return this.currentTarget;
    }
    
    isValidTarget(entity) {
        if (!entity) return false;
        if (entity.isDead || entity.hp <= 0) return false;
        if (entity.isPlayer && !entity.isHostile) return false;
        return true;
    }
    
    // ============================================================
    // AoE Targeting
    // ============================================================
    
    startAoETargeting(shape, skillRange, skillData = {}) {
        this.targetMode = shape;
        this.currentSkillRange = skillRange;
        this.currentSkillData = skillData;
        this.targetPosition = null;
        this.targetEntities = [];
        
        this._createAoEIndicator(shape, skillRange);
        
        const canvas = document.getElementById('game-canvas');
        if (canvas) {
            this._boundAoEMouseMove = this._onAoEMouseMove.bind(this);
            this._boundAoEClick = this._onAoEClick.bind(this);
            canvas.addEventListener('mousemove', this._boundAoEMouseMove);
            canvas.addEventListener('click', this._boundAoEClick);
        }
    }
    
    cancelAoETargeting() {
        this.targetMode = 'single';
        this.currentSkillRange = null;
        this.currentSkillData = null;
        this.targetPosition = null;
        this.targetEntities = [];
        
        this._destroyAoEIndicator();
        
        const canvas = document.getElementById('game-canvas');
        if (canvas) {
            if (this._boundAoEMouseMove) {
                canvas.removeEventListener('mousemove', this._boundAoEMouseMove);
            }
            if (this._boundAoEClick) {
                canvas.removeEventListener('click', this._boundAoEClick);
            }
        }
    }
    
    _onAoEMouseMove(e) {
        const worldPos = this.screenToWorld(e.clientX, e.clientY);
        this.targetPosition = worldPos;
        this._updateAoEIndicator();
        this._updateAoETargets();
    }
    
    _onAoEClick(e) {
        if (this.targetMode === 'single') return;
        
        const worldPos = this.screenToWorld(e.clientX, e.clientY);
        this.targetPosition = worldPos;
        this._updateAoETargets();
        
        if (this.targetEntities.length > 0 || this.currentSkillData.allowEmpty) {
            this._triggerCallbacks('onAoESelect', {
                shape: this.targetMode,
                position: worldPos,
                targets: this.targetEntities,
                skillData: this.currentSkillData
            });
        }
        
        this.cancelAoETargeting();
    }
    
    _updateAoETargets() {
        if (!this.targetPosition) return;
        
        this.targetEntities = [];
        
        const entities = window.GameState?.entities || [];
        const range = this.currentSkillRange || 10;
        
        switch (this.targetMode) {
            case 'circle':
                this.targetEntities = entities.filter(e => {
                    const dist = this.distance(this.targetPosition, { x: e.x, y: e.y });
                    return dist <= range && this.isValidTarget(e);
                });
                break;
                
            case 'cone':
                this.targetEntities = this._getConeTargets(this.targetPosition, range);
                break;
                
            case 'line':
                this.targetEntities = this._getLineTargets(this.targetPosition, range);
                break;
                
            case 'rectangle':
                this.targetEntities = this._getRectangleTargets(this.targetPosition, range);
                break;
        }
    }
    
    _getConeTargets(origin, range) {
        const entities = window.GameState?.entities || [];
        const player = window.GameState?.player;
        if (!player) return [];
        
        const playerAngle = player.angle || 0;
        const coneAngle = this.currentSkillData.angle || 45;
        
        return entities.filter(e => {
            const dist = this.distance(origin, { x: e.x, y: e.y });
            if (dist > range) return false;
            
            const angle = Math.atan2(e.y - origin.y, e.x - origin.x);
            const angleDiff = Math.abs(this.normalizeAngle(angle - playerAngle));
            
            return angleDiff <= coneAngle * Math.PI / 180 && this.isValidTarget(e);
        });
    }
    
    _getLineTargets(origin, range) {
        const entities = window.GameState?.entities || [];
        const player = window.GameState?.player;
        if (!player) return [];
        
        const playerAngle = player.angle || 0;
        const lineWidth = this.currentSkillData.width || 5;
        
        return entities.filter(e => {
            const dist = this.pointToLineDistance(origin, playerAngle, { x: e.x, y: e.y });
            if (dist > lineWidth) return false;
            
            const forwardDist = this.projectPointOnLine(origin, playerAngle, { x: e.x, y: e.y });
            return forwardDist >= 0 && forwardDist <= range && this.isValidTarget(e);
        });
    }
    
    _getRectangleTargets(origin, range) {
        const entities = window.GameState?.entities || [];
        const width = this.currentSkillData.width || 5;
        
        return entities.filter(e => {
            const dx = Math.abs(e.x - origin.x);
            const dy = Math.abs(e.y - origin.y);
            return dx <= range && dy <= width && this.isValidTarget(e);
        });
    }
    
    // ============================================================
    // AoE Indicator Rendering
    // ============================================================
    
    _createAoEIndicator(shape, range) {
        this._destroyAoEIndicator();
        
        const canvas = document.getElementById('game-canvas');
        if (!canvas) return;
        
        this.aoeIndicator = {
            shape: shape,
            range: range,
            position: null,
            color: 'rgba(255, 200, 0, 0.3)',
            borderColor: 'rgba(255, 200, 0, 0.8)'
        };
        
        this._renderAoEIndicator();
    }
    
    _updateAoEIndicator() {
        this._renderAoEIndicator();
    }
    
    _renderAoEIndicator() {
        if (!this.aoeIndicator || !this.targetPosition) return;
        
        const canvas = document.getElementById('game-canvas');
        const ctx = canvas?.getContext('2d');
        if (!ctx) return;
        
        ctx.save();
        
        const screenPos = this.worldToScreen(this.targetPosition.x, this.targetPosition.y);
        const range = this.aoeIndicator.range * (window.Camera?.pixelsPerUnit || 32);
        
        ctx.fillStyle = this.aoeIndicator.color;
        ctx.strokeStyle = this.aoeIndicator.borderColor;
        ctx.lineWidth = 2;
        
        switch (this.aoeIndicator.shape) {
            case 'circle':
                ctx.beginPath();
                ctx.arc(screenPos.x, screenPos.y, range, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                
                ctx.fillStyle = this.aoeIndicator.borderColor;
                ctx.beginPath();
                ctx.arc(screenPos.x, screenPos.y, 5, 0, Math.PI * 2);
                ctx.fill();
                break;
                
            case 'cone':
                const player = window.GameState?.player;
                const angle = player?.angle || 0;
                const coneAngle = (this.currentSkillData?.angle || 45) * Math.PI / 180;
                
                ctx.beginPath();
                ctx.moveTo(screenPos.x, screenPos.y);
                ctx.arc(screenPos.x, screenPos.y, range, angle - coneAngle / 2, angle + coneAngle / 2);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                break;
                
            case 'line':
                const width = (this.currentSkillData?.width || 5) * (window.Camera?.pixelsPerUnit || 32);
                const playerAngle = window.GameState?.player?.angle || 0;
                
                ctx.translate(screenPos.x, screenPos.y);
                ctx.rotate(playerAngle);
                ctx.fillRect(-width / 2, 0, width, range);
                ctx.strokeRect(-width / 2, 0, width, range);
                break;
                
            case 'rectangle':
                const rectW = range * 2;
                const rectH = (this.currentSkillData?.width || 5) * (window.Camera?.pixelsPerUnit || 32);
                
                ctx.fillRect(screenPos.x - rectW / 2, screenPos.y - rectH / 2, rectW, rectH);
                ctx.strokeRect(screenPos.x - rectW / 2, screenPos.y - rectH / 2, rectW, rectH);
                break;
        }
        
        this.targetEntities.forEach(entity => {
            const eScreen = this.worldToScreen(entity.x, entity.y);
            ctx.fillStyle = 'rgba(255, 50, 50, 0.5)';
            ctx.beginPath();
            ctx.arc(eScreen.x, eScreen.y, 10, 0, Math.PI * 2);
            ctx.fill();
        });
        
        ctx.restore();
    }
    
    _destroyAoEIndicator() {
        this.aoeIndicator = null;
    }
    
    // ============================================================
    // Target Indicators
    // ============================================================
    
    showTargetIndicator(entity) {
        this.hideTargetIndicator();
        
        if (!entity) return;
        
        this.targetIndicator = {
            entity: entity,
            pulse: 0
        };
    }
    
    hideTargetIndicator() {
        this.targetIndicator = null;
    }
    
    renderTargetIndicator(ctx) {
        if (!this.targetIndicator || !this.currentTarget) return;
        
        const entity = this.currentTarget;
        const screenPos = this.worldToScreen(entity.x, entity.y - entity.height / 2 - 20);
        
        this.targetIndicator.pulse += 0.1;
        const pulseScale = 1 + Math.sin(this.targetIndicator.pulse) * 0.1;
        
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.scale(pulseScale, pulseScale);
        
        ctx.strokeStyle = '#ff4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(0, -25);
        ctx.moveTo(0, 20);
        ctx.lineTo(0, 25);
        ctx.moveTo(-20, 0);
        ctx.lineTo(-25, 0);
        ctx.moveTo(20, 0);
        ctx.lineTo(25, 0);
        ctx.stroke();
        
        if (this.showTargetHealth && entity.maxHp) {
            const barWidth = 50;
            const barHeight = 6;
            const hpPercent = entity.hp / entity.maxHp;
            
            ctx.fillStyle = '#333';
            ctx.fillRect(-barWidth / 2, 30, barWidth, barHeight);
            
            ctx.fillStyle = hpPercent > 0.5 ? '#2ecc71' : hpPercent > 0.25 ? '#f1c40f' : '#e74c3c';
            ctx.fillRect(-barWidth / 2, 30, barWidth * hpPercent, barHeight);
        }
        
        ctx.restore();
    }
    
    // ============================================================
    // Range Indicator
    // ============================================================
    
    showRangeIndicator(x, y, range, color = 'rgba(255, 255, 255, 0.2)') {
        this.rangeIndicator = { x, y, range, color };
    }
    
    hideRangeIndicator() {
        this.rangeIndicator = null;
    }
    
    renderRangeIndicator(ctx) {
        if (!this.rangeIndicator) return;
        
        const screenPos = this.worldToScreen(this.rangeIndicator.x, this.rangeIndicator.y);
        const range = this.rangeIndicator.range * (window.Camera?.pixelsPerUnit || 32);
        
        ctx.save();
        ctx.strokeStyle = this.rangeIndicator.color;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, range, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }
    
    // ============================================================
    // Utility Functions
    // ============================================================
    
    screenToWorld(screenX, screenY) {
        if (!window.Camera) return { x: screenX, y: screenY };
        
        const canvas = document.getElementById('game-canvas');
        const rect = canvas.getBoundingClientRect();
        const canvasX = screenX - rect.left;
        const canvasY = screenY - rect.top;
        
        const camera = window.Camera;
        return {
            x: (canvasX / camera.zoom) + camera.x - canvas.width / (2 * camera.zoom),
            y: (canvasY / camera.zoom) + camera.y - canvas.height / (2 * camera.zoom)
        };
    }
    
    worldToScreen(worldX, worldY) {
        if (!window.Camera) return { x: worldX, y: worldY };
        
        const canvas = document.getElementById('game-canvas');
        const camera = window.Camera;
        
        return {
            x: (worldX - camera.x + canvas.width / (2 * camera.zoom)) * camera.zoom,
            y: (worldY - camera.y + canvas.height / (2 * camera.zoom)) * camera.zoom
        };
    }
    
    getEntityAtPosition(x, y) {
        const entities = window.GameState?.entities || [];
        const clickRadius = 20;
        
        let closest = null;
        let closestDist = Infinity;
        
        for (const entity of entities) {
            const dist = Math.sqrt((entity.x - x) ** 2 + (entity.y - y) ** 2);
            if (dist < closestDist && dist < clickRadius) {
                closest = entity;
                closestDist = dist;
            }
        }
        
        return closest;
    }
    
    distance(a, b) {
        return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
    }
    
    normalizeAngle(angle) {
        while (angle > Math.PI) angle -= Math.PI * 2;
        while (angle < -Math.PI) angle += Math.PI * 2;
        return angle;
    }
    
    pointToLineDistance(lineOrigin, lineAngle, point) {
        const dx = Math.cos(lineAngle);
        const dy = Math.sin(lineAngle);
        const t = (point.x - lineOrigin.x) * dx + (point.y - lineOrigin.y) * dy;
        const projX = lineOrigin.x + t * dx;
        const projY = lineOrigin.y + t * dy;
        return Math.sqrt((point.x - projX) ** 2 + (point.y - projY) ** 2);
    }
    
    projectPointOnLine(lineOrigin, lineAngle, point) {
        const dx = Math.cos(lineAngle);
        const dy = Math.sin(lineAngle);
        return (point.x - lineOrigin.x) * dx + (point.y - lineOrigin.y) * dy;
    }
    
    // ============================================================
    // Callbacks
    // ============================================================
    
    onTargetChange(callback) {
        this.callbacks.onTargetChange.push(callback);
    }
    
    onTargetValid(callback) {
        this.callbacks.onTargetValid.push(callback);
    }
    
    onTargetInvalid(callback) {
        this.callbacks.onTargetInvalid.push(callback);
    }
    
    onAoESelect(callback) {
        this.callbacks.onAoESelect.push(callback);
    }
    
    _triggerCallbacks(event, data) {
        const callbacks = this.callbacks[event] || [];
        callbacks.forEach(cb => cb(data));
    }
    
    // ============================================================
    // Settings
    // ============================================================
    
    setSetting(key, value) {
        if (key in this.settings) {
            this.settings[key] = value;
        }
    }
    
    getSetting(key) {
        return this.settings[key];
    }
}

window.TargetingSystem = new TargetingSystem();
