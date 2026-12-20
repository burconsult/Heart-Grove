import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  PointLight,
  Scene,
} from 'three';
import { Palette, makeColor } from './Materials';

export interface LightingRig {
  sun: DirectionalLight;
  sky: HemisphereLight;
  heartGlow: PointLight;
}

export function createLighting(scene: Scene): LightingRig {
  scene.background = new Color('#17324b');
  scene.fog = new Fog('#284258', 26, 120);

  const sky = new HemisphereLight(
    makeColor('#88a7cf'),
    makeColor('#43513b'),
    1.2,
  );
  sky.position.set(0, 30, 0);

  const sun = new DirectionalLight(makeColor('#eef4ff'), 1.18);
  sun.position.set(18, 22, 10);
  sun.castShadow = true;
  // Keep the useful shadow resolution concentrated around the playable area.
  // Normal bias reduces shadow seams on low-poly surfaces.
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 3;
  sun.shadow.camera.far = 82;
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  sun.shadow.bias = -0.00008;
  sun.shadow.normalBias = 0.028;
  sun.shadow.radius = 1.55;
  sun.shadow.intensity = 0.38;

  const heartGlow = new PointLight(makeColor(Palette.heartGlow), 1.38, 24, 2);
  heartGlow.position.set(0, 6, 0);

  scene.add(sky, sun, heartGlow);
  const rig: LightingRig = {
    sun,
    sky,
    heartGlow,
  };
  scene.userData.lightingRig = rig;
  scene.userData.toneMappingExposure = 1.08;
  scene.userData.bloomIntensityScale = 0.92;
  scene.userData.bloomThresholdLift = 0.04;

  return rig;
}
