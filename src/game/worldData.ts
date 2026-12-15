import { DistrictInfo, KeyAction, KeyBindings, OrganItem, WeaponItem } from '../types/game';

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
    subtitle: 'Versteckte Waldlichtung & Versteck',
    accentColor: '#22c55e',
    bounds: { minX: -155, maxX: -98, minZ: 88, maxZ: 145 },
  },
  {
    id: 'marktplatz',
    name: 'Marktplatz',
    subtitle: 'Altstadt, Rathaus & Polizei',
    accentColor: '#f59e0b',
    bounds: { minX: -46, maxX: 46, minZ: -145, maxZ: 24 },
  },
  {
    id: 'pinehurst',
    name: 'Pinehurst Motel',
    subtitle: 'West-Ausfahrt, Diner & Trailer',
    accentColor: '#ec4899',
    bounds: { minX: -155, maxX: -46, minZ: -145, maxZ: 24 },
  },
  {
    id: 'maple_heights',
    name: 'Maple Heights',
    subtitle: 'Große Vorstadt-Siedlung',
    accentColor: '#10b981',
    bounds: { minX: 46, maxX: 155, minZ: -145, maxZ: 24 },
  },
  {
    id: 'hafenviertel',
    name: 'Hafenviertel',
    subtitle: 'Oak-River Piers & Container-Labyrinth',
    accentColor: '#06b6d4',
    bounds: { minX: 6, maxX: 155, minZ: 24, maxZ: 145 },
  },
  {
    id: 'rustmill',
    name: 'Rustmill Yard',
    subtitle: 'Werkstatt, Industrie & Hinterhöfe',
    accentColor: '#f97316',
    bounds: { minX: -155, maxX: 6, minZ: 24, maxZ: 145 },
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
    sublabel: 'Straßen-Gully auf der Hauptstraße',
    district: 'marktplatz' as const,
    x: -20,
    y: 0,
    z: -34,
    targetSpawn: { x: 0, y: -14, z: -18, yaw: Math.PI, underground: true },
  },
  {
    id: 'sewer-hafen',
    label: 'Kanalisation betreten',
    sublabel: 'Straßen-Gully auf der Hafenstraße',
    district: 'hafenviertel' as const,
    x: 24,
    y: 0,
    z: 48,
    targetSpawn: { x: 0, y: -14, z: -18, yaw: Math.PI, underground: true },
  },
  {
    id: 'sewer-rustmill',
    label: 'Kanalisation betreten',
    sublabel: 'Straßen-Gully in der Rustmill-Gasse',
    district: 'rustmill' as const,
    x: -58,
    y: 0,
    z: 74,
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
    description: 'Schwerer Sechsschüsser mit hoher Durchschlagskraft, aber langsamerer Schussfolge.',
    price: 1200,
    hitsToKnockout: 1,
    range: 15.0,
    cooldown: 1.05,
    isRanged: true,
    effectLabel: 'Fernkampf · Langsamer Schuss · Sofort-K.O.',
  },
  {
    id: 'weapon-pistol',
    name: 'Pistole',
    description: 'Halbautomatische 9mm-Pistole — schnelle Schussfolge, laut ohne Schalldämpfer.',
    price: 1850,
    hitsToKnockout: 1,
    range: 17.5,
    cooldown: 0.36,
    isRanged: true,
    effectLabel: 'Fernkampf · Schnellfeuer · Sofort-K.O.',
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
