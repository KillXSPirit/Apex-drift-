import * as THREE from 'three';

export interface ProceduralTextures {
  road: THREE.CanvasTexture;
  checker: THREE.CanvasTexture;
  ramp: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.min(4, Math.max(1, maxAnisotropy));

  // 1. Vibrant arcade asphalt texture with crisp center dashes and subtle aggregate grain
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rctx = roadCanvas.getContext('2d')!;

  // Rich slate-blue asphalt base (bright enough for high daylight contrast with red/cyan cars)
  const rGrad = rctx.createLinearGradient(0, 0, 512, 0);
  rGrad.addColorStop(0, '#2a3446');
  rGrad.addColorStop(0.08, '#334056');
  rGrad.addColorStop(0.5, '#3b4a63');
  rGrad.addColorStop(0.92, '#334056');
  rGrad.addColorStop(1, '#2a3446');
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, 0, 512, 512);

  // Subtle deterministic aggregate speckle
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + ((i * 13) % 51)) % 512;
    const bright = (i % 3 === 0);
    rctx.fillStyle = bright ? 'rgba(255,255,255,0.035)' : 'rgba(10,15,28,0.07)';
    rctx.fillRect(x, y, 2, 2);
  }

  // Faint racing tire wear grooves along the two lanes
  rctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  rctx.fillRect(108, 0, 74, 512);
  rctx.fillRect(330, 0, 74, 512);

  // Crisp outer white edge lines
  rctx.fillStyle = '#f8fafc';
  rctx.fillRect(22, 0, 14, 512);
  rctx.fillRect(476, 0, 14, 512);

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

  // 3. Stunt jump ramp chevron texture
  const rampCanvas = document.createElement('canvas');
  rampCanvas.width = 256;
  rampCanvas.height = 512;
  const jctx = rampCanvas.getContext('2d')!;
  jctx.fillStyle = '#0f172a';
  jctx.fillRect(0, 0, 256, 512);

  // Side warning stripes
  jctx.fillStyle = '#f59e0b';
  jctx.fillRect(0, 0, 18, 512);
  jctx.fillRect(238, 0, 18, 512);

  // Bold forward chevrons
  for (let i = 0; i < 4; i++) {
    const baseY = 95 + i * 120;
    const grad = jctx.createLinearGradient(0, baseY - 50, 0, baseY + 50);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#f97316');
    jctx.fillStyle = grad;
    jctx.beginPath();
    jctx.moveTo(34, baseY + 46);
    jctx.lineTo(128, baseY - 40);
    jctx.lineTo(222, baseY + 46);
    jctx.lineTo(222, baseY + 12);
    jctx.lineTo(128, baseY - 72);
    jctx.lineTo(34, baseY + 12);
    jctx.closePath();
    jctx.fill();
  }
  const ramp = new THREE.CanvasTexture(rampCanvas);
  ramp.colorSpace = THREE.SRGBColorSpace;
  ramp.anisotropy = aniso;

  // 4. Soft radial contact shadow under cars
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
    contactShadow,
    dispose: () => {
      road.dispose();
      checker.dispose();
      ramp.dispose();
      contactShadow.dispose();
    },
  };
}
