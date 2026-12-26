import { Box3, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Input } from '../../src/core/Input';
import { createPalmBlossom } from '../../src/player/PalmBlossom';
import { PlayerController } from '../../src/player/PlayerController';
import { TraversalCollisionSystem } from '../../src/player/TraversalCollisionSystem';
import { buildPlayerAvatar } from '../../src/player/PlayerAvatar';
import { groundLevel, type ElevationSurface } from '../../src/player/ElevationSurface';
import { StepGarden } from '../../src/render/StepGarden';

vi.mock('../../src/assets/GroundingShadow', () => ({
  createGroundingShadow: () => new Mesh(undefined, new MeshBasicMaterial()),
}));

function traveller(surfaces: ElevationSurface[] = []) {
  const collision = new TraversalCollisionSystem([], 300);
  const player = new PlayerController(new Vector3(0, groundLevel, 0), '#ecd378', collision, surfaces, 300);
  let speed = 0, jump = false;
  const input = {
    isDown(code: string) { return code === 'ShiftLeft' && speed > 5.2; },
    getVirtualMove() { return { x: 0, y: speed / (speed > 5.2 ? 8 : 5.2) }; },
    consumeJumpRequest() { return jump; },
  } as unknown as Input;
  const boots = player.group.getObjectsByProperty('name', 'Gardener boot sole');
  const hips = player.group.getObjectByName('Travelling gardener')!;
  const tick = (dt: number, metres: number, takeoff = false, yaw = Math.PI) => {
    speed = metres;
    jump = takeoff;
    player.update(dt, input, yaw);
    player.group.updateMatrixWorld(true);
    return player.figure.footfall;
  };
  return { boots, hips, tick, player, collision };
}

describe('gardener movement', () => {
  it.each([1.5, 2.5, 5.2, 8])('pins leather in world space and alternates prints at %s m/s', speed => {
    const { boots, tick } = traveller();
    const last = boots.map(() => ({ heel: new Vector3(), toe: new Vector3() }));
    let slip = 0, samples = 0, peak = 0, previous = 0, strikes = 0, intrusion = 0;
    for (let i = 0; i < 240; i++) {
      const mark = tick(1/120, speed);
      if (mark && i > 60) {
        if (previous) expect(mark.side).toBe(-previous);
        previous = mark.side;
        strikes++;
        const boot = boots[mark.side > 0 ? 1 : 0];
        const print = boot.localToWorld(new Vector3(0, -.078, .034));
        expect(Math.hypot(print.x-mark.x, print.z-mark.z)).toBeLessThan(.004);
      }
      for (const [j, boot] of boots.entries()) {
        const heel = boot.localToWorld(new Vector3(0,-.078,-.078));
        const toe = boot.localToWorld(new Vector3(0,-.078,.146));
        const high = Math.min(heel.y, toe.y);
        peak = Math.max(peak, high);
        intrusion = Math.min(intrusion, high);
        const pivot = heel.y < toe.y ? 'heel' : 'toe';
        const current = pivot === 'heel' ? heel : toe, prev = last[j][pivot];
        // The presentation root sits 3 mm above terrain to clear decals.
        if (i > 60 && prev.y < .00301 && current.y < .00301) {
          slip = Math.max(slip, Math.hypot(prev.x-current.x, prev.z-current.z));
          samples++;
        }
        last[j].toe.copy(toe);
        last[j].heel.copy(heel);
      }
    }
    expect(samples).toBeGreaterThan(36);
    expect(slip).toBeLessThan(.0002);
    expect(intrusion).toBeGreaterThan(-.001);
    expect(peak).toBeGreaterThan(speed >= 5 ? .135 : .03);
    expect(strikes).toBeGreaterThan(2);
  });

  it('hits the same marks at different frame rates and never keeps stepping against a wall', () => {
    const { player, tick, collision } = traveller();
    const prints = (rate: number) => {
      player.teleport(new Vector3(0, groundLevel, 0), 0);
      const marks: number[] = [];
      for (let i = 0; i < 2*rate; i++) {
        const foot = tick(1/rate, 5.2);
        if (foot) marks.push(Math.round(foot.z*1000));
      }
      return marks;
    };
    expect(prints(20)).toEqual(prints(120));
    expect(prints(30)).toEqual(prints(60));
    player.teleport(new Vector3(0,groundLevel,0), 0);
    collision.configure([{ kind: 'box', x: 0, z: 1.5, halfX: 2, halfZ: .4 }], 30);
    for (let i = 0; i < 80; i++) expect(tick(1/60, 8)).toBeNull();
    expect(player.travelSpeed).toBeLessThan(.001);
  });

  it('chooses a height and surface for each boot at the edge of a raised deck', () => {
    const { player, tick, boots } = traveller([
      { kind: 'box', x: 1.5, z: 0, halfX: 1.466, halfZ: 4, topY: 1.27, footing: 'wood' },
    ]);
    tick(1/60, 0);
    const floors = boots.map(b => new Box3().setFromObject(b, true).min.y);
    expect(floors[1]).toBeCloseTo(.173, 2);
    expect(floors[0]).toBeCloseTo(.003, 2);
    expect(player.position.y).toBe(groundLevel);
    const surfaces = new Set<string>();
    for (let i=0; i<100; i++) {
      const mark = tick(1/60, 1.5);
      if (mark?.footing) surfaces.add(mark.footing);
    }
    expect(surfaces).toEqual(new Set(['earth', 'wood']));
  });

  it.each([true, false])('prepares for a soft landing and honors reduced motion (%s)', reduced => {
    const { player, hips, tick, boots } = traveller();
    player.setBloomLeapUnlocked(true);
    player.setReducedMotion(reduced);
    const old = new Vector3();
    let airborne = false, landed = false, twirl = 0, jumpDelta = 0;
    for (let i=0; i<292; i++) {
      const mark = tick(1/120, i < 230 ? 5.2 : 0, i === 48 || i === 82);
      const foot = boots[0].getWorldPosition(new Vector3());
      if (!player.isGrounded) {
        airborne = true;
        expect(mark).toBeNull();
        twirl = Math.max(twirl, hips.rotation.y);
      } else if (airborne && !landed) {
        landed = true;
        jumpDelta = foot.distanceTo(old);
      }
      old.copy(foot);
    }
    expect(landed).toBe(true);
    if (reduced) expect(twirl).toBe(0);
    else expect(twirl).toBeGreaterThan(6);
    expect(jumpDelta).toBeLessThan(.12);
    expect(hips.rotation.y).toBe(0);
    for (const boot of boots) expect(new Box3().setFromObject(boot, true).min.y).toBeCloseTo(.003, 2);
    player.teleport(new Vector3(4, 1.1, 2), 1.7);
    expect(tick(1/30,0)).toBeNull();
    expect(Math.abs(hips.position.y)).toBeLessThan(.01);
  });

  it('places a bloom exactly on the sole and a ripple on a wet print', () => {
    const scene = new Scene();
    const wake = new Vector3(0,0,2);
    scene.userData.season = {waterStep: wake};
    const trail = new StepGarden(scene, x => x < 0);
    const flowers = scene.children.find(n => n instanceof InstancedMesh)!;
    const at = new Vector3(0, 1.1, 1);
    trail.update(1/60, at, true, false, {x:.088,z:1.21,side:1});
    expect(flowers.count).toBe(1);
    expect(flowers.instanceMatrix.array[12]).toBeCloseTo(.088);
    expect(flowers.instanceMatrix.array[14]).toBeCloseTo(1.21);
    trail.update(.4, at, true, false, {x:-.088,z:1.43,side:-1});
    expect(wake.toArray()).toEqual([-.088,1.43,0]);
    expect(flowers.count).toBe(1);
  });

  it('opens the flower in the moving palm, releases petals in world space and clears on travel', () => {
    const actor = new Group();
    const arms = [new Mesh(), new Mesh()];
    const flower = createPalmBlossom(arms, '#e27984');
    const mesh = flower.mesh;
    actor.add(...arms, mesh);
    const origin = (index: number) => {
      const actual = new Matrix4();
      mesh.getMatrixAt(index, actual);
      return mesh.localToWorld(new Vector3().setFromMatrixPosition(actual));
    };
    arms[1].position.set(.13, 1.26, .34);
    actor.position.set(2, .6, -5);
    actor.rotation.y = 1.4;
    for (const step of [0, .28]) {
      arms[1].position.x += step;
      flower.update(.04, 'offer', 1.18 + step, 0, false);
      const palm = arms[1].localToWorld(new Vector3(0, -.071, .004));
      expect(mesh.count).toBe(19);
      expect(origin(0).distanceTo(palm)).toBeLessThan(.009);
      expect(flower.offeredFlower()!.distanceTo(origin(3))).toBeLessThan(.0001);
      expect(origin(3).y - palm.y).toBeCloseTo(.067, 4);
    }
    flower.update(.04, null, 0, 0, false);
    expect(mesh.visible).toBe(false);
    expect(flower.offeredFlower()).toBeNull();
    flower.update(.08, 'tend', .86, 0, false);
    const first = origin(0);
    actor.position.x += 1.68;
    actor.rotation.y += 2;
    flower.update(.02, null, 0, 0, false);
    expect(origin(0).distanceTo(first)).toBeLessThan(.16);
    expect(origin(0).y).toBeGreaterThan(first.y);
    for (let i = 0; i < 55; i++) flower.update(.02, null, 0, 0, false);
    expect(mesh.count).toBe(0);
    flower.update(.06, null, 0, .55, false);
    expect(mesh.visible).toBe(true);
    flower.update(.03, null, 0, .58, true);
    expect(mesh.visible).toBe(false);
    flower.update(.04, 'offer', 1.15, 0, true);
    expect(mesh.count).toBe(0);
    flower.update(.04, 'bloom', 1.25, 0, false);
    flower.clear();
    expect(mesh.visible).toBe(false);
    expect(mesh.count).toBe(0);
  });

  it('withdraws the offer on a single step without raising it again on a stop', () => {
    const { player, tick } = traveller();
    player.playGesture('offer');
    for (let i=0; i<64; i++) tick(1/60, 0);
    expect(player.figure.offeredFlower()).not.toBeNull();
    tick(1/60, 1.5);
    expect(player.figure.offeredFlower()).toBeNull();
    for (let i=0; i<48; i++) {
      tick(1/60, 0);
      expect(player.figure.offeredFlower()).toBeNull();
    }
  });

  it('touches the coat, cups the ear, then opens both hands on the recorded farewell beats', () => {
    const actor = buildPlayerAvatar('#e5b074');
    actor.group.position.y = 0;
    const chest = actor.group.getObjectByName('Gardener field coat and sling')!;
    const hands = actor.group.getObjectsByProperty('name', 'Gardener hand');
    const mark = (i: number) => chest.worldToLocal(hands[i].localToWorld(new Vector3(0, -.044, .001)));
    const path = { x: 0, z: 0, yaw: 0, up: 0, clearance: 0, bloomLeap: false, voiceTime: 0 };
    actor.playGesture('farewell');
    for (const [i,t] of [.61, 2.66, 3.99].entries()) {
      path.voiceTime = t;
      actor.updateMotion((i+1)/60,0,true,false,undefined,path);
      actor.group.updateMatrixWorld(true);
      if (!i) expect(mark(1).distanceTo(new Vector3(.061,.326,.191))).toBeLessThan(.033);
      if (i === 1) expect(mark(1).distanceTo(new Vector3(.227,.663,.145))).toBeLessThan(.033);
      if (i === 2) expect(mark(1).x - mark(0).x).toBeGreaterThan(.98);
    }
  });
});
