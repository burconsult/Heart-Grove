import { MathUtils } from 'three';
import { waltzFoot, type WaltzStep } from '../content/waltzSteps';
import { restingStride } from './GuideCloth';
import type { GroveGuideId } from './GroveGuidePortraits';

// One stride is two steps. Rounds accumulate the actual distance travelled,
// so a pause to talk, a slow start or a shorter route changes the cadence.
export const strideRadiansPerMetre = 10.7;
const tau = 2 * Math.PI;
const support = .58;
const smooth = MathUtils.smoothstep;

function stridePhase(phase: number, foot: number) {
  return (phase / tau + foot * .5) % 1;
}

// While planted the boot travels backwards by exactly the distance the
// body moves. A smooth return takes the unloaded shoe to its next contact.
function advance(t: number) {
  return support*.5 - t + smooth(t, support, 1);
}

export function guideSteps(id: GroveGuideId, feet: number[], scale: number) {
  const stride = tau / (strideRadiansPerMetre * scale);
  const offset = restingStride(id);
  const pair = id === 'ember' || id === 'mira';
  // At rest the forward shoe is already planted. Take the first, shorter
  // step from the actual stance, without sliding either shoe into a cycle.
  const start = .5 + support*.5 - offset / stride;
  const landing = new Float32Array(8);
  let lastAngle: number | undefined, origin = 0, moving = false, first = 0, stop = 1;
  let travel = 0, speed = 0, pivot = 0, turning = 0, lastCaneLift = 0;
  return (dt: number, walk: number, angle: number, yawSpeed: number, reduced: boolean,
    sway: number, step?: WaltzStep) => {
    if (reduced || step) {
      feet.fill(0);
      // Keep Juniper's world marks in phase with the gardener.
      if (step) for (let i = 0; i < 2; i++) {
        const foot = waltzFoot(step, i ? 1 : -1, .108);
        feet[i] = .91 * step.rise + .57 * foot.lift;
        feet[2+i*3] = foot.side;
        feet[3+i*3] = .052 * foot.lift;
        feet[4+i*3] = foot.forward;
      }
      lastAngle = angle;
      moving = false;
      stop = 1;
      speed = travel = turning = lastCaneLift = 0;
      return { drive: 0, weight: 0, rise: 0, pace: 0, turning: 0, plant: 0, caneLift: 0 };
    }

    if (walk > 0) {
      if (!moving) origin = lastAngle ?? angle;
      moving = true;
      stop = 0;
    } else if (moving) {
      // A greeting can interrupt either foot. Land the raised foot first,
      // then bring the other shoe back under the coat on a short arc.
      moving = false;
      first = feet[3] + .03*feet[0] < feet[6] + .03*feet[1] ? 1 : 0;
      landing.set(feet);
    } else stop = Math.min(1, stop + dt);
    lastAngle = angle;
    const cycles = Math.max(0, (angle - origin) / tau);
    const phase = tau * (start + cycles);
    speed = MathUtils.damp(speed, walk, 11, dt);
    travel = MathUtils.damp(travel, smooth(walk, .01, .36), 13, dt);
    turning = MathUtils.damp(turning, MathUtils.clamp(yawSpeed * .36, -1, 1), 12, dt);
    pivot += Math.abs(yawSpeed) * dt * 3.55;
    const swivel = Math.abs(turning) * smooth(stop,.28,.62);
    let plant = 0, caneLift = 0;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const j = 2+i*3;
      let heel = 0, out = 0, lift = 0, forward = 0;
      if (moving) {
        const t = stridePhase(phase, i);
        const opening = i === 0 && cycles < 1 - start;
        const recovery = opening ? smooth(cycles,0,1-start) : smooth(t,support,1);
        const swing = Math.sin(Math.PI * recovery);
        const push = opening ? .73*swing : smooth(t,.44,.62) * (1 - smooth(t,.64,.95));
        heel = .72 * push;
        out = side * .013 * swing;
        lift = (.041 + .021 * speed) * swing;
        forward = opening ? (stride * (1-start+support*.5) + offset) * recovery - cycles * stride
          : stride * advance(t) - side * offset;
        if (i) lastCaneLift = caneLift = swing;
      } else if (stop < .57) {
        const delay = i === first ? 0 : .258;
        const settle = smooth(stop, delay, delay + .31);
        const swing = Math.sin(Math.PI * settle) * smooth(Math.abs(landing[j+2]), .006, .092);
        heel = landing[i] * (1-settle) + .37*swing;
        out = landing[j] * (1-settle) + side*.009*swing;
        lift = landing[j+1] * (1-settle) + .032*swing;
        forward = landing[j+2] * (1-settle);
        if (i) caneLift = lastCaneLift * (1-settle) + .55*swing;
      }
      if (i) plant = forward;
      const pivotPhase = stridePhase(pivot, i);
      const pickUp = Math.sin(Math.PI * smooth(pivotPhase, .54, 1)) * swivel;
      const shoe = Math.max(0, -side * sway);
      feet[i] = heel + .33*pickUp + .82*shoe;
      feet[j] = out + side * (.019*pickUp + .012*shoe);
      feet[j+1] = lift + .033*pickUp + (pair ? .036 : .016)*shoe;
      feet[j+2] = forward - side * .19 * advance(pivotPhase) * Math.sign(turning) * swivel + .035*shoe;
    }
    return {
      drive: -Math.cos(phase) * travel,
      weight: -Math.sin(phase) * speed - .62 * Math.sin(pivot) * swivel,
      rise: -Math.cos(phase * 2) * speed,
      pace: speed,
      turning,
      plant,
      caneLift,
    };
  };
}
