import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CarVisual, createLowPolyCar } from './car';
import { getDriverCharacter } from './characters';
import {
  ACCESSORY_CRATE_COST,
  AccessorySlot,
  AccessorySpec,
  CosmeticRarity,
  DailyShopItem,
  getAccessorySpec,
  getTitleExclusiveAccessories,
  getWinEffectSpec,
  RARITY_META,
  rollAccessoryCrate,
  rollWinEffectCrate,
  WIN_EFFECT_CRATE_COST,
  WinEffectSpec,
} from './cosmetics';
import { EffectsPool } from './effects';
import { haptics } from './haptics';
import { PerformanceMonitor } from './performanceMonitor';
import { SoundEngine } from './sound';
import { loadSaveData, mergeSaveData, persistSaveData, sanitizeSaveData } from './storage';
import { createProceduralTextures, ProceduralTextures } from './textures';
import { createSkyTrack, SkyTrack, TrackSample } from './track';
import {
  AudioSettings,
  BOOST_DURATION,
  CameraSettings,
  CarCustomization,
  CarId,
  CarSpec,
  CarUpgrades,
  computeEffectiveCarStats,
  ControlLayoutSettings,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_CAMERA_SETTINGS,
  DEFAULT_CAR_CUSTOMIZATION,
  DEFAULT_CONTROL_LAYOUT,
  DEFAULT_ENVIRONMENT_SETTINGS,
  DEFAULT_GAMEPLAY_SETTINGS,
  DEFAULT_HAPTICS_SETTINGS,
  DEFAULT_OVERLAY_SETTINGS,
  DRIFT_CHARGE_TIME,
  DrivingSettings,
  EngineCallbacks,
  EnvironmentSettings,
  findTitleByCode,
  GameplaySettings,
  GamePhase,
  GarageCameraPreset,
  getCarSpec,
  getLevelTheme,
  getQualityPreset,
  getRaceTotalLaps,
  GraphicsSettings,
  HapticsSettings,
  HudSnapshot,
  HYPER_SNAP_DURATION,
  HYPER_SNAP_WINDOW,
  isBossLevel,
  LevelThemeSpec,
  MAX_CAR_UPGRADE_LEVEL,
  OverlaySettings,
  PerfAssistantActionId,
  PLAYER_TITLES,
  PlayerTitleId,
  PlayerTitleSpec,
  PodiumEntry,
  RaceRewards,
  resolveEffectiveAbility,
  RIVAL_COLORS,
  SaveData,
  SECRET_ABILITY_PRICE,
  SpecialAbilityId,
  UPGRADE_META,
  WorldId,
} from './types';

type AiPersonality = 'aggressive' | 'technical' | 'drift-master';

interface RaceChallengeState {
  kind: 'boss' | 'drift' | 'tricks' | 'nearmiss' | 'coins';
  title: string;
  target: number;
  progress: number;
  done: boolean;
}

const TITLE_GRANTS_STORAGE_KEY = 'apex_title_grants_v1';
const WIN_STREAK_STORAGE_KEY = 'apex_win_streak_v1';
const BOSS_NAMES: ReadonlyArray<string> = [
  'BOSS · APEX KING',
  'BOSS · NOVA VEX',
  'BOSS · SOLAR EMPEROR',
  'BOSS · PHANTOM X',
];

interface CarState {
  id: number;
  name: string;
  baseName: string;
  isPlayer: boolean;
  isBoss: boolean;
  carId: CarId;
  visual: CarVisual;
  totalS: number;
  lateral: number;
  heightAboveRoad: number;
  velS: number;
  velLat: number;
  velY: number;
  steer: number;
  driftAngle: number;
  driftCharge: number;
  driftCharged: boolean;
  isDrifting: boolean;
  boostTimer: number;
  hyperSnapTimer: number;
  airborne: boolean;
  airTime: number;
  airSpinDeg: number;      // accumulated horizontal spin degrees while airborne
  airSpinAwarded: boolean;
  skyFloating: boolean;
  skyFloatTime: number;
  skyFloatSide: number;
  skyFloatLift: number;
  wasOnRamp: boolean;
  lastRampSpeedY: number;
  trimCooldown: number;
  trimChain: number;
  trimChainTimer: number;
  trimBoostTimer: number;
  trimPrimeTimer: number;
  airPeakHeight: number;
  wheelSpin: number;
  bodyRoll: number;
  bodyPitch: number;
  squashY: number;
  falling: boolean;
  fallPos: THREE.Vector3;
  fallVel: THREE.Vector3;
  fallRotVel: THREE.Vector3;
  fallTimer: number;
  knockedByPlayerTimer: number;
  takenDown: boolean;
  respawnTimer: number;
  skidTimer: number;
  smokeTimer: number;
  aiPreferredLat: number;
  aiBaseSpeed: number;
  aiLaneTimer: number;
  aiGlitchCooldown: number;
  aiPersonality: AiPersonality;
  aiGhostTimer: number;
  aiBarrelRollTimer: number;
  colorHex: number;
}

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

const EMPTY_REWARDS: RaceRewards = {
  podiumBonus: 0,
  trackCoins: 0,
  takedownCoins: 0,
  trickCoins: 0,
  bossBonus: 0,
  streakBonus: 0,
  totalEarned: 0,
};

export class HyperDriftEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private textures: ProceduralTextures;
  private track: SkyTrack;
  private effects: EffectsPool;
  private sound = new SoundEngine();
  private perfMonitor = new PerformanceMonitor();

  // Persistent economy & garage state
  private save: SaveData;
  private phase: GamePhase = 'title';
  private returnPhaseFromGarage: GamePhase = 'title';
  private garageCarId: CarId;
  private garageCameraPreset: GarageCameraPreset = 'overview';
  private garageZoom = 1.0;

  // 3D Garage Turntable Showroom (elevated above the cloud sea)
  private garageGroup = new THREE.Group();
  private garageTurntable = new THREE.Group();
  private garagePreviewCar: CarVisual | null = null;
  private garageRotY = 0.65;
  private garageVelRotY = 0;
  private garageDragging = false;
  private garagePointerId: number | null = null;
  private garageLastX = 0;
  private garagePointers = new Map<number, { x: number; y: number }>();
  private garagePinchDist = 0;
  private garageLastZoomEmit = 1.0;
  private garageCamPos = new THREE.Vector3();
  private garageCamLook = new THREE.Vector3();

  // Lightweight pooled 3D rain streaks around camera
  private rainLines: THREE.LineSegments | null = null;
  private rainPositions: Float32Array | null = null;
  private readonly rainCount = 190;

  private cars: CarState[] = [];
  private player!: CarState;

  // Race counters
  private raceTime = 0;
  private takedowns = 0;
  private tricks = 0;
  private trickCoinsEarned = 0;
  private raceCoins = 0;
  private lastLapIndex = 0;
  private popupSeq = 1;
  private wipeoutReason = 'Slid off the sky cliff!';
  private lastRewards: RaceRewards = { ...EMPTY_REWARDS };

  // Live drift scoring state
  private liveDriftScore = 0;
  private driftDuration = 0;
  private driftMultiplier = 1;
  private lastDriftSign = 0;
  private driftLabel = '';
  private driftBonusTag = '';
  private driftBonusTagTimer = 0;
  private raceDriftScore = 0;
  private driftBankDecayTimer = 0;

  // Input state (interactive 2D steering wheel + desktop keyboard + handbrake)
  private wheelSteerInput = 0;
  private keysLeft = false;
  private keysRight = false;
  private handbrakeTouch = false;
  private handbrakeKey = false;
  private airGasTouch = false;
  private keysUp = false;
  private keysDown = false;

  // Trick & speedrunner glitch trackers
  private lastBoostDir = 0;        // -1 left or +1 right
  private hyperSnapWindowTimer = 0;// 0.25s window after boost release
  private curbLaunchCooldown = 0;
  private skyBorderCooldown = 0;
  private driftCombo = 0;
  private comboTimer = 0;
  private justLandedTimer = 0;
  private megaHopCooldown = 0;
  private phaseBlinkTimer = 0;
  private phaseBlinkCooldown = 0;
  private lastGroundFlickDir = 0;
  private lastGroundFlickTimer = 0;
  private airRollSeqCount = 0;
  private airRollLastDir = 0;
  private barrelRollActive = false;
  private barrelRollProgress = 0;
  private barrelRollCooldown = 0;
  private barrelRollDir = 1;
  private apexPerfectCooldown = 0;
  private slipCancelCooldown = 0;
  private ghostVaultCooldown = 0;
  private airVaultLastDir = 0;
  private airVaultTimer = 0;
  private voidRewindDir = 0;
  private voidRewindTimer = 0;
  private voidRewindSeq = 0;
  private voidRewindCooldown = 0;
  private slipstreamTimer = 0;
  private slipstreamActive = false;
  private podiumStandings: PodiumEntry[] = [];
  private victoryFxTimer = 0;

  // Boss rounds, Fever Overdrive, Near-Miss & Live Race Bounties
  private nearMissCount = 0;
  private nearMissCooldowns = new Map<number, number>();
  private feverCharge = 0;
  private feverActiveTimer = 0;
  private winStreak = 0;
  private activeChallenge: RaceChallengeState = {
    kind: 'drift',
    title: 'Score 2,500 Drift',
    target: 2500,
    progress: 0,
    done: false,
  };
  private isBossRaceActive = false;
  private activeBossName = '';

  // Balanced active car ability state (all 15 cars)
  private abilityCooldownTimer = 0;
  private abilityActiveTimer = 0;
  private activeAbilityId = '';
  private timeSlipTimer = 0;
  private shadowFrameToggle = 0;
  private pendingMapRebuild = false;
  private abilityColorHexCache = new Map<string, number>();

  // Camera & Juice
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camFov = 62;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private elapsedClock = 0;
  private hudEmitAccum = 0;
  private telemetryAccum = 0;
  private lastAppliedRatio = 0;
  private lastAppliedW = 0;
  private lastAppliedH = 0;
  private lastTimestamp = 0;
  private lastFrameRenderTs = 0;
  private smoothedDt = 1 / 60;
  private saveDirty = false;
  private saveFlushAccum = 0;
  private renderWidth = 0;
  private renderHeight = 0;
  private dynamicScale = 1.0;
  private scaleSampleMs = 0;
  private scaleSampleFrames = 0;
  private scaleHoldTimer = 0;
  private fpsSampleFrames = 0;
  private fpsSampleAccumMs = 0;
  private currentFps = 60;
  private currentFrameMs = 16.6;
  private frameId = 0;
  private resizeObserver: ResizeObserver | null = null;
  private orientTimer: number | null = null;
  private disposed = false;

  // Pre-allocated math helpers
  private readonly _sample: TrackSample = {
    s: 0, u: 0, pos: new THREE.Vector3(), tangent: new THREE.Vector3(),
    right: new THREE.Vector3(), normal: new THREE.Vector3(),
    curvature: 0, bankAngle: 0, halfWidth: 10.6, guardrailLeft: true, guardrailRight: true,
  };
  private readonly _lookSample: TrackSample = {
    s: 0, u: 0, pos: new THREE.Vector3(), tangent: new THREE.Vector3(),
    right: new THREE.Vector3(), normal: new THREE.Vector3(),
    curvature: 0, bankAngle: 0, halfWidth: 10.6, guardrailLeft: true, guardrailRight: true,
  };
  private readonly _leftAxis = new THREE.Vector3();
  private readonly _basisMat = new THREE.Matrix4();
  private readonly _baseQuat = new THREE.Quaternion();
  private readonly _yawQuat = new THREE.Quaternion();
  private readonly _upAxis = new THREE.Vector3(0, 1, 0);
  private readonly _tmpV1 = new THREE.Vector3();
  private readonly _tmpV2 = new THREE.Vector3();
  private readonly _tmpV3 = new THREE.Vector3();
  private readonly _rearL = new THREE.Vector3();
  private readonly _rearR = new THREE.Vector3();
  private readonly _desiredCamPos = new THREE.Vector3();
  private readonly _desiredCamLook = new THREE.Vector3();
  private readonly _camRollQuat = new THREE.Quaternion();
  private readonly _camZAxis = new THREE.Vector3(0, 0, 1);
  private camAirBlend = 0;
  private camBankRoll = 0;
  private readonly _carWorldPos: THREE.Vector3[] = [];
  private readonly garageOrigin = new THREE.Vector3(0, 130, 0);

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.save = loadSaveData();
    try {
      const savedStreak = Number(localStorage.getItem(WIN_STREAK_STORAGE_KEY) || '0');
      this.winStreak = Number.isFinite(savedStreak) && savedStreak > 0 ? Math.floor(savedStreak) : 0;
    } catch {
      this.winStreak = 0;
    }
    haptics.setSettings(this.getHaptics());
    this.sound.setAudioSettings(this.getAudio());
    this.unlockEligibleLevelTitles(false);
    this.ensureEquippedTitleSet();
    this.applyPrivilegedTitleRewards(false);
    this.garageCarId = this.save.equippedCarId;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const initTheme = getLevelTheme(this.save.selectedWorldId, this.save.level);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initTheme.skyMid);
    this.scene.fog = new THREE.FogExp2(initTheme.fogColor, initTheme.fogDensity * 0.72);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / Math.max(1, h), 0.5, 4200);

    this.hemiLight = new THREE.HemisphereLight(0xbfe8ff, 0xfde68a, 0.94);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4d6, 1.85);
    this.keyLight.position.set(55, 85, 35);
    this.keyLight.castShadow = !isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 210;
    const sd = 48;
    this.keyLight.shadow.camera.left = -sd;
    this.keyLight.shadow.camera.right = sd;
    this.keyLight.shadow.camera.top = sd;
    this.keyLight.shadow.camera.bottom = -sd;
    this.keyLight.shadow.bias = -0.0006;
    this.keyLight.shadow.normalBias = 0.04;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.7);
    this.rimLight.position.set(-45, 35, -60);
    this.scene.add(this.rimLight);

    this.applyGraphicsSettings(this.save.graphics, false);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.track = createSkyTrack(this.textures, this.save.selectedWorldId, this.save.level, this.save.mapSeed);
    this.applyLevelAtmosphere(this.track.theme);
    this.scene.add(this.track.group);

    this.effects = new EffectsPool();
    this.scene.add(this.effects.group);

    this.buildRainPool();
    this.applyEnvironmentState();
    this.buildGarageStage();
    this.spawnCars();
    this.resetGridPositions();
    this.syncCarVisuals(0.016);
    this.snapCameraToPlayer();

    if (!isSoftwareGl) {
      this.player.visual.setGhostMode(true);
      this.renderer.compile(this.scene, this.camera);
      this.player.visual.setGhostMode(false);
    }

    this.bindEvents();
    this.emitHud();

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private buildGarageStage(): void {
    this.garageGroup.position.copy(this.garageOrigin);
    this.garageGroup.visible = false;

    // Glossy sunlit sky-platform showroom disc
    const baseGeo = new THREE.CylinderGeometry(6.8, 7.6, 0.85, 32);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
      metalness: 0.68,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.45;
    baseMesh.receiveShadow = true;
    this.garageTurntable.add(baseMesh);

    // Subtle glowing accent ring around turntable edge
    const ringGeo = new THREE.TorusGeometry(6.45, 0.14, 10, 48);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.02;
    this.garageTurntable.add(ringMesh);

    // Inner bright checkerboard studio tile ring
    const deckGeo = new THREE.CylinderGeometry(5.8, 5.8, 0.06, 32);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.45,
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.position.y = -0.02;
    deckMesh.receiveShadow = true;
    this.garageTurntable.add(deckMesh);

    this.garageGroup.add(this.garageTurntable);
    this.scene.add(this.garageGroup);
  }

  private refreshGaragePreviewCar(): void {
    if (this.garagePreviewCar) {
      this.garageTurntable.remove(this.garagePreviewCar.root);
      this.garageTurntable.remove(this.garagePreviewCar.shadowMesh);
      this.garagePreviewCar.dispose();
      this.garagePreviewCar = null;
    }

    const spec = getCarSpec(this.garageCarId);
    const v = createLowPolyCar(spec.bodyColor, spec.stripeColor, this.textures.contactShadow, spec.id);
    v.applyCosmetics(this.save.equippedCosmetics);
    v.applyCustomization(this.getCarCustomization(spec.id));
    v.root.position.set(0, 0.02, 0);
    v.root.scale.setScalar(1.38);
    v.shadowMesh.position.set(0, 0.04, 0);
    v.shadowMesh.scale.setScalar(1.38);
    v.flames.group.visible = false;
    v.underglowMesh.visible = this.getEnvironment().timeOfDay === 'night';
    this.garageTurntable.add(v.root);
    this.garageTurntable.add(v.shadowMesh);
    this.garagePreviewCar = v;
  }

  private getEnvironment(): EnvironmentSettings {
    return this.save.environment ?? DEFAULT_ENVIRONMENT_SETTINGS;
  }

  private getHaptics(): HapticsSettings {
    return this.save.haptics ?? DEFAULT_HAPTICS_SETTINGS;
  }

  private getAudio(): AudioSettings {
    return this.save.audio ?? DEFAULT_AUDIO_SETTINGS;
  }

  private getCameraSettings(): CameraSettings {
    return this.save.camera ?? DEFAULT_CAMERA_SETTINGS;
  }

  private getGameplay(): GameplaySettings {
    return this.save.gameplay ?? DEFAULT_GAMEPLAY_SETTINGS;
  }

  private getOverlay(): OverlaySettings {
    return this.save.overlay ?? DEFAULT_OVERLAY_SETTINGS;
  }

  private getCarCustomization(carId: CarId): CarCustomization {
    const existing = this.save.carCustomizations?.[carId];
    if (existing) {
      return {
        ...DEFAULT_CAR_CUSTOMIZATION,
        ...existing,
        upgrades: {
          ...DEFAULT_CAR_CUSTOMIZATION.upgrades,
          ...(existing.upgrades ?? {}),
        },
      };
    }
    return {
      ...DEFAULT_CAR_CUSTOMIZATION,
      upgrades: { ...DEFAULT_CAR_CUSTOMIZATION.upgrades },
    };
  }

  private buildRainPool(): void {
    const positions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 68;
      const ry = Math.random() * 34;
      const rz = (Math.random() - 0.5) * 68;
      const idx = i * 6;
      positions[idx] = rx;
      positions[idx + 1] = ry;
      positions[idx + 2] = rz;
      positions[idx + 3] = rx - 0.35;
      positions[idx + 4] = ry - 2.6;
      positions[idx + 5] = rz - 0.25;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbeafe,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    lines.visible = false;
    this.scene.add(lines);
    this.rainLines = lines;
    this.rainPositions = positions;
  }

  private applyEnvironmentState(): void {
    const env = this.getEnvironment();
    this.track.setEnvironmentStyle(env.timeOfDay, env.weather);
    this.applyLevelAtmosphere(this.track.theme);
    if (this.rainLines) {
      this.rainLines.visible = env.weather === 'rain';
    }
    const isNight = env.timeOfDay === 'night';
    if (this.garagePreviewCar) {
      this.garagePreviewCar.underglowMesh.visible = isNight;
    }
    for (const c of this.cars) {
      c.visual.underglowMesh.visible = isNight;
    }
    this.sound.setRainAmbient(env.weather === 'rain' && this.phase === 'racing');
  }

  private spawnCars(): void {
    const equippedSpec = getCarSpec(this.save.equippedCarId);
    const playerVisual = createLowPolyCar(
      equippedSpec.bodyColor,
      equippedSpec.stripeColor,
      this.textures.contactShadow,
      equippedSpec.id,
    );
    playerVisual.applyCosmetics(this.save.equippedCosmetics);
    playerVisual.applyCustomization(this.getCarCustomization(equippedSpec.id));
    this.scene.add(playerVisual.root);
    this.scene.add(playerVisual.shadowMesh);

    this.player = {
      id: 0,
      name: 'YOU',
      baseName: 'YOU',
      isPlayer: true,
      isBoss: false,
      carId: equippedSpec.id,
      visual: playerVisual,
      totalS: 0,
      lateral: 0,
      heightAboveRoad: 0,
      velS: 0,
      velLat: 0,
      velY: 0,
      steer: 0,
      driftAngle: 0,
      driftCharge: 0,
      driftCharged: false,
      isDrifting: false,
      boostTimer: 0,
      hyperSnapTimer: 0,
      airborne: false,
      airTime: 0,
      airSpinDeg: 0,
      airSpinAwarded: false,
      skyFloating: false,
      skyFloatTime: 0,
      skyFloatSide: 1,
      skyFloatLift: 0,
      wasOnRamp: false,
      lastRampSpeedY: 0,
      trimCooldown: 0,
      trimChain: 0,
      trimChainTimer: 0,
      trimBoostTimer: 0,
      trimPrimeTimer: 0,
      airPeakHeight: 0,
      wheelSpin: 0,
      bodyRoll: 0,
      bodyPitch: 0,
      squashY: 1,
      falling: false,
      fallPos: new THREE.Vector3(),
      fallVel: new THREE.Vector3(),
      fallRotVel: new THREE.Vector3(),
      fallTimer: 0,
      knockedByPlayerTimer: 0,
      takenDown: false,
      respawnTimer: 0,
      skidTimer: 0,
      smokeTimer: 0,
      aiPreferredLat: 0,
      aiBaseSpeed: 56,
      aiLaneTimer: 0,
      aiGlitchCooldown: 99,
      aiPersonality: 'technical',
      aiGhostTimer: 0,
      aiBarrelRollTimer: 0,
      colorHex: equippedSpec.bodyColor,
    };
    this.cars.push(this.player);
    this._carWorldPos.push(new THREE.Vector3());

    // 5 AI Rivals with distinct driving personalities & varied tier silhouettes
    const rivalIds: CarId[] = ['starlight-gt', 'muscle-charger', 'cyber-electric', 'phantom-drift', 'aurora-valkyrie'];
    const rivalPersonalities: AiPersonality[] = ['aggressive', 'technical', 'drift-master', 'aggressive', 'drift-master'];
    RIVAL_COLORS.forEach((rc, idx) => {
      const rv = createLowPolyCar(rc.hex, rc.stripe, this.textures.contactShadow, rivalIds[idx], true);
      this.scene.add(rv.root);
      this.scene.add(rv.shadowMesh);
      this.cars.push({
        id: idx + 1,
        name: rc.name,
        baseName: rc.name,
        isPlayer: false,
        isBoss: false,
        carId: rivalIds[idx],
        visual: rv,
        totalS: 0,
        lateral: 0,
        heightAboveRoad: 0,
        velS: 0,
        velLat: 0,
        velY: 0,
        steer: 0,
        driftAngle: 0,
        driftCharge: 0,
        driftCharged: false,
        isDrifting: false,
        boostTimer: 0,
        hyperSnapTimer: 0,
        airborne: false,
        airTime: 0,
        airSpinDeg: 0,
        airSpinAwarded: false,
        skyFloating: false,
        skyFloatTime: 0,
        skyFloatSide: 1,
        skyFloatLift: 0,
        wasOnRamp: false,
        lastRampSpeedY: 0,
        trimCooldown: 0,
        trimChain: 0,
        trimChainTimer: 0,
        trimBoostTimer: 0,
        trimPrimeTimer: 0,
        airPeakHeight: 0,
        wheelSpin: 0,
        bodyRoll: 0,
        bodyPitch: 0,
        squashY: 1,
        falling: false,
        fallPos: new THREE.Vector3(),
        fallVel: new THREE.Vector3(),
        fallRotVel: new THREE.Vector3(),
        fallTimer: 0,
        knockedByPlayerTimer: 0,
        takenDown: false,
        respawnTimer: 0,
        skidTimer: 0,
        smokeTimer: 0,
        aiPreferredLat: (idx - 2) * 2.4,
        aiBaseSpeed: 50 + idx * 1.4,
        aiLaneTimer: 1.5 + idx * 0.7,
        aiGlitchCooldown: 2.8 + idx * 0.9,
        aiPersonality: rivalPersonalities[idx],
        aiGhostTimer: 0,
        aiBarrelRollTimer: 0,
        colorHex: rc.hex,
      });
      this._carWorldPos.push(new THREE.Vector3());
    });
  }

  private rebuildPlayerVisual(carId: CarId): void {
    const spec = getCarSpec(carId);
    const oldRoot = this.player.visual.root;
    const oldShadow = this.player.visual.shadowMesh;
    this.scene.remove(oldRoot);
    this.scene.remove(oldShadow);
    this.player.visual.dispose();

    const nv = createLowPolyCar(spec.bodyColor, spec.stripeColor, this.textures.contactShadow, spec.id);
    nv.applyCosmetics(this.save.equippedCosmetics);
    nv.applyCustomization(this.getCarCustomization(spec.id));
    this.scene.add(nv.root);
    this.scene.add(nv.shadowMesh);
    this.player.visual = nv;
    this.player.carId = spec.id;
    this.player.colorHex = spec.bodyColor;
  }

  private resetGridPositions(): void {
    const gridSlots: Array<[number, number]> = [
      [-10, 2.9],
      [-4, -3.1],
      [2, 3.1],
      [8, -3.1],
      [14, 3.1],
      [20, -3.1],
    ];

    const bossRound = isBossLevel(this.save.level);
    this.isBossRaceActive = bossRound;
    this.activeBossName = bossRound ? BOSS_NAMES[Math.floor(this.save.level / 5) % BOSS_NAMES.length] : '';

    this.cars.forEach((car, i) => {
      const [sOffset, latOffset] = gridSlots[i];
      const isBossSlot = !car.isPlayer && car.id === 5 && bossRound;
      car.isBoss = isBossSlot;
      car.name = isBossSlot ? this.activeBossName : car.baseName;
      car.visual.setBossMode(isBossSlot);
      car.totalS = sOffset;
      car.lateral = latOffset;
      car.heightAboveRoad = 0;
      car.velS = this.phase === 'title' ? 38 : 26;
      car.velLat = 0;
      car.velY = 0;
      car.steer = 0;
      car.driftAngle = 0;
      car.driftCharge = 0;
      car.driftCharged = false;
      car.isDrifting = false;
      car.boostTimer = 0;
      car.hyperSnapTimer = 0;
      car.airborne = false;
      car.airTime = 0;
      car.airSpinDeg = 0;
      car.airSpinAwarded = false;
      car.skyFloating = false;
      car.skyFloatTime = 0;
      car.skyFloatSide = 1;
      car.skyFloatLift = 0;
      car.wasOnRamp = false;
      car.lastRampSpeedY = 0;
      car.trimCooldown = 0;
      car.trimChain = 0;
      car.trimChainTimer = 0;
      car.trimBoostTimer = 0;
      car.trimPrimeTimer = 0;
      car.airPeakHeight = 0;
      car.bodyRoll = 0;
      car.bodyPitch = 0;
      car.squashY = 1;
      car.falling = false;
      car.fallTimer = 0;
      car.knockedByPlayerTimer = 0;
      car.takenDown = false;
      car.respawnTimer = 0;
      car.skidTimer = 0;
      car.smokeTimer = 0;
      car.visual.root.visible = true;
      car.visual.shadowMesh.visible = true;
      car.visual.setGhostMode(false);
      car.visual.flames.group.visible = false;
      car.visual.bodyGroup.scale.set(1, 1, 1);
      car.visual.bodyGroup.rotation.set(0, 0, 0);
      car.aiPreferredLat = latOffset;
      car.aiGhostTimer = 0;
      car.aiBarrelRollTimer = 0;
      car.aiGlitchCooldown = car.isPlayer ? 99 : isBossSlot ? 1.8 : 2.8 + Math.random() * 3.2;
    });
    this.voidRewindDir = 0;
    this.voidRewindTimer = 0;
    this.voidRewindSeq = 0;
    this.voidRewindCooldown = 0;
    this.slipstreamTimer = 0;
    this.slipstreamActive = false;
    this.victoryFxTimer = 0;
  }

  // --- PUBLIC API CALLED BY REACT SHELL ---

  public setWheelSteering(value: number): void {
    this.sound.unlock();
    this.wheelSteerInput = THREE.MathUtils.clamp(value, -1, 1);
  }

  private getAbilityColorNum(hexStr: string): number {
    let val = this.abilityColorHexCache.get(hexStr);
    if (val === undefined) {
      val = parseInt(hexStr.replace('#', ''), 16) || 0x38bdf8;
      this.abilityColorHexCache.set(hexStr, val);
    }
    return val;
  }

  private applyLevelAtmosphere(theme: LevelThemeSpec): void {
    const env = this.getEnvironment();
    const isRain = env.weather === 'rain';
    if (env.timeOfDay === 'night') {
      this.scene.background = new THREE.Color(isRain ? 0x050a18 : 0x060b1b);
      const fogHex = isRain ? 0x0f172a : 0x0c1428;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(fogHex);
        this.scene.fog.density = isRain ? 0.0021 : 0.0016;
      } else {
        this.scene.fog = new THREE.FogExp2(fogHex, 0.0016);
      }
      this.hemiLight.color.setHex(0x64748b);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.setHex(0xcbd5e1);
      this.keyLight.intensity = 1.05;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 1.25;
      return;
    }
    if (env.timeOfDay === 'sunset') {
      this.scene.background = new THREE.Color(0xc2410c);
      const fogHex = isRain ? 0x7c2d12 : 0xfdba74;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(fogHex);
        this.scene.fog.density = isRain ? 0.0019 : 0.00135;
      } else {
        this.scene.fog = new THREE.FogExp2(fogHex, 0.00135);
      }
      this.hemiLight.color.setHex(0xfed7aa);
      this.hemiLight.groundColor.setHex(0x7c2d12);
      this.hemiLight.intensity = 0.88;
      this.keyLight.color.setHex(0xffedd5);
      this.keyLight.intensity = 1.9;
      this.rimLight.color.setHex(0xc084fc);
      this.rimLight.intensity = 0.95;
      return;
    }
    const bgHex = isRain ? 0x475569 : theme.skyMid;
    const fogHex = isRain ? 0x64748b : theme.fogColor;
    this.scene.background = new THREE.Color(bgHex);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(fogHex);
      this.scene.fog.density = isRain ? 0.0021 : theme.fogDensity * 0.72;
    } else {
      this.scene.fog = new THREE.FogExp2(fogHex, theme.fogDensity * 0.72);
    }
    this.hemiLight.color.setHex(isRain ? 0x94a3b8 : theme.hemiSky);
    this.hemiLight.groundColor.setHex(isRain ? 0x334155 : theme.hemiGround);
    this.hemiLight.intensity = isRain ? 0.82 : 0.94;
    this.keyLight.color.setHex(isRain ? 0xe2e8f0 : theme.keyColor);
    this.keyLight.intensity = isRain ? 1.25 : theme.isCanyonStyle ? 1.98 : 1.85;
    this.rimLight.color.setHex(isRain ? 0x7dd3fc : theme.rimColor);
  }

  private unlockEligibleLevelTitles(saveNow: boolean): void {
    let changed = false;
    const set = new Set<PlayerTitleId>(this.save.unlockedTitleIds);
    for (const t of PLAYER_TITLES) {
      if (t.unlockLevel !== undefined && this.save.level >= t.unlockLevel && !set.has(t.id)) {
        set.add(t.id);
        changed = true;
        this.grantTitleCosmetics(t.id, t.id === 'champion');
      }
    }
    if (changed) {
      this.save.unlockedTitleIds = Array.from(set);
      if (saveNow) persistSaveData(this.save);
    }
  }

  /** Ensure returning Owners, Developers, Champions & title holders immediately wear newly added set pieces */
  private ensureEquippedTitleSet(): void {
    const exclusives = getTitleExclusiveAccessories(this.save.equippedTitleId);
    if (exclusives.length === 0) return;
    const owned = new Set<string>(this.save.ownedAccessoryIds);
    const eq = { ...this.save.equippedCosmetics };
    let changed = false;
    for (const acc of exclusives) {
      if (!owned.has(acc.id)) {
        owned.add(acc.id);
        changed = true;
      }
      if (!eq[acc.slot]) {
        eq[acc.slot] = acc.id;
        changed = true;
      }
    }
    if (changed) {
      this.save.ownedAccessoryIds = Array.from(owned);
      this.save.equippedCosmetics = eq;
      persistSaveData(this.save);
    }
  }

  private applyPrivilegedTitleRewards(autoEquipOwnerCar: boolean): { coinBonusGranted: number; unlockedMonarch: boolean } {
    let grantedSet = new Set<string>();
    try {
      const raw = localStorage.getItem(TITLE_GRANTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) grantedSet = new Set(parsed.map(String));
      }
    } catch {
      grantedSet = new Set();
    }

    let coinBonusGranted = 0;
    let unlockedMonarch = false;
    let saveChanged = false;

    for (const pid of ['owner', 'developer'] as const) {
      if (this.save.unlockedTitleIds.includes(pid) && !grantedSet.has(pid)) {
        grantedSet.add(pid);
        this.save.coins = Math.min(99_999_999, this.save.coins + 1_000_000);
        coinBonusGranted += 1_000_000;
        saveChanged = true;
      }
    }

    if (this.save.unlockedTitleIds.includes('owner')) {
      if (!this.save.unlockedCarIds.includes('apex-monarch')) {
        this.save.unlockedCarIds = [...this.save.unlockedCarIds, 'apex-monarch'];
        unlockedMonarch = true;
        saveChanged = true;
      }
      if (!this.save.unlockedSpecialAbilities.includes('sovereign-overdrive')) {
        this.save.unlockedSpecialAbilities = [...this.save.unlockedSpecialAbilities, 'sovereign-overdrive'];
        saveChanged = true;
      }
      if (!this.save.unlockedCharacterIds.includes('sovereign-pilot')) {
        this.save.unlockedCharacterIds = [...this.save.unlockedCharacterIds, 'sovereign-pilot'];
        saveChanged = true;
      }
      if (autoEquipOwnerCar && this.save.equippedCarId !== 'apex-monarch') {
        this.save.equippedCarId = 'apex-monarch';
        this.garageCarId = 'apex-monarch';
        if (this.player) this.rebuildPlayerVisual('apex-monarch');
        saveChanged = true;
      }
    }

    try {
      localStorage.setItem(TITLE_GRANTS_STORAGE_KEY, JSON.stringify(Array.from(grantedSet)));
    } catch {
      // Ignore storage quota issues
    }

    if (saveChanged) {
      persistSaveData(this.save);
    }

    return { coinBonusGranted, unlockedMonarch };
  }

  private grantTitleCosmetics(titleId: PlayerTitleId, autoEquip: boolean): string[] {
    const exclusives = getTitleExclusiveAccessories(titleId);
    const owned = new Set<string>(this.save.ownedAccessoryIds);
    const equipped = { ...this.save.equippedCosmetics };
    const names: string[] = [];
    for (const acc of exclusives) {
      owned.add(acc.id);
      if (
        autoEquip &&
        (acc.slot === 'roof' ||
          acc.slot === 'rear' ||
          acc.slot === 'aura' ||
          acc.slot === 'underglow' ||
          acc.slot === 'glider')
      ) {
        equipped[acc.slot] = acc.id;
      }
      names.push(acc.name);
    }
    if (exclusives.length > 0) {
      this.save.ownedAccessoryIds = Array.from(owned);
      if (autoEquip) {
        this.save.equippedCosmetics = equipped;
        this.syncEquippedCosmeticsToVisuals();
      }
    }
    if (titleId === 'owner') {
      if (!this.save.unlockedCarIds.includes('apex-monarch')) {
        this.save.unlockedCarIds = [...this.save.unlockedCarIds, 'apex-monarch'];
        names.push('Apex Monarch Car');
      }
      if (!this.save.unlockedSpecialAbilities.includes('sovereign-overdrive')) {
        this.save.unlockedSpecialAbilities = [...this.save.unlockedSpecialAbilities, 'sovereign-overdrive'];
        this.save.equippedSpecialAbility = 'sovereign-overdrive';
        names.push('Sovereign Overdrive');
      }
      if (!this.save.unlockedCharacterIds.includes('sovereign-pilot')) {
        this.save.unlockedCharacterIds = [...this.save.unlockedCharacterIds, 'sovereign-pilot'];
        this.save.equippedCharacterId = 'sovereign-pilot';
        names.push('Sovereign Pilot');
      }
    }
    return names;
  }

  private syncEquippedCosmeticsToVisuals(): void {
    const isNight = this.getEnvironment().timeOfDay === 'night';
    if (this.player) {
      this.player.visual.applyCosmetics(this.save.equippedCosmetics);
      this.player.visual.underglowMesh.visible = isNight;
    }
    if (this.garagePreviewCar) {
      this.garagePreviewCar.applyCosmetics(this.save.equippedCosmetics);
      this.garagePreviewCar.underglowMesh.visible = isNight;
    }
  }

  public redeemTitleCode(rawCode: string): { ok: boolean; title?: PlayerTitleSpec; message: string } {
    this.sound.unlock();
    const match = findTitleByCode(rawCode);
    if (!match) {
      this.sound.playImpact(0.28);
      return { ok: false, message: 'Code not recognized. Check spelling and try again.' };
    }
    const alreadyUnlocked = this.save.unlockedTitleIds.includes(match.id);
    if (!alreadyUnlocked) {
      this.save.unlockedTitleIds = [...this.save.unlockedTitleIds, match.id];
    }
    this.save.equippedTitleId = match.id;
    const unlockedNames = this.grantTitleCosmetics(match.id, true);
    const priv = this.applyPrivilegedTitleRewards(match.id === 'owner');
    persistSaveData(this.save);
    this.sound.playPurchase();
    this.emitHud();
    const extraParts: string[] = [];
    if (priv.coinBonusGranted > 0) {
      extraParts.push(`+${priv.coinBonusGranted.toLocaleString()} Coins`);
    }
    if (priv.unlockedMonarch) {
      extraParts.push('Apex Monarch Equipped');
    }
    if (unlockedNames.length > 0) {
      extraParts.push(unlockedNames.join(' & '));
    }
    const bonusText = extraParts.length > 0 ? ` + ${extraParts.join(' · ')}!` : '';
    return {
      ok: true,
      title: match,
      message: alreadyUnlocked
        ? `${match.label} title equipped${bonusText}`
        : `Unlocked ${match.label}${bonusText}`,
    };
  }

  public equipTitle(id: PlayerTitleId): void {
    this.sound.unlock();
    if (!this.save.unlockedTitleIds.includes(id)) return;
    this.save.equippedTitleId = id;
    const granted = this.grantTitleCosmetics(id, true);
    this.applyPrivilegedTitleRewards(id === 'owner');
    persistSaveData(this.save);
    if (granted.length > 0) this.sound.playPurchase();
    else this.sound.playClick(1.18);
    this.emitHud();
  }

  // --- CONTROLS LAYOUT & SHOP / GACHA API ---

  public setControlLayout(layout: ControlLayoutSettings): void {
    this.save.controlLayout = {
      wheel: { ...layout.wheel },
      ability: { ...layout.ability },
      brake: { ...layout.brake },
      airGas: { ...layout.airGas },
      dash: { ...layout.dash },
    };
    this.markSaveDirty();
    this.emitHud();
  }

  public resetControlLayout(): void {
    this.sound.unlock();
    this.sound.playClick(1.0);
    this.save.controlLayout = {
      wheel: { ...DEFAULT_CONTROL_LAYOUT.wheel },
      ability: { ...DEFAULT_CONTROL_LAYOUT.ability },
      brake: { ...DEFAULT_CONTROL_LAYOUT.brake },
      airGas: { ...DEFAULT_CONTROL_LAYOUT.airGas },
      dash: { ...DEFAULT_CONTROL_LAYOUT.dash },
    };
    persistSaveData(this.save);
    this.emitHud();
  }

  public buyDailyShopItem(item: DailyShopItem): { ok: boolean; message: string } {
    this.sound.unlock();
    if (item.kind === 'accessory') {
      if (this.save.ownedAccessoryIds.includes(item.id)) {
        return { ok: false, message: 'Already owned!' };
      }
      if (this.save.coins < item.price) {
        this.sound.playImpact(0.32);
        return { ok: false, message: 'Need more coins!' };
      }
      this.save.coins -= item.price;
      this.save.ownedAccessoryIds = [...this.save.ownedAccessoryIds, item.id];
      const spec = getAccessorySpec(item.id);
      if (spec) {
        this.save.equippedCosmetics = { ...this.save.equippedCosmetics, [spec.slot]: spec.id };
        this.syncEquippedCosmeticsToVisuals();
      }
      persistSaveData(this.save);
      this.sound.playPurchase();
      this.emitHud();
      return { ok: true, message: `Bought & equipped ${item.name}!` };
    }
    if (this.save.ownedWinEffectIds.includes(item.id)) {
      return { ok: false, message: 'Already owned!' };
    }
    if (this.save.coins < item.price) {
      this.sound.playImpact(0.32);
      return { ok: false, message: 'Need more coins!' };
    }
    this.save.coins -= item.price;
    this.save.ownedWinEffectIds = [...this.save.ownedWinEffectIds, item.id];
    this.save.equippedCosmetics = { ...this.save.equippedCosmetics, winEffect: item.id };
    persistSaveData(this.save);
    this.sound.playPurchase();
    this.previewWinEffect(item.id);
    this.emitHud();
    return { ok: true, message: `Bought & equipped ${item.name}!` };
  }

  public openAccessoryCrate(): { ok: boolean; item?: AccessorySpec; duplicateRefund?: number; message: string } {
    this.sound.unlock();
    if (this.save.coins < ACCESSORY_CRATE_COST) {
      this.sound.playImpact(0.3);
      return { ok: false, message: `Need ${ACCESSORY_CRATE_COST} coins` };
    }
    this.save.coins -= ACCESSORY_CRATE_COST;
    const item = rollAccessoryCrate();
    const isDup = this.save.ownedAccessoryIds.includes(item.id);
    let duplicateRefund = 0;
    if (isDup) {
      duplicateRefund = RARITY_META[item.rarity].duplicateRefund;
      this.save.coins += duplicateRefund;
    } else {
      this.save.ownedAccessoryIds = [...this.save.ownedAccessoryIds, item.id];
      this.save.equippedCosmetics = { ...this.save.equippedCosmetics, [item.slot]: item.id };
      this.syncEquippedCosmeticsToVisuals();
    }
    persistSaveData(this.save);
    this.emitHud();
    return {
      ok: true,
      item,
      duplicateRefund,
      message: isDup ? `Duplicate! +${duplicateRefund} coins refunded` : `Unlocked ${item.name}!`,
    };
  }

  public openWinEffectCrate(): { ok: boolean; item?: WinEffectSpec; duplicateRefund?: number; message: string } {
    this.sound.unlock();
    if (this.save.coins < WIN_EFFECT_CRATE_COST) {
      this.sound.playImpact(0.3);
      return { ok: false, message: `Need ${WIN_EFFECT_CRATE_COST} coins` };
    }
    this.save.coins -= WIN_EFFECT_CRATE_COST;
    const item = rollWinEffectCrate();
    const isDup = this.save.ownedWinEffectIds.includes(item.id);
    let duplicateRefund = 0;
    if (isDup) {
      duplicateRefund = RARITY_META[item.rarity].duplicateRefund;
      this.save.coins += duplicateRefund;
    } else {
      this.save.ownedWinEffectIds = [...this.save.ownedWinEffectIds, item.id];
      this.save.equippedCosmetics = { ...this.save.equippedCosmetics, winEffect: item.id };
    }
    persistSaveData(this.save);
    this.emitHud();
    return {
      ok: true,
      item,
      duplicateRefund,
      message: isDup ? `Duplicate! +${duplicateRefund} coins refunded` : `Unlocked ${item.name}!`,
    };
  }

  public buyCharacter(id: string): { ok: boolean; message: string } {
    this.sound.unlock();
    const char = getDriverCharacter(id);
    if (!char || char.id !== id) {
      return { ok: false, message: 'Driver not found.' };
    }
    if (this.save.unlockedCharacterIds.includes(id)) {
      this.save.equippedCharacterId = id;
      persistSaveData(this.save);
      this.sound.playClick(1.18);
      this.emitHud();
      return { ok: true, message: `${char.name} equipped!` };
    }
    if (char.ownerExclusive) {
      this.sound.playImpact(0.3);
      return { ok: false, message: 'Owner-exclusive driver.' };
    }
    if (this.save.coins < char.price) {
      this.sound.playImpact(0.32);
      return { ok: false, message: `Need ${char.price.toLocaleString()} coins!` };
    }
    this.save.coins -= char.price;
    this.save.unlockedCharacterIds = [...this.save.unlockedCharacterIds, id];
    this.save.equippedCharacterId = id;
    persistSaveData(this.save);
    this.sound.playPurchase();
    this.emitHud();
    return { ok: true, message: `Unlocked & equipped ${char.name}!` };
  }

  public equipCharacter(id: string): void {
    this.sound.unlock();
    if (!this.save.unlockedCharacterIds.includes(id)) return;
    this.save.equippedCharacterId = id;
    persistSaveData(this.save);
    this.sound.playClick(1.16);
    this.emitHud();
  }

  public playCrateTick(pitch = 1): void {
    this.sound.unlock();
    this.sound.playCrateTick(pitch);
  }

  public playCrateOpen(): void {
    this.sound.unlock();
    this.sound.playCrateOpen();
  }

  public playRarityReveal(rarity: CosmeticRarity): void {
    this.sound.unlock();
    this.sound.playRarityReveal(rarity);
  }

  public setEnvironment(patch: Partial<EnvironmentSettings>): void {
    this.sound.unlock();
    this.sound.playClick(1.06);
    const next: EnvironmentSettings = { ...this.getEnvironment(), ...patch };
    this.save.environment = next;
    persistSaveData(this.save);
    this.applyEnvironmentState();
    this.emitHud();
  }

  public setHandbrake(active: boolean): void {
    this.sound.unlock();
    this.handbrakeTouch = active;
    if (active && this.phase === 'racing' && this.player.velS > 24 && !this.player.airborne) {
      this.sound.playTurboPop();
    }
  }

  public setAirGas(active: boolean): void {
    this.sound.unlock();
    this.airGasTouch = active;
  }

  public setGarageCameraPreset(preset: GarageCameraPreset): void {
    this.sound.unlock();
    this.sound.playClick(1.1);
    if (preset === 'wide') {
      this.garageZoom = 1.75;
    } else if (this.garageCameraPreset === 'wide') {
      this.garageZoom = 1.0;
    }
    this.garageCameraPreset = preset;
    this.garageLastZoomEmit = this.garageZoom;
    this.emitHud();
  }

  public adjustGarageZoom(delta: number): void {
    this.sound.unlock();
    this.sound.playClick(delta < 0 ? 1.14 : 0.95);
    this.garageZoom = Math.round(THREE.MathUtils.clamp(this.garageZoom + delta, 0.55, 2.45) * 100) / 100;
    this.garageLastZoomEmit = this.garageZoom;
    this.emitHud();
  }

  public setCarCustomization(carId: CarId, patch: Partial<Omit<CarCustomization, 'upgrades'>>): void {
    this.sound.unlock();
    this.sound.playClick(1.08);
    const prev = this.getCarCustomization(carId);
    const next: CarCustomization = {
      ...prev,
      ...patch,
      upgrades: { ...prev.upgrades },
    };
    this.save.carCustomizations = { ...(this.save.carCustomizations ?? {}), [carId]: next };
    persistSaveData(this.save);
    if (this.garageCarId === carId) this.garagePreviewCar?.applyCustomization(next);
    if (this.save.equippedCarId === carId) this.player?.visual.applyCustomization(next);
    this.emitHud();
  }

  public buyCarUpgrade(carId: CarId, key: keyof CarUpgrades): { ok: boolean; message: string } {
    this.sound.unlock();
    const meta = UPGRADE_META.find((u) => u.key === key);
    if (!meta) return { ok: false, message: 'Upgrade not found.' };
    const prev = this.getCarCustomization(carId);
    const level = prev.upgrades[key] ?? 0;
    if (level >= MAX_CAR_UPGRADE_LEVEL) return { ok: false, message: `${meta.label} already maxed!` };
    const cost = meta.costs[level];
    if (this.save.coins < cost) {
      this.sound.playImpact(0.32);
      return { ok: false, message: `Need ${cost.toLocaleString()} coins!` };
    }
    this.save.coins -= cost;
    const next: CarCustomization = {
      ...prev,
      upgrades: { ...prev.upgrades, [key]: level + 1 },
    };
    this.save.carCustomizations = { ...(this.save.carCustomizations ?? {}), [carId]: next };
    persistSaveData(this.save);
    if (this.garageCarId === carId) this.garagePreviewCar?.applyCustomization(next);
    if (this.save.equippedCarId === carId) this.player?.visual.applyCustomization(next);
    this.sound.playPurchase();
    this.effects.spawnRing(this.garageOrigin.x, this.garageOrigin.y + 0.5, this.garageOrigin.z, 0x38bdf8, 8.2);
    this.emitHud();
    return { ok: true, message: `${meta.label} upgraded to Lv.${level + 1}!` };
  }

  public equipAccessory(slot: AccessorySlot, id: string | null): void {
    this.sound.unlock();
    if (id !== null && !this.save.ownedAccessoryIds.includes(id)) return;
    this.save.equippedCosmetics = { ...this.save.equippedCosmetics, [slot]: id };
    this.syncEquippedCosmeticsToVisuals();
    persistSaveData(this.save);
    this.sound.playClick(1.14);
    this.emitHud();
  }

  public equipWinEffect(id: string): void {
    this.sound.unlock();
    if (!this.save.ownedWinEffectIds.includes(id)) return;
    this.save.equippedCosmetics = { ...this.save.equippedCosmetics, winEffect: id };
    persistSaveData(this.save);
    this.previewWinEffect(id);
    this.sound.playClick(1.14);
    this.emitHud();
  }

  public previewWinEffect(id: string): void {
    const spec = getWinEffectSpec(id);
    if (!spec) return;
    const target = this.phase === 'garage' ? this.garageOrigin : this.player.visual.root.position;
    this.effects.spawnWinEffect(target.x, target.y + 0.5, target.z, spec);
  }

  public buySecretAbility(): { ok: boolean; message: string } {
    this.sound.unlock();
    if (this.save.unlockedSpecialAbilities.includes('phantom-eclipse')) {
      this.save.equippedSpecialAbility = 'phantom-eclipse';
      persistSaveData(this.save);
      this.emitHud();
      return { ok: true, message: 'Phantom Eclipse already unlocked & equipped!' };
    }
    if (this.save.coins < SECRET_ABILITY_PRICE) {
      this.sound.playImpact(0.32);
      return { ok: false, message: `Need ${SECRET_ABILITY_PRICE.toLocaleString()} coins to unlock the secret vault.` };
    }
    this.save.coins -= SECRET_ABILITY_PRICE;
    this.save.unlockedSpecialAbilities = [...this.save.unlockedSpecialAbilities, 'phantom-eclipse'];
    this.save.equippedSpecialAbility = 'phantom-eclipse';
    persistSaveData(this.save);
    this.sound.playPurchase();
    const target = this.phase === 'garage' ? this.garageOrigin : this.player.visual.root.position;
    this.effects.spawnRing(target.x, target.y + 0.8, target.z, 0xa855f7, 9.5);
    this.effects.spawnRing(target.x, target.y + 1.4, target.z, 0x22d3ee, 7.2);
    this.effects.spawnBurst(target.x, target.y + 1.2, target.z, 26, 0xc084fc);
    this.emitHud();
    return { ok: true, message: 'Unlocked & equipped secret Phantom Eclipse!' };
  }

  public equipSpecialAbility(id: SpecialAbilityId): void {
    this.sound.unlock();
    if (id !== 'car' && !this.save.unlockedSpecialAbilities.includes(id)) return;
    this.save.equippedSpecialAbility = id;
    this.abilityCooldownTimer = 0;
    persistSaveData(this.save);
    this.sound.playClick(1.16);
    this.emitHud();
  }

  public rollNewMap(): void {
    this.sound.unlock();
    this.sound.playClick(1.12);
    this.save.mapSeed += 1;
    persistSaveData(this.save);
    this.rebuildTrackForCurrentLevel();
    this.effects.reset();
    this.resetGridPositions();
    this.syncCarVisuals(0.016);
    if (this.phase !== 'garage') {
      this.snapCameraToPlayer();
    }
    this.emitHud();
  }

  private rebuildTrackForCurrentLevel(): void {
    this.scene.remove(this.track.group);
    this.track.dispose();
    this.track = createSkyTrack(this.textures, this.save.selectedWorldId, this.save.level, this.save.mapSeed);
    this.scene.add(this.track.group);
    this.applyEnvironmentState();
    this.pendingMapRebuild = false;
  }

  public selectWorld(worldId: WorldId): void {
    this.sound.unlock();
    this.sound.playClick(1.08);
    if (this.save.selectedWorldId === worldId) return;
    this.save.selectedWorldId = worldId;
    persistSaveData(this.save);

    this.rebuildTrackForCurrentLevel();
    this.effects.reset();
    this.resetGridPositions();
    this.syncCarVisuals(0.016);
    if (this.phase !== 'garage') {
      this.snapCameraToPlayer();
    }
    this.emitHud();
  }

  public returnToMenu(): void {
    this.sound.unlock();
    this.sound.playClick(0.95);
    this.garageGroup.visible = false;
    this.phase = 'title';
    this.wheelSteerInput = 0;
    this.sound.setRainAmbient(false);
    if (this.pendingMapRebuild) {
      this.rebuildTrackForCurrentLevel();
    }
    this.effects.reset();
    this.track.resetCoins();
    this.resetGridPositions();
    this.syncCarVisuals(0.016);
    this.snapCameraToPlayer();
    this.emitHud();
  }

  public startRace(): void {
    this.sound.unlock();
    this.garageGroup.visible = false;
    // Always generate a fresh randomized circuit EVERY single race!
    this.save.mapSeed += 1;
    persistSaveData(this.save);
    this.rebuildTrackForCurrentLevel();
    this.effects.reset();
    this.track.resetCoins();
    this.phase = 'racing';
    this.raceTime = 0;
    this.takedowns = 0;
    this.tricks = 0;
    this.trickCoinsEarned = 0;
    this.raceCoins = 0;
    this.lastLapIndex = 0;
    this.lastRewards = { ...EMPTY_REWARDS };
    this.wipeoutReason = 'Slid off the sky cliff!';
    this.wheelSteerInput = 0;
    this.hyperSnapWindowTimer = 0;
    this.lastBoostDir = 0;
    this.curbLaunchCooldown = 0;
    this.skyBorderCooldown = 0;
    this.driftCombo = 0;
    this.comboTimer = 0;
    this.justLandedTimer = 0;
    this.megaHopCooldown = 0;
    this.phaseBlinkTimer = 0;
    this.phaseBlinkCooldown = 0;
    this.lastGroundFlickDir = 0;
    this.lastGroundFlickTimer = 0;
    this.airRollSeqCount = 0;
    this.airRollLastDir = 0;
    this.barrelRollActive = false;
    this.barrelRollProgress = 0;
    this.barrelRollCooldown = 0;
    this.apexPerfectCooldown = 0;
    this.slipCancelCooldown = 0;
    this.ghostVaultCooldown = 0;
    this.airVaultLastDir = 0;
    this.airVaultTimer = 0;
    this.voidRewindTimer = 0;
    this.voidRewindSeq = 0;
    this.voidRewindCooldown = 0;
    this.slipstreamTimer = 0;
    this.slipstreamActive = false;
    this.timeSlipTimer = 0;
    this.abilityCooldownTimer = 0;
    this.abilityActiveTimer = 0;
    this.activeAbilityId = '';
    this.liveDriftScore = 0;
    this.driftDuration = 0;
    this.driftMultiplier = 1;
    this.lastDriftSign = 0;
    this.driftLabel = '';
    this.driftBonusTag = '';
    this.driftBonusTagTimer = 0;
    this.raceDriftScore = 0;
    this.driftBankDecayTimer = 0;
    this.nearMissCount = 0;
    this.nearMissCooldowns.clear();
    this.feverCharge = 0;
    this.feverActiveTimer = 0;
    this.handbrakeTouch = false;
    this.handbrakeKey = false;
    this.airGasTouch = false;
    this.keysUp = false;
    this.keysDown = false;
    this.player.visual.setGhostMode(false);
    this.sound.setRainAmbient(this.getEnvironment().weather === 'rain');
    this.resetGridPositions();
    if (this.isBossRaceActive) {
      this.activeChallenge = {
        kind: 'boss',
        title: `Beat ${this.activeBossName.replace('BOSS · ', '')}`,
        target: 1,
        progress: 0,
        done: false,
      };
      this.callbacks.onPopup({
        id: this.popupSeq++,
        label: 'BOSS BATTLE · 3 LAPS!',
        sublabel: this.activeBossName,
        tone: 'pink',
      });
    } else {
      const pick = (this.save.level + this.save.mapSeed) % 4;
      this.activeChallenge =
        pick === 0
          ? { kind: 'drift', title: 'Score 2,500 Drift', target: 2500, progress: 0, done: false }
          : pick === 1
            ? { kind: 'tricks', title: 'Land 2 Stunts', target: 2, progress: 0, done: false }
            : pick === 2
              ? { kind: 'nearmiss', title: '2 Near-Misses', target: 2, progress: 0, done: false }
              : { kind: 'coins', title: 'Grab 18 Coins', target: 18, progress: 0, done: false };
    }
    this.syncCarVisuals(0.016);
    this.snapCameraToPlayer();
    this.emitHud();
  }

  public openGarage(): void {
    this.sound.unlock();
    this.sound.playClick(1.1);
    if (this.phase !== 'garage') {
      this.returnPhaseFromGarage = this.phase === 'racing' ? 'title' : this.phase;
    }
    this.phase = 'garage';
    this.garageCarId = this.save.equippedCarId;
    this.garageCameraPreset = 'overview';
    this.garageZoom = 1.0;
    this.garageLastZoomEmit = 1.0;
    this.garagePointers.clear();
    this.garagePinchDist = 0;
    this.garageGroup.visible = true;
    this.garageVelRotY = 0.6;
    this.garageCamPos.set(this.garageOrigin.x, this.garageOrigin.y + 4.1, this.garageOrigin.z + 11.8);
    this.garageCamLook.set(this.garageOrigin.x, this.garageOrigin.y + 0.4, this.garageOrigin.z);
    this.sound.setRainAmbient(false);
    this.refreshGaragePreviewCar();
    this.emitHud();
  }

  public closeGarage(): void {
    this.sound.unlock();
    this.sound.playClick(0.92);
    this.garageGroup.visible = false;
    this.phase = this.returnPhaseFromGarage;
    if (this.phase === 'title') {
      this.resetGridPositions();
      this.syncCarVisuals(0.016);
      this.snapCameraToPlayer();
    }
    this.emitHud();
  }

  public selectGarageCar(carId: CarId): void {
    this.sound.unlock();
    this.sound.playClick(1.05);
    this.garageCarId = carId;
    this.garageVelRotY = 0.9;
    this.refreshGaragePreviewCar();
    this.emitHud();
  }

  public buyOrEquipCar(carId: CarId): boolean {
    this.sound.unlock();
    const spec = getCarSpec(carId);
    const unlocked = this.save.unlockedCarIds.includes(carId);

    if (unlocked) {
      this.save.equippedCarId = carId;
      persistSaveData(this.save);
      this.rebuildPlayerVisual(carId);
      this.sound.playClick(1.25);
      this.emitHud();
      return true;
    }

    if (spec.ownerExclusive) {
      this.sound.playImpact(0.35);
      return false;
    }

    if (this.save.level >= spec.unlockLevel && this.save.coins >= spec.price) {
      this.save.coins -= spec.price;
      this.save.unlockedCarIds = [...this.save.unlockedCarIds, carId];
      this.save.equippedCarId = carId;
      persistSaveData(this.save);
      this.rebuildPlayerVisual(carId);
      this.sound.playPurchase();
      this.garageVelRotY = 3.2;
      this.emitHud();
      return true;
    }

    this.sound.playImpact(0.35);
    return false;
  }

  public toggleMute(): boolean {
    this.sound.unlock();
    const m = this.sound.toggleMute();
    this.emitHud();
    return m;
  }

  public toggleMusic(): boolean {
    this.sound.unlock();
    const on = this.sound.toggleMusic();
    this.emitHud();
    return on;
  }

  public setGraphicsSettings(patch: Partial<GraphicsSettings>): void {
    this.sound.unlock();
    this.sound.playClick(1.06);
    const next: GraphicsSettings = { ...this.save.graphics, ...patch };
    const qualityChanged = next.quality !== this.save.graphics.quality || next.fpsTarget !== this.save.graphics.fpsTarget;
    this.save.graphics = next;
    persistSaveData(this.save);
    if (qualityChanged || !next.autoScale) {
      this.dynamicScale = 1.0;
      this.scaleSampleMs = 0;
      this.scaleSampleFrames = 0;
      this.scaleHoldTimer = 0;
    }
    this.applyGraphicsSettings(next, true);
    this.emitHud();
  }

  public setDrivingSettings(patch: Partial<DrivingSettings>): void {
    this.sound.unlock();
    this.sound.playClick(1.02);
    this.save.driving = { ...this.save.driving, ...patch };
    persistSaveData(this.save);
    this.emitHud();
  }

  public setHapticsSettings(patch: Partial<HapticsSettings>): void {
    this.sound.unlock();
    const next: HapticsSettings = { ...this.getHaptics(), ...patch };
    this.save.haptics = next;
    haptics.setSettings(next);
    haptics.trigger('tap');
    persistSaveData(this.save);
    this.emitHud();
  }

  public setAudioSettings(patch: Partial<AudioSettings>): void {
    this.sound.unlock();
    const next: AudioSettings = { ...this.getAudio(), ...patch };
    this.save.audio = next;
    this.sound.setAudioSettings(next);
    persistSaveData(this.save);
    this.emitHud();
  }

  public setCameraSettings(patch: Partial<CameraSettings>): void {
    this.sound.unlock();
    this.sound.playClick(1.05);
    this.save.camera = { ...this.getCameraSettings(), ...patch };
    persistSaveData(this.save);
    this.emitHud();
  }

  public setGameplaySettings(patch: Partial<GameplaySettings>): void {
    this.sound.unlock();
    this.sound.playClick(1.05);
    this.save.gameplay = { ...this.getGameplay(), ...patch };
    persistSaveData(this.save);
    this.emitHud();
  }

  public setOverlaySettings(patch: Partial<OverlaySettings>): void {
    const next: OverlaySettings = { ...this.getOverlay(), ...patch };
    this.save.overlay = next;
    // Keep legacy showFps synced with overlay.enabled so toggle stays consistent everywhere
    if (patch.enabled !== undefined && this.save.graphics.showFps !== patch.enabled) {
      this.save.graphics = { ...this.save.graphics, showFps: patch.enabled };
    }
    this.markSaveDirty();
    this.emitHud();
  }

  public resetOverlayPosition(): void {
    this.sound.unlock();
    this.sound.playClick(1.0);
    this.save.overlay = { ...this.getOverlay(), offsetX: 0, offsetY: 0 };
    persistSaveData(this.save);
    this.emitHud();
  }

  public applyPerfAssistantAction(actionId: PerfAssistantActionId): void {
    this.sound.unlock();
    this.sound.playClick(1.1);
    if (actionId === 'normal-particles') {
      this.setGraphicsSettings({ particles: 'normal' });
    } else if (actionId === 'disable-shadows') {
      this.setGraphicsSettings({ shadows: false });
    } else if (actionId === 'lower-scale') {
      this.setGraphicsSettings({ quality: 'hd', autoScale: true });
    } else if (actionId === 'cap-60') {
      this.setGraphicsSettings({ fpsTarget: 60 });
    }
  }

  public getSaveSnapshot(): SaveData {
    return sanitizeSaveData(this.save);
  }

  public importSaveData(nextSave: SaveData, mode: 'merge' | 'replace' = 'merge'): SaveData {
    const prevWorld = this.save.selectedWorldId;
    const prevLevel = this.save.level;
    const prevSeed = this.save.mapSeed;

    const merged =
      mode === 'merge'
        ? mergeSaveData(this.save, nextSave, 'richer')
        : sanitizeSaveData(nextSave);

    this.save = merged;
    this.unlockEligibleLevelTitles(false);
    this.applyPrivilegedTitleRewards(false);
    this.garageCarId = this.save.equippedCarId;
    this.saveDirty = false;
    this.saveFlushAccum = 0;

    this.applyGraphicsSettings(this.save.graphics, true);
    this.sound.setAudioSettings(this.getAudio());
    haptics.setSettings(this.getHaptics());

    if (
      this.phase === 'title' &&
      (prevWorld !== this.save.selectedWorldId || prevLevel !== this.save.level || prevSeed !== this.save.mapSeed)
    ) {
      this.rebuildTrackForCurrentLevel();
    } else {
      this.applyEnvironmentState();
    }

    this.rebuildPlayerVisual(this.save.equippedCarId);
    this.refreshGaragePreviewCar();
    this.syncEquippedCosmeticsToVisuals();
    persistSaveData(this.save);
    this.emitHud();
    return this.getSaveSnapshot();
  }

  public triggerAbility(): void {
    if (this.phase !== 'racing' || this.player.falling || this.abilityCooldownTimer > 0) return;
    this.sound.unlock();
    haptics.trigger('ability');
    const ab = resolveEffectiveAbility(this.save.equippedCarId, this.save.equippedSpecialAbility);
    this.abilityCooldownTimer = ab.cooldownSec;
    this.abilityActiveTimer = ab.durationSec;
    this.activeAbilityId = ab.id;

    const p = this.player;
    const px = p.visual.root.position.x;
    const py = p.visual.root.position.y;
    const pz = p.visual.root.position.z;
    const colorNum = this.getAbilityColorNum(ab.colorHex);

    if (ab.id === 'sovereign-overdrive' || ab.id === 'royal-judgment') {
      // Rare OP Owner ability: shockwave blast + ghost warp + 1.72× Hyper-Snap + rival slow + instant full charge + Fever!
      const halfLen = this.track.totalLength * 0.5;
      for (const r of this.cars) {
        if (r.isPlayer || r.falling || r.takenDown) continue;
        let ds = r.totalS - p.totalS;
        if (ds > halfLen) ds -= this.track.totalLength;
        if (ds < -halfLen) ds += this.track.totalLength;
        const dl = r.lateral - p.lateral;
        if (Math.hypot(ds, dl) < 26) {
          r.velLat += (dl >= 0 ? 1 : -1) * 34;
          r.knockedByPlayerTimer = 3.2;
        }
      }
      this.phaseBlinkTimer = Math.max(this.phaseBlinkTimer, 1.6);
      this.timeSlipTimer = Math.max(this.timeSlipTimer, 3.4);
      p.visual.setGhostMode(true);
      p.totalS += ab.id === 'royal-judgment' ? 24 : 18;
      p.boostTimer = Math.max(p.boostTimer, 3.4);
      p.hyperSnapTimer = Math.max(p.hyperSnapTimer, 2.4);
      p.driftCharge = 1;
      p.driftCharged = true;
      p.trimPrimeTimer = Math.max(p.trimPrimeTimer, 3.6);
      this.feverCharge = 1;
      this.feverActiveTimer = Math.max(this.feverActiveTimer, 8.0);
      this.effects.spawnRing(px, py, pz, 0xfde047, 13.5);
      this.effects.spawnRing(px, py + 0.9, pz, 0xf43f5e, 10.5);
      this.effects.spawnRing(px, py + 1.8, pz, 0xffffff, 8.2);
      this.effects.spawnBurst(px, py + 1.0, pz, 32, 0xfde047);
      this.effects.spawnBurst(px, py + 1.4, pz, 18, 0xf43f5e);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.56);
      this.sound.playHyperSnap();
    } else if (ab.id === 'phantom-eclipse') {
      // Secret Shop ability: massive +34m void warp + eclipse vortex slow + 1.62× surge + +80% drift charge!
      this.phaseBlinkTimer = Math.max(this.phaseBlinkTimer, 1.35);
      this.timeSlipTimer = Math.max(this.timeSlipTimer, 3.0);
      p.visual.setGhostMode(true);
      this.effects.spawnRing(px, py, pz, 0xa855f7, 10.8);
      this.effects.spawnRing(px, py + 0.6, pz, 0x22d3ee, 8.4);
      p.totalS += 34;
      const arrSm = this.track.sampleAtS(p.totalS, this._lookSample);
      this.effects.spawnRing(
        arrSm.pos.x + arrSm.right.x * p.lateral,
        arrSm.pos.y + arrSm.right.y * p.lateral,
        arrSm.pos.z + arrSm.right.z * p.lateral,
        0xa855f7,
        11.2,
      );
      p.boostTimer = Math.max(p.boostTimer, 2.8);
      p.hyperSnapTimer = Math.max(p.hyperSnapTimer, 1.8);
      p.driftCharge = Math.min(1, p.driftCharge + 0.8);
      if (p.driftCharge >= 1) p.driftCharged = true;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.44);
      this.sound.playPhaseBlink();
    } else if (ab.id === 'quick-kick') {
      p.boostTimer = Math.max(p.boostTimer, 1.05);
      p.velS = Math.max(p.velS + 14, 72);
      this.effects.spawnRing(px, py + 0.35, pz, 0xf97316, 7.6);
      this.effects.spawnRing(px, py + 0.7, pz, 0xfde047, 5.2);
      this.effects.spawnBurst(px, py + 0.5, pz, 16, 0xf97316);
      this.sound.playAbility(1.04);
    } else if (ab.id === 'torque-shove' || ab.id === 'surge-pulse') {
      const range = ab.id === 'surge-pulse' ? 14.0 : 11.5;
      const pushStr = ab.id === 'surge-pulse' ? 24 : 20;
      for (const r of this.cars) {
        if (r.isPlayer || r.falling || r.takenDown) continue;
        let ds = r.totalS - p.totalS;
        const halfLen = this.track.totalLength * 0.5;
        if (ds > halfLen) ds -= this.track.totalLength;
        if (ds < -halfLen) ds += this.track.totalLength;
        const dl = r.lateral - p.lateral;
        if (Math.hypot(ds, dl) < range) {
          const sign = dl >= 0 ? 1 : -1;
          r.velLat += sign * pushStr;
          r.knockedByPlayerTimer = 2.2;
        }
      }
      p.boostTimer = Math.max(p.boostTimer, ab.durationSec);
      this.effects.spawnRing(px, py + 0.35, pz, colorNum, range * 0.75);
      this.effects.spawnRing(px, py + 0.85, pz, 0xffffff, range * 0.45);
      this.effects.spawnBurst(px, py + 0.5, pz, 18, colorNum);
      this.sound.playAbility(0.86);
    } else if (ab.id === 'volt-regen') {
      p.driftCharge = Math.min(1, p.driftCharge + 0.65);
      if (p.driftCharge >= 1) p.driftCharged = true;
      p.boostTimer = Math.max(p.boostTimer, 0.55);
      this.effects.spawnRing(px, py + 0.3, pz, 0x22d3ee, 8.2);
      this.effects.spawnRing(px, py + 0.9, pz, 0x4ade80, 5.8);
      this.effects.spawnBurst(px, py + 0.6, pz, 16, 0x22d3ee);
      this.sound.playAbility(1.22);
    } else if (ab.id === 'bumper-guard' || ab.id === 'micro-slip') {
      if (ab.id === 'micro-slip') {
        p.trimPrimeTimer = Math.max(p.trimPrimeTimer, 2.8);
      }
      this.effects.spawnRing(px, py + 0.4, pz, colorNum, 7.8);
      this.effects.spawnRing(px, py + 1.0, pz, 0xffffff, 5.4);
      this.sound.playAbility(0.95);
    } else if (ab.id === 'drs-flap' || ab.id === 'slipstream') {
      p.boostTimer = Math.max(p.boostTimer, Math.max(0.95, ab.durationSec * 0.58));
      p.velS = Math.max(p.velS + 10, 74);
      if (ab.id === 'slipstream') {
        p.trimPrimeTimer = Math.max(p.trimPrimeTimer, 2.8);
        if (p.airborne || p.skyFloating) {
          p.velY = Math.max(p.velY, 8.2);
        }
      }
      this.effects.spawnRing(px - 1.6, py + 0.5, pz, colorNum, 5.6);
      this.effects.spawnRing(px + 1.6, py + 0.5, pz, colorNum, 5.6);
      this.effects.spawnBurst(px, py + 0.5, pz, 16, colorNum);
      this.sound.playAbility(1.18);
    } else if (ab.id === 'star-blink') {
      this.phaseBlinkTimer = Math.max(this.phaseBlinkTimer, 0.65);
      p.visual.setGhostMode(true);
      this.effects.spawnRing(px, py, pz, colorNum, 7.2);
      this.effects.spawnRing(px, py + 0.8, pz, 0xffffff, 4.8);
      p.totalS += 18;
      this.sound.playPhaseBlink();
    } else if (ab.id === 'thermal-hop') {
      p.trimPrimeTimer = Math.max(p.trimPrimeTimer, 2.6);
      p.trimBoostTimer = Math.max(p.trimBoostTimer, 2.2);
      p.boostTimer = Math.max(p.boostTimer, 1.1);
      if (!p.airborne && !p.skyFloating) {
        // Ground activation: high-flying launch to drop right onto the next Evade ramp!
        p.airborne = true;
        p.airTime = 0;
        p.airSpinDeg = 0;
        p.airSpinAwarded = false;
        p.velY = 19.6;
        p.airPeakHeight = Math.max(p.airPeakHeight, p.heightAboveRoad);
        p.squashY = 0.62;
        this.effects.spawnRing(px, py + 0.1, pz, 0xfb923c, 9.6);
        this.effects.spawnRing(px, py + 0.7, pz, 0xfde047, 6.8);
        this.effects.spawnBurst(px, py + 0.3, pz, 24, 0xf97316);
        this.sound.playMegaHop();
      } else {
        // Mid-air activation: explosive Trim Slam dive into a ramp for a MONSTER Evade rebound!
        p.velY = Math.min(p.velY, -28.0);
        p.squashY = 0.72;
        this.effects.spawnRing(px, py + 0.4, pz, 0xf97316, 10.2);
        this.effects.spawnRing(px, py + 1.1, pz, 0xfde047, 6.8);
        this.effects.spawnBurst(px, py + 0.5, pz, 26, 0xfb923c);
        this.sound.playTrimSlam();
      }
    } else if (ab.id === 'magnet-pull') {
      p.driftCharge = Math.min(1, p.driftCharge + 0.2);
      this.effects.spawnRing(px, py + 0.35, pz, 0xfde047, 9.6);
      this.effects.spawnRing(px, py + 0.7, pz, 0x38bdf8, 6.4);
      this.sound.playAbility(1.28);
    } else if (ab.id === 'warp-surge') {
      this.phaseBlinkTimer = Math.max(this.phaseBlinkTimer, 1.1);
      p.visual.setGhostMode(true);
      p.totalS += 26;
      p.boostTimer = Math.max(p.boostTimer, 1.35);
      p.trimPrimeTimer = Math.max(p.trimPrimeTimer, 2.6);
      p.airborne = true;
      p.airTime = 0;
      p.heightAboveRoad = Math.max(p.heightAboveRoad, 3.2);
      p.velY = Math.max(p.velY, 10.5);
      this.effects.spawnRing(px, py, pz, colorNum, 9.4);
      this.effects.spawnRing(px, py + 0.9, pz, 0x38bdf8, 6.8);
      this.sound.playPhaseBlink();
    } else if (ab.id === 'time-slip') {
      this.timeSlipTimer = 2.8;
      p.driftCharge = Math.min(1, p.driftCharge + 0.55);
      if (p.driftCharge >= 1) p.driftCharged = true;
      this.effects.spawnRing(px, py + 0.2, pz, colorNum, 12.2);
      this.effects.spawnRing(px, py + 0.8, pz, 0xfde047, 8.4);
      this.effects.spawnRing(px, py + 1.4, pz, 0xffffff, 5.4);
      this.sound.playAbility(0.78);
    } else if (ab.id === 'apex-nova') {
      for (const r of this.cars) {
        if (r.isPlayer || r.falling || r.takenDown) continue;
        let ds = r.totalS - p.totalS;
        const halfLen = this.track.totalLength * 0.5;
        if (ds > halfLen) ds -= this.track.totalLength;
        if (ds < -halfLen) ds += this.track.totalLength;
        const dl = r.lateral - p.lateral;
        if (Math.hypot(ds, dl) < 18) {
          r.velLat += (dl >= 0 ? 1 : -1) * 28;
          r.knockedByPlayerTimer = 2.6;
        }
      }
      p.boostTimer = Math.max(p.boostTimer, 1.8);
      p.hyperSnapTimer = Math.max(p.hyperSnapTimer, 1.0);
      this.effects.spawnRing(px, py, pz, 0xfde047, 12.4);
      this.effects.spawnRing(px, py + 0.8, pz, 0xf43f5e, 9.0);
      this.effects.spawnBurst(px, py + 0.8, pz, 22, 0xfde047);
      this.sound.playHyperSnap();
    }

    this.shakeIntensity = Math.max(this.shakeIntensity, 0.28);
    this.callbacks.onBoostBurst(
      ab.id === 'sovereign-overdrive' || ab.id === 'royal-judgment' ? 'snap' : ab.id === 'phantom-eclipse' ? 'blink' : 'ability',
    );
    this.effects.spawnRing(px, py, pz, colorNum, 6.8);
    this.effects.spawnBurst(px, py + 0.5, pz, this.save.graphics.particles === 'max' ? 16 : 9, colorNum);
    this.callbacks.onPopup({
      id: this.popupSeq++,
      label: ab.name.toUpperCase(),
      sublabel:
        ab.id === 'sovereign-overdrive' || ab.id === 'royal-judgment'
          ? 'OWNER OVERDRIVE'
          : ab.id === 'phantom-eclipse'
            ? 'SECRET ECLIPSE'
            : 'ABILITY ACTIVE',
      tone:
        ab.id === 'sovereign-overdrive' || ab.id === 'royal-judgment'
          ? 'gold'
          : ab.id === 'phantom-eclipse'
            ? 'purple'
            : 'cyan',
    });
  }

  private computePresetRatio(settings: GraphicsSettings, w: number, h: number): number {
    if (isSoftwareGl) return 1;
    const preset = getQualityPreset(settings.quality);
    const dpr = window.devicePixelRatio || 1;
    if (settings.quality === '4k') {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const maxRb = Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096);
      const safeCap = Math.min(3.0, maxRb / Math.max(1, Math.max(w, h)));
      return Math.max(1.5, Math.min(safeCap, Math.max(dpr, preset.targetPixelRatio)));
    }
    return Math.min(Math.max(1, dpr), preset.targetPixelRatio);
  }

  private applyPixelRatioOnly(): void {
    if (isSoftwareGl) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const baseRatio = this.computePresetRatio(this.save.graphics, w, h);
    const ratio = Math.round(Math.max(0.72, baseRatio * this.dynamicScale) * 100) / 100;
    if (Math.abs(ratio - this.lastAppliedRatio) < 0.02 && w === this.lastAppliedW && h === this.lastAppliedH) {
      return;
    }
    this.lastAppliedRatio = ratio;
    this.lastAppliedW = w;
    this.lastAppliedH = h;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.renderWidth = Math.round(w * ratio);
    this.renderHeight = Math.round(h * ratio);
  }

  private updateAutoScaler(frameDeltaMs: number): void {
    if (isSoftwareGl || !this.save.graphics.autoScale || this.phase !== 'racing') return;
    // Ignore GC/tab-switch outlier spikes so we never thrash WebGL framebuffer allocations mid-race
    if (frameDeltaMs <= 0 || frameDeltaMs > 40) return;

    this.scaleSampleMs += frameDeltaMs;
    this.scaleSampleFrames += 1;
    if (this.scaleHoldTimer > 0) {
      this.scaleHoldTimer = Math.max(0, this.scaleHoldTimer - frameDeltaMs * 0.001);
    }

    // Responsive 700ms rolling window with 1.6s hysteresis cooldown keeps 60/120 FPS locked smoothly
    if (this.scaleSampleMs < 700) return;
    const avgMs = this.scaleSampleMs / this.scaleSampleFrames;
    this.scaleSampleMs = 0;
    this.scaleSampleFrames = 0;
    if (this.scaleHoldTimer > 0) return;

    const target = this.save.graphics.fpsTarget;
    const dropThreshold = target === 120 ? 9.8 : 18.8;
    const raiseThreshold = target === 120 ? 6.9 : 13.0;

    if (avgMs > dropThreshold && this.dynamicScale > 0.68) {
      this.dynamicScale = Math.max(0.68, Math.round((this.dynamicScale - 0.08) * 100) / 100);
      this.scaleHoldTimer = 1.6;
      this.applyPixelRatioOnly();
    } else if (avgMs < raiseThreshold && this.dynamicScale < 1.0) {
      this.dynamicScale = Math.min(1.0, Math.round((this.dynamicScale + 0.06) * 100) / 100);
      this.scaleHoldTimer = 2.6;
      this.applyPixelRatioOnly();
    }
  }

  private applyGraphicsSettings(settings: GraphicsSettings, rebuildShadows: boolean): void {
    const preset = getQualityPreset(settings.quality);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const baseRatio = this.computePresetRatio(settings, w, h);
    const targetRatio = isSoftwareGl
      ? 1
      : Math.round(Math.max(0.72, baseRatio * (settings.autoScale ? this.dynamicScale : 1)) * 100) / 100;

    if (Math.abs(targetRatio - this.lastAppliedRatio) >= 0.02 || w !== this.lastAppliedW || h !== this.lastAppliedH) {
      this.lastAppliedRatio = targetRatio;
      this.lastAppliedW = w;
      this.lastAppliedH = h;
      this.renderer.setPixelRatio(targetRatio);
      this.renderer.setSize(w, h, false);
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderWidth = Math.round(w * targetRatio);
      this.renderHeight = Math.round(h * targetRatio);
    }
    this.renderer.toneMappingExposure = preset.exposure;

    const enableShadows = !isSoftwareGl && settings.shadows;
    this.renderer.shadowMap.enabled = enableShadows;
    this.keyLight.castShadow = enableShadows;
    // Always throttle shadow map updates instead of every single frame for silky high FPS on iPad & desktop
    this.renderer.shadowMap.autoUpdate = false;

    if (enableShadows && (rebuildShadows || this.keyLight.shadow.mapSize.width !== preset.shadowMapSize)) {
      const sz = preset.shadowMapSize;
      if (this.keyLight.shadow.mapSize.width !== sz) {
        this.keyLight.shadow.mapSize.set(sz, sz);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.rimLight.intensity = settings.quality === '4k' ? 0.92 : settings.quality === 'ultra' ? 0.8 : 0.68;
  }

  private markSaveDirty(): void {
    this.saveDirty = true;
  }

  private flushSaveIfDirty(): void {
    if (!this.saveDirty) return;
    this.saveDirty = false;
    this.saveFlushAccum = 0;
    persistSaveData(this.save);
  }

  // --- EVENTS ---

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handleCanvasPointerDown, { passive: false });
    dom.addEventListener('wheel', this.handleCanvasWheel, { passive: false });
    window.addEventListener('pointermove', this.handleCanvasPointerMove, { passive: false });
    window.addEventListener('pointerup', this.handleCanvasPointerUp, { passive: false });
    window.addEventListener('pointercancel', this.handleCanvasPointerUp, { passive: false });
    window.addEventListener('pagehide', this.handlePageHide);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    dom.addEventListener('webglcontextlost', this.handleContextLost, false);
  }

  private handleOrientationChange = (): void => {
    this.handleResize();
    if (this.orientTimer !== null) window.clearTimeout(this.orientTimer);
    this.orientTimer = window.setTimeout(() => {
      this.orientTimer = null;
      this.handleResize();
    }, 180);
  };

  private handlePageHide = (): void => {
    this.flushSaveIfDirty();
  };

  private handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') this.flushSaveIfDirty();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.applyGraphicsSettings(this.save.graphics, false);
    this.emitHud();
  };

  private handleCanvasPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (this.phase === 'garage') {
      this.garagePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.garagePointers.size === 1) {
        this.garageDragging = true;
        this.garagePointerId = e.pointerId;
        this.garageLastX = e.clientX;
        this.garageVelRotY = 0;
      } else if (this.garagePointers.size >= 2) {
        this.garageDragging = false;
        this.garagePointerId = null;
        const pts = Array.from(this.garagePointers.values());
        this.garagePinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    }
  };

  private handleCanvasPointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'garage') return;
    if (this.garagePointers.has(e.pointerId)) {
      this.garagePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (this.garagePointers.size >= 2) {
      const pts = Array.from(this.garagePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (this.garagePinchDist > 4 && dist > 4) {
        const delta = (this.garagePinchDist - dist) * 0.0058;
        this.garageZoom = THREE.MathUtils.clamp(this.garageZoom + delta, 0.55, 2.45);
        if (Math.abs(this.garageZoom - this.garageLastZoomEmit) >= 0.03) {
          this.garageLastZoomEmit = this.garageZoom;
          this.emitHud();
        }
      }
      this.garagePinchDist = dist;
      return;
    }
    if (!this.garageDragging || e.pointerId !== this.garagePointerId) return;
    const dx = e.clientX - this.garageLastX;
    this.garageLastX = e.clientX;
    this.garageRotY += dx * 0.011;
    this.garageVelRotY = dx * 0.032;
  };

  private handleCanvasPointerUp = (e: PointerEvent): void => {
    this.garagePointers.delete(e.pointerId);
    if (this.garagePointers.size === 1) {
      const [remId, remPos] = Array.from(this.garagePointers.entries())[0];
      this.garageDragging = true;
      this.garagePointerId = remId;
      this.garageLastX = remPos.x;
      this.garagePinchDist = 0;
      return;
    }
    if (this.garagePointers.size === 0) {
      this.garageDragging = false;
      this.garagePointerId = null;
      this.garagePinchDist = 0;
      const rounded = Math.round(this.garageZoom * 100) / 100;
      if (rounded !== this.garageLastZoomEmit) {
        this.garageZoom = rounded;
        this.garageLastZoomEmit = rounded;
        this.emitHud();
      }
    }
  };

  private handleCanvasWheel = (e: WheelEvent): void => {
    if (this.phase !== 'garage') return;
    e.preventDefault();
    const step = Math.sign(e.deltaY) * 0.14;
    if (step === 0) return;
    this.garageZoom = Math.round(THREE.MathUtils.clamp(this.garageZoom + step, 0.55, 2.45) * 100) / 100;
    this.garageLastZoomEmit = this.garageZoom;
    this.emitHud();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.sound.unlock();
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keysLeft = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keysRight = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keysUp = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keysDown = true;
    if (e.code === 'Space' && this.phase === 'racing') {
      if (!this.handbrakeKey) this.sound.playTurboPop();
      this.handbrakeKey = true;
    }
    if ((e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && this.phase === 'racing') {
      this.triggerAbility();
    }
    if ((e.code === 'Space' || e.code === 'Enter') && (this.phase === 'title' || this.phase === 'victory' || this.phase === 'wipeout')) {
      this.startRace();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keysLeft = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keysRight = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keysUp = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keysDown = false;
    if (e.code === 'Space') this.handbrakeKey = false;
  };

  private getCurrentSteerTarget(): number {
    if (Math.abs(this.wheelSteerInput) > 0.01) return this.wheelSteerInput;
    let kb = 0;
    if (this.keysLeft) kb -= 1;
    if (this.keysRight) kb += 1;
    return kb;
  }

  // --- LOOP ---

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();

    // In 120 FPS mode, NEVER drop a requestAnimationFrame callback — ProMotion display jitter can arrive at 7.1ms and skipping cuts FPS to 60!
    // Only apply a gentle frame cap when the user explicitly selects 60 FPS.
    if (!isSoftwareGl && this.save.graphics.fpsTarget === 60 && this.lastFrameRenderTs > 0) {
      if (now - this.lastFrameRenderTs < 14.8) {
        this.scheduleNextFrame();
        return;
      }
    }
    this.lastFrameRenderTs = now;

    const frameDeltaMs = now - this.lastTimestamp;
    const rawDt = Math.min(Math.max(frameDeltaMs * 0.001, 0.001), 0.033);
    this.lastTimestamp = now;

    // Feed zero-allocation PerformanceMonitor (updates ~5Hz with real FPS, avg, 1% low, stability, battery & heap)
    const monitorTick = this.perfMonitor.recordFrame(rawDt, frameDeltaMs);
    if (frameDeltaMs > 0 && frameDeltaMs < 1000) {
      this.fpsSampleFrames += 1;
      this.fpsSampleAccumMs += frameDeltaMs;
      if (this.fpsSampleAccumMs >= 450) {
        this.currentFps = Math.round((this.fpsSampleFrames * 1000) / this.fpsSampleAccumMs);
        this.currentFrameMs = Math.round((this.fpsSampleAccumMs / this.fpsSampleFrames) * 10) / 10;
        this.fpsSampleFrames = 0;
        this.fpsSampleAccumMs = 0;
      }
    }
    this.updateAutoScaler(frameDeltaMs);
    if (monitorTick) {
      const ov = this.getOverlay();
      if (!isSoftwareGl && ov.autoOptimize && this.save.graphics.autoScale && this.phase === 'racing') {
        const rec = this.perfMonitor.evaluateAutoOptimize(
          0.2,
          true,
          this.save.graphics,
          this.dynamicScale,
          0.68,
          1.0,
        );
        if (rec) {
          if (rec.scaleDelta) {
            this.dynamicScale = THREE.MathUtils.clamp(
              Math.round((this.dynamicScale + rec.scaleDelta) * 100) / 100,
              0.68,
              1.0,
            );
            this.applyPixelRatioOnly();
          } else if (rec.particlesNormal && this.save.graphics.particles === 'max') {
            this.save.graphics = { ...this.save.graphics, particles: 'normal' };
            this.markSaveDirty();
          } else if (rec.disableShadows && this.save.graphics.shadows) {
            this.save.graphics = { ...this.save.graphics, shadows: false };
            this.applyGraphicsSettings(this.save.graphics, false);
            this.markSaveDirty();
          }
        }
      }
      if (this.callbacks.onPerfSnapshot) {
        const counts = this.effects.getActiveCounts();
        this.callbacks.onPerfSnapshot(
          this.perfMonitor.getSnapshot({
            renderWidth: this.renderWidth,
            renderHeight: this.renderHeight,
            renderScalePct: Math.round(this.dynamicScale * 100),
            activeParticles: counts.particles,
            activeRings: counts.rings,
            graphics: this.save.graphics,
          }),
        );
      }
    }

    // EMA-smoothed frame delta eliminates micro-stutter on variable refresh displays
    this.smoothedDt = this.smoothedDt * 0.7 + rawDt * 0.3;
    const dt = this.smoothedDt;

    this.elapsedClock += dt;

    if (this.saveDirty) {
      this.saveFlushAccum += dt;
      if (this.saveFlushAccum >= 1.2) {
        this.flushSaveIfDirty();
      }
    }

    if (this.phase === 'garage') {
      this.updateGarage(dt);
      this.updateClouds(dt);
      this.sound.updateContinuous(false, 0, 0, false, false, false, false, false);
      this.renderer.render(this.scene, this.camera);
      this.scheduleNextFrame();
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderer.render(this.scene, this.camera);
      this.scheduleNextFrame();
      return;
    }

    this.updateClouds(dt);
    this.updateCoins(dt);
    this.updateCars(dt);
    if (this.phase === 'racing') {
      this.resolveCollisions();
      this.checkCoinPickups();
      this.checkSpeedGates(dt);
      this.checkTrackFeatures(dt);
    }
    this.effects.update(dt);
    if (this.phase === 'victory') {
      this.victoryFxTimer -= dt;
      if (this.victoryFxTimer <= 0) {
        this.victoryFxTimer = 1.38;
        const winFxSpec = getWinEffectSpec(this.save.equippedCosmetics.winEffect);
        if (winFxSpec) {
          this.effects.spawnWinEffect(
            this.player.visual.root.position.x,
            this.player.visual.root.position.y + 0.55,
            this.player.visual.root.position.z,
            winFxSpec,
          );
        }
      }
    }
    this.syncCarVisuals(dt);
    this.updateCamera(dt);
    this.updateAudio();
    this.telemetryAccum += dt;
    if (this.telemetryAccum >= 0.032) {
      this.telemetryAccum = 0;
      this.emitTelemetry();
    }

    const pp = this.player.visual.root.position;
    if (this.renderer.shadowMap.enabled) {
      this.shadowFrameToggle = (this.shadowFrameToggle + 1) & 3;
      const updateShadow = this.save.graphics.quality === '4k'
        ? (this.shadowFrameToggle & 1) === 0
        : this.shadowFrameToggle === 0;
      if (updateShadow) {
        this.keyLight.position.set(pp.x + 52, pp.y + 82, pp.z + 32);
        this.keyLight.target.position.copy(pp);
        this.keyLight.target.updateMatrixWorld();
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    // Emit React HUD snapshot at ~6Hz (live speed/RPM/drift/lift stay at 30Hz via direct DOM refs)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.16) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private updateGarage(dt: number): void {
    const preset = this.garageCameraPreset;
    if (!this.garageDragging && (preset === 'overview' || preset === 'wide')) {
      this.garageRotY += this.garageVelRotY * dt + dt * 0.34;
      this.garageVelRotY = THREE.MathUtils.damp(this.garageVelRotY, 0, 4.2, dt);
    } else if (!this.garageDragging) {
      // Gently lock turntable to show off the selected close-up angle
      this.garageVelRotY = THREE.MathUtils.damp(this.garageVelRotY, 0, 6.0, dt);
      const targetAngle = preset === 'front' ? 0.38 : preset === 'rear' ? Math.PI - 0.36 : Math.PI * 0.52;
      let diff = targetAngle - this.garageRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.garageRotY += diff * Math.min(1, dt * 6.5);
    }
    this.garageTurntable.rotation.y = this.garageRotY;
    this.garagePreviewCar?.updateCosmetics(dt, this.elapsedClock);
    this.garagePreviewCar?.updateGlider(
      Boolean(this.save.equippedCosmetics.glider),
      Math.sin(this.elapsedClock * 1.45) * 0.16,
      0.72,
      dt,
      this.elapsedClock,
      true,
    );

    // Smooth cinematic camera presets (Outside / Orbit / Front / Rear / Wheels) + pinch/wheel zoom
    const isPortrait = this.camera.aspect < 1;
    let dDist = isPortrait ? 13.6 : 11.2;
    let dY = isPortrait ? 4.3 : 3.7;
    let dLookY = 0.35;
    let dFov = isPortrait ? 52 : 44;
    if (preset === 'wide') {
      dDist = isPortrait ? 13.8 : 11.4;
      dY = isPortrait ? 4.4 : 3.8;
      dLookY = 0.55;
      dFov = isPortrait ? 54 : 47;
    } else if (preset === 'front') {
      dDist = isPortrait ? 9.8 : 7.8;
      dY = 2.4;
      dLookY = 0.85;
      dFov = 42;
    } else if (preset === 'rear') {
      dDist = isPortrait ? 9.6 : 7.6;
      dY = 2.55;
      dLookY = 0.9;
      dFov = 44;
    } else if (preset === 'wheels') {
      dDist = isPortrait ? 8.2 : 6.4;
      dY = 1.45;
      dLookY = 0.52;
      dFov = 40;
    }
    dDist *= this.garageZoom;
    dY *= 0.45 + 0.55 * this.garageZoom;
    if (this.garageZoom > 1.2) {
      dFov += Math.min(8, (this.garageZoom - 1.2) * 5.5);
    }
    const swayX = Math.sin(this.elapsedClock * 0.65) * 0.25;
    this._desiredCamPos.set(this.garageOrigin.x + swayX, this.garageOrigin.y + dY, this.garageOrigin.z + dDist);
    this._desiredCamLook.set(this.garageOrigin.x, this.garageOrigin.y + dLookY, this.garageOrigin.z);
    this.garageCamPos.lerp(this._desiredCamPos, 1 - Math.exp(-7.5 * dt));
    this.garageCamLook.lerp(this._desiredCamLook, 1 - Math.exp(-8.5 * dt));
    this.camera.position.copy(this.garageCamPos);
    this.camera.lookAt(this.garageCamLook);

    this.camFov = THREE.MathUtils.damp(this.camFov, dFov, 6, dt);
    if (Math.abs(this.camFov - this.camera.fov) > 0.04) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }

    // Spotlight key stays crisp on turntable
    this.keyLight.position.set(this.garageOrigin.x + 28, this.garageOrigin.y + 42, this.garageOrigin.z + 24);
    this.keyLight.target.position.copy(this.garageOrigin);
    this.keyLight.target.updateMatrixWorld();
  }

  private updateClouds(dt: number): void {
    this.track.updateAtmosphere(dt, this.elapsedClock);
    // Lightweight pooled 3D rain streaks following camera
    if (this.rainLines && this.rainLines.visible && this.rainPositions) {
      const pos = this.rainPositions;
      const cx = this.camera.position.x;
      const cy = this.camera.position.y;
      const cz = this.camera.position.z;
      const drop = 56 * dt;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        let x = pos[idx];
        let y = pos[idx + 1] - drop;
        let z = pos[idx + 2];
        if (y < cy - 14 || Math.abs(x - cx) > 36 || Math.abs(z - cz) > 36) {
          x = cx + (Math.random() - 0.5) * 68;
          y = cy + 16 + Math.random() * 20;
          z = cz + (Math.random() - 0.5) * 68;
        }
        pos[idx] = x;
        pos[idx + 1] = y;
        pos[idx + 2] = z;
        pos[idx + 3] = x - 0.32;
        pos[idx + 4] = y - 2.6;
        pos[idx + 5] = z - 0.24;
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private gainFever(amount: number): void {
    if (this.phase !== 'racing' || this.feverActiveTimer > 0) return;
    const nitrousLv = this.player ? this.getCarCustomization(this.player.carId).upgrades.nitrous : 0;
    this.feverCharge = Math.min(1, this.feverCharge + amount * (1 + nitrousLv * 0.09));
    if (this.feverCharge >= 1) {
      this.feverActiveTimer = 8.0 + nitrousLv * 0.5;
      this.callbacks.onBoostBurst('snap');
      this.sound.playHyperSnap();
      haptics.trigger('boost');
      const px = this.player.visual.root.position.x;
      const py = this.player.visual.root.position.y;
      const pz = this.player.visual.root.position.z;
      this.effects.spawnRing(px, py, pz, 0xfacc15, 10.2);
      this.effects.spawnRing(px, py + 0.6, pz, 0xf97316, 7.6);
      this.effects.spawnBurst(px, py + 0.8, pz, 22, 0xfde047);
      this.callbacks.onPopup({
        id: this.popupSeq++,
        label: 'FEVER OVERDRIVE!',
        sublabel: '1.5× DRIFT + AUTO MAGNET',
        tone: 'gold',
      });
    }
  }

  private updateChallengeProgress(): void {
    const ch = this.activeChallenge;
    if (ch.done || this.phase !== 'racing') return;
    if (ch.kind === 'drift') {
      ch.progress = Math.round(this.raceDriftScore + this.liveDriftScore);
    } else if (ch.kind === 'tricks') {
      ch.progress = this.tricks;
    } else if (ch.kind === 'nearmiss') {
      ch.progress = this.nearMissCount;
    } else if (ch.kind === 'coins') {
      ch.progress = this.raceCoins;
    } else {
      return;
    }
    if (ch.progress >= ch.target) {
      ch.done = true;
      ch.progress = ch.target;
      this.trickCoinsEarned += 75;
      this.raceCoins += 75;
      this.save.coins += 75;
      this.markSaveDirty();
      this.sound.playPurchase();
      const px = this.player.visual.root.position.x;
      const py = this.player.visual.root.position.y;
      const pz = this.player.visual.root.position.z;
      this.effects.spawnRing(px, py, pz, 0x34d399, 8.6);
      this.callbacks.onPopup({
        id: this.popupSeq++,
        label: 'BOUNTY CLEAR! +75',
        sublabel: ch.title.toUpperCase(),
        tone: 'emerald',
      });
    }
  }

  private checkTrackFeatures(dt: number): void {
    if (this.player.falling) return;
    const ws = this.track.wrapS(this.player.totalS);
    const px = this.player.visual.root.position.x;
    const py = this.player.visual.root.position.y;
    const pz = this.player.visual.root.position.z;

    for (const pad of this.track.boostPads) {
      if (pad.cooldown > 0) pad.cooldown = Math.max(0, pad.cooldown - dt);
      let ds = Math.abs(ws - pad.s);
      if (ds > this.track.totalLength * 0.5) ds = this.track.totalLength - ds;
      if (
        pad.cooldown <= 0 &&
        ds < 4.8 &&
        Math.abs(this.player.lateral - pad.lateral) < pad.halfWidth + 1.35 &&
        this.player.heightAboveRoad < 1.3
      ) {
        pad.cooldown = 2.6;
        this.player.boostTimer = Math.max(this.player.boostTimer, 1.25);
        this.player.velS = Math.max(this.player.velS, 80);
        this.gainFever(0.18);
        this.sound.playBoostWhoosh();
        haptics.trigger('boost');
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
        this.callbacks.onBoostBurst('boost');
        this.effects.spawnRing(px, py, pz, 0x22d3ee, 6.8);
        this.callbacks.onPopup({
          id: this.popupSeq++,
          label: 'NITRO PAD!',
          sublabel: 'TURBO SURGE',
          tone: 'cyan',
        });
      }
      const nextOp = pad.cooldown > 2.0 ? 1.0 : 0.72 + Math.sin(this.elapsedClock * 6 + pad.id) * 0.22;
      if (Math.abs(pad.mat.opacity - nextOp) > 0.02) pad.mat.opacity = nextOp;
    }

    for (const tr of this.track.trickRings) {
      if (tr.cooldown > 0) tr.cooldown = Math.max(0, tr.cooldown - dt);
      tr.mesh.rotation.z += dt * 1.4;
      const dx = px - tr.worldPos.x;
      const dy = py + 0.8 - tr.worldPos.y;
      const dz = pz - tr.worldPos.z;
      if (tr.cooldown <= 0 && dx * dx + dy * dy + dz * dz < 34) {
        tr.cooldown = 4.0;
        this.tricks += 1;
        this.trickCoinsEarned += 25;
        this.raceCoins += 25;
        this.save.coins += 25;
        this.markSaveDirty();
        this.player.boostTimer = Math.max(this.player.boostTimer, 1.15);
        this.gainFever(0.25);
        this.updateChallengeProgress();
        this.sound.playTrickSuccess();
        haptics.trigger('trick');
        this.callbacks.onBoostBurst('trick');
        this.effects.spawnRing(tr.worldPos.x, tr.worldPos.y, tr.worldPos.z, 0xfacc15, 9.4);
        this.effects.spawnBurst(tr.worldPos.x, tr.worldPos.y, tr.worldPos.z, 14, 0xfacc15);
        this.callbacks.onPopup({
          id: this.popupSeq++,
          label: 'AIR RING! +25',
          sublabel: 'SKY TARGET HIT',
          tone: 'gold',
        });
      }
    }
  }

  private checkSpeedGates(dt: number): void {
    if (this.player.falling) return;
    const ws = this.track.wrapS(this.player.totalS);
    for (const g of this.track.speedGates) {
      if (g.cooldown > 0) {
        g.cooldown = Math.max(0, g.cooldown - dt);
      }
      let ds = Math.abs(ws - g.s);
      if (ds > this.track.totalLength * 0.5) ds = this.track.totalLength - ds;
      if (ds < 4.0 && g.cooldown <= 0) {
        g.cooldown = 3.0;
        this.player.boostTimer = Math.max(this.player.boostTimer, 1.05);
        this.player.velS = Math.max(this.player.velS, 76);
        this.gainFever(0.12);
        this.sound.playBoostWhoosh();
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
        this.callbacks.onBoostBurst('boost');
        this.effects.spawnRing(
          this.player.visual.root.position.x,
          this.player.visual.root.position.y,
          this.player.visual.root.position.z,
          this.track.theme.gateColor,
          7.2,
        );
      }
      const nextOp = g.cooldown > 2.4 ? 1.0 : 0.72 + Math.sin(this.elapsedClock * 4.5 + g.id) * 0.22;
      if (Math.abs(g.ringMat.opacity - nextOp) > 0.02) {
        g.ringMat.opacity = nextOp;
      }
    }
  }

  private updateCoins(dt: number): void {
    // Respawn track coins at start of every lap (Lap 2, Lap 3 on Boss rounds)
    if (this.phase === 'racing') {
      const currentLap = Math.floor(Math.max(0, this.player.totalS) / this.track.totalLength);
      if (currentLap > this.lastLapIndex) {
        this.lastLapIndex = currentLap;
        this.track.resetCoins();
      }
    }
    this.track.updateCoins(dt, this.elapsedClock);
  }

  private checkCoinPickups(): void {
    if (this.player.falling) return;
    const px = this.player.visual.root.position.x;
    const py = this.player.visual.root.position.y;
    const pz = this.player.visual.root.position.z;
    const magnetOn =
      this.feverActiveTimer > 0 ||
      (this.abilityActiveTimer > 0 &&
        (this.activeAbilityId === 'magnet-pull' ||
          this.activeAbilityId === 'apex-nova' ||
          this.activeAbilityId === 'phantom-eclipse' ||
          this.activeAbilityId === 'sovereign-overdrive' ||
          this.activeAbilityId === 'royal-judgment'));
    const pickupSq =
      (this.activeAbilityId === 'sovereign-overdrive' || this.activeAbilityId === 'royal-judgment') && this.abilityActiveTimer > 0
        ? 360
        : magnetOn
          ? 240
          : 14.5;

    for (const c of this.track.coins) {
      if (c.collected) continue;
      const dx = px - c.worldPos.x;
      const dy = py + 0.8 - c.currentY;
      const dz = pz - c.worldPos.z;
      if (dx * dx + dy * dy + dz * dz < pickupSq) {
        this.track.collectCoin(c.idx);
        this.raceCoins += 1;
        this.save.coins += 1;
        this.gainFever(0.03);
        this.updateChallengeProgress();
        this.markSaveDirty();
        this.sound.playCoin();
        this.effects.spawnBurst(c.worldPos.x, c.currentY, c.worldPos.z, this.save.graphics.particles === 'max' ? 5 : 3, 0xfacc15);
      }
    }
  }

  private updateCars(dt: number): void {
    if (this.phase === 'racing') {
      this.raceTime += dt;
      if (this.hyperSnapWindowTimer > 0) this.hyperSnapWindowTimer = Math.max(0, this.hyperSnapWindowTimer - dt);
      if (this.curbLaunchCooldown > 0) this.curbLaunchCooldown = Math.max(0, this.curbLaunchCooldown - dt);
      if (this.skyBorderCooldown > 0) this.skyBorderCooldown = Math.max(0, this.skyBorderCooldown - dt);
      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (this.comboTimer === 0) this.driftCombo = 0;
      }
      if (this.justLandedTimer > 0) this.justLandedTimer = Math.max(0, this.justLandedTimer - dt);
      if (this.megaHopCooldown > 0) this.megaHopCooldown = Math.max(0, this.megaHopCooldown - dt);
      if (this.phaseBlinkCooldown > 0) this.phaseBlinkCooldown = Math.max(0, this.phaseBlinkCooldown - dt);
      if (this.lastGroundFlickTimer > 0) this.lastGroundFlickTimer = Math.max(0, this.lastGroundFlickTimer - dt);
      if (this.barrelRollCooldown > 0) this.barrelRollCooldown = Math.max(0, this.barrelRollCooldown - dt);
      if (this.apexPerfectCooldown > 0) this.apexPerfectCooldown = Math.max(0, this.apexPerfectCooldown - dt);
      if (this.slipCancelCooldown > 0) this.slipCancelCooldown = Math.max(0, this.slipCancelCooldown - dt);
      if (this.ghostVaultCooldown > 0) this.ghostVaultCooldown = Math.max(0, this.ghostVaultCooldown - dt);
      if (this.airVaultTimer > 0) this.airVaultTimer = Math.max(0, this.airVaultTimer - dt);
      if (this.voidRewindCooldown > 0) this.voidRewindCooldown = Math.max(0, this.voidRewindCooldown - dt);
      if (this.voidRewindTimer > 0) {
        this.voidRewindTimer = Math.max(0, this.voidRewindTimer - dt);
        if (this.voidRewindTimer === 0) {
          this.voidRewindSeq = 0;
          this.voidRewindDir = 0;
        }
      }
      if (this.timeSlipTimer > 0) this.timeSlipTimer = Math.max(0, this.timeSlipTimer - dt);
      if (this.abilityCooldownTimer > 0) this.abilityCooldownTimer = Math.max(0, this.abilityCooldownTimer - dt);
      if (this.abilityActiveTimer > 0) {
        this.abilityActiveTimer = Math.max(0, this.abilityActiveTimer - dt);
        if (this.abilityActiveTimer === 0) this.activeAbilityId = '';
      }
      if (this.phaseBlinkTimer > 0) {
        this.phaseBlinkTimer = Math.max(0, this.phaseBlinkTimer - dt);
        this.player.visual.setGhostMode(this.phaseBlinkTimer > 0);
      }
      if (this.feverActiveTimer > 0) {
        this.feverActiveTimer = Math.max(0, this.feverActiveTimer - dt);
        this.feverCharge = this.feverActiveTimer / 8.0;
      }
      if (this.nearMissCooldowns.size > 0) {
        for (const [rid, rem] of this.nearMissCooldowns) {
          if (rem - dt <= 0) this.nearMissCooldowns.delete(rid);
          else this.nearMissCooldowns.set(rid, rem - dt);
        }
      }
      if (this.barrelRollActive) {
        this.barrelRollProgress += dt * 3.1;
        if (this.barrelRollProgress >= 1) {
          this.barrelRollActive = false;
          this.barrelRollProgress = 0;
        }
      }
    }

    const playerSpec: CarSpec = getCarSpec(this.save.equippedCarId);

    for (const car of this.cars) {
      if (car.falling) {
        this.updateFallingCar(car, dt);
        continue;
      }

      if (car.takenDown) {
        car.respawnTimer -= dt;
        if (car.respawnTimer <= 0 && !car.isPlayer) {
          car.takenDown = false;
          car.falling = false;
          car.lateral = (Math.random() - 0.5) * 8;
          car.velLat = 0;
          car.velY = 0;
          car.heightAboveRoad = 0;
          car.totalS = this.player.totalS - 45 - Math.random() * 25;
          car.velS = 44;
          car.visual.root.visible = true;
          car.visual.shadowMesh.visible = true;
          car.visual.bodyGroup.rotation.set(0, 0, 0);
        }
        continue;
      }

      if (car.knockedByPlayerTimer > 0) car.knockedByPlayerTimer -= dt;
      if (car.trimCooldown > 0) car.trimCooldown = Math.max(0, car.trimCooldown - dt);
      if (car.trimBoostTimer > 0) car.trimBoostTimer = Math.max(0, car.trimBoostTimer - dt);
      if (car.trimPrimeTimer > 0) car.trimPrimeTimer = Math.max(0, car.trimPrimeTimer - dt);
      if (car.trimChainTimer > 0) {
        car.trimChainTimer = Math.max(0, car.trimChainTimer - dt);
        if (car.trimChainTimer === 0) car.trimChain = 0;
      }

      const sm = this.track.sampleAtS(car.totalS, this._sample);
      const spec = car.isPlayer ? playerSpec : null;

      // Determine steering input
      let targetSteer = 0;
      if (car.isPlayer && this.phase === 'racing') {
        targetSteer = this.getCurrentSteerTarget();
      } else {
        // SMARTER AI BOTS WITH PERSONALITIES: aggressive blockers, technical apexers, drift-masters (ZERO teleportation!)
        const lookDist = car.aiPersonality === 'technical' ? 30 : car.aiPersonality === 'drift-master' ? 24 : 22;
        const lookSm = this.track.sampleAtS(car.totalS + lookDist, this._lookSample);
        if (car.aiGhostTimer > 0) {
          car.aiGhostTimer = Math.max(0, car.aiGhostTimer - dt);
          if (car.aiGhostTimer === 0) car.visual.setGhostMode(false);
        }
        car.aiLaneTimer -= dt;
        if (car.aiLaneTimer <= 0) {
          car.aiLaneTimer = car.aiPersonality === 'technical' ? 0.55 + Math.random() * 0.55 : 0.72 + Math.random() * 0.95;
          const apexMult = car.aiPersonality === 'technical' ? 1.05 : car.aiPersonality === 'drift-master' ? 0.92 : 0.7;
          const apexOffset = THREE.MathUtils.clamp((sm.curvature * 0.55 + lookSm.curvature * 0.85) * 9.2 * apexMult, -6.4, 6.4);
          let desiredLat = apexOffset + (Math.random() - 0.5) * (car.aiPersonality === 'technical' ? 1.1 : 2.1);

          // Seek approaching jump ramps, Evade trim slopes & floor Boost Pads
          for (const pad of this.track.boostPads) {
            let dsP = pad.s - this.track.wrapS(car.totalS);
            if (dsP < 0) dsP += this.track.totalLength;
            if (dsP > 0 && dsP < 34) {
              desiredLat = pad.lateral;
              break;
            }
          }
          let closestRampDs = 44;
          for (const ramp of this.track.ramps) {
            let dsR = ramp.sStart - this.track.wrapS(car.totalS);
            if (dsR < 0) dsR += this.track.totalLength;
            if (dsR > 0 && dsR < closestRampDs) {
              closestRampDs = dsR;
              desiredLat = ramp.lateralCenter;
            }
          }

          // Personality-driven racing behavior around rivals & player
          const halfLen = this.track.totalLength * 0.5;
          for (const other of this.cars) {
            if (other.id === car.id || other.falling || other.takenDown) continue;
            let dsAhead = other.totalS - car.totalS;
            if (dsAhead > halfLen) dsAhead -= this.track.totalLength;
            if (dsAhead < -halfLen) dsAhead += this.track.totalLength;

            if (dsAhead > 1.8 && dsAhead < 16 && Math.abs(other.lateral - car.lateral) < 3.4) {
              if ((car.aiPersonality === 'aggressive' || car.isBoss) && other.isPlayer && dsAhead < 8) {
                desiredLat = other.lateral;
              } else {
                desiredLat = other.lateral >= 0 ? other.lateral - 4.6 : other.lateral + 4.6;
              }
              break;
            }
          }

          car.aiPreferredLat = THREE.MathUtils.clamp(
            desiredLat,
            -(sm.halfWidth - 3.0),
            sm.halfWidth - 3.0,
          );
        }

        const latErr = car.aiPreferredLat - car.lateral;
        const steerCurve = (car.aiPersonality === 'drift-master' || car.isBoss) && Math.abs(lookSm.curvature) > 0.2 ? 1.18 : 0.94;
        targetSteer = THREE.MathUtils.clamp(latErr * (car.isBoss ? 0.44 : 0.36) + lookSm.curvature * steerCurve, -1, 1);
        // Stay safely inside open sky cliffs
        if (car.lateral > sm.halfWidth - 2.6 && !sm.guardrailRight) targetSteer = Math.min(targetSteer, -0.62);
        if (car.lateral < -(sm.halfWidth - 2.6) && !sm.guardrailLeft) targetSteer = Math.max(targetSteer, 0.62);
        // Release charged boost cleanly exiting corners onto straights
        if (car.driftCharged && Math.abs(lookSm.curvature) < 0.16) {
          targetSteer = 0;
        }

        // Boss & AI stunt animations + velocity boosts (zero teleportation!)
        if (car.aiBarrelRollTimer > 0) {
          car.aiBarrelRollTimer = Math.max(0, car.aiBarrelRollTimer - dt * 2.8);
        }
        if (this.phase === 'racing' && !car.airborne && !car.skyFloating) {
          car.aiGlitchCooldown -= dt;
          if (car.aiGlitchCooldown <= 0) {
            car.aiGlitchCooldown = car.isBoss ? 2.6 + Math.random() * 2.0 : 4.4 + Math.random() * 4.0;
            const roll = Math.random();
            const px = car.visual.root.position.x;
            const py = car.visual.root.position.y;
            const pz = car.visual.root.position.z;
            if (car.isBoss && roll < 0.34) {
              // Boss aerial Mega-Hop + Barrel Roll + 360 spin!
              car.airborne = true;
              car.airTime = 0;
              car.airSpinDeg = 42;
              car.airSpinAwarded = false;
              car.aiBarrelRollTimer = 1.0;
              car.velY = 17.5;
              car.boostTimer = Math.max(car.boostTimer, 1.3);
              car.squashY = 0.7;
              this.effects.spawnRing(px, py, pz, 0xf43f5e, 6.8);
              this.effects.spawnBurst(px, py + 0.5, pz, 10, 0xfacc15);
            } else if (roll < 0.45 || car.aiPersonality === 'drift-master') {
              // Authentic AI Hyper-Snap surge
              car.hyperSnapTimer = 0.9;
              car.boostTimer = Math.max(car.boostTimer, 1.05);
              this.effects.spawnRing(px, py, pz, car.isBoss ? 0xfacc15 : 0xc084fc, 6.0);
              this.effects.spawnBurst(px, py + 0.5, pz, 7, car.isBoss ? 0xfacc15 : 0xc084fc);
            } else if (roll < 0.74) {
              // Authentic Ghost Surge velocity burst
              car.aiGhostTimer = 0.72;
              car.visual.setGhostMode(true);
              car.boostTimer = Math.max(car.boostTimer, 1.1);
              car.velS = Math.max(car.velS, car.aiBaseSpeed * 1.48);
              this.effects.spawnRing(px, py, pz, 0x22d3ee, 6.0);
            } else {
              // AI Mega-Hop off curb/straight
              car.airborne = true;
              car.airTime = 0;
              car.airSpinDeg = car.isBoss ? 30 : 0;
              car.airSpinAwarded = false;
              car.velY = 14.8;
              car.squashY = 0.72;
              this.effects.spawnRing(px, py, pz, 0x4ade80, 5.2);
            }
          }
        }
      }

      // Zero-delay crisp steering response (snappy thumb tracking, zero sluggishness)
      car.steer = THREE.MathUtils.damp(car.steer, targetSteer, car.isPlayer ? 26 : 12.5, dt);

      // --- SPEEDRUNNER EXPLOIT 1: "HYPER-SNAP" DRIFT-CANCEL SNAKING ---
      if (
        car.isPlayer &&
        this.phase === 'racing' &&
        !car.airborne &&
        this.hyperSnapWindowTimer > 0 &&
        this.lastBoostDir !== 0 &&
        Math.abs(targetSteer) > 0.42 &&
        Math.sign(targetSteer) === -this.lastBoostDir
      ) {
        this.hyperSnapWindowTimer = 0;
        this.lastBoostDir = 0;
        car.hyperSnapTimer = HYPER_SNAP_DURATION;
        car.boostTimer = Math.max(car.boostTimer, HYPER_SNAP_DURATION);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.52);
        this.sound.playHyperSnap();
        haptics.trigger('boost');
        this.callbacks.onBoostBurst('snap');
        this.callbacks.onPopup({
          id: this.popupSeq++,
          label: 'HYPER-SNAP!',
          sublabel: 'SPEED GLITCH',
          tone: 'purple',
        });
        this.effects.spawnBurst(
          car.visual.root.position.x,
          car.visual.root.position.y + 0.5,
          car.visual.root.position.z,
          18,
          0xc084fc,
        );
        this.effects.spawnRing(
          car.visual.root.position.x,
          car.visual.root.position.y,
          car.visual.root.position.z,
          0xc084fc,
          7.6,
        );
      }

      // --- SPEEDRUNNER GLITCH 4: "PHASE BLINK" GHOST FORWARD WARP ---
      if (
        car.isPlayer &&
        this.phase === 'racing' &&
        !car.airborne &&
        car.boostTimer > 0 &&
        this.phaseBlinkCooldown <= 0 &&
        Math.abs(targetSteer) > 0.68
      ) {
        const dir = Math.sign(targetSteer);
        if (this.lastGroundFlickDir !== 0 && dir === -this.lastGroundFlickDir && this.lastGroundFlickTimer > 0) {
          this.lastGroundFlickDir = 0;
          this.lastGroundFlickTimer = 0;
          this.phaseBlinkCooldown = 2.8;
          this.phaseBlinkTimer = 0.65;
          const departX = car.visual.root.position.x;
          const departY = car.visual.root.position.y;
          const departZ = car.visual.root.position.z;
          this.effects.spawnRing(departX, departY, departZ, 0x67e8f9, 7.2);
          car.totalS += 32;
          car.visual.setGhostMode(true);
          const arrSm = this.track.sampleAtS(car.totalS, this._lookSample);
          this.effects.spawnRing(
            arrSm.pos.x + arrSm.right.x * car.lateral,
            arrSm.pos.y + arrSm.right.y * car.lateral,
            arrSm.pos.z + arrSm.right.z * car.lateral,
            0x22d3ee,
            8.0,
          );
          this.sound.playPhaseBlink();
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.36);
          this.callbacks.onBoostBurst('blink');
          this.callbacks.onPopup({
            id: this.popupSeq++,
            label: 'PHASE BLINK!',
            sublabel: 'GHOST WARP +32M',
            tone: 'cyan',
          });
        } else if (dir !== this.lastGroundFlickDir) {
          this.lastGroundFlickDir = dir;
          this.lastGroundFlickTimer = 0.34;
        }
      }

      // --- SPEEDRUNNER GLITCH 8: "VOID REWIND" (3 rapid flicks while grounded & boosting!) ---
      if (
        car.isPlayer &&
        this.phase === 'racing' &&
        !car.airborne &&
        car.boostTimer > 0 &&
        this.voidRewindCooldown <= 0 &&
        Math.abs(targetSteer) > 0.72
      ) {
        const dir = Math.sign(targetSteer);
        if (dir !== this.voidRewindDir) {
          this.voidRewindDir = dir;
          this.voidRewindTimer = 0.56;
          this.voidRewindSeq += 1;
          if (this.voidRewindSeq >= 3) {
            this.voidRewindSeq = 0;
            this.voidRewindTimer = 0;
            this.voidRewindCooldown = 4.2;
            this.phaseBlinkTimer = Math.max(this.phaseBlinkTimer, 0.7);
            car.visual.setGhostMode(true);
            car.hyperSnapTimer = Math.max(car.hyperSnapTimer, 0.95);
            car.totalS += 18;
            const halfLen = this.track.totalLength * 0.5;
            for (const other of this.cars) {
              if (other.isPlayer || other.falling || other.takenDown) continue;
              let ds = other.totalS - car.totalS;
              if (ds > halfLen) ds -= this.track.totalLength;
              if (ds < -halfLen) ds += this.track.totalLength;
              if (Math.abs(ds) < 28) {
                other.totalS -= 10;
                other.velS *= 0.78;
                other.knockedByPlayerTimer = 2.0;
              }
            }
            this.tricks += 1;
            this.trickCoinsEarned += 40;
            this.raceCoins += 40;
            this.save.coins += 40;
            this.markSaveDirty();
            this.sound.playPhaseBlink();
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.44);
            this.callbacks.onBoostBurst('blink');
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: 'VOID REWIND! +40',
              sublabel: 'SHOCKWAVE SKIP',
              tone: 'gold',
            });
            const vx = car.visual.root.position.x;
            const vy = car.visual.root.position.y;
            const vz = car.visual.root.position.z;
            this.effects.spawnRing(vx, vy, vz, 0xfde047, 9.6, 0.45, 0.25, 0.68, 2.0);
            this.effects.spawnRing(vx, vy + 0.5, vz, 0xa855f7, 8.2, -0.45, -0.25, 0.64, 2.2);
            this.effects.spawnBurst(vx, vy + 0.7, vz, 18, 0xfde047);
          }
        }
      }

      // --- SPEEDRUNNER GLITCH 5: "MEGA-HOP BOUNCE" ---
      if (
        car.isPlayer &&
        this.phase === 'racing' &&
        !car.airborne &&
        this.justLandedTimer > 0 &&
        this.megaHopCooldown <= 0 &&
        Math.abs(targetSteer) > 0.65
      ) {
        this.justLandedTimer = 0;
        this.megaHopCooldown = 0.55;
        car.airborne = true;
        car.airTime = 0;
        car.airSpinDeg = 0;
        car.airSpinAwarded = false;
        this.airRollSeqCount = 0;
        this.airRollLastDir = 0;
        car.velY = 16.5;
        car.squashY = 0.68;
        this.sound.playMegaHop();
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.28);
        this.callbacks.onBoostBurst('hop');
        this.callbacks.onPopup({
          id: this.popupSeq++,
          label: 'MEGA-HOP!',
          sublabel: 'BOUNCE GLITCH',
          tone: 'emerald',
        });
        this.effects.spawnRing(
          car.visual.root.position.x,
          car.visual.root.position.y,
          car.visual.root.position.z,
          0x4ade80,
          6.8,
        );
      }

      // --- HYPER DRIFT 3-TIER CHARGE, HANDBRAKE, LIVE DRIFT SCORING & CARVE PHYSICS ---
      const wasDrifting = car.isDrifting;
      const steerMag = Math.abs(car.steer);
      const isHandbraking = car.isPlayer && (this.handbrakeTouch || this.handbrakeKey) && !car.airborne && car.velS > 20;
      const canDrift = !car.airborne && (isHandbraking || steerMag > 0.24 || (wasDrifting && steerMag > 0.13));
      car.isDrifting = canDrift && car.velS > 22;

      if (car.boostTimer > 0) car.boostTimer = Math.max(0, car.boostTimer - dt);
      if (car.hyperSnapTimer > 0) car.hyperSnapTimer = Math.max(0, car.hyperSnapTimer - dt);

      const upgrades = car.isPlayer
        ? this.getCarCustomization(car.carId).upgrades
        : { engine: 0, tires: 0, turbo: 0, aero: 0, nitrous: 0, driftCore: 0 };

      if (car.isDrifting) {
        // Deep drift angles charge faster (0.9x → 1.48x) + turbo upgrade bonus!
        const angleBoost = (0.9 + THREE.MathUtils.clamp(Math.abs(car.driftAngle) / 0.62, 0, 1) * 0.58) * (isHandbraking ? 1.24 : 1.0);
        const turboChargeMult = 1 + upgrades.turbo * 0.08;
        const magnetBonus = car.isPlayer && this.abilityActiveTimer > 0 && this.activeAbilityId === 'magnet-pull' ? 1.12 : 1.0;
        const prevCharge = car.driftCharge;
        car.driftCharge = Math.min(1, car.driftCharge + (dt * angleBoost * magnetBonus * turboChargeMult) / DRIFT_CHARGE_TIME);

        // Live Drift Scoring Engine (player only)
        if (car.isPlayer && this.phase === 'racing') {
          if (this.driftBonusTagTimer > 0) this.driftBonusTagTimer = Math.max(0, this.driftBonusTagTimer - dt);
          const sign = Math.sign(car.driftAngle || car.steer);
          if (this.lastDriftSign !== 0 && sign !== 0 && sign !== this.lastDriftSign && this.liveDriftScore > 80) {
            this.driftMultiplier = Math.min(8, this.driftMultiplier + 1);
            this.driftBonusTag = 'CLEAN SWITCH';
            this.driftBonusTagTimer = 1.4;
            this.liveDriftScore += 65 * this.driftMultiplier;
          }
          if (sign !== 0) this.lastDriftSign = sign;
          this.driftDuration += dt;
          const angleDeg = Math.abs((car.driftAngle * 180) / Math.PI);
          const mph = this.computeSpeedMph(car.velS);
          const feverScoreMult = this.feverActiveTimer > 0 ? 1.5 : 1.0;
          const gyroScoreMult = 1 + upgrades.driftCore * 0.10;
          const rate = 240 * (0.65 + angleDeg / 38) * (0.7 + mph / 160) * feverScoreMult * gyroScoreMult;
          this.liveDriftScore += rate * dt * this.driftMultiplier;
          this.gainFever(dt * (0.055 + (angleDeg / 45) * 0.04));
          this.updateChallengeProgress();
          this.driftBankDecayTimer = 0.85;
          if (angleDeg >= 30) {
            this.driftLabel = 'HYPER ANGLE';
            if (this.driftBonusTagTimer <= 0) {
              this.driftBonusTag = 'BIG ANGLE +';
              this.driftBonusTagTimer = 0.8;
            }
          } else if (this.driftDuration >= 2.2) {
            this.driftLabel = 'LONG DRIFT';
            if (this.driftBonusTagTimer <= 0) {
              this.driftBonusTag = 'LONG SLIDE +';
              this.driftBonusTagTimer = 0.8;
            }
          } else if (mph >= 135) {
            this.driftLabel = 'SPEED SLIDE';
            if (this.driftBonusTagTimer <= 0) {
              this.driftBonusTag = 'HIGH SPEED +';
              this.driftBonusTagTimer = 0.8;
            }
          } else {
            this.driftLabel = isHandbraking ? 'HANDBRAKE DRIFT' : 'DRIFTING';
          }
        }
        if (car.isPlayer && this.phase === 'racing') {
          if (prevCharge < 0.36 && car.driftCharge >= 0.36) {
            haptics.trigger('driftTier');
            this.effects.spawnBurst(car.visual.root.position.x, car.visual.root.position.y + 0.35, car.visual.root.position.z, 6, 0x22d3ee);
          } else if (prevCharge < 0.7 && car.driftCharge >= 0.7) {
            haptics.trigger('driftTier');
            this.effects.spawnBurst(car.visual.root.position.x, car.visual.root.position.y + 0.42, car.visual.root.position.z, 8, 0xfb923c);
          }
        }
        if (car.driftCharge >= 1 && !car.driftCharged) {
          car.driftCharged = true;
          if (car.isPlayer) {
            haptics.trigger('driftTier');
            this.effects.spawnBurst(
              car.visual.root.position.x,
              car.visual.root.position.y + 0.5,
              car.visual.root.position.z,
              14,
              0xc084fc,
            );
            this.effects.spawnRing(car.visual.root.position.x, car.visual.root.position.y, car.visual.root.position.z, 0xc084fc, 5.2);
          }
        }

        // --- TRICK: APEX PERFECT (high-speed inner corner clip!) ---
        if (
          car.isPlayer &&
          this.phase === 'racing' &&
          this.apexPerfectCooldown <= 0 &&
          Math.abs(sm.curvature) > 0.34 &&
          car.velS > 44
        ) {
          const innerRight = sm.curvature > 0.34 && car.lateral > sm.halfWidth - 4.4;
          const innerLeft = sm.curvature < -0.34 && car.lateral < -(sm.halfWidth - 4.4);
          if (innerRight || innerLeft) {
            this.apexPerfectCooldown = 3.2;
            car.driftCharge = Math.min(1, car.driftCharge + 0.65);
            if (car.driftCharge >= 1) car.driftCharged = true;
            this.tricks += 1;
            this.trickCoinsEarned += 35;
            this.raceCoins += 35;
            this.save.coins += 35;
            this.markSaveDirty();
            this.sound.playTrickSuccess();
            this.callbacks.onBoostBurst('trick');
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: 'APEX PERFECT! +35',
              sublabel: 'CORNER MASTER',
              tone: 'emerald',
            });
            this.effects.spawnRing(car.visual.root.position.x, car.visual.root.position.y, car.visual.root.position.z, 0x34d399, 7.6);
          }
        }

        // --- GLITCH: SLIP-CANCEL (half-charge opposite snap!) ---
        if (
          car.isPlayer &&
          this.phase === 'racing' &&
          this.slipCancelCooldown <= 0 &&
          car.driftCharge >= 0.48 &&
          !car.driftCharged &&
          Math.abs(targetSteer) > 0.62 &&
          Math.sign(targetSteer) === -Math.sign(car.driftAngle)
        ) {
          this.slipCancelCooldown = 2.6;
          car.driftCharge = 0;
          car.boostTimer = Math.max(car.boostTimer, 0.85);
          car.velS = Math.max(car.velS, 72);
          this.tricks += 1;
          this.trickCoinsEarned += 25;
          this.raceCoins += 25;
          this.save.coins += 25;
          this.markSaveDirty();
          this.sound.playHyperSnap();
          this.callbacks.onBoostBurst('snap');
          this.callbacks.onPopup({
            id: this.popupSeq++,
            label: 'SLIP-CANCEL! +25',
            sublabel: 'MICRO TURBO GLITCH',
            tone: 'cyan',
          });
          this.effects.spawnRing(car.visual.root.position.x, car.visual.root.position.y, car.visual.root.position.z, 0x38bdf8, 6.8);
        }
      } else {
        // 3-Tier Hyper Drift Release Boosts!
        const releaseTier =
          car.driftCharged ? 3 : car.driftCharge >= 0.7 ? 2 : car.driftCharge >= 0.36 ? 1 : 0;
        if (releaseTier > 0 && !car.airborne && wasDrifting) {
          const boostDir = Math.sign(car.driftAngle || car.steer) || 1;
          const mult = (spec ? spec.boostPower * 0.94 + 0.06 : 1) * (1 + upgrades.nitrous * 0.07);
          const dur = releaseTier === 3 ? 1.68 : releaseTier === 2 ? 1.2 : 0.74;
          car.boostTimer = Math.max(car.boostTimer, dur * mult);
          car.driftCharge = 0;
          car.driftCharged = false;
          if (car.isPlayer && this.phase === 'racing') {
            if (releaseTier >= 2) {
              // Generous 0.34s HYPER-SNAP opposite-flick window!
              this.lastBoostDir = boostDir;
              this.hyperSnapWindowTimer = Math.max(HYPER_SNAP_WINDOW, releaseTier === 3 ? 0.34 : 0.25);
            }
            this.sound.playBoostWhoosh();
            this.shakeIntensity = Math.max(this.shakeIntensity, releaseTier === 3 ? 0.38 : releaseTier === 2 ? 0.28 : 0.16);
            this.callbacks.onBoostBurst('boost');
            const burstHex = releaseTier === 3 ? 0xc084fc : releaseTier === 2 ? 0xf97316 : 0x22d3ee;
            this.effects.spawnBurst(
              car.visual.root.position.x,
              car.visual.root.position.y + 0.4,
              car.visual.root.position.z,
              releaseTier === 3 ? 16 : releaseTier === 2 ? 12 : 8,
              burstHex,
            );
            this.effects.spawnRing(
              car.visual.root.position.x,
              car.visual.root.position.y,
              car.visual.root.position.z,
              burstHex,
              releaseTier === 3 ? 7.4 : releaseTier === 2 ? 6.0 : 4.8,
            );

            // --- TRICK: DRIFT COMBO ×3 ---
            if (releaseTier >= 2) {
              if (this.comboTimer > 0) {
                this.driftCombo += 1;
              } else {
                this.driftCombo = 1;
              }
              this.comboTimer = 3.6;
              if (this.driftCombo >= 3 && this.driftCombo % 3 === 0) {
                const comboBonus = 30 + upgrades.driftCore * 4;
                this.tricks += 1;
                this.trickCoinsEarned += comboBonus;
                this.raceCoins += comboBonus;
                this.save.coins += comboBonus;
                this.markSaveDirty();
                this.sound.playTrickSuccess();
                this.callbacks.onPopup({
                  id: this.popupSeq++,
                  label: `DRIFT COMBO ×${this.driftCombo}! +${comboBonus}`,
                  sublabel: 'CHAIN MASTER',
                  tone: 'orange',
                });
                this.effects.spawnRing(
                  car.visual.root.position.x,
                  car.visual.root.position.y,
                  car.visual.root.position.z,
                  0xfb923c,
                  7.8,
                );
              }
            }
          }
        } else {
          // Forgiving buffer decay keeps partial drift energy briefly between S-bend transitions!
          car.driftCharge = Math.max(0, car.driftCharge - dt * 0.72);
          if (car.driftCharge < 1) car.driftCharged = false;
        }

        // Bank live drift score smoothly after leaving a corner!
        if (car.isPlayer && this.phase === 'racing' && this.liveDriftScore > 0) {
          this.driftBankDecayTimer -= dt;
          if (this.driftBankDecayTimer <= 0) {
            const banked = Math.round(this.liveDriftScore);
            this.raceDriftScore += banked;
            if (banked > this.save.bestDriftScore!) {
              this.save.bestDriftScore = banked;
              this.markSaveDirty();
            }
            if (banked >= 500) {
              const rawBonus = Math.min(40, Math.floor(banked / 400) * 5);
              const coinBonus = Math.round(rawBonus * (1 + upgrades.driftCore * 0.08));
              if (coinBonus > 0) {
                this.trickCoinsEarned += coinBonus;
                this.raceCoins += coinBonus;
                this.save.coins += coinBonus;
                this.markSaveDirty();
              }
              this.callbacks.onPopup({
                id: this.popupSeq++,
                label: `+${banked.toLocaleString()} DRIFT`,
                sublabel: coinBonus > 0 ? `×${this.driftMultiplier} · +${coinBonus} COINS` : `×${this.driftMultiplier} BANKED`,
                tone: 'gold',
              });
            }
            this.liveDriftScore = 0;
            this.driftDuration = 0;
            this.driftMultiplier = 1;
            this.lastDriftSign = 0;
            this.driftLabel = '';
            this.driftBonusTag = '';
          }
        }
      }

      // Dynamic Hyper Drift slip angle (snappier tail-out whip, handbrake rotation & wet-rain slip!)
      const isRainWeather = this.getEnvironment().weather === 'rain';
      const driftInitWhip = car.isDrifting && !wasDrifting ? 1.18 : 1.0;
      const hbAngleBoost = isHandbraking ? 1.24 : 1.0;
      const rainSlipBoost = isRainWeather && car.isDrifting ? 1.08 : 1.0;
      const targetDriftAngle = car.skyFloating
        ? car.steer * 0.24
        : car.airborne
          ? 0
          : car.isDrifting
            ? THREE.MathUtils.clamp((car.steer * 0.68 * hbAngleBoost * rainSlipBoost + sm.curvature * 0.22) * driftInitWhip, -0.92, 0.92)
            : car.steer * (isRainWeather ? 0.17 : 0.14);
      car.driftAngle = THREE.MathUtils.damp(car.driftAngle, targetDriftAngle, car.skyFloating ? 6.5 : car.isDrifting ? 9.6 : 9.8, dt);

      // --- TOP SPEED PROGRESSION (player upgrades + difficulty-scaled competitive AI bots!) ---
      const playerUpgrades = this.getCarCustomization(playerSpec.id).upgrades;
      const playerStats = computeEffectiveCarStats(playerSpec, this.getCarCustomization(playerSpec.id));
      const upgradeSpeedMult = 1 + upgrades.engine * 0.045 + upgrades.aero * 0.012;
      const playerSpeedMult = playerSpec.topSpeedMultiplier * (1 + playerUpgrades.engine * 0.045 + playerUpgrades.aero * 0.012);
      const diffMode = this.getGameplay().difficulty;
      const diffFactor = diffMode === 'legend' ? 1.11 : diffMode === 'casual' ? 0.87 : 1.0;
      const botGarageScale = 0.84 + playerSpeedMult * 0.22 + (playerStats.maxMph - 176) * 0.0005;

      const playerBaseSpeed = 58.5 * playerSpeedMult;
      const feverSpeedBoost = car.isPlayer && this.feverActiveTimer > 0 ? 1.08 : 1.0;
      const baseMaxSpeed = car.isPlayer
        ? this.phase === 'title'
          ? 48
          : 58.5 * (spec ? spec.topSpeedMultiplier : 1) * upgradeSpeedMult * feverSpeedBoost
        : car.isBoss
          ? playerBaseSpeed * (diffMode === 'legend' ? 1.025 : diffMode === 'casual' ? 0.96 : 1.005)
          : car.aiBaseSpeed * botGarageScale * diffFactor;

      let targetSpeed = baseMaxSpeed;
      const hyperMult =
        car.isPlayer &&
        this.abilityActiveTimer > 0 &&
        (this.activeAbilityId === 'sovereign-overdrive' || this.activeAbilityId === 'royal-judgment')
          ? 1.72
          : car.isPlayer && this.abilityActiveTimer > 0 && this.activeAbilityId === 'phantom-eclipse'
            ? 1.62
            : 1.58;
      const upgradeBoostMult = 1 + upgrades.turbo * 0.045;
      if (car.hyperSnapTimer > 0) targetSpeed = baseMaxSpeed * hyperMult * upgradeBoostMult;
      else if (car.boostTimer > 0) targetSpeed = baseMaxSpeed * (1.38 + (spec ? (spec.boostPower - 1) * 0.26 : 0)) * upgradeBoostMult;
      else if (car.isDrifting) {
        const carveFlow = THREE.MathUtils.clamp(Math.abs(car.driftAngle) / 0.65, 0, 1);
        targetSpeed = baseMaxSpeed * (isHandbraking ? 0.91 : 0.97 + carveFlow * 0.06) * (isRainWeather ? 0.98 : 1.0);
      }

      if (
        car.isPlayer &&
        this.abilityActiveTimer > 0 &&
        (this.activeAbilityId === 'drs-flap' || this.activeAbilityId === 'slipstream') &&
        car.hyperSnapTimer <= 0
      ) {
        const trimCap = baseMaxSpeed * 1.44;
        targetSpeed = Math.min(trimCap, Math.max(targetSpeed, baseMaxSpeed * (this.activeAbilityId === 'slipstream' ? 1.15 : 1.14)));
      }

      if (!car.isPlayer && this.phase === 'racing') {
        const diff = this.player.totalS - car.totalS;
        const catchup = car.isBoss ? 12 : diffMode === 'legend' ? 10 : diffMode === 'casual' ? 5.5 : 8;
        if (diff > (car.isBoss ? 38 : 62)) targetSpeed += catchup;
        else if (diff < (car.isBoss ? -52 : -68)) targetSpeed -= car.isBoss ? 4.5 : 6.0;
        if (
          this.timeSlipTimer > 0 &&
          Math.abs(diff) < (this.activeAbilityId === 'sovereign-overdrive' || this.activeAbilityId === 'royal-judgment' ? 62 : 42)
        ) {
          targetSpeed *=
            this.activeAbilityId === 'sovereign-overdrive' || this.activeAbilityId === 'royal-judgment'
              ? 0.64
              : 0.7;
        }
      }

      // --- BONUS: SLIPSTREAM DRAFT behind rivals gives free momentum & cyan wind sparks! ---
      let drafting = false;
      if (car.isPlayer && this.phase === 'racing' && !car.airborne && car.velS > 36) {
        const halfLen = this.track.totalLength * 0.5;
        for (const r of this.cars) {
          if (r.isPlayer || r.falling || r.takenDown) continue;
          let ds = r.totalS - car.totalS;
          if (ds > halfLen) ds -= this.track.totalLength;
          if (ds < -halfLen) ds += this.track.totalLength;
          if (ds > 5 && ds < 22 && Math.abs(r.lateral - car.lateral) < 3.6) {
            drafting = true;
            break;
          }
        }
      }
      if (car.isPlayer) {
        if (drafting) {
          this.slipstreamTimer += dt;
          if (!this.slipstreamActive && this.slipstreamTimer >= 0.45) {
            this.slipstreamActive = true;
            car.boostTimer = Math.max(car.boostTimer, 0.65);
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: 'SLIPSTREAM!',
              sublabel: 'DRAFT BOOST',
              tone: 'cyan',
            });
            this.effects.spawnRing(car.visual.root.position.x, car.visual.root.position.y, car.visual.root.position.z, 0x38bdf8, 5.2);
          }
          targetSpeed += 7.5;
        } else {
          this.slipstreamTimer = 0;
          this.slipstreamActive = false;
        }
      }

      // --- MID-AIR SPEED CONTROL (hold AIR+ / W / Up to stretch jumps, or BRAKE / S / Down to slow & drop onto ramps!) ---
      const inAirControl = car.isPlayer && this.phase === 'racing' && (car.airborne || car.skyFloating);
      const airBrakeInput = inAirControl && (this.handbrakeTouch || this.handbrakeKey || this.keysDown);
      const airGasInput = inAirControl && (this.airGasTouch || this.keysUp) && !airBrakeInput;
      let airAccelOverride = 0;
      if (airGasInput) {
        const stretchCap = Math.max(
          targetSpeed,
          baseMaxSpeed * (car.trimBoostTimer > 0 || car.hyperSnapTimer > 0 ? 1.66 : car.boostTimer > 0 ? 1.54 : 1.44),
        );
        targetSpeed = stretchCap;
        airAccelOverride = 4.9;
      } else if (airBrakeInput) {
        targetSpeed = Math.max(18, baseMaxSpeed * 0.34);
        airAccelOverride = 6.8;
      }

      const accelRate = Math.max(
        airAccelOverride,
        (car.boostTimer > 0 ? 5.8 : car.isDrifting ? 3.9 : 3.0) * (spec ? spec.accelMultiplier : 1) * (1 + upgrades.engine * 0.07),
      );
      car.velS = THREE.MathUtils.damp(car.velS, targetSpeed, accelRate, dt);

      // --- HYPER DRIFT STEERING (snappy carving + Tire/Aero upgrade grip + smooth counter-steer edge cushion!) ---
      const assistCfg = this.save.driving.steeringAssist;
      const assistScale = assistCfg === 'high' ? 1.0 : assistCfg === 'medium' ? 0.65 : 0.28;
      const rainGrip = this.getEnvironment().weather === 'rain' ? 0.9 : 1.0;
      const upgradeGrip = 1 + upgrades.tires * 0.06 + upgrades.aero * 0.03;
      const gripBonus = (car.isPlayer && this.abilityActiveTimer > 0 && this.activeAbilityId === 'micro-slip' ? 1.14 : 1.0) * upgradeGrip * rainGrip;
      const assist = (spec ? spec.driftAssist : 0.78) * assistScale;
      const steerForce = car.steer * (car.isDrifting ? 25.5 : 20.5) * gripBonus;
      const centrifugalForce = -sm.curvature * car.velS * (0.12 - assist * 0.06);
      const bankAssist = Math.sin(sm.bankAngle) * 5.2;

      // Soft edge cushion & optional centering helper
      let edgeAssist = 0;
      if (car.isPlayer && !car.airborne) {
        const edgeDist = Math.abs(car.lateral);
        const softWallStart = sm.halfWidth - 3.6;
        if (this.save.driving.edgeGuard && edgeDist > softWallStart) {
          const pushingHardOut = Math.sign(car.lateral) === Math.sign(targetSteer) && Math.abs(targetSteer) > 0.86;
          if (!pushingHardOut) {
            edgeAssist = -Math.sign(car.lateral) * (10.5 + (edgeDist - softWallStart) * 5.2) * Math.max(0.5, assistScale);
          }
        } else if (assistCfg !== 'low' && Math.abs(targetSteer) < 0.08) {
          edgeAssist = -car.lateral * (assistCfg === 'high' ? 1.25 : 0.55);
        }
      }

      // Sky-Float wing steering & sharper airborne lateral aiming so lining up ramps feels crisp!
      const targetLatVel = car.skyFloating
        ? car.steer * (24.5 + car.skyFloatLift * 8.5) + bankAssist * 0.45
        : (steerForce + centrifugalForce + bankAssist + edgeAssist) * (car.airborne ? 0.52 : 1.0);
      const latGrip = car.skyFloating
        ? 4.2 + car.skyFloatLift * 1.4
        : (car.airborne ? 3.4 : car.isDrifting ? 9.4 : 12.2) * gripBonus;
      car.velLat = THREE.MathUtils.damp(car.velLat, targetLatVel, latGrip, dt);

      car.totalS += car.velS * dt;
      car.lateral += car.velLat * dt;
      if (car.skyFloating) {
        const borderWarnLat = sm.halfWidth + 52;
        const maxSkyLat = sm.halfWidth + 72;
        const absLat = Math.abs(car.lateral);
        if (absLat > borderWarnLat) {
          const side = Math.sign(car.lateral);
          const zoneFrac = THREE.MathUtils.clamp((absLat - borderWarnLat) / (maxSkyLat - borderWarnLat), 0, 1);
          // Smooth aerodynamic thermal wind cushion & upward draft along the sky border
          car.velLat -= side * zoneFrac * 36 * dt;
          car.velY += zoneFrac * 8.5 * dt;
          car.skyFloatLift = Math.min(1, car.skyFloatLift + zoneFrac * 0.28);
          if (car.isPlayer && this.phase === 'racing' && zoneFrac > 0.35 && this.skyBorderCooldown <= 0) {
            this.skyBorderCooldown = 3.0;
            this.sound.playPhaseBlink();
            this.effects.spawnRing(
              car.visual.root.position.x,
              car.visual.root.position.y + 0.4,
              car.visual.root.position.z,
              0x38bdf8,
              9.4,
            );
            this.effects.spawnBurst(
              car.visual.root.position.x,
              car.visual.root.position.y + 0.8,
              car.visual.root.position.z,
              14,
              0x67e8f9,
            );
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: 'THERMAL BORDER!',
              sublabel: 'AERO UPDRAFT CUSHION',
              tone: 'cyan',
            });
          }
          if (absLat > maxSkyLat) {
            car.lateral = side * maxSkyLat;
            if (Math.sign(car.velLat) === side) {
              car.velLat *= 0.22;
            }
            car.velLat -= side * 5.0;
          }
        }
      }

      // --- SPEEDRUNNER EXPLOIT 2: "CURB-LAUNCH" JUMP BUG ---
      const nearInnerLeft = sm.curvature < -0.14 && car.lateral < -(sm.halfWidth - 2.6);
      const nearInnerRight = sm.curvature > 0.14 && car.lateral > sm.halfWidth - 2.6;
      if (
        car.isPlayer &&
        this.phase === 'racing' &&
        !car.airborne &&
        car.isDrifting &&
        car.boostTimer > 0 &&
        this.curbLaunchCooldown <= 0 &&
        (nearInnerLeft || nearInnerRight)
      ) {
        this.curbLaunchCooldown = 1.6;
        car.airborne = true;
        car.airTime = 0;
        car.airSpinDeg = 0;
        car.airSpinAwarded = false;
        car.velY = 17.8;
        car.squashY = 0.66; // Dramatic suspension compression pop!
        this.sound.playCurbLaunch();
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.32);
        this.callbacks.onPopup({
          id: this.popupSeq++,
          label: 'CURB LAUNCH!',
          sublabel: 'FLICK TO SPIN 360',
          tone: 'cyan',
        });
        this.effects.spawnBurst(
          car.visual.root.position.x,
          car.visual.root.position.y + 0.3,
          car.visual.root.position.z,
          12,
          0x22d3ee,
        );
      }

      // --- STUNT RAMP JUMP PHYSICS ---
      const rampInfo = this.track.getRampHeight(car.totalS, car.lateral);
      if (rampInfo.onRamp && rampInfo.ramp && !car.airborne && !car.skyFloating) {
        car.heightAboveRoad = Math.max(car.heightAboveRoad, rampInfo.height);
        car.wasOnRamp = true;
        car.lastRampSpeedY = rampInfo.ramp.launchSpeedY * THREE.MathUtils.clamp(car.velS / 58, 0.86, 1.38);
        car.bodyPitch = THREE.MathUtils.damp(car.bodyPitch, -0.22, 10, dt);
      } else if (car.wasOnRamp && !rampInfo.onRamp && !car.airborne) {
        car.airborne = true;
        car.airTime = 0;
        car.airSpinDeg = 0;
        car.airSpinAwarded = false;
        this.airRollSeqCount = 0;
        this.airRollLastDir = 0;
        car.wasOnRamp = false;

        // --- SPEEDRUNNER GLITCH 3: "SKY FLING" (ramp + boost + full lock!) ---
        if (car.isPlayer && this.phase === 'racing' && car.boostTimer > 0 && Math.abs(targetSteer) > 0.72) {
          car.velY = 26.2;
          car.velS = Math.max(car.velS, Math.min(Math.max(122, baseMaxSpeed * 1.48), car.velS * 1.24));
          car.hyperSnapTimer = Math.max(car.hyperSnapTimer, 1.35);
          this.tricks += 1;
          this.trickCoinsEarned += 20;
          this.raceCoins += 20;
          this.save.coins += 20;
          this.markSaveDirty();
          this.sound.playSkyFling();
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.5);
          this.callbacks.onBoostBurst('fling');
          this.callbacks.onPopup({
            id: this.popupSeq++,
            label: 'SKY FLING! +20',
            sublabel: 'SLINGSHOT GLITCH',
            tone: 'pink',
          });
          this.effects.spawnRing(
            car.visual.root.position.x,
            car.visual.root.position.y,
            car.visual.root.position.z,
            0xf472b6,
            9.2,
          );
          this.effects.spawnBurst(
            car.visual.root.position.x,
            car.visual.root.position.y + 0.6,
            car.visual.root.position.z,
            18,
            0xf472b6,
          );
        } else if (
          car.isPlayer &&
          this.phase === 'racing' &&
          car.boostTimer > 0 &&
          car.velS >= 62 &&
          Math.abs(targetSteer) <= 0.72
        ) {
          // --- NEW TRICK: "AERO SLINGSHOT" (+35 coins & surge!) ---
          car.velS = Math.max(car.velS, Math.min(Math.max(120, baseMaxSpeed * 1.46), car.velS * 1.18));
          car.velY = Math.max(car.lastRampSpeedY, 21.5);
          this.tricks += 1;
          this.trickCoinsEarned += 35;
          this.raceCoins += 35;
          this.save.coins += 35;
          this.markSaveDirty();
          this.sound.playTrickSuccess();
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.36);
          this.callbacks.onBoostBurst('trick');
          this.callbacks.onPopup({
            id: this.popupSeq++,
            label: 'AERO SLINGSHOT! +35',
            sublabel: 'SKY SURGE',
            tone: 'cyan',
          });
          this.effects.spawnRing(car.visual.root.position.x, car.visual.root.position.y, car.visual.root.position.z, 0x2dd4bf, 8.6);
          this.effects.spawnBurst(car.visual.root.position.x, car.visual.root.position.y + 0.5, car.visual.root.position.z, 16, 0x2dd4bf);
        } else if (!car.isPlayer && this.phase === 'racing' && Math.random() < 0.38) {
          // AI Bot performs Sky Fling / Air Spin stunt off ramps!
          car.velY = 23.0;
          car.airSpinDeg = 35;
          car.boostTimer = Math.max(car.boostTimer, 0.9);
          this.effects.spawnRing(car.visual.root.position.x, car.visual.root.position.y, car.visual.root.position.z, 0xf472b6, 6.2);
        } else {
          car.velY = car.lastRampSpeedY;
          if (car.isPlayer && this.phase === 'racing') {
            this.sound.playJump();
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
          }
        }
      }

      if (car.skyFloating) {
        // --- SKY-FLOAT / AERO-GLIDE: lift, gravity & hover depend on your speed, boost & ability! ---
        car.skyFloatTime += dt;
        car.airTime += dt;
        const speedFrac = THREE.MathUtils.clamp(car.velS / 62, 0, 1.55);
        const boostLift = car.hyperSnapTimer > 0 ? 0.56 : car.boostTimer > 0 ? 0.38 : 0;
        const abilityLift = car.isPlayer && this.abilityActiveTimer > 0 ? 0.28 : 0;
        const chargeCarry = car.driftCharged ? 0.16 : car.driftCharge * 0.12;
        const rawLift = speedFrac * 0.72 + boostLift + abilityLift + chargeCarry;
        car.skyFloatLift = THREE.MathUtils.clamp(rawLift / 1.25, 0.08, 1.0);

        if (rawLift >= 1.02 && car.heightAboveRoad < 8.5) {
          // High speed / boost / ability generates real thermal lift so you float & even climb slightly!
          const hoverTargetVy = (rawLift - 0.92) * 8.5 + Math.sin(this.elapsedClock * 5.2) * 0.85;
          car.velY = THREE.MathUtils.damp(car.velY, THREE.MathUtils.clamp(hoverTargetVy, -1.5, 6.2), 4.2, dt);
        } else {
          // Faster = gentler gravity & slower sink; slower = drops faster into the clouds!
          const glideGravity = THREE.MathUtils.lerp(24.5, 3.2, Math.min(1, car.skyFloatLift * 1.12));
          car.velY -= glideGravity * dt;
          const maxSinkSpeed = -THREE.MathUtils.lerp(18.5, 3.6, Math.min(1, car.skyFloatLift * 1.08));
          if (car.velY < maxSinkSpeed) car.velY = THREE.MathUtils.damp(car.velY, maxSinkSpeed, 6.5, dt);
        }

        // Gentle aero ceiling so insane boost doesn't vanish off-screen
        if (car.heightAboveRoad > 11 && car.velY > 0) {
          car.velY *= Math.max(0, 1 - dt * 4.5);
        }
        if (airBrakeInput) {
          car.velY -= 18.0 * dt;
        }
        car.heightAboveRoad += car.velY * dt;

        // Evade-style air-strafe carving adds smooth momentum & responsive glide redirection!
        const tb = car.isPlayer ? getCarSpec(car.carId).trimBonus : undefined;
        const hitboxBonus = (tb?.hitboxBonus ?? 0) + (car.trimPrimeTimer > 0 ? 0.95 : 0);
        const strafeBonus = tb?.airStrafeBonus ?? 1.0;

        if (car.isPlayer && Math.abs(targetSteer) > 0.22 && car.skyFloatLift > 0.24) {
          const airStrafeCap = Math.max(132, baseMaxSpeed * (1.58 + (strafeBonus - 1) * 0.14));
          if (car.velS < airStrafeCap) {
            car.velS = Math.min(airStrafeCap, car.velS + Math.abs(targetSteer) * 9.2 * strafeBonus * dt);
          }
          car.velLat = THREE.MathUtils.damp(car.velLat, targetSteer * (24 + (strafeBonus - 1) * 10), 4.2, dt);
        }
        car.airPeakHeight = Math.max(car.airPeakHeight, car.heightAboveRoad);

        // Evade-style Trim Launch when floating/falling down onto a Stunt Ramp, Trim Slope, or Banked Curb!
        const hitRampTrim =
          rampInfo.onRamp &&
          rampInfo.ramp &&
          car.heightAboveRoad <= rampInfo.height + 1.65 + hitboxBonus &&
          car.heightAboveRoad >= -3.6 &&
          car.velY <= 4.4 &&
          car.trimCooldown <= 0;
        const hitCurbTrim =
          !rampInfo.onRamp &&
          car.skyFloatTime >= 0.2 &&
          car.velY < -0.5 &&
          Math.abs(car.lateral) >= sm.halfWidth - (4.2 + hitboxBonus * 0.65) &&
          Math.abs(car.lateral) <= sm.halfWidth + 1.45 &&
          car.heightAboveRoad <= 1.15 + hitboxBonus * 0.45 &&
          car.heightAboveRoad >= -3.4 &&
          car.trimCooldown <= 0;

        if (hitRampTrim) {
          this.triggerTrimLaunch(car, rampInfo.height, baseMaxSpeed, 'RAMP TRIM', sm.halfWidth);
        } else if (hitCurbTrim) {
          this.triggerTrimLaunch(car, 0.2, baseMaxSpeed, 'CURB TRIM', sm.halfWidth);
        } else {
          // Re-entering over the track cleanly lands or hops back up onto the curb with a SKY SAVE bonus!
          const insideRoad = Math.abs(car.lateral) <= sm.halfWidth - 0.65;
          const deckFloorH = rampInfo.onRamp ? rampInfo.height : 0;
          if (insideRoad && car.heightAboveRoad >= -3.6) {
            const savedDuration = car.skyFloatTime;
            car.skyFloating = false;
            car.skyFloatTime = 0;
            car.skyFloatLift = 0;
            if (car.heightAboveRoad < deckFloorH + 0.2) {
              car.heightAboveRoad = deckFloorH + 0.25;
              car.velY = Math.max(car.velY, 3.8);
            }
            if (car.heightAboveRoad <= deckFloorH + 0.45 && car.velY <= 0.5) {
              car.airborne = false;
              car.wasOnRamp = false;
              car.airSpinDeg = 0;
              car.airSpinAwarded = false;
              car.velY = 0;
              car.squashY = 0.78;
              if (car.isPlayer && this.phase === 'racing') {
                this.justLandedTimer = 0.35;
              }
            }
            if (car.isPlayer && this.phase === 'racing' && savedDuration >= 0.45) {
              car.boostTimer = Math.max(car.boostTimer, 0.78);
              this.tricks += 1;
              this.trickCoinsEarned += 25;
              this.raceCoins += 25;
              this.save.coins += 25;
              this.markSaveDirty();
              this.sound.playTrickSuccess();
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.26);
              this.callbacks.onBoostBurst('trick');
              this.callbacks.onPopup({
                id: this.popupSeq++,
                label: 'SKY SAVE! +25',
                sublabel: 'GLIDED BACK ON TRACK',
                tone: 'emerald',
              });
              this.effects.spawnRing(
                car.visual.root.position.x,
                car.visual.root.position.y,
                car.visual.root.position.z,
                0x34d399,
                8.0,
              );
            }
          } else if (car.heightAboveRoad < -26 || (car.skyFloatTime > 9.5 && car.heightAboveRoad < -10)) {
            this.triggerCliffFall(
              car,
              sm,
              Math.sign(car.lateral) || car.skyFloatSide,
              'Lost speed and sank into the clouds!',
            );
            continue;
          }
        }
      } else if (car.airborne) {
        car.airTime += dt;
        const tb = car.isPlayer ? getCarSpec(car.carId).trimBonus : undefined;
        const strafeBonus = tb?.airStrafeBonus ?? 1.0;
        const hasEquippedGlider = car.isPlayer && Boolean(this.save.equippedCosmetics.glider);
        const airDiveBoost = airBrakeInput && car.heightAboveRoad > 1.6 ? 22.0 : 0;
        const airFloatLift = airGasInput && car.velY < 2 ? 0.74 : 1.0;
        const airGravity = ((car.trimBoostTimer > 0 && car.velY < 0
          ? (hasEquippedGlider ? 18.8 : 21.5)
          : car.velY < -2 && hasEquippedGlider ? 22.8 : 28.5) * airFloatLift) + airDiveBoost;
        car.velY -= airGravity * dt;
        car.heightAboveRoad += car.velY * dt;
        car.airPeakHeight = Math.max(car.airPeakHeight, car.heightAboveRoad);
        // Evade-style air-strafe carve while riding a Trim jump (stronger on Trim Pro cars!)
        if (car.isPlayer && (car.trimBoostTimer > 0 || tb) && Math.abs(targetSteer) > 0.2) {
          const strafeCap = Math.max(136, baseMaxSpeed * (1.58 + (strafeBonus - 1) * 0.14));
          if (car.velS < strafeCap && !airBrakeInput) {
            car.velS = Math.min(strafeCap, car.velS + Math.abs(targetSteer) * 10.5 * strafeBonus * dt);
          }
          car.velLat = THREE.MathUtils.damp(car.velLat, targetSteer * (21 + (strafeBonus - 1) * 9), 3.6, dt);
        }

        // --- STUNT TRICKS: AIR SPINS (360° / 720°) & SKY BARREL ROLL ---
        if (!car.isPlayer && Math.abs(car.airSpinDeg) > 0 && car.airTime < 1.1) {
          car.airSpinDeg += 390 * dt;
        }
        if (car.isPlayer && this.phase === 'racing') {
          if (Math.abs(targetSteer) > 0.35) {
            car.airSpinDeg += targetSteer * 620 * dt;
          }
          // Detect rapid L -> R -> L or R -> L -> R steer flick for Barrel Roll!
          if (!this.barrelRollActive && this.barrelRollCooldown <= 0 && Math.abs(targetSteer) > 0.62) {
            const sDir = Math.sign(targetSteer);
            if (sDir !== this.airRollLastDir) {
              this.airRollLastDir = sDir;
              this.airRollSeqCount += 1;
              if (this.airRollSeqCount >= 3) {
                this.airRollSeqCount = 0;
                this.barrelRollActive = true;
                this.barrelRollProgress = 0;
                this.barrelRollCooldown = 1.1;
                this.barrelRollDir = sDir;
                car.boostTimer = Math.max(car.boostTimer, 0.85);
                this.tricks += 1;
                this.trickCoinsEarned += 35;
                this.raceCoins += 35;
                this.save.coins += 35;
                this.markSaveDirty();
                this.sound.playTrickSuccess();
                this.callbacks.onBoostBurst('trick');
                this.callbacks.onPopup({
                  id: this.popupSeq++,
                  label: 'BARREL ROLL! +35',
                  sublabel: 'AERIAL FLIP',
                  tone: 'pink',
                });
                this.effects.spawnRing(
                  car.visual.root.position.x,
                  car.visual.root.position.y,
                  car.visual.root.position.z,
                  0xf472b6,
                  7.4,
                );
              }
            }
          }

          // --- NEW GLITCH: GHOST VAULT (air + boost + double flick opposite!) ---
          if (
            this.ghostVaultCooldown <= 0 &&
            car.boostTimer > 0 &&
            Math.abs(targetSteer) > 0.65
          ) {
            const vDir = Math.sign(targetSteer);
            if (this.airVaultLastDir !== 0 && vDir === -this.airVaultLastDir && this.airVaultTimer > 0) {
              this.airVaultLastDir = 0;
              this.airVaultTimer = 0;
              this.ghostVaultCooldown = 3.2;
              this.phaseBlinkTimer = Math.max(this.phaseBlinkTimer, 0.7);
              car.visual.setGhostMode(true);
              this.effects.spawnRing(car.visual.root.position.x, car.visual.root.position.y, car.visual.root.position.z, 0xe879f9, 8.2);
              car.totalS += 26;
              this.tricks += 1;
              this.trickCoinsEarned += 30;
              this.raceCoins += 30;
              this.save.coins += 30;
              this.markSaveDirty();
              this.sound.playPhaseBlink();
              this.callbacks.onBoostBurst('blink');
              this.callbacks.onPopup({
                id: this.popupSeq++,
                label: 'GHOST VAULT! +30',
                sublabel: 'AIR PHASE +26M',
                tone: 'purple',
              });
            } else if (vDir !== this.airVaultLastDir) {
              this.airVaultLastDir = vDir;
              this.airVaultTimer = 0.36;
            }
          }
        }

        const groundH = rampInfo.onRamp ? rampInfo.height : 0;
        const airTb = car.isPlayer ? getCarSpec(car.carId).trimBonus : undefined;
        const airHitBonus = (airTb?.hitboxBonus ?? 0) + (car.trimPrimeTimer > 0 ? 0.95 : 0);
        if (
          rampInfo.onRamp &&
          rampInfo.ramp &&
          car.airTime > 0.14 &&
          car.velY < 0.2 &&
          car.heightAboveRoad <= rampInfo.height + 1.45 + airHitBonus &&
          car.trimCooldown <= 0
        ) {
          // Falling down onto ANY ramp or Evade slope triggers a soaring momentum Trim Launch!
          this.triggerTrimLaunch(car, rampInfo.height, baseMaxSpeed, 'RAMP TRIM', sm.halfWidth);
        } else if (car.heightAboveRoad <= groundH && car.velY < 0) {
          car.heightAboveRoad = groundH;
          car.velY = 0;
          car.airborne = false;
          car.wasOnRamp = false;
          car.airPeakHeight = 0;
          car.squashY = 0.78;
          if (car.isPlayer && this.phase === 'racing') {
            this.justLandedTimer = 0.35; // Open Mega-Hop Bounce window!
          }

          const absSpin = Math.abs(car.airSpinDeg);
          if (car.isPlayer && this.phase === 'racing' && absSpin >= 620 && !car.airSpinAwarded) {
            car.airSpinAwarded = true;
            this.tricks += 1;
            this.trickCoinsEarned += 45;
            this.raceCoins += 45;
            this.save.coins += 45;
            this.markSaveDirty();
            car.boostTimer = Math.max(car.boostTimer, 1.35);
            this.sound.playTrickSuccess();
            haptics.trigger('trick');
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.44);
            this.callbacks.onBoostBurst('trick');
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: '720° TORNADO! +45',
              sublabel: 'INSANE DOUBLE SPIN',
              tone: 'cyan',
            });
            this.effects.spawnRing(
              car.visual.root.position.x,
              car.visual.root.position.y,
              car.visual.root.position.z,
              0x38bdf8,
              8.8,
            );
            this.effects.spawnBurst(
              car.visual.root.position.x,
              car.visual.root.position.y + 0.6,
              car.visual.root.position.z,
              18,
              0x38bdf8,
            );
          } else if (car.isPlayer && this.phase === 'racing' && absSpin >= 300 && !car.airSpinAwarded) {
            car.airSpinAwarded = true;
            this.tricks += 1;
            this.trickCoinsEarned += 25;
            this.raceCoins += 25;
            this.save.coins += 25;
            this.markSaveDirty();
            car.boostTimer = Math.max(car.boostTimer, 0.95);
            this.sound.playTrickSuccess();
            haptics.trigger('trick');
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
            this.callbacks.onBoostBurst('trick');
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: '360° SPIN! +25',
              sublabel: 'CLEAN LANDING',
              tone: 'gold',
            });
            this.effects.spawnRing(
              car.visual.root.position.x,
              car.visual.root.position.y,
              car.visual.root.position.z,
              0xfacc15,
              7.0,
            );
            this.effects.spawnBurst(
              car.visual.root.position.x,
              car.visual.root.position.y + 0.6,
              car.visual.root.position.z,
              15,
              0xfacc15,
            );
          } else if (car.isPlayer && this.phase === 'racing') {
            this.sound.playImpact(0.55);
            haptics.trigger('land');
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
          }
          car.airSpinDeg = 0;
          car.airSpinAwarded = false;
          this.effects.spawnSmoke(car.visual.root.position.x, car.visual.root.position.y, car.visual.root.position.z, 1.0, 'white');
        }
      } else if (!rampInfo.onRamp) {
        car.heightAboveRoad = THREE.MathUtils.damp(car.heightAboveRoad, 0, 16, dt);
        // Weight transfer: boost lifts front nose slightly, handbrake dives suspension forward
        const targetPitch = car.hyperSnapTimer > 0
          ? -0.075
          : car.boostTimer > 0
            ? -0.055
            : isHandbraking
              ? 0.045
              : 0;
        car.bodyPitch = THREE.MathUtils.damp(car.bodyPitch, targetPitch, 9.5, dt);
      }

      car.squashY = THREE.MathUtils.damp(car.squashY, 1, 14, dt);
      const rollStiffness = Math.max(0.76, 1 - upgrades.tires * 0.06);
      const targetRoll = car.skyFloating
        ? -car.steer * (0.28 + car.skyFloatLift * 0.12)
        : car.isDrifting
          ? -car.steer * 0.135 * rollStiffness
          : -car.steer * 0.055 * rollStiffness;
      car.bodyRoll = THREE.MathUtils.damp(car.bodyRoll, targetRoll, car.skyFloating ? 7 : 9.5, dt);
      car.wheelSpin += (car.velS / 0.44) * dt;

      // Forgiving guardrails vs open outer hairpin cliffs — players enter speed-based Sky-Float instead of instant wipeout!
      if (!car.skyFloating) {
        const edgeLimit = sm.halfWidth - 1.2;
        const cliffLimit = car.isPlayer ? sm.halfWidth + 1.95 : sm.halfWidth + 0.55;

        if (car.lateral < -edgeLimit) {
          if ((sm.guardrailLeft || (car.isPlayer && Math.abs(car.steer) < 0.85)) && !car.airborne) {
            car.lateral = -edgeLimit;
            if (car.velLat < -5 && car.isPlayer && this.phase === 'racing') this.sound.playImpact(0.28);
            car.velLat = Math.abs(car.velLat) * 0.35 + 4.5;
          } else if (car.lateral < -cliffLimit) {
            if (car.isPlayer && this.phase !== 'racing') {
              car.lateral = -edgeLimit;
              car.velLat = 5;
            } else if (car.isPlayer && this.phase === 'racing') {
              this.enterSkyFloat(car, sm, -1);
            } else {
              this.triggerCliffFall(car, sm, -1);
              continue;
            }
          }
        } else if (car.lateral > edgeLimit) {
          if ((sm.guardrailRight || (car.isPlayer && Math.abs(car.steer) < 0.85)) && !car.airborne) {
            car.lateral = edgeLimit;
            if (car.velLat > 5 && car.isPlayer && this.phase === 'racing') this.sound.playImpact(0.28);
            car.velLat = -Math.abs(car.velLat) * 0.35 - 4.5;
          } else if (car.lateral > cliffLimit) {
            if (car.isPlayer && this.phase !== 'racing') {
              car.lateral = edgeLimit;
              car.velLat = -5;
            } else if (car.isPlayer && this.phase === 'racing') {
              this.enterSkyFloat(car, sm, 1);
            } else {
              this.triggerCliffFall(car, sm, 1);
              continue;
            }
          }
        }
      }

      // Check finish line victory! (2 laps standard, 3 laps on Boss rounds every 5 levels)
      if (car.isPlayer && this.phase === 'racing') {
        const totalLaps = getRaceTotalLaps(this.save.level);
        const lap = Math.floor(Math.max(0, car.totalS) / this.track.totalLength) + 1;
        if (lap > totalLaps) {
          const rank = this.computePlayerPosition();
          const podiumBonus = rank === 1 ? 80 : rank === 2 ? 50 : rank === 3 ? 25 : 10;

          const bossCar = this.cars.find((c) => c.isBoss);
          const beatBoss =
            this.isBossRaceActive &&
            (!bossCar || bossCar.takenDown || rank === 1 || car.totalS >= bossCar.totalS);
          const bossBonus = beatBoss ? 250 + Math.min(250, this.save.level * 15) : 0;
          if (beatBoss && this.activeChallenge.kind === 'boss' && !this.activeChallenge.done) {
            this.activeChallenge.done = true;
            this.activeChallenge.progress = 1;
          }

          if (rank === 1) {
            this.winStreak += 1;
          } else {
            this.winStreak = 0;
          }
          try {
            localStorage.setItem(WIN_STREAK_STORAGE_KEY, String(this.winStreak));
          } catch {
            // Ignore storage errors
          }
          const streakBonus = this.winStreak >= 2 ? Math.min(200, (this.winStreak - 1) * 25) : 0;

          this.save.coins += podiumBonus + bossBonus + streakBonus;
          this.save.level += 1;
          this.save.mapSeed += 1;
          this.unlockEligibleLevelTitles(false);
          this.pendingMapRebuild = true;
          if (this.save.bestTime === null || this.raceTime < this.save.bestTime) {
            this.save.bestTime = this.raceTime;
          }
          if (this.liveDriftScore > 0) {
            const finalBank = Math.round(this.liveDriftScore);
            this.raceDriftScore += finalBank;
            if (finalBank > (this.save.bestDriftScore ?? 0)) {
              this.save.bestDriftScore = finalBank;
            }
            this.liveDriftScore = 0;
          }
          persistSaveData(this.save);
          this.lastRewards = {
            podiumBonus,
            trackCoins: Math.max(0, this.raceCoins - this.takedowns * 10 - this.trickCoinsEarned),
            takedownCoins: this.takedowns * 10,
            trickCoins: this.trickCoinsEarned,
            bossBonus,
            streakBonus,
            totalEarned: this.raceCoins + podiumBonus + bossBonus + streakBonus,
          };
          const sorted = [...this.cars].sort((a, b) => {
            if (a.takenDown && !b.takenDown) return 1;
            if (!a.takenDown && b.takenDown) return -1;
            return b.totalS - a.totalS;
          });
          const leaderS = sorted[0]?.totalS ?? car.totalS;
          this.podiumStandings = sorted.slice(0, 6).map((c, idx) => ({
            position: idx + 1,
            name: c.isPlayer ? 'YOU' : c.name,
            carId: c.carId,
            colorHex: `#${c.colorHex.toString(16).padStart(6, '0')}`,
            isPlayer: c.isPlayer,
            timeGapSec: idx === 0 ? 0 : Math.max(0.1, (leaderS - c.totalS) / 58),
          }));
          this.phase = 'victory';
          this.victoryFxTimer = 1.38;
          const winFxSpec = getWinEffectSpec(this.save.equippedCosmetics.winEffect);
          if (winFxSpec) {
            this.effects.spawnWinEffect(
              car.visual.root.position.x,
              car.visual.root.position.y + 0.6,
              car.visual.root.position.z,
              winFxSpec,
            );
          }
          this.sound.playVictory();
          this.sound.setRainAmbient(false);
          haptics.trigger('victory');
          this.emitHud();
        }
      }
    }
  }

  private triggerTrimLaunch(
    car: CarState,
    surfaceH: number,
    baseMaxSpeed: number,
    kind: 'RAMP TRIM' | 'CURB TRIM',
    trackHalfWidth: number,
  ): void {
    const tb = car.isPlayer ? getCarSpec(car.carId).trimBonus : undefined;
    const isPrimed = car.trimPrimeTimer > 0;
    const fallDrop = Math.max(0, car.airPeakHeight - surfaceH);
    const prevDownSpeed = Math.max(0, -car.velY);
    const chainWindow = 4.6 + (tb?.chainWindowBonus ?? 0);

    car.trimChain = car.trimChainTimer > 0 ? Math.min(10, car.trimChain + 1) : 1;
    car.trimChainTimer = chainWindow;
    car.trimBoostTimer = 2.2 + Math.min(1.2, (car.trimChain - 1) * 0.22) + (isPrimed ? 0.8 : 0);
    car.trimCooldown = 0.72;
    car.trimPrimeTimer = 0;
    car.airPeakHeight = 0;
    car.skyFloating = false;
    car.skyFloatTime = 0;
    car.skyFloatLift = 0;
    car.airborne = true;
    car.airTime = 0;
    car.wasOnRamp = false;
    car.airSpinDeg = 0;
    car.airSpinAwarded = false;
    if (kind === 'CURB TRIM') {
      const side = Math.sign(car.lateral) || 1;
      const safeLat = Math.max(0, trackHalfWidth - 1.45);
      if (Math.abs(car.lateral) > safeLat) {
        car.lateral = side * safeLat;
      }
      // Smooth inward carving arc back onto the racing line just like Evade slope redirection
      if (Math.sign(car.velLat) === side || Math.abs(car.velLat) < 4.5) {
        car.velLat = -side * Math.max(6.8, Math.abs(car.velLat) * 0.56);
      }
    }
    const chainBonus = Math.min(5, car.trimChain - 1);
    const hMult = (tb?.heightMult ?? 1.0) * (isPrimed ? 1.24 : 1.0);
    const sMult = (tb?.speedMult ?? 1.0) * (isPrimed ? 1.16 : 1.0);
    car.heightAboveRoad = Math.max(car.heightAboveRoad, surfaceH + 0.48);

    // True Evade rebound physics: BOTH downward speed AND total fall drop convert into explosive upward + forward fly-up!
    const slopeEnergy = prevDownSpeed * 0.78 + fallDrop * 0.62 + (car.velS / 70) * 4.6;
    const rawVy = ((kind === 'RAMP TRIM' ? 23.6 : 21.2) + slopeEnergy + chainBonus * 1.95) * hMult;
    car.velY = THREE.MathUtils.clamp(rawVy, 23.0, isPrimed ? 46.0 : 41.0);

    const speedCap = Math.max(142, baseMaxSpeed * (1.55 + chainBonus * 0.045) * sMult);
    const momentumGain = (Math.max(prevDownSpeed * 1.05, 16) + fallDrop * 0.8 + chainBonus * 4.8) * sMult;
    car.velS = Math.max(car.velS, Math.min(speedCap, Math.max(car.velS + momentumGain, 94)));
    car.boostTimer = Math.max(car.boostTimer, 1.65 + chainBonus * 0.2 + (isPrimed ? 0.5 : 0));
    car.hyperSnapTimer = Math.max(car.hyperSnapTimer, car.trimChain >= 2 || isPrimed ? 1.05 : 0);
    car.squashY = isPrimed ? 0.5 : 0.56;

    const px = car.visual.root.position.x;
    const py = car.visual.root.position.y;
    const pz = car.visual.root.position.z;
    const primaryHex = isPrimed ? 0xfb923c : car.trimChain >= 3 ? 0xe879f9 : car.trimChain >= 2 ? 0xfde047 : 0x22d3ee;
    this.effects.spawnRing(px, py + 0.2, pz, primaryHex, 11.4 + chainBonus * 1.4 + (isPrimed ? 2.4 : 0));
    this.effects.spawnRing(px, py + 0.75, pz, 0xffffff, 8.0 + chainBonus * 0.9);
    this.effects.spawnRing(px, py + 1.35, pz, 0x38bdf8, 6.2);
    if (isPrimed) {
      this.effects.spawnRing(px, py + 2.0, pz, 0xfde047, 9.6);
    }
    this.effects.spawnBurst(px, py + 0.55, pz, 24 + chainBonus * 4 + (isPrimed ? 12 : 0), primaryHex);

    if (car.isPlayer && this.phase === 'racing') {
      const baseReward = kind === 'RAMP TRIM' ? 40 : 30;
      const reward = baseReward + Math.min(80, (car.trimChain - 1) * 20) + (isPrimed ? 35 : 0);
      this.tricks += 1;
      this.trickCoinsEarned += reward;
      this.raceCoins += reward;
      this.save.coins += reward;
      this.gainFever(0.26 + chainBonus * 0.06 + (isPrimed ? 0.14 : 0));
      this.updateChallengeProgress();
      this.markSaveDirty();
      this.sound.playTrimLaunch(car.trimChain, isPrimed || Boolean(tb));
      haptics.trigger('trick');
      this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.62, 0.38 + chainBonus * 0.06 + (isPrimed ? 0.12 : 0)));
      this.callbacks.onBoostBurst(isPrimed ? 'snap' : 'fling');
      const chainTag = car.trimChain >= 2 ? ` ×${car.trimChain}` : '';
      const prefix = isPrimed ? 'SUPER ' : '';
      this.callbacks.onPopup({
        id: this.popupSeq++,
        label: `${prefix}${kind}${chainTag}! +${reward}`,
        sublabel: isPrimed
          ? 'TRIM ABILITY REBOUND!'
          : car.trimChain >= 4
            ? 'EVADE GOD CHAIN · SOARING!'
            : car.trimChain >= 2
              ? 'EVADE CHAIN · KEEP CARVING'
              : tb
                ? tb.label
                : 'SLOPE MOMENTUM BOOST',
        tone: isPrimed ? 'orange' : car.trimChain >= 3 ? 'purple' : car.trimChain >= 2 ? 'gold' : 'cyan',
      });
    }
  }

  private enterSkyFloat(car: CarState, sm: TrackSample, sideSign: number): void {
    car.skyFloating = true;
    car.skyFloatTime = 0;
    car.skyFloatSide = sideSign;
    car.airborne = true;
    car.isDrifting = false;
    car.wasOnRamp = false;
    car.airSpinDeg = 0;
    car.airSpinAwarded = false;
    const speedRatio = THREE.MathUtils.clamp(car.velS / 65, 0, 1.5);
    const boostPop = car.hyperSnapTimer > 0 ? 4.8 : car.boostTimer > 0 ? 3.2 : 0;
    car.velY = Math.max(car.velY, 3.2 + speedRatio * 6.8 + boostPop);
    car.skyFloatLift = THREE.MathUtils.clamp((speedRatio * 0.72 + (boostPop > 0 ? 0.38 : 0)) / 1.25, 0.12, 1.0);
    const launchX = sm.pos.x + sm.right.x * car.lateral + sm.normal.x * car.heightAboveRoad;
    const launchY = sm.pos.y + sm.right.y * car.lateral + sm.normal.y * car.heightAboveRoad;
    const launchZ = sm.pos.z + sm.right.z * car.lateral + sm.normal.z * car.heightAboveRoad;
    this.effects.spawnRing(launchX, launchY, launchZ, 0x38bdf8, 8.2);
    this.effects.spawnBurst(launchX, launchY + 0.4, launchZ, 12, 0x67e8f9);
    this.sound.playJump();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
    this.callbacks.onPopup({
      id: this.popupSeq++,
      label: 'SKY FLOAT!',
      sublabel: 'FAST = LIFT · STEER BACK',
      tone: 'cyan',
    });
  }

  private triggerCliffFall(
    car: CarState,
    sm: TrackSample,
    sideSign: number,
    reason = 'Slid off the sky cliff!',
  ): void {
    car.skyFloating = false;
    car.skyFloatTime = 0;
    car.skyFloatLift = 0;
    car.falling = true;
    car.fallTimer = 0;
    car.fallPos
      .copy(sm.pos)
      .addScaledVector(sm.right, car.lateral)
      .addScaledVector(sm.normal, car.heightAboveRoad);
    car.fallVel
      .copy(sm.tangent)
      .multiplyScalar(car.velS * 0.72)
      .addScaledVector(sm.right, sideSign * Math.max(10, Math.abs(car.velLat) * 0.9));
    car.fallVel.y = Math.max(4, car.velY + 3.5);
    car.fallRotVel.set(2.4 + Math.random() * 2, sideSign * 3.5, sideSign * 4.5);
    car.visual.shadowMesh.visible = false;
    car.visual.flames.group.visible = false;

    if (car.isPlayer && this.phase === 'racing') {
      this.wipeoutReason = reason;
      this.lastRewards = {
        podiumBonus: 0,
        trackCoins: Math.max(0, this.raceCoins - this.takedowns * 10 - this.trickCoinsEarned),
        takedownCoins: this.takedowns * 10,
        trickCoins: this.trickCoinsEarned,
        bossBonus: 0,
        streakBonus: 0,
        totalEarned: this.raceCoins,
      };
      this.sound.playWipeout();
      this.sound.setRainAmbient(false);
      this.shakeIntensity = 0.55;
      this.phase = 'wipeout';
      this.emitHud();
    } else if (!car.isPlayer && car.knockedByPlayerTimer > 0 && !car.takenDown) {
      this.awardTakedown(car, 'CLIFF TAKEDOWN · +10');
    } else {
      car.takenDown = true;
      car.respawnTimer = 4.2;
    }
  }

  private updateFallingCar(car: CarState, dt: number): void {
    car.fallTimer += dt;
    car.fallVel.y -= 28 * dt;
    car.fallPos.addScaledVector(car.fallVel, dt);
    car.visual.root.position.copy(car.fallPos);
    car.visual.bodyGroup.rotation.x += car.fallRotVel.x * dt;
    car.visual.bodyGroup.rotation.y += car.fallRotVel.y * dt;
    car.visual.bodyGroup.rotation.z += car.fallRotVel.z * dt;

    if (car.fallTimer > 3.2) {
      car.falling = false;
      if (!car.isPlayer) {
        car.visual.root.visible = false;
        car.takenDown = true;
        car.respawnTimer = 3.0;
      }
    }
  }

  private resolveCollisions(): void {
    const carLen = 4.25;
    const carWid = 2.4;

    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i];
      if (a.falling || a.takenDown) continue;
      for (let j = i + 1; j < this.cars.length; j++) {
        const b = this.cars[j];
        if (b.falling || b.takenDown) continue;
        if (Math.abs(a.heightAboveRoad - b.heightAboveRoad) > 2.2) continue;

        let ds = a.totalS - b.totalS;
        const halfLen = this.track.totalLength * 0.5;
        if (ds > halfLen) ds -= this.track.totalLength;
        if (ds < -halfLen) ds += this.track.totalLength;

        const dl = a.lateral - b.lateral;
        if (Math.abs(ds) < carLen && Math.abs(dl) < carWid) {
          const signL = dl >= 0 ? 1 : -1;
          const overlapL = carWid - Math.abs(dl);
          const push = overlapL * 0.55;
          const aBoosting = a.boostTimer > 0;
          const bBoosting = b.boostTimer > 0;

          if (a.isPlayer) {
            // Phase Blink & Micro-Slip glide past rivals cleanly!
            if (this.phaseBlinkTimer > 0) continue;
            const guarded = this.abilityActiveTimer > 0 && (this.activeAbilityId === 'bumper-guard' || this.activeAbilityId === 'micro-slip');

            b.knockedByPlayerTimer = 2.6;
            const force = aBoosting ? 35 : 22 + Math.abs(a.velLat) * 0.45;
            b.lateral -= signL * push * 1.45;
            b.velLat -= signL * force;
            a.lateral += signL * push * (guarded ? 0.15 : 0.4);
            a.velLat += signL * (guarded ? 1.8 : 4.5);

            this.sound.playImpact(aBoosting ? 1.25 : 0.85);
            haptics.trigger('collision');
            this.shakeIntensity = Math.max(this.shakeIntensity, aBoosting ? 0.42 : 0.22);
            this.effects.spawnBurst(
              (a.visual.root.position.x + b.visual.root.position.x) * 0.5,
              a.visual.root.position.y + 0.7,
              (a.visual.root.position.z + b.visual.root.position.z) * 0.5,
              10,
              0xfde047,
            );

            // Side-swiping a rival while boosting can trigger SKY FLING catapult!
            if (a.hyperSnapTimer > 0 && !a.airborne && Math.abs(a.velLat) > 8) {
              a.airborne = true;
              a.velY = 24.5;
              a.velS = Math.min(118, a.velS * 1.18);
              this.tricks += 1;
              this.trickCoinsEarned += 20;
              this.raceCoins += 20;
              this.save.coins += 20;
              this.markSaveDirty();
              this.sound.playSkyFling();
              this.callbacks.onBoostBurst('fling');
              this.callbacks.onPopup({
                id: this.popupSeq++,
                label: 'SKY FLING! +20',
                sublabel: 'RIVAL SLINGSHOT',
                tone: 'pink',
              });
              this.effects.spawnRing(
                a.visual.root.position.x,
                a.visual.root.position.y,
                a.visual.root.position.z,
                0xf472b6,
                8.6,
              );
            }

            if (aBoosting && Math.abs(ds) < 3.5) {
              const smB = this.track.sampleAtS(b.totalS, this._sample);
              this.triggerCliffFall(b, smB, -signL);
              b.knockedByPlayerTimer = 0;
              if (!b.takenDown) {
                this.awardTakedown(b, 'BOOST SLAM · +10');
              }
            }
          } else {
            a.lateral += signL * push;
            b.lateral -= signL * push;
            a.velLat += signL * 7.5;
            b.velLat -= signL * 7.5;
            if (bBoosting) a.velLat += signL * 10;
          }
        } else if (
          a.isPlayer &&
          !this.nearMissCooldowns.has(b.id) &&
          Math.abs(ds) < 4.9 &&
          Math.abs(dl) >= carWid &&
          Math.abs(dl) <= 3.9 &&
          a.velS > 40
        ) {
          // Clean Near-Miss Scrape!
          this.nearMissCooldowns.set(b.id, 3.2);
          this.nearMissCount += 1;
          this.trickCoinsEarned += 15;
          this.raceCoins += 15;
          this.save.coins += 15;
          this.markSaveDirty();
          a.driftCharge = Math.min(1, a.driftCharge + 0.22);
          if (a.driftCharge >= 1) a.driftCharged = true;
          this.gainFever(0.16);
          this.updateChallengeProgress();
          this.sound.playCoin();
          this.effects.spawnBurst(
            (a.visual.root.position.x + b.visual.root.position.x) * 0.5,
            a.visual.root.position.y + 0.7,
            (a.visual.root.position.z + b.visual.root.position.z) * 0.5,
            8,
            0xfacc15,
          );
          this.callbacks.onPopup({
            id: this.popupSeq++,
            label: 'NEAR MISS! +15',
            sublabel: '+22% BOOST CHARGE',
            tone: 'gold',
          });
        }
      }
    }
  }

  private awardTakedown(victim: CarState, sublabel: string): void {
    victim.takenDown = true;
    victim.respawnTimer = 4.6;
    victim.knockedByPlayerTimer = 0;
    this.takedowns += 1;
    this.raceCoins += 10;
    this.save.coins += 10;
    this.markSaveDirty();
    this.hitstopTimer = 0.042;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.5);
    this.sound.playTakedown();
    this.effects.spawnBurst(
      victim.visual.root.position.x,
      victim.visual.root.position.y + 1.1,
      victim.visual.root.position.z,
      16,
      victim.colorHex,
    );
    this.callbacks.onPopup({
      id: this.popupSeq++,
      label: '+1 TAKEDOWN',
      sublabel,
      tone: 'orange',
    });
  }

  private syncCarVisuals(dt: number): void {
    const t = this.elapsedClock;

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      if (car.falling || car.takenDown) continue;

      const sm = this.track.sampleAtS(car.totalS, this._sample);
      const pos = this._carWorldPos[i];
      pos
        .copy(sm.pos)
        .addScaledVector(sm.right, car.lateral)
        .addScaledVector(sm.normal, car.heightAboveRoad);

      car.visual.root.position.copy(pos);

      this._leftAxis.copy(sm.right).negate();
      this._basisMat.makeBasis(this._leftAxis, sm.normal, sm.tangent);
      this._baseQuat.setFromRotationMatrix(this._basisMat);

      const spinRad = car.airborne ? (car.airSpinDeg * Math.PI) / 180 : 0;
      this._yawQuat.setFromAxisAngle(this._upAxis, -(car.driftAngle + spinRad));
      car.visual.root.quaternion.copy(this._baseQuat).multiply(this._yawQuat);

      const airPitch = car.airborne ? THREE.MathUtils.clamp(-car.velY * 0.022, -0.34, 0.34) : car.bodyPitch;
      const barrelRollAngle = car.isPlayer && this.barrelRollActive
        ? this.barrelRollDir * this.barrelRollProgress * Math.PI * 2
        : !car.isPlayer && car.aiBarrelRollTimer > 0
          ? (1 - car.aiBarrelRollTimer) * Math.PI * 2
          : 0;
      car.visual.bodyGroup.rotation.set(airPitch, 0, car.bodyRoll + barrelRollAngle);
      car.visual.bodyGroup.scale.set(
        1 + (1 - car.squashY) * 0.45,
        car.squashY,
        1 + (1 - car.squashY) * 0.25,
      );

      const wheelTurn = -car.steer * 0.5;
      car.visual.frontLeftPivot.rotation.y = wheelTurn;
      car.visual.frontRightPivot.rotation.y = wheelTurn;
      for (const w of car.visual.wheels) w.rotation.x = car.wheelSpin;

      car.visual.taillightMat.emissiveIntensity = car.isDrifting ? 2.4 : 1.1;

      // Dynamic neon underglow halo — ONLY visible at Night so it pops vividly on dark asphalt!
      const isNight = this.getEnvironment().timeOfDay === 'night';
      if (!isNight) {
        if (car.visual.underglowMesh.visible) car.visual.underglowMesh.visible = false;
      } else {
        if (!car.visual.underglowMesh.visible) car.visual.underglowMesh.visible = true;
        let wantGlowOpacity =
          car.visual.customGlowColor !== null
            ? 1.0
            : car.carId === 'starlight-gt' ||
                car.carId === 'cyber-electric' ||
                car.carId === 'phantom-drift' ||
                car.carId === 'aurora-valkyrie' ||
                car.carId === 'solaris-ronin' ||
                car.carId === 'celestial-apex' ||
                car.carId === 'nebula-phantom' ||
                car.carId === 'chrono-hyperion' ||
                car.carId === 'omega-sovereign' ||
                car.carId === 'magma-buggy'
              ? 0.52
              : 0.0;
        let wantGlowHex: number | null = car.visual.customGlowColor;
        if (car.isPlayer && this.phaseBlinkTimer > 0) {
          wantGlowHex = this.activeAbilityId === 'sovereign-overdrive' ? 0xfde047 : 0x67e8f9;
          wantGlowOpacity = 1.0;
        } else if (car.hyperSnapTimer > 0) {
          wantGlowHex = this.activeAbilityId === 'sovereign-overdrive' && this.abilityActiveTimer > 0 ? 0xfde047 : 0xc084fc;
          wantGlowOpacity = 0.96;
        } else if (car.isPlayer && this.abilityActiveTimer > 0) {
          wantGlowHex = this.getAbilityColorNum(
            resolveEffectiveAbility(car.carId, this.save.equippedSpecialAbility).colorHex,
          );
          wantGlowOpacity = 0.92;
        } else if (car.skyFloating) {
          wantGlowHex = car.skyFloatLift < 0.48 ? 0xfb7185 : car.skyFloatLift >= 0.9 ? 0xfde047 : 0x38bdf8;
          wantGlowOpacity = 0.8 + Math.sin(t * 9) * 0.16;
        } else if (car.boostTimer > 0) {
          wantGlowHex = car.visual.customGlowColor ?? (car.carId === 'starlight-gt' || car.carId === 'celestial-apex' || car.carId === 'omega-sovereign' ? 0xfacc15 : 0x38bdf8);
          wantGlowOpacity = 0.86;
        } else if (car.driftCharged) {
          wantGlowHex = 0xc084fc;
          wantGlowOpacity = 0.72;
        } else if (car.isDrifting && car.driftCharge >= 0.7) {
          wantGlowHex = 0xf97316;
          wantGlowOpacity = 0.62;
        } else if (car.isDrifting && car.driftCharge >= 0.36) {
          wantGlowHex = 0x22d3ee;
          wantGlowOpacity = 0.52;
        }
        if (wantGlowHex !== null && car.visual.underglowMat.color.getHex() !== wantGlowHex) {
          car.visual.underglowMat.color.setHex(wantGlowHex);
        }
        if (Math.abs(car.visual.underglowMat.opacity - wantGlowOpacity) > 0.01) {
          car.visual.underglowMat.opacity = wantGlowOpacity;
        }
      }
      // Skip cosmetic orbiter updates for far rival cars for silky FPS!
      if (car.isPlayer || Math.abs(car.totalS - this.player.totalS) < 120) {
        car.visual.updateCosmetics(dt, t);
      }
      const isGlidingNow =
        car.skyFloating ||
        (car.airborne && (car.airTime > 0.22 || car.velY > 3.8 || car.heightAboveRoad > 1.8));
      car.visual.updateGlider(
        isGlidingNow,
        car.bodyRoll,
        car.skyFloating ? car.skyFloatLift : 0.45,
        dt,
        t,
      );

      // Exhaust flames (purple for HYPER-SNAP, cyan aero-hover during Sky-Float, electric blue/orange for boost & ready charge!)
      const showFlames = car.skyFloating || car.hyperSnapTimer > 0 || car.boostTimer > 0 || car.driftCharged || car.driftCharge > 0.72;
      car.visual.flames.group.visible = showFlames;
      if (showFlames) {
        const flicker = 0.85 + Math.sin(t * 58 + car.id * 3) * 0.25;
        if (car.skyFloating && car.hyperSnapTimer <= 0 && car.boostTimer <= 0) {
          const power = (0.62 + car.skyFloatLift * 0.75) * flicker;
          car.visual.flames.outerLeft.scale.set(1.05, 1.05, power * 1.18);
          car.visual.flames.outerRight.scale.set(1.05, 1.05, power * 1.18);
          car.visual.flames.innerLeft.scale.set(0.9, 0.9, power);
          car.visual.flames.innerRight.scale.set(0.9, 0.9, power);
          car.visual.flames.outerMat.color.setHex(car.skyFloatLift < 0.48 ? 0xfb7185 : 0x38bdf8);
          car.visual.flames.innerMat.color.setHex(0xe0f2fe);
        } else if (car.hyperSnapTimer > 0) {
          const power = 1.65 * flicker;
          car.visual.flames.outerLeft.scale.set(1.4, 1.4, power * 1.5);
          car.visual.flames.outerRight.scale.set(1.4, 1.4, power * 1.5);
          car.visual.flames.innerLeft.scale.set(1.3, 1.3, power * 1.3);
          car.visual.flames.innerRight.scale.set(1.3, 1.3, power * 1.3);
          car.visual.flames.outerMat.color.setHex(0xa855f7);
          car.visual.flames.innerMat.color.setHex(0x38bdf8);
        } else if (car.boostTimer > 0) {
          const power = 1.42 * flicker;
          car.visual.flames.outerLeft.scale.set(1.25, 1.25, power * 1.4);
          car.visual.flames.outerRight.scale.set(1.25, 1.25, power * 1.4);
          car.visual.flames.innerLeft.scale.set(1.2, 1.2, power * 1.25);
          car.visual.flames.innerRight.scale.set(1.2, 1.2, power * 1.25);
          car.visual.flames.outerMat.color.setHex(0x0ea5e9);
          car.visual.flames.innerMat.color.setHex(0xfde047);
        } else if (car.driftCharged) {
          const power = 1.12 * flicker;
          car.visual.flames.outerLeft.scale.set(1.0, 1.0, power * 1.15);
          car.visual.flames.outerRight.scale.set(1.0, 1.0, power * 1.15);
          car.visual.flames.innerLeft.scale.set(0.95, 0.95, power);
          car.visual.flames.innerRight.scale.set(0.95, 0.95, power);
          car.visual.flames.outerMat.color.setHex(0x38bdf8);
          car.visual.flames.innerMat.color.setHex(0xf97316);
        } else {
          const ramp = (car.driftCharge - 0.72) / 0.28;
          const power = 0.45 + ramp * 0.5 * flicker;
          car.visual.flames.outerLeft.scale.set(0.7, 0.7, power);
          car.visual.flames.outerRight.scale.set(0.7, 0.7, power);
          car.visual.flames.innerLeft.scale.set(0.6, 0.6, power * 0.75);
          car.visual.flames.innerRight.scale.set(0.6, 0.6, power * 0.75);
          car.visual.flames.outerMat.color.setHex(0xf97316);
          car.visual.flames.innerMat.color.setHex(0xfef08a);
        }
      }

      // Grounded contact shadow pinned directly beneath car (hidden when floating off the track edge!)
      const overRoad = Math.abs(car.lateral) <= sm.halfWidth + 0.3;
      car.visual.shadowMesh.visible = overRoad;
      if (overRoad) {
        const rampH = this.track.getRampHeight(car.totalS, car.lateral);
        const groundOffset = rampH.onRamp ? rampH.height : 0;
        const altitude = Math.max(0, car.heightAboveRoad - groundOffset);
        car.visual.shadowMesh.position
          .copy(sm.pos)
          .addScaledVector(sm.right, car.lateral)
          .addScaledVector(sm.normal, groundOffset + 0.08);
        car.visual.shadowMesh.quaternion.copy(this._baseQuat);
        const shadowScale = Math.max(0.45, 1 - altitude * 0.05);
        car.visual.shadowMesh.scale.setScalar(shadowScale);
        const shadowMat = car.visual.shadowMesh.material as THREE.MeshBasicMaterial;
        const nextShadowOp = Math.max(0.18, 0.72 - altitude * 0.045);
        if (Math.abs(shadowMat.opacity - nextShadowOp) > 0.015) {
          shadowMat.opacity = nextShadowOp;
        }
      }

      // Tire skid marks & smoke / purple HYPER-SNAP sparks
      if (car.isDrifting && !car.airborne) {
        car.skidTimer += dt;
        car.smokeTimer += dt;

        this._tmpV1.set(-car.visual.rearWheelHalfTrack, 0.04, car.visual.rearWheelLocalOffset);
        this._tmpV1.applyQuaternion(car.visual.root.quaternion).add(pos);
        this._rearL.copy(this._tmpV1);

        this._tmpV2.set(car.visual.rearWheelHalfTrack, 0.04, car.visual.rearWheelLocalOffset);
        this._tmpV2.applyQuaternion(car.visual.root.quaternion).add(pos);
        this._rearR.copy(this._tmpV2);

        if (car.skidTimer >= 0.022) {
          car.skidTimer = 0;
          this._tmpV3.set(0, 0, 1).applyQuaternion(car.visual.root.quaternion);
          this.effects.addSkid(
            this._rearL.x, this._rearL.y, this._rearL.z,
            this._tmpV3.x, this._tmpV3.y, this._tmpV3.z,
            sm.normal.x, sm.normal.y, sm.normal.z,
          );
          this.effects.addSkid(
            this._rearR.x, this._rearR.y, this._rearR.z,
            this._tmpV3.x, this._tmpV3.y, this._tmpV3.z,
            sm.normal.x, sm.normal.y, sm.normal.z,
          );
        }

        const maxFx = this.save.graphics.particles === 'max';
        const isRainFx = this.getEnvironment().weather === 'rain';
        if (car.smokeTimer >= (car.isPlayer ? (maxFx ? 0.024 : 0.044) : (maxFx ? 0.08 : 0.14))) {
          car.smokeTimer = 0;
          const tint =
            car.hyperSnapTimer > 0 || car.driftCharged
              ? 'purple'
              : car.driftCharge >= 0.7
                ? 'orange'
                : car.driftCharge >= 0.36
                  ? 'blue'
                  : isRainFx
                    ? 'spray'
                    : 'white';
          const pSize = car.driftCharged ? 1.28 : car.driftCharge >= 0.7 ? 1.12 : 0.96;
          this.effects.spawnSmoke(this._rearL.x, this._rearL.y, this._rearL.z, pSize, tint);
          this.effects.spawnSmoke(this._rearR.x, this._rearR.y, this._rearR.z, pSize, tint);
          if (car.driftCharge >= 0.36 && Math.random() < (maxFx ? 0.72 : 0.42)) {
            this.effects.spawnSmoke(
              (this._rearL.x + this._rearR.x) * 0.5,
              this._rearL.y + 0.28,
              (this._rearL.z + this._rearR.z) * 0.5,
              0.74,
              car.driftCharged ? 'gold' : car.driftCharge >= 0.7 ? 'orange' : 'blue',
            );
          }
        }
      } else if (this.getEnvironment().weather === 'rain' && !car.airborne && car.velS > 28 && (car.isPlayer || Math.abs(car.totalS - this.player.totalS) < 85)) {
        // Fine wet-tire road spray rooster-tails in rain weather
        car.smokeTimer += dt;
        const maxFx = this.save.graphics.particles === 'max';
        if (car.smokeTimer >= (car.isPlayer ? (maxFx ? 0.042 : 0.075) : 0.12)) {
          car.smokeTimer = 0;
          this._tmpV1.set(-car.visual.rearWheelHalfTrack, 0.08, car.visual.rearWheelLocalOffset).applyQuaternion(car.visual.root.quaternion).add(pos);
          this._tmpV2.set(car.visual.rearWheelHalfTrack, 0.08, car.visual.rearWheelLocalOffset).applyQuaternion(car.visual.root.quaternion).add(pos);
          this.effects.spawnSmoke(this._tmpV1.x, this._tmpV1.y, this._tmpV1.z, 0.64, 'spray');
          this.effects.spawnSmoke(this._tmpV2.x, this._tmpV2.y, this._tmpV2.z, 0.64, 'spray');
        }
      } else if ((car.skyFloating || (car.airborne && car.airTime > 0.22)) && car.isPlayer) {
        car.smokeTimer += dt;
        const maxFx = this.save.graphics.particles === 'max';
        if (car.smokeTimer >= (maxFx ? 0.028 : 0.052)) {
          car.smokeTimer = 0;
          const tint = car.hyperSnapTimer > 0
            ? 'purple'
            : car.skyFloating
              ? car.skyFloatLift >= 0.88
                ? 'gold'
                : car.skyFloatLift < 0.48
                  ? 'orange'
                  : 'blue'
              : 'white';
          // Twin aerodynamic glider wingtip contrails
          this._tmpV1.set(-2.35, 1.65, -0.45).applyQuaternion(car.visual.root.quaternion).add(pos);
          this._tmpV2.set(2.35, 1.65, -0.45).applyQuaternion(car.visual.root.quaternion).add(pos);
          this.effects.spawnSmoke(this._tmpV1.x, this._tmpV1.y, this._tmpV1.z, 0.84, tint);
          this.effects.spawnSmoke(this._tmpV2.x, this._tmpV2.y, this._tmpV2.z, 0.84, tint);
          if (car.skyFloating && Math.abs(car.lateral) > sm.halfWidth + 32) {
            this.effects.spawnBurst(
              (this._tmpV1.x + this._tmpV2.x) * 0.5,
              this._tmpV1.y,
              (this._tmpV1.z + this._tmpV2.z) * 0.5,
              2,
              0x67e8f9,
            );
          }
        }
      } else if ((car.boostTimer > 0 || car.hyperSnapTimer > 0) && car.isPlayer) {
        car.smokeTimer += dt;
        const maxFx = this.save.graphics.particles === 'max';
        if (car.smokeTimer >= (maxFx ? 0.032 : 0.06)) {
          car.smokeTimer = 0;
          this._tmpV1.set(0, 0.35, -2.5).applyQuaternion(car.visual.root.quaternion).add(pos);
          const tint = car.hyperSnapTimer > 0 ? 'purple' : Math.random() < 0.5 ? 'blue' : 'orange';
          this.effects.spawnSmoke(this._tmpV1.x, this._tmpV1.y, this._tmpV1.z, 0.95, tint);
        }
      }
    }
  }

  private snapCameraToPlayer(): void {
    const sm = this.track.sampleAtS(this.player.totalS, this._sample);
    const isPortrait = this.camera.aspect < 1;
    const back = isPortrait ? 19.8 : 15.6;
    const up = isPortrait ? 9.8 : 7.3;

    this.camPos
      .copy(sm.pos)
      .addScaledVector(sm.right, this.player.lateral * 0.72)
      .addScaledVector(sm.tangent, -back)
      .addScaledVector(sm.normal, up);

    this.camLook
      .copy(sm.pos)
      .addScaledVector(sm.right, this.player.lateral * 0.4)
      .addScaledVector(sm.tangent, 16)
      .addScaledVector(sm.normal, 1.8);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updateCamera(dt: number): void {
    const isPortrait = this.camera.aspect < 1;

    if (this.phase === 'title') {
      const sm = this.track.sampleAtS(this.player.totalS, this._sample);
      const sway = Math.sin(this.elapsedClock * 0.45) * 6.5;
      this._desiredCamPos
        .copy(sm.pos)
        .addScaledVector(sm.right, this.player.lateral + sway)
        .addScaledVector(sm.tangent, isPortrait ? -22 : -18)
        .addScaledVector(sm.normal, isPortrait ? 12.5 : 9.5);
      this._desiredCamLook
        .copy(sm.pos)
        .addScaledVector(sm.tangent, 18)
        .addScaledVector(sm.normal, 2.4);

      this.camPos.lerp(this._desiredCamPos, 1 - Math.exp(-3.8 * dt));
      this.camLook.lerp(this._desiredCamLook, 1 - Math.exp(-5.0 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      this.camFov = THREE.MathUtils.damp(this.camFov, isPortrait ? 66 : 58, 4, dt);
      if (Math.abs(this.camFov - this.camera.fov) > 0.04) {
        this.camera.fov = this.camFov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (this.phase === 'wipeout') {
      this.camLook.lerp(this.player.fallPos, 1 - Math.exp(-6 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.phase === 'victory') {
      // Celebratory close orbit framing player car, giant 3D accessories & live win FX fireworks!
      const pPos = this.player.visual.root.position;
      const orbitA = this.elapsedClock * 0.55;
      const dist = isPortrait ? 13.8 : 11.8;
      this._desiredCamPos.set(
        pPos.x + Math.cos(orbitA) * dist,
        pPos.y + (isPortrait ? 5.8 : 4.8),
        pPos.z + Math.sin(orbitA) * dist,
      );
      this._desiredCamLook.set(pPos.x, pPos.y + 1.35, pPos.z);
      this.camPos.lerp(this._desiredCamPos, 1 - Math.exp(-5.0 * dt));
      this.camLook.lerp(this._desiredCamLook, 1 - Math.exp(-7.0 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camFov = THREE.MathUtils.damp(this.camFov, isPortrait ? 58 : 50, 4, dt);
      if (Math.abs(this.camFov - this.camera.fov) > 0.08) {
        this.camera.fov = this.camFov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    const camCfg = this.getCameraSettings();
    const sm = this.track.sampleAtS(this.player.totalS, this._sample);
    const lookSm = this.track.sampleAtS(this.player.totalS + 22, this._lookSample);
    const carWorldPos = this.player.visual.root.position;
    const boostZoom = this.player.boostTimer > 0;
    const snapZoom = this.player.hyperSnapTimer > 0;

    // Smooth aerial tracking blend so jumps, barrel rolls, Sky Fling & Sky-Float keep the car framed!
    const rawAirBlend = this.player.skyFloating || this.player.airborne
      ? THREE.MathUtils.clamp((this.player.heightAboveRoad - 0.35) / 4.2, 0.28, 1)
      : 0;
    this.camAirBlend = THREE.MathUtils.damp(this.camAirBlend, rawAirBlend, 6.2, dt);

    const modeDistDelta = camCfg.mode === 'close' ? -2.4 : camCfg.mode === 'far' ? 3.2 : 0;
    const modeHeightDelta = camCfg.mode === 'close' ? -0.95 : camCfg.mode === 'far' ? 1.55 : 0;
    const speedZoomBack = camCfg.dynamicZoom
      ? THREE.MathUtils.clamp((this.player.velS - 50) * 0.06, 0, 2.2) + (snapZoom ? 2.4 : boostZoom ? 1.5 : this.player.isDrifting ? 0.65 : 0)
      : 0;
    const floatPull = this.player.skyFloating ? 3.2 : this.camAirBlend * 2.2;
    const backDist = (isPortrait ? 19.2 : 15.2) + modeDistDelta + floatPull + speedZoomBack;

    // Track car vertical elevation directly during big airtime so flips never clip above the top edge
    const airHeightTrack = this.player.heightAboveRoad * (0.58 + this.camAirBlend * 0.32);
    const heightUp = (isPortrait ? 9.8 : 7.2) + modeHeightDelta + (this.player.skyFloating ? 2.2 : 0) + airHeightTrack;
    const lateralFollow = this.player.skyFloating
      ? this.player.lateral * 0.72
      : this.player.lateral * 0.76 + this.player.driftAngle * 2.4;

    this._desiredCamPos
      .copy(sm.pos)
      .addScaledVector(sm.right, lateralFollow)
      .addScaledVector(sm.tangent, -backDist)
      .addScaledVector(sm.normal, heightUp);

    // Look target: road apex look-ahead + turn prediction on ground, shifting onto the flying car in mid-air
    const cornerLookShift = lookSm.curvature * 5.2;
    this._desiredCamLook
      .copy(lookSm.pos)
      .addScaledVector(lookSm.right, this.player.lateral * 0.38 + this.player.driftAngle * 1.15 + cornerLookShift)
      .addScaledVector(lookSm.normal, 1.35 + this.player.heightAboveRoad * 0.45);

    this._tmpV1
      .copy(carWorldPos)
      .addScaledVector(sm.tangent, 11.5)
      .addScaledVector(sm.normal, 0.85);
    this._desiredCamLook.lerp(this._tmpV1, this.camAirBlend * 0.78);

    const posDamp = this.camAirBlend > 0.2 ? 9.5 : 11.4;
    const lookDamp = this.camAirBlend > 0.2 ? 11.5 : 13.4;
    this.camPos.lerp(this._desiredCamPos, 1 - Math.exp(-posDamp * dt));
    this.camLook.lerp(this._desiredCamLook, 1 - Math.exp(-lookDamp * dt));

    let sx = 0;
    let sy = 0;
    if (camCfg.shake && this.shakeIntensity > 0.005) {
      sx = (Math.random() - 0.5) * this.shakeIntensity * 1.35;
      sy = (Math.random() - 0.5) * this.shakeIntensity * 1.35;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 8.5, dt);
    } else {
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.camLook);

    // Smooth camera-axis quaternion bank (eliminates Euler Z gimbal twitch on hills/crests)
    const targetBank = -this.player.driftAngle * 0.055;
    this.camBankRoll = THREE.MathUtils.damp(this.camBankRoll, targetBank, 9, dt);
    if (Math.abs(this.camBankRoll) > 0.0004) {
      this._camRollQuat.setFromAxisAngle(this._camZAxis, this.camBankRoll);
      this.camera.quaternion.multiply(this._camRollQuat);
    }

    const baseFov = (isPortrait ? 68 : 60) + (camCfg.mode === 'close' ? 2 : camCfg.mode === 'far' ? -1.5 : 0);
    const speedExtra = camCfg.dynamicZoom ? THREE.MathUtils.clamp((this.player.velS - 45) * 0.15, 0, 6) : 0;
    const boostExtra = camCfg.dynamicZoom
      ? (snapZoom ? 21 : boostZoom ? 14 : this.player.driftCharged ? 4.5 : this.player.driftCharge >= 0.7 ? 2.5 : 0)
      : 0;
    this.camFov = THREE.MathUtils.damp(this.camFov, baseFov + speedExtra + boostExtra, 7.6, dt);
    if (Math.abs(this.camFov - this.camera.fov) > 0.12) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateAudio(): void {
    const active = this.phase === 'racing' && !this.player.falling;
    const speedRatio = THREE.MathUtils.clamp(this.player.velS / 95, 0, 1);
    const driftIntensity = this.player.isDrifting ? Math.min(1, Math.abs(this.player.driftAngle) / 0.5) : 0;
    this.sound.updateContinuous(
      active,
      speedRatio,
      driftIntensity,
      this.player.driftCharged,
      this.player.boostTimer > 0,
      this.player.airborne,
      this.handbrakeTouch || this.handbrakeKey,
      this.getEnvironment().weather === 'rain',
    );
  }

  private computeSpeedMph(velS: number): number {
    return Math.round(Math.max(0, velS) * 1.98);
  }

  private emitTelemetry(): void {
    if (this.phase !== 'racing') return;
    const spec = getCarSpec(this.save.equippedCarId);
    const speedMph = this.computeSpeedMph(this.player.velS);
    const speedFrac = Math.min(1.18, speedMph / spec.maxMphDisplay);
    const gear = Math.min(6, Math.max(1, Math.ceil(speedFrac * 5.2)));
    const rpmBase = (speedFrac * 5.2) % 1;
    const rpmRatio = this.player.boostTimer > 0
      ? 0.92 + Math.sin(this.elapsedClock * 45) * 0.06
      : Math.min(0.98, 0.25 + rpmBase * 0.72);
    const totalLaps = getRaceTotalLaps(this.save.level);
    const overallProgress = Math.min(1, Math.max(0, this.player.totalS) / (this.track.totalLength * totalLaps));

    const effAb = resolveEffectiveAbility(this.save.equippedCarId, this.save.equippedSpecialAbility);
    const driftTier: 0 | 1 | 2 | 3 = this.player.driftCharged
      ? 3
      : this.player.driftCharge >= 0.7
        ? 2
        : this.player.driftCharge >= 0.36
          ? 1
          : 0;
    const bossCar = this.isBossRaceActive ? this.cars.find((c) => c.isBoss) : undefined;
    const bossDeltaS = bossCar ? Math.round(bossCar.totalS - this.player.totalS) : 0;
    this.callbacks.onTelemetry({
      steer: this.player.steer,
      speedMph,
      driftAngleDeg: Math.round((this.player.driftAngle * 180) / Math.PI),
      driftCharge: this.player.driftCharge,
      driftCharged: this.player.driftCharged,
      driftTier,
      isDrifting: this.player.isDrifting,
      boostActive: this.player.boostTimer > 0,
      boostRemaining: Math.min(1, this.player.boostTimer / BOOST_DURATION),
      hyperSnapActive: this.player.hyperSnapTimer > 0,
      phaseBlinkActive: this.phaseBlinkTimer > 0,
      driftCombo: this.driftCombo,
      airborne: this.player.airborne,
      airSpinDeg: Math.round(this.player.airSpinDeg),
      skyFloating: this.player.skyFloating,
      skyFloatLift: this.player.skyFloatLift,
      trimChain: this.player.trimChain,
      trimBoostActive: this.player.trimBoostTimer > 0,
      trimPrimeActive: this.player.trimPrimeTimer > 0,
      airThrottle:
        this.phase === 'racing' && (this.player.airborne || this.player.skyFloating)
          ? (this.handbrakeTouch || this.handbrakeKey || this.keysDown)
            ? -1
            : (this.airGasTouch || this.keysUp)
              ? 1
              : 0
          : 0,
      tiltDeg: Math.round((this.player.bodyRoll * 180) / Math.PI * 1.8),
      gear,
      rpmRatio,
      batteryPct: Math.max(12, Math.round(100 - overallProgress * 28)),
      kwOutput: Math.round(speedMph * (this.player.hyperSnapTimer > 0 ? 5.6 : this.player.boostTimer > 0 ? 4.4 : 2.8)),
      abilityReadyPct:
        effAb.cooldownSec > 0
          ? Math.max(0, Math.min(1, 1 - this.abilityCooldownTimer / effAb.cooldownSec))
          : 1,
      abilityActive: this.abilityActiveTimer > 0,
      abilityCooldownSec: Math.ceil(this.abilityCooldownTimer),
      liveDriftScore: Math.round(this.liveDriftScore),
      driftMultiplier: this.driftMultiplier,
      driftLabel: this.driftLabel,
      driftBonusTag: this.driftBonusTagTimer > 0 ? this.driftBonusTag : '',
      bestDriftScore: this.save.bestDriftScore ?? 0,
      handbrakeActive: this.handbrakeTouch || this.handbrakeKey,
      feverCharge: this.feverCharge,
      feverActive: this.feverActiveTimer > 0,
      feverRemainingSec: Math.ceil(this.feverActiveTimer),
      isBossRace: this.isBossRaceActive,
      bossName: this.activeBossName,
      bossAhead: bossDeltaS > 0,
      bossGapMeters: Math.abs(bossDeltaS),
      challengeTitle: this.activeChallenge.title,
      challengeProgress:
        this.activeChallenge.kind === 'boss'
          ? bossDeltaS <= 0 ? 'LEADING' : `-${bossDeltaS}m`
          : `${Math.min(this.activeChallenge.progress, this.activeChallenge.target)}/${this.activeChallenge.target}`,
      challengeDone: this.activeChallenge.done,
    });
  }

  public getMinimapSnapshot(): {
    points: ReadonlyArray<{ x: number; z: number }>;
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    cars: Array<{ x: number; z: number; yaw: number; isPlayer: boolean; color: string }>;
    accentHex: string;
    boostActive: boolean;
  } {
    const cars = this.cars.map((c) => {
      const p = c.visual.root.position;
      const spec = getCarSpec(c.carId);
      return {
        x: p.x,
        z: p.z,
        yaw: c.visual.root.rotation.y,
        isPlayer: c.isPlayer,
        color: c.isPlayer ? '#ffffff' : c.isBoss ? '#f43f5e' : spec.accentHex,
      };
    });
    return {
      points: this.track.minimapPoints,
      bounds: this.track.minimapBounds,
      cars,
      accentHex: this.track.theme.accentHex,
      boostActive: this.player.boostTimer > 0 || this.player.hyperSnapTimer > 0,
    };
  }

  private computeCarPosition(targetCar: CarState): number {
    let rank = 1;
    for (const c of this.cars) {
      if (c.id === targetCar.id || c.takenDown || c.falling) continue;
      if (c.totalS > targetCar.totalS) rank++;
    }
    return rank;
  }

  private computePlayerPosition(): number {
    return this.computeCarPosition(this.player);
  }

  private emitHud(): void {
    const totalLaps = getRaceTotalLaps(this.save.level);
    const clampedS = Math.max(0, this.player.totalS);
    const lapRaw = Math.floor(clampedS / this.track.totalLength) + 1;
    const lap = Math.min(totalLaps, lapRaw);
    const lapProgress = this.phase === 'victory' ? 1 : (clampedS % this.track.totalLength) / this.track.totalLength;
    const overallProgress = this.phase === 'victory' ? 1 : Math.min(1, clampedS / (this.track.totalLength * totalLaps));
    const bossCar = this.isBossRaceActive ? this.cars.find((c) => c.isBoss) : undefined;
    const bossPos = bossCar ? this.computeCarPosition(bossCar) : 1;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      worldId: this.save.selectedWorldId,
      level: this.save.level,
      levelThemeName: this.track.theme.name,
      levelThemeAccent: this.track.theme.accentHex,
      trackStyleName: this.track.styleName,
      equippedCarId: this.save.equippedCarId,
      garageCarId: this.garageCarId,
      equippedTitleId: this.save.equippedTitleId,
      unlockedTitleIds: this.save.unlockedTitleIds,
      totalCoins: this.save.coins,
      unlockedCarIds: this.save.unlockedCarIds,
      position: this.computePlayerPosition(),
      totalCars: this.cars.length,
      lap,
      totalLaps,
      lapProgress,
      overallProgress,
      speedMph: this.computeSpeedMph(this.player.velS),
      driftCharge: this.player.driftCharge,
      driftCharged: this.player.driftCharged,
      isDrifting: this.player.isDrifting,
      boostActive: this.player.boostTimer > 0,
      boostRemaining: Math.min(1, this.player.boostTimer / BOOST_DURATION),
      hyperSnapActive: this.player.hyperSnapTimer > 0,
      driftCombo: this.driftCombo,
      takedowns: this.takedowns,
      tricks: this.tricks,
      raceCoins: this.raceCoins,
      raceTime: this.raceTime,
      bestTime: this.save.bestTime,
      bestDriftScore: this.save.bestDriftScore ?? 0,
      raceDriftScore: this.raceDriftScore,
      muted: this.sound.isMuted(),
      musicOn: this.sound.isMusicOn(),
      graphics: this.save.graphics,
      driving: this.save.driving,
      controlLayout: this.save.controlLayout,
      environment: this.getEnvironment(),
      haptics: this.getHaptics(),
      audio: this.getAudio(),
      camera: this.getCameraSettings(),
      gameplay: this.getGameplay(),
      overlay: this.getOverlay(),
      carCustomizations: this.save.carCustomizations ?? {},
      garageCameraPreset: this.garageCameraPreset,
      garageZoom: this.garageZoom,
      ownedAccessoryIds: this.save.ownedAccessoryIds,
      ownedWinEffectIds: this.save.ownedWinEffectIds,
      equippedCosmetics: this.save.equippedCosmetics,
      unlockedCharacterIds: this.save.unlockedCharacterIds,
      equippedCharacterId: this.save.equippedCharacterId,
      unlockedSpecialAbilities: this.save.unlockedSpecialAbilities,
      equippedSpecialAbility: this.save.equippedSpecialAbility,
      podiumStandings: this.podiumStandings,
      renderWidth: this.renderWidth,
      renderHeight: this.renderHeight,
      renderScalePct: Math.round(this.dynamicScale * 100),
      fps: this.currentFps,
      frameMs: this.currentFrameMs,
      isPortrait: this.camera.aspect < 1,
      wipeoutReason: this.wipeoutReason,
      rewards: this.lastRewards,
      isBossRace: this.isBossRaceActive,
      bossName: this.activeBossName,
      bossPosition: bossPos,
      winStreak: this.winStreak,
      nearMissCount: this.nearMissCount,
      feverActive: this.feverActiveTimer > 0,
      feverCharge: this.feverCharge,
      activeChallengeTitle: this.activeChallenge.title,
      activeChallengeProgress:
        this.activeChallenge.kind === 'boss'
          ? (this.activeChallenge.done || (bossCar && this.player.totalS >= bossCar.totalS) ? 'LEADING' : 'CHASE')
          : `${Math.min(this.activeChallenge.progress, this.activeChallenge.target)}/${this.activeChallenge.target}`,
      activeChallengeDone: this.activeChallenge.done,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.flushSaveIfDirty();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    if (this.orientTimer !== null) {
      window.clearTimeout(this.orientTimer);
      this.orientTimer = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    dom.removeEventListener('wheel', this.handleCanvasWheel);
    window.removeEventListener('pointermove', this.handleCanvasPointerMove);
    window.removeEventListener('pointerup', this.handleCanvasPointerUp);
    window.removeEventListener('pointercancel', this.handleCanvasPointerUp);
    window.removeEventListener('pagehide', this.handlePageHide);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.garagePreviewCar?.dispose();
    if (this.rainLines) {
      this.scene.remove(this.rainLines);
      this.rainLines.geometry.dispose();
      (this.rainLines.material as THREE.Material).dispose();
      this.rainLines = null;
    }
    this.cars.forEach((c) => c.visual.dispose());
    this.effects.dispose();
    this.track.dispose();
    this.textures.dispose();
    this.sound.dispose();
    this.renderer.dispose();

    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
