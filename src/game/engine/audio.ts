import { SoundEffectType } from '../types';

class MartialAudioEngine {
  private ctx: AudioContext | null = null;
  private volume = 0.65;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.01) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  public play(type: SoundEffectType) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterGain = this.volume * 0.35;

    switch (type) {
      case 'slash_light':
        this.playFilteredNoise(ctx, now, 0.11, 1400, 3200, masterGain * 0.65);
        break;
      case 'slash_heavy':
        this.playFilteredNoise(ctx, now, 0.19, 800, 2600, masterGain * 0.95);
        this.playTone(ctx, now, 'triangle', 220, 95, 0.16, masterGain * 0.45);
        break;
      case 'punch_light':
        this.playFilteredNoise(ctx, now, 0.08, 600, 1400, masterGain * 0.5);
        break;
      case 'punch_heavy':
        this.playFilteredNoise(ctx, now, 0.15, 350, 900, masterGain * 0.85);
        this.playTone(ctx, now, 'sine', 160, 55, 0.16, masterGain * 0.7);
        break;
      case 'spear_thrust':
        this.playFilteredNoise(ctx, now, 0.12, 1900, 4200, masterGain * 0.75);
        break;
      case 'dash':
        this.playFilteredNoise(ctx, now, 0.13, 500, 1800, masterGain * 0.55);
        break;
      case 'jump':
        this.playTone(ctx, now, 'sine', 180, 380, 0.1, masterGain * 0.35);
        break;
      case 'hit_light':
        this.playTone(ctx, now, 'triangle', 175, 55, 0.11, masterGain * 0.85);
        this.playFilteredNoise(ctx, now, 0.07, 900, 2000, masterGain * 0.65);
        break;
      case 'hit_heavy':
        this.playTone(ctx, now, 'sawtooth', 135, 38, 0.24, masterGain * 0.95);
        this.playFilteredNoise(ctx, now, 0.18, 350, 1400, masterGain * 1.0);
        break;
      case 'hit_slash':
        this.playTone(ctx, now, 'sawtooth', 420, 140, 0.12, masterGain * 0.5);
        this.playFilteredNoise(ctx, now, 0.11, 2200, 5200, masterGain * 0.85);
        break;
      case 'guard':
        this.playTone(ctx, now, 'square', 320, 180, 0.09, masterGain * 0.45);
        this.playFilteredNoise(ctx, now, 0.07, 1200, 2400, masterGain * 0.4);
        break;
      case 'parry':
        this.playTone(ctx, now, 'sine', 1180, 1620, 0.25, masterGain * 0.85);
        this.playTone(ctx, now + 0.02, 'triangle', 1760, 1320, 0.28, masterGain * 0.65);
        break;
      case 'skill':
        this.playTone(ctx, now, 'sawtooth', 260, 680, 0.22, masterGain * 0.6);
        this.playFilteredNoise(ctx, now, 0.2, 900, 3600, masterGain * 0.75);
        break;
      case 'ultimate':
        this.playTone(ctx, now, 'sawtooth', 140, 520, 0.45, masterGain * 0.85);
        this.playTone(ctx, now + 0.08, 'sine', 440, 880, 0.42, masterGain * 0.7);
        this.playFilteredNoise(ctx, now, 0.38, 400, 3800, masterGain * 0.9);
        break;
      case 'ko':
        this.playTone(ctx, now, 'sawtooth', 180, 36, 0.55, masterGain * 1.1);
        this.playFilteredNoise(ctx, now, 0.42, 200, 1200, masterGain * 1.0);
        break;
    }
  }

  public playVictoryFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = this.volume * 0.24;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(ctx, now + idx * 0.1, 'triangle', freq, freq, 0.26, g);
    });
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    wave: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainVal: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freqEnd),
      startTime + duration
    );

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(gainVal, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playFilteredNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    freqStart: number,
    freqEnd: number,
    gainVal: number
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(freqStart, startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(80, freqEnd),
      startTime + duration
    );

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(gainVal, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }
}

export const audioEngine = new MartialAudioEngine();
