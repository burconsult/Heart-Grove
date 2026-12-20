export type AmbientSceneryKind =
  | 'birds'
  | 'butterflies'
  | 'fireflies'
  | 'spirits'
  | 'sails'
  | 'arches';

export interface AmbientScenerySpec {
  id: string;
  regionId: string;
  kind: AmbientSceneryKind;
  center: [number, number, number];
  radius: [number, number];
  count: number;
  height: [number, number];
  speed: [number, number];
  size: [number, number];
  accent: string;
  glow: string;
  opacity: number;
  baseVisibility: number;
  peakVisibility: number;
}

export interface DistantSetDressingSpec {
  id: string;
  regionId?: string;
  kind: 'arch' | 'sail' | 'spire' | 'treeLine';
  position: [number, number, number];
  scale: [number, number, number];
  accent: string;
  glow: string;
  opacity: number;
  peakOpacity?: number;
}

export const AMBIENT_SCENERY_SPECS: readonly AmbientScenerySpec[] = [
  {
    id: 'heart-grove-birds',
    regionId: 'heart_grove',
    kind: 'birds',
    center: [0, 10.8, 0],
    radius: [8, 18],
    count: 7,
    height: [9.2, 12.6],
    speed: [0.18, 0.34],
    size: [0.24, 0.34],
    accent: '#f0fbff',
    glow: '#b0d6ff',
    opacity: 0.88,
    baseVisibility: 0.42,
    peakVisibility: 1,
  },
  {
    id: 'heart-grove-butterflies',
    regionId: 'heart_grove',
    kind: 'butterflies',
    center: [0.5, 1.8, 1.6],
    radius: [3.4, 8.6],
    count: 10,
    height: [1.1, 3.4],
    speed: [0.42, 0.64],
    size: [0.12, 0.18],
    accent: '#ffd6e6',
    glow: '#fff2c6',
    opacity: 0.72,
    baseVisibility: 0.34,
    peakVisibility: 1,
  },
  {
    id: 'heart-grove-fireflies',
    regionId: 'heart_grove',
    kind: 'fireflies',
    center: [0, 1.2, -5.8],
    radius: [2.6, 6.4],
    count: 8,
    height: [0.8, 2.8],
    speed: [0.54, 0.92],
    size: [0.05, 0.08],
    accent: '#ffe8a8',
    glow: '#ffcf88',
    opacity: 0.76,
    baseVisibility: 0.28,
    peakVisibility: 0.92,
  },
  {
    id: 'sunken-garden-butterflies',
    regionId: 'sunken_garden',
    kind: 'butterflies',
    center: [28, 2.2, -16],
    radius: [3.5, 7.2],
    count: 10,
    height: [1.2, 3.2],
    speed: [0.48, 0.68],
    size: [0.12, 0.18],
    accent: '#ffd8d0',
    glow: '#8de3d0',
    opacity: 0.76,
    baseVisibility: 0.24,
    peakVisibility: 1,
  },
  {
    id: 'sunken-garden-birds',
    regionId: 'sunken_garden',
    kind: 'birds',
    center: [28.8, 7.4, -16.2],
    radius: [4.6, 10.8],
    count: 5,
    height: [6.2, 9.4],
    speed: [0.2, 0.38],
    size: [0.2, 0.3],
    accent: '#eefcff',
    glow: '#8de3d0',
    opacity: 0.68,
    baseVisibility: 0.18,
    peakVisibility: 0.8,
  },
  {
    id: 'cinder-meadow-fireflies',
    regionId: 'cinder_meadow',
    kind: 'fireflies',
    center: [-29, 1.2, -16],
    radius: [3.5, 8.2],
    count: 14,
    height: [0.6, 2.4],
    speed: [0.8, 1.28],
    size: [0.05, 0.08],
    accent: '#ffd08a',
    glow: '#ffd08a',
    opacity: 0.86,
    baseVisibility: 0.2,
    peakVisibility: 1,
  },
  {
    id: 'cinder-meadow-butterflies',
    regionId: 'cinder_meadow',
    kind: 'butterflies',
    center: [-27.2, 1.7, -14.6],
    radius: [2.4, 5.8],
    count: 6,
    height: [0.8, 2.2],
    speed: [0.46, 0.74],
    size: [0.1, 0.15],
    accent: '#ffd8a3',
    glow: '#fff0c6',
    opacity: 0.6,
    baseVisibility: 0.08,
    peakVisibility: 0.78,
  },
  {
    id: 'mosslight-spirits',
    regionId: 'mosslight_hollow',
    kind: 'spirits',
    center: [-24, 4.2, 26],
    radius: [4.6, 9.4],
    count: 8,
    height: [2.4, 5.8],
    speed: [0.34, 0.54],
    size: [0.08, 0.16],
    accent: '#c5fff2',
    glow: '#8ff0b2',
    opacity: 0.58,
    baseVisibility: 0.38,
    peakVisibility: 1,
  },
  {
    id: 'mosslight-fireflies',
    regionId: 'mosslight_hollow',
    kind: 'fireflies',
    center: [-23.4, 1.6, 25.2],
    radius: [3.6, 7.8],
    count: 10,
    height: [0.8, 2.8],
    speed: [0.72, 1.06],
    size: [0.05, 0.08],
    accent: '#bfffe0',
    glow: '#c5fff2',
    opacity: 0.72,
    baseVisibility: 0.2,
    peakVisibility: 0.88,
  },
  {
    id: 'cloudmill-birds',
    regionId: 'cloudmill_ridge',
    kind: 'birds',
    center: [28.6, 8.8, 24.8],
    radius: [5.2, 12.4],
    count: 9,
    height: [7.8, 12.4],
    speed: [0.26, 0.42],
    size: [0.2, 0.3],
    accent: '#eef7ff',
    glow: '#b0d6ff',
    opacity: 0.76,
    baseVisibility: 0.26,
    peakVisibility: 1,
  },
  {
    id: 'cloudmill-sails',
    regionId: 'cloudmill_ridge',
    kind: 'sails',
    center: [31.4, 5.2, 25.6],
    radius: [2.2, 4.8],
    count: 4,
    height: [4.8, 7.2],
    speed: [0.16, 0.28],
    size: [0.22, 0.32],
    accent: '#dff1ff',
    glow: '#b0d6ff',
    opacity: 0.5,
    baseVisibility: 0.18,
    peakVisibility: 0.72,
  },
] as const;

export const DISTANT_SET_DRESSING_SPECS: readonly DistantSetDressingSpec[] = [
  {
    id: 'north-bloom-arches',
    regionId: 'heart_grove',
    kind: 'arch',
    position: [0, 0, -48],
    scale: [18, 8.5, 4],
    accent: '#8de3d0',
    glow: '#b0d6ff',
    opacity: 0.26,
    peakOpacity: 0.42,
  },
  {
    id: 'sunken-ruin-spires',
    regionId: 'sunken_garden',
    kind: 'spire',
    position: [41, 0, -25],
    scale: [5.5, 8.8, 2.8],
    accent: '#8de3d0',
    glow: '#c9fff2',
    opacity: 0.18,
    peakOpacity: 0.3,
  },
  {
    id: 'east-ridge-sails',
    regionId: 'cloudmill_ridge',
    kind: 'sail',
    position: [42, 8, 10],
    scale: [6, 10, 2.8],
    accent: '#b0d6ff',
    glow: '#f0fbff',
    opacity: 0.32,
    peakOpacity: 0.46,
  },
  {
    id: 'south-arch-silhouette',
    regionId: 'cinder_meadow',
    kind: 'arch',
    position: [0, 0, 50],
    scale: [16, 7.5, 4.2],
    accent: '#f3aa63',
    glow: '#ffd08a',
    opacity: 0.22,
    peakOpacity: 0.34,
  },
  {
    id: 'west-tree-line',
    regionId: 'mosslight_hollow',
    kind: 'treeLine',
    position: [-48, 0, 0],
    scale: [10, 7, 4],
    accent: '#8ff0b2',
    glow: '#c5fff2',
    opacity: 0.18,
    peakOpacity: 0.28,
  },
  {
    id: 'north-east-ridge-spire',
    regionId: 'cloudmill_ridge',
    kind: 'spire',
    position: [48, 0, 39],
    scale: [4.8, 9.6, 3],
    accent: '#cce6ff',
    glow: '#f0fbff',
    opacity: 0.16,
    peakOpacity: 0.28,
  },
] as const;

export function getAmbientScenerySpecs(kind?: AmbientSceneryKind): AmbientScenerySpec[] {
  return kind
    ? AMBIENT_SCENERY_SPECS.filter((spec) => spec.kind === kind)
    : [...AMBIENT_SCENERY_SPECS];
}
