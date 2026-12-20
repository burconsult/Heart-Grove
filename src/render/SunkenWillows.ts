import { canopyWind } from './CanopyWind';
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { gardenRandom } from './ValleySky';
import type { TraversalCollider } from '../player/TraversalCollisionSystem';

const tau = Math.PI * 2;
const stands: [x: number, z: number, height: number, yaw: number][] = [
  [-16.5, 8.8, 6.5, -0.3],
  [-17.2, -4.3, 7.7, 0.41],
  [-13.7, -8.5, 5.0, -0.1],
  [-8.0, -13.3, 6.0, 0.5],
  [5.4, -15.5, 7.1, -1.3],
  [12.8, -6.2, 6.2, 0.8],
  [15.3, 2.8, 5.5, 1.4],
  [10.5, 10.4, 5.6, 2.3],
  [-7.6, 14.5, 4.5, 0.92],
  [-16.6, 13.6, 4.4, 1.3],
];

/** Wind-combed lanceolate leaves, painted along twelve long hanging stems. */
function paintWillow() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!,
    random = gardenRandom(9373);
  const leaves = ['#aac08a', '#96b994', '#c3cd8e', '#b9d2a5', '#a9cba4', '#dce0a5'];
  // Leave a gutter at both edges so the outer strands end before the next atlas tile.
  ctx.save();
  ctx.translate(128, 0);
  ctx.scale(.78, 1);
  ctx.translate(-128, 0);
  for (let stem = 0; stem < 17; stem++) {
    const start = 116 + random() * 26;
    const reach = (stem / 16 - 0.5) * 246 + (random() - 0.5) * 16;
    const end = 240 + random() * 130 - Math.abs(reach) * 0.3;
    const x = (t: number) => start + reach * (1 - Math.exp(-t * 4)) + Math.sin(t * 5 + stem) * 5 * t;
    ctx.strokeStyle = '#708d68';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(start, 4);
    for (let i = 0; i <= 30; i++) ctx.lineTo(x(i / 30), 4 + (i / 30) * end);
    ctx.stroke();
    for (let i = 1; i < 25; i++) {
      const t = (i + random() * 0.4) / 25,
        side = i % 2 ? 1 : -1;
      const xx = x(t),
        yy = 4 + t * end,
        length = (9 + 12 * Math.sin(Math.PI * t) + random() * 6) * (1 - t * 0.35);
      const lean = side * (2.5 + length * (1 - t) * 0.52);
      ctx.fillStyle = leaves[Math.floor(random() * leaves.length)];
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.quadraticCurveTo(xx + lean * 0.6 + side * 3, yy + length * 0.4, xx + lean, yy + length);
      ctx.quadraticCurveTo(xx + lean * 0.45 - side * 2.6, yy + length * 0.46, xx, yy);
      ctx.fill();
    }
  }
  ctx.restore();
  // An overhead spray joins neighboring curtains at their forks.
  ctx.save();
  ctx.translate(384, 192);
  for (let branch = 0; branch < 22; branch++) {
    const a = (branch * tau) / 22 + random() * 0.15;
    const reach = 52 + random() * 53;
    for (let i = 0; i < 14; i++) {
      const t = i / 14,
        axial = t * reach;
      for (const side of [-1, 1]) {
        const sideOffset = side * Math.sin(t * Math.PI) * (7 + random() * 18);
        const x = Math.cos(a) * axial - Math.sin(a) * sideOffset,
          y = Math.sin(a) * axial + Math.cos(a) * sideOffset;
        ctx.fillStyle = leaves[Math.floor(random() * leaves.length)];
        ctx.beginPath();
        ctx.ellipse(x, y, 9 + random() * 5, 2.6 + random() * 2, a + side * 0.47, 0, tau);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  // Timber UVs sample the reserved solid swatch beside the hanging tips.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 374, 10, 10);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeWillow(seed: number) {
  const random = gardenRandom(seed);
  const pos: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const tint = new Color();
  function vertex(p: Vector3, color: string, light: number, u = 0.008, v = 0.014) {
    pos.push(p.x, p.y, p.z);
    tint.set(color).multiplyScalar(light);
    colors.push(tint.r, tint.g, tint.b);
    uv.push(u, v);
    return pos.length / 3 - 1;
  }
  function timber(points: Vector3[], radii: number[], sides: number) {
    const rings: number[][] = [];
    const cross = new Vector3();
    for (let j = 0; j < points.length; j++) {
      const tangent = points[Math.min(j + 1, points.length - 1)]
        .clone()
        .sub(points[Math.max(0, j - 1)])
        .normalize();
      if (!j) cross.crossVectors(tangent, Math.abs(tangent.z) > .9 ? new Vector3(1,0,0) : new Vector3(0,0,1));
      cross.addScaledVector(tangent, -cross.dot(tangent)).normalize();
      const ortho = new Vector3().crossVectors(tangent, cross);
      const ring: number[] = [];
      for (let i = 0; i < sides; i++) {
        const a = (tau * i) / sides;
        const r = radii[j] * (1 + Math.cos(a * 4 + j * 0.34) * 0.12);
        ring.push(
          vertex(
            points[j]
              .clone()
              .addScaledVector(cross, r * Math.cos(a))
              .addScaledVector(ortho, r * Math.sin(a)),
            i % 4 === 0 ? '#887657' : '#6b6150',
            0.92 + 0.14 * Math.cos(a),
          ),
        );
      }
      if (j)
        for (let i = 0; i < sides; i++) {
          const k = (i + 1) % sides,
            prev = rings[j - 1];
          indices.push(prev[i], prev[k], ring[i], prev[k], ring[k], ring[i]);
        }
      rings.push(ring);
    }
  }
  function pendant(origin: Vector3, a: number, width: number, drop: number, color: string) {
    const rows: number[][] = [];
    const side = new Vector3(-Math.sin(a), 0, Math.cos(a));
    for (let j = 0; j < 5; j++) {
      const t = j / 4,
        rad = width * 0.62 * Math.sin(t * 2.3);
      const center = origin.clone().add(new Vector3(Math.cos(a) * rad, -drop * t, Math.sin(a) * rad));
      const w = width * (0.48 + 0.48 * Math.sin(t * 2.2));
      const row = [-1, 0, 1].map((k) =>
        vertex(
          center
            .clone()
            .addScaledVector(side, w * k)
            .add(new Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar((1 - Math.abs(k)) * w * 0.39)),
          color,
          1.04 - t * 0.16,
          0.25 + k * 0.222, // Avoid the solid timber texels at the hem.
          1 - t,
        ),
      );
      if (j)
        for (let i = 0; i < 2; i++) {
          const prev = rows[j - 1];
          indices.push(prev[i], row[i], prev[i + 1], prev[i + 1], row[i], row[i + 1]);
        }
      rows.push(row);
    }
  }
  function crown(origin: Vector3, width: number, color: string) {
    const mid = vertex(origin.clone().add(new Vector3(0, width * 0.19, 0)), color, 1.12, 0.75, 0.5);
    const ring: number[] = [];
    for (let j = 0; j < 9; j++) {
      const a = (tau * j) / 9;
      const shape = origin
        .clone()
        .add(new Vector3(Math.cos(a) * width, -width * 0.125, Math.sin(a) * width * 0.89));
      ring.push(vertex(shape, color, 1.01, 0.75 + Math.cos(a) * 0.249, 0.5 + Math.sin(a) * 0.47));
    }
    for (let j = 0; j < 9; j++) indices.push(mid, ring[(j + 1) % 9], ring[j]);
  }
  const spine = [
    new Vector3(0, 0, 0),
    new Vector3(-0.1, 0.58, 0),
    new Vector3(0.21, 1.48, 0.06),
    new Vector3(0.13, 2.27, -0.01),
    new Vector3(0.53, 3.28, 0.07),
  ];
  timber(spine, [0.48, 0.29, 0.23, 0.165, 0.05], 11);
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6;
    timber(
      [
        new Vector3(0, 0.54, 0),
        new Vector3(Math.cos(a) * 0.42, 0.13, Math.sin(a) * 0.42),
        new Vector3(Math.cos(a) * 0.84, 0.015, Math.sin(a) * 0.84),
      ],
      [0.16, 0.17, 0.025],
      6,
    );
  }
  const foliage = ['#90a878', '#a4b877', '#83a88c', '#adc482', '#91b88b', '#afbb73'];
  for (let b = 0; b < 12; b++) {
    const a = b * 2.399 + random() * 0.35,
      d = new Vector3(Math.cos(a), 0, Math.sin(a));
    const high = (b % 4) * 0.27 + random() * 0.32;
    const base = spine[(b % 3) + 1],
      length = 1.35 + random() * 0.86;
    const middle = base.clone().addScaledVector(d, length * 0.53);
    middle.y = 3.15 + high;
    const fork = base.clone().addScaledVector(d, length);
    fork.y = 3.52 + high;
    timber([base, middle, fork], [0.12, 0.069, 0.025], 7);
    for (let j = 0; j < 7; j++) {
      const dir = a + (j / 6 - 0.5) * 1.3,
        reach = 0.27 + random() * 0.78;
      const tip = fork
        .clone()
        .add(new Vector3(Math.cos(dir) * reach, 0.22 + 0.3 * random(), Math.sin(dir) * reach));
      timber([middle, tip], [0.042, 0.013], 5);
      crown(tip, 0.57 + random() * 0.25, foliage[(b + j + 1) % foliage.length]);
      pendant(tip, dir, 0.52 + random() * 0.36, 1.05 + random() * 1.04, foliage[(b + j) % foliage.length]);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createWaterWillows(center: Vector3, colliders: TraversalCollider[]) {
  const group = new Group();
  group.position.copy(center);
  group.name = 'Willow banks';
  const map = paintWillow();
  const leafMaterial = new MeshLambertMaterial({ map, vertexColors: true, side: DoubleSide, alphaTest: 0.26 });
  leafMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float foliage = smoothstep(0.035,0.11,vMapUv.x);
      outgoingLight += diffuseColor.rgb * vec3(0.33,0.47,0.37)*foliage;
      #include <opaque_fragment>
    `,
    );
  };
  canopyWind(leafMaterial, 'willow');
  leafMaterial.addEventListener('dispose', () => map.dispose());
  const variants = [makeWillow(72), makeWillow(891), makeWillow(416)];
  stands.forEach(([x, z, height, yaw], i) => {
    const mesh = new Mesh(variants[i % 3], leafMaterial);
    const scale = height / 4.75;
    mesh.userData.reflectInPond = true;
    mesh.name = 'Weeping willow';
    mesh.scale.setScalar(scale);
    mesh.rotation.y = yaw;
    mesh.position.set(x, 0, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    colliders.push({ kind: 'circle', x: center.x + x, z: center.z + z, radius: scale * 0.38 });
  });
  return group;
}
