import { Group, MeshStandardMaterial } from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { createGardenerHand, gardenerHandSkin } from './GardenerHands';
import { addFacialExpressions, expressionMaterial } from './FacialExpressions';
import { sculptFace } from './GroveGuidePortraits';
import { characterPaint } from './CharacterPaint';
import { createGardenerHair } from './GardenerHair';
import { sculptDetail } from '../render/SculptDetail';

const fieldCoat = '#275953';
const linen = '#e4ce9d';
const leather = '#835536';
const darkLeather = '#533e33';
const brass = '#dbb674';
const skin = '#dd9969';
const hair = '#493426';

function makeHead(pigment: MeshStandardMaterial) {
  const skull = new GroveFigureSculpt();
  const features = new GroveFigureSculpt();
  const faceParts = sculptFace(
    skull,
    features,
    { skin, blush: '#c47a52', hair, strand: '#775033', iris: '#488876' },
    false,
    true,
    { jaw: 1.01, cheeks: 1.05, nose: 1.04, eye: 1.32, brow: 0.014,
      noseProjection: 0.009, chinProjection: 0.012, browWeight: 1.42, smile: 1.18, sculptedEars: true },
  );
  const coiffure = createGardenerHair(characterPaint('hair'));
  const face = skull.finish('Gardener portrait', characterPaint('face'));
  face.scale.set(0.962, 0.94, 0.973);
  face.position.set(0, 0.037, 0.009);
  face.rotation.x = -0.114;
  face.add(coiffure.hair);
  const eyes = features.finish('Gardener eyes and mouth', expressionMaterial(faceParts.iris));
  eyes.position.y = 0.204;
  eyes.castShadow = false;
  face.add(eyes);
  const head = new Group();
  head.name = 'Head';
  const neck = new GroveFigureSculpt();
  neck.shell([[-0.089, 0.073, 0.067], [0.064, 0.065, 0.067]], skin);
  head.add(neck.finish('Gardener neck', pigment));
  head.add(face);

  return { head, expression: addFacialExpressions(eyes, faceParts), updateHair: coiffure.updateHair };
}

function makeChest(pigment: MeshStandardMaterial) {
  const jacket = new GroveFigureSculpt();
  jacket.shell(
    [
      [-0.15, 0.191, 0.124],
      [-0.13, 0.193, 0.125],
      [0.045, 0.163, 0.116],
      [0.22, 0.183, 0.13],
      [0.365, 0.211, 0.145],
      [0.448, 0.197, 0.127],
      [0.496, 0.104, 0.09],
    ],
    fieldCoat,
    [0, 0, 0],
    0.02,
  );
  // The divided canvas apron opens at the knees when walking.
  for (const side of [-1, 1]) {
    const tail: Point[][] = [];
    for (const [height, inner, outer, innerZ, outerZ, lift] of [
      [0.15, 0.018, 0.138, 0.138, 0.089, 0.0],
      [0.082, 0.017, 0.149, 0.138, 0.092, 0.0],
      [0.015, 0.014, 0.16, 0.139, 0.092, 0.003],
      [-0.081, 0.013, 0.169, 0.15, 0.095, 0.01],
      [-0.174, 0.017, 0.181, 0.154, 0.095, 0.021],
    ]) {
      const row: Point[] = [];
      const slack = (0.16 - height) * 0.052;
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const ripple = slack * Math.sin(Math.PI * u) * Math.sin(9 * u + 9 * height + 0.4 * side);
        row.push([side * (inner + (outer - inner) * u), height + lift * u * u + 0.3 * ripple,
        innerZ + (outerZ - innerZ) * u * u + ripple]);
      }
      tail.push(row);
    }
    jacket.fabric(tail, '#40796b');
    const hem = tail[tail.length - 1];
    jacket.stroke(hem.map(([x, y, z]) => [x, y + 0.007, z + 0.001]), 0.0025, '#c4a274');
    // A welted seed pocket follows each curved vest tail.
    jacket.fabric([
      [[side * 0.051, 0.065, 0.137], [side * 0.096, 0.070, 0.13], [side * 0.139, 0.083, 0.111]],
      [[side * 0.054, 0.046, 0.143], [side * 0.10, 0.052, 0.138], [side * 0.144, 0.064, 0.114]],
    ], '#64573c');
    jacket.stroke([[side * 0.054, 0.048, 0.145], [side * 0.10, 0.054, 0.139], [side * 0.144, 0.066, 0.115]], 0.0025, '#c5a574');
  }
  jacket.shell(
    [
      [0.099, 0.168, 0.128], [0.105, 0.178, 0.142],
      [0.151, 0.18, 0.147], [0.157, 0.17, 0.137],
    ],
    darkLeather,
  );
  jacket.stroke([[-0.026, 0.111, 0.145], [-0.027, 0.147, 0.149], [0.026, 0.148, 0.149], [0.026, 0.111, 0.145], [-0.026, 0.111, 0.145]], 0.0042, brass);
  // The shirt collar wraps the base of the neck. Its two front ends part below the chin.
  const shirtCollar: Point[][] = [[], [], [], []];
  for (let i = 0; i <= 48; i++) {
    const a = 0.12 + (Math.PI * 2 - 0.24) * i / 48;
    const x = Math.sin(a), z = Math.cos(a);
    const front = (z + 1) * 0.5, notch = Math.exp(-(((1 - z) / 0.036) ** 2));
    const rim = 0.561 - 0.013 * front - 0.024 * notch + 0.004 * x;
    shirtCollar[0].push([0.102 * x, 0.474 + 0.005 * z, 0.100 * z + 0.003]);
    shirtCollar[1].push([0.091 * x, rim - 0.01, 0.089 * z + 0.005]);
    shirtCollar[2].push([0.090 * x, rim, 0.088 * z + 0.006]);
    shirtCollar[3].push([0.085 * x, rim - 0.003, 0.082 * z + 0.006]);
  }
  jacket.fabric(shirtCollar.slice(0, 3), '#dac396');
  jacket.fabric(shirtCollar.slice(2), '#a98c5f');
  jacket.fabric([shirtCollar[3], shirtCollar[0]], '#ab8757');

  // The waistcoat parts over a cream linen shirt. Broad curved lapels cast a clean neckline shadow.
  const shirt: Point[][] = [];
  for (const [y, width, crown, edge] of [
    [0.145, 0.087, 0.145, 0.124], [0.169, 0.098, 0.15, 0.127],
    [0.227, 0.12, 0.155, 0.12], [0.34, 0.129, 0.158, 0.123],
    [0.413, 0.123, 0.146, 0.112], [0.477, 0.078, 0.108, 0.09],
  ]) {
    const row: Point[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 8 - 1;
      const pleat = 0.007 * (1 - u * u) * Math.cos(13 * u + 4 * y);
      row.push([u * width, y, crown + (edge - crown) * u * u + pleat]);
    }
    shirt.push(row);
  }
  jacket.fabric(shirt, linen);
  for (const side of [-1, 1]) {
    const edge = shirt.map(row => row[side < 0 ? 0 : 16]);
    jacket.fabric(edge.map(([x, y, z]) => [[x, y, z + 0.002], [x + side * 0.016, y - 0.008, z - 0.008]]), '#756648');
    jacket.stroke(edge, 0.0025, '#b49a68');
  }
  jacket.fabric([
    [[-0.011, 0.308, 0.164], [0.011, 0.308, 0.163]], [[-0.012, 0.233, 0.163], [0.008, 0.232, 0.162]],
    [[-0.014, 0.16, 0.153], [0.009, 0.16, 0.153]],
  ], '#cdb78d');
  jacket.oval([-0.001, 0.268, 0.164], [0.006, 0.007, 0.003], '#9a7950');
  jacket.stroke([[0.003, 0.323, 0.154], [-0.003, 0.388, 0.15], [0.007, 0.457, 0.109]], 0.0028, '#b9a17c');
  jacket.stroke([[-0.087, 0.459, 0.099], [-0.053, 0.43, 0.126], [0.002, 0.407, 0.142], [0.058, 0.435, 0.121], [0.083, 0.454, 0.101]], 0.005, '#c8b58a');
  // The front and rear halves of the cross-body sling disappear under the hood.
  for (const depth of [-1, 1]) {
    const points: Point[] = [
      [-0.151, 0.473, depth * 0.041], [-0.119, 0.418, depth * 0.127],
      [-0.061, 0.306, depth * 0.164], [0.0, 0.239, depth * 0.168], [0.055, 0.174, depth * 0.152],
      depth > 0 ? [0.145, 0.134, 0.122] : [0.10, 0.127, -0.135],
      depth > 0 ? [0.21, 0.129, 0.073] : [0.108, 0.118, -0.15],
      depth > 0 ? [0.261, 0.13, 0.018] : [0.113, 0.113, -0.166],
      depth > 0 ? [0.277, 0.129, -0.034] : [0.114, 0.113, -0.172],
    ];
    jacket.fabric(points.map(([x, y, z]) => [[x - 0.015, y - 0.009, z], [x + 0.015, y + 0.009, z]]), leather);
    jacket.stroke(points.map(([x, y, z]) => [x + 0.012, y + 0.009, z + depth * 0.002]), 0.002, '#aa805b');
  }
  return jacket.finish('Gardener field coat and sling', pigment);
}

function makeArm(side: number, pigment: MeshStandardMaterial) {
  const shoulder = new GroveFigureSculpt(),
    forearm = new GroveFigureSculpt();
  const cuff = side * 0.044;
  // The cloth bunches toward the back of the bending elbow. Rolled edges tilt across the sleeve.
  function sleeveSurface(profile: number[][], slope: number) {
    return profile.map(([y, rx, rz, slack]) => Array.from({ length: 29 }, (_, i): Point => {
      const a = Math.PI * 2 * i / 28;
      const pleat = slack * (Math.sin(5 * a + 11 * y) + 0.6 * Math.cos(3 * a - 9 * y));
      const hem = Math.sin(a + side * 0.5) + 0.4 * Math.cos(2 * a);
      return [Math.sin(a) * (rx + pleat), y + slope * hem, Math.cos(a) * (rz + pleat)];
    }));
  }
  shoulder.fabric(sleeveSurface([
    [-0.229, 0.057, 0.055, 0.002], [-0.206, 0.072, 0.067, 0.005], [-0.177, 0.077, 0.072, 0.006],
    [-0.155, 0.074, 0.071, 0.005], [-0.097, 0.078, 0.073, 0.006], [-0.044, 0.075, 0.071, 0.003],
    [0.001, 0.061, 0.061, 0.003], [0.026, 0.039, 0.042, 0.002], [0.03, 0.008, 0.008, 0],
  ], 0.005), linen);
  const turnback = sleeveSurface([
    [-0.097, 0.045, 0.047, 0], [-0.100, 0.056, 0.052, 0.0007], [-0.093, 0.064, 0.059, 0.001],
    [-0.077, 0.067, 0.061, 0.0013], [-0.066, 0.066, 0.061, 0.002], [-0.061, 0.061, 0.055, 0.002],
    [-0.054, 0.061, 0.055, 0.002], [-0.046, 0.069, 0.063, 0.003], [-0.020, 0.069, 0.064, 0.003],
    [0.024, 0.055, 0.054, 0.003],
  ], 0.006);
  forearm.fabric(turnback.slice(0, 2), '#947654');
  forearm.fabric(turnback.slice(1, 6), '#dcc499');
  forearm.fabric(turnback.slice(5, 7), '#b99d76');
  forearm.fabric(turnback.slice(6), linen);
  forearm.limb([side * 0.008, -0.087, 0], [side * 0.008, -0.185, 0.009], 0.042, 0.025, gardenerHandSkin);
  forearm.shell([[-0.182, 0.039, 0.038, 0.007], [-0.155, 0.041, 0.041, 0.005], [-0.12, 0.046, 0.044], [-0.113, 0.047, 0.045]], leather, [side * 0.008, 0, 0]);
  forearm.stroke([[-0.033, -0.137, 0.023], [0, -0.146, 0.05], [0.035, -0.156, 0.03]], 0.005, '#af7b4e');
  const arm = shoulder.finish('Gardener upper arm', pigment);
  arm.geometry.rotateZ(side * 0.18);
  const elbow = forearm.finish('Gardener rolled sleeve', pigment);
  arm.position.set(side * 0.175, 0.425, 0.001);
  elbow.position.set(cuff, -0.221, -0.009);
  const hand = createGardenerHand(side, pigment);
  elbow.add(hand);
  arm.add(elbow);
  return { arm, elbow, hand };
}

function makeLeg(side: number, pigment: MeshStandardMaterial) {
  const trousers = new GroveFigureSculpt(),
    lower = new GroveFigureSculpt(),
    shoe = new GroveFigureSculpt();
  trousers.shell(
    [
      [-0.372, 0.062, 0.059], [-0.358, 0.078, 0.069], [-0.341, 0.081, 0.07], [-0.332, 0.069, 0.062],
      [-0.316, 0.084, 0.081], [-0.288, 0.103, 0.093, -0.004], [-0.242, 0.107, 0.104, -0.001],
      [-0.16, 0.097, 0.101], [-0.088, 0.100, 0.103], [0.016, 0.090, 0.105],
    ],
    '#524b54',
    [side * 0.008, 0, 0],
    0.058,
  );
  // A pair of box pleats pulls the broad knee breeches into their narrow cuff.
  for (const sign of [-1, 1]) {
    trousers.fabric([
      [[sign * 0.009, -0.317, 0.081], [sign * 0.027, -0.306, 0.082]],
      [[sign * 0.038, -0.289, 0.094], [sign * 0.062, -0.276, 0.08]],
      [[sign * 0.053, -0.251, 0.095], [sign * 0.074, -0.211, 0.075]],
    ], sign === side ? '#716564' : '#473d43');
  }
  lower.shell(
    [
      [-0.202, 0.049, 0.051], [-0.146, 0.056, 0.058],
      [-0.104, 0.06, 0.062], [-0.061, 0.068, 0.071], [-0.017, 0.069, 0.066], [0.018, 0.06, 0.059],
    ],
    '#b59f75',
  );
  lower.shell(
    [
      [-0.338, 0.05, 0.059],
      [-0.232, 0.065, 0.067, -0.006],
      [-0.167, 0.068, 0.072],
    ],
    leather,
  );
  lower.shell(
    [
      [-0.183, 0.071, 0.073],
      [-0.159, 0.072, 0.075],
      [-0.147, 0.067, 0.069],
    ],
    '#b58760',
  );
  shoe.shell(
    [
      [-0.078, 0.064, 0.112, 0.034],
      [-0.063, 0.065, 0.115, 0.034],
      [-0.047, 0.065, 0.113, 0.034],
    ],
    darkLeather,
  );
  shoe.shell(
    [
      [-0.049, 0.063, 0.109, 0.035],
      [-0.027, 0.066, 0.108, 0.03],
      [0.002, 0.061, 0.093, 0.019],
      [0.04, 0.049, 0.061],
    ],
    leather,
  );
  // One winding linen tape overlaps itself around the whole calf. Its folded edge stays visible from behind.
  const wraps: Point[][] = [];
  for (let i = 0; i <= 75; i++) {
    const t = i / 75, a = side * (0.7 + 5.4 * Math.PI * t);
    const y = -0.139 + 0.135 * t;
    const radius = 0.064 + 0.009 * Math.sin(t * Math.PI * 0.78);
    wraps.push([
      [radius * Math.sin(a), y - 0.019, radius * Math.cos(a)],
      [(radius + 0.002) * Math.sin(a), y, (radius + 0.002) * Math.cos(a)],
      [(radius + 0.003) * Math.sin(a), y + 0.017, (radius + 0.003) * Math.cos(a)],
    ]);
  }
  lower.fabric(wraps, '#b7a27b');
  lower.stroke(wraps.filter((_, i) => i % 3 === 0).map(row => row[2]), 0.0025, '#877451');
  // The crossing leather gaiter straps and toe seam remain readable in profile.
  for (const [y, width] of [[-0.208, 0.061], [-0.273, 0.054]]) {
    lower.stroke([[-width, y + 0.018, 0.013], [-width * 0.45, y + 0.008, 0.059], [0.018, y - 0.012, 0.06], [width, y - 0.021, 0.02]], 0.006, '#a17b55');
  }
  shoe.stroke([[-0.056, -0.031, 0.069], [-0.033, -0.022, 0.082], [0, -0.018, 0.091], [0.037, -0.024, 0.079], [0.056, -0.033, 0.065]], 0.003, '#a8805e');
  // The boot tongue and crossed rawhide laces follow the raised instep.
  shoe.fabric([
    [[-0.023, 0.043, 0.053], [0, 0.046, 0.064], [0.023, 0.043, 0.053]],
    [[-0.029, 0.018, 0.079], [0, 0.021, 0.088], [0.029, 0.018, 0.079]],
    [[-0.033, -0.007, 0.104], [0, -0.007, 0.115], [0.033, -0.007, 0.104]],
  ], '#65412f');
  for (let i = 0; i < 2; i++) {
    const y = 0.031 - 0.018 * i, z = 0.071 + 0.019 * i;
    for (const sign of [-1, 1]) {
      shoe.oval([sign * 0.026, y, z], [0.006, 0.005, 0.004], '#bd995b');
      shoe.stroke([[sign * 0.026, y, z + 0.002], [0, y - 0.006, z + 0.012], [-sign * 0.027, y - 0.013, z + 0.013]], 0.003, '#9d7650');
    }
  }
  const thigh = trousers.finish('Gardener thigh', pigment);
  const knee = lower.finish('Gardener boot shaft', pigment);
  const ankle = shoe.finish('Gardener boot sole', pigment);
  thigh.position.set(side * 0.092, 0.77, 0);
  knee.position.set(0, -0.353, 0);
  ankle.position.set(0, -0.337, 0);
  thigh.add(knee);
  knee.add(ankle);
  return { thigh, knee, ankle };
}

export function createGardenerFigure() {
  const root = new Group();
  root.name = 'Travelling gardener';
  const pigment = characterPaint('figure');
  const chest = makeChest(pigment);
  chest.position.y = 0.79;
  const { head, expression, updateHair } = makeHead(pigment);
  head.position.set(0, 0.524, 0.004);
  chest.add(head);
  const limbs = [-1, 1].map((side) => {
    const { arm, elbow, hand } = makeArm(side, pigment);
    const { thigh, knee, ankle } = makeLeg(side, pigment);
    chest.add(arm);
    root.add(thigh);
    return { side, arm, elbow, hand, thigh, knee, ankle };
  });
  root.add(chest);
  // Keep the full silhouette in the follow camera and simplify the shadow pass.
  sculptDetail(root, 0.018);
  return { root, chest, head, expression, limbs, updateHair };
}
