export type Vec3 = [number, number, number];

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function invLerp(a: number, b: number, value: number): number {
  if (b === a) return value >= b ? 1 : 0;
  return clamp01((value - a) / (b - a));
}

export function remap(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
): number {
  return lerp(outMin, outMax, invLerp(inMin, inMax, value));
}

export function segment(time: number, start: number, end: number): number {
  return invLerp(start, end, time);
}

export function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export function smootherstep(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function easeInQuad(t: number): number {
  const x = clamp01(t);
  return x * x;
}

export function easeOutQuad(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x);
}

export function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeInQuart(t: number): number {
  const x = clamp01(t);
  return x * x * x * x;
}

export function easeOutQuart(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

export function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

export function easeInExpo(t: number): number {
  const x = clamp01(t);
  return x === 0 ? 0 : Math.pow(2, 10 * x - 10);
}

export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeInOutExpo(t: number): number {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  return x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2;
}

export function easeOutBack(t: number, overshoot = 1.70158): number {
  const x = clamp01(t);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

export function easeInOutBack(t: number, overshoot = 1.70158): number {
  const x = clamp01(t);
  const c2 = overshoot * 1.525;
  return x < 0.5
    ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2
    : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2;
}

/** Smooth 0 -> 1 -> 0 sine arch across [0, 1]. */
export function bell(t: number): number {
  return Math.sin(Math.PI * clamp01(t));
}

/** C1-continuous 0 -> 1 -> 0 raised-cosine arch across [0, 1]. */
export function bellSharp(t: number): number {
  const x = clamp01(t);
  return 0.5 * (1 - Math.cos(Math.PI * 2 * x));
}

/**
 * Deterministic staggered progress for item `index` of `count` within [start, end],
 * where each item animates over `itemDuration` seconds.
 */
export function staggerProgress(
  time: number,
  index: number,
  count: number,
  start: number,
  end: number,
  itemDuration: number,
): number {
  const totalSpan = Math.max(0.0001, end - start);
  const dur = Math.min(itemDuration, totalSpan);
  const staggerSpan = Math.max(0, totalSpan - dur);
  const frac = count > 1 ? index / (count - 1) : 0;
  const itemStart = start + frac * staggerSpan;
  return invLerp(itemStart, itemStart + dur, time);
}

/** Deterministic pseudo-random number in [0, 1). */
export function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Deterministic pseudo-random number in [-1, 1]. */
export function signedHash(seed: number): number {
  return hash01(seed) * 2 - 1;
}
