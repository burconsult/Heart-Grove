import { waterSteps } from './WaterSteps';
import { waterBasin } from '../player/Basin';
import { season } from './Season';
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MathUtils,
  MeshLambertMaterial,
  Object3D,
  ShaderMaterial,
  Vector4,
  type Texture,
} from 'three';
import type { TraversalCollider } from '../player/TraversalCollisionSystem';
import { gardenRandom } from './ValleySky';
import { gardenGeometry } from './BotanicalGeometry';
import { lotusCorolla, marshSedge, openingCorolla } from './SunkenBotany';
import { createSunkenIrrigation, nurseryCells } from './SunkenIrrigation';
import { createGardenAqueduct } from './SunkenWaterworks';

const tau = 2 * Math.PI;
interface Pool {
  x: number;
  z: number;
  width: number;
  depth: number;
  turn: number;
}
const pools: Pool[] = [
  { x: -12.85, z: 3.95, width: 5.26, depth: 3.6, turn: 0.18 },
  { x: -0.4, z: -4.55, width: 6.1, depth: 2.7, turn: 0.09 },
  { x: 9.4, z: 6.8, width: 4.5, depth: 2.45, turn: -0.42 },
  { x: 1.8, z: -12.7, width: 5.2, depth: 2.45, turn: 0.13 },
];

function outline(a: number) {
  return 1 + Math.sin(a * 3 + 1) * 0.085 + Math.cos(a * 5 - 0.7) * 0.038 + Math.sin(a * 8) * 0.016;
}

function poolPoint(pool: Pool, angle: number, radius: number) {
  const r = outline(angle) * radius;
  const x = Math.cos(angle) * r * pool.width,
    z = Math.sin(angle) * r * pool.depth;
  return [
    pool.x + x * Math.cos(pool.turn) - z * Math.sin(pool.turn),
    pool.z + z * Math.cos(pool.turn) + x * Math.sin(pool.turn),
  ];
}

/** Land planting and water geometry use exactly the same surveyed shoreline. */
export function gardenWaterAt(x: number, z: number, clearance = 0) {
  return pools.some((pool) => {
    const dx = x - pool.x,
      dz = z - pool.z;
    const u = (dx * Math.cos(pool.turn) + dz * Math.sin(pool.turn)) / (pool.width + clearance);
    const v = (dz * Math.cos(pool.turn) - dx * Math.sin(pool.turn)) / (pool.depth + clearance);
    return Math.hypot(u, v) < outline(Math.atan2(v, u));
  });
}

const sectors = 88;
export function addDeepPoolColliders(colliders: TraversalCollider[], originX: number, originZ: number) {
  for (const pool of pools) {
    colliders.push(waterBasin(Array.from({length: sectors}, (_, i) => {
      const [x, z] = poolPoint(pool, i / sectors * tau, 1);
      return {x: originX + x, z: originZ + z};
    })));
  }
}

function poolSurfaces() {
  const vertices: number[] = [],
    shore: number[] = [],
    indices: number[] = [];
  const rings = [0.015, 0.65, 0.88, 0.97, 1];
  for (const pool of pools) {
    const offset = vertices.length / 3;
    for (const r of rings) {
      for (let i = 0; i < sectors; i++) {
        const [x, z] = poolPoint(pool, (i / sectors) * tau, r);
        vertices.push(x, 0.037, z);
        shore.push((1 - r) * pool.depth);
      }
    }
    const center = vertices.length / 3;
    vertices.push(pool.x, 0.037, pool.z);
    shore.push(pool.depth);
    for (let i = 0; i < sectors; i++) {
      const next = (i + 1) % sectors;
      indices.push(center, offset + next, offset + i);
      for (let ring = 0; ring < rings.length - 1; ring++) {
        const a = offset + ring * sectors + i,
          b = offset + ring * sectors + next;
        indices.push(a, b, a + sectors, b, b + sectors, a + sectors);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('toShore', new Float32BufferAttribute(shore, 1));
  geometry.setIndex(indices);
  return geometry;
}

function floatingPad() {
  const geo = gardenGeometry();
  const center = geo.vertex(0, -0.018, 0, '#6b9878');
  const spokes = 36;
  const middle: number[] = [],
    rim: number[] = [];
  for (let i = 0; i <= spokes; i++) {
    const a = 0.12 + (i / spokes) * (tau - 0.24);
    const radius = 0.32 * (0.96 + Math.sin(3 * a) * 0.035 + Math.cos(a * 7) * 0.017);
    const dx = Math.cos(a),
      dz = Math.sin(a);
    middle.push(geo.vertex(dx * radius * 0.65, 0.006, dz * radius * 0.66, i % 3 ? '#70977a' : '#a2b488'));
    rim.push(
      geo.vertex(
        dx * radius,
        0.008 + 0.014 * Math.sin(a * 3 + 1),
        dz * radius * 0.9,
        i % 3 ? '#8daa81' : '#b1c498',
      ),
    );
    if (i) {
      geo.tri(center, middle[i], middle[i - 1]);
      geo.tri(middle[i - 1], middle[i], rim[i - 1]);
      geo.tri(middle[i], rim[i], rim[i - 1]);
    }
  }
  return geo.finish();
}

export function createGardenPond(
  time: { value: number },
  sky: Texture | null,
  nearPath: (x: number, z: number) => boolean,
) {
  const group = new Group();
  group.name = 'Lotus pools';
  const flow = { value: 0 };
  const water = new Mesh(
    poolSurfaces(),
    new ShaderMaterial({
      uniforms: {
        time,
        healing: { value: 0 },
        tide: season(time).tide, irrigated: flow,
        reflection: { value: sky },
        skyTransform: {
          value: new Vector4(sky?.repeat.x ?? 1, sky?.repeat.y ?? 1, sky?.offset.x ?? 0, sky?.offset.y ?? 0),
        },
      },
      defines: sky ? { PAINTED_SKY: 1 } : {},
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute float toShore; varying float bank; varying vec2 basin; varying vec3 wPosition;
      void main(){ bank=toShore;basin=position.xz;wPosition=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float time, healing, irrigated,tide; varying float bank; varying vec2 basin; varying vec3 wPosition;
      uniform sampler2D reflection;
      uniform vec4 skyTransform;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
      void main(){
        vec2 p=basin; float t=time*.38;
        float ripple=noise(p*vec2(1.7,6.4)+vec2(0.,t));
        float wave=noise(p*vec2(5.6,18.)+vec2(t*.39,-t*1.6))-.5;
        float depth=smoothstep(0.02,1.05,bank);
        vec3 deep=mix(vec3(0.028,0.157,0.155),vec3(0.025,0.223,0.215),healing);
        vec3 clear=vec3(0.122,0.284,0.211);
        float sediment=noise(p*1.8)*.13+noise(p*.52)*.3;
        vec3 color=mix(clear,deep,depth*(.56+sediment));
        // Two refracted crests meet on the shallow bed. Fade the fine detail
        // with the pixel footprint so a distant bank never sparkles in motion.
        float fine=1.-smoothstep(.055,.18,length(fwidth(p)));
        vec2 rays=sin(p*vec2(8.,10.)+vec2(wave*1.2-t,ripple*3.+t*.7));
        float net=1.-smoothstep(.03,.24,abs(rays.x+rays.y));
        color+=vec3(.106,.167,.096)*net*fine*(1.-depth*.84)*(.3+.7*irrigated);
        vec3 eye=normalize(wPosition-cameraPosition);
        vec3 normal=normalize(vec3((ripple-.5)*.041,1.,wave*.053));
        vec3 direction=reflect(eye,normal);
        float surge=tide-(p.x+18.)*.021;
        float clean=smoothstep(.0,.13,surge);
        // Shore shelf sampled along the bent eye ray. Analytic gravel and
        // caustics avoid a second opaque scene render or feedback texture.
        vec3 throughWater=refract(eye,normal,.751);
        vec2 bottom=p+throughWater.xz*(.18+.71*depth)/max(.2,-throughWater.y);
        float stone=noise(bottom*13.)*noise(bottom*5.4);
        float caustic=pow(max(.0,sin(bottom.x*6.+wave*3.+t)*cos(bottom.y*8.+ripple*4.-t)),5.);
        color=mix(color,vec3(.032,.335,.378)+vec3(.14,.21,.18)*(stone+fine*caustic),clean*.68);
        color+=vec3(.19,.56,.51)*(1.+wave)*clean*(1.-smoothstep(.09,.24,surge));
        #ifdef PAINTED_SKY
        vec2 uv=vec2(atan(direction.z,-direction.x)/6.2831853,0.5+asin(clamp(direction.y,-1.,1.))/3.14159);
        uv.x=fract(uv.x);
        // Flatten and jitter the low-angle reflection in broken horizontal brush strokes.
        uv.y=0.5+(uv.y-0.5)*.62+wave*.007;
        vec3 painted=texture2D(reflection,uv*skyTransform.xy+skyTransform.zw,1.8).rgb;
        float fresnel=.16+.49*pow(1.-max(0.,-eye.y),2.3);
        color=mix(color,painted*vec3(.81,.99,.92),fresnel*smoothstep(.0,.5,bank));
        #endif
        float light=smoothstep(.66,.87,ripple+wave*.18)*smoothstep(.48,.74,noise(p*vec2(.9,3.5)+t*.1));
        color+=vec3(.074,.116,.092)*light;
        float skyPath=pow(max(0.,dot(direction,normalize(vec3(-.36,.52,.79)))),14.);
        float glint=smoothstep(.25,.44,wave)*smoothstep(.51,.73,ripple);
        color+=vec3(.98,.79,.46)*skyPath*glint*fine;
        float distanceToFall=length((p-vec2(-15.34,2.98))*vec2(.9,1.));
        float falling=smoothstep(.75,.99,sin(distanceToFall*38.0-time*3.5+wave*.75))
          *(1.-smoothstep(.12,1.25,distanceToFall))*(.14+.47*irrigated);
        color+=falling*vec3(.43,.53,.41);
        float shoreline=1.-smoothstep(.0,.055,abs(bank-.12-ripple*.05));
        color+=shoreline*noise(p*vec2(4.3,3.8))*vec3(.12,.14,.105);
        gl_FragColor=vec4(color,smoothstep(.0,.29,bank)*.98);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  water.material.userData.finish = 'pond';
  waterSteps(water.material, true);
  const arcade = createGardenAqueduct(time, flow);
  const irrigation = createSunkenIrrigation(time, nearPath, gardenWaterAt);
  group.add(water, arcade, irrigation.group);
  const random = gardenRandom(6407),
    dummy = new Object3D(),
    tint = new Color();
  const pondPadCount = 140,
    pondBloomCount = 48;
  const pads = new InstancedMesh(
    floatingPad(),
    new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }),
    pondPadCount + nurseryCells.length * 3,
  );
  const blooms = new InstancedMesh(
    openingCorolla(lotusCorolla),
    new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }),
    pondBloomCount + nurseryCells.length * 2,
  );
  blooms.name = 'Opening water lilies';
  const lotusPose = new Mesh(blooms.geometry, blooms.material);
  const lilies: { task: number; arrival: number; bud: number }[] = [];
  for (let i = 0; i < pondPadCount; i++) {
    const pool = pools[i % pools.length],
      cluster = Math.floor(i / pools.length) % 5,
      phase = (cluster * tau) / 5 + pool.turn;
    const [x, z] = poolPoint(pool, phase + (random() - 0.5) * 0.66, 0.53 + random() * 0.34);
    const scale = 0.66 + random() * 0.75;
    dummy.position.set(x, 0.071 + (i % 3) * 0.008, z);
    dummy.rotation.set(0, random() * tau, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
    pads.setColorAt(i, tint.set('#f3f0d5').multiplyScalar(0.81 + random() * 0.22));
    if (i < pondBloomCount) {
      dummy.position.y += 0.076;
      dummy.scale.setScalar(scale * (0.78 + random() * 0.4));
      dummy.updateMatrix();
      blooms.setMatrixAt(i, dummy.matrix);
      blooms.setColorAt(i, tint.set(i % 4 === 0 ? '#efc3ce' : '#fff4e6'));
      const task = [0, x < 0 ? 0 : 2, 1, 2][i % pools.length];
      // A few early flowers introduce the species on arrival. Adjacent unopened
      // buds then fan out across the pool once its own feeder is running.
      lilies.push({ task, arrival: 0.47 + (i % 9) * 0.042, bud: i % 4 === 0 || i % 7 === 0 ? 0.8 : 0.035 });
    }
  }
  for (const [index, cell] of nurseryCells.entries()) {
    for (let i = 0; i < 3; i++) {
      const angle = (i * tau) / 3 + index * 0.92;
      dummy.position.set(
        cell.x + Math.cos(angle) * cell.rx * 0.4,
        0.077,
        cell.z + Math.sin(angle) * cell.rz * 0.44,
      );
      dummy.rotation.y = angle + 0.38;
      dummy.scale.setScalar(i === 0 ? 0.99 : 0.78);
      dummy.updateMatrix();
      const padIndex = pondPadCount + index * 3 + i;
      pads.setMatrixAt(padIndex, dummy.matrix);
      pads.setColorAt(padIndex, tint.set('#e5e9c6'));
      if (i === 2) continue;
      dummy.position.y += 0.054;
      dummy.scale.setScalar(i === 0 ? 1.32 : 0.97);
      dummy.updateMatrix();
      const flowerIndex = pondBloomCount + index * 2 + i;
      blooms.setMatrixAt(flowerIndex, dummy.matrix);
      blooms.setColorAt(flowerIndex, tint.set(i ? '#f5c9da' : '#ffdbd8'));
      lilies.push({ task: 1, arrival: cell.arrival + 0.076 + i * 0.04, bud: 0 });
    }
  }
  const sedges = new InstancedMesh(
    marshSedge(),
    new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
    pools.length * 42,
  );
  sedges.name = 'Sedges in the shallows';
  for (let i = 0; i < sedges.count; i++) {
    const pool = pools[i % pools.length];
    const bankIndex = Math.floor(i / pools.length) % 3;
    const angle = pool.turn + 1.14 + bankIndex * 2.18 + (random() - 0.5) * 0.62;
    const [x, z] = poolPoint(pool, angle, 0.9 + random() * 0.09);
    dummy.position.set(x, 0.02, z);
    dummy.rotation.set(0, random() * tau, 0);
    dummy.scale.setScalar(0.48 + random() * 0.64);
    dummy.updateMatrix();
    sedges.setMatrixAt(i, dummy.matrix);
  }
  pads.userData.rootRadius = .48;
  sedges.userData.rootRadius = .27;
  sedges.material.userData.finish = 'petals';
  pads.receiveShadow = true;
  blooms.receiveShadow = true;
  group.add(pads, blooms, sedges);
  function applyWater() {
    const phase = irrigation.phase;
    water.material.uniforms.healing.value = (phase[0] + phase[1] + phase[2]) / 3;
    flow.value = MathUtils.smoothstep(phase[0], 0, 0.3);
    lilies.forEach(({ task, arrival, bud }, i) => {
      lotusPose.morphTargetInfluences![0] =
        bud + (1 - bud) * MathUtils.smoothstep(phase[task], arrival, arrival + 0.18);
      blooms.setMorphAt(i, lotusPose);
    });
    if (blooms.morphTexture) blooms.morphTexture.needsUpdate = true;
  }
  applyWater();
  return {
    group,
    waterLevels: irrigation.phase as readonly number[],
    setRestoration(completedTasks: readonly string[], immediate: boolean) {
      irrigation.setRestoration(completedTasks, immediate);
      if (immediate) applyWater();
    },
    tick(delta: number, reducedMotion: boolean) {
      if (irrigation.tick(delta, reducedMotion)) applyWater();
    },
    dispose() {
      irrigation.dispose();
      for (const mesh of [water, pads, blooms, sedges]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      pads.dispose();
      blooms.dispose();
      sedges.dispose();
      arcade.traverse((object) => {
        if (object instanceof Mesh) {
          object.geometry.dispose();
          object.material.dispose();
        }
      });
    },
  };
}
