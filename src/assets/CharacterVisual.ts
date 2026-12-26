import type { ElevationSurface, Footing } from '../player/ElevationSurface';
import type { VoicePose } from '../audio/SpeechMotion';
import type { Group, Mesh, Vector3 } from 'three';
import type { ReelPlayhead } from '../content/festivalReel';
import type { RegionStage } from '../world/types';

export type GardenerGesture = 'greet' | 'offer' | 'tend' | 'pulse' | 'dance' | 'kindle' | 'bloom' | 'arrive' | 'farewell';

export interface CharacterGaze {
  yaw: number;
  pitch: number;
}

export interface GuideFocus {
  mood: 'listening' | 'memory' | 'wonder' | 'reunion';
  /** Eyes lead the turn. Angles are in radians, the other cues are amounts. */
  turn?: number;
  bow?: number;
  offer?: number;
  shut?: number;
  dim?: number;
}

export interface GuideBust {
  head: Mesh;
  clothes: Mesh[];
}

export interface GardenerCharacterVisual {
  readonly bust?: GuideBust;
  group: Group;
  setAccent(color: string): void;
  /** Fraction of local repairs, when available, distinguishes the two awakening steps. */
  applyStage(stage: RegionStage, restoration?: number): void;
  setSpeaking(active: boolean, speech?: VoicePose): void;
  startReel?(playhead: ReelPlayhead): void;
  setAttention?(yaw: number, proximity: number, reducedMotion: boolean, focus?: GuideFocus): void;
  updateMotion(
    elapsed: number,
    movementRatio: number,
    grounded: boolean,
    sprinting: boolean,
    gaze?: Readonly<CharacterGaze>,
    stride?: number, greeting?: number,
  ): void;
}

/** Actual displacement and height after traversal, also used for landing poses. */
export interface GardenerTravel {
  x: number;
  z: number;
  yaw: number;
  up: number;
  clearance: number;
  bloomLeap: boolean;
  voiceTime?: number;
  level?: number;
  surfaces?: readonly ElevationSurface[];
}

/** World-space sole contact. Valid for one simulation tick. */
export interface Footfall {
  x: number;
  z: number;
  side: number;
  level?: number;
  footing?: Footing;
}

export interface PlayerCharacterVisual extends Omit<GardenerCharacterVisual, 'updateMotion'> {
  readonly footfall: Readonly<Footfall> | null;
  /** The centre of the open flower, in world space for this frame. */
  offeredFlower(): Readonly<Vector3> | null;
  updateMotion(
    elapsed: number, movementRatio: number, grounded: boolean, sprinting: boolean,
    gaze?: Readonly<CharacterGaze>, travel?: Readonly<GardenerTravel>,
  ): void;
  setRestoredWorlds(count: number, mask?: number): void;
  setSpark(lit: boolean, source?: Vector3): void;
  sparkPosition(): Vector3;
  playGesture(gesture: GardenerGesture | null, playhead?: ReelPlayhead): void;
  setReducedMotion(reduced: boolean): void;
}
