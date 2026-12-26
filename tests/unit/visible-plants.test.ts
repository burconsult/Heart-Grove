import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import { planting, visiblePlants } from '../../src/render/VisiblePlants';

it('preserves plant positions and tints through turns, empty views and changes of detail', () => {
  const camera = new PerspectiveCamera(60, 1, 0.1, 100);
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 3);
  mesh.position.x = 18;
  camera.position.x = 18;
  const z = [10, -12, -22];
  const pigments = ['red', 'green', 'blue'].map((c) => new Color(c));
  for (let i = 0; i < 3; i++) {
    mesh.setMatrixAt(i, new Matrix4().makeTranslation(0, 0, z[i]));
    mesh.setColorAt(i, pigments[i]);
  }
  const batch = visiblePlants([mesh]);
  function check(...indices: number[]) {
    batch.update(camera);
    expect(mesh.count).toBe(indices.length);
    indices.forEach((i, slot) => {
      const color = new Color(),
        transform = new Matrix4();
      mesh.getColorAt(slot, color);
      mesh.getMatrixAt(slot, transform);
      expect(color.getHex()).toBe(pigments[i].getHex());
      expect(transform.elements[14]).toBe(z[i]);
    });
  }
  check(1, 2);
  const version = mesh.instanceMatrix.version;
  check(1, 2);
  expect(mesh.instanceMatrix.version).toBe(version);
  camera.rotation.y = Math.PI;
  check(0);
  camera.rotation.y = Math.PI / 2;
  check();
  camera.rotation.y = 0;
  batch.setDetail(true);
  check(1);
  batch.setDetail(false);
  check(1, 2);
});

it('respects the fog horizon and a new planting density even when the camera is still', () => {
  const camera = new PerspectiveCamera(62, 1, 0.1, 160);
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 3);
  for (let i = 0; i < 3; i++) mesh.setMatrixAt(i, new Matrix4().makeTranslation(0, 0, -30 - i * 50));
  const batch = visiblePlants([mesh]);
  batch.update(camera, 105);
  expect(mesh.count).toBe(2);
  batch.update(camera);
  expect(mesh.count).toBe(3);
  mesh.count = 1;
  batch.captureLimits();
  batch.update(camera);
  expect(mesh.count).toBe(1);
  mesh.count = 3;
  batch.captureLimits();
  batch.update(camera, 105);
  expect(mesh.count).toBe(2);
});

it('keeps the original planting for delayed high art after the shader and camera cut the visible set', () => {
  const camera = new PerspectiveCamera(60, 1, .1, 150);
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 3);
  mesh.userData.fadeEnd = 19;
  const z = [10, -12, -29];
  for (let i = 0; i < z.length; i++) mesh.setMatrixAt(i, new Matrix4().makeTranslation(0, 0, z[i]));
  const batch = visiblePlants([mesh]);
  batch.update(camera, 80);
  expect(mesh.count).toBe(1);
  const root = new Matrix4();
  mesh.getMatrixAt(0,root);
  expect(root.elements[14]).toBe(-12);
  const original = planting(mesh);
  expect(original.count).toBe(3);
  for(let i=0; i<z.length; i++) {
    original.getMatrixAt(i,root);
    expect(root.elements[14]).toBe(z[i]);
    root.identity();
  }
  camera.rotation.y = Math.PI;
  batch.update(camera);
  mesh.getMatrixAt(0,root);
  expect(root.elements[14]).toBe(10);
});
