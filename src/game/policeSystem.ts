import { DistrictId, EndScreenState, PoliceAlertState } from '../types/game';

export const PLAYER_MAX_HEALTH = 100;
export const POLICE_SHOT_DAMAGE_BODY = 30;
export const POLICE_SHOT_DAMAGE_HEAD = 60;
export const POLICE_SHOOT_COOLDOWN_SEC = 5.0;
export const POLICE_SHOT_HIT_INTERVAL = 4;
export const POLICE_MOVING_HIT_CHANCE = 0.25;
export const LOW_HEALTH_VIGNETTE_THRESHOLD = 30;

export const POLICE_BODY_DESPAWN_SEC = 60;
export const ARREST_DISTANCE_METERS = 1.0;
export const ARREST_VEHICLE_DOOR_DIST = 2.05;
export const ARREST_DURATION_SEC = 1.0;
export const ATTACKS_PER_EXTRA_STAR = 3;
export const WALDSTUECK_ESCAPE_SEC = 60;
export const ORGAN_ARREST_FINE = 25;

export const ARREST_BASE_FINES: Record<number, number> = {
  1: 50,
  2: 100,
  3: 150,
  4: 250,
  5: 450,
};

export interface RespawnLocation {
  label: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  vanX: number;
  vanZ: number;
  vanYaw: number;
}

/** Directly in front of Oakbridge Polizei-Station with Van parked on the road in front (z = -2). */
export const POLICE_STATION_RESPAWN: RespawnLocation = {
  label: 'Polizeistation',
  playerX: -10.0,
  playerZ: -6.8,
  playerYaw: 0, // facing south toward the road & parked Van
  vanX: -10.0,
  vanZ: -2.0,
  vanYaw: Math.PI / 2,
};

/** Directly in front of Oakbridge Klinik (Krankenhaus) with Van parked cleanly in front. */
export const HOSPITAL_RESPAWN: RespawnLocation = {
  label: 'Krankenhaus',
  playerX: -74.2,
  playerZ: -14.4,
  playerYaw: Math.PI / 2, // facing east toward the Van
  vanX: -68.5,
  vanZ: -14.4,
  vanYaw: 0,
};

/** Spawn coordinates around the Polizei-Station for reinforcements at 3+ / 5 stars. */
export const POLICE_STATION_REINFORCE_SPAWNS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -13.8, z: -6.8 },
  { x: -6.2, z: -6.8 },
  { x: -11.5, z: -5.4 },
  { x: -8.5, z: -5.4 },
  { x: -15.5, z: -5.4 },
  { x: -4.5, z: -5.4 },
  { x: -16.8, z: -2.2 },
  { x: -3.2, z: -2.2 },
  { x: -19.5, z: -6.2 },
  { x: -0.5, z: -6.2 },
  { x: -14.0, z: -1.8 },
  { x: -6.0, z: -1.8 },
  { x: -18.5, z: -13.5 },
  { x: -18.5, z: -7.5 },
  { x: -22.5, z: -10.0 },
  { x: -2.0, z: -10.0 },
  { x: -12.0, z: -25.0 },
  { x: -6.0, z: -25.0 },
];

/** Road spawn points for chasing police cruisers at 4–5 stars. */
export const POLICE_CAR_SPAWN_POINTS: ReadonlyArray<{ x: number; z: number; yaw: number }> = [
  { x: -26, z: -12, yaw: 0 },
  { x: 32, z: -26, yaw: Math.PI },
  { x: -56, z: -28, yaw: Math.PI / 2 },
  { x: 2.5, z: 24, yaw: Math.PI },
];

export interface PoliceRuntimeState {
  wantedLevel: number; // 0..5
  attackCounter: number;
  wantedDistrict: DistrictId | null;
  escapeTimer: number; // counts down from 60 while hiding in waldstueck at 3+ stars
  inEscapeZone: boolean;
  suspicionPercent: number;
  arrestProgress: number; // 0..1 while an officer is arresting the player
  shotCount?: number; // counts police shots so only every 4th shot hits
}

export function createInitialPoliceRuntimeState(): PoliceRuntimeState {
  return {
    wantedLevel: 0,
    attackCounter: 0,
    wantedDistrict: null,
    escapeTimer: 0,
    inEscapeZone: false,
    suspicionPercent: 0,
    arrestProgress: 0,
    shotCount: 0,
  };
}

export function getArrestFineForWantedLevel(wantedLevel: number): number {
  const clamped = Math.max(1, Math.min(5, Math.floor(wantedLevel)));
  return ARREST_BASE_FINES[clamped] ?? 50;
}

export function computeArrestPenalty(
  wantedLevel: number,
  organCount: number,
  currentCash: number,
): EndScreenState {
  const safeWanted = Math.max(1, Math.min(5, Math.floor(wantedLevel || 1)));
  const safeOrgans = Math.max(0, Math.floor(organCount));
  const safeCash = Math.max(0, Math.floor(currentCash));
  const baseFine = getArrestFineForWantedLevel(safeWanted);
  const organFine = safeOrgans * ORGAN_ARREST_FINE;
  const totalFine = baseFine + organFine;
  const cashLost = Math.min(safeCash, totalFine);
  const remainingCash = Math.max(0, safeCash - totalFine);
  return {
    kind: 'arrested',
    wantedLevel: safeWanted,
    lostOrgans: safeOrgans,
    baseFine,
    organFine,
    totalFine,
    cashLost,
    remainingCash,
  };
}

export function computeDeathPenalty(
  organCount: number,
  currentCash: number,
): EndScreenState {
  const safeOrgans = Math.max(0, Math.floor(organCount));
  const safeCash = Math.max(0, Math.floor(currentCash));
  return {
    kind: 'dead',
    wantedLevel: 0,
    lostOrgans: safeOrgans,
    baseFine: 0,
    organFine: 0,
    totalFine: safeCash,
    cashLost: safeCash,
    remainingCash: 0,
  };
}

/**
 * Registers an attack on a police officer.
 * - First attack makes the player immediately wanted (at least 1 star).
 * - Every 3rd attack on a police officer adds +1 star (up to 5).
 */
export function registerPoliceAttack(
  state: PoliceRuntimeState,
  currentDistrict: DistrictId,
): { wantedChanged: boolean; becameWanted: boolean; newLevel: number; attackCount: number } {
  const prevLevel = state.wantedLevel;
  state.attackCounter += 1;

  if (state.wantedLevel === 0) {
    state.wantedLevel = 1;
    state.wantedDistrict = currentDistrict === 'kanalisation' ? 'marktplatz' : currentDistrict;
    state.escapeTimer = 0;
  } else if (!state.wantedDistrict && currentDistrict !== 'kanalisation') {
    state.wantedDistrict = currentDistrict;
  }

  if (state.attackCounter % ATTACKS_PER_EXTRA_STAR === 0 && state.wantedLevel < 5) {
    state.wantedLevel += 1;
    if (state.wantedLevel >= 3) {
      state.escapeTimer = WALDSTUECK_ESCAPE_SEC;
    }
  }

  return {
    wantedChanged: state.wantedLevel !== prevLevel,
    becameWanted: prevLevel === 0 && state.wantedLevel > 0,
    newLevel: state.wantedLevel,
    attackCount: state.attackCounter,
  };
}

/**
 * Escalates immediately to at least 3 wanted stars when a police officer is killed.
 */
export function registerPoliceKill(
  state: PoliceRuntimeState,
  currentDistrict: DistrictId,
): { wantedChanged: boolean; newLevel: number } {
  const prevLevel = state.wantedLevel;
  if (!state.wantedDistrict && currentDistrict !== 'kanalisation') {
    state.wantedDistrict = currentDistrict;
  }
  if (state.wantedLevel < 3) {
    state.wantedLevel = 3;
    state.escapeTimer = WALDSTUECK_ESCAPE_SEC;
    state.inEscapeZone = currentDistrict === 'waldstueck';
  }
  return {
    wantedChanged: state.wantedLevel !== prevLevel,
    newLevel: state.wantedLevel,
  };
}

/**
 * Escalates immediately to at least 3 wanted stars when a police car is stolen.
 */
export function registerPoliceCarTheft(
  state: PoliceRuntimeState,
  currentDistrict: DistrictId,
): { wantedChanged: boolean; newLevel: number } {
  const prevLevel = state.wantedLevel;
  if (!state.wantedDistrict && currentDistrict !== 'kanalisation') {
    state.wantedDistrict = currentDistrict;
  } else if (!state.wantedDistrict) {
    state.wantedDistrict = 'marktplatz';
  }
  if (state.wantedLevel < 3) {
    state.wantedLevel = 3;
    state.escapeTimer = WALDSTUECK_ESCAPE_SEC;
    state.inEscapeZone = currentDistrict === 'waldstueck';
  }
  return {
    wantedChanged: state.wantedLevel !== prevLevel,
    newLevel: state.wantedLevel,
  };
}

export const POLICE_SIGHT_RANGE = 15;
export const POLICE_SIGHT_HALF_ANGLE_DEG = 45;
export const POLICE_SIGHT_FOV_COS = Math.cos((POLICE_SIGHT_HALF_ANGLE_DEG * Math.PI) / 180);
export const POLICE_WITNESS_RANGE = POLICE_SIGHT_RANGE;

/**
 * Returns true if (targetX, targetZ) lies within the officer's 15m forward 90° vision cone
 * (±45° left/right from the direction the officer is facing).
 */
export function isPointInPoliceSightCone(
  copX: number,
  copZ: number,
  copYaw: number,
  targetX: number,
  targetZ: number,
  maxRange: number = POLICE_SIGHT_RANGE,
): boolean {
  const dx = targetX - copX;
  const dz = targetZ - copZ;
  const dist = Math.hypot(dx, dz);
  if (dist > maxRange) return false;
  if (dist < 0.001) return true;
  const copFx = Math.sin(copYaw);
  const copFz = Math.cos(copYaw);
  const dot = (dx / dist) * copFx + (dz / dist) * copFz;
  return dot >= POLICE_SIGHT_FOV_COS - 1e-9;
}

/**
 * Registers aiming a firearm at someone (civilian or police officer) as a threat.
 * Escalates to 1 star if currently clean, and never pushes wanted level above 1.
 */
export function registerWeaponThreat(
  state: PoliceRuntimeState,
  currentDistrict: DistrictId,
): { wantedChanged: boolean; newLevel: number } {
  const prevLevel = state.wantedLevel;
  if (state.wantedLevel === 0) {
    state.wantedLevel = 1;
    state.wantedDistrict = currentDistrict === 'kanalisation' ? 'marktplatz' : currentDistrict;
    state.escapeTimer = 0;
  }
  return {
    wantedChanged: state.wantedLevel !== prevLevel,
    newLevel: state.wantedLevel,
  };
}

export const POLICE_GUNSHOT_HEARING_RANGE = 55;

/**
 * Returns true if an officer can hear a gunshot from (shotX, shotZ).
 * Suppressed shots are silent; unsuppressed shots are heard in 360° up to maxRange.
 */
export function canOfficerHearGunshot(
  copX: number,
  copZ: number,
  shotX: number,
  shotZ: number,
  hasSuppressor: boolean,
  maxRange: number = POLICE_GUNSHOT_HEARING_RANGE,
): boolean {
  if (hasSuppressor) return false;
  return Math.hypot(shotX - copX, shotZ - copZ) <= maxRange;
}

/**
 * Escalates to 1 star when a police officer hears an unsuppressed gunshot.
 * Never lowers an existing higher wanted level or pushes above 1 star on its own.
 */
export function registerHeardGunshot(
  state: PoliceRuntimeState,
  currentDistrict: DistrictId,
): { wantedChanged: boolean; newLevel: number } {
  const prevLevel = state.wantedLevel;
  if (state.wantedLevel === 0) {
    state.wantedLevel = 1;
    state.wantedDistrict = currentDistrict === 'kanalisation' ? 'marktplatz' : currentDistrict;
    state.escapeTimer = 0;
  }
  return {
    wantedChanged: state.wantedLevel !== prevLevel,
    newLevel: state.wantedLevel,
  };
}

/**
 * Escalates immediately to at least 2 wanted stars when a police officer sees
 * the player attack a civilian.
 */
export function registerWitnessedCivilianAttack(
  state: PoliceRuntimeState,
  currentDistrict: DistrictId,
): { wantedChanged: boolean; newLevel: number } {
  const prevLevel = state.wantedLevel;
  if (!state.wantedDistrict && currentDistrict !== 'kanalisation') {
    state.wantedDistrict = currentDistrict;
  } else if (!state.wantedDistrict) {
    state.wantedDistrict = 'marktplatz';
  }
  if (state.wantedLevel < 2) {
    state.wantedLevel = 2;
    state.escapeTimer = 0;
  }
  return {
    wantedChanged: state.wantedLevel !== prevLevel,
    newLevel: state.wantedLevel,
  };
}

/**
 * Escalates immediately to at least 2 wanted stars when a rich or middle-class
 * civilian finishes calling the police on their phone.
 */
export function registerPoliceCall(
  state: PoliceRuntimeState,
  currentDistrict: DistrictId,
): { wantedChanged: boolean; newLevel: number } {
  const prevLevel = state.wantedLevel;
  if (!state.wantedDistrict && currentDistrict !== 'kanalisation') {
    state.wantedDistrict = currentDistrict;
  } else if (!state.wantedDistrict) {
    state.wantedDistrict = 'marktplatz';
  }
  if (state.wantedLevel < 2) {
    state.wantedLevel = 2;
    state.escapeTimer = 0;
  }
  return {
    wantedChanged: state.wantedLevel !== prevLevel,
    newLevel: state.wantedLevel,
  };
}

/**
 * Escalates immediately to at least 3 wanted stars when a police officer sees
 * the player carrying a dead/knocked-out body.
 */
export function registerWitnessedBodyCarry(
  state: PoliceRuntimeState,
  currentDistrict: DistrictId,
): { wantedChanged: boolean; newLevel: number } {
  const prevLevel = state.wantedLevel;
  if (!state.wantedDistrict && currentDistrict !== 'kanalisation') {
    state.wantedDistrict = currentDistrict;
  } else if (!state.wantedDistrict) {
    state.wantedDistrict = 'marktplatz';
  }
  if (state.wantedLevel < 3) {
    state.wantedLevel = 3;
    state.escapeTimer = WALDSTUECK_ESCAPE_SEC;
    state.inEscapeZone = currentDistrict === 'waldstueck';
  }
  return {
    wantedChanged: state.wantedLevel !== prevLevel,
    newLevel: state.wantedLevel,
  };
}

/** Resets active arrest progress when the arresting officer is interrupted/hit. */
export function cancelPoliceArrest(state: PoliceRuntimeState): void {
  state.arrestProgress = 0;
}

/**
 * Tracks police shots so officers only hit every 4th shot (shots 1–3 miss, shot 4 hits).
 */
export function consumePoliceShotHit(state: PoliceRuntimeState): boolean {
  const next = (state.shotCount ?? 0) + 1;
  state.shotCount = next;
  return next % POLICE_SHOT_HIT_INTERVAL === 0;
}

/**
 * Determines whether a police bullet hits the player (1-in-4 chance = 25%).
 */
export function rollPoliceShotHit(_playerIsMoving: boolean, rng = Math.random()): boolean {
  return rng < POLICE_MOVING_HIT_CHANCE;
}

/** West-Waldstück bounds matching DISTRICTS ('waldstueck'): police may NEVER enter this safe zone. */
export const WALDSTUECK_SAFE_BOUNDS = {
  minX: -155,
  maxX: -102,
  minZ: 34,
  maxZ: 145,
} as const;

export function isInsideWaldstueckSafeZone(x: number, z: number): boolean {
  return (
    x >= WALDSTUECK_SAFE_BOUNDS.minX &&
    x <= WALDSTUECK_SAFE_BOUNDS.maxX &&
    z >= WALDSTUECK_SAFE_BOUNDS.minZ &&
    z <= WALDSTUECK_SAFE_BOUNDS.maxZ
  );
}

/**
 * Steps the escape logic:
 * - At 1–2 stars: leaving the district where you became wanted clears the wanted level.
 * - At 3–5 stars: stay inside `waldstueck` (forest spawn) for 60 continuous seconds to escape.
 */
export function stepPoliceEscape(
  state: PoliceRuntimeState,
  currentDistrict: DistrictId,
  dt: number,
): { escaped: boolean } {
  if (state.wantedLevel <= 0) {
    state.escapeTimer = 0;
    state.inEscapeZone = false;
    return { escaped: false };
  }

  if (state.wantedLevel <= 2) {
    state.escapeTimer = 0;
    state.inEscapeZone = false;
    if (
      state.wantedDistrict &&
      currentDistrict !== 'kanalisation' &&
      currentDistrict !== state.wantedDistrict
    ) {
      state.wantedLevel = 0;
      state.attackCounter = 0;
      state.wantedDistrict = null;
      state.escapeTimer = 0;
      state.suspicionPercent = 0;
      return { escaped: true };
    }
    return { escaped: false };
  }

  // 3–5 stars: must hide in waldstueck for 60 seconds
  if (currentDistrict === 'waldstueck') {
    state.inEscapeZone = true;
    if (state.escapeTimer <= 0) {
      state.escapeTimer = WALDSTUECK_ESCAPE_SEC;
    }
    state.escapeTimer = Math.max(0, state.escapeTimer - dt);
    if (state.escapeTimer <= 0) {
      state.wantedLevel = 0;
      state.attackCounter = 0;
      state.wantedDistrict = null;
      state.escapeTimer = 0;
      state.inEscapeZone = false;
      state.suspicionPercent = 0;
      return { escaped: true };
    }
  } else {
    state.inEscapeZone = false;
    state.escapeTimer = WALDSTUECK_ESCAPE_SEC;
  }

  return { escaped: false };
}

/**
 * How many extra reinforcement police officers should exist at the current wanted level.
 * Base world has 6 patrol officers (doubled from original 3).
 * - 0–2 stars: 0 extra (6 total)
 * - 3–4 stars: +6 extra at the Polizei-Station (12 total)
 * - 5 stars: double again → +18 extra (24 total!)
 */
export function getDesiredExtraPoliceCount(wantedLevel: number, basePatrolCount = 6): number {
  if (wantedLevel >= 5) return Math.max(12, basePatrolCount * 3); // 6 + 18 = 24 (2x of 12)
  if (wantedLevel >= 3) return Math.max(6, basePatrolCount); // 6 + 6 = 12
  return 0;
}

/** How many extra chasing police cars should be spawned. */
export function getDesiredChasingPoliceCars(wantedLevel: number): number {
  if (wantedLevel >= 5) return 4;
  if (wantedLevel >= 4) return 2;
  return 0;
}

export function getWantedStatusLabel(wantedLevel: number): string {
  switch (wantedLevel) {
    case 1:
      return 'Sichtkontakt';
    case 2:
      return 'Aktive Suche';
    case 3:
      return 'Schusswaffen frei';
    case 4:
      return 'Streifenwagen';
    case 5:
      return 'Großfahndung';
    default:
      return 'Unauffällig';
  }
}

export function toPoliceAlertSnapshot(
  state: PoliceRuntimeState,
  activePoliceCars: number,
  extraPoliceCount: number,
): PoliceAlertState {
  return {
    wantedLevel: state.wantedLevel,
    suspicionPercent: state.suspicionPercent,
    isTrespassing: false,
    isEnforcerNear: state.wantedLevel > 0,
    searchTimer: state.escapeTimer,
    witnessCount: 0,
    statusLabel: getWantedStatusLabel(state.wantedLevel),
    attackCounter: state.attackCounter,
    wantedDistrict: state.wantedDistrict,
    escapeTimer: state.escapeTimer,
    inEscapeZone: state.inEscapeZone,
    activePoliceCars,
    extraPoliceCount,
    arrestProgress: Math.max(0, Math.min(1, state.arrestProgress)),
  };
}
