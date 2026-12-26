export type Footing = 'earth' | 'stone' | 'wood';

export interface ElevationSurface {
  kind: 'box';
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  topY: number;
  rotation?: number;
  footing?: Footing;
}

export const groundLevel = 1.1;

export interface FloorSample {
  level: number;
  footing: Footing;
}

/** The controller uses the exact bounds. A boot samples the same deck
 * with enough clearance for the toe to rise just before a raised edge. */
export function sampleFloor(result: FloorSample, x: number, z: number,
  surfaces: readonly ElevationSurface[], edge = 0) {
  result.level = groundLevel;
  result.footing = 'earth';
  for (const surface of surfaces) {
    if (surface.topY < result.level || (surface.topY === groundLevel && !surface.footing)) continue;
    const dx = x - surface.x, dz = z - surface.z;
    const cos = surface.rotation ? Math.cos(surface.rotation) : 1;
    const sin = surface.rotation ? Math.sin(surface.rotation) : 0;
    const outside = Math.max(Math.abs(dx*cos + dz*sin) - surface.halfX,
      Math.abs(dz*cos - dx*sin) - surface.halfZ);
    if (outside > edge) continue;
    const t = outside > 0 ? outside/edge : 0;
    const level = surface.topY - (surface.topY-groundLevel) * t*t*(3-2*t);
    if (level >= result.level) {
      result.level = level;
      result.footing = t > .5 ? 'earth' : surface.footing ?? 'earth';
    }
  }
}
