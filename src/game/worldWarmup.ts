import { BUILDING_INTERIOR_Y } from './buildingInteriors';

export type WarmupLayer = 'surface' | 'underground' | 'van_interior' | 'building_interior';

export interface WarmupPassDef {
  id: string;
  label: string;
  layer: WarmupLayer;
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
  enableNightProps?: boolean;
  enablePuddles?: boolean;
}

const FULL_WARMUP_PASSES: readonly WarmupPassDef[] = [
  {
    id: 'surface-nw',
    label: 'Northwood & Wasserturm',
    layer: 'surface',
    camX: -110,
    camY: 42,
    camZ: -125,
    lookX: 12,
    lookY: 2,
    lookZ: -78,
    fov: 105,
    enableNightProps: false,
    enablePuddles: false,
  },
  {
    id: 'surface-ne',
    label: 'East Harbor & Werkstatt',
    layer: 'surface',
    camX: 158,
    camY: 44,
    camZ: -75,
    lookX: 96,
    lookY: 2,
    lookZ: 18,
    fov: 105,
    enableNightProps: false,
    enablePuddles: false,
  },
  {
    id: 'surface-center-wet',
    label: 'Downtown & Westside',
    layer: 'surface',
    camX: -95,
    camY: 40,
    camZ: 30,
    lookX: 8,
    lookY: 2,
    lookZ: -8,
    fov: 105,
    enableNightProps: true,
    enablePuddles: true,
  },
  {
    id: 'surface-south',
    label: 'Waldstück & Southbridge',
    layer: 'surface',
    camX: -135,
    camY: 42,
    camZ: 115,
    lookX: -5,
    lookY: 2,
    lookZ: 68,
    fov: 105,
    enableNightProps: false,
    enablePuddles: false,
  },
  {
    id: 'underground',
    label: 'Kanalisation & Schwarzmarkt',
    layer: 'underground',
    camX: 0,
    camY: -9.8,
    camZ: -18,
    lookX: 0,
    lookY: -12.2,
    lookZ: -64,
    fov: 105,
  },
  {
    id: 'van-interior',
    label: 'Schwarzer Van',
    layer: 'van_interior',
    camX: 0,
    camY: -30.3,
    camZ: -1.8,
    lookX: 0,
    lookY: -31.0,
    lookZ: 1.6,
    fov: 95,
  },
  {
    id: 'building-interior',
    label: 'Begehbare Innenräume',
    layer: 'building_interior',
    camX: 0,
    camY: BUILDING_INTERIOR_Y + 2.1,
    camZ: 3.4,
    lookX: 0,
    lookY: BUILDING_INTERIOR_Y + 1.2,
    lookZ: -2.6,
    fov: 100,
  },
];

const SOFTWARE_GL_WARMUP_PASSES: readonly WarmupPassDef[] = [
  {
    id: 'sw-surface-overview',
    label: 'Oakbridge Übersicht',
    layer: 'surface',
    camX: -115,
    camY: 72,
    camZ: 95,
    lookX: 12,
    lookY: 0,
    lookZ: -12,
    fov: 105,
    enableNightProps: true,
    enablePuddles: true,
  },
  {
    id: 'sw-underground',
    label: 'Kanalisation',
    layer: 'underground',
    camX: 0,
    camY: -9.8,
    camZ: -18,
    lookX: 0,
    lookY: -12.2,
    lookZ: -64,
    fov: 105,
  },
  {
    id: 'sw-building-interior',
    label: 'Innenräume',
    layer: 'building_interior',
    camX: 0,
    camY: BUILDING_INTERIOR_Y + 2.1,
    camZ: 3.4,
    lookX: 0,
    lookY: BUILDING_INTERIOR_Y + 1.2,
    lookZ: -2.6,
    fov: 100,
  },
];

export function buildWorldWarmupPasses(isSoftwareGl: boolean): readonly WarmupPassDef[] {
  return isSoftwareGl ? SOFTWARE_GL_WARMUP_PASSES : FULL_WARMUP_PASSES;
}

export function computeWarmupProgress(completed: number, total: number): number {
  if (total <= 0) return 1;
  return Math.max(0, Math.min(1, completed / total));
}

export function getWarmupPhaseLabel(pass: WarmupPassDef | undefined): string {
  if (!pass) return 'Oakbridge bereit';
  return `Lade Region: ${pass.label}`;
}
