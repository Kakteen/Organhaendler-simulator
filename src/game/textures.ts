import * as THREE from 'three';

function configureTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(anisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

export function createAgent47FaceTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Schedule-I warm stylized skin base
  ctx.fillStyle = '#f1c7a4';
  ctx.fillRect(0, 0, 256, 256);

  // Stylized cel-like jaw & cheek shading
  ctx.fillStyle = 'rgba(176, 108, 72, 0.22)';
  ctx.fillRect(0, 185, 256, 71);

  ctx.fillStyle = 'rgba(165, 96, 65, 0.16)';
  ctx.fillRect(28, 92, 200, 22);

  // Expressive Schedule-style eyes with piercing ice-blue irises
  const drawEye = (cx: number) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cx - 24, 108, 48, 26, 7);
    ctx.fill();

    // Bold dark Schedule-style eye outline
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Ice-blue iris
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, 121, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Dark pupil
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, 121, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 2.5, 118, 2.2, 0, Math.PI * 2);
    ctx.fill();
  };

  drawEye(80);
  drawEye(176);

  // Bold furrowed Hitman eyebrows in Schedule chunky style
  ctx.fillStyle = '#1c1917';
  ctx.save();
  ctx.translate(80, 94);
  ctx.rotate(0.2);
  ctx.beginPath();
  ctx.roundRect(-28, -6, 56, 11, 4);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(176, 94);
  ctx.rotate(-0.2);
  ctx.beginPath();
  ctx.roundRect(-28, -6, 56, 11, 4);
  ctx.fill();
  ctx.restore();

  // Stylized chunky nose bridge
  ctx.fillStyle = '#dfa983';
  ctx.beginPath();
  ctx.roundRect(116, 128, 24, 34, 6);
  ctx.fill();

  // Stern mouth
  ctx.strokeStyle = '#5c3428';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(98, 194);
  ctx.lineTo(158, 194);
  ctx.stroke();

  return configureTexture(c, anisotropy);
}

/**
 * Clean bald head back texture (barcode removed per user request).
 */
export function createAgent47BackHeadTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f1c7a4';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle neck & occipital shading for Schedule-style warmth
  const neckGrad = ctx.createLinearGradient(0, 175, 0, 256);
  neckGrad.addColorStop(0, 'rgba(165, 102, 68, 0)');
  neckGrad.addColorStop(1, 'rgba(165, 102, 68, 0.25)');
  ctx.fillStyle = neckGrad;
  ctx.fillRect(0, 175, 256, 81);

  return configureTexture(c, anisotropy);
}

export function createNpcFaceTexture(
  skinHex: string,
  eyeHex: string,
  hasStache: boolean,
  hasGlasses: boolean,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Jaw shading
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, 190, 256, 66);

  // Bold Schedule-style eyes
  [80, 176].forEach((cx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cx - 22, 106, 44, 26, 7);
    ctx.fill();
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = eyeHex;
    ctx.beginPath();
    ctx.arc(cx, 119, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, 119, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#1c1917';
  ctx.fillRect(58, 90, 44, 8);
  ctx.fillRect(154, 90, 44, 8);

  if (hasGlasses) {
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 7;
    ctx.strokeRect(52, 98, 56, 38);
    ctx.strokeRect(148, 98, 56, 38);
    ctx.beginPath();
    ctx.moveTo(108, 116);
    ctx.lineTo(148, 116);
    ctx.stroke();
  }

  if (hasStache) {
    ctx.fillStyle = '#3f3f46';
    ctx.beginPath();
    ctx.roundRect(90, 164, 76, 16, 6);
    ctx.fill();
  }

  ctx.strokeStyle = '#4a2c22';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(102, 194);
  ctx.lineTo(154, 194);
  ctx.stroke();

  return configureTexture(c, anisotropy);
}

export function createAsphaltTexture(anisotropy: number, rx = 1, ry = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#343942';
  ctx.fillRect(0, 0, 256, 256);

  // Stylized indie speckles & subtle wear
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = 44 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
    ctx.fillRect(x, y, 3, 3);
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createSidewalkTexture(anisotropy: number, rx = 8, ry = 8): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c8c3b8';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#9b968c';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createCobbleTexture(anisotropy: number, rx = 4, ry = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6f6960';
  ctx.fillRect(0, 0, 256, 256);

  const tones = ['#928b80', '#a39b8f', '#827b71', '#b0a89b'];
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      ctx.fillStyle = tones[(row * 5 + col * 3 + 16) % tones.length];
      ctx.beginPath();
      ctx.roundRect(col * 32 + offset + 2, row * 32 + 2, 28, 28, 5);
      ctx.fill();
    }
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createBrickTexture(
  baseHex: string,
  mortarHex: string,
  anisotropy: number,
  rx = 2,
  ry = 2,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);

  const col = new THREE.Color(baseHex);
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 28;
    for (let colIdx = -1; colIdx < 6; colIdx++) {
      const jitter = (Math.random() - 0.5) * 0.08;
      const c2 = col.clone().offsetHSL(0, 0, jitter);
      ctx.fillStyle = `#${c2.getHexString()}`;
      ctx.beginPath();
      ctx.roundRect(colIdx * 56 + offset + 3, row * 32 + 3, 50, 26, 3);
      ctx.fill();
    }
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createGrassTexture(anisotropy: number, rx = 12, ry = 12): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Vibrant Schedule-I stylized sunlit grass palette
  ctx.fillStyle = '#5c9446';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#6ca652' : '#4e803b';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 6, 6);
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createSignTexture(
  title: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 50px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);

  return configureTexture(c, anisotropy);
}

export function createWaterTexture(
  anisotropy: number,
  rx = 2,
  ry = 24,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#0369a1');
  grad.addColorStop(0.25, '#0891b2');
  grad.addColorStop(0.5, '#0284c7');
  grad.addColorStop(0.75, '#0891b2');
  grad.addColorStop(1, '#0369a1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Flowing water ripples & specular highlights
  for (let i = 0; i < 42; i++) {
    const x = (i * 47) % 256;
    const y = (i * 83) % 256;
    const w = 18 + (i % 4) * 10;
    const h = 5 + (i % 3) * 3;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(224, 242, 254, 0.34)' : 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle darker depth streaks
  for (let i = 0; i < 24; i++) {
    const x = (i * 61 + 19) % 256;
    const y = (i * 97 + 11) % 256;
    ctx.fillStyle = 'rgba(12, 74, 110, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(c, anisotropy, rx, ry);
}

