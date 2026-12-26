import { Float32BufferAttribute, MathUtils, type Mesh } from 'three';
import type { GroveGuideId } from './GroveGuidePortraits';

export function coversKnees(id: GroveGuideId) {
  return id === 'juniper' || id === 'mira' || id === 'ember' || id === 'lumen' || id === 'sable';
}

/** Two bend shapes let a traveling ripple run down a pinned strip or garment. */
export function rigHangingCloth(mesh: Mesh, top: number, length: number, swing: number, firstVertex = 0, skirt = false): number[] {
  const geometry = mesh.geometry, pos = geometry.getAttribute('position');
  const along = new Float32Array(pos.count * 3), across = new Float32Array(along.length);
  const flare = skirt ? new Float32Array(along.length) : null;
  for (let i = firstVertex; i < pos.count; i++) {
    const fall = MathUtils.clamp((top - pos.getY(i)) / length, 0, 1);
    const strength = swing * fall * fall;
    const phase = fall * 2 + pos.getX(i) * 4;
    along[i*3] = Math.sin(phase) * strength;
    along[i*3+2] = Math.cos(phase) * strength * 0.52;
    across[i*3] = Math.cos(phase) * strength;
    across[i*3+2] = -Math.sin(phase) * strength * 0.52;
    if (flare) {
      // Carry the apron, its edging and the embroidery out together.
      const fan = fall * (.56 + .18 * fall);
      flare[i*3] = fan * (pos.getX(i) - pos.getZ(i) * .32);
      flare[i*3+1] = .086 * fan * fall;
      flare[i*3+2] = fan * (pos.getZ(i) + pos.getX(i) * .32);
    }
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = (flare ? [along, across, flare] : [along, across]).map(values => new Float32BufferAttribute(values, 3));
  mesh.updateMorphTargets();
  geometry.computeBoundingSphere();
  return mesh.morphTargetInfluences!;
}

export function restingStride(id: GroveGuideId) {
  return id === 'mira' || id === 'ember' ? .062 : id === 'sable' ? -.018 : .038;
}

/** Turn each boot around its own ankle, with separate heel, side, lift and
 * travel controls. The shin follows the boot. The hip stays inside the coat. */
export function rigGuideFootwork(mesh: Mesh, id: GroveGuideId): number[] {
  const longHem = coversKnees(id);
  const dancer = id === 'mira' || id === 'ember';
  const spread = dancer ? .05 : .022;
  const stride = restingStride(id) - .014;
  const turnout = dancer ? .23 : .13;
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const lifts = Array.from({ length: 8 }, () => new Float32Array(position.count * 3));
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const side = x < 0 ? -1 : 1;
    const lower = 1 - MathUtils.smoothstep(y, 0.2, longHem ? .45 : .83);
    const angle = side * turnout * lower;
    const dx = x - side * 0.086, dz = z - side * 0.014;
    const lateral = dx * Math.cos(angle) + dz * Math.sin(angle);
    const forward = dz * Math.cos(angle) - dx * Math.sin(angle);
    // The neutral sole is sculpted 32 mm above the ground. Lengthen the
    // shin to meet it, with the original hip and knee silhouettes intact.
    const sole = 1 - MathUtils.smoothstep(y, .2, longHem ? .39 : .54);
    position.setXYZ(i, side * (0.086 + spread * lower) + lateral, y - .03 * sole,
      side * (0.014 + stride * lower) + forward);
    const nx = normal.getX(i), nz = normal.getZ(i);
    normal.setXYZ(i, nx * Math.cos(angle) + nz * Math.sin(angle), normal.getY(i), nz * Math.cos(angle) - nx * Math.sin(angle));
    const foot = side < 0 ? 0 : 1;
    const bend = longHem ? 1 - MathUtils.smoothstep(y, .182, .348) : 1 - MathUtils.smoothstep(y, .21, .642);
    const pivot = 2 + foot * 3;
    lifts[pivot][i*3] = bend;
    lifts[pivot + 1][i*3+1] = bend;
    lifts[pivot + 2][i*3+2] = bend;
    // Fold the knee forward during the passing step. The boot itself stays
    // rigid, with its heel rolling about the ball instead of sliding down.
    if (!longHem) lifts[pivot + 1][i*3+2] = .86 * Math.sin(Math.PI * bend);
    const lift = lifts[foot];
    lift[i * 3 + 1] = Math.max(0, .145 - forward) * .24 * bend;
    lift[i * 3 + 2] = (y - .032) * .21 * bend;
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = lifts.map(values => new Float32BufferAttribute(values, 3));
  geometry.computeBoundingSphere();
  mesh.updateMorphTargets();
  return mesh.morphTargetInfluences!;
}
