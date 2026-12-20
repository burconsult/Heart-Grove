import { pressFlowers } from './Herbarium';
import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, MeshStandardMaterial, Vector3,
} from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';

const umber = '#4b3027', chestnut = '#75452b', glint = '#a56537';

const scalp = new Vector3(0, 0.214, -0.004);
const bun = new Vector3(0.042, 0.366, -0.236);

/** Flatten each curl against its supporting mass and leave its tip free to turn. */
export class HairSculpt extends GroveFigureSculpt {
  lock(points: Point[], width: number, color: string, ribbon = 0.45, support = scalp, strandColor?: string,
    markLength?: (t: number) => void) {
    const curve = new CatmullRomCurve3(points.map(point => new Vector3(...point)));
    const steps = strandColor ? 16 : 12, sides = 8;
    const positions: number[] = [], indices: number[] = [], shades: number[] = [];
    const fineStrands: Point[][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, origin = curve.getPointAt(t), tangent = curve.getTangentAt(t);
      const radial = origin.clone().sub(support);
      const across = radial.clone().cross(tangent).normalize();
      const outward = tangent.clone().cross(across).normalize();
      const radius = width * (0.016 + 0.984 * Math.sin(Math.PI * (0.16 + 0.84 * t)) ** 0.72);
      // On the brow, the underside grows out of the scalp even where the wave crests.
      const ellipsoid = Math.hypot(radial.x / 0.17, radial.y / 0.209, radial.z / 0.177);
      const root = support === scalp && origin.z > -0.09
        ? Math.min(0.066, Math.max(0, ellipsoid - 1) * 0.185) * (1 - t ** 4) : 0;
      const thickness = radius * (0.19 + ribbon * 0.42);
      for (let j = 0; j < sides; j++) {
        const angle = 2 * Math.PI * j / sides, relief = Math.sin(angle);
        const depth = thickness + (relief < 0 ? root : 0);
        const v = origin.clone()
          .addScaledVector(across, radius * Math.cos(angle))
          .addScaledVector(outward, depth * relief);
        positions.push(v.x, v.y, v.z);
        markLength?.(t);
        const ridge = 0.93 + 0.13 * relief + 0.12 * Math.cos(4 * angle - t * 1.4);
        shades.push(ridge, ridge * 0.99, ridge * 0.965);
        if (i > 0) {
          const a = (i - 1) * sides + j, b = (i - 1) * sides + (j + 1) % sides;
          indices.push(a, b, a + sides, b, b + sides, a + sides);
        }
      }
      if (strandColor) {
        // A fine ridge follows the crest of a large lock and fades before its tapered end.
        const drift = 0.2 * Math.sin(t * 4.6);
        const taper = Math.sin(t * Math.PI) ** 0.8;
        fineStrands.push([-1, 0, 1].map((edge): Point => {
          const offset = drift + 0.12 * taper * edge;
          const rise = thickness * Math.sqrt(1 - offset * offset) + (1 - Math.abs(edge)) * 0.0013 * taper;
          return origin.clone().addScaledVector(across, radius * offset).addScaledVector(outward, rise).toArray();
        }));
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(shades, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    this.append(geometry, color);
    if (strandColor) {
      this.fabric(fineStrands, strandColor);
      if (markLength) {
        for (let side = 0; side < 2; side++) {
          fineStrands.forEach((row, i) => row.forEach(() => markLength(i / steps)));
        }
      }
    }
  }

  crown() {
    const rows: Point[][] = [];
    for (let i = 0; i <= 14; i++) {
      const ring: Point[] = [];
      for (let j = 0; j <= 48; j++) {
        const a = Math.PI * 2 * j / 48, theta = Math.acos(Math.cos(a));
        const ear = Math.exp(-((theta - 1.73) ** 2) / 0.19);
        const hairline = 1.08 + 0.76 * (1 - Math.cos(a)) - ear * 0.41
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
        [side * (0.088 + 0.034 * p), 0.38 - p * 0.02, 0.107 - p * 0.17],
        [side * (0.15 + 0.025 * p), 0.314 - p * 0.057, 0.08 - p * 0.17],
        [side * (0.164 - p * 0.045), 0.252 - p * 0.10, -0.013 - p * 0.155],
      ], 0.032, i % 3 === 1 ? '#59402e' : chestnut, 0.58);
    }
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
  }

  // Narrow ochre binding between the gathered hair and the larger coil behind it.
  hair.oval([0.029,0.348,-0.159],[0.084,0.062,0.059],'#af763c',[-0.48,0.12,-0.13]);
  hair.oval([0.042,0.366,-0.24],[0.103,0.09,0.096],umber,[-0.35,0.1,-0.27]);
  for (let i = 0; i < 7; i++) {
    const wound: Point[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, a = i * Math.PI * 2 / 7 + t * 2.72;
      const ring = 0.061 + 0.047 * Math.sin(Math.PI * t);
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

  // The lower hair turns up into short outward curls. Leave the ear exposed between
  // the front waves and this mass, even in a straight profile.
  const flyaways = new HairSculpt();
  for (const side of [-1, 1]) {
    // Stagger the curls around the nape so the knot reads above the collar from behind.
    for (let i = 0; i < 3; i++) {
      const x = side * (0.036 + 0.046 * i);
      const y = 0.071 + 0.008 * side + 0.012 * i;
      const z = -0.159 + 0.019 * i;
      flyaways.lock([[x, 0.22, z], [x + side * 0.014, y + 0.05, z - 0.027],
        [x + side * 0.021, y, z - 0.044], [x + side * 0.008, y - 0.007, z - 0.073],
        [x - side * 0.014, y + 0.016, z - 0.087], [x, y + 0.028, z - 0.09]],
        0.031, i === 1 ? '#683c29' : chestnut, 0.76);
    }
    flyaways.lock([[side * 0.135, 0.27, -0.063], [side * 0.173, 0.222, -0.116],
      [side * 0.214, 0.239, -0.165], [side * 0.223, 0.266, -0.209],
      [side * 0.201, 0.284, -0.226], [side * 0.184, 0.26, -0.235]], 0.018, '#8a4b2b', 0.62);
    for (let i = 0; i < 4; i++) {
      const f = i / 3, wave = Math.sin(i * 2.1 + side);
      flyaways.lock([
        [side*(0.131-f*0.077),0.272+f*0.012,-0.104-f*0.043],
        [side*(0.155-f*0.078),0.231-f*0.019,-0.141-f*0.027],
        [side*(0.159-f*0.097),0.191-f*0.026,-0.179-f*0.038],
        [side*(0.175-f*0.103),0.176-f*0.03,-0.207-f*0.027],
        [side*(0.188-f*0.103),0.20-f*0.04+0.009*wave,-0.221-f*0.03],
        [side*(0.18-f*0.097),0.218-f*0.037,-0.231-f*0.028],
      ],0.023+0.003*(i%2),[chestnut,'#75462c','#854e2e','#633e2c'][i],0.66);
    }
  }
  // Two strips of the binding trail behind the nape. Width and twist taper independently.
  for (let tail = 0; tail < 2; tail++) {
    const rows: Point[][] = [];
    for (let i = 0; i <= 13; i++) {
      const t = i / 13, wave = Math.sin(t * Math.PI * 2.6 - 0.4 - tail * 1.18);
      const x = 0.040 + t * (0.36 + tail * 0.075);
      const y = 0.313 - t * (0.181 - tail * 0.046) + 0.034 * wave;
      const z = -0.184 - t * (0.196 + tail * 0.04);
      const width = (0.012 + 0.006 * Math.sin(t * Math.PI)) * (1 - 0.93 * t ** 5);
      rows.push([[x,y-width,z-width*wave],[x,y+0.001,z+0.002],[x,y+width,z+width*wave]]);
    }
    flyaways.fabric(rows,tail ? '#edb454' : '#d59040');
  }
  const short = hair.finish('Chestnut crown knot', material);
  const sprig = pressFlowers(flyaways, 'gardener');
  const ends = flyaways.finish('Windblown locks', material);
  short.add(ends);
  const geometry = ends.geometry, positions = geometry.getAttribute('position');
  const offsets = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const free = Math.min(1, Math.max(0, (-positions.getZ(i) - 0.16) / 0.175));
    offsets.set([-0.028 * free * free, 0.042 * free * free, -0.022 * free], i * 3);
  }
  sprig.weights.forEach((t,i) => offsets.set([-.017*t,.008*t,-.034*t], (sprig.start+i)*3));
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [new Float32BufferAttribute(offsets, 3)];
  ends.updateMorphTargets();
  return {
    hair: short,
    updateHair(elapsed: number, movement: number, stride: number) {
      ends.morphTargetInfluences![0] = 0.24 * Math.sin(elapsed * 1.85) + 0.12 * Math.sin(elapsed * 3.7 + 0.5)
        + movement * (0.48 + 0.19 * stride);
    },
  };
}
