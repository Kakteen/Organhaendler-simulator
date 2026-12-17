import * as THREE from 'three';
import { AABB, InteractablePoint, OrganItem } from '../types/game';
import {
  createAsphaltTexture,
  createBrickTexture,
  createCobbleTexture,
  createContactShadowTexture,
  createGrassTexture,
  createLicensePlateTexture,
  createPlasterTexture,
  createShingleTexture,
  createSidewalkTexture,
  createSignTexture,
  createWaterTexture,
  createWoodTexture,
} from './textures';
import { buildNPC, buildPistolModel, CharacterRig } from './character';
import {
  createRagdollState,
  PedestrianState,
  RagdollBody,
} from './combatPhysics';
import { generateNpcOrgans, SEWER_ENTRANCES } from './worldData';
import {
  ExclusionBox,
  ExclusionCircle,
  ExclusionSegment,
  generateDenseForest,
  thinForestRandomly,
  TreeSpatialHash,
} from './forest';
import {
  OAKBRIDGE_BRIDGES,
  OAKBRIDGE_CONTAINERS,
  OAKBRIDGE_ROADS,
  OAKBRIDGE_ROUNDABOUTS,
  OAKBRIDGE_SUBURBAN_HOUSES,
  RIVER_PATH_POINTS,
} from './worldLayout';

import {
  buildDynamicPropMesh,
  createDefaultOakbridgeProps,
  DynamicProp,
  GoreSystem,
} from './worldPhysics';

export interface WorldPatrol extends RagdollBody {
  id: string;
  name: string;
  rig: CharacterRig;
  waypoints: THREE.Vector2[];
  currentIdx: number;
  speed: number;
  state: PedestrianState;
  hits: number;
  hitFlash: number;
  respawnTimer: number;
  vanImpactCooldown: number;
  organs: OrganItem[];
}

export interface WorldPedestrian extends RagdollBody {
  id: string;
  name: string;
  rig: CharacterRig;
  waypoints: THREE.Vector2[];
  currentIdx: number;
  pauseAtWaypoints?: number[];
  pauseTimer: number;
  speed: number;
  hits: number;
  hitFlash: number;
  state: PedestrianState;
  respawnTimer: number;
  vanImpactCooldown: number;
  organs: OrganItem[];
}

export interface WorldTrafficCar {
  id: string;
  mesh: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Mesh[];
  waypoints: THREE.Vector2[];
  currentIdx: number;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  angVelY: number;
  pitch: number;
  pitchVel: number;
  roll: number;
  rollVel: number;
  stunTimer: number;
  baseSpeed: number;
  currentSpeed: number;
  colorHex: string;
  honkCooldown: number;
  waitTimer: number;
  bypassTimer: number;
}

export interface WorldParkedCar {
  id: string;
  mesh: THREE.Group;
  bodyPivot: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  angVelY: number;
  pitch: number;
  pitchVel: number;
  roll: number;
  rollVel: number;
  isPolice: boolean;
}

export interface PlayerVanRig {
  mesh: THREE.Group;
  bodyPivot: THREE.Group;
  frontWheels: THREE.Group[];
  allWheelPivots: THREE.Group[];
  allWheelMeshes: THREE.Mesh[];
  headlights: THREE.Mesh[];
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
}

export interface GasStationInterior {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  roofGroup: THREE.Group;
}

export interface BuiltWorld {
  surfaceColliders: AABB[];
  undergroundColliders: AABB[];
  vanInteriorColliders: AABB[];
  treeHash: TreeSpatialHash;
  gasStationInteriors: GasStationInterior[];
  gasStationClerks: CharacterRig[];
  patrols: WorldPatrol[];
  pedestrians: WorldPedestrian[];
  trafficCars: WorldTrafficCar[];
  parkedCars: WorldParkedCar[];
  dynamicProps: DynamicProp[];
  goreSystem: GoreSystem;
  playerVan: PlayerVanRig;
  tableNpcGroup: THREE.Group;
  tableNpcRig: CharacterRig;
  workbenchPistolGroup: THREE.Group;
  workbenchSuppressorMounted: THREE.Object3D;
  workbenchSuppressorLoose: THREE.Object3D;
  boatMesh: THREE.Group;
  sewerBeacons: THREE.Mesh[];
  waterTextures: THREE.CanvasTexture[];
  groundHeightAt: (x: number, z: number, underground: boolean, vanInterior?: boolean) => number;
  staticInteractables: InteractablePoint[];
  surfaceGroup: THREE.Group;
  undergroundGroup: THREE.Group;
  vanInteriorGroup: THREE.Group;
}

export function buildOakbridgeWorld(
  scene: THREE.Scene,
  anisotropy: number,
): BuiltWorld {
  const surfaceColliders: AABB[] = [];
  const undergroundColliders: AABB[] = [];
  const vanInteriorColliders: AABB[] = [];
  const exclusionBoxes: ExclusionBox[] = [];
  const exclusionSegments: ExclusionSegment[] = [];
  const exclusionCircles: ExclusionCircle[] = [];
  const gasStationInteriors: GasStationInterior[] = [];
  const gasStationClerks: CharacterRig[] = [];
  const patrols: WorldPatrol[] = [];
  const pedestrians: WorldPedestrian[] = [];
  const trafficCars: WorldTrafficCar[] = [];
  const parkedCars: WorldParkedCar[] = [];
  const dynamicProps: DynamicProp[] = [];
  const staticInteractables: InteractablePoint[] = [];
  const sewerBeacons: THREE.Mesh[] = [];

  const surfaceGroup = new THREE.Group();
  const undergroundGroup = new THREE.Group();
  const vanInteriorGroup = new THREE.Group();
  scene.add(surfaceGroup, undergroundGroup, vanInteriorGroup);

  const addExclusionBox = (cx: number, cz: number, w: number, d: number) => {
    exclusionBoxes.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    });
  };

  const addSurfaceCollider = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    maxY: number,
    label?: string,
  ) => {
    surfaceColliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY,
      label,
    });
    addExclusionBox(cx, cz, w + 1.6, d + 1.6);
  };

  const addUndergroundCollider = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    maxY = -7,
  ) => {
    undergroundColliders.push({ minX, maxX, minZ, maxZ, maxY, minY: -16 });
  };

  // --- REALISTIC PROCEDURAL TEXTURES & PBR MATERIALS ---
  const grassTex = createGrassTexture(anisotropy, 56, 56);
  const asphaltTex = createAsphaltTexture(anisotropy, 4, 4);
  const sidewalkTex = createSidewalkTexture(anisotropy, 18, 18);
  const cobbleTex = createCobbleTexture(anisotropy, 10, 10);
  const brickRedTex = createBrickTexture('#964232', '#cfc5b4', anisotropy, 3, 2);
  const brickTanTex = createBrickTexture('#ba8f64', '#dad0be', anisotropy, 3, 2);
  const brickGrayTex = createBrickTexture('#58606b', '#8d959f', anisotropy, 4, 2);
  const sewerBrickTex = createBrickTexture('#3c4a40', '#1f2922', anisotropy, 4, 2);
  const woodPlankTex = createWoodTexture('#7c5539', anisotropy, 3, 3);
  const concreteTex = createPlasterTexture('#8e9195', anisotropy, 4, 4);
  const contactShadowTex = createContactShadowTexture();

  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.0 });
  const dirtMat = new THREE.MeshStandardMaterial({
    map: createPlasterTexture('#6d5139', anisotropy, 6, 6),
    roughness: 0.96,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.82, metalness: 0.04 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.88, metalness: 0.02 });
  const cobbleMat = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.88, metalness: 0.04 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.86, metalness: 0.04 });
  const woodDeckMat = new THREE.MeshStandardMaterial({ map: woodPlankTex, roughness: 0.85, metalness: 0.02 });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1b1f26,
    roughness: 0.52,
    metalness: 0.25,
  });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d3b58,
    roughness: 0.08,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: 0x071d30,
    emissiveIntensity: 0.22,
  });
  const warmWindowMat = new THREE.MeshPhysicalMaterial({
    color: 0xfde68a,
    roughness: 0.14,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: 0xd97706,
    emissiveIntensity: 0.28,
  });

  // --- GROUND HEIGHT FUNCTION (5 Bridges + Underground + Van Interior) ---
  const groundHeightAt = (
    x: number,
    z: number,
    underground: boolean,
    vanInterior = false,
  ): number => {
    if (vanInterior) return -32;
    if (underground) return -14;
    // 1. North-East Bridge (z = -28, x = 48..78)
    if (z >= -33.2 && z <= -22.8 && x >= 48 && x <= 78) {
      const t = (x - 48) / 30;
      return Math.sin(t * Math.PI) * 0.78 + 0.16;
    }
    // 2. Mid-East Bridge (z = 24, x = 48..78)
    if (z >= 18.8 && z <= 29.2 && x >= 48 && x <= 78) {
      const t = (x - 48) / 30;
      return Math.sin(t * Math.PI) * 0.78 + 0.16;
    }
    // 3. West-South Bridge (x = -56, z = 42..68)
    if (x >= -61.5 && x <= -50.5 && z >= 42 && z <= 68) {
      const t = (z - 42) / 26;
      return Math.sin(t * Math.PI) * 0.78 + 0.16;
    }
    // 4. Center-South Small Bridge (x = 2.5, z = 42..68)
    if (x >= -2.0 && x <= 7.0 && z >= 42 && z <= 68) {
      const t = (z - 42) / 26;
      return Math.sin(t * Math.PI) * 0.68 + 0.16;
    }
    // 5. Bottom-South Bridge (x = -42, z = 110..136)
    if (x >= -46.8 && x <= -37.2 && z >= 110 && z <= 136) {
      const t = (z - 110) / 26;
      return Math.sin(t * Math.PI) * 0.68 + 0.16;
    }
    // Walk-in Gas Station tiled floors (West-Tankstelle & Süd-Tankstelle)
    if (x >= -81.9 && x <= -76.9 && z >= 4.7 && z <= 16.1) return 0.17;
    if (x >= -29.7 && x <= -18.3 && z >= 84.65 && z <= 89.65) return 0.17;
    return 0;
  };

  // --- ATMOSPHERIC SKY DOME, EXPANDED TERRAIN & ROLLING HILLS ---
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d')!;
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0.0, '#4a85b5');
  skyGrad.addColorStop(0.32, '#7db4d8');
  skyGrad.addColorStop(0.52, '#b4d6eb');
  skyGrad.addColorStop(0.66, '#d9e8f2');
  skyGrad.addColorStop(1.0, '#96b8cb');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 64, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(320, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  surfaceGroup.add(skyDome);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(540, 540), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  surfaceGroup.add(ground);

  const hillMat = new THREE.MeshStandardMaterial({ color: 0x456b35, roughness: 0.95 });
  const hillCoords: [number, number, number, number][] = [
    [-195, -175, 58, 22],
    [0, -195, 68, 24],
    [195, -175, 58, 22],
    [-205, 0, 54, 20],
    [205, 0, 54, 20],
    [-195, 185, 60, 22],
    [195, 185, 60, 22],
    [0, 200, 70, 20],
  ];
  hillCoords.forEach(([hx, hz, rad, h]) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(rad, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), hillMat);
    hill.scale.set(1, h / rad, 1);
    hill.position.set(hx, -2, hz);
    hill.receiveShadow = true;
    surfaceGroup.add(hill);
  });

  // --- CURVED OAK RIVER & EAST HARBOR WATER BASIN (Matching Reference Map) ---
  const riverWaterTex = createWaterTexture(anisotropy, 2, 34);
  const bayWaterTex = createWaterTexture(anisotropy, 12, 28);
  const riverBedMat = new THREE.MeshStandardMaterial({
    color: 0x0b2c3b,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: riverWaterTex,
    color: 0x1b6d85,
    emissive: 0x083344,
    emissiveIntensity: 0.16,
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const bayWaterMat = new THREE.MeshPhysicalMaterial({
    map: bayWaterTex,
    color: 0x1b6d85,
    emissive: 0x083344,
    emissiveIntensity: 0.16,
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });

  const riverCurve = new THREE.CatmullRomCurve3(
    RIVER_PATH_POINTS.map(([rx, rz]) => new THREE.Vector3(rx, 0, rz)),
    false,
    'catmullrom',
    0.45,
  );

  const buildRiverRibbon = (halfWidth: number, yPos: number, mat: THREE.Material) => {
    const steps = 140;
    const pts = riverCurve.getPoints(steps);
    const positions: number[] = [];
    const indices: number[] = [];
    const uvs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const tan = riverCurve.getTangent(i / steps).normalize();
      const perpX = -tan.z;
      const perpZ = tan.x;
      positions.push(p.x - perpX * halfWidth, yPos, p.z - perpZ * halfWidth);
      positions.push(p.x + perpX * halfWidth, yPos, p.z + perpZ * halfWidth);
      uvs.push(0, i / steps, 1, i / steps);
      if (i < pts.length - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        // CCW triangle winding so face normals point +Y (upward)
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    surfaceGroup.add(mesh);
  };

  buildRiverRibbon(8.3, 0.025, riverBedMat);
  buildRiverRibbon(7.5, 0.08, waterMat);

  const riverExclPts = riverCurve.getPoints(44);
  for (let i = 0; i < riverExclPts.length - 1; i++) {
    exclusionSegments.push({
      x1: riverExclPts[i].x,
      z1: riverExclPts[i].z,
      x2: riverExclPts[i + 1].x,
      z2: riverExclPts[i + 1].z,
      halfWidth: 10.6,
    });
  }

  // East Harbor open water bay beyond the pier (x = 135..260, z = -120..160)
  const eastBayBed = new THREE.Mesh(new THREE.PlaneGeometry(130, 320), riverBedMat);
  eastBayBed.rotation.x = -Math.PI / 2;
  eastBayBed.position.set(198, 0.025, 18);
  const eastBayWater = new THREE.Mesh(new THREE.PlaneGeometry(126, 316), bayWaterMat);
  eastBayWater.rotation.x = -Math.PI / 2;
  eastBayWater.position.set(198, 0.08, 18);
  eastBayWater.receiveShadow = true;
  surfaceGroup.add(eastBayBed, eastBayWater);
  exclusionBoxes.push({ minX: 132, maxX: 270, minZ: -148, maxZ: 185 });

  // Subtle concrete/stone river bank segments along main town & harbor channels
  const addBankStrip = (bx: number, bz: number, w: number, d: number) => {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.44, d), concreteMat);
    bank.position.set(bx, 0.2, bz);
    surfaceGroup.add(bank);
  };
  addBankStrip(55.4, -84, 1.3, 98);
  addBankStrip(70.6, -84, 1.3, 98);
  addBankStrip(55.4, -2, 1.3, 40);
  addBankStrip(70.6, -2, 1.3, 40);
  addBankStrip(55.4, 41, 1.3, 22);
  addBankStrip(70.6, 41, 1.3, 22);
  addBankStrip(24, 47.4, 52, 1.3);
  addBankStrip(24, 62.6, 52, 1.3);
  addBankStrip(-31, 47.4, 38, 1.3);
  addBankStrip(-31, 62.6, 38, 1.3);
  addBankStrip(132.5, 22, 1.5, 130);

  // --- ROAD NETWORK (Connected, Clean Grid + Roundabouts + West Forest Dirt Track) ---
  const addRoadSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width = 8.4,
    isDirt = false,
  ) => {
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const alignedVertical = Math.abs(dx) < 0.05;
    const alignedHoriz = Math.abs(dz) < 0.05;

    if (alignedVertical || alignedHoriz) {
      const vertical = alignedVertical;
      const w = vertical ? width : len + width * 0.5;
      const d = vertical ? len + width * 0.5 : width;

      if (!isDirt) {
        const walk = new THREE.Mesh(new THREE.BoxGeometry(w + 3.2, 0.08, d + 3.2), sidewalkMat);
        walk.position.set(cx, 0.044, cz);
        walk.receiveShadow = true;
        surfaceGroup.add(walk);
      }

      const road = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.05, d),
        isDirt ? dirtMat : asphaltMat,
      );
      road.position.set(cx, isDirt ? 0.035 : 0.072, cz);
      road.receiveShadow = true;
      surfaceGroup.add(road);

      if (!isDirt) {
        const dashMat = new THREE.MeshStandardMaterial({ color: 0xe2b73b, roughness: 0.72 });
        const count = Math.floor(len / 5.8);
        for (let i = 0; i < count; i++) {
          const offset = -len / 2 + 2.9 + i * 5.8;
          const dash = new THREE.Mesh(
            new THREE.BoxGeometry(vertical ? 0.18 : 2.3, 0.014, vertical ? 2.3 : 0.18),
            dashMat,
          );
          dash.position.set(vertical ? cx : cx + offset, 0.102, vertical ? cz + offset : cz);
          surfaceGroup.add(dash);
        }
      }
    } else {
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.05, len + width * 0.45),
        isDirt ? dirtMat : asphaltMat,
      );
      road.position.set(cx, isDirt ? 0.035 : 0.072, cz);
      road.rotation.y = angle;
      road.receiveShadow = true;
      surfaceGroup.add(road);
    }

    exclusionSegments.push({
      x1,
      z1,
      x2,
      z2,
      halfWidth: isDirt ? width * 0.5 + 1.4 : width * 0.5 + 2.7,
    });
  };

  OAKBRIDGE_ROADS.forEach((r) => {
    addRoadSegment(r.x1, r.z1, r.x2, r.z2, r.width, Boolean(r.isDirt));
  });

  // Two Road Roundabouts (Granite Curb + Manicured Hedge + Ornamental Center Tree)
  const buildRoundabout = (rx: number, rz: number) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.06, 28), asphaltMat);
    pad.position.set(rx, 0.073, rz);
    pad.receiveShadow = true;
    const curb = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 0.2, 24), concreteMat);
    curb.position.set(rx, 0.14, rz);
    curb.receiveShadow = true;
    const island = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 0.34, 22), cobbleMat);
    island.position.set(rx, 0.21, rz);
    const soilBed = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.65, 0.14, 18),
      new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.96 }),
    );
    soilBed.position.set(rx, 0.39, rz);
    const hedgeRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.2, 0.34, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.9 }),
    );
    hedgeRing.rotation.x = Math.PI / 2;
    hedgeRing.position.set(rx, 0.56, rz);
    const centerTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.2, 1.25, 8),
      new THREE.MeshStandardMaterial({ color: 0x4b3320, roughness: 0.92 }),
    );
    centerTrunk.position.set(rx, 1.0, rz);
    const centerCrown = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 2.0, 10),
      new THREE.MeshStandardMaterial({ color: 0x2b5e28, roughness: 0.86 }),
    );
    centerCrown.position.set(rx, 2.25, rz);
    centerCrown.castShadow = true;
    surfaceGroup.add(pad, curb, island, soilBed, hedgeRing, centerTrunk, centerCrown);
    addSurfaceCollider(rx, rz, 3.6, 3.6, 1.5, 'Kreisverkehr');
    exclusionCircles.push({ x: rx, z: rz, radius: 9.2 });
  };
  OAKBRIDGE_ROUNDABOUTS.forEach(([rx, rz]) => buildRoundabout(rx, rz));

  // Zebra Crosswalks
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.74 });
  const addCrosswalk = (cx: number, cz: number, vertical: boolean) => {
    for (let i = -3; i <= 3; i++) {
      const s = new THREE.Mesh(
        new THREE.BoxGeometry(vertical ? 0.55 : 2.4, 0.014, vertical ? 2.4 : 0.55),
        stripeMat,
      );
      s.position.set(vertical ? cx + i * 1.05 : cx, 0.099, vertical ? cz : cz + i * 1.05);
      surfaceGroup.add(s);
    }
  };
  addCrosswalk(-26, -21, true);
  addCrosswalk(32, -21, true);
  addCrosswalk(-18, -28, false);
  addCrosswalk(24, -28, false);
  addCrosswalk(2.5, 24, false);
  addCrosswalk(-56, 15, true);
  addCrosswalk(84, 16, true);
  addCrosswalk(84, -20, true);

  // --- FIVE BRIDGES ACROSS OAK RIVER (With Stone Abutments, River Piers & Post Guardrails) ---
  const buildBridge = (
    bx: number,
    bz: number,
    span: number,
    width: number,
    orientation: 'ns' | 'ew',
    peak: number,
    isMain: boolean,
  ) => {
    const bridgeGroup = new THREE.Group();
    const segs = 14;
    const railMat = isMain ? concreteMat : woodDeckMat;
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs;
      const offset = -span / 2 + t * span;
      const yLift = Math.sin(t * Math.PI) * peak + 0.16;
      const segLen = span / segs + 0.16;
      const deckW = orientation === 'ns' ? width : segLen;
      const deckD = orientation === 'ns' ? segLen : width;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.24, deckD), asphaltMat);
      deck.position.set(
        orientation === 'ns' ? bx : bx + offset,
        yLift - 0.1,
        orientation === 'ns' ? bz + offset : bz,
      );
      deck.receiveShadow = true;
      deck.castShadow = true;
      bridgeGroup.add(deck);

      // Raised concrete curb along both sides of bridge deck
      [-width / 2 + 0.35, width / 2 - 0.35].forEach((rOff) => {
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(
            orientation === 'ns' ? 0.65 : segLen,
            0.28,
            orientation === 'ns' ? segLen : 0.65,
          ),
          concreteMat,
        );
        curb.position.set(
          orientation === 'ns' ? bx + rOff : bx + offset,
          yLift + 0.04,
          orientation === 'ns' ? bz + offset : bz + rOff,
        );
        bridgeGroup.add(curb);

        // Top rail + vertical balustrade post
        const topRail = new THREE.Mesh(
          new THREE.BoxGeometry(
            orientation === 'ns' ? 0.24 : segLen,
            0.16,
            orientation === 'ns' ? segLen : 0.24,
          ),
          railMat,
        );
        topRail.position.set(
          orientation === 'ns' ? bx + rOff : bx + offset,
          yLift + 0.78,
          orientation === 'ns' ? bz + offset : bz + rOff,
        );
        topRail.castShadow = true;

        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.28), railMat);
        post.position.set(
          orientation === 'ns' ? bx + rOff : bx + offset,
          yLift + 0.44,
          orientation === 'ns' ? bz + offset : bz + rOff,
        );
        post.castShadow = true;
        bridgeGroup.add(topRail, post);
      });
    }

    // River concrete support piers & end abutments
    [-span * 0.26, span * 0.26].forEach((pierOff) => {
      [-width * 0.32, width * 0.32].forEach((sideOff) => {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 1.35, 10), concreteMat);
        pier.position.set(
          orientation === 'ns' ? bx + sideOff : bx + pierOff,
          -0.05,
          orientation === 'ns' ? bz + pierOff : bz + sideOff,
        );
        bridgeGroup.add(pier);
      });
    });

    if (orientation === 'ns') {
      addSurfaceCollider(bx - width / 2 + 0.2, bz, 0.55, span, 2.5, 'Brückengeländer');
      addSurfaceCollider(bx + width / 2 - 0.2, bz, 0.55, span, 2.5, 'Brückengeländer');
      addExclusionBox(bx, bz, width + 3.0, span + 2.5);
    } else {
      addSurfaceCollider(bx, bz - width / 2 + 0.2, span, 0.55, 2.5, 'Brückengeländer');
      addSurfaceCollider(bx, bz + width / 2 - 0.2, span, 0.55, 2.5, 'Brückengeländer');
      addExclusionBox(bx, bz, span + 2.5, width + 3.0);
    }
    surfaceGroup.add(bridgeGroup);
  };

  OAKBRIDGE_BRIDGES.forEach((b) => {
    buildBridge(b.x, b.z, b.span, b.width, b.orientation, b.peak, b.isMain);
  });

  // River invisible barriers (aligned cleanly with bridge rails so no gaps & no bridge overlap!)
  addSurfaceCollider(42, -136, 36, 16, 2.0, 'Oak River');
  addSurfaceCollider(63, -85.6, 13.6, 104.8, 2.0, 'Oak River');
  addSurfaceCollider(63, -2.0, 13.6, 41.6, 2.0, 'Oak River');
  addSurfaceCollider(63, 42.1, 13.6, 25.8, 2.0, 'Oak River');
  addSurfaceCollider(31.55, 55, 49.3, 13.4, 2.0, 'Oak River');
  addSurfaceCollider(-26.2, 55, 48.6, 13.4, 2.0, 'Oak River');
  addSurfaceCollider(-73.75, 57, 24.5, 13.4, 2.0, 'Oak River');
  addSurfaceCollider(-92, 88, 14.0, 56.0, 2.0, 'Oak River');
  addSurfaceCollider(-69.4, 121, 45.2, 14.0, 2.0, 'Oak River');
  addSurfaceCollider(3.4, 123, 81.2, 13.4, 2.0, 'Oak River');
  addSurfaceCollider(76, 114, 64, 14.0, 2.0, 'Oak River');
  addSurfaceCollider(118, 98, 36, 14.0, 2.0, 'Oak River');
  addSurfaceCollider(145, 20, 22, 175, 2.0, 'Hafenbecken');

  // --- HELPER: SCHEDULE-I BUILDING & LANDMARK BUILDERS ---
  const buildShopBuilding = (opts: {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    wallMat: THREE.Material;
    roofColor: number;
    trimColor?: number;
    signTitle?: string;
    signBg?: string;
    signFg?: string;
    signAccent?: string;
    signFace?: 'south' | 'north';
    awningColor?: number;
    stories?: number;
    rotY?: number;
  }) => {
    const g = new THREE.Group();
    g.position.set(opts.x, 0, opts.z);
    const rotY = opts.rotY ?? 0;
    g.rotation.y = rotY;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.35, 0.38, opts.d + 0.35),
      darkTrimMat,
    );
    plinth.position.y = 0.19;
    plinth.receiveShadow = true;
    g.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(opts.w, opts.h, opts.d), opts.wallMat);
    body.position.y = 0.38 + opts.h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const pilasterGeo = new THREE.BoxGeometry(0.42, opts.h + 0.1, 0.42);
    [
      [-opts.w / 2, -opts.d / 2],
      [opts.w / 2, -opts.d / 2],
      [-opts.w / 2, opts.d / 2],
      [opts.w / 2, opts.d / 2],
    ].forEach(([px, pz]) => {
      const pil = new THREE.Mesh(pilasterGeo, darkTrimMat);
      pil.position.set(px, 0.38 + opts.h / 2, pz);
      g.add(pil);
    });

    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.55, 0.42, opts.d + 0.55),
      new THREE.MeshStandardMaterial({
        color: opts.trimColor ?? 0x27272a,
        roughness: 0.65,
      }),
    );
    cornice.position.y = 0.38 + opts.h + 0.15;
    cornice.castShadow = true;
    g.add(cornice);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w - 0.25, 0.25, opts.d - 0.25),
      new THREE.MeshStandardMaterial({ color: opts.roofColor, roughness: 0.8 }),
    );
    roof.position.y = 0.38 + opts.h + 0.38;
    g.add(roof);

    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.75, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.6 }),
    );
    hvac.position.set(opts.w * 0.22, 0.38 + opts.h + 0.85, -opts.d * 0.18);
    hvac.castShadow = true;
    g.add(hvac);

    const faceSign = opts.signFace === 'north' ? -1 : 1;
    const faceZ = faceSign * (opts.d / 2 + 0.05);

    // Glazed double storefront entrance doors + concrete step + transom
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.65), concreteMat);
    step.position.set(0, 0.09, faceZ + faceSign * 0.24);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.55, 0.18), darkTrimMat);
    doorFrame.position.set(0, 1.48, faceZ);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 2.2, 0.2), windowGlassMat);
    doorGlass.position.set(0, 1.48, faceZ);
    const doorDivider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.28, 0.22), darkTrimMat);
    doorDivider.position.set(0, 1.48, faceZ);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.9, roughness: 0.18 });
    [-0.14, 0.14].forEach((hx) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.08), handleMat);
      handle.position.set(hx, 1.32, faceZ + faceSign * 0.12);
      g.add(handle);
    });
    g.add(step, doorFrame, doorGlass, doorDivider);

    // Corner rainwater downspouts
    [
      [-opts.w / 2 - 0.06, opts.d / 2 - 0.25],
      [opts.w / 2 + 0.06, opts.d / 2 - 0.25],
    ].forEach(([dx, dz]) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, opts.h, 8), darkTrimMat);
      pipe.position.set(dx, 0.38 + opts.h / 2, dz);
      g.add(pipe);
    });

    const stories = opts.stories ?? 1;
    for (let s = 0; s < stories; s++) {
      const wy = 2.08 + s * 3.05;
      [-opts.w * 0.3, opts.w * 0.3].forEach((wx) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.58, 0.15), darkTrimMat);
        frame.position.set(wx, wy, faceZ);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.14, 0.24), concreteMat);
        sill.position.set(wx, wy - 0.82, faceZ + faceSign * 0.04);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.22), concreteMat);
        lintel.position.set(wx, wy + 0.82, faceZ + faceSign * 0.03);
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(1.74, 1.28, 0.18),
          s === 0 ? warmWindowMat : windowGlassMat,
        );
        win.position.set(wx, wy, faceZ);
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.32, 0.2), darkTrimMat);
        mullion.position.set(wx, wy, faceZ);
        g.add(frame, sill, lintel, win, mullion);
      });
      if (opts.d >= 8) {
        [-opts.w / 2 - 0.04, opts.w / 2 + 0.04].forEach((sx) => {
          [-opts.d * 0.24, opts.d * 0.24].forEach((sz) => {
            const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.48, 1.88), darkTrimMat);
            sFrame.position.set(sx, wy, sz);
            const sSill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 2.02), concreteMat);
            sSill.position.set(sx, wy - 0.76, sz);
            const sWin = new THREE.Mesh(
              new THREE.BoxGeometry(0.18, 1.22, 1.58),
              s === 0 ? warmWindowMat : windowGlassMat,
            );
            sWin.position.set(sx, wy, sz);
            const sMull = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.24, 0.07), darkTrimMat);
            sMull.position.set(sx, wy, sz);
            g.add(sFrame, sSill, sWin, sMull);
          });
        });
      }
    }

    if (opts.awningColor !== undefined) {
      const awningMat = new THREE.MeshStandardMaterial({ color: opts.awningColor, roughness: 0.78 });
      const awning = new THREE.Mesh(new THREE.BoxGeometry(opts.w * 0.72, 0.24, 1.65), awningMat);
      awning.position.set(0, 2.98, faceZ + faceSign * 0.78);
      awning.rotation.x = faceSign * 0.22;
      awning.castShadow = true;
      const valance = new THREE.Mesh(new THREE.BoxGeometry(opts.w * 0.72, 0.26, 0.08), awningMat);
      valance.position.set(0, 2.74, faceZ + faceSign * 1.54);
      g.add(awning, valance);
      [-opts.w * 0.31, opts.w * 0.31].forEach((ax) => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), darkTrimMat);
        rod.rotation.x = Math.PI / 2 - faceSign * 0.4;
        rod.position.set(ax, 3.2, faceZ + faceSign * 0.6);
        g.add(rod);
      });
    }

    if (opts.signTitle) {
      const signTex = createSignTexture(
        opts.signTitle,
        opts.signBg ?? '#18181b',
        opts.signFg ?? '#fef08a',
        opts.signAccent ?? '#f59e0b',
        anisotropy,
      );
      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(opts.w * 0.72, 6.4), 1.3, 0.24),
        new THREE.MeshStandardMaterial({
          map: signTex,
          roughness: 0.35,
          emissive: 0x222222,
          emissiveIntensity: 0.38,
        }),
      );
      signMesh.position.set(0, opts.h - 0.25, faceZ + (opts.signFace === 'north' ? -0.18 : 0.18));
      if (opts.signFace === 'north') signMesh.rotation.y = Math.PI;
      g.add(signMesh);
    }

    surfaceGroup.add(g);
    const cw = Math.abs(Math.cos(rotY)) * opts.w + Math.abs(Math.sin(rotY)) * opts.d;
    const cd = Math.abs(Math.sin(rotY)) * opts.w + Math.abs(Math.cos(rotY)) * opts.d;
    addSurfaceCollider(opts.x, opts.z, cw, cd, opts.h + 1, opts.signTitle);
  };

  const buildSuburbanHouse = (
    hx: number,
    hz: number,
    wallHex: number,
    roofHex: number,
    rotY = 0,
    scale = 1.0,
  ) => {
    const hGroup = new THREE.Group();
    hGroup.position.set(hx, 0, hz);
    hGroup.rotation.y = rotY;

    // Tone residential palettes slightly toward authentic plaster & slate/terracotta architectural colors
    const tonedWall = new THREE.Color(wallHex).lerp(new THREE.Color(0xe6dfd3), 0.38);
    const tonedRoof = new THREE.Color(roofHex).lerp(new THREE.Color(0x36322f), 0.32);
    const wallTex = createPlasterTexture(`#${tonedWall.getHexString()}`, anisotropy, 2, 2);
    const shingleTex = createShingleTexture(`#${tonedRoof.getHexString()}`, anisotropy, 4, 3);

    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.88 });
    const roofMat = new THREE.MeshStandardMaterial({ map: shingleTex, roughness: 0.82 });
    const trimWhiteMat = new THREE.MeshStandardMaterial({ color: 0xeae6df, roughness: 0.65 });
    const shutterMat = new THREE.MeshStandardMaterial({
      color: tonedRoof.clone().multiplyScalar(0.95),
      roughness: 0.72,
    });
    const doorWoodMat = new THREE.MeshStandardMaterial({
      map: createWoodTexture('#5c3824', anisotropy, 1, 2),
      roughness: 0.76,
    });

    const hw = 10.6 * scale;
    const hh = 5.6 * scale;
    const hd = 8.6 * scale;

    // Stone foundation plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(hw + 0.36, 0.44, hd + 0.36),
      cobbleMat,
    );
    plinth.position.y = 0.22;
    plinth.receiveShadow = true;

    // Main exterior stucco/clapboard walls
    const base = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), wallMat);
    base.position.y = 0.44 + hh / 2;
    base.castShadow = true;
    base.receiveShadow = true;

    // True architectural pitched gable roof with overhanging eaves
    const gableShape = new THREE.Shape();
    const halfSpan = (hd + 0.9 * scale) / 2;
    const ridgeH = 2.65 * scale;
    gableShape.moveTo(-halfSpan, 0);
    gableShape.lineTo(0, ridgeH);
    gableShape.lineTo(halfSpan, 0);
    gableShape.closePath();

    const roofLen = hw + 0.95 * scale;
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: roofLen,
      bevelEnabled: false,
    });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-roofLen / 2, 0.44 + hh - 0.08, 0);
    const roofMesh = new THREE.Mesh(gableGeo, roofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;

    // Roof ridge beam & front/back fascia eaves + gutters
    const ridgeCap = new THREE.Mesh(
      new THREE.BoxGeometry(roofLen + 0.14, 0.18 * scale, 0.3 * scale),
      darkTrimMat,
    );
    ridgeCap.position.set(0, 0.44 + hh + ridgeH - 0.04, 0);
    [-hd / 2 - 0.35 * scale, hd / 2 + 0.35 * scale].forEach((gz) => {
      const gutter = new THREE.Mesh(
        new THREE.BoxGeometry(roofLen + 0.1, 0.14 * scale, 0.16 * scale),
        darkTrimMat,
      );
      gutter.position.set(0, 0.44 + hh - 0.06, gz);
      hGroup.add(gutter);
    });
    // Rainwater downspouts at front corners
    [-hw / 2 - 0.05, hw / 2 + 0.05].forEach((dx) => {
      const spout = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055 * scale, 0.055 * scale, hh, 8),
        darkTrimMat,
      );
      spout.position.set(dx, 0.44 + hh / 2, hd / 2 - 0.18 * scale);
      hGroup.add(spout);
    });

    // Brick chimney with concrete coping cap & flue pot
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.95 * scale, 2.75 * scale, 0.95 * scale),
      new THREE.MeshStandardMaterial({ map: brickRedTex, roughness: 0.88 }),
    );
    chimney.position.set(2.8 * scale, 0.44 + hh + 1.6 * scale, -1.3 * scale);
    chimney.castShadow = true;
    const chimneyCap = new THREE.Mesh(
      new THREE.BoxGeometry(1.12 * scale, 0.16 * scale, 1.12 * scale),
      concreteMat,
    );
    chimneyCap.position.set(2.8 * scale, 0.44 + hh + 3.0 * scale, -1.3 * scale);

    // Front Porch: timber deck, entry steps, roof canopy, columns, balustrade railings & sconce light
    const porchW = 4.6 * scale;
    const porchD = 1.65 * scale;
    const porchZ = hd / 2 + porchD / 2;
    const porch = new THREE.Mesh(new THREE.BoxGeometry(porchW, 0.34, porchD), woodDeckMat);
    porch.position.set(0, 0.17, porchZ);
    porch.receiveShadow = true;

    const step1 = new THREE.Mesh(
      new THREE.BoxGeometry(1.8 * scale, 0.16, 0.42 * scale),
      concreteMat,
    );
    step1.position.set(0, 0.08, hd / 2 + porchD + 0.18 * scale);
    const porchRoof = new THREE.Mesh(
      new THREE.BoxGeometry(porchW + 0.35 * scale, 0.2 * scale, porchD + 0.35 * scale),
      roofMat,
    );
    porchRoof.position.set(0, 3.05 * scale, porchZ);
    porchRoof.rotation.x = 0.08;
    porchRoof.castShadow = true;

    [-porchW / 2 + 0.18 * scale, -0.95 * scale, 0.95 * scale, porchW / 2 - 0.18 * scale].forEach(
      (px) => {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.16 * scale, 2.72 * scale, 0.16 * scale),
          trimWhiteMat,
        );
        post.position.set(px, 1.64 * scale, hd / 2 + porchD - 0.16 * scale);
        post.castShadow = true;
        hGroup.add(post);
      },
    );
    [-1.62 * scale, 1.62 * scale].forEach((rx) => {
      const railTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.25 * scale, 0.1 * scale, 0.1 * scale),
        trimWhiteMat,
      );
      railTop.position.set(rx, 1.05 * scale, hd / 2 + porchD - 0.16 * scale);
      const railLow = new THREE.Mesh(
        new THREE.BoxGeometry(1.25 * scale, 0.56 * scale, 0.06 * scale),
        trimWhiteMat,
      );
      railLow.position.set(rx, 0.66 * scale, hd / 2 + porchD - 0.16 * scale);
      hGroup.add(railTop, railLow);
    });

    // Paneled Front Door + Brass Handle + Porch Lantern
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.45 * scale, 2.4 * scale, 0.16),
      trimWhiteMat,
    );
    doorFrame.position.set(0, 0.44 + 1.18 * scale, hd / 2 + 0.04);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.22 * scale, 2.24 * scale, 0.2),
      doorWoodMat,
    );
    door.position.set(0, 0.44 + 1.14 * scale, hd / 2 + 0.05);
    const porchLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.18 * scale, 0.26 * scale, 0.18 * scale),
      warmWindowMat,
    );
    porchLight.position.set(0.9 * scale, 2.25 * scale, hd / 2 + 0.12);

    // Helper for realistic framed windows with sill & cross-mullion
    const addHouseWindow = (
      wx: number,
      wy: number,
      wz: number,
      sideFace: boolean,
      isGround: boolean,
      withShutters: boolean,
    ) => {
      const fW = sideFace ? 0.16 : 1.72 * scale;
      const fD = sideFace ? 1.68 * scale : 0.16;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(fW, 1.42 * scale, fD), trimWhiteMat);
      frame.position.set(wx, wy, wz);
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(sideFace ? 0.24 : 1.88 * scale, 0.12 * scale, sideFace ? 1.84 * scale : 0.24),
        concreteMat,
      );
      sill.position.set(wx, wy - 0.74 * scale, wz);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(sideFace ? 0.2 : 1.44 * scale, 1.16 * scale, sideFace ? 1.4 * scale : 0.2),
        isGround ? warmWindowMat : windowGlassMat,
      );
      glass.position.set(wx, wy, wz);
      const vBar = new THREE.Mesh(
        new THREE.BoxGeometry(sideFace ? 0.22 : 0.06 * scale, 1.18 * scale, sideFace ? 0.06 * scale : 0.22),
        trimWhiteMat,
      );
      vBar.position.set(wx, wy, wz);
      const hBar = new THREE.Mesh(
        new THREE.BoxGeometry(sideFace ? 0.22 : 1.46 * scale, 0.06 * scale, sideFace ? 1.42 * scale : 0.22),
        trimWhiteMat,
      );
      hBar.position.set(wx, wy, wz);
      hGroup.add(frame, sill, glass, vBar, hBar);

      if (withShutters && !sideFace) {
        [-1.08 * scale, 1.08 * scale].forEach((shOff) => {
          const shutter = new THREE.Mesh(
            new THREE.BoxGeometry(0.38 * scale, 1.38 * scale, 0.1),
            shutterMat,
          );
          shutter.position.set(wx + shOff, wy, wz + (wz > 0 ? 0.04 : -0.04));
          hGroup.add(shutter);
        });
      }
    };

    // Front & Rear Windows (2 floors)
    [-3.3 * scale, 3.3 * scale].forEach((wx) => {
      [1.95 * scale, 4.35 * scale].forEach((wy, floorIdx) => {
        addHouseWindow(wx, wy, hd / 2 + 0.04, false, floorIdx === 0, true);
        addHouseWindow(wx, wy, -hd / 2 - 0.04, false, false, false);
      });
      // Window flower planter box under front ground-floor windows
      const planter = new THREE.Mesh(
        new THREE.BoxGeometry(1.65 * scale, 0.26 * scale, 0.32 * scale),
        woodDeckMat,
      );
      planter.position.set(wx, 1.1 * scale, hd / 2 + 0.18 * scale);
      const blooms = new THREE.Mesh(
        new THREE.BoxGeometry(1.52 * scale, 0.2 * scale, 0.24 * scale),
        new THREE.MeshStandardMaterial({ color: 0x3b7a36, roughness: 0.9 }),
      );
      blooms.position.set(wx, 1.28 * scale, hd / 2 + 0.18 * scale);
      hGroup.add(planter, blooms);
    });

    // Side Windows (Left & Right walls) + Side AC Condenser Unit
    [-hw / 2 - 0.04, hw / 2 + 0.04].forEach((sx) => {
      [-1.95 * scale, 1.95 * scale].forEach((sz) => {
        addHouseWindow(sx, 2.05 * scale, sz, true, true, false);
      });
    });
    const acUnit = new THREE.Mesh(
      new THREE.BoxGeometry(0.45 * scale, 0.65 * scale, 0.78 * scale),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.48, metalness: 0.42 }),
    );
    acUnit.position.set(-hw / 2 - 0.24 * scale, 0.76 * scale, -2.2 * scale);

    hGroup.add(
      plinth,
      base,
      roofMesh,
      ridgeCap,
      chimney,
      chimneyCap,
      porch,
      step1,
      porchRoof,
      doorFrame,
      door,
      porchLight,
      acUnit,
    );
    surfaceGroup.add(hGroup);
    const cw = Math.abs(Math.cos(rotY)) * (hw + 0.4) + Math.abs(Math.sin(rotY)) * (hd + 1.8);
    const cd = Math.abs(Math.sin(rotY)) * (hw + 0.4) + Math.abs(Math.cos(rotY)) * (hd + 1.8);
    addSurfaceCollider(hx, hz, cw, cd, hh + 3.2, 'Wohnhaus');
  };

  // --- COMPOSITE HERO LANDMARK BUILDERS (WALK-IN GAS STATIONS WITH CLERKS & SHELVES) ---
  const buildGasStation = (
    id: string,
    gx: number,
    gz: number,
    rotY: number,
    label: string,
  ) => {
    const gs = new THREE.Group();
    gs.position.set(gx, 0, gz);
    gs.rotation.y = rotY;

    const pad = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.12, 12.6), concreteMat);
    pad.position.set(0, 0.06, 0.1);
    pad.receiveShadow = true;
    gs.add(pad);

    // Tiled interior shop floor (lx: -5.7..5.7, lz: -5.9..-0.9)
    const shopTileMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.62 });
    const shopFloor = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.08, 4.95), shopTileMat);
    shopFloor.position.set(0, 0.13, -3.4);
    shopFloor.receiveShadow = true;
    gs.add(shopFloor);

    const wallCreamMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
    const storeGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.34,
    });

    // Walk-in Shop Perimeter Walls (leaving center 2.5m doorway lx: -1.25..1.25 open)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.85, 0.26), wallCreamMat);
    backWall.position.set(0, 1.96, -5.85);
    backWall.castShadow = true;
    backWall.receiveShadow = true;

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.85, 5.0), wallCreamMat);
    leftWall.position.set(-5.6, 1.96, -3.4);
    leftWall.castShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.85, 5.0), wallCreamMat);
    rightWall.position.set(5.6, 1.96, -3.4);
    rightWall.castShadow = true;

    // Front wall flanking open doorway (lower knee wall + storefront glass + side pillars + header)
    [-3.45, 3.45].forEach((fx) => {
      const kneeWall = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.95, 0.24), wallCreamMat);
      kneeWall.position.set(fx, 0.52, -0.96);
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.45, 1.05, 0.24), wallCreamMat);
      topBeam.position.set(fx, 3.36, -0.96);
      const glassPane = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.9, 0.08), storeGlassMat);
      glassPane.position.set(fx, 1.92, -0.96);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, 0.26), darkTrimMat);
      mullion.position.set(fx, 1.92, -0.96);
      gs.add(kneeWall, topBeam, glassPane, mullion);
    });
    const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 0.26), wallCreamMat);
    doorHeader.position.set(0, 3.36, -0.96);
    const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.85, 0.28), darkTrimMat);
    doorFrameL.position.set(-1.26, 1.48, -0.96);
    const doorFrameR = doorFrameL.clone();
    doorFrameR.position.x = 1.26;
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    const welcomeMat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.03, 0.85), doorMat);
    welcomeMat.position.set(0, 0.165, -0.95);
    gs.add(backWall, leftWall, rightWall, doorHeader, doorFrameL, doorFrameR, welcomeMat);

    // Low vehicle-blocking bollards outside doorway (1.86m clear walkway for people, stops Van)
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
    [-1.05, 1.05].forEach((bx) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.78, 10), bollardMat);
      b.position.set(bx, 0.48, -0.35);
      b.castShadow = true;
      gs.add(b);
    });

    // Cutaway Shop Roof Group (hidden automatically when player walks inside)
    const roofGroup = new THREE.Group();
    const shopRoof = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.28, 5.2), wallCreamMat);
    shopRoof.position.set(0, 3.98, -3.4);
    shopRoof.castShadow = true;
    const kioskTrim = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.52, 5.4),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 }),
    );
    kioskTrim.position.set(0, 4.24, -3.4);
    const kioskAc = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.65, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.4 }),
    );
    kioskAc.position.set(2.8, 4.78, -3.6);
    roofGroup.add(shopRoof, kioskTrim, kioskAc);
    gs.add(roofGroup);

    // Interior Warm Ceiling Light
    const shopBulb = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.08, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
    );
    shopBulb.position.set(0, 3.78, -3.3);
    const shopLight = new THREE.PointLight(0xfef3c7, 7.5, 13, 1.4);
    shopLight.position.set(0, 3.45, -3.2);
    gs.add(shopBulb, shopLight);

    // --- INTERIOR FURNISHINGS & STOCKED PRODUCTS (Bier, Cola, Bananen, Chips, Donuts, Zigaretten) ---
    // 1. Back Wall Beverage Coolers (Bier & Cola) at lx = -2.6, lz = -5.25
    const coolerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.25, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 }),
    );
    coolerFrame.position.set(-2.6, 1.25, -5.28);
    const coolerBackGlow = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 1.65, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.45,
      }),
    );
    coolerBackGlow.position.set(-2.6, 1.38, -4.92);
    gs.add(coolerFrame, coolerBackGlow);
    // Cola cans & Beer bottles visible inside the cooler
    const colaRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 });
    const beerGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.25 });
    for (let cx = -3.9; cx <= -1.3; cx += 0.36) {
      const colaCan = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 8), colaRedMat);
      colaCan.position.set(cx, 1.72, -4.84);
      const beerBtl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.28, 8), beerGreenMat);
      beerBtl.position.set(cx, 1.12, -4.84);
      gs.add(colaCan, beerBtl);
    }

    // 2. Center-Left Snack Gondola (Bananen & Chips) at lx = -2.8, lz = -3.1
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55 });
    const snackShelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.48, 0.68), shelfMat);
    snackShelf.position.set(-2.8, 0.88, -3.1);
    const bananaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
    const chipsMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
    [-3.5, -3.0, -2.5, -2.0].forEach((sx) => {
      const chipsBag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.16), chipsMat);
      chipsBag.position.set(sx, 1.78, -3.0);
      const bananaCrate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), bananaMat);
      bananaCrate.position.set(sx, 1.7, -3.22);
      gs.add(chipsBag, bananaCrate);
    });
    gs.add(snackShelf);

    // 3. Checkout Counter (Kasse & Donut-Vitrine) on Right at lx = 3.1, lz = -3.6
    const counterBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 1.05, 0.88),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 }),
    );
    counterBase.position.set(3.1, 0.65, -3.6);
    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.12, 0.08, 0.96),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
    );
    counterTop.position.set(3.1, 1.21, -3.6);
    const register = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.4), darkTrimMat);
    register.position.set(3.8, 1.41, -3.6);
    // Glass Donut Case + Pink & Chocolate Donuts
    const donutCase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.42, 0.54), storeGlassMat);
    donutCase.position.set(2.35, 1.46, -3.55);
    const pinkDonutMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 });
    const chocoDonutMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 });
    [2.1, 2.35, 2.6].forEach((dx, di) => {
      const donut = new THREE.Mesh(
        new THREE.TorusGeometry(0.08, 0.035, 8, 12),
        di % 2 === 0 ? pinkDonutMat : chocoDonutMat,
      );
      donut.rotation.x = Math.PI / 2;
      donut.position.set(dx, 1.32, -3.55);
      gs.add(donut);
    });
    // Cigarette Display Rack behind the clerk on back wall
    const cigRack = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.15, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }),
    );
    cigRack.position.set(3.2, 1.65, -5.52);
    const cigPackMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 });
    for (let cx = 2.3; cx <= 4.1; cx += 0.35) {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.25, 0.08), cigPackMat);
      pack.position.set(cx, 1.85, -5.32);
      gs.add(pack);
    }
    gs.add(counterBase, counterTop, register, donutCase, cigRack);

    // Working Gas Station Clerk NPC behind the counter
    const clerkRig = buildNPC(
      {
        skinHex: '#f1c7a4',
        shirtHex: '#b91c1c',
        pantsHex: '#18181b',
        hatHex: '#dc2626',
        hasStache: id === 'gas-west',
      },
      anisotropy,
    );
    clerkRig.root.position.set(3.1, 0.17, -4.55);
    gs.add(clerkRig.root);
    gasStationClerks.push(clerkRig);

    // Tall wide forecourt canopy supported by steel pillars over 4 fuel pump islands
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const canopyRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.5, 5.8), canopyMat);
    canopy.position.set(0, 4.7, 2.9);
    canopy.castShadow = true;
    const canopyBand = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.42, 6.0), canopyRedMat);
    canopyBand.position.set(0, 5.05, 2.9);
    gs.add(canopy, canopyBand);

    const signTex = createSignTexture(label, '#7f1d1d', '#fef2f2', '#f87171', anisotropy);
    const canopySign = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.9, 0.2),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0x450a0a, emissiveIntensity: 0.45 }),
    );
    canopySign.position.set(0, 4.95, 5.95);
    gs.add(canopySign);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.45, roughness: 0.4 });
    [-5.9, -3.35, 3.35, 5.9].forEach((px) => {
      [0.45, 5.35].forEach((pz) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 4.55, 10), pillarMat);
        col.position.set(px, 2.32, pz);
        col.castShadow = true;
        gs.add(col);
      });
    });

    const pumpScreenMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
    });
    // Wide center walkway (lx: -1.175..+1.175) between pumps straight into shop entrance!
    [-4.6, -1.9, 1.9, 4.6].forEach((ix) => {
      const island = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.24, 1.15), concreteMat);
      island.position.set(ix, 0.18, 2.9);
      const pumpBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 1.55, 0.6),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
      );
      pumpBody.position.set(ix, 1.04, 2.9);
      pumpBody.castShadow = true;
      const pumpTop = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.32, 0.66), canopyRedMat);
      pumpTop.position.set(ix, 1.94, 2.9);
      const pumpScreen = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.64), pumpScreenMat);
      pumpScreen.position.set(ix, 1.42, 2.9);
      gs.add(island, pumpBody, pumpTop, pumpScreen);
    });

    surfaceGroup.add(gs);

    const toWorld = (lx: number, lz: number): [number, number] => [
      gx + lx * Math.cos(rotY) + lz * Math.sin(rotY),
      gz - lx * Math.sin(rotY) + lz * Math.cos(rotY),
    ];
    const addLocalCollider = (
      lx: number,
      lz: number,
      lw: number,
      ld: number,
      maxY: number,
      colLabel: string,
    ) => {
      const [wx, wz] = toWorld(lx, lz);
      const cw = Math.abs(Math.cos(rotY)) * lw + Math.abs(Math.sin(rotY)) * ld;
      const cd = Math.abs(Math.sin(rotY)) * lw + Math.abs(Math.cos(rotY)) * ld;
      addSurfaceCollider(wx, wz, cw, cd, maxY, colLabel);
    };

    // Walk-in wall colliders (center doorway lx: -1.25..1.25 stays open for people!)
    addLocalCollider(0, -5.85, 11.4, 0.38, 4.5, `${label} Rückwand`);
    addLocalCollider(-5.6, -3.4, 0.38, 5.0, 4.5, `${label} Seitenwand`);
    addLocalCollider(5.6, -3.4, 0.38, 5.0, 4.5, `${label} Seitenwand`);
    addLocalCollider(-3.45, -0.96, 4.45, 0.38, 4.5, `${label} Schaufenster`);
    addLocalCollider(3.45, -0.96, 4.45, 0.38, 4.5, `${label} Schaufenster`);
    // Entrance bollards (keep Van outside while people walk straight inside)
    addLocalCollider(-1.05, -0.35, 0.24, 0.24, 1.1, 'Eingangspoller');
    addLocalCollider(1.05, -0.35, 0.24, 0.24, 1.1, 'Eingangspoller');
    // Interior shop furniture colliders
    addLocalCollider(-2.6, -5.28, 3.4, 0.82, 2.4, 'Getränkekühler');
    addLocalCollider(-2.8, -3.1, 2.4, 0.72, 1.8, 'Snack-Regal');
    addLocalCollider(3.1, -3.6, 3.0, 0.9, 1.5, 'Kassen-Theke');
    // Forecourt pump islands
    [-4.6, -1.9, 1.9, 4.6].forEach((ix) => {
      addLocalCollider(ix, 2.9, 1.45, 1.45, 2.6, 'Zapfsäule');
    });

    // Exclude entire gas station pad & canopy footprint from forest trees
    const [padCx, padCz] = toWorld(0, 0.1);
    const padW = Math.abs(Math.cos(rotY)) * 15.6 + Math.abs(Math.sin(rotY)) * 13.6;
    const padD = Math.abs(Math.sin(rotY)) * 15.6 + Math.abs(Math.cos(rotY)) * 13.6;
    addExclusionBox(padCx, padCz, padW, padD);

    // Interior bounds for automatic roof cutaway when player enters the shop
    const [sMinX, sMinZ] = toWorld(-5.6, -5.8);
    const [sMaxX, sMaxZ] = toWorld(5.6, -0.8);
    gasStationInteriors.push({
      minX: Math.min(sMinX, sMaxX),
      maxX: Math.max(sMinX, sMaxX),
      minZ: Math.min(sMinZ, sMaxZ),
      maxZ: Math.max(sMinZ, sMaxZ),
      roofGroup,
    });

    // Register checkout counter interaction point inside the shop
    const [shopIx, shopIz] = toWorld(1.85, -2.85);
    staticInteractables.push({
      id,
      type: 'gas_shop',
      title: `${label} · Kasse`,
      subtitle: 'Bier, Zigaretten, Bananen, Donuts, Cola & Chips kaufen',
      district: id === 'gas-west' ? 'maple_heights' : 'rustmill',
      x: shopIx,
      y: 0,
      z: shopIz,
      radius: 2.9,
      shopLabel: label,
    });
  };

  const buildTownHall = (tx: number, tz: number) => {
    const th = new THREE.Group();
    th.position.set(tx, 0, tz);

    const plaza = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.1, 14.2), cobbleMat);
    plaza.position.y = 0.05;
    plaza.receiveShadow = true;
    addExclusionBox(tx, tz, 17.6, 14.6);
    th.add(plaza);

    const steps = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.65, 12.2), concreteMat);
    steps.position.set(0, 0.32, 0.6);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.78 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(15.0, 6.8, 10.2), wallMat);
    body.position.set(0, 3.7, -0.4);
    body.castShadow = true;
    body.receiveShadow = true;
    const roofBase = new THREE.Mesh(
      new THREE.BoxGeometry(15.6, 0.5, 10.8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }),
    );
    roofBase.position.set(0, 7.35, -0.4);
    th.add(steps, body, roofBase);

    // 4 Neoclassical front columns + triangular pediment
    const colMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.55 });
    [-4.2, -1.4, 1.4, 4.2].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.8, 12), colMat);
      col.position.set(cx, 3.55, 5.5);
      col.castShadow = true;
      th.add(col);
    });
    const pediment = new THREE.Mesh(
      new THREE.ConeGeometry(6.8, 2.2, 3),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 }),
    );
    pediment.rotation.y = Math.PI / 6;
    pediment.scale.set(1.25, 1.0, 0.42);
    pediment.position.set(0, 7.6, 5.4);
    th.add(pediment);

    // Clocktower cupola on roof
    const cupolaBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.0, 3.4), wallMat);
    cupolaBase.position.set(0, 9.4, -0.4);
    cupolaBase.castShadow = true;
    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.35 }),
    );
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0, 9.8, 1.35);
    const dome = new THREE.Mesh(
      new THREE.ConeGeometry(2.5, 2.9, 6),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.42, metalness: 0.25 }),
    );
    dome.position.set(0, 12.8, -0.4);
    th.add(cupolaBase, clockFace, dome);

    // Front double doors, windows & sign
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.2), darkTrimMat);
    door.position.set(0, 2.0, 4.75);
    [-5.2, -2.8, 2.8, 5.2].forEach((wx) => {
      [2.2, 5.0].forEach((wy) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.18), windowGlassMat);
        win.position.set(wx, wy, 4.75);
        th.add(win);
      });
    });
    const signTex = createSignTexture('RATHAUS OAKBRIDGE', '#1e293b', '#f8fafc', '#eab308', anisotropy);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 1.05, 0.22),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0x1e293b, emissiveIntensity: 0.35 }),
    );
    sign.position.set(0, 6.2, 5.65);
    th.add(door, sign);

    surfaceGroup.add(th);
    addSurfaceCollider(tx, tz, 15.6, 12.0, 14, 'Rathaus');
  };

  const buildPoliceStation = (px: number, pz: number) => {
    buildShopBuilding({
      x: px,
      z: pz,
      w: 13.6,
      h: 6.6,
      d: 10.5,
      wallMat: new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.72 }),
      roofColor: 0x1e3a8a,
      trimColor: 0x1d4ed8,
      signTitle: 'OAKBRIDGE POLIZEI',
      signBg: '#0f172a',
      signFg: '#f8fafc',
      signAccent: '#38bdf8',
      awningColor: 0x1e40af,
      stories: 2,
    });
    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.24, 5),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x3b82f6, emissiveIntensity: 0.65 }),
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(px, 4.7, pz + 5.45);
    const pdBeaconRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.38, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 }),
    );
    pdBeaconRed.position.set(px - 0.5, 7.4, pz + 4.4);
    const pdBeaconBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.38, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.9 }),
    );
    pdBeaconBlue.position.set(px + 0.5, 7.4, pz + 4.4);
    surfaceGroup.add(badge, pdBeaconRed, pdBeaconBlue);
  };

  const buildCafe = (cx: number, cz: number, rotY: number, title: string, depth = 8.5) => {
    buildShopBuilding({
      x: cx,
      z: cz,
      w: 11,
      h: 4.8,
      d: depth,
      wallMat: brickRedMat,
      roofColor: 0x451a03,
      signTitle: title,
      signBg: '#451a03',
      signFg: '#fde68a',
      signAccent: '#f59e0b',
      awningColor: 0xd97706,
      stories: 1,
      rotY,
    });
  };

  const brickRedMat = new THREE.MeshStandardMaterial({ map: brickRedTex, roughness: 0.84 });
  const brickTanMat = new THREE.MeshStandardMaterial({ map: brickTanTex, roughness: 0.82 });
  const brickGrayMat = new THREE.MeshStandardMaterial({ map: brickGrayTex, roughness: 0.85 });

  // =========================================================================
  // 1. STADTMITTE (POLIZEI, RATHAUS, CAFÉ 1, BOUTIQUE)
  // =========================================================================
  buildPoliceStation(-10.0, -14.2);
  buildTownHall(16.5, -14.2);
  buildCafe(-11.0, 10.2, 0, 'CAFÉ OAKBRIDGE', 8.5);
  buildShopBuilding({
    x: 16.0,
    z: 10.2,
    w: 13,
    h: 5.0,
    d: 8.5,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xfecdd3, roughness: 0.76 }),
    roofColor: 0x312e81,
    signTitle: 'MODE & BOUTIQUE',
    signBg: '#1e1b4b',
    signFg: '#fdf2f8',
    signAccent: '#f472b6',
    awningColor: 0xdb2777,
    stories: 2,
  });

  // =========================================================================
  // 2. NORDEN (MOTEL IM NORDEN, WASSERTURM IM NW & WOHNBLÖCKE)
  // =========================================================================
  const motelLot = new THREE.Mesh(new THREE.BoxGeometry(30, 0.05, 16), asphaltMat);
  motelLot.position.set(12, 0.03, -104);
  motelLot.receiveShadow = true;
  surfaceGroup.add(motelLot);
  addExclusionBox(12, -104, 32, 18);

  buildShopBuilding({
    x: 12,
    z: -112,
    w: 24,
    h: 6.4,
    d: 9,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xf0dcc0, roughness: 0.8 }),
    roofColor: 0x44403c,
    trimColor: 0xdb2777,
    signTitle: 'MOTEL OAKBRIDGE',
    signBg: '#831843',
    signFg: '#fdf2f8',
    signAccent: '#f472b6',
    awningColor: 0x0d9488,
    stories: 2,
  });

  // Neon rooftop MOTEL sign matching the pink motel beacon at the North edge
  const motelNeonTex = createSignTexture('MOTEL', '#500724', '#fbcfe8', '#ec4899', anisotropy);
  const motelNeon = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.8, 0.35),
    new THREE.MeshStandardMaterial({
      map: motelNeonTex,
      emissive: 0xdb2777,
      emissiveIntensity: 0.9,
    }),
  );
  motelNeon.position.set(12, 8.2, -108.5);
  surfaceGroup.add(motelNeon);

  // North-West Water Tower (Wasserturm im Nordwesten wie auf der Karte)
  const wTower = new THREE.Group();
  wTower.position.set(-70, 0, -110);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.38 });
  [
    [-1.4, -1.4],
    [1.4, -1.4],
    [-1.4, 1.4],
    [1.4, 1.4],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 8.5, 8), steelMat);
    leg.position.set(lx, 4.25, lz);
    leg.castShadow = true;
    wTower.add(leg);
  });
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 2.8, 4.0, 14),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.42 }),
  );
  tank.position.y = 10.2;
  tank.castShadow = true;
  const tankRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.1, 1.8, 14),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62 }),
  );
  tankRoof.position.y = 13.1;
  wTower.add(tank, tankRoof);
  surfaceGroup.add(wTower);
  addSurfaceCollider(-70, -110, 3.6, 3.6, 14, 'Wasserturm');

  // North & Mid-Town Residential Houses & Oakbridge Klinik (Red Cross West)
  buildShopBuilding({
    x: -82.0,
    z: -14.4,
    w: 12.5,
    h: 6.4,
    d: 10,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 }),
    roofColor: 0x475569,
    signTitle: 'OAKBRIDGE KLINIK',
    signBg: '#f8fafc',
    signFg: '#dc2626',
    signAccent: '#ef4444',
    stories: 2,
    rotY: Math.PI / 2,
  });

  // West Tankstelle (Walk-In Gas Station #1 along West-South Boulevard)
  buildGasStation('gas-west', -76.0, 10.4, Math.PI / 2, 'WEST TANKSTELLE');

  // =========================================================================
  // 3. SÜD-HALBINSEL (SÜD-TANKSTELLE & CAFÉ #2 INSIDE THE RIVER LOOP)
  // =========================================================================
  buildGasStation('gas-south', -24.0, 83.75, Math.PI, 'SÜD TANKSTELLE');
  buildCafe(14.0, 84.2, Math.PI, 'CAFÉ AM FLUSS', 8.0);

  // =========================================================================
  // 4. OSTHAFEN (WERKSTATT, FISCH LADEN, PIER, KRAN, BOOT & SCHWARZMARKT-LAGER)
  // =========================================================================
  const harborPad = new THREE.Mesh(new THREE.BoxGeometry(58, 0.08, 138), concreteMat);
  harborPad.position.set(104, 0.04, 16);
  harborPad.receiveShadow = true;
  surfaceGroup.add(harborPad);
  addExclusionBox(104, 16, 61, 141);

  // Wooden harbor dock extending into East Harbor Basin
  const pier = new THREE.Mesh(new THREE.BoxGeometry(18, 0.28, 30), woodDeckMat);
  pier.position.set(129, 0.22, 22);
  pier.receiveShadow = true;
  surfaceGroup.add(pier);
  addExclusionBox(129, 22, 21, 33);

  // Werkstatt (North-East across NE Bridge, clear of z=-50 & z=-28 streets)
  buildShopBuilding({
    x: 102.0,
    z: -39.25,
    w: 15,
    h: 5.8,
    d: 8.6,
    wallMat: brickGrayMat,
    roofColor: 0x27272a,
    trimColor: 0xea580c,
    signTitle: 'WERKSTATT OST',
    signBg: '#18181b',
    signFg: '#f8fafc',
    signAccent: '#f97316',
    rotY: 0,
  });

  // Fisch Laden (East across Mid-East Bridge near Harbor Pier, clear of z=-2 & z=24)
  buildShopBuilding({
    x: 102.0,
    z: 10.75,
    w: 11.0,
    h: 5.8,
    d: 10.5,
    wallMat: brickTanMat,
    roofColor: 0x0f172a,
    trimColor: 0x0284c7,
    signTitle: 'FISCH LADEN',
    signBg: '#0c4a6e',
    signFg: '#e0f2fe',
    signAccent: '#38bdf8',
    awningColor: 0x0284c7,
    stories: 2,
    rotY: -Math.PI / 2,
  });

  // Dynamic fish crates & street props are spawned in the dynamicProps section below

  // Harbor Containers & All Road-Cleared Suburban Houses
  const addContainer = (cx: number, cz: number, colorHex: number, rotY = 0, stackY = 0) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, stackY, cz);
    cGroup.rotation.y = rotY;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 2.7, 2.7),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.6, metalness: 0.25 }),
    );
    body.position.y = 1.35;
    body.castShadow = true;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(7.3, 2.74, 0.25), darkTrimMat);
    frame.position.set(0, 1.35, 0);
    cGroup.add(body, frame);
    surfaceGroup.add(cGroup);
    if (stackY === 0) {
      const w = Math.abs(Math.cos(rotY)) * 7.2 + Math.abs(Math.sin(rotY)) * 2.7;
      const d = Math.abs(Math.sin(rotY)) * 7.2 + Math.abs(Math.cos(rotY)) * 2.7;
      addSurfaceCollider(cx, cz, w, d, 5.5, 'Container');
    }
  };
  OAKBRIDGE_CONTAINERS.forEach((c) => {
    addContainer(c.x, c.z, c.colorHex, c.rotY, c.stackY);
  });

  OAKBRIDGE_SUBURBAN_HOUSES.forEach((h) => {
    buildSuburbanHouse(h.x, h.z, h.wallHex, h.roofHex, h.rotY, h.scale);
  });

  // =========================================================================
  // OFFENER HAFEN-CONTAINER · GEHEIMER AUTO-FAHRSTUHL (x=104, z=54)
  // =========================================================================
  const containerYard = new THREE.Group();
  containerYard.position.set(104, 0, 54);

  const cYardApron = new THREE.Mesh(new THREE.BoxGeometry(18, 0.08, 14), concreteMat);
  cYardApron.position.set(0, 0.04, 0);
  cYardApron.receiveShadow = true;
  containerYard.add(cYardApron);

  // Center Open Shipping Container (Van drives straight inside along X: 98.4 .. 109.6, width 4.4m)
  const openContMat = new THREE.MeshStandardMaterial({
    color: 0x334139,
    roughness: 0.56,
    metalness: 0.42,
  });
  const openContDarkMat = new THREE.MeshStandardMaterial({
    color: 0x11181c,
    roughness: 0.72,
    metalness: 0.35,
  });
  const liftDeckMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.65,
  });

  // Container floor / hydraulic car elevator deck inside
  const cLiftDeck = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.12, 4.2), liftDeckMat);
  cLiftDeck.position.set(0, 0.08, 0);
  cLiftDeck.receiveShadow = true;
  // Subtle yellow edge warning stripes along the lift deck
  [-1.92, 1.92].forEach((sz) => {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 0.03, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }),
    );
    stripe.position.set(0, 0.145, sz);
    containerYard.add(stripe);
  });

  // Container side walls, back wall & roof (inner clearance 3.9m wide x 3.35m tall)
  const cWallN = new THREE.Mesh(new THREE.BoxGeometry(11.2, 3.6, 0.25), openContMat);
  cWallN.position.set(0, 1.8, -2.08);
  cWallN.castShadow = true;
  const cWallS = new THREE.Mesh(new THREE.BoxGeometry(11.2, 3.6, 0.25), openContMat);
  cWallS.position.set(0, 1.8, 2.08);
  cWallS.castShadow = true;
  const cWallE = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 4.4), openContMat);
  cWallE.position.set(5.46, 1.8, 0);
  cWallE.castShadow = true;
  const cRoof = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.24, 4.4), openContMat);
  cRoof.position.set(0, 3.55, 0);
  cRoof.castShadow = true;
  const cInnerRear = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.25, 3.85), openContDarkMat);
  cInnerRear.position.set(5.2, 1.72, 0);

  // Corrugation ribs along outer container sides for authentic shipping-container silhouette
  for (let rx = -5.0; rx <= 5.0; rx += 1.0) {
    const ribN = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.3, 0.08), openContDarkMat);
    ribN.position.set(rx, 1.8, -2.24);
    const ribS = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.3, 0.08), openContDarkMat);
    ribS.position.set(rx, 1.8, 2.24);
    containerYard.add(ribN, ribS);
  }

  // Wide-open double container doors hinged on the West portal (x = -5.6), swung outward
  const doorN = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.35, 2.0), openContMat);
  doorN.position.set(-6.15, 1.75, -2.95);
  doorN.rotation.y = Math.PI * 0.34;
  doorN.castShadow = true;
  const doorS = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.35, 2.0), openContMat);
  doorS.position.set(-6.15, 1.75, 2.95);
  doorS.rotation.y = -Math.PI * 0.34;
  doorS.castShadow = true;

  // Dim industrial work bulb inside the open container
  const innerBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  innerBulb.position.set(0.8, 3.28, 0);
  const innerLight = new THREE.PointLight(0xfbbf24, 5.5, 10, 1.6);
  innerLight.position.set(0.8, 3.1, 0);

  containerYard.add(
    cLiftDeck,
    cWallN,
    cWallS,
    cWallE,
    cRoof,
    cInnerRear,
    doorN,
    doorS,
    innerBulb,
    innerLight,
  );
  surfaceGroup.add(containerYard);

  // Flanking closed shipping containers so the open container blends naturally into the harbor yard
  const addYardContainer = (cx: number, cz: number, colorHex: number, stackY = 0) => {
    const g = new THREE.Group();
    g.position.set(cx, stackY, cz);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 2.8, 3.2),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62, metalness: 0.28 }),
    );
    box.position.y = 1.4;
    box.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(11.3, 2.84, 0.3), darkTrimMat);
    band.position.y = 1.4;
    g.add(box, band);
    surfaceGroup.add(g);
  };
  addYardContainer(104, 49.8, 0xb45309, 0); // Rust-orange container North of open container
  addYardContainer(104, 58.2, 0x1e3a8a, 0); // Navy container South of open container
  addYardContainer(104, 58.2, 0x0f766e, 2.8); // Stacked teal container on top

  // Colliders leave x = 95..109.2, z = 51.9..56.1 (4.2m wide) open for the Van to drive right inside!
  addSurfaceCollider(104, 49.9, 11.8, 4.0, 5.5, 'Container');
  addSurfaceCollider(104, 58.1, 11.8, 4.0, 5.5, 'Container');
  addSurfaceCollider(109.6, 54, 0.9, 4.4, 4.0, 'Container-Rückwand');

  staticInteractables.push({
    id: 'harbor-bm-door',
    type: 'sewer_enter',
    title: 'Offener Container · Auto-Fahrstuhl',
    subtitle: 'Geheimer Aufzug nach unten (oder mit Van hineinfahren)',
    district: 'hafenviertel',
    x: 99.0,
    y: 0,
    z: 54,
    radius: 3.4,
    targetSpawn: { x: 15.0, y: -14, z: -62, yaw: -Math.PI / 2, underground: true },
  });

  // Yellow Harbor Crane & Sailboat on East Harbor Pier
  const crane = new THREE.Group();
  crane.position.set(128, 0.08, 12);
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42, metalness: 0.35 });
  const craneMast = new THREE.Mesh(new THREE.BoxGeometry(1.5, 13.5, 1.5), craneMat);
  craneMast.position.y = 6.75;
  craneMast.castShadow = true;
  const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 13), craneMat);
  craneBoom.position.set(0, 13.2, 3.5);
  const craneCab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.4), darkTrimMat);
  craneCab.position.set(0, 12.1, -0.4);
  crane.add(craneMast, craneBoom, craneCab);
  surfaceGroup.add(crane);
  addSurfaceCollider(128, 12, 2.2, 2.2, 14, 'Hafenkran');

  const boatMesh = new THREE.Group();
  boatMesh.position.set(140, 0.05, 24);
  const boatHullMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.35,
    metalness: 0.1,
    clearcoat: 0.7,
  });
  const hullBody = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 7.6), boatHullMat);
  hullBody.position.set(0, 0.52, -1.1);
  hullBody.castShadow = true;
  const hullBow = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.6, 4), boatHullMat);
  hullBow.rotation.x = Math.PI / 2;
  hullBow.rotation.y = Math.PI / 4;
  hullBow.scale.set(1.2, 1.0, 0.42);
  hullBow.position.set(0, 0.52, 4.4);
  const hullStripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.66, 0.18, 7.5),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4 }),
  );
  hullStripe.position.set(0, 0.96, -1.1);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 7.2), woodDeckMat);
  deck.position.set(0, 1.15, -1.1);
  const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 2.4), boatHullMat);
  wheelhouse.position.set(0, 1.88, -2.0);
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.58, 1.9), windowGlassMat);
  cabinGlass.position.set(0, 2.02, -1.9);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 9.2, 8), darkTrimMat);
  mast.position.set(0, 5.7, 0.2);
  const sail = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 6.0, 3.8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }),
  );
  sail.position.set(0, 5.5, 2.1);
  boatMesh.add(hullBody, hullBow, hullStripe, deck, wheelhouse, cabinGlass, mast, sail);
  surfaceGroup.add(boatMesh);

  // --- WEST-WALDSTÜCK (Black Van Forest Track Clearing at x: -136..-112, z: 62..86) ---
  const clearingPad = new THREE.Mesh(new THREE.CircleGeometry(11, 18), dirtMat);
  clearingPad.rotation.x = -Math.PI / 2;
  clearingPad.position.set(-124, 0.03, 72);
  clearingPad.receiveShadow = true;
  surfaceGroup.add(clearingPad);
  exclusionCircles.push({ x: -124, z: 72, radius: 11.4 });

  const shedGroup = new THREE.Group();
  shedGroup.position.set(-134, 0, 85);
  const shedBody = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.7, 3.8), woodDeckMat);
  shedBody.position.y = 1.35;
  shedBody.castShadow = true;
  shedBody.receiveShadow = true;
  const shedRoofShape = new THREE.Shape();
  shedRoofShape.moveTo(-2.2, 0);
  shedRoofShape.lineTo(0, 1.45);
  shedRoofShape.lineTo(2.2, 0);
  shedRoofShape.closePath();
  const shedRoofGeo = new THREE.ExtrudeGeometry(shedRoofShape, { depth: 5.2, bevelEnabled: false });
  shedRoofGeo.rotateY(Math.PI / 2);
  shedRoofGeo.translate(-2.6, 2.65, 0);
  const shedRoof = new THREE.Mesh(
    shedRoofGeo,
    new THREE.MeshStandardMaterial({
      map: createShingleTexture('#36412d', anisotropy, 3, 2),
      roughness: 0.88,
    }),
  );
  shedRoof.castShadow = true;
  const shedDoor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.14), darkTrimMat);
  shedDoor.position.set(0, 1.05, 1.92);
  const shedWin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 0.14), warmWindowMat);
  shedWin.position.set(1.4, 1.5, 1.92);
  shedGroup.add(shedBody, shedRoof, shedDoor, shedWin);
  surfaceGroup.add(shedGroup);
  addSurfaceCollider(-134, 85, 5.0, 4.0, 4.5, 'Waldhütte');

  // Shared realistic wheel & contact-shadow helpers for Van & Cars
  const carContactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const carRubberMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.88, metalness: 0.05 });
  const carAlloyMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.88 });
  const carBrakeMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.42, metalness: 0.72 });
  const carChromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const carGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1c2b,
    roughness: 0.06,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const amberLampMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.22,
  });

  // =========================================================================
  // PLAYER'S OWN DRIVEABLE BLACK VAN ("Schwarzer Van")
  // =========================================================================
  const buildPlayerBlackVan = (vx: number, vz: number, vyaw: number): PlayerVanRig => {
    const van = new THREE.Group();
    van.position.set(vx, 0, vz);
    van.rotation.y = vyaw;

    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 5.9), carContactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.03, 0.12);
    van.add(contactShadow);

    const bodyPivot = new THREE.Group();
    van.add(bodyPivot);

    const vanPaint = new THREE.MeshPhysicalMaterial({
      color: 0x111419,
      roughness: 0.22,
      metalness: 0.52,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
    });
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x1f2329, roughness: 0.62, metalness: 0.25 });

    // Sculpted Cargo Body + Lower Rocker Skirt + Front Cab + Sloped Nose Hood
    const rearCargo = new THREE.Mesh(new THREE.BoxGeometry(2.18, 1.54, 3.38), vanPaint);
    rearCargo.position.set(0, 1.32, -0.62);
    rearCargo.castShadow = true;
    rearCargo.receiveShadow = true;

    const cargoRoofCrown = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.12, 3.22), vanPaint);
    cargoRoofCrown.position.set(0, 2.13, -0.62);

    const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.26, 4.72), bumperMat);
    lowerSkirt.position.set(0, 0.48, 0.14);

    const frontCab = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.3, 1.42), vanPaint);
    frontCab.position.set(0, 1.2, 1.62);
    frontCab.castShadow = true;

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.62, 0.92), vanPaint);
    hood.position.set(0, 0.88, 2.26);
    hood.rotation.x = 0.12;
    hood.castShadow = true;

    // Angled Windshield + Side Cab Windows + Wiper Blades + Side Mirrors
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.66, 0.1), carGlassMat);
    windshield.position.set(0, 1.48, 2.02);
    windshield.rotation.x = -0.38;

    [-1.08, 1.08].forEach((sx) => {
      const sideCabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.95), carGlassMat);
      sideCabGlass.position.set(sx, 1.46, 1.6);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.14), bumperMat);
      mirror.position.set(sx * 1.12, 1.28, 1.98);
      const trackRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 1.85), darkTrimMat);
      trackRail.position.set(sx * 1.01, 1.14, -0.25);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.22), carChromeMat);
      handle.position.set(sx * 1.02, 1.08, 1.3);
      bodyPivot.add(sideCabGlass, mirror, trackRail, handle);
    });

    // Rear Double Cargo Doors (vertical center seam + hinges + handle + license plate)
    const rearSeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.44, 0.06), darkTrimMat);
    rearSeam.position.set(0, 1.3, -2.32);
    [-0.22, 0.22].forEach((hx) => {
      const rearHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.07), carChromeMat);
      rearHandle.position.set(hx, 1.12, -2.34);
      bodyPivot.add(rearHandle);
    });

    // Front & Rear Bumpers, Slatted Grille, Exhaust & License Plates
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.3, 0.24), bumperMat);
    frontBumper.position.set(0, 0.45, 2.66);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.28, 0.24), bumperMat);
    rearBumper.position.set(0, 0.45, -2.36);

    const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.1), darkTrimMat);
    grilleFrame.position.set(0, 0.78, 2.68);
    [-0.08, 0.0, 0.08].forEach((gy) => {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.035, 0.12), carChromeMat);
      slat.position.set(0, 0.78 + gy, 2.69);
      bodyPivot.add(slat);
    });

    const vanPlateTex = createLicensePlateTexture('OAK 047', anisotropy);
    const plateMat = new THREE.MeshStandardMaterial({ map: vanPlateTex, roughness: 0.4 });
    const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.04), plateMat);
    fPlate.position.set(0, 0.46, 2.79);
    const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.04), plateMat);
    rPlate.position.set(0, 0.72, -2.34);
    rPlate.rotation.y = Math.PI;

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.26, 8), carChromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.68, 0.32, -2.42);

    // Roof Utility Rack with 3 Crossbars
    [-0.86, 0.86].forEach((rx) => {
      const rackRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 2.9), bumperMat);
      rackRail.position.set(rx, 2.22, -0.6);
      bodyPivot.add(rackRail);
    });
    [-1.7, -0.6, 0.5].forEach((rz) => {
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.09), bumperMat);
      crossbar.position.set(0, 2.25, rz);
      bodyPivot.add(crossbar);
    });

    // Multi-Element Headlights, Amber Turn Signals & Taillights
    const headlights: THREE.Mesh[] = [];
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.35,
      roughness: 0.12,
    });
    const tlMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    [-0.8, 0.8].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.09), hlMat);
      hl.position.set(lx, 0.82, 2.67);
      const ind = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.09), amberLampMat);
      ind.position.set(lx + (lx < 0 ? -0.22 : 0.22), 0.82, 2.66);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.08), tlMat);
      tl.position.set(lx * 1.12, 1.0, -2.31);
      bodyPivot.add(hl, ind, tl);
      headlights.push(hl);
    });

    // Multi-Part Alloy Wheels with Tire Sidewalls & Brake Discs
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.335, 14);
    rimGeo.rotateZ(Math.PI / 2);
    const brakeGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.345, 12);
    brakeGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.36, 10);
    hubGeo.rotateZ(Math.PI / 2);

    const frontWheels: THREE.Group[] = [];
    const allWheelPivots: THREE.Group[] = [];
    const allWheelMeshes: THREE.Mesh[] = [];
    const makeWheel = (wx: number, wz: number, isFront: boolean) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.42, wz);
      const tire = new THREE.Mesh(wheelGeo, carRubberMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, carAlloyMat);
      const brake = new THREE.Mesh(brakeGeo, carBrakeMat);
      const hub = new THREE.Mesh(hubGeo, carChromeMat);
      tire.add(rim, brake, hub);
      pivot.add(tire);
      van.add(pivot);
      allWheelPivots.push(pivot);
      allWheelMeshes.push(tire);
      if (isFront) frontWheels.push(pivot);
    };
    makeWheel(-1.08, 1.65, true);
    makeWheel(1.08, 1.65, true);
    makeWheel(-1.08, -1.45, false);
    makeWheel(1.08, -1.45, false);

    bodyPivot.add(
      rearCargo,
      cargoRoofCrown,
      lowerSkirt,
      frontCab,
      hood,
      windshield,
      rearSeam,
      frontBumper,
      rearBumper,
      grilleFrame,
      fPlate,
      rPlate,
      exhaust,
    );
    surfaceGroup.add(van);

    return {
      mesh: van,
      bodyPivot,
      frontWheels,
      allWheelPivots,
      allWheelMeshes,
      headlights,
      x: vx,
      z: vz,
      yaw: vyaw,
      speed: 0,
      steerAngle: 0,
    };
  };

  const playerVan = buildPlayerBlackVan(-124, 72, Math.PI * 0.45);

  // =========================================================================
  // TRAFFIC & PARKED VEHICLES (Realistic Multi-Part Sedans & Police Cruisers)
  // =========================================================================
  let plateSeq = 101;
  const buildCarMesh = (colorHex: number, isPolice = false) => {
    const car = new THREE.Group();

    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 4.9), carContactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.03, 0);
    car.add(contactShadow);

    const bodyPivot = new THREE.Group();
    car.add(bodyPivot);

    const paint = new THREE.MeshPhysicalMaterial({
      color: isPolice ? 0x0f1e3d : colorHex,
      roughness: 0.18,
      metalness: 0.56,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
    });
    const whitePatrolMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      roughness: 0.2,
      metalness: 0.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    const bumperDarkMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.65, metalness: 0.2 });

    // Sculpted Lower Chassis, Rocker Skirts, Hood & Trunk Deck
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.66, 4.18), paint);
    lowerHull.position.set(0, 0.64, 0);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;

    const frontHood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.22, 1.32), paint);
    frontHood.position.set(0, 0.96, 1.34);
    frontHood.rotation.x = 0.07;

    const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.2, 0.95), paint);
    rearDeck.position.set(0, 0.98, -1.56);

    // Police two-tone white side doors & roof
    if (isPolice) {
      const doorPanels = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.58, 1.72), whitePatrolMat);
      doorPanels.position.set(0, 0.66, -0.08);
      bodyPivot.add(doorPanels);
    }

    // Cabin Roof + Greenhouse Glass + Angled Front/Rear Windshields + Pillars
    const cabinRoof = new THREE.Mesh(
      new THREE.BoxGeometry(1.66, 0.14, 1.56),
      isPolice ? whitePatrolMat : paint,
    );
    cabinRoof.position.set(0, 1.58, -0.22);
    cabinRoof.castShadow = true;

    const cabinCoreGlass = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.52, 1.62), carGlassMat);
    cabinCoreGlass.position.set(0, 1.28, -0.22);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.6, 0.1), carGlassMat);
    windshield.position.set(0, 1.28, 0.72);
    windshield.rotation.x = -0.68;

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.58, 0.1), carGlassMat);
    rearGlass.position.set(0, 1.29, -1.16);
    rearGlass.rotation.x = 0.68;

    // A/B/C Pillars & Side Mirrors & Door Handles
    [-0.86, 0.86].forEach((sx) => {
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.14), darkTrimMat);
      bPillar.position.set(sx, 1.29, -0.22);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.14), bumperDarkMat);
      mirror.position.set(sx * 1.18, 1.06, 0.55);
      const handleF = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.18), carChromeMat);
      handleF.position.set(sx * 1.18, 0.86, 0.16);
      const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.18), carChromeMat);
      handleR.position.set(sx * 1.18, 0.86, -0.66);
      const flareF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.82), bumperDarkMat);
      flareF.position.set(sx * 1.16, 0.5, 1.3);
      const flareR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.82), bumperDarkMat);
      flareR.position.set(sx * 1.16, 0.5, -1.3);
      bodyPivot.add(bPillar, mirror, handleF, handleR, flareF, flareR);
    });

    // Bumpers, Front Grille, Exhaust Tips & License Plates
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.26, 0.24), bumperDarkMat);
    frontBumper.position.set(0, 0.36, 2.06);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.26, 0.24), bumperDarkMat);
    rearBumper.position.set(0, 0.36, -2.06);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.26, 0.08), darkTrimMat);
    grille.position.set(0, 0.68, 2.11);
    const grilleTrim = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.05, 0.1), carChromeMat);
    grilleTrim.position.set(0, 0.8, 2.11);

    const plateTex = createLicensePlateTexture(`OB ${plateSeq++}`, anisotropy);
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 });
    const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.04), plateMat);
    fPlate.position.set(0, 0.38, 2.19);
    const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.04), plateMat);
    rPlate.position.set(0, 0.62, -2.12);
    rPlate.rotation.y = Math.PI;

    [-0.58, 0.58].forEach((ex) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8), carChromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, 0.26, -2.16);
      bodyPivot.add(pipe);
    });

    // Headlights, Indicators & Taillights
    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.72,
      roughness: 0.12,
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    [-0.7, 0.7].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.09), headLightMat);
      hl.position.set(lx, 0.72, 2.11);
      const ind = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.09), amberLampMat);
      ind.position.set(lx + (lx < 0 ? -0.2 : 0.2), 0.72, 2.09);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.09), tailLightMat);
      tl.position.set(lx, 0.78, -2.11);
      bodyPivot.add(hl, ind, tl);
    });

    if (isPolice) {
      // Bullbar push bumper + Detailed Lightbar + Roof Antenna
      const bullbar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.44, 0.16), darkTrimMat);
      bullbar.position.set(0, 0.56, 2.22);
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.07, 0.28), carChromeMat);
      barBase.position.set(0, 1.68, -0.18);
      const barRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.14, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.92 }),
      );
      barRed.position.set(-0.34, 1.77, -0.18);
      const barBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.14, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.92 }),
      );
      barBlue.position.set(0.34, 1.77, -0.18);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.65, 6), darkTrimMat);
      antenna.position.set(-0.5, 1.32, -1.65);
      bodyPivot.add(bullbar, barBase, barRed, barBlue, antenna);
    }

    const wheels: THREE.Mesh[] = [];
    const wheelGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.28, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.295, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const brakeGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.305, 10);
    brakeGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.32, 8);
    hubGeo.rotateZ(Math.PI / 2);
    [
      [-0.98, 1.3],
      [0.98, 1.3],
      [-0.98, -1.3],
      [0.98, -1.3],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, carRubberMat);
      w.position.set(wx, 0.37, wz);
      w.castShadow = true;
      w.add(
        new THREE.Mesh(rimGeo, carAlloyMat),
        new THREE.Mesh(brakeGeo, carBrakeMat),
        new THREE.Mesh(hubGeo, carChromeMat),
      );
      car.add(w);
      wheels.push(w);
    });

    bodyPivot.add(
      lowerHull,
      frontHood,
      rearDeck,
      cabinRoof,
      cabinCoreGlass,
      windshield,
      rearGlass,
      frontBumper,
      rearBumper,
      grille,
      grilleTrim,
      fPlate,
      rPlate,
    );
    return { car, bodyPivot, wheels };
  };

  let parkedIdx = 0;
  const addParkedCar = (
    cx: number,
    cz: number,
    rotY: number,
    colorHex: number,
    isPolice = false,
  ) => {
    const { car, bodyPivot } = buildCarMesh(colorHex, isPolice);
    car.position.set(cx, 0, cz);
    car.rotation.y = rotY;
    surfaceGroup.add(car);
    parkedCars.push({
      id: `parked-${parkedIdx++}`,
      mesh: car,
      bodyPivot,
      x: cx,
      z: cz,
      yaw: rotY,
      vx: 0,
      vz: 0,
      angVelY: 0,
      pitch: 0,
      pitchVel: 0,
      roll: 0,
      rollVel: 0,
      isPolice,
    });
  };
  // Two Police Cruisers parked beside Oakbridge Polizei-Station
  addParkedCar(-18.5, -17.0, 0.04, 0x0f1e3d, true);
  addParkedCar(-18.5, -10.5, -0.04, 0x0f1e3d, true);
  // Parked cars near Motel, West-Tankstelle, Süd-Tankstelle, Fisch Laden & Werkstatt (realistic metallic automotive finishes)
  addParkedCar(2.0, -104.5, 0.08, 0x8f1d24);
  addParkedCar(22.0, -104.5, -0.1, 0x1e3a6e);
  addParkedCar(-65.5, 10.4, 0.12, 0x1d4d35);
  addParkedCar(-35.2, 86.0, Math.PI / 2, 0xb47b1e);
  addParkedCar(92.0, -39.0, 0.05, 0xd8dee6);
  addParkedCar(111.0, 11.0, Math.PI / 2, 0x475569);

  const addTrafficCar = (
    id: string,
    colorHex: number,
    colorCss: string,
    waypoints: THREE.Vector2[],
    startIdx: number,
    speed: number,
    isPolice = false,
  ) => {
    const { car, bodyPivot, wheels } = buildCarMesh(colorHex, isPolice);
    const start = waypoints[startIdx];
    const next = waypoints[(startIdx + 1) % waypoints.length];
    const startYaw = Math.atan2(next.x - start.x, next.y - start.y);
    car.position.set(start.x, 0, start.y);
    car.rotation.y = startYaw;
    surfaceGroup.add(car);
    trafficCars.push({
      id,
      mesh: car,
      bodyPivot,
      wheels,
      waypoints,
      currentIdx: (startIdx + 1) % waypoints.length,
      x: start.x,
      z: start.y,
      yaw: startYaw,
      vx: Math.sin(startYaw) * speed,
      vz: Math.cos(startYaw) * speed,
      angVelY: 0,
      pitch: 0,
      pitchVel: 0,
      roll: 0,
      rollVel: 0,
      stunTimer: 0,
      baseSpeed: speed,
      currentSpeed: speed,
      colorHex: colorCss,
      honkCooldown: 0,
      waitTimer: 0,
      bypassTimer: 0,
    });
  };

  // Strict Clockwise Road & Bridge Loops (clearing roundabouts (-56,24) and (84,82))
  // Loop 1: North Ring -> East Riverfront -> Central North Blvd -> West Blvd
  const northLoop = [
    new THREE.Vector2(-54, -94),
    new THREE.Vector2(44, -94),
    new THREE.Vector2(44, -30),
    new THREE.Vector2(-54, -30),
  ];
  addTrafficCar('car-1', 0xb45309, '#d97706', northLoop, 0, 5.4);
  addTrafficCar('car-2', 0x334155, '#64748b', northLoop, 2, 5.2);

  // Loop 2: Stadtmitte Plaza Circuit around Polizei, Rathaus, Café 1 & Boutique
  const centerLoop = [
    new THREE.Vector2(-24, -26),
    new THREE.Vector2(30, -26),
    new THREE.Vector2(30, 22),
    new THREE.Vector2(-24, 22),
  ];
  addTrafficCar('car-3', 0x0f1e3d, '#3b82f6', centerLoop, 0, 5.1, true);
  addTrafficCar('car-4', 0x6b7280, '#9ca3af', centerLoop, 2, 5.0);

  // Loop 3: East Bridges -> Werkstatt & Fisch Laden Circuit
  const eastBridgeLoop = [
    new THREE.Vector2(48, -26),
    new THREE.Vector2(82, -26),
    new THREE.Vector2(82, 22),
    new THREE.Vector2(48, 22),
  ];
  addTrafficCar('car-5', 0x16533e, '#10b981', eastBridgeLoop, 0, 5.5);
  addTrafficCar('car-6', 0x7f1d1d, '#ef4444', eastBridgeLoop, 2, 5.3);

  // Loop 4: Southern Peninsula Loop across West-South & Center-South Bridges
  const southPeninsulaLoop = [
    new THREE.Vector2(-54, 40),
    new THREE.Vector2(4.2, 40),
    new THREE.Vector2(4.2, 74),
    new THREE.Vector2(32, 74),
    new THREE.Vector2(32, 94),
    new THREE.Vector2(-54, 94),
  ];
  addTrafficCar('car-7', 0xc29327, '#eab308', southPeninsulaLoop, 0, 5.4);

  // Loop 5: Süd-Halbinsel <-> Osthafen Connecting Road Circuit (clearing roundabout (84, 82))
  const southHarborConnectorLoop = [
    new THREE.Vector2(34, 74),
    new THREE.Vector2(34, 80),
    new THREE.Vector2(76, 80),
    new THREE.Vector2(82, 75),
    new THREE.Vector2(82, 26),
    new THREE.Vector2(48, 26),
    new THREE.Vector2(48, 38),
    new THREE.Vector2(4.2, 38),
    new THREE.Vector2(4.2, 74),
  ];
  addTrafficCar('car-8', 0x1e3a5f, '#38bdf8', southHarborConnectorLoop, 1, 5.3);

  // Realistic Cobra-Head Streetlamps (Instanced Pole + Bracket Arm + Luminaire + Glowing Diffuser)
  const lampCoords: [number, number][] = [
    [-21, -33], [27, -33], [-21, 19], [27, 19],
    [-61, -33], [-61, 18], [-61, 76], [28, 91],
    [-28, 91], [79, -33], [79, 19], [79, 58],
    [-12, -91], [36, -91],
  ];
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 4.7, 10);
  poleGeo.translate(0, 2.35, 0);
  const armGeo = new THREE.BoxGeometry(0.85, 0.09, 0.1);
  armGeo.translate(0.38, 4.65, 0);
  const headGeo = new THREE.BoxGeometry(0.55, 0.12, 0.24);
  headGeo.translate(0.82, 4.64, 0);
  const bulbGeo = new THREE.BoxGeometry(0.42, 0.06, 0.18);
  bulbGeo.translate(0.82, 4.57, 0);
  const dummy = new THREE.Object3D();
  const poleInst = new THREE.InstancedMesh(poleGeo, darkTrimMat, lampCoords.length);
  const armInst = new THREE.InstancedMesh(armGeo, darkTrimMat, lampCoords.length);
  const headInst = new THREE.InstancedMesh(headGeo, darkTrimMat, lampCoords.length);
  const bulbInst = new THREE.InstancedMesh(
    bulbGeo,
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde047,
      emissiveIntensity: 0.78,
    }),
    lampCoords.length,
  );
  lampCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 0, lz);
    dummy.rotation.set(0, lx < 0 ? 0 : Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);
    armInst.setMatrixAt(i, dummy.matrix);
    headInst.setMatrixAt(i, dummy.matrix);
    bulbInst.setMatrixAt(i, dummy.matrix);
    exclusionCircles.push({ x: lx, z: lz, radius: 1.8 });
  });
  poleInst.instanceMatrix.needsUpdate = true;
  armInst.instanceMatrix.needsUpdate = true;
  headInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  headInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  surfaceGroup.add(poleInst, armInst, headInst, bulbInst);

  // =========================================================================
  // SURFACE SEWER ENTRANCES (3 Flush Street Manholes directly on Asphalt Roads)
  // =========================================================================
  SEWER_ENTRANCES.forEach((se) => {
    const g = new THREE.Group();
    g.position.set(se.x, 0.085, se.z);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.25, 0.05, 18),
      darkTrimMat,
    );
    const grate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 0.96, 0.06, 18),
      new THREE.MeshStandardMaterial({
        color: 0x365314,
        roughness: 0.45,
        metalness: 0.65,
        emissive: 0x65a30d,
        emissiveIntensity: 0.45,
      }),
    );

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({
        color: 0x84cc16,
        emissive: 0x84cc16,
        emissiveIntensity: 0.8,
      }),
    );
    beacon.position.y = 1.45;
    sewerBeacons.push(beacon);

    g.add(rim, grate, beacon);
    surfaceGroup.add(g);

    staticInteractables.push({
      id: se.id,
      type: 'sewer_enter',
      title: se.label,
      subtitle: se.sublabel,
      district: se.district,
      x: se.x,
      y: 0,
      z: se.z,
      radius: 3.1,
      targetSpawn: se.targetSpawn,
    });
  });

  // =========================================================================
  // POLICE PATROLS ON FOOT
  // =========================================================================
  const patrolRoutes: THREE.Vector2[][] = [
    [
      new THREE.Vector2(-21, -22),
      new THREE.Vector2(26, -22),
      new THREE.Vector2(26, -2),
      new THREE.Vector2(-21, -2),
    ],
    [
      new THREE.Vector2(-61, -33),
      new THREE.Vector2(-61, 19),
      new THREE.Vector2(-97, 19),
      new THREE.Vector2(-97, -33),
    ],
    [
      new THREE.Vector2(79, -22),
      new THREE.Vector2(89, -22),
      new THREE.Vector2(89, 19),
      new THREE.Vector2(79, 19),
    ],
  ];

  patrolRoutes.forEach((waypoints, idx) => {
    const rig = buildNPC(
      {
        skinHex: '#f0c8a8',
        shirtHex: '#1e3a8a',
        pantsHex: '#172554',
        isPolice: true,
        hasStache: idx === 0,
      },
      anisotropy,
    );
    const start = waypoints[0];
    rig.root.position.set(start.x, 0, start.y);
    surfaceGroup.add(rig.root);

    for (let wi = 0; wi < waypoints.length; wi++) {
      const a = waypoints[wi];
      const b = waypoints[(wi + 1) % waypoints.length];
      exclusionSegments.push({ x1: a.x, z1: a.y, x2: b.x, z2: b.y, halfWidth: 1.7 });
    }

    patrols.push({
      id: `cop-${idx}`,
      name: `Polizist ${idx + 1}`,
      rig,
      waypoints,
      currentIdx: 1,
      ...createRagdollState(start.x, start.y, 0),
      speed: 2.8,
      state: 'walking',
      hits: 0,
      hitFlash: 0,
      respawnTimer: 0,
      vanImpactCooldown: 0,
      organs: generateNpcOrgans(),
    });
  });

  // =========================================================================
  // STREET & GAS STATION CUSTOMER PEDESTRIAN NPCs (Walking in & out of shops!)
  // =========================================================================
  const pedDefs: {
    name: string;
    shirt: string;
    pants: string;
    skin: string;
    hair?: string;
    hat?: string;
    waypoints: [number, number][];
    pauseAtWaypoints?: number[];
  }[] = [
    {
      name: 'Passant Lukas',
      shirt: '#0284c7',
      pants: '#1e293b',
      skin: '#f1c7a4',
      hair: '#451a03',
      waypoints: [[-21, 2], [26, 2], [26, 19], [-21, 19]],
    },
    {
      name: 'Passantin Mia',
      shirt: '#ec4899',
      pants: '#334155',
      skin: '#f5d0b5',
      hair: '#78350f',
      waypoints: [[-51, -67], [-31, -67], [-31, -90], [-51, -90]],
    },
    {
      name: 'Arbeiter Bernd',
      shirt: '#ea580c',
      pants: '#292524',
      skin: '#e5b899',
      hat: '#facc15',
      waypoints: [[-32, 91], [26, 91], [26, 100], [-32, 100]],
    },
    {
      name: 'Hafenarbeiter Tom',
      shirt: '#0d9488',
      pants: '#0f172a',
      skin: '#d4a373',
      hat: '#1e293b',
      waypoints: [[89, 19], [115, 19], [115, 30], [89, 30]],
    },
    {
      name: 'Nachbarin Clara',
      shirt: '#16a34a',
      pants: '#1e293b',
      skin: '#f1c7a4',
      hair: '#ca8a04',
      waypoints: [[-4, -100], [28, -100], [28, -91], [-4, -91]],
    },
    {
      name: 'Jogger Jan',
      shirt: '#facc15',
      pants: '#18181b',
      skin: '#e5b899',
      hair: '#27272a',
      waypoints: [[-21, -57], [26, -57], [26, -34], [-21, -34]],
    },
    {
      name: 'Motel-Gast Rico',
      shirt: '#9333ea',
      pants: '#1e293b',
      skin: '#c68b59',
      hat: '#991b1b',
      waypoints: [[-62, -101], [-20, -101], [-20, -91], [-62, -91]],
    },
    // West-Tankstelle Customer 1: walks from West Blvd straight into shop, browses cooler & counter, exits
    {
      name: 'Kunde Paul',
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
    // West-Tankstelle Customer 2: walks from North cross-street into West-Tankstelle interior
    {
      name: 'Kundin Lisa',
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
    // Süd-Tankstelle Customer 1: walks from Peninsula North Lane into Süd-Tankstelle interior
    {
      name: 'Kunde Marco',
      shirt: '#0284c7',
      pants: '#18181b',
      skin: '#e5b899',
      hat: '#334155',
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
    // Süd-Tankstelle Customer 2: walks inside Süd-Tankstelle to browse snacks and pay
    {
      name: 'Kundin Hannah',
      shirt: '#16a34a',
      pants: '#292524',
      skin: '#f1c7a4',
      hair: '#78350f',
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
      name: 'Passant Jonas',
      shirt: '#be123c',
      pants: '#1f2937',
      skin: '#f1c7a4',
      hair: '#18181b',
      waypoints: [[38, -22], [51, -22], [51, 18], [38, 18]],
    },
    {
      name: 'Passantin Nina',
      shirt: '#0ea5e9',
      pants: '#3f3f46',
      skin: '#e5b899',
      hair: '#92400e',
      waypoints: [[89, -46], [89, -22], [79, -22], [79, -46]],
    },
    {
      name: 'Mechaniker Kai',
      shirt: '#475569',
      pants: '#18181b',
      skin: '#d4a373',
      hat: '#ea580c',
      waypoints: [[-61, 76], [-48, 76], [-48, 91], [-61, 91]],
    },
    {
      name: 'Passant Felix',
      shirt: '#15803d',
      pants: '#292524',
      skin: '#f5d0b5',
      hair: '#713f12',
      waypoints: [[89, 44], [89, 76], [79, 76], [79, 44]],
    },
  ];

  pedDefs.forEach((pd, idx) => {
    const rig = buildNPC(
      {
        skinHex: pd.skin,
        shirtHex: pd.shirt,
        pantsHex: pd.pants,
        hairHex: pd.hair,
        hatHex: pd.hat,
        hasStache: idx % 4 === 1,
      },
      anisotropy,
    );
    const wps = pd.waypoints.map(([wx, wz]) => new THREE.Vector2(wx, wz));
    rig.root.position.set(wps[0].x, 0, wps[0].y);
    surfaceGroup.add(rig.root);

    for (let wi = 0; wi < wps.length; wi++) {
      const a = wps[wi];
      const b = wps[(wi + 1) % wps.length];
      exclusionSegments.push({ x1: a.x, z1: a.y, x2: b.x, z2: b.y, halfWidth: 1.65 });
    }

    pedestrians.push({
      id: `ped-${idx}`,
      name: pd.name,
      rig,
      waypoints: wps,
      currentIdx: 1,
      pauseAtWaypoints: pd.pauseAtWaypoints,
      pauseTimer: 0,
      ...createRagdollState(wps[0].x, wps[0].y, 0),
      speed: 2.0 + (idx % 3) * 0.25,
      hits: 0,
      hitFlash: 0,
      state: 'walking',
      respawnTimer: 0,
      vanImpactCooldown: 0,
      organs: generateNpcOrgans(),
    });
  });

  // =========================================================================
  // DYNAMIC SMALL WORLD OBJECTS (Cones, Trash Cans, Crates, Barrels, Hydrants)
  // =========================================================================
  createDefaultOakbridgeProps().forEach((spec, idx) => {
    const built = buildDynamicPropMesh(spec.kind);
    const gY = groundHeightAt(spec.x, spec.z, false);
    const yaw = spec.yaw ?? ((idx * 1.37) % (Math.PI * 2));
    built.mesh.position.set(spec.x, gY, spec.z);
    built.mesh.rotation.set(0, yaw, 0);
    surfaceGroup.add(built.mesh);
    dynamicProps.push({
      id: `prop-${idx}`,
      kind: spec.kind,
      mesh: built.mesh,
      x: spec.x,
      y: gY,
      z: spec.z,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      yaw,
      rotZ: 0,
      angVelX: 0,
      angVelY: 0,
      angVelZ: 0,
      radius: built.radius,
      halfHeight: built.halfHeight,
      mass: built.mass,
      restitution: built.restitution,
      sleeping: true,
      hitCooldown: 0,
    });
  });

  const goreSystem = new GoreSystem(surfaceGroup);

  // =========================================================================
  // DENSE PROCEDURAL FOREST ON ALL OPEN AREAS (Reduced by 50% twice -> 25%)
  // =========================================================================
  const interiorTrees = thinForestRandomly(
    generateDenseForest({
      minX: -145,
      maxX: 145,
      minZ: -135,
      maxZ: 136,
      spacing: 1.9,
      boxes: exclusionBoxes,
      segments: exclusionSegments,
      circles: exclusionCircles,
    }),
    0.25,
  );

  // Outer perimeter woodland ring beyond playable map boundaries
  const outerTrees = thinForestRandomly(
    generateDenseForest({
      minX: -182,
      maxX: 182,
      minZ: -172,
      maxZ: 172,
      spacing: 2.0,
      boxes: [
        ...exclusionBoxes,
        { minX: -145.5, maxX: 145.5, minZ: -135.5, maxZ: 136.5 },
      ],
      segments: exclusionSegments,
      circles: exclusionCircles,
    }),
    0.25,
  );

  const allForestTrees = [...interiorTrees, ...outerTrees];
  const treeHash = new TreeSpatialHash(interiorTrees);

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.34, 2.6, 7);
  trunkGeo.translate(0, 1.3, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#4a321e', anisotropy, 1, 2),
    roughness: 0.94,
  });
  const lowerCrownGeo = new THREE.ConeGeometry(1.32, 2.35, 8);
  lowerCrownGeo.translate(0, 2.95, 0);
  const upperCrownGeo = new THREE.ConeGeometry(0.95, 2.3, 8);
  upperCrownGeo.translate(0, 4.35, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

  const trunkInstances = new THREE.InstancedMesh(trunkGeo, trunkMat, allForestTrees.length);
  const lowerCrownInstances = new THREE.InstancedMesh(lowerCrownGeo, crownMat, allForestTrees.length);
  const upperCrownInstances = new THREE.InstancedMesh(upperCrownGeo, crownMat, allForestTrees.length);
  lowerCrownInstances.castShadow = false;
  upperCrownInstances.castShadow = false;

  const cColor = new THREE.Color();
  for (let idx = 0; idx < allForestTrees.length; idx++) {
    const t = allForestTrees[idx];
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, t.yaw, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunkInstances.setMatrixAt(idx, dummy.matrix);
    lowerCrownInstances.setMatrixAt(idx, dummy.matrix);
    upperCrownInstances.setMatrixAt(idx, dummy.matrix);
    cColor.setHSL(0.27 + (t.tintIdx % 5) * 0.015, 0.38, 0.21 + (t.tintIdx % 4) * 0.032);
    lowerCrownInstances.setColorAt(idx, cColor);
    cColor.setHSL(0.27 + (t.tintIdx % 5) * 0.015, 0.4, 0.25 + (t.tintIdx % 4) * 0.034);
    upperCrownInstances.setColorAt(idx, cColor);
  }
  trunkInstances.instanceMatrix.needsUpdate = true;
  lowerCrownInstances.instanceMatrix.needsUpdate = true;
  upperCrownInstances.instanceMatrix.needsUpdate = true;
  if (lowerCrownInstances.instanceColor) lowerCrownInstances.instanceColor.needsUpdate = true;
  if (upperCrownInstances.instanceColor) upperCrownInstances.instanceColor.needsUpdate = true;
  trunkInstances.computeBoundingSphere();
  lowerCrownInstances.computeBoundingSphere();
  upperCrownInstances.computeBoundingSphere();
  surfaceGroup.add(trunkInstances, lowerCrownInstances, upperCrownInstances);

  // =========================================================================
  // UNDERGROUND KANALISATION & SCHWARZMARKT-HALLE (y = -14)
  // =========================================================================
  const UY = -14;
  const sewerWallMat = new THREE.MeshStandardMaterial({ map: sewerBrickTex, roughness: 0.88 });
  const sewerFloorMat = new THREE.MeshStandardMaterial({ color: 0x333a37, roughness: 0.9 });
  const sewerWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x3f6212,
    emissive: 0x1a2e05,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.1,
    clearcoat: 0.8,
  });
  const rustPipeMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    roughness: 0.6,
    metalness: 0.55,
  });

  const tunnelWalkL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 36), sewerFloorMat);
  tunnelWalkL.position.set(-2.9, UY - 0.2, -32);
  const tunnelWalkR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 36), sewerFloorMat);
  tunnelWalkR.position.set(2.9, UY - 0.2, -32);

  const grateMat = new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.8, roughness: 0.35 });
  [-18, -46].forEach((gz) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 3.2), grateMat);
    cross.position.set(0, UY - 0.08, gz);
    undergroundGroup.add(cross);
  });

  const sewerStream = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 36), sewerWaterMat);
  sewerStream.rotation.x = -Math.PI / 2;
  sewerStream.position.set(0, UY - 0.25, -32);

  const alcoveFloor = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 6), sewerFloorMat);
  alcoveFloor.position.set(-8.2, UY - 0.2, -34);
  const alcoveCeil = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 6), sewerWallMat);
  alcoveCeil.position.set(-8.2, UY + 4.4, -34);
  const alcoveBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.6, 6.4), sewerWallMat);
  alcoveBack.position.set(-12.3, UY + 2.1, -34);
  const alcoveN = new THREE.Mesh(new THREE.BoxGeometry(8, 4.6, 0.6), sewerWallMat);
  alcoveN.position.set(-8.2, UY + 2.1, -37.2);
  const alcoveS = new THREE.Mesh(new THREE.BoxGeometry(8, 4.6, 0.6), sewerWallMat);
  alcoveS.position.set(-8.2, UY + 2.1, -30.8);
  undergroundGroup.add(alcoveFloor, alcoveCeil, alcoveBack, alcoveN, alcoveS);

  const tunnelCeil = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.5, 36), sewerWallMat);
  tunnelCeil.position.set(0, UY + 4.5, -32);
  const tunnelWallR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.8, 36), sewerWallMat);
  tunnelWallR.position.set(4.8, UY + 2.1, -32);
  const tunnelWallL1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.8, 17), sewerWallMat);
  tunnelWallL1.position.set(-4.8, UY + 2.1, -22.5);
  const tunnelWallL2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.8, 13), sewerWallMat);
  tunnelWallL2.position.set(-4.8, UY + 2.1, -43.5);
  const tunnelEndS = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.8, 0.6), sewerWallMat);
  tunnelEndS.position.set(0, UY + 2.1, -14);

  [-4.1, 4.1].forEach((px) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 35, 10), rustPipeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(px, UY + 3.2, -32);
    undergroundGroup.add(pipe);
  });

  undergroundGroup.add(
    tunnelWalkL,
    tunnelWalkR,
    sewerStream,
    tunnelCeil,
    tunnelWallR,
    tunnelWallL1,
    tunnelWallL2,
    tunnelEndS,
  );

  // Schwarzmarkt Hall
  const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(26, 0.4, 24), sewerFloorMat);
  hallFloor.position.set(0, UY - 0.2, -62);
  const hallCeil = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.5, 24.6), sewerWallMat);
  hallCeil.position.set(0, UY + 6.4, -62);
  const hallBackN = new THREE.Mesh(new THREE.BoxGeometry(26.6, 6.8, 0.6), sewerWallMat);
  hallBackN.position.set(0, UY + 3.1, -74.2);
  const hallWallW = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.8, 24.6), sewerWallMat);
  hallWallW.position.set(-13.2, UY + 3.1, -62);
  const hallWallE_N = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.8, 6.4), sewerWallMat);
  hallWallE_N.position.set(13.2, UY + 3.1, -71);
  const hallWallE_S = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.8, 6.4), sewerWallMat);
  hallWallE_S.position.set(13.2, UY + 3.1, -53);
  const hallWallE_Arch = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.0, 12.2), sewerWallMat);
  hallWallE_Arch.position.set(13.2, UY + 5.5, -62);

  // --- UNDERGROUND ORGAN STORAGE & VAN GARAGE BAY (x: 13..27, z: -74..-50) ---
  const bayFloor = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.4, 24.4), sewerFloorMat);
  bayFloor.position.set(20.2, UY - 0.2, -62);
  const bayCeil = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.5, 24.4), sewerWallMat);
  bayCeil.position.set(20.2, UY + 6.4, -62);
  const bayWallN = new THREE.Mesh(new THREE.BoxGeometry(14.4, 6.8, 0.6), sewerWallMat);
  bayWallN.position.set(20.2, UY + 3.1, -74.2);
  const bayWallS = new THREE.Mesh(new THREE.BoxGeometry(14.4, 6.8, 0.6), sewerWallMat);
  bayWallS.position.set(20.2, UY + 3.1, -50.0);
  const bayWallE = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.8, 24.6), sewerWallMat);
  bayWallE.position.set(27.2, UY + 3.1, -62);

  // Glowing Cargo Lift Gate back up to Hafenviertel (East wall of bay)
  const liftGateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.4, 6.8), darkTrimMat);
  liftGateFrame.position.set(26.75, UY + 2.2, -62);
  const liftGateStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.06, 6.2),
    new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  );
  liftGateStrip.position.set(25.2, UY + 0.04, -62);
  const liftSignTex = createSignTexture(
    'AUSFAHRT HAFEN',
    '#052e16',
    '#bef264',
    '#22c55e',
    anisotropy,
  );
  const liftSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 1.0, 5.2),
    new THREE.MeshStandardMaterial({
      map: liftSignTex,
      emissive: 0x14532d,
      emissiveIntensity: 0.6,
    }),
  );
  liftSign.position.set(26.5, UY + 5.0, -62);
  liftSign.rotation.y = -Math.PI / 2;

  // Organ Cryo-Storage Freezers & Glowing Blue Organ Tanks along North wall of Bay
  const cryoMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.7 });
  const cryoGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });
  for (let fx = 15.2; fx <= 24.2; fx += 3.0) {
    const freezer = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.3, 1.3), cryoMat);
    freezer.position.set(fx, UY + 1.15, -72.6);
    const windowPanel = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 0.08), cryoGlassMat);
    windowPanel.position.set(fx, UY + 1.45, -71.92);
    undergroundGroup.add(freezer, windowPanel);
  }
  const organStorageSignTex = createSignTexture(
    'ORGAN-KÜHLLAGER',
    '#0c4a6e',
    '#e0f2fe',
    '#38bdf8',
    anisotropy,
  );
  const organStorageSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.95, 0.2),
    new THREE.MeshStandardMaterial({
      map: organStorageSignTex,
      emissive: 0x0369a1,
      emissiveIntensity: 0.55,
    }),
  );
  organStorageSign.position.set(19.7, UY + 3.4, -73.7);
  undergroundGroup.add(organStorageSign);

  const hallWallSL = new THREE.Mesh(new THREE.BoxGeometry(9, 6.8, 0.6), sewerWallMat);
  hallWallSL.position.set(-8.8, UY + 3.1, -50);
  const hallWallSR = new THREE.Mesh(new THREE.BoxGeometry(9, 6.8, 0.6), sewerWallMat);
  hallWallSR.position.set(8.8, UY + 3.1, -50);
  const hallArchTop = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.2, 0.6), sewerWallMat);
  hallArchTop.position.set(0, UY + 5.4, -50);

  undergroundGroup.add(
    hallFloor,
    hallCeil,
    hallBackN,
    hallWallW,
    hallWallE_N,
    hallWallE_S,
    hallWallE_Arch,
    bayFloor,
    bayCeil,
    bayWallN,
    bayWallS,
    bayWallE,
    liftGateFrame,
    liftGateStrip,
    liftSign,
    hallWallSL,
    hallWallSR,
    hallArchTop,
  );

  const sewerPointCoords: [number, number, number, number][] = [
    [0, UY + 3.8, -20, 0xfbbf24],
    [0, UY + 3.8, -34, 0x84cc16],
    [0, UY + 3.8, -47, 0xfbbf24],
    [-6, UY + 5.2, -59, 0xf59e0b],
    [6, UY + 5.2, -59, 0xf59e0b],
    [0, UY + 5.2, -68, 0x10b981],
    [20, UY + 5.2, -62, 0x38bdf8],
  ];
  sewerPointCoords.forEach(([lx, ly, lz, col]) => {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color: col }),
    );
    bulb.position.set(lx, ly, lz);
    const pLight = new THREE.PointLight(col, 18, 22, 1.5);
    pLight.position.set(lx, ly - 0.3, lz);
    undergroundGroup.add(bulb, pLight);
  });

  const bmSignTex = createSignTexture(
    'SCHWARZMARKT',
    '#052e16',
    '#bef264',
    '#22c55e',
    anisotropy,
  );
  const bmSign = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 1.4, 0.25),
    new THREE.MeshStandardMaterial({
      map: bmSignTex,
      emissive: 0x14532d,
      emissiveIntensity: 0.65,
    }),
  );
  bmSign.position.set(0, UY + 4.8, -73.6);
  undergroundGroup.add(bmSign);

  // --- STALL 1 (LEFT): DR. KROLL · ORGAN-ANKAUF ---
  const organSignTex = createSignTexture(
    'ORGAN-ANKAUF',
    '#052e16',
    '#bef264',
    '#22c55e',
    anisotropy,
  );
  const organSign = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.0, 0.22),
    new THREE.MeshStandardMaterial({
      map: organSignTex,
      emissive: 0x14532d,
      emissiveIntensity: 0.55,
    }),
  );
  organSign.position.set(-5.6, UY + 3.2, -73.4);
  undergroundGroup.add(organSign);

  const organCounter = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.15, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.35 }),
  );
  organCounter.position.set(-5.6, UY + 0.57, -67.5);
  undergroundGroup.add(organCounter);
  addUndergroundCollider(-8.3, -2.9, -68.3, -66.7);

  // Surgical cooler box on Organ Buyer counter
  const coolerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.5, 0.62),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
  );
  coolerBox.position.set(-6.8, UY + 1.4, -67.5);
  const coolerLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.1, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 }),
  );
  coolerLid.position.set(-6.8, UY + 1.66, -67.5);
  const cashCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.22, 0.58),
    new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.5, roughness: 0.3 }),
  );
  cashCase.position.set(-4.3, UY + 1.26, -67.5);
  undergroundGroup.add(coolerBox, coolerLid, cashCase);

  const organBuyerRig = buildNPC(
    {
      skinHex: '#e5b899',
      shirtHex: '#ecfdf5',
      pantsHex: '#18181b',
      hasGlasses: true,
      hasStache: true,
    },
    anisotropy,
  );
  organBuyerRig.root.position.set(-5.6, UY, -69.6);
  undergroundGroup.add(organBuyerRig.root);

  staticInteractables.push({
    id: 'organ-buyer',
    type: 'organ_buyer',
    title: 'Dr. Kroll · Organ-Ankauf',
    subtitle: 'Organe gegen Bargeld verkaufen',
    district: 'kanalisation',
    x: -5.6,
    y: UY,
    z: -65.8,
    radius: 3.4,
  });

  // --- STALL 2 (RIGHT): VIKTOR · WAFFENHANDEL ---
  const weaponSignTex = createSignTexture(
    'WAFFENHANDEL',
    '#450a0a',
    '#fecaca',
    '#ef4444',
    anisotropy,
  );
  const weaponSign = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.0, 0.22),
    new THREE.MeshStandardMaterial({
      map: weaponSignTex,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.55,
    }),
  );
  weaponSign.position.set(5.6, UY + 3.2, -73.4);
  undergroundGroup.add(weaponSign);

  const weaponCounter = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.15, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.52, metalness: 0.42 }),
  );
  weaponCounter.position.set(5.6, UY + 0.57, -67.5);
  undergroundGroup.add(weaponCounter);
  addUndergroundCollider(2.9, 8.3, -68.3, -66.7);

  // Weapon rack & display props on Weapon Dealer counter
  const ammoCrate = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.48, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.75 }),
  );
  ammoCrate.position.set(4.3, UY + 1.38, -67.5);
  const displayBat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.035, 1.0, 10),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5 }),
  );
  displayBat.rotation.z = Math.PI / 2;
  displayBat.position.set(6.7, UY + 1.21, -67.5);
  undergroundGroup.add(ammoCrate, displayBat);

  const crateMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5, metalness: 0.35 });
  [
    [-10.5, -70, 2.2, 1.4, 2.2],
    [-9.8, -56, 2.0, 1.8, 2.0],
    [10.5, -69, 2.4, 1.6, 2.4],
    [9.8, -55, 1.8, 1.4, 1.8],
  ].forEach(([cx, cz, w, h, d]) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateMat);
    crate.position.set(cx, UY + h / 2, cz);
    undergroundGroup.add(crate);
    addUndergroundCollider(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2);
  });

  [
    [-10.8, -62],
    [10.8, -62],
  ].forEach(([bx, bz]) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.35, 12), barrelMat);
    barrel.position.set(bx, UY + 0.67, bz);
    undergroundGroup.add(barrel);
    addUndergroundCollider(bx - 0.6, bx + 0.6, bz - 0.6, bz + 0.6);
  });

  const weaponDealerRig = buildNPC(
    {
      skinHex: '#d4a373',
      shirtHex: '#18181b',
      pantsHex: '#27272a',
      hatHex: '#7f1d1d',
      hasGlasses: true,
    },
    anisotropy,
  );
  weaponDealerRig.root.position.set(5.6, UY, -69.6);
  undergroundGroup.add(weaponDealerRig.root);

  staticInteractables.push({
    id: 'weapon-dealer',
    type: 'weapon_dealer',
    title: 'Viktor · Waffenhändler',
    subtitle: 'Waffen & Ausrüstung kaufen',
    district: 'kanalisation',
    x: 5.6,
    y: UY,
    z: -65.8,
    radius: 3.4,
  });

  const buildExitLadder = (
    id: string,
    lx: number,
    lz: number,
    destLabel: string,
    spawn: { x: number; y: number; z: number; yaw: number; underground: boolean },
  ) => {
    const ladder = new THREE.Group();
    ladder.position.set(lx, UY, lz);
    const railGeo = new THREE.BoxGeometry(0.12, 4.2, 0.12);
    const lRail = new THREE.Mesh(railGeo, grateMat);
    lRail.position.set(-0.4, 2.1, 0);
    const rRail = new THREE.Mesh(railGeo, grateMat);
    rRail.position.set(0.4, 2.1, 0);
    ladder.add(lRail, rRail);
    for (let r = 0.5; r <= 3.8; r += 0.55) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.08), grateMat);
      rung.position.set(0, r, 0);
      ladder.add(rung);
    }
    const signTex = createSignTexture(destLabel, '#18181b', '#fef08a', '#84cc16', anisotropy);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.55, 0.1),
      new THREE.MeshBasicMaterial({ map: signTex }),
    );
    sign.position.set(0, 3.3, 0.15);
    ladder.add(sign);
    undergroundGroup.add(ladder);

    staticInteractables.push({
      id,
      type: 'sewer_exit',
      title: `Ausgang: ${destLabel}`,
      subtitle: 'Leiter nach oben klettern',
      district: 'kanalisation',
      x: lx,
      y: UY,
      z: lz,
      radius: 2.5,
      targetSpawn: spawn,
    });
  };

  buildExitLadder('exit-markt', -2.8, -14.8, 'STADTMITTE', {
    x: -14,
    y: 0,
    z: -25.5,
    yaw: 0,
    underground: false,
  });
  buildExitLadder('exit-hafen', 2.8, -14.8, 'OSTHAFEN', {
    x: 84,
    y: 0,
    z: 26.5,
    yaw: Math.PI,
    underground: false,
  });
  buildExitLadder('exit-rustmill', -3.9, -22.5, 'SÜD-HALBINSEL', {
    x: -36,
    y: 0,
    z: 93.5,
    yaw: Math.PI,
    underground: false,
  });

  staticInteractables.push({
    id: 'exit-harbor-warehouse',
    type: 'sewer_exit',
    title: 'Ausgang: Offener Container (Hafen)',
    subtitle: 'Mit dem Auto-Fahrstuhl hoch zum Hafen-Container',
    district: 'kanalisation',
    x: 24.8,
    y: UY,
    z: -62,
    radius: 3.0,
    targetSpawn: { x: 94.5, y: 0, z: 54, yaw: -Math.PI / 2, underground: false },
  });

  addUndergroundCollider(-10, 10, -14.5, -13);
  addUndergroundCollider(4.4, 15, -50, -14);
  addUndergroundCollider(-15, -4.4, -31, -14);
  addUndergroundCollider(-15, -4.4, -50, -37);
  addUndergroundCollider(-15, -11.9, -38, -30);
  addUndergroundCollider(-13, -4.2, -31.2, -30.5);
  addUndergroundCollider(-13, -4.2, -37.5, -36.8);
  addUndergroundCollider(-15, -12.8, -75, -49);
  // Open archway between main hall and Van Garage Bay (z: -68..-56)
  addUndergroundCollider(12.8, 13.6, -75, -68);
  addUndergroundCollider(12.8, 13.6, -56, -49);
  // East Organ Storage & Van Garage Bay walls & cryo-freezers
  addUndergroundCollider(26.8, 28.5, -75, -49);
  addUndergroundCollider(13.0, 27.5, -74.5, -71.7);
  addUndergroundCollider(13.0, 27.5, -50.6, -49.4);
  addUndergroundCollider(-15, 27.5, -75.5, -73.8);
  addUndergroundCollider(-15, -4.3, -50.6, -49.5);
  addUndergroundCollider(4.3, 15, -50.6, -49.5);

  undergroundGroup.visible = false;

  // =========================================================================
  // BLACK VAN REAR INTERIOR (First-Person Narrow Room at y = -32)
  // =========================================================================
  const VY = -32;
  const vanSteelWallMat = new THREE.MeshStandardMaterial({
    color: 0x3f434a,
    roughness: 0.58,
    metalness: 0.45,
  });
  const vanFloorMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.78,
    metalness: 0.25,
  });
  const pegboardMat = new THREE.MeshStandardMaterial({
    color: 0x713f12,
    roughness: 0.85,
  });
  const toolSteelMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.26,
    metalness: 0.88,
  });
  const toolRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.45,
  });
  const toolYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.45,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.22,
    metalness: 0.85,
  });

  // Narrow cargo box: width 3.2m (x: -1.6..1.6), length 5.8m (z: -2.9..2.9), height 2.35m
  const vFloor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 6.0), vanFloorMat);
  vFloor.position.set(0, VY - 0.1, 0);
  const vCeil = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 6.0), vanSteelWallMat);
  vCeil.position.set(0, VY + 2.45, 0);
  const vWallL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 6.0), vanSteelWallMat);
  vWallL.position.set(-1.68, VY + 1.2, 0);
  const vWallR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 6.0), vanSteelWallMat);
  vWallR.position.set(1.68, VY + 1.2, 0);
  const vWallFront = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.5, 0.18), vanSteelWallMat);
  vWallFront.position.set(0, VY + 1.2, -2.95);
  const vRearDoors = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 2.5, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.55, metalness: 0.4 }),
  );
  vRearDoors.position.set(0, VY + 1.2, 2.95);
  // Center seam & handle bars on rear double doors
  const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.35, 0.08), darkTrimMat);
  doorSeam.position.set(0, VY + 1.2, 2.84);
  const doorHandleL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), stainlessMat);
  doorHandleL.position.set(-0.22, VY + 1.1, 2.82);
  const doorHandleR = doorHandleL.clone();
  doorHandleR.position.x = 0.22;

  // Bulkhead cab window at front
  const cabWindow = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.36, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 }),
  );
  cabWindow.position.set(0, VY + 1.94, -2.84);

  // Ribbed interior wall struts
  for (let rz = -2.2; rz <= 2.2; rz += 1.1) {
    [-1.57, 1.57].forEach((rx) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.35, 0.12), darkTrimMat);
      rib.position.set(rx, VY + 1.2, rz);
      vanInteriorGroup.add(rib);
    });
  }

  // Overhead LED light strips + point lights
  const ledStrip1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.06, 2.8),
    new THREE.MeshBasicMaterial({ color: 0xf0fdf4 }),
  );
  ledStrip1.position.set(0, VY + 2.32, -0.35);
  const vanLight1 = new THREE.PointLight(0xe0f2fe, 14, 9, 1.4);
  vanLight1.position.set(0, VY + 2.15, -0.4);
  const vanLight2 = new THREE.PointLight(0xfef3c7, 9, 7, 1.4);
  vanLight2.position.set(0, VY + 2.05, 1.8);

  vanInteriorGroup.add(
    vFloor,
    vCeil,
    vWallL,
    vWallR,
    vWallFront,
    vRearDoors,
    doorSeam,
    doorHandleL,
    doorHandleR,
    cabWindow,
    ledStrip1,
    vanLight1,
    vanLight2,
  );

  // --- CENTRAL OPERATING TABLE ("Operationsliege") ---
  const opTable = new THREE.Group();
  opTable.position.set(-0.24, VY, 0.05);
  [
    [-0.38, -0.85],
    [0.38, -0.85],
    [-0.38, 0.85],
    [0.38, 0.85],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.78, 10), stainlessMat);
    leg.position.set(lx, 0.39, lz);
    opTable.add(leg);
  });
  const tableFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 2.15), stainlessMat);
  tableFrame.position.y = 0.8;
  const tablePad = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.1, 2.05),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }),
  );
  tablePad.position.y = 0.9;
  const headRest = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.12, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 }),
  );
  headRest.position.set(0, 0.96, -0.82);

  // Overhead surgical lamp arm above table
  const lampMount = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), stainlessMat);
  lampMount.position.set(0, 2.15, 0);
  const lampHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.12, 14),
    stainlessMat,
  );
  lampHead.position.set(0, 1.92, 0);
  const lampGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.04, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  lampGlow.position.set(0, 1.85, 0);
  opTable.add(tableFrame, tablePad, headRest, lampMount, lampHead, lampGlow);
  vanInteriorGroup.add(opTable);

  // Lying NPC placeholder on the operating table (shown when an NPC is placed on it)
  const tableNpcGroup = new THREE.Group();
  tableNpcGroup.position.set(-0.24, VY + 1.06, 0.05);
  const tableNpcDummy = buildNPC(
    {
      skinHex: '#f1c7a4',
      shirtHex: '#0284c7',
      pantsHex: '#1e293b',
      hairHex: '#451a03',
    },
    anisotropy,
  );
  // Rotate rig to lie flat on back along the table (-Z head to +Z feet)
  tableNpcDummy.root.rotation.x = Math.PI / 2;
  tableNpcDummy.root.position.set(0, 0.05, -0.78);
  tableNpcDummy.root.traverse((obj) => {
    obj.userData.isTableNpc = true;
  });
  tableNpcGroup.add(tableNpcDummy.root);
  tableNpcGroup.visible = false;
  vanInteriorGroup.add(tableNpcGroup);

  // Tag operating table pad as clickable too
  tablePad.userData.isTableNpc = true;
  tableFrame.userData.isTableNpc = true;

  // --- WAFFEN-WERKBANK / CRAFTING-TABLE (Front wall inside Van Rear) ---
  const craftBench = new THREE.Group();
  craftBench.position.set(0.25, VY, -2.38);

  const benchFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    roughness: 0.45,
    metalness: 0.65,
  });
  const benchOakMat = new THREE.MeshStandardMaterial({
    color: 0x9a6b3e,
    roughness: 0.72,
    metalness: 0.05,
  });
  const gunMatSurface = new THREE.MeshStandardMaterial({
    color: 0x14532d,
    roughness: 0.86,
    metalness: 0.04,
  });

  // 4 steel workbench legs + lower shelf
  [
    [-0.66, -0.26],
    [0.66, -0.26],
    [-0.66, 0.26],
    [0.66, 0.26],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.86, 0.06), benchFrameMat);
    leg.position.set(lx, 0.43, lz);
    craftBench.add(leg);
  });
  const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.04, 0.54), benchFrameMat);
  lowerShelf.position.set(0, 0.24, 0);
  const benchAmmoBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.2, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.7 }),
  );
  benchAmmoBox.position.set(0.38, 0.36, 0.02);

  // Heavy butcher-block top & tactical green gunsmithing mat
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 0.64), benchOakMat);
  benchTop.position.set(0, 0.89, 0);
  const gunsmithMat = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.016, 0.44), gunMatSurface);
  gunsmithMat.position.set(0.06, 0.938, 0.02);

  // Bench vise (Schraubstock) clamped to left side of workbench
  const viseBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.18), toolRedMat);
  viseBase.position.set(-0.56, 0.97, 0.14);
  const viseJaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.05), toolSteelMat);
  viseJaw.position.set(-0.56, 1.03, 0.18);

  // Warm amber overhead workbench lamp & sign plaque on front bulkhead
  const craftLampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.62, 8), benchFrameMat);
  craftLampPost.position.set(0.68, 1.23, -0.22);
  const craftLampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.45 }),
  );
  craftLampShade.position.set(0.58, 1.5, -0.1);
  craftLampShade.rotation.z = 0.22;
  const craftLight = new THREE.PointLight(0xfde68a, 7, 3.8, 1.5);
  craftLight.position.set(0.15, 1.42, 0.0);

  const craftBackboard = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.74, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.78 }),
  );
  craftBackboard.position.set(0, 1.29, -0.39);

  const craftSignTex = createSignTexture(
    'CRAFTING-TABLE',
    '#0f172a',
    '#fef08a',
    '#f59e0b',
    anisotropy,
  );
  const craftSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.26, 0.04),
    new THREE.MeshStandardMaterial({
      map: craftSignTex,
      emissive: 0x451a03,
      emissiveIntensity: 0.45,
    }),
  );
  craftSign.position.set(-0.08, 1.44, -0.35);

  // Live 3D Pistol + Suppressor display props resting flat on the green gunsmithing mat
  const { pistol: wbPistol, suppressor: wbSuppMounted } = buildPistolModel();
  wbPistol.scale.setScalar(1.55);
  wbPistol.rotation.set(0, 0, Math.PI / 2);
  wbPistol.position.set(0.1, 0.99, 0.04);

  const { suppressor: wbSuppLoose } = buildPistolModel();
  wbSuppLoose.scale.setScalar(1.55);
  wbSuppLoose.visible = true;
  wbSuppLoose.rotation.set(0, 0, Math.PI / 2);
  wbSuppLoose.position.set(-0.22, 0.99, -0.09);

  craftBench.add(
    lowerShelf,
    benchAmmoBox,
    benchTop,
    gunsmithMat,
    viseBase,
    viseJaw,
    craftLampPost,
    craftLampShade,
    craftLight,
    craftBackboard,
    craftSign,
    wbPistol,
    wbSuppLoose,
  );
  craftBench.traverse((obj) => {
    obj.userData.isCraftingTable = true;
  });
  vanInteriorGroup.add(craftBench);

  // --- HANDWERKER-WERKZEUGE AN DEN WÄNDEN (Pegboards + Tools) ---
  const buildToolWall = (wx: number, dir: 1 | -1) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 2.6), pegboardMat);
    board.position.set(wx, VY + 1.48, -0.2);
    vanInteriorGroup.add(board);

    const tx = wx + dir * 0.06;

    // 1. Big Wrench (Schraubenschlüssel)
    const wrenchShaft = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.06), toolSteelMat);
    wrenchShaft.position.set(tx, VY + 1.52, -1.05);
    const wrenchJaw = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 0.14), toolSteelMat);
    wrenchJaw.position.set(tx, VY + 1.74, -1.05);
    vanInteriorGroup.add(wrenchShaft, wrenchJaw);

    // 2. Hammer
    const hammerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.44, 0.05), woodDeckMat);
    hammerHandle.position.set(tx, VY + 1.48, -0.6);
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.22), toolSteelMat);
    hammerHead.position.set(tx, VY + 1.72, -0.6);
    vanInteriorGroup.add(hammerHandle, hammerHead);

    // 3. Hand Saw (Fuchsschwanz-Säge)
    const sawBlade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.56, 0.16), toolSteelMat);
    sawBlade.position.set(tx, VY + 1.44, -0.05);
    const sawGrip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.18), toolRedMat);
    sawGrip.position.set(tx, VY + 1.78, -0.05);
    vanInteriorGroup.add(sawBlade, sawGrip);

    // 4. Screwdrivers (Schraubendreher)
    [0.43, 0.63].forEach((sz, idx) => {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), toolSteelMat);
      shaft.position.set(tx, VY + 1.42, sz);
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.024, 0.14, 8),
        idx === 0 ? toolYellowMat : toolRedMat,
      );
      grip.position.set(tx, VY + 1.62, sz);
      vanInteriorGroup.add(shaft, grip);
    });

    // 5. Pliers (Zange)
    const pGripL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), toolRedMat);
    pGripL.position.set(tx, VY + 1.45, 0.93);
    pGripL.rotation.x = 0.18;
    const pGripR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), toolRedMat);
    pGripR.position.set(tx, VY + 1.45, 1.0);
    pGripR.rotation.x = -0.18;
    const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.09), toolSteelMat);
    pHead.position.set(tx, VY + 1.62, 0.965);
    vanInteriorGroup.add(pGripL, pGripR, pHead);
  };

  buildToolWall(-1.55, 1);
  buildToolWall(1.55, -1);

  // Red craftsman toolbox on the van floor front-left
  const toolBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.66), toolRedMat);
  toolBox.position.set(-1.16, VY + 0.17, -2.34);
  vanInteriorGroup.add(toolBox);

  // Colliders inside Van Interior (keep player inside narrow walls, around operating table & crafting bench)
  vanInteriorColliders.push(
    { minX: -2.0, maxX: -1.42, minZ: -3.2, maxZ: 3.2, maxY: -28 },
    { minX: 1.42, maxX: 2.0, minZ: -3.2, maxZ: 3.2, maxY: -28 },
    { minX: -2.0, maxX: 2.0, minZ: -3.2, maxZ: -2.65, maxY: -28 },
    { minX: -2.0, maxX: 2.0, minZ: 2.65, maxZ: 3.2, maxY: -28 },
    // Operating table collider (shifted slightly left so right aisle reaches the Crafting-Table)
    { minX: -0.78, maxX: 0.26, minZ: -1.12, maxZ: 1.22, maxY: -28 },
    // Crafting-Table collider at the front wall
    { minX: -0.52, maxX: 1.02, minZ: -2.74, maxZ: -2.0, maxY: -28 },
  );

  vanInteriorGroup.visible = false;

  return {
    surfaceColliders,
    undergroundColliders,
    vanInteriorColliders,
    treeHash,
    gasStationInteriors,
    gasStationClerks,
    patrols,
    pedestrians,
    trafficCars,
    parkedCars,
    dynamicProps,
    goreSystem,
    playerVan,
    tableNpcGroup,
    tableNpcRig: tableNpcDummy,
    workbenchPistolGroup: wbPistol,
    workbenchSuppressorMounted: wbSuppMounted,
    workbenchSuppressorLoose: wbSuppLoose,
    boatMesh,
    sewerBeacons,
    waterTextures: [riverWaterTex, bayWaterTex],
    groundHeightAt,
    staticInteractables,
    surfaceGroup,
    undergroundGroup,
    vanInteriorGroup,
  };
}
