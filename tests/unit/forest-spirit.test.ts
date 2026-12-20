import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { createForestSpirit, spiritPath } from '../../src/render/ForestSpirit';

it('waits for the wicker to open, bows and rises away without teleporting', () => {
  const at = (age: number) => spiritPath(age, new Vector3());
  expect(at(1.5)).toEqual(at(-1));
  expect(at(4).y).toBeGreaterThan(2);
  expect(at(4.45).y).toBeLessThan(at(4).y);
  expect(at(7.5).y).toBeGreaterThan(4);
  for (let i = 0; i < 480; i++) expect(at(i/60).distanceTo(at((i+1)/60))).toBeLessThan(.036);
});

it('quiet motion is still; settled saves never replay the release', () => {
  const pod = createForestSpirit();
  const seed = pod.group;
  pod.animate(0,-1,true);
  const start=seed.position.clone();
  pod.animate(17,-1,true);
  expect(seed.position).toEqual(start);
  expect(seed.visible).toBe(true);
  expect(pod.animate(17,.1,true)).toBe(1);
  expect(seed.visible).toBe(false);
  pod.animate(30,3,false);
  expect(seed.visible).toBe(true);
  expect(pod.animate(40,32,false)).toBe(1);
  expect(seed.visible).toBe(false);
});
