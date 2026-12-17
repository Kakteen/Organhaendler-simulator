export type DistrictId =
  | 'marktplatz'
  | 'pinehurst'
  | 'hafenviertel'
  | 'maple_heights'
  | 'rustmill'
  | 'waldstueck'
  | 'kanalisation';

export interface DistrictInfo {
  id: DistrictId;
  name: string;
  subtitle: string;
  accentColor: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
  minY?: number;
  label?: string;
}

export type KeyAction =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'sprint'
  | 'crouch'
  | 'jump'
  | 'interact'
  | 'punch'
  | 'aim'
  | 'map';

export type KeyBindings = Record<KeyAction, string>;

export interface OrganItem {
  uid: string;
  typeId: string;
  name: string;
  value: number;
}

export interface WeaponItem {
  id: string;
  name: string;
  description: string;
  price: number;
  hitsToKnockout: number;
  range: number;
  cooldown?: number;
  isRanged?: boolean;
  isGear?: boolean;
  isAttachment?: boolean;
  effectLabel: string;
}

export interface AutoShopUpgradeItem {
  id: string;
  name: string;
  description: string;
  price: number;
  effectLabel: string;
}

export interface ConsumableItem {
  id: string;
  name: string;
  price: number;
  category: 'drink' | 'smoke' | 'food';
  description: string;
  consumeVerb: string;
  effectLabel: string;
  speedBoostSec?: number;
  smokeSec?: number;
}

export interface InteractablePoint {
  id: string;
  type:
    | 'sewer_enter'
    | 'sewer_exit'
    | 'organ_buyer'
    | 'weapon_dealer'
    | 'gas_shop'
    | 'auto_shop'
    | 'van_cab'
    | 'van_rear'
    | 'van_exit'
    | 'van_table'
    | 'van_craft'
    | 'npc_knocked';
  title: string;
  subtitle: string;
  district: DistrictId;
  x: number;
  y: number;
  z: number;
  radius: number;
  shopLabel?: string;
  workerId?: string;
  targetSpawn?: { x: number; y: number; z: number; yaw: number; underground: boolean };
}

export interface PatrolState {
  id: string;
  x: number;
  z: number;
  yaw: number;
}

export interface TrafficCarState {
  id: string;
  x: number;
  z: number;
  yaw: number;
  color: string;
}

export interface ControlSettings {
  touchMode: 'auto' | 'on' | 'off';
  cameraSensitivity: number;
  autoFollowCamera: boolean;
  autoAim: boolean;
  invertY: boolean;
  cameraDistance: number;
  muted: boolean;
  keyBindings: KeyBindings;
}

export interface InputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  crouch: boolean;
  brake: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  punchPressed: boolean;
  aimActive: boolean;
  cameraDeltaYaw: number;
  cameraDeltaPitch: number;
}

export interface HudSnapshot {
  district: DistrictInfo;
  discoveredDistricts: DistrictId[];
  isUnderground: boolean;
  vanUnderground: boolean;
  inVehicle: boolean;
  inVanInterior: boolean;
  inGasStationShop: boolean;
  vanInAutoShop: boolean;
  carryingNpc: boolean;
  tableHasNpc: boolean;
  vehicleSpeedKmh: number;
  vanX: number;
  vanZ: number;
  cash: number;
  organCount: number;
  consumableCount: number;
  activeBuffLabel: string | null;
  equippedWeapon: string | null;
  pistolSuppressed: boolean;
  isAiming: boolean;
  aimTargetInSight: boolean;
  aimHeadLocked: boolean;
  ownedUpgrades: string[];
  vanSpikesEquipped: boolean;
  nearbyPrompt: {
    id: string;
    label: string;
    sublabel: string;
    actionType: 'sewer' | 'vendor' | 'shop' | 'auto_shop' | 'van' | 'npc' | 'table' | 'craft';
  } | null;
  isCrouching: boolean;
  isSprinting: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  patrols: PatrolState[];
  trafficCars: TrafficCarState[];
  toastMessage: string | null;
}

export interface SavedProgress {
  cash: number;
  discoveredDistricts: DistrictId[];
  organs: OrganItem[];
  consumables: Record<string, number>;
  ownedWeapons: string[];
  equippedWeapon: string | null;
  pistolSuppressed: boolean;
  ownedUpgrades: string[];
  vanSpikesEquipped: boolean;
}
