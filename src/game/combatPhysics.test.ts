import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyNpcShoulderBump,
  applyPlayerAttackHit,
  applySpikedVanImpact,
  applyVanCollisionRagdoll,
  canAimWeapon,
  canAttachSuppressor,
  canFireWeapon,
  canPlaceNpcInVan,
  computeGunshotBloodProfile,
  craftPistolWithSuppressor,
  createRagdollState,
  createTorsoOnlySeveredLimbs,
  findAutoAimHeadTarget,
  GAS_CLERK_ROBBERY_COOLDOWN_SEC,
  GAS_CLERK_ROBBERY_RANGE,
  getGasClerkRegisterCash,
  getVehicleWheelWorldPositions,
  isBodyDismembered,
  isGasStationClerk,
  isShopWorkerAvailable,
  launchRagdoll,
  MAX_VAN_HOOKS,
  NPC_GRAVITY,
  POLICE_CALL_DURATION_SEC,
  POOR_NPC_MELEE_RANGE,
  POOR_NPC_PUNCH_COOLDOWN_SEC,
  POOR_NPC_PUNCH_DAMAGE,
  raycastSurfaceColliders,
  resolveVehicleDriveOverAndWheels,
  SEVERED_LIMB_LIFETIME_SEC,
  SHOP_WORKER_RESPAWN_SEC,
  shouldNpcCallPolice,
  shouldNpcRetaliate,
  shouldNpcSurrenderFromThreat,
  type ShopWorkerTarget,
  stepHostileNpcAttack,
  stepNpcVerticalGravity,
  stepRagdollPhysics,
  stepShopWorkerRespawn,
  supportsAutoAim,
  SURRENDER_FRONT_HALF_ANGLE_DEG,
  type PedCombatTarget,
} from './combatPhysics';
import {
  DISTRICTS,
  generateNpcOrgans,
  getAllowedCitizenWealthForDistrict,
  getDistrictAt,
  getDistrictWealthClass,
  getOrganQualityMeta,
  getPreviousRequiredWeapon,
  OAKBRIDGE_CITIZEN_DEFS,
  ORGAN_TYPES,
  resolveCitizenWealthClassForDistrict,
  SEWER_ENTRANCES,
  WEALTH_TIER_LABELS,
  WEAPON_PROGRESSION,
  WEAPON_SHOP_ITEMS,
} from './worldData';
import { getAllOakbridgeBuildingFootprints } from './worldLayout';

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

  assert.equal(canFireWeapon(null, false), true);
  assert.equal(canFireWeapon('weapon-bat', false), true);
  assert.equal(canFireWeapon('weapon-pistol', false), false);
  assert.equal(canFireWeapon('weapon-revolver', false), false);
  assert.equal(canFireWeapon('weapon-pistol', true), true);
  assert.equal(canFireWeapon('weapon-revolver', true), true);
});

test('revolver and pistol require two shots on body hits and one shot on headshots; only pistol applies ~1m knockback', () => {
  const revolver = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-revolver');
  const pistol = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-pistol');
  assert.ok(revolver && pistol);
  assert.equal(revolver.hitsToKnockout, 2);
  assert.equal(pistol.hitsToKnockout, 2);

  // Revolver body shot 1 staggers while standing; shot 2 KOs
  const revPed = makePed(0, 0);
  const revShot1 = applyPlayerAttackHit(revPed, revolver, 0, 1, 0.5, false);
  assert.equal(revShot1.knockedOut, false);
  assert.equal(revShot1.knockdownOnly, false);
  assert.equal(revShot1.hits, 1);
  assert.equal(revPed.state, 'walking');

  const revShot2 = applyPlayerAttackHit(revPed, revolver, 0, 1, 0.5, false);
  assert.equal(revShot2.knockedOut, true);
  assert.equal(revShot2.hits, 2);
  assert.equal(revPed.state, 'ragdoll_ko');

  // Pistol body shot 1 triggers ~1m recoverable knockback; shot 2 KOs
  const pisPed = makePed(0, 0);
  const pisShot1 = applyPlayerAttackHit(pisPed, pistol, 0, 1, 0.5, false);
  assert.equal(pisShot1.knockedOut, false);
  assert.equal(pisShot1.knockdownOnly, true);
  assert.equal(pisShot1.hits, 1);
  assert.equal(pisPed.state, 'ragdoll_recover');

  const pisShot2 = applyPlayerAttackHit(pisPed, pistol, 0, 1, 0.5, false);
  assert.equal(pisShot2.knockedOut, true);
  assert.equal(pisShot2.hits, 2);
  assert.equal(pisPed.state, 'ragdoll_ko');

  // Headshot: 1 shot to KO for both
  for (const gun of [revolver, pistol]) {
    const headPed = makePed(0, 0);
    const headHit = applyPlayerAttackHit(headPed, gun, 0, 1, 0.5, true);
    assert.equal(headHit.knockedOut, true);
    assert.equal(headHit.headshot, true);
    assert.equal(headPed.state, 'ragdoll_ko');
  }
});

test('pistol knockback throws NPC ~2m backward with shot side facing UP across all angles', () => {
  const pistol = WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-pistol')!;
  const noWall = () => false;

  const cases = [
    { yaw: 0, dirX: 0, dirZ: -1, label: 'front shot (yaw=0)' },
    { yaw: 0, dirX: 0, dirZ: 1, label: 'back shot (yaw=0)' },
    { yaw: Math.PI / 2, dirX: 0, dirZ: -1, label: 'side shot (yaw=PI/2)' },
    { yaw: Math.PI, dirX: 1, dirZ: 0, label: 'side shot (yaw=PI)' },
    { yaw: 0.9, dirX: 0.6, dirZ: -0.8, label: 'diagonal shot (yaw=0.9)' },
  ];

  for (const c of cases) {
    const ped = makePed(0, 0);
    ped.yaw = c.yaw;
    applyPlayerAttackHit(ped, pistol, c.dirX, c.dirZ, 0.5, true);

    for (let i = 0; i < 150; i++) {
      stepRagdollPhysics(ped, 1 / 60, 0, noWall);
      if (ped.state === 'knocked_out') break;
    }
    assert.equal(ped.state, 'knocked_out', `${c.label} should settle into knocked_out`);

    const dist = Math.hypot(ped.x, ped.z);
    assert.ok(dist >= 1.7 && dist <= 2.35, `${c.label} knockback distance should be ~2m, got ${dist.toFixed(3)}m`);

    // Verify in 3D YXZ Euler space that the hit side (-shotDir) points UP (+Y)
    // and the head (+Y_local) falls away in +shotDir.
    const dLen = Math.hypot(c.dirX, c.dirZ);
    const nx = c.dirX / dLen;
    const nz = c.dirZ / dLen;
    const sinInit = Math.sin(c.yaw);
    const cosInit = Math.cos(c.yaw);
    // Hit side in initial NPC local frame: world (-nx, 0, -nz)
    const hitLocalZ = -nx * sinInit - nz * cosInit;
    const hitLocalX = -nx * cosInit + nz * sinInit;

    const euler = new THREE.Euler(ped.rotX, ped.yaw, ped.rotZ, 'YXZ');
    const hitSideWorld = new THREE.Vector3(hitLocalX, 0, hitLocalZ).applyEuler(euler);
    const headWorld = new THREE.Vector3(0, 1, 0).applyEuler(euler);

    assert.ok(hitSideWorld.y > 0.98, `${c.label}: shot side must face UP (y=${hitSideWorld.y.toFixed(3)})`);
    assert.ok(
      headWorld.x * nx + headWorld.z * nz > 0.98,
      `${c.label}: head must fall away along shot direction`,
    );
  }
});

test('gunshot blood profile is restrained with no prolonged bleeding', () => {
  const normal = computeGunshotBloodProfile(false, false, 'weapon-pistol');
  const ko = computeGunshotBloodProfile(false, true, 'weapon-pistol');
  const head = computeGunshotBloodProfile(true, true, 'weapon-pistol');
  assert.ok(normal.droplets <= 8);
  assert.ok(ko.droplets <= 10);
  assert.ok(head.droplets <= 12);
  assert.equal(normal.bleedDurationSec, 0);
  assert.equal(ko.bleedDurationSec, 0);
  assert.equal(head.bleedDurationSec, 0);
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
  assert.equal(ped.bloodied, false);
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

test('Oakbridge districts are renamed to match map photo with Arm/Mittel/Reich wealth tiers', () => {
  const byId = new Map(DISTRICTS.map((d) => [d.id, d]));

  assert.equal(byId.get('pinehurst')?.name, 'Northwood');
  assert.equal(byId.get('pinehurst')?.wealthTier, 'poor');
  assert.equal(byId.get('pinehurst')?.wealthLabel, 'Arm');

  assert.equal(byId.get('maple_heights')?.name, 'Westside');
  assert.equal(byId.get('maple_heights')?.wealthTier, 'middle');
  assert.equal(byId.get('maple_heights')?.wealthLabel, 'Mittel');

  assert.equal(byId.get('marktplatz')?.name, 'Downtown');
  assert.equal(byId.get('marktplatz')?.wealthTier, 'rich');
  assert.equal(byId.get('marktplatz')?.wealthLabel, 'Reich');

  assert.equal(byId.get('hafenviertel')?.name, 'East Harbor');
  assert.equal(byId.get('hafenviertel')?.wealthTier, 'middle');
  assert.equal(byId.get('hafenviertel')?.wealthLabel, 'Mittel');

  assert.equal(byId.get('rustmill')?.name, 'Southbridge');
  assert.equal(byId.get('rustmill')?.wealthTier, 'rich');
  assert.equal(byId.get('rustmill')?.wealthLabel, 'Reich');

  assert.equal(WEALTH_TIER_LABELS.poor, 'Arm');
  assert.equal(WEALTH_TIER_LABELS.middle, 'Mittel');
  assert.equal(WEALTH_TIER_LABELS.rich, 'Reich');
});

test('districts spawn mainly citizens of their wealth tier (Arm/Mittel/Reich) with valid waypoints', () => {
  assert.equal(getDistrictWealthClass('pinehurst'), 'poor');
  assert.equal(getDistrictWealthClass('maple_heights'), 'middle');
  assert.equal(getDistrictWealthClass('hafenviertel'), 'middle');
  assert.equal(getDistrictWealthClass('marktplatz'), 'rich');
  assert.equal(getDistrictWealthClass('rustmill'), 'rich');

  assert.equal(getAllowedCitizenWealthForDistrict('pinehurst')[0], 'poor');
  assert.equal(getAllowedCitizenWealthForDistrict('maple_heights')[0], 'middle');
  assert.equal(getAllowedCitizenWealthForDistrict('marktplatz')[0], 'rich');

  assert.equal(resolveCitizenWealthClassForDistrict('pinehurst', 'rich'), 'poor');
  assert.equal(resolveCitizenWealthClassForDistrict('pinehurst', 'poor'), 'poor');
  assert.equal(resolveCitizenWealthClassForDistrict('marktplatz', 'poor'), 'rich');

  const countsByDistrict = new Map<string, { total: number; matching: number }>();
  for (const citizen of OAKBRIDGE_CITIZEN_DEFS) {
    assert.ok(citizen.waypoints.length >= 2, `${citizen.id} needs waypoints`);
    const tier = getDistrictWealthClass(citizen.district);
    const allowed = getAllowedCitizenWealthForDistrict(citizen.district);
    assert.ok(
      allowed.includes(citizen.wealthClass),
      `Citizen ${citizen.id} wealth ${citizen.wealthClass} not allowed in ${citizen.district}`,
    );

    const entry = countsByDistrict.get(citizen.district) ?? { total: 0, matching: 0 };
    entry.total += 1;
    if (citizen.wealthClass === tier) entry.matching += 1;
    countsByDistrict.set(citizen.district, entry);

    for (const [wx, wz] of citizen.waypoints) {
      const wpDistrict = getDistrictAt(wx, wz, false);
      assert.equal(
        wpDistrict.id,
        citizen.district,
        `Waypoint (${wx}, ${wz}) of ${citizen.id} escaped into ${wpDistrict.id}`,
      );
    }
  }

  for (const districtId of ['pinehurst', 'maple_heights', 'hafenviertel', 'marktplatz', 'rustmill']) {
    const stat = countsByDistrict.get(districtId);
    assert.ok(stat && stat.total >= 4, `Expected >=4 citizens in ${districtId}`);
    assert.ok(
      stat.matching / stat.total >= 0.7,
      `Expected >=70% majority wealth in ${districtId}, got ${stat.matching}/${stat.total}`,
    );
  }
});

test('organ quality and black-market value scale with donor wealth (Arm < Mittel < Reich)', () => {
  for (let i = 0; i < 8; i++) {
    const poorOrgans = generateNpcOrgans('poor');
    const middleOrgans = generateNpcOrgans('middle');
    const richOrgans = generateNpcOrgans('rich');

    assert.equal(poorOrgans.length, 3);
    assert.equal(middleOrgans.length, 3);
    assert.equal(richOrgans.length, 3);

    assert.ok(poorOrgans.every((o) => o.value >= 10 && o.value <= 40 && o.quality === 'low' && o.qualityLabel === 'Schlecht' && (o.qualityPercent ?? 0) >= 28 && (o.qualityPercent ?? 0) <= 48));
    assert.ok(middleOrgans.every((o) => o.value >= 10 && o.value <= 70 && o.quality === 'medium' && o.qualityLabel === 'Mittel' && (o.qualityPercent ?? 0) >= 58 && (o.qualityPercent ?? 0) <= 76));
    assert.ok(richOrgans.every((o) => o.value >= 10 && o.value <= 100 && o.quality === 'high' && o.qualityLabel === 'Hoch' && (o.qualityPercent ?? 0) >= 84 && (o.qualityPercent ?? 0) <= 99));
  }

  // Legacy organ items without explicit quality fields infer quality from value ratio
  const legacyPoor = getOrganQualityMeta({ uid: 'l1', typeId: 'herz', name: 'Herz', value: 40 });
  const legacyMiddle = getOrganQualityMeta({ uid: 'l2', typeId: 'herz', name: 'Herz', value: 70 });
  const legacyRich = getOrganQualityMeta({ uid: 'l3', typeId: 'herz', name: 'Herz', value: 100 });
  assert.equal(legacyPoor.qualityLabel, 'Schlecht');
  assert.equal(legacyMiddle.qualityLabel, 'Mittel');
  assert.equal(legacyRich.qualityLabel, 'Hoch');
});

test('all requested Oakbridge landmarks exist in the correct districts', () => {
  const footprints = getAllOakbridgeBuildingFootprints();
  const byLabel = new Map(footprints.map((f) => [f.label, f]));

  const expected: Array<[string, string]> = [
    ['Motel Oakbridge', 'pinehurst'],
    ['Northwood Tankstelle', 'pinehurst'],
    ['Krankenhaus (Oakbridge Klinik)', 'maple_heights'],
    ['Westside Tankstelle', 'maple_heights'],
    ['Polizei-Station', 'marktplatz'],
    ['Rathaus', 'marktplatz'],
    ['Café Oakbridge', 'marktplatz'],
    ['Klamottenladen', 'marktplatz'],
    ['Southbridge Tankstelle', 'rustmill'],
    ['Café Am Fluss', 'rustmill'],
    ['Fischladen', 'hafenviertel'],
    ['Autowerkstatt (Werkstatt Ost)', 'hafenviertel'],
    ['Schwarzmarkt-Eingang Nord', 'hafenviertel'],
  ];

  for (const [label, expectedDistrict] of expected) {
    const rect = byLabel.get(label);
    assert.ok(rect, `Missing landmark footprint: ${label}`);
    const cx = (rect.minX + rect.maxX) / 2;
    const cz = (rect.minZ + rect.maxZ) / 2;
    assert.equal(
      getDistrictAt(cx, cz, false).id,
      expectedDistrict,
      `Landmark ${label} (${cx}, ${cz}) is in wrong district`,
    );
  }
});

test('raycastSurfaceColliders stops shots and camera rays at solid walls and rotated OBBs', () => {
  const colliders = [
    { minX: 8, maxX: 12, minZ: -2, maxZ: 2, maxY: 4.0, label: 'Container' },
    {
      minX: 18,
      maxX: 22,
      minZ: -2,
      maxZ: 2,
      maxY: 4.0,
      rotY: Math.PI / 4,
      cx: 20,
      cz: 0,
      hw: 2,
      hd: 2,
      label: 'RotatedBox',
    },
  ];

  // Direct hit on front face of container at x = 8
  const hit1 = raycastSurfaceColliders(
    { x: 0, y: 1.5, z: 0 },
    { x: 1, y: 0, z: 0 },
    18,
    colliders,
  );
  assert.ok(hit1);
  assert.equal(hit1.collider.label, 'Container');
  assert.ok(Math.abs(hit1.distance - 8) < 1e-4);

  // Shooting over the container (y = 5.0 > maxY = 4.0) hits nothing
  const missOver = raycastSurfaceColliders(
    { x: 0, y: 5.0, z: 0 },
    { x: 1, y: 0, z: 0 },
    18,
    colliders,
  );
  assert.equal(missOver, null);

  // Rotated OBB hit from x = 15 toward x = 20
  const hitRot = raycastSurfaceColliders(
    { x: 15, y: 1.5, z: 0 },
    { x: 1, y: 0, z: 0 },
    10,
    colliders,
  );
  assert.ok(hitRot);
  assert.equal(hitRot.collider.label, 'RotatedBox');
  assert.ok(hitRot.distance < 3.0);
});

test('poor NPCs retaliate against fist or bat attacks and punch once every 4s for 20 damage', () => {
  assert.equal(POOR_NPC_PUNCH_DAMAGE, 20);
  assert.equal(POOR_NPC_PUNCH_COOLDOWN_SEC, 4.0);

  // Only poor civilians retaliate, and only against fist (undefined) or bat
  assert.equal(shouldNpcRetaliate('poor', undefined), true);
  assert.equal(shouldNpcRetaliate('poor', 'weapon-bat'), true);
  assert.equal(shouldNpcRetaliate('poor', 'weapon-pistol'), false);
  assert.equal(shouldNpcRetaliate('poor', 'weapon-revolver'), false);
  assert.equal(shouldNpcRetaliate('middle', undefined), false);
  assert.equal(shouldNpcRetaliate('middle', 'weapon-bat'), false);
  assert.equal(shouldNpcRetaliate('rich', undefined), false);
  assert.equal(shouldNpcRetaliate('rich', 'weapon-bat'), false);

  // Ready to punch in range -> deals 20 damage and sets 4s cooldown
  const hit1 = stepHostileNpcAttack(0, POOR_NPC_MELEE_RANGE - 0.1, 0.1, true);
  assert.equal(hit1.didHit, true);
  assert.equal(hit1.damage, 20);
  assert.equal(hit1.nextCooldown, 4.0);

  // During cooldown -> no hit
  const wait1 = stepHostileNpcAttack(hit1.nextCooldown, 1.0, 2.5, true);
  assert.equal(wait1.didHit, false);
  assert.equal(wait1.damage, 0);
  assert.equal(wait1.nextCooldown, 1.5);

  // Still out of range when ready -> no hit
  const far = stepHostileNpcAttack(0, POOR_NPC_MELEE_RANGE + 1.0, 0.1, true);
  assert.equal(far.didHit, false);
  assert.equal(far.nextCooldown, 0);

  // After full 4s cooldown elapsed in range -> punches again for 20 damage
  const hit2 = stepHostileNpcAttack(wait1.nextCooldown, 1.0, 1.5, true);
  assert.equal(hit2.didHit, true);
  assert.equal(hit2.damage, 20);
  assert.equal(hit2.nextCooldown, 4.0);
});

test('all civilians surrender when threatened from the front (±60°), not from behind or side', () => {
  assert.equal(SURRENDER_FRONT_HALF_ANGLE_DEG, 60);

  // Facing +Z (yaw = 0)
  assert.equal(shouldNpcSurrenderFromThreat('poor', 0, 0, 0, 0, 8), true); // straight ahead
  assert.equal(shouldNpcSurrenderFromThreat('poor', 0, 0, 0, 5, 4), true); // ~51° inside cone
  assert.equal(shouldNpcSurrenderFromThreat('poor', 0, 0, 0, 8, 2), false); // ~76° from side
  assert.equal(shouldNpcSurrenderFromThreat('poor', 0, 0, 0, 0, -5), false); // behind
  assert.equal(shouldNpcSurrenderFromThreat('poor', 0, 0, 0, 0, 22), false); // too far

  // Middle and rich civilians surrender too
  assert.equal(shouldNpcSurrenderFromThreat('middle', 0, 0, 0, 0, 5), true);
  assert.equal(shouldNpcSurrenderFromThreat('rich', 0, 0, 0, 0, 5), true);
  assert.equal(shouldNpcSurrenderFromThreat('rich', 0, 0, 0, 0, -5), false);

  // Facing +X (yaw = Math.PI / 2)
  assert.equal(shouldNpcSurrenderFromThreat('middle', 0, 0, Math.PI / 2, 10, 0), true);
  assert.equal(shouldNpcSurrenderFromThreat('middle', 0, 0, Math.PI / 2, -5, 0), false);
});

test('rich and middle civilians call police on hit; gas clerks hand out register cash', () => {
  assert.equal(POLICE_CALL_DURATION_SEC, 3.0);
  assert.equal(shouldNpcCallPolice('rich'), true);
  assert.equal(shouldNpcCallPolice('middle'), true);
  assert.equal(shouldNpcCallPolice('poor'), false);

  assert.equal(GAS_CLERK_ROBBERY_RANGE, 8.5);
  assert.equal(GAS_CLERK_ROBBERY_COOLDOWN_SEC, 180);
  assert.equal(isGasStationClerk('worker-gas-north'), true);
  assert.equal(isGasStationClerk('worker-gas-west'), true);
  assert.equal(isGasStationClerk('worker-gas-south'), true);
  assert.equal(isGasStationClerk('ped-1'), false);

  assert.ok(getGasClerkRegisterCash('worker-gas-north') >= 200);
  assert.ok(getGasClerkRegisterCash('worker-gas-west') >= 200);
  assert.ok(getGasClerkRegisterCash('worker-gas-south') >= 200);
});







