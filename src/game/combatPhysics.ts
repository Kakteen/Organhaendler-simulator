import type { AABB, WealthTier, WeaponItem } from '../types/game';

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
  leftElbowX: number;
  rightArmX: number;
  rightArmZ: number;
  rightElbowX: number;
  leftLegX: number;
  leftLegZ: number;
  leftKneeX: number;
  rightLegX: number;
  rightLegZ: number;
  rightKneeX: number;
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
  fallPitch: number;
  fallRoll: number;
  fallYaw?: number | null;
  groundSlopeX: number;
  groundSlopeZ: number;
  stumbleTimer: number;
  recoverTimer: number;
  getUpProgress: number;
  staysDown: boolean;
  limbs: RagdollLimbAngles;
  limbVels: RagdollLimbAngles;
  severedLimbs: SeveredLimbMap;
  underVehicleTimer: number;
  bleedTimer?: number;
  bleedPulseTimer?: number;
  bloodied?: boolean;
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
    leftElbowX: 0,
    rightArmX: 0,
    rightArmZ: 0,
    rightElbowX: 0,
    leftLegX: 0,
    leftLegZ: 0,
    leftKneeX: 0,
    rightLegX: 0,
    rightLegZ: 0,
    rightKneeX: 0,
  };
}

export const SEVERED_LIMB_LIFETIME_SEC = 60;
export const SHOP_WORKER_RESPAWN_SEC = 60;
export const NPC_GRAVITY = 9.81;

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
  ped.bleedTimer = 0;
  ped.bleedPulseTimer = 0;
  ped.bloodied = false;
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
    fallPitch: -Math.PI * 0.48,
    fallRoll: 0,
    fallYaw: null,
    groundSlopeX: 0,
    groundSlopeZ: 0,
    stumbleTimer: 0,
    recoverTimer: 0,
    getUpProgress: 0,
    staysDown: false,
    limbs: createInitialRagdollLimbs(),
    limbVels: createInitialRagdollLimbs(),
    severedLimbs: createInitialSeveredLimbs(),
    underVehicleTimer: 0,
    bleedTimer: 0,
    bleedPulseTimer: 0,
    bloodied: false,
  };
}

export interface GunshotBloodProfile {
  droplets: number;
  mistPuffs: number;
  groundSplatters: number;
  poolScale: number;
  spraySpeed: number;
  upwardBoost: number;
  bleedDurationSec: number;
}

/**
 * Computes restrained gunshot blood hit parameters scaled by headshot, knockout, and weapon caliber.
 */
export function computeGunshotBloodProfile(
  isHeadshot: boolean,
  knockedOut: boolean,
  weaponId?: string | null,
): GunshotBloodProfile {
  const caliberMult = weaponId === 'weapon-revolver' ? 1.2 : 1.0;
  if (isHeadshot) {
    return {
      droplets: Math.round(8 * caliberMult),
      mistPuffs: Math.round(2 * caliberMult),
      groundSplatters: 1,
      poolScale: 0.45 * caliberMult,
      spraySpeed: 4.0 * caliberMult,
      upwardBoost: 1.4,
      bleedDurationSec: 0,
    };
  }
  if (knockedOut) {
    return {
      droplets: Math.round(6 * caliberMult),
      mistPuffs: 1,
      groundSplatters: 1,
      poolScale: 0.38 * caliberMult,
      spraySpeed: 3.4 * caliberMult,
      upwardBoost: 1.1,
      bleedDurationSec: 0,
    };
  }
  return {
    droplets: Math.round(4 * caliberMult),
    mistPuffs: 1,
    groundSplatters: 0,
    poolScale: 0.25 * caliberMult,
    spraySpeed: 2.8 * caliberMult,
    upwardBoost: 0.85,
    bleedDurationSec: 0,
  };
}

/**
 * Triggers a ragdoll impulse in a given horizontal direction (dirX, dirZ)
 * scaled by launchSpeed and vertical lift, computing prone vs supine fall
 * orientation and articulated elbow/knee whip impulses.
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

  // Determine whether force hits back (prone forward tumble) or chest (supine backward tumble)
  const fwdX = Math.sin(body.yaw);
  const fwdZ = Math.cos(body.yaw);
  const impactDot = nx * fwdX + nz * fwdZ;
  const isProne = impactDot > 0.15;
  body.fallPitch = isProne ? Math.PI * 0.48 : -Math.PI * 0.48;
  body.fallRoll = (seed - 0.5) * 0.54;
  body.fallYaw = null;
  body.stumbleTimer = 0;

  const pitchSign = isProne ? 1 : -1;
  const sideSign = seed >= 0.5 ? 1 : -1;
  body.angVelX = (4.6 + horizontalSpeed * 0.52) * pitchSign;
  body.angVelY = (horizontalSpeed * 0.52 + 2.1) * (seed >= 0.35 ? 1 : -1);
  body.angVelZ = (3.4 + horizontalSpeed * 0.44) * -sideSign;

  body.staysDown = staysDown;
  body.recoverTimer = staysDown ? 0 : recoverDelay;
  body.getUpProgress = 0;
  body.state = staysDown ? 'ragdoll_ko' : 'ragdoll_recover';

  // Fling all joints immediately with realistic elbow & knee flexion
  const limbKick = Math.min(1.65, 0.55 + horizontalSpeed * 0.085);
  body.limbs.torsoPitch = 0.32 * pitchSign;
  body.limbs.torsoRoll = -0.24 * sideSign;
  body.limbs.leftArmX = -limbKick * 1.1;
  body.limbs.leftArmZ = -0.85 * limbKick;
  body.limbs.leftElbowX = -0.75;
  body.limbs.rightArmX = limbKick * 0.85;
  body.limbs.rightArmZ = 0.9 * limbKick;
  body.limbs.rightElbowX = -0.85;
  body.limbs.leftLegX = limbKick * 0.78;
  body.limbs.leftLegZ = -0.35;
  body.limbs.leftKneeX = 0.65;
  body.limbs.rightLegX = -limbKick * 0.72;
  body.limbs.rightLegZ = 0.35;
  body.limbs.rightKneeX = 0.55;
  body.limbs.headX = -0.54 * pitchSign;
  body.limbs.headZ = 0.38 * sideSign;

  const velKick = Math.min(16, 4.5 + horizontalSpeed * 0.65);
  body.limbVels.torsoPitch = 3.8 * pitchSign;
  body.limbVels.torsoRoll = -3.4 * sideSign;
  body.limbVels.leftArmX = -velKick * 0.9;
  body.limbVels.leftArmZ = -velKick * 0.6;
  body.limbVels.leftElbowX = -velKick * 0.55;
  body.limbVels.rightArmX = velKick * 0.85;
  body.limbVels.rightArmZ = velKick * 0.65;
  body.limbVels.rightElbowX = -velKick * 0.5;
  body.limbVels.leftLegX = velKick * 0.7;
  body.limbVels.leftLegZ = -velKick * 0.35;
  body.limbVels.leftKneeX = velKick * 0.5;
  body.limbVels.rightLegX = -velKick * 0.7;
  body.limbVels.rightLegZ = velKick * 0.35;
  body.limbVels.rightKneeX = velKick * 0.45;
  body.limbVels.headX = -velKick * 0.48 * pitchSign;
  body.limbVels.headZ = velKick * 0.4 * sideSign;
}

/**
 * Computes YXZ Euler target angles (fallPitch, fallYaw, fallRoll) so that a character
 * tilts away from shot direction (dirX, dirZ) and lands flat with the hit side facing UP.
 */
export function computeShotSideUpFallAngles(
  bodyYaw: number,
  dirX: number,
  dirZ: number,
  tiltAngle = Math.PI * 0.48,
): { fallPitch: number; fallYaw: number; fallRoll: number; deltaYaw: number } {
  const len = Math.hypot(dirX, dirZ);
  const nx = len > 0.001 ? dirX / len : 0;
  const nz = len > 0.001 ? dirZ / len : 1;

  // Express shot direction in NPC's local body horizontal frame (local +Z = front, local +X = side)
  const sinY = Math.sin(bodyYaw);
  const cosY = Math.cos(bodyYaw);
  const localZ = nx * sinY + nz * cosY;
  const localX = nx * cosY - nz * sinY;

  const sinT = Math.sin(tiltAngle);
  const cosT = Math.cos(tiltAngle);
  const sHalf = Math.sin(tiltAngle * 0.5);

  const fallPitch = Math.asin(Math.max(-1, Math.min(1, localZ * sinT)));
  const fallRoll = Math.atan2(-localX * sinT, cosT);
  const m02 = -2 * localX * localZ * sHalf * sHalf;
  const m22 = 1 - 2 * localZ * localZ * sHalf * sHalf;
  const deltaYaw = Math.atan2(m02, m22);

  return {
    fallPitch,
    fallYaw: bodyYaw + deltaYaw,
    fallRoll,
    deltaYaw,
  };
}

/**
 * Triggers a ~2m backward pistol knockback along (dirX, dirZ) so the NPC flies ~2m
 * away from the shooter and lands with the exact side that was shot facing UP.
 */
export function launchPistolKnockback(
  body: PedCombatTarget,
  dirX: number,
  dirZ: number,
  staysDown: boolean,
  recoverDelay: number,
  seed = 0.5,
): void {
  const len = Math.hypot(dirX, dirZ);
  const nx = len > 0.001 ? dirX / len : 0;
  const nz = len > 0.001 ? dirZ / len : 1;

  const horizontalSpeed = 3.0;
  const verticalSpeed = 2.35;

  body.vx = nx * horizontalSpeed;
  body.vz = nz * horizontalSpeed;
  body.vy = Math.max(body.vy, verticalSpeed);
  body.y = body.y + 0.28;

  const { fallPitch, fallYaw, fallRoll, deltaYaw } = computeShotSideUpFallAngles(
    body.yaw,
    nx,
    nz,
    Math.PI * 0.48,
  );
  body.fallPitch = fallPitch;
  body.fallYaw = fallYaw;
  body.fallRoll = fallRoll;
  body.stumbleTimer = 0;

  body.angVelX = (fallPitch - body.rotX) * 2.8;
  body.angVelY = deltaYaw * 2.8;
  body.angVelZ = (fallRoll - body.rotZ) * 2.8;

  body.staysDown = staysDown;
  body.recoverTimer = staysDown ? 0 : recoverDelay;
  body.getUpProgress = 0;
  body.state = staysDown ? 'ragdoll_ko' : 'ragdoll_recover';

  const pitchSign = Math.abs(fallPitch) >= Math.abs(fallRoll) ? Math.sign(fallPitch || -1) : 0;
  const rollSign = Math.abs(fallRoll) > Math.abs(fallPitch) ? Math.sign(fallRoll || 1) : (seed >= 0.5 ? 1 : -1);
  body.limbs.torsoPitch = 0.22 * pitchSign;
  body.limbs.torsoRoll = 0.18 * rollSign;
  body.limbs.leftArmX = -0.55;
  body.limbs.leftArmZ = -0.45;
  body.limbs.leftElbowX = -0.6;
  body.limbs.rightArmX = 0.42;
  body.limbs.rightArmZ = 0.45;
  body.limbs.rightElbowX = -0.65;
  body.limbs.leftLegX = 0.35;
  body.limbs.leftLegZ = -0.2;
  body.limbs.leftKneeX = 0.45;
  body.limbs.rightLegX = -0.32;
  body.limbs.rightLegZ = 0.2;
  body.limbs.rightKneeX = 0.4;
  body.limbs.headX = -0.32 * pitchSign;
  body.limbs.headZ = 0.22 * rollSign;

  body.limbVels.torsoPitch = 2.4 * pitchSign;
  body.limbVels.torsoRoll = 2.0 * rollSign;
  body.limbVels.leftArmX = -4.2;
  body.limbVels.leftArmZ = -2.4;
  body.limbVels.leftElbowX = -2.8;
  body.limbVels.rightArmX = 3.8;
  body.limbVels.rightArmZ = 2.4;
  body.limbVels.rightElbowX = -2.6;
  body.limbVels.leftLegX = 3.0;
  body.limbVels.leftLegZ = -1.4;
  body.limbVels.leftKneeX = 2.4;
  body.limbVels.rightLegX = -3.0;
  body.limbVels.rightLegZ = 1.4;
  body.limbVels.rightKneeX = 2.2;
  body.limbVels.headX = -2.2 * pitchSign;
  body.limbVels.headZ = 1.8 * rollSign;
}

/**
 * Applies physical momentum transfer when a sprinting character bumps into a pedestrian.
 * Hard sprint impacts bowl the NPC into recoverable ragdoll; lighter bumps trigger a stumble.
 */
export function applyNpcShoulderBump(
  ped: PedCombatTarget,
  dirX: number,
  dirZ: number,
  bumpSpeed: number,
  seed = 0.5,
): 'none' | 'stumble' | 'knockdown' {
  if (ped.state !== 'walking') return 'none';
  if (bumpSpeed < 4.4) return 'none';

  const len = Math.hypot(dirX, dirZ) || 1;
  const nx = dirX / len;
  const nz = dirZ / len;

  if (bumpSpeed >= 7.4) {
    launchRagdoll(ped, nx, nz, bumpSpeed * 0.62, 1.4, false, 1.75, seed);
    return 'knockdown';
  }

  ped.stumbleTimer = 0.52;
  ped.vx = nx * (bumpSpeed * 0.38);
  ped.vz = nz * (bumpSpeed * 0.38);
  return 'stumble';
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
  const isPistol = weaponDef?.id === 'weapon-pistol';
  const isRanged = Boolean(weaponDef?.isRanged);
  const headshotKo = isRanged && isHeadshot;

  ped.hits += headshotKo ? hitsNeeded : 1;
  ped.hitFlash = isRanged ? 0.36 : 0.25;

  if (isRanged) {
    const isKo = ped.hits >= hitsNeeded;
    const blood = computeGunshotBloodProfile(headshotKo, isKo, weaponDef?.id);
    ped.bleedTimer = Math.max(ped.bleedTimer ?? 0, blood.bleedDurationSec);
    ped.bleedPulseTimer = 0.06;
    ped.bloodied = true;
  }

  if (ped.hits >= hitsNeeded) {
    if (isPistol) {
      launchPistolKnockback(ped, dirX, dirZ, true, 0, seed);
    } else {
      const hSpeed = isRanged ? 6.8 : isBat ? 7.6 : 4.2;
      const vSpeed = isRanged ? 2.4 : isBat ? 2.8 : 1.6;
      launchRagdoll(ped, dirX, dirZ, hSpeed, vSpeed, true, 0, seed);
    }
    return {
      knockedOut: true,
      knockdownOnly: false,
      hits: ped.hits,
      hitsNeeded: headshotKo ? 1 : hitsNeeded,
      headshot: headshotKo,
    };
  }

  if (isPistol) {
    launchPistolKnockback(ped, dirX, dirZ, false, 1.85, seed);
    return {
      knockedOut: false,
      knockdownOnly: true,
      hits: ped.hits,
      hitsNeeded,
      headshot: false,
    };
  }

  if (isRanged) {
    // Non-lethal revolver bullet impact visibly staggers and recoils the target backward
    const len = Math.hypot(dirX, dirZ);
    const nx = len > 0.001 ? dirX / len : 0;
    const nz = len > 0.001 ? dirZ / len : 1;
    ped.stumbleTimer = Math.max(ped.stumbleTimer, 0.72);
    ped.vx = nx * 4.4;
    ped.vz = nz * 4.4;
  }

  if (isBat) {
    // First hit with baseball bat ragdolls the NPC to the ground, then they stand back up
    launchRagdoll(ped, dirX, dirZ, 6.4, 2.4, false, 2.1, seed);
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

  // Faster car => proportionally farther & higher ragdoll flight calibrated to Earth 9.81 m/s² gravity
  const launchHoriz = 2.6 + absSpeed * 1.92;
  const launchVert = Math.min(8.2, 1.85 + absSpeed * 0.42);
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
  const launchVert = Math.min(6.4, 1.5 + absSpeed * 0.3);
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
 * Advances ragdoll physics or 2-stage stand-up recovery by `dt` seconds.
 * Includes second-order spring-damper limb & elbow/knee inertia, directional fall
 * orientation (prone vs supine), ground impact rotational-to-linear transfer, and 3D slope reaction.
 */
export function stepRagdollPhysics(
  ped: PedCombatTarget,
  dt: number,
  groundY: number,
  collidesAt: (x: number, z: number) => boolean,
  slopeX = 0,
  slopeZ = 0,
  onBounce?: (impactSpeed: number) => void,
): void {
  if (ped.underVehicleTimer > 0) {
    ped.underVehicleTimer = Math.max(0, ped.underVehicleTimer - dt);
  }
  if (ped.stumbleTimer > 0) {
    ped.stumbleTimer = Math.max(0, ped.stumbleTimer - dt);
  }
  ped.groundSlopeX = slopeX;
  ped.groundSlopeZ = slopeZ;

  if (
    ped.state === 'ragdoll_recover' ||
    ped.state === 'ragdoll_ko' ||
    ped.state === 'dismembered'
  ) {
    const prevVy = ped.vy;
    ped.vy -= NPC_GRAVITY * dt;

    const nextX = ped.x + ped.vx * dt;
    if (!collidesAt(nextX, ped.z)) {
      ped.x = nextX;
    } else {
      ped.vx = -ped.vx * 0.42;
      ped.angVelY *= -0.68;
      ped.angVelZ += (Math.random() - 0.5) * 4.5;
      ped.limbVels.leftArmX += (Math.random() - 0.5) * 8;
      ped.limbVels.rightArmX += (Math.random() - 0.5) * 8;
      ped.limbVels.leftElbowX -= 5.0;
    }

    const nextZ = ped.z + ped.vz * dt;
    if (!collidesAt(ped.x, nextZ)) {
      ped.z = nextZ;
    } else {
      ped.vz = -ped.vz * 0.42;
      ped.angVelY *= -0.68;
      ped.angVelX += (Math.random() - 0.5) * 4.5;
      ped.limbVels.leftLegX += (Math.random() - 0.5) * 7;
      ped.limbVels.rightLegX += (Math.random() - 0.5) * 7;
      ped.limbVels.leftKneeX += 4.5;
    }

    ped.y += ped.vy * dt;
    ped.rotX += ped.angVelX * dt;
    ped.yaw += ped.angVelY * dt;
    ped.rotZ += ped.angVelZ * dt;

    const airborne = ped.y > groundY + 0.28;
    const isProne = (ped.fallPitch ?? -Math.PI * 0.48) > 0;
    const targetFallX = (ped.fallPitch ?? -Math.PI * 0.48) + slopeZ * 0.42;
    const targetFallZ = (ped.fallRoll ?? 0) - slopeX * 0.42;
    const floorRestingY = groundY + (ped.state === 'dismembered' ? 0.19 : 0.25);
    const shortestAngleDiff = (from: number, to: number) =>
      Math.atan2(Math.sin(to - from), Math.cos(to - from));

    if (airborne) {
      const airDrag = Math.exp(-0.22 * dt);
      ped.vx *= airDrag;
      ped.vz *= airDrag;
      if (ped.fallYaw != null) {
        const airAlign = Math.min(1, dt * 4.2);
        const airAngDamp = Math.exp(-3.6 * dt);
        ped.angVelX *= airAngDamp;
        ped.angVelY *= airAngDamp;
        ped.angVelZ *= airAngDamp;
        ped.rotX += (targetFallX - ped.rotX) * airAlign;
        ped.rotZ += (targetFallZ - ped.rotZ) * airAlign;
        ped.yaw += shortestAngleDiff(ped.yaw, ped.fallYaw) * airAlign;
      }
    }

    const stepJoint = (
      key: keyof RagdollLimbAngles,
      target: number,
      springK: number,
      springDamp: number,
      clampMin: number,
      clampMax = clampMin,
    ) => {
      const minV = clampMax === clampMin ? -clampMin : clampMin;
      const maxV = clampMax === clampMin ? clampMin : clampMax;
      const acc = (target - ped.limbs[key]) * springK - ped.limbVels[key] * springDamp;
      ped.limbVels[key] += acc * dt;
      ped.limbs[key] = Math.max(
        minV,
        Math.min(maxV, ped.limbs[key] + ped.limbVels[key] * dt),
      );
    };

    if (airborne) {
      const isBracing = ped.state === 'ragdoll_recover';
      const airFlutter = Math.sin((ped.x + ped.z) * 1.35 + ped.rotX * 0.9) * (isBracing ? 0.42 : 0.65);
      const spinFlail = Math.max(-0.85, Math.min(0.85, ped.angVelY * 0.11));
      const vertLag = Math.max(-0.9, Math.min(0.9, -ped.vy * 0.085));

      stepJoint('torsoPitch', Math.max(-0.5, Math.min(0.5, ped.angVelX * 0.05)), 24, 4.5, 0.65);
      stepJoint('torsoRoll', Math.max(-0.5, Math.min(0.5, ped.angVelZ * 0.05)), 24, 4.5, 0.65);
      // Euphoria-style defensive arm windmilling vs limp KO flail
      stepJoint('leftArmX', (isBracing ? -1.15 : -0.75) + airFlutter + vertLag, isBracing ? 38 : 28, 4.6, 2.1);
      stepJoint('leftArmZ', (isBracing ? -0.95 : -0.65) - Math.abs(spinFlail) * 0.8, 32, 4.6, 1.9);
      stepJoint('leftElbowX', isBracing ? -1.05 : -0.55 - airFlutter * 0.35, 36, 5.2, -2.1, -0.05);
      stepJoint('rightArmX', (isBracing ? -1.05 : -0.65) - airFlutter + vertLag, isBracing ? 38 : 28, 4.6, 2.1);
      stepJoint('rightArmZ', (isBracing ? 0.95 : 0.65) + Math.abs(spinFlail) * 0.8, 32, 4.6, 1.9);
      stepJoint('rightElbowX', isBracing ? -1.1 : -0.5 + airFlutter * 0.35, 36, 5.2, -2.1, -0.05);

      stepJoint('leftLegX', (isBracing ? -0.35 : -0.1) - airFlutter * 0.7 - vertLag * 0.55, 34, 5.0, 1.5);
      stepJoint('leftLegZ', -0.26 - spinFlail * 0.35, 30, 5.0, 1.1);
      stepJoint('leftKneeX', isBracing ? 0.85 : 0.45 + Math.abs(airFlutter) * 0.4, 34, 5.2, 0.05, 2.0);
      stepJoint('rightLegX', (isBracing ? -0.25 : 0.1) + airFlutter * 0.7 - vertLag * 0.55, 34, 5.0, 1.5);
      stepJoint('rightLegZ', 0.26 + spinFlail * 0.35, 30, 5.0, 1.1);
      stepJoint('rightKneeX', isBracing ? 0.72 : 0.4 + Math.abs(airFlutter) * 0.4, 34, 5.2, 0.05, 2.0);

      stepJoint('headX', (isBracing ? 0.25 : -ped.angVelX * 0.09) + vertLag * 0.3, 40, 5.5, 0.85);
      stepJoint('headZ', ped.angVelZ * 0.09, 40, 5.5, 0.85);
    }

    const slopeMag = Math.hypot(slopeX, slopeZ);
    if (ped.y <= floorRestingY) {
      ped.y = floorRestingY;
      if (prevVy < -2.1) {
        if (onBounce) onBounce(-prevVy);
        ped.vy = -prevVy * 0.32;
        // Impact bounce converts rotational spin into tangential skid + limb whip
        const impactLin = Math.hypot(ped.vx, ped.vz);
        ped.angVelX = ped.angVelX * 0.52 + (isProne ? 1.2 : -1.2);
        ped.angVelZ *= 0.54;
        ped.vx *= 0.86;
        ped.vz *= 0.86;
        if (impactLin > 1.0) {
          ped.limbVels.torsoPitch += isProne ? -3.2 : 3.2;
        }
        ped.limbVels.leftArmZ -= 5.2;
        ped.limbVels.rightArmZ += 5.2;
        ped.limbVels.leftElbowX -= 4.5;
        ped.limbVels.rightElbowX -= 4.5;
        ped.limbVels.leftArmX += (Math.random() - 0.5) * 6.5;
        ped.limbVels.rightArmX += (Math.random() - 0.5) * 6.5;
        ped.limbVels.leftLegX += (Math.random() - 0.5) * 4.5;
        ped.limbVels.rightLegX += (Math.random() - 0.5) * 4.5;
        ped.limbVels.leftKneeX += 4.2;
        ped.limbVels.rightKneeX += 4.2;
        ped.limbVels.headX += isProne ? -3.0 : 3.2;
      } else {
        ped.vy = 0;
      }

      // Slope downhill slide force on steep hills (no effect on flat ground)
      if (slopeMag > 0.24) {
        ped.vx -= slopeX * NPC_GRAVITY * 1.15 * dt;
        ped.vz -= slopeZ * NPC_GRAVITY * 1.15 * dt;
      }

      // Ground friction & settling flat on terrain
      const damp = Math.exp(-7.4 * dt);
      ped.vx *= damp;
      ped.vz *= damp;
      ped.angVelX *= damp;
      ped.angVelY *= damp;
      ped.angVelZ *= damp;

      const settleRate = Math.min(1, dt * 8.8);
      ped.rotX += (targetFallX - ped.rotX) * settleRate;
      ped.rotZ += (targetFallZ - ped.rotZ) * settleRate;
      if (ped.fallYaw != null) {
        ped.yaw += shortestAngleDiff(ped.yaw, ped.fallYaw) * settleRate;
      }

      // Asymmetrical resting limb pose depending on side-fall vs prone vs supine landing
      const rollSign = Math.sign(ped.fallRoll || 1);
      const isSideFall = Math.abs(ped.fallRoll ?? 0) > 0.72;
      stepJoint('torsoPitch', 0, 32, 8.5, 0.65);
      stepJoint('torsoRoll', 0, 32, 8.5, 0.65);
      if (isSideFall) {
        stepJoint('leftArmX', -0.25, 34, 8.2, 2.0);
        stepJoint('leftArmZ', -0.22, 34, 8.2, 1.8);
        stepJoint('leftElbowX', -0.42, 34, 8.2, -2.0, -0.05);
        stepJoint('rightArmX', 0.2, 34, 8.2, 2.0);
        stepJoint('rightArmZ', 0.22, 34, 8.2, 1.8);
        stepJoint('rightElbowX', -0.48, 34, 8.2, -2.0, -0.05);
        stepJoint('leftLegX', 0.16, 34, 8.2, 1.4);
        stepJoint('leftLegZ', -0.1, 34, 8.2, 1.0);
        stepJoint('leftKneeX', 0.32, 34, 8.2, 0.0, 1.8);
        stepJoint('rightLegX', -0.12, 34, 8.2, 1.4);
        stepJoint('rightLegZ', 0.1, 34, 8.2, 1.0);
        stepJoint('rightKneeX', 0.28, 34, 8.2, 0.0, 1.8);
        stepJoint('headX', 0.1, 36, 8.4, 0.8);
        stepJoint('headZ', 0.24 * rollSign, 36, 8.4, 0.8);
      } else if (isProne) {
        stepJoint('leftArmX', -0.45 * rollSign, 34, 8.2, 2.0);
        stepJoint('leftArmZ', -0.88, 34, 8.2, 1.8);
        stepJoint('leftElbowX', -0.78, 34, 8.2, -2.0, -0.05);
        stepJoint('rightArmX', 0.22 * rollSign, 34, 8.2, 2.0);
        stepJoint('rightArmZ', 0.92, 34, 8.2, 1.8);
        stepJoint('rightElbowX', -0.62, 34, 8.2, -2.0, -0.05);
        stepJoint('leftLegX', -0.14, 34, 8.2, 1.4);
        stepJoint('leftLegZ', -0.22, 34, 8.2, 1.0);
        stepJoint('leftKneeX', 0.34, 34, 8.2, 0.0, 1.8);
        stepJoint('rightLegX', 0.1, 34, 8.2, 1.4);
        stepJoint('rightLegZ', 0.24, 34, 8.2, 1.0);
        stepJoint('rightKneeX', 0.18, 34, 8.2, 0.0, 1.8);
        stepJoint('headX', -0.14, 36, 8.4, 0.8);
        stepJoint('headZ', 0.42 * rollSign, 36, 8.4, 0.8);
      } else {
        stepJoint('leftArmX', -0.35, 34, 8.2, 2.0);
        stepJoint('leftArmZ', -0.78, 34, 8.2, 1.8);
        stepJoint('leftElbowX', -0.45, 34, 8.2, -2.0, -0.05);
        stepJoint('rightArmX', 0.25, 34, 8.2, 2.0);
        stepJoint('rightArmZ', 0.82, 34, 8.2, 1.8);
        stepJoint('rightElbowX', -0.58, 34, 8.2, -2.0, -0.05);
        stepJoint('leftLegX', 0.14, 34, 8.2, 1.4);
        stepJoint('leftLegZ', -0.2, 34, 8.2, 1.0);
        stepJoint('leftKneeX', 0.28, 34, 8.2, 0.0, 1.8);
        stepJoint('rightLegX', -0.1, 34, 8.2, 1.4);
        stepJoint('rightLegZ', 0.24, 34, 8.2, 1.0);
        stepJoint('rightKneeX', 0.42, 34, 8.2, 0.0, 1.8);
        stepJoint('headX', 0.18, 36, 8.4, 0.8);
        stepJoint('headZ', 0.22 * rollSign, 36, 8.4, 0.8);
      }
    }

    const linearSpeed = Math.hypot(ped.vx, ped.vz);
    const settled =
      ped.y <= floorRestingY + 0.02 &&
      ped.vy === 0 &&
      linearSpeed < 0.35 &&
      slopeMag <= 0.36 &&
      ped.underVehicleTimer <= 0;

    if (settled) {
      ped.vx = 0;
      ped.vz = 0;
      ped.angVelX = 0;
      ped.angVelY = 0;
      ped.angVelZ = 0;
      ped.rotX = targetFallX;
      ped.rotZ = targetFallZ;
      if (ped.fallYaw != null) {
        ped.yaw = ped.fallYaw;
      }

      if (ped.state === 'dismembered') {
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
    ped.getUpProgress = Math.min(1, ped.getUpProgress + dt / 0.82);
    const t = ped.getUpProgress;
    const startRotX = ped.fallPitch ?? -Math.PI * 0.48;
    const startRotZ = ped.fallRoll ?? 0;

    if (t < 0.45) {
      // Phase 1: Roll toward knees & push torso up with hands
      const p1 = t / 0.45;
      const s1 = p1 * p1 * (3 - 2 * p1);
      ped.rotX = startRotX * (1 - s1) + 0.36 * s1;
      ped.rotZ = startRotZ * (1 - s1);
      ped.y = groundY + 0.25 * (1 - s1) + 0.14 * s1;

      ped.limbs.torsoPitch = 0.26 * s1;
      ped.limbs.leftArmX = -0.35 * (1 - s1) - 0.92 * s1;
      ped.limbs.rightArmX = 0.25 * (1 - s1) - 0.85 * s1;
      ped.limbs.leftArmZ = -0.78 * (1 - s1) - 0.18 * s1;
      ped.limbs.rightArmZ = 0.82 * (1 - s1) + 0.18 * s1;
      ped.limbs.leftElbowX = -0.5 * (1 - s1) - 0.9 * s1;
      ped.limbs.rightElbowX = -0.55 * (1 - s1) - 0.85 * s1;
      ped.limbs.leftLegX = -0.62 * s1;
      ped.limbs.rightLegX = -0.45 * s1;
      ped.limbs.leftKneeX = 0.32 * (1 - s1) + 1.15 * s1;
      ped.limbs.rightKneeX = 0.32 * (1 - s1) + 0.95 * s1;
      ped.limbs.headX = -0.18 * s1;
      ped.limbs.headZ = 0.2 * (1 - s1);
    } else {
      // Phase 2: Push up from bent-knee crouch cleanly to upright stance
      const p2 = (t - 0.45) / 0.55;
      const s2 = p2 * p2 * (3 - 2 * p2);
      const r = 1 - s2;
      ped.rotX = 0.36 * r;
      ped.rotZ = 0;
      ped.y = groundY + 0.14 * r;

      ped.limbs.torsoPitch = 0.26 * r;
      ped.limbs.leftArmX = -0.92 * r;
      ped.limbs.rightArmX = -0.85 * r;
      ped.limbs.leftArmZ = -0.18 * r;
      ped.limbs.rightArmZ = 0.18 * r;
      ped.limbs.leftElbowX = -0.9 * r;
      ped.limbs.rightElbowX = -0.85 * r;
      ped.limbs.leftLegX = -0.62 * r;
      ped.limbs.rightLegX = -0.45 * r;
      ped.limbs.leftKneeX = 1.15 * r;
      ped.limbs.rightKneeX = 0.95 * r;
      ped.limbs.leftLegZ = -0.12 * r;
      ped.limbs.rightLegZ = 0.12 * r;
      ped.limbs.headX = -0.18 * r;
      ped.limbs.headZ = 0;
    }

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

export interface NpcGravityStepResult {
  grounded: boolean;
  landed: boolean;
  impactSpeed: number;
  triggeredFallRagdoll: boolean;
}

/**
 * Integrates true Earth vertical gravity (9.81 m/s²) for walking, stumbling, knocked-out,
 * or downed NPCs instead of snapping them onto ledges/bridges instantaneously.
 * Hard drops (>= 6.5 m/s vertical impact) launch a recoverable ragdoll tumble.
 */
export function stepNpcVerticalGravity(
  ped: PedCombatTarget,
  dt: number,
  groundY: number,
  seed = 0.5,
): NpcGravityStepResult {
  const floorOffset =
    ped.state === 'dismembered' ? 0.19 : ped.state === 'knocked_out' ? 0.25 : 0;
  const floorY = groundY + floorOffset;

  // Smoothly follow gentle slopes & steps only when already walking near the ground
  if (
    ped.state === 'walking' &&
    ped.vy <= 0 &&
    ped.vy >= -1.8 &&
    ped.y >= floorY - 0.34 &&
    ped.y <= floorY + 0.08
  ) {
    ped.y = floorY;
    ped.vy = 0;
    return { grounded: true, landed: false, impactSpeed: 0, triggeredFallRagdoll: false };
  }

  ped.vy -= NPC_GRAVITY * dt;
  ped.y += ped.vy * dt;

  if (ped.y <= floorY) {
    const impactSpeed = Math.max(0, -ped.vy);
    ped.y = floorY;
    if (ped.state === 'walking' && impactSpeed >= 6.5) {
      const fx = Math.abs(ped.vx) + Math.abs(ped.vz) > 0.1 ? ped.vx : Math.sin(ped.yaw);
      const fz = Math.abs(ped.vx) + Math.abs(ped.vz) > 0.1 ? ped.vz : Math.cos(ped.yaw);
      launchRagdoll(
        ped,
        fx,
        fz,
        Math.max(1.8, Math.hypot(ped.vx, ped.vz)),
        0.75,
        false,
        1.4,
        seed,
      );
      return { grounded: true, landed: true, impactSpeed, triggeredFallRagdoll: true };
    }
    ped.vy = 0;
    return {
      grounded: true,
      landed: impactSpeed >= 1.8,
      impactSpeed,
      triggeredFallRagdoll: false,
    };
  }

  return { grounded: false, landed: false, impactSpeed: 0, triggeredFallRagdoll: false };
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
      ped.fallPitch = -Math.PI * 0.48;
      ped.fallRoll = 0;
      ped.rotX = -Math.PI * 0.48;
      ped.rotZ = 0;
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

export function canFireWeapon(
  equippedWeapon: string | null,
  isAiming: boolean,
): boolean {
  if (equippedWeapon === 'weapon-pistol' || equippedWeapon === 'weapon-revolver') {
    return isAiming;
  }
  return true;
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

export const MAX_VAN_HOOKS = 5;

export function canPlaceNpcInVan(
  carryingNpc: boolean,
  tableHasNpc: boolean,
  hookedCount = 0,
): boolean {
  return carryingNpc && (!tableHasNpc || hookedCount < MAX_VAN_HOOKS);
}

export interface ColliderRaycastHit {
  distance: number;
  x: number;
  y: number;
  z: number;
  collider: AABB;
}

/**
 * Casts a 3D ray against surface or underground colliders (supporting rotated OBBs).
 * Returns the closest hit within [minDistance, maxDistance], or null if unobstructed.
 */
export function raycastSurfaceColliders(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  maxDistance: number,
  colliders: readonly AABB[],
  minColliderHeight = 0.4,
  minDistance = 0.05,
): ColliderRaycastHit | null {
  let bestDist = maxDistance;
  let bestCollider: AABB | null = null;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const minY = c.minY ?? -0.5;
    if (c.maxY - minY < minColliderHeight) continue;

    let ox = origin.x;
    let oz = origin.z;
    let dx = dir.x;
    let dz = dir.z;
    let boxMinX = c.minX;
    let boxMaxX = c.maxX;
    let boxMinZ = c.minZ;
    let boxMaxZ = c.maxZ;

    if (
      c.rotY &&
      Math.abs(c.rotY) > 1e-4 &&
      c.cx !== undefined &&
      c.cz !== undefined &&
      c.hw !== undefined &&
      c.hd !== undefined
    ) {
      const cosY = Math.cos(-c.rotY);
      const sinY = Math.sin(-c.rotY);
      const rx = origin.x - c.cx;
      const rz = origin.z - c.cz;
      ox = rx * cosY - rz * sinY;
      oz = rx * sinY + rz * cosY;
      dx = dir.x * cosY - dir.z * sinY;
      dz = dir.x * sinY + dir.z * cosY;
      boxMinX = -c.hw;
      boxMaxX = c.hw;
      boxMinZ = -c.hd;
      boxMaxZ = c.hd;
    }

    let tMin = minDistance;
    let tMax = bestDist;

    // X slab
    if (Math.abs(dx) < 1e-7) {
      if (ox < boxMinX || ox > boxMaxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (boxMinX - ox) * invD;
      let t2 = (boxMaxX - ox) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    // Y slab
    if (Math.abs(dir.y) < 1e-7) {
      if (origin.y < minY || origin.y > c.maxY) continue;
    } else {
      const invD = 1 / dir.y;
      let t1 = (minY - origin.y) * invD;
      let t2 = (c.maxY - origin.y) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    // Z slab
    if (Math.abs(dz) < 1e-7) {
      if (oz < boxMinZ || oz > boxMaxZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (boxMinZ - oz) * invD;
      let t2 = (boxMaxZ - oz) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    if (tMin < bestDist && tMin >= minDistance) {
      bestDist = tMin;
      bestCollider = c;
    }
  }

  if (!bestCollider) return null;
  return {
    distance: bestDist,
    x: origin.x + dir.x * bestDist,
    y: origin.y + dir.y * bestDist,
    z: origin.z + dir.z * bestDist,
    collider: bestCollider,
  };
}

export const POOR_NPC_PUNCH_DAMAGE = 20;
export const POOR_NPC_PUNCH_COOLDOWN_SEC = 4.0;
export const POOR_NPC_MELEE_RANGE = 1.65;
export const POOR_NPC_CHASE_SPEED = 3.2;

/**
 * Only poor civilians retaliate, and only when attacked with bare fists (undefined)
 * or the baseball bat ('weapon-bat').
 */
export function shouldNpcRetaliate(
  wealthClass: WealthTier,
  weaponId: string | undefined,
): boolean {
  if (wealthClass !== 'poor') return false;
  return weaponId === undefined || weaponId === 'weapon-bat';
}

/**
 * Advances a hostile NPC's punch cooldown and triggers a 20-damage punch when
 * the player is within melee range.
 */
export function stepHostileNpcAttack(
  cooldownSec: number,
  distToPlayer: number,
  dt: number,
  canAttackPlayer: boolean,
): { nextCooldown: number; didHit: boolean; damage: number } {
  const decayed = Math.max(0, cooldownSec - Math.max(0, dt));
  if (canAttackPlayer && distToPlayer <= POOR_NPC_MELEE_RANGE && decayed <= 0) {
    return {
      nextCooldown: POOR_NPC_PUNCH_COOLDOWN_SEC,
      didHit: true,
      damage: POOR_NPC_PUNCH_DAMAGE,
    };
  }
  return {
    nextCooldown: decayed,
    didHit: false,
    damage: 0,
  };
}

export const SURRENDER_FRONT_HALF_ANGLE_DEG = 60;
export const SURRENDER_FRONT_COS = Math.cos((SURRENDER_FRONT_HALF_ANGLE_DEG * Math.PI) / 180);
export const SURRENDER_DURATION_SEC = 6.0;

/**
 * Returns true when any civilian is threatened from the front (within ±60°
 * of facing direction and within maxRange) and should raise their hands and kneel.
 */
export function shouldNpcSurrenderFromThreat(
  _wealthClass: WealthTier,
  npcX: number,
  npcZ: number,
  npcYaw: number,
  threatX: number,
  threatZ: number,
  maxRange = 18,
): boolean {
  const dx = threatX - npcX;
  const dz = threatZ - npcZ;
  const dist = Math.hypot(dx, dz);
  if (dist > maxRange) return false;
  if (dist < 0.001) return true;
  const fx = Math.sin(npcYaw);
  const fz = Math.cos(npcYaw);
  const dot = (dx / dist) * fx + (dz / dist) * fz;
  return dot >= SURRENDER_FRONT_COS - 1e-9;
}

export const POLICE_CALL_DURATION_SEC = 3.0;

/**
 * Middle-class and rich civilians call the police with their phone when struck.
 */
export function shouldNpcCallPolice(wealthClass: WealthTier): boolean {
  return wealthClass === 'middle' || wealthClass === 'rich';
}

export const GAS_CLERK_ROBBERY_RANGE = 8.5;
export const GAS_CLERK_ROBBERY_COOLDOWN_SEC = 180;

export function isGasStationClerk(pedId: string): boolean {
  return pedId.startsWith('worker-gas-');
}

export function getGasClerkRegisterCash(clerkId: string): number {
  if (clerkId === 'worker-gas-west') return 240;
  if (clerkId === 'worker-gas-south') return 220;
  return 200;
}
