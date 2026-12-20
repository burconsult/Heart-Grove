import type { GroveFigureSculpt, Point } from './GroveFigureSculpt';
import type { GroveGuideId } from './GroveGuidePortraits';

// Pressed flowers in the hatband. The silhouette, not just the dye, carries
// the garden's signature. Angles run from the temple towards the crown.
type Cutting = { root: Point; colors: string[]; blades: number[][] };
const cuttings: Record<GroveGuideId | 'gardener', Cutting> = {
  gardener: { root: [-.121,.317,.074], colors: ['#5fc7ac','#ffe8a3','#ff8161'],
    blades: [[-.13,.107,.027],[.38,.172,.034],[.83,.154,.043],[1.36,.105,.031]] },
  juniper: { root: [.142,.358,.11], colors: ['#678558','#ffc875','#fff4ca'],
    blades: [[.25,.105,.024],[.72,.142,.029],[1.18,.133,.022]] },
  rowan: { root: [-.148,.319,.081], colors: ['#9bb252','#e29c49','#ffd978'],
    blades: [[.48,.153,.037],[1.23,.111,.035]] },
  mira: { root: [.147,.287,.075], colors: ['#b181dc','#f5b1ca','#fff2d7'],
    blades: [[.06,.09,.023],[.52,.159,.045],[1,.112,.03],[1.88,.085,.021]] },
  sable: { root: [-.137,.306,.078], colors: ['#66a5a0','#a3d9c2','#ffde93'],
    blades: [[.57,.125,.021],[.89,.149,.018],[1.26,.087,.018]] },
  ferrin: { root: [.148,.288,.079], colors: ['#51a899','#abecda','#fff9d5'],
    blades: [[.15,.11,.026],[.54,.133,.033],[1.05,.13,.036],[1.59,.089,.025]] },
  ember: { root: [.151,.345,.084], colors: ['#d24130','#ff7644','#ffce65'],
    blades: [[.15,.149,.028],[.62,.123,.033],[1.19,.099,.028]] },
  lumen: { root: [-.197,.305,.101], colors: ['#619bba','#81e6ce','#c5f598'],
    blades: [[.56,.112,.039],[1.41,.083,.027],[2.04,.079,.023]] },
  tavi: { root: [-.161,.27,.043], colors: ['#859cda','#bfdef2','#fff4cb'],
    blades: [[.38,.197,.024],[.85,.127,.026]] },
};

/** Fold both halves around a gilt quill. Batch into the existing hair mesh;
 * return elastic weights for its existing wind morph, including reverse faces. */
export function pressFlowers(sculpt: GroveFigureSculpt, id: keyof typeof cuttings) {
  const {root: [x,y,z], colors, blades} = cuttings[id];
  const side = Math.sign(x);
  const start = sculpt.vertexCount;
  const weights: number[] = [];
  for (const [i, [angle, length, width]] of blades.entries()) {
    const s = side * Math.sin(angle), c = Math.cos(angle);
    const rows: Point[][] = [];
    for (let j = 0; j <= 7; j++) {
      const t = j / 7, arch = Math.sin(t * Math.PI);
      const w = width * (.025 + arch ** .79);
      const reach = t * length;
      const h = z + .029*arch - .046*t*t;
      const u = x + s*reach + side*.011*arch, v = y + c*reach;
      rows.push([[u-c*w,v+s*w,h], [u-c*.002,v+s*.002,h+w*.47],
        [u+c*.002,v-s*.002,h+w*.47], [u+c*w,v-s*w,h+.004*arch]]);
    }
    for (const half of [0,1,2]) {
      sculpt.fabric(rows.map(row => row.slice(half,half+2)), half === 1 ? '#ffe8a5' : colors[(i+half/2)%3]);
      for (let j = 0; j < rows.length*4; j++) weights.push(1.65 * (Math.floor(j/2)%8/7) ** 2);
    }
  }
  sculpt.stroke([[x*.66,y-.048,z-.03],[x,y,z],[x+side*.03,y+.022,z+.016]], .006,'#d78b43');
  sculpt.oval([x,y,z+.014],[.029,.026,.018],'#efb654');
  sculpt.oval([x,y,z+.024],[.019,.018,.017],colors[2]);
  return {start, weights};
}
