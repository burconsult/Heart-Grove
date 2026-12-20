import { treeSightline } from './TreeSightline';
import { sculptDetail } from '../render/SculptDetail';
import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, SRGBColorSpace, Vector3,
} from 'three';
import { gardenRandom } from './ValleySky';

type LimbNode = [x: number, y: number, z: number, radius: number];

function growHeartWood() {
  const random = gardenRandom(751);
  const positions: number[] = [], colors: number[] = [], faces: number[] = [];
  const grain: number[] = [];
  const shade = new Color(), tangent = new Vector3(), side = new Vector3(), across = new Vector3();
  const crown: Vector3[] = [];

  function branch(nodes: LimbNode[], sides: number) {
    const curve = new CatmullRomCurve3(nodes.map(n => new Vector3(n[0], n[1], n[2])));
    const rings = (nodes.length - 1) * 4;
    const first = positions.length / 3;
    const phase = random() * 6.28;
    const colorStops = ['#786563', '#a48270', '#b7997e', '#927b72', '#b29b80', '#897668', '#c3a784'];
    const center = new Vector3(), offset = new Vector3();
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      curve.getPoint(t, center);
      curve.getTangent(t, tangent);
      if (r === 0) side.set(Math.abs(tangent.x) < 0.8 ? 1 : 0, 0, Math.abs(tangent.x) < 0.8 ? 0 : 1);
      side.addScaledVector(tangent, -side.dot(tangent)).normalize();
      across.crossVectors(tangent, side);
      const k = Math.min(nodes.length - 2, Math.floor(t * (nodes.length - 1)));
      const f = t * (nodes.length - 1) - k;
      const radius = nodes[k][3] * (1 - f) + nodes[k + 1][3] * f;
      for (let j = 0; j < sides; j++) {
        const a = Math.PI * 2 * j / sides + 0.32 * Math.sin(t * 3 + phase) + t * 0.46;
        const flute = 1 + 0.078 * Math.sin(5 * a + phase) + 0.042 * Math.cos(8 * a - 2 * t);
        offset.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a));
        positions.push(center.x + offset.x * flute * radius, center.y + offset.y * flute * radius, center.z + offset.z * flute * radius);
        shade.set(colorStops[(j + Math.floor(phase)) % colorStops.length]);
        shade.multiplyScalar(0.86 + 0.12 * Math.cos(t * 10 + j) + 0.22 * Math.max(0, offset.y));
        colors.push(shade.r, shade.g, shade.b);
        grain.push(Math.cos(a), Math.sin(a), t * nodes.length, Math.min(1, radius * 2.6));
        if (r > 0) {
          const b = first + r * sides + j, bn = first + r * sides + (j + 1) % sides;
          faces.push(b - sides, bn - sides, b, bn - sides, bn, b);
        }
      }
    }
    return curve;
  }

  // Buttress roots twist into one side of the fluted bole and disappear beneath the turf.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + random() * 0.25;
    const x = Math.cos(a), z = Math.sin(a);
    const reach = 1.72 + random() * 0.46;
    branch([[x * reach, -0.15, z * reach, 0.055], [x * 1.43, 0.09, z * 1.48, 0.18],
      [x * 0.9, 0.33, z * 0.87, 0.34], [x * 0.43, 0.86, z * 0.46 + 0.09, 0.31],
      [x * 0.23 - 0.03, 1.65, z * 0.25 + 0.26, 0.18]], 9);
  }
  const trunk = branch([[0, -0.19, 0, 0.91], [0.12, 0.55, -0.02, 0.77],
    [-0.13, 1.44, 0.2, 0.62], [-0.37, 2.43, 0.81, 0.53],
    [-0.22, 3.52, 1.27, 0.42], [0.16, 4.47, 1.27, 0.31],
    [0.23, 5.38, 1.07, 0.19], [0.54, 6.29, 1.42, 0.05]], 22);

  // The lower limbs stretch horizontally. The leader and the shorter upper limbs make a loose dome.
  const branches = [
    [0.37, -0.92, 4.35, 4.70], [0.41, 2.23, 3.90, 4.78], [0.48, 0.2, 4.15, 5.17],
    [0.50, -2.55, 4.30, 5.14], [0.60, 1.15, 3.50, 5.58], [0.60, 3.02, 3.40, 5.80],
    [0.66, -1.57, 3.23, 6.20], [0.72, 0.45, 2.76, 6.53], [0.81, 2.38, 2.47, 6.83],
    [0.84, -3.06, 2.06, 7.00], [0.88, -0.58, 1.60, 7.15],
  ];
  for (const [start, a, span, height] of branches) {
    const base = trunk.getPoint(start), dx = Math.cos(a), dz = Math.sin(a);
    const upper = height - base.y;
    const tip = new Vector3(base.x + dx * span, height, base.z + dz * span);
    const limb = branch([[base.x, base.y, base.z, 0.33 - 0.15 * start],
      [base.x + dx * span * 0.23 - dz * 0.24, base.y + upper * 0.57, base.z + dz * span * 0.23 + dx * 0.24, 0.225],
      [base.x + dx * span * 0.60, base.y + upper * 0.78, base.z + dz * span * 0.60, 0.155],
      [base.x + dx * span * 0.83 + dz * 0.12, height - 0.42, base.z + dz * span * 0.83 - dx * 0.12, 0.10],
      [tip.x, tip.y, tip.z, 0.028]], 11);
    crown.push(tip);
    for (let j = 0; j < 6; j++) {
      const origin = limb.getPoint(0.38 + j * 0.106);
      const bearing = a + (j % 2 ? -1 : 1) * (0.63 + random() * 0.55);
      const length = 0.74 + random() * 0.85;
      const end = new Vector3(origin.x + Math.cos(bearing) * length, origin.y + 0.47 + random() * 0.58, origin.z + Math.sin(bearing) * length);
      const middle = origin.clone().lerp(end, 0.53);
      middle.y -= 0.085;
      branch([[origin.x, origin.y, origin.z, 0.098], [middle.x, middle.y, middle.z, 0.058],
        [end.x, end.y, end.z, 0.012]], 7);
      crown.push(end);
      for (const turn of [-0.91, 0.84]) {
        const fine = bearing + turn;
        const twig = new Vector3(middle.x + 0.76 * Math.cos(fine), middle.y + 0.63, middle.z + 0.76 * Math.sin(fine));
        branch([[middle.x, middle.y, middle.z, 0.047],
          [middle.x + Math.cos(fine) * 0.36, middle.y + 0.33, middle.z + Math.sin(fine) * 0.36, 0.032],
          [twig.x, twig.y, twig.z, 0.009]], 6);
        crown.push(twig);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('barkGrain', new Float32BufferAttribute(grain, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return { geometry, crown };
}

/** A translucent-edged botanical silhouette, painted once and shared by the entire canopy. */
function paintBlossomSpray() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const random = gardenRandom(8159);
  const paint = (x: number, y: number, rx: number, ry: number, a: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
    ctx.fill();
  };
  const shadows = ['#c78390', '#dfa0a1', '#e9a998', '#d698a3'];
  const middles = ['#f3abb4', '#f5bab5', '#ffd1b7', '#f6c0c5'];
  const lights = ['#ffded5', '#ffdfc4', '#fff1dc', '#f8d1db', '#ffede4'];
  const lobes = [[62, 123, 32], [115, 79, 38], [169, 87, 29], [194, 119, 32], [128, 148, 39], [88, 160, 28]];
  const blooms: [number, number, number][] = [];
  for (const [x, y, rad] of lobes) {
    for (let j = 0; j < 14; j++) {
      const a = random() * Math.PI * 2, r = Math.sqrt(random()) * rad;
      const cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r * 0.95;
      paint(cx + 3, cy + 5, 8 + random() * 6.8, 4 + random() * 4, a, shadows[j % shadows.length]);
      if (j % 2 === 0) blooms.push([cx, cy, 8 + random() * 7.4]);
    }
  }
  for (const [x, y, radius] of blooms.sort((a, b) => b[1] - a[1])) {
    const i = Math.floor(random() * lights.length), tilt = random() * Math.PI;
    for (let j = 0; j < 5; j++) {
      const a = tilt + j * Math.PI * 2 / 5;
      paint(x + Math.cos(a) * radius * 0.59, y + Math.sin(a) * radius * 0.46,
        radius * 0.58, radius * 0.35, a, Math.sin(a) < 0.3 ? lights[i] : middles[i % middles.length]);
    }
    paint(x, y, radius * 0.23, radius * 0.18, tilt, '#eaa887');
    paint(x - 0.7, y - 0.8, radius * 0.095, radius * 0.085, tilt, '#ffead5');
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createHeartTree() {
  const { geometry, crown } = growHeartWood();
  const bark = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
  bark.material.userData.finish = 'bark';
  bark.material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec4 barkGrain; varying vec4 vFibres;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFibres = barkGrain;');
    shader.fragmentShader = 'varying vec4 vFibres;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float around = atan(vFibres.y, vFibres.x);
      float furrow = sin(around * 67.0 + 2.5 * sin(around * 6.0 + vFibres.z * 2.0));
      float breakup = sin(vFibres.z * 9.0 + around * 11.0);
      float groove = smoothstep(0.59, 1.0, furrow) * smoothstep(-0.9, 0.27, breakup);
      diffuseColor.rgb *= 1.0 - groove * 0.22 * vFibres.w;
    `);
  };
  treeSightline(bark.material);
  bark.castShadow = bark.receiveShadow = true;
  bark.name = 'Carved heartwood and buttress roots';
  const group = new Group();
  group.name = 'Heart tree';
  sculptDetail(bark, 0.10);
  group.add(bark);

  const spray = new BufferGeometry();
  // A softly curved spray catches light across its surface and reads from beneath the boughs.
  spray.setAttribute('position', new Float32BufferAttribute([
    0, 0.22, 0, -0.95, -0.1, -0.72, 0, 0.01, -0.82, 0.94, -0.04, -0.72,
    0.97, -0.12, 0.65, 0, -0.04, 0.82, -0.95, -0.18, 0.69,
  ], 3));
  spray.setAttribute('uv', new Float32BufferAttribute([0.5, 0.5, 0, 0, 0.5, 0, 1, 0, 1, 1, 0.5, 1, 0, 1], 2));
  spray.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 6, 5, 0, 1, 6]);
  spray.computeVertexNormals();
  const map = paintBlossomSpray();
  // A painted illumination field keeps the paper-thin blossom undersides softly backlit.
  const material = new MeshBasicMaterial({ map, alphaTest: 0.37, side: DoubleSide });
  treeSightline(material);
  const random = gardenRandom(4826);
  // Interleave branches so reduced detail and earlier stages still retain the full crown silhouette.
  for (let i = crown.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [crown[i], crown[j]] = [crown[j], crown[i]];
  }
  const flowers = new InstancedMesh(spray, material, crown.length * 5);
  flowers.name = 'Heart oak blossom sprays';
  const dummy = new Object3D(), tint = new Color();
  const warm = new Color('#fffae6'), cool = new Color('#d499a8');
  for (let i = 0; i < flowers.count; i++) {
    const p = crown[i % crown.length];
    const a = random() * Math.PI * 2;
    const r = i < crown.length ? 0.06 : random() * 0.8;
    const scale = 0.62 + random() * 0.62;
    dummy.position.set(p.x + Math.cos(a) * r, p.y + random() * 0.32 - r * 0.2, p.z + Math.sin(a) * r);
    dummy.rotation.set(0.18 + random() * 0.76, a, (random() - 0.5) * 0.88, 'YXZ');
    dummy.scale.set(scale, scale, scale * (0.75 + random() * 0.32));
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    const towardSun = (p.z * 0.72 - p.x * 0.44) * 0.078;
    const exposure = (p.y - 3.7) * 0.19 + towardSun + random() * 0.29;
    tint.copy(cool).lerp(warm, Math.max(0, Math.min(1, exposure)));
    flowers.setColorAt(i, tint);
  }
  flowers.castShadow = true;
  flowers.computeBoundingSphere();
  group.add(flowers);
  return {
    group, crown,
    setDetail(low: boolean, healing: number) {
      const layers = 0.16 + (low ? 3.34 : 4.84) * healing;
      flowers.count = Math.min(crown.length * 5, Math.round(crown.length * layers));
      material.color.set('#f3c0c1').lerp(new Color('#fffce6'), healing);
    },
    dispose() {
      bark.geometry.dispose();
      bark.material.dispose();
      flowers.dispose();
      spray.dispose();
      material.dispose();
      map.dispose();
    },
  };
}
