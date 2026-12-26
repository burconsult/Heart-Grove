import { type DirectionalLight, Vector3 } from 'three';
import type { GameSceneId } from './regions/types';

// The sky, the surface shadows and the light travelling through the
// mist all use the same bearings. The moon takes over during the dance.
export const festivalMoon = new Vector3(-.65,.26,-.69).normalize();

export function sunDirection(id: GameSceneId, warmth: number, out = new Vector3()) {
  switch (id) {
    case 'hub': return out.set(.22, .229 + .105*warmth, -1).normalize();
    case 'sunken_garden': return out.set(-14, 9.85, 17).normalize();
    case 'mosslight_hollow': return out.set(-9, 7.1, 14).normalize();
    case 'cinder_meadow': return out.set(-18, 6.52, 12).normalize();
    case 'cloudmill_ridge': return out.set(-13, 11.75, 19).normalize();
  }
}

export function fitSunShadow(sun: DirectionalLight, id: GameSceneId, center: Vector3) {
  sun.target.position.copy(center);
  const { shadow } = sun;
  // At these elevations the island projects to a shallow band. Keep the
  // crown and mill above the ground in frame. A fixed projection through
  // the whole walk prevents panning from moving the shadow texels.
  const extent = id === 'hub' ? 32 : 23;
  shadow.mapSize.set(2048,2048);
  Object.assign(shadow.camera, {
    left: -extent, right: extent, top: 25, bottom: id === 'hub' ? -14 : -13,
    near: 3, far: 82,
  });
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias = id === 'hub' ? .015 : .013;
  shadow.bias = -.00008;
  shadow.radius = id === 'hub' ? 1.86 : 2.02;
}

export function aimSun(sun: DirectionalLight, direction: Vector3, dusk: number) {
  // Keep the entire island between the shadow clip planes, even at dusk.
  sun.position.copy(direction).lerp(festivalMoon,dusk).setLength(40).add(sun.target.position);
}
