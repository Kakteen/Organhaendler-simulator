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

const RIVER_POINTS: [number, number][] = [
  [22, -154],
  [48, -132],
  [61, -104],
  [63, -64],
  [63, -28],
  [63, 4],
  [63, 24],
  [62, 46],
  [48, 55],
  [16, 55],
  [-6, 55],
  [-34, 55],
  [-56, 55],
  [-78, 60],
  [-92, 76],
  [-93, 98],
  [-80, 116],
  [-60, 122],
  [-42, 123],
  [-8, 124],
  [32, 122],
  [76, 115],
  [114, 102],
  [136, 78],
  [144, 34],
  [146, -18],
  [142, -74],
];

function buildSmoothRiverPath(w: number, h: number): string {
  const pts = RIVER_POINTS.map(([x, z]) => [toMapX(x, w), toMapY(z, h)] as const);
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const xc = (pts[i][0] + pts[i + 1][0]) / 2;
    const yc = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}, ${xc.toFixed(1)} ${yc.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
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
              ↑ Stadtmitte
            </text>
            <text x={ux(2.8)} y={uy(-16)} textAnchor="middle" fill="#67e8f9" fontSize="10.5" fontWeight="600">
              ↑ Osthafen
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
  const roadStroke = large ? 7.5 : 1.8;
  const riverPath = buildSmoothRiverPath(W, H);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`block rounded-lg bg-[#273822] ${large ? 'w-full h-auto max-h-[68vh]' : 'w-[148px] h-[134px]'}`}
    >
      {/* Forest / Terrain Zones */}
      <rect x={0} y={0} width={toMapX(-100, W)} height={H} fill="#1b3a1a" fillOpacity={0.55} />
      <rect x={0} y={0} width={W} height={toMapY(-118, H)} fill="#1b3a1a" fillOpacity={0.45} />
      <rect
        x={toMapX(68, W)}
        y={toMapY(-46, H)}
        width={toMapX(134, W) - toMapX(68, W)}
        height={toMapY(92, H) - toMapY(-46, H)}
        fill="#334155"
        fillOpacity={0.35}
        rx={4}
      />

      {/* Curved Oak River */}
      <path
        d={riverPath}
        fill="none"
        stroke="#0e7490"
        strokeWidth={large ? 26 : 6.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={riverPath}
        fill="none"
        stroke="#06b6d4"
        strokeOpacity={0.78}
        strokeWidth={large ? 20 : 4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* East Harbor Water Bay (blends smoothly with river mouth) */}
      <rect
        x={toMapX(134, W)}
        y={0}
        width={W - toMapX(134, W)}
        height={H}
        fill="#0891b2"
        fillOpacity={0.9}
      />

      {/* West Forest Dirt Track */}
      <g stroke="#926b47" strokeWidth={large ? 5.5 : 1.4} strokeLinecap="round">
        <line x1={toMapX(-144, W)} y1={toMapY(76, H)} x2={toMapX(-122, W)} y2={toMapY(72, H)} />
        <line x1={toMapX(-122, W)} y1={toMapY(72, H)} x2={toMapX(-120, W)} y2={toMapY(42, H)} />
        <line x1={toMapX(-120, W)} y1={toMapY(42, H)} x2={toMapX(-104, W)} y2={toMapY(24, H)} />
      </g>

      {/* Road Network */}
      <g stroke="#52525b" strokeWidth={roadStroke} strokeLinecap="round">
        {/* Main Town E-W */}
        <line x1={toMapX(-88, W)} y1={toMapY(-96, H)} x2={toMapX(46, W)} y2={toMapY(-96, H)} />
        <line x1={toMapX(-102, W)} y1={toMapY(-62, H)} x2={toMapX(46, W)} y2={toMapY(-62, H)} />
        <line x1={toMapX(-102, W)} y1={toMapY(-28, H)} x2={toMapX(48, W)} y2={toMapY(-28, H)} />
        <line x1={toMapX(-102, W)} y1={toMapY(-2, H)} x2={toMapX(46, W)} y2={toMapY(-2, H)} />
        <line x1={toMapX(-102, W)} y1={toMapY(24, H)} x2={toMapX(48, W)} y2={toMapY(24, H)} />
        <line x1={toMapX(-56, W)} y1={toMapY(40, H)} x2={toMapX(46, W)} y2={toMapY(40, H)} />

        {/* Main Town N-S + NW/SW Perimeter Curves */}
        <line x1={toMapX(-102, W)} y1={toMapY(-82, H)} x2={toMapX(-102, W)} y2={toMapY(24, H)} />
        <line x1={toMapX(-102, W)} y1={toMapY(-82, H)} x2={toMapX(-88, W)} y2={toMapY(-96, H)} />
        <line x1={toMapX(-102, W)} y1={toMapY(24, H)} x2={toMapX(-86, W)} y2={toMapY(38, H)} />
        <line x1={toMapX(-86, W)} y1={toMapY(38, H)} x2={toMapX(-56, W)} y2={toMapY(40, H)} />
        <line x1={toMapX(-56, W)} y1={toMapY(-96, H)} x2={toMapX(-56, W)} y2={toMapY(42, H)} />
        <line x1={toMapX(-26, W)} y1={toMapY(-96, H)} x2={toMapX(-26, W)} y2={toMapY(40, H)} />
        <line x1={toMapX(2.5, W)} y1={toMapY(-96, H)} x2={toMapX(2.5, W)} y2={toMapY(42, H)} />
        <line x1={toMapX(32, W)} y1={toMapY(-96, H)} x2={toMapX(32, W)} y2={toMapY(40, H)} />
        <line x1={toMapX(46, W)} y1={toMapY(-96, H)} x2={toMapX(46, W)} y2={toMapY(40, H)} />

        {/* Southern Peninsula */}
        <line x1={toMapX(-56, W)} y1={toMapY(68, H)} x2={toMapX(-56, W)} y2={toMapY(96, H)} />
        <line x1={toMapX(-56, W)} y1={toMapY(68, H)} x2={toMapX(-72, W)} y2={toMapY(80, H)} />
        <line x1={toMapX(-72, W)} y1={toMapY(80, H)} x2={toMapX(-70, W)} y2={toMapY(94, H)} />
        <line x1={toMapX(-70, W)} y1={toMapY(94, H)} x2={toMapX(-56, W)} y2={toMapY(96, H)} />
        <line x1={toMapX(-56, W)} y1={toMapY(72, H)} x2={toMapX(34, W)} y2={toMapY(72, H)} />
        <line x1={toMapX(-56, W)} y1={toMapY(96, H)} x2={toMapX(34, W)} y2={toMapY(96, H)} />
        <line x1={toMapX(34, W)} y1={toMapY(72, H)} x2={toMapX(34, W)} y2={toMapY(96, H)} />
        <line x1={toMapX(-42, W)} y1={toMapY(96, H)} x2={toMapX(-42, W)} y2={toMapY(110, H)} />
        <line x1={toMapX(-42, W)} y1={toMapY(136, H)} x2={toMapX(-42, W)} y2={toMapY(152, H)} />

        {/* East Harbor Roads */}
        <line x1={toMapX(84, W)} y1={toMapY(-46, H)} x2={toMapX(84, W)} y2={toMapY(84, H)} />
        <line x1={toMapX(120, W)} y1={toMapY(-46, H)} x2={toMapX(120, W)} y2={toMapY(84, H)} />
        <line x1={toMapX(84, W)} y1={toMapY(-46, H)} x2={toMapX(120, W)} y2={toMapY(-46, H)} />
        <line x1={toMapX(78, W)} y1={toMapY(-28, H)} x2={toMapX(120, W)} y2={toMapY(-28, H)} />
        <line x1={toMapX(84, W)} y1={toMapY(-2, H)} x2={toMapX(120, W)} y2={toMapY(-2, H)} />
        <line x1={toMapX(78, W)} y1={toMapY(24, H)} x2={toMapX(124, W)} y2={toMapY(24, H)} />
        <line x1={toMapX(84, W)} y1={toMapY(82, H)} x2={toMapX(120, W)} y2={toMapY(82, H)} />
        <line x1={toMapX(84, W)} y1={toMapY(54, H)} x2={toMapX(99, W)} y2={toMapY(54, H)} />
      </g>

      {/* Roundabouts */}
      {[
        [-56, 24],
        [84, 82],
      ].map(([rx, rz], i) => (
        <circle
          key={i}
          cx={toMapX(rx, W)}
          cy={toMapY(rz, H)}
          r={large ? 9 : 2.3}
          fill="#52525b"
          stroke="#22c55e"
          strokeWidth={large ? 2 : 0.6}
        />
      ))}

      {/* 5 Bridges */}
      {[
        { x: 48, z: -33, w: 30, d: 10, color: '#d4d4d8' },
        { x: 48, z: 19, w: 30, d: 10, color: '#d4d4d8' },
        { x: -61.5, z: 42, w: 11, d: 26, color: '#d4d4d8' },
        { x: -1.9, z: 42, w: 8.8, d: 26, color: '#a16207' },
        { x: -46.6, z: 110, w: 9.2, d: 26, color: '#a16207' },
      ].map((b, idx) => (
        <rect
          key={idx}
          x={toMapX(b.x, W)}
          y={toMapY(b.z, H)}
          width={toMapX(b.x + b.w, W) - toMapX(b.x, W)}
          height={toMapY(b.z + b.d, H) - toMapY(b.z, H)}
          fill={b.color}
          rx={1}
        />
      ))}

      {/* East Pier */}
      <rect
        x={toMapX(122, W)}
        y={toMapY(8, H)}
        width={toMapX(138, W) - toMapX(122, W)}
        height={toMapY(36, H) - toMapY(8, H)}
        fill="#92400e"
        fillOpacity={0.85}
      />

      {/* Landmarks */}
      {/* Motel (North) */}
      <g transform={`translate(${toMapX(12, W)}, ${toMapY(-112, H)})`}>
        <rect
          x={large ? -18 : -5.5}
          y={large ? -7 : -2.3}
          width={large ? 36 : 11}
          height={large ? 14 : 4.6}
          rx={2}
          fill="#9d174d"
          stroke="#f9a8d4"
          strokeWidth={large ? 1.5 : 0.7}
        />
        <text y={large ? 3.5 : 1.5} textAnchor="middle" fill="#fdf2f8" fontSize={large ? 8.5 : 3.8} fontWeight="800">
          MOTEL
        </text>
      </g>

      {/* Water Tower (NW) */}
      <g transform={`translate(${toMapX(-70, W)}, ${toMapY(-110, H)})`}>
        <circle r={large ? 7 : 2.2} fill="#64748b" stroke="#e2e8f0" strokeWidth={large ? 1.4 : 0.6} />
        {large && (
          <text y={-10} textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontWeight="700">
            Wasserturm
          </text>
        )}
      </g>

      {/* Polizei (Center) */}
      <g transform={`translate(${toMapX(-10, W)}, ${toMapY(-14, H)})`}>
        <rect
          x={large ? -18 : -4.4}
          y={large ? -7 : -2.4}
          width={large ? 36 : 8.8}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#1d4ed8"
          stroke="#e2e8f0"
          strokeWidth={large ? 1.5 : 0.7}
        />
        <text y={large ? 3 : 1.5} textAnchor="middle" fill="#ffffff" fontSize={large ? 8 : 3.8} fontWeight="800">
          {large ? 'POLIZEI' : 'P'}
        </text>
      </g>

      {/* Rathaus (Center) */}
      <g transform={`translate(${toMapX(15, W)}, ${toMapY(-14, H)})`}>
        <rect
          x={large ? -19 : -4.6}
          y={large ? -7 : -2.4}
          width={large ? 38 : 9.2}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#0f766e"
          stroke="#fef3c7"
          strokeWidth={large ? 1.5 : 0.7}
        />
        <text y={large ? 3 : 1.5} textAnchor="middle" fill="#fef9c3" fontSize={large ? 7.6 : 3.8} fontWeight="800">
          {large ? 'RATHAUS' : 'R'}
        </text>
      </g>

      {/* Klinik (West) */}
      <g transform={`translate(${toMapX(-82, W)}, ${toMapY(-16, H)})`}>
        <rect
          x={large ? -9 : -3}
          y={large ? -9 : -3}
          width={large ? 18 : 6}
          height={large ? 18 : 6}
          rx={2}
          fill="#f8fafc"
          stroke="#dc2626"
          strokeWidth={large ? 1.5 : 0.7}
        />
        <text y={large ? 4 : 1.7} textAnchor="middle" fill="#dc2626" fontSize={large ? 12 : 4.6} fontWeight="900">
          +
        </text>
      </g>

      {/* Two Enlarged Tankstellen (West & South Peninsula) */}
      {[
        { x: -76, z: 10.5, label: 'West-Tanke' },
        { x: -24, z: 84, label: 'Süd-Tanke' },
      ].map((t, i) => (
        <g key={i} transform={`translate(${toMapX(t.x, W)}, ${toMapY(t.z, H)})`}>
          <rect
            x={large ? -11 : -3.4}
            y={large ? -9 : -3.0}
            width={large ? 22 : 6.8}
            height={large ? 18 : 6.0}
            rx={2}
            fill="#b91c1c"
            stroke="#fecaca"
            strokeWidth={large ? 1.5 : 0.7}
          />
          <text y={large ? 3.5 : 1.5} textAnchor="middle" fill="#ffffff" fontSize={large ? 9.5 : 4} fontWeight="800">
            T
          </text>
          {large && (
            <text y={-12} textAnchor="middle" fill="#fca5a5" fontSize="8.5" fontWeight="700">
              {t.label}
            </text>
          )}
        </g>
      ))}

      {/* Two Cafés (Center & South Peninsula) */}
      {[
        { x: -10, z: 11, label: 'Café' },
        { x: 14, z: 84, label: 'Café' },
      ].map((c, i) => (
        <g key={i} transform={`translate(${toMapX(c.x, W)}, ${toMapY(c.z, H)})`}>
          <rect
            x={large ? -10 : -3}
            y={large ? -7 : -2.4}
            width={large ? 20 : 6}
            height={large ? 14 : 4.8}
            rx={2}
            fill="#92400e"
            stroke="#fde68a"
            strokeWidth={large ? 1.4 : 0.6}
          />
          <text y={large ? 3.5 : 1.5} textAnchor="middle" fill="#fef3c7" fontSize={large ? 8 : 3.6} fontWeight="800">
            {large ? 'CAFÉ' : 'C'}
          </text>
        </g>
      ))}

      {/* Boutique (Center) */}
      <g transform={`translate(${toMapX(15, W)}, ${toMapY(11, H)})`}>
        <rect
          x={large ? -10 : -3}
          y={large ? -7 : -2.4}
          width={large ? 20 : 6}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#831843"
          stroke="#f9a8d4"
          strokeWidth={large ? 1.3 : 0.6}
        />
        <text y={large ? 3.5 : 1.5} textAnchor="middle" fill="#fdf2f8" fontSize={large ? 7.5 : 3.5} fontWeight="800">
          {large ? 'SHOP' : 'B'}
        </text>
      </g>

      {/* Werkstatt Ost & Fisch Laden */}
      <g transform={`translate(${toMapX(100, W)}, ${toMapY(-36, H)})`}>
        <rect
          x={large ? -21 : -4.4}
          y={large ? -7 : -2.4}
          width={large ? 42 : 8.8}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#27272a"
          stroke="#f97316"
          strokeWidth={large ? 1.4 : 0.6}
        />
        <text y={large ? 2.8 : 1.5} textAnchor="middle" fill="#fdba74" fontSize={large ? 7 : 3.6} fontWeight="800">
          {large ? 'WERKSTATT' : 'W'}
        </text>
      </g>

      <g transform={`translate(${toMapX(102, W)}, ${toMapY(14, H)})`}>
        <rect
          x={large ? -16 : -4.4}
          y={large ? -7 : -2.4}
          width={large ? 32 : 8.8}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#0c4a6e"
          stroke="#38bdf8"
          strokeWidth={large ? 1.4 : 0.6}
        />
        <text y={large ? 3 : 1.5} textAnchor="middle" fill="#e0f2fe" fontSize={large ? 8 : 3.6} fontWeight="800">
          {large ? 'FISCH' : 'F'}
        </text>
      </g>

      {/* Harbor Open Elevator Container */}
      <g transform={`translate(${toMapX(104, W)}, ${toMapY(54, H)})`}>
        <rect
          x={large ? -14 : -4.4}
          y={large ? -7 : -2.4}
          width={large ? 28 : 8.8}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#334139"
          stroke="#eab308"
          strokeWidth={large ? 1.6 : 0.7}
        />
        <text y={large ? 3.2 : 1.5} textAnchor="middle" fill="#fef08a" fontSize={large ? 7.4 : 3.6} fontWeight="800">
          {large ? 'CONTAINER' : 'C'}
        </text>
        {large && (
          <text y={-12} textAnchor="middle" fill="#fde047" fontSize="8" fontWeight="700">
            Offener Container (Aufzug)
          </text>
        )}
      </g>

      {large && (
        <text x={toMapX(16, W)} y={toMapY(57, H)} textAnchor="middle" fill="#cffafe" fontSize="9.5" fontWeight="700">
          OAK RIVER
        </text>
      )}

      {/* Sewer Entrances */}
      {SEWER_ENTRANCES.map((se) => (
        <g key={se.id} transform={`translate(${toMapX(se.x, W)}, ${toMapY(se.z, H)})`}>
          <circle r={large ? 5 : 2.1} fill="#84cc16" stroke="#09090b" strokeWidth={large ? 1.4 : 0.6} />
        </g>
      ))}

      {/* Moving Traffic Cars */}
      {trafficCars.map((car) => (
        <rect
          key={car.id}
          x={toMapX(car.x, W) - (large ? 3.8 : 1.3)}
          y={toMapY(car.z, H) - (large ? 2.4 : 0.9)}
          width={large ? 7.6 : 2.6}
          height={large ? 4.8 : 1.8}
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
          r={large ? 4.2 : 1.8}
          fill="#60a5fa"
          stroke="#09090b"
          strokeWidth={large ? 1.2 : 0.6}
        />
      ))}

      {/* Player's Black Van Marker */}
      {!inVehicle && !vanUnderground && (
        <g transform={`translate(${toMapX(vanX, W)}, ${toMapY(vanZ, H)})`}>
          <rect
            x={large ? -6.5 : -2.8}
            y={large ? -4.2 : -1.8}
            width={large ? 13 : 5.6}
            height={large ? 8.4 : 3.6}
            rx={1.5}
            fill="#18181b"
            stroke="#f59e0b"
            strokeWidth={large ? 1.8 : 1}
          />
          {large && (
            <text y={-8} textAnchor="middle" fill="#fbbf24" fontSize="9.5" fontWeight="700">
              Schwarzer Van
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
                : 'Fluss mit 5 Brücken, Motel im Norden, Polizei & Rathaus in der Mitte, Fisch Laden im Osten'}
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
          <div className="flex flex-wrap items-center gap-3.5">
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
                  Polizei / Rathaus
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-red-700 border border-red-200" />
                  Tankstelle
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-sky-900 border border-sky-400" />
                  Fisch Laden
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-emerald-950 border border-yellow-400" />
                  Container-Aufzug
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-neutral-900 border border-amber-400" />
                  Schwarzer Van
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
