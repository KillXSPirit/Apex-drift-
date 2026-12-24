import { forwardRef, useImperativeHandle, useRef } from 'react';

export interface MinimapSnapshot {
  points: ReadonlyArray<{ x: number; z: number }>;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  cars: Array<{ x: number; z: number; yaw: number; isPlayer: boolean; color: string }>;
  accentHex: string;
  boostActive: boolean;
}

export interface TrackMinimapHandle {
  draw: (snap: MinimapSnapshot) => void;
}

const SIZE_PX = 108;
const PAD_PX = 13;

/**
 * Ultra-lightweight, zero-re-render 2D motorsport track radar.
 * Draws onto a single cached HiDPI canvas throttled to ~20Hz inside the main telemetry stream.
 */
export const TrackMinimap = forwardRef<TrackMinimapHandle>(function TrackMinimap(_, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastDrawRef = useRef(0);
  const cachedPathRef = useRef<{ key: string; pts: Array<{ x: number; y: number }>; scale: number; minX: number; minZ: number; offX: number; offY: number } | null>(null);

  useImperativeHandle(ref, () => ({
    draw(snap: MinimapSnapshot) {
      const now = performance.now();
      if (now - lastDrawRef.current < 48) return; // ~20fps = virtually zero CPU cost!
      lastDrawRef.current = now;

      const canvas = canvasRef.current;
      if (!canvas || snap.points.length < 3) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetPx = Math.round(SIZE_PX * dpr);
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { minX, maxX, minZ, maxZ } = snap.bounds;
      const cacheKey = `${snap.points.length}:${minX.toFixed(0)}:${maxX.toFixed(0)}:${minZ.toFixed(0)}:${maxZ.toFixed(0)}`;
      let cached = cachedPathRef.current;
      if (!cached || cached.key !== cacheKey) {
        const spanX = Math.max(1, maxX - minX);
        const spanZ = Math.max(1, maxZ - minZ);
        const avail = SIZE_PX - PAD_PX * 2;
        const scale = avail / Math.max(spanX, spanZ);
        const drawW = spanX * scale;
        const drawH = spanZ * scale;
        const offX = PAD_PX + (avail - drawW) * 0.5;
        const offY = PAD_PX + (avail - drawH) * 0.5;
        const pts = snap.points.map((p) => ({
          x: offX + (p.x - minX) * scale,
          y: offY + (p.z - minZ) * scale,
        }));
        cached = { key: cacheKey, pts, scale, minX, minZ, offX, offY };
        cachedPathRef.current = cached;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, SIZE_PX, SIZE_PX);

      // Subtle radar concentric rings
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(SIZE_PX * 0.5, SIZE_PX * 0.5, SIZE_PX * 0.36, 0, Math.PI * 2);
      ctx.stroke();

      // Track outer neon glow ribbon
      const pts = cached.pts;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();

      ctx.strokeStyle = `${snap.accentHex}38`;
      ctx.lineWidth = 8.5;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.lineWidth = 5.2;
      ctx.stroke();

      ctx.strokeStyle = snap.boostActive ? '#fde047' : snap.accentHex;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Start / finish checkered marker dot
      const s0 = pts[0];
      const s1 = pts[1];
      const sAng = Math.atan2(s1.y - s0.y, s1.x - s0.x);
      ctx.save();
      ctx.translate(s0.x, s0.y);
      ctx.rotate(sAng);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -5.5, 3, 11);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-1.5, -2.5, 3, 2.5);
      ctx.fillRect(-1.5, 2.5, 3, 2.5);
      ctx.restore();

      // Draw rival dots first so player arrow always sits crisp on top
      let playerCar: { x: number; z: number; yaw: number; color: string } | null = null;
      for (let i = 0; i < snap.cars.length; i++) {
        const c = snap.cars[i];
        if (c.isPlayer) {
          playerCar = c;
          continue;
        }
        const mx = cached.offX + (c.x - cached.minX) * cached.scale;
        const my = cached.offY + (c.z - cached.minZ) * cached.scale;
        ctx.beginPath();
        ctx.arc(mx, my, 3.1, 0, Math.PI * 2);
        ctx.fillStyle = c.color;
        ctx.fill();
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Draw bright pulsing player chevron arrow
      if (playerCar) {
        const px = cached.offX + (playerCar.x - cached.minX) * cached.scale;
        const py = cached.offY + (playerCar.z - cached.minZ) * cached.scale;
        ctx.save();
        ctx.translate(px, py);
        // Three.js car faces -Z locally when yaw=0; rotate onto 2D XZ canvas
        ctx.rotate(-playerCar.yaw);
        ctx.beginPath();
        ctx.arc(0, 0, snap.boostActive ? 8.2 : 6.4, 0, Math.PI * 2);
        ctx.fillStyle = snap.boostActive ? 'rgba(250, 204, 21, 0.34)' : 'rgba(56, 189, 248, 0.28)';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, -6.2);
        ctx.lineTo(4.6, 4.4);
        ctx.lineTo(0, 2.2);
        ctx.lineTo(-4.6, 4.4);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = snap.boostActive ? '#f59e0b' : '#0284c7';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    },
  }));

  return (
    <div
      aria-hidden="true"
      className="safe-x pointer-events-none fixed left-0 top-[106px] z-20 ml-3 hidden flex-col items-center rounded-2xl bg-slate-950/76 p-1.5 ring-1 ring-white/15 shadow-2xl sm:ml-4 sm:flex"
    >
      <canvas
        ref={canvasRef}
        style={{ width: SIZE_PX, height: SIZE_PX }}
        className="block"
      />
      <span className="font-display text-[9px] font-extrabold uppercase tracking-[0.18em] text-slate-300/80">
        RADAR
      </span>
    </div>
  );
});
