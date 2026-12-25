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
      // Upgraded Owner Sovereign Imperial Crown with obsidian circlet, 8 spires, gems & overhead royal halo
      const obsidianMat = new THREE.MeshStandardMaterial({
        color: 0x0b1020,
        roughness: 0.16,
        metalness: 0.9,
      });
      disposables.push(obsidianMat);
      const base = new THREE.Group();
      base.position.set(0, roofY + 0.50, -0.05);
      group.add(base);
      const circletGeo = new THREE.TorusGeometry(0.52, 0.085, 8, 20);
      circletGeo.rotateX(Math.PI / 2);
      const bandGeo = new THREE.CylinderGeometry(0.53, 0.48, 0.16, 16, 1, true);
      const spikeGeo = new THREE.ConeGeometry(0.11, 0.46, 5);
      const tallSpikeGeo = new THREE.ConeGeometry(0.13, 0.62, 5);
      const gemGeo = new THREE.OctahedronGeometry(0.095, 0);
      const haloGeo = new THREE.TorusGeometry(0.72, 0.036, 6, 24);
      haloGeo.rotateX(Math.PI / 2);
      disposables.push(circletGeo, bandGeo, spikeGeo, tallSpikeGeo, gemGeo, haloGeo);
      base.add(new THREE.Mesh(bandGeo, obsidianMat));
      base.add(new THREE.Mesh(circletGeo, glowMat));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const isMain = i % 2 === 0;
        const s = new THREE.Mesh(isMain ? tallSpikeGeo : spikeGeo, isMain ? glowMat : secMat);
        s.position.set(Math.cos(a) * 0.51, isMain ? 0.30 : 0.22, Math.sin(a) * 0.51);
        base.add(s);
        if (isMain) {
          const g = new THREE.Mesh(gemGeo, secMat);
          g.position.set(Math.cos(a) * 0.51, 0.66, Math.sin(a) * 0.51);
          base.add(g);
        }
      }
      const halo = new THREE.Mesh(haloGeo, secMat);
      halo.position.set(0, 0.56, 0);
      base.add(halo);
      orbiters.push(base);
      pulsers.push(base);
      break;
    }
    case 'laurel-crown': {
      // Champion Golden Laurel Crown: sculpted twin golden wreath arcs + floating victory star crest
      const base = new THREE.Group();
      base.position.set(0, roofY + 0.52, -0.05);
      group.add(base);
      const wreathGeo = new THREE.TorusGeometry(0.56, 0.06, 6, 18, Math.PI * 0.85);
      const leafGeo = new THREE.BoxGeometry(0.10, 0.22, 0.05);
      const starGeo = new THREE.OctahedronGeometry(0.20, 0);
      const innerRingGeo = new THREE.TorusGeometry(0.42, 0.032, 6, 18);
      innerRingGeo.rotateX(Math.PI / 2);
      disposables.push(wreathGeo, leafGeo, starGeo, innerRingGeo);
      for (const side of [-1, 1]) {
        const arc = new THREE.Mesh(wreathGeo, glowMat);
        arc.rotation.set(Math.PI / 2, 0, side * 0.35 + (side === -1 ? Math.PI * 0.55 : -Math.PI * 0.4));
        base.add(arc);
        for (let k = 0; k < 5; k++) {
          const t = (k / 4) * 1.6 - 0.8;
          const lf = new THREE.Mesh(leafGeo, k % 2 === 0 ? glowMat : secMat);
          lf.position.set(side * (0.48 + Math.cos(t) * 0.08), 0.14 + Math.abs(t) * 0.18, t * 0.46);
          lf.rotation.set(0.35 * t, side * 0.4, side * -0.55);
          base.add(lf);
        }
      }
      base.add(new THREE.Mesh(innerRingGeo, secMat));
      const star = new THREE.Mesh(starGeo, secMat);
      star.position.set(0, 0.34, 0);
      star.scale.set(0.9, 1.35, 0.9);
      base.add(star);
      orbiters.push(base);
      pulsers.push(star);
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
      // Upgraded Developer Architect Matrix Rig: counter-spinning gyro rings + wireframe tesseract + glowing data core
      const rig = new THREE.Group();
      rig.position.set(0, roofY + 0.66, -0.06);
      group.add(rig);
      const cubeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.56, 0.56, 0.56));
      const outerGeo = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.54, 0));
      const gyroGeo = new THREE.TorusGeometry(0.72, 0.03, 6, 22);
      const innerGeo = new THREE.OctahedronGeometry(0.24, 0);
      const lineMat = new THREE.LineBasicMaterial({ color: spec.primaryColor });
      const lineSecMat = new THREE.LineBasicMaterial({ color: spec.secondaryColor });
      disposables.push(cubeGeo, outerGeo, gyroGeo, innerGeo, lineMat, lineSecMat);
      rig.add(new THREE.LineSegments(cubeGeo, lineMat));
      const outer = new THREE.LineSegments(outerGeo, lineSecMat);
      outer.rotation.set(0.4, 0.5, 0.2);
      rig.add(outer);
      const g1 = new THREE.Mesh(gyroGeo, glowMat);
      g1.rotation.x = Math.PI / 2 + 0.35;
      rig.add(g1);
      const g2 = new THREE.Mesh(gyroGeo, secMat);
      g2.rotation.y = Math.PI / 2;
      g2.rotation.x = -0.35;
      rig.add(g2);
      const core = new THREE.Mesh(innerGeo, secMat);
      rig.add(core);
      orbiters.push(rig, g1);
      pulsers.push(core);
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
    case 'sovereign-wings': {
      // Owner Exclusive: Imperial Obsidian & Molten-Gold 4-tier Valkyrie wings + floating gem crest
      const obsidianMat = new THREE.MeshStandardMaterial({
        color: 0x0a0f1d,
        roughness: 0.16,
        metalness: 0.9,
      });
      disposables.push(obsidianMat);
      add(new THREE.BoxGeometry(0.38, 0.62, 0.30), obsidianMat, 0, 0.28, 0.04);
      add(new THREE.BoxGeometry(0.96, 0.12, 0.22), glowMat, 0, 0.42, -0.02);
      const crest = add(new THREE.OctahedronGeometry(0.20, 0), secMat, 0, 0.86, -0.08);
      pulsers.push(crest);
      for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const blade = add(
            new THREE.BoxGeometry(1.78 - k * 0.22, 0.085, 0.34),
            k === 0 ? obsidianMat : k % 2 === 1 ? glowMat : secMat,
            side * (0.94 + k * 0.14),
            0.34 + k * 0.24,
            -0.14 - k * 0.12,
          );
          blade.rotation.z = side * (0.24 + k * 0.14);
          blade.rotation.y = side * (0.28 + k * 0.04);
        }
        const tip = add(new THREE.OctahedronGeometry(0.14, 0), glowMat, side * 2.02, 1.02, -0.58);
        pulsers.push(tip);
      }
      break;
    }
    case 'holo-wings': {
      // Developer Exclusive: Holographic cyan/violet wireframe twin-blade wings + floating diamond nodes
      const wireMat = new THREE.LineBasicMaterial({ color: spec.primaryColor });
      disposables.push(wireMat);
      add(new THREE.BoxGeometry(0.32, 0.54, 0.28), primaryMat, 0, 0.26, 0.04);
      const core = add(new THREE.OctahedronGeometry(0.20, 0), secMat, 0, 0.72, -0.08);
      orbiters.push(core);
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const w = 1.68 - k * 0.26;
          const b = add(
            new THREE.BoxGeometry(w, 0.06, 0.30),
            k === 0 ? glowMat : secMat,
            side * (0.90 + k * 0.10),
            0.34 + k * 0.22,
            -0.14 - k * 0.12,
          );
          b.rotation.z = side * (0.20 + k * 0.13);
          b.rotation.y = side * (0.26 + k * 0.05);
          const eGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.06, 0.09, 0.34));
          disposables.push(eGeo);
          const wf = new THREE.LineSegments(eGeo, wireMat);
          wf.position.copy(b.position);
          wf.rotation.copy(b.rotation);
          group.add(wf);
        }
        const node = add(new THREE.OctahedronGeometry(0.14, 0), glowMat, side * 1.88, 0.90, -0.52);
        pulsers.push(node);
      }
      break;
    }
    case 'trophy-wings': {
      // Champion Exclusive: Sweeping molten-gold & crimson double-tier victory wings + glowing star hub
      add(new THREE.BoxGeometry(0.36, 0.58, 0.28), primaryMat, 0, 0.28, 0.04);
      const hub = add(new THREE.OctahedronGeometry(0.22, 0), glowMat, 0, 0.64, -0.06);
      pulsers.push(hub);
      for (const side of [-1, 1]) {
        const main = add(new THREE.BoxGeometry(1.74, 0.09, 0.42), glowMat, side * 0.92, 0.42, -0.14);
        main.rotation.z = side * 0.26;
        main.rotation.y = side * 0.28;
        const sub = add(new THREE.BoxGeometry(1.42, 0.075, 0.32), secMat, side * 0.80, 0.66, -0.24);
        sub.rotation.z = side * 0.40;
        sub.rotation.y = side * 0.34;
        const top = add(new THREE.BoxGeometry(1.06, 0.07, 0.24), glowMat, side * 0.66, 0.90, -0.34);
        top.rotation.z = side * 0.54;
        top.rotation.y = side * 0.38;
        const spear = add(new THREE.ConeGeometry(0.12, 0.52, 5), secMat, side * 1.84, 0.82, -0.44);
        spear.rotation.z = side * -0.92;
        spear.rotation.y = side * 0.28;
      }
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
      // Upgraded Developer Matrix Aura: wireframe icosahedron cage + twin neon scan rings + orbiting data nodes
      const g = new THREE.Group();
      g.position.set(0, 0.88, 0);
      group.add(g);
      const boxEdge = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.72, 0));
      const lineMat = new THREE.LineBasicMaterial({ color: spec.primaryColor, transparent: true, opacity: 0.78 });
      const ringGeo = new THREE.TorusGeometry(2.96, 0.06, 6, 28);
      ringGeo.rotateX(Math.PI / 2);
      const ring2Geo = new THREE.TorusGeometry(2.58, 0.04, 6, 24);
      ring2Geo.rotateX(Math.PI / 2 + 0.36);
      const nodeGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
      disposables.push(boxEdge, lineMat, ringGeo, ring2Geo, nodeGeo);
      g.add(new THREE.LineSegments(boxEdge, lineMat));
      g.add(new THREE.Mesh(ringGeo, glowMat));
      g.add(new THREE.Mesh(ring2Geo, secMat));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const n = new THREE.Mesh(nodeGeo, i % 2 === 0 ? glowMat : secMat);
        n.position.set(Math.cos(a) * 2.96, Math.sin(a * 2) * 0.45, Math.sin(a) * 2.96);
        n.rotation.set(0.6, a, 0.6);
        g.add(n);
      }
      orbiters.push(g);
      pulsers.push(g);
      break;
    }
    case 'sovereign-sun': {
      // Upgraded Owner Sovereign Aura: triple-axis golden astrolabe rings + 8 star diamonds + floor energy ring
      const g = new THREE.Group();
      g.position.set(0, 0.90, 0);
      group.add(g);
      const r1Geo = new THREE.TorusGeometry(3.0, 0.095, 6, 30);
      r1Geo.rotateX(Math.PI / 2);
      const r2Geo = new THREE.TorusGeometry(2.68, 0.06, 6, 26);
      r2Geo.rotateX(Math.PI / 2 + 0.46);
      const r3Geo = new THREE.TorusGeometry(2.68, 0.055, 6, 26);
      r3Geo.rotateX(Math.PI / 2 - 0.46);
      const starGeo = new THREE.OctahedronGeometry(0.28, 0);
      const floorGeo = new THREE.TorusGeometry(2.75, 0.075, 6, 28);
      floorGeo.rotateX(Math.PI / 2);
      disposables.push(r1Geo, r2Geo, r3Geo, starGeo, floorGeo);
      g.add(new THREE.Mesh(r1Geo, glowMat));
      g.add(new THREE.Mesh(r2Geo, secMat));
      g.add(new THREE.Mesh(r3Geo, glowMat));
      const floor = new THREE.Mesh(floorGeo, glowMat);
      floor.position.y = -0.68;
      g.add(floor);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const st = new THREE.Mesh(starGeo, i % 2 === 0 ? glowMat : secMat);
        st.position.set(Math.cos(a) * 3.0, Math.sin(a * 2) * 0.34, Math.sin(a) * 3.0);
        g.add(st);
      }
      orbiters.push(g);
      pulsers.push(floor);
      break;
    }
    case 'champion-ring': {
      // Champion Exclusive: Golden laurel astrolabe aura with 8 orbiting trophy stars & rising victory spikes
      const g = new THREE.Group();
      g.position.set(0, 0.56, 0);
      group.add(g);
      const r1Geo = new THREE.TorusGeometry(2.86, 0.085, 6, 28);
      r1Geo.rotateX(Math.PI / 2);
      const r2Geo = new THREE.TorusGeometry(2.42, 0.05, 6, 24);
      r2Geo.rotateX(Math.PI / 2 + 0.28);
      const starGeo = new THREE.OctahedronGeometry(0.24, 0);
      const pillarGeo = new THREE.ConeGeometry(0.16, 0.72, 5);
      disposables.push(r1Geo, r2Geo, starGeo, pillarGeo);
      g.add(new THREE.Mesh(r1Geo, glowMat));
      g.add(new THREE.Mesh(r2Geo, secMat));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const st = new THREE.Mesh(starGeo, i % 2 === 0 ? glowMat : secMat);
        st.position.set(Math.cos(a) * 2.86, 0.48 + (i % 2) * 0.26, Math.sin(a) * 2.86);
        g.add(st);
        if (i % 2 === 0) {
          const p = new THREE.Mesh(pillarGeo, glowMat);
          p.position.set(Math.cos(a) * 2.86, 0.05, Math.sin(a) * 2.86);
          g.add(p);
        }
      }
      orbiters.push(g);
      pulsers.push(g);
      break;
    }
    case 'glider-delta': {
      // Crisp swept aero delta canopy mounted on dual fuselage booms
      add(new THREE.BoxGeometry(0.18, 0.42, 0.24), primaryMat, 0, -0.18, 0);
      for (const side of [-1, 1]) {
        const wing = add(new THREE.BoxGeometry(2.55, 0.08, 1.05), primaryMat, side * 1.18, 0.14, -0.18);
        wing.rotation.y = side * -0.34;
        wing.rotation.z = side * -0.07;
        const trim = add(new THREE.BoxGeometry(2.52, 0.05, 0.18), secMat, side * 1.24, 0.16, 0.24);
        trim.rotation.y = side * -0.34;
        trim.rotation.z = side * -0.07;
        const fin = add(new THREE.BoxGeometry(0.08, 0.34, 0.56), secMat, side * 2.32, 0.08, -0.52);
        fin.rotation.z = side * 0.22;
      }
      add(new THREE.BoxGeometry(0.84, 0.14, 1.38), glowMat, 0, 0.18, -0.08);
      break;
    }
    case 'glider-jet': {
      // Turbo hydrofoil twin-thruster glider with forward canards & pulsing jet nozzles
      add(new THREE.BoxGeometry(0.24, 0.42, 0.26), primaryMat, 0, -0.18, 0);
      add(new THREE.BoxGeometry(1.06, 0.14, 1.62), primaryMat, 0, 0.18, -0.08);
      for (const side of [-1, 1]) {
        const foil = add(new THREE.BoxGeometry(2.45, 0.07, 0.92), primaryMat, side * 1.28, 0.18, -0.12);
        foil.rotation.y = side * -0.26;
        foil.rotation.z = side * -0.05;
        const leading = add(new THREE.BoxGeometry(2.44, 0.05, 0.14), glowMat, side * 1.30, 0.20, 0.26);
        leading.rotation.y = side * -0.26;
        const pod = add(new THREE.CylinderGeometry(0.20, 0.25, 1.15, 8), primaryMat, side * 0.96, 0.02, -0.26);
        pod.rotation.x = Math.PI / 2;
        const jet = add(new THREE.TorusGeometry(0.18, 0.05, 6, 12), secMat, side * 0.96, 0.02, -0.84);
        pulsers.push(jet);
      }
      break;
    }
    case 'glider-cyber': {
      // Plasma cyber kite with split hologram blades & neon wireframe spine
      add(new THREE.BoxGeometry(0.20, 0.42, 0.24), primaryMat, 0, -0.18, 0);
      const spine = add(new THREE.BoxGeometry(0.56, 0.14, 1.56), glowMat, 0, 0.18, -0.10);
      pulsers.push(spine);
      for (const side of [-1, 1]) {
        const outer = add(new THREE.BoxGeometry(2.48, 0.06, 0.68), glowMat, side * 1.32, 0.22, -0.12);
        outer.rotation.y = side * -0.32;
        outer.rotation.z = side * -0.06;
        const sub = add(new THREE.BoxGeometry(1.75, 0.05, 0.42), secMat, side * 1.08, 0.06, -0.52);
        sub.rotation.y = side * -0.44;
        const tip = add(new THREE.OctahedronGeometry(0.16, 0), secMat, side * 2.48, 0.24, -0.48);
        pulsers.push(tip);
      }
      break;
    }
    case 'glider-phoenix': {
      // Swept-back multi-feather soaring mythic bird wings + glowing energy tail
      add(new THREE.BoxGeometry(0.22, 0.44, 0.26), primaryMat, 0, -0.18, 0);
      add(new THREE.ConeGeometry(0.26, 0.96, 6), glowMat, 0, 0.22, 0.45).rotation.x = Math.PI / 2;
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const feather = add(
            new THREE.BoxGeometry(2.45 - k * 0.44, 0.075, 0.44),
            k === 0 ? glowMat : secMat,
            side * (1.18 - k * 0.12),
            0.26 - k * 0.09,
            0.05 - k * 0.34,
          );
          feather.rotation.y = side * (-0.28 - k * 0.11);
          feather.rotation.z = side * (0.08 - k * 0.09);
        }
      }
      const tail = add(new THREE.BoxGeometry(1.18, 0.06, 0.62), secMat, 0, 0.16, -0.88);
      pulsers.push(tail);
      break;
    }
    case 'glider-halo': {
      // Celestial angel glider with twin radiant wing spans & spinning halo crown
      add(new THREE.BoxGeometry(0.22, 0.44, 0.24), glowMat, 0, -0.18, 0);
      const haloRing = new THREE.Group();
      haloRing.position.set(0, 0.46, -0.05);
      group.add(haloRing);
      const hGeo = new THREE.TorusGeometry(0.76, 0.06, 6, 20);
      hGeo.rotateX(Math.PI / 2);
      disposables.push(hGeo);
      haloRing.add(new THREE.Mesh(hGeo, secMat));
      orbiters.push(haloRing);
      pulsers.push(haloRing);
      for (const side of [-1, 1]) {
        const w1 = add(new THREE.BoxGeometry(2.58, 0.08, 0.78), glowMat, side * 1.32, 0.22, -0.06);
        w1.rotation.y = side * -0.24;
        w1.rotation.z = side * 0.05;
        const w2 = add(new THREE.BoxGeometry(2.12, 0.06, 0.46), secMat, side * 1.15, 0.10, -0.56);
        w2.rotation.y = side * -0.36;
        w2.rotation.z = side * -0.08;
      }
      break;
    }
    case 'glider-monarch': {
      // Owner Exclusive: Imperial Obsidian & Molten-Gold Sovereign Jet-Crown Glider with plasma thrusters & crown halo
      const obsidianMat = new THREE.MeshStandardMaterial({
        color: 0x070a14,
        roughness: 0.14,
        metalness: 0.92,
      });
      disposables.push(obsidianMat);
      add(new THREE.BoxGeometry(0.26, 0.46, 0.30), obsidianMat, 0, -0.18, 0);
      // Sleek twin tether struts
      add(new THREE.BoxGeometry(0.08, 0.56, 0.12), glowMat, -0.26, -0.08, -0.08);
      add(new THREE.BoxGeometry(0.08, 0.56, 0.12), glowMat, 0.26, -0.08, -0.08);
      // Central stealth fuselage + dorsal gold spine
      add(new THREE.BoxGeometry(1.04, 0.18, 1.98), obsidianMat, 0, 0.20, -0.04);
      add(new THREE.BoxGeometry(0.38, 0.10, 2.08), glowMat, 0, 0.30, -0.04);
      add(new THREE.ConeGeometry(0.32, 0.86, 6), glowMat, 0, 0.22, 1.24).rotation.x = Math.PI / 2;
      // Floating spinning imperial crown halo above the spine
      const crown = new THREE.Group();
      crown.position.set(0, 0.62, 0.04);
      group.add(crown);
      const rGeo = new THREE.TorusGeometry(0.76, 0.075, 6, 22);
      rGeo.rotateX(Math.PI / 2);
      const spGeo = new THREE.ConeGeometry(0.09, 0.28, 5);
      disposables.push(rGeo, spGeo);
      crown.add(new THREE.Mesh(rGeo, glowMat));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sp = new THREE.Mesh(spGeo, i % 2 === 0 ? glowMat : secMat);
        sp.position.set(Math.cos(a) * 0.76, 0.16, Math.sin(a) * 0.76);
        crown.add(sp);
      }
      orbiters.push(crown);
      pulsers.push(crown);
      for (const side of [-1, 1]) {
        const wing = add(new THREE.BoxGeometry(3.05, 0.10, 1.08), obsidianMat, side * 1.56, 0.20, -0.14);
        wing.rotation.y = side * -0.28;
        wing.rotation.z = side * -0.04;
        const goldLead = add(new THREE.BoxGeometry(3.08, 0.07, 0.20), glowMat, side * 1.58, 0.24, 0.30);
        goldLead.rotation.y = side * -0.28;
        const goldTrail = add(new THREE.BoxGeometry(2.65, 0.05, 0.16), secMat, side * 1.40, 0.18, -0.60);
        goldTrail.rotation.y = side * -0.34;
        // Twin under-wing plasma jet pods
        const pod = add(new THREE.CylinderGeometry(0.22, 0.28, 1.24, 8), obsidianMat, side * 1.12, 0.02, -0.30);
        pod.rotation.x = Math.PI / 2;
        const ring = add(new THREE.TorusGeometry(0.21, 0.055, 6, 14), glowMat, side * 1.12, 0.02, -0.92);
        const flame = add(new THREE.ConeGeometry(0.18, 0.85, 6), secMat, side * 1.12, 0.02, -1.32);
        flame.rotation.x = -Math.PI / 2;
        pulsers.push(ring, flame);
        // Swept tail stabilizer + tip gem
        const tipGem = add(new THREE.OctahedronGeometry(0.22, 0), glowMat, side * 3.04, 0.28, -0.58);
        const tailFin = add(new THREE.BoxGeometry(0.08, 0.56, 0.72), glowMat, side * 0.72, 0.42, -0.98);
        tailFin.rotation.z = side * -0.26;
        pulsers.push(tipGem);
      }
      break;
    }
    case 'glider-dev': {
      // Developer Exclusive: Architect Wireframe Code-Glider with dual holo-wings, gyro tesseract core & cyan thrusters
      const wireMat = new THREE.LineBasicMaterial({ color: spec.primaryColor });
      const wireSec = new THREE.LineBasicMaterial({ color: spec.secondaryColor });
      disposables.push(wireMat, wireSec);
      add(new THREE.BoxGeometry(0.22, 0.44, 0.26), primaryMat, 0, -0.18, 0);
      add(new THREE.BoxGeometry(0.84, 0.14, 1.84), glowMat, 0, 0.18, -0.06);
      const core = new THREE.Group();
      core.position.set(0, 0.52, -0.04);
      group.add(core);
      const cubeEdge = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.56, 0));
      const boxEdge = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.46, 0.46, 0.46));
      const innerGeo = new THREE.OctahedronGeometry(0.24, 0);
      disposables.push(cubeEdge, boxEdge, innerGeo);
      core.add(new THREE.LineSegments(cubeEdge, wireMat));
      core.add(new THREE.LineSegments(boxEdge, wireSec));
      core.add(new THREE.Mesh(innerGeo, secMat));
      orbiters.push(core);
      pulsers.push(core);
      for (const side of [-1, 1]) {
        const holo = add(new THREE.BoxGeometry(2.96, 0.065, 0.96), glowMat, side * 1.54, 0.22, -0.12);
        holo.rotation.y = side * -0.26;
        const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(3.0, 0.10, 1.0));
        disposables.push(edgeGeo);
        const frame = new THREE.LineSegments(edgeGeo, wireMat);
        frame.position.copy(holo.position);
        frame.rotation.copy(holo.rotation);
        group.add(frame);
        const rail = add(new THREE.BoxGeometry(2.48, 0.055, 0.24), secMat, side * 1.36, 0.08, -0.62);
        rail.rotation.y = side * -0.34;
        const jet = add(new THREE.TorusGeometry(0.22, 0.05, 6, 14), glowMat, side * 1.06, 0.02, -0.78);
        const tip = add(new THREE.OctahedronGeometry(0.18, 0), secMat, side * 2.94, 0.24, -0.52);
        pulsers.push(jet, tip);
      }
      break;
    }
    case 'glider-champion': {
      // Champion Exclusive: Golden Valkyrie Double-Delta Jet Glider with crimson trim, trophy star & twin afterburners
      add(new THREE.BoxGeometry(0.24, 0.44, 0.26), primaryMat, 0, -0.18, 0);
      add(new THREE.BoxGeometry(0.96, 0.16, 1.92), primaryMat, 0, 0.18, -0.06);
      add(new THREE.ConeGeometry(0.30, 0.92, 6), secMat, 0, 0.22, 1.24).rotation.x = Math.PI / 2;
      const starHub = new THREE.Group();
      starHub.position.set(0, 0.56, 0.04);
      group.add(starHub);
      const starGeo = new THREE.OctahedronGeometry(0.30, 0);
      const ringGeo = new THREE.TorusGeometry(0.68, 0.06, 6, 20);
      ringGeo.rotateX(Math.PI / 2);
      disposables.push(starGeo, ringGeo);
      starHub.add(new THREE.Mesh(ringGeo, glowMat));
      const star = new THREE.Mesh(starGeo, secMat);
      star.scale.set(0.85, 1.3, 0.85);
      starHub.add(star);
      orbiters.push(starHub);
      pulsers.push(star);
      for (const side of [-1, 1]) {
        const w1 = add(new THREE.BoxGeometry(2.88, 0.085, 0.98), glowMat, side * 1.48, 0.22, -0.10);
        w1.rotation.y = side * -0.26;
        w1.rotation.z = side * 0.04;
        const lead = add(new THREE.BoxGeometry(2.86, 0.065, 0.18), secMat, side * 1.50, 0.24, 0.30);
        lead.rotation.y = side * -0.26;
        const sub = add(new THREE.BoxGeometry(2.04, 0.07, 0.52), secMat, side * 1.18, 0.09, -0.62);
        sub.rotation.y = side * -0.38;
        const pod = add(new THREE.CylinderGeometry(0.20, 0.26, 1.18, 8), primaryMat, side * 1.02, 0.02, -0.26);
        pod.rotation.x = Math.PI / 2;
        const flame = add(new THREE.ConeGeometry(0.18, 0.88, 6), secMat, side * 1.02, 0.02, -1.24);
        flame.rotation.x = -Math.PI / 2;
        const spear = add(new THREE.ConeGeometry(0.12, 0.64, 5), glowMat, side * 2.86, 0.26, -0.44);
        spear.rotation.x = Math.PI / 2;
        pulsers.push(flame);
      }
      break;
    }
    case 'glider-drift': {
      // Drift King Exclusive: Volcanic Blaze Dragon-Wing Glider with ember tiers & twin magma jets
      const charMat = new THREE.MeshStandardMaterial({ color: 0x1a0d0b, roughness: 0.38, metalness: 0.65 });
      disposables.push(charMat);
      add(new THREE.BoxGeometry(0.22, 0.44, 0.26), charMat, 0, -0.18, 0);
      add(new THREE.BoxGeometry(0.84, 0.16, 1.76), charMat, 0, 0.18, -0.06);
      add(new THREE.BoxGeometry(0.28, 0.12, 1.92), glowMat, 0, 0.28, -0.04);
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const f = add(
            new THREE.BoxGeometry(2.68 - k * 0.44, 0.08, 0.48),
            k === 0 ? glowMat : secMat,
            side * (1.28 - k * 0.14),
            0.26 - k * 0.08,
            0.06 - k * 0.36,
          );
          f.rotation.y = side * (-0.30 - k * 0.10);
          f.rotation.z = side * (0.09 - k * 0.08);
        }
        const flame = add(new THREE.ConeGeometry(0.19, 0.90, 6), glowMat, side * 0.92, 0.04, -1.10);
        flame.rotation.x = -Math.PI / 2;
        pulsers.push(flame);
      }
      break;
    }
    case 'glider-seraph': {
      // Sky Legend Exclusive: Rosegold & Pearl Triple-Feather Seraph Glider with double halo rings
      add(new THREE.BoxGeometry(0.22, 0.44, 0.24), glowMat, 0, -0.18, 0);
      const halo = new THREE.Group();
      halo.position.set(0, 0.50, -0.02);
      group.add(halo);
      const h1 = new THREE.TorusGeometry(0.78, 0.06, 6, 22);
      h1.rotateX(Math.PI / 2);
      const h2 = new THREE.TorusGeometry(0.54, 0.04, 6, 18);
      h2.rotateX(Math.PI / 2 + 0.38);
      disposables.push(h1, h2);
      halo.add(new THREE.Mesh(h1, secMat));
      halo.add(new THREE.Mesh(h2, glowMat));
      orbiters.push(halo);
      pulsers.push(halo);
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const w = add(
            new THREE.BoxGeometry(2.74 - k * 0.40, 0.075, 0.46),
            k === 0 ? glowMat : secMat,
            side * (1.36 - k * 0.14),
            0.26 - k * 0.08,
            0.02 - k * 0.36,
          );
          w.rotation.y = side * (-0.24 - k * 0.12);
          w.rotation.z = side * (0.08 - k * 0.08);
        }
      }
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

/**
 * Built-in sleek stock aero glider used when no custom glider cosmetic is equipped,
 * so every car visibly deploys smooth wings when flying / Sky-Floating!
 */
export function buildDefaultGliderRig(accentColor = 0x38bdf8): BuiltAccessoryRig {
  return buildAccessoryRig(
    {
      id: '__stock_glider__',
      name: 'Stock Aero Glider',
      slot: 'glider',
      rarity: 'common',
      shape: 'glider-delta',
      primaryColor: 0xe2e8f0,
      secondaryColor: accentColor,
      accentHex: '#38bdf8',
    },
    0,
  );
}
