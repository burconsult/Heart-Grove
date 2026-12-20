import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { TraversalCollisionSystem, type TraversalCollider } from '../../src/player/TraversalCollisionSystem';
import { addGardenBoundary, createValleyTerrain, gardenBoundary } from '../../src/render/ValleyTerrain';
import type { GameSceneId } from '../../src/render/regions/types';

const worlds: GameSceneId[] = [
  'hub',
  'sunken_garden',
  'cinder_meadow',
  'mosslight_hollow',
  'cloudmill_ridge',
];

describe('the rim of the playable gardens', () => {
  it('keeps a sprinting gardener on the walkable side, including the joins between segments', () => {
    for (const id of worlds) {
      const colliders: TraversalCollider[] = [];
      addGardenBoundary(colliders, id, -24, 26);
      const traversal = new TraversalCollisionSystem(colliders, 64);
      for (let i = 0; i < 96; i++) {
        const a = (i * 2 * Math.PI) / 96,
          dx = Math.cos(a),
          dz = Math.sin(a);
        const radius = gardenBoundary(id, a);
        const start = new Vector3(-24 + dx * (radius - 1.3), 1.1, 26 + dz * (radius - 1.3));
        const end = traversal.move(start, new Vector3(dx * 6, 0, dz * 6));
        const angleAfterSliding = Math.atan2(end.z - 26, end.x + 24);
        expect(Math.hypot(end.x + 24, end.z - 26)).toBeLessThan(gardenBoundary(id, angleAfterSliding));
      }
    }
  });
  it('grounds rocks and roots on the actual mesh from the clearing into the distant hills', () => {
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    for (const id of worlds) {
      const terrain = createValleyTerrain(id);
      const material = new MeshBasicMaterial();
      const mesh = new Mesh(terrain.geo, [material, material]);
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4 + 0.423,
          r = gardenBoundary(id, a) - 2.25 + (i % 12) * 3.43;
        const x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        ray.ray.origin.set(x, 20, z);
        const hit = ray.intersectObject(mesh, false)[0];
        expect(hit).toBeDefined();
        expect(terrain.heightAt(x, z)).toBeCloseTo(hit.point.y, 4);
      }
      terrain.geo.dispose();
      material.dispose();
    }
  });
});
