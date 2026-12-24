import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Zap } from 'lucide-react';
import { haptics } from '../game/haptics';
import { SHOP_ART } from './CosmeticArt';
import { CarAbilitySpec, TelemetryFrame } from '../game/types';

export interface AbilityButtonHandle {
  updateTelemetry: (t: TelemetryFrame) => void;
}

interface AbilityButtonProps {
  ability: CarAbilitySpec;
  onActivate: () => void;
}

const RING_R = 39;
const RING_CIRC = 2 * Math.PI * RING_R;

export const AbilityButton = forwardRef<AbilityButtonHandle, AbilityButtonProps>(
  ({ ability, onActivate }, ref) => {
    const ringRef = useRef<SVGCircleElement | null>(null);
    const fillRef = useRef<HTMLDivElement | null>(null);
    const labelRef = useRef<HTMLSpanElement | null>(null);
    const subRef = useRef<HTMLSpanElement | null>(null);
    const btnRef = useRef<HTMLButtonElement | null>(null);
    const readyHaloRef = useRef<HTMLDivElement | null>(null);
    const cacheRef = useRef({ pct: -1, op: '', label: '', sub: '', ready: false, active: false });

    const customArt =
      ability.id === 'sovereign-overdrive' || ability.id === 'royal-judgment'
        ? SHOP_ART.abilityOwner
        : ability.id === 'phantom-eclipse'
          ? SHOP_ART.abilitySecret
          : null;

    useImperativeHandle(ref, () => ({
      updateTelemetry: (t: TelemetryFrame) => {
        const c = cacheRef.current;
        const pct = Math.round(Math.max(0, Math.min(1, t.abilityReadyPct)) * 100);
        const op = t.abilityActive ? '0.92' : pct >= 100 ? '0.52' : '0.22';

        if (ringRef.current && pct !== c.pct) {
          c.pct = pct;
          ringRef.current.style.strokeDashoffset = (RING_CIRC * (1 - pct / 100)).toFixed(1);
        }
        if (fillRef.current && op !== c.op) {
          c.op = op;
          fillRef.current.style.opacity = op;
        }

        const label = t.abilityActive
          ? 'LIVE'
          : pct >= 100
            ? ability.shortLabel
            : `${t.abilityCooldownSec}s`;
        if (labelRef.current && label !== c.label) {
          c.label = label;
          labelRef.current.textContent = label;
        }

        const sub = t.abilityActive ? 'ACTIVE' : pct >= 100 ? 'READY' : 'CHARGE';
        if (subRef.current && sub !== c.sub) {
          c.sub = sub;
          subRef.current.textContent = sub;
          subRef.current.style.color = t.abilityActive ? '#fde047' : pct >= 100 ? ability.colorHex : '#94a3b8';
        }

        const ready = pct >= 100 || t.abilityActive;
        if (btnRef.current && (ready !== c.ready || t.abilityActive !== c.active)) {
          c.ready = ready;
          c.active = t.abilityActive;
          btnRef.current.style.opacity = ready ? '1' : '0.82';
          btnRef.current.style.boxShadow = t.abilityActive
            ? `0 0 30px ${ability.colorHex}, inset 0 0 18px ${ability.colorHex}55`
            : ready
              ? `0 0 22px ${ability.colorHex}80`
              : '0 8px 20px rgba(2,6,23,0.75)';
          if (readyHaloRef.current) {
            readyHaloRef.current.style.opacity = ready ? '1' : '0';
          }
        }
      },
    }));

    return (
      <button
        ref={btnRef}
        type="button"
        aria-label={`Activate ${ability.name}`}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          haptics.trigger('tap');
          onActivate();
        }}
        className="pointer-events-auto relative flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-full bg-slate-950/92 text-white shadow-xl transition-transform active:scale-95 sm:h-[92px] sm:w-[92px]"
        style={{
          boxShadow: `0 0 22px ${ability.colorHex}66`,
        }}
      >
        {customArt && (
          <>
            <img
              src={customArt}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-1.5 rounded-full object-cover opacity-85"
            />
            {/* Centered contrast vignette so ability text reads crisply */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-1.5 rounded-full bg-[radial-gradient(circle,rgba(2,6,23,0.72)_15%,rgba(2,6,23,0.38)_75%,rgba(2,6,23,0.78)_100%)]"
            />
          </>
        )}

        {/* Inner plasma fill */}
        <div
          ref={fillRef}
          className="pointer-events-none absolute inset-1.5 rounded-full"
          style={{
            background: `radial-gradient(circle at 50% 44%, ${ability.colorHex}, rgba(2,6,23,0.92) 78%)`,
            opacity: 0.45,
            mixBlendMode: customArt ? 'screen' : 'normal',
          }}
        />

        {/* Ready aura border */}
        <div
          ref={readyHaloRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-1 rounded-full ring-1 transition-opacity duration-200"
          style={{ borderColor: ability.colorHex }}
        />

        {/* Circular SVG plasma charge ring */}
        <svg viewBox="0 0 88 88" className="pointer-events-none absolute inset-0 h-full w-full -rotate-90">
          <circle
            cx="44"
            cy="44"
            r={RING_R}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="4.5"
          />
          <circle
            ref={ringRef}
            cx="44"
            cy="44"
            r={RING_R}
            fill="none"
            stroke={ability.colorHex}
            strokeWidth="4.5"
            strokeDasharray={RING_CIRC.toFixed(1)}
            strokeDashoffset="0"
            strokeLinecap="round"
          />
        </svg>

        {/* Centered Ability Content */}
        <div className="relative z-10 flex flex-col items-center justify-center px-1 text-center">
          {!customArt && (
            <Zap
              className="mb-0.5 h-4 w-4 sm:h-5 sm:w-5"
              style={{ color: '#fff', filter: `drop-shadow(0 0 6px ${ability.colorHex})` }}
            />
          )}
          <span
            ref={labelRef}
            className="font-display tabular-nums text-[10px] font-extrabold leading-none tracking-wide text-white sm:text-xs"
            style={{ textShadow: '0 2px 8px rgba(2,6,23,0.98)' }}
          >
            {ability.shortLabel}
          </span>
          <span
            ref={subRef}
            className="mt-0.5 font-display text-[7px] font-extrabold leading-none tracking-[0.16em] sm:text-[8px]"
            style={{ color: ability.colorHex, textShadow: '0 1px 6px rgba(2,6,23,0.98)' }}
          >
            READY
          </span>
          <span className="mt-0.5 hidden rounded bg-white/14 px-1 py-px font-display text-[7px] font-bold leading-none text-white/80 sm:inline-block">
            E
          </span>
        </div>
      </button>
    );
  },
);

AbilityButton.displayName = 'AbilityButton';
