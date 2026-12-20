import * as THREE from 'three';
import { TimeOfDay, WeatherType, WorldClockState } from '../types/game';

export interface WeatherLightingConfig {
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPosition: THREE.Vector3;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  rimIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  skyDomeColor: THREE.Color;
  backgroundColor: THREE.Color;
  streetLampsOn: boolean;
  nightFactor: number; // 0 = full day, 1 = full night
  neonIntensityMultiplier: number;
  exposure: number;
  wetness: number;
}

export const WEATHER_LABELS: Record<WeatherType, string> = {
  clear: 'Klar',
  cloudy: 'Bewölkt',
  rain: 'Regen',
  heavy_rain: 'Starkregen',
  fog: 'Nebel',
  storm: 'Sturm',
};

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  sunrise: 'Sonnenaufgang',
  morning: 'Vormittag',
  afternoon: 'Nachmittag',
  sunset: 'Sonnenuntergang',
  night: 'Nacht',
  late_night: 'Spätnacht',
};

export const TIME_PRESET_MINUTES: Record<'sunrise' | 'day' | 'sunset' | 'night', number> = {
  sunrise: 6 * 60 + 25,
  day: 13 * 60 + 30,
  sunset: 19 * 60 + 15,
  night: 22 * 60 + 30,
};

const AUTO_WEATHER_SEQUENCE: WeatherType[] = [
  'clear',
  'cloudy',
  'rain',
  'heavy_rain',
  'storm',
  'cloudy',
  'clear',
  'fog',
];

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
  if (weather === 'rain') target = 0.78;
  else if (weather === 'heavy_rain' || weather === 'storm') target = 1.0;
  else if (weather === 'fog') target = 0.28;

  const rate = target > currentWetness ? 0.14 : 0.032;
  return THREE.MathUtils.damp(currentWetness, target, rate, dt);
}

export function getNextAutoWeather(
  current: WeatherType,
  timeOfDay: TimeOfDay,
  roll = 0.5,
): WeatherType {
  const idx = AUTO_WEATHER_SEQUENCE.indexOf(current);
  if (idx >= 0) {
    // Allow occasional early-morning / late-night fog or skip straight to clear
    if (current === 'clear' && (timeOfDay === 'sunrise' || timeOfDay === 'late_night') && roll < 0.35) {
      return 'fog';
    }
    if (current === 'fog') return 'clear';
    if (current === 'storm' && roll < 0.45) return 'rain';
    return AUTO_WEATHER_SEQUENCE[(idx + 1) % AUTO_WEATHER_SEQUENCE.length];
  }
  return 'clear';
}

export function stepAutoWeather(
  state: { weather: WeatherType; changeTimerSec: number },
  timeOfDay: TimeOfDay,
  dt: number,
  roll = Math.random(),
): boolean {
  state.changeTimerSec -= dt;
  if (state.changeTimerSec > 0) return false;
  state.weather = getNextAutoWeather(state.weather, timeOfDay, roll);
  state.changeTimerSec = state.weather === 'clear' ? 115 : 80;
  return true;
}

export function stepWorldClock(
  clock: WorldClockState,
  dt: number,
): { lightningFlash: boolean; thunderTrigger: boolean } {
  // Base time progression: 1 real second = 1.2 game minutes (20 min full 24h cycle at 1x)
  const deltaMinutes = dt * clock.timeScale * 1.2;
  clock.timeMinutes = (clock.timeMinutes + deltaMinutes) % 1440;
  clock.timeString = formatClockTime(clock.timeMinutes);
  clock.timeOfDay = getTimeOfDay(clock.timeMinutes);
  clock.wetness = calculateWetness(clock.wetness, clock.weather, dt);
  clock.isRaining =
    clock.weather === 'rain' || clock.weather === 'heavy_rain' || clock.weather === 'storm';

  let lightningFlash = false;
  let thunderTrigger = false;
  if (clock.weather === 'storm') {
    if (Math.random() < dt * 0.14) {
      lightningFlash = true;
      thunderTrigger = true;
    }
  }

  return { lightningFlash, thunderTrigger };
}

export function createInitialClockState(): WorldClockState {
  return {
    timeMinutes: 13 * 60 + 30, // 13:30 crisp afternoon daylight
    timeString: '13:30',
    timeOfDay: 'afternoon',
    weather: 'clear',
    wetness: 0,
    isRaining: false,
    timeScale: 1.0,
  };
}

/**
 * Returns a visibility multiplier (0.45..1.0) representing how far NPCs/police can spot suspicious activity.
 */
export function getWeatherVisibilityFactor(clock: Pick<WorldClockState, 'weather' | 'timeOfDay'>): number {
  let factor = 1.0;
  if (clock.timeOfDay === 'night') factor *= 0.78;
  else if (clock.timeOfDay === 'late_night') factor *= 0.72;
  else if (clock.timeOfDay === 'sunset' || clock.timeOfDay === 'sunrise') factor *= 0.9;

  if (clock.weather === 'fog') factor *= 0.62;
  else if (clock.weather === 'storm') factor *= 0.66;
  else if (clock.weather === 'heavy_rain') factor *= 0.7;
  else if (clock.weather === 'rain') factor *= 0.84;
  else if (clock.weather === 'cloudy') factor *= 0.94;

  return Math.max(0.45, Math.min(1.0, factor));
}

interface TimeKeyframe {
  minute: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimIntensity: number;
  fogColor: number;
  fogDensity: number;
  skyDomeColor: number;
  backgroundColor: number;
  nightFactor: number;
  exposure: number;
}

const TIME_KEYFRAMES: TimeKeyframe[] = [
  {
    minute: 0, // 00:00 Midnight (moody, readable cool moonlight)
    sunColor: 0x9bc4ff,
    sunIntensity: 0.48,
    hemiSky: 0x3b5882,
    hemiGround: 0x16202e,
    hemiIntensity: 0.44,
    rimIntensity: 0.56,
    fogColor: 0x132033,
    fogDensity: 0.0074,
    skyDomeColor: 0x16263d,
    backgroundColor: 0x0e1828,
    nightFactor: 1.0,
    exposure: 1.04,
  },
  {
    minute: 270, // 04:30 Pre-dawn
    sunColor: 0x9bc4ff,
    sunIntensity: 0.46,
    hemiSky: 0x41608c,
    hemiGround: 0x182333,
    hemiIntensity: 0.46,
    rimIntensity: 0.54,
    fogColor: 0x17263d,
    fogDensity: 0.0072,
    skyDomeColor: 0x1c2f4a,
    backgroundColor: 0x121f33,
    nightFactor: 0.92,
    exposure: 1.04,
  },
  {
    minute: 390, // 06:30 Sunrise
    sunColor: 0xfdba74,
    sunIntensity: 1.32,
    hemiSky: 0xfde68a,
    hemiGround: 0x4b5546,
    hemiIntensity: 0.72,
    rimIntensity: 0.42,
    fogColor: 0xebc8ac,
    fogDensity: 0.0036,
    skyDomeColor: 0xf2c8a2,
    backgroundColor: 0x9ab9d4,
    nightFactor: 0.22,
    exposure: 1.06,
  },
  {
    minute: 540, // 09:00 Morning
    sunColor: 0xfff5e0,
    sunIntensity: 1.62,
    hemiSky: 0xe0f0ff,
    hemiGround: 0x627058,
    hemiIntensity: 0.84,
    rimIntensity: 0.42,
    fogColor: 0xc8e2f4,
    fogDensity: 0.0026,
    skyDomeColor: 0xffffff,
    backgroundColor: 0x82c4f8,
    nightFactor: 0.0,
    exposure: 1.06,
  },
  {
    minute: 840, // 14:00 Afternoon (Crisp Stylized Daylight)
    sunColor: 0xfff6e5,
    sunIntensity: 1.68,
    hemiSky: 0xe0f0ff,
    hemiGround: 0x65735b,
    hemiIntensity: 0.86,
    rimIntensity: 0.44,
    fogColor: 0xc4dff2,
    fogDensity: 0.0025,
    skyDomeColor: 0xffffff,
    backgroundColor: 0x82c4f8,
    nightFactor: 0.0,
    exposure: 1.06,
  },
  {
    minute: 1080, // 18:00 Late Afternoon
    sunColor: 0xfed7aa,
    sunIntensity: 1.44,
    hemiSky: 0xfef3c7,
    hemiGround: 0x52574c,
    hemiIntensity: 0.76,
    rimIntensity: 0.42,
    fogColor: 0xd9c2ad,
    fogDensity: 0.0032,
    skyDomeColor: 0xf2ccb0,
    backgroundColor: 0x8bb0d1,
    nightFactor: 0.12,
    exposure: 1.06,
  },
  {
    minute: 1170, // 19:30 Sunset
    sunColor: 0xfb923c,
    sunIntensity: 1.15,
    hemiSky: 0xfdba74,
    hemiGround: 0x323746,
    hemiIntensity: 0.68,
    rimIntensity: 0.5,
    fogColor: 0x9c645a,
    fogDensity: 0.0044,
    skyDomeColor: 0xc97b66,
    backgroundColor: 0x58384c,
    nightFactor: 0.48,
    exposure: 1.08,
  },
  {
    minute: 1290, // 21:30 Night
    sunColor: 0x9bc4ff,
    sunIntensity: 0.5,
    hemiSky: 0x3b5882,
    hemiGround: 0x16202e,
    hemiIntensity: 0.46,
    rimIntensity: 0.56,
    fogColor: 0x142136,
    fogDensity: 0.0072,
    skyDomeColor: 0x182942,
    backgroundColor: 0x0f1a2b,
    nightFactor: 1.0,
    exposure: 1.04,
  },
  {
    minute: 1440, // 24:00 Wrap
    sunColor: 0x9bc4ff,
    sunIntensity: 0.48,
    hemiSky: 0x3b5882,
    hemiGround: 0x16202e,
    hemiIntensity: 0.44,
    rimIntensity: 0.56,
    fogColor: 0x132033,
    fogDensity: 0.0074,
    skyDomeColor: 0x16263d,
    backgroundColor: 0x0e1828,
    nightFactor: 1.0,
    exposure: 1.04,
  },
];

const _cA = new THREE.Color();
const _cB = new THREE.Color();

function lerpColorHex(hexA: number, hexB: number, t: number): THREE.Color {
  _cA.setHex(hexA);
  _cB.setHex(hexB);
  return _cA.clone().lerp(_cB, t);
}

/**
 * Computes smooth atmospheric lighting, sun angles, fog, and streetlight status
 * across 24h time of day and active weather.
 */
export function getLightingForClock(
  clock: WorldClockState,
  lightningTimer = 0,
): WeatherLightingConfig {
  const m = ((clock.timeMinutes % 1440) + 1440) % 1440;

  let kfA = TIME_KEYFRAMES[0];
  let kfB = TIME_KEYFRAMES[TIME_KEYFRAMES.length - 1];
  for (let i = 0; i < TIME_KEYFRAMES.length - 1; i++) {
    if (m >= TIME_KEYFRAMES[i].minute && m <= TIME_KEYFRAMES[i + 1].minute) {
      kfA = TIME_KEYFRAMES[i];
      kfB = TIME_KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(1, kfB.minute - kfA.minute);
  const alpha = THREE.MathUtils.clamp((m - kfA.minute) / span, 0, 1);

  const sunColor = lerpColorHex(kfA.sunColor, kfB.sunColor, alpha);
  let sunIntensity = THREE.MathUtils.lerp(kfA.sunIntensity, kfB.sunIntensity, alpha);
  const hemiSkyColor = lerpColorHex(kfA.hemiSky, kfB.hemiSky, alpha);
  const hemiGroundColor = lerpColorHex(kfA.hemiGround, kfB.hemiGround, alpha);
  let hemiIntensity = THREE.MathUtils.lerp(kfA.hemiIntensity, kfB.hemiIntensity, alpha);
  const rimIntensity = THREE.MathUtils.lerp(kfA.rimIntensity, kfB.rimIntensity, alpha);
  const fogColor = lerpColorHex(kfA.fogColor, kfB.fogColor, alpha);
  let fogDensity = THREE.MathUtils.lerp(kfA.fogDensity, kfB.fogDensity, alpha);
  const skyDomeColor = lerpColorHex(kfA.skyDomeColor, kfB.skyDomeColor, alpha);
  const backgroundColor = lerpColorHex(kfA.backgroundColor, kfB.backgroundColor, alpha);
  const nightFactor = THREE.MathUtils.lerp(kfA.nightFactor, kfB.nightFactor, alpha);
  let exposure = THREE.MathUtils.lerp(kfA.exposure, kfB.exposure, alpha);

  // Sun / Moon arc position (stays well above horizon for crisp directional shadows)
  const rad = ((m - 360) / 1440) * Math.PI * 2;
  const sunElev = Math.abs(Math.sin(rad));
  const sunPos = new THREE.Vector3(
    Math.cos(rad) * 110 - 30,
    38 + sunElev * 65,
    Math.sin(rad * 0.5) * 70 + 85,
  );

  let streetLampsOn = nightFactor >= 0.45 || clock.timeOfDay === 'night' || clock.timeOfDay === 'late_night';
  let neonMult = 1.0 + nightFactor * 1.1;

  // Weather atmosphere modifiers (keep storm/rain moody without crushing to black)
  if (clock.weather === 'cloudy') {
    sunIntensity *= 0.76;
    hemiIntensity *= 0.96;
    fogDensity *= 1.3;
    fogColor.lerp(_cB.setHex(0xa8b7c6), 0.35 * (1 - nightFactor * 0.6));
    skyDomeColor.lerp(_cB.setHex(0x94a6b8), 0.42 * (1 - nightFactor * 0.55));
    backgroundColor.lerp(_cB.setHex(0x7c8fa3), 0.35 * (1 - nightFactor * 0.6));
  } else if (clock.weather === 'rain') {
    sunIntensity *= 0.62;
    hemiIntensity *= 0.92;
    fogDensity *= 1.48;
    fogColor.lerp(_cB.setHex(0x64788f), 0.42 * (1 - nightFactor * 0.55));
    skyDomeColor.lerp(_cB.setHex(0x5b6e84), 0.5 * (1 - nightFactor * 0.5));
    backgroundColor.lerp(_cB.setHex(0x4b5d72), 0.44 * (1 - nightFactor * 0.55));
    neonMult *= 1.25;
    if (nightFactor >= 0.25) streetLampsOn = true;
  } else if (clock.weather === 'heavy_rain') {
    sunIntensity *= 0.52;
    hemiIntensity *= 0.88;
    fogDensity *= 1.75;
    fogColor.lerp(_cB.setHex(0x495c73), 0.5 * (1 - nightFactor * 0.45));
    skyDomeColor.lerp(_cB.setHex(0x3f5166), 0.58 * (1 - nightFactor * 0.4));
    backgroundColor.lerp(_cB.setHex(0x314154), 0.52 * (1 - nightFactor * 0.45));
    neonMult *= 1.38;
    streetLampsOn = true;
  } else if (clock.weather === 'fog') {
    sunIntensity *= 0.56;
    hemiIntensity *= 0.98;
    fogDensity *= 2.85;
    const mistHex = nightFactor > 0.5 ? 0x2a3b52 : 0xd2dce4;
    fogColor.lerp(_cB.setHex(mistHex), 0.7);
    skyDomeColor.lerp(_cB.setHex(mistHex), 0.64);
    backgroundColor.lerp(_cB.setHex(mistHex), 0.68);
    if (nightFactor >= 0.25) streetLampsOn = true;
  } else if (clock.weather === 'storm') {
    sunIntensity *= 0.45;
    hemiIntensity *= 0.85;
    fogDensity *= 1.9;
    fogColor.lerp(_cB.setHex(0x28364a), 0.56 * (1 - nightFactor * 0.35));
    skyDomeColor.lerp(_cB.setHex(0x223045), 0.65 * (1 - nightFactor * 0.3));
    backgroundColor.lerp(_cB.setHex(0x1b273a), 0.58 * (1 - nightFactor * 0.35));
    neonMult *= 1.45;
    streetLampsOn = true;
  }

  // Lightning burst: instantaneous cold white flash during storms
  if (lightningTimer > 0) {
    const flashPower = Math.min(1, lightningTimer / 0.14);
    sunColor.setHex(0xeef6ff);
    sunIntensity = 3.8 * flashPower;
    hemiSkyColor.setHex(0xe0f2fe);
    hemiIntensity = 1.65 * flashPower;
    skyDomeColor.lerp(_cB.setHex(0xcbd5e1), 0.45 * flashPower);
    exposure = 1.24;
  }

  return {
    sunColor,
    sunIntensity,
    sunPosition: sunPos,
    hemiSkyColor,
    hemiGroundColor,
    hemiIntensity,
    rimIntensity,
    fogColor,
    fogDensity,
    skyDomeColor,
    backgroundColor,
    streetLampsOn,
    nightFactor,
    neonIntensityMultiplier: neonMult,
    exposure,
    wetness: clock.wetness,
  };
}

/**
 * Lightweight 1-draw-call LineSegments Rain Particle System anchored around the camera.
 * Supports live particle budget changes via setParticleBudget() with zero buffer reallocation.
 */
export class RainParticleSystem {
  public mesh: THREE.LineSegments;
  private geo: THREE.BufferGeometry;
  private mat: THREE.LineBasicMaterial;
  private positions: Float32Array;
  private velocities: Float32Array;
  private maxCount: number;
  private activeCount: number;
  private boxSize: THREE.Vector3;
  private anchoredToCamera = false;
  private lastCamX = 0;
  private lastCamZ = 0;

  constructor(maxParticleCount = 900) {
    this.maxCount = maxParticleCount;
    this.activeCount = maxParticleCount;
    this.boxSize = new THREE.Vector3(26, 16, 26);
    this.positions = new Float32Array(this.maxCount * 6);
    this.velocities = new Float32Array(this.maxCount);

    for (let i = 0; i < this.maxCount; i++) {
      const x = (Math.random() - 0.5) * this.boxSize.x;
      const y = Math.random() * this.boxSize.y;
      const z = (Math.random() - 0.5) * this.boxSize.z;
      this.velocities[i] = 22 + Math.random() * 9;
      const base = i * 6;
      this.positions[base] = x;
      this.positions[base + 1] = y;
      this.positions[base + 2] = z;
      this.positions[base + 3] = x + 0.09;
      this.positions[base + 4] = y + 0.85;
      this.positions[base + 5] = z + 0.04;
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setDrawRange(0, this.activeCount * 2);

    this.mat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });

    this.mesh = new THREE.LineSegments(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  setParticleBudget(count: number) {
    const clamped = Math.max(0, Math.min(this.maxCount, Math.floor(count)));
    if (clamped !== this.activeCount) {
      this.activeCount = clamped;
      this.geo.setDrawRange(0, clamped * 2);
    }
  }

  private scatterVolumeAround(cameraPos: THREE.Vector3, streakLen: number, windDx: number) {
    const posAttr = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const pos = posAttr.array as Float32Array;
    for (let i = 0; i < this.maxCount; i++) {
      const base = i * 6;
      const px = cameraPos.x + (Math.random() - 0.5) * this.boxSize.x;
      const py = cameraPos.y - 3 + Math.random() * this.boxSize.y;
      const pz = cameraPos.z + (Math.random() - 0.5) * this.boxSize.z;
      pos[base] = px;
      pos[base + 1] = py;
      pos[base + 2] = pz;
      pos[base + 3] = px + windDx;
      pos[base + 4] = py + streakLen;
      pos[base + 5] = pz + 0.03;
    }
    posAttr.needsUpdate = true;
    this.anchoredToCamera = true;
    this.lastCamX = cameraPos.x;
    this.lastCamZ = cameraPos.z;
  }

  update(cameraPos: THREE.Vector3, isRaining: boolean, intensity: number, dt: number) {
    if (!isRaining || intensity <= 0.05 || this.activeCount <= 0) {
      this.mesh.visible = false;
      this.anchoredToCamera = false;
      return;
    }
    this.mesh.visible = true;
    this.mat.opacity = Math.min(0.76, 0.34 + intensity * 0.38);

    const streakLen = 0.72 + intensity * 0.42;
    const windDx = 0.11 * intensity;

    if (
      !this.anchoredToCamera ||
      Math.hypot(cameraPos.x - this.lastCamX, cameraPos.z - this.lastCamZ) > 10
    ) {
      this.scatterVolumeAround(cameraPos, streakLen, windDx);
      return;
    }
    this.lastCamX = cameraPos.x;
    this.lastCamZ = cameraPos.z;

    const posAttr = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const pos = posAttr.array as Float32Array;
    const halfX = this.boxSize.x * 0.5;
    const halfZ = this.boxSize.z * 0.5;
    const minY = cameraPos.y - 3.0;
    const maxY = minY + this.boxSize.y;

    for (let i = 0; i < this.activeCount; i++) {
      const base = i * 6;
      let px = pos[base] - windDx * dt * 16;
      let py = pos[base + 1] - this.velocities[i] * dt;
      let pz = pos[base + 2];

      if (py < minY) {
        py = maxY - Math.random() * 2.5;
        px = cameraPos.x + (Math.random() - 0.5) * this.boxSize.x;
        pz = cameraPos.z + (Math.random() - 0.5) * this.boxSize.z;
      } else if (
        Math.abs(px - cameraPos.x) > halfX ||
        Math.abs(pz - cameraPos.z) > halfZ
      ) {
        px = cameraPos.x + (Math.random() - 0.5) * this.boxSize.x;
        pz = cameraPos.z + (Math.random() - 0.5) * this.boxSize.z;
      }

      pos[base] = px;
      pos[base + 1] = py;
      pos[base + 2] = pz;
      pos[base + 3] = px + windDx;
      pos[base + 4] = py + streakLen;
      pos[base + 5] = pz + 0.03;
    }
    posAttr.needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}
