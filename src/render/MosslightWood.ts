import { treeSightline } from './TreeSightline';
import { canopyWind } from './CanopyWind';
import {
  CanvasTexture, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, SRGBColorSpace, Vector3,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { gardenRandom } from './ValleySky';
import type { TraversalCollider } from '../player/TraversalCollisionSystem';

const tau = 2 * Math.PI;
type Wood = ReturnType<typeof gardenGeometry>;
type LimbPoint = [x: number, y: number, z: number, radius: number];
type Random = () => number;

function branch(wood: Wood, points: LimbPoint[], sectors: number, twist: number, elder: boolean) {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
  const length = (points.length - 1) * 4;
  let previous: number[] = [];
  const tangent = new Vector3(), across = new Vector3(), normal = new Vector3(), point = new Vector3();
  const base = new Color(elder ? '#705a62' : '#696863');
  const silver = new Color(elder ? '#c3b398' : '#a7ad92');
  const moss = new Color('#627a60'), tint = new Color();
  const seedAxis = Math.abs(curve.getTangent(0).y) < 0.85 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  const frame = seedAxis.clone();
  for (let row = 0; row <= length; row++) {
    const t = row / length;
    const middle = curve.getPoint(t);
    curve.getTangent(t, tangent);
    across.copy(frame).addScaledVector(tangent, -frame.dot(tangent)).normalize();
    frame.copy(across);
    normal.crossVectors(tangent, across).normalize();
    const from = Math.min(points.length - 2, Math.floor(row / 4)), blend = row / 4 - from;
    const radius = points[from][3] * (1 - blend) + points[from + 1][3] * blend;
    const ring: number[] = [];
    for (let i = 0; i < sectors; i++) {
      const a = i / sectors * tau + 0.12 * t;
      const flute = 0.11 * Math.sin(a * 5 + twist + 2.4 * t) + 0.06 * Math.cos(a * 3 + twist);
      const r = radius * (1 + flute);
      point.copy(middle).addScaledVector(across, Math.cos(a) * r).addScaledVector(normal, Math.sin(a) * r);
      const light = Math.max(0, Math.min(1, 0.30 + flute * 2.1 + 0.17 * Math.cos(a - twist) + t * 0.27));
      tint.copy(base).lerp(silver, light).lerp(moss, t < 0.2 ? (1 - t * 5) * 0.32 : 0);
      ring.push(wood.vertex(point.x, point.y, point.z, tint));
    }
    if (row) {
      for (let i = 0; i < sectors; i++) {
        const j = (i + 1) % sectors;
        wood.tri(previous[i], previous[j], ring[i]); wood.tri(previous[j], ring[j], ring[i]);
      }
    }
    previous = ring;
  }
}

/** A cutout bough with individually painted pods of lanceolate leaves. */
function paintAlderLeaves() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const random = gardenRandom(9017);
  const leafShades = ['#86b4a0', '#8bbba2', '#acd1ad', '#adc8a4', '#cadeb1', '#77a593', '#b4cea9'];
  for (let twig = 0; twig < 18; twig++) {
    const a = twig * tau / 18 + random() * 0.31;
    const length = 64 + random() * 43, dx = Math.cos(a), dy = Math.sin(a) * 0.66;
    const rise = (random() - 0.5) * 30;
    const at = (t: number) => [128 + dx * length * t - dy * rise * t * t, 95 + dy * length * t + dx * rise * t * t];
    ctx.strokeStyle = '#739688'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(128, 95);
    const mid = at(0.55), end = at(1); ctx.quadraticCurveTo(mid[0], mid[1], end[0], end[1]); ctx.stroke();
    for (let j = 1; j < 10; j++) {
      const [x, y] = at(j / 10);
      for (const side of [-1, 1]) {
        const turn = Math.atan2(dy, dx) + side * (0.43 + 0.45 * random());
        const span = 12 + 12 * Math.sin(Math.PI * j / 10) + random() * 5;
        const width = span * (0.17 + 0.05 * random());
        ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
        ctx.fillStyle = leafShades[Math.floor(random() * leafShades.length)];
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(span * 0.40, -width, span, -1.5);
        ctx.quadraticCurveTo(span * 0.53, width, 0, 0);
        ctx.fill(); ctx.restore();
      }
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function hollowBarkMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  const flow = {value:0};
  material.userData.finish = 'bark';
  material.onBeforeRender = (_renderer,scene) => { flow.value = scene.userData.season?.tide.value ?? 0; };
  material.onBeforeCompile = shader => {
    shader.uniforms.rootLight=flow;
    shader.fragmentShader = 'uniform float rootLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
      float strand = sin(p.x*15.-p.z*8.+1.42*sin(p.y*2.7+p.x*3.)+.3*sin(p.y*8.));
      float branch = abs(strand+.39*sin(p.y*3.1+p.z*5.));
      float rise = rootLight*12.-p.y-.84*sin(p.x*2.+p.z)-.85;
      outgoingLight += vec3(.11,1.,.81)*smoothstep(.0,.71,rise)*(.54+1.1*exp(-abs(rise-1.)))
        * (.15*exp(-branch*3.) + .88*(1.-smoothstep(.02,.16+fwidth(branch)*.4,branch))) * (1.-smoothstep(4.5,7.,p.y));
      #include <opaque_fragment>`);
    shader.vertexShader = 'varying vec3 vBarkPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvBarkPosition = position;');
    shader.fragmentShader = 'varying vec3 vBarkPosition;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = vBarkPosition;
      float vertical = cos(p.x * 24.0 - p.z * 19.0 + 1.9*sin(p.y * 1.85 + p.z * 3.7));
      float fissure = smoothstep(0.65, 1.0, vertical) * smoothstep(-0.4, 0.45, sin(p.y*8.0 + p.z*9.0));
      diffuseColor.rgb *= 1.0 - 0.25 * fissure;
    `);
  };
  treeSightline(material);
  return material;
}

function alderLeafMaterial() {
  const map = paintAlderLeaves();
  const material = new MeshStandardMaterial({
    vertexColors: true, map, alphaTest: 0.39, side: DoubleSide, roughness: 0.97,
    emissive: '#376e68', emissiveMap: map, emissiveIntensity: 0.17,
  });
  canopyWind(material, 'alder');
  material.addEventListener('dispose', () => map.dispose());
  return material;
}

/** Filaments of old-man's-beard lichen catch the light below an alder bough. */
function hangingLichen(wood: Wood, tip: Vector3, random: Random, elder: boolean) {
  const length = (elder ? 1.1 : 0.76) + random() * 0.48;
  for (let i = 0; i < 5; i++) {
    const a = random() * tau, r = 0.11 + 0.51 * random();
    const x = tip.x + Math.cos(a) * r, z = tip.z + Math.sin(a) * r;
    const drape = length * (0.54 + random() * 0.49);
    const bend = 0.04 + random() * 0.13;
    branch(wood, [[x, tip.y, z, 0.012], [x + bend, tip.y - drape * 0.56, z + 0.02, 0.009],
    [x + bend * 0.63, tip.y - drape, z - 0.01, 0.003]], 4, a, false);
    for (let n = 0; n < 6; n++) {
      const t = 0.15 + n * 0.12, side = n % 2 ? -1 : 1;
      const cx = x + bend * Math.sin(t * 2.8), cy = tip.y - drape * t;
      const shade = elder ? '#acca9c' : '#81a58e';
      const mid = wood.vertex(cx, cy, z, shade);
      const flank = wood.vertex(cx + Math.cos(a) * 0.032 * side, cy - 0.044, z + Math.sin(a) * 0.032 * side, shade);
      const point = wood.vertex(cx + Math.cos(a) * 0.02 * side, cy - 0.15, z + Math.sin(a) * 0.02 * side, '#b4c49f');
      wood.tri(mid, flank, point);
    }
  }
}

function createAlder(random: Random, elder: boolean, bark: MeshStandardMaterial, foliage: MeshStandardMaterial) {
  const group = new Group();
  const wood = gardenGeometry(), leaves = gardenGeometry(), uvs: number[] = [];
  const extra = elder ? 1.22 : 0.77 + random() * 0.52;
  const spread = elder ? 1.1 : 0.88 + 0.26 * random();
  const tint = new Color(), dark = new Color(elder ? '#71877b' : '#406e66');
  const light = new Color(elder ? '#daebbd' : '#8bb39a');
  const heading = random() * tau;
  function spray(tip: Vector3, a: number, radius: number, exposure: number) {
    const dx = Math.cos(a), dz = Math.sin(a);
    const tone = tint.copy(dark).lerp(light, exposure);
    const tilt = 0.22 * Math.sin(tip.y * 1.73 + a);
    // One spray catches the overhead light. Its smaller outward tip bends down under its own weight.
    for (const dangling of [false, true]) {
      const fan: number[] = [];
      const width = dangling ? radius * 0.62 : radius;
      const shift = dangling ? radius * 0.54 : 0;
      for (const [along, cross, y, u, v] of [
        [0, 0, 0.27, 0.5, 0.5], [-1, -0.88, -0.20, 0, 0], [0, -1, -0.07, 0.5, 0],
        [1, -0.88, -0.22, 1, 0], [1, 0.88, -0.29, 1, 1], [0, 1, -0.10, 0.5, 1], [-1, 0.88, -0.22, 0, 1],
      ]) {
        const x = shift + along * width * (dangling ? 0.64 : 1);
        const z = cross * width * 0.78;
        const drop = dangling ? (along + 0.75) * 0.70 - y * 0.48 : -y + along * 0.12 + cross * tilt;
        fan.push(leaves.vertex(tip.x + dx * x - dz * z, tip.y - width * drop, tip.z + dz * x + dx * z, tone));
        uvs.push(u, v);
      }
      for (let j = 1; j < 7; j++) leaves.tri(fan[0], fan[j === 6 ? 1 : j + 1], fan[j]);
    }
  }
  const arms = elder ? 3 : 1;
  const swayPhase = random() * 0.57;
  const collars: { foot: Vector3; shoulder: Vector3 }[] = [];
  for (let trunk = 0; trunk < arms; trunk++) {
    const yaw = elder ? trunk * tau / arms + 0.1 : heading + trunk * 2.8;
    const dx = Math.cos(yaw), dz = Math.sin(yaw);
    const height = elder ? 7.1 - trunk * 0.61 : 5.3 + random() * 1.8;
    const sway = (elder ? 0.77 : 0.45 + random() * 0.63) * spread;
    const root = new Vector3(dx * 0.18, -0.04, dz * 0.18);
    const spine = (t: number): Vector3 => {
      const offset = elder ? sway * (Math.sin(t * Math.PI * 1.75) + t * t * 1.6)
        : sway * (Math.sin(t * (2.2 + swayPhase)) + 0.56 * t * t);
      return new Vector3(root.x + dx * offset + 0.16 * t, height * t,
        root.z + dz * offset - 0.40 * Math.sin(t * Math.PI));
    };
    const stem: LimbPoint[] = [];
    for (const [t, radius] of [[0, 0.49], [0.14, 0.35], [0.39, 0.265], [0.66, 0.195], [0.83, 0.115], [1, 0.025]]) {
      const v = spine(t); stem.push([v.x, v.y, v.z, radius * extra]);
    }
    branch(wood, stem, 13, yaw, elder);
    collars.push({ foot: spine(0), shoulder: spine(.14) });
    const forks = elder ? 7 : 8;
    for (let i = 0; i < forks; i++) {
      const t = 0.41 + (i + random() * 0.70) / forks * 0.53;
      const fork = spine(t);
      const a = yaw + i * 2.4 + random() * 0.43;
      const reach = (2.8 - t * 0.65) * (0.70 + random() * 0.67) * spread;
      const dx = Math.cos(a), dz = Math.sin(a);
      const elbow = fork.clone().add(new Vector3(dx * reach * 0.4, 0.67, dz * reach * 0.4));
      const end = fork.clone().add(new Vector3(dx * reach, 1.1 + random() * 0.26, dz * reach));
      branch(wood, [[fork.x, fork.y, fork.z, 0.13], [elbow.x, elbow.y, elbow.z, 0.081],
      [end.x, end.y, end.z, 0.015]], 7, a, elder);
      spray(end, a, 1.24 + random() * 0.57, Math.min(1, t * 0.75 + random() * 0.23));
      if (i % 3 === 1) hangingLichen(wood, end, random, elder);
      for (const side of [-1, 1]) {
        const twig = elbow.clone().add(new Vector3(Math.cos(a + side * 0.68) * reach * 0.64, 0.74, Math.sin(a + side * 0.68) * reach * 0.64));
        branch(wood, [[elbow.x, elbow.y, elbow.z, 0.06], [twig.x, twig.y, twig.z, 0.01]], 5, a, elder);
        spray(twig, a + side * 0.5, 0.99 + random() * 0.49, t * 0.73 + 0.08);
      }
    }
    spray(spine(1), yaw, 1.2, 0.85);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8 + 0.4 * random(), dx = Math.cos(a), dz = Math.sin(a);
    // The first ring must start *inside* the leaning bole. On the elder
    // choose the nearest of the three shoulders, then arch back to ground.
    const project = (point: Vector3) => point.x * dx + point.z * dz;
    const { foot, shoulder } = collars.reduce((best, stem) =>
      project(stem.shoulder) > project(best.shoulder) ? stem : best);
    const bend = Math.sin(a * 3 + heading);
    const upper = foot.clone().lerp(shoulder, .79 + .18 * bend);
    const knee = foot.clone().lerp(shoulder, .38);
    const radius = (elder ? 1.53 : 1.06) * (1 + .12 * Math.sin(a * 7));
    const reach = .35 * extra, curl = .12 * bend;
    branch(wood, [
      [upper.x + dx * .05, upper.y, upper.z + dz * .05, .126 * extra],
      [knee.x + dx * reach - dz * curl, .29 + .05 * bend, knee.z + dz * reach + dx * curl, .19 * extra],
      [dx * radius * .67 - dz * curl, .08, dz * radius * .67 + dx * curl, .12 * extra],
      [dx * radius, -.064, dz * radius, .018],
    ], 8, a, elder);
  }
  const trunk = new Mesh(wood.finish(), bark); trunk.name = elder ? 'Braided silverwood' : 'Ravine alder';
  trunk.castShadow = trunk.receiveShadow = true;
  const canopyGeometry = leaves.finish();
  canopyGeometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  const canopy = new Mesh(canopyGeometry, foliage);
  canopy.userData.reflectInPond = trunk.userData.reflectInPond = true;
  canopy.name = 'Alder leaves'; canopy.castShadow = true;
  group.add(trunk, canopy);
  return group;
}

export function createWhisperAlder() {
  const group = createAlder(gardenRandom(7331), true, hollowBarkMaterial(), alderLeafMaterial());
  group.name = 'The Whisper Tree';
  return group;
}

export function createHollowWoodland(center: Vector3, colliders: TraversalCollider[]) {
  const group = new Group();
  group.name = 'Alder ravine';
  group.position.copy(center);
  const random = gardenRandom(2558);
  const material = hollowBarkMaterial(), foliage = alderLeafMaterial();
  const stands: [number, number, number][] = [
    [-8.8, 7.8, 0.98], [9.9, 3.9, 1.1], [-10.4, -1.3, 1.23], [9.7, -6.1, 1.15],
    [-7.5, -11.2, 1.06], [5.6, -12.6, 1.15], [-13.8, -8.3, 1.32], [15.7, -10.4, 1.38],
    [-15.4, 5.8, 1.18], [16.3, 4.5, 1.28], [2.7, -17.9, 1.18], [-3.4, -15.8, 1.29],
    [14.3, 13.9, 1.21], [-14.5, 14.2, 1.2], [-2.7, 17.6, 1.07],
  ];
  for (const [x, z, scale] of stands) {
    const tree = createAlder(random, false, material, foliage);
    tree.position.set(x, 0, z);
    tree.rotation.y = random() * tau;
    tree.scale.setScalar(scale);
    group.add(tree);
    colliders.push({ kind: 'circle', x: center.x + x, z: center.z + z, radius: scale * 0.61 });
  }
  // The resident crow perches on a broken alder limb within greeting distance.
  const perch = gardenGeometry();
  branch(perch, [[12.7, 0, -7.1, 0.27], [12.7, 1.15, -7.1, 0.18], [12.0, 2.61, -6.60, 0.11],
  [11.52, 2.65, -6.42, 0.032]], 8, 1.2, false);
  const snag = new Mesh(perch.finish(), material); snag.castShadow = true; group.add(snag);
  colliders.push({ kind: 'circle', x: center.x + 12.7, z: center.z - 7.1, radius: 0.3 });
  return group;
}

export function createLitterShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const shade = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
  shade.addColorStop(0, 'rgba(29,47,40,.56)'); shade.addColorStop(0.52, 'rgba(36,52,48,.30)'); shade.addColorStop(1, 'rgba(45,62,51,0)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace;
  const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  material.addEventListener('dispose', () => map.dispose());
  return material;
}
