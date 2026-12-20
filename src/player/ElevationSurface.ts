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
