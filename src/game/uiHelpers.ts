import type {
  ConsumableItem,
  DistrictId,
  HudScale,
  KeyAction,
  KeyBindings,
  WeaponItem,
} from '../types/game';
import { WEAPON_SHOP_ITEMS } from './worldData';

export type PoiCategory = 'shop' | 'infra' | 'blackmarket' | 'landmark';

export interface MapPoi {
  id: string;
  name: string;
  subtitle: string;
  category: PoiCategory;
  district: DistrictId;
  x: number;
  z: number;
  underground?: boolean;
  color: string;
  shortCode: string;
}

export interface MapWaypoint {
  id: string;
  label: string;
  x: number;
  z: number;
  color?: string;
}

export const OAKBRIDGE_POIS: readonly MapPoi[] = [
  {
    id: 'poi-schwarzmarkt-entry',
    name: 'Schwarzmarkt-Aufzug',
    subtitle: 'Offener Container · Van nach unten fahren',
    category: 'blackmarket',
    district: 'hafenviertel',
    x: 104,
    z: 54,
    color: '#4ade80',
    shortCode: 'S',
  },
  {
    id: 'poi-autoshop',
    name: 'Autowerkstatt Ost',
    subtitle: 'Kfz-Meister Karl · Van-Upgrades',
    category: 'blackmarket',
    district: 'hafenviertel',
    x: 102,
    z: -39.25,
    color: '#f97316',
    shortCode: 'W',
  },
  {
    id: 'poi-fishshop',
    name: 'Fischladen',
    subtitle: 'Hafen-Wahrzeichen',
    category: 'shop',
    district: 'hafenviertel',
    x: 102,
    z: 10.75,
    color: '#38bdf8',
    shortCode: 'F',
  },
  {
    id: 'poi-gas-northwood',
    name: 'Tankstelle Northwood',
    subtitle: 'Getränke, Snacks & Zigaretten',
    category: 'shop',
    district: 'pinehurst',
    x: 16.8,
    z: -79.0,
    color: '#ef4444',
    shortCode: 'T',
  },
  {
    id: 'poi-gas-westside',
    name: 'Tankstelle Westside',
    subtitle: 'Getränke, Snacks & Zigaretten',
    category: 'shop',
    district: 'maple_heights',
    x: -76,
    z: 10.4,
    color: '#ef4444',
    shortCode: 'T',
  },
  {
    id: 'poi-gas-southbridge',
    name: 'Tankstelle Southbridge',
    subtitle: 'Getränke, Snacks & Zigaretten',
    category: 'shop',
    district: 'rustmill',
    x: -24,
    z: 83.75,
    color: '#ef4444',
    shortCode: 'T',
  },
  {
    id: 'poi-cafe-downtown',
    name: 'Café Downtown',
    subtitle: 'Treffpunkt im Zentrum',
    category: 'shop',
    district: 'marktplatz',
    x: -11,
    z: 10.2,
    color: '#d97706',
    shortCode: 'C',
  },
  {
    id: 'poi-cafe-southbridge',
    name: 'Café Southbridge',
    subtitle: 'Blick auf die Flussschleife',
    category: 'shop',
    district: 'rustmill',
    x: 14,
    z: 84.2,
    color: '#d97706',
    shortCode: 'C',
  },
  {
    id: 'poi-clothing',
    name: 'Klamottenladen',
    subtitle: 'Innenstadt-Boutique',
    category: 'shop',
    district: 'marktplatz',
    x: 16,
    z: 10.2,
    color: '#a855f7',
    shortCode: 'K',
  },
  {
    id: 'poi-police',
    name: 'Polizeirevier',
    subtitle: 'Streifen-Zentrale Downtown',
    category: 'infra',
    district: 'marktplatz',
    x: -10,
    z: -14.2,
    color: '#3b82f6',
    shortCode: 'P',
  },
  {
    id: 'poi-cityhall',
    name: 'Rathaus',
    subtitle: 'Oakbridge Stadtverwaltung',
    category: 'infra',
    district: 'marktplatz',
    x: 16.5,
    z: -14.2,
    color: '#14b8a6',
    shortCode: 'R',
  },
  {
    id: 'poi-hospital',
    name: 'Krankenhaus',
    subtitle: 'Klinikum Westside',
    category: 'infra',
    district: 'maple_heights',
    x: -82,
    z: -14.4,
    color: '#f87171',
    shortCode: '+',
  },
  {
    id: 'poi-motel',
    name: 'Motel Northwood',
    subtitle: 'Günstige Absteige im Norden',
    category: 'landmark',
    district: 'pinehurst',
    x: 12,
    z: -112,
    color: '#f472b6',
    shortCode: 'M',
  },
  {
    id: 'poi-watertower',
    name: 'Wasserturm',
    subtitle: 'Aussichtspunkt Nordwest',
    category: 'landmark',
    district: 'pinehurst',
    x: -70,
    z: -110,
    color: '#94a3b8',
    shortCode: 'WT',
  },
  {
    id: 'poi-pier',
    name: 'Marina-Pier & Fischkutter',
    subtitle: 'Zentraler Holzpier, Segelboot & Hafen-Kiosk',
    category: 'landmark',
    district: 'hafenviertel',
    x: 142,
    z: 23,
    color: '#fb923c',
    shortCode: 'MP',
  },
  {
    id: 'poi-cargo-pier',
    name: 'Frachtpier & Portalkran',
    subtitle: 'Schwerlast-Pier & Frachtschiff MS Oakbridge',
    category: 'landmark',
    district: 'hafenviertel',
    x: 142,
    z: -25,
    color: '#f59e0b',
    shortCode: 'FP',
  },
  {
    id: 'poi-lighthouse',
    name: 'Leuchtturm Osthafen',
    subtitle: 'Südmole & Hafeneinfahrt',
    category: 'landmark',
    district: 'hafenviertel',
    x: 145,
    z: 81,
    color: '#ef4444',
    shortCode: 'LT',
  },
  // Underground POIs
  {
    id: 'poi-kroll',
    name: 'Dr. Kroll · Organ-Ankauf',
    subtitle: 'Untergrund Schwarzmarkt-Halle',
    category: 'blackmarket',
    district: 'kanalisation',
    x: -7.6,
    z: -67.5,
    underground: true,
    color: '#4ade80',
    shortCode: 'OK',
  },
  {
    id: 'poi-marco',
    name: 'Marco · Hehler (Wertsachen)',
    subtitle: 'Schmuck, TV & Beute verkaufen',
    category: 'blackmarket',
    district: 'kanalisation',
    x: 0,
    z: -67.5,
    underground: true,
    color: '#f59e0b',
    shortCode: 'HH',
  },
  {
    id: 'poi-viktor',
    name: 'Viktor · Waffenhändler',
    subtitle: 'Untergrund Schwarzmarkt-Halle',
    category: 'blackmarket',
    district: 'kanalisation',
    x: 7.6,
    z: -67.5,
    underground: true,
    color: '#fbbf24',
    shortCode: 'VH',
  },
];

export const POI_CATEGORY_LABELS: Record<'all' | PoiCategory, string> = {
  all: 'Alle',
  blackmarket: 'Schwarzmarkt',
  shop: 'Läden',
  infra: 'Stadt',
  landmark: 'Orte',
};

export function getDistanceMeters(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

export function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

/**
 * Computes 8-point cardinal direction from world delta (dx, dz), where -Z is North and +X is East.
 */
export function getCompassLabelFromDelta(dx: number, dz: number): string {
  if (Math.hypot(dx, dz) < 0.01) return 'HIER';
  const angle = Math.atan2(dx, -dz); // 0 = N, PI/2 = E, PI = S, -PI/2 = W
  const octant = Math.round(angle / (Math.PI / 4));
  const labels = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
  return labels[((octant % 8) + 8) % 8];
}

export function getCompassLabelFromYaw(yaw: number): string {
  // Player yaw: 0 faces -Z (North) or +Z? In Oakbridge map svg, deg = (-yaw*180)/PI + 180
  // so forward vector matches sin(yaw), cos(yaw)
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  return getCompassLabelFromDelta(dx, dz);
}

export function getNearestPoi(
  x: number,
  z: number,
  category: PoiCategory,
  underground = false,
): MapPoi | null {
  let best: MapPoi | null = null;
  let bestDist = Infinity;
  for (const poi of OAKBRIDGE_POIS) {
    if (Boolean(poi.underground) !== underground) continue;
    if (poi.category !== category) continue;
    const d = getDistanceMeters(x, z, poi.x, poi.z);
    if (d < bestDist) {
      bestDist = d;
      best = poi;
    }
  }
  return best;
}

export function filterMapPois(
  category: 'all' | PoiCategory,
  search: string,
  underground: boolean,
): MapPoi[] {
  const q = search.trim().toLowerCase();
  return OAKBRIDGE_POIS.filter((poi) => {
    if (Boolean(poi.underground) !== underground) return false;
    if (category !== 'all' && poi.category !== category) return false;
    if (!q) return true;
    return (
      poi.name.toLowerCase().includes(q) ||
      poi.subtitle.toLowerCase().includes(q)
    );
  });
}

export interface WeaponStatBars {
  damage: number; // 0..100
  range: number; // 0..100
  speed: number; // 0..100
}

export function getWeaponStatBars(item: WeaponItem): WeaponStatBars {
  if (item.isGear) {
    return { damage: 0, range: 0, speed: 95 };
  }
  if (item.isAttachment) {
    return { damage: 70, range: 85, speed: 90 };
  }
  const damage = item.hitsToKnockout <= 1 ? 100 : item.isRanged ? 88 : 65;
  const range = Math.max(15, Math.min(100, Math.round((item.range / 18) * 100)));
  const cd = item.cooldown ?? 0.55;
  const speed = Math.max(20, Math.min(100, Math.round((1.15 - cd) / 0.85 * 100)));
  return { damage, range, speed };
}

export function getWeaponSummaryForId(id: string | null): string {
  if (!id) return 'Nahkampf · Schnell & lautlos';
  const item = WEAPON_SHOP_ITEMS.find((w) => w.id === id);
  if (!item) return 'Bereit';
  return item.effectLabel;
}

export function canBulkBuyConsumable(
  cash: number,
  item: ConsumableItem,
  quantity: number,
): boolean {
  if (quantity <= 0 || !Number.isInteger(quantity)) return false;
  return cash >= item.price * quantity;
}

export function getHudScaleFactor(scale: HudScale | undefined): number {
  if (scale === 'compact') return 0.9;
  if (scale === 'large') return 1.1;
  return 1.0;
}

export function findKeyBindingConflicts(bindings: KeyBindings): Partial<Record<KeyAction, KeyAction[]>> {
  const byCode = new Map<string, KeyAction[]>();
  for (const [action, code] of Object.entries(bindings) as [KeyAction, string][]) {
    if (!code) continue;
    const list = byCode.get(code) ?? [];
    list.push(action);
    byCode.set(code, list);
  }
  const conflicts: Partial<Record<KeyAction, KeyAction[]>> = {};
  for (const list of byCode.values()) {
    if (list.length > 1) {
      for (const action of list) {
        conflicts[action] = list.filter((a) => a !== action);
      }
    }
  }
  return conflicts;
}

export function sanitizeHudScale(raw: unknown): HudScale {
  return raw === 'compact' || raw === 'large' || raw === 'normal' ? raw : 'normal';
}

export function getMapCoord(wx: number, wz: number, w: number, h: number): { x: number; y: number } {
  return {
    x: ((wx + 174) / 348) * w,
    y: ((wz + 138) / 276) * h,
  };
}

export function mapSvgClickToWorld(
  normX: number,
  normY: number,
  isUnderground: boolean,
): { x: number; z: number } {
  const cx = Math.max(0, Math.min(1, normX));
  const cy = Math.max(0, Math.min(1, normY));
  if (isUnderground) {
    return {
      x: cx * 48 - 17,
      z: cy * 68 - 78,
    };
  }
  return {
    x: cx * 348 - 174,
    z: cy * 276 - 138,
  };
}
