import { expect, it, vi } from 'vitest';
import {
  BoxGeometry, Color, Group, InstancedMesh, Mesh, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, Scene, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { PondMirror } from '../../src/render/WaterMirror';

function watershed() {
  const scene = new Scene();
  const surface = new Mesh(new PlaneGeometry(5, 5).rotateX(-Math.PI / 2));
  surface.position.y = .1;
  const actor = new Group();
  actor.userData.reflectInPond = 'moving';
  const body = new Mesh(new BoxGeometry(.5, 1.8, .4), new MeshStandardMaterial());
  body.position.y = .9;
  actor.add(body);
  scene.add(surface, actor);
  const camera = new PerspectiveCamera(49, 1.6, .05, 80);
  camera.position.set(0, 2, 5);
  camera.lookAt(0, 0, 0);

  const previous = new WebGLRenderTarget(16, 16);
  const clear = new Color('#bba082');
  const renderer = {
    getRenderTarget: () => previous, getActiveCubeFace: () => 3, getActiveMipmapLevel: () => 1,
    getClearAlpha: () => .75, getClearColor: (color: Color) => color.copy(clear),
    setRenderTarget: vi.fn(), setClearColor: vi.fn(), clear: vi.fn(), render: vi.fn(),
  };
  const capture = (mirror: PondMirror) => mirror.render(renderer as unknown as WebGLRenderer, camera);
  return { scene, surface, actor, body, camera, renderer, capture, previous, clear };
}

it('tracks a moving actor in a fixed view, clips the submerged side and skips dry views', () => {
  const { scene, actor, body, surface, camera, renderer, capture } = watershed();
  const mirror = new PondMirror(scene, surface);
  capture(mirror);
  const banks: Scene = renderer.render.mock.calls[0][0];
  const image = banks.children[0] as Mesh;
  expect(image.geometry).toBe(body.geometry);
  expect(image.matrixWorld.elements[13]).toBeCloseTo(2 * surface.position.y - body.position.y);
  expect(body.matrixWorld.elements[13]).toBeCloseTo(.9);
  capture(mirror);
  expect(renderer.render).toHaveBeenCalledTimes(1);
  actor.position.x = .36;
  capture(mirror);
  expect(image.matrixWorld.elements[12]).toBeCloseTo(.36);
  expect(renderer.render).toHaveBeenCalledTimes(2);

  actor.position.y = -3;
  capture(mirror);
  expect(image.visible).toBe(false);
  actor.position.y = 0;
  actor.visible = false;
  capture(mirror);
  expect(renderer.render).toHaveBeenCalledTimes(3);
  camera.lookAt(0, 4, 10);
  actor.visible = true;
  capture(mirror);
  expect(renderer.render).toHaveBeenCalledTimes(3);
  mirror.dispose();
});

it('restores the render target and clear state even after an interrupted capture, then retries', () => {
  const { scene, surface, renderer, capture, previous, clear } = watershed();
  const mirror = new PondMirror(scene, surface);
  renderer.render.mockImplementationOnce(() => { throw Error('context interrupted'); });
  expect(() => capture(mirror)).toThrow('context interrupted');
  expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(previous, 3, 1);
  expect(renderer.setClearColor).toHaveBeenLastCalledWith(clear, .75);
  capture(mirror);
  expect(renderer.render).toHaveBeenCalledTimes(2);
  mirror.dispose();
});

it('batches matching timbers and releases only borrowed-draw resources on downgrade', () => {
  const { scene, actor, body, surface, renderer, capture } = watershed();
  actor.add(body.clone().translateX(.6), body.clone().translateX(-.6));
  const mirror = new PondMirror(scene, surface);
  capture(mirror);
  const banks: Scene = renderer.render.mock.calls[0][0];
  expect(banks.children).toHaveLength(1);
  const image = banks.children[0] as InstancedMesh;
  expect(image.count).toBe(3);
  const dispose = vi.spyOn(image, 'dispose');
  const geometry = vi.spyOn(body.geometry, 'dispose');
  const pigment = vi.spyOn(body.material, 'dispose');
  mirror.dispose();
  expect(dispose).toHaveBeenCalledOnce();
  expect(geometry).not.toHaveBeenCalled();
  expect(pigment).not.toHaveBeenCalled();
});

it('discovers late mooncap beds at first bloom and does not duplicate them when revisited', () => {
  const { scene, body, surface, renderer, capture } = watershed();
  const tide = { value: 0 };
  scene.userData.season = { tide };
  const mirror = new PondMirror(scene, surface);
  capture(mirror);
  const bloom = new InstancedMesh(body.geometry.clone(), body.material, 1);
  bloom.geometry.userData.reflectInPond = true;
  bloom.setColorAt(0, new Color('#6096ff'));
  scene.add(bloom);
  tide.value = 1;
  capture(mirror);
  const banks: Scene = renderer.render.mock.calls[1][0];
  const image = banks.children[1] as InstancedMesh;
  expect(banks.children).toHaveLength(2);
  const tint = new Color();
  image.getColorAt(0, tint);
  expect(tint.getHexString()).toBe('6096ff');
  tide.value = 0;
  capture(mirror);
  tide.value = 1;
  capture(mirror);
  expect(banks.children).toHaveLength(2);
  mirror.dispose();
});

it('keeps shader-driven mooncaps moving in a fixed view and caches the frozen bed', () => {
  const { scene, surface, body, renderer, capture } = watershed();
  const clock = { value: 1 };
  scene.userData.canopyClock = clock;
  const plant = new InstancedMesh(body.geometry.clone(), body.material, 1);
  plant.geometry.userData.reflectInPond = true;
  scene.add(plant);
  const mirror = new PondMirror(scene, surface);
  capture(mirror);
  clock.value += 1 / 60;
  capture(mirror);
  capture(mirror);
  expect(renderer.render).toHaveBeenCalledTimes(2);
  plant.visible = false;
  capture(mirror);
  clock.value += 1 / 60;
  capture(mirror);
  expect(renderer.render).toHaveBeenCalledTimes(3);
  mirror.dispose();
});
