import { Vector3 } from 'three';
import type { TraversalCollisionSystem } from '../player/TraversalCollisionSystem';

/** Try the straight line first, then fan out on either side using the gardener's own footprint.
 * Keep the last successful side around broad obstacles so the moth doesn't switch back and forth. */
export class EchoBearing {
  private readonly step = new Vector3();
  private readonly previous = new Vector3(Infinity, 0, Infinity);
  private side = 1;
  private turn = 0;

  constructor(private readonly traversal: TraversalCollisionSystem) {}

  toward(from: Vector3, target: Vector3): number {
    const dx = target.x - from.x, dz = target.z - from.z;
    const distance = Math.hypot(dx, dz);
    const direct = Math.atan2(dx, -dz);
    // The last few metres are interaction range. A gate itself has a solid footprint.
    if (distance <= 3.2) return direct;
    if (this.previous.distanceToSquared(from) < 0.09) return direct + this.turn;
    this.previous.copy(from);
    const reach = Math.min(3.6, distance - 2.5);
    for (const arc of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
      const turn = this.side * arc * Math.PI / 8;
      const heading = direct + turn;
      this.step.set(Math.sin(heading) * reach, 0, -Math.cos(heading) * reach);
      const end = this.traversal.move(from, this.step);
      if (Math.hypot(end.x - from.x - this.step.x, end.z - from.z - this.step.z) > 0.09) continue;
      this.turn = turn;
      if (turn !== 0) this.side = Math.sign(turn);
      return heading;
    }
    this.turn = 0;
    return direct;
  }
}
