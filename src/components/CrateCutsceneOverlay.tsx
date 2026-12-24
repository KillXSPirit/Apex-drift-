import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FastForward, PackageOpen, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  AccessorySpec,
  CosmeticRarity,
  RARITY_META,
  WinEffectSpec,
} from '../game/cosmetics';
import { haptics } from '../game/haptics';
import { CosmeticArt, SHOP_ART } from './CosmeticArt';

export interface CrateRollResult {
  kind: 'accessory' | 'win-effect';
  accessory?: AccessorySpec;
  winEffect?: WinEffectSpec;
  name: string;
  rarity: CosmeticRarity;
  subtitle: string;
  duplicateRefund?: number;
}

export interface ReelEntry {
  key: string;
  kind: 'accessory' | 'win-effect';
  accessory?: AccessorySpec;
  winEffect?: WinEffectSpec;
  name: string;
  rarity: CosmeticRarity;
}

interface CrateCutsceneOverlayProps {
  phase: 'opening' | 'rolling' | 'reveal';
  reel: ReelEntry[];
  winIndex: number;
  result: CrateRollResult;
  onTick?: (pitch: number) => void;
  onOpenComplete: () => void;
  onRollComplete: () => void;
  onOpenAgain: () => void;
  onPreviewWinEffect?: (id: string) => void;
  onClose: () => void;
}

const CARD_W = 116;
const CARD_GAP = 12;
const STEP_PX = CARD_W + CARD_GAP;

const Sunburst: React.FC<{ color: string; reverse?: boolean; opacity?: number; size?: number }> = ({
  color,
  reverse = false,
  opacity = 0.34,
  size = 640,
}) => (
  <div
    aria-hidden="true"
    className="animate-crate-rays pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
    style={{
      width: size,
      height: size,
      opacity,
      animationDirection: reverse ? 'reverse' : 'normal',
      animationDuration: reverse ? '24s' : '16s',
      background: `repeating-conic-gradient(from 0deg, ${color} 0deg 12deg, transparent 12deg 28deg)`,
      WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 6%, rgba(0,0,0,0) 68%)',
      maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 6%, rgba(0,0,0,0) 68%)',
    }}
  />
);

// Lightweight floating reward particles (pure GPU transform/opacity)
const BurstParticles: React.FC<{ color: string; count?: number }> = ({ color, count = 18 }) => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {Array.from({ length: count }).map((_, i) => {
      const angle = (i / count) * Math.PI * 2;
      const dist = 120 + (i % 4) * 58;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist;
      const size = 5 + (i % 3) * 3;
      return (
        <span
          key={i}
          className="animate-reward-particle absolute left-1/2 top-1/2 rounded-full"
          style={
            {
              width: size,
              height: size,
              backgroundColor: i % 3 === 0 ? '#ffffff' : color,
              boxShadow: `0 0 10px ${color}`,
              '--tx': `${tx}px`,
              '--ty': `${ty}px`,
              animationDelay: `${(i % 5) * 45}ms`,
            } as React.CSSProperties
          }
        />
      );
    })}
  </div>
);

export const CrateCutsceneOverlay: React.FC<CrateCutsceneOverlayProps> = ({
  phase,
  reel,
  winIndex,
  result,
  onTick,
  onOpenComplete,
  onRollComplete,
  onOpenAgain,
  onPreviewWinEffect,
  onClose,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [translateX, setTranslateX] = useState(0);
  const [animStarted, setAnimStarted] = useState(false);
  const [centerPx, setCenterPx] = useState(320);
  const completedRef = useRef(false);
  const onTickRef = useRef(onTick);
  const onOpenDoneRef = useRef(onOpenComplete);
  const onCompleteRef = useRef(onRollComplete);
  onTickRef.current = onTick;
  onOpenDoneRef.current = onOpenComplete;
  onCompleteRef.current = onRollComplete;

  // Measure the exact viewport width so the winning card lands DEAD CENTER on every screen
  useLayoutEffect(() => {
    if (phase !== 'rolling') return;
    const measure = () => {
      if (viewportRef.current) {
        const w = viewportRef.current.getBoundingClientRect().width;
        if (w > 40) setCenterPx(w / 2);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [phase]);

  // Stage 1: Dramatic 3D crate burst opening before spinning the roulette
  useEffect(() => {
    if (phase !== 'opening') return;
    completedRef.current = false;
    const t = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onOpenDoneRef.current();
      }
    }, 920);
    return () => window.clearTimeout(t);
  }, [phase, reel]);

  // Stage 2: Smooth decelerating horizontal roulette strip landing on EXACT winning card
  useEffect(() => {
    if (phase !== 'rolling') return;
    completedRef.current = false;
    setAnimStarted(false);

    // Compute exact X offset so the center of reel[winIndex] sits dead-center in viewport
    const cardCenter = winIndex * STEP_PX + CARD_W / 2;
    const startOffset = centerPx - (2 * STEP_PX + CARD_W / 2);
    const targetOffset = centerPx - cardCenter;
    setTranslateX(startOffset);

    const raf1 = window.requestAnimationFrame(() => {
      const raf2 = window.requestAnimationFrame(() => {
        setAnimStarted(true);
        setTranslateX(targetOffset);
      });
      return () => window.cancelAnimationFrame(raf2);
    });

    // Crisp decelerating tick SFX synced with cards passing the center needle
    const tickTimers: number[] = [];
    const totalTicks = 22;
    for (let i = 1; i <= totalTicks; i++) {
      const p = i / totalTicks;
      const delayMs = 80 + Math.pow(p, 2.35) * 2650;
      tickTimers.push(
        window.setTimeout(() => {
          onTickRef.current?.(0.84 + p * 0.48);
          haptics.trigger('crateTick');
        }, delayMs),
      );
    }

    const doneTimer = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        haptics.trigger('crateReveal');
        onCompleteRef.current();
      }
    }, 3150);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(doneTimer);
      tickTimers.forEach((id) => window.clearTimeout(id));
    };
  }, [phase, winIndex, reel, centerPx]);

  const handleSkip = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    haptics.trigger('crateReveal');
    onCompleteRef.current();
  };

  const meta = RARITY_META[result.rarity];
  const isAccessory = result.kind === 'accessory';
  const crateArt = isAccessory ? SHOP_ART.crateAccessory : SHOP_ART.crateWinFx;
  const crateAccent = isAccessory ? '#38bdf8' : '#c084fc';
  const isEpic = result.rarity === 'plasma';
  const isMythic = result.rarity === 'mythic';
  const isCelestial = result.rarity === 'celestial';
  const hasCutscene = isMythic || isCelestial;

  const overlay = (
    <div
      className="pointer-events-auto fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Crate Opening"
      style={{
        background:
          phase === 'reveal'
            ? isCelestial
              ? 'radial-gradient(circle at 50% 45%, #3b1d5e 0%, #090d1f 58%, #020308 100%)'
              : isMythic
                ? 'radial-gradient(circle at 50% 48%, #4c1d0c 0%, #140806 60%, #050204 100%)'
                : isEpic
                  ? 'radial-gradient(circle at 50% 50%, #2e1065 0%, #0b0e1e 68%)'
                  : 'radial-gradient(circle at 50% 50%, #131e38 0%, #050812 72%)'
            : `radial-gradient(circle at 50% 48%, ${isAccessory ? '#0c2747' : '#2a124a'} 0%, #050914 68%)`,
      }}
    >
      {/* Top-right Escape / Skip control */}
      {phase !== 'reveal' && (
        <button
          type="button"
          onClick={handleSkip}
          className="absolute right-4 top-4 z-40 flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/12 px-4 font-display text-xs font-extrabold tracking-wider text-white ring-1 ring-white/25 transition hover:bg-white/22 active:scale-95"
        >
          <FastForward className="h-3.5 w-3.5" />
          SKIP
        </button>
      )}

      {/* ============== STAGE 1: 3D CRATE OPENING BURST ============== */}
      {phase === 'opening' && (
        <div className="relative flex flex-col items-center justify-center text-center">
          <Sunburst color={crateAccent} opacity={0.34} size={560} />
          <div
            aria-hidden="true"
            className="animate-shock-ring-loop pointer-events-none absolute h-52 w-52 rounded-full border-4"
            style={{ borderColor: crateAccent }}
          />
          <div className="relative z-10 flex flex-col items-center">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-950/75 px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-[0.2em] ring-1"
              style={{ color: crateAccent, borderColor: `${crateAccent}66` }}
            >
              <PackageOpen className="h-3.5 w-3.5" />
              {isAccessory ? 'Accessory Crate' : 'Win Effect Crate'}
            </div>

            {/* 3D Perspective Crate Box */}
            <div className="relative" style={{ perspective: 900 }}>
              <div
                className="animate-crate-lid-pop relative h-44 w-44 overflow-hidden rounded-[28px] ring-4 sm:h-52 sm:w-52"
                style={{
                  borderColor: crateAccent,
                  boxShadow: `0 0 60px ${crateAccent}aa, 0 24px 60px rgba(0,0,0,0.8)`,
                }}
              >
                <img
                  src={crateArt}
                  alt={isAccessory ? 'Opening Accessory Crate' : 'Opening Win Effect Crate'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="animate-crate-inner-flash absolute inset-0"
                  style={{
                    background: `radial-gradient(circle, #ffffff 0%, ${crateAccent} 55%, transparent 100%)`,
                  }}
                />
              </div>
              {/* Pedestal glow ring */}
              <div
                aria-hidden="true"
                className="mx-auto mt-3 h-4 w-40 rounded-full opacity-70 blur-sm"
                style={{ backgroundColor: crateAccent }}
              />
            </div>

            <h2 className="mt-4 font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
              Cracking Open...
            </h2>
          </div>
        </div>
      )}

      {/* ============== STAGE 2: HORIZONTAL ROULETTE ============== */}
      {phase === 'rolling' && (
        <div className="relative z-20 flex w-full max-w-4xl flex-col items-center">
          <div className="mb-5 text-center">
            <div
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/75 px-3 py-1 font-display text-[11px] font-extrabold uppercase tracking-[0.22em] ring-1"
              style={{ color: crateAccent, borderColor: `${crateAccent}66` }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isAccessory ? 'Accessory Crate' : 'Win Effect Crate'}
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-wide text-white sm:text-4xl">
              Rolling Your Drop...
            </h2>
          </div>

          {/* Mini glowing crate crest above needle */}
          <div
            className="mb-2 h-11 w-11 overflow-hidden rounded-xl ring-2 shadow-lg animate-crate-float"
            style={{ borderColor: crateAccent, boxShadow: `0 0 22px ${crateAccent}88` }}
          >
            <img
              src={crateArt}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          {/* Roulette Viewport */}
          <div
            ref={viewportRef}
            className="relative w-full overflow-hidden rounded-3xl bg-[#070d1c] py-6 ring-2 shadow-[0_0_65px_rgba(56,189,248,0.28)]"
            style={{ borderColor: `${crateAccent}99` }}
          >
            {/* Glowing Center Selection Indicator */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 z-30 -translate-x-1/2 border-x-2 border-amber-300/60 bg-amber-300/[0.06]"
              style={{ width: CARD_W + 10 }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 z-30 w-[3px] -translate-x-1/2 bg-gradient-to-b from-amber-200 via-white to-amber-200 shadow-[0_0_18px_rgba(253,224,71,1)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1 z-30 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[11px] border-x-transparent border-t-amber-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.9)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 left-1/2 z-30 h-0 w-0 -translate-x-1/2 border-x-[10px] border-b-[11px] border-x-transparent border-b-amber-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.9)]"
            />

            {/* Left & Right Edge Vignette Fades */}
            <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-14 bg-gradient-to-r from-[#070d1c] to-transparent sm:w-28" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-20 w-14 bg-gradient-to-l from-[#070d1c] to-transparent sm:w-28" />

            {/* Sliding Strip — measured strictly against viewport left edge = 0 */}
            <div className="relative h-[142px] w-full">
              <div
                className="flex h-full items-center"
                style={{
                  gap: CARD_GAP,
                  width: reel.length * STEP_PX,
                  transform: `translate3d(${translateX}px, 0, 0)`,
                  transition: animStarted
                    ? 'transform 2.9s cubic-bezier(0.06, 0.9, 0.14, 1)'
                    : 'none',
                  willChange: 'transform',
                }}
              >
                {reel.map((entry, idx) => {
                  const rm = RARITY_META[entry.rarity];
                  const isWinner = idx === winIndex;
                  return (
                    <div
                      key={entry.key}
                      className={`flex shrink-0 flex-col items-center justify-center rounded-2xl p-2 ring-1 ${
                        isWinner ? 'brightness-110' : ''
                      }`}
                      style={{
                        width: CARD_W,
                        height: 138,
                        backgroundColor: rm.bgHex,
                        borderColor: rm.colorHex,
                        boxShadow:
                          entry.rarity === 'celestial' || entry.rarity === 'mythic'
                            ? `0 0 18px ${rm.glowHex}`
                            : undefined,
                      }}
                    >
                      <div
                        className="mb-1.5 h-[4px] w-12 rounded-full"
                        style={{ backgroundColor: rm.colorHex }}
                      />
                      <CosmeticArt
                        kind={entry.kind}
                        accessory={entry.accessory}
                        winEffect={entry.winEffect}
                        size="sm"
                      />
                      <span className="mt-1.5 w-full truncate text-center font-display text-[10px] font-extrabold text-white">
                        {entry.name}
                      </span>
                      <span
                        className="text-[9px] font-extrabold uppercase tracking-wider"
                        style={{ color: rm.colorHex }}
                      >
                        {rm.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="mt-6 flex min-h-[44px] items-center gap-2 rounded-2xl bg-white/12 px-6 font-display text-xs font-extrabold tracking-wider text-white ring-1 ring-white/25 transition hover:bg-white/22 active:scale-95"
          >
            <FastForward className="h-4 w-4" />
            Skip to Reward
          </button>
        </div>
      )}

      {/* ============== STAGE 3: GUARANTEED REWARD REVEAL ============== */}
      {phase === 'reveal' && (
        <>
          {/* Mythic / Celestial Cinema Letterbox Bars */}
          {hasCutscene && (
            <>
              <div className="animate-letterbox-top pointer-events-none absolute inset-x-0 top-0 z-30 h-9 bg-black sm:h-12" />
              <div className="animate-letterbox-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 h-9 bg-black sm:h-12" />
            </>
          )}

          {/* Burst Flash */}
          {(isEpic || hasCutscene) && (
            <div
              aria-hidden="true"
              className="animate-cutscene-flash pointer-events-none absolute inset-0 z-20"
              style={{
                background: isCelestial
                  ? 'radial-gradient(circle, #ffffff 0%, #fde047 35%, #38bdf8 70%, transparent 100%)'
                  : isMythic
                    ? 'radial-gradient(circle, #fef08a 0%, #fb923c 45%, transparent 100%)'
                    : 'radial-gradient(circle, #e879f9 0%, #7c3aed 40%, transparent 100%)',
              }}
            />
          )}

          {/* Sunburst Rays */}
          {!isEpic && !hasCutscene && <Sunburst color={meta.colorHex} opacity={0.18} size={460} />}
          {isEpic && <Sunburst color={meta.colorHex} opacity={0.3} size={560} />}
          {isMythic && <Sunburst color="#fb923c" opacity={0.44} size={700} />}
          {isCelestial && (
            <>
              <Sunburst color="#fde047" opacity={0.44} size={800} />
              <Sunburst color="#38bdf8" reverse opacity={0.36} size={660} />
              <Sunburst color="#e879f9" opacity={0.3} size={560} />
            </>
          )}

          {/* Expanding Shockwave Rings & Particles */}
          <BurstParticles color={meta.colorHex} count={isCelestial ? 26 : isMythic ? 20 : 12} />
          {(isEpic || hasCutscene) && (
            <div
              aria-hidden="true"
              className="animate-shock-ring pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 rounded-full border-4"
              style={{ borderColor: meta.colorHex }}
            />
          )}
          {isMythic && (
            <div className="animate-shock-ring-loop pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 rounded-full border-2 border-orange-400" />
          )}
          {isCelestial && (
            <>
              <div className="animate-shock-ring-loop pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 rounded-full border-4 border-cyan-300" />
              <div
                className="animate-shock-ring-loop pointer-events-none absolute left-1/2 top-1/2 h-52 w-52 rounded-full border-4 border-fuchsia-400"
                style={{ animationDelay: '0.75s' }}
              />
            </>
          )}

          {/* Main Reveal Card */}
          <div
            className={`relative z-30 flex w-full max-w-md flex-col items-center rounded-[32px] p-6 text-center ring-2 sm:p-8 ${
              hasCutscene ? 'animate-cutscene-zoom' : 'animate-reveal-pop'
            }`}
            style={{
              backgroundColor: isCelestial ? 'rgba(15, 10, 42, 0.92)' : meta.bgHex,
              borderColor: meta.colorHex,
              boxShadow: isCelestial
                ? '0 0 70px rgba(253, 224, 71, 0.55), 0 0 110px rgba(56, 189, 248, 0.35)'
                : isMythic
                  ? '0 0 58px rgba(251, 146, 60, 0.55)'
                  : isEpic
                    ? `0 0 42px ${meta.glowHex}`
                    : '0 24px 60px rgba(0, 0, 0, 0.65)',
            }}
          >
            <div
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1 font-display text-[11px] font-extrabold uppercase tracking-[0.2em] ring-1"
              style={{
                color: meta.colorHex,
                backgroundColor: 'rgba(2, 6, 23, 0.78)',
                borderColor: meta.colorHex,
              }}
            >
              {(isEpic || hasCutscene) && <Sparkles className="h-3.5 w-3.5" />}
              {isCelestial ? 'CELESTIAL DROP' : isMythic ? 'MYTHIC DROP' : `${meta.label} DROP`}
            </div>

            <div
              className={`mt-5 rounded-3xl bg-slate-950/78 p-3 ring-2 ${
                isCelestial || isMythic ? 'animate-crate-float' : ''
              }`}
              style={{
                borderColor: meta.colorHex,
                boxShadow: `0 0 38px ${meta.glowHex}`,
              }}
            >
              <CosmeticArt
                kind={result.kind}
                accessory={result.accessory}
                winEffect={result.winEffect}
                size="lg"
              />
            </div>

            <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/75">
              {result.subtitle}
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white sm:text-4xl">
              {result.name}
            </h2>

            <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-slate-950/65 px-3 py-1.5 text-xs font-extrabold text-emerald-300 ring-1 ring-emerald-400/35">
              <Check className="h-3.5 w-3.5" />
              {result.duplicateRefund && result.duplicateRefund > 0
                ? `Already owned · Refunded +${result.duplicateRefund} coins`
                : 'Added to Inventory & Equipped'}
            </div>

            <div className="mt-6 flex w-full flex-wrap items-center justify-center gap-2.5">
              {result.kind === 'win-effect' && result.winEffect && onPreviewWinEffect && (
                <button
                  type="button"
                  onClick={() => onPreviewWinEffect(result.winEffect!.id)}
                  className="min-h-[46px] rounded-2xl bg-white/15 px-4 font-display text-xs font-extrabold text-white ring-1 ring-white/25 transition hover:bg-white/25 active:scale-95"
                >
                  Preview FX
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAgain}
                className="flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-white px-5 font-display text-xs font-extrabold text-slate-950 transition hover:bg-slate-200 active:scale-95"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Open Again
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-emerald-400 px-6 font-display text-xs font-extrabold text-slate-950 transition hover:bg-emerald-300 active:scale-95"
              >
                <X className="h-3.5 w-3.5" />
                Continue
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );

  // Render at document.body so NO modal transform/overflow-hidden ancestor can ever clip it!
  return createPortal(overlay, document.body);
};
