import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { gardenRandom } from './ValleySky';
import { weatheredStoneMaterial } from './WeatheredStone';
import { gardenBoundary } from './ValleyTerrain';
import type { GameSceneId } from './regions/types';

type Ground = (x: number, z: number) => number;
const tau = Math.PI * 2;
const banks = {
  hub: {
    stone: '#a99b86',
    foot: '#615e51',
    moss: '#818956',
    blade: '#81925b',
    tip: '#d8c786',
    spike: '#dec6b0',
  },
  sunken_garden: {
    stone: '#9ba597',
    foot: '#525f5a',
    moss: '#7a9569',
    blade: '#679374',
    tip: '#b7bc79',
    spike: '#96694d',
  },
  cinder_meadow: {
    stone: '#a18b7c',
    foot: '#61554d',
    moss: '#a59b72',
    blade: '#a49a5c',
    tip: '#dcc283',
    spike: '#ae7653',
  },
  mosslight_hollow: {
    stone: '#88948c',
    foot: '#475453',
    moss: '#718956',
    blade: '#507e66',
    tip: '#a3b78a',
    spike: '#c3bb85',
  },
  cloudmill_ridge: {
    stone: '#afb2b9',
    foot: '#6a6e7d',
    moss: '#91a085',
    blade: '#849f8d',
    tip: '#bfc89c',
    spike: '#bba6cc',
  },
};

/** A chipped shoulder and a distinct crest preserve the planes of a weathered stone in soft light. */
function fieldstone(id: GameSceneId, seed: number) {
  const palette = banks[id],
    random = gardenRandom(seed),
    geo = gardenGeometry();
  const top = new Color(palette.stone),
    foot = new Color(palette.foot),
    moss = new Color(palette.moss),
    tint = new Color();
  const wet = id === 'sunken_garden',
    split = id === 'cloudmill_ridge' || id === 'cinder_meadow';
  // Long broken faces meet at clipped corners. The water garden rounds those corners more deeply.
  const corners = [
    [1, 0.14],
    [0.93, 0.61],
    [0.52, 0.85],
    [-0.43, 0.96],
    [-0.81, 0.73],
    [-1, 0.36],
    [-0.96, -0.54],
    [-0.57, -0.86],
    [0.31, -0.91],
    [0.8, -0.62],
  ];
  const sides = corners.length;
  const outline = corners.map(([x, z]) => [
    x * (0.88 + random() * 0.21),
    z * (0.84 + random() * 0.26),
    random(),
  ]);
  const rings = [
    [-0.38, 0.79],
    [0.1, 0.98],
    [0.32, 1],
    [0.43, split ? 0.97 : 0.92],
    [0.53, split ? 0.89 : 0.85],
    [0.71, 0.85],
    [0.8, 0.71],
    [0.82, 0.38],
  ];
  let previous: number[] = [];
  for (let row = 0; row < rings.length; row++) {
    const [y, radius] = rings[row];
    const ring = outline.map(([dx, dz, wear]) => {
      const x = dx * radius + y * 0.16,
        z = dz * radius - y * 0.13;
      const height = y * (1 + 0.21 * dx - 0.18 * dz) + (wear - 0.5) * (row > 4 ? 0.085 : 0.16);
      const mossCover = MathUtils.smoothstep(row + wear + dx * 0.65, 3.8, 6.3);
      tint.copy(foot).lerp(top, MathUtils.clamp(0.33 + y * 0.72 + wear * 0.08, 0, 1));
      tint.lerp(moss, mossCover * (split ? 0.35 : wet ? 0.69 : 0.83));
      return geo.vertex(x, height, z, tint);
    });
    ring.forEach((v, i) => {
      if (!previous.length) return;
      const j = (i + 1) % sides;
      geo.tri(previous[i], v, previous[j]);
      geo.tri(v, ring[j], previous[j]);
    });
    previous = ring;
  }
  const crest = geo.vertex(0.14, 0.85, -0.12, top.clone().lerp(moss, 0.42));
  previous.forEach((v, i) => geo.tri(crest, previous[(i + 1) % sides], v));
  const stone = geo.finish().toNonIndexed();
  // Blend broad fracture planes with the bevel normals so the cap catches the light.
  const soft = stone.getAttribute('normal').clone();
  stone.computeVertexNormals();
  const normals = stone.getAttribute('normal');
  for (let i = 0; i < normals.count; i++) {
    const blend = wet ? 0.66 : 0.31;
    const x = normals.getX(i) * (1 - blend) + soft.getX(i) * blend,
      y = normals.getY(i) * (1 - blend) + soft.getY(i) * blend,
      z = normals.getZ(i) * (1 - blend) + soft.getZ(i) * blend;
    const length = Math.hypot(x, y, z) || 1;
    normals.setXYZ(i, x / length, y / length, z / length);
  }
  return stone;
}

function bankPlant(id: GameSceneId) {
  const g = gardenGeometry(),
    random = gardenRandom(14327),
    p = banks[id];
  const fern = id === 'mosslight_hollow',
    reed = id === 'sunken_garden',
    willowherb = id === 'hub',
    alpine = id === 'cloudmill_ridge';
  for (let blade = 0; blade < (fern ? 8 : 16); blade++) {
    const a = blade * 2.399 + random() * 0.6,
      cx = Math.cos(a),
      cz = Math.sin(a),
      length = 0.48 + random() * 0.52;
    const h = length * (alpine ? 0.46 : reed ? 1.16 : 0.82),
      reach = length * (fern ? 0.85 : 0.42),
      w = fern ? 0.013 : 0.016 + random() * 0.021;
    const yAt = (t: number) => h * (t - 0.34 * t * t),
      rAt = (t: number) => 0.04 + reach * (t * 0.23 + t * t * 0.77);
    let left = 0,
      right = 0;
    for (let row = 0; row < 5; row++) {
      const t = row / 4,
        r = rAt(t),
        y = yAt(t),
        width = w * (1 - t * 0.97);
      const l = g.vertex(cx * r - cz * width, y, cz * r + cx * width, row < 2 ? p.blade : p.tip);
      const b = g.vertex(
        cx * r + cz * width,
        y + width * 0.6,
        cz * r - cx * width,
        row === 4 ? p.tip : p.blade,
      );
      if (row) {
        g.tri(left, right, l);
        g.tri(right, b, l);
      }
      left = l;
      right = b;
    }
    if (fern) {
      for (let i = 1; i <= 7; i++)
        for (const side of [-1, 1]) {
          const t = i / 8.1,
            r = rAt(t),
            y = yAt(t),
            leaf = (0.05 + 0.092 * Math.sin(t * Math.PI)) * (1 - t * 0.7) * length;
          const root = g.vertex(cx * r, y, cz * r, p.blade),
            tip = g.vertex(
              cx * (r + 0.066) + cz * side * leaf,
              y + 0.023,
              cz * (r + 0.066) - cx * side * leaf,
              p.tip,
            );
          const mid = g.vertex(
            cx * (r + 0.059) + cz * side * leaf * 0.46,
            y + 0.05,
            cz * (r + 0.059) - cx * side * leaf * 0.46,
            p.blade,
          );
          g.tri(root, mid, tip);
        }
    } else if (blade % 4 === 0) {
      const x = cx * rAt(1),
        z = cz * rAt(1),
        y = yAt(1);
      const parts = reed ? 3 : 5;
      for (let i = 0; i < parts; i++) {
        const h = i * (reed ? 0.044 : 0.037),
          side = (i % 2 ? 1 : -1) * (reed ? 0.012 : 0.04),
          width = reed ? 0.023 : willowherb ? 0.027 : 0.019;
        const l = g.vertex(x - cz * width, y + h, z + cx * width, p.spike),
          rr = g.vertex(x + cz * width, y + h, z - cx * width, p.spike);
        const tip = g.vertex(x + cx * side, y + h + 0.07, z + cz * side, p.tip),
          mid = g.vertex(x + cx * width, y + h + 0.017, z + cz * width, p.spike);
        g.tri(l, mid, tip);
        g.tri(mid, rr, tip);
      }
    }
  }
  return g.finish();
}

/** Loose stone falls and rooted grass drifts gather in banks, with broad open vistas between them. */
export function createGardenVerge(
  id: GameSceneId,
  heightAt: Ground,
  shadeRoots: (x: number, z: number, rx: number, rz: number, opacity: number) => void,
) {
  const group = new Group(),
    random = gardenRandom(7037 + id.charCodeAt(0) * 61),
    pose = new Object3D(),
    tint = new Color();
  const material = weatheredStoneMaterial(),
    stoneMeshes = [0, 1, 2].map((i) => new InstancedMesh(fieldstone(id, 8749 + i * 819), material, 80));
  const blades = new InstancedMesh(
    bankPlant(id),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: DoubleSide }),
    530,
  );
  const amounts = [0, 0, 0];
  const plants: { rank: number; matrix: typeof pose.matrix; tint: Color }[] = [];
  const shadePoints: number[] = [],
    shadeColors: number[] = [],
    shadeIndices: number[] = [];
  function darkenFoot(x: number, z: number, along: number, across: number, angle: number) {
    const start = shadePoints.length / 3,
      sides = 12;
    for (const radius of [0.32, 0.78, 1.12, 1.39])
      for (let i = 0; i < sides; i++) {
        const a = (i * tau) / sides,
          lx = Math.cos(a) * along * radius,
          lz = Math.sin(a) * across * radius;
        const px = x + lx * Math.cos(angle) - lz * Math.sin(angle),
          pz = z + lx * Math.sin(angle) + lz * Math.cos(angle);
        shadePoints.push(px, heightAt(px, pz) + 0.013, pz);
        shadeColors.push(0.069, 0.067, 0.048, radius < 0.8 ? 0.28 : radius < 1.2 ? 0.095 : 0);
      }
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < sides; i++) {
        const a = start + row * sides + i,
          b = start + row * sides + ((i + 1) % sides);
        shadeIndices.push(a, b + sides, a + sides, a, b, b + sides);
      }
  }
  const offset = id === 'cloudmill_ridge' ? 0.32 : id === 'cinder_meadow' ? 0.65 : 0;
  for (let stand = 0; stand < 20; stand++) {
    const angle = ((stand + 0.62 * random()) * tau) / 20 + offset,
      bedding = angle + Math.PI * 0.5 + (random() - 0.5) * 0.39;
    const r = gardenBoundary(id, angle) + 0.6 + random() * 3.8;
    const x = Math.cos(angle) * r,
      z = Math.sin(angle) * r,
      big = id === 'cloudmill_ridge' ? 1.34 : id === 'sunken_garden' ? 0.64 : 0.95;
    shadeRoots(x, z, 3.8, 3.1, 0.45);
    const stoneCount = stand % 3 === 0 ? 8 : 3;
    const footprint: { x: number; z: number; l: number; w: number; angle: number }[] = [];
    for (let j = 0; j < stoneCount; j++) {
      const travel = (j - (stoneCount - 1) * 0.5) * 0.84 + (random() - 0.5) * 1.24;
      const px = x + travel * Math.cos(bedding) + Math.cos(angle) * random() * 1.16;
      const pz = z + travel * Math.sin(bedding) + Math.sin(angle) * random() * 1.16;
      const size = big * (0.4 + random() ** 2 * 0.96) * (j % 4 === 0 ? 1.15 : 0.8);
      const variant = j % 3,
        wet = id === 'sunken_garden';
      pose.position.set(px, heightAt(px, pz) - size * 0.16, pz);
      pose.rotation.set((random() - 0.5) * 0.12, -bedding + (random() - 0.5) * 0.45, (random() - 0.5) * 0.16);
      pose.scale.set(
        size * (1.12 + random() * 0.6),
        size * (wet ? 0.56 : 0.61 + random() * 0.32),
        size * (0.6 + random() * 0.23),
      );
      footprint.push({ x: px, z: pz, l: pose.scale.x, w: pose.scale.z, angle: -pose.rotation.y });
      darkenFoot(px, pz, pose.scale.x, pose.scale.z, -pose.rotation.y);
      pose.updateMatrix();
      stoneMeshes[variant].setMatrixAt(amounts[variant], pose.matrix);
      tint.setScalar(0.87 + random() * 0.22);
      stoneMeshes[variant].setColorAt(amounts[variant]++, tint);
    }
    for (let j = 0, attempt = 0; j < 25 && attempt < 65; attempt++) {
      const travel = (random() + random() - 1) * 5.2,
        depth = (random() + random() - 1) * 2.85;
      const px = x + Math.cos(bedding) * travel + Math.cos(angle) * depth,
        pz = z + Math.sin(bedding) * travel + Math.sin(angle) * depth;
      if (
        footprint.some((stone) => {
          const dx = px - stone.x,
            dz = pz - stone.z,
            cs = Math.cos(stone.angle),
            sn = Math.sin(stone.angle);
          return ((dx * cs + dz * sn) / stone.l) ** 2 + ((dz * cs - dx * sn) / stone.w) ** 2 < 0.97;
        })
      )
        continue;
      const s = (0.51 + random() * 0.67) * (id === 'mosslight_hollow' ? 1.25 : 1);
      pose.position.set(px, heightAt(px, pz) - 0.035, pz);
      pose.rotation.set(0, random() * tau, 0);
      pose.scale.set(s, s * (0.75 + random() * 0.4), s);
      pose.updateMatrix();
      plants.push({
        rank: j * 20 + stand,
        matrix: pose.matrix.clone(),
        tint: new Color().setScalar(0.72 + random() * 0.35),
      });
      j++;
    }
  }
  stoneMeshes.forEach((mesh, i) => {
    mesh.count = amounts[i];
    mesh.name = 'Weathered bank stone';
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  });
  const contact = new BufferGeometry();
  contact.setAttribute('position', new Float32BufferAttribute(shadePoints, 3));
  contact.setAttribute('color', new Float32BufferAttribute(shadeColors, 4));
  contact.setIndex(shadeIndices);
  const underlay = new Mesh(
    contact,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  underlay.name = 'Stone contact shadows';
  underlay.renderOrder = -1;
  group.add(underlay);
  plants
    .sort((a, b) => a.rank - b.rank)
    .forEach((plant, i) => {
      blades.setMatrixAt(i, plant.matrix);
      blades.setColorAt(i, plant.tint);
    });
  blades.count = plants.length;
  blades.name = 'Bank vegetation';
  blades.computeBoundingSphere();
  group.add(blades);
  return group;
}
