/**
 * Aethermoor - Expanded Audio Management
 *
 * Features:
 * - Procedural sound generation (since no audio files)
 * - NPC dialog/voice system with emotion variants
 * - Combat sounds (hits, crits, skills, abilities)
 * - Game event notifications
 * - Spatial audio for 3D positioning
 * - Dynamic music based on game state
 * - Voice acted NPC interactions
 */

class AudioManager {
    constructor() {
        // Audio context
        this.ctx = null;
        this.initialized = false;

        // Volume levels (0-1)
        this.volumes = {
            master: 0.8,
            music: 0.6,
            sfx: 0.7,
            ambient: 0.4,
            ui: 0.5,
            voice: 0.8,
            combat: 0.9
        };

        // Mute states
        this.muted = false;
        this.mutedWhenInactive = true;
        this.isWindowActive = true;

        // Sound effect cache (generated)
        this.sfxCache = new Map();

        // Music
        this.currentTrack = null;
        this.currentZone = null;
        this.musicTracks = new Map();
        this.musicAudio = null;
        this.musicFadeDuration = 2000;

        // Ambient sounds
        this.ambientAudio = null;
        this.currentAmbient = null;

        // Sound pool for performance
        this.sfxPool = [];
        this.maxPoolSize = 20;

        // Loot sound filter
        this.lootSoundFilter = {
            common: true,
            magic: true,
            rare: true,
            unique: true,
            legendary: true
        };

        // Chat notification
        this.chatNotificationEnabled = true;

        // Combat stats for dynamic audio
        this.combatStreak = 0;
        this.lastCombatTime = 0;

        // Dialog state
        this.currentDialog = null;
        this.dialogQueue = [];
        this.isSpeaking = false;

        // Event sounds
        this.eventSounds = new Map();
    }

    // ============================================================
    // Initialization
    // ============================================================

    async init() {
        if (this.initialized) return;

        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext());
            this.initialized = true;

            window.addEventListener('focus', () => this.onWindowFocus());
            window.addEventListener('blur', () => this.onWindowBlur());

            await this.generateProceduralSounds();
        } catch (e) {
            console.warn('Audio initialization failed:', e);
        }
    }

    // ============================================================
    // Procedural Sound Generation
    // ============================================================

    async generateProceduralSounds() {
        const sounds = [
            'click', 'hover', 'hit', 'death', 'levelup',
            'loot_common', 'loot_rare', 'loot_legendary',
            'chat_message', 'error', 'pickup', 'equip', 'skill_cast',
            'door_open', 'coin', 'block', 'crit', 'dodge',
            'fire', 'ice', 'lightning', 'poison', 'holy', 'shadow',
            'quest_complete', 'achievement', 'warning', 'buff', 'debuff',
            'footstep', 'swing', 'parry', 'fire_burst', 'ice_shatter',
            'teleport', 'respawn', 'spawn', 'zone_enter', 'waypoint_unlock'
        ];

        for (const sound of sounds) {
            this.sfxCache.set(sound, this.generateSoundProfile(sound));
        }
    }

    generateSoundProfile(name) {
        const profiles = {
            click: { freq: 800, type: 'sine', duration: 0.05, decay: 0.02, filter: 2000 },
            hover: { freq: 600, type: 'sine', duration: 0.03, decay: 0.01, filter: 1500 },
            hit: { freq: 150, type: 'sawtooth', duration: 0.1, decay: 0.08, filter: 500, noise: 0.3 },
            death: { freq: 80, type: 'sawtooth', duration: 0.5, decay: 0.4, filter: 300, pitchDown: 0.5 },
            levelup: { freq: 523, type: 'sine', duration: 0.3, decay: 0.2, filter: 1500, arpeggio: [523, 659, 784, 1047] },
            loot_common: { freq: 400, type: 'triangle', duration: 0.15, decay: 0.1, filter: 1200 },
            loot_rare: { freq: 600, type: 'sine', duration: 0.2, decay: 0.15, filter: 1800, shimmer: true },
            loot_legendary: { freq: 800, type: 'sine', duration: 0.4, decay: 0.3, filter: 2500, shimmer: true, arpeggio: [523, 659, 784, 1047, 1319] },
            chat_message: { freq: 500, type: 'sine', duration: 0.08, decay: 0.05, filter: 1000 },
            error: { freq: 200, type: 'sawtooth', duration: 0.15, decay: 0.1, filter: 400, shake: true },
            pickup: { freq: 700, type: 'sine', duration: 0.1, decay: 0.05, filter: 1800 },
            equip: { freq: 300, type: 'square', duration: 0.08, decay: 0.04, filter: 800 },
            skill_cast: { freq: 400, type: 'triangle', duration: 0.2, decay: 0.15, filter: 1500, whoosh: true },
            door_open: { freq: 100, type: 'sawtooth', duration: 0.3, decay: 0.2, filter: 400, creak: true },
            coin: { freq: 1200, type: 'sine', duration: 0.15, decay: 0.1, filter: 3000, clink: true },
            block: { freq: 200, type: 'square', duration: 0.1, decay: 0.06, filter: 600, metallic: true },
            crit: { freq: 900, type: 'sawtooth', duration: 0.15, decay: 0.1, filter: 2000, slice: true },
            dodge: { freq: 400, type: 'sine', duration: 0.08, decay: 0.04, filter: 1200, whoosh: true },
            fire: { freq: 200, type: 'sawtooth', duration: 0.3, decay: 0.2, filter: 600, crackle: true },
            ice: { freq: 2000, type: 'sine', duration: 0.2, decay: 0.15, filter: 4000, shatter: true },
            lightning: { freq: 300, type: 'sawtooth', duration: 0.15, decay: 0.1, filter: 1500, zap: true },
            poison: { freq: 100, type: 'sawtooth', duration: 0.4, decay: 0.3, filter: 300, bubble: true },
            holy: { freq: 800, type: 'sine', duration: 0.3, decay: 0.2, filter: 2000, chime: true },
            shadow: { freq: 150, type: 'sawtooth', duration: 0.25, decay: 0.2, filter: 500, whisper: true },
            quest_complete: { freq: 523, type: 'sine', duration: 0.5, decay: 0.4, filter: 1500, arpeggio: [392, 523, 659, 784] },
            achievement: { freq: 659, type: 'sine', duration: 0.6, decay: 0.5, filter: 2000, fanfare: true },
            warning: { freq: 440, type: 'square', duration: 0.2, decay: 0.15, filter: 1000, pulse: true },
            buff: { freq: 700, type: 'sine', duration: 0.2, decay: 0.15, filter: 1800, sparkle: true },
            debuff: { freq: 150, type: 'sawtooth', duration: 0.25, decay: 0.2, filter: 400, shake: true },
            footstep: { freq: 80, type: 'triangle', duration: 0.05, decay: 0.03, filter: 200, soft: true },
            swing: { freq: 200, type: 'sawtooth', duration: 0.1, decay: 0.06, filter: 600, whoosh: true },
            parry: { freq: 800, type: 'square', duration: 0.08, decay: 0.04, filter: 2000, metallic: true },
            fire_burst: { freq: 150, type: 'sawtooth', duration: 0.4, decay: 0.3, filter: 500, explosion: true },
            ice_shatter: { freq: 1500, type: 'sine', duration: 0.3, decay: 0.2, filter: 3000, shatter: true },
            teleport: { freq: 400, type: 'sine', duration: 0.3, decay: 0.25, filter: 1500, warble: true },
            respawn: { freq: 300, type: 'sine', duration: 0.5, decay: 0.4, filter: 1000, fadeIn: true },
            spawn: { freq: 500, type: 'sine', duration: 0.2, decay: 0.15, filter: 1500, pop: true },
            zone_enter: { freq: 400, type: 'triangle', duration: 0.3, decay: 0.2, filter: 1200, whoosh: true },
            waypoint_unlock: { freq: 600, type: 'sine', duration: 0.4, decay: 0.3, filter: 1800, chime: true, arpeggio: [523, 659, 784] }
        };

        return profiles[name] || { freq: 440, type: 'sine', duration: 0.1, decay: 0.05, filter: 1000 };
    }

    playProceduralSound(name, volume = 1, pitch = 1) {
        if (!this.initialized || this.muted || !this.ctx) return;

        const profile = this.sfxCache.get(name);
        if (!profile) return;

        const now = this.ctx.currentTime;
        const duration = profile.duration / pitch;

        const gainNode = this.ctx.createGain();
        const filterNode = this.ctx.createBiquadFilter();
        filterNode.type = 'lowpass';
        filterNode.frequency.value = profile.filter || 1000;
        filterNode.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        gainNode.gain.setValueAtTime(volume * this.volumes.sfx * this.volumes.master, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

        if (profile.arpeggio) {
            const notes = profile.arpeggio;
            notes.forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const noteGain = this.ctx.createGain();
                osc.type = profile.type;
                osc.frequency.value = freq * pitch;
                noteGain.gain.setValueAtTime(volume * 0.3, now + i * 0.08);
                noteGain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.15);
                osc.connect(noteGain);
                noteGain.connect(filterNode);
                osc.start(now + i * 0.08);
                osc.stop(now + i * 0.08 + 0.2);
            });
        } else {
            const osc = this.ctx.createOscillator();
            osc.type = profile.type;
            osc.frequency.value = profile.freq * pitch;

            if (profile.pitchDown) {
                osc.frequency.exponentialRampToValueAtTime(profile.freq * profile.pitchDown * pitch, now + duration);
            }

            osc.connect(filterNode);
            osc.start(now);
            osc.stop(now + duration);
        }

        if (profile.noise) {
            const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate);
            const noiseData = noiseBuffer.getChannelData(0);
            for (let i = 0; i < noiseData.length; i++) {
                noiseData[i] = Math.random() * 2 - 1;
            }
            const noise = this.ctx.createBufferSource();
            noise.buffer = noiseBuffer;
            const noiseGain = this.ctx.createGain();
            noiseGain.gain.value = profile.noise * volume;
            noise.connect(noiseGain);
            noiseGain.connect(filterNode);
            noise.start(now);
            noise.stop(now + duration);
        }
    }

    // ============================================================
    // Sound Effects
    // ============================================================

    playSFX(name, volume = 1, pitch = 1) {
        this.playProceduralSound(name, volume, pitch);
    }

    playClick() {
        this.playSFX('click', this.volumes.ui);
    }

    playHover() {
        this.playSFX('hover', this.volumes.ui * 0.5);
    }

    // ============================================================
    // Combat Sounds
    // ============================================================

    playHit(isCrit = false, damageType = 'physical') {
        if (isCrit) {
            this.playSFX('crit');
            this.playSFX('hit', 0.8, 1.2);
        } else {
            this.playSFX('hit');
        }
        this.combatStreak++;
        this.lastCombatTime = Date.now();
    }

    playBlock() {
        this.playSFX('block');
        this.playSFX('parry', 0.7);
    }

    playDodge() {
        this.playSFX('dodge');
    }

    playDeath() {
        this.playSFX('death');
        this.combatStreak = 0;
    }

    playSwing(weaponType = 'sword') {
        this.playSFX('swing', 0.8, 0.9 + Math.random() * 0.2);
    }

    playParry() {
        this.playSFX('parry');
        this.playSFX('crit', 0.5);
    }

    playDamageType(damageType) {
        const sounds = {
            fire: 'fire',
            cold: 'ice',
            lightning: 'lightning',
            poison: 'poison',
            holy: 'holy',
            shadow: 'shadow',
            arcane: 'lightning',
            chaos: 'shadow',
            physical: 'hit'
        };
        this.playSFX(sounds[damageType] || 'hit');
    }

    // ============================================================
    // Skill Sounds
    // ============================================================

    playSkillCast(skillType = 'melee') {
        this.playSFX('skill_cast');

        const skillSounds = {
            fire: 'fire_burst',
            ice: 'ice_shatter',
            lightning: 'lightning',
            healing: 'buff',
            buff: 'buff',
            debuff: 'debuff',
            teleport: 'teleport',
            summon: 'spawn',
            melee: 'swing'
        };

        if (skillSounds[skillType]) {
            this.playSFX(skillSounds[skillType], 0.9);
        }
    }

    playSkillImpact(skillType = 'melee') {
        if (skillType === 'fire') this.playSFX('fire_burst');
        else if (skillType === 'ice') this.playSFX('ice_shatter');
        else if (skillType === 'lightning') this.playSFX('lightning', 1, 1.2);
        else this.playSFX('hit', 0.8);
    }

    // ============================================================
    // Loot Sounds
    // ============================================================

    playLootSound(rarity) {
        if (!this.lootSoundFilter[rarity]) return;

        switch (rarity) {
            case 'legendary':
            case 'mythic':
                this.playSFX('loot_legendary');
                break;
            case 'unique':
            case 'rare':
                this.playSFX('loot_rare');
                break;
            case 'epic':
                this.playSFX('loot_rare', 0.9);
                break;
            default:
                this.playSFX('loot_common');
                break;
        }
    }

    playCoinSound() {
        this.playSFX('coin');
    }

    playEquipSound() {
        this.playSFX('equip');
    }

    // ============================================================
    // UI Sounds
    // ============================================================

    playError() {
        this.playSFX('error');
    }

    playWarning() {
        this.playSFX('warning');
    }

    playSuccess() {
        this.playSFX('quest_complete');
    }

    playLevelUp() {
        this.playSFX('levelup');
    }

    playAchievement() {
        this.playSFX('achievement');
    }

    playChatNotification() {
        if (!this.chatNotificationEnabled) return;
        this.playSFX('chat_message', this.volumes.sfx * 0.5);
    }

    playQuestComplete() {
        this.playSFX('quest_complete');
        setTimeout(() => this.playSFX('achievement'), 500);
    }

    playBuff() {
        this.playSFX('buff');
    }

    playDebuff() {
        this.playSFX('debuff');
    }

    playWaypointUnlock() {
        this.playSFX('waypoint_unlock');
    }

    playDoorOpen() {
        this.playSFX('door_open');
    }

    playFootstep(surface = 'stone') {
        const volume = 0.3 + Math.random() * 0.2;
        this.playSFX('footstep', volume, 0.8 + Math.random() * 0.4);
    }

    // ============================================================
    // Game Event Sounds
    // ============================================================

    playZoneEnter() {
        this.playSFX('zone_enter');
    }

    playSpawn() {
        this.playSFX('spawn');
    }

    playRespawn() {
        this.playSFX('respawn');
    }

    playEventSound(eventType) {
        const eventSounds = {
            'blood_moon': 'warning',
            'gold_rush': 'coin',
            'double_xp': 'levelup',
            'pvp_enabled': 'warning',
            'boss_spawn': 'spawn',
            ' invasion': 'warning',
            'harvest': 'buff'
        };

        const sound = eventSounds[eventType] || 'achievement';
        this.playSFX(sound);
    }

    // ============================================================
    // NPC Dialog / Voice System
    // ============================================================

    async speakNPC(npcName, text, emotion = 'neutral') {
        if (!this.initialized || this.muted) return;

        const voiceProfile = this.getVoiceProfile(npcName);
        const emotionMod = this.getEmotionMod(emotion);

        await this.generateSpeech(npcName, text, voiceProfile, emotionMod);
    }

    getVoiceProfile(npcName) {
        const profiles = {
            'guard': { baseFreq: 120, pitch: 0.8, speed: 0.9, timbre: 'rough' },
            'merchant': { baseFreq: 180, pitch: 1.0, speed: 1.1, timbre: 'smooth' },
            'quest_giver': { baseFreq: 150, pitch: 0.95, speed: 1.0, timbre: 'warm' },
            'mage': { baseFreq: 200, pitch: 1.1, speed: 1.0, timbre: 'arcane' },
            'warrior': { baseFreq: 100, pitch: 0.8, speed: 0.85, timbre: 'rough' },
            'rogue': { baseFreq: 170, pitch: 1.05, speed: 1.15, timbre: 'slick' },
            'priest': { baseFreq: 160, pitch: 0.95, speed: 0.9, timbre: 'serene' },
            'beast': { baseFreq: 80, pitch: 0.6, speed: 0.7, timbre: 'growl' },
            'spirit': { baseFreq: 300, pitch: 1.2, speed: 1.0, timbre: 'ethereal' },
            'default': { baseFreq: 150, pitch: 1.0, speed: 1.0, timbre: 'normal' }
        };

        return profiles[npcName] || profiles['default'];
    }

    getEmotionMod(emotion) {
        const mods = {
            neutral: { freqMult: 1.0, speedMult: 1.0, vibrato: 0 },
            happy: { freqMult: 1.1, speedMult: 1.15, vibrato: 0.1 },
            sad: { freqMult: 0.9, speedMult: 0.85, vibrato: 0.05 },
            angry: { freqMult: 1.15, speedMult: 1.2, vibrato: 0.15 },
            scared: { freqMult: 1.2, speedMult: 1.3, vibrato: 0.2 },
            excited: { freqMult: 1.1, speedMult: 1.25, vibrato: 0.15 },
            calm: { freqMult: 0.95, speedMult: 0.9, vibrato: 0.02 },
            mysterious: { freqMult: 0.85, speedMult: 0.95, vibrato: 0.08 },
            evil: { freqMult: 1.05, speedMult: 1.1, vibrato: 0.12 },
            noble: { freqMult: 1.0, speedMult: 0.85, vibrato: 0.03 }
        };

        return mods[emotion] || mods.neutral;
    }

    async generateSpeech(npcName, text, profile, emotionMod) {
        if (!this.ctx) return;

        const words = text.split(' ');
        const baseFreq = profile.baseFreq * emotionMod.freqMult;
        const duration = (text.length / 10) * (1 / profile.speed) * emotionMod.speedMult;

        const gainNode = this.ctx.createGain();
        const filterNode = this.ctx.createBiquadFilter();
        filterNode.type = 'bandpass';
        filterNode.frequency.value = baseFreq * 3;
        filterNode.Q.value = profile.timbre === 'rough' ? 2 : 5;

        gainNode.connect(filterNode);
        filterNode.connect(this.ctx.destination);

        const now = this.ctx.currentTime;
        gainNode.gain.setValueAtTime(0.4 * this.volumes.voice * this.volumes.master, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

        const osc = this.ctx.createOscillator();
        osc.type = profile.timbre === 'growl' ? 'sawtooth' : profile.timbre === 'arcane' ? 'sine' : 'triangle';
        osc.frequency.value = baseFreq;

        if (emotionMod.vibrato > 0) {
            const vibrato = this.ctx.createOscillator();
            const vibratoGain = this.ctx.createGain();
            vibrato.frequency.value = 6;
            vibratoGain.gain.value = baseFreq * emotionMod.vibrato;
            vibrato.connect(vibratoGain);
            vibratoGain.connect(osc.frequency);
            vibrato.start(now);
            vibrato.stop(now + duration);
        }

        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.value = profile.speed * 15;
        lfoGain.gain.value = baseFreq * 0.1;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(now);
        lfo.stop(now + duration);

        osc.connect(gainNode);
        osc.start(now);
        osc.stop(now + duration);

        return new Promise(resolve => setTimeout(resolve, duration * 1000));
    }

    queueDialog(dialogLines) {
        this.dialogQueue = [...dialogLines];
        this.processDialogQueue();
    }

    async processDialogQueue() {
        if (this.isSpeaking || this.dialogQueue.length === 0) return;

        this.isSpeaking = true;
        const line = this.dialogQueue.shift();
        await this.speakNPC(line.npc, line.text, line.emotion);
        this.isSpeaking = false;

        if (this.dialogQueue.length > 0) {
            setTimeout(() => this.processDialogQueue(), 500);
        }
    }

    skipDialog() {
        this.dialogQueue = [];
        this.isSpeaking = false;
    }

    // ============================================================
    // Spatial Audio
    // ============================================================

    playSpatialSound(name, x, y, listenerX, listenerY, maxDist = 50) {
        if (!this.initialized || this.muted) return;

        const dist = Math.sqrt((x - listenerX) ** 2 + (y - listenerY) ** 2);
        if (dist > maxDist) return;

        const volume = Math.max(0, 1 - dist / maxDist);
        const pan = Math.max(-1, Math.min(1, (x - listenerX) / maxDist));

        this.playPositionalSound(name, volume, pan);
    }

    playPositionalSound(name, volume = 1, pan = 0) {
        if (!this.initialized || this.muted || !this.ctx) return;

        const profile = this.sfxCache.get(name);
        if (!profile) return;

        const now = this.ctx.currentTime;
        const duration = profile.duration;

        const panner = this.ctx.createStereoPanner();
        panner.pan.value = pan;

        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(volume * this.volumes.sfx * this.volumes.master, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

        const filterNode = this.ctx.createBiquadFilter();
        filterNode.type = 'lowpass';
        filterNode.frequency.value = profile.filter || 1000;

        panner.connect(gainNode);
        gainNode.connect(filterNode);
        filterNode.connect(this.ctx.destination);

        const osc = this.ctx.createOscillator();
        osc.type = profile.type;
        osc.frequency.value = profile.freq;
        osc.connect(panner);
        osc.start(now);
        osc.stop(now + duration);
    }

    // ============================================================
    // Music System
    // ============================================================

    playMusic(zoneId, fade = true) {
        const zoneMusic = this.generateZoneMusic(zoneId);
        this.playProceduralMusic(zoneMusic, fade);
    }

    generateZoneMusic(zoneId) {
        const musicProfiles = {
            forest: { root: 220, mode: 'major', tempo: 90, instruments: ['strings', 'flute'] },
            swamp: { root: 110, mode: 'minor', tempo: 60, instruments: ['lowbrass', 'drums'] },
            mountain: { root: 165, mode: 'major', tempo: 80, instruments: ['horns', 'strings'] },
            desert: { root: 196, mode: 'minor', tempo: 70, instruments: ['oud', 'percussion'] },
            dungeon: { root: 82, mode: 'minor', tempo: 50, instruments: ['lowbrass', 'drips'] },
            ocean: { root: 147, mode: 'major', tempo: 75, instruments: ['harp', 'strings'] },
            volcanic: { root: 98, mode: 'minor', tempo: 100, instruments: ['drums', 'fire'] },
            arcane: { root: 262, mode: 'lydian', tempo: 85, instruments: ['bells', 'synth'] },
            void: { root: 73, mode: 'diminished', tempo: 40, instruments: ['drones', 'whispers'] },
            town: { root: 262, mode: 'major', tempo: 100, instruments: ['lute', 'flute'] },
            battle: { root: 147, mode: 'phrygian', tempo: 140, instruments: ['drums', 'horns', 'strings'] },
            boss: { root: 98, mode: 'minor', tempo: 160, instruments: ['drums', 'horns', 'choir'] }
        };

        return musicProfiles[zoneId] || musicProfiles.forest;
    }

    playProceduralMusic(profile, fade = true) {
        if (!this.initialized || this.muted || !this.ctx) return;

        const now = this.ctx.currentTime;

        if (this.musicAudio && fade) {
            const currentGain = this.musicAudio.gainNode?.gain?.value || 0.5;
            this.musicAudio.gainNode?.gain?.exponentialRampToValueAtTime(0.001, now + 2);
            setTimeout(() => this.stopMusic(), 2000);
        }

        const musicGain = this.ctx.createGain();
        musicGain.gain.setValueAtTime(0, now);
        musicGain.gain.exponentialRampToValueAtTime(this.volumes.music * this.volumes.master * 0.3, now + 2);
        musicGain.connect(this.ctx.destination);

        this.musicAudio = {
            gainNode: musicGain,
            profile: profile,
            oscillators: []
        };

        this.playMusicLoop(profile, musicGain);
    }

    playMusicLoop(profile, gainNode) {
        if (!this.ctx || this.muted) return;

        const now = this.ctx.currentTime;
        const beatDuration = 60 / profile.tempo;

        const chordProgression = [
            [profile.root, profile.root * 1.25, profile.root * 1.5],
            [profile.root * 0.9, profile.root * 1.1, profile.root * 1.35],
            [profile.root * 0.8, profile.root * 1.0, profile.root * 1.25],
            [profile.root * 1.0, profile.root * 1.25, profile.root * 1.5]
        ];

        chordProgression.forEach((chord, chordIndex) => {
            chord.forEach(freq => {
                const osc = this.ctx.createOscillator();
                const oscGain = this.ctx.createGain();
                osc.type = profile.instruments.includes('strings') ? 'sawtooth' : 'triangle';
                osc.frequency.value = freq;
                oscGain.gain.setValueAtTime(0, now + chordIndex * 4 * beatDuration);
                oscGain.gain.linearRampToValueAtTime(0.1, now + chordIndex * 4 * beatDuration + 0.1);
                oscGain.gain.setValueAtTime(0.1, now + (chordIndex + 1) * 4 * beatDuration - 0.1);
                oscGain.gain.linearRampToValueAtTime(0, now + (chordIndex + 1) * 4 * beatDuration);
                osc.connect(oscGain);
                oscGain.connect(gainNode);
                osc.start(now + chordIndex * 4 * beatDuration);
                osc.stop(now + (chordIndex + 1) * 4 * beatDuration);
            });
        });

        if (profile.instruments.includes('drums')) {
            for (let bar = 0; bar < 4; bar++) {
                const kick = this.ctx.createOscillator();
                const kickGain = this.ctx.createGain();
                kick.type = 'sine';
                kick.frequency.setValueAtTime(150, now + bar * 4 * beatDuration);
                kick.frequency.exponentialRampToValueAtTime(30, now + bar * 4 * beatDuration + 0.1);
                kickGain.gain.setValueAtTime(0.5, now + bar * 4 * beatDuration);
                kickGain.gain.exponentialRampToValueAtTime(0.001, now + bar * 4 * beatDuration + 0.2);
                kick.connect(kickGain);
                kickGain.connect(gainNode);
                kick.start(now + bar * 4 * beatDuration);
                kick.stop(now + bar * 4 * beatDuration + 0.3);
            }
        }

        setTimeout(() => {
            if (!this.muted) this.playMusicLoop(profile, gainNode);
        }, 4 * 4 * beatDuration * 1000);
    }

    stopMusic() {
        if (this.musicAudio) {
            const now = this.ctx?.currentTime || 0;
            this.musicAudio.gainNode?.gain?.exponentialRampToValueAtTime(0.001, now + 1);
            setTimeout(() => {
                this.musicAudio = null;
            }, 1000);
        }
    }

    // ============================================================
    // Dynamic Combat Music
    // ============================================================

    updateCombatMusic(inCombat) {
        if (inCombat && this.currentZone !== 'battle') {
            this.playMusic('battle');
            this.currentZone = 'battle';
        } else if (!inCombat && this.currentZone === 'battle') {
            this.playMusic(this.lastZone || 'forest');
            this.currentZone = this.lastZone || 'forest';
        }
    }

    // ============================================================
    // Ambient Sounds
    // ============================================================

    playAmbient(zoneType) {
        if (!this.initialized || this.muted) return;

        this.stopAmbient();
        this.playProceduralAmbient(zoneType);
    }

    playProceduralAmbient(zoneType) {
        if (!this.ctx) return;

        const now = this.ctx.currentTime;

        const ambientProfiles = {
            forest: { sounds: [['bird', 0.3], ['wind', 0.2], ['stream', 0.1]] },
            swamp: { sounds: [['insect', 0.4], ['wind', 0.2], ['drip', 0.3]] },
            mountain: { sounds: [['wind', 0.4], ['echo', 0.2]] },
            desert: { sounds: [['wind', 0.5], ['sand', 0.2]] },
            dungeon: { sounds: [['drip', 0.3], ['echo', 0.2], ['torch', 0.1]] },
            ocean: { sounds: [['wave', 0.4], ['wind', 0.2], ['seagull', 0.1]] },
            volcanic: { sounds: [['lava', 0.3], ['steam', 0.2], ['rock', 0.2]] },
            arcane: { sounds: [['energy', 0.3], ['chime', 0.2], ['whoosh', 0.1]] },
            void: { sounds: [['void', 0.4], ['whisper', 0.3]] }
        };

        const profile = ambientProfiles[zoneType] || ambientProfiles.forest;
        const gainNode = this.ctx.createGain();
        gainNode.gain.value = this.volumes.ambient * this.volumes.master * 0.2;
        gainNode.connect(this.ctx.destination);

        this.ambientAudio = { gainNode, interval: null };

        profile.sounds.forEach(([sound, volume]) => {
            this.playAmbientLayer(sound, volume, gainNode);
        });
    }

    playAmbientLayer(type, volume, parentGain) {
        if (!this.ctx || this.muted) return;

        const now = this.ctx.currentTime;
        const layerGain = this.ctx.createGain();
        layerGain.gain.value = volume * 0.3;
        layerGain.connect(parentGain);

        const playAmbientSound = () => {
            if (this.muted || !this.ambientAudio) return;

            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();

            switch (type) {
                case 'bird':
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(800, this.ctx.currentTime);
                    osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.1);
                    osc.frequency.exponentialRampToValueAtTime(900, this.ctx.currentTime + 0.2);
                    filter.frequency.value = 2000;
                    break;
                case 'wind':
                    osc.type = 'sawtooth';
                    osc.frequency.value = 100;
                    filter.frequency.value = 200;
                    break;
                case 'drip':
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(1500, this.ctx.currentTime);
                    osc.frequency.exponentialRampToValueAtTime(500, this.ctx.currentTime + 0.1);
                    filter.frequency.value = 3000;
                    break;
                case 'wave':
                    osc.type = 'sine';
                    osc.frequency.value = 200;
                    filter.frequency.value = 400;
                    break;
                case 'lava':
                    osc.type = 'sawtooth';
                    osc.frequency.value = 50;
                    filter.frequency.value = 150;
                    break;
                case 'energy':
                case 'void':
                    osc.type = 'sine';
                    osc.frequency.value = 300;
                    filter.frequency.value = 800;
                    break;
                default:
                    osc.type = 'triangle';
                    osc.frequency.value = 200;
                    filter.frequency.value = 500;
            }

            const soundGain = this.ctx.createGain();
            soundGain.gain.setValueAtTime(0, this.ctx.currentTime);
            soundGain.gain.linearRampToValueAtTime(volume * 0.2, this.ctx.currentTime + 0.1);
            soundGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1);

            osc.connect(filter);
            filter.connect(soundGain);
            soundGain.connect(layerGain);

            osc.start();
            osc.stop(this.ctx.currentTime + 1.2);
        };

        const interval = type === 'wind' || type === 'wave' || type === 'lava' || type === 'void'
            ? setInterval(playAmbientSound, 2000 + Math.random() * 3000)
            : setInterval(playAmbientSound, 5000 + Math.random() * 10000);

        if (this.ambientAudio) {
            this.ambientAudio.interval = interval;
        }
    }

    stopAmbient() {
        if (this.ambientAudio) {
            if (this.ambientAudio.interval) {
                clearInterval(this.ambientAudio.interval);
            }
            this.ambientAudio = null;
        }
    }

    // ============================================================
    // Volume Control
    // ============================================================

    setVolume(category, value) {
        if (this.volumes[category] !== undefined) {
            this.volumes[category] = Math.max(0, Math.min(1, value));
        }
    }

    getVolume(category) {
        return this.volumes[category] || 0;
    }

    setMuted(muted) {
        this.muted = muted;
        if (muted) {
            this.stopMusic();
            this.stopAmbient();
        }
    }

    // ============================================================
    // Window Focus
    // ============================================================

    onWindowFocus() {
        this.isWindowActive = true;
        if (!this.muted) {
            if (this.musicAudio) {
                // Resume music
            }
        }
    }

    onWindowBlur() {
        this.isWindowActive = false;
        if (this.mutedWhenInactive) {
            this.stopMusic();
            this.stopAmbient();
        }
    }

    // ============================================================
    // Settings Persistence
    // ============================================================

    saveSettings() {
        localStorage.setItem('aethermoor_audio_settings', JSON.stringify({
            volumes: this.volumes,
            muted: this.muted,
            mutedWhenInactive: this.mutedWhenInactive,
            lootSoundFilter: this.lootSoundFilter,
            chatNotificationEnabled: this.chatNotificationEnabled
        }));
    }

    loadSettings() {
        const saved = localStorage.getItem('aethermoor_audio_settings');
        if (saved) {
            const settings = JSON.parse(saved);
            this.volumes = { ...this.volumes, ...settings.volumes };
            this.muted = settings.muted || false;
            this.mutedWhenInactive = settings.mutedWhenInactive ?? true;
            this.lootSoundFilter = { ...this.lootSoundFilter, ...settings.lootSoundFilter };
            this.chatNotificationEnabled = settings.chatNotificationEnabled ?? true;
        }
    }
}

// Global audio manager instance
window.AudioManager = new AudioManager();
