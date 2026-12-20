import { GROVE_ARRIVAL } from '../content/layout/worldLayout';
import { BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial, Object3D } from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { gardenRandom } from './ValleySky';

type Geometry = ReturnType<typeof gardenGeometry>;
type Species = 'daisy' | 'poppy' | 'lupine';
type Point = [number, number, number];

function stem(geo: Geometry, from: Point, to: Point, radius: number) {
  const lo: number[] = [], hi: number[] = [];
  for (let i = 0; i < 4; i++) {
    const x = Math.cos(i * Math.PI / 2) * radius, z = Math.sin(i * Math.PI / 2) * radius;
    lo.push(geo.vertex(from[0] + x, from[1], from[2] + z, '#365740'));
    hi.push(geo.vertex(to[0] + x * 0.7, to[1], to[2] + z * 0.7, '#718965'));
  }
  lo.forEach((p, i) => {
    const next = (i + 1) % lo.length;
    geo.tri(p, hi[i], lo[next]);
    geo.tri(hi[i], hi[next], lo[next]);
  });
}

/** One folded leaf with a lighter midrib and a cool shadow on its underside. */
function lance(geo: Geometry, base: Point, angle: number, span: number, rise: number, width: number) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const at = (length: number, cross: number, y: number, tint: string) =>
    geo.vertex(base[0] + length * dx - cross * dz, base[1] + y, base[2] + length * dz + cross * dx, tint);
  const root = at(0, 0, 0, '#385b49'), tip = at(span, 0, rise * 0.8, '#8eac73');
  const left = at(span * 0.50, -width, rise * 0.55, '#477963');
  const vein = at(span * 0.56, 0, rise * 0.82, '#7c9f68');
  const right = at(span * 0.54, width, rise * 0.47, '#628d64');
  geo.tri(root, left, vein); geo.tri(vein, left, tip);
  geo.tri(root, vein, right); geo.tri(right, vein, tip);
}

export function groveFlowerGeometry(species: Species, closePetals = false) {
  const geo = gardenGeometry();
  const spike = species === 'lupine', poppy = species === 'poppy';
  const h = spike ? 0.72 : poppy ? 0.49 : 0.32;
  const head: Point = [0.065, h, 0.025];
  stem(geo, [0, 0, 0], head, spike ? 0.012 : 0.009);
  for (let i = 0; i < (spike ? 3 : 4); i++) {
    const t = 0.10 + i * (spike ? 0.13 : 0.15);
    const base: Point = [head[0] * t, h * t, head[2] * t];
    const a = i * 2.44;
    if (spike) {
      const join: Point = [base[0] + Math.cos(a) * 0.075, base[1] + 0.06, base[2] + Math.sin(a) * 0.075];
      stem(geo, base, join, 0.006);
      for (let j = 0; j < 5; j++) lance(geo, join, a + (j - 2) * 0.57, 0.12, 0.05, 0.019);
    } else {
      lance(geo, base, a, (poppy ? 0.19 : 0.135) - t * 0.10, 0.10, 0.025 - t * 0.015);
    }
  }
  if (!spike) {
    for (let i = 0; i < 4; i++) {
      lance(geo, [0, 0.022, 0], i * 1.57 + 0.42, poppy ? 0.19 : 0.14, 0.10 + 0.025 * Math.sin(i * 2), poppy ? 0.039 : 0.028);
    }
  }
  if (spike) {
    // Each pea-flower has an upright banner and a paler, forward-curled keel.
    for (let i = 0; i < 29; i++) {
      const t = i / 28, y = 0.37 + t * 0.36;
      const a = i * 2.39996, dx = Math.cos(a), dz = Math.sin(a);
      const w = 0.043 * (1 - 0.61 * t), r = 0.078 * (1 - 0.58 * t);
      const at = (rad: number, side: number, lift: number, tint: string) =>
        geo.vertex(head[0] * y / h + dx * rad - dz * side, y + lift, head[2] * y / h + dz * rad + dx * side, tint);
      const root = at(0, 0, 0, '#55578b');
      const l = at(r * 0.64, -w, 0.005, '#8c82b9'), b = at(r, 0, 0.020, '#d1b8e5');
      const rr = at(r * 0.64, w, 0.006, '#8476b5');
      const throat = at(r * 0.54, 0, 0.026, '#f0d9de'), top = at(r * 0.53, 0, w * 1.49, '#c5b1e7');
      geo.tri(root, l, b); geo.tri(root, b, rr); geo.tri(l, throat, b); geo.tri(b, throat, rr);
      geo.tri(l, top, throat); geo.tri(throat, top, rr);
    }
  } else {
    const corolla = geo.vertexCount;
    const petals = poppy ? 5 : 10;
    const disk = poppy ? 0.034 : 0.033, reach = poppy ? 0.137 : 0.117;
    const diskEdge: number[] = [];
    const center = geo.vertex(head[0], h + 0.019, head[2], poppy ? '#d8ac59' : '#ffe186');
    for (let i = 0; i < petals; i++) {
      const a = Math.PI * 2 * i / petals, dx = Math.cos(a), dz = Math.sin(a);
      const w = poppy ? 0.095 : 0.032;
      const at = (rad: number, offset: number, up: number, tint: string) => {
        const x = dx * rad - dz * offset, z = dz * rad + dx * offset;
        return geo.vertex(head[0] + x, h + up + 0.49 * z, head[2] + z, tint);
      };
      const root = at(disk * 0.85, 0, 0, poppy ? '#633d52' : '#e5aa54');
      diskEdge.push(root);
      const rise = poppy ? 0.058 + 0.018 * Math.sin(i * 5) : 0.013;
      const left = at(reach * 0.70, -w * 0.86, rise * 0.56, poppy ? '#e86a59' : '#fff3d2');
      const mid = at(reach * 0.73, 0, rise * 0.32, poppy ? '#f78e6a' : '#faf0c9');
      const right = at(reach * 0.71, w, rise * 0.44, poppy ? '#d85952' : '#eadbb1');
      const edgeL = at(reach * 0.96, -w * 0.49, rise * 1.18, poppy ? '#ffb595' : '#fff8dc');
      const tip = at(reach, w * 0.04, rise * 0.90, poppy ? '#ff9e7c' : '#ffefd3');
      const edgeR = at(reach * 0.92, w * 0.56, rise * 1.04, poppy ? '#f68d75' : '#fff6de');
      geo.tri(root, left, mid); geo.tri(root, mid, right); geo.tri(left, edgeL, mid);
      geo.tri(edgeL, tip, mid); geo.tri(mid, tip, edgeR); geo.tri(mid, edgeR, right);
    }
    diskEdge.forEach((v, i) => geo.tri(center, diskEdge[(i + 1) % petals], v));
    if (closePetals) geo.foldFlower(corolla, ...head);
  }
  return geo.finish();
}

/** The path's first live flowers uncurl outwards as light reaches each post. */
export function createLamplightDaisies(lamps: readonly { position: number[] }[], lightTime: { value: number }) {
  const geometry = groveFlowerGeometry('daisy', true);
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.lamplightTime = lightTime;
    shader.vertexShader = 'uniform float lamplightTime; attribute float blossomDelay; attribute vec3 budPosition;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float opened = smoothstep(0., 1.3, lamplightTime - blossomDelay);
        transformed = mix(budPosition, position, opened);
        transformed.y *= mix(.68, 1., opened);
      `);
  };
  const perLamp = 6;
  const flowers = new InstancedMesh(geometry, material, lamps.length * perLamp);
  const delays = new Float32Array(flowers.count);
  const stem = new Object3D(), random = gardenRandom(945);
  lamps.forEach(({position}, index) => {
    for (let j = 0; j < perLamp; j++) {
      const angle = index * .97 + j * 2.4;
      const radius = .26 + random() * .41;
      stem.position.set(position[0] + Math.cos(angle) * radius, .008, position[2] + Math.sin(angle) * radius);
      stem.rotation.set((random() - .5) * .3, angle, (random() - .5) * .3);
      stem.scale.setScalar(.84 + random() * .55);
      stem.updateMatrix();
      const i = index * perLamp + j;
      flowers.setMatrixAt(i, stem.matrix);
      delays[i] = index * .66 + radius * .69 + j * .061;
    }
  });
  geometry.setAttribute('blossomDelay', new InstancedBufferAttribute(delays, 1));
  flowers.receiveShadow = true;
  flowers.name = 'Daisies along the lantern path';
  return flowers;
}

// Each elliptical drift follows a path verge, with one main species and a few companion plants.
const drifts: [x: number, z: number, length: number, width: number, angle: number, species: Species][] = [
  [-16, -0.15, 3.2, 1.55, -0.24, 'daisy'], [-13.3, -1.60, 2.55, 1.24, -0.40, 'poppy'],
  [-10.4, -2.1, 2.15, 1.34, 0.20, 'lupine'], [-7.2, -1.0, 2.15, 1.05, 0.47, 'daisy'],
  [-16.5, 6.2, 3.5, 1.45, -0.22, 'poppy'], [-13.1, 5.15, 2.9, 1.08, -0.26, 'daisy'],
  [-8.5, 3.9, 2.1, 1.0, 0.28, 'lupine'], [-6.6, 7.75, 2.65, 1.24, -0.31, 'poppy'],
  [-3.2, 8.75, 2.1, 1.44, -1.12, 'daisy'], [2.8, 9.4, 2.4, 1.17, 1.22, 'lupine'],
  [4.2, 6.0, 1.9, 1.05, -0.36, 'poppy'], [8.15, 3.05, 2.53, 1.03, -0.42, 'daisy'],
  [10.35, -2.15, 2.85, 1.28, -0.16, 'poppy'], [6.85, -4.85, 2.38, 1.05, -1.13, 'lupine'],
  [0.15, -4.7, 2.03, 1.22, 0.27, 'daisy'], [-2.5, -8.20, 1.95, 1.0, -1.02, 'poppy'],
  [-9.2, -5.5, 2.28, 1.29, -0.52, 'poppy'], [-3.7, -12.4, 3.0, 1.49, 0.28, 'daisy'],
  [14.7, -10.9, 1.92, 0.71, -0.88, 'daisy'], [9.28, -13.69, 1.60, 0.62, -0.65, 'poppy'],
  [-15.52, 9.36, 1.7, 0.70, 0.18, 'lupine'], [-14.84, 12.93, 1.5, 0.64, 0.27, 'daisy'],
  [6.8, -12.6, 3.0, 1.44, -0.21, 'lupine'], [2.25, 14.4, 3.18, 1.65, -1.32, 'daisy'],
  // From the threshold, arc along both sides of the south path to the first wick.
  [-2.28, 23.38, 2.39, 1.06, -1.18, 'daisy'], [-3.12, 21.72, 2.2, 1.02, -1.28, 'lupine'],
  [-3.25, 19.06, 2.79, 1.24, -1.35, 'poppy'], [-2.50, 16.08, 2.34, 1.22, -1.38, 'daisy'],
  [1.83, 21.40, 2.44, 1.01, -1.32, 'poppy'], [1.59, 19.41, 2.61, 0.84, 1.73, 'daisy'],
  [2.57, 17.68, 1.95, 0.83, 1.36, 'lupine'], [-1.90, 12.23, 2.21, 1.20, -1.22, 'lupine'],
];

export function createGroveWildflowers(
  nearPath: (x: number, z: number) => boolean, grassGeo: BufferGeometry,
  material: MeshLambertMaterial, clock: { value: number },
) {
  const group = new Group();
  group.name = 'Wildflower beds';
  const random = gardenRandom(62998), dummy = new Object3D(), tint = new Color();
  // Keep the guides, gate thresholds and arrival spawn clear at every growth stage.
  const openings = [[-5.9, 2.7, 1.03], [5.6, -2.6, 1.03], [-0.6, 5.8, 1.03], [2.2, -5.8, 1.03],
    [-14.1, 11.4, 0.88], [12.1, -13.8, 2.08], [12.67, -11.22, 1.18],
    [-17.2, 2.8, 1.75], [GROVE_ARRIVAL.arch[0], GROVE_ARRIVAL.arch[2], 1.75], [11.8, 0.4, 1.68], [-11.4, 7.8, 1.68], [-6.8, -9.4, 1.68], [6.8, -9.4, 1.68]];
  const plantings: { field: InstancedMesh; count: number }[] = [];
  const species = ['daisy', 'poppy', 'lupine', 'grass'] as const;
  const amounts = { daisy: 680, poppy: 470, lupine: 290, grass: 1630 };
  for (const kind of species) {
    const amount = amounts[kind], grass = kind === 'grass';
    const field = new InstancedMesh(grass ? grassGeo : groveFlowerGeometry(kind), material, amount);
    field.name = kind === 'daisy' ? 'Oxeye daisies' : kind === 'poppy' ? 'Coral poppies' : kind === 'lupine' ? 'Violet lupines' : 'Meadow grass';
    const home = drifts.filter(d => d[5] === kind);
    // Mix drifts across all instance prefixes, including the initial growth stage and low detail.
    let n = 0;
    for (let tries = 0; n < amount && tries < amount * 14; tries++) {
      const pool = grass || random() < 0.14 ? drifts : home;
      const [cx, cz, len, width, a] = pool[Math.floor(random() * pool.length)];
      const polar = random() * 2 * Math.PI, rad = Math.sqrt(random()) * (grass ? 1.18 : 1);
      const u = Math.cos(polar) * rad * len, v = Math.sin(polar) * rad * width + Math.sin(u * 1.6) * 0.21;
      const x = cx + Math.cos(a) * u - Math.sin(a) * v, z = cz + Math.sin(a) * u + Math.cos(a) * v;
      if (nearPath(x, z) || Math.hypot(x, z) < 2.12 || openings.some(([px, pz, guard]) => Math.hypot(x - px, z - pz) < guard)) continue;
      const size = (grass ? 0.76 : 0.85) + random() * (grass ? 0.58 : 0.46);
      dummy.position.set(x, 0.015, z);
      dummy.rotation.set((random() - 0.5) * 0.23, random() * Math.PI * 2, (random() - 0.5) * 0.25);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      field.setMatrixAt(n, dummy.matrix);
      tint.set(grass ? '#d7e3b7' : '#fffaef').multiplyScalar(0.82 + random() * 0.29);
      field.setColorAt(n, tint);
      n++;
    }
    field.count = n;
    plantings.push({ field, count: n });
    field.receiveShadow = true;
    field.computeBoundingSphere();
    group.add(field);
  }
  return {
    group, clock,
    setCounts(low: boolean, healing: number) {
      for (const { field, count } of plantings) {
        const density = field.geometry === grassGeo ? 1 : 0.32 + healing * 0.68;
        field.count = Math.round(count * (low ? 0.63 : 1) * density);
      }
    },
    dispose() {
      for (const { field } of plantings) {
        field.geometry.dispose();
        field.dispose();
      }
      material.dispose();
    },
  };
}
