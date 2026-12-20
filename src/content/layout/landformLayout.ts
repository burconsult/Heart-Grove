export type LandformBiome =
  | 'grove'
  | 'garden'
  | 'cinder'
  | 'hollow'
  | 'ridge';

export interface LandformSpec {
  id: string;
  biome: LandformBiome;
  position: [number, number, number];
  primaryScale: [number, number, number];
  secondaryScale?: [number, number, number];
  secondaryOffset?: [number, number, number];
  earthColor: string;
  rockColor: string;
  shrubColor: string;
  accentColor: string;
  flowerColor: string;
  colliderRadius?: number;
}

export const LANDFORM_SPECS: readonly LandformSpec[] = [
  {
    id: 'north-boundary-west',
    biome: 'grove',
    position: [-20, 0, -50],
    primaryScale: [10.5, 3.4, 8.2],
    secondaryScale: [7.2, 2.1, 5.8],
    secondaryOffset: [1.8, 0, 3.1],
    earthColor: '#465f45',
    rockColor: '#77685f',
    shrubColor: '#67895b',
    accentColor: '#ffdb92',
    flowerColor: '#fff2dc',
    colliderRadius: 5.8,
  },
  {
    id: 'north-boundary-east',
    biome: 'garden',
    position: [20, 0, -50],
    primaryScale: [11.2, 3.6, 8.6],
    secondaryScale: [7.4, 2.2, 5.9],
    secondaryOffset: [-1.6, 0, 3],
    earthColor: '#566a60',
    rockColor: '#7a7469',
    shrubColor: '#739785',
    accentColor: '#8de3d0',
    flowerColor: '#e8fff8',
    colliderRadius: 6,
  },
  {
    id: 'west-boundary',
    biome: 'cinder',
    position: [-50, 0, 6],
    primaryScale: [8.6, 3.2, 12.4],
    secondaryScale: [5.8, 1.9, 7.4],
    secondaryOffset: [2.4, 0, -2],
    earthColor: '#544742',
    rockColor: '#6a5f59',
    shrubColor: '#7b724c',
    accentColor: '#f3aa63',
    flowerColor: '#ffe3bd',
    colliderRadius: 6.2,
  },
  {
    id: 'east-boundary',
    biome: 'hollow',
    position: [50, 0, 8],
    primaryScale: [8.8, 3.1, 12],
    secondaryScale: [5.6, 1.8, 7.2],
    secondaryOffset: [-2.2, 0, 2.2],
    earthColor: '#48584e',
    rockColor: '#6a655f',
    shrubColor: '#5f8669',
    accentColor: '#8ff0b2',
    flowerColor: '#e6fff0',
    colliderRadius: 6.1,
  },
  {
    id: 'south-boundary-west',
    biome: 'ridge',
    position: [-18, 0, 50],
    primaryScale: [10.8, 3.5, 8.4],
    secondaryScale: [7, 2.1, 5.7],
    secondaryOffset: [1.4, 0, -3],
    earthColor: '#667c8e',
    rockColor: '#7f90a0',
    shrubColor: '#7d98b0',
    accentColor: '#b0d6ff',
    flowerColor: '#f0f8ff',
    colliderRadius: 5.9,
  },
  {
    id: 'south-boundary-east',
    biome: 'ridge',
    position: [18, 0, 50],
    primaryScale: [11.4, 3.7, 8.8],
    secondaryScale: [7.8, 2.3, 6.1],
    secondaryOffset: [-1.8, 0, -3.2],
    earthColor: '#6f879a',
    rockColor: '#8898a7',
    shrubColor: '#88a4bd',
    accentColor: '#d7f1ff',
    flowerColor: '#f6fbff',
    colliderRadius: 6.2,
  },
] as const;
