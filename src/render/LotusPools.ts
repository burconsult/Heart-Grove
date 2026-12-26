import { gardenRandom } from './ValleySky';
import { aqueductPiers, cascadeFoot, springFootprints } from './SunkenWaterworks';

interface Pool {
  x: number;
  z: number;
  width: number;
  depth: number;
  turn: number;
}
export const pools: Pool[] = [
  { x: -12.85, z: 3.95, width: 5.26, depth: 3.6, turn: 0.18 },
  { x: -0.4, z: -4.55, width: 6.1, depth: 2.7, turn: 0.09 },
  { x: 9.4, z: 6.8, width: 4.5, depth: 2.45, turn: -0.42 },
  { x: 1.8, z: -12.7, width: 5.2, depth: 2.45, turn: 0.13 },
];

function outline(a: number) {
  return 1 + Math.sin(a * 3 + 1) * 0.085 + Math.cos(a * 5 - 0.7) * 0.038 + Math.sin(a * 8) * 0.016;
}

export function poolPoint(pool: Pool, angle: number, radius: number) {
  const r = outline(angle) * radius;
  const x = Math.cos(angle) * r * pool.width,
    z = Math.sin(angle) * r * pool.depth;
  return [
    pool.x + x * Math.cos(pool.turn) - z * Math.sin(pool.turn),
    pool.z + z * Math.cos(pool.turn) + x * Math.sin(pool.turn),
  ];
}

/** Land planting and water geometry use exactly the same surveyed shoreline. */
export function gardenWaterAt(x: number, z: number, clearance = 0) {
  return pools.some((pool) => {
    const dx = x - pool.x,
      dz = z - pool.z;
    const u = (dx * Math.cos(pool.turn) + dz * Math.sin(pool.turn)) / (pool.width + clearance);
    const v = (dz * Math.cos(pool.turn) - dx * Math.sin(pool.turn)) / (pool.depth + clearance);
    return Math.hypot(u, v) < outline(Math.atan2(v, u));
  });
}

interface Rosette {
  x: number;
  z: number;
  size: number;
  turn: number;
}

export const padWidth = .324;
export const waterline = .037;
export const earlyFlowers = 48;

// Reserve space for the later flush when the first buds are planted. The
// spillway needs a little open water in front for the foam and its reflection.
const lilyBeds = () => {
  const random = gardenRandom(6407);
  const occupied = pools.map(() => [] as Rosette[]);
  const place = (i: number, late: boolean) => {
    const id = i % pools.length, pool = pools[id];
    const spray = Math.floor(i / pools.length) % 5;
    for (let trial = 0; trial < 90; trial++) {
      const cluster = !late && trial < 18;
      const angle = cluster ? spray * Math.PI * .4 + pool.turn + (random() - .5) * .82 : random() * Math.PI * 2;
      const size = (late || i < earlyFlowers ? .72 + random() * .54 : .47 + random() * .5)
        * (id === 2 ? .9 : 1) * (trial < 26 ? 1 : .7);
      const radius = padWidth * size;
      const inner = cluster ? .53 : .035, outer = 1 - (radius + .07) / pool.depth;
      const [x, z] = poolPoint(pool, angle, inner + (outer - inner) * Math.sqrt(random()));
      if (!id) {
        if (aqueductPiers.some(p => Math.hypot(x-p.x, z-p.z) < radius + .64) ||
          springFootprints.some(p => Math.hypot(x-p.x, z-p.z) < radius + p.radius)) continue;
        const dx = x - cascadeFoot.x, dz = z - cascadeFoot.z;
        if (Math.hypot(dx, dz) < 1.12 + radius || (dx > 0 && Math.abs(dz - dx * .45) < .36 + radius)) continue;
      }
      if (occupied[id].some(p => (x-p.x)**2 + (z-p.z)**2 < ((p.size+size)*padWidth*.96)**2)) continue;
      const site = { x, z, size, turn: random() * Math.PI * 2 };
      occupied[id].push(site);
      return site;
    }
  };

  const plant = (count: number, late: boolean) => Array.from({ length: count }, (_, i) => place(i, late))
    .filter((site): site is Rosette => site !== undefined);
  return { initial: plant(140, false), final: plant(139, true) };
};
let plan: ReturnType<typeof lilyBeds> | undefined;
export function lotusSites() {
  return plan ??= lilyBeds();
}
