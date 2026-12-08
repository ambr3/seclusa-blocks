import { safeGet, safeSet } from './storage.js';
import { MUSIC_MUTE_KEY, SFX_MUTE_KEY, MASTER_SOUND_KEY, LEGACY_MASTER_SOUND_KEY } from './constants.js';

const MELODY = [
    [329.63, 0.08], [246.94, 0.08], [329.63, 0.08], [392.00, 0.16],
    [329.63, 0.08], [261.63, 0.08], [329.63, 0.16],
    [0, 0.08], [329.63, 0.08], [246.94, 0.08], [329.63, 0.08],
    [392.00, 0.16], [440.00, 0.08], [392.00, 0.08], [329.63, 0.16],
    [0, 0.08], [261.63, 0.08], [329.63, 0.08], [392.00, 0.08],
    [440.00, 0.16], [392.00, 0.08], [329.63, 0.16],
    [0, 0.08], [329.63, 0.08], [261.63, 0.08], [329.63, 0.08],
    [392.00, 0.16], [329.63, 0.08], [261.63, 0.08], [246.94, 0.16]
];

const SFX_TYPES = new Set(['move', 'rotate', 'drop', 'tick', 'land', 'bind', 'vault', 'gameover']);

export class AudioEngine {
    constructor(isPlaying = () => true) {
        this.ctx = null;
        this.isPlaying = typeof isPlaying === 'function' ? isPlaying : () => true;
        const musicPref = safeGet(MUSIC_MUTE_KEY);
        this.musicMuted = musicPref === null ? true : musicPref === 'true';
        this.sfxMuted = safeGet(SFX_MUTE_KEY) === 'true';
        this.masterMuted = this.readMasterMuted();
        this.initialized = false;
        this.musicTimer = null;
        this.musicIndex = 0;
        this.musicPlaying = false;
        this.watchMasterSound();
    }

    /** Non-destructive one-time read fallback from legacy shared sound pref. */
    readMasterMuted() {
        const own = safeGet(MASTER_SOUND_KEY);
        if (own !== null) return own === 'false';
        const legacy = safeGet(LEGACY_MASTER_SOUND_KEY);
        if (legacy === 'false') {
            safeSet(MASTER_SOUND_KEY, 'false');
            return true;
        }
        return false;
    }

    canPlayMusic() {
        return !this.musicMuted && !this.masterMuted && this.isPlaying();
    }

    syncMusicPlayback() {
        if (this.canPlayMusic()) this.startMusic();
        else this.stopMusic();
    }

    watchMasterSound() {
        window.addEventListener('storage', (event) => {
            if (event.key !== null && event.key !== MASTER_SOUND_KEY
                && event.key !== MUSIC_MUTE_KEY && event.key !== SFX_MUTE_KEY) return;
            this.masterMuted = this.readMasterMuted();
            const musicPref = safeGet(MUSIC_MUTE_KEY);
            this.musicMuted = musicPref === null ? true : musicPref === 'true';
            this.sfxMuted = safeGet(SFX_MUTE_KEY) === 'true';
            this.syncMusicPlayback();
            window.dispatchEvent(new Event('blocks-sound'));
        });
    }

    init() {
        if (!this.initialized) {
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return;
                this.ctx = new AudioCtx();
                this.initialized = true;
            } catch (e) {
                return;
            }
        }
        this.unmute();
    }

    resumeContext() {
        if (!this.ctx || this.ctx.state !== 'suspended') return;
        try {
            const p = this.ctx.resume();
            if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) { /* ignore */ }
    }

    unmute() {
        if (!this.ctx) return;
        this.resumeContext();
        if (this.canPlayMusic()) this.startMusic();
    }

    startMusic() {
        if (!this.ctx || !this.canPlayMusic()) return;
        this.resumeContext();
        if (this.musicPlaying) return;
        this.musicPlaying = true;
        this.musicIndex = 0;
        this.musicTimer = setInterval(() => this.playMusicNote(), 160);
    }

    stopMusic() {
        this.musicPlaying = false;
        if (this.musicTimer) {
            clearInterval(this.musicTimer);
            this.musicTimer = null;
        }
    }

    toggleMusic() {
        if (this.masterMuted) {
            this.masterMuted = false;
            safeSet(MASTER_SOUND_KEY, 'true');
            this.musicMuted = false;
        } else {
            this.musicMuted = !this.musicMuted;
        }
        safeSet(MUSIC_MUTE_KEY, String(this.musicMuted));
        if (!this.musicMuted && !this.initialized) this.init();
        this.syncMusicPlayback();
        return this.musicMuted;
    }

    toggleSfx() {
        if (this.masterMuted) {
            this.masterMuted = false;
            safeSet(MASTER_SOUND_KEY, 'true');
            this.sfxMuted = false;
        } else {
            this.sfxMuted = !this.sfxMuted;
        }
        safeSet(SFX_MUTE_KEY, String(this.sfxMuted));
        if (!this.sfxMuted && !this.initialized) this.init();
        this.syncMusicPlayback();
        return this.sfxMuted;
    }

    playMusicNote() {
        if (!this.ctx || !this.canPlayMusic() || this.ctx.state !== 'running') return;
        const [freq, dur] = MELODY[this.musicIndex % MELODY.length];
        this.musicIndex++;
        if (freq === 0) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1500;
        osc.type = 'square';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur);
    }

    play(type) {
        if (!SFX_TYPES.has(type)) return;
        if (!this.ctx || this.sfxMuted || this.masterMuted) return;
        if (this.ctx.state !== 'running') {
            this.resumeContext();
            return;
        }
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        switch (type) {
            case 'move':
                osc.frequency.value = 200;
                gain.gain.setValueAtTime(0.1, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                osc.start(now);
                osc.stop(now + 0.05);
                break;
            case 'rotate':
                osc.frequency.value = 400;
                osc.type = 'sine';
                gain.gain.setValueAtTime(0.12, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                osc.start(now);
                osc.stop(now + 0.08);
                break;
            case 'drop':
                osc.frequency.value = 650;
                osc.type = 'square';
                gain.gain.setValueAtTime(0.16, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                osc.start(now);
                osc.stop(now + 0.05);
                break;
            case 'tick':
                osc.frequency.value = 950;
                osc.type = 'sine';
                gain.gain.setValueAtTime(0.08, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
                osc.start(now);
                osc.stop(now + 0.03);
                break;
            case 'land': {
                osc.frequency.setValueAtTime(180, now);
                osc.frequency.exponentialRampToValueAtTime(60, now + 0.12);
                osc.type = 'sine';
                gain.gain.setValueAtTime(0.35, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
                osc.start(now);
                osc.stop(now + 0.18);
                const thock = this.ctx.createOscillator();
                const thockGain = this.ctx.createGain();
                thock.type = 'square';
                thock.frequency.value = 900;
                thockGain.gain.setValueAtTime(0.13, now);
                thockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
                thock.connect(thockGain);
                thockGain.connect(this.ctx.destination);
                thock.start(now);
                thock.stop(now + 0.06);
                break;
            }
            case 'bind':
                osc.frequency.setValueAtTime(280, now);
                osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
                osc.type = 'triangle';
                gain.gain.setValueAtTime(0.16, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                osc.start(now);
                osc.stop(now + 0.2);
                break;
            case 'vault':
                [659, 784, 988, 1318].forEach((f, i) => {
                    const o = this.ctx.createOscillator();
                    const g = this.ctx.createGain();
                    o.type = 'square';
                    o.frequency.value = f;
                    const t = now + i * 0.09;
                    g.gain.setValueAtTime(0.13, t);
                    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
                    o.connect(g);
                    g.connect(this.ctx.destination);
                    o.start(t);
                    o.stop(t + 0.12);
                });
                osc.frequency.value = 330;
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(0.07, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
                osc.start(now);
                osc.stop(now + 0.45);
                break;
            case 'gameover':
                osc.frequency.setValueAtTime(400, now);
                osc.frequency.exponentialRampToValueAtTime(100, now + 0.5);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
                osc.start(now);
                osc.stop(now + 0.5);
                break;
        }
    }
}
