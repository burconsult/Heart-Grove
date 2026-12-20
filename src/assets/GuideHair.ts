import { CatmullRomCurve3, Vector3 } from 'three';
import type { GroveFigureSculpt, Point } from './GroveFigureSculpt';
import type { GroveGuideId } from './GroveGuidePortraits';

/** A combed clump tapers at either end. Its raised ridge catches a finer stripe of light. */
export function sculptHairLock(head: GroveFigureSculpt, points: Point[], width: number, dark: string, light: string) {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const rows: Point[][] = [], sheen: Point[][] = [];
  const origin = new Vector3(0,0.21,0);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, center = curve.getPointAt(t), normal = center.clone().sub(origin).normalize();
    const across = new Vector3().crossVectors(curve.getTangentAt(t), normal).normalize();
    const w = width * (0.1 + Math.sin(Math.PI * t) ** 0.7 * 0.9);
    const point = (lateral: number, height: number): Point => center.clone()
      .addScaledVector(across, w * lateral).addScaledVector(normal, w * height).toArray();
    rows.push([point(-1,0), point(-0.24,0.38), point(0.37,0.32), point(1,0)]);
    sheen.push([point(-0.23,0.41), point(-0.07,0.42)]);
  }
  head.fabric(rows, dark);
  head.fabric(sheen, light);
}

export function sculptGuideLocks(id: GroveGuideId, head: GroveFigureSculpt, dark: string, light: string) {
  // Short, tapered locks comb around the nape. Follow the ellipsoid of the
  // hair cap, with different parting directions under each hat.
  if (id === 'ferrin' || id === 'sable' || id === 'rowan' || id === 'tavi') {
    const sweep = id === 'ferrin' || id === 'tavi' ? 1 : -1;
    for (let i = -2; i <= 2; i++) {
      const lock = Array.from({length:6}, (_, j): Point => {
        const t = j/5;
        const a = Math.PI + i*.399 + sweep*(.24 - .47*t + .11*Math.sin(5*t));
        const polar = 1.14 + t*((id === 'sable' ? 1.01 : 1.29) + .039*Math.cos(i) - .042*i*i);
        const r = Math.sin(polar) * (1.011 - .12*Math.pow(t,7));
        return [.18*Math.sin(a)*r, .214+.216*Math.cos(polar), -.001+.185*Math.cos(a)*r];
      });
      sculptHairLock(head,lock,.038,dark,light);
    }
  }
  // Soft sideburns sit over the join at the temple. Vary the curl and the
  // fall of the front strands between the keepers.
  if (id !== 'lumen') for (const side of [-1, 1]) {
    const curl = id === 'juniper' || id === 'ember' ? 0.022 : 0.009;
    for (let i = 0; i < 3; i++) {
      const a = i * 0.019;
      sculptHairLock(head, [[side * (0.078 + a), 0.316, 0.124 - a],
        [side * (0.139 + a * 0.5), 0.279, 0.121 - a],
        [side * (0.152 + a * 0.4), 0.224, 0.084 - a],
        [side * (0.155 - curl + a * 0.4), 0.172 - curl + a, 0.075 - a]],
        0.022 - 0.003 * i, dark, light);
    }
  }
  if (id === 'juniper' || id === 'sable') {
    for (let i = 0; i < 5; i++) {
      const a = i * 0.009;
      sculptHairLock(head, [[0.081 - a,0.359,0.11], [0.05 - a,0.318 + a,0.159 - a*.34],
        [-0.033 - a,0.294 + a,0.173 - a*.68], [-0.12 - a*.6,0.261 + a,0.111 - a]],
        0.017, dark, light);
    }
  }
  if (id === 'sable') {
    for (let i=0; i<5; i++) {
      const a = (i - 2) * 0.013;
      sculptHairLock(head, [[0.076 + a, 0.393, 0.074], [-0.019 + a, 0.384, 0.125], [-0.091 + a, 0.33, 0.138], [-0.147 + a * 0.42, 0.28, 0.105]], 0.015, dark, light);
    }
  } else if (id === 'mira' || id === 'lumen') {
    for (let i=0; i<3; i++) {
      const offset = i * 0.013;
      sculptHairLock(head, [[-0.034 + offset, 0.394, 0.096], [-0.118 + offset, 0.337, 0.128], [-0.154 + offset, 0.26, 0.088],
        [-0.148+offset,0.19+offset,0.065]], 0.012,dark,light);
    }
  } else if (id === 'juniper' || id === 'ferrin' || id === 'rowan' || id === 'tavi') {
    for (const side of [-1,1]) {
      sculptHairLock(head, [[side * 0.064, 0.30, 0.145], [side * 0.116, 0.282, 0.136], [side * 0.153, 0.237, 0.093],
        [side*0.151,0.167,0.066]], 0.018,dark,light);
      sculptHairLock(head, [[side * 0.111, 0.287, 0.116], [side * 0.15, 0.274, 0.102], [side * 0.17, 0.23, 0.06],
        [side*0.157,0.172,0.037]],0.011,dark,light);
    }
  } else {
    for (const side of [-1, 1]) sculptHairLock(head, [[side * 0.047, 0.382, 0.118], [side * 0.098, 0.344, 0.147],
      [side*0.136,0.29,0.119],[side*0.146,0.239,0.087]],0.013,dark,light);
  }
}
