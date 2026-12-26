import { sculptHairLock } from './GuideHair';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';

export const POCKET_PALETTES = {
  ferrin: {
    cloth: '#477679', secondary: '#deb887', pale: '#f2d8a7', trim: '#bd985f',
    skin: '#b98563', blush: '#a06e56', hair: '#995536', strand: '#c27b47',
    iris: '#476865', scale: 1.045,
  },
  ember: {
    cloth: '#994e3b', secondary: '#b75f40', pale: '#f1b579', trim: '#d99c4e',
    skin: '#a77153', blush: '#85513f', hair: '#452e29', strand: '#774936',
    iris: '#755237', scale: 0.995,
  },
  lumen: {
    cloth: '#485954', secondary: '#665379', pale: '#dbcc9e', trim: '#c7a17c',
    skin: '#b39278', blush: '#906f62', hair: '#594a52', strand: '#897775',
    iris: '#4c6555', scale: 1.03,
  },
  tavi: {
    cloth: '#71623f', secondary: '#7c8055', pale: '#f1cf92', trim: '#c79858',
    skin: '#976047', blush: '#764632', hair: '#393131', strand: '#664a3e',
    iris: '#473e34', scale: 0.98,
  },
};

export type PocketGuideId = keyof typeof POCKET_PALETTES;
export function isPocketGuide(id: string): id is PocketGuideId { return Object.hasOwn(POCKET_PALETTES, id); }

function ferrinCurls(head: GroveFigureSculpt) {
  const { hair } = POCKET_PALETTES.ferrin;
  // The swept cowlick arches above the skull. Give it a supporting mass,
  // so the sky cannot peek through the part on a low camera angle.
  head.oval([0,.373,-.018], [.151,.087,.138], hair);
  // The loose waves flow around this core and into the nape in GuideCurls.
  sculptHairLock(head, [[-0.122, 0.346, 0.074], [-0.092, 0.410, 0.10], [0.008, 0.448, 0.063],
  [0.097, 0.426, 0.012], [0.111, 0.369, -0.035]], 0.044, '#ad693e', '#d6955b');

}

function emberBraids(head: GroveFigureSculpt) {
  const { hair } = POCKET_PALETTES.ember;
  head.oval([-.027,.27,-.151],[.118,.122,.101],hair);
  // A brass sprig pins the coiled braid at the back.
  for (const s of [-1,1]) head.oval([s*.165,.125,.012],[.01,.016,.009],'#dfb36f');
  head.stroke([[.018,.169,-.212],[.021,.18,-.251],[.03,.202,-.27],
    [.043,.239,-.268],[.06,.269,-.244],[.077,.275,-.207]],.004,'#e7b968');
  for (const [x,y,z] of [[.029,.194,-.264],[.04,.219,-.271],[.052,.242,-.267]]) {
    head.oval([x+.015,y+.002,z+.002],[.019,.008,.006],'#db813a',[.02,-.37,.4]);
    head.oval([x-.009,y+.01,z-.004],[.008,.015,.006],'#f6c266',[0,-.22,.44]);
  }
  head.stroke([[-0.159, 0.252, 0.069], [-0.126, 0.333, 0.099], [-0.067, 0.386, 0.084],
  [0.002, 0.405, 0.068], [0.081, 0.377, 0.087], [0.14, 0.319, 0.084], [0.157, 0.255, 0.068]], 0.012, '#c66646');
  head.oval([0.133, 0.334, 0.084], [0.047, 0.014, 0.014], '#e0ae73', [0.4, 0, 0.47]);
}

function lumenHood(head: GroveFigureSculpt) {
  const rows: Point[][] = [];
  // Model the complete opening, crown and tapering nape around the actual face.
  for (const [w, h, cy, z] of [[0.178, 0.212, 0.181, 0.091], [0.205, 0.249, 0.19, 0.027],
  [0.203, 0.25, 0.19, -0.105], [.178,.215,.2,-.16], [0.151, 0.186, 0.22, -0.19],
  [0.035, 0.066, 0.276, -0.254], [0.01, 0.014, 0.235, -0.286]]) {
    const row: Point[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = i / 40 * 2 * Math.PI, top = Math.cos(a);
      const fold = Math.cos(a*9+z*7) + .38*Math.cos(a*14-.42);
      const gather = 1 + fold*(.016-.123*z);
      row.push([Math.sin(a)*w*gather*(1-Math.max(top,0)*.12), cy + h*top*gather, z+top*.026]);
    }
    rows.push(row);
  }
  head.fabric(rows, '#4e455d');
  // Three curved, bound seams gather into a hanging seed at the nape.
  for (const i of [11,20,29]) {
    const a = Math.PI*i/20;
    head.fabric(rows.map((row,j) => {
      const [x,y,z] = row[i];
      const stitch = (width: number): Point => [
        x+.003*Math.sin(a)+width*Math.cos(a), y+.003*Math.cos(a)-width*Math.sin(a),
        z-.004*j/rows.length,
      ];
      return [stitch(-.0025),stitch(.0025)];
    }),'#90778a');
    // Small pairs of embroidered seed leaves follow each fold of the
    // cloth, with the stem disappearing into the brass cap at the back.
    for (let j=1;j<=4;j++){
      const [x,y,z] = rows[j][i], [dx,dy,dz] = rows[j+1][i];
      const edge=Math.hypot(dx-x,dy-y,dz-z);
      const size=Math.min(.014,edge*.2);
      const leaf=(u:number,v:number,h:number):Point=>[
        x+(dx-x)*u+size*v*Math.cos(a)+h*Math.sin(a),
        y+(dy-y)*u-size*v*Math.sin(a)+h*Math.cos(a),
        z+(dz-z)*u-.004*j/4-h*.61,
      ];
      for (const s of [-1,1]) {
        const t=.46+s*.115, step=size/edge;
        head.fabric([
          [leaf(t,.04*s,.003),leaf(t,-.03*s,.003)],
          [leaf(t-step*.17,.96*s,.004),leaf(t-step*.83,.58*s,.004)],
          [leaf(t-step*1.02,1.4*s,.004),leaf(t-step*1.11,1.35*s,.004)],
        ],s<0?'#bd9080':'#dbba89');
      }
    }
  }
  head.oval([0,.235,-.286],[.016,.02,.019], '#cca26f');
  head.stroke([[0,.235,-.298],[0,.208,-.298],[0,.179,-.281]], .003, '#dfb67c');
  head.shell([[.139,.002,.002],[.158,.014,.014],[.172,.015,.015],[.183,.008,.008]],
    '#95bdb2',[0,0,-.28],.033,10);
  head.shell([[.172,.016,.016],[.18,.013,.013],[.183,.005,.005]], '#e7c48c',[0,0,-.28],.035,10);
  // A mushroom-like rain brim shelters the hood and turns up at the temple.
  const brim: Point[][] = [];
  for (const [r, y] of [[0, 0.474], [0.126, 0.456], [0.217, 0.393], [0.288, 0.314], [0.294, 0.299], [0.208, 0.322], [0.156, 0.336]]) {
    const row: Point[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = i * Math.PI / 24, tilt = (Math.sin(a) * 0.033 + Math.cos(a) * 0.019) * r / 0.294;
      row.push([Math.sin(a) * r, y + tilt, Math.cos(a) * r * 0.91 - 0.021]);
    }
    brim.push(row);
  }
  head.fabric(brim.slice(0, 5), '#79628a');
  head.fabric(brim.slice(4), '#c7ab89');
  // Pairs of spore spots pick out a broken rim. Follow the two pitches
  // of the hood so the outer spots never sink behind its steepest fold.
  const crown = (angle: number, radius: number, lift: number): Point => {
    const y = radius < .217 ? .456 - .063 * (radius - .126) / .091 : .393 - .079 * (radius - .217) / .071;
    const tilt = (Math.sin(angle)*.033 + Math.cos(angle)*.019) * radius/.294;
    return [Math.sin(angle)*radius, y + tilt + lift, Math.cos(angle)*radius*.91 - .021];
  };
  for (const [a, r, size] of [[.35,.245,.018], [.55,.261,.008], [.84,.182,.012], [1.11,.255,.014],
    [.1,.21,.006],[.195,.167,.009],[.65,.213,.007],[1.37,.221,.006],[-.16,.224,.006],[-.97,.215,.009],
    [-.29,.195,.014],[-.45,.255,.007],[-.72,.232,.021],[-1.18,.258,.011],[-1.41,.169,.012],
    [2.27,.245,.017],[2.48,.259,.008],[2.92,.176,.014],[-2.65,.245,.019],[-2.26,.261,.009],[-1.97,.186,.012]]) {
    const patch: Point[][] = [];
    for (const v of [-1, -.82, -.45, 0, .45, .82, 1]) {
      patch.push([-1, 0, 1].map(u => {
        const radius = r + v * size * 0.78, angle = a + u * Math.sqrt(Math.max(0, 1 - v * v)) * size / r;
        return crown(angle, radius, .002 + .003 * (1 - u*u) * (1 - v*v));
      }));
    }
    head.fabric(patch, size > .014 ? '#b9d5bc' : '#edd6a7');
  }
  head.fabric(brim[3].map((_, i) => {
    const a = i * Math.PI/24;
    const at = .275 + (i % 2 ? .004 : -.004);
    return [crown(a, at, .003), crown(a, at + .004, .003)];
  }), '#ae93ac');
  head.fabric(brim[4].map(([x,y,z]) => [
    [x,y+.006,z],[x*1.015,y,z*1.015],[x,y-.005,z],
  ]),'#f6bc79');
  // Mushroom gills meet the actual underside of the tilted brim. Their
  // ridges grow deeper towards the centre and pick up the sky below.
  for (let i = 0; i < 48; i+=2) {
    const a = i * Math.PI / 24;
    head.fabric(brim.slice(4).map((ring,j) => {
      const [x,y,z] = ring[i];
      const width = .004+j*.003;
      return [[x+width*Math.cos(a),y-.001,z-width*Math.sin(a)],
        [x,y-.003-.006*j,z],[x-width*Math.cos(a),y-.001,z+width*Math.sin(a)]];
    }),i%4 ? '#a67e6a' : '#d8b395');
  }
  head.stroke(rows[0], 0.008, '#a49ab0');
  for (const side of [-1, 1]) {
    head.stroke([[side * 0.12, 0.341, 0.103], [side * 0.137, 0.298, 0.09], [side * 0.145, 0.235, 0.082]], 0.011, '#8d7a77');
  }
}

function taviGoggles(head: GroveFigureSculpt) {
  const leather = '#694339', binding = '#9f7654';
  head.shell([[0.278, 0.176, 0.165], [0.308, 0.184, 0.179], [0.385, 0.167, 0.155],
  [0.426, 0.118, 0.121], [0.442, 0.048, 0.052]], leather, [0, 0, -0.007], 0.018, 32);
  head.shell([[.302,.19,.185], [.338,.188,.184]], '#443735', [0,0,-.007], 0, 32);
  head.shell([[.332,.19,.186],[.338,.189,.185]], binding, [0,0,-.007], 0, 32);
  // Waxed leather panels are joined by four raised seams. Use the same
  // pitches as the helmet so the stitches hold on the steepest part.
  for (let i=0; i<4; i++) {
    const a = Math.PI*(.25+.5*i);
    const seam: Point[][] = [];
    for (const [y,w,d] of [[.337,.179,.17],[.385,.167,.155],[.426,.118,.121],[.442,.048,.052],[.443,.005,.005]]) {
      const x = Math.sin(a)*w*1.023, z = Math.cos(a)*d*1.023-.007;
      seam.push([-1,0,1].map(t => [
        x+.003*t*Math.cos(a), y+.0025*(1-t*t), z-.003*t*Math.sin(a),
      ]));
    }
    head.fabric(seam, '#b77e4d');
  }
  head.shell([[.441,.025,.025],[.45,.019,.019],[.453,.008,.008]], '#955f43',[0,0,-.007],0,10);
  // Buckle and tongue on the adjustable rear goggle strap.
  head.stroke([[-.023,.30,-.194],[-.032,.305,-.193],[-.03,.337,-.193],[-.02,.341,-.194],
    [.024,.341,-.194],[.03,.334,-.193],[.03,.305,-.193],[.022,.30,-.194],[-.023,.30,-.194]],
    .0044,'#c9884e');
  head.oval([.018,.32,-.198],[.019,.0035,.004],'#ffc677');
  for (const side of [-1, 1]) {
    // Raise the pad and its binding together, clear of the ear rim.
    const pad = .272;
    head.oval([side*.158,pad,-.014], [.037,.066,.062], leather, [.08,0,side*.08]);
    head.stroke([[side*.142,.217,.015],[side*.16,.244,.02],[side*.172,.298,.028]], .007, binding);
    const ear = (x: number, r: number) => Array.from({length:17}, (_,i): Point => {
      const a = Math.PI*i/8;
      return [side*(x-.004*Math.cos(a)),pad+Math.cos(a)*r*1.14,-.014+Math.sin(a)*r];
    });
    head.fabric([ear(.183,.05),ear(.19,.046),ear(.191,.041)], '#ab7150');
    head.fabric([ear(.196,.025),ear(.2,.021),ear(.2,.017)], '#d29352');
    head.oval([side*.201,pad,-.014],[.005,.012,.011],'#775446');
    // Rolled brass lip and dark gasket around a curved sky-coloured lens.
    const lens = (x: number, y: number, z: number): Point =>
      [side * .067 + .96*x + side*.28*z, .313 + y - side*.06*x, .161 - side*.28*x + .96*z];
    const ring = (radius: number, z: number) => Array.from({length:21}, (_, i) => {
      const a = Math.PI*i/10;
      return lens(Math.cos(a)*radius, Math.sin(a)*radius*.83, z);
    });
    head.fabric([ring(.056,-.021),ring(.066,.006),ring(.064,.02)], '#955e39');
    head.fabric([ring(.064,.02),ring(.059,.028),ring(.051,.028)], '#dfaa61');
    head.fabric([ring(.051,.028),ring(.048,.025)], '#342a27');
    head.fabric([ring(.048,.025),ring(.036,.032),ring(.001,.037)], '#327388');
    head.fabric(Array.from({length:10}, (_, i) => {
      const x = i/9 - .5;
      return [lens(.066*x,-.028 + .036*x*x,.033),
        lens(.066*x,-.022 + .012*x*x,.035)];
    }), '#68adbe');
    head.oval(lens(-.01,.014,.036), [.023,.005,.004], '#d0efe7', [0,side*.28,-.45]);
    head.oval(lens(.018,.018,.034), [.005,.005,.003], '#f8e7bf');
    head.oval(lens(side*.058, 0,.028), [.004,.005,.004], '#f3cf82');
  }
  head.stroke([[-0.022, 0.313, 0.178], [0, 0.326, 0.183], [0.022, 0.313, 0.178]], 0.009, binding);
  head.oval([0.055, 0.269, 0.131], [0.083, 0.026, 0.022], '#45352e', [0.22, 0.15, -0.17]);
}

export const sculptPocketHead = { ferrin: ferrinCurls, ember: emberBraids, lumen: lumenHood, tavi: taviGoggles };

/** A single wind-scored flight feather from Tavi's returning flock. */
export function giftFeather() {
  const feather = new GroveFigureSculpt();
  const shaft: Point[] = [];
  const edges: Point[][] = [[], []];
  for (let i = 0; i <= 20; i++) {
    const t = i/20;
    const width = Math.sin(Math.PI*t)**.65 * .025;
    const x = .105*t - .028*Math.sin(t*5.3);
    const y = .17*t - .047*t*t;
    const z = -.037*t*t;
    shaft.push([x,y,z]);
    edges[0].push([x-width, y+width*.67,z-.006]);
    const notch = [4,7,12,18].includes(i) ? .44 : 1;
    edges[1].push([x+width*notch,y-width*.71*notch,z+.003]);
  }
  for (const [i,edge] of edges.entries()) {
    const strip = edge.map((v,j) => [shaft[j],v]);
    feather.fabric(strip.slice(0,14), i ? '#479290' : '#8bd3ca');
    feather.fabric(strip.slice(13,17), i ? '#dd9753' : '#ffc470');
    feather.fabric(strip.slice(16), '#ffefbe');
  }
  feather.stroke(shaft, .0022, '#f6dfac');
  return feather;
}
