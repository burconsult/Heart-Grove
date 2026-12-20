export type RecipePaletteSlot =
  | 'body'
  | 'skin'
  | 'accent'
  | 'glow'
  | 'hair'
  | 'trim'
  | 'boot'
  | 'bark'
  | 'leaf'
  | 'flower'
  | 'stone'
  | 'moss'
  | 'earth'
  | 'metal';

export interface RecipeMotionNode {
  name: string;
  behavior: 'flutter' | 'hover' | 'talk' | 'wind' | 'glow' | 'orbit';
  amplitude: number;
  speed: number;
  axis?: 'x' | 'y' | 'z';
}

export interface RecipeBase {
  id: string;
  silhouetteFamily: string;
  palette: Partial<Record<RecipePaletteSlot, string>>;
  proportions: Record<string, number>;
  accessories: string[];
  motionNodes: RecipeMotionNode[];
  footprintRadius: number;
  notes: string[];
}

export interface CharacterRecipe extends RecipeBase {
  kind: 'character';
  role: 'player' | 'npc';
  posture: 'sprite' | 'anchored' | 'winded' | 'mossy' | 'uplifted';
  eyeShape: 'round' | 'soft' | 'wide' | 'bright';
  blushColor: string;
}

export interface AnimalRecipe extends RecipeBase {
  kind: 'animal';
  species: 'fox';
}

export interface PropRecipe extends RecipeBase {
  kind: 'prop';
}

export interface LandmarkRecipe extends RecipeBase {
  kind: 'landmark';
}

export interface BarrierRecipe extends RecipeBase {
  kind: 'barrier';
  biome: 'grove' | 'garden' | 'cinder' | 'hollow' | 'ridge';
}
