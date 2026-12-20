import { Vector3 } from 'three';
import type { CharacterRecipe } from './RecipeTypes';

export type CharacterVariant =
  | 'player'
  | 'ferrin'
  | 'ember'
  | 'lumen'
  | 'tavi'
  | 'juniper'
  | 'rowan'
  | 'mira'
  | 'sable';

interface CharacterBuildProfile {
  coatColor: string;
  skinColor: string;
  bootColor: string;
  hairColor: string;
  defaultAccent: string;
  bodyScaleY: number;
  hemScaleY: number;
  headScaleY: number;
  armSpread: number;
  hairVolume: number;
  mantleScaleY: number;
  crestOffset: Vector3;
}

interface CharacterMotionProfile {
  swaySpeed: number;
  bodyLift: number;
  bodyTilt: number;
  accessoryTilt: number;
  turnAmount: number;
  talkSpeed: number;
  talkLift: number;
}

export interface ProceduralCharacterRecipe extends CharacterRecipe {
  build: CharacterBuildProfile;
  motion: CharacterMotionProfile;
}

const FAIRY_BUILD: CharacterBuildProfile = {
  coatColor: '#f7ecff',
  skinColor: '#f8dfc6',
  bootColor: '#877894',
  hairColor: '#f2bedb',
  defaultAccent: '#8de3d0',
  bodyScaleY: 0.98,
  hemScaleY: 1.02,
  headScaleY: 1.08,
  armSpread: 0.18,
  hairVolume: 0.82,
  mantleScaleY: 0.9,
  crestOffset: new Vector3(0, 1.88, 0.16),
};

const FAIRY_MOTION: CharacterMotionProfile = {
  swaySpeed: 1.9,
  bodyLift: 0.026,
  bodyTilt: 0.04,
  accessoryTilt: 0.08,
  turnAmount: 0.06,
  talkSpeed: 5.8,
  talkLift: 0.03,
};

export const CHARACTER_RECIPES: Record<CharacterVariant, ProceduralCharacterRecipe> = {
  player: {
    kind: 'character',
    id: 'player-fairy',
    role: 'player',
    silhouetteFamily: 'chibi-fairy',
    posture: 'sprite',
    eyeShape: 'bright',
    blushColor: '#f8b8cf',
    palette: {
      body: '#f7ecff',
      skin: '#f8dfc6',
      hair: '#f2bedb',
      accent: '#8de3d0',
      glow: '#dffbff',
      boot: '#877894',
    },
    proportions: {
      head: 1.28,
      torso: 0.88,
      limbs: 0.78,
      wings: 1.18,
    },
    accessories: ['halo', 'petal-skirt', 'motes', 'wing-ribbons'],
    motionNodes: [
      { name: 'fairy-head', behavior: 'hover', amplitude: 0.03, speed: 2.8 },
      { name: 'fairy-wing-left', behavior: 'flutter', amplitude: 0.42, speed: 14, axis: 'y' },
      { name: 'fairy-wing-right', behavior: 'flutter', amplitude: 0.42, speed: 14, axis: 'y' },
      { name: 'fairy-glow', behavior: 'glow', amplitude: 0.08, speed: 5.2 },
    ],
    footprintRadius: 0.38,
    notes: [
      'Youngest and brightest silhouette in the cast.',
      'Round face, soft skirt, luminous wing grammar.',
    ],
    build: FAIRY_BUILD,
    motion: FAIRY_MOTION,
  },
  ferrin: makeNpcRecipe(
    'ferrin',
    'anchored',
    'soft',
    '#e8bf95',
    {
      coatColor: '#d8d6b7',
      skinColor: '#f1ddb9',
      bootColor: '#675848',
      hairColor: '#6e5f4f',
      defaultAccent: '#ffd18f',
      bodyScaleY: 1.06,
      hemScaleY: 0.88,
      headScaleY: 1.02,
      armSpread: 0.14,
      hairVolume: 0.76,
      mantleScaleY: 0.78,
      crestOffset: new Vector3(-0.2, 1.86, 0.14),
    },
    {
      swaySpeed: 1.1,
      bodyLift: 0.02,
      bodyTilt: 0.03,
      accessoryTilt: 0.05,
      turnAmount: 0.04,
      talkSpeed: 4.6,
      talkLift: 0.02,
    },
    ['reed-hat', 'channel-staff', 'water-filigree'],
    ['Grounded tidal silhouette with broad apron layers.'],
  ),
  ember: makeNpcRecipe(
    'ember',
    'winded',
    'wide',
    '#f5b39a',
    {
      coatColor: '#f2d2af',
      skinColor: '#f6dfbf',
      bootColor: '#7a5342',
      hairColor: '#7a4f43',
      defaultAccent: '#ffb56c',
      bodyScaleY: 0.98,
      hemScaleY: 1.06,
      headScaleY: 1.04,
      armSpread: 0.2,
      hairVolume: 0.82,
      mantleScaleY: 0.92,
      crestOffset: new Vector3(0.18, 1.78, 0.16),
    },
    {
      swaySpeed: 1.8,
      bodyLift: 0.028,
      bodyTilt: 0.05,
      accessoryTilt: 0.08,
      turnAmount: 0.06,
      talkSpeed: 6.2,
      talkLift: 0.038,
    },
    ['ribbon-sash', 'fox-bell', 'warm-cloak'],
    ['Breezier silhouette with ember ribbons and light asymmetry.'],
  ),
  lumen: makeNpcRecipe(
    'lumen',
    'mossy',
    'round',
    '#cfe3bc',
    {
      coatColor: '#d4ebdd',
      skinColor: '#f1e6cf',
      bootColor: '#536457',
      hairColor: '#4d5b4c',
      defaultAccent: '#8ff0b2',
      bodyScaleY: 1,
      hemScaleY: 1.02,
      headScaleY: 1.1,
      armSpread: 0.12,
      hairVolume: 0.9,
      mantleScaleY: 1,
      crestOffset: new Vector3(0.04, 1.88, 0.2),
    },
    {
      swaySpeed: 1.3,
      bodyLift: 0.026,
      bodyTilt: 0.032,
      accessoryTilt: 0.06,
      turnAmount: 0.04,
      talkSpeed: 4.8,
      talkLift: 0.03,
    },
    ['spore-lantern', 'mooncap-vial', 'luminous-hood'],
    ['Soft sanctuary silhouette with layered hood and spore lights.'],
  ),
  tavi: makeNpcRecipe(
    'tavi',
    'uplifted',
    'bright',
    '#efc8c7',
    {
      coatColor: '#d7deee',
      skinColor: '#f3dfc0',
      bootColor: '#5f6679',
      hairColor: '#5b6274',
      defaultAccent: '#b0d6ff',
      bodyScaleY: 0.96,
      hemScaleY: 0.84,
      headScaleY: 0.98,
      armSpread: 0.22,
      hairVolume: 0.7,
      mantleScaleY: 0.76,
      crestOffset: new Vector3(0.22, 1.8, 0.12),
    },
    {
      swaySpeed: 2,
      bodyLift: 0.022,
      bodyTilt: 0.06,
      accessoryTilt: 0.1,
      turnAmount: 0.07,
      talkSpeed: 6.4,
      talkLift: 0.034,
    },
    ['kite-harness', 'pennant-scarf', 'ridge-cap'],
    ['Lifted, upward-facing silhouette built around sail shapes.'],
  ),
  juniper: makeNpcRecipe(
    'juniper',
    'anchored',
    'round',
    '#f0b2c4',
    {
      coatColor: '#efe1cd',
      skinColor: '#f5dec7',
      bootColor: '#6c5948',
      hairColor: '#8c6d58',
      defaultAccent: '#ffb5c6',
      bodyScaleY: 1.02,
      hemScaleY: 1.1,
      headScaleY: 1.02,
      armSpread: 0.16,
      hairVolume: 0.74,
      mantleScaleY: 0.86,
      crestOffset: new Vector3(0.18, 1.84, 0.15),
    },
    {
      swaySpeed: 1.5,
      bodyLift: 0.024,
      bodyTilt: 0.04,
      accessoryTilt: 0.06,
      turnAmount: 0.05,
      talkSpeed: 5.2,
      talkLift: 0.03,
    },
    ['festival-basket', 'petal-sash', 'welcome-lantern'],
    ['Warm host silhouette with petal hem and blossom accessories.'],
  ),
  rowan: makeNpcRecipe(
    'rowan',
    'uplifted',
    'soft',
    '#d5dba9',
    {
      coatColor: '#dde7d6',
      skinColor: '#f3dfc3',
      bootColor: '#596150',
      hairColor: '#5f5b46',
      defaultAccent: '#a1f1c4',
      bodyScaleY: 1,
      hemScaleY: 0.9,
      headScaleY: 1,
      armSpread: 0.12,
      hairVolume: 0.68,
      mantleScaleY: 0.72,
      crestOffset: new Vector3(-0.18, 1.8, 0.18),
    },
    {
      swaySpeed: 1.35,
      bodyLift: 0.018,
      bodyTilt: 0.028,
      accessoryTilt: 0.05,
      turnAmount: 0.08,
      talkSpeed: 4.4,
      talkLift: 0.022,
    },
    ['compass-satchel', 'route-map', 'path-staff'],
    ['Leafier, map-forward silhouette with lighter upper body.'],
  ),
  mira: makeNpcRecipe(
    'mira',
    'mossy',
    'wide',
    '#eab5da',
    {
      coatColor: '#dce8f5',
      skinColor: '#f6e1ca',
      bootColor: '#5d6275',
      hairColor: '#6b6679',
      defaultAccent: '#94ddff',
      bodyScaleY: 0.98,
      hemScaleY: 1.04,
      headScaleY: 1.04,
      armSpread: 0.17,
      hairVolume: 0.78,
      mantleScaleY: 0.88,
      crestOffset: new Vector3(0.14, 1.86, 0.16),
    },
    {
      swaySpeed: 1.7,
      bodyLift: 0.026,
      bodyTilt: 0.044,
      accessoryTilt: 0.09,
      turnAmount: 0.06,
      talkSpeed: 5.8,
      talkLift: 0.032,
    },
    ['ribbon-spool', 'archive-wand', 'memory-braids'],
    ['Curated ceremonial silhouette with hanging ribbon loops.'],
  ),
  sable: makeNpcRecipe(
    'sable',
    'anchored',
    'soft',
    '#d8c0a1',
    {
      coatColor: '#e9dfd2',
      skinColor: '#efdcc1',
      bootColor: '#584a42',
      hairColor: '#544945',
      defaultAccent: '#ffe38d',
      bodyScaleY: 1.08,
      hemScaleY: 0.86,
      headScaleY: 0.98,
      armSpread: 0.1,
      hairVolume: 0.7,
      mantleScaleY: 0.74,
      crestOffset: new Vector3(-0.14, 1.88, 0.14),
    },
    {
      swaySpeed: 1.05,
      bodyLift: 0.016,
      bodyTilt: 0.024,
      accessoryTilt: 0.04,
      turnAmount: 0.03,
      talkSpeed: 4.2,
      talkLift: 0.024,
    },
    ['archkey', 'threshold-staff', 'ward-ribbon'],
    ['Guardian silhouette with firmer stance and threshold motifs.'],
  ),
};

export function getCharacterRecipe(variant: CharacterVariant): ProceduralCharacterRecipe {
  return CHARACTER_RECIPES[variant];
}

function makeNpcRecipe(
  id: Exclude<CharacterVariant, 'player'>,
  posture: ProceduralCharacterRecipe['posture'],
  eyeShape: ProceduralCharacterRecipe['eyeShape'],
  blushColor: string,
  build: CharacterBuildProfile,
  motion: CharacterMotionProfile,
  accessories: string[],
  notes: string[],
): ProceduralCharacterRecipe {
  return {
    kind: 'character',
    id,
    role: 'npc',
    silhouetteFamily: 'chibi-fairy',
    posture,
    eyeShape,
    blushColor,
    palette: {
      body: build.coatColor,
      skin: build.skinColor,
      hair: build.hairColor,
      accent: build.defaultAccent,
      glow: build.defaultAccent,
      boot: build.bootColor,
    },
    proportions: {
      head: posture === 'mossy' ? 1.18 : 1.12,
      torso: posture === 'uplifted' ? 0.84 : 0.92,
      limbs: posture === 'anchored' ? 0.82 : 0.78,
      accessories: 1,
    },
    accessories,
    motionNodes: [
      { name: 'npc-head', behavior: 'hover', amplitude: 0.04, speed: motion.swaySpeed },
      { name: 'npc-accessory-root', behavior: 'talk', amplitude: motion.accessoryTilt, speed: motion.talkSpeed },
      { name: 'npc-speaker-marker', behavior: 'glow', amplitude: 0.08, speed: motion.talkSpeed },
    ],
    footprintRadius: 0.4,
    notes,
    build,
    motion,
  };
}
