import * as THREE from 'three';
import { AABB, InteractablePoint, OrganItem } from '../types/game';
import {
  createAsphaltTexture,
  createBrickTexture,
  createCobbleTexture,
  createGrassTexture,
  createSidewalkTexture,
  createSignTexture,
} from './textures';
import { buildNPC, buildPistolModel, CharacterRig } from './character';
import {
  createRagdollState,
  PedestrianState,
  RagdollBody,
} from './combatPhysics';
import { generateNpcOrgans, SEWER_ENTRANCES } from './worldData';

export interface WorldPatrol {
  id: string;
  rig: CharacterRig;
  waypoints: THREE.Vector2[];
  currentIdx: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
}

export interface WorldPedestrian extends RagdollBody {
  id: string;
  name: string;
  rig: CharacterRig;
  waypoints: THREE.Vector2[];
  currentIdx: number;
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
  wheels: THREE.Mesh[];
  waypoints: THREE.Vector2[];
  currentIdx: number;
  x: number;
  z: number;
  yaw: number;
  baseSpeed: number;
  currentSpeed: number;
  colorHex: string;
  honkCooldown: number;
  waitTimer: number;
  bypassTimer: number;
}

export interface PlayerVanRig {
  mesh: THREE.Group;
  frontWheels: THREE.Group[];
  allWheelMeshes: THREE.Mesh[];
  headlights: THREE.Mesh[];
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
}

export interface BuiltWorld {
  surfaceColliders: AABB[];
  undergroundColliders: AABB[];
  vanInteriorColliders: AABB[];
  patrols: WorldPatrol[];
  pedestrians: WorldPedestrian[];
  trafficCars: WorldTrafficCar[];
  playerVan: PlayerVanRig;
  tableNpcGroup: THREE.Group;
  workbenchPistolGroup: THREE.Group;
  workbenchSuppressorMounted: THREE.Object3D;
  workbenchSuppressorLoose: THREE.Object3D;
  boatMesh: THREE.Group;
  sewerBeacons: THREE.Mesh[];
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
  const patrols: WorldPatrol[] = [];
  const pedestrians: WorldPedestrian[] = [];
  const trafficCars: WorldTrafficCar[] = [];
  const staticInteractables: InteractablePoint[] = [];
  const sewerBeacons: THREE.Mesh[] = [];

  const surfaceGroup = new THREE.Group();
  const undergroundGroup = new THREE.Group();
  const vanInteriorGroup = new THREE.Group();
  scene.add(surfaceGroup, undergroundGroup, vanInteriorGroup);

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

  // --- TEXTURES & SCHEDULE-I STYLIZED MATERIALS ---
  const grassTex = createGrassTexture(anisotropy, 56, 56);
  const asphaltTex = createAsphaltTexture(anisotropy, 4, 4);
  const sidewalkTex = createSidewalkTexture(anisotropy, 18, 18);
  const cobbleTex = createCobbleTexture(anisotropy, 10, 10);
  const brickRedTex = createBrickTexture('#a44838', '#dcd1c0', anisotropy, 3, 2);
  const brickTanTex = createBrickTexture('#cca172', '#e6dccb', anisotropy, 3, 2);
  const brickGrayTex = createBrickTexture('#606873', '#9aa1ab', anisotropy, 4, 2);
  const sewerBrickTex = createBrickTexture('#3c4a40', '#1f2922', anisotropy, 4, 2);

  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 });
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x7c5b3e, roughness: 0.95 });
  const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.85 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.86 });
  const cobbleMat = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.88 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x919396, roughness: 0.85 });
  const woodDeckMat = new THREE.MeshStandardMaterial({ color: 0x855c3c, roughness: 0.84 });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e222a,
    roughness: 0.55,
    metalness: 0.18,
  });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.14,
    metalness: 0.72,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.28,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.22,
    metalness: 0.25,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.42,
  });

  // --- GROUND HEIGHT FUNCTION (3 Bridges + Underground + Van Interior) ---
  const groundHeightAt = (
    x: number,
    z: number,
    underground: boolean,
    vanInterior = false,
  ): number => {
    if (vanInterior) return -32;
    if (underground) return -14;
    if (z >= 20 && z <= 42) {
      // Main Oakbridge at x = 0
      if (x >= -6.4 && x <= 6.4) {
        const t = (z - 20) / 22;
        return Math.sin(t * Math.PI) * 0.78 + 0.08;
      }
      // West Bridge at x = -76
      if (x >= -81.4 && x <= -70.6) {
        const t = (z - 20) / 22;
        return Math.sin(t * Math.PI) * 0.62 + 0.08;
      }
      // East Bridge at x = 78
      if (x >= 72.6 && x <= 83.4) {
        const t = (z - 20) / 22;
        return Math.sin(t * Math.PI) * 0.62 + 0.08;
      }
    }
    return 0;
  };

  // --- EXPANDED TERRAIN & ROLLING HILLS ---
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  surfaceGroup.add(ground);

  const hillMat = new THREE.MeshStandardMaterial({ color: 0x4f843d, roughness: 0.94 });
  const hillCoords: [number, number, number, number][] = [
    [-195, -175, 55, 22],
    [0, -195, 65, 24],
    [195, -175, 55, 22],
    [-205, 0, 50, 20],
    [205, 0, 50, 20],
    [-195, 185, 58, 22],
    [195, 185, 58, 22],
    [0, 200, 68, 20],
  ];
  hillCoords.forEach(([hx, hz, rad, h]) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 9), hillMat);
    hill.position.set(hx, h * 0.45 - 1, hz);
    hill.receiveShadow = true;
    surfaceGroup.add(hill);
  });

  // --- OAK RIVER (z = 24..38, cleanly separated from north z<=18 and south z>=44) ---
  const riverBed = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 16),
    new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.9 }),
  );
  riverBed.rotation.x = -Math.PI / 2;
  riverBed.position.set(0, 0.015, 31);
  surfaceGroup.add(riverBed);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0891b2,
    roughness: 0.14,
    metalness: 0.15,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.84,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(500, 13.6, 40, 4), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, 0.04, 31);
  waterMesh.receiveShadow = true;
  surfaceGroup.add(waterMesh);

  const bankGeo = new THREE.BoxGeometry(500, 0.48, 1.4);
  const northBank = new THREE.Mesh(bankGeo, concreteMat);
  northBank.position.set(0, 0.22, 23.5);
  const southBank = new THREE.Mesh(bankGeo, concreteMat);
  southBank.position.set(0, 0.22, 38.5);
  surfaceGroup.add(northBank, southBank);

  // --- WINDING ROAD NETWORK (Zero road segments ever cross z = 20..42!) ---
  const addRoadSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width = 8.5,
    isDirt = false,
  ) => {
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const vertical = Math.abs(dz) > Math.abs(dx);
    const w = vertical ? width : len + width * 0.5;
    const d = vertical ? len + width * 0.5 : width;

    if (!isDirt) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(w + 3.4, 0.08, d + 3.4), sidewalkMat);
      walk.position.set(cx, 0.04, cz);
      walk.receiveShadow = true;
      surfaceGroup.add(walk);
    }

    const road = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.05, d),
      isDirt ? dirtMat : asphaltMat,
    );
    road.position.set(cx, isDirt ? 0.035 : 0.068, cz);
    road.receiveShadow = true;
    surfaceGroup.add(road);

    if (!isDirt) {
      const dashMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
      const count = Math.floor(len / 5.8);
      for (let i = 0; i < count; i++) {
        const offset = -len / 2 + 2.9 + i * 5.8;
        const dash = new THREE.Mesh(
          new THREE.BoxGeometry(vertical ? 0.22 : 2.4, 0.015, vertical ? 2.4 : 0.22),
          dashMat,
        );
        dash.position.set(vertical ? cx : cx + offset, 0.098, vertical ? cz + offset : cz);
        surfaceGroup.add(dash);
      }
    }
  };

  // North Bank Roads (All Z <= 16)
  addRoadSegment(-132, 12, 132, 12, 8.5); // Riverside Blvd North
  addRoadSegment(-132, -34, 132, -34, 8.5); // Main Avenue North
  addRoadSegment(-114, -88, 120, -88, 8.5); // North Ring Road
  addRoadSegment(-36, -62, 38, -62, 7.2); // Altstadt Cross Lane
  addRoadSegment(-116, -62, -76, -62, 7.2); // Motel Side Lane
  addRoadSegment(78, -60, 122, -60, 7.2); // Maple Mid Lane
  addRoadSegment(78, -10, 122, -10, 7.2); // Maple South Cul-de-sac

  // North N-S Roads (All stop cleanly at z = 16 or z = 18 before river!)
  addRoadSegment(0, -88, 0, 16, 9.2); // Central Oakbridge Blvd
  addRoadSegment(-76, -88, -76, 16, 8.2); // West Pinehurst Ave
  addRoadSegment(78, -88, 78, 16, 8.2); // East Maple Ave
  addRoadSegment(-36, -62, -36, 12, 7.2); // Altstadt West Alley Rd
  addRoadSegment(36, -34, 36, 12, 7.2); // Bakery Backstreet
  addRoadSegment(-38, -88, -38, -34, 7.2); // Old Town North-West
  addRoadSegment(38, -88, 38, -34, 7.2); // Old Town North-East
  addRoadSegment(-116, -88, -116, -34, 7.5); // Motel Loop West
  addRoadSegment(-110, -34, -110, 12, 7.2); // Trailer Park Lane
  addRoadSegment(122, -88, 122, -10, 7.5); // Maple Outer Loop

  // South Bank Roads (All Z >= 46)
  addRoadSegment(-100, 48, 132, 48, 8.5); // Harbor & Rustmill Road
  addRoadSegment(-96, 96, 122, 96, 8.2); // South Dock & Yard Road
  addRoadSegment(-76, 74, -42, 74, 7.2); // Rustmill Side Alley

  // South N-S Roads (All start cleanly at z = 46 after river!)
  addRoadSegment(0, 46, 0, 118, 9.2); // South Central Blvd
  addRoadSegment(-76, 46, -76, 96, 8.2); // West Rustmill Ave
  addRoadSegment(78, 46, 78, 118, 8.2); // East Harbor Ave
  addRoadSegment(-42, 48, -42, 118, 7.5); // Rustmill Winding Lane
  addRoadSegment(42, 48, 42, 96, 7.5); // Container Service Rd
  addRoadSegment(122, 48, 122, 112, 7.5); // Dockside Spur East
  addRoadSegment(-96, 48, -96, 96, 7.5); // West Yard Connector

  // Forest Clearing Dirt Track (West-Waldstück -> West Yard Connector)
  addRoadSegment(-118, 114, -96, 114, 6.5, true);
  addRoadSegment(-96, 96, -96, 114, 6.5, true);

  // Zebra Crosswalks
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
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
  addCrosswalk(0, -28, true);
  addCrosswalk(0, -40, true);
  addCrosswalk(-6.5, -34, false);
  addCrosswalk(6.5, -34, false);
  addCrosswalk(0, 6, true);
  addCrosswalk(-76, 6, true);
  addCrosswalk(78, 6, true);
  addCrosswalk(0, 54, true);

  // --- THREE BRIDGES ACROSS OAK RIVER (z = 20..42) ---
  const buildBridge = (bx: number, width: number, isMain: boolean) => {
    const bridgeGroup = new THREE.Group();
    const segs = 12;
    const span = 22;
    const peak = isMain ? 0.78 : 0.62;
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs;
      const zPos = 20 + t * span;
      const yLift = Math.sin(t * Math.PI) * peak + 0.08;
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.28, span / segs + 0.18),
        asphaltMat,
      );
      deck.position.set(bx, yLift - 0.1, zPos);
      deck.receiveShadow = true;
      deck.castShadow = true;
      bridgeGroup.add(deck);

      [-width / 2 + 0.25, width / 2 - 0.25].forEach((rx) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.85, span / segs + 0.06),
          isMain ? concreteMat : darkTrimMat,
        );
        rail.position.set(bx + rx, yLift + 0.35, zPos);
        rail.castShadow = true;
        bridgeGroup.add(rail);
      });
    }
    addSurfaceCollider(bx - width / 2 + 0.2, 31, 0.55, 22, 2.5);
    addSurfaceCollider(bx + width / 2 - 0.2, 31, 0.55, 22, 2.5);

    if (isMain) {
      [-1, 1].forEach((sx) => {
        [-1, 1].forEach((sz) => {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.3, 1.15), concreteMat);
          pillar.position.set(bx + sx * (width / 2 - 0.3), 1.15, 31 + sz * 10.6);
          pillar.castShadow = true;
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(1.35, 0.28, 1.35),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.4 }),
          );
          cap.position.set(pillar.position.x, 2.4, pillar.position.z);
          bridgeGroup.add(pillar, cap);
        });
      });
    }
    surfaceGroup.add(bridgeGroup);
  };

  buildBridge(0, 12.6, true); // Central Oakbridge
  buildBridge(-76, 10.6, false); // West Bridge
  buildBridge(78, 10.6, false); // East Bridge

  // River invisible barriers between the 3 bridges (river spans z = 24..38)
  addSurfaceCollider(-116, 31, 70, 13.4, 2.0, 'Oak River');
  addSurfaceCollider(-38, 31, 62, 13.4, 2.0, 'Oak River');
  addSurfaceCollider(39, 31, 64, 13.4, 2.0, 'Oak River');
  addSurfaceCollider(118, 31, 70, 13.4, 2.0, 'Oak River');

  // --- HELPER: SCHEDULE-I BUILDING & HOUSE BUILDERS ---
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
  }) => {
    const g = new THREE.Group();
    g.position.set(opts.x, 0, opts.z);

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

    const faceZ = opts.signFace === 'north' ? -opts.d / 2 - 0.05 : opts.d / 2 + 0.05;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.35, 0.16), darkTrimMat);
    door.position.set(0, 1.38, faceZ);
    g.add(door);

    const stories = opts.stories ?? 1;
    for (let s = 0; s < stories; s++) {
      const wy = 2.05 + s * 3.1;
      [-opts.w * 0.3, opts.w * 0.3].forEach((wx) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.55, 0.14), darkTrimMat);
        frame.position.set(wx, wy, faceZ);
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 1.28, 0.18),
          s === 0 ? warmWindowMat : windowGlassMat,
        );
        win.position.set(wx, wy, faceZ);
        g.add(frame, win);
      });
      if (opts.d >= 8) {
        [-opts.w / 2 - 0.04, opts.w / 2 + 0.04].forEach((sx) => {
          [-opts.d * 0.24, opts.d * 0.24].forEach((sz) => {
            const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 1.85), darkTrimMat);
            sFrame.position.set(sx, wy, sz);
            const sWin = new THREE.Mesh(
              new THREE.BoxGeometry(0.18, 1.2, 1.55),
              s === 0 ? warmWindowMat : windowGlassMat,
            );
            sWin.position.set(sx, wy, sz);
            g.add(sFrame, sWin);
          });
        });
      }
    }

    if (opts.awningColor !== undefined) {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(opts.w * 0.72, 0.28, 1.6),
        new THREE.MeshStandardMaterial({ color: opts.awningColor, roughness: 0.72 }),
      );
      awning.position.set(0, 2.95, faceZ + (opts.signFace === 'north' ? -0.75 : 0.75));
      awning.rotation.x = opts.signFace === 'north' ? -0.22 : 0.22;
      awning.castShadow = true;
      g.add(awning);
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
    addSurfaceCollider(opts.x, opts.z, opts.w, opts.d, opts.h + 1, opts.signTitle);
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
    const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.76 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });

    const hw = 11.4 * scale;
    const hh = 6.2 * scale;
    const hd = 9.2 * scale;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(hw + 0.35, 0.36, hd + 0.35),
      darkTrimMat,
    );
    plinth.position.y = 0.18;

    const base = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), wallMat);
    base.position.y = 0.36 + hh / 2;
    base.castShadow = true;
    base.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.4 * scale, 3.4 * scale, 4), roofMat);
    roof.position.y = 0.36 + hh + 1.65 * scale;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;

    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(1.1 * scale, 3.0 * scale, 1.1 * scale),
      new THREE.MeshStandardMaterial({ map: brickRedTex, roughness: 0.85 }),
    );
    chimney.position.set(2.8 * scale, 0.36 + hh + 1.9 * scale, -1.8 * scale);

    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(4.8 * scale, 0.34, 1.8 * scale),
      woodDeckMat,
    );
    porch.position.set(0, 0.17, hd / 2 + 0.9 * scale);
    const porchRoof = new THREE.Mesh(
      new THREE.BoxGeometry(5.1 * scale, 0.22, 1.95 * scale),
      roofMat,
    );
    porchRoof.position.set(0, 3.15 * scale, hd / 2 + 0.9 * scale);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.45 * scale, 2.5 * scale, 0.16),
      darkTrimMat,
    );
    door.position.set(0, 0.36 + 1.25 * scale, hd / 2 + 0.05);

    // Ground & 2nd floor front + side windows
    [-3.3 * scale, 3.3 * scale].forEach((wx) => {
      [2.1 * scale, 4.7 * scale].forEach((wy, floorIdx) => {
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(2.0 * scale, 1.55 * scale, 0.16),
          whiteMat,
        );
        frame.position.set(wx, wy, hd / 2 + 0.05);
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(1.7 * scale, 1.28 * scale, 0.2),
          floorIdx === 0 ? warmWindowMat : windowGlassMat,
        );
        win.position.set(wx, wy, hd / 2 + 0.05);
        hGroup.add(frame, win);
      });
    });

    [-hd * 0.22, hd * 0.22].forEach((sz) => {
      [-hw / 2 - 0.05, hw / 2 + 0.05].forEach((sx) => {
        const sWin = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 1.35 * scale, 1.65 * scale),
          warmWindowMat,
        );
        sWin.position.set(sx, 2.2 * scale, sz);
        hGroup.add(sWin);
      });
    });

    hGroup.add(plinth, base, roof, chimney, porch, porchRoof, door);
    surfaceGroup.add(hGroup);
    const cw = Math.abs(Math.cos(rotY)) * (hw + 0.4) + Math.abs(Math.sin(rotY)) * (hd + 2.0);
    const cd = Math.abs(Math.sin(rotY)) * (hw + 0.4) + Math.abs(Math.cos(rotY)) * (hd + 2.0);
    addSurfaceCollider(hx, hz, cw, cd, hh + 3.2, 'Wohnhaus');
  };

  const buildTrailer = (tx: number, tz: number, colorHex: number) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 2.7, 3.4),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.55, metalness: 0.25 }),
    );
    hull.position.y = 1.75;
    hull.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(8.56, 0.45, 3.46),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }),
    );
    stripe.position.y = 1.7;
    const steps = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 1.0), woodDeckMat);
    steps.position.set(1.5, 0.22, 2.1);
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 12);
    wheelGeo.rotateX(Math.PI / 2);
    [-1.8, 1.8].forEach((wx) => {
      const w = new THREE.Mesh(wheelGeo, darkTrimMat);
      w.position.set(wx, 0.45, 1.5);
      tGroup.add(w);
    });
    tGroup.add(hull, stripe, steps);
    surfaceGroup.add(tGroup);
    addSurfaceCollider(tx, tz, 8.6, 3.6, 3.2, 'Trailer');
  };

  // =========================================================================
  // 1. MARKTPLATZ / ALTSTADT (Dichte Gassen & Häuserblocks)
  // =========================================================================
  const plazaFloor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 28), cobbleMat);
  plazaFloor.position.set(0, 0.045, -10);
  plazaFloor.receiveShadow = true;
  surfaceGroup.add(plazaFloor);

  const fountain = new THREE.Group();
  fountain.position.set(0, 0.08, -10);
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.65, 14), concreteMat);
  fBase.position.y = 0.32;
  fBase.castShadow = true;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 0.12, 14), waterMat);
  fWater.position.y = 0.58;
  const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 1.9, 10), concreteMat);
  fPillar.position.y = 1.25;
  const fBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.65, 0.45, 12), concreteMat);
  fBowl.position.y = 2.0;
  const fTopOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.85, roughness: 0.2 }),
  );
  fTopOrb.position.y = 2.65;
  fountain.add(fBase, fWater, fPillar, fBowl, fTopOrb);
  surfaceGroup.add(fountain);
  addSurfaceCollider(0, -10, 6.4, 6.4, 3, 'Marktbrunnen');

  // Rathaus & Clocktower
  buildShopBuilding({
    x: 0,
    z: -49,
    w: 16,
    h: 7.4,
    d: 10,
    wallMat: new THREE.MeshStandardMaterial({ map: brickTanTex, roughness: 0.82 }),
    roofColor: 0x2f4f4f,
    signTitle: 'RATHAUS OAKBRIDGE',
    signBg: '#1e293b',
    signFg: '#f8fafc',
    signAccent: '#eab308',
    stories: 2,
  });
  const tower = new THREE.Group();
  tower.position.set(0, 7.8, -49);
  const towerShaft = new THREE.Mesh(new THREE.BoxGeometry(3.6, 5.2, 3.6), concreteMat);
  towerShaft.position.y = 2.6;
  towerShaft.castShadow = true;
  const clockDial = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.3 }),
  );
  clockDial.rotation.x = Math.PI / 2;
  clockDial.position.set(0, 3.4, 1.85);
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 3.4, 4),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.25 }),
  );
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 6.9;
  tower.add(towerShaft, clockDial, spire);
  surfaceGroup.add(tower);

  // Altstadt Shops & Townhouses (creating winding alleys!)
  const brickRedMat = new THREE.MeshStandardMaterial({ map: brickRedTex, roughness: 0.84 });
  const brickTanMat = new THREE.MeshStandardMaterial({ map: brickTanTex, roughness: 0.82 });
  const brickGrayMat = new THREE.MeshStandardMaterial({ map: brickGrayTex, roughness: 0.85 });

  buildShopBuilding({
    x: -18,
    z: -48,
    w: 11,
    h: 5.5,
    d: 9,
    wallMat: brickRedMat,
    roofColor: 0x3f2e21,
    signTitle: 'CAFÉ EICHENBLATT',
    signBg: '#451a03',
    signFg: '#fde68a',
    signAccent: '#d97706',
    awningColor: 0xd97706,
    stories: 2,
  });
  buildShopBuilding({
    x: 18,
    z: -48,
    w: 11,
    h: 5.5,
    d: 9,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xe5e0d8, roughness: 0.78 }),
    roofColor: 0x334155,
    signTitle: 'STADT-APOTHEKE',
    signBg: '#064e3b',
    signFg: '#ecfdf5',
    signAccent: '#10b981',
    awningColor: 0x10b981,
    stories: 2,
  });
  buildShopBuilding({
    x: 22,
    z: -10,
    w: 9,
    h: 4.8,
    d: 10,
    wallMat: brickRedMat,
    roofColor: 0x451a03,
    signTitle: 'BÄCKEREI KRUG',
    signBg: '#78350f',
    signFg: '#fef3c7',
    signAccent: '#f59e0b',
    awningColor: 0xea580c,
  });
  buildShopBuilding({
    x: -22,
    z: -10,
    w: 9,
    h: 5.0,
    d: 10,
    wallMat: brickTanMat,
    roofColor: 0x1e293b,
    signTitle: 'BUCHHANDLUNG',
    signBg: '#1e1b4b',
    signFg: '#e0e7ff',
    signAccent: '#6366f1',
    awningColor: 0x4f46e5,
    stories: 2,
  });
  // Winding Altstadt North Row (between z=-62 and z=-88)
  buildShopBuilding({
    x: -20,
    z: -75,
    w: 12,
    h: 6.0,
    d: 10,
    wallMat: brickGrayMat,
    roofColor: 0x18181b,
    signTitle: 'OAKBRIDGE BANK',
    signBg: '#0f172a',
    signFg: '#fef08a',
    signAccent: '#ca8a04',
    stories: 2,
  });
  buildShopBuilding({
    x: 0,
    z: -75,
    w: 12,
    h: 5.2,
    d: 10,
    wallMat: brickRedMat,
    roofColor: 0x451a03,
    signTitle: 'POST & PAKET',
    signBg: '#713f12',
    signFg: '#fef9c3',
    signAccent: '#eab308',
    awningColor: 0xeab308,
    stories: 2,
  });
  buildShopBuilding({
    x: 20,
    z: -75,
    w: 12,
    h: 5.5,
    d: 10,
    wallMat: brickTanMat,
    roofColor: 0x334155,
    signTitle: 'BARBERSHOP 47',
    signBg: '#7f1d1d',
    signFg: '#fef2f2',
    signAccent: '#ef4444',
    awningColor: 0xdc2626,
    stories: 2,
  });
  // =========================================================================
  // OAKBRIDGE POLIZEI-STATION (North Central Blvd at x = 0, z = -108)
  // =========================================================================
  const pdPlaza = new THREE.Mesh(new THREE.BoxGeometry(28, 0.08, 22), concreteMat);
  pdPlaza.position.set(0, 0.04, -104);
  pdPlaza.receiveShadow = true;
  surfaceGroup.add(pdPlaza);

  buildShopBuilding({
    x: 0,
    z: -110,
    w: 22,
    h: 7.8,
    d: 12,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 }),
    roofColor: 0x1e3a8a,
    trimColor: 0x1e40af,
    signTitle: 'OAKBRIDGE POLIZEI',
    signBg: '#0f172a',
    signFg: '#f8fafc',
    signAccent: '#38bdf8',
    awningColor: 0x1d4ed8,
    stories: 2,
  });

  // Police Station roof beacon & radio antenna
  const pdAntenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.2, 4.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 }),
  );
  pdAntenna.position.set(-5.5, 10.6, -111);
  const pdBeaconRed = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.45, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 }),
  );
  pdBeaconRed.position.set(-0.6, 8.65, -104.2);
  const pdBeaconBlue = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.45, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.9 }),
  );
  pdBeaconBlue.position.set(0.6, 8.65, -104.2);
  surfaceGroup.add(pdAntenna, pdBeaconRed, pdBeaconBlue);

  // Larger Suburban Houses across Marktplatz outer ring
  buildSuburbanHouse(-56, -16, 0xfef3c7, 0x7c2d12, Math.PI / 2, 1.05);
  buildSuburbanHouse(-56, -50, 0xe0f2fe, 0x334155, Math.PI / 2, 1.05);
  buildSuburbanHouse(56, -18, 0xd1fae5, 0x1e293b, -Math.PI / 2, 1.05);
  buildSuburbanHouse(56, -50, 0xfde68a, 0x78350f, -Math.PI / 2, 1.05);
  buildSuburbanHouse(-24, -109, 0xe2e8f0, 0x334155, 0, 1.08);
  buildSuburbanHouse(24, -109, 0xfecdd3, 0x4c1d95, 0, 1.08);
  buildSuburbanHouse(-56, -109, 0xfef9c3, 0x78350f, 0, 1.05);
  buildSuburbanHouse(-130, -109, 0xbae6fd, 0x1e3a8a, 0, 1.06);

  // =========================================================================
  // 2. PINEHURST MOTEL (WEST)
  // =========================================================================
  const motelLot = new THREE.Mesh(new THREE.BoxGeometry(34, 0.05, 24), asphaltMat);
  motelLot.position.set(-96, 0.03, -48);
  motelLot.receiveShadow = true;
  surfaceGroup.add(motelLot);

  buildShopBuilding({
    x: -96,
    z: -76,
    w: 24,
    h: 6.6,
    d: 9,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xf0dcc0, roughness: 0.8 }),
    roofColor: 0x44403c,
    trimColor: 0xbe185d,
    signTitle: 'PINEHURST MOTEL',
    signBg: '#831843',
    signFg: '#fdf2f8',
    signAccent: '#f472b6',
    awningColor: 0x0d9488,
    stories: 2,
  });
  buildShopBuilding({
    x: -94,
    z: -16,
    w: 12,
    h: 4.8,
    d: 8,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }),
    roofColor: 0xbe123c,
    signTitle: 'OAK DINER 24H',
    signBg: '#881337',
    signFg: '#fff1f2',
    signAccent: '#fb7185',
    awningColor: 0xe11d48,
  });
  buildShopBuilding({
    x: -94,
    z: -48,
    w: 11,
    h: 4.8,
    d: 8,
    wallMat: brickGrayMat,
    roofColor: 0x1e293b,
    signTitle: 'PAWN & TOOLS',
    signBg: '#312e81',
    signFg: '#e0e7ff',
    signAccent: '#818cf8',
  });
  buildShopBuilding({
    x: -96,
    z: -106,
    w: 15,
    h: 4.8,
    d: 9,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 }),
    roofColor: 0xb45309,
    signTitle: 'WEST TANKSTELLE',
    signBg: '#431407',
    signFg: '#ffedd5',
    signAccent: '#f97316',
    awningColor: 0xf97316,
  });

  // Dense Trailer Park + West Large Houses
  buildTrailer(-126, -18, 0xcbd5e1);
  buildTrailer(-126, -8, 0x5eead4);
  buildTrailer(-126, 2, 0xfde047);
  buildTrailer(-126, -48, 0xfca5a5);
  buildSuburbanHouse(-134, -74, 0xd9f99d, 0x365314, Math.PI / 2, 1.04);
  buildSuburbanHouse(-58, -72, 0xe0f2fe, 0x1e3a8a, 0, 1.04);
  buildSuburbanHouse(-58, -1, 0xfef3c7, 0x854d0e, Math.PI, 0.96);

  // =========================================================================
  // 3. MAPLE HEIGHTS (VORSTADT OST — viele große Wohnhäuser & Gassen)
  // =========================================================================
  buildShopBuilding({
    x: 96,
    z: -46,
    w: 12,
    h: 5.0,
    d: 8,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.78 }),
    roofColor: 0x065f46,
    signTitle: 'OAK MINI-MART',
    signBg: '#064e3b',
    signFg: '#ecfdf5',
    signAccent: '#34d399',
    awningColor: 0x10b981,
  });
  buildShopBuilding({
    x: 98,
    z: -74,
    w: 12,
    h: 5.2,
    d: 8,
    wallMat: brickTanMat,
    roofColor: 0x78350f,
    signTitle: 'TIERARZT MAPLE',
    signBg: '#14532d',
    signFg: '#dcfce7',
    signAccent: '#22c55e',
    awningColor: 0x16a34a,
  });

  // Large 2-story Suburban Houses across Maple Heights
  buildSuburbanHouse(56, -73, 0xfef3c7, 0x9a3412, 0, 1.05);
  buildSuburbanHouse(56, -109, 0xa7f3d0, 0x1e293b, 0, 1.06);
  buildSuburbanHouse(88, -109, 0xbae6fd, 0x475569, 0, 1.06);
  buildSuburbanHouse(110, -109, 0xfecdd3, 0x881337, 0, 1.06);
  buildSuburbanHouse(132, -109, 0xfef08a, 0x78350f, 0, 1.04);
  buildSuburbanHouse(138, -74, 0xe0e7ff, 0x312e81, -Math.PI / 2, 1.05);
  buildSuburbanHouse(138, -48, 0xfde68a, 0x78350f, -Math.PI / 2, 1.05);
  buildSuburbanHouse(138, -22, 0xd1fae5, 0x065f46, -Math.PI / 2, 1.05);
  buildSuburbanHouse(138, 2, 0xf5d0fe, 0x701a75, -Math.PI / 2, 1.02);
  buildSuburbanHouse(98, -22, 0xf5d0fe, 0x701a75, Math.PI, 0.92);
  buildSuburbanHouse(98, 1, 0xfef9c3, 0x854d0e, 0, 0.92);
  buildSuburbanHouse(56, -1, 0xcffafe, 0x155e75, Math.PI, 0.95);

  // =========================================================================
  // 4. HAFENVIERTEL (HARBOR DOCKS & CONTAINER-LABYRINTH)
  // =========================================================================
  const harborPad = new THREE.Mesh(new THREE.BoxGeometry(108, 0.08, 60), concreteMat);
  harborPad.position.set(78, 0.04, 78);
  harborPad.receiveShadow = true;
  surfaceGroup.add(harborPad);

  const pier = new THREE.Mesh(new THREE.BoxGeometry(82, 0.25, 6.2), woodDeckMat);
  pier.position.set(72, 0.22, 41.2);
  pier.receiveShadow = true;
  surfaceGroup.add(pier);

  buildShopBuilding({
    x: 62,
    z: 112,
    w: 24,
    h: 7.2,
    d: 14,
    wallMat: brickGrayMat,
    roofColor: 0x334155,
    signTitle: 'LAGERHAUS SÜD',
    signBg: '#0f172a',
    signFg: '#bae6fd',
    signAccent: '#06b6d4',
    signFace: 'north',
  });
  buildShopBuilding({
    x: 102,
    z: 112,
    w: 18,
    h: 6.2,
    d: 12,
    wallMat: brickRedMat,
    roofColor: 0x1e293b,
    signTitle: 'FISCHMARKT PIER',
    signBg: '#0c4a6e',
    signFg: '#e0f2fe',
    signAccent: '#38bdf8',
    signFace: 'north',
  });
  buildShopBuilding({
    x: 22,
    z: 110,
    w: 14,
    h: 5.2,
    d: 10,
    wallMat: brickTanMat,
    roofColor: 0x334155,
    signTitle: 'ZOLLAMT HAFEN',
    signBg: '#1e293b',
    signFg: '#fef3c7',
    signAccent: '#f59e0b',
    signFace: 'north',
  });
  buildSuburbanHouse(138, 66, 0xe2e8f0, 0x334155, -Math.PI / 2, 1.04);
  buildSuburbanHouse(138, 86, 0xbae6fd, 0x0f172a, -Math.PI / 2, 1.04);
  buildSuburbanHouse(138, 108, 0xfef3c7, 0x78350f, -Math.PI / 2, 1.04);
  buildSuburbanHouse(20, 130, 0xd1fae5, 0x065f46, Math.PI, 1.05);
  buildSuburbanHouse(58, 130, 0xe0e7ff, 0x312e81, Math.PI, 1.05);
  buildSuburbanHouse(96, 130, 0xfde68a, 0x9a3412, Math.PI, 1.05);

  // Winding Shipping Container Maze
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
  addContainer(22, 68, 0x0891b2, 0, 0);
  addContainer(22, 72.5, 0xea580c, 0, 0);
  addContainer(22, 68, 0xf59e0b, 0, 2.7);
  addContainer(33, 78, 0x0284c7, Math.PI / 2, 0);
  addContainer(22, 84, 0x16a34a, 0, 0);
  addContainer(60, 68, 0xd97706, 0, 0);
  addContainer(60, 74, 0x0e7490, 0, 0);
  addContainer(68, 71, 0xb91c1c, Math.PI / 2, 0);
  addContainer(54, 83, 0x0284c7, 0, 0);
  addContainer(64, 86, 0xf97316, Math.PI / 2, 0);

  // =========================================================================
  // HAFEN SCHWARZMARKT-LAGERHALLE (Organ Storage & Van Garage Portal at x=104, z=72)
  // =========================================================================
  const bmWarehouse = new THREE.Group();
  bmWarehouse.position.set(104, 0, 72);

  // Paved driveway connecting East Harbor Ave (x=78) directly into the open garage bay (x=96)
  const driveApron = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.09, 9.2),
    asphaltMat,
  );
  driveApron.position.set(-15, 0.045, 0);
  driveApron.receiveShadow = true;
  bmWarehouse.add(driveApron);

  const whFloor = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.14, 14.2), concreteMat);
  whFloor.position.set(0, 0.07, 0);
  whFloor.receiveShadow = true;
  bmWarehouse.add(whFloor);

  const whWallMat = new THREE.MeshStandardMaterial({
    color: 0x1e242b,
    roughness: 0.72,
    metalness: 0.35,
  });
  // Back wall (East), North & South walls, Roof
  const whBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.8, 14), whWallMat);
  whBack.position.set(7.7, 3.4, 0);
  whBack.castShadow = true;
  const whNorth = new THREE.Mesh(new THREE.BoxGeometry(16, 6.8, 0.6), whWallMat);
  whNorth.position.set(0, 3.4, -6.7);
  whNorth.castShadow = true;
  const whSouth = new THREE.Mesh(new THREE.BoxGeometry(16, 6.8, 0.6), whWallMat);
  whSouth.position.set(0, 3.4, 6.7);
  whSouth.castShadow = true;
  const whRoof = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.45, 14.5), darkTrimMat);
  whRoof.position.set(0, 6.9, 0);
  whRoof.castShadow = true;

  // West facade framing a wide open 6.6m Van Garage Bay (z = -3.3 .. +3.3)
  const whFrontN = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.8, 3.8), whWallMat);
  whFrontN.position.set(-7.7, 3.4, -5.1);
  const whFrontS = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.8, 3.8), whWallMat);
  whFrontS.position.set(-7.7, 3.4, 5.1);
  const whHeader = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.5, 6.8), whWallMat);
  whHeader.position.set(-7.7, 5.55, 0);

  // Dark inner portal & glowing green Schwarzmarkt threshold inside bay
  const whInnerDark = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 4.3, 6.4),
    new THREE.MeshBasicMaterial({ color: 0x050806 }),
  );
  whInnerDark.position.set(-4.2, 2.15, 0);
  const whPortalGlow = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.06, 6.0),
    new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  );
  whPortalGlow.position.set(-7.2, 0.14, 0);

  // Roof cryo-cooling units (organ cold-storage)
  [-3.2, 3.2].forEach((cz) => {
    const unit = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.1, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.6 }),
    );
    unit.position.set(1.5, 7.65, cz);
    bmWarehouse.add(unit);
  });

  // Glowing Schwarzmarkt Harbor Sign facing West toward East Harbor Ave
  const bmHarborSignTex = createSignTexture(
    'SCHWARZMARKT LAGER',
    '#052e16',
    '#bef264',
    '#22c55e',
    anisotropy,
  );
  const bmHarborSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 1.35, 6.4),
    new THREE.MeshStandardMaterial({
      map: bmHarborSignTex,
      emissive: 0x14532d,
      emissiveIntensity: 0.6,
    }),
  );
  bmHarborSign.position.set(-8.12, 5.65, 0);

  const whBayLight = new THREE.PointLight(0x4ade80, 10, 14, 1.6);
  whBayLight.position.set(-7.2, 4.0, 0);

  bmWarehouse.add(
    whBack,
    whNorth,
    whSouth,
    whRoof,
    whFrontN,
    whFrontS,
    whHeader,
    whInnerDark,
    whPortalGlow,
    bmHarborSign,
    whBayLight,
  );
  surfaceGroup.add(bmWarehouse);

  // Building colliders leave x = 94..98.5, z = 68.8..75.2 open so the Van drives straight in!
  addSurfaceCollider(106.5, 72, 11, 14, 7.5, 'Schwarzmarkt-Lager');
  addSurfaceCollider(98.5, 66.8, 5, 3.6, 7.5, 'Schwarzmarkt-Lager');
  addSurfaceCollider(98.5, 77.2, 5, 3.6, 7.5, 'Schwarzmarkt-Lager');

  // Walk-in interactable at the Harbor Schwarzmarkt garage entrance
  staticInteractables.push({
    id: 'harbor-bm-door',
    type: 'sewer_enter',
    title: 'Schwarzmarkt-Lager betreten',
    subtitle: 'Zu Fuß in die Organlager-Halle (oder mit Van hineinfahren)',
    district: 'hafenviertel',
    x: 94.0,
    y: 0,
    z: 72,
    radius: 3.6,
    targetSpawn: { x: 15.0, y: -14, z: -62, yaw: -Math.PI / 2, underground: true },
  });

  // Yellow Harbor Crane
  const crane = new THREE.Group();
  crane.position.set(52, 0.08, 42.5);
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.35 });
  const craneMast = new THREE.Mesh(new THREE.BoxGeometry(1.5, 13.5, 1.5), craneMat);
  craneMast.position.y = 6.75;
  craneMast.castShadow = true;
  const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 13), craneMat);
  craneBoom.position.set(0, 13.2, -3.5);
  const craneCab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.4), darkTrimMat);
  craneCab.position.set(0, 12.1, 0.4);
  crane.add(craneMast, craneBoom, craneCab);
  surfaceGroup.add(crane);
  addSurfaceCollider(52, 42.5, 2.2, 2.2, 14, 'Hafenkran');

  const boatMesh = new THREE.Group();
  boatMesh.position.set(36, 0.05, 31);
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 1.3, 4.0),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.2 }),
  );
  hull.position.y = 0.55;
  hull.castShadow = true;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.25, 3.4), woodDeckMat);
  deck.position.y = 1.2;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 1.8, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }),
  );
  cabin.position.set(3.0, 2.1, 0);
  cabin.castShadow = true;
  boatMesh.add(hull, deck, cabin);
  surfaceGroup.add(boatMesh);

  // =========================================================================
  // 5. RUSTMILL YARD (INDUSTRIE & HÄUSER) + WEST-WALDSTÜCK (SPAWN + BLACK VAN)
  // =========================================================================
  buildShopBuilding({
    x: -58,
    z: 62,
    w: 16,
    h: 5.4,
    d: 11,
    wallMat: brickRedMat,
    roofColor: 0x27272a,
    trimColor: 0xea580c,
    signTitle: 'RUSTMILL GARAGE',
    signBg: '#431407',
    signFg: '#ffedd5',
    signAccent: '#f97316',
    signFace: 'north',
  });
  buildShopBuilding({
    x: -22,
    z: 62,
    w: 12,
    h: 4.5,
    d: 9,
    wallMat: brickGrayMat,
    roofColor: 0x1e293b,
    signTitle: 'UMSPANNWERK',
    signBg: '#18181b',
    signFg: '#fde047',
    signAccent: '#eab308',
    signFace: 'north',
  });
  buildShopBuilding({
    x: -60,
    z: 112,
    w: 16,
    h: 5.8,
    d: 11,
    wallMat: brickTanMat,
    roofColor: 0x44403c,
    signTitle: 'ALTE MÜHLE',
    signBg: '#451a03',
    signFg: '#fef3c7',
    signAccent: '#f59e0b',
    signFace: 'north',
  });
  buildSuburbanHouse(-20, 114, 0xfef3c7, 0x7c2d12, Math.PI, 1.06);
  buildSuburbanHouse(-58, 86, 0xd6d3d1, 0x334155, Math.PI / 2, 1.0);
  buildSuburbanHouse(-20, 132, 0xbae6fd, 0x1e293b, Math.PI, 1.04);
  buildSuburbanHouse(-60, 132, 0xfecdd3, 0x881337, Math.PI, 1.04);

  // Water Tower at Rustmill
  const wTower = new THREE.Group();
  wTower.position.set(-86, 0, 62);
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
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.62 }),
  );
  tankRoof.position.y = 13.1;
  wTower.add(tank, tankRoof);
  surfaceGroup.add(wTower);
  addSurfaceCollider(-86, 62, 3.6, 3.6, 14, 'Wasserturm');

  // --- WEST-WALDSTÜCK (Corner Forest Clearing at x: -138..-102, z: 96..134) ---
  const clearingPad = new THREE.Mesh(new THREE.CircleGeometry(14, 18), dirtMat);
  clearingPad.rotation.x = -Math.PI / 2;
  clearingPad.position.set(-118, 0.03, 114);
  clearingPad.receiveShadow = true;
  surfaceGroup.add(clearingPad);

  // Wooden cabin/shed & campfire logs at the forest clearing
  const shedGroup = new THREE.Group();
  shedGroup.position.set(-129, 0, 107);
  const shedBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 4.2), woodDeckMat);
  shedBody.position.y = 1.5;
  shedBody.castShadow = true;
  const shedRoof = new THREE.Mesh(
    new THREE.ConeGeometry(4.0, 1.8, 4),
    new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.85 }),
  );
  shedRoof.position.y = 3.9;
  shedRoof.rotation.y = Math.PI / 4;
  shedGroup.add(shedBody, shedRoof);
  surfaceGroup.add(shedGroup);
  addSurfaceCollider(-129, 107, 5.4, 4.4, 4.5, 'Waldhütte');

  // =========================================================================
  // PLAYER'S OWN DRIVEABLE BLACK VAN ("Schwarzer Van")
  // =========================================================================
  const buildPlayerBlackVan = (vx: number, vz: number, vyaw: number): PlayerVanRig => {
    const van = new THREE.Group();
    van.position.set(vx, 0, vz);
    van.rotation.y = vyaw;

    const vanPaint = new THREE.MeshPhysicalMaterial({
      color: 0x101216,
      roughness: 0.28,
      metalness: 0.42,
      clearcoat: 0.68,
      clearcoatRoughness: 0.22,
    });
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.5, metalness: 0.35 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.2, metalness: 0.9 });
    const tintGlassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.8,
    });

    // Main cargo van body
    const rearCargo = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.58, 3.35), vanPaint);
    rearCargo.position.set(0, 1.32, -0.62);
    rearCargo.castShadow = true;
    rearCargo.receiveShadow = true;

    const frontCab = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.32, 1.45), vanPaint);
    frontCab.position.set(0, 1.18, 1.65);
    frontCab.castShadow = true;

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.72, 0.85), vanPaint);
    hood.position.set(0, 0.88, 2.25);
    hood.castShadow = true;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 0.12), tintGlassMat);
    windshield.position.set(0, 1.48, 2.02);
    windshield.rotation.x = -0.35;

    // Front & Rear bumpers + roof rack
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.28, 0.22), bumperMat);
    frontBumper.position.set(0, 0.46, 2.66);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.28, 0.22), bumperMat);
    rearBumper.position.set(0, 0.46, -2.35);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 0.08), chromeMat);
    grille.position.set(0, 0.78, 2.68);

    const rackL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 2.9), bumperMat);
    rackL.position.set(-0.85, 2.16, -0.6);
    const rackR = rackL.clone();
    rackR.position.x = 0.85;

    // Headlights & Taillights
    const headlights: THREE.Mesh[] = [];
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.3,
    });
    const tlMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.6,
    });
    [-0.78, 0.78].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.08), hlMat);
      hl.position.set(lx, 0.82, 2.67);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.08), tlMat);
      tl.position.set(lx, 0.96, -2.31);
      van.add(hl, tl);
      headlights.push(hl);
    });

    // Wheels (front 2 inside steer pivots!)
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 10);
    hubGeo.rotateZ(Math.PI / 2);

    const frontWheels: THREE.Group[] = [];
    const allWheelMeshes: THREE.Mesh[] = [];
    const makeWheel = (wx: number, wz: number, isFront: boolean) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.42, wz);
      const tire = new THREE.Mesh(wheelGeo, darkTrimMat);
      tire.castShadow = true;
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      tire.add(hub);
      pivot.add(tire);
      van.add(pivot);
      allWheelMeshes.push(tire);
      if (isFront) frontWheels.push(pivot);
    };
    makeWheel(-1.08, 1.65, true);
    makeWheel(1.08, 1.65, true);
    makeWheel(-1.08, -1.45, false);
    makeWheel(1.08, -1.45, false);

    van.add(rearCargo, frontCab, hood, windshield, frontBumper, rearBumper, grille, rackL, rackR);
    surfaceGroup.add(van);

    return {
      mesh: van,
      frontWheels,
      allWheelMeshes,
      headlights,
      x: vx,
      z: vz,
      yaw: vyaw,
      speed: 0,
      steerAngle: 0,
    };
  };

  const playerVan = buildPlayerBlackVan(-113, 114, Math.PI * 0.5);

  // =========================================================================
  // TRAFFIC VEHICLES (8 Cars driving cleanly on expanded streets & bridges!)
  // =========================================================================
  const buildCarMesh = (colorHex: number, isPolice = false) => {
    const car = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.72,
    });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.82, 4.2), paint);
    chassis.position.y = 0.68;
    chassis.castShadow = true;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.82, 0.74, 2.15),
      isPolice ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }) : paint,
    );
    cabin.position.set(0, 1.42, -0.2);
    cabin.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.6, 2.2), windowGlassMat);
    windshield.position.set(0, 1.42, -0.2);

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
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), headLightMat);
      hl.position.set(lx, 0.72, 2.11);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.08), tailLightMat);
      tl.position.set(lx, 0.74, -2.11);
      car.add(hl, tl);
    });

    if (isPolice) {
      const barRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.16, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 }),
      );
      barRed.position.set(-0.28, 1.86, -0.15);
      const barBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.16, 0.25),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.9 }),
      );
      barBlue.position.set(0.28, 1.86, -0.15);
      car.add(barRed, barBlue);
    }

    const wheels: THREE.Mesh[] = [];
    const wheelGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.28, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    [
      [-1.0, 1.3],
      [1.0, 1.3],
      [-1.0, -1.3],
      [1.0, -1.3],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, darkTrimMat);
      w.position.set(wx, 0.37, wz);
      car.add(w);
      wheels.push(w);
    });

    car.add(chassis, cabin, windshield);
    return { car, wheels };
  };

  const addParkedCar = (
    cx: number,
    cz: number,
    rotY: number,
    colorHex: number,
    isPolice = false,
  ) => {
    const { car } = buildCarMesh(colorHex, isPolice);
    car.position.set(cx, 0, cz);
    car.rotation.y = rotY;
    surfaceGroup.add(car);
    const w = Math.abs(Math.cos(rotY)) * 2.2 + Math.abs(Math.sin(rotY)) * 4.4;
    const d = Math.abs(Math.sin(rotY)) * 2.2 + Math.abs(Math.cos(rotY)) * 4.4;
    addSurfaceCollider(cx, cz, w, d, 2.2, isPolice ? 'Polizeiwagen' : 'Geparktes Auto');
  };
  // Two Police Cruisers parked in front of Oakbridge Polizei-Station
  addParkedCar(-7.5, -97.5, 0.12, 0x1e3a8a, true);
  addParkedCar(7.5, -97.5, -0.12, 0x1e3a8a, true);
  addParkedCar(-86, -42, 0.2, 0xdc2626);
  addParkedCar(-104, -54, -0.1, 0x2563eb);
  addParkedCar(70, -40, Math.PI / 2, 0x16a34a);
  addParkedCar(-66, 74, 0.35, 0xeab308);
  addParkedCar(68, 56, Math.PI / 2, 0xf8fafc);

  const addTrafficCar = (
    id: string,
    colorHex: number,
    colorCss: string,
    waypoints: THREE.Vector2[],
    startIdx: number,
    speed: number,
    isPolice = false,
  ) => {
    const { car, wheels } = buildCarMesh(colorHex, isPolice);
    const start = waypoints[startIdx];
    const next = waypoints[(startIdx + 1) % waypoints.length];
    const startYaw = Math.atan2(next.x - start.x, next.y - start.y);
    car.position.set(start.x, 0, start.y);
    car.rotation.y = startYaw;
    surfaceGroup.add(car);
    trafficCars.push({
      id,
      mesh: car,
      wheels,
      waypoints,
      currentIdx: (startIdx + 1) % waypoints.length,
      x: start.x,
      z: start.y,
      yaw: startYaw,
      baseSpeed: speed,
      currentSpeed: speed,
      colorHex: colorCss,
      honkCooldown: 0,
      waitTimer: 0,
      bypassTimer: 0,
    });
  };

  // Strict Right-Hand Lane Separation (all clockwise on same lane offsets -> ZERO head-on traffic!)
  // Loop 1: North Central + Pinehurst + Maple Avenue (z=-34 east -32, x=78 south 76, z=12 west 10, x=-76 north -74)
  const northLoop = [
    new THREE.Vector2(-74, -32),
    new THREE.Vector2(76, -32),
    new THREE.Vector2(76, 10),
    new THREE.Vector2(-74, 10),
  ];
  addTrafficCar('car-1', 0xf97316, '#f97316', northLoop, 0, 5.4);
  addTrafficCar('car-2', 0x0ea5e9, '#0ea5e9', northLoop, 2, 5.2);

  // Loop 2: North Ring & Police Station Loop (z=-88 east -86, x=78 south 76, z=-34 west -36, x=-76 north -74)
  const upperLoop = [
    new THREE.Vector2(-74, -86),
    new THREE.Vector2(76, -86),
    new THREE.Vector2(76, -36),
    new THREE.Vector2(-74, -36),
  ];
  addTrafficCar('car-3', 0xeab308, '#eab308', upperLoop, 0, 5.3);
  addTrafficCar('car-4', 0xa855f7, '#a855f7', upperLoop, 2, 5.1);

  // Loop 3: East Bridge & Main Bridge Clockwise Circuit (x=0 north +2.2, z=-34 east -32, x=78 south 76, z=48 west 46)
  const eastBridgeLoop = [
    new THREE.Vector2(2.2, -32),
    new THREE.Vector2(76, -32),
    new THREE.Vector2(76, 46),
    new THREE.Vector2(2.2, 46),
  ];
  addTrafficCar('car-5', 0x10b981, '#10b981', eastBridgeLoop, 0, 5.6);
  addTrafficCar('car-6', 0xef4444, '#ef4444', eastBridgeLoop, 2, 5.4);

  // Loop 4: West Bridge & Main Bridge Clockwise Circuit (x=-76 north -74, z=-34 east -32, x=0 south -2.2, z=96 west 94)
  const westBridgeLoop = [
    new THREE.Vector2(-74, -32),
    new THREE.Vector2(-2.2, -32),
    new THREE.Vector2(-2.2, 94),
    new THREE.Vector2(-74, 94),
  ];
  addTrafficCar('car-7', 0x1e3a8a, '#3b82f6', westBridgeLoop, 0, 5.5, true);
  addTrafficCar('car-8', 0xf43f5e, '#f43f5e', westBridgeLoop, 2, 5.2);

  // =========================================================================
  // INSTANCED TREES (Dense Corner Forest + Town Trees + Outer Forest Ring)
  // =========================================================================
  const treePositions: [number, number][] = [
    // West-Waldstück Corner Forest framing the spawn clearing (-118, 114)
    [-138, 128], [-126, 132], [-114, 132], [-102, 128],
    [-140, 114], [-138, 100], [-128, 94], [-114, 94],
    [-106, 102], [-136, 122], [-120, 128], [-104, 122],
    // Town Park & Residential Trees
    [-44, -104], [44, -104], [-14, -74], [14, -74],
    [72, -16], [112, -26], [112, -4], [136, -104],
    [-64, -16], [-138, -28], [-138, -60], [140, 48],
    [136, 118], [-86, 118], [-32, 122], [18, 122],
    // Dense outer perimeter ring around the 300x280 map
    ...Array.from({ length: 64 }, (_, i) => {
      const ang = (i / 64) * Math.PI * 2;
      const rad = 152 + (i % 3) * 11;
      return [Math.cos(ang) * rad, Math.sin(ang) * rad] as [number, number];
    }),
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.38, 2.7, 7);
  trunkGeo.translate(0, 1.35, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d24, roughness: 0.9 });
  const crownGeo = new THREE.DodecahedronGeometry(2.05, 1);
  crownGeo.translate(0, 4.0, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });

  const trunkInstances = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crownInstances = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  crownInstances.castShadow = true;

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  treePositions.forEach(([tx, tz], idx) => {
    const safeZ = tz > 21 && tz < 41 ? (tz < 31 ? 20 : 42) : tz;
    const scale = 0.88 + ((idx * 17) % 32) / 100;
    dummy.position.set(tx, 0, safeZ);
    dummy.rotation.y = idx * 0.7;
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInstances.setMatrixAt(idx, dummy.matrix);
    crownInstances.setMatrixAt(idx, dummy.matrix);
    cColor.setHSL(0.27 + (idx % 5) * 0.018, 0.48, 0.33 + (idx % 4) * 0.04);
    crownInstances.setColorAt(idx, cColor);
    if (Math.abs(tx) < 146 && Math.abs(safeZ) < 138) {
      addSurfaceCollider(tx, safeZ, 0.85, 0.85, 4.5, 'Baum');
    }
  });
  trunkInstances.instanceMatrix.needsUpdate = true;
  crownInstances.instanceMatrix.needsUpdate = true;
  if (crownInstances.instanceColor) crownInstances.instanceColor.needsUpdate = true;
  trunkInstances.computeBoundingSphere();
  crownInstances.computeBoundingSphere();
  surfaceGroup.add(trunkInstances, crownInstances);

  // Streetlamps
  const lampCoords: [number, number][] = [
    [-5.8, -42], [5.8, -42], [-5.8, -18], [5.8, -18],
    [-5.8, 6], [5.8, 6], [-5.8, 52], [5.8, 52],
    [-42, -28], [42, -28], [-70, -28], [72, -28],
    [-70, 54], [72, 54],
  ];
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 4.5, 8);
  poleGeo.translate(0, 2.25, 0);
  const bulbGeo = new THREE.SphereGeometry(0.26, 8, 8);
  bulbGeo.translate(0, 4.6, 0);
  const poleInst = new THREE.InstancedMesh(poleGeo, darkTrimMat, lampCoords.length);
  const bulbInst = new THREE.InstancedMesh(
    bulbGeo,
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde047,
      emissiveIntensity: 0.7,
    }),
    lampCoords.length,
  );
  lampCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 0, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);
    bulbInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  surfaceGroup.add(poleInst, bulbInst);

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
      new THREE.Vector2(-31, -29),
      new THREE.Vector2(31, -29),
      new THREE.Vector2(31, 7),
      new THREE.Vector2(-31, 7),
    ],
    [
      new THREE.Vector2(-105, -29),
      new THREE.Vector2(-81, -29),
      new THREE.Vector2(-81, 7),
      new THREE.Vector2(-105, 7),
    ],
    [
      new THREE.Vector2(47, 52.8),
      new THREE.Vector2(73, 52.8),
      new THREE.Vector2(73, 91),
      new THREE.Vector2(47, 91),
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

    patrols.push({
      id: `cop-${idx}`,
      rig,
      waypoints,
      currentIdx: 1,
      x: start.x,
      z: start.y,
      yaw: 0,
      speed: 2.8,
    });
  });

  // =========================================================================
  // STREET PEDESTRIAN NPCs (Walking Oakbridge sidewalks — punchable!)
  // =========================================================================
  const pedDefs: {
    name: string;
    shirt: string;
    pants: string;
    skin: string;
    hair?: string;
    hat?: string;
    waypoints: [number, number][];
  }[] = [
    {
      name: 'Passant Lukas',
      shirt: '#0284c7',
      pants: '#1e293b',
      skin: '#f1c7a4',
      hair: '#451a03',
      waypoints: [[-16, -28.5], [16, -28.5], [16, 6.5], [-16, 6.5]],
    },
    {
      name: 'Passantin Mia',
      shirt: '#ec4899',
      pants: '#334155',
      skin: '#f5d0b5',
      hair: '#78350f',
      waypoints: [[-10.5, -40], [-31, -40], [-31, -57], [-10.5, -57]],
    },
    {
      name: 'Arbeiter Bernd',
      shirt: '#ea580c',
      pants: '#292524',
      skin: '#e5b899',
      hat: '#facc15',
      waypoints: [[-71, 53], [-47, 53], [-47, 69.5], [-71, 69.5]],
    },
    {
      name: 'Hafenarbeiter Tom',
      shirt: '#0d9488',
      pants: '#0f172a',
      skin: '#d4a373',
      hat: '#1e293b',
      waypoints: [[73, 91], [47, 91], [47, 52.8], [73, 52.8]],
    },
    {
      name: 'Nachbarin Clara',
      shirt: '#16a34a',
      pants: '#1e293b',
      skin: '#f1c7a4',
      hair: '#ca8a04',
      waypoints: [[83, -83], [116, -83], [116, -65], [83, -65]],
    },
    {
      name: 'Jogger Jan',
      shirt: '#facc15',
      pants: '#18181b',
      skin: '#e5b899',
      hair: '#27272a',
      waypoints: [[41, -29], [72, -29], [72, 6.5], [41, 6.5]],
    },
    {
      name: 'Motel-Gast Rico',
      shirt: '#9333ea',
      pants: '#1e293b',
      skin: '#c68b59',
      hat: '#991b1b',
      waypoints: [[-81, 6.5], [-105, 6.5], [-105, -29], [-81, -29]],
    },
    {
      name: 'Kunde Paul',
      shirt: '#4f46e5',
      pants: '#27272a',
      skin: '#f0c8a8',
      hair: '#52525b',
      waypoints: [[-33, -83], [-9.5, -83], [-9.5, -67], [-33, -67]],
    },
    {
      name: 'Passant Jonas',
      shirt: '#be123c',
      pants: '#1f2937',
      skin: '#f1c7a4',
      hair: '#18181b',
      waypoints: [[-71, 6.5], [-41, 6.5], [-41, -29], [-71, -29]],
    },
    {
      name: 'Passantin Nina',
      shirt: '#0ea5e9',
      pants: '#3f3f46',
      skin: '#e5b899',
      hair: '#92400e',
      waypoints: [[83, -5.5], [116, -5.5], [116, -29], [83, -29]],
    },
    {
      name: 'Mechaniker Kai',
      shirt: '#475569',
      pants: '#18181b',
      skin: '#d4a373',
      hat: '#ea580c',
      waypoints: [[-91, 53], [-91, 91], [-79, 91], [-79, 53]],
    },
    {
      name: 'Passant Felix',
      shirt: '#15803d',
      pants: '#292524',
      skin: '#f5d0b5',
      hair: '#713f12',
      waypoints: [[-111, -83], [-81, -83], [-81, -67], [-111, -67]],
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

    pedestrians.push({
      id: `ped-${idx}`,
      name: pd.name,
      rig,
      waypoints: wps,
      currentIdx: 1,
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

  buildExitLadder('exit-markt', -2.8, -14.8, 'MARKTPLATZ', {
    x: -20,
    y: 0,
    z: -31.5,
    yaw: 0,
    underground: false,
  });
  buildExitLadder('exit-hafen', 2.8, -14.8, 'HAFENVIERTEL', {
    x: 24,
    y: 0,
    z: 50.5,
    yaw: Math.PI,
    underground: false,
  });
  buildExitLadder('exit-rustmill', -3.9, -22.5, 'RUSTMILL', {
    x: -58,
    y: 0,
    z: 71.5,
    yaw: Math.PI,
    underground: false,
  });

  staticInteractables.push({
    id: 'exit-harbor-warehouse',
    type: 'sewer_exit',
    title: 'Ausgang: Schwarzmarkt-Lager (Hafen)',
    subtitle: 'Zurück zum Hafen-Gebäude gehen',
    district: 'kanalisation',
    x: 24.8,
    y: UY,
    z: -62,
    radius: 3.0,
    targetSpawn: { x: 91.5, y: 0, z: 72, yaw: -Math.PI / 2, underground: false },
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
    patrols,
    pedestrians,
    trafficCars,
    playerVan,
    tableNpcGroup,
    workbenchPistolGroup: wbPistol,
    workbenchSuppressorMounted: wbSuppMounted,
    workbenchSuppressorLoose: wbSuppLoose,
    boatMesh,
    sewerBeacons,
    groundHeightAt,
    staticInteractables,
    surfaceGroup,
    undergroundGroup,
    vanInteriorGroup,
  };
}
