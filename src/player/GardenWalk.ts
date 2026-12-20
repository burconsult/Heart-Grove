import { Vector3, type PerspectiveCamera } from 'three';
import type { TraversalCollisionSystem } from './TraversalCollisionSystem';

type Step = { x: number; z: number; at: Vector3; cost: number; estimate: number; parent?: Step };

const stride = .6;
const neighbors = [[1,0], [0,1], [-1,0], [0,-1], [1,1], [-1,1], [-1,-1], [1,-1]];
const range = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

/** Turn a screen tap into a place on the clearing. A tap on the destination
 * itself can be above the ground (the lantern, a gate, a friend's face). */
export function gardenTap(camera: PerspectiveCamera, x: number, y: number, from: Vector3, goal?: Vector3) {
  const ray = new Vector3(x, y, .5).unproject(camera).sub(camera.position).normalize();
  if (goal) {
    const toGoal = goal.clone().sub(camera.position).setY(0);
    const distance = toGoal.dot(ray) / Math.max(.001, ray.x ** 2 + ray.z ** 2);
    const hit = camera.position.clone().addScaledVector(ray, distance);
    if (distance > 0 && distance < 27 && hit.y >= -.25 && hit.y <= 3.2 && range(hit, goal) < 1.15) {
      return { point: goal, onGoal: true };
    }
  }
  if (ray.y >= -.055) return;
  const ground = camera.position.clone().addScaledVector(ray, -camera.position.y / ray.y);
  const offset = ground.sub(from).setY(0).clampLength(0, 16);
  return { point: offset.add(from).setY(0), onGoal: false };
}

/**
 * Plan on demand, with the same swept body as walking. We want a place beside
 * the lantern, gate, keeper, etc., never a path through its solid centre.
 */
export function gardenRoute(
  traversal: TraversalCollisionSystem, start: Vector3, target: Vector3, radius: number,
  intent: 'visit' | 'tap' = 'visit',
) {
  const delta = new Vector3();
  const clear = (a: Vector3, b: Vector3) => {
    delta.set(b.x - a.x, 0, b.z - a.z);
    return range(traversal.move(a, delta), b) < .002;
  };
  const approach = (from: Vector3) => {
    const d = range(from, target);
    const goal = from.clone().lerp(target, Math.max(0, 1 - radius / Math.max(d, .001)));
    return clear(from, goal) ? goal : null;
  };
  const first = approach(start);
  if (first) return [first];

  function turnsTo(corner: Step, goal: Vector3) {
    const turns = [goal];
    while (corner.parent) {
      if (!clear(corner.parent.at, turns[turns.length - 1])) turns.push(corner.at);
      corner = corner.parent;
    }
    return turns.reverse();
  }

  // Bounded A* on a grid anchored at the gardener. A short line-of-sight
  // pass gives long, calm strides instead of steering on every grid square.
  const open: Step[] = [{ x: 0, z: 0, at: start, cost: 0, estimate: range(start, target) }];
  // A child can tap the distant hills or the middle of a tree. In that case
  // walk to the nearest safe step without searching the whole garden.
  // Leave room to circle the widest pool when the tap is on its far bank.
  const limit = intent === 'tap' ? 420 : 1200;
  let closest = open[0];
  let gap = range(start, target);
  const costs = new Map([[0, 0]]);
  const closed = new Set<number>();
  const key = (x: number, z: number) => x * 1024 + z;
  while (open.length && closed.size < limit) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i].estimate < open[best].estimate) best = i;
    const node = open[best];
    open[best] = open[open.length - 1];
    open.pop();
    const index = key(node.x, node.z);
    if (closed.has(index)) continue;
    closed.add(index);
    // Test every short approach. Check longer shortcuts periodically to avoid
    // repeatedly sweeping the whole route while working around a single wall.
    const distance = range(node.at, target);
    const goal = distance <= radius + stride * 2 || closed.size % 6 === 0
      ? approach(node.at) : null;
    if (goal) return turnsTo(node, goal);
    if (distance < gap) {
      closest = node;
      gap = distance;
    }
    for (const [dx, dz] of neighbors) {
      const x = node.x + dx, z = node.z + dz;
      const next = key(x, z);
      const cost = node.cost + stride * (dx && dz ? Math.SQRT2 : 1);
      if (closed.has(next) || cost >= (costs.get(next) ?? Infinity)) continue;
      const at = new Vector3(start.x + x * stride, start.y, start.z + z * stride);
      if (!clear(node.at, at)) continue;
      costs.set(next, cost);
      open.push({ x, z, at, cost, estimate: cost + range(at, target) * 1.15, parent: node });
    }
  }
  return intent === 'tap' && closest.parent ? turnsTo(closest, closest.at) : [];
}

/** A single voluntary walk, cancelled by direct movement. Never activates its destination. */
export class GardenWalk {
  private turns: Vector3[] = [];
  private readonly step = new Vector3();
  private closest = Infinity;
  private sinceProgress = 0;

  get active() { return this.turns.length > 0; }
  get waypoint() { return this.turns[0]; }

  start(route: Vector3[]) {
    this.turns = route;
    this.closest = Infinity;
    this.sinceProgress = 0;
  }

  stop() {
    this.turns = [];
  }

  direction(from: Vector3, delta: number): Vector3 | undefined {
    while (this.active) {
      const distance = range(from, this.waypoint);
      if (distance < .045) {
        this.turns.shift();
        this.closest = Infinity;
        this.sinceProgress = 0;
        continue;
      }
      if (distance < this.closest - .02) {
        this.closest = distance;
        this.sinceProgress = 0;
      }
      this.sinceProgress += delta;
      if (this.sinceProgress > .65) {
        this.stop();
        return;
      }
      return this.step.subVectors(this.waypoint, from).setY(0).normalize();
    }
  }
}
