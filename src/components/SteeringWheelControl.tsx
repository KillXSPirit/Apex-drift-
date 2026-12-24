import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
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

export const SteeringWheelControl = forwardRef<SteeringWheelHandle, SteeringWheelControlProps>(
  ({ carId, sensitivity = 'normal', autoCenter = 'smooth', onSteerChange }, ref) => {
    const wheelRotateRef = useRef<HTMLDivElement | null>(null);
    const driftArcRef = useRef<SVGCircleElement | null>(null);
    const outerHaloRef = useRef<HTMLDivElement | null>(null);
    const ledRefs = useRef<Array<HTMLSpanElement | null>>([]);
    const ledCacheRef = useRef({ level: -1, mode: '', arcPct: -1, arcCol: '' });
    const stateRef = useRef({
      dragging: false,
      pointerId: null as number | null,
      anchorX: 0,
      centerX: 0,
      centerY: 0,
      value: 0,
      returnRaf: 0,
      prevAngle: 0,
      usedRadial: false,
    });

    const applyVisualRotation = (val: number) => {
      const el = wheelRotateRef.current;
      if (!el) return;
      const deg = val * 102;
      el.style.transform = `rotate3d(0, 0, 1, ${deg.toFixed(1)}deg)`;
    };

    useImperativeHandle(ref, () => ({
      updateTelemetry: (t: TelemetryFrame) => {
        const cache = ledCacheRef.current;

        // Live stationary outer drift-charge & boost telemetry arc ring (all 15 cars!)
        const arcFill = t.boostActive ? t.boostRemaining : t.driftCharge;
        const arcPct = Math.round(Math.max(0, Math.min(1, arcFill)) * 100);
        const arcCol = t.phaseBlinkActive
          ? '#67e8f9'
          : t.hyperSnapActive
            ? '#e879f9'
            : t.boostActive
              ? '#fb923c'
              : t.driftCharged
                ? '#c084fc'
                : t.driftTier === 2
                  ? '#fbbf24'
                  : t.driftTier === 1
                    ? '#38bdf8'
                    : '#475569';
        if (driftArcRef.current && (arcPct !== cache.arcPct || arcCol !== cache.arcCol)) {
          const circ = 2 * Math.PI * 76;
          cache.arcPct = arcPct;
          driftArcRef.current.style.strokeDashoffset = (circ * (1 - arcPct / 100)).toFixed(1);
          if (arcCol !== cache.arcCol) {
            cache.arcCol = arcCol;
            driftArcRef.current.style.stroke = arcCol;
            if (outerHaloRef.current) {
              outerHaloRef.current.style.boxShadow =
                arcPct >= 18 ? `0 0 22px ${arcCol}55, inset 0 0 14px ${arcCol}24` : 'none';
            }
          }
        }

        if (
          carId === 'cyber-electric' ||
          carId === 'apex-formula' ||
          carId === 'starlight-gt' ||
          carId === 'apex-monarch'
        ) {
          const level = t.hyperSnapActive ? 7 : t.boostActive ? 7 : Math.round(t.rpmRatio * 7);
          const mode = t.hyperSnapActive ? 'snap' : t.boostActive ? 'boost' : 'norm';
          if (level === cache.level && mode === cache.mode) return;
          cache.level = level;
          cache.mode = mode;
          for (let i = 0; i < 7; i++) {
            const led = ledRefs.current[i];
            if (!led) continue;
            if (i < level) {
              led.style.opacity = '1';
              led.style.backgroundColor = t.hyperSnapActive
                ? '#c084fc'
                : carId === 'apex-monarch'
                  ? i >= 5
                    ? '#f43f5e'
                    : '#fde047'
                  : carId === 'starlight-gt'
                    ? i >= 5
                      ? '#facc15'
                      : '#c084fc'
                    : i >= 5
                      ? '#f97316'
                      : i >= 3
                        ? '#facc15'
                        : carId === 'apex-formula'
                          ? '#fb7185'
                          : '#22d3ee';
            } else {
              led.style.opacity = '0.2';
              led.style.backgroundColor = '#334155';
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
      st.usedRadial = false;
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const st = stateRef.current;
      if (!st.dragging || e.pointerId !== st.pointerId) return;
      e.preventDefault();
      e.stopPropagation();

      // Snappy zero-delay steering response tuned for iPad thumbs & user sensitivity setting
      const divisor = sensitivity === 'sharp' ? 40 : sensitivity === 'relaxed' ? 68 : 52;
      const dx = e.clientX - st.anchorX;
      const dy = e.clientY - st.centerY;
      let val = dx / divisor;

      // If thumb drags around upper rim radius, also blend subtle circular feel
      const distFromCenter = Math.hypot(e.clientX - st.centerX, dy);
      if (distFromCenter > 42 && Math.abs(dy) > 20) {
        const horizRatio = (e.clientX - st.centerX) / Math.max(42, distFromCenter);
        val = val * 0.65 + horizRatio * 0.45;
      }

      st.value = Math.max(-1, Math.min(1, val));
      applyVisualRotation(st.value);
      onSteerChange(st.value);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      const st = stateRef.current;
      if (!st.dragging || e.pointerId !== st.pointerId) return;
      e.preventDefault();
      st.dragging = false;
      st.pointerId = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
      startAutoCenter();
    };

    return (
      <div
        role="slider"
        aria-label="Steering wheel"
        aria-valuemin={-100}
        aria-valuemax={100}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="pointer-events-auto relative flex h-[114px] w-[114px] shrink-0 touch-none items-center justify-center sm:h-[164px] sm:w-[164px]"
      >
        {/* Stationary outer cockpit glow ring with live drift-charge / boost arc! */}
        <div
          ref={outerHaloRef}
          className="pointer-events-none absolute inset-0 rounded-full bg-slate-950/42 ring-1 ring-white/15 transition-shadow duration-150"
        />
        <svg
          viewBox="0 0 160 160"
          className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
        >
          <circle
            cx="80"
            cy="80"
            r="76"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="3.5"
          />
          <circle
            ref={driftArcRef}
            cx="80"
            cy="80"
            r="76"
            fill="none"
            stroke="#475569"
            strokeWidth="4"
            strokeDasharray={(2 * Math.PI * 76).toFixed(1)}
            strokeDashoffset={(2 * Math.PI * 76).toFixed(1)}
            strokeLinecap="round"
          />
        </svg>
        {/* Top 12 o'clock center notch */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[2px] left-1/2 h-2 w-1 -translate-x-1/2 rounded-full bg-white/75"
        />

        {/* Rotating wheel artwork (compositor-only GPU rotation) */}
        <div
          ref={wheelRotateRef}
          className="pointer-events-none relative flex h-full w-full items-center justify-center"
          style={{ willChange: 'transform', transform: 'rotate3d(0,0,1,0deg)' }}
        >
          {carId === 'street-tuner' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              {/* Outer leather rim */}
              <circle cx="80" cy="80" r="64" fill="none" stroke="#1e293b" strokeWidth="18" />
              <circle cx="80" cy="80" r="64" fill="none" stroke="#334155" strokeWidth="12" strokeDasharray="6 4" opacity="0.55" />
              {/* Red 12 o'clock sport centering stripe */}
              <path d="M74 10 H86 V25 H74 Z" fill="#f97316" rx="2" />
              {/* Brushed aluminum 3 spokes */}
              <path d="M18 74 H62 V90 H20 Z" fill="#cbd5e1" />
              <path d="M98 74 H142 V90 H98 Z" fill="#cbd5e1" />
              <path d="M70 98 H90 V142 H70 Z" fill="#94a3b8" />
              {/* Center hub */}
              <circle cx="80" cy="80" r="23" fill="#0f172a" stroke="#f97316" strokeWidth="3" />
              <circle cx="80" cy="80" r="10" fill="#1e293b" />
              <path d="M74 82 L80 71 L86 82 Z" fill="#f97316" />
            </svg>
          )}

          {carId === 'muscle-charger' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              {/* Retro polished wood deep-dish rim */}
              <circle cx="80" cy="80" r="64" fill="none" stroke="#78350f" strokeWidth="17" />
              <circle cx="80" cy="80" r="64" fill="none" stroke="#b45309" strokeWidth="11" />
              <circle cx="80" cy="80" r="64" fill="none" stroke="#fbbf24" strokeWidth="2.5" opacity="0.55" />
              {/* Vintage wood rivets */}
              {[0, 30, 60, 120, 150, 180, 210, 240, 300, 330].map((a) => {
                const rad = (a * Math.PI) / 180;
                return (
                  <circle
                    key={a}
                    cx={80 + Math.cos(rad) * 64}
                    cy={80 + Math.sin(rad) * 64}
                    r="1.8"
                    fill="#fde68a"
                  />
                );
              })}
              {/* Classic chrome drilled 3 spokes */}
              <path d="M22 72 H64 V88 H22 Z" fill="#e2e8f0" />
              <circle cx="42" cy="80" r="4.5" fill="#1e293b" />
              <path d="M96 72 H138 V88 H96 Z" fill="#e2e8f0" />
              <circle cx="118" cy="80" r="4.5" fill="#1e293b" />
              <path d="M72 98 H88 V138 H72 Z" fill="#cbd5e1" />
              <circle cx="80" cy="118" r="4.5" fill="#1e293b" />
              {/* Chrome horn button hub */}
              <circle cx="80" cy="80" r="24" fill="#111827" stroke="#f8fafc" strokeWidth="3.5" />
              <text
                x="80"
                y="84"
                textAnchor="middle"
                fill="#fbbf24"
                fontSize="12"
                fontWeight="800"
                fontFamily="Oxanium, sans-serif"
              >
                V8
              </text>
            </svg>
          )}

          {carId === 'cyber-electric' && (
            <div className="relative flex h-full w-full items-center justify-center">
              <svg viewBox="0 0 160 160" className="h-full w-full">
                {/* Futuristic yoke butterfly silhouette */}
                <path
                  d="M24 52 C14 58 10 92 20 112 C28 126 52 132 80 132 C108 132 132 126 140 112 C150 92 146 58 136 52 C128 47 120 56 118 68 C116 80 108 82 96 82 H64 C52 82 44 80 42 68 C40 56 32 47 24 52 Z"
                  fill="#0f172a"
                  stroke="#22d3ee"
                  strokeWidth="3.5"
                />
                {/* Glowing cyan thumb grip accents */}
                <path d="M22 66 C18 82 20 96 24 106" stroke="#22d3ee" strokeWidth="5" strokeLinecap="round" fill="none" />
                <path d="M138 66 C142 82 140 96 136 106" stroke="#22d3ee" strokeWidth="5" strokeLinecap="round" fill="none" />
                {/* Lower horizontal bridge */}
                <rect x="46" y="114" width="68" height="10" rx="5" fill="#1e293b" stroke="#06b6d4" strokeWidth="1.5" />
                {/* Sleek center EV core */}
                <rect x="52" y="72" width="56" height="32" rx="8" fill="#082f49" stroke="#22d3ee" strokeWidth="2" />
                <text
                  x="80"
                  y="92"
                  textAnchor="middle"
                  fill="#67e8f9"
                  fontSize="11"
                  fontWeight="800"
                  fontFamily="Oxanium, sans-serif"
                >
                  EV
                </text>
              </svg>
              {/* Animated LED shift lights along top bridge of yoke */}
              <div className="absolute top-[51%] left-1/2 flex -translate-x-1/2 -translate-y-7 items-center gap-1 rounded-full bg-slate-950/90 px-2 py-1 ring-1 ring-cyan-400/40">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <span
                    key={i}
                    ref={(el) => {
                      ledRefs.current[i] = el;
                    }}
                    className="h-2 w-2 rounded-full bg-slate-700"
                    style={{ opacity: 0.25 }}
                  />
                ))}
              </div>
            </div>
          )}

          {carId === 'delivery-pickup' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              {/* Heavy-duty thick off-road 4-spoke rim */}
              <circle cx="80" cy="80" r="64" fill="none" stroke="#1f2937" strokeWidth="22" />
              <circle cx="80" cy="80" r="64" fill="none" stroke="#374151" strokeWidth="10" strokeDasharray="12 6" opacity="0.7" />
              {/* Rugged green/amber top tape */}
              <path d="M72 8 H88 V26 H72 Z" fill="#4ade80" />
              {/* Thick 4-spoke truck frame */}
              <path d="M18 72 H60 V90 H18 Z" fill="#334155" />
              <path d="M100 72 H142 V90 H100 Z" fill="#334155" />
              <path d="M40 128 L66 94 L76 102 L52 138 Z" fill="#334155" />
              <path d="M120 128 L94 94 L84 102 L108 138 Z" fill="#334155" />
              {/* Chunky center hub pad */}
              <rect x="52" y="58" width="56" height="44" rx="14" fill="#111827" stroke="#4ade80" strokeWidth="3" />
              <text
                x="80"
                y="84"
                textAnchor="middle"
                fill="#4ade80"
                fontSize="11"
                fontWeight="800"
                fontFamily="Oxanium, sans-serif"
              >
                4×4
              </text>
            </svg>
          )}

          {carId === 'apex-formula' && (
            <div className="relative flex h-full w-full items-center justify-center">
              <svg viewBox="0 0 160 160" className="h-full w-full">
                {/* Carbon F1 butterfly steering wheel */}
                <path
                  d="M22 46 H138 C148 56 148 106 136 122 H102 L94 110 H66 L58 122 H24 C12 106 12 56 22 46 Z"
                  fill="#0f172a"
                  stroke="#fb7185"
                  strokeWidth="3.2"
                />
                {/* Sculpted grip handles */}
                <rect x="14" y="54" width="14" height="58" rx="7" fill="#1e293b" stroke="#f43f5e" strokeWidth="2" />
                <rect x="132" y="54" width="14" height="58" rx="7" fill="#1e293b" stroke="#f43f5e" strokeWidth="2" />
                {/* Gold rotary dial buttons */}
                <circle cx="52" cy="96" r="7" fill="#facc15" />
                <circle cx="108" cy="96" r="7" fill="#38bdf8" />
                <circle cx="80" cy="100" r="6" fill="#fb7185" />
                {/* Mini telemetry screen inset */}
                <rect x="52" y="64" width="56" height="20" rx="4" fill="#020617" stroke="#fb7185" strokeWidth="1.5" />
                <text
                  x="80"
                  y="78"
                  textAnchor="middle"
                  fill="#fde047"
                  fontSize="10"
                  fontWeight="800"
                  fontFamily="Oxanium, sans-serif"
                >
                  DRS
                </text>
              </svg>
              <div className="absolute top-[50%] left-1/2 flex -translate-x-1/2 -translate-y-7 items-center gap-1 rounded-full bg-slate-950/95 px-2 py-1 ring-1 ring-rose-400/50">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <span
                    key={i}
                    ref={(el) => {
                      ledRefs.current[i] = el;
                    }}
                    className="h-2 w-2 rounded-full bg-slate-700"
                    style={{ opacity: 0.25 }}
                  />
                ))}
              </div>
            </div>
          )}

          {carId === 'starlight-gt' && (
            <div className="relative flex h-full w-full items-center justify-center">
              <svg viewBox="0 0 160 160" className="h-full w-full">
                {/* Royal violet & gold sculpted hyper-GT halo wheel */}
                <circle cx="80" cy="80" r="64" fill="none" stroke="#3b0764" strokeWidth="18" />
                <circle cx="80" cy="80" r="64" fill="none" stroke="#c084fc" strokeWidth="4.5" strokeDasharray="36 16" />
                <path d="M73 10 H87 V26 H73 Z" fill="#facc15" />
                {/* Swept gold spokes */}
                <path d="M18 76 L64 70 L64 90 L22 92 Z" fill="#facc15" />
                <path d="M142 76 L96 70 L96 90 L138 92 Z" fill="#facc15" />
                <path d="M71 98 H89 L85 142 H75 Z" fill="#a855f7" />
                {/* Center plasma star hub */}
                <circle cx="80" cy="80" r="24" fill="#1e1b4b" stroke="#facc15" strokeWidth="3.2" />
                <text
                  x="80"
                  y="84"
                  textAnchor="middle"
                  fill="#fde047"
                  fontSize="11"
                  fontWeight="800"
                  fontFamily="Oxanium, sans-serif"
                >
                  GT
                </text>
              </svg>
              <div className="absolute top-[52%] left-1/2 flex -translate-x-1/2 -translate-y-7 items-center gap-1 rounded-full bg-slate-950/90 px-2 py-1 ring-1 ring-purple-400/50">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <span
                    key={i}
                    ref={(el) => {
                      ledRefs.current[i] = el;
                    }}
                    className="h-2 w-2 rounded-full bg-slate-700"
                    style={{ opacity: 0.25 }}
                  />
                ))}
              </div>
            </div>
          )}
          {carId === 'phantom-drift' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              <polygon points="80,14 140,46 140,114 80,146 20,114 20,46" fill="none" stroke="#134e4a" strokeWidth="15" />
              <polygon points="80,14 140,46 140,114 80,146 20,114 20,46" fill="none" stroke="#2dd4bf" strokeWidth="3.5" strokeDasharray="24 14" />
              <path d="M22 76 L62 72 L62 88 L22 88 Z" fill="#2dd4bf" />
              <path d="M138 76 L98 72 L98 88 L138 88 Z" fill="#2dd4bf" />
              <path d="M72 100 H88 L84 142 H76 Z" fill="#0f766e" />
              <circle cx="80" cy="80" r="22" fill="#042f2e" stroke="#5eead4" strokeWidth="3" />
              <text x="80" y="84" textAnchor="middle" fill="#99f6e4" fontSize="9.5" fontWeight="800" fontFamily="Oxanium, sans-serif">
                STEALTH
              </text>
            </svg>
          )}

          {carId === 'magma-buggy' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              <circle cx="80" cy="80" r="64" fill="none" stroke="#1e293b" strokeWidth="20" />
              <circle cx="80" cy="80" r="64" fill="none" stroke="#f97316" strokeWidth="5" strokeDasharray="16 10" />
              <path d="M72 8 H88 V26 H72 Z" fill="#fb923c" />
              <path d="M18 72 H62 V90 H18 Z" fill="#334155" />
              <path d="M98 72 H142 V90 H98 Z" fill="#334155" />
              <path d="M68 98 H92 V142 H68 Z" fill="#ea580c" />
              <rect x="54" y="58" width="52" height="44" rx="12" fill="#0f172a" stroke="#fb923c" strokeWidth="3.2" />
              <text x="80" y="84" textAnchor="middle" fill="#fdba74" fontSize="10" fontWeight="800" fontFamily="Oxanium, sans-serif">
                MAGMA
              </text>
            </svg>
          )}

          {carId === 'aurora-valkyrie' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              <path
                d="M20 48 H140 C150 62 150 108 136 124 H104 L92 108 H68 L56 124 H24 C10 108 10 62 20 48 Z"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="3.5"
              />
              <rect x="14" y="56" width="14" height="56" rx="7" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="2" />
              <rect x="132" y="56" width="14" height="56" rx="7" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="2" />
              <rect x="52" y="68" width="56" height="22" rx="6" fill="#082f49" stroke="#7dd3fc" strokeWidth="1.8" />
              <text x="80" y="83" textAnchor="middle" fill="#e0f2fe" fontSize="9.5" fontWeight="800" fontFamily="Oxanium, sans-serif">
                AERO
              </text>
            </svg>
          )}

          {carId === 'solaris-ronin' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              <circle cx="80" cy="80" r="64" fill="none" stroke="#450a0a" strokeWidth="18" />
              <circle cx="80" cy="80" r="64" fill="none" stroke="#facc15" strokeWidth="4.5" strokeDasharray="34 12" />
              <path d="M72 8 H88 V26 H72 Z" fill="#f59e0b" />
              <path d="M18 76 L62 68 L62 90 L22 92 Z" fill="#facc15" />
              <path d="M142 76 L98 68 L98 90 L138 92 Z" fill="#facc15" />
              <path d="M72 98 H88 L82 142 H78 Z" fill="#b91c1c" />
              <circle cx="80" cy="80" r="24" fill="#18181b" stroke="#facc15" strokeWidth="3.2" />
              <text x="80" y="84" textAnchor="middle" fill="#fde047" fontSize="10" fontWeight="800" fontFamily="Oxanium, sans-serif">
                RONIN
              </text>
            </svg>
          )}

          {carId === 'celestial-apex' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              <circle cx="80" cy="80" r="64" fill="none" stroke="#1e3a8a" strokeWidth="18" />
              <circle cx="80" cy="80" r="64" fill="none" stroke="#fde047" strokeWidth="5.5" strokeDasharray="40 12" />
              <circle cx="80" cy="80" r="52" fill="none" stroke="#60a5fa" strokeWidth="2" opacity="0.7" />
              <path d="M18 76 L62 72 L62 88 L20 90 Z" fill="#fde047" />
              <path d="M142 76 L98 72 L98 88 L140 90 Z" fill="#fde047" />
              <path d="M71 98 H89 L84 142 H76 Z" fill="#60a5fa" />
              <circle cx="80" cy="80" r="24" fill="#172554" stroke="#fde047" strokeWidth="3.5" />
              <text x="80" y="84" textAnchor="middle" fill="#fef08a" fontSize="9.5" fontWeight="800" fontFamily="Oxanium, sans-serif">
                APEX
              </text>
            </svg>
          )}

          {carId === 'nebula-phantom' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              <polygon points="80,10 144,44 136,120 80,148 24,120 16,44" fill="none" stroke="#4c1d95" strokeWidth="16" />
              <polygon points="80,10 144,44 136,120 80,148 24,120 16,44" fill="none" stroke="#e879f9" strokeWidth="4" strokeDasharray="28 12" />
              <path d="M22 76 L62 70 L62 90 L22 88 Z" fill="#e879f9" />
              <path d="M138 76 L98 70 L98 90 L138 88 Z" fill="#e879f9" />
              <path d="M72 98 H88 L83 142 H77 Z" fill="#a855f7" />
              <circle cx="80" cy="80" r="24" fill="#2e1065" stroke="#f472b6" strokeWidth="3.2" />
              <text x="80" y="84" textAnchor="middle" fill="#fbcfe8" fontSize="8.8" fontWeight="800" fontFamily="Oxanium, sans-serif">
                NEBULA
              </text>
            </svg>
          )}

          {carId === 'chrono-hyperion' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              <circle cx="80" cy="80" r="64" fill="none" stroke="#0f172a" strokeWidth="18" />
              <circle cx="80" cy="80" r="64" fill="none" stroke="#2dd4bf" strokeWidth="4.5" strokeDasharray="18 10" />
              <circle cx="80" cy="80" r="52" fill="none" stroke="#fbbf24" strokeWidth="2.2" strokeDasharray="6 6" />
              <path d="M72 8 H88 V26 H72 Z" fill="#2dd4bf" />
              <path d="M20 75 L64 72 L64 88 L20 90 Z" fill="#fbbf24" />
              <path d="M140 75 L96 72 L96 88 L140 90 Z" fill="#fbbf24" />
              <path d="M72 98 H88 L84 142 H76 Z" fill="#14b8a6" />
              <circle cx="80" cy="80" r="24" fill="#042f2e" stroke="#2dd4bf" strokeWidth="3.2" />
              <text x="80" y="84" textAnchor="middle" fill="#99f6e4" fontSize="8.2" fontWeight="800" fontFamily="Oxanium, sans-serif">
                CHRONO
              </text>
            </svg>
          )}

          {carId === 'omega-sovereign' && (
            <svg viewBox="0 0 160 160" className="h-full w-full">
              <circle cx="80" cy="80" r="64" fill="none" stroke="#f8fafc" strokeWidth="14" />
              <circle cx="80" cy="80" r="64" fill="none" stroke="#fde047" strokeWidth="6" strokeDasharray="36 14" />
              <circle cx="80" cy="80" r="50" fill="none" stroke="#f43f5e" strokeWidth="2.8" opacity="0.85" />
              <path d="M71 7 H89 V26 H71 Z" fill="#f43f5e" />
              <path d="M18 76 L62 68 L62 90 L22 92 Z" fill="#fde047" />
              <path d="M142 76 L98 68 L98 90 L138 92 Z" fill="#fde047" />
              <path d="M70 98 H90 L84 144 H76 Z" fill="#f43f5e" />
              <circle cx="80" cy="80" r="25" fill="#0f172a" stroke="#fde047" strokeWidth="3.8" />
              <text x="80" y="84" textAnchor="middle" fill="#fde047" fontSize="9.2" fontWeight="800" fontFamily="Oxanium, sans-serif">
                OMEGA
              </text>
            </svg>
          )}

          {carId === 'apex-monarch' && (
            <div className="relative flex h-full w-full items-center justify-center">
              <svg viewBox="0 0 160 160" className="h-full w-full">
                {/* Obsidian forged-carbon halo wheel with brushed imperial gold crown bezel */}
                <circle cx="80" cy="80" r="64" fill="none" stroke="#090d16" strokeWidth="19" />
                <circle cx="80" cy="80" r="64" fill="none" stroke="#facc15" strokeWidth="5" strokeDasharray="34 10" />
                <circle cx="80" cy="80" r="52" fill="none" stroke="#f59e0b" strokeWidth="2.4" opacity="0.8" />
                {/* Side gold thumb grips */}
                <path d="M22 52 C14 68 14 92 22 108" stroke="#fde047" strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <path d="M138 52 C146 68 146 92 138 108" stroke="#fde047" strokeWidth="5.5" strokeLinecap="round" fill="none" />
                {/* 12 o'clock golden Monarch crown marker */}
                <path d="M70 6 L75 18 L80 8 L85 18 L90 6 L88 24 H72 Z" fill="#fde047" />
                {/* Dual swept imperial gold spokes + dark carbon lower V-spoke */}
                <path d="M18 75 L62 67 L62 91 L22 93 Z" fill="#facc15" />
                <path d="M142 75 L98 67 L98 91 L138 93 Z" fill="#facc15" />
                <path d="M68 98 H92 L85 144 H75 Z" fill="#b45309" stroke="#fde047" strokeWidth="1.5" />
                {/* Center Monarch Obsidian Crest */}
                <circle cx="80" cy="80" r="26" fill="#090d16" stroke="#fde047" strokeWidth="3.8" />
                <path d="M70 76 L74 66 L80 72 L86 66 L90 76 Z" fill="#facc15" />
                <text
                  x="80"
                  y="90"
                  textAnchor="middle"
                  fill="#fef08a"
                  fontSize="7.4"
                  fontWeight="800"
                  letterSpacing="0.8"
                  fontFamily="Oxanium, sans-serif"
                >
                  MONARCH
                </text>
              </svg>
              <div className="absolute top-[52%] left-1/2 flex -translate-x-1/2 -translate-y-7 items-center gap-1 rounded-full bg-slate-950/95 px-2 py-1 ring-1 ring-amber-400/65">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <span
                    key={i}
                    ref={(el) => {
                      ledRefs.current[i] = el;
                    }}
                    className="h-2 w-2 rounded-full bg-slate-700"
                    style={{ opacity: 0.25 }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  },
);

SteeringWheelControl.displayName = 'SteeringWheelControl';
