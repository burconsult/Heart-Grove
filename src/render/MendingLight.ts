import { AdditiveBlending, Color, InstancedMesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { GardenRestoration } from './GardenRestoration';
import type { GameSceneId } from './regions/types';

const tint = {
  hub: '#ffd672', sunken_garden: '#50f9ec', cinder_meadow: '#ff884b',
  mosslight_hollow: '#97ffac', cloudmill_ridge: '#c0b0ff',
};
const lifetime = 5.6;

/** Three dormant scores share one batch. The first thread carries the
 * gardener's spark to the repaired object. Its reply draws the region's
 * flower in light before dissolving into the moving edge of new growth. */
export function createMendingLight(id: GameSceneId, beds: GardenRestoration) {
  const geometry = new PlaneGeometry(1,1);
  const material = new ShaderMaterial({
    depthWrite: false, transparent: true, blending: AdditiveBlending,
    uniforms: {
      fronts: {value: beds.fronts}, sites: {value: beds.centers}, dye: {value: new Color(tint[id])},
      lobes: {value: id === 'sunken_garden' ? 8 : id === 'cloudmill_ridge' ? 4 : 5},
    },
    vertexShader: `
      uniform vec3 fronts[3]; uniform vec2 sites[3]; uniform float lobes;
      varying vec2 point; varying float strength, tip;
      void main(){
        int site = gl_InstanceID % 3;
        vec3 front = fronts[site];
        // Golden-angle order keeps the reduced batch evenly spaced.
        float index = float(gl_InstanceID / 3);
        float seed = fract(.618034*index);
        float phase = seed*6.283185;
        float offset = fract(index*.38117 + seed*.251);
        float age = front.z;
        float t = smoothstep(.0,.96,age-.46*seed);
        vec2 foot = mix(front.xy, sites[site],t);
        float wave = max(0.,age-.93);
        float unfurl = smoothstep(.0,1.47,wave);
        float scatter = smoothstep(1.76,4.55,wave);
        float petal = .5+.5*cos(phase*lobes);
        float a = phase + .45*wave + 4.*t;
        float r = .19 + .27*sin(t*3.14159) + unfurl*(.51+.92*petal);
        r += scatter*(1.36+offset*3.64);
        foot += r*vec2(cos(a),sin(a));
        float y = .48 + sin(t*3.14159)*1.28 + .14*sin(phase*3.+wave);
        y += unfurl*(.74-.44*petal) + scatter*(2.6*offset-.48);
        vec4 view = modelViewMatrix*vec4(foot.x,y,foot.y,1.);
        strength = smoothstep(.0,.29,age-.38*seed)*(1.-smoothstep(3.1,${lifetime},age+.92*offset));
        strength *= smoothstep(.8,2.6,-view.z);
        tip = smoothstep(.86,1.,petal);
        view.xy += position.xy*(.14+.35*tip+.14*offset)*strength;
        point = uv*2.-1.;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 dye; varying vec2 point; varying float strength, tip;
      void main(){
        vec2 d = abs(point);
        float blaze = max(0.,1.-d.x-d.y-14.*d.x*d.y);
        float aura = exp(-dot(d,d)*5.);
        gl_FragColor = vec4(mix(dye,vec3(1.,.86,.42),tip),strength*(.33*aura+1.44*blaze));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new InstancedMesh(geometry, material, 3*96);
  mesh.name = 'Reply of the garden';
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = 6;
  return {
    mesh,
    update(low: boolean, reduced: boolean) {
      mesh.visible = !reduced && beds.fronts.some(f => f.z >= 0 && f.z < lifetime);
      mesh.count = 3*(low ? 36 : 96);
    },
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}
