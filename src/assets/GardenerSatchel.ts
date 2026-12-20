import { BufferGeometry, Float32BufferAttribute, Group, MeshStandardMaterial } from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { sewMotif } from './WardrobeMotifs';

/** The journal squares the back of the bag; the unsupported front bellies out below it. */
function satchelCase(leather: GroveFigureSculpt) {
  const contour = [
    [-0.92, -0.68], [-0.74, -0.97], [0, -1], [0.77, -0.97], [0.96, -0.66],
    [1, 0.06], [0.92, 0.79], [0.69, 0.94], [-0.69, 0.94], [-0.97, 0.68], [-1, -0.08],
  ];
  const rings = [
    [-0.165, 0.098, 0.051], [-0.157, 0.120, 0.072], [-0.131, 0.139, 0.084],
    [-0.070, 0.142, 0.091], [0.020, 0.132, 0.085], [0.090, 0.126, 0.071], [0.118, 0.122, 0.060],
  ];
  const positions: number[] = [], indices: number[] = [];
  for (const [row, [y, width, depth]] of rings.entries()) {
    for (const [i, [x, z]] of contour.entries()) {
      const drop = 0.028 * (1 - x * x) * Math.max(0, -z) * ((y + 0.17) / 0.29);
      const lean = 0.013 * (0.118 - y) / 0.283;
      positions.push(x * width + lean, y + 0.007 * x - drop, z * depth);
      if (!row) continue;
      const a = (row - 1) * contour.length + i;
      const b = (row - 1) * contour.length + (i + 1) % contour.length;
      indices.push(a, a + contour.length, b, b, a + contour.length, b + contour.length);
    }
  }
  // Fan the floor inward. The field journal and flap cover the open mouth.
  for (let i = 1; i < contour.length - 1; i++) indices.push(0, i, i + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  leather.append(geometry, '#875736');
}

/** A field bag with an articulated spray of pressed flowers; its pivot is the top of its sling. */
export function createBotanistSatchel(material: MeshStandardMaterial) {
  const leather = new GroveFigureSculpt();
  satchelCase(leather);
  // The dark lining sits below the journal and stops the open mouth showing through to the cloak.
  leather.fabric([
    [[-0.111, 0.095, -0.037], [0, 0.076, -0.053], [0.114, 0.102, -0.033]],
    [[-0.116, 0.100, 0.007], [0, 0.079, 0.004], [0.116, 0.104, 0.007]],
    [[-0.109, 0.103, 0.039], [0, 0.092, 0.052], [0.110, 0.108, 0.041]],
  ], '#513b2f');
  // A little bound field journal follows the flat back of the bag.
  leather.fabric([
    [[-0.099, 0.10, 0.04], [0.098, 0.101, 0.041]], [[-0.104, 0.142, 0.031], [0.092, 0.135, 0.034]],
    [[-0.104, 0.146, 0.018], [0.092, 0.139, 0.018]], [[-0.104, 0.139, 0.004], [0.092, 0.133, 0.003]],
  ], '#d8c69c');
  leather.stroke([[-0.102, 0.146, 0.033], [-0.01, 0.145, 0.034], [0.094, 0.139, 0.036]], 0.0045, '#5e7969');
  for (const x of [-0.107, 0.107]) {
    leather.stroke([[x, 0.065, 0.064], [x, 0.128, 0.077], [x, 0.138, 0.054], [x, 0.114, 0.036]], 0.012, '#593c2e');
  }
  // Round the fold over the journal, then roll the cut edge back under the flap.
  const flap: Point[][] = [
    [[-0.119, 0.10, -0.016], [-0.063, 0.113, -0.031], [0, 0.116, -0.033], [0.060, 0.12, -0.030], [0.108, 0.12, -0.016]],
    [[-0.125, 0.117, -0.043], [-0.062, 0.122, -0.066], [0, 0.121, -0.071], [0.059, 0.124, -0.065], [0.109, 0.122, -0.044]],
    [[-0.126, 0.081, -0.071], [-0.066, 0.075, -0.096], [0, 0.075, -0.102], [0.059, 0.080, -0.099], [0.110, 0.082, -0.076]],
    [[-0.121, 0.021, -0.080], [-0.062, -0.001, -0.099], [0, -0.008, -0.104], [0.056, -0.003, -0.098], [0.103, 0.022, -0.081]],
    [[-0.114, 0.011, -0.080], [-0.061, -0.009, -0.099], [0, -0.015, -0.104], [0.055, -0.011, -0.098], [0.098, 0.013, -0.081]],
  ];
  leather.fabric(flap, '#a46c42');
  const lip = flap[flap.length - 1];
  leather.fabric([lip, lip.map(([x, y, z]) => [x, y - 0.003, z + 0.007])], '#694228');
  leather.stroke(lip, 0.0042, '#955d36');
  leather.stroke(flap[3], 0.0016, '#d0a675');
  for (const x of [-0.083, 0.061]) {
    const z = x < 0 ? -0.096 : -0.101;
    leather.fabric([
      [[x - 0.013, 0.064, z], [x + 0.013, 0.064, z]], [[x - 0.012, 0.001, z - 0.009], [x + 0.012, 0.001, z - 0.009]],
      [[x - 0.012, -0.065, z - 0.006], [x + 0.012, -0.064, z - 0.006]], [[x - 0.007, -0.078, z], [x + 0.006, -0.079, z]],
    ], '#70452f');
    leather.stroke([[x - 0.016, -0.024, z - 0.012], [x - 0.015, -0.012, z - 0.014], [x + 0.014, -0.012, z - 0.014],
      [x + 0.016, -0.015, z - 0.014], [x + 0.015, -0.035, z - 0.012], [x - 0.014, -0.035, z - 0.012],
      [x - 0.016, -0.030, z - 0.012], [x - 0.016, -0.024, z - 0.012]], 0.0042, '#deb56b');
    leather.stroke([[x, -0.034, z - 0.014], [x, -0.026, z - 0.018], [x, -0.020, z - 0.015]], 0.0026, '#edc57c');
    leather.oval([x, -0.053, z - 0.01], [0.0027, 0.004, 0.0015], '#352a26');
  }
  // A pressed bronze sprig sits between the two buckles.
  sewMotif(leather, 'sprig', (u, v) => [0.025 - u * 0.073, 0.005 + v * 0.048, -0.106 + (u - 0.48) ** 2 * 0.009],
    { stem: '#bc8d55', leaf: '#c0945d', bloom: '#d4ac72' });
  // An accordion gusset fits a little pruning knife. Its turned rim folds down at the sides.
  const pocket: Point[][] = [
    [[0.125, -0.115, -0.060], [0.144, -0.128, -0.032], [0.149, -0.132, 0.010], [0.128, -0.108, 0.043]],
    [[0.134, -0.069, -0.068], [0.165, -0.069, -0.040], [0.164, -0.066, 0.020], [0.137, -0.058, 0.052]],
    [[0.128, 0.047, -0.063], [0.157, 0.046, -0.038], [0.151, 0.047, 0.026], [0.125, 0.062, 0.055]],
  ];
  leather.fabric(pocket, '#835432');
  leather.stroke(pocket[2], 0.0044, '#bd8955');
  // The opposite gusset pinches at the mouth and opens across the loaded base.
  leather.stroke([[-0.115, 0.092, 0.035], [-0.125, 0.049, 0.050], [-0.128, -0.063, 0.061],
    [-0.126, -0.120, 0.048], [-0.121, -0.136, 0.007], [-0.113, -0.128, -0.050],
    [-0.115, -0.051, -0.069], [-0.125, 0.040, -0.050], [-0.117, 0.090, -0.038]], 0.0032, '#9e704a');
  leather.stroke([[-0.097, -0.134, -0.059], [-0.049, -0.149, -0.079], [0.062, -0.146, -0.082], [0.125, -0.125, -0.053]], 0.0032, '#aa7b51');
  const body = leather.finish('Oiled leather specimen satchel', material);
  const posy = new GroveFigureSculpt();
  // A handful of oxeyes turns in different directions. Each spoon-shaped ray catches
  // light across its crease and keeps the silhouette of a daisy at gameplay distance.
  const blossoms = [
    [-0.046, 0.210, -0.075, 0.046], [0.065, 0.201, -0.063, 0.040],
    [-0.081, 0.261, -0.050, 0.033], [0.025, 0.255, -0.034, 0.029],
    [-0.121, 0.181, -0.061, 0.023], [0.123, 0.177, -0.038, 0.023],
  ];
  const cutEnds: number[] = [];
  for (const [i, [x, y, z, radius]] of blossoms.entries()) {
    const stem: Point = [x * 0.45, 0.101, -0.012];
    posy.stroke([stem, [x * 0.58, 0.131, -0.021], [x * 0.80, y - 0.023, z + 0.012], [x, y, z]], 0.0025, '#66754a');
    posy.oval([x * 0.78, y - 0.044, z + 0.006], [0.011, 0.028, 0.004], i % 2 ? '#8a955f' : '#61794d', [0.3, 0.15, i % 2 ? 0.86 : -0.71]);
    const azimuth = Math.PI + x * 10, tilt = 0.12 + (i % 3) * 0.27;
    const ax = Math.cos(azimuth), az = Math.sin(azimuth), cy = Math.cos(tilt), sy = Math.sin(tilt);
    for (let petal = 0; petal < 9; petal++) {
      const a = i * 0.59 + petal * Math.PI * 2 / 9;
      const sin = Math.sin(a), cos = Math.cos(a);
      const surface = (length: number, width: number, curl: number): Point => {
        const h = (sin * length + cos * width) * radius;
        const v = (cos * length - sin * width) * radius;
        return [x + ax * h + az * sy * v - az * cy * curl * radius,
        y + cy * v + sy * curl * radius,
        z + az * h - ax * sy * v + ax * cy * curl * radius];
      };
      posy.fabric([
        [surface(0.15, -0.05, 0), surface(0.14, 0, 0.02), surface(0.15, 0.05, 0)],
        [surface(0.67, -0.18, 0.11), surface(0.67, 0, 0.16), surface(0.67, 0.18, 0.11)],
        [surface(0.88, -0.19, 0.15), surface(0.99, 0, 0.19), surface(0.88, 0.19, 0.15)],
      ], (i + petal) % 3 ? '#ffebbd' : '#fff6db');
    }
    posy.oval([x, y + radius * sy * 0.05, z], [radius * 0.26, radius * 0.26, radius * 0.21], '#df9b29', [-tilt, -azimuth, 0]);
    cutEnds.push(posy.indexCount);
  }
  const bouquet = posy.finish('Satchel oxeye daisies', material);
  // The first two are the traveller's own. Each restored garden adds a complete stem to the spray.
  function setBloomCount(count: number) {
    const restored = Math.max(0, Math.min(4, Math.floor(count) || 0));
    bouquet.geometry.setDrawRange(0, cutEnds[1 + restored]);
  }
  setBloomCount(0);
  const bag = new Group();
  bag.name = 'Botanist field bag';
  bag.position.set(0.236, -0.018, -0.135);
  const restingYaw = -0.70;
  bag.rotation.set(-0.032, restingYaw, 0.055);
  bag.add(body, bouquet);
  return {
    bag,
    setBloomCount,
    animate(elapsed: number, movement: number, stride: number) {
      bag.rotation.set(-0.032 + stride * movement * 0.075, restingYaw + stride * movement * 0.052,
        0.055 - stride * movement * 0.094);
      bouquet.rotation.z = 0.017 * Math.sin(elapsed * 2.5) + stride * movement * 0.058;
    },
  };
}
