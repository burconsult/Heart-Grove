import type { Object3D, Vector3 } from 'three';
import type { AudioManager } from '../audio/AudioManager';
import type { BloomReactionSystem } from '../render/BloomReactionSystem';
import type { DialoguePanel } from '../ui/DialoguePanel';
import type { Hud } from '../ui/Hud';
import type { WorldState } from '../world/WorldState';
import type { GameSceneId } from '../render/regions/types';

export interface InteractionContext {
  /** Live visitor position for a creature turning to meet an offered hand. */
  visitor?: Readonly<Vector3>;
  offeredFlower?(): Readonly<Vector3> | null;
  world: WorldState;
  bloom: BloomReactionSystem;
  audio: AudioManager;
  dialogue: DialoguePanel;
  hud: Hud;
  afterRepair(reply: () => void): void;
  recordCreatureInteraction(creatureId: string): void;
  visitBloomArch(): void;
  beginSceneTransition(sceneId: GameSceneId): void;
}

/** Metres of the scene to keep in view and an optional front-facing angle. */
export interface RestorationView {
  width: number;
  height: number;
  front?: number;
  elevation?: number;
}

export interface Interactable {
  kind?: 'animal' | 'pickup' | 'task' | 'gate';
  id: string;
  object: Object3D;
  isActive(world: WorldState): boolean;
  getPrompt(world: WorldState): string | null;
  interact(context: InteractionContext): void;
  getFocusTarget?(): Vector3 | null;
  getFocusStrength?(): number;
  getRestorationFocus?(): Vector3;
  restorationView?: RestorationView;
  update?(elapsed: number): void;
}
