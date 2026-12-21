import { DistrictId } from '../types/game';
import { getDistrictAt } from './worldData';
import { OAKBRIDGE_SUBURBAN_HOUSES } from './worldLayout';

export type BuildingInteriorTemplate =
  | 'home'
  | 'police'
  | 'civic'
  | 'cafe'
  | 'shop'
  | 'motel'
  | 'clinic'
  | 'cabin';

export interface BuildingDoorDef {
  id: string;
  name: string;
  isPublic: boolean;
  requiresCrowbar: boolean;
  template: BuildingInteriorTemplate;
  district: DistrictId;
  doorX: number;
  doorZ: number;
  exitYaw: number;
  wallHex?: number;
  houseIndex?: number;
  lootCash?: number;
}

export const CROWBAR_ITEM_ID = 'item-crowbar';
export const CROWBAR_PRICE = 300;
export const CROWBAR_MAX_USES = 2;
export const NIGHT_RESPAWN_MINUTE = 22 * 60; // 22:00

/**
 * Returns remaining uses for the Brecheisen (0 if not owned or broken).
 * Legacy saves that own item-crowbar without crowbarUsesLeft default to full durability (2).
 */
export function getCrowbarUsesLeft(
  ownedWeapons: readonly string[],
  ownedUpgrades: readonly string[],
  crowbarUsesLeft?: number,
): number {
  const ownsFlag =
    ownedWeapons.includes(CROWBAR_ITEM_ID) || ownedUpgrades.includes(CROWBAR_ITEM_ID);
  if (!ownsFlag) return 0;
  if (typeof crowbarUsesLeft === 'number' && Number.isFinite(crowbarUsesLeft)) {
    return Math.max(0, Math.min(CROWBAR_MAX_USES, Math.floor(crowbarUsesLeft)));
  }
  return CROWBAR_MAX_USES;
}

/**
 * Returns true if the player has a usable Brecheisen (crowbar) from the weapons store.
 */
export function isCrowbarOwned(
  ownedWeapons: readonly string[],
  ownedUpgrades: readonly string[],
  crowbarUsesLeft?: number,
): boolean {
  return getCrowbarUsesLeft(ownedWeapons, ownedUpgrades, crowbarUsesLeft) > 0;
}

/**
 * Consumes 1 durability point from the Brecheisen when breaking into a locked house.
 * When uses reach 0, the crowbar is removed from ownedWeapons/ownedUpgrades so it must be re-purchased.
 */
export function consumeCrowbarUse(params: {
  ownedWeapons: readonly string[];
  ownedUpgrades: readonly string[];
  crowbarUsesLeft?: number;
}): {
  broken: boolean;
  usesLeft: number;
  ownedWeapons: string[];
  ownedUpgrades: string[];
} {
  const currentUses = getCrowbarUsesLeft(
    params.ownedWeapons,
    params.ownedUpgrades,
    params.crowbarUsesLeft,
  );
  if (currentUses <= 0) {
    return {
      broken: true,
      usesLeft: 0,
      ownedWeapons: params.ownedWeapons.filter((id) => id !== CROWBAR_ITEM_ID),
      ownedUpgrades: params.ownedUpgrades.filter((id) => id !== CROWBAR_ITEM_ID),
    };
  }
  const nextUses = currentUses - 1;
  if (nextUses <= 0) {
    return {
      broken: true,
      usesLeft: 0,
      ownedWeapons: params.ownedWeapons.filter((id) => id !== CROWBAR_ITEM_ID),
      ownedUpgrades: params.ownedUpgrades.filter((id) => id !== CROWBAR_ITEM_ID),
    };
  }
  return {
    broken: false,
    usesLeft: nextUses,
    ownedWeapons: [...params.ownedWeapons],
    ownedUpgrades: [...params.ownedUpgrades],
  };
}

/**
 * Builds the complete door registry for EVERY Oakbridge private house (21)
 * and closed public building (9). Gas stations & auto shop already have open walk-in bays.
 */
export function buildOakbridgeBuildingDoors(): BuildingDoorDef[] {
  const doors: BuildingDoorDef[] = [];

  // 9 Public Buildings (freely enterable — no crowbar required!)
  const publicDefs: Array<{
    id: string;
    name: string;
    template: BuildingInteriorTemplate;
    cx: number;
    cz: number;
    doorDist: number;
    rotY: number;
  }> = [
    { id: 'pub-police', name: 'Polizei-Station', template: 'police', cx: -10.0, cz: -14.2, doorDist: 6.5, rotY: 0 },
    { id: 'pub-rathaus', name: 'Rathaus Oakbridge', template: 'civic', cx: 16.5, cz: -14.2, doorDist: 7.3, rotY: 0 },
    { id: 'pub-cafe-main', name: 'Café Oakbridge', template: 'cafe', cx: -11.0, cz: 10.2, doorDist: 5.6, rotY: 0 },
    { id: 'pub-clothing', name: 'Klamottenladen', template: 'shop', cx: 16.0, cz: 10.2, doorDist: 5.6, rotY: 0 },
    { id: 'pub-motel', name: 'Motel Oakbridge', template: 'motel', cx: 12.0, cz: -112.0, doorDist: 5.9, rotY: 0 },
    { id: 'pub-clinic', name: 'Oakbridge Klinik', template: 'clinic', cx: -82.0, cz: -14.4, doorDist: 6.4, rotY: Math.PI / 2 },
    { id: 'pub-cafe-river', name: 'Café Am Fluss', template: 'cafe', cx: 14.0, cz: 84.2, doorDist: 5.4, rotY: Math.PI },
    { id: 'pub-fish', name: 'Fischladen', template: 'shop', cx: 102.0, cz: 10.75, doorDist: 6.6, rotY: -Math.PI / 2 },
    { id: 'pub-cabin', name: 'Waldhütte', template: 'cabin', cx: -134.0, cz: 85.0, doorDist: 3.3, rotY: 0 },
  ];

  for (const p of publicDefs) {
    const doorX = p.cx + Math.sin(p.rotY) * p.doorDist;
    const doorZ = p.cz + Math.cos(p.rotY) * p.doorDist;
    doors.push({
      id: p.id,
      name: p.name,
      isPublic: true,
      requiresCrowbar: false,
      template: p.template,
      district: getDistrictAt(p.cx, p.cz, false).id,
      doorX,
      doorZ,
      exitYaw: p.rotY,
    });
  }

  // 21 Private Suburban Homes (locked — requires Brecheisen from weapon dealer!)
  // House collider half-depth is (8.6 * scale + 1.8) * 0.5 = 4.3 * scale + 0.9.
  // Place door at +1.85 beyond 4.3 * scale (= 0.95m clear outside the collider wall, well past r=0.42).
  OAKBRIDGE_SUBURBAN_HOUSES.forEach((h, i) => {
    const doorDist = (8.6 * h.scale) * 0.5 + 1.85;
    const doorX = h.x + Math.sin(h.rotY) * doorDist;
    const doorZ = h.z + Math.cos(h.rotY) * doorDist;
    const district = getDistrictAt(h.x, h.z, false).id;
    const wealthLoot =
      district === 'rustmill' || district === 'marktplatz'
        ? 140
        : district === 'pinehurst'
          ? 55
          : 90;
    doors.push({
      id: `home-${i}`,
      name: `Wohnhaus #${i + 1}`,
      isPublic: false,
      requiresCrowbar: true,
      template: 'home',
      district,
      doorX,
      doorZ,
      exitYaw: h.rotY,
      wallHex: h.wallHex,
      houseIndex: i,
      lootCash: wealthLoot,
    });
  });

  return doors;
}

export type BuildingDoorAction = 'enter' | 'break_in' | 'locked';

export function resolveBuildingDoorAction(
  door: BuildingDoorDef,
  hasCrowbar: boolean,
  alreadyUnlocked: boolean,
): BuildingDoorAction {
  if (door.isPublic || !door.requiresCrowbar || alreadyUnlocked) {
    return 'enter';
  }
  return hasCrowbar ? 'break_in' : 'locked';
}

export function isNighttimeForRespawn(timeMinutes: number): boolean {
  const m = ((timeMinutes % 1440) + 1440) % 1440;
  return m >= NIGHT_RESPAWN_MINUTE || m < 6 * 60;
}

/**
 * Detects crossing from daytime/evening into nightfall (22:00) so killed NPCs
 * respawn back into the world cleanly at night.
 */
export function shouldTriggerNightRespawn(
  prevTimeMinutes: number,
  nextTimeMinutes: number,
): boolean {
  const prev = ((prevTimeMinutes % 1440) + 1440) % 1440;
  const next = ((nextTimeMinutes % 1440) + 1440) % 1440;
  if (prev === next) return false;
  // Normal forward tick crossing 22:00
  if (prev < NIGHT_RESPAWN_MINUTE && next >= NIGHT_RESPAWN_MINUTE) {
    return true;
  }
  // Jumping directly via time preset from day (06:00..21:59) into night (22:00..05:59)
  return !isNighttimeForRespawn(prev) && isNighttimeForRespawn(next);
}

/**
 * Returns true if an NPC that was killed/KO'd/dismembered/done should respawn now.
 * Shop workers keep their existing 60s shift respawn rules.
 */
export function shouldNpcRespawnOnNightfall(params: {
  state: string;
  isShopWorker?: boolean;
  isEjectedDriver?: boolean;
}): boolean {
  if (params.isShopWorker || params.isEjectedDriver) return false;
  return (
    params.state === 'done' ||
    params.state === 'knocked_out' ||
    params.state === 'dismembered'
  );
}
