import { describe, expect, it, vi } from 'vitest';
import { DoubleSide, Mesh, MeshStandardMaterial, Raycaster, ShaderChunk, ShaderLib, Vector3 } from 'three';
import { GroveFigureSculpt } from '../../src/assets/GroveFigureSculpt';
import { GUIDE_PALETTES, sculptPortrait, type GroveGuideId } from '../../src/assets/GroveGuidePortraits';
import { buildPlayerAvatar } from '../../src/player/PlayerAvatar';
import type { Shader } from '../../src/render/FinishTools';
import { finishShader, type Finish } from '../../src/render/HighFinishes';

vi.mock('../../src/assets/GroundingShadow', () => ({ createGroundingShadow: () => new Mesh() }));

function compile(material: MeshStandardMaterial, high?: Finish) {
  const shader = { ...ShaderLib.standard, uniforms: {} } as Shader;
  Reflect.apply(material.onBeforeCompile, material, [shader]);
  if (high) finishShader(shader, high);
  return shader.fragmentShader;
}

describe('cast lighting', () => {
  it('can reuse the shadowed key without doing a second shadow lookup', () => {
    // ActorLight relies on this ordering in the installed Three shader.
    // If an upgrade changes the last light, capture the key inside its loop.
    const loop = ShaderChunk.lights_fragment_begin;
    const assignments = [...loop.matchAll(/get(\w+)LightInfo\s*\([^;]*\bdirectLight\s*\)/g)];
    const last = assignments.at(-1);
    expect(last?.[1]).toBe('Directional');
    expect(loop.slice(last!.index)).toMatch(/directLight\.color\s*\*=.*getShadow\(/);
  });

  it('applies the relief and roughness before direct light without adding texture fetches to the base tier', () => {
    const hero = buildPlayerAvatar('#f5d48b');
    const samplers = { hair: ['hg_silk'], cloth: ['hg_twill'], mantle: ['hg_twill'], face: [], eyes: [] };
    const found = new Set<string>();
    hero.group.traverse(mesh => {
      if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) return;
      const kind = mesh.material.userData.finish as keyof typeof samplers;
      if (!(kind in samplers) || found.has(kind)) return;
      found.add(kind);
      const base = compile(mesh.material);
      const high = compile(mesh.material, kind);
      expect(base).not.toContain('texture2D(');
      expect([...high.matchAll(/texture2D\((hg_\w+)/g)].map(hit => hit[1])).toEqual(samplers[kind]);
      for (const fragment of [base,high]) {
        const surface = fragment.split('#include <lights_physical_fragment>')[0];
        expect(surface).toMatch(/roughnessFactor\s*=/);
        if (fragment === high) expect(surface).toContain('normal = hgRelief(');
        expect(fragment).toMatch(/#include <lights_fragment_begin>[\s\S]*directLight\.color[\s\S]*#include <opaque_fragment>/);
      }
      if (kind === 'eyes') {
        expect(high).toContain('hgCollar');
        expect(high).not.toContain('// high_iris');
      }
    });
    expect(found).toEqual(new Set(Object.keys(samplers)));
  });

  it('exposes skin in both ear bowls, clear of the hair cap and helmet padding', () => {
    const surface = new MeshStandardMaterial({side: DoubleSide});
    const ray = new Raycaster();
    const blocked: string[] = [];
    for (const id of Object.keys(GUIDE_PALETTES) as GroveGuideId[]) {
      if (id === 'lumen') continue; // The hood covers both ears.
      const sculpt = new GroveFigureSculpt();
      const { skinVertices } = sculptPortrait(id,sculpt,new GroveFigureSculpt());
      const head = sculpt.finish(id,surface);
      for (const side of [-1,1]) for (const [y,z] of [[.156,.006],[.17,.002],[.187,-.005]]) {
        ray.set(new Vector3(.26*side,y,z),new Vector3(-side,0,0));
        const hit = ray.intersectObject(head,false)[0];
        if (!hit?.face || hit.face.a >= skinVertices) blocked.push(`${id} side ${side} at ${y}`);
      }
      head.geometry.dispose();
    }
    surface.dispose();
    expect(blocked).toEqual([]);
  });
});
