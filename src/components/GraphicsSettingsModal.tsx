import React, { useState } from 'react';
import { Award, Check, CloudRain, Compass, Gauge, Lock, Moon, Move, RotateCcw, Shield, SlidersHorizontal, Sparkles, Sun, Sunset, X } from 'lucide-react';
import { getTitleExclusiveAccessories } from '../game/cosmetics';
import {
  AssistLevel,
  AutoCenterSpeed,
  ControlLayoutSettings,
  DrivingSettings,
  EnvironmentSettings,
  FpsTarget,
  GraphicsQuality,
  GraphicsSettings,
  PLAYER_TITLES,
  PlayerTitleId,
  QUALITY_PRESETS,
  SteerSensitivity,
  TimeOfDay,
  WeatherMode,
} from '../game/types';

interface GraphicsSettingsModalProps {
  settings: GraphicsSettings;
  driving: DrivingSettings;
  environment: EnvironmentSettings;
  controlLayout: ControlLayoutSettings;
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
  onRedeemCode: (code: string) => { ok: boolean; message: string };
  onEquipTitle: (id: PlayerTitleId) => void;
  onClose: () => void;
}

export const GraphicsSettingsModal: React.FC<GraphicsSettingsModalProps> = ({
  settings,
  driving,
  environment,
  controlLayout,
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
  onRedeemCode,
  onEquipTitle,
  onClose,
}) => {
  const [tab, setTab] = useState<'graphics' | 'driving' | 'controls' | 'titles'>('graphics');
  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; message: string } | null>(null);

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

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/78 p-4">
      <div className="animate-modal flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-slate-900 text-white shadow-2xl ring-1 ring-white/18">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-sky-300" />
            <div>
              <h2 className="font-display text-xl font-extrabold leading-none tracking-wide">
                Settings
              </h2>
              <p className="mt-1 font-display tabular-nums text-[11px] font-semibold text-slate-400">
                {fps} FPS · {frameMs.toFixed(1)}ms
                {renderWidth > 0 && renderHeight > 0 ? ` · ${renderWidth}×${renderHeight}` : ''}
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

        {/* Tab Switcher */}
        <div className="grid grid-cols-4 gap-1 border-b border-white/10 bg-slate-950/40 p-2">
          <button
            type="button"
            onClick={() => setTab('graphics')}
            className={`min-h-[40px] rounded-xl px-1.5 font-display text-[11px] font-extrabold tracking-wide transition ${
              tab === 'graphics' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Graphics
          </button>
          <button
            type="button"
            onClick={() => setTab('driving')}
            className={`min-h-[40px] rounded-xl px-1.5 font-display text-[11px] font-extrabold tracking-wide transition ${
              tab === 'driving' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Assists
          </button>
          <button
            type="button"
            onClick={() => setTab('controls')}
            className={`min-h-[40px] rounded-xl px-1.5 font-display text-[11px] font-extrabold tracking-wide transition ${
              tab === 'controls' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Controls
          </button>
          <button
            type="button"
            onClick={() => setTab('titles')}
            className={`min-h-[40px] rounded-xl px-1.5 font-display text-[11px] font-extrabold tracking-wide transition ${
              tab === 'titles' ? 'bg-yellow-300 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Titles
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto p-5">
          {tab === 'graphics' ? (
            <>
              {/* Quality Presets */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-extrabold tracking-wider text-slate-300 uppercase">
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

              {/* FPS Target */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-slate-300 uppercase">
                  <Gauge className="h-3.5 w-3.5 text-emerald-300" />
                  <span>Frame Rate</span>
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
                    iPad Pro Safari tip: to unlock true 120 Hz, turn off Low Power Mode and disable{' '}
                    <span className="font-bold text-white">Prefer Page Rendering Updates near 60fps</span> in
                    Settings → Apps → Safari → Advanced → Feature Flags.
                  </p>
                )}
              </div>

              {/* Time of Day & Weather */}
              <div className="border-t border-white/10 pt-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-slate-300 uppercase">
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

              {/* Extra Quality Toggles */}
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

                <button
                  type="button"
                  onClick={() => onChange({ showFps: !settings.showFps })}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl bg-white/8 px-4 py-2 text-left transition hover:bg-white/12 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <Gauge className="h-4 w-4 text-emerald-300" />
                    <div>
                      <span className="block text-sm font-bold text-white">FPS &amp; Stats Overlay</span>
                      <span className="block text-[11px] font-medium text-slate-400">
                        Show live FPS, ms &amp; resolution
                      </span>
                    </div>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold ${
                      settings.showFps
                        ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {settings.showFps ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            </>
          ) : tab === 'driving' ? (
            <>
              {/* Steering Assist Strength */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-slate-300 uppercase">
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
                <p className="mt-2 text-xs font-medium text-slate-400">
                  {driving.steeringAssist === 'high'
                    ? 'Strong corner smoothing & auto-centering for relaxed drifting.'
                    : driving.steeringAssist === 'medium'
                      ? 'Light drift stability while leaving sharper lines in your hands.'
                      : 'Raw arcade feel with wide counter-steer freedom.'}
                </p>
              </div>

              {/* Wheel Sensitivity */}
              <div>
                <div className="mb-2 text-xs font-extrabold tracking-wider text-slate-300 uppercase">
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

              {/* Auto-Center Return Speed */}
              <div>
                <div className="mb-2 text-xs font-extrabold tracking-wider text-slate-300 uppercase">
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

              {/* Edge Guard Toggle */}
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
          ) : tab === 'controls' ? (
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
          ) : (
            <>
              {/* Redeem Title Code Form */}
              <form onSubmit={handleRedeemSubmit} className="flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-slate-300 uppercase">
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

              {/* Unlocked & Locked Title Grid */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-extrabold tracking-wider text-slate-300 uppercase">
                  <span>Your Titles</span>
                  <span className="text-yellow-300">
                    {unlockedTitleIds.length}/{PLAYER_TITLES.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PLAYER_TITLES.map((t) => {
                    const unlocked =
                      unlockedTitleIds.includes(t.id) ||
                      (t.unlockLevel !== undefined && playerLevel >= t.unlockLevel);
                    const equipped = equippedTitleId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => unlocked && onEquipTitle(t.id)}
                        className={`flex min-h-[54px] flex-col items-start justify-center rounded-2xl px-3 py-2 text-left transition ${
                          equipped
                            ? 'ring-2 ring-white active:scale-95'
                            : unlocked
                              ? 'ring-1 ring-white/15 hover:ring-white/40 active:scale-95'
                              : 'cursor-not-allowed opacity-55 ring-1 ring-white/10'
                        }`}
                        style={{
                          backgroundColor: unlocked ? t.bgHex : 'rgba(15,23,42,0.7)',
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
                        <span className="mt-0.5 text-[10px] font-semibold text-slate-300/90">
                          {equipped
                            ? 'Equipped'
                            : unlocked
                              ? 'Tap to equip'
                              : t.unlockLevel
                                ? `Reach Lv. ${t.unlockLevel}`
                                : getTitleExclusiveAccessories(t.id).length > 0
                                  ? 'Code + Aura'
                                  : 'Redeem Code'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
