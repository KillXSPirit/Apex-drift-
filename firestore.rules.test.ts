/**
 * Payload-First Security Test Vectors for Apex Drift (/players/{playerId}).
 * Covers the Dirty Dozen invariants documented in security_spec.md.
 */

export interface DirtyPayloadCase {
  id: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  targetPath: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

const VALID_BASE_SAVE: Record<string, unknown> = {
  ownerId: 'userA',
  displayName: 'ApexDriver',
  coins: 500,
  level: 3,
  mapSeed: 42,
  equippedCarId: 'street-tuner',
  unlockedCarIds: ['street-tuner', 'muscle-charger'],
  equippedTitleId: 'rookie',
  unlockedTitleIds: ['rookie'],
  selectedWorldId: 'sky-circuit',
  bestTimeMs: 41250,
  bestDriftScore: 2400,
  ownedAccessoryIds: [],
  ownedWinEffectIds: ['win-confetti-pop'],
  equippedCosmetics: {
    roof: null,
    rear: null,
    aura: null,
    underglow: null,
    winEffect: 'win-confetti-pop',
  },
  unlockedSpecialAbilities: [],
  equippedSpecialAbility: 'car',
  unlockedCharacterIds: ['apex-rookie'],
  equippedCharacterId: 'apex-rookie',
  carCustomizations: {},
  settings: {
    graphics: {},
    driving: {},
    controlLayout: {},
    environment: {},
    haptics: {},
    audio: {},
    camera: {},
    gameplay: {},
    overlay: {},
  },
  schemaVersion: 1,
  createdAt: 'REQUEST_TIME',
  updatedAt: 'REQUEST_TIME',
};

export const DIRTY_DOZEN_CASES: ReadonlyArray<DirtyPayloadCase> = [
  {
    id: '1_unauthenticated_read',
    operation: 'get',
    targetPath: '/players/userA',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '2_cross_user_read',
    operation: 'get',
    targetPath: '/players/userA',
    auth: { uid: 'userB', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '3_cross_user_write',
    operation: 'update',
    targetPath: '/players/userA',
    auth: { uid: 'userB', emailVerified: true },
    payload: { ...VALID_BASE_SAVE, ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '4_collection_list_scrape',
    operation: 'list',
    targetPath: '/players',
    auth: { uid: 'userA', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '5_unverified_email_write',
    operation: 'create',
    targetPath: '/players/userA',
    auth: { uid: 'userA', emailVerified: false },
    payload: VALID_BASE_SAVE,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '6_identity_spoof_owner_id',
    operation: 'create',
    targetPath: '/players/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ...VALID_BASE_SAVE, ownerId: 'victimUser' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '7_shadow_field_injection',
    operation: 'create',
    targetPath: '/players/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ...VALID_BASE_SAVE, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '8_path_id_poisoning',
    operation: 'create',
    targetPath: '/players/bad$id..123',
    auth: { uid: 'userA', emailVerified: true },
    payload: VALID_BASE_SAVE,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '9_oversized_string_exhaustion',
    operation: 'update',
    targetPath: '/players/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ...VALID_BASE_SAVE, equippedCarId: 'x'.repeat(256) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '10_invalid_array_element_type',
    operation: 'create',
    targetPath: '/players/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ...VALID_BASE_SAVE, unlockedCarIds: [12345] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '11_timestamp_forgery',
    operation: 'create',
    targetPath: '/players/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ...VALID_BASE_SAVE, updatedAt: '2026-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: '12_negative_coins_manipulation',
    operation: 'update',
    targetPath: '/players/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ...VALID_BASE_SAVE, coins: -999 },
    expected: 'PERMISSION_DENIED',
  },
];
