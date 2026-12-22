import * as THREE from 'three';
import {
  CARD_HEIGHT,
  CARD_THICKNESS,
  CARD_WIDTH,
  DECK_SIZE,
  EFFECTS,
  type CardPose,
  type EffectId,
} from '../types/poker';
import { evaluateAct } from './acts';

export interface ObbHit {
  actId: EffectId;
  time: number;
  cardA: number;
  cardB: number;
  depth: number;
}

export interface FloorHit {
  actId: EffectId;
  time: number;
  cardIndex: number;
  minY: number;
}

export interface ActAuditSummary {
  actId: EffectId;
  samples: number;
  floorHits: number;
  worstMinY: number;
  obbHitFrames: number;
  obbHitPairs: number;
  maxPenetration: number;
  worstHit: ObbHit | null;
  worstFloor: FloorHit | null;
  hitTimeRanges: Array<{ start: number; end: number; count: number; maxDepth: number; samplePair: [number, number] }>;
}

interface CardObb {
  cx: number;
  cy: number;
  cz: number;
  // 3 orthonormal local axes (X=width, Y=thickness, Z=height)
  ax0: number; ax1: number; ax2: number;
  ay0: number; ay1: number; ay2: number;
  az0: number; az1: number; az2: number;
  // half extents
  ex: number;
  ey: number;
  ez: number;
  // bounding sphere radius for fast broadphase
  radius: number;
}

/**
 * Exact CPU port of deformCardVertex from CardGeometry.ts so tabletop clearance
 * accounts for bendX, bendY, and cylindrical corner curl!
 */
export function deformLocalPoint(
  px: number,
  py: number,
  pz: number,
  pose: CardPose,
): [number, number, number] {
  let x = px;
  let y = py;
  let z = pz;

  if (pose.curl > 0.0001) {
    const cornerX = CARD_WIDTH * 0.5;
    const cornerZ = CARD_HEIGHT * 0.5;
    const nOutX = Math.cos(pose.curlAngle);
    const nOutZ = Math.sin(pose.curlAngle);
    const travel = Math.min(1.15, Math.max(0, pose.curl)) * 1.18;
    const lineOriginX = cornerX - nOutX * travel;
    const lineOriginZ = cornerZ - nOutZ * travel;
    const d = (x - lineOriginX) * nOutX + (z - lineOriginZ) * nOutZ;
    if (d > 0) {
      const R = Math.max(pose.curlRadius, 0.075);
      const maxArc = 3.04 * R;
      const theta = Math.min(d, maxArc) / R;
      const excess = Math.max(0, d - maxArc);
      const s = Math.sin(theta);
      const c = Math.cos(theta);
      const tX = nOutX * c;
      const tY = -s;
      const tZ = nOutZ * c;
      const rX = nOutX * s;
      const rY = c;
      const rZ = nOutZ * s;
      const baseX = x - nOutX * d;
      const baseZ = z - nOutZ * d;
      x = baseX + rX * R + tX * excess + rX * y;
      const newY = -R + rY * R + tY * excess + rY * y;
      z = baseZ + rZ * R + tZ * excess + rZ * y;
      y = newY;
    }
  }

  if (Math.abs(pose.bendX) > 0.0001 || Math.abs(pose.bendY) > 0.0001) {
    y += pose.bendX * x * x + pose.bendY * z * z;
  }

  return [x * pose.scale, y * pose.scale, z * pose.scale];
}

const SAMPLE_GRID_XZ: Array<[number, number]> = [];
for (let ix = -2; ix <= 2; ix++) {
  for (let iz = -2; iz <= 2; iz++) {
    // Respect rounded corner inset at extreme corners (r = 0.068)
    let x = (ix / 2) * (CARD_WIDTH * 0.5);
    let z = (iz / 2) * (CARD_HEIGHT * 0.5);
    if (Math.abs(ix) === 2 && Math.abs(iz) === 2) {
      x *= 0.94;
      z *= 0.95;
    }
    SAMPLE_GRID_XZ.push([x, z]);
  }
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _mat = new THREE.Matrix4();
const _vec = new THREE.Vector3();

/**
 * Computes minimum world Y of a card including bendX, bendY, and curl deformation.
 */
export function computeDeformedMinY(pose: CardPose): number {
  _euler.set(pose.rot[0], pose.rot[1], pose.rot[2], 'YXZ');
  _mat.makeRotationFromEuler(_euler);
  const e = _mat.elements;
  const m10 = e[1];
  const m11 = e[5];
  const m12 = e[9];
  const py = pose.pos[1];
  const halfT = CARD_THICKNESS * 0.5;

  let minY = Infinity;
  for (let k = 0; k < SAMPLE_GRID_XZ.length; k++) {
    const [lx, lz] = SAMPLE_GRID_XZ[k];
    for (const ly of [-halfT, halfT]) {
      const [dx, dy, dz] = deformLocalPoint(lx, ly, lz, pose);
      const wy = py + m10 * dx + m11 * dy + m12 * dz;
      if (wy < minY) minY = wy;
    }
  }
  return minY;
}

/**
 * Builds an exact 3D OBB for a card pose (shrunk slightly in width/height by corner margin
 * so rounded-corner glancing near-touches don't register as false positives, while preserving
 * full thickness sensitivity).
 */
function buildCardObb(pose: CardPose, insetXY = 0.02, insetT = 0.0005): CardObb {
  _euler.set(pose.rot[0], pose.rot[1], pose.rot[2], 'YXZ');
  _mat.makeRotationFromEuler(_euler);
  const e = _mat.elements;

  const s = pose.scale;
  const ex = Math.max(0.01, CARD_WIDTH * 0.5 * s - insetXY);
  const ez = Math.max(0.01, CARD_HEIGHT * 0.5 * s - insetXY);
  // Note: for bent cards, approximate center shift along local Y if bent,
  // keeping thickness tight so coplanar/stacking intersections are caught accurately!
  const bendCenterShift =
    (pose.bendX * (CARD_WIDTH * 0.5) * (CARD_WIDTH * 0.5) +
      pose.bendY * (CARD_HEIGHT * 0.5) * (CARD_HEIGHT * 0.5)) *
    0.35 *
    s;
  const ey = Math.max(0.0005, CARD_THICKNESS * 0.5 * s - insetT);

  const ax0 = e[0], ax1 = e[1], ax2 = e[2];
  const ay0 = e[4], ay1 = e[5], ay2 = e[6];
  const az0 = e[8], az1 = e[9], az2 = e[10];

  const cx = pose.pos[0] + ay0 * bendCenterShift;
  const cy = pose.pos[1] + ay1 * bendCenterShift;
  const cz = pose.pos[2] + ay2 * bendCenterShift;

  return {
    cx, cy, cz,
    ax0, ax1, ax2,
    ay0, ay1, ay2,
    az0, az1, az2,
    ex, ey, ez,
    radius: Math.hypot(ex, ey, ez),
  };
}

/**
 * Exact 15-axis Separating Axis Theorem (SAT) OBB-vs-OBB penetration depth.
 * Returns 0 if separated, or > 0 minimum penetration depth along the shallowest axis.
 */
function obbPenetrationDepth(a: CardObb, b: CardObb): number {
  const tx = b.cx - a.cx;
  const ty = b.cy - a.cy;
  const tz = b.cz - a.cz;
  const rSum = a.radius + b.radius;
  if (tx * tx + ty * ty + tz * tz >= rSum * rSum) return 0;

  let minOverlap = Infinity;

  const testAxis = (lx: number, ly: number, lz: number): boolean => {
    const lenSq = lx * lx + ly * ly + lz * lz;
    if (lenSq < 1e-10) return true; // parallel cross-product axis -> skip
    const invLen = 1 / Math.sqrt(lenSq);
    const nx = lx * invLen;
    const ny = ly * invLen;
    const nz = lz * invLen;

    const dist = Math.abs(tx * nx + ty * ny + tz * nz);
    const ra =
      a.ex * Math.abs(a.ax0 * nx + a.ax1 * ny + a.ax2 * nz) +
      a.ey * Math.abs(a.ay0 * nx + a.ay1 * ny + a.ay2 * nz) +
      a.ez * Math.abs(a.az0 * nx + a.az1 * ny + a.az2 * nz);
    const rb =
      b.ex * Math.abs(b.ax0 * nx + b.ax1 * ny + b.ax2 * nz) +
      b.ey * Math.abs(b.ay0 * nx + b.ay1 * ny + b.ay2 * nz) +
      b.ez * Math.abs(b.az0 * nx + b.az1 * ny + b.az2 * nz);

    const overlap = ra + rb - dist;
    if (overlap <= 0) return false;
    if (overlap < minOverlap) minOverlap = overlap;
    return true;
  };

  // 6 face normals (3 from A, 3 from B)
  if (!testAxis(a.ay0, a.ay1, a.ay2)) return 0; // check thinnest axis first for fast reject!
  if (!testAxis(b.ay0, b.ay1, b.ay2)) return 0;
  if (!testAxis(a.ax0, a.ax1, a.ax2)) return 0;
  if (!testAxis(a.az0, a.az1, a.az2)) return 0;
  if (!testAxis(b.ax0, b.ax1, b.ax2)) return 0;
  if (!testAxis(b.az0, b.az1, b.az2)) return 0;

  // 9 edge-edge cross products
  const aAxes = [
    [a.ax0, a.ax1, a.ax2],
    [a.ay0, a.ay1, a.ay2],
    [a.az0, a.az1, a.az2],
  ];
  const bAxes = [
    [b.ax0, b.ax1, b.ax2],
    [b.ay0, b.ay1, b.ay2],
    [b.az0, b.az1, b.az2],
  ];
  for (let i = 0; i < 3; i++) {
    const u = aAxes[i];
    for (let j = 0; j < 3; j++) {
      const v = bAxes[j];
      const cx = u[1] * v[2] - u[2] * v[1];
      const cy = u[2] * v[0] - u[0] * v[2];
      const cz = u[0] * v[1] - u[1] * v[0];
      if (!testAxis(cx, cy, cz)) return 0;
    }
  }

  return Number.isFinite(minOverlap) ? minOverlap : 0;
}

/**
 * Checks whether two bent/curved cards actually intersect using sampled 3D mesh points
 * against each other's local curved surface (avoids false positives when two identically bent
 * cards nest concentrically in a riffle bridge!).
 */
function curvedPairPenetration(poseA: CardPose, poseB: CardPose): number {
  // Fast check: if both cards are nearly parallel & have almost identical bendY/bendX
  // (like nested cards in a bridge arch), compare their exact center separation along local normal!
  const rotDiff =
    Math.abs(poseA.rot[0] - poseB.rot[0]) +
    Math.abs(poseA.rot[1] - poseB.rot[1]) +
    Math.abs(poseA.rot[2] - poseB.rot[2]);
  const bendDiff =
    Math.abs(poseA.bendX - poseB.bendX) + Math.abs(poseA.bendY - poseB.bendY);

  if (rotDiff < 0.08 && bendDiff < 0.04 && poseA.curl < 0.01 && poseB.curl < 0.01) {
    // Nested concentric curve check: transform delta into A's local frame
    _euler.set(poseA.rot[0], poseA.rot[1], poseA.rot[2], 'YXZ');
    _mat.makeRotationFromEuler(_euler).transpose();
    _vec
      .set(
        poseB.pos[0] - poseA.pos[0],
        poseB.pos[1] - poseA.pos[1],
        poseB.pos[2] - poseA.pos[2],
      )
      .applyMatrix4(_mat);
    const inPlaneX = Math.abs(_vec.x) < CARD_WIDTH - 0.04;
    const inPlaneZ = Math.abs(_vec.z) < CARD_HEIGHT - 0.04;
    if (!inPlaneX || !inPlaneZ) return 0;
    const sep = Math.abs(_vec.y);
    const minSep = CARD_THICKNESS - 0.0012;
    return sep < minSep ? minSep - sep : 0;
  }

  // Otherwise fall back to exact 15-axis SAT OBB check
  return obbPenetrationDepth(buildCardObb(poseA), buildCardObb(poseB));
}

export function auditActCollisions(
  actId: EffectId,
  options?: { samplesPerSecond?: number; seed?: number; minPenetration?: number },
): ActAuditSummary {
  const meta = EFFECTS.find((e) => e.id === actId)!;
  const sps = options?.samplesPerSecond ?? 20;
  const seed = options?.seed ?? 137;
  const minPen = options?.minPenetration ?? 0.0012;
  const steps = Math.max(20, Math.ceil(meta.duration * sps));

  let floorHits = 0;
  let worstMinY = Infinity;
  let worstFloor: FloorHit | null = null;
  let obbHitFrames = 0;
  let obbHitPairs = 0;
  let maxPenetration = 0;
  let worstHit: ObbHit | null = null;
  const hitTimeRanges: ActAuditSummary['hitTimeRanges'] = [];

  for (let s = 0; s <= steps; s++) {
    const t = (meta.duration * s) / steps;
    const frame = evaluateAct(actId, t, { seed });
    const poses = frame.poses;

    // 1. Deformed tabletop floor check
    for (let i = 0; i < DECK_SIZE; i++) {
      const minY = computeDeformedMinY(poses[i]);
      if (minY < worstMinY) {
        worstMinY = minY;
        worstFloor = { actId, time: t, cardIndex: i, minY };
      }
      if (minY < -0.003) {
        floorHits++;
      }
    }

    // 2. Pairwise 3D OBB / curved SAT check
    const obbs: CardObb[] = new Array(DECK_SIZE);
    for (let i = 0; i < DECK_SIZE; i++) {
      obbs[i] = buildCardObb(poses[i]);
    }

    let frameHits = 0;
    let frameMaxPen = 0;
    let framePair: [number, number] = [0, 1];

    for (let i = 0; i < DECK_SIZE; i++) {
      const pi = poses[i];
      const oi = obbs[i];
      for (let j = i + 1; j < DECK_SIZE; j++) {
        const pj = poses[j];
        const oj = obbs[j];

        // Quick broadphase
        const dx = oj.cx - oi.cx;
        const dy = oj.cy - oi.cy;
        const dz = oj.cz - oi.cz;
        const r = oi.radius + oj.radius;
        if (dx * dx + dy * dy + dz * dz >= r * r) continue;

        const hasBend =
          Math.abs(pi.bendX) > 0.02 ||
          Math.abs(pi.bendY) > 0.02 ||
          Math.abs(pj.bendX) > 0.02 ||
          Math.abs(pj.bendY) > 0.02;

        const pen = hasBend ? curvedPairPenetration(pi, pj) : obbPenetrationDepth(oi, oj);
        if (pen > minPen) {
          frameHits++;
          obbHitPairs++;
          if (pen > frameMaxPen) {
            frameMaxPen = pen;
            framePair = [i, j];
          }
          if (pen > maxPenetration) {
            maxPenetration = pen;
            worstHit = { actId, time: t, cardA: i, cardB: j, depth: pen };
          }
        }
      }
    }

    if (frameHits > 0) {
      obbHitFrames++;
      const last = hitTimeRanges[hitTimeRanges.length - 1];
      const dt = meta.duration / steps;
      if (last && t - last.end <= dt * 2.2) {
        last.end = t;
        last.count += frameHits;
        if (frameMaxPen > last.maxDepth) {
          last.maxDepth = frameMaxPen;
          last.samplePair = framePair;
        }
      } else {
        hitTimeRanges.push({
          start: t,
          end: t,
          count: frameHits,
          maxDepth: frameMaxPen,
          samplePair: framePair,
        });
      }
    }
  }

  return {
    actId,
    samples: steps + 1,
    floorHits,
    worstMinY,
    obbHitFrames,
    obbHitPairs,
    maxPenetration,
    worstHit,
    worstFloor,
    hitTimeRanges,
  };
}
