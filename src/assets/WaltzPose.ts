import { MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { waltzFoot, type WaltzStep } from '../content/waltzSteps';

// Scratch vectors used only for the duration of one two-bone solve.
const target = new Vector3(), bone = new Vector3(), pole = new Vector3();
const upper = new Vector3(), lower = new Vector3(), axis = new Vector3();
const inverse = new Quaternion(), rotation = new Quaternion();

/** Swing two links of fixed length toward a shared mark. Choosing the
 * bending plane keeps elbows outside the frame and knees over the toes. */
function reach(first: Object3D, second: Object3D, tip: Vector3, mix: number) {
  const a = second.position.length(), b = tip.length();
  axis.subVectors(target, first.position);
  const distance = MathUtils.clamp(axis.length(), Math.abs(a - b) + .0001, a + b - .0001);
  axis.normalize();
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const along = (distance * distance + a * a - b * b) / (2 * distance);
  upper.copy(axis).multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
  lower.copy(axis).multiplyScalar(distance).sub(upper);
  rotation.setFromUnitVectors(bone.copy(second.position).normalize(), upper.normalize());
  first.quaternion.slerp(rotation, mix);
  lower.applyQuaternion(rotation.invert());
  rotation.setFromUnitVectors(bone.copy(tip).normalize(), lower.normalize());
  second.quaternion.slerp(rotation, mix);
}

const palm = new Vector3();

export function holdHands(step: WaltzStep, side: number, torso: Object3D, arm: Object3D, elbow: Object3D,
  ground: number, scale: number) {
  if (!step.hold) return;
  const guide = step.role === 'juniper';
  const outside = guide ? side : -side;
  // Each dancer faces the other. Their palms meet halfway between them,
  // one hand a little higher than the other. Take out the torso's lean.
  target.set(side * (.299 + .011 * step.twirl),
    1.184 + .053 * outside + .048 * step.rise + .034 * step.sway * outside - ground,
    Math.min(.351, step.radius - .022));
  target.divideScalar(scale).sub(torso.position).applyQuaternion(inverse.copy(torso.quaternion).invert()).divide(torso.scale);
  if (guide) palm.set(side * .017, -.191, .117);
  else palm.set(side * .008, -.218, .01);
  pole.set(side * .66, -1, -.09);
  reach(arm, elbow, palm, step.hold);
}

/** A low first step, then a rise over the balls of the feet. The boot sole
 * extends .146 forward from the ankle, so lift its heel about the toe. */
export function stepBoot(step: WaltzStep, side: number, thigh: Object3D, knee: Object3D, ankle: Object3D,
  ground: number) {
  const foot = waltzFoot(step, side, Math.abs(thigh.position.x));
  const pitch = .22 * step.rise + .09 * foot.lift;
  const bottom = .078 * Math.cos(pitch) + .146 * Math.sin(pitch);
  placeBoot(thigh, knee, ankle, thigh.position.x + foot.side, bottom - ground + .05 * foot.lift,
    foot.forward, pitch, .12 * side);
}

/** Share the same two-link leg and boot sole in free movement and the reel. */
export function placeBoot(thigh: Object3D, knee: Object3D, ankle: Object3D,
  x: number, y: number, z: number, pitch: number, outward: number) {
  target.set(x, y, z);
  pole.set(outward, 0, 1);
  reach(thigh, knee, ankle.position, 1);
  ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert();
  ankle.rotateX(pitch);
}

/** Guide the gardener's palm to a mark relative to her coat. Keep the elbow
 * to the outside of the body, even as a hand folds up to the heart. */
export function guidePalm(side: number, arm: Object3D, elbow: Object3D,
  x: number, y: number, z: number, mix: number) {
  if (mix <= 0) return;
  target.set(x, y, z);
  palm.set(side * .008, -.218, .01);
  pole.set(side * .73, -1, .08);
  reach(arm, elbow, palm, mix);
}
