import * as THREE from 'three';
import type { WinEffectSpec } from './cosmetics';

interface SmokeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
}

interface ShockRing {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  maxScale: number;
  riseSpeed: number;
}

export class EffectsPool {
  public readonly group = new THREE.Group();

  // Tire skid marks (InstancedMesh ring buffer of flat dark quads — batched 1 upload/frame)
  private readonly maxSkids = 340;
  private skidMesh: THREE.InstancedMesh;
  private skidCursor = 0;
  private skidsDirty = false;

  // Smoke & spark particles (InstancedMesh of low-poly icosahedrons)
  private readonly maxParticles = 280;
  private particleMesh: THREE.InstancedMesh;
  private particles: SmokeParticle[] = [];
  private particleCursor = 0;
  private particleColorsDirty = false;

  // Shockwave rings pool for tricks, glitches & tilted victory halo effects
  private readonly maxRings = 24;
  private rings: ShockRing[] = [];
  private ringCursor = 0;
  private ringGeo: THREE.TorusGeometry;

  private readonly dummy = new THREE.Object3D();
  private readonly basisMat = new THREE.Matrix4();
  private readonly _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly _right = new THREE.Vector3();
  private readonly _forward = new THREE.Vector3();
  private readonly _up = new THREE.Vector3();
  private readonly _colorWhite = new THREE.Color(0xf8fafc);
  private readonly _colorBlue = new THREE.Color(0x38bdf8);
  private readonly _colorOrange = new THREE.Color(0xf97316);
  private readonly _colorYellow = new THREE.Color(0xfde047);
  private readonly _colorPurple = new THREE.Color(0xc084fc);
  private readonly _colorPink = new THREE.Color(0xf472b6);
  private readonly _colorEmerald = new THREE.Color(0x4ade80);
  private readonly _colorCache = new Map<number, THREE.Color>();

  private skidGeo: THREE.PlaneGeometry;
  private skidMat: THREE.MeshBasicMaterial;
  private particleGeo: THREE.IcosahedronGeometry;
  private particleMat: THREE.MeshBasicMaterial;

  constructor() {
    // Pre-cache all common burst/ability/glitch colors so zero allocations happen mid-race
    const preCacheHexes = [
      0xfacc15, 0x38bdf8, 0x22d3ee, 0x67e8f9, 0xc084fc, 0xf472b6,
      0xf97316, 0xfb923c, 0xfbbf24, 0x4ade80, 0x2dd4bf, 0xfb7185,
      0xf59e0b, 0xfde047, 0xff2442, 0xe11d48, 0x7c3aed, 0x06b6d4,
      0x84cc16, 0xff6b1a,
    ];
    for (const hex of preCacheHexes) {
      this._colorCache.set(hex, new THREE.Color(hex));
    }

    // 1. Skid marks
    this.skidGeo = new THREE.PlaneGeometry(0.42, 1.45);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.skidMesh = new THREE.InstancedMesh(this.skidGeo, this.skidMat, this.maxSkids);
    this.skidMesh.frustumCulled = false;
    this.skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < this.maxSkids; i++) {
      this.skidMesh.setMatrixAt(i, this._zeroMat);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.skidMesh);

    // 2. Smoke & sparks (MeshBasicMaterial avoids full PBR lighting on every transparent puff pixel!)
    this.particleGeo = new THREE.IcosahedronGeometry(0.42, 0);
    this.particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(this.particleGeo, this.particleMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < this.maxParticles; i++) {
      this.particleMesh.setMatrixAt(i, this._zeroMat);
      this.particleMesh.setColorAt(i, this._colorWhite);
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.6,
        size: 1,
        color: this._colorWhite,
      });
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.group.add(this.particleMesh);

    // 3. Expanding shockwave rings
    this.ringGeo = new THREE.TorusGeometry(1.1, 0.14, 5, 16);
    this.ringGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < this.maxRings; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.rings.push({ active: false, mesh, mat, age: 0, life: 0.5, maxScale: 6, riseSpeed: 1.4 });
    }
  }

  public addSkid(
    posX: number,
    posY: number,
    posZ: number,
    forwardX: number,
    forwardY: number,
    forwardZ: number,
    normalX: number,
    normalY: number,
    normalZ: number,
  ): void {
    this._forward.set(forwardX, forwardY, forwardZ).normalize();
    this._up.set(normalX, normalY, normalZ).normalize();
    this._right.crossVectors(this._up, this._forward).normalize();
    this._forward.crossVectors(this._right, this._up).normalize();

    this.basisMat.makeBasis(this._right, this._up, this._forward);
    this.dummy.position.set(posX + normalX * 0.055, posY + normalY * 0.055, posZ + normalZ * 0.055);
    this.dummy.quaternion.setFromRotationMatrix(this.basisMat);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();

    this.skidMesh.setMatrixAt(this.skidCursor, this.dummy.matrix);
    this.skidsDirty = true;
    this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
  }

  public getActiveCounts(): { particles: number; rings: number } {
    let particles = 0;
    for (let i = 0; i < this.maxParticles; i++) {
      if (this.particles[i].active) particles++;
    }
    let rings = 0;
    for (let i = 0; i < this.maxRings; i++) {
      if (this.rings[i].active) rings++;
    }
    return { particles, rings };
  }

  public spawnSmoke(
    x: number,
    y: number,
    z: number,
    intensity = 1,
    tint: 'white' | 'blue' | 'orange' | 'purple' | 'gold' | 'pink' | 'emerald' | 'spray' = 'white',
  ): void {
    const idx = this.particleCursor;
    const p = this.particles[idx];
    this.particleCursor = (idx + 1) % this.maxParticles;

    p.active = true;
    p.x = x + (Math.random() - 0.5) * 0.35;
    p.y = y + 0.12;
    p.z = z + (Math.random() - 0.5) * 0.35;
    p.vx = (Math.random() - 0.5) * (tint === 'spray' ? 3.2 : 2.4);
    p.vy = (tint === 'spray' ? 2.4 : 1.6) + Math.random() * 2.2;
    p.vz = (Math.random() - 0.5) * (tint === 'spray' ? 3.2 : 2.4);
    p.age = 0;
    p.life = (tint === 'spray' ? 0.32 : 0.42) + Math.random() * 0.25;
    p.size = (tint === 'spray' ? 0.48 : 0.65 + Math.random() * 0.55) * Math.min(1.4, intensity);
    p.color =
      tint === 'blue' || tint === 'spray'
        ? this._colorBlue
        : tint === 'orange'
          ? this._colorOrange
          : tint === 'purple'
            ? this._colorPurple
            : tint === 'gold'
              ? this._colorYellow
              : tint === 'pink'
                ? this._colorPink
                : tint === 'emerald'
                  ? this._colorEmerald
                  : this._colorWhite;
    this.particleMesh.setColorAt(idx, p.color);
    this.particleColorsDirty = true;
  }

  public spawnBurst(x: number, y: number, z: number, count: number, colorHex?: number): void {
    let customColor: THREE.Color | null = null;
    if (colorHex !== undefined) {
      customColor = this._colorCache.get(colorHex) ?? null;
      if (!customColor) {
        customColor = new THREE.Color(colorHex);
        this._colorCache.set(colorHex, customColor);
      }
    }
    for (let i = 0; i < count; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (idx + 1) % this.maxParticles;

      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 9;
      p.active = true;
      p.x = x;
      p.y = y + 0.6;
      p.z = z;
      p.vx = Math.cos(ang) * spd;
      p.vy = 3.5 + Math.random() * 7.5;
      p.vz = Math.sin(ang) * spd;
      p.age = 0;
      p.life = 0.46 + Math.random() * 0.4;
      p.size = 0.58 + Math.random() * 0.6;
      p.color = customColor ?? (i % 3 === 0 ? this._colorOrange : i % 3 === 1 ? this._colorYellow : this._colorBlue);
      this.particleMesh.setColorAt(idx, p.color);
    }
    if (count > 0) this.particleColorsDirty = true;
  }

  public spawnRing(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    maxScale = 6.8,
    tiltX = 0,
    tiltZ = 0,
    life = 0.48,
    riseSpeed = 1.4,
  ): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.maxRings;
    r.active = true;
    r.age = 0;
    r.life = life;
    r.maxScale = maxScale;
    r.riseSpeed = riseSpeed;
    r.mat.color.setHex(colorHex);
    r.mat.opacity = 0.94;
    r.mesh.position.set(x, y + 0.55, z);
    r.mesh.rotation.set(tiltX, 0, tiltZ);
    r.mesh.scale.setScalar(0.5);
    r.mesh.visible = true;
  }

  public spawnWinEffect(x: number, y: number, z: number, spec: WinEffectSpec): void {
    const colors = spec.colors.length > 0 ? spec.colors : [0xfde047, 0x38bdf8, 0xe879f9];
    // 1. Expanding horizontal championship shockwaves
    for (let i = 0; i < spec.ringCount; i++) {
      const hex = colors[i % colors.length];
      this.spawnRing(x, y + i * 0.72, z, hex, 7.6 + i * 2.2, 0, 0, 0.92 + i * 0.16, 2.2);
    }
    // 2. Dramatic tilted 3D plasma halo rings criss-crossing the car
    const haloCount = spec.rarity === 'celestial' ? 3 : spec.rarity === 'mythic' ? 2 : 1;
    for (let h = 0; h < haloCount; h++) {
      const hex = colors[(h + 1) % colors.length];
      const tiltX = (h % 2 === 0 ? 1 : -1) * (0.58 + h * 0.18);
      const tiltZ = (h % 2 === 0 ? -1 : 1) * 0.44;
      this.spawnRing(x, y + 1.4, z, hex, 6.2 + h * 1.4, tiltX, tiltZ, 1.05, 1.8);
    }
    // 3. Central star fountain + twin flanking firework bursts!
    const perColor = Math.max(7, Math.floor(spec.burstCount / colors.length));
    for (let i = 0; i < colors.length; i++) {
      const angle = (i / Math.max(1, colors.length)) * Math.PI * 2;
      const fxX = x + Math.cos(angle) * 2.6;
      const fxZ = z + Math.sin(angle) * 2.6;
      this.spawnBurst(fxX, y + 1.2 + i * 0.45, fxZ, perColor, colors[i]);
    }
  }

  public update(dt: number): void {
    if (this.skidsDirty) {
      this.skidMesh.instanceMatrix.needsUpdate = true;
      this.skidsDirty = false;
    }

    let anyChanged = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.particleMesh.setMatrixAt(i, this._zeroMat);
        continue;
      }

      const t = p.age / p.life;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const drag = 1 - 1.8 * dt;
      p.vx *= drag;
      p.vz *= drag;

      const scaleCurve = t < 0.28 ? 0.5 + (t / 0.28) * 1.15 : 1.65 * (1 - (t - 0.28) / 0.72);
      const s = Math.max(0.01, p.size * scaleCurve);

      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.age * 2.5, p.age * 1.8, 0);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
    }

    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.particleColorsDirty && this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
      this.particleColorsDirty = false;
    }

    for (let i = 0; i < this.maxRings; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.life;
      const easeOut = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(0.5 + easeOut * r.maxScale);
      r.mat.opacity = 0.94 * (1 - t);
      r.mesh.position.y += dt * r.riseSpeed;
      if (r.mesh.rotation.x !== 0 || r.mesh.rotation.z !== 0) {
        r.mesh.rotation.y += dt * 1.6;
      }
    }
  }

  public reset(): void {
    for (let i = 0; i < this.maxSkids; i++) {
      this.skidMesh.setMatrixAt(i, this._zeroMat);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidCursor = 0;

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles[i].active = false;
      this.particleMesh.setMatrixAt(i, this._zeroMat);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.particleCursor = 0;
    this.particleColorsDirty = false;

    for (let i = 0; i < this.maxRings; i++) {
      this.rings[i].active = false;
      this.rings[i].mesh.visible = false;
    }
    this.ringCursor = 0;
  }

  public dispose(): void {
    this.skidGeo.dispose();
    this.skidMat.dispose();
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.ringGeo.dispose();
    for (const r of this.rings) {
      r.mat.dispose();
    }
  }
}
