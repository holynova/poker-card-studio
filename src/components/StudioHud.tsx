import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BACK_STYLES,
  BackStyleId,
  DEFAULT_ORGANIC_PARAMS,
  EffectId,
  EFFECTS,
  FACE_STYLES,
  FaceStyleId,
  getEffectMeta,
  LIGHTING_PRESETS,
  LightingPresetId,
  OrganicParams,
  PlaybackMode,
  TOTAL_SHOWREEL_DURATION,
} from '../types/poker';
import { StageSnapshot } from '../scene/PokerStage';

declare const __APP_VERSION__: string;

const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'v1.0.0';
const REPO_URL = 'https://github.com/holynova/poker-card-studio';

export interface StylePreviews {
  faces: Record<FaceStyleId, string>;
  backs: Record<BackStyleId, string>;
}

interface StudioHudProps {
  snapshot: StageSnapshot;
  previews: StylePreviews | null;
  pureMode: boolean;
  onTogglePureMode: () => void;
  onSetMode: (mode: PlaybackMode) => void;
  onSelectEffect: (id: EffectId) => void;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onSeekNormalized: (t01: number) => void;
  onSetFaceStyle: (style: FaceStyleId) => void;
  onSetBackStyle: (style: BackStyleId) => void;
  onSetLightingPreset: (preset: LightingPresetId) => void;
  onToggleMute: () => void;
  onSetManualCurl: (curl: number | null) => void;
  onClearSelectedCard: () => void;
  onResetCamera: () => void;
  onRandomizeFeel: () => void;
  onSetOrganicParams: (patch: Partial<OrganicParams>) => void;
  onResetOrganicParams: () => void;
}

const ORGANIC_PRESETS: ReadonlyArray<{
  label: string;
  params: OrganicParams;
}> = [
  {
    label: '极简整齐',
    params: { positionJitter: 0.15, angleJitter: 0.15, flipTimingJitter: 0.15, flipArcJitter: 0.15 },
  },
  {
    label: '真实手感',
    params: { ...DEFAULT_ORGANIC_PARAMS },
  },
  {
    label: '随性散落',
    params: { positionJitter: 1.75, angleJitter: 1.85, flipTimingJitter: 1.65, flipArcJitter: 1.6 },
  },
];

const ORGANIC_SLIDERS: ReadonlyArray<{
  key: keyof OrganicParams;
  label: string;
  hint: string;
}> = [
  { key: 'positionJitter', label: '位置散落度', hint: '展牌、螺旋半径与落点偏移' },
  { key: 'angleJitter', label: '偏角歪斜度', hint: '单牌朝向偏转与倾斜误差' },
  { key: 'flipTimingJitter', label: '翻牌节奏抖动', hint: '波浪/螺旋顿挫与亮底时间差' },
  { key: 'flipArcJitter', label: '翻牌弧度弹性', hint: '翻起高度、弹跳与纸张微弯' },
];

const SHORT_EFFECT_LABELS: Record<EffectId, string> = {
  'three-row-gather': '三行展牌',
  'charlier-sybil': '花式切牌',
  'riffle-bridge': '弹洗拱桥',
  'ribbon-wave': '波浪翻牌',
  'thumb-fan': '单手开扇',
  'card-spring': '空中弹牌',
  'spin-snap-change': '魔术变牌',
  'texas-holdem': '德州牌局',
  'corner-peel': '搓牌窥视',
  'four-seat-deal': '四人发牌',
  'table-spiral': '螺旋牌阵',
  'grand-finale': '终场抽王',
};

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenth = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
}

export const StudioHud: React.FC<StudioHudProps> = ({
  snapshot,
  previews,
  pureMode,
  onTogglePureMode,
  onSetMode,
  onSelectEffect,
  onTogglePlay,
  onCycleSpeed,
  onSeekNormalized,
  onSetFaceStyle,
  onSetBackStyle,
  onSetLightingPreset,
  onToggleMute,
  onSetManualCurl,
  onClearSelectedCard,
  onResetCamera,
  onRandomizeFeel,
  onSetOrganicParams,
  onResetOrganicParams,
}) => {
  const [styleOpen, setStyleOpen] = useState(false);
  const [lightOpen, setLightOpen] = useState(false);
  const [organicOpen, setOrganicOpen] = useState(false);
  const [copiedParams, setCopiedParams] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const styleBtnRef = useRef<HTMLButtonElement | null>(null);
  const lightPopoverRef = useRef<HTMLDivElement | null>(null);
  const lightBtnRef = useRef<HTMLButtonElement | null>(null);
  const organicPopoverRef = useRef<HTMLDivElement | null>(null);
  const organicBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrubRef = useRef<HTMLDivElement | null>(null);
  const isScrubbingRef = useRef(false);

  const actMeta = getEffectMeta(snapshot.actId);

  const currentFaceMeta = useMemo(
    () => FACE_STYLES.find((f) => f.id === snapshot.faceStyle) ?? FACE_STYLES[0],
    [snapshot.faceStyle]
  );
  const currentBackMeta = useMemo(
    () => BACK_STYLES.find((b) => b.id === snapshot.backStyle) ?? BACK_STYLES[0],
    [snapshot.backStyle]
  );
  const currentLightMeta = useMemo(
    () =>
      LIGHTING_PRESETS.find((p) => p.id === snapshot.lightingPreset) ??
      LIGHTING_PRESETS[0],
    [snapshot.lightingPreset]
  );

  // Precompute normalized act boundaries for showreel timeline ticks
  const actDividers = useMemo(() => {
    const marks: number[] = [];
    let acc = 0;
    for (let i = 0; i < EFFECTS.length - 1; i++) {
      acc += EFFECTS[i].duration;
      marks.push((acc / TOTAL_SHOWREEL_DURATION) * 100);
    }
    return marks;
  }, []);

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!styleOpen && !lightOpen && !organicOpen) return;
    const handleDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        styleOpen &&
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        styleBtnRef.current &&
        !styleBtnRef.current.contains(target)
      ) {
        setStyleOpen(false);
      }
      if (
        lightOpen &&
        lightPopoverRef.current &&
        !lightPopoverRef.current.contains(target) &&
        lightBtnRef.current &&
        !lightBtnRef.current.contains(target)
      ) {
        setLightOpen(false);
      }
      if (
        organicOpen &&
        organicPopoverRef.current &&
        !organicPopoverRef.current.contains(target) &&
        organicBtnRef.current &&
        !organicBtnRef.current.contains(target)
      ) {
        setOrganicOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStyleOpen(false);
        setLightOpen(false);
        setOrganicOpen(false);
      }
    };
    window.addEventListener('mousedown', handleDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [styleOpen, lightOpen, organicOpen]);

  const isOrganicCustomized = useMemo(() => {
    const o = snapshot.organicParams;
    return (
      Math.abs(o.positionJitter - 1) > 0.01 ||
      Math.abs(o.angleJitter - 1) > 0.01 ||
      Math.abs(o.flipTimingJitter - 1) > 0.01 ||
      Math.abs(o.flipArcJitter - 1) > 0.01
    );
  }, [snapshot.organicParams]);

  const handleCopyOrganicParams = () => {
    const o = snapshot.organicParams;
    const summary = `位置=${o.positionJitter.toFixed(2)}, 偏角=${o.angleJitter.toFixed(2)}, 节奏=${o.flipTimingJitter.toFixed(2)}, 弧度=${o.flipArcJitter.toFixed(2)}, 种子=${snapshot.seed}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
    setCopiedParams(true);
    window.setTimeout(() => setCopiedParams(false), 1600);
  };

  const currentDuration =
    snapshot.mode === 'showreel' ? snapshot.totalDuration : snapshot.actDuration;
  const currentTime =
    snapshot.mode === 'showreel' ? snapshot.globalTime : snapshot.localTime;
  const progressPct =
    currentDuration > 0
      ? Math.min(100, Math.max(0, (currentTime / currentDuration) * 100))
      : 0;
  const actProgressPct =
    snapshot.actDuration > 0
      ? Math.min(100, Math.max(0, (snapshot.localTime / snapshot.actDuration) * 100))
      : 0;

  const updateScrubFromClientX = (clientX: number) => {
    const bar = scrubRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    if (rect.width <= 0) return;
    const t01 = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSeekNormalized(t01);
  };

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isScrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateScrubFromClientX(e.clientX);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    updateScrubFromClientX(e.clientX);
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const themeClass = currentLightMeta.isDarkUi ? 'hud-root--dark' : '';

  if (pureMode) {
    return (
      <div className={`hud-root hud-root--pure ${themeClass}`}>
        <div className="hud-top-left">
          <div className="brand-stamp brand-stamp--quiet">
            <span className="brand-spade" aria-hidden="true">
              ♠
            </span>
            <span>小Z · 扑克动效工坊</span>
            <span className="brand-ver">{APP_VERSION}</span>
          </div>
          <button
            type="button"
            className="glass-btn glass-btn--subtle"
            onClick={onTogglePureMode}
            title="显示控制面板 (H)"
          >
            <Eye size={14} />
            <span>显示控制</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`hud-root ${themeClass}`}>
      {/* Top Bar */}
      <div className="hud-top-bar">
        <div className="hud-top-left">
          <div className="brand-stamp">
            <span className="brand-spade" aria-hidden="true">
              ♠
            </span>
            <span>小Z · 扑克动效工坊</span>
            <span className="brand-ver">{APP_VERSION}</span>
          </div>

          <div className="act-badge" title={actMeta.summary}>
            <span className="act-badge__num">
              {String(actMeta.order).padStart(2, '0')}
            </span>
            <span className="act-badge__title">{actMeta.name}</span>
            <span className="act-badge__en">{actMeta.enName}</span>
            <span className="act-badge__progress" aria-hidden="true">
              <span
                className="act-badge__progress-fill"
                style={{ width: `${actProgressPct}%` }}
              />
            </span>
          </div>

          {snapshot.selectedCardLabel && (
            <div className="hero-chip">
              <Sparkles size={12} />
              <span>焦点牌 {snapshot.selectedCardLabel}</span>
              <button
                type="button"
                className="hero-chip__close"
                onClick={onClearSelectedCard}
                aria-label="恢复默认焦点牌"
              >
                <X size={12} />
              </button>
            </div>
          )}

          <button
            type="button"
            className="glass-btn glass-btn--subtle"
            onClick={onTogglePureMode}
            title="纯净全屏模式 (H)"
          >
            <EyeOff size={14} />
            <span className="hide-sm">纯净全屏</span>
          </button>
        </div>

        <div className="hud-top-right">
          {snapshot.hasCameraOffset && (
            <button
              type="button"
              className="glass-btn"
              onClick={onResetCamera}
              title="重置镜头视角 (R)"
            >
              <RotateCcw size={14} />
              <span className="hide-sm">重置镜头</span>
            </button>
          )}

          <button
            ref={organicBtnRef}
            type="button"
            className={`glass-btn ${organicOpen ? 'glass-btn--active' : ''}`}
            onClick={() => {
              setStyleOpen(false);
              setLightOpen(false);
              setOrganicOpen((v) => !v);
            }}
            aria-expanded={organicOpen}
            title="调节翻牌与散牌随机度参数 (按 S 换种子)"
          >
            <SlidersHorizontal size={14} />
            <span className="hide-sm">随机度</span>
            {isOrganicCustomized && <span className="organic-dot" aria-hidden="true" />}
          </button>

          <button
            ref={lightBtnRef}
            type="button"
            className={`glass-btn ${lightOpen ? 'glass-btn--active' : ''}`}
            onClick={() => {
              setStyleOpen(false);
              setOrganicOpen(false);
              setLightOpen((v) => !v);
            }}
            aria-expanded={lightOpen}
            title="切换影棚布光与桌面质感 (L)"
          >
            <SunMedium size={14} />
            <span className="hide-sm">{currentLightMeta.name}</span>
            <span className="swatch-pair" aria-hidden="true">
              <span
                className="swatch-dot"
                style={{ backgroundColor: currentLightMeta.swatches[0] }}
              />
              <span
                className="swatch-dot"
                style={{ backgroundColor: currentLightMeta.swatches[1] }}
              />
            </span>
          </button>

          <button
            ref={styleBtnRef}
            type="button"
            className={`glass-btn ${styleOpen ? 'glass-btn--active' : ''}`}
            onClick={() => {
              setLightOpen(false);
              setOrganicOpen(false);
              setStyleOpen((v) => !v);
            }}
            aria-expanded={styleOpen}
          >
            <Layers size={14} />
            <span>卡面 / 卡背</span>
            <span className="swatch-pair" aria-hidden="true">
              <span
                className="swatch-dot"
                style={{ backgroundColor: currentFaceMeta.swatches[0] }}
              />
              <span
                className="swatch-dot"
                style={{ backgroundColor: currentBackMeta.swatches[0] }}
              />
            </span>
          </button>

          <button
            type="button"
            className="glass-btn glass-btn--icon"
            onClick={onToggleMute}
            aria-label={snapshot.isMuted ? '开启音效' : '静音'}
            title={snapshot.isMuted ? '开启音效 (M)' : '静音 (M)'}
          >
            {snapshot.isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-btn glass-btn--icon"
            aria-label="GitHub 仓库"
            title="查看 GitHub 源码仓库"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
            </svg>
          </a>

          {/* Organic Randomness Sliders Popover */}
          {organicOpen && (
            <div
              ref={organicPopoverRef}
              className="style-popover organic-popover"
              role="dialog"
              aria-label="调节翻牌与手感随机度"
            >
              <div className="style-popover__header">
                <span className="style-popover__title">手感与翻牌随机度 (种子 #{snapshot.seed})</span>
                <button
                  type="button"
                  className="popover-close"
                  onClick={() => setOrganicOpen(false)}
                  aria-label="关闭随机度面板"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="organic-presets">
                {ORGANIC_PRESETS.map((preset) => {
                  const active =
                    Math.abs(snapshot.organicParams.positionJitter - preset.params.positionJitter) < 0.03 &&
                    Math.abs(snapshot.organicParams.angleJitter - preset.params.angleJitter) < 0.03 &&
                    Math.abs(snapshot.organicParams.flipTimingJitter - preset.params.flipTimingJitter) < 0.03 &&
                    Math.abs(snapshot.organicParams.flipArcJitter - preset.params.flipArcJitter) < 0.03;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      className={`organic-preset-btn ${active ? 'organic-preset-btn--active' : ''}`}
                      onClick={() => onSetOrganicParams(preset.params)}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="organic-sliders">
                {ORGANIC_SLIDERS.map(({ key, label, hint }) => {
                  const val = snapshot.organicParams[key];
                  return (
                    <label key={key} className="organic-slider-row">
                      <div className="organic-slider-row__head">
                        <span className="organic-slider-row__label">{label}</span>
                        <span className="organic-slider-row__val">{val.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        className="organic-range"
                        min={0}
                        max={2.5}
                        step={0.05}
                        value={val}
                        onChange={(e) =>
                          onSetOrganicParams({ [key]: parseFloat(e.target.value) })
                        }
                        aria-label={label}
                      />
                      <span className="organic-slider-row__hint">{hint}</span>
                    </label>
                  );
                })}
              </div>

              <div className="organic-footer">
                <button
                  type="button"
                  className="organic-action-btn"
                  onClick={onRandomizeFeel}
                  title="换一组新的随机种子 (快捷键 S)"
                >
                  <Shuffle size={12} />
                  <span>换种子</span>
                </button>
                <button
                  type="button"
                  className="organic-action-btn"
                  onClick={onResetOrganicParams}
                  title="恢复默认 1.00×"
                >
                  <RotateCcw size={12} />
                  <span>重置</span>
                </button>
                <button
                  type="button"
                  className="organic-action-btn organic-action-btn--primary"
                  onClick={handleCopyOrganicParams}
                  title="复制当前参数值以便发给我微调默认手感"
                >
                  {copiedParams ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedParams ? '已复制' : '复制参数'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Lighting & Tabletop Popover */}
          {lightOpen && (
            <div
              ref={lightPopoverRef}
              className="style-popover lighting-popover"
              role="dialog"
              aria-label="切换布光与桌面氛围"
            >
              <div className="style-popover__header">
                <span className="style-popover__title">影棚布光与桌面氛围 (按 L 切换)</span>
                <button
                  type="button"
                  className="popover-close"
                  onClick={() => setLightOpen(false)}
                  aria-label="关闭布光面板"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="lighting-list">
                {LIGHTING_PRESETS.map((preset) => {
                  const active = snapshot.lightingPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`lighting-item ${active ? 'lighting-item--active' : ''}`}
                      onClick={() => onSetLightingPreset(preset.id)}
                      title={preset.description}
                    >
                      <span
                        className="lighting-item__preview"
                        style={{
                          background: `radial-gradient(circle at 38% 34%, ${preset.swatches[1]}55 0%, ${preset.swatches[0]} 52%, ${preset.swatches[2]} 100%)`,
                        }}
                      >
                        {active && (
                          <span className="lighting-item__check">
                            <Check size={11} strokeWidth={3} />
                          </span>
                        )}
                      </span>
                      <span className="lighting-item__meta">
                        <span className="lighting-item__name">{preset.name}</span>
                        <span className="lighting-item__desc">{preset.description}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Style Switcher Popover */}
          {styleOpen && (
            <div ref={popoverRef} className="style-popover" role="dialog" aria-label="切换卡面与卡背风格">
              <div className="style-popover__header">
                <span className="style-popover__title">实时切换 54 张扑克材质</span>
                <button
                  type="button"
                  className="popover-close"
                  onClick={() => setStyleOpen(false)}
                  aria-label="关闭风格面板"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="style-section">
                <div className="style-section__label">
                  <span>卡面风格</span>
                  <span className="style-section__sub">{currentFaceMeta.name}</span>
                </div>
                <div className="style-grid style-grid--four">
                  {FACE_STYLES.map((style) => {
                    const active = snapshot.faceStyle === style.id;
                    const thumb = previews?.faces[style.id];
                    return (
                      <button
                        key={style.id}
                        type="button"
                        className={`style-card ${active ? 'style-card--active' : ''}`}
                        onClick={() => onSetFaceStyle(style.id)}
                        title={style.description}
                      >
                        <div className="style-card__thumb-wrap">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={style.name}
                              className="style-card__thumb"
                            />
                          ) : (
                            <div
                              className="style-card__fallback"
                              style={{ background: style.swatches[0] }}
                            />
                          )}
                          {active && (
                            <span className="style-card__check">
                              <Check size={11} strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <span className="style-card__name">{style.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="style-section">
                <div className="style-section__label">
                  <span>卡背风格</span>
                  <span className="style-section__sub">{currentBackMeta.name}</span>
                </div>
                <div className="style-grid">
                  {BACK_STYLES.map((style) => {
                    const active = snapshot.backStyle === style.id;
                    const thumb = previews?.backs[style.id];
                    return (
                      <button
                        key={style.id}
                        type="button"
                        className={`style-card ${active ? 'style-card--active' : ''}`}
                        onClick={() => onSetBackStyle(style.id)}
                        title={style.description}
                      >
                        <div className="style-card__thumb-wrap">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={style.name}
                              className="style-card__thumb"
                            />
                          ) : (
                            <div
                              className="style-card__fallback"
                              style={{ background: style.swatches[0] }}
                            />
                          )}
                          {active && (
                            <span className="style-card__check">
                              <Check size={11} strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <span className="style-card__name">{style.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Interactive Dock Area */}
      <div className="hud-bottom-stack">
        {/* Contextual Corner-Peel Interactive Slider */}
        {snapshot.actId === 'corner-peel' && (
          <div className="peel-control">
            <label htmlFor="manual-curl-slider" className="peel-control__label">
              手动搓牌折角
            </label>
            <input
              id="manual-curl-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={
                snapshot.manualCurl !== null
                  ? Math.round(snapshot.manualCurl * 100)
                  : 0
              }
              onChange={(e) => onSetManualCurl(Number(e.target.value) / 100)}
              className="peel-slider"
            />
            <span className="peel-control__value">
              {snapshot.manualCurl !== null
                ? `${Math.round(snapshot.manualCurl * 100)}%`
                : '自动'}
            </span>
            {snapshot.manualCurl !== null && (
              <button
                type="button"
                className="peel-control__reset"
                onClick={() => onSetManualCurl(null)}
              >
                恢复自动
              </button>
            )}
          </div>
        )}

        {/* Main Studio Control Dock */}
        <div className="studio-dock">
          {/* Transport & Timeline Row */}
          <div className="dock-transport">
            <div className="mode-switch" role="tablist" aria-label="播放模式">
              <button
                type="button"
                role="tab"
                aria-selected={snapshot.mode === 'showreel'}
                className={`mode-switch__btn ${
                  snapshot.mode === 'showreel' ? 'mode-switch__btn--active' : ''
                }`}
                onClick={() => onSetMode('showreel')}
              >
                完整连播
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={snapshot.mode === 'single-effect'}
                className={`mode-switch__btn ${
                  snapshot.mode === 'single-effect' ? 'mode-switch__btn--active' : ''
                }`}
                onClick={() => onSetMode('single-effect')}
              >
                单效精演
              </button>
            </div>

            <button
              type="button"
              className="play-btn"
              onClick={onTogglePlay}
              aria-label={snapshot.isPlaying ? '暂停' : '播放'}
              title={snapshot.isPlaying ? '暂停 (Space)' : '播放 (Space)'}
            >
              {snapshot.isPlaying ? (
                <Pause size={14} fill="currentColor" />
              ) : (
                <Play size={14} fill="currentColor" style={{ marginLeft: 1 }} />
              )}
            </button>

            <button
              type="button"
              className="speed-btn"
              onClick={onCycleSpeed}
              title="切换播放倍速"
            >
              {snapshot.speed}×
            </button>

            <div
              ref={scrubRef}
              className="timeline-scrub"
              role="slider"
              aria-label="动画进度"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progressPct)}
              tabIndex={0}
              onPointerDown={handleScrubPointerDown}
              onPointerMove={handleScrubPointerMove}
              onPointerUp={handleScrubPointerUp}
              onPointerCancel={handleScrubPointerUp}
            >
              <div className="timeline-scrub__track">
                <div
                  className="timeline-scrub__fill"
                  style={{ width: `${progressPct}%` }}
                />
                {snapshot.mode === 'showreel' &&
                  actDividers.map((pct, i) => (
                    <span
                      key={i}
                      className="timeline-scrub__tick"
                      style={{ left: `${pct}%` }}
                    />
                  ))}
              </div>
              <div
                className="timeline-scrub__thumb"
                style={{ left: `${progressPct}%` }}
              />
            </div>

            <div className="timecode">
              <span>{formatTime(currentTime)}</span>
              <span className="timecode__sep">/</span>
              <span className="timecode__total">{formatTime(currentDuration)}</span>
            </div>
          </div>

          {/* 8 Effects Selector Row */}
          <div className="effect-pills" role="navigation" aria-label="8 大扑克动效">
            {EFFECTS.map((eff) => {
              const isActive = snapshot.actId === eff.id;
              return (
                <button
                  key={eff.id}
                  type="button"
                  className={`effect-pill ${isActive ? 'effect-pill--active' : ''}`}
                  onClick={() => onSelectEffect(eff.id)}
                  title={`${eff.order}. ${eff.name} — ${eff.summary}`}
                >
                  <span className="effect-pill__num">{eff.order}</span>
                  <span>{SHORT_EFFECT_LABELS[eff.id]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
