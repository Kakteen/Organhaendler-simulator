import type { WeaponItem } from '../types/game';

export type LimbId = 'head' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';

export type PedestrianState =
  | 'walking'
  | 'ragdoll_recover'
  | 'getting_up'
  | 'ragdoll_ko'
  | 'knocked_out'
  | 'dismembered'
  | 'carried'
  | 'on_table'
  | 'done';

export interface RagdollLimbAngles {
  torsoPitch: number;
  torsoRoll: number;
  headX: number;
  headZ: number;
  leftArmX: number;
  leftArmZ: number;
  rightArmX: number;
  rightArmZ: number;
  leftLegX: number;
  leftLegZ: number;
  rightLegX: number;
  rightLegZ: number;
}

export type SeveredLimbMap = Record<LimbId, boolean>;

export interface RagdollBody {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  angVelX: number;
  angVelY: number;
  angVelZ: number;
  recoverTimer: number;
  getUpProgress: number;
  staysDown: boolean;
  limbs: RagdollLimbAngles;
  limbVels: RagdollLimbAngles;
  severedLimbs: SeveredLimbMap;
  underVehicleTimer: number;
}

export interface PedCombatTarget extends RagdollBody {
  state: PedestrianState;
  hits: number;
  hitFlash: number;
}

export function createInitialRagdollLimbs(): RagdollLimbAngles {
  return {
    torsoPitch: 0,
    torsoRoll: 0,
    headX: 0,
    headZ: 0,
    leftArmX: 0,
    leftArmZ: 0,
    rightArmX: 0,
    rightArmZ: 0,
    leftLegX: 0,
    leftLegZ: 0,
    rightLegX: 0,
    rightLegZ: 0,
  };
}

export const SEVERED_LIMB_LIFETIME_SEC = 60;
export const SHOP_WORKER_RESPAWN_SEC = 60;

export function isShopWorkerAvailable(state: PedestrianState): boolean {
  return state === 'walking' || state === 'ragdoll_recover' || state === 'getting_up';
}

export interface ShopWorkerTarget extends PedCombatTarget {
  isShopWorker?: boolean;
  respawnTimer: number;
  respawnActive?: boolean;
  spawnX?: number;
  spawnY?: number;
  spawnZ?: number;
  spawnYaw?: number;
}

/**
 * Arms and advances the 60-second respawn countdown for killed/knocked-out/dismembered
 * shop workers (gas station clerks and KFZ-Meister). Returns true on the frame they respawn.
 */
export function stepShopWorkerRespawn(ped: ShopWorkerTarget, dt: number): boolean {
  if (!ped.isShopWorker) return false;

  if (isShopWorkerAvailable(ped.state)) {
    ped.respawnActive = false;
    ped.respawnTimer = 0;
    return false;
  }

  if (!ped.respawnActive) {
    ped.respawnActive = true;
    ped.respawnTimer = SHOP_WORKER_RESPAWN_SEC;
  }

  // Pause countdown while actively carried over shoulder so body does not vanish mid-carry
  if (ped.state === 'carried' || ped.state === 'on_table') {
    return false;
  }

  ped.respawnTimer = Math.max(0, ped.respawnTimer - dt);
  if (ped.respawnTimer > 0) {
    return false;
  }

  const sx = ped.spawnX ?? ped.x;
  const sy = ped.spawnY ?? 0;
  const sz = ped.spawnZ ?? ped.z;
  const syaw = ped.spawnYaw ?? 0;
  Object.assign(ped, createRagdollState(sx, sz, syaw));
  ped.y = sy;
  ped.hits = 0;
  ped.hitFlash = 0;
  ped.state = 'walking';
  ped.respawnActive = false;
  ped.respawnTimer = 0;
  ped.severedLimbs = createInitialSeveredLimbs();
  return true;
}

export function createInitialSeveredLimbs(): SeveredLimbMap {
  return {
    head: false,
    leftArm: false,
    rightArm: false,
    leftLeg: false,
    rightLeg: false,
  };
}

export function createTorsoOnlySeveredLimbs(): SeveredLimbMap {
  return {
    head: true,
    leftArm: true,
    rightArm: true,
    leftLeg: true,
    rightLeg: true,
  };
}

export function isBodyDismembered(severedLimbs: SeveredLimbMap): boolean {
  return (
    severedLimbs.head ||
    severedLimbs.leftArm ||
    severedLimbs.rightArm ||
    severedLimbs.leftLeg ||
    severedLimbs.rightLeg
  );
}

export function createRagdollState(x: number, z: number, yaw: number): RagdollBody {
  return {
    x,
    y: 0,
    z,
    yaw,
    vx: 0,
    vy: 0,
    vz: 0,
    rotX: 0,
    rotZ: 0,
    angVelX: 0,
    angVelY: 0,
    angVelZ: 0,
    recoverTimer: 0,
    getUpProgress: 0,
    staysDown: false,
    limbs: createInitialRagdollLimbs(),
    limbVels: createInitialRagdollLimbs(),
    severedLimbs: createInitialSeveredLimbs(),
    underVehicleTimer: 0,
  };
}

/**
 * Triggers a ragdoll impulse in a given horizontal direction (dirX, dirZ)
 * scaled by launchSpeed and vertical lift.
 */
export function launchRagdoll(
  body: PedCombatTarget,
  dirX: number,
  dirZ: number,
  horizontalSpeed: number,
  verticalSpeed: number,
  staysDown: boolean,
  recoverDelay: number,
  seed = 0.5,
): void {
  const len = Math.hypot(dirX, dirZ);
  const nx = len > 0.001 ? dirX / len : 0;
  const nz = len > 0.001 ? dirZ / len : 1;

  body.vx = nx * horizontalSpeed;
  body.vz = nz * horizontalSpeed;
  body.vy = Math.max(body.vy, verticalSpeed);
  body.y = Math.max(body.y, 0.12);

  // Align yaw roughly opposite or perpendicular to impact so fall looks natural
  const spinSign = seed >= 0.5 ? 1 : -1;
  body.angVelX = (4.8 + horizontalSpeed * 0.52) * spinSign;
  body.angVelY = (horizontalSpeed * 0.55 + 2.4) * (seed >= 0.35 ? 1 : -1);
  body.angVelZ = (3.8 + horizontalSpeed * 0.48) * -spinSign;

  body.staysDown = staysDown;
  body.recoverTimer = staysDown ? 0 : recoverDelay;
  body.getUpProgress = 0;
  body.state = staysDown ? 'ragdoll_ko' : 'ragdoll_recover';

  // Fling all joints immediately with real angular velocities on impact
  const limbKick = Math.min(1.65, 0.55 + horizontalSpeed * 0.085);
  body.limbs.torsoPitch = 0.28 * spinSign;
  body.limbs.torsoRoll = -0.22 * spinSign;
  body.limbs.leftArmX = -limbKick * 1.15;
  body.limbs.leftArmZ = -0.9 * limbKick;
  body.limbs.rightArmX = limbKick * 0.9;
  body.limbs.rightArmZ = 0.95 * limbKick;
  body.limbs.leftLegX = limbKick * 0.85;
  body.limbs.leftLegZ = -0.4;
  body.limbs.rightLegX = -limbKick * 0.8;
  body.limbs.rightLegZ = 0.4;
  body.limbs.headX = -0.52 * spinSign;
  body.limbs.headZ = 0.38 * spinSign;

  const velKick = Math.min(16, 4.5 + horizontalSpeed * 0.65);
  body.limbVels.torsoPitch = 3.5 * spinSign;
  body.limbVels.torsoRoll = -3.2 * spinSign;
  body.limbVels.leftArmX = -velKick * 0.9;
  body.limbVels.leftArmZ = -velKick * 0.6;
  body.limbVels.rightArmX = velKick * 0.85;
  body.limbVels.rightArmZ = velKick * 0.65;
  body.limbVels.leftLegX = velKick * 0.7;
  body.limbVels.leftLegZ = -velKick * 0.35;
  body.limbVels.rightLegX = -velKick * 0.7;
  body.limbVels.rightLegZ = velKick * 0.35;
  body.limbVels.headX = -velKick * 0.45 * spinSign;
  body.limbVels.headZ = velKick * 0.4 * spinSign;
}

/**
 * Applies a player melee or ranged attack hit against a pedestrian.
 * Baseball bat ('weapon-bat') knocks them down into ragdoll on hit 1 and lets them recover;
 * hit 2 keeps them down as knocked_out.
 */
export function applyPlayerAttackHit(
  ped: PedCombatTarget,
  weaponDef: Pick<WeaponItem, 'id' | 'hitsToKnockout' | 'isRanged'> | undefined,
  dirX: number,
  dirZ: number,
  seed = 0.5,
  isHeadshot = false,
): {
  knockedOut: boolean;
  knockdownOnly: boolean;
  hits: number;
  hitsNeeded: number;
  headshot: boolean;
} {
  const hitsNeeded = weaponDef ? weaponDef.hitsToKnockout : 4;
  const isBat = weaponDef?.id === 'weapon-bat';
  const isRanged = Boolean(weaponDef?.isRanged);
  const headshotKo = isRanged && isHeadshot;

  ped.hits += headshotKo ? hitsNeeded : 1;
  ped.hitFlash = 0.25;

  if (ped.hits >= hitsNeeded) {
    const hSpeed = isRanged ? 6.8 : isBat ? 7.6 : 4.2;
    const vSpeed = isRanged ? 3.2 : isBat ? 3.9 : 2.1;
    launchRagdoll(ped, dirX, dirZ, hSpeed, vSpeed, true, 0, seed);
    return {
      knockedOut: true,
      knockdownOnly: false,
      hits: ped.hits,
      hitsNeeded: headshotKo ? 1 : hitsNeeded,
      headshot: headshotKo,
    };
  }

  if (isBat) {
    // First hit with baseball bat ragdolls the NPC to the ground, then they stand back up
    launchRagdoll(ped, dirX, dirZ, 6.4, 3.4, false, 2.1, seed);
    return {
      knockedOut: false,
      knockdownOnly: true,
      hits: ped.hits,
      hitsNeeded,
      headshot: false,
    };
  }

  return {
    knockedOut: false,
    knockdownOnly: false,
    hits: ped.hits,
    hitsNeeded,
    headshot: false,
  };
}

/**
 * Applies a non-lethal Vehicle impact to a pedestrian (no Spike-Upgrade).
 * Deals ZERO damage (`ped.hits` is never incremented), emits NO blood/dismemberment,
 * and launches them into true ragdoll physics proportional to vehicle speed before
 * they recover and stand back up uninjured.
 */
export function applyVanCollisionRagdoll(
  ped: PedCombatTarget,
  vanX: number,
  vanZ: number,
  vanVx: number,
  vanVz: number,
  vanSpeed: number,
  seed = 0.5,
): boolean {
  const absSpeed = Math.abs(vanSpeed);
  if (absSpeed < 0.85) return false;
  if (ped.state === 'carried' || ped.state === 'on_table' || ped.state === 'done') {
    return false;
  }

  // Push direction combines van travel vector + radial push away from van center
  const awayX = ped.x - vanX;
  const awayZ = ped.z - vanZ;
  const awayLen = Math.hypot(awayX, awayZ);
  const rx = awayLen > 0.01 ? awayX / awayLen : 0;
  const rz = awayLen > 0.01 ? awayZ / awayLen : 1;

  const vanLen = Math.hypot(vanVx, vanVz);
  const tx = vanLen > 0.01 ? vanVx / vanLen : rx;
  const tz = vanLen > 0.01 ? vanVz / vanLen : rz;

  const pushX = tx * 0.76 + rx * 0.5;
  const pushZ = tz * 0.76 + rz * 0.5;

  // Faster car => proportionally farther & higher ragdoll flight
  const launchHoriz = 2.6 + absSpeed * 1.92;
  const launchVert = 2.1 + absSpeed * 0.6;
  const wasDismembered = ped.state === 'dismembered';
  const keepDown = ped.state === 'knocked_out' || ped.state === 'ragdoll_ko' || wasDismembered;

  // Zero damage: explicitly do NOT modify ped.hits
  launchRagdoll(ped, pushX, pushZ, launchHoriz, launchVert, keepDown, 1.85, seed);
  if (wasDismembered) {
    ped.state = 'dismembered';
    ped.staysDown = true;
  }
  return true;
}

/**
 * Applies a spiked-bumper Van impact (`upgrade-spikes` installed).
 * Launches the body AND bloodily severs all remaining limbs (head, arms, legs),
 * leaving only the Torso on the ground ready for pickup and operation.
 */
export function applySpikedVanImpact(
  ped: PedCombatTarget,
  vanX: number,
  vanZ: number,
  vanVx: number,
  vanVz: number,
  vanSpeed: number,
  seed = 0.5,
): {
  triggered: boolean;
  newlySevered: LimbId[];
  flingDirX: number;
  flingDirZ: number;
  impactSpeed: number;
} {
  const absSpeed = Math.abs(vanSpeed);
  if (
    absSpeed < 1.15 ||
    ped.state === 'carried' ||
    ped.state === 'on_table' ||
    ped.state === 'done'
  ) {
    return {
      triggered: false,
      newlySevered: [],
      flingDirX: 0,
      flingDirZ: 1,
      impactSpeed: absSpeed,
    };
  }

  const awayX = ped.x - vanX;
  const awayZ = ped.z - vanZ;
  const awayLen = Math.hypot(awayX, awayZ) || 1;
  const rx = awayX / awayLen;
  const rz = awayZ / awayLen;

  const vanLen = Math.hypot(vanVx, vanVz);
  const tx = vanLen > 0.01 ? vanVx / vanLen : rx;
  const tz = vanLen > 0.01 ? vanVz / vanLen : rz;

  const fx = tx * 0.72 + rx * 0.55;
  const fz = tz * 0.72 + rz * 0.55;
  const fLen = Math.hypot(fx, fz) || 1;
  const dirX = fx / fLen;
  const dirZ = fz / fLen;

  const allLimbs: LimbId[] = ['head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'];
  const newlySevered: LimbId[] = [];
  for (const limb of allLimbs) {
    if (!ped.severedLimbs[limb]) {
      ped.severedLimbs[limb] = true;
      newlySevered.push(limb);
    }
  }

  const launchHoriz = 2.8 + absSpeed * 1.35;
  const launchVert = 1.9 + absSpeed * 0.42;
  launchRagdoll(ped, dirX, dirZ, launchHoriz, launchVert, true, 0, seed);
  ped.state = 'dismembered';
  ped.staysDown = true;

  return {
    triggered: true,
    newlySevered,
    flingDirX: dirX,
    flingDirZ: dirZ,
    impactSpeed: absSpeed,
  };
}

/**
 * Advances ragdoll physics or stand-up recovery by `dt` seconds.
 * Includes second-order spring-damper limb inertia and ground impact bounce.
 */
export function stepRagdollPhysics(
  ped: PedCombatTarget,
  dt: number,
  groundY: number,
  collidesAt: (x: number, z: number) => boolean,
): void {
  if (ped.underVehicleTimer > 0) {
    ped.underVehicleTimer = Math.max(0, ped.underVehicleTimer - dt);
  }

  if (
    ped.state === 'ragdoll_recover' ||
    ped.state === 'ragdoll_ko' ||
    ped.state === 'dismembered'
  ) {
    const gravity = 23.0;
    const prevVy = ped.vy;
    ped.vy -= gravity * dt;

    const nextX = ped.x + ped.vx * dt;
    if (!collidesAt(nextX, ped.z)) {
      ped.x = nextX;
    } else {
      ped.vx = -ped.vx * 0.42;
      ped.angVelY *= -0.7;
      ped.angVelZ += (Math.random() - 0.5) * 4.5;
      ped.limbVels.leftArmX += (Math.random() - 0.5) * 8;
      ped.limbVels.rightArmX += (Math.random() - 0.5) * 8;
    }

    const nextZ = ped.z + ped.vz * dt;
    if (!collidesAt(ped.x, nextZ)) {
      ped.z = nextZ;
    } else {
      ped.vz = -ped.vz * 0.42;
      ped.angVelY *= -0.7;
      ped.angVelX += (Math.random() - 0.5) * 4.5;
      ped.limbVels.leftLegX += (Math.random() - 0.5) * 7;
      ped.limbVels.rightLegX += (Math.random() - 0.5) * 7;
    }

    ped.y += ped.vy * dt;
    ped.rotX += ped.angVelX * dt;
    ped.yaw += ped.angVelY * dt;
    ped.rotZ += ped.angVelZ * dt;

    const airborne = ped.y > groundY + 0.28;
    const targetFallX = -Math.PI * 0.48;
    const floorRestingY = groundY + (ped.state === 'dismembered' ? 0.19 : 0.25);

    const stepJoint = (
      key: keyof RagdollLimbAngles,
      target: number,
      springK: number,
      springDamp: number,
      clampRange: number,
    ) => {
      const acc = (target - ped.limbs[key]) * springK - ped.limbVels[key] * springDamp;
      ped.limbVels[key] += acc * dt;
      ped.limbs[key] = Math.max(
        -clampRange,
        Math.min(clampRange, ped.limbs[key] + ped.limbVels[key] * dt),
      );
    };

    if (airborne) {
      // Multi-joint floppy ragdoll springs driven by velocity, gravity & centrifugal spin
      const airFlutter = Math.sin((ped.x + ped.z) * 1.35 + ped.rotX * 0.9) * 0.58;
      const spinFlail = Math.max(-0.85, Math.min(0.85, ped.angVelY * 0.11));
      const vertLag = Math.max(-0.9, Math.min(0.9, -ped.vy * 0.08));

      stepJoint('torsoPitch', Math.max(-0.5, Math.min(0.5, ped.angVelX * 0.05)), 24, 4.5, 0.65);
      stepJoint('torsoRoll', Math.max(-0.5, Math.min(0.5, ped.angVelZ * 0.05)), 24, 4.5, 0.65);
      stepJoint('leftArmX', airFlutter - 0.95 + vertLag, 34, 4.8, 2.1);
      stepJoint('leftArmZ', -0.75 - Math.abs(spinFlail) * 0.9, 32, 4.6, 1.9);
      stepJoint('rightArmX', -airFlutter - 0.85 + vertLag, 34, 4.8, 2.1);
      stepJoint('rightArmZ', 0.75 + Math.abs(spinFlail) * 0.9, 32, 4.6, 1.9);
      stepJoint('leftLegX', -airFlutter * 0.85 - vertLag * 0.65, 36, 5.2, 1.5);
      stepJoint('leftLegZ', -0.28 - spinFlail * 0.35, 32, 5.0, 1.1);
      stepJoint('rightLegX', airFlutter * 0.85 - vertLag * 0.65, 36, 5.2, 1.5);
      stepJoint('rightLegZ', 0.28 + spinFlail * 0.35, 32, 5.0, 1.1);
      stepJoint('headX', -ped.angVelX * 0.09 + vertLag * 0.35, 40, 5.5, 0.85);
      stepJoint('headZ', ped.angVelZ * 0.09, 40, 5.5, 0.85);
    }

    if (ped.y <= floorRestingY) {
      ped.y = floorRestingY;
      if (prevVy < -2.4) {
        ped.vy = -prevVy * 0.36;
        ped.angVelX *= 0.56;
        ped.angVelZ *= 0.56;
        // Ground slap impulse whips limbs outward on impact bounce
        ped.limbVels.torsoPitch += 3.0;
        ped.limbVels.leftArmZ -= 5.0;
        ped.limbVels.rightArmZ += 5.0;
        ped.limbVels.leftArmX += (Math.random() - 0.5) * 6.5;
        ped.limbVels.rightArmX += (Math.random() - 0.5) * 6.5;
        ped.limbVels.leftLegX += (Math.random() - 0.5) * 4.5;
        ped.limbVels.rightLegX += (Math.random() - 0.5) * 4.5;
        ped.limbVels.headX += 3.2;
      } else {
        ped.vy = 0;
      }

      // Ground friction & settling flat on the pavement
      const damp = Math.exp(-7.2 * dt);
      ped.vx *= damp;
      ped.vz *= damp;
      ped.angVelX *= damp;
      ped.angVelY *= damp;
      ped.angVelZ *= damp;

      const settleRate = Math.min(1, dt * 8.5);
      ped.rotX += (targetFallX - ped.rotX) * settleRate;
      ped.rotZ += (0 - ped.rotZ) * settleRate;

      // Spring-splay limbs naturally onto ground with damped inertia
      stepJoint('torsoPitch', 0, 32, 8.5, 0.65);
      stepJoint('torsoRoll', 0, 32, 8.5, 0.65);
      stepJoint('leftArmX', -0.35, 34, 8.0, 2.0);
      stepJoint('leftArmZ', -0.78, 34, 8.0, 1.8);
      stepJoint('rightArmX', 0.25, 34, 8.0, 2.0);
      stepJoint('rightArmZ', 0.82, 34, 8.0, 1.8);
      stepJoint('leftLegX', 0.14, 34, 8.0, 1.4);
      stepJoint('leftLegZ', -0.2, 34, 8.0, 1.0);
      stepJoint('rightLegX', -0.1, 34, 8.0, 1.4);
      stepJoint('rightLegZ', 0.24, 34, 8.0, 1.0);
      stepJoint('headX', 0.18, 36, 8.2, 0.8);
      stepJoint('headZ', 0.22, 36, 8.2, 0.8);
    }

    const linearSpeed = Math.hypot(ped.vx, ped.vz);
    const settled =
      ped.y <= floorRestingY + 0.02 &&
      ped.vy === 0 &&
      linearSpeed < 0.35 &&
      ped.underVehicleTimer <= 0;

    if (settled) {
      ped.vx = 0;
      ped.vz = 0;
      ped.angVelX = 0;
      ped.angVelY = 0;
      ped.angVelZ = 0;
      ped.rotX = targetFallX;
      ped.rotZ = 0;

      if (ped.state === 'dismembered') {
        // Stay dismembered on the ground until respawn timer triggers
        return;
      }

      if (ped.staysDown || ped.state === 'ragdoll_ko') {
        ped.state = 'knocked_out';
      } else {
        ped.recoverTimer -= dt;
        if (ped.recoverTimer <= 0) {
          ped.state = 'getting_up';
          ped.getUpProgress = 0;
        }
      }
    }
    return;
  }

  if (ped.state === 'getting_up') {
    ped.getUpProgress = Math.min(1, ped.getUpProgress + dt / 0.65);
    const t = ped.getUpProgress;
    const smooth = t * t * (3 - 2 * t);
    ped.rotX = -Math.PI * 0.48 * (1 - smooth);
    ped.rotZ = 0;
    ped.y = groundY + 0.25 * (1 - smooth);

    const relax = 1 - smooth;
    ped.limbs.leftArmZ = -0.75 * relax;
    ped.limbs.rightArmZ = 0.8 * relax;
    ped.limbs.leftArmX = -0.35 * relax;
    ped.limbs.rightArmX = 0.25 * relax;
    ped.limbs.leftLegZ = -0.18 * relax;
    ped.limbs.rightLegZ = 0.22 * relax;
    ped.limbs.headX = 0.18 * relax;
    ped.limbs.headZ = 0.2 * relax;

    if (ped.getUpProgress >= 1) {
      ped.state = 'walking';
      ped.y = groundY;
      ped.rotX = 0;
      ped.rotZ = 0;
      ped.limbs = createInitialRagdollLimbs();
      ped.limbVels = createInitialRagdollLimbs();
    }
  }
}

export interface VehicleWheelSpec {
  index: number;
  localX: number;
  localZ: number;
  worldX: number;
  worldZ: number;
  spinSpeed: number;
}

export function getVehicleWheelWorldPositions(
  vx: number,
  vz: number,
  vyaw: number,
  wheelSpeed: number,
  wheelOffsets: readonly { x: number; z: number }[],
): VehicleWheelSpec[] {
  const sinY = Math.sin(vyaw);
  const cosY = Math.cos(vyaw);
  return wheelOffsets.map((off, index) => ({
    index,
    localX: off.x,
    localZ: off.z,
    worldX: vx + off.x * cosY + off.z * sinY,
    worldZ: vz - off.x * sinY + off.z * cosY,
    spinSpeed: wheelSpeed,
  }));
}

export interface WheelDismembermentEvent {
  ped: PedCombatTarget;
  wheelIndex: number;
  wheelX: number;
  wheelZ: number;
  newlySevered: LimbId[];
  becameDismembered: boolean;
  flingDirX: number;
  flingDirZ: number;
  wheelSpeed: number;
}

/**
 * Resolves vehicle drive-over physics and spinning-wheel dismemberment.
 * - Driving into a standing NPC at moderate/low speed knocks them down *under/in front of*
 *   the vehicle so the player can drive straight onto them.
 * - Driving over an already downed/ragdolling NPC keeps them pinned under the chassis
 *   and detects exact tire contact against their body/limbs.
 * - When a spinning wheel (|speed| >= 0.75 m/s) touches the NPC, limbs are severed
 *   GTA-6 style and flung outward by tire rotation!
 */
export function resolveVehicleDriveOverAndWheels(
  ped: PedCombatTarget,
  vehicleX: number,
  vehicleZ: number,
  vehicleYaw: number,
  vehicleVx: number,
  vehicleVz: number,
  vehicleSpeed: number,
  wheels: VehicleWheelSpec[],
  halfWidth: number,
  halfLength: number,
  groundY: number,
  seed = 0.5,
  allowDismemberment = false,
): {
  underChassis: boolean;
  wheelLiftIndices: number[];
  suspensionBump: number;
  knockedDownNow: boolean;
  dismemberment: WheelDismembermentEvent | null;
} {
  const wheelLiftIndices: number[] = [];
  if (ped.state === 'carried' || ped.state === 'on_table' || ped.state === 'done') {
    return {
      underChassis: false,
      wheelLiftIndices,
      suspensionBump: 0,
      knockedDownNow: false,
      dismemberment: null,
    };
  }

  const cosV = Math.cos(-vehicleYaw);
  const sinV = Math.sin(-vehicleYaw);
  const pdx = ped.x - vehicleX;
  const pdz = ped.z - vehicleZ;
  const lx = pdx * cosV - pdz * sinV;
  const lz = pdx * sinV + pdz * cosV;

  const insideFootprint = Math.abs(lx) < halfWidth && Math.abs(lz) < halfLength;
  const absSpeed = Math.abs(vehicleSpeed);
  let knockedDownNow = false;

  // 1. Knock standing NPC down under/ahead of the vehicle so player can drive onto them
  if (insideFootprint && (ped.state === 'walking' || ped.state === 'getting_up')) {
    if (absSpeed >= 0.75) {
      const fwdX = Math.sin(vehicleYaw);
      const fwdZ = Math.cos(vehicleYaw);
      const sign = vehicleSpeed >= 0 ? 1 : -1;
      const tx = fwdX * sign;
      const tz = fwdZ * sign;

      // High speed (> 11 m/s) throws them a bit farther; slow/medium speed pins them right under the front tires!
      const pushSpeed = absSpeed > 11.5 ? 4.2 + (absSpeed - 11.5) * 0.9 : Math.min(3.1, absSpeed * 0.45);
      const lift = absSpeed > 11.5 ? 2.2 : 0.45;
      launchRagdoll(ped, tx, tz, pushSpeed, lift, true, 0, seed);
      ped.y = groundY + 0.24;
      ped.rotX = -Math.PI * 0.48;
      ped.underVehicleTimer = 0.45;
      knockedDownNow = true;
    }
  } else if (
    insideFootprint &&
    (ped.state === 'ragdoll_recover' ||
      ped.state === 'ragdoll_ko' ||
      ped.state === 'knocked_out' ||
      ped.state === 'dismembered')
  ) {
    // Keep body pressed down under the undercarriage while the car drives over it
    ped.underVehicleTimer = 0.35;
    if (ped.y > groundY + 0.32) {
      ped.y = groundY + 0.24;
      ped.vy = Math.min(0, ped.vy);
    }
    if (absSpeed > 0.5) {
      // Slight tire drag / roll under chassis
      ped.vx = ped.vx * 0.8 + vehicleVx * 0.14;
      ped.vz = ped.vz * 0.8 + vehicleVz * 0.14;
      ped.angVelY += (lx >= 0 ? -1 : 1) * absSpeed * 0.35;
    }
  }

  // 2. Check individual spinning wheel contacts with the lying/ragdolling body
  let suspensionBump = 0;
  let dismemberment: WheelDismembermentEvent | null = null;

  const isDowned =
    ped.state === 'ragdoll_recover' ||
    ped.state === 'ragdoll_ko' ||
    ped.state === 'knocked_out' ||
    ped.state === 'dismembered';

  if (isDowned && ped.y <= groundY + 0.95) {
    // Approximate NPC body spine from feet to head along ground
    const bodyFwdX = Math.sin(ped.yaw);
    const bodyFwdZ = Math.cos(ped.yaw);
    const bodyParts: { id: LimbId | 'torso'; x: number; z: number }[] = [
      { id: 'torso', x: ped.x, z: ped.z },
      { id: 'head', x: ped.x + bodyFwdX * 0.58, z: ped.z + bodyFwdZ * 0.58 },
      {
        id: 'leftArm',
        x: ped.x + bodyFwdX * 0.2 - bodyFwdZ * 0.36,
        z: ped.z + bodyFwdZ * 0.2 + bodyFwdX * 0.36,
      },
      {
        id: 'rightArm',
        x: ped.x + bodyFwdX * 0.2 + bodyFwdZ * 0.36,
        z: ped.z + bodyFwdZ * 0.2 - bodyFwdX * 0.36,
      },
      {
        id: 'leftLeg',
        x: ped.x - bodyFwdX * 0.52 - bodyFwdZ * 0.18,
        z: ped.z - bodyFwdZ * 0.52 + bodyFwdX * 0.18,
      },
      {
        id: 'rightLeg',
        x: ped.x - bodyFwdX * 0.52 + bodyFwdZ * 0.18,
        z: ped.z - bodyFwdZ * 0.52 - bodyFwdX * 0.18,
      },
    ];

    for (const w of wheels) {
      // Distance from wheel center to closest NPC body segment
      let minDist = Math.hypot(w.worldX - ped.x, w.worldZ - ped.z);
      let closestPart: LimbId | 'torso' = 'torso';
      for (const bp of bodyParts) {
        const d = Math.hypot(w.worldX - bp.x, w.worldZ - bp.z);
        if (d < minDist) {
          minDist = d;
          closestPart = bp.id;
        }
      }

      if (minDist < 0.72) {
        wheelLiftIndices.push(w.index);
        suspensionBump = Math.max(suspensionBump, 1 - minDist / 0.72);

        // Spinning wheel contact dismemberment ONLY when vehicle has spikes enabled
        if (allowDismemberment && Math.abs(w.spinSpeed) >= 0.75 && !dismemberment) {
          const allLimbs: LimbId[] = ['leftLeg', 'rightLeg', 'leftArm', 'rightArm', 'head'];
          const remaining = allLimbs.filter((l) => !ped.severedLimbs[l]);
          if (remaining.length > 0) {
            const newlySevered: LimbId[] = [];
            const severCount = Math.abs(w.spinSpeed) > 6.5 ? 2 : 1;

            // Prioritize the limb closest to the wheel
            if (closestPart !== 'torso' && !ped.severedLimbs[closestPart]) {
              newlySevered.push(closestPart);
            }
            for (const cand of remaining) {
              if (newlySevered.length >= severCount) break;
              if (!newlySevered.includes(cand)) {
                newlySevered.push(cand);
              }
            }

            for (const limb of newlySevered) {
              ped.severedLimbs[limb] = true;
            }

            const severedCount = allLimbs.filter((l) => ped.severedLimbs[l]).length;
            const becameDismembered =
              ped.state !== 'dismembered' &&
              (ped.severedLimbs.head || severedCount >= 2 || Math.abs(w.spinSpeed) > 5.0);

            if (becameDismembered || ped.state === 'dismembered') {
              ped.state = 'dismembered';
              ped.staysDown = true;
            } else if (ped.state === 'ragdoll_recover') {
              ped.state = 'ragdoll_ko';
              ped.staysDown = true;
            }

            // Compute wheel-ejection direction (backward/outward from tire spin)
            const outX = ped.x - vehicleX;
            const outZ = ped.z - vehicleZ;
            const outLen = Math.hypot(outX, outZ) || 1;
            const travelDirX = Math.sin(vehicleYaw) * (w.spinSpeed >= 0 ? -1 : 1);
            const travelDirZ = Math.cos(vehicleYaw) * (w.spinSpeed >= 0 ? -1 : 1);
            const fx = travelDirX * 0.65 + (outX / outLen) * 0.65;
            const fz = travelDirZ * 0.65 + (outZ / outLen) * 0.65;
            const fLen = Math.hypot(fx, fz) || 1;

            dismemberment = {
              ped,
              wheelIndex: w.index,
              wheelX: w.worldX,
              wheelZ: w.worldZ,
              newlySevered,
              becameDismembered,
              flingDirX: fx / fLen,
              flingDirZ: fz / fLen,
              wheelSpeed: w.spinSpeed,
            };
          }
        }
      }
    }
  }

  return {
    underChassis: insideFootprint,
    wheelLiftIndices,
    suspensionBump,
    knockedDownNow,
    dismemberment,
  };
}

export function canAttachSuppressor(ownedWeapons: string[]): boolean {
  return ownedWeapons.includes('weapon-pistol') && ownedWeapons.includes('item-suppressor');
}

export function craftPistolWithSuppressor(
  ownedWeapons: string[],
  currentlySuppressed: boolean,
  action: 'assemble' | 'detach' | 'toggle',
): { ok: boolean; pistolSuppressed: boolean; reason?: string } {
  if (!ownedWeapons.includes('weapon-pistol')) {
    return {
      ok: false,
      pistolSuppressed: false,
      reason: 'Du benötigst zuerst die Pistole von Viktor.',
    };
  }
  if (!ownedWeapons.includes('item-suppressor')) {
    return {
      ok: false,
      pistolSuppressed: false,
      reason: 'Du benötigst zuerst den Schalldämpfer von Viktor.',
    };
  }
  if (action === 'assemble') {
    return { ok: true, pistolSuppressed: true };
  }
  if (action === 'detach') {
    return { ok: true, pistolSuppressed: false };
  }
  return { ok: true, pistolSuppressed: !currentlySuppressed };
}

export function canAimWeapon(
  equippedWeapon: string | null,
  inVehicle: boolean,
  inVanInterior: boolean,
  carryingNpc: boolean,
): boolean {
  if (inVehicle || inVanInterior || carryingNpc) return false;
  return equippedWeapon === 'weapon-pistol' || equippedWeapon === 'weapon-revolver';
}

export function supportsAutoAim(equippedWeapon: string | null): boolean {
  return equippedWeapon === 'weapon-pistol';
}

export interface AutoAimTargetCandidate {
  id: string;
  x: number;
  y: number;
  z: number;
  state: PedestrianState;
}

export interface AutoAimHeadLock {
  pedId: string;
  headX: number;
  headY: number;
  headZ: number;
  targetYaw: number;
  targetPitch: number;
}

/**
 * Finds the best standing/recovering pedestrian currently inside the player's view cone
 * while aiming and computes the exact camera yaw/pitch that centers the crosshair on their head.
 */
export function findAutoAimHeadTarget(
  rayOrigin: { x: number; y: number; z: number },
  rayDir: { x: number; y: number; z: number },
  playerPos: { x: number; y: number; z: number },
  aimPivot: { x: number; y: number; z: number },
  maxRange: number,
  peds: AutoAimTargetCandidate[],
): AutoAimHeadLock | null {
  let best: AutoAimHeadLock | null = null;
  let bestScore = Infinity;

  for (const ped of peds) {
    if (
      ped.state !== 'walking' &&
      ped.state !== 'getting_up' &&
      ped.state !== 'ragdoll_recover'
    ) {
      continue;
    }

    const playerDist = Math.hypot(ped.x - playerPos.x, ped.z - playerPos.z);
    if (playerDist > maxRange || playerDist < 0.7) continue;

    const headX = ped.x;
    const headY = ped.state === 'walking' ? ped.y + 1.62 : ped.y + 1.02;
    const headZ = ped.z;
    const torsoY = ped.state === 'walking' ? ped.y + 1.05 : ped.y + 0.65;

    const toTorsoX = ped.x - rayOrigin.x;
    const toTorsoY = torsoY - rayOrigin.y;
    const toTorsoZ = ped.z - rayOrigin.z;
    const fwdDist = toTorsoX * rayDir.x + toTorsoY * rayDir.y + toTorsoZ * rayDir.z;
    if (fwdDist <= 0.8) continue;

    // Perpendicular distance from center view ray to torso and head
    const crossTorsoX = toTorsoY * rayDir.z - toTorsoZ * rayDir.y;
    const crossTorsoY = toTorsoZ * rayDir.x - toTorsoX * rayDir.z;
    const crossTorsoZ = toTorsoX * rayDir.y - toTorsoY * rayDir.x;
    const perpTorso = Math.hypot(crossTorsoX, crossTorsoY, crossTorsoZ);

    const toHeadX = headX - rayOrigin.x;
    const toHeadY = headY - rayOrigin.y;
    const toHeadZ = headZ - rayOrigin.z;
    const crossHeadX = toHeadY * rayDir.z - toHeadZ * rayDir.y;
    const crossHeadY = toHeadZ * rayDir.x - toHeadX * rayDir.z;
    const crossHeadZ = toHeadX * rayDir.y - toHeadY * rayDir.x;
    const perpHead = Math.hypot(crossHeadX, crossHeadY, crossHeadZ);

    const minPerp = Math.min(perpTorso, perpHead);
    // Forgiving cone: within 1.35m of ray or ~14 degrees off-center when looking at an NPC
    const coneLimit = Math.max(1.25, fwdDist * 0.24);
    if (minPerp > coneLimit) continue;

    const score = minPerp + playerDist * 0.04;
    if (score < bestScore) {
      bestScore = score;
      const dx = headX - aimPivot.x;
      const dy = headY - aimPivot.y;
      const dz = headZ - aimPivot.z;
      const flatDist = Math.max(0.25, Math.hypot(dx, dz));
      const targetYaw = Math.atan2(dx, dz);
      const rawPitch = -Math.atan2(dy, flatDist);
      const targetPitch = Math.max(-0.38, Math.min(0.24, rawPitch));
      best = {
        pedId: ped.id,
        headX,
        headY,
        headZ,
        targetYaw,
        targetPitch,
      };
    }
  }

  return best;
}

export function canPlaceNpcInVan(carryingNpc: boolean, tableHasNpc: boolean): boolean {
  return carryingNpc && !tableHasNpc;
}

