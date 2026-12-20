import { Object3D, Scene, Vector3 } from 'three';
import type { TraversalCollider } from '../../player/TraversalCollisionSystem';
import type { RegionBundle } from './types';
import { applyShadowPolicy } from '../../assets/PrefabFactory';

export function buildShiftedLegacyRegion(
  scene: Scene,
  colliders: TraversalCollider[],
  offset: Vector3,
  build: () => RegionBundle,
): RegionBundle {
  const childStart = scene.children.length;
  const colliderStart = colliders.length;
  const bundle = build();

  if (offset.lengthSq() <= 0.0001) {
    for (const child of scene.children.slice(childStart)) {
      applyShadowPolicy(child);
    }
    return bundle;
  }

  for (const child of scene.children.slice(childStart)) {
    shiftObject(child, offset);
    applyShadowPolicy(child);
  }

  for (const collider of colliders.slice(colliderStart)) {
    collider.x += offset.x;
    collider.z += offset.z;
  }

  return {
    ...bundle,
    center: bundle.center.clone().add(offset),
  };
}

function shiftObject(object: Object3D, offset: Vector3): void {
  object.position.add(offset);
}
