import {
  Color, DoubleSide, Float32BufferAttribute, InstancedMesh, MeshLambertMaterial,
  Object3D, Vector2, Vector3,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { gardenWaterAt } from './GardenPond';
import { overlapsSpring } from './MosslightSprings';
import { inRidgeBrook } from './RidgeBrook';
import { inSunkenChannel } from './SunkenIrrigation';
import type { paintValleyGround } from './ValleyGround';
import { gardenRandom } from './ValleySky';
import { gardenBoundary } from './ValleyTerrain';
import type { GameSceneId } from './regions/types';

const meadow = {
  hub:              { root: '#3c6047', tip: '#aabe5f', star: '#ffe6a7', size: .93 },
  sunken_garden:    { root: '#356453', tip: '#91ca77', star: '#fff8ce', size: 1.1 },
  cinder_meadow:    { root: '#735f3b', tip: '#dcbb70', star: '#ff9c48', size: 1.14 },
  mosslight_hollow: { root: '#1b4845', tip: '#68af81', star: '#91fff5', size: .96 },
  cloudmill_ridge:  { root: '#506662', tip: '#a8c192', star: '#cad1ff', size: .8 },
};

// A few soft blades and a single stellate flower, all rooted in the same patch.
function sprig(id: GameSceneId) {
  const { root, tip, star } = meadow[id];
  const g = gardenGeometry(), random = gardenRandom(733 + id.length);
  const tint = new Color(root).lerp(new Color(tip), .56);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + random() * .59;
    const x = Math.cos(a), z = Math.sin(a);
    const w = .009 + random() * (id === 'mosslight_hollow' ? .027 : .016);
    const base = random() * .067, reach = .09 + random() * .17;
    const h = .13 + random() * .2;
    const start = g.vertex(x * base - z * w, -.04, z * base + x * w, root);
    const foot = g.vertex(x * base + z * w, -.04, z * base - x * w, root);
    const bend = base + reach * .28;
    const l = g.vertex(x * bend - z * w, h * .66, z * bend + x * w, tint);
    const r = g.vertex(x * bend + z * w, h * .66, z * bend - x * w, tint);
    const end = g.vertex(x * (base + reach), h * (.72 + random() * .36), z * (base + reach), tip);
    g.tri(start, l, foot);
    g.tri(foot, l, r);
    g.tri(l, end, r);
  }
  const foliage = g.vertexCount;
  const center = g.vertex(.04, .264, .02, '#ffe485');
  g.tri(g.vertex(-.01, -.012, 0, root), g.vertex(.01, -.012, 0, root), center);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * .4, x = Math.cos(a), z = Math.sin(a);
    const l = g.vertex(.04 + x * .042 - z * .026, .278 + z * .012, .02 + z * .042 + x * .026, star);
    const r = g.vertex(.04 + x * .042 + z * .026, .278 + z * .012, .02 + z * .042 - x * .026, star);
    const end = g.vertex(.04 + x * .073, .29 + z * .023, .02 + z * .073, '#fffae3');
    g.tri(center, l, r);
    g.tri(l, end, r);
  }
  const geo = g.finish();
  geo.setAttribute('flower', new Float32BufferAttribute(new Float32Array(g.vertexCount).fill(1, foliage), 1));
  return geo;
}

export function wet(id: GameSceneId, x: number, z: number) {
  if (id === 'sunken_garden') return gardenWaterAt(x, z, .12) || inSunkenChannel(x, z);
  if (id === 'mosslight_hollow') return overlapsSpring(x, z);
  return id === 'cloudmill_ridge' && inRidgeBrook(x, z);
}

/** The short undergrowth between the taller flower beds. The whole carpet shares
 * one draw and the garden clock, including ripples from the gardener's Pulse. */
export function createMeadow(
  id: GameSceneId,
  ground: ReturnType<typeof paintValleyGround>,
  heightAt: (x: number, z: number) => number,
  clock: { value: number },
) {
  const gardener = new Vector2(1000, 1000);
  const wave = new Vector3(0, 0, -100);
  const growth = { value: 0 };
  const material = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true });
  material.userData.finish = 'petals';
  material.onBeforeCompile = shader => {
    shader.uniforms.uBreeze = clock;
    shader.uniforms.uFeet = { value: gardener };
    shader.uniforms.uWave = { value: wave };
    shader.uniforms.uBloom = growth;
    shader.vertexShader = `
      uniform vec2 uFeet;
      uniform vec3 uWave;
      uniform float uBreeze, uBloom;
      attribute float flower;
      varying float vLight;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      vec2 root = (modelMatrix * instanceMatrix[3]).xz;
      vec2 away = root - uFeet;
      float brush = 1. - smoothstep(.13,.8,length(away));
      float breeze = sin(dot(root, vec2(.79, .45)) + uBreeze * 1.57);
      float ring = distance(root, uWave.xy);
      float ripple = (1. - smoothstep(0., 2.2, abs(ring - (uBreeze-uWave.z)*5.1)))
                   * (1. - smoothstep(5., 10., ring));
      float cluster = sin(root.x*1.6+root.y*.4) * cos(root.y*1.8);
      float open = smoothstep(.39,.66, cluster + uBloom*.36 + ripple);
      vec3 transformed = position * mix(1., open, flower);
      // Project the wind and the gardener's touch into each tuft's own axes.
      vec2 push = vec2(.16, .05)*breeze + away*brush*2.;
      transformed.xz += vec2(dot(push, instanceMatrix[0].xz), dot(push, instanceMatrix[2].xz))
                      * max(0., transformed.y);
      transformed.y *= 1.0 - .47*brush + .36*ripple;
      vLight = (.1 + .65*ripple + .1*uBloom) * smoothstep(0.,.25,position.y)
             + flower * (.45 + .9*ripple);
    `);
    shader.fragmentShader = 'varying float vLight;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        outgoingLight += vLight * diffuseColor.rgb;
        #include <opaque_fragment>
      `);
  };

  const grass = new InstancedMesh(sprig(id), material, 3520);
  grass.userData.understory = true;
  grass.userData.rootRadius = .19;
  grass.name = 'Windblown meadow';
  grass.receiveShadow = true;
  const pose = new Object3D(), tint = new Color();
  const random = gardenRandom(7285 + id.length);
  let count = 0;
  for (let i = 0; i < 1700 && count < grass.count; i++) {
    const a = random() * 2 * Math.PI;
    const r = Math.sqrt(random()) * (gardenBoundary(id, a) + 5);
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const extent = .71 + random() * .56;
    for (let j = 0; j < 4 && count < grass.count; j++) {
      const x = cx + (random() - .5) * 1.64, z = cz + (random() - .5) * .94;
      if (ground.nearPath(x, z) || wet(id, x, z)) continue;
      const size = extent * (.6 + random() * .81);
      pose.position.set(x, heightAt(x, z) - .015, z);
      pose.rotation.y = random() * Math.PI * 2;
      pose.scale.set(size, size * meadow[id].size * (.63 + random() * .67), size);
      pose.updateMatrix();
      ground.shadeRoots(x, z, .48 * size, .37 * size, .64);
      grass.setMatrixAt(count, pose.matrix);
      tint.setScalar(.68 + random() * .46);
      grass.setColorAt(count++, tint);
    }
  }
  grass.count = count;
  return {
    grass,
    pulse(at: Vector3) { wave.set(at.x, at.z, clock.value); },
    tick(ratio: number, at?: Vector3) {
      growth.value = ratio;
      if (at) gardener.set(at.x, at.z);
      else {
        gardener.set(1000, 1000);
        wave.z = -100;
      }
    },
  };
}
