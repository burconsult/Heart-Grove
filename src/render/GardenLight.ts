import {
  AdditiveBlending, Color, DoubleSide, Group, InstancedMesh, Object3D, PlaneGeometry, ShaderMaterial, type Vector3,
} from 'three';
import { gardenRandom } from './ValleySky';
import type { GameSceneId } from './regions/types';

const light = {
  hub: ['#ffcc74', '#fff7b9'],
  sunken_garden: ['#aaffee', '#fffad0'],
  cinder_meadow: ['#ffae68', '#ffe08a'],
  mosslight_hollow: ['#5ffbd5', '#dbb1ff'],
  cloudmill_ridge: ['#a3e5ff', '#fff9db'],
} as const;

// Each pair locates a gap in the canopy, in metres from the centre of this garden.
const clearings: Record<GameSceneId, number[][]> = {
  hub: [[-2.45, 20.4], [1.2, 14.3], [-4.5, 7.2], [-8.4, 2.6], [4.5, -4.2], [13, 1.7]],
  sunken_garden: [[-6, 2], [3, -2], [8, -7]],
  cinder_meadow: [[-4,2], [4.6,6], [3,-5]],
  mosslight_hollow: [[-4, 2], [-7, -6], [3, 1], [6, -4]],
  cloudmill_ridge: [[-6.5,1], [4.5,.7], [-1.5,-6]],
};

/** Local, depth-tested pollen and a soft light fallback for lower settings. */
export function createGardenLight(id: GameSceneId, clock: { value: number }, dusk: { value: number }, bearing: Vector3) {
  const group = new Group();
  group.name = 'Light through the leaves';
  const quad = new PlaneGeometry(1, 1);
  const pose = new Object3D();
  const random = gardenRandom(7537 + id.length);
  const warmth = { value: 0 };
  const detail = { value:1 };
  const uniforms = {detail,
    clock, dusk, warmth,
    direction: { value: bearing },
    glow: { value: new Color(light[id][0]) },
    sheen: { value: new Color(light[id][1]) },
  };
  const motes = new InstancedMesh(quad, new ShaderMaterial({
    uniforms, depthWrite: false, transparent: true, blending: AdditiveBlending,
    vertexShader: `
      uniform float clock, warmth, dusk;
      varying float shimmer, kind, awake;
      varying vec2 local;
      void main() {
        vec3 p = instanceMatrix[3].xyz;
        float phase = p.x * 37.3 + 19.2 * p.z;
        kind = fract(phase);
        float seed = fract(phase*7.37);
        awake = smoothstep(seed*.85-.11, seed*.85+.15, warmth + ${id === 'hub' ? '.31' : '.0'});
        float t = clock * (.46 + kind * .52) + phase;
        float lit = .5 + .5*cos(t * 1.64);
        // Frost falls through the quiet air. As the roots mend, flecks
        // turn to rising pollen and follow a wider, slower spiral.
        float cycle = fract(t*.105);
        float drift = mix(1.-cycle,cycle,awake) - .5;
        p += vec3(.48*sin(t), drift*1.66 + .15*cos(t*1.36), .48*sin(.81*t));
        float updraft=.5+.5*sin(phase*2.+clock*.82);
        p.xz+=vec2(.55,.17)*updraft*updraft*awake;
        p.y += .42 + dusk*.28 + awake*.4*updraft;
        vec4 view = modelViewMatrix * vec4(p, 1.);
        shimmer = (.2 + .8 * lit) * smoothstep(1.6,4.5,-view.z) * (1.-smoothstep(14.,27.,-view.z));
        shimmer *= (.60 + .41*awake + .08*dusk) * smoothstep(.0,.18,cycle)*(1.-smoothstep(.82,1.,cycle));
        // Cap projected size near the lens and reserve the long rays for
        // infrequent points. An insect should never cover a keeper's face.
        float size = (.14 + .27*kind) * (.56+.44*lit) * (.68+awake*.50);
        size = min(size,max(.0,-view.z)*.052);
        float shear = sin(t*.82)*.41*(1.-awake);
        view.xy += mat2(cos(shear),sin(shear),-sin(shear),cos(shear))*position.xy*size;
        local = 2.*uv-1.;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      varying vec2 local;
      varying float shimmer, kind, awake;
      uniform vec3 glow, sheen;
      void main(){
        vec2 d = abs(local);
        float r = dot(d,d);
        // The brightest fireflies have a warm seed inside a cool outer glow.
        float seed = exp(-r*52.) * awake;
        float crossLight = max(0., 1.-(d.x+d.y+9.*d.x*d.y)*1.38);
        float alpha = exp(-r*6.6)*.27 + 1.42*exp(-r*75.) + step(.81,kind)*crossLight;
        vec3 frost = vec3(.48,.73,1.);
        gl_FragColor = vec4(mix(frost,mix(glow,sheen,kind),awake) + vec3(.44,.3,.095)*seed, shimmer*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }), id === 'mosslight_hollow' ? 370 : 285);
  motes.name = 'Pollen and evening fireflies';
  motes.renderOrder = 6;
  const maxMotes = motes.count;
  for (let i = 0; i < maxMotes; i++) {
    const r = Math.sqrt(random()) * 22;
    const a = random() * Math.PI * 2;
    const alongPath = id === 'hub' && i % 4 === 0;
    const x = alongPath ? (random() > .5 ? -1 : 1) * (.82 + random() * 2.1) : Math.cos(a) * r;
    const z = alongPath ? 9 + 15 * random() : Math.sin(a) * r;
    pose.position.set(x, .32 + Math.pow(random(), 1.85) * 3.4, z);
    pose.updateMatrix();
    motes.setMatrixAt(i, pose.matrix);
  }
  group.add(motes);
  const shafts = new InstancedMesh(quad, new ShaderMaterial({
    uniforms, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      varying vec2 local;
      varying float transmission;
      uniform float dusk, warmth, clock;
      uniform vec3 direction;
      void main() {
        vec3 foot = instanceMatrix[3].xyz;
        float h = uv.y;
        float w = instanceMatrix[0].x;
        // A pair of fixed ribbons through the sun axis. Their world-space
        // edges stay still on camera turns. Fade edge-on views and close passes.
        vec3 axis = direction;
        vec3 lightPath = axis * 9.;
        vec3 side = normalize(cross(axis,vec3(0.,0.,1.)));
        if (instanceMatrix[1].y > 1.5) side = cross(axis,side);
        vec3 center = foot + lightPath*h;
        vec3 vertex = center + side * w * position.x * (1.0-.35*h);
        vec4 view = modelViewMatrix * vec4(vertex,1.);
        vec3 eye = -(modelViewMatrix * vec4(foot + lightPath*.5,1.)).xyz;
        float distanceToBeam = length(eye);
        vec3 beamNormal = normalMatrix * cross(axis,side);
        float facing = dot(beamNormal,eye / max(.001,distanceToBeam));
        transmission = facing*facing*smoothstep(3.,8.,distanceToBeam)
          *(1.-smoothstep(16.,29.,distanceToBeam))*(1.-dusk)
          *(.62 + warmth*.55 + .06*sin(clock*.61+foot.x));
        local = uv;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      varying vec2 local;
      varying float transmission;
      uniform vec3 glow; uniform float warmth, clock, detail;
      void main() {
        float x = 2.*local.x - 1.;
        float taper = smoothstep(.0,.28,local.y) * (1.-smoothstep(.52,1.,local.y));
        float drift = sin(clock*.39 + local.y*1.7);
        float veil = .86 + .12*sin(8.*x + drift) + .055*detail*sin(17.*x-.41*drift);
        float alpha = .061 * exp(-x*x*4.8) * veil * taper;
        gl_FragColor = vec4(mix(vec3(.56,.63,.95),glow,.23+.77*warmth), alpha * transmission);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }), clearings[id].length * 2);
  // Full detail integrates the actual sun shadow through the air.
  shafts.visible = false;
  shafts.name = 'Sunlit clearings';
  shafts.renderOrder = 4;
  shafts.frustumCulled = false; // The upper end of each shaft is displaced in the vertex shader.
  shafts.material.forceSinglePass = true;
  clearings[id].forEach(([x,z], i) => {
    pose.position.set(x, 0, z);
    pose.scale.x = 3.4 + random() * 2.5;
    for (const ribbon of [0, 1]) {
      pose.scale.y = ribbon ? 2 : 1;
      pose.updateMatrix();
      shafts.setMatrixAt(i * 2 + ribbon, pose.matrix);
    }
  });
  if (shafts.count) group.add(shafts);
  return {
    group, warmth,
    setDetail(low: boolean) {
      detail.value = low ? .25 : 1;
      motes.count = low ? Math.floor(maxMotes * .55) : maxMotes;
      shafts.visible = low;
      shafts.count = 2 * Math.ceil(clearings[id].length*.55);
    },
    dispose() {
      group.removeFromParent();
      quad.dispose();
      for (const mesh of [shafts, motes]) {
        mesh.dispose();
        mesh.material.dispose();
      }
    },
  };
}
