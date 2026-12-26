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

// Only the active garden needs a sun map. A sleeping Grove can keep its
// geometry and shader programs without retaining 2048² colour and depth
// attachments. A null map tells Three to allocate again on the next draw.
export function releaseSunMap(scene: Scene | null) {
  const rig: LightingRig | undefined = scene?.userData.lightingRig;
  if (!rig?.sun.shadow.map) return;
  const shadow = rig.sun.shadow;
  shadow.dispose();
  shadow.map = shadow.mapPass = null;
  shadow.needsUpdate = true;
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
