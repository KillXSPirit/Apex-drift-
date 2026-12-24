import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Zap } from 'lucide-react';
import { SHOP_ART } from './CosmeticArt';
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

    const customArt =
      ability.id === 'sovereign-overdrive'
        ? SHOP_ART.abilityOwner
        : ability.id === 'phantom-eclipse'
          ? SHOP_ART.abilitySecret
          : null;

    useImperativeHandle(ref, () => ({
      updateTelemetry: (t: TelemetryFrame) => {
        const c = cacheRef.current;
        const pct = Math.round(t.abilityReadyPct * 100);
        const op = t.abilityActive ? '0.92' : t.abilityReadyPct >= 1 ? '0.78' : '0.32';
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
          btnRef.current.style.opacity = ready ? '1' : '0.74';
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
        className="pointer-events-auto relative flex h-[66px] w-[54px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 bg-slate-950/90 text-white shadow-xl transition-transform active:scale-95 sm:h-[86px] sm:w-[78px]"
        style={{
          borderColor: ability.colorHex,
          boxShadow: customArt ? `0 0 20px ${ability.colorHex}55` : undefined,
        }}
      >
        {customArt && (
          <img
            src={customArt}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
          />
        )}
        <div
          ref={fillRef}
          className="pointer-events-none absolute inset-x-0 bottom-0"
          style={{
            height: '100%',
            backgroundColor: ability.colorHex,
            opacity: 0.34,
            mixBlendMode: customArt ? 'screen' : 'normal',
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/20" />
        {!customArt && (
          <Zap
            className="relative z-10 h-4 w-4 sm:h-5 sm:w-5"
            style={{ color: '#fff' }}
          />
        )}
        <span
          ref={labelRef}
          className={`relative z-10 font-display tabular-nums text-[9px] font-extrabold tracking-wide text-white sm:text-[11px] ${
            customArt ? 'mt-auto pb-1.5' : 'mt-0.5 sm:mt-1'
          }`}
          style={{ textShadow: '0 1px 8px rgba(15,23,42,0.95)' }}
        >
          {ability.shortLabel}
        </span>
      </button>
    );
  },
);

AbilityButton.displayName = 'AbilityButton';
