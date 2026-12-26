import { MathUtils, Matrix4, Quaternion, Vector3, type Mesh, type Object3D } from 'three';
import type { GroveGuideId } from './GroveGuidePortraits';
import { surveyPoint } from './RowanSurvey';

export interface GuideArm {
  shoulder: Mesh; elbow: Mesh; hand?: Mesh; tool?: Mesh; ribbons?: number[];
}

const target = new Vector3(), tip = new Vector3(), pole = new Vector3();
const axis = new Vector3(), upper = new Vector3(), lower = new Vector3(), bone = new Vector3();
const rotation = new Quaternion(), frame = new Quaternion(), forearm = new Quaternion(), basis = new Matrix4();

/** Two rigid bones, solved in the coat's frame. The pole controls which
 * side the elbow takes on the way to the flower, ear or map. */
function reach({ shoulder, elbow }: GuideArm, end: Vector3, mix: number) {
  const a = elbow.position.length(), b = end.length();
  axis.subVectors(target, shoulder.position);
  const d = MathUtils.clamp(axis.length(), Math.abs(a - b) + .0001, a + b - .0001);
  axis.normalize();
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const along = (d*d + a*a - b*b) / (2*d);
  upper.copy(axis).multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, a*a - along*along)));
  lower.copy(axis).multiplyScalar(d).sub(upper);
  rotation.setFromUnitVectors(bone.copy(elbow.position).normalize(), upper.normalize());
  forearm.copy(rotation);
  shoulder.quaternion.slerp(rotation, mix);
  lower.applyQuaternion(rotation.invert());
  rotation.setFromUnitVectors(bone.copy(end).normalize(), lower.normalize());
  forearm.multiply(rotation);
  elbow.quaternion.slerp(rotation, mix);
}

/** Orient an open hand independently of the wrist arc. The target is an
 * actual contact point in the palm or at the end of the index finger. */
function touch(arm: GuideArm, mix: number, fingers: Vector3, back: Vector3, roll = 0) {
  const hand = arm.hand!;
  fingers.normalize().negate();
  const width = axis.crossVectors(fingers, back).normalize();
  back.crossVectors(width, fingers);
  frame.setFromRotationMatrix(basis.makeBasis(width, fingers, back));
  target.sub(tip.applyQuaternion(frame));
  reach(arm, hand.position, mix);
  // Roll around the forearm as the hand folds toward the face. Splitting
  // the turn here keeps the wrist on the same arc if a visitor interrupts.
  if (roll) {
    const axis = bone.copy(hand.position).normalize();
    arm.elbow.quaternion.multiply(rotation.setFromAxisAngle(axis, roll * mix));
    forearm.multiply(rotation.setFromAxisAngle(axis, roll));
  }
  // Express the destination in the fully solved forearm frame before
  // blending. Inverting a half-raised arm would flip a shading wrist.
  hand.quaternion.slerp(forearm.invert().multiply(frame), mix);
}

function inCoat(arm: GuideArm, point: Vector3) {
  const { shoulder, elbow } = arm;
  return point.applyQuaternion(elbow.quaternion).add(elbow.position)
    .applyQuaternion(shoulder.quaternion).add(shoulder.position);
}

const fingers = new Vector3(), back = new Vector3();

// Centre of the blossom in the flower hand, relative to the elbow.
function flower(arm: GuideArm) {
  const tool = arm.tool!;
  return tip.set(-.079, -.079, .069).applyQuaternion(tool.quaternion).add(tool.position);
}

/** Track a moving prop or face. Each gesture yields to speech, the
 * greeting and the festival hand hold. */
export function workContact(id: GroveGuideId, arms: GuideArm[], head: Object3D, work: number, trace: number) {
  if (work <= .001) return;
  const [left, right] = arms;
  if (id === 'juniper') {
    target.set(.024, .147, .215).applyQuaternion(head.quaternion).add(head.position);
    pole.set(.61, -.92, .46);
    reach(right, flower(right), work);
  } else if (id === 'rowan') {
    const chart = left.tool!;
    target.fromArray(surveyPoint(.36 + .41*trace, .45 + .21*trace, .009))
      .add(tip.set(.077, .394, -.125)).applyQuaternion(chart.quaternion).add(chart.position);
    inCoat(left, target);
    pole.set(.91, -.55, .34);
    tip.set(-.026, -.085, .002);
    touch(right, work, fingers.set(-.91, -.28, .22), back.set(0, 1, .1));
  } else if (id === 'tavi') {
    target.set(.117, .262, .219).applyQuaternion(head.quaternion).add(head.position);
    pole.set(1, -.47, .46);
    tip.set(0, -.062, 0);
    touch(right, work, fingers.set(-.84, .52, .14), back.set(.15, .54, .82), 2.15);
  } else if (id === 'ferrin') {
    target.set(.204, .191, .04).applyQuaternion(head.quaternion).add(head.position);
    pole.set(.99, -.47, .22);
    tip.set(0, -.044, 0);
    touch(right, work, fingers.set(.03, 1, -.22), back.set(.98, 0, -.22), -2.15);
  } else if (id === 'lumen') {
    const lantern = left.tool!;
    target.set(.091, -.225, .038).applyQuaternion(lantern.quaternion).add(lantern.position);
    inCoat(left, target);
    pole.set(.77, -.87, .2);
    tip.set(-.016, -.072, .002);
    touch(right, work, fingers.set(-1, -.16, .12), back.set(.16, .35, .82));
  }
}

/** A bloom held up as a greeting, two fingers at the bill of a field
 * cap, the warden's open palm. All three respect the arc of a moving head. */
export function salute(id: GroveGuideId, arm: GuideArm, head: Object3D, wave: number, flourish: number) {
  if (wave <= .001) return;
  if (id === 'juniper') {
    target.set(.279 + .055*flourish, 1.394 + .034*flourish, .295);
    pole.set(.77, -.79, .09);
    reach(arm, flower(arm), wave);
  } else if (id === 'rowan') {
    target.set(.105, .281, .2).applyQuaternion(head.quaternion).add(head.position);
    tip.set(-.02, -.084, .003);
    pole.set(1, -.37, .49);
    touch(arm, wave, fingers.set(-.72,.65,-.12), back.set(.13,.28,.95), -1.72);
  } else if (id === 'sable') {
    target.set(.304 + .031*flourish, 1.298, .309);
    tip.set(0, -.04, 0);
    pole.set(.86, -.72, .12);
    touch(arm, wave, fingers.set(.095,.96,.19), back.set(-.04,.06,-1), 1.45);
  }
}

/** Three story motifs. Juniper draws her little light in during the mist,
 * then holds it out to the gardener. Ferrin answers with his hand over his
 * heart. Sable turns his palm up to send the gardener home with the light. */
export function storyContact(id: GroveGuideId, arm: GuideArm, memory: number, joy: number, offer: number) {
  if (id === 'juniper') {
    const close = Math.max(memory, joy * .9) * (1 - offer);
    if (close > .001) {
      target.set(.055, 1.13 + .066*joy, .242);
      pole.set(.88, -.83, .12);
      reach(arm, flower(arm), close);
    }
    if (offer > .001) {
      target.set(.157, 1.31, .462);
      pole.set(.53, -.82, -.15);
      reach(arm, flower(arm), offer);
    }
  } else if (id === 'ferrin' && joy > .001) {
    target.set(.05, 1.164, .171);
    tip.set(-.009, -.064, 0);
    pole.set(.85, -.48, .23);
    touch(arm, joy, fingers.set(-.94,.28,0), back.set(.09,0,.99));
  } else if (id === 'sable' && offer > .001) {
    target.set(.153, 1.27, .387);
    tip.set(0, -.046, 0);
    pole.set(.66, -.73, -.12);
    touch(arm, offer, fingers.set(-.27,.14,.93), back.set(.08,-.98,.11), 1.74);
  }
}

/** Locate the ferrule on the sculpt, so a change of staff length cannot
 * put it above the bank or drive the end through the path. */
function plantedEnd(tool: Mesh) {
  const vertices = tool.geometry.getAttribute('position');
  let floor = Infinity, samples = 0;
  const foot = new Vector3();
  for (let i = 0; i < vertices.count; i++) floor = Math.min(floor, vertices.getY(i));
  for (let i = 0; i < vertices.count; i++) {
    if (vertices.getY(i) > floor + .002) continue;
    foot.add(tip.fromBufferAttribute(vertices, i));
    samples++;
  }
  return foot.divideScalar(samples);
}

const post = new Vector3(), palm = new Vector3();

function plant(body: Object3D, arm: GuideArm, bottom: Vector3, advance: number, up: number, incline: number) {
  const { tool, shoulder, elbow } = arm;
  // Walk the staff with the opposite foot. Reach up the pole to the grip
  // and let the shoulder yield a little when the body rises on its toes.
  post.set(-.307, .003 + .066 * up, .183 + advance);
  const x = -.282 + .28*body.position.x, z = .242 + .24*advance + .009*incline;
  const height = Math.sqrt(bottom.lengthSq() - (x-post.x)**2 - (z-post.z)**2);
  palm.set(x, post.y + height, z);
  target.copy(palm).sub(body.position).applyQuaternion(rotation.copy(body.quaternion).invert()).divide(body.scale);
  shoulder.position.y = 1.237;
  const stretch = shoulder.position.distanceTo(target) - elbow.position.length() - tool!.position.length();
  shoulder.position.y -= MathUtils.clamp(stretch + .008, 0, .054);
  pole.set(-.53, -.34, -1.33);
  reach(arm, tool!.position, 1);
  // Undo the coat's nonuniform width as well as the three joint rotations.
  post.sub(palm).applyQuaternion(rotation.copy(body.quaternion).invert()).divide(body.scale)
    .applyQuaternion(rotation.copy(shoulder.quaternion).multiply(elbow.quaternion).invert()).normalize();
  tool!.quaternion.setFromUnitVectors(bone.copy(bottom).normalize(), post);
}

/** Only the handle follows the hand. The staff has a second constraint at
 * the ground, the basket, bell and lantern swing behind a moving wrist. */
export function guideGrip(id: GroveGuideId, body: Object3D, arm: GuideArm) {
  const { shoulder, elbow, tool } = arm;
  const staff = tool && (id === 'sable' || id === 'ferrin') ? plantedEnd(tool) : null;
  const last = new Vector3();
  let initialized = false, swing = 0, drift = 0;
  return (dt: number, reduced: boolean, plantZ: number, lift: number, turn: number,
    pulse: number, sweep: number, breath: number) => {
    if (!tool) return;
    if (staff) {
      plant(body, arm, staff, plantZ, lift, breath);
      return;
    }
    if (id === 'rowan') return;
    const at = inCoat(arm, palm.copy(tool.position)).multiply(body.scale).applyQuaternion(body.quaternion).add(body.position);
    if (reduced || !initialized) {
      swing = drift = 0;
    } else if (dt > 0) {
      swing = MathUtils.damp(swing, MathUtils.clamp((at.z-last.z)*.43/dt, -.36, .36), 7, dt);
      drift = MathUtils.damp(drift, MathUtils.clamp((last.x-at.x)*.37/dt, -.31, .31), 6, dt);
    }
    last.copy(at);
    initialized = true;
    tool.quaternion.copy(body.quaternion).multiply(shoulder.quaternion).multiply(elbow.quaternion).invert();
    if (id === 'mira') {
      tool.rotateX(.21 + pulse*.51 - .21*swing);
      tool.rotateZ(.12 + .56*sweep - .32*drift);
    } else {
      tool.rotateX(swing + pulse * (id === 'ember' ? .62 : .056));
      tool.rotateZ(drift + .02*breath + .087*sweep - .094*turn);
    }
  };
}
