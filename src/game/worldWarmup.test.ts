import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorldWarmupPasses,
  computeWarmupProgress,
  getWarmupPhaseLabel,
} from './worldWarmup';

describe('worldWarmup', () => {
  it('covers every Oakbridge region and interior layer on hardware WebGL', () => {
    const passes = buildWorldWarmupPasses(false);
    assert.ok(passes.length >= 6);

    const layers = new Set(passes.map((p) => p.layer));
    assert.ok(layers.has('surface'));
    assert.ok(layers.has('underground'));
    assert.ok(layers.has('van_interior'));
    assert.ok(layers.has('building_interior'));

    // Covers all 4 map quadrants around Oakbridge so every building/road/harbor uploads to GPU
    const surfacePasses = passes.filter((p) => p.layer === 'surface');
    assert.ok(surfacePasses.some((p) => p.lookZ < -40)); // Northwood
    assert.ok(surfacePasses.some((p) => p.lookX > 60)); // East Harbor
    assert.ok(surfacePasses.some((p) => p.lookZ > 40)); // Southbridge / Waldstück
    assert.ok(surfacePasses.some((p) => p.enablePuddles === true)); // Wet road/puddle shader
    assert.ok(surfacePasses.some((p) => p.enableNightProps === true)); // Night emissive/light state
  });

  it('uses a compact warmup pass set for software WebGL fallback', () => {
    const sw = buildWorldWarmupPasses(true);
    const hw = buildWorldWarmupPasses(false);
    assert.ok(sw.length > 0 && sw.length < hw.length);
  });

  it('computes clamped warmup progress and readable German phase labels', () => {
    assert.equal(computeWarmupProgress(0, 7), 0);
    assert.equal(computeWarmupProgress(7, 7), 1);
    assert.equal(computeWarmupProgress(12, 7), 1);
    assert.equal(computeWarmupProgress(-2, 7), 0);
    assert.equal(computeWarmupProgress(0, 0), 1);

    const passes = buildWorldWarmupPasses(false);
    assert.match(getWarmupPhaseLabel(passes[0]), /^Lade Region:/);
    assert.equal(getWarmupPhaseLabel(undefined), 'Oakbridge bereit');
  });
});
