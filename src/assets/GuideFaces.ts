import { BufferGeometry, Color, Float32BufferAttribute, MathUtils } from 'three';
import type { GroveFigureSculpt, Point } from './GroveFigureSculpt';

/** Proportions of the lower face relative to the shared eye and hair attachment points. */
export interface FaceShape {
  jaw: number;
  cheeks: number;
  nose: number;
  eye: number;
  brow: number;
  noseProjection?: number;
  chinProjection?: number;
  browWeight?: number;
  smile?: number;
  sculptedEars?: boolean;
  laughLines?: boolean;
  eyeWidth?: number;
  slant?: number;
  lash?: number;
  lipWidth?: number;
  fullness?: number;
  noseHeight?: number;
  browArc?: number;
}

export const faceShapes = {
  juniper: { jaw: .95, cheeks: 1.08, nose: .9, eye: 1.05, brow: .003, browWeight: 1.02, smile: 1.04, laughLines: true,
    eyeWidth: .038, slant: .0014, lash: 1.12, lipWidth: .045, fullness: .91, browArc: 1.18 },
  rowan: { jaw: 1.09, cheeks: .98, nose: 1.16, eye: .94, brow: -.003, browWeight: 1.32, smile: .76,
    eyeWidth: .037, slant: .0036, lash: .68, lipWidth: .043, fullness: .79, browArc: .68, noseHeight: -.003 },
  mira: { jaw: .86, cheeks: .99, nose: .92, eye: 1.09, brow: .006, browWeight: .95, smile: .93,
    eyeWidth: .040, slant: .0066, lash: 1.27, lipWidth: .041, fullness: 1.05, browArc: 1.14 },
  sable: { jaw: 1.18, cheeks: 1.04, nose: 1.28, eye: .91, brow: -.005, browWeight: 1.38, smile: .51, laughLines: true,
    eyeWidth: .036, slant: -.0014, lash: .73, lipWidth: .042, fullness: .71, browArc: .92, noseHeight: -.005 },
  ferrin: { jaw: 1.16, cheeks: 1.08, nose: 1.19, eye: .96, brow: -.003, browWeight: 1.32, smile: .73,
    eyeWidth: .037, slant: .001, lash: .77, lipWidth: .047, fullness: .88, browArc: .72 },
  ember: { jaw: .91, cheeks: 1.10, nose: 1.01, eye: 1.11, brow: .006, browWeight: 1.14, smile: 1.09,
    eyeWidth: .038, slant: .0043, lash: 1.19, lipWidth: .044, fullness: 1.12, browArc: 1.23 },
  lumen: { jaw: .93, cheeks: 1.00, nose: 1.06, eye: 1.06, brow: -.001, browWeight: 1.01, smile: .54,
    eyeWidth: .037, slant: .0013, lash: 1.04, lipWidth: .039, fullness: .91, browArc: .85, noseHeight: -.002 },
  tavi: { jaw: .88, cheeks: 1.06, nose: .9, eye: 1.21, brow: .006, browWeight: 1.08, smile: .99,
    eyeWidth: .036, slant: .0028, lash: 1.02, lipWidth: .041, fullness: 1.03, noseHeight: .003 },
} satisfies Record<string, FaceShape>;

const headSections: [number, number, number, number][] = [
  [0, .023, .039, .031], [.026, .076, .087, .024], [.065, .109, .112, .015],
  [0.1, 0.125, 0.126, 0.013], [0.14, 0.141, 0.14, 0.005], [0.183, 0.153, 0.148, 0],
  [0.22, 0.156, 0.147, 0], [0.245, 0.155, 0.147, 0], [0.31, 0.143, 0.128, 0],
  [0.357, 0.111, 0.098, 0], [0.39, 0.051, 0.049, 0], [0.395, 0.003, 0.003, 0],
];

/** A shape-preserving tangent keeps the planes of the jaw without bands between sections. */
function sectionTangent(i: number, axis: number): number {
  const current = headSections[i], previous = headSections[i - 1], next = headSections[i + 1];
  const left = previous && (current[axis] - previous[axis]) / (current[0] - previous[0]);
  const right = next && (next[axis] - current[axis]) / (next[0] - current[0]);
  if (left === undefined) return right!;
  if (right === undefined) return left;
  return left * right > 0 ? 2 * left * right / (left + right) : 0;
}

function sectionRadius(i: number, axis: number, t: number): number {
  const a = headSections[i], b = headSections[i + 1];
  if (!b) return a[axis];
  const rise = b[0] - a[0];
  const s = 1 - t;
  return s * s * (1 + 2 * t) * a[axis] + t * t * (3 - 2 * t) * b[axis]
    + rise * s * t * (s * sectionTangent(i, axis) - t * sectionTangent(i + 1, axis));
}

/** Ring samples shared by the skull and the moving eyelids and lips. */
function profile(shape: FaceShape, section: number, t: number) {
  const a = headSections[section], b = headSections[Math.min(headSections.length - 1, section + 1)];
  const y = MathUtils.lerp(a[0], b[0], t);
  const jaw = (shape.jaw-1)*Math.exp(-((y-.061)**2)/.004);
  const cheeks = (shape.cheeks-1)*Math.exp(-((y-.15)**2)/.002);
  return { y, radius: sectionRadius(section,1,t)*(1+jaw+cheeks),
    depth: sectionRadius(section,2,t), center: sectionRadius(section,3,t) };
}

function surface(shape: FaceShape, row: ReturnType<typeof profile>, x: number, cosine: number) {
  const {y, center, depth} = row;
  const front = Math.max(0,cosine);
  const feature = (cx: number, cy: number, rx: number, ry: number) =>
    Math.exp(-(((Math.abs(x)-cx)/rx)**2 + ((y-cy)/ry)**2))*front;
  const tipY = .146 + (shape.noseHeight ?? 0);
  const cheek = feature(.087,.151,.043,.032);
  const socket = feature(.065,.203,.046,.024);
  const arch = feature(.068,.233,.049,.019);
  const chin = feature(0,.048,.059,.029);
  const bridge = feature(0,.174,.020,.042);
  const tip = feature(0,tipY,.020*shape.nose,.017);
  const wing = feature(.018*shape.nose,tipY-.006,.011,.0095);
  const nostril = feature(.014*shape.nose,tipY-.012,.0057,.0039);
  const relief = shape.noseProjection ?? .004;
  const lip = feature(0,.091,.043,.017);
  const dimple = feature(.047,.096,.013,.013);
  const philtrum = feature(.007,.115,.004,.012);
  const crease = shape.laughLines ? feature(.047 - (y-.11)*.39,.109,.005,.018) : 0;
  const eyeCrease = shape.laughLines ? feature(.103,.178+8*(Math.abs(x)-.103)**2,.019,.0048) : 0;
  const hollow = feature(.066,.218,.041,.016);
  const z = center + depth*cosine + .011*cheek - .004*dimple - .009*socket + .006*arch
    + (.007+(shape.chinProjection ?? .001))*chin + (.013+relief*.24)*bridge
    + (.023+relief*.65)*tip + (.011+relief*.22)*wing - .003*nostril
    + .0015*philtrum - .004*lip - .001*crease;
  const warm = cheek*.35 + tip*.24 + feature(.07,.19,.04,.017)*.08;
  const shade = .90 + front*.10 + .065*chin + .077*tip - .15*socket - .55*nostril
    - .14*hollow - .2*dimple - .14*crease - .21*eyeCrease - .16*feature(0,.126,.026,.007)
    - .17*feature(0,.068,.029,.007) - .22*MathUtils.smoothstep(y,.24,.31);
  return { z, warm, shade };
}

/** Depth at a front attachment point in head coordinates. */
function sampleSkin(shape: FaceShape, x: number, y: number) {
  let section = 0;
  while (section < headSections.length-2 && headSections[section+1][0] < y) section++;
  const row = profile(shape,section,(y-headSections[section][0])/(headSections[section+1][0]-headSections[section][0]));
  return surface(shape,row,x,Math.sqrt(Math.max(0,1-(x/row.radius)**2)));
}

export function faceDepth(shape: FaceShape, x: number, y: number) {
  return sampleSkin(shape,x,y).z;
}

/** A continuous face. Spend the most samples on the moving lids, nose and jaw,
 * while the section under the cap needs just enough to round out the profile. */
export function sculptFaceSkin(head: GroveFigureSculpt, skin: string, shape: FaceShape) {
  const geometry = new BufferGeometry();
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const base = new Color(skin), tint = new Color();
  const width = 68;
  const subdivisions = [4,5,6,9,9,6,5,5,3,3,2];
  let row = 0;
  for (let section=0; section<subdivisions.length; section++) {
    const segments = subdivisions[section];
    const last = section === subdivisions.length-1;
    for (let i=0; i<segments+(last ? 1 : 0); i++,row++) {
      const ring = profile(shape,section,i/segments);
      for (let col=0; col<width; col++) {
        const around = 2*Math.PI*col/width;
        const angle = around-.59*Math.sin(around);
        const x = Math.sin(angle)*ring.radius;
        const {z,warm,shade} = surface(shape,ring,x,Math.cos(angle));
        positions.push(x,ring.y,z);
        tint.copy(base).multiplyScalar(shade);
        colors.push(tint.r*(1+warm*.42),tint.g*(1-warm*.7),tint.b*(1-warm*.34));
        if (row) {
          const a = (row-1)*width+col, b = (row-1)*width+(col+1)%width;
          indices.push(a,b,a+width,b,b+width,a+width);
        }
      }
    }
  }
  const last = (row-1)*width;
  for (let i=1; i<width-1; i++) indices.push(0,i+1,i,last,last+i,last+i+1);
  geometry.setAttribute('position', new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  head.append(geometry,'#ffffff');
}

/** The rolled ear rim surrounds a recessed concha and narrows into a soft lobe. */
export function sculptEar(head: GroveFigureSculpt, side: number, skin: string, blush: string) {
  const rings = [[0.025, 0.161], [0.45, 0.173], [0.70, 0.186], [0.84, 0.188], [1, 0.177], [0.65, 0.138]];
  const rows = rings.map(([radius, extent]) => Array.from({ length: 25 }, (_, i): Point => {
    const angle = Math.PI * 2 * i / 24, vertical = Math.sin(angle);
    return [
      side * (extent - .008 + radius * (0.008 * vertical - 0.008 * Math.cos(angle))),
      0.163 + radius * 0.04 * vertical,
      0.003 + radius * (0.031 * Math.cos(angle) * (1 + 0.23 * vertical) - 0.011 * vertical),
    ];
  }));
  head.fabric(rows.slice(0, 3), blush);
  head.fabric(rows.slice(2), skin);
  head.stroke([[side * 0.172, 0.145, 0.005], [side * 0.175, 0.16, -0.008],
    [side * 0.180, 0.175, -0.009], [side * 0.179, 0.182, 0.001]], 0.0035, skin);
  head.oval([side * 0.172, 0.153, 0.018], [0.007, 0.009, 0.006], skin);
}

/** The first two coordinates stay attached to the painted surface, the
 * third tags the feature and the last fades its movement into the skin. */
export interface FaceVertex {
  point: Point;
  u: number;
  v: number;
  layer: number;
  flex: number;
  shut?: Point;
}

/** Most of a face is one-sided. Share every curved strip with the next row
 * instead of paying for a second copy of every expression underneath it. */
export function facePatch(features: GroveFigureSculpt, rig: FaceVertex[], rows: FaceVertex[][], tone: string,
  skin?: FaceShape, distant?: number[]) {
  const width = rows[0].length, height = rows.length;
  const indices: number[] = [], positions: number[] = [];
  const center = rows[Math.floor(height/2)];
  const forward = (rows[height-1][0].point[0]-rows[0][0].point[0])
    * (center[width-1].point[1]-center[0].point[1]) > 0;
  for (const row of rows) for (const p of row) {
    positions.push(...p.point);
    rig.push(p);
  }
  const connect = (target:number[], base:number, across:number, down:number) => {
    const at = (i:number,j:number) => base +
      Math.round(i*(height-1)/down)*width + Math.round(j*(width-1)/across);
    for (let i=1; i<=down; i++) for (let j=1; j<=across; j++) {
      const a=at(i-1,j-1), b=at(i-1,j), c=at(i,j-1), d=at(i,j);
      if (forward) target.push(a,c,b,b,c,d);
      else target.push(a,b,c,b,d,c);
    }
  };
  connect(indices,0,width-1,height-1);
  // An eye is a few pixels wide at ten metres. Preserve both corners
  // and its centre line. Neither rim can merge with the moving iris.
  if (distant && height>4 && rows[0][0].layer!==6) {
    connect(distant,features.vertexCount,width>3 ? 2 : 1,6);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const n = geometry.getAttribute('normal');
  // The whole first and last columns of the cornea collapse into a point.
  // Give their unused corners the same normal as the adjacent columns.
  if (rows[0][0].layer===1) {
    for (const [edge,near] of [[0,width],[(height-1)*width,(height-2)*width]]) {
      for (let i=0;i<width;i++) n.setXYZ(edge+i,n.getX(near+i),n.getY(near+i),n.getZ(near+i));
    }
  }
  if (skin) {
    // Sample the face's own pigment and slope at the outer edge. The
    // moving inner roll transitions into that exact surface at the seam.
    const tint: number[] = [];
    for (let i=0;i<n.count;i++) {
      const x=positions[3*i], y=positions[3*i+1]+.204;
      const {z,shade,warm} = sampleSkin(skin,x,y);
      const roll = .18*rows[Math.floor(i/width)][i%width].flex;
      const ax = (z-faceDepth(skin,x+.0015,y))/.0015 + roll*n.getX(i);
      const ay = (z-faceDepth(skin,x,y+.0015))/.0015 + roll*n.getY(i);
      const az = 1+roll*n.getZ(i), length = Math.hypot(ax,ay,az);
      n.setXYZ(i,ax/length,ay/length,az/length);
      tint.push(shade*(1+warm*.42),shade*(1-warm*.7),shade*(1-warm*.34));
    }
    geometry.setAttribute('color',new Float32BufferAttribute(tint,3));
  }
  features.append(geometry,tone);
}

/** Arch and feather the brow over the forehead. Its inner edge sinks into
 * the upper socket, with a narrower lifted tail over the temple. */
export function sculptBrow(features: GroveFigureSculpt, side: number, height: number, color: string, elder: boolean,
  weight = 1, shape: FaceShape = faceShapes.juniper, rig: FaceVertex[] = [], distant?:number[]) {
  const thickness = (elder ? .0091 : .0072)*weight;
  const rows: FaceVertex[][] = [];
  for (let i=0; i<=15; i++) {
    const t = i/15, arch = Math.sin(Math.PI*(t**1.21));
    const x = side*(.025+.088*t);
    const y = height-.204 + .0024 + .012*(shape.browArc ?? 1)*arch + t*(elder ? -.007 : -.0045);
    const taper = (.08+.92*Math.sin(Math.PI*t)**.41)*(1.36-.89*t);
    rows.push([-1,-.42,.12,.64,1].map(v=>{
      const across = x+side*.0016*v*taper;
      const h = y+v*thickness*taper;
      const z = faceDepth(shape,across,h+.204);
      return {point:[across,h,z+.00085+.0036*(1-v*v)*taper],layer:0,u:t,v,flex:1};
    }));
  }
  facePatch(features,rig,rows,color,shape,distant);
}

export interface Eyelid {
  white: number;
  lid: number;
  lower: number;
  end: number;
}

/** Each upper and lower lid has its own rim and volume, with a crease that
 * opens up when the eye shuts. The two shells close on the same curved line. */
export function sculptEye(features: GroveFigureSculpt, side: number, shape: FaceShape, blush: string,
  skin = blush, rig: FaceVertex[] = [], distant?:number[]): Eyelid {
  const span = shape.eyeWidth ?? .0375, slant = shape.slant ?? .003;
  const lash = shape.lash ?? 1;
  const white = features.vertexCount;
  const opening: FaceVertex[][] = [], upper: FaceVertex[][] = [], lower: FaceVertex[][] = [];
  const ink: FaceVertex[][] = [], water: FaceVertex[][] = [];
  // Move more samples towards the tear duct and the outer junction.
  for (let i=0; i<=22; i++) {
    // Join the upper and lower rolls exactly at the terminal vertices.
    const u = Math.sin((i/22-.5)*Math.PI);
    const arch = (1-u*u)**.89, x = (.065+u*span)*side;
    const line = slant*u;
    const shut = line - .0045*arch;
    const depth = .151*Math.sqrt(1-(x/.162)**2)+.0035;
    const dome = .0081*arch;
    const top = line + shape.eye*(.0184-.0018*u)*arch;
    const bottom = line - shape.eye*(.0146+.0018*u)*arch;
    const seam: Point = [x,shut,depth+dome*.91];
    opening.push([-1,-.64,-.29,.025,.37,.72,1].map(v=>({
      point:[x,line+(v>0 ? top-line : line-bottom)*v,depth+dome*(1-v*v)],
      shut:seam, u, v, layer:1, flex:1,
    })));
    for (const sign of [-1,1]) {
      const up = sign === 1;
      const y = up ? top : bottom;
      const intoCheek = line + sign*(up ? .034 : .0255)*arch**.76;
      const endX = x+.010*side*u;
      const endZ = faceDepth(shape,endX,.204+intoCheek)-.004;
      const edge = (t: number, startY: number, startZ: number): Point => [
        x+(endX-x)*t,
        MathUtils.lerp(startY,intoCheek,t),
        MathUtils.lerp(startZ,endZ,t) + Math.sin(Math.PI*t)*(.0016+.0014*arch),
      ];
      const fold = up ? [0,.26,.52,.78,1] : [0,.33,.67,1];
      (up ? upper : lower).push(fold.map(t=>({
        point: edge(t,y,depth+.0001), shut:edge(t,shut,seam[2]+.0001),
        u,v:t,layer:up ? 3 : 4,flex:1-t,
      })));
    }
    const taper = (.025+.975*arch**.47)*(.95+.35*u);
    ink.push([-.001,.0022,.0044].map((h,j)=>({
      point: [x,top+h*taper*lash,depth+.0022+.0008*(j===1 ? 1 : 0)],
      shut: [x,shut+h*taper*lash*.85,seam[2]+.0022+.0008*(j===1 ? 1 : 0)],
      u,v:j/2,layer:5,flex:1,
    })));
    water.push([0,-.0026].map((h,j)=>({
      point:[x,bottom+h*taper,depth+.0011],
      shut:[x,shut+h*taper,seam[2]+.0011],
      u,v:j,layer:6,flex:1,
    })));
  }
  facePatch(features,rig,opening,'#fff4e7',undefined,distant);
  const lid = features.vertexCount;
  facePatch(features,rig,upper,skin,shape,distant);
  facePatch(features,rig,ink,'#382027',undefined,distant);
  // A tapered brush flick turns up beyond the corner. Its base is the last
  // part of the moving lash line, so the point never detaches on a blink.
  if (lash > .8) for (const j of [17,19]) {
    const mid = ink[j][1];
    const center = (a: Point,b: Point): Point => [a[0],MathUtils.lerp(a[1],b[1],.33),a[2]];
    const base = ink[j].map(s=>({...s,point:center(s.point,mid.point),shut:center(s.shut!,mid.shut!)}));
    const flick = [base];
    for (const t of [.38,.74,1]) {
      flick.push(base.map((sample,k)=>{
        const x = sample.point[0] + side*(j===17 ? .0053 : .0073)*lash*t;
        const y = slant + (j===17 ? .0114 : .0052)*shape.eye + k*.0001;
        const z = faceDepth(shape,x,y+.204)+.0009;
        const pull = (p: Point,goal=y): Point => [
          x,MathUtils.lerp(p[1],goal,t)-.00065*Math.sin(t*Math.PI),
          MathUtils.lerp(p[2],z,t)+.0017*Math.sin(t*Math.PI),
        ];
        return {...sample,point:pull(sample.point),shut:pull(sample.shut,slant+(j===17?.0048:.003)+k*.0001),flex:1-t};
      }));
    }
    facePatch(features,rig,flick,'#382027');
  }
  const lowerStart = features.vertexCount;
  facePatch(features,rig,lower,skin,shape,distant);
  facePatch(features,rig,water,blush,shape);
  return { white, lid, lower:lowerStart, end:features.vertexCount };
}
