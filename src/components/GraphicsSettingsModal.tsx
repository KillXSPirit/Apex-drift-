import React, { useState } from 'react';
import {
  Activity,
  Award,
  Bot,
  Camera,
  Check,
  CloudRain,
  Compass,
  Gauge,
  Lock,
  Moon,
  Move,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Sunset,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { getTitleExclusiveAccessories, RARITY_META } from '../game/cosmetics';
import { CosmeticArt } from './CosmeticArt';
import { haptics } from '../game/haptics';
import {
  AssistLevel,
  AudioSettings,
  AutoCenterSpeed,
  BotDifficulty,
  CameraMode,
  CameraSettings,
  ControlLayoutSettings,
  DrivingSettings,
  EnvironmentSettings,
  FpsTarget,
  GameplaySettings,
  GraphicsQuality,
  GraphicsSettings,
  HapticsIntensity,
  HapticsSettings,
  OverlayMode,
  OverlaySettings,
  PerfAssistantActionId,
  PerformanceSnapshot,
  PLAYER_TITLES,
  PlayerTitleId,
  QUALITY_PRESETS,
  SteerSensitivity,
  TimeOfDay,
  WeatherMode,
} from '../game/types';

export type SettingsTab =
  | 'graphics'
  | 'performance'
  | 'audio'
  | 'camera'
  | 'driving'
  | 'controls'
  | 'titles'
  | 'save';

interface GraphicsSettingsModalProps {
  initialTab?: SettingsTab;
  settings: GraphicsSettings;
  driving: DrivingSettings;
  environment: EnvironmentSettings;
  controlLayout: ControlLayoutSettings;
  hapticsSettings: HapticsSettings;
  audio: AudioSettings;
  camera: CameraSettings;
  gameplay: GameplaySettings;
  overlay: OverlaySettings;
  perfSnapshot: PerformanceSnapshot | null;
  equippedTitleId: PlayerTitleId;
  unlockedTitleIds: PlayerTitleId[];
  playerLevel: number;
  renderWidth: number;
  renderHeight: number;
  renderScalePct: number;
  fps: number;
  frameMs: number;
  onChange: (patch: Partial<GraphicsSettings>) => void;
  onDrivingChange: (patch: Partial<DrivingSettings>) => void;
  onEnvironmentChange: (patch: Partial<EnvironmentSettings>) => void;
  onControlLayoutChange: (layout: ControlLayoutSettings) => void;
  onResetControlLayout: () => void;
  onOpenControlEditor: () => void;
  onHapticsChange: (patch: Partial<HapticsSettings>) => void;
  onAudioChange: (patch: Partial<AudioSettings>) => void;
  onCameraChange: (patch: Partial<CameraSettings>) => void;
  onGameplayChange: (patch: Partial<GameplaySettings>) => void;
  onOverlayChange: (patch: Partial<OverlaySettings>) => void;
  onResetOverlayPosition: () => void;
  onApplyPerfAction: (actionId: PerfAssistantActionId) => void;
  onRedeemCode: (code: string) => { ok: boolean; message: string };
  onEquipTitle: (id: PlayerTitleId) => void;
  cloudPanel?: React.ReactNode;
  onClose: () => void;
}

const TABS: ReadonlyArray<{
  id: SettingsTab;
  label: string;
  activeClass: string;
}> = [
  { id: 'graphics', label: 'Graphics', activeClass: 'bg-sky-400 text-slate-950' },
  { id: 'save', label: 'Cloud & Save', activeClass: 'bg-sky-300 text-slate-950' },
  { id: 'performance', label: 'Perf HUD', activeClass: 'bg-emerald-400 text-slate-950' },
  { id: 'audio', label: 'Audio', activeClass: 'bg-purple-400 text-slate-950' },
  { id: 'camera', label: 'Camera', activeClass: 'bg-cyan-400 text-slate-950' },
  { id: 'driving', label: 'Assists', activeClass: 'bg-amber-400 text-slate-950' },
  { id: 'controls', label: 'Controls', activeClass: 'bg-teal-400 text-slate-950' },
  { id: 'titles', label: 'Titles', activeClass: 'bg-yellow-300 text-slate-950' },
];

export const GraphicsSettingsModal: React.FC<GraphicsSettingsModalProps> = ({
  initialTab = 'graphics',
  settings,
  driving,
  environment,
  controlLayout,
  hapticsSettings,
  audio,
  camera,
  gameplay,
  overlay,
  perfSnapshot,
  equippedTitleId,
  unlockedTitleIds,
  playerLevel,
  renderWidth,
  renderHeight,
  renderScalePct,
  fps,
  frameMs,
  onChange,
  onDrivingChange,
  onEnvironmentChange,
  onControlLayoutChange,
  onResetControlLayout,
  onOpenControlEditor,
  onHapticsChange,
  onAudioChange,
  onCameraChange,
  onGameplayChange,
  onOverlayChange,
  onResetOverlayPosition,
  onApplyPerfAction,
  onRedeemCode,
  onEquipTitle,
  cloudPanel,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const handleRedeemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    const res = onRedeemCode(codeInput);
    setCodeFeedback(res);
    if (res.ok) setCodeInput('');
  };

  const handleSelectQuality = (id: GraphicsQuality) => {
    const preset = QUALITY_PRESETS.find((q) => q.id === id);
    if (!preset) return;
    onChange({
      quality: preset.id,
      shadows: preset.shadowsDefault,
      particles: preset.particlesDefault,
    });
  };

  const handleSelectFps = (target: FpsTarget) => {
    onChange({ fpsTarget: target });
  };

  const liveFps = perfSnapshot?.currentFps ?? fps;
  const liveMs = perfSnapshot?.frameMs ?? frameMs;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3 sm:p-4">
      <div className="animate-modal flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-[#0b1224] text-white shadow-2xl ring-1 ring-white/18">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-slate-950/45 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-sky-300" />
            <div>
              <h2 className="font-display text-xl font-extrabold leading-none tracking-wide">
                Settings Center
              </h2>
              <p className="mt-1 font-display tabular-nums text-[11px] font-semibold text-slate-400">
                {liveFps} FPS · {liveMs.toFixed(1)}ms
                {renderWidth > 0 && renderHeight > 0 ? ` · ${renderWidth}×${renderHeight} (${renderScalePct}%)` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Category Strip */}
        <div
          className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-white/10 bg-slate-950/65 px-3 py-2"
          style={{ scrollbarWidth: 'none' }}
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-xl px-3 font-display text-[11px] font-extrabold tracking-wide transition active:scale-95 ${
                  active ? t.activeClass : 'bg-white/[0.05] text-slate-300 hover:bg-white/12 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          {/* ============== GRAPHICS TAB ============== */}
          {tab === 'graphics' && (
            <>
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <span>Visual Quality</span>
                  <span className="text-sky-300">
                    {QUALITY_PRESETS.find((q) => q.id === settings.quality)?.tag}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {QUALITY_PRESETS.map((q) => {
                    const active = settings.quality === q.id;
                    const is4k = q.id === '4k';
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleSelectQuality(q.id)}
                        className={`flex min-h-[58px] flex-col items-center justify-center rounded-2xl px-2 py-2 text-center transition active:scale-95 ${
                          active
                            ? is4k
                              ? 'bg-amber-400 text-slate-950 shadow-lg ring-2 ring-amber-200'
                              : 'bg-sky-400 text-slate-950 shadow-lg ring-2 ring-sky-200'
                            : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        <span className="font-display text-lg font-extrabold leading-none">
                          {q.label}
                        </span>
                        <span
                          className={`mt-1 text-[9px] font-bold tracking-wider ${
                            active ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {q.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs font-medium text-slate-400">
                  {QUALITY_PRESETS.find((q) => q.id === settings.quality)?.description}
                </p>
              </div>

              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <Gauge className="h-3.5 w-3.5 text-emerald-300" />
                  <span>Frame Rate Target</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {([60, 120] as FpsTarget[]).map((target) => {
                    const active = settings.fpsTarget === target;
                    return (
                      <button
                        key={target}
                        type="button"
                        onClick={() => handleSelectFps(target)}
                        className={`flex min-h-[56px] flex-col items-center justify-center rounded-2xl px-4 py-2 transition active:scale-95 ${
                          active
                            ? 'bg-emerald-400 text-slate-950 shadow-lg ring-2 ring-emerald-200'
                            : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        <span className="font-display text-xl font-extrabold leading-none">
                          {target} FPS
                        </span>
                        <span
                          className={`mt-1 text-[10px] font-bold ${
                            active ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {target === 120 ? 'ProMotion Ultra Smooth' : 'Cool & Steady Battery'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {settings.fpsTarget === 120 && (
                  <p className="mt-2 rounded-xl bg-emerald-400/10 px-3 py-2 text-[11px] font-medium leading-snug text-emerald-100 ring-1 ring-emerald-400/25">
                    iPad Pro Safari tip: turn off Low Power Mode and disable{' '}
                    <span className="font-bold text-white">Prefer Page Rendering Updates near 60fps</span> in
                    Safari Advanced Feature Flags for true 120 Hz.
                  </p>
                )}
              </div>

              <div className="border-t border-white/10 pt-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  <span>Lighting &amp; Weather</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'day', label: 'Day', icon: Sun, activeClass: 'bg-sky-400 text-slate-950 ring-2 ring-sky-200' },
                    { id: 'sunset', label: 'Sunset', icon: Sunset, activeClass: 'bg-amber-400 text-slate-950 ring-2 ring-amber-200' },
                    { id: 'night', label: 'Night', icon: Moon, activeClass: 'bg-indigo-400 text-slate-950 ring-2 ring-indigo-200' },
                  ] as const).map((tod) => {
                    const Icon = tod.icon;
                    const active = environment.timeOfDay === tod.id;
                    return (
                      <button
                        key={tod.id}
                        type="button"
                        onClick={() => onEnvironmentChange({ timeOfDay: tod.id as TimeOfDay })}
                        className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl px-2 font-display text-xs font-extrabold transition active:scale-95 ${
                          active ? tod.activeClass : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {tod.label}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {([
                    { id: 'clear', label: 'Clear Sky', icon: Sun, activeClass: 'bg-emerald-400 text-slate-950 ring-2 ring-emerald-200' },
                    { id: 'rain', label: 'Wet Rain', icon: CloudRain, activeClass: 'bg-cyan-400 text-slate-950 ring-2 ring-cyan-200' },
                  ] as const).map((w) => {
                    const Icon = w.icon;
                    const active = environment.weather === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onEnvironmentChange({ weather: w.id as WeatherMode })}
                        className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-2 font-display text-xs font-extrabold transition active:scale-95 ${
                          active ? w.activeClass : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => onChange({ autoScale: !settings.autoScale })}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl bg-white/8 px-4 py-2 text-left transition hover:bg-white/12 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <Gauge className="h-4 w-4 text-sky-300" />
                    <div>
                      <span className="block text-sm font-bold text-white">Auto-Scale Resolution</span>
                      <span className="block text-[11px] font-medium text-slate-400">
                        {settings.autoScale
                          ? `Active (${renderScalePct}% scale) · keeps target FPS steady`
                          : 'Locked at full preset pixel scale'}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                      settings.autoScale
                        ? 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/40'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {settings.autoScale ? 'AUTO' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onChange({ shadows: !settings.shadows })}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl bg-white/8 px-4 py-2 text-left transition hover:bg-white/12 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <Sun className="h-4 w-4 text-amber-300" />
                    <div>
                      <span className="block text-sm font-bold text-white">Dynamic Shadows</span>
                      <span className="block text-[11px] font-medium text-slate-400">
                        Half-rate on Smooth/HD for extra FPS
                      </span>
                    </div>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                      settings.shadows
                        ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {settings.shadows ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onChange({ particles: settings.particles === 'max' ? 'normal' : 'max' })
                  }
                  className="flex min-h-[48px] items-center justify-between rounded-2xl bg-white/8 px-4 py-2 text-left transition hover:bg-white/12 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="h-4 w-4 text-cyan-300" />
                    <div>
                      <span className="block text-sm font-bold text-white">Smoke &amp; Sparks FX</span>
                      <span className="block text-[11px] font-medium text-slate-400">
                        Normal keeps peak speed on busy corners
                      </span>
                    </div>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                      settings.particles === 'max'
                        ? 'bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/40'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {settings.particles === 'max' ? 'MAX' : 'NORMAL'}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* ============== PERFORMANCE HUD & SMART ASSISTANT TAB ============== */}
          {tab === 'performance' && (
            <>
              {/* Smart Performance Assistant Panel */}
              <div className="rounded-2xl bg-emerald-500/12 p-4 ring-1 ring-emerald-400/35">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <Activity className="h-4 w-4" />
                    <span className="font-display text-xs font-extrabold uppercase tracking-wider">
                      Smart Performance Assistant
                    </span>
                  </div>
                  {perfSnapshot && (
                    <span className="font-display tabular-nums text-[11px] font-extrabold text-white">
                      AVG {perfSnapshot.avgFps} · 1% LOW {perfSnapshot.low1Fps}
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-col gap-2">
                  {(perfSnapshot?.assistantAlerts ?? [
                    {
                      id: 'ok',
                      severity: 'ok' as const,
                      title: 'Frame monitor active',
                      detail: `${fps} FPS · ${frameMs.toFixed(1)}ms · ${renderScalePct}% scale`,
                    },
                  ]).map((al) => (
                    <div
                      key={al.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/75 px-3 py-2 ring-1 ring-white/10"
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-extrabold ${
                            al.severity === 'warn' || al.severity === 'critical'
                              ? 'text-amber-300'
                              : al.severity === 'info'
                                ? 'text-sky-300'
                                : 'text-emerald-300'
                          }`}
                        >
                          {al.title}
                        </div>
                        <div className="text-[11px] font-medium text-slate-300">{al.detail}</div>
                      </div>
                      {al.actionId && al.actionLabel && (
                        <button
                          type="button"
                          onClick={() => onApplyPerfAction(al.actionId!)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 font-display text-[11px] font-extrabold text-slate-950 hover:bg-amber-300 active:scale-95"
                        >
                          <Zap className="h-3 w-3" />
                          {al.actionLabel}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Overlay Toggle & Auto-Optimize */}
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onOverlayChange({ enabled: !overlay.enabled })}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl bg-white/8 px-4 py-2 text-left transition hover:bg-white/12"
                >
                  <div>
                    <span className="block text-sm font-bold text-white">Show Floating Telemetry HUD</span>
                    <span className="block text-[11px] font-medium text-slate-400">
                      Drag anywhere on screen to reposition
                    </span>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                      overlay.enabled
                        ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {overlay.enabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOverlayChange({ autoOptimize: !overlay.autoOptimize })}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl bg-white/8 px-4 py-2 text-left transition hover:bg-white/12"
                >
                  <div>
                    <span className="block text-sm font-bold text-white">Auto-Optimize Scaling</span>
                    <span className="block text-[11px] font-medium text-slate-400">
                      Automatically steps down heavy effects if FPS dips
                    </span>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                      overlay.autoOptimize
                        ? 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/40'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {overlay.autoOptimize ? 'AUTO' : 'OFF'}
                  </span>
                </button>
              </div>

              {/* Overlay Detail Mode */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <span>Overlay Detail Level</span>
                  <button
                    type="button"
                    onClick={onResetOverlayPosition}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-300 hover:text-sky-200"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset Position
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'minimal', label: 'Minimal', desc: 'FPS + ms' },
                    { id: 'detailed', label: 'Detailed', desc: '+Avg, 1%, FX' },
                    { id: 'advanced', label: 'Advanced', desc: '+Live Graph' },
                  ] as ReadonlyArray<{ id: OverlayMode; label: string; desc: string }>).map((m) => {
                    const active = overlay.mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onOverlayChange({ mode: m.id })}
                        className={`flex min-h-[52px] flex-col items-center justify-center rounded-2xl px-2 py-1.5 transition active:scale-95 ${
                          active
                            ? 'bg-emerald-400 text-slate-950 ring-2 ring-emerald-200'
                            : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        <span className="font-display text-xs font-extrabold">{m.label}</span>
                        <span className={`text-[10px] font-semibold ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                          {m.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Granular Overlay Stat Toggles */}
              <div>
                <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  Visible Metrics
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['showFps', 'FPS Counter'],
                    ['showFrameTime', 'Frame Time (ms)'],
                    ['showAvgLow', 'Avg & 1% Low'],
                    ['showGraph', 'Live FPS Graph'],
                    ['showBattery', 'Battery Status'],
                    ['showMemory', 'JS Heap Memory'],
                    ['showEffects', 'Particle Count'],
                    ['showAssistant', 'Assistant Hints'],
                  ] as ReadonlyArray<[keyof OverlaySettings, string]>).map(([key, label]) => {
                    const on = Boolean(overlay[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onOverlayChange({ [key]: !on } as Partial<OverlaySettings>)}
                        className={`flex min-h-[40px] items-center justify-between rounded-xl px-3 text-xs font-bold ring-1 transition ${
                          on
                            ? 'bg-emerald-500/18 text-emerald-200 ring-emerald-400/40'
                            : 'bg-white/[0.04] text-slate-400 ring-white/10'
                        }`}
                      >
                        <span>{label}</span>
                        <span>{on ? 'ON' : 'OFF'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* ============== AUDIO MIXER TAB ============== */}
          {tab === 'audio' && (
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-purple-300">
                <Volume2 className="h-4 w-4" />
                <span>Audio Channel Mixer</span>
              </div>

              {([
                ['masterVolume', 'Master Output', '#e879f9'],
                ['engineVolume', 'Engine & Exhaust', '#38bdf8'],
                ['sfxVolume', 'Boost, UI & Crates', '#fbbf24'],
                ['musicVolume', 'Ambient Music', '#34d399'],
              ] as ReadonlyArray<[keyof AudioSettings, string, string]>).map(([key, label, color]) => {
                const val = audio[key];
                return (
                  <div key={key} className="rounded-2xl bg-white/[0.06] px-4 py-3 ring-1 ring-white/10">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold">
                      <span style={{ color }}>{label}</span>
                      <span className="font-display tabular-nums text-white">
                        {Math.round(val * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={val}
                      onChange={(e) => onAudioChange({ [key]: Number(e.target.value) })}
                      className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-purple-400"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* ============== CAMERA & HAPTICS TAB ============== */}
          {tab === 'camera' && (
            <>
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <Camera className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Chase Camera Style</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'dynamic', label: 'Dynamic', desc: 'Speed & jump chase' },
                    { id: 'close', label: 'Close', desc: 'Low & aggressive' },
                    { id: 'far', label: 'Wide', desc: 'High apex view' },
                  ] as ReadonlyArray<{ id: CameraMode; label: string; desc: string }>).map((m) => {
                    const active = camera.mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onCameraChange({ mode: m.id })}
                        className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl px-2 py-2 transition active:scale-95 ${
                          active
                            ? 'bg-cyan-400 text-slate-950 ring-2 ring-cyan-200'
                            : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        <span className="font-display text-xs font-extrabold">{m.label}</span>
                        <span className={`text-[10px] font-semibold ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                          {m.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onCameraChange({ shake: !camera.shake })}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl bg-white/8 px-4 py-2 text-left transition hover:bg-white/12"
                >
                  <div>
                    <span className="block text-sm font-bold text-white">Camera Impact Shake</span>
                    <span className="block text-[11px] font-medium text-slate-400">
                      Subtle rumble on bumps, landings &amp; boost bursts
                    </span>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                      camera.shake
                        ? 'bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/40'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {camera.shake ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onCameraChange({ dynamicZoom: !camera.dynamicZoom })}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl bg-white/8 px-4 py-2 text-left transition hover:bg-white/12"
                >
                  <div>
                    <span className="block text-sm font-bold text-white">Dynamic Speed FOV</span>
                    <span className="block text-[11px] font-medium text-slate-400">
                      Widens sense of speed during boost &amp; Hyper-Snap
                    </span>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                      camera.dynamicZoom
                        ? 'bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/40'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {camera.dynamicZoom ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              <div className="border-t border-white/10 pt-4">
                <div className="mb-2 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Smartphone className="h-3.5 w-3.5 text-emerald-300" />
                    Haptic Vibration
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {haptics.isSupported() ? 'Device Supported' : 'Browser Dependent'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = !hapticsSettings.enabled;
                    onHapticsChange({ enabled: next });
                    if (next) haptics.trigger('tap');
                  }}
                  className="mb-2 flex min-h-[48px] w-full items-center justify-between rounded-2xl bg-white/8 px-4 py-2 text-left transition hover:bg-white/12"
                >
                  <div>
                    <span className="block text-sm font-bold text-white">Haptic Feedback</span>
                    <span className="block text-[11px] font-medium text-slate-400">
                      Drift tiers, crate ticks, tricks &amp; crashes
                    </span>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                      hapticsSettings.enabled
                        ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {hapticsSettings.enabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as HapticsIntensity[]).map((lvl) => {
                    const active = hapticsSettings.intensity === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        disabled={!hapticsSettings.enabled}
                        onClick={() => {
                          onHapticsChange({ intensity: lvl });
                          haptics.trigger('boost');
                        }}
                        className={`min-h-[42px] rounded-xl px-2 font-display text-xs font-extrabold uppercase transition active:scale-95 disabled:opacity-45 ${
                          active
                            ? 'bg-emerald-400 text-slate-950 ring-2 ring-emerald-200'
                            : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* ============== ASSISTS & AI DIFFICULTY TAB ============== */}
          {tab === 'driving' && (
            <>
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <Bot className="h-3.5 w-3.5 text-rose-300" />
                  <span>AI Bot Difficulty</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'casual', label: 'Casual', desc: 'Forgiving pace' },
                    { id: 'pro', label: 'Pro', desc: 'Fair & fast' },
                    { id: 'legend', label: 'Legend', desc: 'Max drift AI' },
                  ] as ReadonlyArray<{ id: BotDifficulty; label: string; desc: string }>).map((d) => {
                    const active = gameplay.difficulty === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onGameplayChange({ difficulty: d.id })}
                        className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl px-2 py-2 transition active:scale-95 ${
                          active
                            ? 'bg-rose-400 text-slate-950 shadow-lg ring-2 ring-rose-200'
                            : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        <span className="font-display text-sm font-extrabold">{d.label}</span>
                        <span className={`mt-0.5 text-[10px] font-semibold ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                          {d.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs font-medium text-slate-400">
                  Rivals automatically scale to match your equipped car&apos;s upgraded speed and drift power.
                </p>
              </div>

              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <Compass className="h-3.5 w-3.5 text-amber-300" />
                  <span>Steering Assist</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as AssistLevel[]).map((lvl) => {
                    const active = driving.steeringAssist === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => onDrivingChange({ steeringAssist: lvl })}
                        className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl px-2 py-2 transition active:scale-95 ${
                          active
                            ? 'bg-amber-400 text-slate-950 shadow-lg ring-2 ring-amber-200'
                            : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        <span className="font-display text-sm font-extrabold uppercase">{lvl}</span>
                        <span className={`mt-0.5 text-[10px] font-semibold ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                          {lvl === 'high' ? 'Easiest' : lvl === 'medium' ? 'Balanced' : 'Pro Drift'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  Wheel Sensitivity
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['relaxed', 'normal', 'sharp'] as SteerSensitivity[]).map((sens) => {
                    const active = driving.sensitivity === sens;
                    return (
                      <button
                        key={sens}
                        type="button"
                        onClick={() => onDrivingChange({ sensitivity: sens })}
                        className={`min-h-[44px] rounded-xl px-2 py-2 font-display text-xs font-extrabold uppercase transition active:scale-95 ${
                          active
                            ? 'bg-sky-400 text-slate-950 ring-2 ring-sky-200'
                            : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        {sens}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  Wheel Auto-Center
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['gentle', 'smooth', 'fast'] as AutoCenterSpeed[]).map((spd) => {
                    const active = driving.autoCenter === spd;
                    return (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onDrivingChange({ autoCenter: spd })}
                        className={`min-h-[44px] rounded-xl px-2 py-2 font-display text-xs font-extrabold uppercase transition active:scale-95 ${
                          active
                            ? 'bg-emerald-400 text-slate-950 ring-2 ring-emerald-200'
                            : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                        }`}
                      >
                        {spd}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDrivingChange({ edgeGuard: !driving.edgeGuard })}
                className="flex min-h-[50px] items-center justify-between rounded-2xl bg-white/8 px-4 py-2.5 text-left transition hover:bg-white/12 active:scale-[0.99]"
              >
                <div className="flex items-center gap-2.5">
                  <Shield className="h-4 w-4 text-emerald-300" />
                  <div>
                    <span className="block text-sm font-bold text-white">Edge Cushion Assist</span>
                    <span className="block text-[11px] font-medium text-slate-400">
                      Helps prevent accidental cliff falls
                    </span>
                  </div>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                    driving.edgeGuard
                      ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                      : 'bg-white/10 text-slate-400'
                  }`}
                >
                  {driving.edgeGuard ? 'ON' : 'OFF'}
                </span>
              </button>
            </>
          )}

          {/* ============== CONTROLS LAYOUT TAB ============== */}
          {tab === 'controls' && (
            <>
              <div className="rounded-2xl bg-emerald-500/12 p-4 ring-1 ring-emerald-400/35">
                <div className="flex items-center gap-2 text-emerald-300">
                  <Move className="h-5 w-5" />
                  <h3 className="font-display text-base font-extrabold text-white">
                    Move &amp; Resize Race Controls
                  </h3>
                </div>
                <p className="mt-1 text-xs font-medium text-emerald-100/80">
                  Drag your Steering Wheel, Ability, Brake, or MPH Dash anywhere on screen and scale them up or down.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={onOpenControlEditor}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-400 font-display text-xs font-extrabold text-slate-950 hover:bg-emerald-300 active:scale-95"
                  >
                    <Move className="h-4 w-4" />
                    EDIT LAYOUT
                  </button>
                  <button
                    type="button"
                    onClick={onResetControlLayout}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/10 px-4 font-display text-xs font-extrabold text-white hover:bg-white/20 active:scale-95"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reset
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-2xl bg-white/6 p-4 ring-1 ring-white/10">
                {([
                  ['wheel', 'Steering Wheel Size', '#38bdf8'],
                  ['ability', 'Ability Button Size', '#fb923c'],
                  ['brake', 'Brake Button Size', '#fb7185'],
                  ['dash', 'Speedometer Dash Size', '#4ade80'],
                ] as const).map(([key, label, color]) => (
                  <div key={key} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span style={{ color }}>{label}</span>
                      <span className="font-display tabular-nums text-white">
                        {Math.round(controlLayout[key].scale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.65}
                      max={1.55}
                      step={0.05}
                      value={controlLayout[key].scale}
                      onChange={(e) =>
                        onControlLayoutChange({
                          ...controlLayout,
                          [key]: { ...controlLayout[key], scale: Number(e.target.value) },
                        })
                      }
                      className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-emerald-400"
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ============== TITLES TAB ============== */}
          {tab === 'titles' && (
            <>
              <form onSubmit={handleRedeemSubmit} className="flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <Award className="h-3.5 w-3.5 text-yellow-300" />
                  <span>Redeem Title Code</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value);
                      if (codeFeedback) setCodeFeedback(null);
                    }}
                    placeholder="Enter code..."
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    className="min-h-[46px] flex-1 rounded-xl bg-slate-950/90 px-3.5 font-display text-sm font-bold uppercase tracking-wider text-white placeholder-slate-500 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-yellow-300"
                  />
                  <button
                    type="submit"
                    className="min-h-[46px] shrink-0 rounded-xl bg-yellow-300 px-4 font-display text-xs font-extrabold tracking-wider text-slate-950 transition hover:bg-yellow-200 active:scale-95"
                  >
                    REDEEM
                  </button>
                </div>
                {codeFeedback && (
                  <p
                    className={`text-xs font-semibold ${
                      codeFeedback.ok ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {codeFeedback.message}
                  </p>
                )}
              </form>

              {/* Equipped Title Reward Set Showcase */}
              {(() => {
                const activeTitle = PLAYER_TITLES.find((t) => t.id === equippedTitleId) ?? PLAYER_TITLES[0];
                const activeRewards = getTitleExclusiveAccessories(activeTitle.id);
                if (activeRewards.length === 0) return null;
                return (
                  <div
                    className="rounded-2xl p-3 ring-1"
                    style={{ backgroundColor: activeTitle.bgHex, borderColor: activeTitle.borderHex }}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span
                        className="font-display text-xs font-extrabold tracking-wider"
                        style={{ color: activeTitle.colorHex }}
                      >
                        {activeTitle.label} SET EQUIPPED
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                        {activeRewards.length} Exclusive Pieces
                      </span>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
                      {activeRewards.map((acc) => (
                        <div
                          key={acc.id}
                          className="flex w-[74px] shrink-0 flex-col items-center gap-1 rounded-xl bg-slate-950/65 p-1.5 text-center ring-1 ring-white/10"
                        >
                          <CosmeticArt kind="accessory" accessory={acc} size="sm" />
                          <span className="w-full truncate text-[9px] font-extrabold uppercase text-slate-200">
                            {acc.slot}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <span>Your Titles &amp; Exclusive Sets</span>
                  <span className="text-yellow-300">
                    {unlockedTitleIds.length}/{PLAYER_TITLES.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {PLAYER_TITLES.map((t) => {
                    const unlocked =
                      unlockedTitleIds.includes(t.id) ||
                      (t.unlockLevel !== undefined && playerLevel >= t.unlockLevel);
                    const equipped = equippedTitleId === t.id;
                    const rewards = getTitleExclusiveAccessories(t.id);
                    const hasGlider = rewards.some((r) => r.slot === 'glider');
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => unlocked && onEquipTitle(t.id)}
                        className={`flex min-h-[68px] flex-col items-start justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-left transition ${
                          equipped
                            ? 'ring-2 ring-white active:scale-95'
                            : unlocked
                              ? 'ring-1 ring-white/15 hover:ring-white/40 active:scale-95'
                              : 'cursor-not-allowed opacity-65 ring-1 ring-white/10'
                        }`}
                        style={{
                          backgroundColor: unlocked ? t.bgHex : 'rgba(15,23,42,0.72)',
                          borderColor: unlocked ? t.borderHex : undefined,
                        }}
                      >
                        <span className="flex w-full items-center justify-between gap-1">
                          <span
                            className="truncate font-display text-xs font-extrabold tracking-wider"
                            style={{ color: unlocked ? t.colorHex : '#94a3b8' }}
                          >
                            {t.label}
                          </span>
                          {equipped ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-white" />
                          ) : !unlocked ? (
                            <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                          ) : null}
                        </span>
                        {rewards.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            {rewards.map((r) => (
                              <span
                                key={r.id}
                                className="rounded-md bg-slate-950/60 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide"
                                style={{ color: unlocked ? RARITY_META[r.rarity].colorHex : '#94a3b8' }}
                              >
                                {r.slot}
                              </span>
                            ))}
                          </div>
                        )}
                        <span className="text-[10px] font-semibold text-slate-300/90">
                          {equipped
                            ? 'Equipped · Full set active'
                            : unlocked
                              ? hasGlider
                                ? `Tap to equip + ${rewards.length} items & glider`
                                : 'Tap to equip'
                              : t.unlockLevel
                                ? `Reach Lv. ${t.unlockLevel}${hasGlider ? ` · ${rewards.length} items + Glider` : ''}`
                                : rewards.length > 0
                                  ? `Code · ${rewards.length} items + Glider`
                                  : 'Redeem Code'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* ============== CLOUD & SAVE TAB ============== */}
          {tab === 'save' && cloudPanel}
        </div>
      </div>
    </div>
  );
};
