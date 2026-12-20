import {
  CanvasTexture,
  CircleGeometry,
  Mesh,
  MeshBasicMaterial,
} from 'three';

const SHADOW_GEOMETRY = new CircleGeometry(0.5, 32);
let shadowTexture: CanvasTexture | null = null;

export type GroundingShadow = Mesh<CircleGeometry, MeshBasicMaterial>;

export function createGroundingShadow(
  width: number,
  depth: number,
  opacity = 0.24,
): GroundingShadow {
  const material = new MeshBasicMaterial({
    color: '#18202a',
    alphaMap: getShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
  });
  const shadow = new Mesh(SHADOW_GEOMETRY, material);
  shadow.name = 'grounding-shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.008;
  shadow.scale.set(
    Math.max(width * .96, 0.18),
    Math.max(depth * .93, 0.14),
    1,
  );
  shadow.castShadow = false;
  shadow.receiveShadow = false;
  shadow.renderOrder = 1;
  shadow.userData.isGroundingShadow = true;
  return shadow;
}

function getShadowTexture(): CanvasTexture {
  if (shadowTexture) {
    return shadowTexture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 3, 32, 32, 31);
    // MeshBasicMaterial samples the green channel of an alpha map.
    gradient.addColorStop(0, '#f2f2f2');
    gradient.addColorStop(.18, '#cacaca');
    gradient.addColorStop(.49, '#757575');
    gradient.addColorStop(.8, '#1c1c1c');
    gradient.addColorStop(1, '#000000');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  shadowTexture = new CanvasTexture(canvas);
  shadowTexture.needsUpdate = true;
  return shadowTexture;
}
