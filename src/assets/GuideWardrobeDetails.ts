import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { GUIDE_PALETTES, type GroveGuideId } from './GroveGuidePortraits';
import { sewMotif } from './WardrobeMotifs';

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
  // Embroider a mirrored pair of each garden's own plants on the yoke.
  // Their roots tuck beneath the opening brooch, inside the apron straps.
  const motif = id==='lumen' ? 'spore' : id==='ferrin' ? 'lotus'
    : id==='tavi' || id==='ember' ? 'plume' : 'sprig';
  for (const side of [-1,1]) {
    sewMotif(body,motif,(u,v) => {
      const a = .105 + (linen ? .554 : .74)*v;
      const cos = Math.cos(a);
      const height = (linen ? 1.253 : 1.272) - (linen ? .033 : .009)*cos**5;
      return [side*.163*Math.sin(a),height+.055*(.61-u),(.15 + (linen ? .009 : .003))*cos+.006*u];
    }, { stem:trim, leaf: linen ? cloth : pale, bloom:linen ? '#c4773f' : '#f8d487' }, side<0);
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
  if (id === 'mira') {
    for (const side of [-1, 1]) body.oval([side * 0.112, 1.216, 0.119], [0.012, 0.013, 0.007], pale);
  }
}

/** A worked compass on the flap of the wayfinder's map bag. */
export function compassCase(body:GroveFigureSculpt) {
  const p=(u:number,v:number,d=0):Point=>[.159+.936*u+.35*d,.848+v-.051*u,.136-.35*u+.936*d];
  const tilt:Point=[0,.36,-.05];
  body.oval([.157,.844,.094],[.084,.091,.044],'#6e4435',tilt);
  body.fabric([[p(-.054,-.067,-.005),p(0,-.081,-.005),p(.054,-.067,-.005)],
    [p(-.078,-.045,-.009),p(0,-.043,.008),p(.078,-.045,-.009)],
    [p(-.078,.067,-.018),p(0,.074,-.005),p(.078,.067,-.018)]],'#985236');
  body.fabric([[p(-.077,.067,-.01),p(0,.081,-.01),p(.077,.067,-.01)],
    [p(-.075,.019,.003),p(0,.012,.017),p(.075,.019,.003)],
    [p(-.052,-.011,.009),p(0,-.024,.017),p(.052,-.011,.009)]],'#bd7948');
  body.stroke([p(-.076,.012,.004),p(-.054,-.012,.008),p(0,-.025,.018),p(.054,-.012,.008),p(.076,.012,.004)],.003,'#efb36d');
  for (const sign of [-1,1]) body.oval(p(sign*.057,.05,.001),[.005,.005,.004],'#f5ce91');
  body.oval(p(0,.011,.016),[.039,.039,.009],'#74422d',tilt);
  body.oval(p(0,.011,.022),[.036,.036,.008],'#dfab55',tilt);
  body.oval(p(0,.011,.028),[.03,.03,.005],'#d9d3a4',tilt);
  for (let i=0;i<8;i++) {
    const a=i*Math.PI/4, x=Math.sin(a),y=Math.cos(a);
    body.stroke([p(.028*x,.011+.028*y,.032),p(.022*x,.011+.022*y,.033)],.0016,'#674231');
  }
  for (const s of [-1,1]) body.fabric([[p(-.006,.014,.033),p(.006,.008,.033)],
    [p(s*.01-.001,.011+s*.023,.034),p(s*.01+.001,.011+s*.023,.034)]],s>0 ? '#b23929' : '#284b4f');
  body.oval(p(0,.011,.036),[.0046,.0046,.003],'#f6cc6a');
}
