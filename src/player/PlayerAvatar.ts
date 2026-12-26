import { Group, MathUtils, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import type { PlayerCharacterVisual } from '../assets/CharacterVisual';
import { createGardenerFigure } from '../assets/GardenerFigure';
import { createGardenerOutfit } from '../assets/GardenerOutfit';
import { createGroundingShadow } from '../assets/GroundingShadow';
import { createPalmBlossom } from './PalmBlossom';
import { GardenerStride } from './GardenerStride';
import { createGardenerPerformance } from './GardenerPerformance';

export function buildPlayerAvatar(accent: string): PlayerCharacterVisual {
  const group = new Group();
  group.name = 'Gardener avatar';
  group.userData.reflectInPond = 'moving';
  group.position.y = -1.097;
  const figure = createGardenerFigure();
  const performance = createGardenerPerformance(figure);
  const { root, chest, head, limbs } = figure;
  const outfit = createGardenerOutfit(accent);
  outfit.attach(chest, limbs);
  const shadow = createGroundingShadow(1.42, 1.09, .5);
  const soleShadows = limbs.map(() => createGroundingShadow(.31, .485, .4));
  const claspMaterial = new MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.24,
    roughness: 0.29,
    metalness: 0.14,
  });
  const clasp = new Mesh(new SphereGeometry(1, 12, 8), claspMaterial);
  clasp.scale.set(0.017, 0.018, 0.01);
  outfit.attachClasp(clasp);
  const blossom = createPalmBlossom(limbs.map(limb => limb.hand), accent);
  group.add(root, shadow, ...soleShadows, blossom.mesh);

  const gait = new GardenerStride();
  let lastTime = 0;
  let reducedMotion = false;
  let accessoryTime = 0;
  return {
    group,
    offeredFlower: blossom.offeredFlower,
    get footfall() { return gait.footfall; },
    playGesture(next, reel) {
      if (!next) {
        gait.reset();
        blossom.clear();
      }
      performance.playGesture(next, reel);
      if (next === 'pulse' || next === 'dance' || next === 'tend' || next === 'bloom' || next === 'arrive') outfit.brighten();
    },
    setSpark: outfit.setSpark,
    sparkPosition: outfit.sparkPosition,
    setReducedMotion(value) {
      reducedMotion = value;
      performance.setReducedMotion(value);
    },
    setAccent(color) {
      outfit.setAccent(color);
      blossom.setAccent(color);
      claspMaterial.color.set(color);
      claspMaterial.emissive.set(color);
    },
    applyStage(stage) {
      claspMaterial.emissiveIntensity = { blighted: 0.24, awakening: 0.4, thriving: 0.58 }[stage];
    },
    setRestoredWorlds: outfit.setBloomCount,
    setSpeaking(active, speech) {
      if (!active) {
        figure.expression[1] = figure.expression[6] = 0;
        return;
      }
      figure.expression[2] = Math.max(figure.expression[2], .62);
      figure.expression[1] = speech?.open ?? 0;
      figure.expression[6] = speech?.round ?? 0;
    },
    updateMotion(elapsed, movement, grounded, sprinting, gaze, travel) {
      const dt = Math.min(.1, Math.max(0, elapsed - lastTime));
      lastTime = elapsed;
      gait.update(dt, movement, grounded, sprinting, reducedMotion, travel);
      const { pace, stride, weight, run, sprint, turn, landing, airborne, vertical, twirl } = gait;
      const breath = reducedMotion ? 0 : Math.sin(elapsed*1.7) + .19*Math.sin(elapsed*3.4-.45);
      const shift = reducedMotion || !grounded ? 0 : (1-weight)*Math.sin(elapsed*.87);
      const swing = weight * (1 - airborne);
      const drive = stride * swing;
      const brace = gait.acceleration;
      const bank = turn * (.036 + .118*pace);
      const roll = drive * (.029 + .027*run);
      const twist = drive * (.084 + .057*run);
      // The shoulders oppose the hips. Let the eyes and shoulders enter
      // a bend first, then bank into the new line of travel.
      root.position.set(0, 0, 0);
      root.rotation.set(0, 0, 0);
      chest.position.set(.004*shift, .79 + breath*.005, 0);
      chest.rotation.set(
        .018 + .15*pace + .043*sprint + .095*brace + .14*landing + airborne*(.065 - .104*vertical),
        twist + .138*turn,
        roll - shift*.023 - bank,
      );
      head.rotation.set(
        -chest.rotation.x*.77 + breath*.012 - vertical*.128 + landing*.045,
        -twist*.9 + .168*turn,
        -roll*.85 + .036*shift + bank*.34,
      );
      for (const { side, arm, elbow, hand, thigh, knee, ankle } of limbs) {
        const lead = stride * side;
        const kick = gait.lead * side;
        const forward = .5 - .5*lead;
        // Keep the right wrist clear of the satchel on the return swing.
        const bag = side > 0 ? MathUtils.smoothstep(lead, -.62, .82)*swing*(.53 + .47*run) : 0;
        thigh.rotation.set(0, 0, 0);
        knee.rotation.set(0, 0, 0);
        ankle.rotation.set(0, 0, 0);
        arm.rotation.set(
          -.043 + swing*(.222*run + lead*(.34 + .3*run + .095*sprint) - .096*run*forward) - .17*bag
            + airborne*(kick*.48 - .28 - .16*vertical)*(1 - twirl) - landing*.14,
          -side * swing*forward*.119,
          side * (.049 + .043*swing + airborne*(.37 + .74*twirl) + landing*.19) + turn*.064 + .082*bag,
        );
        elbow.rotation.set(
          -.18 - swing*(.082 + .39*run + .122*sprint + .54*run*forward) - .19*bag
            - airborne*(.31 - .22*twirl) - landing*.095,
          -side * swing*(.073 + .105*forward),
          -side * .096*swing*forward,
        );
        hand.rotation.set(.042*drive*side, 0, 0);
      }
      const acting = performance.update(elapsed, dt, pace, grounded, gaze, travel?.voiceTime, movement > .002);
      if (!acting.waltz) {
        gait.solve(figure, acting.crouch, .013*shift + .015*turn + acting.sway, acting.reach);
        figure.expression[1] = Math.max(figure.expression[1], .13*pace + .22*airborne);
        figure.expression[2] = Math.min(1, figure.expression[2] + .14*pace + .24*airborne);
        figure.expression[3] += .34*airborne;
        figure.expression[4] = MathUtils.clamp(figure.expression[4] + .46*turn, -1, 1);
        figure.expression[7] = MathUtils.clamp(figure.expression[7] + .26*vertical, -1, 1);
        figure.expression[9] += .17*pace + .39*landing;
        for (const { hand } of limbs) {
          hand.morphTargetInfluences![0] = Math.max(hand.morphTargetInfluences![0],
            .19*(1-weight) + airborne*(.38 + .38*twirl));
        }
      }
      // A shadow stays on the landing surface throughout a jump.
      shadow.position.y = .008 - gait.clearance;
      shadow.material.opacity = (.45 - .071*pace) / (1 + 1.7*gait.clearance);
      for (let i = 0; i < soleShadows.length; i++) {
        const shade = soleShadows[i], boot = gait.boots[i];
        const contact = 1 - MathUtils.smoothstep(boot.contactHeight, 0, .118);
        shade.visible = grounded && !acting.waltz && contact > 0;
        if (!shade.visible) continue;
        shade.position.set(boot.x, .009 + boot.elevation, boot.z + .034 + .064*boot.pitch);
        shade.material.opacity = contact * (.42 - Math.abs(boot.pitch)*.16);
      }
      const spin = Math.max(acting.waltz?.twirl ?? 0, twirl);
      if (!reducedMotion) accessoryTime += dt;
      const fabricPace = reducedMotion ? pace * .2 : Math.max(pace, spin*.84);
      const fabricStride = reducedMotion ? 0 : stride * (1-spin) - .84*spin;
      figure.updateAccessories(accessoryTime, fabricPace, fabricStride);
      blossom.update(dt, acting.action, acting.age, twirl, reducedMotion);
      outfit.update(accessoryTime, fabricPace, fabricStride, dt, reducedMotion, {
        turn, airborne, acceleration: brace, sprint, landing, twirl: spin, vertical,
      });
    },
  };
}
