import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { sewApronStraps } from './GuideTailoring';
import { sewMotif } from './WardrobeMotifs';
import { POCKET_PALETTES, type PocketGuideId } from './PocketGuideHeadwear';

function ferrinApron(body: GroveFigureSculpt) {
  const { cloth, pale, trim } = POCKET_PALETTES.ferrin;
  body.shell([[0.689, 0.149, 0.088], [0.73, 0.176, 0.121], [0.778, 0.182, 0.134], [0.827, 0.177, 0.134],
    [0.925, 0.155, 0.121]], cloth, [0, 0, 0], 0.015);
  // One broad leather cinch meets the two suspenders all the way around.
  body.shell([[.894,.168,.15], [.905,.17,.151], [.941,.167,.15], [.947,.161,.146]], '#724d3a');
  body.shell([[.902,.17,.152],[.91,.171,.152]], '#ba8051');
  body.oval([0,.923,.153], [.03,.024,.007], trim);
  body.oval([0,.923,.159], [.019,.015,.004], '#68493a');
  body.panel([[0.815, 0.135, 0.144, 0.087], [0.928, 0.116, 0.141, 0.094],
  [1.045, 0.109, 0.141, 0.100], [1.17, 0.105, 0.152, 0.107]], cloth);
  sewMotif(body, 'lotus', (u, v) => {
    const x = (u - 0.5) * 0.107;
    return [x, 1.044 + v * 0.092, 0.157 + v * 0.0008 - 0.007 * (x / 0.054) ** 2];
  }, { stem: '#d8b870', leaf: '#b5c4a0', bloom: '#e5bba5' });
  // A folded dip net hangs from the back strap, clear of the staff and listening hand.
  body.limb([-0.121, 0.78, -0.126], [-0.214, 1.307, -0.177], 0.012, 0.011, '#916c45');
  const net = (u: number, v: number, depth = 0): Point =>
    [-0.238 + u * 0.112 - v * 0.021, 1.374 + v * 0.153, -0.173 - depth * 0.055];
  const hoop = Array.from({ length: 25 }, (_, i) => net(Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)));
  body.stroke(hoop, 0.008, '#ad8558');
  for (const axis of [0, 1]) {
    for (const offset of [-0.72, -0.36, 0, 0.36, 0.72]) {
      const half = Math.sqrt(1 - offset * offset);
      const points = [-1, -0.5, 0, 0.5, 1].map(t => axis === 0
        ? net(t * half, offset, 1 - t * t * half * half - offset * offset)
        : net(offset, t * half, 1 - t * t * half * half - offset * offset));
      body.stroke(points, 0.0027, '#d4bd8d');
    }
  }
  sewApronStraps(body, cloth);
  for (const side of [-1, 1]) body.oval([side * 0.098, 1.158, 0.142], [0.009, 0.011, 0.005], trim);
  body.panel([[1.035, 0.046, 0.149, 0.139, 0.018], [1.069, 0.059, 0.154, 0.143], [1.117, 0.058, 0.154, 0.145]], '#608783');
  body.stroke([[-.055,1.116,.15],[0,1.115,.157],[.055,1.116,.15]], .003, pale);
  for (const side of [-1,1]) {
    body.stroke([[side*.127,.83,.096],[side*.112,.916,.105],[side*.107,1.056,.107],
      [side*.1,1.166,.117]],.0038, '#85b1a9');
  }
  body.shell([[1.25, 0.123, 0.102], [1.284, 0.109, 0.093], [1.31, 0.083, 0.078]], '#ddc192');
}

function emberShawl(body: GroveFigureSculpt) {
  const red = POCKET_PALETTES.ember.secondary;
  const rows: Point[][] = [];
  for (let j = 0; j < 5; j++) {
    const t = j / 4, row: Point[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = i / 40 * 2 * Math.PI, x = Math.sin(a), z = Math.cos(a);
      const drop = 0.29 + Math.pow(Math.max(0, Math.cos(a - 0.3)), 5) * 0.19 - x * 0.045;
      const w = t < 0.5 ? 0.083 + t * 0.309 : 0.237 - (t - 0.5) * 0.023;
      const d = t < 0.5 ? 0.082 + t * 0.18 : 0.172 - (t - 0.5) * 0.019;
      const fold = 1 + Math.cos(a * 11 + t * 2) * t * 0.027;
      row.push([x * w * fold, 1.337 - t * drop, z * d * fold]);
    }
    rows.push(row);
  }
  body.fabric(rows, red);
  // Bright threads radiate out from the pin like the meadow's sunset.
  // Sew into the same folds as the fabric so the pattern follows its drape.
  const stitch = (i: number, t: number): Point => {
    const from = rows[1][i], to = rows[2][i];
    return [(from[0] + t*(to[0] - from[0])) * 1.026, from[1] + t*(to[1] - from[1]),
      (from[2] + t*(to[2] - from[2])) * 1.046];
  };
  const sun = Array.from({length:13}, (_, j) => {
    const i = (j+34)%40;
    const drop = Math.cos((j-6)*.23);
    const t = .46 + .34*drop + (i%2 ? -.07 : .12);
    return [stitch(i,t-.13),stitch(i,t)];
  });
  body.fabric(sun, '#e99d53');
  for (const i of [36,38,0,2,4]) {
    body.fabric([[stitch((i+39)%40,.26),stitch(i,.15),stitch(i+1,.26)],
      [stitch(i,.43),stitch(i,.55),stitch(i,.43)]], i===0 ? '#ffe3a4' : '#cb6633');
  }
  body.shell([[1.318, 0.091, 0.082], [1.339, 0.086, 0.081], [1.35, 0.078, 0.076]], '#914733');
  for (let i = 2; i < rows[4].length; i += 6) {
    const [x, y, z] = rows[4][i];
    body.stroke([[x, y, z], [x * 1.025, y - 0.016, z * 1.03]], 0.0037, '#bc8952');
    bell(body, [x * 1.025, y - 0.017, z * 1.03], 0.015);
  }
  for (let i = 1; i < rows[3].length - 1; i += 2) {
    const braid = [rows[3][i - 1], rows[3][i], rows[3][i + 1]].map(([x, y, z], j): Point => [
      x * 1.013, y + (j === 1 ? -0.02 : 0.004), z * 1.027,
    ]);
    body.stroke(braid, 0.0036, '#d58254');
  }
  for (const lift of [0.017, 0.047]) {
    const trim = rows[4].map(([x, y, z]): Point => [x * 1.01, y + lift, z * 1.018]);
    body.stroke(trim, 0.004, '#e7a164');
  }
  for (let i = 0; i < rows[4].length - 1; i += 2) {
    const [x, y, z] = rows[4][i];
    body.stroke([[x, y + 0.01, z], [x * 1.014, y - 0.008, z * 1.014], [x * 1.04, y - 0.032 - (i % 3) * 0.003, z * 1.04]], 0.004, '#cc8758');
  }
  // The meadow chimes repeat on Ember’s ribbon sash.
  for (let i = 0; i < 3; i++) {
    const x = 0.072 + i * 0.03, tip = 0.62 + (i % 2) * 0.054;
    body.fabric([[[x - 0.009, 0.925, 0.144], [x + 0.009, 0.925, 0.144]],
    [[x + 0.006, 0.762, 0.162], [x + 0.027, 0.762, 0.16]], [[x - 0.014, tip, 0.173], [x + 0.009, tip + 0.013, 0.173]]],
      ['#d79354', '#869a8d', '#c66e4c'][i]);
    bell(body, [x - 0.001, tip, 0.175], 0.019);
  }
}

function lumenMantle(body: GroveFigureSculpt) {
  const { cloth, trim } = POCKET_PALETTES.lumen;
  body.shell([[1.238, 0.125, 0.11], [1.283, 0.113, 0.095], [1.321, 0.081, 0.078]], cloth);
  for (const side of [-1, 1]) {
    body.stroke([[side * 0.083, 1.214, 0.143], [side * 0.05, 1.182, 0.164], [0, 1.155, 0.177]], 0.005, trim);
  }
  body.oval([0, 1.15, 0.18], [0.022, 0.031, 0.009], '#a3c6ac');
}

function taviHarness(body: GroveFigureSculpt) {
  const strap = '#70513d', buckle = '#c59b5c';
  // The folded spars fasten into a common canvas pack behind the harness.
  body.fabric([[[-.047,.812,-.158],[0,.812,-.17],[.047,.812,-.158]],
    [[-.086,.986,-.196],[0,.986,-.216],[.086,.986,-.196]],
    [[-.089,1.177,-.19],[0,1.177,-.208],[.089,1.177,-.19]]], strap);
  body.oval([0,1.13,-.206],[.076,.051,.026], strap);
  body.oval([0,1.13,-.229],[.024,.024,.008], buckle);
  for (const side of [-1, 1]) {
    const path = [[.054,1.13,-.204],[.109,1.24,-.119],[.112,1.286,-.012],[.119,1.252,.088],
      [.115,1.229,.134],[.081,1.13,.157],[.035,1.066,.171],[-.032,.995,.169],[-.104,.927,.124]];
    const tape = (x: number, y: number, z: number, w: number, lift = 0): Point =>
      [side*(x+w*.018), y, z + lift - w*x*.093 + (side > 0 && y<1.1 ? .006 : 0)];
    body.fabric(path.map(([x,y,z]) => [tape(x,y,z,-1), tape(x,y,z,1)]), strap);
    body.fabric(path.slice(3).map(([x,y,z]) => [tape(x,y,z,.72,.002),tape(x,y,z,.88,.002)]), '#bc8351');
    body.oval([side * .078, 1.12, .162], [.026, .021, .007], buckle, [0, side*.36, side*.59]);
    body.oval([side * .078, 1.12, .168], [.016, .012, .004], strap, [0, side*.36, side*.59]);
    const bottom: Point = [side * 0.066, 0.702, -0.154], wing: Point = [side * 0.352, 1.44, -0.213];
    body.fabric([[bottom, [side * 0.077, 0.71, -0.169]], [[side * 0.144, 0.99, -0.183], [side * 0.022, 0.973, -0.209]],
    [wing, [side * 0.065, 1.159, -0.205]]], '#d6c098');
    body.fabric([[[side * 0.047, 0.77, -0.221], [side * 0.065, 0.773, -0.224]],
    [[side * 0.152, 1.142, -0.218], [side * 0.107, 1.013, -0.226]],
    [wing, [side * 0.19, 1.255, -0.229]]], '#5e8eaa');
    body.limb(bottom, wing, 0.011, 0.008, '#b68b61');
    body.stroke([[side * 0.04, 1.13, -0.204], [side * 0.174, 1.285, -0.227], wing], 0.005, '#eef0c8');
    body.fabric([[wing, [side * 0.317, 1.417, -0.204]],
      [[side * 0.341, 1.361, -0.201], [side * 0.303, 1.397, -0.199]],
      [[side * 0.368, 1.324, -0.184], [side * 0.331, 1.346, -0.182]]], '#699aaf');
  }
  body.shell([[1.248, 0.144, 0.111], [1.28, 0.127, 0.097], [1.312, 0.098, 0.087]], '#6d9cab');
  body.fabric([[[.009,1.239,.158],[.043,1.24,.154]], [[.016,1.187,.167],[.057,1.19,.163]],
    [[.022,1.134,.17],[.047,1.154,.172]]], '#84b3c1');
  body.oval([-0.13, 0.864, 0.082], [0.074, 0.086, 0.045], strap);
  for (let i = 0; i < 3; i++) body.limb([-0.157 + i * 0.021, 0.887, 0.124], [-0.173 + i * 0.028, 0.962 + i * 0.008, 0.125], 0.006, 0.009, buckle);
}

function bell(sculpt: GroveFigureSculpt, at: Point, radius: number) {
  const r = radius;
  sculpt.shell([[-r * 1.75, r * 1.03, r * 1.03], [-r * 1.62, r * 1.10, r * 1.10], [-r * 1.38, r * 0.78, r * 0.78],
  [-r * 0.51, r * 0.63, r * 0.63], [-r * 0.25, r * 0.36, r * 0.36], [-r * 0.18, r * 0.12, r * 0.12]], '#c89a51', at);
  sculpt.oval([at[0], at[1] - r * 1.83, at[2]], [r * 0.22, r * 0.31, r * 0.22], '#997547');
}

export const sculptPocketClothes = { ferrin: ferrinApron, ember: emberShawl, lumen: lumenMantle, tavi: taviHarness };

export function sculptPocketEquipment(id: PocketGuideId, arm: GroveFigureSculpt) {
  const x = -0.077, z = 0.125;
  if (id === 'ferrin') {
    arm.stroke([[x + 0.03, -1.215, z], [x + 0.01, -0.82, z], [x, -0.39, z], [x - 0.023, 0.144, z], [x - 0.047, 0.365, z]], 0.014, '#976e46');
    const iris = '#aaa0c5';
    arm.oval([x - 0.05, 0.239, z], [0.018, 0.115, 0.012], '#648363', [0.03, 0, 0.32]);
    arm.oval([x - 0.024, 0.269, z], [0.016, 0.077, 0.009], '#8d9c71', [0.14, 0, -0.33]);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      arm.oval([x - 0.047 + dx * 0.025, 0.371, z + dz * 0.027], [0.026, 0.039, 0.018], iris, [dz * 0.76, a, -dx * 0.76]);
      arm.oval([x - 0.047 + dx * 0.014, 0.401, z + dz * 0.012], [0.017, 0.041, 0.014], '#9188b5', [dz * 0.18, a, -dx * 0.18]);
    }
  } else if (id === 'ember') {
    arm.stroke([[x - 0.026, -0.516, z], [x - 0.038, -0.447, z], [x, -0.381, z], [x + 0.035, -0.446, z], [x + 0.019, -0.514, z]], 0.008, '#845a3b');
    bell(arm, [x, -0.494, z], 0.064);
  } else if (id === 'lumen') {
    const brass = '#98875a', moss = '#526454';
    arm.stroke([[x - 0.087, -0.564, z], [x - 0.073, -0.474, z], [x, -0.398, z], [x + 0.064, -0.473, z], [x + 0.086, -0.564, z]], 0.009, brass);
    arm.shell([[-0.822, 0.058, 0.057], [-0.797, 0.09, 0.087], [-0.777, 0.088, 0.085]], moss, [x, 0, z]);
    arm.shell([[-0.578, 0.088, 0.086], [-0.564, 0.096, 0.091], [-0.543, 0.074, 0.073], [-0.526, 0.032, 0.03]], brass, [x, 0, z], 0.015);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
      arm.stroke([[x + dx * 0.077, -0.788, z + dz * 0.074], [x + dx * 0.096, -0.69, z + dz * 0.092], [x + dx * 0.078, -0.565, z + dz * 0.074]], 0.0055, brass);
    }
    for (const [dx, dy, dz] of sporeCaps) {
      arm.limb([x + dx * 0.6, -0.786, z + dz * 0.6], [x + dx, dy, z + dz], 0.008, 0.006, '#cfcd9c');
    }
  }
}

const sporeCaps = [[-0.032, -0.658, -0.008, 0.038], [0.021, -0.709, 0.019, 0.035], [0.028, -0.671, -0.036, 0.03]];

export function sculptSporeLanternCaps() {
  const fungi = new GroveFigureSculpt();
  for (const [dx, dy, dz, radius] of sporeCaps) {
    fungi.shell([[0, radius, radius], [radius * 0.45, radius * 0.93, radius * 0.93],
    [radius * 0.73, radius * 0.47, radius * 0.47], [radius * 0.8, radius * 0.12, radius * 0.12]],
      '#c8ebce', [dx - 0.077, dy, dz + 0.125]);
  }
  return fungi;
}
