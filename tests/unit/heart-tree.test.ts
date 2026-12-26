import { InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Triangle, Vector3 } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { survey } from '../../src/render/GardenShot';
import { nightBlossoms } from '../../src/render/HeartFlowers';
import { createHeartTree } from '../../src/render/HeartTree';
import { createTreeline } from '../../src/render/ValleyTreeline';

// Keep real meshes, sockets and poses. Only canvas paint is browser-specific.
beforeEach(() => {
  const gradient = { addColorStop() {} };
  const paint = new Proxy({}, {
    get: (_, key) => key === 'createLinearGradient' ? () => gradient : () => {},
  });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => paint }) });
});
afterEach(() => { vi.unstubAllGlobals(); });

it('grows the same shoots back after a quality change, with bark and blooms fading together', () => {
  const tree = createHeartTree();
  const sprays = tree.group.getObjectByName('Heart oak blossom sprays') as InstancedMesh;
  const bark = tree.group.getObjectByName('Carved heartwood and buttress roots') as Mesh;
  const stages = [0, .55, .75, 1].map(p => {
    tree.setDetail(false, p);
    return sprays.count;
  });
  expect(stages[0]).toBeGreaterThan(0);
  for (let i = 1; i < stages.length; i++) expect(stages[i]).toBeGreaterThan(stages[i-1]);
  const full = sprays.instanceMatrix.array.slice();
  tree.setDetail(true, 1);
  expect(sprays.count).toBeLessThan(stages[3]);
  tree.setDetail(true, 0);
  tree.setDetail(false, 1);
  expect(sprays.instanceMatrix.array).toEqual(full);

  const blossoms = nightBlossoms({value: 0}, tree.crown);
  for (const mesh of [bark, sprays, blossoms]) {
    const material = mesh.material;
    expect(!Array.isArray(material) && material.userData.treeSightline).toBe(true);
  }
  expect(blossoms.count).toBe(sprays.count);
  expect(blossoms.geometry.getAttribute('arrival').array).toEqual(sprays.geometry.getAttribute('arrival').array);

  // A socket over empty space is particularly visible from under a bough.
  const m = new Matrix4(), p = new Vector3(), closest = new Vector3();
  const vertices = sprays.geometry.getAttribute('position'), index = sprays.geometry.index!;
  const triangles = Array.from({length: index.count/3}, (_, i) => {
    const at = (k: number) => new Vector3().fromBufferAttribute(vertices, index.getX(i*3+k));
    return new Triangle(at(0), at(1), at(2));
  });
  let worst = 0;
  for (let i = 0; i < blossoms.count; i++) {
    blossoms.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    sprays.getMatrixAt(i, m);
    p.applyMatrix4(m.invert());
    const gap = Math.min(...triangles.map(face => face.closestPointToPoint(p, closest).distanceTo(p)));
    worst = Math.max(worst, gap);
  }
  expect(worst).toBeLessThan(1e-5);
  blossoms.geometry.dispose();
  blossoms.material.dispose();
  blossoms.dispose();
  tree.dispose();
});

it('frames the entire homecoming crown across the travelling shot, including portrait screens', () => {
  const tree = createHeartTree();
  tree.setDetail(false, 1);
  const sprays = tree.group.getObjectByName('Heart oak blossom sprays') as InstancedMesh;
  const points: Vector3[] = [], pose = new Matrix4(), ndc = new Vector3();
  const vertices = sprays.geometry.getAttribute('position');
  for (let i = 0; i < sprays.count; i++) {
    sprays.getMatrixAt(i, pose);
    for (let j = 0; j < vertices.count; j++)
      points.push(new Vector3().fromBufferAttribute(vertices, j).applyMatrix4(pose));
  }
  for (const aspect of [360/800, 390/844, 3/4, 1, 4/3, 16/9]) {
    const camera = new PerspectiveCamera(62, aspect, .1, 160);
    let edge = 0;
    for (let frame = 0; frame <= 10; frame++) {
      const {eye, at} = survey('hub', frame/10, aspect);
      camera.position.copy(eye);
      camera.lookAt(at);
      camera.updateMatrixWorld();
      for (const point of points) {
        ndc.copy(point).project(camera);
        edge = Math.max(edge, Math.abs(ndc.x), Math.abs(ndc.y));
      }
    }
    expect(edge).toBeLessThan(1);
  }
  tree.dispose();
});

it('ends distant trunks below their highest foliage in all five valleys', () => {
  for (const id of ['hub', 'cinder_meadow', 'sunken_garden', 'mosslight_hollow', 'cloudmill_ridge'] as const) {
    const stand = createTreeline(id, () => 0, () => {});
    for (const mesh of stand) {
      const { position, uv } = mesh.geometry.attributes;
      let wood = 0, leaf = 0;
      for (let i = 0; i < position.count; i++) {
        if (uv.getX(i) + uv.getY(i) < .05) wood = Math.max(wood, position.getY(i));
        else leaf = Math.max(leaf, position.getY(i));
      }
      expect(wood).toBeGreaterThan(0);
      expect(leaf).toBeGreaterThan(wood);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    stand[0].material.dispose();
  }
});
