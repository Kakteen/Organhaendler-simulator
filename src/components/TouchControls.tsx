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
  const [joyActive, setJoyActive] = useState(false);
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });
  const maxRadius = 44;

  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    setJoyActive(true);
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
    setJoyActive(false);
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
        className="absolute top-16 right-0 bottom-0 left-[40%] pointer-events-auto touch-none"
        aria-label="Kamera drehen"
      />

      {/* Left Virtual Analog Joystick */}
      <div
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        className={`pointer-events-auto absolute bottom-5 left-4 flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full border bg-neutral-950/55 shadow-xl touch-none transition-colors ${
          joyActive ? 'border-amber-400/75' : 'border-white/22'
        }`}
        aria-label={inVehicle ? 'Lenken & Gas' : 'Bewegungs-Joystick'}
      >
        {/* Cross guides */}
        <span aria-hidden="true" className="absolute h-px w-20 bg-white/10" />
        <span aria-hidden="true" className="absolute h-20 w-px bg-white/10" />
        <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-full border border-white/15" />
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className={`absolute h-11 w-11 sm:h-13 sm:w-13 rounded-full border shadow-lg transition-transform duration-75 ${
            joyActive
              ? 'border-amber-200 bg-amber-400'
              : 'border-amber-300/60 bg-amber-500/85'
          }`}
        />
      </div>

      {/* Right Ergonomic Action Buttons */}
      <div className="pointer-events-auto absolute bottom-5 right-4 flex flex-col items-end gap-2 touch-none">
        {/* Top Row: Stance / Sprint / Aim */}
        <div className="flex items-center gap-2">
          {!inVehicle && !inVanInterior && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.crouch = !inputRef.current.crouch;
              }}
              className={`flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center rounded-xl border text-[10px] font-semibold transition-transform active:scale-95 ${
                isCrouching
                  ? 'border-amber-300 bg-amber-500 text-neutral-950 shadow-lg'
                  : 'border-white/20 bg-[#0d1117]/82 text-neutral-100'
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
              className={`flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center rounded-xl border text-[10px] font-semibold transition-transform active:scale-95 ${
                isSprinting
                  ? 'border-sky-300 bg-sky-500 text-neutral-950 shadow-lg'
                  : 'border-white/20 bg-[#0d1117]/82 text-neutral-100'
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
              className={`flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center rounded-xl border text-[10px] font-bold transition-transform active:scale-95 ${
                isAiming
                  ? 'border-emerald-300 bg-emerald-500 text-neutral-950 shadow-lg'
                  : 'border-sky-400/50 bg-[#0d1117]/86 text-sky-200'
              }`}
              aria-label="Zielen"
            >
              <Focus className="h-4 w-4 mb-0.5" />
              <span>Zielen</span>
            </button>
          )}
        </div>

        {/* Bottom Row: Primary Action Cluster */}
        <div className="flex items-center gap-2">
          {!inVehicle && !inVanInterior && !carryingNpc && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.punchPressed = true;
              }}
              className={`flex h-14 w-14 sm:h-15 sm:w-15 flex-col items-center justify-center rounded-2xl border text-[10px] font-bold shadow-lg transition-transform active:scale-95 ${
                isGunEquipped && !isAiming
                  ? 'border-rose-400/35 bg-[#12161f]/85 text-rose-200'
                  : 'border-rose-300/70 bg-rose-600 text-white'
              }`}
              aria-label={isGunEquipped ? 'Schießen' : 'Schlagen'}
            >
              {isGunEquipped ? (
                <Crosshair className="h-5 w-5 mb-0.5" />
              ) : (
                <Swords className="h-5 w-5 mb-0.5" />
              )}
              <span>{isGunEquipped ? 'Feuer' : 'Schlag'}</span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              inputRef.current.interactPressed = true;
            }}
            className={`flex h-14 min-w-14 sm:h-15 sm:min-w-15 px-3 flex-col items-center justify-center rounded-2xl border text-[10px] font-bold transition-transform active:scale-95 ${
              inVehicle
                ? 'border-amber-200 bg-amber-400 text-neutral-950 shadow-lg'
                : hasInteractable || carryingNpc
                  ? 'border-emerald-200 bg-emerald-500 text-neutral-950 shadow-lg'
                  : 'border-white/15 bg-[#0d1117]/75 text-neutral-400'
            }`}
            aria-label={inVehicle ? 'Aussteigen' : interactLabel || 'Aktion'}
          >
            {inVehicle ? (
              <Car className="h-5 w-5 mb-0.5" />
            ) : (
              <Hand className="h-5 w-5 mb-0.5" />
            )}
            <span className="whitespace-nowrap">
              {inVehicle ? 'Ausstieg' : carryingNpc && !hasInteractable ? 'Ablegen' : 'Aktion'}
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
              className="flex h-14 w-14 sm:h-15 sm:w-15 flex-col items-center justify-center rounded-2xl border border-rose-400/55 bg-[#0d1117]/88 text-[10px] font-semibold text-rose-200 active:scale-95 transition-transform"
              aria-label="Bremse"
            >
              <OctagonAlert className="h-5 w-5 mb-0.5" />
              <span>Bremse</span>
            </button>
          ) : !inVanInterior ? (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.jumpPressed = true;
              }}
              className="flex h-14 w-14 sm:h-15 sm:w-15 flex-col items-center justify-center rounded-2xl border border-white/22 bg-[#0d1117]/82 text-[10px] font-semibold text-neutral-100 active:scale-95 transition-transform"
              aria-label="Springen"
            >
              <ArrowUp className="h-5 w-5 mb-0.5" />
              <span>Sprung</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
