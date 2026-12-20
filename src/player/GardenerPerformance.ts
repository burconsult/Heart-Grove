import { MathUtils } from 'three';
import type { CharacterGaze, GardenerGesture } from '../assets/CharacterVisual';
import type { createGardenerFigure } from '../assets/GardenerFigure';
import { festivalReel, ReelPlayhead, reelSway } from '../content/festivalReel';
import { waltzStep } from '../content/waltzSteps';
import { holdHands, stepBoot } from '../assets/WaltzPose';

const durations = {
  greet: 1.9, offer: 2.35, tend: 2.15, pulse: 0.95, dance: festivalReel.duration,
  kindle: 2.58, bloom: 2.83, arrive: 1.82,
};

/** Layers a brief action over the pose produced by the walking rig. */
export function createGardenerPerformance(figure: ReturnType<typeof createGardenerFigure>) {
  let action: GardenerGesture | null = null;
  let reel: ReelPlayhead | null = null;
  let age = 0;
  let idleTime = 0;
  let yaw = 0;
  let pitch = 0;
  let reduced = false;

  return {
    setReducedMotion(value: boolean) { reduced = value; },
    playGesture(next: GardenerGesture | null, playhead?: ReelPlayhead) {
      action = next;
      reel = next === 'dance' ? playhead ?? new ReelPlayhead() : null;
      age = idleTime = 0;
      if (!next) yaw = pitch = 0;
    },
    update(dt: number, pace: number, grounded: boolean, gaze?: Readonly<CharacterGaze>) {
      const { root, head, chest, limbs } = figure;
      const still = grounded ? 1 - MathUtils.smoothstep(pace, 0.02, 0.59) : 0;
      if (action) {
        age = reel ? reel.age() : age + dt;
        if (age >= durations[action]) {
          action = null;
          reel = null;
        }
      }
      idleTime = action || gaze || still < 0.98 ? 0 : idleTime + dt;

      // A long quiet interval between glances and a small hitch of the satchel strap.
      const cycle = idleTime % 17.5;
      const glance = reduced ? 0 : MathUtils.smoothstep(cycle, 4.8, 5.5) * (1 - MathUtils.smoothstep(cycle, 7.3, 8.35));
      const hitch = reduced ? 0 : MathUtils.smoothstep(cycle, 13.2, 13.75) * (1 - MathUtils.smoothstep(cycle, 14.3, 15.15));
      yaw = MathUtils.damp(yaw, (gaze?.yaw ?? glance * 0.42) * still, 7, dt);
      pitch = MathUtils.damp(pitch, (gaze?.pitch ?? hitch * 0.22) * still, 6, dt);
      head.rotation.y += yaw;
      head.rotation.x += pitch;
      chest.rotation.y += yaw * 0.17;

      const envelope = action
        ? MathUtils.smoothstep(age, 0, durations[action] * 0.23) *
          (1 - MathUtils.smoothstep(age, durations[action] * 0.64, durations[action]))
        : 0;
      const weight = envelope * (reduced ? 0.42 : 1);
      const greet = action === 'greet' ? weight : 0;
      const offer = action === 'offer' ? weight : 0;
      const tend = action === 'tend' ? weight : 0;
      const pulse = action === 'pulse' ? weight : 0;
      const dance = action === 'dance' ? MathUtils.smoothstep(age, 0, .48) *
        (1 - MathUtils.smoothstep(age, festivalReel.finalNote, festivalReel.duration)) * still * (reduced ? .42 : 1) : 0;
      const waltz = dance ? waltzStep(age, 'gardener', reduced) : undefined;
      const bow = (waltz?.bow ?? 0) * still;
      const lift = waltz?.twirl ?? 0;
      if (waltz) {
        root.position.y = -.002 - .057 * waltz.travelling + .059 * waltz.rise - .074 * bow;
        // Keep eye contact as the shoulders turn through the measure.
        head.rotation.y = -.105 * waltz.sway;
        head.rotation.x = -.035;
        chest.rotation.y = 0;
      }
      const kindle = action === 'kindle' ? weight * still : 0;
      const bloom = action === 'bloom' ? weight * still : 0;
      const arrive = action === 'arrive' ? weight * still : 0;
      // Follow the spark across the shoulder just as it lands. A final
      // repair begins with a crouch and opens out as the petals lift.
      const reach = kindle * (1 - MathUtils.smoothstep(age, .64, 1.37));
      const catchLight = kindle - reach;
      const unfurl = bloom * MathUtils.smoothstep(age, .54, 1.36);
      const gather = bloom - unfurl;
      const look = catchLight * .67 + arrive * Math.sin(age * 3.42) * .47;
      const wonder = catchLight + unfurl + arrive * .56;
      head.rotation.y += look;
      chest.rotation.y += look * .42;
      chest.rotation.z -= look * .07;
      head.rotation.z -= look * .16 + unfurl * .09;
      head.rotation.x += (.28 - pitch) * catchLight - (.18 + pitch) * (reach + unfurl) - .07 * arrive;
      const beat = dance && !reduced ? reelSway(age) : 0;
      chest.rotation.z += dance * beat * .085;
      chest.rotation.y += dance * beat * .133;
      head.rotation.z -= dance * beat * 0.09;
      head.rotation.y += lift * .06;
      head.rotation.x += bow * .296 - lift * .019;
      chest.rotation.x += bow * .364;
      figure.expression[0] = Math.max(figure.expression[0], MathUtils.smoothstep(bow, .66, .98));
      figure.expression[1] = .32 * reach + .42 * wonder;
      figure.expression[2] = .12 + greet*.78 + offer*.48 + dance*.8 + wonder*.82 + tend*.22;
      figure.expression[3] = pulse*.68 + greet*.32 + reach*.73 + wonder*.58;
      figure.expression[4] = waltz ? -.08 * waltz.sway : MathUtils.clamp(yaw * 1.4 + look * 1.08, -1, 1);
      figure.expression[6] = Math.min(1, .83*reach + .54*arrive);
      // Birds receive a raised hand. A low fox or a flower bed draws the gardener down.
      const low = MathUtils.smoothstep(pitch, 0.02, 0.44);
      const kneeAngle = (offer * low * .66 + tend * .7) * still + gather * .59 + bow * .24;
      chest.rotation.x += (offer * low * .25 + tend * .34) * still + gather * .3 - wonder * .074;
      head.rotation.x += (greet * 0.085 + tend * 0.17) * still;
      for (const { side, arm, elbow, hand, thigh, knee, ankle } of limbs) {
        const palm = side > 0 ? greet * 0.96 + offer * 0.82 + tend * 0.59 : 0;
        hand.morphTargetInfluences![0] = Math.min(1, palm + pulse*.56 + dance*.44 + .9*(bloom + kindle) + .64*arrive);
        hand.rotation.x = side > 0 ? -0.75 * greet + 0.18 * offer : 0;
        if (waltz) {
          hand.morphTargetInfluences![0] = .6 - .4 * waltz.hold;
          arm.rotation.x -= .47 * waltz.travelling;
          arm.rotation.z += side * .22 * bow;
        }
        arm.rotation.z += dance * side * (0.52 + side * beat * 0.17 + lift * .5);
        elbow.rotation.x -= dance * (0.66 + side * beat * 0.24);
        arm.rotation.z += side * (unfurl * (.99 + side*.23) + gather*.16 + arrive*.33 + catchLight*.27);
        arm.rotation.x -= reach * (.76 + side*.35) + catchLight*.2 + gather*.87 + unfurl*.42 + arrive*.19;
        elbow.rotation.x -= reach*.47 + catchLight*(.84 + side*.37) + unfurl*.36 + arrive*.38;
        hand.rotation.x += .13 * (kindle + unfurl) - gather*.36;
        thigh.rotation.x -= kneeAngle;
        knee.rotation.x += 2 * kneeAngle;
        ankle.rotation.x -= kneeAngle;
        if (side > 0) {
          const wave = reduced ? 0 : Math.sin(age * 11) * 0.13;
          hand.rotation.z = greet * wave * 1.5;
          arm.rotation.z += greet * (0.88 + wave) + pulse * 0.66 + offer * 0.15;
          arm.rotation.x -= greet * 0.42 + offer * (1.05 - low * 0.34) + tend * 0.68 + pulse * 0.8;
          elbow.rotation.x -= greet * 1.52 + pulse * 0.64 + offer * 0.33;
        } else {
          arm.rotation.z -= pulse * 0.35 + kneeAngle * 0.21;
          arm.rotation.x -= hitch * 0.6 + pulse * 0.49;
          elbow.rotation.x -= hitch * 1.59 + pulse * 0.44;
        }
        if (waltz) {
          stepBoot(waltz, side, thigh, knee, ankle, root.position.y);
          holdHands(waltz, side, chest, arm, elbow, root.position.y, 1);
        }
      }
      return waltz;
    },
  };
}
