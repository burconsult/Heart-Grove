import type { BarrierRecipe, PropRecipe } from './RecipeTypes';

export interface FlowerRecipe extends PropRecipe {
  stemHeight: number;
  bloomScale: number;
  petalOffsets: Array<[number, number, number]>;
}

export interface ShrubRecipe extends PropRecipe {
  puffs: Array<[number, number, number, number]>;
  blossoms: Array<[number, number, number]>;
}

export interface RockClusterRecipe extends PropRecipe {
  stones: Array<[number, number, number, number]>;
  mossOffset: [number, number, number];
}

export interface ForestTreeRecipe extends PropRecipe {
  trunkHeight: number;
  rootsRadius: number;
  canopyFamily: 'puff' | 'blossom' | 'fir' | 'willow' | 'lantern' | 'spire';
}

export const FLOWER_RECIPE: FlowerRecipe = {
  kind: 'prop',
  id: 'flower-cluster',
  silhouetteFamily: 'petal-sprig',
  palette: {
    leaf: '#87b56a',
    flower: '#fff7d8',
    glow: '#ffd9aa',
  },
  proportions: {
    stem: 1,
    bloom: 0.7,
  },
  accessories: ['double-petal'],
  motionNodes: [
    { name: 'flower-stem', behavior: 'wind', amplitude: 0.05, speed: 1.8, axis: 'z' },
    { name: 'flower-bloom', behavior: 'wind', amplitude: 0.04, speed: 1.8, axis: 'z' },
  ],
  footprintRadius: 0.2,
  notes: ['Soft readable bloom with only two accent petals.'],
  stemHeight: 0.75,
  bloomScale: 0.16,
  petalOffsets: [
    [-0.08, 0.72, 0.02],
    [0.08, 0.72, -0.02],
  ],
};

export const SHRUB_RECIPE: ShrubRecipe = {
  kind: 'prop',
  id: 'shrub-cluster',
  silhouetteFamily: 'puff-shrub',
  palette: {
    leaf: '#6f9158',
    flower: '#fff3da',
    glow: '#ffcc9e',
  },
  proportions: {
    body: 1,
    bloom: 0.42,
  },
  accessories: ['top-blooms'],
  motionNodes: [
    { name: 'shrub-puff', behavior: 'wind', amplitude: 0.035, speed: 1.25, axis: 'z' },
    { name: 'shrub-bloom', behavior: 'wind', amplitude: 0.05, speed: 1.6, axis: 'z' },
  ],
  footprintRadius: 0.48,
  notes: ['Four-puff shrub silhouette with three bloom accents.'],
  puffs: [
    [-0.34, 0, -0.12, 0.34],
    [0.14, 0.08, -0.16, 0.44],
    [0.3, 0.02, 0.14, 0.38],
    [-0.04, 0.14, 0.2, 0.42],
  ],
  blossoms: [
    [-0.18, 0.3, -0.06],
    [0.18, 0.34, 0.04],
    [0.02, 0.42, 0.14],
  ],
};

export const ROCK_CLUSTER_RECIPE: RockClusterRecipe = {
  kind: 'prop',
  id: 'rock-cluster',
  silhouetteFamily: 'storybook-stones',
  palette: {
    stone: '#72685d',
    moss: '#56744f',
  },
  proportions: {
    cluster: 1,
    moss: 0.4,
  },
  accessories: ['moss-cap'],
  motionNodes: [],
  footprintRadius: 0.56,
  notes: ['Three-stone cluster with one moss cap for breakup.'],
  stones: [
    [-0.38, 0, 0, 0.42],
    [0.06, 0.08, -0.16, 0.34],
    [0.42, 0.03, 0.12, 0.29],
  ],
  mossOffset: [0.04, 0.3, -0.02],
};

export const FOREST_TREE_RECIPES: Record<
  ForestTreeRecipe['canopyFamily'],
  ForestTreeRecipe
> = {
  puff: makeTreeRecipe('puff-tree', 'puff'),
  blossom: makeTreeRecipe('blossom-tree', 'blossom'),
  fir: makeTreeRecipe('ridge-fir', 'fir'),
  willow: makeTreeRecipe('willow-tree', 'willow'),
  lantern: makeTreeRecipe('lantern-tree', 'lantern'),
  spire: makeTreeRecipe('spire-tree', 'spire'),
};

export interface LandformPatternRecipe extends BarrierRecipe {
  rocks: Array<[number, number, number]>;
  shrubs: Array<[number, number, number]>;
  flowers: Array<[number, number, number]>;
}

export const LANDFORM_PATTERN_RECIPES: Record<
  'grove' | 'garden' | 'cinder' | 'hollow' | 'ridge',
  LandformPatternRecipe
> = {
  grove: makeLandformRecipe(
    'grove',
    [
      [-1.8, 1.2, 1],
      [1.7, 0.8, 0.94],
      [0.2, -1.5, 0.8],
    ],
    [
      [-2.3, 0.4, 0.9],
      [2.2, -0.8, 0.88],
      [0.9, 1.9, 0.74],
    ],
    [
      [-1.2, 2.1, 0.46],
      [1.4, 1.8, 0.48],
      [2.3, -0.2, 0.4],
    ],
  ),
  garden: makeLandformRecipe(
    'garden',
    [
      [-1.8, 1.2, 1],
      [1.7, 0.8, 0.94],
      [0.2, -1.5, 0.8],
    ],
    [
      [-2.5, -0.4, 0.96],
      [2.2, 1.6, 0.92],
      [0.8, 2.1, 0.76],
    ],
    [
      [-1.2, 2.1, 0.46],
      [1.4, 1.8, 0.48],
      [2.3, -0.2, 0.4],
    ],
  ),
  cinder: makeLandformRecipe(
    'cinder',
    [
      [-2, -0.8, 1.04],
      [1.8, -1.2, 0.96],
      [0.4, 1.5, 0.82],
    ],
    [
      [-2.3, 0.4, 0.9],
      [2.2, -0.8, 0.88],
      [0.9, 1.9, 0.74],
    ],
    [
      [-1.1, 2, 0.44],
      [1.5, 1.7, 0.48],
      [2.4, -0.1, 0.42],
    ],
  ),
  hollow: makeLandformRecipe(
    'hollow',
    [
      [-1.8, 1.2, 1],
      [1.7, 0.8, 0.94],
      [0.2, -1.5, 0.8],
    ],
    [
      [-2.2, 1.1, 0.98],
      [2.3, -0.5, 0.84],
      [0.4, 2.2, 0.8],
    ],
    [
      [-1.2, 2.1, 0.46],
      [1.4, 1.8, 0.48],
      [2.3, -0.2, 0.4],
    ],
  ),
  ridge: makeLandformRecipe(
    'ridge',
    [
      [-2.2, 1.4, 1.16],
      [2.1, 0.9, 1.02],
      [0.6, -1.8, 0.92],
    ],
    [
      [-2.6, -0.6, 0.88],
      [2.4, 1.4, 0.9],
      [0.6, 2.2, 0.74],
    ],
    [
      [-0.8, 2.2, 0.42],
      [1.7, 1.9, 0.46],
      [2.5, -0.2, 0.38],
    ],
  ),
};

function makeTreeRecipe(
  id: string,
  canopyFamily: ForestTreeRecipe['canopyFamily'],
): ForestTreeRecipe {
  return {
    kind: 'prop',
    id,
    silhouetteFamily: `${canopyFamily}-forest-tree`,
    palette: {
      bark: '#6a4a35',
      leaf: '#68835f',
      glow: '#ffd8a8',
    },
    proportions: {
      trunk: 1,
      canopy: 1.2,
    },
    accessories: ['roots', 'canopy-accent'],
    motionNodes: [
      { name: `${canopyFamily}-canopy`, behavior: 'wind', amplitude: 0.03, speed: 0.8, axis: 'z' },
    ],
    footprintRadius: 0.64,
    notes: ['Forest kit tree used for barrier belts and corridor framing.'],
    trunkHeight: 1.8,
    rootsRadius: 0.32,
    canopyFamily,
  };
}

function makeLandformRecipe(
  biome: LandformPatternRecipe['biome'],
  rocks: Array<[number, number, number]>,
  shrubs: Array<[number, number, number]>,
  flowers: Array<[number, number, number]>,
): LandformPatternRecipe {
  return {
    kind: 'barrier',
    id: `${biome}-barrier-pattern`,
    biome,
    silhouetteFamily: `${biome}-barrier`,
    palette: {},
    proportions: {},
    accessories: [],
    motionNodes: [],
    footprintRadius: 6,
    notes: ['Outer boundary breakup recipe to keep the map readable.'],
    rocks,
    shrubs,
    flowers,
  };
}
