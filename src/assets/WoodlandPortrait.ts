import { BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils, MeshStandardMaterial, SphereGeometry } from 'three';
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

/** A smooth cornea and iris stay round in a portrait, even when the
 * smaller nose and whisker marks use the inexpensive bead geometry. */
function lens(eyes: FaunaSculpt, center: Point, radii: Point, tint: string, tilt: Point) {
  const surface = new SphereGeometry(1, 18, 10).scale(...radii);
  surface.rotateZ(tilt[2]).rotateY(tilt[1]).rotateX(tilt[0]).translate(...center);
  eyes.append(surface, tint);
}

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
  // A curved cup from the conch to the guard hairs, with a rolled rim.
  // Build the two faces as one continuous shell so even an ear swinging
  // edge-on to the sun has thickness and a smooth outline.
  const rings = 14, around = 28;
  const positions: number[] = [], triangles: number[] = [], colors: number[] = [];
  const outside = new Color(pelt.side), dark = new Color(pelt.guard), cream = new Color(pelt.belly);
  const inside = new Color(deer ? '#c68f79' : fox ? '#cf8370' : '#ab827d');
  const tint = new Color();
  for (let row = 0; row <= rings; row++) {
    const t = row / rings;
    const shape = Math.sin(Math.PI*(.111 + .889*t));
    const width = (deer ? .085 : .083) * Math.max(.006, shape) ** (fox ? .86 : .663) * (1.21 - .52*t);
    for (let i = 0; i < around; i++) {
      const u = Math.sin(2*Math.PI*i/around), v = Math.cos(2*Math.PI*i/around);
      const arc = MathUtils.smoothstep(t, .018, .26) * (1-MathUtils.smoothstep(t, .71, .987));
      const cavity = MathUtils.smoothstep(v, .37, .9) * arc;
      const x = width*u + sign*tilt*t*(.81 + .19*t);
      const y = height*t - .019*(1-t) - sign*width*u*(deer ? .43 : .145);
      const z = width*(.525*v - .44*cavity) - .022*t*t;
      positions.push(x, y, z);
      tint.copy(outside).lerp(cream, MathUtils.smoothstep(v, -.01, .46)*arc*.93);
      tint.lerp(inside, cavity).lerp(dark, .39*cavity*t);
      tint.lerp(dark, MathUtils.smoothstep(t, .695 + .055*sign*u, .93)*(deer ? .61 : .96));
      colors.push(tint.r, tint.g, tint.b);
      if (!row) continue;
      const a = (row-1)*around+i, b = (row-1)*around+(i+1)%around;
      triangles.push(a,b,a+around,b,b+around,a+around);
    }
  }
  const shell = new BufferGeometry();
  shell.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shell.setAttribute('color', new Float32BufferAttribute(colors, 3));
  shell.setIndex(triangles);
  shell.computeVertexNormals();
  g.append(shell, '#ffffff');
  for (let i = -1; i <= 1; i++) {
    const h = .43 + i*.079;
    g.furLock([sign*(tilt*.08+.018*i), -.001, .019],
      [sign*(tilt*.17+.025*i), height*.198, .034],
      [sign*(tilt*h+.012*i), height*h, .018], .013, [0,0,1], i === 1 ? pelt.belly : '#eec7a4');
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
  g.shell([
    [.056, .009, .013, .006], [.067, .031, .025, .005], [.081, .044, .031, .003],
    [.097, .044, .028], [.106, .032, .022], [.11, .01, .009],
  ], '#352934', [0, 0, tip], 0, 18);
  g.taper([[-.024,.101,tip+.022],[-.011,.105,tip+.021],[.009,.104,tip+.022]],
    [.0006,.0022,.0004], '#856866');
  for (const sign of [-1, 1]) {
    g.oval([sign*.027, .085, tip+.027], [.011, .006, .004], '#150f19', [0,sign*.52,sign*.183]);
    const x = sign * width;
    const eyePosition: Point = [x * .826, .138, .102];
    const tilt: Point = [0.05, -sign * 0.65, sign * 0.07];
    lens(eyes, eyePosition, [.018, .026, .038], deer ? '#594239' : '#543a35', tilt);
    lens(eyes,
      [x*.849, .139, .11],
      [.014, .021, .028],
      deer ? '#875338' : fox ? '#c88739' : '#e7bb63',
      tilt,
    );
    lens(eyes, [x*.877, .14, .118], [.011, .016, .017], ink, tilt);
    eyes.oval([x*.918, .147, .124], [.005, .0054, .0052], milk, tilt);
    eyes.oval([x*.872, .134, .132], [.002, .0023, .002], '#f3d1a1', tilt);
    // Draw through the orbital fur and give the upper lid a dark, tapered edge.
    eyes.taper([[x*.708,.137,.133], [x*.837,.162,.11], [x*.95,.156,.087],
      [x*.996,.137,.062]], [.0008,.0038,.0032,.0006], '#442c2e');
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
    if (!deer) {
      g.taper([[sign*.029,.036,tip-.009], [sign*.05,.038,tip-.049],
        [sign*.072,.043,tip-.104], [sign*.083,.05,tip-.127]],
      [.001, .0031, .0026, .0004], '#834936');
    }
    for (let i = 0; i < 3; i++) {
      const z = tip - 0.039 - i * 0.016;
      if (!deer && i !== 1) {
        const start = .057 + i*.007, y = .061 + i*.005;
        g.taper([[sign*start,y,z], [sign*(start+.044),y+.004,z-.018],
          [sign*(start+.078),y-.015+i*.006,z-.055]], [.0017,.00118,.00042], '#c39f79');
      }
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
  const gaze = eyes.finish('Amber gaze', new MeshStandardMaterial({
    vertexColors: true, roughness: .29, emissive: '#291c17', emissiveIntensity: .14,
  }));
  gaze.geometry.translate(0, -0.139, 0);
  gaze.position.y = 0.139;
  if (crowned) antlers(g);
  head.add(g.finish('Face and cheek ruff', material), gaze, jaw, ...ears);
  return { head, ears, gaze, jaw };
}
