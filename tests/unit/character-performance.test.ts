import { Box3, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type ShaderMaterial, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { getGuideAppearance } from '../../src/entities/NPC';
import { AnimalActor } from '../../src/entities/AnimalActor';
import { buildPlayerAvatar } from '../../src/player/PlayerAvatar';
import { createGroveGuide } from '../../src/assets/GroveGuides';

vi.mock('../../src/assets/GroundingShadow', () => ({
  createGroundingShadow: () => new Mesh(undefined, new MeshBasicMaterial()),
}));

// Pull the same live uniform references used by the world and the dialogue bust.
function uniformValues(mesh: Mesh) {
  const material = mesh.material as MeshStandardMaterial;
  const uniforms: Record<string, { value: number }> = {};
  Reflect.apply(material.onBeforeCompile, material, [{ uniforms, vertexShader: '', fragmentShader: '' }]);
  return uniforms;
}

describe('generated character rigs', () => {
  it('lets the fox cubs run home without random grazing stops', () => {
    const fox = new AnimalActor(new Group(), 2);
    fox.startPath([new Vector3(4, 0, 0), new Vector3(4, 0, 12)], .5, 'direct');
    for (let i = 0; i < 30; i++) fox.update(1 / 60, i / 60);
    expect(fox.object.position.x).toBe(0);
    for (let i = 30; i < 520; i++) fox.update(1 / 60, i / 60);
    expect(fox.isActive).toBe(false);
    expect(fox.object.position.toArray()).toEqual([4, 0, 12]);
  });

  it('lets two speakers share an appearance without sharing their performance or accent', () => {
    const appearance = getGuideAppearance('new-river-guide', 'waterkeeper');
    expect(appearance).toBe('ferrin');
    const first = createGroveGuide(appearance, '#c6ecf4');
    const second = createGroveGuide(appearance, '#c6ecf4');
    first.setAccent('#ffa150');
    first.setSpeaking(true);
    for (let frame = 0; frame <= 38; frame++) {
      first.updateMotion(frame / 60, 0, true, false);
      second.updateMotion(frame / 60, 0, true, false);
    }
    const expressions = (guide: typeof first) => (guide.group.getObjectByName('ferrin-expression') as Mesh).morphTargetInfluences!;
    const pin = (guide: typeof first) => (guide.group.getObjectByName('ferrin-festival-pin') as Mesh).material as MeshStandardMaterial;
    expect(expressions(first)[1]).toBeGreaterThan(expressions(second)[1]);
    expect(pin(first).color.getHexString()).toBe('ffa150');
    expect(pin(second).color.getHexString()).toBe('c6ecf4');
  });

  it('opens the keeper’s pin and returns Tavi’s feather only as the flock comes home', () => {
    const tavi = createGroveGuide('tavi', '#9adbef');
    const petals = tavi.group.getObjectByName('tavi-lantern-petals') as Mesh;
    const plume = tavi.group.getObjectByName('A feather from the flock')!;
    tavi.setAttention?.(0, .5, true);
    for (const [i, stage] of (['blighted', 'awakening', 'thriving', 'blighted'] as const).entries()) {
      tavi.applyStage(stage);
      tavi.updateMotion(i, 0, true, false);
      expect(plume.visible).toBe(stage === 'thriving');
      expect(petals.morphTargetInfluences![0]).toBeCloseTo([0, .48, 1, 0][i], 1);
    }
  });

  it('lets each repair warm the face and eyes independently of a bright spoken reaction', () => {
    const guide = createGroveGuide('ember', '#ffab58');
    const face = uniformValues(guide.bust!.head);
    const eyes = uniformValues(guide.group.getObjectByName('ember-expression') as Mesh);
    expect(face.skinVertices.value).toBeGreaterThan(0);
    expect(face.skinVertices.value).toBeLessThan(guide.bust!.head.geometry.getAttribute('position').count);
    expect(eyes.vitality).toBe(face.mended);
    guide.setAttention?.(0, 1, true, { mood: 'wonder' });
    for (const [i, stage] of (['blighted', 'awakening', 'awakening', 'thriving'] as const).entries()) {
      guide.applyStage(stage, i / 3);
      guide.updateMotion(i, 0, true, false);
      expect(face.mended.value).toBeCloseTo(i / 3);
    }
    const gardener = buildPlayerAvatar('#e5b074');
    const constant = uniformValues(gardener.group.getObjectByName('Gardener portrait') as Mesh);
    const before = constant.mended.value;
    gardener.applyStage('thriving', 1);
    gardener.updateMotion(.5, 0, true, false);
    expect(constant.skinVertices.value).toBe(0);
    expect(constant.mended.value).toBe(before);
  });

  it('opens on the saved complexion and eases the next repair into the same portrait', () => {
    const guide = createGroveGuide('lumen', '#9edfa5');
    const warmth = uniformValues(guide.bust!.head).mended;
    guide.applyStage('awakening', 1/3);
    expect(warmth.value).toBeCloseTo(1/3);
    guide.updateMotion(1, 0, true, false);
    guide.applyStage('awakening', 2/3);
    guide.updateMotion(1.05, 0, true, false);
    expect(warmth.value).toBeGreaterThan(1/3);
    expect(warmth.value).toBeLessThan(2/3);
    for (let frame = 2; frame <= 60; frame++) guide.updateMotion(1 + frame/20, 0, true, false);
    expect(warmth.value).toBeCloseTo(2/3);
  });

  it('waves with the free hand while Ferrin’s staff stays planted', () => {
    const guide = createGroveGuide('ferrin', '#9cdce0');
    const staff = guide.group.getObjectByName('ferrin-left-tool')!;
    const palm = guide.group.getObjectByName('ferrin-right-hand')!;
    const hand = new Vector3();
    guide.applyStage('thriving');
    guide.updateMotion(1, 0, true, false, undefined, 0, 1);
    guide.group.updateMatrixWorld(true);
    expect(Math.abs(new Box3().setFromObject(staff, true).min.y)).toBeLessThan(.05);
    expect(palm.getWorldPosition(hand).y).toBeGreaterThan(1.32);
  });

  it('keeps the four patrolling keepers’ knees and hips tucked inside their clothes', () => {
    // Lower edge and inscribed radii of each keeper's skirt, tunic or bib.
    const cuts = [
      ['ember', .36, .192, .134], ['lumen', .386, .196, .143],
      ['ferrin', .735, .18, .128], ['tavi', .67, .18, .14],
    ] as const;
    const probe = new Vector3();
    for (const [id, hem, width, depth] of cuts) {
      const guide = createGroveGuide(id, '#ffcf8c');
      const boots = guide.group.getObjectByName(id + '-boots') as Mesh;
      const torso = guide.group.getObjectByName(id + '-garments')!;
      const points = boots.geometry.getAttribute('position');
      let widest = 0;
      for (let frame = 0; frame < 60; frame++) {
        guide.updateMotion(frame / 20, 1, true, false, undefined, frame * .21);
        boots.updateMatrix();
        torso.updateMatrix();
        const relative = torso.matrix.clone().invert().multiply(boots.matrix);
        for (let i = 0; i < points.count; i++) {
          if (points.getY(i) < hem - .07) continue;
          boots.getVertexPosition(i, probe).applyMatrix4(relative);
          if (probe.y >= hem) widest = Math.max(widest, Math.hypot(probe.x / width, probe.z / depth));
        }
      }
      expect(widest, id).toBeGreaterThan(0);
      expect(widest, id).toBeLessThan(1);
    }
  });

  it('carries one spark from a fixed lantern to the moving cape and honours reduced motion', () => {
    const gardener = buildPlayerAvatar('#e5b074');
    const seed = gardener.group.getObjectByName('Spark from the lantern path') as Mesh;
    const wick = new Vector3(7, 1.3, -2);
    expect(seed.visible).toBe(false);
    gardener.setSpark(true, wick);
    gardener.updateMotion(.01, 0, true, false);
    const start = gardener.sparkPosition();
    const { uniforms } = seed.material as ShaderMaterial;
    expect(seed.visible).toBe(true);
    expect(uniforms.flight.value).toBeLessThan(.1);
    gardener.group.position.x += 4;
    gardener.setReducedMotion(true);
    gardener.updateMotion(.02, 0, true, false);
    expect(gardener.sparkPosition().x - start.x).toBeCloseTo(4, 1);
    expect(uniforms.wick.value).toEqual(wick);
    expect(uniforms.flight.value).toBeGreaterThanOrEqual(1);
    expect(uniforms.motion.value).toBe(0);
    gardener.setSpark(false);
    expect(seed.visible).toBe(false);
  });

  it('animates the procedural face immediately and restores full hair after shadows', () => {
    const gardener = buildPlayerAvatar('#e5b074');
    const eyes = gardener.group.getObjectByName('Gardener eyes and mouth') as Mesh;
    const hair = gardener.group.getObjectByName('Chestnut crown knot') as Mesh;
    const ends = gardener.group.getObjectByName('Windblown locks') as Mesh;
    gardener.updateMotion(3.95, 1, true, false);
    expect(eyes.morphTargetInfluences![0]).toBeCloseTo(1);
    expect(ends.morphTargetInfluences![0]).toBeGreaterThan(0);
    const full = hair.geometry.drawRange.count;
    Reflect.apply(hair.onBeforeShadow, hair, []);
    expect(hair.geometry.drawRange.count).toBeLessThan(full);
    Reflect.apply(hair.onAfterShadow, hair, []);
    expect(hair.geometry.drawRange).toEqual({ start: 0, count: full });
  });

  it('keeps the gardener’s boots on the ground while reaching and then standing back up', () => {
    const gardener = buildPlayerAvatar('#e5b074');
    gardener.group.position.y = 0;
    const soles = gardener.group.getObjectsByProperty('name', 'Gardener boot sole');
    const hips = gardener.group.getObjectByName('Travelling gardener')!;
    gardener.playGesture('offer');
    let lowestHip = 0;
    expect(soles.length).toBe(2);
    for (let frame = 0; frame <= 180; frame++) {
      gardener.updateMotion(frame / 60, 0, true, false, { yaw: 0.35, pitch: 0.52 });
      gardener.group.updateMatrixWorld(true);
      lowestHip = Math.min(lowestHip, hips.position.y);
      for (const sole of soles) {
        const floor = new Box3().setFromObject(sole, true).min.y;
        expect(Math.abs(floor)).toBeLessThan(0.01);
      }
    }
    expect(lowestHip).toBeLessThan(-0.1);
    expect(Math.abs(hips.position.y)).toBeLessThan(0.01);
  });

  it('shows one more satchel flower per healed garden and restores the pair on a new journey', () => {
    const gardener = buildPlayerAvatar('#e5b074');
    const flowers = gardener.group.getObjectByName('Satchel oxeye daisies') as Mesh;
    const start = flowers.geometry.drawRange.count;
    const all = flowers.geometry.getIndex()!.count;
    expect(start).toBeGreaterThan(0);
    let visible = start;
    for (const gardens of [1, 2, 3, 4]) {
      gardener.setRestoredWorlds(gardens);
      expect(flowers.geometry.drawRange.count).toBeGreaterThan(visible);
      visible = flowers.geometry.drawRange.count;
    }
    expect(visible).toBe(all);
    gardener.setRestoredWorlds(0);
    expect(flowers.geometry.drawRange.count).toBe(start);
  });
});
