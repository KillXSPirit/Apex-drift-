import * as THREE from 'three';

export interface ProceduralTextures {
  road: THREE.CanvasTexture;
  checker: THREE.CanvasTexture;
  ramp: THREE.CanvasTexture;
  trimRamp: THREE.CanvasTexture;
  boostPad: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.min(4, Math.max(1, maxAnisotropy));

  // 1. Vibrant motorsport asphalt texture with crisp shoulder rumble borders, lane grooves & golden dashes
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rctx = roadCanvas.getContext('2d')!;

  const rGrad = rctx.createLinearGradient(0, 0, 512, 0);
  rGrad.addColorStop(0, '#263042');
  rGrad.addColorStop(0.08, '#303e54');
  rGrad.addColorStop(0.5, '#3b4a64');
  rGrad.addColorStop(0.92, '#303e54');
  rGrad.addColorStop(1, '#263042');
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, 0, 512, 512);

  // Subtle deterministic aggregate speckle
  for (let i = 0; i < 4600; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + ((i * 13) % 51)) % 512;
    const bright = i % 3 === 0;
    rctx.fillStyle = bright ? 'rgba(255,255,255,0.038)' : 'rgba(8,12,24,0.085)';
    rctx.fillRect(x, y, 2, 2);
  }

  // Faint racing tire wear grooves along the two lanes
  rctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  rctx.fillRect(102, 0, 82, 512);
  rctx.fillRect(328, 0, 82, 512);

  // Crisp subtle shoulder seam lines
  rctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
  rctx.fillRect(42, 0, 3, 512);
  rctx.fillRect(467, 0, 3, 512);

  // Crisp outer white edge lines
  rctx.fillStyle = '#f8fafc';
  rctx.fillRect(20, 0, 14, 512);
  rctx.fillRect(478, 0, 14, 512);

  // Subtle dashed inner lane guides for speed sensation
  rctx.fillStyle = 'rgba(226, 232, 240, 0.18)';
  for (let y = 16; y < 512; y += 128) {
    rctx.fillRect(138, y, 5, 58);
    rctx.fillRect(369, y, 5, 58);
  }

  // Golden center dashed line
  rctx.fillStyle = '#fbbf24';
  rctx.fillRect(249, 24, 14, 160);
  rctx.fillRect(249, 280, 14, 160);

  const road = new THREE.CanvasTexture(roadCanvas);
  road.wrapS = THREE.ClampToEdgeWrapping;
  road.wrapT = THREE.RepeatWrapping;
  road.repeat.set(1, 56);
  road.colorSpace = THREE.SRGBColorSpace;
  road.anisotropy = aniso;

  // 2. Crisp black/white checkerboard texture for finish arch & line
  const checkCanvas = document.createElement('canvas');
  checkCanvas.width = 512;
  checkCanvas.height = 128;
  const cctx = checkCanvas.getContext('2d')!;
  const sq = 32;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      cctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#0f172a';
      cctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const checker = new THREE.CanvasTexture(checkCanvas);
  checker.wrapS = THREE.RepeatWrapping;
  checker.wrapT = THREE.ClampToEdgeWrapping;
  checker.colorSpace = THREE.SRGBColorSpace;
  checker.anisotropy = aniso;

  // 3. Stunt jump ramp chevron texture (carbon deck + solar gold/orange forward energy chevrons)
  const rampCanvas = document.createElement('canvas');
  rampCanvas.width = 256;
  rampCanvas.height = 512;
  const jctx = rampCanvas.getContext('2d')!;
  jctx.fillStyle = '#0b1222';
  jctx.fillRect(0, 0, 256, 512);

  // Subtle diagonal carbon weave lines
  jctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
  jctx.lineWidth = 4;
  for (let y = -256; y < 768; y += 22) {
    jctx.beginPath();
    jctx.moveTo(0, y);
    jctx.lineTo(256, y + 128);
    jctx.stroke();
  }

  // Glowing amber side guide rails
  const sideGradL = jctx.createLinearGradient(0, 0, 24, 0);
  sideGradL.addColorStop(0, '#fde047');
  sideGradL.addColorStop(1, '#f97316');
  jctx.fillStyle = sideGradL;
  jctx.fillRect(0, 0, 20, 512);
  jctx.fillRect(236, 0, 20, 512);
  jctx.fillStyle = '#fffbeb';
  jctx.fillRect(6, 0, 5, 512);
  jctx.fillRect(245, 0, 5, 512);

  // Bold forward stunt chevrons (tiling seamlessly so UV offset scrolls!)
  for (let i = 0; i < 4; i++) {
    const baseY = 64 + i * 128;
    const grad = jctx.createLinearGradient(0, baseY - 56, 0, baseY + 46);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.5, '#fb923c');
    grad.addColorStop(1, '#f43f5e');
    jctx.fillStyle = grad;
    jctx.beginPath();
    jctx.moveTo(34, baseY + 44);
    jctx.lineTo(128, baseY - 34);
    jctx.lineTo(222, baseY + 44);
    jctx.lineTo(222, baseY + 12);
    jctx.lineTo(128, baseY - 64);
    jctx.lineTo(34, baseY + 12);
    jctx.closePath();
    jctx.fill();
    // Crisp bright crest highlight
    jctx.fillStyle = 'rgba(255,255,255,0.55)';
    jctx.beginPath();
    jctx.moveTo(74, baseY - 6);
    jctx.lineTo(128, baseY - 52);
    jctx.lineTo(182, baseY - 6);
    jctx.lineTo(182, baseY - 16);
    jctx.lineTo(128, baseY - 62);
    jctx.lineTo(74, baseY - 16);
    jctx.closePath();
    jctx.fill();
  }
  const ramp = new THREE.CanvasTexture(rampCanvas);
  ramp.wrapS = THREE.ClampToEdgeWrapping;
  ramp.wrapT = THREE.RepeatWrapping;
  ramp.colorSpace = THREE.SRGBColorSpace;
  ramp.anisotropy = aniso;

  // 4. Evade-style Trim Slope texture (sleek electric cyan/emerald/white surf chevrons!)
  const trimCanvas = document.createElement('canvas');
  trimCanvas.width = 256;
  trimCanvas.height = 512;
  const tctx = trimCanvas.getContext('2d')!;
  const tBg = tctx.createLinearGradient(0, 0, 256, 0);
  tBg.addColorStop(0, '#042f2e');
  tBg.addColorStop(0.5, '#0c2747');
  tBg.addColorStop(1, '#042f2e');
  tctx.fillStyle = tBg;
  tctx.fillRect(0, 0, 256, 512);

  // Subtle horizontal speed grid lines
  tctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  for (let y = 0; y < 512; y += 32) {
    tctx.fillRect(20, y, 216, 2);
  }

  // Electric cyan/white edge rails
  tctx.fillStyle = '#06b6d4';
  tctx.fillRect(0, 0, 18, 512);
  tctx.fillRect(238, 0, 18, 512);
  tctx.fillStyle = '#e0f2fe';
  tctx.fillRect(5, 0, 5, 512);
  tctx.fillRect(246, 0, 5, 512);

  // Crisp double-tiered Evade surf chevrons
  for (let i = 0; i < 4; i++) {
    const baseY = 64 + i * 128;
    const grad = tctx.createLinearGradient(0, baseY - 56, 0, baseY + 42);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.45, '#22d3ee');
    grad.addColorStop(1, '#10b981');
    tctx.fillStyle = grad;
    tctx.beginPath();
    tctx.moveTo(32, baseY + 38);
    tctx.lineTo(128, baseY - 36);
    tctx.lineTo(224, baseY + 38);
    tctx.lineTo(224, baseY + 12);
    tctx.lineTo(128, baseY - 60);
    tctx.lineTo(32, baseY + 12);
    tctx.closePath();
    tctx.fill();

    // Inner bright launch stripe
    tctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
    tctx.beginPath();
    tctx.moveTo(78, baseY + 28);
    tctx.lineTo(128, baseY - 12);
    tctx.lineTo(178, baseY + 28);
    tctx.lineTo(178, baseY + 15);
    tctx.lineTo(128, baseY - 24);
    tctx.lineTo(78, baseY + 15);
    tctx.closePath();
    tctx.fill();
  }
  const trimRamp = new THREE.CanvasTexture(trimCanvas);
  trimRamp.wrapS = THREE.ClampToEdgeWrapping;
  trimRamp.wrapT = THREE.RepeatWrapping;
  trimRamp.colorSpace = THREE.SRGBColorSpace;
  trimRamp.anisotropy = aniso;

  // 5. Crisp scrolling Nitro Boost Pad texture (replaces blank solid green rectangle!)
  const padCanvas = document.createElement('canvas');
  padCanvas.width = 256;
  padCanvas.height = 512;
  const pctx = padCanvas.getContext('2d')!;
  pctx.fillStyle = '#022c22';
  pctx.fillRect(0, 0, 256, 512);

  // Outer glowing border
  pctx.fillStyle = '#34d399';
  pctx.fillRect(0, 0, 14, 512);
  pctx.fillRect(242, 0, 14, 512);
  pctx.fillStyle = '#a7f3d0';
  pctx.fillRect(4, 0, 4, 512);
  pctx.fillRect(248, 0, 4, 512);

  // High-contrast triple boost arrows
  for (let i = 0; i < 4; i++) {
    const baseY = 68 + i * 128;
    const g = pctx.createLinearGradient(0, baseY - 52, 0, baseY + 42);
    g.addColorStop(0, '#ecfdf5');
    g.addColorStop(0.45, '#4ade80');
    g.addColorStop(1, '#06b6d4');
    pctx.fillStyle = g;
    pctx.beginPath();
    pctx.moveTo(28, baseY + 34);
    pctx.lineTo(128, baseY - 46);
    pctx.lineTo(228, baseY + 34);
    pctx.lineTo(228, baseY + 2);
    pctx.lineTo(128, baseY - 76);
    pctx.lineTo(28, baseY + 2);
    pctx.closePath();
    pctx.fill();
  }
  const boostPad = new THREE.CanvasTexture(padCanvas);
  boostPad.wrapS = THREE.ClampToEdgeWrapping;
  boostPad.wrapT = THREE.RepeatWrapping;
  boostPad.colorSpace = THREE.SRGBColorSpace;
  boostPad.anisotropy = aniso;

  // 6. Soft radial contact shadow under cars
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(64, 64, 12, 64, 64, 60);
  sg.addColorStop(0, 'rgba(9, 13, 24, 0.72)');
  sg.addColorStop(0.55, 'rgba(9, 13, 24, 0.38)');
  sg.addColorStop(1, 'rgba(9, 13, 24, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  return {
    road,
    checker,
    ramp,
    trimRamp,
    boostPad,
    contactShadow,
    dispose: () => {
      road.dispose();
      checker.dispose();
      ramp.dispose();
      trimRamp.dispose();
      boostPad.dispose();
      contactShadow.dispose();
    },
  };
}
