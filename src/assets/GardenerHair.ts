import { pressFlowers } from './Herbarium';
import {
  BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Int8BufferAttribute, MathUtils, MeshStandardMaterial, Uint16BufferAttribute, Vector3,
} from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { setSculptDetail } from '../render/SculptDetail';

const umber = '#4b3027', chestnut = '#75452b', glint = '#a56537';

const scalp = new Vector3(0, 0.214, -0.004);
const bun = new Vector3(0.042, 0.366, -0.236);
const lockSides = 8;

/** Flatten each curl against its supporting mass and leave its tip free to turn. */
export class HairSculpt extends GroveFigureSculpt {
  private readonly locks: { start: number; offset: number; axes: Vector3[]; width: number; length: number }[] = [];

  // Flow along the curve of each lock instead of projecting a flat comb over
  // a moving head. Leave the posy, ties and undercoat at (0,0) for plain dye.
  override finish(name: string, material: MeshStandardMaterial, distant = false) {
    const mesh = super.finish(name, material);
    const coords = new Uint16Array(this.vertexCount * 2);
    const flow = new Int8BufferAttribute(this.vertexCount * 3, 3, true);
    for (const { start, axes, width, length } of this.locks) {
      const phase = start * .618034 % 1;
      for (const [i, tangent] of axes.entries()) {
        const t = i / (axes.length - 1);
        const drift = .075 * Math.sin(4.6*t + phase);
        for (let j = 0; j < lockSides; j++) {
          const offset = 2 * (start + i * lockSides + j);
          coords[offset] = 65535 * (.12 + phase*.76 + width * (Math.cos(j*2*Math.PI/lockSides) + drift) * 1.32);
          coords[offset + 1] = 65535 * (.02 + t * Math.min(.96, length*.85));
          flow.setXYZ(offset / 2, tangent.x, tangent.y, tangent.z);
        }
      }
    }
    mesh.geometry.setAttribute('uv', new Uint16BufferAttribute(coords, 2, true));
    mesh.geometry.setAttribute('combFlow', flow);
    if (distant) this.simplifyLocks(mesh.geometry);
    return mesh;
  }

  // Coarser rings keep each curl intact at a distance. Merging neighbouring
  // strands would mix their comb directions and leave holes in the beard.
  private simplifyLocks(geometry:BufferGeometry) {
    const index=geometry.index!;
    const distant:number[]=[];
    let cursor=0;
    for(const {start,offset,axes} of this.locks) {
      while(cursor<offset) distant.push(index.getX(cursor++));
      const rings=axes.length-1, steps=Math.ceil(rings/3);
      for(let i=1;i<=steps;i++) {
        const base=start+lockSides*Math.round(rings*(i-1)/steps);
        const next=start+lockSides*Math.round(rings*i/steps);
        for(let j=0;j<lockSides;j+=2) {
          const k=(j+2)%lockSides;
          distant.push(base+j,base+k,next+j, base+k,next+k,next+j);
        }
      }
      cursor=offset+rings*lockSides*6;
    }
    while(cursor<index.count) distant.push(index.getX(cursor++));
    setSculptDetail(geometry,distant);
  }

  lock(points: Point[], width: number, color: string, ribbon = 0.45, support = scalp, strandColor?: string,
    markLength?: (t: number) => void) {
    const curve = new CatmullRomCurve3(points.map(point => new Vector3(...point)));
    curve.arcLengthDivisions = Math.max(40, points.length*9);
    const length = curve.getLength();
    const steps = MathUtils.clamp(Math.ceil(length*26 + points.length*.6), 8, 16), sides = lockSides;
    const axes: Vector3[] = [];
    this.locks.push({ start:this.vertexCount, offset:this.indexCount, axes, width, length });
    const positions: number[] = [], indices: number[] = [], shades: number[] = [];
    const pigment = new Color(color), glint = strandColor ? new Color(strandColor) : pigment;
    let frame: Vector3 | undefined;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, origin = curve.getPointAt(t), tangent = curve.getTangentAt(t);
      axes.push(tangent);
      const radial = origin.clone().sub(support);
      const across = radial.clone().cross(tangent).normalize();
      // Carry the previous cross section through tight turns. A lock pointing
      // out of the scalp can otherwise twist 180 degrees in one ring.
      if (frame) {
        frame.addScaledVector(tangent,-frame.dot(tangent)).normalize();
        const ring = tangent.clone().cross(frame);
        const twist = Math.atan2(across.dot(ring),across.dot(frame));
        across.copy(frame).applyAxisAngle(tangent,MathUtils.clamp(twist,-.57,.57));
      }
      frame = across;
      const outward = tangent.clone().cross(across).normalize();
      // Fine at both ends. A blunt root reads like a cut tube over the
      // crown or under the chin during a turn.
      const swell = Math.sin(Math.PI * (.16 + .84*t)) ** .72;
      const radius = width * (.016 + .984 * swell * MathUtils.smoothstep(t,0,.18));
      // On the brow, the underside grows out of the scalp even where the wave crests.
      const ellipsoid = Math.hypot(radial.x / 0.17, radial.y / 0.209, radial.z / 0.177);
      const root = support === scalp && origin.z > -0.09
        ? Math.min(.061, Math.max(0, ellipsoid - 1) * .185) * (1 - t ** 4)
          * MathUtils.smoothstep(outward.dot(radial),.01,.13) * MathUtils.smoothstep(t,0,.22) : 0;
      const thickness = radius * (0.19 + ribbon * 0.42);
      for (let j = 0; j < sides; j++) {
        const angle = 2 * Math.PI * j / sides, relief = Math.sin(angle);
        const depth = thickness + (relief < 0 ? root : 0);
        const v = origin.clone()
          .addScaledVector(across, radius * Math.cos(angle))
          .addScaledVector(outward, depth * relief);
        positions.push(v.x, v.y, v.z);
        markLength?.(t);
        // Colour the crest of the same surface. The old separate stripe
        // lifted off on curls and sparkled at conversation distance.
        const ridge = (.83 + .26 * relief + .09 * Math.cos(4 * angle - t * 1.4)) *
          (1 - .33 * Math.exp(-22*t*t) - .15*t*t);
        const streak = .29 * Math.max(0,relief)**6 * Math.sin(t*Math.PI);
        shades.push(
          ridge * MathUtils.lerp(pigment.r, glint.r, streak),
          ridge * MathUtils.lerp(pigment.g, glint.g, streak) * .99,
          ridge * MathUtils.lerp(pigment.b, glint.b, streak) * .965);
        if (i > 0) {
          const a = (i - 1) * sides + j, b = (i - 1) * sides + (j + 1) % sides;
          indices.push(a, b, a + sides, b, b + sides, a + sides);
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(shades, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    this.append(geometry, '#ffffff');
  }

  crown() {
    const rows: Point[][] = [];
    for (let i = 0; i <= 14; i++) {
      const ring: Point[] = [];
      for (let j = 0; j <= 48; j++) {
        const a = Math.PI * 2 * j / 48, theta = Math.acos(Math.cos(a));
        const ear = Math.exp(-((theta - 1.73) ** 2) / 0.19);
        const hairline = 1.02 + 0.76 * (1 - Math.cos(a)) - ear * 0.41
          + 0.067 * Math.sin(3*a - 0.45) + 0.047 * Math.cos(5*a + 0.4);
        const polar = 0.004 + hairline * i / 14;
        const furrow = 1 + 0.023 * Math.cos(8*a + 1.4*polar + 0.38*Math.sin(3*a));
        ring.push([0.17*Math.sin(polar)*Math.sin(a)*furrow,
          0.214+0.205*Math.cos(polar), -0.006+0.178*Math.sin(polar)*Math.cos(a)*furrow]);
      }
      rows.push(ring);
    }
    this.fabric(rows, umber);
  }
}

export function createGardenerHair(material: MeshStandardMaterial) {
  const hair = new HairSculpt();
  hair.crown();
  // Sweep overlapping locks from an off-centre part, past both temples, and into the knot.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const p = i / 4;
      hair.lock([
        [0.035 - 0.018 * p, 0.41 - p * 0.006, 0.050 - p * 0.124],
        [side * (.088 + .014*p), .38 + .009*p, .107 - p*.178],
        [side * (.15 - .022*p), .314 + .036*p, .08 - p*.176],
        [side * (.172 - .051*p), .251 + .041*p, -.018 - p*.117],
        [side * (.155 - .08*p), .219 + .048*p, -.102 - p*.066],
        [side * (.119 - .093*p), .233 + .045*p, -.158 - p*.023],
        [side * (.077 - .073*p), .281 + .028*p, -.172],
      ], 0.032, i % 3 === 1 ? '#59402e' : chestnut, 0.58);
    }
    const p = (x:number,y:number,z:number):Point=>[side*x,y,z];
    hair.lock([p(.087,.4,.018),p(.144,.342,-.033),p(.143,.307,-.096),
      p(.094,.292,-.161),p(.037,.307,-.183),p(.008,.35,-.168)],
      .028,side>0?'#72422b':'#693b26',.63,scalp,'#905739');
    hair.lock([p(.15,.278,.038),p(.182,.239,-.034),p(.162,.197,-.104),
      p(.12,.201,-.164),p(.09,.223,-.188),p(.052,.244,-.188)],
      .023,'#6b4028',.68);
    hair.lock([p(.159,.234,-.05),p(.17,.198,-.094),p(.138,.179,-.155),
      p(.083,.194,-.195),p(.066,.221,-.194)],.008,'#9b542e',.7);
  }
  // At the back, locks draw up from the nape towards the knot. Their ridges follow
  // the scalp closely so the continuous hair mass reads in silhouette.
  for (let n = -4; n <= 4; n++) {
    const locks: Point[] = [];
    for (let j = 0; j < 8; j++) {
      const t = j / 7, polar = 2.48 - t * 1.79;
      const a = Math.PI + n * 0.228 * (1 - t * 0.59) + 0.25 * t * t;
      locks.push([Math.sin(a) * Math.sin(polar) * 0.18, 0.214 + Math.cos(polar) * 0.216, Math.cos(a) * Math.sin(polar) * 0.187]);
    }
    hair.lock(locks, 0.018 + (n % 2 === 0 ? 0.009 : 0), n % 3 ? '#573a2b' : '#715035', 0.48);
  }
  // The part rises above the brow, then opens into two unequal swept wings.
  // Offset their curled tips from the scalp to leave a little daylight in profile.
  hair.lock([[0.019,0.374,0.097],[-0.015,0.445,0.102],[-0.072,0.445,0.111],[-0.123,0.391,0.133],
    [-0.158,0.328,0.116],[-0.196,0.302,0.10],[-0.204,0.33,0.079]],0.033,chestnut,0.70,scalp,'#945d39');
  hair.lock([[-0.002,0.394,0.105],[-0.047,0.452,0.109],[-0.086,0.421,0.129],[-0.113,0.368,0.147],
    [-0.161,0.319,0.135],[-0.185,0.332,0.119]],0.016,glint,0.65);
  hair.lock([[0.012,0.372,0.112],[0.045,0.42,0.136],[0.084,0.397,0.161],[0.124,0.338,0.147],
    [0.173,0.297,0.106],[0.192,0.297,0.035],[0.179,0.326,-0.014]],0.037,chestnut,0.67,scalp,'#9b6240');
  hair.lock([[0.024,0.392,0.122],[0.068,0.414,0.153],[0.108,0.362,0.16],[0.149,0.316,0.134],
    [0.182,0.285,0.073],[0.206,0.302,0.016]],0.016,'#935832',0.62);
  hair.lock([[0.002,0.38,0.105],[-0.01,0.358,0.133],[-0.043,0.334,0.149],
    [-0.076,0.312,0.144],[-0.095,0.286,0.142],[-0.088,0.279,0.149]],0.019,'#68402d',0.58,scalp,'#885335');
  // A wave grown out of the off-centre part falls back into the side sweep.
  hair.lock([[.011,.37,.111],[.029,.337,.149],[.063,.313,.163],[.102,.298,.151],
    [.134,.272,.119],[.146,.251,.106]],.028,'#693b27',.56,scalp,'#925632');
  hair.lock([[.017,.386,.109],[.025,.344,.147],[.009,.315,.165],[-.025,.305,.163],
    [-.047,.292,.157],[-.048,.281,.161],[-.036,.279,.165]],.012,'#633821',.58);
  hair.lock([[.064,.375,.148],[.116,.368,.17],[.174,.33,.129],[.206,.334,.088],
    [.22,.36,.068],[.204,.371,.062]],.011,'#985832',.66);
  hair.lock([[-0.076,0.369,0.134],[-0.115,0.324,0.15],[-0.142,0.281,0.138],
    [-0.137,0.239,0.135],[-0.116,0.23,0.14]],0.022,'#71402a');
  hair.lock([[0.096,0.362,0.131],[0.136,0.315,0.132],[0.161,0.281,0.083],
    [0.138,0.242,0.104],[0.145,0.224,0.106]],0.016,'#70412a');
  // Loose forelock at the part, with a narrow sunlit ridge above the brow.
  hair.lock([[0.025, 0.382, 0.104], [0.011, 0.452, 0.114], [-0.033, 0.475, 0.12],
    [-0.065, 0.457, 0.131], [-0.071, 0.428, 0.14]], 0.014, '#693b25', 0.63, scalp, glint);
  hair.lock([[0.055, 0.403, 0.115], [0.06, 0.45, 0.076], [0.093, 0.459, 0.048],
    [0.12, 0.432, 0.029]], 0.011, '#854526');
  // The temple locks curl in front of the ears. Tuck their ends close to the cheek.
  for (const side of [-1, 1]) {
    hair.lock([[side * 0.144, 0.31, 0.091], [side * 0.16, 0.269, 0.077],
      [side * 0.157, 0.232, 0.064], [side * 0.149, 0.197, 0.055],
      [side * 0.152, 0.181, 0.061], [side * 0.157, 0.186, 0.072]], 0.018, chestnut, 0.64);
    const p = (x:number,y:number,z:number):Point=>[side*x,y,z];
    hair.lock([p(.103,.334,.119),p(.152,.283,.127),p(.164,.232,.088),
      p(.159,.199,.068),p(.139,.175+.008*side,.082),p(.139,.19+.008*side,.099)],
      .013,'#774427',.67,scalp,'#a86b39');
    hair.lock([p(.129,.314,.102),p(.18,.274,.056),p(.184,.226,-.011),
      p(.17,.197,-.045),p(.168,.177,-.069),p(.182,.169,-.096)],.017,'#704229',.7);
    // A brass seed with a drop of sea glass, the same setting as the bow.
    hair.oval(p(.17,.135,.018),[.008,.008,.009],'#dc9848');
    hair.oval(p(.174,.124,.019),[.006,.011,.008],'#edc76f');
    hair.oval(p(.178,.123,.022),[.004,.008,.005],'#4a9f91');
    hair.oval(p(.181,.126,.024),[.002,.0026,.002],'#fff7c1');
  }
  hair.lock([[.012,.362,.128],[-.023,.376,.155],[-.079,.347,.157],[-.103,.319,.159],
    [-.129,.302,.135],[-.132,.314,.117]],.023,'#633924',.56,scalp,'#995c30');
  hair.lock([[.021,.378,.116],[.04,.355,.158],[.083,.327,.171],[.142,.299,.144],
    [.162,.303,.125],[.164,.321,.119]],.009,'#94552f',.68);

  // Narrow ochre binding between the gathered hair and the larger coil behind it.
  hair.oval([0.029,0.348,-0.159],[0.084,0.062,0.059],'#af763c',[-0.48,0.12,-0.13]);
  hair.oval([0.042,0.366,-0.24],[0.103,0.09,0.096],umber,[-0.35,0.1,-0.27]);
  for (let i = 0; i < 7; i++) {
    const wound: Point[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, a = i * Math.PI * 2 / 7 + t * (2.65 + .25*Math.sin(i*2));
      const ring = 0.061 + (0.046 + .012*Math.sin(i*4)) * Math.sin(Math.PI * t);
      wound.push([0.04 + Math.cos(a) * ring, 0.29 + t * 0.156 + 0.009 * Math.sin(a * 2),
        -0.222 + Math.sin(a) * ring - 0.032 * Math.sin(t * Math.PI)]);
    }
    hair.lock(wound, 0.028 + (i % 3) * 0.003, [chestnut,'#935b35','#663c28'][i % 3], 0.76, bun);
  }
  hair.lock([[0.009,0.397,-0.302],[-0.031,0.435,-0.294],[-0.026,0.458,-0.242],
    [0.017,0.469,-0.234],[0.052,0.451,-0.259]],0.024,glint,0.62,bun);
  hair.lock([[0.096,0.369,-0.282],[0.144,0.365,-0.272],[0.15,0.342,-0.302],
    [0.128,0.319,-0.332],[0.10,0.325,-0.343]],0.023,chestnut,0.62,bun);
  hair.lock([[-0.017,0.327,-0.287],[-0.053,0.307,-0.297],[-0.063,0.276,-0.276],
    [-0.03,0.276,-0.251]],0.019,'#91542f',0.62,bun);
  hair.lock([[.111,.382,-.303],[.112,.431,-.352],[.054,.477,-.331],[.008,.476,-.305],
    [-.004,.462,-.281]],.011,'#75462d',.65,bun);
  hair.lock([[-.028,.373,-.335],[-.067,.337,-.323],[-.046,.302,-.349],[.014,.315,-.359],
    [.041,.342,-.359]],.012,'#8f4e2b',.68,bun);


  // Hold both tails under the knot with two loops of folded bias tape. The
  // strip rolls away from the viewer then back into the same gold binding.
  const knot = new Vector3(.067,.264,-.298);
  for (const side of [-1,1]) {
    const loop: Point[][] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i/10, a = Math.PI*t;
      const span = Math.sin(a);
      const x = knot.x + side*(side > 0 ? .093 : .082)*span;
      const y = knot.y + Math.sin(2*a)*.022 + span*(side > 0 ? .013 : -.007);
      const z = knot.z - .023*span + .012*Math.sin(2*a);
      const width = .006 + .012*span;
      loop.push([-1,-.72,0,.72,1].map(edge => [
        x + edge*.006*span*side,
        y + width*edge*Math.cos(a),
        z + width*edge*Math.sin(a) + .004*edge*edge,
      ]));
    }
    hair.fabric(loop.map(row=>row.slice(1,4)),side > 0 ? '#ce802b' : '#daa23f');
    for (const i of [0,3]) hair.fabric(loop.map(row=>row.slice(i,i+2)), '#ffdf92');
  }
  hair.oval([knot.x,knot.y,knot.z],[.021,.023,.023],'#cc832d',[.15,.12,-.21]);
  for (let i=0;i<5;i++) {
    const a=i*2*Math.PI/5+.13;
    hair.oval([knot.x+.015*Math.sin(a),knot.y+.015*Math.cos(a),knot.z-.017],
      [.010,.014,.007], i%2 ? '#ffda86' : '#f6bf63',[0,.21,-a]);
  }
  hair.oval([knot.x,knot.y,knot.z-.023],[.012,.012,.007],'#ffe8a6');
  hair.oval([knot.x,knot.y,knot.z-.028],[.009,.009,.005],'#479a84');
  hair.oval([knot.x-.003,knot.y+.003,knot.z-.032],[.0026,.003,.001],'#ddffff');

  // Short waves fan out from below the binding and roll back in on
  // themselves behind the ears. Keep an uneven edge above the collar.
  const flyaways = new HairSculpt();
  flyaways.lock([[.08,.319,-.142],[.053,.252,-.188],[-.007,.207,-.201],
    [-.027,.153,-.212],[-.001,.113,-.215],[.038,.119,-.226],[.043,.14,-.232]],
    .037,'#5f3928',.72);
  flyaways.lock([[.018,.252,-.164],[-.021,.185,-.197],[-.011,.144,-.223],
    [.025,.129,-.236],[.065,.142,-.235],[.071,.162,-.237]],.015,'#8b4d2e',.68);
  for (const side of [-1, 1]) {
    const p = (x: number,y: number,z: number): Point => [side*x,y+side*(.014-.118*x),z];
    // Broad lower wave sits against the scalp. Its final curl is narrow
    // and drawn out to clear the tip of the next one.
    flyaways.lock([p(.087,.235,-.119),p(.095,.178,-.141),p(.069,.109,-.157),
      p(.021,.088,-.188),p(-.012,.103,-.214),p(-.013,.124,-.224),p(.002,.134,-.226)],
      .036,side > 0 ? '#69412b' : '#67402a',.75);
    flyaways.lock([p(.066,.254,-.13),p(.108,.199,-.145),p(.123,.144,-.156),
      p(.107,.113,-.174),p(.062,.094,-.198),p(.042,.103,-.221),p(.042,.125,-.231)],
      .036,chestnut,.62);
    flyaways.lock([p(.061,.262,-.146),p(.046,.213,-.187),p(.052,.153,-.2),
      p(.078,.127,-.215),p(.108,.137,-.231),p(.118,.164,-.225),p(.102,.173,-.219)],
      .03,side > 0 ? '#74432a' : '#814829',.64);
    flyaways.lock([p(.148,.248,-.05),p(.162,.198,-.091),p(.151,.149,-.126),
      p(.137,.122,-.155),p(.146,.106,-.183),p(.163,.115,-.201),p(.164,.132,-.208)],
      .027,'#573524',.69);
    flyaways.lock([p(.045,.293,-.129),p(.105,.221,-.153),p(.135,.169,-.164),
      p(.164,.157,-.196),p(.196,.183,-.211),p(.203,.207,-.219),p(.189,.218,-.221)],
      .033,chestnut,.62);
    flyaways.lock([p(.038,.251,-.152),p(.066,.209,-.187),p(.114,.182,-.199),
      p(.138,.19,-.214),p(.144,.214,-.222),p(.128,.229,-.221),p(.112,.224,-.224)],
      .025,'#8c4e2e',.68);
    flyaways.lock([p(.135,.27,-.063),p(.173,.203,-.116),p(.195,.199,-.164),
      p(.222,.231+side*.015,-.210),p(.20,.246+side*.019,-.229),p(.18,.231,-.238)],
      .017,'#88482a',.62);
    flyaways.lock([p(.13,.215,-.097),p(.16,.174,-.143),p(.187,.16,-.15),
      p(.21,.17,-.152),p(.217,.19,-.168)],.012,'#a66037',.68);
    flyaways.lock([p(.093,.224,-.157),p(.135,.165,-.199),p(.156,.135,-.229),
      p(.15,.105,-.236),p(.122,.093,-.23),p(.108,.11,-.225)],.009,'#89512e',.65);
    flyaways.lock([p(.12,.211,-.095),p(.164,.181,-.144),p(.183,.143,-.147),
      p(.194,.134,-.172),p(.198,.152,-.185)],.006,'#713c27',.62);
  }
  flyaways.lock([[.012,.243,-.175],[-.044,.196,-.214],[-.042,.14,-.241],
    [.012,.11,-.255],[.071,.134,-.25],[.079,.173,-.247],[.05,.181,-.244]],
    .009,'#97552f',.62);
  // Cut two ribbons on the bias. Their bound edges and little notched ends
  // twist with the silk. The centre crease and each selvage share the pose.
  const tails = flyaways.vertexCount, segments = 16;
  const ties: { t: number; tail: number }[] = [];
  for (let tail = 0; tail < 2; tail++) {
    const rows: Point[][] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const phase = t * Math.PI * 2.23 - tail * 1.9;
      const release = 1 - (1-t)**7;
      const x = knot.x + t * (.293 + tail * .081);
      const y = knot.y - t * (.181 - tail * .062) + (.023+.029*t)*Math.sin(phase)*release;
      const z = knot.z - t * (.117 + tail * .031) - .033*Math.sin(phase+.8)*release;
      const twist = .88*Math.sin(phase-.44) + .33 - .25*tail;
      const width = (.018 + .004*Math.sin(t*Math.PI)) * (1 - .32*t*t);
      rows.push([-1,-.8,0,.8,1].map(edge => {
        const fork = i === segments && edge === 0 ? .014 : 0;
        return [x + edge*width*.28 - fork,
          y + edge*width*Math.cos(twist) + fork*.4, z + edge*width*Math.sin(twist) - .004*(1-edge*edge)];
      }));
    }
    for (const [start,end] of [[0,2],[1,4],[3,5]]) {
      flyaways.fabric(rows.map(row=>row.slice(start,end)),
        start === 1 ? (tail ? '#f3bd54' : '#c4742c') : '#ffde91');
      for (let i = 0; i < 2; i++) for (let j = 0; j <= segments; j++) {
        for (let col=start; col<end; col++) ties.push({t:j/segments, tail});
      }
    }
  }
  const short = hair.finish('Chestnut crown knot', material);
  const sprig = pressFlowers(flyaways, 'gardener');
  const ends = flyaways.finish('Windblown locks', material);
  short.add(ends);
  const geometry = ends.geometry, positions = geometry.getAttribute('position');
  const offsets = new Float32Array(positions.count * 3);
  const wave = new Float32Array(offsets.length);
  for (let i = 0; i < tails; i++) {
    const free = Math.min(1, Math.max(0, (-positions.getZ(i) - 0.16) / 0.175));
    offsets.set([-0.018 * free * free, 0.036 * free * free, -0.022 * free], i * 3);
  }
  ties.forEach(({ t, tail }, i) => {
    const free = t*t, phi = t*5.6 + tail*1.42;
    offsets.set([-.112*free, .16*free, -.167*free], (tails+i)*3);
    wave.set([.019*free*Math.cos(phi), .061*t*Math.sin(phi), .041*t*Math.cos(phi)], (tails+i)*3);
  });
  sprig.weights.forEach((t,i) => offsets.set([-.017*t,.008*t,-.034*t], (sprig.start+i)*3));
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [offsets,wave].map(points=>new Float32BufferAttribute(points, 3));
  geometry.computeBoundingSphere();
  ends.updateMorphTargets();
  return {
    hair: short,
    updateHair(elapsed: number, movement: number, stride: number) {
      ends.morphTargetInfluences![0] = .17 * Math.sin(elapsed * 1.85) + .08 * Math.sin(elapsed * 3.7 + .5)
        + movement * (.53 + .11 * stride);
      ends.morphTargetInfluences![1] = (.48 + .26*movement) * Math.sin(elapsed * 3.22 - .37) + .21*stride*movement;
    },
  };
}
