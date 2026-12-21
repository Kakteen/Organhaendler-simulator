import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOakbridgeBuildingDoors,
  consumeCrowbarUse,
  CROWBAR_ITEM_ID,
  CROWBAR_MAX_USES,
  getCrowbarUsesLeft,
  isCrowbarOwned,
} from './buildingDoors';
import {
  acceptMarcoContract,
  canOfferNewMarcoContract,
  collectMarcoContractItem,
  createInitialMarcoContractState,
  deliverMarcoContract,
  ensureMarcoContractReady,
  formatContractCooldown,
  generateMarcoSpecialContract,
  getContractHidingSpot,
  getMarcoContractCooldownRemainingMs,
  getMarcoContractWaypoint,
  HOME_CONTRACT_HIDING_SPOTS,
  MARCO_CONTRACT_COOLDOWN_MS,
  MARCO_CONTRACT_MIN_REWARD,
  MARCO_CONTRACT_TEMPLATES,
  sanitizeMarcoContractState,
} from './marcoContracts';
import { buildTemplateInteriorColliders, filterInteriorCollidersAtY } from './buildingInteriorLayout';

test('crowbar breaks after exactly 2 uses and can be re-purchased', () => {
  assert.equal(CROWBAR_MAX_USES, 2);

  // Legacy save owning crowbar without crowbarUsesLeft defaults to 2 uses
  assert.equal(getCrowbarUsesLeft([CROWBAR_ITEM_ID], [CROWBAR_ITEM_ID]), 2);
  assert.equal(isCrowbarOwned([CROWBAR_ITEM_ID], [CROWBAR_ITEM_ID]), true);

  // 1st break-in: 2 -> 1 (still owned)
  const afterFirst = consumeCrowbarUse({
    ownedWeapons: ['weapon-bat', CROWBAR_ITEM_ID],
    ownedUpgrades: [CROWBAR_ITEM_ID],
    crowbarUsesLeft: 2,
  });
  assert.equal(afterFirst.broken, false);
  assert.equal(afterFirst.usesLeft, 1);
  assert.equal(afterFirst.ownedWeapons.includes(CROWBAR_ITEM_ID), true);
  assert.equal(afterFirst.ownedUpgrades.includes(CROWBAR_ITEM_ID), true);
  assert.equal(
    isCrowbarOwned(afterFirst.ownedWeapons, afterFirst.ownedUpgrades, afterFirst.usesLeft),
    true,
  );

  // 2nd break-in: 1 -> 0 (breaks and is removed)
  const afterSecond = consumeCrowbarUse({
    ownedWeapons: afterFirst.ownedWeapons,
    ownedUpgrades: afterFirst.ownedUpgrades,
    crowbarUsesLeft: afterFirst.usesLeft,
  });
  assert.equal(afterSecond.broken, true);
  assert.equal(afterSecond.usesLeft, 0);
  assert.equal(afterSecond.ownedWeapons.includes(CROWBAR_ITEM_ID), false);
  assert.equal(afterSecond.ownedUpgrades.includes(CROWBAR_ITEM_ID), false);
  assert.equal(afterSecond.ownedWeapons.includes('weapon-bat'), true);
  assert.equal(
    isCrowbarOwned(afterSecond.ownedWeapons, afterSecond.ownedUpgrades, afterSecond.usesLeft),
    false,
  );
});

test('all Marco special contracts pay at least 350 and target a private house', () => {
  assert.equal(MARCO_CONTRACT_MIN_REWARD, 350);
  assert.equal(MARCO_CONTRACT_COOLDOWN_MS, 20 * 60 * 1000);

  for (const tpl of MARCO_CONTRACT_TEMPLATES) {
    assert.ok(tpl.minReward >= 350, `${tpl.id} minReward ${tpl.minReward} < 350`);
    assert.ok(tpl.maxReward >= tpl.minReward);
  }

  const doors = buildOakbridgeBuildingDoors();
  for (let i = 0; i < 25; i++) {
    const c = generateMarcoSpecialContract(doors, 1000 + i, i);
    const door = doors.find((d) => d.id === c.targetDoorId);
    assert.ok(door && !door.isPublic && door.template === 'home');
    assert.ok(c.reward >= 350, `reward ${c.reward} < 350`);
    assert.equal(c.targetX, door.doorX);
    assert.equal(c.targetZ, door.doorZ);
    assert.equal(c.status, 'available');
  }
});

test('Marco contract lifecycle: offer -> accept (map mark) -> collect -> deliver (>=350) -> 20m cooldown', () => {
  const doors = buildOakbridgeBuildingDoors();
  const t0 = 1_000_000;

  let state = createInitialMarcoContractState();
  assert.equal(canOfferNewMarcoContract(state, t0), true);
  assert.equal(getMarcoContractWaypoint(state), null);

  state = ensureMarcoContractReady(state, doors, t0, () => 0.25);
  assert.ok(state.activeContract);
  assert.equal(state.activeContract.status, 'available');
  assert.ok(state.activeContract.reward >= 350);
  const targetDoorId = state.activeContract.targetDoorId;
  const expectedReward = state.activeContract.reward;

  // Accepting marks the house on the map
  state = acceptMarcoContract(state);
  assert.equal(state.activeContract?.status, 'accepted');
  const wpTarget = getMarcoContractWaypoint(state);
  assert.ok(wpTarget);
  assert.equal(wpTarget.x, state.activeContract?.targetX);
  assert.equal(wpTarget.z, state.activeContract?.targetZ);

  // Wrong house cannot collect item
  const wrongHouse = collectMarcoContractItem(state, 'home-wrong');
  assert.equal(wrongHouse.ok, false);

  // Target house collects item and redirects map marker to Marco
  const collected = collectMarcoContractItem(state, targetDoorId);
  assert.equal(collected.ok, true);
  state = collected.state;
  assert.equal(state.activeContract?.status, 'collected');
  const wpDeliver = getMarcoContractWaypoint(state);
  assert.ok(wpDeliver);
  assert.equal(wpDeliver.x, 0);
  assert.equal(wpDeliver.z, -67.5);

  // Delivering credits >= 350 and starts 20-minute cooldown
  const delivered = deliverMarcoContract(state, 100, t0 + 60_000);
  assert.equal(delivered.ok, true);
  assert.equal(delivered.reward, expectedReward);
  assert.equal(delivered.cash, 100 + expectedReward);
  assert.equal(delivered.state.activeContract, null);
  assert.equal(delivered.state.completedCount, 1);

  const remBefore = getMarcoContractCooldownRemainingMs(delivered.state, t0 + 60_000);
  assert.equal(remBefore, MARCO_CONTRACT_COOLDOWN_MS);
  assert.equal(formatContractCooldown(remBefore), '20:00');
  assert.equal(canOfferNewMarcoContract(delivered.state, t0 + 60_000 + MARCO_CONTRACT_COOLDOWN_MS - 1), false);
  assert.equal(canOfferNewMarcoContract(delivered.state, t0 + 60_000 + MARCO_CONTRACT_COOLDOWN_MS), true);

  // Sanitize clamps invalid low reward back to 350
  const sanitized = sanitizeMarcoContractState({
    ...state,
    activeContract: state.activeContract ? { ...state.activeContract, reward: 50 } : null,
  });
  assert.equal(sanitized.activeContract?.reward, 350);
});

test('Marco contract items hide discreetly on shelves/under bed and every interact spot is walkable', () => {
  const ids = HOME_CONTRACT_HIDING_SPOTS.map((s) => s.id);
  assert.ok(ids.includes('shelf_eg_bottom'));
  assert.ok(ids.includes('shelf_eg_top'));
  assert.ok(ids.includes('under_bed_og'));

  // Deterministic lookup per contract ID
  const spotA = getContractHidingSpot('marco-1-secret-usb-home-3');
  const spotB = getContractHidingSpot('marco-1-secret-usb-home-3');
  assert.deepEqual(spotA, spotB);

  const homeColliders = buildTemplateInteriorColliders('home');
  for (const spot of HOME_CONTRACT_HIDING_SPOTS) {
    const floorRelY = spot.interactY - -32; // BUILDING_INTERIOR_Y = -32
    const active = filterInteriorCollidersAtY(homeColliders, floorRelY);
    const blocked = active.some(
      (c) =>
        spot.interactX >= c.minX - 0.1 &&
        spot.interactX <= c.maxX + 0.1 &&
        spot.interactZ >= c.minZ - 0.1 &&
        spot.interactZ <= c.maxZ + 0.1,
    );
    assert.equal(blocked, false, `interact spot ${spot.id} is blocked by a collider`);
  }
});
