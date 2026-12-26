import { expect, it, vi } from 'vitest';
import { BloomEffect } from 'postprocessing';
import {
  CanvasTexture, DepthTexture, DirectionalLight, LessEqualCompare, LinearFilter, PerspectiveCamera,
  RepeatWrapping, Scene, Vector2, Vector3, Vector4, WebGLRenderTarget, type Mesh,
  type ShaderMaterial, type WebGLRenderer,
} from 'three';
import { airDensity, airProfile, airSize, MistBanks } from '../../src/render/GardenAir';
import { GardenRestoration } from '../../src/render/GardenRestoration';
import { aimSun, festivalMoon, fitSunShadow, sunDirection } from '../../src/render/GardenSun';
import { createLighting, releaseSunMap } from '../../src/render/Lighting';
import { ValleyExposure } from '../../src/render/ValleyExposure';
import * as canopy from '../../src/render/CanopyLight';

const gardens = ['hub','sunken_garden','mosslight_hollow','cinder_meadow','cloudmill_ridge'] as const;

it.each(gardens)('fits the play area and crown inside a fixed %s sun projection', id => {
  const sun = new DirectionalLight(), center = new Vector3(28,0,-16);
  fitSunShadow(sun,id,center);
  const shadow = sun.shadow, lens = shadow.camera;
  const projection = lens.projectionMatrix.clone();
  const radius = id==='hub' ? 30 : 21;
  const point = new Vector3();
  let spill = 0;
  for (const warmth of [0,.52,1]) for (const dusk of id==='hub' ? [0,.53,1] : [0]) {
    const direction = sunDirection(id,warmth);
    expect(direction.length()).toBeCloseTo(1);
    aimSun(sun,direction,dusk);
    expect(sun.position.distanceTo(center)).toBeCloseTo(40);
    if (dusk===0 || dusk===1) {
      expect(point.subVectors(sun.position,center).normalize().dot(dusk ? festivalMoon : direction)).toBeCloseTo(1);
    }
    sun.updateMatrixWorld();
    sun.target.updateMatrixWorld();
    shadow.updateMatrices(sun);
    for (let i=0;i<40;i++) for (const height of [-.4,12]) {
      const a = i * Math.PI/20;
      point.set(Math.cos(a)*radius,height,Math.sin(a)*radius).add(center).project(lens);
      spill = Math.max(spill,...point.toArray().map(Math.abs));
    }
  }
  expect(spill).toBeLessThan(1);
  expect(lens.projectionMatrix.equals(projection)).toBe(true);
  expect(shadow.radius).toBeGreaterThan(1);
});

it('generates a deterministic 32 KiB repeating field and bounds the mist buffer at retina sizes', () => {
  const a = airDensity(), b = airDensity();
  const field = a.image.data, other = b.image.data;
  if (!field || !other) throw new Error('Missing density data');
  expect(field.byteLength).toBe(32768);
  expect(field.every((v:number,i:number) => v === other[i])).toBe(true);
  expect(new Set(field).size).toBeGreaterThan(100);
  expect([a.wrapR,a.wrapS,a.wrapT]).toEqual(Array(3).fill(RepeatWrapping));
  expect([a.minFilter,a.magFilter]).toEqual([LinearFilter,LinearFilter]);
  a.dispose(); b.dispose();
  expect(airSize(0,0)).toEqual([1,1]);
  expect(airSize(1440,900)).toEqual([720,450]);
  for (const [w,h] of [[3440,1440],[2160,3840],[1179,2556],[7680,4320]]) {
    const [x,y] = airSize(w,h);
    expect(x*y).toBeLessThanOrEqual(350000);
    expect(x/y).toBeCloseTo(w/h,2);
  }
});

it('keeps the hollow damp, allows each garden to clear and lowers the night haze', () => {
  const scene = new Scene(), profile = new Vector4();
  const density = (gardenId:string,gardenLight:number,dusk=0) => {
    scene.userData = {gardenId,gardenLight,festivalDusk:{value:dusk}};
    return airProfile(profile,scene).x;
  };
  for (const id of gardens) expect(density(id,0)).toBeGreaterThan(density(id,1));
  expect(density('mosslight_hollow',1)).toBeGreaterThan(density('cloudmill_ridge',1));
  expect(density('hub',1,1)).toBeLessThan(density('hub',1));
});

it('opens the closest patch first and settles every bank on restore or reduced motion', () => {
  const growth = new GardenRestoration();
  growth.configure(['a','b','c'].map((id,i)=>({id,x:i*6,z:2})));
  const fog = new MistBanks(), origin = new Vector3(-24,0,26);
  const update = () => fog.set(origin,'mosslight_hollow',growth);
  growth.sync(['a','b'],false,new Vector2(0,2));
  growth.tick(1,false);
  update();
  expect(fog.x.toArray()).toEqual([-24,-18,-12]);
  expect(fog.z.toArray()).toEqual([28,28,28]);
  expect(fog.remaining.x).toBeLessThan(fog.remaining.y);
  expect(fog.remaining.z).toBe(1);
  growth.tick(.1,true);
  update();
  expect(fog.remaining.toArray()).toEqual([0,0,1]);
  expect(fog.profile.x).toBeGreaterThan(0);
  growth.sync(['a','b','c'],true);
  update();
  expect(fog.remaining.lengthSq()).toBe(0);
  expect(fog.profile.x).toBe(0);
});

it('shares the resolved depth and off-centre conversation lens without owning the shadow map', () => {
  const depth = new DepthTexture(1216,684);
  const bloom = new BloomEffect();
  const mask = new CanvasTexture({} as HTMLCanvasElement);
  const paint = vi.spyOn(canopy,'paintCanopy').mockReturnValue(mask);
  const effect = new ValleyExposure(bloom,depth);
  paint.mockRestore();
  const {uniforms} = effect;
  const scene = new Scene();
  const {sun} = createLighting(scene);
  scene.userData.gardenId = 'hub';
  const view = new PerspectiveCamera(39,16/9,.1,160);
  view.setViewOffset(1216,684,25,-78,1216,684);
  view.position.set(-2.4,2,4);
  view.lookAt(0,1,0);
  effect.frame(view,scene);
  effect.setSize(1216,684);
  const world = new Vector3(.162,1.34,.22);
  const st = world.clone().project(view);
  const {x,y,z,w} = uniforms.get('frustum')!.value as Vector4;
  const offset = uniforms.get('offAxis')!.value as Vector2;
  const ray = new Vector3((st.x+offset.x)*x,(st.y+offset.y)*y,-1);
  ray.applyMatrix3(uniforms.get('viewToGarden')!.value)
    .multiplyScalar(1/(z+(w-z)*(.5+.5*st.z))).add(uniforms.get('lens')!.value);
  expect(ray.distanceTo(world)).toBeLessThan(.00001);
  expect(uniforms.get('grid')!.value.toArray()).toEqual([608,342]);
  const saved = new WebGLRenderTarget();
  const gpu = {
    getRenderTarget: () => saved, getActiveCubeFace:()=>2, getActiveMipmapLevel:()=>1,
    shadowMap: {enabled:true}, setRenderTarget: vi.fn(),
    render: vi.fn((mesh: Mesh) => {
      const u = (mesh.material as ShaderMaterial).uniforms;
      expect(u.clearingDepth.value).toBe(depth);
      expect(u.sunDepth.value).toBe(sun.shadow.map?.depthTexture);
      expect(u.toShadow.value.elements).toEqual(sun.shadow.matrix.elements);
    }),
  };
  const update = () => effect.update(gpu as unknown as WebGLRenderer);
  update();
  expect(gpu.render).not.toHaveBeenCalled();
  const shadow = new WebGLRenderTarget();
  const release = vi.spyOn(shadow,'dispose');
  sun.shadow.map = shadow;
  shadow.depthTexture = new DepthTexture(1,1);
  shadow.depthTexture.compareFunction = LessEqualCompare;
  sun.shadow.matrix.makeTranslation(.1,.2,.3);
  update();
  expect(gpu.render).toHaveBeenCalledOnce();
  expect(uniforms.get('volumeEnabled')!.value).toBe(1);
  gpu.render.mockImplementationOnce(()=>{throw Error('interrupted')});
  expect(update).toThrow('interrupted');
  expect(gpu.setRenderTarget).toHaveBeenLastCalledWith(saved,2,1);
  const onRelease = vi.fn();
  for (const item of [mask,gpu.setRenderTarget.mock.calls[0][0]]) item.addEventListener('dispose',onRelease);
  effect.dispose();
  expect(onRelease).toHaveBeenCalledTimes(2);
  expect(release).not.toHaveBeenCalled();
  releaseSunMap(scene);
  releaseSunMap(scene);
  expect(release).toHaveBeenCalledOnce();
  expect(sun.shadow.map).toBeNull();
  saved.dispose(); depth.dispose(); bloom.dispose();
});

it('leaves depth and air out of the Low pass while keeping bloom and one display transform', () => {
  const bloom = new BloomEffect();
  const effect = new ValleyExposure(bloom);
  expect(effect.uniforms.get('bloomMap')?.value).toBe(bloom.texture);
  bloom.intensity = .42;
  expect(effect.uniforms.get('glow')?.value).toBe(.42);
  expect(effect.uniforms.has('clearingDepth')).toBe(false);
  expect(effect.uniforms.has('aerial')).toBe(false);
  expect(effect.getFragmentShader().match(/ACESFilmicToneMapping\(/g)).toHaveLength(1);
  effect.dispose(); bloom.dispose();
});
