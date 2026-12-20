import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { gardenRoute, GardenWalk, gardenTap } from '../../src/player/GardenWalk';
import { TraversalCollisionSystem } from '../../src/player/TraversalCollisionSystem';

describe('walking together', () => {
  it.each([.46, 1.6, 2.2])('aims a tap at the soil or a raised lantern in a %s aspect view', aspect => {
    const camera = new PerspectiveCamera(60, aspect, .1, 100);
    const feet = new Vector3(.1, 1.1, 8);
    const goal = new Vector3(-1, 0, 3);
    camera.position.set(0, 3.3, 13);
    camera.lookAt(0, 1.4, 5);
    camera.updateMatrixWorld();
    const tap = (point: Vector3) => {
      const { x, y } = point.clone().project(camera);
      return gardenTap(camera, x, y, feet, goal);
    };
    const soil = new Vector3(1.8, 0, 5);
    expect(tap(soil)!.point.distanceTo(soil)).toBeLessThan(.001);
    expect(tap(goal.clone().setY(1.6))?.onGoal).toBe(true);
    expect(tap(new Vector3(0, 8, 0))).toBeUndefined();
    expect(tap(new Vector3(10, 0, -26))!.point.distanceTo(feet.clone().setY(0))).toBeCloseTo(16);
  });

  it('stops outside the flower bed, including when the gardener is already there', () => {
    const start = new Vector3(0, 1.1, 8);
    const bed = new Vector3(0, 0, 0);
    const system = new TraversalCollisionSystem([{ kind: 'circle', x: 0, z: 0, radius: 1 }]);
    const first = gardenRoute(system, start, bed, 2.25);
    expect(first).toHaveLength(1);
    expect(first[0].z).toBeCloseTo(2.25);
    expect(gardenRoute(system, first[0], bed, 2.25)[0]).toEqual(first[0]);
    expect(start.z).toBe(8);
    expect(bed.z).toBe(0);
  });

  it.each([20, 30, 60, 120])('walks around trees and a slanted wall at %i fps', (fps) => {
    const system = new TraversalCollisionSystem([
      { kind: 'circle', x: 0, z: 3.5, radius: 1.2 },
      { kind: 'box', x: 0, z: -2, halfX: 2.8, halfZ: .4, rotation: .27 },
    ]);
    const feet = new Vector3(0, 1.1, 7);
    const goal = new Vector3(0, 0, -7);
    const route = gardenRoute(system, feet, goal, 1.15);
    expect(route.length).toBeGreaterThan(1);
    const walk = new GardenWalk();
    walk.start(route);
    for (let i = 0; i < fps * 8 && walk.active; i++) {
      const direction = walk.direction(feet, 1 / fps);
      if (!direction) break;
      const distance = Math.hypot(walk.waypoint.x - feet.x, walk.waypoint.z - feet.z);
      feet.copy(system.move(feet, direction.multiplyScalar(Math.min(4.368 / fps, distance))));
      expect(Math.hypot(feet.x, feet.z - 3.5)).toBeGreaterThanOrEqual(1.68);
    }
    expect(walk.active).toBe(false);
    expect(Math.hypot(goal.x - feet.x, goal.z - feet.z)).toBeLessThan(1.4);
  });

  it('stops if a moving gate closes and never forces its way through a boundary', () => {
    const system = new TraversalCollisionSystem([], 3);
    const feet = new Vector3(0, 1.1, 1);
    const walk = new GardenWalk();
    walk.start([new Vector3(0, 1.1, -1)]);
    for (let i = 0; i < 40; i++) walk.direction(feet, .025);
    expect(walk.active).toBe(false);
    expect(gardenRoute(system, feet, new Vector3(12, 0, 12), 2.25)).toEqual([]);
    walk.start([new Vector3(0, 1, 0)]);
    walk.stop();
    expect(walk.direction(feet, 1 / 60)).toBeUndefined();
  });

  it('takes a tap beyond the valley to the nearest reachable step around a tree', () => {
    const system = new TraversalCollisionSystem([{ kind: 'circle', x: 0, z: 0, radius: 1 }], 5);
    const feet = new Vector3(0, 1.1, 3);
    const hills = new Vector3(0, 0, -10);
    const route = gardenRoute(system, feet, hills, .08, 'tap');
    expect(route.length).toBeGreaterThan(1);
    for (const turn of route) {
      const step = turn.clone().sub(feet).setY(0);
      feet.copy(system.move(feet, step));
      expect(feet.distanceTo(turn)).toBeLessThan(.01);
    }
    expect(Math.abs(feet.x)).toBeLessThan(.6);
    expect(feet.z).toBeGreaterThanOrEqual(-5);
    expect(feet.z).toBeLessThan(-4.4);
  });
});
