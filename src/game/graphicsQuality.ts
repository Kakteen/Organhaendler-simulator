export type GraphicsQualityChoice = 'auto' | 'low' | 'medium' | 'high';
export type ResolvedGraphicsPreset = 'low' | 'medium' | 'high';
export type ShadowMapKind = 'pcf' | 'pcfsoft';

export interface DeviceEnvironmentInfo {
  hasCoarsePointer?: boolean;
  maxTouchPoints?: number;
  innerWidth?: number;
  innerHeight?: number;
  userAgent?: string;
  deviceMemory?: number;
}

export interface ResolvedGraphicsProfile {
  choice: GraphicsQualityChoice;
  preset: ResolvedGraphicsPreset;
  isMobile: boolean;
  pixelRatio: number;
  antialias: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  shadowDistance: number;
  shadowType: ShadowMapKind;
  maxPointLights: number;
  maxAnisotropy: number;
  maxTextureSize: number;
  terrainSegments: number;
  rainParticles: number;
  hudUpdateIntervalSec: number;
}

export interface DynamicPointLightSource {
  x: number;
  y: number;
  z: number;
  color: number;
  dayIntensity: number;
  nightIntensity: number;
  distance: number;
  decay: number;
}

/**
 * Detects phones and tablets — including iPadOS Safari which reports a Macintosh
 * user-agent while still exposing a coarse pointer and multi-touch points.
 */
export function detectMobileOrTablet(env: DeviceEnvironmentInfo): boolean {
  const ua = env.userAgent ?? '';
  if (/iPad|iPhone|iPod|Android|Mobile|Tablet|Silk|Kindle/i.test(ua)) {
    return true;
  }
  if (env.hasCoarsePointer) {
    return true;
  }
  if ((env.maxTouchPoints ?? 0) > 1) {
    return true;
  }
  if ((env.innerWidth ?? 1280) <= 900 && (env.maxTouchPoints ?? 0) > 0) {
    return true;
  }
  return false;
}

export function resolveGraphicsProfile(
  choice: GraphicsQualityChoice,
  env: DeviceEnvironmentInfo,
  isSoftwareGl: boolean,
  rawDevicePixelRatio = 1,
): ResolvedGraphicsProfile {
  const isMobile = detectMobileOrTablet(env);
  const safeDpr = Number.isFinite(rawDevicePixelRatio) ? Math.max(1, rawDevicePixelRatio) : 1;

  let preset: ResolvedGraphicsPreset;
  if (choice === 'auto') {
    if (isMobile) {
      preset =
        typeof env.deviceMemory === 'number' && env.deviceMemory <= 2 ? 'low' : 'medium';
    } else {
      preset = 'high';
    }
  } else {
    preset = choice;
  }

  if (preset === 'low') {
    return {
      choice,
      preset,
      isMobile,
      pixelRatio: isSoftwareGl ? 1 : Math.min(safeDpr, 1.0),
      antialias: false,
      shadowsEnabled: false,
      shadowMapSize: 512,
      shadowDistance: 40,
      shadowType: 'pcf',
      maxPointLights: 1,
      maxAnisotropy: 1,
      maxTextureSize: 256,
      terrainSegments: 80,
      rainParticles: 240,
      hudUpdateIntervalSec: 0.14,
    };
  }

  if (preset === 'medium') {
    return {
      choice,
      preset,
      isMobile,
      // 1.15x cap keeps retina iPads crisp while cutting fragment pixel fill by ~67% vs 2x
      pixelRatio: isSoftwareGl ? 1 : Math.min(safeDpr, 1.15),
      antialias: false,
      shadowsEnabled: !isSoftwareGl,
      shadowMapSize: 2048,
      shadowDistance: 48,
      shadowType: 'pcfsoft',
      maxPointLights: 2,
      maxAnisotropy: 2,
      maxTextureSize: 256,
      terrainSegments: 92,
      rainParticles: 480,
      hudUpdateIntervalSec: 0.1,
    };
  }

  return {
    choice,
    preset: 'high',
    isMobile,
    pixelRatio: isSoftwareGl ? 1 : Math.min(safeDpr, 1.5),
    antialias: !isSoftwareGl,
    shadowsEnabled: !isSoftwareGl,
    shadowMapSize: 2048,
    shadowDistance: 68,
    shadowType: 'pcfsoft',
    maxPointLights: 4,
    maxAnisotropy: 8,
    maxTextureSize: 512,
    terrainSegments: 104,
    rainParticles: 900,
    hudUpdateIntervalSec: 0.07,
  };
}

/**
 * Selects up to `maxCount` nearest active light sources without allocating any arrays.
 * Returns how many active sources were written into `outIndices`.
 */
export function selectNearestPointLightIndices(
  sources: readonly DynamicPointLightSource[],
  focusX: number,
  focusZ: number,
  isNight: boolean,
  maxCount: number,
  outIndices: number[],
  outDists: number[],
): number {
  const limit = Math.max(0, Math.min(maxCount, outIndices.length, outDists.length));
  let selectedCount = 0;

  for (let i = 0; i < sources.length; i++) {
    const s = sources[i];
    const intensity = isNight ? s.nightIntensity : s.dayIntensity;
    if (intensity <= 0.01) continue;

    const dx = s.x - focusX;
    const dz = s.z - focusZ;
    const maxRange = s.distance + 26;
    const distSq = dx * dx + dz * dz;
    if (distSq > maxRange * maxRange) continue;

    if (selectedCount < limit) {
      outIndices[selectedCount] = i;
      outDists[selectedCount] = distSq;
      selectedCount++;
    } else {
      let worstIdx = 0;
      let worstDist = outDists[0];
      for (let k = 1; k < selectedCount; k++) {
        if (outDists[k] > worstDist) {
          worstDist = outDists[k];
          worstIdx = k;
        }
      }
      if (distSq < worstDist) {
        outIndices[worstIdx] = i;
        outDists[worstIdx] = distSq;
      }
    }
  }

  return selectedCount;
}
