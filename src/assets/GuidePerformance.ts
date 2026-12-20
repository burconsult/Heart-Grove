import type { VoicePose } from '../audio/SpeechMotion';
import type { GuideFocus } from './CharacterVisual';
import { MathUtils, Quaternion, type Mesh, type Object3D } from 'three';
import type { GroveGuideId } from './GroveGuidePortraits';
import { holdHands } from './WaltzPose';
import { waltzFoot, waltzStep } from '../content/waltzSteps';
import { festivalReel, reelBow, reelSway } from '../content/festivalReel';

interface ArmPose {
  /** Lift forward, spread sideways, turn toward the tool, and flex the elbow, in radians. */
  lift: number; spread: number; turn: number; bend: number;
}
const arm = (lift: number, spread: number, turn: number, bend: number): ArmPose => ({ lift, spread, turn, bend });
interface Performance {
  width: number; phase: number; period: number;
  workLeft: ArmPose; workRight: ArmPose;
  pitch: number; yaw: number; tilt: number;
}

/** New guides can pair a resting pose and a four-beat work phrase with any matching hand tools. */
export const guidePerformances = {
  // Juniper lifts a small flower to her nose, holding the basket clear of her skirt.
  juniper: { width: 1.035, phase: 1.2, period: 9.3, workLeft: arm(0.19,0.11,0.05,0.26), workRight: arm(1.02,-.13,-.25,1.25), pitch: 0.21, yaw: 0.16, tilt: -0.09 },
  // Rowan unfolds a trail map and traces a route with the other hand.
  rowan: { width: 0.99, phase: 3.4, period: 10.4, workLeft: arm(0.36,-0.12,0.8,0.7), workRight: arm(0.61,-0.28,-1.07,0.61), pitch: 0.33, yaw: -0.24, tilt: 0.055 },
  // Mira lifts the ribbon wand like a conductor’s baton, with the reel in her right hand.
  mira: { width: 0.97, phase: 5.1, period: 8.8, workLeft: arm(0.68,0.4,0.18,0.84), workRight: arm(0.23,0.09,-0.24,0.42), pitch: -0.07, yaw: -0.29, tilt: 0.10 },
  // Sable leans on the archkey and indicates the portals with an open hand.
  sable: { width: 1.07, phase: 3.5, period: 11.7, workLeft: arm(0,0,0,0), workRight: arm(0.64,0.37,0.7,0.29), pitch: -0.035, yaw: 0.37, tilt: -0.045 },
  // Ferrin inclines his ear to the channel, keeping the staff planted in the bank.
  ferrin: { width: 1.06, phase: 1.5, period: 9.5, workLeft: arm(0,0,0,0), workRight: arm(1.82,0.01,-0.31,1.36), pitch: 0.075, yaw: -0.32, tilt: -0.14 },
  // Ember swings the handbell and lets her other hand carry the beat.
  ember: { width: 0.98, phase: 2.8, period: 8.45, workLeft: arm(0.55,0.33,-0.09,0.54), workRight: arm(0.45,0.24,-0.12,0.35), pitch: 0.014, yaw: -0.24, tilt: 0.12 },
  // Lumen raises the spore lantern, then shelters the growing caps with one hand.
  lumen: { width: 1.015, phase: 4.6, period: 10.3, workLeft: arm(0.79,0.24,0.35,0.95), workRight: arm(0.49,0.03,-0.88,0.62), pitch: 0.24, yaw: -0.28, tilt: 0.085 },
  // Tavi shades her eyes to look for the next flock.
  tavi: { width: 0.95, phase: 2.1, period: 9.2, workLeft: arm(0.13,0.13,-0.08,0.36), workRight: arm(2.15,-.06,-.28,.51), pitch: -0.18, yaw: 0.34, tilt: -0.065 },
} satisfies Record<GroveGuideId, Performance>;

export interface GuideArm {
  shoulder: Mesh; elbow: Mesh; hand?: Mesh; tool?: Object3D; ribbons?: number[];
}
interface GuideJoints { body: Object3D; head: Object3D; arms: GuideArm[]; expression: number[]; hem: number[]; feet: number[]; scale: number }
const smooth = MathUtils.smoothstep;

const style = {
  juniper: { speed: .86, wave: .76, nod: 1.08, tilt: -.065 },
  rowan:   { speed: 1.02, wave: .70, nod: .83, tilt: .045 },
  mira:    { speed: 1.07, wave: .76, nod: .95, tilt: -.073 },
  sable:   { speed: .79, wave: .57, nod: 1.16, tilt: -.036 },
  ferrin:  { speed: .93, wave: .86, nod: .89, tilt: .065 },
  ember:   { speed: 1.19, wave: 1, nod: 1.12, tilt: -.095 },
  lumen:   { speed: .82, wave: .71, nod: .98, tilt: .088 },
  tavi:    { speed: 1.15, wave: 1, nod: 1.13, tilt: .064 },
} satisfies Record<GroveGuideId, { speed: number; wave: number; nod: number; tilt: number }>;

export function createGuidePerformance(id: GroveGuideId, rig: GuideJoints) {
  const pose = guidePerformances[id], acting = style[id];
  const gravity = new Quaternion();
  let visitor = 0, yaw = 0, talking = 0, lastTime = 0, salutation = 1;
  let nearby = false, listening = 0, memory = 0, wonder = 0, joy = 0;
  let jaw = 0, round = 0, inflection = 0, delight = 0;
  let glanceAtGate = 0, bow = 0, offer = 0;
  let lastWarmth: number | undefined;
  return (elapsed: number, speaking: boolean, targetYaw: number, proximity: number, reducedMotion: boolean,
    reelAge: number, warmth: number, focus?: GuideFocus, voice?: VoicePose, passingWave = 0, gait = 0) => {
    const dt = MathUtils.clamp(elapsed - lastTime, 0, .1);
    lastTime = elapsed;
    const follow = reducedMotion ? 1 : 1 - Math.exp(-dt * 6);
    const motion = reducedMotion ? 0 : 1;
    visitor += ((focus ? 1 : proximity) - visitor) * follow;
    yaw += (targetYaw - yaw) * follow;
    talking += ((speaking ? 1 : 0) - talking) * follow;
    listening += ((focus ? 1 : 0) - listening) * follow;
    memory += ((focus?.mood === 'memory' ? 1 : 0) - memory) * follow;
    wonder += ((focus?.mood === 'wonder' ? 1 : 0) - wonder) * follow;
    joy += ((focus?.mood === 'reunion' ? 1 : 0) - joy) * follow;
    const turn = focus?.turn ?? 0;
    glanceAtGate += (turn - glanceAtGate) * follow;
    bow += ((focus?.bow ?? 0) - bow) * follow;
    offer += ((focus?.offer ?? 0) - offer) * follow;
    // A new arrival is noticed first by the eyes, then the head, then a hand.
    // A keeper on rounds carries a tool in the left hand. Feed the passing
    // wave into the same free-hand gesture used on approach so they cannot
    // wave both arms or hoist a staff out of the ground.
    const hail = motion * passingWave;
    if (!nearby && (focus || proximity > .74 || hail > 0)) { salutation = 0; nearby = true; }
    if (nearby && !focus && proximity < .18 && hail === 0) nearby = false;
    salutation = Math.min(1, salutation + dt * acting.speed / 2.2);
    const greeting = Math.max(hail, Math.sin(Math.PI * salutation) ** 2) * (1 - memory);
    const nod = Math.sin(salutation * Math.PI * 2) * greeting;
    const beat = ((elapsed + pose.phase) % pose.period) / pose.period;
    const envelope = smooth(beat, .08, .27) * (1 - smooth(beat, .6, .81));
    const dancing = reelAge < festivalReel.duration;
    const pair = id === 'mira' || id === 'ember';
    const lead = id === 'juniper';
    const entry = lead ? 0 : pair ? festivalReel.bar : festivalReel.bar * (1 + Math.floor(pose.phase) % 3);
    const dance = dancing ? smooth(reelAge, entry, entry + .42)
      * (1 - smooth(reelAge, festivalReel.finalNote, festivalReel.duration)) * (lead || pair ? 1 : .52) : 0;
    const sway = dancing ? reelSway(reelAge) * dance * motion * (pair ? -1 : 1) : 0;
    const step = lead && dancing ? waltzStep(reelAge, 'juniper', reducedMotion) : undefined;
    const curtsey = step?.bow ?? (dancing ? reelBow(reelAge, id === 'ember') * (pair ? 1 : .46) : 0);
    rig.feet[0] = Math.max(0, sway + gait);
    rig.feet[1] = Math.max(0, -sway - gait);
    if (lead) {
      rig.hem[2] = step ? step.travelling * .62 + step.twirl * .34 + .25 * curtsey : 0;
      rig.feet.fill(0);
      if (step) {
        for (let i = 0; i < 2; i++) {
          const foot = waltzFoot(step, i ? 1 : -1, .108);
          rig.feet[i] = .91 * step.rise + .57 * foot.lift;
          rig.feet[2 + i * 3] = foot.side;
          rig.feet[3 + i * 3] = .052 * foot.lift;
          rig.feet[4 + i * 3] = foot.forward;
        }
      }
    }
    const concern = Math.max((1 - warmth) * (1 - visitor * .5) * (1 - wonder), memory) * (1 - dance);
    // Rate of change matters here. Loading an already mended garden shouldn't trigger a cheer.
    const gain = Math.max(0, warmth - (lastWarmth ?? warmth));
    lastWarmth = warmth;
    delight = motion * Math.min(1, delight * Math.exp(-dt * 1.65) + gain * 4);
    const work = envelope * (1 - Math.max(listening, talking, greeting, delight)) * (1 - .48 * visitor) * motion * (1 - dance);
    const breath = Math.sin(elapsed * 1.48 + pose.phase) * motion;
    const rhythm = Math.sin(beat * Math.PI * 8);
    const cadence = Math.sin(elapsed * 2.8 * acting.speed + pose.phase);
    const breeze = elapsed * 1.7 + pose.phase;
    const opening = speaking ? voice?.open ?? (.38 + .28 * cadence) : 0;
    jaw = MathUtils.damp(jaw, opening, 33, dt);
    round = MathUtils.damp(round, speaking ? voice?.round ?? 0 : 0, 23, dt);
    inflection = MathUtils.damp(inflection, opening, 8, dt);
    rig.hem[0] = Math.sin(breeze) * motion * (.57 + .43 * warmth);
    rig.hem[1] = Math.cos(breeze) * motion * (.57 + .43 * warmth);

    const lean = work * .012, lift = delight * .021;
    rig.body.position.set(breath * .0025 + sway * .035, breath * .004 - Math.abs(sway) * .009 - concern * .013 + lift, 0);
    // Roll the shoulders about the hips, keeping the tunic over the legs.
    const roll = .038*gait;
    rig.body.rotation.z = -lean - sway*.043 + roll;
    rig.body.position.x += .75*Math.sin(roll);
    // The guide's dress is built from ground level. Hinge at the waist
    // so the shoulders dip without sliding the hem away from the boots.
    rig.body.rotation.x = (lead ? .247 : .14) * curtsey;
    rig.body.position.z -= Math.sin(rig.body.rotation.x) * .78;
    rig.body.rotation.y = sway * .15 + visitor * yaw * .09;
    const down = concern * (.13 - visitor * .09) + memory * (.06 + cadence * .035 * motion);
    const pitch = -.028 + down + work * pose.pitch - delight * .16 - wonder * .068
      + acting.nod * motion * (.19 * nod + inflection * .075 + listening * cadence * .029);
    const glance = Math.tanh(Math.sin(elapsed * .82 + pose.phase) * 4) * motion;
    // A listening tilt settles as the speaker takes a breath. A brief eye
    // shift anticipates the turn rather than moving the whole body at once.
    const attentive = motion * visitor * (1 - talking) * (1 - work);
    const listenTilt = attentive * (.051 + .036 * Math.sin(2.1*elapsed + pose.phase));
    rig.head.rotation.set(pitch + bow + curtsey * .22,
      work * pose.yaw + yaw * visitor * .82 + glanceAtGate + Math.sin(elapsed * .57 + pose.phase) * .064 * (1 - visitor) * motion,
      work * pose.tilt + breath * .014 + visitor * acting.tilt + listenTilt * Math.cos(pose.phase*2) + nod * .047 * motion + hail*.1);
    const blink = (elapsed + pose.phase) % (3.9 + pose.phase * .21);
    // Slow lid close on the beat, quick opening. The smile reaches the lower lid.
    rig.expression[0] = Math.max(focus?.shut ?? 0, smooth(curtsey, .72, .98), motion * smooth(blink, 0, .082) * (1 - smooth(blink, .098, .214)));
    rig.expression[1] = jaw;
    rig.expression[2] = MathUtils.clamp(.14 + warmth * .50 + visitor * .22 + greeting * .26 + joy * .34
      + wonder * .55 + delight * .54 + dance * .34 - memory * .32 - round * .20, 0, 1);
    rig.expression[3] = Math.min(1, visitor * .13 + greeting * .44 + inflection * .54 + wonder * .46 + delight * .5);
    rig.expression[4] = MathUtils.clamp((targetYaw - yaw) * visitor * 1.5 + yaw * visitor * .54
      + attentive * .119 * Math.tanh(Math.sin(elapsed*2.18+pose.phase)*5) + glance * (1 - visitor) * .48 + work * pose.yaw + turn * .72 + (turn - glanceAtGate) * 2, -1, 1);
    rig.expression[5] = concern * .86;
    rig.expression[6] = round;

    if (step) {
      // Dance around the waist. The apron and boot soles remain on the
      // same ground plane even at the bottom of a deep courtesy bow.
      rig.body.position.y += step.rise * .047 - .029 * step.travelling - .048 * curtsey;
      rig.body.rotation.z = -.077 * sway;
      // Pivot around the knees while the feet stay planted.
      rig.body.position.x = -.032 * sway;
      rig.body.position.z += Math.sin(rig.body.rotation.x) * .33;
      rig.body.rotation.y = sway * .091;
      rig.head.rotation.set(.054 + .306 * curtsey - .026 * step.rise, -.085 * sway, acting.tilt + .066 * sway);
      rig.expression[4] = -.12 * sway;
      rig.hem[0] += sway + .87 * step.twirl;
      rig.hem[1] += .9 * step.rise + step.twirl;
    }

    for (let i = 0; i < rig.arms.length; i++) {
      const { shoulder, elbow, hand, tool, ribbons } = rig.arms[i];
      const side = i === 0 ? -1 : 1;
      const staff = i === 0 && (id === 'ferrin' || id === 'sable');
      const target = i === 0 ? pose.workLeft : pose.workRight;
      const restBend = i === 0 ? .19 : .13;
      const wave = i === 1 ? greeting * (acting.wave + hail*.22) * motion : 0;
      const tell = i === 1 ? (.26 * listening + .16 * memory + .47 * talking + .39 * inflection)
        * motion * (1 - greeting) * (1 - .62 * (focus?.dim ?? 0)) : 0;
      const swing = (id === 'mira' || id === 'ember') && i === 0 ? rhythm * work : 0;
      const reach = MathUtils.lerp(.12 + breath * .018, target.lift, work) + wave * .71 + tell * .44 + swing * .14;
      const spread = MathUtils.lerp(.07 + warmth * .06, target.spread, work) + wave * .27 + tell * .18;
      shoulder.rotation.set(-reach - dance * .38 - delight * .40, target.turn * work - side * tell * .23,
        side * (spread + dance * .31 + delight * .16) + sway * .11, 'ZXY');
      elbow.rotation.set(-MathUtils.lerp(restBend, target.bend, work) - wave * 1.04 - tell * .63 - dance * .45 - delight * .62,
        -side * tell * .3, -side * Math.sin(salutation * Math.PI * 4) * wave * .27 + swing * .14);
      if (i === 1 && offer > .001) {
        // Extend the forearm, presenting the blossom or open palm.
        shoulder.rotation.x = MathUtils.lerp(shoulder.rotation.x, -1.08, offer);
        shoulder.rotation.z = MathUtils.lerp(shoulder.rotation.z, .06, offer);
        elbow.rotation.x = MathUtils.lerp(elbow.rotation.x, -.39, offer);
        elbow.rotation.y = MathUtils.lerp(elbow.rotation.y, -.27, offer);
      }
      if (hand) {
        const lift = Math.min(1, wave + .67*tell + .80*work + dance*.7 + delight);
        hand.morphTargetInfluences![0] = .08 + lift*.92;
        hand.rotation.set(-.63 - lift*.26 + (id === 'tavi' ? work*.49 : 0), -side*.25*lift,
          side*(wave*.26*Math.sin(salutation*Math.PI*4) - .12*lift));
      }
      if (lead && tool) tool.visible = !step;
      if (step) holdHands(step, side, rig.body, shoulder, elbow, 0, rig.scale);
      if (staff) {
        shoulder.rotation.set(0, 0, 0);
        elbow.rotation.set(0, 0, 0);
      } else {
        // Swing the sleeves before solving gravity for the lantern and bell.
        shoulder.rotation.x += gait * (i === 0 ? .27 : -.19);
      }
      if (ribbons) {
        const flick = breeze + rhythm * work * 1.8 + sway * 1.7;
        ribbons[0] = Math.sin(flick) * (.38 + work * .62 + dance * .52) * motion;
        ribbons[1] = Math.cos(flick) * (.38 + work * .62 + dance * .52) * motion;
      }
      if (tool && i === 0 && (staff || id === 'juniper' || id === 'lumen' || id === 'ember')) {
        // Invert the compound arm rotation at the handle, including torso lean.
        // The handle stays in the hand even as the basket swings about it.
        gravity.copy(rig.body.quaternion).multiply(shoulder.quaternion).multiply(elbow.quaternion).invert();
        tool.quaternion.copy(gravity);
        if (!staff) {
          tool.rotateX(swing * .4 + sway * .08);
          tool.rotateZ(breath * .022 + sway * .12);
        }
      }
    }
    return inflection;
  };
}
