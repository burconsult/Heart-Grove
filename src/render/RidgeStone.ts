import { Group, Vector3 } from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { beddedStone, limestoneSurface } from './Limestone';
import { gardenRandom } from './ValleySky';
import type { TraversalCollider } from '../player/TraversalCollisionSystem';

/** Exposed beds of limestone dip in the same direction across this side of the ridge. */
export function createRidgeOutcrops(center: Vector3, colliders: TraversalCollider[]): Group {
  const group = new Group();
  group.position.copy(center);
  const geo = gardenGeometry(),
    random = gardenRandom(22086);
  const palette = ['#818895', '#9c9ca6', '#b5b0ab', '#8f939c', '#b4b4b0', '#c3bcb2', '#aba5a2'];
  const stands = [
    [-13, -10, 1.7, 1.3],
    [-7.5, -14.0, 1.1, 1.2],
    [10, -12, 1.55, 1.55],
    [16, -5.1, 1.8, 1.1],
    [15.1, 3.9, 1.05, 0.9],
    [-14.6, 3.2, 1.3, 1.1],
    [-8.1, 16.4, 0.92, 0.82],
    [10.7, 16.5, 0.95, 0.85],
  ];
  for (const [cx, cz, height, spread] of stands) {
    for (let shelf = 0; shelf < 5; shelf++) {
      const x = cx + (shelf - 2) * spread * 0.85,
        z = cz + Math.sin(shelf * 1.2) * spread * 0.42;
      const h = height * (0.4 + 0.6 * Math.sin(((shelf + 0.5) * Math.PI) / 5));
      const rx = spread * (0.65 + random() * 0.44),
        rz = rx * (0.52 + random() * 0.2);
      beddedStone(geo, x, z, rx, rz, h, -0.18 + random() * 0.27, palette[(shelf + Math.floor(random() * 3)) % palette.length], random);
      colliders.push({ kind: 'circle', x: center.x + x, z: center.z + z, radius: rx * 0.8 });
    }
  }
  group.add(limestoneSurface(geo, 'Wind-cut limestone ledges'));
  return group;
}
