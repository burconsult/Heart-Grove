import { MathUtils } from 'three';
import { festivalReel, reelBow, reelSway } from './festivalReel';

const smooth = MathUtils.smoothstep;
const tau = 2 * Math.PI;
const startAngle = .16;
const openingRadius = .96;

export type Dancer = 'juniper' | 'gardener';

/** Position relative to the middle of a clear patch of ground beside the
 * Heart Tree. No world coordinates or collision bodies move during the cut. */
export function danceMark(b: number, role: Dancer) {
  const sign = role === 'juniper' ? 1 : -1;
  const approach = smooth(b, 2.6, 6) * (1 - smooth(b, 23.5, 27));
  const radius = openingRadius - .624 * approach;
  // Longer step on one, lighter side and closing steps on two and three.
  const count = MathUtils.clamp(b - 6, 0, 18);
  const phrase = (count + .082 * Math.sin(tau * count / 3)) / 18;
  // Ease just the first and last measure, leaving room for each step
  // to land in the middle of a turn without a very fast spin.
  const ease = 1 / 6;
  const ramp = (t: number) => t < ease ? t * t / (2 * ease) : t - ease / 2;
  const spin = phrase < .5 ? ramp(phrase) / (1 - ease) : 1 - ramp(1 - phrase) / (1 - ease);
  // Give the violin the greater share of the second turn.
  const turn = tau * spin * (1.69 + .31 * spin);
  const axis = startAngle + turn;
  const x = .29 * Math.sin(tau * spin) + .048 * Math.sin(b * Math.PI / 3) * approach;
  const z = .17 * Math.sin(2 * tau * spin);
  return {
    x: x - sign * Math.sin(axis) * radius,
    z: z - sign * Math.cos(axis) * radius,
    angle: axis + (sign > 0 ? 0 : Math.PI),
    radius,
  };
}

export function waltzStep(age: number, role: Dancer, reduced = false) {
  const b = (age - festivalReel.firstBeat) / festivalReel.beat;
  const hold = smooth(b, 3.04, 5.86) * (1 - smooth(b, 23.9, 26.7));
  const bow = reelBow(age, role === 'gardener');
  // Keep the invitation, held hands and two bows in the quiet version.
  // Their hands can rock a little to the music, but their feet stay put.
  if (reduced) return {
    ...danceMark(6, role), role, b, hold, bow: .52 * bow, travelling: 0,
    rise: 0, twirl: 0, sway: .24 * hold * reelSway(age), reduced,
  };
  const mark = danceMark(b, role);
  const travelling = smooth(b, 2.4, 4.2) * (1 - smooth(b, 25.8, 27.3));
  const bar = (b / 3 + 1) % 1;
  const rise = smooth(bar, 0, .56) * (1 - smooth(bar, .64, 1)) * travelling;
  const sway = reelSway(age) * travelling;
  const twirl = smooth(b, 9, 13) * (1 - smooth(b, 19, 23));
  return { ...mark, role, b, travelling, bow, hold, rise, sway, twirl, reduced };
}

export type WaltzStep = ReturnType<typeof waltzStep>;

/** One shoe takes weight while the other passes. Interpolate the swinging
 * shoe in world space. Its planted partner keeps its mark as the hips turn. */
export function waltzFoot(step: WaltzStep, side: number, spread: number) {
  if (step.reduced) return { side: 0, forward: 0, lift: 0 };
  const phase = step.b - (side > 0 ? 1 : 0);
  const start = Math.floor(phase / 2) * 2 + (side > 0 ? 1 : 0);
  const t = smooth(step.b, start + .91, start + 2);
  const from = danceMark(start + .46, step.role);
  const to = danceMark(start + 2.46, step.role);
  const x = MathUtils.lerp(from.x + side * spread * Math.cos(from.angle), to.x + side * spread * Math.cos(to.angle), t) - step.x;
  const z = MathUtils.lerp(from.z - side * spread * Math.sin(from.angle), to.z - side * spread * Math.sin(to.angle), t) - step.z;
  const lift = Math.sin(Math.PI * t) * step.travelling;
  const cos = Math.cos(step.angle), sin = Math.sin(step.angle);
  return {
    side: MathUtils.clamp(x * cos - z * sin - side * spread, -.167, .167) + lift * side * .025,
    forward: MathUtils.clamp(x * sin + z * cos, -.20, .20),
    lift,
  };
}
