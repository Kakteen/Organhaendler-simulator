export interface RoadSegmentDef {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  isDirt?: boolean;
}

export interface BridgeDef {
  id: string;
  x: number;
  z: number;
  span: number;
  width: number;
  orientation: 'ns' | 'ew';
  peak: number;
  isMain: boolean;
  mapColor: string;
  /** Visual deck height at the bank ends; matches the approach road surface. */
  endY?: number;
}

export interface SuburbanHouseDef {
  x: number;
  z: number;
  wallHex: number;
  roofHex: number;
  rotY: number;
  scale: number;
}

export interface ContainerDef {
  x: number;
  z: number;
  colorHex: number;
  rotY: number;
  stackY: number;
}

export interface LayoutRect {
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const SIDEWALK_MARGIN = 1.6;

export const RIVER_PATH_POINTS: [number, number][] = [
  [22, -154],
  [48, -132],
  [61, -104],
  [63, -64],
  [63, -28],
  [63, 4],
  [63, 24],
  [62, 46],
  [48, 55],
  [16, 55],
  [-6, 55],
  [-34, 55],
  [-56, 55],
  [-78, 60],
  [-92, 76],
  [-93, 98],
  [-80, 116],
  [-60, 122],
  [-42, 123],
  [-8, 124],
  [32, 122],
  [76, 115],
  [114, 102],
  [136, 78],
  [144, 34],
  [146, -18],
  [142, -74],
];

export const OAKBRIDGE_ROADS: RoadSegmentDef[] = [
  // Main Town East-West Roads (West of East River x <= 48)
  { id: 'town-ew-north', x1: -88, z1: -96, x2: 46, z2: -96, width: 8.2 },
  { id: 'town-ew-north-mid', x1: -102, z1: -62, x2: 46, z2: -62, width: 7.6 },
  { id: 'town-ew-central-n', x1: -102, z1: -28, x2: 48, z2: -28, width: 8.8 },
  { id: 'town-ew-mid', x1: -102, z1: -2, x2: 46, z2: -2, width: 6.4 },
  { id: 'town-ew-central-s', x1: -102, z1: 24, x2: 48, z2: 24, width: 8.8 },
  { id: 'town-ew-riverfront', x1: -56, z1: 40, x2: 46, z2: 40, width: 7.2 },

  // Main Town North-South Roads & NW/SW Perimeter Curves
  { id: 'town-ns-west-perim', x1: -102, z1: -82, x2: -102, z2: 24, width: 7.6 },
  { id: 'town-nw-bend', x1: -102, z1: -82, x2: -88, z2: -96, width: 7.6 },
  { id: 'town-sw-bend', x1: -102, z1: 24, x2: -86, z2: 38, width: 7.6 },
  { id: 'town-sw-conn', x1: -86, z1: 38, x2: -56, z2: 40, width: 7.6 },
  { id: 'town-ns-west-blvd', x1: -56, z1: -96, x2: -56, z2: 42, width: 8.6 },
  { id: 'town-ns-center-w', x1: -26, z1: -96, x2: -26, z2: 40, width: 8.2 },
  { id: 'town-ns-axis', x1: 2.5, z1: -96, x2: 2.5, z2: 42, width: 6.4 },
  { id: 'town-ns-center-e', x1: 32, z1: -96, x2: 32, z2: 40, width: 8.0 },
  { id: 'town-ns-east-river', x1: 46, z1: -96, x2: 46, z2: 40, width: 7.6 },

  // Southern Peninsula Roads (z = 68..152, x = -72..38)
  { id: 'peninsula-west-entry', x1: -56, z1: 68, x2: -56, z2: 96, width: 8.4 },
  { id: 'peninsula-outer-nw', x1: -56, z1: 68, x2: -72, z2: 80, width: 7.4 },
  { id: 'peninsula-outer-w', x1: -72, z1: 80, x2: -70, z2: 94, width: 7.4 },
  { id: 'peninsula-outer-sw', x1: -70, z1: 94, x2: -56, z2: 96, width: 7.4 },
  { id: 'peninsula-north-lane', x1: -56, z1: 72, x2: 34, z2: 72, width: 7.4 },
  { id: 'peninsula-main-ave', x1: -56, z1: 96, x2: 34, z2: 96, width: 8.4 },
  { id: 'peninsula-east-loop', x1: 34, z1: 72, x2: 34, z2: 96, width: 7.6 },
  { id: 'peninsula-south-spur', x1: -42, z1: 96, x2: -42, z2: 110, width: 7.6 },
  { id: 'peninsula-south-exit', x1: -42, z1: 136, x2: -42, z2: 152, width: 7.6 },

  // Direct Connecting Road: Süd-Halbinsel <-> Osthafen
  { id: 'peninsula-to-harbor', x1: 34, z1: 82, x2: 84, z2: 82, width: 8.0 },

  // East Harbor Roads (x = 78..124, z = -50..84)
  { id: 'harbor-main-ave', x1: 84, z1: -50, x2: 84, z2: 84, width: 8.6 },
  { id: 'harbor-outer-loop', x1: 120, z1: -50, x2: 120, z2: 84, width: 7.6 },
  { id: 'harbor-north-cross', x1: 84, z1: -50, x2: 120, z2: -50, width: 7.4 },
  { id: 'harbor-ne-bridge-rd', x1: 78, z1: -28, x2: 120, z2: -28, width: 8.4 },
  { id: 'harbor-mid-cross', x1: 84, z1: -2, x2: 120, z2: -2, width: 7.4 },
  { id: 'harbor-mideast-bridge-rd', x1: 78, z1: 24, x2: 124, z2: 24, width: 8.4 },
  { id: 'harbor-container-drive', x1: 84, z1: 54, x2: 94.5, z2: 54, width: 5.4 },
  { id: 'harbor-south-loop', x1: 84, z1: 82, x2: 120, z2: 82, width: 8.0 },

  // West Forest Clearing Dirt Track
  { id: 'forest-track-1', x1: -144, z1: 76, x2: -122, z2: 72, width: 6.2, isDirt: true },
  { id: 'forest-track-2', x1: -122, z1: 72, x2: -120, z2: 42, width: 6.2, isDirt: true },
  { id: 'forest-track-3', x1: -120, z1: 42, x2: -104, z2: 24, width: 6.2, isDirt: true },
];

export const OAKBRIDGE_ROUNDABOUTS: [number, number][] = [
  [-56, 24],
  [84, 82],
];

export const OAKBRIDGE_BRIDGES: BridgeDef[] = [
  { id: 'bridge-ne', x: 63, z: -28, span: 30, width: 10.4, orientation: 'ew', peak: 0.78, isMain: true, mapColor: '#d4d4d8', endY: 0.097 },
  { id: 'bridge-mideast', x: 63, z: 24, span: 30, width: 10.4, orientation: 'ew', peak: 0.78, isMain: true, mapColor: '#d4d4d8', endY: 0.097 },
  { id: 'bridge-westsouth', x: -56, z: 55, span: 26, width: 11.0, orientation: 'ns', peak: 0.78, isMain: true, mapColor: '#d4d4d8', endY: 0.099 },
  // Nudged 15cm south and 30cm longer so the south end lands exactly on the
  // north lane's near edge (z = 68.3) instead of leaving a 30cm gap.
  { id: 'bridge-centersouth', x: 2.5, z: 55.15, span: 26.3, width: 8.8, orientation: 'ns', peak: 0.68, isMain: false, mapColor: '#a16207', endY: 0.099 },
  { id: 'bridge-bottomsouth', x: -42, z: 123, span: 26, width: 9.2, orientation: 'ns', peak: 0.68, isMain: false, mapColor: '#a16207', endY: 0.099 },
];

export const OAKBRIDGE_SUBURBAN_HOUSES: SuburbanHouseDef[] = [
  // North edge residential blocks (north of z = -96)
  { x: -55, z: -112, wallHex: 0xbae6fd, roofHex: 0x1e3a8a, rotY: 0, scale: 0.96 },
  { x: -40, z: -112, wallHex: 0xfef3c7, roofHex: 0x7c2d12, rotY: 0, scale: 0.96 },
  { x: -27, z: -112, wallHex: 0xfecdd3, roofHex: 0x881337, rotY: 0, scale: 0.9 },
  { x: -14, z: -112, wallHex: 0xe0f2fe, roofHex: 0x334155, rotY: 0, scale: 0.96 },
  { x: 35, z: -112, wallHex: 0xd1fae5, roofHex: 0x065f46, rotY: 0, scale: 0.96 },

  // Row 1 (z = -96..-62)
  { x: -75, z: -78, wallHex: 0xd9f99d, roofHex: 0x365314, rotY: Math.PI / 2, scale: 0.94 },
  { x: -41, z: -78, wallHex: 0xfde68a, roofHex: 0x78350f, rotY: 0, scale: 0.92 },
  { x: -11, z: -78, wallHex: 0xe2e8f0, roofHex: 0x334155, rotY: 0, scale: 0.92 },

  // Row 2 (z = -62..-28)
  { x: -86, z: -45.5, wallHex: 0xf5d0fe, roofHex: 0x701a75, rotY: Math.PI / 2, scale: 0.92 },
  { x: -72, z: -45.5, wallHex: 0xfef9c3, roofHex: 0x854d0e, rotY: Math.PI / 2, scale: 0.92 },
  { x: -41, z: -45.5, wallHex: 0xe0e7ff, roofHex: 0x312e81, rotY: 0, scale: 0.92 },
  { x: -11, z: -45.5, wallHex: 0xfef3c7, roofHex: 0x7c2d12, rotY: 0, scale: 0.92 },
  { x: 16.5, z: -45.5, wallHex: 0xa7f3d0, roofHex: 0x1e293b, rotY: 0, scale: 0.94 },

  // Row 3 & Row 4 West-Mid (z = -28..-2 and -2..24)
  { x: -41, z: -14.4, wallHex: 0xe0f2fe, roofHex: 0x1e3a8a, rotY: -Math.PI / 2, scale: 0.88 },
  { x: -41, z: 10.4, wallHex: 0xfef3c7, roofHex: 0x7c2d12, rotY: -Math.PI / 2, scale: 0.88 },

  // Southern Peninsula residential houses
  { x: -44.5, z: 83.8, wallHex: 0xfef3c7, roofHex: 0x7c2d12, rotY: Math.PI, scale: 0.8 },
  { x: -64, z: 106.8, wallHex: 0xfde68a, roofHex: 0x78350f, rotY: Math.PI, scale: 0.82 },
  { x: -18, z: 108, wallHex: 0xd1fae5, roofHex: 0x065f46, rotY: Math.PI, scale: 0.88 },
  { x: 14, z: 108, wallHex: 0xfecdd3, roofHex: 0x881337, rotY: Math.PI, scale: 0.88 },

  // East Harbor residential houses (cleanly inside x = 89.9..114.6 blocks)
  { x: 102, z: -14.7, wallHex: 0xe2e8f0, roofHex: 0x334155, rotY: -Math.PI / 2, scale: 0.9 },
  { x: 102, z: 68.8, wallHex: 0xfef3c7, roofHex: 0x78350f, rotY: -Math.PI / 2, scale: 0.9 },
];

export const OAKBRIDGE_CONTAINERS: ContainerDef[] = [
  // East Harbor Pier stacked containers (clear of dock road x=125.4, Mid-East road z=29.8, and water)
  { x: 129.2, z: 34.0, colorHex: 0x0891b2, rotY: 0, stackY: 0 },
  { x: 129.2, z: 34.0, colorHex: 0xf59e0b, rotY: 0, stackY: 2.7 },
  // Open yard north of Container Elevator (inside x = 89.9..114.6, z = 29.8..48.7)
  { x: 102.0, z: 37.0, colorHex: 0x0284c7, rotY: 0, stackY: 0 },
  { x: 102.0, z: 41.2, colorHex: 0xea580c, rotY: 0, stackY: 0 },
];

export function getRotatedFootprint(
  label: string,
  cx: number,
  cz: number,
  w: number,
  d: number,
  rotY = 0,
): LayoutRect {
  const cw = Math.abs(Math.cos(rotY)) * w + Math.abs(Math.sin(rotY)) * d;
  const cd = Math.abs(Math.sin(rotY)) * w + Math.abs(Math.cos(rotY)) * d;
  return {
    label,
    minX: cx - cw / 2,
    maxX: cx + cw / 2,
    minZ: cz - cd / 2,
    maxZ: cz + cd / 2,
  };
}

export function getAllOakbridgeBuildingFootprints(): LayoutRect[] {
  const rects: LayoutRect[] = [
    // Downtown landmarks
    getRotatedFootprint('Polizei-Station', -10.0, -14.2, 13.6, 10.5, 0),
    getRotatedFootprint('Rathaus', 16.5, -14.2, 15.6, 12.0, 0),
    getRotatedFootprint('Café Oakbridge', -11.0, 10.2, 11.0, 8.5, 0),
    getRotatedFootprint('Klamottenladen', 16.0, 10.2, 13.0, 8.5, 0),
    // Northwood & Westside landmarks
    getRotatedFootprint('Motel Oakbridge', 12.0, -112.0, 24.0, 9.0, 0),
    getRotatedFootprint('Northwood Tankstelle', 16.8, -79.0, 14.6, 12.4, Math.PI),
    getRotatedFootprint('Wasserturm', -70.0, -110.0, 3.6, 3.6, 0),
    getRotatedFootprint('Krankenhaus (Oakbridge Klinik)', -82.0, -14.4, 12.5, 10.0, Math.PI / 2),
    getRotatedFootprint('Westside Tankstelle', -76.0, 10.4, 14.6, 12.4, Math.PI / 2),
    // Southbridge landmarks
    getRotatedFootprint('Southbridge Tankstelle', -24.0, 83.75, 14.6, 12.4, Math.PI),
    getRotatedFootprint('Café Am Fluss', 14.0, 84.2, 11.0, 8.0, Math.PI),
    // East Harbor landmarks & Schwarzmarkt-Eingang
    getRotatedFootprint('Autowerkstatt (Werkstatt Ost)', 102.0, -39.25, 16.4, 9.2, 0),
    getRotatedFootprint('Fischladen', 102.0, 10.75, 11.0, 10.5, -Math.PI / 2),
    getRotatedFootprint('Schwarzmarkt-Eingang Nord', 104.0, 49.9, 11.8, 3.4, 0),
    getRotatedFootprint('Schwarzmarkt-Eingang Süd', 104.0, 58.1, 11.8, 3.4, 0),
    getRotatedFootprint('Hafenkran', 128.0, 12.0, 2.2, 2.2, 0),
    // West-Waldstück shed
    getRotatedFootprint('Waldhütte', -134.0, 85.0, 5.0, 4.0, 0),
  ];

  OAKBRIDGE_SUBURBAN_HOUSES.forEach((h, i) => {
    const hw = 10.6 * h.scale + 0.4;
    const hd = 8.6 * h.scale + 1.8;
    rects.push(getRotatedFootprint(`Wohnhaus #${i + 1} (${h.x}, ${h.z})`, h.x, h.z, hw, hd, h.rotY));
  });

  OAKBRIDGE_CONTAINERS.forEach((c, i) => {
    if (c.stackY > 0) return;
    rects.push(getRotatedFootprint(`Container #${i + 1} (${c.x}, ${c.z})`, c.x, c.z, 7.2, 2.7, c.rotY));
  });

  return rects;
}

function pointToSegmentDistance(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - x1, pz - z1);
  let t = ((px - x1) * dx + (pz - z1) * dz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}

function rectDistanceToSegment(rect: LayoutRect, x1: number, z1: number, x2: number, z2: number): number {
  const samples = 24;
  let minD = Infinity;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const sx = x1 + (x2 - x1) * t;
    const sz = z1 + (z2 - z1) * t;
    const cx = Math.max(rect.minX, Math.min(rect.maxX, sx));
    const cz = Math.max(rect.minZ, Math.min(rect.maxZ, sz));
    const d = Math.hypot(sx - cx, sz - cz);
    if (d < minD) minD = d;
  }
  const corners: [number, number][] = [
    [rect.minX, rect.minZ],
    [rect.maxX, rect.minZ],
    [rect.minX, rect.maxZ],
    [rect.maxX, rect.maxZ],
  ];
  for (const [cx, cz] of corners) {
    const d = pointToSegmentDistance(cx, cz, x1, z1, x2, z2);
    if (d < minD) minD = d;
  }
  return minD;
}

export function doesRectOverlapRoad(rect: LayoutRect, road: RoadSegmentDef): boolean {
  const dx = road.x2 - road.x1;
  const dz = road.z2 - road.z1;
  const alignedVertical = Math.abs(dx) < 0.05;
  const alignedHoriz = Math.abs(dz) < 0.05;
  const margin = road.isDirt ? 0 : SIDEWALK_MARGIN;

  if (alignedVertical || alignedHoriz) {
    const len = Math.hypot(dx, dz);
    const cx = (road.x1 + road.x2) / 2;
    const cz = (road.z1 + road.z2) / 2;
    const w = (alignedVertical ? road.width : len + road.width * 0.5) + margin * 2;
    const d = (alignedVertical ? len + road.width * 0.5 : road.width) + margin * 2;
    const rMinX = cx - w / 2;
    const rMaxX = cx + w / 2;
    const rMinZ = cz - d / 2;
    const rMaxZ = cz + d / 2;
    return rect.minX < rMaxX && rect.maxX > rMinX && rect.minZ < rMaxZ && rect.maxZ > rMinZ;
  }

  return rectDistanceToSegment(rect, road.x1, road.z1, road.x2, road.z2) < road.width / 2 + margin;
}

export function doesRectOverlapRiver(rect: LayoutRect, riverPoints = RIVER_PATH_POINTS): boolean {
  const riverHalfWidth = 7.8;
  for (let i = 0; i < riverPoints.length - 1; i++) {
    const [x1, z1] = riverPoints[i];
    const [x2, z2] = riverPoints[i + 1];
    if (rectDistanceToSegment(rect, x1, z1, x2, z2) < riverHalfWidth) {
      return true;
    }
  }
  return false;
}

export function findWorldBuildingOverlaps(): string[] {
  const buildings = getAllOakbridgeBuildingFootprints();
  const issues: string[] = [];

  for (const b of buildings) {
    for (const r of OAKBRIDGE_ROADS) {
      if (doesRectOverlapRoad(b, r)) {
        issues.push(`${b.label} overlaps road ${r.id}`);
      }
    }
    if (doesRectOverlapRiver(b)) {
      issues.push(`${b.label} overlaps Oak River`);
    }
  }

  return issues;
}
