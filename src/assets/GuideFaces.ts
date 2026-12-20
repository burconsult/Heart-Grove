import { BufferGeometry, Color, Float32BufferAttribute, MathUtils } from 'three';
import type { GroveFigureSculpt, Point } from './GroveFigureSculpt';

/** Proportions of the lower face relative to the shared eye and hair attachment points. */
export interface FaceShape {
  jaw: number;
  cheeks: number;
  nose: number;
  eye: number;
  brow: number;
  noseProjection?: number;
  chinProjection?: number;
  browWeight?: number;
  smile?: number;
  sculptedEars?: boolean;
  laughLines?: boolean;
}

export const faceShapes = {
  juniper: { jaw: 0.94, cheeks: 1.09, nose: 0.88, eye: 1.10, brow: 0.004, browWeight: 1.07, smile: 1.02, laughLines: true },
  rowan:   { jaw: 1.06, cheeks: 0.96, nose: 1.16, eye: 0.96, brow: -0.004, browWeight: 1.29, smile: .76 },
  mira:    { jaw: 0.89, cheeks: 0.98, nose: 0.93, eye: 1.14, brow: 0.006, browWeight: .98, smile: .9 },
  sable:   { jaw: 1.18, cheeks: 1.03, nose: 1.28, eye: 0.93, brow: -0.009, browWeight: 1.16, smile: .45, laughLines: true },
  ferrin:  { jaw: 1.15, cheeks: 1.06, nose: 1.18, eye: 0.98, brow: -0.003, browWeight: 1.24, smile: .74 },
  ember:   { jaw: 0.92, cheeks: 1.10, nose: 0.98, eye: 1.06, brow: 0.005, browWeight: 1.14, smile: 1.15 },
  lumen:   { jaw: 0.96, cheeks: 0.99, nose: 1.06, eye: 1.10, brow: -0.001, browWeight: 1.02, smile: .55 },
  tavi:    { jaw: 0.89, cheeks: 1.04, nose: 0.88, eye: 1.14, brow: 0.006, browWeight: 1.05, smile: .98 },
} satisfies Record<string, FaceShape>;

const headSections: [number, number, number, number][] = [
  [0, 0.045, 0.056, 0.022], [0.026, 0.078, 0.085, 0.022], [0.065, 0.109, 0.112, 0.015],
  [0.1, 0.125, 0.126, 0.013], [0.14, 0.141, 0.14, 0.005], [0.183, 0.153, 0.148, 0],
  [0.22, 0.156, 0.147, 0], [0.245, 0.155, 0.147, 0], [0.31, 0.143, 0.128, 0],
  [0.357, 0.111, 0.098, 0], [0.39, 0.051, 0.049, 0], [0.395, 0.003, 0.003, 0],
];

/** A shape-preserving tangent keeps the planes of the jaw without bands between sections. */
function sectionTangent(i: number, axis: number): number {
  const current = headSections[i], previous = headSections[i - 1], next = headSections[i + 1];
  const left = previous && (current[axis] - previous[axis]) / (current[0] - previous[0]);
  const right = next && (next[axis] - current[axis]) / (next[0] - current[0]);
  if (left === undefined) return right!;
  if (right === undefined) return left;
  return left * right > 0 ? 2 * left * right / (left + right) : 0;
}

function sectionRadius(i: number, axis: number, t: number): number {
  const a = headSections[i], b = headSections[i + 1];
  if (!b) return a[axis];
  const rise = b[0] - a[0];
  const s = 1 - t;
  return s * s * (1 + 2 * t) * a[axis] + t * t * (3 - 2 * t) * b[axis]
    + rise * s * t * (s * sectionTangent(i, axis) - t * sectionTangent(i + 1, axis));
}

/** A single closed surface with modeled eye sockets, cheekbones, jaw planes and warm painted skin. */
export function sculptFaceSkin(head: GroveFigureSculpt, skin: string, shape: FaceShape) {
  const geometry = new BufferGeometry();
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const base = new Color(skin), tint = new Color();
  const width = 72, rowsPerSection = 6, steps = (headSections.length - 1) * rowsPerSection;
  for (let row = 0; row <= steps; row++) {
    const section = Math.floor(row / rowsPerSection);
    const a = headSections[section], b = headSections[Math.min(headSections.length - 1, section + 1)];
    const t = row % rowsPerSection / rowsPerSection;
    const y = MathUtils.lerp(a[0], b[0], t);
    const radius = sectionRadius(section, 1, t), depth = sectionRadius(section, 2, t), center = sectionRadius(section, 3, t);
    const jaw = (shape.jaw - 1) * Math.exp(-((y - 0.062) ** 2) / 0.004);
    const cheekWidth = (shape.cheeks - 1) * Math.exp(-((y - 0.15) ** 2) / 0.002);
    for (let col = 0; col < width; col++) {
      // Concentrate rings around the nose and sockets; the back of the skull is covered by hair.
      const around = 2 * Math.PI * col / width;
      const angle = around - 0.53 * Math.sin(around), front = Math.max(0, Math.cos(angle));
      const x = Math.sin(angle) * radius * (1 + jaw + cheekWidth);
      const feature = (cx: number, cy: number, rx: number, ry: number) =>
        Math.exp(-(((Math.abs(x) - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)) * front;
      const cheek = feature(0.087, 0.151, 0.044, 0.033);
      const socket = feature(0.066, 0.202, 0.048, 0.022);
      const arch = feature(0.067, 0.231, 0.048, 0.022);
      const chin = feature(0, 0.053, 0.057, 0.026);
      const bridge = feature(0, 0.175, 0.022, 0.046);
      const tip = feature(0, 0.146, 0.022 * shape.nose, 0.017);
      const wing = feature(0.018 * shape.nose, 0.139, 0.012, 0.010);
      const nostril = feature(0.014 * shape.nose, 0.134, 0.006, 0.004);
      const noseRelief = shape.noseProjection ?? 0.005;
      const lip = feature(0, 0.09, 0.042, 0.016);
      const dimple = feature(0.046, 0.096, 0.012, 0.011);
      // Shade the crease into the cheek. A raised stroke here casts an
      // unwanted line of light when the head turns towards the sun.
      const crease = shape.laughLines ? feature(.047 - (y - .11)*.39, .109, .005, .018) : 0;
      const eyeCrease = shape.laughLines ? feature(.103, .178 + 8*(Math.abs(x) - .103)**2, .019, .0048) : 0;
      const hollow = feature(0.066, 0.218, 0.041, 0.016);
      const z = center + depth * Math.cos(angle) + 0.010 * cheek + 0.002 * lip - 0.003 * dimple - 0.008 * socket + 0.006 * arch
        + (0.006 + (shape.chinProjection ?? 0)) * chin + (0.015 + noseRelief * 0.32) * bridge
        + (0.024 + noseRelief * 0.78) * tip + (0.011 + noseRelief * 0.18) * wing - 0.003 * nostril;
      positions.push(x, y, z);
      const warm = cheek * 0.48 + tip * 0.45 + feature(0.07, 0.19, 0.04, 0.017) * 0.08;
      const shade = 0.90 + front * 0.10 + 0.065 * chin + 0.085 * tip - 0.16 * socket - 0.54 * nostril
        - 0.18 * hollow - 0.14 * dimple - 0.10 * crease - 0.20*eyeCrease - 0.12 * feature(0, 0.126, 0.024, 0.008)
        - 0.16 * feature(0, 0.069, 0.026, 0.008) - 0.25 * MathUtils.smoothstep(y, 0.24, 0.31);
      tint.copy(base).multiplyScalar(shade);
      colors.push(tint.r * (1 + warm * 0.42), tint.g * (1 - warm * 0.7), tint.b * (1 - warm * 0.34));
      if (row < steps) {
        const i = row * width + col, j = row * width + (col + 1) % width;
        indices.push(i, j, i + width, j, j + width, i + width);
      }
    }
  }
  for (let i = 1; i < width - 1; i++) indices.push(0, i + 1, i, steps * width, steps * width + i, steps * width + i + 1);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  head.append(geometry, '#ffffff');
}

/** The rolled ear rim surrounds a recessed concha and narrows into a soft lobe. */
export function sculptEar(head: GroveFigureSculpt, side: number, skin: string, blush: string) {
  const rings = [[0.025, 0.161], [0.45, 0.173], [0.70, 0.186], [0.84, 0.188], [1, 0.177], [0.65, 0.138]];
  const rows = rings.map(([radius, extent]) => Array.from({ length: 25 }, (_, i): Point => {
    const angle = Math.PI * 2 * i / 24, vertical = Math.sin(angle);
    return [
      side * (extent - .008 + radius * (0.008 * vertical - 0.008 * Math.cos(angle))),
      0.163 + radius * 0.04 * vertical,
      0.003 + radius * (0.031 * Math.cos(angle) * (1 + 0.23 * vertical) - 0.011 * vertical),
    ];
  }));
  head.fabric(rows.slice(0, 3), blush);
  head.fabric(rows.slice(2), skin);
  head.stroke([[side * 0.172, 0.145, 0.005], [side * 0.175, 0.16, -0.008],
    [side * 0.180, 0.175, -0.009], [side * 0.179, 0.182, 0.001]], 0.0035, skin);
  head.oval([side * 0.172, 0.153, 0.018], [0.007, 0.009, 0.006], skin);
}

/** A soft brush shape above the socket, with extra weight toward the nose. */
export function sculptBrow(features: GroveFigureSculpt, side: number, height: number, color: string, elder: boolean, weight = 1) {
  const lift = height - 0.20, thickness = (elder ? 0.011 : 0.008) * weight;
  const curve: Point[] = [[0.028, lift + .004, .151], [.032, lift + .005, .151], [.047, lift + .009, .148],
    [.065, lift + .012, .142], [.078, lift + .012, .136], [.093, lift + .009, .126], [.111, lift, .109]];
  const taper = [.28, .85, 1, .92, .8, .52, .08];
  features.fabric(curve.map(([x, y, z], i): Point[] => [
    [side * x, y - thickness * taper[i], z], [side * x, y, z + 0.0025],
    [side * x, y + thickness * taper[i] * 0.5, z],
  ]), color);
}

export interface Eyelid {
  white: number;
  lid: number;
  lower: number;
  end: number;
}

/** The iris is painted on this curved opening. Moving the lids clips the iris to
 * the eye instead of squeezing a stack of spheres out through the lash line. */
export function sculptEye(features: GroveFigureSculpt, side: number, shape: FaceShape, blush: string): Eyelid {
  const surface = (u: number, v: number, relief = 0): Point => {
    const arch = Math.max(0, 1 - u * u) ** .82;
    const across = .065 + .0375 * u;
    const lift = (v >= 0 ? .020 : .0145) * shape.eye;
    return [side * across, .002 * u + v * arch * lift,
      .142 - .0195 * u - .009 * u * u + .009 * arch * (1 - v * v) + relief];
  };
  const opening: Point[][] = [], lash: Point[][] = [], lower: Point[][] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 12 - 1;
    const top = surface(u, 1, .0021), bottom = surface(u, -1, .0002);
    const taper = .14 + (1 - u * u) ** .52 * (.81 + u * .37);
    opening.push([-1, -.64, -.32, 0, .32, .64, 1].map(v => surface(u, v)));
    lash.push([[top[0], top[1] - .0015 * taper, top[2]], [top[0], top[1] + .0068 * taper, top[2] + .0008]]);
    lower.push([bottom, [bottom[0], bottom[1] - .0033 * taper, bottom[2] - .0015]]);
  }
  const white = features.vertexCount;
  features.fabric(opening, '#fff3dd');
  const lid = features.vertexCount;
  lash.push([[side * .108, .007, .107], [side * .108, .0072, .107]]);
  features.fabric(lash, '#412425');
  const lowerStart = features.vertexCount;
  features.fabric(lower, blush);
  return { white, lid, lower: lowerStart, end: features.vertexCount };
}
