import type { Group } from 'three';
import type { GardenRestoration } from './GardenRestoration';
import { createSunkenBeds } from './SunkenPlanting';
import { createCinderBeds } from './CinderPlanting';
import { createMosslightBeds } from './MosslightPlanting';
import { createRidgeBeds } from './RidgePlanting';
import { windMaterial } from './PlantWind';
import {
  BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4,
  Object3D, ShaderMaterial,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { createGroveWildflowers } from './GroveWildflowers';
import type { GameSceneId } from './regions/types';
import { gardenRandom } from './ValleySky';
import { gatePaintings } from './GatePainting';

function makeTuft(): BufferGeometry {
  const geo = gardenGeometry();
  const random = gardenRandom(25);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const dx = Math.cos(a), dz = Math.sin(a);
    const h = 0.15 + random() * 0.21, w = (0.017 + random() * 0.017) * 0.57;
    const spread = 0.075 + random() * 0.16;
    const left = geo.vertex(dx * 0.04 - dz * w, 0, dz * 0.04 + dx * w, '#47785a');
    const right = geo.vertex(dx * 0.04 + dz * w, 0, dz * 0.04 - dx * w, '#487158');
    const midL = geo.vertex(dx * spread * 0.58 - dz * w, h * 0.76, dz * spread * 0.58 + dx * w, '#a4ba73');
    const midR = geo.vertex(dx * spread * 0.58 + dz * w, h * 0.76, dz * spread * 0.58 - dx * w, '#92af6d');
    const lean = 0.081;
    const tip = geo.vertex(dx * spread + lean, h, dz * spread + lean * 0.32, '#b2ba81');
    geo.tri(left, midL, right); geo.tri(right, midL, midR); geo.tri(midL, tip, midR);
  }
  return geo.finish();
}

interface ValleyBeds {
  group: Group;
  clock: {value: number};
  restoration?: GardenRestoration;
  setCounts(low: boolean, healing: number): void;
  dispose(): void;
}
export function createWildflowerBeds(id: GameSceneId, nearPath: (x: number, z: number) => boolean): ValleyBeds {
  const clock = {value: 0};
  switch (id) {
    case 'sunken_garden': return createSunkenBeds(nearPath, clock);
    case 'cinder_meadow': return createCinderBeds(nearPath, clock);
    case 'mosslight_hollow': return createMosslightBeds(nearPath, clock);
    case 'cloudmill_ridge': return createRidgeBeds(nearPath, clock);
    case 'hub': return createGroveWildflowers(nearPath, makeTuft(), windMaterial(clock), clock);
  }
}

function cuppedPetal() {
  const geo = gardenGeometry();
  const root = geo.vertex(0, 0, -0.55, '#ed9fae');
  const left = geo.vertex(-0.38, 0.08, 0.08, '#f6b6bd');
  const topLeft = geo.vertex(-0.28, 0.19, 0.49, '#ffe2d3');
  const notch = geo.vertex(0, 0.10, 0.37, '#fbc4be');
  const topRight = geo.vertex(0.26, 0.12, 0.52, '#ffddd5');
  const right = geo.vertex(0.4, 0, 0.09, '#eaa3b4');
  geo.tri(root, left, notch); geo.tri(left, topLeft, notch);
  geo.tri(root, notch, right); geo.tri(notch, topRight, right);
  return geo.finish();
}

/** The flowers lift on the warm front, then a few catch in the breeze
 * above each mended bed. A loaded save starts in the second movement. */
export function createMendingPetals(time: { value: number }, restoration: GardenRestoration, id: GameSceneId) {
  const petals = new InstancedMesh(cuppedPetal(), new ShaderMaterial({
    side: DoubleSide, vertexColors: true,
    uniforms: {
      time, fronts: { value: restoration.fronts }, sites: { value: restoration.centers },
      petal: { value: new Color(gatePaintings[id].petal) },
    },
    vertexShader: `
      uniform float time;
      uniform vec3 fronts[3], petal;
      uniform vec2 sites[3];
      varying vec3 vPetal;
      mat2 spin(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
      void main() {
        vec3 seed = instanceMatrix[3].xyz;
        int i = int(seed.x);
        vec3 front = fronts[i];
        float phase = fract(seed.y * 7.91 + seed.z * 11.67);
        float age = front.z - seed.y * 1.36;
        float journey = clamp(age / (3.18 + 1.55 * phase), 0., 1.);
        float arc = sin(journey * 3.14159);
        float angle = seed.z * 6.2832 + 1.09 * journey;
        float radius = .21 + max(age, 0.) * (1.28 + .65 * phase);
        vec2 land = front.xy + vec2(cos(angle), sin(angle)) * radius;
        float y = .15 + arc * (.83 + 2.39 * seed.y) + .12 * sin(angle*3. + time*3.);
        float appear = smoothstep(0.,.23,journey) * (1. - smoothstep(.65,1.,journey));
        // Reserve just one in four for the quiet drift after the wave.
        if (age > 5. && phase < .25) {
          float t = fract(seed.y + time * (.071 + .06 * seed.z));
          float drift = angle + time * .27;
          land = sites[i] + vec2(cos(drift),sin(drift)) * (1.2 + 3.7 * seed.y);
          y = .14 + t * (1.38 + seed.z * 2.09);
          appear = .72 * sin(t * 3.14159) * smoothstep(5.,7.8,age);
        }
        float turn = angle * 2. + time * (1.25 + phase);
        vec4 view = modelViewMatrix * vec4(land.x, y, land.y, 1.);
        float size = (.093 + .105 * seed.y) * appear * smoothstep(.88,2.65,-view.z);
        vec3 p = position * size;
        p.yz = spin(turn) * p.yz;
        p.xz = spin(turn*.64) * p.xz;
        p.z += .025 * size * cos(time*4.);
        view.xyz += mat3(modelViewMatrix)*p;
        vPetal = mix(petal, vec3(1.,.86,.43), .5 * phase) * (.72 + .58*color.g);
        vPetal += vec3(.52,.23,.05) * arc * pow(abs(sin(turn)), 6.);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `varying vec3 vPetal;
      void main(){
        gl_FragColor = vec4(vPetal,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), 180);
  petals.name = 'Petals along the mending roots';
  const seed = new Matrix4(), random = gardenRandom(2015 + id.length);
  for (let i=0; i<petals.count; i++) {
    petals.setMatrixAt(i, seed.makeTranslation(i%3, random(), random()));
  }
  petals.frustumCulled = false;
  return petals;
}

export function createDriftingPetals(time: {value: number}) {
  const random = gardenRandom(65);
  const petals = new InstancedMesh(cuppedPetal(), new ShaderMaterial({
    side: DoubleSide, vertexColors: true, uniforms: {time},
    vertexShader: `uniform float time; varying vec3 vPetal;
      void main() {
        vec3 seed = instanceMatrix[3].xyz;
        float progress = fract(seed.y + time * (0.055 + 0.014 * sin(seed.x)));
        float turn = seed.x * 2.0 + time * 1.36;
        float scale = (0.07 + 0.055 * seed.y) * smoothstep(0.0, 0.12, progress)
          * (1.0 - smoothstep(0.91, 1.0, progress));
        vec3 p = position * scale;
        p.yz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.yz;
        p.xz = mat2(cos(turn*0.7), -sin(turn*0.7), sin(turn*0.7), cos(turn*0.7)) * p.xz;
        p += vec3(seed.x + progress*1.4 + 0.44*sin(progress*11.0 + seed.x), (1.0-progress)*(3.9 + seed.y*2.0), seed.z + 0.39*cos(turn));
        vPetal = color;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0);
      }`,
    fragmentShader: `varying vec3 vPetal;
      void main(){
        gl_FragColor = vec4(vPetal,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), 76);
  const dummy = new Object3D();
  for (let i = 0; i < petals.count; i++) {
    const a = random() * Math.PI * 2, r = 1 + Math.sqrt(random()) * 4.6;
    dummy.position.set(Math.cos(a) * r, random(), Math.sin(a) * r);
    dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix);
  }
  petals.frustumCulled = false;
  return petals;
}
