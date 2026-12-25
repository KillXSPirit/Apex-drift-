import React, { useEffect, useState } from 'react';
import { BookOpen, Sparkles, X, Zap } from 'lucide-react';
import { GUIDE_ENTRIES, GuideCategory, GuideDemoId, GuideEntry } from '../game/types';

interface TrickBookModalProps {
  onClose: () => void;
}

/** Smooth looping animated preview showing BOTH car motion and synchronized steering wheel input */
const GuidePreviewStage: React.FC<{ entry: GuideEntry }> = ({ entry }) => {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const cycleSec = entry.id === 'tornado-720' || entry.id === 'drift-combo' ? 3.2 : 2.6;
      setPhase(((now - start) * 0.001) % cycleSec / cycleSec);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [entry.id]);

  // Compute demo-specific car transform, trail FX, wheel angle, and cue label
  let carX = 95;
  let carY = 74;
  let carRot = 0;
  let carScaleX = 1;
  let carScaleY = 1;
  let carOpacity = 1;
  let wheelDeg = 0;
  let cueLabel = 'HOLD';
  let showGhost = false;
  let showRing = false;
  let ringR = 14;
  let ringOpacity = 0;
  let ringColor = entry.accent;
  let carColor = '#f43f5e';
  let showRamp = false;
  let showCurb = false;
  let showRival = false;

  const p = phase;

  switch (entry.id as GuideDemoId) {
    case 'spin-360': {
      showRamp = true;
      carX = 24 + p * 170;
      const airT = Math.max(0, Math.min(1, (p - 0.18) / 0.62));
      carY = 82 - Math.sin(airT * Math.PI) * 46;
      carRot = airT > 0 && airT < 1 ? airT * 360 : 0;
      wheelDeg = airT > 0 && airT < 0.92 ? 85 : 0;
      cueLabel = airT > 0 && airT < 0.9 ? 'HOLD RIGHT' : airT >= 0.9 ? 'LAND!' : 'HIT RAMP';
      if (airT > 0.85) {
        showRing = true;
        ringR = 10 + ((airT - 0.85) / 0.15) * 32;
        ringOpacity = 1 - (airT - 0.85) / 0.15;
      }
      break;
    }
    case 'tornado-720': {
      showRamp = true;
      carX = 24 + p * 170;
      const airT = Math.max(0, Math.min(1, (p - 0.14) / 0.72));
      carY = 84 - Math.sin(airT * Math.PI) * 52;
      carRot = airT > 0 && airT < 1 ? airT * 720 : 0;
      wheelDeg = airT > 0 && airT < 0.94 ? -96 : 0;
      cueLabel = airT > 0 && airT < 0.92 ? 'PIN FULL!' : airT >= 0.92 ? '+45 COINS' : 'BOOST!';
      if (airT > 0.15 && airT < 0.95) {
        showRing = true;
        ringR = 14 + Math.sin(airT * Math.PI * 4) * 14 + 8;
        ringOpacity = 0.65;
      }
      break;
    }
    case 'barrel-roll': {
      showRamp = true;
      carX = 24 + p * 170;
      const airT = Math.max(0, Math.min(1, (p - 0.16) / 0.68));
      carY = 84 - Math.sin(airT * Math.PI) * 48;
      // Fake crisp 3D barrel roll squash across Y while translating
      carScaleY = airT > 0 && airT < 1 ? Math.cos(airT * Math.PI * 2) : 1;
      carRot = airT > 0 && airT < 1 ? Math.sin(airT * Math.PI * 2) * 14 : 0;
      if (p < 0.34) {
        wheelDeg = -80;
        cueLabel = 'FLICK L';
      } else if (p < 0.54) {
        wheelDeg = 80;
        cueLabel = 'FLICK R';
      } else if (p < 0.76) {
        wheelDeg = -80;
        cueLabel = 'FLICK L!';
      } else {
        wheelDeg = 0;
        cueLabel = 'BARREL ROLL!';
        showRing = true;
        ringR = 12 + ((p - 0.76) / 0.24) * 34;
        ringOpacity = 1 - (p - 0.76) / 0.24;
      }
      break;
    }
    case 'drift-combo': {
      carX = 32 + p * 155;
      carY = 66 + Math.sin(p * Math.PI * 3) * 20;
      carRot = Math.cos(p * Math.PI * 3) * 28;
      wheelDeg = Math.cos(p * Math.PI * 3) * 72;
      const chainNum = p < 0.33 ? 1 : p < 0.66 ? 2 : 3;
      cueLabel = chainNum < 3 ? `DRIFT ×${chainNum}` : 'COMBO ×3!';
      if (chainNum === 3 && p > 0.72) {
        showRing = true;
        ringR = 10 + ((p - 0.72) / 0.28) * 34;
        ringOpacity = 1 - (p - 0.72) / 0.28;
      }
      break;
    }
    case 'hyper-snap': {
      carX = 24 + (p < 0.45 ? p * 95 : 42.75 + (p - 0.45) * 270);
      carY = 68;
      if (p < 0.38) {
        carRot = 24;
        wheelDeg = 72;
        cueLabel = 'CHARGE...';
      } else if (p < 0.52) {
        carRot = 0;
        wheelDeg = 0;
        cueLabel = 'RELEASE!';
      } else {
        carRot = -18;
        wheelDeg = -86;
        carColor = '#a855f7';
        cueLabel = 'FLICK OPP!';
        showRing = true;
        ringR = 10 + ((p - 0.52) / 0.48) * 38;
        ringOpacity = Math.max(0, 1 - (p - 0.52) / 0.48);
      }
      break;
    }
    case 'curb-launch': {
      showCurb = true;
      carX = 28 + p * 160;
      if (p < 0.36) {
        carY = 82;
        wheelDeg = -64;
        cueLabel = 'HUG CURB';
      } else if (p < 0.44) {
        carY = 86;
        carScaleY = 0.66;
        carScaleX = 1.2;
        wheelDeg = -70;
        cueLabel = 'SQUASH!';
      } else {
        const launchT = (p - 0.44) / 0.56;
        carY = 82 - Math.sin(launchT * Math.PI) * 52;
        carRot = -18 + launchT * 24;
        wheelDeg = 42;
        cueLabel = 'LAUNCHED!';
        showRing = true;
        ringR = 10 + Math.min(1, launchT * 2) * 30;
        ringOpacity = Math.max(0, 1 - launchT * 2);
      }
      break;
    }
    case 'sky-fling': {
      showRamp = true;
      carX = 22 + p * 185;
      if (p < 0.25) {
        carY = 82;
        wheelDeg = 88;
        cueLabel = 'BOOST + LOCK';
      } else {
        const ft = (p - 0.25) / 0.75;
        carY = 80 - Math.sin(ft * Math.PI) * 62;
        carRot = ft * 360 - 20;
        wheelDeg = 94;
        carColor = '#f472b6';
        cueLabel = 'SKY FLING!';
        showRing = true;
        ringR = 12 + Math.min(1, ft * 1.8) * 38;
        ringOpacity = Math.max(0, 1 - ft * 1.5);
      }
      break;
    }
    case 'phase-blink': {
      showRival = true;
      if (p < 0.36) {
        carX = 36 + p * 48;
        carY = 68;
        wheelDeg = p < 0.18 ? -75 : 75;
        cueLabel = p < 0.18 ? 'FLICK L' : 'FLICK R!';
      } else if (p < 0.72) {
        showGhost = true;
        carX = 148;
        carY = 68;
        carOpacity = 0.5;
        carColor = '#22d3ee';
        wheelDeg = 0;
        cueLabel = 'BLINK +32M!';
        showRing = true;
        ringR = 10 + ((p - 0.36) / 0.36) * 34;
        ringOpacity = 1 - (p - 0.36) / 0.36;
      } else {
        carX = 148 + (p - 0.72) * 140;
        carY = 68;
        wheelDeg = 0;
        cueLabel = 'GHOST CLEAR';
      }
      break;
    }
    case 'mega-hop': {
      carX = 24 + p * 168;
      // Three bouncy chained parabolic arcs
      const bounceP = (p * 2.5) % 1;
      const onGround = bounceP < 0.08 || bounceP > 0.92;
      carY = 82 - Math.sin(bounceP * Math.PI) * 38;
      carScaleY = onGround ? 0.72 : 1;
      carScaleX = onGround ? 1.18 : 1;
      wheelDeg = onGround ? 76 : Math.sin(p * Math.PI * 6) * 28;
      cueLabel = onGround ? 'FLICK NOW!' : 'MEGA-HOP!';
      if (onGround) {
        showRing = true;
        ringR = 24;
        ringOpacity = 0.85;
      }
      break;
    }
    case 'apex-perfect': {
      showCurb = true;
      carX = 28 + p * 158;
      const apexP = Math.sin(p * Math.PI);
      carY = 78 - apexP * 24;
      carRot = Math.cos(p * Math.PI) * 26;
      wheelDeg = p < 0.5 ? -72 : 34;
      if (p < 0.36) {
        cueLabel = 'DIVE INSIDE';
      } else if (p < 0.68) {
        cueLabel = 'APEX HIT!';
        carColor = '#22c55e';
        showRing = true;
        ringR = 12 + ((p - 0.36) / 0.32) * 30;
        ringOpacity = 1 - (p - 0.36) / 0.32;
      } else {
        cueLabel = 'POWER OUT!';
        carColor = '#4ade80';
      }
      break;
    }
    case 'slip-cancel': {
      carX = 22 + (p < 0.42 ? p * 115 : 48.3 + (p - 0.42) * 255);
      carY = 72;
      if (p < 0.24) {
        carRot = 24;
        wheelDeg = 76;
        cueLabel = 'DRIFT';
      } else if (p < 0.42) {
        carRot = 10;
        wheelDeg = -78;
        cueLabel = 'TAP OPP!';
      } else {
        carRot = 0;
        wheelDeg = 0;
        carColor = '#38bdf8';
        cueLabel = 'SLIP-CANCEL!';
        showRing = true;
        ringR = 10 + ((p - 0.42) / 0.58) * 36;
        ringOpacity = Math.max(0, 1 - (p - 0.42) / 0.58);
      }
      break;
    }
    case 'ghost-vault': {
      showRamp = true;
      carX = 20 + p * 180;
      const airT = Math.max(0, Math.min(1, (p - 0.14) / 0.72));
      carY = 82 - Math.sin(airT * Math.PI) * 56;
      if (airT > 0.28 && airT < 0.78) {
        showGhost = true;
        carOpacity = 0.55;
        carColor = '#c084fc';
        carRot = (airT - 0.28) * 720;
        wheelDeg = airT < 0.48 ? -88 : 88;
        cueLabel = 'GHOST VAULT!';
        showRing = true;
        ringR = 14 + Math.sin(airT * Math.PI * 3) * 14 + 8;
        ringOpacity = 0.75;
      } else if (airT <= 0.28) {
        wheelDeg = airT > 0 ? -82 : 0;
        cueLabel = airT > 0 ? 'FLICK AIR!' : 'LAUNCH!';
      } else {
        wheelDeg = 0;
        cueLabel = 'VAULT BOOST!';
        carColor = '#e879f9';
      }
      break;
    }
    case 'aero-slingshot': {
      showRamp = true;
      carX = 18 + p * 190;
      const airT = Math.max(0, Math.min(1, (p - 0.16) / 0.72));
      carY = 84 - Math.sin(airT * Math.PI) * 58;
      carRot = airT > 0 && airT < 1 ? -18 + airT * 30 : 0;
      wheelDeg = 0;
      if (p < 0.24) {
        cueLabel = 'BOOST RAMP';
      } else if (p < 0.76) {
        cueLabel = 'AERO SURGE!';
        carColor = '#2dd4bf';
        showRing = true;
        ringR = 12 + airT * 32;
        ringOpacity = Math.max(0, 1 - airT * 0.85);
      } else {
        cueLabel = '+35 COINS!';
        carColor = '#14b8a6';
      }
      break;
    }
    case 'void-rewind': {
      carY = 72;
      if (p < 0.2) {
        carX = 28 + p * 110;
        wheelDeg = -84;
        cueLabel = 'FLICK L';
      } else if (p < 0.36) {
        carX = 50 + (p - 0.2) * 110;
        wheelDeg = 84;
        cueLabel = 'FLICK R';
      } else if (p < 0.5) {
        carX = 68 + (p - 0.36) * 110;
        wheelDeg = -84;
        cueLabel = 'FLICK L!';
      } else {
        carX = 152 + (p - 0.5) * 90;
        showGhost = true;
        carOpacity = 0.65;
        carColor = '#fde047';
        wheelDeg = 0;
        cueLabel = 'VOID REWIND!';
        showRing = true;
        ringR = 14 + ((p - 0.5) / 0.5) * 38;
        ringOpacity = Math.max(0, 1 - (p - 0.5) / 0.5);
      }
      break;
    }
    case 'ramp-trim': {
      showRamp = true;
      if (p < 0.36) {
        const d = p / 0.36;
        carX = 16 + d * 56;
        carY = 22 + d * d * 52;
        carRot = 18 - d * 14;
        wheelDeg = 0;
        cueLabel = 'DROP TO RAMP';
      } else {
        const u = (p - 0.36) / 0.64;
        carX = 72 + u * 124;
        carY = 74 - Math.sin(u * Math.PI * 0.85) * 58;
        carRot = -24 + u * 28;
        wheelDeg = u < 0.35 ? 18 : 0;
        carColor = '#fb923c';
        cueLabel = u < 0.65 ? 'RAMP TRIM!' : '+40 COINS!';
        showRing = true;
        ringR = 12 + u * 38;
        ringOpacity = Math.max(0, 1 - u * 0.9);
      }
      break;
    }
  }

  return (
    <div className="relative flex w-full flex-col gap-3 rounded-2xl bg-slate-950 p-3.5 ring-1 ring-white/15 sm:flex-row sm:items-center">
      {/* Animated Car Demo Stage */}
      <div className="relative h-[118px] flex-1 overflow-hidden rounded-xl bg-slate-900 ring-1 ring-white/10">
        <svg viewBox="0 0 210 112" className="h-full w-full">
          {/* Sky/Track backdrop grid */}
          <line x1="0" y1="88" x2="210" y2="88" stroke="rgba(148,163,184,0.35)" strokeWidth="2" />
          <line x1="0" y1="94" x2="210" y2="94" stroke="rgba(148,163,184,0.18)" strokeWidth="1" strokeDasharray="8 6" />

          {/* Optional Ramp wedge */}
          {showRamp && (
            <polygon points="48,88 86,88 86,62" fill="#f97316" opacity="0.88" />
          )}

          {/* Optional Red-White inner Curb */}
          {showCurb && (
            <g>
              <rect x="64" y="80" width="16" height="8" fill="#ef4444" />
              <rect x="80" y="80" width="16" height="8" fill="#f8fafc" />
              <rect x="96" y="80" width="16" height="8" fill="#ef4444" />
              <rect x="112" y="80" width="16" height="8" fill="#f8fafc" />
            </g>
          )}

          {/* Optional Rival Car for Phase Blink */}
          {showRival && (
            <g transform="translate(106, 68)">
              <rect x="-15" y="-8" width="30" height="16" rx="4" fill="#fb923c" />
              <rect x="-7" y="-6" width="14" height="12" rx="2" fill="#0f172a" />
            </g>
          )}

          {/* Ghost departure silhouette for Phase Blink */}
          {showGhost && (
            <g transform="translate(52, 68)" opacity="0.35">
              <rect x="-15" y="-8" width="30" height="16" rx="4" fill="#22d3ee" stroke="#a5f3fc" strokeDasharray="3 2" />
              <line x1="18" y1="0" x2="82" y2="0" stroke="#22d3ee" strokeWidth="2.5" strokeDasharray="5 4" />
            </g>
          )}

          {/* Shockwave Ring FX */}
          {showRing && (
            <circle
              cx={carX}
              cy={carY}
              r={ringR}
              fill="none"
              stroke={ringColor}
              strokeWidth="2.5"
              opacity={ringOpacity}
            />
          )}

          {/* Animated Player Car */}
          <g
            transform={`translate(${carX.toFixed(1)}, ${carY.toFixed(1)}) rotate(${carRot.toFixed(1)}) scale(${carScaleX.toFixed(2)}, ${carScaleY.toFixed(2)})`}
            opacity={carOpacity}
          >
            <rect x="-16" y="-8" width="32" height="15" rx="4" fill={carColor} stroke="#fff" strokeWidth="1" />
            <rect x="-8" y="-6" width="15" height="11" rx="2" fill="#0f172a" />
            <circle cx="-10" cy="7" r="3.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1" />
            <circle cx="10" cy="7" r="3.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1" />
            <polygon points="-16,-3 -25,0 -16,3" fill={entry.accent} opacity="0.85" />
          </g>
        </svg>

        <span
          className="pointer-events-none absolute left-2.5 top-2 text-[10px] font-extrabold tracking-wider uppercase"
          style={{ color: entry.accent }}
        >
          Live Preview
        </span>
      </div>

      {/* Synchronized Mini Steering Wheel Input Demo */}
      <div className="flex flex-row items-center justify-center gap-3 sm:w-[116px] sm:flex-col sm:gap-1.5">
        <div
          className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-slate-900 ring-1 ring-white/15"
        >
          <svg
            viewBox="0 0 80 80"
            className="h-[58px] w-[58px]"
            style={{ transform: `rotate(${wheelDeg.toFixed(1)}deg)` }}
          >
            <circle cx="40" cy="40" r="30" fill="none" stroke="#334155" strokeWidth="9" />
            <rect x="37" y="6" width="6" height="10" rx="2" fill={entry.accent} />
            <path d="M12 37 H68 V45 H12 Z" fill="#cbd5e1" />
            <path d="M36 44 H44 V68 H36 Z" fill="#94a3b8" />
            <circle cx="40" cy="40" r="10" fill="#0f172a" stroke={entry.accent} strokeWidth="2.5" />
          </svg>
        </div>
        <span
          className="font-display text-[11px] font-extrabold tracking-wide whitespace-nowrap"
          style={{ color: entry.accent }}
        >
          {cueLabel}
        </span>
      </div>
    </div>
  );
};

export const TrickBookModal: React.FC<TrickBookModalProps> = ({ onClose }) => {
  const [category, setCategory] = useState<GuideCategory>('trick');
  const trickCount = GUIDE_ENTRIES.filter((e) => e.category === 'trick').length;
  const glitchCount = GUIDE_ENTRIES.filter((e) => e.category === 'glitch').length;
  const filtered = GUIDE_ENTRIES.filter((e) => e.category === category);
  const [selectedId, setSelectedId] = useState<GuideDemoId>('spin-360');

  const activeEntry = filtered.find((e) => e.id === selectedId) ?? filtered[0];

  const handleSwitchCategory = (cat: GuideCategory) => {
    setCategory(cat);
    const first = GUIDE_ENTRIES.find((e) => e.category === cat);
    if (first) setSelectedId(first.id);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/76 p-4">
      <div className="animate-modal flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-slate-900 text-white shadow-2xl ring-1 ring-white/18">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-amber-300" />
            <h2 className="font-display text-xl font-extrabold tracking-wide">Trick &amp; Glitch Book</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Trick Book"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 px-5 pt-3.5">
          <button
            type="button"
            onClick={() => handleSwitchCategory('trick')}
            className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl font-display text-sm font-extrabold tracking-wider transition ${
              category === 'trick'
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'bg-white/8 text-slate-300 hover:bg-white/14'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            TRICKS ({trickCount})
          </button>
          <button
            type="button"
            onClick={() => handleSwitchCategory('glitch')}
            className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl font-display text-sm font-extrabold tracking-wider transition ${
              category === 'glitch'
                ? 'bg-purple-400 text-slate-950 shadow'
                : 'bg-white/8 text-slate-300 hover:bg-white/14'
            }`}
          >
            <Zap className="h-4 w-4" />
            GLITCHES ({glitchCount})
          </button>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
          {/* Selector Chips */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {filtered.map((item) => {
              const active = item.id === activeEntry.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl px-3 py-2 text-left transition active:scale-[0.98] ${
                    active
                      ? 'bg-white text-slate-950 shadow'
                      : 'bg-white/8 text-white hover:bg-white/14'
                  }`}
                >
                  <span className="text-xs font-extrabold leading-tight">{item.name}</span>
                  <span
                    className={`mt-0.5 text-[10px] font-bold ${active ? 'text-slate-600' : 'text-slate-400'}`}
                  >
                    {item.difficulty}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Animated Preview */}
          <GuidePreviewStage entry={activeEntry} />

          {/* Details & Steps */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-2xl font-extrabold" style={{ color: activeEntry.accent }}>
                {activeEntry.name}
              </h3>
              <span className="text-xs font-bold text-slate-300">
                {activeEntry.reward} · {activeEntry.difficulty}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-200">{activeEntry.summary}</p>

            <ol className="mt-1 space-y-1.5 text-sm text-slate-200">
              {activeEntry.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-xs font-extrabold text-slate-950"
                    style={{ backgroundColor: activeEntry.accent }}
                  >
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <p className="mt-1.5 text-xs font-semibold text-amber-200/90">
              Tip: {activeEntry.proTip}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
