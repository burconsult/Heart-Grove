import { treeSightline } from '../../src/render/TreeSightline';
import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CameraRig } from '../../src/player/CameraRig';
import { registerLoadedCameraObstacle } from '../../src/player/CameraObstacles';

describe('third-person camera clearance', () => {
  it.each([[320, 568, 302], [568, 320, 200], [1280, 800, 640]])(
    'holds a face above the Listen caption and gives back the same view at %i x %i', (width, height, top) => {
      const camera = new PerspectiveCamera(62, width / height);
      const rig = new CameraRig(camera);
      const visitor = new Vector3(.4, 1.1, 2.4);
      rig.arrive(visitor, 2.9);
      const position = camera.position.clone(), orientation = camera.quaternion.clone();
      rig.frameConversation(visitor, new Group(), .05, true, height, { width, top, left: 0 });
      camera.updateMatrixWorld();
      for (const y of [1.35, 1.75]) {
        const face = new Vector3(0, y, 0).project(camera);
        expect(Math.abs(face.x)).toBeLessThan(.1);
        expect((1 - face.y) * height / 2).toBeGreaterThan(0);
        expect((1 - face.y) * height / 2).toBeLessThan(top);
      }
      rig.update(visitor, .01);
      expect(camera.view?.enabled).toBe(false);
      expect(camera.position.distanceTo(position)).toBeCloseTo(0);
      expect(camera.quaternion.angleTo(orientation)).toBeCloseTo(0);
    },
  );

  it.each([[390, 844, 10, 420], [568, 320, 250, 35], [1440, 900, 838, 209]])(
    'shows both friends clear of the storybook at %i x %i', (w, h, left, top) => {
      const camera = new PerspectiveCamera(62, w / h);
      const rig = new CameraRig(camera);
      const a = new Group(), b = new Group();
      a.position.set(-5.9, 0, 2.7);
      b.position.set(-4.97, 0, 2.31);
      rig.frameDuet(a, b, { left, top }, h);
      camera.updateMatrixWorld();
      const stacked = left < w * .3;
      for (const singer of [a, b]) {
        const p = singer.position.clone().setY(1.52).project(camera);
        const x = (1 + p.x) * w / 2, y = (1 - p.y) * h / 2;
        expect(x).toBeGreaterThan(0);
        expect(y).toBeGreaterThan(0);
        expect(x).toBeLessThan(stacked ? w : left);
        expect(y).toBeLessThan(stacked ? top : h);
      }
      rig.endConversation();
      expect(camera.view?.enabled).toBe(false);
    },
  );

  it('changes shoulders when a festival guest is in the way of a close-up', () => {
    const rig = new CameraRig(new PerspectiveCamera(62, 1.6));
    const guest = new Group();
    guest.position.set(.35, 0, .96);
    rig.frameConversation(new Vector3(0, 1, 2.6), new Group(), .04, true, 720, undefined, 1, [{ object: guest }]);
    expect(rig.conversationLook).toBeLessThan(0);
  });

  it('leaves a clear view of both dancers when approaching past the festival guests', () => {
    const camera = new PerspectiveCamera(62, 390 / 844);
    const rig = new CameraRig(camera);
    const visitor = new Vector3(-4.27, 1.1, 1.15);
    const juniper = new Group();
    juniper.position.set(-5.9, 0, 2.7);
    const guest = new Group();
    guest.position.set(-4.69, 0, -1.84);
    const party = [{ object: juniper }, { object: guest }];
    rig.arrive(visitor, 2.34 - Math.PI);
    for (let frame = 0; frame < 120; frame++) rig.frameFirstDance(visitor, juniper.position, 1 / 60, party);
    camera.updateMatrixWorld();
    const visitorX = visitor.clone().project(camera).x;
    const partnerX = juniper.position.clone().setY(1.1).project(camera).x;
    expect(Math.max(Math.abs(visitorX), Math.abs(partnerX))).toBeLessThan(.8);
    expect(Math.abs(visitorX - partnerX)).toBeGreaterThan(.8);
    expect(Math.abs(guest.position.clone().setY(1.1).project(camera).x)).toBeGreaterThan(1);

    // Keep that side even when a guest moves.
    const stable = camera.position.clone();
    guest.visible = false;
    rig.frameFirstDance(visitor, juniper.position, .25, party);
    expect(camera.position.distanceTo(stable)).toBeLessThan(.02);
  });

  it.each([390 / 844, 16 / 9])('shows the full mill turning at aspect ratio %f until the player zooms', aspect => {
    const camera = new PerspectiveCamera(62, aspect);
    const rig = new CameraRig(camera);
    const visitor = new Vector3(-1.61, 1.1, 1.58);
    const axle = new Vector3(0, 4.87, 1.5);
    rig.arrive(visitor, Math.PI - .79);
    rig.setFocus(axle, .8, true);
    rig.lookBack(axle, { width: 6.7, height: 9.4, front: 0 });
    for (let frame = 0; frame < 180; frame++) rig.update(visitor, 1 / 60);
    camera.updateMatrixWorld();
    expect(camera.position.z - axle.z).toBeGreaterThan(7);
    expect(visitor.clone().setY(0).project(camera).y).toBeGreaterThan(-1);
    for (let i = 0; i < 32; i++) {
      const angle = i * Math.PI / 16;
      const tip = new Vector3(3.3 * Math.cos(angle), 3.3 * Math.sin(angle), 0).add(axle).project(camera);
      expect(Math.abs(tip.x)).toBeLessThan(.96);
      expect(Math.abs(tip.y)).toBeLessThan(.68);
    }

    rig.applyZoom(-.4);
    rig.setFocus(null);
    for (let frame = 0; frame < 180; frame++) rig.update(visitor, 1 / 60);
    expect(camera.position.distanceTo(visitor)).toBeLessThan(5);
  });

  it('keeps a pair of foxes in view as they run up the path and stops turning on manual zoom', () => {
    const camera = new PerspectiveCamera(62, 390 / 844);
    const rig = new CameraRig(camera);
    const visitor = new Vector3(0, 1.1, 0);
    const foxes = new Vector3(-8.2, .65, -4.5);
    rig.arrive(visitor, Math.PI * .48);
    rig.setFocus(foxes, .8, true);
    rig.lookBack(foxes);
    for (let frame = 0; frame < 390; frame++) {
      const t = Math.max(0, Math.min(1, (frame - 90) / 270));
      foxes.set(-8.2 + 9 * t, .65, -4.5 + 2.8 * t);
      const before = rig.yaw;
      rig.update(visitor, 1 / 60);
      expect(Math.abs(rig.yaw - before)).toBeLessThan(.028);
      if (frame > 105) {
        camera.updateMatrixWorld();
        expect(Math.abs(foxes.clone().project(camera).x)).toBeLessThan(.88);
      }
    }
    rig.applyZoom(-.5);
    foxes.set(8, 1, 2);
    const manualYaw = rig.yaw;
    rig.update(visitor, .2);
    expect(rig.yaw).toBe(manualYaw);
  });

  it('frames a small animal beside the gardener, avoids the tree along the turn and gives control back', () => {
    const scene = new Scene();
    const tree = new Mesh(new BoxGeometry(1.1, 4.5, 1), new MeshBasicMaterial());
    tree.position.set(1.72, 2.25, 3.5);
    scene.add(tree);
    const camera = new PerspectiveCamera(62, 390 / 844);
    const rig = new CameraRig(camera);
    const visitor = new Vector3(0, 1.1, 0);
    const friend = new Vector3(0, .2, -2);
    rig.setScene(scene);
    rig.arrive(visitor, Math.PI);
    rig.greet(visitor, friend);
    for (let i = 0; i < 60; i++) {
      rig.update(visitor, 1 / 60);
      expect(camera.position.distanceTo(visitor)).toBeGreaterThan(5);
    }
    camera.updateMatrixWorld();
    expect(camera.position.x).toBeLessThan(0);
    expect(Math.abs(visitor.clone().project(camera).x - friend.clone().project(camera).x)).toBeGreaterThan(.3);

    rig.arrive(visitor, Math.PI);
    rig.greet(visitor, friend);
    rig.applyLook({ x: 20, y: 0 });
    const manualYaw = rig.yaw;
    rig.update(visitor, .1);
    expect(rig.yaw).toBe(manualYaw);
  });

  it('keeps a speaker above phone captions and changes shoulders for a tree', () => {
    const scene = new Scene();
    const speaker = new Group();
    const body = new Mesh(new BoxGeometry(.8, 2, .8), new MeshBasicMaterial({ side: DoubleSide }));
    body.position.y = 1;
    speaker.add(body);
    const tree = new Mesh(new BoxGeometry(.95, 4, 1), new MeshBasicMaterial());
    tree.position.set(1, 2, 1.65);
    scene.add(speaker, tree);
    const camera = new PerspectiveCamera(62, 320 / 568);
    const rig = new CameraRig(camera);
    const visitor = new Vector3(0, 1.1, 2.25);
    rig.setScene(scene);
    rig.arrive(visitor, Math.PI);
    rig.frameConversation(visitor, speaker, 1 / 60, true, 568);
    camera.updateMatrixWorld();
    const face = new Vector3(0, 1.5, 0);
    expect(camera.position.x).toBeLessThan(0);
    expect(camera.position.distanceTo(face)).toBeGreaterThan(2);
    expect(face.project(camera).y).toBeGreaterThan(.3);
  });

  it('can orbit the gardener at eye level and return to the walking distance', () => {
    const camera = new PerspectiveCamera();
    const rig = new CameraRig(camera);
    const player = new Vector3(0, 1.1, 0);
    rig.arrive(player, 0);
    const walkingPosition = camera.position.clone();
    rig.applyZoom(-20);
    rig.update(player, 1 / 60, true);
    expect(camera.position.distanceTo(player)).toBeLessThan(1.4);
    expect(camera.position.y - player.y).toBeGreaterThan(0.4);
    rig.applyZoom(20);
    rig.update(player, 1 / 60, true);
    expect(camera.position.distanceTo(walkingPosition)).toBeCloseTo(0);
  });

  it('keeps the gardener visible when a tree finishes loading on the return route', () => {
    const scene = new Scene();
    const camera = new PerspectiveCamera();
    const rig = new CameraRig(camera);
    const player = new Vector3(0, 1.1, 13.6);
    rig.setScene(scene);
    rig.arrive(player, Math.PI);
    const openDistance = camera.position.z - player.z;
    expect(openDistance).toBeGreaterThan(5);

    const tree = new Mesh(new BoxGeometry(2.6, 5, 1.8), new MeshBasicMaterial());
    tree.position.set(0, 2.5, player.z + 3.4);
    scene.add(tree);
    registerLoadedCameraObstacle(tree);
    rig.update(player, 1 / 60);
    expect(camera.position.z).toBeLessThan(tree.position.z - 0.9);
    expect(camera.position.z).toBeGreaterThan(player.z);

    rig.yaw += Math.PI;
    rig.update(player, 0, true);
    expect(player.z - camera.position.z).toBeCloseTo(openDistance);

    rig.yaw -= Math.PI;
    tree.visible = false;
    rig.update(player, 0, true);
    expect(camera.position.z - player.z).toBeCloseTo(openDistance);
  });
});

it('holds a steady orbit through foreground branches and wandering keepers', () => {
  const scene = new Scene();
  const tree = new Mesh(new BoxGeometry(2, 6, 2), new MeshBasicMaterial());
  tree.position.set(0, 3, 2.5);
  treeSightline(tree.material);
  const friend = new Group();
  friend.userData.cameraPassThrough = true;
  friend.add(new Mesh(new BoxGeometry(1, 3, 1), new MeshBasicMaterial()));
  friend.position.set(1.8, 1.5, 0);
  scene.add(tree, friend);
  const camera = new PerspectiveCamera(62, 1.7);
  const rig = new CameraRig(camera), at = new Vector3(0, 1.1, 0);
  rig.setScene(scene);
  rig.arrive(at, Math.PI);
  const before = camera.position.clone();
  for (let i = 0; i < 180; i++) {
    rig.yaw = Math.PI * i / 90;
    rig.update(at, 1/60, true);
    expect(camera.position.distanceTo(before)).toBeLessThan(.2);
    expect(camera.position.distanceTo(at)).toBeGreaterThan(5);
    before.copy(camera.position);
  }
  expect(camera.userData.gardenFocus.toArray().slice(0,3)).toEqual(at.toArray());
});

it('keeps the lens level even when a nearby hard wall shortens the boom', () => {
  const scene = new Scene();
  const wall = new Mesh(new BoxGeometry(8, 5, .2), new MeshBasicMaterial());
  wall.position.set(0, 2, .95);
  scene.add(wall);
  const camera = new PerspectiveCamera(62, 1.7);
  const rig = new CameraRig(camera);
  rig.setScene(scene);
  rig.arrive(new Vector3(0,1.1,0), Math.PI);
  expect(camera.position.z).toBeLessThan(.85);
  expect(Math.abs(camera.getWorldDirection(new Vector3()).y)).toBeLessThan(.5);
});

it.each([1.6, 390 / 844])('leaves room beside the gardener for the gate at aspect %f', aspect => {
  const camera = new PerspectiveCamera(62, aspect);
  const rig = new CameraRig(camera);
  const at = new Vector3(4.79, 1.1, -8.38);
  const door = new Vector3(6.8, 0, -9.4);
  const towards = Math.atan2(at.x - door.x, at.z - door.z);
  rig.arrive(at, towards - Math.PI);
  rig.faceSite(at, door, 2.62);
  for (let i = 0; i < 150; i++) rig.update(at, 1/60);
  camera.updateMatrixWorld();
  const window = door.clone().setY(1.4).project(camera);
  const head = at.clone().setY(1.9).project(camera);
  expect(Math.abs(window.x - head.x) * aspect).toBeGreaterThan(.18);
  expect(Math.abs(window.x)).toBeLessThan(.62);
  expect(Math.abs(Math.cos(rig.yaw - 2.62))).toBeGreaterThan(.96);
  rig.faceSite(at, door);
  for (let i = 0; i < 150; i++) rig.update(at, 1/60);
  expect(Math.abs(rig.yaw - towards)).toBeLessThan(.01);
});
