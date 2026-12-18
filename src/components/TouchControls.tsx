import { useRef, useState } from 'react';
import {
  ArrowUp,
  Car,
  Crosshair,
  EyeOff,
  Focus,
  Hand,
  OctagonAlert,
  Swords,
  Zap,
} from 'lucide-react';
import { InputState } from '../types/game';

interface TouchControlsProps {
  inputRef: React.MutableRefObject<InputState>;
  hasInteractable: boolean;
  interactLabel?: string;
  isCrouching: boolean;
  isSprinting: boolean;
  inVehicle: boolean;
  inVanInterior: boolean;
  carryingNpc: boolean;
  canAim: boolean;
  isAiming: boolean;
  isGunEquipped: boolean;
  onToggleAim: () => void;
}

export function TouchControls({
  inputRef,
  hasInteractable,
  interactLabel,
  isCrouching,
  isSprinting,
  inVehicle,
  inVanInterior,
  carryingNpc,
  canAim,
  isAiming,
  isGunEquipped,
  onToggleAim,
}: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });
  const maxRadius = 46;

  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    inputRef.current.moveX = dx / maxRadius;
    inputRef.current.moveY = -dy / maxRadius;
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    inputRef.current.moveX = 0;
    inputRef.current.moveY = 0;
  };

  const onLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lastLook.current = { x: e.clientX, y: e.clientY };
  };

  const onLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLook.current.x;
    const dy = e.clientY - lastLook.current.y;
    lastLook.current = { x: e.clientX, y: e.clientY };
    inputRef.current.cameraDeltaYaw -= dx * 0.0075;
    inputRef.current.cameraDeltaPitch += dy * 0.0055;
  };

  const onLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current === e.pointerId) {
      lookPointerId.current = null;
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none touch-none">
      {/* Right-half Camera Look Touch Zone */}
      <div
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
        className="absolute top-16 right-0 bottom-0 left-[42%] pointer-events-auto touch-none"
        aria-label="Kamera drehen"
      />

      {/* Left Virtual Analog Joystick */}
      <div
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        className="pointer-events-auto absolute bottom-5 left-3.5 flex h-26 w-26 sm:h-32 sm:w-32 items-center justify-center rounded-full border-2 border-white/25 bg-neutral-950/60 touch-none"
        aria-label={inVehicle ? 'Lenken & Gas' : 'Bewegungs-Joystick'}
      >
        <div className="h-12 w-12 sm:h-16 sm:w-16 rounded-full border border-white/15" />
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className="absolute h-10 w-10 sm:h-13 sm:w-13 rounded-full border border-white/40 bg-amber-500/85 shadow-lg transition-transform duration-75"
        />
      </div>

      {/* Right Ergonomic Action Buttons (>= 48px touch targets, 2-row layout for zero overlap on 390px) */}
      <div className="pointer-events-auto absolute bottom-5 right-3.5 flex flex-col items-end gap-2 touch-none">
        {/* Top Row: Stance / Aim / Sprint */}
        <div className="flex items-center gap-2">
          {!inVehicle && !inVanInterior && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.crouch = !inputRef.current.crouch;
              }}
              className={`flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center rounded-xl border text-[10px] sm:text-[11px] font-semibold transition-colors ${
                isCrouching
                  ? 'border-amber-400 bg-amber-500 text-neutral-950'
                  : 'border-white/20 bg-neutral-950/75 text-neutral-100'
              }`}
              aria-label="Ducken"
            >
              <EyeOff className="h-4 w-4 mb-0.5" />
              <span>Ducken</span>
            </button>
          )}

          {!inVanInterior && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.sprint = true;
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                inputRef.current.sprint = false;
              }}
              onPointerCancel={() => {
                inputRef.current.sprint = false;
              }}
              className={`flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center rounded-xl border text-[10px] sm:text-[11px] font-semibold transition-colors ${
                isSprinting
                  ? 'border-sky-400 bg-sky-500 text-neutral-950'
                  : 'border-white/20 bg-neutral-950/75 text-neutral-100'
              }`}
              aria-label={inVehicle ? 'Turbo' : 'Sprinten'}
            >
              <Zap className="h-4 w-4 mb-0.5" />
              <span>{inVehicle ? 'Turbo' : 'Sprint'}</span>
            </button>
          )}

          {canAim && (
            <button
              type="button"
              data-testid="touch-aim-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleAim();
              }}
              className={`flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center rounded-xl border text-[10px] sm:text-[11px] font-bold transition-colors ${
                isAiming
                  ? 'border-emerald-300 bg-emerald-500 text-neutral-950 shadow-lg'
                  : 'border-sky-400/50 bg-neutral-950/80 text-sky-200'
              }`}
              aria-label="Zielen"
            >
              <Focus className="h-4 w-4 mb-0.5" />
              <span>Zielen</span>
            </button>
          )}
        </div>

        {/* Bottom Row: Combat / Interact / Jump-or-Brake */}
        <div className="flex items-center gap-2">
          {!inVehicle && !inVanInterior && !carryingNpc && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.punchPressed = true;
              }}
              className={`flex h-13 w-13 sm:h-14 sm:w-14 flex-col items-center justify-center rounded-xl border text-[10px] sm:text-[11px] font-bold shadow-lg transition-colors active:scale-95 ${
                isGunEquipped && !isAiming
                  ? 'border-red-400/25 bg-neutral-900/75 text-neutral-400'
                  : 'border-red-400/60 bg-red-600/85 text-white'
              }`}
              aria-label={isGunEquipped ? 'Schießen' : 'Schlagen'}
            >
              {isGunEquipped ? (
                <Crosshair className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5" />
              ) : (
                <Swords className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5" />
              )}
              <span>{isGunEquipped ? 'Schießen' : 'Schlagen'}</span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              inputRef.current.interactPressed = true;
            }}
            className={`flex h-13 min-w-13 sm:h-14 sm:min-w-14 px-2.5 sm:px-3 flex-col items-center justify-center rounded-xl border text-[10px] sm:text-[11px] font-bold transition-transform active:scale-95 ${
              inVehicle
                ? 'border-amber-300 bg-amber-400 text-neutral-950 shadow-lg'
                : hasInteractable || carryingNpc
                  ? 'border-emerald-300 bg-emerald-500 text-neutral-950 shadow-lg'
                  : 'border-white/15 bg-neutral-950/60 text-neutral-400'
            }`}
            aria-label={inVehicle ? 'Aussteigen' : interactLabel || 'Aktion'}
          >
            {inVehicle ? (
              <Car className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5" />
            ) : (
              <Hand className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5" />
            )}
            <span className="whitespace-nowrap">
              {inVehicle ? 'Aussteigen' : carryingNpc && !hasInteractable ? 'Ablegen' : 'Aktion'}
            </span>
          </button>

          {inVehicle ? (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.brake = true;
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                inputRef.current.brake = false;
              }}
              onPointerCancel={() => {
                inputRef.current.brake = false;
              }}
              className="flex h-13 w-13 sm:h-14 sm:w-14 flex-col items-center justify-center rounded-xl border border-red-400/50 bg-neutral-950/80 text-[10px] sm:text-[11px] font-semibold text-red-200 active:scale-95"
              aria-label="Bremse"
            >
              <OctagonAlert className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5" />
              <span>Bremse</span>
            </button>
          ) : !inVanInterior ? (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.jumpPressed = true;
              }}
              className="flex h-13 w-13 sm:h-14 sm:w-14 flex-col items-center justify-center rounded-xl border border-white/25 bg-neutral-950/75 text-[10px] sm:text-[11px] font-semibold text-neutral-100 active:scale-95"
              aria-label="Springen"
            >
              <ArrowUp className="h-4 w-4 sm:h-5 sm:w-5 mb-0.5" />
              <span>Sprung</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
