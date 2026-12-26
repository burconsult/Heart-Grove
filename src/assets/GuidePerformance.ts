import type { VoicePose } from '../audio/SpeechMotion';
import type { CharacterGaze, GuideFocus } from './CharacterVisual';
import { MathUtils, type Object3D } from 'three';
import type { GroveGuideId } from './GroveGuidePortraits';
import { holdHands } from './WaltzPose';
import { waltzStep } from '../content/waltzSteps';
import { festivalReel, reelBow, reelSway } from '../content/festivalReel';

import { guideSteps } from './GuideSteps';
import { guideGrip, salute, storyContact, workContact, type GuideArm } from './GuideGrip';
import { occupation, phrase, reactions } from './GuidePhrases';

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
  juniper: { width: 1.035, phase: 1.2, period: 9.3, workLeft: arm(0.19,0.11,0.05,0.26), workRight: arm(.91,.11,-.21,1.08), pitch: 0.21, yaw: 0.16, tilt: -0.09 },
  // Rowan unfolds a trail map and traces a route with the other hand.
  rowan: { width: 0.99, phase: 3.4, period: 10.4, workLeft: arm(.43,-.1,.73,.74), workRight: arm(0.61,-0.28,-1.07,0.61), pitch: 0.405, yaw: -0.24, tilt: 0.055 },
  // Mira lifts the ribbon wand like a conductor’s baton, with the reel in her right hand.
  mira: { width: 0.97, phase: 5.1, period: 8.8, workLeft: arm(0.68,0.4,0.18,0.84), workRight: arm(0.23,0.09,-0.24,0.42), pitch: -0.07, yaw: -0.29, tilt: 0.10 },
  // Sable leans on the archkey and indicates the portals with an open hand.
  sable: { width: 1.07, phase: 3.5, period: 11.7, workLeft: arm(0,0,0,0), workRight: arm(0.64,0.37,0.7,0.29), pitch: -0.035, yaw: 0.37, tilt: -0.045 },
  // Ferrin inclines his ear to the channel, keeping the staff planted in the bank.
  ferrin: { width: 1.06, phase: 1.5, period: 9.5, workLeft: arm(0,0,0,0), workRight: arm(1.21,.32,-.31,1.17), pitch: 0.075, yaw: -0.32, tilt: -0.14 },
  // Ember swings the handbell and lets her other hand carry the beat.
  ember: { width: 0.98, phase: 2.8, period: 8.45, workLeft: arm(0.55,0.33,-0.09,0.54), workRight: arm(0.45,0.24,-0.12,0.35), pitch: 0.014, yaw: -0.24, tilt: 0.12 },
  // Lumen raises the spore lantern, then shelters the growing caps with one hand.
  lumen: { width: 1.015, phase: 4.6, period: 10.3, workLeft: arm(.91,.025,.44,1.04), workRight: arm(0.49,0.03,-0.88,0.62), pitch: 0.43, yaw: -0.28, tilt: 0.085 },
  // Tavi shades her eyes to look for the next flock.
  tavi: { width: 0.95, phase: 2.1, period: 9.2, workLeft: arm(0.13,0.13,-0.08,0.36), workRight: arm(1.28,.12,-.23,.88), pitch: -0.18, yaw: 0.34, tilt: -0.065 },
} satisfies Record<GroveGuideId, Performance>;

export type { GuideArm } from './GuideGrip';
interface GuideJoints { body: Object3D; head: Object3D; arms: GuideArm[]; expression: number[]; hem: number[]; feet: number[]; scale: number }
const smooth = MathUtils.smoothstep;

const style = {
  juniper: { speed: .86, wave: .76, nod: 1.08, tilt: -.065, talk: arm(.57,.09,-.11,.61) },
  rowan:   { speed: 1.02, wave: .70, nod: .83, tilt: .045, talk: arm(.46,-.22,-.43,.93) },
  mira:    { speed: 1.07, wave: .68, nod: .95, tilt: -.073, talk: arm(.46,.31,.12,.76) },
  sable:   { speed: .79, wave: .57, nod: 1.16, tilt: -.036, talk: arm(.63,.21,.23,.37) },
  ferrin:  { speed: .93, wave: .86, nod: .89, tilt: .065, talk: arm(.60,.14,-.55,.84) },
  ember:   { speed: 1.19, wave: 1, nod: 1.12, tilt: -.095, talk: arm(.67,.42,-.22,.58) },
  lumen:   { speed: .82, wave: .64, nod: .98, tilt: .088, talk: arm(.41,-.15,-.71,.78) },
  tavi:    { speed: 1.15, wave: 1, nod: 1.13, tilt: .064, talk: arm(.76,.34,.14,.69) },
} satisfies Record<GroveGuideId, { speed: number; wave: number; nod: number; tilt: number; talk: ArmPose }>;

export function createGuidePerformance(id: GroveGuideId, rig: GuideJoints) {
  const pose = guidePerformances[id], acting = style[id];
  const { body, head, arms, hem, expression } = rig;
  const lead = id === 'juniper', pair = id === 'mira' || id === 'ember';
  const hinge = hem.length > 2 ? .63 : .76;
  const speakingSide = id === 'mira' ? -1 : 1;
  const feet = guideSteps(id, rig.feet, rig.scale);
  const hang = guideGrip(id, body, arms[0]);
  const react = reactions(acting.speed);
  let previousTime: number | undefined, previousYaw: number | undefined;
  let eyeX = 0, eyeY = 0, tools = 1, work = 0, speed = 0, pause = 0, heart = 0;

  return (elapsed: number, speaking: boolean, targetYaw: number, proximity: number, reduced: boolean,
    reelAge: number, warmth: number, focus?: GuideFocus, voice?: VoicePose,
    passingWave = 0, walk = 0, stride = 0, gaze?: Readonly<CharacterGaze>) => {
    const first = previousTime === undefined;
    const dt = MathUtils.clamp(elapsed - (previousTime ?? 0), 0, .1);
    previousTime = elapsed;
    const facing = gaze?.yaw ?? 0, yawSpeed = dt ? (facing - (previousYaw ?? facing)) / dt : 0;
    previousYaw = facing;
    const motion = reduced ? 0 : 1;
    const cycle = (elapsed + pose.phase) / pose.period;
    const beat = cycle - Math.floor(cycle);
    const job = occupation(id, beat);
    const pulse = elapsed * acting.speed;
    const breath = Math.sin(pulse * 1.52 + pose.phase) * motion;
    const breeze = elapsed * 1.7 + pose.phase;
    const cadence = Math.sin(pulse * 2.8 + pose.phase);
    const dancing = reelAge < festivalReel.duration;
    const cue = react(dt, speaking, targetYaw, gaze?.pitch ?? 0, proximity, reduced, warmth,
      focus, voice, passingWave, cadence, dancing);
    const { friend, listening, memory, wonder, joy, delight, wave, offer, dim } = cue;

    // The invitation travels round the circle. Mira and Ember answer each
    // other on the same beat. Keep the lead on the shared waltz marks.
    const entry = lead ? 0 : pair ? festivalReel.bar : festivalReel.bar * (1 + Math.floor(pose.phase) % 3);
    const dance = dancing ? smooth(reelAge, entry, entry + .54)
      * (1 - smooth(reelAge, festivalReel.finalNote, festivalReel.duration)) * (lead || pair ? 1 : .52) : 0;
    const step = lead && dancing ? waltzStep(reelAge, 'juniper', reduced) : undefined;
    const sway = dancing ? reelSway(reelAge) * dance * motion * (pair ? -1 : 1) : 0;
    const count = dancing ? (reelAge - festivalReel.firstBeat) / festivalReel.beat : 0;
    const music = dance * motion * Math.sin(Math.PI * count * 2 / 3 + (id === 'mira' ? Math.PI : 0));
    const curtsey = step?.bow ?? (dancing ? reelBow(reelAge, id === 'ember') * (pair ? 1 : .46) : 0);
    const gait = feet(dt, walk, stride, yawSpeed, reduced, sway, step);
    const { drive, weight, rise, pace, turning } = gait;
    const concern = Math.max((1-warmth) * (1-friend*.58) * (1-wonder), memory) * (1-dance);
    // Finish the movement before picking up a tool again. In particular,
    // a keeper stopping mid-stride should greet us without an extra reach.
    if (walk > .01 || wave > .03 || friend > .38 || listening > .1 || dancing) pause = .65;
    else pause = Math.max(0, pause - dt);
    const free = 1 - Math.max(listening, cue.speaking, wave, delight, dance, pace);
    const activity = pause ? 0 : job.up * free * (1 - .87*friend);
    if (first || reduced) {
      work = reduced ? 0 : activity;
      speed = 0;
    } else {
      const rate = activity > work ? 7.4 : 10, decay = Math.exp(-rate*dt);
      const impulse = (speed + rate*(work-activity))*dt;
      work = activity + (work-activity+impulse)*decay;
      speed = (speed - rate*impulse)*decay;
    }
    const sweep = job.sweep * work + music, stroke = job.pulse * work + music;
    const rest = motion * (1 - Math.max(work, friend, dance, pace));
    const idle = Math.sin(1.12*pulse + pose.phase) * rest;
    const listeningBeat = listening * (1 - cue.speaking) * motion;
    const nod = cue.nod * motion * (1 - listening);
    const stress = cue.accent * (1 - dim);
    const tell = motion * (.18*listening + .17*memory + .36*cue.speaking + .39*stress)
      * (1-wave) * (1-.79*dim);
    const flourish = Math.sin((cue.hello-.43)*10.3) * wave;

    // Load the supporting leg, then let the opposite shoulder follow. All
    // rotations pivot a little lower for a full skirt so the front pleat
    // stays over the knees even when a bow interrupts a gesture.
    const roll = -.035*weight + .016*idle - .043*sway + pose.tilt*.19*work + .023*wave;
    const lean = .024*pace + .044*concern + .041*work + .024*listeningBeat
      + cue.bow*.17 + .023*stress - .026*delight + .14*curtsey;
    const shift = .014*weight - .011*idle + .018*sway - .011*work;
    body.rotation.set(lean, sway*.15 + friend*cue.yaw*.12 + work*pose.yaw*.29
      - .075*drive + .073*turning + .054*cue.emphasis*stress + .048*sweep, roll, 'YXZ');
    body.position.set(shift + hinge*Math.sin(roll), .005*breath + .014*rise - .016*pace
      - .011*Math.abs(sway) - .014*concern + .017*delight + .009*wave - .014*curtsey,
      -hinge*Math.sin(lean) + (hinge-.44)*Math.sin(.14*curtsey));
    hem[0] = Math.sin(breeze)*motion*(.57+.43*warmth) - .54*weight + .66*turning;
    hem[1] = Math.cos(breeze)*motion*(.57+.43*warmth) + .73*drive - .53*turning;
    if (hem.length > 2) hem[2] = .09*pace + .145*Math.abs(turning) + .17*dance + .052*curtsey;

    // Shift the eyes first. The head follows the visitor and the shoulders
    // settle last. A keeper glancing back to a task breaks eye contact only
    // briefly while listening, never on every syllable.
    const scan = phrase(beat,.015,.067,.13,.21) - .83*phrase(beat,.739,.793,.898,.965);
    const attentive = friend * (1 - cue.speaking) * motion;
    const tilt = attentive * (.054 + .031*Math.sin(2.1*pulse + pose.phase));
    const pitch = -.022 + concern*(.105 - .06*friend) + .068*memory + friend*cue.pitch
      + work*(pose.pitch + job.nod) - .17*delight - .074*wonder - lean*.45
      + acting.nod*(.176*nod + .083*cue.settle - .051*stress + .023*listeningBeat*cadence);
    head.rotation.set(pitch + cue.bow + curtsey*.22 - .016*rise,
      work*(pose.yaw + job.gaze) + cue.yaw*friend*.78 + cue.turn + .141*scan*rest - .061*turning + .045*drive,
      work*pose.tilt + breath*.018 + friend*acting.tilt + tilt*Math.cos(pose.phase*2)
        + nod*.044 + wave*.067 + .024*weight - .028*cue.emphasis*stress - .036*sway, 'YXZ');

    const age = (elapsed + pose.phase) % (7.71 + .19*pose.phase);
    const blinks = Math.max(phrase(age,.07,.143,.178,.294), phrase(age,3.26,3.34,3.36,3.49),
      .76*phrase(age,3.59,3.64,3.66,3.77), cue.blink);
    const direct = (targetYaw-cue.yaw)*friend*1.31 + cue.yaw*friend*.41 + cue.turn*.66
      + ((focus?.turn ?? 0) - cue.turn)*1.9;
    const glance = attentive*.115*Math.tanh(Math.sin(pulse*1.74+pose.phase)*4);
    const aimX = MathUtils.clamp(direct + glance + .57*rest*scan + work*(pose.yaw+job.gaze), -1, 1);
    const aimY = MathUtils.clamp(-.44*memory - .28*cue.bow + .18*delight + .09*wave
      + work*job.lift - .74*friend*cue.pitch + rest*.15*scan, -1, 1);
    eyeX = reduced ? aimX : MathUtils.damp(eyeX, aimX, 24, dt);
    eyeY = reduced ? aimY : MathUtils.damp(eyeY, aimY, 19, dt);
    expression[0] = Math.max(focus?.shut ?? 0, smooth(curtsey,.72,.98), motion*blinks, work*job.shut);
    expression[1] = cue.jaw;
    expression[2] = MathUtils.clamp(.11 + warmth*.49 + friend*.19 + wave*.31 + joy*.39
      + wonder*.49 + delight*.56 + dance*.34 - memory*.39 - cue.round*.18 + .12*work*job.shut, 0, 1);
    expression[3] = Math.min(1, friend*.14 + wave*.42 + cue.voiceLevel*.46 + stress*.23 + wonder*.46 + delight*.55);
    expression[4] = eyeX;
    expression[5] = concern*.88;
    expression[6] = cue.round;
    expression[7] = eyeY;
    expression[8] = MathUtils.clamp(acting.tilt*3.1 + stress*cue.emphasis*.43 + wave*.28 + .24*sweep, -1, 1);
    expression[9] = Math.min(1, joy*.43 + wave*.34 + delight*.61 + .32*cue.settle + .17*dance + (id === 'tavi' ? .49*work : 0));

    if (step) {
      const blend = phrase(reelAge,0,.34,festivalReel.duration-.52,festivalReel.duration);
      const meet = (from: number, to: number) => MathUtils.lerp(from, to, blend);
      body.rotation.set(meet(lean,.247*curtsey), meet(body.rotation.y,sway*.091), meet(roll,-.077*sway));
      body.position.set(meet(body.position.x,-.032*sway),
        meet(body.position.y,.004*breath + step.rise*.047 - .029*step.travelling - .048*curtsey),
        meet(body.position.z,-Math.sin(body.rotation.x)*.45));
      head.rotation.set(meet(head.rotation.x,.054 + .306*curtsey - .026*step.rise),
        meet(head.rotation.y,-.085*sway), meet(head.rotation.z,acting.tilt + .066*sway));
      expression[4] = meet(eyeX,-.12*sway);
      expression[7] = meet(eyeY,.07*step.rise);
      hem[0] += sway + .87*step.twirl;
      hem[1] += .9*step.rise + step.twirl;
      hem[2] = meet(hem[2],.62*step.travelling + .34*step.twirl + .25*curtsey);
    }
    if (lead) {
      tools = step ? 1 - phrase(reelAge, .015,.265,festivalReel.duration-.4,festivalReel.duration-.01)
        : Math.min(1, tools + 5*dt);
      if (reduced) tools = step ? 0 : 1;
    }

    for (const [i, { shoulder, elbow, hand, tool, ribbons }] of arms.entries()) {
      const side = i ? 1 : -1;
      const target = i ? pose.workRight : pose.workLeft;
      const staff = !i && (id === 'ferrin' || id === 'sable');
      // Mira greets with the ribbon wand. Lumen lifts the lantern slightly
      // while waving with the free hand.
      const speak = side === speakingSide;
      const hail = speak ? wave*(acting.wave + .16) : id === 'lumen' ? .34*wave : 0;
      const story = speak ? tell : 0;
      const talk = acting.talk;
      const swing = pair ? stroke*(i ? -.64 : 1) : 0;
      const carry = !i && tool ? id === 'rowan' ? .27 : id === 'lumen' ? .21 : .076 : 0;
      const reach = MathUtils.lerp(.071 + carry + .018*breath, target.lift, work)
        + hail*.95 + story*talk.lift + swing*.27 - side*.29*drive;
      const spread = MathUtils.lerp(.089 + warmth*.038 + .012*idle, target.spread, work)
        + hail*.37 + story*talk.spread + .091*sweep;
      const arc = pair ? .62 : .36;
      shoulder.rotation.set(-reach - dance*arc - delight*.33,
        target.turn*work + story*(talk.turn - side*.19*cue.emphasis*stress) + .13*sweep,
        side*(spread + dance*.31 + delight*.16) + sway*.154, 'ZXY');
      elbow.rotation.set(-MathUtils.lerp((i ? .14 : .185) + .44*carry, target.bend, work)
          - hail*1.12 - story*talk.bend - dance*.42 - delight*.56 - .13*pace,
        -side*story*.25, (speak ? -side*flourish*acting.wave*.39 : 0) + swing*.17);
      if (i && offer > 0) {
        shoulder.rotation.x = MathUtils.lerp(shoulder.rotation.x, -1.08, offer);
        shoulder.rotation.z = MathUtils.lerp(shoulder.rotation.z, .06, offer);
        elbow.rotation.x = MathUtils.lerp(elbow.rotation.x, -.39, offer);
        elbow.rotation.y = MathUtils.lerp(elbow.rotation.y, -.27, offer);
      }
      if (hand) {
        const open = Math.min(1, hail + .69*story + .91*work + .68*dance + delight + offer);
        hand.morphTargetInfluences![0] = .11 + open*.89;
        hand.rotation.set(-.59 - open*.27 + .097*drive, side*(1.6*story - .24*open),
          side*(.29*flourish - .126*open + .074*sweep), 'XZY');
      }
      if (lead && tool) {
        // The floor places the basket beside the garland for the full reel.
        elbow.morphTargetInfluences![0] = 1 - tools;
        tool.visible = i ? tools > .001 : !step;
        tool.scale.setScalar(i ? Math.max(.001,tools) : 1);
      }
      if (step) holdHands(step, side, body, shoulder, elbow, 0, rig.scale);
      if (staff) {
        shoulder.rotation.set(0, 0, 0);
        elbow.rotation.set(0, 0, 0);
      }
      if (ribbons) {
        const flick = breeze + stroke*1.24 + sway*1.7 + flourish;
        ribbons[0] = Math.sin(flick) * (.38 + .62*work + dance*.52) * motion;
        ribbons[1] = Math.cos(flick) * (.38 + .62*work + dance*.52) * motion;
      }
    }
    const bell = id === 'ember' ? .34*flourish : 0;
    const wand = id === 'mira' ? .64*flourish + .3*cue.emphasis*stress : 0;
    hang(dt, reduced, gait.plant, gait.caneLift, turning, stroke + bell, sweep + wand, breath);
    // The eyes show recognition before the hand reaches for the heart.
    // Return by the same arc if a line is skipped.
    const intent = motion * (1 - work) * (1 - wave);
    heart = reduced || step ? 0 : MathUtils.damp(heart, joy*intent, 6.1, dt);
    if (!step) {
      // Release a nearly idle constraint before the head turns to another
      // person. Otherwise even the last few degrees can twist a wrist.
      const contact = MathUtils.clamp((work-.04)/.93,0,1);
      workContact(id, arms, head, contact, job.scan);
      salute(id, arms[1], head, wave*(1-work), flourish);
      storyContact(id, arms[1], smooth(memory*intent,0,1), heart, offer*intent);
    }
    return cue.voiceLevel;
  };
}
