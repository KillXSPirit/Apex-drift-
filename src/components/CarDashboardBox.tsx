import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { CarId, TelemetryFrame } from '../game/types';

export interface CarDashboardHandle {
  updateTelemetry: (t: TelemetryFrame) => void;
}

interface CarDashboardBoxProps {
  carId: CarId;
}

export const CarDashboardBox = forwardRef<CarDashboardHandle, CarDashboardBoxProps>(({ carId }, ref) => {
  // Direct DOM refs for zero-rerender 120 FPS gauge updates
  const mphRef = useRef<HTMLSpanElement | null>(null);
  const gearRef = useRef<HTMLSpanElement | null>(null);
  const driftRef = useRef<HTMLSpanElement | null>(null);
  const statusRef = useRef<HTMLSpanElement | null>(null);
  const boostBarRef = useRef<HTMLDivElement | null>(null);
  const needle1Ref = useRef<SVGLineElement | null>(null);
  const needle2Ref = useRef<SVGLineElement | null>(null);
  const arcRef = useRef<SVGCircleElement | null>(null);
  const kwRef = useRef<HTMLSpanElement | null>(null);
  const batRef = useRef<HTMLSpanElement | null>(null);
  const tiltIconRef = useRef<HTMLDivElement | null>(null);
  const tiltDegRef = useRef<HTMLSpanElement | null>(null);
  const shiftLedRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const cacheRef = useRef({
    mph: '',
    gear: '',
    drift: '',
    status: '',
    statusColor: '',
    barPct: -1,
    barColor: '',
    kw: '',
    bat: '',
    tilt: -999,
    tiltTxt: '',
    shiftLv: -1,
    shiftMode: '',
  });

  useImperativeHandle(ref, () => ({
    updateTelemetry: (t: TelemetryFrame) => {
      const c = cacheRef.current;

      const mphStr = String(t.speedMph);
      if (mphRef.current && mphStr !== c.mph) {
        c.mph = mphStr;
        mphRef.current.textContent = mphStr;
      }

      const gearStr = t.trimBoostActive
        ? t.trimChain >= 2
          ? `T×${t.trimChain}`
          : 'TRM'
        : t.trimPrimeActive
          ? 'PRM'
          : t.hyperSnapActive
            ? 'SNAP'
            : t.boostActive
              ? 'BST'
              : carId === 'cyber-electric'
                ? 'D'
                : `G${t.gear}`;
      if (gearRef.current && gearStr !== c.gear) {
        c.gear = gearStr;
        gearRef.current.textContent = gearStr;
      }

      const driftStr = `${Math.abs(t.driftAngleDeg)}°`;
      if (driftRef.current && driftStr !== c.drift) {
        c.drift = driftStr;
        driftRef.current.textContent = driftStr;
      }

      if (statusRef.current) {
        let sText = 'DRIFT READY';
        let sCol = '#94a3b8';
        if (t.phaseBlinkActive) {
          sText = 'PHASE BLINK';
          sCol = '#67e8f9';
        } else if (t.trimPrimeActive) {
          sText = 'TRIM PRIMED';
          sCol = '#fb923c';
        } else if (t.trimBoostActive) {
          sText = t.trimChain >= 2 ? `TRIM CHAIN ×${t.trimChain}` : 'TRIM BOOST';
          sCol = t.trimChain >= 3 ? '#e879f9' : t.trimChain >= 2 ? '#fde047' : '#22d3ee';
        } else if (t.hyperSnapActive) {
          sText = 'HYPER-SNAP';
          sCol = '#d8b4fe';
        } else if (t.boostActive) {
          sText = t.driftCombo >= 2 ? `BOOST · ×${t.driftCombo}` : 'BOOST ON';
          sCol = '#fb923c';
        } else if (t.driftCharged) {
          sText = 'RELEASE!';
          sCol = '#38bdf8';
        } else if (t.isDrifting) {
          sText = t.driftCombo >= 2 ? `COMBO ×${t.driftCombo}` : 'CHARGING';
          sCol = '#fde047';
        } else if (t.airThrottle === 1) {
          sText = 'AIR SURGE';
          sCol = '#22d3ee';
        } else if (t.airThrottle === -1) {
          sText = 'AIR BRAKE';
          sCol = '#fb7185';
        } else if (t.skyFloating) {
          const liftPct = Math.round(t.skyFloatLift * 100);
          sText = t.skyFloatLift < 0.48 ? `SINKING · ${liftPct}%` : `GLIDE · ${liftPct}%`;
          sCol = t.skyFloatLift < 0.48 ? '#fb7185' : t.skyFloatLift >= 0.9 ? '#fde047' : '#38bdf8';
        } else if (t.airborne) {
          sText = 'AIRBORNE';
          sCol = '#67e8f9';
        } else if (t.driftCombo >= 2) {
          sText = `CHAIN ×${t.driftCombo}`;
          sCol = '#fde047';
        }
        if (sText !== c.status) {
          c.status = sText;
          statusRef.current.textContent = sText;
        }
        if (sCol !== c.statusColor) {
          c.statusColor = sCol;
          statusRef.current.style.color = sCol;
        }
      }

      if (boostBarRef.current) {
        const pct = t.skyFloating
          ? Math.max(0, Math.min(100, Math.round(t.skyFloatLift * 100)))
          : Math.max(0, Math.min(100, Math.round((t.boostActive ? t.boostRemaining : t.driftCharge) * 100)));
        if (pct !== c.barPct) {
          c.barPct = pct;
          boostBarRef.current.style.width = `${pct}%`;
        }
        const barCol = t.skyFloating
          ? t.skyFloatLift < 0.48
            ? '#fb7185'
            : t.skyFloatLift >= 0.9
              ? '#fde047'
              : '#38bdf8'
          : t.phaseBlinkActive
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
                ? '#a855f7'
                : t.boostActive
                  ? '#f97316'
                : t.driftCharged
                  ? '#38bdf8'
                : carId === 'delivery-pickup'
                  ? '#4ade80'
                  : carId === 'cyber-electric'
                    ? '#22d3ee'
                    : carId === 'apex-formula'
                      ? '#fb7185'
                      : carId === 'starlight-gt'
                        ? '#c084fc'
                        : carId === 'phantom-drift'
                          ? '#2dd4bf'
                          : carId === 'magma-buggy'
                            ? '#fb923c'
                            : carId === 'aurora-valkyrie'
                              ? '#38bdf8'
                              : carId === 'solaris-ronin'
                                ? '#f59e0b'
                                : carId === 'celestial-apex'
                                  ? '#fde047'
                                  : carId === 'nebula-phantom'
                                    ? '#e879f9'
                                    : carId === 'chrono-hyperion'
                                      ? '#2dd4bf'
                                      : carId === 'omega-sovereign' || carId === 'apex-monarch'
                                        ? '#fde047'
                                        : '#fbbf24';
        if (barCol !== c.barColor) {
          c.barColor = barCol;
          boostBarRef.current.style.backgroundColor = barCol;
        }
      }

      // Street Tuner analog tachometer arc
      if (carId === 'street-tuner' && arcRef.current) {
        const circ = 2 * Math.PI * 30;
        const fill = Math.min(1, t.rpmRatio);
        arcRef.current.style.strokeDashoffset = `${(circ * (1 - fill * 0.72)).toFixed(1)}`;
        arcRef.current.style.stroke = t.hyperSnapActive ? '#c084fc' : t.boostActive ? '#38bdf8' : '#f97316';
      }

      // Muscle Charger twin chrome dials with roaring needle vibration!
      if (carId === 'muscle-charger') {
        const vib = t.boostActive || t.rpmRatio > 0.85 ? (Math.sin(performance.now() * 0.14) * 4.5) : 0;
        if (needle1Ref.current) {
          const degMph = -125 + Math.min(1, t.speedMph / 210) * 250 + vib * 0.6;
          needle1Ref.current.setAttribute('transform', `rotate(${degMph.toFixed(1)} 36 36)`);
        }
        if (needle2Ref.current) {
          const degRpm = -125 + Math.min(1, t.rpmRatio) * 250 + vib;
          needle2Ref.current.setAttribute('transform', `rotate(${degRpm.toFixed(1)} 36 36)`);
        }
      }

      // Cyber Electric holographic kW & battery readouts
      if (carId === 'cyber-electric') {
        const kwStr = `${t.kwOutput} kW`;
        if (kwRef.current && kwStr !== c.kw) {
          c.kw = kwStr;
          kwRef.current.textContent = kwStr;
        }
        const batStr = `${t.batteryPct}%`;
        if (batRef.current && batStr !== c.bat) {
          c.bat = batStr;
          batRef.current.textContent = batStr;
        }
      }

      // Delivery Pickup suspension tilt indicator
      if (carId === 'delivery-pickup') {
        const clampedTilt = Math.max(-24, Math.min(24, t.tiltDeg));
        if (tiltIconRef.current && clampedTilt !== c.tilt) {
          c.tilt = clampedTilt;
          tiltIconRef.current.style.transform = `rotate(${clampedTilt}deg)`;
        }
        const tiltTxt = `${t.tiltDeg > 0 ? '+' : ''}${t.tiltDeg}°`;
        if (tiltDegRef.current && tiltTxt !== c.tiltTxt) {
          c.tiltTxt = tiltTxt;
          tiltDegRef.current.textContent = tiltTxt;
        }
      }

      // Universal 7-LED shift light bar (GT / F1 cockpit feel across all 14 cars!)
      const shiftLv = t.hyperSnapActive || t.boostActive ? 7 : Math.round(Math.max(0, Math.min(1, t.rpmRatio)) * 7);
      const shiftMode = t.hyperSnapActive ? 'snap' : t.boostActive ? 'boost' : 'norm';
      if (shiftLv !== c.shiftLv || shiftMode !== c.shiftMode) {
        c.shiftLv = shiftLv;
        c.shiftMode = shiftMode;
        for (let i = 0; i < 7; i++) {
          const led = shiftLedRefs.current[i];
          if (!led) continue;
          if (i < shiftLv) {
            led.style.opacity = '1';
            led.style.backgroundColor =
              shiftMode === 'snap'
                ? '#e879f9'
                : shiftMode === 'boost'
                  ? '#38bdf8'
                  : i >= 5
                    ? '#f43f5e'
                    : i >= 3
                      ? '#facc15'
                      : '#4ade80';
          } else {
            led.style.opacity = '0.18';
            led.style.backgroundColor = '#334155';
          }
        }
      }
    },
  }));

  const renderShiftStrip = () => (
    <div className="pointer-events-none mb-1 flex items-center justify-center gap-1 rounded-full bg-slate-950/90 px-2 py-0.5 ring-1 ring-white/12">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <span
          key={i}
          ref={(el) => {
            shiftLedRefs.current[i] = el;
          }}
          className="h-1.5 w-3 rounded-full bg-slate-700"
          style={{ opacity: 0.18 }}
        />
      ))}
    </div>
  );

  if (carId === 'street-tuner') {
    return (
      <div className="flex flex-col items-end">
        {renderShiftStrip()}
        <div className="pointer-events-none flex h-[126px] w-[196px] shrink-0 flex-col justify-between rounded-2xl bg-slate-950/86 p-3 text-white shadow-2xl ring-1 ring-orange-500/45 sm:h-[136px] sm:w-[222px]">
        <div className="flex items-center justify-between gap-2">
          {/* Glowing orange/white analog tach ring */}
          <div className="relative h-[68px] w-[68px] shrink-0">
            <svg viewBox="0 0 76 76" className="h-full w-full -rotate-[220deg]">
              <circle cx="38" cy="38" r="30" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="6" strokeDasharray="136 200" strokeLinecap="round" />
              <circle
                ref={arcRef}
                cx="38"
                cy="38"
                r="30"
                fill="none"
                stroke="#f97316"
                strokeWidth="6"
                strokeDasharray="188.5"
                strokeDashoffset="188.5"
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span ref={gearRef} className="font-display text-sm font-extrabold text-orange-400 leading-none">
                G1
              </span>
              <span className="mt-0.5 text-[9px] font-bold text-slate-400">GEAR</span>
            </div>
          </div>

          <div className="flex flex-1 flex-col items-end justify-center">
            <div className="flex items-baseline gap-1">
              <span ref={mphRef} className="font-display tabular-nums text-4xl font-extrabold leading-none text-white sm:text-[42px]">
                0
              </span>
              <span className="text-[10px] font-bold text-orange-300">MPH</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-slate-300">
              <span>Drift</span>
              <span ref={driftRef} className="font-display tabular-nums font-bold text-white">0°</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider">
            <span ref={statusRef} className="text-slate-400">DRIFT READY</span>
            <span className="text-orange-300/80">TUNER</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/12">
            <div ref={boostBarRef} className="h-full w-0 rounded-full bg-amber-400" />
          </div>
        </div>
        </div>
      </div>
    );
  }

  if (carId === 'muscle-charger') {
    return (
      <div className="flex flex-col items-end">
        {renderShiftStrip()}
        <div className="pointer-events-none flex h-[126px] w-[206px] shrink-0 flex-col justify-between rounded-2xl bg-stone-950/90 p-2.5 text-amber-50 shadow-2xl ring-2 ring-amber-400/55 sm:h-[136px] sm:w-[232px]">
        <div className="flex items-center justify-around gap-1.5">
          {/* Vintage chrome dial 1: MPH */}
          <div className="relative h-[70px] w-[70px] rounded-full bg-stone-900 ring-2 ring-slate-300/75">
            <svg viewBox="0 0 72 72" className="h-full w-full">
              <circle cx="36" cy="36" r="30" fill="none" stroke="#78350f" strokeWidth="2.5" strokeDasharray="3 4" />
              <line ref={needle1Ref} x1="36" y1="36" x2="36" y2="10" stroke="#f97316" strokeWidth="2.8" strokeLinecap="round" transform="rotate(-125 36 36)" />
              <circle cx="36" cy="36" r="4" fill="#fbbf24" />
            </svg>
            <div className="absolute inset-x-0 bottom-2 flex flex-col items-center leading-none">
              <span ref={mphRef} className="font-display tabular-nums text-sm font-extrabold text-white">0</span>
              <span className="text-[8px] font-bold text-amber-300">MPH</span>
            </div>
          </div>

          {/* Vintage chrome dial 2: RPM */}
          <div className="relative h-[70px] w-[70px] rounded-full bg-stone-900 ring-2 ring-slate-300/75">
            <svg viewBox="0 0 72 72" className="h-full w-full">
              <circle cx="36" cy="36" r="30" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeDasharray="4 4" />
              <line ref={needle2Ref} x1="36" y1="36" x2="36" y2="10" stroke="#fbbf24" strokeWidth="2.8" strokeLinecap="round" transform="rotate(-125 36 36)" />
              <circle cx="36" cy="36" r="4" fill="#e2e8f0" />
            </svg>
            <div className="absolute inset-x-0 bottom-2 flex flex-col items-center leading-none">
              <span ref={gearRef} className="font-display text-xs font-extrabold text-amber-300">G1</span>
              <span className="text-[8px] font-bold text-slate-400">RPM</span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center text-center">
            <span className="text-[9px] font-bold text-amber-200/70">SLIP</span>
            <span ref={driftRef} className="font-display tabular-nums text-sm font-extrabold text-white">0°</span>
          </div>
        </div>

        <div className="flex flex-col gap-1 px-1">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider">
            <span ref={statusRef} className="text-amber-200/75">DRIFT READY</span>
            <span className="text-amber-400">V8</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/12">
            <div ref={boostBarRef} className="h-full w-0 rounded-full bg-amber-400" />
          </div>
        </div>
        </div>
      </div>
    );
  }

  if (carId === 'cyber-electric') {
    return (
      <div className="flex flex-col items-end">
        {renderShiftStrip()}
        <div className="pointer-events-none flex h-[126px] w-[202px] shrink-0 flex-col justify-between rounded-2xl bg-slate-950/88 p-3 text-cyan-50 shadow-2xl ring-1 ring-cyan-400/65 sm:h-[136px] sm:w-[228px]">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <div className="flex items-baseline gap-1">
              <span ref={mphRef} className="font-display tabular-nums text-4xl font-extrabold leading-none text-cyan-300 sm:text-[42px]">
                0
              </span>
              <span className="text-[10px] font-bold text-cyan-200/80">MPH</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold text-slate-300">
              <span ref={kwRef} className="font-display tabular-nums text-cyan-300">0 kW</span>
              <span aria-hidden="true">·</span>
              <span ref={batRef} className="tabular-nums text-emerald-300">100%</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span ref={gearRef} className="rounded-md bg-cyan-500/20 px-2 py-0.5 font-display text-xs font-extrabold text-cyan-200 ring-1 ring-cyan-400/40">
              D
            </span>
            <span className="text-[10px] font-semibold text-slate-400">
              <span ref={driftRef} className="font-display tabular-nums text-white">0°</span> yaw
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider">
            <span ref={statusRef} className="text-cyan-300">DRIFT READY</span>
            <span className="text-cyan-400/80">EV</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-sm bg-cyan-950 ring-1 ring-cyan-500/30">
            <div ref={boostBarRef} className="h-full w-0 bg-cyan-400" />
          </div>
        </div>
        </div>
      </div>
    );
  }

  if (carId === 'apex-formula') {
    return (
      <div className="flex flex-col items-end">
        {renderShiftStrip()}
        <div className="pointer-events-none flex h-[126px] w-[206px] shrink-0 flex-col justify-between rounded-2xl bg-slate-950/92 p-3 text-white shadow-2xl ring-2 ring-rose-500/60 sm:h-[136px] sm:w-[232px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <div className="flex items-baseline gap-1">
              <span ref={mphRef} className="font-display tabular-nums text-4xl font-extrabold leading-none text-rose-300 sm:text-[42px]">
                0
              </span>
              <span className="text-[10px] font-bold text-amber-300">MPH</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[10px] font-bold text-slate-300">
              <span>SLIP <span ref={driftRef} className="font-display tabular-nums text-white">0°</span></span>
            </div>
          </div>

          <div className="flex h-[58px] w-[58px] flex-col items-center justify-center rounded-xl bg-rose-500/18 ring-1 ring-rose-400/55">
            <span ref={gearRef} className="font-display text-xl font-extrabold leading-none text-amber-300">
              G1
            </span>
            <span className="mt-0.5 text-[8px] font-bold text-rose-200">DRS</span>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider">
            <span ref={statusRef} className="text-rose-300">DRIFT READY</span>
            <span className="text-amber-300">F1</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-sm bg-slate-800 ring-1 ring-rose-500/30">
            <div ref={boostBarRef} className="h-full w-0 bg-rose-400" />
          </div>
        </div>
        </div>
      </div>
    );
  }

  if (carId === 'starlight-gt') {
    return (
      <div className="flex flex-col items-end">
        {renderShiftStrip()}
        <div className="pointer-events-none flex h-[126px] w-[206px] shrink-0 flex-col justify-between rounded-2xl bg-indigo-950/92 p-3 text-purple-50 shadow-2xl ring-2 ring-purple-400/65 sm:h-[136px] sm:w-[232px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <div className="flex items-baseline gap-1">
              <span ref={mphRef} className="font-display tabular-nums text-4xl font-extrabold leading-none text-amber-300 sm:text-[42px]">
                0
              </span>
              <span className="text-[10px] font-bold text-purple-300">MPH</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[10px] font-bold text-purple-200/80">
              <span>YAW <span ref={driftRef} className="font-display tabular-nums text-white">0°</span></span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span ref={gearRef} className="rounded-lg bg-purple-500/25 px-2.5 py-1 font-display text-sm font-extrabold text-amber-300 ring-1 ring-amber-300/45">
              G1
            </span>
            <span className="text-[9px] font-bold text-purple-300">PLASMA</span>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider">
            <span ref={statusRef} className="text-purple-200">DRIFT READY</span>
            <span className="text-amber-300">GT</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-purple-950 ring-1 ring-purple-400/40">
            <div ref={boostBarRef} className="h-full w-0 rounded-full bg-purple-400" />
          </div>
        </div>
        </div>
      </div>
    );
  }

  if (
    carId === 'phantom-drift' ||
    carId === 'magma-buggy' ||
    carId === 'aurora-valkyrie' ||
    carId === 'solaris-ronin' ||
    carId === 'celestial-apex' ||
    carId === 'nebula-phantom' ||
    carId === 'chrono-hyperion' ||
    carId === 'omega-sovereign' ||
    carId === 'apex-monarch'
  ) {
    const theme =
      carId === 'phantom-drift'
        ? { bg: 'bg-teal-950/90', ring: 'ring-teal-400/60', mph: 'text-teal-300', accent: 'text-teal-200', badge: 'STEALTH', bar: 'bg-teal-400' }
        : carId === 'magma-buggy'
          ? { bg: 'bg-stone-950/92', ring: 'ring-orange-500/65', mph: 'text-orange-400', accent: 'text-amber-300', badge: 'MAGMA', bar: 'bg-orange-500' }
          : carId === 'aurora-valkyrie'
            ? { bg: 'bg-slate-950/90', ring: 'ring-sky-300/65', mph: 'text-sky-300', accent: 'text-cyan-200', badge: 'LMP', bar: 'bg-sky-400' }
            : carId === 'solaris-ronin'
              ? { bg: 'bg-rose-950/90', ring: 'ring-amber-400/65', mph: 'text-amber-300', accent: 'text-yellow-200', badge: 'RONIN', bar: 'bg-amber-400' }
              : carId === 'nebula-phantom'
                ? { bg: 'bg-fuchsia-950/92', ring: 'ring-fuchsia-400/75', mph: 'text-fuchsia-300', accent: 'text-pink-200', badge: 'NEBULA', bar: 'bg-fuchsia-400' }
                : carId === 'chrono-hyperion'
                  ? { bg: 'bg-slate-950/94', ring: 'ring-teal-300/75', mph: 'text-teal-300', accent: 'text-amber-200', badge: 'CHRONO', bar: 'bg-teal-400' }
                  : carId === 'omega-sovereign'
                    ? { bg: 'bg-slate-950/94', ring: 'ring-yellow-300/85', mph: 'text-yellow-300', accent: 'text-rose-200', badge: 'OMEGA', bar: 'bg-yellow-300' }
                    : carId === 'apex-monarch'
                      ? { bg: 'bg-[#090d16]/96', ring: 'ring-yellow-400/90', mph: 'text-yellow-300', accent: 'text-amber-200', badge: 'MONARCH', bar: 'bg-yellow-400' }
                      : { bg: 'bg-blue-950/92', ring: 'ring-yellow-300/75', mph: 'text-yellow-300', accent: 'text-sky-200', badge: 'APEX', bar: 'bg-yellow-300' };

    return (
      <div className="flex flex-col items-end">
        {renderShiftStrip()}
        <div className={`pointer-events-none flex h-[126px] w-[202px] shrink-0 flex-col justify-between rounded-2xl p-3 text-white shadow-2xl ring-2 sm:h-[136px] sm:w-[228px] ${theme.bg} ${theme.ring}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col">
              <div className="flex items-baseline gap-1">
                <span ref={mphRef} className={`font-display tabular-nums text-4xl font-extrabold leading-none sm:text-[42px] ${theme.mph}`}>
                  0
                </span>
                <span className={`text-[10px] font-bold ${theme.accent}`}>MPH</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-[10px] font-bold text-slate-300">
                <span>SLIP <span ref={driftRef} className="font-display tabular-nums text-white">0°</span></span>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1">
              <span ref={gearRef} className={`rounded-lg bg-white/10 px-2.5 py-1 font-display text-sm font-extrabold ring-1 ring-white/20 ${theme.mph}`}>
                G1
              </span>
              <span className={`text-[9px] font-bold tracking-wider ${theme.accent}`}>{theme.badge}</span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px] font-bold tracking-wider">
              <span ref={statusRef} className={theme.accent}>DRIFT READY</span>
              <span className={theme.mph}>{theme.badge}</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/40 ring-1 ring-white/15">
              <div ref={boostBarRef} className={`h-full w-0 rounded-full ${theme.bar}`} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Delivery Pickup: tough off-road digital cluster with live suspension tilt gauge!
  return (
    <div className="flex flex-col items-end">
      {renderShiftStrip()}
      <div className="pointer-events-none flex h-[126px] w-[202px] shrink-0 flex-col justify-between rounded-2xl bg-zinc-950/90 p-3 text-emerald-50 shadow-2xl ring-2 ring-emerald-500/50 sm:h-[136px] sm:w-[228px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <div className="flex items-baseline gap-1">
              <span ref={mphRef} className="font-display tabular-nums text-4xl font-extrabold leading-none text-emerald-400 sm:text-[42px]">
                0
              </span>
              <span className="text-[10px] font-bold text-amber-300">MPH</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold text-zinc-300">
              <span ref={gearRef} className="font-display font-bold text-amber-300">G1</span>
              <span aria-hidden="true">·</span>
              <span>Slip <span ref={driftRef} className="font-display tabular-nums text-white">0°</span></span>
            </div>
          </div>

          {/* Off-road suspension tilt indicator */}
          <div className="flex h-[62px] w-[62px] flex-col items-center justify-center rounded-xl bg-zinc-900 ring-1 ring-emerald-500/40">
            <div className="relative flex h-8 w-12 items-center justify-center overflow-hidden">
              <div className="absolute inset-x-0 h-[1px] bg-emerald-500/35" />
              <div ref={tiltIconRef} className="h-3 w-8 rounded-sm border-2 border-emerald-400 bg-emerald-500/20" />
            </div>
            <span ref={tiltDegRef} className="font-display tabular-nums text-[10px] font-bold text-emerald-300 leading-none">
              0°
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider">
            <span ref={statusRef} className="text-emerald-300">DRIFT READY</span>
            <span className="text-amber-400">4×4</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-sm bg-zinc-800">
            <div ref={boostBarRef} className="h-full w-0 bg-emerald-400" />
          </div>
        </div>
      </div>
    </div>
  );
});

CarDashboardBox.displayName = 'CarDashboardBox';
