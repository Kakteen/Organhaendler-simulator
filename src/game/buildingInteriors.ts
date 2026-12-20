import * as THREE from 'three';
import { AABB } from '../types/game';
import { BuildingInteriorTemplate } from './buildingDoors';

export const BUILDING_INTERIOR_Y = -50;
export const BUILDING_ROOM_HALF_W = 5.4;
export const BUILDING_ROOM_HALF_D = 4.6;

export interface BuiltBuildingInteriors {
  group: THREE.Group;
  colliders: AABB[];
  exitPos: { x: number; y: number; z: number };
  spawnPos: { x: number; y: number; z: number };
  lootPos: { x: number; y: number; z: number };
  setTemplate: (
    template: BuildingInteriorTemplate,
    opts?: {
      showSleeper?: boolean;
      showLoot?: boolean;
      wallHex?: number;
    },
  ) => void;
}

export function buildBuildingInteriorSystem(
  scene: THREE.Scene,
): BuiltBuildingInteriors {
  const Y = BUILDING_INTERIOR_Y;
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  // Room dimensions: 10.8m wide x 9.2m deep x 3.6m high
  const W = BUILDING_ROOM_HALF_W * 2;
  const D = BUILDING_ROOM_HALF_D * 2;
  const H = 3.6;

  // Dynamic shared materials
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x9c7a54, roughness: 0.78 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1ece1, roughness: 0.9 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.82 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde68a,
    emissiveIntensity: 1.4,
  });

  // Shared Floor, Ceiling & Walls
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.25, D), floorMat);
  floor.position.set(0, Y - 0.125, 0);
  floor.receiveShadow = true;
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(W, 0.2, D), ceilMat);
  ceiling.position.set(0, Y + H + 0.1, 0);

  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.25), wallMat);
  wallBack.position.set(0, Y + H / 2, -BUILDING_ROOM_HALF_D);
  const wallFront = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.25), wallMat);
  wallFront.position.set(0, Y + H / 2, BUILDING_ROOM_HALF_D);
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.25, H, D), wallMat);
  wallLeft.position.set(-BUILDING_ROOM_HALF_W, Y + H / 2, 0);
  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.25, H, D), wallMat);
  wallRight.position.set(BUILDING_ROOM_HALF_W, Y + H / 2, 0);

  // Baseboards
  const bbBack = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 0.08), trimMat);
  bbBack.position.set(0, Y + 0.08, -BUILDING_ROOM_HALF_D + 0.16);
  const bbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, D), trimMat);
  bbLeft.position.set(-BUILDING_ROOM_HALF_W + 0.16, Y + 0.08, 0);
  const bbRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, D), trimMat);
  bbRight.position.set(BUILDING_ROOM_HALF_W - 0.16, Y + 0.08, 0);

  // Prominent Exit Door & Welcome Mat on front wall (z = +4.4)
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.45, 0.16), darkWoodMat);
  exitDoor.position.set(0, Y + 1.225, BUILDING_ROOM_HALF_D - 0.12);
  const exitKnob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.3 }));
  exitKnob.position.set(0.55, Y + 1.1, BUILDING_ROOM_HALF_D - 0.24);
  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.28, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.9 }),
  );
  exitSign.position.set(0, Y + 2.7, BUILDING_ROOM_HALF_D - 0.15);
  const exitMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.04, 1.0),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.95 }),
  );
  exitMat.position.set(0, Y + 0.02, BUILDING_ROOM_HALF_D - 0.85);

  // Warm overhead ceiling panels + bright interior point lights (ensures crisp, zero-black interiors)
  [-2.4, 2.4].forEach((lx) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.55), lampGlowMat);
    panel.position.set(lx, Y + H - 0.05, -0.4);
    group.add(panel);
  });
  const roomLightA = new THREE.PointLight(0xfff5e0, 22, 16, 1.2);
  roomLightA.position.set(-2.2, Y + 3.0, -0.2);
  const roomLightB = new THREE.PointLight(0xfef9f0, 22, 16, 1.2);
  roomLightB.position.set(2.2, Y + 3.0, 0.4);

  // Bright window frames on back wall
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  [-2.8, 2.8].forEach((wx) => {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.35, 0.08), whiteMat);
    wf.position.set(wx, Y + 2.05, -BUILDING_ROOM_HALF_D + 0.14);
    const wg = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.1, 0.1), windowGlassMat);
    wg.position.set(wx, Y + 2.05, -BUILDING_ROOM_HALF_D + 0.15);
    group.add(wf, wg);
  });

  group.add(
    floor,
    ceiling,
    wallBack,
    wallFront,
    wallLeft,
    wallRight,
    bbBack,
    bbLeft,
    bbRight,
    exitDoor,
    exitKnob,
    exitSign,
    exitMat,
    roomLightA,
    roomLightB,
  );

  // Helper to place boxes neatly
  const addBox = (
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, Y + y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // --- TEMPLATE 1: PRIVATE HOME (Living room, kitchen, bed + sleeper + cash stash) ---
  const homeGroup = new THREE.Group();
  const rug = addBox(homeGroup, 3.8, 0.04, 2.6, -1.9, 0.02, -0.5, new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.95 }));
  void rug;
  // Sofa & coffee table
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
  addBox(homeGroup, 2.5, 0.52, 0.95, -2.2, 0.26, -2.3, sofaMat);
  addBox(homeGroup, 2.5, 0.65, 0.22, -2.2, 0.65, -2.68, sofaMat);
  addBox(homeGroup, 1.35, 0.42, 0.72, -2.2, 0.21, -0.8, woodMat);
  // TV console
  addBox(homeGroup, 1.8, 0.55, 0.48, -2.2, 0.275, 0.85, darkWoodMat);
  addBox(homeGroup, 1.35, 0.78, 0.08, -2.2, 0.98, 0.85, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }));
  // Kitchen counter along left wall
  addBox(homeGroup, 0.85, 0.92, 3.2, -4.75, 0.46, 0.6, whiteMat);
  addBox(homeGroup, 0.92, 0.08, 3.26, -4.75, 0.95, 0.6, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
  addBox(homeGroup, 0.95, 1.85, 0.85, -4.72, 0.925, -1.55, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.2 }));
  // Bedroom area on the right: bed frame, mattress, pillow, blanket, nightstand & lamp
  addBox(homeGroup, 2.1, 0.42, 2.45, 3.2, 0.21, -2.65, woodMat);
  addBox(homeGroup, 1.92, 0.26, 2.25, 3.2, 0.52, -2.65, whiteMat);
  addBox(homeGroup, 1.94, 0.28, 1.45, 3.2, 0.55, -2.22, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.88 }));
  addBox(homeGroup, 0.75, 0.16, 0.45, 2.75, 0.72, -3.45, whiteMat);
  addBox(homeGroup, 0.75, 0.16, 0.45, 3.65, 0.72, -3.45, whiteMat);
  // Nightstand & bedside lamp
  addBox(homeGroup, 0.62, 0.58, 0.58, 1.75, 0.29, -3.4, darkWoodMat);
  addBox(homeGroup, 0.16, 0.26, 0.16, 1.75, 0.71, -3.4, lampGlowMat);
  // Framed art on back wall
  addBox(homeGroup, 1.15, 0.78, 0.08, 0, 2.05, -BUILDING_ROOM_HALF_D + 0.15, new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 }));

  // Sleeping resident visible at night inside private homes!
  const sleeperGroup = new THREE.Group();
  const sleepSkin = new THREE.MeshStandardMaterial({ color: 0xf1c7a4, roughness: 0.75 });
  const sleepHair = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
  const sleepHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), sleepSkin);
  sleepHead.position.set(2.95, Y + 0.82, -3.35);
  const sleepCap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.38), sleepHair);
  sleepCap.position.set(2.95, Y + 0.96, -3.4);
  const sleepBump = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.22, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.88 }),
  );
  sleepBump.position.set(2.95, Y + 0.72, -2.42);
  sleeperGroup.add(sleepHead, sleepCap, sleepBump);
  homeGroup.add(sleeperGroup);

  // Lootable cash stash sitting on bedroom dresser/table
  const lootGroup = new THREE.Group();
  const stashMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });
  const stashBills = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.24), stashMat);
  stashBills.position.set(2.9, Y + 0.66, -1.9);
  const lootDesk = addBox(homeGroup, 1.2, 0.56, 0.6, 2.9, 0.28, -0.35, woodMat);
  void lootDesk;
  stashBills.position.set(2.9, Y + 0.62, -0.35);
  lootGroup.add(stashBills);
  homeGroup.add(lootGroup);

  // --- TEMPLATE 2: POLIZEI-STATION ---
  const policeGroup = new THREE.Group();
  const pdBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
  addBox(policeGroup, W - 0.5, 0.32, 0.08, 0, 1.35, -BUILDING_ROOM_HALF_D + 0.15, pdBlue);
  // Reception desk
  addBox(policeGroup, 3.8, 1.05, 0.9, -2.1, 0.525, -0.6, trimMat);
  addBox(policeGroup, 0.55, 0.38, 0.06, -2.4, 1.24, -0.65, new THREE.MeshStandardMaterial({ color: 0x0f172a }));
  // Holding cells on right side with steel bars
  addBox(policeGroup, 0.12, H, 3.8, 1.5, H / 2, -2.6, darkSteelMat);
  for (let bx = 1.85; bx <= 5.0; bx += 0.42) {
    addBox(policeGroup, 0.07, H, 0.07, bx, H / 2, -0.7, steelMat);
  }
  addBox(policeGroup, 2.1, 0.45, 0.65, 3.6, 0.225, -3.9, darkSteelMat);
  // Filing cabinets & corkboard
  [-4.4, -3.5].forEach((fx) => addBox(policeGroup, 0.7, 1.45, 0.6, fx, 0.725, -3.95, steelMat));
  addBox(policeGroup, 1.8, 1.0, 0.08, -1.6, 2.0, -BUILDING_ROOM_HALF_D + 0.15, new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 }));

  // --- TEMPLATE 3: RATHAUS (CIVIC) ---
  const civicGroup = new THREE.Group();
  const redCarpet = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.95 });
  addBox(civicGroup, 2.2, 0.04, D - 0.8, 0, 0.02, 0, redCarpet);
  addBox(civicGroup, 4.6, 1.1, 1.0, 0, 0.55, -2.4, darkWoodMat);
  [-3.2, 3.2].forEach((bx) => {
    addBox(civicGroup, 1.9, 0.46, 0.58, bx, 0.23, 0.4, woodMat);
    addBox(civicGroup, 1.9, 0.46, 0.58, bx, 0.23, 2.0, woodMat);
    addBox(civicGroup, 0.6, 1.8, 0.12, bx * 1.4, 2.0, -BUILDING_ROOM_HALF_D + 0.16, new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 }));
  });

  // --- TEMPLATE 4: CAFÉ ---
  const cafeGroup = new THREE.Group();
  addBox(cafeGroup, 4.4, 1.02, 0.95, -1.9, 0.51, -2.6, woodMat);
  addBox(cafeGroup, 1.4, 0.62, 0.55, -3.0, 1.32, -2.6, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.25 }));
  [
    [2.8, -2.1],
    [2.8, 0.8],
    [-2.4, 1.1],
  ].forEach(([tx, tz]) => {
    addBox(cafeGroup, 1.1, 0.76, 1.1, tx, 0.38, tz, woodMat);
    addBox(cafeGroup, 0.42, 0.48, 0.42, tx - 0.85, 0.24, tz, darkWoodMat);
    addBox(cafeGroup, 0.42, 0.48, 0.42, tx + 0.85, 0.24, tz, darkWoodMat);
  });

  // --- TEMPLATE 5: SHOP (Klamottenladen & Fischladen) ---
  const shopGroup = new THREE.Group();
  addBox(shopGroup, 3.2, 1.0, 0.85, 0, 0.5, -2.9, trimMat);
  [-3.2, 3.2].forEach((rx) => {
    addBox(shopGroup, 0.9, 1.45, 2.8, rx, 0.725, -0.6, steelMat);
    addBox(shopGroup, 1.2, 0.82, 0.8, rx, 0.41, 1.8, woodMat);
  });

  // --- TEMPLATE 6: MOTEL ---
  const motelGroup = new THREE.Group();
  addBox(motelGroup, 3.6, 1.02, 0.88, -2.2, 0.51, -2.7, new THREE.MeshStandardMaterial({ color: 0x831843, roughness: 0.75 }));
  addBox(motelGroup, 2.2, 0.52, 0.92, 2.6, 0.26, -1.6, new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.85 }));
  addBox(motelGroup, 1.2, 0.42, 0.72, 2.6, 0.21, -0.2, woodMat);
  addBox(motelGroup, 0.9, 1.8, 0.75, 4.4, 0.9, 1.6, new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.5 }));

  // --- TEMPLATE 7: CLINIC (Krankenhaus) ---
  const clinicGroup = new THREE.Group();
  const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35 });
  addBox(clinicGroup, 3.4, 1.0, 0.88, -2.4, 0.5, -2.7, whiteMat);
  addBox(clinicGroup, 1.1, 0.3, 0.08, 0, 2.35, -BUILDING_ROOM_HALF_D + 0.16, redCrossMat);
  addBox(clinicGroup, 0.3, 1.1, 0.08, 0, 2.35, -BUILDING_ROOM_HALF_D + 0.16, redCrossMat);
  // Exam bed + medicine cabinet
  addBox(clinicGroup, 2.2, 0.62, 0.95, 2.9, 0.31, -2.4, whiteMat);
  addBox(clinicGroup, 2.1, 0.12, 0.88, 2.9, 0.68, -2.4, new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 }));
  addBox(clinicGroup, 0.95, 1.85, 0.55, 4.6, 0.925, -0.2, steelMat);

  // --- TEMPLATE 8: CABIN (Waldhütte) ---
  const cabinGroup = new THREE.Group();
  addBox(cabinGroup, 1.9, 0.45, 0.9, -2.8, 0.225, -2.8, darkWoodMat);
  addBox(cabinGroup, 1.8, 0.2, 0.82, -2.8, 0.54, -2.8, new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.9 }));
  addBox(cabinGroup, 2.2, 0.88, 0.85, 2.8, 0.44, -2.8, woodMat);
  addBox(cabinGroup, 0.95, 0.95, 0.95, 0, 0.475, -3.5, darkSteelMat);
  addBox(cabinGroup, 0.28, 2.6, 0.28, 0, 2.1, -3.5, darkSteelMat);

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

  // Room boundary colliders (keeps player smoothly inside the interior walls)
  const colliders: AABB[] = [
    { minX: -BUILDING_ROOM_HALF_W - 0.5, maxX: -BUILDING_ROOM_HALF_W + 0.3, minZ: -BUILDING_ROOM_HALF_D - 0.5, maxZ: BUILDING_ROOM_HALF_D + 0.5, maxY: Y + 5 },
    { minX: BUILDING_ROOM_HALF_W - 0.3, maxX: BUILDING_ROOM_HALF_W + 0.5, minZ: -BUILDING_ROOM_HALF_D - 0.5, maxZ: BUILDING_ROOM_HALF_D + 0.5, maxY: Y + 5 },
    { minX: -BUILDING_ROOM_HALF_W - 0.5, maxX: BUILDING_ROOM_HALF_W + 0.5, minZ: -BUILDING_ROOM_HALF_D - 0.5, maxZ: -BUILDING_ROOM_HALF_D + 0.3, maxY: Y + 5 },
    { minX: -BUILDING_ROOM_HALF_W - 0.5, maxX: BUILDING_ROOM_HALF_W + 0.5, minZ: BUILDING_ROOM_HALF_D - 0.3, maxZ: BUILDING_ROOM_HALF_D + 0.5, maxY: Y + 5 },
  ];

  const PALETTE: Record<BuildingInteriorTemplate, { floor: number; wall: number }> = {
    home: { floor: 0x9c7a54, wall: 0xf4eee2 },
    police: { floor: 0x64748b, wall: 0xe2e8f0 },
    civic: { floor: 0xd6d3d1, wall: 0xfaf7f0 },
    cafe: { floor: 0x855834, wall: 0xfde68a },
    shop: { floor: 0xcbd5e1, wall: 0xf8fafc },
    motel: { floor: 0x70584a, wall: 0xfce7f3 },
    clinic: { floor: 0xe2e8f0, wall: 0xf8fafc },
    cabin: { floor: 0x5c3d24, wall: 0x785233 },
  };

  const setTemplate = (
    template: BuildingInteriorTemplate,
    opts?: { showSleeper?: boolean; showLoot?: boolean; wallHex?: number },
  ) => {
    (Object.keys(templateGroups) as BuildingInteriorTemplate[]).forEach((k) => {
      templateGroups[k].visible = k === template;
    });
    const p = PALETTE[template];
    floorMat.color.setHex(p.floor);
    wallMat.color.setHex(template === 'home' && opts?.wallHex ? opts.wallHex : p.wall);
    if (template === 'home') {
      sleeperGroup.visible = Boolean(opts?.showSleeper);
      lootGroup.visible = Boolean(opts?.showLoot);
    }
  };

  return {
    group,
    colliders,
    exitPos: { x: 0, y: Y, z: BUILDING_ROOM_HALF_D - 0.75 },
    spawnPos: { x: 0, y: Y, z: BUILDING_ROOM_HALF_D - 1.55 },
    lootPos: { x: 2.9, y: Y, z: -0.35 },
    setTemplate,
  };
}
