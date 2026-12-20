import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { settledAge } from '../../src/render/GardenRestoration';
import { createLotusFont, createPollinatorHall, createSluice } from '../../src/render/SunkenWaterworks';

describe('The Songlock mechanism', () => {
  it('carries the retracted bolt up with the shutter and leaves the entire exit open', () => {
    const hive = createPollinatorHall();
    const lock = hive.group.getObjectByName('Honey keyhole')!;
    const pin = hive.group.getObjectByName('Song bolt')!;
    const sill = hive.group.getObjectByName('Skep plinth')!;
    const cast = new Raycaster();
    const forward = new Vector3(0, 0, 1);
    for (const age of [-1, 2.73, settledAge]) {
      hive.update(age, age);
      hive.group.updateMatrixWorld();
      for (const x of [-.382, 0, .382]) {
        for (const y of [.821, 1.128, 1.44]) {
          cast.set(new Vector3(x, y, 0), forward);
          expect(cast.intersectObject(hive.group).length > 0).toBe(age < 0);
        }
      }
      if (age < 0) continue;
      const resting = new Box3().setFromObject(lock, true);
      const stone = new Box3().setFromObject(sill, true);
      expect(resting.min.y).toBeCloseTo(stone.max.y, 2);
      expect(resting.min.x).toBeGreaterThan(.4);
      expect(resting.max.z).toBeLessThan(stone.max.z);
      expect(new Box3().setFromObject(pin, true).min.y).toBeGreaterThan(1.46);
    }
  });

  it('keeps the six wing poses independent, with a still pose on restored quiet visits', () => {
    const hive = createPollinatorHall();
    const bees = hive.group.children.filter((o) => o.userData.soundSite === 'bees') as Mesh[];
    const poses = () =>
      bees.map((bee) => [
        ...bee.position.toArray(),
        ...bee.quaternion.toArray(),
        bee.morphTargetInfluences![0],
      ]);
    hive.update(settledAge, 18);
    expect(bees).toHaveLength(6);
    expect(new Set(bees.map((b) => b.geometry)).size).toBe(1);
    expect(new Set(bees.map((b) => b.morphTargetInfluences![0])).size).toBeGreaterThan(1);
    const flying = poses();
    hive.update(settledAge, 18.1);
    expect(poses()).not.toEqual(flying);
    hive.update(.001, 18.1, true);
    const still = poses();
    hive.update(settledAge, 109.2, true);
    expect(poses()).toEqual(still);
  });
});

describe('Iris Gate and Lotus Font', () => {
  it('keeps the water below the lifting boards and meets the spring box at full flow', () => {
    const gate = createSluice();
    const stream = gate.group.children.find((o) => o.userData.soundSite === 'water')!;
    const gateLeaf = gate.group.getObjectByName('Lifting sluice boards')!;
    for (const phase of [.044, .067, .097, .137, .25, 1]) {
      gate.restore(phase);
      const water = new Box3().setFromObject(stream, true);
      expect(water.max.y).toBeLessThanOrEqual(new Box3().setFromObject(gateLeaf, true).min.y);
      expect(water.min.y).toBeCloseTo(.048, 3);
      if (phase === 1) {
        const source = new Box3().setFromObject(gate.group.getObjectByName('Spring box')!, true);
        expect(water.max.y).toBeCloseTo(source.max.y, 2);
        expect(water.min.z).toBeLessThan(source.max.z);
      }
    }
  });

  it('seats the pads on the water and opens the stamens with the lotus', () => {
    const font = createLotusFont();
    const water = new Box3().setFromObject(font.group.getObjectByName('Water in the lotus font')!, true);
    const pads = new Box3().setFromObject(font.group.getObjectByName('Floating nursery pads')!, true);
    expect(pads.min.y).toBeLessThanOrEqual(water.max.y);
    expect(pads.max.y).toBeGreaterThan(water.max.y);
    const bloom = font.group.getObjectByName('Opening lotus') as Mesh;
    const stamens = font.group.getObjectByName('Saffron stamens')!;
    const folded = stamens.scale.x;
    expect(bloom.morphTargetInfluences![0]).toBe(0);
    font.plant(1);
    expect(stamens.scale.x).toBeGreaterThan(folded);
    expect(bloom.morphTargetInfluences![0]).toBe(1);
    font.plant(0);
    expect(stamens.scale.x).toBe(folded);
  });
});
