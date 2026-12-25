import React, { useRef } from 'react';
import { Check, Move, RotateCcw, X } from 'lucide-react';
import { ControlLayoutSettings, DEFAULT_CONTROL_LAYOUT } from '../game/types';

interface ControlsLayoutEditorProps {
  layout: ControlLayoutSettings;
  onChange: (next: ControlLayoutSettings) => void;
  onReset: () => void;
  onDone: () => void;
}

type DragTarget = 'wheel' | 'ability' | 'brake' | 'airGas' | 'dash';

export const ControlsLayoutEditor: React.FC<ControlsLayoutEditorProps> = ({
  layout,
  onChange,
  onReset,
  onDone,
}) => {
  const dragRef = useRef<{
    target: DragTarget | null;
    pointerId: number | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }>({
    target: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    minX: -900,
    maxX: 900,
    minY: -900,
    maxY: 400,
  });

  const startDrag = (target: DragTarget) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragRef.current.target !== null) return;
    const cur = layout[target];
    const rect = e.currentTarget.getBoundingClientRect();
    const restLeft = rect.left - cur.offsetX;
    const restRight = rect.right - cur.offsetX;
    const restTop = rect.top - cur.offsetY;
    const restBottom = rect.bottom - cur.offsetY;
    const pad = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    dragRef.current = {
      target,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: cur.offsetX,
      origY: cur.offsetY,
      minX: Math.round(pad - restLeft),
      maxX: Math.round(vw - pad - restRight),
      minY: Math.round(pad - restTop),
      maxY: Math.round(vh - pad - restBottom),
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  };

  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.target || (d.pointerId !== null && e.pointerId !== d.pointerId)) return;
    e.preventDefault();
    const dx = Math.round(e.clientX - d.startX);
    const dy = Math.round(e.clientY - d.startY);
    const lowX = Math.min(d.minX, d.maxX);
    const highX = Math.max(d.minX, d.maxX);
    const lowY = Math.min(d.minY, d.maxY);
    const highY = Math.max(d.minY, d.maxY);
    const nextX = Math.max(lowX, Math.min(highX, d.origX + dx));
    const nextY = Math.max(lowY, Math.min(highY, d.origY + dy));
    onChange({
      ...layout,
      [d.target]: { ...layout[d.target], offsetX: nextX, offsetY: nextY },
    });
  };

  const endDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (e && d.pointerId !== null && e.pointerId !== d.pointerId) return;
    d.target = null;
    d.pointerId = null;
  };

  const setScale = (target: DragTarget, scale: number) => {
    onChange({
      ...layout,
      [target]: { ...layout[target], scale: Math.round(scale * 100) / 100 },
    });
  };

  return (
    <div
      onPointerMove={onDragMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="safe-top safe-bottom safe-x pointer-events-auto fixed inset-0 z-50 flex flex-col justify-between bg-slate-950/82 py-3 text-white touch-none"
    >
      {/* Top Compact Toolbar + 2×2 Size Sliders */}
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-2.5 rounded-2xl bg-slate-900/95 p-3 shadow-2xl ring-1 ring-white/20 sm:p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Move className="h-4 w-4 text-sky-300 sm:h-5 sm:w-5" />
            <div>
              <p className="font-display text-xs font-extrabold uppercase tracking-wide sm:text-sm">
                Drag Controls to Move
              </p>
              <p className="text-[10px] font-medium text-slate-400 sm:text-[11px]">
                Matches your exact in-race spots 1:1
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                onReset();
                onChange({
                  wheel: { ...DEFAULT_CONTROL_LAYOUT.wheel },
                  ability: { ...DEFAULT_CONTROL_LAYOUT.ability },
                  brake: { ...DEFAULT_CONTROL_LAYOUT.brake },
                  airGas: { ...DEFAULT_CONTROL_LAYOUT.airGas },
                  dash: { ...DEFAULT_CONTROL_LAYOUT.dash },
                });
              }}
              className="flex min-h-[36px] items-center gap-1 rounded-xl bg-white/10 px-2.5 font-display text-[11px] font-extrabold hover:bg-white/20 active:scale-95 sm:px-3 sm:text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={onDone}
              className="flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-400 px-3 font-display text-[11px] font-extrabold text-slate-950 hover:bg-emerald-300 active:scale-95 sm:px-3.5 sm:text-xs"
            >
              <Check className="h-4 w-4" />
              Done
            </button>
            <button
              type="button"
              onClick={onDone}
              aria-label="Close editor"
              className="flex h-[36px] w-[36px] items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Compact Scale Sliders */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-white/10 pt-2.5 sm:grid-cols-5">
          {([
            ['wheel', 'Wheel', '#38bdf8'],
            ['airGas', 'AIR +', '#22d3ee'],
            ['brake', 'Brake', '#fb7185'],
            ['ability', 'Ability', '#fb923c'],
            ['dash', 'MPH Dash', '#4ade80'],
          ] as Array<[DragTarget, string, string]>).map(([key, label, color]) => (
            <div key={key} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span style={{ color }}>{label}</span>
                <span className="font-display tabular-nums text-slate-200">
                  {Math.round(layout[key].scale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.65}
                max={1.55}
                step={0.05}
                value={layout[key].scale}
                onChange={(e) => setScale(key, Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-sky-400"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Live Draggable Preview Dock — EXACT 1:1 mirror of in-race App.tsx order & origins! */}
      <div className="relative flex w-full items-end justify-center gap-2 pb-1 sm:gap-4 sm:pb-2">
        {/* 1. LEFT: Steering Wheel */}
        <div
          onPointerDown={startDrag('wheel')}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="flex h-[114px] w-[114px] shrink-0 cursor-grab touch-none flex-col items-center justify-center rounded-full bg-sky-500/28 text-sky-100 ring-2 ring-sky-300 shadow-lg active:cursor-grabbing sm:h-[164px] sm:w-[164px]"
          style={{
            transform: `translate3d(${layout.wheel.offsetX}px, ${layout.wheel.offsetY}px, 0) scale(${layout.wheel.scale})`,
            transformOrigin: 'bottom left',
          }}
        >
          <span className="font-display text-xs font-extrabold sm:text-sm">WHEEL</span>
          <span className="text-[9px] font-bold opacity-85">DRAG</span>
        </div>

        {/* 2. CENTER: Air + stacked over Brake stacked over circular Ability */}
        <div className="flex flex-col items-center gap-1.5">
          <div
            onPointerDown={startDrag('airGas')}
            onPointerMove={onDragMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="flex min-h-[28px] w-[66px] cursor-grab touch-none flex-col items-center justify-center rounded-xl bg-cyan-400/90 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.55)] active:cursor-grabbing sm:w-[76px]"
            style={{
              transform: `translate3d(${layout.airGas.offsetX}px, ${layout.airGas.offsetY}px, 0) scale(${layout.airGas.scale})`,
              transformOrigin: 'bottom center',
            }}
          >
            <span className="font-display text-[10px] font-extrabold leading-none tracking-widest">AIR +</span>
          </div>
          <div
            onPointerDown={startDrag('brake')}
            onPointerMove={onDragMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="flex min-h-[30px] w-[66px] cursor-grab touch-none flex-col items-center justify-center rounded-xl bg-rose-500/80 text-white shadow-lg active:cursor-grabbing sm:w-[76px]"
            style={{
              transform: `translate3d(${layout.brake.offsetX}px, ${layout.brake.offsetY}px, 0) scale(${layout.brake.scale})`,
              transformOrigin: 'bottom center',
            }}
          >
            <span className="font-display text-[10px] font-extrabold leading-none tracking-wider">BRAKE</span>
          </div>
          <div
            onPointerDown={startDrag('ability')}
            onPointerMove={onDragMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="flex h-[74px] w-[74px] shrink-0 cursor-grab touch-none flex-col items-center justify-center rounded-full bg-orange-500/38 text-orange-100 ring-2 ring-orange-300 shadow-lg active:cursor-grabbing sm:h-[90px] sm:w-[90px]"
            style={{
              transform: `translate3d(${layout.ability.offsetX}px, ${layout.ability.offsetY}px, 0) scale(${layout.ability.scale})`,
              transformOrigin: 'bottom center',
            }}
          >
            <span className="font-display text-[10px] font-extrabold sm:text-xs">ABILITY</span>
            <span className="text-[8px] font-bold opacity-85">DRAG</span>
          </div>
        </div>

        {/* 3. RIGHT: Speedometer Dash */}
        <div
          onPointerDown={startDrag('dash')}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="flex h-[96px] w-[158px] shrink-0 cursor-grab touch-none flex-col items-center justify-center rounded-2xl bg-emerald-500/28 text-emerald-100 ring-2 ring-emerald-300 shadow-lg active:cursor-grabbing sm:h-[136px] sm:w-[232px]"
          style={{
            transform: `translate3d(${layout.dash.offsetX}px, ${layout.dash.offsetY}px, 0) scale(${layout.dash.scale})`,
            transformOrigin: 'bottom right',
          }}
        >
          <span className="font-display text-xs font-extrabold sm:text-sm">MPH DASH</span>
          <span className="text-[9px] font-bold opacity-85">DRAG TO MOVE</span>
        </div>
      </div>
    </div>
  );
};
