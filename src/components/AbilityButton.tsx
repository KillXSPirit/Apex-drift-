import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Zap } from 'lucide-react';
import { CarAbilitySpec, TelemetryFrame } from '../game/types';

export interface AbilityButtonHandle {
  updateTelemetry: (t: TelemetryFrame) => void;
}

interface AbilityButtonProps {
  ability: CarAbilitySpec;
  onActivate: () => void;
}

export const AbilityButton = forwardRef<AbilityButtonHandle, AbilityButtonProps>(
  ({ ability, onActivate }, ref) => {
    const fillRef = useRef<HTMLDivElement | null>(null);
    const labelRef = useRef<HTMLSpanElement | null>(null);
    const btnRef = useRef<HTMLButtonElement | null>(null);
    const cacheRef = useRef({ pct: -1, op: '', label: '', ready: false });

    useImperativeHandle(ref, () => ({
      updateTelemetry: (t: TelemetryFrame) => {
        const c = cacheRef.current;
        const pct = Math.round(t.abilityReadyPct * 100);
        const op = t.abilityActive ? '0.95' : t.abilityReadyPct >= 1 ? '0.88' : '0.36';
        if (fillRef.current && (pct !== c.pct || op !== c.op)) {
          if (pct !== c.pct) {
            c.pct = pct;
            fillRef.current.style.height = `${pct}%`;
          }
          if (op !== c.op) {
            c.op = op;
            fillRef.current.style.opacity = op;
          }
        }
        const label = t.abilityActive
          ? 'LIVE'
          : t.abilityReadyPct >= 1
            ? ability.shortLabel
            : `${t.abilityCooldownSec}s`;
        if (labelRef.current && label !== c.label) {
          c.label = label;
          labelRef.current.textContent = label;
        }
        const ready = t.abilityReadyPct >= 1 || t.abilityActive;
        if (btnRef.current && ready !== c.ready) {
          c.ready = ready;
          btnRef.current.style.opacity = ready ? '1' : '0.72';
          btnRef.current.style.borderColor = ready ? ability.colorHex : 'rgba(255,255,255,0.18)';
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
          onActivate();
        }}
        className="pointer-events-auto relative flex h-[64px] w-[50px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 bg-slate-950/88 text-white shadow-xl transition-transform active:scale-95 sm:h-[82px] sm:w-[74px]"
        style={{ borderColor: ability.colorHex }}
      >
        <div
          ref={fillRef}
          className="pointer-events-none absolute inset-x-0 bottom-0"
          style={{ height: '100%', backgroundColor: ability.colorHex, opacity: 0.36 }}
        />
        <Zap
          className="relative z-10 h-4 w-4 sm:h-5 sm:w-5"
          style={{ color: '#fff' }}
        />
        <span
          ref={labelRef}
          className="relative z-10 mt-0.5 font-display tabular-nums text-[9px] font-extrabold tracking-wide text-white sm:mt-1 sm:text-[11px]"
          style={{ textShadow: '0 1px 6px rgba(15,23,42,0.9)' }}
        >
          {ability.shortLabel}
        </span>
      </button>
    );
  },
);

AbilityButton.displayName = 'AbilityButton';
