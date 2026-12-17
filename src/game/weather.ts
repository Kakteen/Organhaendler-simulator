import * as THREE from 'three';
import { TimeOfDay, WeatherType, WorldClockState } from '../types/game';

export interface WeatherLightingConfig {
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPosition: THREE.Vector3;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  skyDomeColor: THREE.Color;
  streetLampsOn: boolean;
  neonIntensityMultiplier: number;
  exposure: number;
  wetness: number;
}

export function formatClockTime(minutes: number): string {
  const norm = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = Math.floor(norm % 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

export function getTimeOfDay(minutes: number): TimeOfDay {
  const norm = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  if (norm >= 300 && norm < 480) return 'sunrise'; // 05:00 - 08:00
  if (norm >= 480 && norm < 720) return 'morning'; // 08:00 - 12:00
  if (norm >= 720 && norm < 1050) return 'afternoon'; // 12:00 - 17:30
  if (norm >= 1050 && norm < 1260) return 'sunset'; // 17:30 - 21:00
  if (norm >= 1260 || norm < 60) return 'night'; // 21:00 - 01:00
  return 'late_night'; // 01:00 - 05:00
}

export function calculateWetness(
  currentWetness: number,
  weather: WeatherType,
  dt: number,
): number {
  let target = 0;
  if (weather === 'rain') target = 0.75;
  else if (weather === 'heavy_rain' || weather === 'storm') target = 1.0;
  else if (weather === 'fog') target = 0.25;

  const rate = target > currentWetness ? 0.12 : 0.028;
  return THREE.MathUtils.damp(currentWetness, target, rate, dt);
}

export function stepWorldClock(
  clock: WorldClockState,
  dt: number,
): { lightningFlash: boolean; thunderTrigger: boolean } {
  // Base time progression: 1 real second = 1.2 game minutes (20 min full day)
  const deltaMinutes = (dt * clock.timeScale * 1.2);
  clock.timeMinutes = (clock.timeMinutes + deltaMinutes) % 1440;
  clock.timeString = formatClockTime(clock.timeMinutes);
  clock.timeOfDay = getTimeOfDay(clock.timeMinutes);
  clock.wetness = calculateWetness(clock.wetness, clock.weather, dt);
  clock.isRaining =
    clock.weather === 'rain' || clock.weather === 'heavy_rain' || clock.weather === 'storm';

  let lightningFlash = false;
  let thunderTrigger = false;
  if (clock.weather === 'storm') {
    // Random lightning flash every 6-15 seconds
    if (Math.random() < dt * 0.14) {
      lightningFlash = true;
      thunderTrigger = true;
    }
  }

  return { lightningFlash, thunderTrigger };
}

export function createInitialClockState(): WorldClockState {
  return {
    timeMinutes: 21 * 60 + 45, // Default start at 21:45 (Atmospheric Cyberpunk Night)
    timeString: '21:45',
    timeOfDay: 'night',
    weather: 'rain', // Starts in iconic atmospheric night rain
    wetness: 0.85,
    isRaining: true,
    timeScale: 1.0,
  };
}

/**
 * Computes smooth atmospheric lighting, sun angles, fog, and neon boost
 * across time of day and weather.
 */
export function getLightingForClock(
  clock: WorldClockState,
  lightningTimer = 0,
): WeatherLightingConfig {
  const t = clock.timeMinutes;
  const rad = ((t - 360) / 1440) * Math.PI * 2; // Sunrise at ~06:00
  const sunElevation = Math.sin(rad);
  const sunAzimuth = Math.cos(rad);

  const sunPos = new THREE.Vector3(
    sunAzimuth * 140,
    Math.max(6, sunElevation * 120),
    Math.sin(rad * 0.5) * 80,
  );

  let sunColHex = 0xfff0d4;
  let sunInt = 1.85;
  let hemiSkyHex = 0xdbeafe;
  let hemiGndHex = 0x4b5344;
  let hemiInt = 0.74;
  let fogColHex = 0x9fcbe5;
  let fogDens = 0.0038;
  let skyColHex = 0x9fcbe5;
  let streetLamps = false;
  let neonMult = 1.0;
  let exp = 1.12;

  switch (clock.timeOfDay) {
    case 'sunrise':
      sunColHex = 0xfdba74;
      sunInt = 1.45;
      hemiSkyHex = 0xfbcfe8;
      hemiGndHex = 0x1e293b;
      hemiInt = 0.62;
      fogColHex = 0xf472b6;
      fogDens = 0.0048;
      skyColHex = 0xfb923c;
      streetLamps = t < 380;
      neonMult = 1.35;
      exp = 1.08;
      break;
    case 'morning':
    case 'afternoon':
      sunColHex = 0xffedd5;
      sunInt = 2.1;
      hemiSkyHex = 0xbae6fd;
      hemiGndHex = 0x3f3f46;
      hemiInt = 0.82;
      fogColHex = 0xa5b4fc;
      fogDens = 0.0035;
      skyColHex = 0x7dd3fc;
      streetLamps = false;
      neonMult = 0.85;
      exp = 1.15;
      break;
    case 'sunset':
      sunColHex = 0xf97316;
      sunInt = 1.65;
      hemiSkyHex = 0x7c3aed;
      hemiGndHex = 0x18181b;
      hemiInt = 0.58;
      fogColHex = 0x831843;
      fogDens = 0.0055;
      skyColHex = 0x4c1d95;
      streetLamps = true;
      neonMult = 1.8;
      exp = 1.06;
      break;
    case 'night':
      sunColHex = 0x60a5fa; // Moon keylight
      sunInt = 0.38;
      hemiSkyHex = 0x1e1b4b;
      hemiGndHex = 0x050510;
      hemiInt = 0.42;
      fogColHex = 0x030712;
      fogDens = 0.0068;
      skyColHex = 0x030712;
      streetLamps = true;
      neonMult = 2.4;
      exp = 1.04;
      break;
    case 'late_night':
      sunColHex = 0x38bdf8;
      sunInt = 0.28;
      hemiSkyHex = 0x0f172a;
      hemiGndHex = 0x020617;
      hemiInt = 0.36;
      fogColHex = 0x020617;
      fogDens = 0.0078;
      skyColHex = 0x020617;
      streetLamps = true;
      neonMult = 2.6;
      exp = 1.02;
      break;
  }

  // Weather modifier overlays
  if (clock.weather === 'cloudy') {
    sunInt *= 0.6;
    fogDens *= 1.25;
    hemiInt *= 0.85;
  } else if (clock.weather === 'rain') {
    sunInt *= 0.45;
    fogDens *= 1.5;
    fogColHex = 0x0f172a;
    neonMult *= 1.25;
  } else if (clock.weather === 'heavy_rain') {
    sunInt *= 0.28;
    fogDens *= 2.0;
    fogColHex = 0x020617;
    neonMult *= 1.45;
  } else if (clock.weather === 'fog') {
    sunInt *= 0.25;
    fogDens *= 3.4;
    hemiInt *= 1.1;
  } else if (clock.weather === 'storm') {
    sunInt *= 0.2;
    fogDens *= 2.4;
    fogColHex = 0x020617;
    neonMult *= 1.5;
  }

  // Lightning burst: instantaneous flash of cold white light
  if (lightningTimer > 0) {
    const flashPower = Math.min(1, lightningTimer / 0.12);
    sunColHex = 0xf0fdf4;
    sunInt = 5.5 * flashPower;
    hemiSkyHex = 0xecfeff;
    hemiInt = 2.8 * flashPower;
    exp = 1.45;
  }

  return {
    sunColor: new THREE.Color(sunColHex),
    sunIntensity: sunInt,
    sunPosition: sunPos,
    hemiSkyColor: new THREE.Color(hemiSkyHex),
    hemiGroundColor: new THREE.Color(hemiGndHex),
    hemiIntensity: hemiInt,
    fogColor: new THREE.Color(fogColHex),
    fogDensity: fogDens,
    skyDomeColor: new THREE.Color(skyColHex),
    streetLampsOn: streetLamps,
    neonIntensityMultiplier: neonMult,
    exposure: exp,
    wetness: clock.wetness,
  };
}

/**
 * Dynamic Rain Particle System that stays anchored around the active camera.
 */
export class RainParticleSystem {
  public mesh: THREE.Points;
  private geo: THREE.BufferGeometry;
  private positions: Float32Array;
  private velocities: Float32Array;
  private count: number;
  private boxSize: THREE.Vector3;

  constructor(particleCount = 1200) {
    this.count = particleCount;
    this.boxSize = new THREE.Vector3(48, 28, 48);
    this.positions = new Float32Array(this.count * 3);
    this.velocities = new Float32Array(this.count);

    for (let i = 0; i < this.count; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * this.boxSize.x;
      this.positions[i * 3 + 1] = Math.random() * this.boxSize.y;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * this.boxSize.z;
      this.velocities[i] = 24 + Math.random() * 12;
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.16,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.Points(this.geo, mat);
    this.mesh.frustumCulled = false;
  }

  update(cameraPos: THREE.Vector3, isRaining: boolean, intensity: number, dt: number) {
    if (!isRaining || intensity <= 0.05) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;
    (this.mesh.material as THREE.PointsMaterial).opacity = Math.min(0.85, 0.4 + intensity * 0.4);

    const posAttr = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const pos = posAttr.array as Float32Array;
    const halfY = this.boxSize.y * 0.5;

    for (let i = 0; i < this.count; i++) {
      let py = pos[i * 3 + 1] - this.velocities[i] * dt;
      if (py < cameraPos.y - halfY) {
        py = cameraPos.y + halfY + Math.random() * 4;
        pos[i * 3] = cameraPos.x + (Math.random() - 0.5) * this.boxSize.x;
        pos[i * 3 + 2] = cameraPos.z + (Math.random() - 0.5) * this.boxSize.z;
      }
      pos[i * 3 + 1] = py;
    }
    posAttr.needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
