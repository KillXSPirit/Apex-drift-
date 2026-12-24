import React, { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Coins, Gift, Package, ShoppingBag, Sparkles, X } from 'lucide-react';
import {
  ACCESSORY_CATALOG,
  ACCESSORY_CRATE_COST,
  AccessorySlot,
  AccessorySpec,
  CosmeticRarity,
  EquippedCosmetics,
  getDailyShopItems,
  getMsUntilMidnight,
  RARITY_META,
  RARITY_ORDER,
  WIN_EFFECT_CATALOG,
  WIN_EFFECT_CRATE_COST,
  WinEffectSpec,
  DailyShopItem,
} from '../game/cosmetics';

interface ShopModalProps {
  coins: number;
  ownedAccessoryIds: string[];
  ownedWinEffectIds: string[];
  equippedCosmetics: EquippedCosmetics;
  onBuyDailyItem: (item: DailyShopItem) => { ok: boolean; message: string };
  onOpenAccessoryCrate: () => { ok: boolean; item?: AccessorySpec; duplicateRefund?: number; message: string };
  onOpenWinEffectCrate: () => { ok: boolean; item?: WinEffectSpec; duplicateRefund?: number; message: string };
  onEquipAccessory: (slot: AccessorySlot, id: string | null) => void;
  onEquipWinEffect: (id: string) => void;
  onPreviewWinEffect: (id: string) => void;
  onClose: () => void;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  coins,
  ownedAccessoryIds,
  ownedWinEffectIds,
  equippedCosmetics,
  onBuyDailyItem,
  onOpenAccessoryCrate,
  onOpenWinEffectCrate,
  onEquipAccessory,
  onEquipWinEffect,
  onPreviewWinEffect,
  onClose,
}) => {
  const [tab, setTab] = useState<'daily' | 'crates' | 'loadout'>('daily');
  const [loadoutFilter, setLoadoutFilter] = useState<AccessorySlot | 'win'>('roof');
  const [msLeft, setMsLeft] = useState(() => getMsUntilMidnight());
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [reveal, setReveal] = useState<{
    kind: 'accessory' | 'win';
    name: string;
    rarity: CosmeticRarity;
    subtitle: string;
    accentHex: string;
    duplicateRefund?: number;
  } | null>(null);
  const [rolling, setRolling] = useState(false);

  const dailyItems = useMemo(() => getDailyShopItems(), []);

  useEffect(() => {
    const id = window.setInterval(() => setMsLeft(getMsUntilMidnight()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const flashFeedback = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
  };

  const handleOpenAccCrate = () => {
    if (rolling) return;
    setRolling(true);
    setReveal(null);
    window.setTimeout(() => {
      const res = onOpenAccessoryCrate();
      setRolling(false);
      if (res.ok && res.item) {
        setReveal({
          kind: 'accessory',
          name: res.item.name,
          rarity: res.item.rarity,
          subtitle: `${res.item.slot.toUpperCase()} ACCESSORY`,
          accentHex: RARITY_META[res.item.rarity].colorHex,
          duplicateRefund: res.duplicateRefund,
        });
      } else {
        flashFeedback(false, res.message);
      }
    }, 420);
  };

  const handleOpenWinCrate = () => {
    if (rolling) return;
    setRolling(true);
    setReveal(null);
    window.setTimeout(() => {
      const res = onOpenWinEffectCrate();
      setRolling(false);
      if (res.ok && res.item) {
        setReveal({
          kind: 'win',
          name: res.item.name,
          rarity: res.item.rarity,
          subtitle: 'VICTORY EFFECT',
          accentHex: RARITY_META[res.item.rarity].colorHex,
          duplicateRefund: res.duplicateRefund,
        });
      } else {
        flashFeedback(false, res.message);
      }
    }, 420);
  };

  const ownedAccessoriesInSlot = ACCESSORY_CATALOG.filter(
    (a) => a.slot === loadoutFilter && ownedAccessoryIds.includes(a.id),
  );
  const ownedWinEffects = WIN_EFFECT_CATALOG.filter((w) => ownedWinEffectIds.includes(w.id));

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-4">
      <div className="animate-modal flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-slate-900 text-white shadow-2xl ring-1 ring-white/20">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-display text-xl font-extrabold leading-none tracking-wide">
                Shop &amp; Crates
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                <Clock className="h-3 w-3 text-sky-300" />
                Daily refresh in {formatCountdown(msLeft)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl bg-amber-400/18 px-3 py-1.5 font-display text-sm font-extrabold text-amber-300 ring-1 ring-amber-400/45">
              <Coins className="h-4 w-4" />
              <span className="tabular-nums">{coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close shop"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-white/10 bg-slate-950/45 p-2">
          <button
            type="button"
            onClick={() => {
              setTab('daily');
              setFeedback(null);
            }}
            className={`min-h-[40px] rounded-xl font-display text-xs font-extrabold tracking-wide transition ${
              tab === 'daily' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Daily Shop
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('crates');
              setFeedback(null);
            }}
            className={`min-h-[40px] rounded-xl font-display text-xs font-extrabold tracking-wide transition ${
              tab === 'crates' ? 'bg-purple-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Crates
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('loadout');
              setFeedback(null);
            }}
            className={`min-h-[40px] rounded-xl font-display text-xs font-extrabold tracking-wide transition ${
              tab === 'loadout' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Loadout
          </button>
        </div>

        {/* Rarity Legend */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-white/5 bg-slate-950/30 px-4 py-1.5 text-[10px] font-extrabold tracking-wider">
          {RARITY_ORDER.map((r) => (
            <span key={r} style={{ color: RARITY_META[r].colorHex }}>
              {RARITY_META[r].label} {RARITY_META[r].oddsLabel}
            </span>
          ))}
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-5">
          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                feedback.ok
                  ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                  : 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {tab === 'daily' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {dailyItems.map((item) => {
                const meta = RARITY_META[item.rarity];
                const owned =
                  item.kind === 'accessory'
                    ? ownedAccessoryIds.includes(item.id)
                    : ownedWinEffectIds.includes(item.id);
                const canAfford = coins >= item.price;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl p-3.5 ring-1"
                    style={{
                      backgroundColor: meta.bgHex,
                      borderColor: meta.borderHex,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className="text-[10px] font-extrabold tracking-wider"
                          style={{ color: meta.colorHex }}
                        >
                          {meta.label} · {item.slotLabel}
                        </span>
                        <h3 className="font-display text-base font-extrabold text-white">
                          {item.name}
                        </h3>
                      </div>
                      <span
                        className="h-5 w-5 shrink-0 rounded-full ring-2 ring-white/40"
                        style={{ backgroundColor: item.accentHex }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      {item.kind === 'win-effect' && (
                        <button
                          type="button"
                          onClick={() => onPreviewWinEffect(item.id)}
                          className="rounded-xl bg-white/10 px-2.5 py-2 text-[11px] font-bold hover:bg-white/20"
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
                        className={`ml-auto flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 font-display text-xs font-extrabold transition ${
                          owned
                            ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                            : canAfford
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95'
                              : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {owned ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> OWNED
                          </>
                        ) : (
                          <>
                            <Coins className="h-3.5 w-3.5" /> {item.price.toLocaleString()}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'crates' && (
            <div className="flex flex-col gap-4">
              {reveal && (
                <div
                  className="animate-modal flex flex-col items-center gap-1 rounded-2xl p-4 text-center ring-2"
                  style={{
                    backgroundColor: RARITY_META[reveal.rarity].bgHex,
                    borderColor: RARITY_META[reveal.rarity].colorHex,
                  }}
                >
                  <span
                    className="text-[10px] font-extrabold tracking-widest uppercase"
                    style={{ color: reveal.accentHex }}
                  >
                    {RARITY_META[reveal.rarity].label} · {reveal.subtitle}
                  </span>
                  <h3 className="font-display text-2xl font-extrabold text-white">
                    {reveal.name}
                  </h3>
                  <p className="text-xs font-bold text-slate-100">
                    {reveal.duplicateRefund && reveal.duplicateRefund > 0
                      ? `Duplicate! Refunded +${reveal.duplicateRefund} coins`
                      : 'Unlocked & equipped automatically!'}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Accessory Crate */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl bg-sky-950/75 p-4 ring-2 ring-sky-400/55">
                  <div>
                    <div className="flex items-center gap-2 text-sky-300">
                      <Package className="h-6 w-6" />
                      <h3 className="font-display text-lg font-extrabold text-white">
                        Accessory Crate
                      </h3>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-sky-100/80">
                      56 car parts across Roof, Rear, Aura &amp; Underglow in 5 rarities. Duplicates refund coins!
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={rolling}
                    onClick={handleOpenAccCrate}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-sky-400 font-display text-sm font-extrabold text-slate-950 transition hover:bg-sky-300 active:scale-95 disabled:opacity-60"
                  >
                    <Coins className="h-4 w-4" />
                    {rolling ? 'OPENING...' : `OPEN · ${ACCESSORY_CRATE_COST}`}
                  </button>
                </div>

                {/* Win Effect Crate */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl bg-purple-950/75 p-4 ring-2 ring-purple-400/55">
                  <div>
                    <div className="flex items-center gap-2 text-purple-300">
                      <Gift className="h-6 w-6" />
                      <h3 className="font-display text-lg font-extrabold text-white">
                        Win Effect Crate
                      </h3>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-purple-100/80">
                      20 victory celebrations across 5 rarities: 6 Common, 5 Turbo, 4 Plasma, 3 Mythic &amp; 2 Celestial!
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={rolling}
                    onClick={handleOpenWinCrate}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-purple-400 font-display text-sm font-extrabold text-slate-950 transition hover:bg-purple-300 active:scale-95 disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    {rolling ? 'OPENING...' : `OPEN · ${WIN_EFFECT_CRATE_COST}`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'loadout' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-5 gap-1.5">
                {(['roof', 'rear', 'aura', 'underglow', 'win'] as Array<AccessorySlot | 'win'>).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setLoadoutFilter(s)}
                    className={`min-h-[36px] rounded-xl font-display text-[10px] font-extrabold uppercase tracking-wider transition ${
                      loadoutFilter === s
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-white/8 text-slate-300 hover:bg-white/14'
                    }`}
                  >
                    {s === 'win' ? 'WIN FX' : s}
                  </button>
                ))}
              </div>

              {loadoutFilter === 'win' ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ownedWinEffects.map((fx) => {
                    const eq = equippedCosmetics.winEffect === fx.id;
                    const meta = RARITY_META[fx.rarity];
                    return (
                      <div
                        key={fx.id}
                        className={`flex items-center justify-between gap-2 rounded-2xl p-3 ring-1 ${
                          eq ? 'ring-2 ring-white' : ''
                        }`}
                        style={{ backgroundColor: meta.bgHex, borderColor: meta.borderHex }}
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-extrabold" style={{ color: meta.colorHex }}>
                            {meta.label}
                          </span>
                          <p className="truncate font-display text-sm font-extrabold">{fx.name}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onEquipWinEffect(fx.id)}
                          className={`shrink-0 rounded-xl px-3 py-1.5 font-display text-[11px] font-extrabold ${
                            eq ? 'bg-emerald-400 text-slate-950' : 'bg-white/15 hover:bg-white/25'
                          }`}
                        >
                          {eq ? 'EQUIPPED' : 'EQUIP'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => onEquipAccessory(loadoutFilter, null)}
                    className={`flex min-h-[54px] items-center justify-between rounded-2xl px-3.5 py-2 text-left ring-1 ${
                      equippedCosmetics[loadoutFilter] === null
                        ? 'bg-sky-500/20 ring-2 ring-sky-300'
                        : 'bg-white/6 ring-white/12 hover:bg-white/12'
                    }`}
                  >
                    <span className="font-display text-sm font-extrabold">None</span>
                    <span className="text-[11px] font-bold text-slate-300">
                      {equippedCosmetics[loadoutFilter] === null ? 'ACTIVE' : 'CLEAR'}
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
                        className={`flex min-h-[54px] items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-left ring-1 transition ${
                          eq ? 'ring-2 ring-white' : ''
                        }`}
                        style={{ backgroundColor: meta.bgHex, borderColor: meta.borderHex }}
                      >
                        <div className="min-w-0">
                          <span className="text-[9px] font-extrabold uppercase" style={{ color: meta.colorHex }}>
                            {meta.label}
                            {acc.titleExclusive ? ' · TITLE EXCLUSIVE' : ''}
                          </span>
                          <p className="truncate font-display text-sm font-extrabold">{acc.name}</p>
                        </div>
                        <span
                          className="h-4 w-4 shrink-0 rounded-full ring-2 ring-white/40"
                          style={{ backgroundColor: acc.accentHex }}
                        />
                      </button>
                    );
                  })}
                  {ownedAccessoriesInSlot.length === 0 && (
                    <p className="col-span-full py-6 text-center text-xs font-semibold text-slate-400">
                      Open an Accessory Crate or check the Daily Shop to unlock {loadoutFilter} cosmetics!
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
