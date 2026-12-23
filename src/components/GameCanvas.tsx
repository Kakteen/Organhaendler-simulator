import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BusinessState,
  CharacterCustomization,
  ConsumableItem,
  ControlSettings,
  DisguiseId,
  EndScreenState,
  HudSnapshot,
  InputState,
  InteractablePoint,
  OrganItem,
  SavedProgress,
  SpeechBubble,
  VanBodyEntry,
  VanNpcStyle,
  WealthTier,
} from '../types/game';
import {
  BEER_INPUT_DELAY_SEC,
  clearControlDelayQueue,
  computeDrunkBlurPx,
  computeDrunkIntensity,
  consumeDueAction,
  consumeDueCameraDelta,
  createControlDelayQueue,
  getTotalConsumableCount,
  scheduleDelayedAction,
  scheduleDelayedCameraDelta,
  seedControlDelayQueue,
  stepDelayedContinuousControls,
} from '../game/consumables';
import {
  animateCharacterRig,
  applyCharacterCustomization,
  applyNpcStyleToRig,
  applyRagdollPose,
  buildAgent47,
  syncCharacterDismemberment,
} from '../game/character';
import {
  applyNpcShoulderBump,
  applyPlayerAttackHit,
  applySpikedVanImpact,
  applyVanCollisionRagdoll,
  canAimWeapon,
  GAS_CLERK_ROBBERY_COOLDOWN_SEC,
  GAS_CLERK_ROBBERY_RANGE,
  getGasClerkRegisterCash,
  isGasStationClerk,
  POLICE_CALL_DURATION_SEC,
  POOR_NPC_CHASE_SPEED,
  shouldNpcCallPolice,
  shouldNpcRetaliate,
  shouldNpcSurrenderFromThreat,
  stepHostileNpcAttack,
  SURRENDER_DURATION_SEC,
  canFireWeapon,
  createInitialSeveredLimbs,
  createRagdollState,
  findAutoAimHeadTarget,
  getVehicleWheelWorldPositions,
  isBodyDismembered,
  isShopWorkerAvailable,
  launchRagdoll,
  MAX_VAN_HOOKS,
  raycastSurfaceColliders,
  resolveVehicleDriveOverAndWheels,
  type SeveredLimbMap,
  SHOP_WORKER_RESPAWN_SEC,
  stepNpcVerticalGravity,
  stepRagdollPhysics,
  stepShopWorkerRespawn,
  supportsAutoAim,
} from '../game/combatPhysics';
import {
  CAR_WHEEL_OFFSETS,
  createVehiclePhysicsState,
  resolveVehicleCollision,
  stepDynamicProps,
  stepVanDrivingPhysics,
  VAN_WHEEL_OFFSETS,
} from '../game/worldPhysics';
import {
  buildOakbridgeWorld,
  carCollider,
  colliderContains,
  WorldParkedCar,
  WorldPatrol,
  WorldPedestrian,
  WorldTrafficCar,
} from '../game/world';
import {
  computeDriverDoorSpot,
  computePassengerDoorSpot,
  getNpcRoutineLabel,
  getNpcRoutinePhase,
  getRoutineTargetPos,
  isNpcIndoors,
  resolveVehicleStealAction,
  summarizeNpcRoutines,
} from '../game/npcRoutine';
import {
  BuildingDoorDef,
  consumeCrowbarUse,
  CROWBAR_MAX_USES,
  getCrowbarUsesLeft,
  isCrowbarOwned,
  isNighttimeForRespawn,
  resolveBuildingDoorAction,
  shouldNpcRespawnOnNightfall,
  shouldTriggerNightRespawn,
} from '../game/buildingDoors';
import { filterInteriorCollidersAtY } from '../game/buildingInteriorLayout';
import {
  formatKeyCode,
  generateNpcOrgans,
  getDistrictAt,
  hasActiveVanSpikes,
  isVanInAutoShopBay,
  SCHWARZMARKT_VAN_SPAWN,
  WEALTH_TIER_LABELS,
  WEAPON_SHOP_ITEMS,
} from '../game/worldData';
import {
  addStolenValuable,
  FRIDGE_BEER_COUNT,
  generateHouseValuables,
  getHouseShelfCashAmount,
  getHouseWealthTier,
  MAX_STOLEN_VALUABLES,
} from '../game/houseLoot';
import {
  collectMarcoContractItem,
  createInitialMarcoContractState,
  getContractHidingSpot,
} from '../game/marcoContracts';
import { soundEngine } from '../game/audio';
import {
  createInitialClockState,
  getLightingForClock,
  RainParticleSystem,
  stepAutoWeather,
  stepWorldClock,
  TIME_PRESET_MINUTES,
} from '../game/weather';
import {
  type DeviceEnvironmentInfo,
  resolveGraphicsProfile,
  selectNearestPointLightIndices,
} from '../game/graphicsQuality';
import {
  createInitialPoliceAlertState,
  updateSuspicionAndAlerts,
} from '../game/stealth';
import {
  ARREST_DISTANCE_METERS,
  ARREST_DURATION_SEC,
  ARREST_VEHICLE_DOOR_DIST,
  cancelPoliceArrest,
  canOfficerHearGunshot,
  computeArrestPenalty,
  computeDeathPenalty,
  createInitialPoliceRuntimeState,
  getDesiredChasingPoliceCars,
  getDesiredExtraPoliceCount,
  HOSPITAL_RESPAWN,
  isInsideWaldstueckSafeZone,
  isPointInPoliceSightCone,
  PLAYER_MAX_HEALTH,
  POLICE_BODY_DESPAWN_SEC,
  POLICE_CAR_SPAWN_POINTS,
  POLICE_GUNSHOT_HEARING_RANGE,
  POLICE_SHOOT_COOLDOWN_SEC,
  POLICE_SHOT_DAMAGE_BODY,
  POLICE_SHOT_DAMAGE_HEAD,
  POLICE_SIGHT_RANGE,
  POLICE_STATION_REINFORCE_SPAWNS,
  POLICE_STATION_RESPAWN,
  POLICE_WITNESS_RANGE,
  registerHeardGunshot,
  registerPoliceAttack,
  registerPoliceCall,
  registerPoliceCarTheft,
  registerPoliceKill,
  registerWeaponThreat,
  registerWitnessedBodyCarry,
  registerWitnessedCivilianAttack,
  consumePoliceShotHit,
  stepPoliceEscape,
  toPoliceAlertSnapshot,
  WALDSTUECK_SAFE_BOUNDS,
} from '../game/policeSystem';
import {
  CASUAL_DIALOGS,
  createSpeechBubble,
  PANIC_DIALOGS,
  SUSPICIOUS_DIALOGS,
  updateSpeechBubbles,
} from '../game/npcSimulation';
import {
  buildWorldWarmupPasses,
  computeWarmupProgress,
  getWarmupPhaseLabel,
} from '../game/worldWarmup';

interface GameCanvasProps {
  inputRef: React.MutableRefObject<InputState>;
  initialProgress: SavedProgress;
  settings: ControlSettings;
  paused: boolean;
  titleMode?: boolean;
  hasTableNpc: boolean;
  tableSeveredLimbs: SeveredLimbMap | null;
  tableNpcStyle: VanNpcStyle | null;
  hookedNpcs: VanBodyEntry[];
  consumableTrigger: { seq: number; item: ConsumableItem } | null;
  timePresetTrigger?: { seq: number; minutes: number } | null;
  customization?: CharacterCustomization;
  business?: BusinessState;
  onOpenOrganBuyer: () => void;
  onOpenFenceDealer: () => void;
  onOpenWeaponDealer: () => void;
  onOpenGasShop: (shopId: string, shopLabel: string) => void;
  onOpenAutoShop: () => void;
  onOpenTableInventory: () => void;
  onOpenHooksModal: () => void;
  onOpenCraftingTable: () => void;
  onOpenWardrobe?: () => void;
  onOpenBusiness?: () => void;
  onOpenContracts?: () => void;
  onPlaceNpcOnTable: (
    npcName: string,
    organs: OrganItem[],
    severedLimbs: SeveredLimbMap,
    style?: VanNpcStyle,
    wealthClass?: WealthTier,
  ) => void;
  onHangNpcOnHook: (
    npcName: string,
    organs: OrganItem[],
    severedLimbs: SeveredLimbMap,
    style?: VanNpcStyle,
    wealthClass?: WealthTier,
  ) => void;
  onProgressChange: (progress: SavedProgress) => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  respawnSignal?: { seq: number; kind: 'arrested' | 'dead' } | null;
  onPlayerArrested?: (penalty: EndScreenState) => void;
  onPlayerDied?: (penalty: EndScreenState) => void;
}

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _tmpVec = new THREE.Vector3();
const _tmpHeadVec = new THREE.Vector3();
const _shotDir = new THREE.Vector3();
const _carWheelY = [0, 0, 0, 0];
const _selectedLightIndices = [-1, -1, -1, -1];
const _selectedLightDists = [0, 0, 0, 0];

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function GameCanvas({
  inputRef,
  initialProgress,
  settings,
  paused,
  titleMode = false,
  hasTableNpc,
  tableSeveredLimbs,
  tableNpcStyle,
  hookedNpcs,
  consumableTrigger,
  timePresetTrigger = null,
  customization,
  business,
  onOpenOrganBuyer,
  onOpenFenceDealer,
  onOpenWeaponDealer,
  onOpenGasShop,
  onOpenAutoShop,
  onOpenTableInventory,
  onOpenHooksModal,
  onOpenCraftingTable,
  onOpenWardrobe,
  onOpenBusiness,
  onOpenContracts,
  onPlaceNpcOnTable,
  onHangNpcOnHook,
  onProgressChange,
  onHudUpdate,
  respawnSignal = null,
  onPlayerArrested,
  onPlayerDied,
}: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [warmupState, setWarmupState] = useState<{ progress: number; label: string } | null>(() => ({
    progress: 0,
    label: 'Oakbridge wird initialisiert',
  }));

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const titleModeRef = useRef(titleMode);
  titleModeRef.current = titleMode;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const progressRef = useRef<SavedProgress>(initialProgress);
  progressRef.current = initialProgress;
  const hasTableNpcRef = useRef(hasTableNpc);
  hasTableNpcRef.current = hasTableNpc;
  const tableSeveredLimbsRef = useRef<SeveredLimbMap | null>(tableSeveredLimbs);
  tableSeveredLimbsRef.current = tableSeveredLimbs;
  const tableNpcStyleRef = useRef<VanNpcStyle | null>(tableNpcStyle);
  tableNpcStyleRef.current = tableNpcStyle;
  const hookedNpcsRef = useRef<VanBodyEntry[]>(hookedNpcs);
  hookedNpcsRef.current = hookedNpcs;
  const pedLodRef = useRef<Map<string, number>>(new Map());
  const pendingConsumableRef = useRef<ConsumableItem | null>(null);
  const pendingTimePresetRef = useRef<number | null>(null);
  const pendingRespawnRef = useRef<{ seq: number; kind: 'arrested' | 'dead' } | null>(null);
  const lastRespawnSeqRef = useRef<number>(0);
  const customizationRef = useRef<CharacterCustomization | undefined>(customization);
  customizationRef.current = customization;
  const businessRef = useRef<BusinessState | undefined>(business);
  businessRef.current = business;

  useEffect(() => {
    if (consumableTrigger) {
      pendingConsumableRef.current = consumableTrigger.item;
    }
  }, [consumableTrigger]);

  useEffect(() => {
    if (timePresetTrigger) {
      pendingTimePresetRef.current = timePresetTrigger.minutes;
    }
  }, [timePresetTrigger]);

  useEffect(() => {
    if (respawnSignal && respawnSignal.seq !== lastRespawnSeqRef.current) {
      lastRespawnSeqRef.current = respawnSignal.seq;
      pendingRespawnRef.current = respawnSignal;
    }
  }, [respawnSignal]);

  const onOpenOrganBuyerRef = useRef(onOpenOrganBuyer);
  onOpenOrganBuyerRef.current = onOpenOrganBuyer;
  const onOpenFenceDealerRef = useRef(onOpenFenceDealer);
  onOpenFenceDealerRef.current = onOpenFenceDealer;
  const onOpenWeaponDealerRef = useRef(onOpenWeaponDealer);
  onOpenWeaponDealerRef.current = onOpenWeaponDealer;
  const onOpenGasShopRef = useRef(onOpenGasShop);
  onOpenGasShopRef.current = onOpenGasShop;
  const onOpenAutoShopRef = useRef(onOpenAutoShop);
  onOpenAutoShopRef.current = onOpenAutoShop;
  const onOpenTableInventoryRef = useRef(onOpenTableInventory);
  onOpenTableInventoryRef.current = onOpenTableInventory;
  const onOpenHooksModalRef = useRef(onOpenHooksModal);
  onOpenHooksModalRef.current = onOpenHooksModal;
  const onOpenCraftingTableRef = useRef(onOpenCraftingTable);
  onOpenCraftingTableRef.current = onOpenCraftingTable;
  const onOpenWardrobeRef = useRef(onOpenWardrobe);
  onOpenWardrobeRef.current = onOpenWardrobe;
  const onOpenBusinessRef = useRef(onOpenBusiness);
  onOpenBusinessRef.current = onOpenBusiness;
  const onOpenContractsRef = useRef(onOpenContracts);
  onOpenContractsRef.current = onOpenContracts;
  const onPlaceNpcOnTableRef = useRef(onPlaceNpcOnTable);
  onPlaceNpcOnTableRef.current = onPlaceNpcOnTable;
  const onHangNpcOnHookRef = useRef(onHangNpcOnHook);
  onHangNpcOnHookRef.current = onHangNpcOnHook;
  const onProgressRef = useRef(onProgressChange);
  onProgressRef.current = onProgressChange;
  const onHudRef = useRef(onHudUpdate);
  onHudRef.current = onHudUpdate;
  const onArrestedRef = useRef(onPlayerArrested);
  onArrestedRef.current = onPlayerArrested;
  const onDiedRef = useRef(onPlayerDied);
  onDiedRef.current = onPlayerDied;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const getDeviceEnv = (): DeviceEnvironmentInfo => ({
      hasCoarsePointer:
        typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches,
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      innerWidth: container.clientWidth || window.innerWidth,
      innerHeight: container.clientHeight || window.innerHeight,
      userAgent: navigator.userAgent,
      deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    });

    let activeProfile = resolveGraphicsProfile(
      settingsRef.current.graphicsQuality,
      getDeviceEnv(),
      isSoftwareGl,
      window.devicePixelRatio,
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: activeProfile.antialias,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(activeProfile.pixelRatio);
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    renderer.shadowMap.enabled = activeProfile.shadowsEnabled;
    renderer.shadowMap.type =
      activeProfile.shadowType === 'pcfsoft' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const surfaceSkyColor = new THREE.Color(0x82c4f8);
    const nightSkyColor = new THREE.Color(0x16243a);
    const sewerBgColor = new THREE.Color(0x1a2621);
    const vanBgColor = new THREE.Color(0x111317);
    scene.background = surfaceSkyColor.clone();
    const surfaceFog = new THREE.FogExp2(0xbfdcf0, 0.0025);
    const nightFog = new THREE.FogExp2(0x1b2b42, 0.0092);
    const sewerFog = new THREE.FogExp2(0x1a2621, 0.011);
    scene.fog = surfaceFog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x58634e, 0.72);
    hemiLight.position.set(0, 60, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff6e5, 1.54);
    sunLight.position.set(-70, 72, 145);
    sunLight.castShadow = activeProfile.shadowsEnabled;
    sunLight.shadow.mapSize.width = activeProfile.shadowMapSize;
    sunLight.shadow.mapSize.height = activeProfile.shadowMapSize;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 220;
    const d = activeProfile.shadowDistance;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.05;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.42);
    rimLight.position.set(-40, 28, -45);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight),
      0.12,
      440,
    );

    const rawMaxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const effectiveAnisotropy = Math.min(rawMaxAnisotropy, activeProfile.maxAnisotropy);

    const world = buildOakbridgeWorld(scene, effectiveAnisotropy, {
      maxTextureSize: activeProfile.maxTextureSize,
      terrainSegments: activeProfile.terrainSegments,
    });
    const agent47 = buildAgent47(effectiveAnisotropy);
    scene.add(agent47.root);

    // Pre-allocated pooled surface point lights kept visible at constant budget on surface
    // so entering new regions never changes NUM_POINT_LIGHTS and recompiles shaders mid-frame.
    const surfaceLightPool: THREE.PointLight[] = [0, 1, 2, 3].map((_, idx) => {
      const pl = new THREE.PointLight(0xfbbf24, 0, 16, 1.5);
      pl.visible = idx < activeProfile.maxPointLights;
      world.surfaceGroup.add(pl);
      return pl;
    });
    let lastPoolX = Infinity;
    let lastPoolZ = Infinity;
    let lastPoolLimit = -1;
    let lastPoolNight = false;

    // Lightweight 1-draw-call rain streak system + driving headlight spotlight
    const rainSystem = new RainParticleSystem(900);
    rainSystem.setParticleBudget(activeProfile.rainParticles);
    scene.add(rainSystem.mesh);

    const drivingHeadlight = new THREE.SpotLight(0xfef3c7, 0, 38, Math.PI * 0.24, 0.52, 1.25);
    drivingHeadlight.position.set(0, 1.0, 2.35);
    drivingHeadlight.target.position.set(0, -0.2, 15.0);
    drivingHeadlight.visible = true;
    world.playerVan.mesh.add(drivingHeadlight, drivingHeadlight.target);

    // Blue-hour lighting accents for the Title Screen (clear street + Black Van headlights)
    const titleNightGroup = new THREE.Group();
    titleNightGroup.visible = false;
    const titleVanHeadlight = new THREE.SpotLight(0xfef3c7, 52, 38, Math.PI * 0.27, 0.52, 1.15);
    titleVanHeadlight.position.set(-2.9, 1.05, -28.3);
    titleVanHeadlight.target.position.set(-8.5, 0, -33.2);
    titleNightGroup.add(titleVanHeadlight, titleVanHeadlight.target);

    const titleVanRim = new THREE.PointLight(0x93c5fd, 24, 24, 1.2);
    titleVanRim.position.set(1.8, 3.2, -23.5);
    titleNightGroup.add(titleVanRim);

    const titleVanFrontFill = new THREE.PointLight(0xcbd5e1, 18, 22, 1.2);
    titleVanFrontFill.position.set(-6.5, 2.8, -31.8);
    titleNightGroup.add(titleVanFrontFill);

    const titleLamp = new THREE.PointLight(0xfbbf24, 22, 28, 1.35);
    titleLamp.position.set(-21, 4.3, -33);
    titleNightGroup.add(titleLamp);

    scene.add(titleNightGroup);
    let wasTitleMode = false;

    // Pre-allocated bullet tracer, starburst muzzle flash, shock ring, smoke puffs & impact spark
    const tracerPositions = new Float32Array(6);
    const tracerGeo = new THREE.BufferGeometry();
    tracerGeo.setAttribute('position', new THREE.BufferAttribute(tracerPositions, 3));
    const tracerMat = new THREE.LineBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
    });
    const tracerLine = new THREE.Line(tracerGeo, tracerMat);
    tracerLine.visible = false;
    tracerLine.frustumCulled = false;
    scene.add(tracerLine);

    const tracerStart = new THREE.Vector3();
    const tracerEnd = new THREE.Vector3();

    // Pre-allocated enemy police gunshot tracer & muzzle flash
    const copTracerPositions = new Float32Array(6);
    const copTracerGeo = new THREE.BufferGeometry();
    copTracerGeo.setAttribute('position', new THREE.BufferAttribute(copTracerPositions, 3));
    const copTracerMat = new THREE.LineBasicMaterial({
      color: 0xf87171,
      transparent: true,
      opacity: 0.92,
    });
    const copTracerLine = new THREE.Line(copTracerGeo, copTracerMat);
    copTracerLine.visible = false;
    copTracerLine.frustumCulled = false;
    scene.add(copTracerLine);
    let copTracerTimer = 0;

    const muzzleFlashMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.96,
    });
    const muzzleSpikeMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.9,
    });
    const muzzleFlashGroup = new THREE.Group();
    const muzzleCore = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), muzzleFlashMat);
    const muzzleSpikeH = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.055), muzzleSpikeMat);
    const muzzleSpikeV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.055), muzzleSpikeMat);
    const muzzleSpikeD1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.045), muzzleSpikeMat);
    muzzleSpikeD1.rotation.z = Math.PI * 0.25;
    const muzzleSpikeD2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.045), muzzleSpikeMat);
    muzzleSpikeD2.rotation.z = -Math.PI * 0.25;
    const muzzleSpikeFwd = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 8), muzzleFlashMat);
    muzzleSpikeFwd.rotation.x = Math.PI / 2;
    muzzleSpikeFwd.position.z = 0.18;
    const muzzleLight = new THREE.PointLight(0xffedd5, 0, 9.5, 1.4);
    muzzleLight.visible = true;
    scene.add(muzzleLight);
    muzzleFlashGroup.add(muzzleCore, muzzleSpikeH, muzzleSpikeV, muzzleSpikeD1, muzzleSpikeD2, muzzleSpikeFwd);
    muzzleFlashGroup.visible = false;
    scene.add(muzzleFlashGroup);

    const muzzleShockMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const muzzleShockRing = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.14, 16), muzzleShockMat);
    muzzleShockRing.visible = false;
    scene.add(muzzleShockRing);

    const smokePuffGeo = new THREE.SphereGeometry(0.09, 7, 7);
    const smokePuffs = [0, 1, 2, 3, 4].map(() => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(smokePuffGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, mat, vx: 0, vy: 0, vz: 0 };
    });

    const impactSparkMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.95,
    });
    const impactSpark = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), impactSparkMat);
    impactSpark.visible = false;
    scene.add(impactSpark);

    const cigSmokeGeo = new THREE.SphereGeometry(0.08, 6, 6);
    const cigSmokePuffs = [0, 1, 2, 3].map(() => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(cigSmokeGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, mat, life: 0, maxLife: 1.2 };
    });

    // GPU shaders, textures, and geometry VBOs across all regions are pre-warmed
    // progressively below right before the gameplay loop begins.

    // Spawn in West-Waldstück forest clearing right beside the Black Van (unless ?spawn=gas-west / police / police-door / northwood / home-door / civic-door / cafe-door / harbor / harbor-cargo / harbor-yard)
    const searchParams = new URLSearchParams(window.location.search);
    const spawnParam = searchParams.get('spawn');
    const forceCrowbarUrl = searchParams.get('crowbar') === '1';
    let playerX =
      spawnParam === 'gas-west'
        ? -76.0
        : spawnParam === 'police'
          ? -20.8
          : spawnParam === 'police-door'
            ? -10.0
            : spawnParam === 'northwood'
              ? -42.0
              : spawnParam === 'home-door'
                ? -40.0
                : spawnParam === 'civic-door'
                  ? 16.5
                  : spawnParam === 'cafe-door'
                    ? -11.0
                    : spawnParam === 'harbor' || spawnParam === 'harbor-cargo'
                      ? 127.5
                      : spawnParam === 'harbor-yard'
                        ? 88.0
                        : -125.5;
    let playerY = 0;
    let playerZ =
      spawnParam === 'gas-west'
        ? 10.5
        : spawnParam === 'police'
          ? -17.0
          : spawnParam === 'police-door'
            ? -7.6
            : spawnParam === 'northwood'
              ? -96.0
              : spawnParam === 'home-door'
                ? -106.2
                : spawnParam === 'civic-door'
                  ? -6.9
                  : spawnParam === 'cafe-door'
                    ? 15.8
                    : spawnParam === 'harbor'
                      ? 23.0
                      : spawnParam === 'harbor-cargo'
                        ? -25.0
                        : spawnParam === 'harbor-yard'
                          ? 44.0
                          : 74.8;
    let playerVelY = 0;
    let playerYaw =
      spawnParam === 'gas-west'
        ? -Math.PI * 0.5
        : spawnParam === 'police'
          ? Math.PI * 0.5
          : spawnParam === 'police-door' ||
              spawnParam === 'home-door' ||
              spawnParam === 'civic-door' ||
              spawnParam === 'cafe-door'
            ? Math.PI
            : spawnParam === 'northwood'
              ? 0
              : spawnParam === 'harbor' || spawnParam === 'harbor-cargo'
                ? Math.PI * 0.48
                : spawnParam === 'harbor-yard'
                  ? Math.PI * 0.35
                  : Math.PI * 0.45;
    let isGrounded = true;
    let isUnderground = false;
    let vanUnderground = false;
    let inVehicle = false;
    let activeCar: (WorldTrafficCar | WorldParkedCar) | null = null;
    let inVanInterior = false;
    let inBuildingInterior = false;
    let activeBuilding: BuildingDoorDef | null = null;
    const unlockedHomes = new Set<string>();
    const lootedHomes = new Set<string>();
    const lootedFridges = new Set<string>();
    const lootedShelfCash = new Set<string>();
    const gasRobberyCooldowns = new Map<string, number>();
    const gasRobberyEmptyNoticeCooldowns = new Map<string, number>();
    const lootedValuableIds = new Set<string>(
      (progressRef.current.valuables ?? []).map((v) => v.uid),
    );
    const getRemainingHouseValuables = (door: BuildingDoorDef) => {
      if (door.isPublic || door.template !== 'home') return [];
      const tier = getHouseWealthTier(door.district);
      return generateHouseValuables(door.id, door.name, tier, door.houseIndex ?? 0).filter(
        (spawn) => !lootedValuableIds.has(spawn.uid),
      );
    };
    const refreshHomeInterior = (door: BuildingDoorDef) => {
      const nightNow = isNighttimeForRespawn(worldClock.timeMinutes);
      const isHome = !door.isPublic && door.template === 'home';
      const remainingValuables = isHome ? getRemainingHouseValuables(door) : [];
      const activeMarco = progressRef.current.marcoContract?.activeContract;
      const showContractItem =
        isHome &&
        activeMarco?.status === 'accepted' &&
        activeMarco.targetDoorId === door.id;
      world.buildingInteriors.setTemplate(door.template, {
        showSleeper: !door.isPublic && nightNow,
        showLoot: !door.isPublic && !lootedHomes.has(door.id),
        showFridgeBeer: isHome && !lootedFridges.has(door.id),
        showShelfCash: isHome && !lootedShelfCash.has(door.id),
        valuables: remainingValuables.map((v) => ({
          slotIndex: v.slotIndex,
          visualKind: v.item.visualKind,
        })),
        contractItemKind: showContractItem ? activeMarco.itemKind : null,
        contractHidingSpotId: showContractItem ? activeMarco.id : null,
        wallHex: door.wallHex,
        isNight: nightNow,
      });
    };
    let carriedPed: WorldPedestrian | null = null;
    let punchAnimTimer = 0;
    let punchCooldown = 0;
    let lastAimedAttackPedId: string | null = null;
    let aimAttackCooldown = 0;
    let tracerTimer = 0;
    let fireEffectTimer = 0;
    let fireEffectSuppressed = false;
    let playerHealth = PLAYER_MAX_HEALTH;
    let damageFlash = 0;
    let endScreenActive = false;
    const policeState = createInitialPoliceRuntimeState();
    const extraPatrols: WorldPatrol[] = [];
    const extraPoliceCars: WorldTrafficCar[] = [];
    let extraPoliceSpawnSeq = 0;
    let extraCarSpawnSeq = 0;
    let lastPlayerSeenX = playerX;
    let lastPlayerSeenZ = playerZ;
    let prevTrackPlayerX = playerX;
    let prevTrackPlayerZ = playerZ;
    let playerIsMoving = false;
    let hasSeenPlayer = false;
    let sirenFlashAccum = 0;

    let camYaw = playerYaw;
    let camPitch = 0.32;
    let camDist = settingsRef.current.cameraDistance;
    let cameraSnapped = false;
    let manualLookGrace = 0;
    let stepTimer = 0;
    let toastText: string | null = null;
    let toastTimer = 0;
    let lastHudEmit = -1;
    let clockHudDirty = false;
    let speedBuffTimer = 0;
    let speedBuffMult = 1.0;
    let speedBuffName = '';
    let smokeTimer = 0;
    let smokeEmitTimer = 0;
    let drunkTimer = 0;
    let drunkTotalSec = 8;
    let drunkIntensity = 0;
    let drunkClockSec = 0;
    let drunkFilterActive = false;
    let lastDrunkBlurStr = '';
    let activeCrouch = false;
    let effJumpPressed = false;
    let effPunchPressed = false;
    let effInteractPressed = false;
    const controlDelayQueue = createControlDelayQueue();
    let inGasStationShop = false;
    const vanPhys = createVehiclePhysicsState();
    vanPhys.chassisY = world.groundHeightAt(world.playerVan.x, world.playerVan.z, false);
    const carPhys = createVehiclePhysicsState();
    let camShake = 0;
    let vanBumpSoundCooldown = 0;
    let crashSoundCooldown = 0;
    let bodyImpactSoundCooldown = 0;
    const worldClock = createInitialClockState();
    const urlParams = new URLSearchParams(window.location.search);
    const weatherParam = urlParams.get('weather');
    const hasUrlWeather =
      weatherParam === 'clear' ||
      weatherParam === 'cloudy' ||
      weatherParam === 'rain' ||
      weatherParam === 'heavy_rain' ||
      weatherParam === 'fog' ||
      weatherParam === 'storm';
    if (hasUrlWeather && weatherParam) {
      worldClock.weather = weatherParam;
      worldClock.isRaining =
        weatherParam === 'rain' || weatherParam === 'heavy_rain' || weatherParam === 'storm';
      worldClock.wetness = worldClock.isRaining ? 0.85 : weatherParam === 'fog' ? 0.28 : 0;
    }
    let urlWeatherLock = hasUrlWeather;
    let prevSettingsWeatherMode = settingsRef.current.weatherMode;
    let wasEverPaused = false;
    const timeParam = urlParams.get('time');
    if (timeParam === 'sunrise') worldClock.timeMinutes = TIME_PRESET_MINUTES.sunrise;
    else if (timeParam === 'day') worldClock.timeMinutes = TIME_PRESET_MINUTES.day;
    else if (timeParam === 'sunset') worldClock.timeMinutes = TIME_PRESET_MINUTES.sunset;
    else if (timeParam === 'night') worldClock.timeMinutes = TIME_PRESET_MINUTES.night;
    const autoWeatherState = { weather: worldClock.weather, changeTimerSec: 95 };
    let lightningTimer = 0;

    let prevPlayerX = playerX;
    let prevPlayerZ = playerZ;

    const showToast = (msg: string) => {
      toastText = msg;
      toastTimer = 3.2;
    };

    let puddleOpacitySmooth = 0;

    const applySurfaceWeatherVisuals = (
      lighting: ReturnType<typeof getLightingForClock>,
      wetness: number,
      isNightSurface: boolean,
    ) => {
      surfaceSkyColor.copy(lighting.backgroundColor);
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(lighting.backgroundColor);
      } else {
        scene.background = lighting.backgroundColor.clone();
      }
      surfaceFog.color.copy(lighting.fogColor);
      surfaceFog.density = lighting.fogDensity;
      scene.fog = surfaceFog;
      world.skyDomeMat.color.copy(lighting.skyDomeColor);
      sunLight.color.copy(lighting.sunColor);
      sunLight.intensity = lighting.sunIntensity;
      hemiLight.color.copy(lighting.hemiSkyColor);
      hemiLight.groundColor.copy(lighting.hemiGroundColor);
      hemiLight.intensity = lighting.hemiIntensity;
      rimLight.intensity = lighting.rimIntensity;
      renderer.toneMappingExposure = lighting.exposure;

      const envWeatherScale =
        worldClock.weather === 'storm'
          ? 0.82
          : worldClock.weather === 'heavy_rain'
            ? 0.88
            : worldClock.weather === 'rain'
              ? 0.92
              : 1.0;
      scene.environmentIntensity =
        THREE.MathUtils.lerp(0.92, 0.24, lighting.nightFactor) * envWeatherScale;

      world.lampBulbMat.emissiveIntensity = isNightSurface ? 2.1 : 0.14;
      world.warmWindowMat.emissiveIntensity = THREE.MathUtils.lerp(0.14, 0.96, lighting.nightFactor);
      world.windowGlassMat.emissiveIntensity = THREE.MathUtils.lerp(0.03, 0.09, lighting.nightFactor);

      world.asphaltMat.roughness = THREE.MathUtils.lerp(0.88, 0.22, wetness);
      world.asphaltMat.metalness = THREE.MathUtils.lerp(0.02, 0.26, wetness);
      world.asphaltMat.envMapIntensity = THREE.MathUtils.lerp(0.45, 1.5, wetness);
      const asphaltShade = 1.0 - wetness * 0.16;
      world.asphaltMat.color.setRGB(asphaltShade, asphaltShade, asphaltShade);
      world.sidewalkMat.roughness = THREE.MathUtils.lerp(0.86, 0.36, wetness);
      world.cobbleMat.roughness = THREE.MathUtils.lerp(0.86, 0.26, wetness);

      if (world.puddleInst) {
        // Fade puddles in/out smoothly instead of popping at a wetness threshold.
        // Low-metal, lower-intensity reflections avoid per-frame sparkle/shimmer.
        const targetPuddleOpacity = Math.min(0.42, Math.max(0, (wetness - 0.02) * 1.8));
        puddleOpacitySmooth += (targetPuddleOpacity - puddleOpacitySmooth) * 0.18;
        world.puddleInst.visible = puddleOpacitySmooth > 0.004;
        world.puddleMat.opacity = puddleOpacitySmooth;
      }
    };

    const setEnvironmentLayer = (
      layer: 'surface' | 'underground' | 'van_interior' | 'building_interior',
    ) => {
      isUnderground = layer === 'underground';
      inVanInterior = layer === 'van_interior';
      inBuildingInterior = layer === 'building_interior';
      cameraSnapped = false;
      world.surfaceGroup.visible = layer === 'surface';
      world.undergroundGroup.visible = layer === 'underground';
      world.vanInteriorGroup.visible = layer === 'van_interior';
      world.buildingInteriors.group.visible = layer === 'building_interior';

      const onSurfaceLayer = layer === 'surface';
      drivingHeadlight.visible = onSurfaceLayer;
      muzzleLight.visible = onSurfaceLayer;
      if (!onSurfaceLayer) {
        drivingHeadlight.intensity = 0;
        muzzleLight.intensity = 0;
      }
      for (let i = 0; i < surfaceLightPool.length; i++) {
        surfaceLightPool[i].visible = onSurfaceLayer && i < activeProfile.maxPointLights;
        if (!onSurfaceLayer || i >= activeProfile.maxPointLights) {
          surfaceLightPool[i].intensity = 0;
        }
      }

      if (layer === 'underground') {
        scene.background = sewerBgColor.clone();
        scene.fog = sewerFog;
        scene.environmentIntensity = 0.58;
        world.skyDome.visible = false;
        sunLight.color.setHex(0xf1f5f9);
        sunLight.intensity = 0.35;
        hemiLight.color.setHex(0xe2ece7);
        hemiLight.groundColor.setHex(0x526059);
        hemiLight.intensity = 1.15;
        rimLight.intensity = 0.35;
        renderer.toneMappingExposure = 1.18;
        rainSystem.mesh.visible = false;
      } else if (layer === 'van_interior') {
        scene.background = vanBgColor.clone();
        scene.fog = null;
        scene.environmentIntensity = 0.45;
        world.skyDome.visible = false;
        sunLight.color.setHex(0xf8fafc);
        sunLight.intensity = 0.15;
        hemiLight.color.setHex(0xe2e8f0);
        hemiLight.groundColor.setHex(0x334155);
        hemiLight.intensity = 0.72;
        rimLight.intensity = 0.15;
        renderer.toneMappingExposure = 1.12;
        rainSystem.mesh.visible = false;
      } else if (layer === 'building_interior') {
        scene.background = new THREE.Color(0x1e2430);
        scene.fog = null;
        scene.environmentIntensity = 0.45;
        world.skyDome.visible = false;
        sunLight.color.setHex(0xfef9c3);
        sunLight.intensity = 0.22;
        hemiLight.color.setHex(0xf8fafc);
        hemiLight.groundColor.setHex(0x475569);
        hemiLight.intensity = 0.78;
        rimLight.intensity = 0.16;
        renderer.toneMappingExposure = 1.06;
        rainSystem.mesh.visible = false;
      } else {
        world.skyDome.visible = true;
        const lighting = getLightingForClock(worldClock, lightningTimer);
        applySurfaceWeatherVisuals(lighting, worldClock.wetness, lighting.streetLampsOn);
      }
    };

    const respawnKilledNpcsAtNight = () => {
      let respawned = 0;
      for (const ped of world.pedestrians) {
        if (
          !shouldNpcRespawnOnNightfall({
            state: ped.state,
            isShopWorker: ped.isShopWorker,
            isEjectedDriver: ped.isEjectedDriver,
          })
        ) {
          continue;
        }
        const homeDoor = ped.schedule?.home;
        const fallbackWp = ped.waypoints[0] ?? { x: ped.x, y: ped.z };
        const rx = homeDoor ? homeDoor.doorX : fallbackWp.x;
        const rz = homeDoor ? homeDoor.doorZ : fallbackWp.y;
        Object.assign(ped, createRagdollState(rx, rz, 0));
        ped.currentIdx = ped.waypoints.length > 0 ? 1 % ped.waypoints.length : 0;
        ped.hits = 0;
        ped.state = 'walking';
        ped.respawnTimer = 0;
        ped.fleeTimer = 0;
        ped.hostileToPlayer = false;
        ped.meleeCooldown = 0;
        ped.punchAnimTimer = 0;
        ped.surrendering = false;
        ped.surrenderTimer = 0;
        ped.callingPolice = false;
        ped.policeCallTimer = 0;
        ped.organs = generateNpcOrgans(ped.wealthClass);
        ped.severedLimbs = createInitialSeveredLimbs();
        syncCharacterDismemberment(ped.rig, ped.severedLimbs, true);
        ped.rig.root.rotation.set(0, 0, 0);
        ped.rig.root.position.set(rx, world.groundHeightAt(rx, rz, false), rz);
        ped.rig.root.visible = !isNighttimeForRespawn(worldClock.timeMinutes) || !homeDoor;
        applyRagdollPose(ped.rig, ped.limbs);
        respawned++;
      }
      if (respawned > 0) {
        showToast(
          respawned === 1
            ? 'Nacht bricht an — 1 Bewohner ist zurückgekehrt'
            : `Nacht bricht an — ${respawned} Bewohner sind zurückgekehrt`,
        );
      }
    };

    const setVanHeadlights = (active: boolean) => {
      for (const hl of world.playerVan.headlights) {
        const mat = hl.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = active ? 2.6 : 0.25;
      }
    };

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      const kb = settingsRef.current.keyBindings;
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', kb.jump].includes(e.code) ||
        (!pausedRef.current && e.code === 'Enter')
      ) {
        e.preventDefault();
      }
      if (e.repeat || pausedRef.current) return;
      keys[e.code] = true;
      if (e.code === kb.jump) inputRef.current.jumpPressed = true;
      if (e.code === kb.interact) inputRef.current.interactPressed = true;
      if (e.code === kb.punch) inputRef.current.punchPressed = true;
      if (e.code === kb.crouch) inputRef.current.crouch = !inputRef.current.crouch;
      if (e.code === kb.aim) {
        if (
          canAimWeapon(
            progressRef.current.equippedWeapon,
            inVehicle,
            inVanInterior,
            Boolean(carriedPed),
          )
        ) {
          inputRef.current.aimActive = !inputRef.current.aimActive;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    const onWindowBlur = () => {
      Object.keys(keys).forEach((k) => {
        keys[k] = false;
      });
      inputRef.current.moveX = 0;
      inputRef.current.moveY = 0;
      inputRef.current.sprint = false;
      inputRef.current.brake = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    let isDragging = false;
    let downX = 0;
    let downY = 0;
    let lastMouseX = 0;
    let lastMouseY = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      downX = e.clientX;
      downY = e.clientY;
      if (e.pointerType === 'mouse' && e.button === 2 && !pausedRef.current) {
        if (
          canAimWeapon(
            progressRef.current.equippedWeapon,
            inVehicle,
            inVanInterior,
            Boolean(carriedPed),
          )
        ) {
          inputRef.current.aimActive = !inputRef.current.aimActive;
        }
        return;
      }
      if (e.pointerType === 'mouse' && e.button === 0) {
        isDragging = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (isDragging && e.pointerType === 'mouse') {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        const sens = settingsRef.current.cameraSensitivity;
        const ySign = settingsRef.current.invertY ? -1 : 1;
        camYaw -= dx * 0.0055 * sens;
        const minPitch =
          inVanInterior || inBuildingInterior ? -0.75 : inputRef.current.aimActive ? -0.35 : 0.08;
        const maxPitch =
          inVanInterior || inBuildingInterior ? 0.9 : inputRef.current.aimActive ? 0.72 : 1.15;
        camPitch = THREE.MathUtils.clamp(
          camPitch + dy * 0.0045 * sens * ySign,
          minPitch,
          maxPitch,
        );
        manualLookGrace = 0.45;
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      const dragDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      isDragging = false;
      // Direct click/tap on Crafting-Table, Fleischerhaken or Operationsliege inside First-Person Van
      if (inVanInterior && !pausedRef.current && dragDist < 8) {
        const rect = renderer.domElement.getBoundingClientRect();
        _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_ndc, camera);
        const hits = _raycaster.intersectObjects(world.vanInteriorGroup.children, true);
        if (hits.some((h) => h.object.userData.isCraftingTable)) {
          onOpenCraftingTableRef.current();
          return;
        }
        if (hits.some((h) => h.object.userData.isMeatHook)) {
          if (hookedNpcsRef.current.length > 0) {
            onOpenHooksModalRef.current();
          } else {
            showToast('Alle 5 Fleischerhaken sind leer — lade weitere NPCs in den Van');
          }
          return;
        }
        const hitTable = hits.some((h) => h.object.userData.isTableNpc);
        if (hitTable) {
          if (hasTableNpcRef.current) {
            onOpenTableInventoryRef.current();
          } else if (hookedNpcsRef.current.length > 0) {
            onOpenHooksModalRef.current();
          } else {
            showToast('Die Operationsliege ist leer — bringe einen bewusstlosen NPC herein');
          }
        }
      } else if (
        !inVanInterior &&
        !inBuildingInterior &&
        !inVehicle &&
        !pausedRef.current &&
        e.pointerType === 'mouse' &&
        e.button === 0 &&
        dragDist < 6 &&
        inputRef.current.aimActive &&
        canAimWeapon(
          progressRef.current.equippedWeapon,
          inVehicle,
          inVanInterior || inBuildingInterior,
          Boolean(carriedPed),
        )
      ) {
        inputRef.current.punchPressed = true;
      }
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (inVanInterior || inBuildingInterior) return;
      camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.004, 3.8, 12.0);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const collidesAt = (nx: number, nz: number, py: number, ignoreVan = false): boolean => {
      if (inBuildingInterior) {
        const r = 0.34;
        const activeColliders = filterInteriorCollidersAtY(
          world.buildingInteriors.getActiveColliders(),
          py,
        );
        for (let i = 0; i < activeColliders.length; i++) {
          if (colliderContains(activeColliders[i], nx, nz, r)) {
            return true;
          }
        }
        return false;
      }
      if (inVanInterior) {
        const r = 0.28;
        for (let i = 0; i < world.vanInteriorColliders.length; i++) {
          const c = world.vanInteriorColliders[i];
          if (colliderContains(c, nx, nz, r)) {
            return true;
          }
        }
        return false;
      }

      if (!isUnderground && (nx < -262 || nx > 262 || nz < -262 || nz > 262)) return true;
      if (!isUnderground && world.groundHeightAt(nx, nz, false) < -0.58) return true;
      const r = 0.42;
      const list = isUnderground ? world.undergroundColliders : world.surfaceColliders;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (!isUnderground && py >= c.maxY - 0.1) continue;
        if (colliderContains(c, nx, nz, r)) {
          return true;
        }
      }
      if (!isUnderground) {
        if (world.treeHash.collides(nx, nz, r)) {
          return true;
        }
        for (const car of world.trafficCars) {
          if (car.isPlayerControlled) continue;
          if (colliderContains(carCollider(car.x, car.z, car.yaw), nx, nz, r)) {
            return true;
          }
        }
        for (const pc of world.parkedCars) {
          if (pc.isPlayerControlled) continue;
          if (colliderContains(carCollider(pc.x, pc.z, pc.yaw), nx, nz, r)) {
            return true;
          }
        }
      }
      if (!ignoreVan && vanUnderground === isUnderground) {
        const v = world.playerVan;
        const dx = nx - v.x;
        const dz = nz - v.z;
        const cosY = Math.cos(-v.yaw);
        const sinY = Math.sin(-v.yaw);
        const lx = dx * cosY - dz * sinY;
        const lz = dx * sinY + dz * cosY;
        if (Math.abs(lx) < 1.38 && Math.abs(lz) < 2.68) {
          return true;
        }
      }
      return false;
    };

    const findSafeVanExitPos = (
      prefer: 'cab' | 'rear',
      underground: boolean,
    ): [number, number] => {
      const v = world.playerVan;
      const sideX = Math.cos(v.yaw);
      const sideZ = -Math.sin(v.yaw);
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const baseY = world.groundHeightAt(v.x, v.z, underground);

      const orderedOffsets: [number, number][] =
        prefer === 'rear'
          ? [
              [-fwdX * 3.25, -fwdZ * 3.25],
              [-fwdX * 3.55 - sideX * 1.05, -fwdZ * 3.55 - sideZ * 1.05],
              [-fwdX * 3.55 + sideX * 1.05, -fwdZ * 3.55 + sideZ * 1.05],
              [-sideX * 2.35, -sideZ * 2.35],
              [sideX * 2.35, sideZ * 2.35],
              [-sideX * 2.6 - fwdX * 1.2, -sideZ * 2.6 - fwdZ * 1.2],
              [sideX * 2.6 - fwdX * 1.2, sideZ * 2.6 - fwdZ * 1.2],
              [fwdX * 3.45, fwdZ * 3.45],
            ]
          : [
              [-sideX * 2.35, -sideZ * 2.35],
              [sideX * 2.35, sideZ * 2.35],
              [-sideX * 2.5 + fwdX * 1.0, -sideZ * 2.5 + fwdZ * 1.0],
              [sideX * 2.5 + fwdX * 1.0, sideZ * 2.5 + fwdZ * 1.0],
              [-fwdX * 3.3, -fwdZ * 3.3],
              [fwdX * 3.45, fwdZ * 3.45],
            ];

      const isClear = (cx: number, cz: number, enforceHeight: boolean): boolean => {
        const gy = world.groundHeightAt(cx, cz, underground);
        if (enforceHeight && Math.abs(gy - baseY) > 2.2) return false;
        return !collidesAt(cx, cz, gy, false);
      };

      for (const [ox, oz] of orderedOffsets) {
        const cx = v.x + ox;
        const cz = v.z + oz;
        if (isClear(cx, cz, true)) return [cx, cz];
      }

      const baseAngle = v.yaw + (prefer === 'rear' ? Math.PI : -Math.PI * 0.5);
      for (const enforceHeight of [true, false]) {
        for (const dist of [2.5, 3.1, 3.8, 4.6, 5.4]) {
          for (let step = 0; step < 16; step++) {
            const ang = baseAngle + (step * Math.PI * 2) / 16;
            const cx = v.x + Math.sin(ang) * dist;
            const cz = v.z + Math.cos(ang) * dist;
            if (isClear(cx, cz, enforceHeight)) return [cx, cz];
          }
        }
      }
      return [v.x + orderedOffsets[0][0], v.z + orderedOffsets[0][1]];
    };

    const vanCollidesAt = (
      vx: number,
      vz: number,
      vyaw: number,
      underground = isUnderground,
    ): boolean => {
      if (!underground && (vx < -260 || vx > 260 || vz < -260 || vz > 260)) return true;
      const sinY = Math.sin(vyaw);
      const cosY = Math.cos(vyaw);
      const offsets = [-1.45, 0, 1.55];
      const r = 1.18;
      const colliderList = underground ? world.undergroundColliders : world.surfaceColliders;
      for (const off of offsets) {
        const cx = vx + sinY * off;
        const cz = vz + cosY * off;
        if (!underground && world.groundHeightAt(cx, cz, false) < -0.58) {
          return true;
        }
        for (let i = 0; i < colliderList.length; i++) {
          const c = colliderList[i];
          if (colliderContains(c, cx, cz, r)) {
            return true;
          }
        }
        if (!underground) {
          if (world.treeHash.collides(cx, cz, r)) {
            return true;
          }
          for (const car of world.trafficCars) {
            if (car.isPlayerControlled) continue;
            if (colliderContains(carCollider(car.x, car.z, car.yaw), cx, cz, r)) {
              return true;
            }
          }
          for (const pc of world.parkedCars) {
            if (pc.isPlayerControlled) continue;
            if (colliderContains(carCollider(pc.x, pc.z, pc.yaw), cx, cz, r)) {
              return true;
            }
          }
        }
      }
      return false;
    };

    const carStaticCollidesAt = (
      cx: number,
      cz: number,
      ignoreCar?: WorldTrafficCar | WorldParkedCar | null,
    ): boolean => {
      if (cx < -260 || cx > 260 || cz < -260 || cz > 260) return true;
      if (world.groundHeightAt(cx, cz, false) < -0.58) return true;
      const r = 1.2;
      for (let i = 0; i < world.surfaceColliders.length; i++) {
        const c = world.surfaceColliders[i];
        if (c.maxY < 0.7) continue;
        if (colliderContains(c, cx, cz, r)) {
          return true;
        }
      }
      if (world.treeHash.collides(cx, cz, r)) {
        return true;
      }
      for (const car of world.trafficCars) {
        if (car === ignoreCar) continue;
        if (colliderContains(carCollider(car.x, car.z, car.yaw), cx, cz, r)) {
          return true;
        }
      }
      for (const pc of world.parkedCars) {
        if (pc === ignoreCar) continue;
        if (colliderContains(carCollider(pc.x, pc.z, pc.yaw), cx, cz, r)) {
          return true;
        }
      }
      if (ignoreCar && !vanUnderground) {
        const v = world.playerVan;
        const dx = cx - v.x;
        const dz = cz - v.z;
        const cosY = Math.cos(-v.yaw);
        const sinY = Math.sin(-v.yaw);
        const lx = dx * cosY - dz * sinY;
        const lz = dx * sinY + dz * cosY;
        if (Math.abs(lx) < 1.38 + r * 0.7 && Math.abs(lz) < 2.68 + r * 0.7) {
          return true;
        }
      }
      return false;
    };

    const stolenCarCollidesAt = (
      cx: number,
      cz: number,
      cyaw: number,
      self: WorldTrafficCar | WorldParkedCar,
    ): boolean => {
      const sinY = Math.sin(cyaw);
      const cosY = Math.cos(cyaw);
      for (const off of [-1.25, 0, 1.3]) {
        if (carStaticCollidesAt(cx + sinY * off, cz + cosY * off, self)) {
          return true;
        }
      }
      return false;
    };

    const attachHeadlightTo = (target: THREE.Group, zOffset: number) => {
      target.add(drivingHeadlight, drivingHeadlight.target);
      drivingHeadlight.position.set(0, 0.95, zOffset);
      drivingHeadlight.target.position.set(0, -0.2, 15.0);
    };

    const findSafeCarExitPos = (
      car: WorldTrafficCar | WorldParkedCar,
    ): [number, number] => {
      const dSpot = computeDriverDoorSpot(car.x, car.z, car.yaw, 1.72);
      const dY = world.groundHeightAt(dSpot.x, dSpot.z, false);
      if (!collidesAt(dSpot.x, dSpot.z, dY, false)) return [dSpot.x, dSpot.z];
      const pSpot = computePassengerDoorSpot(car.x, car.z, car.yaw, 1.72);
      const pY = world.groundHeightAt(pSpot.x, pSpot.z, false);
      if (!collidesAt(pSpot.x, pSpot.z, pY, false)) return [pSpot.x, pSpot.z];
      for (const dist of [2.4, 3.2, 4.0]) {
        for (let step = 0; step < 12; step++) {
          const ang = car.yaw - Math.PI * 0.5 + (step * Math.PI * 2) / 12;
          const cx = car.x + Math.sin(ang) * dist;
          const cz = car.z + Math.cos(ang) * dist;
          if (!collidesAt(cx, cz, world.groundHeightAt(cx, cz, false), false)) return [cx, cz];
        }
      }
      return [dSpot.x, dSpot.z];
    };

    let ejectPoolCursor = 0;
    const spawnEjectedDriver = (car: WorldTrafficCar) => {
      const pool = world.ejectedDriverPool;
      if (!pool || pool.length === 0) return;
      const driver = pool[ejectPoolCursor % pool.length];
      ejectPoolCursor++;
      const door = computeDriverDoorSpot(car.x, car.z, car.yaw, 1.55);
      const dY = world.groundHeightAt(door.x, door.z, false);
      Object.assign(driver, createRagdollState(door.x, door.z, car.yaw + Math.PI * 0.5));
      driver.y = dY + 0.3;
      driver.name = car.driverName || driver.name;
      driver.wealthClass = car.driverWealth;
      driver.organs = generateNpcOrgans(car.driverWealth);
      driver.severedLimbs = createInitialSeveredLimbs();
      driver.hits = 0;
      driver.state = 'ragdoll_recover';
      driver.staysDown = false;
      driver.fleeTimer = 14.0;
      driver.respawnTimer = 0;
      syncCharacterDismemberment(driver.rig, driver.severedLimbs, true);
      driver.rig.root.visible = true;
      driver.rig.root.position.set(driver.x, driver.y, driver.z);
      launchRagdoll(
        driver,
        door.ejectDirX * 5.2,
        door.ejectDirZ * 5.2,
        2.9,
        1.1,
        false,
        1.05,
        Math.random(),
      );
      showToast(
        car.isPolice
          ? `${car.driverName}: Hey! Stehen bleiben! Polizei!`
          : `${car.driverName}: Hey! Mein Auto! Hilfe!`,
      );
    };

    const npcCollidesAt = (nx: number, nz: number, ignoreVehicles = false): boolean => {
      if (nx < -260 || nx > 260 || nz < -260 || nz > 260) return true;
      if (!ignoreVehicles && world.groundHeightAt(nx, nz, false) < -0.55) {
        return true;
      }
      const r = 0.45;
      for (let i = 0; i < world.surfaceColliders.length; i++) {
        const c = world.surfaceColliders[i];
        if (c.maxY < 0.8) continue;
        if (colliderContains(c, nx, nz, r)) {
          return true;
        }
      }
      if (world.treeHash.collides(nx, nz, r)) {
        return true;
      }
      if (!ignoreVehicles) {
        for (const car of world.trafficCars) {
          if (car.isPlayerControlled) continue;
          if (colliderContains(carCollider(car.x, car.z, car.yaw), nx, nz, r)) {
            return true;
          }
        }
        for (const pc of world.parkedCars) {
          if (pc.isPlayerControlled) continue;
          if (colliderContains(carCollider(pc.x, pc.z, pc.yaw), nx, nz, r)) {
            return true;
          }
        }
        if (!vanUnderground) {
          const v = world.playerVan;
          const dx = nx - v.x;
          const dz = nz - v.z;
          const cosY = Math.cos(-v.yaw);
          const sinY = Math.sin(-v.yaw);
          const lx = dx * cosY - dz * sinY;
          const lz = dx * sinY + dz * cosY;
          if (Math.abs(lx) < 1.38 && Math.abs(lz) < 2.68) {
            return true;
          }
        }
      }
      return false;
    };

    const moveNpcSafely = (
      npc: { x: number; z: number; yaw: number; speed: number },
      nx: number,
      nz: number,
      dt: number,
    ): number => {
      const step = npc.speed * dt;
      const candX = npc.x + nx * step;
      const candZ = npc.z + nz * step;
      if (!npcCollidesAt(candX, candZ)) {
        npc.x = candX;
        npc.z = candZ;
        npc.yaw = dampAngle(npc.yaw, Math.atan2(nx, nz), 8, dt);
        return npc.speed;
      }
      const tries: [number, number][] = [
        [nx, 0],
        [0, nz],
        [-nz, nx],
        [nz, -nx],
      ];
      for (const [tx, tz] of tries) {
        const len = Math.hypot(tx, tz);
        if (len < 0.05) continue;
        const sx = tx / len;
        const sz = tz / len;
        const nextX = npc.x + sx * step * 0.85;
        const nextZ = npc.z + sz * step * 0.85;
        if (!npcCollidesAt(nextX, nextZ)) {
          npc.x = nextX;
          npc.z = nextZ;
          npc.yaw = dampAngle(npc.yaw, Math.atan2(sx, sz), 8, dt);
          return npc.speed * 0.85;
        }
      }
      return 0;
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.06);
      const elapsed = clock.elapsedTime;

      const curSettings = settingsRef.current;
      if (curSettings.graphicsQuality !== activeProfile.choice) {
        activeProfile = resolveGraphicsProfile(
          curSettings.graphicsQuality,
          getDeviceEnv(),
          isSoftwareGl,
          window.devicePixelRatio,
        );
        renderer.setPixelRatio(activeProfile.pixelRatio);
        renderer.shadowMap.enabled = activeProfile.shadowsEnabled;
        renderer.shadowMap.type =
          activeProfile.shadowType === 'pcfsoft' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
        sunLight.castShadow = activeProfile.shadowsEnabled;
        if (sunLight.shadow.mapSize.width !== activeProfile.shadowMapSize) {
          sunLight.shadow.mapSize.set(activeProfile.shadowMapSize, activeProfile.shadowMapSize);
          sunLight.shadow.map?.dispose();
          sunLight.shadow.map = null;
        }
        const sd = activeProfile.shadowDistance;
        sunLight.shadow.camera.left = -sd;
        sunLight.shadow.camera.right = sd;
        sunLight.shadow.camera.top = sd;
        sunLight.shadow.camera.bottom = -sd;
        sunLight.shadow.camera.updateProjectionMatrix();
        rainSystem.setParticleBudget(activeProfile.rainParticles);
        lastPoolLimit = -1;
      }

      if (titleModeRef.current) {
        if (!wasTitleMode) {
          wasTitleMode = true;
          soundEngine.updateVehicleAudio(false, 0, 0, false);
          soundEngine.updateAmbientAudio(false, false, false);
          soundEngine.updateWeatherAudio(false, 0, false, true);
          scene.background = nightSkyColor.clone();
          scene.fog = nightFog;
          scene.environmentIntensity = 0.38;
          world.skyDome.visible = true;
          world.skyDomeMat.color.setHex(0x1f3454);
          sunLight.color.setHex(0xa8cbff);
          sunLight.intensity = 0.78;
          sunLight.position.set(-40, 55, -60);
          sunLight.target.position.set(2, 0, -24);
          sunLight.target.updateMatrixWorld();
          hemiLight.color.setHex(0x5274a3);
          hemiLight.groundColor.setHex(0x202b38);
          hemiLight.intensity = 0.64;
          rimLight.intensity = 0.68;
          renderer.toneMappingExposure = 1.08;
          world.lampBulbMat.emissiveIntensity = 1.85;
          world.windowGlassMat.emissiveIntensity = 0.14;
          world.warmWindowMat.emissiveIntensity = 0.72;
          world.asphaltMat.roughness = 0.88;
          world.asphaltMat.metalness = 0.02;
          world.asphaltMat.color.setRGB(1, 1, 1);
          if (world.puddleInst) world.puddleInst.visible = false;
          rainSystem.mesh.visible = false;
          drivingHeadlight.visible = false;
          drivingHeadlight.intensity = 0;
          muzzleLight.visible = false;
          muzzleLight.intensity = 0;
          titleNightGroup.visible = true;
          agent47.root.visible = false;
          for (let i = 0; i < surfaceLightPool.length; i++) {
            surfaceLightPool[i].visible = false;
            surfaceLightPool[i].intensity = 0;
          }

          world.playerVan.x = -1.2;
          world.playerVan.z = -26.8;
          world.playerVan.yaw = -Math.PI * 0.72;
          world.playerVan.mesh.position.set(-1.2, 0, -26.8);
          world.playerVan.mesh.rotation.y = -Math.PI * 0.72;
          setVanHeadlights(true);
        }

        const sway = Math.sin(elapsed * 0.22) * 1.15;
        camera.position.set(-8.5 + sway, 2.1 + Math.sin(elapsed * 0.3) * 0.1, -34.6);
        camera.lookAt(3.4, 1.25, -23.8);
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
        return;
      } else if (wasTitleMode) {
        wasTitleMode = false;
        titleNightGroup.visible = false;
        const spawnY = world.groundHeightAt(-124, 72, false);
        world.playerVan.x = -124;
        world.playerVan.z = 72;
        world.playerVan.yaw = Math.PI * 0.45;
        world.playerVan.speed = 0;
        world.playerVan.steerAngle = 0;
        world.playerVan.mesh.position.set(-124, spawnY, 72);
        world.playerVan.mesh.rotation.y = Math.PI * 0.45;
        vanPhys.chassisY = spawnY;
        setVanHeadlights(false);
        setEnvironmentLayer('surface');
        drivingHeadlight.intensity = 0;
        muzzleLight.intensity = 0;
        agent47.root.visible = true;
        cameraSnapped = false;
        lastPoolLimit = -1;
      }

      // Helper to remove all extra spawned police units & cars
      const cleanupExtraPolice = () => {
        for (const ep of extraPatrols) {
          world.removeExtraPoliceOfficer(ep);
        }
        extraPatrols.length = 0;
        for (const ec of extraPoliceCars) {
          world.removeExtraPoliceCar(ec);
        }
        extraPoliceCars.length = 0;
      };

      const isPatrolNpc = (npc: WorldPedestrian | WorldPatrol): npc is WorldPatrol =>
        world.patrols.includes(npc as WorldPatrol);

      const triggerArrest = () => {
        if (endScreenActive) return;
        endScreenActive = true;
        const curProg = progressRef.current;
        const penalty = computeArrestPenalty(
          policeState.wantedLevel,
          curProg.organs.length,
          curProg.cash,
        );
        const updatedProg: SavedProgress = {
          ...curProg,
          cash: penalty.remainingCash,
          organs: [],
        };
        progressRef.current = updatedProg;
        onProgressRef.current(updatedProg);
        soundEngine.updatePoliceSirens(false, 0, true, true);
        soundEngine.updateVehicleAudio(false, 0, 0, true);
        copTracerLine.visible = false;
        onArrestedRef.current?.(penalty);
        clockHudDirty = true;
      };

      const triggerDeath = () => {
        if (endScreenActive) return;
        endScreenActive = true;
        playerHealth = 0;
        const curProg = progressRef.current;
        const penalty = computeDeathPenalty(curProg.organs.length, curProg.cash);
        const updatedProg: SavedProgress = {
          ...curProg,
          cash: 0,
          organs: [],
        };
        progressRef.current = updatedProg;
        onProgressRef.current(updatedProg);
        soundEngine.updatePoliceSirens(false, 0, true, true);
        soundEngine.updateVehicleAudio(false, 0, 0, true);
        copTracerLine.visible = false;
        onDiedRef.current?.(penalty);
        clockHudDirty = true;
      };

      const applyPoliceBulletDamage = (
        shooterX: number,
        shooterY: number,
        shooterZ: number,
        isHeadshot: boolean,
        shooterDist: number,
      ) => {
        if (
          endScreenActive ||
          isUnderground ||
          inVanInterior ||
          inBuildingInterior ||
          isInsideWaldstueckSafeZone(playerX, playerZ)
        ) {
          return;
        }

        const isHit = consumePoliceShotHit(policeState);
        const targetY = playerY + (inVehicle ? 1.32 : isHeadshot ? 1.62 : 1.08);
        let endX = playerX;
        let endY = targetY;
        let endZ = playerZ;
        if (!isHit) {
          // Draw tracer visibly off-target when shot misses a moving player
          const dx = playerX - shooterX;
          const dz = playerZ - shooterZ;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          const perpX = -dz / len;
          const perpZ = dx / len;
          const side = Math.random() < 0.5 ? -1 : 1;
          const missOffset = 1.2 + Math.random() * 0.55;
          endX += perpX * side * missOffset;
          endZ += perpZ * side * missOffset;
          endY += (Math.random() - 0.5) * 0.5;
        }

        // Draw red enemy bullet tracer
        copTracerPositions[0] = shooterX;
        copTracerPositions[1] = shooterY;
        copTracerPositions[2] = shooterZ;
        copTracerPositions[3] = endX;
        copTracerPositions[4] = endY;
        copTracerPositions[5] = endZ;
        copTracerGeo.attributes.position.needsUpdate = true;
        copTracerLine.visible = true;
        copTracerTimer = 0.18;

        soundEngine.playPistolShot({ x: shooterX, y: shooterY, z: shooterZ }, 'street');
        if (!isHit) {
          if (shooterDist < 40) {
            showToast('Schuss verfehlt!');
          }
          return;
        }

        const dmg = isHeadshot ? POLICE_SHOT_DAMAGE_HEAD : POLICE_SHOT_DAMAGE_BODY;
        playerHealth = Math.max(0, playerHealth - dmg);
        damageFlash = isHeadshot ? 0.95 : 0.68;
        camShake = Math.max(camShake, isHeadshot ? 0.28 : 0.16);

        soundEngine.playBulletFleshImpact(
          isHeadshot,
          { x: playerX, y: playerY + 1.1, z: playerZ },
          'street',
        );
        if (shooterDist < 40) {
          showToast(
            isHeadshot
              ? `Kopfschuss! -${dmg} HP (${playerHealth}/${PLAYER_MAX_HEALTH})`
              : `Getroffen! -${dmg} HP (${playerHealth}/${PLAYER_MAX_HEALTH})`,
          );
        }
        clockHudDirty = true;
        if (playerHealth <= 0) {
          triggerDeath();
        }
      };

      const hasLineOfSightToPoint = (
        fromX: number,
        fromY: number,
        fromZ: number,
        toX: number,
        toY: number,
        toZ: number,
        maxDist: number,
      ): boolean => {
        const dx = toX - fromX;
        const dy = toY - fromY;
        const dz = toZ - fromZ;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > maxDist || dist < 0.05) return dist <= maxDist;
        const hit = raycastSurfaceColliders(
          { x: fromX, y: fromY, z: fromZ },
          { x: dx / dist, y: dy / dist, z: dz / dist },
          dist,
          world.surfaceColliders,
          0.6,
          0.2,
        );
        return !hit || hit.distance >= dist - 0.65;
      };
      const hasLineOfSightToPlayer = (fromX: number, fromY: number, fromZ: number, maxDist: number): boolean => {
        return hasLineOfSightToPoint(
          fromX,
          fromY,
          fromZ,
          playerX,
          playerY + (inVehicle ? 1.25 : 1.15),
          playerZ,
          maxDist,
        );
      };
      const isOfficerWitnessingPoint = (tx: number, ty: number, tz: number): boolean => {
        if (isUnderground || inVanInterior || inBuildingInterior || endScreenActive) return false;
        if (isInsideWaldstueckSafeZone(playerX, playerZ)) return false;
        for (const cop of world.patrols) {
          if (cop.despawned || cop.state !== 'walking') continue;
          if (!isPointInPoliceSightCone(cop.x, cop.z, cop.yaw, tx, tz, POLICE_SIGHT_RANGE)) {
            continue;
          }
          if (hasLineOfSightToPoint(cop.x, cop.y + 1.5, cop.z, tx, ty, tz, POLICE_SIGHT_RANGE)) {
            return true;
          }
        }
        return false;
      };
      const isOfficerWitnessingPlayer = (): boolean => {
        return isOfficerWitnessingPoint(
          playerX,
          playerY + (inVehicle ? 1.25 : 1.15),
          playerZ,
        );
      };
      const isOfficerHearingGunshot = (hasSuppressor: boolean): boolean => {
        if (hasSuppressor) return false;
        if (isUnderground || inVanInterior || inBuildingInterior || endScreenActive) return false;
        if (isInsideWaldstueckSafeZone(playerX, playerZ)) return false;
        for (const cop of world.patrols) {
          if (cop.despawned || cop.state !== 'walking') continue;
          if (
            canOfficerHearGunshot(
              cop.x,
              cop.z,
              playerX,
              playerZ,
              false,
              POLICE_GUNSHOT_HEARING_RANGE,
            )
          ) {
            return true;
          }
        }
        return false;
      };

      // Handle Respawn from Arrested / Dead screen
      if (pendingRespawnRef.current) {
        const req = pendingRespawnRef.current;
        pendingRespawnRef.current = null;
        const loc = req.kind === 'arrested' ? POLICE_STATION_RESPAWN : HOSPITAL_RESPAWN;

        // Dismount vehicle / interiors cleanly
        if (activeCar) {
          activeCar.isPlayerControlled = false;
          activeCar = null;
        }
        inVehicle = false;
        inVanInterior = false;
        inBuildingInterior = false;
        activeBuilding = null;
        isUnderground = false;
        vanUnderground = false;
        carriedPed = null;
        world.surfaceGroup.visible = true;
        world.undergroundGroup.visible = false;
        world.vanInteriorGroup.visible = false;
        world.buildingInteriors.group.visible = false;

        // Place player right outside Police Station or Hospital
        playerX = loc.playerX;
        playerZ = loc.playerZ;
        playerY = world.groundHeightAt(playerX, playerZ, false);
        playerVelY = 0;
        playerYaw = loc.playerYaw;
        isGrounded = true;

        // Park Black Van right in front on the road
        world.playerVan.x = loc.vanX;
        world.playerVan.z = loc.vanZ;
        world.playerVan.yaw = loc.vanYaw;
        world.playerVan.speed = 0;
        world.playerVan.steerAngle = 0;
        const vanGroundY = world.groundHeightAt(loc.vanX, loc.vanZ, false);
        world.playerVan.mesh.visible = true;
        world.playerVan.mesh.position.set(loc.vanX, vanGroundY, loc.vanZ);
        world.playerVan.mesh.rotation.set(0, loc.vanYaw, 0);
        vanPhys.vx = 0;
        vanPhys.vz = 0;
        vanPhys.angVelY = 0;
        vanPhys.pitch = 0;
        vanPhys.pitchVel = 0;
        vanPhys.roll = 0;
        vanPhys.rollVel = 0;
        vanPhys.chassisY = vanGroundY;
        vanPhys.chassisVelY = 0;

        // Reset police, health, end screen state
        playerHealth = PLAYER_MAX_HEALTH;
        damageFlash = 0;
        for (const ped of world.pedestrians) {
          ped.hostileToPlayer = false;
          ped.meleeCooldown = 0;
          ped.punchAnimTimer = 0;
          ped.surrendering = false;
          ped.surrenderTimer = 0;
          ped.callingPolice = false;
          ped.policeCallTimer = 0;
        }
        drunkTimer = 0;
        drunkIntensity = 0;
        clearControlDelayQueue(controlDelayQueue);
        if (drunkFilterActive) {
          renderer.domElement.style.filter = '';
          renderer.domElement.style.transform = '';
          drunkFilterActive = false;
          lastDrunkBlurStr = '';
        }
        endScreenActive = false;
        policeState.wantedLevel = 0;
        policeState.attackCounter = 0;
        policeState.wantedDistrict = null;
        policeState.escapeTimer = 0;
        policeState.inEscapeZone = false;
        policeState.suspicionPercent = 0;
        policeState.arrestProgress = 0;
        policeState.shotCount = 0;
        hasSeenPlayer = false;
        cleanupExtraPolice();
        for (const p of world.patrols) {
          const wp = p.waypoints[0];
          const py = world.groundHeightAt(wp.x, wp.y, false);
          Object.assign(p, createRagdollState(wp.x, wp.y, py));
          p.currentIdx = p.waypoints.length > 1 ? 1 : 0;
          p.hits = 0;
          p.state = 'walking';
          p.respawnTimer = 0;
          p.despawned = false;
          p.chasingPlayer = false;
          p.weaponDrawn = false;
          p.arrestTimer = 0;
          if (p.pistolMesh) p.pistolMesh.visible = false;
          p.severedLimbs = createInitialSeveredLimbs();
          syncCharacterDismemberment(p.rig, p.severedLimbs, true);
          p.rig.root.visible = true;
          p.rig.root.position.set(wp.x, py, wp.y);
          p.rig.root.rotation.set(0, 0, 0);
          applyRagdollPose(p.rig, p.limbs);
        }

        agent47.root.visible = true;
        agent47.root.position.set(playerX, playerY, playerZ);
        agent47.root.rotation.y = playerYaw;
        camYaw = playerYaw;
        camPitch = 0.28;
        cameraSnapped = false;
        copTracerLine.visible = false;
        showToast(
          req.kind === 'arrested'
            ? 'Entlassen vor der Polizeistation — Dein Van steht davor.'
            : 'Respawn vor dem Krankenhaus — Dein Van steht davor.',
        );
        clockHudDirty = true;
      }

      if (copTracerTimer > 0) {
        copTracerTimer -= dt;
        if (copTracerTimer <= 0) copTracerLine.visible = false;
      }
      if (damageFlash > 0) {
        damageFlash = Math.max(0, damageFlash - dt * 1.65);
      }

      // Sync World Clock & Dynamic Weather (honors Settings overrides even while paused)
      if (pausedRef.current) {
        wasEverPaused = true;
      }
      if (curSettings.weatherMode !== prevSettingsWeatherMode) {
        prevSettingsWeatherMode = curSettings.weatherMode;
        urlWeatherLock = false;
      }
      const prevClockMinutes = worldClock.timeMinutes;
      if (pendingTimePresetRef.current !== null) {
        worldClock.timeMinutes = pendingTimePresetRef.current;
        pendingTimePresetRef.current = null;
        stepWorldClock(worldClock, 0);
        clockHudDirty = true;
      }
      worldClock.timeScale = curSettings.timeScale;
      if (!urlWeatherLock || wasEverPaused) {
        if (curSettings.weatherMode !== 'auto') {
          if (worldClock.weather !== curSettings.weatherMode) {
            worldClock.weather = curSettings.weatherMode;
            autoWeatherState.weather = curSettings.weatherMode;
            worldClock.isRaining =
              curSettings.weatherMode === 'rain' ||
              curSettings.weatherMode === 'heavy_rain' ||
              curSettings.weatherMode === 'storm';
            if (pausedRef.current) {
              worldClock.wetness = worldClock.isRaining
                ? curSettings.weatherMode === 'rain'
                  ? 0.78
                  : 1.0
                : curSettings.weatherMode === 'fog'
                  ? 0.28
                  : 0;
            }
            clockHudDirty = true;
          }
        } else if (!pausedRef.current) {
          if (stepAutoWeather(autoWeatherState, worldClock.timeOfDay, dt)) {
            worldClock.weather = autoWeatherState.weather;
          }
        }
      }
      if (!pausedRef.current) {
        const { lightningFlash, thunderTrigger } = stepWorldClock(worldClock, dt);
        if (lightningFlash) {
          lightningTimer = 0.24;
        }
        if (
          thunderTrigger &&
          !curSettings.muted &&
          !isUnderground &&
          !inVanInterior &&
          !inBuildingInterior
        ) {
          soundEngine.playThunder();
        }
      } else {
        stepWorldClock(worldClock, 0);
      }
      if (shouldTriggerNightRespawn(prevClockMinutes, worldClock.timeMinutes)) {
        respawnKilledNpcsAtNight();
      }
      if (lightningTimer > 0) {
        lightningTimer = Math.max(0, lightningTimer - dt);
      }

      const activeLighting = getLightingForClock(worldClock, lightningTimer);
      if (!isUnderground && !inVanInterior && !inBuildingInterior) {
        applySurfaceWeatherVisuals(activeLighting, worldClock.wetness, activeLighting.streetLampsOn);
        const headlightsActive =
          (inVehicle && !activeCar) ||
          activeLighting.streetLampsOn ||
          worldClock.weather === 'fog' ||
          worldClock.weather === 'storm';
        setVanHeadlights(headlightsActive);
        const vanNearPlayer =
          !vanUnderground &&
          Math.hypot(playerX - world.playerVan.x, playerZ - world.playerVan.z) < 42;
        const headlightsOn =
          inVehicle && activeCar
            ? true
            : headlightsActive && (inVehicle || (activeLighting.streetLampsOn && vanNearPlayer));
        drivingHeadlight.visible = true;
        drivingHeadlight.intensity = headlightsOn ? 36 : 0;
        muzzleLight.visible = true;
      } else {
        setVanHeadlights(false);
        drivingHeadlight.visible = false;
        drivingHeadlight.intensity = 0;
        muzzleLight.visible = false;
        muzzleLight.intensity = 0;
      }

      const rainIntensity =
        worldClock.weather === 'storm' || worldClock.weather === 'heavy_rain'
          ? 1.0
          : worldClock.weather === 'rain'
            ? 0.68
            : 0;
      soundEngine.updateWeatherAudio(
        worldClock.isRaining,
        rainIntensity > 0 ? Math.max(worldClock.wetness, rainIntensity) : 0,
        isUnderground || inVanInterior || inBuildingInterior,
        pausedRef.current,
      );

      const inp = inputRef.current;
      const kb = curSettings.keyBindings;

      // Update pooled dynamic surface lights while keeping active slot count fixed at maxPointLights
      if (isUnderground || inVanInterior || inBuildingInterior || activeProfile.maxPointLights <= 0) {
        if (lastPoolLimit !== 0) {
          for (let i = 0; i < surfaceLightPool.length; i++) {
            surfaceLightPool[i].visible = false;
            surfaceLightPool[i].intensity = 0;
          }
          lastPoolLimit = 0;
        }
      } else {
        const moveSq = (playerX - lastPoolX) * (playerX - lastPoolX) + (playerZ - lastPoolZ) * (playerZ - lastPoolZ);
        const isNightSurface = activeLighting.streetLampsOn;
        if (
          moveSq > 0.5625 ||
          lastPoolLimit !== activeProfile.maxPointLights ||
          lastPoolNight !== isNightSurface
        ) {
          lastPoolX = playerX;
          lastPoolZ = playerZ;
          lastPoolLimit = activeProfile.maxPointLights;
          lastPoolNight = isNightSurface;
          const count = selectNearestPointLightIndices(
            world.dynamicLightSources,
            playerX,
            playerZ,
            isNightSurface,
            activeProfile.maxPointLights,
            _selectedLightIndices,
            _selectedLightDists,
          );
          for (let i = 0; i < surfaceLightPool.length; i++) {
            const pl = surfaceLightPool[i];
            if (i < count) {
              const src = world.dynamicLightSources[_selectedLightIndices[i]];
              pl.color.setHex(src.color);
              pl.intensity = isNightSurface ? src.nightIntensity : src.dayIntensity;
              pl.distance = src.distance;
              pl.decay = src.decay;
              pl.position.set(src.x, src.y, src.z);
              pl.visible = true;
            } else if (i < activeProfile.maxPointLights) {
              pl.intensity = 0;
              pl.visible = true;
            } else {
              pl.intensity = 0;
              pl.visible = false;
            }
          }
        }
      }

      // Sync table NPC, 5 Fleischerhaken NPCs, Van front spikes & crafting-table props
      world.tableNpcGroup.visible = hasTableNpcRef.current;
      if (hasTableNpcRef.current) {
        applyNpcStyleToRig(world.tableNpcRig, tableNpcStyleRef.current ?? undefined);
      }
      syncCharacterDismemberment(
        world.tableNpcRig,
        tableSeveredLimbsRef.current ?? createInitialSeveredLimbs(),
        false,
      );
      const currentHooks = hookedNpcsRef.current;
      for (let hi = 0; hi < world.hookNpcSlots.length; hi++) {
        const slot = world.hookNpcSlots[hi];
        const hooked = currentHooks[hi];
        if (hooked) {
          slot.npcGroup.visible = true;
          applyNpcStyleToRig(slot.rig, hooked.style);
          syncCharacterDismemberment(slot.rig, hooked.severedLimbs, false);
          slot.hookGroup.rotation.z = Math.sin(elapsed * 1.4 + hi * 1.55) * 0.035;
        } else {
          slot.npcGroup.visible = false;
          slot.hookGroup.rotation.z = THREE.MathUtils.damp(slot.hookGroup.rotation.z, 0, 8, dt);
        }
      }
      world.playerVan.frontSpikesGroup.visible = hasActiveVanSpikes(
        progressRef.current.ownedUpgrades,
        progressRef.current.vanSpikesEquipped,
      );
      const ownedSet = progressRef.current.ownedWeapons;
      const wbHasPistol = ownedSet.includes('weapon-pistol');
      const wbHasSupp = ownedSet.includes('item-suppressor');
      const wbMounted = wbHasPistol && wbHasSupp && progressRef.current.pistolSuppressed;
      world.workbenchPistolGroup.visible = wbHasPistol;
      world.workbenchSuppressorMounted.visible = wbMounted;
      world.workbenchSuppressorLoose.visible = wbHasSupp && !wbMounted;

      const aimEligibleNow = canAimWeapon(
        progressRef.current.equippedWeapon,
        inVehicle,
        inVanInterior || inBuildingInterior,
        Boolean(carriedPed),
      );
      if (!aimEligibleNow && inp.aimActive) {
        inp.aimActive = false;
      }
      const isAiming = !pausedRef.current && aimEligibleNow && inp.aimActive;

      // Sync walk-in / drive-in cutaway roofs (gas stations + auto-shop)
      inGasStationShop = false;
      if (!isUnderground && !inVanInterior && !inBuildingInterior) {
        for (const gs of world.gasStationInteriors) {
          const checkAllowed = !inVehicle || Boolean(gs.hideInVehicle);
          const inside =
            checkAllowed &&
            playerX >= gs.minX &&
            playerX <= gs.maxX &&
            playerZ >= gs.minZ &&
            playerZ <= gs.maxZ;
          gs.roofGroup.visible = !inside;
          if (inside && !inVehicle) inGasStationShop = true;
        }
      } else {
        for (const gs of world.gasStationInteriors) {
          gs.roofGroup.visible = true;
        }
      }

      const targetCamDist = inVehicle
        ? curSettings.cameraDistance + 2.4
        : isAiming
          ? 2.45
          : inGasStationShop
            ? 3.7
            : curSettings.cameraDistance;
      camDist = THREE.MathUtils.damp(camDist, targetCamDist, isAiming ? 12 : 6, dt);

      if (!pausedRef.current) {
        drunkClockSec += dt;
      }

      if (drunkTimer > 0 && !pausedRef.current) {
        if (inp.cameraDeltaYaw !== 0 || inp.cameraDeltaPitch !== 0) {
          scheduleDelayedCameraDelta(
            controlDelayQueue,
            drunkClockSec,
            inp.cameraDeltaYaw,
            inp.cameraDeltaPitch,
            BEER_INPUT_DELAY_SEC,
          );
          inp.cameraDeltaYaw = 0;
          inp.cameraDeltaPitch = 0;
        }
        const delayedCam = consumeDueCameraDelta(controlDelayQueue, drunkClockSec);
        if (delayedCam.yaw !== 0 || delayedCam.pitch !== 0) {
          const ySign = curSettings.invertY ? -1 : 1;
          camYaw += delayedCam.yaw * curSettings.cameraSensitivity;
          const minPitch =
            inVanInterior || inBuildingInterior ? -0.75 : isAiming ? -0.38 : 0.08;
          const maxPitch =
            inVanInterior || inBuildingInterior ? 0.9 : isAiming ? 0.24 : 1.15;
          camPitch = THREE.MathUtils.clamp(
            camPitch + delayedCam.pitch * curSettings.cameraSensitivity * ySign,
            minPitch,
            maxPitch,
          );
          manualLookGrace = 0.45;
        } else if (manualLookGrace > 0) {
          manualLookGrace = Math.max(0, manualLookGrace - dt);
        }
      } else if (inp.cameraDeltaYaw !== 0 || inp.cameraDeltaPitch !== 0) {
        const ySign = curSettings.invertY ? -1 : 1;
        camYaw += inp.cameraDeltaYaw * curSettings.cameraSensitivity;
        const minPitch =
          inVanInterior || inBuildingInterior ? -0.75 : isAiming ? -0.38 : 0.08;
        const maxPitch =
          inVanInterior || inBuildingInterior ? 0.9 : isAiming ? 0.24 : 1.15;
        camPitch = THREE.MathUtils.clamp(
          camPitch + inp.cameraDeltaPitch * curSettings.cameraSensitivity * ySign,
          minPitch,
          maxPitch,
        );
        inp.cameraDeltaYaw = 0;
        inp.cameraDeltaPitch = 0;
        manualLookGrace = 0.45;
      } else if (manualLookGrace > 0) {
        manualLookGrace = Math.max(0, manualLookGrace - dt);
      }

      if (tracerTimer > 0) {
        tracerTimer = Math.max(0, tracerTimer - dt);
        if (tracerTimer <= 0) {
          tracerLine.visible = false;
        } else {
          const tProg = 1 - tracerTimer / 0.16;
          const headFrac = Math.min(1, tProg * 3.4);
          const tailFrac = Math.max(0, tProg * 2.6 - 0.75);
          tracerPositions[0] = tracerStart.x + (tracerEnd.x - tracerStart.x) * tailFrac;
          tracerPositions[1] = tracerStart.y + (tracerEnd.y - tracerStart.y) * tailFrac;
          tracerPositions[2] = tracerStart.z + (tracerEnd.z - tracerStart.z) * tailFrac;
          tracerPositions[3] = tracerStart.x + (tracerEnd.x - tracerStart.x) * headFrac;
          tracerPositions[4] = tracerStart.y + (tracerEnd.y - tracerStart.y) * headFrac;
          tracerPositions[5] = tracerStart.z + (tracerEnd.z - tracerStart.z) * headFrac;
          tracerGeo.attributes.position.needsUpdate = true;
          tracerMat.opacity = Math.max(0, (tracerTimer / 0.16) * 0.95);
        }
      }

      if (fireEffectTimer > 0) {
        fireEffectTimer = Math.max(0, fireEffectTimer - dt);
        if (fireEffectTimer <= 0) {
          muzzleFlashGroup.visible = false;
          muzzleShockRing.visible = false;
          impactSpark.visible = false;
          muzzleLight.intensity = 0;
          for (const puff of smokePuffs) puff.mesh.visible = false;
        } else {
          const tNorm = fireEffectTimer / 0.28;
          const flashAlpha = Math.max(0, (fireEffectTimer - 0.14) / 0.14);
          muzzleFlashGroup.visible = flashAlpha > 0;
          muzzleFlashMat.opacity = flashAlpha * 0.96;
          muzzleSpikeMat.opacity = flashAlpha * 0.9;
          muzzleLight.intensity = flashAlpha * (fireEffectSuppressed ? 3.5 : 14);

          const ringProgress = 1 - tNorm;
          const ringMax = fireEffectSuppressed ? 1.8 : 6.0;
          muzzleShockRing.scale.setScalar(1.1 + ringProgress * ringMax);
          muzzleShockMat.opacity = Math.max(0, tNorm * (fireEffectSuppressed ? 0.45 : 0.95));

          impactSparkMat.opacity = Math.max(0, (fireEffectTimer - 0.1) / 0.18);
          impactSpark.scale.setScalar(0.8 + ringProgress * 1.1);

          for (const puff of smokePuffs) {
            puff.mesh.position.x += puff.vx * dt;
            puff.mesh.position.y += puff.vy * dt;
            puff.mesh.position.z += puff.vz * dt;
            puff.mesh.scale.setScalar(0.9 + ringProgress * 2.1);
            puff.mat.opacity = tNorm * (fireEffectSuppressed ? 0.38 : 0.56);
          }
        }
      }

      let aimTargetInSight = false;
      let aimHeadLocked = false;
      const findAimedPed = (
        range: number,
      ): { ped: WorldPedestrian | WorldPatrol; isHeadshot: boolean } | null => {
        camera.updateMatrixWorld();
        _ndc.set(0, 0);
        _raycaster.setFromCamera(_ndc, camera);
        const solidWallHit = raycastSurfaceColliders(
          _raycaster.ray.origin,
          _raycaster.ray.direction,
          range,
          isUnderground ? world.undergroundColliders : world.surfaceColliders,
          0.4,
          0.2,
        );
        const maxSightDist = solidWallHit ? solidWallHit.distance + 0.25 : range;
        let closestPed: WorldPedestrian | WorldPatrol | null = null;
        let closestIsHeadshot = false;
        let closestCamDist = Infinity;
        const candidates: Array<WorldPedestrian | WorldPatrol> = isUnderground
          ? world.pedestrians
          : [...world.pedestrians, ...world.patrols];
        for (const ped of candidates) {
          if ('despawned' in ped && ped.despawned) continue;
          if (
            ped.state !== 'walking' &&
            ped.state !== 'getting_up' &&
            ped.state !== 'ragdoll_recover'
          ) {
            continue;
          }
          const playerDist = Math.hypot(ped.x - playerX, ped.z - playerZ);
          if (playerDist > range) continue;
          const torsoY = ped.state === 'walking' ? ped.y + 0.92 : ped.y + 0.55;
          const headY = ped.state === 'walking' ? ped.y + 1.62 : ped.y + 1.02;
          _tmpVec.set(ped.x, torsoY, ped.z);
          _tmpHeadVec.set(ped.x, headY, ped.z);
          const toPedX = _tmpVec.x - _raycaster.ray.origin.x;
          const toPedY = _tmpVec.y - _raycaster.ray.origin.y;
          const toPedZ = _tmpVec.z - _raycaster.ray.origin.z;
          const fwdDist =
            toPedX * _raycaster.ray.direction.x +
            toPedY * _raycaster.ray.direction.y +
            toPedZ * _raycaster.ray.direction.z;
          if (fwdDist <= 0.6 || fwdDist > maxSightDist) continue;
          const bodySq = _raycaster.ray.distanceSqToPoint(_tmpVec);
          const headSq = _raycaster.ray.distanceSqToPoint(_tmpHeadVec);
          const raySq = Math.min(bodySq, headSq);
          if (raySq <= 0.65 * 0.65 && fwdDist < closestCamDist) {
            closestPed = ped;
            closestIsHeadshot = headSq <= 0.45 * 0.45 && headSq <= bodySq;
            closestCamDist = fwdDist;
          }
        }
        return closestPed ? { ped: closestPed, isHeadshot: closestIsHeadshot } : null;
      };

      if (pausedRef.current || endScreenActive) {
        soundEngine.updateVehicleAudio(false, 0, 0, true);
        soundEngine.updateAmbientAudio(false, isUnderground, true);
        soundEngine.updatePoliceSirens(false, 0, true, true);
        if (!inVanInterior && !inBuildingInterior) {
          sunLight.position.set(
            playerX + activeLighting.sunPosition.x * 0.55,
            activeLighting.sunPosition.y,
            playerZ + activeLighting.sunPosition.z * 0.55,
          );
          sunLight.target.position.set(playerX, 0, playerZ);
          sunLight.target.updateMatrixWorld();
        }
        if (clockHudDirty) {
          clockHudDirty = false;
          lastHudEmit = -1;
        }
      } else {
        soundEngine.updateAmbientAudio(
          true,
          isUnderground && !inVanInterior && !inBuildingInterior,
          false,
        );
        let kbX = 0;
        let kbY = 0;
        if (keys[kb.forward] || keys['ArrowUp']) kbY += 1;
        if (keys[kb.backward] || keys['ArrowDown']) kbY -= 1;
        if (keys[kb.right] || keys['ArrowRight']) kbX += 1;
        if (keys[kb.left] || keys['ArrowLeft']) kbX -= 1;

        const rawMoveX = Math.abs(inp.moveX) > 0.05 ? inp.moveX : kbX;
        const rawMoveY = Math.abs(inp.moveY) > 0.05 ? inp.moveY : kbY;
        const rawSprint =
          inp.sprint || Boolean(keys[kb.sprint] || keys['ShiftLeft'] || keys['ShiftRight']);
        const rawBrake = inp.brake || Boolean(keys[kb.jump]);
        const rawCrouch = inp.crouch;

        const pendingCons = pendingConsumableRef.current;
        if (pendingCons) {
          pendingConsumableRef.current = null;
          let healNote = '';
          if (pendingCons.healHp && pendingCons.healHp > 0) {
            const prevHp = playerHealth;
            playerHealth = Math.min(PLAYER_MAX_HEALTH, playerHealth + pendingCons.healHp);
            const healed = Math.round(playerHealth - prevHp);
            healNote = healed > 0 ? ` · +${healed} HP` : ' · HP voll';
          }
          if (pendingCons.speedBoostSec) {
            speedBuffTimer = pendingCons.speedBoostSec;
            speedBuffMult = pendingCons.id === 'item-beer' ? 1.1 : 1.15;
            speedBuffName = pendingCons.name;
          }
          if (pendingCons.smokeSec) {
            smokeTimer = pendingCons.smokeSec;
          }
          if (pendingCons.drunkSec && pendingCons.drunkSec > 0) {
            if (drunkTimer <= 0) {
              seedControlDelayQueue(
                controlDelayQueue,
                drunkClockSec,
                {
                  moveX: rawMoveX,
                  moveY: rawMoveY,
                  sprint: rawSprint,
                  brake: rawBrake,
                  crouch: rawCrouch,
                },
                BEER_INPUT_DELAY_SEC,
              );
            }
            drunkTimer = pendingCons.drunkSec;
            drunkTotalSec = pendingCons.drunkSec;
            drunkIntensity = computeDrunkIntensity(drunkTimer, drunkTotalSec);
          }
          lastHudEmit = -1;
          showToast(
            pendingCons.drunkSec
              ? `${pendingCons.name} getrunken${healNote} · Sicht verschwommen · 0,5s Verzögerung`
              : `${pendingCons.name} konsumiert${healNote} · ${pendingCons.effectLabel}`,
          );
        }

        if (drunkTimer > 0) {
          drunkTimer = Math.max(0, drunkTimer - dt);
          if (drunkTimer <= 0) {
            drunkIntensity = 0;
            clearControlDelayQueue(controlDelayQueue);
          } else {
            drunkIntensity = computeDrunkIntensity(drunkTimer, drunkTotalSec);
          }
        } else {
          drunkIntensity = 0;
        }

        let moveX = rawMoveX;
        let moveY = rawMoveY;
        let isSprinting = rawSprint;
        let isBraking = rawBrake;
        activeCrouch = rawCrouch;
        effJumpPressed = inp.jumpPressed;
        effPunchPressed = inp.punchPressed;
        effInteractPressed = inp.interactPressed;
        inp.jumpPressed = false;
        inp.punchPressed = false;
        inp.interactPressed = false;

        if (drunkTimer > 0) {
          const delayed = stepDelayedContinuousControls(
            controlDelayQueue,
            drunkClockSec,
            {
              moveX: rawMoveX,
              moveY: rawMoveY,
              sprint: rawSprint,
              brake: rawBrake,
              crouch: rawCrouch,
            },
            BEER_INPUT_DELAY_SEC,
          );
          moveX = delayed.moveX;
          moveY = delayed.moveY;
          isSprinting = delayed.sprint;
          isBraking = delayed.brake;
          activeCrouch = delayed.crouch;
          if (effJumpPressed) scheduleDelayedAction(controlDelayQueue.jumps, drunkClockSec, BEER_INPUT_DELAY_SEC);
          if (effPunchPressed) scheduleDelayedAction(controlDelayQueue.punches, drunkClockSec, BEER_INPUT_DELAY_SEC);
          if (effInteractPressed) scheduleDelayedAction(controlDelayQueue.interacts, drunkClockSec, BEER_INPUT_DELAY_SEC);
          effJumpPressed = consumeDueAction(controlDelayQueue.jumps, drunkClockSec);
          effPunchPressed = consumeDueAction(controlDelayQueue.punches, drunkClockSec);
          effInteractPressed = consumeDueAction(controlDelayQueue.interacts, drunkClockSec);
        }

        const isCrouching = !inVehicle && !inVanInterior && !inBuildingInterior && activeCrouch;

        if (speedBuffTimer > 0) {
          speedBuffTimer = Math.max(0, speedBuffTimer - dt);
        }
        if (smokeTimer > 0) {
          smokeTimer = Math.max(0, smokeTimer - dt);
          smokeEmitTimer -= dt;
          if (smokeEmitTimer <= 0) {
            smokeEmitTimer = 0.28;
            const slot = cigSmokePuffs.find((p) => p.life <= 0) ?? cigSmokePuffs[0];
            slot.life = slot.maxLife;
            slot.mesh.position.set(
              playerX + Math.sin(playerYaw) * 0.28,
              playerY + (activeCrouch ? 1.25 : 1.62),
              playerZ + Math.cos(playerYaw) * 0.28,
            );
            slot.mesh.scale.setScalar(0.8);
            slot.mesh.visible = true;
          }
        }
        for (const p of cigSmokePuffs) {
          if (p.life > 0) {
            p.life = Math.max(0, p.life - dt);
            const prog = 1 - p.life / p.maxLife;
            p.mesh.position.y += 0.65 * dt;
            p.mesh.position.x += Math.sin(elapsed * 2 + p.life) * 0.12 * dt;
            p.mesh.scale.setScalar(0.8 + prog * 2.4);
            p.mat.opacity = Math.max(0, (1 - prog) * 0.48);
            if (p.life <= 0) p.mesh.visible = false;
          }
        }

        const upgrades = progressRef.current.ownedUpgrades;
        const speedMult =
          (upgrades.includes('item-runners') ||
          progressRef.current.ownedWeapons.includes('item-runners')
            ? 1.2
            : 1.0) * (speedBuffTimer > 0 ? speedBuffMult : 1.0);
        const hasBriefcase = upgrades.includes('item-briefcase');
        const equippedWeapon = progressRef.current.equippedWeapon;

        const van = world.playerVan;

        if (vanBumpSoundCooldown > 0) vanBumpSoundCooldown = Math.max(0, vanBumpSoundCooldown - dt);
        if (crashSoundCooldown > 0) crashSoundCooldown = Math.max(0, crashSoundCooldown - dt);
        if (bodyImpactSoundCooldown > 0) bodyImpactSoundCooldown = Math.max(0, bodyImpactSoundCooldown - dt);
        if (camShake > 0) camShake = Math.max(0, camShake - dt * 1.4);

        if (punchCooldown > 0) punchCooldown = Math.max(0, punchCooldown - dt);
        if (punchAnimTimer > 0) punchAnimTimer = Math.max(0, punchAnimTimer - dt);

        if (inVehicle && activeCar) {
          // --- DRIVING A STOLEN PARKED OR TRAFFIC CAR ---
          const { wallCrashIntensity } = stepVanDrivingPhysics(
            activeCar,
            carPhys,
            moveX,
            moveY,
            isSprinting,
            isBraking,
            dt,
            false,
            world.groundHeightAt,
            (cx, cz, cyaw) => stolenCarCollidesAt(cx, cz, cyaw, activeCar!),
          );
          if ('currentSpeed' in activeCar) {
            activeCar.currentSpeed = activeCar.speed;
          }
          activeCar.vx = carPhys.vx;
          activeCar.vz = carPhys.vz;
          activeCar.pitch = carPhys.pitch;
          activeCar.roll = carPhys.roll;
          activeCar.mesh.position.set(activeCar.x, carPhys.chassisY, activeCar.z);
          activeCar.mesh.rotation.y = activeCar.yaw;
          activeCar.bodyPivot.rotation.set(carPhys.pitch, 0, carPhys.roll);
          const carWheelSpin = (activeCar.speed / 0.37) * dt;
          for (const wm of activeCar.wheels) {
            wm.rotation.x += carWheelSpin;
          }
          if (activeCar.headLightMat) {
            activeCar.headLightMat.emissiveIntensity = 1.6;
          }
          if (activeCar.tailLightMat) {
            activeCar.tailLightMat.emissiveIntensity = isBraking || moveY < -0.1 ? 1.85 : 0.95;
          }
          if (wallCrashIntensity > 0.16 && crashSoundCooldown <= 0) {
            soundEngine.playCarCrash(
              wallCrashIntensity,
              { x: activeCar.x, y: carPhys.chassisY, z: activeCar.z },
              'street',
            );
            crashSoundCooldown = 0.24;
            camShake = Math.max(camShake, wallCrashIntensity * 0.26);
          }

          playerX = activeCar.x;
          playerY = carPhys.chassisY;
          playerZ = activeCar.z;
          playerYaw = activeCar.yaw;
          playerVelY = 0;
          isGrounded = true;
          effJumpPressed = false;
          effPunchPressed = false;

          if (curSettings.autoFollowCamera && !isDragging && manualLookGrace <= 0) {
            if (activeCar.speed > -1.0) {
              camYaw = dampAngle(camYaw, activeCar.yaw, 4.4, dt);
            }
          }
          const carLatSlip = Math.abs(
            carPhys.vx * Math.cos(activeCar.yaw) - carPhys.vz * Math.sin(activeCar.yaw),
          );
          soundEngine.updateVehicleAudio(
            true,
            Math.abs(activeCar.speed),
            moveY,
            pausedRef.current,
            carLatSlip,
            false,
            isBraking,
          );
        } else if (inVehicle) {
          // --- DRIVING THE PLAYER'S BLACK VAN (REALISTIC DRIFT, TRACTION & SUSPENSION) ---
          const { wallCrashIntensity } = stepVanDrivingPhysics(
            van,
            vanPhys,
            moveX,
            moveY,
            isSprinting,
            isBraking,
            dt,
            isUnderground,
            world.groundHeightAt,
            (vx, vz, vyaw) => vanCollidesAt(vx, vz, vyaw, isUnderground),
          );
          if (wallCrashIntensity > 0.16 && crashSoundCooldown <= 0) {
            soundEngine.playCarCrash(
              wallCrashIntensity,
              { x: van.x, y: vanPhys.chassisY, z: van.z },
              vanUnderground ? 'underground' : 'street',
            );
            crashSoundCooldown = 0.24;
            camShake = Math.max(camShake, wallCrashIntensity * 0.26);
          }

          // Check drive-in / drive-out portals at the Open Harbor Container Secret Car Elevator (z = 54)
          if (!vanUnderground && van.x >= 99.6 && van.x <= 107.8 && Math.abs(van.z - 54) <= 2.3) {
            vanUnderground = true;
            setEnvironmentLayer('underground');
            world.undergroundGroup.add(van.mesh);
            van.x = SCHWARZMARKT_VAN_SPAWN.x;
            van.z = SCHWARZMARKT_VAN_SPAWN.z;
            van.yaw = SCHWARZMARKT_VAN_SPAWN.yaw;
            van.speed = 0;
            van.steerAngle = 0;
            vanPhys.vx = 0;
            vanPhys.vz = 0;
            vanPhys.angVelY = 0;
            vanPhys.chassisY = -14;
            vanPhys.chassisVelY = 0;
            vanPhys.pitch = 0;
            vanPhys.roll = 0;
            camYaw = van.yaw;
            soundEngine.playSewerTransition();
            showToast('Geheimer Auto-Fahrstuhl aktiviert — im Schwarzmarkt-Lager unten');
          } else if (vanUnderground && van.x >= 23.6 && Math.abs(van.z - -62) <= 3.3) {
            vanUnderground = false;
            setEnvironmentLayer('surface');
            world.surfaceGroup.add(van.mesh);
            van.x = 93.5;
            van.z = 54;
            van.yaw = -Math.PI / 2;
            van.speed = 0;
            van.steerAngle = 0;
            vanPhys.vx = 0;
            vanPhys.vz = 0;
            vanPhys.angVelY = 0;
            vanPhys.chassisY = 0;
            vanPhys.chassisVelY = 0;
            vanPhys.pitch = 0;
            vanPhys.roll = 0;
            camYaw = van.yaw;
            soundEngine.playSewerTransition();
            showToast('Auto-Fahrstuhl zurück zum offenen Hafen-Container gefahren');
          }

          playerX = van.x;
          playerY = vanPhys.chassisY;
          playerZ = van.z;
          playerYaw = van.yaw;
          playerVelY = 0;
          isGrounded = true;
          effJumpPressed = false;
          effPunchPressed = false;

          if (curSettings.autoFollowCamera && !isDragging && manualLookGrace <= 0) {
            if (van.speed > -1.0) {
              camYaw = dampAngle(camYaw, van.yaw, 4.2, dt);
            }
          }
          const vanLatSlip = Math.abs(
            vanPhys.vx * Math.cos(van.yaw) - vanPhys.vz * Math.sin(van.yaw),
          );
          soundEngine.updateVehicleAudio(
            true,
            Math.abs(van.speed),
            moveY,
            pausedRef.current,
            vanLatSlip,
            isUnderground,
            isBraking,
          );
        } else if (inVanInterior) {
          // --- FIRST-PERSON MOVEMENT INSIDE VAN REAR ---
          _fwd.set(Math.sin(camYaw), 0, Math.cos(camYaw));
          _right.set(-Math.cos(camYaw), 0, Math.sin(camYaw));

          let wishX = _fwd.x * moveY + _right.x * moveX;
          let wishZ = _fwd.z * moveY + _right.z * moveX;
          const wishLen = Math.hypot(wishX, wishZ);
          if (wishLen > 1) {
            wishX /= wishLen;
            wishZ /= wishLen;
          }

          const moveSpeed = Math.min(wishLen, 1) * 2.7;
          const vx = wishLen > 0.01 ? (wishX / (wishLen || 1)) * moveSpeed : 0;
          const vz = wishLen > 0.01 ? (wishZ / (wishLen || 1)) * moveSpeed : 0;

          const nextX = playerX + vx * dt;
          if (!collidesAt(nextX, playerZ, playerY)) playerX = nextX;
          const nextZ = playerZ + vz * dt;
          if (!collidesAt(playerX, nextZ, playerY)) playerZ = nextZ;

          playerY = -32;
          playerYaw = camYaw;
          agent47.root.visible = false;
          effJumpPressed = false;
          effPunchPressed = false;
        } else if (inBuildingInterior) {
          // --- FIRST-PERSON MOVEMENT INSIDE HOUSES & PUBLIC BUILDINGS ---
          _fwd.set(Math.sin(camYaw), 0, Math.cos(camYaw));
          _right.set(-Math.cos(camYaw), 0, Math.sin(camYaw));

          let wishX = _fwd.x * moveY + _right.x * moveX;
          let wishZ = _fwd.z * moveY + _right.z * moveX;
          const wishLen = Math.hypot(wishX, wishZ);
          if (wishLen > 1) {
            wishX /= wishLen;
            wishZ /= wishLen;
          }

          const moveSpeed = Math.min(wishLen, 1) * 3.6;
          const vx = wishLen > 0.01 ? (wishX / (wishLen || 1)) * moveSpeed : 0;
          const vz = wishLen > 0.01 ? (wishZ / (wishLen || 1)) * moveSpeed : 0;

          const nextX = playerX + vx * dt;
          if (!collidesAt(nextX, playerZ, playerY)) playerX = nextX;
          const nextZ = playerZ + vz * dt;
          if (!collidesAt(playerX, nextZ, playerY)) playerZ = nextZ;

          playerY = world.buildingInteriors.getFloorHeightAt(playerX, playerZ, playerY);
          playerYaw = camYaw;
          agent47.root.visible = false;
          effJumpPressed = false;
          effPunchPressed = false;
        } else {
          // --- ON-FOOT AGENT 47 MOVEMENT ---
          _fwd.set(Math.sin(camYaw), 0, Math.cos(camYaw));
          _right.set(-Math.cos(camYaw), 0, Math.sin(camYaw));

          let wishX = _fwd.x * moveY + _right.x * moveX;
          let wishZ = _fwd.z * moveY + _right.z * moveX;
          const wishLen = Math.hypot(wishX, wishZ);
          if (wishLen > 1) {
            wishX /= wishLen;
            wishZ /= wishLen;
          }

          const baseSpeed = isCrouching ? 3.2 : isAiming ? 3.6 : isSprinting ? 9.2 : 5.6;
          const moveSpeed = Math.min(wishLen, 1) * baseSpeed * speedMult;
          const vx = wishLen > 0.01 ? (wishX / (wishLen || 1)) * moveSpeed : 0;
          const vz = wishLen > 0.01 ? (wishZ / (wishLen || 1)) * moveSpeed : 0;

          const nextX = playerX + vx * dt;
          if (!collidesAt(nextX, playerZ, playerY)) {
            playerX = nextX;
          }
          const nextZ = playerZ + vz * dt;
          if (!collidesAt(playerX, nextZ, playerY)) {
            playerZ = nextZ;
          }

          // Anti-stuck safeguard: if player ever overlaps the Van OBB, push cleanly outside
          if (vanUnderground === isUnderground) {
            const dxV = playerX - van.x;
            const dzV = playerZ - van.z;
            const cosV = Math.cos(-van.yaw);
            const sinV = Math.sin(-van.yaw);
            const lxV = dxV * cosV - dzV * sinV;
            const lzV = dxV * sinV + dzV * cosV;
            if (Math.abs(lxV) < 1.4 && Math.abs(lzV) < 2.7) {
              const pushCands: [number, number][] = [
                [lxV >= 0 ? 1.52 : -1.52, lzV],
                [lxV, lzV >= 0 ? 2.82 : -2.82],
                [lxV >= 0 ? -1.52 : 1.52, lzV],
              ];
              const fSin = Math.sin(van.yaw);
              const fCos = Math.cos(van.yaw);
              let pushed = false;
              for (const [plx, plz] of pushCands) {
                const wx = van.x + plx * fCos - plz * fSin;
                const wz = van.z + plx * fSin + plz * fCos;
                if (!collidesAt(wx, wz, world.groundHeightAt(wx, wz, isUnderground), false)) {
                  playerX = wx;
                  playerZ = wz;
                  pushed = true;
                  break;
                }
              }
              if (!pushed) {
                const [safeX, safeZ] = findSafeVanExitPos('cab', isUnderground);
                playerX = safeX;
                playerZ = safeZ;
              }
            }
          }

          // Realistic sprint shoulder-bump & knockdown momentum against walking pedestrians
          if (!isUnderground && moveSpeed > 4.4 && !carriedPed) {
            for (const ped of world.pedestrians) {
              if (ped.state !== 'walking' || ped.stumbleTimer > 0) continue;
              const bdx = ped.x - playerX;
              const bdz = ped.z - playerZ;
              const bDist = Math.hypot(bdx, bdz);
              if (bDist < 0.72) {
                const outcome = applyNpcShoulderBump(
                  ped,
                  vx * 0.75 + bdx * 2.2,
                  vz * 0.75 + bdz * 2.2,
                  moveSpeed,
                  Math.random(),
                );
                if (outcome === 'knockdown') {
                  soundEngine.playPunch(true);
                }
              }
            }
          }

          if (isAiming) {
            playerYaw = dampAngle(playerYaw, camYaw, 20, dt);
          }

          const stepSurface = inVanInterior
          ? 'metal'
          : isUnderground
            ? 'concrete'
            : getDistrictAt(playerX, playerZ, false).id === 'waldstueck'
              ? 'grass'
              : 'asphalt';

        if (moveSpeed > 0.25) {
          if (!isAiming) {
              const targetYaw = Math.atan2(vx, vz);
              playerYaw = dampAngle(playerYaw, targetYaw, 14, dt);

              if (curSettings.autoFollowCamera && !isDragging && manualLookGrace <= 0) {
                const strictlyBackward = moveY < -0.35 && Math.abs(moveX) < 0.2;
                if (!strictlyBackward) {
                  const followLambda = moveY > 0.15 ? 4.4 : 2.3;
                  camYaw = dampAngle(camYaw, playerYaw, followLambda, dt);
                }
              }
            }

            stepTimer += dt * (isSprinting ? 2.8 : isCrouching ? 1.4 : 2.0);
            if (stepTimer >= 1 && isGrounded) {
              stepTimer = 0;
              soundEngine.playFootstep(
                isSprinting && !isAiming,
                isCrouching,
                isUnderground,
                stepSurface,
                inVanInterior,
              );
            }
          }

          const groundH = world.groundHeightAt(playerX, playerZ, isUnderground);
          if (effJumpPressed && isGrounded && !isCrouching) {
            playerVelY = 7.8;
            isGrounded = false;
            soundEngine.playJump();
          }
          effJumpPressed = false;

          playerVelY -= 22 * dt;
          playerY += playerVelY * dt;
          if (playerY <= groundH) {
            if (!isGrounded && playerVelY < -3.2) {
              soundEngine.playLand(
                Math.min(1, Math.abs(playerVelY) / 11),
                stepSurface,
                isUnderground ? 'underground' : inVanInterior ? 'room' : 'street',
              );
            }
            playerY = groundH;
            playerVelY = 0;
            isGrounded = true;
          } else if (playerY > groundH + 0.25) {
            isGrounded = false;
          }

          // Auto-Aim Head-Lock & Crosshair sight check while aiming
          if (isAiming) {
            const aimedDef = equippedWeapon
              ? WEAPON_SHOP_ITEMS.find((w) => w.id === equippedWeapon)
              : undefined;
            const aimRange = aimedDef?.range ?? 17.5;

            if (
              curSettings.autoAim &&
              supportsAutoAim(equippedWeapon) &&
              !isDragging &&
              manualLookGrace <= 0.15
            ) {
              camera.updateMatrixWorld();
              _ndc.set(0, 0);
              _raycaster.setFromCamera(_ndc, camera);
              const offRightX = -Math.cos(camYaw) * 0.72;
              const offRightZ = Math.sin(camYaw) * 0.72;
              const headLock = findAutoAimHeadTarget(
                _raycaster.ray.origin,
                _raycaster.ray.direction,
                { x: playerX, y: playerY, z: playerZ },
                { x: playerX + offRightX, y: playerY + 1.5, z: playerZ + offRightZ },
                aimRange,
                world.pedestrians,
              );
              if (headLock) {
                camYaw = dampAngle(camYaw, headLock.targetYaw, 18, dt);
                camPitch = THREE.MathUtils.damp(camPitch, headLock.targetPitch, 18, dt);
                playerYaw = dampAngle(playerYaw, camYaw, 22, dt);
                aimHeadLocked = true;
                aimTargetInSight = true;
              }
            }

            if (aimAttackCooldown > 0) aimAttackCooldown -= dt;
            const aimedHit = findAimedPed(aimRange);
            if (!aimTargetInSight) {
              aimTargetInSight = Boolean(aimedHit);
            }
            // Aiming pistol/revolver at someone counts as a threat (max 1 star)
            if (
              !isUnderground &&
              !inVehicle &&
              !inVanInterior &&
              !inBuildingInterior &&
              !carriedPed &&
              (equippedWeapon === 'weapon-pistol' || equippedWeapon === 'weapon-revolver')
            ) {
              if (!aimedHit) {
                lastAimedAttackPedId = null;
              } else {
                const curDist = getDistrictAt(playerX, playerZ, isUnderground);
                if (isPatrolNpc(aimedHit.ped)) {
                  if (
                    policeState.wantedLevel === 0 ||
                    (aimedHit.ped.id !== lastAimedAttackPedId && aimAttackCooldown <= 0)
                  ) {
                    lastAimedAttackPedId = aimedHit.ped.id;
                    aimAttackCooldown = 1.2;
                    const tRes = registerWeaponThreat(policeState, curDist.id);
                    lastPlayerSeenX = playerX;
                    lastPlayerSeenZ = playerZ;
                    hasSeenPlayer = true;
                    if (tRes.wantedChanged) {
                      showToast(
                        'GESUCHT: 1 Stern! Zielen auf einen Polizisten gilt als Drohung!',
                      );
                    }
                    clockHudDirty = true;
                  }
                } else {
                  const civ = aimedHit.ped as WorldPedestrian;
                  // Threatening a gas station clerk inside the Tanke hands over the register cash
                  if (
                    civ.state === 'walking' &&
                    isGasStationClerk(civ.id) &&
                    Math.hypot(playerX - civ.x, playerZ - civ.z) <= GAS_CLERK_ROBBERY_RANGE
                  ) {
                    if ((gasRobberyCooldowns.get(civ.id) ?? 0) <= 0) {
                      const cashGain = getGasClerkRegisterCash(civ.id);
                      const updated: SavedProgress = {
                        ...progressRef.current,
                        cash: progressRef.current.cash + cashGain,
                      };
                      progressRef.current = updated;
                      onProgressRef.current(updated);
                      gasRobberyCooldowns.set(civ.id, GAS_CLERK_ROBBERY_COOLDOWN_SEC);
                      civ.surrendering = true;
                      civ.surrenderTimer = SURRENDER_DURATION_SEC;
                      civ.callingPolice = false;
                      civ.policeCallTimer = 0;
                      civ.hostileToPlayer = false;
                      civ.fleeTimer = 0;
                      soundEngine.playCashRegister({ x: civ.x, y: civ.y + 1.0, z: civ.z }, 'street');
                      showToast(`${civ.name}: "Hier, nimm die Kasse!" (+$${cashGain})`);
                      clockHudDirty = true;
                    } else if ((gasRobberyEmptyNoticeCooldowns.get(civ.id) ?? 0) <= 0) {
                      gasRobberyEmptyNoticeCooldowns.set(civ.id, 4.0);
                      showToast(`${civ.name}: Die Kasse ist noch leer!`);
                    }
                  }
                  if (
                    civ.state === 'walking' &&
                    shouldNpcSurrenderFromThreat(
                      civ.wealthClass,
                      civ.x,
                      civ.z,
                      civ.yaw,
                      playerX,
                      playerZ,
                      aimRange,
                    )
                  ) {
                    const wasSurrendering = Boolean(civ.surrendering);
                    civ.surrendering = true;
                    civ.surrenderTimer = SURRENDER_DURATION_SEC;
                    civ.hostileToPlayer = false;
                    civ.callingPolice = false;
                    civ.policeCallTimer = 0;
                    civ.fleeTimer = 0;
                    if (!wasSurrendering) {
                      showToast(`${civ.name} hebt die Hände und kniet sich hin!`);
                    }
                  } else if (civ.surrendering) {
                    civ.surrenderTimer = SURRENDER_DURATION_SEC;
                  }
                  if (
                    policeState.wantedLevel === 0 &&
                    (isOfficerWitnessingPlayer() ||
                      isOfficerWitnessingPoint(civ.x, civ.y + 1.15, civ.z))
                  ) {
                    const tRes = registerWeaponThreat(policeState, curDist.id);
                    lastPlayerSeenX = playerX;
                    lastPlayerSeenZ = playerZ;
                    hasSeenPlayer = true;
                    if (tRes.wantedChanged) {
                      showToast(
                        'GESUCHT: 1 Stern! Ein Polizist hat gesehen, wie du einen Passanten bedrohst!',
                      );
                    }
                    clockHudDirty = true;
                  }
                  lastAimedAttackPedId = aimedHit.ped.id;
                }
              }
            } else {
              lastAimedAttackPedId = null;
            }
          } else {
            lastAimedAttackPedId = null;
            if (aimAttackCooldown > 0) aimAttackCooldown -= dt;
          }

          // Handle Punch / Weapon Attack on Surface
          if (effPunchPressed) {
            effPunchPressed = false;
            if (!isUnderground && !carriedPed && punchCooldown <= 0) {
              const weaponDef = equippedWeapon
                ? WEAPON_SHOP_ITEMS.find((w) => w.id === equippedWeapon)
                : undefined;
              const isRanged = Boolean(weaponDef?.isRanged);
              if (!canFireWeapon(equippedWeapon, isAiming)) {
                showToast(`Zum Schießen zuerst zielen [${formatKeyCode(kb.aim)} / Rechtsklick]`);
              } else {
              punchCooldown = weaponDef?.cooldown ?? 0.36;
              punchAnimTimer = 0.28;

              const range = weaponDef ? weaponDef.range : 2.35;
              const pistolHasSuppressor =
                equippedWeapon === 'weapon-pistol' &&
                progressRef.current.pistolSuppressed &&
                progressRef.current.ownedWeapons.includes('item-suppressor');

              const fX = Math.sin(playerYaw);
              const fZ = Math.cos(playerYaw);
              let bestPed: WorldPedestrian | WorldPatrol | null = null;
              let bestIsHeadshot = false;
              let bestDist = Infinity;

              const attackableTargets: Array<WorldPedestrian | WorldPatrol> = isUnderground
                ? world.pedestrians
                : [...world.pedestrians, ...world.patrols];

              if (isAiming && isRanged) {
                const aimed = findAimedPed(range);
                if (aimed) {
                  bestPed = aimed.ped;
                  bestIsHeadshot = aimed.isHeadshot || aimHeadLocked;
                }
              } else {
                for (const ped of attackableTargets) {
                  if ('despawned' in ped && ped.despawned) continue;
                  if (
                    ped.state !== 'walking' &&
                    ped.state !== 'getting_up' &&
                    ped.state !== 'ragdoll_recover'
                  ) {
                    continue;
                  }
                  const pdx = ped.x - playerX;
                  const pdz = ped.z - playerZ;
                  const dist = Math.hypot(pdx, pdz);
                  if (dist > range) continue;
                  const dot = dist > 0.05 ? (pdx / dist) * fX + (pdz / dist) * fZ : 1;
                  if (dot > (isRanged ? 0.8 : 0.15) && dist < bestDist) {
                    bestPed = ped;
                    bestDist = dist;
                  }
                }
              }

              let downedShotPed: WorldPedestrian | WorldPatrol | null = null;
              const activeShotColliders = isUnderground ? world.undergroundColliders : world.surfaceColliders;
              if (isRanged && !bestPed) {
                let bestDownDist = Infinity;
                for (const ped of attackableTargets) {
                  if ('despawned' in ped && ped.despawned) continue;
                  if (
                    ped.state !== 'knocked_out' &&
                    ped.state !== 'ragdoll_ko' &&
                    ped.state !== 'dismembered'
                  ) {
                    continue;
                  }
                  const pdx = ped.x - playerX;
                  const pdz = ped.z - playerZ;
                  const dist = Math.hypot(pdx, pdz);
                  if (dist > range) continue;
                  const dot = dist > 0.05 ? (pdx / dist) * fX + (pdz / dist) * fZ : 1;
                  if (dot > 0.86 && dist < bestDownDist) {
                    const invD = 1 / Math.max(0.05, dist);
                    const wallCheck = raycastSurfaceColliders(
                      { x: playerX, y: playerY + 1.1, z: playerZ },
                      { x: pdx * invD, y: (ped.y + 0.34 - (playerY + 1.1)) * invD, z: pdz * invD },
                      dist,
                      activeShotColliders,
                      0.4,
                      0.15,
                    );
                    if (wallCheck && wallCheck.distance < dist - 0.3) continue;
                    downedShotPed = ped;
                    bestDownDist = dist;
                  }
                }
              }

              const hitTarget = bestPed ?? downedShotPed;

              if (isRanged) {
                tracerTimer = 0.16;
                fireEffectTimer = 0.28;
                fireEffectSuppressed = pistolHasSuppressor;

                const _muzzleWorldPos = new THREE.Vector3();
                const wGroup = equippedWeapon ? agent47.weapons?.[equippedWeapon] : undefined;
                if (wGroup) {
                  if (equippedWeapon === 'weapon-pistol' && pistolHasSuppressor && agent47.pistolSuppressor) {
                    const sTip = agent47.pistolSuppressor.userData.muzzleTip as THREE.Object3D | undefined;
                    if (sTip) sTip.getWorldPosition(_muzzleWorldPos);
                    else agent47.pistolSuppressor.getWorldPosition(_muzzleWorldPos);
                  } else {
                    const tip = wGroup.userData.muzzleTip as THREE.Object3D | undefined;
                    if (tip) tip.getWorldPosition(_muzzleWorldPos);
                    else wGroup.getWorldPosition(_muzzleWorldPos);
                  }
                } else {
                  _muzzleWorldPos.set(
                    playerX + fX * 0.82 - Math.cos(playerYaw) * 0.42,
                    playerY + (isCrouching ? 1.08 : 1.38),
                    playerZ + fZ * 0.82 + Math.sin(playerYaw) * 0.42,
                  );
                }
                const muzzleX = _muzzleWorldPos.x;
                const muzzleY = _muzzleWorldPos.y;
                const muzzleZ = _muzzleWorldPos.z;

                if (isRanged) {
                  const shotSpace: 'street' | 'room' = inVanInterior ? 'room' : 'street';
                  const muzzlePos = { x: muzzleX, y: muzzleY, z: muzzleZ };
                  if (equippedWeapon === 'weapon-revolver') {
                    soundEngine.playRevolverShot(muzzlePos, shotSpace);
                  } else if (equippedWeapon === 'weapon-pistol' && !pistolHasSuppressor) {
                    soundEngine.playPistolShot(muzzlePos, shotSpace);
                  } else {
                    soundEngine.playSilencedShot(muzzlePos, shotSpace);
                  }
                }

                tracerStart.set(muzzleX, muzzleY, muzzleZ);
                if (bestPed) {
                  tracerEnd.set(bestPed.x, bestPed.y + (bestIsHeadshot ? 1.62 : 1.05), bestPed.z);
                } else if (downedShotPed) {
                  tracerEnd.set(downedShotPed.x, downedShotPed.y + 0.34, downedShotPed.z);
                } else {
                  const wallOrigin = isAiming
                    ? _raycaster.ray.origin
                    : { x: muzzleX, y: muzzleY, z: muzzleZ };
                  const wallDir = isAiming
                    ? _raycaster.ray.direction
                    : { x: fX, y: 0, z: fZ };
                  const wallHit = raycastSurfaceColliders(
                    wallOrigin,
                    wallDir,
                    range,
                    activeShotColliders,
                    0.4,
                    0.2,
                  );
                  if (wallHit) {
                    tracerEnd.set(wallHit.x, wallHit.y, wallHit.z);
                  } else {
                    tracerEnd.set(
                      wallOrigin.x + wallDir.x * range,
                      wallOrigin.y + wallDir.y * range,
                      wallOrigin.z + wallDir.z * range,
                    );
                  }
                }

                tracerPositions[0] = tracerStart.x;
                tracerPositions[1] = tracerStart.y;
                tracerPositions[2] = tracerStart.z;
                tracerPositions[3] = tracerEnd.x;
                tracerPositions[4] = tracerEnd.y;
                tracerPositions[5] = tracerEnd.z;
                tracerGeo.attributes.position.needsUpdate = true;
                tracerLine.visible = true;

                _shotDir
                  .set(
                    tracerEnd.x - muzzleX,
                    tracerEnd.y - muzzleY,
                    tracerEnd.z - muzzleZ,
                  )
                  .normalize();

                const flashScale = pistolHasSuppressor
                  ? 0.42
                  : equippedWeapon === 'weapon-revolver'
                    ? 1.7
                    : 1.35;
                muzzleFlashMat.color.setHex(pistolHasSuppressor ? 0xbae6fd : 0xfef08a);
                muzzleSpikeMat.color.setHex(pistolHasSuppressor ? 0x7dd3fc : 0xf97316);
                muzzleFlashGroup.position.set(muzzleX, muzzleY, muzzleZ);
                muzzleLight.position.set(muzzleX, muzzleY, muzzleZ);
                muzzleFlashGroup.lookAt(
                  muzzleX + _shotDir.x,
                  muzzleY + _shotDir.y,
                  muzzleZ + _shotDir.z,
                );
                muzzleFlashGroup.scale.setScalar(flashScale * (0.9 + Math.random() * 0.3));
                muzzleFlashGroup.rotation.z = Math.random() * Math.PI;
                muzzleFlashGroup.visible = true;

                muzzleShockRing.position.set(
                  muzzleX + _shotDir.x * 0.12,
                  muzzleY + _shotDir.y * 0.12,
                  muzzleZ + _shotDir.z * 0.12,
                );
                muzzleShockRing.lookAt(
                  muzzleX + _shotDir.x * 2,
                  muzzleY + _shotDir.y * 2,
                  muzzleZ + _shotDir.z * 2,
                );
                muzzleShockRing.scale.setScalar(1.1);
                muzzleShockRing.visible = true;

                smokePuffs.forEach((puff, idx) => {
                  const spread = (idx - 1) * 0.45;
                  puff.mesh.position.set(
                    muzzleX + _shotDir.x * (0.14 + idx * 0.08),
                    muzzleY + _shotDir.y * (0.14 + idx * 0.08),
                    muzzleZ + _shotDir.z * (0.14 + idx * 0.08),
                  );
                  puff.vx = _shotDir.x * (1.2 + idx * 0.4) - _shotDir.z * spread;
                  puff.vy = 0.45 + idx * 0.2;
                  puff.vz = _shotDir.z * (1.2 + idx * 0.4) + _shotDir.x * spread;
                  puff.mesh.scale.setScalar(0.9);
                  puff.mesh.visible = true;
                });

                // Eject brass bullet casing on semi-automatic pistol fire
                if (equippedWeapon === 'weapon-pistol') {
                  const ejPort = wGroup?.userData.ejectionPort as THREE.Object3D | undefined;
                  const ejPos = new THREE.Vector3();
                  if (ejPort) ejPort.getWorldPosition(ejPos);
                  else ejPos.copy(_muzzleWorldPos);
                  const rightX = Math.cos(playerYaw);
                  const rightZ = -Math.sin(playerYaw);
                  world.goreSystem.spawnBulletCasing(ejPos.x, ejPos.y, ejPos.z, rightX, rightZ);
                  soundEngine.playBulletCasingDrop();
                }

                // Keep yellow impact spark off flesh hits so the crimson blood burst stands out vividly
                impactSpark.visible = !hitTarget && isAiming;
                if (impactSpark.visible) {
                  impactSpark.position.set(
                    tracerEnd.x,
                    tracerEnd.y,
                    tracerEnd.z,
                  );
                }

                // Tactile, visceral recoil punch on camera pitch & shake
                const kickPitch = pistolHasSuppressor
                  ? 0.016
                  : equippedWeapon === 'weapon-revolver'
                    ? 0.054
                    : 0.034;
                camPitch = THREE.MathUtils.clamp(
                  camPitch - kickPitch,
                  isAiming ? -0.38 : 0.08,
                  isAiming ? 0.24 : 1.15,
                );
camYaw += (Math.random() - 0.5) * (pistolHasSuppressor ? 0.005 : 0.014);
                camShake = Math.max(
                  camShake,
                  pistolHasSuppressor ? 0.08 : equippedWeapon === 'weapon-revolver' ? 0.24 : 0.18,
                );
              }

              if (bestPed) {
                const hitIsCop = isPatrolNpc(bestPed);
                const hitDirX = isRanged && Math.hypot(_shotDir.x, _shotDir.z) > 0.05 ? _shotDir.x : fX;
                const hitDirZ = isRanged && Math.hypot(_shotDir.x, _shotDir.z) > 0.05 ? _shotDir.z : fZ;
                const outcome = applyPlayerAttackHit(
                  bestPed,
                  weaponDef,
                  hitDirX,
                  hitDirZ,
                  Math.random(),
                  bestIsHeadshot,
                );
                if (hitIsCop) {
                  const cop = bestPed as WorldPatrol;
                  // Interrupt active arrest whenever the officer is hit/punched
                  const wasArresting = (cop.arrestTimer ?? 0) > 0.02;
                  cop.arrestTimer = 0;
                  if (wasArresting) {
                    cancelPoliceArrest(policeState);
                    showToast(`${cop.name}: Verhaftung abgebrochen!`);
                  }

                  const curDist = getDistrictAt(playerX, playerZ, isUnderground);
                  const wRes = registerPoliceAttack(policeState, curDist.id);
                  lastPlayerSeenX = playerX;
                  lastPlayerSeenZ = playerZ;
                  hasSeenPlayer = true;
                  if (outcome.knockedOut) {
                    bestPed.respawnTimer = POLICE_BODY_DESPAWN_SEC;
                    bestPed.staysDown = true;
                    const kRes = registerPoliceKill(policeState, curDist.id);
                    if (kRes.wantedChanged) {
                      showToast(
                        `FAHNDUNG: ${kRes.newLevel} Sterne! Du hast einen Polizisten getötet!`,
                      );
                    } else {
                      showToast(`${bestPed.name} getötet — nicht tragbar (60s)`);
                    }
                  } else if (wRes.wantedChanged) {
                    showToast(
                      wRes.newLevel >= 3
                        ? `FAHNDUNG: ${wRes.newLevel} Sterne! Polizei eröffnet das Feuer!`
                        : wRes.newLevel === 2
                          ? `FAHNDUNG: 2 Sterne! Polizei sucht aktiv nach dir!`
                          : `GESUCHT: 1 Stern! Du hast einen Polizisten angegriffen!`,
                    );
                  }
                  clockHudDirty = true;
                } else {
                  const civ = bestPed as WorldPedestrian;
                  civ.surrendering = false;
                  civ.surrenderTimer = 0;
                  if (!outcome.knockedOut && shouldNpcRetaliate(civ.wealthClass, weaponDef?.id)) {
                    const wasHostile = Boolean(civ.hostileToPlayer);
                    civ.hostileToPlayer = true;
                    civ.fleeTimer = 0;
                    if (!wasHostile) {
                      civ.meleeCooldown = 0.6;
                      showToast(`${civ.name} wehrt sich!`);
                    }
                  } else if (!outcome.knockedOut && shouldNpcCallPolice(civ.wealthClass)) {
                    const wasCalling = Boolean(civ.callingPolice);
                    civ.callingPolice = true;
                    civ.fleeTimer = 0;
                    if (!wasCalling) {
                      civ.policeCallTimer = POLICE_CALL_DURATION_SEC;
                      showToast(`${civ.name} ruft die Polizei!`);
                    }
                  } else if (outcome.knockedOut) {
                    if (civ.callingPolice) {
                      showToast(`${civ.name}: Anruf abgebrochen!`);
                    }
                    civ.hostileToPlayer = false;
                    civ.meleeCooldown = 0;
                    civ.punchAnimTimer = 0;
                    civ.callingPolice = false;
                    civ.policeCallTimer = 0;
                  }
                  if (isOfficerWitnessingPlayer()) {
                    const curDist = getDistrictAt(playerX, playerZ, isUnderground);
                    const wRes = registerWitnessedCivilianAttack(policeState, curDist.id);
                    lastPlayerSeenX = playerX;
                    lastPlayerSeenZ = playerZ;
                    hasSeenPlayer = true;
                    if (wRes.wantedChanged) {
                      showToast(
                        `FAHNDUNG: ${wRes.newLevel} Sterne! Ein Polizist hat deinen Angriff auf einen Zivilisten gesehen!`,
                      );
                    }
                    clockHudDirty = true;
                  }
                }
                if (isRanged) {
                  const woundY = bestPed.y + (outcome.headshot ? 1.62 : 1.08);
                  world.goreSystem.spawnGunshotBlood(
                    bestPed.x,
                    woundY,
                    bestPed.z,
                    _shotDir.x,
                    _shotDir.z,
                    outcome.headshot,
                    outcome.knockedOut,
                    equippedWeapon,
                    world.groundHeightAt,
                  );
                  soundEngine.playBulletFleshImpact(outcome.headshot, {
                    x: bestPed.x,
                    y: bestPed.y,
                    z: bestPed.z,
                  }, inVanInterior ? 'room' : 'street');
                  camShake = Math.max(camShake, outcome.headshot ? 0.14 : 0.07);
                }
                if (outcome.knockedOut) {
                  soundEngine.playKnockout(
                    { x: bestPed.x, y: bestPed.y, z: bestPed.z },
                    inVanInterior ? 'room' : 'street',
                  );
                  if (!hitIsCop) {
                    showToast(
                      outcome.headshot
                        ? `Kopftreffer! ${bestPed.name} ist bewusstlos! [${formatKeyCode(kb.interact)}] zum Aufheben`
                        : `${bestPed.name} ist bewusstlos! [${formatKeyCode(kb.interact)}] zum Aufheben`,
                    );
                  } else {
                    showToast(
                      outcome.headshot
                        ? `Kopftreffer! ${bestPed.name} getötet — nicht tragbar (60s)`
                        : `${bestPed.name} getötet — nicht tragbar (60s)`,
                    );
                  }
                } else if (outcome.knockdownOnly) {
                  if (!isRanged)
                    soundEngine.playPunch(
                      true,
                      { x: bestPed.x, y: bestPed.y, z: bestPed.z },
                      inVanInterior ? 'room' : 'street',
                    );
                  showToast(
                    hitIsCop
                      ? `${bestPed.name} umgeworfen (${outcome.hits}/${outcome.hitsNeeded}) · Angriff ${policeState.attackCounter}`
                      : `${bestPed.name} umgeworfen — richtet sich wieder auf (1/${outcome.hitsNeeded})`,
                  );
                } else {
                  if (!isRanged)
                    soundEngine.playPunch(
                      true,
                      { x: bestPed.x, y: bestPed.y, z: bestPed.z },
                      inVanInterior ? 'room' : 'street',
                    );
                  showToast(
                    hitIsCop
                      ? `${bestPed.name}: Treffer (${outcome.hits}/${outcome.hitsNeeded}) · Angriff ${policeState.attackCounter}`
                      : `${bestPed.name}: Treffer (${outcome.hits}/${outcome.hitsNeeded})`,
                  );
                }
              } else if (downedShotPed && isRanged) {
                world.goreSystem.spawnGunshotBlood(
                  downedShotPed.x,
                  downedShotPed.y + 0.34,
                  downedShotPed.z,
                  _shotDir.x,
                  _shotDir.z,
                  false,
                  true,
                  equippedWeapon,
                  world.groundHeightAt,
                );
                downedShotPed.bleedTimer = 0;
                downedShotPed.bloodied = true;
                downedShotPed.vx += _shotDir.x * 1.4;
                downedShotPed.vz += _shotDir.z * 1.4;
                downedShotPed.hitFlash = 0.35;
                soundEngine.playBulletFleshImpact(false, {
                  x: downedShotPed.x,
                  y: downedShotPed.y,
                  z: downedShotPed.z,
                }, inVanInterior ? 'room' : 'street');
              } else if (!isRanged) {
                soundEngine.playPunch(false);
              }

              if (isRanged && isOfficerHearingGunshot(pistolHasSuppressor)) {
                const curDist = getDistrictAt(playerX, playerZ, isUnderground);
                const heardRes = registerHeardGunshot(policeState, curDist.id);
                lastPlayerSeenX = playerX;
                lastPlayerSeenZ = playerZ;
                hasSeenPlayer = true;
                if (heardRes.wantedChanged) {
                  showToast('GESUCHT: 1 Stern! Ein Polizist hat deinen Schuss gehört!');
                  clockHudDirty = true;
                }
              }
              }
            }
          }

          agent47.root.visible = true;
          agent47.root.position.set(playerX, playerY, playerZ);
          agent47.root.rotation.y = playerYaw;
          const punchProg = punchAnimTimer > 0 ? 1 - punchAnimTimer / 0.28 : 0;
          const pistolSuppressedActive =
            progressRef.current.pistolSuppressed &&
            progressRef.current.ownedWeapons.includes('item-suppressor');
          animateCharacterRig(
            agent47,
            dt,
            moveSpeed,
            isCrouching,
            isGrounded,
            hasBriefcase,
            punchProg,
            Boolean(carriedPed),
            equippedWeapon,
            pistolSuppressedActive,
            isAiming,
          );

          // Update Carried Unconscious NPC / Torso over Agent 47's shoulder
          if (carriedPed) {
            const sideX = Math.cos(playerYaw) * 0.28;
            const sideZ = -Math.sin(playerYaw) * 0.28;
            const frontX = Math.sin(playerYaw) * 0.25;
            const frontZ = Math.cos(playerYaw) * 0.25;
            carriedPed.x = playerX + sideX + frontX;
            carriedPed.z = playerZ + sideZ + frontZ;
            carriedPed.rig.root.visible = !isUnderground;
            carriedPed.rig.root.position.set(carriedPed.x, playerY + 1.38, carriedPed.z);
            carriedPed.rig.root.rotation.order = 'XYZ';
            carriedPed.rig.root.rotation.set(-Math.PI / 2, playerYaw + Math.PI / 2, 0);
            syncCharacterDismemberment(carriedPed.rig, carriedPed.severedLimbs, false);
          }
        }

        // Coasting & Suspension Settling when Player is outside the Van
        if (!inVehicle) {
          soundEngine.updateVehicleAudio(false, 0, 0, pausedRef.current);
        }
        if ((!inVehicle || activeCar !== null) && !inVanInterior) {
          const vanMovingOrSettling =
            Math.hypot(vanPhys.vx, vanPhys.vz) > 0.04 ||
            Math.abs(vanPhys.chassisVelY) > 0.01 ||
            Math.abs(vanPhys.pitch) > 0.002 ||
            Math.abs(vanPhys.roll) > 0.002 ||
            vanPhys.wheelLift.some((l) => l > 0.002);
          if (vanMovingOrSettling) {
            stepVanDrivingPhysics(
              van,
              vanPhys,
              0,
              0,
              false,
              false,
              dt,
              vanUnderground,
              world.groundHeightAt,
              (vx, vz, vyaw) => vanCollidesAt(vx, vz, vyaw, vanUnderground),
            );
          } else {
            vanPhys.chassisY = world.groundHeightAt(van.x, van.z, vanUnderground);
          }
        }

        // Sync Van visual position, 4-wheel suspension travel & spinning wheels
        van.mesh.position.set(van.x, vanPhys.chassisY, van.z);
        van.mesh.rotation.y = van.yaw;
        van.bodyPivot.rotation.set(vanPhys.pitch, 0, vanPhys.roll);
        for (const fw of van.frontWheels) {
          fw.rotation.y = van.steerAngle;
        }
        const vanWheelSpin = (van.speed / 0.42) * dt;
        for (const wm of van.allWheelMeshes) {
          wm.rotation.x += vanWheelSpin;
        }
        for (let wi = 0; wi < 4; wi++) {
          van.allWheelPivots[wi].position.y = 0.42 + vanPhys.wheelLift[wi];
        }

        // Dynamic Vehicle-to-Vehicle Collisions (Player Van vs Traffic Cars & Parked Cars)
        if (!vanUnderground && !inVanInterior) {
          for (const car of world.trafficCars) {
            const imp = resolveVehicleCollision(van, vanPhys, car, 1350, false);
            if (imp > 0) {
              car.stunTimer = Math.max(car.stunTimer, 2.6);
              car.currentSpeed = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);
              if (imp > 0.12 && crashSoundCooldown <= 0) {
                soundEngine.playCarCrash(
                imp,
                { x: van.x, y: vanPhys.chassisY, z: van.z },
                'street',
              );
                crashSoundCooldown = 0.22;
                camShake = Math.max(camShake, imp * 0.28);
              }
            }
          }
          for (const pc of world.parkedCars) {
            const imp = resolveVehicleCollision(van, vanPhys, pc, 1450, true);
            if (imp > 0.12 && crashSoundCooldown <= 0) {
              soundEngine.playCarCrash(
                imp * 0.85,
                { x: van.x, y: vanPhys.chassisY, z: van.z },
                'street',
              );
              crashSoundCooldown = 0.22;
              camShake = Math.max(camShake, imp * 0.22);
            }
          }
        }

        // Animate Surface Props & Sewer Beacons
        world.boatMesh.position.y = -0.22 + Math.sin(elapsed * 1.4) * 0.08;
        world.boatMesh.rotation.z = Math.sin(elapsed * 1.1) * 0.025;
        world.sewerBeacons.forEach((b) => {
          b.rotation.y = elapsed * 2.2;
          b.position.y = 1.45 + Math.sin(elapsed * 3) * 0.12;
        });

        // Vehicle Drive-Over & GTA 6 Spinning-Wheel Dismemberment Helper
        const vanWheels = !vanUnderground
          ? getVehicleWheelWorldPositions(van.x, van.z, van.yaw, van.speed, VAN_WHEEL_OFFSETS)
          : null;

        const applyVehicleToNpc = (
          npc: WorldPedestrian | WorldPatrol,
          vx: number,
          vz: number,
          vyaw: number,
          vvx: number,
          vvz: number,
          vspeed: number,
          wheels: ReturnType<typeof getVehicleWheelWorldPositions>,
          halfW: number,
          halfL: number,
          isPlayerVan: boolean,
        ) => {
          if (Math.abs(npc.x - vx) > halfL + 2.0 && Math.abs(npc.z - vz) > halfL + 2.0) {
            return;
          }
          if (npc.state === 'done' || npc.state === 'carried') return;

          const hasSpikes =
            isPlayerVan &&
            hasActiveVanSpikes(
              progressRef.current.ownedUpgrades,
              progressRef.current.vanSpikesEquipped,
            );
          const gY = world.groundHeightAt(npc.x, npc.z, false);

          // Without Spike-Upgrade: zero damage, zero blood, pure speed-scaled ragdoll launch & full recovery!
          if (!hasSpikes) {
            if (Math.abs(vspeed) < 0.85 || npc.vanImpactCooldown > 0) return;
            const dx = npc.x - vx;
            const dz = npc.z - vz;
            const sinY = Math.sin(vyaw);
            const cosY = Math.cos(vyaw);
            const lx = dx * cosY - dz * sinY;
            const lz = dx * sinY + dz * cosY;
            if (Math.abs(lx) < halfW + 0.32 && Math.abs(lz) < halfL + 0.35) {
              const hit = applyVanCollisionRagdoll(npc, vx, vz, vvx, vvz, vspeed, Math.random());
              if (hit) {
                npc.vanImpactCooldown = 0.5;
                soundEngine.playPunch(
                  true,
                  { x: npc.x, y: npc.y, z: npc.z },
                  vanUnderground ? 'underground' : 'street',
                );
                if (isPlayerVan && vanBumpSoundCooldown <= 0) {
                  vanPhys.chassisVelY += 0.16;
                  soundEngine.playSuspensionBump(0.45);
                  vanBumpSoundCooldown = 0.24;
                }
              }
            }
            return;
          }

          // With Front Bumper Spikes ("Zacken"): dismemberment & persistent Torso without ground blood / tire blood trail
          if (npc.state !== 'dismembered' && Math.abs(vspeed) >= 1.05) {
            const dx = npc.x - vx;
            const dz = npc.z - vz;
            const sinY = Math.sin(vyaw);
            const cosY = Math.cos(vyaw);
            const lx = dx * cosY - dz * sinY;
            const lz = dx * sinY + dz * cosY;
            if (Math.abs(lx) < halfW + 0.32 && Math.abs(lz) < halfL + 0.45) {
              const ev = applySpikedVanImpact(npc, vx, vz, vvx, vvz, vspeed, Math.random());
              syncCharacterDismemberment(npc.rig, npc.severedLimbs, false);
              for (const limbId of ev.newlySevered) {
                world.goreSystem.spawnSeveredLimb(
                  npc.rig.style,
                  limbId,
                  effectiveAnisotropy,
                  npc.x,
                  gY + 0.42,
                  npc.z,
                  ev.flingDirX,
                  ev.flingDirZ,
                  ev.impactSpeed,
                );
              }
              vanPhys.chassisVelY += 0.24;
              camShake = Math.max(camShake, 0.24);
              soundEngine.playDismemberment(
                { x: npc.x, y: npc.y, z: npc.z },
                vanUnderground ? 'underground' : 'street',
              );
              showToast(`${npc.name} von den Zacken zerfetzt — Torso bleibt liegen!`);
              return;
            }
          }

          const res = resolveVehicleDriveOverAndWheels(
            npc,
            vx,
            vz,
            vyaw,
            vvx,
            vvz,
            vspeed,
            wheels,
            halfW,
            halfL,
            gY,
            Math.random(),
            true,
          );
          if (res.knockedDownNow) {
            soundEngine.playPunch(
              true,
              { x: npc.x, y: npc.y, z: npc.z },
              vanUnderground ? 'underground' : 'street',
            );
          }
          if (isPlayerVan && res.wheelLiftIndices.length > 0 && res.suspensionBump > 0.05) {
            for (const idx of res.wheelLiftIndices) {
              vanPhys.wheelLift[idx] = Math.max(
                vanPhys.wheelLift[idx],
                0.22 * res.suspensionBump,
              );
              const off = VAN_WHEEL_OFFSETS[idx];
              vanPhys.pitchVel += (off.z > 0 ? 1 : -1) * 0.55 * res.suspensionBump;
              vanPhys.rollVel += (off.x > 0 ? 1 : -1) * 0.55 * res.suspensionBump;
            }
            vanPhys.chassisVelY += 0.35 * res.suspensionBump;
            if (vanBumpSoundCooldown <= 0 && Math.abs(vspeed) > 0.6) {
              soundEngine.playSuspensionBump(res.suspensionBump);
              vanBumpSoundCooldown = 0.22;
            }
          }
          if (res.dismemberment) {
            const ev = res.dismemberment;
            syncCharacterDismemberment(npc.rig, npc.severedLimbs, npc.state !== 'dismembered');
            const wGroundY = world.groundHeightAt(ev.wheelX, ev.wheelZ, false);
            for (const limbId of ev.newlySevered) {
              world.goreSystem.spawnSeveredLimb(
                npc.rig.style,
                limbId,
                effectiveAnisotropy,
                ev.wheelX,
                wGroundY + 0.22,
                ev.wheelZ,
                ev.flingDirX,
                ev.flingDirZ,
                ev.wheelSpeed,
              );
            }
            if (isPlayerVan) {
              camShake = Math.max(camShake, 0.22);
            }
            soundEngine.playDismemberment(
              { x: npc.x, y: npc.y, z: npc.z },
              vanUnderground ? 'underground' : 'street',
            );
            if (ev.becameDismembered) {
              showToast(`${npc.name} von den Zacken zerfetzt — Torso bleibt liegen!`);
            }
          }
        };

        // Spawn / remove extra Police Officers at Polizei-Station (3–4 stars: +6, 5 stars: double again!)
        const basePatrolCount = Math.max(
          1,
          world.patrols.filter((pt) => !pt.isExtraSpawn).length,
        );
        const desiredExtraCops = getDesiredExtraPoliceCount(
          policeState.wantedLevel,
          basePatrolCount,
        );
        while (extraPatrols.length < desiredExtraCops) {
          const sp =
            POLICE_STATION_REINFORCE_SPAWNS[
              extraPoliceSpawnSeq % POLICE_STATION_REINFORCE_SPAWNS.length
            ];
          const jitterX = (Math.random() - 0.5) * 1.8;
          const jitterZ = (Math.random() - 0.5) * 1.4;
          extraPoliceSpawnSeq += 1;
          const cop = world.spawnExtraPoliceOfficer(
            sp.x + jitterX,
            sp.z + jitterZ,
            `extra-cop-${extraPoliceSpawnSeq}`,
            `Einsatzkraft ${extraPoliceSpawnSeq}`,
          );
          extraPatrols.push(cop);
        }
        while (extraPatrols.length > desiredExtraCops && policeState.wantedLevel === 0) {
          const popped = extraPatrols.pop();
          if (popped) world.removeExtraPoliceOfficer(popped);
        }

        // Spawn / remove chasing Police Cars at 4–5 stars
        const desiredPoliceCars = getDesiredChasingPoliceCars(policeState.wantedLevel);
        while (extraPoliceCars.length < desiredPoliceCars) {
          const baseSp =
            POLICE_CAR_SPAWN_POINTS[extraCarSpawnSeq % POLICE_CAR_SPAWN_POINTS.length];
          extraCarSpawnSeq += 1;
          // Pick spawn offset reasonably near player if base point is very far
          const distBase = Math.hypot(baseSp.x - playerX, baseSp.z - playerZ);
          let sx = baseSp.x;
          let sz = baseSp.z;
          if (distBase > 85) {
            const ang = (extraCarSpawnSeq * 2.1) % (Math.PI * 2);
            sx = THREE.MathUtils.clamp(playerX + Math.cos(ang) * 46, -132, 128);
            sz = THREE.MathUtils.clamp(playerZ + Math.sin(ang) * 46, -125, 118);
          }
          if (isInsideWaldstueckSafeZone(sx, sz)) {
            const distToEast = WALDSTUECK_SAFE_BOUNDS.maxX - sx;
            const distToNorth = sz - WALDSTUECK_SAFE_BOUNDS.minZ;
            if (distToEast <= distToNorth) {
              sx = WALDSTUECK_SAFE_BOUNDS.maxX + 8;
            } else {
              sz = WALDSTUECK_SAFE_BOUNDS.minZ - 8;
            }
          }
          const yaw = Math.atan2(playerX - sx, playerZ - sz);
          const pc = world.spawnExtraPoliceCar(sx, sz, yaw, `chase-car-${extraCarSpawnSeq}`);
          extraPoliceCars.push(pc);
        }
        if (policeState.wantedLevel < 4 && extraPoliceCars.length > 0) {
          while (extraPoliceCars.length > 0) {
            const popped = extraPoliceCars.pop();
            if (popped) world.removeExtraPoliceCar(popped);
          }
        }

        // Update European police sirens audio
        soundEngine.updatePoliceSirens(
          policeState.wantedLevel >= 2 && !endScreenActive,
          policeState.wantedLevel,
          isUnderground || inVanInterior || inBuildingInterior,
          pausedRef.current,
        );
        sirenFlashAccum += dt * 9.5;

        // Compute active driver-door world position for vehicle arrest detection
        const playerVeh = inVehicle ? (activeCar ?? world.playerVan) : null;
        const driverDoorX = playerVeh ? playerVeh.x - Math.cos(playerVeh.yaw) * 1.18 : playerX;
        const driverDoorZ = playerVeh ? playerVeh.z + Math.sin(playerVeh.yaw) * 1.18 : playerZ;
        const footMoveSpeedNow =
          Math.hypot(playerX - prevTrackPlayerX, playerZ - prevTrackPlayerZ) / Math.max(dt, 0.008);
        playerIsMoving = playerVeh ? Math.abs(playerVeh.speed) > 0.5 : footMoveSpeedNow > 0.4;
        prevTrackPlayerX = playerX;
        prevTrackPlayerZ = playerZ;
        const playerInSafeForest = isInsideWaldstueckSafeZone(playerX, playerZ);

        // Update Police Patrols (wanted AI, chasing, shooting at 3+ stars, 1s arrest, 60s body despawn)
        const extraCopsToRemove: WorldPatrol[] = [];
        const vanHasSpikesNow = hasActiveVanSpikes(
          progressRef.current.ownedUpgrades,
          progressRef.current.vanSpikesEquipped,
        );
        let maxArrestRatio = 0;
        for (const p of world.patrols) {
          if (p.despawned) {
            p.rig.root.visible = false;
            p.arrestTimer = 0;
            continue;
          }
          if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
          if (p.vanImpactCooldown > 0) p.vanImpactCooldown = Math.max(0, p.vanImpactCooldown - dt);

          const prevState = p.state;
          if (vanWheels && !inVanInterior) {
            applyVehicleToNpc(
              p,
              van.x,
              van.z,
              van.yaw,
              vanPhys.vx,
              vanPhys.vz,
              van.speed,
              vanWheels,
              1.32,
              2.62,
              true,
            );
            if (
              prevState === 'walking' &&
              p.state !== 'walking' &&
              Math.abs(van.speed) > 1.2
            ) {
              // Hitting an arresting officer with the van always cancels their arrest timer
              p.arrestTimer = 0;
              const isDeadNow =
                p.state === 'knocked_out' || p.state === 'ragdoll_ko' || p.state === 'dismembered';
              if (isDeadNow) {
                p.respawnTimer = POLICE_BODY_DESPAWN_SEC;
                p.staysDown = true;
              }
              // Running over a police officer WITHOUT spikes does NOT count as an attack!
              if (vanHasSpikesNow) {
                const curDist = getDistrictAt(playerX, playerZ, isUnderground);
                const wRes = registerPoliceAttack(policeState, curDist.id);
                lastPlayerSeenX = playerX;
                lastPlayerSeenZ = playerZ;
                hasSeenPlayer = true;
                if (isDeadNow) {
                  const kRes = registerPoliceKill(policeState, curDist.id);
                  if (kRes.wantedChanged) {
                    showToast(
                      `FAHNDUNG: ${kRes.newLevel} Sterne! Polizist mit Spikes getötet!`,
                    );
                  }
                } else if (wRes.wantedChanged) {
                  showToast(`FAHNDUNG: ${wRes.newLevel} Stern${wRes.newLevel > 1 ? 'e' : ''}!`);
                }
                clockHudDirty = true;
              }
            }
          }

          const showCopGun = p.state === 'walking' && policeState.wantedLevel >= 3;
          p.weaponDrawn = showCopGun;
          if (p.pistolMesh) p.pistolMesh.visible = showCopGun;

          if (p.state === 'walking') {
            const distToPlayer = Math.hypot(playerX - p.x, playerZ - p.z);
            const canDetectTarget =
              !isUnderground &&
              !inVanInterior &&
              !inBuildingInterior &&
              !endScreenActive &&
              !playerInSafeForest;
            let seesPlayer = false;
            if (canDetectTarget && (policeState.wantedLevel > 0 || carriedPed)) {
              if (
                isPointInPoliceSightCone(p.x, p.z, p.yaw, playerX, playerZ, POLICE_SIGHT_RANGE) &&
                hasLineOfSightToPlayer(p.x, p.y + 1.5, p.z, POLICE_SIGHT_RANGE)
              ) {
                seesPlayer = true;
                lastPlayerSeenX = playerX;
                lastPlayerSeenZ = playerZ;
                hasSeenPlayer = true;
                if (carriedPed && distToPlayer <= POLICE_WITNESS_RANGE) {
                  const curDist = getDistrictAt(playerX, playerZ, isUnderground);
                  const bRes = registerWitnessedBodyCarry(policeState, curDist.id);
                  if (bRes.wantedChanged) {
                    showToast(
                      `FAHNDUNG: ${bRes.newLevel} Sterne! Ein Polizist hat gesehen, wie du einen Körper trägst!`,
                    );
                    clockHudDirty = true;
                  }
                }
              }
            }

            // 1 star: chase ONLY when officer sees player
            // 2+ stars: actively search for and chase player
            const shouldChase =
              canDetectTarget &&
              ((policeState.wantedLevel === 1 && seesPlayer) ||
                policeState.wantedLevel >= 2);
            p.chasingPlayer = shouldChase;

            let movedSpeed = 0;
            if (shouldChase) {
              const targetX = seesPlayer || policeState.wantedLevel >= 2 ? playerX : lastPlayerSeenX;
              const targetZ = seesPlayer || policeState.wantedLevel >= 2 ? playerZ : lastPlayerSeenZ;
              const dx = targetX - p.x;
              const dz = targetZ - p.z;
              const dist = Math.hypot(dx, dz);
              const chaseSpeed =
                policeState.wantedLevel >= 5
                  ? 5.0
                  : policeState.wantedLevel >= 3
                    ? 4.6
                    : 4.1;
              const savedSpeed = p.speed;
              p.speed = chaseSpeed;

              // At 3+ stars, stop at medium range when shooting directly if not closing for arrest
              const holdingToShoot =
                policeState.wantedLevel >= 3 && seesPlayer && dist > 6.5 && dist < 24;
              if (!holdingToShoot && dist > 0.55) {
                const prevCopX = p.x;
                const prevCopZ = p.z;
                movedSpeed = moveNpcSafely(p, dx / dist, dz / dist, dt);
                if (isInsideWaldstueckSafeZone(p.x, p.z)) {
                  p.x = prevCopX;
                  p.z = prevCopZ;
                  movedSpeed = 0;
                }
              } else if (dist > 0.1) {
                p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 10, dt);
              }
              p.speed = savedSpeed;

              // Shoot at player from 3+ stars (even when player is driving away in the Van!)
              if (policeState.wantedLevel >= 3 && seesPlayer && distToPlayer < 36) {
                p.shootCooldown = (p.shootCooldown ?? 1.2) - dt;
                if (p.shootCooldown <= 0) {
                  p.shootCooldown = POLICE_SHOOT_COOLDOWN_SEC;
                  const headChance = inVehicle ? 0.12 : 0.22;
                  const isHead = Math.random() < headChance;
                  applyPoliceBulletDamage(
                    p.x,
                    p.y + 1.38,
                    p.z,
                    isHead,
                    distToPlayer,
                  );
                }
              }

              // Arrest check: requires 1.0 second continuous proximity (<1m on foot or at vehicle door)
              // Getting hit resets p.arrestTimer to 0 immediately!
              if (!endScreenActive && policeState.wantedLevel > 0) {
                const inArrestRange = inVehicle
                  ? Boolean(
                      playerVeh &&
                        Math.hypot(p.x - driverDoorX, p.z - driverDoorZ) <
                          ARREST_VEHICLE_DOOR_DIST &&
                        Math.abs(playerVeh.speed) < 7.5,
                    )
                  : distToPlayer < ARREST_DISTANCE_METERS;
                if (inArrestRange) {
                  p.arrestTimer = (p.arrestTimer ?? 0) + dt;
                  const ratio = Math.min(1, p.arrestTimer / ARREST_DURATION_SEC);
                  if (ratio > maxArrestRatio) maxArrestRatio = ratio;
                  if (p.arrestTimer >= ARREST_DURATION_SEC) {
                    p.arrestTimer = 0;
                    policeState.arrestProgress = 0;
                    triggerArrest();
                  }
                } else {
                  p.arrestTimer = 0;
                }
              } else {
                p.arrestTimer = 0;
              }
            } else if (hasSeenPlayer && policeState.wantedLevel === 1) {
              p.arrestTimer = 0;
              // Brief glance around patrol route
              const wp = p.waypoints[p.currentIdx];
              const dx = wp.x - p.x;
              const dz = wp.y - p.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 0.7) {
                p.currentIdx = (p.currentIdx + 1) % p.waypoints.length;
              } else {
                const prevCopX = p.x;
                const prevCopZ = p.z;
                movedSpeed = moveNpcSafely(p, dx / dist, dz / dist, dt);
                if (isInsideWaldstueckSafeZone(p.x, p.z)) {
                  p.x = prevCopX;
                  p.z = prevCopZ;
                  movedSpeed = 0;
                }
              }
            } else {
              p.arrestTimer = 0;
              const wp = p.waypoints[p.currentIdx];
              const dx = wp.x - p.x;
              const dz = wp.y - p.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 0.7) {
                p.currentIdx = (p.currentIdx + 1) % p.waypoints.length;
              } else {
                const prevCopX = p.x;
                const prevCopZ = p.z;
                movedSpeed = moveNpcSafely(p, dx / dist, dz / dist, dt);
                if (isInsideWaldstueckSafeZone(p.x, p.z)) {
                  p.x = prevCopX;
                  p.z = prevCopZ;
                  movedSpeed = 0;
                }
              }
            }

            const gRes = stepNpcVerticalGravity(
              p,
              dt,
              world.groundHeightAt(p.x, p.z, false),
              Math.random(),
            );
            if (gRes.landed && bodyImpactSoundCooldown <= 0) {
              soundEngine.playBodyImpact(Math.min(1, gRes.impactSpeed / 8), {
                x: p.x,
                y: p.y,
                z: p.z,
              }, isUnderground ? 'underground' : 'street');
              bodyImpactSoundCooldown = 0.08;
            }
            p.rig.root.visible = true;
            p.rig.root.position.set(p.x, p.y, p.z);
            p.rig.root.rotation.set(0, p.yaw, 0);
            animateCharacterRig(
              p.rig,
              dt,
              movedSpeed,
              false,
              gRes.grounded,
              false,
              0,
              false,
              showCopGun ? 'weapon-pistol' : null,
              false,
              showCopGun && seesPlayer,
            );
          } else if (
            p.state === 'ragdoll_recover' ||
            p.state === 'ragdoll_ko' ||
            p.state === 'getting_up' ||
            p.state === 'dismembered'
          ) {
            const groundY = world.groundHeightAt(p.x, p.z, false);
            const slopeX =
              world.groundHeightAt(p.x + 0.5, p.z, false) -
              world.groundHeightAt(p.x - 0.5, p.z, false);
            const slopeZ =
              world.groundHeightAt(p.x, p.z + 0.5, false) -
              world.groundHeightAt(p.x, p.z - 0.5, false);
            stepRagdollPhysics(
              p,
              dt,
              groundY,
              (nx, nz) => npcCollidesAt(nx, nz, p.underVehicleTimer > 0),
              slopeX,
              slopeZ,
              (impactSpd) => {
                if (bodyImpactSoundCooldown <= 0) {
                  soundEngine.playBodyImpact(Math.min(1, impactSpd / 8), {
                    x: p.x,
                    y: p.y,
                    z: p.z,
                  }, isUnderground ? 'underground' : 'street');
                  bodyImpactSoundCooldown = 0.08;
                }
              },
            );
            p.rig.root.visible = true;
            p.rig.root.position.set(p.x, p.y, p.z);
            p.rig.root.rotation.set(p.rotX, p.yaw, p.rotZ);
            applyRagdollPose(p.rig, p.limbs);
            syncCharacterDismemberment(p.rig, p.severedLimbs, p.state !== 'dismembered');

            if (p.state === 'dismembered' || p.state === 'ragdoll_ko') {
              p.staysDown = true;
              if (p.respawnTimer <= 0) p.respawnTimer = POLICE_BODY_DESPAWN_SEC;
              p.respawnTimer -= dt;
              if (p.respawnTimer <= 0) {
                if (p.isExtraSpawn) {
                  extraCopsToRemove.push(p);
                } else {
                  const startWp = p.waypoints[0];
                  const py = world.groundHeightAt(startWp.x, startWp.y, false);
                  Object.assign(p, createRagdollState(startWp.x, startWp.y, py));
                  p.currentIdx = 1 % p.waypoints.length;
                  p.hits = 0;
                  p.state = 'walking';
                  p.severedLimbs = createInitialSeveredLimbs();
                  syncCharacterDismemberment(p.rig, p.severedLimbs, true);
                  p.rig.root.visible = true;
                  p.rig.root.rotation.set(0, 0, 0);
                  applyRagdollPose(p.rig, p.limbs);
                }
              }
            }
          } else if (p.state === 'knocked_out') {
            stepNpcVerticalGravity(p, dt, world.groundHeightAt(p.x, p.z, false), Math.random());
            p.rig.root.visible = true;
            p.rig.root.position.set(p.x, p.y, p.z);
            p.rig.root.rotation.set(p.rotX, p.yaw, p.rotZ);
            applyRagdollPose(p.rig, p.limbs);
            // Police corpses stay down and despawn after 60 seconds (never wake up early)
            p.staysDown = true;
            if (p.respawnTimer <= 0) p.respawnTimer = POLICE_BODY_DESPAWN_SEC;
            p.respawnTimer -= dt;
            if (p.respawnTimer <= 0) {
              if (p.isExtraSpawn) {
                extraCopsToRemove.push(p);
              } else {
                const startWp = p.waypoints[0];
                const py = world.groundHeightAt(startWp.x, startWp.y, false);
                Object.assign(p, createRagdollState(startWp.x, startWp.y, py));
                p.currentIdx = 1 % p.waypoints.length;
                p.hits = 0;
                p.state = 'walking';
                p.severedLimbs = createInitialSeveredLimbs();
                syncCharacterDismemberment(p.rig, p.severedLimbs, true);
                p.rig.root.visible = true;
                p.rig.root.rotation.set(0, 0, 0);
                applyRagdollPose(p.rig, p.limbs);
              }
            }
          }
        }
        policeState.arrestProgress = endScreenActive ? 0 : maxArrestRatio;
        if (extraCopsToRemove.length > 0) {
          for (const deadExtra of extraCopsToRemove) {
            const eIdx = extraPatrols.indexOf(deadExtra);
            if (eIdx !== -1) extraPatrols.splice(eIdx, 1);
            world.removeExtraPoliceOfficer(deadExtra);
          }
        }

        // Update Street, Gas Station Customer & Shop Worker Pedestrians
        const playerPx = inVanInterior ? van.x : playerX;
        const playerPz = inVanInterior ? van.z : playerZ;
        const activeCarWheels =
          inVehicle && activeCar && !inVanInterior
            ? getVehicleWheelWorldPositions(
                activeCar.x,
                activeCar.z,
                activeCar.yaw,
                activeCar.speed,
                CAR_WHEEL_OFFSETS,
              )
            : null;
        for (const [cid, rem] of gasRobberyCooldowns.entries()) {
          if (rem <= dt) gasRobberyCooldowns.delete(cid);
          else gasRobberyCooldowns.set(cid, rem - dt);
        }
        for (const [cid, rem] of gasRobberyEmptyNoticeCooldowns.entries()) {
          if (rem <= dt) gasRobberyEmptyNoticeCooldowns.delete(cid);
          else gasRobberyEmptyNoticeCooldowns.set(cid, rem - dt);
        }
        for (let pi = 0; pi < world.pedestrians.length; pi++) {
          const ped = world.pedestrians[pi];

          // --- Daily Routine Life Simulation (sleep indoors at night, commute, work, lunch, evening) ---
          let pedIndoors = false;
          if (ped.schedule) {
            ped.routinePhase = getNpcRoutinePhase(worldClock.timeMinutes, ped.schedule.offsetMinutes);
            pedIndoors =
              ped.state === 'walking' &&
              !ped.fleeTimer &&
              !ped.hostileToPlayer &&
              !ped.surrendering &&
              !ped.callingPolice &&
              isNpcIndoors(ped.routinePhase, ped.schedule.isShiftWorker);
          }

          // Skip hidden ejected pool drivers or residents sleeping inside their homes
          if (ped.isEjectedDriver && ped.state === 'done') {
            ped.rig.root.visible = false;
            continue;
          }
          if (pedIndoors) {
            ped.rig.root.visible = false;
            continue;
          }

          // --- NPC Simulation LOD: distance-based update frequency ---
          const dist = Math.hypot(ped.x - playerPx, ped.z - playerPz);
          const lodInterval =
            dist < 28 ? 0 : dist < 72 ? 0.08 : 0.2; // seconds between sim updates
          let lodAcc = pedLodRef.current.get(ped.id) ?? 0;
          lodAcc += dt;
          const simUpdate = lodAcc >= lodInterval;
          if (simUpdate) lodAcc = 0;
          pedLodRef.current.set(ped.id, lodAcc);

          if (ped.hitFlash > 0) {
            ped.hitFlash = Math.max(0, ped.hitFlash - dt);
          }
          if (ped.rig.bloodWounds) {
            ped.rig.bloodWounds.visible = Boolean(ped.bloodied);
          }
          ped.bleedTimer = 0;
          if (ped.vanImpactCooldown > 0) {
            ped.vanImpactCooldown = Math.max(0, ped.vanImpactCooldown - dt);
          }
          if (ped.fleeTimer && ped.fleeTimer > 0) {
            ped.fleeTimer = Math.max(0, ped.fleeTimer - dt);
          }

          if (vanWheels && !inVanInterior) {
            applyVehicleToNpc(
              ped,
              van.x,
              van.z,
              van.yaw,
              vanPhys.vx,
              vanPhys.vz,
              van.speed,
              vanWheels,
              1.32,
              2.62,
              true,
            );
          }
          if (activeCar && activeCarWheels && Math.abs(activeCar.speed) >= 0.9) {
            applyVehicleToNpc(
              ped,
              activeCar.x,
              activeCar.z,
              activeCar.yaw,
              carPhys.vx,
              carPhys.vz,
              activeCar.speed,
              activeCarWheels,
              1.14,
              2.15,
              false,
            );
          }

          if (ped.state === 'walking') {
            if (ped.punchAnimTimer && ped.punchAnimTimer > 0) {
              ped.punchAnimTimer = Math.max(0, ped.punchAnimTimer - dt);
            }
            let movedSpeed = 0;
            const canNpcPunchPlayer =
              !inVehicle &&
              !inVanInterior &&
              !inBuildingInterior &&
              !isUnderground &&
              !endScreenActive;
            if (ped.hostileToPlayer) {
              const hx = playerX - ped.x;
              const hz = playerZ - ped.z;
              const hDist = Math.hypot(hx, hz);
              const atkRes = stepHostileNpcAttack(
                ped.meleeCooldown ?? 0,
                hDist,
                dt,
                canNpcPunchPlayer && ped.stumbleTimer <= 0,
              );
              ped.meleeCooldown = atkRes.nextCooldown;
              if (atkRes.didHit) {
                ped.punchAnimTimer = 0.32;
                playerHealth = Math.max(0, playerHealth - atkRes.damage);
                damageFlash = Math.max(damageFlash, 0.55);
                camShake = Math.max(camShake, 0.14);
                soundEngine.playPunch(
                  true,
                  { x: ped.x, y: ped.y + 1.2, z: ped.z },
                  'street',
                );
                showToast(
                  `${ped.name} schlägt zurück! -${atkRes.damage} HP (${playerHealth}/${PLAYER_MAX_HEALTH})`,
                );
                clockHudDirty = true;
                if (playerHealth <= 0) {
                  triggerDeath();
                }
              }
            }
            if (ped.surrendering) {
              ped.surrenderTimer = Math.max(0, (ped.surrenderTimer ?? 0) - dt);
              const sdx = playerX - ped.x;
              const sdz = playerZ - ped.z;
              if (Math.hypot(sdx, sdz) > 0.2) {
                ped.yaw = dampAngle(ped.yaw, Math.atan2(sdx, sdz), 8, dt);
              }
              if (ped.surrenderTimer <= 0) {
                ped.surrendering = false;
                ped.surrenderTimer = 0;
              }
            } else if (ped.callingPolice) {
              ped.policeCallTimer = Math.max(0, (ped.policeCallTimer ?? 0) - dt);
              const cdx = playerX - ped.x;
              const cdz = playerZ - ped.z;
              if (Math.hypot(cdx, cdz) > 0.2) {
                ped.yaw = dampAngle(ped.yaw, Math.atan2(cdx, cdz), 6, dt);
              }
              if (ped.policeCallTimer <= 0) {
                ped.callingPolice = false;
                ped.policeCallTimer = 0;
                ped.fleeTimer = 6.0;
                const callDist = getDistrictAt(ped.x, ped.z, false);
                const callRes = registerPoliceCall(policeState, callDist.id);
                lastPlayerSeenX = playerX;
                lastPlayerSeenZ = playerZ;
                hasSeenPlayer = true;
                if (callRes.wantedChanged) {
                  showToast(
                    `FAHNDUNG: ${callRes.newLevel} Sterne! ${ped.name} hat die Polizei gerufen!`,
                  );
                }
                clockHudDirty = true;
              }
            } else if (ped.stumbleTimer > 0) {
              ped.stumbleTimer = Math.max(0, ped.stumbleTimer - dt);
              const candX = ped.x + ped.vx * dt;
              if (!npcCollidesAt(candX, ped.z)) ped.x = candX;
              const candZ = ped.z + ped.vz * dt;
              if (!npcCollidesAt(ped.x, candZ)) ped.z = candZ;
              const damp = Math.exp(-5.2 * dt);
              ped.vx *= damp;
              ped.vz *= damp;
              movedSpeed = Math.hypot(ped.vx, ped.vz);
            } else if (ped.hostileToPlayer && canNpcPunchPlayer) {
              const hx = playerX - ped.x;
              const hz = playerZ - ped.z;
              const hDist = Math.hypot(hx, hz);
              if (hDist > 1.25) {
                const prevSpd = ped.speed;
                ped.speed = POOR_NPC_CHASE_SPEED;
                movedSpeed = moveNpcSafely(ped, hx / hDist, hz / hDist, dt);
                ped.speed = prevSpd;
              } else {
                const targetYaw = Math.atan2(hx, hz);
                ped.yaw = dampAngle(ped.yaw, targetYaw, 10, dt);
              }
            } else if (simUpdate) {
              if (ped.fleeTimer && ped.fleeTimer > 0) {
                // Flee away from player in panic after carjacking!
                const fx = ped.x - playerPx;
                const fz = ped.z - playerPz;
                const flen = Math.hypot(fx, fz) || 1;
                const prevSpd = ped.speed;
                ped.speed = 3.6;
                movedSpeed = moveNpcSafely(ped, fx / flen, fz / flen, dt);
                ped.speed = prevSpd;
              } else if (
                ped.schedule &&
                !ped.isShopWorker &&
                (ped.routinePhase === 'commute_to_work' ||
                  ped.routinePhase === 'commute_home' ||
                  ped.routinePhase === 'lunch' ||
                  ped.routinePhase === 'evening')
              ) {
                const [tx, tz] = getRoutineTargetPos(ped.schedule, ped.routinePhase);
                const rdx = tx - ped.x;
                const rdz = tz - ped.z;
                const rdist = Math.hypot(rdx, rdz);
                if (rdist > 2.2) {
                  movedSpeed = moveNpcSafely(ped, rdx / rdist, rdz / rdist, dt);
                } else {
                  ped.pauseTimer = Math.max(0, ped.pauseTimer - dt);
                }
              } else if (ped.pauseTimer > 0) {
                ped.pauseTimer = Math.max(0, ped.pauseTimer - dt);
              } else {
                const wp = ped.waypoints[ped.currentIdx];
                const dx = wp.x - ped.x;
                const dz = wp.y - ped.z;
                const dist = Math.hypot(dx, dz);
                const wpRadius = ped.isShopWorker ? 0.3 : 0.7;
                if (dist < wpRadius) {
                  if (ped.pauseAtWaypoints?.includes(ped.currentIdx)) {
                    ped.pauseTimer = 2.4;
                  }
                  ped.currentIdx = (ped.currentIdx + 1) % ped.waypoints.length;
                } else {
                  movedSpeed = moveNpcSafely(ped, dx / dist, dz / dist, dt);
                }
              }
            }
            if (ped.isShopWorker && movedSpeed === 0 && ped.spawnYaw !== undefined && !ped.hostileToPlayer && !ped.surrendering) {
              ped.yaw = dampAngle(ped.yaw, ped.spawnYaw, 8, dt);
            }
            const gRes = stepNpcVerticalGravity(
              ped,
              dt,
              world.groundHeightAt(ped.x, ped.z, false),
              Math.random(),
            );
            if (gRes.landed && bodyImpactSoundCooldown <= 0) {
              soundEngine.playBodyImpact(Math.min(1, gRes.impactSpeed / 8), {
                  x: ped.x,
                  y: ped.y,
                  z: ped.z,
                }, isUnderground ? 'underground' : 'street');
              bodyImpactSoundCooldown = 0.08;
            }
            const npcPunchProg =
              ped.punchAnimTimer && ped.punchAnimTimer > 0
                ? 1 - ped.punchAnimTimer / 0.32
                : 0;
            ped.rig.root.visible = true;
            ped.rig.root.position.set(ped.x, ped.y, ped.z);
            ped.rig.root.rotation.set(0, ped.yaw, 0);
            animateCharacterRig(
              ped.rig,
              dt,
              movedSpeed,
              false,
              gRes.grounded,
              false,
              npcPunchProg,
              false,
              null,
              false,
              false,
              ped.stumbleTimer,
              Boolean(ped.surrendering),
              Boolean(ped.callingPolice),
            );
          } else if (
            ped.state === 'ragdoll_recover' ||
            ped.state === 'ragdoll_ko' ||
            ped.state === 'getting_up' ||
            ped.state === 'dismembered'
          ) {
            if (ped.rig.phone) ped.rig.phone.visible = false;
            const groundY = world.groundHeightAt(ped.x, ped.z, false);
            const slopeX =
              world.groundHeightAt(ped.x + 0.5, ped.z, false) -
              world.groundHeightAt(ped.x - 0.5, ped.z, false);
            const slopeZ =
              world.groundHeightAt(ped.x, ped.z + 0.5, false) -
              world.groundHeightAt(ped.x, ped.z - 0.5, false);
            stepRagdollPhysics(
              ped,
              dt,
              groundY,
              (nx, nz) => npcCollidesAt(nx, nz, ped.underVehicleTimer > 0),
              slopeX,
              slopeZ,
              (impactSpd) => {
                if (bodyImpactSoundCooldown <= 0) {
                  soundEngine.playBodyImpact(Math.min(1, impactSpd / 8), {
                    x: ped.x,
                    y: ped.y,
                    z: ped.z,
                  }, isUnderground ? 'underground' : 'street');
                  bodyImpactSoundCooldown = 0.08;
                }
              },
            );
            ped.rig.root.visible = true;
            ped.rig.root.position.set(ped.x, ped.y, ped.z);
            ped.rig.root.rotation.set(ped.rotX, ped.yaw, ped.rotZ);
            applyRagdollPose(ped.rig, ped.limbs);
            syncCharacterDismemberment(ped.rig, ped.severedLimbs, ped.state !== 'dismembered');

            // Ragdolling fast NPC bowls into standing NPCs
            const ragSpd = Math.hypot(ped.vx, ped.vz);
            if (ragSpd > 3.6 && ped.state !== 'getting_up') {
              for (let oi = 0; oi < world.pedestrians.length; oi++) {
                if (oi === pi) continue;
                const other = world.pedestrians[oi];
                if (other.state !== 'walking') continue;
                const odx = other.x - ped.x;
                const odz = other.z - ped.z;
                if (Math.hypot(odx, odz) < 0.78) {
                  launchRagdoll(other, ped.vx, ped.vz, ragSpd * 0.58, 1.4, false, 1.8, Math.random());
                  ped.vx *= 0.6;
                  ped.vz *= 0.6;
                }
              }
            }

            // Torso of a dismembered pedestrian remains on the ground until picked up & operated on!
          } else if (ped.state === 'knocked_out') {
            stepNpcVerticalGravity(ped, dt, world.groundHeightAt(ped.x, ped.z, false), Math.random());
            ped.rig.root.visible = true;
            ped.rig.root.position.set(ped.x, ped.y, ped.z);
            ped.rig.root.rotation.set(ped.rotX, ped.yaw, ped.rotZ);
            applyRagdollPose(ped.rig, ped.limbs);
            syncCharacterDismemberment(ped.rig, ped.severedLimbs, true);
          } else if (!ped.isShopWorker && !ped.isEjectedDriver && ped.state === 'done') {
            // Non-shop citizens stay down until nightfall (22:00) when killed/collected
            ped.rig.root.visible = false;
          }

          // Shop workers (gas station clerks & KFZ-Meister) respawn 1 minute after being killed/KO'd
          if (ped.isShopWorker && stepShopWorkerRespawn(ped, dt)) {
            ped.currentIdx = 0;
            ped.hostileToPlayer = false;
            ped.meleeCooldown = 0;
            ped.punchAnimTimer = 0;
            ped.surrendering = false;
            ped.surrenderTimer = 0;
            ped.callingPolice = false;
            ped.policeCallTimer = 0;
            ped.organs = generateNpcOrgans(ped.wealthClass);
            syncCharacterDismemberment(ped.rig, ped.severedLimbs, true);
            ped.rig.root.visible = true;
            ped.rig.root.position.set(ped.x, ped.y, ped.z);
            ped.rig.root.rotation.set(0, ped.yaw, 0);
            applyRagdollPose(ped.rig, ped.limbs);
          }
        }

        // Update Moving Traffic Cars (AI Driving + Realistic Collision Physics + 4-Wheel Suspension + Wheel Dismemberment)
        for (let ci = 0; ci < world.trafficCars.length; ci++) {
          const car = world.trafficCars[ci];
          if (car.isPlayerControlled) continue;
          const prevSpd = car.currentSpeed;
          const prevYaw = car.yaw;

          if (car.hijacked || !car.hasDriver) {
            // Parked stolen traffic car: coast to a stop and settle suspension
            if (Math.hypot(car.vx, car.vz) > 0.03 || Math.abs(car.angVelY) > 0.01) {
              const candX = car.x + car.vx * dt;
              if (!carStaticCollidesAt(candX, car.z, car)) car.x = candX;
              else car.vx = -car.vx * 0.25;
              const candZ = car.z + car.vz * dt;
              if (!carStaticCollidesAt(car.x, candZ, car)) car.z = candZ;
              else car.vz = -car.vz * 0.25;
              car.yaw += car.angVelY * dt;
              const damp = Math.exp(-4.8 * dt);
              car.vx *= damp;
              car.vz *= damp;
              car.angVelY *= damp;
              car.currentSpeed = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);
              car.speed = car.currentSpeed;
            } else {
              car.vx = 0;
              car.vz = 0;
              car.currentSpeed = 0;
              car.speed = 0;
            }
            const gY = world.groundHeightAt(car.x, car.z, false);
            car.mesh.position.set(car.x, gY, car.z);
            car.mesh.rotation.y = car.yaw;
            car.bodyPivot.rotation.set(car.pitch * 0.9, 0, car.roll * 0.9);
            car.pitch *= Math.exp(-6 * dt);
            car.roll *= Math.exp(-6 * dt);
            continue;
          }

          if (car.stunTimer > 0) {
            car.stunTimer = Math.max(0, car.stunTimer - dt);
            const candX = car.x + car.vx * dt;
            if (!carStaticCollidesAt(candX, car.z, car)) car.x = candX;
            else car.vx = -car.vx * 0.35;

            const candZ = car.z + car.vz * dt;
            if (!carStaticCollidesAt(car.x, candZ, car)) car.z = candZ;
            else car.vz = -car.vz * 0.35;

            car.yaw += car.angVelY * dt;
            const linDamp = Math.exp(-2.6 * dt);
            car.vx *= linDamp;
            car.vz *= linDamp;
            car.angVelY *= Math.exp(-4.8 * dt);
            car.currentSpeed = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);

            // Pile-up momentum with other traffic cars & parked cars while stunned
            for (let oi = 0; oi < world.trafficCars.length; oi++) {
              if (oi === ci) continue;
              const other = world.trafficCars[oi];
              const odx = other.x - car.x;
              const odz = other.z - car.z;
              const oDist = Math.hypot(odx, odz);
              if (oDist < 2.45 && oDist > 0.001) {
                const nx = odx / oDist;
                const nz = odz / oDist;
                const overlap = (2.45 - oDist) * 0.5;
                car.x -= nx * overlap;
                car.z -= nz * overlap;
                other.x += nx * overlap;
                other.z += nz * overlap;
                const relN = (other.vx - car.vx) * nx + (other.vz - car.vz) * nz;
                if (relN < 0) {
                  const imp = -relN * 0.7;
                  car.vx -= imp * nx;
                  car.vz -= imp * nz;
                  other.vx += imp * nx;
                  other.vz += imp * nz;
                  other.stunTimer = Math.max(other.stunTimer, 1.8);
                  other.pitchVel -= 0.4;
                  car.pitchVel += 0.4;
                }
              }
            }
          } else if (car.isChasingSpawn && policeState.wantedLevel >= 4 && !endScreenActive) {
            // Chasing police cruiser actively pursues the player across Oakbridge
            const dx = playerX - car.x;
            const dz = playerZ - car.z;
            const dist = Math.hypot(dx, dz);
            const dirX = dist > 0.01 ? dx / dist : Math.sin(car.yaw);
            const dirZ = dist > 0.01 ? dz / dist : Math.cos(car.yaw);
            const nearForestBorder =
              playerInSafeForest &&
              isInsideWaldstueckSafeZone(car.x + dirX * 4.5, car.z + dirZ * 4.5);
            const targetSpd =
              nearForestBorder || dist <= 4.2 ? 0 : dist > 7.5 ? car.baseSpeed : 3.5;
            car.currentSpeed = THREE.MathUtils.damp(car.currentSpeed, targetSpd, 4.5, dt);

            const stepX = car.x + dirX * car.currentSpeed * dt;
            const stepZ = car.z + dirZ * car.currentSpeed * dt;
            if (!carStaticCollidesAt(stepX, car.z, car) && !isInsideWaldstueckSafeZone(stepX, car.z)) {
              car.x = stepX;
            } else {
              // Simple slide around building corners (never into West-Waldstück)
              const slideZ = car.z + (dz >= 0 ? 1 : -1) * car.currentSpeed * 0.8 * dt;
              if (
                !carStaticCollidesAt(car.x, slideZ, car) &&
                !isInsideWaldstueckSafeZone(car.x, slideZ)
              ) {
                car.z = slideZ;
              }
            }
            if (!carStaticCollidesAt(car.x, stepZ, car) && !isInsideWaldstueckSafeZone(car.x, stepZ)) {
              car.z = stepZ;
            } else {
              const slideX = car.x + (dx >= 0 ? 1 : -1) * car.currentSpeed * 0.8 * dt;
              if (
                !carStaticCollidesAt(slideX, car.z, car) &&
                !isInsideWaldstueckSafeZone(slideX, car.z)
              ) {
                car.x = slideX;
              }
            }
            if (dist > 0.5) {
              car.yaw = dampAngle(car.yaw, Math.atan2(dirX, dirZ), 6.5, dt);
            }
            car.vx = Math.sin(car.yaw) * car.currentSpeed;
            car.vz = Math.cos(car.yaw) * car.currentSpeed;
            car.angVelY = (car.yaw - prevYaw) / Math.max(dt, 0.008);

            // Chasing police car lights flicker bright during chase
            if (car.headLightMat) {
              car.headLightMat.emissiveIntensity = Math.sin(sirenFlashAccum) > 0 ? 1.8 : 0.4;
            }

            // Officers in chasing cruiser shoot at player when within range (even in Van!)
            if (
              !isUnderground &&
              !inVanInterior &&
              !inBuildingInterior &&
              !playerInSafeForest &&
              dist < 32 &&
              hasLineOfSightToPlayer(car.x, 1.5, car.z, 32)
            ) {
              car.shootCooldown = (car.shootCooldown ?? 1.6) - dt;
              if (car.shootCooldown <= 0) {
                car.shootCooldown = POLICE_SHOOT_COOLDOWN_SEC;
                const isHead = Math.random() < (inVehicle ? 0.1 : 0.18);
                applyPoliceBulletDamage(car.x, 1.45, car.z, isHead, dist);
              }
            }
          } else {
            const wp = car.waypoints[car.currentIdx];
            const dx = wp.x - car.x;
            const dz = wp.y - car.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 1.2) {
              car.currentIdx = (car.currentIdx + 1) % car.waypoints.length;
            }

            const dirX = dist > 0.01 ? dx / dist : Math.sin(car.yaw);
            const dirZ = dist > 0.01 ? dz / dist : Math.cos(car.yaw);
            const rightX = -dirZ;
            const rightZ = dirX;

            if (car.honkCooldown > 0) car.honkCooldown -= dt;
            if (car.bypassTimer > 0) car.bypassTimer -= dt;

            let targetSpd = car.baseSpeed;
            let hardStop = false;
            let deadlockedWithOther = false;

            if (!isUnderground && !inVanInterior) {
              const pdx = playerX - car.x;
              const pdz = playerZ - car.z;
              const pFwd = pdx * dirX + pdz * dirZ;
              const pLat = Math.abs(pdx * rightX + pdz * rightZ);
              if (pFwd > 0.5 && pFwd < (inVehicle ? 8.2 : 6.2) && pLat < (inVehicle ? 2.5 : 1.9)) {
                targetSpd = 0;
                if (pFwd < 4.5) hardStop = true;
                if (car.honkCooldown <= 0) {
                  car.honkCooldown = 3.5;
                  soundEngine.playHorn(
                    { x: car.x, y: 0.9, z: car.z },
                    isUnderground ? 'underground' : 'street',
                  );
                }
              }
              if (!inVehicle) {
                const vdx = van.x - car.x;
                const vdz = van.z - car.z;
                const vFwd = vdx * dirX + vdz * dirZ;
                const vLat = Math.abs(vdx * rightX + vdz * rightZ);
                if (vFwd > 0.5 && vFwd < 8.4 && vLat < 2.55) {
                  targetSpd = 0;
                  if (vFwd < 5.0) hardStop = true;
                }
              }
            }

            for (let oi = 0; oi < world.trafficCars.length; oi++) {
              if (oi === ci) continue;
              const other = world.trafficCars[oi];
              const odx = other.x - car.x;
              const odz = other.z - car.z;
              const oDist = Math.hypot(odx, odz);
              if (oDist > 10.5) continue;

              const fwdDist = odx * dirX + odz * dirZ;
              const latDist = Math.abs(odx * rightX + odz * rightZ);
              const headingDot =
                dirX * Math.sin(other.yaw) + dirZ * Math.cos(other.yaw);
              const sameDir = headingDot > 0.55;

              if (sameDir) {
                if (fwdDist > 0.5 && fwdDist < 9.2 && latDist < 2.2) {
                  if (fwdDist < 5.2) {
                    targetSpd = 0;
                    if (fwdDist < 4.4) hardStop = true;
                  } else {
                    targetSpd = Math.min(targetSpd, Math.max(0, other.currentSpeed * 0.85));
                  }
                }
              } else {
                if (car.bypassTimer > 0) {
                  if (fwdDist > 0.4 && fwdDist < 4.0 && latDist < 1.9) {
                    targetSpd = 0;
                    hardStop = true;
                  }
                } else if (fwdDist > 0.2 && fwdDist < 8.0 && latDist < 2.65) {
                  const otherMoving = other.currentSpeed > 1.2;
                  const shouldYield =
                    otherMoving || ci > oi || (fwdDist > 3.6 && oDist > 4.8);
                  if (shouldYield) {
                    targetSpd = 0;
                    if (fwdDist < 4.8) hardStop = true;
                    if (other.currentSpeed < 0.8) deadlockedWithOther = true;
                  }
                }
              }
            }

            if (targetSpd === 0 && deadlockedWithOther) {
              car.waitTimer += dt;
              if (car.waitTimer > 1.2) {
                car.waitTimer = 0;
                car.bypassTimer = 2.0;
                targetSpd = car.baseSpeed;
                hardStop = false;
              }
            } else {
              car.waitTimer = Math.max(0, car.waitTimer - dt * 2);
            }

            if (hardStop) {
              car.currentSpeed = 0;
            } else {
              car.currentSpeed = THREE.MathUtils.damp(
                car.currentSpeed,
                targetSpd,
                targetSpd === 0 ? 10 : 5,
                dt,
              );
            }

            car.x += dirX * car.currentSpeed * dt;
            car.z += dirZ * car.currentSpeed * dt;
            if (dist > 0.2) {
              car.yaw = dampAngle(car.yaw, Math.atan2(dirX, dirZ), 9, dt);
            }
            car.vx = Math.sin(car.yaw) * car.currentSpeed;
            car.vz = Math.cos(car.yaw) * car.currentSpeed;
            car.angVelY = (car.yaw - prevYaw) / Math.max(dt, 0.008);
          }

          // Moving traffic cars launch standing/walking NPCs into non-lethal ragdoll physics (no blood, no damage)
          const carSpd = Math.hypot(car.vx, car.vz);
          if (carSpd >= 0.9) {
            const carWheels = getVehicleWheelWorldPositions(
              car.x,
              car.z,
              car.yaw,
              car.currentSpeed,
              CAR_WHEEL_OFFSETS,
            );
            for (const ped of world.pedestrians) {
              if (ped.state === 'done' || ped.state === 'carried' || ped.state === 'dismembered') continue;
              applyVehicleToNpc(
                ped,
                car.x,
                car.z,
                car.yaw,
                car.vx,
                car.vz,
                car.currentSpeed,
                carWheels,
                1.14,
                2.15,
                false,
              );
            }
          }

          // Traffic Car 4-wheel bridge slope + spring-damper chassis suspension
          const sinC = Math.sin(car.yaw);
          const cosC = Math.cos(car.yaw);
          for (let wi = 0; wi < CAR_WHEEL_OFFSETS.length; wi++) {
            const off = CAR_WHEEL_OFFSETS[wi];
            _carWheelY[wi] = world.groundHeightAt(
              car.x + off.x * cosC + off.z * sinC,
              car.z - off.x * sinC + off.z * cosC,
              false,
            );
          }
          const carY = (_carWheelY[0] + _carWheelY[1] + _carWheelY[2] + _carWheelY[3]) * 0.25;
          const slopePitch = ((_carWheelY[2] + _carWheelY[3]) * 0.5 - (_carWheelY[0] + _carWheelY[1]) * 0.5) / 2.6;
          const slopeRoll = ((_carWheelY[0] + _carWheelY[2]) * 0.5 - (_carWheelY[1] + _carWheelY[3]) * 0.5) / 2.0;
          const accelLong = (car.currentSpeed - prevSpd) / Math.max(dt, 0.008);
          const tgtPitch = slopePitch + THREE.MathUtils.clamp(-accelLong * 0.009, -0.09, 0.09);
          const tgtRoll = slopeRoll + THREE.MathUtils.clamp(car.currentSpeed * car.angVelY * 0.015, -0.1, 0.1);
          car.pitchVel += ((tgtPitch - car.pitch) * 65 - car.pitchVel * 8.5) * dt;
          car.pitch = THREE.MathUtils.clamp(car.pitch + car.pitchVel * dt, -0.28, 0.28);
          car.rollVel += ((tgtRoll - car.roll) * 65 - car.rollVel * 8.5) * dt;
          car.roll = THREE.MathUtils.clamp(car.roll + car.rollVel * dt, -0.28, 0.28);

          car.mesh.position.set(car.x, carY, car.z);
          car.mesh.rotation.y = car.yaw;
          car.bodyPivot.rotation.set(car.pitch, 0, car.roll);
          car.wheels.forEach((w) => {
            w.rotation.x += car.currentSpeed * dt * 2.4;
          });
        }

        // Update Parked Cars (shunt impulse, wall safety & suspension wobble)
        for (const pc of world.parkedCars) {
          if (pc.isPlayerControlled) continue;
          if (
            Math.hypot(pc.vx, pc.vz) > 0.02 ||
            Math.abs(pc.angVelY) > 0.01 ||
            Math.abs(pc.pitch) > 0.002 ||
            Math.abs(pc.roll) > 0.002 ||
            Math.abs(pc.pitchVel) > 0.01 ||
            Math.abs(pc.rollVel) > 0.01
          ) {
            const candX = pc.x + pc.vx * dt;
            if (!carStaticCollidesAt(candX, pc.z, pc)) pc.x = candX;
            else pc.vx = -pc.vx * 0.3;

            const candZ = pc.z + pc.vz * dt;
            if (!carStaticCollidesAt(pc.x, candZ, pc)) pc.z = candZ;
            else pc.vz = -pc.vz * 0.3;

            pc.yaw += pc.angVelY * dt;
            const damp = Math.exp(-5.6 * dt);
            pc.vx *= damp;
            pc.vz *= damp;
            pc.angVelY *= damp;

            pc.pitchVel += ((0 - pc.pitch) * 72 - pc.pitchVel * 8.5) * dt;
            pc.pitch = THREE.MathUtils.clamp(pc.pitch + pc.pitchVel * dt, -0.26, 0.26);
            pc.rollVel += ((0 - pc.roll) * 72 - pc.rollVel * 8.5) * dt;
            pc.roll = THREE.MathUtils.clamp(pc.roll + pc.rollVel * dt, -0.26, 0.26);

            const pcY = world.groundHeightAt(pc.x, pc.z, false);
            pc.mesh.position.set(pc.x, pcY, pc.z);
            pc.mesh.rotation.y = pc.yaw;
            pc.bodyPivot.rotation.set(pc.pitch, 0, pc.roll);
          }
        }

        // Step Dynamic Small World Objects (Cones, Trash Cans, Crates, Barrels, Hydrants, Patio Tables)
        const playerVx = (playerX - prevPlayerX) / Math.max(dt, 0.008);
        const playerVz = (playerZ - prevPlayerZ) / Math.max(dt, 0.008);
        prevPlayerX = playerX;
        prevPlayerZ = playerZ;

        stepDynamicProps(
          world.dynamicProps,
          dt,
          world.groundHeightAt,
          world.surfaceColliders,
          world.treeHash,
          van,
          vanPhys,
          world.trafficCars,
          {
            x: playerX,
            y: playerY,
            z: playerZ,
            vx: playerVx,
            vz: playerVz,
            inVehicle,
            isUnderground,
          },
          world.pedestrians,
          (light) => {
            if (vanBumpSoundCooldown <= 0) {
              soundEngine.playPropHit(light);
              vanBumpSoundCooldown = 0.09;
            }
          },
        );

        // Update Gore System (Severed Limbs, Blood Spray, Ground Pools & Tire Marks)
        if (!isUnderground && !inVanInterior && !inBuildingInterior) {
          world.goreSystem.update(dt, world.groundHeightAt, (nx, nz) =>
            npcCollidesAt(nx, nz, true),
          );
        }

        // District Discovery Check (surface & underground)
        const currentDistrict = inVanInterior
          ? getDistrictAt(van.x, van.z, false)
          : inBuildingInterior && activeBuilding
            ? getDistrictAt(activeBuilding.doorX, activeBuilding.doorZ, false)
            : getDistrictAt(playerX, playerZ, isUnderground);

        // Police escape rule:
        // - 1–2 stars: leave the wanted district
        // - 3–5 stars: wait 60s inside waldstueck
        if (!endScreenActive && policeState.wantedLevel > 0) {
          const esc = stepPoliceEscape(policeState, currentDistrict.id, dt);
          if (esc.escaped) {
            hasSeenPlayer = false;
            cleanupExtraPolice();
            showToast('Entkommen! Die Polizei hat die Fahndung abgebrochen.');
            clockHudDirty = true;
          }
        }
        if (
          !inVanInterior &&
          !inBuildingInterior &&
          !progressRef.current.discoveredDistricts.includes(currentDistrict.id)
        ) {
          const updated: SavedProgress = {
            ...progressRef.current,
            discoveredDistricts: [
              ...progressRef.current.discoveredDistricts,
              currentDistrict.id,
            ],
          };
          progressRef.current = updated;
          onProgressRef.current(updated);
          showToast(
            currentDistrict.id === 'kanalisation'
              ? 'Untergrund entdeckt: Kanalisation & Schwarzmarkt!'
              : currentDistrict.wealthLabel
                ? `Stadtteil entdeckt: ${currentDistrict.name} (${currentDistrict.wealthLabel})`
                : `Stadtteil entdeckt: ${currentDistrict.name}`,
          );
          soundEngine.playPickup();
        }

        // Find Closest Interactable
        let closest: InteractablePoint | null = null;
        let closestDist = Infinity;

        if (inVanInterior) {
          const dTable = Math.hypot(playerX - -0.62, playerZ - 0.15);
          const hookZ = THREE.MathUtils.clamp(playerZ, -2.55, 0.25);
          const dHooks = Math.hypot(playerX - 1.12, playerZ - hookZ);
          const dCraft = Math.hypot(playerX - -0.68, playerZ - -2.1);
          const dDoor = Math.hypot(playerX - 0, playerZ - 2.85);

          const vanInteriorCandidates: {
            dist: number;
            point: InteractablePoint;
          }[] = [];
          if (hasTableNpcRef.current && dTable <= 1.85) {
            vanInteriorCandidates.push({
              dist: dTable,
              point: {
                id: 'van-table',
                type: 'van_table',
                title: 'Operationsliege öffnen',
                subtitle: 'NPC auf der Liege anklicken oder Taste drücken',
                district: currentDistrict.id,
                x: -0.62,
                y: -32,
                z: 0.15,
                radius: 1.85,
              },
            });
          }
          if (hookedNpcsRef.current.length > 0 && dHooks <= 1.85) {
            vanInteriorCandidates.push({
              dist: dHooks,
              point: {
                id: 'van-hooks',
                type: 'van_hooks',
                title: `Fleischerhaken öffnen (${hookedNpcsRef.current.length}/${MAX_VAN_HOOKS})`,
                subtitle: hasTableNpcRef.current
                  ? 'Leere zuerst die Operationsliege um umzuladen'
                  : 'Aufgehängten NPC auf die Operationsliege legen',
                district: currentDistrict.id,
                x: 1.12,
                y: -32,
                z: hookZ,
                radius: 1.85,
              },
            });
          }
          if (dCraft <= 1.75) {
            vanInteriorCandidates.push({
              dist: dCraft,
              point: {
                id: 'van-craft',
                type: 'van_craft',
                title: 'Crafting-Table öffnen',
                subtitle: 'Pistole & Schalldämpfer zusammenbauen',
                district: currentDistrict.id,
                x: -0.68,
                y: -32,
                z: -2.1,
                radius: 1.75,
              },
            });
          }
          if (dDoor <= 1.55) {
            vanInteriorCandidates.push({
              dist: dDoor,
              point: {
                id: 'van-exit',
                type: 'van_exit',
                title: 'Van verlassen',
                subtitle: 'Hecktüren nach draußen öffnen',
                district: currentDistrict.id,
                x: 0,
                y: -32,
                z: 2.85,
                radius: 1.55,
              },
            });
          }
          vanInteriorCandidates.sort((a, b) => a.dist - b.dist);
          if (vanInteriorCandidates.length > 0) {
            closest = vanInteriorCandidates[0].point;
          }
        } else if (inBuildingInterior) {
          const interiorCandidates: Array<{ dist: number; point: InteractablePoint }> = [];
          const exitP = world.buildingInteriors.exitPos;
          const lootP = world.buildingInteriors.lootPos;
          const dExit = Math.hypot(playerX - exitP.x, playerZ - exitP.z);
          if (Math.abs(playerY - exitP.y) < 1.8 && dExit <= 1.95) {
            interiorCandidates.push({
              dist: dExit,
              point: {
                id: 'building-exit',
                type: 'building_exit',
                title: `${activeBuilding?.name ?? 'Gebäude'} verlassen`,
                subtitle: 'Zurück nach draußen auf die Straße',
                district: currentDistrict.id,
                x: exitP.x,
                y: exitP.y,
                z: exitP.z,
                radius: 1.95,
              },
            });
          }
          if (
            activeBuilding &&
            !activeBuilding.isPublic &&
            !lootedHomes.has(activeBuilding.id)
          ) {
            const dLoot = Math.hypot(playerX - lootP.x, playerZ - lootP.z);
            if (Math.abs(playerY - lootP.y) < 1.8 && dLoot <= 2.05) {
              interiorCandidates.push({
                dist: dLoot,
                point: {
                  id: `loot-${activeBuilding.id}`,
                  type: 'building_loot',
                  title: `Bargeld einstecken (+$${activeBuilding.lootCash ?? 90})`,
                  subtitle: `Verstecktes Geld in ${activeBuilding.name}`,
                  district: currentDistrict.id,
                  x: lootP.x,
                  y: lootP.y,
                  z: lootP.z,
                  radius: 2.05,
                },
              });
            }
          }
          if (activeBuilding && !activeBuilding.isPublic && activeBuilding.template === 'home') {
            const fridgeP = world.buildingInteriors.fridgePos;
            if (!lootedFridges.has(activeBuilding.id) && Math.abs(playerY - fridgeP.y) < 1.8) {
              const dFridge = Math.hypot(playerX - fridgeP.x, playerZ - fridgeP.z);
              if (dFridge <= 1.95) {
                interiorCandidates.push({
                  dist: dFridge,
                  point: {
                    id: `fridge-${activeBuilding.id}`,
                    type: 'house_fridge',
                    title: `Kühlschrank öffnen (+${FRIDGE_BEER_COUNT} Bier)`,
                    subtitle: 'Gekühltes Bier mitnehmen (+40 HP pro Flasche)',
                    district: currentDistrict.id,
                    x: fridgeP.x,
                    y: fridgeP.y,
                    z: fridgeP.z,
                    radius: 1.95,
                  },
                });
              }
            }
            const shelfP = world.buildingInteriors.shelfCashPos;
            if (!lootedShelfCash.has(activeBuilding.id) && Math.abs(playerY - shelfP.y) < 1.8) {
              const dShelf = Math.hypot(playerX - shelfP.x, playerZ - shelfP.z);
              if (dShelf <= 1.95) {
                const shelfCash = getHouseShelfCashAmount(
                  getHouseWealthTier(activeBuilding.district),
                  activeBuilding.houseIndex ?? 0,
                );
                interiorCandidates.push({
                  dist: dShelf,
                  point: {
                    id: `shelf-cash-${activeBuilding.id}`,
                    type: 'house_shelf_cash',
                    title: `Geld vom Regal nehmen (+$${shelfCash})`,
                    subtitle: `Scheine in ${activeBuilding.name}`,
                    district: currentDistrict.id,
                    x: shelfP.x,
                    y: shelfP.y,
                    z: shelfP.z,
                    radius: 1.95,
                  },
                });
              }
            }
            const carriedValCount = (progressRef.current.valuables ?? []).length;
            const remainingVals = getRemainingHouseValuables(activeBuilding);
            for (const spawn of remainingVals) {
              if (Math.abs(playerY - spawn.y) >= 1.8) continue;
              const dVal = Math.hypot(playerX - spawn.x, playerZ - spawn.z);
              if (dVal <= 1.85) {
                interiorCandidates.push({
                  dist: dVal,
                  point: {
                    id: spawn.uid,
                    type: 'house_valuable',
                    title: `${spawn.item.name} mitnehmen ($${spawn.item.value})`,
                    subtitle:
                      carriedValCount >= MAX_STOLEN_VALUABLES
                        ? `Inventar voll (${carriedValCount}/${MAX_STOLEN_VALUABLES}) — bei Marco verkaufen`
                        : `${spawn.slotLabel} · Beute ${carriedValCount}/${MAX_STOLEN_VALUABLES}`,
                    district: currentDistrict.id,
                    x: spawn.x,
                    y: spawn.y,
                    z: spawn.z,
                    radius: 1.85,
                  },
                });
              }
            }
            const activeMarco = progressRef.current.marcoContract?.activeContract;
            if (
              activeMarco &&
              activeMarco.status === 'accepted' &&
              activeMarco.targetDoorId === activeBuilding.id
            ) {
              const spot = getContractHidingSpot(activeMarco.id);
              if (Math.abs(playerY - spot.interactY) < 1.8) {
                const dContract = Math.hypot(
                  playerX - spot.interactX,
                  playerZ - spot.interactZ,
                );
                if (dContract <= 1.75) {
                  interiorCandidates.push({
                    dist: dContract,
                    point: {
                      id: activeMarco.id,
                      type: 'house_contract_item',
                      title: `${activeMarco.itemName} einstecken`,
                      subtitle: `Marco-Auftrag · ${spot.label} (+$${activeMarco.reward})`,
                      district: currentDistrict.id,
                      x: spot.interactX,
                      y: spot.interactY,
                      z: spot.interactZ,
                      radius: 1.75,
                    },
                  });
                }
              }
            }
          }
          interiorCandidates.sort((a, b) => a.dist - b.dist);
          if (interiorCandidates.length > 0) {
            closest = interiorCandidates[0].point;
          }
        } else if (inVehicle) {
          if (!activeCar && !vanUnderground && Math.hypot(van.x - 99, van.z - 54) < 9.5) {
            closest = {
              id: 'harbor-drive-in',
              type: 'sewer_enter',
              title: 'Offener Container · Auto-Fahrstuhl',
              subtitle: 'Mit dem Van direkt in den offenen Container fahren',
              district: currentDistrict.id,
              x: 100,
              y: 0,
              z: 54,
              radius: 9.5,
            };
          } else if (!activeCar && vanUnderground && Math.hypot(van.x - 24.5, van.z - -62) < 6.5) {
            closest = {
              id: 'harbor-drive-out',
              type: 'sewer_exit',
              title: 'Ausfahrt zum Hafen-Container',
              subtitle: 'Mit dem Auto-Fahrstuhl nach oben fahren',
              district: currentDistrict.id,
              x: 24.5,
              y: -14,
              z: -62,
              radius: 6.5,
            };
          }
        } else {
          for (const item of world.staticInteractables) {
            const itemUnderground = item.y < -5;
            if (itemUnderground !== isUnderground) continue;
            const dItem = Math.hypot(playerX - item.x, playerZ - item.z);
            if (dItem <= item.radius && dItem < closestDist) {
              closest = item;
              closestDist = dItem;
            }
          }

          if (!isUnderground) {
            // Unconscious NPC or dismembered Torso pickup candidate
            if (!carriedPed) {
              for (const ped of world.pedestrians) {
                if (ped.state !== 'knocked_out' && ped.state !== 'dismembered') continue;
                const dPed = Math.hypot(playerX - ped.x, playerZ - ped.z);
                if (dPed <= 2.4 && dPed < closestDist) {
                  const isTorso = isBodyDismembered(ped.severedLimbs);
                  const tierLabel = WEALTH_TIER_LABELS[ped.wealthClass];
                  closest = {
                    id: ped.id,
                    type: 'npc_knocked',
                    title: isTorso
                      ? `${ped.name} (${tierLabel} · Torso) aufheben`
                      : `${ped.name} (${tierLabel}) aufheben`,
                    subtitle: 'Zum Schwarzen Van tragen & Organe entnehmen',
                    district: currentDistrict.id,
                    x: ped.x,
                    y: 0,
                    z: ped.z,
                    radius: 2.4,
                  };
                  closestDist = dPed;
                }
              }
            }
          }

          // Rear cargo doors vs Front cab of Black Van (works both above ground and inside Schwarzmarkt bay!)
          if (vanUnderground === isUnderground) {
            const rearX = van.x - Math.sin(van.yaw) * 2.85;
            const rearZ = van.z - Math.cos(van.yaw) * 2.85;
            const cabX = van.x + Math.sin(van.yaw) * 1.25;
            const cabZ = van.z + Math.cos(van.yaw) * 1.25;
            const dRear = Math.hypot(playerX - rearX, playerZ - rearZ);
            const dCab = Math.hypot(playerX - cabX, playerZ - cabZ);

            if (carriedPed && (dRear <= 3.6 || dCab <= 3.6)) {
              const isTorso = isBodyDismembered(carriedPed.severedLimbs);
              const tableBusy = hasTableNpcRef.current;
              const hookCount = hookedNpcsRef.current.length;
              const canHook = hookCount < MAX_VAN_HOOKS;
              closest = {
                id: 'van-rear',
                type: 'van_rear',
                title: !tableBusy
                  ? isTorso
                    ? 'Torso auf Liege laden'
                    : 'NPC auf Liege laden'
                  : canHook
                    ? isTorso
                      ? 'Torso an Fleischerhaken hängen'
                      : 'NPC an Fleischerhaken hängen'
                    : `Van voll (Liege + ${MAX_VAN_HOOKS}/${MAX_VAN_HOOKS} Haken)`,
                subtitle: !tableBusy
                  ? 'Danach nochmal drücken um in den Van zu steigen'
                  : canHook
                    ? `Liege belegt — Haken ${hookCount + 1}/${MAX_VAN_HOOKS} (danach nochmal drücken)`
                    : 'Entnimm zuerst Organe im Laderaum',
                district: currentDistrict.id,
                x: rearX,
                y: isUnderground ? -14 : 0,
                z: rearZ,
                radius: 3.6,
              };
            } else if (!carriedPed && dRear <= 2.45 && dRear < dCab) {
              closest = {
                id: 'van-rear',
                type: 'van_rear',
                title: 'Hinten in den Van steigen',
                subtitle: 'Laderaum (First-Person) betreten',
                district: currentDistrict.id,
                x: rearX,
                y: isUnderground ? -14 : 0,
                z: rearZ,
                radius: 2.45,
              };
            } else if (!carriedPed && dCab <= 3.3 && dCab < closestDist) {
              closest = {
                id: 'van-cab',
                type: 'van_cab',
                title: 'Schwarzer Van fahren',
                subtitle: isUnderground
                  ? 'Einsteigen & zum Hafen-Ausgang fahren'
                  : 'Einsteigen & durch Oakbridge fahren',
                district: currentDistrict.id,
                x: cabX,
                y: isUnderground ? -14 : 0,
                z: cabZ,
                radius: 3.3,
              };
              closestDist = dCab;
            }
          }

          // Parked cars & GTA-style traffic carjacking on surface (when not carrying an NPC)
          if (!isUnderground && !carriedPed) {
            for (const pc of world.parkedCars) {
              const d = Math.hypot(playerX - pc.x, playerZ - pc.z);
              const act = resolveVehicleStealAction({
                isParked: true,
                hasDriver: false,
                distanceMeters: d,
                vehicleSpeedAbs: Math.abs(pc.speed),
              });
              if (act === 'enter_parked' && d < closestDist) {
                closest = {
                  id: pc.id,
                  type: 'car_enter',
                  title: `${pc.carName} stehlen`,
                  subtitle: pc.isPolice
                    ? 'Polizeiwagen kurzschließen & losfahren'
                    : 'Geparktes Auto einsteigen & losfahren',
                  district: currentDistrict.id,
                  x: pc.x,
                  y: 0,
                  z: pc.z,
                  radius: 3.3,
                };
                closestDist = d;
              }
            }
            for (const tc of world.trafficCars) {
              const d = Math.hypot(playerX - tc.x, playerZ - tc.z);
              const act = resolveVehicleStealAction({
                isParked: !tc.hasDriver,
                hasDriver: tc.hasDriver,
                distanceMeters: d,
                vehicleSpeedAbs: Math.abs(tc.currentSpeed),
              });
              if (act !== 'none' && d < closestDist) {
                closest = {
                  id: tc.id,
                  type: act === 'carjack_driver' ? 'car_hijack' : 'car_enter',
                  title:
                    act === 'carjack_driver'
                      ? `Fahrer rausziehen · ${tc.carName} stehlen`
                      : `${tc.carName} fahren`,
                  subtitle:
                    act === 'carjack_driver'
                      ? `${tc.driverName} auf die Straße zerren & abhauen`
                      : 'Gestohlenes Fahrzeug weiterfahren',
                  district: currentDistrict.id,
                  x: tc.x,
                  y: 0,
                  z: tc.z,
                  radius: 3.85,
                };
                closestDist = d;
              }
            }
          }

          // Enterable public buildings (free) & private homes (crowbar required)
          if (!isUnderground && !carriedPed) {
            const crowbarUses = getCrowbarUsesLeft(
              progressRef.current.ownedWeapons,
              progressRef.current.ownedUpgrades,
              progressRef.current.crowbarUsesLeft,
            );
            const hasCrowbar = forceCrowbarUrl || crowbarUses > 0;
            for (const door of world.buildingDoors) {
              const d = Math.hypot(playerX - door.doorX, playerZ - door.doorZ);
              if (d <= 2.65 && d < closestDist) {
                const action = resolveBuildingDoorAction(
                  door,
                  hasCrowbar,
                  unlockedHomes.has(door.id),
                );
                const title =
                  action === 'enter'
                    ? `${door.name} betreten`
                    : action === 'break_in'
                      ? `${door.name} aufbrechen (Brecheisen)`
                      : `${door.name} verschlossen`;
                const subtitle =
                  action === 'enter'
                    ? door.isPublic
                      ? 'Öffentliches Gebäude · Frei zugänglich'
                      : 'Aufgebrochenes Privathaus betreten'
                    : action === 'break_in'
                      ? forceCrowbarUrl
                        ? 'Mit dem Brecheisen einbrechen & durchsuchen'
                        : `Brecheisen nutzen (${crowbarUses}/${CROWBAR_MAX_USES} Nutzung · geht dabei kaputt)`
                      : 'Brecheisen ($300) bei Viktor im Schwarzmarkt kaufen';
                closest = {
                  id: door.id,
                  type: 'building_enter',
                  title,
                  subtitle,
                  district: door.district,
                  x: door.doorX,
                  y: world.groundHeightAt(door.doorX, door.doorZ, false),
                  z: door.doorZ,
                  radius: 2.65,
                };
                closestDist = d;
              }
            }
          }
        }

        if (effInteractPressed) {
          effInteractPressed = false;
          if (inVehicle && activeCar) {
            const exitingCar = activeCar;
            inVehicle = false;
            activeCar = null;
            exitingCar.isPlayerControlled = false;
            exitingCar.steerAngle = 0;
            if (Math.hypot(carPhys.vx, carPhys.vz) < 2.2) {
              carPhys.vx = 0;
              carPhys.vz = 0;
              exitingCar.speed = 0;
              if ('currentSpeed' in exitingCar) exitingCar.currentSpeed = 0;
            }
            exitingCar.vx = carPhys.vx;
            exitingCar.vz = carPhys.vz;
            if (exitingCar.headLightMat) exitingCar.headLightMat.emissiveIntensity = 0.1;
            if (exitingCar.tailLightMat) exitingCar.tailLightMat.emissiveIntensity = 0.12;
            attachHeadlightTo(world.playerVan.mesh, 2.35);
            const exitPos = findSafeCarExitPos(exitingCar);
            playerX = exitPos[0];
            playerZ = exitPos[1];
            playerY = world.groundHeightAt(playerX, playerZ, false);
            playerVelY = 0;
            isGrounded = true;
            prevPlayerX = playerX;
            prevPlayerZ = playerZ;
            agent47.root.visible = true;
            agent47.root.position.set(playerX, playerY, playerZ);
            soundEngine.playDoorLatch();
            showToast(`${exitingCar.carName} abgestellt`);
          } else if (inVehicle) {
            inVehicle = false;
            van.steerAngle = 0;
            for (const fw of van.frontWheels) fw.rotation.y = 0;
            if (Math.hypot(vanPhys.vx, vanPhys.vz) < 2.0) {
              vanPhys.vx = 0;
              vanPhys.vz = 0;
              van.speed = 0;
            }
            setVanHeadlights(false);
            const exitPos = findSafeVanExitPos('cab', isUnderground);
            playerX = exitPos[0];
            playerZ = exitPos[1];
            playerY = world.groundHeightAt(playerX, playerZ, isUnderground);
            playerVelY = 0;
            isGrounded = true;
            prevPlayerX = playerX;
            prevPlayerZ = playerZ;
            agent47.root.visible = true;
            agent47.root.position.set(playerX, playerY, playerZ);
            soundEngine.playDoorLatch();
            showToast('Ausgestiegen — dein Schwarzer Van bleibt hier geparkt');
          } else if (closest) {
            if (closest.type === 'van_table') {
              onOpenTableInventoryRef.current();
            } else if (closest.type === 'van_hooks') {
              onOpenHooksModalRef.current();
            } else if (closest.type === 'van_craft') {
              onOpenCraftingTableRef.current();
            } else if (closest.type === 'van_exit') {
              setEnvironmentLayer(vanUnderground ? 'underground' : 'surface');
              const exitPos = findSafeVanExitPos('rear', vanUnderground);
              playerX = exitPos[0];
              playerZ = exitPos[1];
              playerY = world.groundHeightAt(playerX, playerZ, vanUnderground);
              playerVelY = 0;
              isGrounded = true;
              prevPlayerX = playerX;
              prevPlayerZ = playerZ;
              playerYaw = van.yaw + Math.PI;
              camYaw = playerYaw;
              camPitch = 0.28;
              agent47.root.visible = true;
              agent47.root.position.set(playerX, playerY, playerZ);
              soundEngine.playDoorLatch();
              showToast('Van-Laderaum verlassen');
            } else if (closest.type === 'van_rear') {
              if (carriedPed) {
                const isTorso = isBodyDismembered(carriedPed.severedLimbs);
                const bodyLabel = isTorso ? `Torso (${carriedPed.name})` : carriedPed.name;
                const markCarriedPedLoaded = (ped: WorldPedestrian) => {
                  ped.state = 'done';
                  if (!ped.isShopWorker) {
                    ped.respawnTimer = 26;
                  } else if (!ped.respawnActive || ped.respawnTimer <= 0) {
                    ped.respawnActive = true;
                    ped.respawnTimer = SHOP_WORKER_RESPAWN_SEC;
                  }
                  ped.rig.root.visible = false;
                };

                if (!hasTableNpcRef.current) {
                  onPlaceNpcOnTableRef.current(
                    carriedPed.name,
                    carriedPed.organs,
                    { ...carriedPed.severedLimbs },
                    carriedPed.rig.style,
                    carriedPed.wealthClass,
                  );
                  applyNpcStyleToRig(world.tableNpcRig, carriedPed.rig.style);
                  syncCharacterDismemberment(world.tableNpcRig, carriedPed.severedLimbs, false);
                  world.tableNpcGroup.visible = true;
                  markCarriedPedLoaded(carriedPed);
                  carriedPed = null;
                  soundEngine.playDoorLatch();
                  showToast(
                    `${bodyLabel} auf Operationsliege geladen — nochmal [${formatKeyCode(kb.interact)}] zum Einsteigen`,
                  );
                } else if (hookedNpcsRef.current.length < MAX_VAN_HOOKS) {
                  const nextHookIdx = hookedNpcsRef.current.length + 1;
                  onHangNpcOnHookRef.current(
                    carriedPed.name,
                    carriedPed.organs,
                    { ...carriedPed.severedLimbs },
                    carriedPed.rig.style,
                    carriedPed.wealthClass,
                  );
                  markCarriedPedLoaded(carriedPed);
                  carriedPed = null;
                  soundEngine.playDoorLatch();
                  showToast(
                    `Liege belegt — ${bodyLabel} am Fleischerhaken (${nextHookIdx}/${MAX_VAN_HOOKS}) aufgehängt · nochmal [${formatKeyCode(kb.interact)}] zum Einsteigen`,
                  );
                } else {
                  showToast(
                    `Van ist voll (Liege + ${MAX_VAN_HOOKS}/${MAX_VAN_HOOKS} Fleischerhaken belegt) — erst Organe entnehmen!`,
                  );
                }
              } else {
                setEnvironmentLayer('van_interior');
                playerX = 0;
                playerY = -32;
                playerZ = 2.35;
                camYaw = Math.PI;
                camPitch = 0.14;
                agent47.root.visible = false;
                soundEngine.playDoorLatch();
                showToast('Laderaum betreten — klicke auf Liege, Haken oder Crafting-Table');
              }
            } else if (closest.type === 'van_cab') {
              activeCar = null;
              inVehicle = true;
              inputRef.current.crouch = false;
              agent47.root.visible = false;
              attachHeadlightTo(world.playerVan.mesh, 2.35);
              setVanHeadlights(true);
              camYaw = van.yaw;
              soundEngine.playDoorLatch();
              showToast(
                `Schwarzer Van gestartet — [${formatKeyCode(kb.interact)}] zum Aussteigen`,
              );
            } else if (closest.type === 'car_enter' || closest.type === 'car_hijack') {
              const targetParked = world.parkedCars.find((c) => c.id === closest!.id);
              const targetTraffic = world.trafficCars.find((c) => c.id === closest!.id);
              const target = targetParked ?? targetTraffic;
              if (target) {
                const wasHijacked = target.hijacked;
                if (targetTraffic && targetTraffic.hasDriver) {
                  spawnEjectedDriver(targetTraffic);
                  targetTraffic.hasDriver = false;
                  targetTraffic.hijacked = true;
                  targetTraffic.stunTimer = 0;
                  showToast(
                    `${targetTraffic.driverName} rausgezogen — ${targetTraffic.carName} gestohlen!`,
                  );
                } else {
                  target.hijacked = true;
                  showToast(
                    `${target.carName} gestohlen — [${formatKeyCode(kb.interact)}] zum Aussteigen`,
                  );
                }
                if (target.isPolice && !wasHijacked) {
                  const curDist = getDistrictAt(target.x, target.z, isUnderground);
                  const theftRes = registerPoliceCarTheft(policeState, curDist.id);
                  lastPlayerSeenX = target.x;
                  lastPlayerSeenZ = target.z;
                  hasSeenPlayer = true;
                  clockHudDirty = true;
                  if (theftRes.wantedChanged) {
                    showToast(
                      `FAHNDUNG: ${theftRes.newLevel} Sterne! Polizei-Auto gestohlen!`,
                    );
                  }
                }
                target.isPlayerControlled = true;
                activeCar = target;
                inVehicle = true;
                inputRef.current.crouch = false;
                agent47.root.visible = false;
                carPhys.vx = target.vx * 0.2;
                carPhys.vz = target.vz * 0.2;
                carPhys.angVelY = 0;
                carPhys.chassisY = world.groundHeightAt(target.x, target.z, false);
                carPhys.chassisVelY = 0;
                carPhys.pitch = 0;
                carPhys.pitchVel = 0;
                carPhys.roll = 0;
                carPhys.rollVel = 0;
                carPhys.wheelLift = [0, 0, 0, 0];
                attachHeadlightTo(target.mesh, 2.05);
                camYaw = target.yaw;
                soundEngine.playDoorLatch();
              }
            } else if (closest.type === 'npc_knocked') {
              const ped = world.pedestrians.find((p) => p.id === closest!.id);
              if (ped) {
                const isTorso = isBodyDismembered(ped.severedLimbs);
                ped.state = 'carried';
                carriedPed = ped;
                soundEngine.playDoorLatch();
                showToast(
                  isTorso
                    ? `Torso (${ped.name}) wird getragen — bringe ihn hinten zum Schwarzen Van`
                    : `${ped.name} wird getragen — bringe ihn hinten zum Schwarzen Van`,
                );
              }
            } else if (closest.type === 'sewer_enter' && closest.targetSpawn) {
              const sp = closest.targetSpawn;
              playerX = sp.x;
              playerY = sp.y;
              playerZ = sp.z;
              playerYaw = sp.yaw;
              camYaw = sp.yaw;
              playerVelY = 0;
              setEnvironmentLayer('underground');
              soundEngine.playSewerTransition();
              showToast(
                closest.id === 'harbor-bm-door'
                  ? 'Über den geheimen Hafen-Container in den Schwarzmarkt gefahren'
                  : 'Abgestiegen in die Kanalisation — folge dem Tunnel zum Schwarzmarkt',
              );
            } else if (closest.type === 'sewer_exit' && closest.targetSpawn) {
              const sp = closest.targetSpawn;
              playerX = sp.x;
              playerY = sp.y;
              playerZ = sp.z;
              playerYaw = sp.yaw;
              camYaw = sp.yaw;
              playerVelY = 0;
              setEnvironmentLayer('surface');
              soundEngine.playSewerTransition();
              showToast(`Zurück an der Oberfläche (${closest.title.replace('Ausgang: ', '')})`);
            } else if (closest.type === 'organ_buyer') {
              onOpenOrganBuyerRef.current();
            } else if (closest.type === 'fence_dealer') {
              onOpenFenceDealerRef.current();
            } else if (closest.type === 'weapon_dealer') {
              onOpenWeaponDealerRef.current();
            } else if (closest.type === 'gas_shop' || closest.type === 'auto_shop') {
              const shopWorker = closest.workerId
                ? world.pedestrians.find((p) => p.id === closest!.workerId)
                : undefined;
              if (shopWorker && !isShopWorkerAvailable(shopWorker.state)) {
                const rem = Math.max(
                  1,
                  Math.ceil(shopWorker.respawnTimer || SHOP_WORKER_RESPAWN_SEC),
                );
                showToast(
                  shopWorker.state === 'carried'
                    ? `${shopWorker.name} wird getragen — Respawn nach Ablage in 60s`
                    : `${shopWorker.name} wurde ausgeschaltet — Respawn in ${rem}s`,
                );
              } else if (closest.type === 'gas_shop') {
                onOpenGasShopRef.current(closest.id, closest.shopLabel ?? closest.title);
              } else {
                onOpenAutoShopRef.current();
              }
            } else if (closest.type === 'building_enter') {
              const door = world.buildingDoors.find((b) => b.id === closest!.id);
              if (door) {
                const hasCrowbar =
                  forceCrowbarUrl ||
                  isCrowbarOwned(
                    progressRef.current.ownedWeapons,
                    progressRef.current.ownedUpgrades,
                    progressRef.current.crowbarUsesLeft,
                  );
                const action = resolveBuildingDoorAction(
                  door,
                  hasCrowbar,
                  unlockedHomes.has(door.id),
                );
                if (action === 'locked') {
                  showToast(
                    `${door.name} verschlossen — kaufe das Brecheisen ($300) bei Viktor im Schwarzmarkt`,
                  );
                } else {
                  if (action === 'break_in') {
                    unlockedHomes.add(door.id);
                    if (!forceCrowbarUrl) {
                      const useRes = consumeCrowbarUse({
                        ownedWeapons: progressRef.current.ownedWeapons,
                        ownedUpgrades: progressRef.current.ownedUpgrades,
                        crowbarUsesLeft: progressRef.current.crowbarUsesLeft,
                      });
                      const updated: SavedProgress = {
                        ...progressRef.current,
                        ownedWeapons: useRes.ownedWeapons,
                        ownedUpgrades: useRes.ownedUpgrades,
                        crowbarUsesLeft: useRes.usesLeft,
                      };
                      progressRef.current = updated;
                      onProgressRef.current(updated);
                      if (useRes.broken) {
                        showToast(
                          `${door.name} aufgebrochen — dein Brecheisen ist zerbrochen!`,
                        );
                      } else {
                        showToast(
                          `${door.name} aufgebrochen! (Brecheisen: ${useRes.usesLeft}/${CROWBAR_MAX_USES} übrig)`,
                        );
                      }
                    } else {
                      showToast(`${door.name} mit dem Brecheisen aufgebrochen!`);
                    }
                  } else {
                    showToast(`${door.name} betreten`);
                  }
                  activeBuilding = door;
                  refreshHomeInterior(door);
                  setEnvironmentLayer('building_interior');
                  const sp = world.buildingInteriors.spawnPos;
                  playerX = sp.x;
                  playerY = sp.y;
                  playerZ = sp.z;
                  playerYaw = Math.PI;
                  camYaw = Math.PI;
                  camPitch = 0.08;
                  agent47.root.visible = false;
                  soundEngine.playDoorLatch();
                }
              }
            } else if (closest.type === 'building_loot') {
              if (activeBuilding && !lootedHomes.has(activeBuilding.id)) {
                const amount = activeBuilding.lootCash ?? 90;
                lootedHomes.add(activeBuilding.id);
                const updated: SavedProgress = {
                  ...progressRef.current,
                  cash: progressRef.current.cash + amount,
                };
                progressRef.current = updated;
                onProgressRef.current(updated);
                refreshHomeInterior(activeBuilding);
                soundEngine.playPickup();
                showToast(`+$${amount} aus ${activeBuilding.name} gestohlen!`);
              }
            } else if (closest.type === 'house_fridge') {
              if (activeBuilding && !lootedFridges.has(activeBuilding.id)) {
                lootedFridges.add(activeBuilding.id);
                const prevBeer = progressRef.current.consumables['item-beer'] ?? 0;
                const updated: SavedProgress = {
                  ...progressRef.current,
                  consumables: {
                    ...progressRef.current.consumables,
                    'item-beer': prevBeer + FRIDGE_BEER_COUNT,
                  },
                };
                progressRef.current = updated;
                onProgressRef.current(updated);
                refreshHomeInterior(activeBuilding);
                soundEngine.playPickup();
                showToast(`+${FRIDGE_BEER_COUNT} Bier aus dem Kühlschrank genommen!`);
              }
            } else if (closest.type === 'house_shelf_cash') {
              if (activeBuilding && !lootedShelfCash.has(activeBuilding.id)) {
                const amount = getHouseShelfCashAmount(
                  getHouseWealthTier(activeBuilding.district),
                  activeBuilding.houseIndex ?? 0,
                );
                lootedShelfCash.add(activeBuilding.id);
                const updated: SavedProgress = {
                  ...progressRef.current,
                  cash: progressRef.current.cash + amount,
                };
                progressRef.current = updated;
                onProgressRef.current(updated);
                refreshHomeInterior(activeBuilding);
                soundEngine.playPickup();
                showToast(`+$${amount} vom Regal genommen!`);
              }
            } else if (closest.type === 'house_valuable') {
              if (activeBuilding) {
                const remainingVals = getRemainingHouseValuables(activeBuilding);
                const spawn = remainingVals.find((v) => v.uid === closest!.id);
                if (spawn) {
                  const res = addStolenValuable(progressRef.current.valuables ?? [], spawn.item);
                  if (!res.ok) {
                    showToast(
                      `Inventar voll (${MAX_STOLEN_VALUABLES}/${MAX_STOLEN_VALUABLES}) — verkaufe Sachen bei Marco im Schwarzmarkt!`,
                    );
                  } else {
                    lootedValuableIds.add(spawn.uid);
                    const updated: SavedProgress = {
                      ...progressRef.current,
                      valuables: res.valuables,
                    };
                    progressRef.current = updated;
                    onProgressRef.current(updated);
                    refreshHomeInterior(activeBuilding);
                    soundEngine.playPickup();
                    showToast(
                      `${spawn.item.name} eingesteckt ($${spawn.item.value}) · Beute ${res.valuables.length}/${MAX_STOLEN_VALUABLES}`,
                    );
                  }
                }
              }
            } else if (closest.type === 'house_contract_item') {
              if (activeBuilding) {
                const curContractState =
                  progressRef.current.marcoContract ?? createInitialMarcoContractState();
                const res = collectMarcoContractItem(curContractState, activeBuilding.id);
                if (res.ok) {
                  const updated: SavedProgress = {
                    ...progressRef.current,
                    marcoContract: res.state,
                  };
                  progressRef.current = updated;
                  onProgressRef.current(updated);
                  refreshHomeInterior(activeBuilding);
                  soundEngine.playPickup();
                  showToast(
                    `${res.itemName} gesichert! Bring es jetzt zurück zu Marco im Schwarzmarkt.`,
                  );
                }
              }
            } else if (closest.type === 'building_exit') {
              const exitBuilding = activeBuilding;
              activeBuilding = null;
              setEnvironmentLayer('surface');
              if (exitBuilding) {
                const fwdX = Math.sin(exitBuilding.exitYaw);
                const fwdZ = Math.cos(exitBuilding.exitYaw);
                const rightX = Math.cos(exitBuilding.exitYaw);
                const rightZ = -Math.sin(exitBuilding.exitYaw);
                let ex = exitBuilding.doorX + fwdX * 0.55;
                let ez = exitBuilding.doorZ + fwdZ * 0.55;
                let foundSafe = false;
                for (const fwdOff of [0.35, 0.9, 1.5, 2.2, 3.0, 4.0]) {
                  for (const latOff of [0, 1.2, -1.2, 2.2, -2.2]) {
                    const cx = exitBuilding.doorX + fwdX * fwdOff + rightX * latOff;
                    const cz = exitBuilding.doorZ + fwdZ * fwdOff + rightZ * latOff;
                    const gy = world.groundHeightAt(cx, cz, false);
                    if (
                      !collidesAt(cx, cz, gy) &&
                      (!collidesAt(cx + fwdX * 0.45, cz + fwdZ * 0.45, gy) ||
                        !collidesAt(cx + rightX * 0.45, cz + rightZ * 0.45, gy) ||
                        !collidesAt(cx - rightX * 0.45, cz - rightZ * 0.45, gy))
                    ) {
                      ex = cx;
                      ez = cz;
                      foundSafe = true;
                      break;
                    }
                  }
                  if (foundSafe) break;
                }
                playerX = ex;
                playerZ = ez;
                playerY = world.groundHeightAt(playerX, playerZ, false);
                // Face toward the building doorway on the sidewalk with camera cleanly outside over the street
                const faceDoorYaw = exitBuilding.exitYaw + Math.PI;
                playerYaw = faceDoorYaw;
                camYaw = faceDoorYaw;
              }
              playerVelY = 0;
              isGrounded = true;
              prevPlayerX = playerX;
              prevPlayerZ = playerZ;
              camPitch = 0.28;
              cameraSnapped = false;
              agent47.root.visible = true;
              agent47.root.position.set(playerX, playerY, playerZ);
              soundEngine.playDoorLatch();
              showToast(`${exitBuilding?.name ?? 'Gebäude'} verlassen`);
            }
            closest = null;
            clockHudDirty = true;
          } else if (carriedPed && !isUnderground) {
            // Drop carried NPC / Torso gently on the ground if nowhere near the van
            const dropX = playerX + Math.sin(playerYaw) * 0.9;
            const dropZ = playerZ + Math.cos(playerYaw) * 0.9;
            const isTorso = isBodyDismembered(carriedPed.severedLimbs);
            carriedPed.x = dropX;
            carriedPed.y = 0.25;
            carriedPed.z = dropZ;
            carriedPed.vx = 0;
            carriedPed.vy = 0;
            carriedPed.vz = 0;
            carriedPed.rotX = -Math.PI * 0.48;
            carriedPed.rotZ = 0;
            carriedPed.staysDown = true;
            carriedPed.state = isTorso ? 'dismembered' : 'knocked_out';
            carriedPed.rig.root.position.set(dropX, 0.25, dropZ);
            carriedPed.rig.root.rotation.order = 'YXZ';
            carriedPed.rig.root.rotation.set(-Math.PI * 0.48, carriedPed.yaw, 0);
            syncCharacterDismemberment(carriedPed.rig, carriedPed.severedLimbs, !isTorso);
            carriedPed = null;
            showToast(isTorso ? 'Torso abgelegt' : 'NPC abgelegt');
          }
        }

        if (toastTimer > 0) {
          toastTimer -= dt;
          if (toastTimer <= 0) toastText = null;
        }

        if (!inVanInterior && !inBuildingInterior) {
          sunLight.position.set(
            playerX + activeLighting.sunPosition.x * 0.55,
            activeLighting.sunPosition.y,
            playerZ + activeLighting.sunPosition.z * 0.55,
          );
          sunLight.target.position.set(playerX, 0, playerZ);
          sunLight.target.updateMatrixWorld();
          if (world.waterTextures[0]) {
            world.waterTextures[0].offset.y = (world.waterTextures[0].offset.y - dt * 0.45) % 1;
          }
          if (world.waterTextures[1]) {
            world.waterTextures[1].offset.x = (world.waterTextures[1].offset.x + dt * 0.08) % 1;
          }
        }

        if (clockHudDirty || elapsed - lastHudEmit > activeProfile.hudUpdateIntervalSec) {
          clockHudDirty = false;
          lastHudEmit = elapsed;
          const vanInAutoShop = isVanInAutoShopBay(van.x, van.z, vanUnderground);
          const routineSummary = summarizeNpcRoutines(
            world.pedestrians
              .filter((p) => !p.isEjectedDriver && p.schedule)
              .map((p) => ({
                phase: p.routinePhase ?? 'working',
                isShiftWorker: Boolean(p.schedule?.isShiftWorker || p.isShopWorker),
                alive: p.state !== 'done' && p.state !== 'dismembered',
              })),
          );
          let nearbyNpcStatus: string | null = null;
          if (!inVehicle && !isUnderground && !inVanInterior && !inBuildingInterior) {
            let bestNpcD = 5.5;
            for (const p of world.pedestrians) {
              if (p.isEjectedDriver || p.state !== 'walking' || !p.rig.root.visible || !p.routinePhase) continue;
              const d = Math.hypot(p.x - playerX, p.z - playerZ);
              if (d < bestNpcD) {
                bestNpcD = d;
                nearbyNpcStatus = p.surrendering
                  ? `${p.name} · Ergibt sich!`
                  : p.callingPolice
                    ? `${p.name} · Ruft Polizei!`
                    : p.hostileToPlayer
                      ? `${p.name} · Wehrt sich!`
                      : p.fleeTimer && p.fleeTimer > 0
                        ? `${p.name} · Flieht!`
                        : `${p.name} · ${getNpcRoutineLabel(p.routinePhase)}`;
              }
            }
          }
          onHudRef.current({
            district: currentDistrict,
            discoveredDistricts: progressRef.current.discoveredDistricts,
            isUnderground,
            vanUnderground,
            vanInAutoShop,
            inVehicle,
            inVanInterior,
            inBuildingInterior,
            activeBuildingName: activeBuilding?.name ?? null,
            inGasStationShop,
            carryingNpc: Boolean(carriedPed),
            tableHasNpc: hasTableNpcRef.current,
            hookedCount: hookedNpcsRef.current.length,
            vehicleSpeedKmh: Math.round(Math.abs(activeCar ? activeCar.speed : van.speed) * 3.6),
            activeVehicleName: activeCar ? activeCar.carName : 'Van',
            activeVehicleIsVan: !activeCar,
            nearbyNpcStatus,
            activeNpcCount: routineSummary.active,
            commutingNpcCount: routineSummary.commuting,
            sleepingNpcCount: routineSummary.sleeping,
            vanX: van.x,
            vanZ: van.z,
            cash: progressRef.current.cash,
            organCount: progressRef.current.organs.length,
            valuableCount: (progressRef.current.valuables ?? []).length,
            valuableMax: MAX_STOLEN_VALUABLES,
            crowbarUsesLeft: getCrowbarUsesLeft(
              progressRef.current.ownedWeapons,
              progressRef.current.ownedUpgrades,
              progressRef.current.crowbarUsesLeft,
            ),
            consumableCount: getTotalConsumableCount(progressRef.current.consumables),
            activeBuffLabel:
              drunkTimer > 0
                ? `Bier · Verschwommen (${Math.ceil(drunkTimer)}s)`
                : speedBuffTimer > 0
                  ? `${speedBuffName} (${Math.ceil(speedBuffTimer)}s)`
                  : smokeTimer > 0
                    ? `Zigarette (${Math.ceil(smokeTimer)}s)`
                    : null,
            equippedWeapon: progressRef.current.equippedWeapon,
            pistolSuppressed:
              progressRef.current.pistolSuppressed &&
              progressRef.current.ownedWeapons.includes('item-suppressor'),
            ownedUpgrades: progressRef.current.ownedUpgrades,
            vanSpikesEquipped: hasActiveVanSpikes(
              progressRef.current.ownedUpgrades,
              progressRef.current.vanSpikesEquipped,
            ),
            nearbyPrompt: (() => {
              if (!closest) return null;
              const closestWorker = closest.workerId
                ? world.pedestrians.find((p) => p.id === closest!.workerId)
                : undefined;
              const workerDown =
                closestWorker !== undefined && !isShopWorkerAvailable(closestWorker.state);
              const sublabel = workerDown
                ? closestWorker.state === 'carried'
                  ? `${closestWorker.name} wird getragen — kein Verkauf`
                  : `${closestWorker.name} ausgeschaltet — Respawn in ${Math.max(1, Math.ceil(closestWorker.respawnTimer || SHOP_WORKER_RESPAWN_SEC))}s`
                : closest.type === 'organ_buyer' && !vanUnderground
                  ? 'Parke deinen Van zuerst im Schwarzmarkt-Lager (Hafen)'
                  : closest.type === 'auto_shop' && !vanInAutoShop
                    ? 'Fahre deinen Van in die Werkstatt-Bucht für Upgrades'
                    : closest.subtitle;
              return {
                id: closest.id,
                label: closest.title,
                sublabel,
                  actionType:
                    closest.type === 'van_cab' ||
                    closest.type === 'van_rear' ||
                    closest.type === 'van_exit'
                      ? 'van'
                      : closest.type === 'car_enter'
                        ? 'car'
                        : closest.type === 'car_hijack'
                          ? 'carjack'
                          : closest.type === 'van_table'
                            ? 'table'
                            : closest.type === 'van_hooks'
                              ? 'hooks'
                              : closest.type === 'van_craft'
                                ? 'craft'
                                : closest.type === 'npc_knocked'
                                  ? 'npc'
                                  : closest.type === 'gas_shop'
                                    ? 'shop'
                                    : closest.type === 'auto_shop'
                                      ? 'auto_shop'
                                      : closest.type === 'building_enter'
                                        ? (() => {
                                            const d = world.buildingDoors.find(
                                              (b) => b.id === closest!.id,
                                            );
                                            if (!d) return 'door';
                                            const act = resolveBuildingDoorAction(
                                              d,
                                              forceCrowbarUrl ||
                                                isCrowbarOwned(
                                                  progressRef.current.ownedWeapons,
                                                  progressRef.current.ownedUpgrades,
                                                  progressRef.current.crowbarUsesLeft,
                                                ),
                                              unlockedHomes.has(d.id),
                                            );
                                            return act === 'locked'
                                              ? 'door_locked'
                                              : act === 'break_in'
                                                ? 'door_crowbar'
                                                : 'door';
                                          })()
                                        : closest.type === 'building_exit'
                                          ? 'door'
                                          : closest.type === 'house_contract_item'
                                            ? 'contract'
                                            : closest.type === 'building_loot' ||
                                                closest.type === 'house_fridge' ||
                                                closest.type === 'house_shelf_cash' ||
                                                closest.type === 'house_valuable'
                                              ? 'loot'
                                              : closest.type === 'fence_dealer'
                                                ? 'fence'
                                                : closest.type === 'organ_buyer' ||
                                                    closest.type === 'weapon_dealer'
                                                  ? 'vendor'
                                                  : 'sewer',
              };
            })(),
            isCrouching,
            isSprinting,
            isAiming,
            aimTargetInSight,
            aimHeadLocked,
            playerX: inVanInterior
              ? van.x
              : inBuildingInterior && activeBuilding
                ? activeBuilding.doorX
                : playerX,
            playerZ: inVanInterior
              ? van.z
              : inBuildingInterior && activeBuilding
                ? activeBuilding.doorZ
                : playerZ,
            playerYaw,
            patrols: world.patrols
              .filter((p) => !p.despawned && p.state === 'walking')
              .map((p) => ({
                id: p.id,
                x: p.x,
                z: p.z,
                yaw: p.yaw,
              })),
            trafficCars: world.trafficCars.map((c) => ({
              id: c.id,
              x: c.x,
              z: c.z,
              yaw: c.yaw,
              color: c.isChasingSpawn ? '#ef4444' : c.colorHex,
            })),
            toastMessage: toastText,
            clock: { ...worldClock },
            police: toPoliceAlertSnapshot(
              policeState,
              extraPoliceCars.length,
              extraPatrols.length,
            ),
            playerHealth,
            playerMaxHealth: PLAYER_MAX_HEALTH,
            damageFlash,
            drunkLevel: drunkIntensity,
          });
        }
      }

      // Smooth FOV transition for over-the-shoulder aiming
      const targetFov = isAiming ? 42 : 58;
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 12, dt);
        camera.updateProjectionMatrix();
      }

      // Camera Update: First-Person inside Van / Building Interiors, Third-Person Orbit / Over-Shoulder Aim outside
      if (inVanInterior || inBuildingInterior) {
        const eyeY = playerY + 1.62;
        camera.position.set(playerX, eyeY, playerZ);
        const lookDist = 3.0;
        _camTarget.set(
          playerX + Math.sin(camYaw) * Math.cos(camPitch) * lookDist,
          eyeY - Math.sin(camPitch) * lookDist,
          playerZ + Math.cos(camYaw) * Math.cos(camPitch) * lookDist,
        );
        camera.lookAt(_camTarget);
      } else {
        const effectiveDist = isUnderground
          ? Math.min(camDist, 4.4)
          : isAiming
            ? 2.15
            : inGasStationShop
              ? Math.min(camDist, 3.7)
              : camDist;
        const effectivePitch = isUnderground
          ? Math.min(camPitch, 0.38)
          : isAiming
            ? THREE.MathUtils.clamp(camPitch, -0.38, 0.24)
            : inGasStationShop
              ? Math.max(camPitch, 0.42)
              : camPitch;
        const horiz = Math.cos(effectivePitch) * effectiveDist;
        const vert = Math.sin(effectivePitch) * effectiveDist;

        const shoulderOffset = isAiming ? 0.72 : 0;
        const offRightX = -Math.cos(camYaw) * shoulderOffset;
        const offRightZ = Math.sin(camYaw) * shoulderOffset;

        const targetHeight = inVehicle
          ? 1.85
          : activeCrouch
            ? 1.15
            : isAiming
              ? 1.5
              : 1.48;
        _camTarget.set(playerX + offRightX, playerY + targetHeight, playerZ + offRightZ);
        const rawCamY = playerY + (inVehicle ? 1.75 : isAiming ? 1.48 : 1.35) + vert;
        const clampedCamY = isUnderground
          ? THREE.MathUtils.clamp(rawCamY, -13.2, -10.2)
          : Math.max(world.groundHeightAt(playerX, playerZ, false) + 0.65, rawCamY);

        _desiredCamPos.set(
          playerX + offRightX - Math.sin(camYaw) * horiz,
          clampedCamY,
          playerZ + offRightZ - Math.cos(camYaw) * horiz,
        );

        // Prevent third-person camera from clipping through containers, ships, seawalls, or buildings
        if (!inVanInterior && !inBuildingInterior) {
          const camColliders = isUnderground ? world.undergroundColliders : world.surfaceColliders;
          const camDx = _desiredCamPos.x - _camTarget.x;
          const camDy = _desiredCamPos.y - _camTarget.y;
          const camDz = _desiredCamPos.z - _camTarget.z;
          const camDist = Math.hypot(camDx, camDy, camDz);
          if (camDist > 0.35 && camColliders.length > 0) {
            const camHit = raycastSurfaceColliders(
              _camTarget,
              { x: camDx / camDist, y: camDy / camDist, z: camDz / camDist },
              camDist,
              camColliders,
              isUnderground ? -20 : 1.4,
              0.25,
            );
            if (camHit) {
              const safeDist = Math.max(0.55, camHit.distance - 0.32);
              const pullFrac = Math.min(1, safeDist / camDist);
              _desiredCamPos.set(
                _camTarget.x + camDx * pullFrac,
                _camTarget.y + camDy * pullFrac,
                _camTarget.z + camDz * pullFrac,
              );
            }
          }
        }

        if (!cameraSnapped) {
          camera.position.copy(_desiredCamPos);
          cameraSnapped = true;
        } else {
          camera.position.lerp(_desiredCamPos, 1 - Math.exp(-(isAiming ? 18 : 14) * dt));
        }
        if (camShake > 0.002) {
          const sx = (Math.random() - 0.5) * camShake * 0.55;
          const sy = (Math.random() - 0.5) * camShake * 0.45;
          const sz = (Math.random() - 0.5) * camShake * 0.55;
          camera.position.x += sx;
          camera.position.y += sy;
          camera.position.z += sz;
          _camTarget.x += sx * 0.5;
          _camTarget.y += sy * 0.5;
          _camTarget.z += sz * 0.5;
        }
        camera.lookAt(_camTarget);
      }

      if (drunkIntensity > 0.001) {
        camera.rotation.z += Math.sin(elapsed * 1.45) * 0.038 * drunkIntensity;
        camera.rotation.x += Math.cos(elapsed * 1.9) * 0.014 * drunkIntensity;
        const blurPx = computeDrunkBlurPx(drunkIntensity, elapsed);
        const filterStr = `blur(${blurPx.toFixed(1)}px) saturate(${(1 + drunkIntensity * 0.18).toFixed(2)})`;
        if (filterStr !== lastDrunkBlurStr) {
          lastDrunkBlurStr = filterStr;
          renderer.domElement.style.filter = filterStr;
          renderer.domElement.style.transform = `scale(${(1 + drunkIntensity * 0.045).toFixed(3)})`;
          drunkFilterActive = true;
        }
      } else if (drunkFilterActive) {
        renderer.domElement.style.filter = '';
        renderer.domElement.style.transform = '';
        drunkFilterActive = false;
        lastDrunkBlurStr = '';
      }

      if (world.skyDome.visible) {
        world.skyDome.position.set(camera.position.x, 0, camera.position.z);
      }

      rainSystem.update(
        camera.position,
        worldClock.isRaining && !isUnderground && !inVanInterior && !inBuildingInterior,
        rainIntensity,
        pausedRef.current ? 0 : dt,
      );

      soundEngine.setListenerPosition(
        playerX,
        playerY,
        playerZ,
        camYaw,
        camPitch,
      );

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const warmupPasses = buildWorldWarmupPasses(isSoftwareGl);
    let warmupIdx = 0;
    const scheduleWarmupNext = (cb: () => void) => {
      if (isSoftwareGl) {
        frameId = window.setTimeout(cb, 16);
      } else {
        frameId = requestAnimationFrame(cb);
      }
    };

    const runWarmupStep = () => {
      if (disposed) return;
      if (warmupIdx >= warmupPasses.length) {
        camera.fov = 58;
        camera.updateProjectionMatrix();
        puddleOpacitySmooth = 0;
        rainSystem.mesh.visible = false;
        setEnvironmentLayer('surface');
        lastPoolLimit = -1;
        cameraSnapped = false;
        clock.getDelta();
        tick();
        if (!disposed) {
          setWarmupState(null);
        }
        return;
      }

      const pass = warmupPasses[warmupIdx];
      setWarmupState({
        progress: computeWarmupProgress(warmupIdx, warmupPasses.length),
        label: getWarmupPhaseLabel(pass),
      });

      setEnvironmentLayer(pass.layer);
      if (pass.layer === 'surface') {
        drivingHeadlight.visible = true;
        drivingHeadlight.intensity = 0;
        muzzleLight.visible = true;
        muzzleLight.intensity = 0;
        for (let i = 0; i < surfaceLightPool.length; i++) {
          const pl = surfaceLightPool[i];
          pl.visible = i < activeProfile.maxPointLights;
          pl.position.set(pass.lookX, 3.2, pass.lookZ);
          pl.intensity = i === 0 && activeProfile.maxPointLights > 0 ? 4 : 0;
        }
        sunLight.position.set(pass.lookX - 45, 72, pass.lookZ + 85);
        sunLight.target.position.set(pass.lookX, 0, pass.lookZ);
        sunLight.target.updateMatrixWorld();
        if (world.puddleInst) {
          world.puddleInst.visible = Boolean(pass.enablePuddles);
          world.puddleMat.opacity = pass.enablePuddles ? 0.35 : 0;
        }
        rainSystem.mesh.visible = Boolean(pass.enablePuddles);
        world.lampBulbMat.emissiveIntensity = pass.enableNightProps ? 2.1 : 0.14;
        world.warmWindowMat.emissiveIntensity = pass.enableNightProps ? 0.96 : 0.14;
      }

      camera.fov = pass.fov;
      camera.updateProjectionMatrix();
      camera.position.set(pass.camX, pass.camY, pass.camZ);
      camera.lookAt(pass.lookX, pass.lookY, pass.lookZ);
      if (world.skyDome.visible) {
        world.skyDome.position.set(camera.position.x, 0, camera.position.z);
      }
      renderer.render(scene, camera);

      warmupIdx++;
      setWarmupState({
        progress: computeWarmupProgress(warmupIdx, warmupPasses.length),
        label: getWarmupPhaseLabel(warmupPasses[warmupIdx]),
      });
      scheduleWarmupNext(runWarmupStep);
    };

    scheduleWarmupNext(runWarmupStep);

    return () => {
      disposed = true;
      soundEngine.stopVehicleAudio();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      soundEngine.updateWeatherAudio(false, 0, false, true);
      rainSystem.dispose();
      world.goreSystem.dispose();
      envTex.dispose();
      renderer.domElement.style.filter = '';
      renderer.domElement.style.transform = '';
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [inputRef]);

  return (
    <div className="fixed inset-0 w-full h-full touch-none">
      <div ref={mountRef} className="w-full h-full touch-none" />
      {warmupState && (
        <div
          data-testid="loading-screen"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#07090d] p-6 select-none"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/25 bg-[#0d1118] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <svg viewBox="0 0 48 48" className="h-10 w-10 shrink-0" aria-hidden="true">
                <path
                  d="M24 3L42 12v14c0 10.5-7.6 16.9-18 19-10.4-2.1-18-8.5-18-19V12L24 3z"
                  fill="#0d1117"
                  stroke="#f59e0b"
                  strokeWidth="2.4"
                />
                <path
                  d="M14 29c4-10 16-10 20 0"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <line x1="24" y1="13" x2="24" y2="21" stroke="#f4f4f5" strokeWidth="2.4" strokeLinecap="round" />
                <circle cx="24" cy="29" r="3" fill="#f59e0b" />
              </svg>
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-white leading-none">
                  Oakbridge
                </h2>
                <p className="mt-1 text-xs font-medium text-neutral-300">
                  {warmupState.label}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(warmupState.progress * 100)}
                className="h-2 w-full overflow-hidden rounded-full bg-neutral-800"
              >
                <div
                  className="h-full rounded-full bg-amber-500 transition-[width] duration-150 ease-out"
                  style={{ width: `${Math.round(warmupState.progress * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono-num text-neutral-400">
                <span>Regionen & Texturen werden vorgeladen</span>
                <span>{Math.round(warmupState.progress * 100)}%</span>
              </div>
            </div>
          </div>
        </div>
      )}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/90 text-center p-6">
          <div className="max-w-sm rounded-xl border border-neutral-800 bg-neutral-900 p-6">
            <h2 className="font-display text-xl font-bold text-white">
              Grafikkontext unterbrochen
            </h2>
            <p className="text-sm text-neutral-400">
              Die 3D-Ansicht von Oakbridge wird wiederhergestellt.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
