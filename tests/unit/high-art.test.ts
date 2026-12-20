import { afterEach, expect, it, vi } from 'vitest';
import { Mesh, MeshStandardMaterial, Scene } from 'three';
import { HighArt } from '../../src/render/HighArt';

function garden(gardenId: string, ...surfaces: string[]) {
  const scene = new Scene();
  scene.userData = { gardenId, canopyClock: {value: 7} };
  for (const finish of surfaces) {
    const material = new MeshStandardMaterial();
    material.userData.finish = finish;
    scene.add(new Mesh(undefined, material));
  }
  return scene;
}
function key(scene: Scene, i=0) {
  return (scene.children[i] as Mesh<never, MeshStandardMaterial>).material.customProgramCacheKey();
}
function browser() {
  const close = vi.fn();
  const fetch = vi.fn(async (_name: string, _options: RequestInit) => new Response('local'));
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({close})));
  return { close, fetch };
}
afterEach(() => vi.unstubAllGlobals());

it('shares common plates, releases departed ones and rebinds the cached Grove', async () => {
  const {fetch, close} = browser();
  const art = new HighArt();
  const grove = garden('hub','vista','cloth','cloth');
  const plain = key(grove);
  art.attach(grove);
  await vi.waitFor(() => expect(key(grove)).toContain(':illuminated:vista'));
  expect(fetch.mock.calls.map(([file]) => file)).toEqual(['/high/hub-vista.webp','/high/twill.webp']);
  const ridge = garden('cloudmill_ridge','vista','cloth','brook');
  art.attach(ridge);
  expect(key(grove)).toBe(plain);
  expect(close).toHaveBeenCalledTimes(1);
  await vi.waitFor(() => expect(key(ridge,2)).toContain(':illuminated:brook'));
  expect(fetch.mock.calls.filter(([file]) => file.includes('twill'))).toHaveLength(1);
  art.attach(grove);
  await vi.waitFor(() => expect(key(grove)).toContain(':illuminated:vista'));
  art.dispose();
  expect(close).toHaveBeenCalledTimes(fetch.mock.calls.length);
  expect(key(grove)).toBe(plain);
});

it('ignores late decodes, closes the bitmap and aborts pending downloads on downgrade', async () => {
  const {fetch,close} = browser();
  let resolve!: (bitmap: object) => void;
  const decode = vi.fn(() => new Promise(done => { resolve = done; }));
  vi.stubGlobal('createImageBitmap',decode);
  const art = new HighArt(), scene = garden('hub','vista');
  const plain = key(scene);
  art.attach(scene);
  await vi.waitFor(() => expect(decode).toHaveBeenCalledOnce());
  art.dispose();
  expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
  resolve({close});
  await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(key(scene)).toBe(plain);
});

it('falls back per surface on HTTP or decode failure and skips non-game scenes', async () => {
  const {fetch, close} = browser();
  fetch.mockResolvedValueOnce(new Response(null,{status:404}));
  vi.mocked(createImageBitmap).mockRejectedValueOnce(new Error('bad image'));
  const art = new HighArt(), scene = garden('hub','vista','hair','cloth');
  const plain = key(scene);
  art.attach(new Scene());
  expect(fetch).not.toHaveBeenCalled();
  art.attach(scene);
  await vi.waitFor(() => expect(key(scene,2)).toContain(':illuminated:cloth'));
  expect(key(scene)).toBe(plain);
  expect(key(scene,1)).toBe(plain);
  art.dispose();
  expect(close).toHaveBeenCalledOnce();
});
