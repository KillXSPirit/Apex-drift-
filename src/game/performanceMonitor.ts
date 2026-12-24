import {
  FpsTarget,
  GraphicsQuality,
  GraphicsSettings,
  ParticleDensity,
  PerformanceAlert,
  PerformanceSnapshot,
} from './types';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

const HISTORY_CAPACITY = 90;

export interface AutoOptRecommendation {
  scaleDelta?: number;
  disableShadows?: boolean;
  particlesNormal?: boolean;
  reason?: string;
}

/**
 * Lightweight, zero-allocation performance telemetry collector & deterministic
 * rule-based Performance Assistant. Reads real browser frame timings,
 * `navigator.getBattery()` when available, and `performance.memory` when exposed.
 * Reports `null` (rendered as N/A) when a metric is unsupported by the host browser.
 */
export class PerformanceMonitor {
  private readonly fpsRing = new Float32Array(HISTORY_CAPACITY);
  private readonly msRing = new Float32Array(HISTORY_CAPACITY);
  private readonly sortedScratch = new Float32Array(HISTORY_CAPACITY);
  private ringCount = 0;
  private ringCursor = 0;

  // Ordered copy exposed to canvas sparkline without allocating each call
  private readonly orderedFps = new Float32Array(HISTORY_CAPACITY);
  private readonly orderedMs = new Float32Array(HISTORY_CAPACITY);

  private batteryPct: number | null = null;
  private batteryCharging: boolean | null = null;
  private batteryInit = false;

  // Hysteresis timers for Smart Auto-Optimize
  private lowPerfAccumSec = 0;
  private highHeadroomAccumSec = 0;
  private lastAutoActionMs = 0;
  private autoOptimized = false;
  private lastReason = 'Optimal frame pacing';

  // Cached counters
  private currentFps = 60;
  private avgFps = 60;
  private low1Fps = 60;
  private frameMs = 16.6;
  private stabilityPct = 100;

  private sampleAccumMs = 0;
  private sampleFrames = 0;
  private sampleMsSum = 0;

  constructor() {
    this.initBatteryListener();
  }

  private initBatteryListener(): void {
    if (this.batteryInit || typeof navigator === 'undefined') return;
    this.batteryInit = true;
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (typeof nav.getBattery !== 'function') return;

    nav
      .getBattery()
      .then((bat) => {
        const sync = () => {
          if (typeof bat.level === 'number' && Number.isFinite(bat.level)) {
            this.batteryPct = Math.round(bat.level * 100);
          }
          if (typeof bat.charging === 'boolean') {
            this.batteryCharging = bat.charging;
          }
        };
        sync();
        bat.addEventListener('levelchange', sync);
        bat.addEventListener('chargingchange', sync);
      })
      .catch(() => {
        // Unsupported or blocked by permissions policy
      });
  }

  public recordFrame(dtSec: number, instantMs: number): boolean {
    this.sampleAccumMs += dtSec * 1000;
    this.sampleFrames += 1;
    this.sampleMsSum += instantMs;

    // Aggregate ~5 times/sec (200ms window) for smooth stable readouts + 18s graph span
    if (this.sampleAccumMs < 200) return false;

    const fps = Math.max(
      1,
      Math.min(240, Math.round((this.sampleFrames * 1000) / Math.max(1, this.sampleAccumMs))),
    );
    const avgWindowMs = this.sampleMsSum / Math.max(1, this.sampleFrames);

    this.currentFps = fps;
    this.frameMs = avgWindowMs;
    this.fpsRing[this.ringCursor] = fps;
    this.msRing[this.ringCursor] = avgWindowMs;
    this.ringCursor = (this.ringCursor + 1) % HISTORY_CAPACITY;
    if (this.ringCount < HISTORY_CAPACITY) this.ringCount += 1;

    this.sampleAccumMs = 0;
    this.sampleFrames = 0;
    this.sampleMsSum = 0;

    // Compute rolling Average, 1% Low, and Stability score
    let sumFps = 0;
    const n = this.ringCount;
    for (let i = 0; i < n; i++) {
      const v = this.fpsRing[i];
      sumFps += v;
      this.sortedScratch[i] = v;
    }
    this.avgFps = Math.round(sumFps / Math.max(1, n));

    // Partial insertion sort of scratch[0..n) (n <= 90 -> <0.01ms)
    for (let i = 1; i < n; i++) {
      const key = this.sortedScratch[i];
      let j = i - 1;
      while (j >= 0 && this.sortedScratch[j] > key) {
        this.sortedScratch[j + 1] = this.sortedScratch[j];
        j--;
      }
      this.sortedScratch[j + 1] = key;
    }
    const lowIdx = Math.max(0, Math.floor(n * 0.05));
    this.low1Fps = Math.round(this.sortedScratch[lowIdx] ?? fps);

    // Frame pacing stability (ratio of low-percentile to average + jitter penalty)
    let varianceSum = 0;
    for (let i = 0; i < n; i++) {
      const diff = this.fpsRing[i] - this.avgFps;
      varianceSum += diff * diff;
    }
    const stdDev = Math.sqrt(varianceSum / Math.max(1, n));
    const pacingScore = Math.max(0, Math.min(100, 100 - stdDev * 2.1));
    this.stabilityPct = Math.round(pacingScore);

    return true;
  }

  /**
   * Evaluates whether Auto-Optimize should step render scale / features down or recover up,
   * using hysteresis so it never oscillates or fights rapid scene transitions.
   */
  public evaluateAutoOptimize(
    dtSec: number,
    autoOptimizeEnabled: boolean,
    graphics: GraphicsSettings,
    currentScale: number,
    minScale: number,
    maxScale: number,
  ): AutoOptRecommendation | null {
    if (!autoOptimizeEnabled) {
      this.lowPerfAccumSec = 0;
      this.highHeadroomAccumSec = 0;
      this.autoOptimized = false;
      return null;
    }

    const now = performance.now();
    const targetFps = graphics.fpsTarget;
    const budgetThreshold = targetFps * 0.84; // e.g., < 50 FPS on 60, < 100 on 120
    const lowFloor = Math.min(targetFps * 0.68, 44);

    if (this.currentFps < budgetThreshold || this.frameMs > (targetFps === 120 ? 11.2 : 20.5)) {
      this.lowPerfAccumSec += dtSec;
      this.highHeadroomAccumSec = 0;
    } else if (this.currentFps >= targetFps * 0.96 && this.frameMs < (targetFps === 120 ? 8.2 : 14.5)) {
      this.highHeadroomAccumSec += dtSec;
      this.lowPerfAccumSec = Math.max(0, this.lowPerfAccumSec - dtSec * 0.5);
    } else {
      this.lowPerfAccumSec = Math.max(0, this.lowPerfAccumSec - dtSec * 0.35);
    }

    if (now - this.lastAutoActionMs < 2400) return null;

    if (this.lowPerfAccumSec >= 1.6) {
      this.lowPerfAccumSec = 0;
      this.lastAutoActionMs = now;
      if (currentScale > minScale + 0.04) {
        this.autoOptimized = true;
        this.lastReason = 'Trimmed render scale to stabilize FPS';
        return { scaleDelta: -0.1, reason: this.lastReason };
      }
      if (this.currentFps < lowFloor && graphics.particles === 'max') {
        this.autoOptimized = true;
        this.lastReason = 'Lowered particles to Normal to relieve GPU fill';
        return { particlesNormal: true, reason: this.lastReason };
      }
      if (this.currentFps < lowFloor && graphics.shadows) {
        this.autoOptimized = true;
        this.lastReason = 'Paused shadows during heavy frame dip';
        return { disableShadows: true, reason: this.lastReason };
      }
    }

    if (this.highHeadroomAccumSec >= 5.0 && currentScale < maxScale - 0.02) {
      this.highHeadroomAccumSec = 0;
      this.lastAutoActionMs = now;
      const nextFull = currentScale + 0.08 >= maxScale - 0.02;
      if (nextFull) this.autoOptimized = false;
      this.lastReason = nextFull
        ? 'Restored full preset clarity on steady headroom'
        : 'Stepping resolution back up smoothly';
      return { scaleDelta: 0.08, reason: this.lastReason };
    }

    return null;
  }

  public getSnapshot(params: {
    renderWidth: number;
    renderHeight: number;
    renderScalePct: number;
    activeParticles: number;
    activeRings: number;
    graphics: GraphicsSettings;
  }): PerformanceSnapshot {
    // Copy ring into chronological order without allocating
    const n = this.ringCount;
    const start = n < HISTORY_CAPACITY ? 0 : this.ringCursor;
    for (let i = 0; i < n; i++) {
      const idx = (start + i) % HISTORY_CAPACITY;
      this.orderedFps[i] = this.fpsRing[idx];
      this.orderedMs[i] = this.msRing[idx];
    }

    let memoryMb: number | null = null;
    if (typeof performance !== 'undefined') {
      const perfMem = (performance as Performance & {
        memory?: { usedJSHeapSize?: number };
      }).memory;
      if (perfMem && typeof perfMem.usedJSHeapSize === 'number') {
        memoryMb = Math.round(perfMem.usedJSHeapSize / (1024 * 1024));
      }
    }

    const alerts = this.buildAssistantAlerts(params.graphics, params.renderScalePct, params.activeParticles);
    const assistantStatus = this.autoOptimized
      ? this.lastReason
      : alerts[0]?.title ?? 'Smooth performance';

    return {
      currentFps: this.currentFps,
      avgFps: this.avgFps,
      low1Fps: this.low1Fps,
      frameMs: this.frameMs,
      stabilityPct: this.stabilityPct,
      renderWidth: params.renderWidth,
      renderHeight: params.renderHeight,
      renderScalePct: params.renderScalePct,
      activeParticles: params.activeParticles,
      activeRings: params.activeRings,
      memoryMb,
      batteryPct: this.batteryPct,
      batteryCharging: this.batteryCharging,
      quality: params.graphics.quality,
      fpsTarget: params.graphics.fpsTarget,
      shadows: params.graphics.shadows,
      particles: params.graphics.particles,
      autoOptimized: this.autoOptimized,
      assistantStatus,
      assistantAlerts: alerts,
      historyFps: this.orderedFps,
      historyMs: this.orderedMs,
      historyLen: n,
    };
  }

  private buildAssistantAlerts(
    graphics: GraphicsSettings,
    renderScalePct: number,
    activeParticles: number,
  ): PerformanceAlert[] {
    const alerts: PerformanceAlert[] = [];
    const target: FpsTarget = graphics.fpsTarget;
    const quality: GraphicsQuality = graphics.quality;
    const particles: ParticleDensity = graphics.particles;

    if (this.currentFps < target * 0.72) {
      if (particles === 'max') {
        alerts.push({
          id: 'high-particles',
          severity: 'warn',
          title: 'Heavy particle fill load',
          detail: `${activeParticles} active FX puffs at ${this.frameMs.toFixed(1)}ms frame time.`,
          actionLabel: 'Set Particles Normal',
          actionId: 'normal-particles',
        });
      } else if (graphics.shadows) {
        alerts.push({
          id: 'shadow-pass',
          severity: 'warn',
          title: 'Shadow pass bottleneck',
          detail: `Averaging ${this.avgFps} FPS (1% low ${this.low1Fps}). Turning shadows off saves GPU time.`,
          actionLabel: 'Disable Shadows',
          actionId: 'disable-shadows',
        });
      } else if (quality === '4k' || quality === 'ultra') {
        alerts.push({
          id: 'high-res-load',
          severity: 'warn',
          title: `${quality.toUpperCase()} pixel load above GPU budget`,
          detail: `Drop to HD preset or enable Auto-Scale for locked ${target} FPS.`,
          actionLabel: 'Switch to HD',
          actionId: 'lower-scale',
        });
      }
    }

    if (this.stabilityPct < 74 && this.ringCount >= 12) {
      alerts.push({
        id: 'frame-jitter',
        severity: 'info',
        title: `Frame pacing jitter (${this.stabilityPct}% steady)`,
        detail:
          target === 120
            ? 'Capping to 60 FPS locks consistent frame timing on thermal-limited devices.'
            : 'Enable Auto-Scale to absorb dense corner traffic smoothly.',
        actionLabel: target === 120 ? 'Lock 60 FPS' : 'Switch to HD',
        actionId: target === 120 ? 'cap-60' : 'lower-scale',
      });
    }

    if (this.batteryPct !== null && this.batteryPct <= 22 && this.batteryCharging === false) {
      alerts.push({
        id: 'low-battery',
        severity: 'info',
        title: `Low battery (${this.batteryPct}%)`,
        detail: 'Switching to 60 FPS extends battery life and prevents thermal throttling.',
        actionLabel: target === 120 ? 'Use 60 FPS' : undefined,
        actionId: target === 120 ? 'cap-60' : undefined,
      });
    }

    if (alerts.length === 0) {
      alerts.push({
        id: 'optimal',
        severity: 'ok',
        title: `Locked pacing (${this.stabilityPct}% steady)`,
        detail: `${this.avgFps} avg FPS · ${renderScalePct}% render scale · ${this.frameMs.toFixed(1)}ms`,
      });
    }

    return alerts;
  }

  public resetHistory(): void {
    this.ringCount = 0;
    this.ringCursor = 0;
    this.lowPerfAccumSec = 0;
    this.highHeadroomAccumSec = 0;
    this.autoOptimized = false;
  }
}
