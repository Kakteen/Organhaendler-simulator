import type { ConsumableItem } from '../types/game';

export const GAS_SHOP_ITEMS: ConsumableItem[] = [
  {
    id: 'item-beer',
    name: 'Bier',
    price: 15,
    category: 'drink',
    description: 'Kaltes Flaschenbier aus dem Getränkekühler der Tankstelle.',
    consumeVerb: 'Trinken',
    effectLabel: 'Erfrischung · +10% Tempo (8s)',
    speedBoostSec: 8,
  },
  {
    id: 'item-cigarettes',
    name: 'Zigaretten',
    price: 18,
    category: 'smoke',
    description: 'Klassische Filterzigaretten direkt von der Kasse.',
    consumeVerb: 'Rauchen',
    effectLabel: 'Rauchpause · Sichtbarer Rauch',
    smokeSec: 5,
  },
  {
    id: 'item-bananas',
    name: 'Bananen',
    price: 8,
    category: 'food',
    description: 'Frische gelbe Bananen aus dem Obstkorb an der Theke.',
    consumeVerb: 'Essen',
    effectLabel: 'Natürliche Energie · +15% Tempo (12s)',
    speedBoostSec: 12,
  },
  {
    id: 'item-donuts',
    name: 'Donuts',
    price: 10,
    category: 'food',
    description: 'Frisch glasierte Donuts aus der Theken-Vitrine.',
    consumeVerb: 'Essen',
    effectLabel: 'Zuckerschub · +15% Tempo (14s)',
    speedBoostSec: 14,
  },
  {
    id: 'item-cola',
    name: 'Cola',
    price: 9,
    category: 'drink',
    description: 'Eisgekühlte Cola-Dose aus der Kühlwand.',
    consumeVerb: 'Trinken',
    effectLabel: 'Koffein-Kick · +15% Tempo (16s)',
    speedBoostSec: 16,
  },
  {
    id: 'item-chips',
    name: 'Chips',
    price: 12,
    category: 'food',
    description: 'Knusprige Paprika-Chips aus dem Snack-Regal.',
    consumeVerb: 'Essen',
    effectLabel: 'Herzhafter Snack · +15% Tempo (10s)',
    speedBoostSec: 10,
  },
];

export function getTotalConsumableCount(consumables: Record<string, number>): number {
  let total = 0;
  for (const key of Object.keys(consumables)) {
    const qty = consumables[key];
    if (typeof qty === 'number' && qty > 0) {
      total += qty;
    }
  }
  return total;
}

export function buyConsumable(
  cash: number,
  consumables: Record<string, number>,
  item: ConsumableItem,
): { ok: boolean; cash: number; consumables: Record<string, number> } {
  if (cash < item.price) {
    return { ok: false, cash, consumables };
  }
  const current = consumables[item.id] ?? 0;
  return {
    ok: true,
    cash: cash - item.price,
    consumables: {
      ...consumables,
      [item.id]: current + 1,
    },
  };
}

export function consumeConsumable(
  consumables: Record<string, number>,
  item: ConsumableItem,
): { ok: boolean; consumables: Record<string, number> } {
  const current = consumables[item.id] ?? 0;
  if (current <= 0) {
    return { ok: false, consumables };
  }
  const nextCount = current - 1;
  const next = { ...consumables };
  if (nextCount <= 0) {
    delete next[item.id];
  } else {
    next[item.id] = nextCount;
  }
  return {
    ok: true,
    consumables: next,
  };
}

const CONSUMABLE_HOTBAR_KEYS: { label: string; code: string }[] = [
  { label: '5', code: 'Digit5' },
  { label: '6', code: 'Digit6' },
  { label: '7', code: 'Digit7' },
  { label: '8', code: 'Digit8' },
  { label: '9', code: 'Digit9' },
  { label: '0', code: 'Digit0' },
];

export interface HotbarConsumableEntry {
  item: ConsumableItem;
  qty: number;
  keyLabel: string;
  keyCode: string;
}

export function getOwnedHotbarConsumables(
  consumables: Record<string, number>,
): HotbarConsumableEntry[] {
  const entries: HotbarConsumableEntry[] = [];
  for (let i = 0; i < GAS_SHOP_ITEMS.length; i++) {
    const item = GAS_SHOP_ITEMS[i];
    const qty = consumables[item.id] ?? 0;
    if (qty > 0) {
      const keyInfo = CONSUMABLE_HOTBAR_KEYS[entries.length];
      if (!keyInfo) break;
      entries.push({
        item,
        qty,
        keyLabel: keyInfo.label,
        keyCode: keyInfo.code,
      });
    }
  }
  return entries;
}

export function getConsumableForHotbarCode(
  consumables: Record<string, number>,
  code: string,
): ConsumableItem | null {
  const entries = getOwnedHotbarConsumables(consumables);
  const match = entries.find((entry) => entry.keyCode === code);
  return match ? match.item : null;
}
