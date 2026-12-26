import { MathUtils } from 'three';
import type { CharacterGaze, GardenerGesture } from '../assets/CharacterVisual';
import type { createGardenerFigure } from '../assets/GardenerFigure';
import { festivalReel, ReelPlayhead, reelSway } from '../content/festivalReel';
import { waltzStep } from '../content/waltzSteps';
import { guidePalm, holdHands, stepBoot } from '../assets/WaltzPose';

const durations = {
  greet: 1.9, offer: 2.35, tend: 2.15, pulse: .95, dance: festivalReel.duration,
  kindle: 2.58, bloom: 2.83, arrive: 1.82, farewell: 5.65,
};
const { smoothstep: ease, clamp, damp } = MathUtils;
function beat(age: number, start: number, arrive: number, leave: number, end: number) {
  return ease(age, start, arrive) * (1 - ease(age, leave, end));
}

// Quick close, a very short hold, slower release. Include an occasional
// lighter second blink. No random draws: a replay has the same beats.
const blinks = [3.95, 6.87, 7.17, 12.64, 16.51, 19.49, 24.78];
function blink(elapsed: number) {
  const t = elapsed % 27;
  for (const at of blinks) {
    const d = t - at;
    if (d < -.072) break;
    if (d < .136) return beat(d, -.072, 0, .018, .136) * (at === 7.17 ? .82 : 1);
  }
  return 0;
}

/** Act on top of locomotion, returning weight transfers for the planted
 * legs. The shared festival clock takes over both feet during the dance. */
export function createGardenerPerformance(figure: ReturnType<typeof createGardenerFigure>) {
  let action: GardenerGesture | null = null;
  let reel: ReelPlayhead | null = null;
  let age = 0, idleTime = 0, withdrawn = 0;
  let yaw = 0, pitch = 0, eyesX = 0, eyesY = 0;
  let reduced = false;
  return {
    setReducedMotion(value: boolean) { reduced = value; },
    playGesture(next: GardenerGesture | null, playhead?: ReelPlayhead) {
      action = next;
      reel = next === 'dance' ? playhead ?? new ReelPlayhead() : null;
      age = idleTime = withdrawn = 0;
      if (!next) yaw = pitch = eyesX = eyesY = 0;
    },
    update(elapsed: number, dt: number, pace: number, grounded: boolean,
      gaze?: Readonly<CharacterGaze>, voiceTime?: number, moving = false) {
      const { root, head, chest, limbs, expression } = figure;
      const still = grounded ? 1 - ease(pace, .02, .59) : 0;
      if (action) {
        age = reel ? reel.age() : action === 'farewell' && voiceTime !== undefined ? voiceTime : age + dt;
        if (age >= durations[action]) {
          action = null;
          reel = null;
        }
      }
      idleTime = action || gaze || still < .98 ? 0 : idleTime + dt;

      // A high glance, then much later a check of the satchel strap.
      const cycle = reduced ? 0 : idleTime % 19.5;
      const glance = beat(cycle, 4.8, 5.32, 7.3, 8.26);
      const hitch = beat(cycle, 13.2, 13.75, 14.3, 15.15);
      const attention = (gaze?.yaw ?? (.42*glance + .27*hitch)) * still;
      const tilt = (gaze?.pitch ?? (.24*hitch - .17*glance)) * still;
      // The quick eye movement precedes the more deliberate head turn.
      const scan = .21*beat(cycle, 1.7, 1.79, 2.13, 2.32) - .19*beat(cycle, 6.2, 6.31, 6.8, 6.93)
        - .28*beat(cycle, 9.71, 9.81, 10.65, 10.86);
      eyesX = damp(eyesX, 1.2*attention + 1.4*(attention-yaw) + scan, 29, dt);
      eyesY = damp(eyesY, -.91*tilt - 1.25*(tilt-pitch) - .2*scan, 24, dt);
      yaw = damp(yaw, attention, 6.9, dt);
      pitch = damp(pitch, tilt, 6.1, dt);
      head.rotation.y += yaw*.86;
      head.rotation.x += pitch;
      head.rotation.z -= .068*glance + .041*hitch;
      chest.rotation.y += yaw*.17;

      const scale = reduced ? .4 : 1;
      const gesture = (name: GardenerGesture, start: number, ready: number, release: number, end: number) =>
        action === name ? beat(age, start, ready, release, end) * scale : 0;
      const greet = gesture('greet', .07, .48, 1.22, 1.85) * (.25+.75*still);
      const nod = gesture('greet', 0, .22, .24, .57) + .61*gesture('greet', 1.17, 1.4, 1.46, 1.88);
      const wave = reduced ? 0 : greet * Math.sin(12.4 * (age - .35)) * beat(age, .34, .58, 1.12, 1.58);
      // On the first step let the arm fall once. A short tap followed
      // by a stop must not suddenly offer the same flower a second time.
      if (action === 'offer' && (moving || !grounded || withdrawn > 0)) withdrawn += dt;
      const offer = gesture('offer', .08, .73, 1.57, 2.34) * (1 - ease(withdrawn, 0, .22));
      const low = ease(pitch, .02, .44);
      // Follow a bird down to the palm with the eyes first. Keep the
      // crouch on the animal's height so that looking down cannot move
      // the flower itself and send both actors into a feedback loop.
      const dip = offer * (1 - low) * beat(age, .58, 1.06, 1.56, 1.92);
      const beckon = gesture('offer', .76, 1.02, 1.06, 1.24) + gesture('offer', 1.19, 1.38, 1.43, 1.7);
      const tend = gesture('tend', .02, .66, 1.12, 2.12) * still;
      const brush = gesture('tend', .37, 1.04, 1.14, 1.66) * still;
      const coil = gesture('pulse', 0, .117, .14, .27);
      const pulse = gesture('pulse', .127, .33, .47, .94);
      const kindle = gesture('kindle', .02, .53, 1.74, 2.56) * still;
      const bloom = gesture('bloom', 0, .5, 1.87, 2.81) * still;
      const arrive = gesture('arrive', 0, .39, 1.13, 1.79) * still;
      const reach = kindle * (1 - ease(age, .64, 1.37));
      const catchLight = kindle - reach;
      const unfurl = bloom * ease(age, .54, 1.36);
      const gather = bloom - unfurl;
      const look = catchLight * .67 + arrive * Math.sin(age * 3.42) * .47;
      const wonder = catchLight + unfurl + arrive * .56;

      // The gardener's own recording: hand to heart, include the circle,
      // listen to the valley in the pause, then open both arms.
      const reply = gesture('farewell', 0, .37, 4.95, 5.6);
      const heart = gesture('farewell', 0, .44, .83, 1.42);
      const share = gesture('farewell', .94, 1.57, 1.91, 2.48);
      const listen = gesture('farewell', 2.09, 2.54, 3.03, 3.67);
      const joy = gesture('farewell', 3.06, 3.86, 4.58, 5.55);
      const thanks = gesture('farewell', .19, .58, .61, 1.08);

      const dance = action === 'dance' ? beat(age, 0, .48, festivalReel.finalNote, festivalReel.duration) * still * scale : 0;
      const waltz = dance ? waltzStep(age, 'gardener', reduced) : undefined;
      const bow = (waltz?.bow ?? 0) * still;
      const lift = waltz?.twirl ?? 0;
      const sway = dance && !reduced ? reelSway(age) : 0;
      if (waltz) {
        root.position.y = -.002 - .057 * waltz.travelling + .059 * waltz.rise - .074 * bow;
        head.rotation.y = -.105 * waltz.sway;
        head.rotation.x = -.035;
        chest.rotation.y = 0;
      }

      const crouch = offer*low*.713 + tend*.855 + gather*.644 + coil*.255 + nod*.111;
      const bend = offer*low*.31 + tend*.542 + gather*.31;
      chest.rotation.x += bend + .365*bow + .14*coil + .053*thanks - .074*wonder - .055*joy;
      chest.rotation.y += .42*look + dance*sway*.133 - offer*.15 + tend*.13 - brush*.315
        + .11*heart - share*.137 - .085*greet;
      chest.rotation.z += dance*sway*.085 - .07*look - .072*offer + .064*listen + .052*heart;
      head.rotation.y += look + lift*.06 + .09*offer + .127*dip + .118*brush - .135*listen - .067*heart;
      head.rotation.z -= dance*sway*.09 + look*.16 + unfurl*.09 + .104*listen - .071*thanks + .076*greet;
      head.rotation.x += (.28-pitch)*catchLight - (.18+pitch)*(reach+unfurl) - .07*arrive
        + bow*.296 - lift*.019 + .111*nod + .12*thanks - .13*joy - .074*listen
        - bend*.58 + .102*tend + .048*offer*beckon + .212*dip;

      expression[0] = reduced ? 0 : Math.max(blink(elapsed), ease(bow, .66, .98), .53*thanks);
      expression[1] = .32*reach + .42*wonder + .15*greet + .072*pulse;
      expression[2] = Math.min(1, .17 + .106*still + .63*greet + .49*offer + .64*dance + .68*wonder
        + .19*tend + .44*reply + .18*joy + .11*glance);
      expression[3] = pulse*.68 + greet*.32 + reach*.73 + wonder*.58 + .51*listen + .36*joy + .22*glance;
      expression[4] = waltz ? -.08*waltz.sway : clamp(eyesX + look*1.08 - .32*listen + .2*brush + .19*dip, -1, 1);
      expression[5] = .29*tend + .18*offer + .22*gather + .14*thanks;
      expression[6] = .83*reach + .54*arrive;
      expression[7] = clamp(eyesY + .28*(unfurl+joy+listen) - .23*(tend+catchLight) - .31*dip, -1, 1);
      expression[8] = .49*greet + .39*offer - .38*glance + .56*listen + .28*heart - .31*hitch + .22*sway;
      expression[9] = .4*greet + .28*offer + .21*dance + .43*thanks + .51*joy + .21*catchLight;

      for (const { side, arm, elbow, hand, thigh, knee, ankle } of limbs) {
        const free = side > 0;
        const palm = free ? .95*greet + offer*(.93-.56*beckon) + tend*.61 + brush*.35 + .64*reply : 0;
        hand.morphTargetInfluences![0] = Math.min(1, palm + pulse*.86 + dance*.44 + .9*(bloom+kindle)
          + .64*arrive + .93*joy + .58*share);
        arm.rotation.z += side*(dance*(.52+side*sway*.17+lift*.5) + unfurl*(.99+side*.23)
          + gather*.16 + arrive*.33 + catchLight*.27 + joy*(.93+side*.21));
        arm.rotation.x -= reach*(.76+side*.35) + catchLight*.2 + gather*.87 + unfurl*.42
          + arrive*.19 + joy*.37 - coil*.29;
        elbow.rotation.x -= dance*(.66+side*sway*.24) + reach*.47 + catchLight*(.84+side*.37)
          + unfurl*.36 + arrive*.38 + joy*.39 + coil*.63;
        hand.rotation.x += .13*(kindle+unfurl) - gather*.36 + .26*joy;
        hand.rotation.y -= side*(.41*joy + .34*unfurl);
        if (free) {
          arm.rotation.x -= offer*(1.23 - low*.222) + tend*1.01 + brush*.17 + pulse*1.05 + share*.92;
          arm.rotation.z += offer*.15 + pulse*.66 + share*.59 + tend*.14 - brush*.31;
          elbow.rotation.x -= pulse*.62 + offer*(.52 - low*.196) + share*.46;
          hand.rotation.x += offer*(.22 - low*.543 - .219*beckon) + brush*.073 + .19*share;
          hand.rotation.y += offer*.073 + .44*share;
          guidePalm(side, arm, elbow, .423+.044*wave, .589+.013*wave, .213, greet);
          hand.rotation.z += .275*wave + .054*greet;
          hand.rotation.x -= .37*greet;
          guidePalm(side, arm, elbow, .061, .326, .191, heart);
          guidePalm(side, arm, elbow, .227, .663, .145, listen);
          hand.rotation.y += .58*heart + .29*listen;
        } else {
          arm.rotation.z -= pulse*.35 + crouch*.21 + .46*share;
          arm.rotation.x -= hitch*.6 + pulse*.49 - .21*tend + .57*share;
          elbow.rotation.x -= hitch*1.59 + pulse*.44 + .39*share;
        }
        if (waltz) {
          hand.morphTargetInfluences![0] = .6 - .4*waltz.hold;
          arm.rotation.x -= .47*waltz.travelling;
          arm.rotation.z += side*.22*bow;
          stepBoot(waltz, side, thigh, knee, ankle, root.position.y);
          holdHands(waltz, side, chest, arm, elbow, root.position.y, 1);
        }
      }
      return { action: still > .66 && !withdrawn ? action : null, age, waltz, crouch, sway: .025*offer + .017*brush - .013*heart - .018*listen,
        reach: -.062*tend - .039*offer*low - .038*gather };
    },
  };
}
