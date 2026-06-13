/** Aethermoor - Story/Cutscene Player */
class StoryPlayer {
    constructor() { this.active = false; this.currentCutscene = null; this.sceneIndex = 0; this.skipHoldTime = 0; this.skipDuration = 2000; this.canvas = null; this.ctx = null; }
    init() {
        this.canvas = document.getElementById('cutscene-canvas');
        if (this.canvas) this.ctx = this.canvas.getContext('2d');
        this.bindEvents();
    }
    bindEvents() {
        window.addEventListener('keydown', (e) => {
            if (this.active && e.key === 'Escape') {
                this.skipHoldTime += 16;
                if (this.skipHoldTime >= this.skipDuration) this.skip();
            }
        });
        window.addEventListener('keyup', (e) => { if (e.key === 'Escape') this.skipHoldTime = 0; });
    }
    play(cutscene) {
        this.active = true;
        this.currentCutscene = cutscene;
        this.sceneIndex = 0;
        document.getElementById('cutscene-overlay')?.classList.remove('hidden');
        this.renderScene();
    }
    renderScene() {
        if (!this.currentCutscene || !this.active) return;
        const scene = this.currentCutscene.scenes[this.sceneIndex];
        if (!scene) { this.end(); return; }
        // Render scene background
        if (this.ctx && this.canvas) {
            this.ctx.fillStyle = scene.background || '#000';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }
        // Show text
        const textEl = document.getElementById('cutscene-text');
        if (textEl) textEl.textContent = scene.text || '';
        // Play audio
        if (scene.audio && window.AudioManager) {
            window.AudioManager.playSFX(scene.audio);
        }
        // Auto-advance after duration
        if (scene.duration) {
            setTimeout(() => { if (this.active) { this.sceneIndex++; this.renderScene(); } }, scene.duration);
        }
    }
    advance() { this.sceneIndex++; this.renderScene(); }
    skip() { this.skipHoldTime = 0; this.end(); }
    end() {
        this.active = false;
        this.currentCutscene = null;
        document.getElementById('cutscene-overlay')?.classList.add('hidden');
        if (window.Camera) window.Camera.exitCutscene();
    }
}
window.StoryPlayer = new StoryPlayer();
