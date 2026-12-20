import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  IcosahedronGeometry, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { batchTimber, beam } from './RidgeJoinery';
import { gardenRandom } from './ValleySky';

type Point = [number, number, number];

/** A carpenter's plank barrow, resting on its tyre and two rear legs. */
export function createGardenBarrow() {
  const group = new Group();
  group.name = 'Keeper’s wheelbarrow';
  const oak = new MeshStandardMaterial({ color: '#926b47', roughness: 0.85 });
  const worn = new MeshStandardMaterial({ color: '#bc996f', roughness: 0.88 });
  const painted = ['#71928a', '#83a092', '#698980'].map(color => new MeshStandardMaterial({ color, roughness: 0.86 }));
  const iron = new MeshStandardMaterial({ color: '#50554e', roughness: 0.66, metalness: 0.33 });
  const soil = new MeshStandardMaterial({ color: '#584132', roughness: 1 });
  const vector = (p: Point) => new Vector3(...p);
  function spar(a: Point, b: Point, w: number, d: number, material = oak) {
    beam(group, vector(a), vector(b), w, d, material);
  }
  function cylinder(r: number, depth: number, pos: Point, material: MeshStandardMaterial) {
    const mesh = new Mesh(new CylinderGeometry(r, r, depth, 12), material);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.set(...pos);
    group.add(mesh);
  }
  function plank(corners: Point[], material: MeshStandardMaterial, thickness: Point) {
    const vertices = corners.concat(corners.map(([x, y, z]): Point => [x + thickness[0], y + thickness[1], z + thickness[2]]));
    const indices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      indices.push(i, 4 + i, j, 4 + i, 4 + j, j);
    }
    const surface = new BufferGeometry();
    surface.setAttribute('position', new Float32BufferAttribute(vertices.flat(), 3));
    surface.setAttribute('uv', new Float32BufferAttribute(Array(16).fill(0), 2));
    surface.setIndex(indices);
    const geo = surface.toNonIndexed();
    geo.computeVertexNormals();
    surface.dispose();
    const mesh = new Mesh(geo, material);
    group.add(mesh);
  }
  // The hub is suspended between the shafts. Wood spokes sit inside the iron tyre.
  const axleY = 0.278, axleZ = -0.65;
  function rim(radius: number, tube: number, material: MeshStandardMaterial) {
    const mesh = new Mesh(new TorusGeometry(radius, tube, 7, 32), material);
    mesh.rotation.y = Math.PI / 2;
    mesh.position.set(0, axleY, axleZ);
    group.add(mesh);
  }
  rim(0.247, 0.025, oak);
  rim(0.266, 0.012, iron);
  cylinder(0.056, 0.13, [0, axleY, axleZ], oak);
  cylinder(0.026, 0.35, [0, axleY, axleZ], iron);
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9;
    spar([0, axleY, axleZ], [0, axleY + Math.sin(a) * 0.236, axleZ + Math.cos(a) * 0.236], 0.018, 0.023, worn);
  }
  for (const side of [-1, 1]) {
    spar([side * 0.115, 0.28, -0.78], [side * 0.32, 0.70, 0.95], 0.052, 0.061);
    spar([side * 0.308, 0.676, 0.848], [side * 0.335, 0.727, 1.065], 0.05, 0.056, worn);
    spar([side * 0.23, 0.53, 0.37], [side * 0.255, 0.016, 0.47], 0.046, 0.045, iron);
    spar([side * 0.25, 0.046, 0.46], [side * 0.174, 0.40, -0.03], 0.019, 0.02, iron);
  }
  spar([-0.243, 0.16, 0.444], [0.243, 0.16, 0.444], 0.031, 0.025);
  // The lower boards form a shallow trough. Each board flares to the same rim.
  const edge = (t: number, x: number, z: number): Point => [x * (0.183 + 0.147 * t), 0.44 + 0.27 * t + (z < 0 ? 0.032 * t : 0), z < 0 ? -0.354 - 0.16 * t : 0.37 + 0.088 * t];
  plank([edge(0, -1, -1), edge(0, -1, 1), edge(0, 1, 1), edge(0, 1, -1)], oak, [0, -0.021, 0]);
  for (let i = 0; i < 3; i++) {
    const lo = i / 3 + 0.011, hi = (i + 1) / 3 - 0.009;
    for (const side of [-1, 1]) {
      let panel = [edge(lo, side, -1), edge(hi, side, -1), edge(hi, side, 1), edge(lo, side, 1)];
      if (side < 0) panel = panel.reverse();
      plank(panel, painted[i], [side * -0.025, 0, 0]);
    }
    for (const end of [-1, 1]) {
      let panel = [edge(lo, -1, end), edge(lo, 1, end), edge(hi, 1, end), edge(hi, -1, end)];
      if (end < 0) panel = panel.reverse();
      plank(panel, painted[(i + 1) % 3], [0, 0, end * -0.023]);
    }
  }
  for (const side of [-1, 1]) {
    spar(edge(1, side, -1), edge(1, side, 1), 0.031, 0.038, worn);
    for (const z of [-1, 1]) spar(edge(0, side, z), edge(1, side, z), 0.032, 0.029, oak);
    for (const t of [0.18, 0.49, 0.81]) {
      for (const end of [-1, 1]) {
        const [x, y, z] = edge(t, side, end);
        cylinder(0.011, 0.014, [x + side * 0.011, y, z - end * 0.07], iron);
      }
    }
  }
  const compost = new Mesh(new SphereGeometry(1, 16, 8), soil);
  compost.position.set(0, 0.563, 0);
  compost.scale.set(0.253, 0.089, 0.375);
  group.add(compost);

  const leaves = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
  const foliage = new BufferGeometry(), points: number[] = [], colors: number[] = [], faces: number[] = [];
  const rng = gardenRandom(996);
  const vertex = (x: number, y: number, z: number, c: string) => {
    points.push(x, y, z); colors.push(...new Color(c).toArray()); return points.length / 3 - 1;
  };
  // Four nursery plugs with young folded leaves stay below the driver's sight line.
  for (const [x, z] of [[-.108, -.21], [.092, -.15], [-.067, .056], [.108, .18]]) {
    const plug = new Mesh(new IcosahedronGeometry(0.073, 1), soil);
    plug.position.set(x, 0.638, z); plug.scale.y = 0.68; group.add(plug);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.399 + rng() * .35, span = .055 + rng() * .055, rise = .105 + rng() * .08;
      const at = (len: number, w: number, h: number, c: string) => vertex(x + Math.sin(a) * len + Math.cos(a) * w, 0.662 + h, z + Math.cos(a) * len - Math.sin(a) * w, c);
      const base = at(0, 0, 0, '#416849'), mid = at(span * .46, 0, rise * .75, '#91a567'), left = at(span * .44, -.023, rise * .69, '#568358');
      const right = at(span * .44, .023, rise * .68, '#709760'), tip = at(span, 0, rise, '#aeb773');
      faces.push(base, mid, left, base, right, mid, left, mid, tip, mid, right, tip);
    }
  }
  foliage.setAttribute('position', new Float32BufferAttribute(points, 3));
  foliage.setAttribute('color', new Float32BufferAttribute(colors, 3));
  foliage.setIndex(faces); foliage.computeVertexNormals();
  batchTimber(group);
  const lettuce = new Mesh(foliage, leaves); lettuce.name = 'Young plug plants'; lettuce.castShadow = lettuce.receiveShadow = true;
  group.add(lettuce);
  return group;
}
