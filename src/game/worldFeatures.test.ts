import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buyConsumable,
  consumeConsumable,
  GAS_SHOP_ITEMS,
  getConsumableForHotbarCode,
  getOwnedHotbarConsumables,
  getTotalConsumableCount,
} from './consumables';
import {
  generateDenseForest,
  isPointExcludedFromForest,
  thinForestRandomly,
  TreeSpatialHash,
} from './forest';
import {
  findWorldBuildingOverlaps,
  OAKBRIDGE_ROADS,
} from './worldLayout';

test('GAS_SHOP_ITEMS contains Bier, Zigaretten, Bananen, Donuts, Cola and Chips', () => {
  const names = GAS_SHOP_ITEMS.map((item) => item.name);
  assert.deepEqual(names, ['Bier', 'Zigaretten', 'Bananen', 'Donuts', 'Cola', 'Chips']);
});

test('buyConsumable deducts cash and increments inventory, rejecting insufficient cash', () => {
  const beer = GAS_SHOP_ITEMS.find((i) => i.name === 'Bier')!;
  const res1 = buyConsumable(20, {}, beer);
  assert.equal(res1.ok, true);
  assert.equal(res1.cash, 5);
  assert.equal(res1.consumables[beer.id], 1);
  assert.equal(getTotalConsumableCount(res1.consumables), 1);

  const res2 = buyConsumable(res1.cash, res1.consumables, beer);
  assert.equal(res2.ok, false);
  assert.equal(res2.cash, 5);
  assert.equal(res2.consumables[beer.id], 1);
});

test('consumeConsumable decrements inventory and removes empty entries', () => {
  const chips = GAS_SHOP_ITEMS.find((i) => i.name === 'Chips')!;
  const res = consumeConsumable({ [chips.id]: 1 }, chips);
  assert.equal(res.ok, true);
  assert.equal(getTotalConsumableCount(res.consumables), 0);
  assert.equal(chips.id in res.consumables, false);

  const empty = consumeConsumable(res.consumables, chips);
  assert.equal(empty.ok, false);
});

test('getOwnedHotbarConsumables maps owned items to keys 5-0 for the bottom inventory bar', () => {
  const owned = {
    'item-beer': 2,
    'item-donuts': 1,
    'item-chips': 3,
  };
  const slots = getOwnedHotbarConsumables(owned);
  assert.equal(slots.length, 3);
  assert.equal(slots[0].item.name, 'Bier');
  assert.equal(slots[0].qty, 2);
  assert.equal(slots[0].keyLabel, '5');
  assert.equal(slots[1].item.name, 'Donuts');
  assert.equal(slots[1].keyLabel, '6');
  assert.equal(slots[2].item.name, 'Chips');
  assert.equal(slots[2].keyLabel, '7');

  assert.equal(getConsumableForHotbarCode(owned, 'Digit5')?.id, 'item-beer');
  assert.equal(getConsumableForHotbarCode(owned, 'Digit6')?.id, 'item-donuts');
  assert.equal(getConsumableForHotbarCode(owned, 'Digit9'), null);
});

test('generateDenseForest spaces open-area trees within <= 2.0m and thinForestRandomly removes 50% twice (to 25%)', () => {
  const boxes = [{ minX: -5, maxX: 5, minZ: -5, maxZ: 5 }];
  const segments = [{ x1: -20, z1: 12, x2: 20, z2: 12, halfWidth: 4 }];
  const circles = [{ x: -12, z: -12, radius: 5 }];

  const trees = generateDenseForest({
    minX: -20,
    maxX: 20,
    minZ: -20,
    maxZ: 20,
    spacing: 1.9,
    boxes,
    segments,
    circles,
  });

  assert.ok(trees.length > 150, `Expected dense forest, got ${trees.length} trees`);

  for (const t of trees) {
    assert.equal(
      isPointExcludedFromForest(t.x, t.z, boxes, segments, circles),
      false,
      `Tree (${t.x}, ${t.z}) unexpectedly inside exclusion zone`,
    );
  }

  let worstNearest = 0;
  for (let i = 0; i < trees.length; i++) {
    const a = trees[i];
    if (Math.abs(a.x) > 14 || Math.abs(a.z) > 14) continue;
    let nearest = Infinity;
    for (let j = 0; j < trees.length; j++) {
      if (i === j) continue;
      const d = Math.hypot(a.x - trees[j].x, a.z - trees[j].z);
      if (d < nearest) nearest = d;
    }
    if (nearest > worstNearest) worstNearest = nearest;
  }
  assert.ok(
    worstNearest <= 2.001,
    `Expected nearest tree spacing <= 2.0m, got ${worstNearest.toFixed(3)}m`,
  );

  let seed = 1337;
  const seededRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const thinned = thinForestRandomly(trees, 0.25, seededRng);
  assert.equal(thinned.length, Math.floor(trees.length * 0.25));

  const hash = new TreeSpatialHash(thinned);
  const sample = thinned[0];
  assert.equal(hash.collides(sample.x + 0.1, sample.z, 0.42), true);
  assert.equal(hash.collides(0, 0, 0.42), false);
});

test('no building, house, landmark, or container overlaps any Oakbridge road, sidewalk, or river', () => {
  const issues = findWorldBuildingOverlaps();
  assert.deepEqual(issues, [], `Found layout overlaps:\n${issues.join('\n')}`);
});

test('Oakbridge road network connects Süd-Halbinsel directly to Osthafen', () => {
  const link = OAKBRIDGE_ROADS.find((r) => r.id === 'peninsula-to-harbor');
  assert.ok(link, 'Expected peninsula-to-harbor connecting road');
  assert.equal(link.x1, 34);
  assert.equal(link.z1, 82);
  assert.equal(link.x2, 84);
  assert.equal(link.z2, 82);
});
