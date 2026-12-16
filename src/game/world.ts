import * as THREE from 'three';
import { AABB, InteractablePoint, OrganItem } from '../types/game';
import {
  createAsphaltTexture,
  createBrickTexture,
  createCobbleTexture,
  createGrassTexture,
  createSidewalkTexture,
  createSignTexture,
  createWaterTexture,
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
    return 0;
  };

  // --- EXPANDED TERRAIN & ROLLING HILLS ---
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(540, 540), grassMat);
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

  // --- CURVED OAK RIVER & EAST HARBOR WATER BASIN (Matching Reference Map) ---
  const riverWaterTex = createWaterTexture(anisotropy, 2, 34);
  const bayWaterTex = createWaterTexture(anisotropy, 12, 28);
  const riverBedMat = new THREE.MeshStandardMaterial({
    color: 0x0c3d52,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: riverWaterTex,
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.24,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const bayWaterMat = new THREE.MeshPhysicalMaterial({
    map: bayWaterTex,
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.24,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  const riverPathPoints: [number, number][] = [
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

  const riverCurve = new THREE.CatmullRomCurve3(
    riverPathPoints.map(([rx, rz]) => new THREE.Vector3(rx, 0, rz)),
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

  // East Harbor open water bay beyond the pier (x = 135..260, z = -120..160)
  const eastBayBed = new THREE.Mesh(new THREE.PlaneGeometry(130, 320), riverBedMat);
  eastBayBed.rotation.x = -Math.PI / 2;
  eastBayBed.position.set(198, 0.025, 18);
  const eastBayWater = new THREE.Mesh(new THREE.PlaneGeometry(126, 316), bayWaterMat);
  eastBayWater.rotation.x = -Math.PI / 2;
  eastBayWater.position.set(198, 0.08, 18);
  eastBayWater.receiveShadow = true;
  surfaceGroup.add(eastBayBed, eastBayWater);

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
    } else {
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.05, len + width * 0.45),
        isDirt ? dirtMat : asphaltMat,
      );
      road.position.set(cx, isDirt ? 0.035 : 0.068, cz);
      road.rotation.y = angle;
      road.receiveShadow = true;
      surfaceGroup.add(road);
    }
  };

  // Main Town East-West Roads (West of East River x <= 48)
  addRoadSegment(-88, -96, 46, -96, 8.2); // North Ring Road (Motel Ave)
  addRoadSegment(-102, -62, 46, -62, 7.6); // North-Mid Residential Ave
  addRoadSegment(-102, -28, 48, -28, 8.8); // Central North Blvd (Polizei & Rathaus + NE Bridge)
  addRoadSegment(-102, -2, 46, -2, 6.4); // Mid-Town Cross Ave (Klinik/Tankstelle & Polizei/Café/Boutique)
  addRoadSegment(-102, 24, 48, 24, 8.8); // Central South Blvd (Roundabout -> Mid-East Bridge)
  addRoadSegment(-56, 40, 46, 40, 7.2); // Riverfront South Town Lane

  // Main Town North-South Roads & NW/SW Perimeter Curves
  addRoadSegment(-102, -82, -102, 24, 7.6); // West Perimeter Road
  addRoadSegment(-102, -82, -88, -96, 7.6); // North-West Perimeter Corner Bend
  addRoadSegment(-102, 24, -86, 38, 7.6); // South-West Perimeter Corner Bend
  addRoadSegment(-86, 38, -56, 40, 7.6); // South-West Connector to West-South Bridge
  addRoadSegment(-56, -96, -56, 42, 8.6); // West Boulevard (Klinik, Tankstelle 1, Roundabout)
  addRoadSegment(-26, -96, -26, 40, 8.2); // Center West Ave (Polizei & Cafe 1)
  addRoadSegment(2.5, -96, 2.5, 42, 6.4); // Central Axis Ave (Motel -> Polizei/Rathaus -> Center-South Bridge)
  addRoadSegment(32, -96, 32, 40, 8.0); // Center East Ave (Rathaus & Boutique)
  addRoadSegment(46, -96, 46, 40, 7.6); // East Riverfront Road (connects NE & Mid-East Bridges)

  // Southern Peninsula Roads (z = 68..152, x = -72..38)
  addRoadSegment(-56, 68, -56, 96, 8.4); // Peninsula West Entry from West-South Bridge
  addRoadSegment(-56, 68, -72, 80, 7.4); // Peninsula Outer West Shore Bend
  addRoadSegment(-72, 80, -70, 94, 7.4); // Peninsula Outer West Shore
  addRoadSegment(-70, 94, -56, 96, 7.4); // Peninsula Outer SW Connector
  addRoadSegment(-56, 72, 34, 72, 7.4); // Peninsula North Lane (connects Center-South Bridge)
  addRoadSegment(-56, 96, 34, 96, 8.4); // Peninsula Main Ave (Tankstelle 2 & Cafe 2)
  addRoadSegment(34, 72, 34, 96, 7.6); // Peninsula East Loop
  addRoadSegment(-42, 96, -42, 110, 7.6); // Spur to Bottom-South Bridge
  addRoadSegment(-42, 136, -42, 152, 7.6); // South Forest Exit Road past Bottom-South Bridge

  // East Harbor Roads (x = 78..122, z = -46..86)
  addRoadSegment(84, -46, 84, 84, 8.6); // East Harbor Main Ave (Werkstatt, Fisch Laden, Container, Roundabout)
  addRoadSegment(120, -46, 120, 84, 7.6); // East Dock Outer Loop
  addRoadSegment(84, -46, 120, -46, 7.4); // North Harbor Cross-Street
  addRoadSegment(78, -28, 120, -28, 8.4); // NE Bridge -> Werkstatt Road
  addRoadSegment(84, -2, 120, -2, 7.4); // Mid Harbor Cross-Street
  addRoadSegment(78, 24, 124, 24, 8.4); // Mid-East Bridge -> Fisch Laden & Harbor Pier
  addRoadSegment(84, 54, 99, 54, 7.4); // Harbor Container Yard Driveway
  addRoadSegment(84, 82, 120, 82, 8.0); // South Harbor Loop

  // West Forest Clearing Dirt Track (Black Van at (-124, 72) -> West Perimeter Road (-102, 24))
  addRoadSegment(-144, 76, -122, 72, 6.2, true);
  addRoadSegment(-122, 72, -120, 42, 6.2, true);
  addRoadSegment(-120, 42, -104, 24, 6.2, true);

  // Two Road Roundabouts (Matching Map)
  const buildRoundabout = (rx: number, rz: number) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.06, 24), asphaltMat);
    pad.position.set(rx, 0.068, rz);
    pad.receiveShadow = true;
    const island = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.32, 18), cobbleMat);
    island.position.set(rx, 0.16, rz);
    const shrub = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.1, 1),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 }),
    );
    shrub.position.set(rx, 0.72, rz);
    surfaceGroup.add(pad, island, shrub);
    addSurfaceCollider(rx, rz, 3.6, 3.6, 1.5, 'Kreisverkehr');
  };
  buildRoundabout(-56, 24);
  buildRoundabout(84, 82);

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
  addCrosswalk(-26, -21, true);
  addCrosswalk(32, -21, true);
  addCrosswalk(-18, -28, false);
  addCrosswalk(24, -28, false);
  addCrosswalk(2.5, 24, false);
  addCrosswalk(-56, 15, true);
  addCrosswalk(84, 16, true);
  addCrosswalk(84, -20, true);

  // --- FIVE BRIDGES ACROSS OAK RIVER ---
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
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs;
      const offset = -span / 2 + t * span;
      const yLift = Math.sin(t * Math.PI) * peak + 0.16;
      const deckW = orientation === 'ns' ? width : span / segs + 0.18;
      const deckD = orientation === 'ns' ? span / segs + 0.18 : width;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.24, deckD), asphaltMat);
      deck.position.set(
        orientation === 'ns' ? bx : bx + offset,
        yLift - 0.1,
        orientation === 'ns' ? bz + offset : bz,
      );
      deck.receiveShadow = true;
      deck.castShadow = true;
      bridgeGroup.add(deck);

      [-width / 2 + 0.25, width / 2 - 0.25].forEach((rOff) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(
            orientation === 'ns' ? 0.42 : span / segs + 0.06,
            0.85,
            orientation === 'ns' ? span / segs + 0.06 : 0.42,
          ),
          isMain ? concreteMat : darkTrimMat,
        );
        rail.position.set(
          orientation === 'ns' ? bx + rOff : bx + offset,
          yLift + 0.35,
          orientation === 'ns' ? bz + offset : bz + rOff,
        );
        rail.castShadow = true;
        bridgeGroup.add(rail);
      });
    }
    if (orientation === 'ns') {
      addSurfaceCollider(bx - width / 2 + 0.2, bz, 0.55, span, 2.5, 'Brückengeländer');
      addSurfaceCollider(bx + width / 2 - 0.2, bz, 0.55, span, 2.5, 'Brückengeländer');
    } else {
      addSurfaceCollider(bx, bz - width / 2 + 0.2, span, 0.55, 2.5, 'Brückengeländer');
      addSurfaceCollider(bx, bz + width / 2 - 0.2, span, 0.55, 2.5, 'Brückengeländer');
    }
    surfaceGroup.add(bridgeGroup);
  };

  buildBridge(63, -28, 30, 10.4, 'ew', 0.78, true); // 1. North-East Bridge -> Werkstatt
  buildBridge(63, 24, 30, 10.4, 'ew', 0.78, true); // 2. Mid-East Bridge -> Fisch Laden
  buildBridge(-56, 55, 26, 11.0, 'ns', 0.78, true); // 3. West-South Bridge -> Süd-Halbinsel
  buildBridge(2.5, 55, 26, 8.8, 'ns', 0.68, false); // 4. Center-South Bridge -> Süd-Halbinsel
  buildBridge(-42, 123, 26, 9.2, 'ns', 0.68, false); // 5. Bottom-South Bridge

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
    const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.76 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });

    const hw = 10.6 * scale;
    const hh = 5.8 * scale;
    const hd = 8.6 * scale;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(hw + 0.35, 0.36, hd + 0.35),
      darkTrimMat,
    );
    plinth.position.y = 0.18;

    const base = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), wallMat);
    base.position.y = 0.36 + hh / 2;
    base.castShadow = true;
    base.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.9 * scale, 3.2 * scale, 4), roofMat);
    roof.position.y = 0.36 + hh + 1.55 * scale;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;

    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(1.0 * scale, 2.8 * scale, 1.0 * scale),
      new THREE.MeshStandardMaterial({ map: brickRedTex, roughness: 0.85 }),
    );
    chimney.position.set(2.6 * scale, 0.36 + hh + 1.8 * scale, -1.7 * scale);

    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(4.4 * scale, 0.32, 1.6 * scale),
      woodDeckMat,
    );
    porch.position.set(0, 0.16, hd / 2 + 0.8 * scale);
    const porchRoof = new THREE.Mesh(
      new THREE.BoxGeometry(4.7 * scale, 0.22, 1.8 * scale),
      roofMat,
    );
    porchRoof.position.set(0, 3.0 * scale, hd / 2 + 0.8 * scale);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.35 * scale, 2.35 * scale, 0.16),
      darkTrimMat,
    );
    door.position.set(0, 0.36 + 1.18 * scale, hd / 2 + 0.05);

    [-3.1 * scale, 3.1 * scale].forEach((wx) => {
      [2.0 * scale, 4.4 * scale].forEach((wy, floorIdx) => {
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(1.85 * scale, 1.45 * scale, 0.16),
          whiteMat,
        );
        frame.position.set(wx, wy, hd / 2 + 0.05);
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(1.55 * scale, 1.2 * scale, 0.2),
          floorIdx === 0 ? warmWindowMat : windowGlassMat,
        );
        win.position.set(wx, wy, hd / 2 + 0.05);
        hGroup.add(frame, win);
      });
    });

    hGroup.add(plinth, base, roof, chimney, porch, porchRoof, door);
    surfaceGroup.add(hGroup);
    const cw = Math.abs(Math.cos(rotY)) * (hw + 0.4) + Math.abs(Math.sin(rotY)) * (hd + 1.8);
    const cd = Math.abs(Math.sin(rotY)) * (hw + 0.4) + Math.abs(Math.cos(rotY)) * (hd + 1.8);
    addSurfaceCollider(hx, hz, cw, cd, hh + 3.2, 'Wohnhaus');
  };

  // --- COMPOSITE HERO LANDMARK BUILDERS ---
  const buildGasStation = (gx: number, gz: number, rotY: number, label: string) => {
    const gs = new THREE.Group();
    gs.position.set(gx, 0, gz);
    gs.rotation.y = rotY;

    const pad = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.12, 15.5), concreteMat);
    pad.position.y = 0.06;
    pad.receiveShadow = true;
    gs.add(pad);

    // Enlarged Kiosk / Mini-Shop at back (z = -5.0)
    const kiosk = new THREE.Mesh(
      new THREE.BoxGeometry(11.0, 3.9, 4.4),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 }),
    );
    kiosk.position.set(0, 2.0, -5.0);
    kiosk.castShadow = true;
    const kioskTrim = new THREE.Mesh(
      new THREE.BoxGeometry(11.3, 0.55, 4.7),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 }),
    );
    kioskTrim.position.set(0, 4.15, -5.0);
    const kioskWinL = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.0, 0.16), warmWindowMat);
    kioskWinL.position.set(-2.9, 1.9, -2.75);
    const kioskWinR = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.0, 0.16), warmWindowMat);
    kioskWinR.position.set(2.9, 1.9, -2.75);
    const kioskDoor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.45, 0.18), darkTrimMat);
    kioskDoor.position.set(0, 1.3, -2.74);
    const kioskAc = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.65, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.4 }),
    );
    kioskAc.position.set(2.8, 4.7, -5.0);
    gs.add(kiosk, kioskTrim, kioskWinL, kioskWinR, kioskDoor, kioskAc);

    // Tall wide forecourt canopy supported by 6 steel pillars over 4 fuel pump islands
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const canopyRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.5, 7.8), canopyMat);
    canopy.position.set(0, 4.7, 2.4);
    canopy.castShadow = true;
    const canopyBand = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.42, 8.0), canopyRedMat);
    canopyBand.position.set(0, 5.05, 2.4);
    gs.add(canopy, canopyBand);

    const signTex = createSignTexture(label, '#7f1d1d', '#fef2f2', '#f87171', anisotropy);
    const canopySign = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 0.9, 0.2),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0x450a0a, emissiveIntensity: 0.45 }),
    );
    canopySign.position.set(0, 4.95, 6.42);
    gs.add(canopySign);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.45, roughness: 0.4 });
    [-6.4, 0, 6.4].forEach((px) => {
      [-0.5, 5.3].forEach((pz) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 4.55, 10), pillarMat);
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
    [-4.8, -1.6, 1.6, 4.8].forEach((ix) => {
      const island = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.24, 1.2), concreteMat);
      island.position.set(ix, 0.18, 2.4);
      const pumpBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.55, 0.62),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
      );
      pumpBody.position.set(ix, 1.04, 2.4);
      pumpBody.castShadow = true;
      const pumpTop = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.32, 0.68), canopyRedMat);
      pumpTop.position.set(ix, 1.94, 2.4);
      const pumpScreen = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.66), pumpScreenMat);
      pumpScreen.position.set(ix, 1.42, 2.4);
      gs.add(island, pumpBody, pumpTop, pumpScreen);
    });

    surfaceGroup.add(gs);
    const toWorld = (lx: number, lz: number): [number, number] => [
      gx + lx * Math.cos(rotY) + lz * Math.sin(rotY),
      gz - lx * Math.sin(rotY) + lz * Math.cos(rotY),
    ];
    const [kx, kz] = toWorld(0, -5.0);
    const cw = Math.abs(Math.cos(rotY)) * 11.4 + Math.abs(Math.sin(rotY)) * 4.8;
    const cd = Math.abs(Math.sin(rotY)) * 11.4 + Math.abs(Math.cos(rotY)) * 4.8;
    addSurfaceCollider(kx, kz, cw, cd, 5.2, label);
    [-4.8, -1.6, 1.6, 4.8].forEach((ix) => {
      const [px, pz] = toWorld(ix, 2.4);
      addSurfaceCollider(px, pz, 1.65, 1.65, 2.6, 'Zapfsäule');
    });
  };

  const buildTownHall = (tx: number, tz: number) => {
    const th = new THREE.Group();
    th.position.set(tx, 0, tz);

    const plaza = new THREE.Mesh(new THREE.BoxGeometry(18, 0.1, 18), cobbleMat);
    plaza.position.y = 0.05;
    plaza.receiveShadow = true;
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
      w: 16,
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

  const buildCafe = (cx: number, cz: number, rotY: number, title: string) => {
    buildShopBuilding({
      x: cx,
      z: cz,
      w: 11,
      h: 4.8,
      d: 8.5,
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
    // Outdoor patio table & umbrella
    const patio = new THREE.Group();
    patio.position.set(cx + Math.sin(rotY) * 5.6, 0, cz + Math.cos(rotY) * 5.6);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), darkTrimMat);
    pole.position.y = 1.1;
    const tbl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }),
    );
    tbl.position.y = 0.78;
    const umb = new THREE.Mesh(
      new THREE.ConeGeometry(1.4, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }),
    );
    umb.position.y = 2.2;
    patio.add(pole, tbl, umb);
    surfaceGroup.add(patio);
  };

  const brickRedMat = new THREE.MeshStandardMaterial({ map: brickRedTex, roughness: 0.84 });
  const brickTanMat = new THREE.MeshStandardMaterial({ map: brickTanTex, roughness: 0.82 });
  const brickGrayMat = new THREE.MeshStandardMaterial({ map: brickGrayTex, roughness: 0.85 });

  // =========================================================================
  // 1. STADTMITTE (POLIZEI, RATHAUS, CAFÉ 1, BOUTIQUE)
  // =========================================================================
  buildPoliceStation(-10, -14);
  buildTownHall(15, -14);
  buildCafe(-10, 11, 0, 'CAFÉ OAKBRIDGE');
  buildShopBuilding({
    x: 15,
    z: 11,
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
    x: -82,
    z: -16,
    w: 14,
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

  // West Tankstelle (Enlarged Gas Station #1 along West-South Boulevard)
  buildGasStation(-76, 10.5, Math.PI / 2, 'WEST TANKSTELLE');

  // North town suburban grid
  buildSuburbanHouse(-40, -112, 0xfef3c7, 0x7c2d12, 0, 1.0);
  buildSuburbanHouse(-14, -112, 0xe0f2fe, 0x334155, 0, 1.0);
  buildSuburbanHouse(38, -112, 0xd1fae5, 0x065f46, 0, 1.0);
  buildSuburbanHouse(-40, -78, 0xfde68a, 0x78350f, 0, 0.96);
  buildSuburbanHouse(-10, -78, 0xe2e8f0, 0x334155, 0, 0.96);
  buildSuburbanHouse(14, -78, 0xfecdd3, 0x881337, 0, 0.96);
  buildSuburbanHouse(36, -78, 0xbae6fd, 0x1e3a8a, 0, 0.92);
  buildSuburbanHouse(-74, -78, 0xd9f99d, 0x365314, Math.PI / 2, 0.96);
  buildSuburbanHouse(-74, -46, 0xfef9c3, 0x854d0e, Math.PI / 2, 0.96);
  buildSuburbanHouse(-40, -46, 0xe0e7ff, 0x312e81, 0, 0.96);
  buildSuburbanHouse(-10, -46, 0xfef3c7, 0x7c2d12, 0, 0.96);
  buildSuburbanHouse(14, -46, 0xa7f3d0, 0x1e293b, 0, 0.96);
  buildSuburbanHouse(36, -46, 0xfde68a, 0x78350f, -Math.PI / 2, 0.9);
  buildSuburbanHouse(-40, -14, 0xe0f2fe, 0x1e3a8a, -Math.PI / 2, 0.9);
  buildSuburbanHouse(-40, 10, 0xfef3c7, 0x7c2d12, -Math.PI / 2, 0.9);
  buildSuburbanHouse(-86, -46, 0xf5d0fe, 0x701a75, Math.PI / 2, 0.94);
  buildSuburbanHouse(-38, 34, 0xd1fae5, 0x065f46, Math.PI, 0.84);
  buildSuburbanHouse(14, 34, 0xfef9c3, 0x854d0e, Math.PI, 0.84);

  // =========================================================================
  // 3. SÜD-HALBINSEL (SÜD-TANKSTELLE & CAFÉ #2 INSIDE THE RIVER LOOP)
  // =========================================================================
  buildGasStation(-24, 84, Math.PI, 'SÜD TANKSTELLE');
  buildCafe(14, 84, Math.PI, 'CAFÉ AM FLUSS');

  buildSuburbanHouse(-44, 84, 0xfef3c7, 0x7c2d12, Math.PI, 0.84);
  buildSuburbanHouse(-64, 84, 0xe0f2fe, 0x334155, Math.PI / 2, 0.84);
  buildSuburbanHouse(-64, 106, 0xfde68a, 0x78350f, Math.PI, 0.9);
  buildSuburbanHouse(-18, 108, 0xd1fae5, 0x065f46, Math.PI, 0.9);
  buildSuburbanHouse(14, 108, 0xfecdd3, 0x881337, Math.PI, 0.9);

  // =========================================================================
  // 4. OSTHAFEN (WERKSTATT, FISCH LADEN, PIER, KRAN, BOOT & SCHWARZMARKT-LAGER)
  // =========================================================================
  const harborPad = new THREE.Mesh(new THREE.BoxGeometry(58, 0.08, 134), concreteMat);
  harborPad.position.set(104, 0.04, 18);
  harborPad.receiveShadow = true;
  surfaceGroup.add(harborPad);

  // Wooden harbor dock extending into East Harbor Basin
  const pier = new THREE.Mesh(new THREE.BoxGeometry(18, 0.28, 30), woodDeckMat);
  pier.position.set(129, 0.22, 22);
  pier.receiveShadow = true;
  surfaceGroup.add(pier);

  // Werkstatt (North-East across NE Bridge)
  buildShopBuilding({
    x: 100,
    z: -36,
    w: 15,
    h: 5.8,
    d: 10,
    wallMat: brickGrayMat,
    roofColor: 0x27272a,
    trimColor: 0xea580c,
    signTitle: 'WERKSTATT OST',
    signBg: '#18181b',
    signFg: '#f8fafc',
    signAccent: '#f97316',
    rotY: -Math.PI / 2,
  });

  // Fisch Laden (East across Mid-East Bridge near Harbor Pier)
  buildShopBuilding({
    x: 102,
    z: 14,
    w: 14,
    h: 5.8,
    d: 10,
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

  // Fish crates outside Fisch Laden
  const fishCrateMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 });
  [
    [94, 10],
    [94, 18],
  ].forEach(([fx, fz]) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.4), fishCrateMat);
    crate.position.set(fx, 0.43, fz);
    crate.castShadow = true;
    surfaceGroup.add(crate);
    addSurfaceCollider(fx, fz, 1.2, 1.5, 1.2, 'Fischkiste');
  });

  // Harbor Containers & Houses along East Harbor Ave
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
  addContainer(118, 4, 0x0891b2, Math.PI / 2, 0);
  addContainer(118, -6, 0xea580c, Math.PI / 2, 0);
  addContainer(118, 4, 0xf59e0b, Math.PI / 2, 2.7);
  addContainer(112, 34, 0x0284c7, 0, 0);

  buildSuburbanHouse(104, -14, 0xe2e8f0, 0x334155, -Math.PI / 2, 0.95);
  buildSuburbanHouse(104, 72, 0xfef3c7, 0x78350f, -Math.PI / 2, 0.95);
  buildSuburbanHouse(126, 72, 0xbae6fd, 0x0f172a, -Math.PI / 2, 0.92);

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
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 1.3, 10.5),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, metalness: 0.15 }),
  );
  hull.position.y = 0.55;
  hull.castShadow = true;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 9.6), woodDeckMat);
  deck.position.y = 1.2;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 9.5, 8), darkTrimMat);
  mast.position.set(0, 5.8, -0.5);
  const sail = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 6.2, 4.2),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 }),
  );
  sail.position.set(0, 5.5, 1.5);
  boatMesh.add(hull, deck, mast, sail);
  surfaceGroup.add(boatMesh);

  // --- WEST-WALDSTÜCK (Black Van Forest Track Clearing at x: -136..-112, z: 62..86) ---
  const clearingPad = new THREE.Mesh(new THREE.CircleGeometry(11, 16), dirtMat);
  clearingPad.rotation.x = -Math.PI / 2;
  clearingPad.position.set(-124, 0.03, 72);
  clearingPad.receiveShadow = true;
  surfaceGroup.add(clearingPad);

  const shedGroup = new THREE.Group();
  shedGroup.position.set(-134, 0, 85);
  const shedBody = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.8, 3.8), woodDeckMat);
  shedBody.position.y = 1.4;
  shedBody.castShadow = true;
  const shedRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.6, 1.6, 4),
    new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.85 }),
  );
  shedRoof.position.y = 3.6;
  shedRoof.rotation.y = Math.PI / 4;
  shedGroup.add(shedBody, shedRoof);
  surfaceGroup.add(shedGroup);
  addSurfaceCollider(-134, 85, 5.0, 4.0, 4.5, 'Waldhütte');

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

  const playerVan = buildPlayerBlackVan(-124, 72, Math.PI * 0.45);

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
  // Two Police Cruisers parked beside Oakbridge Polizei-Station
  addParkedCar(-20.2, -17.0, 0.04, 0x1e3a8a, true);
  addParkedCar(-20.2, -10.5, -0.04, 0x1e3a8a, true);
  // Parked cars near Motel, West-Tankstelle, Süd-Tankstelle, Fisch Laden & Werkstatt
  addParkedCar(2.0, -103.0, 0.08, 0xdc2626);
  addParkedCar(22.0, -103.0, -0.1, 0x2563eb);
  addParkedCar(-65.5, 11.5, 0.12, 0x16a34a);
  addParkedCar(-35.2, 86.0, Math.PI / 2, 0xeab308);
  addParkedCar(92.0, -38.5, 0.05, 0xf8fafc);
  addParkedCar(114.0, 14.0, Math.PI / 2, 0x0ea5e9);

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

  // Strict Clockwise Road & Bridge Loops (clearing roundabouts (-56,24) and (84,82))
  // Loop 1: North Ring -> East Riverfront -> Central North Blvd -> West Blvd
  const northLoop = [
    new THREE.Vector2(-54, -94),
    new THREE.Vector2(44, -94),
    new THREE.Vector2(44, -30),
    new THREE.Vector2(-54, -30),
  ];
  addTrafficCar('car-1', 0xf97316, '#f97316', northLoop, 0, 5.4);
  addTrafficCar('car-2', 0x0ea5e9, '#0ea5e9', northLoop, 2, 5.2);

  // Loop 2: Stadtmitte Plaza Circuit around Polizei, Rathaus, Café 1 & Boutique
  const centerLoop = [
    new THREE.Vector2(-24, -26),
    new THREE.Vector2(30, -26),
    new THREE.Vector2(30, 22),
    new THREE.Vector2(-24, 22),
  ];
  addTrafficCar('car-3', 0x1e3a8a, '#3b82f6', centerLoop, 0, 5.1, true);
  addTrafficCar('car-4', 0xa855f7, '#a855f7', centerLoop, 2, 5.0);

  // Loop 3: East Bridges -> Werkstatt & Fisch Laden Circuit
  const eastBridgeLoop = [
    new THREE.Vector2(48, -26),
    new THREE.Vector2(82, -26),
    new THREE.Vector2(82, 22),
    new THREE.Vector2(48, 22),
  ];
  addTrafficCar('car-5', 0x10b981, '#10b981', eastBridgeLoop, 0, 5.5);
  addTrafficCar('car-6', 0xef4444, '#ef4444', eastBridgeLoop, 2, 5.3);

  // Loop 4: Southern Peninsula Loop across West-South & Center-South Bridges
  const southPeninsulaLoop = [
    new THREE.Vector2(-54, 40),
    new THREE.Vector2(4.2, 40),
    new THREE.Vector2(4.2, 74),
    new THREE.Vector2(32, 74),
    new THREE.Vector2(32, 94),
    new THREE.Vector2(-54, 94),
  ];
  addTrafficCar('car-7', 0xeab308, '#eab308', southPeninsulaLoop, 0, 5.4);
  addTrafficCar('car-8', 0xf43f5e, '#f43f5e', southPeninsulaLoop, 3, 5.2);

  // =========================================================================
  // INSTANCED TREES (Dense West Van Woods, NW Water Tower Woods & Perimeter)
  // =========================================================================
  const treePositions: [number, number][] = [
    // West-Waldstück framing the Black Van dirt track (-124, 72) & clearing
    [-142, 62], [-133, 64], [-132, 54], [-114, 58], [-108, 72],
    [-136, 80], [-116, 82], [-138, 96], [-122, 92], [-110, 88], [-144, 108],
    [-126, 110], [-108, 108], [-136, 40], [-134, 24],
    [-140, 8], [-132, -10], [-136, -32], [-132, -58],
    // North-West Woods around Water Tower (-70, -110) & Motel North (-12..-112)
    [-88, -116], [-96, -100], [-108, -88], [-54, -114],
    [-26, -128], [4, -130], [34, -128], [10, -138],
    // Town Accent Trees (safely clear of roads, x=2.5 axis, z=-2, river & landmarks)
    [-64, -74], [-20, -74], [24, -74],
    [-64, -42], [-20, -42], [24, -42], [-66, -16],
    [39, -14], [39, 12], [-22, 33], [28, 33],
    // Southern Peninsula & South Bank Trees
    [-80, 68], [-50, 70], [0, 84], [28, 84],
    [-76, 108], [-32, 106], [28, 106],
    [-72, 136], [-12, 138], [32, 138], [84, 134],
    // East Harbor Edge Trees
    [98, -62], [116, -62], [104, -18], [98, 94], [116, 94],
    // Dense outer perimeter ring around Oakbridge
    ...Array.from({ length: 68 }, (_, i) => {
      const ang = (i / 68) * Math.PI * 2;
      const rad = 154 + (i % 3) * 11;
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
    const scale = 0.88 + ((idx * 17) % 32) / 100;
    dummy.position.set(tx, 0, tz);
    dummy.rotation.y = idx * 0.7;
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInstances.setMatrixAt(idx, dummy.matrix);
    crownInstances.setMatrixAt(idx, dummy.matrix);
    cColor.setHSL(0.27 + (idx % 5) * 0.018, 0.48, 0.33 + (idx % 4) * 0.04);
    crownInstances.setColorAt(idx, cColor);
    if (Math.abs(tx) < 148 && Math.abs(tz) < 142) {
      addSurfaceCollider(tx, tz, 0.85, 0.85, 4.5, 'Baum');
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
    [-21, -33], [27, -33], [-21, 19], [27, 19],
    [-61, -33], [-61, 18], [-61, 76], [28, 91],
    [-28, 91], [79, -33], [79, 19], [79, 58],
    [-12, -91], [36, -91],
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
    {
      name: 'Kunde Paul',
      shirt: '#4f46e5',
      pants: '#27272a',
      skin: '#f0c8a8',
      hair: '#52525b',
      waypoints: [[-62, -2], [-62, 19], [-51, 19], [-51, -2]],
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
    waterTextures: [riverWaterTex, bayWaterTex],
    groundHeightAt,
    staticInteractables,
    surfaceGroup,
    undergroundGroup,
    vanInteriorGroup,
  };
}
