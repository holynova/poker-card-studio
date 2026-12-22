import type { CardSpec, FaceStyleId, Rank, Suit } from '../types/poker';

export const CARD_TEX_WIDTH = 512;
export const CARD_TEX_HEIGHT = 716;

type RegularSuit = Exclude<Suit, 'joker'>;

interface PipSlot {
  nx: number;
  ny: number;
  flip?: boolean;
}

const PIP_LAYOUTS: Record<string, readonly PipSlot[]> = {
  A: [{ nx: 0, ny: 0 }],
  '2': [
    { nx: 0, ny: -0.82 },
    { nx: 0, ny: 0.82, flip: true },
  ],
  '3': [
    { nx: 0, ny: -0.82 },
    { nx: 0, ny: 0 },
    { nx: 0, ny: 0.82, flip: true },
  ],
  '4': [
    { nx: -0.62, ny: -0.82 },
    { nx: 0.62, ny: -0.82 },
    { nx: -0.62, ny: 0.82, flip: true },
    { nx: 0.62, ny: 0.82, flip: true },
  ],
  '5': [
    { nx: -0.62, ny: -0.82 },
    { nx: 0.62, ny: -0.82 },
    { nx: 0, ny: 0 },
    { nx: -0.62, ny: 0.82, flip: true },
    { nx: 0.62, ny: 0.82, flip: true },
  ],
  '6': [
    { nx: -0.62, ny: -0.82 },
    { nx: 0.62, ny: -0.82 },
    { nx: -0.62, ny: 0 },
    { nx: 0.62, ny: 0 },
    { nx: -0.62, ny: 0.82, flip: true },
    { nx: 0.62, ny: 0.82, flip: true },
  ],
  '7': [
    { nx: -0.62, ny: -0.82 },
    { nx: 0.62, ny: -0.82 },
    { nx: 0, ny: -0.41 },
    { nx: -0.62, ny: 0 },
    { nx: 0.62, ny: 0 },
    { nx: -0.62, ny: 0.82, flip: true },
    { nx: 0.62, ny: 0.82, flip: true },
  ],
  '8': [
    { nx: -0.62, ny: -0.82 },
    { nx: 0.62, ny: -0.82 },
    { nx: 0, ny: -0.41 },
    { nx: -0.62, ny: 0 },
    { nx: 0.62, ny: 0 },
    { nx: 0, ny: 0.41, flip: true },
    { nx: -0.62, ny: 0.82, flip: true },
    { nx: 0.62, ny: 0.82, flip: true },
  ],
  '9': [
    { nx: -0.64, ny: -0.86 },
    { nx: 0.64, ny: -0.86 },
    { nx: -0.64, ny: -0.29 },
    { nx: 0.64, ny: -0.29 },
    { nx: 0, ny: 0 },
    { nx: -0.64, ny: 0.29, flip: true },
    { nx: 0.64, ny: 0.29, flip: true },
    { nx: -0.64, ny: 0.86, flip: true },
    { nx: 0.64, ny: 0.86, flip: true },
  ],
  '10': [
    { nx: -0.64, ny: -0.86 },
    { nx: 0.64, ny: -0.86 },
    { nx: 0, ny: -0.57 },
    { nx: -0.64, ny: -0.29 },
    { nx: 0.64, ny: -0.29 },
    { nx: -0.64, ny: 0.29, flip: true },
    { nx: 0.64, ny: 0.29, flip: true },
    { nx: 0, ny: 0.57, flip: true },
    { nx: -0.64, ny: 0.86, flip: true },
    { nx: 0.64, ny: 0.86, flip: true },
  ],
};

let cachedPaperTileLight: HTMLCanvasElement | null = null;
let cachedPaperTileDark: HTMLCanvasElement | null = null;

function createPaperGrainTile(dark: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!dark && cachedPaperTileLight) return cachedPaperTileLight;
  if (dark && cachedPaperTileDark) return cachedPaperTileDark;

  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  let seed = dark ? 918273 : 135791;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < 650; i++) {
    const x = nextRand() * 128;
    const y = nextRand() * 128;
    const r = 0.45 + nextRand() * 1.1;
    const warm = nextRand() > 0.5;
    if (dark) {
      tctx.fillStyle = warm
        ? `rgba(255, 232, 180, ${0.015 + nextRand() * 0.025})`
        : `rgba(0, 0, 0, ${0.04 + nextRand() * 0.05})`;
    } else {
      tctx.fillStyle = warm
        ? `rgba(140, 110, 65, ${0.018 + nextRand() * 0.028})`
        : `rgba(255, 255, 255, ${0.03 + nextRand() * 0.04})`;
    }
    tctx.beginPath();
    tctx.arc(x, y, r, 0, Math.PI * 2);
    tctx.fill();
  }

  for (let i = 0; i < 42; i++) {
    const x = nextRand() * 128;
    const y = nextRand() * 128;
    const len = 4 + nextRand() * 11;
    const ang = nextRand() * Math.PI;
    tctx.strokeStyle = dark
      ? `rgba(235, 205, 145, ${0.014 + nextRand() * 0.018})`
      : `rgba(128, 102, 66, ${0.018 + nextRand() * 0.022})`;
    tctx.lineWidth = 0.65;
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    tctx.stroke();
  }

  if (dark) {
    cachedPaperTileDark = tile;
  } else {
    cachedPaperTileLight = tile;
  }
  return tile;
}

function overlayPaperGrain(ctx: CanvasRenderingContext2D, dark: boolean): void {
  const tile = createPaperGrainTile(dark);
  if (!tile) return;
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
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

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.8,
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

function drawClassicSuit(
  ctx: CanvasRenderingContext2D,
  suit: RegularSuit,
  cx: number,
  cy: number,
  size: number,
  fill: string | CanvasGradient,
  flip = false,
  stroke?: string,
  strokeWidth = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (flip) ctx.rotate(Math.PI);
  const s = size / 2;
  ctx.beginPath();

  if (suit === 'spades') {
    ctx.moveTo(0, -s * 1.02);
    ctx.bezierCurveTo(s * 0.44, -s * 0.56, s * 0.98, -s * 0.08, s * 0.9, s * 0.34);
    ctx.bezierCurveTo(s * 0.84, s * 0.68, s * 0.42, s * 0.72, s * 0.14, s * 0.44);
    ctx.quadraticCurveTo(s * 0.16, s * 0.82, s * 0.38, s * 0.98);
    ctx.lineTo(-s * 0.38, s * 0.98);
    ctx.quadraticCurveTo(-s * 0.16, s * 0.82, -s * 0.14, s * 0.44);
    ctx.bezierCurveTo(-s * 0.42, s * 0.72, -s * 0.84, s * 0.68, -s * 0.9, s * 0.34);
    ctx.bezierCurveTo(-s * 0.98, -s * 0.08, -s * 0.44, -s * 0.56, 0, -s * 1.02);
  } else if (suit === 'hearts') {
    ctx.moveTo(0, s * 0.96);
    ctx.bezierCurveTo(-s * 0.2, s * 0.72, -s * 0.98, s * 0.24, -s * 0.96, -s * 0.32);
    ctx.bezierCurveTo(-s * 0.94, -s * 0.82, -s * 0.38, -s * 0.98, 0, -s * 0.5);
    ctx.bezierCurveTo(s * 0.38, -s * 0.98, s * 0.94, -s * 0.82, s * 0.96, -s * 0.32);
    ctx.bezierCurveTo(s * 0.98, s * 0.24, s * 0.2, s * 0.72, 0, s * 0.96);
  } else if (suit === 'diamonds') {
    ctx.moveTo(0, -s * 1.02);
    ctx.quadraticCurveTo(s * 0.36, -s * 0.36, s * 0.84, 0);
    ctx.quadraticCurveTo(s * 0.36, s * 0.36, 0, s * 1.02);
    ctx.quadraticCurveTo(-s * 0.36, s * 0.36, -s * 0.84, 0);
    ctx.quadraticCurveTo(-s * 0.36, -s * 0.36, 0, -s * 1.02);
  } else {
    // clubs: 3 crisp lobes + concave stem
    ctx.arc(0, -s * 0.46, s * 0.44, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.44 + s * 0.42, s * 0.14);
    ctx.arc(-s * 0.46, s * 0.14, s * 0.42, 0, Math.PI * 2);
    ctx.moveTo(s * 0.46 + s * 0.42, s * 0.14);
    ctx.arc(s * 0.46, s * 0.14, s * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke && strokeWidth > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeWidth;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.1);
    ctx.quadraticCurveTo(s * 0.12, s * 0.72, s * 0.38, s * 0.98);
    ctx.lineTo(-s * 0.38, s * 0.98);
    ctx.quadraticCurveTo(-s * 0.12, s * 0.72, 0, -s * 0.1);
  }

  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke && strokeWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

function drawBauhausSuit(
  ctx: CanvasRenderingContext2D,
  suit: RegularSuit,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  flip = false,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (flip) ctx.rotate(Math.PI);
  const s = size / 2;
  ctx.fillStyle = fill;

  if (suit === 'spades') {
    // Sharp Bauhaus triangle + twin circles + crisp bar pedestal
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.86, s * 0.2);
    ctx.lineTo(-s * 0.86, s * 0.2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-s * 0.42, s * 0.22, s * 0.42, 0, Math.PI * 2);
    ctx.arc(s * 0.42, s * 0.22, s * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillRect(-s * 0.15, s * 0.22, s * 0.3, s * 0.74);
    ctx.fillRect(-s * 0.44, s * 0.8, s * 0.88, s * 0.18);
  } else if (suit === 'hearts') {
    // Twin circles + inverted 45-degree geometric triangle
    const r = s * 0.48;
    ctx.beginPath();
    ctx.arc(-r * 0.88, -s * 0.32, r, 0, Math.PI * 2);
    ctx.arc(r * 0.88, -s * 0.32, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-s * 0.87, -s * 0.15);
    ctx.lineTo(s * 0.87, -s * 0.15);
    ctx.lineTo(0, s * 0.96);
    ctx.closePath();
    ctx.fill();
  } else if (suit === 'diamonds') {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.78, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.78, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    // Three equilateral circles + crisp geometric stem
    const r = s * 0.4;
    ctx.beginPath();
    ctx.arc(0, -s * 0.46, r, 0, Math.PI * 2);
    ctx.arc(-s * 0.46, s * 0.16, r, 0, Math.PI * 2);
    ctx.arc(s * 0.46, s * 0.16, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillRect(-s * 0.14, s * 0.16, s * 0.28, s * 0.76);
    ctx.fillRect(-s * 0.42, s * 0.8, s * 0.84, s * 0.18);
  }
  ctx.restore();
}

function isCourtRank(rank: Rank): rank is 'J' | 'Q' | 'K' {
  return rank === 'J' || rank === 'Q' || rank === 'K';
}

function isJoker(card: CardSpec): boolean {
  return card.suit === 'joker' || card.rank === 'JOKER_BLACK' || card.rank === 'JOKER_RED';
}

// ============================================================================
// STYLE 1: STUDIO POP (Reference-inspired Illustrated Card Stock & Mascots)
// ============================================================================

const STUDIO_INK = '#1d1c1a';
const STUDIO_RED = '#df3b30';
const STUDIO_GOLD = '#f4be37';
const STUDIO_CREAM = '#fdf9ec';
const STUDIO_PEACH = '#f8c4ab';

function drawStudioPopCornerIndices(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: RegularSuit,
  color: string,
): void {
  const drawOne = () => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = rank === '10' ? 42 : 48;
    ctx.font = `900 ${fontSize}px "Avenir Next", "SF Pro Rounded", "Helvetica Neue", system-ui, sans-serif`;
    if (rank === '10') {
      ctx.save();
      ctx.translate(48, 60);
      ctx.scale(0.84, 1);
      ctx.fillText('10', 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(rank, 48, 60);
    }
    drawClassicSuit(ctx, suit, 48, 108, 32, color);
    ctx.restore();
  };

  drawOne();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  drawOne();
  ctx.restore();
}

/**
 * Draws the signature Studio Pop mascot head (baseball cap + chunky studio headphones + cute expressive face).
 */
function drawStudioMascotHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  options: {
    accentColor: string;
    capTilt?: number;
    hairStyle: 'bob' | 'short' | 'king';
    expression: 'happy' | 'wink' | 'cool';
    crown?: boolean;
    capBadge?: RegularSuit | 'star';
    backwardsCap?: boolean;
  },
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  if (options.capTilt) ctx.rotate(options.capTilt);

  // Back hair layer for bob hairstyle (Q cards)
  if (options.hairStyle === 'bob') {
    ctx.fillStyle = STUDIO_INK;
    ctx.beginPath();
    ctx.moveTo(-46, -10);
    ctx.quadraticCurveTo(-56, 38, -36, 56);
    ctx.quadraticCurveTo(-18, 48, -14, 24);
    ctx.lineTo(14, 24);
    ctx.quadraticCurveTo(18, 48, 36, 56);
    ctx.quadraticCurveTo(56, 38, 46, -10);
    ctx.closePath();
    ctx.fill();
  }

  // Headphone headband arch
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -4, 52, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  ctx.strokeStyle = STUDIO_GOLD;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, -4, 52, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // Face oval
  ctx.fillStyle = '#fff3e2';
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.ellipse(0, 6, 38, 35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = STUDIO_PEACH;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.ellipse(-20, 15, 7.5, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(20, 15, 7.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Bangs / hair fringe under cap
  ctx.fillStyle = STUDIO_INK;
  if (options.hairStyle === 'bob') {
    ctx.beginPath();
    ctx.moveTo(-36, -6);
    ctx.quadraticCurveTo(-18, 4, -8, -10);
    ctx.quadraticCurveTo(0, 6, 12, -10);
    ctx.quadraticCurveTo(22, 4, 36, -6);
    ctx.lineTo(35, -20);
    ctx.lineTo(-35, -20);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-34, -8);
    ctx.quadraticCurveTo(-14, -1, -2, -12);
    ctx.quadraticCurveTo(10, 0, 34, -8);
    ctx.lineTo(32, -20);
    ctx.lineTo(-32, -20);
    ctx.closePath();
    ctx.fill();
  }

  // Facial expression
  ctx.strokeStyle = STUDIO_INK;
  ctx.fillStyle = STUDIO_INK;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  if (options.expression === 'cool') {
    // Stylish shades for King / cool Joker
    roundedRectPath(ctx, -26, 0, 22, 13, 4);
    ctx.fill();
    roundedRectPath(ctx, 4, 0, 22, 13, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-4, 5);
    ctx.lineTo(4, 5);
    ctx.stroke();
    // Specular glint on shades
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-21, 3);
    ctx.lineTo(-14, 10);
    ctx.moveTo(9, 3);
    ctx.lineTo(16, 10);
    ctx.stroke();
    ctx.strokeStyle = STUDIO_INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 19, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (options.expression === 'wink') {
    // Left dot eye, right wink arc
    ctx.beginPath();
    ctx.arc(-13, 6, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-14.5, 4.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14, 7, 6.2, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // Playful grin
    ctx.beginPath();
    ctx.arc(0, 17, 7.5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else {
    // Happy bright studio-pop eyes
    ctx.beginPath();
    ctx.arc(-13, 6, 4.4, 0, Math.PI * 2);
    ctx.arc(13, 6, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-14.5, 4.4, 1.5, 0, Math.PI * 2);
    ctx.arc(11.5, 4.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Sweet smile
    ctx.beginPath();
    ctx.arc(0, 16, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Stylized beard trim for King
  if (options.hairStyle === 'king') {
    ctx.fillStyle = STUDIO_INK;
    ctx.beginPath();
    ctx.moveTo(-18, 28);
    ctx.quadraticCurveTo(0, 44, 18, 28);
    ctx.quadraticCurveTo(0, 35, -18, 28);
    ctx.fill();
  }

  // Chunky over-ear headphone cups (left & right)
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 44, 6);
    // Soft ear cushion
    ctx.fillStyle = STUDIO_INK;
    roundedRectPath(ctx, side < 0 ? -4 : -8, -17, 12, 34, 6);
    ctx.fill();
    // Outer chunky shell
    ctx.fillStyle = options.accentColor;
    ctx.strokeStyle = STUDIO_INK;
    ctx.lineWidth = 3.5;
    roundedRectPath(ctx, side < 0 ? -17 : 1, -20, 16, 40, 8);
    ctx.fill();
    ctx.stroke();
    // Gold acoustic stripe
    ctx.fillStyle = STUDIO_GOLD;
    roundedRectPath(ctx, side < 0 ? -13 : 5, -10, 6, 20, 3);
    ctx.fill();
    ctx.restore();
  }

  // White baseball cap
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.arc(0, -14, 39, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cap seam lines
  ctx.strokeStyle = '#d8d0be';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -53);
  ctx.quadraticCurveTo(-14, -36, -15, -14);
  ctx.moveTo(0, -53);
  ctx.quadraticCurveTo(14, -36, 15, -14);
  ctx.stroke();

  // Top cap button
  ctx.fillStyle = options.accentColor;
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -54, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cap visor (front curved bill or backwards bill)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  if (options.backwardsCap) {
    ctx.moveTo(26, -16);
    ctx.quadraticCurveTo(64, -18, 56, -4);
    ctx.quadraticCurveTo(38, -5, 22, -10);
  } else {
    ctx.moveTo(-42, -14);
    ctx.quadraticCurveTo(0, -28, 46, -13);
    ctx.quadraticCurveTo(50, -5, 34, -4);
    ctx.quadraticCurveTo(0, -15, -38, -6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cap front emblem
  if (options.capBadge === 'star') {
    drawFourPointStar(ctx, 0, -33, 9, 3.8, STUDIO_GOLD, STUDIO_INK, 1.8);
  } else if (options.capBadge) {
    drawClassicSuit(ctx, options.capBadge, 0, -33, 15, options.accentColor);
  }

  // Optional tiny golden crown perched over cap for King/Queen
  if (options.crown) {
    ctx.save();
    ctx.translate(0, -57);
    ctx.fillStyle = STUDIO_GOLD;
    ctx.strokeStyle = STUDIO_INK;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.lineTo(-24, -16);
    ctx.lineTo(-9, -6);
    ctx.lineTo(0, -22);
    ctx.lineTo(9, -6);
    ctx.lineTo(24, -16);
    ctx.lineTo(20, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function renderStudioPopQueenHearts(ctx: CanvasRenderingContext2D): void {
  // Warm illustrated court frame
  ctx.save();
  roundedRectPath(ctx, 88, 76, 336, 564, 24);
  ctx.fillStyle = '#fffdf5';
  ctx.fill();
  ctx.strokeStyle = '#e5cf9a';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Clip interior illustration cleanly
  ctx.save();
  roundedRectPath(ctx, 90, 78, 332, 560, 22);
  ctx.clip();

  // Soft warm sunburst glow behind center heart
  const glow = ctx.createRadialGradient(256, 358, 12, 256, 358, 165);
  glow.addColorStop(0, 'rgba(244, 190, 55, 0.42)');
  glow.addColorStop(0.55, 'rgba(244, 190, 55, 0.14)');
  glow.addColorStop(1, 'rgba(244, 190, 55, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(90, 78, 332, 560);

  // Diagonal cream-gold ribbon accent behind characters
  ctx.strokeStyle = 'rgba(244, 190, 55, 0.55)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(80, 420);
  ctx.quadraticCurveTo(256, 358, 432, 296);
  ctx.stroke();

  // Draw top and mirrored bottom symmetrical cute girl character
  const drawHalfGirl = () => {
    // Cozy hoodie shoulders
    ctx.fillStyle = '#fdf3d6';
    ctx.strokeStyle = STUDIO_INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(154, 344);
    ctx.quadraticCurveTo(164, 246, 214, 236);
    ctx.lineTo(298, 236);
    ctx.quadraticCurveTo(348, 246, 358, 344);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hoodie collar & vermilion stripes
    ctx.fillStyle = STUDIO_RED;
    ctx.beginPath();
    ctx.moveTo(212, 238);
    ctx.quadraticCurveTo(256, 266, 300, 238);
    ctx.lineTo(288, 262);
    ctx.quadraticCurveTo(256, 282, 224, 262);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleeves cradling central heart
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(194, 314, 22, 16, -0.35, 0, Math.PI * 2);
    ctx.ellipse(318, 314, 22, 16, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawStudioMascotHead(ctx, 256, 190, 1.06, {
      accentColor: STUDIO_RED,
      hairStyle: 'bob',
      expression: 'happy',
      capBadge: 'hearts',
    });

    // Golden starburst sparks flanking cap
    drawFourPointStar(ctx, 134, 132, 17, 6.5, STUDIO_GOLD, STUDIO_INK, 2);
    drawFourPointStar(ctx, 378, 152, 12, 4.8, STUDIO_GOLD, STUDIO_INK, 1.8);
    drawClassicSuit(ctx, 'hearts', 376, 114, 22, STUDIO_RED);
  };

  drawHalfGirl();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  drawHalfGirl();
  ctx.restore();

  // Central iconic glossy vermilion heart held by both halves
  drawClassicSuit(ctx, 'hearts', 256, 358, 122, STUDIO_RED, false, STUDIO_INK, 4.5);
  // Crisp comic highlight on central heart
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(231, 336, 18, Math.PI * 1.08, Math.PI * 1.48);
  ctx.stroke();

  // Center golden sparkle accents
  drawFourPointStar(ctx, 180, 358, 14, 5.2, STUDIO_GOLD, STUDIO_INK, 2);
  drawFourPointStar(ctx, 332, 358, 14, 5.2, STUDIO_GOLD, STUDIO_INK, 2);

  ctx.restore();

  // Crisp inner court frame outline on top
  roundedRectPath(ctx, 88, 76, 336, 564, 24);
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function renderStudioPopSixSpades(ctx: CanvasRenderingContext2D): void {
  // 6 bold spades in crisp 2-column composition, with cozy mascot sitting at bottom center
  const pips: readonly [number, number, boolean][] = [
    [172, 166, false],
    [340, 166, false],
    [172, 334, false],
    [340, 334, false],
    [164, 514, true],
    [348, 514, true],
  ];

  for (const [x, y, flip] of pips) {
    drawClassicSuit(ctx, 'spades', x, y, 86, STUDIO_INK, flip);
  }

  // Cozy sitting cap-and-headphones mascot at bottom center (signature reference video detail!)
  ctx.save();
  ctx.translate(256, 566);

  // Soft warm golden cushion oval beneath mascot
  ctx.fillStyle = 'rgba(244, 190, 55, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 62, 82, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cozy seated hoodie torso
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 3.8;
  roundedRectPath(ctx, -40, 6, 80, 54, 24);
  ctx.fill();
  ctx.stroke();

  // Hoodie front pocket + mini spade emblem
  ctx.fillStyle = '#f6e7bd';
  roundedRectPath(ctx, -20, 28, 40, 22, 9);
  ctx.fill();
  ctx.stroke();
  drawClassicSuit(ctx, 'spades', 0, 39, 15, STUDIO_INK);

  // Cute sneakers kicked out sideways
  ctx.fillStyle = STUDIO_GOLD;
  ctx.beginPath();
  ctx.ellipse(-34, 58, 18, 10, -0.2, 0, Math.PI * 2);
  ctx.ellipse(34, 58, 18, 10, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  drawStudioMascotHead(ctx, 0, -24, 0.86, {
    accentColor: STUDIO_GOLD,
    hairStyle: 'short',
    expression: 'wink',
    capTilt: -0.06,
    capBadge: 'spades',
  });

  // Tiny cheerful sparkles flanking the seated mascot
  drawFourPointStar(ctx, -64, -44, 12, 4.5, STUDIO_GOLD, STUDIO_INK, 1.8);
  drawFourPointStar(ctx, 64, -30, 10, 4, STUDIO_GOLD, STUDIO_INK, 1.6);

  ctx.restore();
}

function renderStudioPopJoker(ctx: CanvasRenderingContext2D, isRed: boolean): void {
  const mainColor = isRed ? STUDIO_RED : STUDIO_INK;
  const suit: RegularSuit = isRed ? 'hearts' : 'spades';
  const accent = isRed ? STUDIO_GOLD : STUDIO_RED;

  // Inner studio frame
  roundedRectPath(ctx, 28, 28, 456, 660, 22);
  ctx.strokeStyle = '#e6d3a5';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Warm golden oval glow at the base (matching reference video Joker reveal)
  const baseGlow = ctx.createRadialGradient(256, 488, 18, 256, 488, 185);
  baseGlow.addColorStop(0, 'rgba(244, 190, 55, 0.72)');
  baseGlow.addColorStop(0.58, 'rgba(244, 190, 55, 0.28)');
  baseGlow.addColorStop(1, 'rgba(244, 190, 55, 0)');
  ctx.fillStyle = baseGlow;
  ctx.beginPath();
  ctx.ellipse(256, 492, 186, 118, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hand-lettered playful "JOKER" top-left & mirrored bottom-right
  const drawJokerText = () => {
    ctx.save();
    ctx.translate(64, 72);
    ctx.rotate(-0.08);
    ctx.font = '900 40px "Avenir Next", "SF Pro Rounded", system-ui, sans-serif';
    ctx.fillStyle = STUDIO_GOLD;
    ctx.fillText('JOKER', 3, 4);
    ctx.fillStyle = mainColor;
    ctx.fillText('JOKER', 0, 0);
    ctx.restore();
  };
  drawJokerText();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  drawJokerText();
  ctx.restore();

  // Giant central spade (or heart for red Joker)
  drawClassicSuit(ctx, suit, 256, 376, 308, mainColor, false, STUDIO_INK, 5);

  // Subtle highlight contour inside giant emblem
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 249, 236, 0.26)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(210, 340, 54, Math.PI * 1.15, Math.PI * 1.58);
  ctx.stroke();
  ctx.restore();

  // Cool cap-and-headphones mascot lounging playfully across the giant suit emblem
  ctx.save();
  ctx.translate(256, 366);
  ctx.rotate(-0.14);

  // Relaxed legs & chunky sneakers kicking out to the right
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(16, 42);
  ctx.quadraticCurveTo(72, 62, 114, 34);
  ctx.moveTo(2, 54);
  ctx.quadraticCurveTo(58, 92, 102, 78);
  ctx.stroke();

  // Sneakers
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(122, 30, 22, 13, -0.35, 0, Math.PI * 2);
  ctx.ellipse(112, 80, 22, 13, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Sneaker gold trim
  ctx.fillStyle = STUDIO_GOLD;
  ctx.beginPath();
  ctx.arc(124, 30, 5, 0, Math.PI * 2);
  ctx.arc(114, 80, 5, 0, Math.PI * 2);
  ctx.fill();

  // Oversized studio hoodie torso
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 4.2;
  roundedRectPath(ctx, -64, -6, 98, 74, 30);
  ctx.fill();
  ctx.stroke();

  // Bold stripe across hoodie
  ctx.fillStyle = STUDIO_GOLD;
  roundedRectPath(ctx, -56, 26, 82, 18, 8);
  ctx.fill();
  ctx.stroke();

  // Chill lounging arms behind head / propped on emblem
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-66, 26, 20, 14, 0.4, 0, Math.PI * 2);
  ctx.ellipse(42, 18, 22, 14, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mascot head leaning coolly to the left
  drawStudioMascotHead(ctx, -28, -56, 1.18, {
    accentColor: accent,
    hairStyle: 'short',
    expression: 'cool',
    capTilt: -0.1,
    capBadge: 'star',
  });

  ctx.restore();

  // Radiant golden yellow starburst sparks
  drawFourPointStar(ctx, 118, 232, 26, 9, STUDIO_GOLD, STUDIO_INK, 2.5);
  drawFourPointStar(ctx, 396, 224, 22, 8, STUDIO_GOLD, STUDIO_INK, 2.2);
  drawFourPointStar(ctx, 394, 514, 24, 8.5, STUDIO_GOLD, STUDIO_INK, 2.4);
  drawFourPointStar(ctx, 118, 536, 15, 5.5, accent, STUDIO_INK, 2);

  // Playful comic motion dashes
  ctx.strokeStyle = STUDIO_GOLD;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(372, 166);
  ctx.lineTo(392, 152);
  ctx.moveTo(112, 174);
  ctx.lineTo(132, 188);
  ctx.stroke();
}

function renderStudioPopCourt(
  ctx: CanvasRenderingContext2D,
  rank: 'J' | 'Q' | 'K',
  suit: RegularSuit,
  isRed: boolean,
): void {
  const mainColor = isRed ? STUDIO_RED : STUDIO_INK;
  const secondary = isRed ? STUDIO_GOLD : '#3a7bd5';

  ctx.save();
  roundedRectPath(ctx, 88, 76, 336, 564, 24);
  ctx.fillStyle = '#fffdf5';
  ctx.fill();

  ctx.save();
  roundedRectPath(ctx, 90, 78, 332, 560, 22);
  ctx.clip();

  // Soft studio-pop circular golden backdrop arc
  ctx.fillStyle = 'rgba(244, 190, 55, 0.22)';
  ctx.beginPath();
  ctx.arc(256, 358, 134, 0, Math.PI * 2);
  ctx.fill();

  // Diagonal banner ribbon dividing top & bottom portraits
  ctx.fillStyle = STUDIO_GOLD;
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(80, 386);
  ctx.lineTo(432, 330);
  ctx.lineTo(432, 358);
  ctx.lineTo(80, 414);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const drawHalfCharacter = () => {
    // Streetwear jacket / hoodie
    ctx.fillStyle = rank === 'K' ? mainColor : '#fff4d6';
    ctx.strokeStyle = STUDIO_INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(156, 344);
    ctx.quadraticCurveTo(166, 246, 212, 236);
    ctx.lineTo(300, 236);
    ctx.quadraticCurveTo(346, 246, 356, 344);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Jacket lapel / collar detail
    ctx.fillStyle = rank === 'K' ? STUDIO_GOLD : secondary;
    ctx.beginPath();
    ctx.moveTo(216, 236);
    ctx.lineTo(256, 294);
    ctx.lineTo(296, 236);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Prop staff / suit badge on right side
    ctx.strokeStyle = STUDIO_INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(346, 316);
    ctx.lineTo(356, 174);
    ctx.stroke();
    ctx.fillStyle = STUDIO_GOLD;
    ctx.strokeStyle = STUDIO_INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(357, 162, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawClassicSuit(ctx, suit, 357, 162, 24, mainColor);

    // Character head
    drawStudioMascotHead(ctx, 246, 190, 1.02, {
      accentColor: isRed ? STUDIO_RED : STUDIO_GOLD,
      hairStyle: rank === 'Q' ? 'bob' : rank === 'K' ? 'king' : 'short',
      expression: rank === 'K' ? 'cool' : rank === 'J' ? 'wink' : 'happy',
      crown: rank === 'K' || rank === 'Q',
      backwardsCap: rank === 'J',
      capBadge: suit,
    });

    // Sparkle & floating suit motif
    drawFourPointStar(ctx, 134, 130, 14, 5.2, STUDIO_GOLD, STUDIO_INK, 2);
    drawClassicSuit(ctx, suit, 134, 184, 28, mainColor);
  };

  drawHalfCharacter();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  drawHalfCharacter();
  ctx.restore();

  // Center medallion linking both heads
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(256, 358, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawClassicSuit(ctx, suit, 256, 358, 42, mainColor);

  ctx.restore();

  roundedRectPath(ctx, 88, 76, 336, 564, 24);
  ctx.strokeStyle = STUDIO_INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function renderStudioPopFace(ctx: CanvasRenderingContext2D, card: CardSpec): void {
  // Warm cream card stock bleed to edge
  ctx.fillStyle = STUDIO_CREAM;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);

  // Delicate warm vignette
  const vig = ctx.createRadialGradient(256, 358, 120, 256, 358, 450);
  vig.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
  vig.addColorStop(1, 'rgba(222, 198, 148, 0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);

  overlayPaperGrain(ctx, false);

  // Subtle warm inner border
  roundedRectPath(ctx, 18, 18, CARD_TEX_WIDTH - 36, CARD_TEX_HEIGHT - 36, 24);
  ctx.strokeStyle = 'rgba(209, 185, 136, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (isJoker(card)) {
    renderStudioPopJoker(ctx, card.isRed);
    return;
  }

  const suit = card.suit as RegularSuit;
  const color = card.isRed ? STUDIO_RED : STUDIO_INK;
  drawStudioPopCornerIndices(ctx, card.rank, suit, color);

  if (card.id === 'Q_hearts') {
    renderStudioPopQueenHearts(ctx);
    return;
  }
  if (card.id === '6_spades') {
    renderStudioPopSixSpades(ctx);
    return;
  }
  if (isCourtRank(card.rank)) {
    renderStudioPopCourt(ctx, card.rank, suit, card.isRed);
    return;
  }

  if (card.rank === 'A') {
    // Bold studio-pop Ace with warm golden halo & sparkles
    const halo = ctx.createRadialGradient(256, 358, 22, 256, 358, 152);
    halo.addColorStop(0, 'rgba(244, 190, 55, 0.34)');
    halo.addColorStop(1, 'rgba(244, 190, 55, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(256, 358, 152, 0, Math.PI * 2);
    ctx.fill();

    if (suit === 'spades') {
      // Signature Studio Pop Ace of Spades badge
      ctx.strokeStyle = STUDIO_GOLD;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(256, 358, 128, 0, Math.PI * 2);
      ctx.stroke();
      drawClassicSuit(ctx, 'spades', 256, 352, 186, STUDIO_INK, false, STUDIO_GOLD, 3);
      drawFourPointStar(ctx, 256, 344, 24, 9, STUDIO_GOLD, STUDIO_INK, 2);
      // Decorative studio label
      ctx.fillStyle = STUDIO_INK;
      ctx.font = '800 18px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STUDIO POP EDITION', 256, 526);
    } else {
      drawClassicSuit(ctx, suit, 256, 358, 174, color, false, STUDIO_INK, 3.5);
    }
    drawFourPointStar(ctx, 156, 248, 16, 6, STUDIO_GOLD, STUDIO_INK, 1.8);
    drawFourPointStar(ctx, 358, 464, 14, 5.2, STUDIO_GOLD, STUDIO_INK, 1.8);
    return;
  }

  // Standard pip layout for 2..10
  const layout = PIP_LAYOUTS[card.rank] ?? [];
  const pipSize = card.rank === '10' || card.rank === '9' ? 74 : 84;
  for (const slot of layout) {
    const px = 256 + slot.nx * 142;
    const py = 358 + slot.ny * 228;
    drawClassicSuit(ctx, suit, px, py, pipSize, color, Boolean(slot.flip));
  }
}

// ============================================================================
// STYLE 2: CLASSIC HERITAGE (Victorian Casino)
// ============================================================================

const HERITAGE_IVORY = '#fbf6ea';
const HERITAGE_GOLD = '#c59b45';
const HERITAGE_CRIMSON = '#a81f24';
const HERITAGE_INK = '#1a1917';
const HERITAGE_NAVY = '#1e3252';

function drawHeritageCornerIndices(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: RegularSuit,
  color: string,
): void {
  const drawOne = () => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = rank === '10' ? 42 : 46;
    ctx.font = `700 ${fontSize}px "Georgia", "Times New Roman", "Didot", serif`;
    if (rank === '10') {
      ctx.save();
      ctx.translate(48, 62);
      ctx.scale(0.8, 1);
      ctx.fillText('10', 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(rank, 48, 62);
    }
    drawClassicSuit(ctx, suit, 48, 108, 28, color);
    ctx.restore();
  };

  drawOne();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  drawOne();
  ctx.restore();
}

function drawHeritageCourt(
  ctx: CanvasRenderingContext2D,
  rank: 'J' | 'Q' | 'K',
  suit: RegularSuit,
  isRed: boolean,
): void {
  const mainColor = isRed ? HERITAGE_CRIMSON : HERITAGE_INK;
  const robePrimary = isRed ? HERITAGE_CRIMSON : HERITAGE_NAVY;
  const robeSecondary = isRed ? HERITAGE_NAVY : HERITAGE_CRIMSON;

  ctx.save();
  roundedRectPath(ctx, 90, 80, 332, 556, 8);
  ctx.fillStyle = '#fcf8ed';
  ctx.fill();

  ctx.save();
  roundedRectPath(ctx, 92, 82, 328, 552, 6);
  ctx.clip();

  // Subtle heritage diamond lattice wallpaper
  ctx.strokeStyle = 'rgba(197, 155, 69, 0.22)';
  ctx.lineWidth = 1.2;
  for (let y = 60; y < 660; y += 26) {
    for (let x = 70; x < 440; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, y - 13);
      ctx.lineTo(x + 13, y);
      ctx.lineTo(x, y + 13);
      ctx.lineTo(x - 13, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const drawRoyalHalf = () => {
    // Ornate royal tunic with geometric heraldic sash
    ctx.fillStyle = robePrimary;
    ctx.strokeStyle = HERITAGE_INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(124, 358);
    ctx.lineTo(144, 240);
    ctx.quadraticCurveTo(256, 214, 368, 240);
    ctx.lineTo(388, 358);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central gold heraldic panel
    ctx.fillStyle = HERITAGE_GOLD;
    ctx.beginPath();
    ctx.moveTo(212, 232);
    ctx.lineTo(300, 232);
    ctx.lineTo(324, 358);
    ctx.lineTo(188, 358);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Diamond brocade trim
    ctx.fillStyle = robeSecondary;
    for (let i = 0; i < 3; i++) {
      const cy = 264 + i * 32;
      ctx.beginPath();
      ctx.moveTo(256, cy - 11);
      ctx.lineTo(270, cy);
      ctx.lineTo(256, cy + 11);
      ctx.lineTo(242, cy);
      ctx.closePath();
      ctx.fill();
    }

    // White ruffled Elizabethan collar
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = HERITAGE_INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(256, 234, 46, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Regal hair / curls
    ctx.fillStyle = rank === 'Q' ? '#6d4425' : '#3a2a1e';
    ctx.beginPath();
    ctx.arc(224, 196, 18, 0, Math.PI * 2);
    ctx.arc(288, 196, 18, 0, Math.PI * 2);
    ctx.arc(222, 216, 14, 0, Math.PI * 2);
    ctx.arc(290, 216, 14, 0, Math.PI * 2);
    ctx.fill();

    // Classical face
    ctx.fillStyle = '#f8e6ce';
    ctx.strokeStyle = HERITAGE_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(256, 192, 31, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Classical features (brows, eyes, nose, regal expression)
    ctx.strokeStyle = HERITAGE_INK;
    ctx.fillStyle = HERITAGE_INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(244, 186, 2.7, 0, Math.PI * 2);
    ctx.arc(268, 186, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(237, 179);
    ctx.quadraticCurveTo(244, 176, 251, 179);
    ctx.moveTo(261, 179);
    ctx.quadraticCurveTo(268, 176, 275, 179);
    ctx.moveTo(256, 186);
    ctx.lineTo(254, 199);
    ctx.lineTo(259, 200);
    ctx.stroke();

    if (rank === 'K') {
      // Royal beard & mustache
      ctx.fillStyle = '#3a2a1e';
      ctx.beginPath();
      ctx.moveTo(228, 204);
      ctx.quadraticCurveTo(256, 236, 284, 204);
      ctx.quadraticCurveTo(256, 218, 228, 204);
      ctx.fill();
    } else {
      ctx.strokeStyle = HERITAGE_CRIMSON;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(248, 209);
      ctx.quadraticCurveTo(256, 213, 264, 209);
      ctx.stroke();
    }

    // Ornate golden royal crown (5-point for K, 3-point tiara for Q, plumed cap for J)
    ctx.fillStyle = HERITAGE_GOLD;
    ctx.strokeStyle = HERITAGE_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (rank === 'K') {
      ctx.moveTo(216, 164);
      ctx.lineTo(208, 126);
      ctx.lineTo(232, 144);
      ctx.lineTo(256, 114);
      ctx.lineTo(280, 144);
      ctx.lineTo(304, 126);
      ctx.lineTo(296, 164);
    } else if (rank === 'Q') {
      ctx.moveTo(222, 164);
      ctx.lineTo(216, 134);
      ctx.lineTo(240, 148);
      ctx.lineTo(256, 120);
      ctx.lineTo(272, 148);
      ctx.lineTo(296, 134);
      ctx.lineTo(290, 164);
    } else {
      // Feathered Renaissance beret for Jack
      ctx.moveTo(218, 164);
      ctx.quadraticCurveTo(208, 132, 256, 132);
      ctx.quadraticCurveTo(304, 132, 294, 164);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown jewels
    ctx.fillStyle = HERITAGE_CRIMSON;
    ctx.beginPath();
    ctx.arc(256, 152, 4.2, 0, Math.PI * 2);
    ctx.arc(236, 154, 3.2, 0, Math.PI * 2);
    ctx.arc(276, 154, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Held royal prop (sword/scepter for K/J, Victorian rose for Q)
    ctx.save();
    if (rank === 'Q') {
      ctx.strokeStyle = '#33663a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(350, 294);
      ctx.lineTo(366, 206);
      ctx.stroke();
      ctx.fillStyle = HERITAGE_CRIMSON;
      ctx.strokeStyle = HERITAGE_INK;
      ctx.lineWidth = 2;
      for (let p = 0; p < 5; p++) {
        const a = (p * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(368 + Math.cos(a) * 9, 196 + Math.sin(a) * 9, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = HERITAGE_GOLD;
      ctx.beginPath();
      ctx.arc(368, 196, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Ceremonial gilded sword / halberd
      ctx.strokeStyle = HERITAGE_GOLD;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(362, 316);
      ctx.lineTo(362, 132);
      ctx.stroke();
      ctx.strokeStyle = HERITAGE_INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(359, 132, 6, 184);
      // Crossguard
      ctx.fillStyle = HERITAGE_GOLD;
      roundedRectPath(ctx, 342, 260, 40, 10, 4);
      ctx.fill();
      ctx.stroke();
      // Spearhead tip
      ctx.fillStyle = '#e5dcc7';
      ctx.beginPath();
      ctx.moveTo(362, 108);
      ctx.lineTo(374, 142);
      ctx.lineTo(350, 142);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Inner corner suit emblem
    drawClassicSuit(ctx, suit, 132, 124, 34, mainColor);
  };

  drawRoyalHalf();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  drawRoyalHalf();
  ctx.restore();

  // Horizontal gilded split divider bar
  ctx.fillStyle = HERITAGE_GOLD;
  ctx.fillRect(90, 352, 332, 12);
  ctx.strokeStyle = HERITAGE_INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(90, 352, 332, 12);

  // Center filigree diamond clasp
  ctx.fillStyle = mainColor;
  ctx.beginPath();
  ctx.moveTo(256, 334);
  ctx.lineTo(286, 358);
  ctx.lineTo(256, 382);
  ctx.lineTo(226, 358);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = HERITAGE_GOLD;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();

  // Double gold & crimson court box border
  roundedRectPath(ctx, 90, 80, 332, 556, 8);
  ctx.strokeStyle = HERITAGE_GOLD;
  ctx.lineWidth = 4;
  ctx.stroke();
  roundedRectPath(ctx, 96, 86, 320, 544, 5);
  ctx.strokeStyle = mainColor;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function renderHeritageJoker(ctx: CanvasRenderingContext2D, isRed: boolean): void {
  const accent = isRed ? HERITAGE_CRIMSON : HERITAGE_INK;
  const secondary = isRed ? HERITAGE_GOLD : HERITAGE_CRIMSON;

  // Ornate Victorian double frame
  roundedRectPath(ctx, 36, 36, 440, 644, 16);
  ctx.strokeStyle = HERITAGE_GOLD;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  roundedRectPath(ctx, 46, 46, 420, 624, 12);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top & bottom serif JOKER banners
  const drawBanner = (y: number) => {
    ctx.save();
    ctx.fillStyle = accent;
    roundedRectPath(ctx, 136, y - 22, 240, 44, 6);
    ctx.fill();
    ctx.strokeStyle = HERITAGE_GOLD;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = HERITAGE_IVORY;
    ctx.font = '700 26px "Georgia", "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('J O K E R', 256, y + 1);
    ctx.restore();
  };
  drawBanner(94);
  drawBanner(622);

  // Central ornate oval medallion
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(256, 358, 152, 206, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f6ecd4';
  ctx.fill();
  ctx.strokeStyle = HERITAGE_GOLD;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(256, 358, 142, 196, 0, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Vintage jester harlequin motley shoulders
  ctx.fillStyle = accent;
  ctx.strokeStyle = HERITAGE_INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(164, 494);
  ctx.quadraticCurveTo(256, 540, 348, 494);
  ctx.lineTo(324, 404);
  ctx.lineTo(188, 404);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pointed jester collar with bells
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(176, 396);
  ctx.lineTo(206, 446);
  ctx.lineTo(232, 406);
  ctx.lineTo(256, 456);
  ctx.lineTo(280, 406);
  ctx.lineTo(306, 446);
  ctx.lineTo(336, 396);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const [bx, by] of [
    [206, 452],
    [256, 462],
    [306, 452],
  ]) {
    ctx.fillStyle = HERITAGE_GOLD;
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Jester face
  ctx.fillStyle = '#fff5e4';
  ctx.beginPath();
  ctx.ellipse(256, 352, 42, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mischievous smile & eyes
  ctx.fillStyle = HERITAGE_INK;
  ctx.beginPath();
  ctx.arc(240, 344, 4, 0, Math.PI * 2);
  ctx.arc(272, 344, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = HERITAGE_CRIMSON;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 358, 18, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Three-pronged Victorian jester cap with golden bells
  ctx.strokeStyle = HERITAGE_INK;
  ctx.lineWidth = 2.6;
  // Left prong
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(222, 320);
  ctx.quadraticCurveTo(166, 252, 134, 294);
  ctx.quadraticCurveTo(180, 292, 232, 310);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Right prong
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(290, 320);
  ctx.quadraticCurveTo(346, 252, 378, 294);
  ctx.quadraticCurveTo(332, 292, 280, 310);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Center prong
  ctx.fillStyle = HERITAGE_GOLD;
  ctx.beginPath();
  ctx.moveTo(234, 312);
  ctx.quadraticCurveTo(256, 206, 298, 232);
  ctx.quadraticCurveTo(268, 258, 278, 312);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden jester bells
  for (const [bx, by] of [
    [134, 296],
    [378, 296],
    [298, 234],
  ]) {
    ctx.fillStyle = HERITAGE_GOLD;
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Four corner miniature suits
  drawClassicSuit(ctx, 'spades', 80, 94, 24, HERITAGE_INK);
  drawClassicSuit(ctx, 'hearts', 432, 94, 24, HERITAGE_CRIMSON);
  drawClassicSuit(ctx, 'diamonds', 80, 622, 24, HERITAGE_CRIMSON);
  drawClassicSuit(ctx, 'clubs', 432, 622, 24, HERITAGE_INK);
}

function renderClassicHeritageFace(ctx: CanvasRenderingContext2D, card: CardSpec): void {
  ctx.fillStyle = HERITAGE_IVORY;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);

  const parchment = ctx.createRadialGradient(256, 358, 80, 256, 358, 440);
  parchment.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
  parchment.addColorStop(1, 'rgba(197, 166, 108, 0.2)');
  ctx.fillStyle = parchment;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);

  overlayPaperGrain(ctx, false);

  // Fine inner gold & crimson hairline border frame
  roundedRectPath(ctx, 20, 20, CARD_TEX_WIDTH - 40, CARD_TEX_HEIGHT - 40, 20);
  ctx.strokeStyle = HERITAGE_GOLD;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  roundedRectPath(ctx, 25, 25, CARD_TEX_WIDTH - 50, CARD_TEX_HEIGHT - 50, 17);
  ctx.strokeStyle = 'rgba(168, 31, 36, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (isJoker(card)) {
    renderHeritageJoker(ctx, card.isRed);
    return;
  }

  const suit = card.suit as RegularSuit;
  const color = card.isRed ? HERITAGE_CRIMSON : HERITAGE_INK;
  drawHeritageCornerIndices(ctx, card.rank, suit, color);

  if (isCourtRank(card.rank)) {
    drawHeritageCourt(ctx, card.rank, suit, card.isRed);
    return;
  }

  if (card.rank === 'A') {
    if (suit === 'spades') {
      // Ornate Victorian Ace of Spades filigree medallion
      ctx.save();
      ctx.strokeStyle = HERITAGE_GOLD;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(256, 358, 134, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(256, 358, 124, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      drawClassicSuit(ctx, 'spades', 256, 356, 194, HERITAGE_INK, false, HERITAGE_GOLD, 3);
      // Inner gilded filigree diamond
      ctx.strokeStyle = HERITAGE_GOLD;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(256, 314);
      ctx.lineTo(286, 356);
      ctx.lineTo(256, 398);
      ctx.lineTo(226, 356);
      ctx.closePath();
      ctx.stroke();
      drawFourPointStar(ctx, 256, 356, 18, 6.5, HERITAGE_GOLD);

      ctx.fillStyle = HERITAGE_INK;
      ctx.font = 'italic 600 17px "Georgia", serif';
      ctx.textAlign = 'center';
      ctx.fillText('ROYAL HERITAGE • NO. 54', 256, 530);
      ctx.restore();
    } else {
      ctx.strokeStyle = 'rgba(197, 155, 69, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(256, 358, 108, 0, Math.PI * 2);
      ctx.stroke();
      drawClassicSuit(ctx, suit, 256, 358, 156, color, false, HERITAGE_GOLD, 2);
    }
    return;
  }

  const layout = PIP_LAYOUTS[card.rank] ?? [];
  const pipSize = card.rank === '10' || card.rank === '9' ? 68 : 78;
  for (const slot of layout) {
    const px = 256 + slot.nx * 136;
    const py = 358 + slot.ny * 224;
    drawClassicSuit(ctx, suit, px, py, pipSize, color, Boolean(slot.flip));
  }
}

// ============================================================================
// STYLE 3: OBSIDIAN GOLD (Luxury Black & Champagne Gold Art Deco)
// ============================================================================

const OBSIDIAN_BG = '#14151c';
const OBSIDIAN_GOLD = '#e6c278';
const OBSIDIAN_GOLD_LIGHT = '#f7e1aa';
const OBSIDIAN_GOLD_DEEP = '#a67f36';
const OBSIDIAN_RED = '#e05246';

function createGoldGradient(ctx: CanvasRenderingContext2D, y0: number, y1: number): CanvasGradient {
  const g = ctx.createLinearGradient(120, y0, 392, y1);
  g.addColorStop(0, OBSIDIAN_GOLD_LIGHT);
  g.addColorStop(0.5, OBSIDIAN_GOLD);
  g.addColorStop(1, OBSIDIAN_GOLD_DEEP);
  return g;
}

function createVermilionGoldGradient(
  ctx: CanvasRenderingContext2D,
  y0: number,
  y1: number,
): CanvasGradient {
  const g = ctx.createLinearGradient(120, y0, 392, y1);
  g.addColorStop(0, '#f78774');
  g.addColorStop(0.5, OBSIDIAN_RED);
  g.addColorStop(1, '#9f2a22');
  return g;
}

function drawDecoCornerOrnaments(ctx: CanvasRenderingContext2D): void {
  const drawOneCorner = () => {
    ctx.save();
    ctx.strokeStyle = OBSIDIAN_GOLD;
    ctx.lineWidth = 1.6;
    // Stepped Art Deco corner bracket
    ctx.beginPath();
    ctx.moveTo(22, 86);
    ctx.lineTo(22, 34);
    ctx.lineTo(34, 22);
    ctx.lineTo(86, 22);
    ctx.stroke();

    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(30, 74);
    ctx.lineTo(30, 40);
    ctx.lineTo(40, 30);
    ctx.lineTo(74, 30);
    ctx.stroke();
    ctx.restore();
  };

  drawOneCorner();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, 0);
  ctx.scale(-1, 1);
  drawOneCorner();
  ctx.restore();

  ctx.save();
  ctx.translate(0, CARD_TEX_HEIGHT);
  ctx.scale(1, -1);
  drawOneCorner();
  ctx.restore();

  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.scale(-1, -1);
  drawOneCorner();
  ctx.restore();
}

function drawObsidianCornerIndices(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: RegularSuit,
  isRed: boolean,
): void {
  const fill = isRed ? OBSIDIAN_RED : OBSIDIAN_GOLD;
  const drawOne = () => {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = rank === '10' ? 40 : 45;
    ctx.font = `600 ${fontSize}px "Optima", "Futura", "Didot", sans-serif`;
    if (rank === '10') {
      ctx.save();
      ctx.translate(52, 66);
      ctx.scale(0.82, 1);
      ctx.fillText('10', 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(rank, 52, 66);
    }
    drawClassicSuit(ctx, suit, 52, 112, 27, fill, false, OBSIDIAN_GOLD_LIGHT, 0.9);
    ctx.restore();
  };

  drawOne();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  drawOne();
  ctx.restore();
}

function drawObsidianCourt(
  ctx: CanvasRenderingContext2D,
  rank: 'J' | 'Q' | 'K',
  suit: RegularSuit,
  isRed: boolean,
): void {
  const suitGrad = isRed
    ? createVermilionGoldGradient(ctx, 100, 600)
    : createGoldGradient(ctx, 100, 600);
  const accentStroke = isRed ? OBSIDIAN_RED : OBSIDIAN_GOLD;

  ctx.save();
  roundedRectPath(ctx, 92, 82, 328, 552, 10);
  ctx.fillStyle = '#181a24';
  ctx.fill();

  ctx.save();
  roundedRectPath(ctx, 94, 84, 324, 548, 8);
  ctx.clip();

  // Art Deco vertical fluted columns along sides
  ctx.strokeStyle = 'rgba(230, 194, 120, 0.24)';
  ctx.lineWidth = 1.5;
  for (const x of [106, 114, 398, 406]) {
    ctx.beginPath();
    ctx.moveTo(x, 84);
    ctx.lineTo(x, 632);
    ctx.stroke();
  }

  const drawDecoHalf = () => {
    // Stepped sunburst halo behind head
    ctx.save();
    ctx.translate(256, 192);
    for (let i = -5; i <= 5; i++) {
      const ang = (i * Math.PI) / 12 - Math.PI / 2;
      ctx.strokeStyle = 'rgba(230, 194, 120, 0.35)';
      ctx.lineWidth = i % 2 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 42, Math.sin(ang) * 42);
      ctx.lineTo(Math.cos(ang) * 108, Math.sin(ang) * 108);
      ctx.stroke();
    }
    ctx.restore();

    // Geometric Art Deco chevron robe
    ctx.fillStyle = isRed ? '#2c181d' : '#1e2130';
    ctx.strokeStyle = OBSIDIAN_GOLD;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(132, 358);
    ctx.lineTo(174, 240);
    ctx.lineTo(256, 224);
    ctx.lineTo(338, 240);
    ctx.lineTo(380, 358);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layered metallic Deco chevrons
    for (let k = 0; k < 3; k++) {
      const y = 256 + k * 28;
      ctx.strokeStyle = k === 1 ? accentStroke : OBSIDIAN_GOLD;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(186 - k * 14, y);
      ctx.lineTo(256, y + 32);
      ctx.lineTo(326 + k * 14, y);
      ctx.stroke();
    }

    // Faceted geometric portrait mask
    ctx.fillStyle = '#242736';
    ctx.strokeStyle = OBSIDIAN_GOLD;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(256, 152);
    ctx.lineTo(286, 174);
    ctx.lineTo(280, 212);
    ctx.lineTo(256, 228);
    ctx.lineTo(232, 212);
    ctx.lineTo(226, 174);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stylized Deco eyes & nose line
    ctx.strokeStyle = OBSIDIAN_GOLD_LIGHT;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(238, 186);
    ctx.lineTo(249, 186);
    ctx.moveTo(263, 186);
    ctx.lineTo(274, 186);
    ctx.moveTo(256, 182);
    ctx.lineTo(256, 204);
    ctx.stroke();

    // Geometric Art Deco crown / tiara / crest
    ctx.fillStyle = createGoldGradient(ctx, 112, 162);
    ctx.strokeStyle = OBSIDIAN_BG;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (rank === 'K') {
      ctx.moveTo(220, 162);
      ctx.lineTo(214, 128);
      ctx.lineTo(236, 142);
      ctx.lineTo(256, 108);
      ctx.lineTo(276, 142);
      ctx.lineTo(298, 128);
      ctx.lineTo(292, 162);
    } else if (rank === 'Q') {
      ctx.moveTo(224, 162);
      ctx.lineTo(234, 134);
      ctx.lineTo(256, 112);
      ctx.lineTo(278, 134);
      ctx.lineTo(288, 162);
    } else {
      ctx.moveTo(224, 162);
      ctx.lineTo(256, 126);
      ctx.lineTo(288, 162);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Corner suit diamond badge
    drawClassicSuit(ctx, suit, 142, 126, 30, suitGrad, false, OBSIDIAN_GOLD_LIGHT, 1);
    drawFourPointStar(ctx, 370, 126, 12, 4, OBSIDIAN_GOLD);
  };

  drawDecoHalf();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  drawDecoHalf();
  ctx.restore();

  // Center gilded diamond emblem dividing court
  ctx.fillStyle = OBSIDIAN_BG;
  ctx.strokeStyle = OBSIDIAN_GOLD;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(256, 318);
  ctx.lineTo(298, 358);
  ctx.lineTo(256, 398);
  ctx.lineTo(214, 358);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawClassicSuit(ctx, suit, 256, 358, 36, suitGrad);

  ctx.restore();

  // Gilded double court frame
  roundedRectPath(ctx, 92, 82, 328, 552, 10);
  ctx.strokeStyle = OBSIDIAN_GOLD;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  roundedRectPath(ctx, 98, 88, 316, 540, 7);
  ctx.strokeStyle = 'rgba(230, 194, 120, 0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function renderObsidianJoker(ctx: CanvasRenderingContext2D, isRed: boolean): void {
  const accent = isRed ? OBSIDIAN_RED : OBSIDIAN_GOLD;
  const goldGrad = createGoldGradient(ctx, 140, 580);

  // Vertical spaced JOKER typography on left and right margins
  ctx.save();
  ctx.fillStyle = accent;
  ctx.font = '600 22px "Optima", "Futura", sans-serif';
  ctx.textAlign = 'center';
  const letters = ['J', 'O', 'K', 'E', 'R'];
  letters.forEach((ch, idx) => {
    ctx.fillText(ch, 58, 120 + idx * 30);
    ctx.fillText(ch, CARD_TEX_WIDTH - 58, CARD_TEX_HEIGHT - 120 - idx * 30);
  });
  ctx.restore();

  // Celestial astrolabe rings
  ctx.save();
  ctx.translate(256, 358);

  // Radiating 16-ray Art Deco golden starburst
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8;
    const len = i % 2 === 0 ? 186 : 134;
    ctx.strokeStyle = i % 2 === 0 ? OBSIDIAN_GOLD : 'rgba(230, 194, 120, 0.45)';
    ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 44, Math.sin(angle) * 44);
    ctx.lineTo(Math.cos(angle) * len, Math.sin(angle) * len);
    ctx.stroke();
  }

  // Concentric orbital rings
  ctx.strokeStyle = OBSIDIAN_GOLD;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 146, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.stroke();

  // Top & bottom symmetrical crescent moons
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(0, dir * 188);
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = OBSIDIAN_BG;
    ctx.beginPath();
    ctx.arc(0, -dir * 9, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Center celestial diamond & star mask
  ctx.fillStyle = '#181a24';
  ctx.strokeStyle = OBSIDIAN_GOLD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.lineTo(74, 0);
  ctx.lineTo(0, 96);
  ctx.lineTo(-74, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawFourPointStar(ctx, 0, 0, 56, 18, accent, OBSIDIAN_GOLD_LIGHT, 2);
  drawFourPointStar(ctx, 0, 0, 22, 9, OBSIDIAN_BG);

  ctx.restore();
}

function renderObsidianGoldFace(ctx: CanvasRenderingContext2D, card: CardSpec): void {
  // Deep matte obsidian radial sheen
  const bg = ctx.createRadialGradient(256, 330, 30, 256, 358, 460);
  bg.addColorStop(0, '#222533');
  bg.addColorStop(0.58, OBSIDIAN_BG);
  bg.addColorStop(1, '#0c0d12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);

  overlayPaperGrain(ctx, true);

  // Gilded double-line frame
  roundedRectPath(ctx, 20, 20, CARD_TEX_WIDTH - 40, CARD_TEX_HEIGHT - 40, 20);
  ctx.strokeStyle = OBSIDIAN_GOLD;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  roundedRectPath(ctx, 28, 28, CARD_TEX_WIDTH - 56, CARD_TEX_HEIGHT - 56, 15);
  ctx.strokeStyle = 'rgba(230, 194, 120, 0.36)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawDecoCornerOrnaments(ctx);

  if (isJoker(card)) {
    renderObsidianJoker(ctx, card.isRed);
    return;
  }

  const suit = card.suit as RegularSuit;
  drawObsidianCornerIndices(ctx, card.rank, suit, card.isRed);

  if (isCourtRank(card.rank)) {
    drawObsidianCourt(ctx, card.rank, suit, card.isRed);
    return;
  }

  const pipFill = card.isRed
    ? createVermilionGoldGradient(ctx, 120, 600)
    : createGoldGradient(ctx, 120, 600);

  if (card.rank === 'A') {
    // Art Deco sunburst mandala behind central Ace
    ctx.save();
    ctx.translate(256, 358);
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI) / 6;
      ctx.strokeStyle = 'rgba(230, 194, 120, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 48, Math.sin(ang) * 48);
      ctx.lineTo(Math.cos(ang) * 144, Math.sin(ang) * 144);
      ctx.stroke();
    }
    ctx.strokeStyle = OBSIDIAN_GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -148);
    ctx.lineTo(116, 0);
    ctx.lineTo(0, 148);
    ctx.lineTo(-116, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    drawClassicSuit(ctx, suit, 256, 358, 168, pipFill, false, OBSIDIAN_GOLD_LIGHT, 2.2);
    return;
  }

  const layout = PIP_LAYOUTS[card.rank] ?? [];
  const pipSize = card.rank === '10' || card.rank === '9' ? 68 : 78;
  for (const slot of layout) {
    const px = 256 + slot.nx * 136;
    const py = 358 + slot.ny * 224;
    drawClassicSuit(
      ctx,
      suit,
      px,
      py,
      pipSize,
      pipFill,
      Boolean(slot.flip),
      OBSIDIAN_GOLD_LIGHT,
      1.1,
    );
  }
}

// ============================================================================
// STYLE 4: SWISS MINIMAL (Modern Bauhaus / Swiss Graphic Design)
// ============================================================================

const SWISS_WHITE = '#f7f6f2';
const SWISS_BLACK = '#171717';
const SWISS_RED = '#d83a2e';
const SWISS_YELLOW = '#e8b828';
const SWISS_BLUE = '#2255a4';
const SWISS_RULE = '#d6d2c7';

function drawSwissCornerIndices(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: RegularSuit,
  color: string,
): void {
  const drawOne = () => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const fontSize = rank === '10' ? 40 : 44;
    ctx.font = `800 ${fontSize}px "Helvetica Neue", "Inter", Arial, sans-serif`;
    ctx.fillText(rank, 34, 34);
    drawBauhausSuit(ctx, suit, 52, 102, 26, color);
    ctx.restore();
  };

  drawOne();
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  drawOne();
  ctx.restore();
}

function renderSwissCourt(
  ctx: CanvasRenderingContext2D,
  rank: 'J' | 'Q' | 'K',
  suit: RegularSuit,
  isRed: boolean,
): void {
  const primary = isRed ? SWISS_RED : SWISS_BLACK;
  const secondary = isRed ? SWISS_YELLOW : SWISS_BLUE;

  ctx.save();
  // Clean Bauhaus poster panel
  ctx.fillStyle = '#efede5';
  ctx.fillRect(102, 108, 308, 500);
  ctx.strokeStyle = SWISS_BLACK;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(102, 108, 308, 500);

  ctx.save();
  ctx.beginPath();
  ctx.rect(102, 108, 308, 500);
  ctx.clip();

  // Swiss modernist color blocks
  ctx.fillStyle = secondary;
  ctx.fillRect(102, 108, 154, 250);
  ctx.fillStyle = primary;
  ctx.fillRect(256, 358, 154, 250);

  // Interlocking Bauhaus geometric arcs
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(256, 232, 92, 0, Math.PI);
  ctx.fill();

  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.arc(256, 484, 92, Math.PI, Math.PI * 2);
  ctx.fill();

  // Giant stark Swiss typography overlapping geometric composition
  ctx.fillStyle = SWISS_WHITE;
  ctx.font = '900 184px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rank, 256, 246);

  ctx.save();
  ctx.translate(256, 470);
  ctx.rotate(Math.PI);
  ctx.fillStyle = SWISS_WHITE;
  ctx.fillText(rank, 0, 0);
  ctx.restore();

  // Crisp Bauhaus horizontal bar + geometric crown pips
  ctx.fillStyle = SWISS_BLACK;
  ctx.fillRect(102, 344, 308, 28);
  ctx.fillStyle = SWISS_WHITE;
  ctx.font = '700 13px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const title = rank === 'K' ? 'KING / 13' : rank === 'Q' ? 'QUEEN / 12' : 'JACK / 11';
  ctx.fillText(`${title}  •  ${suit.toUpperCase()}`, 256, 358);

  // Geometric suit stamps
  drawBauhausSuit(ctx, suit, 336, 174, 54, primary);
  drawBauhausSuit(ctx, suit, 176, 542, 54, secondary, true);

  ctx.restore();
  ctx.restore();
}

function renderSwissJoker(ctx: CanvasRenderingContext2D, isRed: boolean): void {
  const accent = isRed ? SWISS_RED : SWISS_BLACK;
  const secondary = isRed ? SWISS_YELLOW : SWISS_BLUE;

  // Bold asymmetric Swiss poster grid
  ctx.strokeStyle = SWISS_RULE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(42, 140);
  ctx.lineTo(470, 140);
  ctx.moveTo(42, 576);
  ctx.lineTo(470, 576);
  ctx.moveTo(256, 42);
  ctx.lineTo(256, 674);
  ctx.stroke();

  // Bold Bauhaus sculptural composition in center
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.arc(216, 332, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(256, 186);
  ctx.lineTo(398, 470);
  ctx.lineTo(156, 470);
  ctx.closePath();
  ctx.fill();

  // Crisp contrasting cutout circle & registration crosshair
  ctx.fillStyle = SWISS_WHITE;
  ctx.beginPath();
  ctx.arc(276, 376, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = SWISS_BLACK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(276, 344);
  ctx.lineTo(276, 408);
  ctx.moveTo(244, 376);
  ctx.lineTo(308, 376);
  ctx.stroke();

  // Bold Helvetica poster header & footer
  ctx.fillStyle = accent;
  ctx.font = '900 66px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('JOKER', 42, 118);

  ctx.fillStyle = SWISS_BLACK;
  ctx.font = '700 16px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(isRed ? 'NO. 54 / RED WILD' : 'NO. 53 / BLACK WILD', 44, 616);
  ctx.textAlign = 'right';
  ctx.fillText('SWISS GRID 01', 468, 616);
}

function renderSwissMinimalFace(ctx: CanvasRenderingContext2D, card: CardSpec): void {
  ctx.fillStyle = SWISS_WHITE;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  overlayPaperGrain(ctx, false);

  // Subtle Swiss typographic grid hairlines
  ctx.strokeStyle = SWISS_RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(28, 128);
  ctx.lineTo(CARD_TEX_WIDTH - 28, 128);
  ctx.moveTo(28, CARD_TEX_HEIGHT - 128);
  ctx.lineTo(CARD_TEX_WIDTH - 28, CARD_TEX_HEIGHT - 128);
  ctx.moveTo(96, 28);
  ctx.lineTo(96, CARD_TEX_HEIGHT - 28);
  ctx.moveTo(CARD_TEX_WIDTH - 96, 28);
  ctx.lineTo(CARD_TEX_WIDTH - 96, CARD_TEX_HEIGHT - 28);
  ctx.stroke();

  if (isJoker(card)) {
    renderSwissJoker(ctx, card.isRed);
    return;
  }

  const suit = card.suit as RegularSuit;
  const color = card.isRed ? SWISS_RED : SWISS_BLACK;
  drawSwissCornerIndices(ctx, card.rank, suit, color);

  if (isCourtRank(card.rank)) {
    renderSwissCourt(ctx, card.rank, suit, card.isRed);
    return;
  }

  if (card.rank === 'A') {
    // Bold Bauhaus poster Ace
    ctx.fillStyle = card.isRed ? SWISS_YELLOW : SWISS_RED;
    ctx.beginPath();
    ctx.arc(308, 316, 76, 0, Math.PI * 2);
    ctx.fill();

    drawBauhausSuit(ctx, suit, 242, 368, 184, color);

    ctx.fillStyle = SWISS_BLACK;
    ctx.font = '700 15px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`01 / ${suit.toUpperCase()}`, 112, 558);
    return;
  }

  const layout = PIP_LAYOUTS[card.rank] ?? [];
  const pipSize = card.rank === '10' || card.rank === '9' ? 62 : 72;
  for (const slot of layout) {
    const px = 256 + slot.nx * 124;
    const py = 358 + slot.ny * 206;
    drawBauhausSuit(ctx, suit, px, py, pipSize, color, Boolean(slot.flip));
  }
}

// ============================================================================
// STYLE 0: china-classic (Mainland China Standard 990 / Household Classic)
// ============================================================================

const CHINA_WHITE = '#ffffff';
const CHINA_RED = '#d61d24';
const CHINA_BLACK = '#121212';
const CHINA_BLUE = '#1b52a4';
const CHINA_YELLOW = '#f4c41c';
const CHINA_SKIN = '#fce4c8';

let cachedLinenTile: HTMLCanvasElement | null = null;

function createLinenWeaveTile(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedLinenTile) return cachedLinenTile;
  const tile = document.createElement('canvas');
  tile.width = 16;
  tile.height = 16;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  // Classic Chinese poker double-sided diamond linen emboss (双面压布纹)
  tctx.strokeStyle = 'rgba(0, 0, 0, 0.022)';
  tctx.lineWidth = 0.7;
  tctx.beginPath();
  tctx.moveTo(0, 8);
  tctx.lineTo(8, 0);
  tctx.lineTo(16, 8);
  tctx.lineTo(8, 16);
  tctx.closePath();
  tctx.stroke();

  tctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  tctx.fillRect(7, 7, 2, 2);

  cachedLinenTile = tile;
  return tile;
}

function overlayChinaLinen(ctx: CanvasRenderingContext2D): void {
  const tile = createLinenWeaveTile();
  if (!tile) return;
  const pat = ctx.createPattern(tile, 'repeat');
  if (!pat) return;
  ctx.save();
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.restore();
}

function drawChinaCornerIndices(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: RegularSuit,
  color: string,
): void {
  const drawOne = (inverted: boolean): void => {
    ctx.save();
    if (inverted) {
      ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
      ctx.rotate(Math.PI);
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Iconic Mainland China large bold condensed corner index (大字码)
    if (rank === '10') {
      ctx.save();
      ctx.translate(48, 66);
      ctx.scale(0.72, 1.04);
      ctx.font = '800 66px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
      ctx.fillText('10', 0, 0);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(48, 66);
      ctx.scale(0.88, 1.04);
      ctx.font = '800 66px "Helvetica Neue", Arial, sans-serif';
      ctx.fillText(rank, 0, 0);
      ctx.restore();
    }

    drawClassicSuit(ctx, suit, 48, 126, 40, color);
    ctx.restore();
  };

  drawOne(false);
  drawOne(true);
}

function renderChinaAceOfSpades(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.translate(256, 354);

  // Subtle decorative outer medallion ring
  ctx.strokeStyle = CHINA_BLACK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 4, 134, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([4, 5]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 4, 124, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Monumental central spade
  drawClassicSuit(ctx, 'spades', 0, 0, 212, CHINA_BLACK);

  // Intricate crisp white filigree scroll inside the spade body
  ctx.strokeStyle = CHINA_WHITE;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, -68);
  ctx.bezierCurveTo(28, -32, 48, -4, 34, 24);
  ctx.bezierCurveTo(22, 42, 4, 32, 0, 12);
  ctx.bezierCurveTo(-4, 32, -22, 42, -34, 24);
  ctx.bezierCurveTo(-48, -4, -28, -32, 0, -68);
  ctx.stroke();

  // Inner white diamond sparkle
  drawFourPointStar(ctx, 0, -8, 18, 6, CHINA_WHITE);

  // Classic Chinese poker Ace stamp below
  ctx.fillStyle = CHINA_BLACK;
  ctx.font = '700 18px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CLASSIC · NO. 990', 0, 166);
  ctx.restore();
}

function renderChinaCourtHalf(
  ctx: CanvasRenderingContext2D,
  rank: 'J' | 'Q' | 'K',
  suit: RegularSuit,
  isRed: boolean,
): void {
  const suitColor = isRed ? CHINA_RED : CHINA_BLACK;
  const robePrimary = isRed ? CHINA_RED : CHINA_BLUE;
  const robeSecondary = isRed ? CHINA_BLUE : CHINA_RED;

  // Clip strictly to top half of court box (y: 86..358, x: 100..412)
  ctx.save();
  ctx.beginPath();
  ctx.rect(100, 86, 312, 272);
  ctx.clip();

  // Upper-left court suit pip
  drawClassicSuit(ctx, suit, 134, 126, 36, suitColor);

  // Classic 4-color flat-print royal torso & checkerboard tunic
  ctx.fillStyle = robePrimary;
  ctx.strokeStyle = CHINA_BLACK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(140, 358);
  ctx.lineTo(154, 232);
  ctx.quadraticCurveTo(256, 206, 358, 232);
  ctx.lineTo(372, 358);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden yellow tunic center panel with blue/red diamond accents
  ctx.fillStyle = CHINA_YELLOW;
  ctx.beginPath();
  ctx.moveTo(208, 358);
  ctx.lineTo(222, 224);
  ctx.lineTo(290, 224);
  ctx.lineTo(304, 358);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Geometric collar/chest ornaments (authentic Chinese flat-print Paris pattern!)
  for (let row = 0; row < 2; row++) {
    const cy = 266 + row * 48;
    ctx.fillStyle = row % 2 === 0 ? robeSecondary : CHINA_BLACK;
    ctx.beginPath();
    ctx.moveTo(256, cy - 15);
    ctx.lineTo(274, cy);
    ctx.lineTo(256, cy + 15);
    ctx.lineTo(238, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Diagonal royal sash
  ctx.fillStyle = CHINA_WHITE;
  ctx.beginPath();
  ctx.moveTo(156, 248);
  ctx.lineTo(348, 336);
  ctx.lineTo(334, 358);
  ctx.lineTo(148, 274);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Decorative sash circles
  for (let d = 0; d < 4; d++) {
    const sx = 186 + d * 42;
    const sy = 276 + d * 19;
    ctx.fillStyle = d % 2 === 0 ? CHINA_RED : CHINA_YELLOW;
    ctx.beginPath();
    ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Ruffled white royal collar
  ctx.fillStyle = CHINA_WHITE;
  ctx.beginPath();
  ctx.moveTo(212, 222);
  ctx.quadraticCurveTo(256, 246, 300, 222);
  ctx.lineTo(286, 206);
  ctx.lineTo(226, 206);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hair silhouette behind head (golden yellow / ink curls)
  ctx.fillStyle = rank === 'Q' ? CHINA_YELLOW : CHINA_BLACK;
  ctx.beginPath();
  ctx.arc(224, 178, 24, 0, Math.PI * 2);
  ctx.arc(288, 178, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Royal face oval
  ctx.fillStyle = CHINA_SKIN;
  ctx.beginPath();
  ctx.ellipse(256, 176, 34, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clean classic ink facial features
  ctx.fillStyle = CHINA_BLACK;
  ctx.beginPath();
  ctx.arc(244, 169, 3.6, 0, Math.PI * 2);
  ctx.arc(268, 169, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Eyebrows & nose
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(235, 160);
  ctx.quadraticCurveTo(244, 155, 252, 161);
  ctx.moveTo(260, 161);
  ctx.quadraticCurveTo(268, 155, 277, 160);
  ctx.moveTo(256, 169);
  ctx.lineTo(253, 182);
  ctx.lineTo(260, 182);
  ctx.stroke();

  if (rank === 'K') {
    // Classic curled mustache & royal beard
    ctx.fillStyle = CHINA_YELLOW;
    ctx.beginPath();
    ctx.moveTo(226, 192);
    ctx.quadraticCurveTo(256, 226, 286, 192);
    ctx.quadraticCurveTo(256, 202, 226, 192);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(240, 190);
    ctx.quadraticCurveTo(256, 184, 272, 190);
    ctx.stroke();
  } else {
    // Crisp smile
    ctx.strokeStyle = rank === 'Q' ? CHINA_RED : CHINA_BLACK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(256, 188, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = CHINA_BLACK;
  }

  // Headgear: Crown for K/Q, Plumed Cap for J
  if (rank === 'K' || rank === 'Q') {
    ctx.fillStyle = CHINA_YELLOW;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(220, 146);
    ctx.lineTo(214, 108);
    ctx.lineTo(236, 126);
    ctx.lineTo(256, 100);
    ctx.lineTo(276, 126);
    ctx.lineTo(298, 108);
    ctx.lineTo(292, 146);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown jewels
    ctx.fillStyle = CHINA_RED;
    ctx.beginPath();
    ctx.arc(256, 132, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CHINA_BLUE;
    ctx.beginPath();
    ctx.arc(234, 134, 4.5, 0, Math.PI * 2);
    ctx.arc(278, 134, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Knave plumed royal beret
    ctx.fillStyle = robeSecondary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(214, 146);
    ctx.quadraticCurveTo(256, 102, 298, 144);
    ctx.lineTo(290, 152);
    ctx.lineTo(222, 152);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Yellow feather plume
    ctx.fillStyle = CHINA_YELLOW;
    ctx.beginPath();
    ctx.moveTo(284, 126);
    ctx.quadraticCurveTo(324, 96, 336, 126);
    ctx.quadraticCurveTo(312, 132, 286, 140);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Held prop on right side: Sword (K), Rose (Q), Halberd (J)
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = CHINA_BLACK;
  if (rank === 'K') {
    ctx.fillStyle = '#dce4ef';
    ctx.beginPath();
    ctx.moveTo(356, 250);
    ctx.lineTo(368, 118);
    ctx.lineTo(380, 250);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CHINA_YELLOW;
    ctx.fillRect(346, 246, 44, 11);
    ctx.strokeRect(346, 246, 44, 11);
  } else if (rank === 'Q') {
    // Stem + red/yellow Tudor rose
    ctx.strokeStyle = CHINA_BLUE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(356, 266);
    ctx.lineTo(366, 178);
    ctx.stroke();
    ctx.strokeStyle = CHINA_BLACK;
    ctx.lineWidth = 2.6;
    for (let p = 0; p < 5; p++) {
      const a = (p * Math.PI * 2) / 5;
      ctx.fillStyle = CHINA_RED;
      ctx.beginPath();
      ctx.arc(366 + Math.cos(a) * 12, 166 + Math.sin(a) * 12, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = CHINA_YELLOW;
    ctx.beginPath();
    ctx.arc(366, 166, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Knave golden halberd staff
    ctx.fillStyle = CHINA_YELLOW;
    ctx.fillRect(356, 112, 10, 158);
    ctx.strokeRect(356, 112, 10, 158);
    ctx.fillStyle = CHINA_RED;
    ctx.beginPath();
    ctx.moveTo(366, 128);
    ctx.quadraticCurveTo(396, 146, 366, 176);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function renderChinaCourtCard(
  ctx: CanvasRenderingContext2D,
  rank: 'J' | 'Q' | 'K',
  suit: RegularSuit,
  isRed: boolean,
): void {
  // Top half
  renderChinaCourtHalf(ctx, rank, suit, isRed);

  // Symmetrical 180°-rotated bottom half
  ctx.save();
  ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
  ctx.rotate(Math.PI);
  renderChinaCourtHalf(ctx, rank, suit, isRed);
  ctx.restore();

  // Crisp dividing hairline + rectangular black court border
  ctx.save();
  ctx.strokeStyle = CHINA_BLACK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(100, 358);
  ctx.lineTo(412, 358);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.strokeRect(98, 84, 316, 548);
  ctx.restore();
}

function renderChinaJoker(ctx: CanvasRenderingContext2D, isBigRed: boolean): void {
  const ink = isBigRed ? CHINA_RED : CHINA_BLACK;
  const accentBlue = isBigRed ? CHINA_BLUE : '#4a4a4a';
  const accentYellow = isBigRed ? CHINA_YELLOW : '#dedede';
  const skin = isBigRed ? CHINA_SKIN : '#f5f5f5';
  const outline = CHINA_BLACK;

  // Signature Mainland China vertical stacked "J O K E R" in top-left & inverted bottom-right!
  const letters = ['J', 'O', 'K', 'E', 'R'];
  const drawVerticalStack = (inverted: boolean): void => {
    ctx.save();
    if (inverted) {
      ctx.translate(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
      ctx.rotate(Math.PI);
    }
    ctx.fillStyle = ink;
    ctx.font = '800 34px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < letters.length; i++) {
      ctx.fillText(letters[i], 46, 58 + i * 34);
    }
    // Classic small star underneath JOKER
    drawFourPointStar(ctx, 46, 232, 12, 4.5, ink);
    ctx.restore();
  };
  drawVerticalStack(false);
  drawVerticalStack(true);

  // Subtle decorative vertical frame around the Jester
  ctx.save();
  ctx.strokeStyle = isBigRed ? 'rgba(214, 29, 36, 0.28)' : 'rgba(18, 18, 18, 0.25)';
  ctx.lineWidth = 2;
  roundedRectPath(ctx, 94, 78, 324, 560, 14);
  ctx.stroke();

  // Iconic Chinese Poker Jester (Full-Color 大王 vs Monochrome Ink 小王!)
  ctx.translate(256, 362);

  // Background sunburst aura
  ctx.fillStyle = isBigRed ? 'rgba(244, 196, 28, 0.16)' : 'rgba(0, 0, 0, 0.05)';
  ctx.beginPath();
  ctx.arc(0, -18, 122, 0, Math.PI * 2);
  ctx.fill();

  // Jester's lively legs & curled pointed shoes
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.6;
  ctx.fillStyle = accentBlue;
  ctx.beginPath();
  ctx.moveTo(-26, 94);
  ctx.lineTo(-56, 174);
  ctx.lineTo(-22, 178);
  ctx.lineTo(-6, 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(26, 94);
  ctx.lineTo(56, 174);
  ctx.lineTo(22, 178);
  ctx.lineTo(6, 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Curled elf shoes with bells
  ctx.fillStyle = accentYellow;
  ctx.beginPath();
  ctx.ellipse(-52, 186, 28, 13, -0.25, 0, Math.PI * 2);
  ctx.ellipse(52, 186, 28, 13, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Harlequin diamond-split tunic torso
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-64, 102);
  ctx.lineTo(-48, -14);
  ctx.lineTo(0, -14);
  ctx.lineTo(0, 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accentBlue;
  ctx.beginPath();
  ctx.moveTo(64, 102);
  ctx.lineTo(48, -14);
  ctx.lineTo(0, -14);
  ctx.lineTo(0, 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tunic belt & golden diamonds
  ctx.fillStyle = accentYellow;
  ctx.fillRect(-56, 48, 112, 16);
  ctx.strokeRect(-56, 48, 112, 16);
  drawFourPointStar(ctx, -24, 18, 11, 4, accentYellow, outline, 2);
  drawFourPointStar(ctx, 24, 18, 11, 4, accentYellow, outline, 2);

  // Scalloped clown collar with golden bells
  ctx.fillStyle = accentYellow;
  ctx.beginPath();
  ctx.moveTo(-68, -6);
  ctx.lineTo(-42, 22);
  ctx.lineTo(-16, -2);
  ctx.lineTo(0, 26);
  ctx.lineTo(16, -2);
  ctx.lineTo(42, 22);
  ctx.lineTo(68, -6);
  ctx.lineTo(46, -24);
  ctx.lineTo(-46, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jester's scepter in right hand
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(62, 46);
  ctx.lineTo(106, -98);
  ctx.stroke();
  drawFourPointStar(ctx, 110, -110, 22, 8, accentYellow, outline, 2.5);

  // Smiling Jester face
  ctx.fillStyle = skin;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, -64, 42, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy cheeks (colored for 大王, soft gray for 小王)
  ctx.fillStyle = isBigRed ? 'rgba(214, 29, 36, 0.3)' : 'rgba(0, 0, 0, 0.12)';
  ctx.beginPath();
  ctx.arc(-22, -56, 8, 0, Math.PI * 2);
  ctx.arc(22, -56, 8, 0, Math.PI * 2);
  ctx.fill();

  // Playful winking/smiling eyes & grin
  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.arc(-14, -70, 4.5, 0, Math.PI * 2);
  ctx.arc(14, -70, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isBigRed ? CHINA_RED : outline;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, -56, 16, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // Iconic 3-prong Jester Fool's Cap with dangling bells
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.4;

  // Left horn
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-38, -94);
  ctx.quadraticCurveTo(-84, -148, -114, -92);
  ctx.quadraticCurveTo(-76, -108, -22, -104);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right horn
  ctx.fillStyle = accentBlue;
  ctx.beginPath();
  ctx.moveTo(38, -94);
  ctx.quadraticCurveTo(84, -148, 114, -92);
  ctx.quadraticCurveTo(76, -108, 22, -104);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center horn
  ctx.fillStyle = accentYellow;
  ctx.beginPath();
  ctx.moveTo(-24, -102);
  ctx.quadraticCurveTo(0, -176, 36, -158);
  ctx.quadraticCurveTo(10, -138, 24, -102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3 Jester cap bells
  for (const [bx, by] of [
    [-114, -92],
    [114, -92],
    [36, -158],
  ] as const) {
    ctx.fillStyle = accentYellow;
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Classic Chinese subtitle tag ("大王" / "小王")
  ctx.fillStyle = ink;
  ctx.font = '800 22px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isBigRed ? '大 王' : '小 王', 0, 232);

  ctx.restore();
}

function renderChinaClassicFace(ctx: CanvasRenderingContext2D, card: CardSpec): void {
  // Pure crisp white Chinese playing card stock
  ctx.fillStyle = CHINA_WHITE;
  ctx.fillRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);

  if (isJoker(card)) {
    renderChinaJoker(ctx, card.isRed);
    overlayChinaLinen(ctx);
    return;
  }

  const suit = card.suit as RegularSuit;
  const color = card.isRed ? CHINA_RED : CHINA_BLACK;
  drawChinaCornerIndices(ctx, card.rank, suit, color);

  if (isCourtRank(card.rank)) {
    renderChinaCourtCard(ctx, card.rank, suit, card.isRed);
    overlayChinaLinen(ctx);
    return;
  }

  if (card.rank === 'A') {
    if (suit === 'spades') {
      renderChinaAceOfSpades(ctx);
    } else {
      drawClassicSuit(ctx, suit, 256, 358, 168, color);
    }
    overlayChinaLinen(ctx);
    return;
  }

  const layout = PIP_LAYOUTS[card.rank] ?? [];
  const pipSize = card.rank === '10' || card.rank === '9' ? 76 : 86;
  for (const slot of layout) {
    const px = 256 + slot.nx * 124;
    const py = 358 + slot.ny * 208;
    drawClassicSuit(ctx, suit, px, py, pipSize, color, Boolean(slot.flip));
  }
  overlayChinaLinen(ctx);
}

// ============================================================================
// PUBLIC DISPATCH
// ============================================================================

export function renderCardFace(
  ctx: CanvasRenderingContext2D,
  card: CardSpec,
  style: FaceStyleId,
  width = CARD_TEX_WIDTH,
  height = CARD_TEX_HEIGHT,
): void {
  ctx.save();
  ctx.scale(width / CARD_TEX_WIDTH, height / CARD_TEX_HEIGHT);

  switch (style) {
    case 'china-classic':
      renderChinaClassicFace(ctx, card);
      break;
    case 'studio-pop':
      renderStudioPopFace(ctx, card);
      break;
    case 'classic-heritage':
      renderClassicHeritageFace(ctx, card);
      break;
    case 'obsidian-gold':
      renderObsidianGoldFace(ctx, card);
      break;
    case 'swiss-minimal':
      renderSwissMinimalFace(ctx, card);
      break;
  }

  ctx.restore();
}
