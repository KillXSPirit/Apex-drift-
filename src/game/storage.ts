import {
  DEFAULT_EQUIPPED_COSMETICS,
  getAccessorySpec,
  getTitleExclusiveAccessories,
  getWinEffectSpec,
  type EquippedCosmetics,
} from './cosmetics';
import {
  CAR_CATALOG,
  CarId,
  ControlItemLayout,
  ControlLayoutSettings,
  DEFAULT_CONTROL_LAYOUT,
  DEFAULT_DRIVING_SETTINGS,
  DEFAULT_GRAPHICS_SETTINGS,
  DrivingSettings,
  GraphicsSettings,
  PLAYER_TITLES,
  PlayerTitleId,
  SaveData,
  WorldId,
} from './types';

const STORAGE_KEY = 'apex_drift_save_v2';

const VALID_CAR_IDS = new Set<string>(CAR_CATALOG.map((c) => c.id));
const VALID_TITLE_IDS = new Set<string>(PLAYER_TITLES.map((t) => t.id));
const VALID_WORLDS = new Set<string>(['sky-circuit', 'sunset-canyon']);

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
  graphics: DEFAULT_GRAPHICS_SETTINGS,
  driving: DEFAULT_DRIVING_SETTINGS,
  controlLayout: DEFAULT_CONTROL_LAYOUT,
  ownedAccessoryIds: [],
  ownedWinEffectIds: ['win-confetti-pop'],
  equippedCosmetics: DEFAULT_EQUIPPED_COSMETICS,
};

function sanitizeDriving(raw: unknown): DrivingSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DRIVING_SETTINGS };
  const d = raw as Record<string, unknown>;
  const steeringAssist =
    d.steeringAssist === 'low' || d.steeringAssist === 'medium' || d.steeringAssist === 'high'
      ? d.steeringAssist
      : DEFAULT_DRIVING_SETTINGS.steeringAssist;
  const edgeGuard =
    typeof d.edgeGuard === 'boolean' ? d.edgeGuard : DEFAULT_DRIVING_SETTINGS.edgeGuard;
  const sensitivity =
    d.sensitivity === 'relaxed' || d.sensitivity === 'normal' || d.sensitivity === 'sharp'
      ? d.sensitivity
      : DEFAULT_DRIVING_SETTINGS.sensitivity;
  const autoCenter =
    d.autoCenter === 'gentle' || d.autoCenter === 'smooth' || d.autoCenter === 'fast'
      ? d.autoCenter
      : DEFAULT_DRIVING_SETTINGS.autoCenter;
  return { steeringAssist, edgeGuard, sensitivity, autoCenter };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function sanitizeControlItem(raw: unknown, fallback: ControlItemLayout): ControlItemLayout {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const c = raw as Record<string, unknown>;
  return {
    offsetX: clampNum(c.offsetX, -320, 320, fallback.offsetX),
    offsetY: clampNum(c.offsetY, -260, 200, fallback.offsetY),
    scale: clampNum(c.scale, 0.65, 1.55, fallback.scale),
  };
}

function sanitizeControlLayout(raw: unknown): ControlLayoutSettings {
  if (!raw || typeof raw !== 'object') {
    return {
      wheel: { ...DEFAULT_CONTROL_LAYOUT.wheel },
      ability: { ...DEFAULT_CONTROL_LAYOUT.ability },
      dash: { ...DEFAULT_CONTROL_LAYOUT.dash },
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    wheel: sanitizeControlItem(obj.wheel, DEFAULT_CONTROL_LAYOUT.wheel),
    ability: sanitizeControlItem(obj.ability, DEFAULT_CONTROL_LAYOUT.ability),
    dash: sanitizeControlItem(obj.dash, DEFAULT_CONTROL_LAYOUT.dash),
  };
}

function sanitizeGraphics(raw: unknown): GraphicsSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_GRAPHICS_SETTINGS };
  const g = raw as Record<string, unknown>;
  const quality =
    g.quality === 'low' || g.quality === 'hd' || g.quality === 'ultra' || g.quality === '4k'
      ? g.quality
      : DEFAULT_GRAPHICS_SETTINGS.quality;
  const fpsTarget = g.fpsTarget === 60 || g.fpsTarget === 120 ? g.fpsTarget : DEFAULT_GRAPHICS_SETTINGS.fpsTarget;
  const shadows = typeof g.shadows === 'boolean' ? g.shadows : DEFAULT_GRAPHICS_SETTINGS.shadows;
  const particles =
    g.particles === 'normal' || g.particles === 'max'
      ? g.particles
      : DEFAULT_GRAPHICS_SETTINGS.particles;
  const showFps = typeof g.showFps === 'boolean' ? g.showFps : DEFAULT_GRAPHICS_SETTINGS.showFps;
  const autoScale = typeof g.autoScale === 'boolean' ? g.autoScale : DEFAULT_GRAPHICS_SETTINGS.autoScale;
  return { quality, fpsTarget, shadows, particles, showFps, autoScale };
}

function sanitizeCosmetics(
  raw: unknown,
  ownedAcc: Set<string>,
  ownedWin: Set<string>,
): EquippedCosmetics {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_EQUIPPED_COSMETICS };
  const c = raw as Record<string, unknown>;
  const checkAcc = (val: unknown, slot: string): string | null => {
    if (typeof val !== 'string' || !ownedAcc.has(val)) return null;
    const spec = getAccessorySpec(val);
    return spec && spec.slot === slot ? val : null;
  };
  const winEffect =
    typeof c.winEffect === 'string' && ownedWin.has(c.winEffect) && getWinEffectSpec(c.winEffect)
      ? c.winEffect
      : 'win-confetti-pop';
  return {
    roof: checkAcc(c.roof, 'roof'),
    rear: checkAcc(c.rear, 'rear'),
    aura: checkAcc(c.aura, 'aura'),
    underglow: checkAcc(c.underglow, 'underglow'),
    winEffect,
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const coins = typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
      ? Math.max(0, Math.floor(parsed.coins))
      : 0;
    const level = typeof parsed.level === 'number' && Number.isFinite(parsed.level)
      ? Math.max(1, Math.floor(parsed.level))
      : 1;
    const mapSeed = typeof parsed.mapSeed === 'number' && Number.isFinite(parsed.mapSeed)
      ? Math.max(1, Math.floor(parsed.mapSeed))
      : 1;

    const unlockedSet = new Set<CarId>(['street-tuner']);
    if (Array.isArray(parsed.unlockedCarIds)) {
      for (const id of parsed.unlockedCarIds) {
        if (typeof id === 'string' && VALID_CAR_IDS.has(id)) {
          unlockedSet.add(id as CarId);
        }
      }
    }
    const unlockedCarIds = Array.from(unlockedSet);

    const equippedCarId: CarId =
      typeof parsed.equippedCarId === 'string' && unlockedSet.has(parsed.equippedCarId as CarId)
        ? (parsed.equippedCarId as CarId)
        : 'street-tuner';

    const titleSet = new Set<PlayerTitleId>(['rookie']);
    if (Array.isArray(parsed.unlockedTitleIds)) {
      for (const id of parsed.unlockedTitleIds) {
        if (typeof id === 'string' && VALID_TITLE_IDS.has(id)) {
          titleSet.add(id as PlayerTitleId);
        }
      }
    }
    for (const t of PLAYER_TITLES) {
      if (t.unlockLevel && level >= t.unlockLevel) {
        titleSet.add(t.id);
      }
    }
    const unlockedTitleIds = Array.from(titleSet);
    const equippedTitleId: PlayerTitleId =
      typeof parsed.equippedTitleId === 'string' && titleSet.has(parsed.equippedTitleId as PlayerTitleId)
        ? (parsed.equippedTitleId as PlayerTitleId)
        : unlockedTitleIds[unlockedTitleIds.length - 1] ?? 'rookie';

    const selectedWorldId: WorldId =
      typeof parsed.selectedWorldId === 'string' && VALID_WORLDS.has(parsed.selectedWorldId)
        ? (parsed.selectedWorldId as WorldId)
        : 'sky-circuit';

    const bestTime =
      typeof parsed.bestTime === 'number' && Number.isFinite(parsed.bestTime) && parsed.bestTime > 0
        ? parsed.bestTime
        : null;

    const ownedAccSet = new Set<string>();
    if (Array.isArray(parsed.ownedAccessoryIds)) {
      for (const id of parsed.ownedAccessoryIds) {
        if (typeof id === 'string' && getAccessorySpec(id)) {
          ownedAccSet.add(id);
        }
      }
    }
    // Automatically ensure any unlocked title grants its exclusive cosmetics!
    for (const tid of unlockedTitleIds) {
      for (const acc of getTitleExclusiveAccessories(tid)) {
        ownedAccSet.add(acc.id);
      }
    }

    const ownedWinSet = new Set<string>(['win-confetti-pop']);
    if (Array.isArray(parsed.ownedWinEffectIds)) {
      for (const id of parsed.ownedWinEffectIds) {
        if (typeof id === 'string' && getWinEffectSpec(id)) {
          ownedWinSet.add(id);
        }
      }
    }

    return {
      coins,
      level,
      mapSeed,
      unlockedCarIds,
      equippedCarId,
      unlockedTitleIds,
      equippedTitleId,
      selectedWorldId,
      bestTime,
      graphics: sanitizeGraphics(parsed.graphics),
      driving: sanitizeDriving(parsed.driving),
      controlLayout: sanitizeControlLayout(parsed.controlLayout),
      ownedAccessoryIds: Array.from(ownedAccSet),
      ownedWinEffectIds: Array.from(ownedWinSet),
      equippedCosmetics: sanitizeCosmetics(parsed.equippedCosmetics, ownedAccSet, ownedWinSet),
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
