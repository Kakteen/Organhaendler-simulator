import type { GraphicsQualityChoice } from '../game/graphicsQuality';

export type DistrictId =
  | 'marktplatz'
  | 'pinehurst'
  | 'hafenviertel'
  | 'maple_heights'
  | 'rustmill'
  | 'waldstueck'
  | 'kanalisation';

export type WealthTier = 'poor' | 'middle' | 'rich';

export interface DistrictInfo {
  id: DistrictId;
  name: string;
  subtitle: string;
  wealthTier?: WealthTier;
  wealthLabel?: 'Arm' | 'Mittel' | 'Reich';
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
  // Optional oriented extents. When rotY is set, the collider is an OBB centered
  // at (cx, cz) with half-extents (hw, hd) rotated rotY radians around Y. This
  // makes collision boxes match rotated meshes exactly instead of an oversized AABB.
  rotY?: number;
  cx?: number;
  cz?: number;
  hw?: number;
  hd?: number;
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

export type OrganQuality = 'low' | 'medium' | 'high';

export interface OrganItem {
  uid: string;
  typeId: string;
  name: string;
  value: number;
  quality?: OrganQuality;
  qualityPercent?: number;
  qualityLabel?: 'Schlecht' | 'Mittel' | 'Hoch';
  donorWealth?: WealthTier;
}

export interface VanNpcStyle {
  skinHex: string;
  shirtHex: string;
  pantsHex: string;
  hairHex?: string;
  eyeHex?: string;
  hatHex?: string;
  hasStache?: boolean;
  hasGlasses?: boolean;
  hasTie?: boolean;
  tieHex?: string;
  isPolice?: boolean;
  wealthClass?: WealthTier;
}

export interface VanBodyEntry {
  uid: string;
  name: string;
  organs: OrganItem[];
  severedLimbs: Record<'head' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg', boolean>;
  style?: VanNpcStyle;
  wealthClass?: WealthTier;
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
  healHp?: number;
  drunkSec?: number;
}

export type ValuableVisualKind =
  | 'jewelry'
  | 'tv'
  | 'gold'
  | 'watch'
  | 'art'
  | 'laptop'
  | 'camera'
  | 'console'
  | 'radio'
  | 'vase';

export interface StolenValuableItem {
  uid: string;
  templateId: string;
  name: string;
  value: number;
  sourceName: string;
  wealthTier: WealthTier;
  visualKind: ValuableVisualKind;
}

export type MarcoContractItemKind =
  | 'usb'
  | 'hdd'
  | 'dossier'
  | 'chip'
  | 'notebook'
  | 'blueprint';

export interface MarcoSpecialContract {
  id: string;
  title: string;
  description: string;
  itemName: string;
  itemKind: MarcoContractItemKind;
  reward: number;
  targetDoorId: string;
  targetHouseName: string;
  targetDistrictName: string;
  targetX: number;
  targetZ: number;
  status: 'available' | 'accepted' | 'collected';
  createdAt: number;
}

export interface MarcoContractState {
  activeContract: MarcoSpecialContract | null;
  nextAvailableAt: number;
  completedCount: number;
  lastHouseId?: string;
}

export interface InteractablePoint {
  id: string;
  type:
    | 'sewer_enter'
    | 'sewer_exit'
    | 'organ_buyer'
    | 'weapon_dealer'
    | 'fence_dealer'
    | 'gas_shop'
    | 'auto_shop'
    | 'van_cab'
    | 'van_rear'
    | 'van_exit'
    | 'van_table'
    | 'van_hooks'
    | 'van_craft'
    | 'npc_knocked'
    | 'business'
    | 'wardrobe'
    | 'contract'
    | 'car_enter'
    | 'car_hijack'
    | 'building_enter'
    | 'building_exit'
    | 'building_loot'
    | 'house_fridge'
    | 'house_shelf_cash'
    | 'house_valuable'
    | 'house_contract_item';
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

export type WeatherMode = 'auto' | WeatherType;

export type HudScale = 'compact' | 'normal' | 'large';

export interface ControlSettings {
  touchMode: 'auto' | 'on' | 'off';
  graphicsQuality: GraphicsQualityChoice;
  weatherMode: WeatherMode;
  timeScale: number;
  cameraSensitivity: number;
  autoFollowCamera: boolean;
  autoAim: boolean;
  invertY: boolean;
  cameraDistance: number;
  muted: boolean;
  hudScale?: HudScale;
  showControlsBar?: boolean;
  showMinimap?: boolean;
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

export type TimeOfDay =
  | 'sunrise'
  | 'morning'
  | 'afternoon'
  | 'sunset'
  | 'night'
  | 'late_night';

export type WeatherType =
  | 'clear'
  | 'cloudy'
  | 'rain'
  | 'heavy_rain'
  | 'fog'
  | 'storm';

export interface WorldClockState {
  timeMinutes: number; // 0..1439 (minutes in day)
  timeString: string; // "23:45"
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  wetness: number; // 0..1
  isRaining: boolean;
  timeScale: number; // multiplier
}

export type DisguiseId =
  | 'disguise-suit'
  | 'disguise-civilian'
  | 'disguise-doctor'
  | 'disguise-mechanic'
  | 'disguise-dockworker'
  | 'disguise-police';

export interface DisguiseInfo {
  id: DisguiseId;
  name: string;
  category: 'suit' | 'civilian' | 'service' | 'authority';
  description: string;
  allowedDistricts: DistrictId[];
  isTrespassingIn: (district: DistrictId, isUnderground: boolean) => boolean;
  canCarryOpenWeapons: boolean;
  colorHex: number;
}

export interface SpeechBubble {
  id: string;
  text: string;
  x: number;
  y: number;
  z: number;
  speakerName: string;
  durationSec: number;
  elapsedSec: number;
  type: 'dialog' | 'alert' | 'panic';
}

export interface PoliceAlertState {
  wantedLevel: number; // 0..5
  suspicionPercent: number; // 0..100
  isTrespassing: boolean;
  isEnforcerNear: boolean;
  searchTimer: number;
  witnessCount: number;
  statusLabel: string;
  attackCounter?: number;
  wantedDistrict?: DistrictId | null;
  escapeTimer?: number; // seconds left in waldstueck at 3-5 stars
  inEscapeZone?: boolean;
  activePoliceCars?: number;
  extraPoliceCount?: number;
  arrestProgress?: number; // 0..1 progress of active 1-second arrest
}

export interface EndScreenState {
  kind: 'arrested' | 'dead';
  wantedLevel: number;
  lostOrgans: number;
  baseFine: number;
  organFine: number;
  totalFine: number;
  cashLost: number;
  remainingCash: number;
}

export interface UndergroundProperty {
  id: string;
  name: string;
  type: 'lab' | 'cold_storage' | 'clinic' | 'dock_smuggle' | 'front_bar';
  district: DistrictId;
  price: number;
  level: number;
  maxLevel: number;
  upgradeCost: number;
  description: string;
  passiveIncomePerMin: number;
  organPriceMultiplier: number;
  operatingCostPerMin: number;
}

export interface BusinessEmployee {
  id: string;
  name: string;
  role: 'hehler' | 'wundarzt' | 'kurier' | 'informant';
  title: string;
  description: string;
  hired: boolean;
  salaryPerMin: number;
  bonusLabel: string;
}

export interface BusinessState {
  ownedProperties: string[];
  propertyLevels: Record<string, number>;
  hiredEmployees: string[];
  totalEarnings: number;
}

export interface ContractMission {
  id: string;
  title: string;
  client: string;
  description: string;
  targetDistrict: DistrictId;
  rewardCash: number;
  requiredOrganType?: string;
  requiredOrganCount?: number;
  targetNpcName?: string;
  timeLimitMinutes?: number;
  completed: boolean;
  stealthBonus: number;
}

export interface CharacterCustomization {
  disguise: DisguiseId;
  jacketColor: string;
  pantsColor: string;
  hairStyle: 'bald' | 'short' | 'undercut' | 'hat';
  hasSunglasses: boolean;
  hasSurgicalMask: boolean;
}

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  shadows: boolean;
  bloom: boolean;
  rainParticles: number;
  colorGrading: boolean;
  renderScale: number;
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
  hookedCount: number;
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
    actionType:
      | 'sewer'
      | 'vendor'
      | 'shop'
      | 'auto_shop'
      | 'van'
      | 'npc'
      | 'table'
      | 'hooks'
      | 'craft'
      | 'business'
      | 'wardrobe'
      | 'contract'
      | 'car'
      | 'carjack'
      | 'door'
      | 'door_locked'
      | 'door_crowbar'
      | 'fence'
      | 'loot';
  } | null;
  isCrouching: boolean;
  isSprinting: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  patrols: PatrolState[];
  trafficCars: TrafficCarState[];
  toastMessage: string | null;
  // Extended Next-Gen simulation fields
  clock?: WorldClockState;
  police?: PoliceAlertState;
  currentDisguise?: DisguiseId;
  speechBubbles?: SpeechBubble[];
  business?: BusinessState;
  activeContractsCount?: number;
  activeVehicleName?: string;
  activeVehicleIsVan?: boolean;
  nearbyNpcStatus?: string | null;
  activeNpcCount?: number;
  commutingNpcCount?: number;
  sleepingNpcCount?: number;
  inBuildingInterior?: boolean;
  activeBuildingName?: string | null;
  playerHealth?: number;
  playerMaxHealth?: number;
  damageFlash?: number;
  drunkLevel?: number;
  valuableCount?: number;
  valuableMax?: number;
  crowbarUsesLeft?: number;
  endScreen?: EndScreenState | null;
}

export interface SavedProgress {
  cash: number;
  discoveredDistricts: DistrictId[];
  organs: OrganItem[];
  valuables?: StolenValuableItem[];
  consumables: Record<string, number>;
  ownedWeapons: string[];
  equippedWeapon: string | null;
  pistolSuppressed: boolean;
  ownedUpgrades: string[];
  vanSpikesEquipped: boolean;
  crowbarUsesLeft?: number;
  marcoContract?: MarcoContractState;
  // Extended save fields
  business?: BusinessState;
  customization?: CharacterCustomization;
  completedContracts?: string[];
  reputation?: number;
}

