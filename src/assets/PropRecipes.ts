import type { LandmarkRecipe, PropRecipe } from './RecipeTypes';

export interface ProceduralPropRecipe extends PropRecipe {
  glowIntensity: number;
}

export interface ProceduralLandmarkRecipe extends LandmarkRecipe {
  glowIntensity: number;
}

export const BLOOM_CHARM_RECIPE: ProceduralPropRecipe = {
  kind: 'prop',
  id: 'bloom-charm',
  silhouetteFamily: 'enameled-heart',
  palette: {
    body: '#fff3d2',
    accent: '#ffdca2',
    trim: '#d8af6b',
    glow: '#ffe8bb',
  },
  proportions: {
    core: 1,
    petals: 0.82,
    halo: 0.74,
  },
  accessories: ['brass-bezel', 'pressed-flower-inlay'],
  motionNodes: [
    { name: 'Heart-shaped brass setting', behavior: 'hover', amplitude: 0.08, speed: 1.7 },
  ],
  footprintRadius: 0.22,
  notes: ['Glazed flower medallion with a raised inlay on both sides.'],
  glowIntensity: 0.35,
};

export const PATH_BEACON_RECIPE: ProceduralPropRecipe = {
  kind: 'prop',
  id: 'path-beacon',
  silhouetteFamily: 'route-spire',
  palette: {
    stone: '#7f6a55',
    accent: '#fff2d3',
    glow: '#fff2d3',
    metal: '#d6b98f',
  },
  proportions: {
    base: 1,
    ring: 0.8,
    seed: 0.54,
  },
  accessories: ['beacon-ring', 'route-lantern'],
  motionNodes: [
    { name: 'beacon-seed', behavior: 'hover', amplitude: 0.08, speed: 1.7 },
    { name: 'beacon-halo', behavior: 'glow', amplitude: 0.08, speed: 2.4 },
  ],
  footprintRadius: 0.28,
  notes: ['Compact landmark readable along long paths.'],
  glowIntensity: 0.44,
};

export const BLOOM_LANTERN_RECIPE: ProceduralPropRecipe = {
  kind: 'prop',
  id: 'bloom-lantern',
  silhouetteFamily: 'petal-lantern',
  palette: {
    stone: '#6d655d',
    accent: '#d4c39d',
    glow: '#ffe6b2',
    leaf: '#7d9a68',
  },
  proportions: {
    core: 1,
    petals: 0.92,
    crown: 0.6,
  },
  accessories: ['lantern-petal', 'lantern-crown'],
  motionNodes: [
    { name: 'lantern-core', behavior: 'hover', amplitude: 0.05, speed: 1.35 },
    { name: 'lantern-orbit', behavior: 'orbit', amplitude: 0.14, speed: 1.2, axis: 'y' },
  ],
  footprintRadius: 0.5,
  notes: ['Hub lanterns should feel like ceremonial region seeds.'],
  glowIntensity: 0.68,
};

export const MEADOW_CAGE_RECIPE: ProceduralLandmarkRecipe = {
  kind: 'landmark',
  id: 'meadow-cage',
  silhouetteFamily: 'storybook-cage',
  palette: {
    body: '#876950',
    accent: '#d8c59d',
    glow: '#ffc57b',
    metal: '#d8c59d',
  },
  proportions: {
    frame: 1,
    door: 0.76,
    roof: 1,
  },
  accessories: ['hinged-door', 'warm-latch'],
  motionNodes: [
    { name: 'cage-door-hinge', behavior: 'orbit', amplitude: 0.68, speed: 1, axis: 'y' },
  ],
  footprintRadius: 1.05,
  notes: ['Readable silhouette before release and clear door motion after.'],
  glowIntensity: 0.12,
};

export const BLOOM_ARCH_RECIPE: ProceduralLandmarkRecipe = {
  kind: 'landmark',
  id: 'bloom-arch',
  silhouetteFamily: 'festival-arch',
  palette: {
    bark: '#7f9451',
    accent: '#ffecc8',
    glow: '#fff2c8',
  },
  proportions: {
    arch: 1,
    roots: 0.8,
    halo: 0.42,
  },
  accessories: ['petal-halo', 'seed-bloom'],
  motionNodes: [
    { name: 'arch-halo', behavior: 'glow', amplitude: 0.14, speed: 2.4 },
  ],
  footprintRadius: 1.48,
  notes: ['Ceremonial threshold with soft seed geometry and living vines.'],
  glowIntensity: 0.62,
};
