import React, { useRef } from 'react';
import { Check, Move, RotateCcw, X } from 'lucide-react';
import { ControlLayoutSettings, DEFAULT_CONTROL_LAYOUT } from '../game/types';

interface ControlsLayoutEditorProps {
  layout: ControlLayoutSettings;
  onChange: (next: ControlLayoutSettings) => void;
  onReset: () => void;
  onDone: () => void;
}

type DragTarget = 'wheel' | 'ability' | 'dash';

export const ControlsLayoutEditor: React.FC<ControlsLayoutEditorProps> = ({
  layout,
  onChange,
  onReset,
  onDone,
}) => {
  const dragRef = useRef<{
    target: DragTarget | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ target: null, startX: 0, startY: 0, origX: 0, origY: 0 });

  const startDrag = (target: DragTarget) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const cur = layout[target];
    dragRef.current = {
      target,
      startX: e.clientX,
      startY: e.clientY,
      origX: cur.offsetX,
      origY: cur.offsetY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.target) return;
    e.preventDefault();
    const dx = Math.round(e.clientX - d.startX);
    const dy = Math.round(e.clientY - d.startY);
    const nextX = Math.max(-300, Math.min(300, d.origX + dx));
    const nextY = Math.max(-240, Math.min(180, d.origY + dy));
    onChange({
      ...layout,
      [d.target]: { ...layout[d.target], offsetX: nextX, offsetY: nextY },
    });
  };

  const endDrag = () => {
    dragRef.current.target = null;
  };

  const setScale = (target: DragTarget, scale: number) => {
    onChange({
      ...layout,
      [target]: { ...layout[target], scale: Math.round(scale * 100) / 100 },
    });
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex flex-col justify-between bg-slate-950/75 p-4 text-white">
      {/* Top Toolbar */}
      <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-900/95 px-4 py-3 shadow-2xl ring-1 ring-white/20">
        <div className="flex items-center gap-2">
          <Move className="h-5 w-5 text-sky-300" />
          <div>
            <p className="font-display text-sm font-extrabold uppercase tracking-wide">
              Drag Controls to Move
            </p>
            <p className="text-[11px] font-medium text-slate-400">
              Use sliders below to resize any button
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onReset();
              onChange({
                wheel: { ...DEFAULT_CONTROL_LAYOUT.wheel },
                ability: { ...DEFAULT_CONTROL_LAYOUT.ability },
                dash: { ...DEFAULT_CONTROL_LAYOUT.dash },
              });
            }}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/10 px-3 font-display text-xs font-extrabold hover:bg-white/20 active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onDone}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 font-display text-xs font-extrabold text-slate-950 hover:bg-emerald-300 active:scale-95"
          >
            <Check className="h-4 w-4" />
            Done
          </button>
          <button
            type="button"
            onClick={onDone}
            aria-label="Close editor"
            className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center Scale Sliders */}
      <div className="mx-auto flex w-full max-w-md flex-col gap-3 rounded-2xl bg-slate-900/92 p-4 shadow-xl ring-1 ring-white/15">
        {([
          ['wheel', 'Steering Wheel', '#38bdf8'],
          ['ability', 'Ability Button', '#fb923c'],
          ['dash', 'Speedometer Dash', '#4ade80'],
        ] as Array<[DragTarget, string, string]>).map(([key, label, color]) => (
          <div key={key} className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-xs font-bold">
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
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-sky-400"
            />
          </div>
        ))}
      </div>

      {/* Bottom Live Draggable Preview Dock */}
      <div className="relative flex w-full items-end justify-between pb-2">
        <div
          onPointerDown={startDrag('ability')}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="flex h-[68px] w-[68px] cursor-grab touch-none flex-col items-center justify-center rounded-2xl bg-orange-500/35 text-orange-100 ring-2 ring-orange-300 active:cursor-grabbing"
          style={{
            transform: `translate3d(${layout.ability.offsetX}px, ${layout.ability.offsetY}px, 0) scale(${layout.ability.scale})`,
            transformOrigin: 'bottom left',
          }}
        >
          <span className="font-display text-[11px] font-extrabold">ABILITY</span>
          <span className="text-[9px] font-bold opacity-80">DRAG</span>
        </div>

        <div className="flex items-end gap-3">
          <div
            onPointerDown={startDrag('dash')}
            onPointerMove={onDragMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="flex h-[108px] w-[172px] cursor-grab touch-none flex-col items-center justify-center rounded-2xl bg-emerald-500/25 text-emerald-100 ring-2 ring-emerald-300 active:cursor-grabbing sm:h-[126px] sm:w-[210px]"
            style={{
              transform: `translate3d(${layout.dash.offsetX}px, ${layout.dash.offsetY}px, 0) scale(${layout.dash.scale})`,
              transformOrigin: 'bottom right',
            }}
          >
            <span className="font-display text-sm font-extrabold">MPH DASH</span>
            <span className="text-[10px] font-bold opacity-80">DRAG TO MOVE</span>
          </div>

          <div
            onPointerDown={startDrag('wheel')}
            onPointerMove={onDragMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="flex h-[112px] w-[112px] cursor-grab touch-none flex-col items-center justify-center rounded-full bg-sky-500/25 text-sky-100 ring-2 ring-sky-300 active:cursor-grabbing sm:h-[150px] sm:w-[150px]"
            style={{
              transform: `translate3d(${layout.wheel.offsetX}px, ${layout.wheel.offsetY}px, 0) scale(${layout.wheel.scale})`,
              transformOrigin: 'bottom right',
            }}
          >
            <span className="font-display text-xs font-extrabold">WHEEL</span>
            <span className="text-[9px] font-bold opacity-80">DRAG</span>
          </div>
        </div>
      </div>
    </div>
  );
};
