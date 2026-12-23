import {
  AssistLevel,
  AutoCenterSpeed,
  CAR_CATALOG,
  CarId,
  DEFAULT_DRIVING_SETTINGS,
  DEFAULT_GRAPHICS_SETTINGS,
  DrivingSettings,
  FpsTarget,
  GraphicsQuality,
  GraphicsSettings,
  ParticleDensity,
  PLAYER_TITLES,
  PlayerTitleId,
  SaveData,
  SteerSensitivity,
  WORLDS,
  WorldId,
} from './types';

const SAVE_KEY = 'apex_drift_save_v2';
const LEGACY_BEST_KEY = 'apex_drift_best_time_v1';

const DEFAULT_SAVE: SaveData = {
  coins: 0,
  level: 1,
  mapSeed: 1,
  unlockedCarIds: ['street-tuner'],
  equippedCarId: 'street-tuner',
  unlockedTitleIds: ['rookie'],
  equippedTitleId: 'rookie',
  selectedWorldId: 'sky-circuit',
  bestTime: null,
  graphics: { ...DEFAULT_GRAPHICS_SETTINGS },
  driving: { ...DEFAULT_DRIVING_SETTINGS },
};

const VALID_IDS = new Set<CarId>(CAR_CATALOG.map((c) => c.id));
const VALID_TITLES = new Set<PlayerTitleId>(PLAYER_TITLES.map((t) => t.id));
const VALID_WORLDS = new Set<WorldId>(WORLDS.map((w) => w.id));
const VALID_QUALITIES = new Set<GraphicsQuality>(['low', 'hd', 'ultra', '4k']);
const VALID_ASSIST = new Set<AssistLevel>(['low', 'medium', 'high']);
const VALID_SENS = new Set<SteerSensitivity>(['relaxed', 'normal', 'sharp']);
const VALID_CENTER = new Set<AutoCenterSpeed>(['gentle', 'smooth', 'fast']);

function sanitizeGraphics(raw?: Partial<GraphicsSettings>): GraphicsSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_GRAPHICS_SETTINGS };
  const quality: GraphicsQuality =
    raw.quality && VALID_QUALITIES.has(raw.quality) ? raw.quality : DEFAULT_GRAPHICS_SETTINGS.quality;
  const fpsTarget: FpsTarget = raw.fpsTarget === 60 || raw.fpsTarget === 120 ? raw.fpsTarget : DEFAULT_GRAPHICS_SETTINGS.fpsTarget;
  const shadows = typeof raw.shadows === 'boolean' ? raw.shadows : DEFAULT_GRAPHICS_SETTINGS.shadows;
  const particles: ParticleDensity =
    raw.particles === 'normal' || raw.particles === 'max' ? raw.particles : DEFAULT_GRAPHICS_SETTINGS.particles;
  const showFps = typeof raw.showFps === 'boolean' ? raw.showFps : DEFAULT_GRAPHICS_SETTINGS.showFps;
  const autoScale = typeof raw.autoScale === 'boolean' ? raw.autoScale : DEFAULT_GRAPHICS_SETTINGS.autoScale;
  return { quality, fpsTarget, shadows, particles, showFps, autoScale };
}

function sanitizeDriving(raw?: Partial<DrivingSettings>): DrivingSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DRIVING_SETTINGS };
  const steeringAssist: AssistLevel =
    raw.steeringAssist && VALID_ASSIST.has(raw.steeringAssist)
      ? raw.steeringAssist
      : DEFAULT_DRIVING_SETTINGS.steeringAssist;
  const edgeGuard = typeof raw.edgeGuard === 'boolean' ? raw.edgeGuard : DEFAULT_DRIVING_SETTINGS.edgeGuard;
  const sensitivity: SteerSensitivity =
    raw.sensitivity && VALID_SENS.has(raw.sensitivity) ? raw.sensitivity : DEFAULT_DRIVING_SETTINGS.sensitivity;
  const autoCenter: AutoCenterSpeed =
    raw.autoCenter && VALID_CENTER.has(raw.autoCenter) ? raw.autoCenter : DEFAULT_DRIVING_SETTINGS.autoCenter;
  return { steeringAssist, edgeGuard, sensitivity, autoCenter };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const coins = Number.isFinite(parsed.coins) && (parsed.coins as number) >= 0
        ? Math.floor(parsed.coins as number)
        : 0;
      const level = Number.isFinite(parsed.level) && (parsed.level as number) >= 1
        ? Math.floor(parsed.level as number)
        : 1;
      const mapSeed = Number.isFinite(parsed.mapSeed) && (parsed.mapSeed as number) >= 1
        ? Math.floor(parsed.mapSeed as number)
        : level;
      const rawUnlocked = Array.isArray(parsed.unlockedCarIds) ? parsed.unlockedCarIds : [];
      const unlocked = Array.from(
        new Set<CarId>(['street-tuner', ...rawUnlocked.filter((id): id is CarId => VALID_IDS.has(id as CarId))]),
      );
      const equipped: CarId =
        parsed.equippedCarId && unlocked.includes(parsed.equippedCarId)
          ? parsed.equippedCarId
          : 'street-tuner';
      const rawTitles = Array.isArray(parsed.unlockedTitleIds) ? parsed.unlockedTitleIds : [];
      const unlockedTitleIds = Array.from(
        new Set<PlayerTitleId>([
          'rookie',
          ...rawTitles.filter((id): id is PlayerTitleId => VALID_TITLES.has(id as PlayerTitleId)),
        ]),
      );
      const equippedTitleId: PlayerTitleId =
        parsed.equippedTitleId && unlockedTitleIds.includes(parsed.equippedTitleId)
          ? parsed.equippedTitleId
          : 'rookie';
      const worldId: WorldId =
        parsed.selectedWorldId && VALID_WORLDS.has(parsed.selectedWorldId)
          ? parsed.selectedWorldId
          : 'sky-circuit';
      const bestTime =
        typeof parsed.bestTime === 'number' && Number.isFinite(parsed.bestTime) && parsed.bestTime > 1
          ? parsed.bestTime
          : null;
      const graphics = sanitizeGraphics(parsed.graphics);
      const driving = sanitizeDriving(parsed.driving);
      return {
        coins,
        level,
        mapSeed,
        unlockedCarIds: unlocked,
        equippedCarId: equipped,
        unlockedTitleIds,
        equippedTitleId,
        selectedWorldId: worldId,
        bestTime,
        graphics,
        driving,
      };
    }

    const legacyBest = localStorage.getItem(LEGACY_BEST_KEY);
    if (legacyBest) {
      const n = parseFloat(legacyBest);
      if (Number.isFinite(n) && n > 1) {
        return {
          ...DEFAULT_SAVE,
          bestTime: n,
          graphics: { ...DEFAULT_GRAPHICS_SETTINGS },
          driving: { ...DEFAULT_DRIVING_SETTINGS },
        };
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return {
    ...DEFAULT_SAVE,
    unlockedCarIds: ['street-tuner'],
    unlockedTitleIds: ['rookie'],
    graphics: { ...DEFAULT_GRAPHICS_SETTINGS },
    driving: { ...DEFAULT_DRIVING_SETTINGS },
  };
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}
