import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canBulkBuyConsumable,
  filterMapPois,
  findKeyBindingConflicts,
  formatDistanceMeters,
  getCompassLabelFromDelta,
  getDistanceMeters,
  getHudScaleFactor,
  getNearestPoi,
  getWeaponStatBars,
  mapSvgClickToWorld,
  sanitizeHudScale,
} from './uiHelpers';
import { DEFAULT_KEY_BINDINGS, WEAPON_SHOP_ITEMS } from './worldData';
import { GAS_SHOP_ITEMS } from './consumables';

test('distance and compass helpers compute accurate values for navigation', () => {
  assert.equal(getDistanceMeters(0, 0, 3, 4), 5);
  assert.equal(formatDistanceMeters(42.4), '42 m');
  assert.equal(formatDistanceMeters(1350), '1.4 km');
  assert.equal(getCompassLabelFromDelta(0, -10), 'N');
  assert.equal(getCompassLabelFromDelta(10, 0), 'O');
  assert.equal(getCompassLabelFromDelta(0, 10), 'S');
  assert.equal(getCompassLabelFromDelta(-10, 0), 'W');
  assert.equal(getCompassLabelFromDelta(10, -10), 'NO');
  assert.equal(getCompassLabelFromDelta(0, 0), 'HIER');
});

test('filterMapPois and getNearestPoi distinguish surface vs underground and search terms', () => {
  const surfaceBlack = filterMapPois('blackmarket', '', false);
  assert.ok(surfaceBlack.some((p) => p.id === 'poi-schwarzmarkt-entry'));
  assert.ok(!surfaceBlack.some((p) => p.id === 'poi-kroll'));

  const undergroundBlack = filterMapPois('blackmarket', '', true);
  assert.ok(undergroundBlack.some((p) => p.id === 'poi-kroll'));
  assert.ok(undergroundBlack.some((p) => p.id === 'poi-viktor'));

  const gasSearch = filterMapPois('all', 'tankstelle', false);
  assert.equal(gasSearch.length, 3);

  const nearestGas = getNearestPoi(-70, 12, 'shop', false);
  assert.equal(nearestGas?.id, 'poi-gas-westside');
});

test('weapon stat bars, bulk buy, key conflict detection, and HUD scale work reliably', () => {
  const pistol = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-pistol')!;
  const stats = getWeaponStatBars(pistol);
  assert.ok(stats.damage > 70 && stats.damage <= 100);
  assert.ok(stats.range > 80 && stats.range <= 100);
  assert.ok(stats.speed > 70 && stats.speed <= 100);

  const cola = GAS_SHOP_ITEMS.find((c) => c.id === 'item-cola')!;
  assert.equal(canBulkBuyConsumable(30, cola, 3), true);
  assert.equal(canBulkBuyConsumable(20, cola, 3), false);
  assert.equal(canBulkBuyConsumable(100, cola, 0), false);

  assert.equal(Object.keys(findKeyBindingConflicts(DEFAULT_KEY_BINDINGS)).length, 0);
  const conflicted = { ...DEFAULT_KEY_BINDINGS, crouch: DEFAULT_KEY_BINDINGS.jump };
  const result = findKeyBindingConflicts(conflicted);
  assert.deepEqual(result.crouch, ['jump']);
  assert.deepEqual(result.jump, ['crouch']);

  assert.equal(sanitizeHudScale('compact'), 'compact');
  assert.equal(sanitizeHudScale('invalid'), 'normal');
  assert.equal(getHudScaleFactor('large'), 1.1);
});

test('mapSvgClickToWorld maps center of surface and underground maps consistently', () => {
  const centerSurface = mapSvgClickToWorld(0.5, 0.5, false);
  assert.equal(centerSurface.x, 0);
  assert.equal(centerSurface.z, 0);

  const originUG = mapSvgClickToWorld(0, 0, true);
  assert.equal(originUG.x, -17);
  assert.equal(originUG.z, -78);
});
