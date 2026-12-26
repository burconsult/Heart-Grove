import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial, Raycaster, SRGBColorSpace, TextureLoader, Vector3, Vector4,
  type Texture,
  type Object3D,
} from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { travelResponse, travellingCloth } from './TravellingCloth';
import { createCapeSpark } from './CapeSpark';
import { createBotanistSatchel } from './GardenerSatchel';
import { characterPaint } from './CharacterPaint';
import { actorLight } from './ActorLight';
import { sculptDetail } from '../render/SculptDetail';
import mantlePatternUrl from './GardenerMantle.svg?url';

export interface CostumeMotion {
  /** Signed local yaw rate, surge and vertical speed, normalized to ±1. */
  turn: number;
  acceleration: number;
  vertical?: number;
  /** Contact and dance envelopes are continuous weights from zero to one. */
  airborne: number;
  sprint?: number;
  landing?: number;
  twirl?: number;
}

const saffron = new Color('#d98935');
let mantlePattern: Promise<Texture | null> | undefined;

function loadMantlePattern(): Promise<Texture | null> {
  // All gardeners share the decoded print. A failed request leaves their dyed wool visible.
  mantlePattern ??= new TextureLoader().loadAsync(mantlePatternUrl).then(texture => {
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    // V increases from the pinned neckline to the free hem.
    texture.flipY = false;
    return texture;
  }).catch(() => {
    mantlePattern = undefined;
    return null;
  });
  return mantlePattern;
}

const panels = 68, rows = 26;

/** One continuous open-front mantle. Its neckline wraps the clavicles, then the two
 * leading edges sweep around the arms, with a shorter return behind the specimen bag. */
function cutTravellersCape() {
  const positions: number[] = [], colors: number[] = [], triangles: number[] = [];
  const stitches: number[] = [], shoulders: number[] = [];
  const color = new Color();

  for (let r = 0; r <= rows + 1; r++) {
    const t = Math.min(1, r / rows);
    const roll = r > rows ? 0.0045 : 0;
    const shoulder = 1 - Math.exp(-18 * t);
    const open = Math.min(1, Math.max(0, (t - 0.07) / 0.49));
    const skirt = open * open * (3 - 2 * open);
    // The leading edges cross at the upper chest before falling to either side of the arms.
    const opening = Math.min(1, t / .505);
    const drape = opening * opening * (3 - 2 * opening);
    const startAngle = -3.57 + 1.93 * drape;
    const endAngle = 3.74 - 2.36 * drape;

    for (let i = 0; i <= panels; i++) {
      const u = i / panels;
      const angle = startAngle + u * (endAngle - startAngle);
      const wing = (1 - u) ** 1.4;
      const back = (Math.cos(angle) + 1) * 0.5;
      const bagSide = Math.max(0, (u - 0.56) / 0.44);
      const cutaway = bagSide * bagSide * (3 - 2 * bagSide) * skirt;
      const fold = Math.cos(u * 33 + 1.9 * t + 0.72 * Math.sin(8.7 * u - 2.2 * t));
      // A broad diagonal fold runs down from the fastened shoulder into the free skirt.
      const bias = (u - (0.62 - 0.38 * t)) / 0.112;
      const biasFold = Math.exp(-bias * bias) - 0.55 * Math.exp(-((bias + 0.92) ** 2) * 2.6);
      const relief = fold * (0.006 * shoulder + 0.037 * t * t) + biasFold * 0.10 * shoulder * t;

      const hem = 0.913 - 0.056 * wing - 0.080 * bagSide + 0.033 * Math.cos(u * 22 - 0.58) + 0.016 * Math.cos(u * 38 + 0.7);
      const width = 0.102 + 0.169 * shoulder + 0.073 * t + relief - roll;
      // The outer lap travels in front of the buttoned underlap where the two panels cross.
      const upperLap = Math.max(0, 1 - 4 * t) * u ** 8;
      const depth = 0.089 + 0.076 * shoulder + 0.083 * t + relief - roll + 0.023 * upperLap;
      const flaredSkirt = Math.max(0, (t - 0.56) / 0.44) ** 2;
      let x = Math.sin(angle) * width - wing * .118 * t * t
        - cutaway * .139 * MathUtils.smoothstep(t,.33,.61) + bagSide * flaredSkirt * .197;
      const backOfBag = Math.min(1, Math.max(0, (x + 0.02) / 0.14));
      const bagContact = skirt * Math.min(1, Math.max(0, (0.91 - t) / 0.18)) * backOfBag * backOfBag;
      const freeZ = -Math.cos(angle) * depth - back * (0.023 * shoulder + 0.156 * t * t)
        - wing * .071 * t + .055*cutaway - .086*(2*u-1)**2*MathUtils.smoothstep(t,.28,.63);
      // At the hip the bag hangs on the outside, pressing this side of the fabric towards the coat.
      let z = freeZ + Math.max(0, -0.098 - freeZ) * bagContact;
      const y = 0.049 - hem * t - 0.021 * shoulder * Math.sin(angle) ** 2 + 0.018 * t * fold + roll;
      // Fit the outside of the cloth along rays from the spine. Adjacent threads keep the
      // same outward direction even when the leading edge passes over the centre of the arm.
      const armY = -0.055 - y;
      if (armY > -.04 && armY < .46) {
        const centre = 0.175 + 0.20 * MathUtils.clamp(armY, 0, 0.29);
        const taper = 1 - MathUtils.smoothstep(armY, .211, .46);
        // Keep a little ease over the shoulder seam, where the cloth
        // blends from the anchored collar into the raised arm.
        const ease = .009 * (1-MathUtils.smoothstep(armY,.01,.12));
        const radius = (.098+ease) * taper * Math.min(1, .59 + (armY + .04) * 6.4);
        const distance = Math.hypot(x, z - 0.012);
        const nx = x / distance, nz = (z - 0.012) / distance;
        const chord = radius * radius - (centre * nz) ** 2;
        if (chord > -.007) {
          const outer = centre * Math.abs(nx) + Math.sqrt(.5*(chord + Math.sqrt(chord*chord+.000009)));
          const pull = Math.max(0, outer - distance) * MathUtils.smoothstep(chord,-.007,.004);
          x += nx * pull;
          z += nz * pull;
        }
      }
      // Cut the top of each sleeve with a rounded crown. The extra height
      // folds out above the shoulder when she raises her hand to dance.
      const crown = Math.exp(-(((Math.abs(x)-.192)/.076)**2 + ((y+.042)/.052)**2 + ((z+.011)/.103)**2));
      positions.push(x, y+.027*crown, z);
      // Fabric on the upper sleeve follows the rotating arm, fading back into the anchored
      // neckline, body and free hem. This also keeps the cuff clear during a wave.
      const xFromArm = Math.abs(x) - 0.175 - MathUtils.clamp(armY, 0, 0.32) * 0.18;
      const nearArm = 1 - MathUtils.smoothstep(Math.hypot(xFromArm, z - 0.005), 0.108, 0.22);
      const weight = nearArm * MathUtils.smoothstep(armY, -0.035, 0.045)
        * (1 - MathUtils.smoothstep(armY, 0.265, 0.57));
      shoulders.push(x < 0 ? weight : 0, x > 0 ? weight : 0);
      stitches.push(u, r > rows ? 0.993 : t);
      // The folded hood and satchel cast contact shade even on low settings.
      const hoodShade = Math.exp(-(((u-.495)/.108)**2 + ((t-.164)/.149)**2));
      const bagShade = Math.exp(-(((u-.728)/.111)**2 + ((t-.554)/.19)**2));
      const occlusion = ((r > rows ? 0.58 : 0.82) + 0.21 * fold * (0.24 + 0.76 * t) + 0.055 * wing)
        * (1-.56*hoodShade-.48*bagShade);
      color.setRGB(occlusion, occlusion * (0.96 + 0.04 * t), occlusion * (0.88 + 0.09 * t));
      colors.push(color.r, color.g, color.b);
      if (r && i) {
        const d = r * (panels + 1) + i, b = d - panels - 1;
        triangles.push(b - 1, b, d - 1, b, d, d - 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('shoulderWeights', new Float32BufferAttribute(shoulders, 2));
  geometry.setAttribute('uv', new Float32BufferAttribute(stitches, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += .56;
  return geometry;
}

/** The little branches are inlaid in the last folded panel. Sample along
 * the same dart lines so the threads stay visible around the curved sides. */
function embroiderHood(cowl:GroveFigureSculpt, rows:Point[][], mid:number) {
  const stitch=(at:number,depth:number,lift=.003):Point=>{
    const left=Math.floor(at),u=at-left;
    const row=depth<0 ? 7 : 8, v=depth<0 ? depth+1 : depth;
    const a=rows[row][left],b=rows[row][left+1],c=rows[row+1][left],d=rows[row+1][left+1];
    const mix=(k:number)=>u+v<1 ? a[k]*(1-u-v)+b[k]*u+c[k]*v : b[k]*(1-v)+c[k]*(1-u)+d[k]*(u+v-1);
    return [mix(0),mix(1),mix(2)-lift];
  };
  for(const side of [-1,1]) {
    cowl.stroke(Array.from({length:10},(_,i)=>stitch(mid+side*i*.94,.51-.032*i)),.00155,'#f8d491');
    for(let i=0;i<4;i++) {
      const s=mid+side*(1+i*1.93);
      for(const dir of [-1,1]) {
        const base=.49-i*.058;
        const h=dir<0 ? -.62 : .38;
        const u=s+side*(dir<0 ? 0 : .52);
        cowl.fabric([[stitch(u,base),stitch(u+.09*side,base)],
          [stitch(u+side*.31,base+h*.64),stitch(u+side*.83,base+h*.32)],
          [stitch(u+side*1.23,base+h),stitch(u+side*1.3,base+h)]],
        dir<0 ? '#ffce79' : '#f2ae57');
      }
    }
  }
  cowl.fabric([[stitch(mid-.03,-.52),stitch(mid+.03,-.52)],
    [stitch(mid-.67,.39),stitch(mid+.67,.39)],
    [stitch(mid-.034,.76),stitch(mid+.034,.76)]],'#ffda8b');
  // A run of hand stitching on the top turnback.
  for(let i=2;i<mid*2-2;i++) {
    const a=rows[4][i], b=rows[4][i+1];
    const p=(t:number,y:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])+y,a[2]+t*(b[2]-a[2])-.005];
    cowl.fabric([[p(.13,-.002),p(.75,-.003)],[p(.21,-.005),p(.84,-.006)]],'#ffd995');
  }
}

/** Sew the hood rolled down, with a dark lining and two offset folds across the back. */
function foldedHood(material: MeshStandardMaterial, cloth: Mesh) {
  const cowl = new GroveFigureSculpt(), sides = 36;
  const folds: Point[][] = Array.from({ length: 8 }, () => []);
  for (let i = 0; i <= sides; i++) {
    const a = i * Math.PI * 2 / sides, back = (1 - Math.cos(a)) / 2;
    const twist = Math.sin(a) * 0.021;
    const front = 1 - back;
    const side = Math.abs(Math.sin(a));
    const gathers = Math.cos(a * 3.0 - 0.8) + 0.35 * Math.cos(a * 6.0);
    for (const [r, [x, z, y, drop]] of [
      [0.081, 0.078, 0.027, 0.022], [0.106, 0.10, 0.078, 0.01],
      [0.135, 0.129, 0.088, -0.025], [0.15, 0.157, 0.049, 0.01],
      [0.145, 0.141, 0.024, 0.048], [0.184, 0.178, -0.007, 0.083],
      [0.173, 0.157, -0.016, 0.12], [0.195, 0.197, -0.027, 0.2],
    ].entries()) {
      const hem = r / 7;
      const fall = 0.037 * front ** 3 + 0.028 * side ** 2 * hem + 0.012 * gathers * hem;
      const frontTuck = 0.044 * front ** 3 * hem ** 2;
      folds[r].push([Math.sin(a) * (x + hem * 0.009 * gathers), y - drop * back ** 3 + twist - fall,
      Math.cos(a) * (z + 0.011 * hem * gathers) - 0.02 * back - frontTuck]);
    }
  }
  const colors = ['#583322', '#814222', '#d2984e', '#b5783a', '#784125', '#c98d4c', '#884525', '#bc7b35'];
  const panel = new BufferGeometry(), positions: number[] = [], tint: number[] = [], indices: number[] = [];
  for (const [r, fold] of folds.entries()) {
    const shade = new Color(colors[r]);
    for (let i = 0; i < sides; i++) {
      positions.push(...fold[i]);
      const dye = 0.94 + 0.055 * Math.cos(4 * i * Math.PI / sides + r * 0.7);
      tint.push(shade.r * dye, shade.g * dye, shade.b * dye);
      if (r) {
        const a = (r - 1) * sides + i, b = (r - 1) * sides + (i + 1) % sides;
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  panel.setAttribute('position', new Float32BufferAttribute(positions, 3));
  panel.setAttribute('color', new Float32BufferAttribute(tint, 3));
  panel.setIndex(indices);
  panel.computeVertexNormals();
  cowl.append(panel, '#ffffff');
  const collarEnd = cowl.vertexCount;
  const boundEdge = folds[7].map(([x, y, z]): Point => [x * 1.003, y + 0.003, z * 1.005]);
  cowl.stroke(boundEdge.slice(sides / 4, 3 * sides / 4 + 1), 0.0032, '#dfab60');
  // A double fold runs round the nape. Turn the last row under the hood
  // and into the cape so the lining never opens up in a three-quarter view.
  function braid(row: Point[], radius: number, thread: string, round = false) {
    const edge = row.map(([x,y,z]):Point => round ? [x*1.024,y+.002,z*1.024] : [x,y,z-.003]);
    cowl.fabric([-1,0,1].map(t => edge.map(([x,y,z]):Point => [x,y+radius*t,z+(round?0:.002*t*t)])),thread);
  }
  braid(folds[2], .0046, '#efb65c',true);
  braid(folds[4], .0038, '#794329',true);
  const hoodStart = cowl.vertexCount;
  const hoodBack: Point[][] = [], threads: number[] = [], dye: number[] = [], seams: number[] = [];
  const half = 12;
  for (const [row, [w, y, z, lift, bow, tone]] of [
    [.128, .021, -.146, .022, .055,0x714123],
    [.16, -.023, -.215, .052, .086,0x7b4628],
    [.174,-.047, -.249, .055, .112,0xb97438],
    [.174,-.056, -.258, .061, .12, 0xffca68],
    [.175,-.066, -.258, .062, .12, 0xe49a38],
    [.176,-.108, -.268, .082, .117,0xba6326],
    [.172,-.125, -.253, .087, .10, 0x85462a],
    [.169,-.13,  -.264, .087, .105,0xf2ab43],
    [.162,-.153, -.281, .089, .111,0xe6a044],
    [.15, -.203, -.30,  .118, .119,0xb86826],
    [.142,-.216, -.301, .121, .122,0x824422],
    [.131,-.216, -.294, .115, .107,0x743a20],
    [.095,-.17,  -.159, .07,  .05, 0x593922],
  ].entries()) {
    const strip: Point[] = [];
    const color = new Color(tone);
    for (let i = -half; i <= half; i++) {
      const t = i / half, fall = 1-t*t;
      const crease = .6*Math.sin(8*t+.2*row)+.4*Math.cos(t*15-.2*row);
      const drape = lift*Math.abs(t)**1.62 + .011*t;
      const point: Point = [w*t+.009*fall, y+drape+.004*crease, z+bow*t*t+.013*crease*fall];
      const shade = (.95+.1*crease) * (.85+.15*fall);
      strip.push(point);
      threads.push(...point);
      dye.push(color.r*shade,color.g*shade,color.b*shade);
      if (row && i>-half) {
        const here = threads.length/3-1, above = here-(2*half+1);
        seams.push(above-1,above,here-1, here-1,above,here);
      }
    }
    hoodBack.push(strip);
  }
  const lining = new BufferGeometry();
  lining.setAttribute('position',new Float32BufferAttribute(threads,3));
  lining.setAttribute('color',new Float32BufferAttribute(dye,3));
  lining.setIndex(seams);
  lining.computeVertexNormals();
  cowl.append(lining, '#ffffff');
  for (const end of [0,2*half]) {
    cowl.fabric(hoodBack.map(row=>{
      const [x,y,z]=row[end];
      return [[x,y,z],[x*.71,y+.016,z+.103]];
    }), '#9d552b');
  }
  const hoodEnd = cowl.vertexCount;
  // Bound lip, gathered seam and pale wheat stitching on the second fold.
  braid(hoodBack[3], .005, '#f5be69');
  braid(hoodBack[6], .0026, '#764325');
  braid(hoodBack[10], .0038, '#d8933e');
  braid(hoodBack[9].map(([x,y,z])=>[x,y+.009,z]), .0026, '#f4c478');
  embroiderHood(cowl,hoodBack,half);
  // Sample the actual crossed chest panels to seat both hammered brass fasteners flush with the wool.
  const claspSeat = new Vector3();
  const links:Point[]=[];
  for (const x of [-0.104, 0.103]) {
    const ray = new Raycaster(new Vector3(x, -0.038, 1), new Vector3(0, 0, -1));
    const hit = ray.intersectObject(cloth, false)[0];
    if (!hit?.face) continue;
    const normal = hit.face.normal.clone();
    if (normal.z < 0) normal.negate();
    const along = new Vector3(0, 1, 0).cross(normal).normalize();
    const up = normal.clone().cross(along);
    const p = hit.point.clone().addScaledVector(normal, 0.0014);
    const point = (dx: number, dy: number, height: number): Point => p.clone()
      .addScaledVector(along, dx).addScaledVector(up, dy).addScaledVector(normal, height).toArray();
    const buttonRows = [[0.029, 0], [0.029, 0.0035], [0.025, 0.007], [0.021, 0.0075],
      [0.019, 0.0045], [0.002, 0.0055]].map(([radius, height]) => Array.from({ length: 25 }, (_, i) => {
      const a = i * Math.PI / 12;
      return point(radius * Math.cos(a), radius * Math.sin(a), height);
    }));
    for (const [i, metal] of ['#86572b', '#c4934a', '#dbae65', '#97662f', '#b88648'].entries()) {
      cowl.fabric([buttonRows[i], buttonRows[i + 1]], metal);
    }
    links.push(point(-Math.sign(x)*.014,-.018,.009));
    if (x > 0) claspSeat.copy(p).addScaledVector(normal, 0.0075);
    else {
      for(let i=0;i<6;i++) {
        const rad=(r:number,d:number):Point=>point(r*Math.sin(i*Math.PI/3+d),r*Math.cos(i*Math.PI/3+d),.008);
        cowl.fabric([[rad(.004,-.08),rad(.004,.08)],[rad(.011,-.34),rad(.011,.34)],
          [rad(.017,-.03),rad(.017,.03)]],'#f6cf7d');
      }
      cowl.oval(point(0,0,.011),[.006,.006,.005],'#5fa78d');
    }
  }
  if(links.length===2) {
    const [a,b]=links;
    const chain=Array.from({length:13},(_,i):Point=>{
      const t=i/12,v=4*t*(1-t);
      return [MathUtils.lerp(a[0],b[0],t),MathUtils.lerp(a[1],b[1],t)-.036*v,
        MathUtils.lerp(a[2],b[2],t)+.046*v];
    });
    cowl.stroke(chain,.0023,'#cb8d4a');
    for(let i=0;i<=12;i+=2) cowl.oval(chain[i],[.0043,.0043,.0043],'#face7c');
  }
  const hood = cowl.finish('Folded travel hood', material);
  // Match the mantle's dip dye without tinting the brass. Work from
  // the original fibre every time so a colour preview is fully reversible.
  const pigment = hood.geometry.getAttribute('color');
  const raw = pigment.array.slice(0, hoodEnd * 3);
  const thread = new Color(), flax = new Color(), tintSample = new Color();
  function dyeHood(accent: Color) {
    const dye = .88 * MathUtils.smoothstep(Math.hypot(accent.r-.913, accent.g-.658, accent.b-.258), .04, .55);
    thread.setRGB(.024,.048,.048).lerp(accent,.9);
    for (let i = 0; i < hoodEnd; i++) {
      if (i >= collarEnd && i < hoodStart) continue;
      flax.fromArray(raw,i*3);
      const lightness = (.48*flax.r + .43*flax.g + .09*flax.b)*1.42;
      flax.lerp(tintSample.copy(thread).multiplyScalar(lightness), dye);
      pigment.setXYZ(i, flax.r, flax.g, flax.b);
    }
    pigment.needsUpdate = true;
  }
  return { hood, claspSeat, dyeHood };
}

export function createGardenerOutfit(accent: string) {
  const root = new Group();
  root.name = 'gardener-travelling-mantle';
  const fabric = new MeshStandardMaterial({ color: saffron, vertexColors: true, side: DoubleSide, roughness: 0.97 });
  const gardenFlowers = { value: new Vector4(0,0,0,0) };
  let travelled = false;
  const blossomTargets = new Vector4(0,0,0,0);
  const cloth = new Mesh(cutTravellersCape(), fabric);
  const spark = createCapeSpark(cloth.geometry, 12*(panels+1)+panels/2);
  const embroidery = { value: new Color(accent) };
  const fabricPose = travellingCloth(cloth.geometry,panels,rows);
  const response = travelResponse();
  fabric.userData.finish = 'mantle';
  fabric.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vStitch;\n' +
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vStitch = uv;');
    shader.uniforms.mantleBlooms = gardenFlowers;
    shader.uniforms.sparkHeat = spark.heat;
    shader.uniforms.sparkBreath = spark.breath;
    shader.uniforms.threadColor = embroidery;
    shader.fragmentShader = 'varying vec2 vStitch; uniform vec4 mantleBlooms; uniform vec3 threadColor; uniform float sparkHeat, sparkBreath;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float u = vStitch.x, v = vStitch.y;
        // The front edges fold back into a wider facing at the shoulder pin and taper below the wrist.
        float selvage = min(u, 1.0 - u);
        float facingWidth = mix(0.074, 0.016, smoothstep(0.11, 0.54, v));
        float facing = 1.0 - smoothstep(facingWidth - 0.003, facingWidth + 0.002, selvage);
        float foldShade = smoothstep(0.0, 0.006, selvage-facingWidth) * (1.0-smoothstep(0.006,0.025,selvage-facingWidth));
        // Keep the grain and the pale sprig printed on the wool, with a deeper
        // dip-dyed hem and matching lapels for the gardener's chosen glow.
        float dye = smoothstep(.04,.55,length(threadColor - vec3(.913,.658,.258)));
        float thread = max(facing,smoothstep(.82,.92,v));
        float lightness = dot(diffuseColor.rgb, vec3(.48,.43,.09));
        vec3 wool = mix(vec3(.024,.048,.048),threadColor,.9) * (lightness * 1.42);
        float preservePrint = 1.0 - smoothstep(.39,.68,diffuseColor.b);
        diffuseColor.rgb = mix(diffuseColor.rgb,wool,dye * preservePrint * (.81 + .17*thread));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(.59,.43,.34), facing) * (1.0 - 0.21 * foldShade);
        float edgeStitch = 1.0 - smoothstep(0.001, 0.0035 + fwidth(u), abs(selvage - facingWidth));
        diffuseColor.rgb *= 1.-.42*edgeStitch;
        // The lining is a deeper madder wool. The earned garden flowers sit above the woven hem.
        if (!gl_FrontFacing) diffuseColor.rgb *= vec3(0.78, 0.64, 0.55);
        // A short garland across the back keeps even the last flower
        // clear of the satchel on the folded right-hand panel.
        int index = int(clamp(floor((u-.302)/.094),0.,3.));
        float opened = mantleBlooms[index];
        float center = float(index)*.094+.349;
        float drop = .82 - 1.18 * (center-.486) * (center-.486);
        vec2 bud = vec2((u-center)*12.2,(v-drop)*11.6) / max(.18,opened);
        float radius = length(bud);
        float blur = min(.19,.019 + fwidth(radius)*.42);
        float lobes = index == 0 ? 7. : index == 1 ? 5. : index == 2 ? 4. : 6.;
        float petalAngle = atan(bud.y,bud.x+1.e-7)+1.57;
        float scallop = cos(petalAngle*lobes);
        float petal = radius - .066*scallop;
        float flower = (1.-smoothstep(.375-blur,.375+blur,petal))*opened;
        vec3 petals = index == 0 ? vec3(.062,.61,.54) : index == 1 ? vec3(.93,.17,.099) :
                      index == 2 ? vec3(.56,.27,.88) : vec3(.11,.47,.9);
        // Each petal has a dark throat, a raised silk rib and a folded tip.
        vec3 silk = mix(petals*.43,petals,smoothstep(.09,.29,radius));
        silk += (.07+.13*pow(.5+.5*scallop,4.))*vec3(.97,.73,.45);
        silk = mix(silk,vec3(.96,.81,.51),.47*smoothstep(.259,.37,petal));
        float pollen = 1.-smoothstep(.083,.127+blur,radius);
        silk = mix(silk,vec3(1.,.55,.097)*(.77+.27*cos(28.*radius)),pollen);
        float piping = (1.-smoothstep(.406,.45+blur,petal))*opened;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.134,.054,.018),piping);
        // One continuous curve of gold couching. Each new flower unfolds
        // two green satin leaves along it as the garden comes back to life.
        float vineV = .849 - 1.18*(u-.486)*(u-.486);
        float vineWidth = clamp(fwidth(v-vineV),.001,.026);
        float vine = (1.-smoothstep(.002,.004+vineWidth,abs(v-vineV)))
            * (1.-smoothstep(.166,.20,abs(u-.491)))*(1.-smoothstep(.008,.026,vineWidth));
        vec2 satinLeaf = vec2(abs(u-center)-.032,v-vineV+.011);
        float leafMask = length(vec2(dot(satinLeaf,vec2(.73,-.68))*58.,
            dot(satinLeaf,vec2(.68,.73))*161.));
        float foliage = (1.-smoothstep(.59,1.+clamp(fwidth(leafMask),.0,1.),leafMask))*opened;
        float pipingHem = smoothstep(.885,.92,v);
        diffuseColor.rgb *= mix(vec3(1.),vec3(.65,.46,.36),pipingHem);
        // A broad pocket of shade in each fold keeps the cloth legible
        // against bright country, even when the hem is barely a pixel high.
        float tuck = cos(u*33. + 1.9*v + .72*sin(8.7*u-2.2*v));
        diffuseColor.rgb *= 1.-.31*(1.-smoothstep(-.98,-.16,tuck))*smoothstep(.14,.82,v);
        float warp = sin(v*1400.0)*sin(u*1300.0);
        diffuseColor.rgb *= 1.0 + 0.025*warp/(1.0+fwidth(u*1300.0)+fwidth(v*1400.0));
        // A pair of curling wheat stems follows the turning lapels. Each
        // stitch tapers into a new leaf, with a dark thread at its base.
        float arc = selvage-facingWidth*1.36-.028+.012*cos(11.*v+1.81);
        float blade = fract(12.*v+.44)-.5;
        vec2 grain = vec2(arc,blade*.083);
        float awn = length(vec2(abs(grain.x)-.013+grain.y*.53,grain.y*.31));
        float vis = (1.-smoothstep(.006,.019,fwidth(arc)))*smoothstep(.103,.182,v)
          * (1.-smoothstep(.698,.824,v));
        float stalk = (1.-smoothstep(.001,.003+fwidth(u),abs(arc)))*vis;
        float wheat = (1.-smoothstep(.005,.008+fwidth(u)*.66,awn))*vis;
        float stepY = fract(v*71.);
        float backstitch = (1.-smoothstep(.0008,.0027+fwidth(u),abs(selvage-facingWidth*.74)))
          * (1.-smoothstep(.32,.46,abs(stepY-.5))) * (1.-smoothstep(.004,.01,fwidth(v)));
        float braidY = v-.929-.012*cos(u*100.53);
        float counterY = v-.929+.012*cos(u*100.53);
        float twist = min(abs(braidY),abs(counterY));
        float bullion = 1.-smoothstep(.0002,.005,twist);
        // Low relief rides on the actual thread directions, including over
        // the returned hem. This also works with the optional High twill.
        float relief = .0016*bullion+.0013*(1.-smoothstep(.0,.005,abs(selvage-facingWidth*.44)))
          +.001*(1.-smoothstep(.0,.009,awn))+.002*opened*(1.-smoothstep(.2,.435,petal));
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        float couching = max(max(stalk,wheat),max(vine,max(bullion,backstitch)));
        float threadMask = max(max(flower,foliage),couching);
        roughnessFactor = mix(.916,.48,threadMask);
        vec3 dX=dFdx(-vViewPosition), dY=dFdy(-vViewPosition);
        vec3 t1=cross(dY,normal), t2=cross(normal,dX);
        float det=dot(dX,t1);
        vec3 slope=(dFdx(relief)*t1+dFdy(relief)*t2)*sign(det)/max(1.e-8,abs(det));
        normal=normalize(normal-clamp(slope,vec3(-.45),vec3(.45))*(1.-smoothstep(.004,.018,fwidth(v))));
      `).replace('#include <opaque_fragment>', `
        // Light catches the brushed outer folds. The stitched edge is gilt
        // and the lining stays dark, even on a fully illuminated journey.
        ${actorLight}
        vec3 gilt = mix(vec3(1.,.62,.19),threadColor,.18);
        float satin = .42+.26*cap + sunWeight*(.19*key+.74*pow(shine,13.));
        outgoingLight += diffuseColor.rgb * vec3(.257,.19,.15);
        outgoingLight += gilt * (.72*rim+.06*rimPower);
        outgoingLight += gilt * threadMask * (.12*skyReturn+.27*rim);
        float vAA = min(.018, .001+.58*fwidth(v));
        float edge = 1.-smoothstep(.003,.008+vAA,abs(v-.965));
        float seam = 1.-smoothstep(.001,.004+fwidth(u),abs(selvage-facingWidth*.41));
        float braid = (1.-smoothstep(.001,.003+vAA,twist))*(1.-smoothstep(.013,.037,fwidth(v)));
        float knot = (1.-smoothstep(.003,.007+vAA,
          length(vec2((fract(16.*u)-.5)*.081,v-.929))))*(1.-smoothstep(.008,.019,fwidth(u)));
        outgoingLight += gilt*satin*(edge*.56 + seam*.7 + braid*.52 + knot*.38 + backstitch*.32);
        outgoingLight += vec3(.91,.55,.174)*satin*(stalk*.56+.82*wheat);
        outgoingLight += gilt*vine*(.18 + .54*satin);
        outgoingLight = mix(outgoingLight, mix(vec3(.144,.372,.157),gilt,.31)*(.58+satin),foliage);
        outgoingLight = mix(outgoingLight,silk*(.46 + .54*satin + 1.18*(1.-opened)),flower);

        // Nest a single upright heart in the wings of the embroidered sprig.
        // The centre is the actual thread followed by the travelling spark.
        vec2 leaf = (vStitch-vec2(.5, .46154))*vec2(6.63,5.91);
        vec2 emblem = leaf;
        emblem.y -= .19 - .48*sqrt(abs(emblem.x));
        float border = length(emblem);
        float aa = clamp(fwidth(border)*.53,.009,.20);
        float outside = 1.-smoothstep(.514-aa,.514+aa,border);
        float stitch = 1.-smoothstep(.022,.046+aa,abs(border-.44));
        float core = 1.-smoothstep(.32-aa,.351+aa,border);
        float litSide = saturate(.34 - .69*leaf.y + .29*leaf.x);
        float facet = 1.-smoothstep(.008,.022+aa,abs(border-.462));
        vec3 enamel = mix(vec3(.092,.034,.015),vec3(.055,.108,.093),sparkHeat);
        vec3 jewel = mix(vec3(.21,.052,.05),vec3(.83,.26,.08),litSide);
        vec3 setting = mix(enamel,jewel,core)*(.67 + .49*satin);
        float grainAngle = atan(emblem.y,emblem.x+1.e-6);
        float rays = .5+.5*cos(12.*grainAngle+border*6.);
        float cuts = (.59+.41*rays)*smoothstep(.13,.27,border)*(1.-smoothstep(.304,.35,border));
        setting += vec3(.24,.07,.04)*cuts;
        setting += gilt * (.32+.42*satin+.17*sparkHeat)*stitch;
        setting += vec3(1.,.79,.37)*litSide*facet*(.29+.61*satin);
        float halo = (1.-smoothstep(.004,.019+aa,abs(border-.597)))
          * (.34+.6*rays)*(1.-smoothstep(.047,.164,aa));
        outgoingLight += vec3(.83,.51,.13)*halo*(.64+.45*sparkHeat);
        outgoingLight = mix(outgoingLight,setting,outside);
        float heart = length(leaf);
        float point = 1.-smoothstep(.312,.455+aa,sqrt(abs(leaf.x))+sqrt(abs(.69*leaf.y)));
        float aureole = 1.-smoothstep(0.,1.,heart);
        outgoingLight += vec3(1.,.68,.21)*point*.67;
        outgoingLight += sparkHeat*(vec3(.61,.21,.043)*aureole*aureole + vec3(1.58,1.14,.40)*point)*(.6+sparkBreath);
        outgoingLight += sparkHeat*gilt*edge*(.13+.33*sparkBreath);
        #include <opaque_fragment>
      `);
  };
  cloth.name = 'Wind-caught ochre cape';
  cloth.castShadow = cloth.receiveShadow = true;
  let disposed = false;
  fabric.addEventListener('dispose', () => { disposed = true; });
  const pigment = characterPaint('figure');
  const { bag, animate, setBloomCount: setBouquet } = createBotanistSatchel(pigment);
  const { hood, claspSeat, dyeHood } = foldedHood(characterPaint('cloth'), cloth);
  sculptDetail(hood,.017);
  root.add(cloth, hood, spark.seed);
  function dyeWool() {
    fabric.color.set(fabric.map ? '#ffffff' : saffron).lerp(embroidery.value, 0.085);
  }
  function setAccent(color: string) {
    embroidery.value.set(color);
    dyeHood(embroidery.value);
    dyeWool();
  }
  setAccent(accent);
  if (typeof document !== 'undefined') {
    void loadMantlePattern().then(print => {
      if (disposed || !print) return;
      fabric.map = print;
      fabric.needsUpdate = true;
      dyeWool();
    });
  }
  return {
    attachClasp(clasp: Object3D) {
      clasp.position.copy(claspSeat);
      root.add(clasp);
    },
    attach(chest: Object3D, limbs: ReadonlyArray<{ side: number; arm: Object3D; elbow?: Object3D; }>) {
      root.position.set(0, 0.48, 0);
      chest.add(root, bag);
      fabricPose.attach(limbs,root.position.y);
    },
    setAccent,
    setSpark: spark.setSpark,
    sparkPosition: () => spark.seed.getWorldPosition(new Vector3()),
    brighten: spark.brighten,
    setBloomCount(count: number, mask?: number) {
      const earned = MathUtils.clamp(Math.floor(count) || 0, 0, 4);
      const blooms = mask ?? (1 << earned) - 1;
      for (let i=0; i<4; i++) blossomTargets.setComponent(i,(blooms >> i) & 1);
      if (!travelled || !earned) gardenFlowers.value.copy(blossomTargets);
      setBouquet(earned);
    },
    update(elapsed: number, movement: number, step = 0, dt = 0, reduced = false, motion?: CostumeMotion) {
      travelled ||= elapsed > 0;
      response.step(movement,step,dt,reduced,motion);
      animate(elapsed,response.loads,reduced);
      fabricPose.update(elapsed,response.loads,bag,root.position.y,reduced);
      spark.update(dt,elapsed,reduced);
      gardenFlowers.value.lerp(blossomTargets, reduced ? 1 : 1 - Math.exp(-3.3 * dt));
    },
  };
}
