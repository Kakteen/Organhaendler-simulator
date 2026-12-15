import { useEffect, useState } from 'react';
import {
  BriefcaseMedical,
  Car,
  Crosshair,
  Hammer,
  Hand,
  HeartPulse,
  Lock,
  Map,
  MapPin,
  RotateCcw,
  Settings,
  Shield,
  Sword,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ControlSettings, HudSnapshot, KeyAction, OrganItem, WeaponItem } from '../types/game';
import {
  DEFAULT_KEY_BINDINGS,
  formatKeyCode,
  KEY_ACTION_LABELS,
  WEAPON_SHOP_ITEMS,
} from '../game/worldData';
import { Minimap } from './Minimap';

interface HudOverlayProps {
  hud: HudSnapshot;
  touchEnabled: boolean;
  settings: ControlSettings;
  settingsOpen: boolean;
  tableModalOpen: boolean;
  tableNpc: { name: string; organs: OrganItem[] } | null;
  organBuyerOpen: boolean;
  playerOrgans: OrganItem[];
  weaponDealerOpen: boolean;
  ownedWeapons: string[];
  equippedWeapon: string | null;
  onOpenLargeMap: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onUpdateSettings: (next: ControlSettings) => void;
  onCapturingKeyChange?: (capturing: boolean) => void;
  onCloseTableModal: () => void;
  onTakeOrgan: (uid: string) => void;
  onTakeAllOrgans: () => void;
  onCloseOrganBuyer: () => void;
  onSellOrgan: (uid: string) => void;
  onSellAllOrgans: () => void;
  onCloseWeaponDealer: () => void;
  onBuyWeapon: (item: WeaponItem) => void;
  onToggleEquipWeapon: (weaponId: string) => void;
  onSelectWeapon: (weaponId: string | null) => void;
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
  'map',
];

export function HudOverlay({
  hud,
  touchEnabled,
  settings,
  settingsOpen,
  tableModalOpen,
  tableNpc,
  organBuyerOpen,
  playerOrgans,
  weaponDealerOpen,
  ownedWeapons,
  equippedWeapon,
  onOpenLargeMap,
  onOpenSettings,
  onCloseSettings,
  onUpdateSettings,
  onCapturingKeyChange,
  onCloseTableModal,
  onTakeOrgan,
  onTakeAllOrgans,
  onCloseOrganBuyer,
  onSellOrgan,
  onSellAllOrgans,
  onCloseWeaponDealer,
  onBuyWeapon,
  onToggleEquipWeapon,
  onSelectWeapon,
  onResetSave,
}: HudOverlayProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [capturingAction, setCapturingAction] = useState<KeyAction | null>(null);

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

  const kb = settings.keyBindings;
  const totalOrganInventoryValue = playerOrgans.reduce((sum, o) => sum + o.value, 0);

  return (
    <>
      {/* TOP BAR HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3 sm:p-4">
        {/* Top-Left: Clickable Minimap + District / Van Info */}
        <div className="pointer-events-auto flex items-start gap-3">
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

          <div className="rounded-xl border border-neutral-700/80 bg-neutral-950/90 px-3.5 py-2.5 shadow-lg">
            <div className="flex items-center gap-2">
              <MapPin
                className="h-4 w-4 shrink-0"
                style={{ color: hud.inVanInterior ? '#f59e0b' : hud.district.accentColor }}
              />
              <span className="font-display text-base font-bold tracking-wide text-white whitespace-nowrap">
                {hud.inVanInterior ? 'Schwarzer Van · Laderaum' : hud.district.name}
              </span>
            </div>
            <p className="text-xs text-neutral-400 mt-0.5 whitespace-nowrap">
              {hud.inVanInterior
                ? 'First-Person · Operationsliege & Werkzeugwand'
                : hud.district.subtitle}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-neutral-400 font-mono-num">
              <span>{hud.discoveredDistricts.length}/7 Bereiche</span>
              {hud.carryingNpc && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-semibold">Trägt NPC</span>
                </>
              )}
              {equippedWeaponInfo && !hud.carryingNpc && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-300">{equippedWeaponInfo.name}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right: Organs, Cash, Map, Controls Settings, Mute */}
        <div className="pointer-events-auto flex items-center gap-2">
          {hud.organCount > 0 && (
            <div className="rounded-xl border border-rose-500/40 bg-neutral-950/90 px-3 py-2 shadow-lg">
              <div className="text-[11px] text-neutral-400">Organe</div>
              <div className="font-mono-num text-base font-bold text-rose-400">
                {hud.organCount}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-neutral-700/80 bg-neutral-950/90 px-3.5 py-2 shadow-lg">
            <div className="text-[11px] text-neutral-400">Bargeld</div>
            <div className="font-mono-num text-base font-bold text-emerald-400">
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
              className="flex h-11 items-center gap-1.5 rounded-xl border border-neutral-700/80 bg-neutral-950/90 px-3 text-xs font-semibold text-neutral-200 shadow-lg hover:bg-neutral-900 hover:text-white transition-colors whitespace-nowrap shrink-0"
              title={`Große Karte öffnen (${formatKeyCode(kb.map)})`}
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
            className="flex h-11 items-center gap-1.5 rounded-xl border border-neutral-700/80 bg-neutral-950/90 px-3 text-xs font-semibold text-neutral-200 shadow-lg hover:bg-neutral-900 hover:text-white transition-colors whitespace-nowrap shrink-0"
            title="Steuerungseinstellungen (Esc)"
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
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-700/80 bg-neutral-950/90 text-neutral-300 shadow-lg hover:text-white transition-colors shrink-0"
            aria-label={settings.muted ? 'Ton einschalten' : 'Ton stummschalten'}
          >
            {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* FIRST-PERSON VAN RETICLE */}
      {hud.inVanInterior && !tableModalOpen && !settingsOpen && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <div className="h-2 w-2 rounded-full border border-white/80 bg-white/30" />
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

        {/* Bottom Item / Weapon Selection Hotbar */}
        {!hud.inVehicle && !hud.inVanInterior && (
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-neutral-700/80 bg-neutral-950/92 p-1.5 shadow-xl">
            {(
              [
                { id: null, label: 'Fäuste', key: '1', owned: true, icon: 'hand' as const },
                {
                  id: 'weapon-knuckles',
                  label: 'Schlagring',
                  key: '2',
                  owned: ownedWeapons.includes('weapon-knuckles'),
                  icon: 'knuckles' as const,
                },
                {
                  id: 'weapon-bat',
                  label: 'Schläger',
                  key: '3',
                  owned: ownedWeapons.includes('weapon-bat'),
                  icon: 'bat' as const,
                },
                {
                  id: 'weapon-knife',
                  label: 'Messer',
                  key: '4',
                  owned: ownedWeapons.includes('weapon-knife'),
                  icon: 'knife' as const,
                },
                {
                  id: 'weapon-pistol',
                  label: 'Pistole',
                  key: '5',
                  owned: ownedWeapons.includes('weapon-pistol'),
                  icon: 'pistol' as const,
                },
              ] as const
            ).map((slot) => {
              const active = equippedWeapon === slot.id;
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
                      ? `${slot.label} [${slot.key}]`
                      : `${slot.label} (bei Viktor im Schwarzmarkt)`
                  }
                  className={`relative flex h-12 min-w-[54px] sm:min-w-[66px] flex-col items-center justify-center rounded-lg border px-2 text-[10px] font-semibold transition-colors ${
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
                  {!slot.owned ? (
                    <Lock className="h-3.5 w-3.5 mb-0.5 text-neutral-600" />
                  ) : slot.icon === 'hand' ? (
                    <Hand className="h-3.5 w-3.5 mb-0.5" />
                  ) : slot.icon === 'knuckles' ? (
                    <Shield className="h-3.5 w-3.5 mb-0.5" />
                  ) : slot.icon === 'bat' ? (
                    <Hammer className="h-3.5 w-3.5 mb-0.5" />
                  ) : slot.icon === 'knife' ? (
                    <Sword className="h-3.5 w-3.5 mb-0.5" />
                  ) : (
                    <Crosshair className="h-3.5 w-3.5 mb-0.5" />
                  )}
                  <span className="truncate max-w-[60px]">{slot.label}</span>
                </button>
              );
            })}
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
                <span>Liege anklicken / {formatKeyCode(kb.interact)} Öffnen</span>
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
                <span>{formatKeyCode(kb.punch)} Schlagen</span>
                <span aria-hidden="true">·</span>
                <span>{formatKeyCode(kb.interact)} Aktion / Van</span>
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

      {/* OPERATIONSLIEGE ORGAN INVENTORY MODAL */}
      {tableModalOpen && tableNpc && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-neutral-900 p-5 shadow-2xl max-h-[86vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2.5">
                <BriefcaseMedical className="h-5 w-5 text-rose-400" />
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Operationsliege · {tableNpc.name}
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
                  Alle Organe wurden entnommen. Schließe das Fenster, um weiterzumachen.
                </div>
              ) : (
                tableNpc.organs.map((organ) => (
                  <div
                    key={organ.uid}
                    className="flex items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950/75 px-4 py-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{organ.name}</div>
                      <div className="text-xs font-mono-num text-emerald-400">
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
                ))
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
              {tableNpc.organs.length > 0 ? (
                <button
                  type="button"
                  onClick={onTakeAllOrgans}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-emerald-400"
                >
                  Alle entnehmen ({tableNpc.organs.length})
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={onCloseTableModal}
                className="rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white"
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DR. KROLL - ORGAN BUYER MODAL */}
      {organBuyerOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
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

            <div className="mt-4 space-y-2.5 overflow-y-auto pr-1">
              {playerOrgans.length === 0 ? (
                <div className="rounded-xl border border-neutral-800 bg-neutral-950/75 p-5 text-center text-sm text-neutral-400">
                  Du hast aktuell keine Organe dabei. Schlage in der Stadt einen NPC bewusstlos,
                  trage ihn hinten in deinen Schwarzen Van und entnimm die Organe auf der
                  Operationsliege.
                </div>
              ) : (
                playerOrgans.map((organ) => (
                  <div
                    key={organ.uid}
                    className="flex items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950/75 px-4 py-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{organ.name}</div>
                      <div className="text-xs font-mono-num text-emerald-400">
                        Ankaufspreis: +${organ.value}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSellOrgan(organ.uid)}
                      className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-neutral-950 hover:bg-emerald-400"
                    >
                      Verkaufen (+${organ.value})
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-800 pt-3">
              {playerOrgans.length > 0 ? (
                <button
                  type="button"
                  onClick={onSellAllOrgans}
                  className="rounded-lg bg-emerald-400 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-emerald-300"
                >
                  Alle verkaufen (+${totalOrganInventoryValue.toLocaleString('de-DE')})
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={onCloseOrganBuyer}
                className="rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white"
              >
                Zurück in die Halle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIKTOR - WEAPON DEALER MODAL */}
      {weaponDealerOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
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
                    </span>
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
              {WEAPON_SHOP_ITEMS.map((item) => {
                const owned = ownedWeapons.includes(item.id);
                const isEquipped = equippedWeapon === item.id;
                const canAfford = hud.cash >= item.price;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-neutral-800 bg-neutral-950/75 p-4 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {item.isRanged && <Crosshair className="h-3.5 w-3.5 text-amber-400" />}
                        <span className="text-sm font-semibold text-white">{item.name}</span>
                      </div>
                      <p className="text-xs text-neutral-400">{item.description}</p>
                      <div className="text-xs font-mono-num text-amber-400">{item.effectLabel}</div>
                    </div>

                    {owned ? (
                      item.isGear ? (
                        <span className="shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 whitespace-nowrap">
                          Aktiv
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

            <div className="mt-4 flex justify-end border-t border-neutral-800 pt-3">
              <button
                type="button"
                onClick={onCloseWeaponDealer}
                className="rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white"
              >
                Zurück in die Halle
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
