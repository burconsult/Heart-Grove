import type { BufferGeometry } from 'three';
import { gardenGeometry } from './BotanicalGeometry';

type Botany = ReturnType<typeof gardenGeometry>;
type Point = [number, number, number];
const tau = Math.PI * 2;

// Each leaf has a central fold. Normals separate the sunward blade from its cooler reverse.
function blade(
  geo: Botany,
  x: number,
  y: number,
  z: number,
  angle: number,
  reach: number,
  tall: number,
  width: number,
) {
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const row = (t: number, side: number, color: string) => {
    const w = Math.sin(Math.PI * t) * width * side;
    const distance = reach * t * t;
    return geo.vertex(
      x + dx * distance - dz * w,
      y + tall * t - (side ? 0.02 : 0),
      z + dz * distance + dx * w,
      color,
    );
  };
  const base = row(0, 0, '#3b7064'),
    tip = row(1, 0, '#b8c788');
  const left = row(0.53, -1, '#54947c'),
    vein = row(0.56, 0, '#93ba83'),
    right = row(0.54, 1, '#427966');
  geo.tri(base, vein, left);
  geo.tri(base, right, vein);
  geo.tri(left, vein, tip);
  geo.tri(vein, right, tip);
}

function stalk(geo: Botany, x: number, height: number, z: number, radius: number) {
  const base: number[] = [],
    top: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5;
    base.push(geo.vertex(x + Math.cos(a) * radius, 0, z + Math.sin(a) * radius, '#496f4e'));
    top.push(geo.vertex(x + Math.cos(a) * radius * 0.72, height, z + Math.sin(a) * radius * 0.72, '#97af6d'));
  }
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5;
    geo.tri(base[i], top[i], base[j]);
    geo.tri(base[j], top[i], top[j]);
  }
}

/** Build the curved, veined blade of a petal in five transverse sections. */
function petal(
  geo: Botany,
  origin: Point,
  angle: number,
  length: number,
  width: number,
  heights: number[],
  colors: string[],
  beard = false,
  folded = false,
) {
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const rows: number[][] = [];
  for (let i = 0; i < heights.length; i++) {
    const t = i / (heights.length - 1);
    // A folded petal wraps the others with its tip pointing up and slightly inward.
    const r = folded ? length * (0.032 + 0.22 * Math.sin(Math.PI * t) + 0.055 * t) : length * (0.035 + t);
    const y = folded ? t * (length * 0.91 + Math.max(0, heights[heights.length - 1]) * 0.52) : heights[i];
    const spread = width * Math.pow(Math.sin(t * Math.PI), 0.78) * (folded ? 0.53 : 1);
    rows.push(
      [-1, 0, 1].map((side) =>
        geo.vertex(
          origin[0] + dx * r - dz * side * spread,
          origin[1] + y + Math.abs(side) * spread * 0.28,
          origin[2] + dz * r + dx * side * spread,
          beard && side === 0 && (i === 1 || i === 2) ? '#ffcd62' : colors[Math.min(i, colors.length - 1)],
        ),
      ),
    );
    if (i)
      for (let k = 0; k < 2; k++) {
        geo.tri(rows[i - 1][k], rows[i - 1][k + 1], rows[i][k]);
        geo.tri(rows[i - 1][k + 1], rows[i][k + 1], rows[i][k]);
      }
  }
}

export function lotusCorolla(folded = false) {
  const geo = gardenGeometry();
  const base: Point = [0, 0, 0];
  for (let ring = 0; ring < 3; ring++) {
    const count = 10 - ring * 2;
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count + ring * 0.3;
      const rise = 0.072 + ring * 0.044;
      petal(
        geo,
        base,
        a,
        0.27 - 0.061 * ring,
        0.092 - ring * 0.014,
        [0.012, 0.02, 0.043, rise * 0.83, rise],
        ring === 0
          ? ['#d4768b', '#eaabb0', '#f1c1bc', '#eea3a9', '#d16c8b']
          : ['#e09a9b', '#f7cec1', '#fff0d7', '#fee1d1', '#edb0bc'],
        false,
        folded,
      );
    }
  }
  const podRadius = folded ? 0.015 : 0.056;
  const top = geo.vertex(0, folded ? 0.058 : 0.104, 0, '#ffdd78');
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12,
      b = (tau * (i + 1)) / 12;
    geo.tri(
      top,
      geo.vertex(Math.sin(a) * podRadius, 0.065, Math.cos(a) * podRadius, '#e4ae49'),
      geo.vertex(Math.sin(b) * podRadius, 0.065, Math.cos(b) * podRadius, '#f4c967'),
    );
  }
  return geo.finish();
}

export function flagIris(gold: boolean, folded = false) {
  const geo = gardenGeometry();
  for (let i = 0; i < 7; i++)
    blade(geo, 0, 0, 0, i * 2.4, 0.13 + (i % 3) * 0.07, 0.31 + (i % 4) * 0.068, 0.023);
  const standards = gold
    ? ['#d99843', '#ffc95b', '#ffe7a3', '#fff3c9']
    : ['#615891', '#897ece', '#ada7ef', '#d0c6ef'];
  const falls = gold
    ? ['#d99f4c', '#e6a33a', '#ffc65a', '#ffdb83']
    : ['#8f78ab', '#b197d9', '#816fc2', '#6e62b0'];
  for (let flower = 0; flower < 2; flower++) {
    const x = flower ? 0.09 : -0.07,
      z = flower ? -0.025 : 0.045;
    const h = flower ? 0.62 : 0.44;
    stalk(geo, x, h, z, 0.009);
    const head = geo.vertexCount;
    for (let i = 0; i < 3; i++) {
      const a = (tau * i) / 3 + flower * 0.7;
      petal(geo, [x, h, z], a, 0.115, 0.056, [0, 0.028, 0.012, -0.035, -0.052], falls, true, folded);
      petal(
        geo,
        [x, h, z],
        a + 1.04,
        0.061,
        0.045,
        [0, 0.039, 0.071, 0.098, 0.116],
        standards,
        false,
        folded,
      );
    }
    if (!folded) geo.foldFlower(head, x, h, z);
  }
  return geo.finish();
}

export function marshSedge() {
  const geo = gardenGeometry();
  for (let i = 0; i < 15; i++) {
    const angle = i * 2.4;
    const bend = 0.13 + 0.075 * (i % 4);
    blade(
      geo,
      Math.cos(angle) * 0.035,
      0,
      Math.sin(angle) * 0.035,
      angle,
      bend,
      0.24 + 0.073 * (i % 5),
      0.013,
    );
  }
  return geo.finish();
}

export function floweringRush() {
  const geo = gardenGeometry();
  for (let i = 0; i < 8; i++)
    blade(geo, 0, 0, 0, i * 2.4, 0.12 + (i % 3) * 0.05, 0.3 + (i % 4) * 0.095, 0.013);
  for (let i = 0; i < 3; i++) {
    const x = Math.sin(i * 4.2) * 0.07,
      z = Math.cos(i * 4.2) * 0.06,
      h = 0.45 + i * 0.076;
    stalk(geo, x, h, z, 0.006);
    for (let arm = 0; arm < 5; arm++) {
      const a = (tau * arm) / 5,
        bx = x + Math.cos(a) * 0.084,
        bz = z + Math.sin(a) * 0.084;
      const tip: Point = [bx, h + 0.071, bz];
      geo.tri(
        geo.vertex(x - 0.003, h, z, '#8a7f60'),
        geo.vertex(x + 0.003, h, z, '#a2946f'),
        geo.vertex(...tip, '#9f846d'),
      );
      const head = geo.vertexCount;
      for (let j = 0; j < 5; j++)
        petal(geo, tip, (tau * j) / 5, 0.027, 0.011, [0, 0.003, 0.013], ['#c48e8c', '#f3c6bb', '#fff0d9']);
      geo.foldFlower(head, ...tip);
    }
  }
  return geo.finish();
}

/** Folded and open flowers have matching petal topology, including their changing normals. */
export function openingCorolla(flower: (folded: boolean) => BufferGeometry): BufferGeometry {
  const bud = flower(true);
  const bloom = flower(false);
  bud.morphAttributes.position = [bloom.getAttribute('position')];
  bud.morphAttributes.normal = [bloom.getAttribute('normal')];
  bloom.dispose();
  bud.computeBoundingSphere();
  return bud;
}
