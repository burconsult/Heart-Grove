import { Mesh, type ShaderMaterial, Texture, TextureLoader, Vector4 } from 'three';
import { PortalVistaRig } from '../../src/render/PortalVistaRig';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { GateCrossing } from '../../src/world/GateCrossing';
import { crossingURL, gatePaintings, gatePaintingURL } from '../../src/render/GatePainting';

describe('travelling between gardens', () => {
  it.each([false, true])('covers both scenes across long frames with reduced motion %s', still => {
    const crossing = new GateCrossing(still);
    expect(crossing.advance(170)).toEqual({ phase: 'enter', progress: 0 });
    expect(crossing.advance(8000)).toEqual({ phase: 'enter', progress: 1 });
    expect(crossing.advance(8016).phase).toBe('change');
    expect(crossing.advance(24570).phase).toBe('settle');
    expect(crossing.advance(29800)).toEqual({ phase: 'leave', progress: 0 });
    expect(crossing.advance(30020).phase).toBe(still ? 'done' : 'leave');
    expect(crossing.advance(30800).phase).toBe('done');
  });

  it('holds a fully covered frame until the horizon is available, with a bounded fallback', () => {
    for (const ready of [true, false]) {
      const crossing = new GateCrossing(false);
      crossing.advance(100);
      expect(crossing.advance(945, false)).toEqual({ phase: 'enter', progress: 1 });
      expect(crossing.advance(962, false).phase).toBe('wait');
      expect(crossing.advance(1050, ready).phase).toBe(ready ? 'change' : 'wait');
      if (!ready) expect(crossing.advance(1800, false).phase).toBe('change');
      expect(crossing.advance(2000, ready).phase).toBe('settle');
    }
  });

  it('frames four distinct windows in the atlas and a separate homecoming', () => {
    const pockets = new Set<string>();
    for (const key of Object.keys(gatePaintings) as Array<keyof typeof gatePaintings>) {
      const { u, v, size } = gatePaintings[key];
      expect(Math.max(u, v) + size).toBeLessThanOrEqual(1);
      if (key === 'hub') continue;
      expect(gatePaintingURL(key)).not.toBe(gatePaintingURL('hub'));
      pockets.add([u, v].join());
    }
    expect(pockets.size).toBe(4);
  });
});

it('ships separate full-size paintings for both orientations and both stages of the grove', () => {
  for (const tall of [false, true]) {
    const names = Object.keys(gatePaintings) as Array<keyof typeof gatePaintings>;
    const pictures = new Set(names.map(name => crossingURL(name, 1, tall)));
    pictures.add(crossingURL('hub', 11/12, tall));
    expect(pictures.size).toBe(6);
    expect(crossingURL('hub', 0, tall)).toBe(crossingURL('hub', .92, tall));
    for (const url of pictures) {
      const data = readFileSync('public' + url);
      expect(data.toString('ascii', 8, 16)).toBe('WEBPVP8 ');
      const width = data.readUInt16LE(26) & 0x3fff;
      const height = data.readUInt16LE(28) & 0x3fff;
      expect(tall ? height : width).toBeGreaterThanOrEqual(1600);
      expect(tall ? width : height).toBeGreaterThanOrEqual(900);
    }
  }
});

it('warms only the nearby gate, shares its painting with the crossing and releases the last close-up', () => {
  const loads: string[] = [];
  const textures: Texture[] = [];
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(url => {
    loads.push(url);
    const texture = new Texture();
    textures.push(texture);
    return texture;
  });
  try {
    const garden = new Mesh();
    garden.userData.destination = 'sunken_garden';
    const home = new Mesh();
    home.position.x = 12;
    home.userData.destination = 'hub';
    home.userData.mended = 4 / 12;
    const rig = new PortalVistaRig([garden, home]);
    const focus = new Vector4(0, 1, 14, 1);
    rig.render(.1, focus, false);
    expect(loads).toEqual(['/art/pocket-gardens.webp', '/ui/heart-grove.webp']);
    const uniforms = (garden.material as ShaderMaterial).uniforms;
    focus.set(0, 1, 3, 1);
    rig.render(.1, focus, false);
    expect(loads[2]).toBe(crossingURL('sunken_garden', 0, false));
    expect(uniforms.clarity.value).toBe(0);
    textures[2].image = { width: 1672, height: 941 };
    const release = vi.spyOn(textures[2], 'dispose');
    for (let i=0;i<8;i++) rig.render(.1, focus, false);
    expect(loads).toHaveLength(3);
    expect(uniforms.clarity.value).toBe(1);
    focus.x = 12;
    rig.render(.05, focus, true);
    expect(release).toHaveBeenCalledOnce();
    expect(uniforms.clarity.value).toBe(0);
    expect(loads[3]).toBe('/crossings/grove-tall.webp');
    home.userData.mended = 1;
    rig.render(0, focus, true);
    expect(loads[4]).toBe('/crossings/hub-tall.webp');
    const last = vi.spyOn(textures[4], 'dispose');
    rig.dispose();
    expect(last).toHaveBeenCalledOnce();
  } finally { load.mockRestore(); }
});
