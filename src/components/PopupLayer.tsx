import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { TakedownPopup } from '../game/types';

export interface PopupLayerHandle {
  showPopup: (popup: TakedownPopup) => void;
}

const TONE_CLASS: Record<NonNullable<TakedownPopup['tone']>, string> = {
  purple: 'text-purple-300',
  pink: 'text-pink-300',
  emerald: 'text-emerald-300',
  cyan: 'text-cyan-200',
  gold: 'text-amber-300',
  orange: 'text-orange-300',
};

/**
 * Zero-re-render popup banner driven purely by direct DOM + Web Animations API
 * so abilities, glitches, and stunts never trigger full React tree re-renders.
 */
export const PopupLayer = React.memo(
  forwardRef<PopupLayerHandle>(function PopupLayer(_props, ref) {
    const slotRefs = useRef<Array<HTMLDivElement | null>>([null, null, null]);
    const labelRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null]);
    const subRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null]);
    const animRefs = useRef<Array<Animation | null>>([null, null, null]);
    const cursorRef = useRef(0);

    useImperativeHandle(ref, () => ({
      showPopup(popup: TakedownPopup) {
        const idx = cursorRef.current;
        cursorRef.current = (idx + 1) % 3;

        const el = slotRefs.current[idx];
        const labelEl = labelRefs.current[idx];
        const subEl = subRefs.current[idx];
        if (!el || !labelEl || !subEl) return;

        labelEl.textContent = popup.label;
        const toneCls = TONE_CLASS[popup.tone ?? 'orange'] ?? 'text-orange-300';
        labelEl.className = `font-display text-3xl font-extrabold tracking-wide sm:text-4xl ${toneCls}`;

        if (popup.sublabel) {
          subEl.textContent = popup.sublabel;
          subEl.style.display = 'block';
        } else {
          subEl.textContent = '';
          subEl.style.display = 'none';
        }

        // Offset slots slightly so rapid back-to-back combos stack cleanly without overlap
        el.style.top = `${19 + idx * 6.5}%`;

        animRefs.current[idx]?.cancel();
        if (typeof el.animate === 'function') {
          animRefs.current[idx] = el.animate(
            [
              { opacity: 0, transform: 'translate(-50%, 16px) scale(0.86)' },
              { opacity: 1, transform: 'translate(-50%, 0px) scale(1.04)', offset: 0.14 },
              { opacity: 1, transform: 'translate(-50%, -6px) scale(1)', offset: 0.72 },
              { opacity: 0, transform: 'translate(-50%, -26px) scale(0.96)' },
            ],
            {
              duration: 1320,
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              fill: 'forwards',
            },
          );
        } else {
          el.style.opacity = '1';
          window.setTimeout(() => {
            el.style.opacity = '0';
          }, 1200);
        }
      },
    }));

    return (
      <>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            ref={(node) => {
              slotRefs.current[i] = node;
            }}
            className="pointer-events-none fixed left-1/2 top-[20%] z-30 flex flex-col items-center whitespace-nowrap opacity-0 will-change-transform"
            style={{ transform: 'translate(-50%, 0)' }}
          >
            <span
              ref={(node) => {
                labelRefs.current[i] = node;
              }}
              className="font-display text-3xl font-extrabold tracking-wide text-orange-300 sm:text-[42px]"
              style={{
                textShadow:
                  '0 3px 0 rgba(2,6,23,0.9), 0 6px 22px rgba(2,6,23,0.92), 0 0 18px rgba(255,255,255,0.16)',
              }}
            />
            <span
              ref={(node) => {
                subRefs.current[i] = node;
              }}
              className="mt-1 text-[11px] font-extrabold tracking-[0.22em] text-white uppercase"
              style={{
                textShadow: '0 2px 10px rgba(2,6,23,0.98), 0 1px 0 rgba(2,6,23,0.95)',
                display: 'none',
              }}
            />
          </div>
        ))}
      </>
    );
  }),
);
