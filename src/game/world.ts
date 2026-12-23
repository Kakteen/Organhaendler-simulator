import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AABB, DistrictId, InteractablePoint, OrganItem, WealthTier } from '../types/game';
import { DynamicPointLightSource } from './graphicsQuality';
import {
  createAsphaltTexture,
  createAsphaltNormalMap,
  createBarkTexture,
  createBrickTexture,
  createCobbleTexture,
  createContactShadowTexture,
  createDirtTexture,
  createLeafTexture,
  createLicensePlateTexture,
  createNeonSignTexture,
  createPlasterTexture,
  createShingleTexture,
  createSidewalkTexture,
  createSignTexture,
  createStoneTexture,
  createTerrainDetailTexture,
  createWaterTexture,
  createWoodTexture,
  setTextureMaxSize,
} from './textures';
import { applyRagdollPose, buildNPC, buildPistolModel, CharacterRig } from './character';
import {
  createRagdollState,
  PedestrianState,
  RagdollBody,
} from './combatPhysics';
import {
  generateNpcOrgans,
  getDistrictAt,
  getDistrictWealthClass,
  OAKBRIDGE_CITIZEN_DEFS,
  resolveCitizenWealthClassForDistrict,
  SCHWARZMARKT_VAN_BARRIERS,
  SEWER_ENTRANCES,
} from './worldData';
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
  BridgeDef,
  RoadSegmentDef,
} from './worldLayout';
import {
  buildHarborColliderAabbs,
  getHarborDeckHeightAt,
  HARBOR_PIER_DECK_Y,
  HARBOR_PROMENADE,
} from './harborLayout';
import {
  buildNpcSchedule,
  NpcRoutinePhase,
  NpcScheduleDef,
} from './npcRoutine';
import {
  buildOakbridgeBuildingDoors,
  BuildingDoorDef,
} from './buildingDoors';
import {
  buildBuildingInteriorSystem,
  BuiltBuildingInteriors,
} from './buildingInteriors';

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
  wealthClass?: WealthTier;
  isExtraSpawn?: boolean;
  shootCooldown?: number;
  despawned?: boolean;
  pistolMesh?: THREE.Object3D;
  weaponDrawn?: boolean;
  chasingPlayer?: boolean;
  arrestTimer?: number;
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
  respawnActive?: boolean;
  isShopWorker?: boolean;
  spawnX?: number;
  spawnY?: number;
  spawnZ?: number;
  spawnYaw?: number;
  vanImpactCooldown: number;
  organs: OrganItem[];
  wealthClass: WealthTier;
  homeDistrict: DistrictId;
  schedule?: NpcScheduleDef;
  routinePhase?: NpcRoutinePhase;
  fleeTimer?: number;
  hostileToPlayer?: boolean;
  meleeCooldown?: number;
  punchAnimTimer?: number;
  surrendering?: boolean;
  surrenderTimer?: number;
  callingPolice?: boolean;
  policeCallTimer?: number;
  isEjectedDriver?: boolean;
}

export interface WorldTrafficCar {
  id: string;
  carName: string;
  mesh: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Mesh[];
  headLightMat?: THREE.MeshStandardMaterial;
  tailLightMat?: THREE.MeshStandardMaterial;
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
  speed: number;
  steerAngle: number;
  colorHex: string;
  honkCooldown: number;
  waitTimer: number;
  bypassTimer: number;
  isPolice: boolean;
  hasDriver: boolean;
  hijacked: boolean;
  isPlayerControlled: boolean;
  driverName: string;
  driverWealth: WealthTier;
  isChasingSpawn?: boolean;
  shootCooldown?: number;
}

export interface WorldParkedCar {
  id: string;
  carName: string;
  mesh: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Mesh[];
  headLightMat?: THREE.MeshStandardMaterial;
  tailLightMat?: THREE.MeshStandardMaterial;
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
  speed: number;
  steerAngle: number;
  isPolice: boolean;
  hasDriver: boolean;
  hijacked: boolean;
  isPlayerControlled: boolean;
  homeHouseIdx?: number;
}

export interface PlayerVanRig {
  mesh: THREE.Group;
  bodyPivot: THREE.Group;
  frontSpikesGroup: THREE.Group;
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
  hideInVehicle?: boolean;
}

export interface WorldBuildOptions {
  maxTextureSize?: number;
  terrainSegments?: number;
}

export interface HookNpcSlot {
  hookGroup: THREE.Group;
  npcGroup: THREE.Group;
  rig: CharacterRig;
}

export interface BuiltWorld {
  surfaceColliders: AABB[];
  undergroundColliders: AABB[];
  vanInteriorColliders: AABB[];
  treeHash: TreeSpatialHash;
  gasStationInteriors: GasStationInterior[];
  patrols: WorldPatrol[];
  pedestrians: WorldPedestrian[];
  ejectedDriverPool: WorldPedestrian[];
  trafficCars: WorldTrafficCar[];
  parkedCars: WorldParkedCar[];
  dynamicProps: DynamicProp[];
  goreSystem: GoreSystem;
  playerVan: PlayerVanRig;
  tableNpcGroup: THREE.Group;
  tableNpcRig: CharacterRig;
  hookNpcSlots: HookNpcSlot[];
  workbenchPistolGroup: THREE.Group;
  workbenchSuppressorMounted: THREE.Object3D;
  workbenchSuppressorLoose: THREE.Object3D;
  boatMesh: THREE.Group;
  sewerBeacons: THREE.Mesh[];
  waterTextures: THREE.CanvasTexture[];
  groundHeightAt: (x: number, z: number, underground: boolean, vanInterior?: boolean) => number;
  staticInteractables: InteractablePoint[];
  skyDome: THREE.Mesh;
  skyDomeMat: THREE.MeshBasicMaterial;
  surfaceGroup: THREE.Group;
  undergroundGroup: THREE.Group;
  vanInteriorGroup: THREE.Group;
  buildingDoors: BuildingDoorDef[];
  buildingInteriors: BuiltBuildingInteriors;
  dynamicLightSources: DynamicPointLightSource[];
  asphaltMat: THREE.MeshStandardMaterial;
  sidewalkMat: THREE.MeshStandardMaterial;
  cobbleMat: THREE.MeshStandardMaterial;
  windowGlassMat: THREE.MeshStandardMaterial;
  warmWindowMat: THREE.MeshStandardMaterial;
  lampBulbMat: THREE.MeshStandardMaterial;
  lampBulbInst: THREE.InstancedMesh;
  puddleInst: THREE.InstancedMesh | null;
  puddleMat: THREE.MeshStandardMaterial;
  spawnExtraPoliceOfficer: (x: number, z: number, id: string, name: string) => WorldPatrol;
  removeExtraPoliceOfficer: (patrol: WorldPatrol) => void;
  spawnExtraPoliceCar: (x: number, z: number, yaw: number, id: string) => WorldTrafficCar;
  removeExtraPoliceCar: (car: WorldTrafficCar) => void;
}

/**
 * Merges static leaf Mesh children inside `rootGroup` grouped by `(material, castShadow, receiveShadow)`
 * to cut WebGL/Metal draw calls dramatically on iPad & mobile devices.
 */
function mergeGroupStaticMeshes(
  rootGroup: THREE.Group,
  skipObjects?: Set<THREE.Object3D>,
): void {
  rootGroup.updateMatrixWorld(true);
  const invRoot = rootGroup.matrixWorld.clone().invert();
  const relMat = new THREE.Matrix4();

  interface Batch {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    geos: THREE.BufferGeometry[];
  }
  const batches = new Map<string, Batch>();
  const toRemove: THREE.Mesh[] = [];

  rootGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (skipObjects?.has(obj)) return;
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== rootGroup) {
      if (skipObjects?.has(cur) || cur.userData.noMerge) return;
      cur = cur.parent;
    }

    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (!mat) return;

    relMat.multiplyMatrices(invRoot, obj.matrixWorld);
    const cloned = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    cloned.applyMatrix4(relMat);

    if (!cloned.attributes.normal) {
      cloned.computeVertexNormals();
    }
    if (!cloned.attributes.uv) {
      const count = cloned.attributes.position.count;
      cloned.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const attrName of Object.keys(cloned.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        cloned.deleteAttribute(attrName);
      }
    }
    cloned.morphAttributes = {};

    const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = {
        material: mat,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        geos: [],
      };
      batches.set(key, batch);
    }
    batch.geos.push(cloned);
    toRemove.push(obj);
  });

  if (toRemove.length === 0) return;

  for (const mesh of toRemove) {
    mesh.parent?.remove(mesh);
    mesh.geometry.dispose();
  }

  for (const batch of batches.values()) {
    const merged =
      batch.geos.length === 1 ? batch.geos[0] : mergeGeometries(batch.geos, false);
    if (merged) {
      const mergedMesh = new THREE.Mesh(merged, batch.material);
      mergedMesh.castShadow = batch.castShadow;
      mergedMesh.receiveShadow = batch.receiveShadow;
      rootGroup.add(mergedMesh);
    }
    if (batch.geos.length > 1) {
      for (const g of batch.geos) g.dispose();
    }
  }
}

/**
 * Tests whether (px, pz) padded by radius r lies inside collider c.
 * Uses an exact Oriented Bounding Box test when rotY is set, so rotated
 * meshes (houses, gas stations, containers) collide tightly to their visual
 * shape instead of an oversized axis-aligned box.
 */
export function colliderContains(c: AABB, px: number, pz: number, r: number): boolean {
  if (c.rotY && Math.abs(c.rotY) > 1e-4 && c.cx != null && c.hw != null) {
    const cos = Math.cos(-c.rotY);
    const sin = Math.sin(-c.rotY);
    const lx = (px - c.cx!) * cos - (pz - c.cz!) * sin;
    const lz = (px - c.cx!) * sin + (pz - c.cz!) * cos;
    return Math.abs(lx) < c.hw! + r && Math.abs(lz) < c.hd! + r;
  }
  return px + r > c.minX && px - r < c.maxX && pz + r > c.minZ && pz - r < c.maxZ;
}

// Accurate oriented hitboxes for traffic & parked sedans.
// Matches the visual sedan footprint (shadow plane 2.8 m wide × 4.9 m long).
export const CAR_OBB_HW = 1.4; // local X half-width
export const CAR_OBB_HD = 2.45; // local Z half-length
export const CAR_OBB_MAXY = 2.05; // covers roof, lightbar & antenna

export function carCollider(x: number, z: number, yaw: number): AABB {
  return {
    minX: x - CAR_OBB_HW,
    maxX: x + CAR_OBB_HW,
    minZ: z - CAR_OBB_HD,
    maxZ: z + CAR_OBB_HD,
    maxY: CAR_OBB_MAXY,
    label: 'Fahrzeug',
    rotY: yaw,
    cx: x,
    cz: z,
    hw: CAR_OBB_HW,
    hd: CAR_OBB_HD,
  };
}

export function buildOakbridgeWorld(
  scene: THREE.Scene,
  anisotropy: number,
  options?: WorldBuildOptions,
): BuiltWorld {
  setTextureMaxSize(options?.maxTextureSize ?? 512);
  const terrainSegs = options?.terrainSegments ?? 104;
  const dynamicLightSources: DynamicPointLightSource[] = [];
  const surfaceColliders: AABB[] = [];
  const undergroundColliders: AABB[] = [];
  const vanInteriorColliders: AABB[] = [];
  const exclusionBoxes: ExclusionBox[] = [];
  const exclusionSegments: ExclusionSegment[] = [];
  const exclusionCircles: ExclusionCircle[] = [];
  const gasStationInteriors: GasStationInterior[] = [];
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
    rotY = 0,
  ) => {
    surfaceColliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY,
      label,
      rotY,
      cx,
      cz,
      hw: w / 2,
      hd: d / 2,
    });
    // Exclusion box uses the rotated AABB so it stays conservative (larger than
    // the actual rotated shape) for NPC spawning / placement avoidance.
    const cw = Math.abs(Math.cos(rotY)) * w + Math.abs(Math.sin(rotY)) * d;
    const cd = Math.abs(Math.sin(rotY)) * w + Math.abs(Math.cos(rotY)) * d;
    addExclusionBox(cx, cz, cw + 1.6, cd + 1.6);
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

  // --- TEXTURES & REALISTIC PBR MATERIALS ---
  const terrainDetailTex = createTerrainDetailTexture(anisotropy, 58, 58);
  const dirtTex = createDirtTexture(anisotropy, 14, 14);
  const leafTex = createLeafTexture(anisotropy);
  const asphaltTex = createAsphaltTexture(anisotropy, 4, 4);
  const asphaltNormTex = createAsphaltNormalMap(anisotropy, 4, 4);
  const sidewalkTex = createSidewalkTexture(anisotropy, 18, 18);
  const cobbleTex = createCobbleTexture(anisotropy, 10, 10);
  const brickRedTex = createBrickTexture('#a44838', '#dcd1c0', anisotropy, 3, 2);
  const brickTanTex = createBrickTexture('#cca172', '#e6dccb', anisotropy, 3, 2);
  const brickGrayTex = createBrickTexture('#606873', '#9aa1ab', anisotropy, 4, 2);
  const sewerBrickTex = createBrickTexture('#586b5e', '#324036', anisotropy, 4, 2);
  const plasterTex = createPlasterTexture('#ffffff', anisotropy, 2, 2);
  const shingleTex = createShingleTexture('#ffffff', anisotropy, 3, 3);
  const woodPlankTex = createWoodTexture('#8a5e3b', anisotropy, 2, 2);
  const barkTex = createBarkTexture('#5b3e26', anisotropy, 1, 3);
  const stoneTex = createStoneTexture('#7c8288', anisotropy, 2, 2);
  const contactShadowTex = createContactShadowTexture();
  const vanPlateTex = createLicensePlateTexture('OB-4700', anisotropy);
  const carPlateTex = createLicensePlateTexture('OB-204', anisotropy);
  const policePlateTex = createLicensePlateTexture('PD-110', anisotropy);

  const grassMat = new THREE.MeshStandardMaterial({
    map: terrainDetailTex,
    vertexColors: true,
    roughness: 0.96,
    color: 0xc2d9b8,
  });
  const dirtMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.96, color: 0xd4c0ad });
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    normalMap: asphaltNormTex,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.9,
    color: 0xffffff,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.92, color: 0xffffff });
  const cobbleMat = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.92, color: 0xffffff });
  const concreteMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xffffff, roughness: 0.92 });
  const stoneWallMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xe2e8f0, roughness: 0.92 });
  const woodDeckMat = new THREE.MeshStandardMaterial({ map: woodPlankTex, roughness: 0.92, color: 0xffffff });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2b3242,
    roughness: 0.85,
    metalness: 0.08,
  });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x64b5f6,
    roughness: 0.3,
    metalness: 0.05,
    clearcoat: 0.3,
    clearcoatRoughness: 0.2,
    envMapIntensity: 0.2,
    emissive: 0x1565c0,
    emissiveIntensity: 0.3,
  });
  const warmWindowMat = new THREE.MeshPhysicalMaterial({
    color: 0xffeb3b,
    roughness: 0.35,
    metalness: 0.0,
    clearcoat: 0.2,
    envMapIntensity: 0.2,
    emissive: 0xffb300,
    emissiveIntensity: 0.5,  });

  // Shared material caches to avoid per-building shader/state duplication
  const sillMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });
  const whiteHouseMat = new THREE.MeshStandardMaterial({ color: 0xe2dfd7, roughness: 0.68 });
  const planterFoliageMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 });
  const hvacBodyMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.6 });
  const acBoxMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.45 });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
  });

  const sharedMats = new Map<string, THREE.MeshStandardMaterial>();
  const getColorMat = (
    prefix: string,
    color: number,
    props: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial => {
    const key = `${prefix}_${color}`;
    let m = sharedMats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, ...props });
      sharedMats.set(key, m);
    }
    return m;
  };

  // --- 3D TERRAIN ELEVATION & RIVER BASIN CARVING ---
  const riverCurve = new THREE.CatmullRomCurve3(
    RIVER_PATH_POINTS.map(([rx, rz]) => new THREE.Vector3(rx, 0, rz)),
    false,
    'catmullrom',
    0.45,
  );
  const riverElevationPts = riverCurve.getPoints(72);

  // Precompute flat pad bounding boxes so roads, buildings, plazas & clearings stay at y=0
  const flatPads: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [
    { minX: 72, maxX: 135, minZ: -56, maxZ: 88 }, // Harbor industrial slab
    { minX: -6, maxX: 30, minZ: -119, maxZ: -93 }, // Motel lot & building
    { minX: 7, maxX: 27, minZ: -89, maxZ: -69 }, // Northwood Tankstelle pad
    { minX: -22, maxX: 32, minZ: -25, maxZ: 21 }, // Town Center Plaza
    { minX: -92, maxX: -64, minZ: -24, maxZ: 22 }, // Clinic & Westside Gas Station
    { minX: -52, maxX: 24, minZ: 74, maxZ: 118 }, // Southbridge pads
  ];
  OAKBRIDGE_SUBURBAN_HOUSES.forEach((h) => {
    const hw = 10.6 * h.scale + 5.0;
    const hd = 8.6 * h.scale + 6.5;
    const cw = Math.abs(Math.cos(h.rotY)) * hw + Math.abs(Math.sin(h.rotY)) * hd;
    const cd = Math.abs(Math.sin(h.rotY)) * hw + Math.abs(Math.cos(h.rotY)) * hd;
    flatPads.push({
      minX: h.x - cw / 2,
      maxX: h.x + cw / 2,
      minZ: h.z - cd / 2,
      maxZ: h.z + cd / 2,
    });
  });

  const roadFlatBoxes = OAKBRIDGE_ROADS.map((r) => ({
    x1: r.x1,
    z1: r.z1,
    x2: r.x2,
    z2: r.z2,
    flatHalf: r.width * 0.5 + (r.isDirt ? 1.8 : 3.2),
    blendHalf: r.width * 0.5 + (r.isDirt ? 5.0 : 6.8),
  }));

  const smoothstep01 = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };

  const computeExactTerrainElevationAt = (x: number, z: number): number => {
    // 1. River channel & East Harbor Bay carving
    let minRiverSq = Infinity;
    for (let i = 0; i < riverElevationPts.length - 1; i++) {
      const ax = riverElevationPts[i].x;
      const az = riverElevationPts[i].z;
      const bx = riverElevationPts[i + 1].x;
      const bz = riverElevationPts[i + 1].z;
      const dx = bx - ax;
      const dz = bz - az;
      const lSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lSq));
      const px = ax + t * dx;
      const pz = az + t * dz;
      const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (dSq < minRiverSq) minRiverSq = dSq;
    }
    const riverDist = Math.sqrt(minRiverSq);
    const riverCarve = 1 - smoothstep01((riverDist - 6.8) / 4.2);

    const bayCarve =
      z > -150 && z < 175 ? smoothstep01((x - 132.4) / 4.8) : 0;
    const totalWaterCarve = Math.max(riverCarve, bayCarve);

    // 2. Urban flat mask (roads, roundabouts, building pads, West clearing & harbor)
    let urbanMask = 0;
    for (let i = 0; i < flatPads.length; i++) {
      const p = flatPads[i];
      if (x >= p.minX - 5 && x <= p.maxX + 5 && z >= p.minZ - 5 && z <= p.maxZ + 5) {
        const dx = Math.max(p.minX - x, 0, x - p.maxX);
        const dz = Math.max(p.minZ - z, 0, z - p.maxZ);
        const dist = Math.hypot(dx, dz);
        const m = 1 - smoothstep01(dist / 5.0);
        if (m > urbanMask) urbanMask = m;
        if (urbanMask >= 0.999) break;
      }
    }
    if (urbanMask < 0.999) {
      for (let i = 0; i < roadFlatBoxes.length; i++) {
        const r = roadFlatBoxes[i];
        const minX = Math.min(r.x1, r.x2) - r.blendHalf;
        const maxX = Math.max(r.x1, r.x2) + r.blendHalf;
        const minZ = Math.min(r.z1, r.z2) - r.blendHalf;
        const maxZ = Math.max(r.z1, r.z2) + r.blendHalf;
        if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
        const dx = r.x2 - r.x1;
        const dz = r.z2 - r.z1;
        const lSq = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - r.x1) * dx + (z - r.z1) * dz) / lSq));
        const d = Math.hypot(x - (r.x1 + t * dx), z - (r.z1 + t * dz));
        if (d < r.blendHalf) {
          const m = 1 - smoothstep01((d - r.flatHalf) / (r.blendHalf - r.flatHalf));
          if (m > urbanMask) urbanMask = m;
          if (urbanMask >= 0.999) break;
        }
      }
    }
    if (urbanMask < 0.999) {
      // West forest clearing, shed, water tower & roundabouts
      const dClear = Math.hypot(x + 124, z - 72);
      if (dClear < 18) urbanMask = Math.max(urbanMask, 1 - smoothstep01((dClear - 12.2) / 5.8));
      const dShed = Math.hypot(x + 134, z - 85);
      if (dShed < 9) urbanMask = Math.max(urbanMask, 1 - smoothstep01((dShed - 4.5) / 4.5));
      const dTower = Math.hypot(x + 70, z + 110);
      if (dTower < 10) urbanMask = Math.max(urbanMask, 1 - smoothstep01((dTower - 5.0) / 5.0));
      for (const [rx, rz] of OAKBRIDGE_ROUNDABOUTS) {
        const dRb = Math.hypot(x - rx, z - rz);
        if (dRb < 15) urbanMask = Math.max(urbanMask, 1 - smoothstep01((dRb - 10) / 5));
      }
    }

    // 3. Pronounced natural hills, valleys & outer mountain perimeter ridges
    const rolling =
      (Math.sin(x * 0.032 + 0.4) * Math.cos(z * 0.029 - 0.3) * 2.25 +
        Math.sin(x * 0.075 - z * 0.062) * 0.95 +
        Math.cos(x * 0.019 + z * 0.024) * 1.25 +
        1.85) *
      (1 - urbanMask);

    const outerDist = Math.max(0, Math.abs(x) - 138, Math.abs(z) - 132);
    const eastBayOpenMask =
      x > 125 && z > -142 && z < 165 ? 1 - smoothstep01((x - 125) / 14) : 1;
    const mountainFactor = smoothstep01(outerDist / 42) * eastBayOpenMask;
    const ridgeNoise =
      0.74 +
      0.28 * Math.sin(x * 0.045 + z * 0.038) +
      0.2 * Math.cos(x * 0.09 - z * 0.075);
    const mountainHeight =
      mountainFactor *
      (7.5 + Math.min(26, outerDist * 0.42)) *
      ridgeNoise *
      (1 - urbanMask);

    const landHeight = Math.max(0, rolling + mountainHeight);
    if (totalWaterCarve <= 0.001) return landHeight;
    return landHeight * (1 - totalWaterCarve) - 1.9 * totalWaterCarve;
  };

  // Pre-bake 1m resolution elevation grid over [-192, 192] for O(1) runtime ground queries
  const TERRAIN_GRID_MIN = -192;
  const TERRAIN_GRID_MAX = 192;
  const TERRAIN_GRID_SIZE = TERRAIN_GRID_MAX - TERRAIN_GRID_MIN + 1;
  const terrainHeightGrid = new Float32Array(TERRAIN_GRID_SIZE * TERRAIN_GRID_SIZE);
  for (let gz = 0; gz < TERRAIN_GRID_SIZE; gz++) {
    const wz = TERRAIN_GRID_MIN + gz;
    const rowOff = gz * TERRAIN_GRID_SIZE;
    for (let gx = 0; gx < TERRAIN_GRID_SIZE; gx++) {
      terrainHeightGrid[rowOff + gx] = computeExactTerrainElevationAt(TERRAIN_GRID_MIN + gx, wz);
    }
  }

  const terrainElevationAt = (x: number, z: number): number => {
    const fx = x - TERRAIN_GRID_MIN;
    const fz = z - TERRAIN_GRID_MIN;
    if (fx < 0 || fx >= TERRAIN_GRID_SIZE - 1 || fz < 0 || fz >= TERRAIN_GRID_SIZE - 1) {
      return computeExactTerrainElevationAt(x, z);
    }
    const ix = fx | 0;
    const iz = fz | 0;
    const tx = fx - ix;
    const tz = fz - iz;
    const idx = iz * TERRAIN_GRID_SIZE + ix;
    const h00 = terrainHeightGrid[idx];
    const h10 = terrainHeightGrid[idx + 1];
    const h01 = terrainHeightGrid[idx + TERRAIN_GRID_SIZE];
    const h11 = terrainHeightGrid[idx + TERRAIN_GRID_SIZE + 1];
    const hx0 = h00 + (h10 - h00) * tx;
    const hx1 = h01 + (h11 - h01) * tx;
    return hx0 + (hx1 - hx0) * tz;
  };

  // --- GROUND HEIGHT FUNCTION (5 Bridges + Underground + Van Interior + 3D Terrain) ---
  // Bridge deck profile: meets the approach road at both banks and arches up to
  // 0.16 + peak at mid-span. The visual mesh and the physics ground share this
  // exact function, so there are no steps or lips at the joints.
  const BRIDGE_DEFAULT_END_Y = 0.097;
  const bridgeEndY = (b: BridgeDef) => b.endY ?? BRIDGE_DEFAULT_END_Y;
  const bridgeDeckY = (t: number, peak: number, endY: number) =>
    endY + (0.16 + peak - endY) * Math.sin(t * Math.PI);
  // Physics sits `endY` below the visual deck, matching ordinary roads whose
  // visual surface is ~0.097 above their 0 physics height.
  const bridgeGroundY = (t: number, peak: number, endY: number) =>
    bridgeDeckY(t, peak, endY) - endY;

  const groundHeightAt = (
    x: number,
    z: number,
    underground: boolean,
    vanInterior = false,
  ): number => {
    if (vanInterior) return -32;
    if (underground) return -14;
    for (const b of OAKBRIDGE_BRIDGES) {
      const endY = bridgeEndY(b);
      const halfSpan = b.span / 2;
      const halfWidth = b.width / 2;
      if (b.orientation === 'ns') {
        if (x >= b.x - halfWidth && x <= b.x + halfWidth && z >= b.z - halfSpan && z <= b.z + halfSpan) {
          const t = (z - (b.z - halfSpan)) / b.span;
          return bridgeGroundY(t, b.peak, endY);
        }
      } else if (
        x >= b.x - halfSpan &&
        x <= b.x + halfSpan &&
        z >= b.z - halfWidth &&
        z <= b.z + halfWidth
      ) {
        const t = (x - (b.x - halfSpan)) / b.span;
        return bridgeGroundY(t, b.peak, endY);
      }
    }
    // Walk-in Gas Stations (Northwood, Westside, Southbridge) & Werkstatt Ost floors
    if (x >= 11.1 && x <= 22.5 && z >= -78.3 && z <= -73.1) return 0.17;
    if (x >= -81.9 && x <= -76.9 && z >= 4.7 && z <= 16.1) return 0.17;
    if (x >= -29.7 && x <= -18.3 && z >= 84.65 && z <= 89.65) return 0.17;
    if (x >= 93.8 && x <= 110.2 && z >= -43.8 && z <= -34.8) return 0.15;
    const harborDeckY = getHarborDeckHeightAt(x, z);
    if (harborDeckY !== null) return harborDeckY;
    return terrainElevationAt(x, z);
  };

  // --- PROCEDURAL ATMOSPHERIC SKY DOME (camera-centered, inside camera.far=440) ---
  const skyDomeResult = (() => {
    const skyR = 350;
    const skyGeo = new THREE.SphereGeometry(skyR, 24, 14);
    const skyPos = skyGeo.attributes.position;
    const skyCols = new Float32Array(skyPos.count * 3);
    const zenithCol = new THREE.Color(0x3882c8);
    const midSkyCol = new THREE.Color(0x7cbcf2);
    const horizonCol = new THREE.Color(0xd8eefc);
    const sunGlowCol = new THREE.Color(0xfff5e0);
    const sunDir = new THREE.Vector3(-0.45, 0.32, 0.83).normalize();
    const tmpDir = new THREE.Vector3();
    const tmpCol = new THREE.Color();
    for (let i = 0; i < skyPos.count; i++) {
      const px = skyPos.getX(i);
      const py = skyPos.getY(i);
      const pz = skyPos.getZ(i);
      const ny = Math.max(0, py / skyR);
      if (ny < 0.28) {
        tmpCol.copy(horizonCol).lerp(midSkyCol, ny / 0.28);
      } else {
        tmpCol.copy(midSkyCol).lerp(zenithCol, Math.min(1, (ny - 0.28) / 0.65));
      }
      tmpDir.set(px, py, pz).normalize();
      const sunDot = Math.max(0, tmpDir.dot(sunDir));
      const halo = Math.pow(sunDot, 10) * 0.48 + Math.pow(sunDot, 48) * 0.45;
      tmpCol.lerp(sunGlowCol, Math.min(0.85, halo));
      skyCols[i * 3] = tmpCol.r;
      skyCols[i * 3 + 1] = tmpCol.g;
      skyCols[i * 3 + 2] = tmpCol.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCols, 3));
    const skyMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffffff),
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(skyGeo, skyMat);
    surfaceGroup.add(mesh);
    return { mesh, mat: skyMat };
  })();

  // --- TRUE 3D DISPLACED HEIGHTFIELD TERRAIN WITH ELEVATION & BANK VERTEX COLORING ---
  const terrainGeo = new THREE.PlaneGeometry(540, 540, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const colBed = new THREE.Color(0x28362f);
  const colShore = new THREE.Color(0x9a8f6e);
  const colLushGrass = new THREE.Color(0x69a34c);
  const colRichGrass = new THREE.Color(0x52853c);
  const colHighland = new THREE.Color(0x476838);
  const colRock = new THREE.Color(0x7d8285);
  const vCol = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i);
    const vz = tPos.getZ(i);
    const vy = terrainElevationAt(vx, vz);
    tPos.setY(i, vy);

    if (vy < -0.55) {
      vCol.copy(colBed).lerp(colShore, Math.max(0, (vy + 1.8) / 1.25));
    } else if (vy < 0.08) {
      vCol.copy(colShore).lerp(colLushGrass, smoothstep01((vy + 0.55) / 0.63));
    } else if (vy < 3.4) {
      const n = 0.5 + 0.5 * Math.sin(vx * 0.09 + vz * 0.07);
      vCol.copy(colLushGrass).lerp(colRichGrass, n * 0.68);
    } else if (vy < 8.5) {
      vCol.copy(colRichGrass).lerp(colHighland, smoothstep01((vy - 3.4) / 5.1));
    } else {
      vCol.copy(colHighland).lerp(colRock, smoothstep01((vy - 8.5) / 8.5));
    }
    tColors[i * 3] = vCol.r;
    tColors[i * 3 + 1] = vCol.g;
    tColors[i * 3 + 2] = vCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();
  const ground = new THREE.Mesh(terrainGeo, grassMat);
  ground.receiveShadow = true;
  surfaceGroup.add(ground);

  // --- CURVED OAK RIVER & EAST HARBOR WATER BASIN (Recessed 3D Channel at y = -0.22m) ---
  const WATER_Y = -0.22;
  const riverWaterTex = createWaterTexture(anisotropy, 2, 34);
  const bayWaterTex = createWaterTexture(anisotropy, 12, 28);
  const riverBedMat = new THREE.MeshStandardMaterial({
    color: 0x0b3648,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    map: riverWaterTex,
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.2,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });
  const bayWaterMat = new THREE.MeshStandardMaterial({
    map: bayWaterTex,
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.2,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });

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

  buildRiverRibbon(8.3, -1.82, riverBedMat);
  buildRiverRibbon(8.2, WATER_Y, waterMat);

  const riverExclPts = riverCurve.getPoints(44);
  for (let i = 0; i < riverExclPts.length - 1; i++) {
    exclusionSegments.push({
      x1: riverExclPts[i].x,
      z1: riverExclPts[i].z,
      x2: riverExclPts[i + 1].x,
      z2: riverExclPts[i + 1].z,
      halfWidth: 10.8,
    });
  }

  // East Harbor open water bay beyond the pier (x = 134..260, z = -120..160)
  const eastBayBed = new THREE.Mesh(new THREE.PlaneGeometry(132, 320), riverBedMat);
  eastBayBed.rotation.x = -Math.PI / 2;
  eastBayBed.position.set(199, -1.88, 18);
  const eastBayWater = new THREE.Mesh(new THREE.PlaneGeometry(130, 318), bayWaterMat);
  eastBayWater.rotation.x = -Math.PI / 2;
  eastBayWater.position.set(199, WATER_Y, 18);
  eastBayWater.receiveShadow = true;
  surfaceGroup.add(eastBayBed, eastBayWater);
  exclusionBoxes.push({ minX: 132, maxX: 270, minZ: -148, maxZ: 185 });

  // Stone/concrete river & harbor quay retaining walls extending into riverbed
  const addBankStrip = (
    bx: number,
    bz: number,
    w: number,
    d: number,
    gap?: { cx: number; halfW: number },
  ) => {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(w, 2.35, d), stoneWallMat);
    bank.position.set(bx, -0.78, bz);
    bank.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.18, d + 0.16), concreteMat);
    cap.position.set(bx, 0.42, bz);
    surfaceGroup.add(bank, cap);

    // The visual quay wall stays continuous, but where a bridge deck passes
    // through it the collider is split around a clear opening. No collider is
    // left inside the opening: the van collision tests the XY footprint
    // without a height filter, so a low slab there would still block vehicles.
    const minX = bx - w / 2;
    const maxX = bx + w / 2;
    const pad = 0.08;
    const addCollider = (a: number, b: number, maxY: number) => {
      if (b - a <= 0.01) return;
      addSurfaceCollider((a + b) / 2, bz, b - a + pad * 2, d + 0.16, maxY, 'Ufermauer');
    };
    if (!gap) {
      addSurfaceCollider(bx, bz, w + 0.16, d + 0.16, 1.6, 'Ufermauer');
      return;
    }
    const g0 = Math.max(minX, gap.cx - gap.halfW);
    const g1 = Math.min(maxX, gap.cx + gap.halfW);
    addCollider(minX, g0, 1.6);
    addCollider(g1, maxX, 1.6);
  };
  addBankStrip(55.4, -84, 1.3, 98);
  addBankStrip(70.6, -84, 1.3, 98);
  addBankStrip(55.4, -2, 1.3, 40);
  addBankStrip(70.6, -2, 1.3, 40);
  addBankStrip(55.4, 41, 1.3, 22);
  addBankStrip(70.6, 41, 1.3, 22);
  addBankStrip(24, 47.4, 52, 1.3, { cx: 2.5, halfW: 4.7 });
  addBankStrip(24, 62.6, 52, 1.3, { cx: 2.5, halfW: 4.7 });
  addBankStrip(-31, 47.4, 38, 1.3);
  addBankStrip(-31, 62.6, 38, 1.3);

  // --- ROAD NETWORK (Connected, Clean Grid + Roundabouts + West Forest Dirt Track) ---
  const roadDashMatrices: THREE.Matrix4[] = [];
  const roadDashMatricesV: THREE.Matrix4[] = [];
  const roadDashMatricesDiag: THREE.Matrix4[] = [];
  const edgeLineMatrices: THREE.Matrix4[] = [];
  const edgeLineMatricesV: THREE.Matrix4[] = [];
  const crosswalkMatrices: THREE.Matrix4[] = [];
  const puddleMatrices: THREE.Matrix4[] = [];
  const markDummy = new THREE.Object3D();

  const asphaltTopV = asphaltMat.clone();
  asphaltTopV.polygonOffset = true;
  asphaltTopV.polygonOffsetUnits = -1;

  const dirtTop = dirtMat.clone();
  dirtTop.polygonOffset = true;
  dirtTop.polygonOffsetUnits = 0;

  const sidewalkTopH = sidewalkMat.clone();
  sidewalkTopH.polygonOffset = true;
  sidewalkTopH.polygonOffsetUnits = 2;

  const sidewalkTopV = sidewalkMat.clone();
  sidewalkTopV.polygonOffset = true;
  sidewalkTopV.polygonOffsetUnits = 1;

  const roundaboutTopMat = asphaltMat.clone();
  roundaboutTopMat.polygonOffset = true;
  roundaboutTopMat.polygonOffsetUnits = -5;

  // Unique depth biases for every diagonal/dirt segment so their overlapping
  // joints resolve at any distance, not just close to the camera.
  const diagTopMats: THREE.Material[] = [];
  const dirtTopMats: THREE.Material[] = [];
  for (let i = 0; i < 32; i++) {
    const dm = asphaltMat.clone();
    dm.polygonOffset = true;
    dm.polygonOffsetUnits = -(2 + i);
    diagTopMats.push(dm);
    const dtm = dirtMat.clone();
    dtm.polygonOffset = true;
    dtm.polygonOffsetUnits = i;
    dirtTopMats.push(dtm);
  }

  // Overlapping diagonal/dirt joints and the co-planar road/sidewalk surfaces
  // at crossroads are resolved with per-segment lifts (fractions of a
  // millimetre) plus unique top-face depth biases, so no two visible surfaces
  // share an exact plane at any distance.
  let diagonalLift = 0;
  let dirtLift = 0;

  // Markings must stop before a perpendicular road, otherwise they get drawn
  // across the intersection on top of the other surface. Returns intervals
  // (local to the road centre) that are covered by another road's surface.
  const crossingZones = (current: RoadSegmentDef, vertical: boolean): [number, number][] => {
    const zones: [number, number][] = [];
    const halfW = current.width / 2;
    const cx = (current.x1 + current.x2) / 2;
    const cz = (current.z1 + current.z2) / 2;
    const spanMin = vertical ? Math.min(current.z1, current.z2) : Math.min(current.x1, current.x2);
    const spanMax = vertical ? Math.max(current.z1, current.z2) : Math.max(current.x1, current.x2);

    for (const r of OAKBRIDGE_ROADS) {
      if (r === current) continue;
      const rMinX = Math.min(r.x1, r.x2) - r.width / 2;
      const rMaxX = Math.max(r.x1, r.x2) + r.width / 2;
      const rMinZ = Math.min(r.z1, r.z2) - r.width / 2;
      const rMaxZ = Math.max(r.z1, r.z2) + r.width / 2;

      if (vertical) {
        const corrMin = current.x1 - halfW;
        const corrMax = current.x1 + halfW;
        if (rMaxX < corrMin || rMinX > corrMax) continue;
        const oz0 = Math.max(rMinZ, spanMin - current.width * 0.25);
        const oz1 = Math.min(rMaxZ, spanMax + current.width * 0.25);
        if (oz1 > oz0) zones.push([oz0 - cz - 1.0, oz1 - cz + 1.0]);
      } else {
        const corrMin = current.z1 - halfW;
        const corrMax = current.z1 + halfW;
        if (rMaxZ < corrMin || rMinZ > corrMax) continue;
        const ox0 = Math.max(rMinX, spanMin - current.width * 0.25);
        const ox1 = Math.min(rMaxX, spanMax + current.width * 0.25);
        if (ox1 > ox0) zones.push([ox0 - cx - 1.0, ox1 - cx + 1.0]);
      }
    }

    for (const [rx, rz] of OAKBRIDGE_ROUNDABOUTS) {
      const R = 8.0;
      if (vertical) {
        if (
          Math.abs(current.x1 - rx) <= R &&
          Math.min(current.z1, current.z2) <= rz + R &&
          Math.max(current.z1, current.z2) >= rz - R
        ) {
          zones.push([rz - R - cz - 1.0, rz + R - cz + 1.0]);
        }
      } else if (
        Math.abs(current.z1 - rz) <= R &&
        Math.min(current.x1, current.x2) <= rx + R &&
        Math.max(current.x1, current.x2) >= rx - R
      ) {
        zones.push([rx - R - cx - 1.0, rx + R - cx + 1.0]);
      }
    }

    zones.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const z of zones) {
      const last = merged[merged.length - 1];
      if (last && z[0] <= last[1]) last[1] = Math.max(last[1], z[1]);
      else merged.push([z[0], z[1]]);
    }
    return merged.filter(([a, b]) => b > a);
  };

  const addRoadSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width = 8.4,
    isDirt = false,
    current?: RoadSegmentDef,
  ) => {
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const alignedVertical = Math.abs(dx) < 0.05;
    const alignedHoriz = Math.abs(dz) < 0.05;
    const isDiagonal = !alignedVertical && !alignedHoriz;

    if (isDirt) dirtLift += 1;
    else if (isDiagonal) diagonalLift += 1;

    // Layered elevations: at every crossroads the perpendicular surface sits a
    // couple of millimetres higher, removing the exact-coplanar z-fighting
    // without changing the road layout. Diagonal and dirt segments get their
    // own incremental lift so their overlapping joints stay resolved too.
    const roadY = isDirt
      ? 0.035
      : isDiagonal
        ? 0.076 + diagonalLift * 0.0002
        : alignedVertical
          ? 0.074
          : 0.072;
    const sidewalkY = alignedVertical ? 0.046 : 0.044;
    const dashY = alignedVertical ? 0.104 : 0.102;
    const edgeY = alignedVertical ? 0.103 : 0.101;
    const puddleY = alignedVertical ? 0.1 : 0.098;

    if (alignedVertical || alignedHoriz) {
      const vertical = alignedVertical;
      const w = vertical ? width : len + width * 0.5;
      const d = vertical ? len + width * 0.5 : width;
      const zones =
        !isDirt && current && (alignedVertical || alignedHoriz)
          ? crossingZones(current, alignedVertical)
          : [];

      if (!isDirt) {
        const walk = new THREE.Mesh(
          new THREE.BoxGeometry(w + 3.2, 0.08, d + 3.2),
          [
            sidewalkMat,
            sidewalkMat,
            alignedVertical ? sidewalkTopV : sidewalkTopH,
            sidewalkMat,
            sidewalkMat,
            sidewalkMat,
          ],
        );
        walk.position.set(cx, sidewalkY, cz);
        walk.receiveShadow = true;
        surfaceGroup.add(walk);
      }

      const roadMat: THREE.Material[] = isDirt
        ? [dirtMat, dirtMat, dirtTop, dirtMat, dirtMat, dirtMat]
        : alignedVertical
          ? [asphaltMat, asphaltMat, asphaltTopV, asphaltMat, asphaltMat, asphaltMat]
          : [asphaltMat, asphaltMat, asphaltTopV, asphaltMat, asphaltMat, asphaltMat];
      const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), roadMat);
      road.position.set(cx, roadY, cz);
      road.receiveShadow = true;
      surfaceGroup.add(road);

      if (!isDirt) {
        const inZone = (local: number, margin = 0) =>
          zones.some(([a, b]) => local > a - margin && local < b + margin);

        const count = Math.floor(len / 5.8);
        for (let i = 0; i < count; i++) {
          const offset = -len / 2 + 2.9 + i * 5.8;
          if (inZone(offset)) continue;
          markDummy.position.set(vertical ? cx : cx + offset, dashY, vertical ? cz + offset : cz);
          markDummy.rotation.set(0, vertical ? Math.PI / 2 : 0, 0);
          markDummy.scale.set(1, 1, 1);
          markDummy.updateMatrix();
          (vertical ? roadDashMatricesV : roadDashMatrices).push(markDummy.matrix.clone());
        }
        // Crisp white solid edge lines along both sides of paved streets (Schedule-I style)
        const edgeOffset = width * 0.5 - 0.28;
        const edgeHalf = Math.max(1, (len - width * 0.65) / 2);
        const usable: [number, number][] = [];
        let cursor = -edgeHalf;
        for (const [za, zb] of zones) {
          const a = Math.max(-edgeHalf, za);
          const b = Math.min(edgeHalf, zb);
          if (b > cursor) usable.push([cursor, a]);
          cursor = Math.max(cursor, b);
        }
        if (edgeHalf > cursor) usable.push([cursor, edgeHalf]);
        for (const [a, b] of usable) {
          const mid = (a + b) / 2;
          const segLen = b - a;
          for (const side of [-1, 1]) {
            markDummy.position.set(
              vertical ? cx + side * edgeOffset : cx + mid,
              edgeY,
              vertical ? cz + mid : cz + side * edgeOffset,
            );
            markDummy.rotation.set(0, vertical ? Math.PI / 2 : 0, 0);
            markDummy.scale.set(segLen, 1, 1);
            markDummy.updateMatrix();
            (vertical ? edgeLineMatricesV : edgeLineMatrices).push(markDummy.matrix.clone());
          }
        }
        // Subtle deterministic reflective puddles spaced cleanly along paved avenues
        const puddleCount = Math.floor(len / 24);
        for (let pi = 0; pi < puddleCount; pi++) {
          const offset = -len / 2 + 11 + pi * 24;
          if (inZone(offset, 0.8)) continue;
          const seed = Math.abs(Math.sin((cx + pi * 17.3) * 0.41 + (cz + pi * 11.7) * 0.29));
          const laneSign = pi % 2 === 0 ? 1 : -1;
          const laneOffset = laneSign * (width * 0.19 + seed * 0.55);
          markDummy.position.set(
            vertical ? cx + laneOffset : cx + offset,
            puddleY,
            vertical ? cz + offset : cz + laneOffset,
          );
          markDummy.rotation.set(0, seed * Math.PI, 0);
          markDummy.scale.set(1.45 + seed * 1.15, 1, 0.95 + (1 - seed) * 0.75);
          markDummy.updateMatrix();
          puddleMatrices.push(markDummy.matrix.clone());
        }
        markDummy.scale.set(1, 1, 1);
      }
    } else {
      const sideMat = isDirt ? dirtMat : asphaltMat;
      const topMat = isDirt ? dirtTopMats[dirtLift - 1] : diagTopMats[diagonalLift - 1];
      const roadMat: THREE.Material[] = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.05, len + width * 0.45),
        roadMat,
      );
      road.position.set(cx, roadY, cz);
      road.rotation.y = angle;
      road.receiveShadow = true;
      surfaceGroup.add(road);

      if (!isDirt) {
        const count = Math.floor(len / 5.8);
        const dirX = Math.sin(angle);
        const dirZ = Math.cos(angle);
        for (let i = 0; i < count; i++) {
          const offset = -len / 2 + 2.9 + i * 5.8;
          markDummy.position.set(cx + dirX * offset, dashY, cz + dirZ * offset);
          markDummy.rotation.set(0, angle + Math.PI / 2, 0);
          markDummy.scale.set(1, 1, 1);
          markDummy.updateMatrix();
          roadDashMatricesDiag.push(markDummy.matrix.clone());
        }
      }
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
    addRoadSegment(r.x1, r.z1, r.x2, r.z2, r.width, Boolean(r.isDirt), r);
  });

  const addMarkingInstances = (
    matrices: THREE.Matrix4[],
    geo: THREE.BufferGeometry,
    material: THREE.Material,
  ) => {
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, material, matrices.length);
    for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    surfaceGroup.add(inst);
  };

  const dashMatH = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const dashMatV = dashMatH.clone();
  const dashMatDiag = dashMatH.clone();
  dashMatH.polygonOffset = true;
  dashMatH.polygonOffsetUnits = -3;
  dashMatV.polygonOffset = true;
  dashMatV.polygonOffsetUnits = -4;
  dashMatDiag.polygonOffset = true;
  dashMatDiag.polygonOffsetUnits = -35;
  const dashGeo = new THREE.BoxGeometry(2.6, 0.018, 0.22);
  addMarkingInstances(roadDashMatrices, dashGeo, dashMatH);
  addMarkingInstances(roadDashMatricesV, dashGeo, dashMatV);
  addMarkingInstances(roadDashMatricesDiag, dashGeo, dashMatDiag);

  const edgeMatH = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
  const edgeMatV = edgeMatH.clone();
  edgeMatH.polygonOffset = true;
  edgeMatH.polygonOffsetUnits = -3;
  edgeMatV.polygonOffset = true;
  edgeMatV.polygonOffsetUnits = -4;
  const edgeGeo = new THREE.BoxGeometry(1, 0.014, 0.17);
  addMarkingInstances(edgeLineMatrices, edgeGeo, edgeMatH);
  addMarkingInstances(edgeLineMatricesV, edgeGeo, edgeMatV);

  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.12,
    metalness: 0.35,
    envMapIntensity: 1.05,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetUnits: -2,
  });
  let puddleInst: THREE.InstancedMesh | null = null;
  if (puddleMatrices.length > 0) {
    const puddleGeo = new THREE.CircleGeometry(1, 12);
    puddleGeo.rotateX(-Math.PI / 2);
    puddleInst = new THREE.InstancedMesh(puddleGeo, puddleMat, puddleMatrices.length);
    for (let i = 0; i < puddleMatrices.length; i++) {
      puddleInst.setMatrixAt(i, puddleMatrices[i]);
    }
    puddleInst.instanceMatrix.needsUpdate = true;
    puddleInst.computeBoundingSphere();
    puddleInst.visible = false;
    surfaceGroup.add(puddleInst);
  }

  // Two Road Roundabouts (Matching Map)
  const buildRoundabout = (rx: number, rz: number) => {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 0.06, 20),
      [asphaltMat, roundaboutTopMat, asphaltMat],
    );
    pad.position.set(rx, 0.073, rz);
    pad.receiveShadow = true;
    const island = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.32, 14), cobbleMat);
    island.position.set(rx, 0.16, rz);
    const shrub = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.1, 1),
      planterFoliageMat,
    );
    shrub.position.set(rx, 0.72, rz);
    surfaceGroup.add(pad, island, shrub);
    addSurfaceCollider(rx, rz, 3.6, 3.6, 1.5, 'Kreisverkehr');
    exclusionCircles.push({ x: rx, z: rz, radius: 9.2 });
  };
  OAKBRIDGE_ROUNDABOUTS.forEach(([rx, rz]) => buildRoundabout(rx, rz));

  // Zebra Crosswalks
  const addCrosswalk = (cx: number, cz: number, vertical: boolean) => {
    for (let i = -3; i <= 3; i++) {
      markDummy.position.set(vertical ? cx + i * 1.05 : cx, 0.099, vertical ? cz : cz + i * 1.05);
      markDummy.rotation.set(0, vertical ? Math.PI / 2 : 0, 0);
      markDummy.scale.set(1, 1, 1);
      markDummy.updateMatrix();
      crosswalkMatrices.push(markDummy.matrix.clone());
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
  if (crosswalkMatrices.length > 0) {
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    stripeMat.polygonOffset = true;
    stripeMat.polygonOffsetUnits = -6;
    const stripeGeo = new THREE.BoxGeometry(2.4, 0.014, 0.55);
    const crosswalkInst = new THREE.InstancedMesh(stripeGeo, stripeMat, crosswalkMatrices.length);
    for (let i = 0; i < crosswalkMatrices.length; i++) {
      crosswalkInst.setMatrixAt(i, crosswalkMatrices[i]);
    }
    crosswalkInst.instanceMatrix.needsUpdate = true;
    crosswalkInst.computeBoundingSphere();
    surfaceGroup.add(crosswalkInst);
  }

  // --- FIVE BRIDGES OVER OAK RIVER: smooth arches, abutments, piers & balustrades ---
  // The deck tops use a polygon-offset clone so the slab's end/top faces do not
  // z-fight with the approach road end/top faces at the bank junctions.
  const asphaltDeckMat = asphaltMat.clone();
  asphaltDeckMat.polygonOffset = true;
  // Deeper than the road-top clones so the deck wins where it is coplanar
  // with an approach road at the bank junctions.
  asphaltDeckMat.polygonOffsetUnits = -3;
  const bridgeLineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
  const buildBridge = (b: BridgeDef) => {
    const { x: bx, z: bz, span, width, orientation, peak, isMain } = b;
    const endY = bridgeEndY(b);
    const deckThickness = isMain ? 0.34 : 0.3;
    const bridgeGroup = new THREE.Group();
    // Canonical local space: +x along the span, +z across the width, +y up.
    // The group is rotated for north-south bridges so all helpers stay axis-agnostic.
    if (orientation === 'ns') bridgeGroup.rotation.y = -Math.PI / 2;
    bridgeGroup.position.set(bx, 0, bz);

    const profile = (t: number) => bridgeDeckY(t, peak, endY);
    const deckUnderside = (t: number) => profile(t) - deckThickness;

    // Curved rectangular slab in canonical space. Top follows the deck profile,
    // bottom is a constant thickness below it, with crisp top/side edges.
    const makeBeamGeometry = (
      thickness: number,
      topLift: number,
      offset: number,
      beamWidth: number,
      t0: number,
      t1: number,
      segments: number,
      uRepeat = 2,
    ): THREE.BufferGeometry => {
      const n = Math.max(2, Math.round(segments * (t1 - t0)));
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      const base = (i: number) => i * 8;
      const zA = offset - beamWidth / 2;
      const zB = offset + beamWidth / 2;

      const push = (x: number, y: number, z: number, u: number, v: number) => {
        pos.push(x, y, z);
        uv.push(u, v);
        return pos.length / 3 - 1;
      };

      for (let i = 0; i <= n; i++) {
        const t = t0 + ((t1 - t0) * i) / n;
        const x = -span / 2 + t * span;
        const yTop = profile(t) + topLift;
        const yBot = yTop - thickness;
        const u = (i / n) * uRepeat;
        // 0 TL, 1 TR, 2 BL, 3 BR, 4 LT, 5 LB, 6 RT, 7 RB
        push(x, yTop, zA, u, 0);
        push(x, yTop, zB, u, 1);
        push(x, yBot, zA, u, 0);
        push(x, yBot, zB, u, 1);
        push(x, yTop, zA, u, 0);
        push(x, yBot, zA, u, 1);
        push(x, yTop, zB, u, 0);
        push(x, yBot, zB, u, 1);
      }

      for (let i = 0; i < n; i++) {
        const a = base(i);
        const c = base(i + 1);
        // Top (+Y), bottom (-Y), outer/inner sides (+Z/-Z), crisp edges.
        idx.push(a, a + 1, c + 1, a, c + 1, c);
        idx.push(a + 2, c + 3, c + 2, a + 2, c + 2, a + 3);
        idx.push(a + 4, c + 4, c + 5, a + 4, c + 5, a + 5);
        idx.push(a + 6, a + 7, c + 7, a + 6, c + 7, c + 6);
      }
      // End caps
      idx.push(0, 2, 3, 0, 3, 1);
      const last = base(n);
      idx.push(last, last + 1, last + 3, last, last + 3, last + 2);

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };

    const addBeam = (
      thickness: number,
      topLift: number,
      offset: number,
      beamWidth: number,
      material: THREE.Material,
      t0 = 0,
      t1 = 1,
      segments = 64,
      uRepeat = 2,
    ) => {
      const mesh = new THREE.Mesh(
        makeBeamGeometry(thickness, topLift, offset, beamWidth, t0, t1, segments, uRepeat),
        material,
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      bridgeGroup.add(mesh);
      return mesh;
    };

    const deckMat = asphaltDeckMat;
    const structMat = isMain ? stoneWallMat : concreteMat;
    const capMat = isMain ? concreteMat : darkTrimMat;
    const railMat = isMain ? stoneWallMat : darkTrimMat;
    const railTopMat = isMain ? concreteMat : woodDeckMat;
    const soffitMat = isMain ? concreteMat : darkTrimMat;
    const trimMat = darkTrimMat;

    // Deck: one continuous slab, no stepped segments. UV repeat 1 matches the
    // road-top faces so the asphalt pattern scale agrees with the approaches.
    addBeam(deckThickness, 0, 0, width, deckMat, 0, 1, 64, 1);

    // Continuous balustrade: curb + top rail on both sides.
    const railInset = 0.3;
    for (const s of [-1, 1]) {
      addBeam(0.3, 0.32, s * (width / 2 - 0.45), 0.5, railMat);
      addBeam(0.14, 1.04, s * (width / 2 - railInset), 0.18, railTopMat);
    }

    // Vertical balustrade posts and bridge lamps.
    const postCount = Math.max(2, Math.floor(span / 3.2));
    for (let i = 1; i < postCount; i++) {
      const t = i / postCount;
      const along = -span / 2 + t * span;
      const y = profile(t);
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 0.16), railMat);
        post.position.set(along, y + 0.61, s * (width / 2 - railInset));
        post.castShadow = true;
        post.receiveShadow = true;
        bridgeGroup.add(post);
      }
    }

    const lampTs = isMain ? [0.5, 0.24, 0.76] : [0.5];
    for (const lt of lampTs) {
      const along = -span / 2 + lt * span;
      const y = profile(lt);
      for (const s of [-1, 1]) {
        const lampPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 0.14), railMat);
        lampPost.position.set(along, y + 0.32 + 0.7, s * (width / 2 - 0.45));
        lampPost.castShadow = true;
        bridgeGroup.add(lampPost);

        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.34), lanternGlowMat);
        lantern.position.set(along, y + 0.32 + 1.4 + 0.05, s * (width / 2 - 0.45));
        bridgeGroup.add(lantern);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 4), darkTrimMat);
        cap.position.set(along, y + 0.32 + 1.4 + 0.24, s * (width / 2 - 0.45));
        cap.rotation.y = Math.PI / 4;
        bridgeGroup.add(cap);
      }
    }

    // Deck expansion joints (main) or plank seams (small wooden bridges).
    if (isMain) {
      for (const jt of [0.1, 0.24, 0.4, 0.56, 0.72, 0.88]) {
        addBeam(
          0.04,
          0.004,
          0,
          width - 0.15,
          trimMat,
          jt - 0.012,
          jt + 0.012,
          8,
        );
      }
      for (let d = -span / 2 + 2.5; d < span / 2 - 1; d += 5.0) {
        addBeam(
          0.02,
          0.006,
          0,
          0.18,
          bridgeLineMat,
          (d + span / 2) / span,
          (d + 2.6 + span / 2) / span,
          8,
        );
      }
    } else {
      for (let d = -span / 2 + 0.7; d < span / 2; d += 1.4) {
        addBeam(
          0.02,
          0.004,
          0,
          width - 0.2,
          trimMat,
          (d + span / 2) / span,
          (d + 0.7 + span / 2) / span,
          6,
        );
      }
    }

    // Continuous soffit flanges just under the deck edges.
    for (const s of [-1, 1]) {
      addBeam(
        0.22,
        -(deckThickness - 0.01),
        s * (width / 2 - 0.55),
        0.9,
        soffitMat,
        0,
        1,
        48,
      );
    }

    // Concrete abutments seating into both banks, with cap stones.
    const riverBottom = -2.4;
    for (const endSign of [-1, 1]) {
      const ax = endSign * (span / 2 - 0.6);
      const abAlong = 4.2;
      const abAcross = width + 2.6;
      const abTop = endY;
      const abH = abTop - riverBottom;
      const abutment = new THREE.Mesh(new THREE.BoxGeometry(abAlong, abH, abAcross), structMat);
      abutment.position.set(ax, (abTop + riverBottom) / 2, 0);
      abutment.castShadow = true;
      abutment.receiveShadow = true;
      bridgeGroup.add(abutment);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(abAlong + 0.25, 0.14, abAcross + 0.25),
        capMat,
      );
      cap.position.set(ax, abTop - 0.07, 0);
      cap.castShadow = true;
      cap.receiveShadow = true;
      bridgeGroup.add(cap);
    }

    // Tapered piers with capitals, footings and cross beams at 1/4 and 3/4 span.
    const pierScale = isMain ? 1 : 0.78;
    for (const pt of [0.25, 0.75]) {
      const along = -span / 2 + pt * span;
      const top = deckUnderside(pt) + 0.02;
      for (const s of [-1, 1]) {
        const lat = s * width * 0.3;
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(
            0.42 * pierScale,
            0.6 * pierScale,
            top - riverBottom,
            10,
          ),
          structMat,
        );
        col.position.set(along, (top + riverBottom) / 2, lat);
        col.castShadow = true;
        col.receiveShadow = true;
        bridgeGroup.add(col);

        const capital = new THREE.Mesh(
          new THREE.BoxGeometry(1.5 * pierScale, 0.45, 1.5 * pierScale),
          capMat,
        );
        capital.position.set(along, top - 0.225, lat);
        capital.castShadow = true;
        capital.receiveShadow = true;
        bridgeGroup.add(capital);

        const footing = new THREE.Mesh(
          new THREE.BoxGeometry(2.2 * pierScale, 0.6, 2.2 * pierScale),
          capMat,
        );
        footing.position.set(along, riverBottom + 0.3, lat);
        footing.castShadow = true;
        footing.receiveShadow = true;
        bridgeGroup.add(footing);
      }
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(1.4 * pierScale, 0.5, width * 0.62),
        capMat,
      );
      cross.position.set(along, top - 0.26, 0);
      cross.castShadow = true;
      cross.receiveShadow = true;
      bridgeGroup.add(cross);
    }

    if (orientation === 'ns') {
      addSurfaceCollider(bx - width / 2 + 0.2, bz, 0.7, span, 2.5, 'Brückengeländer');
      addSurfaceCollider(bx + width / 2 - 0.2, bz, 0.7, span, 2.5, 'Brückengeländer');
      addExclusionBox(bx, bz, width + 3.0, span + 2.5);
    } else {
      addSurfaceCollider(bx, bz - width / 2 + 0.2, span, 0.7, 2.5, 'Brückengeländer');
      addSurfaceCollider(bx, bz + width / 2 - 0.2, span, 0.7, 2.5, 'Brückengeländer');
      addExclusionBox(bx, bz, span + 2.5, width + 3.0);
    }
    mergeGroupStaticMeshes(bridgeGroup);
    surfaceGroup.add(bridgeGroup);
  };

  OAKBRIDGE_BRIDGES.forEach((b) => {
    buildBridge(b);
  });

  // No river or harbor invisible barriers — players can walk freely to shorelines and bridges

  const scaleGeometryUVs = (geo: THREE.BufferGeometry, su: number, sv: number) => {
    const uv = geo.attributes.uv;
    if (!uv) return geo;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
    uv.needsUpdate = true;
    return geo;
  };

  // --- HELPER: DETAILED COMMERCIAL & MUNICIPAL BUILDING BUILDER ---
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

    const trimMat = getColorMat('shopTrim', opts.trimColor ?? 0x27272a, {
      roughness: 0.58,
      metalness: 0.16,
    });

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.42, 0.42, opts.d + 0.42),
      stoneWallMat,
    );
    plinth.position.y = 0.21;
    plinth.receiveShadow = true;
    g.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(opts.w, opts.h, opts.d), opts.wallMat);
    body.position.y = 0.42 + opts.h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Belt course & corner pilasters
    const pilasterGeo = new THREE.BoxGeometry(0.46, opts.h + 0.12, 0.46);
    [
      [-opts.w / 2, -opts.d / 2],
      [opts.w / 2, -opts.d / 2],
      [-opts.w / 2, opts.d / 2],
      [opts.w / 2, opts.d / 2],
    ].forEach(([px, pz]) => {
      const pil = new THREE.Mesh(pilasterGeo, stoneWallMat);
      pil.position.set(px, 0.42 + opts.h / 2, pz);
      g.add(pil);
    });

    if ((opts.stories ?? 1) >= 2) {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(opts.w + 0.22, 0.18, opts.d + 0.22), sillMat);
      belt.position.y = 3.55;
      g.add(belt);
    }

    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.6, 0.36, opts.d + 0.6),
      trimMat,
    );
    cornice.position.y = 0.42 + opts.h + 0.12;
    cornice.castShadow = true;
    g.add(cornice);

    // Parapet coping & textured roof deck
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.32, 0.35, opts.d + 0.32),
      stoneWallMat,
    );
    parapet.position.y = 0.42 + opts.h + 0.38;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w - 0.3, 0.22, opts.d - 0.3),
      getColorMat('shingle', opts.roofColor, { map: shingleTex, roughness: 0.78 }),
    );
    roof.position.y = 0.42 + opts.h + 0.48;
    g.add(parapet, roof);

    // Rooftop HVAC & exhaust vent
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.78, 1.25),
      hvacBodyMat,
    );
    hvac.position.set(opts.w * 0.22, 0.42 + opts.h + 0.94, -opts.d * 0.18);
    const hvacFan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.08, 10),
      darkTrimMat,
    );
    hvacFan.position.set(opts.w * 0.22, 0.42 + opts.h + 1.35, -opts.d * 0.18);
    g.add(hvac, hvacFan);

    const signDir = opts.signFace === 'north' ? -1 : 1;
    const faceZ = signDir * (opts.d / 2 + 0.05);

    // Glazed double entrance door + step + brass handles
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.8), stoneWallMat);
    step.position.set(0, 0.12, faceZ + signDir * 0.38);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.55, 0.18), darkTrimMat);
    doorFrame.position.set(0, 1.48, faceZ);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.1, 0.2), windowGlassMat);
    doorGlass.position.set(0, 1.54, faceZ);
    const doorPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.45, 0.22), darkTrimMat);
    doorPost.position.set(0, 1.48, faceZ);
    [-0.14, 0.14].forEach((hx) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.08), brassMat);
      handle.position.set(hx, 1.35, faceZ + signDir * 0.12);
      g.add(handle);
    });
    g.add(step, doorFrame, doorGlass, doorPost);

    // Framed multi-pane windows with stone sills & mullions on front + back + sides
    const stories = opts.stories ?? 1;
    for (let s = 0; s < stories; s++) {
      const wy = 2.08 + s * 3.05;
      [-opts.w * 0.31, opts.w * 0.31].forEach((wx) => {
        [faceZ, -faceZ].forEach((wz, sideIdx) => {
          const outDir = sideIdx === 0 ? signDir : -signDir;
          const frame = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.58, 0.14), darkTrimMat);
          frame.position.set(wx, wy, wz);
          const win = new THREE.Mesh(
            new THREE.BoxGeometry(1.75, 1.3, 0.18),
            s === 0 && sideIdx === 0 ? warmWindowMat : windowGlassMat,
          );
          win.position.set(wx, wy, wz);
          const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.35, 0.2), darkTrimMat);
          mullion.position.set(wx, wy, wz);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.12, 0.26), sillMat);
          sill.position.set(wx, wy - 0.82, wz + outDir * 0.06);
          g.add(frame, win, mullion, sill);
        });
      });
      if (opts.d >= 8) {
        [-opts.w / 2 - 0.04, opts.w / 2 + 0.04].forEach((sx, sIdx) => {
          const outX = sIdx === 0 ? -1 : 1;
          [-opts.d * 0.24, opts.d * 0.24].forEach((sz) => {
            const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.48, 1.88), darkTrimMat);
            sFrame.position.set(sx, wy, sz);
            const sWin = new THREE.Mesh(
              new THREE.BoxGeometry(0.18, 1.22, 1.58),
              s === 0 ? warmWindowMat : windowGlassMat,
            );
            sWin.position.set(sx, wy, sz);
            const sSill = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 2.04), sillMat);
            sSill.position.set(sx + outX * 0.06, wy - 0.78, sz);
            g.add(sFrame, sWin, sSill);
          });
        });
      }
    }

    if (opts.awningColor !== undefined) {
      const awMat = getColorMat('awning', opts.awningColor, { roughness: 0.7 });
      const awning = new THREE.Mesh(new THREE.BoxGeometry(opts.w * 0.74, 0.16, 1.65), awMat);
      awning.position.set(0, 2.98, faceZ + signDir * 0.78);
      awning.rotation.x = signDir * 0.26;
      const valance = new THREE.Mesh(new THREE.BoxGeometry(opts.w * 0.74, 0.24, 0.06), awMat);
      valance.position.set(0, 2.66, faceZ + signDir * 1.54);
      g.add(awning, valance);

      [-opts.w * 0.3, opts.w * 0.3].forEach((rx) => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.65, 6), darkTrimMat);
        rod.position.set(rx, 3.35, faceZ + signDir * 0.7);
        rod.rotation.x = signDir * -0.95;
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
      signMesh.position.set(0, opts.h - 0.18, faceZ + signDir * 0.18);
      if (opts.signFace === 'north') signMesh.rotation.y = Math.PI;
      g.add(signMesh);
    }

    mergeGroupStaticMeshes(g);
    surfaceGroup.add(g);
    addSurfaceCollider(opts.x, opts.z, opts.w, opts.d, opts.h + 1, opts.signTitle, rotY);
  };

  const chimneyBrickMat = new THREE.MeshStandardMaterial({ map: brickRedTex, roughness: 0.85 });
  const houseWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0 });
  const houseBrassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.8, metalness: 0.1 });

  // --- REWORKED SUBURBAN HOUSES (Textured Plaster, Pitched Gable Shingle Roof, Porch, 360° Windows, Chimneys & Planters) ---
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

    const wallMat = getColorMat('houseWall', wallHex, {
      map: plasterTex,
      roughness: 1.0,
    });
    const roofMat = getColorMat('houseRoof', roofHex, {
      map: shingleTex,
      roughness: 1.0,
    });
    const whiteMat = houseWhiteMat;
    const shutterMat = getColorMat('houseShutter', roofHex, { roughness: 1.0 });
    const brassMat = houseBrassMat;
    const hw = 10.6 * scale;
    const hh = 5.8 * scale;
    const hd = 8.6 * scale;
    const roofH = 2.9 * scale;
    const eaveY = 0.38 + hh;

    // Stone foundation plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(hw + 0.38, 0.4, hd + 0.38),
      stoneWallMat,
    );
    plinth.position.y = 0.2;
    plinth.receiveShadow = true;

    // Plaster walls + corner trim boards
    const base = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), wallMat);
    base.position.y = 0.4 + hh / 2;
    base.castShadow = true;
    base.receiveShadow = true;

    const cornerGeo = new THREE.BoxGeometry(0.24 * scale, hh + 0.08, 0.24 * scale);
    [
      [-hw / 2, -hd / 2],
      [hw / 2, -hd / 2],
      [-hw / 2, hd / 2],
      [hw / 2, hd / 2],
    ].forEach(([cx, cz]) => {
      const cb = new THREE.Mesh(cornerGeo, whiteMat);
      cb.position.set(cx, 0.4 + hh / 2, cz);
      hGroup.add(cb);
    });

    // Solid triangular gable end walls closing the pitched roof
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-hd / 2, 0);
    gableShape.lineTo(0, roofH - 0.05);
    gableShape.lineTo(hd / 2, 0);
    gableShape.closePath();
    const gableGeo = scaleGeometryUVs(
      new THREE.ExtrudeGeometry(gableShape, { depth: hw, bevelEnabled: false }),
      0.16,
      0.16,
    );
    gableGeo.translate(0, 0, -hw / 2);
    gableGeo.rotateY(Math.PI / 2);
    const gableMesh = new THREE.Mesh(gableGeo, wallMat);
    gableMesh.position.y = eaveY;
    gableMesh.castShadow = true;
    gableMesh.receiveShadow = true;

    // Extruded beveled pitched shingle roof with overhanging eaves
    const overX = 0.55 * scale;
    const overZ = 0.65 * scale;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-hd / 2 - overZ, -0.18 * scale);
    roofShape.lineTo(0, roofH + 0.12 * scale);
    roofShape.lineTo(hd / 2 + overZ, -0.18 * scale);
    roofShape.lineTo(hd / 2 + overZ, -0.36 * scale);
    roofShape.lineTo(0, roofH - 0.06 * scale);
    roofShape.lineTo(-hd / 2 - overZ, -0.36 * scale);
    roofShape.closePath();
    const roofGeo = scaleGeometryUVs(
      new THREE.ExtrudeGeometry(roofShape, {
        depth: hw + overX * 2,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.04,
        bevelThickness: 0.04,
      }),
      0.22,
      0.22,
    );
    roofGeo.translate(0, 0, -(hw + overX * 2) / 2);
    roofGeo.rotateY(Math.PI / 2);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = eaveY + 0.08 * scale;
    roof.castShadow = true;
    roof.receiveShadow = true;

    // Roof fascia & front/rear rain gutters + vertical downspout
    [-hd / 2 - overZ * 0.92, hd / 2 + overZ * 0.92].forEach((gz) => {
      const gutter = new THREE.Mesh(
        new THREE.BoxGeometry(hw + overX * 2.04, 0.11 * scale, 0.12 * scale),
        darkTrimMat,
      );
      gutter.position.set(0, eaveY - 0.2 * scale, gz);
      hGroup.add(gutter);
    });
    const downspout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 * scale, 0.055 * scale, hh, 6),
      darkTrimMat,
    );
    downspout.position.set(-hw / 2 + 0.18 * scale, 0.4 + hh / 2, hd / 2 + 0.09 * scale);
    hGroup.add(downspout);

    // Brick Chimney + Stone Crown
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.95 * scale, 2.75 * scale, 0.95 * scale),
      chimneyBrickMat,
    );
    chimney.position.set(2.7 * scale, eaveY + 1.55 * scale, -1.6 * scale);
    const chimneyCap = new THREE.Mesh(
      new THREE.BoxGeometry(1.16 * scale, 0.16 * scale, 1.16 * scale),
      stoneWallMat,
    );
    chimneyCap.position.set(2.7 * scale, eaveY + 2.95 * scale, -1.6 * scale);

    // Covered Front Porch with stone steps, planked wood deck, columns, railings & lantern
    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(4.4 * scale, 0.34, 1.6 * scale),
      woodDeckMat,
    );
    porch.position.set(0, 0.17, hd / 2 + 0.8 * scale);
    porch.receiveShadow = true;

    const porchStep = new THREE.Mesh(
      new THREE.BoxGeometry(2.0 * scale, 0.18, 0.55 * scale),
      stoneWallMat,
    );
    porchStep.position.set(0, 0.09, hd / 2 + 1.72 * scale);

    const porchRoof = new THREE.Mesh(
      new THREE.BoxGeometry(4.75 * scale, 0.22 * scale, 1.85 * scale),
      roofMat,
    );
    porchRoof.position.set(0, 3.05 * scale, hd / 2 + 0.85 * scale);
    porchRoof.rotation.x = 0.18;

    const porchTrim = new THREE.Mesh(
      new THREE.BoxGeometry(4.8 * scale, 0.12 * scale, 0.12 * scale),
      whiteMat,
    );
    porchTrim.position.set(0, 2.86 * scale, hd / 2 + 1.72 * scale);

    [-1.95 * scale, 1.95 * scale].forEach((px) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.18 * scale, 2.55 * scale, 0.18 * scale),
        whiteMat,
      );
      post.position.set(px, 0.34 + 1.28 * scale, hd / 2 + 1.48 * scale);
      hGroup.add(post);
    });
    [-1.4 * scale, 1.4 * scale].forEach((rx) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(1.1 * scale, 0.08 * scale, 0.08 * scale),
        whiteMat,
      );
      rail.position.set(rx, 0.96 * scale, hd / 2 + 1.48 * scale);
      hGroup.add(rail);
    });

    // Wood Front Door with brass knob + warm glowing lantern
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.48 * scale, 2.42 * scale, 0.16),
      whiteMat,
    );
    doorFrame.position.set(0, 0.38 + 1.21 * scale, hd / 2 + 0.05);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.24 * scale, 2.26 * scale, 0.2),
      woodDeckMat,
    );
    door.position.set(0, 0.38 + 1.13 * scale, hd / 2 + 0.06);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06 * scale, 6, 6), brassMat);
    knob.position.set(0.42 * scale, 0.38 + 1.1 * scale, hd / 2 + 0.19);
    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(0.18 * scale, 0.28 * scale, 0.18 * scale),
      lanternGlowMat,
    );
    lantern.position.set(1.0 * scale, 2.35 * scale, hd / 2 + 0.16);

    // Windows with shutters, white mullions, stone sills & flower planter boxes
    const buildHouseWindow = (
      wx: number,
      wy: number,
      wz: number,
      rotWindowY: number,
      isGround: boolean,
      withShutters: boolean,
    ) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotWindowY;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.86 * scale, 1.44 * scale, 0.14), whiteMat);
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(1.56 * scale, 1.16 * scale, 0.18),
        isGround ? warmWindowMat : windowGlassMat,
      );
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.07 * scale, 1.2 * scale, 0.2), whiteMat);
      const mullH = new THREE.Mesh(new THREE.BoxGeometry(1.6 * scale, 0.07 * scale, 0.2), whiteMat);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.04 * scale, 0.12 * scale, 0.24), stoneWallMat);
      sill.position.set(0, -0.74 * scale, 0.06);
      wg.add(frame, win, mullV, mullH, sill);

      if (withShutters) {
        [-1.14 * scale, 1.14 * scale].forEach((sx) => {
          const shutter = new THREE.Mesh(
            new THREE.BoxGeometry(0.38 * scale, 1.4 * scale, 0.08),
            shutterMat,
          );
          shutter.position.set(sx, 0, 0.04);
          wg.add(shutter);
        });
      }
      if (isGround && withShutters) {
        const planter = new THREE.Mesh(
          new THREE.BoxGeometry(1.72 * scale, 0.26 * scale, 0.28 * scale),
          woodDeckMat,
        );
        planter.position.set(0, -0.88 * scale, 0.16 * scale);
        const foliage = new THREE.Mesh(
          new THREE.BoxGeometry(1.56 * scale, 0.22 * scale, 0.22 * scale),
          planterFoliageMat,
        );
        foliage.position.set(0, -0.72 * scale, 0.16 * scale);
        wg.add(planter, foliage);
      }
      hGroup.add(wg);
    };

    [-3.15 * scale, 3.15 * scale].forEach((wx) => {
      [2.05 * scale, 4.45 * scale].forEach((wy, floorIdx) => {
        buildHouseWindow(wx, wy, hd / 2 + 0.04, 0, floorIdx === 0, true);
        buildHouseWindow(wx, wy, -hd / 2 - 0.04, Math.PI, floorIdx === 0, false);
      });
    });
    [-hw / 2 - 0.04, hw / 2 + 0.04].forEach((sx, sideIdx) => {
      const rY = sideIdx === 0 ? -Math.PI / 2 : Math.PI / 2;
      [-1.9 * scale, 1.9 * scale].forEach((sz) => {
        buildHouseWindow(sx, 2.05 * scale, sz, rY, true, false);
        buildHouseWindow(sx, 4.45 * scale, sz, rY, false, false);
      });
    });

    // Side AC condenser unit
    const acBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.48 * scale, 0.72 * scale, 0.82 * scale),
      acBoxMat,
    );
    acBox.position.set(hw / 2 + 0.26 * scale, 0.78 * scale, -1.2 * scale);

    hGroup.add(
      plinth,
      base,
      gableMesh,
      roof,
      chimney,
      chimneyCap,
      porch,
      porchStep,
      porchRoof,
      porchTrim,
      doorFrame,
      door,
      knob,
      lantern,
      acBox,
    );
    mergeGroupStaticMeshes(hGroup);
    surfaceGroup.add(hGroup);
    addSurfaceCollider(hx, hz, hw + 0.4, hd + 1.8, hh + 3.2, 'Wohnhaus', rotY);
  };

  // Shared materials across all 3 walk-in gas stations to cut duplicate shader programs
  const gasShopTileMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0 });
  const gasWallCreamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0 });
  const gasStoreGlassMat = new THREE.MeshStandardMaterial({
    color: 0x81d4fa,
    roughness: 0.4,
    metalness: 0.0,
    transparent: true,
    opacity: 0.45,
  });
  const gasDoorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
  const gasBollardMat = new THREE.MeshStandardMaterial({ color: 0xff9800, roughness: 1.0 });
  const gasKioskTrimMat = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 1.0 });
  const gasKioskAcMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 1.0, metalness: 0.0 });
  const gasShopBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const gasCoolerFrameMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 1.0, metalness: 0.0 });
  const gasCoolerBackGlowMat = new THREE.MeshStandardMaterial({
    color: 0x81d4fa,
    emissive: 0x03a9f4,
    emissiveIntensity: 0.6,
  });
  const gasColaRedMat = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 1.0 });
  const gasBeerGreenMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 1.0 });
  const gasShelfMat = new THREE.MeshStandardMaterial({ color: 0x546e7a, roughness: 1.0 });
  const gasBananaMat = new THREE.MeshStandardMaterial({ color: 0xffd600, roughness: 1.0 });
  const gasChipsMat = new THREE.MeshStandardMaterial({ color: 0xff9800, roughness: 1.0 });
  const gasCounterBaseMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 1.0 });
  const gasCounterTopMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0 });
  const gasPinkDonutMat = new THREE.MeshStandardMaterial({ color: 0xf06292, roughness: 1.0 });
  const gasChocoDonutMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 1.0 });
  const gasCigRackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const gasCigPackMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 });
  const gasCanopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0 });
  const gasCanopyRedMat = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 1.0 });
  const gasPillarMat = new THREE.MeshStandardMaterial({ color: 0xd5d8dc, metalness: 0.0, roughness: 1.0 });
  const gasPumpScreenMat = new THREE.MeshStandardMaterial({
    color: 0x4db6ac,
    emissive: 0x009688,
    emissiveIntensity: 0.7,
  });

  // --- COMPOSITE HERO LANDMARK BUILDERS (WALK-IN GAS STATIONS WITH CLERKS & SHELVES) ---
  const buildGasStation = (
    id: string,
    gx: number,
    gz: number,
    rotY: number,
    label: string,
    district: DistrictId,
    wealthClass: WealthTier,
    clerkName: string,
  ) => {
    const gs = new THREE.Group();
    gs.position.set(gx, 0, gz);
    gs.rotation.y = rotY;

    const pad = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.12, 12.6), concreteMat);
    pad.position.set(0, 0.06, 0.1);
    pad.receiveShadow = true;
    gs.add(pad);

    // Tiled interior shop floor (lx: -5.7..5.7, lz: -5.9..-0.9)
    const shopTileMat = gasShopTileMat;
    const shopFloor = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.08, 4.95), shopTileMat);
    shopFloor.position.set(0, 0.13, -3.4);
    shopFloor.receiveShadow = true;
    gs.add(shopFloor);

    const wallCreamMat = gasWallCreamMat;
    const storeGlassMat = gasStoreGlassMat;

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
    const welcomeMat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.03, 0.85), gasDoorMat);
    welcomeMat.position.set(0, 0.165, -0.95);
    gs.add(backWall, leftWall, rightWall, doorHeader, doorFrameL, doorFrameR, welcomeMat);

    // Low vehicle-blocking bollards outside doorway (1.86m clear walkway for people, stops Van)
    [-1.05, 1.05].forEach((bx) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.78, 8), gasBollardMat);
      b.position.set(bx, 0.48, -0.35);
      gs.add(b);
    });

    // Cutaway Shop Roof Group (hidden automatically when player walks inside)
    const roofGroup = new THREE.Group();
    const shopRoof = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.28, 5.2), wallCreamMat);
    shopRoof.position.set(0, 3.98, -3.4);
    shopRoof.castShadow = true;
    const kioskTrim = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.52, 5.4),
      gasKioskTrimMat,
    );
    kioskTrim.position.set(0, 4.24, -3.4);
    const kioskAc = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.65, 1.4),
      gasKioskAcMat,
    );
    kioskAc.position.set(2.8, 4.78, -3.6);
    roofGroup.add(shopRoof, kioskTrim, kioskAc);
    gs.add(roofGroup);

    // Interior Warm Ceiling Light (emissive fixture + pooled dynamic light)
    const shopBulb = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.08, 0.45),
      gasShopBulbMat,
    );
    shopBulb.position.set(0, 3.78, -3.3);
    gs.add(shopBulb);

    // --- INTERIOR FURNISHINGS & STOCKED PRODUCTS (Bier, Cola, Bananen, Chips, Donuts, Zigaretten) ---
    // 1. Back Wall Beverage Coolers (Bier & Cola) at lx = -2.6, lz = -5.25
    const coolerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.25, 0.8),
      gasCoolerFrameMat,
    );
    coolerFrame.position.set(-2.6, 1.25, -5.28);
    const coolerBackGlow = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 1.65, 0.06),
      gasCoolerBackGlowMat,
    );
    coolerBackGlow.position.set(-2.6, 1.38, -4.92);
    gs.add(coolerFrame, coolerBackGlow);
    // Cola cans & Beer bottles visible inside the cooler
    for (let cx = -3.9; cx <= -1.3; cx += 0.36) {
      const colaCan = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 8), gasColaRedMat);
      colaCan.position.set(cx, 1.72, -4.84);
      const beerBtl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.28, 8), gasBeerGreenMat);
      beerBtl.position.set(cx, 1.12, -4.84);
      gs.add(colaCan, beerBtl);
    }

    // 2. Center-Left Snack Gondola (Bananen & Chips) at lx = -2.8, lz = -3.1
    const snackShelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.48, 0.68), gasShelfMat);
    snackShelf.position.set(-2.8, 0.88, -3.1);
    [-3.5, -3.0, -2.5, -2.0].forEach((sx) => {
      const chipsBag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.16), gasChipsMat);
      chipsBag.position.set(sx, 1.78, -3.0);
      const bananaCrate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), gasBananaMat);
      bananaCrate.position.set(sx, 1.7, -3.22);
      gs.add(chipsBag, bananaCrate);
    });
    gs.add(snackShelf);

    // 3. Checkout Counter (Kasse & Donut-Vitrine) on Right at lx = 3.1, lz = -3.6
    const counterBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 1.05, 0.88),
      gasCounterBaseMat,
    );
    counterBase.position.set(3.1, 0.65, -3.6);
    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.12, 0.08, 0.96),
      gasCounterTopMat,
    );
    counterTop.position.set(3.1, 1.21, -3.6);
    const register = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.4), darkTrimMat);
    register.position.set(3.8, 1.41, -3.6);
    // Glass Donut Case + Pink & Chocolate Donuts
    const donutCase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.42, 0.54), storeGlassMat);
    donutCase.position.set(2.35, 1.46, -3.55);
    [2.1, 2.35, 2.6].forEach((dx, di) => {
      const donut = new THREE.Mesh(
        new THREE.TorusGeometry(0.08, 0.035, 8, 12),
        di % 2 === 0 ? gasPinkDonutMat : gasChocoDonutMat,
      );
      donut.rotation.x = Math.PI / 2;
      donut.position.set(dx, 1.32, -3.55);
      gs.add(donut);
    });
    // Cigarette Display Rack behind the clerk on back wall
    const cigRack = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.15, 0.35),
      gasCigRackMat,
    );
    cigRack.position.set(3.2, 1.65, -5.52);
    for (let cx = 2.3; cx <= 4.1; cx += 0.35) {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.25, 0.08), gasCigPackMat);
      pack.position.set(cx, 1.85, -5.32);
      gs.add(pack);
    }
    gs.add(counterBase, counterTop, register, donutCase, cigRack);

    const toWorld = (lx: number, lz: number): [number, number] => [
      gx + lx * Math.cos(rotY) + lz * Math.sin(rotY),
      gz - lx * Math.sin(rotY) + lz * Math.cos(rotY),
    ];

    // Working Gas Station Clerk NPC behind the counter (killable & 60s respawn)
    const workerId = `worker-${id}`;
    const [clerkWx, clerkWz] = toWorld(3.1, -4.55);
    const clerkRig = buildNPC(
      {
        skinHex: '#f1c7a4',
        shirtHex: '#b91c1c',
        pantsHex: '#18181b',
        hatHex: '#dc2626',
        hasStache: id === 'gas-west',
        wealthClass: 'middle',
      },
      anisotropy,
    );
    clerkRig.root.position.set(clerkWx, 0.17, clerkWz);
    clerkRig.root.rotation.set(0, rotY, 0);
    surfaceGroup.add(clerkRig.root);
    const clerkState = createRagdollState(clerkWx, clerkWz, rotY);
    clerkState.y = 0.17;
    pedestrians.push({
      id: workerId,
      name: clerkName,
      rig: clerkRig,
      waypoints: [new THREE.Vector2(clerkWx, clerkWz)],
      currentIdx: 0,
      pauseTimer: 0,
      ...clerkState,
      speed: 2.2,
      hits: 0,
      hitFlash: 0,
      state: 'walking',
      respawnTimer: 0,
      respawnActive: false,
      isShopWorker: true,
      spawnX: clerkWx,
      spawnY: 0.17,
      spawnZ: clerkWz,
      spawnYaw: rotY,
      vanImpactCooldown: 0,
      organs: generateNpcOrgans(wealthClass),
      wealthClass,
      homeDistrict: district,
    });

    // Tall wide forecourt canopy supported by steel pillars over 4 fuel pump islands
    const canopyMat = gasCanopyMat;
    const canopyRedMat = gasCanopyRedMat;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.5, 5.8), canopyMat);
    canopy.position.set(0, 4.7, 2.9);
    canopy.castShadow = true;
    const canopyBand = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.42, 6.0), canopyRedMat);
    canopyBand.position.set(0, 5.05, 2.9);
    gs.add(canopy, canopyBand);

    const signTex = createSignTexture(label, '#7f1d1d', '#fef2f2', '#f87171', anisotropy);
    const canopySign = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.9, 0.2),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0x450a0a, emissiveIntensity: 0.8 }),
    );
    canopySign.position.set(0, 4.95, 5.95);
    gs.add(canopySign);

    [-5.9, -3.35, 3.35, 5.9].forEach((px) => {
      [0.45, 5.35].forEach((pz) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 4.55, 8), gasPillarMat);
        col.position.set(px, 2.32, pz);
        gs.add(col);
      });
    });

    // Wide center walkway (lx: -1.175..+1.175) between pumps straight into shop entrance!
    [-4.6, -1.9, 1.9, 4.6].forEach((ix) => {
      const island = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.24, 1.15), concreteMat);
      island.position.set(ix, 0.18, 2.9);
      const pumpBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 1.55, 0.6),
        gasCanopyMat,
      );
      pumpBody.position.set(ix, 1.04, 2.9);
      const pumpTop = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.32, 0.66), canopyRedMat);
      pumpTop.position.set(ix, 1.94, 2.9);
      const pumpScreen = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.64), gasPumpScreenMat);
      pumpScreen.position.set(ix, 1.42, 2.9);
      gs.add(island, pumpBody, pumpTop, pumpScreen);
    });

    const [lightWx, lightWz] = toWorld(0, -3.2);
    dynamicLightSources.push({
      x: lightWx,
      y: 3.45,
      z: lightWz,
      color: 0xfef3c7,
      dayIntensity: 2.8,
      nightIntensity: 6.5,
      distance: 11,
      decay: 1.5,
    });

    mergeGroupStaticMeshes(roofGroup);
    mergeGroupStaticMeshes(gs, new Set([roofGroup]));
    surfaceGroup.add(gs);

    const addLocalCollider = (
      lx: number,
      lz: number,
      lw: number,
      ld: number,
      maxY: number,
      colLabel: string,
    ) => {
      const [wx, wz] = toWorld(lx, lz);
      addSurfaceCollider(wx, wz, lw, ld, maxY, colLabel, rotY);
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
      district,
      x: shopIx,
      y: 0,
      z: shopIz,
      radius: 2.9,
      shopLabel: label,
      workerId,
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

    const lowerStep = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.34, 12.6), stoneWallMat);
    lowerStep.position.set(0, 0.17, 0.7);
    const upperStep = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.34, 11.8), concreteMat);
    upperStep.position.set(0, 0.51, 0.45);
    const wallMat = new THREE.MeshStandardMaterial({
      map: plasterTex,
      color: 0xffffff,
      roughness: 1.0,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(15.0, 6.8, 10.2), wallMat);
    body.position.set(0, 3.7, -0.4);
    body.castShadow = true;
    body.receiveShadow = true;
    const roofBase = new THREE.Mesh(
      new THREE.BoxGeometry(15.7, 0.52, 10.9),
      new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 1.0 }),
    );
    roofBase.position.set(0, 7.35, -0.4);
    th.add(lowerStep, upperStep, body, roofBase);

    // 4 Neoclassical columns with plinths & capitals + extruded triangular pediment
    const colMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0 });
    [-4.2, -1.4, 1.4, 4.2].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 5.75, 10), colMat);
      col.position.set(cx, 3.6, 5.55);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.9), colMat);
      cap.position.set(cx, 6.62, 5.55);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.92), stoneWallMat);
      base.position.set(cx, 0.78, 5.55);
      th.add(col, cap, base);
    });
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-6.2, 0);
    pedShape.lineTo(0, 2.1);
    pedShape.lineTo(6.2, 0);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
      depth: 1.45,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
    });
    pedGeo.translate(0, 0, -0.725);
    const pediment = new THREE.Mesh(
      pedGeo,
      new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 1.0 }),
    );
    pediment.position.set(0, 6.95, 5.35);
    pediment.castShadow = true;
    th.add(pediment);

    // Clocktower cupola on roof + copper dome & spire
    const cupolaBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.0, 3.4), wallMat);
    cupolaBase.position.set(0, 9.4, -0.4);
    cupolaBase.castShadow = true;
    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 0.96, 0.16, 18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd600, emissiveIntensity: 0.5 }),    );
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0, 9.8, 1.35);
    const clockHand1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.06), darkTrimMat);
    clockHand1.position.set(0, 10.0, 1.45);
    const clockHand2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.06), darkTrimMat);
    clockHand2.position.set(0.18, 9.8, 1.45);
    const dome = new THREE.Mesh(
      new THREE.ConeGeometry(2.55, 2.95, 10),
      new THREE.MeshStandardMaterial({ color: 0x0d6e63, roughness: 1.0, metalness: 0.0 }),
    );
    dome.position.set(0, 12.85, -0.4);
    th.add(cupolaBase, clockFace, clockHand1, clockHand2, dome);

    const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.2), darkTrimMat);
    door.position.set(0, 2.0, 4.75);
    [-5.2, -2.8, 2.8, 5.2].forEach((wx) => {
      [2.2, 5.0].forEach((wy) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.72, 0.14), darkTrimMat);
        frame.position.set(wx, wy, 4.73);
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.48, 0.18), windowGlassMat);
        win.position.set(wx, wy, 4.75);
        th.add(frame, win);
      });
    });
    const signTex = createSignTexture('RATHAUS OAKBRIDGE', '#1e293b', '#f8fafc', '#eab308', anisotropy);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 1.05, 0.22),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0x1e293b, emissiveIntensity: 0.35 }),
    );
    sign.position.set(0, 6.2, 5.65);
    th.add(door, sign);

    mergeGroupStaticMeshes(th);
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
  // 1. DOWNTOWN (POLIZEI, RATHAUS, CAFÉ, KLAMOTTENLADEN)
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
    signTitle: 'KLAMOTTEN · CLOTHES',
    signBg: '#1e1b4b',
    signFg: '#fdf2f8',
    signAccent: '#c084fc',
    awningColor: 0x9333ea,
    stories: 2,
  });
  const clothesNeonTex = createSignTexture('CLOTHES', '#2e1065', '#f3e8ff', '#c084fc', anisotropy);
  const clothesNeon = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.35, 0.28),
    new THREE.MeshStandardMaterial({
      map: clothesNeonTex,
      emissive: 0x9333ea,
      emissiveIntensity: 0.85,
    }),
  );
  clothesNeon.position.set(16.0, 6.2, 14.3);
  surfaceGroup.add(clothesNeon);

  // =========================================================================
  // 2. NORTHWOOD (MOTEL, TANKSTELLE, WASSERTURM & WOHNHÄUSER)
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

  // Northwood Tankstelle (Walk-In Gas Station below Motel)
  buildGasStation(
    'gas-north',
    16.8,
    -79.0,
    Math.PI,
    'NORTHWOOD TANKSTELLE',
    'pinehurst',
    'poor',
    'Tankwart Kalle',
  );

  // North-West Water Tower (Wasserturm im Nordwesten wie auf der Karte)
  const wTower = new THREE.Group();
  wTower.position.set(-70, 0, -110);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x546e7a, metalness: 0.0, roughness: 1.0 });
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
    new THREE.MeshStandardMaterial({ color: 0x90a4ae, metalness: 0.0, roughness: 1.0 }),
  );
  tank.position.y = 10.2;
  tank.castShadow = true;
  const tankRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.1, 1.8, 14),
    new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 1.0 }),
  );
  tankRoof.position.y = 13.1;
  wTower.add(tank, tankRoof);
  surfaceGroup.add(wTower);
  addSurfaceCollider(-70, -110, 3.6, 3.6, 14, 'Wasserturm');

  // =========================================================================
  // WESTSIDE (KRANKENHAUS & TANKSTELLE)
  // =========================================================================
  buildShopBuilding({
    x: -82.0,
    z: -14.4,
    w: 12.5,
    h: 6.4,
    d: 10,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 }),
    roofColor: 0x475569,
    signTitle: 'KRANKENHAUS OAKBRIDGE',
    signBg: '#f8fafc',
    signFg: '#dc2626',
    signAccent: '#ef4444',
    stories: 2,
    rotY: Math.PI / 2,
  });
  // Prominent 3D Red Cross (+) emblem on Krankenhaus rooftop & front wall
  const redCrossMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const crossRoofH = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 1.1), redCrossMat);
  crossRoofH.position.set(-82.0, 6.95, -14.4);
  const crossRoofV = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 3.6), redCrossMat);
  crossRoofV.position.set(-82.0, 6.95, -14.4);
  const crossWallH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.65, 2.0), redCrossMat);
  crossWallH.position.set(-76.8, 4.9, -14.4);
  const crossWallV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.0, 0.65), redCrossMat);
  crossWallV.position.set(-76.8, 4.9, -14.4);
  surfaceGroup.add(crossRoofH, crossRoofV, crossWallH, crossWallV);
  // Keep the entire plaza, entrance and respawn area in front of the hospital clear of trees
  addExclusionBox(-69.5, -14.4, 24.0, 22.0);

  // Westside Tankstelle (Walk-In Gas Station)
  buildGasStation(
    'gas-west',
    -76.0,
    10.4,
    Math.PI / 2,
    'WESTSIDE TANKSTELLE',
    'maple_heights',
    'middle',
    'Tankwart Bruno',
  );

  // =========================================================================
  // 3. SOUTHBRIDGE (TANKSTELLE & CAFÉ INSIDE THE RIVER LOOP)
  // =========================================================================
  buildGasStation(
    'gas-south',
    -24.0,
    83.75,
    Math.PI,
    'SOUTHBRIDGE TANKSTELLE',
    'rustmill',
    'rich',
    'Tankwart Milo',
  );
  buildCafe(14.0, 84.2, Math.PI, 'CAFÉ AM FLUSS', 8.0);

  // =========================================================================
  // 4. OSTHAFEN (KAIMAUER, 3 PIERS, PORTALKRAN, SCHIFFE, LEUCHTTURM & HAFENYARD)
  // =========================================================================
  const harborIndustrialPad = new THREE.Mesh(new THREE.BoxGeometry(42, 0.06, 144), concreteMat);
  harborIndustrialPad.position.set(93.8, 0.03, 16);
  harborIndustrialPad.receiveShadow = true;
  surfaceGroup.add(harborIndustrialPad);
  addExclusionBox(94, 16, 44, 146);
  addExclusionBox(124.2, 16.5, 21.0, 148.0);
  addExclusionBox(144.0, -25.0, 32.0, 24.0);
  addExclusionBox(143.0, 23.0, 28.0, 24.0);
  addExclusionBox(141.0, 81.0, 22.0, 16.0);

  // East Harbor Waterfront Promenade (x = 125.4..132.2, z = -54..87) & Seawall
  {
    const promW = HARBOR_PROMENADE.maxX - HARBOR_PROMENADE.minX;
    const promD = HARBOR_PROMENADE.maxZ - HARBOR_PROMENADE.minZ;
    const promCx = (HARBOR_PROMENADE.minX + HARBOR_PROMENADE.maxX) / 2;
    const promCz = (HARBOR_PROMENADE.minZ + HARBOR_PROMENADE.maxZ) / 2;

    const promenadeGroup = new THREE.Group();
    const promSlab = new THREE.Mesh(new THREE.BoxGeometry(promW, 0.16, promD), cobbleMat);
    promSlab.position.set(promCx, HARBOR_PROMENADE.surfaceY - 0.08, promCz);
    promSlab.receiveShadow = true;
    promenadeGroup.add(promSlab);

    // Continuous underwater stone seawall + concrete quay coping along x = 132.2
    const seawallBody = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.48, promD + 1.0), stoneWallMat);
    seawallBody.position.set(132.2, -0.96, promCz);
    seawallBody.receiveShadow = true;
    const seawallCap = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.2, promD + 1.2), concreteMat);
    seawallCap.position.set(132.2, 0.18, promCz);
    seawallCap.receiveShadow = true;
    promenadeGroup.add(seawallBody, seawallCap);

    // Helper for crisp safety pipe-railings matching HARBOR_COLLIDERS
    const railSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.65 });
    const hazardYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.48, metalness: 0.18 });
    const bollardIronMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.6 });
    const addRailingSegment = (x1: number, z1: number, x2: number, z2: number, baseY: number) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) return;
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const ang = Math.atan2(dx, dz);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), railSteelMat);
      railTop.position.set(mx, baseY + 1.02, mz);
      railTop.rotation.y = ang;
      const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, len), railSteelMat);
      railMid.position.set(mx, baseY + 0.56, mz);
      railMid.rotation.y = ang;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, len), concreteMat);
      curb.position.set(mx, baseY + 0.09, mz);
      curb.rotation.y = ang;
      promenadeGroup.add(railTop, railMid, curb);
      const postCount = Math.max(2, Math.round(len / 3.4) + 1);
      for (let i = 0; i < postCount; i++) {
        const t = postCount === 1 ? 0.5 : i / (postCount - 1);
        const px = x1 + dx * t;
        const pz = z1 + dz * t;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.05, 0.09), darkTrimMat);
        post.position.set(px, baseY + 0.525, pz);
        promenadeGroup.add(post);
      }
    };

    // Waterfront quay railings (leaves 3 openings at z=-31.5..-18.5, 17.5..28.5, 77.5..84.5)
    addRailingSegment(131.95, -54.0, 131.95, -31.5, HARBOR_PROMENADE.surfaceY);
    addRailingSegment(131.95, -18.5, 131.95, 17.5, HARBOR_PROMENADE.surfaceY);
    addRailingSegment(131.95, 28.5, 131.95, 77.5, HARBOR_PROMENADE.surfaceY);
    addRailingSegment(131.95, 84.5, 131.95, 87.0, HARBOR_PROMENADE.surfaceY);
    addRailingSegment(125.4, -54.2, 132.0, -54.2, HARBOR_PROMENADE.surfaceY);
    addRailingSegment(125.4, 87.2, 132.0, 87.2, HARBOR_PROMENADE.surfaceY);

    // Cast-iron mooring bollards & quay lanterns along promenade
    for (let bz = -50; bz <= 82; bz += 12) {
      if ((bz > -33 && bz < -17) || (bz > 16 && bz < 30) || (bz > 76 && bz < 86)) continue;
      const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.52, 8), bollardIronMat);
      bBase.position.set(131.35, HARBOR_PROMENADE.surfaceY + 0.26, bz);
      const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.22, 0.14, 8), hazardYellowMat);
      bCap.position.set(131.35, HARBOR_PROMENADE.surfaceY + 0.56, bz);
      promenadeGroup.add(bBase, bCap);

      const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.2, 8), darkTrimMat);
      lampPole.position.set(126.4, HARBOR_PROMENADE.surfaceY + 2.1, bz);
      const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.35), lanternGlowMat);
      lampHead.position.set(126.75, HARBOR_PROMENADE.surfaceY + 4.15, bz);
      promenadeGroup.add(lampPole, lampHead);
    }

    mergeGroupStaticMeshes(promenadeGroup);
    surfaceGroup.add(promenadeGroup);

    // Helper for elevated pier ramp + deck slab + deep pilings
    const addPierPlatform = (
      targetGroup: THREE.Group,
      minX: number,
      maxX: number,
      minZ: number,
      maxZ: number,
      rampMinZ: number,
      rampMaxZ: number,
      deckMat: THREE.Material,
    ) => {
      const deckW = maxX - minX;
      const deckD = maxZ - minZ;
      const deckCx = (minX + maxX) / 2;
      const deckCz = (minZ + maxZ) / 2;
      const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.44, deckD), deckMat);
      deckMesh.position.set(deckCx, HARBOR_PIER_DECK_Y - 0.22, deckCz);
      deckMesh.receiveShadow = true;
      deckMesh.castShadow = true;
      targetGroup.add(deckMesh);

      // Sloped approach ramp x = 129.8..132.2 matching getHarborDeckHeightAt
      const rampLen = 2.4;
      const rampRise = HARBOR_PIER_DECK_Y - HARBOR_PROMENADE.surfaceY;
      const rampSlopeAngle = Math.atan2(rampRise, rampLen);
      const rampHyp = Math.hypot(rampLen, rampRise);
      const rampMesh = new THREE.Mesh(
        new THREE.BoxGeometry(rampHyp + 0.16, 0.22, rampMaxZ - rampMinZ),
        concreteMat,
      );
      rampMesh.position.set(
        131.0,
        (HARBOR_PROMENADE.surfaceY + HARBOR_PIER_DECK_Y) / 2 - 0.11,
        (rampMinZ + rampMaxZ) / 2,
      );
      rampMesh.rotation.z = rampSlopeAngle;
      rampMesh.receiveShadow = true;
      targetGroup.add(rampMesh);

      // Concrete/timber pilings into riverbed & rubber dock fenders along pier edges
      for (let px = minX + 1.5; px <= maxX - 1.0; px += 5.5) {
        for (let pz = minZ + 1.2; pz <= maxZ - 1.0; pz += 6.0) {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.55, 8), darkTrimMat);
          piling.position.set(px, -0.95, pz);
          targetGroup.add(piling);
        }
      }
    };

    const addPierRailing = (targetGroup: THREE.Group, x1: number, z1: number, x2: number, z2: number) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) return;
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const ang = Math.atan2(dx, dz);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), railSteelMat);
      topBar.position.set(mx, HARBOR_PIER_DECK_Y + 1.02, mz);
      topBar.rotation.y = ang;
      const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, len), railSteelMat);
      midBar.position.set(mx, HARBOR_PIER_DECK_Y + 0.56, mz);
      midBar.rotation.y = ang;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, len), hazardYellowMat);
      curb.position.set(mx, HARBOR_PIER_DECK_Y + 0.1, mz);
      curb.rotation.y = ang;
      targetGroup.add(topBar, midBar, curb);
      const posts = Math.max(2, Math.round(len / 3.4) + 1);
      for (let i = 0; i < posts; i++) {
        const t = posts === 1 ? 0.5 : i / (posts - 1);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.04, 0.1), darkTrimMat);
        post.position.set(x1 + dx * t, HARBOR_PIER_DECK_Y + 0.52, z1 + dz * t);
        targetGroup.add(post);
      }
    };

    // -----------------------------------------------------------------------
    // PIER 1: NORTH CARGO & PORTAL CRANE PIER (x=132.2..156, z=-35..-15)
    // -----------------------------------------------------------------------
    const cargoPierGroup = new THREE.Group();
    addPierPlatform(cargoPierGroup, 132.2, 156.0, -35.0, -15.0, -31.5, -18.5, concreteMat);
    addPierRailing(cargoPierGroup, 132.25, -35.0, 132.25, -31.5);
    addPierRailing(cargoPierGroup, 132.25, -18.5, 132.25, -15.0);
    addPierRailing(cargoPierGroup, 132.25, -34.78, 155.78, -34.78);
    addPierRailing(cargoPierGroup, 132.25, -15.22, 155.78, -15.22);
    addPierRailing(cargoPierGroup, 155.78, -34.78, 155.78, -15.22);

    // Crane steel rails embedded along cargo pier (z = -29.8 & z = -20.2)
    [-29.8, -20.2].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.12, 0.24), darkTrimMat);
      rail.position.set(144.2, HARBOR_PIER_DECK_Y + 0.06, rz);
      cargoPierGroup.add(rail);
    });

    // Rail-Mounted Portal Gantry Crane (4 legs at x=137.4/145.6, z=-29.8/-20.2; drivable/walkable center)
    const craneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.44, metalness: 0.38 });
    const craneYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.46, metalness: 0.32 });
    const craneLegCoords: [number, number][] = [
      [137.4, -29.8],
      [145.6, -29.8],
      [137.4, -20.2],
      [145.6, -20.2],
    ];
    craneLegCoords.forEach(([lx, lz]) => {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 1.05), darkTrimMat);
      bogie.position.set(lx, HARBOR_PIER_DECK_Y + 0.38, lz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.88, 10.6, 0.88), craneOrangeMat);
      leg.position.set(lx, HARBOR_PIER_DECK_Y + 5.7, lz);
      leg.castShadow = true;
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.9, 1.18), hazardYellowMat);
      bumper.position.set(lx, HARBOR_PIER_DECK_Y + 0.85, lz);
      cargoPierGroup.add(bogie, leg, bumper);
    });
    // Portal crossbeams + cantilevered jib extending over MS Oakbridge
    [-29.8, -20.2].forEach((lz) => {
      const gantrySide = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.9), craneOrangeMat);
      gantrySide.position.set(141.5, HARBOR_PIER_DECK_Y + 10.8, lz);
      gantrySide.scale.set(9.4, 1, 1);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.95, 0.72), craneYellowMat);
      boom.position.set(149.5, HARBOR_PIER_DECK_Y + 11.75, lz);
      boom.castShadow = true;
      cargoPierGroup.add(gantrySide, boom);
    });
    [-25.0].forEach((midZ) => {
      const bridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 10.6), craneOrangeMat);
      bridgeBeam.position.set(137.4, HARBOR_PIER_DECK_Y + 10.8, midZ);
      const bridgeBeamE = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 10.6), craneOrangeMat);
      bridgeBeamE.position.set(145.6, HARBOR_PIER_DECK_Y + 10.8, midZ);
      const catwalk = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.25, 2.2), darkTrimMat);
      catwalk.position.set(141.5, HARBOR_PIER_DECK_Y + 11.2, midZ);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.3, 2.4), craneOrangeMat);
      cab.position.set(148.2, HARBOR_PIER_DECK_Y + 10.1, -22.2);
      const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.66, 1.15, 2.1), windowGlassMat);
      cabGlass.position.set(148.2, HARBOR_PIER_DECK_Y + 10.2, -22.2);
      // Trolley + steel hoist cables + suspended teal container over the water gap
      const trolley = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 10.2), darkTrimMat);
      trolley.position.set(158.8, HARBOR_PIER_DECK_Y + 11.7, midZ);
      const spreader = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.45, 7.1), hazardYellowMat);
      spreader.position.set(158.8, 7.4, -24.5);
      for (const [cxOff, czOff] of [[-1.1, -3.1], [1.1, -3.1], [-1.1, 3.1], [1.1, 3.1]]) {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.4, 6), darkTrimMat);
        cable.position.set(158.8 + cxOff, 9.65, -24.5 + czOff);
        cargoPierGroup.add(cable);
      }
      const slungCont = new THREE.Mesh(
        new THREE.BoxGeometry(2.55, 2.6, 6.8),
        getColorMat('slung', 0x0f766e, { roughness: 0.58, metalness: 0.28 }),
      );
      slungCont.position.set(158.8, 5.9, -24.5);
      cargoPierGroup.add(bridgeBeam, bridgeBeamE, catwalk, cab, cabGlass, trolley, spreader, slungCont);
    });

    // Pier stacked containers at (150.5, -29.8) & pallets at (150.8, -19.5)
    const addPierCont = (cx: number, cz: number, colorHex: number, stackY: number) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 2.65, 7.2),
        getColorMat('pcont', colorHex, { roughness: 0.6, metalness: 0.28 }),
      );
      box.position.set(cx, stackY + 1.325, cz);
      box.castShadow = true;
      cargoPierGroup.add(box);
      for (let rz = -3.0; rz <= 3.0; rz += 1.0) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(2.78, 2.55, 0.12), darkTrimMat);
        rib.position.set(cx, stackY + 1.325, cz + rz);
        cargoPierGroup.add(rib);
      }
    };
    addPierCont(150.5, -29.8, 0x1d4ed8, HARBOR_PIER_DECK_Y);
    addPierCont(150.5, -29.8, 0xb91c1c, HARBOR_PIER_DECK_Y + 2.65);

    for (let px = 0; px < 2; px++) {
      for (let pz = 0; pz < 2; pz++) {
        const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 1.3), woodDeckMat);
        pallet.position.set(150.15 + px * 1.3, HARBOR_PIER_DECK_Y + 0.1, -20.2 + pz * 1.45);
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.95, 1.1),
          getColorMat('crate', px === pz ? 0x92400e : 0x0369a1, { roughness: 0.72 }),
        );
        crate.position.set(150.15 + px * 1.3, HARBOR_PIER_DECK_Y + 0.68, -20.2 + pz * 1.45);
        crate.castShadow = true;
        cargoPierGroup.add(pallet, crate);
      }
    }

    mergeGroupStaticMeshes(cargoPierGroup);
    surfaceGroup.add(cargoPierGroup);

    // Moored Cargo Freighter MS Oakbridge at (163.5, -0.22, -22.5)
    {
      const ship = new THREE.Group();
      ship.position.set(163.5, -0.22, -22.5);
      const hullLowerMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
      const hullUpperMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.28 });
      const shipDeckMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 });
      const bridgeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });

      const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.6, 32.0), hullLowerMat);
      lowerHull.position.y = 0.65;
      const upperHull = new THREE.Mesh(new THREE.BoxGeometry(10.0, 2.2, 33.4), hullUpperMat);
      upperHull.position.y = 2.45;
      upperHull.castShadow = true;
      const bow = new THREE.Mesh(new THREE.ConeGeometry(5.1, 4.4, 4), hullUpperMat);
      bow.rotation.x = Math.PI / 2;
      bow.rotation.y = Math.PI / 4;
      bow.scale.set(1.0, 0.7, 0.68);
      bow.position.set(0, 2.2, 16.4);
      const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.22, 31.2), shipDeckMat);
      mainDeck.position.y = 3.55;

      // Deck cargo containers (2 layers)
      const shipContColors = [0xb45309, 0x0f766e, 0x1d4ed8, 0x9f1239, 0x3f6212, 0x475569];
      for (let row = 0; row < 3; row++) {
        for (let col = -1; col <= 1; col += 2) {
          const cz = 10.5 - row * 6.8;
          const cx = col * 1.9;
          const c1 = new THREE.Mesh(
            new THREE.BoxGeometry(2.6, 2.5, 6.1),
            getColorMat('scont', shipContColors[(row * 2 + (col > 0 ? 1 : 0)) % shipContColors.length], {
              roughness: 0.58,
              metalness: 0.25,
            }),
          );
          c1.position.set(cx, 4.9, cz);
          c1.castShadow = true;
          ship.add(c1);
          if (row < 2) {
            const c2 = new THREE.Mesh(
              new THREE.BoxGeometry(2.6, 2.5, 6.1),
              getColorMat('scont', shipContColors[(row + col + 3) % shipContColors.length], {
                roughness: 0.58,
                metalness: 0.25,
              }),
            );
            c2.position.set(cx, 7.4, cz);
            c2.castShadow = true;
            ship.add(c2);
          }
        }
      }

      // Aft 3-tier superstructure, bridge windows, funnel & radar mast
      const tier1 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.6, 6.2), bridgeWhiteMat);
      tier1.position.set(0, 4.9, -11.8);
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(7.8, 2.2, 5.0), bridgeWhiteMat);
      tier2.position.set(0, 7.2, -12.0);
      const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.8, 3.6), bridgeWhiteMat);
      bridgeDeck.position.set(0, 9.1, -11.5);
      const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(9.68, 0.72, 3.2), windowGlassMat);
      bridgeGlass.position.set(0, 9.25, -11.4);
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 2.8, 10), craneOrangeMat);
      funnel.position.set(0, 10.6, -13.6);
      const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 3.2, 8), darkTrimMat);
      radarMast.position.set(0, 11.4, -11.2);
      const radarBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.24), bridgeWhiteMat);
      radarBar.position.set(0, 12.7, -11.2);
      ship.add(
        lowerHull,
        upperHull,
        bow,
        mainDeck,
        tier1,
        tier2,
        bridgeDeck,
        bridgeGlass,
        funnel,
        radarMast,
        radarBar,
      );
      mergeGroupStaticMeshes(ship);
      surfaceGroup.add(ship);
    }

    // -----------------------------------------------------------------------
    // PIER 2: CENTRAL MARINA, HAFEN-KIOSK, FISCHKUTTER & SAILBOAT (z=13.5..32.5)
    // -----------------------------------------------------------------------
    const marinaPierGroup = new THREE.Group();
    addPierPlatform(marinaPierGroup, 132.2, 152.0, 13.5, 32.5, 17.5, 28.5, woodDeckMat);
    addPierRailing(marinaPierGroup, 132.25, 13.5, 132.25, 17.5);
    addPierRailing(marinaPierGroup, 132.25, 28.5, 132.25, 32.5);
    addPierRailing(marinaPierGroup, 132.25, 13.72, 151.78, 13.72);
    addPierRailing(marinaPierGroup, 132.25, 32.28, 151.78, 32.28);
    addPierRailing(marinaPierGroup, 151.78, 13.72, 151.78, 32.28);

    // Timber Hafen-Kiosk gazebo at (140.5, 16.5)
    {
      const kx = 140.5;
      const kz = 16.5;
      const kDeck = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.18, 2.9), darkTrimMat);
      kDeck.position.set(kx, HARBOR_PIER_DECK_Y + 0.09, kz);
      const kBase = new THREE.Mesh(
        new THREE.BoxGeometry(4.1, 2.1, 2.7),
        getColorMat('kiosk', 0x0f766e, { roughness: 0.72 }),
      );
      kBase.position.set(kx, HARBOR_PIER_DECK_Y + 1.15, kz);
      kBase.castShadow = true;
      const kCounter = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.14, 0.55), woodDeckMat);
      kCounter.position.set(kx, HARBOR_PIER_DECK_Y + 1.1, kz + 1.48);
      const kAwning = new THREE.Mesh(
        new THREE.BoxGeometry(4.65, 0.25, 3.4),
        getColorMat('kawk', 0x0284c7, { roughness: 0.62 }),
      );
      kAwning.position.set(kx, HARBOR_PIER_DECK_Y + 2.55, kz + 0.1);
      kAwning.castShadow = true;
      const kSignTex = createSignTexture('HAFEN KIOSK', '#0c4a6e', '#e0f2fe', '#38bdf8', anisotropy);
      const kSign = new THREE.Mesh(
        new THREE.BoxGeometry(3.3, 0.62, 0.16),
        new THREE.MeshStandardMaterial({ map: kSignTex, emissive: 0x0369a1, emissiveIntensity: 0.35 }),
      );
      kSign.position.set(kx, HARBOR_PIER_DECK_Y + 2.95, kz + 1.55);
      marinaPierGroup.add(kDeck, kBase, kCounter, kAwning, kSign);
    }

    // Ice Chests (147.8, 16.0) & Rope Spool + Crates (148.2, 29.8)
    const iceBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.95, 1.3),
      getColorMat('ice', 0xe2e8f0, { roughness: 0.45 }),
    );
    iceBox.position.set(147.8, HARBOR_PIER_DECK_Y + 0.475, 16.0);
    iceBox.castShadow = true;
    const ropeSpool = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.85, 10), woodDeckMat);
    ropeSpool.position.set(148.2, HARBOR_PIER_DECK_Y + 0.425, 29.8);
    const pierCrate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.85, 0.9), getColorMat('crate', 0x92400e, { roughness: 0.72 }));
    pierCrate.position.set(147.1, HARBOR_PIER_DECK_Y + 0.425, 29.8);
    marinaPierGroup.add(iceBox, ropeSpool, pierCrate);

    // Mooring bollards & lanterns along Central Marina Pier
    for (const [lx, lz] of [[136.0, 14.3], [146.5, 14.3], [136.0, 31.7], [146.5, 31.7]]) {
      const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.0, 8), darkTrimMat);
      lampPost.position.set(lx, HARBOR_PIER_DECK_Y + 1.5, lz);
      const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lanternGlowMat);
      lampGlow.position.set(lx, HARBOR_PIER_DECK_Y + 3.05, lz);
      marinaPierGroup.add(lampPost, lampGlow);
    }

    mergeGroupStaticMeshes(marinaPierGroup);
    surfaceGroup.add(marinaPierGroup);

    // Moored Fishing Trawler "Fischkutter Möwe" at (143.5, -0.22, 8.8)
    {
      const trawler = new THREE.Group();
      trawler.position.set(143.5, -0.22, 8.8);
      const kHullMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.52 });
      const kTrimMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
      const kCabMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48 });

      const kHull = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.85, 4.4), kHullMat);
      kHull.position.y = 0.85;
      kHull.castShadow = true;
      const kStripe = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.28, 4.5), kTrimMat);
      kStripe.position.y = 1.62;
      const kBow = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.0, 4), kHullMat);
      kBow.rotation.z = -Math.PI / 2;
      kBow.rotation.x = Math.PI / 4;
      kBow.position.set(5.9, 1.1, 0);
      const kDeck = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.16, 4.0), woodDeckMat);
      kDeck.position.y = 1.8;
      const kCab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 2.9), kCabMat);
      kCab.position.set(-2.6, 2.9, 0);
      kCab.castShadow = true;
      const kCabWin = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.72, 2.4), windowGlassMat);
      kCabWin.position.set(-2.6, 3.25, 0);
      const kMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.2, 8), darkTrimMat);
      kMast.position.set(1.2, 3.9, 0);
      const kBoom = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.14), kTrimMat);
      kBoom.position.set(2.9, 4.4, 0);
      kBoom.rotation.z = 0.22;
      trawler.add(kHull, kStripe, kBow, kDeck, kCab, kCabWin, kMast, kBoom);
      mergeGroupStaticMeshes(trawler);
      surfaceGroup.add(trawler);
    }

    // -----------------------------------------------------------------------
    // PIER 3: SOUTH BREAKWATER & OAKBRIDGE LIGHTHOUSE JETTY (z=75.5..86.5)
    // -----------------------------------------------------------------------
    const lighthousePierGroup = new THREE.Group();
    addPierPlatform(lighthousePierGroup, 132.2, 149.0, 75.5, 86.5, 77.5, 84.5, concreteMat);
    addPierRailing(lighthousePierGroup, 132.25, 75.5, 132.25, 77.5);
    addPierRailing(lighthousePierGroup, 132.25, 84.5, 132.25, 86.5);
    addPierRailing(lighthousePierGroup, 132.25, 75.75, 148.75, 75.75);
    addPierRailing(lighthousePierGroup, 132.25, 86.25, 148.75, 86.25);
    addPierRailing(lighthousePierGroup, 148.75, 75.75, 148.75, 86.25);

    // Riprap breakwater boulders flanking the South jetty
    const boulderCoords: [number, number, number][] = [
      [134.8, 74.0, 1.3],
      [139.2, 74.2, 1.15],
      [144.0, 74.1, 1.4],
      [149.8, 77.2, 1.25],
      [150.2, 81.5, 1.35],
      [149.6, 85.4, 1.2],
      [143.5, 87.8, 1.35],
      [136.5, 87.7, 1.25],
    ];
    boulderCoords.forEach(([bx, bz, bs], idx) => {
      const rockGeo = new THREE.IcosahedronGeometry(bs, 1);
      rockGeo.scale(1.25, 0.72, 1.1);
      const rock = new THREE.Mesh(rockGeo, stoneWallMat);
      rock.position.set(bx, -0.32, bz);
      rock.rotation.set(idx * 0.5, idx * 1.1, 0);
      lighthousePierGroup.add(rock);
    });

    // Oakbridge Lighthouse at (145.4, 81.0)
    {
      const lx = 145.4;
      const lz = 81.0;
      const lhWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
      const lhRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.52 });
      const lhPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 1.6, 12), stoneWallMat);
      lhPlinth.position.set(lx, HARBOR_PIER_DECK_Y + 0.8, lz);
      lhPlinth.castShadow = true;
      lighthousePierGroup.add(lhPlinth);

      // 5 alternating red & white tower bands
      for (let seg = 0; seg < 5; seg++) {
        const rBot = 1.92 - seg * 0.14;
        const rTop = 1.78 - seg * 0.14;
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(rTop, rBot, 2.3, 12),
          seg % 2 === 0 ? lhWhiteMat : lhRedMat,
        );
        band.position.set(lx, HARBOR_PIER_DECK_Y + 2.75 + seg * 2.3, lz);
        band.castShadow = true;
        lighthousePierGroup.add(band);
      }
      const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.38, 0.45, 12), darkTrimMat);
      gallery.position.set(lx, HARBOR_PIER_DECK_Y + 13.35, lz);
      const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.65, 12), windowGlassMat);
      lanternGlass.position.set(lx, HARBOR_PIER_DECK_Y + 14.4, lz);
      const beaconCore = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), lanternGlowMat);
      beaconCore.position.set(lx, HARBOR_PIER_DECK_Y + 14.4, lz);
      const lhCap = new THREE.Mesh(new THREE.ConeGeometry(1.32, 1.3, 12), lhRedMat);
      lhCap.position.set(lx, HARBOR_PIER_DECK_Y + 15.85, lz);
      lighthousePierGroup.add(gallery, lanternGlass, beaconCore, lhCap);

      dynamicLightSources.push({
        x: lx,
        y: HARBOR_PIER_DECK_Y + 14.5,
        z: lz,
        color: 0xfef08a,
        dayIntensity: 3.0,
        nightIntensity: 18.0,
        distance: 42,
        decay: 1.4,
      });
    }

    mergeGroupStaticMeshes(lighthousePierGroup);
    surfaceGroup.add(lighthousePierGroup);

    // -----------------------------------------------------------------------
    // CONTAINER YARD LOGISTICS (Hafenmeisterei, Dieseltank & Gabelstapler)
    // -----------------------------------------------------------------------
    {
      const yardProps = new THREE.Group();
      // Hafenmeisterei dispatch cabin at (95.4, 35.0)
      const hx = 95.4;
      const hz = 35.0;
      const hSlab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 4.6), concreteMat);
      hSlab.position.set(hx, 0.07, hz);
      const hWalls = new THREE.Mesh(
        new THREE.BoxGeometry(5.3, 3.1, 4.3),
        getColorMat('hmw', 0xcbd5e1, { roughness: 0.72 }),
      );
      hWalls.position.set(hx, 1.65, hz);
      hWalls.castShadow = true;
      const hWinE = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 2.8), windowGlassMat);
      hWinE.position.set(hx + 2.66, 1.9, hz);
      const hWinS = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 0.14), windowGlassMat);
      hWinS.position.set(hx, 1.9, hz + 2.16);
      const hRoof = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.34, 4.85), darkTrimMat);
      hRoof.position.set(hx, 3.35, hz);
      const hSignTex = createSignTexture('HAFENMEISTEREI', '#0f172a', '#f8fafc', '#38bdf8', anisotropy);
      const hSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.62, 3.6),
        new THREE.MeshStandardMaterial({ map: hSignTex, emissive: 0x0284c7, emissiveIntensity: 0.3 }),
      );
      hSign.position.set(hx + 2.72, 3.05, hz);
      yardProps.add(hSlab, hWalls, hWinE, hWinS, hRoof, hSign);

      // Harbor Diesel Fuel Skid at (95.0, 42.6)
      const fx = 95.0;
      const fz = 42.6;
      const fBase = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.22, 2.5), darkTrimMat);
      fBase.position.set(fx, 0.11, fz);
      const fTank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.88, 0.88, 3.4, 12),
        getColorMat('dtank', 0xeab308, { roughness: 0.45, metalness: 0.3 }),
      );
      fTank.rotation.z = Math.PI / 2;
      fTank.position.set(fx - 0.15, 1.15, fz);
      fTank.castShadow = true;
      const fPump = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.5, 0.65), getColorMat('dpump', 0xdc2626, { roughness: 0.45 }));
      fPump.position.set(fx + 1.55, 0.9, fz + 0.65);
      yardProps.add(fBase, fTank, fPump);

      // Yellow Dock Forklift at (101.8, 39.2)
      const gx = 101.8;
      const gz = 39.2;
      const fkBody = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 1.85), craneYellowMat);
      fkBody.position.set(gx, 0.68, gz - 0.35);
      fkBody.castShadow = true;
      const fkCab = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 1.25), darkTrimMat);
      fkCab.position.set(gx, 1.65, gz - 0.35);
      const fkMast = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.2, 0.18), darkTrimMat);
      fkMast.position.set(gx, 1.2, gz + 0.72);
      const fkForkL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.15), railSteelMat);
      fkForkL.position.set(gx - 0.34, 0.2, gz + 1.25);
      const fkForkR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.15), railSteelMat);
      fkForkR.position.set(gx + 0.34, 0.2, gz + 1.25);
      yardProps.add(fkBody, fkCab, fkMast, fkForkL, fkForkR);

      mergeGroupStaticMeshes(yardProps);
      surfaceGroup.add(yardProps);
    }

    // Register every harbor barrier, pier edge, crane leg, vessel, yard structure, and open container door
    buildHarborColliderAabbs().forEach((hc) => {
      surfaceColliders.push(hc);
      const cw = Math.abs(Math.cos(hc.rotY ?? 0)) * (hc.maxX - hc.minX) + Math.abs(Math.sin(hc.rotY ?? 0)) * (hc.maxZ - hc.minZ);
      const cd = Math.abs(Math.sin(hc.rotY ?? 0)) * (hc.maxX - hc.minX) + Math.abs(Math.cos(hc.rotY ?? 0)) * (hc.maxZ - hc.minZ);
      addExclusionBox(hc.cx ?? (hc.minX + hc.maxX) / 2, hc.cz ?? (hc.minZ + hc.maxZ) / 2, cw + 1.4, cd + 1.4);
    });
  }
  addExclusionBox(149, -22, 42, 42);
  addExclusionBox(147, 20, 34, 30);
  addExclusionBox(142, 81, 24, 18);

  // Werkstatt Ost (Walk-In & Drive-In Auto-Shop at (102.0, -39.25), 16.4m x 9.2m)
  {
    const ax = 102.0;
    const az = -39.25;
    const shop = new THREE.Group();
    shop.position.set(ax, 0, az);

    const shopSlabMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 });
    const bayFloorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 });
    const officeFloorMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.62 });
    const wallSteelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const yellowStripeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x713f12,
      emissiveIntensity: 0.25,
      roughness: 0.5,
    });
    const liftSteelMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.45 });
    const toolSteel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.8 });
    const shopGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.14,
      metalness: 0.2,
      transparent: true,
      opacity: 0.34,
    });

    // Concrete slab + smooth driveway apron linking South road (z=-32.5) straight into West garage bay
    const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.12, 9.2), shopSlabMat);
    baseSlab.position.set(0, 0.06, 0);
    baseSlab.receiveShadow = true;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.08, 3.0), asphaltMat);
    apron.position.set(-4.1, 0.04, 5.7);
    apron.receiveShadow = true;
    const bayFloor = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.04, 8.6), bayFloorMat);
    bayFloor.position.set(-4.1, 0.12, 0);
    bayFloor.receiveShadow = true;
    const officeFloor = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.05, 8.6), officeFloorMat);
    officeFloor.position.set(4.1, 0.125, 0);
    officeFloor.receiveShadow = true;
    shop.add(baseSlab, apron, bayFloor, officeFloor);

    // Yellow Van parking bay markings in West Garage Bay (lx: -7.2..-1.0, lz: -3.6..+3.6)
    [-6.6, -1.6].forEach((sx) => {
      const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 7.0), yellowStripeMat);
      sideStripe.position.set(sx, 0.15, 0.1);
      shop.add(sideStripe);
    });
    const backStripe = new THREE.Mesh(new THREE.BoxGeometry(5.16, 0.02, 0.18), yellowStripeMat);
    backStripe.position.set(-4.1, 0.15, -3.4);
    const frontStripe = new THREE.Mesh(new THREE.BoxGeometry(5.16, 0.02, 0.18), yellowStripeMat);
    frontStripe.position.set(-4.1, 0.15, 3.6);
    shop.add(backStripe, frontStripe);

    // Perimeter Walls (West Bay open on South for Van drive-in; East Room open on South for walking; interior archway at lx=0)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16.4, 4.35, 0.3), brickGrayMat);
    backWall.position.set(0, 2.22, -4.45);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.35, 9.2), brickGrayMat);
    westWall.position.set(-8.05, 2.22, 0);
    westWall.castShadow = true;
    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.35, 9.2), brickGrayMat);
    eastWall.position.set(8.05, 2.22, 0);
    eastWall.castShadow = true;
    shop.add(backWall, westWall, eastWall);

    // Interior divider wall (lx = 0) with 3.8m central archway connecting garage bay & mechanic office
    [-3.15, 3.15].forEach((dz) => {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.35, 2.4), wallSteelMat);
      seg.position.set(0, 2.22, dz);
      seg.castShadow = true;
      shop.add(seg);
    });
    const archHeader = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.1, 4.0), wallSteelMat);
    archHeader.position.set(0, 3.85, 0);
    shop.add(archHeader);

    // South Front Wall: West Garage Door Frame (lx: -7.5..-1.1 open, roll-up shutter tucked high) + East Shop Door & Window
    const garagePillarL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.35, 0.32), brickGrayMat);
    garagePillarL.position.set(-7.82, 2.22, 4.44);
    const garagePillarR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.35, 0.32), brickGrayMat);
    garagePillarR.position.set(-0.4, 2.22, 4.44);
    const garageHeader = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.9, 0.34), wallSteelMat);
    garageHeader.position.set(-4.3, 3.95, 4.44);
    const rolledDoor = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.42, 0.42), orangeMat);
    rolledDoor.position.set(-4.3, 3.45, 4.38);
    shop.add(garagePillarL, garagePillarR, garageHeader, rolledDoor);

    // East Shop Front (pedestrian doorway at lx: +2.1..+4.5, storefront glass at lx: +4.5..+7.9)
    const eastMidPillar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 4.35, 0.32), brickGrayMat);
    eastMidPillar.position.set(1.15, 2.22, 4.44);
    const eastDoorHeader = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.25, 0.32), brickGrayMat);
    eastDoorHeader.position.set(3.3, 3.78, 4.44);
    const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.1, 0.34), darkTrimMat);
    doorFrameL.position.set(2.12, 1.62, 4.44);
    const doorFrameR = doorFrameL.clone();
    doorFrameR.position.x = 4.48;
    const kneeEast = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.95, 0.28), brickGrayMat);
    kneeEast.position.set(6.25, 0.52, 4.44);
    const topEast = new THREE.Mesh(new THREE.BoxGeometry(3.45, 1.25, 0.28), brickGrayMat);
    topEast.position.set(6.25, 3.78, 4.44);
    const glassEast = new THREE.Mesh(new THREE.BoxGeometry(3.35, 2.15, 0.08), shopGlassMat);
    glassEast.position.set(6.25, 2.02, 4.44);
    shop.add(eastMidPillar, eastDoorHeader, doorFrameL, doorFrameR, kneeEast, topEast, glassEast);

    // Orange exterior trim band & WERKSTATT OST sign
    const trimBand = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.35, 0.14), orangeMat);
    trimBand.position.set(0, 4.32, 4.58);
    const autoSignTex = createSignTexture('WERKSTATT OST', '#18181b', '#f8fafc', '#f97316', anisotropy);
    const autoSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.05, 0.22),
      new THREE.MeshStandardMaterial({ map: autoSignTex, emissive: 0x431407, emissiveIntensity: 0.45 }),
    );
    autoSign.position.set(0, 5.1, 4.58);
    shop.add(trimBand, autoSign);

    // Garage Bay Props: 2-Post Hydraulic Lift Columns flanking bay + Tire Rack + Rolling Red Tool Chest
    [-7.35, -0.85].forEach((lx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.25, 0.34), liftSteelMat);
      post.position.set(lx, 1.72, 0.2);
      post.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.18), darkTrimMat);
      arm.position.set(lx + (lx < -4 ? 0.35 : -0.35), 0.3, 0.2);
      shop.add(post, arm);
    });
    const toolChest = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.15, 0.65), liftSteelMat);
    toolChest.position.set(-6.8, 0.68, -3.95);
    const toolTop = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 0.68), toolSteel);
    toolTop.position.set(-6.8, 1.29, -3.95);
    const tireRack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 0.65), darkTrimMat);
    tireRack.position.set(-2.4, 0.9, -3.95);
    shop.add(toolChest, toolTop, tireRack);
    [-3.1, -2.6, -2.1, -1.6].forEach((tx) => {
      const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), darkTrimMat);
      spareTire.rotation.z = Math.PI / 2;
      spareTire.position.set(tx, 1.2, -3.92);
      shop.add(spareTire);
    });

    // Mechanic Office Props: Counter (lx: +4.8, lz: -2.2), Diagnostic Screen, Spike Display Rack & Oil Drums
    const mechCounter = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.08, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }),
    );
    mechCounter.position.set(4.8, 0.66, -2.2);
    const mechCounterTop = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.08, 0.94), toolSteel);
    mechCounterTop.position.set(4.8, 1.24, -2.2);
    const diagMonitor = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.44, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xf97316, emissiveIntensity: 0.6 }),
    );
    diagMonitor.position.set(5.8, 1.5, -2.2);
    // Display spike bumper prototype on back wall of office
    const demoBar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.18, 0.18), toolSteel);
    demoBar.position.set(4.8, 1.85, -4.15);
    shop.add(mechCounter, mechCounterTop, diagMonitor, demoBar);
    [-0.75, -0.25, 0.25, 0.75].forEach((sx) => {
      const demoSpike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 6), toolSteel);
      demoSpike.rotation.x = Math.PI / 2;
      demoSpike.position.set(4.8 + sx, 1.85, -3.92);
      shop.add(demoSpike);
    });

    // Mechanic NPC ("Kfz-Meister Karl") standing behind the workshop counter (killable & 60s respawn)
    const mechanicWorkerId = 'worker-auto-shop-east';
    const mechWx = ax + 4.8;
    const mechWz = az - 3.25;
    const mechanicRig = buildNPC(
      {
        skinHex: '#e6b89c',
        shirtHex: '#ea580c',
        pantsHex: '#1e293b',
        hatHex: '#18181b',
        hasStache: true,
        wealthClass: 'middle',
      },
      anisotropy,
    );
    mechanicRig.root.position.set(mechWx, 0.15, mechWz);
    surfaceGroup.add(mechanicRig.root);
    const mechState = createRagdollState(mechWx, mechWz, 0);
    mechState.y = 0.15;
    pedestrians.push({
      id: mechanicWorkerId,
      name: 'Kfz-Meister Karl',
      rig: mechanicRig,
      waypoints: [new THREE.Vector2(mechWx, mechWz)],
      currentIdx: 0,
      pauseTimer: 0,
      ...mechState,
      speed: 2.2,
      hits: 0,
      hitFlash: 0,
      state: 'walking',
      respawnTimer: 0,
      respawnActive: false,
      isShopWorker: true,
      spawnX: mechWx,
      spawnY: 0.15,
      spawnZ: mechWz,
      spawnYaw: 0,
      vanImpactCooldown: 0,
      organs: generateNpcOrgans('middle'),
      wealthClass: 'middle',
      homeDistrict: 'hafenviertel',
    });

    // Interior ceiling lights + cutaway roof
    const bayBulb = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.08, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
    );
    bayBulb.position.set(-4.1, 4.25, 0);
    const officeBulb = bayBulb.clone();
    officeBulb.position.set(4.8, 4.25, 0);
    shop.add(bayBulb, officeBulb);
    dynamicLightSources.push({
      x: ax,
      y: 3.85,
      z: az,
      color: 0xfef3c7,
      dayIntensity: 8.5,
      nightIntensity: 10.0,
      distance: 16,
      decay: 1.35,
    });

    const roofGroup = new THREE.Group();
    const shopRoof = new THREE.Mesh(
      new THREE.BoxGeometry(16.7, 0.34, 9.5),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65 }),
    );
    shopRoof.position.set(0, 4.52, 0);
    shopRoof.castShadow = true;
    const roofRim = new THREE.Mesh(new THREE.BoxGeometry(16.9, 0.24, 9.7), orangeMat);
    roofRim.position.set(0, 4.74, 0);
    roofGroup.add(shopRoof, roofRim);
    mergeGroupStaticMeshes(roofGroup);
    shop.add(roofGroup);
    mergeGroupStaticMeshes(shop, new Set([roofGroup]));

    surfaceGroup.add(shop);

    // Colliders (keep West garage bay completely drivable and East shop walkable!)
    addSurfaceCollider(ax, az - 4.45, 16.4, 0.38, 4.8, 'Werkstatt Rückwand');
    addSurfaceCollider(ax - 8.05, az, 0.38, 9.2, 4.8, 'Werkstatt Westwand');
    addSurfaceCollider(ax + 8.05, az, 0.38, 9.2, 4.8, 'Werkstatt Ostwand');
    addSurfaceCollider(ax, az - 3.15, 0.34, 2.45, 4.8, 'Werkstatt Trennwand');
    addSurfaceCollider(ax, az + 3.15, 0.34, 2.45, 4.8, 'Werkstatt Trennwand');
    addSurfaceCollider(ax - 7.82, az + 4.44, 0.85, 0.42, 4.8, 'Werkstatt Torpfeiler');
    addSurfaceCollider(ax - 0.4, az + 4.44, 1.45, 0.42, 4.8, 'Werkstatt Torpfeiler');
    addSurfaceCollider(ax + 1.15, az + 4.44, 1.95, 0.42, 4.8, 'Werkstatt Frontwand');
    addSurfaceCollider(ax + 6.25, az + 4.44, 3.5, 0.42, 4.8, 'Werkstatt Schaufenster');
    // Interior bay/office obstacle colliders (leave center bay lx:-6.9..-1.3 clear for Van!)
    addSurfaceCollider(ax - 7.35, az + 0.2, 0.38, 0.46, 3.3, 'Hebebühne');
    addSurfaceCollider(ax - 0.85, az + 0.2, 0.38, 0.46, 3.3, 'Hebebühne');
    addSurfaceCollider(ax - 6.8, az - 3.95, 1.45, 0.72, 1.5, 'Werkzeugwagen');
    addSurfaceCollider(ax - 2.4, az - 3.95, 2.2, 0.72, 1.8, 'Reifenregal');
    addSurfaceCollider(ax + 4.8, az - 2.2, 3.45, 0.92, 1.5, 'Werkstatt-Theke');

    addExclusionBox(ax, az, 17.6, 11.4);

    // Cutaway roof hides when player walks OR drives Van inside Werkstatt Ost
    gasStationInteriors.push({
      minX: ax - 8.3,
      maxX: ax + 8.3,
      minZ: az - 4.7,
      maxZ: az + 4.7,
      roofGroup,
      hideInVehicle: true,
    });

    staticInteractables.push({
      id: 'auto-shop-east',
      type: 'auto_shop',
      title: 'Werkstatt Ost · Kfz-Meister',
      subtitle: 'Van in die Bucht fahren & Upgrades (z. B. Zacken) einbauen',
      district: 'hafenviertel',
      x: ax + 4.8,
      y: 0,
      z: az - 0.8,
      radius: 3.3,
      workerId: 'worker-auto-shop-east',
    });
  }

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
    const contMat = getColorMat('cont', colorHex, { roughness: 0.58, metalness: 0.28 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.75, 2.7), contMat);
    body.position.y = 1.375;
    body.castShadow = true;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(7.32, 2.78, 0.26), darkTrimMat);
    frame.position.set(0, 1.375, 0);
    cGroup.add(body, frame);
    // Corrugated steel side ribs + end lock bars
    for (let rx = -3.0; rx <= 3.0; rx += 0.85) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.62, 2.78), contMat);
      rib.position.set(rx, 1.375, 0);
      cGroup.add(rib);
    }
    [-3.58, 3.58].forEach((ex) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.55, 0.14), darkTrimMat);
      bar.position.set(ex, 1.375, -0.55);
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.55, 0.14), darkTrimMat);
      bar2.position.set(ex, 1.375, 0.55);
      cGroup.add(bar, bar2);
    });
    mergeGroupStaticMeshes(cGroup);
    surfaceGroup.add(cGroup);
    if (stackY === 0) {
      addSurfaceCollider(cx, cz, 7.2, 2.7, 5.6, 'Container', rotY);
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
  const yardStripeMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 });
  [-1.92, 1.92].forEach((sz) => {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 0.03, 0.14),
      yardStripeMat,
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
  const doorS = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.35, 2.0), openContMat);
  doorS.position.set(-6.15, 1.75, 2.95);
  doorS.rotation.y = -Math.PI * 0.34;

  // Dim industrial work bulb inside the open container
  const innerBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  innerBulb.position.set(0.8, 3.28, 0);
  dynamicLightSources.push({
    x: 104.8,
    y: 3.1,
    z: 54,
    color: 0xfbbf24,
    dayIntensity: 5.5,
    nightIntensity: 7.5,
    distance: 10,
    decay: 1.6,
  });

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
  );
  mergeGroupStaticMeshes(containerYard);
  surfaceGroup.add(containerYard);

  // Flanking closed shipping containers so the open container blends naturally into the harbor yard
  const addYardContainer = (cx: number, cz: number, colorHex: number, stackY = 0) => {
    const g = new THREE.Group();
    g.position.set(cx, stackY, cz);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 2.8, 3.2),
      getColorMat('ycont', colorHex, { roughness: 0.62, metalness: 0.28 }),
    );
    box.position.y = 1.4;
    box.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(11.3, 2.84, 0.3), darkTrimMat);
    band.position.y = 1.4;
    g.add(box, band);
    mergeGroupStaticMeshes(g);
    surfaceGroup.add(g);
  };
  addYardContainer(104, 49.8, 0xb45309, 0); // Rust-orange container North of open container
  addYardContainer(104, 58.2, 0x1e3a8a, 0); // Navy container South of open container
  addYardContainer(104, 58.2, 0x0f766e, 2.8); // Stacked teal container on top

  // Colliders leave x = 95..109.2, z = 51.9..56.1 (4.2m wide) open for the Van to drive right inside!
  addSurfaceCollider(104, 49.9, 11.8, 4.0, 5.5, 'Container');
  addSurfaceCollider(104, 58.1, 11.8, 4.0, 5.5, 'Container');
  addSurfaceCollider(109.6, 54, 0.9, 4.4, 4.0, 'Container-Rückwand');

  const bmEntranceSignTex = createSignTexture('SCHWARZMARKT-EINGANG', '#052e16', '#dcfce7', '#4ade80', anisotropy);
  const bmEntranceSignMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.9, 4.4),
    new THREE.MeshStandardMaterial({ map: bmEntranceSignTex, emissive: 0x16a34a, emissiveIntensity: 0.5 }),
  );
  bmEntranceSignMesh.position.set(98.4, 4.05, 54);
  surfaceGroup.add(bmEntranceSignMesh);

  staticInteractables.push({
    id: 'harbor-bm-door',
    type: 'sewer_enter',
    title: 'Schwarzmarkt-Eingang · Auto-Fahrstuhl',
    subtitle: 'Geheimer Aufzug nach unten (oder mit Van hineinfahren)',
    district: 'hafenviertel',
    x: 99.0,
    y: 0,
    z: 54,
    radius: 3.4,
    targetSpawn: { x: 15.0, y: -14, z: -62, yaw: -Math.PI / 2, underground: true },
  });

  // Moored Sailboat "Segelyacht" beside Central Marina Pier at (156.8, -0.22, 23.5)
  const boatMesh = new THREE.Group();
  boatMesh.position.set(156.8, -0.22, 23.5);
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -5.4);
  hullShape.lineTo(1.75, -4.4);
  hullShape.lineTo(1.92, 1.8);
  hullShape.lineTo(0, 5.6);
  hullShape.lineTo(-1.92, 1.8);
  hullShape.lineTo(-1.75, -4.4);
  hullShape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.15,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.14,
    bevelThickness: 0.18,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(
    hullGeo,
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.1, envMapIntensity: 1.25 }),
  );
  hull.position.y = 0.85;
  hull.castShadow = true;
  const sheerStripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.88, 0.18, 8.6),
    new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.4 }),
  );
  sheerStripe.position.set(0, 0.62, -0.4);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.14, 8.8), woodDeckMat);
  deck.position.set(0, 1.02, -0.2);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 1.15, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 }),
  );
  cabin.position.set(0, 1.62, -1.2);
  cabin.castShadow = true;
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.52, 2.7), windowGlassMat);
  cabinGlass.position.set(0, 1.72, -1.15);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 9.6, 8), darkTrimMat);
  mast.position.set(0, 5.8, 0.4);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 8), darkTrimMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 2.15, -1.75);
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(3.8, 0.35);
  sailShape.lineTo(0, 6.4);
  sailShape.closePath();
  const sail = new THREE.Mesh(
    new THREE.ExtrudeGeometry(sailShape, { depth: 0.06, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82 }),
  );
  sail.rotation.y = Math.PI / 2;
  sail.position.set(-0.03, 2.2, 0.35);
  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(-4.3, -0.2);
  jibShape.lineTo(0, 5.8);
  jibShape.closePath();
  const jibSail = new THREE.Mesh(
    new THREE.ExtrudeGeometry(jibShape, { depth: 0.05, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.82 }),
  );
  jibSail.rotation.y = Math.PI / 2;
  jibSail.position.set(-0.02, 2.0, 0.55);
  boatMesh.add(hull, sheerStripe, deck, cabin, cabinGlass, mast, boom, sail, jibSail);
  mergeGroupStaticMeshes(boatMesh);
  surfaceGroup.add(boatMesh);

  // --- WEST-WALDSTÜCK (Black Van Forest Track Clearing at x: -136..-112, z: 62..86) ---
  const clearingPad = new THREE.Mesh(new THREE.CircleGeometry(11, 20), dirtMat);
  clearingPad.rotation.x = -Math.PI / 2;
  clearingPad.position.set(-124, 0.03, 72);
  clearingPad.receiveShadow = true;
  const clearingRim = new THREE.Mesh(new THREE.RingGeometry(10.2, 11.8, 20), stoneWallMat);
  clearingRim.rotation.x = -Math.PI / 2;
  clearingRim.position.set(-124, 0.025, 72);
  clearingRim.receiveShadow = true;
  surfaceGroup.add(clearingPad, clearingRim);
  exclusionCircles.push({ x: -124, z: 72, radius: 11.4 });

  // Natural mossy boulders & stacked firewood logs along West-Waldstück clearing edge
  const spawnRocks: [number, number, number][] = [
    [-133.2, 65.5, 0.95],
    [-131.0, 63.4, 0.65],
    [-115.2, 64.0, 0.88],
    [-114.6, 80.5, 1.05],
    [-129.6, 82.8, 0.78],
  ];
  spawnRocks.forEach(([rx, rz, rs], ri) => {
    const rockGeo = new THREE.IcosahedronGeometry(rs, 1);
    rockGeo.scale(1.3, 0.74, 1.08);
    const rock = new THREE.Mesh(rockGeo, stoneWallMat);
    rock.position.set(rx, groundHeightAt(rx, rz, false) + rs * 0.25, rz);
    rock.rotation.set(ri * 0.4, ri * 1.3, ri * 0.2);
    rock.receiveShadow = true;
    surfaceGroup.add(rock);
  });
  const logGeo = new THREE.CylinderGeometry(0.14, 0.15, 1.45, 7);
  logGeo.rotateZ(Math.PI / 2);
  const barkPropMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.9 });
  for (let li = 0; li < 5; li++) {
    const row = li >= 3 ? 1 : 0;
    const col = li >= 3 ? li - 3 : li;
    const log = new THREE.Mesh(logGeo, barkPropMat);
    log.position.set(-131.6 + col * 0.28 + row * 0.14, 0.15 + row * 0.22, 82.9);
    surfaceGroup.add(log);
  }

  // Detailed timber forest cabin shed with pitched shingle roof & stacked firewood
  const shedGroup = new THREE.Group();
  shedGroup.position.set(-134, 0, 85);
  const shedPlinth = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.28, 4.1), stoneWallMat);
  shedPlinth.position.y = 0.14;
  const shedBody = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.7, 3.8), woodDeckMat);
  shedBody.position.y = 0.28 + 1.35;
  shedBody.castShadow = true;
  shedBody.receiveShadow = true;

  const shedRoofShape = new THREE.Shape();
  shedRoofShape.moveTo(-2.25, -0.05);
  shedRoofShape.lineTo(0, 1.35);
  shedRoofShape.lineTo(2.25, -0.05);
  shedRoofShape.lineTo(2.25, -0.18);
  shedRoofShape.lineTo(0, 1.2);
  shedRoofShape.lineTo(-2.25, -0.18);
  shedRoofShape.closePath();
  const shedRoofGeo = scaleGeometryUVs(
    new THREE.ExtrudeGeometry(shedRoofShape, { depth: 5.4, bevelEnabled: false }),
    0.25,
    0.25,
  );
  shedRoofGeo.translate(0, 0, -2.7);
  shedRoofGeo.rotateY(Math.PI / 2);
  const shedRoof = new THREE.Mesh(
    shedRoofGeo,
    getColorMat('shingle', 0x365314, { map: shingleTex, roughness: 0.82 }),
  );
  shedRoof.position.y = 2.98;
  shedRoof.castShadow = true;
  const shedDoor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.14), darkTrimMat);
  shedDoor.position.set(0, 1.28, 1.94);
  const shedWin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.14), warmWindowMat);
  shedWin.position.set(1.45, 1.75, 1.94);
  shedGroup.add(shedPlinth, shedBody, shedRoof, shedDoor, shedWin);
  mergeGroupStaticMeshes(shedGroup);
  surfaceGroup.add(shedGroup);
  addSurfaceCollider(-134, 85, 5.0, 4.0, 4.5, 'Waldhütte');

  // =========================================================================
  // SHARED REALISTIC 5-SPOKE ALLOY WHEEL & BRAKE ROTOR BUILDER
  // =========================================================================
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.86,
    metalness: 0.08,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd4d8de,
    roughness: 0.24,
    metalness: 0.88,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.42,
    metalness: 0.78,
  });
  interface WheelGeoSet {
    tireGeo: THREE.BufferGeometry;
    rimGeo: THREE.BufferGeometry;
    rotorGeo: THREE.BufferGeometry;
    alloyGeo: THREE.BufferGeometry;
  }
  const wheelGeoCache = new Map<string, WheelGeoSet>();

  const buildDetailedWheel = (radius: number, width: number): THREE.Mesh => {
    const cacheKey = `${radius.toFixed(3)}_${width.toFixed(3)}`;
    let cached = wheelGeoCache.get(cacheKey);
    if (!cached) {
      const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16);
      tireGeo.rotateZ(Math.PI / 2);

      const rimR = radius * 0.62;
      const rimGeo = new THREE.CylinderGeometry(rimR, rimR, width * 0.84, 14);
      rimGeo.rotateZ(Math.PI / 2);

      const rotorGeo = new THREE.CylinderGeometry(rimR * 0.76, rimR * 0.76, width * 0.56, 12);
      rotorGeo.rotateZ(Math.PI / 2);

      const lipGeo = new THREE.CylinderGeometry(rimR * 1.01, rimR * 1.01, width + 0.015, 14, 1, true);
      lipGeo.rotateZ(Math.PI / 2);
      const spokeBase = new THREE.BoxGeometry(width + 0.025, rimR * 1.82, radius * 0.11);
      const hubGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, width + 0.036, 10);
      hubGeo.rotateZ(Math.PI / 2);

      const alloyParts: THREE.BufferGeometry[] = [lipGeo.toNonIndexed(), hubGeo.toNonIndexed()];
      for (let si = 0; si < 5; si++) {
        const s = spokeBase.toNonIndexed();
        s.rotateX((si * Math.PI) / 5);
        alloyParts.push(s);
      }
      const alloyGeo = mergeGeometries(alloyParts, false) ?? lipGeo;
      lipGeo.dispose();
      spokeBase.dispose();
      hubGeo.dispose();
      for (const p of alloyParts) p.dispose();

      cached = { tireGeo, rimGeo, rotorGeo, alloyGeo };
      wheelGeoCache.set(cacheKey, cached);
    }

    const tire = new THREE.Mesh(cached.tireGeo, tireMat);
    const rimInner = new THREE.Mesh(cached.rimGeo, darkTrimMat);
    const rotor = new THREE.Mesh(cached.rotorGeo, rotorMat);
    const alloyMesh = new THREE.Mesh(cached.alloyGeo, alloyMat);
    tire.add(rimInner, rotor, alloyMesh);
    return tire;
  };

  const carShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });

  // =========================================================================
  // PLAYER'S OWN DRIVEABLE BLACK VAN ("Schwarzer Van")
  // =========================================================================
  const buildPlayerBlackVan = (vx: number, vz: number, vyaw: number): PlayerVanRig => {
    const van = new THREE.Group();
    van.position.set(vx, 0, vz);
    van.rotation.y = vyaw;

    const bodyPivot = new THREE.Group();
    van.add(bodyPivot);

    const vanPaint = new THREE.MeshStandardMaterial({
      color: 0x2b313c,
      roughness: 0.34,
      metalness: 0.38,
      envMapIntensity: 1.45,
    });
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x3b4250, roughness: 0.62, metalness: 0.25 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9, envMapIntensity: 1.35 });
    const tintGlassMat = new THREE.MeshStandardMaterial({
      color: 0x1d3557,
      roughness: 0.14,
      metalness: 0.68,
      envMapIntensity: 1.35,
    });
    const plateMat = new THREE.MeshStandardMaterial({ map: vanPlateTex, roughness: 0.45 });

    // Soft ground contact shadow
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.9), carShadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.03, 0.12);
    van.add(shadow);

    // Sculpted side-profile extruded van chassis (sloped hood, raked windshield, high roof)
    const vanSide = new THREE.Shape();
    vanSide.moveTo(-2.28, 0.42);
    vanSide.lineTo(2.58, 0.42);
    vanSide.lineTo(2.6, 1.06); // Front nose grille height
    vanSide.lineTo(2.26, 1.18); // Hood rear
    vanSide.lineTo(1.74, 2.02); // Raked A-pillar windshield
    vanSide.lineTo(-2.14, 2.06); // Roofline
    vanSide.lineTo(-2.28, 1.94); // Rear bevel
    vanSide.closePath();

    const vanBodyGeo = new THREE.ExtrudeGeometry(vanSide, {
      depth: 2.04,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    vanBodyGeo.translate(0, 0, -1.02);
    vanBodyGeo.rotateY(-Math.PI / 2); // Map Shape X (+forward) -> +Z, Shape Y -> +Y
    const vanBody = new THREE.Mesh(vanBodyGeo, vanPaint);
    vanBody.castShadow = true;
    vanBody.receiveShadow = true;

    // Raked front windshield & cab side windows
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 0.08), tintGlassMat);
    windshield.position.set(0, 1.59, 1.99);
    windshield.rotation.x = -0.58;

    [-1.06, 1.06].forEach((sx) => {
      const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.92), tintGlassMat);
      cabWin.position.set(sx, 1.58, 1.32);
      // Recessed dark body side trim strip & door handles
      const rubStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 3.95), bumperMat);
      rubStrip.position.set(sx * 1.02, 0.76, -0.1);
      const handleFront = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.18), chromeMat);
      handleFront.position.set(sx * 1.04, 1.18, 1.15);
      const handleSide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.18), chromeMat);
      handleSide.position.set(sx * 1.04, 1.18, -0.45);
      // Wing mirror on stalk
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.06), bumperMat);
      stalk.position.set(sx * 1.1, 1.32, 1.82);
      const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.15), bumperMat);
      mirrorCap.position.set(sx * 1.18, 1.36, 1.82);
      bodyPivot.add(cabWin, rubStrip, handleFront, handleSide, stalk, mirrorCap);
    });

    // Rear cargo double-door seam & high third brake light
    const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.48, 0.04), bumperMat);
    doorSeam.position.set(0, 1.24, -2.35);
    const highBrake = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.07, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.55 }),
    );
    highBrake.position.set(0, 2.02, -2.31);

    // Sculpted wheel-arch fender flares around all 4 wheels
    const archShape = new THREE.Shape();
    archShape.absarc(0, 0, 0.56, 0, Math.PI, false);
    archShape.absarc(0, 0, 0.45, Math.PI, 0, true);
    archShape.closePath();
    const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.16, bevelEnabled: false });
    archGeo.rotateY(Math.PI / 2);
    [
      [-1.12, 1.65],
      [0.96, 1.65],
      [-1.12, -1.45],
      [0.96, -1.45],
    ].forEach(([ax, az]) => {
      const flare = new THREE.Mesh(archGeo, bumperMat);
      flare.position.set(ax, 0.42, az);
      bodyPivot.add(flare);
    });

    // Heavy front & rear bumpers, twin exhaust tips, slatted grille & plates
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.28, 0.24), bumperMat);
    frontBumper.position.set(0, 0.44, 2.66);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.28, 0.24), bumperMat);
    rearBumper.position.set(0, 0.44, -2.36);

    const grilleBacking = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.08), bumperMat);
    grilleBacking.position.set(0, 0.8, 2.66);
    for (let gi = -1; gi <= 1; gi++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.11), chromeMat);
      slat.position.set(0, 0.8 + gi * 0.09, 2.67);
      bodyPivot.add(slat);
    }

    const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.03), plateMat);
    frontPlate.position.set(0, 0.48, 2.79);
    const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.03), plateMat);
    rearPlate.position.set(0, 0.82, -2.36);

    const exGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.22, 10);
    exGeo.rotateX(Math.PI / 2);
    [-0.64, -0.5].forEach((exX) => {
      const tip = new THREE.Mesh(exGeo, chromeMat);
      tip.position.set(exX, 0.3, -2.44);
      bodyPivot.add(tip);
    });

    // Heavy-duty roof rack rails + 3 crossbars
    [-0.84, 0.84].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 3.05), bumperMat);
      rail.position.set(rx, 2.16, -0.55);
      bodyPivot.add(rail);
    });
    [-1.75, -0.55, 0.65].forEach((rz) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.06, 0.08), bumperMat);
      bar.position.set(0, 2.19, rz);
      bodyPivot.add(bar);
    });

    // Headlights (outer lens + amber turn signal) & multi-bar Taillights
    const headlights: THREE.Mesh[] = [];
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 0.3,
    });
    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
    });
    const tlMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.6,
    });
    [-0.82, 0.82].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.09), hlMat);
      hl.position.set(lx, 0.82, 2.66);
      const ind = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.1), amberMat);
      ind.position.set(lx + (lx > 0 ? 0.18 : -0.18), 0.82, 2.64);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.09), tlMat);
      tl.position.set(lx, 1.0, -2.35);
      bodyPivot.add(hl, ind, tl);
      headlights.push(hl);
    });

    // 4 Detailed 5-Spoke Wheels (front 2 inside steer pivots, all 4 with independent suspension travel)
    const frontWheels: THREE.Group[] = [];
    const allWheelPivots: THREE.Group[] = [];
    const allWheelMeshes: THREE.Mesh[] = [];
    const makeWheel = (wx: number, wz: number, isFront: boolean) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.42, wz);
      const tire = buildDetailedWheel(0.42, 0.31);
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

    // Upgradeable Front Bumper Spikes ("Zacken" from Werkstatt Ost)
    const frontSpikesGroup = new THREE.Group();
    const spikeSteelMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.24,
      metalness: 0.92,
    });
    const spikeTipMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.3,
      metalness: 0.72,
    });
    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.16), bumperMat);
    bullBar.position.set(0, 0.48, 2.79);
    frontSpikesGroup.add(bullBar);

    const spikeGeo = new THREE.ConeGeometry(0.085, 0.46, 6);
    spikeGeo.rotateX(Math.PI / 2);
    [-0.96, -0.64, -0.32, 0, 0.32, 0.64, 0.96].forEach((sx, idx) => {
      const spike = new THREE.Mesh(spikeGeo, spikeSteelMat);
      spike.position.set(sx, 0.49, 3.04);
      frontSpikesGroup.add(spike);

      if (idx % 2 === 0) {
        const lowerSpike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 5), spikeTipMat);
        lowerSpike.rotation.x = Math.PI / 2;
        lowerSpike.position.set(sx, 0.37, 2.94);
        frontSpikesGroup.add(lowerSpike);
      }
    });
    mergeGroupStaticMeshes(frontSpikesGroup);
    frontSpikesGroup.visible = false;

    bodyPivot.add(
      vanBody,
      windshield,
      doorSeam,
      highBrake,
      frontBumper,
      rearBumper,
      grilleBacking,
      frontPlate,
      rearPlate,
      frontSpikesGroup,
    );
    mergeGroupStaticMeshes(bodyPivot, new Set([frontSpikesGroup, ...headlights]));
    surfaceGroup.add(van);

    return {
      mesh: van,
      bodyPivot,
      frontSpikesGroup,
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
  // TRAFFIC & PARKED SEDANS + POLICE CRUISERS (Sculpted profiles & 5-spoke wheels)
  // =========================================================================
  const sedanLowerShape = new THREE.Shape();
  sedanLowerShape.moveTo(-2.06, 0.34);
  sedanLowerShape.lineTo(2.06, 0.34);
  sedanLowerShape.lineTo(2.08, 0.84);
  sedanLowerShape.lineTo(1.12, 1.04);
  sedanLowerShape.lineTo(-1.38, 1.06);
  sedanLowerShape.lineTo(-2.06, 0.94);
  sedanLowerShape.closePath();
  const sedanLowerGeo = new THREE.ExtrudeGeometry(sedanLowerShape, {
    depth: 1.9,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  sedanLowerGeo.translate(0, 0, -0.95);
  sedanLowerGeo.rotateY(-Math.PI / 2);

  const sedanCabinShape = new THREE.Shape();
  sedanCabinShape.moveTo(-1.34, 1.0);
  sedanCabinShape.lineTo(1.06, 1.0);
  sedanCabinShape.lineTo(0.56, 1.68);
  sedanCabinShape.lineTo(-0.84, 1.68);
  sedanCabinShape.closePath();
  const sedanCabinGeo = new THREE.ExtrudeGeometry(sedanCabinShape, {
    depth: 1.64,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  sedanCabinGeo.translate(0, 0, -0.82);
  sedanCabinGeo.rotateY(-Math.PI / 2);

  const carBumperMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.65, metalness: 0.25 });
  const carChromeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.2, metalness: 0.9 });
  const carPoliceWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.26,
    metalness: 0.16,
    envMapIntensity: 1.25,
  });
  const carArchShape = new THREE.Shape();
  carArchShape.absarc(0, 0, 0.49, 0, Math.PI, false);
  carArchShape.absarc(0, 0, 0.39, Math.PI, 0, true);
  carArchShape.closePath();
  const carArchGeo = new THREE.ExtrudeGeometry(carArchShape, { depth: 0.12, bevelEnabled: false });
  carArchGeo.rotateY(Math.PI / 2);

  const buildCarMesh = (colorHex: number, isPolice = false) => {
    const car = new THREE.Group();
    const bodyPivot = new THREE.Group();
    car.add(bodyPivot);

    const paint = getColorMat('carPaint', colorHex, {
      roughness: 0.22,
      metalness: 0.38,
      envMapIntensity: 1.3,
    });

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.9), carShadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    car.add(shadow);

    const chassis = new THREE.Mesh(sedanLowerGeo, paint);
    chassis.castShadow = true;
    chassis.receiveShadow = true;

    const cabin = new THREE.Mesh(sedanCabinGeo, isPolice ? carPoliceWhiteMat : paint);
    cabin.castShadow = true;

    // Raked front windshield & rear glass + side windows
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.64, 0.07), windowGlassMat);
    frontGlass.position.set(0, 1.33, 0.82);
    frontGlass.rotation.x = -0.66;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.64, 0.07), windowGlassMat);
    rearGlass.position.set(0, 1.33, -1.11);
    rearGlass.rotation.x = 0.66;
    [-0.86, 0.86].forEach((sx) => {
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 1.48), windowGlassMat);
      sideGlass.position.set(sx, 1.34, -0.14);
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.12), darkTrimMat);
      bPillar.position.set(sx, 1.34, -0.14);
      // Wing mirrors & chrome handles
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), isPolice ? carBumperMat : paint);
      mirror.position.set(sx * 1.18, 1.1, 0.58);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.15), carChromeMat);
      handle.position.set(sx * 1.17, 0.86, 0.05);
      bodyPivot.add(sideGlass, bPillar, mirror, handle);
    });

    // Wheel-arch flares
    [
      [-1.02, 1.3],
      [0.9, 1.3],
      [-1.02, -1.3],
      [0.9, -1.3],
    ].forEach(([ax, az]) => {
      const flare = new THREE.Mesh(carArchGeo, carBumperMat);
      flare.position.set(ax, 0.37, az);
      bodyPivot.add(flare);
    });

    // Bumpers, grille, license plates & dual exhaust
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 0.18), carBumperMat);
    fBumper.position.set(0, 0.42, 2.08);
    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 0.18), carBumperMat);
    rBumper.position.set(0, 0.42, -2.08);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.08), carBumperMat);
    grille.position.set(0, 0.68, 2.09);
    const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 0.1), carChromeMat);
    grilleBar.position.set(0, 0.68, 2.1);

    const plateMat = new THREE.MeshStandardMaterial({
      map: isPolice ? policePlateTex : carPlateTex,
      roughness: 0.45,
    });
    const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.03), plateMat);
    fPlate.position.set(0, 0.44, 2.18);
    const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.03), plateMat);
    rPlate.position.set(0, 0.66, -2.14);

    const exhaustGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8);
    exhaustGeo.rotateX(Math.PI / 2);
    [-0.58, 0.58].forEach((ex) => {
      const pipe = new THREE.Mesh(exhaustGeo, carChromeMat);
      pipe.position.set(ex, 0.28, -2.12);
      bodyPivot.add(pipe);
    });

    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.8,
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.7,
    });
    [-0.68, 0.68].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.09), headLightMat);
      hl.position.set(lx, 0.7, 2.09);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.09), tailLightMat);
      tl.position.set(lx, 0.76, -2.09);
      bodyPivot.add(hl, tl);
    });

    if (isPolice) {
      // Two-tone white police door panels
      [-1.01, 1.01].forEach((dx) => {
        const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.58, 1.48), carPoliceWhiteMat);
        doorPanel.position.set(dx, 0.68, -0.14);
        bodyPivot.add(doorPanel);
      });
      // Steel police push-bar on front bumper
      const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.12), carBumperMat);
      pushBar.position.set(0, 0.56, 2.2);
      bodyPivot.add(pushBar);

      // Detailed LED lightbar + center mount + antenna
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.05, 0.24), carBumperMat);
      barBase.position.set(0, 1.75, -0.15);
      const barRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.13, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.95 }),
      );
      barRed.position.set(-0.34, 1.82, -0.15);
      const barWhite = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.22), carPoliceWhiteMat);
      barWhite.position.set(0, 1.82, -0.15);
      const barBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.13, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.95 }),
      );
      barBlue.position.set(0.34, 1.82, -0.15);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.62, 6), carBumperMat);
      antenna.position.set(-0.68, 1.35, -1.75);
      bodyPivot.add(barBase, barRed, barWhite, barBlue, antenna);
    }

    const wheels: THREE.Mesh[] = [];
    [
      [-1.0, 1.3],
      [1.0, 1.3],
      [-1.0, -1.3],
      [1.0, -1.3],
    ].forEach(([wx, wz]) => {
      const w = buildDetailedWheel(0.37, 0.27);
      w.position.set(wx, 0.37, wz);
      car.add(w);
      wheels.push(w);
    });

    bodyPivot.add(chassis, cabin, frontGlass, rearGlass, fBumper, rBumper, grille, grilleBar, fPlate, rPlate);
    mergeGroupStaticMeshes(bodyPivot);
    return { car, bodyPivot, wheels, headLightMat, tailLightMat };
  };

  const CAR_NAMES_CIVIL = ['Limousine', 'Kombi', 'Coupé', 'Stadtflitzer', 'Sport-Sedan', 'Tourer'];
  const DRIVER_NAMES = [
    'Fahrer Martin',
    'Pendlerin Sophie',
    'Fahrer Daniel',
    'Kurier Max',
    'FahrerinJulia',
    'Angestellter Tobias',
    'Fahrerin Katrin',
    'Mechaniker Ben',
  ].map((n) => (n === 'FahrerinJulia' ? 'Fahrerin Julia' : n));

  let parkedIdx = 0;
  const addParkedCar = (
    cx: number,
    cz: number,
    rotY: number,
    colorHex: number,
    isPolice = false,
    carName?: string,
    homeHouseIdx?: number,
  ) => {
    const { car, bodyPivot, wheels, headLightMat, tailLightMat } = buildCarMesh(colorHex, isPolice);
    car.position.set(cx, 0, cz);
    car.rotation.y = rotY;
    // Start parked headlights dimmed
    headLightMat.emissiveIntensity = 0.08;
    tailLightMat.emissiveIntensity = 0.1;
    surfaceGroup.add(car);
    // Keep parked cars dynamic (no permanent static collider) so stealing them never leaves an invisible wall!
    exclusionCircles.push({ x: cx, z: cz, radius: 3.1 });
    parkedCars.push({
      id: `parked-${parkedIdx}`,
      carName: carName ?? (isPolice ? 'Streifenwagen' : CAR_NAMES_CIVIL[parkedIdx % CAR_NAMES_CIVIL.length]),
      mesh: car,
      bodyPivot,
      wheels,
      headLightMat,
      tailLightMat,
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
      speed: 0,
      steerAngle: 0,
      isPolice,
      hasDriver: false,
      hijacked: false,
      isPlayerControlled: false,
      homeHouseIdx,
    });
    parkedIdx++;
  };
  // Two Police Cruisers parked beside Oakbridge Polizei-Station
  addParkedCar(-18.5, -17.0, 0.04, 0x1e3a8a, true, 'Streifenwagen');
  addParkedCar(-18.5, -10.5, -0.04, 0x1e3a8a, true, 'Streifenwagen');
  // Parked cars near Motel, Süd-Tankstelle, Fisch Laden & Werkstatt
  addParkedCar(2.0, -104.5, 0.08, 0xdc2626, false, 'Sport-Sedan');
  addParkedCar(22.0, -104.5, -0.1, 0x2563eb, false, 'Kombi');
  addParkedCar(-35.2, 86.0, Math.PI / 2, 0xeab308, false, 'Coupé');
  addParkedCar(112.4, -39.2, 0.05, 0xf8fafc, false, 'Tourer');
  addParkedCar(111.0, 11.0, Math.PI / 2, 0x0ea5e9, false, 'Limousine');
  // Additional residential cars parked cleanly at curbsides near Oakbridge homes
  addParkedCar(-55.0, -101.8, Math.PI / 2, 0x334155, false, 'Limousine', 0);
  addParkedCar(-39.5, -101.8, Math.PI / 2, 0x059669, false, 'Kombi', 1);
  addParkedCar(-14.0, -101.8, Math.PI / 2, 0xb91c1c, false, 'Coupé', 3);
  addParkedCar(35.0, -101.8, -Math.PI / 2, 0x475569, false, 'Tourer', 4);
  addParkedCar(-41.0, -68.2, Math.PI / 2, 0x7c3aed, false, 'Stadtflitzer', 6);
  addParkedCar(-11.0, -68.2, Math.PI / 2, 0x0284c7, false, 'Limousine', 7);
  addParkedCar(-41.0, -34.2, Math.PI / 2, 0x64748b, false, 'Kombi', 10);
  addParkedCar(-18.0, 102.2, Math.PI / 2, 0xbe123c, false, 'Coupé', 17);
  addParkedCar(14.0, 102.2, -Math.PI / 2, 0x0f766e, false, 'Sport-Sedan', 18);

  let trafficIdx = 0;
  const addTrafficCar = (
    id: string,
    colorHex: number,
    colorCss: string,
    waypoints: THREE.Vector2[],
    startIdx: number,
    speed: number,
    isPolice = false,
    carName?: string,
  ) => {
    const { car, bodyPivot, wheels, headLightMat, tailLightMat } = buildCarMesh(colorHex, isPolice);
    const start = waypoints[startIdx];
    const next = waypoints[(startIdx + 1) % waypoints.length];
    const startYaw = Math.atan2(next.x - start.x, next.y - start.y);
    car.position.set(start.x, 0, start.y);
    car.rotation.y = startYaw;
    surfaceGroup.add(car);
    const districtHere = getDistrictAt(start.x, start.y, false);
    trafficCars.push({
      id,
      carName: carName ?? (isPolice ? 'Streifenwagen' : CAR_NAMES_CIVIL[trafficIdx % CAR_NAMES_CIVIL.length]),
      mesh: car,
      bodyPivot,
      wheels,
      headLightMat,
      tailLightMat,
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
      speed,
      steerAngle: 0,
      colorHex: colorCss,
      honkCooldown: 0,
      waitTimer: 0,
      bypassTimer: 0,
      isPolice,
      hasDriver: true,
      hijacked: false,
      isPlayerControlled: false,
      driverName: isPolice ? 'Officer on Patrol' : DRIVER_NAMES[trafficIdx % DRIVER_NAMES.length],
      driverWealth: isPolice ? 'middle' : (districtHere.wealthTier ?? 'middle'),
    });
    trafficIdx++;
  };

  // Strict Clockwise Road & Bridge Loops (clearing roundabouts (-56,24) and (84,82))
  const northLoop = [
    new THREE.Vector2(-54, -94),
    new THREE.Vector2(44, -94),
    new THREE.Vector2(44, -30),
    new THREE.Vector2(-54, -30),
  ];
  addTrafficCar('car-1', 0xf97316, '#f97316', northLoop, 0, 5.4, false, 'Sport-Sedan');
  addTrafficCar('car-2', 0x0ea5e9, '#0ea5e9', northLoop, 2, 5.2, false, 'Kombi');

  const centerLoop = [
    new THREE.Vector2(-24, -26),
    new THREE.Vector2(30, -26),
    new THREE.Vector2(30, 22),
    new THREE.Vector2(-24, 22),
  ];
  addTrafficCar('car-3', 0x1e3a8a, '#3b82f6', centerLoop, 0, 5.1, true, 'Streifenwagen');
  addTrafficCar('car-4', 0xa855f7, '#a855f7', centerLoop, 2, 5.0, false, 'Coupé');

  const eastBridgeLoop = [
    new THREE.Vector2(48, -26),
    new THREE.Vector2(82, -26),
    new THREE.Vector2(82, 22),
    new THREE.Vector2(48, 22),
  ];
  addTrafficCar('car-5', 0x10b981, '#10b981', eastBridgeLoop, 0, 5.5, false, 'Tourer');
  addTrafficCar('car-6', 0xef4444, '#ef4444', eastBridgeLoop, 2, 5.3, false, 'Limousine');

  const southPeninsulaLoop = [
    new THREE.Vector2(-54, 40),
    new THREE.Vector2(4.2, 40),
    new THREE.Vector2(4.2, 74),
    new THREE.Vector2(32, 74),
    new THREE.Vector2(32, 94),
    new THREE.Vector2(-54, 94),
  ];
  addTrafficCar('car-7', 0xeab308, '#eab308', southPeninsulaLoop, 0, 5.4, false, 'Coupé');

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
  addTrafficCar('car-8', 0xf43f5e, '#f43f5e', southHarborConnectorLoop, 1, 5.3, false, 'Sport-Sedan');

  // Sculpted Cantilevered Streetlamps grounded cleanly to 3D terrain
  const lampCoords: [number, number][] = [
    [-21, -33], [27, -33], [-21, 19], [27, 19],
    [-61, -33], [-61, 18], [-61, 76], [28, 91],
    [-28, 91], [79, -33], [79, 19], [79, 58],
    [-12, -91], [36, -91],
  ];
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 4.7, 10);
  poleGeo.translate(0, 2.35, 0);
  const armGeo = new THREE.BoxGeometry(0.92, 0.08, 0.1);
  armGeo.translate(0.4, 4.66, 0);
  const headGeo = new THREE.BoxGeometry(0.48, 0.12, 0.24);
  headGeo.translate(0.84, 4.65, 0);
  const bulbGeo = new THREE.BoxGeometry(0.4, 0.05, 0.18);
  bulbGeo.translate(0.84, 4.58, 0);
  const dummy = new THREE.Object3D();
  const poleInst = new THREE.InstancedMesh(poleGeo, darkTrimMat, lampCoords.length);
  const armInst = new THREE.InstancedMesh(armGeo, darkTrimMat, lampCoords.length);
  const headInst = new THREE.InstancedMesh(headGeo, darkTrimMat, lampCoords.length);
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde047,
    emissiveIntensity: 0.15,
  });
  const bulbInst = new THREE.InstancedMesh(
    bulbGeo,
    lampBulbMat,
    lampCoords.length,
  );
  lampCoords.forEach(([lx, lz], i) => {
    const groundY = groundHeightAt(lx, lz, false);
    dummy.position.set(lx, groundY, lz);
    // Point cantilevered luminaire arm roughly toward road center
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

  // Register streetlamp positions as pooled dynamic lights (active at night / in title view)
  lampCoords.forEach(([lx, lz]) => {
    const groundY = groundHeightAt(lx, lz, false);
    dynamicLightSources.push({
      x: lx + (lx < 0 ? 0.84 : -0.84),
      y: groundY + 4.5,
      z: lz,
      color: 0xfef08a,
      dayIntensity: 0,
      nightIntensity: 10,
      distance: 24,
      decay: 1.6,
    });
  });

  // Cyberpunk Neon Signs & Pooled Accent Light Sources
  const neonSignsGroup = new THREE.Group();
  const neonConfigs = [
    {
      text: 'CHOP SHOP 24/7',
      sub: 'MODS & UPGRADES',
      col: '#f59e0b',
      glow: '#d97706',
      pos: [102, 5.2, -34.6],
      rotY: 0,
      lightCol: 0xf59e0b,
    },
    {
      text: 'CYBER GAS & MARKET',
      sub: 'SNACKS · BIER · ZIGS',
      col: '#06b6d4',
      glow: '#0891b2',
      pos: [-76, 5.4, 10.4],
      rotY: Math.PI / 2,
      lightCol: 0x06b6d4,
    },
    {
      text: 'SÜD FUEL & COFFEE',
      sub: 'OAKBRIDGE SOUTH',
      col: '#ec4899',
      glow: '#db2777',
      pos: [-24, 5.4, 83.75],
      rotY: Math.PI,
      lightCol: 0xec4899,
    },
    {
      text: 'NOTFALL-KLINIK',
      sub: '24H EMERGENCY',
      col: '#ef4444',
      glow: '#dc2626',
      pos: [-6, 6.2, -62],
      rotY: Math.PI / 2,
      lightCol: 0xef4444,
    },
    {
      text: 'ROSTIGER ANKER',
      sub: 'NIGHTCLUB & BAR',
      col: '#a855f7',
      glow: '#9333ea',
      pos: [104, 5.8, 16],
      rotY: 0,
      lightCol: 0xa855f7,
    },
    {
      text: 'HARBOR TERMINAL 04',
      sub: 'RESTRICTED FREIGHT',
      col: '#10b981',
      glow: '#059669',
      pos: [95.4, 4.25, 35.0],
      rotY: Math.PI / 2,
      lightCol: 0x10b981,
    },
  ];

  neonConfigs.forEach((cfg) => {
    const tex = createNeonSignTexture(cfg.text, cfg.sub, cfg.col, cfg.glow, anisotropy);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(cfg.col),
      emissiveIntensity: 0.52,
      roughness: 0.28,
      metalness: 0.15,
    });

    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.4, 0.18), mat);
    signMesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    signMesh.rotation.y = cfg.rotY;

    dynamicLightSources.push({
      x: cfg.pos[0],
      y: cfg.pos[1] - 0.2,
      z: cfg.pos[2],
      color: cfg.lightCol,
      dayIntensity: 5.5,
      nightIntensity: 9.0,
      distance: 15,
      decay: 1.5,
    });

    neonSignsGroup.add(signMesh);
  });
  surfaceGroup.add(neonSignsGroup);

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
  // POLICE PATROLS ON FOOT (doubled from 3 to 6 officers!)
  // =========================================================================
  const attachPolicePistol = (rig: CharacterRig): THREE.Object3D | undefined => {
    const parent = rig.rightForearm ?? rig.rightArm;
    if (!parent) return undefined;
    const { pistol } = buildPistolModel();
    pistol.position.set(0, -0.35, 0.11);
    pistol.rotation.x = Math.PI * 0.5;
    pistol.scale.setScalar(1.3);
    pistol.visible = false;
    parent.add(pistol);
    return pistol;
  };

  const createPoliceOfficer = (
    id: string,
    name: string,
    waypoints: THREE.Vector2[],
    isExtraSpawn = false,
    hasStache = false,
  ): WorldPatrol => {
    const start = waypoints[0];
    const patrolDistrict = getDistrictAt(start.x, start.y, false);
    const patrolWealth = getDistrictWealthClass(patrolDistrict.id);
    const rig = buildNPC(
      {
        skinHex: '#f0c8a8',
        shirtHex: '#1e3a8a',
        pantsHex: '#172554',
        isPolice: true,
        hasStache,
        wealthClass: patrolWealth,
      },
      anisotropy,
    );
    const pistolMesh = attachPolicePistol(rig);
    const startY = groundHeightAt(start.x, start.y, false);
    rig.root.position.set(start.x, startY, start.y);
    surfaceGroup.add(rig.root);

    const officer: WorldPatrol = {
      id,
      name,
      rig,
      waypoints,
      currentIdx: waypoints.length > 1 ? 1 : 0,
      ...createRagdollState(start.x, start.y, startY),
      speed: 2.8,
      state: 'walking',
      hits: 0,
      hitFlash: 0,
      respawnTimer: 0,
      vanImpactCooldown: 0,
      organs: generateNpcOrgans(patrolWealth),
      wealthClass: patrolWealth,
      isExtraSpawn,
      shootCooldown: 0.9 + Math.random() * 0.7,
      despawned: false,
      pistolMesh,
      weaponDrawn: false,
      chasingPlayer: false,
      arrestTimer: 0,
    };
    patrols.push(officer);
    return officer;
  };

  const patrolRoutes: THREE.Vector2[][] = [
    // Downtown (marktplatz) — 1 officer
    [
      new THREE.Vector2(-21, -22),
      new THREE.Vector2(26, -22),
      new THREE.Vector2(26, -2),
      new THREE.Vector2(-21, -2),
    ],
    // Westside (maple_heights) — 1 officer
    [
      new THREE.Vector2(-61, -33),
      new THREE.Vector2(-61, 19),
      new THREE.Vector2(-97, 19),
      new THREE.Vector2(-97, -33),
    ],
    // East Harbor (hafenviertel) — 1 officer
    [
      new THREE.Vector2(79, -22),
      new THREE.Vector2(89, -22),
      new THREE.Vector2(89, 19),
      new THREE.Vector2(79, 19),
    ],
    // Northwood (pinehurst) — 1 officer
    [
      new THREE.Vector2(-48, -90),
      new THREE.Vector2(38, -90),
      new THREE.Vector2(38, -56),
      new THREE.Vector2(-48, -56),
    ],
    // Southbridge (rustmill) — 1 officer
    [
      new THREE.Vector2(-52, 72),
      new THREE.Vector2(30, 72),
      new THREE.Vector2(30, 94),
      new THREE.Vector2(-52, 94),
    ],
  ];

  patrolRoutes.forEach((waypoints, idx) => {
    for (let wi = 0; wi < waypoints.length; wi++) {
      const a = waypoints[wi];
      const b = waypoints[(wi + 1) % waypoints.length];
      exclusionSegments.push({ x1: a.x, z1: a.y, x2: b.x, z2: b.y, halfWidth: 1.7 });
    }
    createPoliceOfficer(
      `cop-${idx}`,
      `Polizist ${idx + 1}`,
      waypoints,
      false,
      idx % 2 === 0,
    );
  });

  const spawnExtraPoliceOfficer = (
    x: number,
    z: number,
    id: string,
    name: string,
  ): WorldPatrol => {
    const wps = [
      new THREE.Vector2(x, z),
      new THREE.Vector2(-10, -2),
    ];
    return createPoliceOfficer(id, name, wps, true, Math.random() < 0.45);
  };

  const removeExtraPoliceOfficer = (patrol: WorldPatrol) => {
    surfaceGroup.remove(patrol.rig.root);
    const idx = patrols.indexOf(patrol);
    if (idx !== -1) patrols.splice(idx, 1);
  };

  const spawnExtraPoliceCar = (
    x: number,
    z: number,
    yaw: number,
    id: string,
  ): WorldTrafficCar => {
    const { car, bodyPivot, wheels, headLightMat, tailLightMat } = buildCarMesh(0x1e3a8a, true);
    const gy = groundHeightAt(x, z, false);
    car.position.set(x, gy, z);
    car.rotation.y = yaw;
    surfaceGroup.add(car);
    const policeCar: WorldTrafficCar = {
      id,
      carName: 'Einsatzwagen',
      mesh: car,
      bodyPivot,
      wheels,
      headLightMat,
      tailLightMat,
      waypoints: [new THREE.Vector2(x, z)],
      currentIdx: 0,
      x,
      z,
      yaw,
      vx: 0,
      vz: 0,
      angVelY: 0,
      pitch: 0,
      pitchVel: 0,
      roll: 0,
      rollVel: 0,
      stunTimer: 0,
      baseSpeed: 11.2,
      currentSpeed: 0,
      speed: 0,
      steerAngle: 0,
      colorHex: '#2563eb',
      honkCooldown: 0,
      waitTimer: 0,
      bypassTimer: 0,
      isPolice: true,
      hasDriver: true,
      hijacked: false,
      isPlayerControlled: false,
      driverName: 'Einsatzpolizist',
      driverWealth: 'middle',
      isChasingSpawn: true,
      shootCooldown: 1.4,
    };
    trafficCars.push(policeCar);
    return policeCar;
  };

  const removeExtraPoliceCar = (car: WorldTrafficCar) => {
    surfaceGroup.remove(car.mesh);
    const idx = trafficCars.indexOf(car);
    if (idx !== -1) trafficCars.splice(idx, 1);
  };

  // =========================================================================
  // STREET & GAS STATION CUSTOMER PEDESTRIAN NPCs (Wealth-tiered per District!)
  // =========================================================================
  OAKBRIDGE_CITIZEN_DEFS.forEach((pd, idx) => {
    const wps = pd.waypoints.map(([wx, wz]) => new THREE.Vector2(wx, wz));
    const spawnDistrict = getDistrictAt(wps[0].x, wps[0].y, false);
    const effectiveDistrict = spawnDistrict.id ?? pd.district;
    const wealthClass = resolveCitizenWealthClassForDistrict(effectiveDistrict, pd.wealthClass);

    const rig = buildNPC(
      {
        skinHex: pd.skin,
        shirtHex: pd.shirt,
        pantsHex: pd.pants,
        hairHex: pd.hair,
        hatHex: pd.hat,
        hasStache: idx % 4 === 1,
        hasTie: pd.hasTie,
        tieHex: pd.tieHex,
        hasGlasses: pd.hasGlasses,
        wealthClass,
      },
      anisotropy,
    );
    rig.root.position.set(wps[0].x, 0, wps[0].y);
    surfaceGroup.add(rig.root);

    for (let wi = 0; wi < wps.length; wi++) {
      const a = wps[wi];
      const b = wps[(wi + 1) % wps.length];
      exclusionSegments.push({ x1: a.x, z1: a.y, x2: b.x, z2: b.y, halfWidth: 1.65 });
    }

    const schedule = buildNpcSchedule(idx, effectiveDistrict, wps[0].x, wps[0].y, false);
    pedestrians.push({
      id: pd.id,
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
      organs: generateNpcOrgans(wealthClass),
      wealthClass,
      homeDistrict: effectiveDistrict,
      schedule,
      routinePhase: 'working',
      fleeTimer: 0,
    });
  });

  // Reusable pool of driver NPC rigs for instant GTA-style carjacking ejections (zero runtime stutter)
  const ejectedDriverPool: WorldPedestrian[] = [];
  const driverPoolStyles = [
    { skin: '#f1c7a4', shirt: '#0284c7', pants: '#1e293b', hair: '#451a03' },
    { skin: '#e5b899', shirt: '#dc2626', pants: '#27272a', hair: '#1c1917' },
    { skin: '#d4a373', shirt: '#059669', pants: '#1f2937', hair: '#57534e' },
    { skin: '#f5d0b5', shirt: '#7c3aed', pants: '#0f172a', hair: '#78350f' },
    { skin: '#c68b59', shirt: '#d97706', pants: '#18181b', hair: '#27272a' },
    { skin: '#f0c8a8', shirt: '#334155', pants: '#09090b', hair: '#713f12' },
  ];
  driverPoolStyles.forEach((st, i) => {
    const rig = buildNPC(
      {
        skinHex: st.skin,
        shirtHex: st.shirt,
        pantsHex: st.pants,
        hairHex: st.hair,
        wealthClass: 'middle',
      },
      anisotropy,
    );
    rig.root.visible = false;
    surfaceGroup.add(rig.root);
    const driverPed: WorldPedestrian = {
      id: `ejected-driver-${i}`,
      name: DRIVER_NAMES[i % DRIVER_NAMES.length],
      rig,
      waypoints: [new THREE.Vector2(0, 0)],
      currentIdx: 0,
      pauseTimer: 0,
      ...createRagdollState(0, 0, 0),
      speed: 3.1,
      hits: 0,
      hitFlash: 0,
      state: 'done',
      respawnTimer: 0,
      vanImpactCooldown: 0,
      organs: generateNpcOrgans('middle'),
      wealthClass: 'middle',
      homeDistrict: 'marktplatz',
      isEjectedDriver: true,
      fleeTimer: 0,
    };
    ejectedDriverPool.push(driverPed);
    pedestrians.push(driverPed);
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

  // Keep front-door paths & facades of suburban homes clear so trees frame yards naturally
  OAKBRIDGE_SUBURBAN_HOUSES.forEach((h) => {
    const fwdX = Math.sin(h.rotY);
    const fwdZ = Math.cos(h.rotY);
    exclusionCircles.push({
      x: h.x + fwdX * (6.2 * h.scale),
      z: h.z + fwdZ * (6.2 * h.scale),
      radius: 4.9 * h.scale,
    });
  });

  // =========================================================================
  // LUSH MULTI-SPECIES PROCEDURAL NATURE (Forest, Birch, Autumn Oaks, Bushes,
  // Tall Grass Tufts, Wildflowers, River Reeds & Fallen Mossy Logs)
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
    0.58,
  );

  // Outer perimeter woodland ring beyond playable map boundaries
  const outerTrees = thinForestRandomly(
    generateDenseForest({
      minX: -186,
      maxX: 186,
      minZ: -176,
      maxZ: 176,
      spacing: 2.0,
      boxes: [
        ...exclusionBoxes,
        { minX: -145.5, maxX: 145.5, minZ: -135.5, maxZ: 136.5 },
      ],
      segments: exclusionSegments,
      circles: exclusionCircles,
    }),
    0.64,
  );

  const allForestTrees = [...interiorTrees, ...outerTrees];
  const treeHash = new TreeSpatialHash(allForestTrees);

  // Split trees into 4 natural species for rich visual variety:
  // Pines (deep evergreens), Oaks (broad green canopies), Autumn Maples (warm amber/copper), Birches (white bark + golden-green)
  const pineTrees: typeof allForestTrees = [];
  const oakTrees: typeof allForestTrees = [];
  const mapleTrees: typeof allForestTrees = [];
  const birchTrees: typeof allForestTrees = [];
  for (let idx = 0; idx < allForestTrees.length; idx++) {
    const t = allForestTrees[idx];
    const mod = idx % 14;
    if (mod === 0 || mod === 6) birchTrees.push(t);
    else if (mod === 3 || mod === 11) mapleTrees.push(t);
    else if (mod === 2 || mod === 5 || mod === 9) oakTrees.push(t);
    else pineTrees.push(t);
  }

  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });
  const birchBarkMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.86 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ map: leafTex, color: 0xffffff, roughness: 0.84 });
  const oakLeafMat = new THREE.MeshStandardMaterial({ map: leafTex, color: 0xffffff, roughness: 0.82 });

  // Conifer species: 7-seg bark trunk + merged 3-tier foliage InstancedMesh
  const pineTrunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 3.1, 7);
  pineTrunkGeo.translate(0, 1.55, 0);
  const tier1Geo = new THREE.ConeGeometry(1.42, 2.35, 8);
  tier1Geo.translate(0, 2.65, 0);
  const tier2Geo = new THREE.ConeGeometry(1.12, 2.05, 8);
  tier2Geo.translate(0, 3.9, 0);
  const tier3Geo = new THREE.ConeGeometry(0.76, 1.7, 7);
  tier3Geo.translate(0, 5.0, 0);
  const pineFoliageParts = [tier1Geo, tier2Geo, tier3Geo].map((g) =>
    g.index ? g.toNonIndexed() : g.clone(),
  );
  const pineFoliageGeo = mergeGeometries(pineFoliageParts, false) ?? tier1Geo;
  tier1Geo.dispose();
  tier2Geo.dispose();
  tier3Geo.dispose();
  for (const p of pineFoliageParts) p.dispose();

  const cColor = new THREE.Color();
  if (pineTrees.length > 0) {
    const pineTrunkInst = new THREE.InstancedMesh(pineTrunkGeo, barkMat, pineTrees.length);
    const pineFoliageInst = new THREE.InstancedMesh(pineFoliageGeo, pineLeafMat, pineTrees.length);
    for (let i = 0; i < pineTrees.length; i++) {
      const t = pineTrees[i];
      const ty = groundHeightAt(t.x, t.z, false) - 0.1;
      dummy.position.set(t.x, ty, t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      pineTrunkInst.setMatrixAt(i, dummy.matrix);
      pineFoliageInst.setMatrixAt(i, dummy.matrix);
      cColor.setHSL(0.30 + (t.tintIdx % 5) * 0.012, 0.44, 0.25 + (t.tintIdx % 4) * 0.036);
      pineFoliageInst.setColorAt(i, cColor);
    }
    [pineTrunkInst, pineFoliageInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
    });
    surfaceGroup.add(pineTrunkInst, pineFoliageInst);
  }

  // Shared Broadleaf canopy geometry for Oaks & Autumn Maples
  const oakTrunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 2.7, 7);
  oakTrunkGeo.translate(0, 1.35, 0);
  const oakCrownMainGeo = new THREE.IcosahedronGeometry(1.55, 1);
  oakCrownMainGeo.scale(1.12, 0.85, 1.08);
  oakCrownMainGeo.translate(0, 3.55, 0);
  const oakCrownSideGeo = new THREE.IcosahedronGeometry(1.1, 1);
  oakCrownSideGeo.translate(0.68, 3.25, 0.35);
  oakCrownSideGeo.rotateY(2.2);
  const oakFoliageParts = [oakCrownMainGeo, oakCrownSideGeo].map((g) =>
    g.index ? g.toNonIndexed() : g.clone(),
  );
  const oakFoliageGeo = mergeGeometries(oakFoliageParts, false) ?? oakCrownMainGeo;
  oakCrownMainGeo.dispose();
  oakCrownSideGeo.dispose();
  for (const p of oakFoliageParts) p.dispose();

  if (oakTrees.length > 0) {
    const oakTrunkInst = new THREE.InstancedMesh(oakTrunkGeo, barkMat, oakTrees.length);
    const oakCrownInst = new THREE.InstancedMesh(oakFoliageGeo, oakLeafMat, oakTrees.length);
    for (let i = 0; i < oakTrees.length; i++) {
      const t = oakTrees[i];
      const ty = groundHeightAt(t.x, t.z, false) - 0.1;
      dummy.position.set(t.x, ty, t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      oakTrunkInst.setMatrixAt(i, dummy.matrix);
      oakCrownInst.setMatrixAt(i, dummy.matrix);
      cColor.setHSL(0.24 + (t.tintIdx % 5) * 0.018, 0.48, 0.29 + (t.tintIdx % 4) * 0.036);
      oakCrownInst.setColorAt(i, cColor);
    }
    [oakTrunkInst, oakCrownInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
    });
    surfaceGroup.add(oakTrunkInst, oakCrownInst);
  }

  // Autumn Maple accents (warm amber, rust, ochre, copper tones)
  if (mapleTrees.length > 0) {
    const mapleTrunkInst = new THREE.InstancedMesh(oakTrunkGeo, barkMat, mapleTrees.length);
    const mapleCrownInst = new THREE.InstancedMesh(oakFoliageGeo, oakLeafMat, mapleTrees.length);
    for (let i = 0; i < mapleTrees.length; i++) {
      const t = mapleTrees[i];
      const ty = groundHeightAt(t.x, t.z, false) - 0.1;
      dummy.position.set(t.x, ty, t.z);
      dummy.rotation.set(0, t.yaw + 0.7, 0);
      dummy.scale.set(t.scale * 0.94, t.scale * 1.04, t.scale * 0.94);
      dummy.updateMatrix();
      mapleTrunkInst.setMatrixAt(i, dummy.matrix);
      mapleCrownInst.setMatrixAt(i, dummy.matrix);
      cColor.setHSL(0.055 + (t.tintIdx % 4) * 0.022, 0.68, 0.42 + (t.tintIdx % 3) * 0.045);
      mapleCrownInst.setColorAt(i, cColor);
    }
    [mapleTrunkInst, mapleCrownInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
    });
    surfaceGroup.add(mapleTrunkInst, mapleCrownInst);
  }

  // Slender Birch species (pale bark + sunny yellow-green canopy)
  if (birchTrees.length > 0) {
    const birchTrunkGeo = new THREE.CylinderGeometry(0.11, 0.19, 3.6, 6);
    birchTrunkGeo.translate(0, 1.8, 0);
    const birchCrownGeo = new THREE.IcosahedronGeometry(1.18, 1);
    birchCrownGeo.scale(0.86, 1.32, 0.86);
    birchCrownGeo.translate(0, 4.1, 0);
    const birchTrunkInst = new THREE.InstancedMesh(birchTrunkGeo, birchBarkMat, birchTrees.length);
    const birchCrownInst = new THREE.InstancedMesh(birchCrownGeo, oakLeafMat, birchTrees.length);
    for (let i = 0; i < birchTrees.length; i++) {
      const t = birchTrees[i];
      const ty = groundHeightAt(t.x, t.z, false) - 0.1;
      dummy.position.set(t.x, ty, t.z);
      dummy.rotation.set(0, t.yaw + 1.2, 0);
      dummy.scale.set(t.scale * 0.9, t.scale * 1.12, t.scale * 0.9);
      dummy.updateMatrix();
      birchTrunkInst.setMatrixAt(i, dummy.matrix);
      birchCrownInst.setMatrixAt(i, dummy.matrix);
      cColor.setHSL(0.175 + (t.tintIdx % 4) * 0.018, 0.56, 0.42 + (t.tintIdx % 3) * 0.05);
      birchCrownInst.setColorAt(i, cColor);
    }
    [birchTrunkInst, birchCrownInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
    });
    surfaceGroup.add(birchTrunkInst, birchCrownInst);
  }

  // Deterministic pseudo-random helper for undergrowth scatter
  const natureRand = (seed: number) => {
    const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return s - Math.floor(s);
  };

  // Undergrowth Bushes & Shrubs around forest edges, clearings & residential lawns
  const bushSpots: [number, number, number][] = [];
  for (let i = 0; i < allForestTrees.length; i += 2) {
    const t = allForestTrees[i];
    if (Math.abs(t.x) > 152 || Math.abs(t.z) > 144) continue;
    const ang = natureRand(i * 3.1) * Math.PI * 2;
    const rad = 1.1 + natureRand(i * 5.7) * 2.1;
    bushSpots.push([t.x + Math.cos(ang) * rad, t.z + Math.sin(ang) * rad, 0.72 + natureRand(i * 7.3) * 0.68]);
  }
  // Curated yard shrubs beside Oakbridge suburban houses
  OAKBRIDGE_SUBURBAN_HOUSES.forEach((h, hi) => {
    const rightX = Math.cos(h.rotY);
    const rightZ = -Math.sin(h.rotY);
    const fwdX = Math.sin(h.rotY);
    const fwdZ = Math.cos(h.rotY);
    for (const side of [-1, 1]) {
      bushSpots.push([
        h.x + rightX * (4.6 * h.scale * side) + fwdX * (4.8 * h.scale),
        h.z + rightZ * (4.6 * h.scale * side) + fwdZ * (4.8 * h.scale),
        0.55 + (hi % 3) * 0.14,
      ]);
    }
  });
  if (bushSpots.length > 0) {
    const bushGeo = new THREE.IcosahedronGeometry(0.68, 0);
    bushGeo.scale(1.22, 0.72, 1.1);
    bushGeo.translate(0, 0.34, 0);
    const bushInst = new THREE.InstancedMesh(bushGeo, oakLeafMat, bushSpots.length);
    bushSpots.forEach(([bx, bz, bs], idx) => {
      const by = groundHeightAt(bx, bz, false) - 0.04;
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, natureRand(idx * 2.3) * Math.PI * 2, 0);
      dummy.scale.set(bs, bs * (0.85 + natureRand(idx * 4.1) * 0.3), bs);
      dummy.updateMatrix();
      bushInst.setMatrixAt(idx, dummy.matrix);
      cColor.setHSL(0.25 + (idx % 5) * 0.016, 0.45, 0.25 + (idx % 4) * 0.036);
      bushInst.setColorAt(idx, cColor);
    });
    bushInst.instanceMatrix.needsUpdate = true;
    if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
    bushInst.computeBoundingSphere();
    surfaceGroup.add(bushInst);
  }

  // Tall Grass Tufts & Woodland Ferns (crossed blade geometry — 1 draw call!)
  const grassSpots: [number, number, number][] = [];
  for (let i = 0; i < Math.min(allForestTrees.length, 950); i++) {
    const t = allForestTrees[i];
    for (let k = 0; k < 2; k++) {
      const ang = natureRand(i * 11.3 + k * 4.7) * Math.PI * 2;
      const rad = 0.7 + natureRand(i * 9.1 + k * 6.3) * 3.4;
      const gx = t.x + Math.cos(ang) * rad;
      const gz = t.z + Math.sin(ang) * rad;
      if (groundHeightAt(gx, gz, false) > -0.25) {
        grassSpots.push([gx, gz, 0.75 + natureRand(i * 13.7 + k) * 0.75]);
      }
    }
  }
  if (grassSpots.length > 0) {
    // 3 splayed tapered grass blades merged into a single low-poly organic tuft (1 draw call!)
    const bladeDefs = [
      { h: 0.56, rx: 0.24, rz: 0.06, ry: 0.0, ox: 0.04, oz: 0.05 },
      { h: 0.46, rx: -0.22, rz: 0.18, ry: 2.1, ox: -0.06, oz: 0.03 },
      { h: 0.50, rx: 0.14, rz: -0.26, ry: 4.2, ox: 0.02, oz: -0.06 },
    ];
    const rawBlades = bladeDefs.map((d) => {
      const b = new THREE.ConeGeometry(0.085, d.h, 3);
      b.translate(0, d.h * 0.5, 0);
      b.rotateX(d.rx);
      b.rotateZ(d.rz);
      b.rotateY(d.ry);
      b.translate(d.ox, 0, d.oz);
      return b;
    });
    const tuftParts = rawBlades.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
    const tuftGeo = mergeGeometries(tuftParts, false) ?? rawBlades[0];
    for (const g of rawBlades) g.dispose();
    for (const p of tuftParts) p.dispose();
    const grassTuftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
    });
    const tuftInst = new THREE.InstancedMesh(tuftGeo, grassTuftMat, grassSpots.length);
    grassSpots.forEach(([gx, gz, gs], idx) => {
      const gy = groundHeightAt(gx, gz, false);
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, natureRand(idx * 3.7) * Math.PI, 0);
      dummy.scale.set(gs, gs, gs);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(idx, dummy.matrix);
      cColor.setHSL(0.24 + (idx % 6) * 0.014, 0.42, 0.34 + (idx % 4) * 0.045);
      tuftInst.setColorAt(idx, cColor);
    });
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    tuftInst.computeBoundingSphere();
    surfaceGroup.add(tuftInst);
  }

  // Wildflower Clusters in meadows & forest clearings (1 instanced draw call)
  const flowerSpots: [number, number, number][] = [];
  for (let i = 0; i < grassSpots.length; i += 4) {
    const [gx, gz] = grassSpots[i];
    flowerSpots.push([gx + (natureRand(i * 1.9) - 0.5) * 1.2, gz + (natureRand(i * 2.9) - 0.5) * 1.2, 0.7 + natureRand(i * 5.3) * 0.5]);
  }
  if (flowerSpots.length > 0) {
    const flowerGeo = new THREE.DodecahedronGeometry(0.14, 0);
    flowerGeo.scale(1.1, 0.65, 1.1);
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
    const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerSpots.length);
    const flowerPalette = [0xfef08a, 0xfbcfe8, 0xe9d5ff, 0xfdba74, 0xf8fafc, 0x93c5fd];
    flowerSpots.forEach(([fx, fz, fs], idx) => {
      const fy = groundHeightAt(fx, fz, false) + 0.14;
      dummy.position.set(fx, fy, fz);
      dummy.rotation.set(0, idx * 0.9, 0);
      dummy.scale.set(fs, fs, fs);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(idx, dummy.matrix);
      cColor.setHex(flowerPalette[idx % flowerPalette.length]);
      flowerInst.setColorAt(idx, cColor);
    });
    flowerInst.instanceMatrix.needsUpdate = true;
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
    flowerInst.computeBoundingSphere();
    surfaceGroup.add(flowerInst);
  }

  // Riverbank Reeds / Cattails lining the river edge (excluded inside East Harbor seawall & piers)
  const reedPts: [number, number, number][] = [];
  for (let i = 1; i < riverExclPts.length - 1; i++) {
    const rp = riverExclPts[i];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const distOff = 6.9 + natureRand(i * 7.1 + side * 3 + k) * 2.2;
        const rx = rp.x + side * distOff + (natureRand(i * 3.3 + k) - 0.5) * 1.4;
        const rz = rp.z + (natureRand(i * 4.9 + side + k) - 0.5) * 2.2;
        if (rx >= 122 && rz >= -60 && rz <= 94) continue;
        if (getHarborDeckHeightAt(rx, rz) !== null) continue;
        reedPts.push([rx, rz, 0.75 + natureRand(i * 8.1 + k) * 0.55]);
      }
    }
  }
  if (reedPts.length > 0) {
    const reedGeo = new THREE.CylinderGeometry(0.035, 0.055, 1.35, 5);
    reedGeo.translate(0, 0.65, 0);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x718341, roughness: 0.9 });
    const reedInst = new THREE.InstancedMesh(reedGeo, reedMat, reedPts.length);
    reedPts.forEach(([rx, rz, rs], idx) => {
      const ry = Math.max(-0.35, groundHeightAt(rx, rz, false) - 0.12);
      dummy.position.set(rx, ry, rz);
      dummy.rotation.set(
        (natureRand(idx * 2.1) - 0.5) * 0.22,
        natureRand(idx * 3.3) * Math.PI * 2,
        (natureRand(idx * 4.7) - 0.5) * 0.22,
      );
      dummy.scale.set(1, rs, 1);
      dummy.updateMatrix();
      reedInst.setMatrixAt(idx, dummy.matrix);
    });
    reedInst.instanceMatrix.needsUpdate = true;
    reedInst.computeBoundingSphere();
    surfaceGroup.add(reedInst);
  }

  // Fallen Mossy Logs scattered in woodland pockets
  const logSpots: [number, number, number][] = [];
  for (let i = 10; i < interiorTrees.length; i += 28) {
    const t = interiorTrees[i];
    if (Math.abs(t.x) > 140 || Math.abs(t.z) > 130) continue;
    logSpots.push([t.x + 1.1, t.z - 0.9, natureRand(i * 6.1) * Math.PI]);
  }
  if (logSpots.length > 0) {
    const logGeo = new THREE.CylinderGeometry(0.22, 0.28, 3.1, 7);
    logGeo.rotateZ(Math.PI / 2);
    const logInst = new THREE.InstancedMesh(logGeo, barkMat, logSpots.length);
    logSpots.forEach(([lx, lz, rot], idx) => {
      const ly = groundHeightAt(lx, lz, false) + 0.14;
      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(0, rot, 0.04);
      dummy.scale.set(0.85 + (idx % 3) * 0.16, 1, 1);
      dummy.updateMatrix();
      logInst.setMatrixAt(idx, dummy.matrix);
    });
    logInst.instanceMatrix.needsUpdate = true;
    logInst.computeBoundingSphere();
    surfaceGroup.add(logInst);
  }

  // Sculpted riverbanks & hillside boulders via InstancedMesh
  const rockPts: [number, number, number][] = [];
  for (let i = 2; i < riverExclPts.length - 2; i += 2) {
    const rp = riverExclPts[i];
    const side = i % 4 === 0 ? 1 : -1;
    const rx = rp.x + side * (8.8 + (i % 3) * 1.1);
    const rz = rp.z + ((i * 7) % 5) - 2;
    rockPts.push([rx, rz, 0.75 + (i % 4) * 0.28]);
  }
  const boulderGeo = new THREE.IcosahedronGeometry(0.85, 1);
  boulderGeo.scale(1.25, 0.78, 1.05);
  const boulderInst = new THREE.InstancedMesh(boulderGeo, stoneWallMat, rockPts.length);
  rockPts.forEach(([bx, bz, bs], idx) => {
    const by = groundHeightAt(bx, bz, false) - 0.15;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(idx * 0.4, idx * 1.1, idx * 0.3);
    dummy.scale.set(bs, bs * 0.85, bs);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(idx, dummy.matrix);
  });
  boulderInst.instanceMatrix.needsUpdate = true;
  boulderInst.computeBoundingSphere();
  surfaceGroup.add(boulderInst);

  // =========================================================================
  // UNDERGROUND KANALISATION & SCHWARZMARKT-HALLE (y = -14)
  // =========================================================================
  const UY = -14;
  const sewerWallMat = new THREE.MeshStandardMaterial({ map: sewerBrickTex, roughness: 0.82 });
  const sewerFloorMat = new THREE.MeshStandardMaterial({ color: 0x4b5552, roughness: 0.85 });
  const sewerWaterMat = new THREE.MeshStandardMaterial({
    color: 0x3f6212,
    emissive: 0x1a2e05,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.2,
    envMapIntensity: 1.2,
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

  // Heavy Van Barrier & Steel Guardrails around Auto-Fahrstuhl Bay (confines Van to lift lane)
  const hazardYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.42,
    metalness: 0.25,
  });
  const barrierSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.6,
  });

  // 1. North & South steel guardrails + concrete curbs flanking the elevator lane (z = -65.85 & -58.15)
  [-65.85, -58.15].forEach((rz) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.34, 0.44), concreteMat);
    curb.position.set(19.9, UY + 0.17, rz);
    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.14, 0.18), hazardYellowMat);
    upperBeam.position.set(19.9, UY + 1.02, rz);
    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.14, 0.18), barrierSteelMat);
    lowerBeam.position.set(19.9, UY + 0.62, rz);
    undergroundGroup.add(curb, upperBeam, lowerBeam);
    for (let px = 13.4; px <= 26.4; px += 2.6) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.22), darkTrimMat);
      post.position.set(px, UY + 0.58, rz);
      undergroundGroup.add(post);
    }
  });

  // 2. Central heavy concrete crash barrier blocking Van exit into main Schwarzmarkt hall (z = -63.8..-60.2)
  const centerJerseyBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.88, 3.6), concreteMat);
  centerJerseyBase.position.set(13.3, UY + 0.44, -62.0);
  const centerTopBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 3.64), hazardYellowMat);
  centerTopBar.position.set(13.3, UY + 0.99, -62.0);
  undergroundGroup.add(centerJerseyBase, centerTopBar);
  [-63.5, -62.6, -61.4, -60.5].forEach((bz) => {
    const bollard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.14, 1.24, 10),
      Math.round(Math.abs(bz) * 10) % 2 === 0 ? hazardYellowMat : darkTrimMat,
    );
    bollard.position.set(13.3, UY + 0.62, bz);
    undergroundGroup.add(bollard);
  });
  const barrierSignTex = createSignTexture(
    'VAN-SPERRE · PARKEN',
    '#451a03',
    '#fef08a',
    '#f59e0b',
    anisotropy,
  );
  const barrierSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.56, 2.7),
    new THREE.MeshStandardMaterial({
      map: barrierSignTex,
      emissive: 0x78350f,
      emissiveIntensity: 0.45,
    }),
  );
  barrierSign.position.set(13.62, UY + 1.38, -62.0);
  undergroundGroup.add(barrierSign);

  // 3. Outer archway barrier wings & illuminated pedestrian walkway strips (z = -64.7 & z = -59.3)
  [
    [-66.8, 2.4],
    [-57.2, 2.4],
  ].forEach(([wz, len]) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.92, len), concreteMat);
    wing.position.set(13.3, UY + 0.46, wz);
    const wingCap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, len), hazardYellowMat);
    wingCap.position.set(13.3, UY + 1.0, wz);
    undergroundGroup.add(wing, wingCap);
  });
  [-64.7, -59.3].forEach((gz) => {
    const passStrip = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.03, 1.55),
      new THREE.MeshBasicMaterial({ color: 0x22c55e }),
    );
    passStrip.position.set(13.3, UY + 0.02, gz);
    undergroundGroup.add(passStrip);
  });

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

  const sewerPointCoords: [number, number, number, number, number, number][] = [
    [0, UY + 3.8, -20, 0xfef3c7, 28, 28],
    [0, UY + 3.8, -34, 0xd9f99d, 30, 30],
    [0, UY + 3.8, -47, 0xfef3c7, 32, 30],
    [-6.5, UY + 5.3, -59, 0xfef3c7, 56, 38],
    [6.5, UY + 5.3, -59, 0xfef3c7, 56, 38],
    [0, UY + 5.3, -68, 0xecfdf5, 62, 40],
    [20, UY + 5.3, -62, 0xe0f2fe, 58, 38],
  ];
  sewerPointCoords.forEach(([lx, ly, lz, col, intensity, distance]) => {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 8, 8),
      new THREE.MeshBasicMaterial({ color: col }),
    );
    bulb.position.set(lx, ly, lz);
    undergroundGroup.add(bulb);
    const pLight = new THREE.PointLight(col, intensity, distance, 1.12);
    pLight.position.set(lx, ly - 0.3, lz);
    undergroundGroup.add(pLight);
  });

  // Bright industrial fluorescent light bars across Schwarzmarkt ceiling & Garage Bay
  const bmFluorescentMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  [
    [-6, UY + 6.08, -66],
    [6, UY + 6.08, -66],
    [0, UY + 6.08, -56],
    [20, UY + 6.08, -62],
  ].forEach(([fx, fy, fz]) => {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.1, 0.38), bmFluorescentMat);
    fixture.position.set(fx, fy, fz);
    undergroundGroup.add(fixture);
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
    new THREE.BoxGeometry(4.4, 0.95, 0.22),
    new THREE.MeshStandardMaterial({
      map: organSignTex,
      emissive: 0x14532d,
      emissiveIntensity: 0.55,
    }),
  );
  organSign.position.set(-7.6, UY + 3.2, -73.4);
  undergroundGroup.add(organSign);

  const organCounter = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.15, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.35 }),
  );
  organCounter.position.set(-7.6, UY + 0.57, -67.5);
  undergroundGroup.add(organCounter);
  addUndergroundCollider(-10.0, -5.2, -68.3, -66.7);

  // Surgical cooler box on Organ Buyer counter
  const coolerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.5, 0.62),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
  );
  coolerBox.position.set(-8.8, UY + 1.4, -67.5);
  const coolerLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.1, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 }),
  );
  coolerLid.position.set(-8.8, UY + 1.66, -67.5);
  const cashCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.22, 0.58),
    new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.5, roughness: 0.3 }),
  );
  cashCase.position.set(-6.3, UY + 1.26, -67.5);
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
  organBuyerRig.root.position.set(-7.6, UY, -69.6);
  undergroundGroup.add(organBuyerRig.root);

  staticInteractables.push({
    id: 'organ-buyer',
    type: 'organ_buyer',
    title: 'Dr. Kroll · Organ-Ankauf',
    subtitle: 'Organe gegen Bargeld verkaufen',
    district: 'kanalisation',
    x: -7.6,
    y: UY,
    z: -65.8,
    radius: 3.1,
  });

  // --- STALL 2 (CENTER): MARCO · HEHLER (WERTSACHEN-ANKAUF) ---
  const fenceSignTex = createSignTexture(
    'HEHLER · ANKAUF',
    '#451a03',
    '#fef3c7',
    '#f59e0b',
    anisotropy,
  );
  const fenceSign = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.95, 0.22),
    new THREE.MeshStandardMaterial({
      map: fenceSignTex,
      emissive: 0x78350f,
      emissiveIntensity: 0.58,
    }),
  );
  fenceSign.position.set(0, UY + 3.2, -73.4);
  undergroundGroup.add(fenceSign);

  const fenceCounter = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.15, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.52, metalness: 0.38 }),
  );
  fenceCounter.position.set(0, UY + 0.57, -67.5);
  undergroundGroup.add(fenceCounter);
  addUndergroundCollider(-2.4, 2.4, -68.3, -66.7);

  // Display props on Marco's counter: flatscreen TV, gold bar & red velvet jewelry box
  const displayTv = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.62, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.22, metalness: 0.5 }),
  );
  displayTv.position.set(-1.15, UY + 1.5, -67.5);
  const displayTvScr = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.52, 0.02),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
    }),
  );
  displayTvScr.position.set(-1.15, UY + 1.5, -67.44);
  const fenceJewelBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.2, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 }),
  );
  fenceJewelBox.position.set(0.35, UY + 1.25, -67.48);
  const fenceGoldBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.14, 0.22),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      metalness: 0.82,
      roughness: 0.2,
    }),
  );
  fenceGoldBar.position.set(1.25, UY + 1.22, -67.5);
  undergroundGroup.add(displayTv, displayTvScr, fenceJewelBox, fenceGoldBar);

  const fenceDealerRig = buildNPC(
    {
      skinHex: '#cfa07b',
      shirtHex: '#92400e',
      pantsHex: '#18181b',
      hasGlasses: true,
      hasStache: true,
    },
    anisotropy,
  );
  fenceDealerRig.root.position.set(0, UY, -69.6);
  undergroundGroup.add(fenceDealerRig.root);

  staticInteractables.push({
    id: 'fence-dealer',
    type: 'fence_dealer',
    title: 'Marco · Hehler',
    subtitle: 'Schmuck, TV & Wertsachen verkaufen',
    district: 'kanalisation',
    x: 0,
    y: UY,
    z: -65.8,
    radius: 3.1,
  });

  // --- STALL 3 (RIGHT): VIKTOR · WAFFENHANDEL ---
  const weaponSignTex = createSignTexture(
    'WAFFENHANDEL',
    '#450a0a',
    '#fecaca',
    '#ef4444',
    anisotropy,
  );
  const weaponSign = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.95, 0.22),
    new THREE.MeshStandardMaterial({
      map: weaponSignTex,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.55,
    }),
  );
  weaponSign.position.set(7.6, UY + 3.2, -73.4);
  undergroundGroup.add(weaponSign);

  const weaponCounter = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.15, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.52, metalness: 0.42 }),
  );
  weaponCounter.position.set(7.6, UY + 0.57, -67.5);
  undergroundGroup.add(weaponCounter);
  addUndergroundCollider(5.2, 10.0, -68.3, -66.7);

  // Weapon rack & display props on Weapon Dealer counter
  const ammoCrate = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.48, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.75 }),
  );
  ammoCrate.position.set(6.3, UY + 1.38, -67.5);
  const displayBat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.035, 1.0, 10),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5 }),
  );
  displayBat.rotation.z = Math.PI / 2;
  displayBat.position.set(8.7, UY + 1.21, -67.5);
  undergroundGroup.add(ammoCrate, displayBat);

  const crateMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5, metalness: 0.35 });
  [
    [-11.8, -71.5, 1.8, 1.4, 1.8],
    [-9.8, -56, 2.0, 1.8, 2.0],
    [11.8, -71.5, 1.8, 1.4, 1.8],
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
  weaponDealerRig.root.position.set(7.6, UY, -69.6);
  undergroundGroup.add(weaponDealerRig.root);

  staticInteractables.push({
    id: 'weapon-dealer',
    type: 'weapon_dealer',
    title: 'Viktor · Waffenhändler',
    subtitle: 'Waffen & Ausrüstung kaufen',
    district: 'kanalisation',
    x: 7.6,
    y: UY,
    z: -65.8,
    radius: 3.1,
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

  buildExitLadder('exit-markt', -2.8, -14.8, 'DOWNTOWN', {
    x: -14,
    y: 0,
    z: -25.5,
    yaw: 0,
    underground: false,
  });
  buildExitLadder('exit-hafen', 2.8, -14.8, 'EAST HARBOR', {
    x: 84,
    y: 0,
    z: 26.5,
    yaw: Math.PI,
    underground: false,
  });
  buildExitLadder('exit-rustmill', -3.9, -22.5, 'SOUTHBRIDGE', {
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

  staticInteractables.push({
    id: 'bm-business-desk',
    type: 'business',
    title: 'Schwarzmarkt-Terminal',
    subtitle: 'Immobilien & Untergrund-Imperium ausbauen',
    district: 'kanalisation',
    x: 3.5,
    y: UY,
    z: -68.5,
    radius: 2.8,
  });

  staticInteractables.push({
    id: 'bm-contract-board',
    type: 'contract',
    title: 'Auftrags-Tafel',
    subtitle: 'VIP-Verträge & Organ-Kopfgeld annehmen',
    district: 'kanalisation',
    x: -3.5,
    y: UY,
    z: -68.5,
    radius: 2.8,
  });

  staticInteractables.push({
    id: 'van-wardrobe',
    type: 'wardrobe',
    title: 'Garderobe & Verkleidungen',
    subtitle: 'Outfit wechseln & Fahndung abschütteln',
    district: 'waldstueck',
    x: 0.85,
    y: -32,
    z: 1.8,
    radius: 2.2,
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
  // Van confinement barriers in Schwarzmarkt Auto-Fahrstuhl bay
  for (const barrier of SCHWARZMARKT_VAN_BARRIERS) {
    addUndergroundCollider(barrier.minX, barrier.maxX, barrier.minZ, barrier.maxZ);
  }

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

  // Cargo box: width 3.8m (x: -1.9..1.9), length 6.4m (z: -3.2..3.2), height 2.55m
  const vFloor = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.2, 6.6), vanFloorMat);
  vFloor.position.set(0, VY - 0.1, 0);
  const vCeil = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.2, 6.6), vanSteelWallMat);
  vCeil.position.set(0, VY + 2.65, 0);
  const vWallL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.7, 6.6), vanSteelWallMat);
  vWallL.position.set(-1.98, VY + 1.3, 0);
  const vWallR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.7, 6.6), vanSteelWallMat);
  vWallR.position.set(1.98, VY + 1.3, 0);
  const vWallFront = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.7, 0.18), vanSteelWallMat);
  vWallFront.position.set(0, VY + 1.3, -3.25);
  const vRearDoors = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 2.7, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.55, metalness: 0.4 }),
  );
  vRearDoors.position.set(0, VY + 1.3, 3.25);
  // Center seam & handle bars on rear double doors
  const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.08), darkTrimMat);
  doorSeam.position.set(0, VY + 1.25, 3.14);
  const doorHandleL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), stainlessMat);
  doorHandleL.position.set(-0.22, VY + 1.1, 3.12);
  const doorHandleR = doorHandleL.clone();
  doorHandleR.position.x = 0.22;

  // Bulkhead cab window at front
  const cabWindow = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.36, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 }),
  );
  cabWindow.position.set(-0.62, VY + 2.06, -3.14);

  // Ribbed interior wall struts
  for (let rz = -2.4; rz <= 2.4; rz += 1.2) {
    [-1.87, 1.87].forEach((rx) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.55, 0.12), darkTrimMat);
      rib.position.set(rx, VY + 1.28, rz);
      vanInteriorGroup.add(rib);
    });
  }

  // Overhead LED light strips + point lights
  const ledStrip1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.06, 3.0),
    new THREE.MeshBasicMaterial({ color: 0xf0fdf4 }),
  );
  ledStrip1.position.set(0, VY + 2.52, -0.35);
  const vanLight1 = new THREE.PointLight(0xe0f2fe, 18, 10, 1.3);
  vanLight1.position.set(0, VY + 2.35, -0.4);
  const vanLight2 = new THREE.PointLight(0xfef3c7, 12, 8, 1.3);
  vanLight2.position.set(0, VY + 2.25, 2.0);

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
  opTable.position.set(-0.62, VY, 0.15);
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
  const lampMount = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), stainlessMat);
  lampMount.position.set(0, 2.25, 0);
  const lampHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.12, 14),
    stainlessMat,
  );
  lampHead.position.set(0, 1.98, 0);
  const lampGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.04, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  lampGlow.position.set(0, 1.91, 0);
  opTable.add(tableFrame, tablePad, headRest, lampMount, lampHead, lampGlow);
  vanInteriorGroup.add(opTable);

  // Lying NPC placeholder on the operating table (shown when an NPC is placed on it)
  const tableNpcGroup = new THREE.Group();
  tableNpcGroup.position.set(-0.62, VY + 1.06, 0.15);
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

  // --- WAFFEN-WERKBANK / CRAFTING-TABLE (Front-left wall inside Van Rear) ---
  const craftBench = new THREE.Group();
  craftBench.position.set(-0.68, VY, -2.65);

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

  // --- FLEISCHERHAKEN-SCHIENE (Max. 5 extra NPCs right next to the Crafting-Table) ---
  const hookRailBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 3.3, 10),
    stainlessMat,
  );
  hookRailBar.rotation.x = Math.PI / 2;
  hookRailBar.position.set(1.32, VY + 2.42, -1.15);
  vanInteriorGroup.add(hookRailBar);

  [-2.68, -1.15, 0.38].forEach((bz) => {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), benchFrameMat);
    bracket.position.set(1.32, VY + 2.48, bz);
    const sideArm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.06), benchFrameMat);
    sideArm.position.set(1.6, VY + 2.42, bz);
    vanInteriorGroup.add(bracket, sideArm);
  });

  // Stainless drip tray below the 5 meat hooks
  const dripTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.04, 3.35),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.78 }),
  );
  dripTray.position.set(1.32, VY + 0.02, -1.15);
  dripTray.userData.isMeatHook = true;
  vanInteriorGroup.add(dripTray);

  const hookSignTex = createSignTexture(
    'FLEISCHERHAKEN (5x)',
    '#450a0a',
    '#fecaca',
    '#ef4444',
    anisotropy,
  );
  const hookSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.28, 0.04),
    new THREE.MeshStandardMaterial({
      map: hookSignTex,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.5,
    }),
  );
  hookSign.position.set(1.12, VY + 2.15, -3.12);
  hookSign.userData.isMeatHook = true;
  vanInteriorGroup.add(hookSign);

  const hookZPositions = [-2.55, -1.85, -1.15, -0.45, 0.25];
  const hookNpcSlots: HookNpcSlot[] = hookZPositions.map((hz, idx) => {
    const hookGroup = new THREE.Group();
    hookGroup.position.set(1.32, VY + 2.42, hz);

    const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.09), benchFrameMat);
    trolley.position.set(0, 0, 0);
    const chainRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8),
      toolSteelMat,
    );
    chainRod.position.set(0, -0.22, 0);
    const hookBendTop = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.014, 8, 12, Math.PI * 1.25),
      toolSteelMat,
    );
    hookBendTop.position.set(0, -0.47, 0);
    hookBendTop.rotation.y = Math.PI / 2;
    const hookTip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.08, 8), toolSteelMat);
    hookTip.position.set(-0.048, -0.43, 0);
    hookTip.rotation.z = -0.35;

    // Invisible generous hit-target along the hook & hanging body column for easy clicking
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 2.0, 0.56),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitBox.position.set(0, -1.1, 0);

    const npcGroup = new THREE.Group();
    npcGroup.position.set(0, -2.02, 0);

    const hookRig = buildNPC(
      {
        skinHex: '#f1c7a4',
        shirtHex: '#0284c7',
        pantsHex: '#1e293b',
        hairHex: '#451a03',
      },
      anisotropy,
    );
    hookRig.root.rotation.y = -Math.PI / 2;
    applyRagdollPose(hookRig, {
      torsoPitch: 0.08,
      torsoRoll: 0,
      headX: 0.42,
      headZ: 0.06,
      leftArmX: 0.14,
      leftArmZ: 0.12,
      rightArmX: 0.14,
      rightArmZ: -0.12,
      leftElbowX: -0.18,
      rightElbowX: -0.18,
      leftLegX: 0.1,
      leftLegZ: 0.05,
      rightLegX: 0.16,
      rightLegZ: -0.05,
      leftKneeX: 0.25,
      rightKneeX: 0.32,
    });
    if (hookRig.contactShadow) hookRig.contactShadow.visible = false;
    npcGroup.add(hookRig.root);
    npcGroup.visible = false;

    hookGroup.add(trolley, chainRod, hookBendTop, hookTip, hitBox, npcGroup);
    hookGroup.traverse((obj) => {
      obj.userData.isMeatHook = true;
      obj.userData.hookSlotIndex = idx;
    });
    vanInteriorGroup.add(hookGroup);

    return { hookGroup, npcGroup, rig: hookRig };
  });

  // --- HANDWERKER-WERKZEUGE AN DEN WÄNDEN (Pegboard on left wall + rear right) ---
  const buildToolWall = (wx: number, dir: 1 | -1, zCenter = -0.2) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 2.6), pegboardMat);
    board.position.set(wx, VY + 1.48, zCenter);
    vanInteriorGroup.add(board);

    const tx = wx + dir * 0.06;

    // 1. Big Wrench (Schraubenschlüssel)
    const wrenchShaft = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.06), toolSteelMat);
    wrenchShaft.position.set(tx, VY + 1.52, zCenter - 0.85);
    const wrenchJaw = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 0.14), toolSteelMat);
    wrenchJaw.position.set(tx, VY + 1.74, zCenter - 0.85);
    vanInteriorGroup.add(wrenchShaft, wrenchJaw);

    // 2. Hammer
    const hammerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.44, 0.05), woodDeckMat);
    hammerHandle.position.set(tx, VY + 1.48, zCenter - 0.4);
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.22), toolSteelMat);
    hammerHead.position.set(tx, VY + 1.72, zCenter - 0.4);
    vanInteriorGroup.add(hammerHandle, hammerHead);

    // 3. Hand Saw (Fuchsschwanz-Säge)
    const sawBlade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.56, 0.16), toolSteelMat);
    sawBlade.position.set(tx, VY + 1.44, zCenter + 0.15);
    const sawGrip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.18), toolRedMat);
    sawGrip.position.set(tx, VY + 1.78, zCenter + 0.15);
    vanInteriorGroup.add(sawBlade, sawGrip);

    // 4. Screwdrivers (Schraubendreher)
    [0.63, 0.83].forEach((sz, idx) => {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), toolSteelMat);
      shaft.position.set(tx, VY + 1.42, zCenter + sz);
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.024, 0.14, 8),
        idx === 0 ? toolYellowMat : toolRedMat,
      );
      grip.position.set(tx, VY + 1.62, zCenter + sz);
      vanInteriorGroup.add(shaft, grip);
    });

    // 5. Pliers (Zange)
    const pGripL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), toolRedMat);
    pGripL.position.set(tx, VY + 1.45, zCenter + 1.13);
    pGripL.rotation.x = 0.18;
    const pGripR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), toolRedMat);
    pGripR.position.set(tx, VY + 1.45, zCenter + 1.2);
    pGripR.rotation.x = -0.18;
    const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.09), toolSteelMat);
    pHead.position.set(tx, VY + 1.62, zCenter + 1.165);
    vanInteriorGroup.add(pGripL, pGripR, pHead);
  };

  buildToolWall(-1.85, 1, -0.1);
  buildToolWall(1.85, -1, 1.85);

  // Red craftsman toolbox on the van floor front-left beside Crafting-Table
  const toolBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.56), toolRedMat);
  toolBox.position.set(-1.62, VY + 0.17, -2.55);
  vanInteriorGroup.add(toolBox);

  // Colliders inside Van Interior (keep player inside walls, around operating table, crafting bench & meat hooks)
  vanInteriorColliders.push(
    { minX: -2.2, maxX: -1.72, minZ: -3.5, maxZ: 3.5, maxY: -28 },
    { minX: 1.72, maxX: 2.2, minZ: -3.5, maxZ: 3.5, maxY: -28 },
    { minX: -2.2, maxX: 2.2, minZ: -3.5, maxZ: -2.95, maxY: -28 },
    { minX: -2.2, maxX: 2.2, minZ: 2.95, maxZ: 3.5, maxY: -28 },
    // Operating table collider (left-center, leaving spacious central aisle)
    { minX: -1.16, maxX: -0.1, minZ: -1.02, maxZ: 1.32, maxY: -28 },
    // Crafting-Table collider at front-left wall
    { minX: -1.46, maxX: 0.1, minZ: -3.05, maxZ: -2.28, maxY: -28 },
    // Fleischerhaken rack collider along right side beside Crafting-Table
    { minX: 0.92, maxX: 1.95, minZ: -2.95, maxZ: 0.65, maxY: -28 },
  );

  vanInteriorGroup.visible = false;

  // Build enterable building door registry (9 public + 21 private homes) and shared interior system
  const buildingDoors = buildOakbridgeBuildingDoors();
  const buildingInteriors = buildBuildingInteriorSystem(scene);

  // Subtle single-draw-call doorway welcome mat markers so players spot enterable doors immediately
  const matGeo = new THREE.BoxGeometry(1.45, 0.045, 0.82);
  const matBaseMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.05,
    emissive: 0x111827,
    emissiveIntensity: 0.25,
  });
  const doorMatInst = new THREE.InstancedMesh(matGeo, matBaseMat, buildingDoors.length);
  doorMatInst.receiveShadow = true;
  doorMatInst.castShadow = false;
  const _doorMatDummy = new THREE.Object3D();
  const _doorMatColor = new THREE.Color();
  buildingDoors.forEach((door, i) => {
    const gy = groundHeightAt(door.doorX, door.doorZ, false);
    _doorMatDummy.position.set(door.doorX, gy + 0.028, door.doorZ);
    _doorMatDummy.rotation.set(0, door.exitYaw, 0);
    _doorMatDummy.updateMatrix();
    doorMatInst.setMatrixAt(i, _doorMatDummy.matrix);
    // Emerald tint for freely enterable public buildings, warm amber for crowbar-locked private homes
    _doorMatColor.setHex(door.isPublic ? 0x10b981 : 0xf59e0b);
    doorMatInst.setColorAt(i, _doorMatColor);
  });
  doorMatInst.instanceMatrix.needsUpdate = true;
  if (doorMatInst.instanceColor) doorMatInst.instanceColor.needsUpdate = true;
  surfaceGroup.add(doorMatInst);

  return {
    surfaceColliders,
    undergroundColliders,
    vanInteriorColliders,
    treeHash,
    gasStationInteriors,
    patrols,
    pedestrians,
    ejectedDriverPool,
    trafficCars,
    parkedCars,
    dynamicProps,
    goreSystem,
    playerVan,
    tableNpcGroup,
    tableNpcRig: tableNpcDummy,
    hookNpcSlots,
    workbenchPistolGroup: wbPistol,
    workbenchSuppressorMounted: wbSuppMounted,
    workbenchSuppressorLoose: wbSuppLoose,
    boatMesh,
    sewerBeacons,
    waterTextures: [riverWaterTex, bayWaterTex],
    groundHeightAt,
    staticInteractables,
    skyDome: skyDomeResult.mesh,
    skyDomeMat: skyDomeResult.mat,
    surfaceGroup,
    undergroundGroup,
    vanInteriorGroup,
    buildingDoors,
    buildingInteriors,
    dynamicLightSources,
    asphaltMat,
    sidewalkMat,
    cobbleMat,
    windowGlassMat,
    warmWindowMat,
    lampBulbMat,
    lampBulbInst: bulbInst,
    puddleInst,
    puddleMat,
    spawnExtraPoliceOfficer,
    removeExtraPoliceOfficer,
    spawnExtraPoliceCar,
    removeExtraPoliceCar,
  };
}
