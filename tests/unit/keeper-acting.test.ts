import { Box3, MathUtils, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createGroveGuide } from '../../src/assets/GroveGuides';
import { guidePerformances } from '../../src/assets/GuidePerformance';
import { strideRadiansPerMetre } from '../../src/assets/GuideSteps';
import { surveyPoint } from '../../src/assets/RowanSurvey';
import { keeperRounds } from '../../src/render/Residents';
import { ReelPlayhead } from '../../src/content/festivalReel';
import { NPC } from '../../src/entities/NPC';

vi.mock('../../src/assets/GroundingShadow', () => ({
  createGroundingShadow: () => new Mesh(undefined, new MeshBasicMaterial()),
}));

function actor(id: keyof typeof guidePerformances) {
  const guide = createGroveGuide(id, '#9edfa5');
  guide.applyStage('thriving');
  const mesh = (part: string) => guide.group.getObjectByName(id + '-' + part) as Mesh;
  const { period, phase } = guidePerformances[id];
  const work = (beat: number) => guide.updateMotion((3 + beat)*period - phase, 0, true, false);
  return { guide, mesh, work };
}

describe('keeper performances', () => {
  it.each(['ferrin', 'ember', 'lumen', 'tavi'] as const)('keeps a supporting foot on the path as %s walks', id => {
    const { guide, mesh } = actor(id);
    const boots = mesh('boots'), vertices = boots.geometry.getAttribute('position');
    const soles = [new Vector3(), new Vector3()];
    const probes = [-1, -1], height = [Infinity, Infinity];
    for (let i = 0; i < vertices.count; i++) {
      const foot = vertices.getX(i) < 0 ? 0 : 1;
      if (vertices.getY(i) < height[foot]) {
        probes[foot] = i;
        height[foot] = vertices.getY(i);
      }
    }
    const lifted = [0, 0];
    let drift = 0, supported = 0;
    for (let frame = 0; frame < 192; frame++) {
      const time = frame / 60, distance = time * .52;
      guide.group.position.z = distance;
      guide.updateMotion(time, 1, true, false, undefined, distance * strideRadiansPerMetre);
      for (let i = 0; i < 2; i++) {
        const previous = soles[i];
        const point = boots.localToWorld(boots.getVertexPosition(probes[i], new Vector3()));
        lifted[i] = Math.max(lifted[i], point.y);
        const floor = height[i] * guide.group.scale.y + .00001;
        if (frame && previous.y <= floor && point.y <= floor) {
          supported++;
          drift = Math.max(drift, previous.distanceTo(point));
        }
        previous.copy(point);
      }
    }
    expect(Math.min(...lifted)).toBeGreaterThan(.04);
    expect(supported).toBeGreaterThan(80);
    expect(drift).toBeLessThan(.00012);
  });

  it.each(['sable', 'ferrin'] as const)('keeps the end of %s’s staff on the ground through work and dialogue', id => {
    const { guide, mesh, work } = actor(id);
    const box = new Box3();
    let distance = 0, clearance = Infinity;
    const staff = mesh('left-tool'), elbow = mesh('left-forearm');
    for (let i = 0; i < 100; i++) {
      const speaking = i > 52;
      guide.setSpeaking(speaking);
      guide.setAttention?.(.48, speaking ? 1 : 0, false, speaking ? { mood: 'reunion' } : undefined);
      work(i / 100);
      guide.group.updateMatrixWorld(true);
      distance = Math.max(distance, Math.abs(box.setFromObject(staff, true).min.y));
      const joint = staff.worldToLocal(elbow.getWorldPosition(new Vector3()));
      clearance = Math.min(clearance, Math.hypot(joint.x, joint.z));
    }
    expect(distance).toBeLessThan(.009);
    expect(clearance).toBeGreaterThan(.14);
  });

  it('traces the moving paper from one end of Rowan’s trail to the other', () => {
    const { mesh, work } = actor('rowan');
    const hand = mesh('right-hand'), paper = mesh('left-tool');
    for (let i = 0; i <= 58; i++) {
      work(i / 100);
      if (i !== 32 && i !== 43 && i !== 58) continue;
      const [u, v] = i === 32 ? [.38, .46] : i === 43 ? [.56, .56] : [.77, .66];
      const mark = new Vector3(...surveyPoint(u, v)).add(new Vector3(.077, .394, -.125));
      let closest = Infinity;
      const point = new Vector3();
      for (let j = 0; j < hand.geometry.getAttribute('position').count; j++) {
        paper.worldToLocal(hand.localToWorld(hand.getVertexPosition(j, point)));
        closest = Math.min(closest, point.distanceTo(mark));
      }
      expect(closest).toBeLessThan(.014);
    }
  });

  it('shades Tavi’s eyes without flipping her wrist as she scans the sky', () => {
    const { guide, mesh, work } = actor('tavi');
    const hand = mesh('right-hand');
    const current = new Quaternion(), prior = new Quaternion();
    let highest = 0, speed = 0;
    for (let i = 0; i < 540; i++) {
      work(i / 540);
      highest = Math.max(highest, hand.getWorldPosition(new Vector3()).y / guide.group.scale.y);
      hand.getWorldQuaternion(current).normalize();
      if (i) speed = Math.max(speed, prior.angleTo(current));
      prior.copy(current);
    }
    expect(highest).toBeGreaterThan(1.45);
    expect(speed).toBeLessThan(.2);
  });

  it.each(['rowan', 'ferrin', 'tavi'] as const)('interrupts %s’s task with a greeting and a line without reversing the wrist', id => {
    const { guide, mesh } = actor(id);
    const hand = mesh('right-hand'), previous = new Quaternion();
    const { period, phase } = guidePerformances[id];
    let max = 0;
    for (const [i, look] of [-.75, .75].entries()) {
      // Arrive as the hand reaches the face or map, then start a conversation
      // halfway through the greeting on either side of the keeper.
      const arrival = period * (3.32 + i) - phase;
      for (let frame = -84; frame < 90; frame++) {
        const t = frame / 60, speaking = t > .6;
        guide.setAttention?.(look, MathUtils.smoothstep(t, 0, .2), false, speaking ? { mood: 'listening' } : undefined);
        guide.setSpeaking(speaking, { open: .42, round: .3 });
        guide.updateMotion(arrival + t, 0, true, false);
        if (t >= 0) max = Math.max(max, previous.angleTo(hand.quaternion));
        previous.copy(hand.quaternion);
      }
    }
    expect(max).toBeLessThan(.35);
  });

  it('brings the bloom to Juniper’s nose, then frees both hands for the dance and picks the props back up', () => {
    const { guide, mesh, work } = actor('juniper');
    for (let i = 0; i < 55; i++) {
      work(i / 100);
      if (i === 36 || i === 50) {
        const flower = mesh('right-tool').localToWorld(new Vector3(-.079, -.079, .069));
        const nose = mesh('portrait').localToWorld(new Vector3(0, .15, .2));
        expect(flower.distanceTo(nose)).toBeLessThan(.04);
      }
    }
    const clock = new ReelPlayhead();
    let age = 0;
    vi.spyOn(clock, 'age').mockImplementation(() => age);
    guide.startReel?.(clock);
    for (age of [0, .1, .3, 7, 14, 15.98, 16]) {
      guide.updateMotion(40 + age, 0, true, false);
      for (const side of ['right', 'left']) {
        const grip = mesh(side + '-forearm');
        const open = grip.morphTargetInfluences![0];
        if (age === .1) expect(open).toBeGreaterThan(0);
        if (age >= .3 && age < 15) {
          expect(open).toBe(1);
          expect(mesh(side + '-tool').visible).toBe(false);
        }
        if (age === 16) expect(mesh(side + '-tool').visible).toBe(true);
        if (age === 16) expect(open).toBe(0);
      }
    }
  });

  it('gives the return and farewell different poses, even during a quiet pause', () => {
    const ferrin = actor('ferrin'), sable = actor('sable');
    ferrin.guide.setAttention?.(0, 1, false, { mood: 'reunion' });
    sable.guide.setAttention?.(0, 1, false, { mood: 'listening', offer: 1 });
    for (let i = 0; i <= 48; i++) {
      ferrin.guide.updateMotion(i / 30, 0, true, false);
      sable.guide.updateMotion(i / 30, 0, true, false);
    }
    const palm = ferrin.mesh('right-hand').localToWorld(new Vector3(0, -.04, 0));
    const heart = ferrin.mesh('festival-pin').getWorldPosition(new Vector3());
    expect(palm.distanceTo(heart)).toBeLessThan(.15);
    const light = sable.mesh('right-hand');
    const up = new Vector3(0, 0, -1).applyQuaternion(light.getWorldQuaternion(new Quaternion()));
    expect(up.y).toBeGreaterThan(.85);
    expect(light.getWorldPosition(new Vector3()).y).toBeGreaterThan(1.25);
  });

  it('finishes planting the boots before resuming interrupted rounds', () => {
    const keeper = new NPC({
      id: 'ember', regionId: 'cinder_meadow', displayName: 'Ember', accent: '#fff', position: [0, 0, 0],
      dialoguePools: { blighted: [], awakening: [], thriving: [] },
    });
    keeper.object.userData.baseRotationY = 0;
    const at = keeper.object.position;
    const rounds = keeperRounds(keeper, []);
    let t = 0;
    const move = (distance: number) => {
      keeper.update(t += 1 / 60);
      rounds(1 / 60, false, new Vector3(distance, 1.1, at.z));
    };
    for (let i = 0; i < 393; i++) move(7);
    expect(at.z).toBeGreaterThan(1);
    const interrupted = at.z;
    for (let i = 0; i < 60; i++) move(i % 2 ? 4.13 : 4.07);
    expect(at.z).toBe(interrupted);
    const soles = keeper.object.getObjectByName('ember-boots') as Mesh;
    expect(Math.max(...soles.morphTargetInfluences!.map(Math.abs))).toBeLessThan(.001);
    for (let i = 0; i < 60; i++) move(7);
    expect(at.z).toBeGreaterThan(interrupted + .1);
  });

  it('turns through the angle seam toward a visitor without a spin or instant about-face', () => {
    const keeper = new NPC({
      id: 'tavi', regionId: 'cloudmill_ridge', displayName: 'Tavi', accent: '#fff', position: [0, 0, 0],
      dialoguePools: { blighted: [], awakening: [], thriving: [] },
    });
    keeper.update(0);
    let turn = 0;
    for (let i = 1; i < 110; i++) {
      const old = keeper.object.rotation.y;
      keeper.setSpeaking(false, new Vector3(.025*Math.cos(i), 1.1, -1.27));
      keeper.update(i / 60);
      const change = Math.abs(keeper.object.rotation.y - old);
      expect(change).toBeLessThan(.13);
      turn += change;
    }
    expect(turn).toBeLessThan(3.45);
    expect(Math.abs(keeper.object.rotation.y)).toBeCloseTo(Math.PI, 1);
  });

  it('holds a quiet listening pose under reduced motion across work, walking and greeting cues', () => {
    const { guide, mesh } = actor('lumen');
    guide.setAttention?.(.23, 1, true, { mood: 'listening' });
    function pose(age: number) {
      guide.updateMotion(age, 1, true, false, undefined, 3*age, 1);
      guide.group.updateMatrixWorld(true);
      return ['portrait', 'garments', 'right-hand', 'left-tool', 'boots', 'expression']
        .flatMap(key => [...mesh(key).matrixWorld.elements, ...(mesh(key).morphTargetInfluences ?? [])]);
    }
    const rest = pose(0);
    for (let i = 1; i < 40; i++) expect(pose(i / 3)).toEqual(rest);
  });
});
