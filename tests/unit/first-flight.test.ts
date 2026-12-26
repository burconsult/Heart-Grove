import { Group, PerspectiveCamera, Scene, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { GROVE_ARRIVAL } from '../../src/content/layout/worldLayout';
import { FirstFlight } from '../../src/render/FirstFlight';

it.each([[16/9, 3.36], [.45, 3.36], [.45, 2.54]])(
  'clears the arch and gardener for aspect %s at height %s, then hands the moth back', (aspect, height) => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(62, aspect, .05, 140);
    const landing = new Vector3(.1, height, 25.73);
    const flight = new FirstFlight(scene, landing);
    const moth = new Group();
    const wick = new Vector3(.53, 1.76, 16.27);
    const eye = new Vector3(...GROVE_ARRIVAL.spawn).setY(1.8);
    const [x,,z] = GROVE_ARRIVAL.arch;
    expect(FirstFlight.in(scene)).toBe(flight);
    expect(scene.children).toHaveLength(1);
    let inside = 0, nearest = Infinity, edge = 0;
    for (let i = 0; i <= 258; i++) {
      const age = i / 30;
      flight.trace(camera, age);
      camera.updateMatrixWorld();
      moth.position.copy(wick);
      moth.rotation.set(-.36, Math.PI, 0);
      flight.guide(moth);
      const point = moth.position;
      nearest = Math.min(nearest, point.distanceTo(eye));
      if (Math.abs(point.z-z)<.4) {
        inside++;
        expect(Math.abs(point.x-x)).toBeLessThan(.38);
        expect(point.y).toBeLessThan(2);
      }
      const p = point.clone().project(camera);
      edge = Math.max(edge, Math.abs(p.x), Math.abs(p.y));
    }
    expect(inside).toBeGreaterThan(5);
    expect(edge).toBeLessThan(.82);
    expect(nearest).toBeGreaterThan(.78);
    expect(moth.position).toEqual(wick);
    expect(camera.position.distanceTo(landing)).toBeLessThan(1e-6);
    expect(scene.children[0].visible).toBe(false);
    flight.dispose();
    expect(scene.children).toHaveLength(0);
    expect(FirstFlight.in(scene)).toBeUndefined();
  });

it('releases the stardust on skip and never applies it to a second scene', () => {
  const scene = new Scene();
  const flight = new FirstFlight(scene, new Vector3(.1, 2.54, 25.73));
  const moth = new Group();
  flight.trace(new PerspectiveCamera(), 2.1);
  flight.guide(moth);
  expect(scene.children[0].visible).toBe(true);
  expect(FirstFlight.in(new Scene())).toBeUndefined();
  flight.dispose();
  expect(scene.children).toHaveLength(0);
  expect(FirstFlight.in(scene)).toBeUndefined();
});
