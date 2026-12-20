import { Color, InstancedMesh, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { festivalColors, festivalReel } from '../../src/content/festivalReel';
import { StepGarden } from '../../src/render/StepGarden';

function clearing() {
  const scene = new Scene();
  const garden = new StepGarden(scene);
  const flowers = scene.children.find(node => node instanceof InstancedMesh)!;
  return { garden, flowers };
}

describe('flowers underfoot', () => {
  it('leaves the same trail at walking speed and skips gaps in the ground', () => {
    const walk = (fps: number) => {
      const { garden, flowers } = clearing();
      const feet = new Vector3(0, 1.1, 0);
      for (let i = 0; i <= 2 * fps; i++) {
        feet.z = i * 3 / fps;
        garden.update(1 / fps, feet, true, false);
      }
      const count = flowers.count;
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < 60; i++) {
        feet.z += .1;
        garden.update(1 / fps, feet, false, false);
      }
      garden.update(1 / fps, feet, true, false);
      expect(flowers.count).toBe(count);
      garden.update(7, feet, true, false);
      expect(flowers.visible).toBe(false);
      return flowers.instanceMatrix.array;
    };
    expect(walk(20)).toEqual(walk(60));
  });

  it.each([20, 30, 60])('weaves all four pennant colours once per dance at %i fps', fps => {
    const { garden, flowers } = clearing();
    const visitor = new Vector3(-5.7, 1.1, 4.95);
    const partner = new Vector3(-5.9, 0, 2.7);
    const results = new Set<string>();
    let pairs = 0;
    for (let frame = 1; frame <= festivalReel.duration * fps; frame++) {
      const before = flowers.count;
      const age = frame / fps;
      garden.update(1 / fps, visitor, true, false);
      garden.dance(visitor, partner, (frame - 1) / fps, age);
      if (flowers.count > before) {
        expect(age).toBeLessThan(festivalReel.finalNote);
        pairs++;
        for (let i = before; i < flowers.count; i++) {
          const color = new Color();
          flowers.getColorAt(i, color);
          results.add('#' + color.getHexString());
        }
      }
    }
    expect(pairs).toBe(8);
    for (const color of festivalColors) expect(results.has(color)).toBe(true);
    expect(flowers.visible).toBe(true);
    garden.update(7, visitor, true, false);
    expect(flowers.visible).toBe(false);
  });

  it('respects reduced motion, and repeated pulses reuse a fixed flower bed', () => {
    const { garden, flowers } = clearing();
    const visitor = new Vector3(0, 1.1, 0);
    garden.setReducedMotion(true);
    garden.update(.1, visitor, true, false);
    visitor.z = 1;
    garden.update(.1, visitor, true, false);
    garden.dance(visitor, new Vector3(), .25, .35);
    expect(flowers.visible).toBe(false);
    const matrices = flowers.instanceMatrix;
    for (let i = 0; i < 60; i++) garden.bloom(visitor, 1.95);
    expect(flowers.count).toBe(matrices.count);
    expect(flowers.instanceMatrix).toBe(matrices);
  });
});
