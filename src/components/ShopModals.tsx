import { useMemo, useState } from 'react';
import {
  Anchor,
  BookOpen,
  BriefcaseMedical,
  Camera,
  Check,
  Clock,
  Cpu,
  Crosshair,
  FileText,
  Gamepad2,
  Gem,
  HardDrive,
  HeartPulse,
  Keyboard,
  Laptop,
  Lock,
  MapPin,
  Navigation,
  Package,
  Palette,
  Radio,
  ShoppingBag,
  Swords,
  Trash2,
  Tv,
  Usb,
  Watch,
  Wrench,
  X,
} from 'lucide-react';
import {
  AutoShopUpgradeItem,
  ConsumableItem,
  HudSnapshot,
  KeyBindings,
  MarcoContractItemKind,
  MarcoContractState,
  OrganItem,
  StolenValuableItem,
  ValuableVisualKind,
  VanBodyEntry,
  WeaponItem,
} from '../types/game';
import { CROWBAR_ITEM_ID, CROWBAR_MAX_USES, getCrowbarUsesLeft } from '../game/buildingDoors';
import { MAX_STOLEN_VALUABLES } from '../game/houseLoot';
import { formatContractCooldown } from '../game/marcoContracts';
import {
  isBodyDismembered,
  MAX_VAN_HOOKS,
} from '../game/combatPhysics';
import { GAS_SHOP_ITEMS } from '../game/consumables';
import {
  AUTO_SHOP_UPGRADES,
  formatKeyCode,
  getOrganQualityMeta,
  getPreviousRequiredWeapon,
  KEY_ACTION_LABELS,
  WEALTH_TIER_LABELS,
  WEAPON_SHOP_ITEMS,
} from '../game/worldData';
import {
  canBulkBuyConsumable,
  getWeaponStatBars,
  type MapWaypoint,
  OAKBRIDGE_POIS,
} from '../game/uiHelpers';
import { KEY_ACTIONS_ORDER } from './SettingsModal';

export function ConsumableIcon({
  itemId,
  className = 'h-3.5 w-3.5',
}: {
  itemId: string;
  className?: string;
}) {
  switch (itemId) {
    case 'item-beer':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="9" y="2" width="6" height="4" rx="1" fill="#fbbf24" />
          <path d="M9 6h6l1.5 3.5V20a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V9.5L9 6z" fill="#16a34a" stroke="#14532d" strokeWidth="1.4" />
          <rect x="9.5" y="12" width="5" height="4.5" rx="0.6" fill="#fef3c7" />
        </svg>
      );
    case 'item-cigarettes':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="13" width="14" height="4.5" rx="1" fill="#f8fafc" stroke="#334155" strokeWidth="1.2" />
          <rect x="2" y="13" width="5" height="4.5" rx="1" fill="#d97706" />
          <rect x="16" y="13" width="2.5" height="4.5" fill="#ef4444" />
          <path d="M18 10c0-2 2-2.5 2-4.5M21 11c0-1.5 1.2-2.2 1.2-3.8" fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'item-bananas':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M5 17c4.5 2.8 11.5.5 14-6.5.6-1.8.4-3.8-.5-5-.5.8-.7 1.7-1.4 2.8-2.2 3.4-6.5 6.4-11 6.4-.8 0-1.5.8-1.1 2.3z" fill="#facc15" stroke="#854d0e" strokeWidth="1.3" />
          <path d="M18.2 4.5l1.3-1.2" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'item-donuts':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#d97706" stroke="#78350f" strokeWidth="1.3" />
          <path d="M4.5 11.5c1.5-4.5 5-7 7.5-7s6.2 2.5 7.5 7c-1.8 1.5-3.2.2-4.7 1.3-1.6 1.2-3.4.3-5.2 1.1-1.9.9-3.7-.3-5.1-2.4z" fill="#f472b6" />
          <circle cx="12" cy="12" r="2.8" fill="#111827" />
        </svg>
      );
    case 'item-cola':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="7" y="4" width="10" height="16" rx="2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.3" />
          <rect x="7.5" y="4" width="9" height="2" rx="1" fill="#e2e8f0" />
          <path d="M8.5 12h7" stroke="#fef2f2" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="5" y="4" width="14" height="16" rx="2" fill="#f97316" stroke="#9a3412" strokeWidth="1.3" />
          <circle cx="12" cy="12" r="3.4" fill="#fde047" />
        </svg>
      );
  }
}

function ModalShell({
  testId,
  title,
  subtitle,
  icon,
  accentHex,
  maxWidth = 'max-w-lg',
  onClose,
  children,
  footer,
}: {
  testId?: string;
  title: string;
  subtitle: React.ReactNode;
  icon: React.ReactNode;
  accentHex: string;
  maxWidth?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div
      data-testid={testId}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 sm:p-5 animate-ob-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`ob-panel-strong animate-ob-modal w-full ${maxWidth} rounded-2xl overflow-hidden max-h-[88vh] flex flex-col`}
      >
        <div
          aria-hidden="true"
          className="h-0.5 w-full shrink-0"
          style={{ backgroundColor: accentHex, opacity: 0.85 }}
        />
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-neutral-900"
              style={{ color: accentHex }}
            >
              {icon}
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-wide truncate">
                {title}
              </h2>
              <div className="text-xs text-neutral-400 truncate">{subtitle}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-neutral-900 text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors cursor-pointer"
            aria-label="Schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="ob-scroll flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>

        {footer && (
          <div className="border-t border-white/10 bg-[#0a0d12] px-4 sm:px-5 py-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

function QualityMeter({ percent, quality }: { percent: number; quality: 'low' | 'medium' | 'high' }) {
  const color =
    quality === 'high' ? '#10b981' : quality === 'medium' ? '#f59e0b' : '#f43f5e';
  return (
    <div className="flex items-center gap-2 mt-1">
      <div className="h-1.5 w-20 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full transition-transform duration-200 origin-left"
          style={{
            width: '100%',
            transform: `scaleX(${Math.max(0.08, Math.min(1, percent / 100))})`,
            backgroundColor: color,
          }}
        />
      </div>
      <span className="font-mono-num text-[11px] font-semibold" style={{ color }}>
        {percent}%
      </span>
    </div>
  );
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  if (value <= 0) return null;
  return (
    <div className="flex items-center gap-2 text-[10px]">
      <span className="w-16 text-neutral-400 shrink-0">{label}</span>
      <div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, value)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export interface ShopModalsProps {
  hud: HudSnapshot;
  activeMenuKey:
    | 'crafting'
    | 'table'
    | 'hooks'
    | 'organBuyer'
    | 'fenceDealer'
    | 'weaponDealer'
    | 'gasShop'
    | 'autoShop'
    | null;
  clampedMenuFocusIdx: number;
  setMenuFocusIdx: (idx: number) => void;
  tableNpc: VanBodyEntry | null;
  hookedNpcs: VanBodyEntry[];
  playerOrgans: OrganItem[];
  playerValuables: StolenValuableItem[];
  ownedWeapons: string[];
  equippedWeapon: string | null;
  pistolSuppressed: boolean;
  gasShopTitle: string;
  ownedUpgrades: string[];
  vanSpikesEquipped: boolean;
  crowbarUsesLeft?: number;
  consumables: Record<string, number>;
  marcoContractState?: MarcoContractState;
  marcoCooldownMs?: number;
  onAcceptMarcoContract?: () => void;
  onDeliverMarcoContract?: () => void;
  onMarkMarcoContractHouse?: () => void;
  onCloseTableModal: () => void;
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
  onCloseGasShop: () => void;
  onBuyConsumable: (item: ConsumableItem, quantity?: number) => void;
  onCloseAutoShop: () => void;
  onBuyAutoShopUpgrade: (upgrade: AutoShopUpgradeItem) => void;
  onSetWaypoint?: (wp: MapWaypoint | null) => void;
}

export function ShopModals(p: ShopModalsProps) {
  const [gasFilter, setGasFilter] = useState<'all' | 'drink' | 'food' | 'smoke'>('all');
  const vanParkedInBlackMarket = p.hud.vanUnderground && !p.hud.inVehicle;
  const vanParkedInAutoShop = p.hud.vanInAutoShop && !p.hud.vanUnderground && !p.hud.inVehicle;
  const totalOrganValue = p.playerOrgans.reduce((sum, o) => sum + o.value, 0);

  const filteredGasItems = useMemo(
    () =>
      gasFilter === 'all'
        ? GAS_SHOP_ITEMS
        : GAS_SHOP_ITEMS.filter((it) => it.category === gasFilter),
    [gasFilter],
  );

  const pinPoiAndClose = (poiId: string, closeFn: () => void) => {
    const poi = OAKBRIDGE_POIS.find((x) => x.id === poiId);
    if (poi && p.onSetWaypoint) {
      p.onSetWaypoint({
        id: poi.id,
        label: poi.name,
        x: poi.x,
        z: poi.z,
        color: poi.color,
      });
    }
    closeFn();
  };

  /* CRAFTING TABLE */
  if (p.activeMenuKey === 'crafting') {
    const hasPistol = p.ownedWeapons.includes('weapon-pistol');
    const hasSuppressor = p.ownedWeapons.includes('item-suppressor');
    const bothOwned = hasPistol && hasSuppressor;
    const assembled = bothOwned && p.pistolSuppressed;

    return (
      <ModalShell
        testId="crafting-table-modal"
        title="Van Werkbank"
        subtitle="Pistole & Schalldämpfer montieren oder abnehmen"
        icon={<Wrench className="h-4 w-4" />}
        accentHex="#f59e0b"
        maxWidth="max-w-md"
        onClose={p.onCloseCraftingTable}
        footer={
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              {bothOwned ? (
                assembled ? (
                  <button
                    type="button"
                    data-testid="craft-detach-btn"
                    data-menu-focused={p.clampedMenuFocusIdx === 0 ? 'true' : undefined}
                    onMouseEnter={() => p.setMenuFocusIdx(0)}
                    onClick={() => p.onCraftPistolSuppressor('detach')}
                    className={`rounded-lg border border-amber-400/60 bg-amber-500/20 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30 transition-colors cursor-pointer ${
                      p.clampedMenuFocusIdx === 0 ? 'ring-2 ring-amber-400' : ''
                    }`}
                  >
                    [1] Schalldämpfer abnehmen
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="craft-assemble-btn"
                    data-menu-focused={p.clampedMenuFocusIdx === 0 ? 'true' : undefined}
                    onMouseEnter={() => p.setMenuFocusIdx(0)}
                    onClick={() => p.onCraftPistolSuppressor('assemble')}
                    className={`rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-neutral-950 hover:bg-emerald-400 transition-colors cursor-pointer ${
                      p.clampedMenuFocusIdx === 0 ? 'ring-2 ring-amber-400' : ''
                    }`}
                  >
                    [1] Zusammenbauen
                  </button>
                )
              ) : (
                <button
                  type="button"
                  disabled
                  data-menu-focused={p.clampedMenuFocusIdx === 0 ? 'true' : undefined}
                  className="rounded-lg bg-neutral-800 px-4 py-2.5 text-xs font-bold text-neutral-500 cursor-not-allowed"
                >
                  Beide Teile benötigt
                </button>
              )}

              <button
                type="button"
                data-menu-focused={p.clampedMenuFocusIdx === 1 ? 'true' : undefined}
                onMouseEnter={() => p.setMenuFocusIdx(1)}
                onClick={p.onCloseCraftingTable}
                className={`rounded-lg bg-neutral-100 px-4 py-2.5 text-xs font-semibold text-neutral-950 hover:bg-white cursor-pointer ${
                  p.clampedMenuFocusIdx === 1 ? 'ring-2 ring-amber-400' : ''
                }`}
              >
                [2] Schließen
              </button>
            </div>
            <div className="text-center text-[11px] text-neutral-500 font-mono-num">
              ↑↓ / W S · Enter · 1–2 · Esc
            </div>
          </div>
        }
      >
        <div className="rounded-xl border border-emerald-500/25 bg-[#091815] p-4 flex flex-col items-center">
          <svg
            viewBox="0 0 300 105"
            className="w-full max-w-[280px] h-24"
            aria-label="Pistole und Schalldämpfer Skizze"
          >
            <rect
              x="4"
              y="4"
              width="292"
              height="97"
              rx="10"
              fill="none"
              stroke="#10b981"
              strokeOpacity="0.28"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <g opacity={hasPistol ? 1 : 0.28}>
              <rect x="40" y="26" width="108" height="22" rx="3" fill="#27272a" stroke="#71717a" strokeWidth="1.5" />
              <rect x="44" y="29" width="98" height="10" rx="2" fill="#3f3f46" />
              <rect x="48" y="48" width="96" height="10" rx="2" fill="#18181b" />
              <polygon points="48,54 78,54 68,92 38,92" fill="#18181b" stroke="#52525b" strokeWidth="1.5" />
              <rect x="84" y="55" width="22" height="14" rx="4" fill="none" stroke="#52525b" strokeWidth="2" />
              <rect x="148" y="34" width="12" height="8" rx="1" fill="#a1a1aa" />
              <circle cx="48" cy="24" r="2" fill="#22c55e" />
              <circle cx="141" cy="24" r="2" fill="#22c55e" />
            </g>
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
              <line x1="14" y1="2" x2="14" y2="16" stroke="#52525b" strokeWidth="1.8" />
              <line x1="34" y1="2" x2="34" y2="16" stroke="#3f3f46" strokeWidth="1.5" />
              <line x1="54" y1="2" x2="54" y2="16" stroke="#3f3f46" strokeWidth="1.5" />
              <line x1="72" y1="2" x2="72" y2="16" stroke="#3f3f46" strokeWidth="1.5" />
            </g>
          </svg>
          <div className="mt-1.5 text-xs font-semibold text-center">
            {assembled ? (
              <span className="text-emerald-300">Montiert · Leiser Schuss aktiv</span>
            ) : bothOwned ? (
              <span className="text-amber-300">Bereit zur Montage</span>
            ) : (
              <span className="text-neutral-400">Einzelteile fehlen (Viktor · Schwarzmarkt)</span>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
          {[
            {
              owned: hasPistol,
              title: '1. Pistole',
              missingText: `Fehlt ($${WEAPON_SHOP_ITEMS.find((w) => w.id === 'weapon-pistol')?.price ?? 1850})`,
            },
            {
              owned: hasSuppressor,
              title: '2. Schalldämpfer',
              missingText: `Fehlt ($${WEAPON_SHOP_ITEMS.find((w) => w.id === 'item-suppressor')?.price ?? 850})`,
            },
          ].map((part) => (
            <div
              key={part.title}
              className={`rounded-xl border p-3 ${
                part.owned
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-white/10 bg-[#121721] text-neutral-400'
              }`}
            >
              <div className="flex items-center justify-between font-bold">
                <span>{part.title}</span>
                {part.owned ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-neutral-500" />
                )}
              </div>
              <div className="mt-1 text-[11px] opacity-85">
                {part.owned ? 'Auf Werkbank bereit' : part.missingText}
              </div>
            </div>
          ))}
        </div>
      </ModalShell>
    );
  }

  /* OPERATIONSLIEGE */
  if (p.activeMenuKey === 'table' && p.tableNpc) {
    const tableNpc = p.tableNpc;
    const tableTotal = tableNpc.organs.reduce((s, o) => s + o.value, 0);
    const closeIdx = tableNpc.organs.length > 0 ? tableNpc.organs.length + 1 : 1;

    return (
      <ModalShell
        testId="table-organ-modal"
        title={`Operationsliege · ${tableNpc.name}`}
        subtitle={
          <>
            {tableNpc.wealthClass ? `${WEALTH_TIER_LABELS[tableNpc.wealthClass]} · ` : ''}
            {tableNpc.severedLimbs && isBodyDismembered(tableNpc.severedLimbs) ? 'Torso · ' : ''}
            {tableNpc.organs.length} Organe · Wert{' '}
            <span className="font-mono-num text-emerald-400 font-semibold">${tableTotal}</span>
          </>
        }
        icon={<BriefcaseMedical className="h-4 w-4" />}
        accentHex="#f43f5e"
        maxWidth="max-w-md"
        onClose={p.onCloseTableModal}
        footer={
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              {tableNpc.organs.length > 0 ? (
                <button
                  type="button"
                  data-menu-focused={
                    p.clampedMenuFocusIdx === tableNpc.organs.length ? 'true' : undefined
                  }
                  onMouseEnter={() => p.setMenuFocusIdx(tableNpc.organs.length)}
                  onClick={p.onTakeAllOrgans}
                  className={`rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-emerald-400 cursor-pointer ${
                    p.clampedMenuFocusIdx === tableNpc.organs.length ? 'ring-2 ring-amber-400' : ''
                  }`}
                >
                  [{tableNpc.organs.length + 1}] Alle entnehmen (${tableTotal})
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="remove-table-body-btn"
                  data-menu-focused={p.clampedMenuFocusIdx === 0 ? 'true' : undefined}
                  onMouseEnter={() => p.setMenuFocusIdx(0)}
                  onClick={p.onRemoveTableBody}
                  className={`rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-amber-400 cursor-pointer ${
                    p.clampedMenuFocusIdx === 0 ? 'ring-2 ring-amber-400' : ''
                  }`}
                >
                  [1] Körper entfernen
                </button>
              )}
              <button
                type="button"
                data-menu-focused={p.clampedMenuFocusIdx === closeIdx ? 'true' : undefined}
                onMouseEnter={() => p.setMenuFocusIdx(closeIdx)}
                onClick={p.onCloseTableModal}
                className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white cursor-pointer ${
                  p.clampedMenuFocusIdx === closeIdx ? 'ring-2 ring-amber-400' : ''
                }`}
              >
                [{closeIdx + 1}] Schließen
              </button>
            </div>
            <div className="text-center text-[11px] text-neutral-500 font-mono-num">
              ↑↓ / W S · Enter · 1–9 · Esc
            </div>
          </div>
        }
      >
        <div className="space-y-2.5">
          {tableNpc.organs.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#121721] p-5 text-center text-sm text-neutral-300">
              Alle Organe entnommen. Entferne den Körper, um Platz für den nächsten zu machen
              {p.hookedNpcs.length > 0
                ? ` (${p.hookedNpcs.length}/${MAX_VAN_HOOKS} am Haken).`
                : '.'}
            </div>
          ) : (
            tableNpc.organs.map((organ, idx) => {
              const focused = p.clampedMenuFocusIdx === idx;
              const qMeta = getOrganQualityMeta(organ);
              return (
                <div
                  key={organ.uid}
                  data-menu-focused={focused ? 'true' : undefined}
                  onMouseEnter={() => p.setMenuFocusIdx(idx)}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                    focused
                      ? 'border-amber-400/80 bg-[#1a202c]'
                      : 'border-white/10 bg-[#121721]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <span className="font-mono-num text-xs text-amber-400">[{idx + 1}]</span>
                      <span>{organ.name}</span>
                      <span className="text-[11px] font-normal text-neutral-400">
                        · {qMeta.qualityLabel}
                      </span>
                    </div>
                    <QualityMeter percent={qMeta.qualityPercent} quality={qMeta.quality} />
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-num text-sm font-bold text-emerald-400">
                      ${organ.value}
                    </span>
                    <button
                      type="button"
                      onClick={() => p.onTakeOrgan(organ.uid)}
                      className="rounded-lg bg-rose-500 px-3 py-2 text-xs font-bold text-white hover:bg-rose-400 transition-colors cursor-pointer"
                    >
                      Nehmen
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ModalShell>
    );
  }

  /* FLEISCHERHAKEN */
  if (p.activeMenuKey === 'hooks') {
    const closeIdx = p.hookedNpcs.length;
    return (
      <ModalShell
        testId="van-hooks-modal"
        title={`Fleischerhaken · ${p.hookedNpcs.length}/${MAX_VAN_HOOKS}`}
        subtitle="Zwischenlager neben der Werkbank — bei freier Liege umladen"
        icon={<Anchor className="h-4 w-4" />}
        accentHex="#f43f5e"
        onClose={p.onCloseHooksModal}
        footer={
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-neutral-500 font-mono-num">
              ↑↓ / W S · Enter · 1–{closeIdx + 1} · Esc
            </span>
            <button
              type="button"
              data-menu-focused={p.clampedMenuFocusIdx === closeIdx ? 'true' : undefined}
              onMouseEnter={() => p.setMenuFocusIdx(closeIdx)}
              onClick={p.onCloseHooksModal}
              className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white cursor-pointer ${
                p.clampedMenuFocusIdx === closeIdx ? 'ring-2 ring-amber-400' : ''
              }`}
            >
              [{closeIdx + 1}] Schließen
            </button>
          </div>
        }
      >
        {p.tableNpc && (
          <div className="mb-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100">
            <strong className="text-amber-300">Liege belegt:</strong> „{p.tableNpc.name}“ liegt noch
            auf der Operationsliege.
          </div>
        )}
        <div className="space-y-2.5">
          {p.hookedNpcs.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#121721] p-6 text-center text-sm text-neutral-400">
              Alle {MAX_VAN_HOOKS} Haken sind frei.
            </div>
          ) : (
            p.hookedNpcs.map((npc, idx) => {
              const focused = p.clampedMenuFocusIdx === idx;
              const isTorso = isBodyDismembered(npc.severedLimbs);
              const totalVal = npc.organs.reduce((s, o) => s + o.value, 0);
              return (
                <div
                  key={npc.uid}
                  data-menu-focused={focused ? 'true' : undefined}
                  onMouseEnter={() => p.setMenuFocusIdx(idx)}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                    focused ? 'border-amber-400/80 bg-[#1a202c]' : 'border-white/10 bg-[#121721]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      <span className="mr-1.5 font-mono-num text-xs text-amber-400">[{idx + 1}]</span>
                      {npc.name}
                      {npc.wealthClass ? ` · ${WEALTH_TIER_LABELS[npc.wealthClass]}` : ''}
                      {isTorso ? ' · Torso' : ''}
                    </div>
                    <div className="text-xs font-mono-num text-emerald-400 mt-0.5">
                      {npc.organs.length} Organe · ${totalVal}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={Boolean(p.tableNpc)}
                      onClick={() => p.onMoveHookedToTable(npc.uid)}
                      className={`rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap ${
                        !p.tableNpc
                          ? 'bg-emerald-500 text-neutral-950 hover:bg-emerald-400 cursor-pointer'
                          : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                      }`}
                    >
                      {p.tableNpc ? 'Belegt' : 'Auf Liege'}
                    </button>
                    <button
                      type="button"
                      onClick={() => p.onRemoveHookedBody(npc.uid)}
                      aria-label={`${npc.name} entfernen`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-neutral-900 text-neutral-400 hover:border-rose-500/60 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ModalShell>
    );
  }

  /* DR. KROLL - ORGAN BUYER */
  if (p.activeMenuKey === 'organBuyer') {
    const closeIdx = p.playerOrgans.length > 0 ? p.playerOrgans.length + 1 : 0;
    const sellAllFocused = p.clampedMenuFocusIdx === p.playerOrgans.length;
    const closeFocused = p.clampedMenuFocusIdx === closeIdx;

    return (
      <ModalShell
        testId="organ-buyer-modal"
        title="Dr. Kroll · Organ-Ankauf"
        subtitle={
          <>
            Bargeld:{' '}
            <span className="font-mono-num text-emerald-400 font-semibold">
              ${p.hud.cash.toLocaleString('de-DE')}
            </span>{' '}
            · Bestand: {p.playerOrgans.length} ({`$${totalOrganValue.toLocaleString('de-DE')}`})
          </>
        }
        icon={<HeartPulse className="h-4 w-4" />}
        accentHex="#10b981"
        onClose={p.onCloseOrganBuyer}
        footer={
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              {p.playerOrgans.length > 0 ? (
                <button
                  type="button"
                  disabled={!vanParkedInBlackMarket}
                  data-menu-focused={sellAllFocused ? 'true' : undefined}
                  onMouseEnter={() => p.setMenuFocusIdx(p.playerOrgans.length)}
                  onClick={p.onSellAllOrgans}
                  className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
                    vanParkedInBlackMarket
                      ? 'bg-emerald-500 text-neutral-950 hover:bg-emerald-400 cursor-pointer'
                      : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                  } ${sellAllFocused ? 'ring-2 ring-amber-400' : ''}`}
                >
                  [{p.playerOrgans.length + 1}] Alle verkaufen (+${totalOrganValue.toLocaleString('de-DE')})
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                data-menu-focused={closeFocused ? 'true' : undefined}
                onMouseEnter={() => p.setMenuFocusIdx(closeIdx)}
                onClick={p.onCloseOrganBuyer}
                className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white cursor-pointer ${
                  closeFocused ? 'ring-2 ring-amber-400' : ''
                }`}
              >
                [{closeIdx + 1}] Zurück
              </button>
            </div>
            <div className="text-center text-[11px] text-neutral-500 font-mono-num">
              ↑↓ / W S · Enter · 1–9 · Esc
            </div>
          </div>
        }
      >
        {!vanParkedInBlackMarket && (
          <div
            data-testid="kroll-van-warning"
            className="mb-3.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <p className="leading-relaxed">
              <strong className="text-amber-300">Van fehlt unten:</strong> Parke den Schwarzen Van
              über den Container-Aufzug in East Harbor in der Schwarzmarkt-Halle.
            </p>
            {p.onSetWaypoint && (
              <button
                type="button"
                onClick={() => pinPoiAndClose('poi-schwarzmarkt-entry', p.onCloseOrganBuyer)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-[11px] font-bold text-neutral-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Aufzug markieren</span>
              </button>
            )}
          </div>
        )}

        <div className="space-y-2.5">
          {p.playerOrgans.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#121721] p-6 text-center text-sm text-neutral-400">
              Keine Organe im Bestand. Bringe NPCs zu deinem Schwarzen Van und entnimm sie an der
              Operationsliege.
            </div>
          ) : (
            p.playerOrgans.map((organ, idx) => {
              const focused = p.clampedMenuFocusIdx === idx;
              const qMeta = getOrganQualityMeta(organ);
              return (
                <div
                  key={organ.uid}
                  data-menu-focused={focused ? 'true' : undefined}
                  onMouseEnter={() => p.setMenuFocusIdx(idx)}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                    focused ? 'border-amber-400/80 bg-[#1a202c]' : 'border-white/10 bg-[#121721]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <span className="font-mono-num text-xs text-amber-400">[{idx + 1}]</span>
                      <span>{organ.name}</span>
                      <span className="text-[11px] font-normal text-neutral-400">
                        · {WEALTH_TIER_LABELS[qMeta.donorWealth]}
                      </span>
                    </div>
                    <QualityMeter percent={qMeta.qualityPercent} quality={qMeta.quality} />
                  </div>
                  <button
                    type="button"
                    disabled={!vanParkedInBlackMarket}
                    onClick={() => p.onSellOrgan(organ.uid)}
                    className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
                      vanParkedInBlackMarket
                        ? 'bg-emerald-500 text-neutral-950 hover:bg-emerald-400 cursor-pointer'
                        : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                    }`}
                  >
                    +${organ.value}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </ModalShell>
    );
  }

  /* MARCO - HEHLER (WERTSACHEN-ANKAUF & BESONDERER AUFTRAG) */
  if (p.activeMenuKey === 'fenceDealer') {
    const activeContract = p.marcoContractState?.activeContract ?? null;
    const cooldownMs = p.marcoCooldownMs ?? 0;
    const hasContractAction = Boolean(activeContract);
    const contractActionOffset = hasContractAction ? 1 : 0;
    const totalVal = p.playerValuables.reduce((acc, v) => acc + v.value, 0);
    const sellAllIdx = contractActionOffset + p.playerValuables.length;
    const sellAllFocused =
      p.playerValuables.length > 0 && p.clampedMenuFocusIdx === sellAllIdx;
    const closeIdx =
      contractActionOffset + p.playerValuables.length + (p.playerValuables.length > 0 ? 1 : 0);
    const closeFocused = p.clampedMenuFocusIdx === closeIdx;

    const renderContractIcon = (kind: MarcoContractItemKind) => {
      const cls = 'h-4 w-4 text-cyan-300 shrink-0';
      switch (kind) {
        case 'usb':
          return <Usb className={cls} />;
        case 'hdd':
          return <HardDrive className={cls} />;
        case 'chip':
          return <Cpu className={cls} />;
        case 'notebook':
          return <BookOpen className={cls} />;
        default:
          return <FileText className={cls} />;
      }
    };

    const renderValuableIcon = (kind: ValuableVisualKind) => {
      const cls = 'h-4 w-4 text-amber-300 shrink-0';
      switch (kind) {
        case 'tv':
          return <Tv className={cls} />;
        case 'jewelry':
        case 'gold':
          return <Gem className={cls} />;
        case 'watch':
          return <Watch className={cls} />;
        case 'laptop':
          return <Laptop className={cls} />;
        case 'camera':
          return <Camera className={cls} />;
        case 'console':
          return <Gamepad2 className={cls} />;
        case 'art':
          return <Palette className={cls} />;
        case 'radio':
          return <Radio className={cls} />;
        default:
          return <Package className={cls} />;
      }
    };

    return (
      <ModalShell
        testId="fence-dealer-modal"
        title="Marco · Hehler (Wertsachen-Ankauf)"
        subtitle={
          <>
            Bargeld:{' '}
            <span className="font-mono-num text-emerald-400 font-semibold">
              ${p.hud.cash.toLocaleString('de-DE')}
            </span>{' '}
            · Inventar:{' '}
            <span className="font-mono-num text-amber-300 font-semibold">
              {p.playerValuables.length}/{MAX_STOLEN_VALUABLES}
            </span>{' '}
            (${totalVal.toLocaleString('de-DE')})
          </>
        }
        icon={<Gem className="h-4 w-4" />}
        accentHex="#f59e0b"
        onClose={p.onCloseFenceDealer}
        footer={
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              {p.playerValuables.length > 0 ? (
                <button
                  type="button"
                  data-menu-focused={sellAllFocused ? 'true' : undefined}
                  onMouseEnter={() => p.setMenuFocusIdx(sellAllIdx)}
                  onClick={p.onSellAllValuables}
                  className={`rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-amber-400 cursor-pointer transition-colors ${
                    sellAllFocused ? 'ring-2 ring-white' : ''
                  }`}
                >
                  [{sellAllIdx + 1}] Alle verkaufen (+${totalVal.toLocaleString('de-DE')})
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                data-menu-focused={closeFocused ? 'true' : undefined}
                onMouseEnter={() => p.setMenuFocusIdx(closeIdx)}
                onClick={p.onCloseFenceDealer}
                className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white cursor-pointer ${
                  closeFocused ? 'ring-2 ring-amber-400' : ''
                }`}
              >
                [{closeIdx + 1}] Zurück
              </button>
            </div>
            <div className="text-center text-[11px] text-neutral-500 font-mono-num">
              ↑↓ / W S · Enter · 1–9 · Esc
            </div>
          </div>
        }
      >
        <div className="space-y-3">
          {/* Besonderer Auftrag (alle 20 Minuten) */}
          <div
            data-testid="marco-special-contract-card"
            data-menu-focused={hasContractAction && p.clampedMenuFocusIdx === 0 ? 'true' : undefined}
            onMouseEnter={() => {
              if (hasContractAction) p.setMenuFocusIdx(0);
            }}
            className={`rounded-xl border p-3.5 ${
              activeContract?.status === 'collected'
                ? 'border-emerald-400/70 bg-emerald-950/35'
                : activeContract
                  ? p.clampedMenuFocusIdx === 0
                    ? 'border-cyan-300 bg-cyan-950/40'
                    : 'border-cyan-500/45 bg-cyan-950/25'
                  : 'border-white/10 bg-[#121721]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                <Clock className="h-3.5 w-3.5" />
                <span>Besonderer Auftrag</span>
              </div>
              {activeContract && (
                <span className="font-mono-num text-xs font-bold text-emerald-300">
                  +${activeContract.reward}
                </span>
              )}
            </div>

            {activeContract ? (
              <div className="space-y-2.5">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 border border-cyan-400/30">
                    {renderContractIcon(activeContract.itemKind)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                      <span className="font-mono-num text-xs text-cyan-300">[1]</span>
                      <span>{activeContract.itemName}</span>
                    </div>
                    <div className="text-xs text-neutral-300 mt-0.5">
                      Zielhaus:{' '}
                      <span className="font-semibold text-white">
                        {activeContract.targetHouseName}
                      </span>{' '}
                      ({activeContract.targetDistrictName})
                    </div>
                    <div className="text-[11px] text-neutral-400 mt-0.5">
                      {activeContract.description}
                    </div>
                    <div className="text-[11px] text-cyan-300/80 mt-0.5">
                      Versteckt auf einem Regal, unterm Bett oder auf einem Sideboard im Haus.
                    </div>
                  </div>
                </div>

                {activeContract.status === 'available' && (
                  <button
                    type="button"
                    data-testid="marco-accept-contract-btn"
                    onClick={p.onAcceptMarcoContract}
                    className="w-full rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-bold text-neutral-950 hover:bg-cyan-300 cursor-pointer transition-colors"
                  >
                    Auftrag annehmen & Haus auf Karte markieren (+${activeContract.reward})
                  </button>
                )}

                {activeContract.status === 'accepted' && (
                  <button
                    type="button"
                    data-testid="marco-mark-contract-btn"
                    onClick={p.onMarkMarcoContractHouse}
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer transition-colors"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{activeContract.targetHouseName} auf Karte markieren</span>
                  </button>
                )}

                {activeContract.status === 'collected' && (
                  <button
                    type="button"
                    data-testid="marco-deliver-contract-btn"
                    onClick={p.onDeliverMarcoContract}
                    className="w-full rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-bold text-neutral-950 hover:bg-emerald-300 cursor-pointer transition-colors"
                  >
                    {activeContract.itemName} abgeben (+${activeContract.reward})
                  </button>
                )}
              </div>
            ) : (
              <div className="text-xs text-neutral-400">
                Nächster Besonderer Auftrag verfügbar in{' '}
                <span className="font-mono-num font-semibold text-amber-300">
                  {formatContractCooldown(cooldownMs)}
                </span>{' '}
                (alle 20 Minuten · immer mind. $350).
              </div>
            )}
          </div>

          {/* Normale Wertsachen */}
          <div className="space-y-2">
            {p.playerValuables.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#121721] p-5 text-center text-sm text-neutral-400">
                Keine Wertsachen im Inventar (0/{MAX_STOLEN_VALUABLES}). Brich in Privathäuser ein und
                nimm Schmuck, Fernseher, Laptops oder Goldbarren mit.
              </div>
            ) : (
              p.playerValuables.map((item, idx) => {
                const menuIdx = contractActionOffset + idx;
                const focused = p.clampedMenuFocusIdx === menuIdx;
                return (
                  <div
                    key={item.uid}
                    data-menu-focused={focused ? 'true' : undefined}
                    onMouseEnter={() => p.setMenuFocusIdx(menuIdx)}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                      focused ? 'border-amber-400/80 bg-[#1a202c]' : 'border-white/10 bg-[#121721]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 border border-amber-500/25">
                        {renderValuableIcon(item.visualKind)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white truncate">
                          <span className="font-mono-num text-xs text-amber-400">
                            [{menuIdx + 1}]
                          </span>
                          <span className="truncate">{item.name}</span>
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          Aus {item.sourceName} · {WEALTH_TIER_LABELS[item.wealthTier]}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => p.onSellValuable(item.uid)}
                      className="shrink-0 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-neutral-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                    >
                      +${item.value}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </ModalShell>
    );
  }

  /* VIKTOR - WEAPON DEALER */
  if (p.activeMenuKey === 'weaponDealer') {
    const closeIdx = WEAPON_SHOP_ITEMS.length;
    return (
      <ModalShell
        testId="weapon-dealer-modal"
        title="Viktor · Waffenhändler"
        subtitle={
          <>
            Bargeld:{' '}
            <span className="font-mono-num text-emerald-400 font-semibold">
              ${p.hud.cash.toLocaleString('de-DE')}
            </span>{' '}
            · Freischaltung in Stufen
          </>
        }
        icon={<Swords className="h-4 w-4" />}
        accentHex="#f59e0b"
        maxWidth="max-w-xl"
        onClose={p.onCloseWeaponDealer}
        footer={
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-neutral-500 font-mono-num">
              ↑↓ / W S · Enter · 1–{closeIdx + 1} · Esc
            </span>
            <button
              type="button"
              data-menu-focused={p.clampedMenuFocusIdx === closeIdx ? 'true' : undefined}
              onMouseEnter={() => p.setMenuFocusIdx(closeIdx)}
              onClick={p.onCloseWeaponDealer}
              className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white cursor-pointer ${
                p.clampedMenuFocusIdx === closeIdx ? 'ring-2 ring-amber-400' : ''
              }`}
            >
              [{closeIdx + 1}] Zurück
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {WEAPON_SHOP_ITEMS.map((item, idx) => {
            const owned = p.ownedWeapons.includes(item.id);
            const isEquipped = p.equippedWeapon === item.id;
            const prevRequired = item.isGear ? null : getPreviousRequiredWeapon(item.id);
            const unlocked = !prevRequired || p.ownedWeapons.includes(prevRequired.id);
            const canAfford = p.hud.cash >= item.price;
            const focused = p.clampedMenuFocusIdx === idx;
            const stats = getWeaponStatBars(item);

            return (
              <div
                key={item.id}
                data-menu-focused={focused ? 'true' : undefined}
                onMouseEnter={() => p.setMenuFocusIdx(idx)}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  focused ? 'border-amber-400/80 bg-[#1a202c]' : 'border-white/10 bg-[#121721]'
                } ${!owned && !unlocked ? 'opacity-65' : ''}`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-num text-xs text-amber-400">[{idx + 1}]</span>
                    {item.isRanged && <Crosshair className="h-3.5 w-3.5 text-amber-400" />}
                    <span className="text-sm font-bold text-white">{item.name}</span>
                    {isEquipped && (
                      <span className="text-[10px] font-semibold text-amber-300">· Ausgerüstet</span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-400 leading-relaxed">{item.description}</p>

                  {/* Visual Stat Bars */}
                  <div className="max-w-[240px] space-y-1 pt-0.5">
                    <StatBar label="Durchschlag" value={stats.damage} color="#f43f5e" />
                    <StatBar label="Reichweite" value={stats.range} color="#38bdf8" />
                    <StatBar label="Tempo" value={stats.speed} color="#f59e0b" />
                  </div>

                  <div className="text-[11px] font-mono-num text-amber-300/90">
                    {!owned && !unlocked && prevRequired
                      ? `Benötigt zuerst: ${prevRequired.name}`
                      : item.effectLabel}
                  </div>
                </div>

                <div className="shrink-0">
                  {owned ? (
                    item.isGear ? (
                      <span className="inline-block rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300">
                        {item.id === CROWBAR_ITEM_ID
                          ? `${getCrowbarUsesLeft(p.ownedWeapons, p.ownedUpgrades, p.crowbarUsesLeft)}/${CROWBAR_MAX_USES} übrig`
                          : 'Aktiv'}
                      </span>
                    ) : item.isAttachment ? (
                      <span className="inline-block rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300">
                        {p.pistolSuppressed ? 'Montiert' : 'Van-Werkbank'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => p.onToggleEquipWeapon(item.id)}
                        className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          isEquipped
                            ? 'bg-amber-500 text-neutral-950 hover:bg-amber-400'
                            : 'border border-white/20 bg-neutral-800 text-neutral-100 hover:bg-neutral-700'
                        }`}
                      >
                        {isEquipped ? 'Ablegen' : 'Ausrüsten'}
                      </button>
                    )
                  ) : !unlocked ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 text-xs font-semibold text-neutral-400">
                      <Lock className="h-3.5 w-3.5" />
                      <span className="font-mono-num">${item.price}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => p.onBuyWeapon(item)}
                      className={`rounded-lg px-4 py-2.5 text-xs font-bold font-mono-num transition-colors ${
                        canAfford
                          ? 'bg-amber-500 text-neutral-950 hover:bg-amber-400 cursor-pointer'
                          : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                      }`}
                    >
                      ${item.price}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </ModalShell>
    );
  }

  /* GAS STATION SHOP */
  if (p.activeMenuKey === 'gasShop') {
    const closeIdx = GAS_SHOP_ITEMS.length;
    return (
      <ModalShell
        testId="gas-shop-modal"
        title={`${p.gasShopTitle || 'Tankstelle'} · Kasse`}
        subtitle={
          <>
            Bargeld:{' '}
            <span className="font-mono-num text-emerald-400 font-semibold">
              ${p.hud.cash.toLocaleString('de-DE')}
            </span>{' '}
            · Direkt in deiner Schnellleiste
          </>
        }
        icon={<ShoppingBag className="h-4 w-4" />}
        accentHex="#f43f5e"
        onClose={p.onCloseGasShop}
        footer={
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-neutral-500 font-mono-num">
              ↑↓ / W S · Enter · 1–{closeIdx + 1} · Esc
            </span>
            <button
              type="button"
              data-menu-focused={p.clampedMenuFocusIdx === closeIdx ? 'true' : undefined}
              onMouseEnter={() => p.setMenuFocusIdx(closeIdx)}
              onClick={p.onCloseGasShop}
              className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white cursor-pointer ${
                p.clampedMenuFocusIdx === closeIdx ? 'ring-2 ring-amber-400' : ''
              }`}
            >
              [{closeIdx + 1}] Verlassen
            </button>
          </div>
        }
      >
        {/* Category Filter Tabs */}
        <div className="mb-3.5 flex items-center gap-1 rounded-lg bg-neutral-950 p-1 border border-white/10 w-fit">
          {(
            [
              ['all', 'Alle'],
              ['drink', 'Getränke'],
              ['food', 'Snacks'],
              ['smoke', 'Rauchen'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setGasFilter(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                gasFilter === id
                  ? 'bg-amber-500 text-neutral-950'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filteredGasItems.map((item) => {
            const origIdx = GAS_SHOP_ITEMS.findIndex((g) => g.id === item.id);
            const ownedQty = p.consumables[item.id] ?? 0;
            const canBuyOne = canBulkBuyConsumable(p.hud.cash, item, 1);
            const canBuyThree = canBulkBuyConsumable(p.hud.cash, item, 3);
            const focused = p.clampedMenuFocusIdx === origIdx;

            return (
              <div
                key={item.id}
                data-menu-focused={focused ? 'true' : undefined}
                onMouseEnter={() => p.setMenuFocusIdx(origIdx)}
                className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                  focused ? 'border-amber-400/80 bg-[#1a202c]' : 'border-white/10 bg-[#121721]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-neutral-950">
                    <ConsumableIcon itemId={item.id} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-num text-xs text-amber-400">[{origIdx + 1}]</span>
                      <span className="text-sm font-bold text-white">{item.name}</span>
                      {ownedQty > 0 && (
                        <span className="font-mono-num text-[11px] font-semibold text-emerald-400">
                          · {ownedQty}x dabei
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-neutral-400 truncate">{item.effectLabel}</div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canBuyThree}
                    onClick={() => p.onBuyConsumable(item, 3)}
                    title={`3x ${item.name} kaufen ($${item.price * 3})`}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] font-bold font-mono-num whitespace-nowrap ${
                      canBuyThree
                        ? 'border-white/15 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 cursor-pointer'
                        : 'border-white/5 bg-neutral-900/50 text-neutral-600 cursor-not-allowed'
                    }`}
                  >
                    +3
                  </button>
                  <button
                    type="button"
                    disabled={!canBuyOne}
                    onClick={() => p.onBuyConsumable(item, 1)}
                    className={`rounded-lg px-3 py-2 text-xs font-bold font-mono-num whitespace-nowrap ${
                      canBuyOne
                        ? 'bg-amber-500 text-neutral-950 hover:bg-amber-400 cursor-pointer'
                        : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                    }`}
                  >
                    ${item.price}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </ModalShell>
    );
  }

  /* AUTO SHOP */
  if (p.activeMenuKey === 'autoShop') {
    const closeIdx = AUTO_SHOP_UPGRADES.length;
    return (
      <ModalShell
        testId="auto-shop-modal"
        title="Werkstatt Ost · Meister Karl"
        subtitle={
          <>
            Bargeld:{' '}
            <span className="font-mono-num text-emerald-400 font-semibold">
              ${p.hud.cash.toLocaleString('de-DE')}
            </span>{' '}
            · Schwarzer Van Tuning
          </>
        }
        icon={<Wrench className="h-4 w-4" />}
        accentHex="#f97316"
        onClose={p.onCloseAutoShop}
        footer={
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-neutral-500 font-mono-num">
              ↑↓ / W S · Enter · 1–{closeIdx + 1} · Esc
            </span>
            <button
              type="button"
              data-menu-focused={p.clampedMenuFocusIdx === closeIdx ? 'true' : undefined}
              onMouseEnter={() => p.setMenuFocusIdx(closeIdx)}
              onClick={p.onCloseAutoShop}
              className={`rounded-lg bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-950 hover:bg-white cursor-pointer ${
                p.clampedMenuFocusIdx === closeIdx ? 'ring-2 ring-amber-400' : ''
              }`}
            >
              [{closeIdx + 1}] Verlassen
            </button>
          </div>
        }
      >
        {vanParkedInAutoShop ? (
          <div
            data-testid="autoshop-van-ready"
            className="mb-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200"
          >
            <strong className="text-emerald-300">Van bereit:</strong> Dein Schwarzer Van steht in
            der Werkstatt-Bucht.
          </div>
        ) : (
          <div
            data-testid="autoshop-van-warning"
            className="mb-3.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <p>
              <strong className="text-amber-300">Van fehlt:</strong> Fahre den Schwarzen Van durch
              das offene Rolltor in die Hebebühnen-Bucht.
            </p>
            {p.onSetWaypoint && (
              <button
                type="button"
                onClick={() => pinPoiAndClose('poi-autoshop', p.onCloseAutoShop)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-[11px] font-bold text-neutral-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Markieren</span>
              </button>
            )}
          </div>
        )}

        <div className="space-y-3">
          {AUTO_SHOP_UPGRADES.map((upg, idx) => {
            const owned = p.ownedUpgrades.includes(upg.id);
            const canAfford = p.hud.cash >= upg.price;
            const canBuy = !owned && vanParkedInAutoShop && canAfford;
            const focused = p.clampedMenuFocusIdx === idx;

            return (
              <div
                key={upg.id}
                data-menu-focused={focused ? 'true' : undefined}
                onMouseEnter={() => p.setMenuFocusIdx(idx)}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  focused ? 'border-amber-400/80 bg-[#1a202c]' : 'border-white/10 bg-[#121721]'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-num text-xs text-amber-400">[{idx + 1}]</span>
                    <span className="text-sm font-bold text-white">{upg.name}</span>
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
                      className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                        p.vanSpikesEquipped ? 'text-emerald-300' : 'text-neutral-400'
                      }`}
                    >
                      {p.vanSpikesEquipped && <Check className="h-3.5 w-3.5" />}
                      <span>{p.vanSpikesEquipped ? 'Montiert' : 'Abmontiert'}</span>
                    </span>
                    <button
                      type="button"
                      data-testid="toggle-spike-upgrade-btn"
                      disabled={!vanParkedInAutoShop}
                      onClick={() => p.onBuyAutoShopUpgrade(upg)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
                        !vanParkedInAutoShop
                          ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                          : p.vanSpikesEquipped
                            ? 'border border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 cursor-pointer'
                            : 'bg-orange-500 text-neutral-950 hover:bg-orange-400 cursor-pointer'
                      }`}
                    >
                      {!vanParkedInAutoShop
                        ? 'Van fehlt'
                        : p.vanSpikesEquipped
                          ? 'Abmontieren'
                          : 'Montieren'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="buy-spike-upgrade-btn"
                    disabled={!canBuy}
                    onClick={() => p.onBuyAutoShopUpgrade(upg)}
                    className={`shrink-0 rounded-lg px-4 py-2.5 text-xs font-bold whitespace-nowrap ${
                      canBuy
                        ? 'bg-orange-500 text-neutral-950 hover:bg-orange-400 cursor-pointer'
                        : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                    }`}
                  >
                    {!vanParkedInAutoShop
                      ? 'Van fehlt'
                      : `Anbauen $${upg.price.toLocaleString('de-DE')}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </ModalShell>
    );
  }

  return null;
}

export function ControlsHelpModal({
  keyBindings,
  onClose,
}: {
  keyBindings: KeyBindings;
  onClose: () => void;
}) {
  return (
    <ModalShell
      testId="controls-help-modal"
      title="Steuerung & Schnellhilfe"
      subtitle="Alle wichtigen Tasten und Kurzbefehle auf einen Blick"
      icon={<Keyboard className="h-4 w-4" />}
      accentHex="#38bdf8"
      maxWidth="max-w-lg"
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between text-[11px] text-neutral-500">
          <span>Im Menü Einstellungen anpassbar</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-neutral-100 px-4 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-white cursor-pointer"
          >
            Schließen
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        {KEY_ACTIONS_ORDER.map((action) => (
          <div
            key={action}
            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#121721] px-3 py-2"
          >
            <span className="text-neutral-300">{KEY_ACTION_LABELS[action]}</span>
            <kbd className="ob-keycap rounded px-2 py-0.5 text-[11px] font-bold text-amber-300">
              {formatKeyCode(keyBindings[action])}
            </kbd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#121721] px-3 py-2">
          <span className="text-neutral-300">Waffen / Items</span>
          <kbd className="ob-keycap rounded px-2 py-0.5 text-[11px] font-bold text-emerald-300">
            1–4 / 5–0
          </kbd>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#121721] px-3 py-2">
          <span className="text-neutral-300">Hilfe / Pause</span>
          <kbd className="ob-keycap rounded px-2 py-0.5 text-[11px] font-bold text-sky-300">
            H / Esc
          </kbd>
        </div>
      </div>
    </ModalShell>
  );
}
