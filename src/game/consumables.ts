import type { ConsumableItem } from '../types/game';

export const GAS_SHOP_ITEMS: ConsumableItem[] = [
  {
    id: 'item-beer',
    name: 'Bier',
    price: 15,
    category: 'drink',
    description:
      'Kaltes Flaschenbier. Heilt 40 HP, verschwimmt die Sicht und verzögert die Steuerung um 0,5s.',
    consumeVerb: 'Trinken',
    effectLabel: '+40 HP · Sicht verschwommen · 0,5s Verzögerung (45s)',
    speedBoostSec: 45,
    healHp: 40,
    drunkSec: 45,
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

export const BEER_INPUT_DELAY_SEC = 0.5;
export const BEER_HEAL_HP = 40;

export function computeDrunkIntensity(
  remainingSec: number,
  totalSec = 45,
): number {
  if (remainingSec <= 0 || totalSec <= 0) return 0;
  const elapsed = Math.max(0, totalSec - remainingSec);
  const fadeIn = Math.min(1, elapsed / 0.35);
  const fadeOut = Math.min(1, remainingSec / 1.5);
  return Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));
}

export function computeDrunkBlurPx(
  intensity: number,
  elapsedSec: number,
): number {
  if (intensity <= 0.001) return 0;
  const pulse =
    4.8 + Math.sin(elapsedSec * 2.2) * 1.3 + Math.cos(elapsedSec * 1.35) * 0.6;
  return Math.max(0, pulse * intensity);
}

export interface ContinuousControlState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  brake: boolean;
  crouch: boolean;
}

interface TimedStateEntry {
  time: number;
  state: ContinuousControlState;
}

interface TimedEventEntry<T> {
  executeAt: number;
  payload: T;
}

export interface ControlDelayQueue {
  states: TimedStateEntry[];
  jumps: number[];
  punches: number[];
  interacts: number[];
  cameraDeltas: TimedEventEntry<{ yaw: number; pitch: number }>[];
}

export function createControlDelayQueue(): ControlDelayQueue {
  return {
    states: [],
    jumps: [],
    punches: [],
    interacts: [],
    cameraDeltas: [],
  };
}

export function clearControlDelayQueue(queue: ControlDelayQueue): void {
  queue.states.length = 0;
  queue.jumps.length = 0;
  queue.punches.length = 0;
  queue.interacts.length = 0;
  queue.cameraDeltas.length = 0;
}

export function seedControlDelayQueue(
  queue: ControlDelayQueue,
  nowSec: number,
  initial: ContinuousControlState,
  delaySec = BEER_INPUT_DELAY_SEC,
): void {
  clearControlDelayQueue(queue);
  queue.states.push({
    time: nowSec - delaySec,
    state: { ...initial },
  });
}

export function stepDelayedContinuousControls(
  queue: ControlDelayQueue,
  nowSec: number,
  current: ContinuousControlState,
  delaySec = BEER_INPUT_DELAY_SEC,
): ContinuousControlState {
  queue.states.push({
    time: nowSec,
    state: { ...current },
  });

  const cutoff = nowSec - delaySec;
  let chosen = queue.states[0]?.state ?? current;
  let keepFrom = 0;

  for (let i = 0; i < queue.states.length; i++) {
    if (queue.states[i].time <= cutoff) {
      chosen = queue.states[i].state;
      keepFrom = i;
    } else {
      break;
    }
  }

  if (keepFrom > 0) {
    queue.states.splice(0, keepFrom);
  }
  return chosen;
}

export function scheduleDelayedAction(
  timestamps: number[],
  nowSec: number,
  delaySec = BEER_INPUT_DELAY_SEC,
): void {
  timestamps.push(nowSec + delaySec);
}

export function consumeDueAction(timestamps: number[], nowSec: number): boolean {
  let fired = false;
  while (timestamps.length > 0 && timestamps[0] <= nowSec) {
    timestamps.shift();
    fired = true;
  }
  return fired;
}

export function scheduleDelayedCameraDelta(
  queue: ControlDelayQueue,
  nowSec: number,
  yaw: number,
  pitch: number,
  delaySec = BEER_INPUT_DELAY_SEC,
): void {
  if (yaw === 0 && pitch === 0) return;
  queue.cameraDeltas.push({
    executeAt: nowSec + delaySec,
    payload: { yaw, pitch },
  });
}

export function consumeDueCameraDelta(
  queue: ControlDelayQueue,
  nowSec: number,
): { yaw: number; pitch: number } {
  let yaw = 0;
  let pitch = 0;
  while (
    queue.cameraDeltas.length > 0 &&
    queue.cameraDeltas[0].executeAt <= nowSec
  ) {
    const item = queue.cameraDeltas.shift()!;
    yaw += item.payload.yaw;
    pitch += item.payload.pitch;
  }
  return { yaw, pitch };
}

