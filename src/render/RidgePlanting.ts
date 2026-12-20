import { gardenGeometry } from './BotanicalGeometry';
import { inRidgeBrook } from './RidgeBrook';
import { createPocketBeds, type PlantSpecies } from './PocketPlanting';
import { gardenRandom } from './ValleySky';

type Geometry = ReturnType<typeof gardenGeometry>;

function blade(
  g: Geometry,
  x: number,
  y: number,
  z: number,
  a: number,
  reach: number,
  rise: number,
  width: number,
  colors: [string, string, string],
) {
  const dx = Math.cos(a),
    dz = Math.sin(a);
  const base = g.vertex(x, y, z, colors[0]);
  const shoulder = (side: number) =>
    g.vertex(
      x + dx * reach * 0.52 - dz * width * side,
      y + rise * 0.57,
      z + dz * reach * 0.52 + dx * width * side,
      colors[1],
    );
  const l = shoulder(-1),
    r = shoulder(1);
  const vein = g.vertex(x + dx * reach * 0.6, y + rise * 0.75, z + dz * reach * 0.6, colors[2]);
  const tip = g.vertex(x + dx * reach, y + rise, z + dz * reach, colors[2]);
  g.tri(base, l, vein);
  g.tri(base, vein, r);
  g.tri(l, tip, vein);
  g.tri(vein, tip, r);
}

const sage: [string, string, string] = ['#476951', '#738b70', '#a5b694'];

function gentian() {
  const g = gardenGeometry();
  for (let shoot = 0; shoot < 3; shoot++) {
    const x = Math.cos(shoot * 2.4) * 0.065,
      z = Math.sin(shoot * 2.4) * 0.065,
      h = 0.18 + shoot * 0.05;
    for (let j = 0; j < 5; j++)
      blade(g, x, 0.006, z, shoot + j * 1.26, 0.12, 0.12 + (j % 2) * 0.08, 0.032, sage);
    const corolla = g.vertexCount;
    const calyx = g.vertex(x, h - 0.12, z, '#456c69');
    for (let j = 0; j < 5; j++) {
      const a = (j * Math.PI * 2) / 5 + shoot;
      const radial = (angle: number, rad: number, lift: number, hue: string) =>
        g.vertex(x + Math.cos(angle) * rad, h + lift, z + Math.sin(angle) * rad, hue);
      const l = radial(a - 0.63, 0.049, 0.01, '#666fc6'),
        r = radial(a + 0.63, 0.049, 0.01, '#5d67c5');
      const keel = radial(a, 0.07, 0.024, '#767de3'),
        tip = radial(a, 0.094, 0.065, '#a1aaff');
      const throat = radial(a, 0.012, -0.04, '#e1e8c2');
      g.tri(calyx, l, keel);
      g.tri(calyx, keel, r);
      g.tri(l, tip, keel);
      g.tri(keel, tip, r);
      g.tri(throat, r, tip);
      g.tri(throat, tip, l);
    }
    g.foldFlower(corolla, x, h - 0.04, z);
  }
  return g.finish();
}

function edelweiss() {
  const g = gardenGeometry();
  const felt: [string, string, string] = ['#b2b995', '#e9e7cf', '#fff8de'];
  for (let i = 0; i < 8; i++) blade(g, 0, 0, 0, i * 2.4, 0.13, 0.13 + (i % 3) * 0.025, 0.02, sage);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.4,
      x = Math.cos(a) * 0.065,
      z = Math.sin(a) * 0.065,
      h = 0.18 + k * 0.05;
    blade(g, 0, 0, 0, a, 0.065, h, 0.01, sage);
    const corolla = g.vertexCount;
    for (let j = 0; j < 9; j++)
      blade(g, x, h, z, a + j * 2.4, 0.085 - (j % 3) * 0.012, 0.019 + (j % 3) * 0.012, 0.019, felt);
    const tip = g.vertex(x, h + 0.029, z, '#e9c468');
    for (let j = 0; j < 6; j++) {
      const b = (j * Math.PI) / 3;
      g.tri(
        tip,
        g.vertex(x + Math.cos(b) * 0.024, h + 0.012, z + Math.sin(b) * 0.024, '#bf914e'),
        g.vertex(
          x + Math.cos(b + Math.PI / 3) * 0.024,
          h + 0.012,
          z + Math.sin(b + Math.PI / 3) * 0.024,
          '#d9aa55',
        ),
      );
    }
    g.foldFlower(corolla, x, h, z);
  }
  return g.finish();
}

function featherGrass() {
  const g = gardenGeometry(),
    random = gardenRandom(631);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      h = 0.23 + random() * 0.24,
      reach = 0.15 + random() * 0.16;
    blade(g, 0, 0, 0, a, reach, h, 0.013, sage);
    if (i % 2) continue;
    const x = Math.cos(a) * reach,
      z = Math.sin(a) * reach;
    for (let j = 0; j < 7; j++) {
      const t = j / 7;
      blade(g, x + 0.08 * t, h + t * 0.13, z, a + 0.6 * (j % 2 ? -1 : 1), 0.043, 0.09, 0.011, [
        '#9f9d73',
        '#d5c298',
        '#f5e6bb',
      ]);
    }
  }
  return g.finish();
}

export function createRidgeBeds(
  nearPath: (x: number, z: number) => boolean,
  clock: { value: number },
) {
  const blue: PlantSpecies['drifts'] = [
    [-4.9, 8.6, 2.4, 0.9, -0.3],
    [-7.7, 0.1, 2.2, 1, 0.8],
    [-3.0, 0.7, 2.1, 1.1, -0.5],
    [3.0, -3.1, 3.1, 1.25, -0.7],
    [5.7, 5.8, 3.1, 0.85, 0.4],
    [11.1, 1.1, 3.2, 1.4, 0.6],
  ];
  const cream: PlantSpecies['drifts'] = [
    [-0.5, 7.6, 2.0, 0.76, 0.1],
    [-5.0, -3.7, 2.4, 1.25],
    [3.6, 2.35, 1.9, 1.0, -0.6],
    [-8.5, 6.4, 2.25, 0.77, -0.8],
    [8.1, -5.7, 2.8, 0.85, 0.3],
  ];
  return createPocketBeds(
    [
      {
        name: 'Cobalt alpine gentians',
        geometry: gentian(),
        count: 650,
        drifts: blue,
        scale: [0.85, 1.35],
      },
      {
        name: 'Silver edelweiss',
        geometry: edelweiss(),
        count: 540,
        drifts: cream,
        scale: [0.9, 1.28],
      },
      {
        name: 'Wind-bent feather grass',
        geometry: featherGrass(),
        count: 590,
        drifts: [...blue, ...cream, [-10, -9, 5, 2, 0.2], [14, 10, 4, 1.8, -0.3]],
        scale: [0.84, 1.2],
      },
    ],
    nearPath,
    clock,
    83615,
    (x, z) =>
      inRidgeBrook(x, z) ||
      Math.hypot(x - 0.99, z + 2.98) < 2.3 ||
      Math.hypot(x - 7.19, z - 3.47) < 1.48 ||
      (Math.abs(x - 7.19) < 1.64 && Math.abs(z + 4.09) < 1.31) ||
      Math.hypot(x + 4, z + 1) < 1.0 ||
      (x > -6 && x < 0.5 && Math.abs(z - 5.2) < 1.12),
  );
}
