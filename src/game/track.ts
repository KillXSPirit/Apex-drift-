import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { getLevelTheme, LevelThemeSpec, TimeOfDay, WeatherMode, WorldId } from './types';

export interface TrackSample {
  s: number;
  u: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
  curvature: number;
  bankAngle: number;
  halfWidth: number;
  guardrailLeft: boolean;
  guardrailRight: boolean;
}

export type RampKind = 'stunt' | 'trim-slope' | 'chain-kicker';

export interface StuntRamp {
  id: number;
  kind: RampKind;
  sStart: number;
  sEnd: number;
  length: number;
  height: number;
  lateralCenter: number;
  halfWidth: number;
  launchSpeedY: number;
}

export interface TrackCoin {
  idx: number;
  s: number;
  lateral: number;
  heightOffset: number;
  collected: boolean;
  worldPos: THREE.Vector3;
  currentY: number;
  rotY: number;
}

export interface SpeedGate {
  id: number;
  s: number;
  mesh: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  worldPos: THREE.Vector3;
  cooldown: number;
}

export interface BoostPad {
  id: number;
  s: number;
  lateral: number;
  halfWidth: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  cooldown: number;
}

export interface TrickRing {
  id: number;
  s: number;
  lateral: number;
  heightOffset: number;
  worldPos: THREE.Vector3;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  cooldown: number;
}

export interface SkyTrack {
  worldId: WorldId;
  level: number;
  styleName: string;
  theme: LevelThemeSpec;
  group: THREE.Group;
  samples: TrackSample[];
  totalLength: number;
  halfWidth: number;
  ramps: StuntRamp[];
  speedGates: SpeedGate[];
  boostPads: BoostPad[];
  trickRings: TrickRing[];
  coins: TrackCoin[];
  minimapPoints: ReadonlyArray<{ x: number; z: number }>;
  minimapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  motes: THREE.Points;
  sampleAtS: (s: number, out: TrackSample) => TrackSample;
  getRampHeight: (s: number, lateral: number) => { height: number; onRamp: boolean; ramp: StuntRamp | null; t: number };
  wrapS: (s: number) => number;
  updateAtmosphere: (dt: number, elapsedClock: number) => void;
  updateCoins: (dt: number, elapsedClock: number) => void;
  setEnvironmentStyle: (timeOfDay: TimeOfDay, weather: WeatherMode) => void;
  collectCoin: (idx: number) => void;
  resetCoins: () => void;
  dispose: () => void;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

// Fast deterministic PRNG (mulberry32) so every level generates a fresh unique circuit!
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TRACK_ARCHETYPES: ReadonlyArray<string> = [
  'Grand Sweeper',
  'Twin Hairpin',
  'Figure-S Bend',
  'Star Chicane',
  'Canyon Oval',
  'Sky Clover',
  'Aero Helix',
];

function buildLevelControlPoints(
  level: number,
  mapSeed: number,
): { points: THREE.Vector3[]; styleName: string } {
  const rng = createRng(level * 7919 + mapSeed * 3571 + 1337);
  // Guarantee fresh silhouette every single race by cycling archetypes with seed + level
  const archIndex = (level * 3 + mapSeed * 5 + Math.floor(rng() * 3)) % TRACK_ARCHETYPES.length;
  const styleName = TRACK_ARCHETYPES[archIndex];
  const mirror = (mapSeed + level) % 2 === 0 ? -1 : 1;
  const rotOffset = rng() * Math.PI * 2;
  const pointCount = 18;
  const elevPhase = rng() * Math.PI * 2;
  const wavePhase = rng() * Math.PI * 2;
  const pts: THREE.Vector3[] = [];

  let rawRadii: number[] = [];
  const rawStretches: Array<{ x: number; z: number; elev: number }> = [];

  for (let i = 0; i < pointCount; i++) {
    const t = (i / pointCount) * Math.PI * 2 * mirror;
    let r = 248;
    let stretchX = 1.0;
    let stretchZ = 1.0;
    let elev = 18;

    if (archIndex === 0) {
      r = 258 + Math.sin(t * 2 + wavePhase) * 44 + Math.cos(t * 3 - 0.5) * 26;
      stretchX = 1.18 + (rng() - 0.5) * 0.1;
      stretchZ = 0.92 + (rng() - 0.5) * 0.1;
      elev = 19 + Math.sin(t * 2 + elevPhase) * 9.5;
    } else if (archIndex === 1) {
      r = 252 + Math.cos(t * 2 + wavePhase * 0.3) * 74 + Math.sin(t * 4) * 16;
      stretchX = 0.88;
      stretchZ = 1.24;
      elev = 21 + Math.cos(t * 2 + elevPhase) * 10.5;
    } else if (archIndex === 2) {
      r = 262 + Math.sin(t * 3 + wavePhase) * 48 + Math.sin(t * 5) * 12;
      stretchX = 1.12;
      stretchZ = 0.98;
      elev = 18 + Math.sin(t * 3 + elevPhase) * 8.5;
    } else if (archIndex === 3) {
      r = 266 + Math.cos(t * 5 + rotOffset) * 34 + Math.sin(t * 2 + wavePhase) * 22;
      elev = 20 + Math.sin(t * 4 + elevPhase) * 7.5;
    } else if (archIndex === 4) {
      r = 278 + Math.cos(t * 2) * 62 + Math.sin(t * 6 + wavePhase) * 10;
      stretchX = 0.84;
      stretchZ = 1.3;
      elev = 22 + Math.sin(t + elevPhase) * 7.5;
    } else if (archIndex === 5) {
      r = 260 + Math.cos(t * 4 + wavePhase * 0.5) * 44 + Math.sin(t * 2 + rotOffset) * 20;
      elev = 19 + Math.cos(t * 4 + elevPhase) * 9.5;
    } else {
      // Aero Helix: asymmetric corkscrew sweepers with long drift S-curves
      r = 268 + Math.sin(t * 2 + wavePhase) * 56 + Math.cos(t * 4 - wavePhase) * 22;
      stretchX = 1.16;
      stretchZ = 1.06;
      elev = 20 + Math.sin(t * 2 + elevPhase) * 11;
    }

    rawRadii.push(THREE.MathUtils.clamp(r + (rng() - 0.5) * 22, 212, 368) * 2.72);
    rawStretches.push({ x: stretchX, z: stretchZ, elev });
  }

  // Dual Laplacian smoothing pass prevents sharp concavity pinches or overlapping road triangles
  for (let pass = 0; pass < 2; pass++) {
    rawRadii = rawRadii.map((currR, i) => {
      const prevR = rawRadii[(i - 1 + pointCount) % pointCount];
      const nextR = rawRadii[(i + 1) % pointCount];
      return prevR * 0.22 + currR * 0.56 + nextR * 0.22;
    });
  }

  for (let i = 0; i < pointCount; i++) {
    const t = (i / pointCount) * Math.PI * 2 * mirror;
    const smoothedR = rawRadii[i];
    const angle = t + rotOffset;
    const st = rawStretches[i];
    const x = Math.cos(angle) * smoothedR * st.x;
    const z = Math.sin(angle) * smoothedR * st.z;
    const isStartZone = i <= 2 || i >= pointCount - 2;
    const startFlatten = isStartZone ? 0.16 : 1.0;
    const y = 18 + (st.elev - 18) * 1.12 * startFlatten;
    pts.push(new THREE.Vector3(x, y, z));
  }

  return { points: pts, styleName };
}

export function createSkyTrack(
  textures: ProceduralTextures,
  worldId: WorldId = 'sky-circuit',
  level = 1,
  mapSeed = 1,
): SkyTrack {
  const theme = getLevelTheme(worldId, level);
  const isCanyonStyle = theme.isCanyonStyle;
  const rng = createRng(level * 4999 + mapSeed * 1993 + 77);

  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Extra-wide open sky road so high-speed hypercars, drifts, and aerial trims shine!
  const trackHalfWidth = isCanyonStyle ? 15.8 : 15.2;
  const deckThickness = 2.4;

  // Always build fresh procedural grand circuits so every single race feels brand new!
  const useSignatureLv1 = false;
  const generated = useSignatureLv1
    ? null
    : buildLevelControlPoints(level, mapSeed);
  const styleName = generated
    ? generated.styleName
    : worldId === 'sunset-canyon'
      ? 'Canyon Classic'
      : 'Sky Classic';
  const controlPoints = generated
    ? generated.points
    : (worldId === 'sunset-canyon'
      ? [
          new THREE.Vector3(0, 16, 75),
          new THREE.Vector3(0, 16, 0),
          new THREE.Vector3(0, 18, -95),
          new THREE.Vector3(-42, 24, -182),
          new THREE.Vector3(-126, 28, -206),
          new THREE.Vector3(-210, 26, -158),
          new THREE.Vector3(-226, 22, -62),
          new THREE.Vector3(-164, 15, 16),
          new THREE.Vector3(-206, 13, 108),
          new THREE.Vector3(-160, 18, 194),
          new THREE.Vector3(-68, 22, 198),
          new THREE.Vector3(10, 18, 164),
        ]
      : [
          new THREE.Vector3(0, 16, 70),
          new THREE.Vector3(0, 16, 0),
          new THREE.Vector3(0, 16, -90),
          new THREE.Vector3(24, 21, -172),
          new THREE.Vector3(104, 24, -208),
          new THREE.Vector3(192, 25, -190),
          new THREE.Vector3(226, 26, -120),
          new THREE.Vector3(168, 22, -62),
          new THREE.Vector3(144, 14, 14),
          new THREE.Vector3(212, 12, 92),
          new THREE.Vector3(192, 16, 182),
          new THREE.Vector3(102, 22, 200),
          new THREE.Vector3(18, 19, 170),
        ]
    ).map((p) => new THREE.Vector3(p.x * 2.35, p.y, p.z * 2.35));

  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.5);
  const totalLength = curve.getLength();

  // Compute track center so clouds/scenery/motes always frame the generated circuit nicely
  const center = new THREE.Vector3();
  for (const p of controlPoints) center.add(p);
  center.divideScalar(controlPoints.length);

  // 360 segments = silky smooth banking & continuous rails across the massive expanded grand circuit!
  const SAMPLE_COUNT = 360;
  const samples: TrackSample[] = [];
  const rawPoints: THREE.Vector3[] = [];
  const rawTangents: THREE.Vector3[] = [];

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    rawPoints.push(curve.getPointAt(u));
    rawTangents.push(curve.getTangentAt(u).normalize());
  }

  const curvatures: number[] = new Array(SAMPLE_COUNT).fill(0);
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = rawTangents[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const next = rawTangents[(i + 2) % SAMPLE_COUNT];
    curvatures[i] = (next.x * prev.z - next.z * prev.x) * 2.2;
  }

  const smoothCurv: number[] = new Array(SAMPLE_COUNT).fill(0);
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    let sum = 0;
    for (let k = -3; k <= 3; k++) sum += curvatures[(i + k + SAMPLE_COUNT) % SAMPLE_COUNT];
    smoothCurv[i] = sum / 7;
  }

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    const s = u * totalLength;
    const pos = rawPoints[i];
    const tangent = rawTangents[i];
    const baseRight = new THREE.Vector3().crossVectors(tangent, WORLD_UP).normalize();

    const c = smoothCurv[i];
    const bankAngle = THREE.MathUtils.clamp(c * 0.28, -0.24, 0.24);
    const right = baseRight.clone().applyAxisAngle(tangent, -bankAngle).normalize();
    const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();

    const absC = Math.abs(c);
    let guardrailLeft = true;
    let guardrailRight = true;
    if (absC > 0.44) {
      if (c > 0) guardrailLeft = false;
      else guardrailRight = false;
    }

    samples.push({
      s,
      u,
      pos,
      tangent,
      right,
      normal,
      curvature: c,
      bankAngle,
      halfWidth: trackHalfWidth,
      guardrailLeft,
      guardrailRight,
    });
  }

  // Eliminate 1-2 segment flickering holes in guardrails so every open cliff curb is crisp & continuous
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prevL = samples[(i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT].guardrailLeft;
    const nextL = samples[(i + 1) % SAMPLE_COUNT].guardrailLeft;
    if (!samples[i].guardrailLeft && (prevL || nextL) && prevL && nextL) {
      samples[i].guardrailLeft = true;
    }
    const prevR = samples[(i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT].guardrailRight;
    const nextR = samples[(i + 1) % SAMPLE_COUNT].guardrailRight;
    if (!samples[i].guardrailRight && (prevR || nextR) && prevR && nextR) {
      samples[i].guardrailRight = true;
    }
  }

  const wrapS = (s: number): number => {
    const r = s % totalLength;
    return r < 0 ? r + totalLength : r;
  };

  const sampleAtS = (s: number, out: TrackSample): TrackSample => {
    const ws = wrapS(s);
    const f = (ws / totalLength) * SAMPLE_COUNT;
    const i0 = Math.floor(f) % SAMPLE_COUNT;
    const i1 = (i0 + 1) % SAMPLE_COUNT;
    const t = f - Math.floor(f);
    const a = samples[i0];
    const b = samples[i1];

    out.s = ws;
    out.u = ws / totalLength;
    out.pos.lerpVectors(a.pos, b.pos, t);
    out.tangent.lerpVectors(a.tangent, b.tangent, t).normalize();
    out.right.lerpVectors(a.right, b.right, t).normalize();
    out.normal.lerpVectors(a.normal, b.normal, t).normalize();
    out.curvature = THREE.MathUtils.lerp(a.curvature, b.curvature, t);
    out.bankAngle = THREE.MathUtils.lerp(a.bankAngle, b.bankAngle, t);
    out.halfWidth = THREE.MathUtils.lerp(a.halfWidth, b.halfWidth, t);
    out.guardrailLeft = a.guardrailLeft;
    out.guardrailRight = a.guardrailRight;
    return out;
  };

  // --- ROAD DECK & SIDES ---
  const topPositions: number[] = [];
  const topUvs: number[] = [];
  const topIndices: number[] = [];
  const sidePositions: number[] = [];
  const sideColors: number[] = [];
  const sideIndices: number[] = [];

  const colorOuterSide = new THREE.Color(theme.sideColor);
  const colorUnderside = new THREE.Color(theme.undersideColor);
  const colorDangerEdge = new THREE.Color(0xf43f5e);
  const colorSafeEdge = new THREE.Color(theme.safeEdgeColor);

  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const sm = samples[i % SAMPLE_COUNT];
    const leftTop = sm.pos.clone().addScaledVector(sm.right, -sm.halfWidth);
    const rightTop = sm.pos.clone().addScaledVector(sm.right, sm.halfWidth);
    const leftBot = leftTop.clone().addScaledVector(sm.normal, -deckThickness);
    const rightBot = rightTop.clone().addScaledVector(sm.normal, -deckThickness);

    const vCoord = i / SAMPLE_COUNT;
    topPositions.push(leftTop.x, leftTop.y, leftTop.z, rightTop.x, rightTop.y, rightTop.z);
    topUvs.push(0, vCoord, 1, vCoord);

    sidePositions.push(
      leftTop.x, leftTop.y, leftTop.z,
      leftBot.x, leftBot.y, leftBot.z,
      rightTop.x, rightTop.y, rightTop.z,
      rightBot.x, rightBot.y, rightBot.z,
      leftBot.x, leftBot.y, leftBot.z,
      rightBot.x, rightBot.y, rightBot.z,
    );

    const edgeColL = sm.guardrailLeft ? colorSafeEdge : colorDangerEdge;
    const edgeColR = sm.guardrailRight ? colorSafeEdge : colorDangerEdge;
    sideColors.push(
      edgeColL.r, edgeColL.g, edgeColL.b,
      colorOuterSide.r, colorOuterSide.g, colorOuterSide.b,
      edgeColR.r, edgeColR.g, edgeColR.b,
      colorOuterSide.r, colorOuterSide.g, colorOuterSide.b,
      colorUnderside.r, colorUnderside.g, colorUnderside.b,
      colorUnderside.r, colorUnderside.g, colorUnderside.b,
    );

    if (i < SAMPLE_COUNT) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      topIndices.push(a, b, c, b, d, c);

      const s0 = i * 6;
      const s1 = (i + 1) * 6;
      sideIndices.push(
        s0 + 0, s1 + 0, s0 + 1, s1 + 0, s1 + 1, s0 + 1,
        s0 + 2, s0 + 3, s1 + 2, s1 + 2, s0 + 3, s1 + 3,
        s0 + 4, s0 + 5, s1 + 4, s1 + 4, s0 + 5, s1 + 5,
      );
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPositions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUvs, 2));
  roadGeo.setIndex(topIndices);
  roadGeo.computeVertexNormals();

  // Keep road stripe scale consistent regardless of generated circuit length
  textures.road.repeat.set(1, Math.max(36, Math.round(totalLength / 42)));

  // MeshLambertMaterial with slight positive polygonOffset prevents finish strips, shadows & boost pads from Z-fighting!
  const roadMat = new THREE.MeshLambertMaterial({
    map: textures.road,
    color: theme.roadTint,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  disposables.push(roadGeo, roadMat);

  const sideGeo = new THREE.BufferGeometry();
  sideGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidePositions, 3));
  sideGeo.setAttribute('color', new THREE.Float32BufferAttribute(sideColors, 3));
  sideGeo.setIndex(sideIndices);
  sideGeo.computeVertexNormals();

  const sideMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
  });
  const sideMesh = new THREE.Mesh(sideGeo, sideMat);
  // Skip castShadow on the giant track skirt so cars cast ultra-fast crisp shadows on mobile GPUs!
  sideMesh.receiveShadow = false;
  sideMesh.castShadow = false;
  group.add(sideMesh);
  disposables.push(sideGeo, sideMat);

  // --- OPEN BORDERLESS ROAD EDGES: Sleek flush painted curbs + glowing low chevron beacons (ZERO boxy border walls!) ---
  const segLen = (totalLength / SAMPLE_COUNT) * 1.07;
  const curbGeo = new THREE.BoxGeometry(1.18, 0.14, Math.max(3.8, segLen));
  const edgeBeaconGeo = new THREE.OctahedronGeometry(0.32, 0);
  const matPrimary = new THREE.MeshLambertMaterial({ color: theme.railPrimary });
  const matAlt = new THREE.MeshLambertMaterial({ color: theme.railAlt });
  const edgeBeaconMat = new THREE.MeshBasicMaterial({
    color: theme.beaconColor,
    transparent: true,
    opacity: 0.92,
  });
  disposables.push(curbGeo, edgeBeaconGeo, matPrimary, matAlt, edgeBeaconMat);

  const curbAMats: THREE.Matrix4[] = [];
  const curbBMats: THREE.Matrix4[] = [];
  const edgeBeaconMats: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const basisMat = new THREE.Matrix4();
  const leftAxis = new THREE.Vector3();

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const sm = samples[i];
    const isA = i % 2 === 0;
    leftAxis.copy(sm.right).negate();
    basisMat.makeBasis(leftAxis, sm.normal, sm.tangent);
    dummy.quaternion.setFromRotationMatrix(basisMat);

    // Flush low-profile painted racing curbs on both sides (completely open sky view!)
    dummy.position.copy(sm.pos).addScaledVector(sm.right, -(sm.halfWidth - 0.52)).addScaledVector(sm.normal, 0.08);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    (isA ? curbAMats : curbBMats).push(dummy.matrix.clone());

    dummy.position.copy(sm.pos).addScaledVector(sm.right, sm.halfWidth - 0.52).addScaledVector(sm.normal, 0.08);
    dummy.updateMatrix();
    (isA ? curbAMats : curbBMats).push(dummy.matrix.clone());

    // Sleek floating neon edge guide diamonds every 5th segment so curves read crisply without walls
    if (i % 5 === 0) {
      dummy.scale.set(0.85, 1.35, 0.85);
      dummy.position.copy(sm.pos).addScaledVector(sm.right, -(sm.halfWidth + 0.35)).addScaledVector(sm.normal, 0.85);
      dummy.updateMatrix();
      edgeBeaconMats.push(dummy.matrix.clone());

      dummy.position.copy(sm.pos).addScaledVector(sm.right, sm.halfWidth + 0.35).addScaledVector(sm.normal, 0.85);
      dummy.updateMatrix();
      edgeBeaconMats.push(dummy.matrix.clone());
      dummy.scale.set(1, 1, 1);
    }
  }

  const addInst = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
    if (list.length === 0) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, idx) => im.setMatrixAt(idx, m));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = false;
    im.receiveShadow = false;
    group.add(im);
  };
  addInst(curbGeo, matPrimary, curbAMats);
  addInst(curbGeo, matAlt, curbBMats);
  addInst(edgeBeaconGeo, edgeBeaconMat, edgeBeaconMats);

  // --- SUPPORT PILLARS (instanced) ---
  const pillarGeo = new THREE.CylinderGeometry(1.8, 2.6, 95, 6);
  const pillarMat = new THREE.MeshLambertMaterial({ color: theme.pillarColor, flatShading: true });
  const pillarCount = 22;
  const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarCount);
  for (let i = 0; i < pillarCount; i++) {
    const idx = Math.floor((i / pillarCount) * SAMPLE_COUNT);
    const sm = samples[idx];
    dummy.position.set(sm.pos.x, sm.pos.y - 49.5, sm.pos.z);
    dummy.rotation.set(0, i * 0.4, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pillars.setMatrixAt(i, dummy.matrix);
  }
  pillars.instanceMatrix.needsUpdate = true;
  pillars.computeBoundingSphere();
  group.add(pillars);
  disposables.push(pillarGeo, pillarMat);

  // --- CHECKERBOARD FINISH LINE ARCH ---
  const startSample = samples[0];
  const archGroup = new THREE.Group();
  const startLeft = startSample.right.clone().negate();
  const archBasis = new THREE.Matrix4().makeBasis(startLeft, startSample.normal, startSample.tangent);
  archGroup.position.copy(startSample.pos);
  archGroup.quaternion.setFromRotationMatrix(archBasis);

  const pylonGeo = new THREE.BoxGeometry(1.6, 13.5, 1.8);
  const pylonMat = new THREE.MeshLambertMaterial({ color: theme.railAlt });
  const accentMat = new THREE.MeshLambertMaterial({ color: theme.railPrimary });
  disposables.push(pylonGeo, pylonMat, accentMat);

  const leftPylon = new THREE.Mesh(pylonGeo, pylonMat);
  leftPylon.position.set(-(trackHalfWidth + 0.5), 6.2, 0);
  const rightPylon = new THREE.Mesh(pylonGeo, pylonMat);
  rightPylon.position.set(trackHalfWidth + 0.5, 6.2, 0);
  archGroup.add(leftPylon, rightPylon);

  const capGeo = new THREE.BoxGeometry(2.1, 1.2, 2.2);
  const capL = new THREE.Mesh(capGeo, accentMat);
  capL.position.set(-(trackHalfWidth + 0.5), 13.0, 0);
  const capR = new THREE.Mesh(capGeo, accentMat);
  capR.position.set(trackHalfWidth + 0.5, 13.0, 0);
  archGroup.add(capL, capR);
  disposables.push(capGeo);

  const bannerGeo = new THREE.BoxGeometry(trackHalfWidth * 2 + 2.8, 3.2, 1.2);
  const bannerMat = new THREE.MeshLambertMaterial({ map: textures.checker });
  const bannerMesh = new THREE.Mesh(bannerGeo, bannerMat);
  bannerMesh.position.set(0, 11.4, 0);
  archGroup.add(bannerMesh);
  disposables.push(bannerGeo, bannerMat);

  const stripGeo = new THREE.PlaneGeometry(trackHalfWidth * 2 - 1.2, 4.4);
  stripGeo.rotateX(-Math.PI / 2);
  const stripMat = new THREE.MeshLambertMaterial({
    map: textures.checker,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const stripMesh = new THREE.Mesh(stripGeo, stripMat);
  stripMesh.position.set(0, 0.06, 0);
  stripMesh.receiveShadow = true;
  archGroup.add(stripMesh);
  disposables.push(stripGeo, stripMat);

  const flagGeo = new THREE.BoxGeometry(3.2, 1.8, 0.16);
  const flagL = new THREE.Mesh(flagGeo, accentMat);
  flagL.position.set(-(trackHalfWidth + 0.5) + 1.6, 14.4, 0);
  const flagR = new THREE.Mesh(flagGeo, accentMat);
  flagR.position.set(trackHalfWidth + 0.5 - 1.6, 14.4, 0);
  archGroup.add(flagL, flagR);
  disposables.push(flagGeo);
  group.add(archGroup);

  // --- 20 EVADE-STYLE STUNT & TRIM RAMPS SPACED ACROSS EVERY CIRCUIT! ---
  const r1Frac = useSignatureLv1 ? 0.16 : 0.14 + rng() * 0.03;
  const r2Frac = useSignatureLv1 ? 0.40 : 0.37 + rng() * 0.04;
  const r3Frac = useSignatureLv1 ? 0.65 : 0.61 + rng() * 0.04;
  const r4Frac = useSignatureLv1 ? 0.86 : 0.83 + rng() * 0.04;

  const ramps: StuntRamp[] = [];
  let nextRampId = 1;
  const pushRamp = (
    kind: RampKind,
    sStartRaw: number,
    length: number,
    height: number,
    lateralCenter: number,
    halfWidth: number,
    launchSpeedY: number,
  ) => {
    const sStart = wrapS(sStartRaw);
    ramps.push({
      id: nextRampId++,
      kind,
      sStart,
      sEnd: wrapS(sStart + length),
      length,
      height,
      lateralCenter,
      halfWidth,
      launchSpeedY,
    });
  };

  // 4 Centerpiece Stunt Jump Ramps
  pushRamp('stunt', totalLength * r1Frac, 21.5, 3.85, 0, 7.2, 19.2);
  pushRamp('stunt', totalLength * r2Frac, 23.0, 4.25, 0, 7.4, 21.0);
  pushRamp('stunt', totalLength * r3Frac, 21.5, 3.95, 0, 7.2, 19.8);
  pushRamp('stunt', totalLength * r4Frac, 21.0, 3.75, 0, 7.2, 19.2);

  // 16 Evade-style Trim Slopes & Chain-Kicker pairs all around the track (always another ramp in view!)
  const evadeRampLayout: Array<{
    frac: number;
    offsetM?: number;
    kind: RampKind;
    lat: number;
    len: number;
    h: number;
    hw: number;
    vy: number;
  }> = [
    // Opening warm-up chain pair
    { frac: 0.055, kind: 'trim-slope', lat: -5.4, len: 16.5, h: 2.75, hw: 4.4, vy: 15.6 },
    { frac: 0.095, kind: 'chain-kicker', lat: 5.2, len: 17.0, h: 3.1, hw: 4.6, vy: 16.8 },
    // Catch-chain landing slope right after Stunt Ramp 1
    { frac: r1Frac, offsetM: 94, kind: 'chain-kicker', lat: 0, len: 18.0, h: 3.35, hw: 5.4, vy: 17.6 },
    { frac: 0.245, kind: 'trim-slope', lat: -6.1, len: 16.0, h: 2.8, hw: 4.3, vy: 15.8 },
    { frac: 0.288, kind: 'trim-slope', lat: 6.1, len: 16.5, h: 2.95, hw: 4.3, vy: 16.2 },
    { frac: 0.33, kind: 'chain-kicker', lat: -4.2, len: 17.5, h: 3.2, hw: 4.8, vy: 17.2 },
    // Catch-chain landing slope right after Stunt Ramp 2
    { frac: r2Frac, offsetM: 98, kind: 'chain-kicker', lat: 0, len: 18.5, h: 3.45, hw: 5.6, vy: 18.0 },
    { frac: 0.478, kind: 'trim-slope', lat: 6.0, len: 16.0, h: 2.8, hw: 4.3, vy: 15.8 },
    { frac: 0.522, kind: 'trim-slope', lat: -6.0, len: 16.5, h: 2.9, hw: 4.3, vy: 16.2 },
    { frac: 0.568, kind: 'chain-kicker', lat: 4.4, len: 17.5, h: 3.2, hw: 4.8, vy: 17.2 },
    // Catch-chain landing slope right after Stunt Ramp 3
    { frac: r3Frac, offsetM: 96, kind: 'chain-kicker', lat: 0, len: 18.0, h: 3.35, hw: 5.4, vy: 17.6 },
    { frac: 0.725, kind: 'trim-slope', lat: -5.8, len: 16.5, h: 2.85, hw: 4.4, vy: 16.0 },
    { frac: 0.768, kind: 'trim-slope', lat: 5.8, len: 16.5, h: 2.95, hw: 4.4, vy: 16.4 },
    { frac: 0.805, kind: 'chain-kicker', lat: -4.0, len: 17.0, h: 3.15, hw: 4.7, vy: 17.0 },
    // Catch-chain landing slope right after Stunt Ramp 4
    { frac: r4Frac, offsetM: 92, kind: 'chain-kicker', lat: 0, len: 18.0, h: 3.3, hw: 5.4, vy: 17.4 },
    // Final sprint Evade finisher slope
    { frac: 0.942, kind: 'trim-slope', lat: 5.0, len: 16.0, h: 2.75, hw: 4.5, vy: 15.8 },
  ];

  const latFlip = rng() > 0.5 ? 1 : -1;
  for (const spec of evadeRampLayout) {
    const baseS = spec.frac * totalLength + (spec.offsetM ?? 0);
    // Keep away from the finish line arch (first/last 48m)
    const wsCheck = wrapS(baseS);
    if (wsCheck < 48 || wsCheck > totalLength - 68) continue;
    pushRamp(spec.kind, baseS, spec.len, spec.h, spec.lat * latFlip, spec.hw, spec.vy);
  }

  const stuntRampMat = new THREE.MeshLambertMaterial({
    map: textures.ramp,
    emissive: new THREE.Color(theme.rampEmissive),
    emissiveIntensity: 0.34,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const trimRampMat = new THREE.MeshLambertMaterial({
    map: textures.trimRamp,
    emissive: new THREE.Color(0x06b6d4),
    emissiveIntensity: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const stuntSideMat = new THREE.MeshLambertMaterial({
    color: 0x0f172a,
    flatShading: true,
  });
  const trimSideMat = new THREE.MeshLambertMaterial({
    color: 0x082f49,
    flatShading: true,
  });
  const stuntLipMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const trimLipMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  const stuntRailMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
  const trimRailMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const apronStuntMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const apronTrimMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(
    stuntRampMat,
    trimRampMat,
    stuntSideMat,
    trimSideMat,
    stuntLipMat,
    trimLipMat,
    stuntRailMat,
    trimRailMat,
    apronStuntMat,
    apronTrimMat,
  );

  const tmpSample: TrackSample = {
    s: 0, u: 0, pos: new THREE.Vector3(), tangent: new THREE.Vector3(),
    right: new THREE.Vector3(), normal: new THREE.Vector3(),
    curvature: 0, bankAngle: 0, halfWidth: trackHalfWidth, guardrailLeft: true, guardrailRight: true,
  };

  for (const r of ramps) {
    const isStunt = r.kind === 'stunt';
    // Deep -0.95m anchor prevents ANY floating gap even on steep crests or banked curves!
    const rShape = new THREE.Shape();
    rShape.moveTo(0, -0.95);
    rShape.lineTo(r.length, -0.95);
    rShape.lineTo(r.length, r.height);
    rShape.lineTo(0, 0.03);
    rShape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(rShape, { depth: r.halfWidth * 2, bevelEnabled: false });
    wedgeGeo.translate(-r.length * 0.5, 0, -r.halfWidth);
    wedgeGeo.rotateY(-Math.PI / 2);

    const midS = wrapS(r.sStart + r.length * 0.5);
    sampleAtS(midS, tmpSample);
    const rampLeft = tmpSample.right.clone().negate();
    const rampBasis = new THREE.Matrix4().makeBasis(rampLeft, tmpSample.normal, tmpSample.tangent);
    const wedgeMesh = new THREE.Mesh(wedgeGeo, isStunt ? stuntSideMat : trimSideMat);
    wedgeMesh.position.copy(tmpSample.pos).addScaledVector(tmpSample.right, r.lateralCenter);
    wedgeMesh.quaternion.setFromRotationMatrix(rampBasis);
    wedgeMesh.castShadow = isStunt;
    wedgeMesh.receiveShadow = true;
    group.add(wedgeMesh);

    const slopeLen = Math.hypot(r.length, r.height);
    const slopeAngle = Math.atan2(r.height, r.length);
    const deckGeo = new THREE.PlaneGeometry(r.halfWidth * 2 - 0.16, slopeLen);
    deckGeo.rotateX(-Math.PI / 2);
    const deckMesh = new THREE.Mesh(deckGeo, isStunt ? stuntRampMat : trimRampMat);
    deckMesh.position.set(0, r.height * 0.5 + 0.055, 0);
    deckMesh.rotation.x = -slopeAngle;
    wedgeMesh.add(deckMesh);

    // Sleek glowing side guard-trim rails along both slanted edges
    const railGeo = new THREE.BoxGeometry(0.24, 0.2, slopeLen);
    const railMat = isStunt ? stuntRailMat : trimRailMat;
    const railL = new THREE.Mesh(railGeo, railMat);
    railL.position.set(-(r.halfWidth - 0.08), r.height * 0.5 + 0.11, 0);
    railL.rotation.x = -slopeAngle;
    const railR = new THREE.Mesh(railGeo, railMat);
    railR.position.set(r.halfWidth - 0.08, r.height * 0.5 + 0.11, 0);
    railR.rotation.x = -slopeAngle;
    wedgeMesh.add(railL, railR);

    // Flush glowing launch lip bar sitting cleanly along the crest
    const lipGeo = new THREE.BoxGeometry(r.halfWidth * 2 + 0.1, 0.22, 0.5);
    const lipMesh = new THREE.Mesh(lipGeo, isStunt ? stuntLipMat : trimLipMat);
    lipMesh.position.set(0, r.height + 0.02, r.length * 0.5 - 0.22);
    wedgeMesh.add(lipMesh);

    // Flush glowing asphalt approach apron so ramp transitions cleanly from flat road
    const apronGeo = new THREE.PlaneGeometry(r.halfWidth * 2 - 0.1, 4.4);
    apronGeo.rotateX(-Math.PI / 2);
    const apronMesh = new THREE.Mesh(apronGeo, isStunt ? apronStuntMat : apronTrimMat);
    apronMesh.position.set(0, 0.065, -r.length * 0.5 - 2.1);
    wedgeMesh.add(apronMesh);

    disposables.push(wedgeGeo, deckGeo, railGeo, lipGeo, apronGeo);
  }

  const getRampHeight = (s: number, lateral: number) => {
    const ws = wrapS(s);
    let bestH = 0;
    let bestRamp: StuntRamp | null = null;
    let bestT = 0;
    for (const r of ramps) {
      if (Math.abs(lateral - r.lateralCenter) > r.halfWidth + 0.7) continue;
      let ds = ws - r.sStart;
      if (ds < -totalLength * 0.5) ds += totalLength;
      if (ds > totalLength * 0.5) ds -= totalLength;
      if (ds >= 0 && ds <= r.length) {
        const t = ds / r.length;
        const h = t * r.height;
        if (h >= bestH) {
          bestH = h;
          bestRamp = r;
          bestT = t;
        }
      }
    }
    return bestRamp
      ? { height: bestH, onRamp: true, ramp: bestRamp, t: bestT }
      : { height: 0, onRamp: false, ramp: null, t: 0 };
  };

  // --- GRADIENT SKY DOME ---
  const skyGeo = new THREE.SphereGeometry(2400, 24, 14);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(theme.skyTop) },
      midColor: { value: new THREE.Color(theme.skyMid) },
      horizonColor: { value: new THREE.Color(theme.skyHorizon) },
      warmGlow: { value: new THREE.Color(theme.warmGlow) },
      lowerTint: { value: new THREE.Color(theme.lowerTint) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 warmGlow;
      uniform vec3 lowerTint;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, -0.3, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.08, 0.28, h));
        col = mix(col, topColor, smoothstep(0.28, 0.85, h));
        float sunBand = pow(max(0.0, dot(dir, normalize(vec3(0.42, 0.16, -0.88)))), 8.0);
        col = mix(col, warmGlow, sunBand * 0.48);
        col = mix(lowerTint, col, smoothstep(-0.28, -0.02, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // Sun disc
  const sunGeo = new THREE.IcosahedronGeometry(theme.sunRadius * 1.45, 1);
  const sunMat = new THREE.MeshBasicMaterial({ color: theme.sunColor });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.position.set(isCanyonStyle ? -380 : 450, isCanyonStyle ? 115 : 260, -760);
  group.add(sunMesh);
  disposables.push(sunGeo, sunMat);

  // --- FLOATING CLOUDS (2 INSTANCED MESHES instead of ~136 separate draw calls!) ---
  const cloudPuffGeo = new THREE.IcosahedronGeometry(1, 0);
  const cloudMat = new THREE.MeshLambertMaterial({
    color: theme.cloudColor,
    flatShading: true,
    emissive: theme.cloudEmissive,
    emissiveIntensity: isCanyonStyle ? 0.24 : 0.18,
  });
  disposables.push(cloudPuffGeo, cloudMat);

  // Track-overlap clearance helper so scenery, clouds, islands & monoliths NEVER clip through the road!
  const minTrackDistSqXZ = (px: number, pz: number): { distSq: number; nearestY: number } => {
    let bestSq = Infinity;
    let nearestY = 18;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const p = samples[i].pos;
      const dx = px - p.x;
      const dz = pz - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) {
        bestSq = dSq;
        nearestY = p.y;
      }
    }
    return { distSq: bestSq, nearestY };
  };

  const cloudLayerAMats: THREE.Matrix4[] = [];
  const cloudLayerBMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2 + rng() * 0.15;
    const radius = 360 + ((i * 157) % 680);
    let y = i % 3 === 0 ? -26 - ((i * 17) % 36) : 68 + ((i * 23) % 78);
    const bx = Math.cos(angle) * radius + center.x;
    const bz = Math.sin(angle) * radius + center.z;
    const nearCheck = minTrackDistSqXZ(bx, bz);
    if (nearCheck.distSq < 70 * 70) {
      y = y < 25 ? Math.min(y, nearCheck.nearestY - 40) : Math.max(y, nearCheck.nearestY + 48);
    }
    const puffCount = 3 + (i % 2);
    const target = i % 2 === 0 ? cloudLayerAMats : cloudLayerBMats;

    for (let p = 0; p < puffCount; p++) {
      const sx = 10 + ((i * 7 + p * 11) % 9);
      const sy = 4.4 + ((i * 5 + p * 3) % 4);
      const sz = 7.5 + ((i * 9 + p * 7) % 6);
      dummy.position.set(
        bx + (p - (puffCount - 1) * 0.5) * 9.5,
        y + (p % 2) * 2.2,
        bz + ((p * 3) % 5) - 2,
      );
      dummy.rotation.set(0, (i + p) * 0.6, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      target.push(dummy.matrix.clone());
    }
  }

  const cloudLayerA = new THREE.InstancedMesh(cloudPuffGeo, cloudMat, cloudLayerAMats.length);
  cloudLayerAMats.forEach((m, i) => cloudLayerA.setMatrixAt(i, m));
  cloudLayerA.instanceMatrix.needsUpdate = true;
  cloudLayerA.computeBoundingSphere();

  const cloudLayerB = new THREE.InstancedMesh(cloudPuffGeo, cloudMat, cloudLayerBMats.length);
  cloudLayerBMats.forEach((m, i) => cloudLayerB.setMatrixAt(i, m));
  cloudLayerB.instanceMatrix.needsUpdate = true;
  cloudLayerB.computeBoundingSphere();
  group.add(cloudLayerA, cloudLayerB);

  // --- WORLD SCENERY: INSTANCED SKY-ISLANDS / MESAS & TREES / CACTI (road-safe clearance!) ---
  const islandCount = 22;
  const islandTopGeo = isCanyonStyle
    ? new THREE.CylinderGeometry(16, 20, 14, 7)
    : new THREE.CylinderGeometry(16, 12, 4, 7);
  const islandBaseGeo = isCanyonStyle
    ? new THREE.CylinderGeometry(20, 26, 26, 7)
    : (() => {
        const g = new THREE.ConeGeometry(13.5, 32, 7);
        g.rotateX(Math.PI);
        return g;
      })();
  const islandTopMat = new THREE.MeshLambertMaterial({ color: theme.islandTop, flatShading: true });
  const islandBaseMat = new THREE.MeshLambertMaterial({ color: theme.islandBase, flatShading: true });
  const trunkGeo = isCanyonStyle
    ? new THREE.CylinderGeometry(0.9, 1.05, 9.5, 6)
    : new THREE.CylinderGeometry(0.6, 0.9, 4, 5);
  const leafGeo = isCanyonStyle
    ? new THREE.BoxGeometry(3.8, 1.3, 1.2)
    : new THREE.ConeGeometry(3.2, 8.5, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: isCanyonStyle ? theme.treeLeaf : 0x92400e, flatShading: true });
  const leafMat = new THREE.MeshLambertMaterial({ color: theme.treeLeaf, flatShading: true });
  disposables.push(islandTopGeo, islandBaseGeo, islandTopMat, islandBaseMat, trunkGeo, leafGeo, trunkMat, leafMat);

  const topMats: THREE.Matrix4[] = [];
  const baseMats: THREE.Matrix4[] = [];
  const trunkMats: THREE.Matrix4[] = [];
  const leafMats: THREE.Matrix4[] = [];
  const minIslandDistSq = (trackHalfWidth + 68) * (trackHalfWidth + 68);

  for (let idx = 0; idx < islandCount; idx++) {
    const ang = (idx / islandCount) * Math.PI * 2 + rng() * 0.3;
    const isInner = idx >= 15;
    let dist = isInner ? 110 + rng() * 95 : 1080 + rng() * 240;
    let x = center.x + Math.cos(ang) * dist;
    let z = center.z + Math.sin(ang) * dist;
    let check = minTrackDistSqXZ(x, z);
    // Push outward safely if any candidate island gets too close to road geometry
    if (check.distSq < minIslandDistSq && !isInner) {
      dist += 190;
      x = center.x + Math.cos(ang) * dist;
      z = center.z + Math.sin(ang) * dist;
      check = minTrackDistSqXZ(x, z);
    }
    if (check.distSq < minIslandDistSq) continue;

    const y = isCanyonStyle ? -24 + rng() * 10 : isInner ? -16 : -6 + rng() * 18;
    const s = isInner ? 0.92 + rng() * 0.14 : 1.35 + rng() * 0.4;
    const ry = idx * 0.95;

    if (isCanyonStyle) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      baseMats.push(dummy.matrix.clone());

      dummy.position.set(x, y + 19 * s, z);
      dummy.updateMatrix();
      topMats.push(dummy.matrix.clone());

      for (let c = 0; c < 2; c++) {
        const cx = (c - 0.5) * 9 * s;
        const cz = (((idx + c) % 3) * 3 - 2) * s;
        dummy.position.set(x + cx, y + 30 * s, z + cz);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        trunkMats.push(dummy.matrix.clone());

        dummy.position.set(x + cx, y + 31.5 * s, z + cz);
        dummy.updateMatrix();
        leafMats.push(dummy.matrix.clone());
      }
    } else {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      topMats.push(dummy.matrix.clone());

      dummy.position.set(x, y - 17.5 * s, z);
      dummy.updateMatrix();
      baseMats.push(dummy.matrix.clone());

      const tCount = 2 + (idx % 2);
      for (let t = 0; t < tCount; t++) {
        const tx = ((t - 1) * 5.2 + (idx % 2) * 1.5) * s;
        const tz = (((t * 4) % 7) - 3) * s;
        dummy.position.set(x + tx, y + 3.8 * s, z + tz);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        trunkMats.push(dummy.matrix.clone());

        dummy.position.set(x + tx, y + 8.6 * s, z + tz);
        dummy.scale.setScalar(s * (0.85 + ((idx + t) % 3) * 0.22));
        dummy.updateMatrix();
        leafMats.push(dummy.matrix.clone());
      }
    }
  }

  addInst(islandTopGeo, islandTopMat, topMats);
  addInst(islandBaseGeo, islandBaseMat, baseMats);
  addInst(trunkGeo, trunkMat, trunkMats);
  addInst(leafGeo, leafMat, leafMats);

  // --- DISTANT SKYLINE / CANYON MONOLITHS (1 instanced draw call, guaranteed clear of road!) ---
  const spireMonolithGeo = isCanyonStyle
    ? new THREE.CylinderGeometry(10, 18, 84, 6)
    : new THREE.BoxGeometry(18, 76, 18);
  const spireMonolithMat = new THREE.MeshLambertMaterial({
    color: isCanyonStyle ? theme.islandBase : theme.pillarColor,
    flatShading: true,
  });
  disposables.push(spireMonolithGeo, spireMonolithMat);
  const monolithMats: THREE.Matrix4[] = [];
  const minMonoDistSq = (trackHalfWidth + 78) * (trackHalfWidth + 78);
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2 + 0.18;
    const dist = 1000 + (i % 3) * 145;
    const mx = center.x + Math.cos(ang) * dist;
    const mz = center.z + Math.sin(ang) * dist;
    if (minTrackDistSqXZ(mx, mz).distSq < minMonoDistSq) continue;
    const scaleH = 0.72 + ((i * 7) % 5) * 0.28;
    dummy.position.set(mx, -26 + scaleH * 16, mz);
    dummy.rotation.set(0, i * 0.6, 0);
    dummy.scale.set(1.1 + (i % 2) * 0.5, scaleH, 1.1 + ((i + 1) % 2) * 0.4);
    dummy.updateMatrix();
    monolithMats.push(dummy.matrix.clone());
  }
  addInst(spireMonolithGeo, spireMonolithMat, monolithMats);

  // --- FLOATING SCENIC SKY CRYSTALS & DISTANT HORIZON RINGS (only 2 extra instanced draw calls for silky FPS!) ---
  const skyCrystalGeo = new THREE.OctahedronGeometry(3.8, 0);
  const skyCrystalMat = new THREE.MeshBasicMaterial({
    color: theme.beaconColor,
    transparent: true,
    opacity: 0.78,
  });
  const crystalMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 28; i++) {
    const idx = Math.floor((i / 28) * SAMPLE_COUNT);
    const sm = samples[idx];
    const side = i % 2 === 0 ? -1 : 1;
    const off = sm.halfWidth + 24 + (i % 3) * 14;
    dummy.position.copy(sm.pos).addScaledVector(sm.right, side * off).addScaledVector(sm.normal, 10 + (i % 4) * 5.5);
    dummy.rotation.set(i * 0.4, i * 0.9, 0.25);
    const sc = 0.75 + (i % 3) * 0.38;
    dummy.scale.set(sc * 0.72, sc * 1.55, sc * 0.72);
    dummy.updateMatrix();
    crystalMats.push(dummy.matrix.clone());
  }
  addInst(skyCrystalGeo, skyCrystalMat, crystalMats);
  disposables.push(skyCrystalGeo, skyCrystalMat);

  const horizonRingGeo = new THREE.TorusGeometry(68, 2.2, 8, 28);
  const horizonRingMat = new THREE.MeshBasicMaterial({
    color: theme.gateColor,
    transparent: true,
    opacity: 0.42,
  });
  const hRingMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + rng() * 0.45;
    const dist = 1220 + (i % 2) * 180;
    dummy.position.set(center.x + Math.cos(ang) * dist, 75 + (i % 3) * 42, center.z + Math.sin(ang) * dist);
    dummy.rotation.set(0.28 + (i % 2) * 0.16, -ang + Math.PI / 2, 0.15);
    dummy.scale.setScalar(1.0 + (i % 3) * 0.28);
    dummy.updateMatrix();
    hRingMats.push(dummy.matrix.clone());
  }
  addInst(horizonRingGeo, horizonRingMat, hRingMats);
  disposables.push(horizonRingGeo, horizonRingMat);

  // --- LOWER CLOUD / CANYON / SEA FLOOR ---
  const seaGeo = new THREE.CircleGeometry(1850, 28);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = new THREE.MeshBasicMaterial({
    color: theme.seaColor,
    transparent: true,
    opacity: 0.78,
  });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.set(center.x, -62, center.z);
  group.add(seaMesh);
  disposables.push(seaGeo, seaMat);

  // --- INSTANCED SPINNING GOLD TRACK COINS (1 draw call!) ---
  const coins: TrackCoin[] = [];
  const coinGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.28, 10);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
  });
  disposables.push(coinGeo, coinMat);

  const coinGroups: Array<{ startFrac: number; count: number; spacing: number; lat: number; airArc?: boolean }> = [
    { startFrac: 0.03, count: 5, spacing: 13, lat: 0 },
    { startFrac: 0.09, count: 5, spacing: 14, lat: isCanyonStyle ? -3.2 : 3.4 },
    { startFrac: r1Frac + 0.002, count: 5, spacing: 10.5, lat: 0, airArc: true },
    { startFrac: 0.23, count: 5, spacing: 14, lat: isCanyonStyle ? 3.0 : -3.2 },
    { startFrac: 0.30, count: 5, spacing: 14, lat: 2.6 },
    { startFrac: 0.35, count: 5, spacing: 14, lat: -2.6 },
    { startFrac: r2Frac + 0.002, count: 5, spacing: 10.5, lat: 0, airArc: true },
    { startFrac: 0.48, count: 5, spacing: 14, lat: 3.0 },
    { startFrac: 0.54, count: 5, spacing: 14, lat: -2.8 },
    { startFrac: 0.59, count: 5, spacing: 14, lat: 0 },
    { startFrac: r3Frac + 0.002, count: 5, spacing: 10.5, lat: 0, airArc: true },
    { startFrac: 0.72, count: 5, spacing: 14, lat: 2.8 },
    { startFrac: 0.78, count: 5, spacing: 14, lat: -2.6 },
    { startFrac: r4Frac + 0.002, count: 5, spacing: 10.5, lat: 0, airArc: true },
    { startFrac: 0.91, count: 5, spacing: 13, lat: 2.4 },
    { startFrac: 0.96, count: 5, spacing: 12, lat: 0 },
  ];

  let coinIdx = 0;
  for (const cg of coinGroups) {
    for (let k = 0; k < cg.count; k++) {
      const s = wrapS(cg.startFrac * totalLength + k * cg.spacing);
      sampleAtS(s, tmpSample);
      let hOff = 1.45;
      if (cg.airArc) {
        const arcT = k / (cg.count - 1);
        hOff = 2.6 + Math.sin(arcT * Math.PI) * 3.8;
      }
      const wp = tmpSample.pos
        .clone()
        .addScaledVector(tmpSample.right, cg.lat)
        .addScaledVector(tmpSample.normal, hOff);
      coins.push({
        idx: coinIdx++,
        s,
        lateral: cg.lat,
        heightOffset: hOff,
        collected: false,
        worldPos: wp,
        currentY: wp.y,
        rotY: k * 0.45,
      });
    }
  }

  const coinInst = new THREE.InstancedMesh(coinGeo, coinMat, coins.length);
  coinInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const coinDummy = new THREE.Object3D();
  coins.forEach((c) => {
    coinDummy.position.copy(c.worldPos);
    coinDummy.rotation.set(0, c.rotY, 0);
    coinDummy.scale.setScalar(1);
    coinDummy.updateMatrix();
    coinInst.setMatrixAt(c.idx, coinDummy.matrix);
  });
  coinInst.instanceMatrix.needsUpdate = true;
  coinInst.computeBoundingSphere();
  group.add(coinInst);

  // --- NEON CHEVRON SPEED GATE ARCHES (arch plugs cleanly into pillar tops — zero floating gap!) ---
  const speedGates: SpeedGate[] = [];
  const gateFractions = [0.08, 0.21, 0.34, 0.47, 0.60, 0.73, 0.85, 0.94];
  const gateArchRadius = trackHalfWidth - 0.15;
  const gatePillarGeo = new THREE.BoxGeometry(0.92, 6.2, 1.05);
  const gateCapGeo = new THREE.BoxGeometry(1.18, 0.55, 1.28);
  const gateStripLightGeo = new THREE.BoxGeometry(0.18, 5.2, 1.12);
  const gateArchGeo = new THREE.TorusGeometry(gateArchRadius, 0.42, 10, 26, Math.PI);
  const gateStripGeo = new THREE.PlaneGeometry(trackHalfWidth * 1.68, 2.8);
  gateStripGeo.rotateX(-Math.PI / 2);
  const gatePillarMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const gateLightMat = new THREE.MeshBasicMaterial({ color: theme.gateColor });
  const gateStripMat = new THREE.MeshBasicMaterial({
    color: theme.gateColor,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(
    gatePillarGeo,
    gateCapGeo,
    gateStripLightGeo,
    gateArchGeo,
    gateStripGeo,
    gatePillarMat,
    gateLightMat,
    gateStripMat,
  );

  gateFractions.forEach((frac, idx) => {
    const gs = wrapS(frac * totalLength);
    sampleAtS(gs, tmpSample);
    const gLeft = tmpSample.right.clone().negate();
    const gBasis = new THREE.Matrix4().makeBasis(gLeft, tmpSample.normal, tmpSample.tangent);
    const gateGroup = new THREE.Group();
    gateGroup.position.copy(tmpSample.pos);
    gateGroup.quaternion.setFromRotationMatrix(gBasis);

    const ringMat = new THREE.MeshBasicMaterial({
      color: theme.gateColor,
      transparent: true,
      opacity: 0.94,
    });
    disposables.push(ringMat);

    const lp = new THREE.Mesh(gatePillarGeo, gatePillarMat);
    lp.position.set(-gateArchRadius, 2.8, 0);
    const rp = new THREE.Mesh(gatePillarGeo, gatePillarMat);
    rp.position.set(gateArchRadius, 2.8, 0);
    const lCap = new THREE.Mesh(gateCapGeo, gatePillarMat);
    lCap.position.set(-gateArchRadius, 5.75, 0);
    const rCap = new THREE.Mesh(gateCapGeo, gatePillarMat);
    rCap.position.set(gateArchRadius, 5.75, 0);
    const lGlow = new THREE.Mesh(gateStripLightGeo, gateLightMat);
    lGlow.position.set(-gateArchRadius + 0.44, 2.8, 0);
    const rGlow = new THREE.Mesh(gateStripLightGeo, gateLightMat);
    rGlow.position.set(gateArchRadius - 0.44, 2.8, 0);
    const arch = new THREE.Mesh(gateArchGeo, ringMat);
    arch.position.set(0, 5.75, 0);
    const strip = new THREE.Mesh(gateStripGeo, gateStripMat);
    strip.position.set(0, 0.1, 0);

    gateGroup.add(lp, rp, lCap, rCap, lGlow, rGlow, arch, strip);
    group.add(gateGroup);
    speedGates.push({
      id: idx + 1,
      s: gs,
      mesh: gateGroup,
      ringMat,
      worldPos: tmpSample.pos.clone(),
      cooldown: 0,
    });
  });

  // --- NITRO FLOOR BOOST PADS (scrolling high-contrast triple chevron strips!) ---
  const boostPads: BoostPad[] = [];
  const padGeo = new THREE.PlaneGeometry(6.0, 9.2);
  padGeo.rotateX(-Math.PI / 2);
  disposables.push(padGeo);
  const padSpecs = [
    { frac: 0.11 + rng() * 0.02, lat: (rng() > 0.5 ? 1 : -1) * 4.6 },
    { frac: 0.27 + rng() * 0.02, lat: (rng() > 0.5 ? 1 : -1) * 4.4 },
    { frac: 0.44 + rng() * 0.02, lat: 0 },
    { frac: 0.57 + rng() * 0.02, lat: (rng() > 0.5 ? 1 : -1) * 4.5 },
    { frac: 0.75 + rng() * 0.02, lat: 0 },
    { frac: 0.90 + rng() * 0.02, lat: (rng() > 0.5 ? 1 : -1) * 4.6 },
  ];
  padSpecs.forEach((ps, idx) => {
    const padS = wrapS(ps.frac * totalLength);
    sampleAtS(padS, tmpSample);
    const pLeft = tmpSample.right.clone().negate();
    const pBasis = new THREE.Matrix4().makeBasis(pLeft, tmpSample.normal, tmpSample.tangent);
    const padMat = new THREE.MeshBasicMaterial({
      map: textures.boostPad,
      transparent: true,
      opacity: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    disposables.push(padMat);
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position
      .copy(tmpSample.pos)
      .addScaledVector(tmpSample.right, ps.lat)
      .addScaledVector(tmpSample.normal, 0.085);
    padMesh.quaternion.setFromRotationMatrix(pBasis);
    group.add(padMesh);
    boostPads.push({
      id: idx + 1,
      s: padS,
      lateral: ps.lat,
      halfWidth: 3.1,
      mesh: padMesh,
      mat: padMat,
      cooldown: 0,
    });
  });

  // --- FLOATING GOLDEN AIR TRICK RINGS (dual-layered holographic sky targets above stunt & chain kickers!) ---
  const trickRings: TrickRing[] = [];
  const trickRingGeo = new THREE.TorusGeometry(4.3, 0.3, 10, 28);
  const trickInnerGeo = new THREE.TorusGeometry(3.45, 0.14, 8, 24);
  const trickInnerMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.85,
  });
  disposables.push(trickRingGeo, trickInnerGeo, trickInnerMat);
  ramps.forEach((r, idx) => {
    if (r.kind === 'trim-slope') return;
    if (r.kind === 'chain-kicker' && idx % 2 === 1) return;
    const ringS = wrapS(r.sEnd + (r.kind === 'stunt' ? 18.5 : 15.0));
    sampleAtS(ringS, tmpSample);
    const heightOff = r.kind === 'stunt' ? 7.6 + (idx % 2) * 1.1 : 6.4;
    const pLeft = tmpSample.right.clone().negate();
    const pBasis = new THREE.Matrix4().makeBasis(pLeft, tmpSample.normal, tmpSample.tangent);
    const ringMat = new THREE.MeshBasicMaterial({
      color: r.kind === 'stunt' ? 0xfacc15 : 0x22d3ee,
      transparent: true,
      opacity: 0.94,
    });
    disposables.push(ringMat);
    const rMesh = new THREE.Mesh(trickRingGeo, ringMat);
    const innerRing = new THREE.Mesh(trickInnerGeo, trickInnerMat);
    rMesh.add(innerRing);
    const wp = tmpSample.pos
      .clone()
      .addScaledVector(tmpSample.right, r.lateralCenter)
      .addScaledVector(tmpSample.normal, heightOff);
    rMesh.position.copy(wp);
    rMesh.quaternion.setFromRotationMatrix(pBasis);
    group.add(rMesh);
    trickRings.push({
      id: trickRings.length + 1,
      s: ringS,
      lateral: r.lateralCenter,
      heightOffset: heightOff,
      worldPos: wp,
      mesh: rMesh,
      mat: ringMat,
      cooldown: 0,
    });
  });

  // --- GLOWING HAIRPIN APEX BEACON PYLONS (instanced: 2 draw calls total!) ---
  const beaconGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.6, 5);
  const beaconBulbGeo = new THREE.OctahedronGeometry(0.75, 0);
  const beaconMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const beaconBulbMat = new THREE.MeshBasicMaterial({ color: theme.beaconColor });
  disposables.push(beaconGeo, beaconBulbGeo, beaconMat, beaconBulbMat);

  const beaconPoleMats: THREE.Matrix4[] = [];
  const beaconBulbMats: THREE.Matrix4[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 5) {
    const sm = samples[i];
    if (Math.abs(sm.curvature) > 0.34) {
      const outerSign = sm.curvature > 0 ? -1 : 1;
      dummy.position
        .copy(sm.pos)
        .addScaledVector(sm.right, outerSign * (sm.halfWidth + 1.1))
        .addScaledVector(sm.normal, 1.8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      beaconPoleMats.push(dummy.matrix.clone());

      dummy.position.addScaledVector(sm.normal, 2.25);
      dummy.updateMatrix();
      beaconBulbMats.push(dummy.matrix.clone());
    }
  }
  addInst(beaconGeo, beaconMat, beaconPoleMats);
  addInst(beaconBulbGeo, beaconBulbMat, beaconBulbMats);

  // --- AMBIENT FLOATING SKY SPARKLES / EMBERS ---
  const moteCount = 150;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const angle = rng() * Math.PI * 2;
    const rad = 40 + rng() * 420;
    motePositions[i * 3 + 0] = Math.cos(angle) * rad + center.x;
    motePositions[i * 3 + 1] = 10 + rng() * 68;
    motePositions[i * 3 + 2] = Math.sin(angle) * rad + center.z;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: theme.moteColor,
    size: isCanyonStyle ? 1.85 : 1.55,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);
  disposables.push(moteGeo, moteMat);

  // --- ANCHORED TRACKSIDE PORTAL ARCHES (cleanly seated on deck edges — zero floating ends!) ---
  const portalGeo = new THREE.TorusGeometry(trackHalfWidth + 0.55, 0.28, 8, 24, Math.PI);
  const portalBaseGeo = new THREE.BoxGeometry(1.1, 1.4, 1.1);
  const portalMat = new THREE.MeshBasicMaterial({
    color: theme.gateColor,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const portalBaseMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  disposables.push(portalGeo, portalBaseGeo, portalMat, portalBaseMat);
  const portalMats: THREE.Matrix4[] = [];
  const portalBaseMats: THREE.Matrix4[] = [];
  for (let i = 14; i < SAMPLE_COUNT; i += 28) {
    const sm = samples[i];
    const pLeft = sm.right.clone().negate();
    const pBasis = new THREE.Matrix4().makeBasis(pLeft, sm.normal, sm.tangent);
    dummy.position.copy(sm.pos).addScaledVector(sm.normal, 0.45);
    dummy.quaternion.setFromRotationMatrix(pBasis);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    portalMats.push(dummy.matrix.clone());

    for (const side of [-1, 1]) {
      dummy.position
        .copy(sm.pos)
        .addScaledVector(sm.right, side * (trackHalfWidth + 0.55))
        .addScaledVector(sm.normal, 0.2);
      dummy.quaternion.setFromRotationMatrix(pBasis);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      portalBaseMats.push(dummy.matrix.clone());
    }
  }
  addInst(portalGeo, portalMat, portalMats);
  addInst(portalBaseGeo, portalBaseMat, portalBaseMats);

  // --- GLOWING ROAD-EDGE CHEVRON PYLONS (with slim support stems so crystals feel grounded!) ---
  const spireStemGeo = new THREE.CylinderGeometry(0.08, 0.14, 4.6, 5);
  const spireGeo = new THREE.OctahedronGeometry(0.45, 0);
  const spireMat = new THREE.MeshBasicMaterial({
    color: theme.beaconColor,
    transparent: true,
    opacity: 0.82,
  });
  disposables.push(spireStemGeo, spireGeo, spireMat);
  const spireStemMats: THREE.Matrix4[] = [];
  const spireMats: THREE.Matrix4[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 10) {
    const sm = samples[i];
    const pLeft = sm.right.clone().negate();
    const pBasis = new THREE.Matrix4().makeBasis(pLeft, sm.normal, sm.tangent);
    for (const side of [-1, 1]) {
      dummy.position
        .copy(sm.pos)
        .addScaledVector(sm.right, side * (sm.halfWidth + 1.5))
        .addScaledVector(sm.normal, 2.0);
      dummy.quaternion.setFromRotationMatrix(pBasis);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      spireStemMats.push(dummy.matrix.clone());

      dummy.position
        .copy(sm.pos)
        .addScaledVector(sm.right, side * (sm.halfWidth + 1.5))
        .addScaledVector(sm.normal, 4.85 + ((i / 10) % 2) * 0.65);
      dummy.rotation.set(0, i * 0.25, 0);
      dummy.scale.set(0.75, 1.45, 0.75);
      dummy.updateMatrix();
      spireMats.push(dummy.matrix.clone());
    }
  }
  addInst(spireStemGeo, portalBaseMat, spireStemMats);
  addInst(spireGeo, spireMat, spireMats);

  // --- INSTANCED ROADSIDE STREETLIGHTS (with physical cantilever arm bracket — zero floating bulbs!) ---
  const streetPoleGeo = new THREE.CylinderGeometry(0.14, 0.24, 8.2, 6);
  const streetArmGeo = new THREE.BoxGeometry(1.75, 0.16, 0.18);
  const streetBulbGeo = new THREE.BoxGeometry(1.15, 0.22, 0.55);
  const streetPoleMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const streetBulbMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.45,
  });
  disposables.push(streetPoleGeo, streetArmGeo, streetBulbGeo, streetPoleMat, streetBulbMat);
  const streetPoleMats: THREE.Matrix4[] = [];
  const streetArmMats: THREE.Matrix4[] = [];
  const streetBulbMats: THREE.Matrix4[] = [];
  for (let i = 6; i < SAMPLE_COUNT; i += 14) {
    const sm = samples[i];
    const side = (i / 14) % 2 === 0 ? 1 : -1;
    const pLeft = sm.right.clone().negate();
    const pBasis = new THREE.Matrix4().makeBasis(pLeft, sm.normal, sm.tangent);
    dummy.position
      .copy(sm.pos)
      .addScaledVector(sm.right, side * (sm.halfWidth + 1.4))
      .addScaledVector(sm.normal, 4.0);
    dummy.quaternion.setFromRotationMatrix(pBasis);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    streetPoleMats.push(dummy.matrix.clone());

    dummy.position
      .copy(sm.pos)
      .addScaledVector(sm.right, side * (sm.halfWidth + 0.65))
      .addScaledVector(sm.normal, 8.02);
    dummy.quaternion.setFromRotationMatrix(pBasis);
    dummy.updateMatrix();
    streetArmMats.push(dummy.matrix.clone());

    dummy.position
      .copy(sm.pos)
      .addScaledVector(sm.right, side * (sm.halfWidth + 0.2))
      .addScaledVector(sm.normal, 7.88);
    dummy.quaternion.setFromRotationMatrix(pBasis);
    dummy.updateMatrix();
    streetBulbMats.push(dummy.matrix.clone());
  }
  addInst(streetPoleGeo, streetPoleMat, streetPoleMats);
  addInst(streetArmGeo, streetPoleMat, streetArmMats);
  addInst(streetBulbGeo, streetBulbMat, streetBulbMats);

  const setEnvironmentStyle = (timeOfDay: TimeOfDay, weather: WeatherMode) => {
    const isRain = weather === 'rain';
    if (timeOfDay === 'night') {
      skyMat.uniforms.topColor.value.setHex(0x030712);
      skyMat.uniforms.midColor.value.setHex(isRain ? 0x0b162d : 0x0f172a);
      skyMat.uniforms.horizonColor.value.setHex(0x1e293b);
      skyMat.uniforms.warmGlow.value.setHex(0x38bdf8);
      skyMat.uniforms.lowerTint.value.setHex(0x020617);
      sunMat.color.setHex(0xe0f2fe);
      cloudMat.color.setHex(0x334155);
      cloudMat.emissive.setHex(0x0f172a);
      cloudMat.emissiveIntensity = 0.25;
      seaMat.color.setHex(0x0f172a);
      streetBulbMat.color.setHex(0xfde68a);
      streetBulbMat.opacity = 0.98;
      spireMat.opacity = 0.96;
      portalMat.opacity = 0.72;
      roadMat.color.setHex(isRain ? 0x94a3b8 : 0xb8c5d6);
      moteMat.color.setHex(0x7dd3fc);
      moteMat.opacity = 0.9;
    } else if (timeOfDay === 'sunset') {
      skyMat.uniforms.topColor.value.setHex(0x3b0764);
      skyMat.uniforms.midColor.value.setHex(0xc2410c);
      skyMat.uniforms.horizonColor.value.setHex(0xfcd34d);
      skyMat.uniforms.warmGlow.value.setHex(0xfef08a);
      skyMat.uniforms.lowerTint.value.setHex(0xfb923c);
      sunMat.color.setHex(0xfde047);
      cloudMat.color.setHex(0xfed7aa);
      cloudMat.emissive.setHex(0xf97316);
      cloudMat.emissiveIntensity = 0.34;
      seaMat.color.setHex(0xfdba74);
      streetBulbMat.color.setHex(0xfef08a);
      streetBulbMat.opacity = 0.88;
      spireMat.opacity = 0.92;
      portalMat.opacity = 0.6;
      roadMat.color.setHex(isRain ? 0xc2b6a8 : 0xfed7aa);
      moteMat.color.setHex(0xfde047);
      moteMat.opacity = 0.82;
    } else {
      skyMat.uniforms.topColor.value.setHex(isRain ? 0x334155 : theme.skyTop);
      skyMat.uniforms.midColor.value.setHex(isRain ? 0x64748b : theme.skyMid);
      skyMat.uniforms.horizonColor.value.setHex(isRain ? 0x94a3b8 : theme.skyHorizon);
      skyMat.uniforms.warmGlow.value.setHex(isRain ? 0xcbd5e1 : theme.warmGlow);
      skyMat.uniforms.lowerTint.value.setHex(isRain ? 0x64748b : theme.lowerTint);
      sunMat.color.setHex(isRain ? 0xe2e8f0 : theme.sunColor);
      cloudMat.color.setHex(isRain ? 0x64748b : theme.cloudColor);
      cloudMat.emissive.setHex(isRain ? 0x334155 : theme.cloudEmissive);
      cloudMat.emissiveIntensity = isRain ? 0.14 : isCanyonStyle ? 0.24 : 0.18;
      seaMat.color.setHex(isRain ? 0x475569 : theme.seaColor);
      streetBulbMat.color.setHex(isRain ? 0xfef3c7 : 0xe2e8f0);
      streetBulbMat.opacity = isRain ? 0.8 : 0.38;
      spireMat.opacity = 0.78;
      portalMat.opacity = 0.42;
      roadMat.color.setHex(isRain ? 0xcbd5e1 : theme.roadTint);
      moteMat.color.setHex(theme.moteColor);
      moteMat.opacity = 0.72;
    }
  };

  const updateAtmosphere = (dt: number, elapsedClock: number) => {
    cloudLayerA.position.x = Math.sin(elapsedClock * 0.14) * 32;
    cloudLayerB.position.x = Math.cos(elapsedClock * 0.11) * 40;
    motes.rotation.y = elapsedClock * 0.025;
    // Animate scrolling energy chevrons on stunt ramps, Evade trim slopes, and nitro boost pads!
    textures.ramp.offset.y = (textures.ramp.offset.y - dt * 0.72) % 1;
    textures.trimRamp.offset.y = (textures.trimRamp.offset.y - dt * 1.15) % 1;
    textures.boostPad.offset.y = (textures.boostPad.offset.y - dt * 1.45) % 1;
  };

  let coinFrameParity = 0;
  let coinSpinAccum = 0;
  const updateCoins = (dt: number, elapsedClock: number) => {
    coinSpinAccum += dt;
    coinFrameParity ^= 1;
    if (coinFrameParity === 0) return;
    const spin = coinSpinAccum * 3.1;
    coinSpinAccum = 0;
    const bob = elapsedClock * 3.4;
    let dirty = false;
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      if (c.collected) continue;
      c.rotY += spin;
      c.currentY = c.worldPos.y + Math.sin(bob + c.s * 0.15) * 0.28;
      coinDummy.position.set(c.worldPos.x, c.currentY, c.worldPos.z);
      coinDummy.rotation.set(0, c.rotY, 0);
      coinDummy.scale.setScalar(1);
      coinDummy.updateMatrix();
      coinInst.setMatrixAt(i, coinDummy.matrix);
      dirty = true;
    }
    if (dirty) coinInst.instanceMatrix.needsUpdate = true;
  };

  const collectCoin = (idx: number) => {
    const c = coins[idx];
    if (!c || c.collected) return;
    c.collected = true;
    coinDummy.scale.set(0, 0, 0);
    coinDummy.updateMatrix();
    coinInst.setMatrixAt(idx, coinDummy.matrix);
    coinInst.instanceMatrix.needsUpdate = true;
  };

  const resetCoins = () => {
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      c.collected = false;
      c.currentY = c.worldPos.y;
      coinDummy.position.copy(c.worldPos);
      coinDummy.rotation.set(0, c.rotY, 0);
      coinDummy.scale.setScalar(1);
      coinDummy.updateMatrix();
      coinInst.setMatrixAt(i, coinDummy.matrix);
    }
    coinInst.instanceMatrix.needsUpdate = true;
    for (const g of speedGates) {
      g.cooldown = 0;
    }
    for (const p of boostPads) {
      p.cooldown = 0;
    }
    for (const tr of trickRings) {
      tr.cooldown = 0;
      tr.mesh.scale.setScalar(1);
    }
  };

  // Pre-bake lightweight minimap polyline & bounding box ONCE on track build (zero per-frame math!)
  const minimapPoints: Array<{ x: number; z: number }> = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const miniStep = Math.max(1, Math.floor(SAMPLE_COUNT / 96));
  for (let i = 0; i < SAMPLE_COUNT; i += miniStep) {
    const p = samples[i].pos;
    minimapPoints.push({ x: p.x, z: p.z });
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const minimapBounds = { minX, maxX, minZ, maxZ };

  return {
    worldId,
    level,
    styleName,
    theme,
    group,
    samples,
    totalLength,
    halfWidth: trackHalfWidth,
    ramps,
    speedGates,
    boostPads,
    trickRings,
    coins,
    minimapPoints,
    minimapBounds,
    motes,
    sampleAtS,
    getRampHeight,
    wrapS,
    updateAtmosphere,
    updateCoins,
    setEnvironmentStyle,
    collectCoin,
    resetCoins,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
