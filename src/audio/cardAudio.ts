import type { SoundCue, SoundCueType } from '../types/poker';

export interface PlayCueOptions {
  volume?: number;
  pitch?: number;
}

type AudioContextConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof globalThis === 'undefined') return null;
  const g = globalThis as typeof globalThis & {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function clampUnit(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/**
 * Procedural Web Audio synthesizer for realistic poker card foley.
 * Zero external audio files; safely no-ops when muted, locked, or in non-browser runtimes.
 */
export class CardAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.72;

  unlock(): boolean {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return false;

    try {
      if (!this.ctx) {
        this.ctx = new Ctor();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Ignore autoplay rejection until a user gesture occurs.
        });
      }
      return this.ctx.state === 'running';
    } catch {
      return false;
    }
  }

  isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.015,
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(volume: number): void {
    this.volume = clampUnit(volume);
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  getVolume(): number {
    return this.volume;
  }

  triggerCue(cue: SoundCue): void {
    this.playCue(cue.type, { volume: cue.volume, pitch: cue.pitch });
  }

  playCue(type: SoundCueType, options?: PlayCueOptions): void {
    if (this.muted) return;
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const gainScale = clampUnit(options?.volume ?? 1);
    const pitch = Math.max(0.4, Math.min(2.4, options?.pitch ?? 1));

    switch (type) {
      case 'slide':
        this.synthSlide(now, gainScale, pitch);
        break;
      case 'tick':
        this.synthTick(now, gainScale, pitch);
        break;
      case 'flick':
        this.synthFlick(now, gainScale, pitch);
        break;
      case 'peel':
        this.synthPeel(now, gainScale, pitch);
        break;
      case 'flip':
        this.synthFlip(now, gainScale, pitch);
        break;
      case 'deal':
        this.synthDeal(now, gainScale, pitch);
        break;
      case 'bridge':
        this.synthBridge(now, gainScale, pitch);
        break;
      case 'gather':
        this.synthGather(now, gainScale, pitch);
        break;
    }
  }

  dispose(): void {
    if (this.ctx) {
      const closing = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      void closing.close().catch(() => {
        // Ignore close errors on already-closed contexts.
      });
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Slightly pink-tilted cardstock friction noise (deterministic LCG)
    let state = 1337;
    let prev = 0;
    for (let i = 0; i < length; i++) {
      state = (state * 1664525 + 1013904223) >>> 0;
      const white = (state / 0xffffffff) * 2 - 1;
      prev = prev * 0.35 + white * 0.65;
      data[i] = prev;
    }
    return buffer;
  }

  private createNoiseSource(startTime: number, duration: number): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const maxOffset = Math.max(0, (this.noiseBuffer?.duration ?? 1) - duration - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    source.start(startTime, offset, duration + 0.02);
    return source;
  }

  private synthSlide(now: number, vol: number, pitch: number): void {
    const ctx = this.ctx!;
    const dur = 0.28;
    const src = this.createNoiseSource(now, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.3;
    filter.frequency.setValueAtTime(950 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(2150 * pitch, now + dur * 0.55);
    filter.frequency.exponentialRampToValueAtTime(1100 * pitch, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24 * vol, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
  }

  private synthTick(now: number, vol: number, pitch: number): void {
    const ctx = this.ctx!;
    const dur = 0.032;
    const src = this.createNoiseSource(now, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(2900 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(1500 * pitch, now + dur);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.22 * vol, now + 0.003);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain!);

    // Subtle cardstock body impulse
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(160 * pitch, now + 0.018);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.07 * vol, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);

    osc.connect(oGain);
    oGain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.024);
  }

  private synthFlick(now: number, vol: number, pitch: number): void {
    const ctx = this.ctx!;
    const dur = 0.055;
    const src = this.createNoiseSource(now, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.0;
    filter.frequency.setValueAtTime(2200 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(950 * pitch, now + dur);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.32 * vol, now + 0.004);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain!);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(210 * pitch, now + 0.036);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.14 * vol, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

    osc.connect(oGain);
    oGain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.044);
  }

  private synthPeel(now: number, vol: number, pitch: number): void {
    const ctx = this.ctx!;
    const dur = 0.44;
    const src = this.createNoiseSource(now, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(640 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(1450 * pitch, now + dur * 0.72);
    filter.frequency.exponentialRampToValueAtTime(920 * pitch, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18 * vol, now + 0.11);
    gain.gain.linearRampToValueAtTime(0.14 * vol, now + dur * 0.75);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
  }

  private synthFlip(now: number, vol: number, pitch: number): void {
    const ctx = this.ctx!;
    const dur = 0.17;
    const src = this.createNoiseSource(now, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(540 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(2100 * pitch, now + 0.075);
    filter.frequency.exponentialRampToValueAtTime(880 * pitch, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.32 * vol, now + 0.032);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);

    // Crisp trailing snap as card settles flat
    this.synthTick(now + 0.065, vol * 0.75, pitch * 1.05);
  }

  private synthDeal(now: number, vol: number, pitch: number): void {
    const ctx = this.ctx!;
    const dur = 0.075;
    const src = this.createNoiseSource(now, dur);

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.Q.value = 1.6;
    hp.frequency.setValueAtTime(1900 * pitch, now);
    hp.frequency.exponentialRampToValueAtTime(1100 * pitch, now + dur);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.24 * vol, now + 0.008);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(hp);
    hp.connect(nGain);
    nGain.connect(this.masterGain!);

    // Warm tabletop landing thump
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195 * pitch, now + 0.015);
    osc.frequency.exponentialRampToValueAtTime(82 * pitch, now + 0.06);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.linearRampToValueAtTime(0.14 * vol, now + 0.018);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(oGain);
    oGain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  private synthBridge(now: number, vol: number, pitch: number): void {
    const ctx = this.ctx!;
    const dur = 0.24;
    const src = this.createNoiseSource(now, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.0;
    filter.frequency.setValueAtTime(460 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(1750 * pitch, now + dur * 0.75);
    filter.frequency.exponentialRampToValueAtTime(900 * pitch, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28 * vol, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(135 * pitch, now + 0.12);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.1 * vol, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    osc.connect(oGain);
    oGain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  private synthGather(now: number, vol: number, pitch: number): void {
    const ctx = this.ctx!;
    const dur = 0.2;
    const src = this.createNoiseSource(now, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(1350 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(620 * pitch, now + dur);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.25 * vol, now + 0.025);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain!);

    // Solid deck square-up pat
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 * pitch, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(62 * pitch, now + 0.11);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.linearRampToValueAtTime(0.18 * vol, now + 0.036);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    osc.connect(oGain);
    oGain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.13);
  }
}

export function createCardAudioEngine(): CardAudioEngine {
  return new CardAudioEngine();
}
