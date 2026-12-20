import { Box3, Group, InstancedMesh, Mesh, Raycaster, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { createHummingbird } from '../../src/assets/GardenBirds';
import { settledAge } from '../../src/render/GardenRestoration';
import { createMooncapShrine, createSpiritCocoon } from '../../src/render/MosslightLandmarks';
import { createBirdStation, guideRidgeBird } from '../../src/render/RidgeBirdStation';
import { createRidgeBridge, ridgeDeck } from '../../src/render/RidgeBridge';
import { createAshGarden, createFoxDen } from '../../src/render/regions/CinderLandmarks';

// Omit only the browser canvas used to paint contact shadows.
vi.mock('../../src/render/MosslightWood', async () => {
  const { MeshBasicMaterial } = await import('three');
  return { createLitterShadow: () => new MeshBasicMaterial() };
});

it('keeps the fox tunnel open at the front and closes it under the rear bank', () => {
  const den = createFoxDen();
  const fromBack = new Raycaster(new Vector3(0, .27, -2), new Vector3(0, 0, 1));
  const fromFront = new Raycaster(new Vector3(0, .27, 2), new Vector3(0, 0, -1));
  expect(fromBack.intersectObject(den)[0].point.z).toBeLessThan(-.8);
  expect(fromFront.intersectObject(den)[0].point.z).toBeLessThan(0);
});

it('sinks the charred roots before the last poppies open, including on a saved visit', () => {
  const beds = createAshGarden();
  const roots = beds.group.getObjectByName('Charred root channels')!;
  const poppies = beds.group.getObjectByName('Recovered ash-bed poppies') as InstancedMesh;
  expect(roots.visible).toBe(true);
  expect(poppies.visible).toBe(false);
  beds.update(2);
  const heights = Array.from({length: poppies.count}, (_, i) => poppies.instanceMatrix.array[i * 16 + 13]);
  expect(Math.min(...heights)).toBeLessThan(0);
  expect(Math.max(...heights)).toBeGreaterThan(0);
  beds.update(4.15);
  expect(roots.visible).toBe(false);
  expect(new Box3().setFromObject(roots, true).max.y).toBeLessThan(0);
  beds.update(6);
  const settled = poppies.instanceMatrix.array.slice();
  beds.update(-1);
  beds.update(settledAge);
  expect(poppies.instanceMatrix.array).toEqual(settled);
});

it('keeps each mooncap rooted and leaves all the crowns unfolded on a saved visit', () => {
  const bed = createMooncapShrine();
  const caps = bed.group.children.filter((child): child is Mesh => child instanceof Mesh && !!child.morphTargetInfluences);
  expect(caps.some(cap => !cap.visible)).toBe(true);
  for (const age of [-1, .3, 1, 2.1, 3.9, settledAge]) {
    bed.wake(age);
    for (const cap of caps) {
      if (cap.visible) expect(new Box3().setFromObject(cap, true).min.y).toBeLessThanOrEqual(0);
    }
  }
  expect(caps.length).toBe(8);
  expect(caps.every(cap => cap.visible && cap.morphTargetInfluences![0] === 0)).toBe(true);
});

it('keeps the willow petals hinged and skips the entire release with reduced motion', () => {
  const pod = createSpiritCocoon();
  const ribs = pod.group.children.filter(o => o.name === 'Willow petal');
  const spirit = pod.group.getObjectByName('Forest spirit · seed of moonlight')!;
  const heels = ribs.map(o => o.position.clone());
  expect(ribs.length).toBeGreaterThan(0);
  pod.animate(0, -1, true);
  expect(spirit.visible).toBe(true);
  for (const age of [1, 2.1, 3.5, 6, settledAge]) {
    pod.animate(age, age);
    ribs.forEach((o, i) => expect(o.position).toEqual(heels[i]));
  }
  const settled = ribs.map(o => o.quaternion.toArray());
  pod.animate(8, -1);
  expect(pod.animate(8, .04, true)).toBe(1);
  expect(spirit.visible).toBe(false);
  expect(ribs.map(o => o.quaternion.toArray())).toEqual(settled);
});

it('rocks each loose board on the stringers and leaves a flat deck', () => {
  const bridge = createRidgeBridge(false);
  const boards = bridge.group.children.filter(o => o.name === 'Loose larch board');
  const underside = ridgeDeck.top - .059;
  expect(boards.length).toBe(3);
  for (let step = 0; step <= 80; step++) {
    bridge.update(step / 20, .05);
    for (const board of boards) {
      const {min} = new Box3().setFromObject(board, true);
      expect(Math.abs(min.y - underside)).toBeLessThan(.001);
    }
  }
  for (const board of boards) {
    expect(board.rotation.z).toBeCloseTo(0);
    expect(board.position.y + .059 / 2).toBeCloseTo(ridgeDeck.top);
  }
});

it('gives each hummingbird its own nectar cup and clears the roof before circling', () => {
  const station = createBirdStation();
  const glass = station.group.children.find((o): o is Mesh => o instanceof Mesh && o.material === station.glass)!;
  const vertices = glass.geometry.getAttribute('position');
  const anchor = new Vector3();
  const sip = new Vector3(), point = new Vector3(), sites = new Set<number>();
  for (let i = 0; i < 4; i++) {
    const bird = createHummingbird('jade', .284);
    const pose = (age: number, time: number) => {
      bird.update(time, false);
      guideRidgeBird(bird.group, anchor, i, 3.2, 4, age, time, 0, false);
      bird.group.updateMatrixWorld();
    };
    pose(-1, (Math.PI * 1.5 - 2.1 * i) / 2.7);
    bird.group.children[0].localToWorld(sip.set(0, .211, .332));
    const cup = Math.round(sip.x * 10);
    sites.add(cup);
    let rim = 0;
    for (let k = 0; k < vertices.count; k++) {
      point.fromBufferAttribute(vertices, k);
      if (point.distanceTo(sip) < .2) rim++;
    }
    expect(rim).toBeGreaterThan(20);
    let crossings = 0;
    for (let step = -120; step <= 240; step++) {
      pose(step / 60, 13 + step / 60);
      const box = new Box3().setFromObject(bird.group, true);
      if (box.max.y > 1.8 && box.min.y < 2.4) {
        expect(box.min.z).toBeGreaterThan(.46);
        crossings++;
      }
    }
    expect(crossings).toBeGreaterThan(0);
    const still = new Group();
    guideRidgeBird(still, anchor, i, 3.2, 4, settledAge, 10, 0, true);
    const at = still.position.clone();
    guideRidgeBird(still, anchor, i, 3.2, 4, settledAge, 40, 0, true);
    expect(still.position).toEqual(at);
  }
  expect(sites.size).toBe(4);
});
