import { MathUtils, type Vector2 } from 'three';

type Point = {x: number; z: number};

export interface Basin {
  kind: 'basin';
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  rim: readonly Point[];
}

/** Use the water mesh's actual outer ring in world space. The short bounds
 * test keeps all but the nearest pool out of each walking and route probe. */
export function waterBasin(rim: readonly Point[]): Basin {
  const xs = rim.map(p => p.x), zs = rim.map(p => p.z);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  return {
    kind: 'basin', x: (x0 + x1) / 2, z: (z0 + z1) / 2,
    halfX: (x1 - x0) / 2, halfZ: (z1 - z0) / 2, rim,
  };
}

export function inBasin(pool: Basin, x: number, z: number): boolean {
  if (Math.abs(x - pool.x) > pool.halfX || Math.abs(z - pool.z) > pool.halfZ) return false;
  let inside = false;
  const rim = pool.rim;
  for (let i = 0, j = rim.length - 1; i < rim.length; j = i++) {
    const a = rim[j], b = rim[i];
    if ((a.z > z) !== (b.z > z) && x < a.x + (z - a.z) * (b.x - a.x) / (b.z - a.z)) inside = !inside;
  }
  return inside;
}

/** Walk in the reeds, then slide along the nearest bank. The gardener's
 * centre can wade 30 cm from the edge. Small animals can venture further. */
export function resolveBasin(pool: Basin, at: Point, radius: number, out: Vector2): Vector2 | null {
  if (!inBasin(pool, at.x, at.z)) return null;
  const margin = Math.max(0, .78 - radius);
  let nearest = Infinity;
  const rim = pool.rim;
  for (let i = 0, j = rim.length - 1; i < rim.length; j = i++) {
    const a = rim[j], b = rim[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const u = at.x - a.x, v = at.z - a.z;
    const t = MathUtils.clamp((u * dx + v * dz) / (dx * dx + dz * dz), 0, 1);
    const x = dx * t - u, z = dz * t - v;
    const d2 = x * x + z * z;
    if (d2 <= margin * margin) return null;
    if (d2 < nearest) {
      nearest = d2;
      out.set(x, z);
    }
  }
  return out.setLength(Math.sqrt(nearest) - margin + .001);
}
