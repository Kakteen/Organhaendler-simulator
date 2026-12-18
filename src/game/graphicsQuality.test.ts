import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectMobileOrTablet,
  DynamicPointLightSource,
  resolveGraphicsProfile,
  selectNearestPointLightIndices,
} from './graphicsQuality';

test('detects iPadOS Safari reporting Macintosh UA via coarse pointer and touch points', () => {
  const iPadEnv = {
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    hasCoarsePointer: true,
    maxTouchPoints: 5,
    innerWidth: 1024,
    innerHeight: 768,
  };
  assert.equal(detectMobileOrTablet(iPadEnv), true);

  const profile = resolveGraphicsProfile('auto', iPadEnv, false, 2);
  assert.equal(profile.preset, 'medium');
  assert.equal(profile.isMobile, true);
  assert.equal(profile.antialias, false);
  assert.equal(profile.pixelRatio, 1.15);
  assert.equal(profile.shadowMapSize, 2048);
  assert.equal(profile.shadowType, 'pcfsoft');
  assert.equal(profile.maxTextureSize, 256);
  assert.equal(profile.maxPointLights, 2);
  assert.equal(profile.rainParticles, 480);
});

test('low-memory mobile devices auto-select low preset with shadows disabled', () => {
  const lowPhone = resolveGraphicsProfile(
    'auto',
    {
      userAgent: 'Mozilla/5.0 (Linux; Android 13; Mobile)',
      hasCoarsePointer: true,
      maxTouchPoints: 5,
      deviceMemory: 2,
      innerWidth: 390,
    },
    false,
    3,
  );
  assert.equal(lowPhone.preset, 'low');
  assert.equal(lowPhone.shadowsEnabled, false);
  assert.equal(lowPhone.pixelRatio, 1);
  assert.equal(lowPhone.maxPointLights, 1);
  assert.equal(lowPhone.terrainSegments, 80);
  assert.equal(lowPhone.rainParticles, 240);
});

test('desktop browsers auto-select high preset and keep explicit overrides working', () => {
  const desktopEnv = {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0',
    hasCoarsePointer: false,
    maxTouchPoints: 0,
    innerWidth: 1440,
    innerHeight: 900,
  };
  assert.equal(detectMobileOrTablet(desktopEnv), false);

  const autoDesktop = resolveGraphicsProfile('auto', desktopEnv, false, 2);
  assert.equal(autoDesktop.preset, 'high');
  assert.equal(autoDesktop.antialias, true);
  assert.equal(autoDesktop.pixelRatio, 1.5);
  assert.equal(autoDesktop.maxTextureSize, 512);
  assert.equal(autoDesktop.maxPointLights, 4);
  assert.equal(autoDesktop.rainParticles, 900);

  const forcedLow = resolveGraphicsProfile('low', desktopEnv, false, 2);
  assert.equal(forcedLow.preset, 'low');
  assert.equal(forcedLow.shadowsEnabled, false);
  assert.equal(forcedLow.antialias, false);
});

test('software WebGL scales only rendering cost without altering scene/geometry budgets', () => {
  const desktopEnv = { hasCoarsePointer: false, maxTouchPoints: 0, innerWidth: 1440 };
  const hw = resolveGraphicsProfile('auto', desktopEnv, false, 2);
  const sw = resolveGraphicsProfile('auto', desktopEnv, true, 2);

  assert.equal(sw.pixelRatio, 1);
  assert.equal(sw.antialias, false);
  assert.equal(sw.shadowsEnabled, false);
  assert.equal(sw.terrainSegments, hw.terrainSegments);
  assert.equal(sw.maxTextureSize, hw.maxTextureSize);
  assert.equal(sw.rainParticles, hw.rainParticles);
});

test('selectNearestPointLightIndices picks closest active lights within budget', () => {
  const sources: DynamicPointLightSource[] = [
    { x: 50, y: 4, z: 0, color: 0xffffff, dayIntensity: 0, nightIntensity: 10, distance: 22, decay: 1.5 },
    { x: 4, y: 4, z: 2, color: 0xffaa00, dayIntensity: 8, nightIntensity: 12, distance: 16, decay: 1.4 },
    { x: -3, y: 4, z: -1, color: 0x00ffff, dayIntensity: 14, nightIntensity: 14, distance: 18, decay: 1.4 },
    { x: 9, y: 4, z: 0, color: 0xff00ff, dayIntensity: 10, nightIntensity: 10, distance: 18, decay: 1.4 },
  ];
  const outIdx = [-1, -1];
  const outDist = [0, 0];

  const countDay = selectNearestPointLightIndices(sources, 0, 0, false, 2, outIdx, outDist);
  assert.equal(countDay, 2);
  const pickedDay = outIdx.slice(0, countDay).sort((a, b) => a - b);
  assert.deepEqual(pickedDay, [1, 2]);
});
