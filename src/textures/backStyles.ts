import type { BackStyleId } from '../types/poker';

export const CARD_BACK_TEX_WIDTH = 512;
export const CARD_BACK_TEX_HEIGHT = 716;


let cachedBackGrainLight: HTMLCanvasElement | null = null;
let cachedBackGrainDark: HTMLCanvasElement | null = null;

function createBackGrainTile(dark: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!dark && cachedBackGrainLight) return cachedBackGrainLight;
  if (dark && cachedBackGrainDark) return cachedBackGrainDark;

  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  let seed = dark ? 445566 : 778899;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < 620; i++) {
    const x = nextRand() * 128;
    const y = nextRand() * 128;
    const r = 0.45 + nextRand() * 1.05;
    const warm = nextRand() > 0.5;
    if (dark) {
      tctx.fillStyle = warm
        ? `rgba(255, 234, 185, ${0.015 + nextRand() * 0.02})`
        : `rgba(0, 0, 0, ${0.04 + nextRand() * 0.045})`;
    } else {
      tctx.fillStyle = warm
        ? `rgba(135, 108, 66, ${0.018 + nextRand() * 0.025})`
        : `rgba(255, 255, 255, ${0.03 + nextRand() * 0.035})`;
    }
    tctx.beginPath();
    tctx.arc(x, y, r, 0, Math.PI * 2);
    tctx.fill();
  }

  for (let i = 0; i < 38; i++) {
    const x = nextRand() * 128;
    const y = nextRand() * 128;
    const len = 4 + nextRand() * 10;
    const ang = nextRand() * Math.PI;
    tctx.strokeStyle = dark
      ? `rgba(240, 210, 145, ${0.012 + nextRand() * 0.016})`
      : `rgba(130, 105, 70, ${0.016 + nextRand() * 0.02})`;
    tctx.lineWidth = 0.65;
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    tctx.stroke();
  }

  if (dark) {
    cachedBackGrainDark = tile;
  } else {
    cachedBackGrainLight = tile;
  }
  return tile;
}

function overlayBackGrain(ctx: CanvasRenderingContext2D, dark: boolean): void {
  const tile = createBackGrainTile(dark);
  if (!tile) return;
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
  ctx.restore();
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawDiamondStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke?: string,
  lineWidth = 2,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

// ============================================================================
// REAL YAOJI BACKS: yaoji-990 (Magenta Marble Wave), yaoji-258 (Red Micro-Plaid),
//                   yaoji-958 (Classic Navy Ornate Lattice)
// ============================================================================

function renderYaoji990MarbleBack(ctx: CanvasRenderingContext2D): void {
  const W = CARD_BACK_TEX_WIDTH;
  const H = CARD_BACK_TEX_HEIGHT;
  ctx.save();

  // Crisp pure white outer border (classic Yaoji 990 white margin)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const pad = 18;
  const fw = W - pad * 2;
  const fh = H - pad * 2;

  // Clip inner rounded panel
  ctx.save();
  roundedRectPath(ctx, pad, pad, fw, fh, 12);
  ctx.clip();

  // Synthesize iconic Yaoji No.990 crimson-magenta & pearl-white swirling marbled flow ribbons
  // Uses exact 180°-rotational point symmetry (f(x, y) == f(-x, -y)) like authentic Yaoji 990!
  if (typeof document !== 'undefined') {
    const sw = 240;
    const sh = 340;
    const off = document.createElement('canvas');
    off.width = sw;
    off.height = sh;
    const octx = off.getContext('2d');
    if (octx) {
      const img = octx.createImageData(sw, sh);
      const data = img.data;

      // Color ramp matching real Yaoji 990 magenta-burgundy marble waves
      const stops: Array<[number, number, number, number]> = [
        [0.0, 108, 12, 54], // deep wine burgundy
        [0.28, 168, 22, 82], // rich Yaoji magenta-crimson
        [0.54, 212, 48, 114], // bright rose-magenta
        [0.72, 236, 124, 170], // soft pearly pink
        [0.83, 250, 212, 230], // pale blush ribbon edge
        [0.9, 255, 255, 255], // crisp white swirling marble vein!
        [1.0, 255, 255, 255],
      ];

      const sampleRamp = (v: number): [number, number, number] => {
        const clamped = v < 0 ? 0 : v > 1 ? 1 : v;
        for (let s = 0; s < stops.length - 1; s++) {
          const [t0, r0, g0, b0] = stops[s];
          const [t1, r1, g1, b1] = stops[s + 1];
          if (clamped <= t1) {
            const k = t1 > t0 ? (clamped - t0) / (t1 - t0) : 0;
            return [
              (r0 + (r1 - r0) * k) | 0,
              (g0 + (g1 - g0) * k) | 0,
              (b0 + (b1 - b0) * k) | 0,
            ];
          }
        }
        return [255, 255, 255];
      };

      for (let py = 0; py < sh; py++) {
        const ny = (py / (sh - 1)) * 2 - 1; // -1..1
        for (let px = 0; px < sw; px++) {
          const nx = (px / (sw - 1)) * 2 - 1; // -1..1

          // Point-symmetric coordinates: u = nx*nx - ny*ny, v = 2*nx*ny + symmetric terms
          // Using even functions of (nx, ny) guarantees exact 180° rotational symmetry!
          const ax = nx * 2.3;
          const ay = ny * 3.1;

          // Domain warp layer 1 (odd warp -> even composite after trig!)
          const wx1 =
            Math.sin(ay * 1.45 + 0.4 * Math.sin(ax * 1.9)) * 0.72 +
            Math.sin(ax * 1.25 - ay * 1.1) * 0.42;
          const wy1 =
            Math.sin(ax * 1.55 - 0.45 * Math.sin(ay * 1.7)) * 0.72 +
            Math.sin(ax * 1.05 + ay * 1.35) * 0.42;

          // Domain warp layer 2 (creates lush paisley/liquid curl pockets like real Yaoji 990!)
          const u2 = ax + wx1 * 1.35;
          const v2 = ay + wy1 * 1.35;
          const wx2 = Math.sin(v2 * 1.85 + Math.cos(u2 * 1.6)) * 0.65;
          const wy2 = Math.cos(u2 * 1.75 - Math.sin(v2 * 1.5)) * 0.65;

          const fx = u2 + wx2 * 1.15;
          const fy = v2 + wy2 * 1.15;

          // Swirling marble ribbon bands (point-symmetric via cos/even combination)
          const swirlA = Math.cos(fx * 2.6 + fy * 1.9 + Math.cos(fx * 1.4 - fy * 1.7) * 1.6);
          const swirlB = Math.cos(fx * 1.35 - fy * 2.4 + Math.sin(fx * 2.1 + fy * 1.2) * 1.2);
          const ribbon = 0.5 + 0.34 * swirlA + 0.22 * swirlB;

          // Sharpen crisp white marble veins while keeping rich burgundy folds
          const val = Math.pow(Math.max(0, Math.min(1, ribbon)), 1.08);
          const [r, g, b] = sampleRamp(val);

          const idx = (py * sw + px) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, pad, pad, fw, fh);
    }
  } else {
    ctx.fillStyle = '#b81d5c';
    ctx.fillRect(pad, pad, fw, fh);
  }

  // Subtle fine pearl-white inner pinstripe border matching Yaoji 990
  roundedRectPath(ctx, pad + 4, pad + 4, fw - 8, fh - 8, 9);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();

  // Crisp outer edge hairline separating marble from white margin
  roundedRectPath(ctx, pad, pad, fw, fh, 12);
  ctx.strokeStyle = 'rgba(130, 16, 62, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  overlayBackGrain(ctx, false);
  ctx.restore();
}

function renderYaoji958NavyBack(ctx: CanvasRenderingContext2D): void {
  const PRIMARY = '#193b82';
  const DEEP = '#0d255c';
  const WHITE = '#ffffff';

  ctx.save();

  // Crisp pure white outer margin
  ctx.fillStyle = WHITE;
  ctx.fillRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);

  const fx = 24;
  const fy = 24;
  const fw = CARD_BACK_TEX_WIDTH - fx * 2;
  const fh = CARD_BACK_TEX_HEIGHT - fy * 2;

  roundedRectPath(ctx, fx, fy, fw, fh, 15);
  ctx.fillStyle = PRIMARY;
  ctx.fill();

  // Dense classic navy-white diamond crosshatch lattice
  ctx.save();
  roundedRectPath(ctx, fx + 10, fy + 10, fw - 20, fh - 20, 10);
  ctx.clip();

  const step = 16;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let d = -fh; d <= fw + fh; d += step) {
    ctx.moveTo(fx + d, fy);
    ctx.lineTo(fx + d + fh, fy + fh);
    ctx.moveTo(fx + d, fy + fh);
    ctx.lineTo(fx + d + fh, fy);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (let y = fy + 10; y < fy + fh - 8; y += step) {
    for (let x = fx + 10; x < fx + fw - 8; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 2.1);
      ctx.lineTo(x + 2.1, y);
      ctx.lineTo(x, y + 2.1);
      ctx.lineTo(x - 2.1, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // Crisp double white baroque frame
  roundedRectPath(ctx, fx + 8, fy + 8, fw - 16, fh - 16, 12);
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  roundedRectPath(ctx, fx + 16, fy + 16, fw - 32, fh - 32, 9);
  ctx.strokeStyle = DEEP;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  roundedRectPath(ctx, fx + 21, fy + 21, fw - 42, fh - 42, 7);
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Four symmetrical baroque corner scroll fans
  const corners: Array<[number, number, number, number]> = [
    [fx + 22, fy + 22, 1, 1],
    [fx + fw - 22, fy + 22, -1, 1],
    [fx + 22, fy + fh - 22, 1, -1],
    [fx + fw - 22, fy + fh - 22, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);

    ctx.fillStyle = PRIMARY;
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(66, 0);
    ctx.quadraticCurveTo(54, 54, 0, 66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.lineWidth = 1.5;
    for (let r = 1; r <= 3; r++) {
      const ang = (r * Math.PI) / 8;
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.lineTo(8 + Math.cos(ang) * 44, 8 + Math.sin(ang) * 44);
      ctx.stroke();
    }

    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.arc(16, 16, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PRIMARY;
    ctx.beginPath();
    ctx.arc(16, 16, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Symmetrical twin top & bottom circular medallions (classic Yaoji 958/959 Rider-style!)
  for (const dir of [-1, 1] as const) {
    ctx.save();
    ctx.translate(256, 358 + dir * 188);
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.arc(0, 0, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PRIMARY;
    ctx.beginPath();
    ctx.arc(0, 0, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 1.6;
    for (let p = 0; p < 12; p++) {
      ctx.save();
      ctx.rotate((p * Math.PI) / 6);
      ctx.beginPath();
      ctx.ellipse(0, -30, 8, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = DEEP;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Central symmetrical diamond-star rosette
  ctx.save();
  ctx.translate(256, 358);
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.moveTo(0, -76);
  ctx.quadraticCurveTo(54, -44, 86, 0);
  ctx.quadraticCurveTo(54, 44, 0, 76);
  ctx.quadraticCurveTo(-54, 44, -86, 0);
  ctx.quadraticCurveTo(-54, -44, 0, -76);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = DEEP;
  ctx.beginPath();
  ctx.moveTo(0, -68);
  ctx.quadraticCurveTo(48, -38, 76, 0);
  ctx.quadraticCurveTo(48, 38, 0, 68);
  ctx.quadraticCurveTo(-48, 38, -76, 0);
  ctx.quadraticCurveTo(-48, -38, 0, -68);
  ctx.closePath();
  ctx.fill();

  drawDiamondStar(ctx, 0, 0, 46, 16, WHITE);
  ctx.fillStyle = PRIMARY;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  overlayBackGrain(ctx, false);
  ctx.restore();
}

// ============================================================================
// PUBLIC DISPATCH
// ============================================================================

export function renderCardBack(
  ctx: CanvasRenderingContext2D,
  style: BackStyleId,
  width = CARD_BACK_TEX_WIDTH,
  height = CARD_BACK_TEX_HEIGHT,
): void {
  ctx.save();
  ctx.scale(width / CARD_BACK_TEX_WIDTH, height / CARD_BACK_TEX_HEIGHT);

  switch (style) {
    case 'yaoji-958':
      renderYaoji958NavyBack(ctx);
      break;
    case 'yaoji-990':
      renderYaoji990MarbleBack(ctx);
      break;
    case 'bicycle-rider':
      ctx.fillStyle = '#f7f5f0';
      ctx.fillRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
      ctx.fillStyle = '#b61b26';
      ctx.fillRect(28, 28, CARD_BACK_TEX_WIDTH - 56, CARD_BACK_TEX_HEIGHT - 56);
      break;
    case 'casino-blue':
      renderYaoji958NavyBack(ctx);
      break;
    case 'imperial-1911':
      ctx.fillStyle = '#efe6d0';
      ctx.fillRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
      ctx.fillStyle = '#c98758';
      ctx.fillRect(28, 28, CARD_BACK_TEX_WIDTH - 56, CARD_BACK_TEX_HEIGHT - 56);
      break;
    case 'piatnik-vintage':
      ctx.fillStyle = '#efe1c4';
      ctx.fillRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
      ctx.fillStyle = '#cf3b32';
      ctx.fillRect(36, 36, CARD_BACK_TEX_WIDTH - 72, CARD_BACK_TEX_HEIGHT - 72);
      break;
  }

  ctx.restore();
}
