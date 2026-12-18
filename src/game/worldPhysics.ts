import * as THREE from 'three';
import { AABB } from '../types/game';
import { buildSeveredLimbMesh, NpcStyle } from './character';
import {
  computeGunshotBloodProfile,
  LimbId,
  PedCombatTarget,
  SEVERED_LIMB_LIFETIME_SEC,
} from './combatPhysics';
import { TreeSpatialHash } from './forest';

export const VAN_WHEEL_OFFSETS = [
  { x: -1.08, z: 1.65 }, // 0: Front-Left
  { x: 1.08, z: 1.65 }, // 1: Front-Right
  { x: -1.08, z: -1.45 }, // 2: Rear-Left
  { x: 1.08, z: -1.45 }, // 3: Rear-Right
] as const;

export const CAR_WHEEL_OFFSETS = [
  { x: -1.0, z: 1.3 },
  { x: 1.0, z: 1.3 },
  { x: -1.0, z: -1.3 },
  { x: 1.0, z: -1.3 },
] as const;

export interface VehiclePhysicsState {
  vx: number;
  vz: number;
  angVelY: number;
  chassisY: number;
  chassisVelY: number;
  pitch: number;
  pitchVel: number;
  roll: number;
  rollVel: number;
  wheelLift: [number, number, number, number];
  wheelBloodTimer: [number, number, number, number];
  wheelBloodStepDist: [number, number, number, number];
}

export function createVehiclePhysicsState(): VehiclePhysicsState {
  return {
    vx: 0,
    vz: 0,
    angVelY: 0,
    chassisY: 0,
    chassisVelY: 0,
    pitch: 0,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    wheelLift: [0, 0, 0, 0],
    wheelBloodTimer: [0, 0, 0, 0],
    wheelBloodStepDist: [0, 0, 0, 0],
  };
}

/**
 * Steps realistic rigid-body + 4-wheel suspension physics for the Player's Black Van.
 */
export function stepVanDrivingPhysics(
  van: {
    x: number;
    z: number;
    yaw: number;
    speed: number;
    steerAngle: number;
  },
  phys: VehiclePhysicsState,
  moveX: number,
  moveY: number,
  isSprinting: boolean,
  isBraking: boolean,
  dt: number,
  isUnderground: boolean,
  groundHeightAt: (x: number, z: number, underground: boolean) => number,
  collidesAt: (vx: number, vz: number, vyaw: number) => boolean,
): { wallCrashIntensity: number } {
  const maxFwd = isSprinting ? 14.5 : 11.2;
  const maxRev = -5.2;

  const sinY = Math.sin(van.yaw);
  const cosY = Math.cos(van.yaw);
  const rightX = cosY;
  const rightZ = -sinY;

  // Decompose current world velocity into vehicle forward & lateral speeds
  let fwdSpeed = phys.vx * sinY + phys.vz * cosY;
  let latSpeed = phys.vx * rightX + phys.vz * rightZ;

  // Longitudinal engine / brake forces
  const prevFwd = fwdSpeed;
  if (isBraking) {
    fwdSpeed = THREE.MathUtils.damp(fwdSpeed, 0, 6.2, dt);
  } else if (Math.abs(moveY) > 0.05) {
    const accel = moveY > 0 ? (isSprinting ? 11.8 : 9.4) : 8.6;
    fwdSpeed = THREE.MathUtils.clamp(fwdSpeed + moveY * accel * dt, maxRev, maxFwd);
  } else {
    fwdSpeed = THREE.MathUtils.damp(fwdSpeed, 0, 2.1, dt);
  }

  // Lateral tire friction (less grip during handbrake or high speed turn -> realistic drift)
  const lateralGrip = isBraking ? 2.4 : 7.8;
  latSpeed = THREE.MathUtils.damp(latSpeed, 0, lateralGrip, dt);

  // Steering & yaw dynamics
  const targetSteer = -THREE.MathUtils.clamp(moveX, -1, 1) * 0.56;
  van.steerAngle = THREE.MathUtils.damp(van.steerAngle, targetSteer, 11, dt);

  const speedFactor = Math.min(1, Math.abs(fwdSpeed) / 1.9);
  const targetAngVel = (fwdSpeed / 2.85) * Math.sin(van.steerAngle) * speedFactor;
  phys.angVelY = THREE.MathUtils.damp(phys.angVelY, targetAngVel, 12, dt);
  const nextYaw = van.yaw + phys.angVelY * dt;

  // Reconstruct world velocity
  const nextSin = Math.sin(nextYaw);
  const nextCos = Math.cos(nextYaw);
  phys.vx = nextSin * fwdSpeed + nextCos * latSpeed;
  phys.vz = nextCos * fwdSpeed - nextSin * latSpeed;

  // Integrate with wall/building collision sliding & bounce impulse
  let wallCrashIntensity = 0;
  const candX = van.x + phys.vx * dt;
  if (!collidesAt(candX, van.z, nextYaw)) {
    van.x = candX;
  } else {
    const impact = Math.abs(phys.vx);
    if (impact > 2.2) {
      wallCrashIntensity = Math.max(wallCrashIntensity, Math.min(1, impact / 12));
      phys.pitchVel += (fwdSpeed >= 0 ? 1 : -1) * Math.min(1.8, impact * 0.18);
    }
    phys.vx = -phys.vx * 0.28;
  }

  const candZ = van.z + phys.vz * dt;
  if (!collidesAt(van.x, candZ, nextYaw)) {
    van.z = candZ;
  } else {
    const impact = Math.abs(phys.vz);
    if (impact > 2.2) {
      wallCrashIntensity = Math.max(wallCrashIntensity, Math.min(1, impact / 12));
      phys.pitchVel += (fwdSpeed >= 0 ? 1 : -1) * Math.min(1.8, impact * 0.18);
    }
    phys.vz = -phys.vz * 0.28;
  }

  if (!collidesAt(van.x, van.z, nextYaw)) {
    van.yaw = nextYaw;
  } else {
    phys.angVelY *= -0.35;
  }

  van.speed = phys.vx * Math.sin(van.yaw) + phys.vz * Math.cos(van.yaw);

  // --- 4-Wheel Ground Slope + Suspension Spring-Damper Physics ---
  const wheelY = VAN_WHEEL_OFFSETS.map((off, idx) => {
    const wx = van.x + off.x * Math.cos(van.yaw) + off.z * Math.sin(van.yaw);
    const wz = van.z - off.x * Math.sin(van.yaw) + off.z * Math.cos(van.yaw);
    return groundHeightAt(wx, wz, isUnderground) + phys.wheelLift[idx];
  });

  const avgGroundY = (wheelY[0] + wheelY[1] + wheelY[2] + wheelY[3]) * 0.25;
  const slopePitch = ((wheelY[2] + wheelY[3]) * 0.5 - (wheelY[0] + wheelY[1]) * 0.5) / 3.1;
  const slopeRoll = ((wheelY[0] + wheelY[2]) * 0.5 - (wheelY[1] + wheelY[3]) * 0.5) / 2.16;

  // Longitudinal acceleration dive/squat & lateral cornering body roll
  const longAccel = (fwdSpeed - prevFwd) / Math.max(dt, 0.008);
  const dynamicPitchTarget = slopePitch + THREE.MathUtils.clamp(-longAccel * 0.0085, -0.09, 0.09);
  const lateralG = fwdSpeed * phys.angVelY;
  const dynamicRollTarget = slopeRoll + THREE.MathUtils.clamp(lateralG * 0.016, -0.11, 0.11);

  // Spring-damper integration
  const suspK = 75;
  const suspDamp = 9.5;
  phys.chassisVelY += ((avgGroundY - phys.chassisY) * suspK - phys.chassisVelY * suspDamp) * dt;
  phys.chassisY += phys.chassisVelY * dt;

  const rotK = 68;
  const rotDamp = 8.8;
  phys.pitchVel += ((dynamicPitchTarget - phys.pitch) * rotK - phys.pitchVel * rotDamp) * dt;
  phys.pitch = THREE.MathUtils.clamp(phys.pitch + phys.pitchVel * dt, -0.32, 0.32);

  phys.rollVel += ((dynamicRollTarget - phys.roll) * rotK - phys.rollVel * rotDamp) * dt;
  phys.roll = THREE.MathUtils.clamp(phys.roll + phys.rollVel * dt, -0.32, 0.32);

  // Decay wheel lift offsets smoothly each frame
  for (let i = 0; i < 4; i++) {
    phys.wheelLift[i] = THREE.MathUtils.damp(phys.wheelLift[i], 0, 14, dt);
    if (phys.wheelBloodTimer[i] > 0) {
      phys.wheelBloodTimer[i] = Math.max(0, phys.wheelBloodTimer[i] - dt);
    }
  }

  return { wallCrashIntensity };
}

/**
 * Resolves 2D rigid-body impulse collision between Player Van and a Traffic/Parked Car.
 */
export function resolveVehicleCollision(
  van: { x: number; z: number; yaw: number; speed: number },
  vanPhys: VehiclePhysicsState,
  other: {
    x: number;
    z: number;
    yaw: number;
    vx: number;
    vz: number;
    angVelY: number;
    pitchVel: number;
    rollVel: number;
  },
  otherMass: number,
  isStaticParked: boolean,
): number {
  const dx = other.x - van.x;
  const dz = other.z - van.z;
  const dist = Math.hypot(dx, dz);
  const minDist = 2.48;
  if (dist >= minDist || dist < 0.001) return 0;

  const nx = dx / dist;
  const nz = dz / dist;
  const overlap = minDist - dist;

  // Separate bodies proportional to mass
  const vanMass = 2200;
  const invVan = 1 / vanMass;
  const invOther = isStaticParked ? 0.35 / otherMass : 1 / otherMass;
  const invSum = invVan + invOther;

  van.x -= nx * overlap * (invVan / invSum);
  van.z -= nz * overlap * (invVan / invSum);
  other.x += nx * overlap * (invOther / invSum);
  other.z += nz * overlap * (invOther / invSum);

  const relVx = other.vx - vanPhys.vx;
  const relVz = other.vz - vanPhys.vz;
  const relNormalSpeed = relVx * nx + relVz * nz;
  if (relNormalSpeed > 0) return 0;

  const restitution = 0.42;
  const j = (-(1 + restitution) * relNormalSpeed) / invSum;

  vanPhys.vx -= j * invVan * nx;
  vanPhys.vz -= j * invVan * nz;
  other.vx += j * invOther * nx;
  other.vz += j * invOther * nz;

  // Add realistic yaw spin based on off-center hit
  const vanFwdX = Math.sin(van.yaw);
  const vanFwdZ = Math.cos(van.yaw);
  const crossSpin = vanFwdX * nz - vanFwdZ * nx;
  const impactSpeed = Math.abs(relNormalSpeed);
  other.angVelY += crossSpin * impactSpeed * (isStaticParked ? 0.16 : 0.45);
  vanPhys.angVelY -= crossSpin * impactSpeed * 0.12;

  // Suspension pitch/roll jolt on both vehicles
  const jolt = Math.min(1.4, impactSpeed * 0.16);
  vanPhys.pitchVel += jolt;
  vanPhys.rollVel += crossSpin * jolt;
  other.pitchVel -= jolt * 1.1;
  other.rollVel -= crossSpin * jolt * 1.2;

  van.speed = vanPhys.vx * vanFwdX + vanPhys.vz * vanFwdZ;
  return Math.min(1, impactSpeed / 10.5);
}

// ============================================================================
// SMALL DYNAMIC OBJECTS (TRASH CANS, CONES, CRATES, BARRELS, HYDRANTS, ETC.)
// ============================================================================

export type DynamicPropKind =
  | 'trash_can'
  | 'cone'
  | 'crate'
  | 'barrel'
  | 'hydrant'
  | 'box'
  | 'patio_table';

export interface DynamicProp {
  id: string;
  kind: DynamicPropKind;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  yaw: number;
  rotZ: number;
  angVelX: number;
  angVelY: number;
  angVelZ: number;
  radius: number;
  halfHeight: number;
  mass: number;
  restitution: number;
  sleeping: boolean;
  hitCooldown: number;
}

export interface PropPlacement {
  kind: DynamicPropKind;
  x: number;
  z: number;
  yaw?: number;
}

export function buildDynamicPropMesh(kind: DynamicPropKind): {
  mesh: THREE.Group;
  radius: number;
  halfHeight: number;
  mass: number;
  restitution: number;
} {
  const g = new THREE.Group();

  if (kind === 'cone') {
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.48 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), baseMat);
    base.position.y = 0.03;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 10), orangeMat);
    cone.position.y = 0.38;
    cone.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.16, 10), stripeMat);
    stripe.position.y = 0.42;
    g.add(base, cone, stripe);
    return { mesh: g, radius: 0.28, halfHeight: 0.36, mass: 4.5, restitution: 0.45 };
  }

  if (kind === 'trash_can') {
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.44,
      metalness: 0.65,
    });
    const lidMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.72,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.82, 10), metalMat);
    body.position.y = 0.41;
    body.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10), lidMat);
    rim.position.y = 0.83;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.29, 0.1, 10), lidMat);
    lid.position.y = 0.9;
    g.add(body, rim, lid);
    return { mesh: g, radius: 0.32, halfHeight: 0.46, mass: 14, restitution: 0.32 };
  }

  if (kind === 'barrel') {
    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.45,
      metalness: 0.28,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.5,
      metalness: 0.6,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.98, 12), barrelMat);
    body.position.y = 0.49;
    body.castShadow = true;
    const bandTop = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.07, 12), bandMat);
    bandTop.position.y = 0.78;
    const bandBot = bandTop.clone();
    bandBot.position.y = 0.22;
    g.add(body, bandTop, bandBot);
    return { mesh: g, radius: 0.38, halfHeight: 0.49, mass: 22, restitution: 0.35 };
  }

  if (kind === 'hydrant') {
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.36,
      metalness: 0.45,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.8,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 10), redMat);
    base.position.y = 0.07;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.58, 10), redMat);
    shaft.position.y = 0.42;
    shaft.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), capMat);
    dome.position.y = 0.74;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), capMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.y = 0.56;
    g.add(base, shaft, dome, nozzle);
    return { mesh: g, radius: 0.25, halfHeight: 0.42, mass: 28, restitution: 0.28 };
  }

  if (kind === 'box') {
    const cardMat = new THREE.MeshStandardMaterial({ color: 0xb48a5a, roughness: 0.88 });
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.56), cardMat);
    box.position.y = 0.26;
    box.castShadow = true;
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.63, 0.05, 0.12), tapeMat);
    tape.position.y = 0.51;
    g.add(box, tape);
    return { mesh: g, radius: 0.34, halfHeight: 0.26, mass: 6.5, restitution: 0.25 };
  }

  if (kind === 'patio_table') {
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.55 });
    const tblMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const umbMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.0, 8), darkMat);
    pole.position.y = 1.0;
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.09, 10), tblMat);
    tbl.position.y = 0.74;
    tbl.castShadow = true;
    const umb = new THREE.Mesh(new THREE.ConeGeometry(1.08, 0.56, 8), umbMat);
    umb.position.y = 2.05;
    umb.castShadow = true;
    g.add(pole, tbl, umb);
    return { mesh: g, radius: 0.68, halfHeight: 0.74, mass: 18, restitution: 0.28 };
  }

  // Default: wooden harbor/fish crate
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x926033, roughness: 0.84 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.88 });
  const crateBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.86), woodMat);
  crateBody.position.y = 0.36;
  crateBody.castShadow = true;
  const slat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.9), trimMat);
  slat.position.y = 0.64;
  g.add(crateBody, slat);
  return { mesh: g, radius: 0.46, halfHeight: 0.36, mass: 16, restitution: 0.25 };
}

export function createDefaultOakbridgeProps(): PropPlacement[] {
  return [
    // Stadtmitte sidewalks & alleys
    { kind: 'trash_can', x: -18.5, z: -20.8 },
    { kind: 'trash_can', x: 8.5, z: -20.8 },
    { kind: 'trash_can', x: -18.5, z: 16.5 },
    { kind: 'trash_can', x: 8.5, z: 16.5 },
    { kind: 'hydrant', x: -21.2, z: -23.5 },
    { kind: 'hydrant', x: 27.2, z: -23.5 },
    { kind: 'hydrant', x: 27.2, z: 19.2 },
    { kind: 'cone', x: -22.2, z: -6.5 },
    { kind: 'cone', x: -22.2, z: -4.2 },
    { kind: 'patio_table', x: -11.0, z: 15.8 },
    { kind: 'patio_table', x: -14.2, z: 15.8 },
    { kind: 'box', x: 23.0, z: 14.0 },
    { kind: 'box', x: 23.8, z: 14.8 },

    // Bridges & roundabouts safety cones
    { kind: 'cone', x: 47.2, z: -32.2 },
    { kind: 'cone', x: 47.2, z: -23.8 },
    { kind: 'cone', x: 47.2, z: 19.8 },
    { kind: 'cone', x: 47.2, z: 28.2 },
    { kind: 'cone', x: -51.5, z: 42.5 },
    { kind: 'cone', x: -60.5, z: 42.5 },

    // West-Tankstelle & Klinik
    { kind: 'trash_can', x: -69.5, z: 5.5 },
    { kind: 'trash_can', x: -69.5, z: 15.5 },
    { kind: 'cone', x: -63.0, z: 16.5 },
    { kind: 'cone', x: -63.0, z: 18.2 },
    { kind: 'hydrant', x: -60.5, z: -18.0 },
    { kind: 'box', x: -75.0, z: -6.0 },

    // Motel & North Ave
    { kind: 'trash_can', x: 4.5, z: -101.0 },
    { kind: 'trash_can', x: 19.5, z: -101.0 },
    { kind: 'cone', x: -2.0, z: -99.5 },
    { kind: 'cone', x: 26.0, z: -99.5 },
    { kind: 'hydrant', x: -30.5, z: -91.5 },
    { kind: 'box', x: 25.5, z: -108.0 },

    // Süd-Halbinsel (Süd-Tankstelle & Café am Fluss)
    { kind: 'patio_table', x: 14.0, z: 79.4 },
    { kind: 'patio_table', x: 10.6, z: 79.4 },
    { kind: 'trash_can', x: -16.8, z: 78.2 },
    { kind: 'trash_can', x: -31.2, z: 78.2 },
    { kind: 'cone', x: -14.5, z: 75.8 },
    { kind: 'hydrant', x: -50.8, z: 75.8 },

    // Osthafen (Fisch Laden, Werkstatt, Pier & Container Yard)
    { kind: 'crate', x: 94.2, z: 7.2 },
    { kind: 'crate', x: 94.2, z: 14.2 },
    { kind: 'crate', x: 95.3, z: 8.4 },
    { kind: 'barrel', x: 93.2, z: -34.8 },
    { kind: 'barrel', x: 94.4, z: -34.5 },
    { kind: 'barrel', x: 110.5, z: -34.5 },
    { kind: 'cone', x: 94.0, z: 50.8 },
    { kind: 'cone', x: 94.0, z: 57.2 },
    { kind: 'crate', x: 124.8, z: 17.5 },
    { kind: 'barrel', x: 125.2, z: 26.5 },
    { kind: 'box', x: 96.5, z: 16.5 },

    // West-Waldstück Clearing
    { kind: 'crate', x: -129.8, z: 82.2 },
    { kind: 'barrel', x: -130.8, z: 83.2 },
    { kind: 'box', x: -128.5, z: 83.5 },
  ];
}

export function stepDynamicProps(
  props: DynamicProp[],
  dt: number,
  groundHeightAt: (x: number, z: number, underground: boolean) => number,
  surfaceColliders: AABB[],
  treeHash: TreeSpatialHash,
  van: { x: number; z: number; yaw: number; speed: number },
  vanPhys: VehiclePhysicsState,
  trafficCars: { x: number; z: number; yaw: number; currentSpeed: number }[],
  player: { x: number; y: number; z: number; vx: number; vz: number; inVehicle: boolean; isUnderground: boolean },
  peds: PedCombatTarget[],
  onPropImpact?: (light: boolean) => void,
): void {
  if (player.isUnderground) return;

  const vanSin = Math.sin(van.yaw);
  const vanCos = Math.cos(van.yaw);

  const staticCollide = (px: number, pz: number, r: number): boolean => {
    if (px < -260 || px > 260 || pz < -260 || pz > 260) return true;
    for (let i = 0; i < surfaceColliders.length; i++) {
      const c = surfaceColliders[i];
      if (c.maxY < 0.7) continue;
      if (px + r > c.minX && px - r < c.maxX && pz + r > c.minZ && pz - r < c.maxZ) {
        return true;
      }
    }
    return treeHash.collides(px, pz, r);
  };

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);

    // 1. Check Van vs Prop collision
    const vdx = p.x - van.x;
    const vdz = p.z - van.z;
    if (Math.abs(vdx) < 3.6 && Math.abs(vdz) < 3.6) {
      const lx = vdx * vanCos - vdz * vanSin;
      const lz = vdx * vanSin + vdz * vanCos;
      if (Math.abs(lx) < 1.28 + p.radius && Math.abs(lz) < 2.55 + p.radius) {
        const vanSpd = Math.hypot(vanPhys.vx, vanPhys.vz);
        if (vanSpd > 0.45 || Math.abs(van.speed) > 0.45) {
          p.sleeping = false;
          const outLen = Math.hypot(vdx, vdz) || 1;
          const pushX = vanPhys.vx * 1.15 + (vdx / outLen) * (2.5 + vanSpd * 0.45);
          const pushZ = vanPhys.vz * 1.15 + (vdz / outLen) * (2.5 + vanSpd * 0.45);
          p.vx = pushX * (14 / Math.max(8, p.mass));
          p.vz = pushZ * (14 / Math.max(8, p.mass));
          p.vy = Math.max(p.vy, 1.8 + Math.min(5.2, vanSpd * 0.48));
          p.angVelX += (Math.random() - 0.5) * 14 + vanSpd * 0.9;
          p.angVelZ += (Math.random() - 0.5) * 14;
          p.angVelY += (lx >= 0 ? -1 : 1) * 8;
          // Suspension feedback bump on Van
          vanPhys.chassisVelY += Math.min(0.65, p.mass * 0.025);
          vanPhys.rollVel += (lx >= 0 ? 1 : -1) * 0.14;
          if (p.hitCooldown <= 0) {
            p.hitCooldown = 0.25;
            onPropImpact?.(p.mass < 12);
          }
        }
      }
    }

    // 2. Check Traffic Cars vs Prop
    for (let ci = 0; ci < trafficCars.length; ci++) {
      const car = trafficCars[ci];
      const cdx = p.x - car.x;
      const cdz = p.z - car.z;
      if (Math.abs(cdx) > 3.2 || Math.abs(cdz) > 3.2) continue;
      if (Math.hypot(cdx, cdz) < 1.85 + p.radius && car.currentSpeed > 0.5) {
        p.sleeping = false;
        const cLen = Math.hypot(cdx, cdz) || 1;
        p.vx = Math.sin(car.yaw) * car.currentSpeed * 1.2 + (cdx / cLen) * 3.0;
        p.vz = Math.cos(car.yaw) * car.currentSpeed * 1.2 + (cdz / cLen) * 3.0;
        p.vy = Math.max(p.vy, 2.2 + car.currentSpeed * 0.35);
        p.angVelX += (Math.random() - 0.5) * 12;
        p.angVelZ += (Math.random() - 0.5) * 12;
      }
    }

    // 3. Check Player on foot vs Prop
    if (!player.inVehicle) {
      const pdx = p.x - player.x;
      const pdz = p.z - player.z;
      const dist = Math.hypot(pdx, pdz);
      const minD = 0.42 + p.radius;
      if (dist < minD && dist > 0.001 && Math.abs(p.y - player.y) < 1.5) {
        p.sleeping = false;
        const nx = pdx / dist;
        const nz = pdz / dist;
        const push = (minD - dist) * 16;
        p.vx += nx * push * (10 / Math.max(6, p.mass)) + player.vx * 0.45;
        p.vz += nz * push * (10 / Math.max(6, p.mass)) + player.vz * 0.45;
        p.vy = Math.max(p.vy, 0.9);
        p.angVelX += nz * 3.2;
        p.angVelZ -= nx * 3.2;
        if (p.hitCooldown <= 0 && Math.hypot(player.vx, player.vz) > 1.5) {
          p.hitCooldown = 0.35;
          onPropImpact?.(true);
        }
      }
    }

    // 4. Check Ragdolling NPCs vs Prop
    for (let pi = 0; pi < peds.length; pi++) {
      const ped = peds[pi];
      if (ped.state !== 'ragdoll_recover' && ped.state !== 'ragdoll_ko') continue;
      const ndx = p.x - ped.x;
      const ndz = p.z - ped.z;
      const d = Math.hypot(ndx, ndz);
      if (d < 0.55 + p.radius && d > 0.001) {
        const pedSpd = Math.hypot(ped.vx, ped.vz);
        if (pedSpd > 1.2) {
          p.sleeping = false;
          p.vx += ped.vx * 0.65 + (ndx / d) * 2.0;
          p.vz += ped.vz * 0.65 + (ndz / d) * 2.0;
          p.vy = Math.max(p.vy, 1.5);
          p.angVelX += (Math.random() - 0.5) * 9;
          p.angVelZ += (Math.random() - 0.5) * 9;
        }
      }
    }

    if (p.sleeping) continue;

    // Integrate 3D rigid body motion
    p.vy -= 22.0 * dt;
    const candX = p.x + p.vx * dt;
    if (!staticCollide(candX, p.z, p.radius)) {
      p.x = candX;
    } else {
      p.vx = -p.vx * 0.45;
      p.angVelZ *= -0.6;
    }

    const candZ = p.z + p.vz * dt;
    if (!staticCollide(p.x, candZ, p.radius)) {
      p.z = candZ;
    } else {
      p.vz = -p.vz * 0.45;
      p.angVelX *= -0.6;
    }

    p.y += p.vy * dt;
    p.rotX += p.angVelX * dt;
    p.yaw += p.angVelY * dt;
    p.rotZ += p.angVelZ * dt;

    const gY = groundHeightAt(p.x, p.z, false);
    // Approximate resting height when tilted vs upright
    const tiltFactor = Math.min(1, Math.hypot(Math.sin(p.rotX), Math.sin(p.rotZ)));
    const restOffset = tiltFactor * p.radius * 0.65;
    const floorY = gY + restOffset;

    if (p.y <= floorY) {
      p.y = floorY;
      if (p.vy < -2.2) {
        p.vy = -p.vy * p.restitution;
        p.angVelX *= 0.68;
        p.angVelZ *= 0.68;
      } else {
        p.vy = 0;
      }
      const damp = Math.exp(-6.5 * dt);
      p.vx *= damp;
      p.vz *= damp;
      p.angVelX *= damp;
      p.angVelY *= damp;
      p.angVelZ *= damp;

      // Snap tilt gently toward either upright (0) or fallen-on-side (+/- PI/2)
      const snapTarget = (angle: number) => {
        const mod = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (mod < Math.PI * 0.28 || mod > Math.PI * 1.72) return 0;
        if (mod < Math.PI) return Math.PI * 0.5;
        return -Math.PI * 0.5;
      };
      const tx = snapTarget(p.rotX);
      const tz = snapTarget(p.rotZ);
      p.rotX += (tx - p.rotX) * Math.min(1, dt * 7);
      p.rotZ += (tz - p.rotZ) * Math.min(1, dt * 7);
    }

    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.rotation.set(p.rotX, p.yaw, p.rotZ);

    const linSpd = Math.hypot(p.vx, p.vz);
    const angSpd = Math.abs(p.angVelX) + Math.abs(p.angVelY) + Math.abs(p.angVelZ);
    if (p.y <= floorY + 0.02 && p.vy === 0 && linSpd < 0.08 && angSpd < 0.12) {
      p.vx = 0;
      p.vz = 0;
      p.angVelX = 0;
      p.angVelY = 0;
      p.angVelZ = 0;
      p.sleeping = true;
    }
  }
}

// ============================================================================
// GORE SYSTEM: SEVERED LIMBS, BLOOD SPRAY PARTICLES, BLOOD POOLS & TIRE TRACKS
// ============================================================================

interface SeveredLimbBody {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  yaw: number;
  rotZ: number;
  angVelX: number;
  angVelY: number;
  angVelZ: number;
  life: number;
  settled: boolean;
}

interface BloodDroplet {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  life: number;
  maxLife: number;
  grounded: boolean;
}

interface BloodMistPuff {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
  life: number;
  maxLife: number;
}

interface BloodSplatterDecal {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scaleX: number;
  scaleZ: number;
  life: number;
}

interface GroundDecal {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  targetScale: number;
}

export interface BulletCasingParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  yaw: number;
  rotZ: number;
  angVelX: number;
  angVelY: number;
  angVelZ: number;
  life: number;
  grounded: boolean;
}

export class GoreSystem {
  private group = new THREE.Group();
  private casings: BulletCasingParticle[] = [];
  private casingGeo: THREE.BufferGeometry;
  private casingMat: THREE.MeshStandardMaterial;
  private casingInst: THREE.InstancedMesh;
  private limbs: SeveredLimbBody[] = [];
  private droplets: BloodDroplet[] = [];
  private dropletGeo: THREE.BufferGeometry;
  private dropletMat: THREE.MeshStandardMaterial;
  private dropletInst: THREE.InstancedMesh;
  private mistPuffs: BloodMistPuff[] = [];
  private mistGeo: THREE.BufferGeometry;
  private mistMat: THREE.MeshBasicMaterial;
  private mistInst: THREE.InstancedMesh;
  private splatters: BloodSplatterDecal[] = [];
  private splatterGeo: THREE.BufferGeometry;
  private splatterMat: THREE.MeshStandardMaterial;
  private splatterInst: THREE.InstancedMesh;
  private splatterCursor = 0;
  private bloodPools: GroundDecal[] = [];
  private tireMarks: GroundDecal[] = [];
  private dummy = new THREE.Object3D();
  private poolGeo = new THREE.CircleGeometry(0.45, 14);
  private poolMat = new THREE.MeshStandardMaterial({
    color: 0x6b0b0f,
    roughness: 0.12,
    metalness: 0.12,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  private treadGeo = new THREE.PlaneGeometry(0.32, 0.72);
  private treadMat = new THREE.MeshBasicMaterial({
    color: 0x5c0a0d,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  constructor(parent: THREE.Group) {
    parent.add(this.group);

    this.dropletGeo = new THREE.SphereGeometry(0.072, 6, 5);
    this.dropletMat = new THREE.MeshStandardMaterial({
      color: 0x9f1218,
      emissive: 0x3b0406,
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.08,
    });
    const maxDrops = 360;
    this.dropletInst = new THREE.InstancedMesh(this.dropletGeo, this.dropletMat, maxDrops);
    this.dropletInst.frustumCulled = false;
    this.dropletInst.count = 0;
    for (let i = 0; i < maxDrops; i++) {
      this.droplets.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 1,
        life: 0,
        maxLife: 1.6,
        grounded: false,
      });
    }

    this.mistGeo = new THREE.SphereGeometry(0.22, 7, 6);
    this.mistMat = new THREE.MeshBasicMaterial({
      color: 0xb91c1c,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    const maxMist = 48;
    this.mistInst = new THREE.InstancedMesh(this.mistGeo, this.mistMat, maxMist);
    this.mistInst.frustumCulled = false;
    this.mistInst.count = 0;
    for (let i = 0; i < maxMist; i++) {
      this.mistPuffs.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        startScale: 0.5,
        endScale: 2.2,
        life: 0,
        maxLife: 0.36,
      });
    }

    this.splatterGeo = new THREE.CircleGeometry(0.32, 9);
    this.splatterGeo.rotateX(-Math.PI / 2);
    this.splatterMat = new THREE.MeshStandardMaterial({
      color: 0x700a0e,
      roughness: 0.14,
      metalness: 0.1,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const maxSplatters = 160;
    this.splatterInst = new THREE.InstancedMesh(this.splatterGeo, this.splatterMat, maxSplatters);
    this.splatterInst.frustumCulled = false;
    this.splatterInst.count = 0;
    for (let i = 0; i < maxSplatters; i++) {
      this.splatters.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        yaw: 0,
        scaleX: 1,
        scaleZ: 1,
        life: 0,
      });
    }

    this.casingGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.046, 8);
    this.casingMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.95,
      roughness: 0.22,
    });
    const maxCasings = 32;
    this.casingInst = new THREE.InstancedMesh(this.casingGeo, this.casingMat, maxCasings);
    this.casingInst.frustumCulled = false;
    this.casingInst.count = 0;
    for (let i = 0; i < maxCasings; i++) {
      this.casings.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        yaw: 0,
        rotZ: 0,
        angVelX: 0,
        angVelY: 0,
        angVelZ: 0,
        life: 0,
        grounded: false,
      });
    }

    this.group.add(this.dropletInst, this.mistInst, this.splatterInst, this.casingInst);
  }

  spawnSeveredLimb(
    style: NpcStyle | undefined,
    limbId: LimbId,
    anisotropy: number,
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    wheelSpeed: number,
  ) {
    if (this.limbs.length >= 80) {
      const oldest = this.limbs.shift();
      if (oldest) this.group.remove(oldest.mesh);
    }

    const mesh = buildSeveredLimbMesh(style, limbId, anisotropy);
    mesh.position.set(x, y, z);
    this.group.add(mesh);

    const absSpd = Math.abs(wheelSpeed);
    const horiz = 2.6 + absSpd * 0.65 + Math.random() * 2.4;
    const jitterX = (Math.random() - 0.5) * 0.65;
    const jitterZ = (Math.random() - 0.5) * 0.65;

    this.limbs.push({
      mesh,
      x,
      y: Math.max(y, 0.22),
      z,
      vx: (dirX + jitterX) * horiz,
      vy: 2.8 + Math.min(4.5, absSpd * 0.42) + Math.random() * 1.5,
      vz: (dirZ + jitterZ) * horiz,
      rotX: Math.random() * Math.PI,
      yaw: Math.random() * Math.PI * 2,
      rotZ: Math.random() * Math.PI,
      angVelX: (Math.random() - 0.5) * 18,
      angVelY: (Math.random() - 0.5) * 14,
      angVelZ: (Math.random() - 0.5) * 18,
      life: SEVERED_LIMB_LIFETIME_SEC,
      settled: false,
    });
  }

  spawnBloodBurst(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    speed: number,
    count = 24,
    upwardBoost = 2.4,
    directionalBias = 0.72,
  ) {
    let spawned = 0;
    const len = Math.hypot(dirX, dirZ);
    const nx = len > 0.001 ? dirX / len : 0;
    const nz = len > 0.001 ? dirZ / len : 1;
    const baseSpd = 2.4 + Math.min(11, Math.abs(speed) * 0.78);
    for (let i = 0; i < this.droplets.length && spawned < count; i++) {
      const d = this.droplets[i];
      if (d.active) continue;
      d.active = true;
      d.grounded = false;
      d.x = x + (Math.random() - 0.5) * 0.26;
      d.y = y + (Math.random() - 0.35) * 0.26;
      d.z = z + (Math.random() - 0.5) * 0.26;
      const isBackSplash = Math.random() > directionalBias;
      const dirSign = isBackSplash ? -0.45 : 1.0;
      const spread = isBackSplash ? 4.4 : 3.2;
      d.vx = nx * baseSpd * dirSign * (0.55 + Math.random() * 0.85) + (Math.random() - 0.5) * spread;
      d.vy = upwardBoost * (0.45 + Math.random() * 0.95) + Math.random() * 2.1;
      d.vz = nz * baseSpd * dirSign * (0.55 + Math.random() * 0.85) + (Math.random() - 0.5) * spread;
      d.scale = 0.78 + Math.random() * 1.35;
      d.maxLife = 1.65 + Math.random() * 0.95;
      d.life = d.maxLife;
      spawned++;
    }
  }

  spawnBloodMist(x: number, y: number, z: number, dirX: number, dirZ: number, count = 8, spreadSpeed = 3.6) {
    let spawned = 0;
    const len = Math.hypot(dirX, dirZ);
    const nx = len > 0.001 ? dirX / len : 0;
    const nz = len > 0.001 ? dirZ / len : 1;
    for (let i = 0; i < this.mistPuffs.length && spawned < count; i++) {
      const m = this.mistPuffs[i];
      if (m.active) continue;
      m.active = true;
      m.x = x + (Math.random() - 0.5) * 0.2;
      m.y = y + (Math.random() - 0.4) * 0.22;
      m.z = z + (Math.random() - 0.5) * 0.2;
      const cone = 0.45 + Math.random() * 0.9;
      m.vx = nx * spreadSpeed * cone + (Math.random() - 0.5) * 2.8;
      m.vy = 0.6 + Math.random() * 2.2;
      m.vz = nz * spreadSpeed * cone + (Math.random() - 0.5) * 2.8;
      m.startScale = 0.55 + Math.random() * 0.45;
      m.endScale = 2.0 + Math.random() * 1.35;
      m.maxLife = 0.34 + Math.random() * 0.16;
      m.life = m.maxLife;
      spawned++;
    }
  }

  spawnGroundSplatter(x: number, y: number, z: number, yaw: number, scaleX = 1.0, scaleZ = 1.4) {
    const idx = this.splatterCursor % this.splatters.length;
    this.splatterCursor = (this.splatterCursor + 1) % this.splatters.length;
    const s = this.splatters[idx];
    s.active = true;
    s.x = x;
    s.y = y + 0.086;
    s.z = z;
    s.yaw = yaw;
    s.scaleX = scaleX;
    s.scaleZ = scaleZ;
    s.life = SEVERED_LIMB_LIFETIME_SEC;
  }

  spawnBulletCasing(x: number, y: number, z: number, rightX: number, rightZ: number) {
    for (let i = 0; i < this.casings.length; i++) {
      const c = this.casings[i];
      if (c.active) continue;
      c.active = true;
      c.grounded = false;
      c.x = x;
      c.y = y;
      c.z = z;
      const speed = 2.5 + Math.random() * 0.9;
      c.vx = rightX * speed + (Math.random() - 0.5) * 0.5;
      c.vy = 2.4 + Math.random() * 1.1;
      c.vz = rightZ * speed + (Math.random() - 0.5) * 0.5;
      c.rotX = Math.random() * Math.PI;
      c.yaw = Math.random() * Math.PI * 2;
      c.rotZ = Math.random() * Math.PI;
      c.angVelX = (Math.random() - 0.5) * 36;
      c.angVelY = (Math.random() - 0.5) * 28;
      c.angVelZ = (Math.random() - 0.5) * 36;
      c.life = 14.0;
      break;
    }
  }

  spawnGunshotBlood(
    x: number,
    woundY: number,
    z: number,
    dirX: number,
    dirZ: number,
    isHeadshot: boolean,
    knockedOut: boolean,
    weaponId: string | null | undefined,
    groundHeightAt: (gx: number, gz: number, underground: boolean) => number,
  ) {
    const profile = computeGunshotBloodProfile(isHeadshot, knockedOut, weaponId);
    const len = Math.hypot(dirX, dirZ);
    const nx = len > 0.001 ? dirX / len : 0;
    const nz = len > 0.001 ? dirZ / len : 1;
    const perpX = -nz;
    const perpZ = nx;
    const shotYaw = Math.atan2(nx, nz);

    // 1. Immediate crimson blood mist cloud at entry & exit wound
    this.spawnBloodMist(x, woundY, z, nx, nz, profile.mistPuffs, isHeadshot ? 4.8 : 3.6);

    // 2. High-velocity arterial exit-wound fountain + entry spray
    this.spawnBloodBurst(
      x + nx * 0.18,
      woundY,
      z + nz * 0.18,
      nx,
      nz,
      profile.spraySpeed,
      profile.droplets,
      profile.upwardBoost,
      0.78,
    );

    // 3. Expanding dark-crimson blood puddle beneath target
    const baseGroundY = groundHeightAt(x, z, false);
    this.spawnBloodPool(x + nx * 0.25, baseGroundY, z + nz * 0.25, profile.poolScale);
    if (isHeadshot || knockedOut) {
      this.spawnBloodPool(x + nx * 1.15, groundHeightAt(x + nx * 1.15, z + nz * 1.15, false), z + nz * 1.15, profile.poolScale * 0.85);
    }

    // 4. Directional arterial splatter trail sprayed along exit bullet path behind target
    for (let i = 0; i < profile.groundSplatters; i++) {
      const dist = 0.4 + Math.random() * (isHeadshot ? 4.8 : 3.6);
      const lat = (Math.random() - 0.5) * (0.45 + dist * 0.42);
      const sx = x + nx * dist + perpX * lat;
      const sz = z + nz * dist + perpZ * lat;
      const sy = groundHeightAt(sx, sz, false);
      const wScale = 0.55 + Math.random() * 0.9;
      const lScale = 1.2 + Math.random() * 1.85;
      this.spawnGroundSplatter(sx, sy, sz, shotYaw + (Math.random() - 0.5) * 0.55, wScale, lScale);
    }
  }

  spawnBloodPool(x: number, y: number, z: number, scale = 1.0) {
    if (this.bloodPools.length >= 84) {
      const oldest = this.bloodPools.shift();
      if (oldest) this.group.remove(oldest.mesh);
    }
    const mesh = new THREE.Mesh(this.poolGeo, this.poolMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(x, y + 0.095, z);
    mesh.renderOrder = 2;
    mesh.scale.setScalar(0.32);
    this.group.add(mesh);
    this.bloodPools.push({
      mesh,
      life: SEVERED_LIMB_LIFETIME_SEC,
      maxLife: SEVERED_LIMB_LIFETIME_SEC,
      targetScale: scale * (0.9 + Math.random() * 0.55),
    });
  }

  spawnTireBloodMark(x: number, y: number, z: number, yaw: number) {
    if (this.tireMarks.length >= 90) {
      const oldest = this.tireMarks.shift();
      if (oldest) this.group.remove(oldest.mesh);
    }
    const mesh = new THREE.Mesh(this.treadGeo, this.treadMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -yaw;
    mesh.position.set(x, y + 0.1, z);
    mesh.renderOrder = 2;
    this.group.add(mesh);
    this.tireMarks.push({
      mesh,
      life: 16,
      maxLife: 16,
      targetScale: 1,
    });
  }

  update(
    dt: number,
    groundHeightAt: (x: number, z: number, underground: boolean) => number,
    collidesAt: (x: number, z: number) => boolean,
  ) {
    // Update severed limbs
    for (let i = this.limbs.length - 1; i >= 0; i--) {
      const l = this.limbs[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.group.remove(l.mesh);
        this.limbs.splice(i, 1);
        continue;
      }

      if (!l.settled) {
        l.vy -= 9.81 * dt;
        const nx = l.x + l.vx * dt;
        if (!collidesAt(nx, l.z)) l.x = nx;
        else l.vx = -l.vx * 0.45;

        const nz = l.z + l.vz * dt;
        if (!collidesAt(l.x, nz)) l.z = nz;
        else l.vz = -l.vz * 0.45;

        l.y += l.vy * dt;
        l.rotX += l.angVelX * dt;
        l.yaw += l.angVelY * dt;
        l.rotZ += l.angVelZ * dt;

        const floorY = groundHeightAt(l.x, l.z, false) + 0.14;
        if (l.y <= floorY) {
          l.y = floorY;
          if (l.vy < -2.2) {
            l.vy = -l.vy * 0.32;
            if (Math.random() < 0.55) {
              this.spawnBloodPool(l.x, groundHeightAt(l.x, l.z, false), l.z, 0.55);
            }
          } else {
            l.vy = 0;
          }
          const damp = Math.exp(-7.0 * dt);
          l.vx *= damp;
          l.vz *= damp;
          l.angVelX *= damp;
          l.angVelY *= damp;
          l.angVelZ *= damp;

          if (Math.hypot(l.vx, l.vz) < 0.15 && l.vy === 0) {
            l.settled = true;
            this.spawnBloodPool(l.x, groundHeightAt(l.x, l.z, false), l.z, 0.72);
          }
        }
        l.mesh.position.set(l.x, l.y, l.z);
        l.mesh.rotation.set(l.rotX, l.yaw, l.rotZ);
      }
    }

    // Update flying stretched blood droplets + ground splat flattening
    let activeDropCount = 0;
    for (let i = 0; i < this.droplets.length; i++) {
      const d = this.droplets[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        continue;
      }
      if (!d.grounded) {
        d.vy -= 12.2 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        const gY = groundHeightAt(d.x, d.z, false) + 0.084;
        if (d.y <= gY) {
          d.y = gY;
          d.vx = 0;
          d.vy = 0;
          d.vz = 0;
          d.grounded = true;
        }
      }
      this.dummy.position.set(d.x, d.y, d.z);
      const fade = Math.min(1, d.life * 2.2);
      if (d.grounded) {
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(d.scale * 1.55 * fade, 0.18 * fade, d.scale * 1.55 * fade);
      } else {
        const spd = Math.hypot(d.vx, d.vy, d.vz);
        this.dummy.lookAt(d.x + d.vx, d.y + d.vy, d.z + d.vz);
        this.dummy.scale.set(
          d.scale * 0.78 * fade,
          d.scale * 0.78 * fade,
          d.scale * (1.1 + Math.min(2.6, spd * 0.18)) * fade,
        );
      }
      this.dummy.updateMatrix();
      this.dropletInst.setMatrixAt(activeDropCount++, this.dummy.matrix);
    }
    this.dropletInst.count = activeDropCount;
    this.dropletInst.instanceMatrix.needsUpdate = true;

    // Update crimson blood mist bursts
    let activeMistCount = 0;
    for (let i = 0; i < this.mistPuffs.length; i++) {
      const m = this.mistPuffs[i];
      if (!m.active) continue;
      m.life -= dt;
      if (m.life <= 0) {
        m.active = false;
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      m.vx *= Math.exp(-5.0 * dt);
      m.vy -= 1.4 * dt;
      m.vz *= Math.exp(-5.0 * dt);
      const prog = 1 - m.life / m.maxLife;
      const sc =
        (m.startScale + (m.endScale - m.startScale) * prog) *
        (prog > 0.68 ? (1 - prog) / 0.32 : 1.0);
      this.dummy.position.set(m.x, m.y, m.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(Math.max(0.01, sc));
      this.dummy.updateMatrix();
      this.mistInst.setMatrixAt(activeMistCount++, this.dummy.matrix);
    }
    this.mistInst.count = activeMistCount;
    this.mistInst.instanceMatrix.needsUpdate = true;

    // Update directional ground splatters
    let activeSplatterCount = 0;
    for (let i = 0; i < this.splatters.length; i++) {
      const s = this.splatters[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      const fade = Math.min(1, s.life * 0.25);
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(0, s.yaw, 0);
      this.dummy.scale.set(s.scaleX * fade, 1, s.scaleZ * fade);
      this.dummy.updateMatrix();
      this.splatterInst.setMatrixAt(activeSplatterCount++, this.dummy.matrix);
    }
    this.splatterInst.count = activeSplatterCount;
    this.splatterInst.instanceMatrix.needsUpdate = true;

    // Update ejected brass bullet casings
    let activeCasingCount = 0;
    for (let i = 0; i < this.casings.length; i++) {
      const c = this.casings[i];
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }
      if (!c.grounded) {
        c.vy -= 9.81 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.z += c.vz * dt;
        c.rotX += c.angVelX * dt;
        c.yaw += c.angVelY * dt;
        c.rotZ += c.angVelZ * dt;
        const floorY = groundHeightAt(c.x, c.z, false) + 0.02;
        if (c.y <= floorY) {
          c.y = floorY;
          if (c.vy < -1.6) {
            c.vy = -c.vy * 0.35;
            c.vx *= 0.62;
            c.vz *= 0.62;
            c.angVelX *= 0.5;
            c.angVelY *= 0.5;
            c.angVelZ *= 0.5;
          } else {
            c.vy = 0;
            c.vx = 0;
            c.vz = 0;
            c.angVelX = 0;
            c.angVelY = 0;
            c.angVelZ = 0;
            c.rotX = Math.PI * 0.5;
            c.grounded = true;
          }
        }
      }
      this.dummy.position.set(c.x, c.y, c.z);
      this.dummy.rotation.set(c.rotX, c.yaw, c.rotZ);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.casingInst.setMatrixAt(activeCasingCount++, this.dummy.matrix);
    }
    this.casingInst.count = activeCasingCount;
    this.casingInst.instanceMatrix.needsUpdate = true;

    // Expand blood pools and fade expired decals
    for (let i = this.bloodPools.length - 1; i >= 0; i--) {
      const p = this.bloodPools[i];
      p.life -= dt;
      const curScale = p.mesh.scale.x;
      if (curScale < p.targetScale) {
        p.mesh.scale.setScalar(Math.min(p.targetScale, curScale + dt * 2.1));
      }
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        this.bloodPools.splice(i, 1);
      }
    }
    for (let i = this.tireMarks.length - 1; i >= 0; i--) {
      const t = this.tireMarks[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.group.remove(t.mesh);
        this.tireMarks.splice(i, 1);
      }
    }
  }

  dispose() {
    this.dropletGeo.dispose();
    this.dropletMat.dispose();
    this.mistGeo.dispose();
    this.mistMat.dispose();
    this.splatterGeo.dispose();
    this.splatterMat.dispose();
    this.casingGeo.dispose();
    this.casingMat.dispose();
    this.poolGeo.dispose();
    this.poolMat.dispose();
    this.treadGeo.dispose();
    this.treadMat.dispose();
  }
}
