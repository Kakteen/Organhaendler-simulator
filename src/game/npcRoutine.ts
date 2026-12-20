import { DistrictId } from '../types/game';
import { OAKBRIDGE_SUBURBAN_HOUSES } from './worldLayout';

export type NpcRoutinePhase =
  | 'sleeping'
  | 'commute_to_work'
  | 'working'
  | 'lunch'
  | 'evening'
  | 'commute_home';

export type NpcCommuteMode = 'walk' | 'car';

export interface NpcHomeSpot {
  houseIndex: number;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
}

export interface NpcScheduleDef {
  home: NpcHomeSpot;
  workPos: [number, number];
  lunchPos: [number, number];
  eveningPos: [number, number];
  commuteMode: NpcCommuteMode;
  offsetMinutes: number;
  isShiftWorker: boolean;
}

export const ROUTINE_PHASE_LABELS: Record<NpcRoutinePhase, string> = {
  sleeping: 'Schläft zu Hause',
  commute_to_work: 'Auf dem Weg zur Arbeit',
  working: 'Bei der Arbeit',
  lunch: 'Mittagspause',
  evening: 'Feierabend',
  commute_home: 'Auf dem Heimweg',
};

const WORKPLACE_SPOTS: Record<DistrictId, [number, number][]> = {
  marktplatz: [
    [-11, 4.5], // Café Oakbridge front
    [16, 4.5], // Klamottenladen front
    [-10, -8.5], // Polizei-Station plaza
    [16.5, -7.5], // Rathaus plaza
  ],
  pinehurst: [
    [12, -105.5], // Motel Oakbridge front
    [16.8, -71.5], // Northwood Tankstelle
    [-26, -66], // Residential street corner
    [-51, -67], // West Northwood corner
  ],
  maple_heights: [
    [-73, -14.4], // Oakbridge Klinik
    [-68, 10.5], // Westside Tankstelle
    [-62, -1], // Westside boulevard
    [-90, 12], // West perimeter walk
  ],
  hafenviertel: [
    [94, 11], // Fischladen
    [98, -33.5], // Autowerkstatt Ost
    [90, 29], // Harbor dock
    [89, 52], // Container yard
  ],
  rustmill: [
    [-24, 77.5], // Southbridge Tankstelle
    [14, 78.5], // Café Am Fluss
    [-48, 91], // Southbridge west plaza
    [26, 91], // Southbridge east promenade
  ],
  waldstueck: [[-122, 72]],
  kanalisation: [[0, -18]],
};

const LUNCH_SPOTS: [number, number][] = [
  [-11, 3.2], // Café Oakbridge
  [14, 77.5], // Café Am Fluss
  [16.8, -71.0], // Northwood Tankstelle
  [-68, 10.5], // Westside Tankstelle
  [93.5, 11.0], // Fischladen
];

const EVENING_SPOTS: [number, number][] = [
  [-11, 2.5], // Café Oakbridge evening
  [14, 77.0], // Riverside evening stroll
  [4.0, 41.0], // Riverfront walk
  [36.0, 40.5], // East riverfront
  [-30.0, 91.5], // Southbridge boulevard
  [89.0, -22.0], // Harbor promenade
];

function wrapMinutes(minutes: number): number {
  const m = minutes % 1440;
  return m < 0 ? m + 1440 : m;
}

/**
 * Resolves the daily life-simulation phase for an Oakbridge citizen.
 * `offsetMinutes` staggers wake-up / commute times across residents so the town
 * fills and empties organically instead of everyone moving at the exact same second.
 */
export function getNpcRoutinePhase(
  timeMinutes: number,
  offsetMinutes = 0,
): NpcRoutinePhase {
  const m = wrapMinutes(timeMinutes - offsetMinutes);
  // 22:30 – 06:30 -> sleeping indoors at home
  if (m >= 22 * 60 + 30 || m < 6 * 60 + 30) return 'sleeping';
  // 06:30 – 08:30 -> waking up & commuting to work (car or walk)
  if (m < 8 * 60 + 30) return 'commute_to_work';
  // 08:30 – 12:00 -> morning work shift
  if (m < 12 * 60) return 'working';
  // 12:00 – 13:15 -> lunch break at cafés / shops
  if (m < 13 * 60 + 15) return 'lunch';
  // 13:15 – 17:30 -> afternoon work shift
  if (m < 17 * 60 + 30) return 'working';
  // 17:30 – 21:00 -> evening leisure & walks
  if (m < 21 * 60) return 'evening';
  // 21:00 – 22:30 -> heading back home for sleep
  return 'commute_home';
}

export function getNpcRoutineLabel(phase: NpcRoutinePhase): string {
  return ROUTINE_PHASE_LABELS[phase];
}

export function isNpcIndoors(phase: NpcRoutinePhase, isShiftWorker: boolean): boolean {
  if (isShiftWorker) return false;
  return phase === 'sleeping';
}

/**
 * Computes the front-door approach point outside a suburban house mesh.
 */
export function getHouseDoorSpot(houseIndex: number): NpcHomeSpot {
  const idx = ((houseIndex % OAKBRIDGE_SUBURBAN_HOUSES.length) + OAKBRIDGE_SUBURBAN_HOUSES.length) % OAKBRIDGE_SUBURBAN_HOUSES.length;
  const h = OAKBRIDGE_SUBURBAN_HOUSES[idx];
  const dist = 5.4 * h.scale;
  const doorX = h.x + Math.sin(h.rotY) * dist;
  const doorZ = h.z + Math.cos(h.rotY) * dist;
  return {
    houseIndex: idx,
    x: h.x,
    z: h.z,
    doorX,
    doorZ,
  };
}

/**
 * Returns the nearest suburban house index in Oakbridge for a citizen spawn point.
 */
export function findNearestHouseIndex(x: number, z: number, salt = 0): number {
  const ranked = OAKBRIDGE_SUBURBAN_HOUSES.map((h, i) => ({
    i,
    d: Math.hypot(h.x - x, h.z - z),
  })).sort((a, b) => a.d - b.d);
  const pick = Math.abs(salt) % Math.min(4, ranked.length);
  return ranked[pick]?.i ?? 0;
}

/**
 * Generates a deterministic realistic daily schedule for a citizen.
 */
export function buildNpcSchedule(
  index: number,
  district: DistrictId,
  spawnX: number,
  spawnZ: number,
  isShiftWorker = false,
): NpcScheduleDef {
  const houseIdx = findNearestHouseIndex(spawnX, spawnZ, index);
  const home = getHouseDoorSpot(houseIdx);
  const districtSpots = WORKPLACE_SPOTS[district] ?? WORKPLACE_SPOTS.marktplatz;
  const workPos = districtSpots[index % districtSpots.length];
  const lunchPos = LUNCH_SPOTS[index % LUNCH_SPOTS.length];
  const eveningPos = EVENING_SPOTS[index % EVENING_SPOTS.length];
  const commuteMode: NpcCommuteMode = index % 3 === 0 ? 'car' : 'walk';
  const offsetMinutes = ((index * 17) % 60) - 25; // stagger -25..+34 min
  return {
    home,
    workPos,
    lunchPos,
    eveningPos,
    commuteMode,
    offsetMinutes,
    isShiftWorker,
  };
}

/**
 * Returns the active target position for a citizen based on their routine phase.
 */
export function getRoutineTargetPos(
  schedule: NpcScheduleDef,
  phase: NpcRoutinePhase,
): [number, number] {
  switch (phase) {
    case 'sleeping':
    case 'commute_home':
      return [schedule.home.doorX, schedule.home.doorZ];
    case 'commute_to_work':
    case 'working':
      return schedule.workPos;
    case 'lunch':
      return schedule.lunchPos;
    case 'evening':
      return schedule.eveningPos;
  }
}

export interface RoutineSummaryCounts {
  active: number;
  commuting: number;
  sleeping: number;
}

export function summarizeNpcRoutines(
  items: ReadonlyArray<{ phase: NpcRoutinePhase; isShiftWorker: boolean; alive: boolean }>,
): RoutineSummaryCounts {
  let active = 0;
  let commuting = 0;
  let sleeping = 0;
  for (const item of items) {
    if (!item.alive) continue;
    if (isNpcIndoors(item.phase, item.isShiftWorker)) {
      sleeping++;
    } else if (item.phase === 'commute_to_work' || item.phase === 'commute_home') {
      commuting++;
      active++;
    } else {
      active++;
    }
  }
  return { active, commuting, sleeping };
}

export type VehicleStealAction = 'none' | 'enter_parked' | 'carjack_driver';

export function resolveVehicleStealAction(params: {
  isParked: boolean;
  hasDriver: boolean;
  distanceMeters: number;
  vehicleSpeedAbs: number;
}): VehicleStealAction {
  if (params.isParked && !params.hasDriver) {
    return params.distanceMeters <= 3.3 ? 'enter_parked' : 'none';
  }
  if (params.hasDriver) {
    // Allow GTA-style pull-out from stopped or slow/cruising traffic cars nearby
    const maxGrabDist = params.vehicleSpeedAbs <= 3.2 ? 3.85 : 3.45;
    if (params.vehicleSpeedAbs <= 7.8 && params.distanceMeters <= maxGrabDist) {
      return 'carjack_driver';
    }
    return 'none';
  }
  return params.distanceMeters <= 3.45 ? 'enter_parked' : 'none';
}

/**
 * Computes driver-side door position and outward eject vector for GTA-style carjacking
 * and exiting a stolen sedan. Car forward is (+sin(yaw), +cos(yaw)), so driver left door
 * sits along (-cos(yaw), +sin(yaw)) in right-handed Three.js coordinates.
 */
export function computeDriverDoorSpot(
  carX: number,
  carZ: number,
  carYaw: number,
  sideOffset = 1.68,
): { x: number; z: number; ejectDirX: number; ejectDirZ: number } {
  // Forward = (sin(yaw), cos(yaw)), Left (driver side) = (cos(yaw), -sin(yaw))
  const leftX = Math.cos(carYaw);
  const leftZ = -Math.sin(carYaw);
  return {
    x: carX + leftX * sideOffset,
    z: carZ + leftZ * sideOffset,
    ejectDirX: leftX,
    ejectDirZ: leftZ,
  };
}

/**
 * Computes safe passenger-side fallback door position when driver side is blocked.
 */
export function computePassengerDoorSpot(
  carX: number,
  carZ: number,
  carYaw: number,
  sideOffset = 1.68,
): { x: number; z: number } {
  const rightX = -Math.cos(carYaw);
  const rightZ = Math.sin(carYaw);
  return {
    x: carX + rightX * sideOffset,
    z: carZ + rightZ * sideOffset,
  };
}
