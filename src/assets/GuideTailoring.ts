import type { GroveFigureSculpt, Point } from './GroveFigureSculpt';
import { GUIDE_PALETTES, type GroveGuideId } from './GroveGuidePortraits';
import { sewMotif } from './WardrobeMotifs';

type ClothSurface = (u: number, fall: number, seam?: number) => Point;
type Section = [height: number, width: number, depth: number];

/** Cut a garment around successive body measurements. The opening sits at the front. */
function cutCloth(sections: Section[], pleats: number, fold: number, opening = 0,
  hem: (angle: number) => number = () => 0): ClothSurface {
  return (u, fall, seam = 0) => {
    const step = Math.min(sections.length - 2, Math.floor(fall * (sections.length - 1)));
    const t = fall * (sections.length - 1) - step;
    const a = sections[step], b = sections[step + 1];
    const gap = opening * (0.22 + fall * 0.78);
    const angle = gap + u * (Math.PI * 2 - gap * 2);
    const drape = Math.cos(angle * pleats + Math.sin(angle * 2.0) * 0.55 + fall * 0.76);
    const radius = 1 + drape * fold * (0.08 + fall * fall * 0.92) + seam;
    const x = Math.sin(angle), z = Math.cos(angle);
    return [
      x * (a[1] + (b[1] - a[1]) * t) * radius,
      a[0] + (b[0] - a[0]) * t + hem(angle) * fall * fall,
      z * (a[2] + (b[2] - a[2]) * t) * radius,
    ];
  };
}

/** Cut once and sew into the triangles actually used to hang the garment.
 * The pleat calculation above describes curved fabric. Re-evaluating it
 * independently on a leaf, braid or thread can hide half the embroidery
 * in a fold, especially when the skirt opens into a turn. */
function sewWrap(body: GroveFigureSculpt, cut: ClothSurface, color: string, edging: string,
  keeper?: GroveGuideId): ClothSurface {
  const levels = keeper ? [0,.125,.25,1/3,.375,.5,.625,2/3,.75,.865,.94,1] : [0,.15,.3,.5,.68,.86,1];
  const spans = keeper ? 64 : 48;
  const grid = levels.map(v => Array.from({length:spans+1}, (_,i)=>cut(i/spans,v)));
  body.fabric(grid, color);
  const fit: ClothSurface = (u,v,seam=.018) => {
    let row=0;
    while(row<levels.length-2 && levels[row+1]<v) row++;
    const column=Math.min(spans-1,Math.floor(spans*u));
    const du=spans*u-column, dv=(v-levels[row])/(levels[row+1]-levels[row]);
    const second=du+dv>1;
    const point=second ? grid[row+1][column+1] : grid[row][column];
    const b=grid[row][column+1], c=grid[row+1][column];
    const wb=second ? 1-dv : du, wc=second ? 1-du : dv, wa=1-wb-wc;
    return [(1+seam)*(point[0]*wa+b[0]*wb+c[0]*wc),
      point[1]*wa+b[1]*wb+c[1]*wc,(1+seam)*(point[2]*wa+b[2]*wb+c[2]*wc)];
  };
  const ribbon = (y:number, width:number, dye:string, arc=0) => {
    body.fabric(Array.from({length:spans+1}, (_,i) => {
      const u=i/spans;
      const t=y-arc*Math.sin(Math.PI*16*u)**2;
      return [fit(u,t),fit(u,t+width)];
    }),dye);
  };
  if (!keeper) {
    ribbon(.956,.019,edging);
    ribbon(.938,.008,edging,.024);
    return fit;
  }
  const {pale}=GUIDE_PALETTES[keeper];
  const long=keeper==='lumen' || keeper==='sable';
  const scallop=keeper==='juniper'||keeper==='mira'||keeper==='ember';
  ribbon(.954,.03,edging);
  ribbon(.923,.009,keeper==='mira' ? '#eec7a0' : pale, scallop ? .025 : 0);
  for (const side of [0,1]) {
    const u=(d:number)=>side ? 1-d : d;
    const edge=(a:number,b:number,dye:string, relief:number) =>
      body.fabric(levels.map(v=>[fit(u(a),v,relief),fit(u(b),v,relief)]),dye);
    edge(0,.012,edging,.027);
    edge(.015,.018,long ? pale : edging,.026);
  }
  // The satin points are sewn along the bias, inside each scallop.
  if (scallop) {
    for(let i=0; i<16; i++) {
      const u=(i+.5)/16;
      body.fabric([[fit(u-.002,.934),fit(u+.002,.934)],
        [fit(u-.006,.925),fit(u+.006,.925)],
        [fit(u-.001,.91),fit(u+.001,.91)]],pale);
    }
  }
  return fit;
}

/** Apron tape lies flat over the shoulder and crosses its mate at the back waist. */
export function sewApronStraps(body: GroveFigureSculpt, color: string) {
  for (const side of [-1, 1]) {
    const path: Point[] = [
      [.09,1.145,.133], [.092,1.166,.137], [.101,1.195,.141], [.111,1.238,.13], [.111,1.279,.093], [.11,1.305,0],
      [0.108, 1.279, -0.086], [0.087, 1.232, -0.131], [0.043, 1.17, -0.145], [-0.019, 1.078, -0.125], [-0.105, 0.93, -0.102],
    ];
    body.fabric(path.map(([x, y, z]) => [[side * (x - 0.015), y, z + 0.002], [side * (x + 0.015), y, z - 0.002]]), color);
  }
}

export function tailorGuideHem(id: GroveGuideId, body: GroveFigureSculpt) {
  const { cloth, trim, pale } = GUIDE_PALETTES[id];
  if (id === 'ferrin') return; // The channel keeper's bib meets two separate wader legs.
  if (id === 'juniper' || id === 'mira' || id === 'ember') {
    const dancer = id === 'mira';
    const walk = (angle: number) => Math.sin(angle * 3 - 0.6) * (dancer ? 0.043 : 0.018);
    const end: Section = dancer ? [0.305, 0.294, 0.184] : id === 'juniper' ? [.328, .257, .197] : [0.35, 0.221, 0.151];
    const petticoat = cutCloth([[0.932, 0.141, 0.109], [0.68, 0.181, 0.134], end], 15, 0.09, 0, walk);
    sewWrap(body, petticoat, dancer ? '#e2c397' : '#e7cfa3', '#c79f70');
    const apron = id === 'juniper';
    const hem = (angle: number) => walk(angle)
      + (apron ? Math.pow(Math.abs(Math.sin(angle * 3 - 0.6)), 1.7) * 0.094 : 0.035 * Math.cos(angle * 2))
      + (dancer ? Math.sin(angle - 0.4) * 0.074 : 0);
    const skirt = cutCloth([[0.948, 0.151, 0.121], [0.746, 0.201, 0.156],
    dancer ? [0.541, 0.272, 0.196] : [0.59, 0.228, 0.166],
    dancer ? [0.416, 0.374, 0.241] : [0.436, 0.267, 0.185]], dancer ? 9 : 7, dancer ? 0.105 : 0.046, id === 'ember' ? 0.48 : 0.045, hem);
    const silk=sewWrap(body, skirt, cloth, dancer ? '#c398b1' : trim, id);
    for(const swap of [0,1]) {
      const frame = (u:number,v:number) => {
        const s=.022+u*(dancer ? .094 : .119);
        return silk(swap ? 1-s : s,.884-v*(dancer ? .31 : .3),.033);
      };
      sewMotif(body, dancer ? 'plume' : 'sprig', frame, {
        stem:trim, leaf:apron ? '#eab183' : dancer ? '#ddadc8' : '#e39454', bloom:pale,
      },!!swap);
    }
    if (apron) {
      // Juniper's pocket shares the pleats of the apron, including its
      // curved seam at the bottom. The pressed petal peeps over its lip.
      const pocket=(u:number,v:number,d=.05)=>silk(.039+u*.087,.29+v*.15,d);
      body.fabric([[pocket(0,0),pocket(.5,0,.11),pocket(1,0)],
        [pocket(0,.8),pocket(.5,.88,.08),pocket(1,.8)],
        [pocket(.23,1),pocket(.5,1.05),pocket(.77,1)]],'#813e38');
      body.stroke([pocket(0,0),pocket(.5,0,.11),pocket(1,0)],.0034,trim);
      const [x,h,z]=pocket(.45,.02,.113);
      body.oval([x,h+.012,z],[.009,.028,.004],'#f9c989',[-.067,.45,-.37]);
      body.oval([x-.006,h+.01,z+.002],[.007,.022,.005],'#df867b',[-.13,.45,.36]);
      body.oval(pocket(.5,.32,.126),[.008,.008,.005],trim,[0,.56,0]);
    }
    if (dancer) {
      // Mira wears the ribbon ring from her journal. Loose ends turn over
      // the folds of the skirt and spread as her dance carries them out.
      body.stroke(Array.from({length:17},(_,i):Point=>{
        const u=Math.sin(i*Math.PI/8)*.039;
        return [.099+u,.923+Math.cos(i*Math.PI/8)*.039,.134-u*.58];
      }),.0056,'#e8af65');
      for(let i=0;i<3;i++) {
        const loop=.017*(1-i);
        const rows:Point[][]=[
          [[.093+loop,.886,.136-loop*.58],[.099+loop,.89,.142-loop*.58],[.105+loop,.886,.136-loop*.58]],
          [[.091+loop,.878,.14-loop*.58],[.098+loop,.879,.147-loop*.58],[.105+loop,.878,.14-loop*.58]],
        ];
        for(let j=0;j<=9;j++) {
          const t=j/9,v=.14+t*(.449-i*.059);
          const u=.119+.019*t+.016*Math.sin(t*7)-i*(.02+.008*t);
          const w=.009+.003*Math.sin(t*5+i);
          rows.push([silk(u-w,v,.057+i*.019),silk(u,v-.019*t**10,.089+i*.019),silk(u+w,v,.057+i*.019)]);
        }
        body.fabric(rows,['#e5919b','#f0c787','#b896d4'][i]);
      }
    }
    return;
  }
  const elder = id === 'sable', glowkeeper = id === 'lumen';
  const base = cutCloth([[0.955, 0.15, 0.122], [0.831, 0.176, 0.141],
  elder || glowkeeper ? [0.391, 0.226, 0.17] : [0.625, 0.19, 0.151]], 8, 0.037);
  const lining=sewWrap(body, base, elder ? '#343b3d' : glowkeeper ? '#383342' : cloth, trim);
  const coat = cutCloth([
    [1.321, 0.079, 0.081], [1.252, 0.203, 0.139], [1.105, 0.224, 0.159],
    [elder || glowkeeper ? 0.813 : 0.93, elder || glowkeeper ? 0.256 : 0.153, elder || glowkeeper ? 0.176 : 0.136],
    [elder ? 0.279 : glowkeeper ? 0.445 : 0.637, elder ? 0.32 : glowkeeper ? 0.29 : 0.223, elder ? 0.203 : 0.168],
  ], elder || glowkeeper ? 7 : 5, 0.065, elder ? 0.69 : glowkeeper ? 0.72 : 0.32,
    angle => 0.023 * Math.cos(angle * 3) - 0.035 * Math.max(0, -Math.cos(angle)));
  const outer=sewWrap(body, coat, glowkeeper ? '#66526e' : cloth, glowkeeper ? '#c6a27e' : trim, id);
  for (const mirror of [false,true]) {
    const page=(u:number,v:number)=>{
      const x=.022 + u*(elder || glowkeeper ? .089 : .108);
      return outer(mirror ? 1-x : x,.918-v*(elder || glowkeeper ? .151 : .218),.028);
    };
    sewMotif(body, glowkeeper ? 'spore' : id==='tavi' ? 'plume' : 'sprig',page,
      {stem:trim,leaf:glowkeeper ? '#a5cfbf' : elder ? '#7bafa1' : '#ecc785',bloom:pale},mirror);
    if(!elder && !glowkeeper) continue;
    // An arc of small glints frames the open front of the star mantle.
    const point=(x:number,y:number)=>lining(mirror ? 1-x : x,y,.036);
    for(let i=0;i<3;i++) {
      const x=.014+i*.027,y=.759+i*.045,d=.013-.002*i;
      const flare=(w:number,dv:number)=>[point(x-d*w,y+dv),point(x+d*w,y+dv)];
      body.fabric([flare(.05,-.043),flare(.28,-.008),flare(1,0),flare(.27,.008),flare(.05,.039)],
        i===1 ? pale : trim);
    }
    body.fabric(Array.from({length:9},(_,i)=>{
      const x=.0001+.012*i, v=.852+.044*Math.sin(i/4*Math.PI);
      return [point(x,v),point(x,v-.011)];
    }),elder ? '#71948e' : '#9b877b');
  }
  if(elder || glowkeeper) {
    // The star above the night hem is reflected in the lantern's glass.
    const star=(w:number,v:number)=>[lining(1-w,v,.049),lining(w,v,.049)];
    body.fabric([star(.001,.601),star(.005,.679),star(.026,.7),
      star(.005,.708),star(.001,.735)],elder ? '#8abeb2' : '#baa7db');
  }
}
