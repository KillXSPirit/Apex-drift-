import { forwardRef, useImperativeHandle, useRef } from 'react';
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

const RING_R = 40;
const RING_CIRC = 2 * Math.PI * RING_R;

function resolveAbilityArt(abilityId: string): string {
  switch (abilityId) {
    case 'sovereign-overdrive':
    case 'royal-judgment':
      return SHOP_ART.abilityOwner;
    case 'phantom-eclipse':
      return SHOP_ART.abilitySecret;
    case 'torque-shove':
    case 'bumper-guard':
    case 'surge-pulse':
    case 'apex-nova':
      return SHOP_ART.abilityImpact;
    case 'star-blink':
    case 'micro-slip':
    case 'warp-surge':
    case 'time-slip':
      return SHOP_ART.abilityPhase;
    case 'volt-regen':
    case 'magnet-pull':
      return SHOP_ART.abilityEnergy;
    case 'quick-kick':
    case 'drs-flap':
    case 'slipstream':
    case 'thermal-hop':
    default:
      return SHOP_ART.abilityKinetic;
  }
}

export const AbilityButton = forwardRef<AbilityButtonHandle, AbilityButtonProps>(
  ({ ability, onActivate }, ref) => {
    const ringRef = useRef<SVGCircleElement | null>(null);
    const fillRef = useRef<HTMLDivElement | null>(null);
    const labelRef = useRef<HTMLSpanElement | null>(null);
    const subRef = useRef<HTMLSpanElement | null>(null);
    const btnRef = useRef<HTMLButtonElement | null>(null);
    const readyPulseRef = useRef<HTMLDivElement | null>(null);
    const artRef = useRef<HTMLImageElement | null>(null);
    const sweepRef = useRef<HTMLDivElement | null>(null);
    const cacheRef = useRef({
      pct: -1,
      label: '',
      sub: '',
      ready: false,
      active: false,
    });

    const artSrc = resolveAbilityArt(ability.id);

    useImperativeHandle(ref, () => ({
      updateTelemetry: (t: TelemetryFrame) => {
        const c = cacheRef.current;
        const pct = Math.round(Math.max(0, Math.min(1, t.abilityReadyPct)) * 100);

        if (ringRef.current && pct !== c.pct) {
          c.pct = pct;
          ringRef.current.style.strokeDashoffset = (RING_CIRC * (1 - pct / 100)).toFixed(1);
          if (sweepRef.current) {
            const deg = Math.round((pct / 100) * 360);
            sweepRef.current.style.background =
              pct >= 100
                ? 'transparent'
                : `conic-gradient(transparent 0deg ${deg}deg, rgba(2,6,23,0.72) ${deg}deg 360deg)`;
          }
        }

        const ready = pct >= 100 || t.abilityActive;

        const label = t.abilityActive
          ? 'LIVE'
          : pct >= 100
            ? ability.shortLabel
            : `${t.abilityCooldownSec}s`;
        if (labelRef.current && label !== c.label) {
          c.label = label;
          labelRef.current.textContent = label;
          labelRef.current.style.fontSize = t.abilityActive ? '' : pct < 100 ? '15px' : '';
        }

        const sub = t.abilityActive ? 'ACTIVE' : pct >= 100 ? 'READY' : 'CHARGE';
        if (subRef.current && sub !== c.sub) {
          c.sub = sub;
          subRef.current.textContent = sub;
          subRef.current.style.color = t.abilityActive
            ? '#fde047'
            : pct >= 100
              ? ability.colorHex
              : '#cbd5e1';
        }

        if (btnRef.current && (ready !== c.ready || t.abilityActive !== c.active)) {
          c.ready = ready;
          c.active = t.abilityActive;
          if (fillRef.current) {
            fillRef.current.style.opacity = t.abilityActive ? '0.68' : ready ? '0.32' : '0.08';
          }
          if (artRef.current) {
            artRef.current.style.filter = t.abilityActive
              ? 'brightness(1.22) saturate(1.25)'
              : ready
                ? 'brightness(1.06) saturate(1.12)'
                : 'brightness(0.55) saturate(0.5)';
          }
          btnRef.current.style.boxShadow = t.abilityActive
            ? `0 0 34px ${ability.colorHex}, 0 0 12px rgba(255,255,255,0.55), inset 0 0 18px ${ability.colorHex}66`
            : ready
              ? `0 0 24px ${ability.colorHex}88, 0 10px 22px rgba(2,6,23,0.85)`
              : '0 8px 20px rgba(2,6,23,0.82)';
          if (readyPulseRef.current) {
            readyPulseRef.current.style.opacity = ready ? '1' : '0';
          }
        }
      },
    }));

    return (
      <div className="relative flex h-[80px] w-[80px] shrink-0 items-center justify-center sm:h-[98px] sm:w-[98px]">
        {/* Expanding ready shockwave halo */}
        <div
          ref={readyPulseRef}
          aria-hidden="true"
          className="animate-shock-ring-loop pointer-events-none absolute left-1/2 top-1/2 h-[72px] w-[72px] rounded-full opacity-0 sm:h-[88px] sm:w-[88px]"
          style={{
            border: `2px solid ${ability.colorHex}`,
            boxShadow: `0 0 14px ${ability.colorHex}`,
          }}
        />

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
          className="pointer-events-auto relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-slate-700 via-slate-900 to-slate-950 p-[3px] text-white shadow-xl transition-transform duration-100 active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          style={{
            boxShadow: `0 0 24px ${ability.colorHex}77, 0 10px 22px rgba(2,6,23,0.85)`,
          }}
        >
          {/* Inner machined dark bezel & bespoke generated emblem artwork */}
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-950">
            <img
              ref={artRef}
              src={artSrc}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full scale-[1.06] object-cover transition-[filter] duration-150"
            />

            {/* Radial cooldown shade overlay */}
            <div
              ref={sweepRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full"
            />

            {/* Centered crisp readability vignette */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(2,6,23,0.74)_0%,rgba(2,6,23,0.34)_52%,rgba(2,6,23,0.72)_100%)]"
            />

            {/* Live energy tint overlay */}
            <div
              ref={fillRef}
              className="pointer-events-none absolute inset-0 rounded-full opacity-30 mix-blend-screen transition-opacity duration-150"
              style={{
                background: `radial-gradient(circle at 50% 42%, ${ability.colorHex}, transparent 74%)`,
              }}
            />

            {/* Top glossy glass crescent highlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-2 top-1 h-1/3 rounded-full bg-gradient-to-b from-white/25 to-transparent"
            />

            {/* Centered Ability Text */}
            <div className="relative z-10 flex flex-col items-center justify-center px-1 text-center">
              <span
                ref={labelRef}
                className="font-display tabular-nums text-[10px] font-extrabold leading-none tracking-wide text-white sm:text-[12px]"
                style={{ textShadow: '0 2px 10px rgba(2,6,23,1), 0 0 6px rgba(2,6,23,0.95)' }}
              >
                {ability.shortLabel}
              </span>
              <span
                ref={subRef}
                className="mt-1 font-display text-[7px] font-extrabold leading-none tracking-[0.18em] sm:text-[8px]"
                style={{ color: ability.colorHex, textShadow: '0 1px 8px rgba(2,6,23,1)' }}
              >
                READY
              </span>
              <span className="mt-0.5 hidden rounded bg-slate-950/75 px-1.5 py-px font-display text-[7px] font-bold leading-none text-white/90 ring-1 ring-white/20 sm:inline-block">
                E
              </span>
            </div>
          </div>

          {/* Segmented precision outer SVG charge ring */}
          <svg
            viewBox="0 0 92 92"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
          >
            <circle
              cx="46"
              cy="46"
              r={RING_R}
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="4"
            />
            {/* Tick marks along outer ring */}
            <circle
              cx="46"
              cy="46"
              r={RING_R + 3.2}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.2"
              strokeDasharray="1.5 14.2"
            />
            <circle
              ref={ringRef}
              cx="46"
              cy="46"
              r={RING_R}
              fill="none"
              stroke={ability.colorHex}
              strokeWidth="4.2"
              strokeDasharray={RING_CIRC.toFixed(1)}
              strokeDashoffset="0"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    );
  },
);

AbilityButton.displayName = 'AbilityButton';
