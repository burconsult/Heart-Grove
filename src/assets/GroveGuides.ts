import { sculptDetail } from '../render/SculptDetail';
import { Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { festivalReel, type ReelPlayhead } from '../content/festivalReel';
import type { VoicePose } from '../audio/SpeechMotion';
import type { GardenerCharacterVisual, GuideFocus } from './CharacterVisual';
import { createGroundingShadow } from './GroundingShadow';
import { GroveFigureSculpt } from './GroveFigureSculpt';
import { addFacialExpressions, expressionMaterial } from './FacialExpressions';
import { GUIDE_PALETTES, sculptPortrait, type GroveGuideId } from './GroveGuidePortraits';
import { createGuidePerformance, guidePerformances, type GuideArm } from './GuidePerformance';
import { coversKnees, rigGuideFootwork, rigHangingCloth } from './GuideCloth';
import { addGuideNeedlework } from './GuideWardrobeDetails';
import { createGardenerHand } from './GardenerHands';
import { sculptArm, sculptGrip, sculptEquipment, sculptWardrobe } from './GroveGuideWardrobe';
import { sculptSporeLanternCaps } from './PocketGuideWardrobe';

import { characterPaint } from './CharacterPaint';
import { giftFeather } from './PocketGuideHeadwear';
import { keeperBloom } from './KeeperBloom';
import { createGuideCurls } from './GuideCurls';

/** Once Juniper sets down the basket and flower she opens the same fingers
 * to meet the gardener. The sleeve and palm stay on their original rig. */
function openGrip(elbow: Mesh, side: number, gripStart: number, pigment: MeshStandardMaterial) {
  const released = new GroveFigureSculpt();
  sculptGrip('juniper', side, released, 1);
  const open = released.finish('open grip', pigment).geometry;
  const closed = elbow.geometry;
  for (const channel of ['position', 'normal'] as const) {
    const source = closed.getAttribute(channel), target = open.getAttribute(channel);
    const delta = new Float32Array(source.count * 3);
    const start = gripStart * 3;
    for (let i = 0; i < target.array.length; i++) delta[start+i] = target.array[i] - source.array[start+i];
    closed.morphAttributes[channel] = [new Float32BufferAttribute(delta, 3)];
  }
  closed.morphTargetsRelative = true;
  elbow.updateMorphTargets();
  open.dispose();
}

export function createGroveGuide(id: GroveGuideId, accent: string): GardenerCharacterVisual {
  const palette = GUIDE_PALETTES[id];
  const group = new Group();
  group.name = id + '-guide';
  group.scale.setScalar(palette.scale);
  const light = { value: 0 };
  const pigment = characterPaint('figure', light);
  const fabric = characterPaint('cloth', light);
  const boots = new GroveFigureSculpt();
  const clothing = new GroveFigureSculpt();
  sculptWardrobe(id, boots, clothing);
  addGuideNeedlework(id, clothing, boots);
  const body = clothing.finish(id + '-garments', fabric);
  const hem = rigHangingCloth(body, 0.875, 0.5, 0.018, 0, coversKnees(id));
  const pose = guidePerformances[id];
  body.scale.x = pose.width;
  const legs = boots.finish(id + '-boots', pigment);
  const feet = rigGuideFootwork(legs, id);
  group.add(legs, body);
  const shadow = createGroundingShadow(1.05, 0.74, 0.46);
  shadow.position.y = 0.036;
  group.add(shadow);

  const portrait = new GroveFigureSculpt();
  const faceDetails = new GroveFigureSculpt();
  const parts = sculptPortrait(id, portrait, faceDetails);
  // A bright response to dialogue can light the costume, but only actual
  // repairs should bring colour back into a keeper's face.
  const complexion = { value: 0 };
  const head = portrait.finish(id + '-portrait', characterPaint('face', complexion, parts.skinVertices, parts.freckles));
  head.position.set(0, 1.338, 0.005);
  const features = faceDetails.finish(id + '-expression', expressionMaterial(parts.iris, complexion));
  const expression = addFacialExpressions(features, parts, head.material);
  features.position.y = 0.204;
  const curls = createGuideCurls(id, light, expression);
  head.add(features, curls);
  const plume = id === 'tavi' ? giftFeather().finish('A feather from the flock', pigment) : null;
  if (plume) {
    plume.position.set(.129,.308,.132);
    plume.visible = false;
    head.add(plume);
  }
  body.add(head);

  const arms: GuideArm[] = [-1, 1].map(side => {
    const upper = new GroveFigureSculpt(), lower = new GroveFigureSculpt(), gear = new GroveFigureSculpt();
    sculptArm(id, side, upper, lower);
    const ribbonsStart = sculptEquipment(id, side, gear);
    const gripStart = lower.vertexCount;
    if (gear.vertexCount) sculptGrip(id, side, lower);
    const prefix = `${id}-${side < 0 ? 'left' : 'right'}`;
    const shoulder = upper.finish(prefix + '-sleeve', fabric);
    const elbow = lower.finish(prefix + '-forearm', pigment);
    if (id === 'juniper') openGrip(elbow, side, gripStart, pigment);
    shoulder.position.set(side * 0.173, 1.237, 0);
    elbow.position.set(side * 0.056, -0.198, -0.006);
    elbow.geometry.translate(-elbow.position.x, -elbow.position.y, -elbow.position.z);
    shoulder.add(elbow);
    body.add(shoulder);
    if (!gear.vertexCount) {
      const hand = createGardenerHand(side, pigment, palette.skin);
      hand.name = prefix + '-hand';
      hand.position.set(side*.016,-.153,.104);
      hand.rotation.x = -.63;
      elbow.add(hand);
      return { shoulder, elbow, hand };
    }
    const tool = gear.finish(prefix + '-tool', pigment);
    const handX = side * 0.077, handY = -0.394, handZ = 0.125;
    // Slide the grip up a hand's breadth so the shaft clears the wrist
    // and the keeper can lean a bent elbow over a planted staff.
    const shaft = side < 0 && (id === 'ferrin' || id === 'sable');
    tool.geometry.translate(-handX + (shaft && id === 'ferrin' ? .003 : 0), -handY - (shaft ? .099 : 0), -handZ);
    tool.position.set(handX - elbow.position.x, handY - elbow.position.y, handZ - elbow.position.z);
    elbow.add(tool);
    if (id === 'lumen' && side < 0) {
      const phosphor = new MeshStandardMaterial({
        vertexColors: true, emissive: '#ade9bc', emissiveIntensity: 0.72, roughness: 0.76,
      });
      const caps = sculptSporeLanternCaps().finish('Spore lantern glow', phosphor);
      caps.position.set(-handX, -handY, -handZ);
      tool.add(caps);
    }
    const ribbons = ribbonsStart === undefined ? undefined : rigHangingCloth(tool, -0.187 - handY, 0.32, 0.095, ribbonsStart);
    return { shoulder, elbow, tool, ribbons };
  });

  const claspMaterial = new MeshStandardMaterial({
    color: accent, emissive: accent, roughness: 0.36, metalness: 0.24, emissiveIntensity: 0.075,
  });
  const clasp = new Mesh(new SphereGeometry(1, 10, 6), claspMaterial);
  clasp.name = id + '-festival-pin';
  clasp.position.set(0, ['juniper', 'ferrin', 'mira'].includes(id) ? 1.216 : 1.254, 0.166);
  const { bud, animate: unfold } = keeperBloom(id);
  bud.position.copy(clasp.position).z -= .005;
  clasp.position.z += .008;
  clasp.scale.set(.0125,.014,.011);
  body.add(clasp, bud);

  sculptDetail(group, 0.018, 10);
  const perform = createGuidePerformance(id, { body, head, arms, expression, hem, feet, scale: palette.scale });
  let speaking = false, targetYaw = 0, proximity = 0, reducedMotion = false;
  let warmth = 0, targetWarmth = 0, previousTime: number | undefined;
  let voice: VoicePose | undefined, focus: GuideFocus | undefined;
  let lastTurn: number | undefined, hairSway = 0;
  let reel: ReelPlayhead | null = null;

  return {
    group,
    bust: { head, clothes: [body, ...arms.map(arm => arm.shoulder), clasp, bud] },
    setAccent(color) {
      claspMaterial.color.set(color);
      claspMaterial.emissive.set(color);
    },
    applyStage(stage, restoration) {
      targetWarmth = MathUtils.clamp(restoration ?? { blighted: 0, awakening: .48, thriving: 1 }[stage], 0, 1);
      if (previousTime === undefined || reducedMotion) {
        warmth = targetWarmth;
        light.value = complexion.value = warmth;
      }
    },
    setSpeaking(active, sample) { speaking = active; voice = sample; },
    startReel(playhead) { reel = playhead; },
    setAttention(yaw, distanceBlend, reduceMotion, intent) {
      focus = intent;
      targetYaw = yaw;
      proximity = distanceBlend;
      reducedMotion = reduceMotion;
    },
    updateMotion(elapsed, walk, _grounded, _running, gaze, stride=0, wave=0) {
      const age = reel?.age() ?? Infinity;
      if (age >= festivalReel.duration) reel = null;
      const dt = MathUtils.clamp(elapsed - (previousTime ?? elapsed), 0, .1);
      previousTime = elapsed;
      warmth = reducedMotion ? targetWarmth : MathUtils.damp(warmth, targetWarmth, 2.2, dt);
      complexion.value = warmth;
      light.value = Math.min(1, warmth + (focus?.mood === 'wonder' ? .54 : 0));
      const gait = !reducedMotion && !reel ? walk : 0;
      const speech = perform(elapsed, speaking, targetYaw, proximity, reducedMotion, age, warmth,
        focus, voice, wave, gait, stride, gaze);
      const turn = head.rotation.y + body.rotation.y + (gaze?.yaw ?? 0);
      const gust = Math.sin(elapsed * 1.83 + pose.phase) * (.26 + .38 * warmth);
      hairSway = reducedMotion ? 0 : MathUtils.clamp(hairSway * Math.exp(-8 * dt) - 4 * (turn - (lastTurn ?? turn)), -.68, .68);
      curls.morphTargetInfluences![0] = reducedMotion ? 0 : hairSway + gust;
      if (plume) {
        plume.visible = targetWarmth === 1;
        plume.scale.setScalar(Math.max(.01, MathUtils.smoothstep(warmth,.48,.91)));
        plume.rotation.z = -.06 + .11*curls.morphTargetInfluences![0];
      }
      lastTurn = turn;
      const breath = reducedMotion ? .5 : .5 + .5*Math.sin(elapsed*2.7+pose.phase);
      const glow = .25*breath + speech*.38 + (focus?.mood === 'wonder' ? .6 : 0);
      unfold(warmth, glow);
      claspMaterial.emissiveIntensity = (.61 + warmth * .94 + glow * 1.25) * (1 - .88 * (focus?.dim ?? 0));
    },
  };
}
