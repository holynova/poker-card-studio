import * as THREE from 'three';
import {
  HERO_QUEEN_INDEX,
  type BackStyleId,
  type CardSpec,
  type FaceStyleId,
} from '../types/poker';
import {
  CARD_BACK_TEX_HEIGHT,
  CARD_BACK_TEX_WIDTH,
  renderCardBack,
} from './backStyles';
import { CARD_TEX_HEIGHT, CARD_TEX_WIDTH, renderCardFace } from './faceStyles';

const PREVIEW_WIDTH = 180;
const PREVIEW_HEIGHT = 252;

const PREVIEW_HERO_CARD: CardSpec = {
  index: HERO_QUEEN_INDEX,
  id: 'Q_hearts',
  suit: 'hearts',
  rank: 'Q',
  isRed: true,
  label: 'Q♥',
};

export const FACE_STYLE_ASSET_DIR: Record<FaceStyleId, string> = {
  'china-classic': '/cards/yaoji',
  'anglo-casino': '/cards/anglo',
  'paris-portrait': '/cards/paris',
  'vintage-1890': '/cards/vintage',
};

export const BACK_STYLE_ASSET_URL: Partial<Record<BackStyleId, string>> = {
  'bicycle-rider': '/cards/backs/bicycle-rider.webp',
  'casino-blue': '/cards/backs/casino-blue.webp',
  'imperial-1911': '/cards/backs/imperial-1911.webp',
  'piatnik-vintage': '/cards/backs/piatnik-vintage.webp',
};

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export class CardTextureCache {
  private readonly maxAnisotropy: number;
  private readonly faceTextures = new Map<string, THREE.CanvasTexture>();
  private readonly backTextures = new Map<BackStyleId, THREE.CanvasTexture>();
  private readonly previewUrls = new Map<string, string>();

  constructor(maxAnisotropy = 8) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
  }

  private configureTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }

  public getFaceTexture(card: CardSpec, style: FaceStyleId): THREE.CanvasTexture {
    const cacheKey = `${style}:${card.id}`;
    const existing = this.faceTextures.get(cacheKey);
    if (existing) return existing;

    const canvas = createCanvas(CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Immediate crisp procedural render so frame 0 is never blank
      renderCardFace(ctx, card, style, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
    }

    const texture = this.configureTexture(canvas);
    this.faceTextures.set(cacheKey, texture);

    // Upgrade seamlessly to the high-res baked classic engraved WebP asset!
    const assetDir = FACE_STYLE_ASSET_DIR[style];
    if (assetDir && typeof Image !== 'undefined') {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (this.faceTextures.get(cacheKey) !== texture) return;
        const c = canvas.getContext('2d');
        if (!c) return;
        c.clearRect(0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
        c.drawImage(img, 0, 0, CARD_TEX_WIDTH, CARD_TEX_HEIGHT);
        texture.needsUpdate = true;
      };
      img.src = `${assetDir}/${card.id}.webp`;
    }

    return texture;
  }

  public getBackTexture(style: BackStyleId): THREE.CanvasTexture {
    const existing = this.backTextures.get(style);
    if (existing) return existing;

    const canvas = createCanvas(CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      renderCardBack(ctx, style, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
    }

    const texture = this.configureTexture(canvas);
    this.backTextures.set(style, texture);

    const backAssetUrl = BACK_STYLE_ASSET_URL[style];
    if (backAssetUrl && typeof Image !== 'undefined') {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (this.backTextures.get(style) !== texture) return;
        const c = canvas.getContext('2d');
        if (!c) return;
        c.clearRect(0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
        c.drawImage(img, 0, 0, CARD_BACK_TEX_WIDTH, CARD_BACK_TEX_HEIGHT);
        texture.needsUpdate = true;
      };
      img.src = backAssetUrl;
    }

    return texture;
  }

  public getPreviewDataUrl(kind: 'face', style: FaceStyleId): string;
  public getPreviewDataUrl(kind: 'back', style: BackStyleId): string;
  public getPreviewDataUrl(
    kind: 'face' | 'back',
    style: FaceStyleId | BackStyleId,
  ): string {
    const cacheKey = `${kind}:${style}`;
    const existing = this.previewUrls.get(cacheKey);
    if (existing) return existing;

    const canvas = createCanvas(PREVIEW_WIDTH, PREVIEW_HEIGHT);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (kind === 'face') {
        renderCardFace(
          ctx,
          PREVIEW_HERO_CARD,
          style as FaceStyleId,
          PREVIEW_WIDTH,
          PREVIEW_HEIGHT,
        );
      } else {
        renderCardBack(
          ctx,
          style as BackStyleId,
          PREVIEW_WIDTH,
          PREVIEW_HEIGHT,
        );
      }
    }

    const url = canvas.toDataURL('image/png');
    this.previewUrls.set(cacheKey, url);
    return url;
  }

  public dispose(): void {
    for (const texture of this.faceTextures.values()) {
      texture.dispose();
    }
    for (const texture of this.backTextures.values()) {
      texture.dispose();
    }
    this.faceTextures.clear();
    this.backTextures.clear();
    this.previewUrls.clear();
  }
}
