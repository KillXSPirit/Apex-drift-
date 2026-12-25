import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { sanitizeSaveData } from './storage';
import {
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_CAMERA_SETTINGS,
  DEFAULT_CONTROL_LAYOUT,
  DEFAULT_DRIVING_SETTINGS,
  DEFAULT_ENVIRONMENT_SETTINGS,
  DEFAULT_GAMEPLAY_SETTINGS,
  DEFAULT_GRAPHICS_SETTINGS,
  DEFAULT_HAPTICS_SETTINGS,
  DEFAULT_OVERLAY_SETTINGS,
  SaveData,
} from './types';

export interface CloudFetchResult {
  exists: boolean;
  save: SaveData | null;
  updatedAtMs: number | null;
}

const COLLECTION = 'players';

function buildMutablePayload(user: User, rawSave: SaveData) {
  const s = sanitizeSaveData(rawSave);
  const cleanName = (user.displayName || 'Apex Driver').trim().slice(0, 64) || 'Apex Driver';
  const bestTimeMs =
    s.bestTime !== null && Number.isFinite(s.bestTime) && s.bestTime > 0
      ? Math.max(1, Math.min(36000000, Math.round(s.bestTime * 1000)))
      : 0;

  return {
    displayName: cleanName,
    coins: Math.max(0, Math.min(100000000, Math.floor(s.coins))),
    level: Math.max(1, Math.min(9999, Math.floor(s.level))),
    mapSeed: Math.max(1, Math.min(9999999, Math.floor(s.mapSeed))),
    equippedCarId: s.equippedCarId.slice(0, 40),
    unlockedCarIds: s.unlockedCarIds.slice(0, 32),
    equippedTitleId: s.equippedTitleId.slice(0, 40),
    unlockedTitleIds: s.unlockedTitleIds.slice(0, 32),
    selectedWorldId: s.selectedWorldId,
    bestTimeMs,
    bestDriftScore: Math.max(0, Math.min(100000000, Math.floor(s.bestDriftScore ?? 0))),
    ownedAccessoryIds: s.ownedAccessoryIds.slice(0, 160),
    ownedWinEffectIds: s.ownedWinEffectIds.slice(0, 64),
    equippedCosmetics: {
      roof: s.equippedCosmetics.roof ?? null,
      rear: s.equippedCosmetics.rear ?? null,
      aura: s.equippedCosmetics.aura ?? null,
      underglow: s.equippedCosmetics.underglow ?? null,
      glider: s.equippedCosmetics.glider ?? null,
      winEffect: s.equippedCosmetics.winEffect,
    },
    unlockedSpecialAbilities: s.unlockedSpecialAbilities.slice(0, 16),
    equippedSpecialAbility: s.equippedSpecialAbility,
    unlockedCharacterIds: s.unlockedCharacterIds.slice(0, 32),
    equippedCharacterId: s.equippedCharacterId.slice(0, 48),
    carCustomizations: s.carCustomizations ?? {},
    settings: {
      graphics: s.graphics ?? DEFAULT_GRAPHICS_SETTINGS,
      driving: s.driving ?? DEFAULT_DRIVING_SETTINGS,
      controlLayout: s.controlLayout ?? DEFAULT_CONTROL_LAYOUT,
      environment: s.environment ?? DEFAULT_ENVIRONMENT_SETTINGS,
      haptics: s.haptics ?? DEFAULT_HAPTICS_SETTINGS,
      audio: s.audio ?? DEFAULT_AUDIO_SETTINGS,
      camera: s.camera ?? DEFAULT_CAMERA_SETTINGS,
      gameplay: s.gameplay ?? DEFAULT_GAMEPLAY_SETTINGS,
      overlay: s.overlay ?? DEFAULT_OVERLAY_SETTINGS,
    },
    schemaVersion: 1,
  };
}

export function serializeCloudFingerprint(save: SaveData): string {
  const s = sanitizeSaveData(save);
  return JSON.stringify({
    coins: s.coins,
    level: s.level,
    mapSeed: s.mapSeed,
    equippedCarId: s.equippedCarId,
    unlockedCarIds: s.unlockedCarIds,
    equippedTitleId: s.equippedTitleId,
    unlockedTitleIds: s.unlockedTitleIds,
    selectedWorldId: s.selectedWorldId,
    bestTime: s.bestTime,
    bestDriftScore: s.bestDriftScore,
    ownedAccessoryIds: s.ownedAccessoryIds,
    ownedWinEffectIds: s.ownedWinEffectIds,
    equippedCosmetics: s.equippedCosmetics,
    unlockedSpecialAbilities: s.unlockedSpecialAbilities,
    equippedSpecialAbility: s.equippedSpecialAbility,
    unlockedCharacterIds: s.unlockedCharacterIds,
    equippedCharacterId: s.equippedCharacterId,
    carCustomizations: s.carCustomizations,
    graphics: s.graphics,
    driving: s.driving,
    controlLayout: s.controlLayout,
    environment: s.environment,
    haptics: s.haptics,
    audio: s.audio,
    camera: s.camera,
    gameplay: s.gameplay,
    overlay: s.overlay,
  });
}

export function subscribeCloudAuth(
  callback: (user: User | null) => void,
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

export async function fetchCloudSave(uid: string): Promise<CloudFetchResult> {
  const path = `${COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, COLLECTION, uid));
    if (!snap.exists()) {
      return { exists: false, save: null, updatedAtMs: null };
    }
    const raw = snap.data() as Record<string, unknown>;
    const settings = (raw.settings && typeof raw.settings === 'object'
      ? raw.settings
      : {}) as Record<string, unknown>;
    const bestTimeMs = typeof raw.bestTimeMs === 'number' ? raw.bestTimeMs : 0;
    const reconstructed = sanitizeSaveData({
      coins: raw.coins,
      level: raw.level,
      mapSeed: raw.mapSeed,
      equippedCarId: raw.equippedCarId,
      unlockedCarIds: raw.unlockedCarIds,
      equippedTitleId: raw.equippedTitleId,
      unlockedTitleIds: raw.unlockedTitleIds,
      selectedWorldId: raw.selectedWorldId,
      bestTime: bestTimeMs > 0 ? bestTimeMs / 1000 : null,
      bestDriftScore: raw.bestDriftScore,
      ownedAccessoryIds: raw.ownedAccessoryIds,
      ownedWinEffectIds: raw.ownedWinEffectIds,
      equippedCosmetics: raw.equippedCosmetics,
      unlockedSpecialAbilities: raw.unlockedSpecialAbilities,
      equippedSpecialAbility: raw.equippedSpecialAbility,
      unlockedCharacterIds: raw.unlockedCharacterIds,
      equippedCharacterId: raw.equippedCharacterId,
      carCustomizations: raw.carCustomizations,
      graphics: settings.graphics,
      driving: settings.driving,
      controlLayout: settings.controlLayout,
      environment: settings.environment,
      haptics: settings.haptics,
      audio: settings.audio,
      camera: settings.camera,
      gameplay: settings.gameplay,
      overlay: settings.overlay,
    });

    const ts = raw.updatedAt as { toMillis?: () => number } | undefined;
    const updatedAtMs = typeof ts?.toMillis === 'function' ? ts.toMillis() : null;
    return { exists: true, save: reconstructed, updatedAtMs };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function pushCloudSave(
  user: User,
  save: SaveData,
  docExists: boolean,
): Promise<void> {
  const path = `${COLLECTION}/${user.uid}`;
  const mutable = buildMutablePayload(user, save);
  const docRef = doc(db, COLLECTION, user.uid);

  if (!docExists) {
    try {
      await setDoc(docRef, {
        ...mutable,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return;
  }

  try {
    await updateDoc(docRef, {
      ...mutable,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
