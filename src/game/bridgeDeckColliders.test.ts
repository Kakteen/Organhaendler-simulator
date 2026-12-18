import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildOakbridgeWorld } from './world';
import { OAKBRIDGE_BRIDGES } from './worldLayout';

// Minimal DOM/canvas stubs: the world builder creates texture canvases.
const noop = () => {};
const gradient = { addColorStop: noop };
const makeCtx = (canvas: any) => {
  const target: any = { canvas };
  return new Proxy(target, {
    get(t, prop) {
      if (prop === 'canvas') return t.canvas;
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createConicGradient') return () => gradient;
      if (prop === 'createPattern') return () => ({});
      if (prop === 'measureText') return () => ({ width: 0 });
      if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 });
      if (prop === 'createImageData') return () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 });
      if (prop === 'getContext') return () => t;
      return noop;
    },
    set(t, prop, value) { t[prop] = value; return true; },
  });
};
const makeCanvas = () => {
  const canvas: any = { width: 1, height: 1, style: {}, getContext: () => ctx, toDataURL: () => '', toBlob: (cb: any) => cb?.(null, new Blob()), addEventListener: noop, removeEventListener: noop, getBoundingClientRect: () => ({ width: 0, height: 0, left: 0, top: 0 }) };
  const ctx = makeCtx(canvas);
  return canvas;
};
(globalThis as any).document = {
  createElement: (tag: string) => (String(tag).toLowerCase() === 'canvas' ? makeCanvas() : { style: {}, appendChild: noop, setAttribute: noop, addEventListener: noop, getContext: () => makeCtx({}) }),
  createElementNS: () => ({ style: {}, appendChild: noop, setAttribute: noop, addEventListener: noop, removeEventListener: noop }),
  body: { appendChild: noop, removeChild: noop },
};
(globalThis as any).window = (globalThis as any);
(globalThis as any).requestAnimationFrame = (fn: any) => 0;
(globalThis as any).cancelAnimationFrame = noop;

test('no Ufermauer collider overlaps any bridge deck', () => {
  const world: any = buildOakbridgeWorld(new THREE.Scene(), 1);
  const overlaps: string[] = [];

  for (const b of OAKBRIDGE_BRIDGES) {
    const ns = b.orientation === 'ns';
    const minX = ns ? b.x - b.width / 2 : b.x - b.span / 2;
    const maxX = ns ? b.x + b.width / 2 : b.x + b.span / 2;
    const minZ = ns ? b.z - b.span / 2 : b.z - b.width / 2;
    const maxZ = ns ? b.z + b.span / 2 : b.z + b.width / 2;

    for (const c of world.surfaceColliders as any[]) {
      if (c.label !== 'Ufermauer') continue;
      if (c.maxX > minX && c.minX < maxX && c.maxZ > minZ && c.minZ < maxZ) {
        overlaps.push(
          `${b.id}: Ufermauer x=[${c.minX},${c.maxX}] z=[${c.minZ},${c.maxZ}] overlaps deck x=[${minX},${maxX}] z=[${minZ},${maxZ}]`,
        );
      }
    }
  }

  assert.deepEqual(overlaps, []);
});