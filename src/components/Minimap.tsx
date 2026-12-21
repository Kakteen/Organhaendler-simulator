import { useMemo, useState } from 'react';
import {
  Compass,
  MapPin,
  Maximize2,
  Navigation,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { PatrolState, TrafficCarState } from '../types/game';
import { SEWER_ENTRANCES } from '../game/worldData';
import {
  OAKBRIDGE_BRIDGES,
  OAKBRIDGE_ROADS,
  OAKBRIDGE_ROUNDABOUTS,
  RIVER_PATH_POINTS,
} from '../game/worldLayout';
import {
  filterMapPois,
  formatDistanceMeters,
  getCompassLabelFromDelta,
  getDistanceMeters,
  getMapCoord,
  type MapPoi,
  type MapWaypoint,
  mapSvgClickToWorld,
  POI_CATEGORY_LABELS,
  type PoiCategory,
} from '../game/uiHelpers';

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
  waypoint?: MapWaypoint | null;
  large?: boolean;
  onMapClickWorld?: (x: number, z: number) => void;
}

function buildSmoothRiverPath(w: number, h: number): string {
  const pts = RIVER_PATH_POINTS.map(([x, z]) => {
    const c = getMapCoord(x, z, w, h);
    return [c.x, c.y] as const;
  });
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
  waypoint = null,
  large = false,
  onMapClickWorld,
}: MapViewProps) {
  const W = large ? 640 : 156;
  const H = large ? 580 : 140;

  const toMapX = (wx: number) => getMapCoord(wx, 0, W, H).x;
  const toMapY = (wz: number) => getMapCoord(0, wz, W, H).y;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!large || !onMapClickWorld) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    const world = mapSvgClickToWorld(normX, normY, isUnderground);
    onMapClickWorld(world.x, world.z);
  };

  if (isUnderground) {
    const ux = (wx: number) => ((wx + 17) / 48) * W;
    const uy = (wz: number) => ((wz + 78) / 68) * H;
    const px = ux(playerX);
    const py = uy(playerZ);
    const deg = (-playerYaw * 180) / Math.PI + 180;

    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        onClick={handleSvgClick}
        className={`block rounded-lg bg-[#0d1117] ${
          large ? 'w-full h-auto max-h-[64vh] cursor-crosshair' : 'w-[156px] h-[140px]'
        }`}
      >
        <defs>
          <pattern id="ug-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(148,163,184,0.06)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#ug-grid)" />

        {/* Main Schwarzmarkt Hall */}
        <rect
          x={ux(-13)}
          y={uy(-74)}
          width={ux(13) - ux(-13)}
          height={uy(-50) - uy(-74)}
          fill="#14532d"
          fillOpacity={0.5}
          stroke="#4ade80"
          strokeWidth={large ? 2 : 1}
          rx={6}
        />
        {/* East Organ Cryo-Storage & Van Garage Bay */}
        <rect
          x={ux(13)}
          y={uy(-74)}
          width={ux(27) - ux(13)}
          height={uy(-50) - uy(-74)}
          fill="#0c4a6e"
          fillOpacity={0.48}
          stroke="#38bdf8"
          strokeWidth={large ? 2 : 1}
          rx={6}
        />
        <rect
          x={ux(-4.5)}
          y={uy(-50)}
          width={ux(4.5) - ux(-4.5)}
          height={uy(-14) - uy(-50)}
          fill="#1e293b"
          stroke="#64748b"
          strokeWidth={large ? 1.5 : 0.8}
        />
        <rect
          x={ux(-1.3)}
          y={uy(-50)}
          width={ux(1.3) - ux(-1.3)}
          height={uy(-14) - uy(-50)}
          fill="#65a30d"
          fillOpacity={0.48}
        />
        <rect
          x={ux(-12)}
          y={uy(-37)}
          width={ux(-4.5) - ux(-12)}
          height={uy(-31) - uy(-37)}
          fill="#1e293b"
          stroke="#64748b"
          strokeWidth={large ? 1.5 : 0.8}
        />
        <text
          x={ux(0)}
          y={uy(-57)}
          textAnchor="middle"
          fill="#bef264"
          fontSize={large ? 13 : 6}
          fontWeight="700"
          letterSpacing="0.06em"
        >
          SCHWARZMARKT
        </text>
        <circle cx={ux(-7.6)} cy={uy(-67.5)} r={large ? 6 : 2.3} fill="#4ade80" stroke="#052e16" strokeWidth={large ? 1.5 : 0.7} />
        <circle cx={ux(0)} cy={uy(-67.5)} r={large ? 6 : 2.3} fill="#f59e0b" stroke="#451a03" strokeWidth={large ? 1.5 : 0.7} />
        <circle cx={ux(7.6)} cy={uy(-67.5)} r={large ? 6 : 2.3} fill="#ef4444" stroke="#450a0a" strokeWidth={large ? 1.5 : 0.7} />

        {large && (
          <>
            <text x={ux(-2.8)} y={uy(-16)} textAnchor="middle" fill="#fde047" fontSize="10.5" fontWeight="600">
              ↑ Downtown
            </text>
            <text x={ux(2.8)} y={uy(-16)} textAnchor="middle" fill="#67e8f9" fontSize="10.5" fontWeight="600">
              ↑ East Harbor
            </text>
            <text x={ux(-8.1)} y={uy(-70.5)} textAnchor="middle" fill="#4ade80" fontSize="9.8" fontWeight="700">
              Dr. Kroll · Organe
            </text>
            <text x={ux(0)} y={uy(-70.5)} textAnchor="middle" fill="#f59e0b" fontSize="9.8" fontWeight="700">
              Marco · Hehler
            </text>
            <text x={ux(8.1)} y={uy(-70.5)} textAnchor="middle" fill="#fbbf24" fontSize="9.8" fontWeight="700">
              Viktor · Waffen
            </text>
            <text x={ux(20)} y={uy(-70.5)} textAnchor="middle" fill="#7dd3fc" fontSize="10" fontWeight="700">
              Kühllager
            </text>
            <text x={ux(23.5)} y={uy(-56)} textAnchor="middle" fill="#4ade80" fontSize="10" fontWeight="700">
              Ausfahrt Hafen →
            </text>
          </>
        )}

        {waypoint && (
          <g>
            <line
              x1={px}
              y1={py}
              x2={ux(waypoint.x)}
              y2={uy(waypoint.z)}
              stroke="#fbbf24"
              strokeWidth={large ? 2.2 : 1.1}
              strokeDasharray={large ? '6 5' : '2.5 2'}
              strokeOpacity={0.9}
            />
            <circle
              cx={ux(waypoint.x)}
              cy={uy(waypoint.z)}
              r={large ? 7 : 3}
              fill="none"
              stroke="#fbbf24"
              strokeWidth={large ? 2 : 1}
            />
            <circle
              cx={ux(waypoint.x)}
              cy={uy(waypoint.z)}
              r={large ? 3.2 : 1.4}
              fill="#fbbf24"
            />
          </g>
        )}

        {vanUnderground && !inVehicle && (
          <g transform={`translate(${ux(vanX)}, ${uy(vanZ)})`}>
            <rect
              x={large ? -6 : -2.6}
              y={large ? -4 : -1.8}
              width={large ? 12 : 5.2}
              height={large ? 8 : 3.6}
              rx={1.5}
              fill="#111827"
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

  const px = toMapX(playerX);
  const py = toMapY(playerZ);
  const deg = (-playerYaw * 180) / Math.PI + 180;
  const roadStroke = large ? 7.5 : 1.9;
  const riverPath = buildSmoothRiverPath(W, H);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      onClick={handleSvgClick}
      className={`block rounded-lg bg-[#202d1e] ${
        large ? 'w-full h-auto max-h-[64vh] cursor-crosshair' : 'w-[156px] h-[140px]'
      }`}
    >
      {/* Forest / Terrain Zones */}
      <rect x={0} y={0} width={toMapX(-100)} height={H} fill="#183217" fillOpacity={0.62} />
      <rect x={0} y={0} width={W} height={toMapY(-118)} fill="#183217" fillOpacity={0.5} />
      <rect
        x={toMapX(70)}
        y={toMapY(-54)}
        width={toMapX(132.2) - toMapX(70)}
        height={toMapY(88) - toMapY(-54)}
        fill="#334155"
        fillOpacity={0.42}
        rx={4}
      />

      {/* Curved Oak River */}
      <path
        d={riverPath}
        fill="none"
        stroke="#0e7490"
        strokeWidth={large ? 26 : 6.4}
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

      {/* East Harbor Water Bay */}
      <rect
        x={toMapX(132.2)}
        y={0}
        width={W - toMapX(132.2)}
        height={H}
        fill="#0891b2"
        fillOpacity={0.88}
      />

      {/* West Forest Dirt Track */}
      <g stroke="#926b47" strokeWidth={large ? 5.5 : 1.5} strokeLinecap="round">
        {OAKBRIDGE_ROADS.filter((r) => r.isDirt).map((r) => (
          <line key={r.id} x1={toMapX(r.x1)} y1={toMapY(r.z1)} x2={toMapX(r.x2)} y2={toMapY(r.z2)} />
        ))}
      </g>

      {/* Road Network */}
      <g stroke="#52525b" strokeWidth={roadStroke} strokeLinecap="round">
        {OAKBRIDGE_ROADS.filter((r) => !r.isDirt).map((r) => (
          <line key={r.id} x1={toMapX(r.x1)} y1={toMapY(r.z1)} x2={toMapX(r.x2)} y2={toMapY(r.z2)} />
        ))}
      </g>

      {/* Roundabouts */}
      {OAKBRIDGE_ROUNDABOUTS.map(([rx, rz], i) => (
        <circle
          key={i}
          cx={toMapX(rx)}
          cy={toMapY(rz)}
          r={large ? 9 : 2.3}
          fill="#52525b"
          stroke="#22c55e"
          strokeWidth={large ? 2 : 0.6}
        />
      ))}

      {/* Bridges */}
      {OAKBRIDGE_BRIDGES.map((b) => {
        const bw = b.orientation === 'ew' ? b.span : b.width;
        const bd = b.orientation === 'ew' ? b.width : b.span;
        return (
          <rect
            key={b.id}
            x={toMapX(b.x - bw / 2)}
            y={toMapY(b.z - bd / 2)}
            width={toMapX(b.x + bw / 2) - toMapX(b.x - bw / 2)}
            height={toMapY(b.z + bd / 2) - toMapY(b.z - bd / 2)}
            fill={b.mapColor}
            rx={1}
          />
        );
      })}

      {/* East Harbor Waterfront Promenade, 3 Piers, Gantry Crane, Vessels & Lighthouse */}
      <g>
        <rect
          x={toMapX(125.4)}
          y={toMapY(-54)}
          width={toMapX(132.2) - toMapX(125.4)}
          height={toMapY(87) - toMapY(-54)}
          fill="#64748b"
          fillOpacity={0.82}
        />
        {/* North Cargo & Crane Pier */}
        <rect
          x={toMapX(132.2)}
          y={toMapY(-35.0)}
          width={toMapX(156.0) - toMapX(132.2)}
          height={toMapY(-15.0) - toMapY(-35.0)}
          fill="#94a3b8"
          fillOpacity={0.92}
        />
        {/* Portal Crane */}
        <rect
          x={toMapX(137.0)}
          y={toMapY(-30.2)}
          width={toMapX(146.2) - toMapX(137.0)}
          height={toMapY(-19.8) - toMapY(-30.2)}
          fill="none"
          stroke="#f97316"
          strokeWidth={large ? 2.2 : 0.9}
        />
        {/* Moored Freighter MS Oakbridge */}
        <rect
          x={toMapX(158.4)}
          y={toMapY(-39.6)}
          width={toMapX(168.6) - toMapX(158.4)}
          height={toMapY(-5.4) - toMapY(-39.6)}
          fill="#1e293b"
          stroke="#dc2626"
          strokeWidth={large ? 1.4 : 0.6}
          rx={2}
        />
        {/* Central Marina & Fishing Pier */}
        <rect
          x={toMapX(132.2)}
          y={toMapY(13.5)}
          width={toMapX(152.0) - toMapX(132.2)}
          height={toMapY(32.5) - toMapY(13.5)}
          fill="#92400e"
          fillOpacity={0.92}
        />
        {/* Fishing Trawler & Sailboat */}
        <rect
          x={toMapX(137.2)}
          y={toMapY(6.4)}
          width={toMapX(149.8) - toMapX(137.2)}
          height={toMapY(11.2) - toMapY(6.4)}
          fill="#1e3a8a"
          rx={1.5}
        />
        <rect
          x={toMapX(154.7)}
          y={toMapY(17.8)}
          width={toMapX(158.9) - toMapX(154.7)}
          height={toMapY(29.2) - toMapY(17.8)}
          fill="#f8fafc"
          rx={1.5}
        />
        {/* South Breakwater & Lighthouse Jetty */}
        <rect
          x={toMapX(132.2)}
          y={toMapY(75.5)}
          width={toMapX(149.0) - toMapX(132.2)}
          height={toMapY(86.5) - toMapY(75.5)}
          fill="#94a3b8"
          fillOpacity={0.92}
        />
        <circle
          cx={toMapX(145.4)}
          cy={toMapY(81.0)}
          r={large ? 4.8 : 1.7}
          fill="#fef08a"
          stroke="#dc2626"
          strokeWidth={large ? 1.8 : 0.7}
        />
      </g>

      {/* Landmarks */}
      {/* Motel */}
      <g transform={`translate(${toMapX(12)}, ${toMapY(-112)})`}>
        <rect
          x={large ? -18 : -5.2}
          y={large ? -7 : -2.3}
          width={large ? 36 : 10.4}
          height={large ? 14 : 4.6}
          rx={2}
          fill="#9d174d"
          stroke="#f9a8d4"
          strokeWidth={large ? 1.4 : 0.7}
        />
        <text y={large ? 3.5 : 1.5} textAnchor="middle" fill="#fdf2f8" fontSize={large ? 8.5 : 3.8} fontWeight="800">
          MOTEL
        </text>
      </g>

      {/* Water Tower */}
      <g transform={`translate(${toMapX(-70)}, ${toMapY(-110)})`}>
        <circle r={large ? 6.5 : 2.1} fill="#64748b" stroke="#e2e8f0" strokeWidth={large ? 1.3 : 0.6} />
        {large && (
          <text y={-10} textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontWeight="700">
            Wasserturm
          </text>
        )}
      </g>

      {/* Polizei */}
      <g transform={`translate(${toMapX(-10)}, ${toMapY(-14.2)})`}>
        <rect
          x={large ? -18 : -4.4}
          y={large ? -7 : -2.4}
          width={large ? 36 : 8.8}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#1d4ed8"
          stroke="#e2e8f0"
          strokeWidth={large ? 1.4 : 0.7}
        />
        <text y={large ? 3 : 1.5} textAnchor="middle" fill="#ffffff" fontSize={large ? 8 : 3.8} fontWeight="800">
          {large ? 'POLIZEI' : 'P'}
        </text>
      </g>

      {/* Rathaus */}
      <g transform={`translate(${toMapX(16.5)}, ${toMapY(-14.2)})`}>
        <rect
          x={large ? -19 : -4.6}
          y={large ? -7 : -2.4}
          width={large ? 38 : 9.2}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#0f766e"
          stroke="#fef3c7"
          strokeWidth={large ? 1.4 : 0.7}
        />
        <text y={large ? 3 : 1.5} textAnchor="middle" fill="#fef9c3" fontSize={large ? 7.6 : 3.8} fontWeight="800">
          {large ? 'RATHAUS' : 'R'}
        </text>
      </g>

      {/* Krankenhaus */}
      <g transform={`translate(${toMapX(-82)}, ${toMapY(-14.4)})`}>
        <rect
          x={large ? -10 : -3}
          y={large ? -10 : -3}
          width={large ? 20 : 6}
          height={large ? 20 : 6}
          rx={2}
          fill="#f8fafc"
          stroke="#dc2626"
          strokeWidth={large ? 1.6 : 0.7}
        />
        <text y={large ? 4.5 : 1.7} textAnchor="middle" fill="#dc2626" fontSize={large ? 13 : 4.6} fontWeight="900">
          +
        </text>
        {large && (
          <text y={19} textAnchor="middle" fill="#fecaca" fontSize="8" fontWeight="700">
            Krankenhaus
          </text>
        )}
      </g>

      {/* Gas Stations */}
      {[
        { x: 16.8, z: -79.0 },
        { x: -76, z: 10.4 },
        { x: -24, z: 83.75 },
      ].map((t, i) => (
        <g key={i} transform={`translate(${toMapX(t.x)}, ${toMapY(t.z)})`}>
          <rect
            x={large ? -15 : -3.4}
            y={large ? -8 : -2.8}
            width={large ? 30 : 6.8}
            height={large ? 16 : 5.6}
            rx={2}
            fill="#b91c1c"
            stroke="#fecaca"
            strokeWidth={large ? 1.4 : 0.7}
          />
          <text y={large ? 3 : 1.5} textAnchor="middle" fill="#ffffff" fontSize={large ? 7.8 : 3.8} fontWeight="800">
            {large ? 'TANKE' : 'T'}
          </text>
        </g>
      ))}

      {/* Cafes */}
      {[
        { x: -11, z: 10.2 },
        { x: 14, z: 84.2 },
      ].map((c, i) => (
        <g key={i} transform={`translate(${toMapX(c.x)}, ${toMapY(c.z)})`}>
          <rect
            x={large ? -12 : -3}
            y={large ? -7 : -2.4}
            width={large ? 24 : 6}
            height={large ? 14 : 4.8}
            rx={2}
            fill="#92400e"
            stroke="#fde68a"
            strokeWidth={large ? 1.3 : 0.6}
          />
          <text y={large ? 3.5 : 1.5} textAnchor="middle" fill="#fef3c7" fontSize={large ? 8 : 3.6} fontWeight="800">
            {large ? 'CAFÉ' : 'C'}
          </text>
        </g>
      ))}

      {/* Clothing Store */}
      <g transform={`translate(${toMapX(16)}, ${toMapY(10.2)})`}>
        <rect
          x={large ? -26 : -3.2}
          y={large ? -7.5 : -2.4}
          width={large ? 52 : 6.4}
          height={large ? 15 : 4.8}
          rx={2}
          fill="#6b21a8"
          stroke="#e9d5ff"
          strokeWidth={large ? 1.3 : 0.6}
        />
        <text y={large ? 3 : 1.5} textAnchor="middle" fill="#faf5ff" fontSize={large ? 7 : 3.5} fontWeight="800">
          {large ? 'KLAMOTTEN' : 'K'}
        </text>
      </g>

      {/* Auto Shop */}
      <g transform={`translate(${toMapX(102)}, ${toMapY(-39.25)})`}>
        <rect
          x={large ? -26 : -4.4}
          y={large ? -7 : -2.4}
          width={large ? 52 : 8.8}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#27272a"
          stroke="#f97316"
          strokeWidth={large ? 1.4 : 0.6}
        />
        <text y={large ? 2.8 : 1.5} textAnchor="middle" fill="#fdba74" fontSize={large ? 6.8 : 3.6} fontWeight="800">
          {large ? 'WERKSTATT' : 'W'}
        </text>
      </g>

      {/* Fish Shop */}
      <g transform={`translate(${toMapX(102)}, ${toMapY(10.75)})`}>
        <rect
          x={large ? -21 : -4.4}
          y={large ? -7 : -2.4}
          width={large ? 42 : 8.8}
          height={large ? 14 : 4.8}
          rx={2}
          fill="#0c4a6e"
          stroke="#38bdf8"
          strokeWidth={large ? 1.4 : 0.6}
        />
        <text y={large ? 3 : 1.5} textAnchor="middle" fill="#e0f2fe" fontSize={large ? 7.4 : 3.6} fontWeight="800">
          {large ? 'FISCHLADEN' : 'F'}
        </text>
      </g>

      {/* Schwarzmarkt Entry */}
      <g transform={`translate(${toMapX(104)}, ${toMapY(54)})`}>
        <rect
          x={large ? -31 : -4.6}
          y={large ? -7.5 : -2.4}
          width={large ? 62 : 9.2}
          height={large ? 15 : 4.8}
          rx={2}
          fill="#052e16"
          stroke="#4ade80"
          strokeWidth={large ? 1.5 : 0.7}
        />
        <text y={large ? 2.8 : 1.5} textAnchor="middle" fill="#bbf7d0" fontSize={large ? 6.6 : 3.4} fontWeight="800">
          {large ? 'SCHWARZMARKT' : 'S'}
        </text>
      </g>

      {large && (
        <>
          <text x={toMapX(16)} y={toMapY(57)} textAnchor="middle" fill="#cffafe" fontSize="9.5" fontWeight="700">
            OAK RIVER
          </text>
          {[
            { name: 'Northwood', tier: 'Arm', x: -34, z: -80, border: '#a8a29e', tierCol: '#d6d3d1' },
            { name: 'Westside', tier: 'Mittel', x: -82, z: -40, border: '#38bdf8', tierCol: '#7dd3fc' },
            { name: 'Downtown', tier: 'Reich', x: 3, z: -2, border: '#fbbf24', tierCol: '#fcd34d' },
            { name: 'East Harbor', tier: 'Mittel', x: 102, z: -14, border: '#38bdf8', tierCol: '#7dd3fc' },
            { name: 'Southbridge', tier: 'Reich', x: -5, z: 108, border: '#fbbf24', tierCol: '#fcd34d' },
          ].map((d) => (
            <g key={d.name} transform={`translate(${toMapX(d.x)}, ${toMapY(d.z)})`}>
              <rect
                x={-36}
                y={-14}
                width={72}
                height={25}
                rx={4}
                fill="#0b0e14"
                fillOpacity={0.86}
                stroke={d.border}
                strokeOpacity={0.75}
                strokeWidth={1}
              />
              <text y={-1.5} textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontWeight="700">
                {d.name}
              </text>
              <text y={8} textAnchor="middle" fill={d.tierCol} fontSize="7.6" fontWeight="600">
                {d.tier}
              </text>
            </g>
          ))}
        </>
      )}

      {/* Sewer Entrances */}
      {SEWER_ENTRANCES.map((se) => (
        <g key={se.id} transform={`translate(${toMapX(se.x)}, ${toMapY(se.z)})`}>
          <circle r={large ? 4.8 : 2} fill="#84cc16" stroke="#09090b" strokeWidth={large ? 1.3 : 0.6} />
        </g>
      ))}

      {/* Moving Traffic Cars */}
      {trafficCars.map((car) => (
        <rect
          key={car.id}
          x={toMapX(car.x) - (large ? 3.8 : 1.3)}
          y={toMapY(car.z) - (large ? 2.4 : 0.9)}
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
          cx={toMapX(p.x)}
          cy={toMapY(p.z)}
          r={large ? 4.2 : 1.9}
          fill="#60a5fa"
          stroke="#09090b"
          strokeWidth={large ? 1.2 : 0.6}
        />
      ))}

      {/* Active GPS Waypoint Route Line & Marker */}
      {waypoint && (
        <g>
          <line
            x1={px}
            y1={py}
            x2={toMapX(waypoint.x)}
            y2={toMapY(waypoint.z)}
            stroke={waypoint.color ?? '#fbbf24'}
            strokeWidth={large ? 2.4 : 1.25}
            strokeDasharray={large ? '6 5' : '3 2.5'}
            strokeOpacity={0.92}
          />
          <circle
            cx={toMapX(waypoint.x)}
            cy={toMapY(waypoint.z)}
            r={large ? 8.5 : 3.4}
            fill="none"
            stroke={waypoint.color ?? '#fbbf24'}
            strokeWidth={large ? 2 : 1}
          />
          <circle
            cx={toMapX(waypoint.x)}
            cy={toMapY(waypoint.z)}
            r={large ? 3.5 : 1.6}
            fill={waypoint.color ?? '#fbbf24'}
          />
          {large && (() => {
            const wpText = waypoint.label.length > 26 ? `${waypoint.label.slice(0, 25)}…` : waypoint.label;
            const wpWidth = Math.max(74, Math.ceil(wpText.length * 5.2 + 16));
            return (
              <g transform={`translate(${toMapX(waypoint.x)}, ${toMapY(waypoint.z) - 21})`}>
                <rect
                  x={-wpWidth / 2}
                  y={-9}
                  width={wpWidth}
                  height={17}
                  rx={4}
                  fill="#0b0e14"
                  stroke={waypoint.color ?? '#fbbf24'}
                  strokeWidth={1.1}
                />
                <text y={3} textAnchor="middle" fill="#fef3c7" fontSize="8.2" fontWeight="700">
                  {wpText}
                </text>
              </g>
            );
          })()}
        </g>
      )}

      {/* Player's Black Van Marker */}
      {!inVehicle && !vanUnderground && (
        <g transform={`translate(${toMapX(vanX)}, ${toMapY(vanZ)})`}>
          <rect
            x={large ? -6.5 : -2.8}
            y={large ? -4.2 : -1.8}
            width={large ? 13 : 5.6}
            height={large ? 8.4 : 3.6}
            rx={1.5}
            fill="#111827"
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
  const vanDist =
    !props.inVehicle && props.isUnderground === props.vanUnderground
      ? getDistanceMeters(props.playerX, props.playerZ, props.vanX, props.vanZ)
      : null;

  const wpDist = props.waypoint
    ? getDistanceMeters(props.playerX, props.playerZ, props.waypoint.x, props.waypoint.z)
    : null;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.currentTarget.blur();
        onOpenLargeMap();
      }}
      className="ob-panel group relative overflow-hidden rounded-xl p-1.5 transition-colors hover:border-amber-400/60 cursor-pointer text-left"
      title="Große Karte & Wegpunkte öffnen (M)"
      aria-label="Karte vergrößern"
    >
      <MapSvg {...props} large={false} />

      {/* Compass North Indicator */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 left-2 rounded bg-neutral-950/90 px-1 py-0.5 font-mono-num text-[9px] font-bold text-amber-400 border border-white/10 leading-none"
      >
        N
      </span>

      {/* Expand Icon */}
      <span className="pointer-events-none absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded bg-neutral-950/88 text-neutral-300 border border-white/10 group-hover:text-amber-300 transition-colors">
        <Maximize2 className="h-2.5 w-2.5" />
      </span>

      {/* Bottom Mini Readout (Waypoint OR Van Distance) */}
      <div className="mt-1 flex items-center justify-between gap-2 px-1 text-[10px] font-mono-num">
        {wpDist !== null && props.waypoint ? (
          <span className="flex items-center gap-1 text-amber-300 font-semibold truncate">
            <Navigation className="h-2.5 w-2.5 shrink-0" />
            <span className="truncate">{props.waypoint.label}</span>
          </span>
        ) : vanDist !== null ? (
          <span className="flex items-center gap-1 text-neutral-300">
            <Truck className="h-2.5 w-2.5 text-amber-400 shrink-0" />
            <span>Van</span>
          </span>
        ) : (
          <span className="flex items-center gap-1 text-neutral-400">
            <Compass className="h-2.5 w-2.5 text-sky-400 shrink-0" />
            <span>{props.isUnderground ? 'Untergrund' : 'Oakbridge'}</span>
          </span>
        )}
        {wpDist !== null ? (
          <span className="shrink-0 text-amber-300 font-bold">{formatDistanceMeters(wpDist)}</span>
        ) : vanDist !== null ? (
          <span className="shrink-0 text-neutral-200 font-semibold">{formatDistanceMeters(vanDist)}</span>
        ) : null}
      </div>
    </button>
  );
}

interface LargeMapModalProps extends MapViewProps {
  onClose: () => void;
  onSetWaypoint: (wp: MapWaypoint | null) => void;
}

export function LargeMapModal({
  onClose,
  onSetWaypoint,
  waypoint = null,
  ...props
}: LargeMapModalProps) {
  const [category, setCategory] = useState<'all' | PoiCategory>('all');
  const [search, setSearch] = useState('');

  const filteredPois = useMemo(
    () => filterMapPois(category, search, props.isUnderground),
    [category, search, props.isUnderground],
  );

  const handleSelectPoi = (poi: MapPoi) => {
    onSetWaypoint({
      id: poi.id,
      label: poi.name,
      x: poi.x,
      z: poi.z,
      color: poi.color,
    });
  };

  const handlePinVan = () => {
    onSetWaypoint({
      id: 'wp-van',
      label: 'Schwarzer Van',
      x: props.vanX,
      z: props.vanZ,
      color: '#f59e0b',
    });
  };

  const handleMapClick = (x: number, z: number) => {
    onSetWaypoint({
      id: 'wp-custom',
      label: 'Markierung',
      x,
      z,
      color: '#fbbf24',
    });
  };

  const wpDistance = waypoint
    ? getDistanceMeters(props.playerX, props.playerZ, waypoint.x, waypoint.z)
    : null;
  const wpDir = waypoint
    ? getCompassLabelFromDelta(waypoint.x - props.playerX, waypoint.z - props.playerZ)
    : null;

  return (
    <div
      data-testid="large-map-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-5 animate-ob-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ob-panel-strong animate-ob-modal w-full max-w-5xl rounded-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
              {props.isUnderground ? 'Kanalisation & Schwarzmarkt' : 'Stadtkarte Oakbridge'}
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5 truncate">
              Klicke auf einen Ort oder direkt auf die Karte, um eine GPS-Route zu setzen
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!props.inVehicle && (
              <button
                type="button"
                onClick={handlePinVan}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Van markieren</span>
              </button>
            )}
            {waypoint && (
              <button
                type="button"
                onClick={() => onSetWaypoint(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-neutral-900 px-3 py-2 text-xs font-semibold text-neutral-200 hover:bg-neutral-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                <span className="hidden sm:inline">Route löschen</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-neutral-900 text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors cursor-pointer"
              aria-label="Karte schließen"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body: Map + Interactive POI Directory Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
          {/* Map Viewport */}
          <div className="p-3 sm:p-5 flex flex-col items-center justify-center bg-[#090c11]">
            <MapSvg
              {...props}
              waypoint={waypoint}
              large
              onMapClickWorld={handleMapClick}
            />
            {/* Compact Legend */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500 border border-white" />
                Du
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-3 rounded-sm bg-neutral-900 border border-amber-400" />
                Van
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" />
                Streife
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-lime-500" />
                Gully
              </span>
              {waypoint && wpDistance !== null && (
                <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold font-mono-num">
                  <Navigation className="h-3 w-3" />
                  {waypoint.label} · {formatDistanceMeters(wpDistance)} ({wpDir})
                </span>
              )}
            </div>
          </div>

          {/* Interactive POI List Sidebar */}
          <aside className="border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col min-h-0 bg-[#0d1117]">
            <div className="p-3.5 border-b border-white/10 space-y-2.5">
              <label className="relative block">
                <Search className="pointer-events-none h-3.5 w-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ort suchen..."
                  aria-label="Ort auf Karte suchen"
                  className="w-full rounded-lg border border-white/12 bg-neutral-950/90 pl-8 pr-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <div className="flex items-center gap-1 overflow-x-auto">
                {(['all', 'blackmarket', 'shop', 'infra', 'landmark'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-md px-2 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      category === cat
                        ? 'bg-amber-500 text-neutral-950'
                        : 'bg-neutral-900 text-neutral-400 hover:text-white border border-white/10'
                    }`}
                  >
                    {cat === 'blackmarket' ? 'Markt' : POI_CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
            </div>

            <div className="ob-scroll flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {filteredPois.length === 0 ? (
                <div className="rounded-lg border border-white/10 bg-neutral-950/60 px-3 py-6 text-center text-xs text-neutral-500">
                  Keine Orte gefunden.
                </div>
              ) : (
                filteredPois.map((poi) => {
                  const active = waypoint?.id === poi.id;
                  const dist = getDistanceMeters(props.playerX, props.playerZ, poi.x, poi.z);
                  const dir = getCompassLabelFromDelta(poi.x - props.playerX, poi.z - props.playerZ);
                  return (
                    <button
                      key={poi.id}
                      type="button"
                      onClick={() => handleSelectPoi(poi)}
                      className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors flex items-center justify-between gap-2.5 cursor-pointer ${
                        active
                          ? 'border-amber-400/70 bg-amber-500/12'
                          : 'border-white/8 bg-neutral-900/55 hover:border-white/20 hover:bg-neutral-800/75'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-neutral-950 font-mono-num"
                          style={{ backgroundColor: poi.color }}
                        >
                          {poi.shortCode}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {poi.name}
                          </div>
                          <div className="text-[11px] text-neutral-400 truncate">
                            {poi.subtitle}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono-num">
                        <div className={`text-[11px] font-bold ${active ? 'text-amber-300' : 'text-neutral-200'}`}>
                          {formatDistanceMeters(dist)}
                        </div>
                        <div className="text-[10px] text-neutral-500">{dir}</div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-white/10 px-3.5 py-2.5 flex items-center justify-between text-[11px] text-neutral-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-amber-400" />
                Tipp: Karte anklicken
              </span>
              <span className="font-mono-num">Esc / M</span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
