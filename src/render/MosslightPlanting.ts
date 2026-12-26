import { gardenGeometry } from './BotanicalGeometry';
import { createPocketBeds, type PlantSpecies } from './PocketPlanting';
import { overlapsSpring } from './MosslightSprings';

const tau = Math.PI * 2;
type Surface = ReturnType<typeof gardenGeometry>;
type Point = [number, number, number];

function stalk(mesh: Surface, start: Point, end: Point, width: number, tipWidth: number, foot: string, tip: string) {
  const sides = 6;
  const bottom: number[] = [], top: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a = i * tau / sides;
    bottom.push(mesh.vertex(start[0] + width * Math.cos(a), start[1], start[2] + width * Math.sin(a), foot));
    top.push(mesh.vertex(end[0] + tipWidth * Math.cos(a), end[1], end[2] + tipWidth * Math.sin(a), tip));
  }
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    mesh.tri(bottom[i], top[i], bottom[j]);
    mesh.tri(bottom[j], top[i], top[j]);
  }
}

/** Bent, fluted stem and an undulating cap. Fine pleats fold back into the underside. */
export function makeMooncaps(lilac = false, solitary = false) {
  const mesh = gardenGeometry();
  const crowns: [number, number, number, number, number][] = [
    [0, 0, 0.39, 0.22, 0.78], [0.19, -0.09, 0.24, 0.125, 1.9], [-0.14, 0.12, 0.17, 0.098, 4.4],
  ];
  for (const [x, z, height, width, yaw] of solitary ? crowns.slice(0, 1) : crowns) {
    const lean = width * 0.36;
    if (solitary) {
      // A smooth bent stipe and a slightly flared foot for the large lanterns.
      let previous: number[] = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10, row: number[] = [];
        const ox = -lean * (1 - t) + .05 * Math.sin(t * Math.PI);
        const oz = lean * .48 * Math.sin(t * Math.PI);
        const radius = width * (.11 + .13 * (1 - t) ** 4 + .055 * t ** 8);
        for (let i = 0; i < 16; i++) {
          const a = i * tau / 16, r = radius * (i % 2 ? 1 : .93);
          const tint = k < 2 ? '#667661' : k < 7 ? i % 2 ? '#ad9b88' : '#c9b79c' : '#ece2c5';
          row.push(mesh.vertex(x + ox + r * Math.cos(a), -.012 + t * (height + .012), z + oz + r * Math.sin(a), tint));
        }
        for (let i = 0; previous.length && i < row.length; i++) {
          const j = (i + 1) % row.length;
          mesh.tri(previous[i], row[i], previous[j]);
          mesh.tri(previous[j], row[i], row[j]);
        }
        previous = row;
      }
    } else {
      stalk(mesh, [x - lean, .005, z], [x + lean * .28, height * .45, z + lean * .48],
        width * .19, width * .125, '#737256', '#c1ad83');
      stalk(mesh, [x + lean * .28, height * .45, z + lean * .48], [x, height, z],
        width * .125, width * .105, '#c1ad83', '#e2cfb7');
    }
    const capStart = mesh.vertexCount;
    const profile: [number, number, string][] = [
      [0.1, -0.23, '#878d9c'], [0.60, -0.30, lilac ? '#d4c3f2' : '#bbeed7'],
      [1.0, -0.18, lilac ? '#e9c7ee' : '#a4ffe2'], [0.93, -0.034, lilac ? '#b080cd' : '#60d9be'],
      [0.66, 0.23, lilac ? '#a979bc' : '#4caeaa'], [0.35, 0.43, lilac ? '#ce9ed1' : '#84cfc0'],
      [0.045, 0.51, lilac ? '#f4d4e4' : '#ddf7cb'],
    ];
    const sides = solitary ? 56 : 28;
    let previous: number[] = [];
    for (const [row, [r, h, color]] of profile.entries()) {
      const ring: number[] = [];
      for (let i = 0; i < sides; i++) {
        const a = i * tau / sides;
        const scallop = 0.055 * Math.sin(5 * a + yaw) + 0.035 * Math.sin(9 * a - yaw);
        const radius = width * r * (1 + scallop);
        const tilt = Math.cos(a - yaw) * r * 0.12;
        const gill = i % 2 === 0 && row < 3;
        ring.push(mesh.vertex(x + Math.cos(a) * radius, height + width * (h + tilt + scallop * r + (gill ? 0.04 : 0)),
          z + Math.sin(a) * radius, row === 1 && gill ? '#8895af' : color));
      }
      if (row) {
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides;
          mesh.tri(previous[i], ring[i], previous[j]);
          mesh.tri(previous[j], ring[i], ring[j]);
        }
      }
      previous = ring;
    }
    // Silvery striations grow outwards from the crown. Their height follows the cap surface.
    function skin(radius: number, angle: number, tint: string) {
      const scallop = 0.055 * Math.sin(5 * angle + yaw) + 0.035 * Math.sin(9 * angle - yaw);
      const level = radius < 0.35
        ? 0.51 - (radius - 0.045) * 0.08 / 0.305
        : radius < 0.66 ? 0.43 - (radius - 0.35) * 0.20 / 0.31
          : 0.23 - (radius - 0.66) * 0.264 / 0.27;
      const r = width * radius * (1 + scallop);
      return mesh.vertex(x + Math.cos(angle) * r, height + width * (level + scallop * radius + Math.cos(angle - yaw) * radius * 0.12 + 0.012),
        z + Math.sin(angle) * r, tint);
    }
    for (let i = 0; i < 17; i++) {
      const angle = i * tau / 17 + 0.1 * Math.sin(i * 3 + yaw);
      const r = 0.30 + 0.27 * (0.5 + 0.5 * Math.sin(i * 3.7));
      const pale = lilac ? '#f2d3e7' : '#d0edc9';
      const inner = skin(r, angle, pale), left = skin(r + 0.04, angle - 0.056, pale);
      const outer = skin(r + 0.15, angle + 0.037, pale), right = skin(r + 0.09, angle + 0.071, pale);
      mesh.tri(inner, right, outer); mesh.tri(inner, outer, left);
    }
    const top = mesh.vertex(x, height + width * 0.515, z, '#e4efd3');
    for (let i = 0; i < sides; i++) mesh.tri(previous[(i + 1) % sides], previous[i], top);
    mesh.foldFlower(capStart, x, height, z);
  }
  return mesh.finish();
}

export function makeWoodFern() {
  const mesh = gardenGeometry();
  for (let frond = 0; frond < 6; frond++) {
    const angle = frond * 2.4;
    const span = 0.39 + 0.10 * Math.sin(frond * 3.2);
    const height = 0.27 + 0.09 * Math.cos(frond * 1.3);
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const point = (t: number, cross: number, lift: number, color: string) =>
      mesh.vertex(dx * span * t - dz * cross, height * (2.3 * t - 1.55 * t * t) + lift + 0.02,
        dz * span * t + dx * cross, color);
    for (let k = 0; k < 9; k++) {
      const t = k / 9, next = (k + 1) / 9;
      const l = point(t, -0.008, 0, '#6f9f80'), r = point(t, 0.008, 0, '#8db283');
      const endL = point(next, -0.005, 0, '#98b787'), endR = point(next, 0.005, 0, '#9cbe86');
      mesh.tri(l, endL, r); mesh.tri(r, endL, endR);
      for (const side of [-1, 1]) {
        const width = (0.115 * Math.sin((t * 0.88 + 0.12) * Math.PI) + 0.022) * side;
        const heel = point(t - 0.02, 0, 0, '#316b5d');
        const ridge = point(t + 0.07, width * 0.48, 0.018, '#79ac7d');
        const edge = point(t + 0.005, width * 0.59, 0.005, '#52977e');
        const tip = point(t + 0.17, width, -0.012, '#92b98b');
        const tail = point(t + 0.12, width * 0.39, 0.003, '#508373');
        mesh.tri(heel, edge, ridge); mesh.tri(edge, tip, ridge);
        mesh.tri(tip, tail, ridge); mesh.tri(tail, heel, ridge);
      }
    }
  }
  return mesh.finish();
}

/** Nodding moth orchids. Fanned ivory sepals frame the magenta lip of each flower. */
function makeMothOrchid() {
  const mesh = gardenGeometry();
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a);
    const y = 0.02;
    const leaf = (r: number, cross: number, h: number, tint: string) =>
      mesh.vertex(dx * r - dz * cross, y + h, dz * r + dx * cross, tint);
    const foot = leaf(0, 0, 0, '#385a59');
    const left = leaf(0.11, -0.043, 0.05, '#557c70'), vein = leaf(0.11, 0, 0.08, '#8b9e86');
    const right = leaf(0.11, 0.043, 0.048, '#416c68'), end = leaf(0.21, 0, 0.035, '#6d9582');
    mesh.tri(foot, left, vein); mesh.tri(foot, vein, right);
    mesh.tri(left, end, vein); mesh.tri(vein, end, right);
  }
  stalk(mesh, [0, 0, 0], [0.02, 0.36, -0.03], 0.012, 0.008, '#51695d', '#84927b');
  stalk(mesh, [0.02, 0.36, -0.03], [0.13, 0.56, 0.015], 0.008, 0.004, '#84927b', '#a5a283');
  for (let i = 0; i < 4; i++) {
    const x = 0.017 + i * 0.035, y = 0.37 + i * 0.058, z = i % 2 ? 0.032 : -0.05;
    const angle = i % 2 ? 0.45 : 2.65;
    const scale = 1 - i * 0.13;
    const makePoint = (u: number, v: number, protrusion: number, tint: string) =>
      mesh.vertex(x + scale * (u * Math.cos(angle) + protrusion * Math.sin(angle)), y + v * scale,
        z + scale * (-u * Math.sin(angle) + protrusion * Math.cos(angle)), tint);
    const corolla = mesh.vertexCount;
    const center = makePoint(0, 0, 0.018, '#ffdd8a');
    for (let j = 0; j < 5; j++) {
      const a = j * tau / 5 + Math.PI / 2;
      const outline = (r: number, side: number, up: number, c: string) =>
        makePoint(Math.cos(a) * r - Math.sin(a) * side, Math.sin(a) * r + Math.cos(a) * side, up, c);
      const width = j === 0 ? 0.023 : 0.036;
      const left = outline(0.047, -width, 0.017, '#c5afd8');
      const tip = outline(0.084, 0, 0.032, '#fff0e0');
      const mid = outline(0.057, 0, 0.002, '#e9c7e9');
      const right = outline(0.049, width, 0.022, '#f5e0ee');
      mesh.tri(center, left, mid); mesh.tri(left, tip, mid); mesh.tri(mid, tip, right); mesh.tri(mid, right, center);
    }
    const lipL = makePoint(-0.024, -0.017, 0.041, '#bc619e'), lipR = makePoint(0.023, -0.015, 0.041, '#d583ba');
    const lip = makePoint(0.002, -0.055, 0.056, '#f8a2be');
    mesh.tri(center, lipL, lip); mesh.tri(center, lip, lipR);
    mesh.foldFlower(corolla, x, y, z);
  }
  return mesh.finish();
}

export function createMosslightBeds(nearPath: (x: number, z: number) => boolean, clock: { value: number }) {
  const floor: PlantSpecies['drifts'] = [
    [-6.5, 1.8, 2.4, 1.1, 0.4], [-6.1, 4.7, 2.1, 0.8, -0.75], [0.1, 5.2, 1.4, 0.75, 0.4],
    [3.6, 3.6, 2.8, 0.73, 0.42], [5.7, -4.1, 1.9, 1.1, 0.6], [-3.0, -2.3, 1.6, 0.7],
    [9.1, -7.7, 3.2, 1.2], [-9.6, -6.8, 3.0, 1.3, 0.5], [-12, 8.2, 3.1, 1.25, 0.4],
    [9.8, 8.9, 3.4, 1.3, 1.0], [-15.3, -4.0, 2.8, 0.8], [4.5, -11.9, 3.1, 1.25],
  ];
  const caps: PlantSpecies['drifts'] = [
    [-6.4, -0.9, 1.7, 0.65, 0.6], [-4.9, 3.3, 1.4, 0.62, -0.4], [1.1, 5.3, 0.77, 0.56],
    [6.1, -0.4, 1.5, 0.7, 1], [5.7, -4.8, 1.5, 0.8], [-8.4, -4.1, 2.3, 0.6], [11.8, 9.7, 2.1, 0.8],
    [-8.2, 9, 1.4, 0.85], [-15.7, -4.2, 2.5, 0.65],
  ];
  const orchids: PlantSpecies['drifts'] = [
    [-4.0, 3.9, 1.7, 0.67, -0.4], [1.1, 3.6, 1.4, 0.65], [5.8, 1.1, 1.3, 0.65],
    [3.7, -4.0, 1.9, 0.75, -0.3], [-8.1, -0.1, 1.8, 0.72], [8.0, 7.8, 2.2, 0.8],
    [-12.8, -4.6, 1.8, 0.62], [-5.9, 9.5, 1.9, 0.6],
  ];
  const reserves = [[-0.25, -8.2, 1.95], [0, 10.8, 1.7], [-2.2, 6.7, 1.15],
  [3.8, 0.6, 1.35], [-3.968, 0.496, 1.43], [4.464, -1.86, 1.4], [-18.4, -5.2, 1.1]];
  const exclude = (x: number, z: number) => overlapsSpring(x, z) ||
    reserves.some(([cx, cz, radius]) => Math.hypot(x - cx, z - cz) < radius);
  const jade = makeMooncaps(), lilac = makeMooncaps(true);
  jade.userData.reflectInPond = lilac.userData.reflectInPond = true;
  return createPocketBeds([
    { name: 'Painted wood ferns', geometry: makeWoodFern(), count: 225, drifts: floor, scale: [0.62, 1.58] },
    { name: 'Jade mooncaps', geometry: jade, count: 61, drifts: caps, scale: [0.62, 1.33] },
    { name: 'Amethyst mooncaps', geometry: lilac, count: 32, drifts: caps, scale: [0.57, 1.02] },
    { name: 'Moth orchids', geometry: makeMothOrchid(), count: 158, drifts: orchids, scale: [0.83, 1.27] },
  ], nearPath, clock, 8472, exclude);
}
