export type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds' | 'joker';

export type Rank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'JOKER_RED'
  | 'JOKER_BLACK';

export interface CardSpec {
  index: number;
  id: string;
  suit: Suit;
  rank: Rank;
  isRed: boolean;
  label: string;
}

export type FaceStyleId =
  | 'china-classic'
  | 'anglo-casino'
  | 'paris-portrait'
  | 'vintage-1890';

export type BackStyleId =
  | 'yaoji-958'
  | 'bicycle-rider'
  | 'casino-blue'
  | 'imperial-1911'
  | 'piatnik-vintage'
  | 'yaoji-990';

export type LightingPresetId =
  | 'warm-linen'
  | 'casino-felt'
  | 'walnut-lounge'
  | 'noir-stage'
  | 'gallery-ivory';

export interface LightingPresetMeta {
  id: LightingPresetId;
  name: string;
  enName: string;
  description: string;
  swatches: [string, string, string];
  isDarkUi: boolean;
}

export type EffectId =
  | 'three-row-gather'
  | 'charlier-sybil'
  | 'riffle-bridge'
  | 'ribbon-wave'
  | 'thumb-fan'
  | 'card-spring'
  | 'spin-snap-change'
  | 'texas-holdem'
  | 'corner-peel'
  | 'four-seat-deal'
  | 'table-spiral'
  | 'grand-finale';

export type PlaybackMode = 'showreel' | 'single-effect';

export interface FaceStyleMeta {
  id: FaceStyleId;
  name: string;
  enName: string;
  description: string;
  swatches: [string, string, string];
  edgeColor: string;
}

export interface BackStyleMeta {
  id: BackStyleId;
  name: string;
  enName: string;
  description: string;
  swatches: [string, string, string];
  edgeColor: string;
}

export interface EffectMeta {
  id: EffectId;
  order: number;
  name: string;
  enName: string;
  summary: string;
  duration: number;
}

export interface CardPose {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
  /** Arch curvature along local X (width), positive curls edges up (+Z) */
  bendX: number;
  /** Arch curvature along local Y (height), positive curls ends up (+Z) */
  bendY: number;
  /** Corner cylindrical peel progress 0..1 */
  curl: number;
  /** Crease normal angle in radians for corner peel */
  curlAngle: number;
  /** Cylinder radius for corner peel */
  curlRadius: number;
}

export interface CameraPose {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
  /** Shallow depth-of-field background blur intensity 0..1 */
  dofStrength: number;
  /** Card index rendered razor-sharp above blurred background when dofStrength > 0 */
  heroIndex: number | null;
}

export type SoundCueType =
  | 'slide'
  | 'tick'
  | 'flick'
  | 'peel'
  | 'flip'
  | 'deal'
  | 'bridge'
  | 'gather';

export interface SoundCue {
  id: string;
  time: number;
  type: SoundCueType;
  volume?: number;
  pitch?: number;
  /** Optional stereo pan (-1 = far left, 0 = center, +1 = far right) */
  pan?: number;
}

export interface OrganicParams {
  /** Position lateral/radial scatter & hand-sweep drift multiplier (0..2.5, default 1.0) */
  positionJitter: number;
  /** Yaw/pitch/roll angle imperfection multiplier (0..2.5, default 1.0) */
  angleJitter: number;
  /** Flip wave speed hesitation, clump stagger & reveal timing jitter (0..2.5, default 1.0) */
  flipTimingJitter: number;
  /** Flip lift height, roll arc, spring peak & paper flex variation (0..2.5, default 1.0) */
  flipArcJitter: number;
}

export const DEFAULT_ORGANIC_PARAMS: OrganicParams = {
  positionJitter: 1.0,
  angleJitter: 1.0,
  flipTimingJitter: 1.0,
  flipArcJitter: 1.0,
};

export interface FrameState {
  poses: CardPose[];
  camera: CameraPose;
}

export interface ActEvaluation {
  actId: EffectId;
  localTime: number;
  duration: number;
  progress: number;
  frame: FrameState;
}

export const CARD_WIDTH = 1.0;
export const CARD_HEIGHT = 1.4;
/** Realistic playing card proportion (~0.32mm on 63mm width -> ~19mm thick 54-card deck) */
export const CARD_THICKNESS = 0.0056;
export const DECK_SIZE = 54;

export const HERO_SPADE6_INDEX = 0;
export const HERO_JOKER_INDEX = 27;
export const HERO_ACE_SPADES_INDEX = 52;
export const HERO_QUEEN_INDEX = 53;

export const FACE_STYLES: readonly FaceStyleMeta[] = [
  {
    id: 'china-classic',
    name: '姚记经典牌面',
    enName: 'Yaoji Classic',
    description: '国民经典雕版牌面，传统四色人头、雕花黑桃A与彩印大王/黑白小王',
    swatches: ['#ffffff', '#141414', '#d61d24'],
    edgeColor: '#f0eee8',
  },
  {
    id: 'anglo-casino',
    name: '美式赌场典藏',
    enName: 'Anglo Casino',
    description: '经典英美赌场雕版牌面（CC0 公版），复古衬线角标、镂空花丝黑桃A与红蓝金人头',
    swatches: ['#ffffff', '#182442', '#c82028'],
    edgeColor: '#f0eee8',
  },
  {
    id: 'paris-portrait',
    name: '巴黎宫廷古典',
    enName: 'Portrait de Paris',
    description: '19 世纪法国巴黎官方版式（Portrait Officiel），古典木刻宫廷人物与优雅花色',
    swatches: ['#ffffff', '#102870', '#cc1919'],
    edgeColor: '#efece5',
  },
  {
    id: 'vintage-1890',
    name: '维多利亚古董',
    enName: 'Victorian 1890',
    description: '做旧羊皮纸卡基配暖炭黑与暗朱砂活版油墨，还原 1890 年代典藏古董牌质感',
    swatches: ['#f0e4ca', '#261e18', '#9e2326'],
    edgeColor: '#dfd1b4',
  },
] as const;

export const BACK_STYLES: readonly BackStyleMeta[] = [
  {
    id: 'yaoji-958',
    name: '姚记 958 蓝纹背',
    enName: 'Yaoji No.958',
    description: '经典深蓝白边欧式对称花丝与中心放射花徽卡背（默认）',
    swatches: ['#193b82', '#ffffff', '#0e265a'],
    edgeColor: '#f0eee8',
  },
  {
    id: 'bicycle-rider',
    name: '单车天使经典红',
    enName: 'Bicycle Rider Red',
    description: '世界最经典的单车天使骑行红背雕版纹饰与对称卷草白边',
    swatches: ['#b61b26', '#ffffff', '#7a1018'],
    edgeColor: '#f0eee8',
  },
  {
    id: 'casino-blue',
    name: '经典宝蓝花徽',
    enName: 'Casino Rosette Blue',
    description: '经典赌场满版宝蓝几何花丝与中心星芒莲花徽章（CC0 公版）',
    swatches: ['#2b549c', '#ffffff', '#19366a'],
    edgeColor: '#f0eee8',
  },
  {
    id: 'imperial-1911',
    name: '沙俄宫廷金纹',
    enName: 'Imperial 1911 Gold',
    description: '1911 年圣彼得堡皇家宫廷古董牌背原版扫描，赭金编织与拜占庭对称纹',
    swatches: ['#c98758', '#efe6d0', '#2d2721'],
    edgeColor: '#decda8',
  },
  {
    id: 'piatnik-vintage',
    name: '维也纳复古红花',
    enName: 'Piatnik Vienna 1890',
    description: '19 世纪奥匈帝国 Piatnik 维也纳老牌原版扫描，洛可可藤蔓朱红雕版',
    swatches: ['#cf3b32', '#efe1c4', '#8e221c'],
    edgeColor: '#e2d2b4',
  },
  {
    id: 'yaoji-990',
    name: '姚记 990 流纹背',
    enName: 'Yaoji No.990',
    description: '国民爆款姚记 990 标志性玫红珠光大理石流体旋涡背纹',
    swatches: ['#b81d5c', '#ffffff', '#6e0c36'],
    edgeColor: '#f0eee8',
  },
] as const;

export const LIGHTING_PRESETS: readonly LightingPresetMeta[] = [
  {
    id: 'warm-linen',
    name: '暖亚麻柔光',
    enName: 'Warm Linen',
    description: '中灰暖亚麻桌面配大尺寸柔光箱漫射，柔和护眼且凸显白底牌面',
    swatches: ['#9c8f7d', '#fff0d8', '#685d4f'],
    isDarkUi: false,
  },
  {
    id: 'casino-felt',
    name: '经典绿绒台',
    enName: 'Casino Felt',
    description: '锦标赛深墨绿绒布配头顶暖光吊灯，经典荷官牌桌光影氛围',
    swatches: ['#1f4d38', '#ffe8c4', '#0f291d'],
    isDarkUi: true,
  },
  {
    id: 'walnut-lounge',
    name: '胡桃木微光',
    enName: 'Walnut Lounge',
    description: '深胡桃木哑光台面配琥珀侧柔光与暖金轮廓光，花切大片质感',
    swatches: ['#4a372a', '#ffdcb0', '#231811'],
    isDarkUi: true,
  },
  {
    id: 'noir-stage',
    name: '暗房聚光灯',
    enName: 'Noir Spotlight',
    description: '深岩灰暗房桌面配顶置剧场柔聚光与冷银轮廓光，层次立体克制',
    swatches: ['#282b32', '#b8d4ff', '#121419'],
    isDarkUi: true,
  },
  {
    id: 'gallery-ivory',
    name: '柔白摄影棚',
    enName: 'Soft Gallery',
    description: '低眩光暖石膏灰白影棚配天幕柔光漫反射，干净通透不刺眼',
    swatches: ['#cbc2b2', '#fff7ea', '#9f9482'],
    isDarkUi: false,
  },
] as const;

/**
 * 12-Act Showcase ordered as a real-world 4-chapter card performance:
 * I. Opening, Cuts & Shuffles (01-04)
 * II. Cardistry & Close-Up Magic (05-07)
 * III. Authentic Tabletop Games & Squeeze (08-10)
 * IV. Grand Circular Mandala & Bokeh Finale (11-12)
 */
export const EFFECTS: readonly EffectMeta[] = [
  {
    id: 'three-row-gather',
    order: 1,
    name: '三行展牌合叠',
    enName: '3-Row Spread & Gather',
    summary: '54 张牌三行弧形展陈，逐行顺滑收拢为三叠并轻拍对齐成整副牌堆',
    duration: 4.0,
  },
  {
    id: 'charlier-sybil',
    order: 2,
    name: '花式切牌阵',
    enName: 'Charlier & Sybil Cut',
    summary: '经典单手查理切牌与四叠西比尔 Z 字立体展切，整块牌叠紧致利落',
    duration: 7.2,
  },
  {
    id: 'riffle-bridge',
    order: 3,
    name: '弹洗交错拱桥',
    enName: 'Riffle & Bridge',
    summary: '分叠切牌、自然小簇交错弹洗与高拱桥金边瀑布收牌',
    duration: 7.0,
  },
  {
    id: 'ribbon-wave',
    order: 4,
    name: '长条波浪翻牌',
    enName: 'Ribbon Domino Wave',
    summary: '单行手推长条展牌、低角度多米诺波浪翻面、反向回翻并合拢',
    duration: 10.5,
  },
  {
    id: 'thumb-fan',
    order: 5,
    name: '翻叠单手开扇',
    enName: 'Deck Flip & Thumb Fan',
    summary: '整叠跃起翻面、锁轴 180° 单手孔雀开扇展示、收扇并翻回牌背',
    duration: 6.5,
  },
  {
    id: 'card-spring',
    order: 6,
    name: '空中飞牌瀑布',
    enName: 'Aerial Card Spring',
    summary: '拇指蓄力抛物线连发弹牌，54 张凌空旋转飞跃后收拢拍齐',
    duration: 6.5,
  },
  {
    id: 'spin-snap-change',
    order: 7,
    name: '魔术旋切变牌',
    enName: 'Top Shot & Snap Change',
    summary: '牌顶旋射飞出景深定格，弹指瞬切将黑桃 A 瞬间幻变为红桃 Q',
    duration: 7.2,
  },
  {
    id: 'texas-holdem',
    order: 8,
    name: '德州荷官牌局',
    enName: 'Texas Hold’em Deal',
    summary: '发双人底牌、三次销牌依次翻开翻牌圈/转牌/河牌，摊牌亮底后荷官收牌',
    duration: 10.0,
  },
  {
    id: 'corner-peel',
    order: 9,
    name: '搓牌窥视翻面',
    enName: 'Corner Curl Peek',
    summary: '单牌浮出景深虚化、三拍轻弹蓄力、真实折角卷曲眯牌与翻面特写',
    duration: 9.5,
  },
  {
    id: 'four-seat-deal',
    order: 10,
    name: '四人发牌亮底',
    enName: '4-Seat Deal & Flip',
    summary: '顺时针四家滑桌发牌、四叠微差同步凌空翻牌亮底、回翻并全桌扫回',
    duration: 8.5,
  },
  {
    id: 'table-spiral',
    order: 11,
    name: '360° 螺旋牌阵',
    enName: 'Circular Lotus Spread',
    summary: '54 张牌顺时针铺展成 360° 圆形莲花牌环，环形波浪翻面后再旋收回叠',
    duration: 8.0,
  },
  {
    id: 'grand-finale',
    order: 12,
    name: '终场大展抽王',
    enName: 'Grand Finale Reveal',
    summary: '整副瞬间炸开三行大展牌，焦点 Joker 飞出景深虚化特写定格',
    duration: 6.5,
  },
] as const;

export const TOTAL_SHOWREEL_DURATION = EFFECTS.reduce((acc, e) => acc + e.duration, 0);

const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  clubs: '♣',
  diamonds: '♦',
  joker: '★',
};

export function buildStandardDeck(): CardSpec[] {
  const suits: Array<Exclude<Suit, 'joker'>> = ['spades', 'hearts', 'clubs', 'diamonds'];
  const ranks: Array<Exclude<Rank, 'JOKER_RED' | 'JOKER_BLACK'>> = [
    'A',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '10',
    'J',
    'Q',
    'K',
  ];

  const pool: Omit<CardSpec, 'index'>[] = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      const isRed = suit === 'hearts' || suit === 'diamonds';
      pool.push({
        id: `${rank}_${suit}`,
        suit,
        rank,
        isRed,
        label: `${rank}${SUIT_SYMBOL[suit]}`,
      });
    }
  }
  pool.push({
    id: 'JOKER_BLACK',
    suit: 'joker',
    rank: 'JOKER_BLACK',
    isRed: false,
    label: 'JOKER ♠',
  });
  pool.push({
    id: 'JOKER_RED',
    suit: 'joker',
    rank: 'JOKER_RED',
    isRed: true,
    label: 'JOKER ♥',
  });

  const extract = (id: string): Omit<CardSpec, 'index'> => {
    const idx = pool.findIndex((c) => c.id === id);
    if (idx < 0) throw new Error(`Missing card ${id}`);
    return pool.splice(idx, 1)[0];
  };

  // Strategic hero slots for showcase readability across all 12 acts:
  // 0  -> 6♠  (ribbon left & thumb fan top)
  // 27 -> JOKER_BLACK (grand finale middle row hero)
  // 53 -> Q♥  (top of deck: corner-peel hero & snap-change target!)
  // 52 -> A♠  (second card: snap-change initial card & Hold'em Player hole 1!)
  // Hold'em board (dealt from top 53 down to 42):
  //   53 Q♥ (Player 1), 52 A♠ (Opp 1), 51 K♥ (Player 2), 50 A♦ (Opp 2)
  //   49 Burn 1
  //   48 J♥ (Flop 1), 47 10♥ (Flop 2), 46 K♣ (Flop 3)
  //   45 Burn 2
  //   44 9♥ (Turn)
  //   43 Burn 3
  //   42 A♥ (River — Royal Flush for South player Q♥ K♥ + J♥ 10♥ A♥!)
  const ordered: Omit<CardSpec, 'index'>[] = new Array(DECK_SIZE);
  ordered[HERO_SPADE6_INDEX] = extract('6_spades');
  ordered[HERO_JOKER_INDEX] = extract('JOKER_BLACK');
  ordered[HERO_QUEEN_INDEX] = extract('Q_hearts');
  ordered[HERO_ACE_SPADES_INDEX] = extract('A_spades');
  ordered[51] = extract('K_hearts');
  ordered[50] = extract('A_diamonds');
  ordered[49] = extract('7_clubs');
  ordered[48] = extract('J_hearts');
  ordered[47] = extract('10_hearts');
  ordered[46] = extract('K_clubs');
  ordered[45] = extract('4_spades');
  ordered[44] = extract('9_hearts');
  ordered[43] = extract('5_diamonds');
  ordered[42] = extract('A_hearts');

  // Interleave remaining cards deterministically so suits & colors alternate nicely
  const interleaved: Omit<CardSpec, 'index'>[] = [];
  const stride = 7;
  const remaining = [...pool];
  let cursor = 0;
  while (remaining.length > 0) {
    cursor = (cursor + stride) % remaining.length;
    interleaved.push(remaining.splice(cursor, 1)[0]);
  }

  let fillPtr = 0;
  for (let i = 0; i < DECK_SIZE; i++) {
    if (!ordered[i]) {
      ordered[i] = interleaved[fillPtr++];
    }
  }

  return ordered.map((c, index) => ({ ...c, index }));
}

export function getEffectMeta(id: EffectId): EffectMeta {
  const found = EFFECTS.find((e) => e.id === id);
  if (!found) throw new Error(`Unknown effect id: ${id}`);
  return found;
}
