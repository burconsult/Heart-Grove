import type { BarrierRecipe } from './RecipeTypes';

export const BOUNDARY_BARRIER_RECIPES: Record<
  'grove' | 'garden' | 'cinder' | 'hollow' | 'ridge',
  BarrierRecipe
> = {
  grove: makeBarrierRecipe('grove', 'petal-forest-wall'),
  garden: makeBarrierRecipe('garden', 'wet-garden-wall'),
  cinder: makeBarrierRecipe('cinder', 'ash-stone-wall'),
  hollow: makeBarrierRecipe('hollow', 'moss-glow-wall'),
  ridge: makeBarrierRecipe('ridge', 'sky-ridge-wall'),
};

function makeBarrierRecipe(
  biome: BarrierRecipe['biome'],
  silhouetteFamily: string,
): BarrierRecipe {
  return {
    kind: 'barrier',
    id: `${biome}-world-barrier`,
    biome,
    silhouetteFamily,
    palette: {},
    proportions: {
      mound: 1,
      shoulder: 0.72,
    },
    accessories: ['rock-clusters', 'forest-belt'],
    motionNodes: [
      { name: `${biome}-barrier`, behavior: 'wind', amplitude: 0.012, speed: 0.22, axis: 'z' },
    ],
    footprintRadius: 6,
    notes: ['Boundary barriers frame the world edge without complicating routes.'],
  };
}
