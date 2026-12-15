import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerAttackHit,
  applyVanCollisionRagdoll,
  canAimWeapon,
  canAttachSuppressor,
  craftPistolWithSuppressor,
  createRagdollState,
  findAutoAimHeadTarget,
  stepRagdollPhysics,
  type PedCombatTarget,
} from './combatPhysics';
import {
  generateNpcOrgans,
  getPreviousRequiredWeapon,
  ORGAN_TYPES,
  WEAPON_PROGRESSION,
  WEAPON_SHOP_ITEMS,
} from './worldData';

function makePed(x = 0, z = 0): PedCombatTarget {
  return {
    ...createRagdollState(x, z, 0),
    state: 'walking',
    hits: 0,
    hitFlash: 0,
  };
}

test('weapon progression removes knife/knuckles and orders Bat -> Revolver -> Pistol -> Suppressor', () => {
  const ids = WEAPON_PROGRESSION.map((w) => w.id);
  assert.deepEqual(ids, ['weapon-bat', 'weapon-revolver', 'weapon-pistol', 'item-suppressor']);

  const bat = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-bat');
  const revolver = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-revolver');
  const pistol = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-pistol');
  const suppressor = WEAPON_SHOP_ITEMS.find((w) => w.id === 'item-suppressor');
  assert.ok(bat && revolver && pistol && suppressor);
  assert.equal(bat.price, 650);
  assert.equal(revolver.price, 1200);
  assert.equal(pistol.price, 1850);
  assert.equal(suppressor.price, 850);
  assert.ok((revolver.cooldown ?? 0) > (pistol.cooldown ?? 0), 'Revolver should shoot slower than Pistol');

  assert.equal(getPreviousRequiredWeapon('weapon-bat'), null);
  assert.equal(getPreviousRequiredWeapon('weapon-revolver')?.id, 'weapon-bat');
  assert.equal(getPreviousRequiredWeapon('weapon-pistol')?.id, 'weapon-revolver');
  assert.equal(getPreviousRequiredWeapon('item-suppressor')?.id, 'weapon-pistol');
});

test('organ values are scaled down so the most expensive organ brings at most $100', () => {
  const values = ORGAN_TYPES.map((o) => o.value);
  assert.equal(Math.max(...values), 100);
  assert.ok(values.every((v) => v <= 100 && v > 0));

  for (let i = 0; i < 10; i++) {
    const batch = generateNpcOrgans();
    assert.equal(batch.length, 3);
    assert.equal(new Set(batch.map((o) => o.typeId)).size, 3);
    assert.ok(batch.every((o) => o.value <= 100 && o.value > 0));
  }
});

test('baseball bat first hit ragdolls NPC and they get back up; second hit knocks them out permanently', () => {
  const bat = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-bat');
  assert.ok(bat);
  const ped = makePed(0, 0);

  // First bat hit: knockdown ragdoll -> settles -> gets back up
  const hit1 = applyPlayerAttackHit(ped, bat, 0, 1, 0.7);
  assert.equal(hit1.knockedOut, false);
  assert.equal(hit1.knockdownOnly, true);
  assert.equal(ped.state, 'ragdoll_recover');
  assert.ok(ped.vz > 4, 'NPC should be knocked backward');

  const noWall = () => false;
  for (let i = 0; i < 300; i++) {
    stepRagdollPhysics(ped, 0.02, 0, noWall);
    if ((ped as PedCombatTarget).state === 'walking') break;
  }
  assert.equal(ped.state, 'walking', 'NPC should recover back to walking after first bat hit');
  assert.equal(ped.hits, 1, 'First bat hit count should be preserved after getting back up');
  assert.equal(ped.rotX, 0);

  // Second bat hit: stays down knocked_out
  const hit2 = applyPlayerAttackHit(ped, bat, 1, 0, 0.3);
  assert.equal(hit2.knockedOut, true);
  assert.equal(ped.state, 'ragdoll_ko');
  for (let i = 0; i < 200; i++) {
    stepRagdollPhysics(ped, 0.02, 0, noWall);
  }
  assert.equal(ped.state, 'knocked_out', 'NPC must stay down after second bat hit');
});

test('van collision deals zero damage and launch velocity scales with van speed', () => {
  const slowPed = makePed(0, 5);
  const fastPed = makePed(0, 5);

  const slowHit = applyVanCollisionRagdoll(slowPed, 0, 2.5, 0, 3.0, 3.0, 0.6);
  const fastHit = applyVanCollisionRagdoll(fastPed, 0, 2.5, 0, 13.5, 13.5, 0.6);

  assert.equal(slowHit, true);
  assert.equal(fastHit, true);
  assert.equal(slowPed.hits, 0, 'Van collision must deal zero damage');
  assert.equal(fastPed.hits, 0, 'Van collision must deal zero damage');

  const slowSpeed = Math.hypot(slowPed.vx, slowPed.vz);
  const fastSpeed = Math.hypot(fastPed.vx, fastPed.vz);
  assert.ok(fastSpeed > slowSpeed * 2, 'Faster van must launch NPC noticeably faster');
  assert.ok(fastPed.vy > slowPed.vy, 'Faster van must launch NPC higher');

  // Simulate fast ragdoll until recovery
  for (let i = 0; i < 400; i++) {
    stepRagdollPhysics(fastPed, 0.02, 0, () => false);
    if ((fastPed as PedCombatTarget).state === 'walking') break;
  }
  assert.equal(fastPed.state, 'walking');
  assert.equal(fastPed.hits, 0, 'Recovered NPC still has zero damage');
});

test('suppressor crafting at van table requires both pistol and suppressor and toggles cleanly', () => {
  assert.equal(canAttachSuppressor([]), false);
  assert.equal(canAttachSuppressor(['weapon-pistol']), false);
  assert.equal(canAttachSuppressor(['item-suppressor']), false);
  assert.equal(canAttachSuppressor(['weapon-pistol', 'item-suppressor']), true);

  const missingSup = craftPistolWithSuppressor(['weapon-pistol'], false, 'assemble');
  assert.equal(missingSup.ok, false);
  assert.equal(missingSup.pistolSuppressed, false);

  const assembled = craftPistolWithSuppressor(
    ['weapon-pistol', 'item-suppressor'],
    false,
    'assemble',
  );
  assert.equal(assembled.ok, true);
  assert.equal(assembled.pistolSuppressed, true);

  const detached = craftPistolWithSuppressor(
    ['weapon-pistol', 'item-suppressor'],
    true,
    'detach',
  );
  assert.equal(detached.ok, true);
  assert.equal(detached.pistolSuppressed, false);
});

test('aim mode is enabled only for firearms on foot when not carrying or inside van', () => {
  assert.equal(canAimWeapon(null, false, false, false), false);
  assert.equal(canAimWeapon('weapon-bat', false, false, false), false);
  assert.equal(canAimWeapon('weapon-pistol', true, false, false), false);
  assert.equal(canAimWeapon('weapon-pistol', false, true, false), false);
  assert.equal(canAimWeapon('weapon-pistol', false, false, true), false);
  assert.equal(canAimWeapon('weapon-pistol', false, false, false), true);
  assert.equal(canAimWeapon('weapon-revolver', false, false, false), true);
});

test('findAutoAimHeadTarget locks onto visible standing NPC head and ignores KO or off-cone targets', () => {
  const playerPos = { x: 0, y: 0, z: 0 };
  const aimPivot = { x: 0, y: 1.52, z: 0 };
  const rayOrigin = { x: 0, y: 1.52, z: -2.0 };
  const rayDir = { x: 0, y: 0, z: 1 };

  const lock = findAutoAimHeadTarget(rayOrigin, rayDir, playerPos, aimPivot, 18, [
    { id: 'ko-ped', x: 0, y: 0, z: 6, state: 'knocked_out' },
    { id: 'off-cone', x: 10, y: 0, z: 6, state: 'walking' },
    { id: 'far-ped', x: 0, y: 0, z: 30, state: 'walking' },
    { id: 'target-ped', x: 0.4, y: 0, z: 8, state: 'walking' },
  ]);

  assert.ok(lock, 'Expected head-lock on visible standing NPC');
  assert.equal(lock.pedId, 'target-ped');
  assert.equal(lock.headX, 0.4);
  assert.equal(lock.headY, 1.62);
  assert.equal(lock.headZ, 8);
  assert.ok(Math.abs(lock.targetYaw - Math.atan2(0.4, 8)) < 1e-6);
  assert.ok(lock.targetPitch < 0, 'Head above 1.52m pivot requires upward pitch (< 0)');
});

