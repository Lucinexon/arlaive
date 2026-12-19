import { Rarity } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.35;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isMuted() {
    return this.muted;
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainMult = 1,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    const peak = Math.max(0.001, this.volume * gainMult * 0.25);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public uiTap() {
    this.tone(560, 740, 0.06, 'sine', 0.7);
    this.tone(1120, 920, 0.04, 'triangle', 0.25, 0.01);
  }

  public cookieHop() {
    this.tone(360, 620, 0.09, 'sine', 0.7);
    this.tone(720, 980, 0.08, 'triangle', 0.4, 0.05);
  }

  public hit(isCrit = false) {
    if (isCrit) {
      this.tone(320, 95, 0.12, 'sawtooth', 0.55);
      this.tone(920, 1380, 0.08, 'triangle', 0.5);
    } else {
      this.tone(240, 110, 0.07, 'square', 0.25);
    }
  }

  public heal() {
    this.tone(523.25, 659.25, 0.18, 'sine', 0.45);
    this.tone(783.99, 1046.5, 0.22, 'sine', 0.35, 0.06);
  }

  public skillCast(rarity: Rarity | 'Enemy' | 'Boss' | 'Summon') {
    if (rarity === 'Ultimate') {
      // Dramatic shattering glass + abyssal choir chord
      this.tone(130.81, 110, 0.65, 'sawtooth', 0.65);
      this.tone(311.13, 622.25, 0.42, 'triangle', 0.55, 0.04);
      this.tone(932.33, 1864.66, 0.32, 'sine', 0.45, 0.08);
      this.tone(155.56, 77.78, 0.75, 'square', 0.32, 0.12);
    } else if (rarity === 'Legendary') {
      this.tone(440, 880, 0.28, 'triangle', 0.6);
      this.tone(659.25, 1318.5, 0.32, 'sine', 0.5, 0.06);
      this.tone(220, 110, 0.25, 'sawtooth', 0.32);
    } else {
      this.tone(392, 659.25, 0.16, 'triangle', 0.45);
      this.tone(587.33, 783.99, 0.14, 'sine', 0.35, 0.04);
    }
  }

  public ovenRumble() {
    this.tone(85, 115, 0.45, 'sawtooth', 0.4);
    this.tone(110, 165, 0.4, 'triangle', 0.35, 0.1);
  }

  public gachaFakeOut() {
    this.tone(440, 1320, 0.22, 'square', 0.45);
    this.tone(880, 1760, 0.25, 'sine', 0.5, 0.1);
    this.tone(1320, 2200, 0.28, 'triangle', 0.45, 0.16);
  }

  public gachaReveal(rarity: Rarity) {
    if (rarity === 'Ultimate') {
      const notes = [261.63, 311.13, 392.0, 523.25, 622.25, 783.99, 1046.5];
      notes.forEach((n, i) => this.tone(n, n * 1.01, 0.45, 'triangle', 0.6, i * 0.07));
      this.tone(130.81, 65.41, 0.85, 'sawtooth', 0.4, 0.05);
    } else if (rarity === 'Legendary') {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => this.tone(n, n, 0.34, 'sine', 0.55, i * 0.065));
    } else if (rarity === 'Epic') {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, i) => this.tone(n, n, 0.24, 'triangle', 0.45, i * 0.06));
    } else if (rarity === 'Rare') {
      this.tone(523.25, 659.25, 0.16, 'sine', 0.35);
      this.tone(659.25, 783.99, 0.18, 'sine', 0.35, 0.07);
    } else {
      this.tone(440, 523.25, 0.12, 'sine', 0.28);
    }
  }

  public victory() {
    const seq = [523.25, 659.25, 783.99, 1046.5];
    seq.forEach((n, i) => this.tone(n, n, 0.28, 'triangle', 0.55, i * 0.1));
  }

  public defeat() {
    const seq = [392.0, 349.23, 311.13, 261.63];
    seq.forEach((n, i) => this.tone(n, n * 0.96, 0.28, 'sawtooth', 0.3, i * 0.12));
  }
}

export const soundEngine = new SoundEngine();
