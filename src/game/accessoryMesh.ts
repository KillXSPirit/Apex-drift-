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
      // Flush-mounted carbon GT wing with sculpted struts and side endplates
      add(new THREE.BoxGeometry(0.11, 0.52, 0.30), primaryMat, -0.68, 0.24, 0.02);
      add(new THREE.BoxGeometry(0.11, 0.52, 0.30), primaryMat, 0.68, 0.24, 0.02);
      const blade = add(new THREE.BoxGeometry(2.64, 0.10, 0.52), primaryMat, 0, 0.50, -0.06);
      blade.rotation.x = 0.10;
      add(new THREE.BoxGeometry(2.68, 0.05, 0.10), secMat, 0, 0.55, -0.28);
      add(new THREE.BoxGeometry(0.08, 0.34, 0.62), secMat, -1.34, 0.50, -0.06);
      add(new THREE.BoxGeometry(0.08, 0.34, 0.62), secMat, 1.34, 0.50, -0.06);
      break;
    }
    case 'dual-wing': {
      // Bi-plane double aero deck mounted cleanly onto trunk pylons
      add(new THREE.BoxGeometry(0.11, 0.76, 0.34), primaryMat, -0.74, 0.36, 0.02);
      add(new THREE.BoxGeometry(0.11, 0.76, 0.34), primaryMat, 0.74, 0.36, 0.02);
      const b1 = add(new THREE.BoxGeometry(2.54, 0.08, 0.42), primaryMat, 0, 0.42, -0.04);
      b1.rotation.x = 0.08;
      const b2 = add(new THREE.BoxGeometry(2.74, 0.08, 0.38), glowMat, 0, 0.72, -0.10);
      b2.rotation.x = 0.12;
      add(new THREE.BoxGeometry(0.08, 0.44, 0.52), secMat, -1.36, 0.56, -0.07);
      add(new THREE.BoxGeometry(0.08, 0.44, 0.52), secMat, 1.36, 0.56, -0.07);
      break;
    }
    case 'jet-pods': {
      // Wide thruster crossbeam + twin turbine pods anchored to trunk
      add(new THREE.BoxGeometry(1.76, 0.10, 0.28), primaryMat, 0, 0.14, 0.04);
      add(new THREE.BoxGeometry(0.14, 0.18, 0.24), primaryMat, -0.56, 0.06, 0.04);
      add(new THREE.BoxGeometry(0.14, 0.18, 0.24), primaryMat, 0.56, 0.06, 0.04);
      for (const side of [-1, 1]) {
        const pod = add(new THREE.CylinderGeometry(0.24, 0.30, 1.10, 8), primaryMat, side * 0.86, 0.24, -0.06);
        pod.rotation.x = Math.PI / 2;
        const nozzle = add(new THREE.TorusGeometry(0.22, 0.05, 6, 12), secMat, side * 0.86, 0.24, -0.60);
        pulsers.push(nozzle);
      }
      break;
    }
    case 'katana-wing': {
      // Swept-back glowing V-blades anchored on central trunk pylon
      add(new THREE.BoxGeometry(0.26, 0.44, 0.34), primaryMat, 0, 0.20, 0.04);
      for (const side of [-1, 1]) {
        const blade = add(new THREE.BoxGeometry(1.56, 0.08, 0.34), glowMat, side * 0.78, 0.44, -0.14);
        blade.rotation.z = side * 0.20;
        blade.rotation.y = side * 0.24;
        const edge = add(new THREE.BoxGeometry(1.54, 0.04, 0.10), secMat, side * 0.80, 0.46, -0.28);
        edge.rotation.z = side * 0.20;
        edge.rotation.y = side * 0.24;
      }
      break;
    }
    case 'blade-fin': {
      // Flush ducktail aero lip hugging trunk trailing edge
      const fin = add(new THREE.BoxGeometry(2.38, 0.18, 0.34), primaryMat, 0, 0.10, -0.02);
      fin.rotation.x = 0.22;
      const trim = add(new THREE.BoxGeometry(2.42, 0.06, 0.10), secMat, 0, 0.20, -0.15);
      trim.rotation.x = 0.22;
      break;
    }
    case 'plasma-tail': {
      // Trunk emitter mast + stacked hovering plasma ribbons
      add(new THREE.BoxGeometry(0.30, 0.40, 0.30), primaryMat, 0, 0.18, 0.04);
      for (let i = 0; i < 3; i++) {
        const rib = add(
          new THREE.BoxGeometry(2.14 - i * 0.38, 0.07, 0.20),
          i % 2 === 0 ? glowMat : secMat,
          0,
          0.34 + i * 0.18,
          -0.16 - i * 0.10,
        );
        pulsers.push(rib);
      }
      break;
    }
    case 'angel-wings': {
      // Central glowing harness mast + 3-tier swept-back lifted seraph wings
      add(new THREE.BoxGeometry(0.34, 0.56, 0.26), primaryMat, 0, 0.26, 0.04);
      add(new THREE.BoxGeometry(0.84, 0.10, 0.20), secMat, 0, 0.34, -0.02);
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const feather = add(
            new THREE.BoxGeometry(1.42 - k * 0.20, 0.075, 0.36),
            k === 0 ? glowMat : secMat,
            side * (0.78 + k * 0.12),
            0.34 + k * 0.22,
            -0.16 - k * 0.10,
          );
          feather.rotation.z = side * (0.24 + k * 0.15);
          feather.rotation.y = side * (0.28 + k * 0.05);
        }
      }
      break;
    }
    case 'demon-wings': {
      // Obsidian harness core + swept-back horned bat wings
      add(new THREE.BoxGeometry(0.34, 0.52, 0.26), primaryMat, 0, 0.24, 0.04);
      add(new THREE.BoxGeometry(0.76, 0.10, 0.20), primaryMat, 0, 0.32, -0.02);
      for (const side of [-1, 1]) {
        const main = add(new THREE.BoxGeometry(1.48, 0.09, 0.44), primaryMat, side * 0.80, 0.38, -0.16);
        main.rotation.z = side * 0.32;
        main.rotation.y = side * 0.26;
        const spike = add(new THREE.ConeGeometry(0.14, 0.78, 5), secMat, side * 1.44, 0.68, -0.32);
        spike.rotation.z = side * -0.44;
        spike.rotation.y = side * 0.26;
      }
      break;
    }
    case 'star-ring': {
      // Anchored rear deck mast holding spinning dual star halo
      add(new THREE.BoxGeometry(0.18, 0.42, 0.24), primaryMat, 0, 0.20, 0.02);
      const holder = new THREE.Group();
      holder.position.set(0, 0.72, -0.06);
      group.add(holder);
      const rGeo = new THREE.TorusGeometry(0.78, 0.075, 6, 20);
      const r2Geo = new THREE.TorusGeometry(0.56, 0.04, 6, 16);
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
      // Anchored nacelle cradle + spinning fan blades
      add(new THREE.BoxGeometry(0.26, 0.40, 0.26), primaryMat, 0, 0.18, 0.02);
      const hub = new THREE.Group();
      hub.position.set(0, 0.54, -0.06);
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
