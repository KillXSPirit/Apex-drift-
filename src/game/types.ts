import type { EquippedCosmetics } from './cosmetics';

export type GamePhase = 'title' | 'garage' | 'racing' | 'victory' | 'wipeout';

export type WorldId = 'sky-circuit' | 'sunset-canyon';

export type CarId =
  | 'street-tuner'
  | 'muscle-charger'
  | 'cyber-electric'
  | 'delivery-pickup'
  | 'apex-formula'
  | 'starlight-gt'
  | 'phantom-drift'
  | 'magma-buggy'
  | 'aurora-valkyrie'
  | 'solaris-ronin'
  | 'celestial-apex'
  | 'nebula-phantom'
  | 'chrono-hyperion'
  | 'omega-sovereign'
  | 'apex-monarch';

export type AssistLevel = 'low' | 'medium' | 'high';
export type SteerSensitivity = 'relaxed' | 'normal' | 'sharp';
export type AutoCenterSpeed = 'gentle' | 'smooth' | 'fast';

export type PlayerTitleId =
  | 'rookie'
  | 'street-racer'
  | 'track-ace'
  | 'champion'
  | 'owner'
  | 'developer'
  | 'drift-king'
  | 'glitch-master'
  | 'sky-legend'
  | 'apex-pro';

export interface PlayerTitleSpec {
  id: PlayerTitleId;
  label: string;
  colorHex: string;
  bgHex: string;
  borderHex: string;
  source: string;
  unlockLevel?: number;
  code?: string;
  codeHash?: string;
}

export const PLAYER_TITLES: ReadonlyArray<PlayerTitleSpec> = [
  {
    id: 'rookie',
    label: 'ROOKIE',
    colorHex: '#e2e8f0',
    bgHex: 'rgba(15,23,42,0.82)',
    borderHex: 'rgba(148,163,184,0.45)',
    source: 'Starter',
    unlockLevel: 1,
  },
  {
    id: 'street-racer',
    label: 'STREET RACER',
    colorHex: '#38bdf8',
    bgHex: 'rgba(12,74,110,0.65)',
    borderHex: 'rgba(56,189,248,0.55)',
    source: 'Reach Level 2',
    unlockLevel: 2,
  },
  {
    id: 'track-ace',
    label: 'TRACK ACE',
    colorHex: '#4ade80',
    bgHex: 'rgba(20,83,45,0.65)',
    borderHex: 'rgba(74,222,128,0.55)',
    source: 'Reach Level 4',
    unlockLevel: 4,
  },
  {
    id: 'champion',
    label: 'CHAMPION',
    colorHex: '#fbbf24',
    bgHex: 'rgba(120,53,15,0.72)',
    borderHex: 'rgba(251,191,36,0.65)',
    source: 'Reach Level 8',
    unlockLevel: 8,
  },
  {
    id: 'owner',
    label: 'OWNER',
    colorHex: '#fde047',
    bgHex: 'rgba(113,63,18,0.85)',
    borderHex: 'rgba(250,204,21,0.9)',
    source: 'Private',
    codeHash: '78930f0f-016fb436',
  },
  {
    id: 'developer',
    label: 'DEVELOPER',
    colorHex: '#67e8f9',
    bgHex: 'rgba(22,78,99,0.85)',
    borderHex: 'rgba(34,211,238,0.9)',
    source: 'Private',
    codeHash: '56eb6587-444082af',
  },
  {
    id: 'drift-king',
    label: 'DRIFT KING',
    colorHex: '#fb923c',
    bgHex: 'rgba(124,45,18,0.82)',
    borderHex: 'rgba(251,146,60,0.82)',
    source: 'Code: PRO-DRIFT',
    code: 'PRO-DRIFT',
  },
  {
    id: 'glitch-master',
    label: 'GLITCH MASTER',
    colorHex: '#d8b4fe',
    bgHex: 'rgba(88,28,135,0.82)',
    borderHex: 'rgba(192,132,252,0.85)',
    source: 'Code: GLITCH-GOD',
    code: 'GLITCH-GOD',
  },
  {
    id: 'sky-legend',
    label: 'SKY LEGEND',
    colorHex: '#fbcfe8',
    bgHex: 'rgba(131,24,67,0.82)',
    borderHex: 'rgba(244,114,182,0.85)',
    source: 'Code: LEGEND-99',
    code: 'LEGEND-99',
  },
  {
    id: 'apex-pro',
    label: 'APEX PRO',
    colorHex: '#6ee7b7',
    bgHex: 'rgba(6,78,59,0.82)',
    borderHex: 'rgba(52,211,153,0.85)',
    source: 'Code: TURBO-120',
    code: 'TURBO-120',
  },
];

export function getPlayerTitle(id: PlayerTitleId): PlayerTitleSpec {
  return PLAYER_TITLES.find((t) => t.id === id) ?? PLAYER_TITLES[0];
}

function hashTitleCode(s: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= c + i * 17;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}-${h2.toString(16).padStart(8, '0')}`;
}

export function findTitleByCode(rawCode: string): PlayerTitleSpec | null {
  const norm = rawCode.trim().toUpperCase();
  if (!norm) return null;
  const hashed = hashTitleCode(norm);
  return (
    PLAYER_TITLES.find(
      (t) => (t.code && t.code === norm) || (t.codeHash && t.codeHash === hashed),
    ) ?? null
  );
}

export interface DrivingSettings {
  steeringAssist: AssistLevel;
  edgeGuard: boolean;
  sensitivity: SteerSensitivity;
  autoCenter: AutoCenterSpeed;
}

export const DEFAULT_DRIVING_SETTINGS: DrivingSettings = {
  steeringAssist: 'high',
  edgeGuard: true,
  sensitivity: 'normal',
  autoCenter: 'smooth',
};

export interface ControlItemLayout {
  offsetX: number;
  offsetY: number;
  scale: number;
}

export interface ControlLayoutSettings {
  wheel: ControlItemLayout;
  ability: ControlItemLayout;
  brake: ControlItemLayout;
  airGas: ControlItemLayout;
  dash: ControlItemLayout;
}

export const DEFAULT_CONTROL_LAYOUT: ControlLayoutSettings = {
  wheel: { offsetX: 0, offsetY: 0, scale: 1 },
  ability: { offsetX: 0, offsetY: 0, scale: 1 },
  brake: { offsetX: 0, offsetY: 0, scale: 1 },
  airGas: { offsetX: 0, offsetY: 0, scale: 1 },
  dash: { offsetX: 0, offsetY: 0, scale: 1 },
};

export interface CarAbilitySpec {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  cooldownSec: number;
  durationSec: number;
  colorHex: string;
}

export type SpecialAbilityId = 'car' | 'phantom-eclipse' | 'sovereign-overdrive';

export interface SpecialAbilitySpec extends CarAbilitySpec {
  id: Exclude<SpecialAbilityId, 'car'>;
  source: 'owner' | 'secret';
  price?: number;
  tag: string;
}

export const SECRET_ABILITY_PRICE = 4500;

export const SPECIAL_ABILITIES: ReadonlyArray<SpecialAbilitySpec> = [
  {
    id: 'sovereign-overdrive',
    name: 'Sovereign Overdrive',
    shortLabel: 'CROWN',
    description:
      'Blasts nearby rivals away, warps ahead +18m in ghost mode, breaks the speed cap (1.72×), fills 100% drift charge, slows rivals & pulls coins across 18m.',
    cooldownSec: 8,
    durationSec: 3.4,
    colorHex: '#fde047',
    source: 'owner',
    tag: 'OWNER EXCLUSIVE',
  },
  {
    id: 'phantom-eclipse',
    name: 'Phantom Eclipse',
    shortLabel: 'ECLIPSE',
    description:
      'Secret void power: warps forward +34m in ghost mode, slows rivals inside an eclipse vortex, surges to 1.62× speed, charges +80% drift & pulls nearby coins.',
    cooldownSec: 9,
    durationSec: 2.8,
    colorHex: '#a855f7',
    source: 'secret',
    price: SECRET_ABILITY_PRICE,
    tag: 'SECRET VAULT',
  },
];

export function getSpecialAbilitySpec(id: SpecialAbilityId): SpecialAbilitySpec | null {
  if (id === 'car') return null;
  return SPECIAL_ABILITIES.find((a) => a.id === id) ?? null;
}

export function resolveEffectiveAbility(
  carId: CarId,
  equippedSpecial: SpecialAbilityId,
): CarAbilitySpec {
  const sp = getSpecialAbilitySpec(equippedSpecial);
  if (sp) return sp;
  return getCarSpec(carId).ability;
}

export interface WorldSpec {
  id: WorldId;
  name: string;
  subtitle: string;
  accentHex: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  bgGradient: string;
}

export interface LevelThemeSpec {
  id: string;
  name: string;
  isCanyonStyle: boolean;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  warmGlow: number;
  lowerTint: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunRadius: number;
  cloudColor: number;
  cloudEmissive: number;
  roadTint: number;
  sideColor: number;
  undersideColor: number;
  safeEdgeColor: number;
  railPrimary: number;
  railAlt: number;
  pillarColor: number;
  islandTop: number;
  islandBase: number;
  treeLeaf: number;
  seaColor: number;
  gateColor: number;
  beaconColor: number;
  moteColor: number;
  hemiSky: number;
  hemiGround: number;
  keyColor: number;
  rimColor: number;
  rampEmissive: number;
  accentHex: string;
}

export const LEVEL_THEMES: ReadonlyArray<LevelThemeSpec> = [
  {
    id: 'sky-circuit',
    name: 'Sky Circuit',
    isCanyonStyle: false,
    skyTop: 0x0284c7,
    skyMid: 0x38bdf8,
    skyHorizon: 0xe0f2fe,
    warmGlow: 0xfef3c7,
    lowerTint: 0xd6f0fe,
    fogColor: 0xbae6fd,
    fogDensity: 0.0017,
    sunColor: 0xfef9c3,
    sunRadius: 26,
    cloudColor: 0xffffff,
    cloudEmissive: 0xe0f2fe,
    roadTint: 0xffffff,
    sideColor: 0xf8fafc,
    undersideColor: 0x94a3b8,
    safeEdgeColor: 0xe2e8f0,
    railPrimary: 0xff3b5c,
    railAlt: 0xf8fafc,
    pillarColor: 0xe2e8f0,
    islandTop: 0x22c55e,
    islandBase: 0x94a3b8,
    treeLeaf: 0x16a34a,
    seaColor: 0xe0f2fe,
    gateColor: 0x22d3ee,
    beaconColor: 0xfacc15,
    moteColor: 0xe0f2fe,
    hemiSky: 0xbfe8ff,
    hemiGround: 0xfde68a,
    keyColor: 0xfff4d6,
    rimColor: 0x7dd3fc,
    rampEmissive: 0x0ea5e9,
    accentHex: '#38bdf8',
  },
  {
    id: 'sunset-canyon',
    name: 'Sunset Canyon',
    isCanyonStyle: true,
    skyTop: 0x4c1d95,
    skyMid: 0xea580c,
    skyHorizon: 0xfde68a,
    warmGlow: 0xfef08a,
    lowerTint: 0xfdba74,
    fogColor: 0xfdba74,
    fogDensity: 0.0018,
    sunColor: 0xfde047,
    sunRadius: 46,
    cloudColor: 0xffedd5,
    cloudEmissive: 0xfb923c,
    roadTint: 0xfed7aa,
    sideColor: 0xd97706,
    undersideColor: 0x7c2d12,
    safeEdgeColor: 0xfed7aa,
    railPrimary: 0xf97316,
    railAlt: 0xfef3c7,
    pillarColor: 0xb45309,
    islandTop: 0xc2410c,
    islandBase: 0x9a3412,
    treeLeaf: 0x15803d,
    seaColor: 0xfed7aa,
    gateColor: 0xfbbf24,
    beaconColor: 0xf472b6,
    moteColor: 0xfde047,
    hemiSky: 0xfed7aa,
    hemiGround: 0x9a3412,
    keyColor: 0xffedd5,
    rimColor: 0xc084fc,
    rampEmissive: 0xf97316,
    accentHex: '#fb923c',
  },
  {
    id: 'emerald-alps',
    name: 'Emerald Alps',
    isCanyonStyle: false,
    skyTop: 0x0f766e,
    skyMid: 0x2dd4bf,
    skyHorizon: 0xd1fae5,
    warmGlow: 0xfef9c3,
    lowerTint: 0x99f6e4,
    fogColor: 0x99f6e4,
    fogDensity: 0.0016,
    sunColor: 0xfef9c3,
    sunRadius: 30,
    cloudColor: 0xf0fdf4,
    cloudEmissive: 0x5eead4,
    roadTint: 0xf0fdf4,
    sideColor: 0xecfdf5,
    undersideColor: 0x475569,
    safeEdgeColor: 0xd1fae5,
    railPrimary: 0x10b981,
    railAlt: 0xf8fafc,
    pillarColor: 0xcbd5e1,
    islandTop: 0x10b981,
    islandBase: 0x64748b,
    treeLeaf: 0x047857,
    seaColor: 0xccfbf1,
    gateColor: 0x34d399,
    beaconColor: 0xfde047,
    moteColor: 0xa7f3d0,
    hemiSky: 0x99f6e4,
    hemiGround: 0x34d399,
    keyColor: 0xfefce8,
    rimColor: 0x2dd4bf,
    rampEmissive: 0x10b981,
    accentHex: '#34d399',
  },
  {
    id: 'sakura-dusk',
    name: 'Sakura Dusk',
    isCanyonStyle: false,
    skyTop: 0x581c87,
    skyMid: 0xec4899,
    skyHorizon: 0xfbcfe8,
    warmGlow: 0xfde68a,
    lowerTint: 0xf5d0fe,
    fogColor: 0xf9a8d4,
    fogDensity: 0.00175,
    sunColor: 0xfef08a,
    sunRadius: 42,
    cloudColor: 0xfdf2f8,
    cloudEmissive: 0xf472b6,
    roadTint: 0xfce7f3,
    sideColor: 0xfbcfe8,
    undersideColor: 0x701a75,
    safeEdgeColor: 0xfdf2f8,
    railPrimary: 0xe11d48,
    railAlt: 0xfce7f3,
    pillarColor: 0xd8b4fe,
    islandTop: 0xf472b6,
    islandBase: 0x6b21a8,
    treeLeaf: 0xfbcfe8,
    seaColor: 0xf5d0fe,
    gateColor: 0xf472b6,
    beaconColor: 0x67e8f9,
    moteColor: 0xfbcfe8,
    hemiSky: 0xfbcfe8,
    hemiGround: 0xa855f7,
    keyColor: 0xfff1f2,
    rimColor: 0xc084fc,
    rampEmissive: 0xec4899,
    accentHex: '#f472b6',
  },
  {
    id: 'tropical-atoll',
    name: 'Coral Atoll',
    isCanyonStyle: true,
    skyTop: 0x0369a1,
    skyMid: 0x06b6d4,
    skyHorizon: 0xfef08a,
    warmGlow: 0xfde047,
    lowerTint: 0x67e8f9,
    fogColor: 0xa5f3fc,
    fogDensity: 0.00165,
    sunColor: 0xfef08a,
    sunRadius: 34,
    cloudColor: 0xecfeff,
    cloudEmissive: 0x67e8f9,
    roadTint: 0xfef9c3,
    sideColor: 0xf59e0b,
    undersideColor: 0x0e7490,
    safeEdgeColor: 0xfde68a,
    railPrimary: 0x06b6d4,
    railAlt: 0xfef08a,
    pillarColor: 0xfde68a,
    islandTop: 0xeab308,
    islandBase: 0xd97706,
    treeLeaf: 0x16a34a,
    seaColor: 0x22d3ee,
    gateColor: 0xfacc15,
    beaconColor: 0xfb7185,
    moteColor: 0xfef08a,
    hemiSky: 0xa5f3fc,
    hemiGround: 0xfde047,
    keyColor: 0xfef9c3,
    rimColor: 0x22d3ee,
    rampEmissive: 0x06b6d4,
    accentHex: '#22d3ee',
  },
  {
    id: 'frost-peak',
    name: 'Frost Peak',
    isCanyonStyle: false,
    skyTop: 0x1e3a8a,
    skyMid: 0x60a5fa,
    skyHorizon: 0xf0f9ff,
    warmGlow: 0xe0f2fe,
    lowerTint: 0xbfdbfe,
    fogColor: 0xdbeafe,
    fogDensity: 0.0016,
    sunColor: 0xf8fafc,
    sunRadius: 28,
    cloudColor: 0xf8fafc,
    cloudEmissive: 0x93c5fd,
    roadTint: 0xeff6ff,
    sideColor: 0xe2e8f0,
    undersideColor: 0x475569,
    safeEdgeColor: 0xf8fafc,
    railPrimary: 0x2563eb,
    railAlt: 0xf8fafc,
    pillarColor: 0xcbd5e1,
    islandTop: 0xf1f5f9,
    islandBase: 0x64748b,
    treeLeaf: 0x38bdf8,
    seaColor: 0xdbeafe,
    gateColor: 0x60a5fa,
    beaconColor: 0x38bdf8,
    moteColor: 0xffffff,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x93c5fd,
    keyColor: 0xf0f9ff,
    rimColor: 0x818cf8,
    rampEmissive: 0x3b82f6,
    accentHex: '#60a5fa',
  },
];

export function getLevelTheme(worldId: WorldId, level: number): LevelThemeSpec {
  // Level 1 uses the player's chosen starting world; every level after cycles fresh worlds!
  if (level <= 1) {
    return worldId === 'sunset-canyon' ? LEVEL_THEMES[1] : LEVEL_THEMES[0];
  }
  const offset = worldId === 'sunset-canyon' ? 1 : 0;
  return LEVEL_THEMES[(level - 1 + offset) % LEVEL_THEMES.length];
}

export const WORLDS: ReadonlyArray<WorldSpec> = [
  {
    id: 'sky-circuit',
    name: 'Sky Circuit',
    subtitle: 'Sunlit clouds & pine islands',
    accentHex: '#38bdf8',
    skyTop: 0x0284c7,
    skyMid: 0x38bdf8,
    skyHorizon: 0xe0f2fe,
    fogColor: 0xbae6fd,
    fogDensity: 0.0017,
    bgGradient: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 55%, #fde68a 100%)',
  },
  {
    id: 'sunset-canyon',
    name: 'Sunset Canyon',
    subtitle: 'Golden mesas & warm dusk',
    accentHex: '#fb923c',
    skyTop: 0x4c1d95,
    skyMid: 0xea580c,
    skyHorizon: 0xfde68a,
    fogColor: 0xfdba74,
    fogDensity: 0.0018,
    bgGradient: 'linear-gradient(135deg, #4c1d95 0%, #ea580c 58%, #fde047 100%)',
  },
];

export function getWorldSpec(id: WorldId): WorldSpec {
  return WORLDS.find((w) => w.id === id) ?? WORLDS[0];
}

export interface CarTrimBonus {
  label: string;
  heightMult: number;
  speedMult: number;
  chainWindowBonus: number;
  hitboxBonus: number;
  airStrafeBonus: number;
}

export interface CarSpec {
  id: CarId;
  name: string;
  tagline: string;
  price: number;
  unlockLevel: number;
  bodyColor: number;
  stripeColor: number;
  accentHex: string;
  topSpeedMultiplier: number;
  accelMultiplier: number;
  driftAssist: number;
  boostPower: number;
  maxMphDisplay: number;
  stats: {
    speed: number;
    drift: number;
    boost: number;
  };
  ownerExclusive?: boolean;
  trimBonus?: CarTrimBonus;
  ability: CarAbilitySpec;
}

export type GraphicsQuality = 'low' | 'hd' | 'ultra' | '4k';
export type FpsTarget = 60 | 120;
export type ParticleDensity = 'normal' | 'max';

export interface GraphicsSettings {
  quality: GraphicsQuality;
  fpsTarget: FpsTarget;
  shadows: boolean;
  particles: ParticleDensity;
  showFps: boolean;
  autoScale: boolean;
}

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  quality: 'hd',
  fpsTarget: 120,
  shadows: true,
  particles: 'normal',
  showFps: true,
  autoScale: true,
};

export interface QualityPresetSpec {
  id: GraphicsQuality;
  label: string;
  tag: string;
  description: string;
  targetPixelRatio: number;
  shadowMapSize: number;
  shadowsDefault: boolean;
  particlesDefault: ParticleDensity;
  exposure: number;
  toneBias: number;
}

export const QUALITY_PRESETS: ReadonlyArray<QualityPresetSpec> = [
  {
    id: 'low',
    label: 'Smooth',
    tag: 'BATTERY',
    description: 'Fastest & coolest on older iPads',
    targetPixelRatio: 1.0,
    shadowMapSize: 512,
    shadowsDefault: false,
    particlesDefault: 'normal',
    exposure: 1.08,
    toneBias: 0,
  },
  {
    id: 'hd',
    label: 'HD',
    tag: 'BALANCED',
    description: 'Sharp visuals & silky 120 FPS performance',
    targetPixelRatio: 1.15,
    shadowMapSize: 512,
    shadowsDefault: true,
    particlesDefault: 'normal',
    exposure: 1.11,
    toneBias: 0.02,
  },
  {
    id: 'ultra',
    label: 'Ultra',
    tag: 'PRO',
    description: 'Retina crispness with soft shadows & rich glow',
    targetPixelRatio: 1.5,
    shadowMapSize: 1024,
    shadowsDefault: true,
    particlesDefault: 'max',
    exposure: 1.14,
    toneBias: 0.04,
  },
  {
    id: '4k',
    label: '4K',
    tag: 'MAX',
    description: 'Supersampled 4K edges & cinema shadows',
    targetPixelRatio: 2.25,
    shadowMapSize: 2048,
    shadowsDefault: true,
    particlesDefault: 'max',
    exposure: 1.17,
    toneBias: 0.06,
  },
];

export function getQualityPreset(id: GraphicsQuality): QualityPresetSpec {
  return QUALITY_PRESETS.find((q) => q.id === id) ?? QUALITY_PRESETS[2];
}

export type TimeOfDay = 'day' | 'sunset' | 'night';
export type WeatherMode = 'clear' | 'rain';
export type GarageCameraPreset = 'wide' | 'overview' | 'front' | 'rear' | 'wheels';

export interface EnvironmentSettings {
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
}

export const DEFAULT_ENVIRONMENT_SETTINGS: EnvironmentSettings = {
  timeOfDay: 'day',
  weather: 'clear',
};

export type CarStance = 'stock' | 'lowered' | 'slammed' | 'lifted';
export type CarSpoilerMode = 'stock' | 'carbon' | 'tall' | 'none';

export interface CarUpgrades {
  engine: number; // 0-5
  tires: number; // 0-5
  turbo: number; // 0-5
  aero: number; // 0-5
  nitrous: number; // 0-5
  driftCore: number; // 0-5
}

export interface CarCustomization {
  paintHex: string | null; // null = factory color
  rimHex: string | null; // null = factory rim
  stance: CarStance;
  spoilerMode: CarSpoilerMode;
  upgrades: CarUpgrades;
}

export const DEFAULT_CAR_CUSTOMIZATION: CarCustomization = {
  paintHex: null,
  rimHex: null,
  stance: 'stock',
  spoilerMode: 'stock',
  upgrades: { engine: 0, tires: 0, turbo: 0, aero: 0, nitrous: 0, driftCore: 0 },
};

export const PAINT_SWATCHES: ReadonlyArray<{ name: string; hex: string | null }> = [
  { name: 'Factory', hex: null },
  { name: 'Crimson', hex: '#ef4444' },
  { name: 'Sunset', hex: '#f97316' },
  { name: 'Solar', hex: '#facc15' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Hyper Cyan', hex: '#06b6d4' },
  { name: 'Sapphire', hex: '#2563eb' },
  { name: 'Ultraviolet', hex: '#7c3aed' },
  { name: 'Sakura', hex: '#f472b6' },
  { name: 'Pearl White', hex: '#f8fafc' },
  { name: 'Slate', hex: '#334155' },
  { name: 'Obsidian', hex: '#0f172a' },
];

export const RIM_SWATCHES: ReadonlyArray<{ name: string; hex: string | null }> = [
  { name: 'Factory', hex: null },
  { name: 'Chrome', hex: '#e2e8f0' },
  { name: 'Gold', hex: '#facc15' },
  { name: 'Copper', hex: '#fb923c' },
  { name: 'Cyan', hex: '#22d3ee' },
  { name: 'Magenta', hex: '#e879f9' },
  { name: 'Crimson', hex: '#f43f5e' },
  { name: 'Lime', hex: '#4ade80' },
  { name: 'Stealth', hex: '#1e293b' },
];

export const MAX_CAR_UPGRADE_LEVEL = 5;

export const UPGRADE_META: ReadonlyArray<{
  key: keyof CarUpgrades;
  label: string;
  desc: string;
  colorHex: string;
  costs: readonly [number, number, number, number, number];
}> = [
  {
    key: 'engine',
    label: 'Engine',
    desc: 'Top speed & acceleration',
    colorHex: '#f97316',
    costs: [180, 420, 850, 1600, 2900],
  },
  {
    key: 'tires',
    label: 'Tires',
    desc: 'Corner grip & drift control',
    colorHex: '#22d3ee',
    costs: [160, 380, 780, 1450, 2650],
  },
  {
    key: 'turbo',
    label: 'Turbo',
    desc: 'Boost surge & charge rate',
    colorHex: '#a855f7',
    costs: [200, 460, 920, 1750, 3200],
  },
  {
    key: 'aero',
    label: 'Aero',
    desc: 'High-speed stability & air spin',
    colorHex: '#4ade80',
    costs: [150, 360, 740, 1380, 2500],
  },
  {
    key: 'nitrous',
    label: 'Nitro Core',
    desc: 'Fever rate & boost duration',
    colorHex: '#f43f5e',
    costs: [220, 500, 980, 1850, 3400],
  },
  {
    key: 'driftCore',
    label: 'Drift Gyro',
    desc: 'Drift multiplier & trick payout',
    colorHex: '#facc15',
    costs: [190, 440, 880, 1650, 3000],
  },
];

export function computeEffectiveCarStats(
  spec: CarSpec,
  custom?: CarCustomization,
): { speed: number; drift: number; boost: number; maxMph: number } {
  const u = { ...DEFAULT_CAR_CUSTOMIZATION.upgrades, ...(custom?.upgrades ?? {}) };
  const speed = Math.min(100, Math.round(spec.stats.speed + u.engine * 3.2 + u.aero * 1.2));
  const drift = Math.min(100, Math.round(spec.stats.drift + u.tires * 3.0 + u.driftCore * 2.2 + u.aero * 1.0));
  const boost = Math.min(100, Math.round(spec.stats.boost + u.turbo * 3.4 + u.nitrous * 2.4));
  const maxMph = Math.round(spec.maxMphDisplay + u.engine * 6 + u.turbo * 3.2 + u.nitrous * 1.6);
  return { speed, drift, boost, maxMph };
}

export interface SaveData {
  coins: number;
  level: number;
  mapSeed: number;
  unlockedCarIds: CarId[];
  equippedCarId: CarId;
  unlockedTitleIds: PlayerTitleId[];
  equippedTitleId: PlayerTitleId;
  selectedWorldId: WorldId;
  bestTime: number | null;
  bestDriftScore?: number;
  graphics: GraphicsSettings;
  driving: DrivingSettings;
  controlLayout: ControlLayoutSettings;
  environment?: EnvironmentSettings;
  haptics?: HapticsSettings;
  audio?: AudioSettings;
  camera?: CameraSettings;
  gameplay?: GameplaySettings;
  overlay?: OverlaySettings;
  carCustomizations?: Partial<Record<CarId, CarCustomization>>;
  ownedAccessoryIds: string[];
  ownedWinEffectIds: string[];
  equippedCosmetics: EquippedCosmetics;
  unlockedSpecialAbilities: SpecialAbilityId[];
  equippedSpecialAbility: SpecialAbilityId;
  unlockedCharacterIds: string[];
  equippedCharacterId: string;
}

export interface PodiumEntry {
  position: number;
  name: string;
  carId: CarId;
  colorHex: string;
  isPlayer: boolean;
  timeGapSec: number;
}

export interface TakedownPopup {
  id: number;
  label: string;
  sublabel?: string;
  tone?: 'gold' | 'cyan' | 'purple' | 'orange' | 'pink' | 'emerald';
}

export interface TelemetryFrame {
  steer: number;
  speedMph: number;
  driftAngleDeg: number;
  driftCharge: number;
  driftCharged: boolean;
  driftTier: 0 | 1 | 2 | 3;
  isDrifting: boolean;
  boostActive: boolean;
  boostRemaining: number;
  hyperSnapActive: boolean;
  phaseBlinkActive: boolean;
  driftCombo: number;
  airborne: boolean;
  airSpinDeg: number;
  skyFloating: boolean;
  skyFloatLift: number;
  trimChain: number;
  trimBoostActive: boolean;
  trimPrimeActive: boolean;
  airThrottle: -1 | 0 | 1;
  tiltDeg: number;
  gear: number;
  rpmRatio: number;
  batteryPct: number;
  kwOutput: number;
  abilityReadyPct: number;
  abilityActive: boolean;
  abilityCooldownSec: number;
  liveDriftScore: number;
  driftMultiplier: number;
  driftLabel: string;
  driftBonusTag: string;
  bestDriftScore: number;
  handbrakeActive: boolean;
  feverCharge: number;
  feverActive: boolean;
  feverRemainingSec: number;
  isBossRace: boolean;
  bossName: string;
  bossAhead: boolean;
  bossGapMeters: number;
  challengeTitle: string;
  challengeProgress: string;
  challengeDone: boolean;
}

export interface RaceRewards {
  podiumBonus: number;
  trackCoins: number;
  takedownCoins: number;
  trickCoins: number;
  bossBonus: number;
  streakBonus: number;
  totalEarned: number;
}

export type HapticsIntensity = 'low' | 'medium' | 'high';
export interface HapticsSettings {
  enabled: boolean;
  intensity: HapticsIntensity;
}
export const DEFAULT_HAPTICS_SETTINGS: HapticsSettings = {
  enabled: true,
  intensity: 'medium',
};

export interface AudioSettings {
  masterVolume: number; // 0..1
  engineVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
}
export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.9,
  engineVolume: 0.85,
  sfxVolume: 0.9,
  musicVolume: 0.8,
};

export type CameraMode = 'dynamic' | 'close' | 'far';
export interface CameraSettings {
  mode: CameraMode;
  shake: boolean;
  dynamicZoom: boolean;
}
export const DEFAULT_CAMERA_SETTINGS: CameraSettings = {
  mode: 'dynamic',
  shake: true,
  dynamicZoom: true,
};

export type BotDifficulty = 'casual' | 'pro' | 'legend';
export interface GameplaySettings {
  difficulty: BotDifficulty;
}
export const DEFAULT_GAMEPLAY_SETTINGS: GameplaySettings = {
  difficulty: 'pro',
};

export type OverlayMode = 'minimal' | 'detailed' | 'advanced';
export interface OverlaySettings {
  enabled: boolean;
  mode: OverlayMode;
  autoOptimize: boolean;
  showFps: boolean;
  showAvgLow: boolean;
  showFrameTime: boolean;
  showGraph: boolean;
  showBattery: boolean;
  showMemory: boolean;
  showEffects: boolean;
  showAssistant: boolean;
  offsetX: number;
  offsetY: number;
}
export const DEFAULT_OVERLAY_SETTINGS: OverlaySettings = {
  enabled: true,
  mode: 'minimal',
  autoOptimize: true,
  showFps: true,
  showAvgLow: true,
  showFrameTime: true,
  showGraph: true,
  showBattery: true,
  showMemory: true,
  showEffects: true,
  showAssistant: true,
  offsetX: 0,
  offsetY: 0,
};

export type PerfAssistantActionId =
  | 'lower-scale'
  | 'disable-shadows'
  | 'normal-particles'
  | 'cap-60';

export interface PerformanceAlert {
  id: string;
  severity: 'ok' | 'info' | 'warn' | 'critical';
  title: string;
  detail: string;
  actionLabel?: string;
  actionId?: PerfAssistantActionId;
}

export interface PerformanceSnapshot {
  currentFps: number;
  avgFps: number;
  low1Fps: number;
  frameMs: number;
  stabilityPct: number;
  renderWidth: number;
  renderHeight: number;
  renderScalePct: number;
  activeParticles: number;
  activeRings: number;
  memoryMb: number | null;
  batteryPct: number | null;
  batteryCharging: boolean | null;
  quality: GraphicsQuality;
  fpsTarget: FpsTarget;
  shadows: boolean;
  particles: ParticleDensity;
  autoOptimized: boolean;
  assistantStatus: string;
  assistantAlerts: PerformanceAlert[];
  historyFps: Float32Array;
  historyMs: Float32Array;
  historyLen: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  worldId: WorldId;
  level: number;
  levelThemeName: string;
  levelThemeAccent: string;
  trackStyleName: string;
  equippedCarId: CarId;
  garageCarId: CarId;
  equippedTitleId: PlayerTitleId;
  unlockedTitleIds: PlayerTitleId[];
  totalCoins: number;
  unlockedCarIds: CarId[];
  position: number;
  totalCars: number;
  lap: number;
  totalLaps: number;
  lapProgress: number;
  overallProgress: number;
  speedMph: number;
  driftCharge: number;
  driftCharged: boolean;
  isDrifting: boolean;
  boostActive: boolean;
  boostRemaining: number;
  hyperSnapActive: boolean;
  driftCombo: number;
  takedowns: number;
  tricks: number;
  raceCoins: number;
  raceTime: number;
  bestTime: number | null;
  bestDriftScore: number;
  raceDriftScore: number;
  muted: boolean;
  musicOn: boolean;
  graphics: GraphicsSettings;
  driving: DrivingSettings;
  controlLayout: ControlLayoutSettings;
  environment: EnvironmentSettings;
  haptics: HapticsSettings;
  audio: AudioSettings;
  camera: CameraSettings;
  gameplay: GameplaySettings;
  overlay: OverlaySettings;
  carCustomizations: Partial<Record<CarId, CarCustomization>>;
  garageCameraPreset: GarageCameraPreset;
  garageZoom: number;
  ownedAccessoryIds: string[];
  ownedWinEffectIds: string[];
  equippedCosmetics: EquippedCosmetics;
  unlockedSpecialAbilities: SpecialAbilityId[];
  equippedSpecialAbility: SpecialAbilityId;
  unlockedCharacterIds: string[];
  equippedCharacterId: string;
  podiumStandings: PodiumEntry[];
  renderWidth: number;
  renderHeight: number;
  renderScalePct: number;
  fps: number;
  frameMs: number;
  isPortrait: boolean;
  wipeoutReason: string;
  rewards: RaceRewards;
  isBossRace: boolean;
  bossName: string;
  bossPosition: number;
  winStreak: number;
  nearMissCount: number;
  feverActive: boolean;
  feverCharge: number;
  activeChallengeTitle: string;
  activeChallengeProgress: string;
  activeChallengeDone: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onTelemetry: (t: TelemetryFrame) => void;
  onPopup: (popup: TakedownPopup) => void;
  onBoostBurst: (kind: 'boost' | 'snap' | 'trick' | 'fling' | 'blink' | 'hop' | 'ability') => void;
  onPerfSnapshot?: (snap: PerformanceSnapshot) => void;
}

export const CAR_CATALOG: ReadonlyArray<CarSpec> = [
  {
    id: 'street-tuner',
    name: 'Street Tuner',
    tagline: 'Balanced sport coupe with crisp analog dash',
    price: 0,
    unlockLevel: 1,
    bodyColor: 0xff2442,
    stripeColor: 0xffffff,
    accentHex: '#f97316',
    topSpeedMultiplier: 1.0,
    accelMultiplier: 1.0,
    driftAssist: 0.78,
    boostPower: 1.0,
    maxMphDisplay: 176,
    stats: { speed: 60, drift: 80, boost: 65 },
    trimBonus: {
      label: 'TRIM +12%',
      heightMult: 1.12,
      speedMult: 1.08,
      chainWindowBonus: 0.8,
      hitboxBonus: 0.55,
      airStrafeBonus: 1.2,
    },
    ability: {
      id: 'quick-kick',
      name: 'Quick Kick',
      shortLabel: 'KICK',
      description: 'Short 0.9s speed burst to exit tight corners cleanly.',
      cooldownSec: 9,
      durationSec: 0.9,
      colorHex: '#f97316',
    },
  },
  {
    id: 'muscle-charger',
    name: 'Muscle Charger',
    tagline: 'V8 wide-body fastback with chrome twin dials',
    price: 250,
    unlockLevel: 1,
    bodyColor: 0xf97316,
    stripeColor: 0x111827,
    accentHex: '#fbbf24',
    topSpeedMultiplier: 1.07,
    accelMultiplier: 1.1,
    driftAssist: 0.74,
    boostPower: 1.08,
    maxMphDisplay: 194,
    stats: { speed: 68, drift: 74, boost: 72 },
    ability: {
      id: 'torque-shove',
      name: 'Torque Shove',
      shortLabel: 'SHOVE',
      description: 'Nudges nearby rivals sideways with a brief V8 surge.',
      cooldownSec: 10,
      durationSec: 0.7,
      colorHex: '#fbbf24',
    },
  },
  {
    id: 'cyber-electric',
    name: 'Cyber Electric',
    tagline: 'Holographic EV hypercar with yoke & kW bar',
    price: 650,
    unlockLevel: 2,
    bodyColor: 0x06b6d4,
    stripeColor: 0x0f172a,
    accentHex: '#22d3ee',
    topSpeedMultiplier: 1.14,
    accelMultiplier: 1.24,
    driftAssist: 0.82,
    boostPower: 1.16,
    maxMphDisplay: 212,
    stats: { speed: 75, drift: 83, boost: 79 },
    ability: {
      id: 'volt-regen',
      name: 'Volt Regen',
      shortLabel: 'VOLT',
      description: 'Adds +55% instant drift charge toward your next boost.',
      cooldownSec: 10,
      durationSec: 0.5,
      colorHex: '#22d3ee',
    },
  },
  {
    id: 'delivery-pickup',
    name: 'Delivery Pickup',
    tagline: 'Lifted turbo utility rig with tilt cluster',
    price: 1100,
    unlockLevel: 3,
    bodyColor: 0x22c55e,
    stripeColor: 0xf8fafc,
    accentHex: '#4ade80',
    topSpeedMultiplier: 1.2,
    accelMultiplier: 1.18,
    driftAssist: 0.8,
    boostPower: 1.22,
    maxMphDisplay: 226,
    stats: { speed: 79, drift: 79, boost: 82 },
    ability: {
      id: 'bumper-guard',
      name: 'Bumper Guard',
      shortLabel: 'GUARD',
      description: 'Steadies the chassis and cuts bump knockback for 3s.',
      cooldownSec: 12,
      durationSec: 3.0,
      colorHex: '#4ade80',
    },
  },
  {
    id: 'apex-formula',
    name: 'Apex Formula',
    tagline: 'Open-wheel sky racer with carbon wings & DRS',
    price: 1750,
    unlockLevel: 4,
    bodyColor: 0xe11d48,
    stripeColor: 0xfde047,
    accentHex: '#fb7185',
    topSpeedMultiplier: 1.26,
    accelMultiplier: 1.3,
    driftAssist: 0.84,
    boostPower: 1.27,
    maxMphDisplay: 238,
    stats: { speed: 84, drift: 86, boost: 85 },
    ability: {
      id: 'drs-flap',
      name: 'DRS Flap',
      shortLabel: 'DRS',
      description: 'Opens rear aero for +14% straight-line speed for 2s.',
      cooldownSec: 11,
      durationSec: 2.0,
      colorHex: '#fb7185',
    },
  },
  {
    id: 'starlight-gt',
    name: 'Starlight GT',
    tagline: 'Violet-gold plasma hyper-GT with halo lights',
    price: 2500,
    unlockLevel: 5,
    bodyColor: 0x7c3aed,
    stripeColor: 0xfacc15,
    accentHex: '#c084fc',
    topSpeedMultiplier: 1.31,
    accelMultiplier: 1.34,
    driftAssist: 0.86,
    boostPower: 1.32,
    maxMphDisplay: 250,
    stats: { speed: 88, drift: 88, boost: 88 },
    ability: {
      id: 'star-blink',
      name: 'Star Blink',
      shortLabel: 'BLINK',
      description: 'Smooth +16m forward ghost hop through tight traffic.',
      cooldownSec: 13,
      durationSec: 0.55,
      colorHex: '#c084fc',
    },
  },
  {
    id: 'phantom-drift',
    name: 'Phantom Drift',
    tagline: 'Stealth V-tail wedge with mint plasma splitters',
    price: 3400,
    unlockLevel: 6,
    bodyColor: 0x0f766e,
    stripeColor: 0x5eead4,
    accentHex: '#2dd4bf',
    topSpeedMultiplier: 1.34,
    accelMultiplier: 1.36,
    driftAssist: 0.89,
    boostPower: 1.33,
    maxMphDisplay: 256,
    stats: { speed: 90, drift: 94, boost: 89 },
    trimBonus: {
      label: 'SURF PRO · +24% FLY',
      heightMult: 1.24,
      speedMult: 1.2,
      chainWindowBonus: 1.6,
      hitboxBonus: 1.2,
      airStrafeBonus: 1.55,
    },
    ability: {
      id: 'micro-slip',
      name: 'Surf Trim',
      shortLabel: 'SURF',
      description: 'Glides through bumps with extra grip & primes a +24% Evade rebound on your next ramp trim.',
      cooldownSec: 10,
      durationSec: 2.6,
      colorHex: '#2dd4bf',
    },
  },
  {
    id: 'magma-buggy',
    name: 'Magma Buggy',
    tagline: 'Volcanic roll-cage interceptor with glowing core',
    price: 4500,
    unlockLevel: 7,
    bodyColor: 0x1e293b,
    stripeColor: 0xf97316,
    accentHex: '#fb923c',
    topSpeedMultiplier: 1.36,
    accelMultiplier: 1.39,
    driftAssist: 0.87,
    boostPower: 1.36,
    maxMphDisplay: 262,
    stats: { speed: 92, drift: 91, boost: 93 },
    trimBonus: {
      label: 'TRIM PRO · +28% FLY',
      heightMult: 1.28,
      speedMult: 1.18,
      chainWindowBonus: 1.4,
      hitboxBonus: 1.0,
      airStrafeBonus: 1.4,
    },
    ability: {
      id: 'thermal-hop',
      name: 'Trim Slam',
      shortLabel: 'SLAM',
      description: 'On ground: launches sky-high. Mid-air: slams down into any ramp for a massive Evade rebound boost!',
      cooldownSec: 8.5,
      durationSec: 1.8,
      colorHex: '#fb923c',
    },
  },
  {
    id: 'aurora-valkyrie',
    name: 'Aurora Valkyrie',
    tagline: 'Pearl Le Mans prototype with shark fin & cyan wing',
    price: 5800,
    unlockLevel: 8,
    bodyColor: 0xe2e8f0,
    stripeColor: 0x06b6d4,
    accentHex: '#38bdf8',
    topSpeedMultiplier: 1.39,
    accelMultiplier: 1.41,
    driftAssist: 0.9,
    boostPower: 1.38,
    maxMphDisplay: 268,
    stats: { speed: 95, drift: 95, boost: 94 },
    trimBonus: {
      label: 'GLIDE PRO · +32% FLY',
      heightMult: 1.32,
      speedMult: 1.16,
      chainWindowBonus: 1.8,
      hitboxBonus: 0.9,
      airStrafeBonus: 1.5,
    },
    ability: {
      id: 'slipstream',
      name: 'Aero Trim',
      shortLabel: 'AERO',
      description: 'Clean +15% speed glide on straights & primes a soaring +32% upward lift on your next ramp trim.',
      cooldownSec: 10.5,
      durationSec: 2.6,
      colorHex: '#38bdf8',
    },
  },
  {
    id: 'solaris-ronin',
    name: 'Solaris Ronin',
    tagline: 'Crimson-gold blade aero GT with dual jet cans',
    price: 7200,
    unlockLevel: 10,
    bodyColor: 0x991b1b,
    stripeColor: 0xfacc15,
    accentHex: '#f59e0b',
    topSpeedMultiplier: 1.42,
    accelMultiplier: 1.43,
    driftAssist: 0.91,
    boostPower: 1.41,
    maxMphDisplay: 274,
    stats: { speed: 97, drift: 96, boost: 97 },
    ability: {
      id: 'surge-pulse',
      name: 'Surge Pulse',
      shortLabel: 'PULSE',
      description: 'Small golden ring nudges close rivals and gives 0.8s boost.',
      cooldownSec: 11,
      durationSec: 0.8,
      colorHex: '#f59e0b',
    },
  },
  {
    id: 'celestial-apex',
    name: 'Celestial Apex',
    tagline: 'Sapphire-gold reactor hypercar with hovering ring',
    price: 9000,
    unlockLevel: 12,
    bodyColor: 0x1d4ed8,
    stripeColor: 0xfde047,
    accentHex: '#fde047',
    topSpeedMultiplier: 1.45,
    accelMultiplier: 1.46,
    driftAssist: 0.92,
    boostPower: 1.43,
    maxMphDisplay: 280,
    stats: { speed: 100, drift: 98, boost: 99 },
    ability: {
      id: 'magnet-pull',
      name: 'Magnet Pull',
      shortLabel: 'MAGNET',
      description: 'Gently pulls nearby coins in & trims drift charge by 10%.',
      cooldownSec: 13,
      durationSec: 4.0,
      colorHex: '#fde047',
    },
  },
  {
    id: 'nebula-phantom',
    name: 'Nebula Phantom',
    tagline: 'Twin-wing cosmic hyper-wedge with magenta plasma fins',
    price: 11000,
    unlockLevel: 14,
    bodyColor: 0x5b21b6,
    stripeColor: 0xf472b6,
    accentHex: '#e879f9',
    topSpeedMultiplier: 1.48,
    accelMultiplier: 1.49,
    driftAssist: 0.93,
    boostPower: 1.46,
    maxMphDisplay: 292,
    stats: { speed: 100, drift: 99, boost: 100 },
    trimBonus: {
      label: 'VOID TRIM · +36% FLY',
      heightMult: 1.36,
      speedMult: 1.24,
      chainWindowBonus: 2.0,
      hitboxBonus: 1.4,
      airStrafeBonus: 1.6,
    },
    ability: {
      id: 'warp-surge',
      name: 'Warp Trim',
      shortLabel: 'WARP',
      description: 'Phases +26m ahead, lifts into air-chain & primes an explosive Void Trim rebound on your next ramp!',
      cooldownSec: 11,
      durationSec: 2.4,
      colorHex: '#e879f9',
    },
  },
  {
    id: 'chrono-hyperion',
    name: 'Chrono Hyperion',
    tagline: 'Obsidian-turquoise finned hypercar with rose-gold core',
    price: 13500,
    unlockLevel: 16,
    bodyColor: 0x0f172a,
    stripeColor: 0x2dd4bf,
    accentHex: '#2dd4bf',
    topSpeedMultiplier: 1.5,
    accelMultiplier: 1.52,
    driftAssist: 0.94,
    boostPower: 1.49,
    maxMphDisplay: 304,
    stats: { speed: 100, drift: 100, boost: 100 },
    ability: {
      id: 'time-slip',
      name: 'Time Slip',
      shortLabel: 'CHRONO',
      description: 'Slows nearby rivals briefly & charges +45% drift boost.',
      cooldownSec: 13,
      durationSec: 2.2,
      colorHex: '#2dd4bf',
    },
  },
  {
    id: 'omega-sovereign',
    name: 'Omega Sovereign',
    tagline: 'White, crimson & gold flagship crowned with dual halo rings',
    price: 16500,
    unlockLevel: 18,
    bodyColor: 0xf8fafc,
    stripeColor: 0xfde047,
    accentHex: '#fde047',
    topSpeedMultiplier: 1.54,
    accelMultiplier: 1.55,
    driftAssist: 0.95,
    boostPower: 1.52,
    maxMphDisplay: 318,
    stats: { speed: 100, drift: 100, boost: 100 },
    ability: {
      id: 'apex-nova',
      name: 'Apex Nova',
      shortLabel: 'NOVA',
      description: 'Golden shockwave blasts rivals, pulls coins & surges speed.',
      cooldownSec: 13,
      durationSec: 1.6,
      colorHex: '#fde047',
    },
  },
  {
    id: 'apex-monarch',
    name: 'Apex Monarch',
    tagline: 'Owner-exclusive obsidian & imperial gold crown hypercar',
    price: 0,
    unlockLevel: 1,
    ownerExclusive: true,
    bodyColor: 0x090d16,
    stripeColor: 0xfde047,
    accentHex: '#facc15',
    topSpeedMultiplier: 1.64,
    accelMultiplier: 1.64,
    driftAssist: 0.97,
    boostPower: 1.58,
    maxMphDisplay: 345,
    stats: { speed: 100, drift: 100, boost: 100 },
    trimBonus: {
      label: 'MONARCH · +40% FLY',
      heightMult: 1.4,
      speedMult: 1.28,
      chainWindowBonus: 2.4,
      hitboxBonus: 1.6,
      airStrafeBonus: 1.65,
    },
    ability: {
      id: 'royal-judgment',
      name: 'Royal Judgment',
      shortLabel: 'MONARCH',
      description: 'Owner signature power: warps +24m, primes Monarch Super-Trim (+40% fly), fills boost & Fever and blasts rivals.',
      cooldownSec: 7.5,
      durationSec: 3.2,
      colorHex: '#facc15',
    },
  },
];

export const RIVAL_COLORS: ReadonlyArray<{ name: string; hex: number; stripe: number }> = [
  { name: 'Volt Orange', hex: 0xff6b1a, stripe: 0xfff7ed },
  { name: 'Acid Lime', hex: 0x84cc16, stripe: 0xf7fee7 },
  { name: 'Sunburst', hex: 0xfacc15, stripe: 0x1e293b },
  { name: 'Cobalt Violet', hex: 0x7c3aed, stripe: 0xf5f3ff },
  { name: 'Turbo Cyan', hex: 0x06b6d4, stripe: 0xecfeff },
];

export const TOTAL_LAPS = 2;
export const BOSS_TOTAL_LAPS = 3;

export function isBossLevel(level: number): boolean {
  return level >= 5 && level % 5 === 0;
}

export function getRaceTotalLaps(level: number): number {
  return isBossLevel(level) ? BOSS_TOTAL_LAPS : TOTAL_LAPS;
}

export const DRIFT_CHARGE_TIME = 1.3;
export const BOOST_DURATION = 1.5;
export const HYPER_SNAP_WINDOW = 0.25;
export const HYPER_SNAP_DURATION = 1.15;

export function getCarSpec(id: CarId): CarSpec {
  return CAR_CATALOG.find((c) => c.id === id) ?? CAR_CATALOG[0];
}

// --- TRICK & GLITCH FIELD GUIDE CATALOG ---
export type GuideCategory = 'trick' | 'glitch';
export type GuideDemoId =
  | 'spin-360'
  | 'tornado-720'
  | 'barrel-roll'
  | 'drift-combo'
  | 'apex-perfect'
  | 'hyper-snap'
  | 'curb-launch'
  | 'sky-fling'
  | 'phase-blink'
  | 'mega-hop'
  | 'slip-cancel'
  | 'ghost-vault'
  | 'aero-slingshot'
  | 'void-rewind'
  | 'ramp-trim';

export interface GuideEntry {
  id: GuideDemoId;
  category: GuideCategory;
  name: string;
  reward: string;
  difficulty: 'Easy' | 'Medium' | 'Pro';
  accent: string;
  summary: string;
  steps: string[];
  proTip: string;
}

export const GUIDE_ENTRIES: ReadonlyArray<GuideEntry> = [
  {
    id: 'spin-360',
    category: 'trick',
    name: '360° Spin',
    reward: '+25 Coins & Mini-Boost',
    difficulty: 'Easy',
    accent: '#facc15',
    summary: 'Complete a full flat spin in mid-air after launching off any ramp or curb.',
    steps: [
      'Hit either jump ramp (or trigger a Curb-Launch) to catch air.',
      'Hold the steering wheel left or right while flying.',
      'Let the car rotate 360° and land straight on the asphalt.',
    ],
    proTip: 'Works great off the two glowing chevron sky ramps!',
  },
  {
    id: 'tornado-720',
    category: 'trick',
    name: '720° Tornado',
    reward: '+45 Coins & Big Boost',
    difficulty: 'Medium',
    accent: '#38bdf8',
    summary: 'Spin TWICE in a single jump for a roaring sky vortex payout.',
    steps: [
      'Boost right as you hit a jump ramp (or trigger Sky Fling!).',
      'Pin the steering wheel full left or full right immediately.',
      'Hold it all the way through two full 360° rotations.',
    ],
    proTip: 'Combine with Sky Fling for effortless huge air time.',
  },
  {
    id: 'barrel-roll',
    category: 'trick',
    name: 'Sky Barrel Roll',
    reward: '+35 Coins & Air Boost',
    difficulty: 'Medium',
    accent: '#f472b6',
    summary: 'Flip your car sideways 360° like a jet fighter in mid-air.',
    steps: [
      'Catch big air off a jump ramp, Curb-Launch, or Mega-Hop.',
      'Quickly flick the wheel Left → Right → Left while airborne.',
      'The car locks into a glossy horizontal barrel roll flip!',
    ],
    proTip: 'You can even trigger it right after a quick 360° spin.',
  },
  {
    id: 'drift-combo',
    category: 'trick',
    name: 'Drift Combo ×3',
    reward: '+30 Coins per chain',
    difficulty: 'Easy',
    accent: '#fb923c',
    summary: 'Chain charged drifts back-to-back without losing your boost flow.',
    steps: [
      'Hold a drift until your boost bar glows cyan, then release.',
      'Within 2.5 seconds, steer into another drift and charge again.',
      'Hit a ×3 chain (or higher!) to trigger bonus coins & sparks.',
    ],
    proTip: 'Faster cars charge drift slightly quicker around wide sweepers.',
  },
  {
    id: 'hyper-snap',
    category: 'glitch',
    name: 'HYPER-SNAP',
    reward: 'Speed Cap Break (1.58×)',
    difficulty: 'Medium',
    accent: '#c084fc',
    summary: 'Cancel the recovery of a drift boost into a purple supersonic snake burst.',
    steps: [
      'Charge a full drift boost until your tail flames turn blue/orange.',
      'Release the wheel straight to trigger the boost.',
      'Within 0.25s, flick the wheel sharply the OPPOSITE direction.',
    ],
    proTip: 'Watch for electric purple exhaust flames & shockwave rings!',
  },
  {
    id: 'curb-launch',
    category: 'glitch',
    name: 'Curb-Launch',
    reward: 'Hidden Corner Jump',
    difficulty: 'Easy',
    accent: '#22d3ee',
    summary: 'Compress your suspension on inner corner curbs to launch into the sky.',
    steps: [
      'Trigger a drift boost heading into any curved corner.',
      'Hug the inner red-and-white (or orange/cream) painted curb edge.',
      'Your car squashes down and pops straight up like a secret ramp!',
    ],
    proTip: 'Great setup to pull off mid-air 360s away from the two ramps.',
  },
  {
    id: 'sky-fling',
    category: 'glitch',
    name: 'Sky Fling',
    reward: 'Slingshot Air Warp +20',
    difficulty: 'Pro',
    accent: '#f472b6',
    summary: 'Glitch-launch yourself skyrocketing down the track like a catapult.',
    steps: [
      'Have a Boost or HYPER-SNAP active.',
      'EITHER hit a jump ramp at full steering lock (Left or Right),',
      'OR side-swipe straight into a rival car at full boost speed!',
    ],
    proTip: 'Launches you sky-high with magenta shockwaves—easy 720° Tornado!',
  },
  {
    id: 'phase-blink',
    category: 'glitch',
    name: 'Phase Blink',
    reward: 'Ghost Forward Warp',
    difficulty: 'Pro',
    accent: '#67e8f9',
    summary: 'Turn holographic and teleport straight forward right through rival cars.',
    steps: [
      'Be boosting on any straight section of track (wheels grounded).',
      'Quickly double-flick the wheel: Left → Right (or Right → Left) in 0.3s.',
      'Your car turns translucent cyan and blinks forward +32 meters!',
    ],
    proTip: 'Use it right before the checkered arch to steal 1st place!',
  },
  {
    id: 'mega-hop',
    category: 'glitch',
    name: 'Mega-Hop Bounce',
    reward: 'Chained Bunny-Hops',
    difficulty: 'Medium',
    accent: '#4ade80',
    summary: 'Turn every landing into a super-elastic upward spring bounce.',
    steps: [
      'Land flat on the track from any jump ramp or Curb-Launch.',
      'Within 0.35s of touching down, sharply flick the steering wheel.',
      'Your suspension rebounds you straight back into the sky!',
    ],
    proTip: 'Chain hops down a straightaway to stack tricks & grab air coins.',
  },
  {
    id: 'apex-perfect',
    category: 'trick',
    name: 'Apex Perfect',
    reward: '+35 Coins & Instant Charge',
    difficulty: 'Medium',
    accent: '#34d399',
    summary: 'Thread a high-speed drift right past a glowing hairpin apex beacon.',
    steps: [
      'Enter any sharp banked corner with a glowing apex pylon.',
      'Drift closely along the inner curb at full speed.',
      'Clip the corner apex smoothly to trigger a mint shockwave burst!',
    ],
    proTip: 'Chaining Apex Perfects gives nonstop drift boosts through S-bends.',
  },
  {
    id: 'slip-cancel',
    category: 'glitch',
    name: 'Slip-Cancel',
    reward: 'Micro Turbo Burst +25',
    difficulty: 'Medium',
    accent: '#38bdf8',
    summary: 'Snap out of a half-charged drift into an immediate mini turbo kick.',
    steps: [
      'Hold a drift until the boost bar passes 50% (before full glow).',
      'Quickly flick to the opposite side and immediately center.',
      'Your tires snap straight with an electric cyan burst!',
    ],
    proTip: 'Perfect for short chicanes where full drifts take too long.',
  },
  {
    id: 'ghost-vault',
    category: 'glitch',
    name: 'Ghost Vault',
    reward: 'Air Phase Leap +30',
    difficulty: 'Pro',
    accent: '#e879f9',
    summary: 'Trigger a holographic forward teleport right at the apex of a jump.',
    steps: [
      'Launch off any jump ramp or Curb-Launch while boosting.',
      'Quickly double-flick Left → Right while near the top of your jump.',
      'Phase cleanly ahead +26m through mid-air traffic!',
    ],
    proTip: 'Stack Ghost Vault after a Sky Fling for massive distance skips.',
  },
  {
    id: 'aero-slingshot',
    category: 'trick',
    name: 'Aero Slingshot',
    reward: '+35 Coins & Sky Surge',
    difficulty: 'Medium',
    accent: '#2dd4bf',
    summary: 'Boost off any ramp at blazing speed to ride a cyan sky-tunnel slingshot.',
    steps: [
      'Build up a drift boost or Hyper-Snap before a ramp or Sky-Float.',
      'Hit the ramp straight at 62+ MPH while boosting.',
      'Blast forward with an instant teal shockwave surge & +35 coins!',
    ],
    proTip: 'Works even better right after chaining a Sky Save back onto the road.',
  },
  {
    id: 'void-rewind',
    category: 'glitch',
    name: 'Void Rewind',
    reward: 'Shockwave Skip +40',
    difficulty: 'Pro',
    accent: '#facc15',
    summary: 'Triple-flick while boosting on the ground to trigger a golden ghost shockwave.',
    steps: [
      'Activate a turbo boost on any straight or wide corner.',
      'Rapidly flick steering Left → Right → Left within 0.55s.',
      'Blast nearby rivals back, warp +18m in ghost mode & grab +40 coins!',
    ],
    proTip: 'Save this for packed rival groups to steal 1st place before the finish!',
  },
  {
    id: 'ramp-trim',
    category: 'trick',
    name: 'Ramp Trim',
    reward: '+40 → +155 Chain Boost',
    difficulty: 'Easy',
    accent: '#22d3ee',
    summary: 'Drop from the air or Sky-Float onto any glowing Stunt Ramp, cyan Trim Slope, or banked curb lip to redirect falling speed into a soaring Evade-style fly-up. Chain Trims across the 20 track ramps for ×2, ×3, ×4+ boosts!',
    steps: [
      'Launch off any ramp, chain kicker, or Sky-Float and carve steering toward the next slope.',
      'Hold Brake mid-air to dive faster onto a ramp — bigger drops mean BIGGER rebound height!',
      'Drive Trim Pro cars (Magma Buggy, Phantom Drift, Aurora Valkyrie, Nebula Phantom, Apex Monarch) for Trim Slam & +24–40% fly boosts.',
    ],
    proTip: 'On Magma Buggy, press Ability in mid-air to TRIM SLAM straight down into a ramp for a massive Super-Trim explosion!',
  },
];
