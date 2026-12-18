import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { HudOverlay } from './components/HudOverlay';
import { LargeMapModal } from './components/Minimap';
import { TouchControls } from './components/TouchControls';
import {
  canAimWeapon,
  craftPistolWithSuppressor,
  MAX_VAN_HOOKS,
  type SeveredLimbMap,
} from './game/combatPhysics';
import {
  buyConsumable,
  consumeConsumable,
  getConsumableForHotbarCode,
  getTotalConsumableCount,
} from './game/consumables';
import {
  applyAutoShopSpikeAction,
  DEFAULT_KEY_BINDINGS,
  DISTRICTS,
  getPreviousRequiredWeapon,
} from './game/worldData';
import { soundEngine } from './game/audio';
import { createInitialClockState } from './game/weather';
import {
  AutoShopUpgradeItem,
  ConsumableItem,
  ControlSettings,
  HudSnapshot,
  InputState,
  OrganItem,
  SavedProgress,
  VanBodyEntry,
  VanNpcStyle,
  WealthTier,
  WeaponItem,
} from './types/game';

const SAVE_KEY = 'oakbridge_save_v4';
const SETTINGS_KEY = 'oakbridge_controls_v2';

const DEFAULT_SAVE: SavedProgress = {
  cash: 350,
  discoveredDistricts: ['waldstueck'],
  organs: [],
  consumables: {},
  ownedWeapons: [],
  equippedWeapon: null,
  pistolSuppressed: false,
  ownedUpgrades: [],
  vanSpikesEquipped: false,
};

const DEFAULT_SETTINGS: ControlSettings = {
  touchMode: 'auto',
  graphicsQuality: 'auto',
  weatherMode: 'auto',
  timeScale: 1.0,
  cameraSensitivity: 1.0,
  autoFollowCamera: true,
  autoAim: true,
  invertY: false,
  cameraDistance: 6.2,
  muted: false,
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
};

const REMOVED_WEAPONS = new Set(['weapon-knuckles', 'weapon-knife']);

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    const ownedWeapons = Array.isArray(parsed.ownedWeapons)
      ? parsed.ownedWeapons.filter((w) => typeof w === 'string' && !REMOVED_WEAPONS.has(w))
      : [];
    const equippedWeapon =
      typeof parsed.equippedWeapon === 'string' && !REMOVED_WEAPONS.has(parsed.equippedWeapon)
        ? parsed.equippedWeapon
        : null;
    const pistolSuppressed =
      Boolean(parsed.pistolSuppressed) &&
      ownedWeapons.includes('weapon-pistol') &&
      ownedWeapons.includes('item-suppressor');
    const rawConsumables =
      parsed.consumables && typeof parsed.consumables === 'object'
        ? parsed.consumables
        : {};
    const consumables: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawConsumables)) {
      if (typeof v === 'number' && v > 0) consumables[k] = Math.floor(v);
    }
    const ownedUpgrades = Array.isArray(parsed.ownedUpgrades) ? parsed.ownedUpgrades : [];
    return {
      cash: typeof parsed.cash === 'number' ? parsed.cash : DEFAULT_SAVE.cash,
      discoveredDistricts: Array.isArray(parsed.discoveredDistricts)
        ? parsed.discoveredDistricts
        : DEFAULT_SAVE.discoveredDistricts,
      organs: Array.isArray(parsed.organs) ? parsed.organs : [],
      consumables,
      ownedWeapons,
      equippedWeapon,
      pistolSuppressed,
      ownedUpgrades,
      vanSpikesEquipped:
        typeof parsed.vanSpikesEquipped === 'boolean'
          ? parsed.vanSpikesEquipped && ownedUpgrades.includes('upgrade-spikes')
          : ownedUpgrades.includes('upgrade-spikes'),
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

function loadSettings(): ControlSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<ControlSettings>;
    const graphicsQuality =
      p.graphicsQuality === 'low' ||
      p.graphicsQuality === 'medium' ||
      p.graphicsQuality === 'high' ||
      p.graphicsQuality === 'auto'
        ? p.graphicsQuality
        : 'auto';
    const weatherMode =
      p.weatherMode === 'auto' ||
      p.weatherMode === 'clear' ||
      p.weatherMode === 'cloudy' ||
      p.weatherMode === 'rain' ||
      p.weatherMode === 'heavy_rain' ||
      p.weatherMode === 'fog' ||
      p.weatherMode === 'storm'
        ? p.weatherMode
        : 'auto';
    const timeScale =
      typeof p.timeScale === 'number' && Number.isFinite(p.timeScale) && p.timeScale >= 0 && p.timeScale <= 20
        ? p.timeScale
        : 1.0;
    return {
      touchMode: p.touchMode === 'on' || p.touchMode === 'off' ? p.touchMode : 'auto',
      graphicsQuality,
      weatherMode,
      timeScale,
      cameraSensitivity:
        typeof p.cameraSensitivity === 'number' ? p.cameraSensitivity : 1.0,
      autoFollowCamera:
        typeof p.autoFollowCamera === 'boolean' ? p.autoFollowCamera : true,
      autoAim: typeof p.autoAim === 'boolean' ? p.autoAim : true,
      invertY: typeof p.invertY === 'boolean' ? p.invertY : false,
      cameraDistance: typeof p.cameraDistance === 'number' ? p.cameraDistance : 6.2,
      muted: typeof p.muted === 'boolean' ? p.muted : false,
      keyBindings: {
        ...DEFAULT_KEY_BINDINGS,
        ...(p.keyBindings && typeof p.keyBindings === 'object' ? p.keyBindings : {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [savedProgress, setSavedProgress] = useState<SavedProgress>(() => loadProgress());
  const [settings, setSettings] = useState<ControlSettings>(() => loadSettings());
  const [started, setStarted] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [largeMapOpen, setLargeMapOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [capturingKey, setCapturingKey] = useState(false);
  const [organBuyerOpen, setOrganBuyerOpen] = useState(false);
  const [weaponDealerOpen, setWeaponDealerOpen] = useState(false);
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [hooksModalOpen, setHooksModalOpen] = useState(false);
  const [craftingTableOpen, setCraftingTableOpen] = useState(false);
  const [autoShopOpen, setAutoShopOpen] = useState(false);
  const [gasShopState, setGasShopState] = useState<{ open: boolean; title: string }>({
    open: false,
    title: 'Tankstelle',
  });
  const [consumableTrigger, setConsumableTrigger] = useState<{
    seq: number;
    item: ConsumableItem;
  } | null>(null);
  const [timePresetTrigger, setTimePresetTrigger] = useState<{
    seq: number;
    minutes: number;
  } | null>(null);
  const [tableNpc, setTableNpc] = useState<VanBodyEntry | null>(null);
  const [hookedNpcs, setHookedNpcs] = useState<VanBodyEntry[]>([]);

  const [isTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0
    );
  });

  const touchEnabled =
    settings.touchMode === 'on'
      ? true
      : settings.touchMode === 'off'
        ? false
        : isTouchDevice;

  const inputRef = useRef<InputState>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    crouch: false,
    brake: false,
    aimActive: false,
    jumpPressed: false,
    interactPressed: false,
    punchPressed: false,
    cameraDeltaYaw: 0,
    cameraDeltaPitch: 0,
  });

  const [hud, setHud] = useState<HudSnapshot>({
    district: DISTRICTS[0],
    discoveredDistricts: savedProgress.discoveredDistricts,
    isUnderground: false,
    vanUnderground: false,
    vanInAutoShop: false,
    inVehicle: false,
    inVanInterior: false,
    inGasStationShop: false,
    carryingNpc: false,
    tableHasNpc: false,
    hookedCount: 0,
    vehicleSpeedKmh: 0,
    vanX: -124,
    vanZ: 72,
    cash: savedProgress.cash,
    organCount: savedProgress.organs.length,
    consumableCount: getTotalConsumableCount(savedProgress.consumables),
    activeBuffLabel: null,
    equippedWeapon: savedProgress.equippedWeapon,
    pistolSuppressed: savedProgress.pistolSuppressed,
    ownedUpgrades: savedProgress.ownedUpgrades,
    vanSpikesEquipped:
      savedProgress.ownedUpgrades.includes('upgrade-spikes') && savedProgress.vanSpikesEquipped,
    nearbyPrompt: null,
    isCrouching: false,
    isSprinting: false,
    isAiming: false,
    aimTargetInSight: false,
    aimHeadLocked: false,
    playerX: -125.5,
    playerZ: 74.8,
    playerYaw: Math.PI * 0.45,
    patrols: [],
    trafficCars: [],
    toastMessage: null,
    clock: createInitialClockState(),
  });

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(savedProgress));
    } catch {
      // Ignore
    }
  }, [savedProgress]);

  useEffect(() => {
    soundEngine.setMuted(settings.muted);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  // Prevent accidental mobile pull-to-refresh when swiping outside scrollable modal lists
  useEffect(() => {
    const preventPullRefresh = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('.overflow-y-auto')) return;
      if (e.cancelable) e.preventDefault();
    };
    document.addEventListener('touchmove', preventPullRefresh, { passive: false });
    return () => document.removeEventListener('touchmove', preventPullRefresh);
  }, []);

  // Global shortcuts: Enter/Space to start on Title Screen, Map key, Escape, and Weapon Hotbar 1-5
  useEffect(() => {
    if (!started) {
      const onStartKey = (e: KeyboardEvent) => {
        if (e.repeat) return;
        if (document.activeElement?.tagName === 'A') return;
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          setStarted(true);
        }
      };
      window.addEventListener('keydown', onStartKey);
      return () => window.removeEventListener('keydown', onStartKey);
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || capturingKey) return;
      if (e.code === settings.keyBindings.map && !settingsOpen && !hud.inVanInterior) {
        setOrganBuyerOpen(false);
        setWeaponDealerOpen(false);
        setTableModalOpen(false);
        setHooksModalOpen(false);
        setCraftingTableOpen(false);
        setAutoShopOpen(false);
        setGasShopState((prev) => ({ ...prev, open: false }));
        setLargeMapOpen((v) => !v);
      } else if (e.code === 'Escape') {
        if (largeMapOpen) setLargeMapOpen(false);
        else if (organBuyerOpen) setOrganBuyerOpen(false);
        else if (weaponDealerOpen) setWeaponDealerOpen(false);
        else if (craftingTableOpen) setCraftingTableOpen(false);
        else if (hooksModalOpen) setHooksModalOpen(false);
        else if (autoShopOpen) setAutoShopOpen(false);
        else if (gasShopState.open) setGasShopState((prev) => ({ ...prev, open: false }));
        else if (tableModalOpen) {
          setTableModalOpen(false);
          if (tableNpc && tableNpc.organs.length === 0) setTableNpc(null);
        } else {
          setSettingsOpen((v) => !v);
        }
      } else if (
        !settingsOpen &&
        !largeMapOpen &&
        !organBuyerOpen &&
        !weaponDealerOpen &&
        !tableModalOpen &&
        !hooksModalOpen &&
        !craftingTableOpen &&
        !autoShopOpen &&
        !gasShopState.open &&
        !hud.inVehicle &&
        !hud.inVanInterior
      ) {
        const slotMap: Record<string, string | null> = {
          Digit1: null,
          Digit2: 'weapon-bat',
          Digit3: 'weapon-revolver',
          Digit4: 'weapon-pistol',
        };
        if (e.code in slotMap) {
          const targetId = slotMap[e.code];
          setSavedProgress((prev) => {
            if (targetId !== null && !prev.ownedWeapons.includes(targetId)) return prev;
            if (!canAimWeapon(targetId, hud.inVehicle, hud.inVanInterior, hud.carryingNpc)) {
              inputRef.current.aimActive = false;
            }
            soundEngine.playDoorLatch();
            return { ...prev, equippedWeapon: targetId };
          });
        } else {
          const hotbarItem = getConsumableForHotbarCode(savedProgress.consumables, e.code);
          if (hotbarItem) {
            setSavedProgress((prev) => {
              const res = consumeConsumable(prev.consumables, hotbarItem);
              if (!res.ok) return prev;
              if (hotbarItem.category === 'drink') soundEngine.playDrink();
              else if (hotbarItem.category === 'smoke') soundEngine.playSmoke();
              else if (hotbarItem.id === 'item-chips') soundEngine.playCrunch();
              else soundEngine.playEat();
              setConsumableTrigger((cur) => ({ seq: (cur?.seq ?? 0) + 1, item: hotbarItem }));
              return {
                ...prev,
                consumables: res.consumables,
              };
            });
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    started,
    capturingKey,
    settingsOpen,
    largeMapOpen,
    organBuyerOpen,
    weaponDealerOpen,
    tableModalOpen,
    hooksModalOpen,
    craftingTableOpen,
    autoShopOpen,
    gasShopState.open,
    tableNpc,
    settings.keyBindings.map,
    savedProgress.consumables,
    hud.inVehicle,
    hud.inVanInterior,
    hud.carryingNpc,
  ]);

  const handlePlaceNpcOnTable = useCallback(
    (
      npcName: string,
      organs: OrganItem[],
      severedLimbs: SeveredLimbMap,
      style?: VanNpcStyle,
      wealthClass?: WealthTier,
    ) => {
      const entry: VanBodyEntry = {
        uid: `van-body-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: npcName,
        organs,
        severedLimbs,
        style,
        wealthClass,
      };
      setTableNpc((prevTable) => {
        if (!prevTable) return entry;
        setHookedNpcs((prevHooks) =>
          prevHooks.length < MAX_VAN_HOOKS ? [...prevHooks, entry] : prevHooks,
        );
        return prevTable;
      });
    },
    [],
  );

  const handleHangNpcOnHook = useCallback(
    (
      npcName: string,
      organs: OrganItem[],
      severedLimbs: SeveredLimbMap,
      style?: VanNpcStyle,
      wealthClass?: WealthTier,
    ) => {
      const entry: VanBodyEntry = {
        uid: `van-hook-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: npcName,
        organs,
        severedLimbs,
        style,
        wealthClass,
      };
      setHookedNpcs((prev) =>
        prev.length < MAX_VAN_HOOKS ? [...prev, entry] : prev,
      );
    },
    [],
  );

  const handleMoveHookedToTable = useCallback(
    (uid: string) => {
      if (tableNpc) return;
      const target = hookedNpcs.find((h) => h.uid === uid);
      if (!target) return;
      soundEngine.playDoorLatch();
      setHookedNpcs((prev) => prev.filter((h) => h.uid !== uid));
      setTableNpc(target);
      setHooksModalOpen(false);
      setTableModalOpen(false);
    },
    [tableNpc, hookedNpcs],
  );

  const handleRemoveHookedBody = useCallback((uid: string) => {
    soundEngine.playDoorLatch();
    setHookedNpcs((prev) => prev.filter((h) => h.uid !== uid));
  }, []);

  const handleTakeOrgan = useCallback(
    (uid: string) => {
      if (!tableNpc) return;
      const picked = tableNpc.organs.find((o) => o.uid === uid);
      if (!picked) return;
      soundEngine.playPickup();
      setTableNpc((prev) =>
        prev ? { ...prev, organs: prev.organs.filter((o) => o.uid !== uid) } : null,
      );
      setSavedProgress((prev) => ({
        ...prev,
        organs: [...prev.organs, picked],
      }));
    },
    [tableNpc],
  );

  const handleTakeAllOrgans = useCallback(() => {
    if (!tableNpc || tableNpc.organs.length === 0) return;
    const taken = tableNpc.organs;
    soundEngine.playPickup();
    setTableNpc((prev) => (prev ? { ...prev, organs: [] } : null));
    setSavedProgress((prev) => ({
      ...prev,
      organs: [...prev.organs, ...taken],
    }));
  }, [tableNpc]);

  const handleCloseTableModal = useCallback(() => {
    setTableModalOpen(false);
    if (tableNpc && tableNpc.organs.length === 0) {
      setTableNpc(null);
    }
  }, [tableNpc]);

  const handleRemoveTableBody = useCallback(() => {
    soundEngine.playDoorLatch();
    setTableModalOpen(false);
    setTableNpc(null);
  }, []);

  const handleSellOrgan = useCallback(
    (uid: string) => {
      if (!hud.vanUnderground || hud.inVehicle) return;
      setSavedProgress((prev) => {
        const target = prev.organs.find((o) => o.uid === uid);
        if (!target) return prev;
        soundEngine.playPickup();
        return {
          ...prev,
          cash: prev.cash + target.value,
          organs: prev.organs.filter((o) => o.uid !== uid),
        };
      });
    },
    [hud.vanUnderground, hud.inVehicle],
  );

  const handleSellAllOrgans = useCallback(() => {
    if (!hud.vanUnderground || hud.inVehicle) return;
    setSavedProgress((prev) => {
      if (prev.organs.length === 0) return prev;
      const sum = prev.organs.reduce((acc, o) => acc + o.value, 0);
      soundEngine.playPickup();
      return {
        ...prev,
        cash: prev.cash + sum,
        organs: [],
      };
    });
  }, [hud.vanUnderground, hud.inVehicle]);

  const handleBuyWeapon = useCallback((item: WeaponItem) => {
    setSavedProgress((prev) => {
      if (prev.ownedWeapons.includes(item.id) || prev.cash < item.price) return prev;
      if (!item.isGear) {
        const prevReq = getPreviousRequiredWeapon(item.id);
        if (prevReq && !prev.ownedWeapons.includes(prevReq.id)) return prev;
      }
      soundEngine.playPickup();
      const nextOwnedWeapons = [...prev.ownedWeapons, item.id];
      const nextOwnedUpgrades = item.isGear
        ? [...prev.ownedUpgrades, item.id]
        : prev.ownedUpgrades;
      return {
        ...prev,
        cash: prev.cash - item.price,
        ownedWeapons: nextOwnedWeapons,
        ownedUpgrades: nextOwnedUpgrades,
        equippedWeapon:
          item.isGear || item.isAttachment ? prev.equippedWeapon : item.id,
      };
    });
  }, []);

  const handleToggleEquipWeapon = useCallback((weaponId: string) => {
    setSavedProgress((prev) => {
      if (!prev.ownedWeapons.includes(weaponId)) return prev;
      const nextEq = prev.equippedWeapon === weaponId ? null : weaponId;
      if (nextEq !== 'weapon-pistol' && nextEq !== 'weapon-revolver') {
        inputRef.current.aimActive = false;
      }
      soundEngine.playDoorLatch();
      return {
        ...prev,
        equippedWeapon: nextEq,
      };
    });
  }, []);

  const handleSelectWeapon = useCallback((weaponId: string | null) => {
    setSavedProgress((prev) => {
      if (weaponId !== null && !prev.ownedWeapons.includes(weaponId)) return prev;
      if (prev.equippedWeapon === weaponId) return prev;
      if (weaponId !== 'weapon-pistol' && weaponId !== 'weapon-revolver') {
        inputRef.current.aimActive = false;
      }
      soundEngine.playDoorLatch();
      return {
        ...prev,
        equippedWeapon: weaponId,
      };
    });
  }, []);

  const handleCraftPistolSuppressor = useCallback((action: 'assemble' | 'detach') => {
    setSavedProgress((prev) => {
      const res = craftPistolWithSuppressor(prev.ownedWeapons, prev.pistolSuppressed, action);
      if (!res.ok) return prev;
      soundEngine.playDoorLatch();
      soundEngine.playPickup();
      return {
        ...prev,
        pistolSuppressed: res.pistolSuppressed,
      };
    });
  }, []);

  const handleToggleAim = useCallback(() => {
    if (
      !canAimWeapon(
        savedProgress.equippedWeapon,
        hud.inVehicle,
        hud.inVanInterior,
        hud.carryingNpc,
      )
    ) {
      inputRef.current.aimActive = false;
      return;
    }
    const next = !inputRef.current.aimActive;
    inputRef.current.aimActive = next;
    soundEngine.playDoorLatch();
    setHud((prev) => ({ ...prev, isAiming: next }));
  }, [savedProgress.equippedWeapon, hud.inVehicle, hud.inVanInterior, hud.carryingNpc]);

  const handleBuyConsumable = useCallback((item: ConsumableItem) => {
    setSavedProgress((prev) => {
      const res = buyConsumable(prev.cash, prev.consumables, item);
      if (!res.ok) return prev;
      soundEngine.playCashRegister();
      return {
        ...prev,
        cash: res.cash,
        consumables: res.consumables,
      };
    });
  }, []);

  const handleBuyAutoShopUpgrade = useCallback(
    (upgrade: AutoShopUpgradeItem) => {
      if (!hud.vanInAutoShop || hud.vanUnderground) return;
      setSavedProgress((prev) => {
        const res = applyAutoShopSpikeAction({
          cash: prev.cash,
          ownedUpgrades: prev.ownedUpgrades,
          vanSpikesEquipped: prev.vanSpikesEquipped,
          vanInAutoShop: hud.vanInAutoShop,
          vanUnderground: hud.vanUnderground,
          upgrade,
        });
        if (!res.ok) return prev;
        if (res.action === 'demounted') {
          soundEngine.playDoorLatch();
        } else {
          soundEngine.playCarUpgrade();
        }
        return {
          ...prev,
          cash: res.cash,
          ownedUpgrades: res.ownedUpgrades,
          vanSpikesEquipped: res.vanSpikesEquipped,
        };
      });
    },
    [hud.vanInAutoShop, hud.vanUnderground],
  );

  const handleConsumeItem = useCallback((item: ConsumableItem) => {
    setSavedProgress((prev) => {
      const res = consumeConsumable(prev.consumables, item);
      if (!res.ok) return prev;
      if (item.category === 'drink') soundEngine.playDrink();
      else if (item.category === 'smoke') soundEngine.playSmoke();
      else if (item.id === 'item-chips') soundEngine.playCrunch();
      else soundEngine.playEat();
      setConsumableTrigger((cur) => ({ seq: (cur?.seq ?? 0) + 1, item }));
      return {
        ...prev,
        consumables: res.consumables,
      };
    });
  }, []);

  const handleResetSave = useCallback(() => {
    localStorage.removeItem(SAVE_KEY);
    setSavedProgress(DEFAULT_SAVE);
    setTableNpc(null);
    setHookedNpcs([]);
    setHooksModalOpen(false);
    setSettingsOpen(false);
    window.location.reload();
  }, []);

  const anyModalOpen =
    largeMapOpen ||
    settingsOpen ||
    organBuyerOpen ||
    weaponDealerOpen ||
    tableModalOpen ||
    hooksModalOpen ||
    craftingTableOpen ||
    autoShopOpen ||
    gasShopState.open;

  useEffect(() => {
    document.body.dataset.state = !started ? 'title' : anyModalOpen ? 'paused' : 'playing';
  }, [started, anyModalOpen]);

  return (
    <div
      data-testid="game-canvas-wrap"
      className="relative h-full w-full overflow-hidden bg-neutral-950 touch-none"
    >
      <GameCanvas
        inputRef={inputRef}
        initialProgress={savedProgress}
        settings={settings}
        paused={!started || anyModalOpen}
        titleMode={!started}
        hasTableNpc={Boolean(tableNpc)}
        tableSeveredLimbs={tableNpc?.severedLimbs ?? null}
        tableNpcStyle={tableNpc?.style ?? null}
        hookedNpcs={hookedNpcs}
        consumableTrigger={consumableTrigger}
        timePresetTrigger={timePresetTrigger}
        onOpenOrganBuyer={() => setOrganBuyerOpen(true)}
        onOpenWeaponDealer={() => setWeaponDealerOpen(true)}
        onOpenGasShop={(_shopId, shopLabel) =>
          setGasShopState({ open: true, title: shopLabel })
        }
        onOpenAutoShop={() => setAutoShopOpen(true)}
        onOpenTableInventory={() => {
          if (tableNpc) setTableModalOpen(true);
          else if (hookedNpcs.length > 0) setHooksModalOpen(true);
        }}
        onOpenHooksModal={() => setHooksModalOpen(true)}
        onOpenCraftingTable={() => setCraftingTableOpen(true)}
        onPlaceNpcOnTable={handlePlaceNpcOnTable}
        onHangNpcOnHook={handleHangNpcOnHook}
        onProgressChange={setSavedProgress}
        onHudUpdate={setHud}
      />

      {started && (
        <HudOverlay
          hud={hud}
          touchEnabled={touchEnabled}
          settings={settings}
          settingsOpen={settingsOpen}
          tableModalOpen={tableModalOpen}
          hooksModalOpen={hooksModalOpen}
          craftingTableOpen={craftingTableOpen}
          tableNpc={tableNpc}
          hookedNpcs={hookedNpcs}
          organBuyerOpen={organBuyerOpen}
          playerOrgans={savedProgress.organs}
          weaponDealerOpen={weaponDealerOpen}
          ownedWeapons={savedProgress.ownedWeapons}
          equippedWeapon={savedProgress.equippedWeapon}
          pistolSuppressed={savedProgress.pistolSuppressed}
          gasShopOpen={gasShopState.open}
          gasShopTitle={gasShopState.title}
          autoShopOpen={autoShopOpen}
          ownedUpgrades={savedProgress.ownedUpgrades}
          vanSpikesEquipped={savedProgress.vanSpikesEquipped}
          consumables={savedProgress.consumables}
          onOpenLargeMap={() => setLargeMapOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onCloseSettings={() => setSettingsOpen(false)}
          onUpdateSettings={setSettings}
          onCapturingKeyChange={setCapturingKey}
          onCloseTableModal={handleCloseTableModal}
          onOpenHooksModal={() => setHooksModalOpen(true)}
          onCloseHooksModal={() => setHooksModalOpen(false)}
          onMoveHookedToTable={handleMoveHookedToTable}
          onRemoveHookedBody={handleRemoveHookedBody}
          onCloseCraftingTable={() => setCraftingTableOpen(false)}
          onCraftPistolSuppressor={handleCraftPistolSuppressor}
          onTakeOrgan={handleTakeOrgan}
          onTakeAllOrgans={handleTakeAllOrgans}
          onRemoveTableBody={handleRemoveTableBody}
          onCloseOrganBuyer={() => setOrganBuyerOpen(false)}
          onSellOrgan={handleSellOrgan}
          onSellAllOrgans={handleSellAllOrgans}
          onCloseWeaponDealer={() => setWeaponDealerOpen(false)}
          onBuyWeapon={handleBuyWeapon}
          onToggleEquipWeapon={handleToggleEquipWeapon}
          onSelectWeapon={handleSelectWeapon}
          onCloseGasShop={() => setGasShopState((prev) => ({ ...prev, open: false }))}
          onBuyConsumable={handleBuyConsumable}
          onCloseAutoShop={() => setAutoShopOpen(false)}
          onBuyAutoShopUpgrade={handleBuyAutoShopUpgrade}
          onConsumeItem={handleConsumeItem}
          onToggleAim={handleToggleAim}
          onSelectTimePreset={(minutes) =>
            setTimePresetTrigger((cur) => ({ seq: (cur?.seq ?? 0) + 1, minutes }))
          }
          onResetSave={handleResetSave}
        />
      )}

      {started && largeMapOpen && (
        <LargeMapModal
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
          onClose={() => setLargeMapOpen(false)}
        />
      )}

      {started && touchEnabled && !anyModalOpen && (
        <TouchControls
          inputRef={inputRef}
          hasInteractable={Boolean(hud.nearbyPrompt)}
          interactLabel={hud.nearbyPrompt?.label}
          isCrouching={hud.isCrouching}
          isSprinting={hud.isSprinting}
          inVehicle={hud.inVehicle}
          inVanInterior={hud.inVanInterior}
          carryingNpc={hud.carryingNpc}
          canAim={canAimWeapon(
            savedProgress.equippedWeapon,
            hud.inVehicle,
            hud.inVanInterior,
            hud.carryingNpc,
          )}
          isAiming={hud.isAiming}
          isGunEquipped={
            savedProgress.equippedWeapon === 'weapon-pistol' ||
            savedProgress.equippedWeapon === 'weapon-revolver'
          }
          onToggleAim={handleToggleAim}
        />
      )}

      {!started && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-start bg-gradient-to-t sm:bg-gradient-to-r from-neutral-950/92 via-neutral-950/55 to-transparent p-6 sm:p-12">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-800/90 bg-neutral-950/92 p-6 sm:p-7 shadow-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-400">
              Oakbridge bei Nacht
            </p>
            <h1 className="font-display mt-1.5 text-4xl font-bold tracking-tight text-white">
              Oakbridge
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-neutral-300">
              Die Stadt schläft, doch dein Schwarzer Van steht bereit. Erkunde Oakbridge und erledige
              diskrete Aufträge im Schatten der Straßen.
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setStarted(true);
                }}
                className="w-full rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-bold tracking-wide text-neutral-950 shadow-lg hover:bg-amber-400 active:bg-amber-300 transition-colors cursor-pointer"
              >
                Start
              </button>

              <a
                href="https://kakteen.github.io/Kakteen-Lobby/"
                className="flex w-full items-center justify-center rounded-xl border border-neutral-700/90 bg-neutral-900/90 px-5 py-3 text-sm font-semibold text-neutral-200 hover:border-neutral-500 hover:bg-neutral-800 hover:text-white transition-colors"
              >
                Zurück zur Lobby
              </a>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-neutral-800/80 pt-3.5">
              <span className="text-xs text-neutral-400">Steuerungsmodus</span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setSettings((prev) => ({
                    ...prev,
                    touchMode: touchEnabled ? 'off' : 'on',
                  }));
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  touchEnabled
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                    : 'border-neutral-700 bg-neutral-900 text-neutral-300 hover:text-white'
                }`}
              >
                Touch: {touchEnabled ? 'An' : 'Aus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
