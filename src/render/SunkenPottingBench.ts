import { Group, LatheGeometry, TorusGeometry, Vector2 } from 'three';
import { GardenPieces } from './GardenPieces';
import { gardenRandom } from './ValleySky';

/** A slatted nursery bench. The potter can reach the western shallows from its open front. */
export function createPottingBench() {
  const group = new Group(), wood = new GardenPieces(), clay = new GardenPieces();
  const random = gardenRandom(41062);
  for (const x of [-0.94, 0.94]) for (const z of [-0.31, 0.31]) {
    wood.block(x, 0.37, z, 0.085, 0.76, 0.09, '#806447');
    wood.block(x, 0.04, z, 0.13, 0.07, 0.13, '#9d997b');
  }
  for (const y of [0.25, 0.73]) for (let i = 0; i < 5; i++) {
    wood.block(0, y, -0.33 + i * 0.165, 2.08, 0.062, 0.15, i % 2 ? '#a68a62' : '#9d8058');
  }
  for (const z of [-0.33, 0.33]) wood.block(0, 0.66, z, 1.96, 0.1, 0.055, '#89704f');
  wood.block(0, 0.83, -0.375, 2.09, 0.18, 0.07, '#a9946b');
  for (const x of [-0.92, 0.92]) wood.spar([x, 0.38, 0.3], [x * 0.68, 0.65, 0.30], 0.034, '#977b55');

  function pot(x: number, y: number, z: number, size: number, planted: boolean) {
    const profile = [[0, 0], [0.63, 0], [0.71, 0.13], [0.94, 1.05], [1.04, 1.08], [1.04, 1.26], [0.86, 1.26], [0.76, 0.96], [0.55, 0.23], [0, 0.23]];
    clay.add(new LatheGeometry(profile.map(([r, h]) => new Vector2(r * size, h * size)), 16),
      planted ? '#b97955' : '#c18864', [x, y, z]);
    if (!planted) return;
    clay.bead([x, y + size * 1.09, z], [size * 0.85, 0.023, size * 0.85], '#51493a');
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, reach = (0.34 + random() * 0.6) * size;
      clay.bead([x + Math.cos(a) * reach * 0.46, y + size * 1.55 + random() * size * 0.51, z + Math.sin(a) * reach * 0.46],
        [size * 0.12, size * (0.71 + random() * 0.57), size * 0.061], i % 2 ? '#8ba177' : '#5e816c', [0.37, a, -0.18 - i % 3 * 0.11]);
    }
  }
  for (const [x, z, r] of [[-0.7, -0.1, 0.136], [-0.43, 0.05, 0.116], [-0.65, 0.19, 0.104], [0.73, -0.12, 0.16]]) pot(x, 0.765, z, r, true);
  for (let i = 0; i < 4; i++) pot(-0.63 + i * 0.31, 0.283, 0.035, 0.13 + i % 2 * 0.022, false);
  // Light passes between the willow ribs of the seed tray.
  for (const [cx, y, cz, r] of [[0.17, 0.765, -0.018, 0.24], [0.62, 0.284, 0.034, 0.22]]) {
    for (let k = 0; k < 5; k++) {
      const radius = r * (0.8 + k * 0.05);
      clay.add(new TorusGeometry(radius, 0.0085, 5, 25), '#ad8656', [cx, y + 0.022 + k * 0.026, cz], [Math.PI / 2, 0, 0], [1, 0.76, 1]);
    }
    for (let i = 0; i < 15; i++) {
      const a = i * 2 * Math.PI / 15;
      clay.spar([cx + r * 0.77 * Math.cos(a), y + 0.015, cz + r * 0.58 * Math.sin(a)],
        [cx + r * 1.02 * Math.cos(a), y + 0.14, cz + r * 0.78 * Math.sin(a)], 0.0075, '#c39e67');
    }
    for (let i = 0; i < 5; i++) clay.block(cx + (i - 2) * r * 0.30, y + 0.017, cz, r * 0.23, 0.018, r * (1.25 - Math.abs(i - 2) * 0.13), '#987348');
  }
  const base = new GardenPieces();
  for (const [x, z, w, d] of [[-0.64, 0.11, 1.0, 1.14], [0.46, -0.03, 1.12, 1.18], [0.21, 0.78, 0.92, 0.47], [-0.7, 0.89, 0.63, 0.36]]) {
    base.stone(x, 0.002, z, w, 0.052, d, '#b4ae90');
  }
  group.name = 'Western nursery potting bench';
  group.add(wood.model('Weathered cypress bench'), clay.model('Iris divisions and willow seed trays'), base.model('Nursery flagstones', true));
  return group;
}
