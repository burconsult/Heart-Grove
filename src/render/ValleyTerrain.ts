import { BufferGeometry, Color, Float32BufferAttribute, MathUtils } from 'three';
import type { TraversalCollider } from '../player/TraversalCollisionSystem';
import type { GameSceneId } from './regions/types';

// Distances run outward from the lip of the walkable clearing. All three surfaces
// (painted lawn, banks, distant land) share the same vertices at their join.
const sections = 128;
const distances = [-12, -5, -2, 0, 0.7, 1.6, 2.8, 4.5, 6.5, 9, 12, 16, 21, 27, 34, 43, 53, 66];
const tau = Math.PI * 2;

const terrainStyles = {
  hub: { radius: 27.8, phase: 0.8, soil: '#708c65', grass: '#9ba470', rock: '#8e8b78', far: '#90a49a' },
  sunken_garden: {
    radius: 24.8,
    phase: 1.9,
    soil: '#698775',
    grass: '#90a782',
    rock: '#849994',
    far: '#87a9a8',
  },
  cinder_meadow: {
    radius: 25.4,
    phase: 3.2,
    soil: '#ab965e',
    grass: '#bcaa72',
    rock: '#998173',
    far: '#b19c90',
  },
  mosslight_hollow: {
    radius: 24.2,
    phase: 5.4,
    soil: '#496856',
    grass: '#65826b',
    rock: '#71817a',
    far: '#7c989e',
  },
  cloudmill_ridge: {
    radius: 24.8,
    phase: 4.1,
    soil: '#8c9f86',
    grass: '#bac0a0',
    rock: '#969bac',
    far: '#a9b0c3',
  },
};

export function gardenBoundary(id: GameSceneId, angle: number) {
  const { radius, phase } = terrainStyles[id];
  return (
    radius +
    1.25 * Math.sin(3 * angle + phase) +
    0.74 * Math.cos(5 * angle - phase) +
    0.39 * Math.sin(8 * angle + phase)
  );
}

function bankHeight(id: GameSceneId, d: number, angle: number) {
  if (d <= 0) return 0;
  const phase = terrainStyles[id].phase;
  const shoulder = MathUtils.smoothstep(d, 0, 3.7) * (1 - MathUtils.smoothstep(d, 5, 18));
  const folds = Math.sin(angle * 4 + d * 0.073 + phase) + 0.43 * Math.cos(angle * 9 - d * 0.12);
  const swell =
    (2.65 + 1.38 * folds + 1.15 * Math.sin(angle * 2 + d * 0.13)) * MathUtils.smoothstep(d, 2, 18);
  const bank = (1.16 + 0.71 * Math.sin(angle * 5 + phase) + 0.24 * Math.sin(angle * 13)) * shoulder;
  const far = MathUtils.smoothstep(d, 20, 61);
  switch (id) {
    case 'cloudmill_ridge':
      return bank * 0.54 + swell * 0.68 - MathUtils.smoothstep(d, 1.2, 12) * 4.1 - far * 8.4;
    case 'mosslight_hollow':
      return bank * 1.58 + swell * 1.18 - far * 3.8;
    case 'sunken_garden':
      return bank * 0.54 + swell * 0.6 - 0.78 * MathUtils.smoothstep(d, 4, 11) - far * 3.3;
    case 'cinder_meadow':
      return bank * 0.82 + swell * 0.85 - far * 2.6;
    case 'hub':
      return bank * 0.87 + swell * 1.28 - far * 4.8;
  }
}

/** An unbroken collar follows the visible break in slope, including between former rock colliders. */
export function addGardenBoundary(colliders: TraversalCollider[], id: GameSceneId, cx: number, cz: number) {
  const sides = 48;
  for (let i = 0; i < sides; i++) {
    const a = (tau * i) / sides,
      b = (tau * (i + 1)) / sides;
    const ra = gardenBoundary(id, a) + 0.43,
      rb = gardenBoundary(id, b) + 0.43;
    const ax = ra * Math.cos(a),
      az = ra * Math.sin(a),
      bx = rb * Math.cos(b),
      bz = rb * Math.sin(b);
    colliders.push({
      kind: 'box',
      x: cx + (ax + bx) / 2,
      z: cz + (az + bz) / 2,
      halfX: Math.hypot(bx - ax, bz - az) / 2 + 0.085,
      halfZ: 0.29,
      rotation: Math.atan2(bz - az, bx - ax),
    });
  }
}

export function createValleyTerrain(id: GameSceneId) {
  const style = terrainStyles[id];
  const base = new Color(style.soil),
    grass = new Color(style.grass),
    rock = new Color(style.rock),
    far = new Color(style.far);
  const tint = new Color();
  const positions: number[] = [0, 0, 0],
    colors: number[] = [base.r, base.g, base.b],
    bank: number[] = [0];
  const distanceToEdge: number[] = [-style.radius];
  const indices: number[] = [];
  let farStart = 0;
  for (let row = 0; row < distances.length; row++) {
    const d = distances[row];
    if (d === 21) farStart = indices.length;
    for (let i = 0; i < sections; i++) {
      const angle = (tau * i) / sections;
      const radius = gardenBoundary(id, angle) + d;
      const x = Math.cos(angle) * radius,
        z = Math.sin(angle) * radius;
      const y = bankHeight(id, d, angle);
      positions.push(x, y, z);
      const patch = 0.5 + 0.25 * Math.sin(0.29 * x + 0.15 * z) + 0.24 * Math.sin(0.39 * z - 0.087 * x);
      const steepness = Math.abs(bankHeight(id, d + 0.5, angle) - y) * 2;
      tint
        .copy(base)
        .lerp(grass, patch * 0.82)
        .lerp(rock, Math.min(0.77, steepness * 0.69));
      tint.lerp(far, MathUtils.smoothstep(d, 9, 56) * 0.86);
      colors.push(tint.r, tint.g, tint.b);
      bank.push(MathUtils.smoothstep(d + Math.sin(angle * 7) * 0.7, -5.5, 3));
      distanceToEdge.push(d);
      const current = 1 + row * sections + i,
        next = 1 + row * sections + ((i + 1) % sections);
      if (row === 0) indices.push(0, next, current);
      else indices.push(current - sections, next, current, current - sections, next - sections, next);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geo.setAttribute('bankBlend', new Float32BufferAttribute(bank, 1));
  geo.setAttribute('edgeDistance', new Float32BufferAttribute(distanceToEdge, 1));
  geo.setIndex(indices);
  geo.addGroup(0, farStart, 0);
  geo.addGroup(farStart, indices.length - farStart, 1);
  geo.computeVertexNormals();

  // Plant roots and stone bases use the rendered triangles, including the steep side of the ridge.
  function heightAt(x: number, z: number) {
    const angle = (Math.atan2(z, x) + tau) % tau;
    const sector = Math.min(sections - 1, Math.floor((angle / tau) * sections));
    const next = (sector + 1) % sections;
    const projected =
      (Math.hypot(x, z) * Math.cos(angle - ((sector + 0.5) * tau) / sections)) / Math.cos(Math.PI / sections);
    const t = (angle * sections) / tau - sector;
    const d =
      projected -
      MathUtils.lerp(
        gardenBoundary(id, (sector * tau) / sections),
        gardenBoundary(id, (next * tau) / sections),
        t,
      );
    if (d < -2) return 0;
    const row = distances.findIndex((s) => s >= d);
    if (row < 1) return bankHeight(id, d, angle);
    const a = 3 * (1 + (row - 1) * sections + sector),
      b = 3 * (1 + (row - 1) * sections + next);
    const c = a + sections * 3,
      e = b + sections * 3;
    function sample(i: number, j: number, k: number) {
      const ax = positions[j] - positions[i],
        az = positions[j + 2] - positions[i + 2];
      const bx = positions[k] - positions[i],
        bz = positions[k + 2] - positions[i + 2];
      const dx = x - positions[i],
        dz = z - positions[i + 2],
        det = ax * bz - az * bx;
      const u = (dx * bz - dz * bx) / det,
        v = (ax * dz - az * dx) / det;
      return {
        inside: u >= -0.0001 && v >= -0.0001 && u + v <= 1.0001,
        y:
          positions[i + 1] +
          u * (positions[j + 1] - positions[i + 1]) +
          v * (positions[k + 1] - positions[i + 1]),
      };
    }
    const first = sample(a, e, c);
    return first.inside ? first.y : sample(a, b, e).y;
  }
  return { geo, heightAt };
}
