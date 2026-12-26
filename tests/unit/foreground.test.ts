import { Matrix4, Mesh, Vector3, Vector4 } from 'three';
import { expect, it, vi } from 'vitest';
import { GROVE_ARRIVAL } from '../../src/content/layout/worldLayout';
import { EventBus } from '../../src/core/EventBus';
import type { GameEvents } from '../../src/core/GameEvents';
import { BloomCharm } from '../../src/entities/BloomCharm';
import { createAwakening } from '../../src/render/Awakening';
import { createTreeline } from '../../src/render/ValleyTreeline';
import { WorldState } from '../../src/world/WorldState';

it('keeps the opening route clear of planted crowns and paints shade under their actual roots', () => {
  // Geometry is real. No canvas pixels are needed to inspect planting transforms.
  const brush = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => brush }) });
  try {
    const shadows: number[][] = [];
    const trees = createTreeline('hub', () => 0, (x, z, _rx, _rz, opacity) => {
      if (opacity === .87) shadows.push([x,z]);
    });
    const [, , arch] = GROVE_ARRIVAL.arch;
    const matrix = new Matrix4(), root = new Vector3(), size = new Vector3();
    let nearest = Infinity;
    for (const [i, mesh] of trees.entries()) {
      for (let j = 0; j < mesh.count; j++) {
        mesh.getMatrixAt(j, matrix);
        root.setFromMatrixPosition(matrix);
        size.setFromMatrixScale(matrix);
        const shadow = shadows[j * 2 + i];
        expect(root.x).toBeCloseTo(shadow[0], 4);
        expect(root.z).toBeCloseTo(shadow[1], 4);
        // Sample the path into the arch. The widest sprays reach over twice the base scale.
        for (const [x, offset] of [[-4.1,12],[-2.32,8.82],[-1.4,7],[-.63,5.27],[0,3.5],[.1,0]]) {
          nearest = Math.min(nearest, Math.hypot(root.x - x, root.z - arch - offset) - 2.4 * size.x);
        }
      }
    }
    expect(nearest).toBeGreaterThan(1);
    for (const tree of trees) { tree.geometry.dispose(); tree.dispose(); }
    trees[0].material.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('ties the luminous festival flowers to the trunk’s sightline', () => {
  const { group } = createAwakening('hub', {value: 0}, () => false, [new Vector3(0,5,0)]);
  const crown = group.getObjectByName('Heart blossoms') as Mesh;
  expect(crown.material).toMatchObject({userData: {treeSightline: true}});
});

it('clears a foreground charm without moving or collecting it, then restores its size', () => {
  const world = new WorldState(new EventBus<GameEvents>());
  const charm = new BloomCharm('charm-sunken-overlook', [5, 1, 7], '#efa', world);
  const holder = charm.object.children[0];
  const eye = charm.object.position.clone();
  charm.clearLens(eye);
  expect(holder.scale.x).toBe(0);
  expect(charm.isActive(world)).toBe(true);
  charm.clearLens(eye.setZ(8));
  expect(holder.scale.x).toBeGreaterThan(0);
  expect(holder.scale.x).toBeLessThan(.25);
  charm.clearLens(eye.setZ(10));
  expect(holder.scale.toArray()).toEqual([1,1,1]);
  const coat = new Vector4(5, 1.1, 6, 1.18);
  charm.clearLens(eye.setY(2.8), coat);
  expect(holder.scale.x).toBe(0);
  charm.clearLens(eye.setX(10), coat);
  expect(holder.scale.x).toBe(1);
  charm.clearLens(eye.set(5, 2.8, 2), coat);
  expect(holder.scale.x).toBe(1);
  expect(charm.object.position.toArray()).toEqual([5,1,7]);
  expect(charm.getPrompt(world)).toContain('Gather');
});
