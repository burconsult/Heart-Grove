import { Color, MeshStandardMaterial } from 'three';
import { gardenGeometry } from './BotanicalGeometry';

type StoneBatch = ReturnType<typeof gardenGeometry>;

/** An irregular split block with chipped corners, a mineral face and a weathered upper arris. */
export function splitStone(
  batch: StoneBatch,
  random: () => number,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  yaw: number,
  body: string,
  crown: string,
) {
  const outline = [
    [-0.5, -0.28],
    [-0.32, -0.5],
    [0.33, -0.5],
    [0.5, -0.29],
    [0.5, 0.28],
    [0.31, 0.5],
    [-0.33, 0.5],
    [-0.5, 0.29],
  ];
  const cs = Math.cos(yaw),
    sn = Math.sin(yaw);
  const faces = outline.map(([a, b]) => [
    width * a * (0.9 + random() * 0.13),
    depth * b * (0.91 + random() * 0.13),
    random(),
  ]);
  const pigment = new Color(body),
    top = new Color(crown),
    tint = new Color();
  const tiers = [
    [0, 0.83],
    [0.19, 1],
    [0.74, 0.97],
    [0.96, 0.83],
  ];
  let previous: number[] = [];
  for (const [step, [elevation, factor]] of tiers.entries()) {
    const ring = faces.map(([a, b, vein]) => {
      const u = a * factor + width * (elevation - 0.5) * 0.036;
      const v = b * factor + depth * (vein - 0.5) * 0.055;
      const h = elevation + (step ? (vein - 0.45) * 0.14 : 0);
      tint
        .copy(pigment)
        .lerp(top, [0.05, 0.11, 0.36, 0.82][step])
        .multiplyScalar(0.8 + 0.2 * vein + 0.11 * elevation);
      return batch.vertex(x + u * cs - v * sn, y + height * h, z + u * sn + v * cs, tint);
    });
    if (previous.length)
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        batch.tri(previous[i], ring[i], previous[j]);
        batch.tri(previous[j], ring[i], ring[j]);
      }
    previous = ring;
  }
  const peak = batch.vertex(x - width * 0.074 * cs, y + height * 1.015, z - width * 0.074 * sn, top);
  for (let i = 0; i < previous.length; i++) batch.tri(previous[i], peak, previous[(i + 1) % previous.length]);
}

/** Small mineral flecks and stratification stay fixed to the batch as it moves. */
export function fieldstoneMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.94, flatShading: true });
  material.userData.finish = 'stone';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vStone;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vStone = position;');
    shader.fragmentShader =
      'varying vec3 vStone;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 p = vStone;
      float bed = p.y * 57.0 + p.z * 9.0 - p.x * 6.0 + 1.6 * sin(3.1*p.x + 2.0*p.z);
      float vein = smoothstep(0.82, 0.99, cos(bed)) / (1.0 + fwidth(bed));
      float grit = sin(111.0*p.x + 74.0*p.y)*sin(91.0*p.z - 46.0*p.x);
      float weather = sin(11.0*p.x+7.3*p.z+1.8*sin(8.2*p.y-1.7*p.z)) * sin(9.3*p.z-5.3*p.y);
      diffuseColor.rgb *= 0.97 + 0.115*vein + 0.06*weather + 0.08*grit/(1.0 + 83.0*length(fwidth(p)));
    `,
      );
  };
  return material;
}
