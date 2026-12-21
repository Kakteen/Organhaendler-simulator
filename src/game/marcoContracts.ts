import type {
  MarcoContractItemKind,
  MarcoContractState,
  MarcoSpecialContract,
} from '../types/game';
import {
  BUILDING_INTERIOR_Y,
  BUILDING_SECOND_FLOOR_OFFSET_Y,
} from './buildingInteriorLayout';
import type { BuildingDoorDef } from './buildingDoors';
import type { MapWaypoint } from './uiHelpers';
import { DISTRICTS } from './worldData';

export const MARCO_CONTRACT_COOLDOWN_MS = 20 * 60 * 1000; // 20 real-time minutes
export const MARCO_CONTRACT_MIN_REWARD = 350;

export interface ContractHidingSpot {
  id: string;
  label: string;
  /** World-relative prop placement inside the `home` interior group (x, y offset from BUILDING_INTERIOR_Y, z). */
  propX: number;
  propOffsetY: number;
  propZ: number;
  /** Player interaction anchor (floor Y is absolute world Y). */
  interactX: number;
  interactY: number;
  interactZ: number;
}

/**
 * Discreet hiding spots inside every private house (`home` template):
 * on shelves, under the upstairs bed, on the sideboard, or tucked in the kitchen corner.
 */
export const HOME_CONTRACT_HIDING_SPOTS: ReadonlyArray<ContractHidingSpot> = [
  {
    id: 'shelf_eg_bottom',
    label: 'Unteres Regalbrett (EG)',
    propX: 1.56,
    propOffsetY: 0.585,
    propZ: -4.64,
    interactX: 1.65,
    interactY: BUILDING_INTERIOR_Y,
    interactZ: -4.2,
  },
  {
    id: 'shelf_eg_top',
    label: 'Oberes Regalbrett (EG)',
    propX: 1.56,
    propOffsetY: 1.625,
    propZ: -4.64,
    interactX: 1.65,
    interactY: BUILDING_INTERIOR_Y,
    interactZ: -4.2,
  },
  {
    id: 'under_bed_og',
    label: 'Unter dem Bett (OG)',
    propX: -3.02,
    propOffsetY: BUILDING_SECOND_FLOOR_OFFSET_Y + 0.045,
    propZ: -2.78,
    interactX: -2.55,
    interactY: BUILDING_INTERIOR_Y + BUILDING_SECOND_FLOOR_OFFSET_Y,
    interactZ: -2.78,
  },
  {
    id: 'sideboard_og',
    label: 'Sideboard (OG)',
    propX: -0.02,
    propOffsetY: BUILDING_SECOND_FLOOR_OFFSET_Y + 0.795,
    propZ: -4.46,
    interactX: -0.25,
    interactY: BUILDING_INTERIOR_Y + BUILDING_SECOND_FLOOR_OFFSET_Y,
    interactZ: -3.95,
  },
  {
    id: 'kitchen_corner_eg',
    label: 'Küchenzeile (EG)',
    propX: -5.24,
    propOffsetY: 0.995,
    propZ: -1.78,
    interactX: -4.45,
    interactY: BUILDING_INTERIOR_Y,
    interactZ: -1.85,
  },
];

export const HOME_CONTRACT_ITEM_POS = {
  x: HOME_CONTRACT_HIDING_SPOTS[0].interactX,
  y: HOME_CONTRACT_HIDING_SPOTS[0].interactY,
  z: HOME_CONTRACT_HIDING_SPOTS[0].interactZ,
} as const;

export function getContractHidingSpot(contractId: string): ContractHidingSpot {
  let hash = 0;
  for (let i = 0; i < contractId.length; i++) {
    hash = (hash * 31 + contractId.charCodeAt(i)) >>> 0;
  }
  return HOME_CONTRACT_HIDING_SPOTS[hash % HOME_CONTRACT_HIDING_SPOTS.length];
}

interface ContractTemplate {
  id: string;
  title: string;
  itemName: string;
  itemKind: MarcoContractItemKind;
  description: string;
  minReward: number;
  maxReward: number;
}

export const MARCO_CONTRACT_TEMPLATES: ReadonlyArray<ContractTemplate> = [
  {
    id: 'secret-usb',
    title: 'Verschlüsselte Daten',
    itemName: 'Geheimer USB-Stick',
    itemKind: 'usb',
    description: 'Auf dem Stick liegen brisante Geheimdaten. Hol ihn unauffällig raus.',
    minReward: 420,
    maxReward: 540,
  },
  {
    id: 'encrypted-hdd',
    title: 'Kundenarchiv',
    itemName: 'Verschlüsselte Festplatte',
    itemKind: 'hdd',
    description: 'Eine schwarze Festplatte mit vertraulichen Listen und Konten.',
    minReward: 470,
    maxReward: 620,
  },
  {
    id: 'blackmail-dossier',
    title: 'Brisante Akte',
    itemName: 'Streng geheime Akte',
    itemKind: 'dossier',
    description: 'Eine rote Mappe mit kompromittierenden Unterlagen für einen Käufer.',
    minReward: 380,
    maxReward: 500,
  },
  {
    id: 'proto-chip',
    title: 'Labor-Diebstahl',
    itemName: 'Prototyp-Mikrochip',
    itemKind: 'chip',
    description: 'Ein winziger Spezialchip — mein Auftraggeber zahlt Spitzenpreise dafür.',
    minReward: 500,
    maxReward: 660,
  },
  {
    id: 'cipher-notebook',
    title: 'Tresor-Codes',
    itemName: 'Geheimcode-Notizbuch',
    itemKind: 'notebook',
    description: 'Darin stehen Zugangsdaten und Kombinationen für den ganzen Bezirk.',
    minReward: 350,
    maxReward: 460,
  },
  {
    id: 'vault-blueprint',
    title: 'Sicherheitsplan',
    itemName: 'Tresor-Bauplan',
    itemKind: 'blueprint',
    description: 'Technische Zeichnungen der Alarmanlage und der Tresorräume.',
    minReward: 410,
    maxReward: 560,
  },
  {
    id: 'ledger-book',
    title: 'Schattenbuchhaltung',
    itemName: 'Schwarzgeld-Hauptbuch',
    itemKind: 'dossier',
    description: 'Alle Namen, Summen und Verstecke in einem einzigen Buch.',
    minReward: 450,
    maxReward: 600,
  },
];

export function createInitialMarcoContractState(): MarcoContractState {
  return {
    activeContract: null,
    nextAvailableAt: 0,
    completedCount: 0,
  };
}

export function sanitizeMarcoContractState(raw: unknown): MarcoContractState {
  if (!raw || typeof raw !== 'object') return createInitialMarcoContractState();
  const r = raw as Partial<MarcoContractState>;
  const completedCount =
    typeof r.completedCount === 'number' && Number.isFinite(r.completedCount) && r.completedCount >= 0
      ? Math.floor(r.completedCount)
      : 0;
  const nextAvailableAt =
    typeof r.nextAvailableAt === 'number' && Number.isFinite(r.nextAvailableAt) && r.nextAvailableAt >= 0
      ? r.nextAvailableAt
      : 0;
  let activeContract: MarcoSpecialContract | null = null;
  if (r.activeContract && typeof r.activeContract === 'object') {
    const c = r.activeContract as Partial<MarcoSpecialContract>;
    if (
      typeof c.id === 'string' &&
      typeof c.targetDoorId === 'string' &&
      typeof c.itemName === 'string' &&
      typeof c.targetHouseName === 'string' &&
      typeof c.targetX === 'number' &&
      typeof c.targetZ === 'number' &&
      typeof c.reward === 'number' &&
      (c.status === 'available' || c.status === 'accepted' || c.status === 'collected')
    ) {
      activeContract = {
        id: c.id,
        title: typeof c.title === 'string' ? c.title : 'Besonderer Auftrag',
        description: typeof c.description === 'string' ? c.description : '',
        itemName: c.itemName,
        itemKind:
          c.itemKind === 'usb' ||
          c.itemKind === 'hdd' ||
          c.itemKind === 'dossier' ||
          c.itemKind === 'chip' ||
          c.itemKind === 'notebook' ||
          c.itemKind === 'blueprint'
            ? c.itemKind
            : 'usb',
        reward: Math.max(MARCO_CONTRACT_MIN_REWARD, Math.round(c.reward)),
        targetDoorId: c.targetDoorId,
        targetHouseName: c.targetHouseName,
        targetDistrictName:
          typeof c.targetDistrictName === 'string' ? c.targetDistrictName : 'Oakbridge',
        targetX: c.targetX,
        targetZ: c.targetZ,
        status: c.status,
        createdAt: typeof c.createdAt === 'number' ? c.createdAt : 0,
      };
    }
  }
  return {
    activeContract,
    nextAvailableAt,
    completedCount,
    lastHouseId: typeof r.lastHouseId === 'string' ? r.lastHouseId : undefined,
  };
}

export function canOfferNewMarcoContract(
  state: MarcoContractState,
  nowMs: number,
): boolean {
  return !state.activeContract && nowMs >= state.nextAvailableAt;
}

export function getMarcoContractCooldownRemainingMs(
  state: MarcoContractState,
  nowMs: number,
): number {
  if (state.activeContract) return 0;
  return Math.max(0, state.nextAvailableAt - nowMs);
}

export function formatContractCooldown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function generateMarcoSpecialContract(
  doors: readonly BuildingDoorDef[],
  nowMs: number,
  seedIndex: number,
  excludeDoorId?: string,
  randFn: () => number = Math.random,
): MarcoSpecialContract {
  const homes = doors.filter((d) => !d.isPublic && d.template === 'home');
  if (homes.length === 0) {
    throw new Error('No private houses available for Marco special contract');
  }
  const candidates =
    homes.length > 1 && excludeDoorId
      ? homes.filter((h) => h.id !== excludeDoorId)
      : homes;
  const house = candidates[Math.floor(randFn() * candidates.length) % candidates.length];
  const tpl =
    MARCO_CONTRACT_TEMPLATES[
      Math.floor(randFn() * MARCO_CONTRACT_TEMPLATES.length) % MARCO_CONTRACT_TEMPLATES.length
    ];
  const rawReward =
    tpl.minReward + Math.round(randFn() * (tpl.maxReward - tpl.minReward) / 10) * 10;
  const reward = Math.max(MARCO_CONTRACT_MIN_REWARD, rawReward);
  const districtInfo = DISTRICTS.find((d) => d.id === house.district);

  return {
    id: `marco-${seedIndex}-${tpl.id}-${house.id}`,
    title: tpl.title,
    description: tpl.description,
    itemName: tpl.itemName,
    itemKind: tpl.itemKind,
    reward,
    targetDoorId: house.id,
    targetHouseName: house.name,
    targetDistrictName: districtInfo?.name ?? 'Oakbridge',
    targetX: house.doorX,
    targetZ: house.doorZ,
    status: 'available',
    createdAt: nowMs,
  };
}

export function ensureMarcoContractReady(
  state: MarcoContractState,
  doors: readonly BuildingDoorDef[],
  nowMs: number,
  randFn: () => number = Math.random,
): MarcoContractState {
  if (!canOfferNewMarcoContract(state, nowMs)) return state;
  const contract = generateMarcoSpecialContract(
    doors,
    nowMs,
    state.completedCount + 1,
    state.lastHouseId,
    randFn,
  );
  return {
    ...state,
    activeContract: contract,
  };
}

export function acceptMarcoContract(state: MarcoContractState): MarcoContractState {
  if (!state.activeContract || state.activeContract.status !== 'available') {
    return state;
  }
  return {
    ...state,
    activeContract: {
      ...state.activeContract,
      status: 'accepted',
    },
  };
}

export function collectMarcoContractItem(
  state: MarcoContractState,
  doorId: string,
): { ok: boolean; state: MarcoContractState; itemName: string } {
  const c = state.activeContract;
  if (!c || c.status !== 'accepted' || c.targetDoorId !== doorId) {
    return { ok: false, state, itemName: '' };
  }
  return {
    ok: true,
    state: {
      ...state,
      activeContract: {
        ...c,
        status: 'collected',
      },
    },
    itemName: c.itemName,
  };
}

export function deliverMarcoContract(
  state: MarcoContractState,
  cash: number,
  nowMs: number,
): {
  ok: boolean;
  state: MarcoContractState;
  cash: number;
  reward: number;
  itemName: string;
} {
  const c = state.activeContract;
  if (!c || c.status !== 'collected') {
    return { ok: false, state, cash, reward: 0, itemName: '' };
  }
  const reward = Math.max(MARCO_CONTRACT_MIN_REWARD, c.reward);
  return {
    ok: true,
    cash: cash + reward,
    reward,
    itemName: c.itemName,
    state: {
      activeContract: null,
      nextAvailableAt: nowMs + MARCO_CONTRACT_COOLDOWN_MS,
      completedCount: state.completedCount + 1,
      lastHouseId: c.targetDoorId,
    },
  };
}

export function getMarcoContractWaypoint(
  state: MarcoContractState | undefined,
): MapWaypoint | null {
  const c = state?.activeContract;
  if (!c) return null;
  if (c.status === 'accepted') {
    return {
      id: `marco-target-${c.targetDoorId}`,
      label: `Auftrag: ${c.targetHouseName}`,
      x: c.targetX,
      z: c.targetZ,
      color: '#22d3ee',
    };
  }
  if (c.status === 'collected') {
    return {
      id: 'marco-deliver',
      label: `Marco · ${c.itemName}`,
      x: 0,
      z: -67.5,
      color: '#f59e0b',
    };
  }
  return null;
}
