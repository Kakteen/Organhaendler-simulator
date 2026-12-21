import type {
  DistrictId,
  StolenValuableItem,
  ValuableVisualKind,
  WealthTier,
} from '../types/game';
import { BUILDING_INTERIOR_Y, BUILDING_SECOND_FLOOR_OFFSET_Y } from './buildingInteriorLayout';

export const MAX_STOLEN_VALUABLES = 5;
export const FRIDGE_BEER_COUNT = 2;

export interface ValuableCatalogEntry {
  id: string;
  name: string;
  value: number;
  visualKind: ValuableVisualKind;
}

export const POOR_VALUABLES: ReadonlyArray<ValuableCatalogEntry> = [
  { id: 'val-costume-jewelry', name: 'Modeschmuck', value: 45, visualKind: 'jewelry' },
  { id: 'val-old-radio', name: 'Altes Radio', value: 55, visualKind: 'radio' },
  { id: 'val-copper-vase', name: 'Kupfervase', value: 50, visualKind: 'vase' },
  { id: 'val-cheap-watch', name: 'Armbanduhr', value: 60, visualKind: 'watch' },
  { id: 'val-small-tv', name: 'Röhrenfernseher', value: 65, visualKind: 'tv' },
];

export const MIDDLE_VALUABLES: ReadonlyArray<ValuableCatalogEntry> = [
  { id: 'val-tv', name: 'Fernseher', value: 180, visualKind: 'tv' },
  { id: 'val-jewelry-box', name: 'Schmuckkästchen', value: 175, visualKind: 'jewelry' },
  { id: 'val-camera', name: 'Digitalkamera', value: 145, visualKind: 'camera' },
  { id: 'val-console', name: 'Spielkonsole', value: 165, visualKind: 'console' },
  { id: 'val-laptop', name: 'Laptop', value: 195, visualKind: 'laptop' },
  { id: 'val-silver-watch', name: 'Silberuhr', value: 155, visualKind: 'watch' },
];

export const RICH_VALUABLES: ReadonlyArray<ValuableCatalogEntry> = [
  { id: 'val-diamond-ring', name: 'Diamantring', value: 460, visualKind: 'jewelry' },
  { id: 'val-gold-bar', name: 'Goldbarren', value: 420, visualKind: 'gold' },
  { id: 'val-luxury-watch', name: 'Luxusuhr', value: 380, visualKind: 'watch' },
  { id: 'val-gold-jewelry', name: 'Goldschmuck', value: 340, visualKind: 'jewelry' },
  { id: 'val-4k-tv', name: '4K-Fernseher', value: 320, visualKind: 'tv' },
  { id: 'val-painting', name: 'Gemälde', value: 290, visualKind: 'art' },
  { id: 'val-pro-laptop', name: 'High-End Laptop', value: 265, visualKind: 'laptop' },
];

export interface ValuableSlotAnchor {
  slotIndex: number;
  label: string;
  x: number;
  y: number;
  z: number;
  /** Surface Y where the 3D prop rests (relative to building interior Y). */
  surfaceOffsetY: number;
}

export const HOME_VALUABLE_SLOTS: ReadonlyArray<ValuableSlotAnchor> = [
  {
    slotIndex: 0,
    label: 'Couchtisch',
    x: -3.55,
    y: BUILDING_INTERIOR_Y,
    z: 0.75,
    surfaceOffsetY: 0.44,
  },
  {
    slotIndex: 1,
    label: 'TV-Konsole',
    x: -3.55,
    y: BUILDING_INTERIOR_Y,
    z: -0.75,
    surfaceOffsetY: 0.52,
  },
  {
    slotIndex: 2,
    label: 'Esstisch',
    x: -2.2,
    y: BUILDING_INTERIOR_Y,
    z: -3.25,
    surfaceOffsetY: 0.8,
  },
  {
    slotIndex: 3,
    label: 'Küchenzeile',
    x: -5.25,
    y: BUILDING_INTERIOR_Y,
    z: -2.65,
    surfaceOffsetY: 0.96,
  },
  {
    slotIndex: 4,
    label: 'Kommode (OG)',
    x: -2.7,
    y: BUILDING_INTERIOR_Y + BUILDING_SECOND_FLOOR_OFFSET_Y,
    z: -4.45,
    surfaceOffsetY: BUILDING_SECOND_FLOOR_OFFSET_Y + 0.88,
  },
  {
    slotIndex: 5,
    label: 'Sideboard (OG)',
    x: -0.35,
    y: BUILDING_INTERIOR_Y + BUILDING_SECOND_FLOOR_OFFSET_Y,
    z: -4.55,
    surfaceOffsetY: BUILDING_SECOND_FLOOR_OFFSET_Y + 0.76,
  },
];

export const HOME_FRIDGE_INTERACT_POS = {
  x: -4.55,
  y: BUILDING_INTERIOR_Y,
  z: -4.45,
} as const;

export const HOME_SHELF_CASH_INTERACT_POS = {
  x: 1.25,
  y: BUILDING_INTERIOR_Y,
  z: -4.25,
} as const;

export interface HouseValuableSpawn {
  uid: string;
  slotIndex: number;
  slotLabel: string;
  x: number;
  y: number;
  z: number;
  item: StolenValuableItem;
}

export function getHouseWealthTier(district: DistrictId): WealthTier {
  if (district === 'rustmill' || district === 'marktplatz') return 'rich';
  if (district === 'pinehurst') return 'poor';
  return 'middle';
}

export function getHouseShelfCashAmount(
  wealthTier: WealthTier,
  houseIndex: number,
): number {
  const variance = Math.abs(houseIndex * 17 + 11) % 3;
  if (wealthTier === 'rich') return [190, 235, 280][variance];
  if (wealthTier === 'middle') return [95, 120, 145][variance];
  return [35, 50, 65][variance];
}

function deterministicRand(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export const WEALTH_TIER_TOTAL_VALUE: Readonly<Record<WealthTier, number>> = {
  rich: 300,
  middle: 200,
  poor: 100,
};

/**
 * Generates deterministic valuables for a private house based on wealth tier:
 * - poor: 1–2 items totaling exactly $100
 * - middle: 3–4 items totaling exactly $200
 * - rich: 5–6 items totaling exactly $300
 */
export function generateHouseValuables(
  doorId: string,
  houseName: string,
  wealthTier: WealthTier,
  houseIndex: number,
): HouseValuableSpawn[] {
  const pool =
    wealthTier === 'rich'
      ? RICH_VALUABLES
      : wealthTier === 'middle'
        ? MIDDLE_VALUABLES
        : POOR_VALUABLES;

  const rCount = deterministicRand(houseIndex * 3.7 + 1.9);
  const count =
    wealthTier === 'rich'
      ? rCount > 0.4 ? 6 : 5
      : wealthTier === 'middle'
        ? rCount > 0.45 ? 4 : 3
        : rCount > 0.5 ? 2 : 1;

  // Deterministic slot ordering per house so poor houses vary where items appear
  const slotIndices = HOME_VALUABLE_SLOTS.map((s) => s.slotIndex);
  for (let i = slotIndices.length - 1; i > 0; i--) {
    const j = Math.floor(deterministicRand(houseIndex * 13.1 + i * 5.3) * (i + 1));
    const tmp = slotIndices[i];
    slotIndices[i] = slotIndices[j];
    slotIndices[j] = tmp;
  }

  // Always prefer putting a TV on the TV console slot if picked
  const chosenSlots = slotIndices.slice(0, count);
  const selectedTemplates: ValuableCatalogEntry[] = [];
  for (let i = 0; i < chosenSlots.length; i++) {
    const slotIdx = chosenSlots[i];
    const poolIdx = Math.floor(
      deterministicRand(houseIndex * 19.7 + i * 7.1 + slotIdx) * pool.length,
    );
    const tpl =
      slotIdx === 1 && wealthTier !== 'poor'
        ? (pool.find((p) => p.visualKind === 'tv') ?? pool[poolIdx])
        : pool[poolIdx];
    selectedTemplates.push(tpl);
  }

  // Normalize individual item values so all valuables in the house sum to EXACTLY targetTotal
  const targetTotal = WEALTH_TIER_TOTAL_VALUE[wealthTier];
  const rawSum = selectedTemplates.reduce((sum, t) => sum + t.value, 0) || 1;
  const values = selectedTemplates.map((t) =>
    Math.max(5, Math.round((t.value / rawSum) * targetTotal)),
  );
  let diff = targetTotal - values.reduce((sum, v) => sum + v, 0);
  // Distribute rounding remainder cleanly across items (staying >= 5)
  let guard = 0;
  while (diff !== 0 && guard < 200) {
    const idx = guard % values.length;
    if (diff > 0) {
      values[idx] += 1;
      diff -= 1;
    } else if (values[idx] > 5) {
      values[idx] -= 1;
      diff += 1;
    }
    guard += 1;
  }

  const spawns: HouseValuableSpawn[] = [];
  for (let i = 0; i < chosenSlots.length; i++) {
    const slotIdx = chosenSlots[i];
    const slot = HOME_VALUABLE_SLOTS[slotIdx];
    const tpl = selectedTemplates[i];
    const uid = `${doorId}-val-${slotIdx}`;
    spawns.push({
      uid,
      slotIndex: slotIdx,
      slotLabel: slot.label,
      x: slot.x,
      y: slot.y,
      z: slot.z,
      item: {
        uid,
        templateId: tpl.id,
        name: tpl.name,
        value: values[i],
        sourceName: houseName,
        wealthTier,
        visualKind: tpl.visualKind,
      },
    });
  }

  return spawns;
}

export function canTakeStolenValuable(currentCount: number): boolean {
  return currentCount < MAX_STOLEN_VALUABLES;
}

export function addStolenValuable(
  valuables: readonly StolenValuableItem[],
  item: StolenValuableItem,
): { ok: boolean; valuables: StolenValuableItem[] } {
  if (!canTakeStolenValuable(valuables.length)) {
    return { ok: false, valuables: [...valuables] };
  }
  if (valuables.some((v) => v.uid === item.uid)) {
    return { ok: false, valuables: [...valuables] };
  }
  return { ok: true, valuables: [...valuables, item] };
}

export function sellStolenValuable(
  valuables: readonly StolenValuableItem[],
  cash: number,
  uid: string,
): { ok: boolean; cash: number; gained: number; valuables: StolenValuableItem[]; soldItem: StolenValuableItem | null } {
  const target = valuables.find((v) => v.uid === uid);
  if (!target) {
    return { ok: false, cash, gained: 0, valuables: [...valuables], soldItem: null };
  }
  return {
    ok: true,
    cash: cash + target.value,
    gained: target.value,
    valuables: valuables.filter((v) => v.uid !== uid),
    soldItem: target,
  };
}

export function sellAllStolenValuables(
  valuables: readonly StolenValuableItem[],
  cash: number,
): { ok: boolean; cash: number; gained: number; count: number; valuables: StolenValuableItem[] } {
  if (valuables.length === 0) {
    return { ok: false, cash, gained: 0, count: 0, valuables: [] };
  }
  const gained = valuables.reduce((sum, v) => sum + v.value, 0);
  return {
    ok: true,
    cash: cash + gained,
    gained,
    count: valuables.length,
    valuables: [],
  };
}
