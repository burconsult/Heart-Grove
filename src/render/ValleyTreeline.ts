import {
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  SRGBColorSpace,
} from 'three';
import { GROVE_ARRIVAL } from '../content/layout/worldLayout';
import { gardenGeometry } from './BotanicalGeometry';
import { gardenRandom } from './ValleySky';
import { gardenBoundary } from './ValleyTerrain';
import type { GameSceneId } from './regions/types';

const styles = {
  hub: { count: 110, leaf: '#718773', tip: '#aeb180', bark: '#695b50', scale: 1.0, spread: 1.2 },
  sunken_garden: { count: 86, leaf: '#789885', tip: '#adb98d', bark: '#797a66', scale: 0.89, spread: 1.24 },
  cinder_meadow: { count: 70, leaf: '#828a65', tip: '#b9a777', bark: '#7b6853', scale: 0.99, spread: 0.69 },
  mosslight_hollow: {
    count: 148,
    leaf: '#4d7369',
    tip: '#829b8d',
    bark: '#655e52',
    scale: 1.23,
    spread: 0.97,
  },
  cloudmill_ridge: { count: 88, leaf: '#416965', tip: '#99b58d', bark: '#7b7267', scale: 1.02, spread: 1.04 },
};
const tau = Math.PI * 2;

/** Paint a whole branching spray so daylight can pass between the leaves, even at the skyline. */
function paintBough(id: GameSceneId) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const brush = canvas.getContext('2d')!,
    random = gardenRandom(90581);
  const needles = id === 'cloudmill_ridge' || id === 'mosslight_hollow',
    willow = id === 'sunken_garden';
  const paints = ['#c4cfbc', '#dae1c5', '#a6baa5', '#d8ddbd', '#f0eac9'];
  function stem(x: number, y: number, dx: number, dy: number, width: number) {
    brush.lineWidth = width;
    brush.strokeStyle = '#a6ac92';
    brush.beginPath();
    brush.moveTo(x, y);
    brush.quadraticCurveTo(x + dx * 0.53 - 3, y + dy * 0.45, x + dx, y + dy);
    brush.stroke();
  }
  function leaf(x: number, y: number, angle: number, length: number, width: number) {
    brush.save();
    brush.translate(x, y);
    brush.rotate(angle);
    brush.fillStyle = paints[Math.floor(random() * paints.length)];
    brush.beginPath();
    brush.moveTo(-1, 0);
    brush.quadraticCurveTo(length * 0.43, -width, length, 0);
    brush.quadraticCurveTo(length * 0.56, width * 0.6, -1, 0);
    brush.fill();
    brush.restore();
  }
  // Keep the longest sprays inside the cutout, including the tips at the top edge.
  brush.save();
  brush.translate(128, 239);
  brush.scale(.82, .84);
  brush.translate(-128, -239);
  for (let layer = 0; layer < 5; layer++) {
    const x = 128 + (random() - 0.5) * 38,
      y = 239 - random() * 32,
      dx = (random() - 0.5) * 42,
      dy = -151 - random() * 38;
    stem(x, y, dx, dy, 2.8);
    for (let i = 0; i < 12; i++)
      for (const side of [-1, 1]) {
        const t = (i + random() * 0.4) / 12,
          length = (0.28 + 0.72 * Math.sin((t * 0.85 + 0.12) * Math.PI)) * (52 + random() * 49);
        const sx = x + dx * t,
          sy = y + dy * t,
          ex = side * length,
          ey = -length * (0.35 + random() * 0.36);
        stem(sx, sy, ex, ey, 1.1);
        for (let j = 0; j < (needles ? 17 : 9); j++) {
          const u = j / (needles ? 17 : 9),
            lx = sx + ex * u,
            ly = sy + ey * u;
          for (const s of [-1, 1]) {
            const angle = Math.atan2(ey, ex) + s * (0.35 + random() * 0.61),
              size = (needles ? 10 : willow ? 16 : 13) * (1.25 - u * 0.4);
            leaf(lx, ly, angle, size * (0.66 + random() * 0.6), needles ? 2.2 : willow ? 3.2 : 5.2);
          }
        }
      }
  }
  brush.restore();
  brush.fillStyle = '#fff';
  brush.fillRect(0, 248, 8, 8);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function copseTree(id: GameSceneId, seed: number) {
  const random = gardenRandom(seed),
    g = gardenGeometry(),
    p = styles[id],
    uv: number[] = [];
  const base = new Color(p.leaf),
    tip = new Color(p.tip),
    tint = new Color();
  const pine = id === 'mosslight_hollow' || id === 'cloudmill_ridge',
    willow = id === 'sunken_garden',
    poplar = id === 'cinder_meadow';
  function vertex(x: number, y: number, z: number, c: Color | string, u = 0.014, v = 0.014) {
    uv.push(u, v);
    return g.vertex(x, y, z, c);
  }
  function branch(x: number, y: number, z: number, tx: number, ty: number, tz: number, width: number) {
    const bottom: number[] = [],
      top: number[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6,
        dx = Math.cos(a) * width,
        dz = Math.sin(a) * width;
      bottom.push(vertex(x + dx, y, z + dz, p.bark));
      top.push(vertex(tx + dx * 0.39, ty, tz + dz * 0.39, p.bark));
    }
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      g.tri(bottom[i], top[i], bottom[j]);
      g.tri(top[i], top[j], bottom[j]);
    }
  }
  // Cambered pairs of half-sprays give each bough a ridge in the light and a broken edge.
  function frond(
    x: number,
    y: number,
    z: number,
    a: number,
    reach: number,
    width: number,
    rise: number,
    droop: number,
    light: number,
  ) {
    const dx = Math.cos(a),
      dz = Math.sin(a);
    let previous: number[] = [];
    for (let i = 0; i <= 2; i++) {
      const t = i / 2,
        breadth = width * (0.45 + 0.55 * Math.sin((0.14 + 0.84 * t) * Math.PI));
      const px = x + dx * reach * t,
        pz = z + dz * reach * t,
        py = y + rise * t - droop * t * t;
      const row = [-1, 0, 1].map((side) => {
        tint.copy(base).lerp(tip, 0.18 + 0.4 * light + 0.24 * t + (side === 0 ? 0.13 : 0));
        return vertex(
          px - side * dz * breadth,
          py + (1 - Math.abs(side)) * 0.12 * width,
          pz + side * dx * breadth,
          tint,
          .5 + side * .455,
          t,
        );
      });
      if (i)
        for (let k = 0; k < 2; k++) {
          g.tri(previous[k], row[k], previous[k + 1]);
          g.tri(previous[k + 1], row[k], row[k + 1]);
        }
      previous = row;
    }
  }
  const wind = id === 'cloudmill_ridge' ? 0.34 : 0.1;
  branch(0, -0.13, 0, wind, 3.39, 0.06, pine ? 0.092 : 0.13);
  if (pine) {
    for (let tier = 0; tier < 10; tier++) {
      // Each skirt overlaps the one below. Even at eye level a bough has
      // a lit ridge and a drooping fringe instead of turning edge-on.
      const t = tier / 10,
        y = 1.09 + t * 2.47,
        spread = 1.32 * (1 - t * 0.84),
        count = 8 - Math.floor(t * 4),
        a0 = random() * tau;
      for (let j = 0; j < count; j++) {
        const a = a0 + (tau * (j + random() * 0.25)) / count,
          reach = spread * (0.78 + random() * 0.34);
        frond(
          wind * t,
          y + (random() - 0.5) * 0.17,
          0.06 * t,
          a,
          reach,
          reach * .81,
          -(.24 + random() * .27) * reach,
          .34 * reach,
          .1 + t * .73,
        );
        if (tier < 3 && j % 2 === 0)
          branch(
            wind * t,
            y + 0.02,
            0,
            Math.cos(a) * reach * 0.65,
            y - .32 * reach,
            Math.sin(a) * reach * 0.65,
            0.034,
          );
      }
    }
    for (let j = 0; j < 5; j++) frond(wind, 3.61, 0.06, (j * tau) / 5, .32, .26, -.38, .24, .9);
  } else {
    for (let i = 0; i < 11; i++) {
      const t = i / 11,
        a = i * 2.399 + random() * 0.38,
        high = 1.05 + t * (poplar ? 2.34 : 1.57),
        radius = (poplar ? 0.68 : 1.12) * (1 - 0.58 * t) * (0.7 + 0.4 * random());
      const bx = Math.cos(a) * radius,
        bz = Math.sin(a) * radius;
      branch(wind * t, high * 0.56, 0.03 * t, bx, high, bz, 0.057 - 0.027 * t);
      for (let j = 0; j < 8; j++) {
        const angle = a + (j / 8) * tau + random() * 0.75,
          span = (poplar ? 0.52 : 0.86) * (1.18 - 0.49 * t) * (0.71 + 0.52 * random()),
          reach = span * (willow ? 0.91 : 1),
          rise = (poplar ? 1.17 : 0.68) * (0.85 + 0.29 * random()),
          droop = willow ? 0.56 : 0.32;
        frond(
          bx,
          high - 0.31 + random() * 0.26,
          bz,
          angle,
          reach,
          span * (poplar ? 0.83 : 0.76),
          rise,
          droop,
          0.35 + t * 0.45,
        );
        if (willow && j % 2 === 0)
          frond(
            bx + Math.cos(angle) * reach * 0.72,
            high + 0.05,
            bz + Math.sin(angle) * reach * 0.72,
            angle,
            0.18,
            span * 0.44,
            -0.17,
            0.62,
            0.63,
          );
      }
    }
    for (let j = 0; j < 7; j++)
      frond(
        wind * 0.8,
        2.72,
        0.04,
        (j * tau) / 7,
        poplar ? 0.33 : 0.6,
        0.39,
        poplar ? 1.08 : 0.66,
        0.21,
        0.86,
      );
  }
  const geo = g.finish();
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geo;
}

export function createTreeline(
  id: GameSceneId,
  heightAt: (x: number, z: number) => number,
  shadeRoots: (x: number, z: number, rx: number, rz: number, opacity: number) => void,
) {
  const p = styles[id],
    random = gardenRandom(7834 + id.length * 29),
    pose = new Object3D(),
    tint = new Color();
  const map = paintBough(id);
  const material = new MeshLambertMaterial({
    map,
    alphaTest: 0.27,
    vertexColors: true,
    side: DoubleSide,
    transparent: true,
  });
  material.addEventListener('dispose', () => map.dispose());
  material.userData.finish = 'canopy';
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying float vCopseDepth;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vCopseDepth=length(instanceMatrix[3].xz);`,
      );
    s.fragmentShader =
      'varying float vCopseDepth;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      outgoingLight+=diffuseColor.rgb*vec3(.22,.24,.17);
      diffuseColor.a*=1.0-smoothstep(47.0,78.0,vCopseDepth);
      #include <opaque_fragment>`,
      );
  };
  const meshes = [0, 1].map(
    (i) => new InstancedMesh(copseTree(id, 3425 + i * 926), material, Math.ceil(p.count / 2)),
  );
  const centers = Array.from({ length: 15 }, (_, i) => ((i + 0.65 * random()) * tau) / 15);
  for (let i = 0; i < p.count; i++) {
    const a = centers[i % centers.length] + (random() + random() - 1) * 0.19;
    const r = gardenBoundary(id, a) + 1.9 + random() ** 1.7 * 34;
    const z = Math.sin(a) * r;
    let x = Math.cos(a) * r;
    const size = (0.56 + random() * 1.01) * p.scale,
      width = size * p.spread * (0.87 + random() * 0.26);
    // The opening flight starts beyond the walkable grove. Frame that
    // approach with trees on either bank, without flying through a crown.
    // Move the root before painting its shade and sampling the hillside.
    if (id === 'hub') {
      const [archX, , archZ] = GROVE_ARRIVAL.arch;
      const approach = z - archZ;
      if (approach > -2 && approach < 17) {
        const path = archX - Math.max(0, approach - 3) * .42;
        const clearance = 1.75 + width * 2.55;
        const gap = x - path;
        if (Math.abs(gap) < clearance) x += gap < 0 ? -clearance : clearance;
      }
    }
    shadeRoots(x, z, width * 1.54, width * 1.33, 0.87);
    shadeRoots(x - 0.13 * size, z - 0.18 * size, width * 2.89, width * 2.24, 0.55);
    pose.position.set(x, heightAt(x, z) - 0.06, z);
    pose.rotation.set(0, random() * tau, (random() - 0.5) * 0.08);
    pose.scale.set(width, size, width);
    pose.updateMatrix();
    const tree = meshes[i % 2],
      index = Math.floor(i / 2);
    tree.setMatrixAt(index, pose.matrix);
    tint.setScalar(0.87 + random() * 0.25);
    tree.setColorAt(index, tint);
  }
  for (const mesh of meshes) {
    mesh.computeBoundingSphere();
    mesh.name = 'Hillside copse';
    mesh.renderOrder = -2;
  }
  return meshes;
}
