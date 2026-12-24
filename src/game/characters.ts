import type { CosmeticRarity } from './cosmetics';

export interface DriverCharacterSpec {
  id: string;
  name: string;
  role: string;
  rarity: CosmeticRarity;
  price: number;
  helmetColor: string;
  helmetAccent: string;
  visorStart: string;
  visorEnd: string;
  suitColor: string;
  trimColor: string;
  style: 'classic' | 'aero' | 'stealth' | 'winged' | 'prism' | 'crown';
  usesShowcaseArt?: boolean;
  ownerExclusive?: boolean;
}

export const DRIVER_CHARACTERS: ReadonlyArray<DriverCharacterSpec> = [
  {
    id: 'ace-rookie',
    name: 'Sky Ace',
    role: 'Circuit Pilot',
    rarity: 'common',
    price: 0,
    helmetColor: '#f8fafc',
    helmetAccent: '#38bdf8',
    visorStart: '#0ea5e9',
    visorEnd: '#38bdf8',
    suitColor: '#1e293b',
    trimColor: '#38bdf8',
    style: 'classic',
  },
  {
    id: 'blaze-runner',
    name: 'Blaze Runner',
    role: 'Street Drifter',
    rarity: 'common',
    price: 260,
    helmetColor: '#ef4444',
    helmetAccent: '#fbbf24',
    visorStart: '#f59e0b',
    visorEnd: '#fef08a',
    suitColor: '#1f2937',
    trimColor: '#f97316',
    style: 'classic',
  },
  {
    id: 'cobalt-drifter',
    name: 'Cobalt Pulse',
    role: 'Aero Specialist',
    rarity: 'turbo',
    price: 480,
    helmetColor: '#1d4ed8',
    helmetAccent: '#67e8f9',
    visorStart: '#06b6d4',
    visorEnd: '#a5f3fc',
    suitColor: '#0f172a',
    trimColor: '#38bdf8',
    style: 'aero',
  },
  {
    id: 'mint-glide',
    name: 'Aero Drift',
    role: 'Cloud Glider',
    rarity: 'turbo',
    price: 540,
    helmetColor: '#0d9488',
    helmetAccent: '#a7f3d0',
    visorStart: '#34d399',
    visorEnd: '#67e8f9',
    suitColor: '#111827',
    trimColor: '#2dd4bf',
    style: 'aero',
  },
  {
    id: 'violet-phantom',
    name: 'Void Phantom',
    role: 'Night Racer',
    rarity: 'plasma',
    price: 960,
    helmetColor: '#3b0764',
    helmetAccent: '#e879f9',
    visorStart: '#a855f7',
    visorEnd: '#38bdf8',
    suitColor: '#171530',
    trimColor: '#c084fc',
    style: 'stealth',
  },
  {
    id: 'cyber-vex',
    name: 'Neon Vex',
    role: 'Synth Rider',
    rarity: 'plasma',
    price: 1120,
    helmetColor: '#09090b',
    helmetAccent: '#22d3ee',
    visorStart: '#f472b6',
    visorEnd: '#22d3ee',
    suitColor: '#18181b',
    trimColor: '#22d3ee',
    style: 'stealth',
  },
  {
    id: 'solaris-flare',
    name: 'Solaris Flare',
    role: 'Apex Champion',
    rarity: 'mythic',
    price: 1750,
    helmetColor: '#7c2d12',
    helmetAccent: '#fde047',
    visorStart: '#fb923c',
    visorEnd: '#fef08a',
    suitColor: '#231109',
    trimColor: '#fb923c',
    style: 'winged',
  },
  {
    id: 'crimson-valkyrie',
    name: 'Crimson Wing',
    role: 'Hyper Valkyrie',
    rarity: 'mythic',
    price: 1920,
    helmetColor: '#111827',
    helmetAccent: '#fb7185',
    visorStart: '#f43f5e',
    visorEnd: '#fbbf24',
    suitColor: '#1f0b14',
    trimColor: '#fb7185',
    style: 'winged',
  },
  {
    id: 'celestial-prism',
    name: 'Prism Nova',
    role: 'Sky Legend',
    rarity: 'celestial',
    price: 3200,
    helmetColor: '#f8fafc',
    helmetAccent: '#67e8f9',
    visorStart: '#38bdf8',
    visorEnd: '#e879f9',
    suitColor: '#1e293b',
    trimColor: '#fde047',
    style: 'prism',
    usesShowcaseArt: true,
  },
  {
    id: 'sovereign-pilot',
    name: 'Omega Sovereign',
    role: 'Apex Monarch',
    rarity: 'celestial',
    price: 0,
    helmetColor: '#fffbeb',
    helmetAccent: '#facc15',
    visorStart: '#fde047',
    visorEnd: '#fb7185',
    suitColor: '#1c1917',
    trimColor: '#fde047',
    style: 'crown',
    ownerExclusive: true,
  },
];

export const DEFAULT_CHARACTER_ID = 'ace-rookie';

export function getDriverCharacter(id: string | null | undefined): DriverCharacterSpec {
  if (!id) return DRIVER_CHARACTERS[0];
  return DRIVER_CHARACTERS.find((c) => c.id === id) ?? DRIVER_CHARACTERS[0];
}
