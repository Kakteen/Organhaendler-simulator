import {
  AutoShopUpgradeItem,
  DistrictId,
  DistrictInfo,
  KeyAction,
  KeyBindings,
  OrganItem,
  WealthTier,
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

export const WEALTH_TIER_LABELS: Record<WealthTier, 'Arm' | 'Mittel' | 'Reich'> = {
  poor: 'Arm',
  middle: 'Mittel',
  rich: 'Reich',
};

export const WEALTH_ORGAN_MULTIPLIER: Record<WealthTier, number> = {
  poor: 0.4,
  middle: 0.7,
  rich: 1.0,
};

export const WEALTH_ORGAN_QUALITY: Record<
  WealthTier,
  { quality: 'low' | 'medium' | 'high'; label: 'Schlecht' | 'Mittel' | 'Hoch'; minPct: number; maxPct: number }
> = {
  poor: { quality: 'low', label: 'Schlecht', minPct: 28, maxPct: 48 },
  middle: { quality: 'medium', label: 'Mittel', minPct: 58, maxPct: 76 },
  rich: { quality: 'high', label: 'Hoch', minPct: 84, maxPct: 99 },
};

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
    name: 'Downtown',
    subtitle: 'Polizei, Rathaus, Café & Klamottenladen',
    wealthTier: 'rich',
    wealthLabel: 'Reich',
    accentColor: '#f59e0b',
    bounds: { minX: -44, maxX: 56, minZ: -44, maxZ: 48 },
  },
  {
    id: 'pinehurst',
    name: 'Northwood',
    subtitle: 'Motel, Tankstelle, Wasserturm & Wohnhäuser',
    wealthTier: 'poor',
    wealthLabel: 'Arm',
    accentColor: '#ec4899',
    bounds: { minX: -155, maxX: 62, minZ: -145, maxZ: -44 },
  },
  {
    id: 'maple_heights',
    name: 'Westside',
    subtitle: 'Krankenhaus, Tankstelle & Wohnhäuser',
    wealthTier: 'middle',
    wealthLabel: 'Mittel',
    accentColor: '#10b981',
    bounds: { minX: -155, maxX: -44, minZ: -44, maxZ: 48 },
  },
  {
    id: 'hafenviertel',
    name: 'East Harbor',
    subtitle: 'Fischladen, Autowerkstatt & Schwarzmarkt-Eingang',
    wealthTier: 'middle',
    wealthLabel: 'Mittel',
    accentColor: '#06b6d4',
    bounds: { minX: 56, maxX: 155, minZ: -145, maxZ: 145 },
  },
  {
    id: 'rustmill',
    name: 'Southbridge',
    subtitle: 'Tankstelle, Café & Flussschleife',
    wealthTier: 'rich',
    wealthLabel: 'Reich',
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

export function getDistrictWealthClass(districtId: DistrictId): WealthTier {
  const info = DISTRICTS.find((d) => d.id === districtId);
  return info?.wealthTier ?? 'middle';
}

export function getAllowedCitizenWealthForDistrict(districtId: DistrictId): readonly WealthTier[] {
  const tier = getDistrictWealthClass(districtId);
  if (tier === 'poor') {
    // In armen Gebieten laufen hauptsächlich arme Bürger (sowie vereinzelte Gäste)
    return ['poor', 'middle'];
  }
  if (tier === 'rich') {
    // In reichen Gebieten laufen hauptsächlich reiche Bürger
    return ['rich', 'middle'];
  }
  // In mittleren Gebieten laufen hauptsächlich Mittel-Schicht Bürger
  return ['middle', 'poor', 'rich'];
}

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
    sublabel: 'Straßen-Gully vor Polizei & Rathaus (Downtown)',
    district: 'marktplatz' as const,
    x: -14,
    y: 0,
    z: -28,
    targetSpawn: { x: 0, y: -14, z: -18, yaw: Math.PI, underground: true },
  },
  {
    id: 'sewer-hafen',
    label: 'Kanalisation betreten',
    sublabel: 'Straßen-Gully beim Fisch Laden (East Harbor)',
    district: 'hafenviertel' as const,
    x: 84,
    y: 0,
    z: 24,
    targetSpawn: { x: 0, y: -14, z: -18, yaw: Math.PI, underground: true },
  },
  {
    id: 'sewer-rustmill',
    label: 'Kanalisation betreten',
    sublabel: 'Straßen-Gully in Southbridge',
    district: 'rustmill' as const,
    x: -36,
    y: 0,
    z: 96,
    targetSpawn: { x: 0, y: -14, z: -18, yaw: Math.PI, underground: true },
  },
];

export interface CitizenSpawnDef {
  id: string;
  name: string;
  district: DistrictId;
  wealthClass: WealthTier;
  shirt: string;
  pants: string;
  skin: string;
  hair?: string;
  hat?: string;
  hasTie?: boolean;
  tieHex?: string;
  hasGlasses?: boolean;
  waypoints: [number, number][];
  pauseAtWaypoints?: number[];
}

export function resolveCitizenWealthClassForDistrict(
  districtId: DistrictId,
  requested: WealthTier,
): WealthTier {
  const allowed = getAllowedCitizenWealthForDistrict(districtId);
  if (allowed.includes(requested)) return requested;
  return allowed[0];
}

export const OAKBRIDGE_CITIZEN_DEFS: CitizenSpawnDef[] = [
  // Northwood (Arm) — hauptsächlich arme Bürger (5 arme Anwohner + 1 Motel-Gast der Mittelschicht)
  {
    id: 'ped-northwood-mia',
    name: 'Bewohnerin Mia',
    district: 'pinehurst',
    wealthClass: 'poor',
    shirt: '#78716c',
    pants: '#44403c',
    skin: '#f5d0b5',
    hair: '#57534e',
    waypoints: [[-51, -67], [-31, -67], [-31, -90], [-51, -90]],
  },
  {
    id: 'ped-northwood-clara',
    name: 'Nachbarin Clara',
    district: 'pinehurst',
    wealthClass: 'poor',
    shirt: '#6b705c',
    pants: '#292524',
    skin: '#f1c7a4',
    hair: '#a8a29e',
    waypoints: [[-4, -100], [28, -100], [28, -91], [-4, -91]],
  },
  {
    id: 'ped-northwood-jan',
    name: 'Bewohner Jan',
    district: 'pinehurst',
    wealthClass: 'poor',
    shirt: '#64748b',
    pants: '#1c1917',
    skin: '#e5b899',
    hair: '#27272a',
    waypoints: [[-21, -57], [26, -57], [26, -53], [-21, -53]],
  },
  {
    id: 'ped-northwood-rico',
    name: 'Motel-Gast Rico',
    district: 'pinehurst',
    wealthClass: 'middle',
    shirt: '#2563eb',
    pants: '#1e293b',
    skin: '#c68b59',
    hat: '#334155',
    waypoints: [[-62, -101], [-20, -101], [-20, -91], [-62, -91]],
  },
  {
    id: 'ped-northwood-erik',
    name: 'Tagelöhner Erik',
    district: 'pinehurst',
    wealthClass: 'poor',
    shirt: '#57534e',
    pants: '#1c1917',
    skin: '#e5b899',
    hat: '#292524',
    waypoints: [[-68, -67], [-62, -67], [-62, -90], [-68, -90]],
  },
  {
    id: 'ped-northwood-kevin',
    name: 'Anwohner Kevin',
    district: 'pinehurst',
    wealthClass: 'poor',
    shirt: '#52525b',
    pants: '#27272a',
    skin: '#d4a373',
    hair: '#1c1917',
    waypoints: [[38, -89], [41, -89], [41, -68], [38, -68]],
  },

  // Westside (Mittel) — hauptsächlich Mittel-Schicht Bürger
  {
    id: 'ped-westside-paul',
    name: 'Kunde Paul',
    district: 'maple_heights',
    wealthClass: 'middle',
    shirt: '#4f46e5',
    pants: '#27272a',
    skin: '#f0c8a8',
    hair: '#52525b',
    waypoints: [
      [-62, 10.5],
      [-70, 10.5],
      [-77.2, 10.5],
      [-80.2, 12.2],
      [-78.5, 8.2],
      [-77.2, 10.5],
      [-70, 10.5],
      [-62, 18],
    ],
    pauseAtWaypoints: [3, 4],
  },
  {
    id: 'ped-westside-lisa',
    name: 'Kundin Lisa',
    district: 'maple_heights',
    wealthClass: 'middle',
    shirt: '#db2777',
    pants: '#1f2937',
    skin: '#f5d0b5',
    hair: '#18181b',
    waypoints: [
      [-62, -1],
      [-62, 10.5],
      [-70, 10.5],
      [-77.2, 10.5],
      [-78.6, 8.2],
      [-77.2, 10.5],
      [-70, 10.5],
      [-62, 10.5],
    ],
    pauseAtWaypoints: [4],
  },
  {
    id: 'ped-westside-lena',
    name: 'Klinik-Besucherin Lena',
    district: 'maple_heights',
    wealthClass: 'middle',
    shirt: '#0284c7',
    pants: '#1e293b',
    skin: '#f5d0b5',
    hair: '#78350f',
    waypoints: [[-94, -23], [-73, -23], [-73, -5], [-94, -5]],
  },
  {
    id: 'ped-westside-uwe',
    name: 'Patient Uwe',
    district: 'maple_heights',
    wealthClass: 'poor',
    shirt: '#78716c',
    pants: '#292524',
    skin: '#e5b899',
    hair: '#57534e',
    waypoints: [[-96, 5], [-90, 5], [-90, 20], [-96, 20]],
  },

  // East Harbor (Mittel) — hauptsächlich Mittel-Schicht Bürger
  {
    id: 'ped-harbor-tom',
    name: 'Hafenarbeiter Tom',
    district: 'hafenviertel',
    wealthClass: 'middle',
    shirt: '#0d9488',
    pants: '#0f172a',
    skin: '#d4a373',
    hat: '#1e293b',
    waypoints: [[89, 19], [115, 19], [115, 30], [89, 30]],
  },
  {
    id: 'ped-harbor-nina',
    name: 'Passantin Nina',
    district: 'hafenviertel',
    wealthClass: 'middle',
    shirt: '#0ea5e9',
    pants: '#3f3f46',
    skin: '#e5b899',
    hair: '#92400e',
    waypoints: [[89, -46], [89, -22], [79, -22], [79, -46]],
  },
  {
    id: 'ped-harbor-felix',
    name: 'Passant Felix',
    district: 'hafenviertel',
    wealthClass: 'middle',
    shirt: '#15803d',
    pants: '#292524',
    skin: '#f5d0b5',
    hair: '#713f12',
    waypoints: [[89, 44], [89, 76], [79, 76], [79, 44]],
  },
  {
    id: 'ped-harbor-sven',
    name: 'Packer Sven',
    district: 'hafenviertel',
    wealthClass: 'poor',
    shirt: '#6b7280',
    pants: '#1c1917',
    skin: '#e5b899',
    hat: '#374151',
    waypoints: [[90, 45], [95, 45], [95, 62], [90, 62]],
  },
  {
    id: 'ped-harbor-matrose',
    name: 'Matrose Hannes',
    district: 'hafenviertel',
    wealthClass: 'middle',
    shirt: '#1d4ed8',
    pants: '#1e293b',
    skin: '#f0c8a8',
    hat: '#f8fafc',
    waypoints: [[128, 22], [148, 22], [148, 26], [128, 26]],
  },

  // Downtown (Reich) — hauptsächlich reiche Bürger & Geschäftsleute
  {
    id: 'ped-downtown-lukas',
    name: 'Geschäftsmann Lukas',
    district: 'marktplatz',
    wealthClass: 'rich',
    shirt: '#1e293b',
    pants: '#0f172a',
    skin: '#f1c7a4',
    hair: '#451a03',
    hasTie: true,
    tieHex: '#b91c1c',
    hasGlasses: true,
    waypoints: [[-21, 2], [26, 2], [26, 19], [-21, 19]],
  },
  {
    id: 'ped-downtown-jonas',
    name: 'Bankier Jonas',
    district: 'marktplatz',
    wealthClass: 'rich',
    shirt: '#7f1d1d',
    pants: '#18181b',
    skin: '#f1c7a4',
    hair: '#18181b',
    hasTie: true,
    tieHex: '#f59e0b',
    waypoints: [[38, -22], [51, -22], [51, 18], [38, 18]],
  },
  {
    id: 'ped-downtown-elena',
    name: 'Geschäftsfrau Elena',
    district: 'marktplatz',
    wealthClass: 'rich',
    shirt: '#e7e5e4',
    pants: '#18181b',
    skin: '#f5d0b5',
    hair: '#78350f',
    hasTie: true,
    tieHex: '#0284c7',
    hasGlasses: true,
    waypoints: [[-21, -34], [26, -34], [26, -38], [-21, -38]],
  },
  {
    id: 'ped-downtown-laura',
    name: 'Shopperin Laura',
    district: 'marktplatz',
    wealthClass: 'rich',
    shirt: '#a21caf',
    pants: '#0f172a',
    skin: '#f5d0b5',
    hair: '#27272a',
    hasGlasses: true,
    waypoints: [[8, 2], [25, 2], [25, 19], [8, 19]],
  },
  {
    id: 'ped-downtown-tim',
    name: 'Kaffee-Gast Tim',
    district: 'marktplatz',
    wealthClass: 'middle',
    shirt: '#0369a1',
    pants: '#27272a',
    skin: '#e5b899',
    hair: '#52525b',
    waypoints: [[-20, 2], [-3, 2], [-3, 19], [-20, 19]],
  },

  // Southbridge (Reich) — hauptsächlich reiche Villen-Bewohner & Investoren
  {
    id: 'ped-southbridge-bernd',
    name: 'Investor Bernd',
    district: 'rustmill',
    wealthClass: 'rich',
    shirt: '#27272a',
    pants: '#09090b',
    skin: '#e5b899',
    hair: '#52525b',
    hasTie: true,
    tieHex: '#d97706',
    hasGlasses: true,
    waypoints: [[-32, 91], [26, 91], [26, 100], [-32, 100]],
  },
  {
    id: 'ped-southbridge-marco',
    name: 'VIP-Kunde Marco',
    district: 'rustmill',
    wealthClass: 'rich',
    shirt: '#312e81',
    pants: '#0f172a',
    skin: '#e5b899',
    hasTie: true,
    tieHex: '#facc15',
    waypoints: [
      [-38, 77.5],
      [-24, 77.5],
      [-24, 85.4],
      [-22.3, 88.2],
      [-26.0, 86.4],
      [-24, 85.4],
      [-24, 77.5],
      [-10, 77.5],
    ],
    pauseAtWaypoints: [3, 4],
  },
  {
    id: 'ped-southbridge-hannah',
    name: 'Villen-Bewohnerin Hannah',
    district: 'rustmill',
    wealthClass: 'rich',
    shirt: '#065f46',
    pants: '#18181b',
    skin: '#f1c7a4',
    hair: '#78350f',
    hasGlasses: true,
    waypoints: [
      [-10, 77.5],
      [-24, 77.5],
      [-24, 85.4],
      [-25.9, 86.4],
      [-24, 85.4],
      [-24, 77.5],
      [-24, 69],
      [-10, 77.5],
    ],
    pauseAtWaypoints: [3],
  },
  {
    id: 'ped-southbridge-kai',
    name: 'Anwalt Kai',
    district: 'rustmill',
    wealthClass: 'rich',
    shirt: '#4c1d95',
    pants: '#09090b',
    skin: '#d4a373',
    hair: '#18181b',
    hasTie: true,
    tieHex: '#e11d48',
    waypoints: [[-61, 76], [-48, 76], [-48, 91], [-61, 91]],
  },
  {
    id: 'ped-southbridge-jens',
    name: 'Lieferant Jens',
    district: 'rustmill',
    wealthClass: 'middle',
    shirt: '#0f766e',
    pants: '#334155',
    skin: '#f0c8a8',
    hat: '#1e293b',
    waypoints: [[4, 76], [26, 76], [26, 92], [4, 92]],
  },
];

export const ORGAN_TYPES = [
  { typeId: 'herz', name: 'Herz', value: 100 },
  { typeId: 'leber', name: 'Leber', value: 80 },
  { typeId: 'niere', name: 'Niere', value: 65 },
  { typeId: 'lunge', name: 'Lunge', value: 55 },
  { typeId: 'magen', name: 'Magen', value: 40 },
] as const;

export function getOrganQualityMeta(organ: OrganItem): {
  quality: 'low' | 'medium' | 'high';
  qualityLabel: 'Schlecht' | 'Mittel' | 'Hoch';
  qualityPercent: number;
  donorWealth: WealthTier;
} {
  if (organ.quality && organ.qualityLabel && typeof organ.qualityPercent === 'number') {
    return {
      quality: organ.quality,
      qualityLabel: organ.qualityLabel,
      qualityPercent: organ.qualityPercent,
      donorWealth: organ.donorWealth ?? (organ.quality === 'low' ? 'poor' : organ.quality === 'high' ? 'rich' : 'middle'),
    };
  }
  const base = ORGAN_TYPES.find((o) => o.typeId === organ.typeId)?.value ?? 65;
  const ratio = organ.value / base;
  const inferredWealth: WealthTier = ratio <= 0.55 ? 'poor' : ratio >= 0.88 ? 'rich' : 'middle';
  const profile = WEALTH_ORGAN_QUALITY[inferredWealth];
  return {
    quality: profile.quality,
    qualityLabel: profile.label,
    qualityPercent: Math.round((profile.minPct + profile.maxPct) / 2),
    donorWealth: organ.donorWealth ?? inferredWealth,
  };
}

let _organSeq = 1;
export function generateNpcOrgans(wealthClass?: WealthTier): OrganItem[] {
  const pool = [...ORGAN_TYPES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const tier: WealthTier = wealthClass ?? 'rich';
  const mult = WEALTH_ORGAN_MULTIPLIER[tier];
  const qProfile = WEALTH_ORGAN_QUALITY[tier];
  return pool.slice(0, 3).map((o) => {
    const qualityPercent =
      qProfile.minPct + Math.floor(Math.random() * (qProfile.maxPct - qProfile.minPct + 1));
    return {
      uid: `org-${Date.now()}-${_organSeq++}-${o.typeId}`,
      typeId: o.typeId,
      name: o.name,
      value: Math.max(10, Math.min(100, Math.round(o.value * mult))),
      quality: qProfile.quality,
      qualityPercent,
      qualityLabel: qProfile.label,
      donorWealth: tier,
    };
  });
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
    id: 'item-crowbar',
    name: 'Brecheisen',
    description:
      'Schweres Stahl-Brecheisen zum Aufbrechen eines verschlossenen Privathauses in Oakbridge. Geht nach 1 Einsatz kaputt und muss neu gekauft werden.',
    price: 300,
    hitsToKnockout: 3,
    range: 2.5,
    isGear: true,
    effectLabel: '1 Nutzung · Bricht 1 Privathaus auf',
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

