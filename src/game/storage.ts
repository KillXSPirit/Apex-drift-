import {
  DEFAULT_CHARACTER_ID,
  getDriverCharacter,
} from './characters';
import {
  DEFAULT_EQUIPPED_COSMETICS,
  getAccessorySpec,
  getTitleExclusiveAccessories,
  getWinEffectSpec,
  type EquippedCosmetics,
} from './cosmetics';
import {
  AudioSettings,
  CameraSettings,
  CAR_CATALOG,
  CarCustomization,
  CarId,
  CarSpoilerMode,
  CarStance,
  ControlItemLayout,
  ControlLayoutSettings,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_CAMERA_SETTINGS,
  DEFAULT_CONTROL_LAYOUT,
  DEFAULT_DRIVING_SETTINGS,
  DEFAULT_ENVIRONMENT_SETTINGS,
  DEFAULT_GAMEPLAY_SETTINGS,
  DEFAULT_GRAPHICS_SETTINGS,
  DEFAULT_HAPTICS_SETTINGS,
  DEFAULT_OVERLAY_SETTINGS,
  DrivingSettings,
  EnvironmentSettings,
  GameplaySettings,
  GraphicsSettings,
  HapticsSettings,
  OverlaySettings,
  PLAYER_TITLES,
  PlayerTitleId,
  SaveData,
  SpecialAbilityId,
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
  bestDriftScore: 0,
  graphics: DEFAULT_GRAPHICS_SETTINGS,
  driving: DEFAULT_DRIVING_SETTINGS,
  controlLayout: DEFAULT_CONTROL_LAYOUT,
  environment: DEFAULT_ENVIRONMENT_SETTINGS,
  haptics: DEFAULT_HAPTICS_SETTINGS,
  audio: DEFAULT_AUDIO_SETTINGS,
  camera: DEFAULT_CAMERA_SETTINGS,
  gameplay: DEFAULT_GAMEPLAY_SETTINGS,
  overlay: DEFAULT_OVERLAY_SETTINGS,
  carCustomizations: {},
  ownedAccessoryIds: [],
  ownedWinEffectIds: ['win-confetti-pop'],
  equippedCosmetics: DEFAULT_EQUIPPED_COSMETICS,
  unlockedSpecialAbilities: [],
  equippedSpecialAbility: 'car',
  unlockedCharacterIds: [DEFAULT_CHARACTER_ID],
  equippedCharacterId: DEFAULT_CHARACTER_ID,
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
    offsetX: clampNum(c.offsetX, -1600, 1600, fallback.offsetX),
    offsetY: clampNum(c.offsetY, -1200, 1200, fallback.offsetY),
    scale: clampNum(c.scale, 0.65, 1.55, fallback.scale),
  };
}

function sanitizeControlLayout(raw: unknown): ControlLayoutSettings {
  if (!raw || typeof raw !== 'object') {
    return {
      wheel: { ...DEFAULT_CONTROL_LAYOUT.wheel },
      ability: { ...DEFAULT_CONTROL_LAYOUT.ability },
      brake: { ...DEFAULT_CONTROL_LAYOUT.brake },
      airGas: { ...DEFAULT_CONTROL_LAYOUT.airGas },
      dash: { ...DEFAULT_CONTROL_LAYOUT.dash },
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    wheel: sanitizeControlItem(obj.wheel, DEFAULT_CONTROL_LAYOUT.wheel),
    ability: sanitizeControlItem(obj.ability, DEFAULT_CONTROL_LAYOUT.ability),
    brake: sanitizeControlItem(obj.brake, DEFAULT_CONTROL_LAYOUT.brake),
    airGas: sanitizeControlItem(obj.airGas, DEFAULT_CONTROL_LAYOUT.airGas),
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

function sanitizeEnvironment(raw: unknown): EnvironmentSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ENVIRONMENT_SETTINGS };
  const e = raw as Record<string, unknown>;
  const timeOfDay =
    e.timeOfDay === 'day' || e.timeOfDay === 'sunset' || e.timeOfDay === 'night'
      ? e.timeOfDay
      : DEFAULT_ENVIRONMENT_SETTINGS.timeOfDay;
  const weather =
    e.weather === 'clear' || e.weather === 'rain'
      ? e.weather
      : DEFAULT_ENVIRONMENT_SETTINGS.weather;
  return { timeOfDay, weather };
}

function sanitizeHaptics(raw: unknown): HapticsSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_HAPTICS_SETTINGS };
  const h = raw as Record<string, unknown>;
  const enabled = typeof h.enabled === 'boolean' ? h.enabled : DEFAULT_HAPTICS_SETTINGS.enabled;
  const intensity =
    h.intensity === 'low' || h.intensity === 'medium' || h.intensity === 'high'
      ? h.intensity
      : DEFAULT_HAPTICS_SETTINGS.intensity;
  return { enabled, intensity };
}

function sanitizeAudio(raw: unknown): AudioSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_AUDIO_SETTINGS };
  const a = raw as Record<string, unknown>;
  return {
    masterVolume: clampNum(a.masterVolume, 0, 1, DEFAULT_AUDIO_SETTINGS.masterVolume),
    engineVolume: clampNum(a.engineVolume, 0, 1, DEFAULT_AUDIO_SETTINGS.engineVolume),
    sfxVolume: clampNum(a.sfxVolume, 0, 1, DEFAULT_AUDIO_SETTINGS.sfxVolume),
    musicVolume: clampNum(a.musicVolume, 0, 1, DEFAULT_AUDIO_SETTINGS.musicVolume),
  };
}

function sanitizeCamera(raw: unknown): CameraSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CAMERA_SETTINGS };
  const c = raw as Record<string, unknown>;
  const mode =
    c.mode === 'dynamic' || c.mode === 'close' || c.mode === 'far'
      ? c.mode
      : DEFAULT_CAMERA_SETTINGS.mode;
  const shake = typeof c.shake === 'boolean' ? c.shake : DEFAULT_CAMERA_SETTINGS.shake;
  const dynamicZoom =
    typeof c.dynamicZoom === 'boolean' ? c.dynamicZoom : DEFAULT_CAMERA_SETTINGS.dynamicZoom;
  return { mode, shake, dynamicZoom };
}

function sanitizeGameplay(raw: unknown): GameplaySettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_GAMEPLAY_SETTINGS };
  const g = raw as Record<string, unknown>;
  const difficulty =
    g.difficulty === 'casual' || g.difficulty === 'pro' || g.difficulty === 'legend'
      ? g.difficulty
      : DEFAULT_GAMEPLAY_SETTINGS.difficulty;
  return { difficulty };
}

function sanitizeOverlay(raw: unknown): OverlaySettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_OVERLAY_SETTINGS };
  const o = raw as Record<string, unknown>;
  const mode =
    o.mode === 'minimal' || o.mode === 'detailed' || o.mode === 'advanced'
      ? o.mode
      : DEFAULT_OVERLAY_SETTINGS.mode;
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : DEFAULT_OVERLAY_SETTINGS.enabled,
    mode,
    autoOptimize:
      typeof o.autoOptimize === 'boolean' ? o.autoOptimize : DEFAULT_OVERLAY_SETTINGS.autoOptimize,
    showFps: typeof o.showFps === 'boolean' ? o.showFps : DEFAULT_OVERLAY_SETTINGS.showFps,
    showAvgLow: typeof o.showAvgLow === 'boolean' ? o.showAvgLow : DEFAULT_OVERLAY_SETTINGS.showAvgLow,
    showFrameTime:
      typeof o.showFrameTime === 'boolean' ? o.showFrameTime : DEFAULT_OVERLAY_SETTINGS.showFrameTime,
    showGraph: typeof o.showGraph === 'boolean' ? o.showGraph : DEFAULT_OVERLAY_SETTINGS.showGraph,
    showBattery:
      typeof o.showBattery === 'boolean' ? o.showBattery : DEFAULT_OVERLAY_SETTINGS.showBattery,
    showMemory: typeof o.showMemory === 'boolean' ? o.showMemory : DEFAULT_OVERLAY_SETTINGS.showMemory,
    showEffects:
      typeof o.showEffects === 'boolean' ? o.showEffects : DEFAULT_OVERLAY_SETTINGS.showEffects,
    showAssistant:
      typeof o.showAssistant === 'boolean' ? o.showAssistant : DEFAULT_OVERLAY_SETTINGS.showAssistant,
    offsetX: clampNum(o.offsetX, -1400, 1400, DEFAULT_OVERLAY_SETTINGS.offsetX),
    offsetY: clampNum(o.offsetY, -1000, 1000, DEFAULT_OVERLAY_SETTINGS.offsetY),
  };
}

const VALID_HEX_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeCarCustomizations(raw: unknown): Partial<Record<CarId, CarCustomization>> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: Partial<Record<CarId, CarCustomization>> = {};
  for (const key of Object.keys(obj)) {
    if (!VALID_CAR_IDS.has(key)) continue;
    const entry = obj[key];
    if (!entry || typeof entry !== 'object') continue;
    const c = entry as Record<string, unknown>;
    const paintHex = typeof c.paintHex === 'string' && VALID_HEX_RE.test(c.paintHex) ? c.paintHex : null;
    const rimHex = typeof c.rimHex === 'string' && VALID_HEX_RE.test(c.rimHex) ? c.rimHex : null;
    const stance: CarStance =
      c.stance === 'stock' || c.stance === 'lowered' || c.stance === 'slammed' || c.stance === 'lifted'
        ? c.stance
        : 'stock';
    const spoilerMode: CarSpoilerMode =
      c.spoilerMode === 'stock' || c.spoilerMode === 'carbon' || c.spoilerMode === 'tall' || c.spoilerMode === 'none'
        ? c.spoilerMode
        : 'stock';
    const rawU = (c.upgrades && typeof c.upgrades === 'object' ? c.upgrades : {}) as Record<string, unknown>;
    out[key as CarId] = {
      paintHex,
      rimHex,
      stance,
      spoilerMode,
      upgrades: {
        engine: Math.round(clampNum(rawU.engine, 0, 5, 0)),
        tires: Math.round(clampNum(rawU.tires, 0, 5, 0)),
        turbo: Math.round(clampNum(rawU.turbo, 0, 5, 0)),
        aero: Math.round(clampNum(rawU.aero, 0, 5, 0)),
        nitrous: Math.round(clampNum(rawU.nitrous, 0, 5, 0)),
        driftCore: Math.round(clampNum(rawU.driftCore, 0, 5, 0)),
      },
    };
  }
  return out;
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
    glider: checkAcc(c.glider, 'glider'),
    winEffect,
  };
}

const LEGACY_STORAGE_KEYS = [
  'apex_drift_save_v1',
  'apex_drift_save',
  'hyper_drift_save_v1',
  'hyper_drift_save',
];

export function sanitizeSaveData(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SAVE };
  const parsed = raw as Partial<SaveData>;

  const coins =
    typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
      ? Math.max(0, Math.min(100000000, Math.floor(parsed.coins)))
      : 0;
  const level =
    typeof parsed.level === 'number' && Number.isFinite(parsed.level)
      ? Math.max(1, Math.min(9999, Math.floor(parsed.level)))
      : 1;
  const mapSeed =
    typeof parsed.mapSeed === 'number' && Number.isFinite(parsed.mapSeed)
      ? Math.max(1, Math.min(9999999, Math.floor(parsed.mapSeed)))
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

  const specialSet = new Set<SpecialAbilityId>();
  if (Array.isArray(parsed.unlockedSpecialAbilities)) {
    for (const id of parsed.unlockedSpecialAbilities) {
      if (id === 'phantom-eclipse' || id === 'sovereign-overdrive') {
        specialSet.add(id);
      }
    }
  }
  if (titleSet.has('owner')) {
    specialSet.add('sovereign-overdrive');
  }
  const unlockedSpecialAbilities = Array.from(specialSet);
  const equippedSpecialAbility: SpecialAbilityId =
    parsed.equippedSpecialAbility === 'phantom-eclipse' ||
    parsed.equippedSpecialAbility === 'sovereign-overdrive'
      ? specialSet.has(parsed.equippedSpecialAbility)
        ? parsed.equippedSpecialAbility
        : 'car'
      : 'car';

  const charSet = new Set<string>([DEFAULT_CHARACTER_ID]);
  if (Array.isArray(parsed.unlockedCharacterIds)) {
    for (const id of parsed.unlockedCharacterIds) {
      if (typeof id === 'string' && getDriverCharacter(id).id === id) {
        charSet.add(id);
      }
    }
  }
  if (titleSet.has('owner')) {
    charSet.add('sovereign-pilot');
  }
  const unlockedCharacterIds = Array.from(charSet);
  const equippedCharacterId =
    typeof parsed.equippedCharacterId === 'string' && charSet.has(parsed.equippedCharacterId)
      ? parsed.equippedCharacterId
      : DEFAULT_CHARACTER_ID;

  const bestDriftScore =
    typeof parsed.bestDriftScore === 'number' &&
    Number.isFinite(parsed.bestDriftScore) &&
    parsed.bestDriftScore >= 0
      ? Math.min(100000000, Math.floor(parsed.bestDriftScore))
      : 0;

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
    bestDriftScore,
    graphics: sanitizeGraphics(parsed.graphics),
    driving: sanitizeDriving(parsed.driving),
    controlLayout: sanitizeControlLayout(parsed.controlLayout),
    environment: sanitizeEnvironment(parsed.environment),
    haptics: sanitizeHaptics(parsed.haptics),
    audio: sanitizeAudio(parsed.audio),
    camera: sanitizeCamera(parsed.camera),
    gameplay: sanitizeGameplay(parsed.gameplay),
    overlay: sanitizeOverlay(parsed.overlay),
    carCustomizations: sanitizeCarCustomizations(parsed.carCustomizations),
    ownedAccessoryIds: Array.from(ownedAccSet),
    ownedWinEffectIds: Array.from(ownedWinSet),
    equippedCosmetics: sanitizeCosmetics(parsed.equippedCosmetics, ownedAccSet, ownedWinSet),
    unlockedSpecialAbilities,
    equippedSpecialAbility,
    unlockedCharacterIds,
    equippedCharacterId,
  };
}

export function loadSaveData(): SaveData {
  try {
    let raw = window.localStorage.getItem(STORAGE_KEY);
    let migratedFromLegacy = false;
    if (!raw) {
      for (const legacyKey of LEGACY_STORAGE_KEYS) {
        const candidate = window.localStorage.getItem(legacyKey);
        if (candidate) {
          raw = candidate;
          migratedFromLegacy = true;
          break;
        }
      }
    }
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed: unknown = JSON.parse(raw);
    const sanitized = sanitizeSaveData(parsed);
    if (migratedFromLegacy) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    }
    return sanitized;
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

type SaveListener = (save: SaveData) => void;
const saveListeners = new Set<SaveListener>();
let lastPersistedJson = '';

export function subscribeSaveChanges(listener: SaveListener): () => void {
  saveListeners.add(listener);
  return () => {
    saveListeners.delete(listener);
  };
}

export function persistSaveData(data: SaveData): void {
  try {
    const serialized = JSON.stringify(data);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    if (serialized !== lastPersistedJson) {
      lastPersistedJson = serialized;
      saveListeners.forEach((fn) => fn(data));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function hasMeaningfulProgress(save: SaveData): boolean {
  return (
    save.level > 1 ||
    save.coins > 0 ||
    save.unlockedCarIds.length > 1 ||
    save.ownedAccessoryIds.length > 0 ||
    save.ownedWinEffectIds.length > 1 ||
    save.unlockedSpecialAbilities.length > 0 ||
    save.unlockedCharacterIds.length > 1 ||
    save.bestTime !== null ||
    (save.bestDriftScore ?? 0) > 0 ||
    Object.keys(save.carCustomizations ?? {}).length > 0
  );
}

function progressScore(save: SaveData): number {
  return (
    save.level * 1000 +
    save.unlockedCarIds.length * 500 +
    save.ownedAccessoryIds.length * 40 +
    save.ownedWinEffectIds.length * 40 +
    save.unlockedCharacterIds.length * 100 +
    save.coins * 0.1
  );
}

export function mergeSaveData(
  localSave: SaveData,
  incomingSave: SaveData,
  preferLoadout: 'local' | 'incoming' | 'richer' = 'richer',
): SaveData {
  const a = sanitizeSaveData(localSave);
  const b = sanitizeSaveData(incomingSave);

  const pickIncoming =
    preferLoadout === 'incoming' ||
    (preferLoadout === 'richer' && progressScore(b) > progressScore(a));
  const primary = pickIncoming ? b : a;
  const secondary = pickIncoming ? a : b;

  const unlockedCarIds = Array.from(new Set([...a.unlockedCarIds, ...b.unlockedCarIds]));
  const unlockedTitleIds = Array.from(new Set([...a.unlockedTitleIds, ...b.unlockedTitleIds]));
  const ownedAccessoryIds = Array.from(new Set([...a.ownedAccessoryIds, ...b.ownedAccessoryIds]));
  const ownedWinEffectIds = Array.from(new Set([...a.ownedWinEffectIds, ...b.ownedWinEffectIds]));
  const unlockedSpecialAbilities = Array.from(
    new Set([...a.unlockedSpecialAbilities, ...b.unlockedSpecialAbilities]),
  );
  const unlockedCharacterIds = Array.from(
    new Set([...a.unlockedCharacterIds, ...b.unlockedCharacterIds]),
  );

  const mergedCustomizations: Partial<Record<CarId, CarCustomization>> = {};
  const allCarIds = new Set([
    ...Object.keys(a.carCustomizations ?? {}),
    ...Object.keys(b.carCustomizations ?? {}),
  ]) as Set<CarId>;

  allCarIds.forEach((cid) => {
    const ca = a.carCustomizations?.[cid];
    const cb = b.carCustomizations?.[cid];
    if (ca && cb) {
      const pFirst = pickIncoming ? cb : ca;
      const pSecond = pickIncoming ? ca : cb;
      mergedCustomizations[cid] = {
        paintHex: pFirst.paintHex ?? pSecond.paintHex,
        rimHex: pFirst.rimHex ?? pSecond.rimHex,
        stance: pFirst.stance !== 'stock' ? pFirst.stance : pSecond.stance,
        spoilerMode: pFirst.spoilerMode !== 'stock' ? pFirst.spoilerMode : pSecond.spoilerMode,
        upgrades: {
          engine: Math.max(ca.upgrades.engine ?? 0, cb.upgrades.engine ?? 0),
          tires: Math.max(ca.upgrades.tires ?? 0, cb.upgrades.tires ?? 0),
          turbo: Math.max(ca.upgrades.turbo ?? 0, cb.upgrades.turbo ?? 0),
          aero: Math.max(ca.upgrades.aero ?? 0, cb.upgrades.aero ?? 0),
          nitrous: Math.max(ca.upgrades.nitrous ?? 0, cb.upgrades.nitrous ?? 0),
          driftCore: Math.max(ca.upgrades.driftCore ?? 0, cb.upgrades.driftCore ?? 0),
        },
      };
    } else if (ca || cb) {
      mergedCustomizations[cid] = (ca ?? cb)!;
    }
  });

  const bestTime =
    a.bestTime !== null && b.bestTime !== null
      ? Math.min(a.bestTime, b.bestTime)
      : a.bestTime ?? b.bestTime;

  return sanitizeSaveData({
    ...primary,
    coins: Math.max(a.coins, b.coins),
    level: Math.max(a.level, b.level),
    mapSeed: Math.max(a.mapSeed, b.mapSeed),
    bestTime,
    bestDriftScore: Math.max(a.bestDriftScore ?? 0, b.bestDriftScore ?? 0),
    unlockedCarIds,
    equippedCarId: primary.equippedCarId || secondary.equippedCarId,
    unlockedTitleIds,
    equippedTitleId: primary.equippedTitleId || secondary.equippedTitleId,
    ownedAccessoryIds,
    ownedWinEffectIds,
    unlockedSpecialAbilities,
    unlockedCharacterIds,
    carCustomizations: mergedCustomizations,
  });
}

const BACKUP_PREFIX = 'APEX1:';

export function encodeSaveBackupCode(save: SaveData): string {
  const sanitized = sanitizeSaveData(save);
  const json = JSON.stringify(sanitized);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return `${BACKUP_PREFIX}${btoa(bin)}`;
}

export function decodeSaveBackupCode(rawInput: string): SaveData | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  try {
    let jsonStr = trimmed;
    if (trimmed.toUpperCase().startsWith(BACKUP_PREFIX)) {
      const b64 = trimmed.slice(BACKUP_PREFIX.length).trim();
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      jsonStr = new TextDecoder().decode(bytes);
    }
    const parsed: unknown = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object') return null;
    // Ensure it looks like a game save object (must have at least one recognized save key)
    const obj = parsed as Record<string, unknown>;
    if (
      obj.coins === undefined &&
      obj.level === undefined &&
      obj.unlockedCarIds === undefined &&
      obj.equippedCarId === undefined
    ) {
      return null;
    }
    return sanitizeSaveData(parsed);
  } catch {
    return null;
  }
}
