import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error);
    let friendly = 'An unexpected issue interrupted the game.';
    if (raw.includes('Quota exceeded')) {
      friendly = 'Cloud save daily quota was reached. Your local save is safe and cloud sync will resume tomorrow.';
    } else if (raw.includes('insufficient permissions') || raw.includes('PERMISSION_DENIED')) {
      friendly = 'Cloud sync permission check stopped a write. Your local progress remains intact.';
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: unknown): void {
    console.error('Apex Drift ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-950 p-5 text-white">
        <div className="w-full max-w-md rounded-3xl bg-slate-900 p-6 text-center shadow-2xl ring-1 ring-white/15">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/35">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold tracking-wide">
            Session Interrupted
          </h1>
          <p className="mt-2 text-sm font-medium text-slate-300">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-sky-400 px-5 font-display text-sm font-extrabold text-slate-950 hover:bg-sky-300 active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
            Reload Apex Drift
          </button>
        </div>
      </div>
    );
  }
}
