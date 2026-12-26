import { expect, it } from 'vitest';
import { MeshLambertMaterial, MeshStandardMaterial, ShaderChunk, ShaderLib, type WebGLRenderer } from 'three';
import { canopyWind } from '../../src/render/CanopyWind';
import type { Shader } from '../../src/render/FinishTools';
import { GardenRestoration } from '../../src/render/GardenRestoration';
import { heartwoodMaterial } from '../../src/render/HeartWood';
import { finishShader, type Finish } from '../../src/render/HighFinishes';
import { windMaterial } from '../../src/render/PlantWind';

function shade(material: MeshLambertMaterial | MeshStandardMaterial, high = true) {
  const source = material instanceof MeshLambertMaterial ? ShaderLib.lambert : ShaderLib.standard;
  const shader = { ...source, uniforms: {} } as Shader;
  material.onBeforeCompile(shader, {} as WebGLRenderer);
  if (high) finishShader(shader, material.userData.finish as Finish);
  return shader;
}

it('keeps the shadowed directional light available after the Three lighting loop', () => {
  // A Three update that moves a point or spot light after the sun would
  // quietly tint the transmission with the wrong light in a lantern scene.
  const lights = ShaderChunk.lights_fragment_begin;
  const last = lights.slice(lights.lastIndexOf('getDirectionalLightInfo('));
  expect(last).toMatch(/directLight\.color\s*\*=.*getShadow\(\s*directionalShadowMap/);
  expect(last).not.toMatch(/get(?:Point|Spot|Sun)LightInfo\(/);
});

it('shades unfolding petals and willow foliage after lighting and excludes solid trunks', () => {
  const buds = new GardenRestoration();
  const flowers = windMaterial({value: 0}, buds);
  const willow = new MeshLambertMaterial();
  canopyWind(willow, 'willow');
  for (const high of [false, true]) {
    const shader = shade(flowers, high);
    expect(shader.uniforms.uBloomFront.value).toBe(buds.fronts);
    expect(shader.fragmentShader).toMatch(/thicknessMask = .*vOpened/);
    const { fragmentShader } = shade(willow, high);
    expect(fragmentShader).toMatch(/float leaf = .*vMapUv.x/);
    expect(fragmentShader).toMatch(/thicknessMask = leaf\*/);
    for (const source of [fragmentShader, shader.fragmentShader]) {
      const transmission = source.indexOf('directLight.color');
      expect(transmission).toBeGreaterThan(source.indexOf('#include <lights_fragment_end>'));
      expect(transmission).toBeLessThan(source.indexOf('#include <opaque_fragment>'));
      expect(source).not.toContain('getShadow(');
      expect(source).not.toContain('hgShadeUV');
    }
  }
  flowers.dispose();
  willow.dispose();
});

it('projects masonry onto three planes and maps roughness before Three evaluates the BRDF', () => {
  const stone = new MeshStandardMaterial();
  stone.userData.finish = 'stone';
  expect(shade(stone, false).fragmentShader).not.toContain('hg_shale');
  const {fragmentShader} = shade(stone);
  const normals = fragmentShader.indexOf('#include <normal_fragment_maps>');
  const brdf = fragmentShader.indexOf('#include <lights_physical_fragment>');
  const response = fragmentShader.slice(normals, brdf);
  expect(response.match(/texture2D\(hg_shale/g)).toHaveLength(3);
  expect(response).toMatch(/normal = hgBump/);
  expect(response).toMatch(/#ifdef STANDARD[\s\S]*roughnessFactor =/);
  expect(response).not.toContain('hg_clock');
  stone.dispose();
});

it('retains the carved heart and healing animation even before High textures arrive', () => {
  const warmth = {value: .75};
  const trunk = heartwoodMaterial(warmth);
  for (const high of [false, true]) {
    const shader = shade(trunk, high);
    expect(shader.uniforms.mending).toBe(warmth);
    expect(shader.fragmentShader).toContain('normal = hgCarve');
    expect(shader.fragmentShader.includes('hg_shale')).toBe(high);
  }
  trunk.dispose();
});
