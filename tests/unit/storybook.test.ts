import { describe, expect, it, vi } from 'vitest';
import { Vector2 } from 'three';
import { GroveFigureSculpt } from '../../src/assets/GroveFigureSculpt';
import { GUIDE_PALETTES, type GroveGuideId } from '../../src/assets/GroveGuidePortraits';
import { pressFlowers } from '../../src/assets/Herbarium';
import { createGuideCurls } from '../../src/assets/GuideCurls';
import { GardenRestoration } from '../../src/render/GardenRestoration';
import { createMendingLight } from '../../src/render/MendingLight';
import { skylineProfile } from '../../src/render/Skyline';

it('joins both ridgelines at the wrap without repeating half of the painting', () => {
  for (const id of ['hub','sunken_garden','cloudmill_ridge','mosslight_hollow','cinder_meadow'] as const) {
    for (const layer of [0,1]) {
      const sample = (x: number) => skylineProfile(id, layer, x);
      expect(sample(0)).toBeCloseTo(sample(2048), 7);
      expect(sample(-1)).toBeCloseTo(sample(2047), 7);
      expect(sample(193)).not.toBeCloseTo(sample(1217));
    }
  }
});

it('runs one shared transient batch across simultaneous repairs, never on resume or reduced motion', () => {
  const beds = new GardenRestoration();
  beds.configure(['one','two','three'].map((id,i) => ({id,x:i,z:1})));
  const light = createMendingLight('sunken_garden', beds);
  const {mesh} = light;
  beds.sync(['one'],true);
  light.update(false,false);
  expect(mesh.visible).toBe(false);
  beds.sync(['one','two'],false,new Vector2(6,7));
  light.update(false,false);
  expect(mesh.visible).toBe(true);
  expect(mesh.material.uniforms.fronts.value[1].toArray()).toEqual([6,7,0]);
  const full = mesh.count;
  beds.tick(4,false);
  beds.sync(['one','two','three'],false);
  beds.tick(2,false);
  light.update(true,false);
  expect(mesh.visible).toBe(true);
  expect(mesh.count).toBeLessThan(full);
  expect(mesh.count%3).toBe(0);
  light.update(true,true);
  expect(mesh.visible).toBe(false);
  beds.tick(5,false);
  light.update(false,false);
  expect(mesh.visible).toBe(false);
  const disposed = vi.fn();
  for (const resource of [mesh,mesh.material,mesh.geometry]) resource.addEventListener('dispose', disposed);
  light.dispose();
  expect(disposed).toHaveBeenCalledTimes(3);
});

describe('keeper hair and crest share a draw and a wind rig', () => {
  it.each(Object.keys(GUIDE_PALETTES) as GroveGuideId[])('%s has anchored, finite quills on both faces', id => {
    const sculpt = new GroveFigureSculpt();
    const {weights} = pressFlowers(sculpt, id);
    expect(weights[0]).toBe(0);
    expect(Math.max(...weights)).toBeGreaterThan(1);
    expect(weights.length).toBeLessThan(sculpt.vertexCount);
    const mesh = createGuideCurls(id, {value: .5});
    const morph = mesh.geometry.morphAttributes.position[0];
    expect(morph.count).toBe(mesh.geometry.attributes.position.count);
    expect(morph.array.every(Number.isFinite)).toBe(true);
    // The pin itself is rigid, even in a gust.
    expect(morph.getX(morph.count-1)).toBe(0);
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
});

it('reuses the same horizon request and releases abandoned and adopted resources separately', async () => {
  const { Texture, TextureLoader } = await import('three');
  const { createValleySky, warmHorizon } = await import('../../src/render/ValleySky');
  const abandoned = new Texture(), adopted = new Texture(), layer = new Texture();
  const load = vi.spyOn(TextureLoader.prototype,'load').mockReturnValueOnce(abandoned).mockReturnValueOnce(adopted);
  const skyline = await import('../../src/render/Skyline');
  vi.spyOn(skyline, 'paintSkyline').mockReturnValue(layer);
  const released = [abandoned, adopted, layer].map(t => vi.spyOn(t, 'dispose'));
  try {
    warmHorizon('hub');
    warmHorizon('hub');
    expect(load).toHaveBeenCalledTimes(1);
    warmHorizon('cloudmill_ridge');
    expect(released[0]).toHaveBeenCalledOnce();
    const sky = createValleySky('cloudmill_ridge', {value: 0});
    expect(load).toHaveBeenCalledTimes(2);
    expect(sky.material.map).toBe(adopted);
    sky.material.dispose();
    sky.geometry.dispose();
    expect(released[2]).toHaveBeenCalledOnce();
    // The pond can still borrow the main painting until the landscape tears down.
    expect(released[1]).not.toHaveBeenCalled();
    adopted.dispose();
  } finally {
    vi.restoreAllMocks();
  }
});
