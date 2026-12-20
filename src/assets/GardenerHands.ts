import { BufferGeometry, Color, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';

export const gardenerHandSkin = '#d79058';

type DigitRing = [Point, number, number];

/** Elliptical knuckles and finger pads follow the curve from the palm to the nail. */
export function sculptDigit(hand: GroveFigureSculpt, rings: DigitRing[], pigment = gardenerHandSkin,
  across: Point = [1,0,0]) {
  const positions: number[] = [], indices: number[] = [], colors: number[] = [];
  const sides = 10, skin = new Color(pigment), nail = skin.clone().lerp(new Color('#f9bb99'), .45);
  const tone = new Color(), tangent = new Vector3(), width = new Vector3(), back = new Vector3();
  const xAxis = new Vector3(...across), center = new Vector3(), next = new Vector3(), vertex = new Vector3();
  for (const [i, [point, halfWidth, halfDepth]] of rings.entries()) {
    center.fromArray(point);
    tangent.fromArray(rings[Math.min(rings.length - 1, i + 1)][0])
      .sub(next.fromArray(rings[Math.max(0, i - 1)][0])).normalize();
    back.crossVectors(tangent, xAxis).normalize();
    width.crossVectors(back, tangent).normalize();
    for (let j = 0; j < sides; j++) {
      const a = 2 * Math.PI * j / sides, dorsal = Math.cos(a);
      vertex.copy(center).addScaledVector(width, halfWidth * Math.sin(a)).addScaledVector(back, halfDepth * dorsal);
      positions.push(vertex.x, vertex.y, vertex.z);
      const nailBed = i === rings.length - 3 || i === rings.length - 2;
      tone.copy(skin).lerp(nail, nailBed ? Math.max(0, (dorsal - 0.48) * 1.7) : 0);
      colors.push(tone.r, tone.g, tone.b);
      if (i < rings.length - 1) {
        const l = i * sides + j, r = i * sides + (j + 1) % sides;
        indices.push(l, l + sides, r, r, l + sides, r + sides);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  hand.append(geometry, '#ffffff');
}

function handPose(side: number, open: number, material: MeshStandardMaterial, pigment: string) {
  const skin = new GroveFigureSculpt();
  skin.shell([
    [-0.058, 0.027, 0.017, 0.005], [-0.052, 0.032, 0.019, 0.004],
    [-0.038, 0.033, 0.021, 0.003], [-0.021, 0.030, 0.020], [-0.004, 0.0215, 0.018],
    [0.009, 0.021, 0.019],
  ], pigment, [0, 0, 0], 0, 18);
  const fingers = [
    [-0.022, 0.040, 0.0088], [-0.007, 0.046, 0.0092], [0.009, 0.042, 0.0085], [0.023, 0.033, 0.0075],
  ];
  for (const [i, [knuckle, length, radius]] of fingers.entries()) {
    const rings: DigitRing[] = [];
    // Joint and fingertip angles build up toward the palm on the smaller fingers.
    const curl = (1 - open) * (0.91 + i * 0.15);
    const yRoot = -0.049 + 0.002 * Math.abs(i - 1);
    const spread = (i - 1.2) * (0.05 + open * 0.105);
    let y = yRoot, z = 0.005;
    const sections = [[0, 0.91], [0.17, 1.04], [0.37, 0.97], [0.51, 0.92], [0.67, 0.84], [0.78, 0.86], [0.91, 0.75], [0.97, 0.49], [1, 0.12]];
    let previous = 0;
    for (const [t, r] of sections) {
      const bend = 0.035 + curl * (0.12 + t * t);
      y -= length * (t - previous) * Math.cos(bend);
      z -= length * (t - previous) * Math.sin(bend);
      rings.push([[side * (knuckle + spread * t * length), y, z], radius * r, radius * r * 0.91]);
      previous = t;
    }
    sculptDigit(skin, rings, pigment);
  }
  const thumbSpread = open * 0.013;
  sculptDigit(skin, [
    [[side * -0.016, -0.016, -0.004], 0.013, 0.012], [[side * -0.024, -0.025, -0.010], 0.014, 0.012],
    [[side * (-0.032 - thumbSpread * 0.32), -0.034, -0.015], 0.012, 0.011],
    [[side * (-0.035 - thumbSpread * 0.65), -0.043, -0.017], 0.010, 0.010],
    [[side * (-0.037 - thumbSpread), -0.051 + open * 0.003, -0.019], 0.0095, 0.0095],
    [[side * (-0.037 - thumbSpread), -0.057 + open * 0.006, -0.020], 0.0078, 0.0075],
    [[side * (-0.036 - thumbSpread), -0.060 + open * 0.007, -0.021], 0.002, 0.002],
  ], pigment);
  const pose = skin.finish('Gardener hand', material);
  pose.geometry.rotateY(side * (0.88 - open * 0.62));
  return pose;
}

export function createGardenerHand(side: number, material: MeshStandardMaterial, pigment = gardenerHandSkin) {
  const hand = handPose(side, 0, material, pigment);
  const open = handPose(side, 1, material, pigment);
  for (const attribute of ['position', 'normal'] as const) {
    const target = open.geometry.getAttribute(attribute);
    hand.geometry.morphAttributes[attribute] = [target];
  }
  open.geometry.dispose();
  hand.updateMorphTargets();
  hand.position.set(side * 0.008, -0.174, 0.009);
  return hand;
}
