import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Car, Check, Coins, Home, Music, Play, RotateCcw, ShoppingBag, Shuffle, SlidersHorizontal, Trophy, Volume2, VolumeX } from 'lucide-react';
import { AbilityButton, AbilityButtonHandle } from './components/AbilityButton';
import { CarDashboardBox, CarDashboardHandle } from './components/CarDashboardBox';
import { ControlsLayoutEditor } from './components/ControlsLayoutEditor';
import { GarageOverlay } from './components/GarageOverlay';
import { GraphicsSettingsModal } from './components/GraphicsSettingsModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PopupLayer, PopupLayerHandle } from './components/PopupLayer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShopModal } from './components/ShopModal';
import { SteeringWheelControl, SteeringWheelHandle } from './components/SteeringWheelControl';
import { TrickBookModal } from './components/TrickBookModal';
import {
  AccessorySlot,
  DailyShopItem,
  DEFAULT_EQUIPPED_COSMETICS,
} from './game/cosmetics';
import { HyperDriftEngine } from './game/HyperDriftEngine';
import {
  CarId,
  ControlLayoutSettings,
  DEFAULT_CONTROL_LAYOUT,
  DEFAULT_DRIVING_SETTINGS,
  DEFAULT_GRAPHICS_SETTINGS,
  DrivingSettings,
  getCarSpec,
  getPlayerTitle,
  GraphicsSettings,
  HudSnapshot,
  PlayerTitleId,
  TakedownPopup,
  TelemetryFrame,
  TOTAL_LAPS,
  WORLDS,
  WorldId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  worldId: 'sky-circuit',
  level: 1,
  levelThemeName: 'Sky Circuit',
  levelThemeAccent: '#38bdf8',
  trackStyleName: 'Sky Classic',
  equippedCarId: 'street-tuner',
  garageCarId: 'street-tuner',
  equippedTitleId: 'rookie',
  unlockedTitleIds: ['rookie'],
  totalCoins: 0,
  unlockedCarIds: ['street-tuner'],
  position: 6,
  totalCars: 6,
  lap: 1,
  totalLaps: TOTAL_LAPS,
  lapProgress: 0,
  overallProgress: 0,
  speedMph: 0,
  driftCharge: 0,
  driftCharged: false,
  isDrifting: false,
  boostActive: false,
  boostRemaining: 0,
  hyperSnapActive: false,
  driftCombo: 0,
  takedowns: 0,
  tricks: 0,
  raceCoins: 0,
  raceTime: 0,
  bestTime: null,
  muted: false,
  musicOn: true,
  graphics: { ...DEFAULT_GRAPHICS_SETTINGS },
  driving: { ...DEFAULT_DRIVING_SETTINGS },
  controlLayout: {
    wheel: { ...DEFAULT_CONTROL_LAYOUT.wheel },
    ability: { ...DEFAULT_CONTROL_LAYOUT.ability },
    dash: { ...DEFAULT_CONTROL_LAYOUT.dash },
  },
  ownedAccessoryIds: [],
  ownedWinEffectIds: ['win-confetti-pop'],
  equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
  renderWidth: 0,
  renderHeight: 0,
  renderScalePct: 100,
  fps: 60,
  frameMs: 16.6,
  isPortrait: false,
  wipeoutReason: 'Slid off the sky cliff!',
  rewards: {
    podiumBonus: 0,
    trackCoins: 0,
    takedownCoins: 0,
    trickCoins: 0,
    totalEarned: 0,
  },
};

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${mins}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HyperDriftEngine | null>(null);
  const wheelRef = useRef<SteeringWheelHandle | null>(null);
  const dashRef = useRef<CarDashboardHandle | null>(null);
  const abilityRef = useRef<AbilityButtonHandle | null>(null);
  const popupRef = useRef<PopupLayerHandle | null>(null);
  const boostFlashRef = useRef<HTMLDivElement | null>(null);
  const boostFlashAnimRef = useRef<Animation | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [trickBookOpen, setTrickBookOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [controlEditorOpen, setControlEditorOpen] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const handleTelemetry = (t: TelemetryFrame) => {
      wheelRef.current?.updateTelemetry(t);
      dashRef.current?.updateTelemetry(t);
      abilityRef.current?.updateTelemetry(t);
    };

    const handlePopup = (popup: TakedownPopup) => {
      popupRef.current?.showPopup(popup);
    };

    // Pure GPU-composited radial vignette flash (zero offsetWidth reflow, zero box-shadow repaint!)
    const handleBoostBurst = (kind: 'boost' | 'snap' | 'trick' | 'fling' | 'blink' | 'hop' | 'ability') => {
      const flash = boostFlashRef.current;
      if (!flash) return;
      const edgeColor =
        kind === 'snap'
          ? 'rgba(168, 85, 247, 0.56)'
          : kind === 'fling'
            ? 'rgba(244, 114, 182, 0.58)'
            : kind === 'blink' || kind === 'ability'
              ? 'rgba(34, 211, 238, 0.54)'
              : kind === 'hop'
                ? 'rgba(74, 222, 128, 0.52)'
                : kind === 'trick'
                  ? 'rgba(250, 204, 21, 0.5)'
                  : 'rgba(56, 189, 248, 0.5)';
      flash.style.background = `radial-gradient(ellipse at center, transparent 52%, ${edgeColor} 100%)`;
      boostFlashAnimRef.current?.cancel();
      if (typeof flash.animate === 'function') {
        boostFlashAnimRef.current = flash.animate(
          [
            { opacity: 0.92, transform: 'scale(0.98)' },
            { opacity: 0, transform: 'scale(1.06)' },
          ],
          { duration: 360, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' },
        );
      }
    };

    const engine = new HyperDriftEngine(el, {
      onHudUpdate: setHud,
      onTelemetry: handleTelemetry,
      onPopup: handlePopup,
      onBoostBurst: handleBoostBurst,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSteerChange = useCallback((value: number) => {
    engineRef.current?.setWheelSteering(value);
  }, []);

  const handleStart = () => engineRef.current?.startRace();
  const handleSelectWorld = (id: WorldId) => engineRef.current?.selectWorld(id);
  const handleReturnMenu = () => engineRef.current?.returnToMenu();
  const handleOpenGarage = () => engineRef.current?.openGarage();
  const handleCloseGarage = () => engineRef.current?.closeGarage();
  const handleSelectGarageCar = (id: CarId) => engineRef.current?.selectGarageCar(id);
  const handleBuyOrEquip = (id: CarId) => engineRef.current?.buyOrEquipCar(id);
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleToggleMusic = () => engineRef.current?.toggleMusic();
  const handleGraphicsChange = (patch: Partial<GraphicsSettings>) => engineRef.current?.setGraphicsSettings(patch);
  const handleDrivingChange = (patch: Partial<DrivingSettings>) => engineRef.current?.setDrivingSettings(patch);
  const handleControlLayoutChange = (layout: ControlLayoutSettings) => engineRef.current?.setControlLayout(layout);
  const handleResetControlLayout = () => engineRef.current?.resetControlLayout();
  const handleBuyDailyItem = (item: DailyShopItem) =>
    engineRef.current?.buyDailyShopItem(item) ?? { ok: false, message: 'Still loading.' };
  const handleOpenAccCrate = () =>
    engineRef.current?.openAccessoryCrate() ?? { ok: false, message: 'Still loading.' };
  const handleOpenWinCrate = () =>
    engineRef.current?.openWinEffectCrate() ?? { ok: false, message: 'Still loading.' };
  const handleEquipAccessory = (slot: AccessorySlot, id: string | null) =>
    engineRef.current?.equipAccessory(slot, id);
  const handleEquipWinEffect = (id: string) => engineRef.current?.equipWinEffect(id);
  const handlePreviewWinEffect = (id: string) => engineRef.current?.previewWinEffect(id);
  const handleRedeemCode = (code: string) =>
    engineRef.current?.redeemTitleCode(code) ?? { ok: false, message: 'Engine still loading.' };
  const handleEquipTitle = (id: PlayerTitleId) => engineRef.current?.equipTitle(id);
  const handleRollNewMap = () => engineRef.current?.rollNewMap();
  const handleActivateAbility = useCallback(() => {
    engineRef.current?.triggerAbility();
  }, []);

  const equippedSpec = getCarSpec(hud.equippedCarId);
  const titleSpec = getPlayerTitle(hud.equippedTitleId);

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-400 select-none">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Live FPS & Performance Stats Readout (toggleable in Settings) */}
      {hud.graphics.showFps && (
        <div className="safe-x pointer-events-none fixed left-0 top-[72px] z-25 ml-3 flex items-center gap-2 rounded-lg bg-slate-950/76 px-2.5 py-1 font-display tabular-nums text-[11px] font-bold tracking-wide text-white ring-1 ring-white/12 sm:ml-4">
          <span
            className={
              hud.fps >= hud.graphics.fpsTarget * 0.85
                ? 'text-emerald-300'
                : hud.fps >= 45
                  ? 'text-amber-300'
                  : 'text-rose-300'
            }
          >
            {hud.fps} FPS
          </span>
          <span className="text-white/30" aria-hidden="true">·</span>
          <span className="text-slate-200">{hud.frameMs.toFixed(1)}ms</span>
          <span className="text-white/30" aria-hidden="true">·</span>
          <span className="text-sky-300">{hud.graphics.quality.toUpperCase()}</span>
          {hud.graphics.autoScale && hud.renderScalePct < 100 && (
            <>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="text-amber-300">{hud.renderScalePct}%</span>
            </>
          )}
          {hud.renderWidth > 0 && hud.renderHeight > 0 && (
            <>
              <span className="hidden text-white/30 sm:inline" aria-hidden="true">·</span>
              <span className="hidden text-slate-400 sm:inline">
                {hud.renderWidth}×{hud.renderHeight}
              </span>
            </>
          )}
        </div>
      )}

      {/* GPU-composited edge glow burst for Boost / Ability / Tricks / Glitches */}
      <div
        ref={boostFlashRef}
        className="pointer-events-none fixed inset-0 z-10 opacity-0 will-change-transform"
      />

      {/* Zero-re-render Stunt / Takedown / Ability Popups */}
      <PopupLayer ref={popupRef} />

      {/* Active Race Top HUD */}
      {hud.phase === 'racing' && (
        <div className="safe-top safe-x pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-1.5 sm:gap-2.5">
          {/* Position Readout */}
          <div className="flex shrink-0 items-baseline gap-0.5 rounded-xl bg-slate-950/75 px-2.5 py-1.5 text-white ring-1 ring-white/15 sm:gap-1 sm:rounded-2xl sm:px-3.5 sm:py-2">
            <span className="font-display tabular-nums text-xl font-extrabold leading-none text-amber-300 sm:text-3xl">
              {ordinal(hud.position)}
            </span>
            <span className="hidden font-display tabular-nums text-xs font-bold text-slate-300 sm:inline sm:text-sm">
              / {hud.totalCars}
            </span>
          </div>

          {/* Level + Lap Progress Bar */}
          <div className="flex min-w-0 flex-1 max-w-[320px] flex-col gap-1 rounded-xl bg-slate-950/72 px-2.5 py-1.5 ring-1 ring-white/15 sm:rounded-2xl sm:px-3.5 sm:py-2">
            <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold tracking-wide text-white sm:gap-2 sm:text-[11px]">
              <span className="font-display whitespace-nowrap" style={{ color: hud.levelThemeAccent }}>
                Lv.{hud.level}
              </span>
              <span className="whitespace-nowrap">
                L{hud.lap}/{hud.totalLaps}
              </span>
              <span className="inline-flex items-center gap-0.5 font-display tabular-nums text-amber-300 whitespace-nowrap sm:gap-1">
                <Coins className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                {hud.totalCoins}
              </span>
              <span className="font-display tabular-nums text-sky-300 whitespace-nowrap">
                {formatTime(hud.raceTime)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/18 sm:h-2">
              <div
                className="h-full rounded-full bg-sky-400 transition-[width] duration-75"
                style={{ width: `${Math.round(hud.overallProgress * 100)}%` }}
              />
            </div>
          </div>

          {/* Tricks, Settings, Music, Home & Mute Buttons */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setTrickBookOpen(true)}
              aria-label="Open trick book"
              className="hidden h-9 w-9 items-center justify-center rounded-xl bg-slate-950/75 text-amber-300 ring-1 ring-amber-400/35 transition hover:bg-slate-900 active:scale-95 sm:flex sm:h-11 sm:w-11 sm:rounded-2xl"
            >
              <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Graphics, assists and titles settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950/75 text-sky-300 ring-1 ring-sky-400/35 transition hover:bg-slate-900 active:scale-95 sm:h-11 sm:w-11 sm:rounded-2xl"
            >
              <SlidersHorizontal className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={handleToggleMusic}
              aria-label={hud.musicOn ? 'Pause piano music' : 'Play piano music'}
              className={`hidden h-9 w-9 items-center justify-center rounded-xl ring-1 transition active:scale-95 sm:flex sm:h-11 sm:w-11 sm:rounded-2xl ${
                hud.musicOn
                  ? 'bg-slate-950/75 text-sky-300 ring-sky-400/35 hover:bg-slate-900'
                  : 'bg-slate-950/55 text-slate-500 ring-white/10 hover:bg-slate-900'
              }`}
            >
              <Music className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={handleReturnMenu}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950/75 text-white ring-1 ring-white/15 transition hover:bg-slate-900 active:scale-95 sm:h-11 sm:w-11 sm:rounded-2xl"
            >
              <Home className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950/75 text-white ring-1 ring-white/15 transition hover:bg-slate-900 active:scale-95 sm:h-11 sm:w-11 sm:rounded-2xl"
            >
              {hud.muted ? <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" /> : <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />}
            </button>
          </div>
        </div>
      )}

      {/* Active Race Side-by-Side Interactive Steering Wheel + Ability Button + Custom Car MPH Dashboard (fits 360px+ phones!) */}
      {hud.phase === 'racing' && (
        <div className="safe-bottom safe-x pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-center gap-2 pb-1 sm:gap-4 sm:pb-2">
          <div
            style={{
              transform: `translate3d(${hud.controlLayout.wheel.offsetX}px, ${hud.controlLayout.wheel.offsetY}px, 0) scale(${hud.controlLayout.wheel.scale})`,
              transformOrigin: 'bottom left',
            }}
          >
            <SteeringWheelControl
              ref={wheelRef}
              carId={hud.equippedCarId}
              sensitivity={hud.driving.sensitivity}
              autoCenter={hud.driving.autoCenter}
              onSteerChange={handleSteerChange}
            />
          </div>
          <div
            style={{
              transform: `translate3d(${hud.controlLayout.ability.offsetX}px, ${hud.controlLayout.ability.offsetY}px, 0) scale(${hud.controlLayout.ability.scale})`,
              transformOrigin: 'bottom center',
            }}
          >
            <AbilityButton
              ref={abilityRef}
              ability={equippedSpec.ability}
              onActivate={handleActivateAbility}
            />
          </div>
          <div
            className="relative h-[96px] w-[158px] shrink-0 sm:h-[136px] sm:w-[232px]"
            style={{
              transform: `translate3d(${hud.controlLayout.dash.offsetX}px, ${hud.controlLayout.dash.offsetY}px, 0) scale(${hud.controlLayout.dash.scale})`,
              transformOrigin: 'bottom right',
            }}
          >
            <div className="absolute bottom-0 right-0 origin-bottom-right scale-[0.76] sm:scale-100">
              <CarDashboardBox ref={dashRef} carId={hud.equippedCarId} />
            </div>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {hud.phase === 'title' && (
        <div className="safe-top safe-bottom safe-x pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between py-4 sm:py-6">
          {/* Top Bar: Level + Coins left, New Map + Settings + Music + Mute right */}
          <div className="flex w-full items-center justify-between gap-1.5 sm:gap-2.5">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="flex items-center rounded-xl bg-slate-950/78 px-2.5 py-1.5 ring-1 ring-sky-400/35 sm:rounded-2xl sm:px-3.5 sm:py-2">
                <span className="font-display tabular-nums text-xs font-extrabold leading-none text-sky-300 sm:text-sm">
                  LV.{hud.level}
                </span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/78 px-2.5 py-1.5 text-amber-300 ring-1 ring-amber-400/35 sm:gap-2 sm:rounded-2xl sm:px-3.5 sm:py-2">
                <Coins className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="font-display tabular-nums text-sm font-extrabold leading-none sm:text-base">
                  {hud.totalCoins}
                </span>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={handleRollNewMap}
                aria-label="Generate new track layout"
                title="Generate new track"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/80 text-emerald-300 ring-1 ring-emerald-400/35 transition hover:bg-slate-800 active:scale-95 sm:h-11 sm:w-11"
              >
                <Shuffle className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Settings, assists and titles"
                className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-900/80 px-2.5 text-[11px] font-extrabold tracking-wide text-sky-300 ring-1 ring-sky-400/35 transition hover:bg-slate-800 active:scale-95 sm:h-11 sm:px-3 sm:text-xs"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span className="hidden font-display sm:inline">
                  {hud.graphics.quality.toUpperCase()} · {hud.graphics.fpsTarget}
                </span>
              </button>
              <button
                type="button"
                onClick={handleToggleMusic}
                aria-label={hud.musicOn ? 'Pause piano music' : 'Play piano music'}
                className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 transition active:scale-95 sm:h-11 sm:w-11 ${
                  hud.musicOn
                    ? 'bg-slate-900/80 text-sky-300 ring-sky-400/35 hover:bg-slate-800'
                    : 'bg-slate-900/60 text-slate-500 ring-white/10 hover:bg-slate-800'
                }`}
              >
                <Music className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/80 text-white ring-1 ring-white/20 transition hover:bg-slate-800 active:scale-95 sm:h-11 sm:w-11"
              >
                {hud.muted ? <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" /> : <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />}
              </button>
            </div>
          </div>

          {/* Title Lockup + Player Title Badge */}
          <div className="flex flex-col items-center text-center">
            <span
              className="mb-2 inline-flex items-center rounded-xl border px-3 py-1 font-display text-[11px] font-extrabold tracking-[0.16em] shadow-lg"
              style={{ color: titleSpec.colorHex, backgroundColor: titleSpec.bgHex, borderColor: titleSpec.borderHex }}
            >
              {titleSpec.label}
            </span>
            <h1
              className="font-display text-5xl font-extrabold tracking-tight text-white sm:text-7xl"
              style={{ textShadow: '0 6px 26px rgba(15, 23, 42, 0.5)', textWrap: 'balance' }}
            >
              Apex <span className="text-amber-300">Drift</span>
            </h1>
            <p
              className="mt-2 max-w-sm px-2 text-xs font-semibold text-white/95 sm:text-base"
              style={{ textShadow: '0 2px 12px rgba(15, 23, 42, 0.65)' }}
            >
              Lv.{hud.level} · {hud.levelThemeName} · {hud.trackStyleName}
            </p>
          </div>

          {/* World Picker + PLAY + GARAGE Menu */}
          <div className="pointer-events-auto flex w-full max-w-md flex-col items-center gap-3">
            {/* 2-World Selector Cards */}
            <div className="grid w-full grid-cols-2 gap-2.5">
              {WORLDS.map((w) => {
                const selected = hud.worldId === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => handleSelectWorld(w.id)}
                    className={`relative flex min-h-[68px] flex-col items-start justify-end overflow-hidden rounded-2xl p-3 text-left transition active:scale-[0.97] ${
                      selected
                        ? 'ring-2 ring-white shadow-xl'
                        : 'opacity-85 ring-1 ring-white/25 hover:opacity-100'
                    }`}
                    style={{ background: w.bgGradient }}
                  >
                    {selected && (
                      <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-slate-950 shadow">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    )}
                    <span
                      className="font-display text-sm font-extrabold tracking-wide text-white"
                      style={{ textShadow: '0 2px 8px rgba(15,23,42,0.7)' }}
                    >
                      {w.name}
                    </span>
                    <span
                      className="text-[10px] font-semibold text-white/95"
                      style={{ textShadow: '0 1px 6px rgba(15,23,42,0.7)' }}
                    >
                      {w.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex w-full items-center gap-2">
              <button
                type="button"
                onClick={handleStart}
                className="flex min-h-[58px] flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-500 px-5 py-3.5 font-display text-xl font-extrabold tracking-wider text-white shadow-xl ring-2 ring-white/30 transition hover:bg-rose-400 active:scale-[0.97]"
              >
                <Play className="h-6 w-6 fill-current" />
                PLAY
              </button>
              <button
                type="button"
                onClick={handleOpenGarage}
                className="flex min-h-[58px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-950/84 px-3.5 py-3.5 font-display text-sm font-extrabold tracking-wider text-white shadow-xl ring-1 ring-white/25 transition hover:bg-slate-900 active:scale-[0.97]"
              >
                <Car className="h-5 w-5 text-amber-300" />
                <span className="hidden sm:inline">CARS</span>
              </button>
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex min-h-[58px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-950/84 px-3.5 py-3.5 font-display text-sm font-extrabold tracking-wider text-purple-300 shadow-xl ring-1 ring-purple-400/40 transition hover:bg-slate-900 active:scale-[0.97]"
              >
                <ShoppingBag className="h-5 w-5" />
                <span className="hidden sm:inline">SHOP</span>
              </button>
              <button
                type="button"
                onClick={() => setTrickBookOpen(true)}
                className="flex min-h-[58px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-950/84 px-3.5 py-3.5 font-display text-sm font-extrabold tracking-wider text-amber-300 shadow-xl ring-1 ring-amber-400/35 transition hover:bg-slate-900 active:scale-[0.97]"
              >
                <BookOpen className="h-5 w-5" />
                <span className="hidden sm:inline">TRICKS</span>
              </button>
            </div>
            <div
              className="text-xs font-semibold tracking-wide text-white/90"
              style={{ textShadow: '0 2px 8px rgba(15, 23, 42, 0.7)' }}
            >
              14 cars · Daily shop &amp; crates · 5 tricks · 7 glitches
              {hud.bestTime !== null ? ` · Best ${formatTime(hud.bestTime)}` : ''}
            </div>
          </div>
        </div>
      )}

      {/* 3D Garage Turntable Overlay */}
      {hud.phase === 'garage' && (
        <GarageOverlay
          selectedCarId={hud.garageCarId}
          equippedCarId={hud.equippedCarId}
          equippedTitleId={hud.equippedTitleId}
          unlockedCarIds={hud.unlockedCarIds}
          totalCoins={hud.totalCoins}
          playerLevel={hud.level}
          onSelectCar={handleSelectGarageCar}
          onBuyOrEquip={handleBuyOrEquip}
          onOpenTricks={() => setTrickBookOpen(true)}
          onClose={handleCloseGarage}
        />
      )}

      {/* Victory / Wipeout Overlay */}
      {(hud.phase === 'victory' || hud.phase === 'wipeout') && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-5">
          <div className="animate-modal w-full max-w-sm rounded-3xl bg-slate-900 p-6 text-center text-white shadow-2xl ring-1 ring-white/15 sm:p-7">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
              {hud.phase === 'victory' ? (
                <Trophy className="h-8 w-8 text-amber-300" />
              ) : (
                <RotateCcw className="h-7 w-7 text-rose-400" />
              )}
            </div>

            <div className="mt-3 flex justify-center">
              <span
                className="inline-flex items-center rounded-lg border px-2.5 py-0.5 font-display text-[10px] font-extrabold tracking-[0.14em]"
                style={{ color: titleSpec.colorHex, backgroundColor: titleSpec.bgHex, borderColor: titleSpec.borderHex }}
              >
                {titleSpec.label}
              </span>
            </div>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-wide">
              {hud.phase === 'victory' ? `Level ${Math.max(1, hud.level - 1)} Clear` : 'Wipeout'}
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-300">
              {hud.phase === 'victory'
                ? `${ordinal(hud.position)} Place · Next: Lv. ${hud.level} new map!`
                : hud.wipeoutReason}
            </p>

            {/* Primary Stats */}
            <div className="mt-4 flex items-center justify-center gap-4 border-y border-white/10 py-3 text-sm">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-400">Time</span>
                <span className="font-display tabular-nums text-base font-bold text-white">
                  {formatTime(hud.raceTime)}
                </span>
              </div>
              <span className="h-7 w-px bg-white/10" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-400">KOs</span>
                <span className="font-display tabular-nums text-base font-bold text-orange-300">
                  {hud.takedowns}
                </span>
              </div>
              <span className="h-7 w-px bg-white/10" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-400">Tricks</span>
                <span className="font-display tabular-nums text-base font-bold text-cyan-300">
                  {hud.tricks}
                </span>
              </div>
              <span className="h-7 w-px bg-white/10" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-400">Coins</span>
                <span className="font-display tabular-nums text-base font-bold text-amber-300">
                  +{hud.rewards.totalEarned}
                </span>
              </div>
            </div>

            {/* Itemized Coin Breakdown */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-300">
              {hud.rewards.podiumBonus > 0 && <span>Podium +{hud.rewards.podiumBonus}</span>}
              <span>Track +{Math.max(0, hud.rewards.trackCoins)}</span>
              {hud.rewards.takedownCoins > 0 && <span>KO +{hud.rewards.takedownCoins}</span>}
              {hud.rewards.trickCoins > 0 && <span>Tricks +{hud.rewards.trickCoins}</span>}
            </div>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={handleStart}
                className="flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 py-3 font-display text-base font-extrabold tracking-wider text-white shadow-lg ring-1 ring-white/25 transition hover:bg-rose-400 active:scale-[0.97]"
              >
                {hud.phase === 'victory' ? <Play className="h-4 w-4 fill-current" /> : <RotateCcw className="h-4 w-4" />}
                {hud.phase === 'victory' ? `LEVEL ${hud.level}` : 'RETRY'}
              </button>
              <button
                type="button"
                onClick={handleOpenGarage}
                className="flex min-h-[54px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-800 px-3.5 py-3 font-display text-sm font-extrabold tracking-wider text-white ring-1 ring-white/20 transition hover:bg-slate-700 active:scale-[0.97]"
              >
                <Car className="h-4 w-4 text-amber-300" />
                CARS
              </button>
              <button
                type="button"
                onClick={handleReturnMenu}
                aria-label="Return to menu"
                className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-white ring-1 ring-white/20 transition hover:bg-slate-700 active:scale-[0.97]"
              >
                <Home className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {trickBookOpen && <TrickBookModal onClose={() => setTrickBookOpen(false)} />}

      {shopOpen && (
        <ShopModal
          coins={hud.totalCoins}
          ownedAccessoryIds={hud.ownedAccessoryIds}
          ownedWinEffectIds={hud.ownedWinEffectIds}
          equippedCosmetics={hud.equippedCosmetics}
          onBuyDailyItem={handleBuyDailyItem}
          onOpenAccessoryCrate={handleOpenAccCrate}
          onOpenWinEffectCrate={handleOpenWinCrate}
          onEquipAccessory={handleEquipAccessory}
          onEquipWinEffect={handleEquipWinEffect}
          onPreviewWinEffect={handlePreviewWinEffect}
          onClose={() => setShopOpen(false)}
        />
      )}

      {controlEditorOpen && (
        <ControlsLayoutEditor
          layout={hud.controlLayout}
          onChange={handleControlLayoutChange}
          onReset={handleResetControlLayout}
          onDone={() => setControlEditorOpen(false)}
        />
      )}

      {settingsOpen && (
        <GraphicsSettingsModal
          settings={hud.graphics}
          driving={hud.driving}
          controlLayout={hud.controlLayout}
          equippedTitleId={hud.equippedTitleId}
          unlockedTitleIds={hud.unlockedTitleIds}
          playerLevel={hud.level}
          renderWidth={hud.renderWidth}
          renderHeight={hud.renderHeight}
          renderScalePct={hud.renderScalePct}
          fps={hud.fps}
          frameMs={hud.frameMs}
          onChange={handleGraphicsChange}
          onDrivingChange={handleDrivingChange}
          onControlLayoutChange={handleControlLayoutChange}
          onResetControlLayout={handleResetControlLayout}
          onOpenControlEditor={() => {
            setSettingsOpen(false);
            setControlEditorOpen(true);
          }}
          onRedeemCode={handleRedeemCode}
          onEquipTitle={handleEquipTitle}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
