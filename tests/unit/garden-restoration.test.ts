import { describe, expect, it } from 'vitest';
import { Vector2 } from 'three';
import { GardenRestoration, settledAge } from '../../src/render/GardenRestoration';

const sites = [
  { id: 'sluice', x: -5, z: 0 },
  { id: 'seeds', x: 4, z: 4 },
  { id: 'bees', x: 8, z: -2 },
];

describe('restoration waves', () => {
  it('begins at the gardener and continues through repeated snapshots and overlapping repairs', () => {
    const growth = new GardenRestoration();
    growth.configure(sites);
    growth.sync(['bees'], false, new Vector2(9, -3));
    growth.tick(1.75, false);
    growth.sync(['bees', 'sluice'], false, new Vector2(-6, 1));
    expect(growth.fronts.map((v) => v.toArray())).toEqual([
      [-6, 1, 0],
      [4, 4, -1],
      [9, -3, 1.75],
    ]);
    growth.tick(2, false);
    growth.sync(['bees', 'sluice'], false);
    expect(growth.fronts.map((v) => v.z)).toEqual([2, -1, 3.75]);
  });

  it('opens saved beds on arrival without replaying their transitions', () => {
    const growth = new GardenRestoration();
    growth.configure(sites);
    growth.sync(['seeds'], true);
    growth.tick(0.1, false);
    expect(growth.fronts.map((v) => v.z)).toEqual([-1, settledAge, -1]);
  });

  it('settles an active wave immediately when reduced motion is enabled', () => {
    const growth = new GardenRestoration();
    growth.configure(sites);
    growth.sync(['sluice', 'bees'], false);
    growth.tick(0.016, true);
    expect(growth.fronts.map((v) => v.z)).toEqual([settledAge, -1, settledAge]);
  });
});
