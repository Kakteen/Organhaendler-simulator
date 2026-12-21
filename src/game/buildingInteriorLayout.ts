import type { AABB } from '../types/game';
import type { BuildingInteriorTemplate } from './buildingDoors';

export const BUILDING_INTERIOR_Y = -50;
export const BUILDING_ROOM_HALF_W = 6.0;
export const BUILDING_ROOM_HALF_D = 5.2;
export const BUILDING_SECOND_FLOOR_OFFSET_Y = 3.2;
export const BUILDING_SINGLE_STORY_H = 3.8;
export const BUILDING_TWO_STORY_H = 6.6;

export const STAIR_CORRIDOR = {
  minX: 3.98,
  maxX: 5.9,
  bottomZ: 2.6,
  topZ: -2.2,
  railX: 3.78,
} as const;

export function isMultiStoryTemplate(template: BuildingInteriorTemplate): boolean {
  return template !== 'cafe' && template !== 'cabin';
}

export function getInteriorCeilingHeight(template: BuildingInteriorTemplate): number {
  return isMultiStoryTemplate(template) ? BUILDING_TWO_STORY_H : BUILDING_SINGLE_STORY_H;
}

/**
 * Computes the walkable floor offset (0.0 for ground floor, 0..3.2 on the East staircase,
 * 3.2 for second floor) relative to BUILDING_INTERIOR_Y.
 */
export function getInteriorFloorOffsetAt(
  template: BuildingInteriorTemplate,
  x: number,
  z: number,
  currentOffsetY: number,
): number {
  if (!isMultiStoryTemplate(template)) {
    return 0;
  }

  // East staircase corridor & landing (x: 3.98..5.9, z: -2.2..2.6)
  if (x >= STAIR_CORRIDOR.minX && x <= STAIR_CORRIDOR.maxX) {
    if (z <= STAIR_CORRIDOR.topZ) {
      // Top stair landing at z = -5.2..-2.2
      return currentOffsetY >= 1.4 || z >= -5.2 ? BUILDING_SECOND_FLOOR_OFFSET_Y : 0;
    }
    if (z < STAIR_CORRIDOR.bottomZ) {
      const span = STAIR_CORRIDOR.bottomZ - STAIR_CORRIDOR.topZ;
      const t = Math.max(0, Math.min(1, (STAIR_CORRIDOR.bottomZ - z) / span));
      return t * BUILDING_SECOND_FLOOR_OFFSET_Y;
    }
    // At foot of stairs (z >= 2.6) -> Ground Floor
    return 0;
  }

  return currentOffsetY >= 1.6 ? BUILDING_SECOND_FLOOR_OFFSET_Y : 0;
}

/**
 * Filters interior colliders against the player's current vertical span so Ground Floor
 * partitions/furniture don't block 2nd-floor movement and vice-versa.
 */
export function filterInteriorCollidersAtY(
  colliders: readonly AABB[],
  playerWorldY: number,
  playerHeight = 1.6,
): AABB[] {
  return colliders.filter((c) => {
    if (c.minY !== undefined && playerWorldY + playerHeight <= c.minY + 0.05) {
      return false;
    }
    if (playerWorldY >= c.maxY - 0.1) {
      return false;
    }
    return true;
  });
}

function makeCollider(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  minOffsetY: number,
  maxOffsetY: number,
  label: string,
): AABB {
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    minY: BUILDING_INTERIOR_Y + minOffsetY,
    maxY: BUILDING_INTERIOR_Y + maxOffsetY,
    label,
  };
}

function makeBoxCollider(
  cx: number,
  cz: number,
  w: number,
  d: number,
  minOffsetY: number,
  maxOffsetY: number,
  label: string,
): AABB {
  return makeCollider(
    cx - w / 2,
    cx + w / 2,
    cz - d / 2,
    cz + d / 2,
    minOffsetY,
    maxOffsetY,
    label,
  );
}

/**
 * Returns per-template, multi-floor colliders matching every rendered wall,
 * stair balustrade, partition, and large furniture piece.
 */
export function buildTemplateInteriorColliders(template: BuildingInteriorTemplate): AABB[] {
  const hw = BUILDING_ROOM_HALF_W;
  const hd = BUILDING_ROOM_HALF_D;
  const ceilH = getInteriorCeilingHeight(template) + 1.0;

  // Outer perimeter walls (all floors)
  const colliders: AABB[] = [
    makeCollider(-hw - 0.6, -hw + 0.22, -hd - 0.6, hd + 0.6, -0.5, ceilH, 'Westwand'),
    makeCollider(hw - 0.22, hw + 0.6, -hd - 0.6, hd + 0.6, -0.5, ceilH, 'Ostwand'),
    makeCollider(-hw - 0.6, hw + 0.6, -hd - 0.6, -hd + 0.22, -0.5, ceilH, 'Nordwand'),
    makeCollider(-hw - 0.6, hw + 0.6, hd - 0.22, hd + 0.6, -0.5, ceilH, 'Südwand'),
  ];

  // Multi-story shared stairwell enclosure & upper balustrade
  if (isMultiStoryTemplate(template)) {
    // Ground floor under-stair partition wall along x=3.80 (keeps ground floor out from under treads)
    colliders.push(makeCollider(3.7, 3.92, -hd, 1.45, -0.5, 2.95, 'Treppenwand EG'));
    // Upper floor balustrade along East stairwell/double-height foyer edge (x=3.78, z=-2.2..5.2)
    colliders.push(makeCollider(3.68, 3.9, -2.2, hd, 2.95, 4.6, 'Treppengeländer OG'));
  }

  switch (template) {
    case 'home': {
      // EG: Living room sofa, coffee table, TV unit, kitchen counter + dining table + shelf
      colliders.push(
        makeBoxCollider(-3.55, 2.35, 2.5, 0.96, 0, 1.1, 'Sofa'),
        makeBoxCollider(-3.55, 0.75, 1.35, 0.72, 0, 0.7, 'Couchtisch'),
        makeBoxCollider(-3.55, -0.75, 1.9, 0.5, 0, 1.4, 'TV-Konsole'),
        makeBoxCollider(-5.32, -2.85, 0.9, 3.9, 0, 2.0, 'Küchenzeile'),
        makeBoxCollider(-2.2, -3.25, 1.6, 1.15, 0, 1.0, 'Esstisch'),
        makeBoxCollider(1.25, -4.82, 1.75, 0.52, 0, 2.1, 'Regal EG'),
        // EG divider wall between living room & kitchen (wide 1.8m doorway at x=-0.05..+1.75)
        makeCollider(-5.85, -0.05, -1.35, -1.15, 0, 2.95, 'Raumteiler EG West'),
        makeCollider(1.75, 3.7, -1.35, -1.15, 0, 2.95, 'Raumteiler EG Ost'),
        // OG: Master bed, nightstands, dresser (loot desk), sideboard, bathroom partition
        makeBoxCollider(-4.15, -3.35, 2.2, 2.45, 3.1, 4.4, 'Doppelbett'),
        makeBoxCollider(-2.25, -4.45, 1.5, 0.65, 3.1, 4.4, 'Kommode'),
        makeBoxCollider(-0.35, -4.55, 1.0, 0.58, 3.1, 4.1, 'Sideboard OG'),
        // OG Bathroom partition (leaves doorway z = 0.7..2.3 open on east wall of bathroom)
        makeCollider(-5.85, -2.15, 0.35, 0.55, 3.1, 6.2, 'Badwand Nord'),
        makeCollider(-2.35, -2.15, 2.25, 5.05, 3.1, 6.2, 'Badwand Ost'),
        makeBoxCollider(-5.15, 4.35, 1.25, 0.95, 3.1, 4.6, 'Badewanne'),
      );
      break;
    }
    case 'police': {
      // EG: Reception desk + holding cell wall & bars
      colliders.push(
        makeBoxCollider(-2.8, -0.5, 3.5, 0.95, 0, 1.4, 'Empfangstresen'),
        makeCollider(0.25, 0.45, -hd, -0.8, 0, 2.95, 'Zellenwand'),
        makeCollider(0.25, 3.7, -0.95, -0.75, 0, 2.95, 'Zellengitter'),
        makeBoxCollider(2.45, -4.25, 2.1, 0.85, 0, 1.2, 'Zellenpritsche'),
        // OG: Detectives briefing table + captain desk + cabinets
        makeBoxCollider(-3.2, -2.8, 2.6, 1.3, 3.1, 4.3, 'Besprechungstisch'),
        makeBoxCollider(-3.6, 2.6, 2.1, 0.95, 3.1, 4.3, 'Reviertisch'),
        makeBoxCollider(1.4, -4.45, 2.4, 0.7, 3.1, 5.1, 'Aktenschränke'),
      );
      break;
    }
    case 'civic': {
      // EG: Marble columns + reception desk
      colliders.push(
        makeBoxCollider(0, -3.3, 4.4, 1.0, 0, 1.4, 'Rathaus-Empfang'),
        makeBoxCollider(-2.4, 1.4, 0.65, 0.65, 0, 2.95, 'Marmorsäule'),
        makeBoxCollider(2.1, 1.4, 0.65, 0.65, 0, 2.95, 'Marmorsäule'),
        // OG: Atrium gallery parapet surrounding center void (-1.9..1.9, -0.4..4.9) + Council desk
        makeCollider(-2.05, 2.05, -0.55, -0.35, 2.95, 4.6, 'Atrium-Brüstung Nord'),
        makeCollider(-2.05, -1.85, -0.55, hd, 2.95, 4.6, 'Atrium-Brüstung West'),
        makeCollider(1.85, 2.05, -0.55, hd, 2.95, 4.6, 'Atrium-Brüstung Ost'),
        makeBoxCollider(-0.5, -3.2, 4.6, 1.15, 3.1, 4.4, 'Ratstisch OG'),
      );
      break;
    }
    case 'shop': {
      // EG: Checkout counter + display tables + side clothing/fish racks
      colliders.push(
        makeBoxCollider(-0.5, -3.4, 3.4, 0.95, 0, 1.4, 'Kassentresen'),
        makeBoxCollider(-3.9, -0.4, 1.1, 3.0, 0, 1.8, 'Warenregal West'),
        makeBoxCollider(1.8, 0.2, 1.1, 2.6, 0, 1.8, 'Auslagetisch'),
        // OG: Stockroom shelving + packing table
        makeBoxCollider(-4.4, -2.0, 1.2, 4.4, 3.1, 5.2, 'Lagerregal West'),
        makeBoxCollider(-0.6, -2.6, 2.2, 1.1, 3.1, 4.3, 'Packtisch OG'),
      );
      break;
    }
    case 'motel': {
      // EG: Reception desk + vending machine + ground lounge sofa
      colliders.push(
        makeBoxCollider(-2.8, -3.3, 3.6, 0.95, 0, 1.4, 'Motel-Rezeption'),
        makeBoxCollider(-5.3, 2.2, 0.85, 1.1, 0, 2.2, 'Getränkeautomat'),
        makeBoxCollider(1.6, -1.2, 1.9, 0.95, 0, 1.1, 'Lobby-Sofa'),
        // OG: Guest Suite Partition (doorway at x=-1.1..+0.4) + Deluxe Double Bed
        makeCollider(-5.85, -1.1, 0.6, 0.8, 3.1, 6.2, 'Zimmerwand OG West'),
        makeCollider(0.4, 3.7, 0.6, 0.8, 3.1, 6.2, 'Zimmerwand OG Ost'),
        makeBoxCollider(-3.6, -3.1, 2.2, 2.4, 3.1, 4.4, 'Suite-Bett OG'),
        makeBoxCollider(1.4, -3.6, 1.6, 0.75, 3.1, 4.4, 'Minibar-Kommode OG'),
      );
      break;
    }
    case 'clinic': {
      // EG: Reception desk + exam bed + medicine cabinet
      colliders.push(
        makeBoxCollider(-3.1, -3.2, 3.4, 0.95, 0, 1.4, 'Klinik-Anmeldung'),
        makeBoxCollider(1.4, -2.6, 2.2, 1.15, 0, 1.2, 'Untersuchungsliege'),
        makeBoxCollider(1.8, 1.6, 1.9, 0.65, 0, 1.0, 'Wartebank'),
        // OG: Recovery ward beds & lab desk
        makeBoxCollider(-4.1, -3.2, 2.1, 1.15, 3.1, 4.3, 'Krankenbett 1'),
        makeBoxCollider(-4.1, 0.4, 2.1, 1.15, 3.1, 4.3, 'Krankenbett 2'),
        makeBoxCollider(1.2, -3.4, 2.1, 0.9, 3.1, 4.3, 'Labortisch OG'),
      );
      break;
    }
    case 'cafe': {
      // 1-story cozy espresso bar & bistro tables
      colliders.push(
        makeBoxCollider(-2.6, -3.2, 4.6, 1.05, 0, 1.4, 'Espressotheke'),
        makeBoxCollider(3.4, -2.2, 1.35, 1.35, 0, 1.1, 'Bistrotisch 1'),
        makeBoxCollider(3.4, 1.6, 1.35, 1.35, 0, 1.1, 'Bistrotisch 2'),
        makeBoxCollider(-3.4, 1.4, 1.35, 1.35, 0, 1.1, 'Bistrotisch 3'),
      );
      break;
    }
    case 'cabin': {
      // 1-story forest cabin: stone fireplace, cot, workbench
      colliders.push(
        makeBoxCollider(0, -4.35, 1.9, 1.15, 0, 3.6, 'Steinkamin'),
        makeBoxCollider(-3.8, -2.9, 2.1, 1.1, 0, 1.1, 'Holzbett'),
        makeBoxCollider(3.6, -2.9, 2.2, 0.95, 0, 1.3, 'Werkbank'),
        makeBoxCollider(-3.4, 1.4, 1.2, 1.2, 0, 1.1, 'Lesetisch'),
      );
      break;
    }
  }

  return colliders;
}
