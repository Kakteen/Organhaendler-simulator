import { ShieldAlert, Skull, Star } from 'lucide-react';
import { EndScreenState } from '../types/game';
import { ORGAN_ARREST_FINE } from '../game/policeSystem';

interface EndScreenOverlayProps {
  state: EndScreenState;
  onRespawn: () => void;
  onReturnToMenu: () => void;
}

export function EndScreenOverlay({
  state,
  onRespawn,
  onReturnToMenu,
}: EndScreenOverlayProps) {
  const isArrested = state.kind === 'arrested';

  return (
    <div
      data-testid={isArrested ? 'arrested-screen' : 'dead-screen'}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-neutral-800/80 backdrop-blur-[2px] backdrop-grayscale p-4 sm:p-6 animate-ob-fade"
    >
      <div className="ob-panel-strong animate-ob-modal w-full max-w-md rounded-2xl border-white/20 p-6 sm:p-8 text-center space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-2xl border ${
              isArrested
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                : 'border-rose-500/50 bg-rose-500/15 text-rose-400'
            }`}
          >
            {isArrested ? (
              <ShieldAlert className="h-8 w-8" />
            ) : (
              <Skull className="h-8 w-8" />
            )}
          </div>

          <h1
            className={`font-display text-4xl sm:text-5xl font-bold tracking-widest uppercase ${
              isArrested ? 'text-amber-300' : 'text-rose-400'
            }`}
          >
            {isArrested ? 'Arrestet' : 'Gestorben'}
          </h1>

          {isArrested && (
            <div className="flex items-center justify-center gap-1 pt-0.5" aria-label={`${state.wantedLevel} Sterne`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`h-5 w-5 ${
                    n <= state.wantedLevel
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-neutral-600'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        <div className="ob-subcard rounded-xl p-4 text-left space-y-2.5 text-sm">
          {isArrested ? (
            <>
              <div className="flex items-center justify-between text-neutral-300">
                <span>Strafe ({state.wantedLevel} {state.wantedLevel === 1 ? 'Stern' : 'Sterne'})</span>
                <span className="font-mono-num font-bold text-amber-300">
                  -${state.baseFine.toLocaleString('de-DE')}
                </span>
              </div>
              <div className="flex items-center justify-between text-neutral-300">
                <span>Verlorene Organe</span>
                <span className="font-mono-num font-bold text-rose-400">
                  {state.lostOrgans} Stk.
                </span>
              </div>
              <div className="flex items-center justify-between text-neutral-300">
                <span>Organ-Strafe ({state.lostOrgans} × ${ORGAN_ARREST_FINE})</span>
                <span className="font-mono-num font-bold text-amber-300">
                  -${state.organFine.toLocaleString('de-DE')}
                </span>
              </div>
              <div className="h-px bg-white/10 my-1" />
              <div className="flex items-center justify-between text-white font-semibold">
                <span>Bezahlt gesamt</span>
                <span className="font-mono-num text-rose-300">
                  -${state.cashLost.toLocaleString('de-DE')}
                  {state.totalFine > state.cashLost && (
                    <span className="ml-1 text-xs font-normal text-neutral-400">
                      (von ${state.totalFine.toLocaleString('de-DE')})
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Verbleibendes Bargeld</span>
                <span className="font-mono-num text-emerald-400 font-semibold">
                  ${state.remainingCash.toLocaleString('de-DE')}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-neutral-300">
                <span>Verlorenes Bargeld</span>
                <span className="font-mono-num font-bold text-rose-400">
                  -${state.cashLost.toLocaleString('de-DE')} (Alles verloren)
                </span>
              </div>
              <div className="flex items-center justify-between text-neutral-300">
                <span>Verlorene Organe</span>
                <span className="font-mono-num font-bold text-rose-400">
                  {state.lostOrgans} Stk. (Alle verloren)
                </span>
              </div>
              <div className="h-px bg-white/10 my-1" />
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Verbleibendes Bargeld</span>
                <span className="font-mono-num text-neutral-300 font-semibold">$0</span>
              </div>
            </>
          )}
        </div>

        <p className="text-xs text-neutral-400">
          {isArrested
            ? 'Respawn direkt vor der Polizeistation (Van steht davor).'
            : 'Respawn direkt vor dem Krankenhaus (Van steht davor).'}
        </p>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-testid="end-screen-menu-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onReturnToMenu();
            }}
            className="flex-1 rounded-xl border border-white/20 bg-neutral-900 px-4 py-3 text-sm font-semibold text-neutral-200 hover:bg-neutral-800 hover:text-white transition-colors cursor-pointer"
          >
            Zurück ins Menü
          </button>
          <button
            type="button"
            data-testid="end-screen-respawn-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onRespawn();
            }}
            className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold text-neutral-950 shadow-lg transition-colors cursor-pointer ${
              isArrested
                ? 'bg-amber-500 hover:bg-amber-400'
                : 'bg-rose-500 text-white hover:bg-rose-400'
            }`}
          >
            Respawnen
          </button>
        </div>
      </div>
    </div>
  );
}
