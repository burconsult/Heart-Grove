import {
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import type { GardenRestoration, GardenSite } from './GardenRestoration';
import type { GameSceneId } from './regions/types';
import { gardenRandom } from './ValleySky';

const weather = {
  hub: { shade: '#8b9ad1', light: '#ffe3d5', width: 7.3, height: 1.10, lift: 0.60, opacity: 0.28, rise: 0.17 },
  sunken_garden: {
    shade: '#7382a7',
    light: '#cff4ff',
    width: 5.5,
    height: 0.98,
    lift: 0.39,
    opacity: 0.34,
    rise: 0.1,
  },
  cinder_meadow: {
    shade: '#746888',
    light: '#e6c9b0',
    width: 3.8,
    height: 2.15,
    lift: 0.84,
    opacity: 0.39,
    rise: 0.38,
  },
  mosslight_hollow: {
    shade: '#677ca7',
    light: '#abcad7',
    width: 5.2,
    height: 1.3,
    lift: 0.56,
    opacity: 0.34,
    rise: 0.14,
  },
  cloudmill_ridge: {
    shade: '#a1b3c8',
    light: '#f2f2df',
    width: 6.25,
    height: 1.56,
    lift: 0.76,
    opacity: 0.29,
    rise: 0.19,
  },
};

/** Low and Economy draw the site fog with one group of translucent wisps.
 * Full detail uses the same restoration fronts in GardenAir. Keep mesh.visible
 * for the story clock, including while switching quality during a repair. */
export function createGardenMist(id: GameSceneId, growth: GardenRestoration, clock: { value: number }) {
  const mood = weather[id];
  const count = 18;
  const geometry = new PlaneGeometry(1, 1);
  const profiles = new Float32Array(count * 2);
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      windTime: clock,
      fronts: { value: growth.fronts },
      rise: { value: mood.rise },
      shade: { value: new Color(mood.shade) },
      light: { value: new Color(mood.light) },
      density: { value: mood.opacity * .94 },
    },
    vertexShader: `attribute vec2 mistProfile;
      uniform vec3 fronts[3]; uniform float windTime, rise;
      varying vec2 cloudUv; varying float phase, visibility, thinning;
      void main(){
        phase = mistProfile.y;
        vec3 center = instanceMatrix[3].xyz;
        vec3 front = fronts[int(mistProfile.x)];
        float lag = min(distance(center.xz, front.xy)*0.17, 3.);
        thinning = smoothstep(0., 5.2, front.z-lag);
        center.x += sin(windTime*.15 + phase)*.42 + thinning*1.17;
        center.y += sin(windTime*.29 + phase)*.055 + thinning*(rise+.42);
        vec4 view = modelViewMatrix * vec4(center, 1.);
        visibility = smoothstep(3.8, 7., -view.z) * (1.-thinning);
        view.xy += position.xy * vec2(instanceMatrix[0].x * (1.+thinning*.27), instanceMatrix[1].y);
        cloudUv = uv;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `uniform float windTime, density, rise; uniform vec3 shade, light;
      varying vec2 cloudUv; varying float phase, visibility, thinning;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(27.31,79.72)))*4174.12); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
      void main(){
        vec2 q = (cloudUv-.5)*2.;
        float edge = max(0.,1.-dot(q,q));
        vec2 p=cloudUv*vec2(3.7,2.85)+phase;
        p.x-=windTime*.095; p.y-=windTime*rise*.22;
        p.y+=.72*noise(p*.72 + phase);
        float fibers = .58*noise(p) + .28*noise(p*2.13+3.) + .14*noise(p*4.35-1.);
        float alpha = edge*edge*smoothstep(.14+thinning*.18,.74,fibers)*density*visibility;
        gl_FragColor=vec4(mix(shade,light,.22+.55*fibers+.10*cloudUv.y),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.name = id === 'cinder_meadow' ? 'Drifting meadow ash' : 'Drifting garden mist';
  mesh.renderOrder = 5;
  geometry.setAttribute('mistProfile', new InstancedBufferAttribute(profiles, 2));
  function place(sites: GardenSite[]) {
    const random = gardenRandom(19763),
      dummy = new Object3D();
    for (let i = 0; i < count; i++) {
      const zone = i % sites.length,
        site = sites[zone];
      const a = random() * Math.PI * 2,
        r = 1.4 + random() * 3.25;
      dummy.position.set(
        site.x + Math.cos(a) * r,
        mood.lift * (0.52 + random() * 0.9),
        site.z + Math.sin(a) * r,
      );
      dummy.scale.set(
        mood.width * (1.14 + random() * 1.08),
        mood.height * (1.06 + random()*.97),
        1,
      );
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      profiles[i * 2] = zone;
      profiles[i * 2 + 1] = random() * 25;
    }
    mesh.instanceMatrix.needsUpdate = true;
    geometry.getAttribute('mistProfile').needsUpdate = true;
    // Plane vertices face the camera in the shader, so the CPU's planar bounds are too small.
    mesh.frustumCulled = false;
  }
  return {
    mesh,
    place,
    setDetail(low: boolean) {
      material.visible = low;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
