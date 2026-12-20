import { rambler } from './ClimbingRose';
import { CylinderGeometry, ExtrudeGeometry, Group, Path, Shape } from 'three';
import { GardenPieces } from './GardenPieces';
import { gardenRandom } from './ValleySky';

/** A one-room shelter beside the mill with a slate roof and a perch on its porch. */
export function createMillBothy() {
  const group = new Group();
  const wall = new GardenPieces(), wood = new GardenPieces(), slate = new GardenPieces();
  const random = gardenRandom(26815);
  const limestone = ['#a9a292', '#b5ad99', '#968e84', '#c0b6a2', '#aaa695'];
  const stone = () => limestone[Math.floor(random() * limestone.length)];
  wall.block(0, 0.87, 0, 2.58, 1.75, 1.91, '#9b9487');
  for (let course = 0; course < 6; course++) {
    const y = course * 0.276 + 0.135, shift = course % 2 * 0.35;
    for (const side of [-1, 1]) {
      for (let x = -1.33; x < 1.32;) {
        const w = Math.min(1.33 - x, (x === -1.33 ? 0.74 - shift : 0.57 + random() * 0.32));
        wall.stone(x + w * 0.5, y, side * 0.99, w - 0.016, 0.262, 0.12, stone());
        x += w;
      }
      for (let z = -0.98; z < 0.97;) {
        const d = Math.min(0.98 - z, z === -0.98 ? 0.59 + shift : 0.47 + random() * 0.24);
        wall.stone(side * 1.31, y, z + d * 0.5, 0.10, 0.262, d - 0.017, stone());
        z += d;
      }
    }
  }
  const gable = new Shape();
  gable.moveTo(-1.38, 1.62);
  gable.lineTo(0, 2.61); gable.lineTo(1.38, 1.62);
  gable.closePath();
  wall.add(new ExtrudeGeometry(gable, { depth: 2.01, bevelEnabled: false }), '#b6aa94', [0, 0, -1.005]);
  const pine = '#77614b';
  for (const x of [-0.98, -0.24]) {
    wood.block(x, 0.81, 1.075, 0.079, 1.62, 0.1, pine);
  }
  for (let i = 0; i < 7; i++) wood.block(-0.919 + i * 0.102, 0.794, 1.078, 0.098, 1.51, 0.043, i % 2 ? '#658179' : '#58756e');
  wood.block(-0.61, 1.59, 1.08, 0.86, 0.092, 0.13, pine);
  for (const y of [0.32, 1.21]) wood.block(-0.61, y, 1.12, 0.68, 0.054, 0.027, '#8c9c88');
  wood.bead([-0.325, 0.76, 1.15], [0.025, 0.025, 0.023], '#c5a671');
  wall.stone(-0.60, 0.052, 1.22, 0.86, 0.12, 0.44, '#acaa94');
  for (const x of [0.21, 0.81]) wood.block(x, 1.02, 1.073, 0.058, 0.54, 0.085, pine);
  for (const y of [0.74, 1.3]) wood.block(0.51, y, 1.073, 0.68, 0.067, 0.1, pine);
  wood.block(0.51, 1.02, 1.056, 0.55, 0.49, 0.05, '#575e5b');
  for (const x of [0.374, 0.645]) for (const y of [0.89, 1.15]) wood.block(x, y, 1.086, 0.23, 0.213, 0.019, '#bda873');
  wood.block(0.51, 0.70, 1.12, 0.75, 0.08, 0.17, '#90806a');
  const briar = rambler(268,'#a8b8ee');
  briar.trail([[1.18,.08,1.13],[1.03,.48,1.112],[1.17,1.01,1.104],[1.05,1.52,1.11],
    [.82,1.57,1.128],[.55,1.47,1.133]],1,.89);
  briar.trail([[-1.31,.09,1.129],[-1.21,.44,1.12],[-1.29,.99,1.115]],1,.78);
  group.add(briar.finish());
  for (const x of [.105,.917]) {
    wood.block(x,1.02,1.103,.142,.54,.044,'#58756e');
    for (const y of [.84,1.2]) wood.block(x,y,1.139,.174,.033,.024,'#b09a77');
  }
  const angle = Math.atan(0.72);
  const tileColors = ['#627079', '#75818a', '#858a91', '#747a84', '#717e86'];
  const tileOutline = new Shape();
  tileOutline.moveTo(-0.183, -0.148);
  tileOutline.lineTo(0.19, -0.137);
  tileOutline.lineTo(0.196, 0.112);
  tileOutline.lineTo(0.152, 0.148);
  tileOutline.lineTo(-0.16, 0.149);
  tileOutline.closePath();
  for (const side of [-1, 1]) {
    // A solid soffit closes the eaves; separate tapered courses cast a fine edge shadow.
    const roof = new Shape();
    roof.moveTo(-0.03, 2.68);
    roof.lineTo(side * 1.58, 1.52); roof.lineTo(side * 1.58, 1.59); roof.lineTo(0, 2.73);
    roof.closePath();
    slate.add(new ExtrudeGeometry(roof, { depth: 2.53, bevelEnabled: false }), '#606873', [0, 0, -1.23]);
    for (let row = 0; row < 6; row++) for (let tile = 0; tile < 9; tile++) {
      const x = side * (0.14 + row * 0.263), z = -1.1 + tile * 0.274 + (row % 2 ? 0.033 : 0);
      // Tile coordinates run across the slope and along the ridge in plan.
      const geometry = new ExtrudeGeometry(tileOutline, { depth: 0.033, bevelEnabled: false });
      geometry.rotateX(-Math.PI / 2);
      slate.add(geometry, tileColors[Math.floor(random() * tileColors.length)], [x, 2.74 - Math.abs(x) * 0.72 + row * 0.001, z], [0, 0, -side * angle]);
    }
    wood.spar([side * 1.50, 1.60, 1.285], [0, 2.685, 1.285], 0.047, pine);
  }
  for (let i = 0; i < 9; i++) slate.stone(0, 2.76, -1.12 + i * 0.278, 0.174, 0.085, 0.293, '#888e90');
  // Four courses and a projecting chimney cap break the long slope.
  for (let i = 0; i < 4; i++) wall.stone(0.64, 2.31 + i * 0.19, -0.46, 0.36, 0.19, 0.44, stone());
  wall.stone(0.64, 2.98, -0.46, 0.44, 0.13, 0.52, '#8b8c85');
  wall.block(0.64, 3.05, -0.46, 0.23, 0.014, 0.31, '#5c5c56');
  // A louvred vent releases flour dust and a spare furrowed millstone leans against the side wall.
  for (const x of [-0.29, 0.29]) wood.block(x, 1.975, 1.026, 0.059, 0.43, 0.082, pine);
  for (const y of [1.76, 2.2]) wood.block(0, y, 1.025, 0.64, 0.068, 0.088, pine);
  wood.block(0, 1.98, 1.027, 0.52, 0.38, 0.055, '#575b53');
  for (let i = 0; i < 5; i++) wood.block(0, 1.817 + i * 0.074, 1.075, 0.49, 0.031, 0.032, '#99866c');
  for (const x of [-0.76, 0.43, 1.08]) wood.spar([x, 1.4, 1.04], [x, 1.68, 1.25], 0.035, pine);
  const wheel = new Shape();
  wheel.absarc(0, 0, 0.54, 0, 2 * Math.PI, false);
  const eye = new Path();
  eye.moveTo(-0.09, -0.09);
  eye.lineTo(-0.09, 0.09); eye.lineTo(0.09, 0.09); eye.lineTo(0.09, -0.09);
  eye.closePath();
  wheel.holes.push(eye);
  const wheelParts = new GardenPieces();
  wheelParts.add(new ExtrudeGeometry(wheel, { depth: 0.15, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.016, bevelThickness: 0.014, curveSegments: 24 }), '#b2af9b');
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9;
    for (let j = 0; j < 2; j++) {
      const r = 0.15 + j * 0.14, endpoint = a + 0.30 - j * 0.13;
      wheelParts.spar([Math.cos(a) * r, Math.sin(a) * r, 0.156], [0.5 * Math.cos(endpoint), 0.5 * Math.sin(endpoint), 0.156], 0.0058, '#867f6b');
    }
  }
  const spare = wheelParts.model('Spare furrowed millstone');
  spare.position.set(1.43, 0.52, 0.18);
  spare.rotation.set(0.05, Math.PI / 2, -0.12);
  group.add(spare);
  for (let i = 0; i < 7; i++) {
    const log = new CylinderGeometry(0.067, 0.095, 0.48, 8);
    log.rotateX(Math.PI / 2);
    wood.add(log, i % 2 ? '#8b7057' : '#a28866', [-1.49 + (i % 2) * 0.14, 0.10 + Math.floor(i / 3) * 0.13, -0.37 + (i % 3) * 0.15]);
  }
  // A crow can alight on the service post clear of the eaves.
  const perch = [0.96, 1.87, 1.74] as const;
  wood.spar([perch[0], 0.0, perch[2]], [perch[0], perch[1] - 0.055, perch[2]], 0.066, pine, 0.048);
  wood.spar([perch[0] - 0.24, perch[1] - 0.038, perch[2]], [perch[0] + 0.21, perch[1] - 0.038, perch[2]], 0.04, '#978767');
  group.name = 'Miller’s slate bothy';
  group.add(wall.model('Coursed ridge limestone', true), wood.model('Bothy door, window and crow perch'), slate.model('Weather-lapped slate tiles'));
  return group;
}
