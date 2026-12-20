import { rambler } from '../ClimbingRose';
import { Group, Mesh, Vector3 } from 'three';
import { gardenGeometry } from '../BotanicalGeometry';
import { fieldstoneMaterial, splitStone } from '../Fieldstone';
import { gardenRandom } from '../ValleySky';
import type { TraversalCollider } from '../../player/TraversalCollisionSystem';
import { branch, meadowMesh, type CinderGeometry, type Point } from './CinderScenery';

// The field walls follow the contour behind the working plot. The open front faces the ash beds.
export const shelterSite = { x: -8.65, z: -6.95 };
const timber = ['#715342', '#94704b', '#a68359', '#765b45'];

function clayPot(g: CinderGeometry, x: number, y: number, z: number, size: number, tone: string) {
  const profile = [
    [0.0, 0.57],
    [0.12, 0.61],
    [0.84, 0.88],
    [0.86, 1],
    [1, 1],
    [1, 0.83],
    [0.72, 0.73],
    [0.33, 0.53],
  ];
  let last: number[] = [];
  for (const [idx, [h, r]] of profile.entries()) {
    const ring: number[] = [];
    for (let i = 0; i < 15; i++) {
      const a = (i * 2 * Math.PI) / 15;
      ring.push(
        g.vertex(
          x + Math.cos(a) * size * r,
          y + size * 1.52 * h,
          z + Math.sin(a) * size * r,
          idx === 4 ? '#cd996d' : idx >= 5 ? '#695044' : tone,
        ),
      );
    }
    if (last.length)
      for (let i = 0; i < 15; i++) {
        const j = (i + 1) % 15;
        g.tri(last[i], ring[i], last[j]);
        g.tri(last[j], ring[i], ring[j]);
      }
    last = ring;
  }
  const center = g.vertex(x, y + size * 0.44, z, '#59473a');
  for (let i = 0; i < 15; i++) g.tri(last[i], center, last[(i + 1) % 15]);
}

export function createFieldShelter(center: Vector3, colliders: TraversalCollider[]) {
  const group = new Group();
  group.name = 'Meadow potting shed';
  group.position.set(center.x + shelterSite.x, 0, center.z + shelterSite.z);
  const rock = gardenGeometry(),
    wood = gardenGeometry(),
    earth = gardenGeometry(),
    random = gardenRandom(6718);
  const limestone = ['#b09472', '#bda080', '#ad8667', '#b29482', '#b6a183'];
  function wall(x: number, z: number, length: number, yaw: number, courses: number, height: number, depth: number) {
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw);
    for (let row = 0; row < courses; row++) {
      let at = 0;
      while (at < length - 0.05) {
        const nominal = at === 0 && row % 2 ? 0.32 : 0.58 + random() * 0.39;
        const w = Math.min(length - at, length - at - nominal < 0.28 ? length - at : nominal);
        const along = at + w * 0.5;
        splitStone(
          rock,
          random,
          x + along * dx,
          row * height - 0.035,
          z + along * dz,
          w * 1.05,
          height * 1.15,
          depth * (0.96 + random() * 0.07),
          yaw + (random() - 0.5) * 0.055,
          limestone[Math.floor(random() * limestone.length)],
          row === courses - 1 ? '#c4b595' : '#c2a78a',
        );
        at += w;
      }
    }
    colliders.push({
      kind: 'box',
      x: group.position.x + x + dx * length * 0.5,
      z: group.position.z + z + dz * length * 0.5,
      halfX: length * 0.5,
      halfZ: depth * 0.5,
      rotation: yaw,
    });
  }
  wall(-1.48, -0.97, 2.96, 0, 7, 0.246, 0.37);
  for (const x of [-1.48, 1.48]) wall(x, -0.91, 1.87, Math.PI / 2, 3, 0.25, 0.34);
  wall(1.53, -0.99, 3.7, 0.07, 2, 0.23, 0.46);
  wall(-4.85, -1.38, 3.36, 0.12, 2, 0.23, 0.46);
  function beam(p: Point, q: Point, r: number) {
    branch(wood, [p, q], [r, r * 0.94], timber, 7);
  }
  for (const x of [-1.48, 1.48]) {
    for (const z of [-0.93, 0.93]) {
      beam([x, 0.69, z], [x, 1.96, z], 0.091);
      beam([x, 1.47, z], [x + (x < 0 ? 0.37 : -0.37), 1.93, z], 0.052);
    }
    beam([x, 1.91, -1.15], [x, 1.91, 1.15], 0.071);
    beam([x, 1.9, -1.14], [x, 2.56, 0], 0.077);
    beam([x, 2.56, 0], [x, 1.9, 1.14], 0.077);
    beam([x, 1.91, 0], [x, 2.54, 0], 0.053);
  }
  for (const [y, z] of [
    [1.89, 1.06],
    [1.89, -1.06],
    [2.53, 0],
  ])
    beam([-1.73, y, z], [1.73, y, z], 0.081);
  const tiles = ['#ae6b4d', '#bd7955', '#c68158', '#ac7052', '#b87657', '#bc8060'];
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const bottom = 1.27 - row * 0.255,
        top = Math.max(0.012, bottom - 0.31),
        y = (z: number) => 2.61 - z * 0.548;
      let start = -1.82;
      for (let tile = 0; start < 1.817; tile++) {
        const end = Math.min(1.82, start + (tile === 0 && row % 2 ? 0.11 : 0.257));
        if (end - start < 0.04) break;
        const tone = tiles[Math.floor(random() * tiles.length)],
          part: number[][] = [];
        const rattled = (random() - 0.5) * 0.026,
          lift = random() * 0.01;
        for (const [k, z] of [bottom + rattled, top].entries()) {
          const tier: number[] = [];
          for (let step = 0; step <= 4; step++) {
            const u = step / 4;
            const arch = Math.cos(Math.PI * u) ** 8 * 0.029;
            tier.push(
              earth.vertex(
                start + u * (end - start),
                y(z) + arch + lift + 0.014 * (1 - k),
                z * side,
                k === 0 && step === 2 ? '#c38766' : tone,
              ),
            );
          }
          part.push(tier);
        }
        for (let step = 0; step < 4; step++) {
          const [p, q] = part;
          earth.tri(p[step], p[step + 1], q[step]);
          earth.tri(p[step + 1], q[step + 1], q[step]);
        }
        start = end;
      }
    }
  }
  // A saddle of overlapping half-round tiles sheds rain across both roof planes.
  for (let i = 0; i < 13; i++) {
    const x = -1.86 + i * 0.282;
    branch(
      earth,
      [
        [x, 2.6, 0],
        [x + 0.292, 2.6, 0],
      ],
      [0.088, 0.074],
      ['#b87c57', '#cc9065', '#c3875d', '#ac714e'],
      10,
    );
  }
  // Packed earth darkens under the eaves and lightens at the threshold.
  const ground: number[][] = [];
  for (const [z, tone] of [
    [-1.01, '#745c47'],
    [-0.4, '#887051'],
    [0.56, '#a78a63'],
    [1.15, '#b49a6d'],
  ] as const) {
    const row = [-1.49, 0, 1.48].map((x) => earth.vertex(x, 0.014, z, tone));
    const previous = ground.at(-1);
    if (previous)
      for (let i = 0; i < 2; i++) {
        earth.tri(previous[i], row[i], previous[i + 1]);
        earth.tri(previous[i + 1], row[i], row[i + 1]);
      }
    ground.push(row);
  }
  // Hanging bundles of drying flowers, tied to the front beam.
  const bundles = rambler(178,'#faaf48');
  for (const x of [-1.48,1.48]) {
    const sign = Math.sign(x);
    bundles.trail([[x,.69,1.131],[x+sign*.06,1.08,1.019],[x,1.55,1.056],
      [x-sign*.22,1.83,1.19],[x-sign*.47,1.855,1.181]],1,.96);
    for (let i=0; i<3; i++) {
      const peg = x-sign*(.54 + i*.208);
      beam([peg,1.912,1.116],[peg,1.676,1.12],.008);
      bundles.trail([[peg,1.704,1.12],[peg-.036,1.55,1.17],[peg+.041,1.48-.095*(i%2),1.18]],1,.65);
    }
  }
  group.add(bundles.finish());
  const benchY = 0.75;
  for (const z of [-0.65, -0.48, -0.31]) beam([-1.22, benchY, z], [1.21, benchY, z], 0.1);
  for (const x of [-1.05, 1.05]) for (const z of [-0.62, -0.35]) beam([x, 0, z], [x, benchY, z], 0.06);
  for (const [x, z, s, c] of [
    [-0.69, -0.48, 0.17, '#aa664e'],
    [-0.29, -0.54, 0.125, '#c2885b'],
    [0.49, -0.49, 0.19, '#ab6d50'],
  ] as const)
    clayPot(earth, x, 0.834, z, s, c);
  clayPot(earth, 1.08, 0, -0.05, 0.28, '#b57955');
  colliders.push({ kind: 'box', x: group.position.x, z: group.position.z - 0.52, halfX: 1.41, halfZ: 0.34 });
  const courses = new Mesh(rock.finish(), fieldstoneMaterial());
  courses.name = 'Split limestone and field walls';
  courses.castShadow = courses.receiveShadow = true;
  group.add(
    courses,
    meadowMesh(wood, 'Braced oak frame and potting bench'),
    meadowMesh(earth, 'Sun-fired pantiles and clay seed pots'),
  );
  return group;
}
