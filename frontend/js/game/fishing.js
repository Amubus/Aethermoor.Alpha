/**
 * Aethermoor - Fishing Mini-game UI
 * Fishing with casting, bite indicator, timing bar, catch display, and history.
 * Integrates with GameState, GameAPI, PanelManager, NotificationManager, TooltipManager.
 */

class FishingUI {
  constructor() {
    this.isFishing = false;
    this.fishingState = 'idle';
    this.castTimer = 0;
    this.waitTimer = 0;
    this.biteWindow = 0;
    this.reelBar = { position: 0, speed: 0, targetSize: 0.2 };
    this.catchHistory = [];
    this.currentCatch = null;
    this.fishingSpot = null;
    this.container = null;
    this.canvas = null;
    this.ctx = null;
    this._animFrameId = null;
    this._lastTimestamp = 0;
    this._biteClicked = false;
    this._reelClicks = 0;
    this._totalCasts = 0;
    this._totalCatches = 0;
    this._totalEscapes = 0;
  }

  init() {
    this.container = document.getElementById('fishing-panel');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'fishing-panel';
      this.container.className = 'panel fishing-panel';
      document.body.appendChild(this.container);
    }

    this._buildFishingUI();
    this._bindEvents();
  }

  _buildFishingUI() {
    this.container.innerHTML = `
      <div class="fishing-header">
        <h3>Fishing</h3>
        <span id="fishing-state-indicator" class="fishing-state-indicator">Idle</span>
      </div>
      <div id="fishing-spot-info" class="fishing-spot-info hidden">
        <span id="fishing-spot-name"></span>
        <span id="fishing-spot-level"></span>
      </div>
      <div id="fishing-canvas-container" class="fishing-canvas-container">
        <canvas id="fishing-canvas" width="400" height="200"></canvas>
      </div>
      <div id="fishing-status-bar" class="fishing-status-bar">
        <div id="fishing-status-text" class="fishing-status-text">Select a fishing spot to begin</div>
      </div>
      <div id="fishing-controls" class="fishing-controls">
        <button id="fishing-cast-btn" class="btn btn-primary" disabled>Cast Line</button>
        <button id="fishing-reel-btn" class="btn btn-secondary hidden">Reel!</button>
        <button id="fishing-stop-btn" class="btn btn-danger hidden">Stop Fishing</button>
      </div>
      <div id="fishing-catch-display" class="fishing-catch-display hidden">
        <h4>Caught!</h4>
        <div id="fishing-caught-item" class="fishing-caught-item"></div>
      </div>
      <div id="fishing-escape-display" class="fishing-escape-display hidden">
        <h4>The fish got away!</h4>
        <p>Better luck next time...</p>
      </div>
      <div class="fishing-stats">
        <span>Casts: <strong id="fishing-cast-count">0</strong></span>
        <span>Catches: <strong id="fishing-catch-count">0</strong></span>
        <span>Escapes: <strong id="fishing-escape-count">0</strong></span>
      </div>
      <div class="fishing-history-section">
        <h4>Catch History</h4>
        <div id="fishing-catch-history" class="fishing-catch-history"></div>
      </div>
    `;

    this.canvas = document.getElementById('fishing-canvas');
    if (this.canvas) {
      this.ctx = this.canvas.getContext('2d');
    }
  }

  _bindEvents() {
    const castBtn = document.getElementById('fishing-cast-btn');
    if (castBtn) castBtn.addEventListener('click', () => this._handleCastClick());

    const reelBtn = document.getElementById('fishing-reel-btn');
    if (reelBtn) reelBtn.addEventListener('click', () => this._handleReelClick());

    const stopBtn = document.getElementById('fishing-stop-btn');
    if (stopBtn) stopBtn.addEventListener('click', () => this.stopFishing());

    const canvas = document.getElementById('fishing-canvas');
    if (canvas) {
      canvas.addEventListener('click', () => {
        if (this.fishingState === 'bite') {
          this._handleReelClick();
        } else if (this.fishingState === 'reeling') {
          this._handleReelClick();
        }
      });
    }
  }

  render() {
    this._renderStateIndicator();
    this._renderCanvas();
    this._renderControls();
    this._renderCatchDisplay();
    this._renderEscapeDisplay();
    this._renderCatchHistory();
    this._renderStats();
  }

  _renderStateIndicator() {
    const indicator = document.getElementById('fishing-state-indicator');
    if (!indicator) return;

    const stateLabels = {
      idle: 'Idle',
      casting: 'Casting...',
      waiting: 'Waiting...',
      bite: 'BITE!',
      reeling: 'Reeling...',
      caught: 'Caught!',
      escaped: 'Escaped!'
    };

    indicator.textContent = stateLabels[this.fishingState] || 'Idle';
    indicator.className = `fishing-state-indicator state-${this.fishingState}`;
  }

  _renderCanvas() {
    if (!this.ctx || !this.canvas) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    switch (this.fishingState) {
      case 'casting':
        this._drawCastingBar(ctx, w, h);
        break;
      case 'waiting':
        this._drawWaitingScene(ctx, w, h);
        break;
      case 'bite':
        this._drawBiteIndicator(ctx, w, h);
        break;
      case 'reeling':
        this._drawReelTimingBar(ctx, w, h);
        break;
      case 'caught':
        this._drawCaughtFish(ctx, w, h);
        break;
      case 'escaped':
        this._drawEscapedFish(ctx, w, h);
        break;
      default:
        this._drawIdleScene(ctx, w, h);
    }
  }

  _renderControls() {
    const castBtn = document.getElementById('fishing-cast-btn');
    const reelBtn = document.getElementById('fishing-reel-btn');
    const stopBtn = document.getElementById('fishing-stop-btn');

    if (castBtn) {
      const canCast = this.fishingState === 'idle' && this.fishingSpot;
      castBtn.disabled = !canCast;
      castBtn.classList.toggle('hidden', this.fishingState !== 'idle');
    }

    if (reelBtn) {
      const showReel = this.fishingState === 'bite' || this.fishingState === 'reeling';
      reelBtn.classList.toggle('hidden', !showReel);
      reelBtn.textContent = this.fishingState === 'bite' ? '\u26A0 REEL NOW!' : 'Stop Bar';
    }

    if (stopBtn) {
      const showStop = this.fishingState !== 'idle' && this.fishingState !== 'caught' && this.fishingState !== 'escaped';
      stopBtn.classList.toggle('hidden', !showStop);
    }
  }

  _renderCatchDisplay() {
    const display = document.getElementById('fishing-catch-display');
    const item = document.getElementById('fishing-caught-item');

    if (!display || !item) return;

    if (this.fishingState === 'caught' && this.currentCatch) {
      display.classList.remove('hidden');
      const fish = this.currentCatch;
      item.innerHTML = `
        <span class="catch-icon">${fish.icon || '\U0001F41F'}</span>
        <div class="catch-info">
          <span class="catch-name rarity-${fish.rarity || 'common'}">${this._escapeHtml(fish.name)}</span>
          <span class="catch-size">${fish.size || '?'} cm</span>
          <span class="catch-value">${fish.value || 0} gold</span>
        </div>
      `;
    } else {
      display.classList.add('hidden');
    }
  }

  _renderEscapeDisplay() {
    const display = document.getElementById('fishing-escape-display');
    if (!display) return;
    display.classList.toggle('hidden', this.fishingState !== 'escaped');
  }

  _renderCatchHistory() {
    const history = document.getElementById('fishing-catch-history');
    if (!history) return;

    if (this.catchHistory.length === 0) {
      history.innerHTML = '<div class="empty-state">No catches yet</div>';
      return;
    }

    history.innerHTML = this.catchHistory.slice(0, 10).map(fish => `
      <div class="catch-history-item rarity-${fish.rarity || 'common'}">
        <span class="catch-history-icon">${fish.icon || '\U0001F41F'}</span>
        <span class="catch-history-name">${this._escapeHtml(fish.name)}</span>
        <span class="catch-history-size">${fish.size || '?'}cm</span>
        <span class="catch-history-value">${fish.value || 0}g</span>
      </div>
    `).join('');
  }

  _renderStats() {
    const castCount = document.getElementById('fishing-cast-count');
    const catchCount = document.getElementById('fishing-catch-count');
    const escapeCount = document.getElementById('fishing-escape-count');

    if (castCount) castCount.textContent = this._totalCasts;
    if (catchCount) catchCount.textContent = this._totalCatches;
    if (escapeCount) escapeCount.textContent = this._totalEscapes;
  }

  startFishing(spot) {
    if (this.isFishing) return;

    this.fishingSpot = spot;
    this.isFishing = true;
    this.fishingState = 'casting';
    this.castTimer = 0;
    this._biteClicked = false;
    this._reelClicks = 0;

    const spotInfo = document.getElementById('fishing-spot-info');
    const spotName = document.getElementById('fishing-spot-name');
    const spotLevel = document.getElementById('fishing-spot-level');

    if (spotInfo) spotInfo.classList.remove('hidden');
    if (spotName) spotName.textContent = spot.name || 'Unknown Spot';
    if (spotLevel) spotLevel.textContent = `Lv.${spot.level || 1}`;

    this._lastTimestamp = performance.now();
    this._startAnimationLoop();
    this.render();
  }

  updateCasting(dt) {
    this.castTimer += dt;
    const castDuration = 1.5;

    if (this.castTimer >= castDuration) {
      this.fishingState = 'waiting';
      this.waitTimer = 5 + Math.random() * 25;
      this._updateStatusText('Waiting for a bite...');
    }
  }

  updateWaiting(dt) {
    this.waitTimer -= dt;

    if (this.waitTimer <= 0) {
      this.fishingState = 'bite';
      this.biteWindow = 2.0;
      this._biteClicked = false;
      this._updateStatusText('\u26A0 FISH ON! Click to reel!');
      if (window.AudioManager) window.AudioManager.playSFX('fishing-bite');
    }
  }

  updateBite(dt) {
    this.biteWindow -= dt;

    if (this.biteWindow <= 0) {
      if (!this._biteClicked) {
        this.fishEscaped();
      }
    }
  }

  startReeling() {
    this.fishingState = 'reeling';
    this.reelBar.position = 0;
    this.reelBar.speed = 1 + Math.random() * 2;
    this.reelBar.targetSize = 0.15 + Math.random() * 0.15;
    this.reelBar.direction = 1;
    this._reelClicks = 0;
    this._updateStatusText('Click to stop the bar in the green zone!');
  }

  updateReeling(dt) {
    this.reelBar.position += this.reelBar.speed * this.reelBar.direction * dt;

    if (this.reelBar.position >= 1) {
      this.reelBar.position = 1;
      this.reelBar.direction = -1;
    } else if (this.reelBar.position <= 0) {
      this.reelBar.position = 0;
      this.reelBar.direction = 1;
    }
  }

  catchFish(fish) {
    this.fishingState = 'caught';
    this.currentCatch = fish;
    this.catchHistory.unshift(fish);
    if (this.catchHistory.length > 50) this.catchHistory.pop();
    this._totalCatches++;

    if (window.GameAPI && window.GameAPI.reportCatch) {
      window.GameAPI.reportCatch(fish).catch(err => {
        console.error('[FishingUI] Failed to report catch:', err);
      });
    }

    this._updateStatusText(`You caught a ${fish.name}!`);
    this.render();

    setTimeout(() => {
      if (this.isFishing) {
        this.fishingState = 'idle';
        this.currentCatch = null;
        this.render();
      }
    }, 3000);
  }

  fishEscaped() {
    this.fishingState = 'escaped';
    this._totalEscapes++;
    this._updateStatusText('The fish got away...');
    this.render();

    setTimeout(() => {
      if (this.isFishing) {
        this.fishingState = 'idle';
        this.render();
      }
    }, 2000);
  }

  stopFishing() {
    this.isFishing = false;
    this.fishingState = 'idle';
    this.fishingSpot = null;
    this.currentCatch = null;

    if (this._animFrameId) {
      cancelAnimationFrame(this._animFrameId);
      this._animFrameId = null;
    }

    const spotInfo = document.getElementById('fishing-spot-info');
    if (spotInfo) spotInfo.classList.add('hidden');

    this._updateStatusText('Select a fishing spot to begin');
    this.render();
  }

  _handleCastClick() {
    if (this.fishingState === 'idle' && this.fishingSpot) {
      this.startFishing(this.fishingSpot);
    }
  }

  _handleReelClick() {
    if (this.fishingState === 'bite') {
      this._biteClicked = true;
      this.startReeling();
      this.render();
    } else if (this.fishingState === 'reeling') {
      this._evaluateReelClick();
    }
  }

  _evaluateReelClick() {
    const bar = this.reelBar;
    const targetCenter = 0.5;
    const halfTarget = bar.targetSize / 2;
    const targetStart = targetCenter - halfTarget;
    const targetEnd = targetCenter + halfTarget;

    if (bar.position >= targetStart && bar.position <= targetEnd) {
      const accuracy = 1 - (Math.abs(bar.position - targetCenter) / halfTarget);
      const fish = this._generateCatch(accuracy);
      this.catchFish(fish);
    } else {
      this.fishEscaped();
    }
  }

  _generateCatch(accuracy) {
    const fishTypes = this.fishingSpot?.fishTypes || [
      { name: 'Small Fish', icon: '\U0001F41F', rarity: 'common', baseValue: 5, baseSize: 15 },
      { name: 'Trout', icon: '\U0001F41F', rarity: 'common', baseValue: 10, baseSize: 25 },
      { name: 'Salmon', icon: '\U0001F41F', rarity: 'magic', baseValue: 25, baseSize: 40 },
      { name: 'Golden Carp', icon: '\U0001F41F', rarity: 'rare', baseValue: 50, baseSize: 55 },
      { name: 'Ancient Leviathan', icon: '\U0001F40B', rarity: 'unique', baseValue: 200, baseSize: 120 }
    ];

    let roll = Math.random();
    if (accuracy > 0.8) roll -= 0.2;
    else if (accuracy > 0.5) roll -= 0.1;

    let fishType;
    if (roll < 0.02) fishType = fishTypes[4];
    else if (roll < 0.10) fishType = fishTypes[3];
    else if (roll < 0.30) fishType = fishTypes[2];
    else if (roll < 0.60) fishType = fishTypes[1];
    else fishType = fishTypes[0];

    const sizeVariance = 0.7 + Math.random() * 0.6;
    const size = Math.round(fishType.baseSize * sizeVariance);
    const value = Math.round(fishType.baseValue * (size / fishType.baseSize) * (0.8 + Math.random() * 0.4));

    return {
      id: `fish_${Date.now()}`,
      name: fishType.name,
      icon: fishType.icon,
      rarity: fishType.rarity,
      size,
      value,
      type: 'fish'
    };
  }

  _startAnimationLoop() {
    const loop = (timestamp) => {
      if (!this.isFishing) return;

      const dt = Math.min((timestamp - this._lastTimestamp) / 1000, 0.1);
      this._lastTimestamp = timestamp;

      switch (this.fishingState) {
        case 'casting':
          this.updateCasting(dt);
          break;
        case 'waiting':
          this.updateWaiting(dt);
          break;
        case 'bite':
          this.updateBite(dt);
          break;
        case 'reeling':
          this.updateReeling(dt);
          break;
      }

      this.render();
      this._animFrameId = requestAnimationFrame(loop);
    };

    this._animFrameId = requestAnimationFrame(loop);
  }

  _drawIdleScene(ctx, w, h) {
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#1a3a5c';
    ctx.fillRect(0, h * 0.6, w, h * 0.4);

    ctx.fillStyle = '#2a5a8c';
    ctx.font = '16px serif';
    ctx.textAlign = 'center';
    ctx.fillText('Click "Cast Line" to start fishing', w / 2, h / 2);
  }

  _drawCastingBar(ctx, w, h) {
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, w, h);

    const barWidth = w - 40;
    const barHeight = 20;
    const barX = 20;
    const barY = h / 2 - barHeight / 2;

    ctx.fillStyle = '#1a1a3e';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    const progress = Math.min(1, this.castTimer / 1.5);
    ctx.fillStyle = '#4a9eff';
    ctx.fillRect(barX, barY, barWidth * progress, barHeight);

    ctx.strokeStyle = '#4a9eff';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barWidth, barHeight);

    ctx.fillStyle = '#ffffff';
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Casting...', w / 2, barY - 10);
  }

  _drawWaitingScene(ctx, w, h) {
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#1a3a5c';
    ctx.fillRect(0, h * 0.6, w, h * 0.4);

    const time = performance.now() / 1000;
    const bobberY = h * 0.55 + Math.sin(time * 2) * 5;

    ctx.font = '24px serif';
    ctx.textAlign = 'center';
    ctx.fillText('\U0001F3A3', w / 2, bobberY);

    ctx.fillStyle = '#88aacc';
    ctx.font = '14px sans-serif';
    ctx.fillText('Waiting...', w / 2, h / 2 + 40);

    ctx.fillStyle = '#6688aa';
    ctx.font = '12px sans-serif';
    ctx.fillText(`${Math.ceil(this.waitTimer)}s`, w / 2, h / 2 + 60);
  }

  _drawBiteIndicator(ctx, w, h) {
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, w, h);

    const pulse = 1 + Math.sin(performance.now() / 100) * 0.2;

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(pulse, pulse);

    ctx.fillStyle = '#ff4444';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 0);

    ctx.restore();

    ctx.fillStyle = '#ff6666';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FISH ON!', w / 2, h / 2 + 50);

    const timeLeft = Math.max(0, this.biteWindow);
    ctx.fillStyle = timeLeft < 0.5 ? '#ff0000' : '#ffaa00';
    ctx.font = '16px monospace';
    ctx.fillText(`${timeLeft.toFixed(1)}s`, w / 2, h / 2 + 75);
  }

  _drawReelTimingBar(ctx, w, h) {
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, w, h);

    const barWidth = w - 40;
    const barHeight = 30;
    const barX = 20;
    const barY = h / 2 - barHeight / 2;

    ctx.fillStyle = '#1a1a3e';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    const targetCenter = 0.5;
    const halfTarget = this.reelBar.targetSize / 2;
    const targetStart = barX + (targetCenter - halfTarget) * barWidth;
    const targetEnd = barX + (targetCenter + halfTarget) * barWidth;

    ctx.fillStyle = 'rgba(46, 204, 113, 0.4)';
    ctx.fillRect(targetStart, barY, targetEnd - targetStart, barHeight);

    ctx.strokeStyle = '#2ecc71';
    ctx.lineWidth = 2;
    ctx.strokeRect(targetStart, barY, targetEnd - targetStart, barHeight);

    const indicatorX = barX + this.reelBar.position * barWidth;
    ctx.fillStyle = '#ffd700';
    ctx.fillRect(indicatorX - 3, barY - 5, 6, barHeight + 10);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barWidth, barHeight);

    ctx.fillStyle = '#ffffff';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Click to stop in the green zone!', w / 2, barY - 15);
  }

  _drawCaughtFish(ctx, w, h) {
    ctx.fillStyle = '#0a2818';
    ctx.fillRect(0, 0, w, h);

    if (this.currentCatch) {
      ctx.font = '48px serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.currentCatch.icon || '\U0001F41F', w / 2, h / 2 - 10);

      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(this.currentCatch.name, w / 2, h / 2 + 30);

      ctx.fillStyle = '#aaddaa';
      ctx.font = '14px sans-serif';
      ctx.fillText(`${this.currentCatch.size}cm | ${this.currentCatch.value}g`, w / 2, h / 2 + 55);
    }
  }

  _drawEscapedFish(ctx, w, h) {
    ctx.fillStyle = '#280a0a';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#ff6666';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('The fish escaped!', w / 2, h / 2);
  }

  _updateStatusText(text) {
    const el = document.getElementById('fishing-status-text');
    if (el) el.textContent = text;
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

if (window.PanelManager) {
  window.PanelManager.register('fishing', FishingUI);
}

window.FishingUI = window.FishingUI || new FishingUI();
