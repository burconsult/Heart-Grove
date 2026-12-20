import { resolveBasin, type Basin } from './Basin';
import { MathUtils, Vector2, Vector3 } from 'three';

export type TraversalCollider =
  | Basin
  | {
      kind: 'circle';
      x: number;
      z: number;
      radius: number;
    }
  | {
      kind: 'box';
      x: number;
      z: number;
      halfX: number;
      halfZ: number;
      rotation?: number;
    };

const STEP_VECTOR = new Vector3();
const MOVE_RESULT = new Vector3();
const PROBE = new Vector2();
const CLOSEST = new Vector2();
const CORRECTION = new Vector2();
const LOCAL = new Vector2();
const ROTATED = new Vector2();
const DEGENERATE_CORRECTION = new Vector2();

export class TraversalCollisionSystem {
  constructor(
    private colliders: TraversalCollider[],
    private boundsHalfExtent = 31,
    private readonly playerRadius = 0.48,
  ) {}

  configure(colliders: TraversalCollider[], boundsHalfExtent: number): void {
    this.colliders = colliders;
    this.boundsHalfExtent = boundsHalfExtent;
  }

  move(current: Vector3, desiredOffset: Vector3): Vector3 {
    const next = MOVE_RESULT.copy(current);
    if (desiredOffset.lengthSq() <= 0) {
      return next;
    }

    const stepCount = Math.max(1, Math.ceil(desiredOffset.length() / 0.28));
    STEP_VECTOR.copy(desiredOffset).multiplyScalar(1 / stepCount);

    for (let index = 0; index < stepCount; index += 1) {
      next.add(STEP_VECTOR);
      this.resolveCollisions(next);
      next.x = MathUtils.clamp(next.x, -this.boundsHalfExtent, this.boundsHalfExtent);
      next.z = MathUtils.clamp(next.z, -this.boundsHalfExtent, this.boundsHalfExtent);
    }

    return next;
  }

  private resolveCollisions(position: Vector3): void {
    for (let pass = 0; pass < 4; pass += 1) {
      let adjusted = false;

      for (const collider of this.colliders) {
        const correction =
          collider.kind === 'circle'
            ? this.resolveCircle(position, collider)
            : collider.kind === 'basin'
              ? resolveBasin(collider, position, this.playerRadius, CORRECTION)
              : this.resolveBox(position, collider);

        if (!correction) {
          continue;
        }

        position.x += correction.x;
        position.z += correction.y;
        adjusted = true;
      }

      if (!adjusted) {
        break;
      }
    }
  }

  private resolveCircle(
    position: Vector3,
    collider: Extract<TraversalCollider, { kind: 'circle' }>,
  ): Vector2 | null {
    PROBE.set(position.x - collider.x, position.z - collider.z);
    const expandedRadius = collider.radius + this.playerRadius;
    const distanceSq = PROBE.lengthSq();
    if (distanceSq >= expandedRadius * expandedRadius) {
      return null;
    }

    const distance = Math.sqrt(distanceSq);
    if (distance <= 0.0001) {
      return DEGENERATE_CORRECTION.set(expandedRadius, 0);
    }

    return PROBE.multiplyScalar((expandedRadius - distance + 0.001) / distance);
  }

  private resolveBox(
    position: Vector3,
    collider: Extract<TraversalCollider, { kind: 'box' }>,
  ): Vector2 | null {
    LOCAL.set(position.x - collider.x, position.z - collider.z);
    const expandedHalfX = collider.halfX + this.playerRadius;
    const expandedHalfZ = collider.halfZ + this.playerRadius;

    if (collider.rotation) {
      // Reject distant sections of the winding garden boundary before doing
      // trigonometry. This also keeps long route checks cheap on a phone.
      if (LOCAL.lengthSq() > expandedHalfX ** 2 + expandedHalfZ ** 2) return null;
      LOCAL.rotateAround(CLOSEST.set(0, 0), -collider.rotation);
    }

    if (
      Math.abs(LOCAL.x) > expandedHalfX ||
      Math.abs(LOCAL.y) > expandedHalfZ
    ) {
      return null;
    }

    const overlapX = expandedHalfX - Math.abs(LOCAL.x);
    const overlapZ = expandedHalfZ - Math.abs(LOCAL.y);

    if (overlapX < overlapZ) {
      CORRECTION.set(LOCAL.x < 0 ? -overlapX - 0.001 : overlapX + 0.001, 0);
    } else {
      CORRECTION.set(0, LOCAL.y < 0 ? -overlapZ - 0.001 : overlapZ + 0.001);
    }

    if (collider.rotation) {
      ROTATED.copy(CORRECTION).rotateAround(CLOSEST.set(0, 0), collider.rotation);
      return ROTATED;
    }

    return CORRECTION;
  }
}
