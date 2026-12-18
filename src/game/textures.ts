import * as THREE from 'three';

let _maxTextureSize = 512;

export function setTextureMaxSize(maxSize: number): void {
  _maxTextureSize = Math.max(128, Math.min(1024, Math.floor(maxSize)));
}

function createScaledCanvas(
  baseWidth: number,
  baseHeight: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; scale: number } {
  const maxDim = Math.max(baseWidth, baseHeight);
  const scale = maxDim > _maxTextureSize ? _maxTextureSize / maxDim : 1;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(baseWidth * scale));
  c.height = Math.max(1, Math.round(baseHeight * scale));
  const ctx = c.getContext('2d')!;
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }
  return { canvas: c, ctx, scale };
}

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
  tex.anisotropy = Math.max(1, Math.min(anisotropy, 8));
  tex.needsUpdate = true;
  return tex;
}

export function createAgent47FaceTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Smooth warm stylized skin base matching head material
  ctx.fillStyle = '#e7b994';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle lower jaw & brow warmth
  ctx.fillStyle = 'rgba(155, 88, 56, 0.16)';
  ctx.fillRect(0, 198, 256, 58);

  // Expressive Schedule-I style wide eyes with dark outline, white sclera & iris
  const drawEye = (cx: number) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, 118, 27, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Ice-blue iris
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(cx, 119, 10, 0, Math.PI * 2);
    ctx.fill();

    // Dark pupil
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(cx, 119, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 2.6, 115.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  };

  drawEye(84);
  drawEye(172);

  // Clean angled Hitman eyebrows
  ctx.fillStyle = '#111827';
  ctx.save();
  ctx.translate(84, 90);
  ctx.rotate(0.18);
  ctx.beginPath();
  ctx.roundRect(-28, -5.5, 56, 10, 4);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(172, 90);
  ctx.rotate(-0.18);
  ctx.beginPath();
  ctx.roundRect(-28, -5.5, 56, 10, 4);
  ctx.fill();
  ctx.restore();

  // Subtle stylized nose shadow
  ctx.fillStyle = '#cf946d';
  ctx.beginPath();
  ctx.roundRect(120, 126, 16, 26, 6);
  ctx.fill();

  // Stern mouth
  ctx.strokeStyle = '#3f2218';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(102, 186);
  ctx.lineTo(154, 186);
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

  // Expressive Schedule-I stylized eyes
  [84, 172].forEach((cx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, 118, 26, 17.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.fillStyle = eyeHex;
    ctx.beginPath();
    ctx.arc(cx, 119, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(cx, 119, 4.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 2.3, 115.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(56, 86, 54, 9.5, 4);
  ctx.roundRect(146, 86, 54, 9.5, 4);
  ctx.fill();

  if (hasGlasses) {
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 6;
    ctx.strokeRect(54, 98, 58, 38);
    ctx.strokeRect(144, 98, 58, 38);
    ctx.beginPath();
    ctx.moveTo(112, 116);
    ctx.lineTo(144, 116);
    ctx.stroke();
  }

  if (hasStache) {
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.roundRect(90, 158, 76, 15, 6);
    ctx.fill();
  }

  ctx.strokeStyle = '#3f2218';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(102, 186);
  ctx.lineTo(154, 186);
  ctx.stroke();

  return configureTexture(c, anisotropy);
}

export function createAsphaltTexture(anisotropy: number, rx = 1, ry = 1): THREE.CanvasTexture {
  const { canvas: c, ctx, scale } = createScaledCanvas(512, 512);
  // Smooth medium-dark charcoal asphalt matching stylized street reference
  ctx.fillStyle = '#31363e';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle worn tire track bands
  const trackGrad = ctx.createLinearGradient(0, 0, 512, 0);
  trackGrad.addColorStop(0, 'rgba(24, 27, 32, 0.14)');
  trackGrad.addColorStop(0.24, 'rgba(56, 62, 72, 0.12)');
  trackGrad.addColorStop(0.5, 'rgba(26, 29, 34, 0.16)');
  trackGrad.addColorStop(0.76, 'rgba(56, 62, 72, 0.12)');
  trackGrad.addColorStop(1, 'rgba(24, 27, 32, 0.14)');
  ctx.fillStyle = trackGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral aggregate grain
  const grainCount = Math.round(4200 * scale);
  for (let i = 0; i < grainCount; i++) {
    const x = (i * 97 + (i % 7) * 13) % 512;
    const y = (i * 151 + (i % 11) * 19) % 512;
    const shade = 40 + ((i * 37) % 24);
    ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
    ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
  }

  return configureTexture(c, anisotropy, rx, ry);
}

/**
 * Normal map for asphalt roads. Encodes fine tire/aggregate grain as subtle
 * surface bumps so dry asphalt reads as rough and catches light realistically.
 * Flat areas encode to the standard (127, 127, 255) normal; grain perturbs X/Y.
 */
export function createAsphaltNormalMap(anisotropy: number, rx = 4, ry = 4): THREE.CanvasTexture {
  const { canvas: c, ctx, scale } = createScaledCanvas(512, 512);
  const size = 512;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Coherent height field (smooth tire/aggregate texture, no sharp spikes)
  const hmap = new Float32Array(size * size);
  const octaves = 3;
  for (let o = 0; o < octaves; o++) {
    const freq = Math.pow(2, o) * 0.014;
    const amp = Math.pow(0.5, o) * 0.45;
    for (let y = 0; y < size; y++) {
      const base = y * size;
      for (let x = 0; x < size; x++) {
        hmap[base + x] +=
          amp *
          (Math.sin(x * freq + y * freq * 0.7) +
            Math.cos(x * freq * 1.3 - y * freq) +
            Math.sin((x + y) * freq * 0.9));
      }
    }
  }

  // Clamp bump amplitude
  let hMax = 1e-6;
  for (let i = 0; i < hmap.length; i++) {
    const v = Math.abs(hmap[i]);
    if (v > hMax) hMax = v;
  }
  const hScale = 0.3 / hMax;

  for (let y = 0; y < size; y++) {
    const base = y * size;
    for (let x = 0; x < size; x++) {
      const idx = base + x;
      const h = hmap[idx] * hScale;
      const hx =
        x > 0 && x < size - 1 ? ((hmap[idx + 1] - hmap[idx - 1]) * hScale) * 0.5 : 0;
      const hy =
        y > 0 && y < size - 1 ? ((hmap[idx + size] - hmap[idx - size]) * hScale) * 0.5 : 0;
      // Normal = normalize(-hx, -hy, 1)
      const len = Math.sqrt(hx * hx + hy * hy + 1);
      const nx = -hx / len;
      const ny = -hy / len;
      const nz = 1 / len;
      data[idx * 4] = Math.round((nx + 1) * 127.5);
      data[idx * 4 + 1] = Math.round((ny + 1) * 127.5);
      data[idx * 4 + 2] = Math.round((nz + 1) * 127.5);
      data[idx * 4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(c, anisotropy, rx, ry);
}

export function createSidewalkTexture(anisotropy: number, rx = 8, ry = 8): THREE.CanvasTexture {
  const { canvas: c, ctx, scale } = createScaledCanvas(512, 512);
  // Crisp light-gray concrete slabs matching Schedule-I street sidewalks
  ctx.fillStyle = '#c4c1b8';
  ctx.fillRect(0, 0, 512, 512);

  const tiles = 4;
  const step = 512 / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const tone = 192 + ((tx * 7 + ty * 13) % 12) - 6;
      ctx.fillStyle = `rgb(${tone},${tone - 2},${tone - 6})`;
      ctx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);
      // Clean slab bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(tx * step + 2, ty * step + 2, step - 4, 3);
      ctx.fillRect(tx * step + 2, ty * step + 2, 3, step - 4);
    }
  }

  // Subtle concrete micro-grain
  const swSpeckle = Math.round(2200 * scale);
  for (let i = 0; i < swSpeckle; i++) {
    const x = (i * 113) % 512;
    const y = (i * 197) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(90,88,82,0.10)' : 'rgba(250,248,242,0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(94, 92, 86, 0.72)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createCobbleTexture(anisotropy: number, rx = 4, ry = 4): THREE.CanvasTexture {
  const { canvas: c, ctx, scale } = createScaledCanvas(512, 512);
  ctx.fillStyle = '#4a4640';
  ctx.fillRect(0, 0, 512, 512);

  const tones = ['#7c766d', '#8a8379', '#6b655d', '#938c82', '#736d65'];
  for (let row = 0; row < 12; row++) {
    const offset = (row % 2) * 21;
    const rowH = 512 / 12;
    for (let col = -1; col < 13; col++) {
      const stoneW = 42;
      const sx = col * stoneW + offset + 2.5;
      const sy = row * rowH + 2.5;
      ctx.fillStyle = tones[(row * 7 + col * 5 + 48) % tones.length];
      ctx.beginPath();
      ctx.roundRect(sx, sy, stoneW - 5, rowH - 5, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(sx + 4, sy + 2, stoneW - 13, 3);
    }
  }
  const cobbleSpeckle = Math.round(2000 * scale);
  for (let i = 0; i < cobbleSpeckle; i++) {
    const x = (i * 89) % 512;
    const y = (i * 173) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(20,18,16,0.16)' : 'rgba(240,236,228,0.10)';
    ctx.fillRect(x, y, 2, 2);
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
  const { canvas: c, ctx, scale } = createScaledCanvas(512, 512);
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 512, 512);

  const col = new THREE.Color(baseHex);
  const rows = 14;
  const cols = 7;
  const brickW = 512 / cols;
  const brickH = 512 / rows;

  for (let row = 0; row < rows; row++) {
    const offset = (row % 2) * (brickW * 0.5);
    for (let colIdx = -1; colIdx <= cols; colIdx++) {
      const hash = ((row * 31 + colIdx * 17 + 99) % 19) - 9;
      const jitter = hash * 0.009;
      const c2 = col.clone().offsetHSL(0, 0, jitter);
      const bx = colIdx * brickW + offset + 3;
      const by = row * brickH + 3;
      ctx.fillStyle = `#${c2.getHexString()}`;
      ctx.beginPath();
      ctx.roundRect(bx, by, brickW - 6, brickH - 6, 2);
      ctx.fill();

      // Subtle top highlight & bottom shadow edge per brick
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(bx + 2, by + 1, brickW - 10, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(bx + 2, by + brickH - 9, brickW - 10, 2);
    }
  }

  const brickSpeckle = Math.round(2600 * scale);
  for (let i = 0; i < brickSpeckle; i++) {
    const x = (i * 127) % 512;
    const y = (i * 211) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, 2, 2);
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createPlasterTexture(
  baseHex: string,
  anisotropy: number,
  rx = 2,
  ry = 2,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal clapboard / mineral stucco variation
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y + 14, 256, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y, 256, 2);
  }

  for (let i = 0; i < 2200; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.055)' : 'rgba(255,255,255,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createShingleTexture(
  baseHex: string,
  anisotropy: number,
  rx = 4,
  ry = 4,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 10;
  const cols = 8;
  const sw = 256 / cols;
  const sh = 256 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (sw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const shade = (((r * 13 + k * 7 + 40) % 11) - 5) * 0.012;
      const tileCol = col.clone().offsetHSL(0, 0, shade);
      const sx = k * sw + offset;
      const sy = r * sh;
      ctx.fillStyle = `#${tileCol.getHexString()}`;
      ctx.fillRect(sx + 1, sy + 1, sw - 2, sh - 3);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(sx, sy + sh - 3, sw, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(sx, sy, 1.5, sh);
    }
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createWoodTexture(
  baseHex: string,
  anisotropy: number,
  rx = 2,
  ry = 2,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  const planks = 6;
  const ph = 256 / planks;
  for (let p = 0; p < planks; p++) {
    const shade = ((p * 17) % 9 - 4) * 0.012;
    const pc = col.clone().offsetHSL(0, 0, shade);
    ctx.fillStyle = `#${pc.getHexString()}`;
    ctx.fillRect(0, p * ph + 1, 256, ph - 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, (p + 1) * ph - 2, 256, 2);

    // Subtle wood grain fibers
    ctx.strokeStyle = 'rgba(20,10,4,0.14)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 5; g++) {
      const gy = p * ph + 5 + g * ((ph - 8) / 5);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + ((p + g) % 3 - 1) * 2, 170, gy - ((p + g) % 3 - 1) * 2, 256, gy);
      ctx.stroke();
    }
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createBarkTexture(
  baseHex = '#523824',
  anisotropy = 4,
  rx = 1,
  ry = 2,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical bark ridges & deep fissures
  for (let i = 0; i < 64; i++) {
    const x = (i * 23) % 256;
    const w = 3 + (i % 5) * 2;
    const shade = ((i * 19) % 13 - 6) * 0.015;
    const ridge = col.clone().offsetHSL(0, 0, shade);
    ctx.fillStyle = `#${ridge.getHexString()}`;
    ctx.fillRect(x, 0, w, 256);
  }
  for (let i = 0; i < 42; i++) {
    const x = (i * 37 + 11) % 256;
    const y = (i * 59) % 256;
    ctx.fillStyle = 'rgba(18, 10, 4, 0.36)';
    ctx.fillRect(x, y, 2 + (i % 3), 24 + (i % 5) * 14);
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createStoneTexture(
  baseHex = '#6b7280',
  anisotropy = 4,
  rx = 2,
  ry = 2,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle architectural concrete slab joints & fine grain (clean, no large dark ellipses)
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 126);
  ctx.strokeRect(129, 129, 126, 126);
  ctx.strokeRect(129, 1, 126, 126);
  ctx.strokeRect(1, 129, 126, 126);

  for (let i = 0; i < 1400; i++) {
    const x = (i * 97) % 256;
    const y = (i * 163) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, 2, 2);
  }
  return configureTexture(c, anisotropy, rx, ry);
}

export function createLicensePlateTexture(
  plateText: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);

  // Left blue EU/state stripe
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(4, 4, 28, 56);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(18, 22, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 144, 34);

  return configureTexture(c, anisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(anisotropy: number, rx = 12, ry = 12): THREE.CanvasTexture {
  const { canvas: c, ctx, scale } = createScaledCanvas(512, 512);
  // Natural sunlit meadow turf
  ctx.fillStyle = '#4c773b';
  ctx.fillRect(0, 0, 512, 512);

  // Soft soil & clover mottling
  for (let i = 0; i < 65; i++) {
    const x = (i * 83) % 512;
    const y = (i * 149) % 512;
    const r = 18 + (i % 5) * 8;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(62, 92, 46, 0.25)' : 'rgba(90, 130, 62, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const grassCount = Math.round(4200 * scale);
  for (let i = 0; i < grassCount; i++) {
    const x = (i * 101 + (i % 13) * 7) % 512;
    const y = (i * 179 + (i % 9) * 11) % 512;
    ctx.fillStyle =
      i % 4 === 0
        ? '#5b8a45'
        : i % 4 === 1
          ? '#3e6430'
          : i % 4 === 2
            ? '#648f4b'
            : '#496e39';
    ctx.fillRect(x, y, 2, 4);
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
  const { canvas: c, ctx } = createScaledCanvas(512, 128);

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

export function createNeonSignTexture(
  mainText: string,
  subText: string,
  neonHex: string,
  glowHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const { canvas: c, ctx } = createScaledCanvas(512, 160);

  // Deep matte black acrylic backing
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, 512, 160);

  // Outer neon tube glow
  ctx.shadowColor = glowHex;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = neonHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);

  // Secondary inner accent stroke
  ctx.shadowBlur = 8;
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeRect(16, 16, 480, 128);

  // Main neon typography
  ctx.shadowColor = glowHex;
  ctx.shadowBlur = 22;
  ctx.fillStyle = neonHex;
  ctx.font = 'bold 44px "Chakra Petch", monospace, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mainText, 256, 62);

  // White inner tube core
  ctx.shadowBlur = 4;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(mainText, 256, 62);

  // Subtext ticker
  if (subText) {
    ctx.shadowColor = glowHex;
    ctx.shadowBlur = 12;
    ctx.fillStyle = neonHex;
    ctx.font = 'bold 18px monospace, sans-serif';
    ctx.fillText(subText.toUpperCase(), 256, 114);
  }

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
  grad.addColorStop(0, '#0f4c5c');
  grad.addColorStop(0.25, '#155e75');
  grad.addColorStop(0.5, '#1b6f86');
  grad.addColorStop(0.75, '#155e75');
  grad.addColorStop(1, '#0f4c5c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Realistic subtle wave ripples & specular glints
  for (let i = 0; i < 48; i++) {
    const x = (i * 47) % 256;
    const y = (i * 83) % 256;
    const w = 16 + (i % 4) * 9;
    const h = 3 + (i % 3) * 2;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(224, 242, 254, 0.24)' : 'rgba(103, 232, 249, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep current streaks
  for (let i = 0; i < 28; i++) {
    const x = (i * 61 + 19) % 256;
    const y = (i * 97 + 11) % 256;
    ctx.fillStyle = 'rgba(8, 47, 73, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, 24, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(c, anisotropy, rx, ry);
}

/**
 * High-value neutral grassy/mineral grain texture designed to multiply cleanly
 * with 3D terrain biome vertexColors without muddying rock, shore, or meadow hues.
 */
export function createTerrainDetailTexture(
  anisotropy: number,
  rx = 48,
  ry = 48,
): THREE.CanvasTexture {
  const { canvas: c, ctx, scale } = createScaledCanvas(512, 512);
  ctx.fillStyle = '#dde3d8';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 90; i++) {
    const x = (i * 89 + 17) % 512;
    const y = (i * 157 + 31) % 512;
    const r = 16 + (i % 6) * 8;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(175, 186, 168, 0.24)' : 'rgba(246, 250, 242, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const detailCount = Math.round(5200 * scale);
  for (let i = 0; i < detailCount; i++) {
    const x = (i * 103 + (i % 17) * 9) % 512;
    const y = (i * 181 + (i % 11) * 13) % 512;
    ctx.fillStyle =
      i % 4 === 0
        ? '#f2f6ee'
        : i % 4 === 1
          ? '#b8c2b2'
          : i % 4 === 2
            ? '#e3e9de'
            : '#c6cfc0';
    ctx.fillRect(x, y, 2, 4);
  }
  return configureTexture(c, anisotropy, rx, ry);
}

/**
 * Natural packed forest dirt & gravel track texture.
 */
export function createDirtTexture(
  anisotropy: number,
  rx = 12,
  ry = 12,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#785a40';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 55; i++) {
    const x = (i * 73) % 256;
    const y = (i * 131) % 256;
    const r = 10 + (i % 5) * 6;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 66, 45, 0.26)' : 'rgba(145, 112, 82, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 2400; i++) {
    const x = (i * 67 + (i % 7) * 5) % 256;
    const y = (i * 113 + (i % 11) * 4) % 256;
    ctx.fillStyle =
      i % 4 === 0 ? '#5c432d' : i % 4 === 1 ? '#947457' : i % 4 === 2 ? '#6e523a' : '#a88a6e';
    ctx.fillRect(x, y, 2 + (i % 2), 2);
  }
  return configureTexture(c, anisotropy, rx, ry);
}

/**
 * Neutral-luminance organic leaf & pine-needle cluster texture for instanced tree foliage.
 */
export function createLeafTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d4e2cf';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = (i * 79 + (i % 13) * 9) % 256;
    const y = (i * 137 + (i % 7) * 11) % 256;
    const w = 5 + (i % 5) * 2;
    const h = 3 + (i % 3) * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i % 12) * 0.52);
    ctx.fillStyle =
      i % 4 === 0
        ? 'rgba(245, 252, 240, 0.55)'
        : i % 4 === 1
          ? 'rgba(130, 152, 122, 0.5)'
          : i % 4 === 2
            ? 'rgba(168, 188, 158, 0.48)'
            : 'rgba(218, 232, 212, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return configureTexture(c, anisotropy, 2, 2);
}
