import { forwardRef, useImperativeHandle, useRef } from 'react';
import { TelemetryFrame } from '../game/types';

export interface SpeedLinesHandle {
  updateTelemetry: (t: TelemetryFrame) => void;
}

/**
 * Pure GPU-composited radial speed-lines rush overlay.
 * Activates smoothly past 125 MPH, during Boost, HYPER-SNAP, or Sky-Float with zero React re-renders.
 */
export const SpeedLinesOverlay = forwardRef<SpeedLinesHandle>(function SpeedLinesOverlay(_, ref) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const raysRef = useRef<HTMLDivElement | null>(null);
  const lastOpRef = useRef(-1);
  const lastColRef = useRef('');

  useImperativeHandle(ref, () => ({
    updateTelemetry(t: TelemetryFrame) {
      const root = rootRef.current;
      const rays = raysRef.current;
      if (!root || !rays) return;

      let targetOp = 0;
      if (t.phaseBlinkActive) targetOp = 0.78;
      else if (t.hyperSnapActive) targetOp = 0.72;
      else if (t.boostActive) targetOp = 0.56;
      else if (t.skyFloating) targetOp = 0.42;
      else if (t.speedMph > 125) targetOp = Math.min(0.42, ((t.speedMph - 125) / 110) * 0.42);

      const rounded = Math.round(targetOp * 50) / 50;
      if (rounded !== lastOpRef.current) {
        lastOpRef.current = rounded;
        root.style.opacity = String(rounded);
      }

      const col = t.phaseBlinkActive
        ? 'rgba(103, 232, 249, 0.55)'
        : t.hyperSnapActive
          ? 'rgba(192, 132, 252, 0.58)'
          : t.boostActive
            ? 'rgba(251, 191, 36, 0.5)'
            : t.skyFloating
              ? 'rgba(56, 189, 248, 0.48)'
              : 'rgba(226, 232, 240, 0.36)';
      if (col !== lastColRef.current) {
        lastColRef.current = col;
        rays.style.background = `repeating-conic-gradient(from 0deg, ${col} 0deg 1.1deg, transparent 1.1deg 7.5deg, ${col} 7.5deg 8.2deg, transparent 8.2deg 15deg)`;
      }
    },
  }));

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden opacity-0 transition-opacity duration-150 will-change-transform"
    >
      <div
        ref={raysRef}
        className="animate-crate-rays absolute left-1/2 top-1/2 h-[180vmax] w-[180vmax] -translate-x-1/2 -translate-y-1/2"
        style={{
          animationDuration: '18s',
          WebkitMaskImage: 'radial-gradient(ellipse at center, transparent 38%, rgba(0,0,0,0.85) 68%, rgba(0,0,0,1) 100%)',
          maskImage: 'radial-gradient(ellipse at center, transparent 38%, rgba(0,0,0,0.85) 68%, rgba(0,0,0,1) 100%)',
        }}
      />
    </div>
  );
});
