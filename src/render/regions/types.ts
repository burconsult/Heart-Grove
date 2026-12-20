import type { WaterTest } from '../WaterSteps';
import type { Mesh, PerspectiveCamera, Scene, Vector3 } from 'three';
import type { AudioManager } from '../../audio/AudioManager';
import type { Interactable } from '../../entities/Interactable';
import type { NPC } from '../../entities/NPC';
import type { ElevationSurface } from '../../player/ElevationSurface';
import type { TraversalCollider } from '../../player/TraversalCollisionSystem';
import type { RegionSnapshot } from '../../world/types';

export type GameSceneId =
  | 'hub'
  | 'sunken_garden'
  | 'cinder_meadow'
  | 'mosslight_hollow'
  | 'cloudmill_ridge';

export type SceneRuntimeId = GameSceneId;

export interface RegionBundle {
  center: Vector3;
  apply(snapshot: RegionSnapshot): void;
  tick?(elapsed: number): void;
}

export interface SceneRuntime {
  setAwakening?(progress: number): void;
  pulse?(at: Vector3): void;
  setJourneyScene?(phase: import('../GroveJourney').GroveJourneyPhase): void;
  id: SceneRuntimeId;
  scene: Scene;
  interactables: Interactable[];
  npcs: NPC[];
  boundsHalfExtent: number;
  spawnPoint: Vector3;
  defaultSpawn: Vector3;
  spawnFacingYaw?: number;
  portalSurfaces: Mesh[];
  colliders: TraversalCollider[];
  elevationSurfaces: ElevationSurface[];
  waterAt?: WaterTest;
  applyRegion(regionId: string, snapshot: RegionSnapshot, gardener?: Vector3): void;
  setActiveRegion?(regionId: string): void;
  getActiveRegionId(position: Vector3): string;
  tick(
    delta: number,
    elapsed: number,
    camera: PerspectiveCamera,
    audio?: AudioManager,
    gardener?: Vector3,
  ): void;
  dispose?(): void;
}
