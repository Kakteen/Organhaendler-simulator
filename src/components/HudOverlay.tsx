import { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  BriefcaseMedical,
  Car,
  Check,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Crosshair,
  Focus,
  Hammer,
  Hand,
  HeartPulse,
  Lock,
  Map,
  MapPin,
  Moon,
  RotateCcw,
  Settings,
  ShoppingBag,
  Sun,
  Sunrise,
  Sunset,
  Swords,
  Target,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  AutoShopUpgradeItem,
  ConsumableItem,
  ControlSettings,
  HudSnapshot,
  KeyAction,
  OrganItem,
  VanBodyEntry,
  WeaponItem,
  WeatherMode,
} from '../types/game';
import {
  canAimWeapon,
  isBodyDismembered,
  MAX_VAN_HOOKS,
} from '../game/combatPhysics';
import { GAS_SHOP_ITEMS, getOwnedHotbarConsumables } from '../game/consumables';
import {
  AUTO_SHOP_UPGRADES,
  DEFAULT_KEY_BINDINGS,
  formatKeyCode,
  getOrganQualityMeta,
  getPreviousRequiredWeapon,
  KEY_ACTION_LABELS,
  WEALTH_TIER_LABELS,
  WEAPON_SHOP_ITEMS,
} from '../game/worldData';
import { detectMobileOrTablet, type GraphicsQualityChoice } from '../game/graphicsQuality';
import { TIME_PRESET_MINUTES, WEATHER_LABELS } from '../game/weather';
import { Minimap } from './Minimap';

interface HudOverlayProps {
  hud: HudSnapshot;
  touchEnabled: boolean;
  settings: ControlSettings;
  settingsOpen: boolean;
  tableModalOpen: boolean;
  hooksModalOpen: boolean;
  craftingTableOpen: boolean;
  tableNpc: VanBodyEntry | null;
  hookedNpcs: VanBodyEntry[];
  organBuyerOpen: boolean;
  playerOrgans: OrganItem[];
  weaponDealerOpen: boolean;
  ownedWeapons: string[];
  equippedWeapon: string | null;
  pistolSuppressed: boolean;
  gasShopOpen: boolean;
  gasShopTitle: string;
  autoShopOpen: boolean;
  ownedUpgrades: string[];
  vanSpikesEquipped: boolean;
  consumables: Record<string, number>;
  onOpenLargeMap: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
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
  onCloseWeaponDealer: () => void;
  onBuyWeapon: (item: WeaponItem) => void;
  onToggleEquipWeapon: (weaponId: string) => void;
  onSelectWeapon: (weaponId: string | null) => void;
  onCloseGasShop: () => void;
  onBuyConsumable: (item: ConsumableItem) => void;
  onCloseAutoShop: () => void;
  onBuyAutoShopUpgrade: (upgrade: AutoShopUpgradeItem) => void;
  onConsumeItem: (item: ConsumableItem) => void;
  onToggleAim: () => void;
  onSelectTimePreset: (minutes: number) => void;
  onResetSave: () => void;
}

const KEY_ACTIONS_ORDER: KeyAction[] = [
  'forward',
  'backward',
  'left',
  'right',
  'sprint',
  'crouch',
  'jump',
  'interact',
  'punch',
  'aim',
  'map',
];

function renderConsumableIcon(itemId: string) {
  switch (itemId) {
    case 'item-beer':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 mb-0.5" aria-hidden="true">
          <rect x="9" y="2" width="6" height="4" rx="1" fill="#fbbf24" />
          <path d="M9 6h6l1.5 3.5V20a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V9.5L9 6z" fill="#16a34a" stroke="#14532d" strokeWidth="1.4" />
          <rect x="9.5" y="12" width="5" height="4.5" rx="0.6" fill="#fef3c7" />
        </svg>
      );
    case 'item-cigarettes':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 mb-0.5" aria-hidden="true">
          <rect x="2" y="13" width="14" height="4.5" rx="1" fill="#f8fafc" stroke="#334155" strokeWidth="1.2" />
          <rect x="2" y="13" width="5" height="4.5" rx="1" fill="#d97706" />
          <rect x="16" y="13" width="2.5" height="4.5" fill="#ef4444" />
          <path d="M18 10c0-2 2-2.5 2-4.5M21 11c0-1.5 1.2-2.2 1.2-3.8" fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'item-bananas':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 mb-0.5" aria-hidden="true">
          <path d="M5 17c4.5 2.8 11.5.5 14-6.5.6-1.8.4-3.8-.5-5-.5.8-.7 1.7-1.4 2.8-2.2 3.4-6.5 6.4-11 6.4-.8 0-1.5.8-1.1 2.3z" fill="#facc15" stroke="#854d0e" strokeWidth="1.3" />
          <path d="M18.2 4.5l1.3-1.2" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'item-donuts':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 mb-0.5" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#d97706" stroke="#78350f" strokeWidth="1.3" />
          <path d="M4.5 11.5c1.5-4.5 5-7 7.5-7s6.2 2.5 7.5 7c-1.8 1.5-3.2.2-4.7 1.3-1.6 1.2-3.4.3-5.2 1.1-1.9.9-3.7-.3-5.1-2.4z" fill="#f472b6" />
          <circle cx="12" cy="12" r="2.8" fill="#171717" />
        </svg>
      );
    case 'item-cola':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 mb-0.5" aria-hidden="true">
          <rect x="7" y="4" width="10" height="16" rx="2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.3" />
          <rect x="7.5" y="4" width="9" height="2" rx="1" fill="#e2e8f0" />
          <path d="M8.5 12h7" stroke="#fef2f2" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 mb-0.5" aria-hidden="true">
          <rect x="5" y="4" width="14" height="16" rx="2" fill="#f97316" stroke="#9a3412" strokeWidth="1.3" />
          <circle cx="12" cy="12" r="3.4" fill="#fde047" />
        </svg>
      );
  }
}

export function HudOverlay({
  hud,
  touchEnabled,
  settings,
  settingsOpen,
  tableModalOpen,
  hooksModalOpen,
  craftingTableOpen,
  tableNpc,
  hookedNpcs,
  organBuyerOpen,
  playerOrgans,
  weaponDealerOpen,
  ownedWeapons,
  equippedWeapon,
  pistolSuppressed,
  gasShopOpen,
  gasShopTitle,
  autoShopOpen,
  ownedUpgrades,
  vanSpikesEquipped,
  consumables,
  onOpenLargeMap,
  onOpenSettings,
  onCloseSettings,
  onUpdateSettings,
  onCapturingKeyChange,
  onCloseTableModal,
  onOpenHooksModal: _onOpenHooksModal,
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
}: HudOverlayProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [capturingAction, setCapturingAction] = useState<KeyAction | null>(null);
  const [menuFocusIdx, setMenuFocusIdx] = useState(0);

  const activeMenuKey:
    | 'crafting'
    | 'table'
    | 'hooks'
    | 'organBuyer'
    | 'weaponDealer'
    | 'gasShop'
    | 'autoShop'
    | null = settingsOpen
    ? null
    : craftingTableOpen
      ? 'crafting'
      : tableModalOpen && tableNpc
        ? 'table'
        : hooksModalOpen
          ? 'hooks'
          : organBuyerOpen
            ? 'organBuyer'
            : weaponDealerOpen
              ? 'weaponDealer'
              : gasShopOpen
                ? 'gasShop'
                : autoShopOpen
                  ? 'autoShop'
                  : null;

  useEffect(() => {
    setMenuFocusIdx(0);
  }, [activeMenuKey]);

  useEffect(() => {
    if (!settingsOpen) {
      setCapturingAction(null);
    }
  }, [settingsOpen]);

  useEffect(() => {
    onCapturingKeyChange?.(capturingAction !== null);
  }, [capturingAction, onCapturingKeyChange]);

  useEffect(() => {
    if (!capturingAction) return;
    const onKeyCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setCapturingAction(null);
        return;
      }
      const nextBindings = { ...settings.keyBindings };
      const previousCode = nextBindings[capturingAction];
      // Swap if another action already uses the pressed key
      for (const action of KEY_ACTIONS_ORDER) {
        if (action !== capturingAction && nextBindings[action] === e.code) {
          nextBindings[action] = previousCode;
        }
      }
      nextBindings[capturingAction] = e.code;
      onUpdateSettings({ ...settings, keyBindings: nextBindings });
      setCapturingAction(null);
    };
    window.addEventListener('keydown', onKeyCapture, true);
    return () => window.removeEventListener('keydown', onKeyCapture, true);
  }, [capturingAction, settings, onUpdateSettings]);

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
    tableModalOpen ||
    hooksModalOpen ||
    craftingTableOpen ||
    organBuyerOpen ||
    weaponDealerOpen ||
    gasShopOpen ||
    autoShopOpen;

  const kb = settings.keyBindings;
  const totalOrganInventoryValue = playerOrgans.reduce((sum, o) => sum + o.value, 0);
  const vanParkedInBlackMarket = hud.vanUnderground && !hud.inVehicle;
  const vanParkedInAutoShop = hud.vanInAutoShop && !hud.vanUnderground && !hud.inVehicle;
  const ownedHotbarItems = getOwnedHotbarConsumables(consumables);

  // Build ordered keyboard-selectable actions for whichever gameplay menu is open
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
          if (canAfford) onBuyConsumable(item);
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

  const menuNavRef = useRef({
    activeMenuKey,
    menuActions,
    clampedMenuFocusIdx,
  });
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
    if (!activeMenuKey || capturingAction) return;
    const onMenuKeyDown = (e: KeyboardEvent) => {
      const cur = menuNavRef.current;
      const total = cur.menuActions.length;
      if (!cur.activeMenuKey || total === 0) return;

      if (e.code === 'ArrowDown' || e.code === 'KeyS' || (cur.activeMenuKey === 'crafting' && e.code === 'ArrowRight')) {
        e.preventDefault();
        e.stopPropagation();
        setMenuFocusIdx((prev) => (prev + 1) % total);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || (cur.activeMenuKey === 'crafting' && e.code === 'ArrowLeft')) {
        e.preventDefault();
        e.stopPropagation();
        setMenuFocusIdx((prev) => (prev - 1 + total) % total);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        if (e.repeat) return;
        e.preventDefault();
        e.stopPropagation();
        const item = cur.menuActions[cur.clampedMenuFocusIdx];
        if (item && !item.disabled) {
          item.onTrigger();
        }
      } else if (e.code.startsWith('Digit')) {
        if (e.repeat) return;
        const n = parseInt(e.code.slice(5), 10);
        if (n >= 1 && n <= total) {
          e.preventDefault();
          e.stopPropagation();
          setMenuFocusIdx(n - 1);
          const item = cur.menuActions[n - 1];
          if (item && !item.disabled) {
            item.onTrigger();
          }
        }
      }
    };
    window.addEventListener('keydown', onMenuKeyDown, true);
    return () => window.removeEventListener('keydown', onMenuKeyDown, true);
  }, [activeMenuKey, capturingAction]);

  return (
    <>
      {/* TOP BAR HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-2.5 sm:gap-3 sm:p-4">
        {/* Top-Left: Clickable Minimap + District / Van Info */}
        <div className="pointer-events-auto flex min-w-0 items-start gap-2 sm:gap-3">
          {!hud.inVanInterior && (
            <div className="hidden sm:block">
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
                onOpenLargeMap={onOpenLargeMap}
              />
            </div>
          )}

          <div className="min-w-0 max-w-[190px] sm:max-w-none rounded-xl border border-neon-cyan/30 bg-neutral-950/90 px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-lg shadow-neon-cyan">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <MapPin
                className="h-4 w-4 shrink-0"
                style={{ color: hud.inVanInterior ? '#f59e0b' : hud.district.accentColor }}
              />
              <span className="font-display truncate text-sm sm:text-base font-bold tracking-wide text-white">
                {hud.inVanInterior ? 'Schwarzer Van · Laderaum' : hud.district.name}
              </span>
              {!hud.inVanInterior && hud.district.wealthLabel && (
                <span
                  data-testid="hud-district-wealth"
                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${
                    hud.district.wealthTier === 'poor'
                      ? 'border-stone-500/60 bg-stone-800/85 text-stone-300'
                      : hud.district.wealthTier === 'rich'
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                        : 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                  }`}
                >
                  {hud.district.wealthLabel}
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-neutral-400 mt-0.5 truncate sm:whitespace-nowrap">
              {hud.inVanInterior
                ? `Liege: ${hud.tableHasNpc ? 'belegt' : 'frei'} · Fleischerhaken: ${hud.hookedCount}/${MAX_VAN_HOOKS}`
                : hud.district.subtitle}
            </p>
            <div className="mt-1 sm:mt-1.5 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-neutral-400 font-mono-num">
              <span>{hud.discoveredDistricts.length}/7 Bereiche</span>
              {hud.clock && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    data-testid="hud-weather-clock"
                    className="inline-flex items-center gap-1 text-neutral-200"
                  >
                    {hud.clock.weather === 'storm' ? (
                      <CloudLightning className="h-3.5 w-3.5 text-amber-300" />
                    ) : hud.clock.weather === 'rain' || hud.clock.weather === 'heavy_rain' ? (
                      <CloudRain className="h-3.5 w-3.5 text-sky-300" />
                    ) : hud.clock.weather === 'fog' ? (
                      <CloudFog className="h-3.5 w-3.5 text-slate-300" />
                    ) : hud.clock.weather === 'cloudy' ? (
                      <Cloud className="h-3.5 w-3.5 text-slate-300" />
                    ) : hud.clock.timeOfDay === 'night' || hud.clock.timeOfDay === 'late_night' ? (
                      <Moon className="h-3.5 w-3.5 text-sky-300" />
                    ) : hud.clock.timeOfDay === 'sunrise' ? (
                      <Sunrise className="h-3.5 w-3.5 text-amber-300" />
                    ) : hud.clock.timeOfDay === 'sunset' ? (
                      <Sunset className="h-3.5 w-3.5 text-orange-300" />
                    ) : (
                      <Sun className="h-3.5 w-3.5 text-amber-300" />
                    )}
                    <span>{hud.clock.timeString}</span>
                    <span className="text-neutral-400">
                      {WEATHER_LABELS[hud.clock.weather]}
                    </span>
                  </span>
                  </>
              )}
              {hud.carryingNpc && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-semibold">Trägt NPC</span>
                </>
              )}
              {equippedWeaponInfo && !hud.carryingNpc && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-300">
                    {equippedWeaponInfo.id === 'weapon-pistol' &&
                    pistolSuppressed &&
                    ownedWeapons.includes('item-suppressor')
                      ? 'Pistole (Schallgedämpft)'
                      : equippedWeaponInfo.name}
                  </span>
                </>
              )}
              {hud.activeBuffLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300 font-semibold">{hud.activeBuffLabel}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right: Organs, Cash, Proviant, Map, Controls Settings, Mute */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          {hud.organCount > 0 && (
            <div className="rounded-xl border border-rose-500/40 bg-neutral-950/90 px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-lg">
              <div className="text-[10px] sm:text-[11px] text-neutral-400">Organe</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-rose-400">
                {hud.organCount}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-neutral-700/80 bg-neutral-950/90 px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-lg">
            <div className="text-[10px] sm:text-[11px] text-neutral-400">Bargeld</div>
            <div className="font-mono-num text-sm sm:text-base font-bold text-emerald-400">
              ${hud.cash.toLocaleString('de-DE')}
            </div>
          </div>

          {!hud.inVanInterior && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLargeMap();
              }}
              className="flex h-10 w-10 sm:w-auto sm:h-11 items-center justify-center sm:gap-1.5 rounded-xl border border-neutral-700/80 bg-neutral-950/90 sm:px-3 text-xs font-semibold text-neutral-200 shadow-lg hover:bg-neutral-900 hover:text-white transition-colors whitespace-nowrap shrink-0"
              title={`Große Karte öffnen (${formatKeyCode(kb.map)})`}
              aria-label="Karte"
            >
              <Map className="h-4 w-4 text-amber-400" />
              <span className="hidden sm:inline">Karte</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setConfirmReset(false);
              onOpenSettings();
            }}
            className="flex h-10 w-10 sm:w-auto sm:h-11 items-center justify-center sm:gap-1.5 rounded-xl border border-neutral-700/80 bg-neutral-950/90 sm:px-3 text-xs font-semibold text-neutral-200 shadow-lg hover:bg-neutral-900 hover:text-white transition-colors whitespace-nowrap shrink-0"
            title="Steuerungseinstellungen (Esc)"
            aria-label="Steuerung"
          >
            <Settings className="h-4 w-4 text-sky-400" />
            <span className="hidden sm:inline">Steuerung</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onUpdateSettings({ ...settings, muted: !settings.muted });
            }}
            className="hidden sm:flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-700/80 bg-neutral-950/90 text-neutral-300 shadow-lg hover:text-white transition-colors shrink-0"
            aria-label={settings.muted ? 'Ton einschalten' : 'Ton stummschalten'}
          >
            {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* FIRST-PERSON VAN RETICLE */}
      {hud.inVanInterior && !anyOverlayModal && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <div className="h-2 w-2 rounded-full border border-white/80 bg-white/30" />
        </div>
      )}

      {/* PISTOL / REVOLVER SCREEN-CENTER CROSSHAIR (FADENKREUZ) */}
      {hud.isAiming && canAimNow && !anyOverlayModal && (
        <div
          data-testid="aim-crosshair"
          data-headlock={hud.aimHeadLocked ? 'true' : 'false'}
          className="pointer-events-none fixed left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2"
          aria-hidden="true"
        >
          <div className="relative h-10 w-10">
            {hud.aimHeadLocked && (
              <span className="absolute inset-1 rounded-full border border-rose-400/85" />
            )}
            <span
              className={`absolute left-1/2 top-0 h-2.5 w-0.5 -translate-x-1/2 rounded-full transition-colors ${
                hud.aimHeadLocked
                  ? 'bg-rose-400'
                  : hud.aimTargetInSight
                    ? 'bg-emerald-400'
                    : 'bg-white'
              }`}
            />
            <span
              className={`absolute left-1/2 bottom-0 h-2.5 w-0.5 -translate-x-1/2 rounded-full transition-colors ${
                hud.aimHeadLocked
                  ? 'bg-rose-400'
                  : hud.aimTargetInSight
                    ? 'bg-emerald-400'
                    : 'bg-white'
              }`}
            />
            <span
              className={`absolute top-1/2 left-0 h-0.5 w-2.5 -translate-y-1/2 rounded-full transition-colors ${
                hud.aimHeadLocked
                  ? 'bg-rose-400'
                  : hud.aimTargetInSight
                    ? 'bg-emerald-400'
                    : 'bg-white'
              }`}
            />
            <span
              className={`absolute top-1/2 right-0 h-0.5 w-2.5 -translate-y-1/2 rounded-full transition-colors ${
                hud.aimHeadLocked
                  ? 'bg-rose-400'
                  : hud.aimTargetInSight
                    ? 'bg-emerald-400'
                    : 'bg-white'
              }`}
            />
            <span
              className={`absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/70 transition-colors ${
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
        <div className="pointer-events-none fixed top-24 left-1/2 z-30 -translate-x-1/2">
          <div className="rounded-xl border border-emerald-500/40 bg-neutral-950/92 px-4 py-2 text-sm font-medium text-emerald-200 shadow-xl whitespace-nowrap">
            {hud.toastMessage}
          </div>
        </div>
      )}

      {/* CONTEXTUAL INTERACT PROMPT, SPEEDOMETER, ITEM HOTBAR & DESKTOP CONTROLS BAR */}
      <div
        className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 flex flex-col items-center gap-2 ${
          touchEnabled ? 'bottom-40' : 'bottom-4'
        }`}
      >
        {hud.inVehicle && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-400/45 bg-neutral-950/92 px-4 py-1.5 shadow-xl">
            <Car className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-semibold text-neutral-200">Schwarzer Van</span>
            <span className="font-mono-num text-sm font-bold text-amber-300">
              {hud.vehicleSpeedKmh} km/h
            </span>
          </div>
        )}

        {hud.nearbyPrompt && (
          <div className="rounded-xl border border-emerald-400/50 bg-neutral-950/92 px-4 py-2 text-center shadow-xl">
            <div className="text-xs font-bold text-emerald-300">
              {touchEnabled || hud.inVehicle
                ? hud.nearbyPrompt.label
                : `[${formatKeyCode(kb.interact)}] ${hud.nearbyPrompt.label}`}
            </div>
            <div className="text-[11px] text-neutral-300">{hud.nearbyPrompt.sublabel}</div>
          </div>
        )}

        {/* Bottom Item / Weapon Selection Hotbar + Desktop Aim Toggle Button */}
        {!hud.inVehicle && !hud.inVanInterior && (
          <div className="pointer-events-auto flex max-w-[96vw] items-center justify-center gap-1.5">
            <div
              data-testid="weapon-hotbar"
              className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-neutral-700/80 bg-neutral-950/92 p-1 sm:p-1.5 shadow-xl"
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
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (slot.owned) onSelectWeapon(slot.id);
                    }}
                    title={
                      slot.owned
                        ? `${slot.label}${isSuppressedPistol ? ' (Schallgedämpft)' : ''} [${slot.key}]`
                        : `${slot.label} (bei Viktor im Schwarzmarkt)`
                    }
                    className={`relative flex h-10 sm:h-12 min-w-[46px] sm:min-w-[68px] flex-col items-center justify-center rounded-lg border px-1 sm:px-2 text-[10px] font-semibold transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-inner'
                        : slot.owned
                          ? 'border-neutral-700/80 bg-neutral-900/90 text-neutral-300 hover:border-neutral-500 hover:text-white'
                          : 'border-neutral-800/70 bg-neutral-950/70 text-neutral-600 cursor-not-allowed'
                    }`}
                  >
                    <span className="absolute top-0.5 left-1 font-mono-num text-[9px] text-neutral-500">
                      {slot.key}
                    </span>
                    {isSuppressedPistol && (
                      <span
                        className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-emerald-400"
                        title="Schalldämpfer am Crafting-Table montiert"
                      />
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
                    <span className="truncate max-w-[54px] sm:max-w-[60px]">{slot.label}</span>
                  </button>
                );
              })}

              {ownedHotbarItems.length > 0 && (
                <div
                  aria-hidden="true"
                  className="hidden sm:block h-8 w-px bg-neutral-700/80 mx-0.5"
                />
              )}

              {ownedHotbarItems.map(({ item, qty, keyLabel }) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`consumable-slot-${item.id}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onConsumeItem(item);
                  }}
                  title={`${item.name} ${item.consumeVerb.toLowerCase()} · ${item.effectLabel} [${keyLabel}]`}
                  aria-label={`${item.name} ${item.consumeVerb} (${qty}x)`}
                  className="relative flex h-10 sm:h-12 min-w-[48px] sm:min-w-[68px] flex-col items-center justify-center rounded-lg border border-emerald-500/45 bg-emerald-950/55 px-1 sm:px-2 text-[10px] font-semibold text-emerald-100 hover:border-emerald-400 hover:bg-emerald-900/60 transition-colors"
                >
                  <span className="absolute top-0.5 left-1 font-mono-num text-[9px] text-emerald-400/90">
                    {keyLabel}
                  </span>
                  <span className="absolute top-0.5 right-1 font-mono-num text-[9px] font-bold text-amber-300">
                    {qty}x
                  </span>
                  {renderConsumableIcon(item.id)}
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
                title={`Zielen umschalten (${formatKeyCode(kb.aim)} oder Rechtsklick)`}
                className={`flex h-[54px] sm:h-[60px] items-center gap-2 rounded-xl border px-3.5 text-xs font-bold shadow-xl transition-colors ${
                  hud.isAiming
                    ? 'border-emerald-400 bg-emerald-500 text-neutral-950 hover:bg-emerald-400'
                    : 'border-sky-400/60 bg-neutral-950/92 text-sky-200 hover:border-sky-300 hover:bg-neutral-900'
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
                    {formatKeyCode(kb.aim)} / Rechtsklick
                  </div>
                </div>
              </button>
            )}
          </div>
        )}

        {!touchEnabled && (
          <div className="hidden md:flex items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-950/88 px-4 py-1.5 text-xs text-neutral-400 shadow-lg whitespace-nowrap">
            {hud.inVehicle ? (
              <>
                <span>
                  {formatKeyCode(kb.forward)}/{formatKeyCode(kb.backward)} Gas &amp; Rückwärts
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {formatKeyCode(kb.left)}/{formatKeyCode(kb.right)} Lenken
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.sprint)} Turbo</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.jump)} Bremse</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.interact)} Aussteigen</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.map)} Karte</span>
              </>
            ) : hud.inVanInterior ? (
              <>
                <span>
                  {formatKeyCode(kb.forward)}/{formatKeyCode(kb.left)}/{formatKeyCode(kb.backward)}/{formatKeyCode(kb.right)} Bewegen
                </span>
                <span aria-hidden="true">·</span>
                <span>Maus ziehen Umsehen</span>
                <span aria-hidden="true">·</span>
                <span>Liege / Haken / Table anklicken oder {formatKeyCode(kb.interact)}</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.interact)} an Tür Verlassen</span>
              </>
            ) : (
              <>
                <span>
                  {formatKeyCode(kb.forward)}/{formatKeyCode(kb.left)}/{formatKeyCode(kb.backward)}/{formatKeyCode(kb.right)} Laufen
                </span>
                <span aria-hidden="true">·</span>
                <span>Maus ziehen Kamera</span>
                <span aria-hidden="true">·</span>
                {canAimNow ? (
                  <>
                    <span>{formatKeyCode(kb.aim)} / Rechtsklick Zielen</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatKeyCode(kb.punch)} / Klick Schießen</span>
                  </>
                ) : (
                  <span>{formatKeyCode(kb.punch)} Schlagen</span>
                )}
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.interact)} Aktion / Van</span>
                {ownedHotbarItems.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>5–0 Item nutzen</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.map)} Karte</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* CONTROLS SETTINGS MODAL */}
      {settingsOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-neutral-700 bg-neutral-900 p-5 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Steuerungs-Einstellungen
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Kamera, Touch-Steuerung und Tastenbelegung frei anpassen
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseSettings}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                aria-label="Schließen"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 overflow-y-auto pr-1 text-sm">
              {/* Graphics Quality */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950/70 p-3.5">
                <div>
                  <div className="font-semibold text-white">Grafikqualität</div>
                  <div className="text-xs text-neutral-400">
                    {typeof window !== 'undefined' &&
                    detectMobileOrTablet({
                      hasCoarsePointer: window.matchMedia('(pointer: coarse)').matches,
                      maxTouchPoints: navigator.maxTouchPoints,
                      innerWidth: window.innerWidth,
                      userAgent: navigator.userAgent,
                    })
                      ? 'Auto optimiert iPad & Mobilgeräte für flüssige 60 FPS'
                      : 'Auflösung, Schatten und Lichter anpassen'}
                  </div>
                </div>
                <div
                  data-testid="graphics-quality-selector"
                  className="flex items-center gap-1 rounded-lg bg-neutral-900 p-1 border border-neutral-800 self-start sm:self-auto"
                >
                  {(
                    [
                      ['auto', 'Auto'],
                      ['low', 'Niedrig'],
                      ['medium', 'Mittel'],
                      ['high', 'Hoch'],
                    ] as const satisfies readonly [GraphicsQualityChoice, string][]
                  ).map(([q, label]) => (
                    <button
                      key={q}
                      type="button"
                      data-quality={q}
                      onClick={() => onUpdateSettings({ ...settings, graphicsQuality: q })}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        settings.graphicsQuality === q
                          ? 'bg-amber-500 text-neutral-950'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Weather & Time of Day */}
              <div className="space-y-3 rounded-xl border border-neutral-800 bg-neutral-950/70 p-3.5">
                <div>
                  <div className="font-semibold text-white">Wetter &amp; Tageszeit</div>
                  <div className="text-xs text-neutral-400">
                    Dynamisches Wetter, Regen und Tag-Nacht-Zyklus steuern
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-neutral-400">Wetter</div>
                  <div
                    data-testid="weather-mode-selector"
                    className="flex flex-wrap items-center gap-1 rounded-lg bg-neutral-900 p-1 border border-neutral-800"
                  >
                    {(
                      [
                        ['auto', 'Auto'],
                        ['clear', 'Klar'],
                        ['cloudy', 'Bewölkt'],
                        ['rain', 'Regen'],
                        ['heavy_rain', 'Starkregen'],
                        ['fog', 'Nebel'],
                        ['storm', 'Sturm'],
                      ] as const satisfies readonly [WeatherMode, string][]
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        data-weather={mode}
                        onClick={() => onUpdateSettings({ ...settings, weatherMode: mode })}
                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          settings.weatherMode === mode
                            ? 'bg-sky-400 text-neutral-950'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <div className="mb-1 text-[11px] font-medium text-neutral-400">
                      Tageszeit setzen
                    </div>
                    <div
                      data-testid="time-preset-selector"
                      className="flex flex-wrap items-center gap-1 rounded-lg bg-neutral-900 p-1 border border-neutral-800"
                    >
                      {(
                        [
                          ['sunrise', 'Morgen', TIME_PRESET_MINUTES.sunrise],
                          ['day', 'Tag', TIME_PRESET_MINUTES.day],
                          ['sunset', 'Abend', TIME_PRESET_MINUTES.sunset],
                          ['night', 'Nacht', TIME_PRESET_MINUTES.night],
                        ] as const
                      ).map(([key, label, mins]) => (
                        <button
                          key={key}
                          type="button"
                          data-time-preset={key}
                          onClick={() => onSelectTimePreset(mins)}
                          className="px-2.5 py-1.5 text-xs font-semibold rounded-md text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors cursor-pointer"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 text-[11px] font-medium text-neutral-400">Zeitverlauf</div>
                    <div
                      data-testid="time-scale-selector"
                      className="flex items-center gap-1 rounded-lg bg-neutral-900 p-1 border border-neutral-800"
                    >
                      {(
                        [
                          [0, 'Pause'],
                          [1, '1x'],
                          [3, '3x'],
                          [10, '10x'],
                        ] as const
                      ).map(([scale, label]) => (
                        <button
                          key={scale}
                          type="button"
                          data-time-scale={scale}
                          onClick={() => onUpdateSettings({ ...settings, timeScale: scale })}
                          className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            settings.timeScale === scale
                              ? 'bg-amber-500 text-neutral-950'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Touch HUD Mode */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-neutral-800 bg-neutral-950/70 p-3.5">
                <div>
                  <div className="font-semibold text-white">Touch-Steuerung</div>
                  <div className="text-xs text-neutral-400">
                    Virtueller Joystick &amp; Aktionstasten anzeigen
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-neutral-900 p-1 border border-neutral-800">
                  {(['auto', 'on', 'off'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, touchMode: mode })}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        settings.touchMode === mode
                          ? 'bg-amber-500 text-neutral-950'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      {mode === 'auto' ? 'Auto' : mode === 'on' ? 'An' : 'Aus'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Auto Follow Camera */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-neutral-800 bg-neutral-950/70 p-3.5">
                <div>
                  <div className="font-semibold text-white">Kamera folgt Spieler</div>
                  <div className="text-xs text-neutral-400">
                    Kamera richtet sich beim Laufen &amp; Fahren automatisch hinter dir aus
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      autoFollowCamera: !settings.autoFollowCamera,
                    })
                  }
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    settings.autoFollowCamera
                      ? 'bg-emerald-500 text-neutral-950'
                      : 'bg-neutral-800 text-neutral-300'
                  }`}
                >
                  {settings.autoFollowCamera ? 'Aktiv' : 'Aus'}
                </button>
              </div>

              {/* Auto-Aim (Head Lock) */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-neutral-800 bg-neutral-950/70 p-3.5">
                <div>
                  <div className="font-semibold text-white">Auto-Aim</div>
                  <div className="text-xs text-neutral-400">
                    Visiert beim Zielen mit der Pistole automatisch den Kopf an (Revolver ohne Auto-Aim)
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="auto-aim-toggle"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      autoAim: !settings.autoAim,
                    })
                  }
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    settings.autoAim
                      ? 'bg-emerald-500 text-neutral-950'
                      : 'bg-neutral-800 text-neutral-300'
                  }`}
                >
                  {settings.autoAim ? 'Aktiv' : 'Aus'}
                </button>
              </div>

              {/* Camera Sensitivity */}
              <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Kamera-Empfindlichkeit</span>
                  <span className="font-mono-num text-xs text-amber-400">
                    {settings.cameraSensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={settings.cameraSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      cameraSensitivity: parseFloat(e.target.value),
                    })
                  }
                  className="mt-2.5 w-full accent-amber-500"
                />
              </div>

              {/* Camera Distance */}
              <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Kamera-Abstand</span>
                  <span className="font-mono-num text-xs text-amber-400">
                    {settings.cameraDistance.toFixed(1)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={4.4}
                  max={9.5}
                  step={0.2}
                  value={settings.cameraDistance}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      cameraDistance: parseFloat(e.target.value),
                    })
                  }
                  className="mt-2.5 w-full accent-amber-500"
                />
              </div>

              {/* Invert Y */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-neutral-800 bg-neutral-950/70 p-3.5">
                <div>
                  <div className="font-semibold text-white">Y-Achse umkehren</div>
                  <div className="text-xs text-neutral-400">
                    Vertikale Kamerabewegung beim Umsehen invertieren
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, invertY: !settings.invertY })}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    settings.invertY
                      ? 'bg-amber-500 text-neutral-950'
                      : 'bg-neutral-800 text-neutral-300'
                  }`}
                >
                  {settings.invertY ? 'Umgekehrt' : 'Normal'}
                </button>
              </div>

              {/* Customizable Keybindings */}
              <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 p-3.5">
                <div className="flex items-center justify-between mb-2.5">
                  <div>
                    <div className="font-semibold text-white">Tastenbelegung anpassen</div>
                    <div className="text-xs text-neutral-400">
                      Taste anklicken und neue Taste drücken (Esc bricht ab)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturingAction(null);
                      onUpdateSettings({
                        ...settings,
                        keyBindings: { ...DEFAULT_KEY_BINDINGS },
                      });
                    }}
                    className="rounded-lg border border-neutral-700 px-2.5 py-1.5 text-xs font-medium text-neutral-300 hover:bg-neutral-800 hover:text-white"
                  >
                    Standardtasten
                  </button>
                </div>

                <div className="space-y-1.5">
                  {KEY_ACTIONS_ORDER.map((action) => {
                    const isCapturing = capturingAction === action;
                    return (
                      <div
                        key={action}
                        className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800/80 bg-neutral-900/70 px-3 py-2 text-xs"
                      >
                        <span className="text-neutral-200">{KEY_ACTION_LABELS[action]}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCapturingAction(isCapturing ? null : action)
                          }
                          className={`min-w-[104px] rounded-md border px-3 py-1.5 font-mono-num text-xs font-bold transition-colors ${
                            isCapturing
                              ? 'border-amber-400 bg-amber-500 text-neutral-950'
                              : 'border-neutral-700 bg-neutral-950 text-amber-300 hover:border-amber-400/70'
                          }`}
                        >
                          {isCapturing
                            ? 'Taste drücken...'
                            : formatKeyCode(settings.keyBindings[action])}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-neutral-800 pt-3">
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onResetSave}
                    className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-500"
                  >
                    Wirklich zurücksetzen
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg border border-neutral-700 px-2.5 py-2 text-xs text-neutral-300 hover:bg-neutral-800"
                  >
                    Abbrechen
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-neutral-700 px-3 py-2 text-xs font-medium text-neutral-300 hover:bg-neutral-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Spielstand zurücksetzen</span>
                </button>
              )}
              <button
                type="button"
                onClick={onCloseSettings}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-amber-400"
              >
                Fertig
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VAN CRAFTING-TABLE MODAL (PISTOLE + SCHALLDÄMPFER ZUSAMMENBAUEN) */}
      {craftingTableOpen && (() => {
        const hasPistol = ownedWeapons.includes('weapon-pistol');
        const hasSuppressor = ownedWeapons.includes('item-suppressor');
        const bothOwned = hasPistol && hasSuppressor;
        const assembled = bothOwned && pistolSuppressed;

        return (
          <div
            data-testid="crafting-table-modal"
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          >
            <div className="w-full max-w-md rounded-2xl border border-amber-500/45 bg-neutral-900 p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <Wrench className="h-5 w-5 text-amber-400" />
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Van Crafting-Table
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Waffen-Werkbank · Pistole &amp; Schalldämpfer montieren
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseCraftingTable}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                  aria-label="Schließen"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Clean Gunsmith Schematic Diagram */}
              <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-950/35 p-4 flex flex-col items-center">
                <svg
                  viewBox="0 0 300 105"
                  className="w-full max-w-[270px] h-24"
                  aria-label="Pistole und Schalldämpfer Skizze"
                >
                  {/* Gunsmithing mat grid */}
                  <rect
                    x="4"
                    y="4"
                    width="292"
                    height="97"
                    rx="10"
                    fill="none"
                    stroke="#10b981"
                    strokeOpacity="0.25"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                  {/* Pistol Silhouette */}
                  <g opacity={hasPistol ? 1 : 0.3}>
                    <rect x="40" y="26" width="108" height="22" rx="3" fill="#27272a" stroke="#71717a" strokeWidth="1.5" />
                    <rect x="44" y="29" width="98" height="10" rx="2" fill="#3f3f46" />
                    <rect x="48" y="48" width="96" height="10" rx="2" fill="#18181b" />
                    <polygon points="48,54 78,54 68,92 38,92" fill="#18181b" stroke="#52525b" strokeWidth="1.5" />
                    <rect x="84" y="55" width="22" height="14" rx="4" fill="none" stroke="#52525b" strokeWidth="2" />
                    <rect x="148" y="34" width="12" height="8" rx="1" fill="#a1a1aa" />
                    <circle cx="48" cy="24" r="2" fill="#22c55e" />
                    <circle cx="141" cy="24" r="2" fill="#22c55e" />
                  </g>
                  {/* Suppressor (either attached at muzzle x=160 or lying separately at x=196) */}
                  <g
                    transform={assembled ? 'translate(160, 29)' : 'translate(192, 62)'}
                    opacity={hasSuppressor ? 1 : 0.25}
                  >
                    <rect
                      x="0"
                      y="0"
                      width="84"
                      height="18"
                      rx="4"
                      fill={assembled ? '#111827' : '#1f2937'}
                      stroke={assembled ? '#34d399' : '#f59e0b'}
                      strokeWidth="1.8"
                    />
                    <line x1="12" y1="2" x2="12" y2="16" stroke="#52525b" strokeWidth="2" />
                    <line x1="30" y1="2" x2="30" y2="16" stroke="#3f3f46" strokeWidth="1.5" />
                    <line x1="50" y1="2" x2="50" y2="16" stroke="#3f3f46" strokeWidth="1.5" />
                    <line x1="70" y1="2" x2="70" y2="16" stroke="#3f3f46" strokeWidth="1.5" />
                  </g>
                </svg>
                <div className="mt-1 text-xs font-semibold">
                  {assembled ? (
                    <span className="text-emerald-300">
                      Status: Pistole + Schalldämpfer zusammengebaut
                    </span>
                  ) : bothOwned ? (
                    <span className="text-amber-300">
                      Status: Einzelteile bereit — kann zusammengebaut werden
                    </span>
                  ) : (
                    <span className="text-neutral-400">
                      Status: Teile unvollständig (bei Viktor im Schwarzmarkt kaufen)
                    </span>
                  )}
                </div>
              </div>

              {/* Component Checklist */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                <div
                  className={`rounded-xl border p-3 ${
                    hasPistol
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-neutral-800 bg-neutral-950/70 text-neutral-400'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>1. Pistole</span>
                    {hasPistol ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-neutral-500" />
                    )}
                  </div>
                  <div className="mt-1 text-[11px] opacity-85">
                    {hasPistol
                      ? 'Auf Werkbank bereit'
                      : `Fehlt (Viktor $${WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-pistol')?.price ?? 1850})`}
                  </div>
                </div>

                <div
                  className={`rounded-xl border p-3 ${
                    hasSuppressor
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-neutral-800 bg-neutral-950/70 text-neutral-400'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>2. Schalldämpfer</span>
                    {hasSuppressor ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-neutral-500" />
                    )}
                  </div>
                  <div className="mt-1 text-[11px] opacity-85">
                    {hasSuppressor
                      ? 'Auf Werkbank bereit'
                      : `Fehlt (Viktor $${WEAPON_SHOP_ITEMS.find((w) => w.id === 'item-suppressor')?.price ?? 850})`}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
                {bothOwned ? (
                  assembled ? (
                    <button
                      type="button"
                      data-testid="craft-detach-btn"
                      data-menu-focused={activeMenuKey === 'crafting' && clampedMenuFocusIdx === 0 ? 'true' : undefined}
                      onMouseEnter={() => setMenuFocusIdx(0)}
                      onClick={() => onCraftPistolSuppressor('detach')}
                      className={`rounded-lg border border-amber-400/60 bg-amber-500/20 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30 transition-colors ${
                        activeMenuKey === 'crafting' && clampedMenuFocusIdx === 0
                          ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900'
                          : ''
                      }`}
                    >
                      [1] Schalldämpfer abnehmen
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="craft-assemble-btn"
                      data-menu-focused={activeMenuKey === 'crafting' && clampedMenuFocusIdx === 0 ? 'true' : undefined}
                      onMouseEnter={() => setMenuFocusIdx(0)}
                      onClick={() => onCraftPistolSuppressor('assemble')}
                      className={`rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-neutral-950 hover:bg-emerald-400 transition-colors ${
                        activeMenuKey === 'crafting' && clampedMenuFocusIdx === 0
                          ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900'
                          : ''
                      }`}
                    >
                      [1] Zusammenbauen
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    disabled
                    data-menu-focused={activeMenuKey === 'crafting' && clampedMenuFocusIdx === 0 ? 'true' : undefined}
                    className={`rounded-lg bg-neutral-800 px-4 py-2.5 text-xs font-bold text-neutral-500 cursor-not-allowed ${
                      activeMenuKey === 'crafting' && clampedMenuFocusIdx === 0
                        ? 'ring-2 ring-neutral-500 ring-offset-2 ring-offset-neutral-900'
                        : ''
                    }`}
                  >
                    Beide Teile benötigt
                  </button>
                )}

                <button
                  type="button"
                  data-menu-focused={activeMenuKey === 'crafting' && clampedMenuFocusIdx === 1 ? 'true' : undefined}
                  onMouseEnter={() => setMenuFocusIdx(1)}
                  onClick={onCloseCraftingTable}
                  className={`rounded-lg bg-neutral-100 px-4 py-2.5 text-xs font-semibold text-neutral-950 hover:bg-white ${
                    activeMenuKey === 'crafting' && clampedMenuFocusIdx === 1
                      ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900'
                      : ''
                  }`}
                >
                  [2] Schließen
                </button>
              </div>
              <div className="mt-2.5 text-center text-[11px] text-neutral-500">
                ↑↓ / ←→ / W S Wählen · Enter / Leertaste Bestätigen · 1–2 Schnellwahl · Esc Schließen
              </div>
            </div>
          </div>
        );
      })()}

      {/* OPERATIONSLIEGE ORGAN INVENTORY MODAL */}
      {tableModalOpen && tableNpc && (
        <div
          data-testid="table-organ-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-neutral-900 p-5 shadow-2xl max-h-[86vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2.5">
                <BriefcaseMedical className="h-5 w-5 text-rose-400" />
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Operationsliege · {tableNpc.name}
                    {tableNpc.wealthClass
                      ? ` (${WEALTH_TIER_LABELS[tableNpc.wealthClass]})`
                      : ''}
                    {tableNpc.severedLimbs && isBodyDismembered(tableNpc.severedLimbs)
                      ? ' (Torso)'
                      : ''}
                  </h2>
                  <p className="text-xs text-neutral-400">
                    Organe entnehmen und im Schwarzmarkt bei Dr. Kroll verkaufen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseTableModal}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                aria-label="Schließen"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 overflow-y-auto pr-1">
              {tableNpc.organs.length === 0 ? (
                <div className="rounded-xl border border-neutral-800 bg-neutral-950/75 p-5 text-center text-sm text-neutral-300">
                  Alle Organe wurden entnommen. Der leere Körper liegt noch auf der Operationsliege —
                  entferne ihn, um Platz für den nächsten zu machen
                  {hookedNpcs.length > 0
                    ? ` (noch ${hookedNpcs.length}/${MAX_VAN_HOOKS} am Fleischerhaken).`
                    : '.'}
                </div>
              ) : (
                tableNpc.organs.map((organ, idx) => {
                  const focused = activeMenuKey === 'table' && clampedMenuFocusIdx === idx;
                  const qMeta = getOrganQualityMeta(organ);
                  const qBadgeClass =
                    qMeta.quality === 'low'
                      ? 'border-rose-500/50 bg-rose-950/60 text-rose-300'
                      : qMeta.quality === 'high'
                        ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300'
                        : 'border-amber-400/50 bg-amber-950/60 text-amber-300';
                  return (
                    <div
                      key={organ.uid}
                      data-menu-focused={focused ? 'true' : undefined}
                      onMouseEnter={() => setMenuFocusIdx(idx)}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                        focused
                          ? 'border-amber-400 bg-neutral-900 ring-2 ring-amber-400/70'
                          : 'border-neutral-800 bg-neutral-950/75'
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                          <span>
                            <span className="mr-1.5 font-mono-num text-xs text-amber-400">
                              [{idx + 1}]
                            </span>
                            {organ.name}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${qBadgeClass}`}
                          >
                            Qualität: {qMeta.qualityLabel} ({qMeta.qualityPercent}%)
                          </span>
                        </div>
                        <div className="text-xs font-mono-num text-emerald-400 mt-0.5">
                          Schwarzmarkt-Wert: ${organ.value}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTakeOrgan(organ.uid)}
                        className="rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-400 transition-colors"
                      >
                        Entnehmen
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
              {tableNpc.organs.length > 0 ? (
                <button
                  type="button"
                  data-menu-focused={
                    activeMenuKey === 'table' && clampedMenuFocusIdx === tableNpc.organs.length
                      ? 'true'
                      : undefined
                  }
                  onMouseEnter={() => setMenuFocusIdx(tableNpc.organs.length)}
                  onClick={onTakeAllOrgans}
                  className={`rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-emerald-400 ${
                    activeMenuKey === 'table' && clampedMenuFocusIdx === tableNpc.organs.length
                      ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900'
                      : ''
                  }`}
                >
                  [{tableNpc.organs.length + 1}] Alle entnehmen ({tableNpc.organs.length})
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="remove-table-body-btn"
                  data-menu-focused={
                    activeMenuKey === 'table' && clampedMenuFocusIdx === 0
                      ? 'true'
                      : undefined
                  }
                  onMouseEnter={() => setMenuFocusIdx(0)}
                  onClick={onRemoveTableBody}
                  className={`rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-amber-400 ${
                    activeMenuKey === 'table' && clampedMenuFocusIdx === 0
                      ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900'
                      : ''
                  }`}
                >
                  [1] Körper aus dem Van tragen
                </button>
              )}
              {(() => {
                const closeIdx =
                  tableNpc.organs.length > 0 ? tableNpc.organs.length + 1 : 1;
                const closeFocused =
                  activeMenuKey === 'table' && clampedMenuFocusIdx === closeIdx;
                return (
                  <button
                    type="button"
                    data-menu-focused={closeFocused ? 'true' : undefined}
                    onMouseEnter={() => setMenuFocusIdx(closeIdx)}
                    onClick={onCloseTableModal}
                    className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white ${
                      closeFocused ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900' : ''
                    }`}
                  >
                    [{closeIdx + 1}] Schließen
                  </button>
                );
              })()}
            </div>
            <div className="mt-2 text-center text-[11px] text-neutral-500">
              ↑↓ / W S Wählen · Enter / Leertaste Ausführen · 1–9 Schnellwahl · Esc Schließen
            </div>
          </div>
        </div>
      )}

      {/* FLEISCHERHAKEN STORAGE MODAL (MAX 5 EXTRA NPCS) */}
      {hooksModalOpen && (() => {
        const closeIdx = hookedNpcs.length;
        const closeFocused = activeMenuKey === 'hooks' && clampedMenuFocusIdx === closeIdx;

        return (
          <div
            data-testid="van-hooks-modal"
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          >
            <div className="w-full max-w-lg rounded-2xl border border-rose-500/45 bg-neutral-900 p-5 shadow-2xl max-h-[86vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <Anchor className="h-5 w-5 text-rose-400" />
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Fleischerhaken · {hookedNpcs.length}/{MAX_VAN_HOOKS}
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Neben dem Crafting-Table aufgehängt — bei freier Liege umladen
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseHooksModal}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                  aria-label="Schließen"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {tableNpc && (
                <div className="mt-3 rounded-xl border border-amber-500/45 bg-amber-500/12 px-4 py-2.5 text-xs leading-relaxed text-amber-100">
                  <span className="font-bold text-amber-300">Operationsliege belegt:</span>{' '}
                  „{tableNpc.name}“ liegt noch auf der Liege. Entnimm dort zuerst die Organe oder
                  entferne den Körper, bevor du einen Körper vom Haken auflegst.
                </div>
              )}

              <div className="mt-4 space-y-2.5 overflow-y-auto pr-1">
                {hookedNpcs.length === 0 ? (
                  <div className="rounded-xl border border-neutral-800 bg-neutral-950/75 p-5 text-center text-sm text-neutral-400">
                    Alle {MAX_VAN_HOOKS} Fleischerhaken sind leer. Wenn die Operationsliege belegt ist,
                    werden weitere eingeladene NPCs automatisch hier aufgehängt.
                  </div>
                ) : (
                  hookedNpcs.map((npc, idx) => {
                    const focused = activeMenuKey === 'hooks' && clampedMenuFocusIdx === idx;
                    const isTorso = isBodyDismembered(npc.severedLimbs);
                    const totalVal = npc.organs.reduce((s, o) => s + o.value, 0);
                    return (
                      <div
                        key={npc.uid}
                        data-menu-focused={focused ? 'true' : undefined}
                        onMouseEnter={() => setMenuFocusIdx(idx)}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                          focused
                            ? 'border-amber-400 bg-neutral-900 ring-2 ring-amber-400/70'
                            : 'border-neutral-800 bg-neutral-950/75'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">
                            <span className="mr-1.5 font-mono-num text-xs text-amber-400">
                              [{idx + 1}]
                            </span>
                            {npc.name}
                            {npc.wealthClass ? ` (${WEALTH_TIER_LABELS[npc.wealthClass]})` : ''}
                            {isTorso ? ' (Torso)' : ''}
                          </div>
                          <div className="text-xs font-mono-num text-emerald-400">
                            {npc.organs.length} Organe · Gesamtwert ${totalVal}
                            {npc.organs.length > 0
                              ? ` · Qualität: ${getOrganQualityMeta(npc.organs[0]).qualityLabel}`
                              : ''}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={Boolean(tableNpc)}
                            onClick={() => onMoveHookedToTable(npc.uid)}
                            className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                              !tableNpc
                                ? 'bg-emerald-500 text-neutral-950 hover:bg-emerald-400'
                                : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                            }`}
                          >
                            {tableNpc ? 'Liege belegt' : 'Auf Liege legen'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveHookedBody(npc.uid)}
                            title="Körper vom Haken entfernen"
                            aria-label={`${npc.name} entfernen`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900 text-neutral-400 hover:border-red-500/60 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
                <span className="text-[11px] text-neutral-500">
                  ↑↓ / W S Wählen · Enter Auflegen · 1–{closeIdx + 1} · Esc
                </span>
                <button
                  type="button"
                  data-menu-focused={closeFocused ? 'true' : undefined}
                  onMouseEnter={() => setMenuFocusIdx(closeIdx)}
                  onClick={onCloseHooksModal}
                  className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white ${
                    closeFocused ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900' : ''
                  }`}
                >
                  [{closeIdx + 1}] Schließen
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* DR. KROLL - ORGAN BUYER MODAL */}
      {organBuyerOpen && (() => {
        const closeIdx = playerOrgans.length > 0 ? playerOrgans.length + 1 : 0;
        const sellAllFocused =
          activeMenuKey === 'organBuyer' && clampedMenuFocusIdx === playerOrgans.length;
        const closeFocused =
          activeMenuKey === 'organBuyer' && clampedMenuFocusIdx === closeIdx;

        return (
          <div
            data-testid="organ-buyer-modal"
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          >
            <div className="w-full max-w-lg rounded-2xl border border-emerald-500/40 bg-neutral-900 p-5 shadow-2xl max-h-[86vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <HeartPulse className="h-5 w-5 text-emerald-400" />
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Dr. Kroll · Organ-Ankauf
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Bargeld:{' '}
                      <span className="font-mono-num text-emerald-400 font-semibold">
                        ${hud.cash.toLocaleString('de-DE')}
                      </span>{' '}
                      · Inventar: {playerOrgans.length} Organe
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseOrganBuyer}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                  aria-label="Schließen"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {!vanParkedInBlackMarket && (
                <div
                  data-testid="kroll-van-warning"
                  className="mt-3 rounded-xl border border-amber-500/45 bg-amber-500/12 px-4 py-3 text-xs leading-relaxed text-amber-100"
                >
                  <span className="font-bold text-amber-300">Dr. Kroll:</span> „Dein Schwarzer Van
                  muss hier unten geparkt sein, weil da die Organe drin sind! Fahr nach{' '}
                  <span className="font-semibold text-amber-300">East Harbor</span> — dort findest du
                  einen <span className="font-semibold text-emerald-300">offenen Container</span>,
                  das ist ein geheimer Auto-Fahrstuhl direkt nach unten.“
                </div>
              )}

              <div className="mt-4 space-y-2.5 overflow-y-auto pr-1">
                {playerOrgans.length === 0 ? (
                  <div className="rounded-xl border border-neutral-800 bg-neutral-950/75 p-5 text-center text-sm text-neutral-400">
                    Du hast aktuell keine Organe dabei. Schlage in der Stadt einen NPC bewusstlos,
                    trage ihn hinten in deinen Schwarzen Van und entnimm die Organe auf der
                    Operationsliege.
                  </div>
                ) : (
                  playerOrgans.map((organ, idx) => {
                    const focused = activeMenuKey === 'organBuyer' && clampedMenuFocusIdx === idx;
                    const qMeta = getOrganQualityMeta(organ);
                    const qBadgeClass =
                      qMeta.quality === 'low'
                        ? 'border-rose-500/50 bg-rose-950/60 text-rose-300'
                        : qMeta.quality === 'high'
                          ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300'
                          : 'border-amber-400/50 bg-amber-950/60 text-amber-300';
                    return (
                      <div
                        key={organ.uid}
                        data-menu-focused={focused ? 'true' : undefined}
                        onMouseEnter={() => setMenuFocusIdx(idx)}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                          focused
                            ? 'border-amber-400 bg-neutral-900 ring-2 ring-amber-400/70'
                            : 'border-neutral-800 bg-neutral-950/75'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                            <span>
                              <span className="mr-1.5 font-mono-num text-xs text-amber-400">
                                [{idx + 1}]
                              </span>
                              {organ.name}
                            </span>
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${qBadgeClass}`}
                            >
                              Qualität: {qMeta.qualityLabel} ({qMeta.qualityPercent}%) · {WEALTH_TIER_LABELS[qMeta.donorWealth]}
                            </span>
                          </div>
                          <div className="text-xs font-mono-num text-emerald-400 mt-0.5">
                            Schwarzmarkt-Preis: +${organ.value}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!vanParkedInBlackMarket}
                          onClick={() => onSellOrgan(organ.uid)}
                          className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                            vanParkedInBlackMarket
                              ? 'bg-emerald-500 text-neutral-950 hover:bg-emerald-400'
                              : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                          }`}
                        >
                          Verkaufen (+${organ.value})
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
                {playerOrgans.length > 0 ? (
                  <button
                    type="button"
                    disabled={!vanParkedInBlackMarket}
                    data-menu-focused={sellAllFocused ? 'true' : undefined}
                    onMouseEnter={() => setMenuFocusIdx(playerOrgans.length)}
                    onClick={onSellAllOrgans}
                    className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
                      vanParkedInBlackMarket
                        ? 'bg-emerald-400 text-neutral-950 hover:bg-emerald-300'
                        : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                    } ${sellAllFocused ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900' : ''}`}
                  >
                    [{playerOrgans.length + 1}] Alle verkaufen (+${totalOrganInventoryValue.toLocaleString('de-DE')})
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  data-menu-focused={closeFocused ? 'true' : undefined}
                  onMouseEnter={() => setMenuFocusIdx(closeIdx)}
                  onClick={onCloseOrganBuyer}
                  className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white ${
                    closeFocused ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900' : ''
                  }`}
                >
                  [{closeIdx + 1}] Zurück in die Halle
                </button>
              </div>
              <div className="mt-2 text-center text-[11px] text-neutral-500">
                ↑↓ / W S Wählen · Enter / Leertaste Ausführen · 1–9 Schnellwahl · Esc Schließen
              </div>
            </div>
          </div>
        );
      })()}

      {/* VIKTOR - WEAPON DEALER MODAL */}
      {weaponDealerOpen && (() => {
        const closeIdx = WEAPON_SHOP_ITEMS.length;
        const closeFocused = activeMenuKey === 'weaponDealer' && clampedMenuFocusIdx === closeIdx;

        return (
          <div
            data-testid="weapon-dealer-modal"
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          >
            <div className="w-full max-w-lg rounded-2xl border border-amber-500/40 bg-neutral-900 p-5 shadow-2xl max-h-[86vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <Swords className="h-5 w-5 text-amber-400" />
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Viktor · Waffenhändler
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Bargeld verfügbar:{' '}
                      <span className="font-mono-num text-emerald-400 font-semibold">
                        ${hud.cash.toLocaleString('de-DE')}
                      </span>{' '}
                      · Waffen werden nacheinander freigeschaltet
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseWeaponDealer}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                  aria-label="Schließen"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 space-y-3 overflow-y-auto pr-1">
                {WEAPON_SHOP_ITEMS.map((item, idx) => {
                  const owned = ownedWeapons.includes(item.id);
                  const isEquipped = equippedWeapon === item.id;
                  const prevRequired = item.isGear ? null : getPreviousRequiredWeapon(item.id);
                  const unlocked = !prevRequired || ownedWeapons.includes(prevRequired.id);
                  const canAfford = hud.cash >= item.price;
                  const focused = activeMenuKey === 'weaponDealer' && clampedMenuFocusIdx === idx;

                  return (
                    <div
                      key={item.id}
                      data-menu-focused={focused ? 'true' : undefined}
                      onMouseEnter={() => setMenuFocusIdx(idx)}
                      className={`rounded-xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                        focused
                          ? 'border-amber-400 bg-neutral-900 ring-2 ring-amber-400/75'
                          : 'border-neutral-800 bg-neutral-950/75'
                      } ${!owned && !unlocked ? 'opacity-65' : ''}`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-xs text-amber-400">[{idx + 1}]</span>
                          {item.isRanged && <Crosshair className="h-3.5 w-3.5 text-amber-400" />}
                          <span className="text-sm font-semibold text-white">{item.name}</span>
                        </div>
                        <p className="text-xs text-neutral-400">{item.description}</p>
                        <div className="text-xs font-mono-num text-amber-400">
                          {!owned && !unlocked && prevRequired
                            ? `Benötigt zuerst: ${prevRequired.name}`
                            : item.effectLabel}
                        </div>
                      </div>

                      {owned ? (
                        item.isGear ? (
                          <span className="shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 whitespace-nowrap">
                            Aktiv
                          </span>
                        ) : item.isAttachment ? (
                          <span className="shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 whitespace-nowrap">
                            {pistolSuppressed ? 'Montiert (Van)' : 'Im Van-Crafting-Table'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onToggleEquipWeapon(item.id)}
                            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                              isEquipped
                                ? 'border border-amber-400 bg-amber-500 text-neutral-950 hover:bg-amber-400'
                                : 'border border-neutral-600 bg-neutral-800 text-neutral-200 hover:bg-neutral-700'
                            }`}
                          >
                            {isEquipped ? 'Ausgerüstet' : 'Ausrüsten'}
                          </button>
                        )
                      ) : !unlocked ? (
                        <span className="shrink-0 flex items-center gap-1 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs font-semibold text-neutral-400 whitespace-nowrap">
                          <Lock className="h-3.5 w-3.5" />
                          <span>${item.price}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyWeapon(item)}
                          className={`shrink-0 rounded-lg px-4 py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                            canAfford
                              ? 'bg-amber-400 text-neutral-950 hover:bg-amber-300'
                              : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                          }`}
                        >
                          ${item.price}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
                <span className="text-[11px] text-neutral-500">
                  ↑↓ / W S Wählen · Enter / Leertaste Kaufen/Ausrüsten · 1–{closeIdx + 1} · Esc
                </span>
                <button
                  type="button"
                  data-menu-focused={closeFocused ? 'true' : undefined}
                  onMouseEnter={() => setMenuFocusIdx(closeIdx)}
                  onClick={onCloseWeaponDealer}
                  className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white ${
                    closeFocused ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900' : ''
                  }`}
                >
                  [{closeIdx + 1}] Zurück in die Halle
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* GAS STATION SHOP MODAL (TANKSTELLE) */}
      {gasShopOpen && (() => {
        const closeIdx = GAS_SHOP_ITEMS.length;
        const closeFocused = activeMenuKey === 'gasShop' && clampedMenuFocusIdx === closeIdx;

        return (
          <div
            data-testid="gas-shop-modal"
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          >
            <div className="w-full max-w-lg rounded-2xl border border-rose-500/40 bg-neutral-900 p-5 shadow-2xl max-h-[86vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="h-5 w-5 text-rose-400" />
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      {gasShopTitle || 'Tankstelle'} · Kasse
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Bargeld:{' '}
                      <span className="font-mono-num text-emerald-400 font-semibold">
                        ${hud.cash.toLocaleString('de-DE')}
                      </span>{' '}
                      · Einkauf wandert direkt in deine Inventar-Leiste unten
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseGasShop}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                  aria-label="Schließen"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 space-y-2.5 overflow-y-auto pr-1">
                {GAS_SHOP_ITEMS.map((item, idx) => {
                  const ownedQty = consumables[item.id] ?? 0;
                  const canAfford = hud.cash >= item.price;
                  const focused = activeMenuKey === 'gasShop' && clampedMenuFocusIdx === idx;

                  return (
                    <div
                      key={item.id}
                      data-menu-focused={focused ? 'true' : undefined}
                      onMouseEnter={() => setMenuFocusIdx(idx)}
                      className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                        focused
                          ? 'border-amber-400 bg-neutral-900 ring-2 ring-amber-400/75'
                          : 'border-neutral-800 bg-neutral-950/75'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-num text-xs text-amber-400">[{idx + 1}]</span>
                          <span className="text-sm font-semibold text-white">{item.name}</span>
                          {ownedQty > 0 && (
                            <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-emerald-300">
                              Im Inventar: {ownedQty}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-400">{item.description}</p>
                        <div className="text-[11px] font-mono-num text-amber-300">
                          {item.effectLabel}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyConsumable(item)}
                        className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                          canAfford
                            ? 'bg-amber-400 text-neutral-950 hover:bg-amber-300'
                            : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                        }`}
                      >
                        Kaufen ${item.price}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
                <span className="text-[11px] text-neutral-500">
                  ↑↓ / W S Wählen · Enter Kaufen · 1–{closeIdx + 1} · Esc
                </span>
                <button
                  type="button"
                  data-menu-focused={closeFocused ? 'true' : undefined}
                  onMouseEnter={() => setMenuFocusIdx(closeIdx)}
                  onClick={onCloseGasShop}
                  className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white ${
                    closeFocused ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900' : ''
                  }`}
                >
                  [{closeIdx + 1}] Verlassen
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* WERKSTATT OST - AUTO SHOP UPGRADE MODAL */}
      {autoShopOpen && (() => {
        const closeIdx = AUTO_SHOP_UPGRADES.length;
        const closeFocused = activeMenuKey === 'autoShop' && clampedMenuFocusIdx === closeIdx;

        return (
          <div
            data-testid="auto-shop-modal"
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          >
            <div className="w-full max-w-lg rounded-2xl border border-orange-500/45 bg-neutral-900 p-5 shadow-2xl max-h-[86vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <Wrench className="h-5 w-5 text-orange-400" />
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Werkstatt Ost · Kfz-Meister Karl
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Bargeld:{' '}
                      <span className="font-mono-num text-emerald-400 font-semibold">
                        ${hud.cash.toLocaleString('de-DE')}
                      </span>{' '}
                      · Schwarzer Van Tuning &amp; Umbauten
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseAutoShop}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                  aria-label="Schließen"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {vanParkedInAutoShop ? (
                <div
                  data-testid="autoshop-van-ready"
                  className="mt-3 rounded-xl border border-emerald-500/45 bg-emerald-500/12 px-4 py-2.5 text-xs text-emerald-200"
                >
                  <span className="font-bold text-emerald-300">Kfz-Meister Karl:</span> „Dein
                  Schwarzer Van steht perfekt in der Werkstatt-Bucht! Sag mir einfach, was ich dir
                  an die Stoßstange schweißen soll.“
                </div>
              ) : (
                <div
                  data-testid="autoshop-van-warning"
                  className="mt-3 rounded-xl border border-amber-500/45 bg-amber-500/12 px-4 py-3 text-xs leading-relaxed text-amber-100"
                >
                  <span className="font-bold text-amber-300">Kfz-Meister Karl:</span> „Ich seh
                  deinen Schwarzen Van nicht in der Hebebühnen-Bucht! Fahr ihn zuerst direkt links
                  nebenan durch das offene Rolltor in die Werkstatt, dann kann ich ihn upgraden.“
                </div>
              )}

              <div className="mt-4 space-y-3 overflow-y-auto pr-1">
                {AUTO_SHOP_UPGRADES.map((upg, idx) => {
                  const owned = ownedUpgrades.includes(upg.id);
                  const canAfford = hud.cash >= upg.price;
                  const canBuy = !owned && vanParkedInAutoShop && canAfford;
                  const focused = activeMenuKey === 'autoShop' && clampedMenuFocusIdx === idx;

                  return (
                    <div
                      key={upg.id}
                      data-menu-focused={focused ? 'true' : undefined}
                      onMouseEnter={() => setMenuFocusIdx(idx)}
                      className={`rounded-xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                        focused
                          ? 'border-amber-400 bg-neutral-900 ring-2 ring-amber-400/75'
                          : 'border-neutral-800 bg-neutral-950/75'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-num text-xs text-amber-400">[{idx + 1}]</span>
                          <span className="text-sm font-semibold text-white">{upg.name}</span>
                        </div>
                        <p className="text-xs text-neutral-400 leading-relaxed">{upg.description}</p>
                        <div className="text-[11px] font-mono-num text-orange-300">
                          {upg.effectLabel}
                        </div>
                      </div>

                      {owned ? (
                        <div className="shrink-0 flex flex-col items-end gap-1.5">
                          <span
                            data-testid="spike-upgrade-owned"
                            className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                              vanSpikesEquipped
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-neutral-700 bg-neutral-900 text-neutral-400'
                            }`}
                          >
                            {vanSpikesEquipped && <Check className="h-3 w-3" />}
                            <span>{vanSpikesEquipped ? 'Montiert' : 'Abmontiert'}</span>
                          </span>
                          <button
                            type="button"
                            data-testid="toggle-spike-upgrade-btn"
                            disabled={!vanParkedInAutoShop}
                            onClick={() => onBuyAutoShopUpgrade(upg)}
                            className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                              !vanParkedInAutoShop
                                ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                                : vanSpikesEquipped
                                  ? 'border border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                                  : 'bg-orange-500 text-neutral-950 hover:bg-orange-400'
                            }`}
                          >
                            {!vanParkedInAutoShop
                              ? 'Van fehlt'
                              : vanSpikesEquipped
                                ? 'Abmontieren'
                                : 'Wieder montieren'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid="buy-spike-upgrade-btn"
                          disabled={!canBuy}
                          onClick={() => onBuyAutoShopUpgrade(upg)}
                          className={`shrink-0 rounded-lg px-4 py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                            canBuy
                              ? 'bg-orange-500 text-neutral-950 hover:bg-orange-400'
                              : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                          }`}
                        >
                          {!vanParkedInAutoShop
                            ? 'Van fehlt'
                            : canAfford
                              ? `Anbauen $${upg.price.toLocaleString('de-DE')}`
                              : `$${upg.price.toLocaleString('de-DE')}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
                <span className="text-[11px] text-neutral-500">
                  ↑↓ / W S Wählen · Enter Kaufen/Montieren · 1–{closeIdx + 1} · Esc
                </span>
                <button
                  type="button"
                  data-menu-focused={closeFocused ? 'true' : undefined}
                  onMouseEnter={() => setMenuFocusIdx(closeIdx)}
                  onClick={onCloseAutoShop}
                  className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white ${
                    closeFocused ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-neutral-900' : ''
                  }`}
                >
                  [{closeIdx + 1}] Werkstatt verlassen
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
