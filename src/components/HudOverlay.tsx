import { useEffect, useRef, useState } from 'react';
import {
  Car,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Crosshair,
  Focus,
  Hammer,
  Hand,
  Heart,
  HelpCircle,
  Home,
  Lock,
  Map as MapIcon,
  MapPin,
  Moon,
  Navigation,
  Settings,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Target,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AutoShopUpgradeItem,
  ConsumableItem,
  ControlSettings,
  HudSnapshot,
  MarcoContractState,
  OrganItem,
  StolenValuableItem,
  VanBodyEntry,
  WeaponItem,
  WeatherMode,
} from '../types/game';
import { CROWBAR_MAX_USES } from '../game/buildingDoors';
import { MAX_STOLEN_VALUABLES } from '../game/houseLoot';
import {
  canAimWeapon,
  MAX_VAN_HOOKS,
} from '../game/combatPhysics';
import {
  LOW_HEALTH_VIGNETTE_THRESHOLD,
  PLAYER_MAX_HEALTH,
} from '../game/policeSystem';
import { GAS_SHOP_ITEMS, getOwnedHotbarConsumables } from '../game/consumables';
import {
  AUTO_SHOP_UPGRADES,
  formatKeyCode,
  getPreviousRequiredWeapon,
  WEAPON_SHOP_ITEMS,
} from '../game/worldData';
import { TIME_PRESET_MINUTES, WEATHER_LABELS } from '../game/weather';
import {
  formatDistanceMeters,
  getCompassLabelFromDelta,
  getDistanceMeters,
  getHudScaleFactor,
  type MapWaypoint,
} from '../game/uiHelpers';
import { Minimap } from './Minimap';
import { SettingsModal } from './SettingsModal';
import { ConsumableIcon, ControlsHelpModal, ShopModals } from './ShopModals';

interface HudOverlayProps {
  hud: HudSnapshot;
  touchEnabled: boolean;
  settings: ControlSettings;
  settingsOpen: boolean;
  helpOpen: boolean;
  tableModalOpen: boolean;
  hooksModalOpen: boolean;
  craftingTableOpen: boolean;
  tableNpc: VanBodyEntry | null;
  hookedNpcs: VanBodyEntry[];
  organBuyerOpen: boolean;
  playerOrgans: OrganItem[];
  fenceDealerOpen: boolean;
  playerValuables: StolenValuableItem[];
  weaponDealerOpen: boolean;
  ownedWeapons: string[];
  equippedWeapon: string | null;
  pistolSuppressed: boolean;
  gasShopOpen: boolean;
  gasShopTitle: string;
  autoShopOpen: boolean;
  ownedUpgrades: string[];
  vanSpikesEquipped: boolean;
  crowbarUsesLeft?: number;
  consumables: Record<string, number>;
  marcoContractState?: MarcoContractState;
  marcoCooldownMs?: number;
  onAcceptMarcoContract?: () => void;
  onDeliverMarcoContract?: () => void;
  onMarkMarcoContractHouse?: () => void;
  waypoint: MapWaypoint | null;
  onSetWaypoint: (wp: MapWaypoint | null) => void;
  onOpenLargeMap: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onOpenHelp: () => void;
  onCloseHelp: () => void;
  onUpdateSettings: (next: ControlSettings) => void;
  onCapturingKeyChange?: (capturing: boolean) => void;
  onCloseTableModal: () => void;
  onOpenHooksModal: () => void;
  onCloseHooksModal: () => void;
  onMoveHookedToTable: (uid: string) => void;
  onRemoveHookedBody: (uid: string) => void;
  onCloseCraftingTable: () => void;
  onCraftPistolSuppressor: (action: 'assemble' | 'detach') => void;
  onTakeOrgan: (uid: string) => void;
  onTakeAllOrgans: () => void;
  onRemoveTableBody: () => void;
  onCloseOrganBuyer: () => void;
  onSellOrgan: (uid: string) => void;
  onSellAllOrgans: () => void;
  onCloseFenceDealer: () => void;
  onSellValuable: (uid: string) => void;
  onSellAllValuables: () => void;
  onCloseWeaponDealer: () => void;
  onBuyWeapon: (item: WeaponItem) => void;
  onToggleEquipWeapon: (weaponId: string) => void;
  onSelectWeapon: (weaponId: string | null) => void;
  onCloseGasShop: () => void;
  onBuyConsumable: (item: ConsumableItem, quantity?: number) => void;
  onCloseAutoShop: () => void;
  onBuyAutoShopUpgrade: (upgrade: AutoShopUpgradeItem) => void;
  onConsumeItem: (item: ConsumableItem) => void;
  onToggleAim: () => void;
  onSelectTimePreset: (minutes: number) => void;
  onResetSave: () => void;
  onReturnToMenu: () => void;
}

function WeatherGlyph({ hud }: { hud: HudSnapshot }) {
  const w = hud.clock?.weather;
  const tod = hud.clock?.timeOfDay;
  if (w === 'storm') return <CloudLightning className="h-3.5 w-3.5 text-amber-300" />;
  if (w === 'rain' || w === 'heavy_rain') return <CloudRain className="h-3.5 w-3.5 text-sky-300" />;
  if (w === 'fog') return <CloudFog className="h-3.5 w-3.5 text-slate-300" />;
  if (w === 'cloudy') return <Cloud className="h-3.5 w-3.5 text-slate-300" />;
  if (tod === 'night' || tod === 'late_night') return <Moon className="h-3.5 w-3.5 text-sky-300" />;
  if (tod === 'sunrise') return <Sunrise className="h-3.5 w-3.5 text-amber-300" />;
  if (tod === 'sunset') return <Sunset className="h-3.5 w-3.5 text-orange-300" />;
  return <Sun className="h-3.5 w-3.5 text-amber-300" />;
}

export function HudOverlay({
  hud,
  touchEnabled,
  settings,
  settingsOpen,
  helpOpen,
  tableModalOpen,
  hooksModalOpen,
  craftingTableOpen,
  tableNpc,
  hookedNpcs,
  organBuyerOpen,
  playerOrgans,
  fenceDealerOpen,
  playerValuables,
  weaponDealerOpen,
  ownedWeapons,
  equippedWeapon,
  pistolSuppressed,
  gasShopOpen,
  gasShopTitle,
  autoShopOpen,
  ownedUpgrades,
  vanSpikesEquipped,
  crowbarUsesLeft,
  consumables,
  marcoContractState,
  marcoCooldownMs,
  onAcceptMarcoContract,
  onDeliverMarcoContract,
  onMarkMarcoContractHouse,
  waypoint,
  onSetWaypoint,
  onOpenLargeMap,
  onOpenSettings,
  onCloseSettings,
  onOpenHelp,
  onCloseHelp,
  onUpdateSettings,
  onCapturingKeyChange,
  onCloseTableModal,
  onCloseHooksModal,
  onMoveHookedToTable,
  onRemoveHookedBody,
  onCloseCraftingTable,
  onCraftPistolSuppressor,
  onTakeOrgan,
  onTakeAllOrgans,
  onRemoveTableBody,
  onCloseOrganBuyer,
  onSellOrgan,
  onSellAllOrgans,
  onCloseFenceDealer,
  onSellValuable,
  onSellAllValuables,
  onCloseWeaponDealer,
  onBuyWeapon,
  onToggleEquipWeapon,
  onSelectWeapon,
  onCloseGasShop,
  onBuyConsumable,
  onCloseAutoShop,
  onBuyAutoShopUpgrade,
  onConsumeItem,
  onToggleAim,
  onSelectTimePreset,
  onResetSave,
  onReturnToMenu,
}: HudOverlayProps) {
  const [menuFocusIdx, setMenuFocusIdx] = useState(0);
  const [quickEnvOpen, setQuickEnvOpen] = useState(false);

  const activeMenuKey:
    | 'crafting'
    | 'table'
    | 'hooks'
    | 'organBuyer'
    | 'fenceDealer'
    | 'weaponDealer'
    | 'gasShop'
    | 'autoShop'
    | null =
    settingsOpen || helpOpen
      ? null
      : craftingTableOpen
        ? 'crafting'
        : tableModalOpen && tableNpc
          ? 'table'
          : hooksModalOpen
            ? 'hooks'
            : organBuyerOpen
              ? 'organBuyer'
              : fenceDealerOpen
                ? 'fenceDealer'
                : weaponDealerOpen
                  ? 'weaponDealer'
                  : gasShopOpen
                    ? 'gasShop'
                    : autoShopOpen
                      ? 'autoShop'
                      : null;

  useEffect(() => {
    setMenuFocusIdx(0);
    if (activeMenuKey || settingsOpen || helpOpen) {
      setQuickEnvOpen(false);
    }
  }, [activeMenuKey, settingsOpen, helpOpen]);

  const equippedWeaponInfo = equippedWeapon
    ? WEAPON_SHOP_ITEMS.find((w) => w.id === equippedWeapon)
    : null;

  const canAimNow = canAimWeapon(
    equippedWeapon,
    hud.inVehicle,
    hud.inVanInterior,
    hud.carryingNpc,
  );
  const anyOverlayModal =
    settingsOpen ||
    helpOpen ||
    tableModalOpen ||
    hooksModalOpen ||
    craftingTableOpen ||
    organBuyerOpen ||
    fenceDealerOpen ||
    weaponDealerOpen ||
    gasShopOpen ||
    autoShopOpen;

  const kb = settings.keyBindings;
  const scaleFactor = getHudScaleFactor(settings.hudScale);
  const showControlsBar = settings.showControlsBar !== false;
  const showMinimap = settings.showMinimap !== false;
  const vanParkedInBlackMarket = hud.vanUnderground && !hud.inVehicle;
  const vanParkedInAutoShop = hud.vanInAutoShop && !hud.vanUnderground && !hud.inVehicle;
  const ownedHotbarItems = getOwnedHotbarConsumables(consumables);
  const organTotalVal = playerOrgans.reduce((s, o) => s + o.value, 0);
  const hp = Math.max(0, Math.min(hud.playerMaxHealth ?? PLAYER_MAX_HEALTH, hud.playerHealth ?? PLAYER_MAX_HEALTH));
  const maxHp = hud.playerMaxHealth ?? PLAYER_MAX_HEALTH;
  const hpPct = Math.round((hp / maxHp) * 100);
  const lowHpVignette = hp < LOW_HEALTH_VIGNETTE_THRESHOLD;
  const hitFlashOpacity = Math.min(0.65, (hud.damageFlash ?? 0) * 0.65);
  const wantedLevel = hud.police?.wantedLevel ?? 0;
  const escapeTimer = Math.ceil(hud.police?.escapeTimer ?? 0);
  const inEscapeZone = Boolean(hud.police?.inEscapeZone);

  const wpDist = waypoint
    ? getDistanceMeters(hud.playerX, hud.playerZ, waypoint.x, waypoint.z)
    : null;
  const wpDir = waypoint
    ? getCompassLabelFromDelta(waypoint.x - hud.playerX, waypoint.z - hud.playerZ)
    : null;

  // Ordered keyboard-selectable actions for open gameplay modals
  interface MenuActionItem {
    disabled?: boolean;
    onTrigger: () => void;
  }
  const menuActions: MenuActionItem[] = [];
  if (activeMenuKey === 'crafting') {
    const hasPistol = ownedWeapons.includes('weapon-pistol');
    const hasSuppressor = ownedWeapons.includes('item-suppressor');
    const bothOwned = hasPistol && hasSuppressor;
    const assembled = bothOwned && pistolSuppressed;
    menuActions.push({
      disabled: !bothOwned,
      onTrigger: () => {
        if (bothOwned) onCraftPistolSuppressor(assembled ? 'detach' : 'assemble');
      },
    });
    menuActions.push({ onTrigger: onCloseCraftingTable });
  } else if (activeMenuKey === 'table' && tableNpc) {
    for (const organ of tableNpc.organs) {
      menuActions.push({ onTrigger: () => onTakeOrgan(organ.uid) });
    }
    if (tableNpc.organs.length > 0) {
      menuActions.push({ onTrigger: onTakeAllOrgans });
    } else {
      menuActions.push({ onTrigger: onRemoveTableBody });
    }
    menuActions.push({ onTrigger: onCloseTableModal });
  } else if (activeMenuKey === 'hooks') {
    for (const hookNpc of hookedNpcs) {
      menuActions.push({
        disabled: Boolean(tableNpc),
        onTrigger: () => onMoveHookedToTable(hookNpc.uid),
      });
    }
    menuActions.push({ onTrigger: onCloseHooksModal });
  } else if (activeMenuKey === 'organBuyer') {
    for (const organ of playerOrgans) {
      menuActions.push({
        disabled: !vanParkedInBlackMarket,
        onTrigger: () => onSellOrgan(organ.uid),
      });
    }
    if (playerOrgans.length > 0) {
      menuActions.push({
        disabled: !vanParkedInBlackMarket,
        onTrigger: onSellAllOrgans,
      });
    }
    menuActions.push({ onTrigger: onCloseOrganBuyer });
  } else if (activeMenuKey === 'fenceDealer') {
    const activeContract = marcoContractState?.activeContract ?? null;
    if (activeContract) {
      if (activeContract.status === 'available' && onAcceptMarcoContract) {
        menuActions.push({ onTrigger: onAcceptMarcoContract });
      } else if (activeContract.status === 'accepted' && onMarkMarcoContractHouse) {
        menuActions.push({ onTrigger: onMarkMarcoContractHouse });
      } else if (activeContract.status === 'collected' && onDeliverMarcoContract) {
        menuActions.push({ onTrigger: onDeliverMarcoContract });
      } else {
        menuActions.push({ disabled: true, onTrigger: () => {} });
      }
    }
    for (const val of playerValuables) {
      menuActions.push({
        onTrigger: () => onSellValuable(val.uid),
      });
    }
    if (playerValuables.length > 0) {
      menuActions.push({
        onTrigger: onSellAllValuables,
      });
    }
    menuActions.push({ onTrigger: onCloseFenceDealer });
  } else if (activeMenuKey === 'weaponDealer') {
    for (const item of WEAPON_SHOP_ITEMS) {
      const owned = ownedWeapons.includes(item.id);
      const prevRequired = item.isGear ? null : getPreviousRequiredWeapon(item.id);
      const unlocked = !prevRequired || ownedWeapons.includes(prevRequired.id);
      const canAfford = hud.cash >= item.price;
      if (owned) {
        menuActions.push({
          disabled: Boolean(item.isGear || item.isAttachment),
          onTrigger: () => {
            if (!item.isGear && !item.isAttachment) onToggleEquipWeapon(item.id);
          },
        });
      } else {
        menuActions.push({
          disabled: !unlocked || !canAfford,
          onTrigger: () => {
            if (unlocked && canAfford) onBuyWeapon(item);
          },
        });
      }
    }
    menuActions.push({ onTrigger: onCloseWeaponDealer });
  } else if (activeMenuKey === 'gasShop') {
    for (const item of GAS_SHOP_ITEMS) {
      const canAfford = hud.cash >= item.price;
      menuActions.push({
        disabled: !canAfford,
        onTrigger: () => {
          if (canAfford) onBuyConsumable(item, 1);
        },
      });
    }
    menuActions.push({ onTrigger: onCloseGasShop });
  } else if (activeMenuKey === 'autoShop') {
    for (const upg of AUTO_SHOP_UPGRADES) {
      const owned = ownedUpgrades.includes(upg.id);
      const canAfford = hud.cash >= upg.price;
      const canTrigger = owned ? vanParkedInAutoShop : vanParkedInAutoShop && canAfford;
      menuActions.push({
        disabled: !canTrigger,
        onTrigger: () => {
          if (canTrigger) onBuyAutoShopUpgrade(upg);
        },
      });
    }
    menuActions.push({ onTrigger: onCloseAutoShop });
  }

  const clampedMenuFocusIdx =
    menuActions.length > 0 ? Math.min(menuFocusIdx, menuActions.length - 1) : 0;

  const menuNavRef = useRef({ activeMenuKey, menuActions, clampedMenuFocusIdx });
  menuNavRef.current = { activeMenuKey, menuActions, clampedMenuFocusIdx };

  useEffect(() => {
    if (!activeMenuKey) return;
    if (menuFocusIdx >= menuActions.length && menuActions.length > 0) {
      setMenuFocusIdx(menuActions.length - 1);
    }
  }, [activeMenuKey, menuFocusIdx, menuActions.length]);

  useEffect(() => {
    if (!activeMenuKey) return;
    const focusedEl = document.querySelector('[data-menu-focused="true"]');
    if (focusedEl instanceof HTMLElement) {
      focusedEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeMenuKey, clampedMenuFocusIdx]);

  useEffect(() => {
    if (!activeMenuKey) return;
    const onMenuKeyDown = (e: KeyboardEvent) => {
      const cur = menuNavRef.current;
      const total = cur.menuActions.length;
      if (!cur.activeMenuKey || total === 0) return;
      if (e.target instanceof HTMLInputElement) return;

      if (
        e.code === 'ArrowDown' ||
        e.code === 'KeyS' ||
        (cur.activeMenuKey === 'crafting' && e.code === 'ArrowRight')
      ) {
        e.preventDefault();
        e.stopPropagation();
        setMenuFocusIdx((prev) => (prev + 1) % total);
      } else if (
        e.code === 'ArrowUp' ||
        e.code === 'KeyW' ||
        (cur.activeMenuKey === 'crafting' && e.code === 'ArrowLeft')
      ) {
        e.preventDefault();
        e.stopPropagation();
        setMenuFocusIdx((prev) => (prev - 1 + total) % total);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        if (e.repeat) return;
        e.preventDefault();
        e.stopPropagation();
        const item = cur.menuActions[cur.clampedMenuFocusIdx];
        if (item && !item.disabled) item.onTrigger();
      } else if (e.code.startsWith('Digit')) {
        if (e.repeat) return;
        const n = parseInt(e.code.slice(5), 10);
        if (n >= 1 && n <= total) {
          e.preventDefault();
          e.stopPropagation();
          setMenuFocusIdx(n - 1);
          const item = cur.menuActions[n - 1];
          if (item && !item.disabled) item.onTrigger();
        }
      }
    };
    window.addEventListener('keydown', onMenuKeyDown, true);
    return () => window.removeEventListener('keydown', onMenuKeyDown, true);
  }, [activeMenuKey]);

  return (
    <>
      {/* LOW-HEALTH RED VIGNETTE (< 30 HP) */}
      {(lowHpVignette || hitFlashOpacity > 0.01) && (
        <div
          data-testid="low-health-vignette"
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-10 transition-opacity duration-150 ${
            lowHpVignette ? 'animate-pulse' : ''
          }`}
          style={{
            background: `radial-gradient(ellipse at center, rgba(220,38,38,0) 42%, rgba(185,28,28,${
              lowHpVignette ? Math.max(0.62, hitFlashOpacity) : hitFlashOpacity
            }) 100%)`,
          }}
        />
      )}

      {/* DRUNK BLURRED-VISION VIGNETTE (beer effect) */}
      {(hud.drunkLevel ?? 0) > 0.01 && (
        <div
          data-testid="drunk-vignette"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            background: `radial-gradient(ellipse at center, rgba(245,158,11,0) 40%, rgba(120,53,15,${(
              (hud.drunkLevel ?? 0) * 0.42
            ).toFixed(3)}) 100%)`,
          }}
        />
      )}

      {/* TOP BAR HUD */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-2.5 sm:gap-3 sm:p-4"
        style={scaleFactor !== 1 ? { transform: `scale(${scaleFactor})`, transformOrigin: 'top center' } : undefined}
      >
        {/* TOP-LEFT: Minimap + District & Status Cluster */}
        <div className="pointer-events-auto flex min-w-0 items-start gap-2 sm:gap-2.5">
          {!hud.inVanInterior && !hud.inBuildingInterior && showMinimap && (
            <div className="hidden sm:block shrink-0">
              <Minimap
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerYaw={hud.playerYaw}
                vanX={hud.vanX}
                vanZ={hud.vanZ}
                inVehicle={hud.inVehicle}
                isUnderground={hud.isUnderground}
                vanUnderground={hud.vanUnderground}
                patrols={hud.patrols}
                trafficCars={hud.trafficCars}
                waypoint={waypoint}
                onOpenLargeMap={onOpenLargeMap}
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="ob-panel min-w-0 max-w-[205px] sm:max-w-[340px] rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin
                  className="h-4 w-4 shrink-0"
                  style={{
                    color: hud.inVanInterior
                      ? '#f59e0b'
                      : hud.inBuildingInterior
                        ? '#10b981'
                        : hud.district.accentColor,
                  }}
                />
                <span className="font-display truncate text-sm sm:text-base font-bold tracking-wide text-white leading-tight">
                  {hud.inVanInterior
                    ? 'Van · Laderaum'
                    : hud.inBuildingInterior
                      ? (hud.activeBuildingName ?? 'Innenraum')
                      : hud.district.name}
                </span>
                {!hud.inVanInterior && !hud.inBuildingInterior && hud.district.wealthLabel && (
                  <span
                    data-testid="hud-district-wealth"
                    className={`shrink-0 text-[10px] font-semibold font-mono-num ${
                      hud.district.wealthTier === 'poor'
                        ? 'text-stone-400'
                        : hud.district.wealthTier === 'rich'
                          ? 'text-amber-300'
                          : 'text-sky-300'
                    }`}
                  >
                    · {hud.district.wealthLabel}
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-400 font-mono-num">
                <span>{hud.discoveredDistricts.length}/7</span>
                {hud.clock && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      data-testid="hud-weather-clock"
                      className="inline-flex items-center gap-1 text-neutral-200"
                    >
                      <WeatherGlyph hud={hud} />
                      <span>{hud.clock.timeString}</span>
                      <span className="text-neutral-400 hidden sm:inline">
                        {WEATHER_LABELS[hud.clock.weather]}
                      </span>
                    </span>
                  </>
                )}
                {!hud.isUnderground &&
                  !hud.inVanInterior &&
                  !hud.inBuildingInterior &&
                  typeof hud.activeNpcCount === 'number' && (
                    <>
                      <span aria-hidden="true" className="hidden sm:inline">·</span>
                      <span
                        data-testid="hud-npc-routine-summary"
                        className="hidden sm:inline text-neutral-400"
                      >
                        {hud.activeNpcCount} aktiv
                        {(hud.sleepingNpcCount ?? 0) > 0
                          ? ` · ${hud.sleepingNpcCount} schlafen`
                          : ''}
                      </span>
                    </>
                  )}
                {hud.inBuildingInterior && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-300">Innenraum</span>
                  </>
                )}
                {hud.inVanInterior && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300">
                      Liege {hud.tableHasNpc ? 'belegt' : 'frei'} · Haken {hud.hookedCount}/{MAX_VAN_HOOKS}
                    </span>
                  </>
                )}
                {hud.carryingNpc && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-semibold">Trägt NPC</span>
                  </>
                )}
                {!hud.carryingNpc &&
                  equippedWeaponInfo &&
                  !hud.inVanInterior &&
                  !hud.inBuildingInterior && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-300 truncate max-w-[140px]">
                      {equippedWeaponInfo.id === 'weapon-pistol' &&
                      pistolSuppressed &&
                      ownedWeapons.includes('item-suppressor')
                        ? 'Pistole (SD)'
                        : equippedWeaponInfo.name}
                    </span>
                  </>
                )}
                {hud.activeBuffLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        (hud.drunkLevel ?? 0) > 0.01
                          ? 'text-amber-300 font-semibold'
                          : 'text-emerald-300 font-semibold'
                      }
                    >
                      {hud.activeBuffLabel}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Active GPS Waypoint Strip (QoL) */}
            {waypoint && wpDist !== null && (
              <div className="ob-panel inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] max-w-[235px] sm:max-w-[280px]">
                <Navigation
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: waypoint.color ?? '#fbbf24' }}
                />
                <span className="font-semibold text-white truncate">{waypoint.label}</span>
                <span className="font-mono-num text-amber-300 font-bold shrink-0">
                  {formatDistanceMeters(wpDist)} {wpDir}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSetWaypoint(null);
                  }}
                  aria-label="Route entfernen"
                  className="ml-0.5 text-neutral-400 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* TOP-CENTER: Wanted Stars & Escape Status */}
        {wantedLevel > 0 && (
          <div
            data-testid="wanted-hud"
            className="pointer-events-none flex flex-col items-center gap-1"
          >
            <div className="ob-panel flex items-center gap-1.5 rounded-xl border-rose-500/55 px-3.5 py-2 shadow-lg">
              <div className="flex items-center gap-0.5" aria-label={`Fahndung ${wantedLevel} von 5 Sternen`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`h-4 w-4 sm:h-5 sm:w-5 transition-colors ${
                      n <= wantedLevel
                        ? wantedLevel >= 3
                          ? 'fill-rose-500 text-rose-400 animate-pulse'
                          : 'fill-amber-400 text-amber-300'
                        : 'text-neutral-700'
                    }`}
                  />
                ))}
              </div>
              <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-wider text-rose-300 ml-1">
                {hud.police?.statusLabel}
              </span>
            </div>
            <div className="ob-panel rounded-lg px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold text-neutral-200 whitespace-nowrap">
              {wantedLevel <= 2 ? (
                <span>Entkommen: Stadtteil verlassen</span>
              ) : inEscapeZone ? (
                <span className="text-emerald-300 font-mono-num">
                  Waldstück-Versteck: {escapeTimer}s bis entkommen
                </span>
              ) : (
                <span className="text-amber-300">
                  Entkommen: 60s im West-Waldstück warten
                </span>
              )}
            </div>
            {(hud.police?.arrestProgress ?? 0) > 0.01 && (
              <div
                data-testid="arrest-progress-hud"
                className="ob-panel w-52 rounded-lg border-rose-500/70 px-3 py-1.5 text-center"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  Verhaftung… (Schlagen!)
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-[width] duration-75"
                    style={{ width: `${Math.min(100, Math.round((hud.police?.arrestProgress ?? 0) * 100))}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TOP-RIGHT: Readouts + Quick QoL Utility Buttons */}
        <div className="pointer-events-auto relative flex shrink-0 items-start gap-1.5 sm:gap-2">
          {/* Health Bar Readout */}
          <div
            data-testid="hud-health"
            className={`ob-panel rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-[78px] sm:min-w-[104px] ${
              lowHpVignette ? 'border-rose-500/70' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 text-[10px] font-medium uppercase tracking-wider leading-none">
              <span className="inline-flex items-center gap-1 text-neutral-400">
                <Heart
                  className={`h-3 w-3 ${
                    lowHpVignette ? 'fill-rose-500 text-rose-400 animate-pulse' : 'fill-emerald-400/80 text-emerald-400'
                  }`}
                />
                HP
              </span>
              <span
                className={`font-mono-num font-bold ${
                  lowHpVignette ? 'text-rose-400' : hp <= 60 ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {hp}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  lowHpVignette ? 'bg-rose-500' : hp <= 60 ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Organs Readout */}
          {hud.organCount > 0 && (
            <div className="ob-panel rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 text-right">
              <div className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider leading-none">
                Organe
              </div>
              <div className="font-mono-num mt-1 text-sm sm:text-base font-bold text-rose-400 leading-none">
                {hud.organCount}
                <span className="hidden sm:inline text-[11px] font-normal text-neutral-400 ml-1">
                  (${organTotalVal})
                </span>
              </div>
            </div>
          )}

          {/* Stolen Valuables Readout (max 5) */}
          {playerValuables.length > 0 && (
            <div
              data-testid="hud-valuables"
              className={`ob-panel rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 text-right ${
                playerValuables.length >= MAX_STOLEN_VALUABLES ? 'border-amber-400/70' : ''
              }`}
            >
              <div className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider leading-none">
                Beute
              </div>
              <div className="font-mono-num mt-1 text-sm sm:text-base font-bold text-amber-300 leading-none">
                {playerValuables.length}/{MAX_STOLEN_VALUABLES}
              </div>
            </div>
          )}

          {/* Active Crowbar Durability */}
          {typeof crowbarUsesLeft === 'number' && crowbarUsesLeft > 0 && (
            <div
              data-testid="hud-crowbar"
              className="ob-panel rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 text-right"
            >
              <div className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider leading-none">
                Brecheisen
              </div>
              <div
                className={`font-mono-num mt-1 text-sm sm:text-base font-bold leading-none ${
                  crowbarUsesLeft === 1 ? 'text-rose-400' : 'text-sky-300'
                }`}
              >
                {crowbarUsesLeft}/{CROWBAR_MAX_USES}
              </div>
            </div>
          )}

          {/* Active Marco Special Contract Badge */}
          {marcoContractState?.activeContract &&
            (marcoContractState.activeContract.status === 'accepted' ||
              marcoContractState.activeContract.status === 'collected') && (
              <div
                data-testid="hud-marco-contract"
                className={`ob-panel rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 text-right ${
                  marcoContractState.activeContract.status === 'collected'
                    ? 'border-emerald-400/70'
                    : 'border-cyan-400/60'
                }`}
              >
                <div className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider leading-none">
                  {marcoContractState.activeContract.status === 'collected'
                    ? 'Zu Marco'
                    : marcoContractState.activeContract.targetHouseName}
                </div>
                <div
                  className={`mt-1 text-xs font-bold leading-none truncate max-w-[140px] ${
                    marcoContractState.activeContract.status === 'collected'
                      ? 'text-emerald-300'
                      : 'text-cyan-300'
                  }`}
                >
                  {marcoContractState.activeContract.status === 'collected'
                    ? `${marcoContractState.activeContract.itemName} ✓`
                    : marcoContractState.activeContract.itemName}
                </div>
              </div>
            )}

          {/* Cash Hero Readout */}
          <div className="ob-panel rounded-xl px-3 py-1.5 sm:px-3.5 sm:py-2 text-right">
            <div className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider leading-none">
              Bargeld
            </div>
            <div className="font-mono-num mt-1 text-sm sm:text-lg font-bold text-emerald-400 leading-none">
              ${hud.cash.toLocaleString('de-DE')}
            </div>
          </div>

          {/* Utility Icon Cluster */}
          <div className="ob-panel flex items-center rounded-xl p-1 gap-0.5">
            {/* Quick Weather / Time Popover Button */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="quick-weather-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                setQuickEnvOpen((v) => !v);
              }}
              className={`flex h-9 w-9 sm:h-9 sm:w-9 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                quickEnvOpen
                  ? 'bg-sky-500/25 text-sky-300'
                  : 'text-neutral-300 hover:bg-white/8 hover:text-white'
              }`}
              title="Wetter & Tageszeit schnell ändern"
              aria-label="Wetter und Zeit"
            >
              <WeatherGlyph hud={hud} />
            </button>

            {!hud.inVanInterior && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenLargeMap();
                }}
                className="flex h-9 w-9 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/8 hover:text-amber-300 transition-colors cursor-pointer"
                title={`Stadtkarte (${formatKeyCode(kb.map)})`}
                aria-label="Karte"
              >
                <MapIcon className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenHelp();
              }}
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/8 hover:text-sky-300 transition-colors cursor-pointer"
              title="Steuerungshilfe (H)"
              aria-label="Hilfe"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onUpdateSettings({ ...settings, muted: !settings.muted });
              }}
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/8 hover:text-white transition-colors cursor-pointer"
              title={settings.muted ? 'Ton einschalten' : 'Ton stummschalten'}
              aria-label={settings.muted ? 'Ton einschalten' : 'Ton stummschalten'}
            >
              {settings.muted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="flex h-9 w-9 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/8 hover:text-amber-300 transition-colors cursor-pointer"
              title="Einstellungen (Esc)"
              aria-label="Steuerung"
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-main-menu-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.currentTarget.blur();
                setQuickEnvOpen(false);
                onReturnToMenu();
              }}
              className="flex h-9 w-9 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/8 hover:text-amber-300 transition-colors cursor-pointer"
              title="Hauptmenü"
              aria-label="Hauptmenü"
            >
              <Home className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Weather / Time Popover */}
          {quickEnvOpen && !anyOverlayModal && (
            <div
              data-testid="quick-weather-popover"
              className="ob-panel-strong animate-ob-toast absolute right-0 top-14 w-64 rounded-xl p-3.5 space-y-3 z-40"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-white tracking-wide">
                  Wetter &amp; Zeit
                </span>
                <button
                  type="button"
                  onClick={() => setQuickEnvOpen(false)}
                  className="text-neutral-400 hover:text-white cursor-pointer"
                  aria-label="Popup schließen"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['auto', 'Auto'],
                    ['clear', 'Klar'],
                    ['cloudy', 'Bewölkt'],
                    ['rain', 'Regen'],
                    ['fog', 'Nebel'],
                    ['storm', 'Sturm'],
                  ] as const satisfies readonly [WeatherMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, weatherMode: mode })}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      settings.weatherMode === mode
                        ? 'bg-sky-400 text-neutral-950'
                        : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1 border-t border-white/10 pt-2.5">
                {(
                  [
                    ['Morgen', TIME_PRESET_MINUTES.sunrise],
                    ['Tag', TIME_PRESET_MINUTES.day],
                    ['Abend', TIME_PRESET_MINUTES.sunset],
                    ['Nacht', TIME_PRESET_MINUTES.night],
                  ] as const
                ).map(([label, mins]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => onSelectTimePreset(mins)}
                    className="rounded-md bg-neutral-900 py-1.5 text-[11px] font-semibold text-neutral-200 hover:bg-amber-500 hover:text-neutral-950 transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* FIRST-PERSON VAN RETICLE */}
      {hud.inVanInterior && !anyOverlayModal && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <div className="h-2 w-2 rounded-full border border-white/80 bg-white/30" />
        </div>
      )}

      {/* PISTOL / REVOLVER CROSSHAIR */}
      {hud.isAiming && canAimNow && !anyOverlayModal && (
        <div
          data-testid="aim-crosshair"
          data-headlock={hud.aimHeadLocked ? 'true' : 'false'}
          className="pointer-events-none fixed left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2"
          aria-hidden="true"
        >
          <div className="relative h-10 w-10">
            {hud.aimHeadLocked && (
              <span className="absolute inset-0.5 rounded-full border border-rose-400/90" />
            )}
            {[
              'left-1/2 top-0 h-2.5 w-0.5 -translate-x-1/2',
              'left-1/2 bottom-0 h-2.5 w-0.5 -translate-x-1/2',
              'top-1/2 left-0 h-0.5 w-2.5 -translate-y-1/2',
              'top-1/2 right-0 h-0.5 w-2.5 -translate-y-1/2',
            ].map((pos, idx) => (
              <span
                key={idx}
                className={`absolute ${pos} rounded-full transition-colors ${
                  hud.aimHeadLocked
                    ? 'bg-rose-400'
                    : hud.aimTargetInSight
                      ? 'bg-emerald-400'
                      : 'bg-white'
                }`}
              />
            ))}
            <span
              className={`absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/80 transition-colors ${
                hud.aimHeadLocked
                  ? 'bg-rose-400'
                  : hud.aimTargetInSight
                    ? 'bg-emerald-400'
                    : 'bg-amber-400'
              }`}
            />
          </div>
        </div>
      )}

      {/* TOAST BANNER */}
      {hud.toastMessage && (
        <div className="pointer-events-none fixed top-20 sm:top-24 left-1/2 z-30 -translate-x-1/2">
          <div className="ob-panel animate-ob-toast rounded-xl border-emerald-500/40 px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-200 whitespace-nowrap">
            {hud.toastMessage}
          </div>
        </div>
      )}

      {/* BOTTOM CLUSTER: Contextual Prompt, Speedometer, Unified Hotbar & Controls Line */}
      <div
        className={`pointer-events-none fixed left-1/2 z-30 -translate-x-1/2 w-full max-w-[100vw] px-2 flex flex-col items-center gap-2 ${
          touchEnabled ? 'bottom-40' : 'bottom-4'
        }`}
        style={
          scaleFactor !== 1
            ? { transform: `translateX(-50%) scale(${scaleFactor})`, transformOrigin: 'bottom center' }
            : undefined
        }
      >
        {/* Vehicle Speedometer */}
        {hud.inVehicle && (
          <div className="ob-panel animate-ob-prompt flex items-center gap-3.5 rounded-xl px-4 py-2">
            <div className="flex items-center gap-2">
              <Car className="h-4 w-4 text-amber-400" />
              <div className="leading-none">
                <div
                  data-testid="hud-vehicle-name"
                  className="text-[10px] font-medium uppercase tracking-wider text-neutral-400"
                >
                  {hud.activeVehicleName ?? 'Van'}
                </div>
                <div className="font-mono-num text-xs text-neutral-200 mt-0.5">
                  {hud.activeVehicleIsVan === false
                    ? 'Gestohlen'
                    : `L:${hud.tableHasNpc ? '1' : '0'} · H:${hud.hookedCount}/${MAX_VAN_HOOKS}`}
                </div>
              </div>
            </div>
            <div className="h-7 w-px bg-white/12" />
            <div className="flex items-baseline gap-1">
              <span className="font-display font-mono-num text-2xl font-bold text-amber-300 leading-none">
                {hud.vehicleSpeedKmh}
              </span>
              <span className="text-[10px] font-semibold uppercase text-neutral-400">km/h</span>
            </div>
          </div>
        )}

        {/* Subtle Nearby NPC Routine Status */}
        {!hud.nearbyPrompt &&
          hud.nearbyNpcStatus &&
          !hud.inVehicle &&
          !hud.inVanInterior &&
          !hud.inBuildingInterior && (
            <div className="ob-panel rounded-lg px-3 py-1 text-[11px] font-medium text-neutral-200">
              {hud.nearbyNpcStatus}
            </div>
          )}

        {/* Contextual Interact Prompt */}
        {hud.nearbyPrompt && (
          <div
            data-testid="hud-interact-prompt"
            className={`ob-panel animate-ob-prompt rounded-xl px-4 py-2 text-center ${
              hud.nearbyPrompt.actionType === 'carjack' ||
              hud.nearbyPrompt.actionType === 'door_locked'
                ? 'border-rose-500/55'
                : hud.nearbyPrompt.actionType === 'car' ||
                    hud.nearbyPrompt.actionType === 'door_crowbar' ||
                    hud.nearbyPrompt.actionType === 'fence' ||
                    hud.nearbyPrompt.actionType === 'loot'
                  ? 'border-amber-400/55'
                  : 'border-emerald-500/45'
            }`}
          >
            <div
              className={`flex items-center justify-center gap-2 text-xs font-bold ${
                hud.nearbyPrompt.actionType === 'carjack' ||
                hud.nearbyPrompt.actionType === 'door_locked'
                  ? 'text-rose-300'
                  : hud.nearbyPrompt.actionType === 'car' ||
                      hud.nearbyPrompt.actionType === 'door_crowbar' ||
                      hud.nearbyPrompt.actionType === 'fence' ||
                      hud.nearbyPrompt.actionType === 'loot'
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              {!touchEnabled && !hud.inVehicle && (
                <kbd className="ob-keycap rounded px-1.5 py-0.5 text-[10px] text-amber-300">
                  {formatKeyCode(kb.interact)}
                </kbd>
              )}
              <span>{hud.nearbyPrompt.label}</span>
            </div>
            <div className="text-[11px] text-neutral-300 mt-0.5">{hud.nearbyPrompt.sublabel}</div>
          </div>
        )}

        {/* Unified Weapon & Consumable Dock */}
        {!hud.inVehicle && !hud.inVanInterior && !hud.inBuildingInterior && (
          <div className="pointer-events-auto flex max-w-[96vw] items-center justify-center gap-1.5">
            <div
              data-testid="weapon-hotbar"
              className="ob-panel flex flex-nowrap items-center justify-start gap-1 rounded-xl p-1 overflow-x-auto touch-pan-x"
            >
              {(
                [
                  { id: null, label: 'Fäuste', key: '1', owned: true, icon: 'hand' as const },
                  {
                    id: 'weapon-bat',
                    label: 'Schläger',
                    key: '2',
                    owned: ownedWeapons.includes('weapon-bat'),
                    icon: 'bat' as const,
                  },
                  {
                    id: 'weapon-revolver',
                    label: 'Revolver',
                    key: '3',
                    owned: ownedWeapons.includes('weapon-revolver'),
                    icon: 'revolver' as const,
                  },
                  {
                    id: 'weapon-pistol',
                    label: 'Pistole',
                    key: '4',
                    owned: ownedWeapons.includes('weapon-pistol'),
                    icon: 'pistol' as const,
                  },
                ] as const
              ).map((slot) => {
                const active = equippedWeapon === slot.id;
                const isSuppressedPistol =
                  slot.id === 'weapon-pistol' &&
                  pistolSuppressed &&
                  ownedWeapons.includes('item-suppressor');
                return (
                  <button
                    key={slot.key}
                    type="button"
                    disabled={!slot.owned}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (slot.owned) onSelectWeapon(slot.id);
                    }}
                    title={
                      slot.owned
                        ? `${slot.label}${isSuppressedPistol ? ' (Schallgedämpft)' : ''} [${slot.key}]`
                        : `${slot.label} (bei Viktor im Schwarzmarkt)`
                    }
                    className={`relative flex h-11 sm:h-12 min-w-[48px] sm:min-w-[70px] flex-col items-center justify-center rounded-lg border px-1.5 text-[10px] font-semibold transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/22 text-amber-200 cursor-pointer'
                        : slot.owned
                          ? 'border-white/10 bg-[#151b26] text-neutral-300 hover:border-white/25 hover:text-white cursor-pointer'
                          : 'border-white/5 bg-[#0c1016] text-neutral-600 cursor-not-allowed'
                    }`}
                  >
                    <span className="absolute top-0.5 left-1 font-mono-num text-[9px] text-neutral-500">
                      {slot.key}
                    </span>
                    {isSuppressedPistol && (
                      <span
                        className="absolute top-0.5 right-1 font-mono-num text-[8px] font-bold text-emerald-400"
                        title="Schalldämpfer montiert"
                      >
                        SD
                      </span>
                    )}
                    {!slot.owned ? (
                      <Lock className="h-3.5 w-3.5 mb-0.5 text-neutral-600" />
                    ) : slot.icon === 'hand' ? (
                      <Hand className="h-3.5 w-3.5 mb-0.5" />
                    ) : slot.icon === 'bat' ? (
                      <Hammer className="h-3.5 w-3.5 mb-0.5" />
                    ) : slot.icon === 'revolver' ? (
                      <Target className="h-3.5 w-3.5 mb-0.5" />
                    ) : (
                      <Crosshair className="h-3.5 w-3.5 mb-0.5" />
                    )}
                    <span className="truncate max-w-[54px] sm:max-w-[62px]">{slot.label}</span>
                  </button>
                );
              })}

              {ownedHotbarItems.length > 0 && (
                <div aria-hidden="true" className="hidden sm:block h-7 w-px bg-white/12 mx-0.5" />
              )}

              {ownedHotbarItems.map(({ item, qty, keyLabel }) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`consumable-slot-${item.id}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onConsumeItem(item);
                  }}
                  title={`${item.name} ${item.consumeVerb.toLowerCase()} · ${item.effectLabel} [${keyLabel}]`}
                  aria-label={`${item.name} ${item.consumeVerb} (${qty}x)`}
                  className="relative flex h-11 sm:h-12 min-w-[48px] sm:min-w-[68px] flex-col items-center justify-center rounded-lg border border-emerald-500/35 bg-[#0f241f] px-1.5 text-[10px] font-semibold text-emerald-100 hover:border-emerald-400 hover:bg-[#14332c] transition-colors cursor-pointer"
                >
                  <span className="absolute top-0.5 left-1 font-mono-num text-[9px] text-emerald-400/90">
                    {keyLabel}
                  </span>
                  <span className="absolute top-0.5 right-1 font-mono-num text-[9px] font-bold text-amber-300">
                    {qty}x
                  </span>
                  <ConsumableIcon itemId={item.id} className="h-3.5 w-3.5 mb-0.5" />
                  <span className="truncate max-w-[54px] sm:max-w-[60px]">{item.name}</span>
                </button>
              ))}
            </div>

            {!touchEnabled && canAimNow && (
              <button
                type="button"
                data-testid="aim-toggle-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleAim();
                }}
                title={`Zielen umschalten (${formatKeyCode(kb.aim)} / Rechtsklick)`}
                className={`ob-panel flex h-[54px] sm:h-[58px] items-center gap-2 rounded-xl px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                  hud.isAiming
                    ? 'border-emerald-400 bg-emerald-500 text-neutral-950 hover:bg-emerald-400'
                    : 'text-sky-200 hover:border-sky-400/60'
                }`}
              >
                <Focus className="h-4 w-4 shrink-0" />
                <div className="text-left leading-tight">
                  <div>{hud.isAiming ? 'Zielen aktiv' : 'Zielen'}</div>
                  <div
                    className={`text-[10px] font-mono-num ${
                      hud.isAiming ? 'text-neutral-900' : 'text-neutral-400'
                    }`}
                  >
                    {formatKeyCode(kb.aim)} / RM
                  </div>
                </div>
              </button>
            )}
          </div>
        )}

        {/* Quiet Single-Line Desktop Control Hint */}
        {!touchEnabled && showControlsBar && (
          <div className="hidden md:flex items-center gap-2.5 px-3 py-1 text-[11px] text-neutral-300/90 ob-text-shadow whitespace-nowrap font-medium">
            {hud.inVehicle ? (
              <>
                <span>{formatKeyCode(kb.forward)}/{formatKeyCode(kb.backward)} Gas</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.left)}/{formatKeyCode(kb.right)} Lenken</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.sprint)} Turbo</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.jump)} Bremse</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.interact)} Ausstieg</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.map)} Karte</span>
              </>
            ) : hud.inVanInterior || hud.inBuildingInterior ? (
              <>
                <span>WASD Bewegen</span>
                <span aria-hidden="true">·</span>
                <span>Maus Umsehen</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.interact)} Interagieren / Verlassen</span>
              </>
            ) : (
              <>
                <span>WASD Laufen</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.sprint)} Sprint</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.crouch)} Ducken</span>
                <span aria-hidden="true">·</span>
                <span>{canAimNow ? `${formatKeyCode(kb.aim)} Zielen · ${formatKeyCode(kb.punch)} Feuern` : `${formatKeyCode(kb.punch)} Schlagen`}</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.interact)} Aktion</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.map)} Karte</span>
                <span aria-hidden="true">·</span>
                <span>H Hilfe</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* TABBED SETTINGS MODAL */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onClose={onCloseSettings}
          onUpdateSettings={onUpdateSettings}
          onSelectTimePreset={onSelectTimePreset}
          onResetSave={onResetSave}
          onCapturingKeyChange={onCapturingKeyChange}
        />
      )}

      {/* CONTROLS CHEAT-SHEET MODAL */}
      {helpOpen && !settingsOpen && (
        <ControlsHelpModal keyBindings={settings.keyBindings} onClose={onCloseHelp} />
      )}

      {/* REWORKED SHOP & VAN MODALS */}
      <ShopModals
        hud={hud}
        activeMenuKey={activeMenuKey}
        clampedMenuFocusIdx={clampedMenuFocusIdx}
        setMenuFocusIdx={setMenuFocusIdx}
        tableNpc={tableNpc}
        hookedNpcs={hookedNpcs}
        playerOrgans={playerOrgans}
        playerValuables={playerValuables}
        ownedWeapons={ownedWeapons}
        equippedWeapon={equippedWeapon}
        pistolSuppressed={pistolSuppressed}
        gasShopTitle={gasShopTitle}
        ownedUpgrades={ownedUpgrades}
        vanSpikesEquipped={vanSpikesEquipped}
        crowbarUsesLeft={crowbarUsesLeft}
        consumables={consumables}
        marcoContractState={marcoContractState}
        marcoCooldownMs={marcoCooldownMs}
        onAcceptMarcoContract={onAcceptMarcoContract}
        onDeliverMarcoContract={onDeliverMarcoContract}
        onMarkMarcoContractHouse={onMarkMarcoContractHouse}
        onCloseTableModal={onCloseTableModal}
        onCloseHooksModal={onCloseHooksModal}
        onMoveHookedToTable={onMoveHookedToTable}
        onRemoveHookedBody={onRemoveHookedBody}
        onCloseCraftingTable={onCloseCraftingTable}
        onCraftPistolSuppressor={onCraftPistolSuppressor}
        onTakeOrgan={onTakeOrgan}
        onTakeAllOrgans={onTakeAllOrgans}
        onRemoveTableBody={onRemoveTableBody}
        onCloseOrganBuyer={onCloseOrganBuyer}
        onSellOrgan={onSellOrgan}
        onSellAllOrgans={onSellAllOrgans}
        onCloseFenceDealer={onCloseFenceDealer}
        onSellValuable={onSellValuable}
        onSellAllValuables={onSellAllValuables}
        onCloseWeaponDealer={onCloseWeaponDealer}
        onBuyWeapon={onBuyWeapon}
        onToggleEquipWeapon={onToggleEquipWeapon}
        onCloseGasShop={onCloseGasShop}
        onBuyConsumable={onBuyConsumable}
        onCloseAutoShop={onCloseAutoShop}
        onBuyAutoShopUpgrade={onBuyAutoShopUpgrade}
        onSetWaypoint={onSetWaypoint}
      />
    </>
  );
}
