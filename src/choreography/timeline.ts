import {
  DECK_SIZE,
  EFFECTS,
  TOTAL_SHOWREEL_DURATION,
  getEffectMeta,
  type ActEvaluation,
  type CameraPose,
  type CardPose,
  type EffectId,
  type FrameState,
  type SoundCue,
} from '../types/poker';
import { clamp, clamp01, lerp, lerpVec3 } from './easing';
import {
  createNeutralCardPose,
  evaluateAct,
  type EvaluateActOptions,
} from './acts';

export { createNeutralCardPose, evaluateAct, type EvaluateActOptions };

interface ActWindow {
  id: EffectId;
  start: number;
  end: number;
  duration: number;
}

const ACT_WINDOWS: readonly ActWindow[] = (() => {
  const windows: ActWindow[] = [];
  let cursor = 0;
  for (const effect of EFFECTS) {
    windows.push({
      id: effect.id,
      start: cursor,
      end: cursor + effect.duration,
      duration: effect.duration,
    });
    cursor += effect.duration;
  }
  return windows;
})();

const ACT_WINDOW_BY_ID: Record<EffectId, ActWindow> = ACT_WINDOWS.reduce(
  (acc, win) => {
    acc[win.id] = win;
    return acc;
  },
  {} as Record<EffectId, ActWindow>,
);

export function getActStartTime(actId: EffectId): number {
  return ACT_WINDOW_BY_ID[actId].start;
}

export function getActTimeRange(actId: EffectId): {
  start: number;
  end: number;
  duration: number;
} {
  const win = ACT_WINDOW_BY_ID[actId];
  return { start: win.start, end: win.end, duration: win.duration };
}

function wrapTime(time: number, period: number): number {
  if (!Number.isFinite(time) || period <= 0) return 0;
  const mod = time % period;
  return mod < 0 ? mod + period : mod;
}

export function evaluateShowreel(
  globalTime: number,
  opts?: EvaluateActOptions,
): ActEvaluation {
  const wrapped = wrapTime(globalTime, TOTAL_SHOWREEL_DURATION);
  let active = ACT_WINDOWS[ACT_WINDOWS.length - 1];
  for (const win of ACT_WINDOWS) {
    if (wrapped < win.end) {
      active = win;
      break;
    }
  }
  const localTime = clamp(wrapped - active.start, 0, active.duration);
  const frame = evaluateAct(active.id, localTime, opts);
  return {
    actId: active.id,
    localTime,
    duration: active.duration,
    progress: active.duration > 0 ? clamp01(localTime / active.duration) : 0,
    frame,
  };
}

export function evaluateSingleAct(
  actId: EffectId,
  localTime: number,
  opts?: EvaluateActOptions,
): ActEvaluation {
  const meta = getEffectMeta(actId);
  const safeTime = Number.isFinite(localTime) ? clamp(localTime, 0, meta.duration) : 0;
  const frame = evaluateAct(actId, safeTime, opts);
  return {
    actId,
    localTime: safeTime,
    duration: meta.duration,
    progress: meta.duration > 0 ? clamp01(safeTime / meta.duration) : 0,
    frame,
  };
}

function blendPose(a: CardPose, b: CardPose, t: number): CardPose {
  return {
    pos: lerpVec3(a.pos, b.pos, t),
    rot: lerpVec3(a.rot, b.rot, t),
    scale: lerp(a.scale, b.scale, t),
    bendX: lerp(a.bendX, b.bendX, t),
    bendY: lerp(a.bendY, b.bendY, t),
    curl: lerp(a.curl, b.curl, t),
    curlAngle: lerp(a.curlAngle, b.curlAngle, t),
    curlRadius: lerp(a.curlRadius, b.curlRadius, t),
  };
}

function blendCamera(a: CameraPose, b: CameraPose, t: number): CameraPose {
  const dofStrength = lerp(a.dofStrength, b.dofStrength, t);
  let heroIndex: number | null;
  if (dofStrength <= 0.01) {
    heroIndex = null;
  } else if (t < 0.5) {
    heroIndex = a.heroIndex ?? b.heroIndex;
  } else {
    heroIndex = b.heroIndex ?? a.heroIndex;
  }

  return {
    pos: lerpVec3(a.pos, b.pos, t),
    target: lerpVec3(a.target, b.target, t),
    fov: lerp(a.fov, b.fov, t),
    dofStrength,
    heroIndex,
  };
}

export function blendFrameStates(
  a: FrameState,
  b: FrameState,
  alpha: number,
): FrameState {
  const t = clamp01(Number.isFinite(alpha) ? alpha : 0);
  if (t <= 0) return a;
  if (t >= 1) return b;

  const count = Math.min(a.poses.length, b.poses.length, DECK_SIZE);
  const poses: CardPose[] = new Array(count);
  for (let i = 0; i < count; i++) {
    poses[i] = blendPose(a.poses[i], b.poses[i], t);
  }
  return {
    poses,
    camera: blendCamera(a.camera, b.camera, t),
  };
}

// ============================================================================
// Deterministic Sound Cue Schedules
// ============================================================================

function makeBurstTicks(
  prefix: string,
  start: number,
  end: number,
  count: number,
  volume: number,
  pitchStart: number,
  pitchEnd: number,
  panStart = 0,
  panEnd = 0,
): SoundCue[] {
  const cues: SoundCue[] = [];
  for (let i = 0; i < count; i++) {
    const frac = count > 1 ? i / (count - 1) : 0;
    cues.push({
      id: `${prefix}-${i}`,
      time: Number(lerp(start, end, frac).toFixed(3)),
      type: 'tick',
      volume: Number((volume * (0.85 + 0.15 * Math.sin(Math.PI * frac))).toFixed(3)),
      pitch: Number(lerp(pitchStart, pitchEnd, frac).toFixed(3)),
      pan: Number(lerp(panStart, panEnd, frac).toFixed(3)),
    });
  }
  return cues;
}

function buildActSoundCues(actId: EffectId): SoundCue[] {
  let cues: SoundCue[];

  switch (actId) {
    case 'three-row-gather':
      cues = [
        { id: 'trg-row-0', time: 0.84, type: 'slide', volume: 0.65, pitch: 0.96 },
        { id: 'trg-row-1', time: 0.96, type: 'slide', volume: 0.68, pitch: 1.02 },
        { id: 'trg-row-2', time: 1.08, type: 'slide', volume: 0.65, pitch: 1.08 },
        { id: 'trg-merge-top', time: 2.15, type: 'slide', volume: 0.7, pitch: 0.92 },
        { id: 'trg-merge-bot', time: 2.4, type: 'slide', volume: 0.72, pitch: 1.04 },
        { id: 'trg-square', time: 3.38, type: 'gather', volume: 0.85, pitch: 1.0 },
      ];
      break;

    case 'charlier-sybil':
      cues = [
        { id: 'cs-charlier-open', time: 0.16, type: 'slide', volume: 0.65, pitch: 0.94 },
        { id: 'cs-charlier-drop', time: 1.48, type: 'gather', volume: 0.78, pitch: 0.98 },
        { id: 'cs-charlier-close', time: 2.42, type: 'gather', volume: 0.84, pitch: 1.04 },
        { id: 'cs-sybil-split-1', time: 2.82, type: 'slide', volume: 0.62, pitch: 1.0 },
        { id: 'cs-sybil-split-2', time: 3.12, type: 'slide', volume: 0.64, pitch: 1.08 },
        { id: 'cs-sybil-twirl', time: 3.92, type: 'flip', volume: 0.76, pitch: 1.12 },
        { id: 'cs-sybil-fold-1', time: 5.45, type: 'slide', volume: 0.65, pitch: 0.96 },
        { id: 'cs-sybil-fold-2', time: 6.45, type: 'gather', volume: 0.82, pitch: 1.02 },
        { id: 'cs-sybil-pat', time: 6.92, type: 'gather', volume: 0.86, pitch: 0.98 },
      ];
      break;

    case 'spin-snap-change':
      cues = [
        { id: 'ssc-topshot', time: 0.08, type: 'flip', volume: 0.92, pitch: 1.16 },
        { id: 'ssc-flick-1', time: 2.12, type: 'flick', volume: 0.84, pitch: 0.98 },
        { id: 'ssc-flick-2', time: 2.64, type: 'flick', volume: 0.88, pitch: 1.06 },
        { id: 'ssc-windup', time: 3.24, type: 'peel', volume: 0.62, pitch: 1.02 },
        { id: 'ssc-snap', time: 3.62, type: 'flick', volume: 0.96, pitch: 1.24 },
        { id: 'ssc-morph', time: 3.68, type: 'flip', volume: 0.92, pitch: 1.12 },
        { id: 'ssc-return-flip', time: 5.9, type: 'flip', volume: 0.74, pitch: 0.94 },
        { id: 'ssc-land', time: 7.0, type: 'gather', volume: 0.72, pitch: 1.0 },
      ];
      break;

    case 'texas-holdem':
      cues = [
        { id: 'th-slide-stock', time: 0.06, type: 'slide', volume: 0.66, pitch: 0.95, pan: -0.45 },
        { id: 'th-hole-1', time: 0.82, type: 'deal', volume: 0.72, pitch: 0.96, pan: -0.18 },
        { id: 'th-hole-2', time: 1.04, type: 'deal', volume: 0.72, pitch: 1.02, pan: -0.16 },
        { id: 'th-hole-3', time: 1.26, type: 'deal', volume: 0.72, pitch: 0.98, pan: 0.18 },
        { id: 'th-hole-4', time: 1.48, type: 'deal', volume: 0.72, pitch: 1.04, pan: 0.18 },
        { id: 'th-burn-1', time: 2.06, type: 'slide', volume: 0.52, pitch: 0.92, pan: -0.35 },
        { id: 'th-flop-1', time: 2.36, type: 'deal', volume: 0.74, pitch: 1.0, pan: -0.52 },
        { id: 'th-flop-2', time: 2.53, type: 'deal', volume: 0.74, pitch: 1.04, pan: -0.26 },
        { id: 'th-flop-3', time: 2.7, type: 'deal', volume: 0.76, pitch: 1.08, pan: 0.0 },
        { id: 'th-flop-flip', time: 2.76, type: 'flip', volume: 0.82, pitch: 1.04, pan: -0.38 },
        { id: 'th-flop-flip-2', time: 2.94, type: 'flip', volume: 0.78, pitch: 1.08, pan: -0.08 },
        { id: 'th-burn-2', time: 3.66, type: 'slide', volume: 0.52, pitch: 0.92, pan: -0.35 },
        { id: 'th-turn-deal', time: 3.94, type: 'deal', volume: 0.76, pitch: 1.02, pan: 0.28 },
        { id: 'th-turn-flip', time: 4.24, type: 'flip', volume: 0.84, pitch: 1.08, pan: 0.28 },
        { id: 'th-burn-3', time: 4.84, type: 'slide', volume: 0.54, pitch: 0.9, pan: -0.35 },
        { id: 'th-river-deal', time: 5.15, type: 'deal', volume: 0.78, pitch: 1.04, pan: 0.54 },
        { id: 'th-river-flip', time: 5.46, type: 'flip', volume: 0.92, pitch: 1.12, pan: 0.54 },
        { id: 'th-showdown-1', time: 6.18, type: 'flip', volume: 0.86, pitch: 1.02, pan: -0.18 },
        { id: 'th-showdown-2', time: 6.32, type: 'flip', volume: 0.86, pitch: 1.08, pan: 0.18 },
        { id: 'th-scoop-1', time: 7.95, type: 'slide', volume: 0.74, pitch: 0.96, pan: 0.1 },
        { id: 'th-scoop-2', time: 8.5, type: 'slide', volume: 0.7, pitch: 1.02, pan: -0.3 },
        { id: 'th-square', time: 9.75, type: 'gather', volume: 0.84, pitch: 1.0, pan: 0 },
      ];
      break;

    case 'table-spiral':
      cues = [
        { id: 'ts-swirl-out', time: 0.08, type: 'bridge', volume: 0.65, pitch: 1.04, pan: 0 },
        ...makeBurstTicks('ts-open-ticks', 0.14, 1.45, 16, 0.44, 0.92, 1.14, 0.55, -0.55),
        ...makeBurstTicks('ts-wave-fwd', 1.9, 4.3, 24, 0.64, 0.92, 1.16, -0.68, 0.68),
        ...makeBurstTicks('ts-wave-rev', 4.95, 6.48, 20, 0.6, 1.14, 0.92, 0.68, -0.68),
        { id: 'ts-swirl-in', time: 6.85, type: 'slide', volume: 0.74, pitch: 0.98, pan: 0 },
        { id: 'ts-gather', time: 7.82, type: 'gather', volume: 0.84, pitch: 1.0, pan: 0 },
      ];
      break;

    case 'ribbon-wave':
      cues = [
        { id: 'rw-spread-1', time: 0.08, type: 'bridge', volume: 0.66, pitch: 0.98, pan: 0 },
        { id: 'rw-spread-2', time: 0.56, type: 'slide', volume: 0.64, pitch: 1.04, pan: 0.28 },
        ...makeBurstTicks('rw-fwd', 2.75, 5.55, 24, 0.64, 0.92, 1.16, -0.74, 0.74),
        ...makeBurstTicks('rw-rev', 6.35, 8.6, 20, 0.6, 1.14, 0.92, 0.74, -0.74),
        { id: 'rw-gather-slide', time: 9.05, type: 'slide', volume: 0.74, pitch: 0.95, pan: 0 },
        { id: 'rw-gather-pat', time: 10.22, type: 'gather', volume: 0.84, pitch: 1.0, pan: 0 },
      ];
      break;

    case 'riffle-bridge':
      cues = [
        { id: 'rb-split', time: 0.1, type: 'slide', volume: 0.68, pitch: 0.96, pan: 0 },
        { id: 'rb-cock', time: 1.08, type: 'peel', volume: 0.48, pitch: 0.94, pan: 0 },
        ...makeBurstTicks('rb-riffle', 1.62, 3.56, 26, 0.68, 0.94, 1.12, -0.18, 0.18),
        { id: 'rb-push', time: 3.74, type: 'slide', volume: 0.6, pitch: 0.92, pan: 0 },
        { id: 'rb-arch', time: 4.42, type: 'peel', volume: 0.58, pitch: 0.96, pan: 0 },
        { id: 'rb-waterfall', time: 5.18, type: 'bridge', volume: 0.94, pitch: 1.0, pan: 0 },
        ...makeBurstTicks('rb-cascade', 5.24, 6.12, 16, 0.56, 1.16, 0.9, -0.12, 0.12),
        { id: 'rb-square', time: 6.45, type: 'gather', volume: 0.84, pitch: 1.0, pan: 0 },
      ];
      break;

    case 'corner-peel':
      cues = [
        { id: 'cp-lift', time: 0.1, type: 'slide', volume: 0.6, pitch: 1.05 },
        { id: 'cp-flick-1', time: 1.35, type: 'flick', volume: 0.82, pitch: 0.96 },
        { id: 'cp-flick-2', time: 1.85, type: 'flick', volume: 0.86, pitch: 1.02 },
        { id: 'cp-flick-3', time: 2.35, type: 'flick', volume: 0.9, pitch: 1.08 },
        { id: 'cp-peel-1', time: 2.96, type: 'peel', volume: 0.72, pitch: 0.95 },
        { id: 'cp-peel-2', time: 4.08, type: 'peel', volume: 0.78, pitch: 1.08 },
        { id: 'cp-reveal-flip', time: 4.82, type: 'flip', volume: 0.92, pitch: 1.04 },
        { id: 'cp-return-flip', time: 8.24, type: 'flip', volume: 0.7, pitch: 0.94 },
        { id: 'cp-land', time: 9.32, type: 'gather', volume: 0.68, pitch: 1.02 },
      ];
      break;

    case 'thumb-fan':
      cues = [
        { id: 'tf-flip-up', time: 0.24, type: 'flip', volume: 0.82, pitch: 0.98, pan: 0 },
        { id: 'tf-land-up', time: 0.94, type: 'gather', volume: 0.68, pitch: 1.0, pan: 0 },
        { id: 'tf-open-slide', time: 1.04, type: 'bridge', volume: 0.72, pitch: 1.06, pan: 0 },
        ...makeBurstTicks('tf-fan', 1.08, 2.26, 16, 0.48, 0.96, 1.18, 0.48, -0.48),
        { id: 'tf-close-slide', time: 3.96, type: 'slide', volume: 0.68, pitch: 0.94, pan: 0 },
        { id: 'tf-close-pat', time: 4.98, type: 'gather', volume: 0.72, pitch: 1.02, pan: 0 },
        { id: 'tf-flip-down', time: 5.36, type: 'flip', volume: 0.8, pitch: 0.94, pan: 0 },
        { id: 'tf-land-down', time: 6.38, type: 'gather', volume: 0.76, pitch: 0.98, pan: 0 },
      ];
      break;

    case 'card-spring':
      cues = [
        { id: 'cs-slide-right', time: 0.08, type: 'slide', volume: 0.68, pitch: 0.96, pan: 0.45 },
        { id: 'cs-prep-flex', time: 0.76, type: 'peel', volume: 0.55, pitch: 0.94, pan: 0.55 },
        ...makeBurstTicks('cs-spring', 1.02, 4.12, 28, 0.68, 0.94, 1.14, 0.66, -0.66),
        { id: 'cs-return-flip', time: 5.46, type: 'flip', volume: 0.84, pitch: 0.98, pan: -0.35 },
        { id: 'cs-return-land', time: 6.36, type: 'gather', volume: 0.8, pitch: 1.0, pan: 0 },
      ];
      break;

    case 'four-seat-deal': {
      const deals: SoundCue[] = [];
      const seatPans = [0, -0.68, 0, 0.68];
      for (let d = 0; d < 24; d++) {
        const frac = d / 23;
        deals.push({
          id: `fsd-deal-${d}`,
          time: Number(lerp(0.64, 3.18, frac).toFixed(3)),
          type: 'deal',
          volume: 0.72,
          pitch: Number((0.94 + (d % 4) * 0.045).toFixed(3)),
          pan: seatPans[d % 4],
        });
      }
      cues = [
        ...deals,
        { id: 'fsd-flip-reveal', time: 3.55, type: 'flip', volume: 0.9, pitch: 1.04, pan: -0.2 },
        { id: 'fsd-flip-reveal-2', time: 3.68, type: 'flip', volume: 0.82, pitch: 0.98, pan: 0.2 },
        { id: 'fsd-flip-land', time: 4.22, type: 'gather', volume: 0.68, pitch: 1.06, pan: 0 },
        { id: 'fsd-flip-back', time: 5.75, type: 'flip', volume: 0.84, pitch: 0.96, pan: 0 },
        { id: 'fsd-collect-1', time: 6.65, type: 'slide', volume: 0.68, pitch: 0.95, pan: -0.25 },
        { id: 'fsd-collect-2', time: 7.25, type: 'slide', volume: 0.66, pitch: 1.04, pan: 0.25 },
        { id: 'fsd-collect-end', time: 8.28, type: 'gather', volume: 0.86, pitch: 1.0, pan: 0 },
      ];
      break;
    }

    case 'grand-finale':
      cues = [
        { id: 'gf-burst-1', time: 0.06, type: 'slide', volume: 0.82, pitch: 0.96 },
        { id: 'gf-burst-2', time: 0.34, type: 'slide', volume: 0.74, pitch: 1.08 },
        ...makeBurstTicks('gf-spread', 0.12, 1.18, 12, 0.44, 0.92, 1.15),
        { id: 'gf-hero-pull', time: 1.56, type: 'slide', volume: 0.76, pitch: 1.06 },
        { id: 'gf-hero-flip', time: 2.02, type: 'flip', volume: 0.94, pitch: 1.08 },
      ];
      break;
  }

  return cues.sort((a, b) => a.time - b.time);
}

const SOUND_CUE_CACHE: Partial<Record<EffectId, readonly SoundCue[]>> = {};

export function getActSoundCues(actId: EffectId): SoundCue[] {
  let cached = SOUND_CUE_CACHE[actId];
  if (!cached) {
    cached = buildActSoundCues(actId);
    SOUND_CUE_CACHE[actId] = cached;
  }
  return cached.map((cue) => ({ ...cue }));
}

export function getShowreelSoundCues(): SoundCue[] {
  const all: SoundCue[] = [];
  for (const win of ACT_WINDOWS) {
    const cues = getActSoundCues(win.id);
    for (const cue of cues) {
      all.push({
        ...cue,
        id: `${win.id}:${cue.id}`,
        time: Number((win.start + cue.time).toFixed(3)),
      });
    }
  }
  return all.sort((a, b) => a.time - b.time);
}
