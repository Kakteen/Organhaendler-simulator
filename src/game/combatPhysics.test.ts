import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerAttackHit,
  applyVanCollisionRagdoll,
  canAttachSuppressor,
  createRagdollState,
  stepRagdollPhysics,
  type PedCombatTarget,
} from './combatPhysics';
import { getPreviousRequiredWeapon, WEAPON_PROGRESSION, WEAPON_SHOP_ITEMS } from './worldData';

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

  const revolver = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-revolver');
  const pistol = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-pistol');
  assert.ok(revolver && pistol);
  assert.ok((revolver.cooldown ?? 0) > (pistol.cooldown ?? 0), 'Revolver should shoot slower than Pistol');

  assert.equal(getPreviousRequiredWeapon('weapon-bat'), null);
  assert.equal(getPreviousRequiredWeapon('weapon-revolver')?.id, 'weapon-bat');
  assert.equal(getPreviousRequiredWeapon('weapon-pistol')?.id, 'weapon-revolver');
  assert.equal(getPreviousRequiredWeapon('item-suppressor')?.id, 'weapon-pistol');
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

test('suppressor can only be mounted once both Pistol and Suppressor are owned', () => {
  assert.equal(canAttachSuppressor([]), false);
  assert.equal(canAttachSuppressor(['weapon-pistol']), false);
  assert.equal(canAttachSuppressor(['item-suppressor']), false);
  assert.equal(canAttachSuppressor(['weapon-pistol', 'item-suppressor']), true);
});
