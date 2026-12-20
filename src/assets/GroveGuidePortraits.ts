import { Color } from 'three';
import type { FaceParts } from './FacialExpressions';
import { sculptGuideLocks, sculptHairLock } from './GuideHair';
import { faceShapes, sculptBrow, sculptEar, sculptFaceSkin, sculptEye, type FaceShape } from './GuideFaces';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';

import { isPocketGuide, POCKET_PALETTES, sculptPocketHead } from './PocketGuideHeadwear';

export const GUIDE_PALETTES = {
  ...POCKET_PALETTES,
  juniper: {
    cloth: '#aa503d', secondary: '#efd1a3', pale: '#f2d5a5', trim: '#d38e59',
    skin: '#dc9e78', blush: '#cb8569', hair: '#8c7462', strand: '#c2a894',
    iris: '#486052', scale: 0.99,
  },
  rowan: {
    cloth: '#4b644c', secondary: '#657857', pale: '#e6c58b', trim: '#c49a5f',
    skin: '#ae7654', blush: '#986045', hair: '#393331', strand: '#55433a',
    iris: '#483827', scale: 1.035,
  },
  mira: {
    cloth: '#75507e', secondary: '#a685aa', pale: '#ead2bb', trim: '#ba8d69',
    skin: '#be876f', blush: '#aa6f5f', hair: '#342d3c', strand: '#53445b',
    iris: '#4d4249', scale: 0.97,
  },
  sable: {
    cloth: '#324c52', secondary: '#485f62', pale: '#e4c990', trim: '#c09254',
    skin: '#ad785c', blush: '#9b674f', hair: '#676767', strand: '#b3a999',
    iris: '#414e46', scale: 1.065,
  },
};
export type GroveGuideId = keyof typeof GUIDE_PALETTES;

export function bloom(sculpt: GroveFigureSculpt, at: Point, size: number, pigment: string): void {
  for (let petal = 0; petal < 5; petal++) {
    const angle = petal * 2 * Math.PI / 5;
    const center: Point = [
      at[0] + Math.sin(angle) * size * 0.49,
      at[1] + Math.cos(angle) * size * 0.49,
      at[2],
    ];
    sculpt.oval(center, [size * 0.33, size * 0.56, size * 0.15], pigment, [0, 0, -angle]);
  }
  sculpt.oval([at[0], at[1], at[2] + size * 0.14], [size * 0.27, size * 0.25, size * 0.17], '#efbe71');
}

export function sculptFace(
  head: GroveFigureSculpt, features: GroveFigureSculpt,
  palette: Pick<typeof GUIDE_PALETTES.rowan, 'skin' | 'blush' | 'hair' | 'strand' | 'iris'>,
  elder = false, freckles = false, shape: FaceShape = elder ? faceShapes.sable : faceShapes.mira,
): FaceParts {
  const parts: FaceParts = { brows: [], eyes: [], iris: palette.iris, eyeSize: shape.eye, lip: 0, seam: 0 };
  sculptFaceSkin(head, palette.skin, shape);
  const lipDepth = elder ? 0.006 : 0;
  const upper: Point[][] = [], lower: Point[][] = [], seam: Point[][] = [];
  const rosyLip = new Color(palette.blush).lerp(new Color('#96423e'), 0.52).getStyle();
  for (let j = 0; j <= 14; j++) {
    const smile = shape.smile ?? (elder ? 0.45 : 0.80);
    const u = j / 7 - 1, x = u * (.038 + .007 * smile), falloff = 1 - u * u;
    const y = -.116 + u * u * (.0018 + (.0025 + u * .001) * smile);
    const z = .143 - (.009 + .002 * smile) * u * u + lipDepth;
    const top = (0.003 + 0.0046 * Math.exp(-((Math.abs(u) - 0.30) ** 2) / 0.065)) * falloff;
    upper.push([[x, y + top, z - 0.002], [x, y + top * 0.47, z + 0.001], [x, y, z]]);
    lower.push([[x, y - 0.0018 * falloff, z], [x, y - 0.0047 * falloff, z + 0.0017], [x, y - 0.0085 * falloff, z - 0.002]]);
    seam.push([[x, y + .0006, z + .001], [x, y - .0009 * falloff, z + .001], [x, y - .0038 * falloff, z + .001]]);
  }
  features.fabric(upper, rosyLip);
  parts.lip = features.vertexCount;
  features.fabric(lower, palette.blush);
  parts.seam = features.vertexCount;
  features.fabric(seam, '#532328');
  for (const side of [-1, 1]) {
    if (shape.sculptedEars) {
      sculptEar(head, side, palette.skin, palette.blush);
    } else {
      head.oval([side * 0.154, 0.159, 0], [0.026, 0.046, 0.023], palette.skin, [0, 0, -side * 0.15]);
      head.oval([side * 0.169, 0.159, 0.014], [0.009, 0.024, 0.011], palette.blush);
    }
    if (freckles) {
      for (let freckle = 0; freckle < 3; freckle++) {
        const cheekOffset = 0.081 + freckle * 0.009;
        const freckleCenter: Point = [
          side * cheekOffset,
          0.149 + 0.003 * Math.sin(freckle * 2),
          0.131 - freckle * 0.006,
        ];
        head.oval(freckleCenter, [0.0028, 0.0024, 0.002], palette.blush);
      }
    }
    const browStart = features.vertexCount;
    sculptBrow(features, side, 0.237 + shape.brow, elder ? palette.strand : palette.hair, elder, shape.browWeight);
    parts.brows.push([browStart, features.vertexCount]);
    parts.eyes.push(sculptEye(features, side, shape, palette.blush));
  }
  return parts;
}

export function sculptPortrait(id: GroveGuideId, head: GroveFigureSculpt, features: GroveFigureSculpt) {
  const palette = GUIDE_PALETTES[id];
  const elder = id === 'sable';
  const parts = sculptFace(head, features, palette, elder, id === 'juniper' || id === 'tavi' || id === 'ember',
    { ...faceShapes[id], sculptedEars: id !== 'lumen' });
  // Face and ears are the first surfaces in the combined portrait mesh.
  const skinVertices = head.vertexCount;
  head.hairCap(palette.hair, elder ? 1.04 : 1.45, id === 'rowan' ? 1.3 : -0.5, id === 'lumen' ? .9 : 1);
  // Tiny hammered studs at the base of the ear.
  if (id === 'juniper' || id === 'mira' || id === 'ember') {
    for (const side of [-1, 1]) {
      head.oval([side * 0.167, 0.132, 0.024], [0.009, 0.011, 0.008], '#d7a95e');
      head.oval([side * 0.168, 0.134, 0.03], [0.005, 0.006, 0.004], palette.pale);
    }
  }
  if (isPocketGuide(id)) {
    sculptPocketHead[id](head);
  } else if (id === 'juniper') {
    head.oval([0.004, 0.205, -0.135], [0.112, 0.084, 0.085], palette.hair);
    head.oval([0.012, 0.208, -0.177], [0.096, 0.074, 0.063], palette.strand);
    // Comb the coiled bun in from its edge, finishing in the same low knot.
    for (let lock = 0; lock < 6; lock++) {
      const twist = Array.from({length:6}, (_, j): Point => {
        const t = j/5, a = lock*Math.PI/3 + t*1.43;
        const radius = .985 - .9*t;
        return [.012 + .096*radius*Math.sin(a), .208 + .074*radius*Math.cos(a),
          -.178 - .063*Math.sqrt(1-radius*radius)];
      });
      sculptHairLock(head, twist, .025, lock%2 ? '#ae947c' : '#b59a81', '#dfc8ae');
    }
    for (let strand = 0; strand < 4; strand++) {
      const strandX = (strand - 1.5) * 0.03;
      head.stroke([
        [strandX - 0.065, 0.315, 0.115],
        [strandX - 0.045, 0.389, 0.06],
        [strandX + 0.02, 0.41, -0.027],
        [strandX + 0.055, 0.36, -0.104],
      ], 0.007, palette.strand);
    }
    head.oval([-0.132, 0.205, 0.072], [0.029, 0.089, 0.029], palette.hair, [0.3, 0.1, -0.23]);
    // The brim lifts on the flower side and dips behind her silver bun.
    const brim: Point[][] = [];
    for (const [radius, y] of [[0.158, 0.352], [0.208, 0.345], [0.272, 0.323], [0.318, 0.297]]) {
      const ring: Point[] = [];
      for (let i = 0; i <= 48; i++) {
        const a = i / 48 * Math.PI * 2;
        const wave = (Math.sin(a) * 0.039 + Math.cos(2 * a - 0.2) * 0.013) * (radius / 0.318) ** 2;
        ring.push([Math.sin(a) * radius, y + wave, Math.cos(a) * radius * 0.88 - 0.018]);
      }
      brim.push(ring);
    }
    head.fabric(brim, '#c99762');
    // A bound straw edge that follows the lifted side of the hat.
    head.fabric(brim[3].map(([x,y,z], i) => {
      const at = (t: number): Point => [x+(brim[2][i][0]-x)*t, y+(brim[2][i][1]-y)*t+.002, z+(brim[2][i][2]-z)*t];
      return [at(.21),at(i%2 ? .29 : .46)];
    }), '#f1c17e');
    head.stroke(brim[3], 0.0055, '#aa784b');
    head.shell([[0.325, 0.18, 0.177], [0.349, 0.178, 0.172], [0.404, 0.15, 0.153], [0.449, 0.103, 0.109],
    [0.458, 0.041, 0.064]], '#bf8d58', [0, 0, -0.015], 0.018, 32);
    head.shell([[0.332, 0.183, 0.18], [0.352, 0.181, 0.177], [0.361, 0.177, 0.175]], '#926444', [0, 0, -0.015]);
    for (let i = 0; i < 5; i++) {
      const a = 0.15 + i * 0.30;
      const point: Point = [Math.sin(a) * 0.192, 0.36 + Math.sin(a * 2) * 0.016, Math.cos(a) * 0.173 - 0.012];
      head.oval([point[0] + 0.010, point[1] + 0.018, point[2] - 0.013], [0.017, 0.044, 0.008],
        i % 2 ? '#6b8052' : '#82945c', [0.36, a, -0.58]);
      bloom(head, point, i === 2 ? 0.045 : 0.031, ['#f0d5a2', '#d88878', '#efe3c1'][i % 3]);
    }
  } else if (id === 'rowan') {
    // The piping follows the flat cap into a soft crown slouched over the left temple.
    const crown: Point[][] = [];
    for (const [y, w, d, shift] of [[0.296, 0.175, 0.172, 0], [0.316, 0.196, 0.185, -0.009],
    [0.354, 0.209, 0.185, -0.029], [0.417, 0.175, 0.158, -0.039], [0.447, 0.103, 0.093, -0.047],
    [0.456, 0, 0, -0.05]]) {
      crown.push(Array.from({ length: 33 }, (_, i): Point => {
        const a = i * Math.PI / 16;
        return [shift + Math.sin(a) * w, y + Math.sin(a) * w * 0.105, Math.cos(a) * d - 0.014];
      }));
    }
    head.fabric(crown, palette.secondary);
    for (const i of [3, 12, 21, 29]) head.stroke(crown.map(row => row[i]), 0.0025, '#85916b');
    head.shell([[0.286, 0.185, 0.181], [0.3, 0.187, 0.184], [0.316, 0.187, 0.184]], palette.cloth);
    head.shell([[.308,.189,.186],[.313,.189,.186]], '#c49a5f');
    head.oval([0, 0.284, 0.123], [0.157, 0.014, 0.097], palette.cloth, [-0.1, 0, 0]);
    head.stroke([
      [0.128, 0.297, 0.109],
      [0.159, 0.373, 0.075],
      [0.166, 0.408, 0.043],
    ], 0.0065, palette.trim);
    head.oval([0.157, 0.37, 0.068], [0.015, 0.043, 0.006], palette.pale, [0.42, 0, -0.23]);
    head.oval([.134,.311,.135], [.021,.022,.007], palette.trim, [0,.72,0]);
    head.oval([.138,.311,.139], [.013,.014,.006], '#51634a', [0,.72,0]);
    head.oval([-0.12, 0.177, 0.069], [0.026, 0.073, 0.018], palette.hair, [0.22, 0, -0.26]);
  } else if (id === 'mira') {
    head.oval([0.025, 0.198, -0.12], [0.149, 0.202, 0.088], palette.hair);
    for (let strand = 0; strand < 3; strand++) {
      const plait: Point[] = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20, coil = strand * Math.PI * 2 / 3 + t * Math.PI * 4;
        const taper = 1 - 0.38 * t;
        plait.push([0.128 + 0.026 * Math.sin(t * 2.5) + 0.021 * Math.cos(coil) * taper,
        0.178 - 0.285 * t, -0.038 + 0.164 * t + 0.016 * Math.sin(coil) * taper]);
      }
      head.stroke(plait, 0.021, strand === 1 ? palette.strand : palette.hair);
    }
    const tie: Point = [0.146, -0.095, 0.132];
    for (const side of [-1, 1]) {
      const corner: Point = [tie[0] + side * 0.052, -0.067, 0.142];
      head.fabric([[tie, [tie[0], tie[1] + 0.006, 0.144]], [[corner[0], corner[1] - 0.018, 0.148], corner],
      [[tie[0] + side * 0.019, tie[1] + 0.002, 0.139], tie]], '#a87d9e');
      head.fabric([[tie, [tie[0] + side * 0.008, tie[1], 0.141]], [[tie[0] + side * 0.029, -0.124, 0.146],
      [tie[0] + side * 0.043, -0.131, 0.157]], [[tie[0] + side * 0.022, -0.157, 0.159], [tie[0] + side * 0.035, -0.144, 0.163]]], '#bd96b2');
    }
    head.oval(tie, [0.014, 0.009, 0.016], '#c89fac');
    head.oval([.146,-.095,.148], [.01,.009,.006], '#ecc99b');
    head.stroke([
      [-0.135, 0.238, 0.101],
      [-0.158, 0.312, 0.085],
      [-0.097, 0.391, 0.065],
      [0, 0.424, 0.058],
      [0.099, 0.392, 0.074],
      [0.139, 0.313, 0.091],
    ], 0.011, '#a68ba8');
    head.oval([0.043, 0.321, 0.143], [0.104, 0.037, 0.023], palette.hair, [0, 0.29, -0.28]);
    head.stroke([
      [-0.033, 0.342, 0.145],
      [0.039, 0.332, 0.159],
      [0.103, 0.303, 0.133],
      [0.134, 0.281, 0.102],
    ], 0.0048, palette.strand);
    head.oval([-0.109, 0.292, 0.114], [0.044, 0.079, 0.017], palette.hair, [0, -0.62, -0.57]);
    head.stroke([
      [-0.097, 0.302, 0.133],
      [-0.121, 0.27, 0.115],
      [-0.141, 0.235, 0.081],
    ], 0.0045, palette.strand);
  } else {
    const beard: Point[][] = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      const row: Point[] = [];
      for (let i = 0; i <= 32; i++) {
        const a = (i / 32 - 0.5) * 3.85, front = Math.max(0, Math.cos(a));
        const root = 0.046 + (1 - front * front) * 0.139, chin = -0.012 + (1 - front) * 0.087;
        const w = 0.104 + 0.046 * t + 0.017 * Math.sin(Math.PI * t);
        const d = 0.111 + 0.012 * t + 0.021 * Math.sin(Math.PI * t);
        const ridge = 1 + 0.023 * Math.cos(a * 14 + t * 2);
        row.push([Math.sin(a) * w * ridge, chin + (root - chin) * t, 0.016 + Math.cos(a) * d * ridge]);
      }
      beard.push(row);
    }
    // Close the upper lip of the beard against the jaw when viewed in profile.
    beard.push(beard.at(-1)!.map(([x,y,z]) => [x*.86, y+.008, z*.78]));
    head.fabric(beard, '#64605b');
    for (const side of [-1, 1]) {
      sculptHairLock(head, [[side * 0.144, 0.185, 0.031], [side * 0.145, 0.147, 0.075], [side * 0.128, 0.109, 0.113], [side * 0.101, 0.085, 0.134]],
        0.022, palette.hair, palette.strand);
      sculptHairLock(head, [[side * 0.003, 0.108, 0.15], [side * 0.024, 0.109, 0.152],
        [side * 0.046, 0.105, 0.148], [side * 0.069, 0.087, 0.129]], 0.009, '#8e867e', '#bbb0a4');
    }
  }
  sculptGuideLocks(id, head, palette.hair, palette.strand);
  return { ...parts, skinVertices };
}
