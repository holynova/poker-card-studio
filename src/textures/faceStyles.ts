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

function isCourtRank(rank: Rank): rank is 'J' | 'Q' | 'K' {
  return rank === 'J' || rank === 'Q' || rank === 'K';
}

function isJoker(card: CardSpec): boolean {
  return card.suit === 'joker' || card.rank === 'JOKER_BLACK' || card.rank === 'JOKER_RED';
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
    case 'anglo-casino':
    case 'paris-portrait':
      renderChinaClassicFace(ctx, card);
      break;
    case 'vintage-1890':
      renderClassicHeritageFace(ctx, card);
      break;
  }

  ctx.restore();
}
