import { HapticsIntensity, HapticsSettings } from './types';

export type HapticPattern =
  | 'tap'
  | 'boost'
  | 'driftTier'
  | 'ability'
  | 'jump'
  | 'land'
  | 'collision'
  | 'trick'
  | 'crateTick'
  | 'crateReveal'
  | 'victory';

const PATTERN_MS: Record<HapticPattern, number | number[]> = {
  tap: 10,
  boost: [14, 18, 28],
  driftTier: 16,
  ability: [22, 20, 36],
  jump: 18,
  land: [26, 16, 14],
  collision: [38, 18, 24],
  trick: [18, 18, 32],
  crateTick: 8,
  crateReveal: [24, 24, 48],
  victory: [24, 24, 34, 24, 60],
};

const COOLDOWN_MS: Record<HapticPattern, number> = {
  tap: 40,
  boost: 180,
  driftTier: 200,
  ability: 220,
  jump: 240,
  land: 200,
  collision: 210,
  trick: 220,
  crateTick: 45,
  crateReveal: 300,
  victory: 600,
};

const INTENSITY_SCALE: Record<HapticsIntensity, number> = {
  low: 0.55,
  medium: 1.0,
  high: 1.45,
};

class HapticsController {
  private settings: HapticsSettings = { enabled: true, intensity: 'medium' };
  private lastFired = new Map<HapticPattern, number>();

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  public setSettings(next: HapticsSettings): void {
    this.settings = { ...next };
  }

  public trigger(pattern: HapticPattern): void {
    if (!this.settings.enabled || !this.isSupported()) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastFired.get(pattern) ?? 0;
    if (now - prev < COOLDOWN_MS[pattern]) return;
    this.lastFired.set(pattern, now);

    const scale = INTENSITY_SCALE[this.settings.intensity];
    const base = PATTERN_MS[pattern];
    try {
      if (typeof base === 'number') {
        navigator.vibrate(Math.max(4, Math.min(120, Math.round(base * scale))));
      } else {
        const scaled = base.map((ms, idx) =>
          idx % 2 === 0
            ? Math.max(4, Math.min(120, Math.round(ms * scale)))
            : Math.max(8, Math.round(ms)),
        );
        navigator.vibrate(scaled);
      }
    } catch {
      // Safe no-op on restricted browsers / iOS Safari
    }
  }
}

export const haptics = new HapticsController();
