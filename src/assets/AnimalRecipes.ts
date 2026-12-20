import type { AnimalRecipe } from './RecipeTypes';

export interface ProceduralAnimalRecipe extends AnimalRecipe {
  furColor: string;
  creamColor: string;
  eyeColor: string;
  collarColor: string;
}

export const FOX_RECIPE: ProceduralAnimalRecipe = {
  kind: 'animal',
  id: 'meadow-fox',
  species: 'fox',
  silhouetteFamily: 'kawaii-fox',
  palette: {
    body: '#f6a35a',
    accent: '#ffc57b',
    glow: '#ffd596',
    trim: '#fff0d4',
  },
  proportions: {
    head: 1.18,
    muzzle: 0.72,
    body: 1,
    tail: 1.32,
    ears: 1.08,
  },
  accessories: ['glow-collar', 'tail-band'],
  motionNodes: [
    { name: 'fox-head', behavior: 'hover', amplitude: 0.05, speed: 2.6 },
    { name: 'fox-tail-root', behavior: 'orbit', amplitude: 0.22, speed: 3.2, axis: 'y' },
    { name: 'fox-ear-left', behavior: 'talk', amplitude: 0.06, speed: 4.2 },
    { name: 'fox-ear-right', behavior: 'talk', amplitude: 0.06, speed: 4.2 },
  ],
  footprintRadius: 0.36,
  notes: [
    'Chunky head, soft cheeks, lifted tail, readable collar accent.',
  ],
  furColor: '#f6a35a',
  creamColor: '#fff0d4',
  eyeColor: '#4d3e3b',
  collarColor: '#ffc57b',
};
