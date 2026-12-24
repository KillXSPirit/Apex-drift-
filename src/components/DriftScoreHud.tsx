import { forwardRef, useImperativeHandle, useRef } from 'react';
import { TelemetryFrame } from '../game/types';

export interface DriftScoreHandle {
  updateTelemetry: (t: TelemetryFrame) => void;
}

const TIER_COLORS: readonly string[] = [
  '#e2e8f0', // 0 neutral
  '#38bdf8', // 1 cyan
  '#fbbf24', // 2 amber
  '#f472b6', // 3 hyper magenta
];

const TIER_GLOWS: readonly string[] = [
  'none',
  '0 0 18px rgba(56, 189, 248, 0.5)',
  '0 0 22px rgba(251, 191, 36, 0.55)',
  '0 0 26px rgba(244, 114, 182, 0.65)',
];

/**
 * Zero-re-render live drift scoring HUD updated directly from the 60-120fps telemetry stream.
 * Renders cleanly below the lap bar only while actively scoring/holding a drift chain.
 */
export const DriftScoreHud = forwardRef<DriftScoreHandle>(function DriftScoreHud(_, ref) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scoreRef = useRef<HTMLSpanElement | null>(null);
  const multRef = useRef<HTMLSpanElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const bonusRef = useRef<HTMLSpanElement | null>(null);
  const bestRef = useRef<HTMLSpanElement | null>(null);
  const handbrakeRef = useRef<HTMLSpanElement | null>(null);
  const angleRef = useRef<HTMLSpanElement | null>(null);

  const lastScoreRef = useRef(0);
  const lastMultRef = useRef(1);
  const lastVisibleRef = useRef(false);
  const lastBestRef = useRef(-1);

  useImperativeHandle(ref, () => ({
    updateTelemetry(t: TelemetryFrame) {
      const root = rootRef.current;
      if (!root) return;

      const visible = t.liveDriftScore > 0 || t.handbrakeActive;
      if (visible !== lastVisibleRef.current) {
        lastVisibleRef.current = visible;
        root.style.opacity = visible ? '1' : '0';
        root.style.transform = visible ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, -10px, 0) scale(0.94)';
      }

      if (!visible) return;

      const score = Math.floor(t.liveDriftScore);
      if (score !== lastScoreRef.current && scoreRef.current) {
        lastScoreRef.current = score;
        scoreRef.current.textContent = `+${score.toLocaleString()}`;
        scoreRef.current.style.color = TIER_COLORS[t.driftTier] ?? '#ffffff';
        scoreRef.current.style.textShadow = TIER_GLOWS[t.driftTier] ?? 'none';
      }

      if (multRef.current) {
        const mult = Math.max(1, Math.floor(t.driftMultiplier));
        multRef.current.textContent = `×${mult}`;
        if (mult !== lastMultRef.current) {
          lastMultRef.current = mult;
          multRef.current.animate?.(
            [
              { transform: 'scale(1.38)' },
              { transform: 'scale(1)' },
            ],
            { duration: 210, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          );
        }
        multRef.current.style.color = mult >= 5 ? '#fde047' : mult >= 3 ? '#f472b6' : '#38bdf8';
      }

      if (labelRef.current) {
        const label = t.driftLabel || (t.driftTier >= 3 ? 'HYPER DRIFT' : t.driftTier === 2 ? 'SUPER SLIDE' : 'DRIFT');
        if (labelRef.current.textContent !== label) {
          labelRef.current.textContent = label;
        }
        labelRef.current.style.color = TIER_COLORS[t.driftTier] ?? '#38bdf8';
      }

      if (angleRef.current) {
        const deg = Math.round(Math.abs(t.driftAngleDeg));
        angleRef.current.textContent = deg >= 6 ? `${deg}°` : '';
      }

      if (bonusRef.current) {
        const tag = t.driftBonusTag;
        if (tag) {
          if (bonusRef.current.textContent !== tag) bonusRef.current.textContent = tag;
          bonusRef.current.style.opacity = '1';
        } else {
          bonusRef.current.style.opacity = '0';
        }
      }

      if (handbrakeRef.current) {
        handbrakeRef.current.style.opacity = t.handbrakeActive ? '1' : '0';
      }

      if (bestRef.current && t.bestDriftScore !== lastBestRef.current) {
        lastBestRef.current = t.bestDriftScore;
        bestRef.current.textContent =
          t.bestDriftScore > 0 ? `BEST ${Math.floor(t.bestDriftScore).toLocaleString()}` : '';
      }
    },
  }));

  return (
    <div
      ref={rootRef}
      aria-live="off"
      className="safe-top pointer-events-none fixed inset-x-0 top-[56px] z-20 flex flex-col items-center gap-1 opacity-0 transition-[opacity,transform] duration-150 will-change-transform sm:top-[70px]"
      style={{ transform: 'translate3d(0, -10px, 0) scale(0.94)' }}
    >
      <div className="flex items-center gap-2 rounded-2xl bg-slate-950/82 px-3.5 py-1.5 ring-1 ring-white/15 shadow-xl">
        <span
          ref={labelRef}
          className="font-display text-[10px] font-extrabold uppercase tracking-[0.14em] text-sky-300"
        >
          DRIFT
        </span>
        <span
          ref={scoreRef}
          className="font-display tabular-nums text-xl font-extrabold leading-none text-white sm:text-2xl"
        >
          +0
        </span>
        <span
          ref={multRef}
          className="rounded-lg bg-white/10 px-1.5 py-0.5 font-display tabular-nums text-xs font-extrabold leading-none text-sky-300"
        >
          ×1
        </span>
        <span
          ref={angleRef}
          className="font-display tabular-nums text-[10px] font-bold text-slate-300"
        />
      </div>

      <div className="flex items-center gap-2">
        <span
          ref={bonusRef}
          className="rounded-lg bg-amber-400/20 px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-amber-200 opacity-0 ring-1 ring-amber-400/45 transition-opacity duration-150"
        />
        <span
          ref={handbrakeRef}
          className="rounded-lg bg-rose-500/25 px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-rose-200 opacity-0 ring-1 ring-rose-400/50 transition-opacity duration-100"
        >
          E-BRAKE
        </span>
        <span
          ref={bestRef}
          className="font-display tabular-nums text-[10px] font-bold tracking-wider text-white/75"
          style={{ textShadow: '0 1px 6px rgba(15,23,42,0.85)' }}
        />
      </div>
    </div>
  );
});
