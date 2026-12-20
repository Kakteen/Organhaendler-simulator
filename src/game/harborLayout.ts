import type { AABB } from '../types/game';

export interface HarborDeckZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Deck surface elevation (world Y). */
  deckY: number;
  /** Optional smooth approach ramp along X (west=rampFromY -> east=deckY). */
  rampStartX?: number;
  rampFromY?: number;
}

export interface HarborColliderSpec {
  cx: number;
  cz: number;
  w: number;
  d: number;
  maxY: number;
  label: string;
  rotY?: number;
}

export const HARBOR_PROMENADE = {
  minX: 125.4,
  maxX: 132.2,
  minZ: -54.0,
  maxZ: 87.0,
  surfaceY: 0.08,
} as const;

export const HARBOR_PIER_DECK_Y = 0.36;

export const HARBOR_DECK_ZONES: readonly HarborDeckZone[] = [
  // North Cargo & Crane Pier (west ramp 129.8..132.2 -> deck 132.2..156.0)
  {
    id: 'pier-cargo-ramp',
    minX: 129.8,
    maxX: 132.2,
    minZ: -31.5,
    maxZ: -18.5,
    deckY: HARBOR_PIER_DECK_Y,
    rampStartX: 129.8,
    rampFromY: HARBOR_PROMENADE.surfaceY,
  },
  {
    id: 'pier-cargo-deck',
    minX: 132.2,
    maxX: 156.0,
    minZ: -35.0,
    maxZ: -15.0,
    deckY: HARBOR_PIER_DECK_Y,
  },

  // Central Marina & Fishing Pier (west ramp 129.8..132.2 -> deck 132.2..152.0)
  {
    id: 'pier-marina-ramp',
    minX: 129.8,
    maxX: 132.2,
    minZ: 17.5,
    maxZ: 28.5,
    deckY: HARBOR_PIER_DECK_Y,
    rampStartX: 129.8,
    rampFromY: HARBOR_PROMENADE.surfaceY,
  },
  {
    id: 'pier-marina-deck',
    minX: 132.2,
    maxX: 152.0,
    minZ: 13.5,
    maxZ: 32.5,
    deckY: HARBOR_PIER_DECK_Y,
  },

  // South Breakwater & Lighthouse Jetty (west ramp 129.8..132.2 -> deck 132.2..149.0)
  {
    id: 'pier-lighthouse-ramp',
    minX: 129.8,
    maxX: 132.2,
    minZ: 77.5,
    maxZ: 84.5,
    deckY: HARBOR_PIER_DECK_Y,
    rampStartX: 129.8,
    rampFromY: HARBOR_PROMENADE.surfaceY,
  },
  {
    id: 'pier-lighthouse-deck',
    minX: 132.2,
    maxX: 149.0,
    minZ: 75.5,
    maxZ: 86.5,
    deckY: HARBOR_PIER_DECK_Y,
  },
];

/**
 * Returns the walkable pier or ramp elevation at (x, z), or null if (x, z) is not
 * on a harbour pier or ramp.
 */
export function getHarborDeckHeightAt(x: number, z: number): number | null {
  for (let i = 0; i < HARBOR_DECK_ZONES.length; i++) {
    const zone = HARBOR_DECK_ZONES[i];
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      if (zone.rampStartX !== undefined && zone.rampFromY !== undefined) {
        const span = Math.max(0.01, zone.maxX - zone.rampStartX);
        const t = Math.max(0, Math.min(1, (x - zone.rampStartX) / span));
        return zone.rampFromY + (zone.deckY - zone.rampFromY) * t;
      }
      return zone.deckY;
    }
  }
  return null;
}

/**
 * Every physical harbour barrier, railing, crane leg, vessel, kiosk, fuel skid,
 * forklift, and container door collider — strictly no noclip anywhere in East Harbor.
 */
export const HARBOR_COLLIDERS: readonly HarborColliderSpec[] = [
  // 1. Continuous Waterfront Seawall Railings (with 3 wide openings to the 3 piers)
  { cx: 131.95, cz: -43.0, w: 0.55, d: 23.0, maxY: 1.5, label: 'Kaimauer Nord' },
  { cx: 131.95, cz: -0.5, w: 0.55, d: 36.0, maxY: 1.5, label: 'Kaimauer Mitte' },
  { cx: 131.95, cz: 53.0, w: 0.55, d: 49.0, maxY: 1.5, label: 'Kaimauer Süd' },
  { cx: 131.95, cz: 86.0, w: 0.55, d: 3.0, maxY: 1.5, label: 'Kaimauer Süd-Ecke' },
  { cx: 128.8, cz: -54.2, w: 7.0, d: 0.65, maxY: 1.5, label: 'Hafen-Nordabschluss' },
  { cx: 128.8, cz: 87.2, w: 7.0, d: 0.65, maxY: 1.5, label: 'Hafen-Südabschluss' },

  // 2. North Cargo Pier Edge Curbs & Railings (leaves z = -31.5..-18.5 ramp open)
  { cx: 132.25, cz: -33.25, w: 0.5, d: 3.5, maxY: 1.5, label: 'Frachtpier Brüstung' },
  { cx: 132.25, cz: -16.75, w: 0.5, d: 3.5, maxY: 1.5, label: 'Frachtpier Brüstung' },
  { cx: 144.1, cz: -34.78, w: 23.8, d: 0.45, maxY: 1.5, label: 'Frachtpier Nordkante' },
  { cx: 144.1, cz: -15.22, w: 23.8, d: 0.45, maxY: 1.5, label: 'Frachtpier Südkante' },
  { cx: 155.78, cz: -25.0, w: 0.45, d: 20.0, maxY: 1.5, label: 'Frachtpier Ostkante' },

  // 3. Rail-Mounted Portal Gantry Crane Legs (4 corner pillars — center is walk/drivable!)
  { cx: 137.4, cz: -29.8, w: 1.25, d: 1.25, maxY: 14.5, label: 'Portalkran Stütze NW' },
  { cx: 145.6, cz: -29.8, w: 1.25, d: 1.25, maxY: 14.5, label: 'Portalkran Stütze NO' },
  { cx: 137.4, cz: -20.2, w: 1.25, d: 1.25, maxY: 14.5, label: 'Portalkran Stütze SW' },
  { cx: 145.6, cz: -20.2, w: 1.25, d: 1.25, maxY: 14.5, label: 'Portalkran Stütze SO' },

  // 4. Cargo Pier Stacked Containers & Pallet Stack
  { cx: 150.5, cz: -29.8, w: 2.8, d: 7.3, maxY: 5.9, label: 'Pier-Container' },
  { cx: 150.8, cz: -19.5, w: 2.6, d: 3.2, maxY: 1.85, label: 'Fracht-Paletten' },

  // 5. Central Marina & Fishing Pier Edge Railings (leaves z = 17.5..28.5 ramp open)
  { cx: 132.25, cz: 15.5, w: 0.5, d: 4.0, maxY: 1.5, label: 'Marina-Pier Brüstung' },
  { cx: 132.25, cz: 30.5, w: 0.5, d: 4.0, maxY: 1.5, label: 'Marina-Pier Brüstung' },
  { cx: 142.1, cz: 13.72, w: 19.8, d: 0.45, maxY: 1.5, label: 'Marina-Pier Nordkante' },
  { cx: 142.1, cz: 32.28, w: 19.8, d: 0.45, maxY: 1.5, label: 'Marina-Pier Südkante' },
  { cx: 151.78, cz: 23.0, w: 0.45, d: 19.0, maxY: 1.5, label: 'Marina-Pier Ostkante' },

  // 6. Central Marina Kiosk & Pier Benches / Ice Boxes
  { cx: 140.5, cz: 16.5, w: 4.4, d: 3.0, maxY: 3.4, label: 'Hafen-Kiosk' },
  { cx: 147.8, cz: 16.0, w: 2.2, d: 1.6, maxY: 1.4, label: 'Fisch-Kühlbox' },
  { cx: 148.2, cz: 29.8, w: 2.2, d: 1.6, maxY: 1.4, label: 'Tauwerk & Kisten' },

  // 7. South Breakwater & Lighthouse Jetty Edges + Lighthouse (leaves z = 77.5..84.5 ramp open)
  { cx: 132.25, cz: 76.5, w: 0.5, d: 2.0, maxY: 1.5, label: 'Mole Brüstung' },
  { cx: 132.25, cz: 85.5, w: 0.5, d: 2.0, maxY: 1.5, label: 'Mole Brüstung' },
  { cx: 140.6, cz: 75.75, w: 16.8, d: 0.5, maxY: 1.5, label: 'Mole Nordkante' },
  { cx: 140.6, cz: 86.25, w: 16.8, d: 0.5, maxY: 1.5, label: 'Mole Südkante' },
  { cx: 148.75, cz: 81.0, w: 0.5, d: 11.0, maxY: 1.5, label: 'Mole Ostkante' },
  { cx: 145.4, cz: 81.0, w: 4.4, d: 4.4, maxY: 17.5, label: 'Leuchtturm Osthafen' },

  // 8. Moored Harbor Vessels (Cargo Freighter, Fishing Trawler & Sailboat — Zero Noclip)
  { cx: 163.5, cz: -22.5, w: 10.2, d: 34.2, maxY: 11.5, label: 'Frachtschiff MS Oakbridge' },
  { cx: 143.5, cz: 8.8, w: 12.6, d: 4.8, maxY: 6.2, label: 'Fischkutter Möwe' },
  { cx: 156.8, cz: 23.5, w: 4.2, d: 11.4, maxY: 9.5, label: 'Segelyacht' },

  // 9. Container Yard Logistics Structures (inside x = 90..114.6, z = 29.8..47.8)
  { cx: 95.4, cz: 35.0, w: 5.6, d: 4.6, maxY: 4.2, label: 'Hafenmeisterei' },
  { cx: 95.0, cz: 42.6, w: 4.2, d: 2.6, maxY: 2.6, label: 'Hafen-Dieseltank' },
  { cx: 101.8, cz: 39.2, w: 1.7, d: 3.1, maxY: 2.3, label: 'Gabelstapler' },

  // 10. Swung-out Steel Doors of Schwarzmarkt-Eingang Open Container (keeps z=51.9..56.1 drive lane clear)
  { cx: 97.75, cz: 50.85, w: 1.85, d: 1.25, maxY: 3.6, rotY: Math.PI * 0.34, label: 'Container-Tor Nord' },
  { cx: 97.75, cz: 57.15, w: 1.85, d: 1.25, maxY: 3.6, rotY: -Math.PI * 0.34, label: 'Container-Tor Süd' },
];

export function buildHarborColliderAabbs(): AABB[] {
  return HARBOR_COLLIDERS.map((c) => {
    const rotY = c.rotY ?? 0;
    return {
      minX: c.cx - c.w / 2,
      maxX: c.cx + c.w / 2,
      minZ: c.cz - c.d / 2,
      maxZ: c.cz + c.d / 2,
      maxY: c.maxY,
      label: c.label,
      rotY,
      cx: c.cx,
      cz: c.cz,
      hw: c.w / 2,
      hd: c.d / 2,
    };
  });
}
