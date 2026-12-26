import { waterSteps } from './WaterSteps';
import { waterBasin } from '../player/Basin';
import {
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector3,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { fieldstoneMaterial, splitStone } from './Fieldstone';
import { gardenRandom } from './ValleySky';
import { riverFern } from './RiverFerns';
import type { TraversalCollider } from '../player/TraversalCollisionSystem';

const tau = Math.PI * 2;
const sectors = 48;
const basins = [
  { x: -6.9, z: -6.2, length: 3.1, width: 1.65, yaw: 0.32, mouth: 46, y: 0.026 },
  { x: 6.8, z: -8.7, length: 2.45, width: 1.34, yaw: -0.45, mouth: 24, y: 0.052 },
];
type Basin = (typeof basins)[number];
function shoreline(basin: Basin, angle: number, radius: number) {
  const bank = (0.94 + 0.08 * Math.sin(3 * angle + basin.x) + 0.055 * Math.cos(5 * angle + basin.z)) * radius;
  const u = basin.length * bank * Math.cos(angle),
    v = basin.width * bank * Math.sin(angle);
  return new Vector3(
    basin.x + u * Math.cos(basin.yaw) - v * Math.sin(basin.yaw),
    basin.y,
    basin.z + u * Math.sin(basin.yaw) + v * Math.cos(basin.yaw),
  );
}
const mouths = basins.map((b) => shoreline(b, (b.mouth * tau) / sectors, 1));
const ford = { x: -1.25, z: -5.98 };
const stream = new CatmullRomCurve3([
  mouths[0],
  new Vector3(-3.4, 0.026, -5.52),
  new Vector3(-2.45, 0.028, -5.27),
  new Vector3(ford.x, 0.031, ford.z),
  new Vector3(0.15, 0.034, -6.48),
  new Vector3(1.45, 0.038, -6.4),
  new Vector3(2.72, 0.044, -6.93),
  new Vector3(3.49, 0.046, -7.5),
  mouths[1],
]);
const stations = stream.getPoints(48);
function halfChannel(t: number) {
  return 0.45 + 0.055 * Math.sin(t * 15.3) + 0.035 * Math.cos(t * 29);
}

export function inSpringRill(x: number, z: number): boolean {
  return stations.some((p, i) => (p.x - x) ** 2 + (p.z - z) ** 2 < halfChannel(i / (stations.length - 1)) ** 2);
}

export function overlapsSpring(x: number, z: number): boolean {
  if (
    basins.some((basin) => {
      const dx = x - basin.x,
        dz = z - basin.z;
      const along = dx * Math.cos(basin.yaw) + dz * Math.sin(basin.yaw);
      const across = dz * Math.cos(basin.yaw) - dx * Math.sin(basin.yaw);
      return Math.hypot(along / basin.length, across / basin.width) < 1.12;
    })
  )
    return true;
  return stations.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.68 ** 2);
}

export const mossCrossingStones = [-1, 0, 1].map((i) => ({
  x: ford.x + i * 0.25,
  z: ford.z + i * 0.49,
  width: 0.96 - Math.abs(i) * 0.12,
  depth: 0.51 + Math.abs(i) * 0.04,
  height: i === 0 ? 0.112 : 0.094,
  yaw: -0.4 + i * 0.12,
}));

const depths = [
  [0.48, '#365e62'],
  [0.74, '#47736c'],
  [0.92, '#708879'],
  [1, '#8e8f75'],
] as const;

/** A small spring rises through an eastern cleft, crosses the tree path and pools beneath the alders. */
export function createAlderSprings(center: Vector3, colliders: TraversalCollider[]) {
  const group = new Group();
  group.name = 'Still forest springs';
  group.position.copy(center);
  const water = gardenGeometry(),
    slate = gardenGeometry(),
    reeds = gardenGeometry(),
    banks = gardenGeometry();
  const bankOpacity: number[] = [], depth: number[] = [];
  const random = gardenRandom(6228),
    mouthEdges: number[][] = [];
  // Weathering changes independently of the ledge, its colliders and the
  // stream's measured spillway. Slivers settle out at both cut ends.
  const wear = gardenRandom(12409);
  function shingle(x: number, z: number, width: number, depth: number, yaw: number) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const side of [-1, 1]) {
      const v = (wear()-.5)*depth;
      for (let i = 0; i < 3; i++) {
        const a = width * side * (.463 + i * .08);
        const b = v + (wear()-.5) * depth * .67;
        const w = (.242 + .13*wear()) * (1 - i*.32);
        splitStone(slate, wear, x + a*c - b*s, -.032, z + a*s + b*c,
          w, .058 + .29*w, w*(.47+.42*wear()), yaw + wear() - .5,
          '#415863', i ? '#8c9388' : '#778677');
      }
    }
  }
  const wet = ['#475c61', '#50666a', '#5a6e70', '#596367'];
  const tops = ['#829780', '#87958d', '#9ca28e', '#92a286'];
  function shelf(x: number, z: number, width: number, depth: number, height: number, yaw: number, solid: boolean) {
    splitStone(
      slate,
      random,
      x,
      -0.045,
      z,
      width,
      height + 0.045,
      depth,
      yaw,
      wet[Math.floor(random() * wet.length)],
      tops[Math.floor(random() * tops.length)],
    );
    if (solid)
      colliders.push({
        kind: 'box',
        x: center.x + x,
        z: center.z + z,
        halfX: width * 0.43,
        halfZ: depth * 0.41,
        rotation: yaw,
      });
  }
  function rush(x: number, z: number, size: number) {
    for (let i = 0; i < 10; i++) {
      const a = i * 2.399 + random() * 0.6,
        dx = Math.cos(a),
        dz = Math.sin(a),
        width = size * (0.015 + random() * 0.015);
      const h = size * (0.36 + 0.75 * random()),
        lean = h * (0.25 + 0.45 * random());
      const footX = x + dx * 0.035,
        footZ = z + dz * 0.035;
      const a0 = reeds.vertex(footX - dz * width * 0.6, 0.014, footZ + dx * width * 0.6, '#576b50');
      const b0 = reeds.vertex(footX + dz * width * 0.6, 0.014, footZ - dx * width * 0.6, '#748869');
      const mx = footX + dx * lean * 0.24,
        mz = footZ + dz * lean * 0.24;
      const l = reeds.vertex(mx - dz * width, h * 0.64, mz + dx * width, '#718e74');
      const ridge = reeds.vertex(mx + dx * width * 0.36, h * 0.68, mz + dz * width * 0.36, '#b1b38a');
      const r = reeds.vertex(mx + dz * width, h * 0.64, mz - dx * width, '#839b75');
      const tip = reeds.vertex(footX + dx * lean, h * 0.83, footZ + dz * lean, '#afb891');
      reeds.tri(a0, l, ridge);
      reeds.tri(a0, ridge, b0);
      reeds.tri(b0, ridge, r);
      reeds.tri(l, tip, ridge);
      reeds.tri(ridge, tip, r);
    }
  }
  for (const [side, basin] of basins.entries()) {
    const central = water.vertex(basin.x, basin.y, basin.z, '#345963');
    depth.push(basin.width);
    let previous: number[] = [];
    for (const [radius, color] of depths) {
      const ring = Array.from({ length: sectors }, (_, i) => {
        const a = (i * tau) / sectors,
          pt = shoreline(basin, a, radius);
        const arc = Math.abs(
          Math.atan2(Math.sin(a - (basin.mouth * tau) / sectors), Math.cos(a - (basin.mouth * tau) / sectors)),
        );
        const mouth = Math.max(0, 1 - arc / ((tau / sectors) * 3.1));
        const tint = new Color(color).lerp(new Color('#45716e'), mouth * radius);
        depth.push((1-radius) * basin.width + mouth * radius * .45);
        return water.vertex(pt.x, pt.y, pt.z, tint);
      });
      for (let i = 0; i < sectors; i++) {
        const j = (i + 1) % sectors;
        if (!previous.length) water.tri(central, ring[j], ring[i]);
        else {
          water.tri(previous[i], previous[j], ring[i]);
          water.tri(ring[i], previous[j], ring[j]);
        }
      }
      previous = ring;
    }
    const mouth = Array.from(
      { length: 7 },
      (_, i) => previous[(basin.mouth + (side === 0 ? i - 3 : 3 - i) + sectors) % sectors],
    );
    mouthEdges.push(mouth);
    // A wet lip leads up into an irregular moss apron. The outer edge dissolves into ground paint.
    let lastBank: number[] = [];
    for (const [radius, alpha, lift, shade] of [
      [0.96, 0.18, 0.001, '#768974'],
      [1.004, 0.95, 0.014, '#645e4c'],
      [1.055, 0.82, 0.057, '#7c8666'],
      [1.19, 0, -0.005, '#688163'],
    ] as const) {
      const ring = Array.from({ length: sectors }, (_, i) => {
        const angle = (i * tau) / sectors,
          p = shoreline(basin, angle, radius + Math.max(0, radius - 1) * 0.32 * Math.sin(angle * 11.0));
        const mouthDist = Math.abs(
          Math.atan2(
            Math.sin(angle - (basin.mouth * tau) / sectors),
            Math.cos(angle - (basin.mouth * tau) / sectors),
          ),
        );
        bankOpacity.push(alpha * Math.min(1, Math.max(0, (mouthDist * sectors) / tau - 3)));
        return banks.vertex(p.x, Math.max(0.009, p.y + lift), p.z, shade);
      });
      if (lastBank.length)
        for (let i = 0; i < sectors; i++) {
          const j = (i + 1) % sectors;
          banks.tri(lastBank[i], lastBank[j], ring[i]);
          banks.tri(ring[i], lastBank[j], ring[j]);
        }
      lastBank = ring;
    }
    // Floating water-starwort gathers in the sheltered lee of stones.
    for (let sprig = 0; sprig < 27; sprig++) {
      const angle = (sprig % 2 ? 1.34 : 4.74) + (random() - 0.5) * 0.63;
      const p = shoreline(basin, angle, 0.61 + random() * 0.28);
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5 + sprig * 1.3,
          cs = Math.cos(a),
          sn = Math.sin(a),
          r = 0.038 + random() * 0.071;
        const v = (length: number, width: number, h: number, tint: string) =>
          reeds.vertex(p.x + cs * length - sn * width, p.y + 0.009 + h, p.z + sn * length + cs * width, tint);
        const foot = v(0, 0, 0, '#657b59'),
          left = v(r * 0.6, -r * 0.25, 0.002, '#8d9d70'),
          rib = v(r * 0.63, 0, 0.006, '#b1b485'),
          right = v(r * 0.58, r * 0.24, 0.002, '#819269'),
          tip = v(r, 0, 0.005, '#a7a782');
        reeds.tri(foot, left, rib);
        reeds.tri(foot, rib, right);
        reeds.tri(left, tip, rib);
        reeds.tri(rib, tip, right);
      }
    }
    colliders.push(waterBasin(Array.from({length: sectors}, (_, i) => {
      const point = shoreline(basin, i / sectors * tau, 1);
      return {x: center.x + point.x, z: center.z + point.z};
    })));
    let i = 0;
    for (const angle of [0.69, 0.91, 1.28, 1.57, 2.9, 3.13, 3.46, 4.12, 4.34, 4.67, 4.98, 5.19]) {
      const gap = Math.cos(angle - (basin.mouth * tau) / sectors);
      if (gap > 0.81) continue;
      const pt = shoreline(basin, angle, 0.96 + random() * 0.08);
      const width = 0.4 + random() * 0.96,
        depth = width * (0.39 + random() * 0.22);
      shelf(
        pt.x,
        pt.z,
        width,
        depth,
        0.09 + width * (0.11 + random() * 0.14),
        angle + basin.yaw + 1.52,
        i++ % 3 !== 0,
      );
      if (width > .62) shingle(pt.x,pt.z,width,depth,angle + basin.yaw + 1.52);
      if (i % 3 === 0) {
        const bank = shoreline(basin, angle + 0.15, 1.08);
        rush(bank.x, bank.z, 0.38 + random() * 0.37);
      }
    }
    // Small stones lie in patches where the current drops them, rather than circling the whole basin.
    for (let n = 0; n < 28; n++) {
      const angle = 4.0 + (n % 2 ? 0 : 1.15) + random() * 0.72;
      const p = shoreline(basin, angle, 0.88 + random() * 0.27),
        w = 0.075 + random() * 0.18;
      shelf(p.x, p.z, w, w * 0.7, 0.035 + random() * 0.047, random() * 2, false);
    }
  }
  let last = mouthEdges[0];
  for (let row = 1; row < stations.length; row++) {
    const t = row / (stations.length - 1),
      p = stations[row],
      tangent = stream.getTangent(t),
      half = halfChannel(t);
    const across = new Vector3(-tangent.z, 0, tangent.x).normalize();
    const ring =
      row === stations.length - 1
        ? mouthEdges[1]
        : Array.from({ length: 7 }, (_, i) => {
            const s = (i - 3) / 3;
            const color = Math.abs(s) > 0.9 ? '#89917b' : Math.abs(s) > 0.5 ? '#638578' : '#456d6a';
            depth.push(half * (1-Math.abs(s)));
            return water.vertex(p.x + across.x * s * half, p.y, p.z + across.z * s * half, color);
          });
    for (let i = 0; i < 6; i++) {
      water.tri(last[i], last[i + 1], ring[i]);
      water.tri(last[i + 1], ring[i + 1], ring[i]);
    }
    last = ring;
    if (Math.hypot(ford.x - p.x, ford.z - p.z) < 1.1 || row % 3) continue;
    const side = row % 2 ? 1 : -1,
      x = p.x + side * across.x * (half + 0.035),
      z = p.z + side * across.z * (half + 0.035);
    const w = 0.28 + random() * 0.38;
    shelf(x, z, w, 0.25 + random() * 0.17, 0.065 + random() * 0.1, Math.atan2(tangent.z, tangent.x), false);
    if (row % 2) rush(x + across.x * side * 0.18, z + across.z * side * 0.18, 0.28 + random() * 0.19);
  }
  for (const slab of mossCrossingStones)
    shelf(slab.x, slab.z, slab.width, slab.depth, slab.height, slab.yaw, false);
  // A split seam under staggered, mossy ledges feeds the upper basin.
  for (const [x, z, w, d, h, yaw] of [
    [8.73, -9.6, 1.65, 0.79, 0.46, -0.38],
    [9.39, -10.03, 1.72, 1.03, 0.65, -0.18],
    [8.99, -10.67, 1.94, 0.94, 0.72, -0.29],
    [8.31, -10.19, 1.04, 0.76, 0.36, -0.38],
  ])
    shelf(x, z, w, d, h, yaw, true);
  // Follow the lip of the lower shelf before dropping into the pool. The
  // narrow seam used to run underneath the stone occupying its channel.
  const seep = gardenGeometry(), path: number[] = [];
  let edges: number[] = [];
  for (const [x, y, z, width] of [
    [8.63, .583, -10.15, .093],
    [8.52, .56, -10.11, .104],
    [8.45, .503, -10.07, .112],
    [8.41, .417, -10.037, .112],
    [8.375, .38, -10.012, .137],
    [8.27, .377, -9.992, .128],
    [8.135, .372, -9.972, .124],
    [8.012, .367, -9.954, .137],
    [7.926, .353, -9.929, .129],
    [7.856, .31, -9.907, .119],
    [7.813, .231, -9.883, .124],
    [7.778, .115, -9.852, .125],
    [7.748, .062, -9.843, .135],
    [7.655, .055, -9.817, .209],
  ]) {
    const row = [-1,-.62,0,.55,1].map(side => {
      const t = (8.63-x)*.6 + (.583-y)*.8;
      path.push(side, t);
      return seep.vertex(x + .26*width*side, y + .013*(1-side*side), z + width*side, '#92e8d7');
    });
    if (edges.length)
      for (let i = 0; i < row.length-1; i++) {
        seep.tri(edges[i], edges[i + 1], row[i]);
        seep.tri(edges[i + 1], row[i + 1], row[i]);
      }
    edges = row;
  }
  // Root fern clumps in the wet clefts and the shady ends of each bank.
  for (const [x,y,z,size] of [
    [8.51,.424,-9.52,.33], [8.31,.411,-9.33,.22], [8.81,.403,-9.33,.24],
    [8.13,.281,-10.19,.34], [8.38,.318,-10.1,.21],
    [9.02,.582,-10.07,.41], [8.93,.647,-10.73,.32],
    [7.34,.007,-10.23,.54], [7.15,.007,-10.31,.29], [8.21,.013,-8.26,.56],
    [-6.88,.009,-4.33,.46], [-6.33,.009,-4.44,.31], [-8.38,.012,-8.31,.54],
  ]) riverFern(reeds,x,y,z,size,x*2.68);
  // Lumen keeps a sample vial on a split shelf beside the spring path.
  shelf(-18.68, -5.33, 1.54, 0.93, 0.43, -0.24, true);
  splitStone(slate, random, -18.53, 0.365, -5.22, 1.35, 0.39, 0.81, -0.18, '#65716c', '#93a08a');
  shelf(-19.48, -5.53, 1.31, 0.82, 0.34, -0.37, true);
  rush(-19.21, -5.85, 0.67);
  rush(-18.78, -4.99, 0.45);
  const bankGeo = banks.finish();
  bankGeo.setAttribute('bankFade', new Float32BufferAttribute(bankOpacity, 1));
  const shoreMaterial = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.91,
    transparent: true,
    depthWrite: false,
  });
  shoreMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float bankFade; varying float vBankAlpha;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBankAlpha=bankFade;');
    shader.fragmentShader =
      'varying float vBankAlpha;\n' +
      shader.fragmentShader.replace(
        '#include <alphamap_fragment>',
        '#include <alphamap_fragment>\n diffuseColor.a*=vBankAlpha;',
      );
  };
  const margin = new Mesh(bankGeo, shoreMaterial);
  margin.receiveShadow = true;
  margin.name = 'Feathered moss and wet earth';
  const waterTime = { value: 0 };
  const surfaceMaterial = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.08,
    side: DoubleSide,
  });
  surfaceMaterial.userData.finish = 'spring';
  surfaceMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = waterTime;
    shader.vertexShader =
      'attribute float bank; varying float vBank; varying vec3 vPool;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPool=position; vBank=bank;');
    shader.fragmentShader =
      '#define ALDER_WATER\nvarying float vBank; varying vec3 vPool; uniform float waterTime;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 pt=vPool.xz;
      float swell=sin(pt.x*3.4+1.7*sin(pt.y*3.9)+waterTime*0.64);
      float eddy=length((pt-vec2(7.721,-9.83))*vec2(.78,1.));
      float pulse=cos(eddy*32.-waterTime*5.4+swell*.68);
      float springDepth=smoothstep(.0,.93,vBank);
      float current=sin(pt.x*9.+pt.y*18.+2.2*swell+waterTime*1.36);
      float fade=1.-smoothstep(.052,.189,length(fwidth(pt)));
      float glint=smoothstep(.82,1.,current)*smoothstep(.15,.98,swell)*fade;
      #ifndef HG_WATER
      diffuseColor.rgb=shallows(diffuseColor.rgb,vStepWorld,vec2(-.91,.42),waterTime,springDepth);
      #endif
      diffuseColor.rgb*=.89+.09*swell+.16*glint;
      diffuseColor.rgb+=vec3(.003,.042,.067)*(1.+waterAwake)*springDepth;
      diffuseColor.rgb+=vec3(.061,.169,.158)*(glint+.9*smoothstep(.53,.98,pulse)*exp(-eddy*2.6));
    `,
      ).replace('#include <opaque_fragment>',`
        #include <opaque_fragment>
        vec3 tint=vec3(.05,.33,.31);
        float side=1.-saturate(abs(dot(normal,normalize(vViewPosition))));
        float shimmer=smoothstep(.46,.91,sin(pt.x*1.63+pt.y*1.24+.53*current));
        float coldGlow=.12+.64*waterAwake;
        float edge=1.-smoothstep(.007,.043+fwidth(vBank),abs(vBank-.13-.038*swell));
        #ifndef HG_WATER
        gl_FragColor.rgb*=mix(vec3(.54,.69,.69),vec3(1.),smoothstep(.018,.31,vBank));
        #endif
        gl_FragColor.rgb+=tint*coldGlow*(side*side*.43+.13)*shimmer;
        gl_FragColor.rgb+=vec3(.23,.69,.55)*(edge*.31*glint + .57*exp(-eddy*5.));
      `);
  };
  waterSteps(surfaceMaterial);
  const surface = new Mesh(water.finish(), surfaceMaterial);
  surface.geometry.setAttribute('bank', new Float32BufferAttribute(depth, 1));
  surface.receiveShadow = true;
  surface.userData.reflectionPlane = true;
  surface.name = 'Connected alder spring and rill';
  const seepMesh = new Mesh(seep.finish(), new ShaderMaterial({
    uniforms: { waterTime },
    transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `varying vec2 run;
      void main() {
        run=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 run; uniform float waterTime;
      void main() {
        float current=run.y*23.-waterTime*6.;
        float u=run.x+.06*sin(current*.6+run.x*3.);
        float silk=.54+.24*sin(11.*u+.49*current)+.22*sin(9.*u-current);
        float alpha=(1.-smoothstep(.71,.98,abs(u)))*(1.-smoothstep(.87,1.,run.y));
        vec3 water=mix(vec3(.021,.194,.196),vec3(.48,.854,.78),silk);
        gl_FragColor=vec4(water+vec3(.17,.25,.23)*smoothstep(.76,1.,run.y),alpha*(.66+.27*silk));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  seepMesh.geometry.setAttribute('uv', new Float32BufferAttribute(path, 2));
  seepMesh.name = 'Hillside spring seam';
  const stones = new Mesh(slate.finish(), fieldstoneMaterial());
  const compileStone = stones.material.onBeforeCompile;
  stones.material.customProgramCacheKey = () => 'wet-alder-slate';
  stones.material.onBeforeCompile = function(shader,renderer) {
    compileStone.call(this,shader,renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',`
      float bankTop = smoothstep(.33,.92,dot(normal,viewMatrix[1].xyz));
      float mossPatch = sin(vStone.x*9.+2.1*sin(vStone.z*8.1))*cos(vStone.z*9.3+.6*sin(vStone.x*16.));
      float mossGrit = sin(vStone.x*87.+vStone.z*57.)*sin(vStone.z*95.-vStone.y*54.);
      float moss = smoothstep(.11,.83,bankTop+.48*mossPatch-.38+.18*mossGrit/(1.+length(fwidth(vStone*72.))));
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.68,1.24,.82),moss);
      float wet = 1.-smoothstep(.074,.181,vStone.y+.017*mossPatch);
      outgoingLight *= mix(vec3(1.),vec3(.55,.84,.91),wet);
      outgoingLight += vec3(.009,.028,.028)*wet*wet;
      #include <opaque_fragment>
    `);
  };
  stones.name = 'Mossy split slate and crossing stones';
  stones.castShadow = stones.receiveShadow = true;
  const sedge = new Mesh(
    reeds.finish(),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.89, side: DoubleSide }),
  );
  sedge.name = 'Bank sedges';
  sedge.receiveShadow = true;
  sedge.userData.reflectInPond = stones.userData.reflectInPond = true;
  group.add(surface, seepMesh, stones, sedge, margin);
  return {
    group,
    update(delta: number, reducedMotion: boolean) {
      if (!reducedMotion) waterTime.value += delta;
    },
  };
}
