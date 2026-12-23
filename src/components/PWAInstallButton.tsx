import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900/85 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-slate-800 active:scale-95 whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900/85 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-slate-800 active:scale-95 whitespace-nowrap shrink-0"
        >
          <Share className="h-4 w-4" />
          Add to Home Screen
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-5 pointer-events-auto">
            <div className="animate-modal w-full max-w-sm rounded-2xl bg-slate-900 p-6 text-white ring-1 ring-white/15 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-xl font-bold tracking-wide">
                  Fullscreen on iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-slate-200">
                <li>
                  <span className="font-semibold text-sky-400">1.</span> Tap the{' '}
                  <strong>Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  <span className="font-semibold text-sky-400">2.</span> Choose{' '}
                  <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  <span className="font-semibold text-sky-400">3.</span> Launch{' '}
                  <strong>Apex Drift</strong> from your Home Screen for fullscreen play.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 min-h-[48px] w-full rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-sky-400 active:scale-[0.98]"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
