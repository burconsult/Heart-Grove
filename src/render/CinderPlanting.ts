import { shelterSite } from './regions/CinderFieldShelter';
import { gardenRandom } from './ValleySky';
import { gardenGeometry } from './BotanicalGeometry';
import { createPocketBeds, type PlantSpecies } from './PocketPlanting';

type GardenMesh = ReturnType<typeof gardenGeometry>;
type Point = [number, number, number];
type Drift = PlantSpecies['drifts'][number];
const tau = Math.PI * 2;

function stalk(mesh: GardenMesh, start: Point, end: Point, radius: number, dark: string, light: string) {
  const foot: number[] = [], tip: number[] = [];
  for (let i = 0; i < 3; i++) {
    const dx = Math.cos(i * tau / 3) * radius, dz = Math.sin(i * tau / 3) * radius;
    foot.push(mesh.vertex(start[0] + dx, start[1], start[2] + dz, dark));
    tip.push(mesh.vertex(end[0] + dx * 0.7, end[1], end[2] + dz * 0.7, light));
  }
  for (let i = 0; i < 3; i++) {
    const next = (i + 1) % 3;
    mesh.tri(foot[i], tip[i], tip[next]);
    mesh.tri(foot[i], tip[next], foot[next]);
  }
}

function curledLeaf(mesh: GardenMesh, x: number, y: number, angle: number, length: number, width: number) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const at = (along: number, across: number, up: number, color: string) =>
    mesh.vertex(x + along * dx - across * dz, y + up, along * dz + across * dx, color);
  const root = at(0, 0, 0, '#576849');
  const left = at(length * 0.54, -width, length * 0.49, '#718660');
  const mid = at(length * 0.55, 0, length * 0.66, '#a9a76c');
  const right = at(length * 0.55, width, length * 0.44, '#65886d');
  const end = at(length, 0, length * 0.42, '#8d9b69');
  mesh.tri(root, left, mid); mesh.tri(root, mid, right);
  mesh.tri(left, end, mid); mesh.tri(mid, end, right);
}

/** Thin pleated petals flare out of a nearly black centre; the smaller stem carries a nodding bud. */
export function createCinderPoppy() {
  const mesh = gardenGeometry();
  const x = 0.08, h = 0.45;
  stalk(mesh, [0, 0, 0], [x, h, 0], 0.009, '#567354', '#9f9a67');
  for (let i = 0; i < 6; i++) {
    const y = 0.025 + i * 0.039;
    curledLeaf(mesh, x * y / h, y, i * 2.41, 0.145 - i * 0.009, 0.021 - i * 0.0016);
  }
  stalk(mesh, [0.01, 0.11, 0], [-0.087, 0.34, 0], 0.006, '#67835b', '#95a274');
  stalk(mesh, [-0.087, 0.34, 0], [-0.135, 0.31, 0.016], 0.005, '#95a274', '#9b9a68');
  const cap = mesh.vertex(-0.135, 0.32, 0.016, '#8e9a66');
  const bottom = mesh.vertex(-0.15, 0.254, 0.025, '#b99b64');
  const bud: number[] = [];
  for (let i = 0; i < 6; i++) bud.push(mesh.vertex(-0.144 + Math.cos(i * tau / 6) * 0.021, 0.29, 0.022 + Math.sin(i * tau / 6) * 0.021, '#899a65'));
  for (let i = 0; i < 6; i++) {
    mesh.tri(cap, bud[i], bud[(i + 1) % 6]);
    mesh.tri(bottom, bud[(i + 1) % 6], bud[i]);
  }

  const corolla = mesh.vertexCount;
  const disc = mesh.vertex(x, h + 0.01, 0, '#a96730');
  for (let petal = 0; petal < 5; petal++) {
    const angle = petal * tau / 5, dx = Math.cos(angle), dz = Math.sin(angle);
    const at = (length: number, width: number, lift: number, color: string) =>
      mesh.vertex(x + dx * length - dz * width, h + lift + length * dz * 0.49, dz * length + dx * width, color);
    const baseL = at(0.030, -0.023, 0, '#442b3a');
    const baseR = at(0.030, 0.023, 0, '#512c35');
    mesh.tri(disc, baseR, baseL);
    const sections = 6;
    let previousMid = baseL, previousEdge = baseL;
    for (let j = 0; j <= sections; j++) {
      const side = j / sections * 2 - 1, curve = 1 - side * side;
      const outer = at(0.104 + 0.039 * curve, side * 0.108, 0.066 + 0.044 * curve + Math.cos(j * 2.8) * 0.008,
        j % 2 ? '#ff9059' : '#ffb275');
      const mid = at(0.082 + 0.012 * curve, side * 0.072, 0.022 + 0.02 * Math.cos(j * 2.8),
        j % 2 ? '#f66045' : '#ec503a');
      if (j > 0) {
        mesh.tri(baseL, previousMid, mid); mesh.tri(previousMid, previousEdge, outer); mesh.tri(previousMid, outer, mid);
      }
      previousMid = mid; previousEdge = outer;
    }
    mesh.tri(baseL, previousMid, baseR);
  }
  mesh.foldFlower(corolla, x, h, 0);
  return mesh.finish();
}

/** Each barley ear has two rows of grains; each grain tapers to a long pale awn. */
function wildBarley() {
  const mesh = gardenGeometry();
  for (let stalkIndex = 0; stalkIndex < 4; stalkIndex++) {
    const angle = stalkIndex * 1.71, dx = Math.cos(angle), dz = Math.sin(angle);
    const h = 0.38 + 0.045 * stalkIndex;
    const tip: Point = [0.075 + dx * 0.11, h, dz * 0.11];
    stalk(mesh, [dx * 0.02, 0, dz * 0.02], tip, 0.0075, '#76815b', '#ccaa6a');
    curledLeaf(mesh, tip[0] * 0.32, h * 0.32, angle + 0.8, 0.245, 0.012);
    for (let row = 0; row < 5; row++) {
      for (const side of [-1, 1]) {
        const y = h + 0.028 * row, cx = tip[0] + 0.012 * row, cz = tip[2];
        const root = mesh.vertex(cx, y, cz, '#b88d4c');
        const flank = mesh.vertex(cx + dx * side * 0.027, y + 0.027, cz + dz * side * 0.027, '#d7af65');
        const glint = mesh.vertex(cx + dx * side * 0.018 - dz * 0.009, y + 0.036, cz + dz * side * 0.018 + dx * 0.009, '#ffe3a2');
        const whisker = mesh.vertex(cx + 0.052 + dx * side * 0.061, y + 0.123, cz + dz * side * 0.061, '#fff0b1');
        mesh.tri(root, glint, flank); mesh.tri(flank, glint, whisker);
      }
    }
  }
  return mesh.finish();
}

function meadowFescue() {
  const mesh = gardenGeometry(), random = gardenRandom(75932);
  for (let i = 0; i < 12; i++) {
    const angle = random() * tau, dx = Math.cos(angle), dz = Math.sin(angle);
    const h = 0.14 + random() * 0.19, span = 0.055 + random() * 0.14, width = 0.008 + random() * 0.012;
    const blade = (along: number, cross: number, y: number, tint: string) =>
      mesh.vertex(dx * along - dz * cross + y * 0.29, y, dz * along + dx * cross, tint);
    const left = blade(0.023, -width, 0, '#687341'), right = blade(0.023, width, 0, '#67754f');
    const midL = blade(span * 0.49, -width * 0.66, h * 0.72, '#8d9a60'), midR = blade(span * 0.49, width * 0.66, h * 0.70, '#b2aa69');
    const top = blade(span, 0, h, i % 3 === 0 ? '#d2be7b' : '#a5aa67');
    mesh.tri(left, midL, right); mesh.tri(right, midL, midR); mesh.tri(midL, top, midR);
  }
  return mesh.finish();
}

function cornflower() {
  const mesh = gardenGeometry();
  const h = 0.36, x = 0.032;
  stalk(mesh, [0, 0, 0], [x, h, 0], 0.008, '#586e55', '#90a285');
  for (let leaf = 0; leaf < 4; leaf++) curledLeaf(mesh, 0.005 * leaf, leaf * 0.047, leaf * 2.38, 0.115, 0.019);
  const corolla = mesh.vertexCount;
  const center = mesh.vertex(x, h + 0.025, 0, '#654671');
  for (let i = 0; i < 9; i++) {
    const angle = i * tau / 9, dx = Math.cos(angle), dz = Math.sin(angle);
    const ray = (length: number, across: number, lift: number, tint: string) =>
      mesh.vertex(x + dx * length - dz * across, h + lift + dz * length * 0.31, dz * length + dx * across, tint);
    const root = ray(0.028, 0, 0, '#895e96');
    const lip = ray(0.087, 0, 0.045, '#9b8cd9');
    const l = ray(0.082, -0.03, 0.051, '#c4b6fb');
    const r = ray(0.086, 0.031, 0.045, '#918be5');
    mesh.tri(center, root, lip);
    mesh.tri(root, l, lip); mesh.tri(lip, r, root);
    for (let j = 0; j < 3; j++) {
      const tip = ray(0.110 - Math.abs(j - 1) * 0.008, (j - 1) * 0.034, 0.064 - j * 0.005, '#d0c4ff');
      mesh.tri(l, tip, lip); mesh.tri(lip, tip, r);
    }
  }
  mesh.foldFlower(corolla, x, h, 0);
  return mesh.finish();
}

const poppyDrifts: Drift[] = [
  [-5.1, 7.75, 3.2, 1.2, 0.18], [1.0, 9.75, 3.75, 1.36, -0.2], [2.0, 3.7, 2.0, 0.98, -0.66],
  [8.5, 4.0, 3.6, 1.15, -0.62], [11.4, 0.4, 4.7, 1.4, 0.22], [10.8, -5.3, 4.3, 1.55, 0.31],
  [3.9, -8.8, 3.7, 1.37, -0.13], [-2.2, -7.9, 3.2, 1.5, 0.29], [-8.5, -4.1, 2.6, 1.0, -0.42],
  [-8.4, 2.7, 2.1, 1.15, -0.17], [11.5, 11.7, 4.8, 1.7, 0.35], [-8.5, 12.1, 4.1, 1.4, 0.3],
];

const grainDrifts: Drift[] = [
  [-5.7, 9.9, 3.7, 1.42, 0.24], [3.5, 9.4, 4.6, 1.4, -0.24], [9.2, 6.0, 3.5, 1.3, -0.18],
  [12.8, 3.9, 4.9, 1.8, -0.25], [12.4, -3.1, 4.8, 1.75, 0.47], [13.1, -8.5, 5.5, 2.3, 0.22],
  [4.3, -9.3, 4.1, 1.4, 0.32], [-3.0, -9.9, 4.0, 1.5, 0.32], [-9.4, -3.7, 3.9, 1.35, -0.58],
  [-10.1, 1.9, 3.7, 1.16, -0.21], [-10.4, 7.6, 3.2, 1.19, -0.46], [8.6, 12.8, 5.8, 1.67, 0.2],
];

const blueDrifts: Drift[] = [
  [-0.6, 8.2, 1.7, 0.85, 0.72], [3.3, 3.2, 1.8, 0.85, 0.33], [-6.0, -3.8, 1.8, 1.0, -0.68],
  [1.5, -6.4, 2.3, 0.96, 0.21], [7.4, -5.75, 2.8, 0.88, -0.36], [10.75, 2.6, 2.45, 0.88, -0.34],
];

export function createCinderBeds(nearPath: (x: number, z: number) => boolean, clock: { value: number }) {
  // Leave the scent-trail destination, arrival, shelter and task footprints clear.
  const clearings = [
    [-2.2, 6.7, 1.1], [0, 10.8, 1.35], [-2.73, -2.23, 1.7], [2.73, -4.46, 1.95],
    [-5.7, 1.36, 1.8], [4.22, 5.08, 1.32], [2.56, 3.75, 1.32], [5.8, 5.6, 1.22],
  ];
  return createPocketBeds([
    { name: 'Ember poppies', geometry: createCinderPoppy(), count: 680, drifts: poppyDrifts, scale: [0.82, 1.30] },
    { name: 'Wild barley', geometry: wildBarley(), count: 830, drifts: grainDrifts, scale: [0.73, 1.35] },
    {
      name: 'Dry meadow fescue', geometry: meadowFescue(), count: 1700,
      drifts: [...grainDrifts, ...poppyDrifts].map(([x, z, l, w, a]) => [x, z, l * 1.19, w * 1.37, a]), scale: [0.77, 1.28]
    },
    { name: 'Meadow cornflowers', geometry: cornflower(), count: 280, drifts: blueDrifts, scale: [0.80, 1.25] },
  ], nearPath, clock, 75121, (x, z) =>
    (Math.abs(x - shelterSite.x) < 1.96 && Math.abs(z - shelterSite.z) < 1.42) ||
    (x > shelterSite.x - 4.95 && x < shelterSite.x + 5.3 && Math.abs(z - shelterSite.z + 1.1) < 0.45) ||
    clearings.some(([cx, cz, radius]) => Math.hypot(x - cx, z - cz) < radius));
}
