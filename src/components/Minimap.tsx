import { Maximize2, X } from 'lucide-react';
import { PatrolState, TrafficCarState } from '../types/game';
import { SEWER_ENTRANCES } from '../game/worldData';

interface MapViewProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  vanX: number;
  vanZ: number;
  inVehicle: boolean;
  isUnderground: boolean;
  vanUnderground: boolean;
  patrols: PatrolState[];
  trafficCars: TrafficCarState[];
  large?: boolean;
}

function toMapX(wx: number, w: number): number {
  return ((wx + 152) / 304) * w;
}
function toMapY(wz: number, h: number): number {
  return ((wz + 138) / 276) * h;
}

function MapSvg({
  playerX,
  playerZ,
  playerYaw,
  vanX,
  vanZ,
  inVehicle,
  isUnderground,
  vanUnderground,
  patrols,
  trafficCars,
  large = false,
}: MapViewProps) {
  const W = large ? 640 : 148;
  const H = large ? 580 : 134;

  if (isUnderground) {
    const ux = (wx: number) => ((wx + 17) / 48) * W;
    const uy = (wz: number) => ((wz + 78) / 68) * H;
    const px = ux(playerX);
    const py = uy(playerZ);
    const deg = (-playerYaw * 180) / Math.PI + 180;

    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={`block rounded-lg bg-neutral-950 ${large ? 'w-full h-auto max-h-[68vh]' : 'w-[148px] h-[134px]'}`}
      >
        {/* Main Schwarzmarkt Hall */}
        <rect
          x={ux(-13)}
          y={uy(-74)}
          width={ux(13) - ux(-13)}
          height={uy(-50) - uy(-74)}
          fill="#14532d"
          fillOpacity={0.55}
          stroke="#4ade80"
          strokeWidth={large ? 2 : 1}
          rx={4}
        />
        {/* East Organ Cryo-Storage & Van Garage Bay */}
        <rect
          x={ux(13)}
          y={uy(-74)}
          width={ux(27) - ux(13)}
          height={uy(-50) - uy(-74)}
          fill="#0c4a6e"
          fillOpacity={0.5}
          stroke="#38bdf8"
          strokeWidth={large ? 2 : 1}
          rx={4}
        />
        <rect
          x={ux(-4.5)}
          y={uy(-50)}
          width={ux(4.5) - ux(-4.5)}
          height={uy(-14) - uy(-50)}
          fill="#1f2937"
          stroke="#6b7280"
          strokeWidth={large ? 2 : 1}
        />
        <rect
          x={ux(-1.3)}
          y={uy(-50)}
          width={ux(1.3) - ux(-1.3)}
          height={uy(-14) - uy(-50)}
          fill="#65a30d"
          fillOpacity={0.55}
        />
        <rect
          x={ux(-12)}
          y={uy(-37)}
          width={ux(-4.5) - ux(-12)}
          height={uy(-31) - uy(-37)}
          fill="#1f2937"
          stroke="#6b7280"
          strokeWidth={large ? 2 : 1}
        />
        <text
          x={ux(0)}
          y={uy(-57)}
          textAnchor="middle"
          fill="#bef264"
          fontSize={large ? 14 : 6.5}
          fontWeight="700"
        >
          SCHWARZMARKT-HALLE
        </text>
        {/* Two Dealer Stalls */}
        <circle
          cx={ux(-5.6)}
          cy={uy(-67.5)}
          r={large ? 6 : 2.2}
          fill="#4ade80"
          stroke="#052e16"
          strokeWidth={large ? 1.5 : 0.7}
        />
        <circle
          cx={ux(5.6)}
          cy={uy(-67.5)}
          r={large ? 6 : 2.2}
          fill="#fbbf24"
          stroke="#451a03"
          strokeWidth={large ? 1.5 : 0.7}
        />
        {large && (
          <>
            <text x={ux(-2.8)} y={uy(-16)} textAnchor="middle" fill="#fde047" fontSize="10.5" fontWeight="600">
              ↑ Marktplatz
            </text>
            <text x={ux(2.8)} y={uy(-16)} textAnchor="middle" fill="#67e8f9" fontSize="10.5" fontWeight="600">
              ↑ Hafen
            </text>
            <text x={ux(-6.5)} y={uy(-70.5)} textAnchor="middle" fill="#4ade80" fontSize="10.5" fontWeight="700">
              Dr. Kroll · Organ-Ankauf
            </text>
            <text x={ux(6.5)} y={uy(-70.5)} textAnchor="middle" fill="#fbbf24" fontSize="10.5" fontWeight="700">
              Viktor · Waffenhändler
            </text>
            <text x={ux(20)} y={uy(-70.5)} textAnchor="middle" fill="#7dd3fc" fontSize="10" fontWeight="700">
              Organ-Lager
            </text>
            <text x={ux(24.5)} y={uy(-56)} textAnchor="middle" fill="#4ade80" fontSize="10" fontWeight="700">
              Ausfahrt Hafen →
            </text>
          </>
        )}
        {vanUnderground && !inVehicle && (
          <g transform={`translate(${ux(vanX)}, ${uy(vanZ)})`}>
            <rect
              x={large ? -6 : -2.6}
              y={large ? -4 : -1.8}
              width={large ? 12 : 5.2}
              height={large ? 8 : 3.6}
              rx={1.5}
              fill="#18181b"
              stroke="#f59e0b"
              strokeWidth={large ? 1.8 : 1}
            />
          </g>
        )}
        <g transform={`translate(${px}, ${py}) rotate(${deg})`}>
          <polygon
            points={large ? '0,-10 7,7 0,3.5 -7,7' : '0,-5.5 4,4 0,2 -4,4'}
            fill={inVehicle ? '#f59e0b' : '#ef4444'}
            stroke="#ffffff"
            strokeWidth={large ? 1.8 : 1.1}
          />
        </g>
      </svg>
    );
  }

  const px = toMapX(playerX, W);
  const py = toMapY(playerZ, H);
  const deg = (-playerYaw * 180) / Math.PI + 180;
  const roadStroke = large ? 9 : 2.1;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`block rounded-lg bg-neutral-900 ${large ? 'w-full h-auto max-h-[68vh]' : 'w-[148px] h-[134px]'}`}
    >
      {/* Surface Districts */}
      <rect x={0} y={0} width={toMapX(-46, W)} height={toMapY(24, H)} fill="#701a4a" fillOpacity={0.34} />
      <rect
        x={toMapX(-46, W)}
        y={0}
        width={toMapX(46, W) - toMapX(-46, W)}
        height={toMapY(24, H)}
        fill="#78350f"
        fillOpacity={0.38}
      />
      <rect
        x={toMapX(46, W)}
        y={0}
        width={W - toMapX(46, W)}
        height={toMapY(24, H)}
        fill="#065f46"
        fillOpacity={0.34}
      />
      <rect
        x={0}
        y={toMapY(38, H)}
        width={toMapX(6, W)}
        height={H - toMapY(38, H)}
        fill="#7c2d12"
        fillOpacity={0.36}
      />
      <rect
        x={toMapX(6, W)}
        y={toMapY(38, H)}
        width={W - toMapX(6, W)}
        height={H - toMapY(38, H)}
        fill="#155e75"
        fillOpacity={0.4}
      />
      {/* West-Waldstück Corner Forest */}
      <rect
        x={0}
        y={toMapY(88, H)}
        width={toMapX(-98, W)}
        height={H - toMapY(88, H)}
        fill="#14532d"
        fillOpacity={0.72}
      />

      {/* Oak River (z = 24..38) */}
      <rect
        x={0}
        y={toMapY(24, H)}
        width={W}
        height={toMapY(38, H) - toMapY(24, H)}
        fill="#0891b2"
        fillOpacity={0.88}
      />

      {/* Forest Clearing Dirt Track */}
      <g stroke="#926b47" strokeWidth={large ? 6 : 1.5} strokeLinecap="round">
        <line x1={toMapX(-118, W)} y1={toMapY(114, H)} x2={toMapX(-96, W)} y2={toMapY(114, H)} />
        <line x1={toMapX(-96, W)} y1={toMapY(96, H)} x2={toMapX(-96, W)} y2={toMapY(114, H)} />
      </g>

      {/* Winding Road Network */}
      <g stroke="#52525b" strokeWidth={roadStroke} strokeLinecap="round">
        <line x1={toMapX(-132, W)} y1={toMapY(12, H)} x2={toMapX(132, W)} y2={toMapY(12, H)} />
        <line x1={toMapX(-132, W)} y1={toMapY(-34, H)} x2={toMapX(132, W)} y2={toMapY(-34, H)} />
        <line x1={toMapX(-114, W)} y1={toMapY(-88, H)} x2={toMapX(120, W)} y2={toMapY(-88, H)} />
        <line x1={toMapX(-36, W)} y1={toMapY(-62, H)} x2={toMapX(38, W)} y2={toMapY(-62, H)} />
        <line x1={toMapX(-116, W)} y1={toMapY(-62, H)} x2={toMapX(-76, W)} y2={toMapY(-62, H)} />
        <line x1={toMapX(78, W)} y1={toMapY(-60, H)} x2={toMapX(122, W)} y2={toMapY(-60, H)} />
        <line x1={toMapX(78, W)} y1={toMapY(-10, H)} x2={toMapX(122, W)} y2={toMapY(-10, H)} />

        <line x1={toMapX(0, W)} y1={toMapY(-88, H)} x2={toMapX(0, W)} y2={toMapY(16, H)} />
        <line x1={toMapX(-76, W)} y1={toMapY(-88, H)} x2={toMapX(-76, W)} y2={toMapY(16, H)} />
        <line x1={toMapX(78, W)} y1={toMapY(-88, H)} x2={toMapX(78, W)} y2={toMapY(16, H)} />
        <line x1={toMapX(-36, W)} y1={toMapY(-62, H)} x2={toMapX(-36, W)} y2={toMapY(12, H)} />
        <line x1={toMapX(36, W)} y1={toMapY(-34, H)} x2={toMapX(36, W)} y2={toMapY(12, H)} />
        <line x1={toMapX(-38, W)} y1={toMapY(-88, H)} x2={toMapX(-38, W)} y2={toMapY(-34, H)} />
        <line x1={toMapX(38, W)} y1={toMapY(-88, H)} x2={toMapX(38, W)} y2={toMapY(-34, H)} />
        <line x1={toMapX(-116, W)} y1={toMapY(-88, H)} x2={toMapX(-116, W)} y2={toMapY(-34, H)} />
        <line x1={toMapX(-110, W)} y1={toMapY(-34, H)} x2={toMapX(-110, W)} y2={toMapY(12, H)} />
        <line x1={toMapX(122, W)} y1={toMapY(-88, H)} x2={toMapX(122, W)} y2={toMapY(-10, H)} />

        <line x1={toMapX(-100, W)} y1={toMapY(48, H)} x2={toMapX(132, W)} y2={toMapY(48, H)} />
        <line x1={toMapX(-96, W)} y1={toMapY(96, H)} x2={toMapX(122, W)} y2={toMapY(96, H)} />
        <line x1={toMapX(-76, W)} y1={toMapY(74, H)} x2={toMapX(-42, W)} y2={toMapY(74, H)} />

        <line x1={toMapX(0, W)} y1={toMapY(46, H)} x2={toMapX(0, W)} y2={toMapY(118, H)} />
        <line x1={toMapX(-76, W)} y1={toMapY(46, H)} x2={toMapX(-76, W)} y2={toMapY(96, H)} />
        <line x1={toMapX(78, W)} y1={toMapY(46, H)} x2={toMapX(78, W)} y2={toMapY(118, H)} />
        <line x1={toMapX(-42, W)} y1={toMapY(48, H)} x2={toMapX(-42, W)} y2={toMapY(118, H)} />
        <line x1={toMapX(42, W)} y1={toMapY(48, H)} x2={toMapX(42, W)} y2={toMapY(96, H)} />
        <line x1={toMapX(122, W)} y1={toMapY(48, H)} x2={toMapX(122, W)} y2={toMapY(112, H)} />
        <line x1={toMapX(-96, W)} y1={toMapY(48, H)} x2={toMapX(-96, W)} y2={toMapY(96, H)} />
        {/* Driveway to Harbor Schwarzmarkt-Lager */}
        <line x1={toMapX(78, W)} y1={toMapY(72, H)} x2={toMapX(96, W)} y2={toMapY(72, H)} />
      </g>

      {/* 3 Bridges across Oak River */}
      {[
        { x: 0, halfW: 6.2, color: '#d4d4d8' },
        { x: -76, halfW: 4.6, color: '#b45309' },
        { x: 78, halfW: 4.6, color: '#b45309' },
      ].map((b) => (
        <rect
          key={b.x}
          x={toMapX(b.x - b.halfW, W)}
          y={toMapY(16, H)}
          width={toMapX(b.x + b.halfW, W) - toMapX(b.x - b.halfW, W)}
          height={toMapY(46, H) - toMapY(16, H)}
          fill={b.color}
        />
      ))}

      {/* District Labels */}
      <text x={toMapX(-96, W)} y={toMapY(-116, H)} textAnchor="middle" fill="#f9a8d4" fontSize={large ? 13 : 5.8} fontWeight="700">
        PINEHURST
      </text>
      <text x={toMapX(0, W)} y={toMapY(-116, H)} textAnchor="middle" fill="#fcd34d" fontSize={large ? 13 : 5.8} fontWeight="700">
        MARKTPLATZ
      </text>
      <text x={toMapX(96, W)} y={toMapY(-116, H)} textAnchor="middle" fill="#6ee7b7" fontSize={large ? 13 : 5.8} fontWeight="700">
        MAPLE HEIGHTS
      </text>
      <text x={toMapX(-52, W)} y={toMapY(126, H)} textAnchor="middle" fill="#fdba74" fontSize={large ? 13 : 5.8} fontWeight="700">
        RUSTMILL
      </text>
      <text x={toMapX(78, W)} y={toMapY(126, H)} textAnchor="middle" fill="#67e8f9" fontSize={large ? 13 : 5.8} fontWeight="700">
        HAFENVIERTEL
      </text>
      <text x={toMapX(-124, W)} y={toMapY(129, H)} textAnchor="middle" fill="#86efac" fontSize={large ? 12 : 5.5} fontWeight="700">
        WALDSTÜCK
      </text>

      {large && (
        <text x={toMapX(39, W)} y={toMapY(33, H)} textAnchor="middle" fill="#cffafe" fontSize="11" fontWeight="600">
          OAK RIVER
        </text>
      )}

      {/* Oakbridge Polizei-Station */}
      <g transform={`translate(${toMapX(0, W)}, ${toMapY(-110, H)})`}>
        <rect
          x={large ? -13 : -4.5}
          y={large ? -7 : -2.5}
          width={large ? 26 : 9}
          height={large ? 14 : 5}
          rx={2}
          fill="#1d4ed8"
          stroke="#e2e8f0"
          strokeWidth={large ? 1.5 : 0.7}
        />
        <text
          y={large ? 3.5 : 1.6}
          textAnchor="middle"
          fill="#ffffff"
          fontSize={large ? 9 : 4}
          fontWeight="800"
        >
          {large ? 'POLIZEI' : 'P'}
        </text>
      </g>

      {/* Harbor Schwarzmarkt-Lager (Van Garage Entrance) */}
      <g transform={`translate(${toMapX(104, W)}, ${toMapY(72, H)})`}>
        <rect
          x={large ? -14 : -4.6}
          y={large ? -10 : -3.4}
          width={large ? 28 : 9.2}
          height={large ? 20 : 6.8}
          rx={2}
          fill="#052e16"
          stroke="#22c55e"
          strokeWidth={large ? 1.8 : 0.8}
        />
        <text
          y={large ? 3.5 : 1.6}
          textAnchor="middle"
          fill="#bef264"
          fontSize={large ? 8.5 : 4}
          fontWeight="800"
        >
          {large ? 'LAGER' : 'S'}
        </text>
        {large && (
          <text y={-14} textAnchor="middle" fill="#4ade80" fontSize="9.5" fontWeight="700">
            Schwarzmarkt-Lager (Van)
          </text>
        )}
      </g>

      {/* Sewer Entrances */}
      {SEWER_ENTRANCES.map((se) => (
        <g key={se.id} transform={`translate(${toMapX(se.x, W)}, ${toMapY(se.z, H)})`}>
          <circle r={large ? 6 : 2.5} fill="#84cc16" stroke="#09090b" strokeWidth={large ? 1.5 : 0.7} />
          {large && (
            <text y={-9} textAnchor="middle" fill="#bef264" fontSize="10" fontWeight="600">
              Kanal-Einstieg
            </text>
          )}
        </g>
      ))}

      {/* Moving Traffic Cars */}
      {trafficCars.map((car) => (
        <rect
          key={car.id}
          x={toMapX(car.x, W) - (large ? 4 : 1.4)}
          y={toMapY(car.z, H) - (large ? 2.5 : 1)}
          width={large ? 8 : 2.8}
          height={large ? 5 : 2}
          rx={1}
          fill={car.color}
          stroke="#09090b"
          strokeWidth={large ? 0.9 : 0.35}
        />
      ))}

      {/* Foot Patrols */}
      {patrols.map((p) => (
        <circle
          key={p.id}
          cx={toMapX(p.x, W)}
          cy={toMapY(p.z, H)}
          r={large ? 4.5 : 2}
          fill="#60a5fa"
          stroke="#09090b"
          strokeWidth={large ? 1.3 : 0.7}
        />
      ))}

      {/* Player's Black Van Marker (when parked on surface) */}
      {!inVehicle && !vanUnderground && (
        <g transform={`translate(${toMapX(vanX, W)}, ${toMapY(vanZ, H)})`}>
          <rect
            x={large ? -6 : -2.6}
            y={large ? -4 : -1.8}
            width={large ? 12 : 5.2}
            height={large ? 8 : 3.6}
            rx={1.5}
            fill="#18181b"
            stroke="#f59e0b"
            strokeWidth={large ? 1.8 : 1}
          />
          {large && (
            <text y={-8} textAnchor="middle" fill="#fbbf24" fontSize="10" fontWeight="700">
              Dein Van
            </text>
          )}
        </g>
      )}

      {/* Agent 47 Player Arrow */}
      <g transform={`translate(${px}, ${py}) rotate(${deg})`}>
        <polygon
          points={large ? '0,-10 7,7 0,3.5 -7,7' : '0,-5.5 4,4 0,2 -4,4'}
          fill={inVehicle ? '#f59e0b' : '#ef4444'}
          stroke="#ffffff"
          strokeWidth={large ? 1.8 : 1.1}
        />
      </g>
    </svg>
  );
}

interface MinimapProps extends MapViewProps {
  onOpenLargeMap: () => void;
}

export function Minimap({ onOpenLargeMap, ...props }: MinimapProps) {
  return (
    <button
      type="button"
      onClick={onOpenLargeMap}
      className="group relative overflow-hidden rounded-xl border border-neutral-700/80 bg-neutral-950/92 p-1.5 shadow-lg transition-colors hover:border-amber-400/70"
      title="Karte vergrößern"
    >
      <MapSvg {...props} large={false} />
      <span className="absolute right-2.5 bottom-2.5 flex h-5 w-5 items-center justify-center rounded bg-neutral-950/85 text-neutral-300 group-hover:text-amber-300">
        <Maximize2 className="h-3 w-3" />
      </span>
    </button>
  );
}

interface LargeMapModalProps extends MapViewProps {
  onClose: () => void;
}

export function LargeMapModal({ onClose, ...props }: LargeMapModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-neutral-700 bg-neutral-900 p-4 sm:p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3 mb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {props.isUnderground ? 'Kanalisation & Schwarzmarkt-Lager' : 'Stadtkarte: Oakbridge'}
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {props.isUnderground
                ? 'Organ-Ankauf, Waffenhändler, Organ-Kühllager & Hafen-Ausfahrt'
                : '6 Bereiche, 3 Brücken, Schwarzmarkt-Lager am Hafen & dein Van'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:text-white"
            aria-label="Karte schließen"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <MapSvg {...props} large />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-300">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-full bg-red-500 border border-white" />
              Agent 47
            </span>
            {props.isUnderground ? (
              <>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-3 w-3 rounded-full bg-green-400 border border-green-950" />
                  Organ-Ankauf
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-3 w-3 rounded-full bg-amber-400 border border-amber-950" />
                  Waffenhändler
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-sky-400 border border-sky-950" />
                  Organ-Lager
                </span>
              </>
            ) : (
              <>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-blue-700 border border-slate-200" />
                  Polizeistation
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-emerald-950 border border-green-500" />
                  Schwarzmarkt-Lager
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-neutral-900 border border-amber-400" />
                  Schwarzer Van
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-3 w-3 rounded-full bg-lime-500 border border-black" />
                  Kanal-Einstieg
                </span>
              </>
            )}
          </div>
          <span className="text-neutral-500">Esc zum Schließen</span>
        </div>
      </div>
    </div>
  );
}
