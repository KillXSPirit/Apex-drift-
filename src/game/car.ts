import * as THREE from 'three';
import { buildAccessoryRig, buildDefaultGliderRig, BuiltAccessoryRig } from './accessoryMesh';
import { EquippedCosmetics, getAccessorySpec } from './cosmetics';
import { CarCustomization, CarId } from './types';

export interface CarVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheels: THREE.Mesh[];
  taillightMat: THREE.MeshStandardMaterial;
  flames: {
    group: THREE.Group;
    outerLeft: THREE.Mesh;
    outerRight: THREE.Mesh;
    innerLeft: THREE.Mesh;
    innerRight: THREE.Mesh;
    outerMat: THREE.MeshBasicMaterial;
    innerMat: THREE.MeshBasicMaterial;
  };
  shadowMesh: THREE.Mesh;
  underglowMesh: THREE.Mesh;
  underglowMat: THREE.MeshBasicMaterial;
  customGlowColor: number | null;
  setGhostMode: (active: boolean) => void;
  setBossMode: (active: boolean) => void;
  applyCosmetics: (cosmetics: EquippedCosmetics) => void;
  applyCustomization: (custom?: CarCustomization) => void;
  updateCosmetics: (dt: number, elapsed: number) => void;
  updateGlider: (
    shouldDeploy: boolean,
    glideBank: number,
    lift: number,
    dt: number,
    elapsed: number,
    previewOpen?: boolean,
  ) => void;
  rearWheelLocalOffset: number;
  rearWheelHalfTrack: number;
  dispose: () => void;
}

export function createLowPolyCar(
  colorHex: number,
  stripeHex: number,
  shadowTexture: THREE.Texture,
  carId: CarId = 'street-tuner',
  isRival = false,
): CarVisual {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const isTruck = carId === 'delivery-pickup';
  const isMuscle = carId === 'muscle-charger';
  const isCyber = carId === 'cyber-electric';
  const isFormula = carId === 'apex-formula';
  const isStarlight = carId === 'starlight-gt';
  const isPhantom = carId === 'phantom-drift';
  const isMagma = carId === 'magma-buggy';
  const isAurora = carId === 'aurora-valkyrie';
  const isRonin = carId === 'solaris-ronin';
  const isCelestial = carId === 'celestial-apex';
  const isNebula = carId === 'nebula-phantom';
  const isChrono = carId === 'chrono-hyperion';
  const isOmega = carId === 'omega-sovereign';
  const isMonarch = carId === 'apex-monarch';

  const isHyperGloss =
    isStarlight || isAurora || isRonin || isCelestial || isPhantom || isNebula || isChrono || isOmega || isMonarch;
  const paintRoughness = isMonarch
    ? 0.05
    : isCelestial || isOmega
      ? 0.07
      : isAurora || isRonin || isNebula || isChrono
        ? 0.1
        : isStarlight || isPhantom
          ? 0.14
          : isCyber || isFormula
            ? 0.18
            : isTruck || isMagma
              ? 0.38
              : 0.24;
  const paintMetalness = isMonarch
    ? 0.92
    : isCelestial || isOmega
      ? 0.88
      : isRonin || isStarlight || isNebula || isChrono
        ? 0.74
        : isPhantom || isAurora
          ? 0.62
          : isCyber || isFormula
            ? 0.52
            : isTruck || isMagma
              ? 0.22
              : 0.35;
  // Player & garage showcase keep rich clearcoat PhysicalMaterial; rivals use glossy StandardMaterial for faster frame times!
  const paintMat = isRival
    ? new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: paintRoughness,
        metalness: paintMetalness,
        envMapIntensity: 1.0,
      })
    : new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: paintRoughness,
        metalness: paintMetalness,
        clearcoat: isTruck || isMagma ? 0.5 : 1.0,
        clearcoatRoughness: isCelestial || isAurora ? 0.05 : 0.09,
        envMapIntensity: 1.28,
      });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: stripeHex,
    roughness: isMonarch || isCelestial || isRonin || isStarlight ? 0.14 : isAurora || isPhantom ? 0.2 : 0.28,
    metalness: isMonarch || isCelestial || isRonin || isStarlight ? 0.9 : isAurora || isPhantom ? 0.45 : 0.14,
    emissive: isMonarch || isOmega
      ? 0xfde047
      : isChrono
        ? 0x2dd4bf
        : isNebula
          ? 0xe879f9
          : isCelestial
            ? 0xfde047
            : isRonin
              ? 0xf59e0b
              : isMagma
                ? 0xf97316
                : isPhantom
                  ? 0x2dd4bf
                  : isAurora
                    ? 0x06b6d4
                    : isStarlight
                      ? 0xf59e0b
                      : 0x000000,
    emissiveIntensity: isMonarch
      ? 0.82
      : isOmega || isCelestial
        ? 0.68
        : isNebula || isChrono
          ? 0.56
          : isMagma
            ? 0.65
            : isPhantom || isAurora || isRonin
              ? 0.42
              : isStarlight
                ? 0.25
                : 0,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: isFormula || isPhantom || isMagma ? 0x090d16 : 0x0f172a,
    roughness: isFormula || isCelestial ? 0.38 : 0.68,
    metalness: isFormula || isCelestial ? 0.48 : 0.24,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: isStarlight || isCelestial || isRonin ? 0xfde047 : isAurora ? 0xe0f2fe : 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.95,
    envMapIntensity: 1.35,
  });
  const glassColor = isCelestial
    ? 0x172554
    : isRonin
      ? 0x450a0a
      : isAurora
        ? 0x083344
        : isPhantom
          ? 0x042f2e
          : isStarlight
            ? 0x312e81
            : isCyber
              ? 0x082f49
              : 0x0c192c;
  const glassMat = isRival
    ? new THREE.MeshStandardMaterial({
        color: glassColor,
        roughness: 0.1,
        metalness: 0.75,
      })
    : new THREE.MeshPhysicalMaterial({
        color: glassColor,
        roughness: 0.08,
        metalness: 0.74,
        clearcoat: 1.0,
        envMapIntensity: 1.45,
      });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.92,
    metalness: 0.02,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: isMonarch || isOmega || isCelestial || isRonin || isStarlight
      ? 0xfacc15
      : isNebula
        ? 0xe879f9
        : isChrono
          ? 0x2dd4bf
          : isAurora
            ? 0x38bdf8
            : isPhantom
              ? 0x5eead4
              : isMagma
                ? 0xf97316
                : isFormula
                  ? 0xfde047
                  : isCyber
                    ? 0x22d3ee
                    : isMuscle
                      ? 0xf8fafc
                      : 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.92,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: isMonarch || isOmega || isCelestial
      ? 0xfef08a
      : isNebula
        ? 0xf5d0fe
        : isChrono
          ? 0x99f6e4
          : isPhantom
            ? 0x99f6e4
            : isAurora
              ? 0xe0f2fe
              : isMagma
                ? 0xfdba74
                : isRonin
                  ? 0xfef08a
                  : isStarlight
                    ? 0xfef08a
                    : isCyber
                      ? 0xe0f2fe
                      : 0xfef9c3,
    emissive: isMonarch || isOmega || isCelestial
      ? 0xfde047
      : isNebula
        ? 0xe879f9
        : isChrono
          ? 0x2dd4bf
          : isPhantom
            ? 0x2dd4bf
            : isAurora
              ? 0x38bdf8
              : isMagma
                ? 0xf97316
                : isRonin
                  ? 0xf59e0b
                  : isStarlight
                    ? 0xc084fc
                    : isCyber
                      ? 0x22d3ee
                      : 0xfef08a,
    emissiveIntensity: isHyperGloss || isMagma || isCyber ? 2.05 : 0.95,
    roughness: 0.18,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: isMonarch
      ? 0xfacc15
      : isOmega
        ? 0xf43f5e
        : isNebula
          ? 0xf472b6
          : isChrono
            ? 0x5eead4
            : isCelestial
              ? 0xfde047
              : isPhantom
                ? 0x5eead4
                : isAurora
                  ? 0x38bdf8
                  : isMagma
                    ? 0xfb923c
                    : isRonin
                      ? 0xfacc15
                      : isStarlight
                        ? 0xe879f9
                        : isCyber
                          ? 0x22d3ee
                          : isFormula
                            ? 0xfde047
                            : 0xff1e42,
    emissive: isMonarch
      ? 0xf59e0b
      : isOmega
        ? 0xe11d48
        : isNebula
          ? 0xe879f9
          : isChrono
            ? 0x2dd4bf
            : isCelestial
              ? 0xf59e0b
              : isPhantom
                ? 0x14b8a6
                : isAurora
                  ? 0x06b6d4
                  : isMagma
                    ? 0xea580c
                    : isRonin
                      ? 0xf59e0b
                      : isStarlight
                        ? 0xc084fc
                        : isCyber
                          ? 0x22d3ee
                          : isFormula
                            ? 0xf43f5e
                            : 0xff1e42,
    emissiveIntensity: isHyperGloss || isMagma ? 1.9 : 1.25,
    roughness: 0.18,
  });
  const exhaustMat = new THREE.MeshStandardMaterial({
    color: isMonarch || isCelestial || isRonin ? 0xf59e0b : 0x64748b,
    roughness: 0.24,
    metalness: 0.92,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  disposables.push(
    paintMat,
    stripeMat,
    darkTrimMat,
    chromeMat,
    glassMat,
    tireMat,
    rimMat,
    headlightMat,
    taillightMat,
    exhaustMat,
    amberMat,
  );

  const stockWingGroup = new THREE.Group();
  bodyGroup.add(stockWingGroup);

  const trackAndAdd = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, cast = true) => {
    disposables.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    bodyGroup.add(m);
    return m;
  };

  const trackStockWing = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, cast = true) => {
    disposables.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    stockWingGroup.add(m);
    return m;
  };

  if (carId === 'street-tuner') {
    trackAndAdd(new THREE.BoxGeometry(2.02, 0.54, 4.15), paintMat, 0, 0.66, 0);
    const hood = trackAndAdd(new THREE.BoxGeometry(1.88, 0.28, 1.48), paintMat, 0, 0.88, 1.18);
    hood.rotation.x = 0.14;
    trackAndAdd(new THREE.BoxGeometry(0.42, 0.06, 4.02), stripeMat, 0, 0.95, -0.02, false);
    trackAndAdd(new THREE.BoxGeometry(2.12, 0.14, 0.65), darkTrimMat, 0, 0.36, 1.92, false);
    trackAndAdd(new THREE.BoxGeometry(2.14, 0.16, 2.3), darkTrimMat, 0, 0.36, -0.05, false);
    trackAndAdd(new THREE.BoxGeometry(1.94, 0.22, 0.45), darkTrimMat, 0, 0.38, -1.98, false);

    const cabShape = new THREE.Shape();
    cabShape.moveTo(-1.12, 0);
    cabShape.lineTo(1.18, 0);
    cabShape.lineTo(0.48, 0.56);
    cabShape.lineTo(-0.56, 0.54);
    cabShape.closePath();
    const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
      depth: 1.48,
      bevelEnabled: true,
      bevelSize: 0.06,
      bevelThickness: 0.06,
      bevelSegments: 2,
    });
    cabGeo.translate(0, 0, -0.74);
    cabGeo.rotateY(Math.PI / 2);
    trackAndAdd(cabGeo, glassMat, 0, 0.9, -0.15);
    trackAndAdd(new THREE.BoxGeometry(1.38, 0.12, 0.98), paintMat, 0, 1.46, -0.18, false);

    trackStockWing(new THREE.BoxGeometry(0.12, 0.54, 0.34), darkTrimMat, -0.62, 1.18, -1.78, false);
    trackStockWing(new THREE.BoxGeometry(0.12, 0.54, 0.34), darkTrimMat, 0.62, 1.18, -1.78, false);
    const wing = trackStockWing(new THREE.BoxGeometry(2.26, 0.12, 0.54), paintMat, 0, 1.46, -1.86);
    wing.rotation.x = 0.08;
    trackStockWing(new THREE.BoxGeometry(0.08, 0.34, 0.62), darkTrimMat, -1.14, 1.46, -1.86, false);
    trackStockWing(new THREE.BoxGeometry(0.08, 0.34, 0.62), darkTrimMat, 1.14, 1.46, -1.86, false);

    trackAndAdd(new THREE.BoxGeometry(0.46, 0.16, 0.12), headlightMat, -0.64, 0.72, 2.06, false);
    trackAndAdd(new THREE.BoxGeometry(0.46, 0.16, 0.12), headlightMat, 0.64, 0.72, 2.06, false);
    trackAndAdd(new THREE.BoxGeometry(0.58, 0.17, 0.12), taillightMat, -0.64, 0.74, -2.07, false);
    trackAndAdd(new THREE.BoxGeometry(0.58, 0.17, 0.12), taillightMat, 0.64, 0.74, -2.07, false);
  } else if (carId === 'muscle-charger') {
    trackAndAdd(new THREE.BoxGeometry(2.2, 0.62, 4.42), paintMat, 0, 0.72, 0);
    trackAndAdd(new THREE.BoxGeometry(0.28, 0.06, 4.38), stripeMat, -0.26, 1.04, 0, false);
    trackAndAdd(new THREE.BoxGeometry(0.28, 0.06, 4.38), stripeMat, 0.26, 1.04, 0, false);
    trackAndAdd(new THREE.BoxGeometry(2.28, 0.24, 0.26), chromeMat, 0, 0.5, 2.2, false);
    trackAndAdd(new THREE.BoxGeometry(2.28, 0.24, 0.26), chromeMat, 0, 0.5, -2.2, false);
    trackAndAdd(new THREE.BoxGeometry(0.76, 0.34, 0.88), darkTrimMat, 0, 1.15, 1.12);
    trackAndAdd(new THREE.BoxGeometry(0.68, 0.22, 0.62), chromeMat, 0, 1.38, 1.14);
    trackAndAdd(new THREE.BoxGeometry(0.56, 0.12, 0.12), amberMat, 0, 1.4, 1.46, false);

    const cabShape = new THREE.Shape();
    cabShape.moveTo(-1.55, 0);
    cabShape.lineTo(0.92, 0);
    cabShape.lineTo(0.38, 0.54);
    cabShape.lineTo(-0.55, 0.52);
    cabShape.closePath();
    const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
      depth: 1.72,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
    });
    cabGeo.translate(0, 0, -0.86);
    cabGeo.rotateY(Math.PI / 2);
    trackAndAdd(cabGeo, glassMat, 0, 1.02, -0.32);
    trackAndAdd(new THREE.BoxGeometry(1.6, 0.12, 0.96), paintMat, 0, 1.56, -0.38, false);
    const lip = trackStockWing(new THREE.BoxGeometry(2.18, 0.26, 0.22), darkTrimMat, 0, 1.12, -2.14);
    lip.rotation.x = -0.32;

    trackAndAdd(new THREE.BoxGeometry(0.42, 0.22, 0.12), headlightMat, -0.76, 0.78, 2.21, false);
    trackAndAdd(new THREE.BoxGeometry(0.42, 0.22, 0.12), headlightMat, 0.76, 0.78, 2.21, false);
    trackAndAdd(new THREE.BoxGeometry(1.94, 0.18, 0.12), taillightMat, 0, 0.78, -2.21, false);
  } else if (carId === 'cyber-electric') {
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-2.16, 0.0);
    hullShape.lineTo(2.22, 0.0);
    hullShape.lineTo(1.98, 0.42);
    hullShape.lineTo(0.28, 0.92);
    hullShape.lineTo(-0.98, 0.86);
    hullShape.lineTo(-2.1, 0.56);
    hullShape.closePath();
    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 2.1,
      bevelEnabled: true,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      bevelSegments: 2,
    });
    hullGeo.translate(0, 0, -1.05);
    hullGeo.rotateY(Math.PI / 2);
    trackAndAdd(hullGeo, paintMat, 0, 0.36, 0);

    const glassShape = new THREE.Shape();
    glassShape.moveTo(-1.15, 0);
    glassShape.lineTo(1.15, 0);
    glassShape.lineTo(-0.15, 0.38);
    glassShape.closePath();
    const glassGeo = new THREE.ExtrudeGeometry(glassShape, { depth: 1.56, bevelEnabled: false });
    glassGeo.translate(0, 0, -0.78);
    glassGeo.rotateY(Math.PI / 2);
    trackAndAdd(glassGeo, glassMat, 0, 0.94, -0.04);

    trackAndAdd(new THREE.BoxGeometry(2.28, 0.12, 4.46), darkTrimMat, 0, 0.32, 0, false);
    trackStockWing(new THREE.BoxGeometry(0.14, 0.48, 0.88), darkTrimMat, -0.96, 1.12, -1.78);
    trackStockWing(new THREE.BoxGeometry(0.14, 0.48, 0.88), darkTrimMat, 0.96, 1.12, -1.78);
    trackStockWing(new THREE.BoxGeometry(2.22, 0.08, 0.42), headlightMat, 0, 1.34, -2.02, false);

    trackAndAdd(new THREE.BoxGeometry(1.98, 0.11, 0.1), headlightMat, 0, 0.62, 2.2, false);
    trackAndAdd(new THREE.BoxGeometry(2.02, 0.13, 0.1), taillightMat, 0, 0.82, -2.14, false);
  } else if (carId === 'apex-formula') {
    // Open-wheel Formula sky racer with sculpted nose cone, sidepods, cockpit halo & tall DRS rear wing!
    trackAndAdd(new THREE.BoxGeometry(1.96, 0.1, 4.55), darkTrimMat, 0, 0.28, -0.08, false);
    // Narrow central monocoque fuselage
    trackAndAdd(new THREE.BoxGeometry(0.76, 0.44, 2.65), paintMat, 0, 0.56, -0.2);
    // Tapered nose cone reaching forward
    const nose = trackAndAdd(new THREE.BoxGeometry(0.56, 0.26, 1.65), paintMat, 0, 0.46, 1.55);
    nose.rotation.x = 0.09;
    trackAndAdd(new THREE.BoxGeometry(0.18, 0.06, 4.15), stripeMat, 0, 0.78, 0.15, false);
    // Sculpted sidepods
    trackAndAdd(new THREE.BoxGeometry(0.52, 0.36, 1.85), paintMat, -0.68, 0.48, -0.35);
    trackAndAdd(new THREE.BoxGeometry(0.52, 0.36, 1.85), paintMat, 0.68, 0.48, -0.35);
    trackAndAdd(new THREE.BoxGeometry(0.42, 0.22, 0.1), darkTrimMat, -0.68, 0.48, 0.58, false);
    trackAndAdd(new THREE.BoxGeometry(0.42, 0.22, 0.1), darkTrimMat, 0.68, 0.48, 0.58, false);
    // Wide multi-plane front wing
    trackAndAdd(new THREE.BoxGeometry(2.58, 0.09, 0.56), darkTrimMat, 0, 0.28, 2.28, false);
    trackAndAdd(new THREE.BoxGeometry(2.58, 0.07, 0.26), stripeMat, 0, 0.37, 2.38, false);
    trackAndAdd(new THREE.BoxGeometry(0.08, 0.34, 0.66), paintMat, -1.29, 0.4, 2.28, false);
    trackAndAdd(new THREE.BoxGeometry(0.08, 0.34, 0.66), paintMat, 1.29, 0.4, 2.28, false);
    // Exposed front wishbone suspension arms
    trackAndAdd(new THREE.BoxGeometry(2.26, 0.08, 0.16), darkTrimMat, 0, 0.46, 1.44, false);
    trackAndAdd(new THREE.BoxGeometry(2.26, 0.08, 0.16), darkTrimMat, 0, 0.46, -1.42, false);
    // Cockpit recess + gold helmet + halo arch
    trackAndAdd(new THREE.BoxGeometry(0.54, 0.24, 0.88), glassMat, 0, 0.8, 0.08, false);
    trackAndAdd(new THREE.SphereGeometry(0.24, 10, 8), stripeMat, 0, 0.98, -0.05);
    const haloGeo = new THREE.TorusGeometry(0.32, 0.045, 6, 14, Math.PI);
    haloGeo.rotateX(Math.PI / 2);
    trackAndAdd(haloGeo, darkTrimMat, 0, 1.0, 0.12, false);
    // Tall airbox roll hoop behind driver
    trackAndAdd(new THREE.BoxGeometry(0.38, 0.68, 0.95), paintMat, 0, 0.98, -0.78);
    trackAndAdd(new THREE.BoxGeometry(0.18, 0.46, 1.1), stripeMat, 0, 1.08, -1.25, false);
    // Tall twin-element DRS rear wing
    trackStockWing(new THREE.BoxGeometry(0.1, 0.88, 0.36), darkTrimMat, -0.32, 1.0, -1.96, false);
    trackStockWing(new THREE.BoxGeometry(0.1, 0.88, 0.36), darkTrimMat, 0.32, 1.0, -1.96, false);
    trackStockWing(new THREE.BoxGeometry(2.22, 0.1, 0.46), paintMat, 0, 1.38, -2.02);
    trackStockWing(new THREE.BoxGeometry(2.22, 0.08, 0.26), stripeMat, 0, 1.54, -2.08, false);
    trackStockWing(new THREE.BoxGeometry(0.08, 0.66, 0.62), darkTrimMat, -1.12, 1.36, -2.02, false);
    trackStockWing(new THREE.BoxGeometry(0.08, 0.66, 0.62), darkTrimMat, 1.12, 1.36, -2.02, false);
    // Central F1 flashing rain taillight
    trackAndAdd(new THREE.BoxGeometry(0.24, 0.24, 0.12), taillightMat, 0, 0.56, -2.14, false);
  } else if (carId === 'starlight-gt') {
    // Royal violet & gold plasma hyper-GT with bubble canopy, twin aero fins & halo taillights!
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-2.22, 0.0);
    bodyShape.lineTo(2.28, 0.0);
    bodyShape.lineTo(2.12, 0.34);
    bodyShape.lineTo(0.85, 0.66);
    bodyShape.lineTo(-0.95, 0.72);
    bodyShape.lineTo(-2.16, 0.52);
    bodyShape.closePath();
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 2.22,
      bevelEnabled: true,
      bevelSize: 0.07,
      bevelThickness: 0.07,
      bevelSegments: 2,
    });
    bodyGeo.translate(0, 0, -1.11);
    bodyGeo.rotateY(Math.PI / 2);
    trackAndAdd(bodyGeo, paintMat, 0, 0.36, 0);

    // Gold ground-effect splitter, skirts & central plasma spine
    trackAndAdd(new THREE.BoxGeometry(2.38, 0.1, 4.62), darkTrimMat, 0, 0.3, 0, false);
    trackAndAdd(new THREE.BoxGeometry(0.26, 0.08, 4.44), stripeMat, 0, 1.05, -0.05, false);
    trackAndAdd(new THREE.BoxGeometry(2.36, 0.07, 0.22), stripeMat, 0, 0.36, 2.24, false);
    // Sculpted glass jet bubble canopy
    const canopyGeo = new THREE.SphereGeometry(0.95, 14, 10);
    const canopy = trackAndAdd(canopyGeo, glassMat, 0, 0.96, 0.04);
    canopy.scale.set(0.88, 0.5, 1.48);
    // Floating twin swan-neck gold aero fins
    trackStockWing(new THREE.BoxGeometry(0.12, 0.56, 1.2), stripeMat, -0.84, 1.18, -1.68, false);
    trackStockWing(new THREE.BoxGeometry(0.12, 0.56, 1.2), stripeMat, 0.84, 1.18, -1.68, false);
    const starWing = trackStockWing(new THREE.BoxGeometry(2.44, 0.1, 0.48), paintMat, 0, 1.48, -2.02);
    starWing.rotation.x = 0.08;
    trackStockWing(new THREE.BoxGeometry(2.48, 0.06, 0.14), headlightMat, 0, 1.54, -2.18, false);
    // Glowing diamond front blades & twin halo ring taillights
    trackAndAdd(new THREE.BoxGeometry(0.68, 0.12, 0.12), headlightMat, -0.68, 0.62, 2.28, false);
    trackAndAdd(new THREE.BoxGeometry(0.68, 0.12, 0.12), headlightMat, 0.68, 0.62, 2.28, false);
    const haloTailGeo = new THREE.TorusGeometry(0.24, 0.06, 8, 16);
    trackAndAdd(haloTailGeo, taillightMat, -0.68, 0.72, -2.26, false);
    trackAndAdd(haloTailGeo.clone(), taillightMat, 0.68, 0.72, -2.26, false);
  } else if (carId === 'phantom-drift') {
    // Stealth fighter wedge with mint plasma splitters & V-tail fins
    const wedge = new THREE.Shape();
    wedge.moveTo(-2.18, 0);
    wedge.lineTo(2.38, 0);
    wedge.lineTo(1.75, 0.34);
    wedge.lineTo(0.2, 0.72);
    wedge.lineTo(-1.35, 0.68);
    wedge.lineTo(-2.18, 0.44);
    wedge.closePath();
    const wedgeGeo = new THREE.ExtrudeGeometry(wedge, {
      depth: 2.28,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
    });
    wedgeGeo.translate(0, 0, -1.14);
    wedgeGeo.rotateY(Math.PI / 2);
    trackAndAdd(wedgeGeo, paintMat, 0, 0.34, 0);

    // Wide stealth floorplate & glowing mint edge rails
    trackAndAdd(new THREE.BoxGeometry(2.44, 0.1, 4.65), darkTrimMat, 0, 0.28, 0.05, false);
    trackAndAdd(new THREE.BoxGeometry(0.1, 0.07, 4.4), stripeMat, -1.2, 0.34, 0.04, false);
    trackAndAdd(new THREE.BoxGeometry(0.1, 0.07, 4.4), stripeMat, 1.2, 0.34, 0.04, false);
    trackAndAdd(new THREE.BoxGeometry(2.34, 0.06, 0.2), stripeMat, 0, 0.34, 2.34, false);
    // Faceted stealth glass canopy
    const fCab = new THREE.ConeGeometry(1.05, 2.4, 4);
    fCab.rotateX(-Math.PI / 2);
    fCab.rotateZ(Math.PI / 4);
    const cab = trackAndAdd(fCab, glassMat, 0, 0.96, 0.08);
    cab.scale.set(0.95, 0.46, 1.0);
    // Twin angled V-tail stealth stabilizer fins
    const finL = trackStockWing(new THREE.BoxGeometry(0.12, 0.85, 1.15), paintMat, -0.78, 1.12, -1.68, false);
    finL.rotation.z = 0.42;
    const finR = trackStockWing(new THREE.BoxGeometry(0.12, 0.85, 1.15), paintMat, 0.78, 1.12, -1.68, false);
    finR.rotation.z = -0.42;
    trackStockWing(new THREE.BoxGeometry(0.08, 0.75, 0.14), stripeMat, -0.94, 1.12, -2.18, false).rotation.z = 0.42;
    trackStockWing(new THREE.BoxGeometry(0.08, 0.75, 0.14), stripeMat, 0.94, 1.12, -2.18, false).rotation.z = -0.42;
    // Recessed chevron light blades
    trackAndAdd(new THREE.BoxGeometry(0.62, 0.1, 0.1), headlightMat, -0.68, 0.56, 2.22, false);
    trackAndAdd(new THREE.BoxGeometry(0.62, 0.1, 0.1), headlightMat, 0.68, 0.56, 2.22, false);
    trackAndAdd(new THREE.BoxGeometry(2.12, 0.1, 0.1), taillightMat, 0, 0.66, -2.2, false);
  } else if (carId === 'magma-buggy') {
    // Volcanic desert dune interceptor with open roll-cage & molten rear core!
    trackAndAdd(new THREE.BoxGeometry(2.04, 0.56, 4.18), paintMat, 0, 0.82, 0);
    trackAndAdd(new THREE.BoxGeometry(2.38, 0.18, 0.62), darkTrimMat, 0, 0.7, 2.18, false);
    trackAndAdd(new THREE.BoxGeometry(1.72, 0.12, 0.3), stripeMat, 0, 0.82, 2.38, false);
    // Molded angled hood + dual vents
    const mHood = trackAndAdd(new THREE.BoxGeometry(1.76, 0.24, 1.38), paintMat, 0, 1.08, 1.24);
    mHood.rotation.x = 0.16;
    trackAndAdd(new THREE.BoxGeometry(0.28, 0.08, 1.05), stripeMat, -0.44, 1.22, 1.2, false);
    trackAndAdd(new THREE.BoxGeometry(0.28, 0.08, 1.05), stripeMat, 0.44, 1.22, 1.2, false);
    // Open angular tubular roll-cage
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.88, 0.14), stripeMat, -0.78, 1.44, 0.55, false);
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.88, 0.14), stripeMat, 0.78, 1.44, 0.55, false);
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.92, 0.14), darkTrimMat, -0.78, 1.44, -0.68, false);
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.92, 0.14), darkTrimMat, 0.78, 1.44, -0.68, false);
    trackAndAdd(new THREE.BoxGeometry(1.72, 0.14, 1.32), darkTrimMat, 0, 1.88, -0.06, false);
    trackAndAdd(new THREE.BoxGeometry(1.36, 0.48, 0.95), glassMat, 0, 1.4, 0.05, false);
    // Glowing molten reactor engine block in open rear bed
    trackAndAdd(new THREE.IcosahedronGeometry(0.46, 0), amberMat, 0, 1.26, -1.35, false);
    trackAndAdd(new THREE.BoxGeometry(1.36, 0.18, 1.15), darkTrimMat, 0, 1.04, -1.38, false);
    // Roof floodlight bar
    trackAndAdd(new THREE.BoxGeometry(1.42, 0.16, 0.18), headlightMat, 0, 2.02, 0.52, false);
    // Heavy rear skid & slanted magma taillights
    trackAndAdd(new THREE.BoxGeometry(2.14, 0.24, 0.3), darkTrimMat, 0, 0.72, -2.14, false);
    trackAndAdd(new THREE.BoxGeometry(0.56, 0.18, 0.12), headlightMat, -0.62, 0.94, 2.1, false);
    trackAndAdd(new THREE.BoxGeometry(0.56, 0.18, 0.12), headlightMat, 0.62, 0.94, 2.1, false);
    trackAndAdd(new THREE.BoxGeometry(0.58, 0.22, 0.12), taillightMat, -0.64, 0.98, -2.12, false);
    trackAndAdd(new THREE.BoxGeometry(0.58, 0.22, 0.12), taillightMat, 0.64, 0.98, -2.12, false);
  } else if (carId === 'aurora-valkyrie') {
    // Swept pearl Le Mans prototype with shark fin & cyan aurora wing
    const aero = new THREE.Shape();
    aero.moveTo(-2.3, 0);
    aero.lineTo(2.42, 0);
    aero.lineTo(2.16, 0.28);
    aero.lineTo(1.2, 0.56);
    aero.lineTo(-0.55, 0.64);
    aero.lineTo(-2.24, 0.48);
    aero.closePath();
    const aeroGeo = new THREE.ExtrudeGeometry(aero, {
      depth: 1.98,
      bevelEnabled: true,
      bevelSize: 0.08,
      bevelThickness: 0.08,
      bevelSegments: 2,
    });
    aeroGeo.translate(0, 0, -0.99);
    aeroGeo.rotateY(Math.PI / 2);
    trackAndAdd(aeroGeo, paintMat, 0, 0.3, 0);

    // Sculpted wheel-arch pods
    trackAndAdd(new THREE.BoxGeometry(0.46, 0.42, 1.5), paintMat, -0.96, 0.54, 1.24);
    trackAndAdd(new THREE.BoxGeometry(0.46, 0.42, 1.5), paintMat, 0.96, 0.54, 1.24);
    trackAndAdd(new THREE.BoxGeometry(0.48, 0.46, 1.65), paintMat, -0.98, 0.58, -1.24);
    trackAndAdd(new THREE.BoxGeometry(0.48, 0.46, 1.65), paintMat, 0.98, 0.58, -1.24);
    trackAndAdd(new THREE.BoxGeometry(2.42, 0.09, 4.72), darkTrimMat, 0, 0.26, 0.04, false);
    // Fighter bubble canopy + sleek central LMP shark fin
    const aCan = new THREE.SphereGeometry(0.82, 12, 8);
    trackAndAdd(aCan, glassMat, 0, 0.9, 0.24).scale.set(0.82, 0.52, 1.48);
    trackAndAdd(new THREE.BoxGeometry(0.1, 0.62, 1.75), paintMat, 0, 1.06, -1.2, false);
    trackAndAdd(new THREE.BoxGeometry(0.12, 0.14, 1.85), stripeMat, 0, 1.38, -1.2, false);
    // Wide swan-neck glowing aurora wing
    trackStockWing(new THREE.BoxGeometry(0.08, 0.54, 0.38), darkTrimMat, -0.58, 1.18, -1.96, false);
    trackStockWing(new THREE.BoxGeometry(0.08, 0.54, 0.38), darkTrimMat, 0.58, 1.18, -1.96, false);
    trackStockWing(new THREE.BoxGeometry(2.46, 0.09, 0.46), paintMat, 0, 1.44, -2.1, false);
    trackStockWing(new THREE.BoxGeometry(2.5, 0.06, 0.14), headlightMat, 0, 1.48, -2.28, false);
    trackAndAdd(new THREE.BoxGeometry(2.16, 0.09, 0.1), headlightMat, 0, 0.5, 2.38, false);
    trackAndAdd(new THREE.BoxGeometry(2.2, 0.1, 0.1), taillightMat, 0, 0.64, -2.32, false);
  } else if (carId === 'solaris-ronin') {
    // Wide-body crimson-gold cyberpunk samurai aero GT
    const rBody = new THREE.Shape();
    rBody.moveTo(-2.26, 0);
    rBody.lineTo(2.32, 0);
    rBody.lineTo(2.08, 0.38);
    rBody.lineTo(0.45, 0.72);
    rBody.lineTo(-1.1, 0.74);
    rBody.lineTo(-2.2, 0.52);
    rBody.closePath();
    const rGeo = new THREE.ExtrudeGeometry(rBody, {
      depth: 2.36,
      bevelEnabled: true,
      bevelSize: 0.06,
      bevelThickness: 0.06,
      bevelSegments: 2,
    });
    rGeo.translate(0, 0, -1.18);
    rGeo.rotateY(Math.PI / 2);
    trackAndAdd(rGeo, paintMat, 0, 0.34, 0);

    // Aggressive golden aero splitter + side canards
    trackAndAdd(new THREE.BoxGeometry(2.58, 0.09, 0.52), darkTrimMat, 0, 0.28, 2.28, false);
    trackAndAdd(new THREE.BoxGeometry(2.6, 0.06, 0.14), stripeMat, 0, 0.33, 2.48, false);
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.16, 0.72), stripeMat, -1.26, 0.5, 1.88, false);
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.16, 0.72), stripeMat, 1.26, 0.5, 1.88, false);
    // Low tinted canopy with golden katana roof spine
    trackAndAdd(new THREE.BoxGeometry(1.56, 0.44, 1.65), glassMat, 0, 1.12, -0.1, false);
    trackAndAdd(new THREE.BoxGeometry(1.42, 0.1, 1.1), paintMat, 0, 1.38, -0.15, false);
    trackAndAdd(new THREE.BoxGeometry(0.16, 0.22, 3.6), stripeMat, 0, 1.46, -0.58, false);
    // Giant samurai dual-blade rear GT wing
    trackStockWing(new THREE.BoxGeometry(0.1, 0.76, 0.42), stripeMat, -0.82, 1.18, -1.92, false);
    trackStockWing(new THREE.BoxGeometry(0.1, 0.76, 0.42), stripeMat, 0.82, 1.18, -1.92, false);
    const rWing = trackStockWing(new THREE.BoxGeometry(2.74, 0.1, 0.54), darkTrimMat, 0, 1.56, -2.02);
    rWing.rotation.x = 0.08;
    trackStockWing(new THREE.BoxGeometry(2.76, 0.06, 0.14), stripeMat, 0, 1.62, -2.2, false);
    // Slotted golden headlight & cyber taillight bars
    trackAndAdd(new THREE.BoxGeometry(0.76, 0.1, 0.1), headlightMat, -0.78, 0.62, 2.34, false);
    trackAndAdd(new THREE.BoxGeometry(0.76, 0.1, 0.1), headlightMat, 0.78, 0.62, 2.34, false);
    trackAndAdd(new THREE.BoxGeometry(0.84, 0.12, 0.1), taillightMat, -0.76, 0.74, -2.26, false);
    trackAndAdd(new THREE.BoxGeometry(0.84, 0.12, 0.1), taillightMat, 0.76, 0.74, -2.26, false);
  } else if (carId === 'celestial-apex') {
    // Crown-jewel sapphire & radiant gold reactor hypercar with hovering energy ring!
    const cBody = new THREE.Shape();
    cBody.moveTo(-2.36, 0);
    cBody.lineTo(2.48, 0);
    cBody.lineTo(2.18, 0.3);
    cBody.lineTo(0.85, 0.62);
    cBody.lineTo(-0.98, 0.7);
    cBody.lineTo(-2.26, 0.46);
    cBody.closePath();
    const cGeo = new THREE.ExtrudeGeometry(cBody, {
      depth: 2.18,
      bevelEnabled: true,
      bevelSize: 0.09,
      bevelThickness: 0.09,
      bevelSegments: 2,
    });
    cGeo.translate(0, 0, -1.09);
    cGeo.rotateY(Math.PI / 2);
    trackAndAdd(cGeo, paintMat, 0, 0.34, 0);

    // Floating side halo skirts
    trackAndAdd(new THREE.BoxGeometry(0.24, 0.22, 3.3), stripeMat, -1.24, 0.42, -0.05, false);
    trackAndAdd(new THREE.BoxGeometry(0.24, 0.22, 3.3), stripeMat, 1.24, 0.42, -0.05, false);
    trackAndAdd(new THREE.BoxGeometry(2.58, 0.09, 4.78), darkTrimMat, 0, 0.26, 0.04, false);
    // Gold tri-plane sculpted nose crown
    trackAndAdd(new THREE.BoxGeometry(2.48, 0.07, 0.32), stripeMat, 0, 0.34, 2.38, false);
    trackAndAdd(new THREE.BoxGeometry(0.24, 0.08, 4.35), stripeMat, 0, 1.0, 0.02, false);
    // Crystal sapphire canopy dome
    const cDome = new THREE.SphereGeometry(0.92, 12, 8);
    trackAndAdd(cDome, glassMat, 0, 0.96, 0.14).scale.set(0.88, 0.52, 1.56);
    // Iconic hovering golden reactor ring between twin crescent rear fins
    const reactorGeo = new THREE.TorusGeometry(0.56, 0.085, 8, 20);
    trackAndAdd(reactorGeo, headlightMat, 0, 1.28, -2.02, false);
    const finCL = trackStockWing(new THREE.BoxGeometry(0.14, 0.72, 1.38), paintMat, -0.96, 1.24, -1.7, false);
    finCL.rotation.z = 0.22;
    const finCR = trackStockWing(new THREE.BoxGeometry(0.14, 0.72, 1.38), paintMat, 0.96, 1.24, -1.7, false);
    finCR.rotation.z = -0.22;
    trackStockWing(new THREE.BoxGeometry(2.62, 0.08, 0.36), stripeMat, 0, 1.62, -2.06, false);
    // Star-beam front & triple rear lightbars
    trackAndAdd(new THREE.BoxGeometry(0.88, 0.11, 0.1), headlightMat, -0.68, 0.58, 2.4, false);
    trackAndAdd(new THREE.BoxGeometry(0.88, 0.11, 0.1), headlightMat, 0.68, 0.58, 2.4, false);
    trackAndAdd(new THREE.BoxGeometry(2.26, 0.08, 0.1), taillightMat, 0, 0.56, -2.32, false);
    trackAndAdd(new THREE.BoxGeometry(2.04, 0.08, 0.1), taillightMat, 0, 0.76, -2.32, false);
  } else if (carId === 'nebula-phantom') {
    // Cosmic violet/magenta twin-wing hyper-wedge
    const nShape = new THREE.Shape();
    nShape.moveTo(-2.34, 0);
    nShape.lineTo(2.5, 0);
    nShape.lineTo(2.06, 0.3);
    nShape.lineTo(0.42, 0.72);
    nShape.lineTo(-1.12, 0.68);
    nShape.lineTo(-2.34, 0.44);
    nShape.closePath();
    const nGeo = new THREE.ExtrudeGeometry(nShape, {
      depth: 2.32,
      bevelEnabled: true,
      bevelSize: 0.07,
      bevelThickness: 0.07,
      bevelSegments: 2,
    });
    nGeo.translate(0, 0, -1.16);
    nGeo.rotateY(Math.PI / 2);
    trackAndAdd(nGeo, paintMat, 0, 0.32, 0);
    trackAndAdd(new THREE.BoxGeometry(2.58, 0.09, 4.8), darkTrimMat, 0, 0.26, 0.04, false);
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.07, 4.5), stripeMat, -1.25, 0.32, 0.04, false);
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.07, 4.5), stripeMat, 1.25, 0.32, 0.04, false);
    const nCan = new THREE.SphereGeometry(0.88, 12, 8);
    trackAndAdd(nCan, glassMat, 0, 0.96, 0.12).scale.set(0.88, 0.48, 1.62);
    // Swept twin magenta cosmic wings (properly swept backward toward outer tips)
    for (const s of [-1, 1]) {
      const w = trackStockWing(new THREE.BoxGeometry(1.18, 0.09, 1.45), stripeMat, s * 1.12, 1.16, -1.68, false);
      w.rotation.z = s * 0.28;
      w.rotation.y = s * 0.18;
      trackStockWing(new THREE.BoxGeometry(0.1, 0.65, 1.28), paintMat, s * 0.72, 1.16, -1.68, false);
    }
    trackStockWing(new THREE.BoxGeometry(2.68, 0.09, 0.36), headlightMat, 0, 1.56, -2.14, false);
    trackAndAdd(new THREE.BoxGeometry(2.2, 0.1, 0.1), headlightMat, 0, 0.52, 2.42, false);
    trackAndAdd(new THREE.BoxGeometry(2.3, 0.12, 0.1), taillightMat, 0, 0.68, -2.32, false);
  } else if (carId === 'chrono-hyperion') {
    // Obsidian/turquoise/rose-gold finned hypercar
    const chShape = new THREE.Shape();
    chShape.moveTo(-2.36, 0);
    chShape.lineTo(2.48, 0);
    chShape.lineTo(2.14, 0.32);
    chShape.lineTo(0.75, 0.66);
    chShape.lineTo(-0.85, 0.72);
    chShape.lineTo(-2.28, 0.5);
    chShape.closePath();
    const chGeo = new THREE.ExtrudeGeometry(chShape, {
      depth: 2.24,
      bevelEnabled: true,
      bevelSize: 0.08,
      bevelThickness: 0.08,
      bevelSegments: 2,
    });
    chGeo.translate(0, 0, -1.12);
    chGeo.rotateY(Math.PI / 2);
    trackAndAdd(chGeo, paintMat, 0, 0.32, 0);
    trackAndAdd(new THREE.BoxGeometry(2.62, 0.09, 4.82), darkTrimMat, 0, 0.26, 0.05, false);
    trackAndAdd(new THREE.BoxGeometry(0.22, 0.08, 4.58), stripeMat, 0, 1.04, 0, false);
    trackAndAdd(new THREE.SphereGeometry(0.9, 12, 8), glassMat, 0, 0.96, 0.18).scale.set(0.84, 0.5, 1.54);
    // Chrono dial-ring turbine behind cockpit
    const dialGeo = new THREE.TorusGeometry(0.58, 0.07, 6, 20);
    trackAndAdd(dialGeo, stripeMat, 0, 1.32, -1.96, false);
    const dialInner = new THREE.TorusGeometry(0.36, 0.05, 6, 16);
    trackAndAdd(dialInner, amberMat, 0, 1.32, -1.98, false);
    for (const s of [-1, 1]) {
      trackAndAdd(new THREE.BoxGeometry(0.1, 0.68, 1.65), stripeMat, s * 1.04, 1.06, -1.52, false);
      trackAndAdd(new THREE.BoxGeometry(0.12, 0.16, 2.2), amberMat, s * 1.24, 0.42, 0.18, false);
    }
    trackAndAdd(new THREE.BoxGeometry(0.86, 0.1, 0.1), headlightMat, -0.72, 0.56, 2.42, false);
    trackAndAdd(new THREE.BoxGeometry(0.86, 0.1, 0.1), headlightMat, 0.72, 0.56, 2.42, false);
    trackAndAdd(new THREE.BoxGeometry(2.28, 0.1, 0.1), taillightMat, 0, 0.68, -2.34, false);
  } else if (carId === 'omega-sovereign') {
    // White, crimson & radiant gold flagship with dual halo rings!
    const oShape = new THREE.Shape();
    oShape.moveTo(-2.4, 0);
    oShape.lineTo(2.56, 0);
    oShape.lineTo(2.24, 0.34);
    oShape.lineTo(0.88, 0.68);
    oShape.lineTo(-0.92, 0.76);
    oShape.lineTo(-2.34, 0.52);
    oShape.closePath();
    const oGeo = new THREE.ExtrudeGeometry(oShape, {
      depth: 2.34,
      bevelEnabled: true,
      bevelSize: 0.09,
      bevelThickness: 0.09,
      bevelSegments: 2,
    });
    oGeo.translate(0, 0, -1.17);
    oGeo.rotateY(Math.PI / 2);
    trackAndAdd(oGeo, paintMat, 0, 0.32, 0);
    trackAndAdd(new THREE.BoxGeometry(2.68, 0.09, 4.9), darkTrimMat, 0, 0.26, 0.05, false);
    trackAndAdd(new THREE.BoxGeometry(0.32, 0.08, 4.65), stripeMat, 0, 1.08, 0.02, false);
    trackAndAdd(new THREE.BoxGeometry(0.18, 0.16, 4.2), taillightMat, -1.28, 0.44, -0.02, false);
    trackAndAdd(new THREE.BoxGeometry(0.18, 0.16, 4.2), taillightMat, 1.28, 0.44, -0.02, false);
    trackAndAdd(new THREE.SphereGeometry(0.95, 14, 10), glassMat, 0, 1.0, 0.18).scale.set(0.88, 0.52, 1.56);
    // Iconic dual hovering golden halo rings at the rear
    trackAndAdd(new THREE.TorusGeometry(0.72, 0.09, 8, 22), stripeMat, 0, 1.38, -2.1, false);
    trackAndAdd(new THREE.TorusGeometry(0.46, 0.06, 8, 18), taillightMat, 0, 1.38, -2.14, false);
    // Sovereign triple crown wings
    for (const s of [-1, 1]) {
      const f = trackStockWing(new THREE.BoxGeometry(0.14, 0.86, 1.65), stripeMat, s * 1.12, 1.34, -1.78, false);
      f.rotation.z = s * -0.24;
    }
    trackStockWing(new THREE.BoxGeometry(2.94, 0.09, 0.44), stripeMat, 0, 1.72, -2.14, false);
    trackAndAdd(new THREE.BoxGeometry(2.4, 0.1, 0.1), headlightMat, 0, 0.56, 2.52, false);
    trackAndAdd(new THREE.BoxGeometry(2.38, 0.12, 0.1), taillightMat, 0, 0.68, -2.38, false);
  } else if (carId === 'apex-monarch') {
    // Owner-Exclusive Apex Monarch: Obsidian & brushed imperial gold wedge with floating golden crown reactor!
    const mShape = new THREE.Shape();
    mShape.moveTo(-2.46, 0);
    mShape.lineTo(2.62, 0);
    mShape.lineTo(2.26, 0.32);
    mShape.lineTo(0.92, 0.68);
    mShape.lineTo(-0.98, 0.78);
    mShape.lineTo(-2.38, 0.52);
    mShape.closePath();
    const mGeo = new THREE.ExtrudeGeometry(mShape, {
      depth: 2.38,
      bevelEnabled: true,
      bevelSize: 0.09,
      bevelThickness: 0.09,
      bevelSegments: 2,
    });
    mGeo.translate(0, 0, -1.19);
    mGeo.rotateY(Math.PI / 2);
    trackAndAdd(mGeo, paintMat, 0, 0.32, 0);

    // Wide imperial gold ground-effect blades & sculpted front crown splitter
    trackAndAdd(new THREE.BoxGeometry(2.74, 0.09, 5.0), darkTrimMat, 0, 0.25, 0.04, false);
    trackAndAdd(new THREE.BoxGeometry(2.66, 0.07, 0.32), stripeMat, 0, 0.33, 2.48, false);
    trackAndAdd(new THREE.BoxGeometry(0.18, 0.14, 4.42), stripeMat, -1.32, 0.38, 0, false);
    trackAndAdd(new THREE.BoxGeometry(0.18, 0.14, 4.42), stripeMat, 1.32, 0.38, 0, false);
    // Gold central spine + panoramic armored canopy
    trackAndAdd(new THREE.BoxGeometry(0.36, 0.08, 4.78), stripeMat, 0, 1.1, -0.02, false);
    trackAndAdd(new THREE.SphereGeometry(0.96, 14, 10), glassMat, 0, 1.0, 0.16).scale.set(0.9, 0.5, 1.62);
    // Triple imperial golden crown rings at rear
    trackAndAdd(new THREE.TorusGeometry(0.76, 0.09, 8, 24), stripeMat, 0, 1.42, -2.14, false);
    trackAndAdd(new THREE.TorusGeometry(0.5, 0.065, 8, 18), amberMat, 0, 1.42, -2.18, false);
    trackAndAdd(new THREE.OctahedronGeometry(0.24, 0), headlightMat, 0, 1.42, -2.16, false);
    // Swept monarch golden wings + V-fins
    for (const s of [-1, 1]) {
      const f = trackStockWing(new THREE.BoxGeometry(0.16, 0.92, 1.78), stripeMat, s * 1.16, 1.36, -1.8, false);
      f.rotation.z = s * -0.26;
      const canard = trackAndAdd(new THREE.BoxGeometry(0.38, 0.09, 0.58), stripeMat, s * 1.24, 0.52, 1.88, false);
      canard.rotation.z = s * 0.22;
    }
    trackStockWing(new THREE.BoxGeometry(3.04, 0.09, 0.48), stripeMat, 0, 1.78, -2.16, false);
    // Glowing golden blade headlights & twin quad taillights
    trackAndAdd(new THREE.BoxGeometry(0.95, 0.11, 0.1), headlightMat, -0.74, 0.56, 2.54, false);
    trackAndAdd(new THREE.BoxGeometry(0.95, 0.11, 0.1), headlightMat, 0.74, 0.56, 2.54, false);
    trackAndAdd(new THREE.BoxGeometry(2.44, 0.12, 0.1), taillightMat, 0, 0.68, -2.42, false);
    trackAndAdd(new THREE.BoxGeometry(2.14, 0.08, 0.1), amberMat, 0, 0.84, -2.42, false);
  } else {
    // Delivery Pickup: lifted rugged utility truck with cargo bed, bull bar & roof lights!
    trackAndAdd(new THREE.BoxGeometry(2.14, 0.64, 4.56), paintMat, 0, 0.94, 0);
    trackAndAdd(new THREE.BoxGeometry(1.78, 0.18, 1.72), darkTrimMat, 0, 1.24, -1.24, false);
    trackAndAdd(new THREE.BoxGeometry(1.1, 0.62, 0.95), amberMat, -0.22, 1.54, -1.36);
    trackAndAdd(new THREE.BoxGeometry(0.55, 0.44, 0.6), stripeMat, 0.52, 1.44, -1.05);
    trackAndAdd(new THREE.BoxGeometry(1.96, 0.86, 1.66), paintMat, 0, 1.66, 0.48);
    trackAndAdd(new THREE.BoxGeometry(1.88, 0.46, 1.42), glassMat, 0, 1.68, 0.54, false);
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.88, 0.14), darkTrimMat, -0.82, 1.68, -0.45);
    trackAndAdd(new THREE.BoxGeometry(0.14, 0.88, 0.14), darkTrimMat, 0.82, 1.68, -0.45);
    trackAndAdd(new THREE.BoxGeometry(1.76, 0.14, 0.14), darkTrimMat, 0, 2.12, -0.45);
    trackAndAdd(new THREE.BoxGeometry(0.26, 0.16, 0.2), amberMat, -0.5, 2.14, 1.05, false);
    trackAndAdd(new THREE.BoxGeometry(0.26, 0.16, 0.2), amberMat, 0, 2.14, 1.05, false);
    trackAndAdd(new THREE.BoxGeometry(0.26, 0.16, 0.2), amberMat, 0.5, 2.14, 1.05, false);
    trackAndAdd(new THREE.BoxGeometry(2.26, 0.42, 0.28), darkTrimMat, 0, 0.72, 2.34);
    trackAndAdd(new THREE.BoxGeometry(1.5, 0.34, 0.14), chromeMat, 0, 1.05, 2.42, false);
    trackAndAdd(new THREE.BoxGeometry(2.26, 0.14, 1.9), darkTrimMat, 0, 0.5, 0.38, false);
    trackAndAdd(new THREE.BoxGeometry(2.18, 0.16, 4.4), stripeMat, 0, 0.96, 0, false);

    trackAndAdd(new THREE.BoxGeometry(0.46, 0.26, 0.12), headlightMat, -0.74, 0.98, 2.28, false);
    trackAndAdd(new THREE.BoxGeometry(0.46, 0.26, 0.12), headlightMat, 0.74, 0.98, 2.28, false);
    trackAndAdd(new THREE.BoxGeometry(0.28, 0.42, 0.12), taillightMat, -0.9, 0.96, -2.28, false);
    trackAndAdd(new THREE.BoxGeometry(0.28, 0.42, 0.12), taillightMat, 0.9, 0.96, -2.28, false);
  }

  // Twin exhaust pipes (all models)
  const isLifted = isTruck || isMagma;
  const pipeGeo = new THREE.CylinderGeometry(isLifted ? 0.15 : 0.13, isLifted ? 0.15 : 0.13, 0.34, 6);
  pipeGeo.rotateX(Math.PI / 2);
  const pipeZ = isLifted ? -2.22 : isCelestial || isAurora || isRonin ? -2.34 : -2.22;
  const pipeY = isLifted ? 0.62 : isFormula ? 0.46 : 0.42;
  const pipeSpread = isFormula ? 0.28 : 0.48;
  const pipeL = new THREE.Mesh(pipeGeo, exhaustMat);
  pipeL.position.set(-pipeSpread, pipeY, pipeZ);
  const pipeR = new THREE.Mesh(pipeGeo, exhaustMat);
  pipeR.position.set(pipeSpread, pipeY, pipeZ);
  bodyGroup.add(pipeL, pipeR);
  disposables.push(pipeGeo);

  // Twin Boost Exhaust Flames
  const flameGroup = new THREE.Group();
  const outerFlameGeo = new THREE.ConeGeometry(0.26, 1.9, 6);
  outerFlameGeo.rotateX(-Math.PI / 2);
  outerFlameGeo.translate(0, 0, -0.94);
  const innerFlameGeo = new THREE.ConeGeometry(0.14, 1.2, 6);
  innerFlameGeo.rotateX(-Math.PI / 2);
  innerFlameGeo.translate(0, 0, -0.58);

  const outerMat = new THREE.MeshBasicMaterial({
    color: isMonarch || isOmega || isCelestial
      ? 0xfde047
      : isNebula
        ? 0xe879f9
        : isChrono
          ? 0x2dd4bf
          : isRonin
            ? 0xf59e0b
            : isPhantom
              ? 0x2dd4bf
              : isAurora
                ? 0x38bdf8
                : isMagma
                  ? 0xf97316
                  : isStarlight
                    ? 0xc084fc
                    : 0x0ea5e9,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: isMonarch
      ? 0xffffff
      : isOmega
        ? 0xf43f5e
        : isNebula
          ? 0x67e8f9
          : isChrono
            ? 0xfde047
            : isCelestial || isRonin || isStarlight
              ? 0xfacc15
              : isPhantom
                ? 0x99f6e4
                : 0xf97316,
    transparent: true,
    opacity: 0.97,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const outerLeft = new THREE.Mesh(outerFlameGeo, outerMat);
  outerLeft.position.set(-pipeSpread, pipeY, pipeZ - 0.12);
  const outerRight = new THREE.Mesh(outerFlameGeo, outerMat);
  outerRight.position.set(pipeSpread, pipeY, pipeZ - 0.12);
  const innerLeft = new THREE.Mesh(innerFlameGeo, innerMat);
  innerLeft.position.set(-pipeSpread, pipeY, pipeZ - 0.12);
  const innerRight = new THREE.Mesh(innerFlameGeo, innerMat);
  innerRight.position.set(pipeSpread, pipeY, pipeZ - 0.12);

  flameGroup.add(outerLeft, outerRight, innerLeft, innerRight);
  flameGroup.visible = false;
  bodyGroup.add(flameGroup);
  disposables.push(outerFlameGeo, innerFlameGeo, outerMat, innerMat);

  // 4 Turning & Spinning Wheels (optimized 10 segments for crisp silhouette & fast 120 FPS)
  const wheelRad = isLifted ? 0.56 : 0.44;
  const wheelW = isLifted ? 0.46 : isFormula ? 0.44 : 0.36;
  const tireGeo = new THREE.CylinderGeometry(wheelRad, wheelRad, wheelW, 10);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelRad * 0.58, wheelRad * 0.58, wheelW + 0.04, 6);
  rimGeo.rotateZ(Math.PI / 2);
  disposables.push(tireGeo, rimGeo);

  const buildWheel = (isRear: boolean): THREE.Mesh => {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
    if (isRear) {
      tire.scale.set(isMuscle || isFormula || isRonin || isCelestial || isMonarch ? 1.26 : 1.14, 1.04, 1.04);
    }
    tire.castShadow = true;
    return tire;
  };

  const halfTrack = isLifted
    ? 1.18
    : isFormula || isRonin || isCelestial || isMonarch
      ? 1.24
      : isStarlight || isAurora || isPhantom
        ? 1.16
        : isMuscle
          ? 1.12
          : 1.05;
  const wheelZFront = isLifted ? 1.44 : isFormula || isCelestial || isAurora || isMonarch ? 1.46 : 1.26;
  const wheelZRear = isLifted ? -1.42 : isFormula || isCelestial || isAurora || isMonarch ? -1.44 : -1.26;

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-halfTrack, wheelRad, wheelZFront);
  const flWheel = buildWheel(false);
  frontLeftPivot.add(flWheel);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(halfTrack, wheelRad, wheelZFront);
  const frWheel = buildWheel(false);
  frontRightPivot.add(frWheel);

  const rlWheel = buildWheel(true);
  rlWheel.position.set(-halfTrack, wheelRad + 0.01, wheelZRear);
  const rrWheel = buildWheel(true);
  rrWheel.position.set(halfTrack, wheelRad + 0.01, wheelZRear);

  bodyGroup.add(frontLeftPivot, frontRightPivot, rlWheel, rrWheel);

  // Soft radial contact shadow
  const shadowGeo = new THREE.PlaneGeometry(isTruck ? 3.6 : 3.25, isTruck ? 5.9 : 5.45);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  disposables.push(shadowGeo, shadowMat);

  // Dynamic neon underglow halo (lights up brightly on boost, HYPER-SNAP, Sky Fling & Phase Blink!)
  const glowGeo = new THREE.PlaneGeometry(isTruck ? 3.1 : 2.9, isTruck ? 5.2 : 4.9);
  glowGeo.rotateX(-Math.PI / 2);
  const underglowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    color: isMonarch || isOmega || isCelestial
      ? 0xfde047
      : isNebula
        ? 0xe879f9
        : isChrono
          ? 0x2dd4bf
          : isRonin
            ? 0xf59e0b
            : isPhantom
              ? 0x2dd4bf
              : isAurora
                ? 0x38bdf8
                : isMagma
                  ? 0xf97316
                  : isStarlight
                    ? 0xc084fc
                    : isCyber
                      ? 0x22d3ee
                      : 0x38bdf8,
    transparent: true,
    opacity: isHyperGloss || isMagma || isCyber ? 0.42 : 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowMesh = new THREE.Mesh(glowGeo, underglowMat);
  underglowMesh.position.set(0, 0.14, 0);
  bodyGroup.add(underglowMesh);
  disposables.push(glowGeo, underglowMat);

  // Pre-allocated, pre-compiled additive holographic ghost shell (ZERO shader recompilation on Phase Blink / Star Blink!)
  const ghostShellGeo = new THREE.BoxGeometry(2.35, 1.38, 4.75);
  const ghostShellMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ghostShell = new THREE.Mesh(ghostShellGeo, ghostShellMat);
  ghostShell.position.set(0, 0.78, 0);
  ghostShell.visible = false;
  bodyGroup.add(ghostShell);

  const ghostEdgeGeo = new THREE.EdgesGeometry(ghostShellGeo);
  const ghostEdgeMat = new THREE.LineBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.85,
  });
  const ghostWire = new THREE.LineSegments(ghostEdgeGeo, ghostEdgeMat);
  ghostShell.add(ghostWire);
  disposables.push(ghostShellGeo, ghostShellMat, ghostEdgeGeo, ghostEdgeMat);

  let ghostActive = false;
  const factoryPaintHex = colorHex;
  const factoryRimHex = rimMat.color.getHex();
  const savedColor = paintMat.color.clone();

  const setGhostMode = (active: boolean) => {
    if (active === ghostActive) return;
    ghostActive = active;
    ghostShell.visible = active;
    if (active) {
      paintMat.color.setHex(0x67e8f9);
      paintMat.emissive.setHex(0x0ea5e9);
      paintMat.emissiveIntensity = 0.75;
    } else {
      paintMat.color.copy(savedColor);
      paintMat.emissive.setHex(0x000000);
      paintMat.emissiveIntensity = 0;
    }
  };

  let bossActive = false;
  const bossCrownGroup = new THREE.Group();
  const bossRingGeo = new THREE.TorusGeometry(0.95, 0.08, 8, 22);
  bossRingGeo.rotateX(Math.PI / 2);
  const bossRingMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.94 });
  const bossRing = new THREE.Mesh(bossRingGeo, bossRingMat);
  bossRing.position.set(0, 2.35, 0);
  const bossSpikeGeo = new THREE.ConeGeometry(0.22, 0.72, 4);
  const bossSpikeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const bossSpikeL = new THREE.Mesh(bossSpikeGeo, bossSpikeMat);
  bossSpikeL.position.set(-0.55, 2.55, 0);
  bossSpikeL.rotation.z = 0.28;
  const bossSpikeC = new THREE.Mesh(bossSpikeGeo, bossSpikeMat);
  bossSpikeC.position.set(0, 2.75, 0);
  bossSpikeC.scale.set(1.2, 1.3, 1.2);
  const bossSpikeR = new THREE.Mesh(bossSpikeGeo, bossSpikeMat);
  bossSpikeR.position.set(0.55, 2.55, 0);
  bossSpikeR.rotation.z = -0.28;
  bossCrownGroup.add(bossRing, bossSpikeL, bossSpikeC, bossSpikeR);
  bossCrownGroup.visible = false;
  bodyGroup.add(bossCrownGroup);
  disposables.push(bossRingGeo, bossRingMat, bossSpikeGeo, bossSpikeMat);

  const setBossMode = (active: boolean) => {
    if (active === bossActive) return;
    bossActive = active;
    bossCrownGroup.visible = active;
    if (active) {
      paintMat.color.setHex(0x181024);
      stripeMat.color.setHex(0xf43f5e);
      stripeMat.emissive.setHex(0xf43f5e);
      stripeMat.emissiveIntensity = 0.78;
      rimMat.color.setHex(0xfacc15);
    } else {
      paintMat.color.copy(savedColor);
      stripeMat.color.setHex(stripeHex);
      rimMat.color.setHex(factoryRimHex);
    }
  };

  // Exact per-car rear trunk deck anchor so Garage spoilers & Shop wings never float or clip
  const rearDeckY = isTruck
    ? 1.28
    : isMagma
      ? 1.12
      : isMuscle
        ? 1.02
        : isFormula
          ? 0.72
          : isAurora
            ? 0.84
            : isNebula
              ? 0.88
              : isCelestial || isPhantom
                ? 0.90
                : isMonarch
                  ? 0.96
                  : 0.94;
  const rearMountZ = isMuscle
    ? -2.02
    : isMonarch
      ? -2.08
      : isOmega
        ? -2.04
        : isAurora
          ? -2.00
          : isCelestial || isNebula || isChrono
            ? -1.98
            : isTruck || isRonin
              ? -1.96
              : isFormula || isStarlight
                ? -1.94
                : isMagma
                  ? -1.92
                  : -1.86;

  // Optional aftermarket Carbon GT / Hyper GT spoiler anchored directly onto (0, rearDeckY, rearMountZ)
  const customWingGroup = new THREE.Group();
  customWingGroup.position.set(0, rearDeckY, rearMountZ);
  const cStrutGeo = new THREE.BoxGeometry(0.11, 0.56, 0.30);
  const cBladeGeo = new THREE.BoxGeometry(2.58, 0.10, 0.56);
  const cEndGeo = new THREE.BoxGeometry(0.08, 0.42, 0.72);
  const cMat = new THREE.MeshStandardMaterial({
    color: 0x0b1120,
    roughness: 0.25,
    metalness: 0.72,
  });
  const cAccentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const cStrutL = new THREE.Mesh(cStrutGeo, cMat);
  cStrutL.position.set(-0.66, 0.26, 0.02);
  const cStrutR = new THREE.Mesh(cStrutGeo, cMat);
  cStrutR.position.set(0.66, 0.26, 0.02);
  const cBlade = new THREE.Mesh(cBladeGeo, cMat);
  cBlade.position.set(0, 0.56, -0.06);
  cBlade.rotation.x = 0.10;
  const cEndL = new THREE.Mesh(cEndGeo, cAccentMat);
  cEndL.position.set(-1.30, 0.56, -0.06);
  const cEndR = new THREE.Mesh(cEndGeo, cAccentMat);
  cEndR.position.set(1.30, 0.56, -0.06);
  customWingGroup.add(cStrutL, cStrutR, cBlade, cEndL, cEndR);
  customWingGroup.visible = false;
  bodyGroup.add(customWingGroup);
  disposables.push(cStrutGeo, cBladeGeo, cEndGeo, cMat, cAccentMat);

  let currentSpoilerMode: CarCustomization['spoilerMode'] = 'stock';
  let hasShopRearWing = false;

  const syncWingVisibility = () => {
    if (hasShopRearWing) {
      // Equipped Shop Rear wing/accessory owns the rear deck cleanly with zero overlap
      stockWingGroup.visible = false;
      customWingGroup.visible = false;
      return;
    }
    if (currentSpoilerMode === 'carbon') {
      stockWingGroup.visible = false;
      customWingGroup.visible = true;
      customWingGroup.scale.set(1.0, 0.96, 1.0);
    } else if (currentSpoilerMode === 'tall') {
      stockWingGroup.visible = false;
      customWingGroup.visible = true;
      customWingGroup.scale.set(1.12, 1.38, 1.08);
    } else if (currentSpoilerMode === 'none') {
      stockWingGroup.visible = false;
      customWingGroup.visible = false;
    } else {
      stockWingGroup.visible = true;
      customWingGroup.visible = false;
    }
  };

  const applyCustomization = (custom?: CarCustomization) => {
    // 1. Paint color
    if (custom?.paintHex) {
      savedColor.set(custom.paintHex);
    } else {
      savedColor.setHex(factoryPaintHex);
    }
    if (!ghostActive) paintMat.color.copy(savedColor);

    // 2. Rim color
    if (custom?.rimHex) {
      rimMat.color.set(custom.rimHex);
      cAccentMat.color.set(custom.rimHex);
    } else {
      rimMat.color.setHex(factoryRimHex);
      cAccentMat.color.setHex(0x38bdf8);
    }

    // 3. Suspension stance (moves bodyGroup smoothly while wheels stay grounded cleanly!)
    const stance = custom?.stance ?? 'stock';
    const bodyDrop =
      stance === 'slammed' ? -0.18 : stance === 'lowered' ? -0.09 : stance === 'lifted' ? 0.16 : 0;
    const camber = stance === 'slammed' ? 0.16 : stance === 'lowered' ? 0.07 : 0;
    bodyGroup.position.y = bodyDrop;
    frontLeftPivot.position.y = wheelRad - bodyDrop;
    frontRightPivot.position.y = wheelRad - bodyDrop;
    rlWheel.position.y = wheelRad + 0.01 - bodyDrop;
    rrWheel.position.y = wheelRad + 0.01 - bodyDrop;
    flWheel.rotation.z = -camber;
    frWheel.rotation.z = camber;
    rlWheel.rotation.z = -camber;
    rrWheel.rotation.z = camber;

    // 4. Aftermarket spoiler upgrade visual (zero double-wing clipping)
    currentSpoilerMode = custom?.spoilerMode ?? 'stock';
    syncWingVisibility();
  };

  // Dynamic roof & aura mount (1.42× showcase scale) + flush-mounted rear wing anchor (1.05× at trunk deck!)
  const cosmeticMount = new THREE.Group();
  cosmeticMount.scale.setScalar(1.42);
  bodyGroup.add(cosmeticMount);

  const rearCosmeticMount = new THREE.Group();
  rearCosmeticMount.position.set(0, rearDeckY, rearMountZ);
  rearCosmeticMount.scale.setScalar(1.06);
  bodyGroup.add(rearCosmeticMount);

  const roofWorldY = isTruck ? 2.1 : isMagma ? 1.92 : isMuscle ? 1.58 : isFormula ? 1.22 : isOmega || isMonarch ? 1.50 : 1.44;
  const roofY = roofWorldY / 1.42;

  // Deployable dorsal 3D glider mount above the roof/canopy
  const gliderMount = new THREE.Group();
  const gliderBaseY = roofWorldY + 0.34;
  gliderMount.position.set(0, gliderBaseY, -0.18);
  gliderMount.visible = false;
  bodyGroup.add(gliderMount);

  const activeRigs: Array<{ rig: BuiltAccessoryRig; parent: THREE.Group }> = [];
  let gliderRig: BuiltAccessoryRig | null = null;
  let gliderDeploy = 0;
  let appliedCosmeticKey = '';
  let customGlowColor: number | null = null;
  const defaultGlowColor = underglowMat.color.getHex();
  const defaultGlowOpacity = underglowMat.opacity;

  const clearRigs = () => {
    for (const item of activeRigs) {
      item.parent.remove(item.rig.group);
      item.rig.dispose();
    }
    activeRigs.length = 0;
  };

  const clearGliderRig = () => {
    if (gliderRig) {
      gliderMount.remove(gliderRig.group);
      gliderRig.dispose();
      gliderRig = null;
    }
  };

  const applyCosmetics = (cosmetics: EquippedCosmetics) => {
    const key = `${cosmetics.roof ?? ''}|${cosmetics.rear ?? ''}|${cosmetics.aura ?? ''}|${cosmetics.underglow ?? ''}|${cosmetics.glider ?? ''}`;
    if (key === appliedCosmeticKey) return;
    appliedCosmeticKey = key;
    clearRigs();
    clearGliderRig();

    const roofSpec = getAccessorySpec(cosmetics.roof);
    if (roofSpec) {
      const rig = buildAccessoryRig(roofSpec, roofY);
      cosmeticMount.add(rig.group);
      activeRigs.push({ rig, parent: cosmeticMount });
    }

    const rearSpec = getAccessorySpec(cosmetics.rear);
    hasShopRearWing = Boolean(rearSpec);
    if (rearSpec) {
      const rig = buildAccessoryRig(rearSpec, roofY);
      rearCosmeticMount.add(rig.group);
      activeRigs.push({ rig, parent: rearCosmeticMount });
    }
    syncWingVisibility();

    const auraSpec = getAccessorySpec(cosmetics.aura);
    if (auraSpec) {
      const rig = buildAccessoryRig(auraSpec, roofY);
      cosmeticMount.add(rig.group);
      activeRigs.push({ rig, parent: cosmeticMount });
    }

    const gliderSpec = getAccessorySpec(cosmetics.glider);
    gliderRig = gliderSpec ? buildAccessoryRig(gliderSpec, 0) : buildDefaultGliderRig(stripeHex);
    gliderMount.add(gliderRig.group);

    const glowSpec = getAccessorySpec(cosmetics.underglow);
    if (glowSpec) {
      customGlowColor = glowSpec.primaryColor;
      underglowMat.color.setHex(glowSpec.primaryColor);
      underglowMat.opacity = 1.0;
      underglowMesh.scale.set(1.36, 1.32, 1);
    } else {
      customGlowColor = null;
      underglowMat.color.setHex(defaultGlowColor);
      underglowMat.opacity = defaultGlowOpacity;
      underglowMesh.scale.set(1, 1, 1);
    }
  };

  // Initialize stock aero glider immediately so non-customized cars also glide smoothly in mid-air
  gliderRig = buildDefaultGliderRig(stripeHex);
  gliderMount.add(gliderRig.group);

  const updateCosmetics = (dt: number, elapsed: number) => {
    if (bossActive) {
      bossCrownGroup.rotation.y = elapsed * 2.2;
      bossCrownGroup.position.y = Math.sin(elapsed * 4.5) * 0.12;
    }
    if (activeRigs.length === 0) return;
    const pulse = 0.94 + Math.sin(elapsed * 6.0) * 0.12;
    for (let i = 0; i < activeRigs.length; i++) {
      const { rig } = activeRigs[i];
      for (let j = 0; j < rig.orbiters.length; j++) {
        rig.orbiters[j].rotation.y += dt * (j % 2 === 0 ? 2.4 : -3.1);
      }
      for (let j = 0; j < rig.pulsers.length; j++) {
        rig.pulsers[j].scale.setScalar(pulse);
      }
    }
  };

  const updateGlider = (
    shouldDeploy: boolean,
    glideBank: number,
    lift: number,
    dt: number,
    elapsed: number,
    previewOpen = false,
  ) => {
    const target = shouldDeploy ? (previewOpen ? 0.88 : 1.0) : 0;
    gliderDeploy = THREE.MathUtils.damp(gliderDeploy, target, shouldDeploy ? 7.6 : 9.4, dt);
    if (gliderDeploy <= 0.015) {
      gliderMount.visible = false;
      return;
    }
    gliderMount.visible = true;
    const unfoldX = 0.14 + 0.86 * gliderDeploy;
    const unfoldY = 0.24 + 0.76 * gliderDeploy;
    const unfoldZ = 0.34 + 0.66 * gliderDeploy;
    gliderMount.scale.set(unfoldX, unfoldY, unfoldZ);

    const floatBob = Math.sin(elapsed * 4.4) * 0.055 * gliderDeploy;
    gliderMount.position.set(0, gliderBaseY + 0.26 * gliderDeploy + floatBob, -0.18);
    gliderMount.rotation.set(
      THREE.MathUtils.clamp((lift - 0.5) * 0.16, -0.14, 0.18) * gliderDeploy,
      0,
      glideBank * 0.42 * gliderDeploy,
    );

    if (gliderRig) {
      const pulse = 0.94 + Math.sin(elapsed * 6.5) * 0.10;
      for (let i = 0; i < gliderRig.orbiters.length; i++) {
        gliderRig.orbiters[i].rotation.y += dt * 3.0;
      }
      for (let i = 0; i < gliderRig.pulsers.length; i++) {
        gliderRig.pulsers[i].scale.setScalar(pulse);
      }
    }
  };

  return {
    root,
    bodyGroup,
    frontLeftPivot,
    frontRightPivot,
    wheels: [flWheel, frWheel, rlWheel, rrWheel],
    taillightMat,
    flames: {
      group: flameGroup,
      outerLeft,
      outerRight,
      innerLeft,
      innerRight,
      outerMat,
      innerMat,
    },
    shadowMesh,
    underglowMesh,
    underglowMat,
    get customGlowColor() {
      return customGlowColor;
    },
    setGhostMode,
    setBossMode,
    applyCosmetics,
    applyCustomization,
    updateCosmetics,
    updateGlider,
    rearWheelLocalOffset: wheelZRear,
    rearWheelHalfTrack: halfTrack,
    dispose: () => {
      clearRigs();
      clearGliderRig();
      disposables.forEach((d) => d.dispose());
    },
  };
}
