import * as THREE from 'three';
import { AABB, ValuableVisualKind } from '../types/game';
import { BuildingInteriorTemplate } from './buildingDoors';
import {
  BUILDING_INTERIOR_Y,
  BUILDING_ROOM_HALF_D,
  BUILDING_ROOM_HALF_W,
  BUILDING_SECOND_FLOOR_OFFSET_Y,
  BUILDING_SINGLE_STORY_H,
  BUILDING_TWO_STORY_H,
  buildTemplateInteriorColliders,
  getInteriorFloorOffsetAt,
  isMultiStoryTemplate,
  STAIR_CORRIDOR,
} from './buildingInteriorLayout';
import {
  HOME_FRIDGE_INTERACT_POS,
  HOME_SHELF_CASH_INTERACT_POS,
  HOME_VALUABLE_SLOTS,
} from './houseLoot';
import {
  getContractHidingSpot,
  HOME_CONTRACT_ITEM_POS,
} from './marcoContracts';
import type { MarcoContractItemKind } from '../types/game';

export { BUILDING_INTERIOR_Y, BUILDING_ROOM_HALF_D, BUILDING_ROOM_HALF_W };

export interface BuiltBuildingInteriors {
  group: THREE.Group;
  colliders: AABB[];
  getActiveColliders: () => AABB[];
  getFloorHeightAt: (x: number, z: number, currentWorldY: number) => number;
  exitPos: { x: number; y: number; z: number };
  spawnPos: { x: number; y: number; z: number };
  lootPos: { x: number; y: number; z: number };
  fridgePos: { x: number; y: number; z: number };
  shelfCashPos: { x: number; y: number; z: number };
  contractItemPos: { x: number; y: number; z: number };
  setTemplate: (
    template: BuildingInteriorTemplate,
    opts?: {
      showSleeper?: boolean;
      showLoot?: boolean;
      showFridgeBeer?: boolean;
      showShelfCash?: boolean;
      valuables?: ReadonlyArray<{ slotIndex: number; visualKind: ValuableVisualKind }>;
      contractItemKind?: MarcoContractItemKind | null;
      contractHidingSpotId?: string | null;
      wallHex?: number;
      isNight?: boolean;
    },
  ) => void;
}

function createWoodPlankTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c8a982';
  ctx.fillRect(0, 0, 256, 256);
  const plankH = 32;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const tone = (row % 3) * 8 - 8;
    ctx.fillStyle = `rgb(${202 + tone}, ${170 + tone}, ${130 + tone})`;
    ctx.fillRect(0, y + 1, 256, plankH - 2);
    ctx.fillStyle = 'rgba(72, 48, 24, 0.25)';
    ctx.fillRect(0, y, 256, 2);
    const seamX = ((row * 97) % 200) + 28;
    ctx.fillRect(seamX, y, 2, plankH);
    ctx.fillStyle = 'rgba(110, 74, 38, 0.12)';
    for (let g = 0; g < 4; g++) {
      ctx.fillRect(0, y + 6 + g * 6, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 3.0);
  return tex;
}

function createTileFloorTexture(lightHex: string, groutHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = lightHex;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createWindowVistaTexture(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  if (isNight) {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.6, '#1e293b');
    grad.addColorStop(1, '#334155');
  } else {
    grad.addColorStop(0, '#60a5fa');
    grad.addColorStop(0.62, '#bae6fd');
    grad.addColorStop(1, '#e0f2fe');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 192);

  // Subtle distant skyline & oak trees outside the window
  ctx.fillStyle = isNight ? '#090d16' : '#64748b';
  ctx.fillRect(14, 118, 44, 74);
  ctx.fillRect(194, 110, 48, 82);
  if (isNight) {
    ctx.fillStyle = '#fde68a';
    for (let wy = 128; wy < 176; wy += 16) {
      ctx.fillRect(22, wy, 8, 8);
      ctx.fillRect(38, wy, 8, 8);
      ctx.fillRect(206, wy - 6, 8, 8);
      ctx.fillRect(224, wy - 6, 8, 8);
    }
  } else {
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(92, 146, 30, 0, Math.PI * 2);
    ctx.arc(138, 152, 26, 0, Math.PI * 2);
    ctx.arc(166, 144, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 168, 256, 24);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildBuildingInteriorSystem(
  scene: THREE.Scene,
): BuiltBuildingInteriors {
  const Y = BUILDING_INTERIOR_Y;
  const W = BUILDING_ROOM_HALF_W * 2;
  const D = BUILDING_ROOM_HALF_D * 2;
  const F2_Y = BUILDING_SECOND_FLOOR_OFFSET_Y;
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  let currentTemplate: BuildingInteriorTemplate = 'home';
  const collidersByTemplate = new Map<BuildingInteriorTemplate, AABB[]>();
  (
    ['home', 'police', 'civic', 'cafe', 'shop', 'motel', 'clinic', 'cabin'] as BuildingInteriorTemplate[]
  ).forEach((t) => {
    collidersByTemplate.set(t, buildTemplateInteriorColliders(t));
  });

  // Procedural textures & PBR materials
  const woodFloorTex = createWoodPlankTexture();
  const tileFloorTex = createTileFloorTexture('#e2e8f0', '#94a3b8');
  const dayVistaTex = createWindowVistaTexture(false);
  const nightVistaTex = createWindowVistaTexture(true);

  const floorMat = new THREE.MeshStandardMaterial({ map: woodFloorTex, color: 0xffffff, roughness: 0.72 });
  const tileMat = new THREE.MeshStandardMaterial({ map: tileFloorTex, color: 0xffffff, roughness: 0.58 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.88 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.94 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4f2b, roughness: 0.72 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x452a19, roughness: 0.76 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.06 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.65 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.28, metalness: 0.82 });
  const glassPaneMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.32,
  });
  const vistaMat = new THREE.MeshBasicMaterial({ map: dayVistaTex });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde68a,
    emissiveIntensity: 1.45,
  });

  const addBox = (
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    offsetY: number,
    z: number,
    mat: THREE.Material,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, Y + offsetY, z);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Multi-pane framed architectural window with exterior vista & optional curtains
  const addWindow = (
    parent: THREE.Group,
    wall: 'north' | 'south' | 'west' | 'east',
    alongPos: number,
    sillOffsetY: number,
    width: number,
    height: number,
    curtainHex?: number,
  ) => {
    const wg = new THREE.Group();
    const cy = Y + sillOffsetY + height / 2;
    if (wall === 'north') {
      wg.position.set(alongPos, cy, -BUILDING_ROOM_HALF_D + 0.14);
    } else if (wall === 'south') {
      wg.position.set(alongPos, cy, BUILDING_ROOM_HALF_D - 0.14);
      wg.rotation.y = Math.PI;
    } else if (wall === 'west') {
      wg.position.set(-BUILDING_ROOM_HALF_W + 0.14, cy, alongPos);
      wg.rotation.y = Math.PI / 2;
    } else {
      wg.position.set(BUILDING_ROOM_HALF_W - 0.14, cy, alongPos);
      wg.rotation.y = -Math.PI / 2;
    }

    // Exterior vista backing, glass, perimeter casing, mullions & sill
    const vista = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.14, height - 0.14), vistaMat);
    vista.position.z = 0.01;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.12, height - 0.12), glassPaneMat);
    glass.position.z = 0.03;

    const frameT = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.09, 0.12), whiteMat);
    frameT.position.set(0, height / 2, 0.04);
    const frameB = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.09, 0.2), whiteMat);
    frameB.position.set(0, -height / 2, 0.07);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.09, height, 0.12), whiteMat);
    frameL.position.set(-width / 2, 0, 0.04);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.09, height, 0.12), whiteMat);
    frameR.position.set(width / 2, 0, 0.04);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.05, height - 0.08, 0.08), whiteMat);
    mullionV.position.z = 0.04;
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 0.05, 0.08), whiteMat);
    mullionH.position.set(0, 0.12, 0.04);

    wg.add(vista, glass, frameT, frameB, frameL, frameR, mullionV, mullionH);

    if (curtainHex !== undefined) {
      const cMat = new THREE.MeshStandardMaterial({ color: curtainHex, roughness: 0.92 });
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, width + 0.52, 8), darkSteelMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, height / 2 + 0.12, 0.12);
      const cLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, height + 0.35, 0.08), cMat);
      cLeft.position.set(-width / 2 - 0.06, -0.05, 0.11);
      const cRight = new THREE.Mesh(new THREE.BoxGeometry(0.32, height + 0.35, 0.08), cMat);
      cRight.position.set(width / 2 + 0.06, -0.05, 0.11);
      wg.add(rod, cLeft, cRight);
    }

    parent.add(wg);
  };

  // Framed interior doorway partition helper
  const addDoorwayWall = (
    parent: THREE.Group,
    axis: 'x' | 'z',
    fixedCoord: number,
    spanStart: number,
    spanEnd: number,
    doorCenter: number,
    doorWidth: number,
    baseOffsetY: number,
    wallHeight: number,
    mat: THREE.Material,
  ) => {
    const doorHalf = doorWidth / 2;
    const leftLen = doorCenter - doorHalf - spanStart;
    const rightLen = spanEnd - (doorCenter + doorHalf);
    const doorH = 2.25;
    const lintelH = Math.max(0.2, wallHeight - doorH);
    const thickness = 0.18;

    const placeWallPart = (
      len: number,
      midAlong: number,
      midY: number,
      h: number,
      m: THREE.Material,
      partThick = thickness,
    ) => {
      if (len <= 0.02) return;
      if (axis === 'x') {
        addBox(parent, len, h, partThick, midAlong, midY, fixedCoord, m);
      } else {
        addBox(parent, partThick, h, len, fixedCoord, midY, midAlong, m);
      }
    };

    placeWallPart(leftLen, spanStart + leftLen / 2, baseOffsetY + wallHeight / 2, wallHeight, mat);
    placeWallPart(rightLen, doorCenter + doorHalf + rightLen / 2, baseOffsetY + wallHeight / 2, wallHeight, mat);
    placeWallPart(doorWidth, doorCenter, baseOffsetY + doorH + lintelH / 2, lintelH, mat);
    // Door trim jambs sitting proud (0.24m) to cleanly bridge any wall edge seam
    placeWallPart(0.1, doorCenter - doorHalf + 0.03, baseOffsetY + doorH / 2, doorH, darkWoodMat, 0.24);
    placeWallPart(0.1, doorCenter + doorHalf - 0.03, baseOffsetY + doorH / 2, doorH, darkWoodMat, 0.24);
    placeWallPart(doorWidth + 0.14, doorCenter, baseOffsetY + doorH + 0.04, 0.1, darkWoodMat, 0.24);
  };

  // Shared Floor, Perimeter Exit Door & Baseboards
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.25, D), floorMat);
  floor.position.set(0, Y - 0.125, 0);
  floor.receiveShadow = true;

  const exitDoor = addBox(group, 1.48, 2.42, 0.14, 0, 1.21, BUILDING_ROOM_HALF_D - 0.12, darkWoodMat);
  void exitDoor;
  addBox(group, 1.66, 2.52, 0.08, 0, 1.26, BUILDING_ROOM_HALF_D - 0.1, whiteMat);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), brassMat);
  knob.position.set(0.55, Y + 1.1, BUILDING_ROOM_HALF_D - 0.22);
  addBox(
    group,
    1.15,
    0.26,
    0.08,
    0,
    2.68,
    BUILDING_ROOM_HALF_D - 0.14,
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.9 }),
  );
  addBox(
    group,
    1.95,
    0.03,
    1.05,
    0,
    0.015,
    BUILDING_ROOM_HALF_D - 0.78,
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.95 }),
  );
  group.add(floor, knob);

  // Calibrated interior point lighting (1 warm ground light + 1 fill + 1 upper floor light)
  const roomLightEG = new THREE.PointLight(0xfff4dd, 14, 16, 1.2);
  roomLightEG.position.set(-1.5, Y + 2.75, 0.2);
  const roomLightFoyer = new THREE.PointLight(0xfef9ec, 11, 15, 1.2);
  roomLightFoyer.position.set(3.4, Y + 2.75, 1.5);
  const roomLightOG = new THREE.PointLight(0xfff6e5, 14, 16, 1.2);
  roomLightOG.position.set(-1.4, Y + F2_Y + 2.9, -0.4);
  group.add(roomLightEG, roomLightFoyer, roomLightOG);

  // =========================================================================
  // SHARED ARCHITECTURAL SHELLS (1-Story vs 2-Story w/ Stairs & Balustrade)
  // =========================================================================
  const buildOuterShell = (
    target: THREE.Group,
    ceilH: number,
    isTwoStory: boolean,
    skipEgLights = false,
  ) => {
    addBox(target, W, ceilH, 0.24, 0, ceilH / 2, -BUILDING_ROOM_HALF_D, wallMat);
    addBox(target, W, ceilH, 0.24, 0, ceilH / 2, BUILDING_ROOM_HALF_D, wallMat);
    addBox(target, 0.24, ceilH, D, -BUILDING_ROOM_HALF_W, ceilH / 2, 0, wallMat);
    addBox(target, 0.24, ceilH, D, BUILDING_ROOM_HALF_W, ceilH / 2, 0, wallMat);
    addBox(target, W, 0.2, D, 0, ceilH + 0.1, 0, ceilMat);

    // Baseboards
    addBox(target, W - 0.3, 0.16, 0.06, 0, 0.08, -BUILDING_ROOM_HALF_D + 0.14, trimMat);
    addBox(target, 0.06, 0.16, D - 0.3, -BUILDING_ROOM_HALF_W + 0.14, 0.08, 0, trimMat);
    addBox(target, 0.06, 0.16, D - 0.3, BUILDING_ROOM_HALF_W - 0.14, 0.08, 0, trimMat);

    // Ground Floor Windows (North, West, South flanking door)
    addWindow(target, 'north', -3.2, 1.05, 1.9, 1.35, 0x334155);
    addWindow(target, 'north', 1.2, 1.05, 1.9, 1.35, 0x334155);
    addWindow(target, 'west', 1.8, 1.05, 1.9, 1.35, 0x334155);
    addWindow(target, 'south', -3.3, 1.05, 1.8, 1.35);
    addWindow(target, 'south', 2.4, 1.05, 1.5, 1.35);

    // Ground floor ceiling light panels
    if (!skipEgLights) {
      [-2.5, 1.2].forEach((lx) => {
        addBox(target, 1.35, 0.06, 0.45, lx, (isTwoStory ? F2_Y - 0.22 : ceilH) - 0.04, 0.5, lampGlowMat);
      });
    }

    if (isTwoStory) {
      // Second floor windows (all 4 walls!)
      addWindow(target, 'north', -3.2, F2_Y + 0.95, 1.9, 1.4, 0x475569);
      addWindow(target, 'north', 1.2, F2_Y + 0.95, 1.9, 1.4, 0x475569);
      addWindow(target, 'west', -1.8, F2_Y + 0.95, 1.9, 1.4, 0x475569);
      addWindow(target, 'west', 2.4, F2_Y + 0.95, 1.8, 1.4, 0x475569);
      addWindow(target, 'east', 1.4, F2_Y + 0.6, 1.9, 1.9);
      addWindow(target, 'south', -3.3, F2_Y + 0.95, 1.8, 1.4);
      addWindow(target, 'south', 1.8, F2_Y + 0.95, 1.6, 1.4);

      // Upper baseboards & ceiling panels
      addBox(target, W - 0.3, 0.14, 0.06, 0, F2_Y + 0.07, -BUILDING_ROOM_HALF_D + 0.14, trimMat);
      addBox(target, 0.06, 0.14, D - 0.3, -BUILDING_ROOM_HALF_W + 0.14, F2_Y + 0.07, 0, trimMat);
      [-2.2, 1.4].forEach((lx) => {
        addBox(target, 1.4, 0.06, 0.45, lx, ceilH - 0.04, -0.8, lampGlowMat);
      });

      // East Staircase (14 treads along x=4.0..5.85, z=2.6 -> -2.2) + under-stair closet partition
      const steps = 14;
      const run = STAIR_CORRIDOR.bottomZ - STAIR_CORRIDOR.topZ;
      const treadD = run / steps;
      const stepH = F2_Y / steps;
      for (let s = 0; s < steps; s++) {
        const sy = (s + 0.5) * stepH;
        const sz = STAIR_CORRIDOR.bottomZ - (s + 0.5) * treadD;
        addBox(target, 1.85, stepH * 0.92, treadD + 0.03, 4.92, sy - stepH * 0.04, sz, woodMat);
        // Dark tread nosing strip
        addBox(target, 1.86, 0.03, 0.06, 4.92, (s + 1) * stepH, sz + treadD * 0.45, darkWoodMat);
      }
      // Under-stair partition wall along x=3.80 (z=-5.1..1.4) + closet door
      addBox(target, 0.18, F2_Y, 6.5, 3.8, F2_Y / 2, -1.85, wallMat);
      addBox(target, 0.06, 2.05, 0.95, 3.69, 1.025, -0.2, darkWoodMat);
      const closetKnob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), brassMat);
      closetKnob.position.set(3.64, Y + 1.0, 0.15);
      target.add(closetKnob);

      // Sloped stair handrail along x = 3.92
      const railSlopeLen = Math.hypot(run, F2_Y);
      const railAngle = Math.atan2(F2_Y, run);
      const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, railSlopeLen), darkWoodMat);
      stairRail.position.set(3.94, Y + F2_Y / 2 + 0.92, (STAIR_CORRIDOR.bottomZ + STAIR_CORRIDOR.topZ) / 2);
      stairRail.rotation.x = railAngle;
      target.add(stairRail);
      for (let p = 0; p <= 6; p++) {
        const frac = p / 6;
        const pz = STAIR_CORRIDOR.bottomZ - frac * run;
        const py = frac * F2_Y;
        addBox(target, 0.06, 0.92, 0.06, 3.94, py + 0.46, pz, trimMat);
      }

      // Upper floor balustrade protecting East gallery edge (x=3.78, z=-2.2..5.05)
      addBox(target, 0.1, 0.08, 7.25, STAIR_CORRIDOR.railX, F2_Y + 0.96, 1.425, darkWoodMat);
      addBox(target, 0.08, 0.08, 7.25, STAIR_CORRIDOR.railX, F2_Y + 0.04, 1.425, darkWoodMat);
      for (let bz = -2.1; bz <= 4.9; bz += 0.55) {
        addBox(target, 0.05, 0.92, 0.05, STAIR_CORRIDOR.railX, F2_Y + 0.48, bz, trimMat);
      }
      // Corner newel post at landing entrance
      addBox(target, 0.14, 1.08, 0.14, STAIR_CORRIDOR.railX, F2_Y + 0.54, -2.2, darkWoodMat);
    }
  };

  // Helper to build a standard upper floor slab with stairwell cutout (x: 3.8..6.0, z: -2.2..5.2)
  const addStandardUpperSlab = (target: THREE.Group, upperFloorMat: THREE.Material) => {
    // Main upper floor (x: -6.0..3.8, z: -5.2..5.2)
    addBox(target, 9.8, 0.22, D, -1.1, F2_Y - 0.11, 0, upperFloorMat);
    // Top stair landing slab (x: 3.8..6.0, z: -5.2..-2.2)
    addBox(target, 2.2, 0.22, 3.0, 4.9, F2_Y - 0.11, -3.7, upperFloorMat);
  };

  // Composite potted indoor plant helper
  const addPottedPlant = (parent: THREE.Group, x: number, offsetY: number, z: number, scale = 1.0) => {
    const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    addBox(parent, 0.44 * scale, 0.42 * scale, 0.44 * scale, x, offsetY + 0.21 * scale, z, potMat);
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.18 * scale, 0.65 * scale, 5), leafMat);
      const a = (i * Math.PI) / 2 + 0.4;
      leaf.position.set(x + Math.cos(a) * 0.14 * scale, Y + offsetY + 0.62 * scale, z + Math.sin(a) * 0.14 * scale);
      leaf.rotation.z = Math.cos(a) * 0.35;
      leaf.rotation.x = Math.sin(a) * 0.35;
      parent.add(leaf);
    }
  };

  // =========================================================================
  // TEMPLATE 1: PRIVATE HOME (2 Stories: Living + Kitchen EG, Master Bed + Bath OG)
  // =========================================================================
  const homeGroup = new THREE.Group();
  buildOuterShell(homeGroup, BUILDING_TWO_STORY_H, true);
  addStandardUpperSlab(homeGroup, floorMat);

  // EG: Living Room (front-left) + Kitchen/Dining (back-left)
  addDoorwayWall(homeGroup, 'x', -1.25, -5.85, 3.7, 0.85, 1.8, 0, F2_Y - 0.22, wallMat);
  addBox(homeGroup, 4.3, 0.03, 3.1, -3.45, 0.015, 1.7, new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.95 }));
  // Multi-part Sofa
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.86 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.88 });
  addBox(homeGroup, 2.45, 0.34, 0.92, -3.55, 0.24, 2.35, sofaMat);
  addBox(homeGroup, 2.45, 0.56, 0.2, -3.55, 0.64, 2.71, sofaMat);
  addBox(homeGroup, 0.22, 0.52, 0.92, -4.68, 0.44, 2.35, sofaMat);
  addBox(homeGroup, 0.22, 0.52, 0.92, -2.42, 0.44, 2.35, sofaMat);
  addBox(homeGroup, 0.38, 0.34, 0.16, -4.25, 0.56, 2.48, cushionMat);
  addBox(homeGroup, 0.38, 0.34, 0.16, -2.85, 0.56, 2.48, cushionMat);
  // Coffee table + book + mug
  addBox(homeGroup, 1.32, 0.07, 0.7, -3.55, 0.4, 0.75, darkWoodMat);
  [[-4.1, 0.48], [-3.0, 0.48], [-4.1, 1.02], [-3.0, 1.02]].forEach(([lx, lz]) => {
    addBox(homeGroup, 0.08, 0.36, 0.08, lx, 0.18, lz, darkWoodMat);
  });
  addBox(homeGroup, 0.32, 0.06, 0.24, -3.75, 0.46, 0.72, new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
  // TV Console + Flatscreen TV + Framed Art
  addBox(homeGroup, 1.9, 0.52, 0.48, -3.55, 0.26, -0.75, darkWoodMat);
  addBox(homeGroup, 1.45, 0.82, 0.07, -3.55, 1.02, -0.75, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25 }));
  addBox(homeGroup, 1.1, 0.75, 0.06, -5.84, 1.85, 0.4, new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 }));
  addPottedPlant(homeGroup, -1.6, 0, 3.8, 1.05);

  // EG Kitchen & Dining (z: -5.0..-1.4)
  addBox(homeGroup, 4.4, 0.03, 3.4, -3.5, 0.015, -3.2, tileMat);
  addBox(homeGroup, 0.82, 0.88, 3.1, -5.35, 0.44, -2.9, whiteMat);
  addBox(homeGroup, 0.88, 0.08, 3.16, -5.35, 0.92, -2.9, darkSteelMat);
  // Sink & chrome faucet
  addBox(homeGroup, 0.48, 0.04, 0.62, -5.3, 0.97, -3.5, steelMat);
  addBox(homeGroup, 0.06, 0.28, 0.06, -5.62, 1.1, -3.5, steelMat);
  // Range hood + Stove
  addBox(homeGroup, 0.75, 0.65, 0.82, -5.35, 2.35, -2.15, steelMat);
  // Tall Stainless Fridge with Beer Bottles inside / indicator strip
  addBox(homeGroup, 0.88, 1.88, 0.88, -5.32, 0.94, -4.65, steelMat);
  // Freezer seam & vertical handles on East face (facing kitchen)
  addBox(homeGroup, 0.04, 0.04, 0.84, -4.87, 1.28, -4.65, darkSteelMat);
  addBox(homeGroup, 0.06, 0.36, 0.04, -4.84, 1.54, -4.35, darkSteelMat);
  addBox(homeGroup, 0.06, 0.56, 0.04, -4.84, 0.86, -4.35, darkSteelMat);
  const fridgeBeerGroup = new THREE.Group();
  const coldGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const beerGlassMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    emissive: 0x14532d,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const beerCapMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const fridgeGlowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.1), coldGlowMat);
  fridgeGlowStrip.position.set(-4.86, Y + 0.96, -4.65);
  fridgeBeerGroup.add(fridgeGlowStrip);
  // Two visible chilled beer bottles resting right beside the fridge handle / tray
  [-4.46, -4.28].forEach((bz) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.2, 8), beerGlassMat);
    body.position.set(-5.05, Y + 1.98, bz);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.09, 8), beerGlassMat);
    neck.position.set(-5.05, Y + 2.12, bz);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 8), beerCapMat);
    cap.position.set(-5.05, Y + 2.17, bz);
    fridgeBeerGroup.add(body, neck, cap);
  });
  homeGroup.add(fridgeBeerGroup);

  // EG Wall Shelf (Regal) with lootable Cash Stacks on middle shelf
  addBox(homeGroup, 1.72, 1.95, 0.42, 1.25, 0.975, -4.88, darkWoodMat);
  [0.52, 1.06, 1.56].forEach((sy) => {
    addBox(homeGroup, 1.62, 0.05, 0.38, 1.25, sy, -4.8, woodMat);
  });
  // Small decorative book on top shelf
  addBox(homeGroup, 0.24, 0.3, 0.18, 0.72, 1.73, -4.8, new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
  addBox(homeGroup, 0.2, 0.26, 0.18, 0.96, 1.71, -4.8, new THREE.MeshStandardMaterial({ color: 0xb91c1c }));
  const shelfCashGroup = new THREE.Group();
  const billMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.95,
    roughness: 0.35,
  });
  const billBandMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });
  [-0.25, 0.25].forEach((ox) => {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.18), billMat);
    stack.position.set(1.25 + ox, Y + 1.13, -4.74);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.19), billBandMat);
    band.position.set(1.25 + ox, Y + 1.13, -4.74);
    shelfCashGroup.add(stack, band);
  });
  homeGroup.add(shelfCashGroup);

  // Dining Table + 4 Chairs
  addBox(homeGroup, 1.55, 0.08, 1.1, -2.2, 0.76, -3.25, woodMat);
  [[-2.85, -3.7], [-1.55, -3.7], [-2.85, -2.8], [-1.55, -2.8]].forEach(([lx, lz]) => {
    addBox(homeGroup, 0.08, 0.72, 0.08, lx, 0.36, lz, darkWoodMat);
  });
  [[-2.2, -4.02], [-2.2, -2.48], [-3.15, -3.25], [-1.25, -3.25]].forEach(([cx, cz]) => {
    addBox(homeGroup, 0.42, 0.08, 0.42, cx, 0.45, cz, darkWoodMat);
    addBox(homeGroup, 0.08, 0.38, 0.08, cx, 0.22, cz, darkWoodMat);
  });

  // OG: Master Bedroom (North-West & Center) + Framed En-Suite Bathroom (South-West)
  addDoorwayWall(homeGroup, 'x', 0.45, -5.85, -2.2, -4.0, 1.35, F2_Y, 3.2, wallMat);
  addDoorwayWall(homeGroup, 'z', -2.25, 0.45, 5.05, 1.5, 1.35, F2_Y, 3.2, wallMat);
  // Bedroom Rug + Double Bed + Headboard + Quilted Blanket + Nightstands & Lamps
  addBox(homeGroup, 3.4, 0.03, 2.8, -3.7, F2_Y + 0.015, -3.1, new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.94 }));
  addBox(homeGroup, 2.1, 0.36, 2.35, -4.15, F2_Y + 0.18, -3.35, darkWoodMat);
  addBox(homeGroup, 2.15, 1.05, 0.14, -4.15, F2_Y + 0.65, -4.55, darkWoodMat);
  addBox(homeGroup, 1.94, 0.24, 2.18, -4.15, F2_Y + 0.48, -3.32, whiteMat);
  addBox(homeGroup, 1.96, 0.26, 1.48, -4.15, F2_Y + 0.51, -2.92, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.88 }));
  addBox(homeGroup, 0.72, 0.15, 0.42, -4.62, F2_Y + 0.66, -4.12, whiteMat);
  addBox(homeGroup, 0.72, 0.15, 0.42, -3.68, F2_Y + 0.66, -4.12, whiteMat);
  addBox(homeGroup, 0.55, 0.54, 0.52, -5.48, F2_Y + 0.27, -4.2, woodMat);
  addBox(homeGroup, 0.24, 0.28, 0.24, -5.48, F2_Y + 0.68, -4.2, lampGlowMat);

  // Bedroom Dresser (loot spot!) + Mirror + Sideboard (valuable slot 5)
  addBox(homeGroup, 1.45, 0.88, 0.62, -2.25, F2_Y + 0.44, -4.45, woodMat);
  addBox(homeGroup, 0.95, 0.85, 0.05, -2.25, F2_Y + 1.55, -4.95, steelMat);
  addBox(homeGroup, 0.95, 0.76, 0.52, -0.35, F2_Y + 0.38, -4.55, darkWoodMat);

  // Dynamic Valuable Props across the 6 HOME_VALUABLE_SLOTS
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    metalness: 0.82,
    roughness: 0.22,
  });
  const velvetRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 });
  const tvBodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.4 });
  const tvScreenMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.35,
    roughness: 0.15,
  });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.22 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });

  const makeValuablePropMesh = (kind: ValuableVisualKind): THREE.Group => {
    const g = new THREE.Group();
    const glowRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.27, 16), ringMat);
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.015;
    g.add(glowRing);

    switch (kind) {
      case 'tv': {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.2), tvBodyMat);
        base.position.y = 0.025;
        const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), tvBodyMat);
        neck.position.y = 0.12;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.6, 0.06), tvBodyMat);
        panel.position.y = 0.46;
        const scr = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.51, 0.02), tvScreenMat);
        scr.position.set(0, 0.46, 0.032);
        g.add(base, neck, panel, scr);
        break;
      }
      case 'jewelry': {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.22), velvetRedMat);
        box.position.y = 0.06;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), coldGlowMat);
        gem.position.y = 0.19;
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12), goldMat);
        band.position.y = 0.14;
        g.add(box, gem, band);
        break;
      }
      case 'gold': {
        [
          [-0.09, 0.045, 0],
          [0.09, 0.045, 0],
          [0, 0.12, 0],
        ].forEach(([bx, by, bz]) => {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.075, 0.28), goldMat);
          bar.position.set(bx, by, bz);
          g.add(bar);
        });
        break;
      }
      case 'watch': {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.2), velvetRedMat);
        cushion.position.y = 0.04;
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 12), goldMat);
        dial.position.y = 0.11;
        g.add(cushion, dial);
        break;
      }
      case 'art': {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.06), goldMat);
        frame.position.y = 0.24;
        const canvas = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.34, 0.07),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0ea5e9, emissiveIntensity: 0.2 }),
        );
        canvas.position.y = 0.24;
        g.add(frame, canvas);
        break;
      }
      case 'laptop': {
        const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.28), silverMat);
        bottom.position.y = 0.015;
        const lid = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 0.025), silverMat);
        lid.position.set(0, 0.14, -0.12);
        lid.rotation.x = -0.22;
        const scr = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.21, 0.03), tvScreenMat);
        scr.position.set(0, 0.14, -0.115);
        scr.rotation.x = -0.22;
        g.add(bottom, lid, scr);
        break;
      }
      case 'vase': {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.26, 10), goldMat);
        base.position.y = 0.13;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.1, 10), goldMat);
        neck.position.y = 0.3;
        g.add(base, neck);
        break;
      }
      default: {
        // camera / console / radio stylized prop
        const bodyColor =
          kind === 'camera' ? 0x1e293b : kind === 'console' ? 0xf8fafc : 0x78350f;
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.16, 0.24),
          new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.4 }),
        );
        body.position.y = 0.08;
        const accent = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 10), goldMat);
        accent.rotation.x = Math.PI / 2;
        accent.position.set(0, 0.09, 0.12);
        g.add(body, accent);
        break;
      }
    }
    return g;
  };

  const valuableSlotGroups: THREE.Group[] = HOME_VALUABLE_SLOTS.map((slot) => {
    const sg = new THREE.Group();
    sg.position.set(slot.x, Y + slot.surfaceOffsetY, slot.z);
    sg.visible = false;
    homeGroup.add(sg);
    return sg;
  });

  // Discreet Marco Contract Objective Prop (hidden on shelves, under the bed, or on sideboards)
  const contractItemGroup = new THREE.Group();
  contractItemGroup.visible = false;

  const contractObjHolder = new THREE.Group();
  contractItemGroup.add(contractObjHolder);

  const makeContractItemMesh = (kind: MarcoContractItemKind): THREE.Group => {
    const g = new THREE.Group();
    const subtleAccent = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.22,
      roughness: 0.45,
      metalness: 0.4,
    });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.7,
    });
    if (kind === 'usb') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.22), darkMetal);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.07), steelMat);
      tip.position.z = 0.14;
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, 0.04), subtleAccent);
      led.position.set(0, 0.028, -0.05);
      g.add(body, tip, led);
    } else if (kind === 'hdd') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.26), darkMetal);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.02), subtleAccent);
      strip.position.set(0, 0.03, 0.09);
      g.add(box, strip);
    } else if (kind === 'chip') {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.025, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.5 }),
      );
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.09), subtleAccent);
      core.position.y = 0.018;
      g.add(board, core);
    } else if (kind === 'blueprint') {
      const roll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.36, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.75 }),
      );
      roll.rotation.z = Math.PI / 2;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.008, 6, 12), subtleAccent);
      band.rotation.y = Math.PI / 2;
      g.add(roll, band);
    } else if (kind === 'notebook') {
      const cover = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.045, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }),
      );
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.048, 0.025), subtleAccent);
      g.add(cover, band);
    } else {
      // dossier
      const folder = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.04, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 }),
      );
      const seal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.05), subtleAccent);
      seal.position.set(0, 0.025, 0.01);
      g.add(folder, seal);
    }
    return g;
  };
  homeGroup.add(contractItemGroup);

  // Sleeping resident on Upper Floor Master Bed at night
  const sleeperGroup = new THREE.Group();
  const sleepHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.36, 0.36),
    new THREE.MeshStandardMaterial({ color: 0xf1c7a4, roughness: 0.75 }),
  );
  sleepHead.position.set(-4.15, Y + F2_Y + 0.78, -4.05);
  const sleepCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.14, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 }),
  );
  sleepCap.position.set(-4.15, Y + F2_Y + 0.92, -4.1);
  const sleepBump = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.22, 1.32),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.88 }),
  );
  sleepBump.position.set(-4.15, Y + F2_Y + 0.68, -3.12);
  sleeperGroup.add(sleepHead, sleepCap, sleepBump);
  homeGroup.add(sleeperGroup);

  // Lootable cash stash sitting on OG Bedroom Dresser
  const lootGroup = new THREE.Group();
  const stashBills = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.14, 0.26),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.85,
      roughness: 0.38,
    }),
  );
  stashBills.position.set(-1.92, Y + F2_Y + 0.95, -4.45);
  lootGroup.add(stashBills);
  homeGroup.add(lootGroup);

  // OG Bathroom (South-West tile room: Bathtub, Vanity Sink, Mirror, Porcelain Toilet)
  addBox(homeGroup, 3.55, 0.03, 4.5, -4.05, F2_Y + 0.015, 2.75, tileMat);
  addBox(homeGroup, 1.2, 0.56, 0.92, -5.15, F2_Y + 0.28, 4.35, whiteMat);
  addBox(homeGroup, 0.95, 0.08, 0.68, -5.15, F2_Y + 0.54, 4.35, new THREE.MeshStandardMaterial({ color: 0xbae6fd }));
  addBox(homeGroup, 0.9, 0.85, 0.55, -3.65, F2_Y + 0.425, 4.72, woodMat);
  addBox(homeGroup, 0.58, 0.06, 0.42, -3.65, F2_Y + 0.88, 4.7, whiteMat);
  addBox(homeGroup, 0.72, 0.82, 0.05, -3.65, F2_Y + 1.55, 4.96, steelMat);
  addBox(homeGroup, 0.44, 0.42, 0.55, -5.3, F2_Y + 0.21, 2.45, whiteMat);
  addBox(homeGroup, 0.44, 0.48, 0.22, -5.65, F2_Y + 0.58, 2.45, whiteMat);

  // =========================================================================
  // TEMPLATE 2: POLIZEI-STATION (2 Stories: Lobby + Cells EG, Detectives OG)
  // =========================================================================
  const policeGroup = new THREE.Group();
  buildOuterShell(policeGroup, BUILDING_TWO_STORY_H, true);
  addStandardUpperSlab(policeGroup, tileMat);
  const pdBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
  addBox(policeGroup, 8.8, 0.22, 0.08, -1.3, 0.85, -BUILDING_ROOM_HALF_D + 0.14, pdBlueMat);
  // EG Lobby Reception + Dual Monitors + Corkboard + Waiting Bench
  addBox(policeGroup, 3.4, 1.02, 0.9, -2.8, 0.51, -0.5, trimMat);
  [-3.4, -2.2].forEach((mx) => {
    addBox(policeGroup, 0.58, 0.38, 0.06, mx, 1.25, -0.55, new THREE.MeshStandardMaterial({ color: 0x0f172a }));
  });
  addBox(policeGroup, 1.85, 1.05, 0.08, -1.0, 1.85, -BUILDING_ROOM_HALF_D + 0.16, new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 }));
  // Holding Cell (North-Center/East beside stairs wall)
  addBox(policeGroup, 0.14, F2_Y - 0.22, 4.3, 0.35, (F2_Y - 0.22) / 2, -2.95, darkSteelMat);
  for (let bx = 0.5; bx <= 3.55; bx += 0.42) {
    addBox(policeGroup, 0.07, F2_Y - 0.22, 0.07, bx, (F2_Y - 0.22) / 2, -0.85, steelMat);
  }
  addBox(policeGroup, 2.0, 0.42, 0.75, 2.45, 0.21, -4.25, darkSteelMat);
  // OG Detectives' Bullpen & Briefing Room
  addBox(policeGroup, 2.55, 0.08, 1.25, -3.2, F2_Y + 0.76, -2.8, woodMat);
  addBox(policeGroup, 2.05, 0.78, 0.9, -3.6, F2_Y + 0.39, 2.6, darkWoodMat);
  addBox(policeGroup, 0.62, 0.4, 0.06, -3.6, F2_Y + 1.0, 2.55, new THREE.MeshStandardMaterial({ color: 0x0f172a }));
  addBox(policeGroup, 2.35, 1.65, 0.65, 1.4, F2_Y + 0.825, -4.45, steelMat);
  addBox(policeGroup, 1.85, 1.1, 0.07, -1.0, F2_Y + 1.85, -BUILDING_ROOM_HALF_D + 0.16, whiteMat);

  // =========================================================================
  // TEMPLATE 3: RATHAUS OAKBRIDGE (2 Stories + Double-Height Center Atrium!)
  // =========================================================================
  const civicGroup = new THREE.Group();
  buildOuterShell(civicGroup, BUILDING_TWO_STORY_H, true, true);
  // Gallery ceiling lights placed cleanly underneath West & East slabs (not in atrium void!)
  [-3.95, 2.85].forEach((lx) => {
    addBox(civicGroup, 1.15, 0.06, 0.45, lx, F2_Y - 0.26, 0.5, lampGlowMat);
  });
  // U-shaped Upper Gallery Slabs leaving Center Atrium (-1.9..+1.9, -0.45..+5.2) open!
  addBox(civicGroup, 4.1, 0.22, D, -3.95, F2_Y - 0.11, 0, marbleMat); // West gallery
  addBox(civicGroup, 3.8, 0.22, 4.75, 0, F2_Y - 0.11, -2.825, marbleMat); // North council deck
  addBox(civicGroup, 1.9, 0.22, D, 2.85, F2_Y - 0.11, 0, marbleMat); // East gallery bridge
  addBox(civicGroup, 2.2, 0.22, 3.0, 4.9, F2_Y - 0.11, -3.7, marbleMat); // Stair landing
  // Atrium gallery railings
  addBox(civicGroup, 3.9, 0.08, 0.1, 0, F2_Y + 0.96, -0.45, brassMat);
  addBox(civicGroup, 0.1, 0.08, 5.6, -1.95, F2_Y + 0.96, 2.35, brassMat);
  addBox(civicGroup, 0.1, 0.08, 5.6, 1.95, F2_Y + 0.96, 2.35, brassMat);
  for (let bx = -1.75; bx <= 1.75; bx += 0.5) {
    addBox(civicGroup, 0.05, 0.92, 0.05, bx, F2_Y + 0.48, -0.45, darkWoodMat);
  }
  for (let bz = -0.25; bz <= 4.8; bz += 0.55) {
    addBox(civicGroup, 0.05, 0.92, 0.05, -1.95, F2_Y + 0.48, bz, darkWoodMat);
    addBox(civicGroup, 0.05, 0.92, 0.05, 1.95, F2_Y + 0.48, bz, darkWoodMat);
  }
  // EG Lobby Carpet, Marble Columns & Grand Atrium Chandelier
  const redCarpet = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.94 });
  addBox(civicGroup, 2.3, 0.03, D - 0.9, 0, 0.015, 0, redCarpet);
  addBox(civicGroup, 4.3, 1.05, 0.95, 0, 0.525, -3.3, darkWoodMat);
  [[-2.4, 1.4], [2.1, 1.4]].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, BUILDING_TWO_STORY_H - 0.2, 12), marbleMat);
    col.position.set(cx, Y + (BUILDING_TWO_STORY_H - 0.2) / 2, cz);
    civicGroup.add(col);
  });
  const chandStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), brassMat);
  chandStem.position.set(0, Y + BUILDING_TWO_STORY_H - 0.75, 2.0);
  const chandRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 20), brassMat);
  chandRing.rotation.x = Math.PI / 2;
  chandRing.position.set(0, Y + BUILDING_TWO_STORY_H - 1.55, 2.0);
  civicGroup.add(chandStem, chandRing);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lampGlowMat);
    bulb.position.set(Math.cos(a) * 0.95, Y + BUILDING_TWO_STORY_H - 1.42, 2.0 + Math.sin(a) * 0.95);
    civicGroup.add(bulb);
  }
  // OG Council Desk & Flags
  addBox(civicGroup, 4.5, 1.05, 1.1, -0.5, F2_Y + 0.525, -3.2, darkWoodMat);
  addBox(civicGroup, 0.65, 1.9, 0.14, -4.4, F2_Y + 1.95, -BUILDING_ROOM_HALF_D + 0.16, new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));

  // =========================================================================
  // TEMPLATE 4: SHOP (Klamottenladen & Fischladen — 2 Stories: Retail EG, Stock OG)
  // =========================================================================
  const shopGroup = new THREE.Group();
  buildOuterShell(shopGroup, BUILDING_TWO_STORY_H, true);
  addStandardUpperSlab(shopGroup, tileMat);
  // EG Retail Counter, Glass Display & Clothing Racks
  addBox(shopGroup, 3.3, 1.0, 0.88, -0.5, 0.5, -3.4, trimMat);
  addBox(shopGroup, 0.45, 0.35, 0.35, -0.8, 1.18, -3.4, steelMat);
  addBox(shopGroup, 1.05, 1.45, 2.9, -3.9, 0.725, -0.4, steelMat);
  addBox(shopGroup, 1.05, 0.85, 2.5, 1.8, 0.425, 0.2, woodMat);
  // Colorful stacked folded merchandise
  [0x0ea5e9, 0xa855f7, 0x10b981].forEach((hex, idx) => {
    addBox(shopGroup, 0.55, 0.28, 0.45, 1.8, 0.98, -0.6 + idx * 0.8, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78 }));
  });
  // OG Stockroom Shelving & Packing Table
  addBox(shopGroup, 1.1, 1.95, 4.3, -4.4, F2_Y + 0.975, -2.0, darkSteelMat);
  for (let bz = -3.6; bz <= -0.4; bz += 1.05) {
    addBox(shopGroup, 0.75, 0.48, 0.72, -4.4, F2_Y + 1.18, bz, new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 }));
  }
  addBox(shopGroup, 2.1, 0.85, 1.05, -0.6, F2_Y + 0.425, -2.6, woodMat);

  // =========================================================================
  // TEMPLATE 5: MOTEL OAKBRIDGE (2 Stories: Reception EG, Deluxe Suite OG)
  // =========================================================================
  const motelGroup = new THREE.Group();
  buildOuterShell(motelGroup, BUILDING_TWO_STORY_H, true);
  addStandardUpperSlab(motelGroup, floorMat);
  const motelPinkMat = new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.5 });
  const motelTealMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.85 });
  addBox(motelGroup, 3.5, 1.02, 0.9, -2.8, 0.51, -3.3, new THREE.MeshStandardMaterial({ color: 0x831843, roughness: 0.75 }));
  addBox(motelGroup, 0.82, 1.9, 1.05, -5.3, 0.95, 2.2, motelPinkMat);
  addBox(motelGroup, 1.85, 0.52, 0.9, 1.6, 0.26, -1.2, motelTealMat);
  // OG Deluxe Suite Partition & Double Bed
  addDoorwayWall(motelGroup, 'x', 0.7, -5.85, 3.7, -0.35, 1.5, F2_Y, 3.2, wallMat);
  addBox(motelGroup, 2.1, 0.48, 2.3, -3.6, F2_Y + 0.24, -3.1, woodMat);
  addBox(motelGroup, 1.95, 0.24, 2.15, -3.6, F2_Y + 0.58, -3.1, whiteMat);
  addBox(motelGroup, 1.96, 0.24, 1.4, -3.6, F2_Y + 0.6, -2.7, motelTealMat);
  addBox(motelGroup, 1.55, 0.88, 0.72, 1.4, F2_Y + 0.44, -3.6, darkWoodMat);

  // =========================================================================
  // TEMPLATE 6: OAKBRIDGE KLINIK (2 Stories: Triage EG, Recovery Ward OG)
  // =========================================================================
  const clinicGroup = new THREE.Group();
  buildOuterShell(clinicGroup, BUILDING_TWO_STORY_H, true);
  addStandardUpperSlab(clinicGroup, tileMat);
  const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35 });
  const medBlueMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.55 });
  addBox(clinicGroup, 3.3, 1.0, 0.9, -3.1, 0.5, -3.2, whiteMat);
  addBox(clinicGroup, 1.0, 0.26, 0.08, -1.0, 2.05, -BUILDING_ROOM_HALF_D + 0.16, redCrossMat);
  addBox(clinicGroup, 0.26, 1.0, 0.08, -1.0, 2.05, -BUILDING_ROOM_HALF_D + 0.16, redCrossMat);
  addBox(clinicGroup, 2.1, 0.62, 1.05, 1.4, 0.31, -2.6, whiteMat);
  addBox(clinicGroup, 2.0, 0.12, 0.95, 1.4, 0.68, -2.6, medBlueMat);
  addBox(clinicGroup, 1.8, 0.46, 0.58, 1.8, 0.23, 1.6, medBlueMat);
  // OG Recovery Ward: 2 hospital beds + ECG monitors + Lab desk
  [-3.2, 0.4].forEach((bz) => {
    addBox(clinicGroup, 2.05, 0.62, 1.08, -4.1, F2_Y + 0.31, bz, whiteMat);
    addBox(clinicGroup, 1.95, 0.12, 0.98, -4.1, F2_Y + 0.68, bz, medBlueMat);
  });
  addBox(clinicGroup, 2.0, 0.86, 0.86, 1.2, F2_Y + 0.43, -3.4, steelMat);

  // =========================================================================
  // TEMPLATE 7: CAFÉ (1 Story — Cozy Espresso Bar, Chalkboard, Bistro Tables)
  // =========================================================================
  const cafeGroup = new THREE.Group();
  buildOuterShell(cafeGroup, BUILDING_SINGLE_STORY_H, false);
  addBox(cafeGroup, 4.5, 1.02, 0.98, -2.6, 0.51, -3.2, woodMat);
  addBox(cafeGroup, 1.35, 0.58, 0.52, -3.6, 1.31, -3.2, steelMat);
  addBox(cafeGroup, 1.2, 0.52, 0.55, -1.6, 1.28, -3.2, glassPaneMat);
  addBox(cafeGroup, 1.95, 1.15, 0.08, -1.0, 2.0, -BUILDING_ROOM_HALF_D + 0.16, new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 }));
  [[3.4, -2.2], [3.4, 1.6], [-3.4, 1.4]].forEach(([tx, tz]) => {
    addBox(cafeGroup, 1.05, 0.08, 1.05, tx, 0.74, tz, woodMat);
    addBox(cafeGroup, 0.12, 0.72, 0.12, tx, 0.36, tz, darkSteelMat);
    addBox(cafeGroup, 0.4, 0.08, 0.4, tx - 0.8, 0.45, tz, darkWoodMat);
    addBox(cafeGroup, 0.4, 0.08, 0.4, tx + 0.8, 0.45, tz, darkWoodMat);
  });
  addPottedPlant(cafeGroup, 4.9, 0, -4.1, 1.1);

  // =========================================================================
  // TEMPLATE 8: WALDHÜTTE (1 Story — Timber Cabin, Stone Hearth Fireplace, Workbench)
  // =========================================================================
  const cabinGroup = new THREE.Group();
  buildOuterShell(cabinGroup, BUILDING_SINGLE_STORY_H, false);
  // Exposed overhead oak ceiling rafters
  [-3.2, 0, 3.2].forEach((rz) => {
    addBox(cabinGroup, W - 0.4, 0.22, 0.24, 0, BUILDING_SINGLE_STORY_H - 0.14, rz, darkWoodMat);
  });
  const stoneHearthMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
  addBox(cabinGroup, 1.85, 1.25, 1.08, 0, 0.625, -4.35, stoneHearthMat);
  addBox(cabinGroup, 0.95, 2.55, 0.75, 0, 2.45, -4.5, stoneHearthMat);
  addBox(cabinGroup, 0.72, 0.36, 0.4, 0, 0.34, -4.05, new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.2 }));
  addBox(cabinGroup, 2.0, 0.46, 1.05, -3.8, 0.23, -2.9, darkWoodMat);
  addBox(cabinGroup, 1.9, 0.18, 0.95, -3.8, 0.54, -2.9, new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.9 }));
  addBox(cabinGroup, 2.15, 0.88, 0.9, 3.6, 0.44, -2.9, woodMat);
  addBox(cabinGroup, 1.15, 0.72, 1.15, -3.4, 0.36, 1.4, woodMat);

  const templateGroups: Record<BuildingInteriorTemplate, THREE.Group> = {
    home: homeGroup,
    police: policeGroup,
    civic: civicGroup,
    cafe: cafeGroup,
    shop: shopGroup,
    motel: motelGroup,
    clinic: clinicGroup,
    cabin: cabinGroup,
  };
  Object.values(templateGroups).forEach((g) => {
    g.visible = false;
    group.add(g);
  });

  const PALETTE: Record<BuildingInteriorTemplate, { floor: number; wall: number }> = {
    home: { floor: 0xffffff, wall: 0xf4eee2 },
    police: { floor: 0xcbd5e1, wall: 0xe2e8f0 },
    civic: { floor: 0xf1f5f9, wall: 0xfaf7f0 },
    cafe: { floor: 0xe8d5b7, wall: 0xfef3c7 },
    shop: { floor: 0xffffff, wall: 0xf8fafc },
    motel: { floor: 0xe2c9b0, wall: 0xfce7f3 },
    clinic: { floor: 0xf8fafc, wall: 0xf8fafc },
    cabin: { floor: 0xb68d65, wall: 0x8a5e3b },
  };

  const setTemplate = (
    template: BuildingInteriorTemplate,
    opts?: {
      showSleeper?: boolean;
      showLoot?: boolean;
      showFridgeBeer?: boolean;
      showShelfCash?: boolean;
      valuables?: ReadonlyArray<{ slotIndex: number; visualKind: ValuableVisualKind }>;
      contractItemKind?: MarcoContractItemKind | null;
      contractHidingSpotId?: string | null;
      wallHex?: number;
      isNight?: boolean;
    },
  ) => {
    currentTemplate = template;
    (Object.keys(templateGroups) as BuildingInteriorTemplate[]).forEach((k) => {
      templateGroups[k].visible = k === template;
    });
    const p = PALETTE[template];
    floorMat.color.setHex(p.floor);
    wallMat.color.setHex(template === 'home' && opts?.wallHex ? opts.wallHex : p.wall);
    vistaMat.map = opts?.isNight ? nightVistaTex : dayVistaTex;
    vistaMat.needsUpdate = true;
    roomLightOG.visible = isMultiStoryTemplate(template);
    if (template === 'home') {
      sleeperGroup.visible = Boolean(opts?.showSleeper);
      lootGroup.visible = Boolean(opts?.showLoot);
      fridgeBeerGroup.visible = Boolean(opts?.showFridgeBeer);
      shelfCashGroup.visible = Boolean(opts?.showShelfCash);
      valuableSlotGroups.forEach((sg) => {
        sg.visible = false;
        while (sg.children.length > 0) sg.remove(sg.children[0]);
      });
      if (opts?.valuables) {
        for (const v of opts.valuables) {
          const sg = valuableSlotGroups[v.slotIndex];
          if (sg) {
            sg.add(makeValuablePropMesh(v.visualKind));
            sg.visible = true;
          }
        }
      }
      while (contractObjHolder.children.length > 0) {
        contractObjHolder.remove(contractObjHolder.children[0]);
      }
      if (opts?.contractItemKind) {
        const spot = getContractHidingSpot(opts.contractHidingSpotId ?? 'default');
        contractItemGroup.position.set(spot.propX, Y + spot.propOffsetY, spot.propZ);
        contractObjHolder.add(makeContractItemMesh(opts.contractItemKind));
        contractItemGroup.visible = true;
      } else {
        contractItemGroup.visible = false;
      }
    }
  };

  return {
    group,
    colliders: collidersByTemplate.get('home') ?? [],
    getActiveColliders: () => collidersByTemplate.get(currentTemplate) ?? [],
    getFloorHeightAt: (x: number, z: number, currentWorldY: number) =>
      Y + getInteriorFloorOffsetAt(currentTemplate, x, z, currentWorldY - Y),
    exitPos: { x: 0, y: Y, z: BUILDING_ROOM_HALF_D - 0.75 },
    spawnPos: { x: 0, y: Y, z: BUILDING_ROOM_HALF_D - 1.55 },
    lootPos: { x: -2.25, y: Y + F2_Y, z: -4.45 },
    fridgePos: { ...HOME_FRIDGE_INTERACT_POS },
    shelfCashPos: { ...HOME_SHELF_CASH_INTERACT_POS },
    contractItemPos: { ...HOME_CONTRACT_ITEM_POS },
    setTemplate,
  };
}
