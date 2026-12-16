export interface ExclusionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ExclusionSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
}

export interface ExclusionCircle {
  x: number;
  z: number;
  radius: number;
}

export interface ForestLayoutInput {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Hexagonal grid spacing between neighboring trees (<= 2.0m) */
  spacing: number;
  boxes: ExclusionBox[];
  segments: ExclusionSegment[];
  circles: ExclusionCircle[];
}

export interface TreePoint {
  x: number;
  z: number;
  scale: number;
  yaw: number;
  tintIdx: number;
}

function distToSegmentSq(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) {
    return (px - x1) * (px - x1) + (pz - z1) * (pz - z1);
  }
  let t = ((px - x1) * dx + (pz - z1) * dz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const projX = x1 + t * dx;
  const projZ = z1 + t * dz;
  const ex = px - projX;
  const ez = pz - projZ;
  return ex * ex + ez * ez;
}

function hash2D(ix: number, iz: number): number {
  let n = ix * 374761393 + iz * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function isPointExcludedFromForest(
  x: number,
  z: number,
  boxes: ExclusionBox[],
  segments: ExclusionSegment[],
  circles: ExclusionCircle[],
): boolean {
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return true;
    }
  }
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz <= c.radius * c.radius) {
      return true;
    }
  }
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (distToSegmentSq(x, z, s.x1, s.z1, s.x2, s.z2) <= s.halfWidth * s.halfWidth) {
      return true;
    }
  }
  return false;
}

/**
 * Generates dense forest positions across all free open areas using a slightly jittered
 * staggered hexagonal lattice whose neighbor spacing is capped at <= 2.0 meters.
 */
export function generateDenseForest(input: ForestLayoutInput): TreePoint[] {
  const spacing = Math.min(2.0, Math.max(1.2, input.spacing));
  const rowStep = spacing * 0.8660254;
  // Max jitter keeps even worst-case diagonal/adjacent spacing <= 2.0m
  const maxJitter = Math.max(0, (2.0 - spacing) * 0.35);

  const trees: TreePoint[] = [];
  let row = 0;
  for (let gz = input.minZ; gz <= input.maxZ; gz += rowStep) {
    const rowOffset = (row % 2) * (spacing * 0.5);
    let col = 0;
    for (let gx = input.minX + rowOffset; gx <= input.maxX; gx += spacing) {
      const h1 = hash2D(col * 3 + 11, row * 5 + 7);
      const h2 = hash2D(col * 7 + 19, row * 11 + 3);
      const x = gx + (h1 - 0.5) * 2 * maxJitter;
      const z = gz + (h2 - 0.5) * 2 * maxJitter;

      if (!isPointExcludedFromForest(x, z, input.boxes, input.segments, input.circles)) {
        const h3 = hash2D(col + 31, row + 47);
        trees.push({
          x,
          z,
          scale: 0.84 + h3 * 0.32,
          yaw: h1 * Math.PI * 2,
          tintIdx: Math.floor(h2 * 8),
        });
      }
      col++;
    }
    row++;
  }
  return trees;
}

/**
 * Randomly keeps `keepFraction` (default 0.5 = deletes 50%) of generated trees
 * using an unbiased partial Fisher-Yates shuffle.
 */
export function thinForestRandomly(
  trees: TreePoint[],
  keepFraction = 0.5,
  rng: () => number = Math.random,
): TreePoint[] {
  if (keepFraction >= 1) return [...trees];
  if (keepFraction <= 0 || trees.length === 0) return [];
  const keepCount = Math.floor(trees.length * keepFraction);
  const copy = trees.slice();
  for (let i = 0; i < keepCount; i++) {
    const j = i + Math.floor(rng() * (copy.length - i));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, keepCount);
}

export class TreeSpatialHash {
  private readonly cellSize = 4.0;
  private readonly trunkRadius = 0.28;
  private readonly cells = new Map<string, TreePoint[]>();

  constructor(trees: TreePoint[]) {
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      const cx = Math.floor(t.x / this.cellSize);
      const cz = Math.floor(t.z / this.cellSize);
      const key = `${cx},${cz}`;
      let list = this.cells.get(key);
      if (!list) {
        list = [];
        this.cells.set(key, list);
      }
      list.push(t);
    }
  }

  collides(x: number, z: number, entityRadius: number): boolean {
    const limit = this.trunkRadius + entityRadius;
    const limitSq = limit * limit;
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const list = this.cells.get(`${cx + ox},${cz + oz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const t = list[i];
          const dx = x - t.x;
          const dz = z - t.z;
          if (dx * dx + dz * dz < limitSq) {
            return true;
          }
        }
      }
    }
    return false;
  }
}
