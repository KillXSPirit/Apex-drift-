import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  Coins,
  Gauge,
  Lock,
  Palette,
  Sliders,
  Sparkles,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CAR_CATALOG,
  CarCustomization,
  CarId,
  CarSpoilerMode,
  CarStance,
  CarUpgrades,
  computeEffectiveCarStats,
  DEFAULT_CAR_CUSTOMIZATION,
  GarageCameraPreset,
  getCarSpec,
  getPlayerTitle,
  MAX_CAR_UPGRADE_LEVEL,
  PAINT_SWATCHES,
  PlayerTitleId,
  RIM_SWATCHES,
  UPGRADE_META,
} from '../game/types';

interface GarageOverlayProps {
  selectedCarId: CarId;
  equippedCarId: CarId;
  equippedTitleId: PlayerTitleId;
  unlockedCarIds: CarId[];
  totalCoins: number;
  playerLevel: number;
  carCustomizations: Partial<Record<CarId, CarCustomization>>;
  cameraPreset: GarageCameraPreset;
  garageZoom: number;
  onSelectCar: (id: CarId) => void;
  onBuyOrEquip: (id: CarId) => void;
  onCameraPreset: (preset: GarageCameraPreset) => void;
  onAdjustZoom: (delta: number) => void;
  onCustomizeCar: (carId: CarId, patch: Partial<Omit<CarCustomization, 'upgrades'>>) => void;
  onBuyUpgrade: (carId: CarId, key: keyof CarUpgrades) => { ok: boolean; message: string };
  onOpenTricks: () => void;
  onClose: () => void;
}

const StatBar: React.FC<{
  label: string;
  baseValue: number;
  effectiveValue: number;
  previewValue?: number;
  color: string;
}> = ({ label, baseValue, effectiveValue, previewValue, color }) => {
  const shown = previewValue ?? effectiveValue;
  const gain = shown - baseValue;
  return (
    <div className="flex items-center gap-2.5 text-xs font-semibold">
      <span className="w-12 text-slate-300">{label}</span>
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-white/12">
        <div
          className="absolute inset-y-0 left-0 rounded-full opacity-45"
          style={{ width: `${baseValue}%`, backgroundColor: color }}
        />
        <div
          className="relative h-full rounded-full transition-[width] duration-250"
          style={{ width: `${shown}%`, backgroundColor: color }}
        />
      </div>
      <span className="font-display tabular-nums w-12 text-right text-white">
        {shown}
        {gain > 0 && (
          <span className="ml-0.5 text-[10px] font-bold text-emerald-300">+{gain}</span>
        )}
      </span>
    </div>
  );
};

const CAMERA_PRESETS: ReadonlyArray<{ id: GarageCameraPreset; label: string }> = [
  { id: 'wide', label: 'Outside' },
  { id: 'overview', label: 'Orbit' },
  { id: 'front', label: 'Front' },
  { id: 'rear', label: 'Rear' },
  { id: 'wheels', label: 'Wheels' },
];

const STANCE_OPTIONS: ReadonlyArray<{ id: CarStance; label: string; desc: string }> = [
  { id: 'stock', label: 'Stock', desc: 'Balanced' },
  { id: 'lowered', label: 'Lowered', desc: 'Sport drop' },
  { id: 'slammed', label: 'Slammed', desc: 'Wide camber' },
  { id: 'lifted', label: 'Lifted', desc: 'High clearance' },
];

const SPOILER_OPTIONS: ReadonlyArray<{ id: CarSpoilerMode; label: string }> = [
  { id: 'stock', label: 'Stock Wing' },
  { id: 'carbon', label: 'Carbon GT' },
  { id: 'tall', label: 'Hyper Wing' },
  { id: 'none', label: 'Clean Deck' },
];

export const GarageOverlay: React.FC<GarageOverlayProps> = ({
  selectedCarId,
  equippedCarId,
  equippedTitleId,
  unlockedCarIds,
  totalCoins,
  playerLevel,
  carCustomizations,
  cameraPreset,
  garageZoom,
  onSelectCar,
  onBuyOrEquip,
  onCameraPreset,
  onAdjustZoom,
  onCustomizeCar,
  onBuyUpgrade,
  onOpenTricks,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<'overview' | 'paint' | 'stance' | 'upgrades'>('overview');
  const [upgradeToast, setUpgradeToast] = useState<{ ok: boolean; text: string; seq: number } | null>(null);
  const [hoveredUpgrade, setHoveredUpgrade] = useState<keyof CarUpgrades | null>(null);

  const spec = getCarSpec(selectedCarId);
  const titleSpec = getPlayerTitle(equippedTitleId);
  const isUnlocked = unlockedCarIds.includes(spec.id);
  const isEquipped = equippedCarId === spec.id;
  const levelMet = playerLevel >= spec.unlockLevel;
  const ownerLocked = Boolean(spec.ownerExclusive) && !isUnlocked;
  const canAfford = totalCoins >= spec.price;
  const canBuy = !ownerLocked && levelMet && canAfford;

  const rawCustom = carCustomizations[spec.id];
  const custom: CarCustomization = rawCustom
    ? {
        ...DEFAULT_CAR_CUSTOMIZATION,
        ...rawCustom,
        upgrades: {
          ...DEFAULT_CAR_CUSTOMIZATION.upgrades,
          ...(rawCustom.upgrades ?? {}),
        },
      }
    : DEFAULT_CAR_CUSTOMIZATION;
  const effectiveStats = computeEffectiveCarStats(spec, custom);

  const previewStats = hoveredUpgrade && (custom.upgrades[hoveredUpgrade] ?? 0) < MAX_CAR_UPGRADE_LEVEL
    ? computeEffectiveCarStats(spec, {
        ...custom,
        upgrades: {
          ...custom.upgrades,
          [hoveredUpgrade]: (custom.upgrades[hoveredUpgrade] ?? 0) + 1,
        },
      })
    : undefined;

  const handleUpgrade = (key: keyof CarUpgrades) => {
    const res = onBuyUpgrade(spec.id, key);
    setUpgradeToast({ ok: res.ok, text: res.message, seq: Date.now() });
  };

  const handleTabSelect = (next: 'overview' | 'paint' | 'stance' | 'upgrades') => {
    setSubTab(next);
    if (next === 'paint') onCameraPreset('front');
    else if (next === 'stance') onCameraPreset('wheels');
    else if (next === 'overview') onCameraPreset('overview');
  };

  const subTabs = [
    { id: 'overview', label: 'Overview', icon: Gauge },
    { id: 'paint', label: 'Paint & Rims', icon: Palette },
    { id: 'stance', label: 'Stance & Wing', icon: Sliders },
    { id: 'upgrades', label: 'Upgrades', icon: Wrench },
  ] as const;

  return (
    <div className="safe-top safe-bottom safe-x pointer-events-none fixed inset-0 z-30 flex flex-col justify-between py-2.5 sm:py-4">
      {/* Top Bar: Back + Tricks + Title + Level + Coin Balance */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-950/82 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-white/20 transition hover:bg-slate-900 active:scale-95 sm:min-h-[44px] sm:rounded-2xl sm:px-4 sm:py-2 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <span
            className="hidden items-center rounded-xl border px-2.5 py-1.5 font-display text-[10px] font-extrabold tracking-wider sm:inline-flex"
            style={{ color: titleSpec.colorHex, backgroundColor: titleSpec.bgHex, borderColor: titleSpec.borderHex }}
          >
            {titleSpec.label}
          </span>
          <button
            type="button"
            onClick={onOpenTricks}
            className="pointer-events-auto inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-slate-950/82 px-2.5 py-1.5 text-[11px] font-extrabold tracking-wide text-amber-300 ring-1 ring-amber-400/35 transition hover:bg-slate-900 active:scale-95 sm:min-h-[44px] sm:rounded-2xl sm:px-3.5 sm:py-2 sm:text-xs"
          >
            <BookOpen className="h-4 w-4" />
            <span className="hidden sm:inline">TRICKS</span>
          </button>
          <div className="flex items-center rounded-xl bg-slate-950/84 px-2.5 py-2 text-sky-300 ring-1 ring-sky-400/35 sm:rounded-2xl sm:px-3.5">
            <span className="font-display tabular-nums text-xs font-extrabold leading-none sm:text-sm">
              LV.{playerLevel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/84 px-2.5 py-2 text-amber-300 ring-1 ring-amber-400/45 sm:gap-2 sm:rounded-2xl sm:px-4">
            <Coins className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="font-display tabular-nums text-sm font-extrabold leading-none sm:text-lg">
              {totalCoins.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Camera Preset Bar + Zoom Controls floating cleanly in upper showcase zone */}
      <div className="pointer-events-auto mx-auto mb-auto mt-2.5 flex max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl bg-slate-950/76 p-1 ring-1 ring-white/15 shadow-lg sm:mt-3">
        <span className="hidden items-center gap-1 px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 sm:flex">
          <Camera className="h-3.5 w-3.5 text-sky-300" />
          Cam
        </span>
        {CAMERA_PRESETS.map((cam) => {
          const active = cameraPreset === cam.id;
          return (
            <button
              key={cam.id}
              type="button"
              onClick={() => onCameraPreset(cam.id)}
              className={`min-h-[32px] rounded-xl px-2.5 font-display text-[11px] font-extrabold tracking-wide transition active:scale-95 sm:px-3 ${
                active
                  ? 'bg-sky-400 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {cam.label}
            </button>
          );
        })}
        <span className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />
        <button
          type="button"
          onClick={() => onAdjustZoom(0.28)}
          disabled={garageZoom >= 2.44}
          aria-label="Zoom out"
          title="Zoom out outside car"
          className="flex h-[32px] w-[32px] items-center justify-center rounded-xl text-slate-200 transition hover:bg-white/10 hover:text-white active:scale-90 disabled:opacity-35"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[34px] text-center font-display text-[10px] font-extrabold tabular-nums text-sky-300">
          {Math.round((1 / Math.max(0.4, garageZoom)) * 100)}%
        </span>
        <button
          type="button"
          onClick={() => onAdjustZoom(-0.25)}
          disabled={garageZoom <= 0.56}
          aria-label="Zoom in"
          title="Zoom in closer"
          className="flex h-[32px] w-[32px] items-center justify-center rounded-xl text-slate-200 transition hover:bg-white/10 hover:text-white active:scale-90 disabled:opacity-35"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Bottom Showroom Selector & Customization Drawer */}
      <div className="pointer-events-auto mx-auto w-full max-w-3xl rounded-3xl bg-[#091022]/92 p-3.5 text-white shadow-2xl ring-1 ring-white/15 sm:p-4">
        {/* Scrollable Car Selector Strip (15 cars) */}
        <div className="flex gap-1.5 overflow-x-auto pb-1.5 sm:gap-2" style={{ scrollbarWidth: 'none' }}>
          {CAR_CATALOG.map((car) => {
            const active = car.id === selectedCarId;
            const owned = unlockedCarIds.includes(car.id);
            const eq = equippedCarId === car.id;
            const lockedByOwner = !owned && Boolean(car.ownerExclusive);
            const lockedByLevel = !owned && !lockedByOwner && playerLevel < car.unlockLevel;
            const customPaint = carCustomizations[car.id]?.paintHex;
            return (
              <button
                key={car.id}
                type="button"
                onClick={() => {
                  onSelectCar(car.id);
                  setUpgradeToast(null);
                }}
                className={`flex min-h-[46px] shrink-0 flex-col items-start justify-center rounded-xl px-3 py-1.5 text-left transition active:scale-[0.98] ${
                  active
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'bg-white/8 text-white hover:bg-white/14'
                }`}
              >
                <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-extrabold">
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-1 ring-black/25"
                    style={{ backgroundColor: customPaint ?? car.accentHex }}
                  />
                  {car.name}
                  {car.trimBonus && (
                    <span
                      className={`rounded px-1 py-px text-[8px] font-black tracking-wider ${
                        active ? 'bg-cyan-500 text-slate-950' : 'bg-cyan-400/20 text-cyan-300'
                      }`}
                    >
                      TRM
                    </span>
                  )}
                </span>
                <span
                  className={`mt-0.5 whitespace-nowrap text-[10px] font-bold ${
                    active
                      ? 'text-slate-600'
                      : eq
                        ? 'text-emerald-300'
                        : owned
                          ? 'text-sky-300'
                          : lockedByLevel
                            ? 'text-rose-300'
                            : 'text-amber-300'
                  }`}
                >
                  {eq
                    ? 'Equipped'
                    : owned
                      ? 'Owned'
                      : lockedByOwner
                        ? 'Owner Only'
                        : lockedByLevel
                          ? `Lv.${car.unlockLevel} · ${car.price}`
                          : `${car.price} coins`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sub-Tabs */}
        <div className="mt-2 grid grid-cols-4 gap-1 rounded-2xl bg-slate-950/70 p-1 ring-1 ring-white/10">
          {subTabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabSelect(t.id)}
                className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl font-display text-[10px] font-extrabold tracking-wide transition active:scale-95 sm:gap-1.5 sm:text-xs ${
                  active
                    ? 'bg-gradient-to-r from-sky-400 to-cyan-300 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Sub-Tab Body */}
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            {subTab === 'overview' && (
              <div className="animate-fade-in">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h2 className="font-display text-xl font-extrabold tracking-wide sm:text-2xl">{spec.name}</h2>
                  <span className="font-display text-xs font-bold text-amber-300">
                    Top {effectiveStats.maxMph} MPH
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-slate-300">{spec.tagline}</p>

                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-display font-extrabold" style={{ color: spec.ability.colorHex }}>
                    Ability: {spec.ability.name}
                  </span>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-400">
                    {spec.ability.cooldownSec}s cooldown
                  </span>
                  {spec.trimBonus && (
                    <span className="rounded bg-cyan-400/18 px-1.5 py-0.5 font-display text-[9px] font-extrabold tracking-wider text-cyan-300 ring-1 ring-cyan-400/45">
                      {spec.trimBonus.label}
                    </span>
                  )}
                  <p className="w-full text-[11px] font-medium text-slate-300/90">
                    {spec.ability.description}
                  </p>
                </div>

                <div className="mt-2 space-y-1.5">
                  <StatBar
                    label="Speed"
                    baseValue={spec.stats.speed}
                    effectiveValue={effectiveStats.speed}
                    color={custom.paintHex ?? spec.accentHex}
                  />
                  <StatBar
                    label="Drift"
                    baseValue={spec.stats.drift}
                    effectiveValue={effectiveStats.drift}
                    color="#38bdf8"
                  />
                  <StatBar
                    label="Boost"
                    baseValue={spec.stats.boost}
                    effectiveValue={effectiveStats.boost}
                    color="#f97316"
                  />
                </div>
              </div>
            )}

            {subTab === 'paint' && (
              <div className="animate-fade-in space-y-2.5">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
                    <span>Body Paint</span>
                    <span className="text-sky-300">
                      {PAINT_SWATCHES.find((s) => s.hex === custom.paintHex)?.name ?? 'Factory'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PAINT_SWATCHES.map((sw) => {
                      const active = custom.paintHex === sw.hex;
                      return (
                        <button
                          key={sw.name}
                          type="button"
                          title={sw.name}
                          aria-label={`Paint ${sw.name}`}
                          onClick={() => onCustomizeCar(spec.id, { paintHex: sw.hex })}
                          className={`relative h-8 w-8 rounded-xl transition active:scale-90 ${
                            active ? 'ring-2 ring-white scale-110 shadow-lg' : 'ring-1 ring-white/25 hover:scale-105'
                          }`}
                          style={{
                            backgroundColor: sw.hex ?? spec.accentHex,
                          }}
                        >
                          {sw.hex === null && (
                            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-extrabold text-slate-950/80 mix-blend-screen">
                              F
                            </span>
                          )}
                          {active && (
                            <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-slate-950">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
                    <span>Rim Finish</span>
                    <span className="text-sky-300">
                      {RIM_SWATCHES.find((s) => s.hex === custom.rimHex)?.name ?? 'Factory'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {RIM_SWATCHES.map((sw) => {
                      const active = custom.rimHex === sw.hex;
                      return (
                        <button
                          key={sw.name}
                          type="button"
                          title={sw.name}
                          aria-label={`Rims ${sw.name}`}
                          onClick={() => onCustomizeCar(spec.id, { rimHex: sw.hex })}
                          className={`relative h-8 w-8 rounded-full transition active:scale-90 ${
                            active ? 'ring-2 ring-white scale-110 shadow-lg' : 'ring-1 ring-white/25 hover:scale-105'
                          }`}
                          style={{
                            backgroundColor: sw.hex ?? '#64748b',
                          }}
                        >
                          {sw.hex === null && (
                            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-extrabold text-white">
                              F
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {subTab === 'stance' && (
              <div className="animate-fade-in space-y-2.5">
                <div>
                  <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
                    Suspension Stance
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {STANCE_OPTIONS.map((opt) => {
                      const active = custom.stance === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onCustomizeCar(spec.id, { stance: opt.id })}
                          className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl px-1.5 py-1 text-center transition active:scale-95 ${
                            active
                              ? 'bg-sky-400 text-slate-950 ring-2 ring-sky-200'
                              : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                          }`}
                        >
                          <span className="font-display text-[11px] font-extrabold leading-none">{opt.label}</span>
                          <span className={`mt-0.5 text-[9px] font-semibold ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                            {opt.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
                    Rear Spoiler
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {SPOILER_OPTIONS.map((opt) => {
                      const active = custom.spoilerMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onCustomizeCar(spec.id, { spoilerMode: opt.id });
                            onCameraPreset('rear');
                          }}
                          className={`min-h-[40px] rounded-xl px-1.5 font-display text-[11px] font-extrabold transition active:scale-95 ${
                            active
                              ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200'
                              : 'bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/14'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {subTab === 'upgrades' && (
              <div className="animate-fade-in space-y-2">
                {upgradeToast && (
                  <div
                    key={upgradeToast.seq}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-extrabold ${
                      upgradeToast.ok
                        ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/45'
                        : 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40'
                    }`}
                  >
                    {upgradeToast.text}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2">
                  {UPGRADE_META.map((u) => {
                    const lv = custom.upgrades[u.key] ?? 0;
                    const maxed = lv >= MAX_CAR_UPGRADE_LEVEL;
                    const cost = maxed ? 0 : u.costs[lv];
                    const affordable = totalCoins >= cost;
                    return (
                      <div
                        key={u.key}
                        title={u.desc}
                        onMouseEnter={() => setHoveredUpgrade(u.key)}
                        onMouseLeave={() => setHoveredUpgrade(null)}
                        className="flex items-center justify-between gap-1.5 rounded-2xl bg-white/[0.06] px-2.5 py-2 ring-1 ring-white/12"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: u.colorHex }}
                            />
                            <span className="truncate font-display text-[11px] font-extrabold text-white">
                              {u.label}
                            </span>
                            <span className="shrink-0 font-display text-[9px] font-bold text-slate-400">
                              {lv}/{MAX_CAR_UPGRADE_LEVEL}
                            </span>
                          </div>
                          <div className="mt-1 flex gap-0.5">
                            {[0, 1, 2, 3, 4].map((pip) => (
                              <span
                                key={pip}
                                className="h-1.5 w-3 rounded-full transition-colors"
                                style={{
                                  backgroundColor: pip < lv ? u.colorHex : 'rgba(255,255,255,0.14)',
                                }}
                              />
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={maxed || !isUnlocked}
                          onClick={() => handleUpgrade(u.key)}
                          className={`flex min-h-[32px] shrink-0 items-center gap-1 rounded-xl px-2 font-display text-[10px] font-extrabold transition active:scale-95 ${
                            maxed
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : !isUnlocked
                                ? 'bg-white/6 text-slate-500'
                                : affordable
                                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                  : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {maxed ? (
                            <>
                              <Sparkles className="h-3 w-3" /> MAX
                            </>
                          ) : !isUnlocked ? (
                            <Lock className="h-3 w-3" />
                          ) : (
                            <>
                              <Coins className="h-3 w-3" />
                              <span className="tabular-nums">{cost}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Before / After Live Stat Preview Bar */}
                <div className="space-y-1 pt-0.5">
                  <StatBar
                    label="Speed"
                    baseValue={effectiveStats.speed}
                    effectiveValue={effectiveStats.speed}
                    previewValue={previewStats?.speed}
                    color="#f97316"
                  />
                  <StatBar
                    label="Drift"
                    baseValue={effectiveStats.drift}
                    effectiveValue={effectiveStats.drift}
                    previewValue={previewStats?.drift}
                    color="#22d3ee"
                  />
                  <StatBar
                    label="Boost"
                    baseValue={effectiveStats.boost}
                    effectiveValue={effectiveStats.boost}
                    previewValue={previewStats?.boost}
                    color="#a855f7"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Equip / Buy Car Action Column */}
          <div className="sm:w-[184px] sm:shrink-0">
            {isEquipped ? (
              <div className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500/20 px-4 py-2.5 font-display text-sm font-extrabold tracking-wider text-emerald-300 ring-1 ring-emerald-400/40">
                <Check className="h-5 w-5" />
                EQUIPPED
              </div>
            ) : isUnlocked ? (
              <button
                type="button"
                onClick={() => onBuyOrEquip(spec.id)}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-5 py-2.5 font-display text-sm font-extrabold tracking-wider text-slate-950 shadow-lg transition hover:bg-sky-400 active:scale-[0.97]"
              >
                EQUIP CAR
              </button>
            ) : (
              <button
                type="button"
                disabled={!canBuy}
                onClick={() => onBuyOrEquip(spec.id)}
                className={`flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 font-display text-xs font-extrabold tracking-wider shadow-lg transition active:scale-[0.97] ${
                  canBuy
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'cursor-not-allowed bg-white/10 text-slate-400 ring-1 ring-white/15'
                }`}
              >
                {canBuy ? <Coins className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {ownerLocked
                  ? 'OWNER ONLY'
                  : !levelMet
                    ? `LV. ${spec.unlockLevel}`
                    : canAfford
                      ? `BUY · ${spec.price}`
                      : `NEED ${spec.price - totalCoins}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
