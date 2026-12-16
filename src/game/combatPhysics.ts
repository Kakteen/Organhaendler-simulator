import type { WeaponItem } from '../types/game';

export type PedestrianState =
  | 'walking'
  | 'ragdoll_recover'
  | 'getting_up'
  | 'ragdoll_ko'
  | 'knocked_out'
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
  body.angVelX = (4.2 + horizontalSpeed * 0.45) * spinSign;
  body.angVelY = (horizontalSpeed * 0.48 + 2.2) * (seed >= 0.35 ? 1 : -1);
  body.angVelZ = (3.4 + horizontalSpeed * 0.42) * -spinSign;

  body.staysDown = staysDown;
  body.recoverTimer = staysDown ? 0 : recoverDelay;
  body.getUpProgress = 0;
  body.state = staysDown ? 'ragdoll_ko' : 'ragdoll_recover';

  // Fling limbs immediately on impact
  const limbKick = Math.min(1.5, 0.45 + horizontalSpeed * 0.08);
  body.limbs.leftArmX = -limbKick * 1.1;
  body.limbs.leftArmZ = -0.85 * limbKick;
  body.limbs.rightArmX = limbKick * 0.85;
  body.limbs.rightArmZ = 0.9 * limbKick;
  body.limbs.leftLegX = limbKick * 0.75;
  body.limbs.leftLegZ = -0.35;
  body.limbs.rightLegX = -limbKick * 0.7;
  body.limbs.rightLegZ = 0.35;
  body.limbs.headX = -0.45 * spinSign;
  body.limbs.headZ = 0.32 * spinSign;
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
 * Applies a Van impact to a pedestrian.
 * Deals ZERO damage (`ped.hits` is never incremented), and launches them into ragdoll
 * proportional to the Van's speed.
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
  if (absSpeed < 1.1) return false;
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

  const pushX = tx * 0.72 + rx * 0.55;
  const pushZ = tz * 0.72 + rz * 0.55;

  // Faster van => proportionally faster & higher ragdoll flight
  const launchHoriz = 3.2 + absSpeed * 1.75;
  const launchVert = 2.4 + absSpeed * 0.52;
  const keepDown = ped.state === 'knocked_out' || ped.state === 'ragdoll_ko';

  // Zero damage: explicitly do NOT modify ped.hits
  launchRagdoll(ped, pushX, pushZ, launchHoriz, launchVert, keepDown, 2.2, seed);
  return true;
}

/**
 * Advances ragdoll physics or stand-up recovery by `dt` seconds.
 */
export function stepRagdollPhysics(
  ped: PedCombatTarget,
  dt: number,
  groundY: number,
  collidesAt: (x: number, z: number) => boolean,
): void {
  if (ped.state === 'ragdoll_recover' || ped.state === 'ragdoll_ko') {
    const gravity = 23.0;
    ped.vy -= gravity * dt;

    const nextX = ped.x + ped.vx * dt;
    if (!collidesAt(nextX, ped.z)) {
      ped.x = nextX;
    } else {
      ped.vx = -ped.vx * 0.42;
      ped.angVelY *= -0.7;
    }

    const nextZ = ped.z + ped.vz * dt;
    if (!collidesAt(ped.x, nextZ)) {
      ped.z = nextZ;
    } else {
      ped.vz = -ped.vz * 0.42;
      ped.angVelY *= -0.7;
    }

    ped.y += ped.vy * dt;
    ped.rotX += ped.angVelX * dt;
    ped.yaw += ped.angVelY * dt;
    ped.rotZ += ped.angVelZ * dt;

    const airborne = ped.y > groundY + 0.28;
    const targetFallX = -Math.PI * 0.48;
    if (airborne) {
      // Floppy limbs in mid-air reacting to velocity
      const airFlutter = Math.sin((ped.x + ped.z) * 1.4) * 0.45;
      ped.limbs.leftArmX += (airFlutter - 0.9 - ped.limbs.leftArmX) * Math.min(1, dt * 8);
      ped.limbs.rightArmX += (-airFlutter - 0.8 - ped.limbs.rightArmX) * Math.min(1, dt * 8);
      ped.limbs.leftLegX += (-airFlutter * 0.8 - ped.limbs.leftLegX) * Math.min(1, dt * 8);
      ped.limbs.rightLegX += (airFlutter * 0.8 - ped.limbs.rightLegX) * Math.min(1, dt * 8);
    }

    const floorRestingY = groundY + 0.25;
    if (ped.y <= floorRestingY) {
      ped.y = floorRestingY;
      if (ped.vy < -2.6) {
        ped.vy = -ped.vy * 0.34;
        ped.angVelX *= 0.55;
        ped.angVelZ *= 0.55;
      } else {
        ped.vy = 0;
      }

      // Ground friction & settling flat on the pavement
      const damp = Math.exp(-7.5 * dt);
      ped.vx *= damp;
      ped.vz *= damp;
      ped.angVelX *= damp;
      ped.angVelY *= damp;
      ped.angVelZ *= damp;

      const settleRate = Math.min(1, dt * 9);
      ped.rotX += (targetFallX - ped.rotX) * settleRate;
      ped.rotZ += (0 - ped.rotZ) * settleRate;

      // Splay limbs naturally on ground
      ped.limbs.leftArmX += (-0.35 - ped.limbs.leftArmX) * settleRate;
      ped.limbs.leftArmZ += (-0.75 - ped.limbs.leftArmZ) * settleRate;
      ped.limbs.rightArmX += (0.25 - ped.limbs.rightArmX) * settleRate;
      ped.limbs.rightArmZ += (0.8 - ped.limbs.rightArmZ) * settleRate;
      ped.limbs.leftLegX += (0.12 - ped.limbs.leftLegX) * settleRate;
      ped.limbs.leftLegZ += (-0.18 - ped.limbs.leftLegZ) * settleRate;
      ped.limbs.rightLegX += (-0.08 - ped.limbs.rightLegX) * settleRate;
      ped.limbs.rightLegZ += (0.22 - ped.limbs.rightLegZ) * settleRate;
      ped.limbs.headX += (0.18 - ped.limbs.headX) * settleRate;
      ped.limbs.headZ += (0.2 - ped.limbs.headZ) * settleRate;
    }

    const linearSpeed = Math.hypot(ped.vx, ped.vz);
    const settled = ped.y <= floorRestingY + 0.02 && ped.vy === 0 && linearSpeed < 0.35;

    if (settled) {
      ped.vx = 0;
      ped.vz = 0;
      ped.angVelX = 0;
      ped.angVelY = 0;
      ped.angVelZ = 0;
      ped.rotX = targetFallX;
      ped.rotZ = 0;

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
    }
  }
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
