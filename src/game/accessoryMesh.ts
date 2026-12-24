import * as THREE from 'three';
import type { AccessorySpec } from './cosmetics';

export interface BuiltAccessoryRig {
  group: THREE.Group;
  orbiters: THREE.Object3D[];
  pulsers: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Lightweight, zero-shadow procedural 3D accessory & aura builder.
 * Uses MeshBasicMaterial / MeshLambertMaterial for silky 120 FPS on iPad & phones.
 */
export function buildAccessoryRig(spec: AccessorySpec, roofY: number): BuiltAccessoryRig {
  const group = new THREE.Group();
  const orbiters: THREE.Object3D[] = [];
  const pulsers: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const primaryMat = new THREE.MeshLambertMaterial({
    color: spec.primaryColor,
    emissive: spec.primaryColor,
    emissiveIntensity:
      spec.rarity === 'celestial'
        ? 0.95
        : spec.rarity === 'mythic'
          ? 0.72
          : spec.rarity === 'plasma'
            ? 0.54
            : spec.rarity === 'turbo'
              ? 0.34
              : 0.2,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: spec.primaryColor,
    transparent: true,
    opacity: spec.slot === 'aura' ? 0.76 : 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const secMat = new THREE.MeshBasicMaterial({
    color: spec.secondaryColor,
    transparent: true,
    opacity: spec.slot === 'aura' ? 0.86 : 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(primaryMat, glowMat, secMat);

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => {
    disposables.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;
    group.add(m);
    return m;
  };

  switch (spec.shape) {
    case 'fin': {
      const m = add(new THREE.BoxGeometry(0.12, 0.56, 1.15), primaryMat, 0, roofY + 0.28, -0.35);
      m.rotation.x = -0.18;
      add(new THREE.BoxGeometry(0.14, 0.08, 1.18), glowMat, 0, roofY + 0.58, -0.38);
      break;
    }
    case 'scoop': {
      add(new THREE.BoxGeometry(0.76, 0.28, 0.86), primaryMat, 0, roofY + 0.14, 0.05);
      add(new THREE.BoxGeometry(0.62, 0.16, 0.12), secMat, 0, roofY + 0.15, 0.46);
      break;
    }
    case 'siren': {
      add(new THREE.BoxGeometry(1.16, 0.14, 0.34), primaryMat, 0, roofY + 0.08, 0.08);
      const l = add(new THREE.BoxGeometry(0.46, 0.16, 0.36), glowMat, -0.34, roofY + 0.16, 0.08);
      const r = add(new THREE.BoxGeometry(0.46, 0.16, 0.36), secMat, 0.34, roofY + 0.16, 0.08);
      pulsers.push(l, r);
      break;
    }
    case 'rack': {
      add(new THREE.BoxGeometry(1.26, 0.08, 1.24), primaryMat, 0, roofY + 0.12, -0.1);
      add(new THREE.BoxGeometry(0.54, 0.24, 0.62), secMat, -0.26, roofY + 0.26, -0.16);
      add(new THREE.BoxGeometry(0.38, 0.2, 0.46), glowMat, 0.3, roofY + 0.24, 0.04);
      break;
    }
    case 'horns': {
      const hL = add(new THREE.ConeGeometry(0.15, 0.72, 6), primaryMat, -0.52, roofY + 0.32, 0.18);
      hL.rotation.set(0.36, 0, 0.44);
      const hR = add(new THREE.ConeGeometry(0.15, 0.72, 6), primaryMat, 0.52, roofY + 0.32, 0.18);
      hR.rotation.set(0.36, 0, -0.44);
      const tL = add(new THREE.ConeGeometry(0.08, 0.28, 6), secMat, -0.7, roofY + 0.6, 0.28);
      tL.rotation.set(0.36, 0, 0.44);
      const tR = add(new THREE.ConeGeometry(0.08, 0.28, 6), secMat, 0.7, roofY + 0.6, 0.28);
      tR.rotation.set(0.36, 0, -0.44);
      break;
    }
    case 'crown': {
      const base = new THREE.Group();
      base.position.set(0, roofY + 0.46, -0.05);
      group.add(base);
      const ringGeo = new THREE.TorusGeometry(0.46, 0.075, 6, 16);
      ringGeo.rotateX(Math.PI / 2);
      disposables.push(ringGeo);
      base.add(new THREE.Mesh(ringGeo, glowMat));
      const spikeGeo = new THREE.ConeGeometry(0.11, 0.38, 5);
      disposables.push(spikeGeo);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const s = new THREE.Mesh(spikeGeo, i % 2 === 0 ? glowMat : secMat);
        s.position.set(Math.cos(a) * 0.46, 0.22, Math.sin(a) * 0.46);
        base.add(s);
      }
      orbiters.push(base);
      pulsers.push(base);
      break;
    }
    case 'halo': {
      const ringGeo = new THREE.TorusGeometry(0.68, 0.065, 6, 20);
      ringGeo.rotateX(Math.PI / 2);
      const ring = add(ringGeo, glowMat, 0, roofY + 0.56, -0.06);
      const innerGeo = new THREE.TorusGeometry(0.44, 0.035, 6, 16);
      innerGeo.rotateX(Math.PI / 2);
      const inner = add(innerGeo, secMat, 0, roofY + 0.62, -0.06);
      orbiters.push(ring, inner);
      pulsers.push(ring);
      break;
    }
    case 'crystal': {
      const pivot = new THREE.Group();
      pivot.position.set(0, roofY + 0.58, -0.08);
      group.add(pivot);
      const cGeo = new THREE.OctahedronGeometry(0.32, 0);
      disposables.push(cGeo);
      const main = new THREE.Mesh(cGeo, glowMat);
      main.scale.set(0.75, 1.45, 0.75);
      pivot.add(main);
      const shardGeo = new THREE.OctahedronGeometry(0.14, 0);
      disposables.push(shardGeo);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const sh = new THREE.Mesh(shardGeo, secMat);
        sh.position.set(Math.cos(a) * 0.56, -0.06, Math.sin(a) * 0.56);
        pivot.add(sh);
      }
      orbiters.push(pivot);
      pulsers.push(pivot);
      break;
    }
    case 'radar': {
      add(new THREE.CylinderGeometry(0.08, 0.1, 0.34, 6), primaryMat, 0, roofY + 0.18, -0.1);
      const dish = add(new THREE.TorusGeometry(0.36, 0.06, 6, 12, Math.PI * 1.4), secMat, 0, roofY + 0.42, -0.1);
      dish.rotation.x = 0.5;
      orbiters.push(dish);
      break;
    }
    case 'antlers': {
      for (const side of [-1, 1]) {
        const stem = add(new THREE.BoxGeometry(0.08, 0.68, 0.08), primaryMat, side * 0.44, roofY + 0.34, -0.04);
        stem.rotation.z = side * -0.35;
        const fork = add(new THREE.BoxGeometry(0.07, 0.42, 0.07), secMat, side * 0.66, roofY + 0.56, 0.08);
        fork.rotation.set(0.35, 0, side * -0.65);
      }
      break;
    }
    case 'helmet': {
      add(new THREE.SphereGeometry(0.32, 10, 8), primaryMat, 0, roofY + 0.28, -0.05);
      add(new THREE.BoxGeometry(0.46, 0.16, 0.18), secMat, 0, roofY + 0.32, 0.22);
      break;
    }
    case 'matrix-rig': {
      const rig = new THREE.Group();
      rig.position.set(0, roofY + 0.62, -0.06);
      group.add(rig);
      const cubeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.56, 0.56, 0.56));
      const innerGeo = new THREE.OctahedronGeometry(0.24, 0);
      const lineMat = new THREE.LineBasicMaterial({ color: spec.primaryColor });
      disposables.push(cubeGeo, innerGeo, lineMat);
      rig.add(new THREE.LineSegments(cubeGeo, lineMat));
      rig.add(new THREE.Mesh(innerGeo, secMat));
      orbiters.push(rig);
      pulsers.push(rig);
      break;
    }
    case 'gt-wing': {
      add(new THREE.BoxGeometry(0.1, 0.58, 0.34), primaryMat, -0.74, 1.32, -2.02);
      add(new THREE.BoxGeometry(0.1, 0.58, 0.34), primaryMat, 0.74, 1.32, -2.02);
      add(new THREE.BoxGeometry(2.68, 0.1, 0.52), primaryMat, 0, 1.62, -2.1);
      add(new THREE.BoxGeometry(2.72, 0.05, 0.1), secMat, 0, 1.66, -2.32);
      break;
    }
    case 'dual-wing': {
      add(new THREE.BoxGeometry(0.1, 0.78, 0.36), primaryMat, -0.78, 1.42, -2.06);
      add(new THREE.BoxGeometry(0.1, 0.78, 0.36), primaryMat, 0.78, 1.42, -2.06);
      add(new THREE.BoxGeometry(2.64, 0.09, 0.44), primaryMat, 0, 1.46, -2.1);
      add(new THREE.BoxGeometry(2.82, 0.08, 0.38), glowMat, 0, 1.82, -2.16);
      break;
    }
    case 'jet-pods': {
      for (const side of [-1, 1]) {
        const pod = add(new THREE.CylinderGeometry(0.24, 0.3, 1.15, 8), primaryMat, side * 0.88, 1.12, -2.04);
        pod.rotation.x = Math.PI / 2;
        const nozzle = add(new THREE.TorusGeometry(0.22, 0.05, 6, 12), secMat, side * 0.88, 1.12, -2.6);
        pulsers.push(nozzle);
      }
      break;
    }
    case 'katana-wing': {
      for (const side of [-1, 1]) {
        const blade = add(new THREE.BoxGeometry(1.72, 0.08, 0.34), glowMat, side * 1.12, 1.56, -2.06);
        blade.rotation.z = side * 0.24;
        blade.rotation.y = side * -0.18;
      }
      add(new THREE.BoxGeometry(0.24, 0.7, 0.36), primaryMat, 0, 1.24, -1.96);
      break;
    }
    case 'blade-fin': {
      add(new THREE.BoxGeometry(2.44, 0.14, 0.32), primaryMat, 0, 1.38, -2.14);
      add(new THREE.BoxGeometry(2.5, 0.05, 0.1), secMat, 0, 1.46, -2.26);
      break;
    }
    case 'plasma-tail': {
      for (let i = 0; i < 3; i++) {
        const rib = add(new THREE.BoxGeometry(2.2 - i * 0.42, 0.07, 0.2), i % 2 === 0 ? glowMat : secMat, 0, 1.34 + i * 0.22, -2.28 - i * 0.14);
        pulsers.push(rib);
      }
      break;
    }
    case 'angel-wings': {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const feather = add(
            new THREE.BoxGeometry(1.48 - k * 0.24, 0.08, 0.38),
            k === 0 ? glowMat : secMat,
            side * (1.16 + k * 0.12),
            1.44 + k * 0.22,
            -1.92 - k * 0.14,
          );
          feather.rotation.z = side * (0.28 + k * 0.14);
          feather.rotation.y = side * -0.22;
        }
      }
      break;
    }
    case 'demon-wings': {
      for (const side of [-1, 1]) {
        const main = add(new THREE.BoxGeometry(1.65, 0.1, 0.48), primaryMat, side * 1.22, 1.56, -1.96);
        main.rotation.z = side * 0.42;
        const spike = add(new THREE.ConeGeometry(0.16, 0.85, 5), secMat, side * 1.88, 2.02, -2.02);
        spike.rotation.z = side * -0.48;
      }
      break;
    }
    case 'star-ring': {
      const holder = new THREE.Group();
      holder.position.set(0, 1.38, -2.26);
      group.add(holder);
      const rGeo = new THREE.TorusGeometry(0.86, 0.08, 6, 20);
      const r2Geo = new THREE.TorusGeometry(0.62, 0.04, 6, 16);
      disposables.push(rGeo, r2Geo);
      holder.add(new THREE.Mesh(rGeo, glowMat));
      const inner = new THREE.Mesh(r2Geo, secMat);
      inner.rotation.y = 0.5;
      holder.add(inner);
      orbiters.push(holder);
      pulsers.push(holder);
      break;
    }
    case 'turbine': {
      const hub = new THREE.Group();
      hub.position.set(0, 1.36, -2.14);
      group.add(hub);
      const ringGeo = new THREE.TorusGeometry(0.46, 0.07, 6, 14);
      const bladeGeo = new THREE.BoxGeometry(0.84, 0.12, 0.06);
      disposables.push(ringGeo, bladeGeo);
      hub.add(new THREE.Mesh(ringGeo, primaryMat));
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(bladeGeo, secMat);
        b.rotation.z = (i * Math.PI) / 3;
        hub.add(b);
      }
      orbiters.push(hub);
      break;
    }
    case 'ring-orbit': {
      const g = new THREE.Group();
      g.position.set(0, 0.24, 0);
      group.add(g);
      const ringGeo = new THREE.TorusGeometry(2.75, 0.065, 5, 28);
      ringGeo.rotateX(Math.PI / 2);
      disposables.push(ringGeo);
      g.add(new THREE.Mesh(ringGeo, glowMat));
      orbiters.push(g);
      pulsers.push(g);
      break;
    }
    case 'star-orbit': {
      const g = new THREE.Group();
      g.position.set(0, 0.96, 0);
      group.add(g);
      const sGeo = new THREE.OctahedronGeometry(0.24, 0);
      disposables.push(sGeo);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const star = new THREE.Mesh(sGeo, i % 2 === 0 ? glowMat : secMat);
        star.position.set(Math.cos(a) * 2.65, Math.sin(a * 2) * 0.28, Math.sin(a) * 2.65);
        g.add(star);
      }
      orbiters.push(g);
      break;
    }
    case 'helix': {
      const g = new THREE.Group();
      g.position.set(0, 0.95, 0);
      group.add(g);
      const r1Geo = new THREE.TorusGeometry(2.52, 0.055, 5, 24);
      r1Geo.rotateX(Math.PI / 2 + 0.34);
      const r2Geo = new THREE.TorusGeometry(2.52, 0.055, 5, 24);
      r2Geo.rotateX(Math.PI / 2 - 0.34);
      disposables.push(r1Geo, r2Geo);
      g.add(new THREE.Mesh(r1Geo, glowMat));
      g.add(new THREE.Mesh(r2Geo, secMat));
      orbiters.push(g);
      break;
    }
    case 'shield-dome': {
      const ringGeo = new THREE.TorusGeometry(2.8, 0.06, 5, 24);
      ringGeo.rotateX(Math.PI / 2);
      const r1 = add(ringGeo, glowMat, 0, 0.56, 0);
      const r2 = add(new THREE.TorusGeometry(2.2, 0.05, 5, 24).rotateX(Math.PI / 2), secMat, 0, 1.48, 0);
      orbiters.push(r1, r2);
      pulsers.push(r1);
      break;
    }
    case 'flame-ring': {
      const g = new THREE.Group();
      g.position.set(0, 0.28, 0);
      group.add(g);
      const baseGeo = new THREE.TorusGeometry(2.86, 0.09, 6, 26);
      baseGeo.rotateX(Math.PI / 2);
      const fGeo = new THREE.ConeGeometry(0.24, 0.72, 5);
      disposables.push(baseGeo, fGeo);
      g.add(new THREE.Mesh(baseGeo, glowMat));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const fl = new THREE.Mesh(fGeo, i % 2 === 0 ? glowMat : secMat);
        fl.position.set(Math.cos(a) * 2.86, 0.28, Math.sin(a) * 2.86);
        g.add(fl);
      }
      orbiters.push(g);
      pulsers.push(g);
      break;
    }
    case 'prism-shards': {
      const g = new THREE.Group();
      g.position.set(0, 1.05, 0);
      group.add(g);
      const shGeo = new THREE.OctahedronGeometry(0.26, 0);
      disposables.push(shGeo);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const sh = new THREE.Mesh(shGeo, i % 2 === 0 ? glowMat : secMat);
        sh.position.set(Math.cos(a) * 2.75, Math.sin(a * 3) * 0.42, Math.sin(a) * 2.75);
        sh.scale.set(0.65, 1.45, 0.65);
        g.add(sh);
      }
      orbiters.push(g);
      break;
    }
    case 'matrix-grid': {
      const g = new THREE.Group();
      g.position.set(0, 0.85, 0);
      group.add(g);
      const boxEdge = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(2.65, 0));
      const lineMat = new THREE.LineBasicMaterial({ color: spec.primaryColor, transparent: true, opacity: 0.72 });
      const ringGeo = new THREE.TorusGeometry(2.9, 0.055, 5, 24);
      ringGeo.rotateX(Math.PI / 2);
      disposables.push(boxEdge, lineMat, ringGeo);
      g.add(new THREE.LineSegments(boxEdge, lineMat));
      g.add(new THREE.Mesh(ringGeo, secMat));
      orbiters.push(g);
      pulsers.push(g);
      break;
    }
    case 'sovereign-sun': {
      const g = new THREE.Group();
      g.position.set(0, 0.88, 0);
      group.add(g);
      const r1Geo = new THREE.TorusGeometry(2.9, 0.09, 6, 28);
      r1Geo.rotateX(Math.PI / 2);
      const r2Geo = new THREE.TorusGeometry(2.55, 0.06, 6, 24);
      r2Geo.rotateX(Math.PI / 2 + 0.42);
      const starGeo = new THREE.OctahedronGeometry(0.28, 0);
      disposables.push(r1Geo, r2Geo, starGeo);
      g.add(new THREE.Mesh(r1Geo, glowMat));
      g.add(new THREE.Mesh(r2Geo, secMat));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const st = new THREE.Mesh(starGeo, secMat);
        st.position.set(Math.cos(a) * 2.9, 0.25, Math.sin(a) * 2.9);
        g.add(st);
      }
      orbiters.push(g);
      pulsers.push(g);
      break;
    }
    case 'glow-bar':
    default: {
      break;
    }
  }

  return {
    group,
    orbiters,
    pulsers,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
