import { Color, MathUtils } from 'three';
import type { FaceParts } from './FacialExpressions';
import { sculptGuideLocks, sculptHairLock } from './GuideHair';
import { faceDepth, facePatch, faceShapes, sculptBrow, sculptEar, sculptFaceSkin, sculptEye, type FaceShape, type FaceVertex } from './GuideFaces';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';

import { isPocketGuide, POCKET_PALETTES, sculptPocketHead } from './PocketGuideHeadwear';

export const GUIDE_PALETTES = {
  ...POCKET_PALETTES,
  juniper: {
    cloth: '#aa503d', secondary: '#efd1a3', pale: '#f2d5a5', trim: '#d38e59',
    skin: '#dc9e78', blush: '#cb8569', hair: '#8c7462', strand: '#c2a894',
    iris: '#486052', scale: 0.99,
  },
  rowan: {
    cloth: '#4b644c', secondary: '#657857', pale: '#e6c58b', trim: '#c49a5f',
    skin: '#ae7654', blush: '#986045', hair: '#393331', strand: '#55433a',
    iris: '#483827', scale: 1.035,
  },
  mira: {
    cloth: '#75507e', secondary: '#a685aa', pale: '#ead2bb', trim: '#ba8d69',
    skin: '#be876f', blush: '#aa6f5f', hair: '#342d3c', strand: '#53445b',
    iris: '#4d4249', scale: 0.97,
  },
  sable: {
    cloth: '#324c52', secondary: '#485f62', pale: '#e4c990', trim: '#c09254',
    skin: '#ad785c', blush: '#9b674f', hair: '#676767', strand: '#b3a999',
    iris: '#414e46', scale: 1.065,
  },
};
export type GroveGuideId = keyof typeof GUIDE_PALETTES;

/** Cupped blossoms can face out around a hat as well as up from the basket. */
export function bloom(sculpt: GroveFigureSculpt, at: Point, size: number, pigment: string, yaw = 0): void {
  const dx = Math.cos(yaw), dz = Math.sin(yaw);
  const petalTip = new Color(pigment).lerp(new Color('#ffefcb'),.18).getStyle();
  for (let j = 0; j < 5; j++) {
    const angle = j * 2 * Math.PI / 5 + yaw*.43, s = Math.sin(angle), c = Math.cos(angle);
    const tip = .93 + .08*Math.sin(j*9.6+yaw);
    const point = (h: number, w: number, d: number): Point => {
      const u = s*h + c*w, v = c*h-s*w;
      return [at[0]+size*(dx*u+dz*d),at[1]+size*v,at[2]+size*(dx*d-dz*u)];
    };
    sculpt.fabric([
      [point(.08,-.048,0),point(.08,0,.086),point(.08,.048,0)],
      [point(.49,-.338,.117),point(.55,0,.058),point(.49,.338,.117)],
      [point(.78,-.339,.28),point(.77,0,.132),point(.78,.339,.28)],
      [point(tip,-.107,.213),point(tip-.057,0,.125),point(tip,.107,.213)],
    ],j%2 ? petalTip : pigment);
  }
  sculpt.oval([at[0]+dz*size*.13,at[1],at[2]+dx*size*.13],
    [size*.30,size*.28,size*.18],'#d99239',[0,yaw,0]);
  sculpt.oval([at[0]+dz*size*.26,at[1]+size*.04,at[2]+dx*size*.26],
    [size*.188,size*.16,size*.08],'#ffdf85',[0,yaw,0]);
}

export function sculptFace(
  head: GroveFigureSculpt, features: GroveFigureSculpt,
  palette: Pick<typeof GUIDE_PALETTES.rowan, 'skin' | 'blush' | 'hair' | 'strand' | 'iris'>,
  elder = false, freckles = false, shape: FaceShape = elder ? faceShapes.sable : faceShapes.mira,
): FaceParts {
  const rig: FaceVertex[] = [], distant:number[] = [];
  const parts: FaceParts = { brows:[], eyes:[], iris:palette.iris, brow:elder ? palette.strand : palette.hair, eyeSize:shape.eye, freckles,
    lip:0, seam:0, rig, shape, elder, distant };
  sculptFaceSkin(head,palette.skin,shape);
  // Model the outside roll and wet edge of both lips. Each side shares a
  // moving corner with the opening instead of floating over a flat slit.
  const upper: FaceVertex[][] = [], lower: FaceVertex[][] = [], seam: FaceVertex[][] = [];
  const width = shape.lipWidth ?? .042, fullness = shape.fullness ?? 1;
  const rose = new Color(palette.blush).lerp(new Color('#ac4c48'),.37*fullness);
  for (let j=0; j<=20; j++) {
    const u = .999*Math.sin((j/10-1)*Math.PI*.5);
    const x = u*width, arch = (1-u*u)**.78;
    const y = -.114 + u*u*(.0015+(.0033+u*.0014)*(shape.smile ?? .8)) - .0008*arch;
    const z = faceDepth(shape,x,y+.204)+.0025;
    const bow = Math.exp(-(((Math.abs(u)-.28)/.24)**2));
    const lipHeight = (.0033+.0027*bow)*arch*fullness;
    const low = .0077*arch*fullness;
    const depth = .0057*arch;
    upper.push([0,.31,.69,1].map(t=>({
      point:[x,y+t*lipHeight,z+depth*(.74+.39*Math.sin(t*Math.PI))-.003*t*t],
      layer:-1,u,v:t,flex:1,
    })));
    lower.push([0,.3,.64,1].map(t=>({
      point:[x,y-.0014*arch-t*low,z+depth*(.80+.5*Math.sin(t*Math.PI))-.004*t*t],
      layer:-2,u,v:t,flex:1,
    })));
    seam.push([0,.23,.61,1].map(t=>({
      point:[x,y-t*.0014*arch,z+depth*(.74+.06*t-.23*Math.sin(t*Math.PI))],
      layer:2,u,v:t,flex:1,
    })));
  }
  facePatch(features,rig,upper,rose.getStyle(),undefined,distant);
  parts.lip = features.vertexCount;
  facePatch(features,rig,lower,palette.blush,undefined,distant);
  parts.seam = features.vertexCount;
  facePatch(features,rig,seam,'#502028',undefined,distant);
  // Skin rolls from the lip border back into the cheek. Between a round
  // vowel and a broad grin the corners travel nearly two centimetres.
  for (const [i,edge] of [upper,lower].entries()) {
    const skirt = edge.map(row=>{
      const {u,point:[x,y,z]} = row[row.length-1];
      const span = Math.sqrt(1-u*u);
      const xx = x+.019*u;
      const yy = y+(i ? -.022 : .016)*span;
      const zz = faceDepth(shape,xx,yy+.204)-.0043;
      return [0,.34,.71,1].map((t):FaceVertex=>({
        point:[MathUtils.lerp(x,xx,t),MathUtils.lerp(y,yy,t),
          MathUtils.lerp(z,zz,t)+.0014*span*Math.sin(Math.PI*t)],
        u,v:t,layer:7+i,flex:1-t,
      }));
    });
    facePatch(features,rig,skirt,palette.skin,shape,distant);
  }
  for (const side of [-1, 1]) {
    if (shape.sculptedEars) {
      sculptEar(head, side, palette.skin, palette.blush);
    } else {
      head.oval([side * 0.154, 0.159, 0], [0.026, 0.046, 0.023], palette.skin, [0, 0, -side * 0.15]);
      head.oval([side * 0.169, 0.159, 0.014], [0.009, 0.024, 0.011], palette.blush);
    }
    const browStart = features.vertexCount;
    sculptBrow(features, side, .237 + shape.brow, palette.skin, elder, shape.browWeight, shape, rig, distant);
    parts.brows.push([browStart, features.vertexCount]);
    parts.eyes.push(sculptEye(features,side,shape,palette.blush,palette.skin,rig,distant));
  }
  return parts;
}

export function sculptPortrait(id: GroveGuideId, head: GroveFigureSculpt, features: GroveFigureSculpt) {
  const palette = GUIDE_PALETTES[id];
  const elder = id === 'sable';
  const parts = sculptFace(head, features, palette, elder, id === 'juniper' || id === 'tavi' || id === 'ember',
    { ...faceShapes[id], sculptedEars: id !== 'lumen' });
  // Face and ears are the first surfaces in the combined portrait mesh.
  const skinVertices = head.vertexCount;
  head.hairCap(palette.hair, elder ? 1.04 : 1.45, id === 'rowan' ? 1.3 : -0.5, id === 'lumen' ? .9 : 1);
  // Tiny hammered studs at the base of the ear.
  if (id === 'juniper' || id === 'mira' || id === 'ember') {
    for (const side of [-1, 1]) {
      head.oval([side * 0.167, 0.132, 0.024], [0.009, 0.011, 0.008], '#d7a95e');
      head.oval([side * 0.168, 0.134, 0.03], [0.005, 0.006, 0.004], palette.pale);
    }
  }
  if (isPocketGuide(id)) {
    sculptPocketHead[id](head);
  } else if (id === 'juniper') {
    head.oval([0.004, 0.205, -0.135], [0.112, 0.084, 0.085], palette.hair);
    head.oval([0.012, 0.208, -0.177], [0.096, 0.074, 0.063], palette.strand);
    // Lower bun and crown share the silver sweep of the soft waves in GuideCurls.
    head.oval([-0.132, 0.205, 0.072], [0.029, 0.089, 0.029], palette.hair, [0.3, 0.1, -0.23]);
    // The brim lifts on the flower side and dips behind her silver bun.
    const brim: Point[][] = [];
    for (const [radius, y] of [[0.158, 0.352], [0.208, 0.345], [0.272, 0.323], [0.318, 0.297]]) {
      const ring: Point[] = [];
      for (let i = 0; i <= 48; i++) {
        const a = i / 48 * Math.PI * 2;
        const wave = (Math.sin(a) * 0.039 + Math.cos(2 * a - 0.2) * 0.013) * (radius / 0.318) ** 2;
        ring.push([Math.sin(a) * radius, y + wave, Math.cos(a) * radius * 0.88 - 0.018]);
      }
      brim.push(ring);
    }
    head.fabric(brim, '#cb9758');
    // Bind the straw between two interlocking lengths of contrasting wheat.
    // Follow the actual warped brim, including where it tilts above her ear.
    for (const side of [1,-1]) {
      head.fabric(brim[3].map(([x,y,z],i) => {
        const at = (t: number): Point => [x+(brim[2][i][0]-x)*t,
          y+(brim[2][i][1]-y)*t+.0023*side,z+(brim[2][i][2]-z)*t];
        return [at(.11),at(i%2 ? .22 : .42)];
      }),side>0 ? '#fbd58f' : '#a16a3f');
    }
    head.fabric(brim[3].map(([x,y,z])=>[
      [x,y+.006,z],[x*1.012,y,z*1.012],[x,y-.006,z],
    ]),'#a76c3b');
    head.shell([[0.325, 0.18, 0.177], [0.349, 0.178, 0.172], [0.404, 0.15, 0.153], [0.449, 0.103, 0.109],
    [0.458, 0.041, 0.064]], '#bf8d58', [0, 0, -0.015], 0.018, 32);
    head.shell([[.332,.183,.18],[.356,.182,.178],[.381,.169,.169]],'#a04134',[0,0,-.015],.012,36);
    head.shell([[.369,.179,.176],[.375,.177,.175]],'#f3bf79',[0,0,-.015],.012,36);
    // Draped ends follow the rising brim until they clear its outside
    // edge. Both remain attached to the posy as the dancers turn.
    for (const s of [-1,1]) {
      const rows: Point[][] = [];
      for (let i=0; i<=13; i++) {
        const t = i/13, a = .94 + t*(1.21+.12*s);
        const r = .18 + (.188+.023*s)*t;
        const fall = MathUtils.smoothstep(r,.324,.399);
        const y = .382 + .021*Math.sin(4*t) - .025*t - .106*fall;
        rows.push([-1,0,.79,1].map(edge => [
          Math.sin(a)*r + .014*Math.cos(a)*edge,
          y+.005*(1-edge*edge)+edge*.006*t,
          -.018+.88*Math.cos(a)*r-.012*Math.sin(a)*edge,
        ]));
      }
      head.fabric(rows.map(row=>row.slice(0,3)),s>0 ? '#c35040' : '#993728');
      head.fabric(rows.map(row=>row.slice(2)), '#f1b362');
    }
    for (let i = 0; i < 5; i++) {
      const a = .105 + i*.34;
      const point: Point = [Math.sin(a)*.197,.371+Math.sin(a*2)*.014+.006*(i%2),Math.cos(a)*.186-.012];
      const blade = Array.from({length:7},(_,j):Point[] => {
        const t = j/6, curl = .024*t*(i%2 ? -1 : 1);
        const width = .001 + .015*Math.sin(t*Math.PI);
        return [-1,0,1].map(edge => {
          const across = width*edge + curl;
          const r = .192 - .013*t + .017*t*t - .005*edge*edge;
          return [Math.sin(a)*r+Math.cos(a)*across,point[1]+.068*t-.009,Math.cos(a)*r-Math.sin(a)*across-.016];
        });
      });
      head.fabric(blade, i%2 ? '#748555' : '#92a05c');
      bloom(head,point,i===2 ? .050 : i%2 ? .035 : .026,['#ffd288','#d26660','#fff1c8'][i%3],a*.82);
    }
  } else if (id === 'rowan') {
    // The piping follows the flat cap into a soft crown slouched over the left temple.
    const crown: Point[][] = [];
    for (const [y, w, d, shift] of [[0.296, 0.175, 0.172, 0], [0.316, 0.196, 0.185, -0.009],
    [0.354, 0.209, 0.185, -0.029], [0.417, 0.175, 0.158, -0.039], [0.447, 0.103, 0.093, -0.047],
    [0.456, 0, 0, -0.05]]) {
      crown.push(Array.from({ length: 33 }, (_, i): Point => {
        const a = i * Math.PI / 16;
        return [shift + Math.sin(a) * w, y + Math.sin(a) * w * 0.105, Math.cos(a) * d - 0.014];
      }));
    }
    head.fabric(crown, palette.secondary);
    for (const i of [3, 12, 21, 29]) head.stroke(crown.map(row => row[i]), 0.0025, '#85916b');
    head.shell([[0.286, 0.185, 0.181], [0.3, 0.187, 0.184], [0.316, 0.187, 0.184]], palette.cloth);
    head.shell([[.308,.189,.186],[.313,.189,.186]], '#c49a5f');
    head.oval([0, 0.284, 0.123], [0.157, 0.014, 0.097], palette.cloth, [-0.1, 0, 0]);
    head.stroke([
      [0.128, 0.297, 0.109],
      [0.159, 0.373, 0.075],
      [0.166, 0.408, 0.043],
    ], 0.0065, palette.trim);
    // A split feather against the slouch, with one nick on each side.
    for (const edge of [-1,1]) {
      const fan: Point[][] = [];
      for (let j=0; j<=10; j++) {
        const t = j/10;
        const x = .143+.049*t, y=.323+.108*t, z=.103-.071*t;
        const width = edge*(j === (edge>0 ? 6 : 4) ? .38 : 1)*(.001+.019*Math.sin(t*Math.PI));
        fan.push([[x,y,z],[x+width*.46,y+width*.62,z+width*.82]]);
      }
      head.fabric(fan,edge>0 ? '#d2ac65' : '#fae0a3');
    }
    head.oval([.134,.311,.135], [.021,.022,.007], palette.trim, [0,.72,0]);
    head.oval([.138,.311,.139], [.013,.014,.006], '#51634a', [0,.72,0]);
    head.oval([-0.12, 0.177, 0.069], [0.026, 0.073, 0.018], palette.hair, [0.22, 0, -0.26]);
  } else if (id === 'mira') {
    head.oval([0.025, 0.198, -0.12], [0.149, 0.202, 0.088], palette.hair);
    // Dark braided core under the crossings in GuideCurls.
    for (const s of [-1,1]) {
      const plait = Array.from({length:17},(_,i):Point=>{
        const t=i/16, a=t*4.6*Math.PI;
        return [.128+.026*Math.sin(t*2.5)+s*.012*Math.cos(a),.178-.285*t,
          -.038+.164*t+s*.009*Math.sin(a)];
      });
      head.stroke(plait,.018,s===1?'#392a3f':palette.hair);
    }
    const tie: Point = [0.146, -0.095, 0.132];
    for (const side of [-1, 1]) {
      const corner: Point = [tie[0] + side * 0.052, -0.067, 0.142];
      head.fabric([[tie, [tie[0], tie[1] + 0.006, 0.144]], [[corner[0], corner[1] - 0.018, 0.148], corner],
      [[tie[0] + side * 0.019, tie[1] + 0.002, 0.139], tie]], '#a87d9e');
      head.fabric([[tie, [tie[0] + side * 0.008, tie[1], 0.141]], [[tie[0] + side * 0.029, -0.124, 0.146],
      [tie[0] + side * 0.043, -0.131, 0.157]], [[tie[0] + side * 0.022, -0.157, 0.159], [tie[0] + side * 0.035, -0.144, 0.163]]], '#bd96b2');
    }
    head.oval(tie, [0.014, 0.009, 0.016], '#c89fac');
    head.oval([.146,-.095,.148], [.01,.009,.006], '#ecc99b');
    head.stroke([
      [-0.135, 0.238, 0.101],
      [-0.158, 0.312, 0.085],
      [-0.097, 0.391, 0.065],
      [0, 0.424, 0.058],
      [0.099, 0.392, 0.074],
      [0.139, 0.313, 0.091],
    ], 0.011, '#a68ba8');
    head.oval([0.043, 0.321, 0.143], [0.104, 0.037, 0.023], palette.hair, [0, 0.29, -0.28]);
    head.stroke([
      [-0.033, 0.342, 0.145],
      [0.039, 0.332, 0.159],
      [0.103, 0.303, 0.133],
      [0.134, 0.281, 0.102],
    ], 0.0048, palette.strand);
    head.oval([-0.109, 0.292, 0.114], [0.044, 0.079, 0.017], palette.hair, [0, -0.62, -0.57]);
    head.stroke([
      [-0.097, 0.302, 0.133],
      [-0.121, 0.27, 0.115],
      [-0.141, 0.235, 0.081],
    ], 0.0045, palette.strand);
  } else {
    const beard: Point[][] = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      const row: Point[] = [];
      for (let i = 0; i <= 32; i++) {
        const a = (i / 32 - 0.5) * 3.85, front = Math.max(0, Math.cos(a));
        const root = .055 + (1 - front*front)*.128, chin = -.022 + (1 - front)*.101;
        const w = .087 + .066*t + .023*Math.sin(Math.PI*t);
        const d = .091 + .029*t + .033*Math.sin(Math.PI*t);
        const ridge = 1 + .014*Math.cos(a*14 + t*2);
        row.push([Math.sin(a) * w * ridge, chin + (root - chin) * t, 0.016 + Math.cos(a) * d * ridge]);
      }
      beard.push(row);
    }
    // Close the upper lip of the beard against the jaw when viewed in profile.
    beard.push(beard.at(-1)!.map(([x,y,z]) => [x*.86, y+.008, z*.78]));
    head.fabric(beard, '#64605b');
    for (const side of [-1, 1]) {
      sculptHairLock(head, [[side * 0.144, 0.185, 0.031], [side * 0.145, 0.147, 0.075], [side * 0.128, 0.109, 0.113], [side * 0.101, 0.085, 0.134]],
        0.022, palette.hair, palette.strand);
    }
  }
  sculptGuideLocks(id, head, palette.hair, palette.strand);
  return { ...parts, skinVertices };
}
