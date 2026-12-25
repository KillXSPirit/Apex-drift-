import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { haptics } from '../game/haptics';
import { AutoCenterSpeed, CarId, SteerSensitivity, TelemetryFrame } from '../game/types';

export interface SteeringWheelHandle {
  updateTelemetry: (t: TelemetryFrame) => void;
}

interface SteeringWheelControlProps {
  carId: CarId;
  sensitivity?: SteerSensitivity;
  autoCenter?: AutoCenterSpeed;
  onSteerChange: (value: number) => void;
}

interface WheelTheme {
  label: string;
  rimOuter: string;
  rimInner: string;
  rimStitch: string;
  spokeLight: string;
  spokeDark: string;
  accent: string;
  accentSoft: string;
  hubBg: string;
  badgeText: string;
  style: 'classic' | 'yoke' | 'f1' | 'hex' | 'offroad' | 'monarch' | 'wood';
  hasLeds?: boolean;
}

function getWheelTheme(carId: CarId): WheelTheme {
  switch (carId) {
    case 'muscle-charger':
      return {
        label: 'V8',
        rimOuter: '#78350f',
        rimInner: '#b45309',
        rimStitch: '#fde68a',
        spokeLight: '#f1f5f9',
        spokeDark: '#94a3b8',
        accent: '#fbbf24',
        accentSoft: '#fde68a',
        hubBg: '#1c1917',
        badgeText: 'V8',
        style: 'wood',
      };
    case 'cyber-electric':
      return {
        label: 'EV',
        rimOuter: '#0f172a',
        rimInner: '#1e293b',
        rimStitch: '#22d3ee',
        spokeLight: '#334155',
        spokeDark: '#0f172a',
        accent: '#22d3ee',
        accentSoft: '#a5f3fc',
        hubBg: '#082f49',
        badgeText: 'EV',
        style: 'yoke',
        hasLeds: true,
      };
    case 'delivery-pickup':
      return {
        label: '4×4',
        rimOuter: '#18181b',
        rimInner: '#27272a',
        rimStitch: '#4ade80',
        spokeLight: '#52525b',
        spokeDark: '#27272a',
        accent: '#4ade80',
        accentSoft: '#bbf7d0',
        hubBg: '#09090b',
        badgeText: '4×4',
        style: 'offroad',
      };
    case 'apex-formula':
      return {
        label: 'DRS',
        rimOuter: '#0f172a',
        rimInner: '#1e293b',
        rimStitch: '#fb7185',
        spokeLight: '#334155',
        spokeDark: '#0f172a',
        accent: '#fb7185',
        accentSoft: '#fde047',
        hubBg: '#020617',
        badgeText: 'DRS',
        style: 'f1',
        hasLeds: true,
      };
    case 'starlight-gt':
      return {
        label: 'GT',
        rimOuter: '#1e1b4b',
        rimInner: '#3b0764',
        rimStitch: '#facc15',
        spokeLight: '#fde047',
        spokeDark: '#a855f7',
        accent: '#c084fc',
        accentSoft: '#fde047',
        hubBg: '#1e1b4b',
        badgeText: 'GT',
        style: 'classic',
        hasLeds: true,
      };
    case 'phantom-drift':
      return {
        label: 'STEALTH',
        rimOuter: '#042f2e',
        rimInner: '#134e4a',
        rimStitch: '#2dd4bf',
        spokeLight: '#5eead4',
        spokeDark: '#0f766e',
        accent: '#2dd4bf',
        accentSoft: '#ccfbf1',
        hubBg: '#042f2e',
        badgeText: 'GHOST',
        style: 'hex',
      };
    case 'magma-buggy':
      return {
        label: 'MAGMA',
        rimOuter: '#1c1917',
        rimInner: '#292524',
        rimStitch: '#fb923c',
        spokeLight: '#78716c',
        spokeDark: '#292524',
        accent: '#fb923c',
        accentSoft: '#fed7aa',
        hubBg: '#0c0a09',
        badgeText: 'MAGMA',
        style: 'offroad',
      };
    case 'aurora-valkyrie':
      return {
        label: 'AERO',
        rimOuter: '#0f172a',
        rimInner: '#1e293b',
        rimStitch: '#38bdf8',
        spokeLight: '#e2e8f0',
        spokeDark: '#475569',
        accent: '#38bdf8',
        accentSoft: '#e0f2fe',
        hubBg: '#082f49',
        badgeText: 'AERO',
        style: 'f1',
        hasLeds: true,
      };
    case 'solaris-ronin':
      return {
        label: 'RONIN',
        rimOuter: '#2d0a0a',
        rimInner: '#450a0a',
        rimStitch: '#facc15',
        spokeLight: '#fde047',
        spokeDark: '#991b1b',
        accent: '#f59e0b',
        accentSoft: '#fef08a',
        hubBg: '#18181b',
        badgeText: 'RONIN',
        style: 'classic',
      };
    case 'celestial-apex':
      return {
        label: 'APEX',
        rimOuter: '#0f172a',
        rimInner: '#1e3a8a',
        rimStitch: '#fde047',
        spokeLight: '#fde047',
        spokeDark: '#3b82f6',
        accent: '#fde047',
        accentSoft: '#fef9c3',
        hubBg: '#172554',
        badgeText: 'APEX',
        style: 'classic',
        hasLeds: true,
      };
    case 'nebula-phantom':
      return {
        label: 'NEBULA',
        rimOuter: '#2e1065',
        rimInner: '#4c1d95',
        rimStitch: '#e879f9',
        spokeLight: '#f0abfc',
        spokeDark: '#7e22ce',
        accent: '#e879f9',
        accentSoft: '#fae8ff',
        hubBg: '#1e0a3c',
        badgeText: 'NEBULA',
        style: 'hex',
        hasLeds: true,
      };
    case 'chrono-hyperion':
      return {
        label: 'CHRONO',
        rimOuter: '#0f172a',
        rimInner: '#115e59',
        rimStitch: '#fbbf24',
        spokeLight: '#fbbf24',
        spokeDark: '#0d9488',
        accent: '#2dd4bf',
        accentSoft: '#fde68a',
        hubBg: '#042f2e',
        badgeText: 'CHRONO',
        style: 'classic',
        hasLeds: true,
      };
    case 'omega-sovereign':
      return {
        label: 'OMEGA',
        rimOuter: '#0f172a',
        rimInner: '#334155',
        rimStitch: '#fde047',
        spokeLight: '#f8fafc',
        spokeDark: '#f43f5e',
        accent: '#fde047',
        accentSoft: '#fecdd3',
        hubBg: '#0f172a',
        badgeText: 'OMEGA',
        style: 'classic',
        hasLeds: true,
      };
    case 'apex-monarch':
      return {
        label: 'MONARCH',
        rimOuter: '#050811',
        rimInner: '#111827',
        rimStitch: '#fde047',
        spokeLight: '#fde047',
        spokeDark: '#b45309',
        accent: '#facc15',
        accentSoft: '#fef08a',
        hubBg: '#050811',
        badgeText: 'MONARCH',
        style: 'monarch',
        hasLeds: true,
      };
    case 'street-tuner':
    default:
      return {
        label: 'APEX',
        rimOuter: '#0f172a',
        rimInner: '#1e293b',
        rimStitch: '#f97316',
        spokeLight: '#e2e8f0',
        spokeDark: '#64748b',
        accent: '#f97316',
        accentSoft: '#fed7aa',
        hubBg: '#0f172a',
        badgeText: 'TUNER',
        style: 'classic',
      };
  }
}

const COMPASS_TICKS = Array.from({ length: 24 }, (_, i) => i * 15);
const ARC_CIRC = 2 * Math.PI * 76;

export const SteeringWheelControl = forwardRef<SteeringWheelHandle, SteeringWheelControlProps>(
  ({ carId, sensitivity = 'normal', autoCenter = 'smooth', onSteerChange }, ref) => {
    const theme = getWheelTheme(carId);
    const uid = `sw-${carId}`;

    const rootRef = useRef<HTMLDivElement | null>(null);
    const wheelRotateRef = useRef<HTMLDivElement | null>(null);
    const driftArcRef = useRef<SVGCircleElement | null>(null);
    const outerHaloRef = useRef<HTMLDivElement | null>(null);
    const statusChipRef = useRef<HTMLSpanElement | null>(null);
    const lockDotRef = useRef<HTMLDivElement | null>(null);
    const ledRefs = useRef<Array<HTMLSpanElement | null>>([]);
    const cacheRef = useRef({
      level: -1,
      mode: '',
      arcPct: -1,
      arcCol: '',
      chip: '',
      chipCol: '',
    });
    const stateRef = useRef({
      dragging: false,
      pointerId: null as number | null,
      anchorX: 0,
      centerX: 0,
      centerY: 0,
      value: 0,
      returnRaf: 0,
      hitFullLock: false,
    });

    const applyVisualRotation = (val: number) => {
      const el = wheelRotateRef.current;
      if (el) {
        const deg = val * 104;
        el.style.transform = `rotate3d(0, 0, 1, ${deg.toFixed(1)}deg)`;
      }
      if (lockDotRef.current) {
        const pct = ((val + 1) * 0.5) * 100;
        lockDotRef.current.style.transform = `rotate(${(val * 68).toFixed(1)}deg)`;
        lockDotRef.current.style.opacity = Math.abs(val) > 0.08 ? '1' : '0.45';
        lockDotRef.current.dataset.pos = String(Math.round(pct));
      }
    };

    useImperativeHandle(ref, () => ({
      updateTelemetry: (t: TelemetryFrame) => {
        const cache = cacheRef.current;

        const arcFill = t.trimBoostActive || t.trimPrimeActive
          ? 1
          : t.skyFloating
            ? t.skyFloatLift
            : t.boostActive
              ? t.boostRemaining
              : t.driftCharge;
        const arcPct = Math.round(Math.max(0, Math.min(1, arcFill)) * 100);
        const arcCol = t.phaseBlinkActive
          ? '#67e8f9'
          : t.trimPrimeActive
            ? '#fb923c'
            : t.trimBoostActive
              ? t.trimChain >= 3
                ? '#e879f9'
                : t.trimChain >= 2
                  ? '#fde047'
                  : '#22d3ee'
              : t.hyperSnapActive
                ? '#e879f9'
              : t.skyFloating
                ? t.skyFloatLift < 0.45
                  ? '#fb7185'
                  : '#38bdf8'
                : t.boostActive
                  ? '#fb923c'
                  : t.driftCharged
                    ? '#c084fc'
                    : t.driftTier === 2
                      ? '#fbbf24'
                      : t.driftTier === 1
                        ? '#38bdf8'
                        : '#64748b';

        if (driftArcRef.current && (arcPct !== cache.arcPct || arcCol !== cache.arcCol)) {
          cache.arcPct = arcPct;
          driftArcRef.current.style.strokeDashoffset = (ARC_CIRC * (1 - arcPct / 100)).toFixed(1);
          if (arcCol !== cache.arcCol) {
            cache.arcCol = arcCol;
            driftArcRef.current.style.stroke = arcCol;
            if (outerHaloRef.current) {
              outerHaloRef.current.style.boxShadow =
                arcPct >= 14
                  ? `0 0 26px ${arcCol}66, inset 0 0 18px ${arcCol}26, 0 14px 30px rgba(2,6,23,0.8)`
                  : '0 14px 30px rgba(2,6,23,0.75), inset 0 1px 0 rgba(255,255,255,0.14)';
            }
          }
        }

        // Dynamic bottom rim mode flash (TRIM ×2, SNAP, GLIDE, RELEASE!)
        const chip = t.phaseBlinkActive
          ? 'PHASE'
          : t.airThrottle === 1
            ? 'AIR +'
            : t.airThrottle === -1
              ? 'DROP'
              : t.trimPrimeActive
                ? 'SLAM READY'
                : t.trimBoostActive
                  ? t.trimChain >= 2
                    ? `TRIM ×${t.trimChain}`
                    : 'TRIM!'
                  : t.hyperSnapActive
                    ? 'SNAP!'
                    : t.skyFloating
                      ? `GLIDE ${Math.round(t.skyFloatLift * 100)}%`
                      : t.driftCharged
                        ? 'RELEASE!'
                  : t.boostActive
                    ? 'BOOST'
                    : '';
        if (statusChipRef.current && (chip !== cache.chip || arcCol !== cache.chipCol)) {
          cache.chip = chip;
          cache.chipCol = arcCol;
          statusChipRef.current.textContent = chip;
          statusChipRef.current.style.opacity = chip ? '1' : '0';
          statusChipRef.current.style.color = arcCol;
          statusChipRef.current.style.borderColor = `${arcCol}66`;
        }

        if (theme.hasLeds) {
          const level =
            t.hyperSnapActive || t.boostActive || t.trimBoostActive
              ? 7
              : Math.round(t.rpmRatio * 7);
          const mode = t.trimBoostActive
            ? 'trim'
            : t.hyperSnapActive
              ? 'snap'
              : t.boostActive
                ? 'boost'
                : 'norm';
          if (level === cache.level && mode === cache.mode) return;
          cache.level = level;
          cache.mode = mode;
          for (let i = 0; i < 7; i++) {
            const led = ledRefs.current[i];
            if (!led) continue;
            if (i < level) {
              led.style.opacity = '1';
              led.style.backgroundColor =
                mode === 'trim'
                  ? i >= 5
                    ? '#fde047'
                    : '#22d3ee'
                  : mode === 'snap'
                    ? '#e879f9'
                    : i >= 5
                      ? '#f43f5e'
                      : i >= 3
                        ? '#facc15'
                        : theme.accent;
              led.style.boxShadow = `0 0 6px ${led.style.backgroundColor}`;
            } else {
              led.style.opacity = '0.2';
              led.style.backgroundColor = '#334155';
              led.style.boxShadow = 'none';
            }
          }
        }
      },
    }));

    useEffect(() => {
      return () => {
        cancelAnimationFrame(stateRef.current.returnRaf);
      };
    }, []);

    const startAutoCenter = () => {
      const st = stateRef.current;
      cancelAnimationFrame(st.returnRaf);
      let prev = performance.now();
      const centerDecay = autoCenter === 'fast' ? 24 : autoCenter === 'gentle' ? 10 : 16;
      const step = (now: number) => {
        if (st.dragging) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - prev) * 0.001));
        prev = now;
        st.value *= Math.exp(-centerDecay * dt);
        if (Math.abs(st.value) < 0.01) {
          st.value = 0;
          applyVisualRotation(0);
          onSteerChange(0);
          return;
        }
        applyVisualRotation(st.value);
        onSteerChange(st.value);
        st.returnRaf = requestAnimationFrame(step);
      };
      st.returnRaf = requestAnimationFrame(step);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const st = stateRef.current;
      if (st.dragging) return;
      cancelAnimationFrame(st.returnRaf);

      const rect = e.currentTarget.getBoundingClientRect();
      st.dragging = true;
      st.pointerId = e.pointerId;
      st.anchorX = e.clientX;
      st.centerX = rect.left + rect.width * 0.5;
      st.centerY = rect.top + rect.height * 0.5;
      st.hitFullLock = false;
      if (rootRef.current) rootRef.current.style.transform = 'scale(0.97)';
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const st = stateRef.current;
      if (!st.dragging || e.pointerId !== st.pointerId) return;
      e.preventDefault();
      e.stopPropagation();

      const divisor = sensitivity === 'sharp' ? 40 : sensitivity === 'relaxed' ? 68 : 52;
      const dx = e.clientX - st.anchorX;
      const dy = e.clientY - st.centerY;
      let val = dx / divisor;

      const distFromCenter = Math.hypot(e.clientX - st.centerX, dy);
      if (distFromCenter > 42 && Math.abs(dy) > 20) {
        const horizRatio = (e.clientX - st.centerX) / Math.max(42, distFromCenter);
        val = val * 0.65 + horizRatio * 0.45;
      }

      const clamped = Math.max(-1, Math.min(1, val));
      if (Math.abs(clamped) >= 0.99 && !st.hitFullLock) {
        st.hitFullLock = true;
        haptics.trigger('tap');
      } else if (Math.abs(clamped) < 0.85) {
        st.hitFullLock = false;
      }
      st.value = clamped;
      applyVisualRotation(clamped);
      onSteerChange(clamped);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      const st = stateRef.current;
      if (!st.dragging || e.pointerId !== st.pointerId) return;
      e.preventDefault();
      st.dragging = false;
      st.pointerId = null;
      if (rootRef.current) rootRef.current.style.transform = 'scale(1)';
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
      startAutoCenter();
    };

    return (
      <div
        ref={rootRef}
        role="slider"
        aria-label="Steering wheel"
        aria-valuemin={-100}
        aria-valuemax={100}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="pointer-events-auto relative flex h-[118px] w-[118px] shrink-0 touch-none items-center justify-center transition-transform duration-75 sm:h-[172px] sm:w-[172px]"
      >
        {/* Stationary precision cockpit bezel */}
        <div
          ref={outerHaloRef}
          className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_25%,rgba(51,65,85,0.52),rgba(2,6,23,0.78)_72%)] ring-1 ring-white/18 transition-shadow duration-150"
          style={{ boxShadow: '0 14px 30px rgba(2,6,23,0.75), inset 0 1px 0 rgba(255,255,255,0.14)' }}
        />

        {/* Compass tick ring + live telemetry charge arc */}
        <svg
          viewBox="0 0 160 160"
          className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
        >
          <defs>
            <linearGradient id={`${uid}-bezel`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
              <stop offset="50%" stopColor="rgba(255,255,255,0.06)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.18)" />
            </linearGradient>
          </defs>
          <circle
            cx="80"
            cy="80"
            r="76"
            fill="none"
            stroke={`url(#${uid}-bezel)`}
            strokeWidth="4.2"
          />
          {COMPASS_TICKS.map((angle) => {
            const rad = (angle * Math.PI) / 180;
            const major = angle % 90 === 0;
            const r1 = major ? 69 : 71.5;
            const r2 = 74.5;
            return (
              <line
                key={angle}
                x1={80 + Math.cos(rad) * r1}
                y1={80 + Math.sin(rad) * r1}
                x2={80 + Math.cos(rad) * r2}
                y2={80 + Math.sin(rad) * r2}
                stroke={major ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.2)'}
                strokeWidth={major ? 1.8 : 1}
              />
            );
          })}
          <circle
            ref={driftArcRef}
            cx="80"
            cy="80"
            r="76"
            fill="none"
            stroke="#64748b"
            strokeWidth="4.4"
            strokeDasharray={ARC_CIRC.toFixed(1)}
            strokeDashoffset={ARC_CIRC.toFixed(1)}
            strokeLinecap="round"
          />
        </svg>

        {/* Stationary rotating angle lock needle at top arc */}
        <div
          ref={lockDotRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex justify-center transition-opacity duration-100"
          style={{ opacity: 0.45, transform: 'rotate(0deg)' }}
        >
          <span
            className="mt-[1px] h-2.5 w-1.5 rounded-full shadow"
            style={{ backgroundColor: theme.accent, boxShadow: `0 0 8px ${theme.accent}` }}
          />
        </div>

        {/* Dynamic rotating motorsport steering wheel */}
        <div
          ref={wheelRotateRef}
          className="pointer-events-none relative flex h-[92%] w-[92%] items-center justify-center drop-shadow-[0_8px_16px_rgba(0,0,0,0.65)]"
          style={{ willChange: 'transform', transform: 'rotate3d(0,0,1,0deg)' }}
        >
          <svg viewBox="0 0 160 160" className="h-full w-full">
            <defs>
              <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={theme.rimInner} />
                <stop offset="35%" stopColor={theme.rimOuter} />
                <stop offset="70%" stopColor="#020617" />
                <stop offset="100%" stopColor={theme.rimInner} />
              </linearGradient>
              <linearGradient id={`${uid}-spoke`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={theme.spokeLight} />
                <stop offset="100%" stopColor={theme.spokeDark} />
              </linearGradient>
              <radialGradient id={`${uid}-hub`} cx="38%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#334155" stopOpacity="0.65" />
                <stop offset="48%" stopColor={theme.hubBg} />
                <stop offset="100%" stopColor="#020617" />
              </radialGradient>
              <linearGradient id={`${uid}-sheen`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>

            {theme.style === 'f1' && (
              <g>
                {/* Sculpted carbon butterfly F1 chassis */}
                <path
                  d="M22 44 H138 C150 56 150 108 136 124 H102 L92 108 H68 L58 124 H24 C10 108 10 56 22 44 Z"
                  fill={`url(#${uid}-rim)`}
                  stroke={theme.accent}
                  strokeWidth="2.8"
                />
                {/* Machined side thumb grip pods */}
                <rect x="13" y="52" width="15" height="62" rx="7.5" fill={theme.rimInner} stroke={theme.accent} strokeWidth="1.8" />
                <rect x="132" y="52" width="15" height="62" rx="7.5" fill={theme.rimInner} stroke={theme.accent} strokeWidth="1.8" />
                <path d="M18 62 V102" stroke={theme.rimStitch} strokeWidth="1.5" strokeDasharray="3 4" opacity="0.7" />
                <path d="M142 62 V102" stroke={theme.rimStitch} strokeWidth="1.5" strokeDasharray="3 4" opacity="0.7" />
                {/* Rotary telemetry dials & buttons */}
                <circle cx="52" cy="96" r="7.5" fill="#facc15" stroke="#0f172a" strokeWidth="1.5" />
                <circle cx="108" cy="96" r="7.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
                <circle cx="80" cy="100" r="6" fill={theme.accent} stroke="#fff" strokeWidth="1" />
                <circle cx="42" cy="70" r="3.6" fill="#f43f5e" />
                <circle cx="118" cy="70" r="3.6" fill="#4ade80" />
                {/* Embedded OLED telemetry screen */}
                <rect x="49" y="61" width="62" height="22" rx="4.5" fill="#020617" stroke={theme.accent} strokeWidth="1.6" />
                <rect x="51" y="63" width="58" height="8" rx="3" fill={`url(#${uid}-sheen)`} opacity="0.45" />
                <text x="80" y="76" textAnchor="middle" fill={theme.accentSoft} fontSize="10" fontWeight="800" fontFamily="Oxanium, sans-serif">
                  {theme.badgeText}
                </text>
              </g>
            )}

            {theme.style === 'yoke' && (
              <g>
                {/* Futuristic EV butterfly yoke */}
                <path
                  d="M24 52 C14 58 10 94 20 114 C28 128 52 134 80 134 C108 134 132 128 140 114 C150 94 146 58 136 52 C128 47 119 56 117 69 C115 80 107 82 95 82 H65 C53 82 45 80 43 69 C41 56 32 47 24 52 Z"
                  fill={`url(#${uid}-rim)`}
                  stroke={theme.accent}
                  strokeWidth="3"
                />
                <path d="M22 65 C18 82 20 96 24 108" stroke={theme.accent} strokeWidth="5.2" strokeLinecap="round" fill="none" />
                <path d="M138 65 C142 82 140 96 136 108" stroke={theme.accent} strokeWidth="5.2" strokeLinecap="round" fill="none" />
                <rect x="46" y="114" width="68" height="11" rx="5.5" fill="#1e293b" stroke={theme.accent} strokeWidth="1.4" />
                <rect x="52" y="71" width="56" height="32" rx="9" fill={`url(#${uid}-hub)`} stroke={theme.accent} strokeWidth="2.2" />
                <text x="80" y="91" textAnchor="middle" fill={theme.accentSoft} fontSize="12" fontWeight="800" fontFamily="Oxanium, sans-serif">
                  {theme.badgeText}
                </text>
              </g>
            )}

            {theme.style === 'hex' && (
              <g>
                {/* Stealth hexagonal hyper-wheel */}
                <polygon
                  points="80,12 142,46 140,116 80,148 20,116 18,46"
                  fill="none"
                  stroke={`url(#${uid}-rim)`}
                  strokeWidth="17"
                  strokeLinejoin="round"
                />
                <polygon
                  points="80,12 142,46 140,116 80,148 20,116 18,46"
                  fill="none"
                  stroke={theme.accent}
                  strokeWidth="2.4"
                  strokeDasharray="24 12"
                  strokeLinejoin="round"
                />
                <path d="M22 74 L62 70 L62 90 L22 90 Z" fill={`url(#${uid}-spoke)`} />
                <path d="M138 74 L98 70 L98 90 L138 90 Z" fill={`url(#${uid}-spoke)`} />
                <path d="M71 98 H89 L84 142 H76 Z" fill={`url(#${uid}-spoke)`} />
                <path d="M73 10 H87 V25 H73 Z" fill={theme.accent} />
                <circle cx="80" cy="80" r="25" fill={`url(#${uid}-hub)`} stroke={theme.accent} strokeWidth="3" />
                <text x="80" y="84" textAnchor="middle" fill={theme.accentSoft} fontSize="9.2" fontWeight="800" fontFamily="Oxanium, sans-serif">
                  {theme.badgeText}
                </text>
              </g>
            )}

            {theme.style === 'offroad' && (
              <g>
                {/* Heavy-duty 4-spoke armored rim */}
                <circle cx="80" cy="80" r="63" fill="none" stroke={`url(#${uid}-rim)`} strokeWidth="21" />
                <circle cx="80" cy="80" r="63" fill="none" stroke={theme.rimStitch} strokeWidth="2.2" strokeDasharray="10 8" opacity="0.65" />
                <path d="M71 7 H89 V26 H71 Z" fill={theme.accent} />
                <path d="M18 72 H60 V90 H18 Z" fill={`url(#${uid}-spoke)`} />
                <path d="M100 72 H142 V90 H100 Z" fill={`url(#${uid}-spoke)`} />
                <path d="M38 128 L65 94 L76 102 L51 139 Z" fill={`url(#${uid}-spoke)`} />
                <path d="M122 128 L95 94 L84 102 L109 139 Z" fill={`url(#${uid}-spoke)`} />
                {/* Grip thumb lugs */}
                <circle cx="30" cy="48" r="3" fill={theme.accent} opacity="0.7" />
                <circle cx="130" cy="48" r="3" fill={theme.accent} opacity="0.7" />
                <rect x="52" y="57" width="56" height="46" rx="14" fill={`url(#${uid}-hub)`} stroke={theme.accent} strokeWidth="3" />
                <text x="80" y="84" textAnchor="middle" fill={theme.accentSoft} fontSize="11" fontWeight="800" fontFamily="Oxanium, sans-serif">
                  {theme.badgeText}
                </text>
              </g>
            )}

            {theme.style === 'wood' && (
              <g>
                {/* Classic polished walnut + drilled chrome muscle wheel */}
                <circle cx="80" cy="80" r="63" fill="none" stroke="#451a03" strokeWidth="18" />
                <circle cx="80" cy="80" r="63" fill="none" stroke={`url(#${uid}-rim)`} strokeWidth="13" />
                <circle cx="80" cy="80" r="63" fill="none" stroke="#fde68a" strokeWidth="1.6" strokeDasharray="34 24" opacity="0.5" />
                {[0, 30, 60, 120, 150, 180, 210, 240, 300, 330].map((a) => {
                  const rad = (a * Math.PI) / 180;
                  return (
                    <circle
                      key={a}
                      cx={80 + Math.cos(rad) * 63}
                      cy={80 + Math.sin(rad) * 63}
                      r="1.9"
                      fill="#fde68a"
                    />
                  );
                })}
                <path d="M22 72 H64 V88 H22 Z" fill={`url(#${uid}-spoke)`} />
                <circle cx="42" cy="80" r="4.5" fill="#0f172a" />
                <path d="M96 72 H138 V88 H96 Z" fill={`url(#${uid}-spoke)`} />
                <circle cx="118" cy="80" r="4.5" fill="#0f172a" />
                <path d="M72 98 H88 V138 H72 Z" fill={`url(#${uid}-spoke)`} />
                <circle cx="80" cy="118" r="4.5" fill="#0f172a" />
                <circle cx="80" cy="80" r="25" fill={`url(#${uid}-hub)`} stroke="#f8fafc" strokeWidth="3.5" />
                <text x="80" y="85" textAnchor="middle" fill="#fbbf24" fontSize="13" fontWeight="800" fontFamily="Oxanium, sans-serif">
                  {theme.badgeText}
                </text>
              </g>
            )}

            {(theme.style === 'classic' || theme.style === 'monarch') && (
              <g>
                {/* Thick stitched Alcantara / forged carbon rim */}
                <circle cx="80" cy="80" r="63" fill="none" stroke={`url(#${uid}-rim)`} strokeWidth="19" />
                <circle cx="80" cy="80" r="63" fill="none" stroke={theme.rimStitch} strokeWidth="2" strokeDasharray="5 5" opacity="0.58" />
                {/* Specular upper arc gloss */}
                <path
                  d="M28 50 A60 60 0 0 1 132 50"
                  fill="none"
                  stroke={`url(#${uid}-sheen)`}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                {/* Sculpted side grip contours */}
                <path d="M22 54 C14 68 14 92 22 106" stroke={theme.accent} strokeWidth="4.8" strokeLinecap="round" fill="none" opacity="0.92" />
                <path d="M138 54 C146 68 146 92 138 106" stroke={theme.accent} strokeWidth="4.8" strokeLinecap="round" fill="none" opacity="0.92" />
                {/* 12 o'clock centering stripe / Monarch gold crown */}
                {theme.style === 'monarch' ? (
                  <path d="M69 5 L75 18 L80 7 L85 18 L91 5 L89 24 H71 Z" fill="#fde047" stroke="#92400e" strokeWidth="1" />
                ) : (
                  <rect x="73" y="8" width="14" height="17" rx="3" fill={theme.accent} stroke="#fff" strokeWidth="0.9" />
                )}
                {/* Sculpted 3-spoke alloy frame with machined bevel cutouts */}
                <path d="M20 73 L63 68 L63 91 L22 93 Z" fill={`url(#${uid}-spoke)`} />
                <path d="M140 73 L97 68 L97 91 L138 93 Z" fill={`url(#${uid}-spoke)`} />
                <path d="M68 97 H92 L85 142 H75 Z" fill={`url(#${uid}-spoke)`} />
                <circle cx="42" cy="80" r="3.4" fill="#0f172a" opacity="0.7" />
                <circle cx="118" cy="80" r="3.4" fill="#0f172a" opacity="0.7" />
                <circle cx="80" cy="120" r="3.4" fill="#0f172a" opacity="0.7" />
                {/* Center machined hub crest */}
                <circle cx="80" cy="80" r="26" fill={`url(#${uid}-hub)`} stroke={theme.accent} strokeWidth="3.2" />
                <circle cx="80" cy="80" r="20" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                {theme.style === 'monarch' && (
                  <path d="M70 76 L74 66 L80 72 L86 66 L90 76 Z" fill="#facc15" />
                )}
                <text
                  x="80"
                  y={theme.style === 'monarch' ? 90 : 84}
                  textAnchor="middle"
                  fill={theme.accentSoft}
                  fontSize={theme.badgeText.length > 5 ? 7.6 : 10.5}
                  fontWeight="800"
                  letterSpacing="0.8"
                  fontFamily="Oxanium, sans-serif"
                >
                  {theme.badgeText}
                </text>
              </g>
            )}
          </svg>

          {/* Animated 7-LED shift strip mounted on top bridge of performance wheels */}
          {theme.hasLeds && (
            <div className="pointer-events-none absolute left-1/2 top-[29%] flex -translate-x-1/2 items-center gap-1 rounded-full bg-slate-950/92 px-2 py-1 ring-1 ring-white/22">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <span
                  key={i}
                  ref={(el) => {
                    ledRefs.current[i] = el;
                  }}
                  className="h-1.5 w-1.5 rounded-full bg-slate-700 transition-opacity duration-75 sm:h-2 sm:w-2"
                  style={{ opacity: 0.2 }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Live Trim / Snap / Release / Glide readout on bottom rim */}
        <span
          ref={statusChipRef}
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border bg-slate-950/92 px-2 py-0.5 font-display text-[9px] font-extrabold tracking-widest opacity-0 shadow-lg transition-opacity duration-100"
        />
      </div>
    );
  },
);

SteeringWheelControl.displayName = 'SteeringWheelControl';
