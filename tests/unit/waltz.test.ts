import { Group, Mesh, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createGroveGuide } from '../../src/assets/GroveGuides';
import { festivalReel, reelBow, ReelPlayhead } from '../../src/content/festivalReel';
import { waltzFoot, waltzStep } from '../../src/content/waltzSteps';
import { buildPlayerAvatar } from '../../src/player/PlayerAvatar';
import { FestivalWaltz } from '../../src/render/FestivalWaltz';

vi.mock('../../src/assets/GroundingShadow', () => ({
  createGroundingShadow: () => new Mesh(undefined, new MeshBasicMaterial()),
}));

const beat = (n: number) => festivalReel.firstBeat + n * festivalReel.beat;

describe('the Night Bloom waltz', () => {
  it('takes three steps per bar and lands in the opening places for two bows', () => {
    for (const role of ['juniper', 'gardener'] as const) {
      const step = (b: number) => waltzStep(beat(b), role);
      const opening = step(0), close = step(27);
      expect(step(6).radius).toBeCloseTo(.336);
      expect(step(12).rise).toBeCloseTo(0);
      expect(step(13.75).rise).toBeCloseTo(1);
      expect(step(15).rise).toBeCloseTo(0);
      for (let i = 6; i < 24; i++) {
        const side = i % 2 ? -1 : 1;
        expect(waltzFoot(step(i + .5), side, .1).lift).toBeGreaterThan(.95);
        expect(waltzFoot(step(i + .5), -side, .1).lift).toBe(0);
      }
      expect(close.x).toBeCloseTo(opening.x);
      expect(close.z).toBeCloseTo(opening.z);
      expect(close.angle - opening.angle).toBeCloseTo(4 * Math.PI);
      expect(close.hold).toBe(0);
    }
    expect(beat(27)).toBeCloseTo(festivalReel.finalNote);
    expect(reelBow(beat(28))).toBeGreaterThan(reelBow(beat(28), true));
    expect(reelBow(beat(30), true)).toBeGreaterThan(reelBow(beat(30)));
    expect(reelBow(festivalReel.duration, true)).toBe(0);
  });

  it('keeps the dancers facing each other in reduced motion, without moving their feet', () => {
    for (const role of ['juniper', 'gardener'] as const) {
      const at = (b: number) => waltzStep(beat(b), role, true);
      const start = at(0);
      for (let i = 0; i <= 32; i += .25) {
        const pose = at(i);
        expect([pose.x, pose.z, pose.angle]).toEqual([start.x, start.z, start.angle]);
        expect(waltzFoot(pose, 1, .1)).toEqual({ side: 0, forward: 0, lift: 0 });
      }
      expect(at(12).hold).toBe(1);
      expect(at(29).hold).toBe(0);
      expect(at(29).bow).toBeGreaterThan(.35);
    }
  });

  it.each([false, true])('meets both hands and releases the walking transforms (reduced motion %s)', reduced => {
    const player = new Group(), friend = new Group();
    const gardener = buildPlayerAvatar('#e5b074');
    const juniper = createGroveGuide('juniper', '#ffce84');
    const scene = new Scene();
    scene.add(player, friend);
    player.add(gardener.group);
    friend.add(juniper.group);
    player.position.set(1, 1.097, 2);
    friend.position.set(-1, 0, .3);
    const singer = new Group();
    singer.position.set(-.07, 0, -.09);
    singer.rotation.y = -.12;
    const floor = new FestivalWaltz(player, friend, reduced, singer);
    const clock = new ReelPlayhead();
    let now = 0;
    vi.spyOn(clock, 'age').mockImplementation(() => now);
    gardener.setReducedMotion(reduced);
    juniper.setAttention!(0, 1, reduced);
    gardener.playGesture('dance', clock);
    juniper.startReel!(clock);
    const hands = player.getObjectsByProperty('name', 'Gardener hand');
    // Test actual morphed points in the petticoat's frame while both
    // feet travel independently and the upper body dips into each bow.
    const legs = friend.getObjectByName('juniper-boots') as Mesh;
    const dress = friend.getObjectByName('juniper-garments') as Mesh;
    const probe = new Vector3();
    let widest = 0, covered = 0;
    let gap = 0;
    for (let frame = 0; frame < 16 * 20; frame++) {
      now = frame / 20;
      gardener.updateMotion(now, 0, true, false);
      juniper.updateMotion(now, 0, true, false);
      floor.pose(now);
      dress.updateMatrix();
      legs.updateMatrix();
      const relative = dress.matrix.clone().invert().multiply(legs.matrix);
      for (let i = 0; i < legs.geometry.attributes.position.count; i++) {
        if (legs.geometry.attributes.position.getY(i) < .26) continue;
        legs.getVertexPosition(i, probe).applyMatrix4(relative);
        if (probe.y < .39) continue;
        // Inscribed ellipse inside the narrowest folds at knee height.
        widest = Math.max(widest, Math.hypot(probe.x / .196, probe.z / .143));
        covered++;
      }
      if (now >= beat(6) && now <= beat(23.5)) {
        for (const [i, name] of ['right', 'left'].entries()) {
          const palm = hands[i].localToWorld(new Vector3(0, -.044, .001));
          const sleeve = friend.getObjectByName('juniper-' + name + '-forearm')!;
          const grip = sleeve.localToWorld(new Vector3(i ? -.017 : .017, -.191, .117));
          gap = Math.max(gap, palm.distanceTo(grip));
        }
      }
      floor.restore();
    }
    expect(covered).toBeGreaterThan(0);
    expect(widest).toBeLessThan(1);
    expect(gap).toBeLessThan(.067);
    expect(player.position.toArray()).toEqual([1, 1.097, 2]);
    expect(friend.position.toArray()).toEqual([-1, 0, .3]);
    expect(singer.position.toArray()).toEqual([-.07, 0, -.09]);
    expect(singer.rotation.y).toBe(-.12);
    floor.dispose();
    expect(scene.children).toHaveLength(2);
  });
});
