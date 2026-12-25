import React, { useMemo } from 'react';
import { Car, Coins, Crown, Flame, Home, Play, Skull, Sparkles, Trophy } from 'lucide-react';
import { getDriverCharacter } from '../game/characters';
import {
  EquippedCosmetics,
  getAccessorySpec,
  getWinEffectSpec,
  RARITY_META,
} from '../game/cosmetics';
import {
  getCarSpec,
  PodiumEntry,
  PlayerTitleSpec,
  RaceRewards,
} from '../game/types';
import { CosmeticArt, DriverAvatar, SHOP_ART } from './CosmeticArt';

interface VictoryPodiumProps {
  levelCleared: number;
  nextLevel: number;
  position: number;
  raceTime: number;
  takedowns: number;
  tricks: number;
  rewards: RaceRewards;
  titleSpec: PlayerTitleSpec;
  equippedCharacterId: string;
  equippedCosmetics: EquippedCosmetics;
  standings: PodiumEntry[];
  onNextLevel: () => void;
  onOpenGarage: () => void;
  onReturnMenu: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${ms}`;
}

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export const VictoryPodium: React.FC<VictoryPodiumProps> = ({
  levelCleared,
  nextLevel,
  position,
  raceTime,
  takedowns,
  tricks,
  rewards,
  titleSpec,
  equippedCharacterId,
  equippedCosmetics,
  standings,
  onNextLevel,
  onOpenGarage,
  onReturnMenu,
}) => {
  const playerChar = getDriverCharacter(equippedCharacterId);
  const winFx = getWinEffectSpec(equippedCosmetics.winEffect);
  const fxColors = useMemo(
    () =>
      (winFx?.colors ?? [0xfde047, 0x38bdf8, 0xe879f9]).map(
        (c) => `#${c.toString(16).padStart(6, '0')}`,
      ),
    [winFx],
  );

  const equippedAccessories = useMemo(
    () =>
      [
        equippedCosmetics.roof,
        equippedCosmetics.rear,
        equippedCosmetics.aura,
        equippedCosmetics.underglow,
        equippedCosmetics.glider,
      ]
        .map((id) => getAccessorySpec(id))
        .filter((a): a is NonNullable<typeof a> => a !== null),
    [equippedCosmetics],
  );

  // Order pedestals visually: 2nd (left) | 1st (center tallest) | 3rd (right)
  const top3 = standings.slice(0, 3);
  const p1 = top3.find((e) => e.position === 1) ?? top3[0];
  const p2 = top3.find((e) => e.position === 2) ?? top3[1];
  const p3 = top3.find((e) => e.position === 3) ?? top3[2];
  const visualOrder = [p2, p1, p3].filter(Boolean) as PodiumEntry[];

  // Fallback rival character picks for non-player podium spots
  const rivalCharIds = ['cobalt-drifter', 'blaze-runner', 'violet-phantom', 'mint-glide'];

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        left: `${6 + (i * 5.2) % 88}%`,
        delay: `${(i * 0.21) % 2.4}s`,
        color: fxColors[i % fxColors.length],
        driftX: `${(i % 2 === 0 ? 1 : -1) * (14 + (i * 7) % 28)}px`,
        size: i % 3 === 0 ? 9 : 6,
      })),
    [fxColors],
  );

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center overflow-hidden bg-slate-950/68 p-2.5 sm:p-5">
      {/* Stage Backdrop Art (translucent so live 3D fireworks & car accessories glow through!) */}
      <img
        src={SHOP_ART.podiumBg}
        alt="Victory podium arena"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-38"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/42 to-slate-950/38" />

      {/* Live Win Effect Expanding Rings Behind the Podium */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {fxColors.slice(0, 3).map((col, idx) => (
          <div
            key={col + idx}
            className="animate-shock-ring-loop absolute left-1/2 top-[38%] h-56 w-56 rounded-full border-4"
            style={{
              borderColor: col,
              animationDelay: `${idx * 0.65}s`,
              opacity: 0.65,
            }}
          />
        ))}
        {confettiPieces.map((p) => (
          <span
            key={p.id}
            className="animate-confetti absolute top-0 rounded-sm"
            style={
              {
                left: p.left,
                width: p.size,
                height: p.size * 1.4,
                backgroundColor: p.color,
                animationDelay: p.delay,
                '--drift-x': p.driftX,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Main Podium Showcase Card */}
      <div className="animate-modal relative z-10 flex max-h-[94%] w-full max-w-2xl flex-col overflow-y-auto rounded-[30px] bg-[#080d1b]/88 p-4 text-white shadow-2xl ring-1 ring-white/20 sm:p-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center rounded-lg border px-2 py-0.5 font-display text-[10px] font-extrabold tracking-[0.14em]"
                style={{
                  color: titleSpec.colorHex,
                  backgroundColor: titleSpec.bgHex,
                  borderColor: titleSpec.borderHex,
                }}
              >
                {titleSpec.label}
              </span>
              {winFx && (
                <span
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-extrabold tracking-wide ring-1"
                  style={{
                    color: RARITY_META[winFx.rarity].colorHex,
                    borderColor: `${RARITY_META[winFx.rarity].colorHex}66`,
                    backgroundColor: 'rgba(15,23,42,0.7)',
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  {winFx.name}
                </span>
              )}
              {rewards.bossBonus > 0 && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wide text-rose-300 ring-1 ring-rose-400/45">
                  <Skull className="h-3 w-3" />
                  BOSS +{rewards.bossBonus}
                </span>
              )}
              {rewards.streakBonus > 0 && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wide text-amber-300 ring-1 ring-amber-400/45">
                  <Flame className="h-3 w-3" />
                  STREAK +{rewards.streakBonus}
                </span>
              )}
            </div>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-wide sm:text-3xl">
              Level {levelCleared} {position === 1 ? 'Champion!' : 'Complete'}
            </h2>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-amber-400/15 px-3.5 py-2 ring-1 ring-amber-300/45">
            <Trophy className="h-5 w-5 text-amber-300" />
            <div className="text-left leading-tight">
              <div className="text-[10px] font-bold uppercase text-amber-200/85">Finish</div>
              <div className="font-display text-lg font-extrabold text-amber-300">
                {ordinal(position)}
              </div>
            </div>
          </div>
        </div>

        {/* 1st / 2nd / 3rd Podium Stage with Driver Characters */}
        <div className="mt-4 flex items-end justify-center gap-2.5 pt-2 sm:gap-4">
          {visualOrder.map((entry) => {
            const isFirst = entry.position === 1;
            const isSecond = entry.position === 2;
            const char = entry.isPlayer
              ? playerChar
              : getDriverCharacter(rivalCharIds[(entry.position + 1) % rivalCharIds.length]);
            const carSpec = getCarSpec(entry.carId);
            const pedestalH = isFirst ? 'h-24 sm:h-28' : isSecond ? 'h-16 sm:h-20' : 'h-12 sm:h-16';
            const pedestalBg = isFirst
              ? 'from-amber-400/45 to-amber-700/35 ring-amber-300/75'
              : isSecond
                ? 'from-slate-300/35 to-slate-600/35 ring-slate-300/60'
                : 'from-orange-400/35 to-orange-800/35 ring-orange-300/55';

            return (
              <div
                key={entry.position}
                className={`flex flex-1 max-w-[170px] flex-col items-center ${isFirst ? 'z-10' : ''}`}
              >
                {isFirst && <Crown className="mb-1 h-6 w-6 text-amber-300 drop-shadow" />}

                <div className={`relative ${entry.isPlayer ? 'animate-crate-float' : ''}`}>
                  {entry.isPlayer && (
                    <div
                      aria-hidden="true"
                      className="animate-shock-ring-loop pointer-events-none absolute -inset-3 rounded-full border-2"
                      style={{ borderColor: RARITY_META[playerChar.rarity].colorHex }}
                    />
                  )}
                  <DriverAvatar
                    character={char}
                    size={isFirst ? 'lg' : 'md'}
                    className={
                      entry.isPlayer
                        ? 'relative z-10 ring-amber-300 shadow-[0_0_28px_rgba(253,224,71,0.65)]'
                        : 'relative z-10'
                    }
                  />
                  {entry.isPlayer && (
                    <span className="absolute -bottom-1.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md bg-amber-400 px-1.5 py-0.5 font-display text-[9px] font-extrabold text-slate-950 shadow">
                      YOU
                    </span>
                  )}
                </div>

                <div className="mt-2.5 text-center leading-tight">
                  <div className="truncate font-display text-xs font-extrabold text-white sm:text-sm">
                    {entry.isPlayer ? playerChar.name : entry.name}
                  </div>
                  <div className="flex items-center justify-center gap-1 text-[10px] font-semibold text-slate-300">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: entry.colorHex }}
                    />
                    <span className="truncate">{carSpec.name}</span>
                  </div>
                </div>

                <div
                  className={`mt-2 flex w-full flex-col items-center justify-center rounded-t-2xl bg-gradient-to-b ring-1 ${pedestalH} ${pedestalBg}`}
                >
                  <span className="font-display text-xl font-extrabold text-white sm:text-2xl">
                    {entry.position}
                  </span>
                  <span className="font-display text-[10px] font-bold tabular-nums text-white/80">
                    {entry.position === 1 ? formatTime(raceTime) : `+${entry.timeGapSec.toFixed(1)}s`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Equipped Accessories & Win Effect Showcase Row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-950/75 px-3.5 py-2.5 ring-1 ring-white/12">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Loadout
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {equippedAccessories.length > 0 ? (
                equippedAccessories.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex flex-col items-center gap-0.5"
                    title={`${acc.name} (${RARITY_META[acc.rarity].label})`}
                  >
                    <CosmeticArt kind="accessory" accessory={acc} size="sm" />
                    <span className="text-[8px] font-extrabold uppercase tracking-wider text-slate-300">
                      {acc.slot}
                    </span>
                  </div>
                ))
              ) : (
                <span className="text-[11px] font-semibold text-slate-400">Stock setup</span>
              )}
              {winFx && (
                <div className="flex flex-col items-center gap-0.5" title={`Win FX: ${winFx.name}`}>
                  <CosmeticArt kind="win-effect" winEffect={winFx} size="sm" />
                  <span className="text-[8px] font-extrabold uppercase tracking-wider text-amber-300">
                    Win FX
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-amber-300">
            <Coins className="h-4 w-4" />
            <span className="tabular-nums">+{rewards.totalEarned}</span>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="mt-3 flex items-center justify-center gap-4 border-y border-white/10 py-2.5 text-xs">
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-semibold text-slate-400">Time</span>
            <span className="font-display tabular-nums text-sm font-bold text-white">
              {formatTime(raceTime)}
            </span>
          </div>
          <span className="h-6 w-px bg-white/10" aria-hidden="true" />
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-semibold text-slate-400">KOs</span>
            <span className="font-display tabular-nums text-sm font-bold text-orange-300">
              {takedowns}
            </span>
          </div>
          <span className="h-6 w-px bg-white/10" aria-hidden="true" />
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-semibold text-slate-400">Tricks</span>
            <span className="font-display tabular-nums text-sm font-bold text-cyan-300">
              {tricks}
            </span>
          </div>
          <span className="h-6 w-px bg-white/10" aria-hidden="true" />
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-semibold text-slate-400">Podium</span>
            <span className="font-display tabular-nums text-sm font-bold text-amber-300">
              +{rewards.podiumBonus}
            </span>
          </div>
        </div>
        {(rewards.bossBonus > 0 || rewards.streakBonus > 0 || rewards.trackCoins > 0 || rewards.trickCoins > 0) && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-bold text-slate-300">
            {rewards.trackCoins > 0 && <span>Track +{rewards.trackCoins}</span>}
            {rewards.trickCoins > 0 && <span className="text-cyan-300">Tricks +{rewards.trickCoins}</span>}
            {rewards.takedownCoins > 0 && <span className="text-orange-300">KO +{rewards.takedownCoins}</span>}
            {rewards.bossBonus > 0 && <span className="text-rose-300">Boss Bounty +{rewards.bossBonus}</span>}
            {rewards.streakBonus > 0 && <span className="text-amber-300">Win Streak +{rewards.streakBonus}</span>}
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onNextLevel}
            className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 px-4 font-display text-base font-extrabold tracking-wider text-white shadow-lg ring-1 ring-white/25 transition hover:brightness-110 active:scale-[0.97]"
          >
            <Play className="h-4 w-4 fill-current" />
            LEVEL {nextLevel}
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex min-h-[52px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-800 px-3.5 font-display text-sm font-extrabold tracking-wider text-white ring-1 ring-white/20 transition hover:bg-slate-700 active:scale-[0.97]"
          >
            <Car className="h-4 w-4 text-amber-300" />
            CARS
          </button>
          <button
            type="button"
            onClick={onReturnMenu}
            aria-label="Return to menu"
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-white ring-1 ring-white/20 transition hover:bg-slate-700 active:scale-[0.97]"
          >
            <Home className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
