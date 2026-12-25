import React from 'react';
import abilityOwnerImg from '../assets/images/ability_owner_art_1798115102454.jpg';
import abilitySecretImg from '../assets/images/ability_secret_art_1798115101104.jpg';
import abilityKineticImg from '../assets/images/ability_emblem_kinetic_1798207232933.jpg';
import abilityImpactImg from '../assets/images/ability_emblem_impact_1798207233053.jpg';
import abilityPhaseImg from '../assets/images/ability_emblem_phase_1798207234042.jpg';
import abilityEnergyImg from '../assets/images/ability_emblem_energy_1798207232766.jpg';
import auraVfxV2Img from '../assets/images/aura_vfx_v2_1798115958116.jpg';
import crateAccessoryV2Img from '../assets/images/crate_accessory_v2_1798115958754.jpg';
import crateWinFxV2Img from '../assets/images/crate_win_fx_v2_1798115958396.jpg';
import driverShowcaseV2Img from '../assets/images/driver_showcase_v2_1798115960277.jpg';
import podiumBgV2Img from '../assets/images/podium_bg_v2_1798115959229.jpg';
import shopHeroV2Img from '../assets/images/shop_hero_v2_1798115957524.jpg';
import type { DriverCharacterSpec } from '../game/characters';
import {
  AccessoryShape,
  AccessorySpec,
  CosmeticRarity,
  RARITY_META,
  WinEffectSpec,
} from '../game/cosmetics';

export const SHOP_ART = {
  crateAccessory: crateAccessoryV2Img,
  crateWinFx: crateWinFxV2Img,
  auraCelestial: auraVfxV2Img,
  abilityOwner: abilityOwnerImg,
  abilitySecret: abilitySecretImg,
  abilityKinetic: abilityKineticImg,
  abilityImpact: abilityImpactImg,
  abilityPhase: abilityPhaseImg,
  abilityEnergy: abilityEnergyImg,
  heroBanner: shopHeroV2Img,
  driverShowcase: driverShowcaseV2Img,
  podiumBg: podiumBgV2Img,
} as const;

const hexToCss = (hex: number): string => `#${hex.toString(16).padStart(6, '0')}`;

interface CosmeticArtProps {
  kind: 'accessory' | 'win-effect';
  accessory?: AccessorySpec;
  winEffect?: WinEffectSpec;
  size?: 'sm' | 'md' | 'lg';
}

const ShapeVector: React.FC<{
  shape: AccessoryShape;
  primary: string;
  secondary: string;
  accent: string;
}> = ({ shape, primary, secondary, accent }) => {
  switch (shape) {
    case 'fin':
      return (
        <g>
          <path d="M20 56 L46 20 L58 24 L54 56 Z" fill={primary} stroke={secondary} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M46 20 L58 24 L56 31 L42 26 Z" fill={accent} />
          <line x1="16" y1="57" x2="64" y2="57" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 'scoop':
      return (
        <g>
          <path d="M18 52 L24 30 L56 30 L62 52 Z" fill={primary} stroke={secondary} strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="28" y="36" width="24" height="10" rx="3" fill="#0f172a" stroke={accent} strokeWidth="2" />
          <line x1="34" y1="36" x2="34" y2="46" stroke={accent} strokeWidth="2" />
          <line x1="46" y1="36" x2="46" y2="46" stroke={accent} strokeWidth="2" />
        </g>
      );
    case 'siren':
      return (
        <g>
          <rect x="14" y="38" width="52" height="12" rx="4" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
          <rect x="16" y="31" width="22" height="12" rx="4" fill={primary} />
          <rect x="42" y="31" width="22" height="12" rx="4" fill={secondary} />
          <path d="M27 25 L27 18 M19 27 L15 21 M53 25 L53 18 M61 27 L65 21" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'rack':
      return (
        <g>
          <rect x="14" y="45" width="52" height="7" rx="2" fill={primary} stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="20" y="29" width="22" height="16" rx="3" fill={secondary} />
          <rect x="45" y="33" width="15" height="12" rx="2.5" fill={accent} />
          <line x1="20" y1="52" x2="20" y2="59" stroke="#cbd5e1" strokeWidth="3" />
          <line x1="60" y1="52" x2="60" y2="59" stroke="#cbd5e1" strokeWidth="3" />
        </g>
      );
    case 'horns':
      return (
        <g>
          <path d="M26 56 Q16 36 18 17 Q28 28 34 50 Z" fill={primary} stroke={secondary} strokeWidth="2" strokeLinejoin="round" />
          <path d="M54 56 Q64 36 62 17 Q52 28 46 50 Z" fill={primary} stroke={secondary} strokeWidth="2" strokeLinejoin="round" />
          <path d="M20 26 L18 17 L24 24 Z" fill={secondary} />
          <path d="M60 26 L62 17 L56 24 Z" fill={secondary} />
        </g>
      );
    case 'crown':
      return (
        <g>
          <path d="M16 54 L14 27 L29 40 L40 20 L51 40 L66 27 L64 54 Z" fill={primary} stroke={secondary} strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="16" y="51" width="48" height="8" rx="3" fill={secondary} />
          <polygon points="40,36 45,43 40,48 35,43" fill="#fff" opacity="0.9" />
          <circle cx="14" cy="24" r="3.5" fill="#fff" />
          <circle cx="40" cy="17" r="4" fill="#fff" />
          <circle cx="66" cy="24" r="3.5" fill="#fff" />
        </g>
      );
    case 'halo':
      return (
        <g>
          <ellipse cx="40" cy="36" rx="26" ry="10" fill="none" stroke={primary} strokeWidth="5.5" />
          <ellipse cx="40" cy="34" rx="18" ry="6" fill="none" stroke={secondary} strokeWidth="2.5" />
          <polygon points="40,14 43,22 51,22 45,27 47,35 40,30 33,35 35,27 29,22 37,22" fill={accent} opacity="0.85" />
        </g>
      );
    case 'crystal':
      return (
        <g>
          <polygon points="40,12 52,36 40,62 28,36" fill={primary} stroke={secondary} strokeWidth="2" />
          <polygon points="40,12 52,36 40,36" fill={secondary} opacity="0.55" />
          <polygon points="18,32 25,44 18,54 12,44" fill={accent} opacity="0.85" />
          <polygon points="62,28 68,40 62,50 55,40" fill={accent} opacity="0.85" />
        </g>
      );
    case 'radar':
      return (
        <g>
          <line x1="40" y1="58" x2="40" y2="38" stroke={primary} strokeWidth="5" strokeLinecap="round" />
          <path d="M22 36 A19 19 0 0 1 56 26 L40 40 Z" fill={primary} stroke={secondary} strokeWidth="2.5" />
          <circle cx="48" cy="22" r="4" fill={secondary} />
          <path d="M55 15 A14 14 0 0 1 65 25" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'antlers':
      return (
        <g stroke={primary} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M34 58 L24 38 L16 20 M24 38 L14 34 M20 29 L29 22" />
          <path d="M46 58 L56 38 L64 20 M56 38 L66 34 M60 29 L51 22" />
          <circle cx="16" cy="20" r="2.5" fill={secondary} stroke="none" />
          <circle cx="64" cy="20" r="2.5" fill={secondary} stroke="none" />
        </g>
      );
    case 'helmet':
      return (
        <g>
          <path d="M20 50 A20 20 0 1 1 60 50 L56 56 L24 56 Z" fill={primary} stroke="#fff" strokeWidth="1.8" />
          <rect x="30" y="34" width="28" height="12" rx="5" fill={secondary} stroke="#0f172a" strokeWidth="2" />
          <line x1="28" y1="24" x2="48" y2="24" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        </g>
      );
    case 'matrix-rig':
      return (
        <g>
          <rect x="21" y="21" width="38" height="38" rx="4" fill="none" stroke={primary} strokeWidth="2.5" strokeDasharray="6 3" transform="rotate(14 40 40)" />
          <polygon points="40,18 58,40 40,62 22,40" fill={secondary} opacity="0.45" stroke={primary} strokeWidth="2.5" />
          <circle cx="40" cy="40" r="7" fill="#fff" />
        </g>
      );
    case 'laurel-crown':
      return (
        <g>
          <path d="M22 52 Q12 34 26 20 M58 52 Q68 34 54 20" fill="none" stroke={primary} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M20 42 L13 38 M21 32 L15 26 M60 42 L67 38 M59 32 L65 26" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
          <polygon points="40,16 44,29 56,33 44,37 40,50 36,37 24,33 36,29" fill={secondary} stroke={primary} strokeWidth="1.5" />
        </g>
      );
    case 'gt-wing':
      return (
        <g>
          <rect x="10" y="28" width="60" height="9" rx="3" fill={primary} stroke={secondary} strokeWidth="2" />
          <rect x="8" y="24" width="5" height="17" rx="2" fill={secondary} />
          <rect x="67" y="24" width="5" height="17" rx="2" fill={secondary} />
          <line x1="26" y1="37" x2="26" y2="56" stroke={primary} strokeWidth="4.5" strokeLinecap="round" />
          <line x1="54" y1="37" x2="54" y2="56" stroke={primary} strokeWidth="4.5" strokeLinecap="round" />
        </g>
      );
    case 'dual-wing':
      return (
        <g>
          <rect x="10" y="20" width="60" height="8" rx="3" fill={accent} stroke={secondary} strokeWidth="1.5" />
          <rect x="14" y="34" width="52" height="8" rx="3" fill={primary} stroke={secondary} strokeWidth="1.5" />
          <line x1="24" y1="22" x2="24" y2="56" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
          <line x1="56" y1="22" x2="56" y2="56" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case 'jet-pods':
      return (
        <g>
          <rect x="14" y="24" width="20" height="28" rx="9" fill={primary} stroke={secondary} strokeWidth="2.5" />
          <rect x="46" y="24" width="20" height="28" rx="9" fill={primary} stroke={secondary} strokeWidth="2.5" />
          <circle cx="24" cy="38" r="6" fill={secondary} />
          <circle cx="56" cy="38" r="6" fill={secondary} />
          <polygon points="24,52 19,65 29,65" fill={accent} />
          <polygon points="56,52 51,65 61,65" fill={accent} />
        </g>
      );
    case 'katana-wing':
      return (
        <g>
          <polygon points="8,24 38,38 35,44 10,33" fill={primary} stroke={secondary} strokeWidth="2" />
          <polygon points="72,24 42,38 45,44 70,33" fill={primary} stroke={secondary} strokeWidth="2" />
          <rect x="36" y="34" width="8" height="24" rx="2" fill={secondary} />
        </g>
      );
    case 'blade-fin':
      return (
        <g>
          <path d="M12 44 L40 28 L68 44 L64 52 L40 40 L16 52 Z" fill={primary} stroke={secondary} strokeWidth="2.2" strokeLinejoin="round" />
        </g>
      );
    case 'plasma-tail':
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M12 28 Q40 16 68 28" stroke={primary} strokeWidth="5.5" />
          <path d="M18 40 Q40 30 62 40" stroke={secondary} strokeWidth="4.5" />
          <path d="M24 52 Q40 44 56 52" stroke={primary} strokeWidth="3.5" />
        </g>
      );
    case 'angel-wings':
      return (
        <g fill={primary} stroke={secondary} strokeWidth="1.8" strokeLinejoin="round">
          <path d="M36 46 Q18 44 8 24 Q20 26 30 34 Q18 22 14 14 Q28 20 36 32 Z" />
          <path d="M44 46 Q62 44 72 24 Q60 26 50 34 Q62 22 66 14 Q52 20 44 32 Z" />
          <circle cx="40" cy="42" r="5" fill="#fff" stroke={secondary} />
        </g>
      );
    case 'demon-wings':
      return (
        <g fill={primary} stroke={secondary} strokeWidth="2" strokeLinejoin="round">
          <path d="M37 48 L10 20 L22 30 L14 40 L26 42 L34 52 Z" />
          <path d="M43 48 L70 20 L58 30 L66 40 L54 42 L46 52 Z" />
          <polygon points="40,34 45,45 40,56 35,45" fill={secondary} />
        </g>
      );
    case 'star-ring':
      return (
        <g>
          <circle cx="40" cy="40" r="22" fill="none" stroke={primary} strokeWidth="5" />
          <circle cx="40" cy="40" r="14" fill="none" stroke={secondary} strokeWidth="2.5" strokeDasharray="5 4" />
          <polygon points="40,21 44,35 58,40 44,45 40,59 36,45 22,40 36,35" fill={accent} />
        </g>
      );
    case 'turbine':
      return (
        <g>
          <circle cx="40" cy="40" r="20" fill="none" stroke={primary} strokeWidth="5" />
          <line x1="40" y1="22" x2="40" y2="58" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
          <line x1="24" y1="31" x2="56" y2="49" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
          <line x1="56" y1="31" x2="24" y2="49" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
          <circle cx="40" cy="40" r="6" fill={accent} />
        </g>
      );
    case 'sovereign-wings':
      return (
        <g>
          <path d="M36 48 Q18 46 6 20 Q20 24 31 33 Q18 18 14 10 Q28 18 36 32 Z" fill="#0f172a" stroke={primary} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M44 48 Q62 46 74 20 Q60 24 49 33 Q62 18 66 10 Q52 18 44 32 Z" fill="#0f172a" stroke={primary} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="40,26 45,38 40,52 35,38" fill={primary} stroke="#fff" strokeWidth="1.4" />
        </g>
      );
    case 'holo-wings':
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="36,44 8,20 18,36 10,44 34,52" fill={primary} opacity="0.28" stroke={primary} strokeWidth="2.2" />
          <polygon points="44,44 72,20 62,36 70,44 46,52" fill={primary} opacity="0.28" stroke={primary} strokeWidth="2.2" />
          <polygon points="40,24 45,36 40,48 35,36" fill={secondary} stroke="#fff" strokeWidth="1.5" />
        </g>
      );
    case 'trophy-wings':
      return (
        <g strokeLinejoin="round">
          <path d="M36 48 Q16 44 8 22 L28 32 L14 14 L36 30 Z" fill={primary} stroke={secondary} strokeWidth="2" />
          <path d="M44 48 Q64 44 72 22 L52 32 L66 14 L44 30 Z" fill={primary} stroke={secondary} strokeWidth="2" />
          <polygon points="40,22 44,34 52,36 44,40 40,52 36,40 28,36 36,34" fill="#fff" stroke={primary} strokeWidth="1.5" />
        </g>
      );
    case 'ring-orbit':
      return (
        <g>
          <ellipse cx="40" cy="42" rx="28" ry="12" fill="none" stroke={primary} strokeWidth="4.5" />
          <circle cx="64" cy="36" r="5" fill={secondary} />
          <circle cx="16" cy="48" r="3.5" fill="#fff" />
        </g>
      );
    case 'helix':
      return (
        <g fill="none">
          <ellipse cx="40" cy="40" rx="27" ry="10" transform="rotate(-24 40 40)" stroke={primary} strokeWidth="4" />
          <ellipse cx="40" cy="40" rx="27" ry="10" transform="rotate(24 40 40)" stroke={secondary} strokeWidth="4" />
          <circle cx="40" cy="40" r="6" fill="#fff" />
        </g>
      );
    case 'star-orbit':
      return (
        <g>
          <ellipse cx="40" cy="40" rx="26" ry="13" fill="none" stroke={primary} strokeWidth="2.5" strokeDasharray="4 4" />
          <polygon points="40,14 44,24 54,24 46,30 49,40 40,34 31,40 34,30 26,24 36,24" fill={secondary} />
          <circle cx="16" cy="42" r="4" fill={primary} />
          <circle cx="64" cy="38" r="4.5" fill={accent} />
        </g>
      );
    case 'shield-dome':
      return (
        <g>
          <ellipse cx="40" cy="48" rx="26" ry="8" fill="none" stroke={primary} strokeWidth="3.5" />
          <path d="M16 48 A24 26 0 0 1 64 48" fill={primary} opacity="0.28" stroke={secondary} strokeWidth="2.5" />
          <ellipse cx="40" cy="32" rx="16" ry="5" fill="none" stroke={secondary} strokeWidth="2" />
        </g>
      );
    case 'flame-ring':
      return (
        <g>
          <circle cx="40" cy="40" r="21" fill="none" stroke={primary} strokeWidth="5" />
          <polygon points="40,10 46,24 34,24" fill={secondary} />
          <polygon points="66,40 54,34 54,46" fill={secondary} />
          <polygon points="14,40 26,34 26,46" fill={secondary} />
          <polygon points="40,70 46,56 34,56" fill={secondary} />
        </g>
      );
    case 'prism-shards':
      return (
        <g>
          <polygon points="40,10 48,26 40,34 32,26" fill={primary} />
          <polygon points="16,32 28,36 22,52 12,42" fill={secondary} />
          <polygon points="64,32 68,42 58,52 52,36" fill={secondary} />
          <polygon points="40,46 49,58 40,70 31,58" fill={accent} />
        </g>
      );
    case 'matrix-grid':
      return (
        <g>
          <polygon points="40,12 64,28 56,60 24,60 16,28" fill="none" stroke={primary} strokeWidth="2.5" />
          <ellipse cx="40" cy="42" rx="28" ry="9" fill="none" stroke={secondary} strokeWidth="3.5" />
          <circle cx="40" cy="40" r="5" fill="#fff" />
        </g>
      );
    case 'sovereign-sun':
      return (
        <g>
          <circle cx="40" cy="40" r="16" fill={primary} opacity="0.32" />
          <ellipse cx="40" cy="40" rx="28" ry="11" fill="none" stroke={primary} strokeWidth="4.5" />
          <ellipse cx="40" cy="40" rx="23" ry="9" transform="rotate(34 40 40)" fill="none" stroke={secondary} strokeWidth="3" />
          <polygon points="40,18 44,34 60,40 44,46 40,62 36,46 20,40 36,34" fill="#fff" />
        </g>
      );
    case 'champion-ring':
      return (
        <g>
          <ellipse cx="40" cy="42" rx="27" ry="12" fill="none" stroke={primary} strokeWidth="4.5" />
          <polygon points="40,12 44,24 56,28 44,32 40,44 36,32 24,28 36,24" fill={secondary} stroke={primary} strokeWidth="1.5" />
          <circle cx="15" cy="42" r="3.5" fill="#fff" />
          <circle cx="65" cy="42" r="3.5" fill="#fff" />
        </g>
      );
    case 'glider-delta':
      return (
        <g>
          <polygon points="40,14 74,46 52,44 40,60 28,44 6,46" fill={primary} stroke={secondary} strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="40" y1="16" x2="40" y2="58" stroke={secondary} strokeWidth="3.2" strokeLinecap="round" />
          <polyline points="12,44 40,22 68,44" fill="none" stroke={accent} strokeWidth="2.4" strokeLinejoin="round" />
        </g>
      );
    case 'glider-jet':
      return (
        <g>
          <polygon points="40,16 74,42 56,48 40,40 24,48 6,42" fill={primary} stroke={secondary} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="20" y="38" width="9" height="18" rx="4" fill="#0f172a" stroke={secondary} strokeWidth="2" />
          <rect x="51" y="38" width="9" height="18" rx="4" fill="#0f172a" stroke={secondary} strokeWidth="2" />
          <polygon points="24.5,56 20,68 29,68" fill={accent} />
          <polygon points="55.5,56 51,68 60,68" fill={accent} />
        </g>
      );
    case 'glider-cyber':
      return (
        <g>
          <polygon points="40,14 75,34 62,48 40,36 18,48 5,34" fill={primary} opacity="0.88" stroke={secondary} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="40,28 66,46 40,62 14,46" fill="none" stroke={accent} strokeWidth="2.4" strokeDasharray="5 3" />
          <circle cx="40" cy="36" r="5" fill="#fff" />
        </g>
      );
    case 'glider-phoenix':
      return (
        <g fill={primary} stroke={secondary} strokeWidth="2" strokeLinejoin="round">
          <path d="M40 44 L8 18 L18 34 L10 42 L26 46 L18 56 L36 52 L40 66 L44 52 L62 56 L54 46 L70 42 L62 34 L72 18 Z" />
          <polygon points="40,20 45,38 40,52 35,38" fill={secondary} />
        </g>
      );
    case 'glider-halo':
      return (
        <g>
          <ellipse cx="40" cy="22" rx="18" ry="6" fill="none" stroke={primary} strokeWidth="3.5" />
          <path d="M36 44 Q14 44 6 24 Q20 26 32 34 Z" fill={primary} stroke={secondary} strokeWidth="2" />
          <path d="M44 44 Q66 44 74 24 Q60 26 48 34 Z" fill={primary} stroke={secondary} strokeWidth="2" />
          <polygon points="40,30 45,42 40,58 35,42" fill="#fff" />
        </g>
      );
    case 'glider-monarch':
      return (
        <g>
          <polygon points="40,18 75,38 64,54 40,42 16,54 5,38" fill="#0f172a" stroke={primary} strokeWidth="2.8" strokeLinejoin="round" />
          <polyline points="10,39 40,21 70,39" fill="none" stroke={primary} strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M29 22 L33 12 L40 18 L47 12 L51 22 Z" fill={primary} stroke={secondary} strokeWidth="1.5" />
          <polygon points="40,28 45,38 40,50 35,38" fill="#fff" />
        </g>
      );
    case 'glider-dev':
      return (
        <g>
          <polygon points="40,14 74,36 62,50 40,38 18,50 6,36" fill={primary} opacity="0.32" stroke={primary} strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="40,14 74,36 40,58 6,36" fill="none" stroke={secondary} strokeWidth="2.2" strokeDasharray="5 3" />
          <rect x="33" y="29" width="14" height="14" rx="2" transform="rotate(45 40 36)" fill={secondary} stroke="#fff" strokeWidth="1.8" />
        </g>
      );
    case 'glider-champion':
      return (
        <g>
          <polygon points="40,14 76,38 60,52 40,40 20,52 4,38" fill={primary} stroke={secondary} strokeWidth="2.6" strokeLinejoin="round" />
          <polyline points="8,38 40,18 72,38" fill="none" stroke={secondary} strokeWidth="3" strokeLinejoin="round" />
          <polygon points="40,22 44,34 54,37 44,40 40,52 36,40 26,37 36,34" fill="#fff" />
        </g>
      );
    case 'glider-drift':
      return (
        <g strokeLinejoin="round">
          <path d="M40 42 L6 16 L18 34 L8 44 L26 48 L18 58 L36 52 L40 66 L44 52 L62 58 L54 48 L72 44 L62 34 L74 16 Z" fill="#1a0d0b" stroke={primary} strokeWidth="2.4" />
          <polygon points="40,22 45,38 40,54 35,38" fill={secondary} />
        </g>
      );
    case 'glider-seraph':
      return (
        <g>
          <ellipse cx="40" cy="20" rx="19" ry="5.5" fill="none" stroke={secondary} strokeWidth="3" />
          <path d="M36 44 Q12 42 4 20 Q20 26 32 34 Z" fill={primary} stroke={secondary} strokeWidth="2" />
          <path d="M44 44 Q68 42 76 20 Q60 26 48 34 Z" fill={primary} stroke={secondary} strokeWidth="2" />
          <polygon points="40,28 45,42 40,60 35,42" fill="#fff" />
        </g>
      );
    case 'glow-bar':
    default:
      return (
        <g>
          <ellipse cx="40" cy="48" rx="28" ry="11" fill={primary} opacity="0.45" />
          <rect x="14" y="34" width="52" height="10" rx="5" fill={primary} stroke="#fff" strokeWidth="1.5" />
          <ellipse cx="40" cy="48" rx="18" ry="5" fill={secondary} opacity="0.85" />
        </g>
      );
  }
};

export const CosmeticArt: React.FC<CosmeticArtProps> = ({
  kind,
  accessory,
  winEffect,
  size = 'md',
}) => {
  const rarity: CosmeticRarity =
    kind === 'accessory' ? accessory?.rarity ?? 'common' : winEffect?.rarity ?? 'common';
  const meta = RARITY_META[rarity];
  const dims =
    size === 'sm' ? 'h-12 w-12 rounded-xl' : size === 'lg' ? 'h-24 w-24 rounded-2xl' : 'h-16 w-16 rounded-2xl';

  // Showcase the generated Celestial Aura artwork for celestial/mythic aura slots!
  if (kind === 'accessory' && accessory?.slot === 'aura' && accessory.rarity === 'celestial') {
    return (
      <div
        className={`relative ${dims} shrink-0 overflow-hidden ring-2`}
        style={{
          backgroundColor: meta.bgHex,
          boxShadow: `0 0 18px ${meta.glowHex}`,
          borderColor: meta.colorHex,
        }}
      >
        <img
          src={SHOP_ART.auraCelestial}
          alt={accessory.name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex ${dims} shrink-0 items-center justify-center overflow-hidden ring-1 ring-white/25`}
      style={{
        background: `radial-gradient(circle at 50% 42%, ${meta.glowHex} 0%, rgba(15,23,42,0.92) 78%)`,
      }}
    >
      {kind === 'accessory' && accessory ? (
        <svg viewBox="0 0 80 80" className="h-[88%] w-[88%]">
          <ShapeVector
            shape={accessory.shape}
            primary={hexToCss(accessory.primaryColor)}
            secondary={hexToCss(accessory.secondaryColor)}
            accent={accessory.accentHex}
          />
        </svg>
      ) : winEffect ? (
        <svg viewBox="0 0 80 80" className="h-[90%] w-[90%]">
          {Array.from({ length: Math.min(4, Math.max(2, winEffect.ringCount)) }).map((_, i) => {
            const r = 12 + i * 7.5;
            const c = hexToCss(winEffect.colors[i % winEffect.colors.length]);
            return (
              <circle
                key={i}
                cx="40"
                cy="40"
                r={r}
                fill="none"
                stroke={c}
                strokeWidth={i === 0 ? 3.5 : 2.2}
                opacity={0.95 - i * 0.16}
                strokeDasharray={i % 2 === 1 ? '6 4' : undefined}
              />
            );
          })}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = 40 + Math.cos(rad) * 10;
            const y1 = 40 + Math.sin(rad) * 10;
            const x2 = 40 + Math.cos(rad) * 32;
            const y2 = 40 + Math.sin(rad) * 32;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={hexToCss(winEffect.colors[idx % winEffect.colors.length])}
                strokeWidth={idx % 2 === 0 ? 2.6 : 1.8}
                strokeLinecap="round"
              />
            );
          })}
          <circle cx="40" cy="40" r="6" fill="#fff" />
        </svg>
      ) : null}
    </div>
  );
};

interface DriverAvatarProps {
  character: DriverCharacterSpec;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const DriverAvatar: React.FC<DriverAvatarProps> = ({
  character,
  size = 'md',
  className = '',
}) => {
  const sizeClass =
    size === 'sm'
      ? 'h-12 w-12 rounded-xl'
      : size === 'lg'
        ? 'h-24 w-24 rounded-2xl'
        : size === 'xl'
          ? 'h-28 w-28 sm:h-32 sm:w-32 rounded-3xl'
          : 'h-16 w-16 rounded-2xl';
  const rMeta = RARITY_META[character.rarity];
  const gradId = `visor-${character.id}`;

  if (character.usesShowcaseArt) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden ring-2 ${sizeClass} ${className}`}
        style={{
          borderColor: rMeta.colorHex,
          boxShadow: `0 0 18px ${rMeta.glowHex}`,
        }}
      >
        <img
          src={SHOP_ART.driverShowcase}
          alt={character.name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex shrink-0 items-end justify-center overflow-hidden ring-2 ${sizeClass} ${className}`}
      style={{
        background: `radial-gradient(circle at 50% 35%, ${rMeta.glowHex}, #0f172a 78%)`,
        borderColor: rMeta.colorHex,
      }}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={character.visorStart} />
            <stop offset="100%" stopColor={character.visorEnd} />
          </linearGradient>
        </defs>

        {character.style === 'winged' && (
          <g fill={character.helmetAccent} opacity="0.95">
            <path d="M26 42 L10 22 L28 32 L30 48 Z" />
            <path d="M74 42 L90 22 L72 32 L70 48 Z" />
          </g>
        )}
        {character.style === 'crown' && (
          <g>
            <ellipse cx="50" cy="14" rx="22" ry="5" fill="none" stroke="#fde047" strokeWidth="2.5" opacity="0.9" />
            <path d="M34 26 L38 14 L45 22 L50 10 L55 22 L62 14 L66 26 Z" fill="#facc15" stroke="#fff7ed" strokeWidth="1.2" />
          </g>
        )}
        {character.style === 'aero' && (
          <g fill={character.helmetAccent}>
            <path d="M46 21 L50 8 L54 21 Z" />
          </g>
        )}

        <path
          d="M14 102 L22 76 Q32 68 50 68 Q68 68 78 76 L86 102 Z"
          fill={character.suitColor}
          stroke={character.trimColor}
          strokeWidth="2.5"
        />
        <path d="M36 69 L50 80 L64 69" fill="none" stroke={character.trimColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M24 84 L38 86 M76 84 L62 86" stroke={character.helmetAccent} strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />

        <rect x="38" y="61" width="24" height="10" rx="4" fill="#0f172a" stroke={character.trimColor} strokeWidth="1.8" />

        <path
          d="M27 50 Q26 22 50 20 Q74 22 73 50 Q71 64 50 68 Q29 64 27 50 Z"
          fill={character.helmetColor}
          stroke={character.helmetAccent}
          strokeWidth="2.2"
        />
        <path d="M46 20 L54 20 L53 34 L47 34 Z" fill={character.helmetAccent} opacity="0.92" />

        <path
          d="M32 41 Q50 35 68 41 L64 54 Q50 58 36 54 Z"
          fill={`url(#${gradId})`}
          stroke="#e2e8f0"
          strokeWidth="1.6"
        />
        <path d="M38 43 L49 41 L43 52 L37 51 Z" fill="#ffffff" opacity="0.48" />
        <path d="M43 60 L47 60 M53 60 L57 60" stroke={character.helmetAccent} strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
};
