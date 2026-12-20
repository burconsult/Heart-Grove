import { InstancedMesh, Line3, Scene, Vector2, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { inBasin, resolveBasin } from '../../src/player/Basin';
import { gardenRoute } from '../../src/player/GardenWalk';
import { TraversalCollisionSystem, type TraversalCollider } from '../../src/player/TraversalCollisionSystem';
import { addDeepPoolColliders } from '../../src/render/GardenPond';
import { createAlderSprings, inSpringRill, mossCrossingStones } from '../../src/render/MosslightSprings';
import { Season } from '../../src/render/Season';
import { StepGarden } from '../../src/render/StepGarden';

const obstacles: TraversalCollider[] = [];
addDeepPoolColliders(obstacles, 0, 0);
createAlderSprings(new Vector3(), obstacles);
const pools = obstacles.filter(c => c.kind === 'basin');

it('keeps boots on the shallow rim while sliding along all six irregular pools', () => {
  expect(pools).toHaveLength(6);
  for (const pool of pools) {
    const traversal = new TraversalCollisionSystem([pool]);
    const centre = new Vector3(pool.x, 1.1, pool.z);
    const rim = pool.rim.map(p => new Vector3(p.x, 1.1, p.z));
    const bank = rim.map((point, i) => new Line3(point, rim[(i + 1) % rim.length]));
    const probe = new Vector3();
    expect(inBasin(pool, centre.x, centre.z)).toBe(true);
    for (const {x,z} of pool.rim) {
      const edge = new Vector3(x, 1.1, z);
      const direction = centre.clone().sub(edge).normalize();
      const start = edge.clone().addScaledVector(direction, -.4);
      expect(inBasin(pool, start.x, start.z)).toBe(false);
      const reeds = traversal.move(start, direction.clone().multiplyScalar(.58)).clone();
      expect(reeds.distanceTo(edge)).toBeCloseTo(.18);
      const moved = traversal.move(reeds, direction.clone().multiplyScalar(.85));
      // Measure the actual shortest distance to the bank, even around a
      // sharp bend where the gardener slides off the original radial line.
      const depth = Math.min(...bank.map(edge => edge.closestPointToPoint(moved, true, probe).distanceTo(moved)));
      expect(depth).toBeLessThanOrEqual(.301);
      expect(depth).toBeGreaterThan(.18);
      expect(resolveBasin(pool, moved, .48, new Vector2())).toBeNull();
    }
    const far = traversal.move(centre.clone().setZ(pool.z + pool.halfZ + 1),
      new Vector3(0, 0, -2 * (pool.halfZ + 1)));
    // On a sloping bank a long sweep can slide past the pond's midpoint.
    // It must lose distance around the shore and never tunnel across it.
    expect(far.z).toBeGreaterThan(pool.z - pool.halfZ);
    expect(resolveBasin(pool, far, .48, new Vector2())).toBeNull();
  }
});

it('routes a tap to the dry opposite bank and keeps the stepping-stone ford open', () => {
  for (const pool of pools) {
    const traversal = new TraversalCollisionSystem([pool]);
    const start = new Vector3(pool.x, 1.1, pool.z + pool.halfZ + .7);
    const target = new Vector3(pool.x, 1.1, pool.z - pool.halfZ - .7);
    const path = gardenRoute(traversal, start, target, .08, 'tap');
    expect(path.length).toBeGreaterThan(1);
    expect(path.at(-1)!.distanceTo(target)).toBeLessThan(.09);
    for (const turn of path) {
      start.copy(traversal.move(start, turn.clone().sub(start)));
      expect(start.distanceTo(turn)).toBeLessThan(.01);
    }
  }
  const ford = mossCrossingStones[1];
  expect(inSpringRill(ford.x, ford.z)).toBe(true);
  const across = new TraversalCollisionSystem(pools.slice(4));
  const feet = new Vector3(ford.x, 1.1, ford.z + 1.8);
  expect(across.move(feet, new Vector3(0,0,-3.6)).z).toBeCloseTo(ford.z - 1.8);
});

it('leaves a ripple in water, keeps petals on dry ground and respects still mode', () => {
  const scene = new Scene();
  const season = scene.userData.season = new Season();
  const steps = new StepGarden(scene, (x,z) => x > 0 || z < -3);
  const flowers = scene.children.find(node => node instanceof InstancedMesh)!;
  steps.update(.04, new Vector3(.2,1.1,1), true, true);
  expect(season.waterStep.toArray()).toEqual([.2,1,0]);
  expect(flowers.count).toBe(0);
  steps.bloom(new Vector3(-.15,1.1,0), 1.2);
  expect(flowers.count).toBeGreaterThan(0);
  for (let i=0; i<flowers.count; i++) expect(flowers.instanceMatrix.array[i*16+12]).toBeLessThanOrEqual(0);
  steps.setReducedMotion(true);
  steps.update(.04, new Vector3(.2,1.1,0), true, true);
  expect(season.waterStep.z).toBeGreaterThan(1);
});
