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

export interface StuntRamp {
  id: number;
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
  const archIndex = Math.floor(rng() * TRACK_ARCHETYPES.length);
  const styleName = TRACK_ARCHETYPES[archIndex];
  const mirror = rng() > 0.5 ? -1 : 1;
  const rotOffset = rng() * Math.PI * 2;
  const pointCount = 16;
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

    rawRadii.push(THREE.MathUtils.clamp(r + (rng() - 0.5) * 14, 206, 354) * 1.55);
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

  // Generous wide road so Hyper Drift corners feel smooth & fun!
  const trackHalfWidth = isCanyonStyle ? 12.6 : 12.2;
  const deckThickness = 2.4;

  // Classic signature preview only on very first launch before first race; every race builds a fresh circuit!
  const useSignatureLv1 = level === 1 && mapSeed <= 1;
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
    ).map((p) => new THREE.Vector3(p.x * 1.55, p.y, p.z * 1.55));

  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.5);
  const totalLength = curve.getLength();

  // Compute track center so clouds/scenery/motes always frame the generated circuit nicely
  const center = new THREE.Vector3();
  for (const p of controlPoints) center.add(p);
  center.divideScalar(controlPoints.length);

  // 280 segments = silky smooth banking across the longer ~55% expanded grand circuit!
  const SAMPLE_COUNT = 280;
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

  // --- CURBS & SAFETY RAILS (overlapping 1.07x segLen eliminates corner gaps/cracks completely!) ---
  const segLen = (totalLength / SAMPLE_COUNT) * 1.07;
  const railBoxGeo = new THREE.BoxGeometry(0.76, 0.96, Math.max(4.0, segLen));
  const curbGeo = new THREE.BoxGeometry(1.06, 0.28, Math.max(3.8, segLen));
  const matPrimary = new THREE.MeshLambertMaterial({ color: theme.railPrimary });
  const matAlt = new THREE.MeshLambertMaterial({ color: theme.railAlt });
  disposables.push(railBoxGeo, curbGeo, matPrimary, matAlt);

  const railAMats: THREE.Matrix4[] = [];
  const railBMats: THREE.Matrix4[] = [];
  const curbAMats: THREE.Matrix4[] = [];
  const curbBMats: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const basisMat = new THREE.Matrix4();
  const leftAxis = new THREE.Vector3();

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const sm = samples[i];
    const isA = i % 2 === 0;
    leftAxis.copy(sm.right).negate();
    basisMat.makeBasis(leftAxis, sm.normal, sm.tangent);
    dummy.quaternion.setFromRotationMatrix(basisMat);

    if (sm.guardrailLeft) {
      dummy.position.copy(sm.pos).addScaledVector(sm.right, -(sm.halfWidth - 0.12)).addScaledVector(sm.normal, 0.48);
      dummy.updateMatrix();
      (isA ? railAMats : railBMats).push(dummy.matrix.clone());
    } else {
      dummy.position.copy(sm.pos).addScaledVector(sm.right, -(sm.halfWidth - 0.5)).addScaledVector(sm.normal, 0.1);
      dummy.updateMatrix();
      (isA ? curbAMats : curbBMats).push(dummy.matrix.clone());
    }

    if (sm.guardrailRight) {
      dummy.position.copy(sm.pos).addScaledVector(sm.right, sm.halfWidth - 0.12).addScaledVector(sm.normal, 0.48);
      dummy.updateMatrix();
      (isA ? railAMats : railBMats).push(dummy.matrix.clone());
    } else {
      dummy.position.copy(sm.pos).addScaledVector(sm.right, sm.halfWidth - 0.5).addScaledVector(sm.normal, 0.1);
      dummy.updateMatrix();
      (isA ? curbAMats : curbBMats).push(dummy.matrix.clone());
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
  addInst(railBoxGeo, matPrimary, railAMats);
  addInst(railBoxGeo, matAlt, railBMats);
  addInst(curbGeo, matPrimary, curbAMats);
  addInst(curbGeo, matAlt, curbBMats);

  // --- SUPPORT PILLARS (instanced) ---
  const pillarGeo = new THREE.CylinderGeometry(1.8, 2.6, 95, 6);
  const pillarMat = new THREE.MeshLambertMaterial({ color: theme.pillarColor, flatShading: true });
  const pillarCount = 14;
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

  // --- 3 STUNT JUMP RAMPS (seeded positions across the expanded grand circuit!) ---
  const r1Frac = useSignatureLv1 ? 0.19 : 0.18 + rng() * 0.06;
  const r2Frac = useSignatureLv1 ? 0.51 : 0.47 + rng() * 0.07;
  const r3Frac = useSignatureLv1 ? 0.81 : 0.76 + rng() * 0.08;
  const ramps: StuntRamp[] = [
    {
      id: 1,
      sStart: totalLength * r1Frac,
      sEnd: totalLength * r1Frac + 19.5,
      length: 19.5,
      height: 3.55,
      lateralCenter: 0,
      halfWidth: 6.6,
      launchSpeedY: 18.0,
    },
    {
      id: 2,
      sStart: totalLength * r2Frac,
      sEnd: totalLength * r2Frac + 21.0,
      length: 21.0,
      height: 3.9,
      lateralCenter: 0,
      halfWidth: 7.0,
      launchSpeedY: 19.6,
    },
    {
      id: 3,
      sStart: totalLength * r3Frac,
      sEnd: totalLength * r3Frac + 19.5,
      length: 19.5,
      height: 3.65,
      lateralCenter: 0,
      halfWidth: 6.8,
      launchSpeedY: 18.6,
    },
  ];

  const rampMat = new THREE.MeshLambertMaterial({
    map: textures.ramp,
    emissive: new THREE.Color(theme.rampEmissive),
    emissiveIntensity: 0.36,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const rampSideMat = new THREE.MeshLambertMaterial({
    color: theme.railPrimary,
    flatShading: true,
  });
  disposables.push(rampMat, rampSideMat);

  const tmpSample: TrackSample = {
    s: 0, u: 0, pos: new THREE.Vector3(), tangent: new THREE.Vector3(),
    right: new THREE.Vector3(), normal: new THREE.Vector3(),
    curvature: 0, bankAngle: 0, halfWidth: trackHalfWidth, guardrailLeft: true, guardrailRight: true,
  };

  const lipMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  disposables.push(lipMat);

  for (const r of ramps) {
    // Sink wedge base -0.35m below road plane so banked/crested road curves never reveal a floating air gap underneath
    const rShape = new THREE.Shape();
    rShape.moveTo(0, -0.35);
    rShape.lineTo(r.length, -0.35);
    rShape.lineTo(r.length, r.height);
    rShape.lineTo(0, 0.04);
    rShape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(rShape, { depth: r.halfWidth * 2, bevelEnabled: false });
    wedgeGeo.translate(-r.length * 0.5, 0, -r.halfWidth);
    wedgeGeo.rotateY(-Math.PI / 2);

    const midS = r.sStart + r.length * 0.5;
    sampleAtS(midS, tmpSample);
    const rampLeft = tmpSample.right.clone().negate();
    const rampBasis = new THREE.Matrix4().makeBasis(rampLeft, tmpSample.normal, tmpSample.tangent);
    const wedgeMesh = new THREE.Mesh(wedgeGeo, rampSideMat);
    wedgeMesh.position.copy(tmpSample.pos).addScaledVector(tmpSample.right, r.lateralCenter);
    wedgeMesh.quaternion.setFromRotationMatrix(rampBasis);
    wedgeMesh.castShadow = true;
    wedgeMesh.receiveShadow = true;
    group.add(wedgeMesh);

    const slopeLen = Math.hypot(r.length, r.height);
    const slopeAngle = Math.atan2(r.height, r.length);
    const deckGeo = new THREE.PlaneGeometry(r.halfWidth * 2 - 0.12, slopeLen);
    deckGeo.rotateX(-Math.PI / 2);
    const deckMesh = new THREE.Mesh(deckGeo, rampMat);
    deckMesh.position.set(0, r.height * 0.5 + 0.07, 0);
    deckMesh.rotation.x = -slopeAngle;
    wedgeMesh.add(deckMesh);

    const lipGeo = new THREE.BoxGeometry(r.halfWidth * 2, 0.28, 0.65);
    const lipMesh = new THREE.Mesh(lipGeo, lipMat);
    lipMesh.position.set(0, r.height - 0.06, r.length * 0.5 - 0.15);
    wedgeMesh.add(lipMesh);
    disposables.push(wedgeGeo, deckGeo, lipGeo);
  }

  const getRampHeight = (s: number, lateral: number) => {
    const ws = wrapS(s);
    for (const r of ramps) {
      if (ws >= r.sStart && ws <= r.sEnd && Math.abs(lateral - r.lateralCenter) <= r.halfWidth + 0.65) {
        const t = (ws - r.sStart) / r.length;
        return { height: t * r.height, onRamp: true, ramp: r, t };
      }
    }
    return { height: 0, onRamp: false, ramp: null, t: 0 };
  };

  // --- GRADIENT SKY DOME ---
  const skyGeo = new THREE.SphereGeometry(1620, 20, 12);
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
  const sunGeo = new THREE.IcosahedronGeometry(theme.sunRadius, 1);
  const sunMat = new THREE.MeshBasicMaterial({ color: theme.sunColor });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.position.set(isCanyonStyle ? -240 : 290, isCanyonStyle ? 86 : 185, -480);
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
  for (let i = 0; i < 38; i++) {
    const angle = (i / 38) * Math.PI * 2 + rng() * 0.15;
    const radius = 240 + ((i * 113) % 480);
    let y = i % 3 === 0 ? -24 - ((i * 17) % 36) : 64 + ((i * 23) % 72);
    const bx = Math.cos(angle) * radius + center.x;
    const bz = Math.sin(angle) * radius + center.z;
    const nearCheck = minTrackDistSqXZ(bx, bz);
    if (nearCheck.distSq < 58 * 58) {
      y = y < 25 ? Math.min(y, nearCheck.nearestY - 38) : Math.max(y, nearCheck.nearestY + 46);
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
  const islandCount = 10;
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
  const minIslandDistSq = (trackHalfWidth + 46) * (trackHalfWidth + 46);

  for (let idx = 0; idx < islandCount; idx++) {
    const ang = (idx / islandCount) * Math.PI * 2 + rng() * 0.3;
    const isInner = idx >= 7;
    let dist = isInner ? 60 + rng() * 35 : 590 + rng() * 110;
    let x = center.x + Math.cos(ang) * dist;
    let z = center.z + Math.sin(ang) * dist;
    let check = minTrackDistSqXZ(x, z);
    // Push outward safely if any candidate island gets too close to road geometry
    if (check.distSq < minIslandDistSq && !isInner) {
      dist += 140;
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
  const minMonoDistSq = (trackHalfWidth + 68) * (trackHalfWidth + 68);
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.18;
    const dist = 660 + (i % 3) * 95;
    const mx = center.x + Math.cos(ang) * dist;
    const mz = center.z + Math.sin(ang) * dist;
    if (minTrackDistSqXZ(mx, mz).distSq < minMonoDistSq) continue;
    const scaleH = 0.65 + ((i * 7) % 5) * 0.24;
    dummy.position.set(mx, -26 + scaleH * 16, mz);
    dummy.rotation.set(0, i * 0.6, 0);
    dummy.scale.set(1 + (i % 2) * 0.45, scaleH, 1 + ((i + 1) % 2) * 0.35);
    dummy.updateMatrix();
    monolithMats.push(dummy.matrix.clone());
  }
  addInst(spireMonolithGeo, spireMonolithMat, monolithMats);

  // --- LOWER CLOUD / CANYON / SEA FLOOR ---
  const seaGeo = new THREE.CircleGeometry(920, 22);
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

  // --- INSTANCED SPINNING GOLD TRACK COINS (1 draw call instead of 45!) ---
  const coins: TrackCoin[] = [];
  const coinGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.28, 10);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
  });
  disposables.push(coinGeo, coinMat);

  const coinGroups: Array<{ startFrac: number; count: number; spacing: number; lat: number; airArc?: boolean }> = [
    { startFrac: 0.04, count: 5, spacing: 11, lat: 0 },
    { startFrac: 0.11, count: 5, spacing: 12, lat: isCanyonStyle ? -3.0 : 3.2 },
    { startFrac: r1Frac + 0.002, count: 5, spacing: 9.5, lat: 0, airArc: true },
    { startFrac: 0.27, count: 5, spacing: 12, lat: isCanyonStyle ? 2.8 : -3.0 },
    { startFrac: 0.35, count: 5, spacing: 12, lat: 2.4 },
    { startFrac: 0.43, count: 5, spacing: 12, lat: -2.2 },
    { startFrac: r2Frac + 0.002, count: 5, spacing: 9.8, lat: 0, airArc: true },
    { startFrac: 0.60, count: 5, spacing: 12, lat: 2.8 },
    { startFrac: 0.68, count: 5, spacing: 12, lat: -2.6 },
    { startFrac: r3Frac + 0.002, count: 5, spacing: 9.5, lat: 0, airArc: true },
    { startFrac: 0.88, count: 5, spacing: 11.5, lat: 2.4 },
    { startFrac: 0.94, count: 5, spacing: 11, lat: 0 },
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

  // --- NEON CHEVRON SPEED GATE ARCHES ---
  const speedGates: SpeedGate[] = [];
  const gateFractions = [0.10, 0.27, 0.43, 0.60, 0.76, 0.90];
  const gatePillarGeo = new THREE.BoxGeometry(0.7, 9.2, 0.9);
  const gateArchGeo = new THREE.TorusGeometry(trackHalfWidth * 0.92, 0.38, 5, 16, Math.PI);
  const gateStripGeo = new THREE.PlaneGeometry(trackHalfWidth * 1.68, 2.2);
  gateStripGeo.rotateX(-Math.PI / 2);
  const gatePillarMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const gateStripMat = new THREE.MeshBasicMaterial({
    color: theme.gateColor,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(gatePillarGeo, gateArchGeo, gateStripGeo, gatePillarMat, gateStripMat);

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
      opacity: 0.92,
    });
    disposables.push(ringMat);

    const lp = new THREE.Mesh(gatePillarGeo, gatePillarMat);
    lp.position.set(-(trackHalfWidth - 0.15), 4.4, 0);
    const rp = new THREE.Mesh(gatePillarGeo, gatePillarMat);
    rp.position.set(trackHalfWidth - 0.15, 4.4, 0);
    const arch = new THREE.Mesh(gateArchGeo, ringMat);
    arch.position.set(0, 4.2, 0);
    const strip = new THREE.Mesh(gateStripGeo, gateStripMat);
    strip.position.set(0, 0.12, 0);

    gateGroup.add(lp, rp, arch, strip);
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

  // --- NITRO FLOOR BOOST PADS (4 glowing turbo strips placed on track!) ---
  const boostPads: BoostPad[] = [];
  const padGeo = new THREE.PlaneGeometry(5.6, 7.2);
  padGeo.rotateX(-Math.PI / 2);
  disposables.push(padGeo);
  const padSpecs = [
    { frac: 0.14 + rng() * 0.03, lat: (rng() > 0.5 ? 1 : -1) * 4.4 },
    { frac: 0.37 + rng() * 0.03, lat: (rng() > 0.5 ? 1 : -1) * 4.2 },
    { frac: 0.64 + rng() * 0.03, lat: 0 },
    { frac: 0.86 + rng() * 0.03, lat: (rng() > 0.5 ? 1 : -1) * 4.4 },
  ];
  padSpecs.forEach((ps, idx) => {
    const padS = wrapS(ps.frac * totalLength);
    sampleAtS(padS, tmpSample);
    const pLeft = tmpSample.right.clone().negate();
    const pBasis = new THREE.Matrix4().makeBasis(pLeft, tmpSample.normal, tmpSample.tangent);
    const padMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    disposables.push(padMat);
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position
      .copy(tmpSample.pos)
      .addScaledVector(tmpSample.right, ps.lat)
      .addScaledVector(tmpSample.normal, 0.09);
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

  // --- FLOATING GOLDEN AIR TRICK RINGS (hovering above jump ramp trajectories!) ---
  const trickRings: TrickRing[] = [];
  const trickRingGeo = new THREE.TorusGeometry(4.2, 0.34, 8, 22);
  disposables.push(trickRingGeo);
  ramps.forEach((r, idx) => {
    const ringS = wrapS(r.sEnd + 16.5);
    sampleAtS(ringS, tmpSample);
    const heightOff = 7.4 + (idx % 2) * 1.1;
    const pLeft = tmpSample.right.clone().negate();
    const pBasis = new THREE.Matrix4().makeBasis(pLeft, tmpSample.normal, tmpSample.tangent);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.94,
    });
    disposables.push(ringMat);
    const rMesh = new THREE.Mesh(trickRingGeo, ringMat);
    const wp = tmpSample.pos
      .clone()
      .addScaledVector(tmpSample.right, r.lateralCenter)
      .addScaledVector(tmpSample.normal, heightOff);
    rMesh.position.copy(wp);
    rMesh.quaternion.setFromRotationMatrix(pBasis);
    group.add(rMesh);
    trickRings.push({
      id: idx + 1,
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
  const moteCount = 120;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const angle = rng() * Math.PI * 2;
    const rad = 25 + rng() * 270;
    motePositions[i * 3 + 0] = Math.cos(angle) * rad + center.x;
    motePositions[i * 3 + 1] = 10 + rng() * 64;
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

  // --- GLOWING FLOATING SKY PORTAL RINGS (instanced: 1 draw call!) ---
  const portalGeo = new THREE.TorusGeometry(trackHalfWidth * 1.18, 0.28, 5, 22, Math.PI * 1.18);
  const portalMat = new THREE.MeshBasicMaterial({
    color: theme.gateColor,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(portalGeo, portalMat);
  const portalMats: THREE.Matrix4[] = [];
  for (let i = 14; i < SAMPLE_COUNT; i += 28) {
    const sm = samples[i];
    const pLeft = sm.right.clone().negate();
    const pBasis = new THREE.Matrix4().makeBasis(pLeft, sm.normal, sm.tangent);
    dummy.position.copy(sm.pos).addScaledVector(sm.normal, 1.5);
    dummy.quaternion.setFromRotationMatrix(pBasis);
    dummy.rotateZ(-0.09 * Math.PI);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    portalMats.push(dummy.matrix.clone());
  }
  addInst(portalGeo, portalMat, portalMats);

  // --- GLOWING ROAD-EDGE CHEVRON PYLONS (instanced: 1 draw call!) ---
  const spireGeo = new THREE.OctahedronGeometry(0.45, 0);
  const spireMat = new THREE.MeshBasicMaterial({
    color: theme.beaconColor,
    transparent: true,
    opacity: 0.78,
  });
  disposables.push(spireGeo, spireMat);
  const spireMats: THREE.Matrix4[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 10) {
    const sm = samples[i];
    for (const side of [-1, 1]) {
      dummy.position
        .copy(sm.pos)
        .addScaledVector(sm.right, side * (sm.halfWidth + 2.4))
        .addScaledVector(sm.normal, 5.2 + ((i / 10) % 2) * 1.4);
      dummy.rotation.set(0, i * 0.25, 0);
      dummy.scale.set(0.75, 1.65, 0.75);
      dummy.updateMatrix();
      spireMats.push(dummy.matrix.clone());
    }
  }
  addInst(spireGeo, spireMat, spireMats);

  // --- INSTANCED ROADSIDE STREETLIGHTS (2 draw calls total, warm glow in sunset/night!) ---
  const streetPoleGeo = new THREE.CylinderGeometry(0.14, 0.22, 8.2, 5);
  const streetBulbGeo = new THREE.BoxGeometry(1.4, 0.28, 0.55);
  const streetPoleMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const streetBulbMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.45,
  });
  disposables.push(streetPoleGeo, streetBulbGeo, streetPoleMat, streetBulbMat);
  const streetPoleMats: THREE.Matrix4[] = [];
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
      .addScaledVector(sm.right, side * (sm.halfWidth + 0.55))
      .addScaledVector(sm.normal, 8.05);
    dummy.updateMatrix();
    streetBulbMats.push(dummy.matrix.clone());
  }
  addInst(streetPoleGeo, streetPoleMat, streetPoleMats);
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

  const updateAtmosphere = (_dt: number, elapsedClock: number) => {
    cloudLayerA.position.x = Math.sin(elapsedClock * 0.14) * 32;
    cloudLayerB.position.x = Math.cos(elapsedClock * 0.11) * 40;
    motes.rotation.y = elapsedClock * 0.025;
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
