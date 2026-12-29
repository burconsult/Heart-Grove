import { Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Input } from '../../src/core/Input';
import { CameraRig } from '../../src/player/CameraRig';
import { groundLevel } from '../../src/player/ElevationSurface';
import { PlayerController } from '../../src/player/PlayerController';
import { TraversalCollisionSystem } from '../../src/player/TraversalCollisionSystem';

vi.mock('../../src/assets/GroundingShadow', () => ({
  createGroundingShadow: () => new Mesh(undefined, new MeshBasicMaterial()),
}));

function garden() {
  const camera = new PerspectiveCamera(62, 16 / 9);
  const rig = new CameraRig(camera);
  const origin = new Vector3(0, groundLevel, 0);
  rig.arrive(origin, -Math.PI);
  const stick = { x: 0, y: 0 };
  const keys = new Set<string>();
  const input = {
    isDown: (key: string) => keys.has(key),
    getVirtualMove: () => stick,
    consumeJumpRequest: () => false,
  } as unknown as Input;
  const tick = (seconds: number, enabled = true, grounded = true) => {
    for (let frame = 0; frame < seconds * 60; frame++) {
      rig.walkYaw(input, 1 / 60, enabled, grounded);
      rig.update(origin, 1 / 60);
    }
  };
  return { camera, rig, origin, input, keys, stick, tick };
}

describe('walking camera', () => {
  it.each([30, 60, 120])('keeps a held diagonal on a straight course at %i Hz and takes the next heading from the lens', hz => {
    const { rig, origin, input, keys } = garden();
    const player = new PlayerController(origin, '#ecd378', new TraversalCollisionSystem([], 300), [], 300, -Math.PI);
    const advance = () => {
      rig.cancelTurn(); // Free steering cancels scripted turns every frame.
      const moving = player.isGrounded && player.travelSpeed > .1;
      player.update(1 / hz, input, rig.walkYaw(input, 1 / hz, true, moving));
      rig.update(player.position, 1 / hz);
    };
    keys.add('KeyW').add('KeyD');
    for (let i = 0; i < hz * 4; i++) advance();
    const diagonal = 5.2 * 4 / Math.SQRT2;
    expect(player.position.x).toBeCloseTo(diagonal);
    expect(player.position.z).toBeCloseTo(-diagonal);
    expect(rig.yaw).toBeCloseTo(-.6 * Math.PI / 4, 3);
    const turn = rig.yaw;
    const from = player.position.clone();
    keys.delete('KeyD');
    for (let i = 0; i < hz; i++) advance();
    expect(player.position.x - from.x).toBeCloseTo(-5.2 * Math.sin(turn));
    expect(player.position.z - from.z).toBeCloseTo(-5.2 * Math.cos(turn));
    keys.clear();
    for (let i = 0; i < hz; i++) advance();
    expect(rig.yaw).toBe(turn);
    expect(player.speed).toBe(0);
    expect(Math.cos(player.group.rotation.y - rig.yaw)).toBeCloseTo(-1);
  });

  it('waits for deliberate forward steering, pauses in the air and follows a left stick turn', () => {
    const { rig, stick, tick } = garden();
    for (const [x, y] of [[1, 0], [.6, -.8], [.1, .1], [0, 1], [.1, .98]]) {
      Object.assign(stick, { x, y });
      tick(1);
    }
    stick.x = -.6;
    stick.y = .8;
    tick(2, false);
    tick(.15);
    expect(rig.yaw).toBe(0);
    tick(.6);
    const left = rig.yaw;
    expect(left).toBeGreaterThan(.15);
    tick(.7, true, false);
    expect(rig.yaw).toBe(left);
    tick(2);
    expect(rig.yaw).toBeCloseTo(.6 * Math.atan2(.6, .8));
  });

  it.each([0, 90])('hands the heading back smoothly as the stick rolls to %i degrees', degrees => {
    const { rig, stick, input, tick } = garden();
    stick.x = stick.y = Math.SQRT1_2;
    tick(4);
    const settled = rig.yaw;
    let heading = Math.PI / 4;
    for (let step = 1; step <= 45; step++) {
      const angle = Math.PI / 4 + Math.sign(degrees - 45) * step * Math.PI / 180;
      stick.x = Math.sin(angle);
      stick.y = Math.cos(angle);
      const next = angle - rig.walkYaw(input, 1 / 60, true);
      expect(Math.abs(next - heading)).toBeLessThan(.045);
      expect((next - heading) * Math.sign(degrees - 45)).toBeGreaterThanOrEqual(0);
      heading = next;
    }
    expect(heading).toBeCloseTo(degrees * Math.PI / 180 - rig.yaw);
    expect(rig.yaw).toBeLessThanOrEqual(settled);
  });

  it('yields to manual orbit, close-up zoom, and a scripted shot', () => {
    const { rig, stick, tick, origin, input } = garden();
    stick.x = stick.y = .7;
    tick(.7);
    rig.applyLook({ x: -190, y: 30 });
    const look = rig.yaw;
    expect(rig.walkYaw(input, 1 / 60, true)).toBeCloseTo(190 * .0022);
    tick(1);
    expect(rig.yaw).toBe(look);
    rig.applyZoom(-1);
    expect(rig.walkYaw(input, 1 / 60, true)).toBeCloseTo(190 * .0022);
    tick(3);
    expect(rig.yaw).toBe(look);
    rig.applyZoom(1);
    rig.recenter(0, false);
    rig.frameConversation(origin, new Mesh(), .016, true, 720);
    tick(1, false);
    expect(rig.yaw).toBe(look);
  });

  it('recenters along the orbit without cutting through the player or needing automatic follow', () => {
    const { rig, camera, tick } = garden();
    rig.recenter(0, false);
    for (let frame = 0; frame < 120; frame++) {
      const previous = rig.yaw;
      rig.cancelTurn();
      tick(1 / 60, false);
      expect(Math.abs(rig.yaw - previous)).toBeLessThan(.09);
      expect(Math.hypot(camera.position.x, camera.position.z)).toBeGreaterThan(4);
    }
    expect(rig.yaw).toBeCloseTo(Math.PI);
    expect(camera.position.z).toBeLessThan(-5);
    rig.recenter(-Math.PI, false);
    tick(.2);
    rig.applyLook({ x: 60, y: 30 });
    const look = rig.yaw;
    tick(2);
    expect(rig.yaw).toBe(look);
  });

  it.each([false, true])('keeps backing up on course while recentering (reduced motion %s)', reduced => {
    const { rig, keys, input, tick, origin } = garden();
    keys.add('KeyS');
    rig.recenter(0, reduced);
    for (let frame = 0; frame < 120; frame++) {
      expect(rig.walkYaw(input, 1 / 60, !reduced)).toBe(0);
      rig.update(origin, 1 / 60);
    }
    expect(rig.yaw).toBeCloseTo(Math.PI);
    keys.clear();
    tick(.1);
    keys.add('KeyW');
    expect(rig.walkYaw(input, 1 / 60, !reduced)).toBeCloseTo(Math.PI);
  });

  it('cuts directly behind the player for reduced motion, retaining the chosen zoom', () => {
    const { rig, camera, tick } = garden();
    rig.applyZoom(-.5);
    tick(2, false);
    const radius = camera.position.z;
    rig.applyLook({ x: 80, y: 75 });
    rig.recenter(Math.PI / 2, true);
    tick(1 / 60, false);
    expect(camera.position.z).toBeCloseTo(0);
    expect(camera.position.x).toBeCloseTo(-radius);
    expect(rig.yaw).toBeCloseTo(-Math.PI / 2);
  });
});
