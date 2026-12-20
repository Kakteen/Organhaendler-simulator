import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHarborColliderAabbs,
  getHarborDeckHeightAt,
  HARBOR_PIER_DECK_Y,
  HARBOR_PROMENADE,
} from './harborLayout';
import { colliderContains } from './world';
import { SCHWARZMARKT_VAN_BARRIERS } from './worldData';

test('harbor pier ramps smoothly link promenade elevation to walkable pier decks', () => {
  // Promenade surface before ramp
  assert.equal(getHarborDeckHeightAt(128.0, 23.0), null);

  // North Cargo Pier ramp & deck
  const cargoStart = getHarborDeckHeightAt(129.8, -25.0);
  const cargoMid = getHarborDeckHeightAt(131.0, -25.0);
  const cargoDeck = getHarborDeckHeightAt(142.0, -25.0);
  assert.ok(cargoStart !== null && Math.abs(cargoStart - HARBOR_PROMENADE.surfaceY) < 1e-6);
  assert.ok(cargoMid !== null && cargoMid > HARBOR_PROMENADE.surfaceY && cargoMid < HARBOR_PIER_DECK_Y);
  assert.equal(cargoDeck, HARBOR_PIER_DECK_Y);

  // Central Marina Pier & South Lighthouse Jetty decks
  assert.equal(getHarborDeckHeightAt(144.0, 23.0), HARBOR_PIER_DECK_Y);
  assert.equal(getHarborDeckHeightAt(140.0, 81.0), HARBOR_PIER_DECK_Y);
});

test('all 3 harbor pier walkways & gantry crane span are completely clear of blocking colliders', () => {
  const colliders = buildHarborColliderAabbs();
  const isWalkBlocked = (x: number, z: number, r = 0.42) =>
    colliders.some((c) => colliderContains(c, x, z, r));

  // Walk onto North Cargo Pier straight under the Portal Crane (z=-25, x=128..148)
  for (let x = 128; x <= 148; x += 0.5) {
    assert.equal(isWalkBlocked(x, -25.0), false, `North Cargo Pier center blocked at x=${x}`);
  }

  // Walk onto Central Marina Pier (z=23, x=128..150)
  for (let x = 128; x <= 150; x += 0.5) {
    assert.equal(isWalkBlocked(x, 23.0), false, `Central Marina Pier center blocked at x=${x}`);
  }

  // Walk onto South Lighthouse Jetty toward Lighthouse (z=81, x=128..142)
  for (let x = 128; x <= 142; x += 0.5) {
    assert.equal(isWalkBlocked(x, 81.0), false, `South Jetty walkway blocked at x=${x}`);
  }
});

test('waterfront seawall, pier edges, moored ships, crane pillars, and lighthouse block noclip', () => {
  const colliders = buildHarborColliderAabbs();
  const isBlocked = (x: number, z: number, r = 0.42) =>
    colliders.some((c) => colliderContains(c, x, z, r));

  // Seawall blocks walking off promenade into water between piers
  assert.equal(isBlocked(132.0, 0.0), true);
  assert.equal(isBlocked(132.0, 50.0), true);
  assert.equal(isBlocked(132.0, -45.0), true);

  // Pier railings block falling off pier edges
  assert.equal(isBlocked(144.0, -34.8), true);
  assert.equal(isBlocked(155.8, -25.0), true);
  assert.equal(isBlocked(142.0, 13.7), true);
  assert.equal(isBlocked(151.8, 23.0), true);

  // Vessels, crane legs, lighthouse, harbor office, forklift & fuel tank are solid
  assert.equal(isBlocked(163.5, -22.5), true); // Cargo freighter
  assert.equal(isBlocked(143.5, 8.8), true); // Fishing trawler
  assert.equal(isBlocked(156.8, 23.5), true); // Sailboat
  assert.equal(isBlocked(137.4, -29.8), true); // Gantry crane leg
  assert.equal(isBlocked(145.4, 81.0), true); // Lighthouse
  assert.equal(isBlocked(95.4, 35.0), true); // Hafenmeisterei
  assert.equal(isBlocked(101.8, 39.2), true); // Forklift
  assert.equal(isBlocked(95.0, 42.6), true); // Diesel tank
});

test('Schwarzmarkt open container drive-in lane stays unobstructed between swung-out container doors', () => {
  const colliders = buildHarborColliderAabbs();
  const vanHalfWidth = 1.18;
  for (let x = 90; x <= 108; x += 0.5) {
    const blocked = colliders.some((c) => colliderContains(c, x, 54.0, vanHalfWidth));
    assert.equal(blocked, false, `Van lane into Schwarzmarkt container blocked at x=${x}`);
  }
  assert.ok(SCHWARZMARKT_VAN_BARRIERS.length > 0);
});
