import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StudioHud, StylePreviews } from './components/StudioHud';
import { PokerStage, StageSnapshot } from './scene/PokerStage';
import { BACK_STYLE_ASSET_URL, FACE_STYLE_ASSET_DIR } from './textures/textureCache';
import {
  BACK_STYLES,
  BackStyleId,
  DEFAULT_ORGANIC_PARAMS,
  EffectId,
  EFFECTS,
  FACE_STYLES,
  FaceStyleId,
  LIGHTING_PRESETS,
  LightingPresetId,
  OrganicParams,
  PlaybackMode,
  TOTAL_SHOWREEL_DURATION,
} from './types/poker';

const INITIAL_SNAPSHOT: StageSnapshot = {
  mode: 'showreel',
  actId: 'three-row-gather',
  localTime: 0,
  actDuration: EFFECTS[0].duration,
  globalTime: 0,
  totalDuration: TOTAL_SHOWREEL_DURATION,
  isPlaying: true,
  speed: 1.0,
  faceStyle: 'china-classic',
  backStyle: 'yaoji-958',
  lightingPreset: 'warm-linen',
  isMuted: false,
  selectedCardIndex: null,
  selectedCardLabel: null,
  manualCurl: null,
  hasCameraOffset: false,
  seed: 137,
  organicParams: { ...DEFAULT_ORGANIC_PARAMS },
};

const SPEED_OPTIONS = [0.5, 1.0, 1.5] as const;

export const App: React.FC = () => {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<PokerStage | null>(null);
  const [snapshot, setSnapshot] = useState<StageSnapshot>(INITIAL_SNAPSHOT);
  const [previews, setPreviews] = useState<StylePreviews | null>(null);
  const [pureMode, setPureMode] = useState(false);

  useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    const stage = new PokerStage(container, (nextSnap) => {
      setSnapshot(nextSnap);
    });
    stageRef.current = stage;

    // Use baked classic WebP artwork directly for HUD thumbnails (with procedural fallback for Yaoji backs)
    const faces = {} as Record<FaceStyleId, string>;
    for (const f of FACE_STYLES) {
      faces[f.id] = `${FACE_STYLE_ASSET_DIR[f.id]}/Q_hearts.webp`;
    }
    const backs = {} as Record<BackStyleId, string>;
    for (const b of BACK_STYLES) {
      backs[b.id] =
        BACK_STYLE_ASSET_URL[b.id] ?? stage.getPreviewDataUrl('back', b.id);
    }
    setPreviews({ faces, backs });

    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  const handleSetMode = useCallback((mode: PlaybackMode) => {
    stageRef.current?.setMode(mode);
  }, []);

  const handleSelectEffect = useCallback((id: EffectId) => {
    stageRef.current?.selectEffect(id, true);
  }, []);

  const handleTogglePlay = useCallback(() => {
    stageRef.current?.togglePlay();
  }, []);

  const handleCycleSpeed = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const current = stage.getSnapshot().speed;
    const idx = SPEED_OPTIONS.findIndex((s) => Math.abs(s - current) < 0.01);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    stage.setSpeed(next);
  }, []);

  const handleSeekNormalized = useCallback((t01: number) => {
    stageRef.current?.seekNormalized(t01);
  }, []);

  const handleSetFaceStyle = useCallback((style: FaceStyleId) => {
    stageRef.current?.setFaceStyle(style);
  }, []);

  const handleSetBackStyle = useCallback((style: BackStyleId) => {
    stageRef.current?.setBackStyle(style);
  }, []);

  const handleSetLightingPreset = useCallback((preset: LightingPresetId) => {
    stageRef.current?.setLightingPreset(preset);
  }, []);

  const handleToggleMute = useCallback(() => {
    stageRef.current?.toggleMute();
  }, []);

  const handleSetManualCurl = useCallback((curl: number | null) => {
    stageRef.current?.setManualCurl(curl);
  }, []);

  const handleClearSelectedCard = useCallback(() => {
    stageRef.current?.clearSelectedCard();
  }, []);

  const handleResetCamera = useCallback(() => {
    stageRef.current?.resetCamera();
  }, []);

  const handleRandomizeFeel = useCallback(() => {
    stageRef.current?.randomizeHandFeel();
  }, []);

  const handleSetOrganicParams = useCallback((patch: Partial<OrganicParams>) => {
    stageRef.current?.setOrganicParams(patch);
  }, []);

  const handleResetOrganicParams = useCallback(() => {
    stageRef.current?.resetOrganicParams();
  }, []);

  const handleTogglePureMode = useCallback(() => {
    setPureMode((v) => !v);
  }, []);

  // Studio keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        stageRef.current?.togglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        setPureMode((v) => !v);
      } else if (e.key === 'm' || e.key === 'M') {
        stageRef.current?.toggleMute();
      } else if (e.key === 'r' || e.key === 'R') {
        stageRef.current?.resetCamera();
      } else if (e.key === 's' || e.key === 'S') {
        stageRef.current?.randomizeHandFeel();
      } else if (e.key === 'l' || e.key === 'L') {
        const stage = stageRef.current;
        if (!stage) return;
        const cur = stage.getSnapshot().lightingPreset;
        const idx = LIGHTING_PRESETS.findIndex((p) => p.id === cur);
        const next = LIGHTING_PRESETS[(idx + 1) % LIGHTING_PRESETS.length];
        if (next) stage.setLightingPreset(next.id);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const stage = stageRef.current;
        if (!stage) return;
        const curIdx = EFFECTS.findIndex((eff) => eff.id === stage.getSnapshot().actId);
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const nextEff = EFFECTS[(curIdx + delta + EFFECTS.length) % EFFECTS.length];
        if (nextEff) stage.selectEffect(nextEff.id, true);
      } else if (
        (e.key >= '1' && e.key <= '9') ||
        e.key === '0' ||
        e.key === '-' ||
        e.key === '='
      ) {
        const keyMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          '5': 4,
          '6': 5,
          '7': 6,
          '8': 7,
          '9': 8,
          '0': 9,
          '-': 10,
          '=': 11,
        };
        const eff = EFFECTS[keyMap[e.key]];
        if (eff) {
          stageRef.current?.selectEffect(eff.id, true);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <main className="studio-viewport">
      <div
        ref={stageContainerRef}
        className="stage-canvas-host"
        aria-label="3D 扑克卡牌动效舞台"
      />
      <StudioHud
        snapshot={snapshot}
        previews={previews}
        pureMode={pureMode}
        onTogglePureMode={handleTogglePureMode}
        onSetMode={handleSetMode}
        onSelectEffect={handleSelectEffect}
        onTogglePlay={handleTogglePlay}
        onCycleSpeed={handleCycleSpeed}
        onSeekNormalized={handleSeekNormalized}
        onSetFaceStyle={handleSetFaceStyle}
        onSetBackStyle={handleSetBackStyle}
        onSetLightingPreset={handleSetLightingPreset}
        onToggleMute={handleToggleMute}
        onSetManualCurl={handleSetManualCurl}
        onClearSelectedCard={handleClearSelectedCard}
        onResetCamera={handleResetCamera}
        onRandomizeFeel={handleRandomizeFeel}
        onSetOrganicParams={handleSetOrganicParams}
        onResetOrganicParams={handleResetOrganicParams}
      />
    </main>
  );
};

export default App;
