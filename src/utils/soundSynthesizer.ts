/**
 * Web Audio API sound effects synthesizer for Moroccan Parchisi.
 * Zero external MP3 dependencies. Supports granular category toggles with persistence.
 */

export interface SoundCategoriesConfig {
  master: boolean;
  dice: boolean;
  moves: boolean;
  captures: boolean;
  fanfares: boolean;
  reactions: boolean;
  timer: boolean;
}

export const DEFAULT_SOUND_CONFIG: SoundCategoriesConfig = {
  master: true,
  dice: true,
  moves: true,
  captures: true,
  fanfares: true,
  reactions: true,
  timer: true,
};

const SOUND_STORAGE_KEY = 'moroccan_parchisi_sound_config';

class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  public config: SoundCategoriesConfig = { ...DEFAULT_SOUND_CONFIG };

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        this.config = {
          master: typeof parsed.master === 'boolean' ? parsed.master : true,
          dice: typeof parsed.dice === 'boolean' ? parsed.dice : true,
          moves: typeof parsed.moves === 'boolean' ? parsed.moves : true,
          captures: typeof parsed.captures === 'boolean' ? parsed.captures : true,
          fanfares: typeof parsed.fanfares === 'boolean' ? parsed.fanfares : true,
          reactions: typeof parsed.reactions === 'boolean' ? parsed.reactions : true,
          timer: typeof parsed.timer === 'boolean' ? parsed.timer : true,
        };
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  public saveToStorage() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(this.config));
    } catch {
      // Ignore storage errors
    }
  }

  public setCategoryEnabled(cat: keyof SoundCategoriesConfig, enabled: boolean) {
    this.config[cat] = enabled;
    this.saveToStorage();
  }

  public setMasterEnabled(enabled: boolean) {
    this.config.master = enabled;
    this.saveToStorage();
  }

  // Backwards compatibility property
  get enabled(): boolean {
    return this.config.master;
  }
  set enabled(val: boolean) {
    this.setMasterEnabled(val);
  }

  private getContext(): AudioContext | null {
    if (!this.config.master) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playDiceRoll() {
    if (!this.config.master || !this.config.dice) return;
    const ctx = this.getContext();
    if (!ctx) return;
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        if (!this.ctx || !this.config.master || !this.config.dice) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140 + Math.random() * 110, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.16, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.045);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.045);
      }, i * 38);
    }
  }

  playMoveStep(stepIndex: number = 0) {
    if (!this.config.master || !this.config.moves) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      // Gentle melodic progression: base pitch around 420Hz modulated by step index
      const pitchMod = Math.min(stepIndex * 12, 140);
      const baseFreq = 420 + pitchMod;

      // Layer 1: Crisp tactile tap transient (pawn landing on Moroccan ceramic/wood)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, now + 0.048);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.048);

      // Layer 2: Warm subtle wooden resonance tap
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(160 + (stepIndex % 4) * 8, now);
      subOsc.frequency.exponentialRampToValueAtTime(110, now + 0.045);

      subGain.gain.setValueAtTime(0.09, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(now);
      subOsc.stop(now + 0.045);
    } catch {
      // Audio playback failsafe
    }
  }

  playCapture() {
    if (!this.config.master || !this.config.captures) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 0.28);
    gain.gain.setValueAtTime(0.32, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.28);
  }

  playPenalty() {
    if (!this.config.master || !this.config.captures) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const notes = [280, 210];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);
      gain.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.14 + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.13);
    });
  }

  playGoalFanfare() {
    if (!this.config.master || !this.config.fanfares) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.11);
      gain.gain.setValueAtTime(0.25, ctx.currentTime + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + idx * 0.11 + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.11);
      osc.stop(ctx.currentTime + idx * 0.11 + 0.26);
    });
  }

  playReactionPop() {
    if (!this.config.master || !this.config.reactions) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(760, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  }

  private activeTimerNodes: { osc: OscillatorNode; stopTime: number }[] = [];

  /**
   * Unlock AudioContext on mobile user touch/click.
   */
  public unlockAudio() {
    const ctx = this.getContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  /**
   * Stop any pending or active timer countdown sounds immediately.
   */
  public stopTimerSounds() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const node of this.activeTimerNodes) {
      try {
        node.osc.stop(now);
      } catch {}
    }
    this.activeTimerNodes = [];
  }

  /**
   * Turn notification: plays a crisp melodic ascending chime for current player's turn,
   * or a discreet soft tap for opponent's turn. Also triggers phone vibration for player's turn.
   */
  playTurnNotification(isMyTurn: boolean) {
    if (!this.config.master) return;
    const ctx = this.getContext();
    if (!ctx) return;

    if (isMyTurn) {
      // Pleasant, crisp Moroccan ascending chime (C5 -> E5 -> G5 -> C6)
      const pitches = [523.25, 659.25, 783.99, 1046.5];
      const now = ctx.currentTime;
      pitches.forEach((freq, idx) => {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.05);
          gain.gain.setValueAtTime(0.18, now + idx * 0.05);
          gain.gain.exponentialRampToValueAtTime(0.005, now + idx * 0.05 + 0.12);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.05);
          osc.stop(now + idx * 0.05 + 0.12);
        } catch {}
      });

      // Phone vibration on supported mobile devices
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([100, 50, 100]);
        } catch {}
      }
    } else {
      // Discreet subtle ping for opponent's turn (330Hz gentle indicator)
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(330, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
      } catch {}
    }
  }

  /**
   * Warning countdown tick: begins exactly at 10 seconds and ticks down 10, 9, 8, 7, 6, 5, 4, 3, 2, 1.
   * Pitch escalates cleanly from 520Hz up to 960Hz. Noticeable without being harsh.
   */
  playTimerWarningTick(sec: number) {
    if (!this.config.master || !this.config.timer) return;
    const ctx = this.getContext();
    if (!ctx) return;

    this.stopTimerSounds();

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = sec <= 3 ? 'triangle' : 'sine';

      // Clean scale: 10s -> 520Hz, 5s -> 680Hz, 1s -> 960Hz
      const clampedSec = Math.max(1, Math.min(10, sec));
      const baseFreq = clampedSec <= 5
        ? 680 + (5 - clampedSec) * 70
        : 520 + (10 - clampedSec) * 32;

      osc.frequency.setValueAtTime(baseFreq, now);
      // Volume slightly higher on final 3 seconds
      const peakGain = clampedSec <= 3 ? 0.22 : 0.16;
      gain.gain.setValueAtTime(peakGain, now);
      gain.gain.exponentialRampToValueAtTime(0.005, now + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);

      this.activeTimerNodes.push({ osc, stopTime: now + 0.06 });
    } catch {}
  }

  /**
   * TIME'S UP sound: distinct, clearly audible buzzer with rich warmth.
   */
  playTimeoutBuzzer() {
    if (!this.config.master || !this.config.timer) return;
    const ctx = this.getContext();
    if (!ctx) return;

    this.stopTimerSounds();

    const notes = [260, 180];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);
        gain.gain.setValueAtTime(0.22, now + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.005, now + idx * 0.1 + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.14);
        this.activeTimerNodes.push({ osc, stopTime: now + idx * 0.1 + 0.14 });
      } catch {}
    });
  }

  playTimesUpSound() {
    this.playTimeoutBuzzer();
  }

  /**
   * Preview/Test a specific sound effect regardless of category state,
   * as long as user clicked the preview button in settings.
   */
  previewSound(category: 'dice' | 'moves' | 'captures' | 'fanfares' | 'reactions' | 'timer') {
    // temporarily ensure audio context is active
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.ctx) return;

    if (category === 'dice') {
      for (let i = 0; i < 5; i++) {
        setTimeout(() => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(160 + Math.random() * 90, this.ctx.currentTime);
          gain.gain.setValueAtTime(0.16, this.ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.045);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start();
          osc.stop(this.ctx.currentTime + 0.045);
        }, i * 40);
      }
    } else if (category === 'moves') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(540, this.ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    } else if (category === 'captures') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.28, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.25);
    } else if (category === 'fanfares') {
      const notes = [261.63, 329.63, 392.0, 523.25];
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + idx * 0.1);
        gain.gain.setValueAtTime(0.22, this.ctx.currentTime + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + idx * 0.1 + 0.24);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(this.ctx.currentTime + idx * 0.1);
        osc.stop(this.ctx.currentTime + idx * 0.1 + 0.24);
      });
    } else if (category === 'reactions') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(500, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(780, this.ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.16, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.09);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.09);
    } else if (category === 'timer') {
      this.playTimerWarningTick(3);
    }
  }

  playCardDraw() {
    this.playReactionPop();
  }

  playSafeSquareChime() {
    this.playReactionPop();
  }

  playCoinReward() {
    this.playGoalFanfare();
  }
}

export const soundFX = new SoundSynthesizer();
