import { Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import type { PlayerCharacterVisual } from '../assets/CharacterVisual';
import { createGardenerFigure } from '../assets/GardenerFigure';
import { createGardenerOutfit } from '../assets/GardenerOutfit';
import { createGroundingShadow } from '../assets/GroundingShadow';
import { createGardenerPerformance } from './GardenerPerformance';

export function buildPlayerAvatar(accent: string): PlayerCharacterVisual {
  const group = new Group();
  group.name = 'Gardener avatar';
  group.position.y = -1.097;
  const figure = createGardenerFigure();
  const performance = createGardenerPerformance(figure);
  const { root, chest, head, limbs } = figure;
  const outfit = createGardenerOutfit(accent);
  outfit.attach(chest, limbs);
  const shadow = createGroundingShadow(1.42, 1.09, 0.58);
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
  group.add(root, shadow);

  let lastTime = 0,
    phase = 0,
    pace = 0,
    tuck = 0,
    landing = 0,
    lastGrounded = true;
  let reducedMotion = false;
  let accessoryTime = 0;
  return {
    group,
    playGesture(next, reel) {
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
      claspMaterial.color.set(color);
      claspMaterial.emissive.set(color);
    },
    applyStage(stage) {
      claspMaterial.emissiveIntensity = { blighted: 0.24, awakening: 0.4, thriving: 0.58 }[stage];
    },
    setRestoredWorlds: outfit.setBloomCount,
    setSpeaking(active, speech) {
      if (!active) return;
      figure.expression[2] = .62;
      figure.expression[1] = speech?.open ?? 0;
      figure.expression[6] = speech?.round ?? 0;
    },
    updateMotion(elapsed, movement, grounded, sprinting, gaze) {
      const dt = Math.min(0.1, Math.max(0, elapsed - lastTime));
      lastTime = elapsed;
      const blend = 1 - Math.exp(-13 * dt);
      pace += (movement - pace) * blend;
      tuck += ((grounded ? 0 : 1) - tuck) * blend;
      landing = !lastGrounded && grounded ? 1 : landing * Math.exp(-10 * dt);
      lastGrounded = grounded;
      phase += dt * pace * (sprinting ? 13.4 : 15.5);
      const stride = Math.sin(phase),
        breath = reducedMotion ? 0 : Math.sin(elapsed * 1.7);
      const settle = reducedMotion ? 0 : (1-pace)*(1-tuck);
      const shift = settle * Math.sin(elapsed * .87);
      const groundedStride = pace * (1 - tuck);

      root.rotation.z = stride * groundedStride * 0.017;
      chest.position.x = .011 * shift;
      chest.position.y = 0.79 + breath * 0.005 + (1 - Math.cos(2 * phase)) * groundedStride * 0.011;
      chest.rotation.set(
        0.1 * pace + 0.065 * tuck + landing * 0.06,
        -stride * groundedStride * 0.104,
        -stride * groundedStride * 0.026 - shift*.028,
      );
      head.rotation.set(
        -chest.rotation.x * 0.55 + breath * 0.012,
        -chest.rotation.y * 0.65,
        .036 * shift,
      );
      const blink = (elapsed + 0.93) % 4.8;
      figure.expression[0] = !reducedMotion && blink < 0.16 ? Math.sin((Math.PI * blink) / 0.16) : 0;
      for (const { side, arm, elbow, thigh, knee, ankle } of limbs) {
        const lead = stride * side;
        const swing = Math.max(0, Math.cos(phase) * side);
        const hip =
          -lead * (0.77 + 0.19 * pace) * groundedStride -
          tuck * (side < 0 ? 0.58 : 0.27) -
          landing * 0.16;
        const bend =
          0.035 +
          swing * swing * groundedStride * (0.68 + 0.58 * pace) +
          tuck * (side < 0 ? 0.91 : 0.7) +
          landing * 0.32;
        thigh.rotation.set(hip, 0, 0);
        knee.rotation.set(bend, 0, 0);
        ankle.rotation.set(-(hip + bend) * .67 - lead * groundedStride * .1, 0, 0);
        arm.rotation.set(
          -0.055 + lead * groundedStride * 0.7 - tuck * 0.3,
          0,
          side * (0.037 + tuck * 0.3 + landing * 0.08),
        );
        elbow.rotation.set(-.18 - groundedStride * (.25 + .25 * Math.max(0, -lead)) - tuck * .3, 0, 0);
      }
      shadow.visible = grounded;
      shadow.material.opacity = 0.58 - 0.08 * pace;
      const waltz = performance.update(dt, pace, grounded, gaze);
      if (!gaze && !waltz && settle > 0) {
        const glance = settle * Math.tanh(4*Math.sin(elapsed * 1.36));
        figure.expression[4] += glance * .126;
        figure.expression[2] += settle * (.17 + .06*breath);
        head.rotation.y += settle * .046 * Math.sin(elapsed*1.36-.4);
      }
      // Follow the lower sole through heel strike, toe-off and a crouch.
      let floor = Infinity;
      for (const { thigh, knee, ankle } of limbs) {
        const hip = thigh.rotation.x;
        const shin = hip + knee.rotation.x;
        const boot = shin + ankle.rotation.x;
        const soleY = thigh.position.y + knee.position.y * Math.cos(hip) + ankle.position.y * Math.cos(shin)
          - 0.078 * Math.cos(boot) - (boot > 0 ? 0.146 : -0.078) * Math.sin(boot);
        floor = Math.min(floor, soleY + thigh.position.x * Math.sin(root.rotation.z));
      }
      const flight = sprinting ? pace * 0.073 * stride * stride : 0;
      if (!waltz) root.position.y = (flight - floor) * (1 - tuck);
      const turn = waltz?.twirl ?? 0;
      if (!reducedMotion) accessoryTime += dt;
      const fabricPace = reducedMotion ? pace * 0.2 : Math.max(pace, turn * .84);
      const fabricStride = reducedMotion ? 0 : stride * (1 - turn) - .84 * turn;
      figure.updateHair(accessoryTime, fabricPace, fabricStride);
      outfit.update(accessoryTime, fabricPace, fabricStride, dt, reducedMotion);
    },
  };
}
