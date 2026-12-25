import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Coins,
  Eye,
  Layers,
  Lock,
  Package,
  Search,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import { haptics } from '../game/haptics';
import { DRIVER_CHARACTERS } from '../game/characters';
import {
  ACCESSORY_CATALOG,
  ACCESSORY_CRATE_COST,
  AccessorySlot,
  AccessorySpec,
  CosmeticRarity,
  DailyShopItem,
  EquippedCosmetics,
  getAccessorySpec,
  getDailyShopItems,
  getMsUntilMidnight,
  getWinEffectSpec,
  RARITY_META,
  RARITY_ORDER,
  WIN_EFFECT_CATALOG,
  WIN_EFFECT_CRATE_COST,
  WinEffectSpec,
} from '../game/cosmetics';
import {
  CarId,
  getCarSpec,
  getPlayerTitle,
  SECRET_ABILITY_PRICE,
  SPECIAL_ABILITIES,
  SpecialAbilityId,
} from '../game/types';
import { CosmeticArt, DriverAvatar, SHOP_ART } from './CosmeticArt';
import { CrateCutsceneOverlay, CrateRollResult, ReelEntry } from './CrateCutsceneOverlay';

interface ShopModalProps {
  coins: number;
  equippedCarId: CarId;
  ownedAccessoryIds: string[];
  ownedWinEffectIds: string[];
  equippedCosmetics: EquippedCosmetics;
  unlockedCharacterIds: string[];
  equippedCharacterId: string;
  unlockedSpecialAbilities: SpecialAbilityId[];
  equippedSpecialAbility: SpecialAbilityId;
  onBuyDailyItem: (item: DailyShopItem) => { ok: boolean; message: string };
  onOpenAccessoryCrate: () => {
    ok: boolean;
    item?: AccessorySpec;
    duplicateRefund?: number;
    message: string;
  };
  onOpenWinEffectCrate: () => {
    ok: boolean;
    item?: WinEffectSpec;
    duplicateRefund?: number;
    message: string;
  };
  onBuyCharacter: (id: string) => { ok: boolean; message: string };
  onEquipCharacter: (id: string) => void;
  onBuySecretAbility: () => { ok: boolean; message: string };
  onEquipSpecialAbility: (id: SpecialAbilityId) => void;
  onEquipAccessory: (slot: AccessorySlot, id: string | null) => void;
  onEquipWinEffect: (id: string) => void;
  onPreviewWinEffect: (id: string) => void;
  onCrateOpen?: () => void;
  onCrateTick: (pitch: number) => void;
  onRarityReveal: (rarity: CosmeticRarity) => void;
  onClose: () => void;
}

const TOTAL_CRATE_ACCESSORIES = ACCESSORY_CATALOG.filter((a) => !a.titleExclusive).length;
const TOTAL_WIN_EFFECTS = WIN_EFFECT_CATALOG.length;

function formatCountdown(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const SunburstRays: React.FC<{ color: string; opacity?: number }> = ({ color, opacity = 0.28 }) => (
  <div
    aria-hidden="true"
    className="animate-crate-rays pointer-events-none absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full"
    style={{
      opacity,
      background: `repeating-conic-gradient(from 0deg, ${color} 0deg 14deg, transparent 14deg 30deg)`,
      WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 8%, rgba(0,0,0,0) 68%)',
      maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 8%, rgba(0,0,0,0) 68%)',
    }}
  />
);

const OddsBar: React.FC = () => (
  <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
    {RARITY_ORDER.map((r) => {
      const pct = parseFloat(RARITY_META[r].oddsLabel) || 0;
      return (
        <div
          key={r}
          style={{ width: `${pct}%`, backgroundColor: RARITY_META[r].colorHex }}
          title={`${RARITY_META[r].label} ${RARITY_META[r].oddsLabel}`}
        />
      );
    })}
  </div>
);

export const ShopModal: React.FC<ShopModalProps> = ({
  coins,
  equippedCarId,
  ownedAccessoryIds,
  ownedWinEffectIds,
  equippedCosmetics,
  unlockedCharacterIds,
  equippedCharacterId,
  unlockedSpecialAbilities,
  equippedSpecialAbility,
  onBuyDailyItem,
  onOpenAccessoryCrate,
  onOpenWinEffectCrate,
  onBuyCharacter,
  onEquipCharacter,
  onBuySecretAbility,
  onEquipSpecialAbility,
  onEquipAccessory,
  onEquipWinEffect,
  onPreviewWinEffect,
  onCrateOpen,
  onCrateTick,
  onRarityReveal,
  onClose,
}) => {
  const [tab, setTab] = useState<'daily' | 'crates' | 'character' | 'abilities' | 'loadout'>('crates');
  const [inspectPool, setInspectPool] = useState<'accessory' | 'win-effect' | null>(null);
  const [loadoutFilter, setLoadoutFilter] = useState<AccessorySlot | 'win'>('roof');
  const [loadoutQuery, setLoadoutQuery] = useState('');
  const [loadoutRarity, setLoadoutRarity] = useState<CosmeticRarity | 'all'>('all');
  const [loadoutSort, setLoadoutSort] = useState<'equipped' | 'rarity' | 'name'>('equipped');
  const [dailyRarityFilter, setDailyRarityFilter] = useState<CosmeticRarity | 'all'>('all');
  const [msLeft, setMsLeft] = useState(() => getMsUntilMidnight());
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; seq: number } | null>(null);
  const [rollState, setRollState] = useState<{
    phase: 'opening' | 'rolling' | 'reveal';
    reel: ReelEntry[];
    winIndex: number;
    result: CrateRollResult;
  } | null>(null);

  const dailyItems = useMemo(() => getDailyShopItems(), []);
  const carSpec = getCarSpec(equippedCarId);
  const hasSecret = unlockedSpecialAbilities.includes('phantom-eclipse');
  const hasOwnerAbility = unlockedSpecialAbilities.includes('sovereign-overdrive');

  const ownedCrateAccessories = useMemo(
    () => ACCESSORY_CATALOG.filter((a) => !a.titleExclusive && ownedAccessoryIds.includes(a.id)).length,
    [ownedAccessoryIds],
  );
  const accPct = Math.min(100, Math.round((ownedCrateAccessories / Math.max(1, TOTAL_CRATE_ACCESSORIES)) * 100));
  const winPct = Math.min(100, Math.round((ownedWinEffectIds.length / Math.max(1, TOTAL_WIN_EFFECTS)) * 100));

  useEffect(() => {
    const id = window.setInterval(() => setMsLeft(getMsUntilMidnight()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const flashFeedback = (ok: boolean, text: string) => {
    setFeedback({ ok, text, seq: Date.now() });
  };

  const buildAccessoryReel = (winner: AccessorySpec): { reel: ReelEntry[]; winIndex: number } => {
    const pool = ACCESSORY_CATALOG.filter((a) => !a.titleExclusive);
    const winIndex = 22;
    const reel: ReelEntry[] = [];
    for (let i = 0; i < 28; i++) {
      const pick = i === winIndex ? winner : pool[Math.floor(Math.random() * pool.length)];
      reel.push({
        key: `${pick.id}-${i}`,
        kind: 'accessory',
        accessory: pick,
        name: pick.name,
        rarity: pick.rarity,
      });
    }
    return { reel, winIndex };
  };

  const buildWinEffectReel = (winner: WinEffectSpec): { reel: ReelEntry[]; winIndex: number } => {
    const pool = WIN_EFFECT_CATALOG;
    const winIndex = 22;
    const reel: ReelEntry[] = [];
    for (let i = 0; i < 28; i++) {
      const pick = i === winIndex ? winner : pool[Math.floor(Math.random() * pool.length)];
      reel.push({
        key: `${pick.id}-${i}`,
        kind: 'win-effect',
        winEffect: pick,
        name: pick.name,
        rarity: pick.rarity,
      });
    }
    return { reel, winIndex };
  };

  const handleOpenAccCrate = () => {
    if (rollState?.phase === 'opening' || rollState?.phase === 'rolling') return;
    setFeedback(null);
    const res = onOpenAccessoryCrate();
    if (res.ok && res.item) {
      haptics.trigger('tap');
      onCrateOpen?.();
      const { reel, winIndex } = buildAccessoryReel(res.item);
      setRollState({
        phase: 'opening',
        reel,
        winIndex,
        result: {
          kind: 'accessory',
          accessory: res.item,
          name: res.item.name,
          rarity: res.item.rarity,
          subtitle: `${res.item.slot.toUpperCase()} ACCESSORY`,
          duplicateRefund: res.duplicateRefund,
        },
      });
    } else {
      flashFeedback(false, res.message);
    }
  };

  const handleOpenWinCrate = () => {
    if (rollState?.phase === 'opening' || rollState?.phase === 'rolling') return;
    setFeedback(null);
    const res = onOpenWinEffectCrate();
    if (res.ok && res.item) {
      haptics.trigger('tap');
      onCrateOpen?.();
      const { reel, winIndex } = buildWinEffectReel(res.item);
      setRollState({
        phase: 'opening',
        reel,
        winIndex,
        result: {
          kind: 'win-effect',
          winEffect: res.item,
          name: res.item.name,
          rarity: res.item.rarity,
          subtitle: 'VICTORY EFFECT',
          duplicateRefund: res.duplicateRefund,
        },
      });
    } else {
      flashFeedback(false, res.message);
    }
  };

  const handleOpenComplete = () => {
    setRollState((prev) => (prev ? { ...prev, phase: 'rolling' } : null));
  };

  const handleRollComplete = () => {
    setRollState((prev) => {
      if (!prev) return null;
      onRarityReveal(prev.result.rarity);
      if (prev.result.kind === 'win-effect' && prev.result.winEffect) {
        onPreviewWinEffect(prev.result.winEffect.id);
      }
      return { ...prev, phase: 'reveal' };
    });
  };

  const rarityRank = (r: CosmeticRarity): number => RARITY_ORDER.indexOf(r);
  const queryNorm = loadoutQuery.trim().toLowerCase();

  const filteredDailyItems = useMemo(
    () =>
      dailyRarityFilter === 'all'
        ? dailyItems
        : dailyItems.filter((item) => item.rarity === dailyRarityFilter),
    [dailyItems, dailyRarityFilter],
  );

  const ownedAccessoriesInSlot = useMemo(() => {
    if (loadoutFilter === 'win') return [];
    const list = ACCESSORY_CATALOG.filter(
      (a) =>
        a.slot === loadoutFilter &&
        ownedAccessoryIds.includes(a.id) &&
        (loadoutRarity === 'all' || a.rarity === loadoutRarity) &&
        (!queryNorm || a.name.toLowerCase().includes(queryNorm)),
    );
    const eqId = equippedCosmetics[loadoutFilter];
    return list.sort((a, b) => {
      if (loadoutSort === 'equipped') {
        if (a.id === eqId) return -1;
        if (b.id === eqId) return 1;
      }
      if (loadoutSort === 'name') return a.name.localeCompare(b.name);
      return rarityRank(b.rarity) - rarityRank(a.rarity) || a.name.localeCompare(b.name);
    });
  }, [loadoutFilter, ownedAccessoryIds, loadoutRarity, queryNorm, loadoutSort, equippedCosmetics]);

  const ownedWinEffects = useMemo(() => {
    const list = WIN_EFFECT_CATALOG.filter(
      (w) =>
        ownedWinEffectIds.includes(w.id) &&
        (loadoutRarity === 'all' || w.rarity === loadoutRarity) &&
        (!queryNorm || w.name.toLowerCase().includes(queryNorm)),
    );
    const eqId = equippedCosmetics.winEffect;
    return list.sort((a, b) => {
      if (loadoutSort === 'equipped') {
        if (a.id === eqId) return -1;
        if (b.id === eqId) return 1;
      }
      if (loadoutSort === 'name') return a.name.localeCompare(b.name);
      return rarityRank(b.rarity) - rarityRank(a.rarity) || a.name.localeCompare(b.name);
    });
  }, [ownedWinEffectIds, loadoutRarity, queryNorm, loadoutSort, equippedCosmetics.winEffect]);

  const tabs = [
    { id: 'daily', label: 'Daily', icon: Clock, activeClass: 'bg-amber-400 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.42)]' },
    { id: 'crates', label: 'Crates', icon: Package, activeClass: 'bg-sky-400 text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.42)]' },
    { id: 'character', label: 'Drivers', icon: User, activeClass: 'bg-rose-400 text-slate-950 shadow-[0_0_16px_rgba(251,113,133,0.42)]' },
    { id: 'abilities', label: 'Abilities', icon: Zap, activeClass: 'bg-purple-400 text-slate-950 shadow-[0_0_16px_rgba(192,132,252,0.42)]' },
    { id: 'loadout', label: 'Loadout', icon: Layers, activeClass: 'bg-emerald-400 text-slate-950 shadow-[0_0_16px_rgba(52,211,153,0.42)]' },
  ] as const;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/84 p-2 sm:p-4">
      <div className="animate-modal flex max-h-[94%] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] bg-[#0a1020] text-white shadow-2xl ring-1 ring-white/15">
        {/* Hero Showroom Banner */}
        <div className="relative h-[106px] shrink-0 overflow-hidden sm:h-[128px]">
          <img
            src={SHOP_ART.heroBanner}
            alt="Apex Drift showroom"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a1020] via-[#0a1020]/55 to-slate-950/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0a1020]/80 via-transparent to-[#0a1020]/55" />

          <div className="absolute inset-0 flex items-end justify-between gap-3 px-4 pb-3.5 pt-3 sm:px-6">
            <div>
              <h2 className="font-display text-2xl font-extrabold leading-none tracking-wide text-white sm:text-3xl">
                Shop &amp; Crates
              </h2>
              <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-slate-200 ring-1 ring-white/12">
                <Clock className="h-3.5 w-3.5 text-sky-300" />
                <span className="tabular-nums">Daily reset {formatCountdown(msLeft)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/88 px-3.5 py-2 font-display text-sm font-extrabold text-amber-300 ring-1 ring-amber-400/55 shadow-[0_0_16px_rgba(251,191,36,0.2)] sm:text-base">
                <Coins className="h-4 w-4" />
                <span className="tabular-nums">{coins.toLocaleString()}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shop"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950/82 text-white ring-1 ring-white/22 transition hover:bg-slate-800 active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tab Bar */}
        <div className="grid shrink-0 grid-cols-5 gap-1 border-b border-white/10 bg-slate-950/80 px-2 py-2 sm:gap-1.5 sm:px-4">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setFeedback(null);
                }}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-display text-xs font-extrabold tracking-wide transition active:scale-[0.97] sm:text-[13px] ${
                  active ? t.activeClass : 'bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Rarity Legend Strip */}
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-3.5 gap-y-1 border-b border-white/[0.06] bg-slate-950/50 px-4 py-1.5 text-[10px] font-extrabold tracking-wider">
          {RARITY_ORDER.map((r) => (
            <span
              key={r}
              style={{ color: RARITY_META[r].colorHex }}
              className="flex items-center gap-1.5 whitespace-nowrap tabular-nums"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: RARITY_META[r].colorHex }}
              />
              {RARITY_META[r].label} {RARITY_META[r].oddsLabel}
            </span>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3.5 sm:p-5">
          {feedback && (
            <div
              key={feedback.seq}
              className={`animate-purchase-pop rounded-xl px-4 py-2.5 text-xs font-extrabold tracking-wide ${
                feedback.ok
                  ? 'bg-emerald-500/22 text-emerald-100 ring-1 ring-emerald-400/55 shadow-[0_0_20px_rgba(52,211,153,0.28)]'
                  : 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/45'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* ============== CRATES TAB ============== */}
          {tab === 'crates' && (
            <div className="flex flex-col gap-4">
              {/* Showcase Crate Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* ACCESSORY CRATE */}
                <div className="group relative flex flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-sky-950/80 via-[#0d182b] to-[#080f1d] ring-1 ring-sky-400/45 shadow-[0_14px_40px_rgba(2,132,199,0.18)] transition hover:ring-sky-300/75">
                  {/* Top Accent Line */}
                  <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-400" />

                  {/* Animated Pedestal Stage */}
                  <div className="relative flex h-52 w-full items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_60%,rgba(56,189,248,0.28),rgba(8,15,29,0.96)_72%)] sm:h-56">
                    <SunburstRays color="#38bdf8" opacity={0.22} />

                    {/* Sweeping gloss sheen */}
                    <div className="animate-sheen pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/12 to-transparent" />

                    {/* Glowing floor pedestal ring */}
                    <div className="pointer-events-none absolute bottom-4 h-7 w-44 rounded-[100%] bg-sky-400/22 ring-2 ring-sky-300/40" />

                    <div
                      className={`relative z-10 h-40 w-40 overflow-hidden rounded-3xl shadow-[0_18px_36px_rgba(0,0,0,0.65)] ring-2 ring-sky-300/60 sm:h-44 sm:w-44 ${
                        (rollState?.phase === 'opening' || rollState?.phase === 'rolling') && rollState.result.kind === 'accessory' ? 'animate-crate-shake' : 'animate-crate-float'
                      }`}
                    >
                      <img
                        src={SHOP_ART.crateAccessory}
                        alt="Accessory Crate"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    {/* Top-right price tag */}
                    <div className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-xl bg-slate-950/88 px-2.5 py-1 font-display text-xs font-extrabold text-amber-300 ring-1 ring-amber-400/45">
                      <Coins className="h-3.5 w-3.5" />
                      <span className="tabular-nums">{ACCESSORY_CRATE_COST}</span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                        <span>{TOTAL_CRATE_ACCESSORIES} Parts · 5 Rarities</span>
                        <span className="tabular-nums text-white/80">
                          {ownedCrateAccessories}/{TOTAL_CRATE_ACCESSORIES} ({accPct}%)
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-xl font-extrabold tracking-wide text-white">
                        Accessory Crate
                      </h3>
                      <p className="mt-1 text-xs font-medium text-slate-300">
                        Roof gears, wings, gliders, glowing auras &amp; neon underglows. Duplicates refund coins.
                      </p>
                    </div>

                    {/* Collection Progress + Drop Odds Bar */}
                    <div className="space-y-1.5">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-[width] duration-300"
                          style={{ width: `${accPct}%` }}
                        />
                      </div>
                      <OddsBar />
                    </div>

                    <div className="mt-auto flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectPool('accessory')}
                        aria-label="Inspect Accessory Crate drops and odds"
                        className="flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-white/10 px-3.5 font-display text-xs font-extrabold text-sky-200 ring-1 ring-white/15 transition hover:bg-white/18 active:scale-95"
                      >
                        <Eye className="h-4 w-4" />
                        Drops
                      </button>
                      <button
                        type="button"
                        disabled={rollState?.phase === 'opening' || rollState?.phase === 'rolling'}
                        onClick={handleOpenAccCrate}
                        className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl font-display text-sm font-extrabold tracking-wide transition active:scale-[0.97] disabled:opacity-65 ${
                          coins >= ACCESSORY_CRATE_COST
                            ? 'bg-gradient-to-r from-sky-400 to-cyan-300 text-slate-950 shadow-[0_6px_0_rgba(3,105,161,0.9),0_10px_24px_rgba(56,189,248,0.3)] hover:brightness-105'
                            : 'bg-white/10 text-slate-200 ring-1 ring-white/15'
                        }`}
                      >
                        <Package className="h-4 w-4" />
                        <span className="tabular-nums">
                          {(rollState?.phase === 'opening' || rollState?.phase === 'rolling') && rollState.result.kind === 'accessory'
                            ? 'Opening...'
                            : `Open · ${ACCESSORY_CRATE_COST}`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* WIN EFFECT CRATE */}
                <div className="group relative flex flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-purple-950/80 via-[#18112d] to-[#0c091a] ring-1 ring-purple-400/45 shadow-[0_14px_40px_rgba(168,85,247,0.2)] transition hover:ring-fuchsia-300/75">
                  {/* Top Accent Line */}
                  <div className="h-1 w-full bg-gradient-to-r from-purple-400 via-fuchsia-400 to-amber-300" />

                  {/* Animated Pedestal Stage */}
                  <div className="relative flex h-52 w-full items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_60%,rgba(192,132,252,0.3),rgba(12,9,26,0.96)_72%)] sm:h-56">
                    <SunburstRays color="#c084fc" opacity={0.24} />

                    {/* Sweeping gloss sheen */}
                    <div className="animate-sheen pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/12 to-transparent" />

                    {/* Glowing floor pedestal ring */}
                    <div className="pointer-events-none absolute bottom-4 h-7 w-44 rounded-[100%] bg-fuchsia-400/22 ring-2 ring-purple-300/40" />

                    <div
                      className={`relative z-10 h-40 w-40 overflow-hidden rounded-3xl shadow-[0_18px_36px_rgba(0,0,0,0.65)] ring-2 ring-purple-300/60 sm:h-44 sm:w-44 ${
                        (rollState?.phase === 'opening' || rollState?.phase === 'rolling') && rollState.result.kind === 'win-effect' ? 'animate-crate-shake' : 'animate-crate-float'
                      }`}
                    >
                      <img
                        src={SHOP_ART.crateWinFx}
                        alt="Win Effect Crate"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    {/* Top-right price tag */}
                    <div className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-xl bg-slate-950/88 px-2.5 py-1 font-display text-xs font-extrabold text-amber-300 ring-1 ring-amber-400/45">
                      <Coins className="h-3.5 w-3.5" />
                      <span className="tabular-nums">{WIN_EFFECT_CRATE_COST}</span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-purple-300">
                        <span>{TOTAL_WIN_EFFECTS} Effects · 5 Rarities</span>
                        <span className="tabular-nums text-white/80">
                          {ownedWinEffectIds.length}/{TOTAL_WIN_EFFECTS} ({winPct}%)
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-xl font-extrabold tracking-wide text-white">
                        Win Effect Crate
                      </h3>
                      <p className="mt-1 text-xs font-medium text-slate-300">
                        6 Common, 5 Turbo, 4 Plasma, 3 Mythic &amp; 2 Celestial victory explosions.
                      </p>
                    </div>

                    {/* Collection Progress + Drop Odds Bar */}
                    <div className="space-y-1.5">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-purple-400 via-fuchsia-400 to-amber-300 transition-[width] duration-300"
                          style={{ width: `${winPct}%` }}
                        />
                      </div>
                      <OddsBar />
                    </div>

                    <div className="mt-auto flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectPool('win-effect')}
                        aria-label="Inspect Win Effect Crate drops and odds"
                        className="flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-white/10 px-3.5 font-display text-xs font-extrabold text-purple-200 ring-1 ring-white/15 transition hover:bg-white/18 active:scale-95"
                      >
                        <Eye className="h-4 w-4" />
                        Drops
                      </button>
                      <button
                        type="button"
                        disabled={rollState?.phase === 'opening' || rollState?.phase === 'rolling'}
                        onClick={handleOpenWinCrate}
                        className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl font-display text-sm font-extrabold tracking-wide transition active:scale-[0.97] disabled:opacity-65 ${
                          coins >= WIN_EFFECT_CRATE_COST
                            ? 'bg-gradient-to-r from-purple-400 to-fuchsia-400 text-slate-950 shadow-[0_6px_0_rgba(126,34,206,0.92),0_10px_24px_rgba(192,132,252,0.34)] hover:brightness-105'
                            : 'bg-white/10 text-slate-200 ring-1 ring-white/15'
                        }`}
                      >
                        <Sparkles className="h-4 w-4" />
                        <span className="tabular-nums">
                          {(rollState?.phase === 'opening' || rollState?.phase === 'rolling') && rollState.result.kind === 'win-effect'
                            ? 'Opening...'
                            : `Open · ${WIN_EFFECT_CRATE_COST}`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============== DAILY SHOP TAB ============== */}
          {tab === 'daily' && (
            <div className="flex flex-col gap-4">
              {/* Secret Mystery Vault Featured Banner */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1c0f38] via-[#130d26] to-[#0b152a] p-4 ring-1 ring-purple-400/55 shadow-[0_0_32px_rgba(168,85,247,0.2)]">
                <SunburstRays color={hasSecret ? '#22d3ee' : '#a855f7'} opacity={0.18} />
                <div className="relative z-10 flex flex-col items-stretch gap-3.5 sm:flex-row sm:items-center">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl ring-2 ring-purple-300/75 shadow-lg sm:h-24 sm:w-24">
                    <img
                      src={SHOP_ART.abilitySecret}
                      alt={hasSecret ? 'Phantom Eclipse ability' : 'Secret Ability Vault'}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover ${hasSecret ? '' : 'brightness-80 contrast-125'}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-purple-300">
                      Secret Shop Ability · {hasSecret ? 'Unlocked' : 'Hidden Vault'}
                    </div>
                    <h3 className="mt-0.5 font-display text-xl font-extrabold text-white sm:text-2xl">
                      {hasSecret ? 'Phantom Eclipse' : '??? Mystery Vault'}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-slate-300">
                      {hasSecret
                        ? '+34m void warp, eclipse rival slow, 1.62× speed surge & coin pull.'
                        : 'An unsealed void power hidden inside the shop. Unlock to reveal its full abilities.'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {hasSecret ? (
                      <button
                        type="button"
                        onClick={() => onEquipSpecialAbility('phantom-eclipse')}
                        className={`min-h-[44px] whitespace-nowrap rounded-2xl px-5 font-display text-xs font-extrabold transition active:scale-95 ${
                          equippedSpecialAbility === 'phantom-eclipse'
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-purple-400 text-slate-950 hover:bg-purple-300'
                        }`}
                      >
                        {equippedSpecialAbility === 'phantom-eclipse' ? 'Equipped' : 'Equip'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const res = onBuySecretAbility();
                          flashFeedback(res.ok, res.message);
                        }}
                        className={`flex min-h-[46px] items-center gap-1.5 whitespace-nowrap rounded-2xl px-5 font-display text-sm font-extrabold transition active:scale-95 ${
                          coins >= SECRET_ABILITY_PRICE
                            ? 'bg-gradient-to-r from-purple-400 to-cyan-300 text-slate-950 shadow-[0_5px_0_rgba(107,33,168,0.9)]'
                            : 'bg-white/10 text-slate-200 ring-1 ring-white/15'
                        }`}
                      >
                        <Coins className="h-4 w-4" />
                        <span className="tabular-nums">{SECRET_ABILITY_PRICE.toLocaleString()}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Daily Rarity Filter Bar */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDailyRarityFilter('all')}
                  className={`min-h-[30px] rounded-xl px-3 font-display text-[11px] font-extrabold transition ${
                    dailyRarityFilter === 'all'
                      ? 'bg-white text-slate-950'
                      : 'bg-white/[0.06] text-slate-300 hover:bg-white/12'
                  }`}
                >
                  All ({dailyItems.length})
                </button>
                {RARITY_ORDER.map((r) => {
                  const active = dailyRarityFilter === r;
                  const meta = RARITY_META[r];
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDailyRarityFilter(r)}
                      className="min-h-[30px] rounded-xl px-2.5 font-display text-[11px] font-extrabold transition ring-1"
                      style={{
                        backgroundColor: active ? meta.colorHex : 'rgba(255,255,255,0.04)',
                        color: active ? '#020617' : meta.colorHex,
                        borderColor: active ? meta.colorHex : `${meta.colorHex}45`,
                      }}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              {/* Daily Cosmetics Grid */}
              <div className="animate-fade-in grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredDailyItems.map((item) => {
                  const meta = RARITY_META[item.rarity];
                  const owned =
                    item.kind === 'accessory'
                      ? ownedAccessoryIds.includes(item.id)
                      : ownedWinEffectIds.includes(item.id);
                  const canAfford = coins >= item.price;
                  const acc = item.kind === 'accessory' ? getAccessorySpec(item.id) ?? undefined : undefined;
                  const fx = item.kind === 'win-effect' ? getWinEffectSpec(item.id) ?? undefined : undefined;

                  return (
                    <div
                      key={item.id}
                      className="relative flex flex-col overflow-hidden rounded-2xl ring-1 transition hover:brightness-110"
                      style={{
                        backgroundColor: meta.bgHex,
                        borderColor: `${meta.colorHex}55`,
                        boxShadow:
                          item.rarity === 'celestial' || item.rarity === 'mythic'
                            ? `0 0 22px ${meta.glowHex}`
                            : undefined,
                      }}
                    >
                      <div className="h-1 w-full" style={{ backgroundColor: meta.colorHex }} />
                      <div className="flex items-center gap-3.5 p-3.5">
                        <div className="shrink-0 rounded-2xl bg-slate-950/55 p-1 ring-1 ring-white/10">
                          <CosmeticArt kind={item.kind} accessory={acc} winEffect={fx} size="md" />
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                          <div>
                            <div
                              className="text-[10px] font-extrabold uppercase tracking-wider"
                              style={{ color: meta.colorHex }}
                            >
                              {meta.label} · {item.slotLabel}
                            </div>
                            <h3 className="truncate font-display text-base font-extrabold text-white">
                              {item.name}
                            </h3>
                          </div>
                          <div className="flex items-center gap-2">
                            {item.kind === 'win-effect' && (
                              <button
                                type="button"
                                onClick={() => onPreviewWinEffect(item.id)}
                                className="min-h-[36px] whitespace-nowrap rounded-xl bg-white/12 px-3 text-[11px] font-extrabold text-white hover:bg-white/22"
                              >
                                Preview
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={owned}
                              onClick={() => {
                                const res = onBuyDailyItem(item);
                                flashFeedback(res.ok, res.message);
                              }}
                              className={`ml-auto flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-xl px-3.5 font-display text-xs font-extrabold transition active:scale-95 ${
                                owned
                                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/30'
                                  : canAfford
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                    : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {owned ? (
                                <>
                                  <Check className="h-3.5 w-3.5" /> Owned
                                </>
                              ) : (
                                <>
                                  <Coins className="h-3.5 w-3.5" />
                                  <span className="tabular-nums">{item.price.toLocaleString()}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {filteredDailyItems.length === 0 && (
                  <p className="col-span-full py-6 text-center text-xs font-semibold text-slate-400">
                    No {RARITY_META[dailyRarityFilter as CosmeticRarity]?.label} items in today&apos;s rotation.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ============== DRIVERS / CHARACTER SHOP TAB ============== */}
          {tab === 'character' && (
            <div className="flex flex-col gap-3.5">
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-rose-950/75 via-[#131128] to-sky-950/65 p-4 ring-1 ring-rose-400/35">
                <div className="flex items-center gap-3.5">
                  <DriverAvatar
                    character={DRIVER_CHARACTERS.find((c) => c.id === equippedCharacterId) ?? DRIVER_CHARACTERS[0]}
                    size="md"
                    className="ring-amber-300"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-rose-300">
                      Active Podium Driver
                    </div>
                    <h3 className="font-display text-xl font-extrabold text-white">
                      {(DRIVER_CHARACTERS.find((c) => c.id === equippedCharacterId) ?? DRIVER_CHARACTERS[0]).name}
                    </h3>
                    <p className="text-xs font-medium text-slate-300">
                      Your driver stands on the Victory Podium when you finish every race.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {DRIVER_CHARACTERS.map((char) => {
                  const meta = RARITY_META[char.rarity];
                  const unlocked = unlockedCharacterIds.includes(char.id);
                  const equipped = equippedCharacterId === char.id;
                  const canAfford = coins >= char.price;

                  return (
                    <div
                      key={char.id}
                      className={`relative flex flex-col overflow-hidden rounded-2xl ring-1 transition ${
                        equipped ? 'ring-2 ring-white' : ''
                      }`}
                      style={{
                        backgroundColor: meta.bgHex,
                        borderColor: equipped ? '#ffffff' : `${meta.colorHex}66`,
                        boxShadow:
                          char.rarity === 'celestial' || char.rarity === 'mythic'
                            ? `0 0 24px ${meta.glowHex}`
                            : undefined,
                      }}
                    >
                      <div className="h-1 w-full" style={{ backgroundColor: meta.colorHex }} />
                      <div className="flex items-center gap-3.5 p-3.5">
                        <DriverAvatar character={char} size="md" />
                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <div>
                            <div
                              className="text-[10px] font-extrabold uppercase tracking-wider"
                              style={{ color: meta.colorHex }}
                            >
                              {meta.label}
                              {char.ownerExclusive ? ' · Exclusive' : ''}
                            </div>
                            <h4 className="truncate font-display text-base font-extrabold text-white">
                              {char.name}
                            </h4>
                            <p className="truncate text-[11px] font-medium text-slate-200/80">
                              {char.role}
                            </p>
                          </div>

                          <div className="mt-0.5 flex items-center justify-end">
                            {equipped ? (
                              <span className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-emerald-400 px-3 font-display text-[11px] font-extrabold text-slate-950">
                                <Check className="h-3.5 w-3.5" /> Active
                              </span>
                            ) : unlocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onEquipCharacter(char.id);
                                  flashFeedback(true, `${char.name} equipped!`);
                                }}
                                className="min-h-[34px] rounded-xl bg-white px-3.5 font-display text-[11px] font-extrabold text-slate-950 transition hover:bg-slate-200 active:scale-95"
                              >
                                Equip
                              </button>
                            ) : char.ownerExclusive ? (
                              <span className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-amber-500/20 px-3 text-[11px] font-extrabold text-amber-200 ring-1 ring-amber-400/40">
                                <Lock className="h-3 w-3" /> Owner Only
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  const res = onBuyCharacter(char.id);
                                  flashFeedback(res.ok, res.message);
                                }}
                                className={`flex min-h-[36px] items-center gap-1 rounded-xl px-3.5 font-display text-xs font-extrabold transition active:scale-95 ${
                                  canAfford
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                    : 'bg-white/10 text-slate-300'
                                }`}
                              >
                                <Coins className="h-3.5 w-3.5" />
                                <span className="tabular-nums">{char.price.toLocaleString()}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============== ABILITIES TAB ============== */}
          {tab === 'abilities' && (
            <div className="flex flex-col gap-3.5">
              {/* Car Default Ability */}
              <div
                className="relative flex flex-col items-stretch justify-between gap-3.5 overflow-hidden rounded-3xl bg-slate-900/92 p-4 ring-1 sm:flex-row sm:items-center"
                style={{
                  borderColor: `${carSpec.ability.colorHex}55`,
                  boxShadow: `0 0 24px ${carSpec.ability.colorHex}22`,
                }}
              >
                <div
                  className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full ring-2 sm:h-24 sm:w-24"
                  style={{ borderColor: carSpec.ability.colorHex }}
                >
                  <img
                    src={
                      carSpec.ability.id === 'sovereign-overdrive' || carSpec.ability.id === 'royal-judgment'
                        ? SHOP_ART.abilityOwner
                        : carSpec.ability.id === 'torque-shove' ||
                            carSpec.ability.id === 'bumper-guard' ||
                            carSpec.ability.id === 'surge-pulse' ||
                            carSpec.ability.id === 'apex-nova'
                          ? SHOP_ART.abilityImpact
                          : carSpec.ability.id === 'star-blink' ||
                              carSpec.ability.id === 'micro-slip' ||
                              carSpec.ability.id === 'warp-surge' ||
                              carSpec.ability.id === 'time-slip'
                            ? SHOP_ART.abilityPhase
                            : carSpec.ability.id === 'volt-regen' || carSpec.ability.id === 'magnet-pull'
                              ? SHOP_ART.abilityEnergy
                              : SHOP_ART.abilityKinetic
                    }
                    alt={carSpec.ability.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-[11px] font-extrabold uppercase tracking-wider"
                      style={{ color: carSpec.ability.colorHex }}
                    >
                      {carSpec.name} · Cooldown {carSpec.ability.cooldownSec}s
                    </span>
                    {carSpec.trimBonus && (
                      <span className="rounded bg-cyan-400/18 px-1.5 py-0.5 font-display text-[9px] font-extrabold tracking-wider text-cyan-300 ring-1 ring-cyan-400/45">
                        {carSpec.trimBonus.label}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-0.5 font-display text-lg font-extrabold text-white">
                    {carSpec.ability.name}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-slate-300">
                    {carSpec.ability.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onEquipSpecialAbility('car')}
                  className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-2xl px-4 font-display text-xs font-extrabold transition active:scale-95 ${
                    equippedSpecialAbility === 'car'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-white/12 text-white hover:bg-white/22'
                  }`}
                >
                  {equippedSpecialAbility === 'car' ? 'Equipped' : 'Use Car Ability'}
                </button>
              </div>

              {/* Special Abilities: Owner OP + Secret Shop */}
              {SPECIAL_ABILITIES.map((sp) => {
                const isOwner = sp.source === 'owner';
                const unlocked = isOwner ? hasOwnerAbility : hasSecret;
                const equipped = equippedSpecialAbility === sp.id;
                const art = isOwner ? SHOP_ART.abilityOwner : SHOP_ART.abilitySecret;

                return (
                  <div
                    key={sp.id}
                    className="relative flex flex-col items-stretch gap-3.5 overflow-hidden rounded-3xl bg-slate-950 p-4 ring-1 sm:flex-row sm:items-center"
                    style={{
                      borderColor: `${sp.colorHex}66`,
                      boxShadow: unlocked ? `0 0 28px ${sp.colorHex}2e` : undefined,
                    }}
                  >
                    {unlocked && <SunburstRays color={sp.colorHex} opacity={0.12} />}
                    <div
                      className="relative z-10 h-20 w-20 shrink-0 overflow-hidden rounded-2xl ring-2 sm:h-24 sm:w-24"
                      style={{ borderColor: sp.colorHex }}
                    >
                      <img
                        src={art}
                        alt={sp.name}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover ${unlocked ? '' : 'grayscale-[40%] brightness-75'}`}
                      />
                    </div>
                    <div className="relative z-10 min-w-0 flex-1">
                      <div
                        className="text-[11px] font-extrabold uppercase tracking-wider"
                        style={{ color: sp.colorHex }}
                      >
                        {isOwner ? 'Owner Exclusive' : 'Secret Vault'} · Cooldown {sp.cooldownSec}s
                      </div>
                      <h3 className="mt-0.5 font-display text-xl font-extrabold text-white">
                        {!unlocked && !isOwner ? '??? Secret Ability' : sp.name}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-slate-300">
                        {unlocked || isOwner
                          ? sp.description
                          : 'A mysterious high-tier power hidden in the shop vault. Unlock it to equip on any car.'}
                      </p>
                    </div>
                    <div className="relative z-10 flex shrink-0 items-center">
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onEquipSpecialAbility(sp.id)}
                          className={`min-h-[44px] whitespace-nowrap rounded-2xl px-5 font-display text-xs font-extrabold transition active:scale-95 ${
                            equipped
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-white text-slate-950 hover:bg-slate-200'
                          }`}
                        >
                          {equipped ? 'Equipped' : 'Equip'}
                        </button>
                      ) : isOwner ? (
                        <div className="flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-2xl bg-amber-500/15 px-4 text-xs font-extrabold text-amber-200 ring-1 ring-amber-400/35">
                          <Lock className="h-3.5 w-3.5" /> Owner Only
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const res = onBuySecretAbility();
                            flashFeedback(res.ok, res.message);
                          }}
                          className={`flex min-h-[46px] items-center gap-1.5 whitespace-nowrap rounded-2xl px-5 font-display text-sm font-extrabold transition active:scale-95 ${
                            coins >= (sp.price ?? SECRET_ABILITY_PRICE)
                              ? 'bg-purple-400 text-slate-950 hover:bg-purple-300'
                              : 'bg-white/10 text-slate-200 ring-1 ring-white/15'
                          }`}
                        >
                          <Coins className="h-4 w-4" />
                          <span className="tabular-nums">{(sp.price ?? SECRET_ABILITY_PRICE).toLocaleString()}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ============== LOADOUT / INVENTORY TAB ============== */}
          {tab === 'loadout' && (
            <div className="animate-fade-in flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {(['roof', 'rear', 'aura', 'underglow', 'glider', 'win'] as Array<AccessorySlot | 'win'>).map((s) => {
                  const count =
                    s === 'win'
                      ? ownedWinEffectIds.length
                      : ACCESSORY_CATALOG.filter((a) => a.slot === s && ownedAccessoryIds.includes(a.id)).length;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setLoadoutFilter(s)}
                      className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl px-1 py-1 font-display text-[11px] font-extrabold capitalize leading-tight tracking-wide transition ${
                        loadoutFilter === s
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-white/[0.06] text-slate-300 hover:bg-white/12'
                      }`}
                    >
                      <span>{s === 'win' ? 'Win FX' : s}</span>
                      <span className={`text-[9px] tabular-nums ${loadoutFilter === s ? 'text-slate-900/80' : 'text-slate-400'}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search, Sort & Rarity Filter Toolbar */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={loadoutQuery}
                    onChange={(e) => setLoadoutQuery(e.target.value)}
                    placeholder="Search owned items..."
                    className="min-h-[38px] w-full rounded-xl bg-slate-950/80 pl-8 pr-3 text-xs font-semibold text-white placeholder-slate-500 ring-1 ring-white/12 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  />
                </div>
                <select
                  aria-label="Sort inventory"
                  value={loadoutSort}
                  onChange={(e) => setLoadoutSort(e.target.value as 'equipped' | 'rarity' | 'name')}
                  className="min-h-[38px] rounded-xl bg-slate-950/80 px-3 text-xs font-bold text-slate-200 ring-1 ring-white/12 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                >
                  <option value="equipped">Equipped First</option>
                  <option value="rarity">Highest Rarity</option>
                  <option value="name">A–Z Name</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLoadoutRarity('all')}
                  className={`min-h-[28px] rounded-lg px-2.5 font-display text-[10px] font-extrabold transition ${
                    loadoutRarity === 'all'
                      ? 'bg-white text-slate-950'
                      : 'bg-white/[0.06] text-slate-300 hover:bg-white/12'
                  }`}
                >
                  All Rarities
                </button>
                {RARITY_ORDER.map((r) => {
                  const active = loadoutRarity === r;
                  const meta = RARITY_META[r];
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setLoadoutRarity(r)}
                      className="min-h-[28px] rounded-lg px-2 font-display text-[10px] font-extrabold transition ring-1"
                      style={{
                        backgroundColor: active ? meta.colorHex : 'rgba(255,255,255,0.04)',
                        color: active ? '#020617' : meta.colorHex,
                        borderColor: active ? meta.colorHex : `${meta.colorHex}40`,
                      }}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              {loadoutFilter === 'win' ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {ownedWinEffects.map((fx) => {
                    const eq = equippedCosmetics.winEffect === fx.id;
                    const meta = RARITY_META[fx.rarity];
                    return (
                      <div
                        key={fx.id}
                        className={`flex items-center gap-3 rounded-2xl p-2.5 ring-1 transition ${
                          eq ? 'ring-2 ring-white' : ''
                        }`}
                        style={{ backgroundColor: meta.bgHex, borderColor: eq ? '#ffffff' : `${meta.colorHex}55` }}
                      >
                        <CosmeticArt kind="win-effect" winEffect={fx} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-extrabold uppercase" style={{ color: meta.colorHex }}>
                            {meta.label}
                          </div>
                          <p className="truncate font-display text-sm font-extrabold">{fx.name}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onPreviewWinEffect(fx.id)}
                          className="min-h-[36px] shrink-0 whitespace-nowrap rounded-xl bg-white/12 px-2.5 text-[11px] font-bold hover:bg-white/22"
                        >
                          FX
                        </button>
                        <button
                          type="button"
                          onClick={() => onEquipWinEffect(fx.id)}
                          className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-xl px-3 font-display text-[11px] font-extrabold ${
                            eq ? 'bg-emerald-400 text-slate-950' : 'bg-white/15 hover:bg-white/25'
                          }`}
                        >
                          {eq ? 'Active' : 'Equip'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => onEquipAccessory(loadoutFilter, null)}
                    className={`flex min-h-[70px] items-center justify-between rounded-2xl px-4 py-2 text-left ring-1 transition ${
                      equippedCosmetics[loadoutFilter] === null
                        ? 'bg-emerald-500/20 ring-2 ring-emerald-300'
                        : 'bg-white/[0.06] ring-white/12 hover:bg-white/12'
                    }`}
                  >
                    <span className="font-display text-sm font-extrabold">None</span>
                    <span className="text-xs font-bold text-slate-300">
                      {equippedCosmetics[loadoutFilter] === null ? 'Active' : 'Clear'}
                    </span>
                  </button>
                  {ownedAccessoriesInSlot.map((acc) => {
                    const eq = equippedCosmetics[loadoutFilter] === acc.id;
                    const meta = RARITY_META[acc.rarity];
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => onEquipAccessory(acc.slot, acc.id)}
                        className={`flex items-center gap-3 rounded-2xl p-2.5 text-left ring-1 transition ${
                          eq ? 'ring-2 ring-white' : ''
                        }`}
                        style={{ backgroundColor: meta.bgHex, borderColor: eq ? '#ffffff' : `${meta.colorHex}55` }}
                      >
                        <CosmeticArt kind="accessory" accessory={acc} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-extrabold uppercase" style={{ color: meta.colorHex }}>
                            {meta.label}
                            {acc.titleExclusive ? (
                              <span style={{ color: getPlayerTitle(acc.titleExclusive).colorHex }}>
                                {` · ${getPlayerTitle(acc.titleExclusive).label}`}
                              </span>
                            ) : null}
                          </div>
                          <p className="truncate font-display text-sm font-extrabold">{acc.name}</p>
                        </div>
                        {eq && <Check className="h-4 w-4 shrink-0 text-emerald-300" />}
                      </button>
                    );
                  })}
                  {ownedAccessoriesInSlot.length === 0 && (
                    <p className="col-span-full py-8 text-center text-xs font-semibold text-slate-400">
                      Open an Accessory Crate or check the Daily Shop to unlock {loadoutFilter} cosmetics.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Inspect Crate Drops & Odds Modal */}
      {inspectPool && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/82 p-3 sm:p-5"
          onClick={() => setInspectPool(null)}
        >
          <div
            className="animate-modal flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-[#0c1428] text-white shadow-2xl ring-1 ring-white/18"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <h3 className="font-display text-lg font-extrabold tracking-wide sm:text-xl">
                  {inspectPool === 'accessory' ? 'Accessory Crate Pool & Odds' : 'Win Effect Crate Pool & Odds'}
                </h3>
                <p className="text-[11px] font-semibold text-slate-400">
                  Duplicates automatically refund coins · Hover or preview anytime
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectPool(null)}
                aria-label="Close crate drops list"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-slate-950/55 px-5 py-2.5 text-[11px] font-extrabold">
              {RARITY_ORDER.map((r) => (
                <span
                  key={r}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 ring-1"
                  style={{
                    color: RARITY_META[r].colorHex,
                    backgroundColor: RARITY_META[r].bgHex,
                    borderColor: `${RARITY_META[r].colorHex}55`,
                  }}
                >
                  {RARITY_META[r].label} · {RARITY_META[r].oddsLabel}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2">
              {([...RARITY_ORDER].reverse() as CosmeticRarity[]).flatMap((rarity) => {
                const items =
                  inspectPool === 'accessory'
                    ? ACCESSORY_CATALOG.filter((a) => !a.titleExclusive && a.rarity === rarity)
                    : WIN_EFFECT_CATALOG.filter((w) => w.rarity === rarity);
                return items.map((item) => {
                  const meta = RARITY_META[rarity];
                  const owned =
                    inspectPool === 'accessory'
                      ? ownedAccessoryIds.includes(item.id)
                      : ownedWinEffectIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-2xl p-2.5 ring-1"
                      style={{
                        backgroundColor: meta.bgHex,
                        borderColor: `${meta.colorHex}55`,
                      }}
                    >
                      <CosmeticArt
                        kind={inspectPool}
                        accessory={inspectPool === 'accessory' ? (item as AccessorySpec) : undefined}
                        winEffect={inspectPool === 'win-effect' ? (item as WinEffectSpec) : undefined}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: meta.colorHex }}>
                          {meta.label} · {meta.oddsLabel}
                          {inspectPool === 'accessory' ? ` · ${(item as AccessorySpec).slot}` : ''}
                        </div>
                        <p className="truncate font-display text-sm font-extrabold text-white">{item.name}</p>
                      </div>
                      {owned && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-400/20 px-2 py-1 text-[10px] font-extrabold text-emerald-300 ring-1 ring-emerald-400/35">
                          <Check className="h-3 w-3" /> Owned
                        </span>
                      )}
                    </div>
                  );
                });
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Crate Roulette Roll & Rarity-Tiered Cutscenes (portaled to document.body) */}
      {rollState && (
        <CrateCutsceneOverlay
          phase={rollState.phase}
          reel={rollState.reel}
          winIndex={rollState.winIndex}
          result={rollState.result}
          onTick={onCrateTick}
          onOpenComplete={handleOpenComplete}
          onRollComplete={handleRollComplete}
          onOpenAgain={
            rollState.result.kind === 'accessory' ? handleOpenAccCrate : handleOpenWinCrate
          }
          onPreviewWinEffect={onPreviewWinEffect}
          onClose={() => setRollState(null)}
        />
      )}
    </div>
  );
};
