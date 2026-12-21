import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEER_INPUT_DELAY_SEC,
  buyConsumable,
  computeDrunkBlurPx,
  computeDrunkIntensity,
  consumeConsumable,
  consumeDueAction,
  consumeDueCameraDelta,
  createControlDelayQueue,
  GAS_SHOP_ITEMS,
  getConsumableForHotbarCode,
  getOwnedHotbarConsumables,
  getTotalConsumableCount,
  scheduleDelayedAction,
  scheduleDelayedCameraDelta,
  seedControlDelayQueue,
  stepDelayedContinuousControls,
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
import {
  applyAutoShopSpikeAction,
  AUTO_SHOP_UPGRADES,
  doesPlayerOverlapSchwarzmarktBarriers,
  doesVanOverlapSchwarzmarktBarriers,
  hasActiveVanSpikes,
  isVanInAutoShopBay,
  SCHWARZMARKT_VAN_SPAWN,
} from './worldData';
import * as THREE from 'three';
import { createVehiclePhysicsState, stepDynamicProps } from './worldPhysics';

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

test('Bier heals 40 HP, enables drunk effect, and delays controls by 0.5 seconds', () => {
  const beer = GAS_SHOP_ITEMS.find((i) => i.id === 'item-beer')!;
  assert.equal(beer.healHp, 40);
  assert.equal(beer.drunkSec, 45);
  assert.equal(beer.speedBoostSec, 45);
  assert.equal(BEER_INPUT_DELAY_SEC, 0.5);

  assert.equal(computeDrunkIntensity(0, 45), 0);
  assert.equal(computeDrunkIntensity(22, 45), 1);
  assert.ok(computeDrunkIntensity(0.75, 45) > 0 && computeDrunkIntensity(0.75, 45) < 1);
  assert.equal(computeDrunkBlurPx(0, 2), 0);
  assert.ok(computeDrunkBlurPx(1, 2) > 2);

  const q = createControlDelayQueue();
  seedControlDelayQueue(q, 1.0, {
    moveX: 0,
    moveY: 0,
    sprint: false,
    brake: false,
    crouch: false,
  });

  // Push forward input at t = 1.0s; should NOT apply until t = 1.5s
  const atStart = stepDelayedContinuousControls(q, 1.0, {
    moveX: 0,
    moveY: 1,
    sprint: true,
    brake: false,
    crouch: false,
  });
  assert.equal(atStart.moveY, 0);
  assert.equal(atStart.sprint, false);

  const atMid = stepDelayedContinuousControls(q, 1.4, {
    moveX: 0,
    moveY: 1,
    sprint: true,
    brake: false,
    crouch: false,
  });
  assert.equal(atMid.moveY, 0);

  const atDelayed = stepDelayedContinuousControls(q, 1.51, {
    moveX: 0,
    moveY: 0,
    sprint: false,
    brake: false,
    crouch: false,
  });
  assert.equal(atDelayed.moveY, 1);
  assert.equal(atDelayed.sprint, true);

  // Action & camera delta also delay by 0.5s
  scheduleDelayedAction(q.jumps, 2.0);
  assert.equal(consumeDueAction(q.jumps, 2.49), false);
  assert.equal(consumeDueAction(q.jumps, 2.5), true);
  assert.equal(consumeDueAction(q.jumps, 2.6), false);

  scheduleDelayedCameraDelta(q, 3.0, 0.25, -0.1);
  assert.deepEqual(consumeDueCameraDelta(q, 3.49), { yaw: 0, pitch: 0 });
  assert.deepEqual(consumeDueCameraDelta(q, 3.5), { yaw: 0.25, pitch: -0.1 });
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

test('Auto-Shop bay bounds detect parked Van inside Werkstatt Ost and expose Spike-Upgrade', () => {
  assert.equal(isVanInAutoShopBay(97.9, -39.25, false), true);
  assert.equal(isVanInAutoShopBay(106.8, -39.25, false), false);
  assert.equal(isVanInAutoShopBay(97.9, -28.0, false), false);
  assert.equal(isVanInAutoShopBay(97.9, -39.25, true), false);

  const spikes = AUTO_SHOP_UPGRADES.find((u) => u.id === 'upgrade-spikes');
  assert.ok(spikes, 'Expected upgrade-spikes in AUTO_SHOP_UPGRADES');
  assert.equal(spikes.price, 2500);

  // Buying requires Van in bay + >= $2500
  const blockedOutside = applyAutoShopSpikeAction({
    cash: 3000,
    ownedUpgrades: [],
    vanSpikesEquipped: false,
    vanInAutoShop: false,
    vanUnderground: false,
    upgrade: spikes,
  });
  assert.equal(blockedOutside.ok, false);

  const bought = applyAutoShopSpikeAction({
    cash: 3000,
    ownedUpgrades: [],
    vanSpikesEquipped: false,
    vanInAutoShop: true,
    vanUnderground: false,
    upgrade: spikes,
  });
  assert.equal(bought.ok, true);
  assert.equal(bought.action, 'bought');
  assert.equal(bought.cash, 500);
  assert.equal(bought.vanSpikesEquipped, true);
  assert.equal(hasActiveVanSpikes(bought.ownedUpgrades, bought.vanSpikesEquipped), true);

  // Kfz-Meister can demount spikes without charging again
  const demounted = applyAutoShopSpikeAction({
    cash: bought.cash,
    ownedUpgrades: bought.ownedUpgrades,
    vanSpikesEquipped: bought.vanSpikesEquipped,
    vanInAutoShop: true,
    vanUnderground: false,
    upgrade: spikes,
  });
  assert.equal(demounted.ok, true);
  assert.equal(demounted.action, 'demounted');
  assert.equal(demounted.cash, 500);
  assert.equal(demounted.vanSpikesEquipped, false);
  assert.equal(hasActiveVanSpikes(demounted.ownedUpgrades, demounted.vanSpikesEquipped), false);

  // And remount them later for free when Van is back in bay
  const remounted = applyAutoShopSpikeAction({
    cash: demounted.cash,
    ownedUpgrades: demounted.ownedUpgrades,
    vanSpikesEquipped: demounted.vanSpikesEquipped,
    vanInAutoShop: true,
    vanUnderground: false,
    upgrade: spikes,
  });
  assert.equal(remounted.ok, true);
  assert.equal(remounted.action, 'mounted');
  assert.equal(remounted.cash, 500);
  assert.equal(remounted.vanSpikesEquipped, true);
  assert.equal(hasActiveVanSpikes(remounted.ownedUpgrades, remounted.vanSpikesEquipped), true);
});

test('Schwarzmarkt barrier confines Van to elevator lane while keeping pedestrian passages clear', () => {
  // Van spawns clear and can drive a short distance forward out of elevator and back in
  assert.equal(
    doesVanOverlapSchwarzmarktBarriers(
      SCHWARZMARKT_VAN_SPAWN.x,
      SCHWARZMARKT_VAN_SPAWN.z,
      SCHWARZMARKT_VAN_SPAWN.yaw,
    ),
    false,
  );
  for (let vx = 16.5; vx <= 24.0; vx += 0.5) {
    assert.equal(
      doesVanOverlapSchwarzmarktBarriers(vx, -62, -Math.PI / 2),
      false,
      `Expected Van at x=${vx} to move freely along elevator lane`,
    );
  }

  // Van cannot cross into main Schwarzmarkt hall (x=13.3), North cryo bay (z=-65.8), or South bay (z=-58.2) at any angle
  for (let deg = 0; deg < 360; deg += 15) {
    const yaw = (deg * Math.PI) / 180;
    for (const z of [-65.0, -64.7, -63.0, -62.0, -61.0, -59.3, -59.0]) {
      assert.equal(
        doesVanOverlapSchwarzmarktBarriers(13.3, z, yaw),
        true,
        `Van at x=13.3, z=${z}, deg=${deg} must be blocked by West barrier`,
      );
    }
    assert.equal(
      doesVanOverlapSchwarzmarktBarriers(19.2, -65.8, yaw),
      true,
      `Van at z=-65.8, deg=${deg} must be blocked by North guardrail`,
    );
    assert.equal(
      doesVanOverlapSchwarzmarktBarriers(19.2, -58.2, yaw),
      true,
      `Van at z=-58.2, deg=${deg} must be blocked by South guardrail`,
    );
  }

  // Agent 47 on foot can walk straight through both 1.8m pedestrian gates (z=-64.7 & z=-59.3)
  for (const gateZ of [-64.7, -59.3]) {
    for (let px = 11.0; px <= 16.0; px += 0.25) {
      assert.equal(
        doesPlayerOverlapSchwarzmarktBarriers(px, gateZ),
        false,
        `Player at (${px}, ${gateZ}) must pass freely through pedestrian gate`,
      );
    }
  }
});

test('no invisible boundary walls exist at the old +/-146 or south 138 perimeter', () => {
  const hash = new TreeSpatialHash([]);
  const prop = {
    id: 'test-crate',
    kind: 'crate' as const,
    mesh: new THREE.Group(),
    x: 150,
    y: 0.4,
    z: 150,
    vx: 6,
    vy: 0,
    vz: 6,
    rotX: 0,
    yaw: 0,
    rotZ: 0,
    angVelX: 0,
    angVelY: 0,
    angVelZ: 0,
    radius: 0.35,
    halfHeight: 0.4,
    mass: 10,
    restitution: 0.3,
    sleeping: false,
    hitCooldown: 0,
  };
  stepDynamicProps(
    [prop],
    0.05,
    () => 0,
    [],
    hash,
    { x: 0, z: 0, yaw: 0, speed: 0 },
    createVehiclePhysicsState(),
    [],
    { x: 0, y: 0, z: 0, vx: 0, vz: 0, inVehicle: false, isUnderground: false },
    [],
  );
  assert.ok(prop.x > 150.1 && prop.z > 150.1, 'Dynamic props must travel past old +/-144/-134..136 bounds without bouncing off invisible walls');
});


