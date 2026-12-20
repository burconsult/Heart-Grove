import { Color, Group, MathUtils, type MeshStandardMaterial } from 'three';
import { FaunaSculpt } from './FaunaSculpt';
import type { Point } from './GroveFigureSculpt';

export type WoodlandSpecies = 'fox' | 'wolf' | 'deer';
export interface WoodlandCoat {
  back: string;
  side: string;
  belly: string;
  guard: string;
  socks: string;
}

const ink = '#28232c';
const milk = '#fff0cc';

function pinna(
  sign: number,
  deer: boolean,
  fox: boolean,
  pelt: WoodlandCoat,
  material: MeshStandardMaterial,
) {
  const g = new FaunaSculpt();
  const height = deer ? 0.157 : fox ? 0.246 : 0.183;
  const tilt = deer ? 0.158 : fox ? 0.055 : 0.072;
  const halfWidth = deer ? 0.088 : 0.075;
  const outline: Point[] = [
    [-halfWidth * 0.67, 0, 0.002],
    [-halfWidth, height * 0.39, 0.013],
    [-halfWidth * 0.68 + tilt * 0.66, height * 0.8, 0.003],
    [tilt, height, -0.025],
    [halfWidth * 0.78 + tilt * 0.77, height * 0.67, -0.003],
    [halfWidth + tilt * 0.31, height * 0.3, 0.014],
    [halfWidth * 0.68, 0, 0.008],
  ];
  const center: Point = [tilt * 0.37, height * 0.35, 0.007];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length];
    const inset = (p: Point): Point => [
      sign * (p[0] * 0.76 + center[0] * 0.24),
      p[1] * 0.75 + center[1] * 0.25,
      p[2] + 0.015,
    ];
    const full = (p: Point): Point => [sign * p[0], p[1], p[2]];
    const ridge: Point = [sign * center[0], center[1], -0.042];
    const hollow: Point = [sign * center[0], center[1], 0.012];
    g.fabric(
      [
        [full(a), full(b)],
        [inset(a), inset(b)],
      ],
      i === 2 || i === 3 ? pelt.guard : pelt.belly,
    );
    g.fabric(
      [
        [inset(a), inset(b)],
        [hollow, hollow],
      ],
      deer ? '#c59383' : fox ? '#be846c' : '#ab8e89',
    );
    g.fabric(
      [
        [full(a), full(b)],
        [ridge, ridge],
      ],
      i === 2 || i === 3 ? pelt.guard : pelt.side,
    );
  }
  const ear = g.finish('Listening ear', material);
  ear.position.set(sign * (deer ? 0.089 : 0.103), 0.164, -0.004);
  return ear;
}

function antlers(g: FaunaSculpt) {
  for (const sign of [-1, 1]) {
    const beam: Point[] = [
      [sign * 0.066, 0.218, -0.026],
      [sign * 0.1, 0.312, -0.061],
      [sign * 0.154, 0.4, -0.099],
      [sign * 0.204, 0.474, -0.125],
      [sign * 0.208, 0.552, -0.158],
    ];
    g.taper(beam, [0.025, 0.022, 0.016, 0.011, 0.002], '#976e4c');
    g.taper(
      [beam[1], [sign * 0.089, 0.349, 0.014], [sign * 0.076, 0.39, 0.054]],
      [0.015, 0.012, 0.002],
      '#c29c6c',
    );
    g.taper(
      [beam[2], [sign * 0.168, 0.452, -0.05], [sign * 0.167, 0.509, -0.022]],
      [0.014, 0.009, 0.002],
      '#c2a37c',
    );
    g.taper([beam[3], [sign * 0.243, 0.496, -0.15], [sign * 0.266, 0.531, -0.164]],
      [0.012, 0.009, 0.001], '#cfb18b');
    g.oval([sign * 0.067, 0.224, -0.026], [0.031, 0.016, 0.034], '#c1a07d');
  }
}

export function woodlandPortrait(
  species: WoodlandSpecies,
  pelt: WoodlandCoat,
  material: MeshStandardMaterial,
  crowned: boolean,
) {
  const head = new Group(),
    g = new FaunaSculpt(),
    eyes = new FaunaSculpt(),
    jawSculpt = new FaunaSculpt();
  head.name = species + ' portrait';
  const deer = species === 'deer',
    fox = species === 'fox';
  const width = deer ? 0.142 : fox ? 0.176 : 0.177;
  const tip = deer ? 0.287 : fox ? 0.278 : 0.316;
  const cream = new Color(pelt.belly),
    hood = new Color(deer ? '#977056' : fox ? '#c05e36' : '#647988');
  g.coat(
    [
      [-0.143, 0.084, 0.018, 0.043],
      [-0.115, 0.091, width * 0.68, 0.111],
      [-0.063, 0.098, width * 0.94, 0.142],
      [0.002, 0.105, width, 0.153],
      [0.059, 0.099, width * 0.99, 0.147],
      [0.104, 0.096, width * 0.88, 0.121],
      [0.139, 0.085, width * 0.72, 0.087],
      [0.175, 0.072, width * 0.56, 0.058],
      [tip - 0.047, 0.063, width * 0.39, 0.044],
      [tip - 0.015, 0.064, width * 0.32, 0.037],
      [tip + 0.013, 0.064, 0.012, 0.02],
    ],
    pelt.back,
    pelt.side,
    pelt.belly,
    32,
    (tint, z, top) => {
      const cheekline =
        0.1 + 0.37 * Math.exp(-((z + 0.06) ** 2) / 0.008) - 0.18 * Math.exp(-((z - 0.111) ** 2) / 0.002);
      const cheek = 1 - MathUtils.smoothstep(top, cheekline - 0.21, cheekline);
      tint.lerp(cream, cheek * (deer ? 0.53 : 0.95));
      tint.lerp(hood, MathUtils.smoothstep(top, 0.34, 0.99) * 0.36);
    },
  );
  // Soft, distinct nose leather, nostrils and a short lower jaw hinged under the cheekbones.
  g.oval([0, 0.084, tip], [0.044, 0.03, 0.03], '#362d31', [-0.08, 0, 0]);
  for (const sign of [-1, 1]) {
    g.oval([sign * 0.025, 0.086, tip + 0.02], [0.009, 0.006, 0.006], ink);
    const x = sign * width;
    const eyePosition: Point = [x * 0.85, 0.138, 0.094];
    const tilt: Point = [0.05, -sign * 0.65, sign * 0.07];
    eyes.oval(eyePosition, [0.016, 0.023, 0.036], deer ? '#594239' : '#543a35', tilt);
    eyes.oval(
      [x * 0.872, 0.139, 0.102],
      [0.013, 0.017, 0.025],
      deer ? '#6a4630' : fox ? '#bb863d' : '#c6aa70',
      tilt,
    );
    eyes.oval([x * 0.903, 0.14, 0.11], [0.009, 0.014, 0.016], ink, tilt);
    eyes.oval([x * 0.94, 0.147, 0.115], [0.004, 0.005, 0.005], milk, tilt);
    const brow: Point[] = [
      [x * 0.715, 0.164, 0.136],
      [x * 0.862, 0.17, 0.099],
      [x * 0.976, 0.154, 0.059],
    ];
    g.taper(brow, [0.002, 0.007, 0.001], deer ? '#a37c58' : fox ? '#ad552f' : '#76868a');
    if (!deer) {
      g.furLock([x * 0.79, 0.143, 0.082], [x * 0.999, 0.117, 0.011],
        [x * 1.13, 0.069, -0.112], 0.041, [sign, 0.15, 0], pelt.back);
      g.furLock([x * 0.8, 0.095, 0.105], [x * 1.01, 0.082, 0.018],
        [x * 1.16, 0.037, -0.094], 0.031, [sign, 0.18, 0], pelt.belly);
      g.furLock([x * 0.86, 0.063, 0.052], [x * 0.99, 0.044, -0.009],
        [x * 1.07, -0.032, -0.088], 0.041, [sign, 0, 0], fox ? '#f3d3a6' : '#beae98');
    } else {
      // Light orbital fur curls up behind a fallow's eye, then tapers into its long cheek.
      g.taper([[x * 0.77, 0.147, 0.124], [x * 0.953, 0.169, 0.082],
        [x * 1.02, 0.147, 0.04]], [0.002, 0.009, 0.002], '#e4bd86');
      g.taper([[x * 0.878, 0.125, 0.108], [x * 0.772, 0.108, 0.133],
        [x * 0.57, 0.087, 0.163]], [0.005, 0.008, 0.001], '#755644');
    }
    for (let i = 0; i < 3; i++) {
      const z = tip - 0.039 - i * 0.016;
      g.oval([sign * (0.061 + i * 0.005), 0.061 - 0.004 * (i % 2), z], [0.003, 0.003, 0.004], pelt.guard);
    }
  }
  jawSculpt.coat(
    [
      [-0.011, -0.002, 0.051, 0.021],
      [0.039, -0.009, 0.061, 0.025],
      [0.079, -0.018, 0.047, 0.023],
      [tip - 0.154, -0.018, 0.035, 0.016],
      [tip - 0.117, -0.01, 0.02, 0.009],
    ],
    '#574141',
    pelt.belly,
    pelt.belly,
    16,
  );
  jawSculpt.oval([0, 0.007, 0.073], [0.039, 0.009, 0.074], '#774f50', [-0.12, 0, 0]);
  const jaw = jawSculpt.finish('Hinged muzzle', material);
  jaw.position.set(0, 0.036, 0.108);
  const ears = [pinna(-1, deer, fox, pelt, material), pinna(1, deer, fox, pelt, material)];
  const gaze = eyes.finish('Amber gaze', material);
  gaze.geometry.translate(0, -0.139, 0);
  gaze.position.y = 0.139;
  if (crowned) antlers(g);
  head.add(g.finish('Face and cheek ruff', material), gaze, jaw, ...ears);
  return { head, ears, gaze, jaw };
}
