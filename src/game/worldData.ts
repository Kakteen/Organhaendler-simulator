import {
  AutoShopUpgradeItem,
  DistrictInfo,
  KeyAction,
  KeyBindings,
  OrganItem,
  WeaponItem,
} from '../types/game';

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  crouch: 'KeyC',
  jump: 'Space',
  interact: 'KeyE',
  punch: 'KeyF',
  aim: 'KeyQ',
  map: 'KeyM',
};

export const KEY_ACTION_LABELS: Record<KeyAction, string> = {
  forward: 'Vorwärts / Gas',
  backward: 'Rückwärts / Bremse',
  left: 'Links / Lenken',
  right: 'Rechts / Lenken',
  sprint: 'Sprinten / Turbo',
  crouch: 'Ducken',
  jump: 'Springen / Handbremse',
  interact: 'Interagieren / Van',
  punch: 'Schlagen / Schießen',
  aim: 'Zielen (Pistole)',
  map: 'Große Karte',
};

export function formatKeyCode(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map: Record<string, string> = {
    Space: 'Leertaste',
    ShiftLeft: 'Shift (L)',
    ShiftRight: 'Shift (R)',
    ControlLeft: 'Strg (L)',
    ControlRight: 'Strg (R)',
    AltLeft: 'Alt',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Enter: 'Enter',
    Tab: 'Tab',
  };
  return map[code] ?? code;
}

export const DISTRICTS: DistrictInfo[] = [
  {
    id: 'waldstueck',
    name: 'West-Waldstück',
    subtitle: 'Waldweg & Schwarzer Van',
    accentColor: '#22c55e',
    bounds: { minX: -155, maxX: -102, minZ: 34, maxZ: 145 },
  },
  {
    id: 'marktplatz',
    name: 'Stadtmitte',
    subtitle: 'Rathaus, Polizei, Café & Boutique',
    accentColor: '#f59e0b',
    bounds: { minX: -44, maxX: 56, minZ: -44, maxZ: 48 },
  },
  {
    id: 'pinehurst',
    name: 'Norden & Motel',
    subtitle: 'Motel, Wasserturm & West-Tankstelle',
    accentColor: '#ec4899',
    bounds: { minX: -155, maxX: 62, minZ: -145, maxZ: -44 },
  },
  {
    id: 'maple_heights',
    name: 'West-Stadt',
    subtitle: 'Klinik, West-Tankstelle & Kreisel',
    accentColor: '#10b981',
    bounds: { minX: -155, maxX: -44, minZ: -44, maxZ: 48 },
  },
  {
    id: 'hafenviertel',
    name: 'Osthafen',
    subtitle: 'Fisch Laden, Werkstatt, Pier & Lager',
    accentColor: '#06b6d4',
    bounds: { minX: 56, maxX: 155, minZ: -145, maxZ: 145 },
  },
  {
    id: 'rustmill',
    name: 'Süd-Halbinsel',
    subtitle: 'Süd-Tankstelle, Café & Flussschleife',
    accentColor: '#f97316',
    bounds: { minX: -102, maxX: 56, minZ: 48, maxZ: 145 },
  },
  {
    id: 'kanalisation',
    name: 'Kanalisation',
    subtitle: 'Untergrund & Schwarzmarkt-Halle',
    accentColor: '#84cc16',
    bounds: { minX: -40, maxX: 40, minZ: -95, maxZ: 0 },
  },
];

export function getDistrictAt(x: number, z: number, underground: boolean): DistrictInfo {
  if (underground) {
    return DISTRICTS.find((d) => d.id === 'kanalisation')!;
  }
  for (const d of DISTRICTS) {
    if (d.id === 'kanalisation') continue;
    if (
      x >= d.bounds.minX &&
      x <= d.bounds.maxX &&
      z >= d.bounds.minZ &&
      z <= d.bounds.maxZ
    ) {
      return d;
    }
  }
  return DISTRICTS[1];
}

// All 3 manholes sit directly on asphalt streets in Oakbridge
export const SEWER_ENTRANCES = [
  {
    id: 'sewer-marktplatz',
    label: 'Kanalisation betreten',
    sublabel: 'Straßen-Gully vor Polizei & Rathaus',
    district: 'marktplatz' as const,
    x: -14,
    y: 0,
    z: -28,
    targetSpawn: { x: 0, y: -14, z: -18, yaw: Math.PI, underground: true },
  },
  {
    id: 'sewer-hafen',
    label: 'Kanalisation betreten',
    sublabel: 'Straßen-Gully beim Fisch Laden (Osten)',
    district: 'hafenviertel' as const,
    x: 84,
    y: 0,
    z: 24,
    targetSpawn: { x: 0, y: -14, z: -18, yaw: Math.PI, underground: true },
  },
  {
    id: 'sewer-rustmill',
    label: 'Kanalisation betreten',
    sublabel: 'Straßen-Gully auf der Süd-Halbinsel',
    district: 'rustmill' as const,
    x: -36,
    y: 0,
    z: 96,
    targetSpawn: { x: 0, y: -14, z: -18, yaw: Math.PI, underground: true },
  },
];

export const ORGAN_TYPES = [
  { typeId: 'herz', name: 'Herz', value: 100 },
  { typeId: 'leber', name: 'Leber', value: 80 },
  { typeId: 'niere', name: 'Niere', value: 65 },
  { typeId: 'lunge', name: 'Lunge', value: 55 },
  { typeId: 'magen', name: 'Magen', value: 40 },
] as const;

let _organSeq = 1;
export function generateNpcOrgans(): OrganItem[] {
  const pool = [...ORGAN_TYPES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3).map((o) => ({
    uid: `org-${Date.now()}-${_organSeq++}-${o.typeId}`,
    typeId: o.typeId,
    name: o.name,
    value: o.value,
  }));
}

export const WEAPON_SHOP_ITEMS: WeaponItem[] = [
  {
    id: 'weapon-bat',
    name: 'Baseballschläger',
    description: 'Schwerer Alu-Schläger — 1. Schlag wirft NPCs per Ragdoll um, 2. Schlag schaltet sie aus.',
    price: 650,
    hitsToKnockout: 2,
    range: 2.9,
    cooldown: 0.42,
    effectLabel: '1. Schlag: Umwerfen · 2. Schlag: K.O.',
  },
  {
    id: 'weapon-revolver',
    name: 'Revolver',
    description: 'Schwerer Sechsschüsser — langsamer Schuss, kein Auto-Aim, Kopftreffer 1 Schuss / Körper 2 Schüsse.',
    price: 1200,
    hitsToKnockout: 2,
    range: 15.0,
    cooldown: 1.05,
    isRanged: true,
    effectLabel: 'Kopf: 1 Schuss · Körper: 2 Schüsse',
  },
  {
    id: 'weapon-pistol',
    name: 'Pistole',
    description: 'Halbautomatische 9mm-Pistole — Kopftreffer 1 Schuss / Körper 2 Schüsse, laut ohne Schalldämpfer.',
    price: 1850,
    hitsToKnockout: 2,
    range: 17.5,
    cooldown: 0.36,
    isRanged: true,
    effectLabel: 'Kopf: 1 Schuss · Körper: 2 Schüsse',
  },
  {
    id: 'item-suppressor',
    name: 'Schalldämpfer',
    description:
      'Passender Aufsatz für deine Pistole — erst nach dem Kauf der Pistole verfügbar und am Van Crafting-Table montierbar.',
    price: 850,
    hitsToKnockout: 1,
    range: 18.0,
    isAttachment: true,
    effectLabel: 'Nach Pistole · Van Crafting-Table · Leiser Schuss',
  },
  {
    id: 'item-runners',
    name: 'Schmuggel-Sneaker',
    description: 'Leichte Sohlen für schnelleres Laufen und Sprinten durch Oakbridge.',
    price: 450,
    hitsToKnockout: 4,
    range: 2.2,
    isGear: true,
    effectLabel: '+20% Lauftempo',
  },
];

export const WEAPON_PROGRESSION = WEAPON_SHOP_ITEMS.filter((w) => !w.isGear);

export function getPreviousRequiredWeapon(weaponId: string): WeaponItem | null {
  const idx = WEAPON_PROGRESSION.findIndex((w) => w.id === weaponId);
  if (idx <= 0) return null;
  return WEAPON_PROGRESSION[idx - 1];
}

export const AUTO_SHOP_BAY_BOUNDS = {
  minX: 93.8,
  maxX: 103.6,
  minZ: -43.9,
  maxZ: -33.2,
} as const;

export function isVanInAutoShopBay(
  vanX: number,
  vanZ: number,
  vanUnderground: boolean,
): boolean {
  if (vanUnderground) return false;
  return (
    vanX >= AUTO_SHOP_BAY_BOUNDS.minX &&
    vanX <= AUTO_SHOP_BAY_BOUNDS.maxX &&
    vanZ >= AUTO_SHOP_BAY_BOUNDS.minZ &&
    vanZ <= AUTO_SHOP_BAY_BOUNDS.maxZ
  );
}

export const AUTO_SHOP_UPGRADES: AutoShopUpgradeItem[] = [
  {
    id: 'upgrade-spikes',
    name: 'Front-Stoßstangen-Zacken (Spike-Upgrade)',
    description:
      'Massive Stahl-Zacken vorne an der Stoßstange deines Schwarzen Vans. Rammt du NPCs, zerfallen sie blutig und hinterlassen ihren Torso für den Laderaum — jederzeit vom Kfz-Meister ab- oder wieder anmontierbar.',
    price: 2500,
    effectLabel: 'Zacken an der Stoßstange · Blutiges Zerfallen · Torso bleibt liegen',
  },
];

export function hasActiveVanSpikes(
  ownedUpgrades: string[],
  vanSpikesEquipped: boolean,
): boolean {
  return ownedUpgrades.includes('upgrade-spikes') && vanSpikesEquipped;
}

export function applyAutoShopSpikeAction(params: {
  cash: number;
  ownedUpgrades: string[];
  vanSpikesEquipped: boolean;
  vanInAutoShop: boolean;
  vanUnderground: boolean;
  upgrade: AutoShopUpgradeItem;
}): {
  ok: boolean;
  cash: number;
  ownedUpgrades: string[];
  vanSpikesEquipped: boolean;
  action: 'bought' | 'mounted' | 'demounted' | 'blocked';
} {
  const { cash, ownedUpgrades, vanSpikesEquipped, vanInAutoShop, vanUnderground, upgrade } = params;
  if (!vanInAutoShop || vanUnderground) {
    return { ok: false, cash, ownedUpgrades, vanSpikesEquipped, action: 'blocked' };
  }
  const alreadyOwned = ownedUpgrades.includes(upgrade.id);
  if (!alreadyOwned) {
    if (cash < upgrade.price) {
      return { ok: false, cash, ownedUpgrades, vanSpikesEquipped, action: 'blocked' };
    }
    return {
      ok: true,
      cash: cash - upgrade.price,
      ownedUpgrades: [...ownedUpgrades, upgrade.id],
      vanSpikesEquipped: true,
      action: 'bought',
    };
  }
  const nextEquipped = !vanSpikesEquipped;
  return {
    ok: true,
    cash,
    ownedUpgrades,
    vanSpikesEquipped: nextEquipped,
    action: nextEquipped ? 'mounted' : 'demounted',
  };
}

export const SCHWARZMARKT_VAN_SPAWN = {
  x: 19.2,
  z: -62,
  yaw: -Math.PI / 2,
} as const;

/**
 * Heavy barriers & steel guardrails confining the Van inside the Schwarzmarkt
 * Auto-Fahrstuhl bay (x: 13.6..26.8, z: -65.6..-58.4), so the Van can only
 * drive a short piece out of the lift and back while Agent 47 walks through
 * the two 1.8m pedestrian passages at z = -64.7 and z = -59.3.
 */
export const SCHWARZMARKT_VAN_BARRIERS: readonly {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label: string;
}[] = [
  { minX: 13.0, maxX: 26.8, minZ: -66.1, maxZ: -65.6, label: 'Schwarzmarkt Leitplanke Nord' },
  { minX: 13.0, maxX: 26.8, minZ: -58.4, maxZ: -57.9, label: 'Schwarzmarkt Leitplanke Süd' },
  { minX: 13.0, maxX: 13.6, minZ: -63.8, maxZ: -60.2, label: 'Schwarzmarkt Fahrbahn-Sperre Mitte' },
  { minX: 13.0, maxX: 13.6, minZ: -68.0, maxZ: -65.6, label: 'Schwarzmarkt Absperr-Flügel Nord' },
  { minX: 13.0, maxX: 13.6, minZ: -58.4, maxZ: -56.0, label: 'Schwarzmarkt Absperr-Flügel Süd' },
];

export function doesVanOverlapSchwarzmarktBarriers(
  vx: number,
  vz: number,
  vyaw: number,
): boolean {
  const sinY = Math.sin(vyaw);
  const cosY = Math.cos(vyaw);
  const offsets = [-1.45, 0, 1.55];
  const r = 1.18;
  for (const off of offsets) {
    const cx = vx + sinY * off;
    const cz = vz + cosY * off;
    for (const c of SCHWARZMARKT_VAN_BARRIERS) {
      if (cx + r > c.minX && cx - r < c.maxX && cz + r > c.minZ && cz - r < c.maxZ) {
        return true;
      }
    }
  }
  return false;
}

export function doesPlayerOverlapSchwarzmarktBarriers(px: number, pz: number): boolean {
  const r = 0.42;
  for (const c of SCHWARZMARKT_VAN_BARRIERS) {
    if (px + r > c.minX && px - r < c.maxX && pz + r > c.minZ && pz - r < c.maxZ) {
      return true;
    }
  }
  return false;
}

