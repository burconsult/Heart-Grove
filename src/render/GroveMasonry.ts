import { Color, Group, Mesh } from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { dressedLimestone } from './GroveWaygate';
import { gardenRandom } from './ValleySky';

type Footprint = Array<[number, number]>;
const limestone = ['#b1a38a', '#b1aa95', '#c4b59a', '#a99f8d', '#c3b79e', '#b7b198'];

/** The bevel and the cool, darker foot let individual stones read even on a flush path. */
export function masonry(seed: number) {
  const geo = gardenGeometry();
  const random = gardenRandom(seed);
  function stone(outline: Footprint, y: number, height: number, bevel: number) {
    const cx = outline.reduce((sum, p) => sum + p[0], 0) / outline.length;
    const cz = outline.reduce((sum, p) => sum + p[1], 0) / outline.length;
    const tone = new Color(limestone[Math.floor(random() * limestone.length)]);
    const top = tone.clone().multiplyScalar(1.045), lower = tone.clone().multiplyScalar(0.64);
    const tiltX = (random() - 0.5) * 0.024, tiltZ = (random() - 0.5) * 0.018;
    const rim = outline.map(([x, z]) => {
      const dx = cx - x, dz = cz - z;
      const inset = bevel / Math.max(0.01, Math.hypot(dx, dz));
      const surface = y + height + dx * tiltX + dz * tiltZ;
      return { x, z, shoulder: surface - Math.min(bevel, height * 0.43), crownX: x + dx * inset, crownZ: z + dz * inset, surface };
    });
    const middle = geo.vertex(cx, y + height + bevel * 0.08, cz, top);
    const crowns = rim.map(p => geo.vertex(p.crownX, p.surface, p.crownZ, top));
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length, a = rim[i], b = rim[j];
      // Split the side and bevel normals. Mortar joints stay crisp on a short course of masonry.
      const loA = geo.vertex(a.x, y, a.z, lower), loB = geo.vertex(b.x, y, b.z, lower);
      const hiA = geo.vertex(a.x, a.shoulder, a.z, tone), hiB = geo.vertex(b.x, b.shoulder, b.z, tone);
      geo.tri(loA, hiA, loB);
      geo.tri(hiA, hiB, loB);
      const bevelA = geo.vertex(a.x, a.shoulder, a.z, tone), bevelB = geo.vertex(b.x, b.shoulder, b.z, tone);
      const topA = geo.vertex(a.crownX, a.surface, a.crownZ, top), topB = geo.vertex(b.crownX, b.surface, b.crownZ, top);
      geo.tri(bevelA, topA, bevelB);
      geo.tri(topA, topB, bevelB);
      geo.tri(middle, crowns[j], crowns[i]);
    }
  }
  function slab(x: number, z: number, w: number, d: number, y: number, h: number, yaw = 0) {
    const split = Math.min(w, d) * 0.21;
    const dx = w / 2, dz = d / 2;
    const corner = () => split * (0.48 + random() * 0.68);
    const points: Footprint = [[-dx + corner(), -dz], [dx - corner(), -dz], [dx, -dz + corner()],
    [dx, dz - corner()], [dx - corner(), dz], [-dx + corner(), dz], [-dx, dz - corner()], [-dx, -dz + corner()]];
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    stone(points.map(([a, b]) => [x + a * cs + b * sn, z + b * cs - a * sn]), y, h, Math.min(0.028, h * 0.24));
  }
  function finish(name: string) {
    const mesh = new Mesh(geo.finish(), dressedLimestone());
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return { stone, slab, finish };
}

export function createGatePaving(scale: number, laneOffset = 0) {
  const g = new Group();
  g.name = 'Waygate threshold';
  const bed = masonry(76);
  // Bonded courses under the piers, spreading into individual flags along the earth lane.
  bed.slab(-0.87, 0.01, 1.28, 0.99, -0.033, 0.088);
  bed.slab(0.08, 0.005, 0.59, 1.00, -0.033, 0.088);
  bed.slab(0.97, 0.01, 1.12, 0.99, -0.033, 0.088);
  bed.slab(-0.37 + laneOffset * 0.18, -0.77, 0.97, 0.49, -0.026, 0.069, 0.018);
  bed.slab(0.58 + laneOffset * 0.18, -0.77, 0.83, 0.49, -0.026, 0.063, -0.016);
  bed.slab(0.08 + laneOffset * 0.55, -1.33, 1.10, 0.53, -0.022, 0.054, -0.064);
  bed.slab(-0.61 + laneOffset * 0.55, -1.39, 0.24, 0.40, -0.020, 0.048, -0.08);
  bed.slab(-0.21 + laneOffset, -1.96, 0.66, 0.43, -0.02, 0.043, 0.13);
  g.add(bed.finish('Weathered threshold flags'));
  g.scale.setScalar(scale);
  return g;
}
