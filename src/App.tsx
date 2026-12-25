import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { BookOpen, Car, Check, Cloud, CloudOff, CloudRain, Coins, Flame, Home, Moon, Music, Play, RotateCcw, ShoppingBag, Shuffle, Skull, SlidersHorizontal, Sun, Sunset, Target, Volume2, VolumeX } from 'lucide-react';
import { AbilityButton, AbilityButtonHandle } from './components/AbilityButton';
import { CarDashboardBox, CarDashboardHandle } from './components/CarDashboardBox';
import { CloudSavePanel, CloudSyncStatus } from './components/CloudSavePanel';
import { ControlsLayoutEditor } from './components/ControlsLayoutEditor';
import { DriftScoreHandle, DriftScoreHud } from './components/DriftScoreHud';
import { GarageOverlay } from './components/GarageOverlay';
import { GraphicsSettingsModal } from './components/GraphicsSettingsModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PerformanceOverlay, PerformanceOverlayHandle } from './components/PerformanceOverlay';
import { PopupLayer, PopupLayerHandle } from './components/PopupLayer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShopModal } from './components/ShopModal';
import { SpeedLinesHandle, SpeedLinesOverlay } from './components/SpeedLinesOverlay';
import { SteeringWheelControl, SteeringWheelHandle } from './components/SteeringWheelControl';
import { TrackMinimap, TrackMinimapHandle } from './components/TrackMinimap';
import { TrickBookModal } from './components/TrickBookModal';
import { VictoryPodium } from './components/VictoryPodium';
import type { SettingsTab } from './components/GraphicsSettingsModal';
import { DEFAULT_CHARACTER_ID } from './game/characters';
import {
  fetchCloudSave,
  pushCloudSave,
  serializeCloudFingerprint,
  signInWithGoogle,
  signOutCloud,
  subscribeCloudAuth,
} from './game/cloudSave';
import {
  hasMeaningfulProgress,
  loadSaveData,
  mergeSaveData,
  subscribeSaveChanges,
} from './game/storage';
import {
  AccessorySlot,
  CosmeticRarity,
  DailyShopItem,
  DEFAULT_EQUIPPED_COSMETICS,
} from './game/cosmetics';
import { haptics } from './game/haptics';
import { HyperDriftEngine } from './game/HyperDriftEngine';
import {
  AudioSettings,
  CameraSettings,
  CarCustomization,
  CarId,
  CarUpgrades,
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
  GarageCameraPreset,
  getPlayerTitle,
  GraphicsSettings,
  HapticsSettings,
  HudSnapshot,
  OverlaySettings,
  PerfAssistantActionId,
  PerformanceSnapshot,
  PlayerTitleId,
  resolveEffectiveAbility,
  SaveData,
  SpecialAbilityId,
  TakedownPopup,
  TelemetryFrame,
  TimeOfDay,
  TOTAL_LAPS,
  WORLDS,
  WorldId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  worldId: 'sky-circuit',
  level: 1,
  levelThemeName: 'Sky Circuit',
  levelThemeAccent: '#38bdf8',
  trackStyleName: 'Sky Classic',
  equippedCarId: 'street-tuner',
  garageCarId: 'street-tuner',
  equippedTitleId: 'rookie',
  unlockedTitleIds: ['rookie'],
  totalCoins: 0,
  unlockedCarIds: ['street-tuner'],
  position: 6,
  totalCars: 6,
  lap: 1,
  totalLaps: TOTAL_LAPS,
  lapProgress: 0,
  overallProgress: 0,
  speedMph: 0,
  driftCharge: 0,
  driftCharged: false,
  isDrifting: false,
  boostActive: false,
  boostRemaining: 0,
  hyperSnapActive: false,
  driftCombo: 0,
  takedowns: 0,
  tricks: 0,
  raceCoins: 0,
  raceTime: 0,
  bestTime: null,
  bestDriftScore: 0,
  raceDriftScore: 0,
  muted: false,
  musicOn: true,
  graphics: { ...DEFAULT_GRAPHICS_SETTINGS },
  driving: { ...DEFAULT_DRIVING_SETTINGS },
  controlLayout: {
    wheel: { ...DEFAULT_CONTROL_LAYOUT.wheel },
    ability: { ...DEFAULT_CONTROL_LAYOUT.ability },
    brake: { ...DEFAULT_CONTROL_LAYOUT.brake },
    airGas: { ...DEFAULT_CONTROL_LAYOUT.airGas },
    dash: { ...DEFAULT_CONTROL_LAYOUT.dash },
  },
  environment: { ...DEFAULT_ENVIRONMENT_SETTINGS },
  haptics: { ...DEFAULT_HAPTICS_SETTINGS },
  audio: { ...DEFAULT_AUDIO_SETTINGS },
  camera: { ...DEFAULT_CAMERA_SETTINGS },
  gameplay: { ...DEFAULT_GAMEPLAY_SETTINGS },
  overlay: { ...DEFAULT_OVERLAY_SETTINGS },
  carCustomizations: {},
  garageCameraPreset: 'overview',
  garageZoom: 1,
  ownedAccessoryIds: [],
  ownedWinEffectIds: ['win-confetti-pop'],
  equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
  unlockedCharacterIds: [DEFAULT_CHARACTER_ID],
  equippedCharacterId: DEFAULT_CHARACTER_ID,
  unlockedSpecialAbilities: [],
  equippedSpecialAbility: 'car',
  podiumStandings: [],
  renderWidth: 0,
  renderHeight: 0,
  renderScalePct: 100,
  fps: 60,
  frameMs: 16.6,
  isPortrait: false,
  wipeoutReason: 'Slid off the sky cliff!',
  rewards: {
    podiumBonus: 0,
    trackCoins: 0,
    takedownCoins: 0,
    trickCoins: 0,
    bossBonus: 0,
    streakBonus: 0,
    totalEarned: 0,
  },
  isBossRace: false,
  bossName: '',
  bossPosition: 1,
  winStreak: 0,
  nearMissCount: 0,
  feverActive: false,
  feverCharge: 0,
  activeChallengeTitle: '',
  activeChallengeProgress: '',
  activeChallengeDone: false,
};

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${mins}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function formatCloudError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (typeof parsed?.error === 'string' && parsed.error) {
      if (parsed.error.includes('Quota exceeded')) {
        return 'Daily cloud sync quota reached. Your device save is safe.';
      }
      if (parsed.error.includes('insufficient permissions') || parsed.error.includes('PERMISSION_DENIED')) {
        return 'Cloud permission check failed. Please sign out and sign back in with Google.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error string
  }
  return raw;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HyperDriftEngine | null>(null);
  const wheelRef = useRef<SteeringWheelHandle | null>(null);
  const dashRef = useRef<CarDashboardHandle | null>(null);
  const abilityRef = useRef<AbilityButtonHandle | null>(null);
  const driftScoreRef = useRef<DriftScoreHandle | null>(null);
  const minimapRef = useRef<TrackMinimapHandle | null>(null);
  const speedLinesRef = useRef<SpeedLinesHandle | null>(null);
  const popupRef = useRef<PopupLayerHandle | null>(null);
  const perfOverlayRef = useRef<PerformanceOverlayHandle | null>(null);
  const latestPerfRef = useRef<PerformanceSnapshot | null>(null);
  const boostFlashRef = useRef<HTMLDivElement | null>(null);
  const boostFlashAnimRef = useRef<Animation | null>(null);
  const airGasBtnRef = useRef<HTMLButtonElement | null>(null);
  const brakeLabelRef = useRef<HTMLSpanElement | null>(null);
  const airUiCacheRef = useRef({ airborne: false, throttle: 0 });

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [trickBookOpen, setTrickBookOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('graphics');
  const [perfSnapForSettings, setPerfSnapForSettings] = useState<PerformanceSnapshot | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [controlEditorOpen, setControlEditorOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('signed-out');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [pendingConflict, setPendingConflict] = useState<{ cloudSave: SaveData } | null>(null);
  const [saveRevision, setSaveRevision] = useState(0);

  const cloudUserRef = useRef<User | null>(null);
  const cloudDocExistsRef = useRef(false);
  const lastCloudFingerprintRef = useRef<string>('');
  const pendingConflictRef = useRef<{ cloudSave: SaveData } | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<SaveData | null>(null);

  pendingConflictRef.current = pendingConflict;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const handleTelemetry = (t: TelemetryFrame) => {
      wheelRef.current?.updateTelemetry(t);
      dashRef.current?.updateTelemetry(t);
      abilityRef.current?.updateTelemetry(t);
      driftScoreRef.current?.updateTelemetry(t);
      speedLinesRef.current?.updateTelemetry(t);
      const inAir = t.airborne || t.skyFloating;
      const airCache = airUiCacheRef.current;
      if (inAir !== airCache.airborne || t.airThrottle !== airCache.throttle) {
        airCache.airborne = inAir;
        airCache.throttle = t.airThrottle;
        if (airGasBtnRef.current) {
          airGasBtnRef.current.style.opacity = inAir ? '1' : '0';
          airGasBtnRef.current.style.pointerEvents = inAir ? 'auto' : 'none';
          airGasBtnRef.current.style.transform = inAir
            ? t.airThrottle === 1
              ? 'scale(1.06)'
              : 'scale(1)'
            : 'scale(0.84) translateY(6px)';
        }
        if (brakeLabelRef.current) {
          brakeLabelRef.current.textContent = inAir ? 'DROP' : 'BRAKE';
        }
      }
      const eng = engineRef.current;
      if (eng) minimapRef.current?.draw(eng.getMinimapSnapshot());
    };

    const handlePopup = (popup: TakedownPopup) => {
      popupRef.current?.showPopup(popup);
    };

    // Pure GPU-composited radial vignette flash (zero offsetWidth reflow, zero box-shadow repaint!)
    const handleBoostBurst = (kind: 'boost' | 'snap' | 'trick' | 'fling' | 'blink' | 'hop' | 'ability') => {
      const flash = boostFlashRef.current;
      if (!flash) return;
      const edgeColor =
        kind === 'snap'
          ? 'rgba(168, 85, 247, 0.56)'
          : kind === 'fling'
            ? 'rgba(244, 114, 182, 0.58)'
            : kind === 'blink' || kind === 'ability'
              ? 'rgba(34, 211, 238, 0.54)'
              : kind === 'hop'
                ? 'rgba(74, 222, 128, 0.52)'
                : kind === 'trick'
                  ? 'rgba(250, 204, 21, 0.5)'
                  : 'rgba(56, 189, 248, 0.5)';
      flash.style.background = `radial-gradient(ellipse at center, transparent 52%, ${edgeColor} 100%)`;
      boostFlashAnimRef.current?.cancel();
      if (typeof flash.animate === 'function') {
        boostFlashAnimRef.current = flash.animate(
          [
            { opacity: 0.92, transform: 'scale(0.98)' },
            { opacity: 0, transform: 'scale(1.06)' },
          ],
          { duration: 360, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' },
        );
      }
    };

    const handlePerfSnapshot = (snap: PerformanceSnapshot) => {
      latestPerfRef.current = snap;
      perfOverlayRef.current?.updateTelemetry(snap);
    };

    const engine = new HyperDriftEngine(el, {
      onHudUpdate: setHud,
      onTelemetry: handleTelemetry,
      onPopup: handlePopup,
      onBoostBurst: handleBoostBurst,
      onPerfSnapshot: handlePerfSnapshot,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const pushSaveToCloudNow = useCallback(async (user: User, save: SaveData, force = false) => {
    const fp = serializeCloudFingerprint(save);
    if (!force && cloudDocExistsRef.current && fp === lastCloudFingerprintRef.current) {
      return;
    }
    setCloudStatus('syncing');
    setCloudError(null);
    try {
      await pushCloudSave(user, save, cloudDocExistsRef.current);
      cloudDocExistsRef.current = true;
      lastCloudFingerprintRef.current = fp;
      setLastSyncedAt(Date.now());
      setCloudStatus('synced');
    } catch (err) {
      setCloudStatus('error');
      setCloudError(formatCloudError(err, 'Failed to sync save to cloud.'));
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubAuth = subscribeCloudAuth(async (user) => {
      if (!active) return;
      cloudUserRef.current = user;
      setCloudUser(user);
      setAuthReady(true);

      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      pendingSaveRef.current = null;

      if (!user) {
        cloudDocExistsRef.current = false;
        lastCloudFingerprintRef.current = '';
        setPendingConflict(null);
        setCloudStatus('signed-out');
        setCloudError(null);
        return;
      }

      setCloudStatus('syncing');
      setCloudError(null);
      try {
        const res = await fetchCloudSave(user.uid);
        if (!active || cloudUserRef.current?.uid !== user.uid) return;

        const local = engineRef.current?.getSaveSnapshot() ?? loadSaveData();
        if (!res.exists || !res.save) {
          cloudDocExistsRef.current = false;
          await pushCloudSave(user, local, false);
          if (!active) return;
          cloudDocExistsRef.current = true;
          lastCloudFingerprintRef.current = serializeCloudFingerprint(local);
          setLastSyncedAt(Date.now());
          setCloudStatus('synced');
          return;
        }

        cloudDocExistsRef.current = true;
        const localFp = serializeCloudFingerprint(local);
        const cloudFp = serializeCloudFingerprint(res.save);

        if (localFp === cloudFp) {
          lastCloudFingerprintRef.current = cloudFp;
          setLastSyncedAt(res.updatedAtMs ?? Date.now());
          setCloudStatus('synced');
        } else if (!hasMeaningfulProgress(local)) {
          engineRef.current?.importSaveData(res.save, 'replace');
          lastCloudFingerprintRef.current = cloudFp;
          setSaveRevision((n) => n + 1);
          setLastSyncedAt(res.updatedAtMs ?? Date.now());
          setCloudStatus('synced');
        } else {
          setPendingConflict({ cloudSave: res.save });
          setLastSyncedAt(res.updatedAtMs ?? Date.now());
          setCloudStatus('synced');
          setSettingsInitialTab('save');
          setSettingsOpen(true);
        }
      } catch (err) {
        if (!active) return;
        setCloudStatus('error');
        setCloudError(formatCloudError(err, 'Unable to load cloud save.'));
      }
    });

    return () => {
      active = false;
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    const unsubSave = subscribeSaveChanges((nextSave) => {
      setSaveRevision((n) => n + 1);
      const user = cloudUserRef.current;
      if (!user || pendingConflictRef.current) return;

      const fp = serializeCloudFingerprint(nextSave);
      if (cloudDocExistsRef.current && fp === lastCloudFingerprintRef.current) return;

      pendingSaveRef.current = nextSave;
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        const toPush = pendingSaveRef.current;
        pendingSaveRef.current = null;
        if (toPush && cloudUserRef.current && !pendingConflictRef.current) {
          void pushSaveToCloudNow(cloudUserRef.current, toPush);
        }
      }, 2500);
    });

    const handleVisFlush = () => {
      if (!document.hidden) return;
      const toPush = pendingSaveRef.current;
      if (toPush && cloudUserRef.current && !pendingConflictRef.current) {
        if (syncTimerRef.current !== null) {
          window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
        }
        pendingSaveRef.current = null;
        void pushSaveToCloudNow(cloudUserRef.current, toPush);
      }
    };

    document.addEventListener('visibilitychange', handleVisFlush);
    return () => {
      unsubSave();
      document.removeEventListener('visibilitychange', handleVisFlush);
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [pushSaveToCloudNow]);

  const handleSteerChange = useCallback((value: number) => {
    engineRef.current?.setWheelSteering(value);
  }, []);

  const handleStart = () => engineRef.current?.startRace();
  const handleSelectWorld = (id: WorldId) => engineRef.current?.selectWorld(id);
  const handleReturnMenu = () => engineRef.current?.returnToMenu();
  const handleOpenGarage = () => engineRef.current?.openGarage();
  const handleCloseGarage = () => engineRef.current?.closeGarage();
  const handleSelectGarageCar = (id: CarId) => engineRef.current?.selectGarageCar(id);
  const handleBuyOrEquip = (id: CarId) => engineRef.current?.buyOrEquipCar(id);
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleToggleMusic = () => engineRef.current?.toggleMusic();
  const handleGraphicsChange = (patch: Partial<GraphicsSettings>) => engineRef.current?.setGraphicsSettings(patch);
  const handleDrivingChange = (patch: Partial<DrivingSettings>) => engineRef.current?.setDrivingSettings(patch);
  const handleControlLayoutChange = (layout: ControlLayoutSettings) => engineRef.current?.setControlLayout(layout);
  const handleResetControlLayout = () => engineRef.current?.resetControlLayout();
  const handleHapticsChange = (patch: Partial<HapticsSettings>) => engineRef.current?.setHapticsSettings(patch);
  const handleAudioChange = (patch: Partial<AudioSettings>) => engineRef.current?.setAudioSettings(patch);
  const handleCameraChange = (patch: Partial<CameraSettings>) => engineRef.current?.setCameraSettings(patch);
  const handleGameplayChange = (patch: Partial<GameplaySettings>) => engineRef.current?.setGameplaySettings(patch);
  const handleOverlayChange = useCallback((patch: Partial<OverlaySettings>) => {
    engineRef.current?.setOverlaySettings(patch);
  }, []);
  const handleResetOverlayPosition = () => engineRef.current?.resetOverlayPosition();
  const handleApplyPerfAction = useCallback((actionId: PerfAssistantActionId) => {
    haptics.trigger('tap');
    engineRef.current?.applyPerfAssistantAction(actionId);
    if (latestPerfRef.current) setPerfSnapForSettings(latestPerfRef.current);
  }, []);
  const openSettingsModal = useCallback((tab: SettingsTab = 'graphics') => {
    setSettingsInitialTab(tab);
    setPerfSnapForSettings(latestPerfRef.current);
    setSettingsOpen(true);
  }, []);

  const handleCloudSignIn = useCallback(async () => {
    setCloudError(null);
    setCloudStatus('syncing');
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string } | undefined)?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setCloudStatus(cloudUserRef.current ? 'synced' : 'signed-out');
        return;
      }
      setCloudStatus('error');
      setCloudError(err instanceof Error ? err.message : 'Google Sign-In could not complete.');
    }
  }, []);

  const handleCloudSignOut = useCallback(async () => {
    setCloudError(null);
    await signOutCloud();
  }, []);

  const handleCloudSyncNow = useCallback(() => {
    const user = cloudUserRef.current;
    if (!user) return;
    const snap = engineRef.current?.getSaveSnapshot() ?? loadSaveData();
    void pushSaveToCloudNow(user, snap, true);
  }, [pushSaveToCloudNow]);

  const handleResolveCloudConflict = useCallback(
    (choice: 'merge' | 'cloud' | 'local') => {
      const conflict = pendingConflictRef.current;
      const user = cloudUserRef.current;
      if (!conflict) return;

      const local = engineRef.current?.getSaveSnapshot() ?? loadSaveData();
      let resolved: SaveData;
      if (choice === 'merge') {
        resolved = mergeSaveData(local, conflict.cloudSave, 'richer');
        engineRef.current?.importSaveData(resolved, 'replace');
      } else if (choice === 'cloud') {
        resolved = conflict.cloudSave;
        engineRef.current?.importSaveData(resolved, 'replace');
      } else {
        resolved = local;
      }

      setPendingConflict(null);
      setSaveRevision((n) => n + 1);
      if (user) {
        void pushSaveToCloudNow(user, resolved, choice !== 'cloud');
      }
    },
    [pushSaveToCloudNow],
  );

  const handleImportSave = useCallback(
    (incoming: SaveData, mode: 'merge' | 'replace') => {
      const next = engineRef.current?.importSaveData(incoming, mode) ?? incoming;
      setSaveRevision((n) => n + 1);
      if (cloudUserRef.current && !pendingConflictRef.current) {
        void pushSaveToCloudNow(cloudUserRef.current, next, true);
      }
    },
    [pushSaveToCloudNow],
  );
  const handleBuyDailyItem = (item: DailyShopItem) =>
    engineRef.current?.buyDailyShopItem(item) ?? { ok: false, message: 'Still loading.' };
  const handleOpenAccCrate = () =>
    engineRef.current?.openAccessoryCrate() ?? { ok: false, message: 'Still loading.' };
  const handleOpenWinCrate = () =>
    engineRef.current?.openWinEffectCrate() ?? { ok: false, message: 'Still loading.' };
  const handleEquipAccessory = (slot: AccessorySlot, id: string | null) =>
    engineRef.current?.equipAccessory(slot, id);
  const handleEquipWinEffect = (id: string) => engineRef.current?.equipWinEffect(id);
  const handlePreviewWinEffect = (id: string) => engineRef.current?.previewWinEffect(id);
  const handleBuyCharacter = (id: string) =>
    engineRef.current?.buyCharacter(id) ?? { ok: false, message: 'Still loading.' };
  const handleEquipCharacter = (id: string) => engineRef.current?.equipCharacter(id);
  const handleCrateOpen = useCallback(() => engineRef.current?.playCrateOpen(), []);
  const handleCrateTick = useCallback((pitch: number) => engineRef.current?.playCrateTick(pitch), []);
  const handleRarityReveal = useCallback(
    (rarity: CosmeticRarity) => engineRef.current?.playRarityReveal(rarity),
    [],
  );
  const handleEnvironmentChange = (patch: Partial<EnvironmentSettings>) =>
    engineRef.current?.setEnvironment(patch);
  const handleCycleTimeOfDay = () => {
    const order: TimeOfDay[] = ['day', 'sunset', 'night'];
    const idx = order.indexOf(hud.environment.timeOfDay);
    engineRef.current?.setEnvironment({ timeOfDay: order[(idx + 1) % order.length] });
  };
  const handleToggleRain = () =>
    engineRef.current?.setEnvironment({
      weather: hud.environment.weather === 'rain' ? 'clear' : 'rain',
    });
  const handleCameraPreset = (preset: GarageCameraPreset) =>
    engineRef.current?.setGarageCameraPreset(preset);
  const handleCustomizeCar = (carId: CarId, patch: Partial<Omit<CarCustomization, 'upgrades'>>) =>
    engineRef.current?.setCarCustomization(carId, patch);
  const handleBuyUpgrade = (carId: CarId, key: keyof CarUpgrades) =>
    engineRef.current?.buyCarUpgrade(carId, key) ?? { ok: false, message: 'Still loading.' };
  const handleHandbrake = useCallback((active: boolean) => {
    engineRef.current?.setHandbrake(active);
  }, []);

  const handleAirGas = useCallback((active: boolean) => {
    engineRef.current?.setAirGas(active);
  }, []);
  const handleBuySecretAbility = () =>
    engineRef.current?.buySecretAbility() ?? { ok: false, message: 'Still loading.' };
  const handleEquipSpecialAbility = (id: SpecialAbilityId) =>
    engineRef.current?.equipSpecialAbility(id);
  const handleRedeemCode = (code: string) =>
    engineRef.current?.redeemTitleCode(code) ?? { ok: false, message: 'Engine still loading.' };
  const handleEquipTitle = (id: PlayerTitleId) => engineRef.current?.equipTitle(id);
  const handleRollNewMap = () => engineRef.current?.rollNewMap();
  const handleActivateAbility = useCallback(() => {
    engineRef.current?.triggerAbility();
  }, []);

  const effectiveAbility = resolveEffectiveAbility(hud.equippedCarId, hud.equippedSpecialAbility);
  const titleSpec = getPlayerTitle(hud.equippedTitleId);

  return (
    <div className="fixed inset-0 h-full w-full overflow-hidden bg-slate-950 select-none">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full overflow-hidden" />

      {/* Customizable Zero-Re-Render Performance Telemetry Overlay */}
      <PerformanceOverlay
        ref={perfOverlayRef}
        settings={hud.overlay}
        fallbackFps={hud.fps}
        fallbackFrameMs={hud.frameMs}
        fpsTarget={hud.graphics.fpsTarget}
        quality={hud.graphics.quality}
        renderWidth={hud.renderWidth}
        renderHeight={hud.renderHeight}
        renderScalePct={hud.renderScalePct}
        onOverlayChange={handleOverlayChange}
        onApplyAction={handleApplyPerfAction}
        onOpenPerfSettings={() => openSettingsModal('performance')}
      />

      {/* GPU-composited edge glow burst for Boost / Ability / Tricks / Glitches */}
      <div
        ref={boostFlashRef}
        className="pointer-events-none fixed inset-0 z-10 opacity-0 will-change-transform"
      />

      {/* Pure GPU-composited high-speed radial rush lines */}
      {hud.phase === 'racing' && <SpeedLinesOverlay ref={speedLinesRef} />}

      {/* Zero-re-render Stunt / Takedown / Ability Popups */}
      <PopupLayer ref={popupRef} />

      {/* Zero-re-render Live Drift Score, Multiplier & Personal Best HUD */}
      {hud.phase === 'racing' && !controlEditorOpen && <DriftScoreHud ref={driftScoreRef} />}

      {/* Zero-re-render Live Glowing Track Radar Minimap */}
      {hud.phase === 'racing' && !controlEditorOpen && <TrackMinimap ref={minimapRef} />}

      {/* Active Race Top HUD */}
      {hud.phase === 'racing' && (
        <div className="safe-top safe-x pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-1.5 sm:gap-2.5">
          {/* Position Readout */}
          <div className="flex shrink-0 items-baseline gap-0.5 rounded-xl bg-slate-950/75 px-2.5 py-1.5 text-white ring-1 ring-white/15 sm:gap-1 sm:rounded-2xl sm:px-3.5 sm:py-2">
            <span className="font-display tabular-nums text-xl font-extrabold leading-none text-amber-300 sm:text-3xl">
              {ordinal(hud.position)}
            </span>
            <span className="hidden font-display tabular-nums text-xs font-bold text-slate-300 sm:inline sm:text-sm">
              / {hud.totalCars}
            </span>
          </div>

          {/* Level + Lap Progress Bar */}
          <div className="flex min-w-0 flex-1 max-w-[320px] flex-col gap-1 rounded-xl bg-slate-950/72 px-2.5 py-1.5 ring-1 ring-white/15 sm:rounded-2xl sm:px-3.5 sm:py-2">
            <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold tracking-wide text-white sm:gap-2 sm:text-[11px]">
              <span className="font-display whitespace-nowrap" style={{ color: hud.levelThemeAccent }}>
                Lv.{hud.level}
              </span>
              <span className="whitespace-nowrap">
                L{hud.lap}/{hud.totalLaps}
              </span>
              <span className="inline-flex items-center gap-0.5 font-display tabular-nums text-amber-300 whitespace-nowrap sm:gap-1">
                <Coins className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                {hud.totalCoins}
              </span>
              <span className="font-display tabular-nums text-sky-300 whitespace-nowrap">
                {formatTime(hud.raceTime)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/18 sm:h-2">
              <div
                className="h-full rounded-full bg-sky-400 transition-[width] duration-75"
                style={{ width: `${Math.round(hud.overallProgress * 100)}%` }}
              />
            </div>
          </div>

          {/* Tricks, Settings, Music, Home & Mute Buttons */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setTrickBookOpen(true)}
              aria-label="Open trick book"
              className="hidden h-9 w-9 items-center justify-center rounded-xl bg-slate-950/75 text-amber-300 ring-1 ring-amber-400/35 transition hover:bg-slate-900 active:scale-95 sm:flex sm:h-11 sm:w-11 sm:rounded-2xl"
            >
              <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={() => openSettingsModal('graphics')}
              aria-label="Graphics, assists and titles settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950/75 text-sky-300 ring-1 ring-sky-400/35 transition hover:bg-slate-900 active:scale-95 sm:h-11 sm:w-11 sm:rounded-2xl"
            >
              <SlidersHorizontal className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={handleToggleMusic}
              aria-label={hud.musicOn ? 'Pause piano music' : 'Play piano music'}
              className={`hidden h-9 w-9 items-center justify-center rounded-xl ring-1 transition active:scale-95 sm:flex sm:h-11 sm:w-11 sm:rounded-2xl ${
                hud.musicOn
                  ? 'bg-slate-950/75 text-sky-300 ring-sky-400/35 hover:bg-slate-900'
                  : 'bg-slate-950/55 text-slate-500 ring-white/10 hover:bg-slate-900'
              }`}
            >
              <Music className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={handleReturnMenu}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950/75 text-white ring-1 ring-white/15 transition hover:bg-slate-900 active:scale-95 sm:h-11 sm:w-11 sm:rounded-2xl"
            >
              <Home className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950/75 text-white ring-1 ring-white/15 transition hover:bg-slate-900 active:scale-95 sm:h-11 sm:w-11 sm:rounded-2xl"
            >
              {hud.muted ? <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" /> : <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />}
            </button>
          </div>
        </div>
      )}

      {/* Compact Boss Duel / Fever Overdrive / Live Bounty Status Row */}
      {hud.phase === 'racing' && !controlEditorOpen && (
        <div className="safe-top safe-x pointer-events-none fixed inset-x-0 top-11 z-20 flex flex-wrap items-center justify-center gap-1.5 pt-1 sm:top-14 sm:gap-2">
          {hud.isBossRace && (
            <div className="flex items-center gap-1.5 rounded-xl bg-rose-950/88 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-rose-100 ring-1 ring-rose-400/65 shadow-lg sm:text-[11px]">
              <Skull className="h-3.5 w-3.5 text-rose-300" />
              <span className="font-display text-amber-300">{hud.bossName || 'APEX BOSS'}</span>
              <span className="text-white/40">·</span>
              <span className={hud.bossPosition <= hud.position ? 'text-rose-300' : 'text-emerald-300'}>
                {hud.bossPosition <= hud.position ? `P${hud.bossPosition} AHEAD` : 'BEHIND'}
              </span>
              <span className="hidden text-white/40 sm:inline">·</span>
              <span className="hidden text-amber-200 sm:inline">3 LAPS</span>
            </div>
          )}

          <div
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[10px] font-extrabold tracking-wider ring-1 shadow-md sm:text-[11px] ${
              hud.feverActive
                ? 'bg-amber-500/28 text-amber-200 ring-amber-300/80'
                : 'bg-slate-950/76 text-slate-200 ring-white/15'
            }`}
          >
            <Flame className={`h-3.5 w-3.5 ${hud.feverActive ? 'text-amber-300' : 'text-orange-400'}`} />
            <span className="font-display">{hud.feverActive ? 'FEVER 1.5×' : 'FEVER'}</span>
            <div className="h-1.5 w-12 overflow-hidden rounded-full bg-white/15 sm:w-16">
              <div
                className={`h-full rounded-full transition-[width] duration-100 ${
                  hud.feverActive ? 'bg-amber-300' : 'bg-gradient-to-r from-orange-400 to-amber-300'
                }`}
                style={{ width: `${hud.feverActive ? 100 : Math.round(hud.feverCharge * 100)}%` }}
              />
            </div>
          </div>

          {hud.activeChallengeTitle && (
            <div
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[10px] font-extrabold tracking-wide ring-1 shadow-md sm:text-[11px] ${
                hud.activeChallengeDone
                  ? 'bg-emerald-500/25 text-emerald-200 ring-emerald-400/60'
                  : 'bg-slate-950/76 text-sky-100 ring-sky-400/25'
              }`}
            >
              <Target className={`h-3.5 w-3.5 ${hud.activeChallengeDone ? 'text-emerald-300' : 'text-sky-300'}`} />
              <span>{hud.activeChallengeTitle}</span>
              <span className="font-display tabular-nums text-amber-300">
                {hud.activeChallengeDone ? 'DONE +75' : hud.activeChallengeProgress}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Active Race Side-by-Side Interactive Steering Wheel + Brake/Ability + Custom Car MPH Dashboard */}
      {hud.phase === 'racing' && !controlEditorOpen && (
        <div className="safe-bottom safe-x pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-center gap-2 pb-1 sm:gap-4 sm:pb-2">
          <div
            style={{
              transform: `translate3d(${hud.controlLayout.wheel.offsetX}px, ${hud.controlLayout.wheel.offsetY}px, 0) scale(${hud.controlLayout.wheel.scale})`,
              transformOrigin: 'bottom left',
            }}
          >
            <SteeringWheelControl
              ref={wheelRef}
              carId={hud.equippedCarId}
              sensitivity={hud.driving.sensitivity}
              autoCenter={hud.driving.autoCenter}
              onSteerChange={handleSteerChange}
            />
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <div
              style={{
                transform: `translate3d(${hud.controlLayout.airGas.offsetX}px, ${hud.controlLayout.airGas.offsetY}px, 0) scale(${hud.controlLayout.airGas.scale})`,
                transformOrigin: 'bottom center',
              }}
            >
              <button
                ref={airGasBtnRef}
                type="button"
                onPointerDown={() => handleAirGas(true)}
                onPointerUp={() => handleAirGas(false)}
                onPointerCancel={() => handleAirGas(false)}
                onPointerLeave={() => handleAirGas(false)}
                aria-label="Air Speed Surge"
                style={{
                  opacity: 0,
                  pointerEvents: 'none',
                  transform: 'scale(0.84) translateY(6px)',
                }}
                className="flex min-h-[28px] w-[66px] items-center justify-center rounded-xl bg-cyan-400/92 px-3 font-display text-[10px] font-extrabold tracking-widest text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.58)] transition duration-150 active:bg-cyan-300 sm:w-[76px]"
              >
                AIR +
              </button>
            </div>
            <button
              type="button"
              onPointerDown={() => handleHandbrake(true)}
              onPointerUp={() => handleHandbrake(false)}
              onPointerCancel={() => handleHandbrake(false)}
              onPointerLeave={() => handleHandbrake(false)}
              aria-label="Handbrake or Air Drop"
              style={{
                transform: `translate3d(${hud.controlLayout.brake.offsetX}px, ${hud.controlLayout.brake.offsetY}px, 0) scale(${hud.controlLayout.brake.scale})`,
                transformOrigin: 'bottom center',
              }}
              className="pointer-events-auto flex min-h-[30px] w-[66px] items-center justify-center rounded-xl bg-rose-500/82 px-3 font-display text-[10px] font-extrabold tracking-widest text-white shadow-lg transition active:bg-rose-400 sm:w-[76px]"
            >
              <span ref={brakeLabelRef}>BRAKE</span>
            </button>
            <div
              style={{
                transform: `translate3d(${hud.controlLayout.ability.offsetX}px, ${hud.controlLayout.ability.offsetY}px, 0) scale(${hud.controlLayout.ability.scale})`,
                transformOrigin: 'bottom center',
              }}
            >
              <AbilityButton
                ref={abilityRef}
                ability={effectiveAbility}
                onActivate={handleActivateAbility}
              />
            </div>
          </div>
          <div
            className="relative h-[96px] w-[158px] shrink-0 sm:h-[136px] sm:w-[232px]"
            style={{
              transform: `translate3d(${hud.controlLayout.dash.offsetX}px, ${hud.controlLayout.dash.offsetY}px, 0) scale(${hud.controlLayout.dash.scale})`,
              transformOrigin: 'bottom right',
            }}
          >
            <div className="absolute bottom-0 right-0 origin-bottom-right scale-[0.76] sm:scale-100">
              <CarDashboardBox ref={dashRef} carId={hud.equippedCarId} />
            </div>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {hud.phase === 'title' && (
        <div className="safe-top safe-bottom safe-x pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between py-4 sm:py-6">
          {/* Top Bar: Level + Coins left, New Map + Settings + Music + Mute right */}
          <div className="flex w-full items-center justify-between gap-1.5 sm:gap-2.5">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="flex items-center rounded-xl bg-slate-950/78 px-2.5 py-1.5 ring-1 ring-sky-400/35 sm:rounded-2xl sm:px-3.5 sm:py-2">
                <span className="font-display tabular-nums text-xs font-extrabold leading-none text-sky-300 sm:text-sm">
                  LV.{hud.level}
                </span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/78 px-2.5 py-1.5 text-amber-300 ring-1 ring-amber-400/35 sm:gap-2 sm:rounded-2xl sm:px-3.5 sm:py-2">
                <Coins className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="font-display tabular-nums text-sm font-extrabold leading-none sm:text-base">
                  {hud.totalCoins.toLocaleString()}
                </span>
              </div>
              {hud.winStreak >= 2 && (
                <div className="flex items-center gap-1 rounded-xl bg-orange-500/22 px-2 py-1.5 text-amber-200 ring-1 ring-amber-400/45 sm:rounded-2xl sm:px-3 sm:py-2">
                  <Flame className="h-3.5 w-3.5 text-orange-300" />
                  <span className="font-display tabular-nums text-xs font-extrabold leading-none sm:text-sm">
                    {hud.winStreak}
                  </span>
                </div>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => openSettingsModal('save')}
                aria-label="Cloud Save and Backup"
                title={cloudUser ? `Synced: ${cloudUser.email ?? 'Cloud'}` : 'Cloud Save & Backup'}
                className={`flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-extrabold tracking-wide ring-1 transition hover:bg-slate-800 active:scale-95 sm:h-11 sm:px-3 sm:text-xs ${
                  pendingConflict
                    ? 'bg-amber-500/20 text-amber-300 ring-amber-400/50'
                    : cloudUser
                      ? 'bg-emerald-500/18 text-emerald-300 ring-emerald-400/40'
                      : 'bg-slate-900/80 text-slate-200 ring-white/20'
                }`}
              >
                {cloudUser ? <Cloud className="h-4 w-4" /> : <CloudOff className="h-4 w-4 text-slate-400" />}
                <span className="hidden font-display sm:inline">
                  {pendingConflict ? 'MERGE' : cloudUser ? 'SAVED' : 'SAVE'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCycleTimeOfDay}
                aria-label="Cycle time of day"
                title={`Time: ${hud.environment.timeOfDay}`}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/80 text-amber-300 ring-1 ring-amber-400/35 transition hover:bg-slate-800 active:scale-95 sm:h-11 sm:w-11"
              >
                {hud.environment.timeOfDay === 'night' ? (
                  <Moon className="h-4 w-4 text-indigo-300 sm:h-5 sm:w-5" />
                ) : hud.environment.timeOfDay === 'sunset' ? (
                  <Sunset className="h-4 w-4 text-amber-300 sm:h-5 sm:w-5" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-300 sm:h-5 sm:w-5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleToggleRain}
                aria-label="Toggle rain weather"
                title={`Weather: ${hud.environment.weather}`}
                className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 transition active:scale-95 sm:h-11 sm:w-11 ${
                  hud.environment.weather === 'rain'
                    ? 'bg-cyan-500/25 text-cyan-200 ring-cyan-300/60'
                    : 'bg-slate-900/80 text-slate-400 ring-white/15 hover:bg-slate-800'
                }`}
              >
                <CloudRain className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button
                type="button"
                onClick={handleRollNewMap}
                aria-label="Generate new track layout"
                title="Generate new track"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/80 text-emerald-300 ring-1 ring-emerald-400/35 transition hover:bg-slate-800 active:scale-95 sm:h-11 sm:w-11"
              >
                <Shuffle className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button
                type="button"
                onClick={() => openSettingsModal('graphics')}
                aria-label="Settings, assists and titles"
                className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-900/80 px-2.5 text-[11px] font-extrabold tracking-wide text-sky-300 ring-1 ring-sky-400/35 transition hover:bg-slate-800 active:scale-95 sm:h-11 sm:px-3 sm:text-xs"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span className="hidden font-display sm:inline">
                  {hud.graphics.quality.toUpperCase()} · {hud.graphics.fpsTarget}
                </span>
              </button>
              <button
                type="button"
                onClick={handleToggleMusic}
                aria-label={hud.musicOn ? 'Pause piano music' : 'Play piano music'}
                className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 transition active:scale-95 sm:h-11 sm:w-11 ${
                  hud.musicOn
                    ? 'bg-slate-900/80 text-sky-300 ring-sky-400/35 hover:bg-slate-800'
                    : 'bg-slate-900/60 text-slate-500 ring-white/10 hover:bg-slate-800'
                }`}
              >
                <Music className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/80 text-white ring-1 ring-white/20 transition hover:bg-slate-800 active:scale-95 sm:h-11 sm:w-11"
              >
                {hud.muted ? <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" /> : <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />}
              </button>
            </div>
          </div>

          {/* Title Lockup + Player Title Badge */}
          <div className="flex flex-col items-center text-center">
            <span
              className="mb-2 inline-flex items-center rounded-xl border px-3 py-1 font-display text-[11px] font-extrabold tracking-[0.16em] shadow-lg"
              style={{ color: titleSpec.colorHex, backgroundColor: titleSpec.bgHex, borderColor: titleSpec.borderHex }}
            >
              {titleSpec.label}
            </span>
            <h1
              className="font-display text-5xl font-extrabold tracking-tight text-white sm:text-7xl"
              style={{ textShadow: '0 6px 26px rgba(15, 23, 42, 0.5)', textWrap: 'balance' }}
            >
              Apex <span className="text-amber-300">Drift</span>
            </h1>
            <p
              className="mt-2 flex flex-wrap items-center justify-center gap-1.5 px-2 text-xs font-semibold text-white/95 sm:text-base"
              style={{ textShadow: '0 2px 12px rgba(15, 23, 42, 0.65)' }}
            >
              <span>Lv.{hud.level} · {hud.levelThemeName} · {hud.trackStyleName}</span>
              {hud.level >= 5 && hud.level % 5 === 0 && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-rose-600/90 px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-white ring-1 ring-amber-300/70 shadow">
                  <Skull className="h-3 w-3 text-amber-300" />
                  BOSS · 3 LAPS
                </span>
              )}
            </p>
          </div>

          {/* World Picker + PLAY + GARAGE Menu */}
          <div className="pointer-events-auto flex w-full max-w-md flex-col items-center gap-3">
            {/* 2-World Selector Cards */}
            <div className="grid w-full grid-cols-2 gap-2.5">
              {WORLDS.map((w) => {
                const selected = hud.worldId === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => handleSelectWorld(w.id)}
                    className={`relative flex min-h-[68px] flex-col items-start justify-end overflow-hidden rounded-2xl p-3 text-left transition active:scale-[0.97] ${
                      selected
                        ? 'ring-2 ring-white shadow-xl'
                        : 'opacity-85 ring-1 ring-white/25 hover:opacity-100'
                    }`}
                    style={{ background: w.bgGradient }}
                  >
                    {selected && (
                      <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-slate-950 shadow">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    )}
                    <span
                      className="font-display text-sm font-extrabold tracking-wide text-white"
                      style={{ textShadow: '0 2px 8px rgba(15,23,42,0.7)' }}
                    >
                      {w.name}
                    </span>
                    <span
                      className="text-[10px] font-semibold text-white/95"
                      style={{ textShadow: '0 1px 6px rgba(15,23,42,0.7)' }}
                    >
                      {w.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex w-full items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  haptics.trigger('tap');
                  handleStart();
                }}
                className="flex min-h-[58px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 px-5 py-3.5 font-display text-xl font-extrabold tracking-wider text-white shadow-[0_6px_0_rgba(159,18,57,0.9),0_12px_28px_rgba(244,63,94,0.35)] ring-1 ring-white/35 transition hover:brightness-110 active:scale-[0.97]"
              >
                <Play className="h-6 w-6 fill-current" />
                PLAY
              </button>
              <button
                type="button"
                onClick={handleOpenGarage}
                className="flex min-h-[58px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-950/84 px-3.5 py-3.5 font-display text-sm font-extrabold tracking-wider text-white shadow-xl ring-1 ring-white/25 transition hover:bg-slate-900 active:scale-[0.97]"
              >
                <Car className="h-5 w-5 text-amber-300" />
                <span className="hidden sm:inline">CARS</span>
              </button>
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex min-h-[58px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-950/84 px-3.5 py-3.5 font-display text-sm font-extrabold tracking-wider text-purple-300 shadow-xl ring-1 ring-purple-400/40 transition hover:bg-slate-900 active:scale-[0.97]"
              >
                <ShoppingBag className="h-5 w-5" />
                <span className="hidden sm:inline">SHOP</span>
              </button>
              <button
                type="button"
                onClick={() => setTrickBookOpen(true)}
                className="flex min-h-[58px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-950/84 px-3.5 py-3.5 font-display text-sm font-extrabold tracking-wider text-amber-300 shadow-xl ring-1 ring-amber-400/35 transition hover:bg-slate-900 active:scale-[0.97]"
              >
                <BookOpen className="h-5 w-5" />
                <span className="hidden sm:inline">TRICKS</span>
              </button>
            </div>
            <div
              className="text-xs font-semibold tracking-wide text-white/90"
              style={{ textShadow: '0 2px 8px rgba(15, 23, 42, 0.7)' }}
            >
              15 cars · Boss every 5 Lv. · Boost pads &amp; Air rings
              {hud.bestTime !== null ? ` · Best ${formatTime(hud.bestTime)}` : ''}
              {hud.bestDriftScore > 0 ? ` · Best Drift ${hud.bestDriftScore.toLocaleString()}` : ''}
            </div>
          </div>
        </div>
      )}

      {/* 3D Garage Turntable Overlay */}
      {hud.phase === 'garage' && (
        <GarageOverlay
          selectedCarId={hud.garageCarId}
          equippedCarId={hud.equippedCarId}
          equippedTitleId={hud.equippedTitleId}
          unlockedCarIds={hud.unlockedCarIds}
          totalCoins={hud.totalCoins}
          playerLevel={hud.level}
          carCustomizations={hud.carCustomizations}
          cameraPreset={hud.garageCameraPreset}
          garageZoom={hud.garageZoom}
          onSelectCar={handleSelectGarageCar}
          onBuyOrEquip={handleBuyOrEquip}
          onCameraPreset={handleCameraPreset}
          onAdjustZoom={(delta) => engineRef.current?.adjustGarageZoom(delta)}
          onCustomizeCar={handleCustomizeCar}
          onBuyUpgrade={handleBuyUpgrade}
          onOpenTricks={() => setTrickBookOpen(true)}
          onClose={handleCloseGarage}
        />
      )}

      {/* Victory Podium Stage (shows Driver Character, Standings, Accessories & live Win FX!) */}
      {hud.phase === 'victory' && (
        <VictoryPodium
          levelCleared={Math.max(1, hud.level - 1)}
          nextLevel={hud.level}
          position={hud.position}
          raceTime={hud.raceTime}
          takedowns={hud.takedowns}
          tricks={hud.tricks}
          rewards={hud.rewards}
          titleSpec={titleSpec}
          equippedCharacterId={hud.equippedCharacterId}
          equippedCosmetics={hud.equippedCosmetics}
          standings={hud.podiumStandings}
          onNextLevel={handleStart}
          onOpenGarage={handleOpenGarage}
          onReturnMenu={handleReturnMenu}
        />
      )}

      {/* Wipeout Overlay */}
      {hud.phase === 'wipeout' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-5">
          <div className="animate-modal w-full max-w-sm rounded-3xl bg-slate-900 p-6 text-center text-white shadow-2xl ring-1 ring-white/15 sm:p-7">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
              <RotateCcw className="h-7 w-7 text-rose-400" />
            </div>

            <div className="mt-3 flex justify-center">
              <span
                className="inline-flex items-center rounded-lg border px-2.5 py-0.5 font-display text-[10px] font-extrabold tracking-[0.14em]"
                style={{ color: titleSpec.colorHex, backgroundColor: titleSpec.bgHex, borderColor: titleSpec.borderHex }}
              >
                {titleSpec.label}
              </span>
            </div>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-wide">
              Wipeout
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-300">
              {hud.wipeoutReason}
            </p>

            {/* Primary Stats */}
            <div className="mt-4 flex items-center justify-center gap-4 border-y border-white/10 py-3 text-sm">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-400">Time</span>
                <span className="font-display tabular-nums text-base font-bold text-white">
                  {formatTime(hud.raceTime)}
                </span>
              </div>
              <span className="h-7 w-px bg-white/10" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-400">KOs</span>
                <span className="font-display tabular-nums text-base font-bold text-orange-300">
                  {hud.takedowns}
                </span>
              </div>
              <span className="h-7 w-px bg-white/10" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-400">Tricks</span>
                <span className="font-display tabular-nums text-base font-bold text-cyan-300">
                  {hud.tricks}
                </span>
              </div>
              <span className="h-7 w-px bg-white/10" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-400">Coins</span>
                <span className="font-display tabular-nums text-base font-bold text-amber-300">
                  +{hud.rewards.totalEarned}
                </span>
              </div>
            </div>

            {/* Itemized Coin Breakdown */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-300">
              {hud.rewards.podiumBonus > 0 && <span>Podium +{hud.rewards.podiumBonus}</span>}
              <span>Track +{Math.max(0, hud.rewards.trackCoins)}</span>
              {hud.rewards.takedownCoins > 0 && <span>KO +{hud.rewards.takedownCoins}</span>}
              {hud.rewards.trickCoins > 0 && <span>Tricks +{hud.rewards.trickCoins}</span>}
              {hud.rewards.bossBonus > 0 && <span className="text-rose-300">Boss +{hud.rewards.bossBonus}</span>}
              {hud.rewards.streakBonus > 0 && <span className="text-amber-300">Streak +{hud.rewards.streakBonus}</span>}
              {hud.raceDriftScore > 0 && (
                <span className="text-sky-300">
                  Drift {hud.raceDriftScore.toLocaleString()}
                </span>
              )}
            </div>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={handleStart}
                className="flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 py-3 font-display text-base font-extrabold tracking-wider text-white shadow-lg ring-1 ring-white/25 transition hover:bg-rose-400 active:scale-[0.97]"
              >
                <RotateCcw className="h-4 w-4" />
                RETRY
              </button>
              <button
                type="button"
                onClick={handleOpenGarage}
                className="flex min-h-[54px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-800 px-3.5 py-3 font-display text-sm font-extrabold tracking-wider text-white ring-1 ring-white/20 transition hover:bg-slate-700 active:scale-[0.97]"
              >
                <Car className="h-4 w-4 text-amber-300" />
                CARS
              </button>
              <button
                type="button"
                onClick={handleReturnMenu}
                aria-label="Return to menu"
                className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-white ring-1 ring-white/20 transition hover:bg-slate-700 active:scale-[0.97]"
              >
                <Home className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {trickBookOpen && <TrickBookModal onClose={() => setTrickBookOpen(false)} />}

      {shopOpen && (
        <ShopModal
          coins={hud.totalCoins}
          equippedCarId={hud.equippedCarId}
          ownedAccessoryIds={hud.ownedAccessoryIds}
          ownedWinEffectIds={hud.ownedWinEffectIds}
          equippedCosmetics={hud.equippedCosmetics}
          unlockedCharacterIds={hud.unlockedCharacterIds}
          equippedCharacterId={hud.equippedCharacterId}
          unlockedSpecialAbilities={hud.unlockedSpecialAbilities}
          equippedSpecialAbility={hud.equippedSpecialAbility}
          onBuyDailyItem={handleBuyDailyItem}
          onOpenAccessoryCrate={handleOpenAccCrate}
          onOpenWinEffectCrate={handleOpenWinCrate}
          onBuyCharacter={handleBuyCharacter}
          onEquipCharacter={handleEquipCharacter}
          onBuySecretAbility={handleBuySecretAbility}
          onEquipSpecialAbility={handleEquipSpecialAbility}
          onEquipAccessory={handleEquipAccessory}
          onEquipWinEffect={handleEquipWinEffect}
          onPreviewWinEffect={handlePreviewWinEffect}
          onCrateOpen={handleCrateOpen}
          onCrateTick={handleCrateTick}
          onRarityReveal={handleRarityReveal}
          onClose={() => setShopOpen(false)}
        />
      )}

      {controlEditorOpen && (
        <ControlsLayoutEditor
          layout={hud.controlLayout}
          onChange={handleControlLayoutChange}
          onReset={handleResetControlLayout}
          onDone={() => setControlEditorOpen(false)}
        />
      )}

      {settingsOpen && (
        <GraphicsSettingsModal
          initialTab={settingsInitialTab}
          settings={hud.graphics}
          driving={hud.driving}
          environment={hud.environment}
          controlLayout={hud.controlLayout}
          hapticsSettings={hud.haptics}
          audio={hud.audio}
          camera={hud.camera}
          gameplay={hud.gameplay}
          overlay={hud.overlay}
          perfSnapshot={perfSnapForSettings}
          equippedTitleId={hud.equippedTitleId}
          unlockedTitleIds={hud.unlockedTitleIds}
          playerLevel={hud.level}
          renderWidth={hud.renderWidth}
          renderHeight={hud.renderHeight}
          renderScalePct={hud.renderScalePct}
          fps={hud.fps}
          frameMs={hud.frameMs}
          onChange={handleGraphicsChange}
          onDrivingChange={handleDrivingChange}
          onEnvironmentChange={handleEnvironmentChange}
          onControlLayoutChange={handleControlLayoutChange}
          onResetControlLayout={handleResetControlLayout}
          onOpenControlEditor={() => {
            setSettingsOpen(false);
            setControlEditorOpen(true);
          }}
          onHapticsChange={handleHapticsChange}
          onAudioChange={handleAudioChange}
          onCameraChange={handleCameraChange}
          onGameplayChange={handleGameplayChange}
          onOverlayChange={handleOverlayChange}
          onResetOverlayPosition={handleResetOverlayPosition}
          onApplyPerfAction={handleApplyPerfAction}
          onRedeemCode={handleRedeemCode}
          onEquipTitle={handleEquipTitle}
          cloudPanel={
            <CloudSavePanel
              key={saveRevision}
              saveSnapshot={engineRef.current?.getSaveSnapshot() ?? loadSaveData()}
              userEmail={cloudUser?.email ?? null}
              userDisplayName={cloudUser?.displayName ?? null}
              authReady={authReady}
              cloudStatus={cloudStatus}
              lastSyncedAt={lastSyncedAt}
              cloudError={cloudError}
              pendingConflict={pendingConflict}
              onSignIn={handleCloudSignIn}
              onSignOut={handleCloudSignOut}
              onSyncNow={handleCloudSyncNow}
              onResolveConflict={handleResolveCloudConflict}
              onImportSave={handleImportSave}
            />
          }
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
