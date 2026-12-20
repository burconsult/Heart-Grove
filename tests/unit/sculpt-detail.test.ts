import { Mesh, PerspectiveCamera, SphereGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { sculptDetail } from '../../src/render/SculptDetail';

describe('sculpt detail', () => {
  it('shares the original vertices, restores after shadows and switches without flicker', () => {
    const geometry = new SphereGeometry(0.15, 48, 32);
    const vertices = geometry.attributes.position;
    const indices = geometry.index!.array.slice();
    const mesh = new Mesh(geometry);
    const camera = new PerspectiveCamera();
    const renderAt = (z: number) => {
      camera.position.z = z;
      camera.updateMatrixWorld();
      Reflect.apply(mesh.onBeforeRender, mesh, [null, null, camera]);
      return geometry.drawRange.start;
    };
    sculptDetail(mesh, 0.018, 10);
    expect(geometry.attributes.position).toBe(vertices);
    expect(geometry.index!.array.slice(0, indices.length)).toEqual(indices);
    expect(renderAt(10)).toBe(0);
    Reflect.apply(mesh.onBeforeShadow, mesh, []);
    expect(geometry.drawRange.start).toBe(indices.length);
    expect(geometry.drawRange.count).toBeGreaterThan(0);
    expect(geometry.drawRange.count).toBeLessThan(indices.length);
    Reflect.apply(mesh.onAfterShadow, mesh, []);
    expect(geometry.drawRange).toEqual({ start: 0, count: indices.length });
    expect(renderAt(12)).toBe(indices.length);
    expect(renderAt(10)).toBe(indices.length);
    const clone = mesh.clone();
    const total = geometry.index!.count;
    sculptDetail(clone, 0.018, 10);
    expect(geometry.index!.count).toBe(total);
    Reflect.apply(clone.onBeforeRender, clone, [null, null, camera]);
    expect(geometry.drawRange.start).toBe(0);
    expect(renderAt(10)).toBe(indices.length);
    expect(renderAt(8)).toBe(0);
  });

  it('leaves geometry with authored draw ranges alone', () => {
    const geometry = new SphereGeometry(0.15, 48, 32);
    geometry.setDrawRange(30, 900);
    const index = geometry.index;
    sculptDetail(new Mesh(geometry), 0.018, 10);
    expect(geometry.index).toBe(index);
    expect(geometry.drawRange).toEqual({ start: 30, count: 900 });
  });
});
