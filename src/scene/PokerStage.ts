import * as THREE from 'three';
import { CardAudioEngine } from '../audio/cardAudio';
import {
  blendFrameStates,
  evaluateAct,
  evaluateShowreel,
  getActSoundCues,
} from '../choreography/timeline';
import { CardTextureCache } from '../textures/textureCache';
import {
  BACK_STYLES,
  BackStyleId,
  buildStandardDeck,
  CardSpec,
  DECK_SIZE,
  DEFAULT_ORGANIC_PARAMS,
  EffectId,
  EFFECTS,
  FACE_STYLES,
  FaceStyleId,
  FrameState,
  getEffectMeta,
  LightingPresetId,
  OrganicParams,
  PlaybackMode,
  TOTAL_SHOWREEL_DURATION,
} from '../types/poker';
import {
  applyCardDeformShader,
  CardDeformUniforms,
  createCardDeformUniforms,
  createPokerCardGeometry,
} from './CardGeometry';
import {
  createCardLinenNormalTexture,
  createContactShadowAoMaterial,
  createStudioCompositeMaterial,
} from './StudioPostFx';

export interface StageSnapshot {
  mode: PlaybackMode;
  actId: EffectId;
  localTime: number;
  actDuration: number;
  globalTime: number;
  totalDuration: number;
  isPlaying: boolean;
  speed: number;
  faceStyle: FaceStyleId;
  backStyle: BackStyleId;
  lightingPreset: LightingPresetId;
  isMuted: boolean;
  selectedCardIndex: number | null;
  selectedCardLabel: string | null;
  manualCurl: number | null;
  hasCameraOffset: boolean;
  seed: number;
  organicParams: OrganicParams;
}

export interface PokerStudioDebugApi {
  jumpTo: (actId: EffectId, localTime: number) => void;
  setPaused: (paused: boolean) => void;
  setFaceStyle: (style: FaceStyleId) => void;
  setBackStyle: (style: BackStyleId) => void;
  setLightingPreset: (preset: LightingPresetId) => void;
  setManualCurl: (curl: number | null) => void;
  setSelectedCard: (index: number | null) => void;
  setSeed: (seed: number) => void;
  setOrganicParams: (patch: Partial<OrganicParams>) => void;
  randomizeHandFeel: () => void;
  getState: () => StageSnapshot;
}

declare global {
  interface Window {
    __POKER_STUDIO__?: PokerStudioDebugApi;
  }
}

interface CardRig {
  spec: CardSpec;
  mesh: THREE.Mesh;
  faceMat: THREE.MeshPhysicalMaterial;
  backMat: THREE.MeshPhysicalMaterial;
  edgeMat: THREE.MeshStandardMaterial;
  depthMat: THREE.MeshDepthMaterial;
  uniforms: CardDeformUniforms;
}

const PICKABLE_ACTS = new Set<EffectId>([
  'three-row-gather',
  'ribbon-wave',
  'table-spiral',
  'grand-finale',
]);

const ACT_START_TIMES: Record<EffectId, number> = (() => {
  const map = {} as Record<EffectId, number>;
  let acc = 0;
  for (const eff of EFFECTS) {
    map[eff.id] = acc;
    acc += eff.duration;
  }
  return map;
})();

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface LightingConfig {
  tableColor: string;
  tableRoughness: number;
  tableEnvIntensity: number;
  skyHorizon: string;
  skyMid: string;
  skyTop: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  keyShadowRadius: number;
  aoColor: string;
  aoIntensity: number;
  aoPos: [number, number, number];
  aoShadowRadius: number;
  spotColor: string;
  spotIntensity: number;
  spotAngle: number;
  spotPenumbra: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  rimPos: [number, number, number];
  exposure: number;
  cardEnvIntensity: number;
  shadowTint: string;
  aoStrength: number;
  contactShadowStrength: number;
  vignetteStrength: number;
}

const LIGHTING_CONFIGS: Record<LightingPresetId, LightingConfig> = {
  'warm-linen': {
    tableColor: '#998d7b',
    tableRoughness: 0.92,
    tableEnvIntensity: 0.14,
    skyHorizon: '#857a6a',
    skyMid: '#72685a',
    skyTop: '#5c5347',
    fogColor: '#827767',
    fogNear: 16,
    fogFar: 48,
    keyColor: '#fff1db',
    keyIntensity: 0.98,
    keyPos: [5.2, 6.8, 4.8],
    keyShadowRadius: 4.5,
    aoColor: '#fff7ea',
    aoIntensity: 0.30,
    aoPos: [-1.4, 11.4, -0.8],
    aoShadowRadius: 6.5,
    spotColor: '#fff5e4',
    spotIntensity: 0.24,
    spotAngle: 0.54,
    spotPenumbra: 0.96,
    hemiSky: '#efe6d6',
    hemiGround: '#595044',
    hemiIntensity: 0.34,
    rimColor: '#ffdfb0',
    rimIntensity: 0.34,
    rimPos: [-5.8, 4.2, -5.8],
    exposure: 0.94,
    cardEnvIntensity: 0.42,
    shadowTint: '#362d22',
    aoStrength: 0.62,
    contactShadowStrength: 0.54,
    vignetteStrength: 0.16,
  },
  'casino-felt': {
    tableColor: '#24583f',
    tableRoughness: 0.94,
    tableEnvIntensity: 0.12,
    skyHorizon: '#153626',
    skyMid: '#0f271b',
    skyTop: '#091911',
    fogColor: '#133022',
    fogNear: 15,
    fogFar: 44,
    keyColor: '#ffecd0',
    keyIntensity: 1.06,
    keyPos: [4.8, 7.2, 4.4],
    keyShadowRadius: 4.2,
    aoColor: '#fff2de',
    aoIntensity: 0.32,
    aoPos: [-1.2, 11.4, -0.6],
    aoShadowRadius: 6.2,
    spotColor: '#ffebd0',
    spotIntensity: 0.34,
    spotAngle: 0.48,
    spotPenumbra: 0.94,
    hemiSky: '#dde8e0',
    hemiGround: '#143123',
    hemiIntensity: 0.25,
    rimColor: '#ffd9a2',
    rimIntensity: 0.38,
    rimPos: [-5.4, 4.2, -5.8],
    exposure: 0.96,
    cardEnvIntensity: 0.38,
    shadowTint: '#0e281b',
    aoStrength: 0.68,
    contactShadowStrength: 0.58,
    vignetteStrength: 0.22,
  },
  'walnut-lounge': {
    tableColor: '#4e3a2c',
    tableRoughness: 0.87,
    tableEnvIntensity: 0.16,
    skyHorizon: '#31241b',
    skyMid: '#231a13',
    skyTop: '#150f0b',
    fogColor: '#2b2018',
    fogNear: 15,
    fogFar: 44,
    keyColor: '#ffe0b8',
    keyIntensity: 1.12,
    keyPos: [5.4, 6.4, 4.4],
    keyShadowRadius: 4.8,
    aoColor: '#ffefd6',
    aoIntensity: 0.28,
    aoPos: [-1.4, 11.0, -0.7],
    aoShadowRadius: 6.8,
    spotColor: '#ffe3be',
    spotIntensity: 0.30,
    spotAngle: 0.48,
    spotPenumbra: 0.95,
    hemiSky: '#e8d8c2',
    hemiGround: '#241911',
    hemiIntensity: 0.23,
    rimColor: '#ffc67a',
    rimIntensity: 0.48,
    rimPos: [-5.8, 3.8, -5.6],
    exposure: 0.96,
    cardEnvIntensity: 0.46,
    shadowTint: '#241911',
    aoStrength: 0.68,
    contactShadowStrength: 0.60,
    vignetteStrength: 0.24,
  },
  'noir-stage': {
    tableColor: '#2d3139',
    tableRoughness: 0.88,
    tableEnvIntensity: 0.18,
    skyHorizon: '#181b21',
    skyMid: '#111419',
    skyTop: '#090b0e',
    fogColor: '#15181e',
    fogNear: 14,
    fogFar: 42,
    keyColor: '#f6f1e8',
    keyIntensity: 1.14,
    keyPos: [4.8, 6.8, 4.2],
    keyShadowRadius: 4.2,
    aoColor: '#ecf1fa',
    aoIntensity: 0.28,
    aoPos: [-1.4, 11.4, -0.7],
    aoShadowRadius: 6.2,
    spotColor: '#fffaf0',
    spotIntensity: 0.38,
    spotAngle: 0.42,
    spotPenumbra: 0.90,
    hemiSky: '#cfdcf0',
    hemiGround: '#14171d',
    hemiIntensity: 0.20,
    rimColor: '#98c0ff',
    rimIntensity: 0.56,
    rimPos: [-5.6, 4.0, -5.8],
    exposure: 0.98,
    cardEnvIntensity: 0.50,
    shadowTint: '#141922',
    aoStrength: 0.72,
    contactShadowStrength: 0.64,
    vignetteStrength: 0.26,
  },
  'gallery-ivory': {
    tableColor: '#bcb3a3',
    tableRoughness: 0.92,
    tableEnvIntensity: 0.14,
    skyHorizon: '#b1a898',
    skyMid: '#9f9686',
    skyTop: '#877e6f',
    fogColor: '#ada494',
    fogNear: 16,
    fogFar: 48,
    keyColor: '#fff5e8',
    keyIntensity: 0.92,
    keyPos: [5.2, 7.2, 4.8],
    keyShadowRadius: 5.0,
    aoColor: '#fff9f0',
    aoIntensity: 0.28,
    aoPos: [-1.6, 11.4, -0.9],
    aoShadowRadius: 7.0,
    spotColor: '#fff9ee',
    spotIntensity: 0.22,
    spotAngle: 0.58,
    spotPenumbra: 0.98,
    hemiSky: '#f5eee2',
    hemiGround: '#82796a',
    hemiIntensity: 0.38,
    rimColor: '#ffe4c0',
    rimIntensity: 0.30,
    rimPos: [-5.8, 4.5, -6.0],
    exposure: 0.92,
    cardEnvIntensity: 0.38,
    shadowTint: '#3f382e',
    aoStrength: 0.60,
    contactShadowStrength: 0.52,
    vignetteStrength: 0.14,
  },
};

function createStudioSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uHorizonColor: { value: new THREE.Color('#857a6a') },
      uMidColor: { value: new THREE.Color('#72685a') },
      uTopColor: { value: new THREE.Color('#5c5347') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizonColor;
      uniform vec3 uMidColor;
      uniform vec3 uTopColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.26, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.68, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Generates an isotropic, moire-free matte felt / wool micro-nap texture
 * so the PBR tabletop scatters softbox light organically at every camera angle.
 */
function createTabletopGrainTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  let state = 133791;
  const nextRand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };

  // Build coarse soft felt cloud layer (64x64) + fine isotropic fiber nap (256x256) with zero periodic grid
  const coarseSize = 64;
  const coarse = new Float32Array(coarseSize * coarseSize);
  for (let i = 0; i < coarse.length; i++) {
    coarse[i] = (nextRand() - 0.5) * 10;
  }

  for (let y = 0; y < size; y++) {
    const gy = (y / size) * coarseSize;
    const y0 = Math.floor(gy) % coarseSize;
    const y1 = (y0 + 1) % coarseSize;
    const fy = gy - Math.floor(gy);
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * coarseSize;
      const x0 = Math.floor(gx) % coarseSize;
      const x1 = (x0 + 1) % coarseSize;
      const fx = gx - Math.floor(gx);

      const c00 = coarse[y0 * coarseSize + x0];
      const c10 = coarse[y0 * coarseSize + x1];
      const c01 = coarse[y1 * coarseSize + x0];
      const c11 = coarse[y1 * coarseSize + x1];
      const softCloud =
        (c00 * (1 - fx) + c10 * fx) * (1 - fy) +
        (c01 * (1 - fx) + c11 * fx) * fy;

      const fineNap = (nextRand() - 0.5) * 11;
      const v = clamp(Math.round(244 + softCloud + fineNap), 224, 255);
      const idx = (y * size + x) * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createGaussianBlurMaterial(isFinalOutput: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: isFinalOutput,
    uniforms: {
      uTex: { value: null as THREE.Texture | null },
      uDirection: { value: new THREE.Vector2(1, 0) },
      uTexelSize: { value: new THREE.Vector2(1 / 640, 1 / 360) },
      uRadius: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      uniform vec2 uDirection;
      uniform vec2 uTexelSize;
      uniform float uRadius;
      varying vec2 vUv;

      void main() {
        vec2 stepUv = uDirection * uTexelSize * uRadius;
        vec4 acc = texture2D(uTex, vUv) * 0.19648255;
        acc += texture2D(uTex, vUv + stepUv * 1.4117647) * 0.29690696;
        acc += texture2D(uTex, vUv - stepUv * 1.4117647) * 0.29690696;
        acc += texture2D(uTex, vUv + stepUv * 3.2941176) * 0.09447040;
        acc += texture2D(uTex, vUv - stepUv * 3.2941176) * 0.09447040;
        acc += texture2D(uTex, vUv + stepUv * 5.1764706) * 0.01038136;
        acc += texture2D(uTex, vUv - stepUv * 5.1764706) * 0.01038136;
        gl_FragColor = vec4(acc.rgb, 1.0);
        ${isFinalOutput ? '#include <tonemapping_fragment>\n#include <colorspace_fragment>' : ''}
      }
    `,
  });
}

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  // Dark studio negative-fill room (industry product photography standard):
  // Provides genuine specular/Fresnel contrast on 45° beveled card edges & tilting faces!
  envScene.background = new THREE.Color('#282521');

  // Overhead diffused warm softbox (gentle satin sheen across flat/tilting cards)
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 11),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff9ee').multiplyScalar(1.85) }),
  );
  topBox.position.set(0.8, 8.2, 1.4);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  // Raking key studio strip softbox (front-right, lower angle catches beveled edges & curls!)
  const keyBox = new THREE.Mesh(
    new THREE.PlaneGeometry(6.5, 9),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3dc').multiplyScalar(2.6) }),
  );
  keyBox.position.set(8.2, 4.6, 5.2);
  keyBox.lookAt(0, 0, 0);
  envScene.add(keyBox);

  // Soft cool-ivory bounce card (left side for balanced modeling contrast)
  const fillBox = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 7.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8effa').multiplyScalar(0.95) }),
  );
  fillBox.position.set(-8.8, 4.0, 2.2);
  fillBox.lookAt(0, 0, 0);
  envScene.add(fillBox);

  // Warm rim strip behind table (lights the far beveled rim of stacked & fanned cards)
  const rimBox = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 4.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2b5').multiplyScalar(1.65) }),
  );
  rimBox.position.set(-2.4, 3.8, -8.8);
  rimBox.lookAt(0, 0, 0);
  envScene.add(rimBox);

  const envRT = pmrem.fromScene(envScene, 0.035);
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return envRT;
}

/**
 * Generates a realistic 3-ply blue-core playing card paper edge texture
 * (gentle compressed beveled seams + cream-white outer plies + whisper blue-core ply).
 * Paired with shader fwidth() Nyquist band-limiting so stacked 54-card edges stay 100% moiré-free!
 */
function createCardEdgeTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Outer warm-white paper plies
  ctx.fillStyle = '#f2efe8';
  ctx.fillRect(0, 0, 64, 32);

  // Subtle compressed bevel shoulder shading (low contrast so stacked cards never zebra-stripe)
  ctx.fillStyle = '#e3ded4';
  ctx.fillRect(0, 0, 64, 3);
  ctx.fillRect(0, 29, 64, 3);

  // Authentic whisper-faint blue-core paper center ply (蓝芯防窥纸芯)
  ctx.fillStyle = '#cfd6de';
  ctx.fillRect(0, 14, 64, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function getEdgeColorHex(faceStyle: FaceStyleId, backStyle: BackStyleId): string {
  const faceMeta = FACE_STYLES.find((f) => f.id === faceStyle);
  const backMeta = BACK_STYLES.find((b) => b.id === backStyle);
  if (faceStyle === 'vintage-1890') return faceMeta?.edgeColor ?? '#dfd1b4';
  if (backStyle === 'imperial-1911' || backStyle === 'piatnik-vintage') {
    return backMeta?.edgeColor ?? '#decda8';
  }
  return faceMeta?.edgeColor ?? '#f0eee8';
}

export class PokerStage {
  private readonly container: HTMLElement;
  private readonly onSnapshot: (snap: StageSnapshot) => void;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly studioGroup: THREE.Group;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly edgeTexture: THREE.CanvasTexture | null;
  private readonly cardLinenNormalTex: THREE.CanvasTexture | null;
  private readonly tableGrainTexture: THREE.CanvasTexture | null;
  private readonly skyBgColor = new THREE.Color('#8d8170');
  private readonly sceneFog: THREE.Fog;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly tabletopMat: THREE.MeshStandardMaterial;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly aoOverheadLight: THREE.DirectionalLight;
  private readonly poolSpot: THREE.SpotLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;

  private readonly deck: CardSpec[];
  private readonly cardGeometry: THREE.BufferGeometry;
  private readonly cards: CardRig[] = [];
  private readonly cardMeshes: THREE.Mesh[] = [];

  private readonly textureCache: CardTextureCache;
  private readonly audio: CardAudioEngine;

  // Full-resolution 4x MSAA HDR + 32-bit DepthTexture SSCS/HBAO + 2-pass selective DOF resources
  private readonly supportsDepthPostFx: boolean;
  private rtColorMsaa: THREE.WebGLRenderTarget;
  private rtMain: THREE.WebGLRenderTarget;
  private rtAo: THREE.WebGLRenderTarget;
  private rtScene: THREE.WebGLRenderTarget;
  private rtBlurH: THREE.WebGLRenderTarget;
  private readonly postScene: THREE.Scene;
  private readonly postCamera: THREE.OrthographicCamera;
  private readonly postQuad: THREE.Mesh;
  private readonly contactShadowAoMat: THREE.ShaderMaterial;
  private readonly compositeMat: THREE.ShaderMaterial;
  private readonly blurPassMat: THREE.ShaderMaterial;
  private readonly blurOutputMat: THREE.ShaderMaterial;
  private readonly tmpLightViewDir = new THREE.Vector3();

  // Playback state
  private mode: PlaybackMode = 'showreel';
  private actId: EffectId = 'three-row-gather';
  private localTime = 0;
  private globalTime = 0;
  private isPlaying = true;
  private speed = 1.0;
  private faceStyle: FaceStyleId = 'china-classic';
  private backStyle: BackStyleId = 'yaoji-958';
  private lightingPreset: LightingPresetId = 'warm-linen';
  private selectedCardIndex: number | null = null;
  private manualCurl: number | null = null;
  private organicSeed = Math.floor(Math.random() * 9000) + 100;
  private organicParams: OrganicParams = { ...DEFAULT_ORGANIC_PARAMS };

  // Cross-act blend state
  private currentFrame: FrameState | null = null;
  private transitionFrom: FrameState | null = null;
  private transitionTimer = 0;
  private readonly transitionDuration = 0.42;

  // Audio cue tracking
  private lastAudioActId: EffectId = 'three-row-gather';
  private lastAudioLocalTime = -1;
  private readonly firedCueIds = new Set<string>();

  // Camera orbit & zoom interaction
  private orbitYaw = 0;
  private orbitPitch = 0;
  private orbitZoom = 1.0;
  private targetOrbitYaw = 0;
  private targetOrbitPitch = 0;
  private targetOrbitZoom = 1.0;
  private isDragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerMovedDist = 0;

  // Raycaster & scratch vectors
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly tmpBasePos = new THREE.Vector3();
  private readonly tmpTarget = new THREE.Vector3();
  private readonly tmpOffset = new THREE.Vector3();
  private readonly tmpSpherical = new THREE.Spherical();

  // Loop & resize lifecycle
  private rafId = 0;
  private lastPerfTime = 0;
  private lastHudSyncTime = 0;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLElement, onSnapshot: (snap: StageSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    // PCFShadowMap honors light.shadow.radius for silky diffused studio penumbras (unlike PCFSoftShadowMap)
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.skyBgColor;
    this.sceneFog = new THREE.Fog('#8d8170', 18, 54);
    this.scene.fog = this.sceneFog;
    this.envRT = createStudioEnvironment(this.renderer);
    this.scene.environment = this.envRT.texture;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.edgeTexture = createCardEdgeTexture(maxAniso);
    this.cardLinenNormalTex = createCardLinenNormalTexture(maxAniso);
    this.tableGrainTexture = createTabletopGrainTexture(maxAniso);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    // Tight near/far (0.25..75) maximizes 32-bit DepthTexture precision for 0.0056 card-overlap contact shadows!
    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.25, 75);
    this.camera.position.set(0, 8.5, 4.5);

    this.textureCache = new CardTextureCache(
      Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    );
    this.audio = new CardAudioEngine();

    // Studio environment: cyclorama sky dome + light-responsive matte PBR tabletop
    this.studioGroup = new THREE.Group();
    this.skyMat = createStudioSkyMaterial();
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(58, 32, 20),
      this.skyMat
    );
    skyDome.renderOrder = -2;
    this.studioGroup.add(skyDome);

    this.tabletopMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9e9280'),
      map: this.tableGrainTexture,
      bumpMap: this.tableGrainTexture,
      bumpScale: 0.0014,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.18,
    });
    const tabletop = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      this.tabletopMat
    );
    tabletop.rotation.x = -Math.PI / 2;
    tabletop.position.y = -0.002;
    tabletop.receiveShadow = true;
    tabletop.renderOrder = -1;
    this.studioGroup.add(tabletop);

    this.scene.add(this.studioGroup);

    // Multi-source large-softbox studio lighting rig with feathered PCF penumbras
    // Two offset softbox shadow casters create a grounded contact core + silky outer penumbra
    this.keyLight = new THREE.DirectionalLight('#fff2de', 0.98);
    this.keyLight.position.set(5.2, 6.8, 4.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.left = -6.8;
    this.keyLight.shadow.camera.right = 6.8;
    this.keyLight.shadow.camera.top = 6.8;
    this.keyLight.shadow.camera.bottom = -6.8;
    this.keyLight.shadow.camera.near = 1.5;
    this.keyLight.shadow.camera.far = 26;
    this.keyLight.shadow.bias = -0.00024;
    this.keyLight.shadow.normalBias = 0.0022;
    this.keyLight.shadow.radius = 7.5;
    this.scene.add(this.keyLight);

    this.aoOverheadLight = new THREE.DirectionalLight('#fff8ee', 0.26);
    this.aoOverheadLight.position.set(-1.8, 11.2, -1.0);
    this.aoOverheadLight.castShadow = true;
    this.aoOverheadLight.shadow.mapSize.set(1024, 1024);
    this.aoOverheadLight.shadow.camera.left = -6.8;
    this.aoOverheadLight.shadow.camera.right = 6.8;
    this.aoOverheadLight.shadow.camera.top = 6.8;
    this.aoOverheadLight.shadow.camera.bottom = -6.8;
    this.aoOverheadLight.shadow.camera.near = 2.0;
    this.aoOverheadLight.shadow.camera.far = 24;
    this.aoOverheadLight.shadow.bias = -0.00024;
    this.aoOverheadLight.shadow.normalBias = 0.0025;
    this.aoOverheadLight.shadow.radius = 9.5;
    this.scene.add(this.aoOverheadLight);

    // Overhead softbox light pool (decay=0 keeps aerial cards evenly lit while creating natural tabletop falloff)
    this.poolSpot = new THREE.SpotLight('#fff6e8', 0.38, 0, 0.56, 0.96, 0);
    this.poolSpot.position.set(0, 12.5, 0.5);
    this.poolSpot.target.position.set(0, 0, 0);
    this.scene.add(this.poolSpot);
    this.scene.add(this.poolSpot.target);

    this.hemiLight = new THREE.HemisphereLight('#f6eee0', '#6c6254', 0.56);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight('#ffe0b5', 0.34);
    this.rimLight.position.set(-5.6, 4.8, -6.0);
    this.scene.add(this.rimLight);

    // Build shared 3D rounded card geometry + 54 individually GPU-deformable cards
    this.deck = buildStandardDeck();
    this.cardGeometry = createPokerCardGeometry();
    const sharedBackTex = this.textureCache.getBackTexture(this.backStyle);
    const initialEdgeColor = new THREE.Color(
      getEdgeColorHex(this.faceStyle, this.backStyle)
    );

    const cardPaperAlbedo = new THREE.Color('#f7f5f0');
    const linenNormalScale = new THREE.Vector2(0.02, 0.02);

    for (let i = 0; i < DECK_SIZE; i++) {
      const spec = this.deck[i];
      const uniforms = createCardDeformUniforms();
      const faceTex = this.textureCache.getFaceTexture(spec, this.faceStyle);

      const faceMat = new THREE.MeshPhysicalMaterial({
        color: cardPaperAlbedo.clone(),
        map: faceTex,
        normalMap: this.cardLinenNormalTex,
        normalScale: linenNormalScale.clone(),
        roughness: 0.40,
        metalness: 0.0,
        ior: 1.48,
        clearcoat: 0.34,
        clearcoatRoughness: 0.26,
        envMapIntensity: 0.42,
      });
      const backMat = new THREE.MeshPhysicalMaterial({
        color: cardPaperAlbedo.clone(),
        map: sharedBackTex,
        normalMap: this.cardLinenNormalTex,
        normalScale: linenNormalScale.clone(),
        roughness: 0.40,
        metalness: 0.0,
        ior: 1.48,
        clearcoat: 0.34,
        clearcoatRoughness: 0.26,
        envMapIntensity: 0.42,
      });
      const edgeMat = new THREE.MeshStandardMaterial({
        color: initialEdgeColor.clone(),
        map: this.edgeTexture,
        roughness: 0.72,
        metalness: 0.02,
        envMapIntensity: 0.32,
      });
      const depthMat = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
      });

      applyCardDeformShader(faceMat, uniforms, true, true, false);
      applyCardDeformShader(backMat, uniforms, true, true, false);
      applyCardDeformShader(edgeMat, uniforms, true, false, true);
      applyCardDeformShader(depthMat, uniforms, false, false, false);

      const mesh = new THREE.Mesh(this.cardGeometry, [faceMat, backMat, edgeMat]);
      // Match choreography's exact 'YXZ' Euler convention (yaw -> pitch -> card flip)
      mesh.rotation.order = 'YXZ';
      mesh.customDepthMaterial = depthMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.userData.cardIndex = i;

      this.scene.add(mesh);
      this.cardMeshes.push(mesh);
      this.cards.push({
        spec,
        mesh,
        faceMat,
        backMat,
        edgeMat,
        depthMat,
        uniforms,
      });
    }

    // Initialize full-res HDR + 32-bit DepthTexture SSCS/HBAO + 2-pass selective DOF render targets
    this.supportsDepthPostFx = this.renderer.capabilities.isWebGL2;
    const rtType = this.supportsDepthPostFx
      ? THREE.HalfFloatType
      : THREE.UnsignedByteType;
    const dpr = this.renderer.getPixelRatio();
    const fullW = Math.max(256, Math.floor(width * dpr));
    const fullH = Math.max(256, Math.floor(height * dpr));
    const rtW = Math.max(256, Math.floor(width * 0.5));
    const rtH = Math.max(256, Math.floor(height * 0.5));
    const rtOptions: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: rtType,
      depthBuffer: true,
    };

    const mainDepthTex = new THREE.DepthTexture(fullW, fullH, THREE.FloatType);
    mainDepthTex.minFilter = THREE.NearestFilter;
    mainDepthTex.magFilter = THREE.NearestFilter;
    // WebGL2 hardware 4x MSAA color target eliminates geometric & stacked-edge moiré!
    this.rtColorMsaa = new THREE.WebGLRenderTarget(fullW, fullH, {
      ...rtOptions,
      samples: this.supportsDepthPostFx ? 4 : 0,
    });
    // Lightweight 32-bit float DepthTexture target for full-res SSCS & Micro-HBAO
    this.rtMain = new THREE.WebGLRenderTarget(fullW, fullH, {
      ...rtOptions,
      type: THREE.UnsignedByteType,
      depthTexture: mainDepthTex,
    });
    this.rtAo = new THREE.WebGLRenderTarget(fullW, fullH, {
      ...rtOptions,
      depthBuffer: false,
    });
    this.rtScene = new THREE.WebGLRenderTarget(rtW, rtH, rtOptions);
    this.rtBlurH = new THREE.WebGLRenderTarget(rtW, rtH, {
      ...rtOptions,
      depthBuffer: false,
    });

    this.contactShadowAoMat = createContactShadowAoMaterial();
    this.compositeMat = createStudioCompositeMaterial();
    this.blurPassMat = createGaussianBlurMaterial(false);
    this.blurOutputMat = createGaussianBlurMaterial(true);
    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blurPassMat);
    this.postQuad.frustumCulled = false;
    this.postScene.add(this.postQuad);

    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.bindInputListeners();
    this.registerDebugApi();
    this.applyLightingConfig(LIGHTING_CONFIGS[this.lightingPreset]);

    // Render initial frame immediately and begin animation loop
    this.evaluateAndRender(0);
    this.emitSnapshot();
    this.lastPerfTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  public getPreviewDataUrl(kind: 'face', style: FaceStyleId): string;
  public getPreviewDataUrl(kind: 'back', style: BackStyleId): string;
  public getPreviewDataUrl(
    kind: 'face' | 'back',
    style: FaceStyleId | BackStyleId
  ): string {
    if (kind === 'face') {
      return this.textureCache.getPreviewDataUrl('face', style as FaceStyleId);
    }
    return this.textureCache.getPreviewDataUrl('back', style as BackStyleId);
  }

  public getSnapshot(): StageSnapshot {
    const actMeta = getEffectMeta(this.actId);
    const selectedSpec =
      this.selectedCardIndex !== null ? this.deck[this.selectedCardIndex] : null;
    const hasCameraOffset =
      Math.abs(this.targetOrbitYaw) > 0.008 ||
      Math.abs(this.targetOrbitPitch) > 0.008 ||
      Math.abs(this.targetOrbitZoom - 1.0) > 0.015;

    return {
      mode: this.mode,
      actId: this.actId,
      localTime: this.localTime,
      actDuration: actMeta.duration,
      globalTime: this.globalTime,
      totalDuration: TOTAL_SHOWREEL_DURATION,
      isPlaying: this.isPlaying,
      speed: this.speed,
      faceStyle: this.faceStyle,
      backStyle: this.backStyle,
      lightingPreset: this.lightingPreset,
      isMuted: this.audio.isMuted(),
      selectedCardIndex: this.selectedCardIndex,
      selectedCardLabel: selectedSpec ? selectedSpec.label : null,
      manualCurl: this.manualCurl,
      hasCameraOffset,
      seed: this.organicSeed,
      organicParams: { ...this.organicParams },
    };
  }

  public setMode(mode: PlaybackMode): void {
    if (this.mode === mode) return;
    this.audio.unlock();
    this.mode = mode;
    if (mode === 'showreel') {
      this.globalTime = clamp(
        ACT_START_TIMES[this.actId] + this.localTime,
        0,
        TOTAL_SHOWREEL_DURATION
      );
      this.manualCurl = null;
    }
    this.emitSnapshot();
  }

  public selectEffect(actId: EffectId, switchToSingle = true): void {
    this.audio.unlock();
    if (this.currentFrame) {
      this.transitionFrom = this.cloneFrame(this.currentFrame);
      this.transitionTimer = 0;
    }
    if (switchToSingle) {
      this.mode = 'single-effect';
    } else {
      this.globalTime = ACT_START_TIMES[actId];
    }
    this.actId = actId;
    this.localTime = 0;
    if (actId !== 'corner-peel') {
      this.manualCurl = null;
    }
    this.resetAudioCues(actId, 0);
    this.emitSnapshot();
  }

  public togglePlay(): void {
    this.audio.unlock();
    this.isPlaying = !this.isPlaying;
    this.emitSnapshot();
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    this.emitSnapshot();
  }

  public setSpeed(speed: number): void {
    this.speed = speed;
    this.emitSnapshot();
  }

  public seekNormalized(t01: number): void {
    this.audio.unlock();
    const clamped = clamp(t01, 0, 1);
    this.transitionFrom = null;

    if (this.mode === 'showreel') {
      this.globalTime = clamped * TOTAL_SHOWREEL_DURATION;
      const ev = evaluateShowreel(this.globalTime);
      this.actId = ev.actId;
      this.localTime = ev.localTime;
      this.markPastCuesFired(ev.actId, ev.localTime);
    } else {
      const dur = getEffectMeta(this.actId).duration;
      this.localTime = clamped * dur;
      this.markPastCuesFired(this.actId, this.localTime);
    }

    this.evaluateAndRender(0);
    this.emitSnapshot();
  }

  public setFaceStyle(style: FaceStyleId): void {
    if (this.faceStyle === style) return;
    this.faceStyle = style;
    const isVintage = style === 'vintage-1890';
    const edgeColor = new THREE.Color(getEdgeColorHex(this.faceStyle, this.backStyle));

    for (let i = 0; i < DECK_SIZE; i++) {
      const rig = this.cards[i];
      rig.faceMat.map = this.textureCache.getFaceTexture(rig.spec, style);
      rig.faceMat.roughness = isVintage ? 0.54 : 0.4;
      rig.faceMat.metalness = 0.0;
      rig.faceMat.clearcoat = isVintage ? 0.14 : 0.34;
      rig.edgeMat.color.copy(edgeColor);
      rig.edgeMat.roughness = 0.78;
      rig.edgeMat.metalness = 0.0;
    }
    this.emitSnapshot();
  }

  public setBackStyle(style: BackStyleId): void {
    if (this.backStyle === style) return;
    this.backStyle = style;
    const sharedBack = this.textureCache.getBackTexture(style);
    const isAntique = style === 'imperial-1911' || style === 'piatnik-vintage';
    const edgeColor = new THREE.Color(getEdgeColorHex(this.faceStyle, this.backStyle));

    for (let i = 0; i < DECK_SIZE; i++) {
      const rig = this.cards[i];
      rig.backMat.map = sharedBack;
      rig.backMat.roughness = isAntique ? 0.52 : 0.4;
      rig.backMat.metalness = 0.0;
      rig.backMat.clearcoat = isAntique ? 0.16 : 0.34;
      rig.edgeMat.color.copy(edgeColor);
      rig.edgeMat.roughness = 0.78;
      rig.edgeMat.metalness = 0.0;
    }
    this.emitSnapshot();
  }

  public setLightingPreset(preset: LightingPresetId): void {
    if (this.lightingPreset === preset) return;
    this.lightingPreset = preset;
    this.applyLightingConfig(LIGHTING_CONFIGS[preset]);
    if (!this.isPlaying) {
      this.evaluateAndRender(0);
    }
    this.emitSnapshot();
  }

  private applyLightingConfig(cfg: LightingConfig): void {
    this.tabletopMat.color.set(cfg.tableColor);
    this.tabletopMat.roughness = cfg.tableRoughness;
    this.tabletopMat.envMapIntensity = cfg.tableEnvIntensity;

    this.skyMat.uniforms.uHorizonColor.value.set(cfg.skyHorizon);
    this.skyMat.uniforms.uMidColor.value.set(cfg.skyMid);
    this.skyMat.uniforms.uTopColor.value.set(cfg.skyTop);

    this.skyBgColor.set(cfg.fogColor);
    this.sceneFog.color.set(cfg.fogColor);
    this.sceneFog.near = cfg.fogNear;
    this.sceneFog.far = cfg.fogFar;

    this.keyLight.color.set(cfg.keyColor);
    this.keyLight.intensity = cfg.keyIntensity;
    this.keyLight.position.set(cfg.keyPos[0], cfg.keyPos[1], cfg.keyPos[2]);
    this.keyLight.shadow.radius = cfg.keyShadowRadius;

    this.aoOverheadLight.color.set(cfg.aoColor);
    this.aoOverheadLight.intensity = cfg.aoIntensity;
    this.aoOverheadLight.position.set(cfg.aoPos[0], cfg.aoPos[1], cfg.aoPos[2]);
    this.aoOverheadLight.shadow.radius = cfg.aoShadowRadius;

    this.poolSpot.color.set(cfg.spotColor);
    this.poolSpot.intensity = cfg.spotIntensity;
    this.poolSpot.angle = cfg.spotAngle;
    this.poolSpot.penumbra = cfg.spotPenumbra;

    this.hemiLight.color.set(cfg.hemiSky);
    this.hemiLight.groundColor.set(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    this.rimLight.color.set(cfg.rimColor);
    this.rimLight.intensity = cfg.rimIntensity;
    this.rimLight.position.set(cfg.rimPos[0], cfg.rimPos[1], cfg.rimPos[2]);

    this.renderer.toneMappingExposure = cfg.exposure;
    this.compositeMat.uniforms.uShadowTint.value.set(cfg.shadowTint);
    this.compositeMat.uniforms.uAoStrength.value = cfg.aoStrength;
    this.compositeMat.uniforms.uContactShadowStrength.value = cfg.contactShadowStrength;
    this.compositeMat.uniforms.uVignetteStrength.value = cfg.vignetteStrength;

    for (let i = 0; i < this.cards.length; i++) {
      const rig = this.cards[i];
      rig.faceMat.envMapIntensity = cfg.cardEnvIntensity;
      rig.backMat.envMapIntensity = cfg.cardEnvIntensity;
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitSnapshot();
  }

  public setManualCurl(curl: number | null): void {
    this.manualCurl = curl === null ? null : clamp(curl, 0, 1);
    if (this.actId === 'corner-peel' && !this.isPlaying) {
      this.evaluateAndRender(0);
    }
    this.emitSnapshot();
  }

  public clearSelectedCard(): void {
    this.selectedCardIndex = null;
    if (!this.isPlaying) {
      this.evaluateAndRender(0);
    }
    this.emitSnapshot();
  }

  public resetCamera(): void {
    this.targetOrbitYaw = 0;
    this.targetOrbitPitch = 0;
    this.targetOrbitZoom = 1.0;
    this.emitSnapshot();
  }

  public setSeed(seed: number): void {
    if (!Number.isFinite(seed)) return;
    this.organicSeed = Math.trunc(seed);
    this.evaluateAndRender(0);
    this.emitSnapshot();
  }

  public setOrganicParams(patch: Partial<OrganicParams>): void {
    const clampParam = (v: number | undefined, cur: number) =>
      typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 2.5) : cur;
    this.organicParams = {
      positionJitter: clampParam(patch.positionJitter, this.organicParams.positionJitter),
      angleJitter: clampParam(patch.angleJitter, this.organicParams.angleJitter),
      flipTimingJitter: clampParam(patch.flipTimingJitter, this.organicParams.flipTimingJitter),
      flipArcJitter: clampParam(patch.flipArcJitter, this.organicParams.flipArcJitter),
    };
    this.evaluateAndRender(0);
    this.emitSnapshot();
  }

  public resetOrganicParams(): void {
    this.organicParams = { ...DEFAULT_ORGANIC_PARAMS };
    this.evaluateAndRender(0);
    this.emitSnapshot();
  }

  public randomizeHandFeel(): void {
    this.audio.unlock();
    if (this.currentFrame) {
      this.transitionFrom = this.cloneFrame(this.currentFrame);
      this.transitionTimer = 0;
    }
    this.organicSeed = ((this.organicSeed * 1664525 + 1013904223) >>> 0) % 99991 + 17;
    this.audio.playCue('flick', { volume: 0.72, pitch: 1.04 });
    if (!this.isPlaying) {
      this.transitionFrom = null;
      this.evaluateAndRender(0);
    }
    this.emitSnapshot();
  }

  public jumpTo(actId: EffectId, localTime: number): void {
    const dur = getEffectMeta(actId).duration;
    this.transitionFrom = null;
    this.mode = 'single-effect';
    this.actId = actId;
    this.localTime = clamp(localTime, 0, dur);
    this.globalTime = ACT_START_TIMES[actId] + this.localTime;
    this.markPastCuesFired(actId, this.localTime);
    this.evaluateAndRender(0);
    this.emitSnapshot();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.unbindInputListeners();
    if (window.__POKER_STUDIO__) {
      delete window.__POKER_STUDIO__;
    }

    for (const rig of this.cards) {
      rig.faceMat.dispose();
      rig.backMat.dispose();
      rig.edgeMat.dispose();
      rig.depthMat.dispose();
    }
    this.cardGeometry.dispose();

    this.studioGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.postQuad.geometry.dispose();
    this.contactShadowAoMat.dispose();
    this.compositeMat.dispose();
    this.blurPassMat.dispose();
    this.blurOutputMat.dispose();
    this.rtColorMsaa.dispose();
    this.rtMain.depthTexture?.dispose();
    this.rtMain.dispose();
    this.rtAo.dispose();
    this.rtScene.dispose();
    this.rtBlurH.dispose();
    this.envRT.dispose();
    this.edgeTexture?.dispose();
    this.cardLinenNormalTex?.dispose();
    this.tableGrainTexture?.dispose();
    this.textureCache.dispose();
    this.audio.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private registerDebugApi(): void {
    window.__POKER_STUDIO__ = {
      jumpTo: (actId: EffectId, localTime: number) => {
        this.jumpTo(actId, localTime);
      },
      setPaused: (paused: boolean) => {
        this.setPlaying(!paused);
      },
      setFaceStyle: (style: FaceStyleId) => {
        this.setFaceStyle(style);
        this.evaluateAndRender(0);
      },
      setBackStyle: (style: BackStyleId) => {
        this.setBackStyle(style);
        this.evaluateAndRender(0);
      },
      setLightingPreset: (preset: LightingPresetId) => {
        this.setLightingPreset(preset);
        this.evaluateAndRender(0);
      },
      setManualCurl: (curl: number | null) => {
        this.setManualCurl(curl);
      },
      setSelectedCard: (index: number | null) => {
        this.selectedCardIndex =
          index !== null && index >= 0 && index < DECK_SIZE ? index : null;
        this.evaluateAndRender(0);
        this.emitSnapshot();
      },
      setSeed: (seed: number) => {
        this.setSeed(seed);
      },
      setOrganicParams: (patch: Partial<OrganicParams>) => {
        this.setOrganicParams(patch);
      },
      randomizeHandFeel: () => {
        this.randomizeHandFeel();
      },
      getState: () => this.getSnapshot(),
    };
  }

  private readonly tick = (now: number): void => {
    if (this.disposed) return;
    const rawDt = (now - this.lastPerfTime) * 0.001;
    this.lastPerfTime = now;
    const dt = clamp(rawDt, 0, 0.05);

    this.evaluateAndRender(dt);

    if (now - this.lastHudSyncTime >= 50) {
      this.lastHudSyncTime = now;
      this.emitSnapshot();
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  private evaluateAndRender(dt: number): void {
    // 1. Advance timeline clock (and subtly re-roll organic seed on each loop!)
    if (this.isPlaying && dt > 0) {
      const scaledDt = dt * this.speed;
      if (this.mode === 'showreel') {
        const nextGlobal = this.globalTime + scaledDt;
        if (nextGlobal >= TOTAL_SHOWREEL_DURATION) {
          this.organicSeed = ((this.organicSeed * 1664525 + 1013904223) >>> 0) % 99991 + 17;
        }
        this.globalTime = nextGlobal % TOTAL_SHOWREEL_DURATION;
      } else {
        const dur = getEffectMeta(this.actId).duration;
        const nextLocal = this.localTime + scaledDt;
        if (nextLocal >= dur) {
          if (this.currentFrame) {
            this.transitionFrom = this.cloneFrame(this.currentFrame);
            this.transitionTimer = 0;
          }
          this.organicSeed = ((this.organicSeed * 1664525 + 1013904223) >>> 0) % 99991 + 17;
        }
        this.localTime = nextLocal % dur;
      }
    }

    // 2. Evaluate choreography frame with current organic hand seed & live randomness sliders
    let targetFrame: FrameState;
    if (this.mode === 'showreel') {
      const ev = evaluateShowreel(this.globalTime, {
        selectedCardIndex: this.selectedCardIndex,
        seed: this.organicSeed,
        organic: this.organicParams,
      });
      this.actId = ev.actId;
      this.localTime = ev.localTime;
      if (this.manualCurl !== null && ev.actId === 'corner-peel') {
        targetFrame = evaluateAct(ev.actId, ev.localTime, {
          selectedCardIndex: this.selectedCardIndex,
          manualCurl: this.manualCurl,
          seed: this.organicSeed,
          organic: this.organicParams,
        });
      } else {
        targetFrame = ev.frame;
      }
    } else {
      targetFrame = evaluateAct(this.actId, this.localTime, {
        selectedCardIndex: this.selectedCardIndex,
        manualCurl: this.actId === 'corner-peel' ? this.manualCurl : null,
        seed: this.organicSeed,
        organic: this.organicParams,
      });
    }

    // 3. Apply smooth cross-act transition blend if active
    let frame = targetFrame;
    if (this.transitionFrom) {
      this.transitionTimer += dt;
      const alpha = clamp(this.transitionTimer / this.transitionDuration, 0, 1);
      if (alpha >= 1) {
        this.transitionFrom = null;
      } else {
        frame = blendFrameStates(
          this.transitionFrom,
          targetFrame,
          easeInOutCubic(alpha)
        );
      }
    }
    this.currentFrame = frame;

    // 4. Trigger synchronized procedural foley audio cues
    if (this.isPlaying && dt > 0) {
      this.processSoundCues(this.actId, this.localTime);
    }

    // 5. Damp interactive camera orbit/zoom smoothly
    const damp = dt > 0 ? 1 - Math.exp(-10 * dt) : 1;
    this.orbitYaw += (this.targetOrbitYaw - this.orbitYaw) * damp;
    this.orbitPitch += (this.targetOrbitPitch - this.orbitPitch) * damp;
    this.orbitZoom += (this.targetOrbitZoom - this.orbitZoom) * damp;

    // 6. Apply 54 card poses & GPU deformation uniforms
    const poses = frame.poses;
    const count = Math.min(poses.length, DECK_SIZE);
    for (let i = 0; i < count; i++) {
      const p = poses[i];
      const rig = this.cards[i];
      rig.mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
      rig.mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
      rig.mesh.scale.setScalar(p.scale);
      rig.uniforms.uBendX.value = p.bendX;
      rig.uniforms.uBendY.value = p.bendY;
      rig.uniforms.uCurl.value = p.curl;
      rig.uniforms.uCurlAngle.value = p.curlAngle;
      rig.uniforms.uCurlRadius.value = p.curlRadius;
    }

    // 7. Apply camera pose + interactive spherical orbit offset
    const camPose = frame.camera;
    this.tmpBasePos.set(camPose.pos[0], camPose.pos[1], camPose.pos[2]);
    this.tmpTarget.set(camPose.target[0], camPose.target[1], camPose.target[2]);

    if (
      Math.abs(this.orbitYaw) > 1e-4 ||
      Math.abs(this.orbitPitch) > 1e-4 ||
      Math.abs(this.orbitZoom - 1.0) > 1e-4
    ) {
      this.tmpOffset.subVectors(this.tmpBasePos, this.tmpTarget);
      this.tmpSpherical.setFromVector3(this.tmpOffset);
      this.tmpSpherical.theta += this.orbitYaw;
      this.tmpSpherical.phi = clamp(
        this.tmpSpherical.phi + this.orbitPitch,
        0.08,
        Math.PI * 0.485
      );
      this.tmpSpherical.radius = clamp(
        this.tmpSpherical.radius * this.orbitZoom,
        2.0,
        26.0
      );
      this.tmpOffset.setFromSpherical(this.tmpSpherical);
      this.camera.position.copy(this.tmpTarget).add(this.tmpOffset);
    } else {
      this.camera.position.copy(this.tmpBasePos);
    }

    if (Math.abs(this.camera.fov - camPose.fov) > 1e-3) {
      this.camera.fov = camPose.fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(this.tmpTarget);

    // 8. Render: Full-Res DepthTexture SSCS + Micro-HBAO (plus 2-pass selective shallow DOF when active)
    const dof = clamp(camPose.dofStrength, 0, 1);
    const heroIdx =
      camPose.heroIndex !== null &&
      camPose.heroIndex >= 0 &&
      camPose.heroIndex < DECK_SIZE
        ? camPose.heroIndex
        : null;

    if (dof > 0.005 && heroIdx !== null) {
      this.renderWithSelectiveDof(heroIdx, dof);
    } else if (this.supportsDepthPostFx) {
      this.renderWithContactShadows();
    } else {
      this.renderer.setRenderTarget(null);
      this.renderer.autoClear = true;
      this.renderer.render(this.scene, this.camera);
    }
  }

  private runContactShadowAoPass(): void {
    this.camera.updateMatrixWorld();
    this.tmpLightViewDir
      .copy(this.keyLight.position)
      .normalize()
      .transformDirection(this.camera.matrixWorldInverse);

    const invW = 1 / this.rtMain.width;
    const invH = 1 / this.rtMain.height;
    this.contactShadowAoMat.uniforms.uDepthTex.value = this.rtMain.depthTexture;
    this.contactShadowAoMat.uniforms.uProjection.value.copy(this.camera.projectionMatrix);
    this.contactShadowAoMat.uniforms.uInvProjection.value.copy(
      this.camera.projectionMatrixInverse
    );
    this.contactShadowAoMat.uniforms.uTexelSize.value.set(invW, invH);
    this.contactShadowAoMat.uniforms.uKeyLightViewDir.value.copy(this.tmpLightViewDir);

    this.postQuad.material = this.contactShadowAoMat;
    this.renderer.autoClear = true;
    this.renderer.setRenderTarget(this.rtAo);
    this.renderer.render(this.postScene, this.postCamera);
  }

  private renderWithContactShadows(): void {
    // Pass 1a: Render 4x hardware MSAA linear HDR color (+ update directional shadow maps once)
    this.renderer.autoClear = true;
    this.renderer.setRenderTarget(this.rtColorMsaa);
    this.renderer.render(this.scene, this.camera);

    // Pass 1b: Populate full-res 32-bit float DepthTexture (reusing already-updated shadow maps)
    const prevShadowAuto = this.renderer.shadowMap.autoUpdate;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setRenderTarget(this.rtMain);
    this.renderer.render(this.scene, this.camera);
    this.renderer.shadowMap.autoUpdate = prevShadowAuto;

    // Pass 2: Full-resolution Screen-Space Contact Shadows (SSCS) + Dual-Radius Micro-HBAO
    this.runContactShadowAoPass();

    // Pass 3: Edge-aware cross-bilateral denoise + physical shadow composite + ACES Filmic output
    const invW = 1 / this.rtColorMsaa.width;
    const invH = 1 / this.rtColorMsaa.height;
    this.compositeMat.transparent = false;
    this.compositeMat.uniforms.uColorTex.value = this.rtColorMsaa.texture;
    this.compositeMat.uniforms.uAoTex.value = this.rtAo.texture;
    this.compositeMat.uniforms.uTexelSize.value.set(invW, invH);
    this.compositeMat.uniforms.uApplyToneMapping.value = 1.0;

    this.postQuad.material = this.compositeMat;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  }

  private renderWithSelectiveDof(heroIdx: number, dofStrength: number): void {
    const heroMesh = this.cards[heroIdx].mesh;

    // Pass 1: Render background scene (all cards except hero) into half-res rtScene
    heroMesh.visible = false;
    this.renderer.autoClear = true;
    this.renderer.setRenderTarget(this.rtScene);
    this.renderer.render(this.scene, this.camera);

    const invW = 1 / this.rtScene.width;
    const invH = 1 / this.rtScene.height;
    this.blurPassMat.uniforms.uTexelSize.value.set(invW, invH);
    this.blurOutputMat.uniforms.uTexelSize.value.set(invW, invH);

    // Optional soft pre-blur pass for creamy wide-aperture bokeh when dofStrength is strong
    if (dofStrength > 0.25) {
      const preRadius = dofStrength * 1.35;
      this.postQuad.material = this.blurPassMat;

      this.blurPassMat.uniforms.uTex.value = this.rtScene.texture;
      this.blurPassMat.uniforms.uDirection.value.set(1, 0);
      this.blurPassMat.uniforms.uRadius.value = preRadius;
      this.renderer.setRenderTarget(this.rtBlurH);
      this.renderer.render(this.postScene, this.postCamera);

      this.blurPassMat.uniforms.uTex.value = this.rtBlurH.texture;
      this.blurPassMat.uniforms.uDirection.value.set(0, 1);
      this.blurPassMat.uniforms.uRadius.value = preRadius;
      this.renderer.setRenderTarget(this.rtScene);
      this.renderer.render(this.postScene, this.postCamera);
    }

    // Pass 2a: Horizontal wide Gaussian blur (rtScene -> rtBlurH)
    const mainRadius = dofStrength * 2.85;
    this.postQuad.material = this.blurPassMat;
    this.blurPassMat.uniforms.uTex.value = this.rtScene.texture;
    this.blurPassMat.uniforms.uDirection.value.set(1, 0);
    this.blurPassMat.uniforms.uRadius.value = mainRadius;
    this.renderer.setRenderTarget(this.rtBlurH);
    this.renderer.render(this.postScene, this.postCamera);

    // Pass 2b: Vertical wide Gaussian blur directly to screen with tone mapping + sRGB
    this.postQuad.material = this.blurOutputMat;
    this.blurOutputMat.uniforms.uTex.value = this.rtBlurH.texture;
    this.blurOutputMat.uniforms.uDirection.value.set(0, 1);
    this.blurOutputMat.uniforms.uRadius.value = mainRadius;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);

    // Pass 3: Render ONLY the razor-sharp hero card with its own SSCS/HBAO self-shadowing (e.g. inside corner-peel curl!)
    const savedBg = this.scene.background;
    this.scene.background = null;
    this.studioGroup.visible = false;
    for (let i = 0; i < DECK_SIZE; i++) {
      this.cards[i].mesh.visible = i === heroIdx;
    }

    if (this.supportsDepthPostFx) {
      const savedClearAlpha = this.renderer.getClearAlpha();
      this.renderer.setClearAlpha(0);
      this.renderer.autoClear = true;
      this.renderer.setRenderTarget(this.rtColorMsaa);
      this.renderer.render(this.scene, this.camera);

      const prevShadowAuto = this.renderer.shadowMap.autoUpdate;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.setRenderTarget(this.rtMain);
      this.renderer.render(this.scene, this.camera);
      this.renderer.shadowMap.autoUpdate = prevShadowAuto;
      this.renderer.setClearAlpha(savedClearAlpha);

      this.runContactShadowAoPass();

      const fullInvW = 1 / this.rtColorMsaa.width;
      const fullInvH = 1 / this.rtColorMsaa.height;
      this.compositeMat.transparent = true;
      this.compositeMat.uniforms.uColorTex.value = this.rtColorMsaa.texture;
      this.compositeMat.uniforms.uAoTex.value = this.rtAo.texture;
      this.compositeMat.uniforms.uTexelSize.value.set(fullInvW, fullInvH);
      this.compositeMat.uniforms.uApplyToneMapping.value = 1.0;

      this.postQuad.material = this.compositeMat;
      this.renderer.autoClear = false;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCamera);
    } else {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }

    // Restore scene visibility & state cleanly
    this.scene.background = savedBg;
    this.studioGroup.visible = true;
    for (let i = 0; i < DECK_SIZE; i++) {
      this.cards[i].mesh.visible = true;
    }
    this.renderer.autoClear = true;
  }

  private processSoundCues(actId: EffectId, localTime: number): void {
    if (actId !== this.lastAudioActId || localTime < this.lastAudioLocalTime - 0.15) {
      this.firedCueIds.clear();
      this.lastAudioActId = actId;
    }
    this.lastAudioLocalTime = localTime;

    const cues = getActSoundCues(actId);
    for (let i = 0; i < cues.length; i++) {
      const cue = cues[i];
      if (this.firedCueIds.has(cue.id)) continue;
      if (cue.time <= localTime && localTime - cue.time < 0.25) {
        this.firedCueIds.add(cue.id);
        this.audio.triggerCue(cue);
      }
    }
  }

  private resetAudioCues(actId: EffectId, localTime: number): void {
    this.firedCueIds.clear();
    this.lastAudioActId = actId;
    this.lastAudioLocalTime = localTime;
  }

  private markPastCuesFired(actId: EffectId, localTime: number): void {
    this.firedCueIds.clear();
    this.lastAudioActId = actId;
    this.lastAudioLocalTime = localTime;
    const cues = getActSoundCues(actId);
    for (let i = 0; i < cues.length; i++) {
      if (cues[i].time <= localTime) {
        this.firedCueIds.add(cues[i].id);
      }
    }
  }

  private cloneFrame(frame: FrameState): FrameState {
    return {
      poses: frame.poses.map((p) => ({
        pos: [p.pos[0], p.pos[1], p.pos[2]],
        rot: [p.rot[0], p.rot[1], p.rot[2]],
        scale: p.scale,
        bendX: p.bendX,
        bendY: p.bendY,
        curl: p.curl,
        curlAngle: p.curlAngle,
        curlRadius: p.curlRadius,
      })),
      camera: {
        pos: [frame.camera.pos[0], frame.camera.pos[1], frame.camera.pos[2]],
        target: [
          frame.camera.target[0],
          frame.camera.target[1],
          frame.camera.target[2],
        ],
        fov: frame.camera.fov,
        dofStrength: frame.camera.dofStrength,
        heroIndex: frame.camera.heroIndex,
      },
    };
  }

  private handleResize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);

    const dpr = this.renderer.getPixelRatio();
    const fullW = Math.max(256, Math.floor(width * dpr));
    const fullH = Math.max(256, Math.floor(height * dpr));
    this.rtColorMsaa.setSize(fullW, fullH);
    this.rtMain.setSize(fullW, fullH);
    this.rtAo.setSize(fullW, fullH);

    const rtW = Math.max(256, Math.floor(width * 0.5));
    const rtH = Math.max(256, Math.floor(height * 0.5));
    this.rtScene.setSize(rtW, rtH);
    this.rtBlurH.setSize(rtW, rtH);
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.audio.unlock();
    this.isDragging = true;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerMovedDist = 0;
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerMovedDist += Math.hypot(dx, dy);

    this.targetOrbitYaw = clamp(this.targetOrbitYaw - dx * 0.0045, -1.25, 1.25);
    this.targetOrbitPitch = clamp(this.targetOrbitPitch - dy * 0.0038, -0.55, 0.55);
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
      this.renderer.domElement.releasePointerCapture(e.pointerId);
    }

    const totalMove = Math.hypot(
      e.clientX - this.pointerDownX,
      e.clientY - this.pointerDownY
    );
    if (totalMove < 6 && this.pointerMovedDist < 8) {
      this.tryPickCard(e.clientX, e.clientY);
    } else {
      this.emitSnapshot();
    }
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.audio.unlock();
    const factor = Math.exp(e.deltaY * 0.0009);
    this.targetOrbitZoom = clamp(this.targetOrbitZoom * factor, 0.65, 1.55);
    this.emitSnapshot();
  };

  private tryPickCard(clientX: number, clientY: number): void {
    if (!PICKABLE_ACTS.has(this.actId)) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.cardMeshes, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.cardIndex;
      if (typeof idx === 'number' && idx >= 0 && idx < DECK_SIZE) {
        this.selectedCardIndex = idx;
        this.audio.playCue('tick', { volume: 0.45, pitch: 1.15 });
        if (!this.isPlaying) {
          this.evaluateAndRender(0);
        }
        this.emitSnapshot();
      }
    }
  }

  private bindInputListeners(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private unbindInputListeners(): void {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
  }

  private emitSnapshot(): void {
    this.onSnapshot(this.getSnapshot());
  }
}
