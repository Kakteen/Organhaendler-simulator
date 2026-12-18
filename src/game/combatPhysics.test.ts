import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyNpcShoulderBump,
  applyPlayerAttackHit,
  applySpikedVanImpact,
  applyVanCollisionRagdoll,
  canAimWeapon,
  canAttachSuppressor,
  canPlaceNpcInVan,
  craftPistolWithSuppressor,
  createRagdollState,
  createTorsoOnlySeveredLimbs,
  findAutoAimHeadTarget,
  getVehicleWheelWorldPositions,
  isBodyDismembered,
  isShopWorkerAvailable,
  launchRagdoll,
  MAX_VAN_HOOKS,
  NPC_GRAVITY,
  resolveVehicleDriveOverAndWheels,
  SEVERED_LIMB_LIFETIME_SEC,
  SHOP_WORKER_RESPAWN_SEC,
  type ShopWorkerTarget,
  stepNpcVerticalGravity,
  stepRagdollPhysics,
  stepShopWorkerRespawn,
  supportsAutoAim,
  type PedCombatTarget,
} from './combatPhysics';
import {
  generateNpcOrgans,
  getDistrictAt,
  getPreviousRequiredWeapon,
  ORGAN_TYPES,
  SEWER_ENTRANCES,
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
  assert.equal(supportsAutoAim('weapon-pistol'), true);
  assert.equal(supportsAutoAim('weapon-revolver'), false);
  assert.equal(supportsAutoAim('weapon-bat'), false);
  assert.equal(supportsAutoAim(null), false);
});

test('revolver and pistol require two shots on body hits and one shot on headshots', () => {
  const revolver = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-revolver');
  const pistol = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-pistol');
  assert.ok(revolver && pistol);
  assert.equal(revolver.hitsToKnockout, 2);
  assert.equal(pistol.hitsToKnockout, 2);

  for (const gun of [revolver, pistol]) {
    // Body hits: 2 shots to KO
    const bodyPed = makePed(0, 0);
    const shot1 = applyPlayerAttackHit(bodyPed, gun, 0, 1, 0.5, false);
    assert.equal(shot1.knockedOut, false);
    assert.equal(shot1.headshot, false);
    assert.equal(shot1.hits, 1);
    assert.equal(bodyPed.state, 'walking');

    const shot2 = applyPlayerAttackHit(bodyPed, gun, 0, 1, 0.5, false);
    assert.equal(shot2.knockedOut, true);
    assert.equal(shot2.hits, 2);
    assert.equal(bodyPed.state, 'ragdoll_ko');

    // Headshot: 1 shot to KO
    const headPed = makePed(0, 0);
    const headHit = applyPlayerAttackHit(headPed, gun, 0, 1, 0.5, true);
    assert.equal(headHit.knockedOut, true);
    assert.equal(headHit.headshot, true);
    assert.equal(headPed.state, 'ragdoll_ko');
  }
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

test('redesigned Oakbridge landmarks and sewer entrances resolve to matching districts', () => {
  for (const se of SEWER_ENTRANCES) {
    assert.equal(getDistrictAt(se.x, se.z, false).id, se.district);
  }
  // West forest spawn & Black Van
  assert.equal(getDistrictAt(-129, 74, false).id, 'waldstueck');
  assert.equal(getDistrictAt(-124, 72, false).id, 'waldstueck');
  // Center: Polizei, Rathaus, Café 1
  assert.equal(getDistrictAt(-10, -14, false).id, 'marktplatz');
  assert.equal(getDistrictAt(15, -14, false).id, 'marktplatz');
  assert.equal(getDistrictAt(-10, 11, false).id, 'marktplatz');
  // North: Motel & Water Tower
  assert.equal(getDistrictAt(12, -112, false).id, 'pinehurst');
  assert.equal(getDistrictAt(-70, -110, false).id, 'pinehurst');
  // West: Klinik & West-Tankstelle
  assert.equal(getDistrictAt(-82, -16, false).id, 'maple_heights');
  assert.equal(getDistrictAt(-74, 10, false).id, 'maple_heights');
  // East: Fisch Laden, Werkstatt & Schwarzmarkt-Lager
  assert.equal(getDistrictAt(102, 14, false).id, 'hafenviertel');
  assert.equal(getDistrictAt(100, -36, false).id, 'hafenviertel');
  assert.equal(getDistrictAt(104, 54, false).id, 'hafenviertel');
  // South Peninsula: Süd-Tankstelle & Café 2
  assert.equal(getDistrictAt(-24, 84, false).id, 'rustmill');
  assert.equal(getDistrictAt(14, 84, false).id, 'rustmill');
});

test('driving onto NPCs knocks them under the vehicle and spinning wheels dismember limbs', () => {
  const wheelOffsets = [
    { x: -1.08, z: 1.65 },
    { x: 1.08, z: 1.65 },
    { x: -1.08, z: -1.45 },
    { x: 1.08, z: -1.45 },
  ];

  // 1. Standing NPC inside vehicle footprint at slow speed gets knocked down under chassis
  const ped = makePed(0, 1.4);
  const stationaryWheels = getVehicleWheelWorldPositions(0, 0, 0, 0, wheelOffsets);
  const driveWheels = getVehicleWheelWorldPositions(0, 0, 0, 5.5, wheelOffsets);

  const knockRes = resolveVehicleDriveOverAndWheels(
    ped,
    0,
    0,
    0,
    0,
    5.5,
    5.5,
    driveWheels,
    1.32,
    2.62,
    0,
    0.5,
  );
  assert.equal(knockRes.underChassis, true);
  assert.equal(knockRes.knockedDownNow, true);
  assert.ok(ped.underVehicleTimer > 0);
  assert.equal(ped.state, 'ragdoll_ko');

  // 2. Stationary wheel touching a downed NPC triggers suspension bump but NO dismemberment
  ped.x = -1.08;
  ped.z = 1.65;
  const parkRes = resolveVehicleDriveOverAndWheels(
    ped,
    0,
    0,
    0,
    0,
    0,
    0,
    stationaryWheels,
    1.32,
    2.62,
    0,
    0.5,
  );
  assert.ok(parkRes.wheelLiftIndices.includes(0));
  assert.ok(parkRes.suspensionBump > 0.5);
  assert.equal(parkRes.dismemberment, null);

  // 3. Spinning wheel touching the downed NPC does NOT dismember when allowDismemberment is false
  const noDisRes = resolveVehicleDriveOverAndWheels(
    ped,
    0,
    0,
    0,
    0,
    7.2,
    7.2,
    getVehicleWheelWorldPositions(0, 0, 0, 7.2, wheelOffsets),
    1.32,
    2.62,
    0,
    0.5,
    false,
  );
  assert.equal(noDisRes.dismemberment, null);
  assert.notEqual(ped.state, 'dismembered');

  // 4. Spinning wheel touching the downed NPC severs limbs when allowDismemberment is true
  const disRes = resolveVehicleDriveOverAndWheels(
    ped,
    0,
    0,
    0,
    0,
    7.2,
    7.2,
    getVehicleWheelWorldPositions(0, 0, 0, 7.2, wheelOffsets),
    1.32,
    2.62,
    0,
    0.5,
    true,
  );
  assert.ok(disRes.dismemberment);
  assert.ok(disRes.dismemberment.newlySevered.length >= 1);
  assert.equal(ped.state, 'dismembered');
  assert.ok(
    Object.values(ped.severedLimbs).some(Boolean),
    'At least one limb must be marked severed',
  );
});

test('spiked Van impact dismembers all limbs, leaves persistent torso, and limbs expire after 60s', () => {
  assert.equal(SEVERED_LIMB_LIFETIME_SEC, 60);

  const ped = makePed(0, 5);
  const ev = applySpikedVanImpact(ped, 0, 2.2, 0, 11.0, 11.0, 0.4);
  assert.equal(ev.newlySevered.length, 5);
  assert.equal(ped.state, 'dismembered');
  assert.equal(ped.staysDown, true);
  assert.equal(isBodyDismembered(ped.severedLimbs), true);
  assert.deepEqual(ped.severedLimbs, createTorsoOnlySeveredLimbs());
});

test('shop workers (gas station clerks and KFZ-Meister) can be killed and respawn after 60 seconds', () => {
  assert.equal(SHOP_WORKER_RESPAWN_SEC, 60);

  const pistol = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-pistol');
  assert.ok(pistol);

  const worker: ShopWorkerTarget = {
    ...createRagdollState(106.8, -42.5, 0),
    y: 0.15,
    state: 'walking',
    hits: 0,
    hitFlash: 0,
    isShopWorker: true,
    respawnTimer: 0,
    respawnActive: false,
    spawnX: 106.8,
    spawnY: 0.15,
    spawnZ: -42.5,
    spawnYaw: Math.PI / 2,
  };
  assert.equal(isShopWorkerAvailable(worker.state), true);

  // Headshot knocks out shop worker immediately
  const hit = applyPlayerAttackHit(worker, pistol, 0, -1, 0.5, true);
  assert.equal(hit.knockedOut, true);
  assert.equal(worker.state, 'ragdoll_ko');
  assert.equal(isShopWorkerAvailable(worker.state), false);

  // First respawn step arms the 60s countdown
  assert.equal(stepShopWorkerRespawn(worker, 0.5), false);
  assert.equal(worker.respawnActive, true);
  assert.equal(worker.respawnTimer, 59.5);

  // Settle ragdoll onto floor
  for (let i = 0; i < 120; i++) {
    stepRagdollPhysics(worker, 0.02, 0.15, () => false);
  }
  assert.equal(worker.state, 'knocked_out');

  // Timer pauses while player carries the worker
  worker.state = 'carried';
  assert.equal(stepShopWorkerRespawn(worker, 30), false);
  assert.equal(worker.respawnTimer, 59.5);

  // Placed on operating table -> done -> remaining countdown resumes and respawns at 60s total
  worker.state = 'done';
  assert.equal(stepShopWorkerRespawn(worker, 59.4), false);
  assert.ok(worker.respawnTimer > 0 && worker.respawnTimer <= 0.11);

  // Final step triggers full respawn back at original counter post
  assert.equal(stepShopWorkerRespawn(worker, 0.2), true);
  assert.equal(worker.state, 'walking');
  assert.equal(isShopWorkerAvailable(worker.state), true);
  assert.equal(worker.hits, 0);
  assert.equal(worker.respawnActive, false);
  assert.equal(worker.x, 106.8);
  assert.equal(worker.y, 0.15);
  assert.equal(worker.z, -42.5);
  assert.equal(worker.yaw, Math.PI / 2);
  assert.equal(isBodyDismembered(worker.severedLimbs), false);
});

test('NPC physics handle directional prone/supine falls, elbow/knee push-up recovery, slope sliding, and shoulder bumps', () => {
  // 1. Impact along NPC forward direction -> prone tumble (fallPitch > 0); opposite -> supine (fallPitch < 0)
  const pronePed = makePed(0, 0);
  pronePed.yaw = 0; // facing +Z
  launchRagdoll(pronePed, 0, 1, 6.0, 2.5, false, 1.5, 0.5);
  assert.ok(pronePed.fallPitch > 0, 'Hit from behind should pitch forward into prone pose');

  const supinePed = makePed(0, 0);
  supinePed.yaw = 0; // facing +Z
  launchRagdoll(supinePed, 0, -1, 6.0, 2.5, false, 1.5, 0.5);
  assert.ok(supinePed.fallPitch < 0, 'Hit from front should pitch backward into supine pose');

  // 2. Stand-up cycle passes through getting_up with non-zero elbow/knee push-up articulation before walking
  let sawPushUpFlexion = false;
  for (let i = 0; i < 300; i++) {
    stepRagdollPhysics(pronePed, 0.02, 0, () => false);
    if (
      pronePed.state === 'getting_up' &&
      (Math.abs(pronePed.limbs.leftElbowX) > 0.2 || Math.abs(pronePed.limbs.rightKneeX) > 0.2)
    ) {
      sawPushUpFlexion = true;
    }
    if (pronePed.state === 'walking') break;
  }
  assert.equal(sawPushUpFlexion, true, 'Expected articulated elbow/knee flexion during stand-up');
  assert.equal(pronePed.state, 'walking');
  assert.equal(pronePed.limbs.leftElbowX, 0);
  assert.equal(pronePed.limbs.rightKneeX, 0);

  // 3. Steep slope causes downhill sliding even after initial impact settles
  const slopePed = makePed(0, 0);
  slopePed.state = 'ragdoll_ko';
  slopePed.staysDown = true;
  slopePed.y = 0;
  for (let i = 0; i < 20; i++) {
    stepRagdollPhysics(slopePed, 0.03, 0, () => false, 0.55, 0);
  }
  assert.ok(slopePed.x < -0.05, 'Ragdoll on a +X ascending slope should slide downhill toward -X');

  // 4. Player shoulder bump produces stumble at moderate jog and recoverable knockdown at full sprint
  const walkPed = makePed(5, 5);
  assert.equal(applyNpcShoulderBump(walkPed, 1, 0, 3.5), 'none');
  assert.equal(applyNpcShoulderBump(walkPed, 1, 0, 5.6), 'stumble');
  assert.ok(walkPed.stumbleTimer > 0.3);
  assert.equal(walkPed.state, 'walking');
  assert.equal(walkPed.hits, 0);

  const sprintPed = makePed(8, 8);
  assert.equal(applyNpcShoulderBump(sprintPed, 0, 1, 9.2, 0.4), 'knockdown');
  assert.equal(sprintPed.state, 'ragdoll_recover');
  assert.equal(sprintPed.hits, 0, 'Sprint shoulder bump must deal zero health/hit damage');
});

test('NPC gravity uses realistic 9.81 m/s² Earth acceleration and triggers ragdoll on steep drops', () => {
  assert.equal(NPC_GRAVITY, 9.81);

  const ped = makePed(0, 0);
  ped.y = 4.0;
  ped.vy = 0;

  // Step once over groundY = 0: ped must accelerate smoothly downward at 9.81 m/s², not snap to 0
  const firstStep = stepNpcVerticalGravity(ped, 0.1, 0, 0.5);
  assert.equal(firstStep.grounded, false);
  assert.ok(ped.y > 3.5 && ped.y < 4.0, 'Walking NPC must fall smoothly under 9.81 gravity');
  assert.ok(Math.abs(ped.vy + 0.981) < 1e-4);

  // Continue falling 4m until hitting the ground -> high impact velocity triggers recoverable ragdoll
  let fallRes = firstStep;
  for (let i = 0; i < 40; i++) {
    fallRes = stepNpcVerticalGravity(ped, 0.03, 0, 0.5);
    if (fallRes.landed) break;
  }
  assert.equal(fallRes.landed, true);
  assert.equal(fallRes.triggeredFallRagdoll, true);
  assert.equal(ped.state, 'ragdoll_recover');
});

test('Van allows loading onto empty Liege or up to 5 Fleischerhaken when Liege is occupied', () => {
  assert.equal(MAX_VAN_HOOKS, 5);
  assert.equal(canPlaceNpcInVan(false, false, 0), false);
  assert.equal(canPlaceNpcInVan(true, false, 0), true);
  assert.equal(canPlaceNpcInVan(true, false, 5), true);
  assert.equal(canPlaceNpcInVan(true, true, 0), true);
  assert.equal(canPlaceNpcInVan(true, true, 4), true);
  assert.equal(canPlaceNpcInVan(true, true, 5), false);
});


