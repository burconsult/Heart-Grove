import { sculptDetail } from '../render/SculptDetail';
import { Color, Float32BufferAttribute, Group, MathUtils, type Vector3 } from 'three';
import { VisitorLook } from './VisitorLook';
import { createGroundingShadow } from './GroundingShadow';
import { FaunaSculpt, coatMaterial, fallowMaterial } from './FaunaSculpt';
import { woodlandPortrait, type WoodlandSpecies } from './WoodlandPortrait';
import { woodlandLeg, footfall } from './WoodlandGait';
export type { WoodlandSpecies } from './WoodlandPortrait';

export interface AnimalVisualRig {
  object: Group;
  update(elapsed: number, reducedMotion?: boolean): void;
  sip(amount: number): void;
  setMoving(moving: boolean, sprinting: boolean, speed?: number): void;
  greet(visitor?: Readonly<Vector3>): void;
  triggerIdleGesture(): void;
}

const foxBrush = new Color('#f7d9aa');
const wolfBrush = new Color('#c9bcab');

const coats = {
  fox: { back: '#ad4529', side: '#d77438', belly: '#ffe9c0', guard: '#553734', socks: '#483837' },
  wolf: { back: '#4c485c', side: '#827e8c', belly: '#e7d5b4', guard: '#494452', socks: '#ac9b88' },
  deer: { back: '#9b633e', side: '#c58951', belly: '#f5dfb4', guard: '#71513d', socks: '#9c7653' },
};
export function createWoodlandAnimal(
  species: WoodlandSpecies,
  height = species === 'fox' ? 0.84 : 0.92,
  options: { antlers?: boolean } = {},
): AnimalVisualRig {
  const deer = species === 'deer',
    wolf = species === 'wolf',
    pelt = coats[species];
  const material = coatMaterial();
  const object = new Group(),
    model = new Group();
  const crowned = deer && Boolean(options.antlers);
  object.name = crowned ? 'Garden stag' : 'Garden ' + species;
  object.add(model);
  const shoulder = deer ? 0.64 : wolf ? 0.53 : 0.47;
  const offset = shoulder - 0.47;
  const torso = new FaunaSculpt();
  const saddle = new Color(wolf ? '#434452' : deer ? '#8c6049' : '#a65031');
  const flank = new Color(pelt.side), chest = new Color(pelt.belly);
  torso.coat(
    [
      [-0.53, 0.53, 0.008, 0.038],
      [-0.47, 0.52, 0.113, 0.154],
      [-0.32, 0.53, deer ? 0.16 : 0.174, 0.195],
      [-0.205, 0.548, wolf ? 0.165 : 0.144, deer ? 0.163 : 0.151],
      [-0.085, 0.546, 0.152, deer ? 0.173 : 0.156],
      [0.1, 0.53, 0.169, wolf ? 0.224 : 0.188],
      [0.27, 0.55, 0.178, 0.219],
      [0.37, 0.58, 0.143, 0.164],
      [0.415, 0.602, 0.066, 0.084],
      [0.436, 0.605, 0.006, 0.013],
    ],
    pelt.back,
    pelt.side,
    pelt.belly,
    28,
    (tint, z, top) => {
      const mantle = MathUtils.smoothstep(top, 0.17 + 0.21 * Math.sin(z * 6.7), 0.94);
      tint.lerp(saddle, mantle * (wolf ? 0.87 : 0.48));
      // Pale belly fur stops above the legs where the flank continues into the haunch and shoulder.
      const hip = 1 - MathUtils.smoothstep(z, -0.3, -0.14);
      const shoulder = MathUtils.smoothstep(z, 0.09, 0.23);
      tint.lerp(flank, 0.9 * Math.max(hip, shoulder) * (1 - MathUtils.smoothstep(top, -0.58, 0.04)));
      // The throat ruff lifts during a call. Continue the bib down the
      // brisket so the coat underneath stays pale through that movement.
      if (!deer) tint.lerp(chest, MathUtils.smoothstep(z, .297 + .042*Math.max(0, -top), .391));
    },
    4,
  );
  const neckTop = deer ? 0.9 : 0.738;
  const neck = new FaunaSculpt();
  const neckBase = 0.51,
    neckZ = 0.25;
  // Fair the throat into the chest; the curved bib is painted into the same continuous surface.
  neck.neck(
    [
      [-0.055, 0.13, 0.103, -0.043],
      [0.028, 0.157, 0.142, -0.015],
      [0.089, 0.151, 0.142, 0.025],
      [0.144, deer ? 0.106 : 0.138, 0.118, 0.054],
      [neckTop - neckBase - 0.033, deer ? 0.078 : 0.113, 0.105, 0.086],
      [neckTop - neckBase + 0.032, 0.077, 0.076, 0.12],
    ],
    pelt.back,
    pelt.side,
    pelt.belly,
  );
  if (!deer) {
    for (const side of [-1, 1]) {
      const outward: [number, number, number] = [side, 0.15, 0.15];
      // Cream throat locks fan around the moving neck, with dark guards behind the ears.
      neck.furLock([side * 0.043, 0.214, 0.146], [side * 0.084, 0.087, 0.193],
        [side * 0.095, -0.093, 0.177], 0.058, [side * 0.4, 0, 1], pelt.belly);
      neck.furLock([side * 0.074, 0.135, 0.078], [side * 0.128, 0.063, 0.072],
        [side * 0.143, -0.061, 0.015], 0.05, outward, wolf ? '#c8b99f' : '#e6bc8b');
      neck.furLock([side * 0.091, 0.221, 0.005], [side * 0.153, 0.154, -0.05],
        [side * 0.169, 0.094, wolf ? -0.155 : -0.115], 0.047, outward, pelt.back);
      if (wolf) {
        neck.furLock([side * 0.13, 0.14, -0.022], [side * 0.175, 0.105, -0.079],
          [side * 0.168, 0.014, -0.165], 0.056, outward, '#767385');
      }
    }
    neck.furLock([0, 0.191, 0.162], [0, 0.056, 0.205], [0, -0.123, 0.182],
      0.055, [0, 0, 1], wolf ? '#e4cfac' : '#ffdfad');
  }
  const trunk = torso.finish(species + ' coat', deer ? fallowMaterial(crowned) : material);
  trunk.position.y = offset;
  const neckJoint = neck.finish('Throat and breast', material);
  neckJoint.position.set(0, neckBase + offset, neckZ);
  const { head, ears, gaze, jaw } = woodlandPortrait(species, pelt, material, crowned);
  head.position.set(0, neckTop - neckBase - 0.04, 0.37 - neckZ);
  neckJoint.add(head);
  const body = new Group();
  body.add(trunk, neckJoint);
  model.add(body, createGroundingShadow(deer ? 1.05 : 0.92, 1.72, 0.41));
  const tailSculpt = new FaunaSculpt();
  if (deer) {
    tailSculpt.coat(
      [
        [-0.17, -0.1, 0.008, 0.005],
        [-0.12, -0.044, 0.05, 0.06],
        [-0.047, 0.018, 0.069, 0.068],
        [0.014, 0, 0.035, 0.04],
      ],
      pelt.back,
      pelt.belly,
      '#fff2cf',
    );
  } else {
    const tipOffset = wolf ? -0.34 : -0.27;
    tailSculpt.coat(
      [
        [-0.737, tipOffset - 0.072, 0.004, 0.009],
        [-0.692, tipOffset - 0.035, 0.045, 0.074],
        [-0.6, tipOffset + 0.035, 0.091, 0.117],
        [-0.48, tipOffset + 0.096, 0.117, 0.133],
        [-0.31, -0.074, 0.134, 0.123],
        [-0.16, -0.018, 0.111, 0.102],
        [-0.065, 0.007, 0.075, 0.075],
        [0.05, 0, 0.04, 0.045],
      ],
      pelt.back, pelt.side, pelt.belly, 24,
      (tint, z, top) => {
        const bib = wolf ? wolfBrush : foxBrush;
        const edge = -0.51 - 0.08 * top + 0.036 * Math.cos(top * 7);
        tint.lerp(bib, 1 - MathUtils.smoothstep(z, edge - 0.025, edge + 0.026));
      },
    );
    for (const side of [-1, 1]) {
      tailSculpt.furLock([side * 0.055, 0.068, -0.14], [side * 0.095, 0.018, -0.32],
        [side * 0.104, -0.083, -0.54], 0.057, [side, 0.65, 0], pelt.back);
      tailSculpt.furLock([side * 0.084, -0.052, -0.33], [side * 0.117, tipOffset + 0.078, -0.49],
        [side * 0.082, tipOffset - 0.034, -0.65], 0.052, [side, 0, 0], wolf ? pelt.side : '#cc763f');
    }
  }
  const tail = tailSculpt.finish(species + ' brush', material);
  tail.position.set(0, 0.593 + offset, -0.393);
  body.add(tail);
  // Continuous brush bends with a delay toward its tip, with no visible seam between rigid sections.
  const base = tail.geometry.getAttribute('position');
  const flex = new Float32BufferAttribute(new Float32Array(base.count * 3), 3);
  for (let i = 0; i < base.count; i++) {
    const tip = MathUtils.smoothstep(-base.getZ(i), 0, deer ? 0.17 : 0.74);
    flex.setXYZ(i, tip * tip * (deer ? 0.09 : 0.22), tip * 0.018, 0);
  }
  tail.geometry.morphTargetsRelative = true;
  tail.geometry.morphAttributes.position = [flex];
  tail.updateMorphTargets();
  const legs = [
    woodlandLeg(species, pelt, false, -1, shoulder, material),
    woodlandLeg(species, pelt, false, 1, shoulder, material),
    woodlandLeg(species, pelt, true, -1, shoulder, material),
    woodlandLeg(species, pelt, true, 1, shoulder, material),
  ];
  const paws = legs.map(() => ({ y: 0, z: 0 }));
  model.add(...legs.map((limb) => limb.root));
  model.scale.setScalar(height / (neckTop + offset - 0.04 + (deer ? 0.295 : wolf ? 0.37 : 0.42)));
  sculptDetail(model, 0.018, 13);
  const phase = Math.random() * Math.PI * 2,
    stepOffsets = [0, 0.5, 0.72, 0.22];
  let moving = false,
    sprint = false,
    speed = 0.82,
    weight = 0,
    gait = phase,
    previous = -1,
    graze = -8,
    greeting = -8;
  let drink = 0, facing = 0, pivot = 0, turning = 0;
  const listener = new VisitorLook();
  return {
    object,
    sip(amount) { drink=amount; },
    setMoving(walk, run, pace) {
      moving = walk;
      sprint = run;
      if (pace !== undefined) speed = pace;
    },
    triggerIdleGesture() {
      graze = previous;
    },
    greet(visitor) {
      greeting = previous;
      listener.begin(visitor);
    },
    update(elapsed, reducedMotion = false) {
      const delta = previous < 0 ? 0 : MathUtils.clamp(elapsed - previous, 0, 0.12);
      previous = elapsed;
      const calm = reducedMotion ? 0.28 : 1;
      weight = MathUtils.damp(weight, moving ? 1 : 0, 7.8, delta);
      const travel = shoulder*(sprint ? .962 : .743);
      const realScale = model.scale.x * object.scale.x;
      const stance = sprint ? .414 : .6;
      gait += delta*speed*stance*weight/(travel*realScale);
      const passing = Math.cos((gait - stance*.5)*Math.PI*4);
      let heave = shoulder*weight*(sprint ? -.096+.058*passing : -.091+.014*passing);
      const sniff = Math.sin(MathUtils.clamp((elapsed - graze) / 2.4, 0, 1) * Math.PI) ** 2 * (1 - weight);
      const helloAge = elapsed - greeting;
      const hello =
        MathUtils.smoothstep(helloAge, 0, 0.33) * (1 - MathUtils.smoothstep(helloAge, 1.26, 2.25)) * calm;
      // Turn the ears and muzzle first, follow with two little steps.
      // The route resumes from the new heading, with no reset on release.
      const present = listener.update(object, delta, helloAge);
      const attending = present && !moving;
      const angle = attending ? listener.angle : 0;
      const catchUp = MathUtils.smoothstep(helloAge, .042, .257);
      const turn = angle * catchUp * (1 - Math.exp(-delta * (reducedMotion ? 3.1 : 6.9)));
      object.rotation.y += turn;
      pivot += turn;
      turning = MathUtils.damp(turning, Math.min(1, Math.abs(angle)*1.7)*catchUp, 12, delta);
      facing = MathUtils.damp(facing, MathUtils.clamp(angle, -.86, .86), 16, delta);
      const listen = Math.sin(elapsed * .85 + phase) * (1 - hello);
      const nuzzle = hello * MathUtils.smoothstep(helloAge, .52, .93) * (1 - MathUtils.smoothstep(helloAge, 1.21, 1.68));
      const prance = species === 'fox' ? hello * Math.sin(Math.PI*MathUtils.clamp((helloAge-.39)/.54, 0, 1)) ** 2 : 0;
      const call = wolf ? hello * MathUtils.smoothstep(helloAge, .24, .69) * (1 - MathUtils.smoothstep(helloAge, 1.22, 1.88)) : 0;
      const flick = Math.max(0, 1 - ((elapsed + phase) % 4.1) / 0.4);
      const blinkAge = (elapsed + phase) % 4.67;
      const blink = Math.max(0, 1 - Math.abs(blinkAge - 0.09) / 0.09);
      legs.forEach((limb, i) => {
        const offset = sprint ? (i === 1 || i === 2 ? 0.5 : 0) : stepOffsets[i];
        const step = footfall(gait+offset, travel, shoulder*(sprint ? .266 : .126), stance, paws[i]);
        const stepUp = Math.max(0, Math.sin(3.7*pivot)*(i === 1 || i === 2 ? 1 : -1)) ** 2 * turning * calm;
        const paw = i === 1 ? prance : 0;
        step.z = step.z*weight + .068*paw;
        step.y = step.y*weight + .061*stepUp + .094*paw;
        heave = Math.min(heave, limb.reach(step.z, step.y));
      });
      for (let i = 0; i < legs.length; i++) legs[i].pose(paws[i].z, paws[i].y, heave);
      body.position.y = heave + 0.0025 * Math.sin(elapsed * 2.7 + phase) * calm;
      trunk.scale.y = 1 + Math.sin(elapsed * 2.7 + phase) * 0.006 * calm;
      const sip = drink*(1-hello)*(1-weight);
      body.position.y -= (deer?.14:.12)*sip;
      body.rotation.x = .26*sip - .051*prance;
      body.rotation.z = .029*prance;
      neckJoint.rotation.y = .29*facing;
      neckJoint.rotation.x = (deer ? 1.65 : 1.36)*sip + (deer ? .61 : .23)*sniff*calm -
        (deer ? .14 : .103)*hello - .29*call + (deer ? .242 : .044)*nuzzle;
      head.rotation.x = (.14+.065*Math.sin(elapsed*6))*sip +
        (deer ? .44 : .26)*sniff*calm - .123*hello - .39*call +
        (deer ? .156 : .066)*nuzzle + .032*Math.cos(gait*Math.PI*4)*weight;
      head.rotation.y = listen*(.13 - weight*.09)*calm + .64*facing;
      head.rotation.z = listen*.032*calm + (species === 'fox' ? .295 : .07)*hello - .104*nuzzle;
      jaw.rotation.x = hello*(wolf ? .061 : deer ? .039 : .148) + .246*call +
        .048*nuzzle*Math.sin(helloAge*14.9) + .083*sniff*(.5 + .5*Math.sin(elapsed*9.3));
      gaze.scale.y = 1 - .94*Math.max(blink, .81*call, deer ? .56*nuzzle : 0);
      for (const [i, ear] of ears.entries()) {
        const side = i === 0 ? -1 : 1;
        ear.rotation.y =
          side * (0.15 + 0.1 * Math.sin(elapsed * 0.71 + phase + i * 2.4) + 0.34 * hello) * calm;
        ear.rotation.z =
          side *
          (0.028 * Math.sin(elapsed * 1.16 + i) +
            0.27 * flick * Math.sin(flick * 6.4 + i) +
            0.074 * weight * Math.sin(gait * Math.PI * 2 - i)) *
          calm;
        ear.rotation.y += facing*(.17 + side*.1);
        ear.rotation.x = -sniff*.15 - hello*.14 + .093*nuzzle + side*.115*prance;
      }
      const wag = elapsed * (deer ? 2.7 : 2.3) + phase;
      tail.rotation.y =
        Math.sin(wag) * (deer ? 0.15 : 0.21) * calm + Math.sin(helloAge * 11) * hello * (deer ? 0.1 : 0.37);
      tail.rotation.x = (deer ? 0.68 : 0.32) * hello + 0.051 * Math.cos(gait * Math.PI * 2) * weight;
      tail.morphTargetInfluences![0] =
        (Math.sin(wag - .69)*.54 + Math.sin(helloAge*11 - .8)*hello*.68 - facing*.62) * calm;
    },
  };
}
