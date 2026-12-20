import { treeSightline } from '../TreeSightline';
import { canopyWind } from '../CanopyWind';
import { CanvasTexture, DoubleSide, Float32BufferAttribute, Group, Scene, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three';
import { gardenGeometry } from '../BotanicalGeometry';
import { gardenRandom } from '../ValleySky';
import type { TraversalCollider } from '../../player/TraversalCollisionSystem';

export type CinderGeometry = ReturnType<typeof gardenGeometry>;
export type Point = [number, number, number];
const tau = Math.PI * 2;
const up = new Vector3(0, 1, 0);

/** A tapering length of timber with the grain following its curved centreline. */
export function branch(geo: CinderGeometry, points: Point[], widths: number[], colors: string[], sides = 8) {
  const rings: number[][] = [];
  const spine = points.map(p => new Vector3(...p));
  for (let j = 0; j < points.length; j++) {
    const tangent = spine[Math.min(j + 1, spine.length - 1)].clone().sub(spine[Math.max(0, j - 1)]).normalize();
    const axis = Math.abs(tangent.z) < 0.82 ? new Vector3(0, 0, 1) : up;
    const across = new Vector3().crossVectors(tangent, axis).normalize();
    const radial = new Vector3().crossVectors(across, tangent).normalize();
    const radius = widths[j];
    const ring: number[] = [];
    for (let i = 0; i < sides; i++) {
      const angle = i * tau / sides, ridge = 1 + 0.065 * Math.sin(i * 7 + j * 0.35);
      const p = spine[j].clone().addScaledVector(across, Math.cos(angle) * radius * ridge)
        .addScaledVector(radial, Math.sin(angle) * radius * ridge);
      ring.push(geo.vertex(p.x, p.y, p.z, colors[i % colors.length]));
    }
    if (j) {
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides, prev = rings[j - 1];
        geo.tri(prev[i], ring[i], prev[next]); geo.tri(prev[next], ring[i], ring[next]);
      }
    }
    rings.push(ring);
  }
  const last = rings[rings.length - 1];
  const end = points[points.length - 1];
  const center = geo.vertex(...end, colors[0]);
  last.forEach((v, i) => geo.tri(center, last[(i + 1) % sides], v));
}

export function meadowMesh(geo: CinderGeometry, name: string) {
  const mesh = new Mesh(geo.finish(), new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.92 }));
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

const bark = ['#534037', '#705248', '#93694e', '#684b40', '#7c604d'];

function cypressFoliage() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const brush = canvas.getContext('2d')!, random = gardenRandom(33687);
  // Branchlets overlap into fans; the broken edge lets sky through the last few needles.
  const paints = ['#b7bcaa', '#ced1b2', '#e2e0c1', '#f1e9bd', '#aab6a5'];
  for (let spray = 0; spray < 22; spray++) {
    const x = 120 + (random() - 0.5) * 36, y = 249 - random() * 24;
    const angle = -Math.PI / 2 + (random() - 0.5) * 1.05;
    const length = 144 + random() * 81;
    brush.strokeStyle = '#a4ab98';
    brush.lineWidth = 1.6;
    brush.beginPath(); brush.moveTo(x, y);
    brush.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    brush.stroke();
    for (let n = 0; n < 19; n++) {
      const t = n / 20, width = (1 - t) * 37 + 9;
      for (const side of [-1, 1]) {
        const startX = x + Math.cos(angle) * length * t, startY = y + Math.sin(angle) * length * t;
        const reach = width * (0.72 + random() * 0.55);
        const a = angle + side * (0.29 + random() * 0.49);
        const endX = startX + Math.cos(a) * reach, endY = startY + Math.sin(a) * reach;
        const broad = (1 - t) * 4.1 + 1.5;
        brush.fillStyle = paints[Math.floor(random() * paints.length)];
        brush.beginPath(); brush.moveTo(startX, startY);
        brush.quadraticCurveTo((startX + endX) * 0.5 - Math.sin(a) * broad, (startY + endY) * 0.5 + Math.cos(a) * broad, endX, endY);
        brush.quadraticCurveTo((startX + endX) * 0.5 + Math.sin(a) * broad, (startY + endY) * 0.5 - Math.cos(a) * broad, startX, startY);
        brush.fill();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new MeshStandardMaterial({ map: texture, vertexColors: true, alphaTest: 0.38, roughness: 0.92, side: DoubleSide });
  canopyWind(material, 'cypress');
  material.addEventListener('dispose', () => texture.dispose());
  return material;
}

function makeCypress(seed: number, leafMaterial: MeshStandardMaterial) {
  const random = gardenRandom(seed);
  const tree = new Group(), trunk = gardenGeometry(), sprays = gardenGeometry(), uv: number[] = [];
  branch(trunk, [[0, -0.04, 0], [0.03, 0.26, 0], [0.047, 0.7, 0], [0.066, 0.94, 0]], [0.037, 0.026, 0.011, 0.004], bark);
  for (let layer = 0; layer < 11; layer++) {
    const t = layer / 11, y = 0.09 + t * 0.79;
    const spread = 0.147 * Math.sin((0.30 + t * 0.68) * Math.PI) + 0.011;
    const count = 12 - Math.floor(t * 3), a0 = layer * 2.399;
    for (let j = 0; j < count; j++) {
      const a = j / count * tau + a0 + (random() - 0.5) * 0.35;
      const dx = Math.cos(a), dz = Math.sin(a), tilt = (random() - 0.5) * 0.036;
      const reach = spread * (0.80 + random() * 0.30);
      const length = (0.26 - t * 0.105) * (0.88 + random() * 0.24);
      const height = y + random() * 0.031;
      const halfWidth = 0.058 + spread * (0.51 + random() * 0.29);
      let last: number[] | null = null;
      const sunward = Math.cos(a - 2.3) * 0.5 + 0.5;
      const edges = sunward > 0.62 ? ['#83906c', '#9c9d6d'] : ['#5e7764', '#6e846a'];
      for (let k = 0; k <= 2; k++) {
        const u = k / 2, reachAtHeight = reach * (0.5 + 0.5 * Math.sin(u * Math.PI * 0.88));
        const row: number[] = [];
        for (let side = -1; side <= 1; side++) {
          const crimp = side === 0 ? reach * 0.13 : 0;
          const along = reachAtHeight + crimp;
          row.push(sprays.vertex(0.055 * y + dx * along - dz * halfWidth * side + tilt * u, height + u * length,
            dz * along + dx * halfWidth * side, k === 0 ? '#4b6354' : edges[k - 1]));
          uv.push((side + 1) * 0.5, u);
        }
        if (last) for (let col = 0; col < 2; col++) {
          sprays.tri(last[col], last[col + 1], row[col]); sprays.tri(last[col + 1], row[col + 1], row[col]);
        }
        last = row;
      }
    }
  }
  const needles = sprays.finish();
  needles.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  const crown = new Mesh(needles, leafMaterial);
  crown.name = 'Mediterranean cypress sprays';
  crown.castShadow = crown.receiveShadow = true;
  const bole = meadowMesh(trunk, 'Cypress bole');
  treeSightline(bole.material);
  tree.add(bole, crown);
  return tree;
}

function makeCrowPerch() {
  const wood = gardenGeometry();
  const charcoal = ['#54433e', '#6e5447', '#795a47', '#574747'];
  branch(wood, [[0, -0.1, 0], [-0.08, 0.67, 0.02], [0.09, 1.45, 0], [0.42, 2.37, -0.06],
  [0.32, 2.98, -0.2], [0.52, 3.53, -0.23]], [0.37, 0.29, 0.235, 0.166, 0.083, 0.012], charcoal);
  branch(wood, [[0.22, 1.8, -0.04], [0.62, 2.27, 0.06], [0.91, 2.48, 0.21], [1.10, 2.76, 0.29],
  [1.52, 2.78, 0.42], [1.77, 2.86, 0.48]], [0.17, 0.13, 0.1, 0.072, 0.052, 0.013], charcoal);
  branch(wood, [[0.01, 1.25, 0], [-0.56, 1.59, 0.2], [-0.98, 2.16, 0.12], [-1.41, 2.43, 0.22]], [0.16, 0.12, 0.056, 0.009], charcoal);
  branch(wood, [[-0.61, 1.66, 0.16], [-0.64, 2.05, 0.4], [-0.75, 2.39, 0.44]], [0.08, 0.052, 0.01], charcoal);
  for (let i = 0; i < 5; i++) {
    const angle = i * tau / 5;
    branch(wood, [[0, 0.4, 0], [0.34 * Math.cos(angle), 0.13, 0.34 * Math.sin(angle)],
    [0.72 * Math.cos(angle), 0.008, 0.72 * Math.sin(angle)]], [0.13, 0.10, 0.018], charcoal);
  }
  const perch = meadowMesh(wood, 'Fire-scarred crow perch');
  treeSightline(perch.material);
  return perch;
}

export function mountCinderShelterbelt(scene: Scene, center: Vector3, colliders: TraversalCollider[]) {
  const group = new Group();
  group.name = 'Meadow shelterbelt';
  group.position.copy(center);
  const stands: [number, number, number, number][] = [
    [14.7, 3.4, 6.5, 0.95], [16.0, 4.75, 4.65, 0.84], [15.3, 0.65, 5.1, 0.85],
    [12.4, -12.6, 6.0, 0.82], [14.2, -12.3, 4.15, 0.95], [4.4, -17.4, 4.7, 0.74],
    [-6.4, -16.2, 6.3, 0.85], [-8.0, -16.7, 4.0, 0.91], [-15.4, 9.5, 5.65, 1.04],
    [-16.7, 7.9, 3.9, 0.77], [4.1, 17.7, 5.4, 0.81], [5.9, 17.65, 4.1, 1.0],
  ];
  const leaves = cypressFoliage();
  stands.forEach(([x, z, height, girth], i) => {
    const tree = makeCypress(9185 + i * 7919, leaves);
    tree.position.set(x, 0, z);
    tree.scale.set(height * girth, height, height * girth);
    tree.rotation.y = i * 2.399;
    group.add(tree);
    colliders.push({ kind: 'circle', x: center.x + x, z: center.z + z, radius: height * 0.055 + 0.12 });
  });
  const perch = makeCrowPerch();
  perch.position.set(-13.31, 0, -5.75);
  group.add(perch);
  colliders.push({ kind: 'circle', x: center.x - 13.31, z: center.z - 5.75, radius: 0.44 });
  // An old field boundary gives the fox bell at the end of the barley trail a hanging place.
  const fence = gardenGeometry();
  const rails: Point[] = [[16.93, 1.48, 14.96], [18.12, 1.18, 14.37], [19.29, 0.91, 13.90], [20.31, 0.42, 13.76]];
  for (const [index, [x, h, z]] of rails.entries()) {
    branch(fence, [[x, -0.03, z], [x - 0.03, h * 0.57, z], [x + 0.045, h, z + 0.025]], [0.113, 0.095, 0.073], bark, 6);
    colliders.push({kind: 'circle', x: center.x + x, z: center.z + z, radius: 0.13});
    if (!index) continue;
    const [px, ph, pz] = rails[index - 1];
    for (const level of [0.33, 0.68]) {
      branch(fence, [[px, ph * level, pz], [(px + x) / 2, (ph + h) * level / 2 - 0.04, (z + pz) / 2], [x, h * level, z]], [0.047, 0.048, 0.036], bark, 6);
    }
    const dx = x - px, dz = z - pz;
    colliders.push({kind: 'box', x: center.x + (x + px) / 2, z: center.z + (z + pz) / 2,
      halfX: Math.hypot(dx,dz)/2, halfZ: 0.06, rotation: Math.atan2(dz,dx)});
  }
  branch(fence, [[16.96,1.38,14.96],[16.78,1.39,14.76],[16.58,1.36,14.60]], [0.056,0.047,0.031], bark, 6);
  group.add(meadowMesh(fence,'Weathered fox-bell fence'));
  scene.add(group);
}
