import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { GUIDE_PALETTES, type GroveGuideId } from './GroveGuidePortraits';

export function addGuideNeedlework(id: GroveGuideId, body: GroveFigureSculpt, boots: GroveFigureSculpt) {
  const { pale, trim, secondary, cloth } = GUIDE_PALETTES[id];
  // A folded yoke closes the neckline all the way around, including in a bow.
  const linen = id === 'juniper' || id === 'ferrin' || id === 'mira';
  const mantle = linen ? pale : id === 'sable' ? cloth : secondary;
  const yoke: Point[][] = [];
  for (const [radius, depth, height] of [[.074,.074,1.339],[.091,.092,1.324],
    [.128,.122,1.284],[.166,.147,1.254],[.179,.154,1.232]]) {
    const ring: Point[] = [];
    for (let j = 0; j <= 40; j++) {
      const a = j * Math.PI / 20;
      const lobe = Math.cos(a * 10) * (linen ? .006 : .002);
      const v = yoke.length * .25;
      const drop = v * ((linen ? .037 : .014) * Math.max(0, Math.cos(a)) ** 5 + lobe);
      ring.push([radius * Math.sin(a), height - drop + (linen ? 0 : v * .027), depth * Math.cos(a) * (linen ? 1 : .948)]);
    }
    yoke.push(ring);
  }
  body.fabric(yoke, mantle);
  body.stroke(yoke[4], .004, trim);
  body.stroke(yoke[1], .003, linen ? trim : pale);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = .25 + i * .34;
      body.oval([side * Math.sin(a)*.17, (linen ? 1.246 : 1.261) - (linen ? .034 : .009) * Math.cos(a)**5, (linen ? .155 : .145) * Math.cos(a)],
        [.005, .013, .003], linen ? trim : pale, [0, side*a, side*.64]);
    }
  }
  body.oval([0,linen ? 1.215 : 1.253,.155],[.021,.024,.007], '#775537');
  body.oval([0,linen ? 1.216 : 1.254,.16],[.018,.02,.008], '#d9a34f');
  for (const side of [-1, 1]) {
    const x = side * 0.086, z = side * 0.014;
    // The welt and crossed laces carry the shape of the toe through to the boot shaft.
    boots.stroke([[x - 0.048, 0.088, z + 0.102], [x, 0.082, z + 0.141], [x + 0.048, 0.088, z + 0.102]], 0.0034, '#997457');
    for (let i = 0; i < 3; i++) {
      const y = 0.116 + i * 0.027, toe = 0.09 - i * 0.011;
      for (const dir of [-1, 1]) boots.stroke([[x + dir * 0.033, y, z + toe], [x, y + 0.013, z + toe + 0.003],
        [x - dir * 0.028, y + 0.022, z + toe - 0.008]], 0.0028, '#bc956f');
    }
  }
  if (id === 'juniper') {
    for (const side of [-1, 1]) {
      body.oval([side * 0.092, 1.158, 0.124], [0.008, 0.01, 0.007], trim);
    }
  } else if (id === 'mira') {
    for (const side of [-1, 1]) body.oval([side * 0.112, 1.216, 0.119], [0.012, 0.013, 0.007], pale);
  }
}
