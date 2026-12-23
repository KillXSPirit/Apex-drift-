import React from 'react';
import { ArrowLeft, BookOpen, Check, Coins, Lock } from 'lucide-react';
import { CAR_CATALOG, CarId, getCarSpec, getPlayerTitle, PlayerTitleId } from '../game/types';

interface GarageOverlayProps {
  selectedCarId: CarId;
  equippedCarId: CarId;
  equippedTitleId: PlayerTitleId;
  unlockedCarIds: CarId[];
  totalCoins: number;
  playerLevel: number;
  onSelectCar: (id: CarId) => void;
  onBuyOrEquip: (id: CarId) => void;
  onOpenTricks: () => void;
  onClose: () => void;
}

const StatBar: React.FC<{ label: string; value: number; color: string }> = ({ label, value, color }) => (
  <div className="flex items-center gap-2.5 text-xs font-semibold">
    <span className="w-12 text-slate-300">{label}</span>
    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/12">
      <div
        className="h-full rounded-full transition-[width] duration-200"
        style={{ width: `${value}%`, backgroundColor: color }}
      />
    </div>
    <span className="font-display tabular-nums w-8 text-right text-white">{value}</span>
  </div>
);

export const GarageOverlay: React.FC<GarageOverlayProps> = ({
  selectedCarId,
  equippedCarId,
  equippedTitleId,
  unlockedCarIds,
  totalCoins,
  playerLevel,
  onSelectCar,
  onBuyOrEquip,
  onOpenTricks,
  onClose,
}) => {
  const spec = getCarSpec(selectedCarId);
  const titleSpec = getPlayerTitle(equippedTitleId);
  const isUnlocked = unlockedCarIds.includes(spec.id);
  const isEquipped = equippedCarId === spec.id;
  const levelMet = playerLevel >= spec.unlockLevel;
  const canAfford = totalCoins >= spec.price;
  const canBuy = levelMet && canAfford;

  return (
    <div className="safe-top safe-bottom safe-x pointer-events-none fixed inset-0 z-30 flex flex-col justify-between py-3 sm:py-4">
      {/* Top Bar: Back + Tricks Book + Title + Level + Coin Balance */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-950/78 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-white/20 transition hover:bg-slate-900 active:scale-95 sm:min-h-[44px] sm:rounded-2xl sm:px-4 sm:py-2 sm:text-sm"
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
            className="pointer-events-auto inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-slate-950/78 px-2.5 py-1.5 text-[11px] font-extrabold tracking-wide text-amber-300 ring-1 ring-amber-400/35 transition hover:bg-slate-900 active:scale-95 sm:min-h-[44px] sm:rounded-2xl sm:px-3.5 sm:py-2 sm:text-xs"
          >
            <BookOpen className="h-4 w-4" />
            <span className="hidden sm:inline">TRICKS</span>
          </button>
          <div className="flex items-center rounded-xl bg-slate-950/80 px-2.5 py-2 text-sky-300 ring-1 ring-sky-400/35 sm:rounded-2xl sm:px-3.5">
            <span className="font-display tabular-nums text-xs font-extrabold leading-none sm:text-sm">
              LV.{playerLevel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/80 px-2.5 py-2 text-amber-300 ring-1 ring-amber-400/35 sm:gap-2 sm:rounded-2xl sm:px-4">
            <Coins className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="font-display tabular-nums text-sm font-extrabold leading-none sm:text-lg">
              {totalCoins}
            </span>
          </div>
        </div>
      </div>

      {/* Subtle swipe hint in open upper zone */}
      <div
        className="pointer-events-none mx-auto mb-auto mt-3 text-xs font-semibold tracking-wide text-white/90"
        style={{ textShadow: '0 2px 10px rgba(15,23,42,0.7)' }}
      >
        Swipe turntable to inspect car
      </div>

      {/* Bottom Showroom Selector & Action Drawer */}
      <div className="pointer-events-auto mx-auto w-full max-w-2xl rounded-3xl bg-slate-950/86 p-4 text-white shadow-2xl ring-1 ring-white/15 sm:p-5">
        {/* Scrollable Car Selector Strip (11 cars) */}
        <div className="flex gap-2 overflow-x-auto pb-1.5" style={{ scrollbarWidth: 'none' }}>
          {CAR_CATALOG.map((car) => {
            const active = car.id === selectedCarId;
            const owned = unlockedCarIds.includes(car.id);
            const eq = equippedCarId === car.id;
            const lockedByLevel = !owned && playerLevel < car.unlockLevel;
            return (
              <button
                key={car.id}
                type="button"
                onClick={() => onSelectCar(car.id)}
                className={`flex min-h-[48px] shrink-0 flex-col items-start justify-center rounded-xl px-3.5 py-2 text-left transition active:scale-[0.98] ${
                  active
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-extrabold">
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-1 ring-black/20"
                    style={{ backgroundColor: car.accentHex }}
                  />
                  {car.name}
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
                      : lockedByLevel
                        ? `Lv.${car.unlockLevel} · ${car.price}`
                        : `${car.price} coins`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Car Details, Active Ability & Buy/Equip CTA */}
        <div className="mt-3.5 flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2 className="font-display text-2xl font-extrabold tracking-wide">{spec.name}</h2>
              <span className="text-xs font-bold text-slate-400">
                Top {spec.maxMphDisplay} MPH
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-slate-300">{spec.tagline}</p>

            {/* Balanced Active Ability Readout (unboxed metadata line) */}
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
              <span className="font-display font-extrabold" style={{ color: spec.ability.colorHex }}>
                Ability: {spec.ability.name}
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="font-semibold text-slate-400">
                {spec.ability.cooldownSec}s cooldown
              </span>
              <p className="w-full text-[11px] font-medium text-slate-300/90">
                {spec.ability.description}
              </p>
            </div>

            <div className="mt-2.5 space-y-1.5">
              <StatBar label="Speed" value={spec.stats.speed} color={spec.accentHex} />
              <StatBar label="Drift" value={spec.stats.drift} color="#38bdf8" />
              <StatBar label="Boost" value={spec.stats.boost} color="#f97316" />
            </div>
          </div>

          <div className="sm:w-[200px] sm:shrink-0">
            {isEquipped ? (
              <div className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500/20 px-4 py-3 font-display text-sm font-extrabold tracking-wider text-emerald-300 ring-1 ring-emerald-400/40">
                <Check className="h-5 w-5" />
                EQUIPPED
              </div>
            ) : isUnlocked ? (
              <button
                type="button"
                onClick={() => onBuyOrEquip(spec.id)}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-5 py-3 font-display text-sm font-extrabold tracking-wider text-slate-950 shadow-lg transition hover:bg-sky-400 active:scale-[0.97]"
              >
                EQUIP CAR
              </button>
            ) : (
              <button
                type="button"
                disabled={!canBuy}
                onClick={() => onBuyOrEquip(spec.id)}
                className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 font-display text-sm font-extrabold tracking-wider shadow-lg transition active:scale-[0.97] ${
                  canBuy
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'cursor-not-allowed bg-white/10 text-slate-400 ring-1 ring-white/15'
                }`}
              >
                {canBuy ? <Coins className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {!levelMet
                  ? `UNLOCKS LV. ${spec.unlockLevel}`
                  : canAfford
                    ? `BUY · ${spec.price}`
                    : `NEED ${spec.price - totalCoins} MORE`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
