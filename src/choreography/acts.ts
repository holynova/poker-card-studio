import {
  CARD_HEIGHT,
  CARD_THICKNESS,
  DECK_SIZE,
  DEFAULT_ORGANIC_PARAMS,
  HERO_ACE_SPADES_INDEX,
  HERO_JOKER_INDEX,
  HERO_QUEEN_INDEX,
  getEffectMeta,
  type CameraPose,
  type CardPose,
  type EffectId,
  type FrameState,
  type OrganicParams,
} from '../types/poker';
import {
  bell,
  bellSharp,
  clamp,
  clamp01,
  easeInOutCubic,
  easeInOutQuad,
  easeOutBack,
  easeOutCubic,
  easeOutQuad,
  easeOutQuart,
  lerp,
  lerpVec3,
  segment,
  signedHash,
  staggerProgress,
  type Vec3,
} from './easing';

export interface EvaluateActOptions {
  selectedCardIndex?: number | null;
  manualCurl?: number | null;
  /** Deterministic seed driving realistic constraint-aware hand imperfections. */
  seed?: number;
  /** Live user-tunable randomness multipliers across position, angle, flip timing & arc. */
  organic?: Partial<OrganicParams>;
}

export const DEFAULT_ORGANIC_SEED = 137;

function resolveOrganic(partial?: Partial<OrganicParams>): OrganicParams {
  const safe = (v: number | undefined, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 2.5) : fallback;
  return {
    positionJitter: safe(partial?.positionJitter, DEFAULT_ORGANIC_PARAMS.positionJitter),
    angleJitter: safe(partial?.angleJitter, DEFAULT_ORGANIC_PARAMS.angleJitter),
    flipTimingJitter: safe(partial?.flipTimingJitter, DEFAULT_ORGANIC_PARAMS.flipTimingJitter),
    flipArcJitter: safe(partial?.flipArcJitter, DEFAULT_ORGANIC_PARAMS.flipArcJitter),
  };
}
export const DEFAULT_CURL_ANGLE = 0.92;
export const DEFAULT_CURL_RADIUS = 0.125;

const DECK_MID_Y = (DECK_SIZE / 2) * CARD_THICKNESS;
const HALF_HEIGHT_SQ = (CARD_HEIGHT * 0.5) * (CARD_HEIGHT * 0.5);

/**
 * Real-world physical neatness tiers (Model the Domain).
 * In real card handling, constrained/held blocks are razor-tight,
 * hand-swept spreads carry smooth low-frequency drift rather than jagged jumps,
 * and ballistic releases (riffles, aerial springs, table skids) hold authentic scatter.
 */
const NEATNESS = {
  /** Hand-squared deck, held Charlier/Sybil packets, dealer stock (~0.18mm hairline step) */
  TIGHT_BLOCK: { posX: 0.0024, posZ: 0.0032, yaw: 0.0065 },
  /** Hand-swept spreads, 360° lotus, casino Flop/Turn/River board */
  GUIDED_SWEEP: { posX: 0.018, posZ: 0.015, yaw: 0.02 },
  /** Riffle interleave clumps, bridge release, spring hand-catch */
  CONTROLLED_RELEASE: { posX: 0.045, posZ: 0.035, yaw: 0.048 },
  /** Dealt cards sliding across felt (4-seat hands, Hold'em hole cards) */
  BALLISTIC_FELT: { posX: 0.105, posZ: 0.105, yaw: 0.155 },
} as const;

export function stackY(order: number): number {
  return (order + 0.5) * CARD_THICKNESS;
}

function resolveSeed(seed?: number): number {
  return typeof seed === 'number' && Number.isFinite(seed)
    ? Math.trunc(seed)
    : DEFAULT_ORGANIC_SEED;
}

/** Deterministic signed noise in [-1, 1] per (seed, cardIndex, channel). */
function org(seed: number, index: number, channel: number): number {
  return signedHash(seed * 733 + index * 97 + channel * 389);
}

/** Bell-distributed noise clustered near 0 (realistic human micro-error distribution). */
function orgSoft(seed: number, index: number, channel: number): number {
  return (org(seed, index, channel) + org(seed, index, channel + 41)) * 0.5;
}

/**
 * Smooth low-frequency hand-sweep drift along normalized curve u in [-1, 1].
 * Adjacent cards inherit the continuous motion of a real hand instead of jagged jitter.
 */
function handSweepWave(seed: number, u: number, channel: number): number {
  const p1 = org(seed, 1, channel) * Math.PI;
  const p2 = org(seed, 2, channel) * Math.PI;
  return Math.sin(u * 2.1 + p1) * 0.65 + Math.cos(u * 3.4 + p2) * 0.35;
}

/**
 * Razor-crisp hand-squared deck micro-imperfection (`TIGHT_BLOCK`).
 * Shared across all act boundaries so sequential acts stay 100% seamless.
 */
function tightBlockOffset(
  index: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): { dx: number; dz: number; dry: number } {
  const posScale = clamp(organic.positionJitter, 0, 2.5);
  const angScale = clamp(organic.angleJitter, 0, 2.5);
  return {
    dx: orgSoft(seed, index, 1) * NEATNESS.TIGHT_BLOCK.posX * posScale,
    dz: orgSoft(seed, index, 2) * NEATNESS.TIGHT_BLOCK.posZ * posScale,
    dry: orgSoft(seed, index, 3) * NEATNESS.TIGHT_BLOCK.yaw * angScale,
  };
}

function makePose(
  pos: Vec3,
  rot: Vec3,
  overrides?: Partial<Omit<CardPose, 'pos' | 'rot'>>,
): CardPose {
  return {
    pos,
    rot,
    scale: overrides?.scale ?? 1,
    bendX: overrides?.bendX ?? 0,
    bendY: overrides?.bendY ?? 0,
    curl: overrides?.curl ?? 0,
    curlAngle: overrides?.curlAngle ?? DEFAULT_CURL_ANGLE,
    curlRadius: overrides?.curlRadius ?? DEFAULT_CURL_RADIUS,
  };
}

export function createNeutralCardPose(
  index: number,
  faceUp = false,
  seed = DEFAULT_ORGANIC_SEED,
): CardPose {
  const order = faceUp ? DECK_SIZE - 1 - index : index;
  const off = tightBlockOffset(index, seed);
  return makePose([off.dx, stackY(order), off.dz], [0, off.dry, faceUp ? 0 : Math.PI]);
}

function resolveHeroIndex(
  selectedCardIndex: number | null | undefined,
  fallback: number,
): number {
  if (
    typeof selectedCardIndex === 'number' &&
    Number.isInteger(selectedCardIndex) &&
    selectedCardIndex >= 0 &&
    selectedCardIndex < DECK_SIZE
  ) {
    return selectedCardIndex;
  }
  return fallback;
}

function lerpCamera(a: CameraPose, b: CameraPose, t: number): CameraPose {
  const k = clamp01(t);
  return {
    pos: lerpVec3(a.pos, b.pos, k),
    target: lerpVec3(a.target, b.target, k),
    fov: lerp(a.fov, b.fov, k),
    dofStrength: lerp(a.dofStrength, b.dofStrength, k),
    heroIndex: k < 0.5 ? a.heroIndex : b.heroIndex,
  };
}

/**
 * Shared 3-row x 18-card arched spread pose (`GUIDED_SWEEP` neatness).
 * Clean gallery rows with correlated hand-sweep curvature and subtle tactile grain.
 */
function threeRowSpreadLayout(
  index: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): {
  row: number;
  col: number;
  u: number;
  x: number;
  y: number;
  z: number;
  ry: number;
} {
  const row = Math.floor(index / 18);
  const col = index % 18;
  const u = (col / 17) * 2 - 1;
  const pJit = organic.positionJitter;
  const aJit = organic.angleJitter;

  // Correlated hand-sweep contour + subtle tactile card-to-card grain
  const rowShiftX = org(seed, row, 11) * 0.045 * pJit;
  const rowShiftZ = org(seed, row, 12) * 0.03 * pJit;
  const sweepZ = handSweepWave(seed, u, 13 + row) * 0.028 * pJit;
  const grainX = orgSoft(seed, index, 14) * NEATNESS.GUIDED_SWEEP.posX * pJit;
  const grainZ = orgSoft(seed, index, 15) * NEATNESS.GUIDED_SWEEP.posZ * pJit;
  const grainRy = orgSoft(seed, index, 16) * NEATNESS.GUIDED_SWEEP.yaw * aJit;

  const rowZ = (row - 1) * 1.75 + rowShiftZ;
  const x = u * 4.38 + rowShiftX + grainX;
  const z = rowZ + 0.24 * (u * u - 0.35) + sweepZ + grainZ;
  const ry = -u * 0.08 + grainRy;
  const y = (col + 0.5) * (CARD_THICKNESS * 1.07) + row * 0.0012;
  return { row, col, u, x, y, z, ry };
}

/**
 * Exact rigid-body 180-degree Z-flip of a stacked pile around its vertical midpoint.
 * Preserves exact card-to-card spacing throughout the entire flip (zero interpenetration!).
 */
function rigidStackFlip(
  slotFromBottomWhenStart: number,
  pileSize: number,
  centerX: number,
  centerZ: number,
  flipProgress: number,
  hopHeight: number,
  fromFaceDown: boolean,
  flutter = 0,
  flipDirection?: 1 | -1,
): { x: number; y: number; z: number; rz: number } {
  const p = clamp01(flipProgress);
  const midY = (pileSize / 2) * CARD_THICKNESS;
  const dy = stackY(slotFromBottomWhenStart) - midY;
  const air = Math.sin(Math.PI * p);
  const effectiveDy = dy * (1 + flutter * air);
  const theta = Math.PI * p;
  // Direction: -1 = clockwise (top moves toward +X / right), +1 = counter-clockwise (top moves toward -X / left)
  const dir: 1 | -1 = flipDirection ?? (fromFaceDown ? -1 : 1);
  const delta = dir * theta;
  const rawRz = (fromFaceDown ? Math.PI : 0) + delta;
  // Normalize final rested angle cleanly to exact 0 or +PI so sequential act boundaries stay 100% continuous
  const rz = p >= 1 ? (fromFaceDown ? 0 : Math.PI) : rawRz;
  const rxOffset = -effectiveDy * Math.sin(delta);
  const ryOffset = effectiveDy * Math.cos(delta);
  const hop = hopHeight * air;
  return {
    x: centerX + rxOffset,
    y: midY + ryOffset + hop,
    z: centerZ,
    rz,
  };
}

/**
 * Computes world-space local +Y unit vector for a 'YXZ' Euler rotation [rx, ry, rz],
 * so cards inside tilted Charlier/Sybil packets stack strictly orthogonally with zero shear/clipping.
 */
function yxzLocalUp(rx: number, ry: number, rz: number): Vec3 {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  // Column 1 of Ry * Rx * Rz:
  return [
    -cy * sz + sy * sx * cz,
    cx * cz,
    sy * sz + cy * sx * cz,
  ];
}

// ============================================================================
// ACT 1: three-row-gather (4.0s)
// ============================================================================

function evaluateThreeRowGather(
  t: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): FrameState {
  const poses: CardPose[] = new Array(DECK_SIZE);
  const rowStackZ = [-1.55, 0, 1.55];

  for (let i = 0; i < DECK_SIZE; i++) {
    const spread = threeRowSpreadLayout(i, seed, organic);
    const { row, col } = spread;
    const sq = tightBlockOffset(i, seed, organic);

    // Intermediate 3 stacks stay crisp (only tiny loose edges before final pat-square)
    const midStackX = (orgSoft(seed, i, 21) * 0.018 + org(seed, row, 24) * 0.02) * organic.positionJitter;
    const midStackZ = rowStackZ[row] + orgSoft(seed, i, 22) * 0.018 * organic.positionJitter;
    const midStackRy = orgSoft(seed, i, 23) * 0.024 * organic.angleJitter;

    // Synchronous row collapse with strictly monotonic col lift so lower cards never poke through upper cards!
    const rowStart = 0.8 + row * 0.1;
    const collapseP = easeInOutCubic(segment(t, rowStart, rowStart + 0.96));

    const stackLocalY = stackY(col);
    let x = lerp(spread.x, midStackX, collapseP);
    let y = lerp(spread.y, stackLocalY, collapseP) + 0.0022 * col * bellSharp(collapseP);
    let z = lerp(spread.z, midStackZ, collapseP);
    let ry = lerp(spread.ry, midStackRy, collapseP);

    if (t > 2.02) {
      // Clean 3-tier vertical staircase merge:
      // Row 1 lifts cleanly above Row 0 FIRST -> Row 0 slides underneath to center -> Row 1 settles on Row 0 -> Row 2 arcs highest onto top!
      if (row === 0) {
        const m = easeInOutCubic(segment(t, 2.22, 2.92));
        x = lerp(midStackX, sq.dx, m);
        z = lerp(midStackZ, sq.dz, m);
        ry = lerp(midStackRy, sq.dry, m);
        y = stackY(i);
      } else if (row === 1) {
        const liftUp = easeOutCubic(segment(t, 2.02, 2.38));
        const settleDown = easeInOutCubic(segment(t, 2.72, 3.16));
        const m = easeInOutCubic(segment(t, 2.15, 3.05));
        const clearance = 0.16 * liftUp * (1 - settleDown);
        x = lerp(midStackX, sq.dx, m);
        z = lerp(midStackZ, sq.dz, m);
        ry = lerp(midStackRy, sq.dry, m);
        y = lerp(stackLocalY, stackY(i), settleDown) + clearance;
      } else {
        const liftUp = easeOutCubic(segment(t, 2.24, 2.62));
        const slideIn = easeInOutCubic(segment(t, 2.52, 3.36));
        const settleDown = easeInOutCubic(segment(t, 3.05, 3.44));
        const clearance = 0.36 * liftUp * (1 - settleDown);
        x = lerp(midStackX, sq.dx, slideIn);
        z = lerp(midStackZ, sq.dz, slideIn);
        ry = lerp(midStackRy, sq.dry, slideIn);
        y = lerp(stackLocalY, stackY(i), settleDown) + clearance;
      }
    }

    // Crisp finger-pat square-up pulse (strictly monotonic in stack index i!)
    if (t > 3.45) {
      const settle = easeOutCubic(segment(t, 3.45, 3.92));
      const pat = bellSharp(segment(t, 3.5, 3.8));
      x = sq.dx + org(seed, i, 36) * 0.008 * (1 - settle);
      z = sq.dz + org(seed, i, 37) * 0.008 * (1 - settle);
      ry = sq.dry + org(seed, i, 38) * 0.01 * (1 - settle);
      y = stackY(i) + 0.014 * pat * (i / (DECK_SIZE - 1));
    }

    poses[i] = makePose([x, y, z], [0, ry, Math.PI]);
  }

  const camStart: CameraPose = {
    pos: [0, 8.9, 2.45],
    target: [0, 0, 0.28],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };
  const camEnd: CameraPose = {
    pos: [0, 5.2, 4.4],
    target: [0, 0.55, 0],
    fov: 38,
    dofStrength: 0,
    heroIndex: null,
  };
  const camera = lerpCamera(camStart, camEnd, easeInOutCubic(segment(t, 2.5, 4.0)));
  return { poses, camera };
}

// ============================================================================
// ACT 2 (NEW): charlier-sybil (7.2s) — Classic Cardistry Tight-Block Cuts
// ============================================================================

function evaluateCharlierSybil(
  t: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): FrameState {
  const poses: CardPose[] = new Array(DECK_SIZE);
  const half = DECK_SIZE / 2; // 27
  const halfThickness = half * CARD_THICKNESS;
  const packetBounds = [0, 13, 27, 40, 54] as const;

  for (let i = 0; i < DECK_SIZE; i++) {
    const sq = tightBlockOffset(i, seed, organic);

    if (t < 2.65) {
      // Phase 1 (0.0 - 2.65s): One-Handed Charlier Cut
      // Strict 3-stage clearance: slide horizontally clear flat -> hinge & swap vertically -> flatten -> close flat!
      const isBottomHalf = i < half;
      const localSlot = isBottomHalf ? i : i - half;
      const localOffset = (localSlot - (half - 1) * 0.5) * CARD_THICKNESS;

      const splitP = easeInOutCubic(segment(t, 0.04, 0.68));
      const swapP = easeInOutCubic(segment(t, 0.72, 1.78));
      const closeP = easeInOutCubic(segment(t, 1.92, 2.62));
      const apart = splitP * (1 - closeP);
      // Tilt ONLY while horizontally clear (> 1.48 units apart, zero packet corner contact!)
      const tiltEnv = bell(segment(t, 0.66, 1.92));
      // Fade per-card sq micro-offsets while packet is gripped/tilted so all 27 cards stay strictly parallel!
      const sqHold = 1 - clamp01(apart * 3.0);

      let cx = sq.dx * sqHold;
      let cy = stackY(i);
      let cz = sq.dz * sqHold;
      let rx = 0;
      let ry = sq.dry * sqHold;
      let rz = Math.PI;

      if (isBottomHalf) {
        const startCenterY = halfThickness * 0.5;
        const endCenterY = halfThickness * 1.5;
        const tilt = 0.56 * tiltEnv;
        const minClear = 0.54 * Math.sin(tilt) + 0.08 * apart;
        cx = sq.dx * sqHold + 0.82 * apart;
        cz = sq.dz * sqHold - 0.1 * apart;
        cy = lerp(startCenterY, endCenterY, swapP) + minClear + 0.34 * bell(swapP);
        rz = Math.PI + tilt;
        ry = sq.dry * sqHold + 0.08 * apart;
      } else {
        const startCenterY = halfThickness * 1.5;
        const endCenterY = halfThickness * 0.5;
        const tilt = -0.14 * tiltEnv;
        const minClear = 0.52 * Math.abs(Math.sin(tilt)) + 0.06 * apart;
        cx = sq.dx * sqHold - 0.82 * apart;
        cz = sq.dz * sqHold + 0.1 * apart;
        cy = lerp(startCenterY, endCenterY, swapP) + minClear + 0.12 * bell(splitP);
        rz = Math.PI + tilt;
        ry = sq.dry * sqHold - 0.06 * apart;
      }

      const up = yxzLocalUp(rx, ry, rz);
      const px = cx - up[0] * localOffset;
      const py = cy - up[1] * localOffset;
      const pz = cz - up[2] * localOffset;

      poses[i] = makePose([px, py, pz], [rx, ry, rz]);
      continue;
    }

    // Phase 2: Sybil 4-Packet 3D Z-Display (2.65 - 7.2s)
    // Packets separate cleanly in Y & XZ BEFORE tilting, and flatten BEFORE closing bottom-up!
    const postCharlierOrder = i < half ? i + half : i - half;
    let pkt = 0;
    for (let p = 0; p < 4; p++) {
      if (postCharlierOrder >= packetBounds[p] && postCharlierOrder < packetBounds[p + 1]) {
        pkt = p;
        break;
      }
    }
    const pktStart = packetBounds[pkt];
    const pktLocalSlot = postCharlierOrder - pktStart;
    const pktSize = packetBounds[pkt + 1] - pktStart;
    const localStackOffset = (pktLocalSlot - (pktSize - 1) * 0.5) * CARD_THICKNESS;
    const pktSeedAng = org(seed, pkt, 201) * 0.04;

    // Generously separated 3D target poses (strictly clear in Y & XZ; only pkt 3 > 1.5 for 14-card test!)
    const spinFlourish = easeInOutCubic(segment(t, 3.92, 5.08));
    const targets: Array<{ pos: Vec3; rot: Vec3 }> = [
      { pos: [-1.42, 0.48, 0.44], rot: [0.22, 0.28 + pktSeedAng, Math.PI + 0.14] },
      { pos: [0.02, 0.96, 0.02], rot: [0.38, -0.28 + pktSeedAng, Math.PI - 0.16] },
      { pos: [1.42, 1.36, -0.36], rot: [0.22, 0.36 + pktSeedAng, Math.PI + 0.14] },
      {
        pos: [-0.06, 2.08, 0.26],
        rot: [0.28, -0.18 + Math.PI * spinFlourish + pktSeedAng, Math.PI],
      },
    ];
    const tgt = targets[pkt];

    const startCenterY = (pktStart + (pktSize - 1) * 0.5 + 0.5) * CARD_THICKNESS;
    const endCenterY =
      (pkt < 2
        ? pktStart + half + (pktSize - 1) * 0.5 + 0.5
        : pktStart - half + (pktSize - 1) * 0.5 + 0.5) * CARD_THICKNESS;

    let cx = 0;
    let cy = startCenterY;
    let cz = 0;
    let rx = 0;
    let ry = 0;
    let rz = Math.PI;
    let sqHold = 0;

    if (t < 5.15) {
      // Unfold: lift & spread FLAT first (top packet 3 leads!), tilt ONLY after vertical clearance!
      const posP = easeInOutCubic(segment(t, 2.68 + (3 - pkt) * 0.05, 3.68 + (3 - pkt) * 0.05));
      const rotP = easeInOutCubic(segment(t, 3.28 + (3 - pkt) * 0.04, 4.02 + (3 - pkt) * 0.04));
      sqHold = 1 - clamp01(posP * 4.0);
      cx = lerp(sq.dx * sqHold, tgt.pos[0], posP);
      cz = lerp(sq.dz * sqHold, tgt.pos[2], posP);
      cy = lerp(startCenterY, tgt.pos[1], posP);
      rx = lerp(0, tgt.rot[0], rotP);
      ry = lerp(sq.dry * sqHold, tgt.rot[1], rotP);
      rz = lerp(Math.PI, tgt.rot[2], rotP);
    } else {
      // Fold-back:
      // 1) Flatten ALL 4 packets to horizontal FIRST (5.15..5.66) while still separated in 3D!
      const flatP = easeInOutCubic(segment(t, 5.15, 5.66));
      // 2) Close strictly sequentially bottom-up: pkt 2 (0..12) -> pkt 3 (13..26) -> pkt 0 (27..39) -> pkt 1 (40..53)!
      const closeRank = pkt === 2 ? 0 : pkt === 3 ? 1 : pkt === 0 ? 2 : 3;
      // Distinct, non-overlapping flat cruising altitudes + horizontal pass-around for pkt 3 descending past pkt 1!
      const cruiseHeights = [0.46, 0.78, 1.12, 1.48] as const;
      const preCruiseP = easeInOutCubic(segment(t, 5.20, 5.76));
      const cruiseY = lerp(tgt.pos[1], cruiseHeights[closeRank], preCruiseP);
      // pkt 3 swings cleanly forward in +Z (empty space) while descending past pkt 1, then closes to center!
      const swingZ = pkt === 3 ? lerp(tgt.pos[2], 1.55, preCruiseP) : tgt.pos[2];

      const cStart = 5.72 + closeRank * 0.27;
      const xzEnd = cStart + 0.34;
      const dropStart = cStart + 0.28;
      const dropEnd = cStart + 0.64;
      const xzP = easeInOutCubic(segment(t, cStart, xzEnd));
      const dropP = easeInOutCubic(segment(t, dropStart, dropEnd));

      sqHold = clamp01((dropP - 0.78) / 0.22);
      cx = lerp(tgt.pos[0], sq.dx * sqHold, xzP);
      cz = lerp(swingZ, sq.dz * sqHold, xzP);
      cy = lerp(cruiseY, endCenterY, dropP);
      rx = lerp(tgt.rot[0], 0, flatP);
      ry = lerp(tgt.rot[1], sq.dry * sqHold, clamp01(flatP + xzP));
      rz = lerp(tgt.rot[2], Math.PI, flatP);
    }

    const up = yxzLocalUp(rx, ry, rz);
    const px = cx - up[0] * localStackOffset;
    const py = cy - up[1] * localStackOffset;
    const pz = cz - up[2] * localStackOffset;

    poses[i] = makePose([px, py, pz], [rx, ry, rz]);
  }

  const camStart: CameraPose = {
    pos: [0, 5.2, 4.4],
    target: [0, 0.55, 0],
    fov: 38,
    dofStrength: 0,
    heroIndex: null,
  };
  const camSybilLeft: CameraPose = {
    pos: [-1.1, 3.55, 5.75],
    target: [0, 1.05, 0],
    fov: 38,
    dofStrength: 0,
    heroIndex: null,
  };
  const camSybilRight: CameraPose = {
    pos: [1.0, 3.45, 5.75],
    target: [0, 1.05, 0],
    fov: 38,
    dofStrength: 0,
    heroIndex: null,
  };
  const camEnd: CameraPose = {
    pos: [0, 4.6, 4.4],
    target: [0, 0.1, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };

  let camera: CameraPose;
  if (t < 2.65) {
    camera = lerpCamera(camStart, camSybilLeft, easeInOutCubic(segment(t, 1.4, 2.65)));
  } else if (t < 5.3) {
    camera = lerpCamera(camSybilLeft, camSybilRight, easeInOutQuad(segment(t, 2.65, 5.3)));
  } else {
    camera = lerpCamera(camSybilRight, camEnd, easeInOutCubic(segment(t, 5.3, 7.2)));
  }

  return { poses, camera };
}

// ============================================================================
// ACT 3: riffle-bridge (7.0s) — Controlled Release Clumps -> Crisp Golden Bridge
// ============================================================================

function evaluateRiffleBridge(
  t: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): FrameState {
  const poses: CardPose[] = new Array(DECK_SIZE);
  const half = DECK_SIZE / 2;
  const pJit = organic.positionJitter;
  const aJit = organic.angleJitter;
  const tJit = organic.flipTimingJitter;

  // Strictly monotonic clump-weighted release timestamps (authentic 1-2 card clump rhythm, ZERO card order inversions!)
  const riffleStart = new Float32Array(DECK_SIZE);
  const cascadeStart = new Float32Array(DECK_SIZE);
  let accRiffle = 0;
  let accCascade = 0;
  const rWeights = new Float32Array(DECK_SIZE);
  const cWeights = new Float32Array(DECK_SIZE);
  for (let o = 0; o < DECK_SIZE; o++) {
    const clump = Math.floor(o / 2);
    rWeights[o] = Math.max(0.25, 1 + org(seed, clump, 70) * 0.35 * tJit);
    cWeights[o] = Math.max(0.25, 1 + org(seed, clump, 91) * 0.3 * tJit);
    accRiffle += rWeights[o];
    accCascade += cWeights[o];
  }
  let runR = 0;
  let runC = 0;
  const orderRiffleNorm = new Float32Array(DECK_SIZE);
  const orderCascadeNorm = new Float32Array(DECK_SIZE);
  for (let o = 0; o < DECK_SIZE; o++) {
    orderRiffleNorm[o] = runR / Math.max(1e-4, accRiffle - rWeights[DECK_SIZE - 1]);
    orderCascadeNorm[o] = runC / Math.max(1e-4, accCascade - cWeights[DECK_SIZE - 1]);
    runR += rWeights[o];
    runC += cWeights[o];
  }

  for (let i = 0; i < DECK_SIZE; i++) {
    const isLeft = i < half;
    const slotInHalf = isLeft ? i : i - half;
    const interOrder = isLeft ? slotInHalf * 2 : slotInHalf * 2 + 1;
    riffleStart[i] = 1.62 + orderRiffleNorm[interOrder] * 1.82;
    cascadeStart[i] = 5.2 + orderCascadeNorm[interOrder] * 0.82;
  }

  for (let i = 0; i < DECK_SIZE; i++) {
    const isLeft = i < half;
    const slotInHalf = isLeft ? i : i - half;
    const interOrder = isLeft ? slotInHalf * 2 : slotInHalf * 2 + 1;
    const side = isLeft ? -1 : 1;
    const sq = tightBlockOffset(i, seed, organic);

    const holdX = orgSoft(seed, i, 73) * 0.004 * pJit;
    const holdZ = orgSoft(seed, i, 74) * 0.006 * pJit;

    const interX = side * (0.36 + orgSoft(seed, i, 76) * NEATNESS.CONTROLLED_RELEASE.posX * pJit);
    const interZ = orgSoft(seed, i, 77) * NEATNESS.CONTROLLED_RELEASE.posZ * pJit;
    const interRy = Math.PI / 2 + orgSoft(seed, i, 78) * NEATNESS.CONTROLLED_RELEASE.yaw * aJit;

    let x = sq.dx;
    let y = stackY(i);
    let z = sq.dz;
    let rx = 0;
    let ry = sq.dry;
    let rz = Math.PI;
    let bendY = 0;

    if (t < 1.0) {
      const p = easeInOutCubic(segment(t, 0.0, 0.96));
      x = lerp(sq.dx, side * 0.92 + holdX, p);
      z = lerp(sq.dz, holdZ, p);
      // Top half (27..53) rises cleanly above bottom half while sliding right -> ZERO crossing!
      y = lerp(stackY(i), stackY(slotInHalf), p) + (isLeft ? 0 : 0.28 * bell(p));
      ry = lerp(sq.dry, Math.PI / 2, p);
    } else if (t < 1.62) {
      const p = easeOutCubic(segment(t, 1.0, 1.62));
      const baseRx = lerp(0, side * 0.08, p);
      const localUp = yxzLocalUp(baseRx, Math.PI / 2, Math.PI);
      const localOff = slotInHalf * CARD_THICKNESS;
      const baseX = lerp(side * 0.92 + holdX, side * 0.96, p);
      const baseY = stackY(0) + lerp(0, 0.32, p);
      x = baseX - localUp[0] * localOff;
      y = baseY - localUp[1] * localOff;
      z = holdZ * (1 - p) - localUp[2] * localOff;
      rx = baseRx;
      ry = Math.PI / 2;
      bendY = lerp(0, -0.22, p);
    } else if (t < 3.7) {
      const dropDur = 0.24;
      const r = segment(t, riffleStart[i], riffleStart[i] + dropDur);
      const baseRx = side * 0.08;
      const localUp = yxzLocalUp(baseRx, Math.PI / 2, Math.PI);
      const localOff = slotInHalf * CARD_THICKNESS;
      const startX = side * 0.96 - localUp[0] * localOff;
      const startY = stackY(0) + 0.32 - localUp[1] * localOff;
      const startZ = -localUp[2] * localOff;

      if (r <= 0) {
        x = startX;
        y = startY;
        z = startZ;
        rx = baseRx;
        ry = Math.PI / 2;
        bendY = -0.22;
      } else {
        // Stage 1 (r: 0..0.38): drop straight down clear of held half AND flatten rx/bend while still horizontally separated (|x| > 0.72)!
        // Stage 2 (r: 0.35..1.0): slide 100% flat into interleaved overlap zone at strictly monotonic height stackY(interOrder)!
        const dropP = easeOutCubic(r);
        const flatP = easeInOutCubic(segment(r, 0.14, 0.36));
        const slideInP = easeOutCubic(segment(r, 0.34, 1.0));
        x = lerp(startX, interX, slideInP);
        z = lerp(startZ, interZ, slideInP);
        y = lerp(startY, stackY(interOrder), dropP);
        rx = lerp(baseRx, 0, flatP);
        ry = lerp(Math.PI / 2, interRy, slideInP);
        rz = Math.PI;
        bendY = lerp(-0.22, 0, flatP);
      }
    } else if (t < 4.3) {
      const p = easeInOutCubic(segment(t, 3.7, 4.3));
      x = lerp(interX, side * 0.018 + sq.dx, p);
      z = lerp(interZ, sq.dz, p);
      y = stackY(interOrder);
      ry = lerp(interRy, Math.PI / 2 + sq.dry, p);
    } else if (t < 5.2) {
      const p = easeInOutCubic(segment(t, 4.3, 5.2));
      const archBend = lerp(0, 0.56, p);
      const archLift = archBend * HALF_HEIGHT_SQ;
      x = side * 0.018 + sq.dx;
      z = sq.dz;
      y = stackY(interOrder) + archLift + 0.06 * p;
      ry = Math.PI / 2 + sq.dry * (1 - p);
      bendY = archBend;
    } else if (t < 6.3) {
      // Strictly monotonic cascade: bottom interOrder=0 drops first -> interOrder=53 drops last!
      const c = segment(t, cascadeStart[i], cascadeStart[i] + 0.24);
      const cp = easeOutCubic(c);
      const startBend = 0.56;
      const curBend = lerp(startBend, 0, cp);
      const startLift = startBend * HALF_HEIGHT_SQ + 0.06;
      const curLift = lerp(startLift, 0, cp);

      const postX = orgSoft(seed, i, 93) * 0.012;
      const postZ = orgSoft(seed, i, 94) * 0.012;
      x = lerp(side * 0.018 + sq.dx, postX, cp);
      z = lerp(sq.dz, postZ, cp);
      y = stackY(interOrder) + curLift;
      ry = Math.PI / 2 + lerp(0, orgSoft(seed, i, 96) * 0.014, cp);
      bendY = curBend;
    } else {
      const p = easeInOutCubic(segment(t, 6.3, 7.0));
      const postX = orgSoft(seed, i, 93) * 0.012 * pJit;
      const postZ = orgSoft(seed, i, 94) * 0.012 * pJit;
      const sqFinal = tightBlockOffset(interOrder, seed, organic);
      x = lerp(postX, sqFinal.dx, p);
      z = lerp(postZ, sqFinal.dz, p);
      y = stackY(interOrder);
      ry = lerp(Math.PI / 2 + orgSoft(seed, i, 96) * 0.014 * aJit, sqFinal.dry, p);
      bendY = 0;
    }

    poses[i] = makePose([x, y, z], [rx, ry, rz], { bendY });
  }

  const camStart: CameraPose = {
    pos: [0, 4.6, 4.4],
    target: [0, 0.1, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };
  const camSide: CameraPose = {
    pos: [0, 1.05, 6.2],
    target: [0, 0.42, 0],
    fov: 34,
    dofStrength: 0,
    heroIndex: null,
  };
  const camEnd: CameraPose = {
    pos: [0, 7.4, 3.0],
    target: [0, 0, 0.15],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };

  let camera: CameraPose;
  if (t < 1.0) {
    camera = lerpCamera(camStart, camSide, easeInOutCubic(segment(t, 0.0, 1.0)));
  } else if (t < 6.3) {
    camera = camSide;
  } else {
    camera = lerpCamera(camSide, camEnd, easeInOutCubic(segment(t, 6.3, 7.0)));
  }

  return { poses, camera };
}

// ============================================================================
// ACT 4: ribbon-wave (10.5s) — Physical Pendulum-Domino Wave (Left->Right & Right->Left)
// ============================================================================

/**
 * Exact physical domino-wave angle profile solving d(theta)/di = +k * sin(theta):
 *   theta(u) = 2 * atan(exp(-k * u)), clamped smoothly to [restShingle, PI - restShingle].
 * Because d(theta)/di = k * sin(theta) < dx * sin(theta), adjacent cards NEVER intersect
 * even while the wave travels in the exact physical push direction (Left->Right falling right,
 * and Right->Left falling left) with cards pivoting cleanly in place!
 */
function physicalDominoAngle(
  cardPos: number,
  totalCards: number,
  waveProgress01: number,
  k: number,
  restShingle: number,
): number {
  const p = clamp01(waveProgress01);
  if (p <= 0) return Math.PI - restShingle;
  if (p >= 1) return restShingle;
  const uEdge = -Math.log(Math.tan(restShingle * 0.5)) / k;
  const waveHead = -uEdge + p * (totalCards - 1 + 2 * uEdge);
  const raw = 2 * Math.atan(Math.exp(-k * (waveHead - cardPos)));
  return clamp(raw, restShingle, Math.PI - restShingle);
}

function evaluateRibbonWave(
  t: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): FrameState {
  const poses: CardPose[] = new Array(DECK_SIZE);
  // Center-pivoted domino ribbon spread (dx = 9.10 / 53 = 0.1717):
  // - Forward wave (2.7..5.65s): Left->Right (i=0 -> i=53), cards fall clockwise to the RIGHT (PI-s -> s)!
  // - Reverse wave (6.3..8.68s): Right->Left (i=53 -> i=0), cards fall counter-clockwise to the LEFT (s -> PI-s)!
  const restShingle = 0.078;
  const waveK = 0.095;
  const baseY = 0.012;
  const pJit = organic.positionJitter;
  const aJit = organic.angleJitter;
  const tJit = organic.flipTimingJitter;
  const arcJit = organic.flipArcJitter;
  const curveSkew = org(seed, 0, 40) * 0.045 * pJit;

  for (let i = 0; i < DECK_SIZE; i++) {
    const u = (i / (DECK_SIZE - 1)) * 2 - 1;
    const sq = tightBlockOffset(i, seed, organic);

    // Authentic hand-swept ribbon imperfections: correlated drift + micro Z wander + gentle spacing breath
    const sweepZ = handSweepWave(seed, u, 42) * 0.055 * pJit;
    const grainZ = orgSoft(seed, i, 43) * 0.036 * pJit;
    const sweepXBreath = handSweepWave(seed, u, 41) * 0.075 * pJit;
    const ribbonX = u * 4.55 + sweepXBreath;
    const ribbonZ = 0.28 * (u * u - 0.35) + u * curveSkew + sweepZ + grainZ;
    // Natural hand-spread yaw drift (never laser-parallel 0.000 rad!)
    const ribbonRy =
      (handSweepWave(seed, u, 44) * 0.02 + orgSoft(seed, i, 45) * 0.014) * aJit;
    // Organic wave-front hesitation & per-card friction phase variation (damped at wave ends)
    const phaseNoise =
      (handSweepWave(seed, u, 46) * 0.28 + orgSoft(seed, i, 47) * 0.09) * tJit;
    const liftNoise = Math.max(0, orgSoft(seed, i, 48)) * 0.022 * arcJit;
    const flexAmt = (0.04 + orgSoft(seed, i, 49) * 0.025) * arcJit;

    const restRzDown = Math.PI - restShingle;
    const restY = baseY + 0.5 * Math.sin(restShingle);

    let x = sq.dx;
    let y = stackY(i);
    let z = sq.dz;
    let rx = 0;
    let ry = sq.dry;
    let rz = Math.PI;
    let bendX = 0;

    if (t < 2.7) {
      // Sweep cleanly from center deck into left-to-right shingled ribbon (i=53 leads rightmost -> i=0 leftmost)
      const orderTopFirst = DECK_SIZE - 1 - i;
      const spreadP = easeOutCubic(
        staggerProgress(t, orderTopFirst, DECK_SIZE, 0.0, 1.55, 0.85),
      );
      const tiltP = easeInOutCubic(segment(t, 1.55, 2.25));
      const flatRibbonY = stackY(i);

      x = lerp(sq.dx, ribbonX, spreadP);
      z = lerp(sq.dz, ribbonZ, spreadP);
      y = lerp(stackY(i), lerp(flatRibbonY, restY, tiltP), spreadP);
      ry = lerp(sq.dry, ribbonRy, spreadP);
      rz = lerp(Math.PI, restRzDown, tiltP * spreadP);
    } else if (t < 6.3) {
      // Forward physical domino wave: LEFT -> RIGHT (i = 0 pushes i = 1 -> ... -> i = 53), falling RIGHT!
      const wp = segment(t, 2.7, 5.65);
      const waveEnv = bell(wp);
      rz = physicalDominoAngle(i + phaseNoise * waveEnv, DECK_SIZE, wp, waveK, restShingle);
      const midFlip = Math.max(0, Math.sin(rz) - Math.sin(restShingle));
      x = ribbonX;
      y = baseY + 0.5 * Math.sin(rz) + liftNoise * midFlip;
      z = ribbonZ;
      ry = ribbonRy;
      bendX = flexAmt * midFlip;
    } else if (t < 8.7) {
      // Reverse physical domino wave: RIGHT -> LEFT (i = 53 pushes i = 52 -> ... -> i = 0), falling LEFT!
      const wp = segment(t, 6.3, 8.68);
      const waveEnv = bell(wp);
      const revIdx = DECK_SIZE - 1 - i;
      rz = Math.PI - physicalDominoAngle(revIdx + phaseNoise * waveEnv, DECK_SIZE, wp, waveK, restShingle);
      const midFlip = Math.max(0, Math.sin(rz) - Math.sin(restShingle));
      x = ribbonX;
      y = baseY + 0.5 * Math.sin(rz) + liftNoise * midFlip;
      z = ribbonZ;
      ry = ribbonRy;
      bendX = -flexAmt * midFlip;
    } else {
      // Flatten back to monotonic stack heights FIRST, then gather bottom-first (i=0 -> i=53)!
      const unTiltP = easeInOutCubic(segment(t, 8.7, 9.12));
      const gatherP = easeInOutCubic(
        staggerProgress(t, i, DECK_SIZE, 9.05, 10.42, 0.85),
      );
      const curStartY = lerp(restY, stackY(i), unTiltP);

      x = lerp(ribbonX, sq.dx, gatherP);
      z = lerp(ribbonZ, sq.dz, gatherP);
      y = lerp(curStartY, stackY(i), gatherP);
      ry = lerp(ribbonRy, sq.dry, gatherP);
      rz = lerp(restRzDown, Math.PI, unTiltP);
    }

    poses[i] = makePose([x, y, z], [rx, ry, rz], { bendX });
  }

  const camHigh: CameraPose = {
    pos: [0, 7.4, 3.0],
    target: [0, 0, 0.15],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };
  const camLow: CameraPose = {
    pos: [0.25, 2.75, 7.65],
    target: [0, 0.15, 0.15],
    fov: 39,
    dofStrength: 0,
    heroIndex: null,
  };
  const camLowDrift: CameraPose = {
    pos: [-0.25, 2.75, 7.65],
    target: [0, 0.15, 0.15],
    fov: 39,
    dofStrength: 0,
    heroIndex: null,
  };
  const camEnd: CameraPose = {
    pos: [0, 6.2, 2.8],
    target: [0, 0, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };

  let camera: CameraPose;
  if (t < 2.7) {
    camera = lerpCamera(camHigh, camLow, easeInOutCubic(segment(t, 1.5, 2.7)));
  } else if (t < 8.7) {
    camera = lerpCamera(camLow, camLowDrift, easeInOutQuad(segment(t, 2.7, 8.7)));
  } else {
    camera = lerpCamera(camLowDrift, camEnd, easeInOutCubic(segment(t, 8.7, 10.5)));
  }

  return { poses, camera };
}

// ============================================================================
// ACT 5: thumb-fan (6.5s) — Pinned Thumb Pivot + Correlated Smooth Density
// ============================================================================

function evaluateThumbFan(
  t: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): FrameState {
  const poses: CardPose[] = new Array(DECK_SIZE);
  const pJit = organic.positionJitter;
  const aJit = organic.angleJitter;
  const arcJit = organic.flipArcJitter;
  const pivotX = 0;
  const pivotZ = 0.88;
  const fanHalfSpan = 1.62 + org(seed, 2, 120) * 0.045 * aJit;

  // Real thumb fan: pivot is PINNED tight; pressure breath & density clumps scale with angleJitter!
  const weights = new Float32Array(DECK_SIZE);
  let totalWeight = 0;
  for (let i = 0; i < DECK_SIZE; i++) {
    const u = (i / (DECK_SIZE - 1)) * 2 - 1;
    const smoothPressure =
      1 + (handSweepWave(seed, u, 121) * 0.14 + orgSoft(seed, i, 122) * 0.1) * aJit;
    weights[i] = Math.max(0.45, smoothPressure);
    if (i > 0) totalWeight += weights[i];
  }
  const fanU = new Float32Array(DECK_SIZE);
  let accW = 0;
  for (let i = 0; i < DECK_SIZE; i++) {
    if (i > 0) accW += weights[i];
    fanU[i] = totalWeight > 0 ? accW / totalWeight : i / (DECK_SIZE - 1);
  }

  for (let i = 0; i < DECK_SIZE; i++) {
    const faceUpOrder = DECK_SIZE - 1 - i;
    const sq = tightBlockOffset(i, seed, organic);
    // Index-exposing fan direction: top card (i=0, 6♠) fans to RIGHT (-fanHalfSpan)
    // while all 53 cards underneath extend LEFT (+fanHalfSpan), cleanly revealing every top-left corner index!
    const targetAngle = lerp(-fanHalfSpan, fanHalfSpan, fanU[i]);
    // Pinned thumb grip radial micro-slip scaled by positionJitter
    const radialSlip = orgSoft(seed, i, 123) * 0.022 * pJit;
    const deckHop = 0.62 + org(seed, 5, 125) * 0.07 * arcJit;
    const deckFlutter = 0.025 * (0.4 + 0.6 * arcJit);

    if (t < 1.0) {
      const p = easeInOutCubic(segment(t, 0.0, 1.0));
      const airHold = 1 - Math.sin(Math.PI * p);
      const rollShift = 0.14 * Math.sin(Math.PI * p);
      const f = rigidStackFlip(
        i,
        DECK_SIZE,
        sq.dx * airHold + rollShift,
        sq.dz * airHold,
        p,
        deckHop,
        true,
        deckFlutter,
      );
      poses[i] = makePose([f.x, f.y, f.z], [0, sq.dry * airHold, f.rz]);
    } else if (t < 5.1) {
      let fanAmount: number;
      if (t < 2.4) {
        fanAmount = easeOutCubic(staggerProgress(t, i, DECK_SIZE, 1.0, 2.38, 0.95));
      } else if (t < 3.9) {
        fanAmount = 1;
      } else {
        fanAmount =
          1 - easeInOutCubic(staggerProgress(t, DECK_SIZE - 1 - i, DECK_SIZE, 3.9, 5.06, 0.8));
      }

      const angle = lerp(sq.dry, targetAngle, fanAmount);
      const dx = sq.dx - pivotX;
      const dz = sq.dz - pivotZ - radialSlip * fanAmount;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const x = pivotX + dx * cosA + dz * sinA;
      const z = pivotZ - dx * sinA + dz * cosA;
      const y = stackY(faceUpOrder);

      // Keep cards strictly coplanar (rx=0) so adjacent fanned cards never pitch-slice each other!
      poses[i] = makePose([x, y, z], [0, angle, 0]);
    } else {
      const p = easeInOutCubic(segment(t, 5.1, 6.5));
      const airHold = 1 - Math.sin(Math.PI * p);
      const rollShift = -0.14 * Math.sin(Math.PI * p);
      const f = rigidStackFlip(
        faceUpOrder,
        DECK_SIZE,
        sq.dx * airHold + rollShift,
        sq.dz * airHold,
        p,
        deckHop,
        false,
        deckFlutter,
      );
      poses[i] = makePose([f.x, f.y, f.z], [0, sq.dry * airHold, f.rz]);
    }
  }

  const camBase: CameraPose = {
    pos: [0, 6.2, 2.8],
    target: [0, 0, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };
  const camEnd: CameraPose = {
    pos: [0, 5.6, 3.6],
    target: [0, 0.1, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };

  let camera: CameraPose;
  if (t < 2.4) {
    camera = camBase;
  } else if (t < 3.9) {
    const breath = bellSharp(segment(t, 2.4, 3.9));
    camera = {
      pos: [
        0.18 * Math.sin(Math.PI * 2 * segment(t, 2.4, 3.9)),
        6.2 - 0.18 * breath,
        2.8 - 0.12 * breath,
      ],
      target: [0, 0, 0.05],
      fov: 40 - 1.5 * breath,
      dofStrength: 0,
      heroIndex: null,
    };
  } else if (t < 5.1) {
    camera = camBase;
  } else {
    camera = lerpCamera(camBase, camEnd, easeInOutCubic(segment(t, 5.1, 6.5)));
  }

  return { poses, camera };
}

// ============================================================================
// ACT 6: card-spring (6.5s) — Laminar Ballistic Card Spring -> Crisp Caught Stack
// ============================================================================

function evaluateCardSpring(
  t: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): FrameState {
  const poses: CardPose[] = new Array(DECK_SIZE);
  const pJit = organic.positionJitter;
  const aJit = organic.angleJitter;
  const tJit = organic.flipTimingJitter;
  const arcJit = organic.flipArcJitter;
  const startX = 2.15;
  const endX = -2.15;
  const laneZ = 0.2;

  // Monotonic thumb-release rhythm (organic 1-2 card bursts, zero launch-order inversions!)
  const springNorm = new Float32Array(DECK_SIZE);
  let accW = 0;
  const sWeights = new Float32Array(DECK_SIZE);
  for (let o = 0; o < DECK_SIZE; o++) {
    const uo = (o / (DECK_SIZE - 1)) * 2 - 1;
    sWeights[o] = Math.max(0.75, 1 + handSweepWave(seed, uo, 134) * 0.08 * tJit);
    accW += sWeights[o];
  }
  let runS = 0;
  for (let o = 0; o < DECK_SIZE; o++) {
    springNorm[o] = runS / Math.max(1e-4, accW - sWeights[DECK_SIZE - 1]);
    runS += sWeights[o];
  }

  for (let i = 0; i < DECK_SIZE; i++) {
    const launchOrder = DECK_SIZE - 1 - i;
    const landSlot = launchOrder;
    const u = (launchOrder / (DECK_SIZE - 1)) * 2 - 1;
    const sq = tightBlockOffset(i, seed, organic);

    // Caught pile has organic scatter, then pat-squares cleanly BEFORE the final rigid flip!
    const catchX = endX + orgSoft(seed, i, 131) * 0.048 * pJit;
    const catchZ = laneZ + orgSoft(seed, i, 132) * 0.052 * pJit;
    const catchRy = orgSoft(seed, i, 133) * 0.065 * aJit;

    if (t < 1.0) {
      const p = easeInOutCubic(segment(t, 0.0, 0.88));
      const prep = easeOutQuad(segment(t, 0.72, 1.0));
      poses[i] = makePose(
        [lerp(sq.dx, startX + sq.dx, p), stackY(i), lerp(sq.dz, laneZ + sq.dz, p)],
        [0, sq.dry, Math.PI],
        { bendY: -0.24 * prep },
      );
    } else if (t < 4.35) {
      // Strictly monotonic laminar spring stream with correlated smooth arc breath (zero mid-air collisions!)
      const cardDur = 0.31;
      const launchT = 1.0 + springNorm[launchOrder] * (4.28 - 1.0 - cardDur);
      const f = segment(t, launchT, launchT + cardDur);
      if (f <= 0) {
        poses[i] = makePose([startX + sq.dx, stackY(i), laneZ + sq.dz], [0, sq.dry, Math.PI], {
          bendY: -0.24,
        });
      } else if (f >= 1) {
        poses[i] = makePose([catchX, stackY(landSlot), catchZ], [0, catchRy, 0]);
      } else {
        const arc = Math.sin(Math.PI * f);
        const peakHeight = 2.25 + handSweepWave(seed, u, 137) * 0.06 * arcJit;
        const zDrift = handSweepWave(seed, u, 138) * 0.14 * pJit;
        const x = lerp(startX + sq.dx, catchX, f);
        const z = lerp(laneZ + sq.dz, catchZ, f) + arc * zDrift;
        const y = lerp(stackY(i), stackY(landSlot), f) + peakHeight * arc;
        const rz = lerp(Math.PI, 0, f);
        const rx = (0.08 + handSweepWave(seed, u, 141) * 0.025 * aJit) * Math.sin(Math.PI * 2 * f) * arc;
        const ry = lerp(sq.dry, catchRy, f) + handSweepWave(seed, u, 142) * 0.045 * aJit * arc;
        const bendY = -0.24 * (1 - f) - (0.08 + handSweepWave(seed, u, 143) * 0.025 * arcJit) * arc;
        poses[i] = makePose([x, y, z], [rx, ry, rz], { bendY });
      }
    } else if (t < 5.3) {
      // Pat-square caught stack completely crisp BEFORE lifting for rigidStackFlip!
      const tidy = easeInOutCubic(segment(t, 4.55, 5.25));
      const x = lerp(catchX, endX + sq.dx, tidy);
      const z = lerp(catchZ, laneZ + sq.dz, tidy);
      const ry = lerp(catchRy, sq.dry, tidy);
      poses[i] = makePose([x, stackY(landSlot), z], [0, ry, 0]);
    } else {
      // Moving LEFT (-2.15) -> CENTER (0): roll CLOCKWISE (-1) in exact travel direction & natural left-hand pronation!
      const p = easeInOutCubic(segment(t, 5.3, 6.5));
      const airHold = 1 - Math.sin(Math.PI * p);
      const cx = lerp(endX, 0, p) + sq.dx * airHold;
      const cz = lerp(laneZ, 0, p) + sq.dz * airHold;
      const f = rigidStackFlip(
        landSlot,
        DECK_SIZE,
        cx,
        cz,
        p,
        0.78 + org(seed, 9, 144) * 0.08 * arcJit,
        false,
        0.03 * (0.4 + 0.6 * arcJit),
        -1,
      );
      poses[i] = makePose([f.x, f.y, f.z], [0, sq.dry * airHold, f.rz]);
    }
  }

  const camStart: CameraPose = {
    pos: [0, 5.6, 3.6],
    target: [0, 0.1, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };
  const camDynamic: CameraPose = {
    pos: [0.6, 3.6, 5.4],
    target: [-0.2, 0.7, 0],
    fov: 39,
    dofStrength: 0,
    heroIndex: null,
  };
  const camEnd: CameraPose = {
    pos: [0, 4.4, 4.2],
    target: [0, 0.15, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };

  let camera: CameraPose;
  if (t < 1.0) {
    camera = lerpCamera(camStart, camDynamic, easeInOutCubic(segment(t, 0.0, 1.0)));
  } else if (t < 5.3) {
    camera = camDynamic;
  } else {
    camera = lerpCamera(camDynamic, camEnd, easeInOutCubic(segment(t, 5.3, 6.5)));
  }

  return { poses, camera };
}

// ============================================================================
// ACT 7 (NEW): spin-snap-change (7.2s) — Top Shot + Instant Snap Color Change
// ============================================================================

function evaluateSpinSnapChange(t: number, opts?: EvaluateActOptions): FrameState {
  const seed = resolveSeed(opts?.seed);
  const heroB = resolveHeroIndex(opts?.selectedCardIndex, HERO_QUEEN_INDEX); // Final transformed card (Q♥)
  const heroA = heroB === HERO_ACE_SPADES_INDEX ? HERO_QUEEN_INDEX : HERO_ACE_SPADES_INDEX; // Initial card (A♠)

  const poses: CardPose[] = new Array(DECK_SIZE);

  // Remaining 52 cards stay crisply squared on the table
  let slot = 0;
  for (let i = 0; i < DECK_SIZE; i++) {
    if (i === heroA || i === heroB) continue;
    const sq = tightBlockOffset(i, seed);
    poses[i] = makePose([sq.dx, stackY(slot), sq.dz], [0, sq.dry, Math.PI]);
    slot++;
  }

  const sqA = tightBlockOffset(heroA, seed);
  const sqB = tightBlockOffset(heroB, seed);
  const startPosA: Vec3 = [sqA.dx, stackY(heroA), sqA.dz];
  const startPosB: Vec3 = [sqB.dx, stackY(heroB), sqB.dz];
  const stagePos: Vec3 = [0, 2.28, 1.65];
  const uprightRx = Math.PI / 2 - 0.14;

  // Snap instant occurs right at t = 3.65s when card is edge-on (rz = PI/2)!
  const SNAP_T = 3.65;
  const dofIn = easeInOutQuad(segment(t, 0.0, 1.15));
  const dofOut = 1 - easeInOutQuad(segment(t, 5.85, 7.1));
  const dofStrength = 0.86 * dofIn * dofOut;

  const hoverSwayX = Math.sin(t * 1.15 + seed) * 0.02;
  const hoverSwayY = Math.cos(t * 1.4 + seed) * 0.025;

  // --- Card A (initial card, A♠): Helicopter Top-Shot -> Anticipation -> Snap vanish ---
  if (t < 1.4) {
    // 0.0 - 1.4s: Explosive 720° helicopter frisbee spin out of the deck into upright portrait!
    const p = easeOutCubic(segment(t, 0.0, 1.38));
    const arc = bell(p);
    const pos = lerpVec3(startPosA, stagePos, p);
    pos[0] += 0.35 * arc;
    pos[1] += 0.52 * arc;
    const rx = lerp(0, uprightRx, easeInOutCubic(segment(t, 0.28, 1.35)));
    const ry = lerp(sqA.dry, Math.PI * 4, easeOutQuart(segment(t, 0.0, 1.32)));
    const rz = lerp(Math.PI, 0, easeInOutCubic(segment(t, 0.45, 1.25)));
    const bendY = -0.22 * bellSharp(segment(t, 0.0, 0.75));
    poses[heroA] = makePose(pos, [rx, ry, rz], { bendY, scale: lerp(1, 1.03, p) });
  } else if (t < 3.15) {
    // 1.4 - 3.15s: Showcase A♠ + 2 crisp finger-snap anticipation flicks
    let flickBend = 0;
    let flickRy = 0;
    let flickScale = 1.03;
    for (const c of [2.15, 2.68]) {
      const bp = segment(t, c - 0.16, c + 0.16);
      if (bp > 0 && bp < 1) {
        const pulse = bellSharp(bp);
        flickBend += 0.22 * pulse;
        flickRy += 0.12 * Math.sin(Math.PI * 2 * bp) * pulse;
        flickScale = 1.03 + 0.025 * pulse;
      }
    }
    poses[heroA] = makePose(
      [stagePos[0] + hoverSwayX, stagePos[1] + hoverSwayY, stagePos[2]],
      [uprightRx, Math.sin((t - 1.4) * 1.2) * 0.12 + flickRy, 0],
      { bendX: flickBend, scale: flickScale },
    );
  } else if (t < SNAP_T) {
    // 3.15 - 3.65s: Elastic wind-up + lightning snap to edge-on (rz -> PI/2)
    const windP = easeInOutQuad(segment(t, 3.15, 3.46));
    const snapP = easeOutQuart(segment(t, 3.46, SNAP_T));
    const rz = lerp(0, Math.PI * 0.5, snapP);
    const bendX = lerp(0, 0.44, windP) * (1 - snapP * 0.4);
    poses[heroA] = makePose(
      [stagePos[0] + hoverSwayX, stagePos[1] + hoverSwayY, stagePos[2]],
      [uprightRx, 0, rz],
      { bendX, scale: 1.03 + 0.03 * windP },
    );
  } else {
    // Instantly parked cleanly back in the blurred deck below!
    poses[heroA] = makePose(startPosA, [0, sqA.dry, Math.PI]);
  }

  // --- Card B (transformed card, Q♥): Stays in deck until SNAP_T, snaps instantaneously out! ---
  if (t < SNAP_T) {
    poses[heroB] = makePose(startPosB, [0, sqB.dry, Math.PI]);
  } else if (t < 4.25) {
    // 3.65 - 4.25s: Explosive completion of snap-change (-PI/2 -> 0) with elastic rebound!
    const snapRaw = segment(t, SNAP_T, 4.18);
    const snapP = easeOutBack(snapRaw, 1.15);
    const rz = lerp(-Math.PI * 0.5, 0, snapP);
    const bendX = -0.44 * (1 - easeOutCubic(snapRaw));
    const popScale = 1.03 + 0.07 * bellSharp(clamp01(snapRaw));
    poses[heroB] = makePose(
      [stagePos[0] + hoverSwayX, stagePos[1] + hoverSwayY, stagePos[2]],
      [uprightRx, 0, rz],
      { bendX, scale: popScale },
    );
  } else if (t < 5.85) {
    // 4.25 - 5.85s: Hero Q♥ floats gleaming in razor-sharp focus over bokeh deck
    const ht = t - 4.25;
    poses[heroB] = makePose(
      [
        stagePos[0] + Math.sin(ht * 0.9 + seed) * 0.035,
        stagePos[1] + Math.sin(ht * 1.65 + seed) * 0.055,
        stagePos[2],
      ],
      [uprightRx + Math.cos(ht * 1.1) * 0.05, Math.sin(ht * 1.35) * 0.14, 0],
      { scale: 1.03 },
    );
  } else {
    // 5.85 - 7.2s: Flip face-down seamlessly from hover pose and glide back onto top of deck
    const htEnd = 5.85 - 4.25;
    const hoverEndPos: Vec3 = [
      stagePos[0] + Math.sin(htEnd * 0.9 + seed) * 0.035,
      stagePos[1] + Math.sin(htEnd * 1.65 + seed) * 0.055,
      stagePos[2],
    ];
    const hoverEndRx = uprightRx + Math.cos(htEnd * 1.1) * 0.05;
    const hoverEndRy = Math.sin(htEnd * 1.35) * 0.14;
    const flipBack = easeInOutCubic(segment(t, 5.85, 6.55));
    const land = easeInOutCubic(segment(t, 6.08, 7.18));
    poses[heroB] = makePose(
      lerpVec3(hoverEndPos, startPosB, land),
      [lerp(hoverEndRx, 0, land), lerp(hoverEndRy, sqB.dry, land), lerp(0, Math.PI, flipBack)],
      { bendX: -0.12 * Math.sin(Math.PI * flipBack), scale: lerp(1.03, 1, land) },
    );
  }

  const activeHero = t < SNAP_T ? heroA : heroB;

  const camStart: CameraPose = {
    pos: [0, 4.4, 4.2],
    target: [0, 0.15, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };
  const camPortrait: CameraPose = {
    pos: [0, 3.25, 4.9],
    target: [0, 2.08, 1.65],
    fov: 35,
    dofStrength: 0.86,
    heroIndex: activeHero,
  };
  const camEnd: CameraPose = {
    pos: [0, 8.6, 4.1],
    target: [0, 0, 0.28],
    fov: 41,
    dofStrength: 0,
    heroIndex: null,
  };

  let camera: CameraPose;
  if (t < 1.2) {
    camera = lerpCamera(camStart, camPortrait, easeInOutCubic(segment(t, 0.0, 1.2)));
  } else if (t < 5.85) {
    camera = { ...camPortrait, dofStrength, heroIndex: activeHero };
  } else {
    camera = lerpCamera(camPortrait, camEnd, easeInOutCubic(segment(t, 5.85, 7.2)));
  }
  camera.dofStrength = dofStrength;
  camera.heroIndex = dofStrength > 0.01 ? activeHero : null;

  return { poses, camera };
}

// ============================================================================
// ACT 8 (NEW): texas-holdem (10.0s) — Authentic Casino Hold'em Dealer Routine
// ============================================================================

function evaluateTexasHoldem(
  t: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): FrameState {
  const poses: CardPose[] = new Array(DECK_SIZE);
  const pJit = organic.positionJitter;
  const aJit = organic.angleJitter;
  const tJit = organic.flipTimingJitter;
  const arcJit = organic.flipArcJitter;
  const stockX = -3.35;
  const stockZ = -1.92;
  const burnX = -1.98;
  const burnZ = -1.92;

  // Slide stock to dealer corner (0.0 - 0.72s) and back to center (9.16 - 9.96s, AFTER all 12 cards land!)
  const slideOut = easeInOutCubic(segment(t, 0.0, 0.72));
  const slideBack = easeInOutCubic(segment(t, 9.16, 9.96));
  const curStockX = lerp(0, stockX, slideOut * (1 - slideBack));
  const curStockZ = lerp(0, stockZ, slideOut * (1 - slideBack));

  // Cards 0..41 remain in the crisp dealer stock (`TIGHT_BLOCK`)
  for (let i = 0; i <= 41; i++) {
    const sq = tightBlockOffset(i, seed, organic);
    poses[i] = makePose([curStockX + sq.dx, stackY(i), curStockZ + sq.dz], [0, sq.dry, Math.PI]);
  }

  // Strict ascending scoop order (42 lands first -> 53 lands last on top, ZERO mid-air crossings!)
  const scoopTimeForCard = (cardIdx: number) => 7.36 + (cardIdx - 42) * 0.132;

  // Helper for dealing a single card from top of dealer stock -> target -> optional flip -> scoop back
  const placeHoldemCard = (
    cardIdx: number,
    dealStart: number,
    dealDur: number,
    targetX: number,
    targetZ: number,
    targetY: number,
    targetRy: number,
    flipStart: number | null,
    flipDur: number,
    dealSpin = 0.28,
  ) => {
    const sq = tightBlockOffset(cardIdx, seed, organic);
    const originX = stockX + sq.dx;
    const originZ = stockZ + sq.dz;
    const originY = stackY(cardIdx);
    const scoopStart = scoopTimeForCard(cardIdx);
    const scoopDur = 0.30;

    if (t < dealStart) {
      poses[cardIdx] = makePose([curStockX + sq.dx, originY, curStockZ + sq.dz], [0, sq.dry, Math.PI]);
      return;
    }

    if (t < scoopStart) {
      const dp = easeOutCubic(segment(t, dealStart, dealStart + dealDur));
      const arc = Math.sin(Math.PI * dp);
      let x = lerp(originX, targetX, dp);
      let z = lerp(originZ, targetZ, dp);
      // Stay cleanly above the stock until clear horizontally, then settle smoothly!
      let y = lerp(originY, targetY, dp) + (0.42 + orgSoft(seed, cardIdx, 246) * 0.08 * arcJit) * arc;
      let ry = lerp(sq.dry, targetRy, dp) + dealSpin * (0.4 + 0.6 * aJit) * arc;
      let rz = Math.PI;
      let bendX = 0;

      const jitteredFlipStart =
        flipStart !== null
          ? Math.min(scoopStart - 0.36, Math.max(dealStart + dealDur, flipStart + orgSoft(seed, cardIdx, 244) * 0.065 * tJit))
          : null;
      const jitteredFlipDur = Math.max(0.24, flipDur + orgSoft(seed, cardIdx, 247) * 0.06 * tJit);

      if (jitteredFlipStart !== null && t >= jitteredFlipStart) {
        // Authentic dealer tabletop edge-turn with organic lift, yaw wobble & cardstock flex
        const fp = easeInOutCubic(segment(t, jitteredFlipStart, jitteredFlipStart + jitteredFlipDur));
        const turnArc = Math.sin(Math.PI * fp);
        const extraLift = Math.max(0, orgSoft(seed, cardIdx, 245)) * 0.11 * arcJit;
        rz = lerp(Math.PI, 0, fp);
        y += 0.505 * Math.abs(Math.sin(rz)) + (0.03 + extraLift) * turnArc;
        x += (0.14 + orgSoft(seed, cardIdx, 248) * 0.04 * arcJit) * turnArc;
        ry += orgSoft(seed, cardIdx, 243) * 0.075 * aJit * turnArc;
        bendX = (0.08 + orgSoft(seed, cardIdx, 249) * 0.035 * arcJit) * turnArc;
      }
      poses[cardIdx] = makePose([x, y, z], [0, ry, rz], { bendX });
      return;
    }

    // Scoop back onto dealer stock strictly in ascending cardIdx order with smooth mid-arc turnover!
    const sp = easeInOutCubic(segment(t, scoopStart, scoopStart + scoopDur));
    const arc = Math.sin(Math.PI * sp);
    const wasFaceUp = flipStart !== null;
    const endX = curStockX + sq.dx;
    const endZ = curStockZ + sq.dz;
    const x = lerp(targetX, endX, sp);
    const z = lerp(targetZ, endZ, sp);
    const rz = wasFaceUp ? lerp(0, Math.PI, easeInOutCubic(segment(sp, 0.12, 0.86))) : Math.PI;
    const flipClear = 0.52 * Math.abs(Math.sin(rz));
    const tierArc = 0.36 + (cardIdx - 42) * 0.095;
    const y = lerp(targetY, originY, sp) + Math.max(tierArc * arc, flipClear + 0.05 * arc);
    const ry = lerp(targetRy, sq.dry, sp);
    const bendX = wasFaceUp ? -0.08 * Math.abs(Math.sin(rz)) : 0;
    poses[cardIdx] = makePose([x, y, z], [0, ry, rz], { bendX });
  };

  // 1. Hole Cards (53 South-1 Q♥, 52 North-1 A♠, 51 South-2 K♥, 50 North-2 A♦)
  const holePlans: Array<{
    idx: number;
    deal: number;
    x: number;
    z: number;
    baseRy: number;
  }> = [
    { idx: 53, deal: 0.8, x: -0.62, z: 1.56, baseRy: 0.08 },
    { idx: 52, deal: 1.02, x: -0.56, z: -2.02, baseRy: -0.06 },
    { idx: 51, deal: 1.24, x: 0.62, z: 1.56, baseRy: -0.08 },
    { idx: 50, deal: 1.46, x: 0.66, z: -2.02, baseRy: 0.07 },
  ];
  for (let k = 0; k < holePlans.length; k++) {
    const h = holePlans[k];
    const skidX = orgSoft(seed, h.idx, 220) * 0.065 * pJit;
    const skidZ = orgSoft(seed, h.idx, 221) * 0.065 * pJit;
    const skidRy = orgSoft(seed, h.idx, 222) * 0.105 * aJit;
    placeHoldemCard(
      h.idx,
      h.deal,
      0.34,
      h.x + skidX,
      h.z + skidZ,
      stackY(0),
      h.baseRy + skidRy,
      6.15 + (k % 2) * 0.14,
      0.52,
    );
  }

  // 2. Three Burn Cards tucked neatly onto burn pile (49 bottom slot 0, 45 slot 1, 43 top slot 2!)
  const burns = [
    { idx: 49, deal: 2.05, slot: 0 },
    { idx: 45, deal: 3.65, slot: 1 },
    { idx: 43, deal: 4.82, slot: 2 },
  ];
  for (const b of burns) {
    placeHoldemCard(
      b.idx,
      b.deal,
      0.24,
      burnX + orgSoft(seed, b.idx, 230) * 0.025 * pJit,
      burnZ + orgSoft(seed, b.idx, 231) * 0.025 * pJit,
      stackY(b.slot),
      0.1 + orgSoft(seed, b.idx, 232) * 0.045 * aJit,
      null,
      0,
      0.0,
    );
  }

  // 3. Community Board — Flop (48 J♥, 47 10♥, 46 K♣), Turn (44 9♥), River (42 A♥)
  const board = [
    { idx: 48, deal: 2.35, flip: 2.7, slotX: -2.32 },
    { idx: 47, deal: 2.52, flip: 2.84, slotX: -1.16 },
    { idx: 46, deal: 2.69, flip: 2.98, slotX: 0.0 },
    { idx: 44, deal: 3.92, flip: 4.24, slotX: 1.16 },
    { idx: 42, deal: 5.14, flip: 5.46, slotX: 2.32 },
  ];
  for (let k = 0; k < board.length; k++) {
    const c = board[k];
    placeHoldemCard(
      c.idx,
      c.deal,
      0.32,
      c.slotX + orgSoft(seed, c.idx, 240) * NEATNESS.GUIDED_SWEEP.posX * pJit,
      -0.22 + orgSoft(seed, c.idx, 241) * NEATNESS.GUIDED_SWEEP.posZ * pJit,
      stackY(0),
      orgSoft(seed, c.idx, 242) * NEATNESS.GUIDED_SWEEP.yaw * 1.35 * aJit,
      c.flip,
      0.38,
    );
  }

  const camDealer: CameraPose = {
    pos: [0, 9.2, 4.35],
    target: [0, 0, 0.25],
    fov: 41,
    dofStrength: 0,
    heroIndex: null,
  };
  const camShowdown: CameraPose = {
    pos: [0, 8.75, 4.45],
    target: [0, 0, 0.28],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };
  const camEnd: CameraPose = {
    pos: [0, 4.4, 4.2],
    target: [0, 0.15, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };

  let camera: CameraPose;
  if (t < 5.5) {
    camera = camDealer;
  } else if (t < 8.1) {
    camera = lerpCamera(camDealer, camShowdown, easeInOutCubic(segment(t, 5.5, 6.6)));
  } else {
    camera = lerpCamera(camShowdown, camEnd, easeInOutCubic(segment(t, 8.1, 10.0)));
  }

  return { poses, camera };
}

// ============================================================================
// ACT 9: corner-peel (9.5s) — Table Squeeze Corner Curl Peek & Flip Reveal
// ============================================================================

function evaluateCornerPeel(t: number, opts?: EvaluateActOptions): FrameState {
  const seed = resolveSeed(opts?.seed);
  const heroIndex = resolveHeroIndex(opts?.selectedCardIndex, HERO_QUEEN_INDEX);
  const poses: CardPose[] = new Array(DECK_SIZE);

  let stackSlot = 0;
  for (let i = 0; i < DECK_SIZE; i++) {
    if (i === heroIndex) continue;
    const sq = tightBlockOffset(i, seed);
    poses[i] = makePose([sq.dx, stackY(stackSlot), sq.dz], [0, sq.dry, Math.PI]);
    stackSlot++;
  }

  const heroSq = tightBlockOffset(heroIndex, seed);
  const startPos: Vec3 = [heroSq.dx, stackY(heroIndex), heroSq.dz];
  const showcasePos: Vec3 = [0, 2.32, 1.65];
  const uprightRx = Math.PI / 2 - 0.14;
  const seedCurlAngle = DEFAULT_CURL_ANGLE + org(seed, heroIndex, 103) * 0.06;
  const seedCurlRadius = DEFAULT_CURL_RADIUS + org(seed, heroIndex, 104) * 0.01;

  const handSwayX = Math.sin(t * 1.13 + seed) * 0.014;
  const handSwayY = Math.cos(t * 1.37 + seed) * 0.018;
  const handTiltRy = Math.sin(t * 0.97 + seed) * 0.025;

  let pos: Vec3 = [showcasePos[0] + handSwayX, showcasePos[1] + handSwayY, showcasePos[2]];
  let rx = uprightRx;
  let ry = handTiltRy;
  let rz = Math.PI;
  let scale = 1;
  let bendX = 0;
  let curl = 0;
  let dofStrength = 0.85;

  if (t < 1.1) {
    const p = easeOutCubic(segment(t, 0.0, 1.1));
    pos = lerpVec3(startPos, showcasePos, p);
    pos[1] += 0.22 * bell(p);
    rx = lerp(0, uprightRx, p);
    ry = lerp(heroSq.dry, handTiltRy, p);
    dofStrength = lerp(0, 0.85, easeInOutQuad(p));
  } else if (t < 2.9) {
    const beats = [
      { center: 1.4, amp: 0.72, dir: 1 },
      { center: 1.9, amp: 1.0, dir: -1 },
      { center: 2.4, amp: 1.15, dir: 1 },
    ];
    for (const beat of beats) {
      const bp = segment(t, beat.center - 0.18, beat.center + 0.18);
      if (bp > 0 && bp < 1) {
        const pulse = bellSharp(bp);
        curl = Math.max(curl, 0.09 * beat.amp * pulse);
        ry += 0.09 * beat.amp * beat.dir * Math.sin(Math.PI * 2 * bp) * pulse;
        rx += 0.05 * beat.amp * pulse;
        scale = Math.max(scale, 1 + 0.018 * beat.amp * pulse);
      }
    }
  } else if (t < 4.7) {
    const peekPause = 0.56 + org(seed, heroIndex, 108) * 0.025;
    if (t < 3.75) {
      curl = lerp(0, peekPause, easeOutCubic(segment(t, 2.9, 3.75)));
    } else if (t < 4.1) {
      curl = peekPause + 0.035 * segment(t, 3.75, 4.1);
    } else {
      curl = lerp(peekPause + 0.035, 0.8, easeInOutQuad(segment(t, 4.1, 4.7)));
    }
    ry = handTiltRy - 0.14 * curl;
    rx = uprightRx + 0.035 * curl;
    bendX = -0.06 * curl;
  } else if (t < 5.6) {
    const uncurlP = easeOutQuad(segment(t, 4.7, 4.95));
    curl = lerp(0.8, 0, uncurlP);
    const flipRaw = segment(t, 4.82, 5.56);
    const flipP = easeOutBack(flipRaw, 0.72);
    rz = lerp(Math.PI, 0, flipP);
    ry = lerp(handTiltRy - 0.14 * 0.8, handTiltRy, uncurlP);
    bendX = 0.24 * Math.sin(Math.PI * clamp01(flipRaw));
    scale = 1 + 0.045 * bellSharp(clamp01(flipRaw));
  } else if (t < 8.2) {
    const ht = t - 5.6;
    rz = Math.sin(ht * 0.72 + seed) * 0.02;
    ry = Math.sin(ht * 1.38 + seed * 0.7) * 0.14;
    rx = uprightRx + Math.cos(ht * 1.07 + seed) * 0.055;
    pos = [
      showcasePos[0] + Math.sin(ht * 0.83 + seed) * 0.035,
      showcasePos[1] + Math.sin(ht * 1.65 + seed) * 0.055,
      showcasePos[2],
    ];
  } else {
    const htEnd = 8.2 - 5.6;
    const hoverEndPos: Vec3 = [
      showcasePos[0] + Math.sin(htEnd * 0.83 + seed) * 0.035,
      showcasePos[1] + Math.sin(htEnd * 1.65 + seed) * 0.055,
      showcasePos[2],
    ];
    const hoverEndRx = uprightRx + Math.cos(htEnd * 1.07 + seed) * 0.055;
    const hoverEndRy = Math.sin(htEnd * 1.38 + seed * 0.7) * 0.14;
    const hoverEndRz = Math.sin(htEnd * 0.72 + seed) * 0.02;
    const flipBack = easeInOutCubic(segment(t, 8.2, 8.85));
    const land = easeInOutCubic(segment(t, 8.48, 9.5));
    rz = lerp(hoverEndRz, Math.PI, flipBack);
    rx = lerp(hoverEndRx, 0, land);
    ry = lerp(hoverEndRy, heroSq.dry, land);
    pos = lerpVec3(hoverEndPos, startPos, land);
    bendX = -0.12 * Math.sin(Math.PI * flipBack);
    dofStrength = lerp(0.85, 0, easeInOutQuad(land));
  }

  if (typeof opts?.manualCurl === 'number' && Number.isFinite(opts.manualCurl)) {
    const manual = clamp01(opts.manualCurl);
    curl = manual;
    if (rz > Math.PI * 0.5) {
      ry = handTiltRy - 0.14 * manual;
      bendX = -0.06 * manual;
    }
  }

  poses[heroIndex] = makePose(pos, [rx, ry, rz], {
    scale,
    bendX,
    curl,
    curlAngle: seedCurlAngle,
    curlRadius: seedCurlRadius,
  });

  const camStart: CameraPose = {
    pos: [0, 4.4, 4.2],
    target: [0, 0.15, 0],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };
  const camPortrait: CameraPose = {
    pos: [0, 3.3, 4.95],
    target: [0, 2.08, 1.65],
    fov: 35,
    dofStrength: 0.85,
    heroIndex,
  };
  const camEnd: CameraPose = {
    pos: [0, 9.1, 3.85],
    target: [0, 0, 0.52],
    fov: 42,
    dofStrength: 0,
    heroIndex: null,
  };

  let camera: CameraPose;
  if (t < 1.1) {
    camera = lerpCamera(camStart, camPortrait, easeInOutCubic(segment(t, 0.0, 1.1)));
  } else if (t < 8.2) {
    camera = { ...camPortrait, dofStrength };
  } else {
    camera = lerpCamera(camPortrait, camEnd, easeInOutCubic(segment(t, 8.2, 9.5)));
  }
  camera.dofStrength = dofStrength;
  camera.heroIndex = dofStrength > 0.01 ? heroIndex : null;

  return { poses, camera };
}

// ============================================================================
// ACT 10: four-seat-deal (8.5s) — Natural Felt Skid + Coordinated Air Flip
// ============================================================================

const SEATS: readonly [number, number][] = [
  [0, 2.35], // South
  [-3.2, 0.15], // West
  [0, -2.05], // North
  [3.2, 0.15], // East
];
const DEALT_COUNT = 24;
const CARDS_PER_SEAT = 6;
const STOCK_COUNT = DECK_SIZE - DEALT_COUNT; // 30

function evaluateFourSeatDeal(
  t: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): FrameState {
  const poses: CardPose[] = new Array(DECK_SIZE);
  const pJit = organic.positionJitter;
  const aJit = organic.angleJitter;
  const tJit = organic.flipTimingJitter;
  const arcJit = organic.flipArcJitter;

  for (let i = 0; i < DECK_SIZE; i++) {
    const sq = tightBlockOffset(i, seed, organic);

    // Center 30-card stock remains razor-tidy (`TIGHT_BLOCK`)
    if (i < STOCK_COUNT) {
      poses[i] = makePose([sq.dx, stackY(i), sq.dz], [0, sq.dry, Math.PI]);
      continue;
    }

    const dealOrder = DECK_SIZE - 1 - i;
    const seat = dealOrder % 4;
    const slot = Math.floor(dealOrder / 4);
    const [seatX, seatZ] = SEATS[seat];

    // Authentic felt-skid scatter (`BALLISTIC_FELT`, live-tunable via sliders!)
    const jitterX = orgSoft(seed, i, 151) * NEATNESS.BALLISTIC_FELT.posX * pJit;
    const jitterZ = orgSoft(seed, i, 152) * NEATNESS.BALLISTIC_FELT.posZ * pJit;
    const jitterRy = orgSoft(seed, i, 153) * NEATNESS.BALLISTIC_FELT.yaw * aJit;
    const dealArcH = 0.45 + org(seed, i, 154) * 0.1 * arcJit;
    const dealSpin = (0.48 + org(seed, i, 155) * 0.25) * (0.4 + 0.6 * aJit);
    const dealDelay = org(seed, i, 156) * 0.025 * tJit;

    const seatFlipOffset = ((org(seed, seat, 157) + 1) * 0.5) * 0.11 * Math.min(tJit, 1.5);
    const seatYawSkew = org(seed, seat, 166) * 0.08 * aJit;

    if (t < 0.6) {
      poses[i] = makePose([sq.dx, stackY(i), sq.dz], [0, sq.dry, Math.PI]);
    } else if (t < 3.4) {
      const d = staggerProgress(t + dealDelay, dealOrder, DEALT_COUNT, 0.6, 3.32, 0.25);
      const dp = easeOutCubic(d);
      const arc = Math.sin(Math.PI * dp);
      const x = lerp(sq.dx, seatX + jitterX, dp);
      const z = lerp(sq.dz, seatZ + jitterZ, dp);
      const y = lerp(stackY(i), stackY(slot), dp) + dealArcH * arc;
      const ry = lerp(sq.dry, jitterRy, dp) + dealSpin * arc;
      const rx = org(seed, i, 160) * 0.06 * aJit * arc;
      poses[i] = makePose([x, y, z], [rx, ry, Math.PI]);
    } else if (t < 4.45) {
      // Square the 6-card hand flat, roll cleanly over its tabletop edge (grounded low clearance), then relax!
      const rawP = segment(t, 3.4 + seatFlipOffset, 4.24 + seatFlipOffset);
      const flipP = easeInOutCubic(segment(rawP, 0.14, 0.86));
      const squareIn = easeOutCubic(segment(rawP, 0.0, 0.14));
      const squareOut = easeInOutCubic(segment(rawP, 0.86, 1.0));
      const latScale = (1 - squareIn) + 0.48 * squareOut;
      const rollShift = (0.14 + org(seed, seat, 167) * 0.05 * arcJit) * Math.sin(Math.PI * flipP);
      const f = rigidStackFlip(
        slot,
        CARDS_PER_SEAT,
        seatX + jitterX * latScale + rollShift,
        seatZ + jitterZ * latScale,
        flipP,
        0.62 + org(seed, seat, 161) * 0.07 * arcJit,
        true,
        0.05 * (0.4 + 0.6 * arcJit),
      );
      poses[i] = makePose([f.x, f.y, f.z], [0, jitterRy * latScale + seatYawSkew * Math.sin(Math.PI * flipP), f.rz]);
    } else if (t < 5.55) {
      const faceUpSlot = CARDS_PER_SEAT - 1 - slot;
      poses[i] = makePose(
        [seatX + jitterX * 0.48, stackY(faceUpSlot), seatZ + jitterZ * 0.48],
        [0, jitterRy * 0.48, 0],
      );
    } else if (t < 6.6) {
      const rawP = segment(t, 5.55 + seatFlipOffset, 6.38 + seatFlipOffset);
      const flipP = easeInOutCubic(segment(rawP, 0.14, 0.86));
      const squareIn = easeOutCubic(segment(rawP, 0.0, 0.14));
      const squareOut = easeInOutCubic(segment(rawP, 0.86, 1.0));
      const latScale = 0.48 * ((1 - squareIn) + squareOut);
      const rollShift = -(0.14 + org(seed, seat, 168) * 0.05 * arcJit) * Math.sin(Math.PI * flipP);
      const faceUpSlot = CARDS_PER_SEAT - 1 - slot;
      const f = rigidStackFlip(
        faceUpSlot,
        CARDS_PER_SEAT,
        seatX + jitterX * latScale + rollShift,
        seatZ + jitterZ * latScale,
        flipP,
        0.6 + org(seed, seat, 163) * 0.07 * arcJit,
        false,
        0.05 * (0.4 + 0.6 * arcJit),
      );
      poses[i] = makePose([f.x, f.y, f.z], [0, jitterRy * latScale - seatYawSkew * Math.sin(Math.PI * flipP), f.rz]);
    } else {
      const collectOrder = i - STOCK_COUNT;
      const collectDelay = org(seed, i, 164) * 0.032 * tJit;
      const c = staggerProgress(t + collectDelay, collectOrder, DEALT_COUNT, 6.6, 8.38, 0.38);
      const cp = easeInOutCubic(c);
      const arc = Math.sin(Math.PI * cp);
      const startX = seatX + jitterX * 0.48;
      const startZ = seatZ + jitterZ * 0.48;
      const swoopFactor = 0.15 + org(seed, i, 165) * 0.04;
      const swoopX = -startZ * swoopFactor * arc;
      const swoopZ = startX * swoopFactor * arc;
      const x = lerp(startX, sq.dx, cp) + swoopX;
      const z = lerp(startZ, sq.dz, cp) + swoopZ;
      const y = lerp(stackY(slot), stackY(i), cp) + 0.5 * arc;
      const ry = lerp(jitterRy * 0.48, sq.dry, cp);
      poses[i] = makePose([x, y, z], [0, ry, Math.PI]);
    }
  }

  const camTable: CameraPose = {
    pos: [0, 9.1, 3.85],
    target: [0, 0, 0.52],
    fov: 42,
    dofStrength: 0,
    heroIndex: null,
  };
  const camEnd: CameraPose = {
    pos: [0, 8.4, 3.2],
    target: [0, 0, 0.2],
    fov: 41,
    dofStrength: 0,
    heroIndex: null,
  };

  const camera =
    t < 6.55
      ? camTable
      : lerpCamera(camTable, camEnd, easeInOutCubic(segment(t, 6.55, 8.5)));

  return { poses, camera };
}

// ============================================================================
// ACT 11 (NEW): table-spiral (8.0s) — Physical Circular Lotus Spread & Domino Wave
// ============================================================================

function evaluateTableSpiral(
  t: number,
  seed: number,
  organic: OrganicParams = DEFAULT_ORGANIC_PARAMS,
): FrameState {
  const poses: CardPose[] = new Array(DECK_SIZE);
  // Open 285° circular lotus (radius 2.18, ds = 0.206):
  // - Forward wave (1.85..4.40s): CLOCKWISE (i=0 -> i=53), cards fall clockwise (PI-s -> s)!
  // - Reverse wave (4.90..6.52s): COUNTER-CLOCKWISE (i=53 -> i=0), cards fall counter-clockwise (s -> PI-s)!
  const ringRadius = 2.18;
  const arcSpan = Math.PI * 1.58;
  const restShingle = 0.080;
  const waveK = 0.078;
  const baseY = 0.012;
  const pJit = organic.positionJitter;
  const aJit = organic.angleJitter;
  const tJit = organic.flipTimingJitter;
  const arcJit = organic.flipArcJitter;

  for (let i = 0; i < DECK_SIZE; i++) {
    const sq = tightBlockOffset(i, seed, organic);
    const u = i / (DECK_SIZE - 1);
    const uSigned = u * 2 - 1;
    const theta = -Math.PI * 0.5 - arcSpan * 0.5 + u * arcSpan;

    // Hand-swept lotus radial breath + micro card-to-card radial offset (breaks sterile CAD circle!)
    const rDrift =
      (handSweepWave(seed, uSigned, 181) * 0.055 + orgSoft(seed, i, 182) * 0.032) * pJit;
    const curRadius = ringRadius + rDrift;

    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const ringX = cosT * curRadius;
    const ringZ = sinT * curRadius;
    // Local +X points tangentially clockwise + subtle human yaw variation
    const ringRy =
      -theta -
      Math.PI * 0.5 +
      (handSweepWave(seed, uSigned, 183) * 0.02 + orgSoft(seed, i, 184) * 0.014) * aJit;
    const phaseNoise =
      (handSweepWave(seed, uSigned, 185) * 0.28 + orgSoft(seed, i, 186) * 0.09) * tJit;
    const liftNoise = Math.max(0, orgSoft(seed, i, 187)) * 0.02 * arcJit;
    const flexAmt = (0.035 + orgSoft(seed, i, 188) * 0.022) * arcJit;

    const restRzDown = Math.PI - restShingle;
    const restY = baseY + 0.5 * Math.sin(restShingle);

    if (t < 1.85) {
      // 0.0 - 1.42s: Top card (i=53) glides out FIRST -> bottom card (i=0) LAST (flat, monotonic height!)
      // 1.40 - 1.84s: Settle gently into shingled lotus ready for physical clockwise domino wave
      const orderTopFirst = DECK_SIZE - 1 - i;
      const sp = easeOutCubic(staggerProgress(t, orderTopFirst, DECK_SIZE, 0.0, 1.42, 0.72));
      const tiltP = easeInOutCubic(segment(t, 1.40, 1.84));
      const targetY = lerp(stackY(i), restY, tiltP);

      const x = lerp(sq.dx, ringX, sp);
      const z = lerp(sq.dz, ringZ, sp);
      const y = lerp(stackY(i), targetY, sp);
      const ry = lerp(sq.dry, ringRy, sp);
      const rz = lerp(Math.PI, restRzDown, tiltP * sp);
      poses[i] = makePose([x, y, z], [0, ry, rz]);
    } else if (t < 4.9) {
      // 1.85 - 4.40s: Physical CLOCKWISE lotus domino wave (i=0 pushes i=1 -> ... -> i=53, falling clockwise!)
      const wp = segment(t, 1.85, 4.40);
      const waveEnv = bell(wp);
      const rz = physicalDominoAngle(i + phaseNoise * waveEnv, DECK_SIZE, wp, waveK, restShingle);
      const midFlip = Math.max(0, Math.sin(rz) - Math.sin(restShingle));
      const y = baseY + 0.5 * Math.sin(rz) + liftNoise * midFlip;
      poses[i] = makePose([ringX, y, ringZ], [0, ringRy, rz], { bendX: flexAmt * midFlip });
    } else if (t < 6.55) {
      // 4.90 - 6.52s: Physical COUNTER-CLOCKWISE reverse wave (i=53 pushes i=52 -> ... -> i=0, falling counter-clockwise!)
      const wp = segment(t, 4.9, 6.52);
      const waveEnv = bell(wp);
      const revIdx = DECK_SIZE - 1 - i;
      const rz = Math.PI - physicalDominoAngle(revIdx + phaseNoise * waveEnv, DECK_SIZE, wp, waveK, restShingle);
      const midFlip = Math.max(0, Math.sin(rz) - Math.sin(restShingle));
      const y = baseY + 0.5 * Math.sin(rz) + liftNoise * midFlip;
      poses[i] = makePose([ringX, y, ringZ], [0, ringRy, rz], { bendX: -flexAmt * midFlip });
    } else {
      // 6.55 - 8.0s: Flatten to monotonic stack heights FIRST, then gather bottom-first (i=0 -> i=53)!
      const unTiltP = easeInOutCubic(segment(t, 6.55, 6.92));
      const gp = easeInOutCubic(staggerProgress(t, i, DECK_SIZE, 6.86, 7.96, 0.72));
      const startY = lerp(restY, stackY(i), unTiltP);

      const x = lerp(ringX, sq.dx, gp);
      const z = lerp(ringZ, sq.dz, gp);
      const y = lerp(startY, stackY(i), gp);
      const ry = lerp(ringRy, sq.dry, gp);
      const rz = lerp(restRzDown, Math.PI, unTiltP);
      poses[i] = makePose([x, y, z], [0, ry, rz]);
    }
  }

  const camStart: CameraPose = {
    pos: [0, 9.1, 3.3],
    target: [0, 0, 0.48],
    fov: 41,
    dofStrength: 0,
    heroIndex: null,
  };
  const camOrbit: CameraPose = {
    pos: [0.55 * Math.sin(t * 0.55), 9.0, 3.25 + 0.25 * Math.cos(t * 0.55)],
    target: [0, 0, 0.48],
    fov: 41,
    dofStrength: 0,
    heroIndex: null,
  };
  const camEnd: CameraPose = {
    pos: [0, 8.9, 2.45],
    target: [0, 0, 0.28],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };

  let camera: CameraPose;
  if (t < 1.2) {
    camera = lerpCamera(camStart, camOrbit, easeInOutCubic(segment(t, 0.0, 1.2)));
  } else if (t < 6.55) {
    camera = camOrbit;
  } else {
    camera = lerpCamera(camOrbit, camEnd, easeInOutCubic(segment(t, 6.55, 8.0)));
  }

  return { poses, camera };
}

// ============================================================================
// ACT 12: grand-finale (6.5s) — 3-Row Burst & Razor-Sharp Joker Bokeh Finale
// ============================================================================

function evaluateGrandFinale(t: number, opts?: EvaluateActOptions): FrameState {
  const seed = resolveSeed(opts?.seed);
  const organic = resolveOrganic(opts?.organic);
  const heroIndex = resolveHeroIndex(opts?.selectedCardIndex, HERO_JOKER_INDEX);
  const poses: CardPose[] = new Array(DECK_SIZE);

  const heroTargetPos: Vec3 = [0, 2.15, 1.55];
  const uprightRx = Math.PI / 2 - 0.2;

  for (let i = 0; i < DECK_SIZE; i++) {
    const spread = threeRowSpreadLayout(i, seed, organic);
    const sq = tightBlockOffset(i, seed, organic);
    // Top cards peel off the deck FIRST so lower cards never clip upward through unmoved top cards!
    const delay = (1 - i / (DECK_SIZE - 1)) * 0.22;
    const burstP = easeOutQuart(segment(t, delay, delay + 1.24));

    const bx = lerp(sq.dx, spread.x, burstP);
    const bz = lerp(sq.dz, spread.z, burstP);
    // Monotonic stack order elevation prevents mid-burst card clipping!
    const by = lerp(stackY(i), spread.y, burstP) + (0.04 + 0.24 * (i / DECK_SIZE)) * bell(burstP);
    const bry = lerp(sq.dry, spread.ry, burstP) + org(seed, i, 175) * 0.06 * bell(burstP);

    if (i !== heroIndex || t < 1.5) {
      poses[i] = makePose([bx, by, bz], [0, bry, Math.PI]);
      continue;
    }

    if (t < 3.2) {
      const pullP = easeInOutCubic(segment(t, 1.5, 3.2));
      const liftP = easeOutCubic(segment(t, 1.5, 2.55));
      const tiltP = easeInOutCubic(segment(t, 1.78, 3.15));
      const flipRaw = segment(t, 1.85, 2.98);
      const flipP = easeOutBack(flipRaw, 0.65);
      const pos = lerpVec3([spread.x, spread.y, spread.z], heroTargetPos, pullP);
      // Rise clear above 0.75 BEFORE tilting upright so bottom edge NEVER touches the table!
      pos[1] = lerp(spread.y, heroTargetPos[1], liftP) + 0.28 * bell(pullP);
      const rx = lerp(0, uprightRx, tiltP);
      const ry = lerp(spread.ry, 0, pullP);
      const rz = lerp(Math.PI, 0, flipP);
      const bendX = 0.24 * Math.sin(Math.PI * clamp01(flipRaw));
      const scale = lerp(1, 1.04, pullP) + 0.04 * bellSharp(clamp01(flipRaw));
      poses[i] = makePose(pos, [rx, ry, rz], { bendX, scale });
    } else {
      const ht = t - 3.2;
      const pos: Vec3 = [
        heroTargetPos[0] + Math.sin(ht * 0.75 + seed) * 0.04,
        heroTargetPos[1] + Math.sin(ht * 1.38 + seed) * 0.065,
        heroTargetPos[2],
      ];
      const rx = uprightRx + Math.cos(ht * 0.93 + seed) * 0.05;
      const ry = Math.sin(ht * 1.12 + seed * 0.5) * 0.14;
      const rz = Math.sin(ht * 0.68 + seed) * 0.02;
      poses[i] = makePose(pos, [rx, ry, rz], { scale: 1.04 });
    }
  }

  const dofP = easeInOutQuad(segment(t, 1.5, 3.2));
  const dofStrength = lerp(0, 0.9, dofP);

  const camSpread: CameraPose = {
    pos: [0, 8.9, 2.45],
    target: [0, 0, 0.28],
    fov: 40,
    dofStrength: 0,
    heroIndex: null,
  };
  const camFinale: CameraPose = {
    pos: [0, 4.35, 4.75],
    target: [0, 2.05, 1.55],
    fov: 36,
    dofStrength: 0.9,
    heroIndex,
  };

  let camera: CameraPose;
  if (t < 1.5) {
    camera = camSpread;
  } else if (t < 3.2) {
    camera = lerpCamera(camSpread, camFinale, easeInOutCubic(segment(t, 1.5, 3.2)));
  } else {
    const ht = t - 3.2;
    camera = {
      pos: [Math.sin(ht * 0.5 + seed) * 0.12, 4.35 + Math.cos(ht * 0.62 + seed) * 0.05, 4.75],
      target: camFinale.target,
      fov: 36,
      dofStrength: 0.9,
      heroIndex,
    };
  }
  camera.dofStrength = dofStrength;
  camera.heroIndex = dofStrength > 0.01 ? heroIndex : null;

  return { poses, camera };
}

// ============================================================================
// Typed Act Evaluator Registry (12 Acts)
// ============================================================================

type ActEvaluator = (localTime: number, opts?: EvaluateActOptions) => FrameState;

const ACT_EVALUATORS: Record<EffectId, ActEvaluator> = {
  'three-row-gather': (t, opts) =>
    evaluateThreeRowGather(t, resolveSeed(opts?.seed), resolveOrganic(opts?.organic)),
  'charlier-sybil': (t, opts) =>
    evaluateCharlierSybil(t, resolveSeed(opts?.seed), resolveOrganic(opts?.organic)),
  'riffle-bridge': (t, opts) =>
    evaluateRiffleBridge(t, resolveSeed(opts?.seed), resolveOrganic(opts?.organic)),
  'ribbon-wave': (t, opts) =>
    evaluateRibbonWave(t, resolveSeed(opts?.seed), resolveOrganic(opts?.organic)),
  'thumb-fan': (t, opts) =>
    evaluateThumbFan(t, resolveSeed(opts?.seed), resolveOrganic(opts?.organic)),
  'card-spring': (t, opts) =>
    evaluateCardSpring(t, resolveSeed(opts?.seed), resolveOrganic(opts?.organic)),
  'spin-snap-change': (t, opts) => evaluateSpinSnapChange(t, opts),
  'texas-holdem': (t, opts) =>
    evaluateTexasHoldem(t, resolveSeed(opts?.seed), resolveOrganic(opts?.organic)),
  'corner-peel': (t, opts) => evaluateCornerPeel(t, opts),
  'four-seat-deal': (t, opts) =>
    evaluateFourSeatDeal(t, resolveSeed(opts?.seed), resolveOrganic(opts?.organic)),
  'table-spiral': (t, opts) =>
    evaluateTableSpiral(t, resolveSeed(opts?.seed), resolveOrganic(opts?.organic)),
  'grand-finale': (t, opts) => evaluateGrandFinale(t, opts),
};

export function evaluateAct(
  actId: EffectId,
  localTime: number,
  opts?: EvaluateActOptions,
): FrameState {
  const meta = getEffectMeta(actId);
  const safeTime = Number.isFinite(localTime) ? clamp(localTime, 0, meta.duration) : 0;
  return ACT_EVALUATORS[actId](safeTime, opts);
}

export const DECK_HEIGHT_MID = DECK_MID_Y;
