import type { BackStyleId } from '../types/poker';

export const CARD_BACK_TEX_WIDTH = 512;
export const CARD_BACK_TEX_HEIGHT = 716;

type MiniSuit = 'spades' | 'hearts' | 'clubs' | 'diamonds';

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

function drawMiniSuit(
  ctx: CanvasRenderingContext2D,
  suit: MiniSuit,
  cx: number,
  cy: number,
  size: number,
  fill: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 2;
  ctx.fillStyle = fill;
  ctx.beginPath();

  if (suit === 'spades') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.45, -s * 0.55, s * 0.96, -s * 0.08, s * 0.88, s * 0.34);
    ctx.bezierCurveTo(s * 0.82, s * 0.68, s * 0.4, s * 0.72, s * 0.14, s * 0.42);
    ctx.quadraticCurveTo(s * 0.16, s * 0.82, s * 0.38, s * 0.98);
    ctx.lineTo(-s * 0.38, s * 0.98);
    ctx.quadraticCurveTo(-s * 0.16, s * 0.82, -s * 0.14, s * 0.42);
    ctx.bezierCurveTo(-s * 0.4, s * 0.72, -s * 0.82, s * 0.68, -s * 0.88, s * 0.34);
    ctx.bezierCurveTo(-s * 0.96, -s * 0.08, -s * 0.45, -s * 0.55, 0, -s);
    ctx.closePath();
    ctx.fill();
  } else if (suit === 'hearts') {
    ctx.moveTo(0, s * 0.94);
    ctx.bezierCurveTo(-s * 0.2, s * 0.7, -s * 0.96, s * 0.24, -s * 0.94, -s * 0.32);
    ctx.bezierCurveTo(-s * 0.92, -s * 0.82, -s * 0.38, -s * 0.96, 0, -s * 0.48);
    ctx.bezierCurveTo(s * 0.38, -s * 0.96, s * 0.92, -s * 0.82, s * 0.94, -s * 0.32);
    ctx.bezierCurveTo(s * 0.96, s * 0.24, s * 0.2, s * 0.7, 0, s * 0.94);
    ctx.closePath();
    ctx.fill();
  } else if (suit === 'diamonds') {
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.34, -s * 0.34, s * 0.82, 0);
    ctx.quadraticCurveTo(s * 0.34, s * 0.34, 0, s);
    ctx.quadraticCurveTo(-s * 0.34, s * 0.34, -s * 0.82, 0);
    ctx.quadraticCurveTo(-s * 0.34, -s * 0.34, 0, -s);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.arc(0, -s * 0.46, s * 0.44, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.46 + s * 0.42, s * 0.14);
    ctx.arc(-s * 0.46, s * 0.14, s * 0.42, 0, Math.PI * 2);
    ctx.moveTo(s * 0.46 + s * 0.42, s * 0.14);
    ctx.arc(s * 0.46, s * 0.14, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.1);
    ctx.quadraticCurveTo(s * 0.12, s * 0.72, s * 0.38, s * 0.98);
    ctx.lineTo(-s * 0.38, s * 0.98);
    ctx.quadraticCurveTo(-s * 0.12, s * 0.72, 0, -s * 0.1);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// BACK 1: HEADPHONE POP (Reference-inspired Headphone & Baseball Cap Emblem)
// ============================================================================

function renderHeadphonePopBack(ctx: CanvasRenderingContext2D): void {
  const IVORY = '#fdf8ea';
  const INK = '#1b1a18';
  const GOLD = '#f2b830';
  const GOLD_DEEP = '#e0961e';
  const RED = '#df3b30';

  // Edge-to-edge warm ivory card stock
  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);

  const warmEdge = ctx.createRadialGradient(256, 358, 120, 256, 358, 450);
  warmEdge.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
  warmEdge.addColorStop(1, 'rgba(222, 196, 140, 0.22)');
  ctx.fillStyle = warmEdge;
  ctx.fillRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
  overlayBackGrain(ctx, false);

  // Thin rounded inner outline frame
  roundedRectPath(ctx, 26, 26, 460, 664, 24);
  ctx.fillStyle = '#fcf4de';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  roundedRectPath(ctx, 28, 28, 456, 660, 22);
  ctx.clip();

  // Subtle decorative inner hairline
  roundedRectPath(ctx, 38, 38, 436, 640, 17);
  ctx.strokeStyle = 'rgba(27, 26, 24, 0.2)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Vibrant warm gold-yellow flame/wave ribbons flanking left & right sides (4-way symmetry)
  const drawSideFlameRibbon = (sx: number, sy: number) => {
    ctx.save();
    ctx.translate(256, 358);
    ctx.scale(sx, sy);

    // Outer flowing golden flame wave
    ctx.fillStyle = GOLD;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(194, 0);
    ctx.bezierCurveTo(212, -74, 152, -138, 184, -214);
    ctx.bezierCurveTo(196, -244, 162, -280, 124, -264);
    ctx.bezierCurveTo(148, -234, 124, -184, 108, -148);
    ctx.bezierCurveTo(92, -112, 128, -56, 126, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner amber highlight curl
    ctx.fillStyle = GOLD_DEEP;
    ctx.beginPath();
    ctx.moveTo(164, 0);
    ctx.bezierCurveTo(174, -56, 134, -112, 156, -180);
    ctx.bezierCurveTo(142, -146, 124, -106, 136, -54);
    ctx.bezierCurveTo(142, -26, 144, -8, 144, 0);
    ctx.closePath();
    ctx.fill();

    // Flowing black ink hair / ribbon S-curve sweeping from cap toward center
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(46, -190);
    ctx.bezierCurveTo(114, -206, 152, -158, 138, -94);
    ctx.bezierCurveTo(126, -42, 88, -18, 92, 0);
    ctx.lineTo(70, 0);
    ctx.bezierCurveTo(68, -28, 102, -56, 108, -96);
    ctx.bezierCurveTo(114, -138, 86, -166, 32, -156);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  drawSideFlameRibbon(1, 1);
  drawSideFlameRibbon(-1, 1);
  drawSideFlameRibbon(1, -1);
  drawSideFlameRibbon(-1, -1);

  // Connecting vertical black ink headphone band spine
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.ellipse(256, 358, 136, 198, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(256, 358, 136, 198, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Left & Right stylized chunky over-ear headphones
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(256 + side * 144, 358);
    ctx.scale(side, 1);

    // Inner dark foam cushion
    ctx.fillStyle = INK;
    roundedRectPath(ctx, -28, -62, 26, 124, 13);
    ctx.fill();

    // Main chunky white & gold shell
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    roundedRectPath(ctx, -6, -68, 44, 136, 20);
    ctx.fill();
    ctx.stroke();

    // Bold vermilion & gold earcup sound ring
    ctx.fillStyle = RED;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    roundedRectPath(ctx, 4, -44, 24, 88, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = GOLD;
    roundedRectPath(ctx, 11, -24, 10, 48, 5);
    ctx.fill();

    // Small top & bottom metallic hinge bolts
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(14, -76, 7, 0, Math.PI * 2);
    ctx.arc(14, 76, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Symmetrical top & bottom white baseball caps with crisp black outlines
  const drawBaseballCap = (mirrored: boolean) => {
    ctx.save();
    ctx.translate(256, mirrored ? CARD_BACK_TEX_HEIGHT - 144 : 144);
    if (mirrored) ctx.rotate(Math.PI);

    // Cap dome
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.arc(0, 12, 82, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Panel stitching curves
    ctx.strokeStyle = '#d3cab3';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -70);
    ctx.quadraticCurveTo(-30, -34, -34, 12);
    ctx.moveTo(0, -70);
    ctx.quadraticCurveTo(30, -34, 34, 12);
    ctx.stroke();

    // Top button
    ctx.fillStyle = RED;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -73, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Front emblem on cap crown
    drawDiamondStar(ctx, 0, -34, 17, 6.5, GOLD, INK, 2.4);

    // Curved visor bill
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(-88, 12);
    ctx.quadraticCurveTo(0, -18, 92, 12);
    ctx.quadraticCurveTo(100, 30, 68, 32);
    ctx.quadraticCurveTo(0, 10, -74, 30);
    ctx.quadraticCurveTo(-96, 26, -88, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Under-brim shadow accent
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-66, 28);
    ctx.quadraticCurveTo(0, 12, 62, 29);
    ctx.quadraticCurveTo(0, 38, -66, 28);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  drawBaseballCap(false);
  drawBaseballCap(true);

  // Central white circular medallion holding the 4 suit icons
  ctx.save();
  ctx.translate(256, 358);

  // Outer gold halo ring
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, 104, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp white inner circle
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle compass crosshair lines inside medallion
  ctx.strokeStyle = 'rgba(27, 26, 24, 0.14)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-64, -64);
  ctx.lineTo(64, 64);
  ctx.moveTo(64, -64);
  ctx.lineTo(-64, 64);
  ctx.stroke();

  // Four suit icons: ♠ top, ♥ left, ♦ right, ♣ bottom
  drawMiniSuit(ctx, 'spades', 0, -46, 44, INK);
  drawMiniSuit(ctx, 'hearts', -48, 0, 42, RED);
  drawMiniSuit(ctx, 'diamonds', 48, 0, 44, RED);
  drawMiniSuit(ctx, 'clubs', 0, 46, 44, INK);

  // Center 4-point golden spark
  drawDiamondStar(ctx, 0, 0, 15, 5.5, GOLD, INK, 2);

  ctx.restore();

  // Red + Gold 4-point diamond stars in all 4 corners
  const corners: readonly [number, number][] = [
    [76, 80],
    [CARD_BACK_TEX_WIDTH - 76, 80],
    [76, CARD_BACK_TEX_HEIGHT - 80],
    [CARD_BACK_TEX_WIDTH - 76, CARD_BACK_TEX_HEIGHT - 80],
  ];
  corners.forEach(([cx, cy], idx) => {
    const isRedMain = idx === 0 || idx === 3;
    drawDiamondStar(ctx, cx, cy, 24, 9, isRedMain ? RED : GOLD, INK, 2.4);
    const sx = cx < 256 ? cx + 32 : cx - 32;
    const sy = cy < 358 ? cy + 32 : cy - 32;
    drawDiamondStar(ctx, sx, sy, 12, 4.5, isRedMain ? GOLD : RED, INK, 1.8);
  });

  ctx.restore();
}

// ============================================================================
// BACK 2: ROYAL FILIGREE (Royal Crimson & Gold Victorian Guilloché)
// ============================================================================

// ============================================================================
// BACK 3: CELESTIAL DECO (Midnight Navy & Gold Art Deco Astrolabe)
// ============================================================================

function renderCelestialDecoBack(ctx: CanvasRenderingContext2D): void {
  const CREAM = '#f5e8c7';
  const NAVY = '#111c33';
  const GOLD = '#e8c468';
  const GOLD_PALE = '#fae6ae';

  // Crisp cream outer border bleed
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
  overlayBackGrain(ctx, false);

  // Midnight navy Art Deco field
  ctx.save();
  roundedRectPath(ctx, 26, 26, 460, 664, 18);
  const bg = ctx.createRadialGradient(256, 358, 30, 256, 358, 400);
  bg.addColorStop(0, '#1c2f54');
  bg.addColorStop(0.65, NAVY);
  bg.addColorStop(1, '#0b1222');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.clip();

  // Subtle geometric diamond star grid
  ctx.strokeStyle = 'rgba(232, 196, 104, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(256, 42);
  ctx.lineTo(458, 358);
  ctx.lineTo(256, 674);
  ctx.lineTo(54, 358);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(256, 98);
  ctx.lineTo(418, 358);
  ctx.lineTo(256, 618);
  ctx.lineTo(94, 358);
  ctx.closePath();
  ctx.stroke();

  // Art Deco sunburst fan corners
  const drawSunburstCorner = (cx: number, cy: number, startAngle: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    for (const r of [118, 92, 66, 40]) {
      ctx.strokeStyle = r === 118 ? GOLD : 'rgba(232, 196, 104, 0.65)';
      ctx.lineWidth = r === 118 ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, startAngle, startAngle + Math.PI / 2);
      ctx.stroke();
    }
    const rays = 9;
    for (let i = 0; i <= rays; i++) {
      const a = startAngle + (i * Math.PI) / (2 * rays);
      ctx.strokeStyle = i % 2 === 0 ? GOLD : 'rgba(232, 196, 104, 0.45)';
      ctx.lineWidth = i % 2 === 0 ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 118, Math.sin(a) * 118);
      ctx.stroke();
    }
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(0, 0, 14, startAngle, startAngle + Math.PI / 2);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSunburstCorner(38, 38, 0);
  drawSunburstCorner(CARD_BACK_TEX_WIDTH - 38, 38, Math.PI / 2);
  drawSunburstCorner(CARD_BACK_TEX_WIDTH - 38, CARD_BACK_TEX_HEIGHT - 38, Math.PI);
  drawSunburstCorner(38, CARD_BACK_TEX_HEIGHT - 38, (3 * Math.PI) / 2);

  // Double stepped Art Deco golden border
  roundedRectPath(ctx, 38, 38, 436, 640, 12);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  roundedRectPath(ctx, 48, 48, 416, 620, 8);
  ctx.strokeStyle = 'rgba(232, 196, 104, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Scattered celestial star glints & dots
  const stars: readonly [number, number, number][] = [
    [138, 178, 11],
    [374, 178, 11],
    [138, 538, 11],
    [374, 538, 11],
    [98, 286, 8],
    [414, 286, 8],
    [98, 430, 8],
    [414, 430, 8],
    [194, 104, 7],
    [318, 104, 7],
    [194, 612, 7],
    [318, 612, 7],
  ];
  for (const [sx, sy, sr] of stars) {
    drawDiamondStar(ctx, sx, sy, sr, sr * 0.3, GOLD_PALE);
  }

  // Symmetrical top & bottom golden crescent moons
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(256, 358 + dir * 204);
    ctx.strokeStyle = 'rgba(232, 196, 104, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = NAVY;
    ctx.beginPath();
    ctx.arc(0, -dir * 12, 26, 0, Math.PI * 2);
    ctx.fill();

    drawDiamondStar(ctx, 0, -dir * 12, 11, 3.6, GOLD_PALE);
    ctx.restore();
  }

  // Center golden astrolabe sun medallion
  ctx.save();
  ctx.translate(256, 358);

  // Outer astrolabe degree ring
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(232, 196, 104, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 114, 0, Math.PI * 2);
  ctx.stroke();

  // 24 astrolabe tick marks
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    ctx.strokeStyle = i % 3 === 0 ? GOLD_PALE : 'rgba(232, 196, 104, 0.6)';
    ctx.lineWidth = i % 3 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 114, Math.sin(a) * 114);
    ctx.lineTo(Math.cos(a) * 128, Math.sin(a) * 128);
    ctx.stroke();
  }

  // Alternating 16 golden sun rays
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const outer = i % 2 === 0 ? 106 : 78;
    const spread = i % 2 === 0 ? 0.12 : 0.08;
    ctx.fillStyle = i % 2 === 0 ? GOLD : 'rgba(250, 230, 174, 0.65)';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - spread) * 34, Math.sin(a - spread) * 34);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.lineTo(Math.cos(a + spread) * 34, Math.sin(a + spread) * 34);
    ctx.closePath();
    ctx.fill();
  }

  // Central solar disc & inner compass
  ctx.fillStyle = NAVY;
  ctx.strokeStyle = GOLD_PALE;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawDiamondStar(ctx, 0, 0, 28, 9, GOLD_PALE);
  ctx.fillStyle = NAVY;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  overlayBackGrain(ctx, true);
  ctx.restore();
}

// ============================================================================
// BACK 4: SEIGAIHA WAVE (Japanese Indigo Ocean Scales & Vermilion Kamon)
// ============================================================================

function drawSeigaihaScale(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
): void {
  const rings: readonly [number, string][] = [
    [1.0, '#efe6d0'],
    [0.88, '#1c3a5c'],
    [0.74, '#dfc070'],
    [0.64, '#244872'],
    [0.5, '#efe6d0'],
    [0.39, '#173150'],
    [0.24, '#dfc070'],
    [0.14, '#1c3a5c'],
  ];

  for (const [ratio, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * ratio, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
  }
}

function renderSeigaihaWaveBack(ctx: CanvasRenderingContext2D): void {
  const WASHI = '#f6efe0';
  const INDIGO = '#1c3a5c';
  const VERMILION = '#d84a38';
  const GOLD = '#e8c670';

  // Warm washi cream border bleed
  ctx.fillStyle = WASHI;
  ctx.fillRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
  overlayBackGrain(ctx, false);

  // Clipped indigo wave field
  ctx.save();
  roundedRectPath(ctx, 28, 28, 456, 660, 18);
  ctx.fillStyle = INDIGO;
  ctx.fill();
  ctx.clip();

  // Layered concentric Seigaiha ocean wave scales from top to bottom
  const r = 42;
  const rowStep = 24;
  const colStep = r * 2;
  let rowIdx = 0;
  for (let y = 44; y <= CARD_BACK_TEX_HEIGHT + r; y += rowStep) {
    const offsetX = rowIdx % 2 === 0 ? 0 : r;
    for (let x = 28 - r + offsetX; x <= CARD_BACK_TEX_WIDTH + r; x += colStep) {
      drawSeigaihaScale(ctx, x, y, r);
    }
    rowIdx++;
  }

  // Subtle indigo edge shading to frame the waves cleanly
  const edgeShade = ctx.createRadialGradient(256, 358, 120, 256, 358, 380);
  edgeShade.addColorStop(0, 'rgba(15, 32, 54, 0)');
  edgeShade.addColorStop(1, 'rgba(12, 26, 44, 0.38)');
  ctx.fillStyle = edgeShade;
  ctx.fillRect(28, 28, 456, 660);

  // Double gold & indigo border inside washi frame
  roundedRectPath(ctx, 34, 34, 444, 648, 15);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  roundedRectPath(ctx, 42, 42, 428, 632, 11);
  ctx.strokeStyle = WASHI;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Corner gold lacquer wave brackets
  const drawBracket = (sx: number, sy: number) => {
    ctx.save();
    ctx.translate(256, 358);
    ctx.scale(sx, sy);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(164, -304);
    ctx.lineTo(202, -304);
    ctx.lineTo(202, -266);
    ctx.stroke();
    ctx.fillStyle = VERMILION;
    ctx.beginPath();
    ctx.arc(192, -294, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawBracket(1, 1);
  drawBracket(-1, 1);
  drawBracket(1, -1);
  drawBracket(-1, -1);

  // Central vermilion & gold circular kamon crest
  ctx.save();
  ctx.translate(256, 358);

  // Soft shadow halo beneath crest
  ctx.fillStyle = 'rgba(12, 24, 42, 0.45)';
  ctx.beginPath();
  ctx.arc(0, 4, 114, 0, Math.PI * 2);
  ctx.fill();

  // Outer gold foil band
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fill();

  // Vermilion lacquer disc
  ctx.fillStyle = VERMILION;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.fill();

  // Delicate washi & gold inner rings
  ctx.strokeStyle = WASHI;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 78, 0, Math.PI * 2);
  ctx.stroke();

  // 4-fold symmetrical Japanese blossom / wave kamon motif
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);

    // Stylized sakura/kamon petal with notched tip
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.bezierCurveTo(26, -24, 34, -56, 12, -70);
    ctx.lineTo(0, -58);
    ctx.lineTo(-12, -70);
    ctx.bezierCurveTo(-34, -56, -26, -24, 0, -14);
    ctx.closePath();
    ctx.fill();

    // Inner vermilion cutout vein
    ctx.fillStyle = VERMILION;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.bezierCurveTo(10, -32, 12, -46, 0, -52);
    ctx.bezierCurveTo(-12, -46, -10, -32, 0, -24);
    ctx.closePath();
    ctx.fill();

    // Diagonal miniature washi diamond between petals
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = WASHI;
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(8, -46);
    ctx.lineTo(0, -34);
    ctx.lineTo(-8, -46);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // Center gold foil circle & vermilion core
  ctx.fillStyle = WASHI;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = VERMILION;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  overlayBackGrain(ctx, false);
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

function renderYaoji258PlaidBack(ctx: CanvasRenderingContext2D): void {
  const W = CARD_BACK_TEX_WIDTH;
  const H = CARD_BACK_TEX_HEIGHT;
  const ROSE_RED = '#cf263e';
  const DEEP_RED = '#a6182c';
  const WHITE = '#ffffff';

  ctx.save();

  // Iconic Yaoji No.258 narrow crisp white margin
  ctx.fillStyle = WHITE;
  ctx.fillRect(0, 0, W, H);

  const pad = 16;
  const fw = W - pad * 2;
  const fh = H - pad * 2;

  ctx.save();
  roundedRectPath(ctx, pad, pad, fw, fh, 10);
  ctx.clip();

  // Full-bleed rose-red base
  ctx.fillStyle = ROSE_RED;
  ctx.fillRect(pad, pad, fw, fh);

  // Iconic Yaoji 258 ultra-fine all-over red-and-white diamond cross plaid (满版红白细格)
  const cell = 12;

  // Fine white diagonal weave grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let d = -fh; d <= fw + fh; d += cell) {
    ctx.moveTo(pad + d, pad);
    ctx.lineTo(pad + d + fh, pad + fh);
    ctx.moveTo(pad + d, pad + fh);
    ctx.lineTo(pad + d + fh, pad);
  }
  ctx.stroke();

  // Secondary micro-plaid white diamonds & deep-red center stitches for authentic optical shimmer
  for (let row = 0; row * cell <= fh + cell; row++) {
    const cy = pad + row * cell;
    for (let col = 0; col * cell <= fw + cell; col++) {
      const cx = pad + col * cell;
      ctx.fillStyle = WHITE;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 2.6);
      ctx.lineTo(cx + 2.6, cy);
      ctx.lineTo(cx, cy + 2.6);
      ctx.lineTo(cx - 2.6, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = DEEP_RED;
      ctx.fillRect(cx + cell * 0.5 - 1.1, cy + cell * 0.5 - 1.1, 2.2, 2.2);
    }
  }

  ctx.restore();

  // Clean Yaoji 258 hairline red-and-white perimeter edge
  roundedRectPath(ctx, pad, pad, fw, fh, 10);
  ctx.strokeStyle = ROSE_RED;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  roundedRectPath(ctx, pad + 3.5, pad + 3.5, fw - 7, fh - 7, 8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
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
    case 'yaoji-990':
      renderYaoji990MarbleBack(ctx);
      break;
    case 'yaoji-258':
      renderYaoji258PlaidBack(ctx);
      break;
    case 'yaoji-958':
      renderYaoji958NavyBack(ctx);
      break;
    case 'headphone-pop':
      renderHeadphonePopBack(ctx);
      break;
    case 'celestial-deco':
      renderCelestialDecoBack(ctx);
      break;
    case 'seigaiha-wave':
      renderSeigaihaWaveBack(ctx);
      break;
  }

  ctx.restore();
}
