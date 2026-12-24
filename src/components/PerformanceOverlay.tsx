import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Activity, Battery, Cpu, GripHorizontal, SlidersHorizontal, Sparkles, Zap } from 'lucide-react';
import {
  FpsTarget,
  GraphicsQuality,
  OverlayMode,
  OverlaySettings,
  PerfAssistantActionId,
  PerformanceSnapshot,
} from '../game/types';

export interface PerformanceOverlayHandle {
  updateTelemetry: (snap: PerformanceSnapshot) => void;
}

interface PerformanceOverlayProps {
  settings: OverlaySettings;
  fallbackFps: number;
  fallbackFrameMs: number;
  fpsTarget: FpsTarget;
  quality: GraphicsQuality;
  renderWidth: number;
  renderHeight: number;
  renderScalePct: number;
  onOverlayChange: (patch: Partial<OverlaySettings>) => void;
  onApplyAction: (actionId: PerfAssistantActionId) => void;
  onOpenPerfSettings: () => void;
}

const MODE_ORDER: readonly OverlayMode[] = ['minimal', 'detailed', 'advanced'];

export const PerformanceOverlay = forwardRef<PerformanceOverlayHandle, PerformanceOverlayProps>(
  (
    {
      settings,
      fallbackFps,
      fallbackFrameMs,
      fpsTarget,
      quality,
      renderWidth,
      renderHeight,
      renderScalePct,
      onOverlayChange,
      onApplyAction,
      onOpenPerfSettings,
    },
    ref,
  ) => {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const fpsRef = useRef<HTMLSpanElement | null>(null);
    const msRef = useRef<HTMLSpanElement | null>(null);
    const scaleBadgeRef = useRef<HTMLSpanElement | null>(null);
    const avgLowRef = useRef<HTMLSpanElement | null>(null);
    const stabilityRef = useRef<HTMLSpanElement | null>(null);
    const batteryRef = useRef<HTMLSpanElement | null>(null);
    const memoryRef = useRef<HTMLSpanElement | null>(null);
    const effectsRef = useRef<HTMLSpanElement | null>(null);
    const resRef = useRef<HTMLSpanElement | null>(null);
    const assistantTextRef = useRef<HTMLSpanElement | null>(null);
    const assistantBtnRef = useRef<HTMLButtonElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const activeActionRef = useRef<PerfAssistantActionId | null>(null);
    const dragRef = useRef<{
      pointerId: number;
      startClientX: number;
      startClientY: number;
      baseOffsetX: number;
      baseOffsetY: number;
      curOffsetX: number;
      curOffsetY: number;
      moved: boolean;
    } | null>(null);

    useEffect(() => {
      if (rootRef.current) {
        rootRef.current.style.transform = `translate3d(${settings.offsetX}px, ${settings.offsetY}px, 0)`;
      }
    }, [settings.offsetX, settings.offsetY]);

    useImperativeHandle(ref, () => ({
      updateTelemetry: (snap: PerformanceSnapshot) => {
        if (!settings.enabled) return;

        if (fpsRef.current) {
          fpsRef.current.textContent = `${snap.currentFps} FPS`;
          fpsRef.current.style.color =
            snap.currentFps >= snap.fpsTarget * 0.85
              ? '#6ee7b7'
              : snap.currentFps >= 45
                ? '#fcd34d'
                : '#fda4af';
        }

        if (msRef.current) {
          msRef.current.textContent = `${snap.frameMs.toFixed(1)}ms`;
        }

        if (scaleBadgeRef.current) {
          scaleBadgeRef.current.textContent =
            snap.renderScalePct < 100
              ? `${snap.quality.toUpperCase()} · ${snap.renderScalePct}%`
              : snap.quality.toUpperCase();
        }

        if (avgLowRef.current) {
          avgLowRef.current.textContent = `AVG ${snap.avgFps} · 1% ${snap.low1Fps}`;
        }

        if (stabilityRef.current) {
          stabilityRef.current.textContent = `${snap.stabilityPct}% steady`;
          stabilityRef.current.style.color =
            snap.stabilityPct >= 88 ? '#6ee7b7' : snap.stabilityPct >= 72 ? '#fcd34d' : '#fda4af';
        }

        if (batteryRef.current) {
          batteryRef.current.textContent =
            snap.batteryPct !== null
              ? `${snap.batteryPct}%${snap.batteryCharging ? ' ⚡' : ''}`
              : 'N/A';
        }

        if (memoryRef.current) {
          memoryRef.current.textContent = snap.memoryMb !== null ? `${snap.memoryMb} MB` : 'N/A';
        }

        if (effectsRef.current) {
          effectsRef.current.textContent = `${snap.activeParticles} FX · ${snap.activeRings}R`;
        }

        if (resRef.current && snap.renderWidth > 0 && snap.renderHeight > 0) {
          resRef.current.textContent = `${snap.renderWidth}×${snap.renderHeight} (${snap.renderScalePct}%)`;
        }

        const primaryAlert =
          snap.assistantAlerts.find((a) => a.severity === 'warn' || a.severity === 'critical') ??
          snap.assistantAlerts.find((a) => a.severity === 'info') ??
          snap.assistantAlerts[0];

        if (assistantTextRef.current) {
          assistantTextRef.current.textContent = snap.autoOptimized
            ? snap.assistantStatus
            : primaryAlert?.title ?? snap.assistantStatus;
          assistantTextRef.current.style.color =
            primaryAlert?.severity === 'warn' || primaryAlert?.severity === 'critical'
              ? '#fcd34d'
              : primaryAlert?.severity === 'info'
                ? '#7dd3fc'
                : '#a7f3d0';
        }

        if (assistantBtnRef.current) {
          if (primaryAlert?.actionId && primaryAlert.actionLabel) {
            activeActionRef.current = primaryAlert.actionId;
            assistantBtnRef.current.textContent = primaryAlert.actionLabel;
            assistantBtnRef.current.style.display = 'inline-flex';
          } else {
            activeActionRef.current = null;
            assistantBtnRef.current.style.display = 'none';
          }
        }

        const canvas = canvasRef.current;
        if (canvas && settings.mode === 'advanced' && settings.showGraph) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            ctx.clearRect(0, 0, w, h);

            const maxScale = Math.max(snap.fpsTarget + 10, 75);
            const targetY = Math.round(h - (snap.fpsTarget / maxScale) * (h - 6) - 3);

            // Target FPS dashed guide line
            ctx.save();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(0, targetY);
            ctx.lineTo(w, targetY);
            ctx.stroke();
            ctx.restore();

            const n = snap.historyLen;
            if (n >= 2) {
              ctx.beginPath();
              for (let i = 0; i < n; i++) {
                const x = (i / Math.max(1, n - 1)) * w;
                const val = Math.min(maxScale, Math.max(0, snap.historyFps[i]));
                const y = h - (val / maxScale) * (h - 6) - 3;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.strokeStyle =
                snap.currentFps >= snap.fpsTarget * 0.85
                  ? '#34d399'
                  : snap.currentFps >= 45
                    ? '#fbbf24'
                    : '#fb7185';
              ctx.lineWidth = 1.75;
              ctx.stroke();

              // Subtle area fill
              ctx.lineTo(w, h);
              ctx.lineTo(0, h);
              ctx.closePath();
              ctx.fillStyle =
                snap.currentFps >= snap.fpsTarget * 0.85
                  ? 'rgba(52, 211, 153, 0.16)'
                  : snap.currentFps >= 45
                    ? 'rgba(251, 191, 36, 0.16)'
                    : 'rgba(251, 113, 133, 0.18)';
              ctx.fill();
            }
          }
        }
      },
    }));

    if (!settings.enabled) return null;

    const cycleMode = () => {
      const next = MODE_ORDER[(MODE_ORDER.indexOf(settings.mode) + 1) % MODE_ORDER.length];
      onOverlayChange({ mode: next });
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        baseOffsetX: settings.offsetX,
        baseOffsetY: settings.offsetY,
        curOffsetX: settings.offsetX,
        curOffsetY: settings.offsetY,
        moved: false,
      };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const d = dragRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      const dx = e.clientX - d.startClientX;
      const dy = e.clientY - d.startClientY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) d.moved = true;
      const maxX = Math.max(80, window.innerWidth - 200);
      const maxY = Math.max(80, window.innerHeight - 160);
      d.curOffsetX = Math.round(Math.max(-24, Math.min(maxX, d.baseOffsetX + dx)));
      d.curOffsetY = Math.round(Math.max(-56, Math.min(maxY, d.baseOffsetY + dy)));
      if (rootRef.current) {
        rootRef.current.style.transform = `translate3d(${d.curOffsetX}px, ${d.curOffsetY}px, 0)`;
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      const d = dragRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      dragRef.current = null;
      if (d.moved) {
        onOverlayChange({ offsetX: d.curOffsetX, offsetY: d.curOffsetY });
      }
    };

    const fallbackColor =
      fallbackFps >= fpsTarget * 0.85
        ? '#6ee7b7'
        : fallbackFps >= 45
          ? '#fcd34d'
          : '#fda4af';

    const showDetailed = settings.mode === 'detailed' || settings.mode === 'advanced';
    const showAdvanced = settings.mode === 'advanced';

    return (
      <div
        ref={rootRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="safe-x pointer-events-auto fixed left-3 top-[68px] z-25 flex max-w-[264px] cursor-grab flex-col gap-1.5 rounded-2xl bg-slate-950/82 px-2.5 py-1.5 text-white shadow-xl ring-1 ring-white/14 active:cursor-grabbing sm:left-4 sm:top-[74px]"
        style={{
          transform: `translate3d(${settings.offsetX}px, ${settings.offsetY}px, 0)`,
          touchAction: 'none',
        }}
      >
        {/* Top Row: Always-crisp Minimal Telemetry + Mode Cycle & Settings */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-display tabular-nums text-[11px] font-extrabold tracking-wide">
            <GripHorizontal className="h-3 w-3 shrink-0 text-slate-500" />
            {settings.showFps && (
              <span ref={fpsRef} style={{ color: fallbackColor }}>
                {fallbackFps} FPS
              </span>
            )}
            {settings.showFrameTime && (
              <>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span ref={msRef} className="text-slate-200">
                  {fallbackFrameMs.toFixed(1)}ms
                </span>
              </>
            )}
            <span className="text-white/25" aria-hidden="true">·</span>
            <span ref={scaleBadgeRef} className="text-sky-300">
              {renderScalePct < 100
                ? `${quality.toUpperCase()} · ${renderScalePct}%`
                : quality.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={cycleMode}
              title={`Overlay Mode: ${settings.mode} (tap to switch)`}
              className="rounded-md bg-white/10 px-1.5 py-0.5 font-display text-[9px] font-extrabold uppercase tracking-wider text-sky-200 transition hover:bg-white/20 active:scale-95"
            >
              {settings.mode === 'minimal' ? 'MIN' : settings.mode === 'detailed' ? 'DET' : 'PRO'}
            </button>
            <button
              type="button"
              onClick={onOpenPerfSettings}
              aria-label="Open performance settings"
              className="flex h-5 w-5 items-center justify-center rounded-md bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white active:scale-95"
            >
              <SlidersHorizontal className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Detailed Metrics Row */}
        {showDetailed && (
          <div className="flex flex-col gap-1 border-t border-white/10 pt-1 text-[10px] font-bold">
            {(settings.showAvgLow || settings.showBattery) && (
              <div className="flex items-center justify-between gap-2 tabular-nums">
                {settings.showAvgLow ? (
                  <span ref={avgLowRef} className="font-display text-slate-200">
                    AVG {fallbackFps} · 1% {fallbackFps}
                  </span>
                ) : (
                  <span />
                )}
                {settings.showBattery && (
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <Battery className="h-3 w-3 text-emerald-300" />
                    <span ref={batteryRef}>N/A</span>
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 tabular-nums text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Activity className="h-3 w-3 text-sky-300" />
                <span ref={stabilityRef} className="text-emerald-300">100% steady</span>
              </span>
              {settings.showEffects && (
                <span ref={effectsRef} className="inline-flex items-center gap-1 text-cyan-200">
                  0 FX · 0R
                </span>
              )}
            </div>
          </div>
        )}

        {/* Advanced Live Graph + Memory + Render Resolution */}
        {showAdvanced && (
          <div className="flex flex-col gap-1.5 border-t border-white/10 pt-1.5 text-[10px] font-bold">
            {settings.showGraph && (
              <canvas
                ref={canvasRef}
                width={236}
                height={38}
                className="h-[38px] w-full rounded-lg bg-slate-900/90 ring-1 ring-white/10"
              />
            )}
            <div className="flex items-center justify-between gap-2 tabular-nums text-slate-300">
              {settings.showMemory && (
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3 w-3 text-purple-300" />
                  <span ref={memoryRef}>N/A</span>
                </span>
              )}
              <span ref={resRef} className="ml-auto text-slate-400">
                {renderWidth > 0 && renderHeight > 0
                  ? `${renderWidth}×${renderHeight} (${renderScalePct}%)`
                  : `${renderScalePct}%`}
              </span>
            </div>
          </div>
        )}

        {/* Smart AI Performance Assistant Line (Detailed & Advanced) */}
        {showDetailed && settings.showAssistant && (
          <div className="flex items-center justify-between gap-1.5 border-t border-white/10 pt-1 text-[10px]">
            <div className="flex min-w-0 items-center gap-1">
              <Sparkles className="h-3 w-3 shrink-0 text-amber-300" />
              <span ref={assistantTextRef} className="truncate font-semibold text-emerald-200">
                Optimal frame pacing
              </span>
            </div>
            <button
              ref={assistantBtnRef}
              type="button"
              style={{ display: 'none' }}
              onClick={() => {
                if (activeActionRef.current) onApplyAction(activeActionRef.current);
              }}
              className="shrink-0 items-center gap-0.5 rounded-md bg-amber-400 px-1.5 py-0.5 font-display text-[9px] font-extrabold text-slate-950 transition hover:bg-amber-300 active:scale-95"
            >
              <Zap className="h-2.5 w-2.5" />
              Optimize
            </button>
          </div>
        )}
      </div>
    );
  },
);

PerformanceOverlay.displayName = 'PerformanceOverlay';
