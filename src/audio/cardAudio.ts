import type { SoundCue, SoundCueType } from '../types/poker';

export interface PlayCueOptions {
  volume?: number;
  pitch?: number;
  pan?: number;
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

function clampPan(value: number): number {
  return value < -1 ? -1 : value > 1 ? 1 : value;
}

/**
 * Multi-variation real studio-recorded CC0 playing-card foley sample manifest
 * (Kenney Casino Audio CC0 + Open-Patience CC0, peak-aligned & studio-mastered MP3).
 */
const SAMPLE_MANIFEST: Record<SoundCueType, readonly string[]> = {
  slide: [
    '/audio/cards/slide-1.mp3',
    '/audio/cards/slide-2.mp3',
    '/audio/cards/slide-3.mp3',
    '/audio/cards/slide-4.mp3',
  ],
  tick: [
    '/audio/cards/tick-1.mp3',
    '/audio/cards/tick-2.mp3',
    '/audio/cards/tick-3.mp3',
    '/audio/cards/tick-4.mp3',
    '/audio/cards/tick-5.mp3',
  ],
  flick: [
    '/audio/cards/flick-1.mp3',
    '/audio/cards/flick-2.mp3',
    '/audio/cards/flick-3.mp3',
  ],
  peel: [
    '/audio/cards/peel-1.mp3',
    '/audio/cards/peel-2.mp3',
  ],
  flip: [
    '/audio/cards/flip-1.mp3',
    '/audio/cards/flip-2.mp3',
    '/audio/cards/flip-3.mp3',
  ],
  deal: [
    '/audio/cards/deal-1.mp3',
    '/audio/cards/deal-2.mp3',
    '/audio/cards/deal-3.mp3',
    '/audio/cards/deal-4.mp3',
  ],
  bridge: [
    '/audio/cards/bridge-1.mp3',
    '/audio/cards/bridge-2.mp3',
  ],
  gather: [
    '/audio/cards/gather-1.mp3',
    '/audio/cards/gather-2.mp3',
    '/audio/cards/gather-3.mp3',
    '/audio/cards/gather-4.mp3',
  ],
};

/** Per-cue gain calibration so rapid waves sit naturally beneath hero flips & snaps */
const CUE_GAIN_TRIM: Record<SoundCueType, number> = {
  slide: 0.72,
  tick: 0.44,
  flick: 0.88,
  peel: 0.68,
  flip: 0.86,
  deal: 0.76,
  bridge: 0.92,
  gather: 0.84,
};

/**
 * Studio-grade playing-card foley engine powered by real CC0 microphone recordings:
 * - Multi-variation no-repeat sample pools (eliminates robotic machine-gun repetition)
 * - Subtle organic pitch & velocity-mapped lowpass warmth per card event
 * - Stereo spatial panning aligned with card positions on the tabletop
 * - Subtle short tabletop studio early-reflection room ambience (ConvolverNode)
 * - Master soft-limiting DynamicsCompressor for distortion-free rapid cascades
 * - Graceful silent no-op in non-browser / headless test runtimes
 */
export class CardAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetSend: GainNode | null = null;
  private noiseFallbackBuffer: AudioBuffer | null = null;

  private readonly samplePools = new Map<SoundCueType, AudioBuffer[]>();
  private readonly lastIndexByType = new Map<SoundCueType, number>();
  private preloadStarted = false;

  private muted = false;
  private volume = 0.76;

  unlock(): boolean {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return false;

    try {
      if (!this.ctx) {
        this.ctx = new Ctor();
        this.setupAudioGraph(this.ctx);
        this.preloadSamples(this.ctx);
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

  getLoadedSampleCount(): number {
    let total = 0;
    for (const pool of this.samplePools.values()) {
      total += pool.length;
    }
    return total;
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
    this.playCue(cue.type, {
      volume: cue.volume,
      pitch: cue.pitch,
      pan: cue.pan,
    });
  }

  playCue(type: SoundCueType, options?: PlayCueOptions): void {
    if (this.muted) return;
    if (!this.ctx || !this.dryBus || !this.masterGain) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const gainScale = clampUnit(options?.volume ?? 1);
    const pitch = Math.max(0.55, Math.min(2.0, options?.pitch ?? 1));
    const pan = clampPan(options?.pan ?? 0);

    const pool = this.samplePools.get(type);
    if (pool && pool.length > 0) {
      this.playRealSample(type, pool, now, gainScale, pitch, pan);
      return;
    }

    // Ultra-brief fallback only if cue fires in the first few ms before MP3 decode finishes
    this.playMinimalFallback(type, now, gainScale, pitch, pan);
  }

  dispose(): void {
    this.samplePools.clear();
    this.lastIndexByType.clear();
    this.preloadStarted = false;
    if (this.ctx) {
      const closing = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      this.dryBus = null;
      this.wetSend = null;
      this.noiseFallbackBuffer = null;
      void closing.close().catch(() => {
        // Ignore close errors on already-closed contexts.
      });
    }
  }

  private setupAudioGraph(ctx: AudioContext): void {
    // Master soft-limiter prevents distortion during 26-card riffle/wave cascades
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -11;
    compressor.knee.value = 14;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.002;
    compressor.release.value = 0.09;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;

    const dry = ctx.createGain();
    dry.gain.value = 1.0;

    // Subtle short tabletop studio room early reflections (14% wet, ~140ms warm linen/wood decay)
    const wetSend = ctx.createGain();
    wetSend.gain.value = 0.14;
    try {
      const convolver = ctx.createConvolver();
      convolver.buffer = this.buildTabletopRoomIR(ctx);
      wetSend.connect(convolver);
      convolver.connect(compressor);
    } catch {
      // Fallback safely without convolver if unavailable
    }

    dry.connect(compressor);
    compressor.connect(master);
    master.connect(ctx.destination);

    this.masterGain = master;
    this.dryBus = dry;
    this.wetSend = wetSend;
    this.noiseFallbackBuffer = this.buildFallbackNoiseBuffer(ctx);
  }

  private preloadSamples(ctx: AudioContext): void {
    if (this.preloadStarted || typeof fetch !== 'function') return;
    this.preloadStarted = true;

    const types = Object.keys(SAMPLE_MANIFEST) as SoundCueType[];
    for (const type of types) {
      const urls = SAMPLE_MANIFEST[type];
      const pool: AudioBuffer[] = [];
      this.samplePools.set(type, pool);

      for (const url of urls) {
        void fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((arr) => {
            if (!arr || this.ctx !== ctx) return null;
            return ctx.decodeAudioData(arr);
          })
          .then((decoded) => {
            if (decoded && this.ctx === ctx) {
              pool.push(decoded);
            }
          })
          .catch(() => {
            // Keep running cleanly even if an individual audio file fails to fetch
          });
      }
    }
  }

  private pickNoRepeatBuffer(type: SoundCueType, pool: AudioBuffer[]): AudioBuffer {
    if (pool.length === 1) return pool[0];
    const lastIdx = this.lastIndexByType.get(type) ?? -1;
    let idx = Math.floor(Math.random() * pool.length);
    if (idx === lastIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    }
    this.lastIndexByType.set(type, idx);
    return pool[idx];
  }

  private playRealSample(
    type: SoundCueType,
    pool: AudioBuffer[],
    now: number,
    vol: number,
    pitch: number,
    pan: number,
  ): void {
    const ctx = this.ctx!;
    const buffer = this.pickNoRepeatBuffer(type, pool);

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    // Subtle organic playback-rate humanization (±4.5%) so no two cards sound identical
    const jitter = 1 + (Math.random() * 2 - 1) * 0.045;
    src.playbackRate.setValueAtTime(Math.max(0.6, Math.min(1.85, pitch * jitter)), now);

    // Velocity-mapped lowpass warmth: gentle moves sound warm & papery, crisp flicks shine up to 15 kHz
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    const cutoff = 5800 + clampUnit(vol) * 9800;
    toneFilter.frequency.setValueAtTime(cutoff, now);
    toneFilter.Q.value = 0.65;

    const gain = ctx.createGain();
    const levelJitter = 0.92 + Math.random() * 0.16;
    const targetGain = Math.max(0.0001, CUE_GAIN_TRIM[type] * vol * levelJitter);
    gain.gain.setValueAtTime(targetGain, now);

    src.connect(toneFilter);
    toneFilter.connect(gain);

    // Stereo panning (with graceful mono fallback if StereoPannerNode is unavailable)
    let outNode: AudioNode = gain;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      const microPan = clampPan(pan + (Math.random() * 2 - 1) * 0.06);
      panner.pan.setValueAtTime(microPan, now);
      gain.connect(panner);
      outNode = panner;
    }

    outNode.connect(this.dryBus!);
    if (this.wetSend) {
      outNode.connect(this.wetSend);
    }

    src.start(now);
  }

  /**
   * Builds a compact 0.14s stereo studio early-reflection impulse response
   * simulating a real linen/wood card table inside a cozy acoustically-treated room.
   */
  private buildTabletopRoomIR(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.14);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let state = ch === 0 ? 48271 : 91823;
      let lp = 0;
      for (let i = 0; i < length; i++) {
        state = (state * 1664525 + 1013904223) >>> 0;
        const white = (state / 0xffffffff) * 2 - 1;
        // Warm low-pass damping simulating wood tabletop & soft linen absorption
        lp = lp * 0.58 + white * 0.42;
        const t = i / length;
        const env = Math.pow(1 - t, 3.2);
        // Discrete early reflection taps at 4ms, 11ms, 23ms
        const tap =
          i === Math.floor(ctx.sampleRate * 0.004)
            ? 0.45
            : i === Math.floor(ctx.sampleRate * (ch === 0 ? 0.011 : 0.013))
              ? 0.28
              : i === Math.floor(ctx.sampleRate * (ch === 0 ? 0.023 : 0.026))
                ? 0.16
                : 0;
        data[i] = (lp * 0.24 + tap) * env;
      }
    }
    return ir;
  }

  private buildFallbackNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let state = 1337;
    let prev = 0;
    for (let i = 0; i < length; i++) {
      state = (state * 1664525 + 1013904223) >>> 0;
      const white = (state / 0xffffffff) * 2 - 1;
      prev = prev * 0.4 + white * 0.6;
      data[i] = prev;
    }
    return buffer;
  }

  private playMinimalFallback(
    type: SoundCueType,
    now: number,
    vol: number,
    pitch: number,
    pan: number,
  ): void {
    const ctx = this.ctx!;
    if (!this.noiseFallbackBuffer) return;
    const dur = type === 'tick' ? 0.03 : 0.11;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseFallbackBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800 * pitch, now);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14 * vol, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, now);
      gain.connect(panner);
      panner.connect(this.dryBus!);
    } else {
      gain.connect(this.dryBus!);
    }
    src.start(now, 0, dur + 0.01);
  }
}
