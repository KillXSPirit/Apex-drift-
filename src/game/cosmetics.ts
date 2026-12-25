import type { PlayerTitleId } from './types';

export type CosmeticRarity = 'common' | 'turbo' | 'plasma' | 'mythic' | 'celestial';
export type AccessorySlot = 'roof' | 'rear' | 'aura' | 'underglow' | 'glider';

export interface RarityMeta {
  id: CosmeticRarity;
  label: string;
  colorHex: string;
  bgHex: string;
  borderHex: string;
  glowHex: string;
  weight: number;
  oddsLabel: string;
  duplicateRefund: number;
  shopPrice: number;
}

export const RARITY_ORDER: ReadonlyArray<CosmeticRarity> = [
  'common',
  'turbo',
  'plasma',
  'mythic',
  'celestial',
];

export const RARITY_META: Record<CosmeticRarity, RarityMeta> = {
  common: {
    id: 'common',
    label: 'COMMON',
    colorHex: '#cbd5e1',
    bgHex: 'rgba(51,65,85,0.72)',
    borderHex: 'rgba(148,163,184,0.5)',
    glowHex: 'rgba(148,163,184,0.25)',
    weight: 48,
    oddsLabel: '48%',
    duplicateRefund: 45,
    shopPrice: 180,
  },
  turbo: {
    id: 'turbo',
    label: 'TURBO',
    colorHex: '#38bdf8',
    bgHex: 'rgba(12,74,110,0.76)',
    borderHex: 'rgba(56,189,248,0.65)',
    glowHex: 'rgba(56,189,248,0.38)',
    weight: 28,
    oddsLabel: '28%',
    duplicateRefund: 110,
    shopPrice: 420,
  },
  plasma: {
    id: 'plasma',
    label: 'PLASMA',
    colorHex: '#c084fc',
    bgHex: 'rgba(88,28,135,0.78)',
    borderHex: 'rgba(192,132,252,0.72)',
    glowHex: 'rgba(192,132,252,0.45)',
    weight: 15,
    oddsLabel: '15%',
    duplicateRefund: 220,
    shopPrice: 900,
  },
  mythic: {
    id: 'mythic',
    label: 'MYTHIC',
    colorHex: '#fb923c',
    bgHex: 'rgba(124,45,18,0.82)',
    borderHex: 'rgba(251,146,60,0.85)',
    glowHex: 'rgba(249,115,22,0.52)',
    weight: 7,
    oddsLabel: '7%',
    duplicateRefund: 420,
    shopPrice: 1650,
  },
  celestial: {
    id: 'celestial',
    label: 'CELESTIAL',
    colorHex: '#fde047',
    bgHex: 'rgba(113,63,18,0.88)',
    borderHex: 'rgba(250,204,21,0.95)',
    glowHex: 'rgba(253,224,71,0.65)',
    weight: 2,
    oddsLabel: '2%',
    duplicateRefund: 900,
    shopPrice: 3200,
  },
};

export type AccessoryShape =
  // Roof shapes
  | 'fin'
  | 'scoop'
  | 'siren'
  | 'rack'
  | 'horns'
  | 'crown'
  | 'halo'
  | 'crystal'
  | 'radar'
  | 'antlers'
  | 'helmet'
  | 'matrix-rig'
  | 'laurel-crown'
  // Rear shapes
  | 'gt-wing'
  | 'dual-wing'
  | 'jet-pods'
  | 'katana-wing'
  | 'blade-fin'
  | 'plasma-tail'
  | 'angel-wings'
  | 'demon-wings'
  | 'star-ring'
  | 'turbine'
  | 'sovereign-wings'
  | 'holo-wings'
  | 'trophy-wings'
  // Aura shapes
  | 'ring-orbit'
  | 'helix'
  | 'star-orbit'
  | 'shield-dome'
  | 'flame-ring'
  | 'prism-shards'
  | 'matrix-grid'
  | 'sovereign-sun'
  | 'champion-ring'
  // Underglow shapes
  | 'glow-bar'
  // Glider shapes
  | 'glider-delta'
  | 'glider-jet'
  | 'glider-cyber'
  | 'glider-phoenix'
  | 'glider-halo'
  | 'glider-monarch'
  | 'glider-dev'
  | 'glider-champion'
  | 'glider-drift'
  | 'glider-seraph';

export interface AccessorySpec {
  id: string;
  name: string;
  slot: AccessorySlot;
  rarity: CosmeticRarity;
  shape: AccessoryShape;
  primaryColor: number;
  secondaryColor: number;
  accentHex: string;
  titleExclusive?: PlayerTitleId;
}

export interface WinEffectSpec {
  id: string;
  name: string;
  rarity: CosmeticRarity;
  description: string;
  colors: number[];
  ringCount: number;
  burstCount: number;
  accentHex: string;
}

export interface EquippedCosmetics {
  roof: string | null;
  rear: string | null;
  aura: string | null;
  underglow: string | null;
  glider: string | null;
  winEffect: string | null;
}

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  roof: null,
  rear: null,
  aura: null,
  underglow: null,
  glider: null,
  winEffect: 'win-confetti-pop',
};

export const ACCESSORY_CRATE_COST = 250;
export const WIN_EFFECT_CRATE_COST = 350;

export const ACCESSORY_CATALOG: ReadonlyArray<AccessorySpec> = [
  // === ROOF (18 crate + 2 title) ===
  { id: 'roof-shark-slate', name: 'Slate Shark Fin', slot: 'roof', rarity: 'common', shape: 'fin', primaryColor: 0x64748b, secondaryColor: 0x94a3b8, accentHex: '#94a3b8' },
  { id: 'roof-scoop-red', name: 'Rally Air Scoop', slot: 'roof', rarity: 'common', shape: 'scoop', primaryColor: 0xef4444, secondaryColor: 0x1e293b, accentHex: '#f87171' },
  { id: 'roof-scoop-white', name: 'Pearl Air Scoop', slot: 'roof', rarity: 'common', shape: 'scoop', primaryColor: 0xf1f5f9, secondaryColor: 0x475569, accentHex: '#e2e8f0' },
  { id: 'roof-rack-camp', name: 'Street Cargo Rack', slot: 'roof', rarity: 'common', shape: 'rack', primaryColor: 0x475569, secondaryColor: 0xf59e0b, accentHex: '#fbbf24' },
  { id: 'roof-fin-lime', name: 'Acid Aero Fin', slot: 'roof', rarity: 'common', shape: 'fin', primaryColor: 0x84cc16, secondaryColor: 0x1e293b, accentHex: '#a3e635' },
  { id: 'roof-siren-blue', name: 'Turbo Patrol Bar', slot: 'roof', rarity: 'turbo', shape: 'siren', primaryColor: 0x38bdf8, secondaryColor: 0xf43f5e, accentHex: '#38bdf8' },
  { id: 'roof-radar-cyan', name: 'Aero Radar Dish', slot: 'roof', rarity: 'turbo', shape: 'radar', primaryColor: 0x06b6d4, secondaryColor: 0xe0f2fe, accentHex: '#22d3ee' },
  { id: 'roof-helmet-gold', name: 'Ace Mini Helmet', slot: 'roof', rarity: 'turbo', shape: 'helmet', primaryColor: 0xfacc15, secondaryColor: 0x0ea5e9, accentHex: '#fde047' },
  { id: 'roof-scoop-cobalt', name: 'Cobalt Dual Intake', slot: 'roof', rarity: 'turbo', shape: 'scoop', primaryColor: 0x2563eb, secondaryColor: 0x38bdf8, accentHex: '#60a5fa' },
  { id: 'roof-siren-amber', name: 'Safety Strobe Bar', slot: 'roof', rarity: 'turbo', shape: 'siren', primaryColor: 0xfbbf24, secondaryColor: 0xf97316, accentHex: '#fbbf24' },
  { id: 'roof-horns-crimson', name: 'Oni Turbo Horns', slot: 'roof', rarity: 'plasma', shape: 'horns', primaryColor: 0xf43f5e, secondaryColor: 0xfde047, accentHex: '#fb7185' },
  { id: 'roof-crystal-violet', name: 'Void Crystal Spire', slot: 'roof', rarity: 'plasma', shape: 'crystal', primaryColor: 0xa855f7, secondaryColor: 0xe9d5ff, accentHex: '#c084fc' },
  { id: 'roof-antlers-frost', name: 'Glacier Antlers', slot: 'roof', rarity: 'plasma', shape: 'antlers', primaryColor: 0x7dd3fc, secondaryColor: 0xf0f9ff, accentHex: '#7dd3fc' },
  { id: 'roof-halo-cyan', name: 'Prism Halo Ring', slot: 'roof', rarity: 'plasma', shape: 'halo', primaryColor: 0x22d3ee, secondaryColor: 0xc084fc, accentHex: '#67e8f9' },
  { id: 'roof-horns-magma', name: 'Inferno Crown Horns', slot: 'roof', rarity: 'mythic', shape: 'horns', primaryColor: 0xf97316, secondaryColor: 0xfde047, accentHex: '#fb923c' },
  { id: 'roof-crystal-solar', name: 'Solaris Shard Crown', slot: 'roof', rarity: 'mythic', shape: 'crystal', primaryColor: 0xf59e0b, secondaryColor: 0xfef08a, accentHex: '#f59e0b' },
  { id: 'roof-crown-rose', name: 'Rosegold Apex Crown', slot: 'roof', rarity: 'mythic', shape: 'crown', primaryColor: 0xfb7185, secondaryColor: 0xfde68a, accentHex: '#fda4af' },
  { id: 'roof-halo-divine', name: 'Seraphim Sun Halo', slot: 'roof', rarity: 'celestial', shape: 'halo', primaryColor: 0xfde047, secondaryColor: 0xffffff, accentHex: '#fde047' },

  // === REAR (16 crate) ===
  { id: 'rear-wing-slate', name: 'Club GT Spoiler', slot: 'rear', rarity: 'common', shape: 'gt-wing', primaryColor: 0x475569, secondaryColor: 0x94a3b8, accentHex: '#94a3b8' },
  { id: 'rear-wing-crimson', name: 'Redline Spoiler', slot: 'rear', rarity: 'common', shape: 'gt-wing', primaryColor: 0xdc2626, secondaryColor: 0xf8fafc, accentHex: '#f87171' },
  { id: 'rear-wing-orange', name: 'Street Drift Wing', slot: 'rear', rarity: 'common', shape: 'gt-wing', primaryColor: 0xf97316, secondaryColor: 0x1e293b, accentHex: '#fb923c' },
  { id: 'rear-wing-mint', name: 'Mint Lip Wing', slot: 'rear', rarity: 'common', shape: 'blade-fin', primaryColor: 0x10b981, secondaryColor: 0x0f172a, accentHex: '#34d399' },
  { id: 'rear-dual-cyan', name: 'Twin Aero Deck', slot: 'rear', rarity: 'turbo', shape: 'dual-wing', primaryColor: 0x06b6d4, secondaryColor: 0xe0f2fe, accentHex: '#22d3ee' },
  { id: 'rear-jets-steel', name: 'Twin Micro Jets', slot: 'rear', rarity: 'turbo', shape: 'jet-pods', primaryColor: 0x64748b, secondaryColor: 0x38bdf8, accentHex: '#38bdf8' },
  { id: 'rear-blade-gold', name: 'Sunburst Blade Wing', slot: 'rear', rarity: 'turbo', shape: 'blade-fin', primaryColor: 0xfacc15, secondaryColor: 0x1e293b, accentHex: '#facc15' },
  { id: 'rear-turbine-blue', name: 'Sky Fan Turbine', slot: 'rear', rarity: 'turbo', shape: 'turbine', primaryColor: 0x3b82f6, secondaryColor: 0x93c5fd, accentHex: '#60a5fa' },
  { id: 'rear-katana-purple', name: 'Neon Katana Wing', slot: 'rear', rarity: 'plasma', shape: 'katana-wing', primaryColor: 0xa855f7, secondaryColor: 0x22d3ee, accentHex: '#c084fc' },
  { id: 'rear-plasma-tail', name: 'Plasma Ribbon Tail', slot: 'rear', rarity: 'plasma', shape: 'plasma-tail', primaryColor: 0xe879f9, secondaryColor: 0x67e8f9, accentHex: '#e879f9' },
  { id: 'rear-jets-violet', name: 'Warp Thruster Pods', slot: 'rear', rarity: 'plasma', shape: 'jet-pods', primaryColor: 0x7c3aed, secondaryColor: 0xf472b6, accentHex: '#c084fc' },
  { id: 'rear-ring-teal', name: 'Hyperion Rear Ring', slot: 'rear', rarity: 'mythic', shape: 'star-ring', primaryColor: 0x2dd4bf, secondaryColor: 0xf472b6, accentHex: '#2dd4bf' },
  { id: 'rear-demon-fire', name: 'Ember Fiend Wings', slot: 'rear', rarity: 'mythic', shape: 'demon-wings', primaryColor: 0xf97316, secondaryColor: 0xfacc15, accentHex: '#fb923c' },
  { id: 'rear-katana-gold', name: 'Ronin Gold Blades', slot: 'rear', rarity: 'mythic', shape: 'katana-wing', primaryColor: 0xf59e0b, secondaryColor: 0xfef08a, accentHex: '#f59e0b' },
  { id: 'rear-angel-cel', name: 'Celestial Seraph Wings', slot: 'rear', rarity: 'celestial', shape: 'angel-wings', primaryColor: 0xfef9c3, secondaryColor: 0xfde047, accentHex: '#fde047' },
  { id: 'rear-ring-omega', name: 'Omega Star Halo', slot: 'rear', rarity: 'celestial', shape: 'star-ring', primaryColor: 0xfde047, secondaryColor: 0x38bdf8, accentHex: '#fde047' },

  // === AURA (12 crate) ===
  { id: 'aura-ring-silver', name: 'Slipstream Ring', slot: 'aura', rarity: 'common', shape: 'ring-orbit', primaryColor: 0x94a3b8, secondaryColor: 0xe2e8f0, accentHex: '#cbd5e1' },
  { id: 'aura-ring-green', name: 'Emerald Pulse Ring', slot: 'aura', rarity: 'common', shape: 'ring-orbit', primaryColor: 0x4ade80, secondaryColor: 0x86efac, accentHex: '#4ade80' },
  { id: 'aura-ring-sky', name: 'Volt Orbit Ring', slot: 'aura', rarity: 'turbo', shape: 'ring-orbit', primaryColor: 0x38bdf8, secondaryColor: 0xe0f2fe, accentHex: '#38bdf8' },
  { id: 'aura-stars-cyan', name: 'Frost Comet Orbit', slot: 'aura', rarity: 'turbo', shape: 'star-orbit', primaryColor: 0x67e8f9, secondaryColor: 0xffffff, accentHex: '#67e8f9' },
  { id: 'aura-helix-violet', name: 'Plasma Helix', slot: 'aura', rarity: 'plasma', shape: 'helix', primaryColor: 0xc084fc, secondaryColor: 0x67e8f9, accentHex: '#c084fc' },
  { id: 'aura-shards-pink', name: 'Sakura Prism Shards', slot: 'aura', rarity: 'plasma', shape: 'prism-shards', primaryColor: 0xf472b6, secondaryColor: 0xfbcfe8, accentHex: '#f472b6' },
  { id: 'aura-shield-cyan', name: 'Aegis Energy Dome', slot: 'aura', rarity: 'plasma', shape: 'shield-dome', primaryColor: 0x22d3ee, secondaryColor: 0x38bdf8, accentHex: '#22d3ee' },
  { id: 'aura-flame-orange', name: 'Solar Flare Ring', slot: 'aura', rarity: 'mythic', shape: 'flame-ring', primaryColor: 0xf97316, secondaryColor: 0xfde047, accentHex: '#fb923c' },
  { id: 'aura-stars-rose', name: 'Nova Star Crown', slot: 'aura', rarity: 'mythic', shape: 'star-orbit', primaryColor: 0xfb7185, secondaryColor: 0xfde047, accentHex: '#fb7185' },
  { id: 'aura-shards-gold', name: 'Royal Shard Storm', slot: 'aura', rarity: 'mythic', shape: 'prism-shards', primaryColor: 0xf59e0b, secondaryColor: 0xfef08a, accentHex: '#f59e0b' },
  { id: 'aura-sun-cel', name: 'Supernova Sovereign', slot: 'aura', rarity: 'celestial', shape: 'sovereign-sun', primaryColor: 0xfde047, secondaryColor: 0xffffff, accentHex: '#fde047' },
  { id: 'aura-helix-omega', name: 'Galactic Twin Helix', slot: 'aura', rarity: 'celestial', shape: 'helix', primaryColor: 0xfde047, secondaryColor: 0xc084fc, accentHex: '#fde047' },

  // === UNDERGLOW (10 crate) ===
  { id: 'glow-ice', name: 'Frost White Glow', slot: 'underglow', rarity: 'common', shape: 'glow-bar', primaryColor: 0xe2e8f0, secondaryColor: 0xffffff, accentHex: '#e2e8f0' },
  { id: 'glow-mint', name: 'Arcade Mint Glow', slot: 'underglow', rarity: 'common', shape: 'glow-bar', primaryColor: 0x4ade80, secondaryColor: 0x86efac, accentHex: '#4ade80' },
  { id: 'glow-amber', name: 'Street Amber Glow', slot: 'underglow', rarity: 'common', shape: 'glow-bar', primaryColor: 0xfbbf24, secondaryColor: 0xfde68a, accentHex: '#fbbf24' },
  { id: 'glow-crimson', name: 'Hot Crimson Glow', slot: 'underglow', rarity: 'common', shape: 'glow-bar', primaryColor: 0xf43f5e, secondaryColor: 0xfda4af, accentHex: '#f43f5e' },
  { id: 'glow-cyan', name: 'Hyper Cyan Glow', slot: 'underglow', rarity: 'turbo', shape: 'glow-bar', primaryColor: 0x22d3ee, secondaryColor: 0xa5f3fc, accentHex: '#22d3ee' },
  { id: 'glow-cobalt', name: 'Cobalt Pulse Glow', slot: 'underglow', rarity: 'turbo', shape: 'glow-bar', primaryColor: 0x3b82f6, secondaryColor: 0x93c5fd, accentHex: '#60a5fa' },
  { id: 'glow-magenta', name: 'Synth Magenta Glow', slot: 'underglow', rarity: 'plasma', shape: 'glow-bar', primaryColor: 0xe879f9, secondaryColor: 0xf5d0fe, accentHex: '#e879f9' },
  { id: 'glow-violet', name: 'Void Violet Glow', slot: 'underglow', rarity: 'plasma', shape: 'glow-bar', primaryColor: 0xa855f7, secondaryColor: 0x22d3ee, accentHex: '#c084fc' },
  { id: 'glow-inferno', name: 'Magma Core Glow', slot: 'underglow', rarity: 'mythic', shape: 'glow-bar', primaryColor: 0xf97316, secondaryColor: 0xfde047, accentHex: '#fb923c' },
  { id: 'glow-gold', name: 'Celestial Gold Glow', slot: 'underglow', rarity: 'celestial', shape: 'glow-bar', primaryColor: 0xfde047, secondaryColor: 0xffffff, accentHex: '#fde047' },

  // === GLIDERS (10 crate + 2 exclusive) ===
  { id: 'glider-sky-wing', name: 'Skyline Delta', slot: 'glider', rarity: 'common', shape: 'glider-delta', primaryColor: 0x38bdf8, secondaryColor: 0xf8fafc, accentHex: '#38bdf8' },
  { id: 'glider-slate-kite', name: 'Carbon Aero Kite', slot: 'glider', rarity: 'common', shape: 'glider-delta', primaryColor: 0x475569, secondaryColor: 0xfacc15, accentHex: '#94a3b8' },
  { id: 'glider-cyan-jet', name: 'Turbo Jet-Wing', slot: 'glider', rarity: 'turbo', shape: 'glider-jet', primaryColor: 0x06b6d4, secondaryColor: 0xe0f2fe, accentHex: '#22d3ee' },
  { id: 'glider-cobalt-foil', name: 'Cobalt Hydrofoil', slot: 'glider', rarity: 'turbo', shape: 'glider-jet', primaryColor: 0x2563eb, secondaryColor: 0x67e8f9, accentHex: '#60a5fa' },
  { id: 'glider-cyber-prism', name: 'Neon Cyber Glider', slot: 'glider', rarity: 'plasma', shape: 'glider-cyber', primaryColor: 0xa855f7, secondaryColor: 0x22d3ee, accentHex: '#c084fc' },
  { id: 'glider-sakura-wing', name: 'Sakura Holo-Wing', slot: 'glider', rarity: 'plasma', shape: 'glider-cyber', primaryColor: 0xf472b6, secondaryColor: 0xfde047, accentHex: '#f472b6' },
  { id: 'glider-phoenix-flare', name: 'Solar Phoenix Wings', slot: 'glider', rarity: 'mythic', shape: 'glider-phoenix', primaryColor: 0xf97316, secondaryColor: 0xfde047, accentHex: '#fb923c' },
  { id: 'glider-emerald-vortex', name: 'Vortex Valkyrie', slot: 'glider', rarity: 'mythic', shape: 'glider-phoenix', primaryColor: 0x10b981, secondaryColor: 0x67e8f9, accentHex: '#34d399' },
  { id: 'glider-celestial-seraph', name: 'Celestial Halo Glider', slot: 'glider', rarity: 'celestial', shape: 'glider-halo', primaryColor: 0xfde047, secondaryColor: 0xffffff, accentHex: '#fde047' },
  { id: 'glider-omega-nova', name: 'Omega Star-Wing', slot: 'glider', rarity: 'celestial', shape: 'glider-halo', primaryColor: 0xfde047, secondaryColor: 0x38bdf8, accentHex: '#fde047' },

  // === EXCLUSIVE TITLE COSMETICS (unlocked automatically by titles/codes — NOT in crates/shop!) ===
  // OWNER — Full 5-slot Imperial Sovereign Celestial Set
  { id: 'title-owner-crown', name: 'Apex Sovereign Crown', slot: 'roof', rarity: 'celestial', shape: 'crown', primaryColor: 0xfde047, secondaryColor: 0xf59e0b, accentHex: '#fde047', titleExclusive: 'owner' },
  { id: 'title-owner-wings', name: 'Imperial Sovereign Wings', slot: 'rear', rarity: 'celestial', shape: 'sovereign-wings', primaryColor: 0xfde047, secondaryColor: 0xf59e0b, accentHex: '#fde047', titleExclusive: 'owner' },
  { id: 'title-owner-aura', name: 'Sovereign Gold Aura', slot: 'aura', rarity: 'celestial', shape: 'sovereign-sun', primaryColor: 0xfde047, secondaryColor: 0xf97316, accentHex: '#fde047', titleExclusive: 'owner' },
  { id: 'title-owner-glow', name: 'Imperial Gold Glow', slot: 'underglow', rarity: 'celestial', shape: 'glow-bar', primaryColor: 0xfde047, secondaryColor: 0xf59e0b, accentHex: '#fde047', titleExclusive: 'owner' },
  { id: 'title-owner-glider', name: 'Sovereign Crown Glider', slot: 'glider', rarity: 'celestial', shape: 'glider-monarch', primaryColor: 0xfde047, secondaryColor: 0xffffff, accentHex: '#fde047', titleExclusive: 'owner' },

  // DEVELOPER — Full 5-slot Architect Matrix Celestial Set
  { id: 'title-dev-rig', name: 'Architect Matrix Rig', slot: 'roof', rarity: 'celestial', shape: 'matrix-rig', primaryColor: 0x22d3ee, secondaryColor: 0x67e8f9, accentHex: '#67e8f9', titleExclusive: 'developer' },
  { id: 'title-dev-wings', name: 'Cyber Architect Wings', slot: 'rear', rarity: 'celestial', shape: 'holo-wings', primaryColor: 0x22d3ee, secondaryColor: 0xc084fc, accentHex: '#67e8f9', titleExclusive: 'developer' },
  { id: 'title-dev-aura', name: 'Cyber Matrix Aura', slot: 'aura', rarity: 'celestial', shape: 'matrix-grid', primaryColor: 0x22d3ee, secondaryColor: 0xa855f7, accentHex: '#67e8f9', titleExclusive: 'developer' },
  { id: 'title-dev-glow', name: 'Matrix Cyan Glow', slot: 'underglow', rarity: 'celestial', shape: 'glow-bar', primaryColor: 0x22d3ee, secondaryColor: 0xc084fc, accentHex: '#67e8f9', titleExclusive: 'developer' },
  { id: 'title-dev-glider', name: 'Architect Code-Glider', slot: 'glider', rarity: 'celestial', shape: 'glider-dev', primaryColor: 0x22d3ee, secondaryColor: 0xc084fc, accentHex: '#67e8f9', titleExclusive: 'developer' },

  // CHAMPION (Lv. 8) — Full 5-slot Golden Victory Set
  { id: 'title-champion-laurel', name: 'Champion Laurel Crown', slot: 'roof', rarity: 'mythic', shape: 'laurel-crown', primaryColor: 0xfbbf24, secondaryColor: 0xfef08a, accentHex: '#fbbf24', titleExclusive: 'champion' },
  { id: 'title-champion-wings', name: 'Champion Victory Wings', slot: 'rear', rarity: 'mythic', shape: 'trophy-wings', primaryColor: 0xfbbf24, secondaryColor: 0xf43f5e, accentHex: '#fbbf24', titleExclusive: 'champion' },
  { id: 'title-champion-aura', name: 'Champion Glory Aura', slot: 'aura', rarity: 'mythic', shape: 'champion-ring', primaryColor: 0xfbbf24, secondaryColor: 0xffffff, accentHex: '#fbbf24', titleExclusive: 'champion' },
  { id: 'title-champion-glow', name: 'Champion Amber Glow', slot: 'underglow', rarity: 'mythic', shape: 'glow-bar', primaryColor: 0xfbbf24, secondaryColor: 0xf43f5e, accentHex: '#fbbf24', titleExclusive: 'champion' },
  { id: 'title-champion-glider', name: 'Champion Valkyrie Glider', slot: 'glider', rarity: 'mythic', shape: 'glider-champion', primaryColor: 0xfbbf24, secondaryColor: 0xf43f5e, accentHex: '#fbbf24', titleExclusive: 'champion' },

  // LEVEL TITLES — Street Racer (Lv. 2) & Track Ace (Lv. 4)
  { id: 'title-street-fin', name: 'Street Nitro Fin', slot: 'roof', rarity: 'turbo', shape: 'fin', primaryColor: 0x38bdf8, secondaryColor: 0xe0f2fe, accentHex: '#38bdf8', titleExclusive: 'street-racer' },
  { id: 'title-street-glider', name: 'Street Turbo Glider', slot: 'glider', rarity: 'turbo', shape: 'glider-jet', primaryColor: 0x0ea5e9, secondaryColor: 0x7dd3fc, accentHex: '#38bdf8', titleExclusive: 'street-racer' },
  { id: 'title-ace-wing', name: 'Emerald Ace Wing', slot: 'rear', rarity: 'turbo', shape: 'dual-wing', primaryColor: 0x10b981, secondaryColor: 0xa7f3d0, accentHex: '#4ade80', titleExclusive: 'track-ace' },
  { id: 'title-ace-glider', name: 'Emerald Aero Glider', slot: 'glider', rarity: 'turbo', shape: 'glider-delta', primaryColor: 0x10b981, secondaryColor: 0x67e8f9, accentHex: '#4ade80', titleExclusive: 'track-ace' },

  // CODE TITLES — Each grants a signature set + custom glider!
  { id: 'title-driftking-horns', name: 'Drift King Horns', slot: 'roof', rarity: 'mythic', shape: 'horns', primaryColor: 0xf97316, secondaryColor: 0xfde047, accentHex: '#fb923c', titleExclusive: 'drift-king' },
  { id: 'title-driftking-aura', name: 'Drift King Flame Ring', slot: 'aura', rarity: 'mythic', shape: 'flame-ring', primaryColor: 0xf97316, secondaryColor: 0xfacc15, accentHex: '#fb923c', titleExclusive: 'drift-king' },
  { id: 'title-driftking-glider', name: 'Drift King Blaze Glider', slot: 'glider', rarity: 'mythic', shape: 'glider-drift', primaryColor: 0xf97316, secondaryColor: 0xfde047, accentHex: '#fb923c', titleExclusive: 'drift-king' },

  { id: 'title-glitch-wings', name: 'Glitch Katana Blades', slot: 'rear', rarity: 'mythic', shape: 'katana-wing', primaryColor: 0xc084fc, secondaryColor: 0x22d3ee, accentHex: '#d8b4fe', titleExclusive: 'glitch-master' },
  { id: 'title-glitch-aura', name: 'Glitch Master Prism', slot: 'aura', rarity: 'mythic', shape: 'prism-shards', primaryColor: 0xc084fc, secondaryColor: 0x22d3ee, accentHex: '#d8b4fe', titleExclusive: 'glitch-master' },
  { id: 'title-glitch-glider', name: 'Glitch Rift Glider', slot: 'glider', rarity: 'mythic', shape: 'glider-cyber', primaryColor: 0xa855f7, secondaryColor: 0x22d3ee, accentHex: '#d8b4fe', titleExclusive: 'glitch-master' },

  { id: 'title-skylegend-halo', name: 'Rosegold Seraph Halo', slot: 'roof', rarity: 'mythic', shape: 'halo', primaryColor: 0xf472b6, secondaryColor: 0xfef08a, accentHex: '#fbcfe8', titleExclusive: 'sky-legend' },
  { id: 'title-skylegend-wings', name: 'Sky Legend Seraph Wings', slot: 'rear', rarity: 'mythic', shape: 'angel-wings', primaryColor: 0xf472b6, secondaryColor: 0xfef08a, accentHex: '#fbcfe8', titleExclusive: 'sky-legend' },
  { id: 'title-skylegend-glider', name: 'Seraph Star Glider', slot: 'glider', rarity: 'mythic', shape: 'glider-seraph', primaryColor: 0xf472b6, secondaryColor: 0xfef9c3, accentHex: '#fbcfe8', titleExclusive: 'sky-legend' },

  { id: 'title-apexpro-wing', name: 'Apex Turbine Wing', slot: 'rear', rarity: 'plasma', shape: 'turbine', primaryColor: 0x34d399, secondaryColor: 0x38bdf8, accentHex: '#6ee7b7', titleExclusive: 'apex-pro' },
  { id: 'title-apexpro-aura', name: 'Apex Pro Hyper Helix', slot: 'aura', rarity: 'plasma', shape: 'helix', primaryColor: 0x34d399, secondaryColor: 0x38bdf8, accentHex: '#6ee7b7', titleExclusive: 'apex-pro' },
  { id: 'title-apexpro-glider', name: 'Apex Turbo-Jet Glider', slot: 'glider', rarity: 'plasma', shape: 'glider-jet', primaryColor: 0x10b981, secondaryColor: 0x38bdf8, accentHex: '#6ee7b7', titleExclusive: 'apex-pro' },
];

export const WIN_EFFECT_CATALOG: ReadonlyArray<WinEffectSpec> = [
  // 6 COMMON
  { id: 'win-confetti-pop', name: 'Confetti Pop', rarity: 'common', description: 'Bright arcade sparks & clean ring pop.', colors: [0xfacc15, 0x38bdf8, 0xf472b6], ringCount: 1, burstCount: 24, accentHex: '#cbd5e1' },
  { id: 'win-white-flash', name: 'Silver Pulse', rarity: 'common', description: 'Crisp silver flash wave around your car.', colors: [0xe2e8f0, 0x94a3b8], ringCount: 2, burstCount: 18, accentHex: '#cbd5e1' },
  { id: 'win-mint-burst', name: 'Mint Breeze', rarity: 'common', description: 'Fresh emerald spark shower on finish.', colors: [0x4ade80, 0xa7f3d0], ringCount: 1, burstCount: 22, accentHex: '#4ade80' },
  { id: 'win-amber-spark', name: 'Amber Sparks', rarity: 'common', description: 'Warm golden-amber spark fountain.', colors: [0xfbbf24, 0xfde68a], ringCount: 1, burstCount: 24, accentHex: '#fbbf24' },
  { id: 'win-coral-wave', name: 'Coral Wave', rarity: 'common', description: 'Sunset coral splash ring and sparks.', colors: [0xfb7185, 0xfecdd3], ringCount: 2, burstCount: 20, accentHex: '#fb7185' },
  { id: 'win-sky-ripple', name: 'Sky Ripple', rarity: 'common', description: 'Soft azure ripple echoing past the arch.', colors: [0x60a5fa, 0xe0f2fe], ringCount: 2, burstCount: 20, accentHex: '#60a5fa' },
  // 5 TURBO
  { id: 'win-cyan-nova', name: 'Turbo Cyan Nova', rarity: 'turbo', description: 'Electric cyan double shockwave blast.', colors: [0x22d3ee, 0x38bdf8, 0xe0f2fe], ringCount: 3, burstCount: 32, accentHex: '#22d3ee' },
  { id: 'win-azure-vortex', name: 'Azure Vortex', rarity: 'turbo', description: 'Spinning sky-blue rings & twin flares.', colors: [0x0ea5e9, 0x67e8f9, 0x818cf8], ringCount: 3, burstCount: 30, accentHex: '#38bdf8' },
  { id: 'win-lime-overdrive', name: 'Lime Overdrive', rarity: 'turbo', description: 'High-volt lime spark storm.', colors: [0x84cc16, 0x4ade80, 0xfef08a], ringCount: 2, burstCount: 36, accentHex: '#a3e635' },
  { id: 'win-gold-streamer', name: 'Gold Streamer', rarity: 'turbo', description: 'Radiant gold coins & light streaks.', colors: [0xfacc15, 0xf59e0b, 0xffffff], ringCount: 2, burstCount: 36, accentHex: '#facc15' },
  { id: 'win-frost-shatter', name: 'Frost Shatter', rarity: 'turbo', description: 'Crystalline glacier bursts & frost halos.', colors: [0xbae6fd, 0x38bdf8, 0xffffff], ringCount: 3, burstCount: 30, accentHex: '#7dd3fc' },
  // 4 PLASMA
  { id: 'win-plasma-storm', name: 'Plasma Storm', rarity: 'plasma', description: 'Violet & cyan lightning ring cascade.', colors: [0xc084fc, 0x22d3ee, 0xf0abfc], ringCount: 4, burstCount: 42, accentHex: '#c084fc' },
  { id: 'win-sakura-bloom', name: 'Sakura Bloom', rarity: 'plasma', description: 'Pink petal explosion with warm halo.', colors: [0xf472b6, 0xfbcfe8, 0xfde047], ringCount: 3, burstCount: 46, accentHex: '#f472b6' },
  { id: 'win-glitch-cascade', name: 'Glitch Cascade', rarity: 'plasma', description: 'Cyber magenta-teal digital shatter burst.', colors: [0xe879f9, 0x2dd4bf, 0x67e8f9], ringCount: 4, burstCount: 40, accentHex: '#e879f9' },
  { id: 'win-nebula-flare', name: 'Nebula Flare', rarity: 'plasma', description: 'Deep violet cosmic burst with star tips.', colors: [0x7c3aed, 0xf472b6, 0x38bdf8], ringCount: 3, burstCount: 44, accentHex: '#a855f7' },
  // 3 MYTHIC
  { id: 'win-solar-superburst', name: 'Solar Superburst', rarity: 'mythic', description: 'Scorching triple inferno shockwaves.', colors: [0xf97316, 0xfde047, 0xef4444], ringCount: 5, burstCount: 54, accentHex: '#fb923c' },
  { id: 'win-crimson-ronin', name: 'Crimson Ronin', rarity: 'mythic', description: 'Blazing ruby & gold blade rings.', colors: [0xe11d48, 0xfacc15, 0xffffff], ringCount: 4, burstCount: 56, accentHex: '#f43f5e' },
  { id: 'win-aurora-crown', name: 'Aurora Crown', rarity: 'mythic', description: 'Iridescent polar rings & prism fireworks.', colors: [0x2dd4bf, 0xc084fc, 0xfde047], ringCount: 5, burstCount: 52, accentHex: '#2dd4bf' },
  // 2 CELESTIAL
  { id: 'win-apex-supernova', name: 'Apex Supernova', rarity: 'celestial', description: 'Golden celestial dome of rings & starlight.', colors: [0xfde047, 0xffffff, 0xf97316, 0x38bdf8], ringCount: 6, burstCount: 68, accentHex: '#fde047' },
  { id: 'win-omega-ascension', name: 'Omega Ascension', rarity: 'celestial', description: 'Full rainbow-gold sky cathedral finale.', colors: [0xfde047, 0xf472b6, 0x22d3ee, 0xc084fc, 0xffffff], ringCount: 7, burstCount: 76, accentHex: '#fde047' },
];

export const CRATE_ACCESSORY_POOL: ReadonlyArray<AccessorySpec> = ACCESSORY_CATALOG.filter(
  (a) => !a.titleExclusive,
);

export function getAccessorySpec(id: string | null | undefined): AccessorySpec | null {
  if (!id) return null;
  return ACCESSORY_CATALOG.find((a) => a.id === id) ?? null;
}

export function getWinEffectSpec(id: string | null | undefined): WinEffectSpec | null {
  if (!id) return null;
  return WIN_EFFECT_CATALOG.find((w) => w.id === id) ?? null;
}

export function getTitleExclusiveAccessories(titleId: PlayerTitleId): ReadonlyArray<AccessorySpec> {
  return ACCESSORY_CATALOG.filter((a) => a.titleExclusive === titleId);
}

function weightedRarityRoll(): CosmeticRarity {
  const r = Math.random() * 100;
  let acc = 0;
  for (const id of RARITY_ORDER) {
    acc += RARITY_META[id].weight;
    if (r < acc) return id;
  }
  return 'common';
}

export function rollAccessoryCrate(): AccessorySpec {
  const rarity = weightedRarityRoll();
  const pool = CRATE_ACCESSORY_POOL.filter((a) => a.rarity === rarity);
  const chosenPool = pool.length > 0 ? pool : CRATE_ACCESSORY_POOL;
  return chosenPool[Math.floor(Math.random() * chosenPool.length)];
}

export function rollWinEffectCrate(): WinEffectSpec {
  const rarity = weightedRarityRoll();
  const pool = WIN_EFFECT_CATALOG.filter((w) => w.rarity === rarity);
  const chosenPool = pool.length > 0 ? pool : WIN_EFFECT_CATALOG;
  return chosenPool[Math.floor(Math.random() * chosenPool.length)];
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMsUntilMidnight(): number {
  const now = new Date();
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return Math.max(0, next.getTime() - now.getTime());
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DailyShopItem {
  kind: 'accessory' | 'win-effect';
  id: string;
  name: string;
  rarity: CosmeticRarity;
  slotLabel: string;
  price: number;
  accentHex: string;
}

export function getDailyShopItems(dateKey = getTodayKey()): DailyShopItem[] {
  const rng = seededRand(hashSeed(`apex-shop-${dateKey}`));
  const pickFrom = <T,>(arr: ReadonlyArray<T>): T => arr[Math.floor(rng() * arr.length)];
  const used = new Set<string>();
  const items: DailyShopItem[] = [];

  const desiredRarities: CosmeticRarity[] = ['common', 'turbo', 'turbo', 'plasma', 'mythic', 'celestial'];
  // 4 accessories + 2 win effects every day
  desiredRarities.forEach((rar, idx) => {
    if (idx === 2 || idx === 4) {
      const pool = WIN_EFFECT_CATALOG.filter((w) => w.rarity === rar && !used.has(w.id));
      const pick = pool.length > 0 ? pickFrom(pool) : pickFrom(WIN_EFFECT_CATALOG);
      used.add(pick.id);
      items.push({
        kind: 'win-effect',
        id: pick.id,
        name: pick.name,
        rarity: pick.rarity,
        slotLabel: 'WIN FX',
        price: RARITY_META[pick.rarity].shopPrice,
        accentHex: pick.accentHex,
      });
    } else {
      const pool = CRATE_ACCESSORY_POOL.filter((a) => a.rarity === rar && !used.has(a.id));
      const pick = pool.length > 0 ? pickFrom(pool) : pickFrom(CRATE_ACCESSORY_POOL);
      used.add(pick.id);
      items.push({
        kind: 'accessory',
        id: pick.id,
        name: pick.name,
        rarity: pick.rarity,
        slotLabel: pick.slot.toUpperCase(),
        price: RARITY_META[pick.rarity].shopPrice,
        accentHex: pick.accentHex,
      });
    }
  });

  return items;
}
