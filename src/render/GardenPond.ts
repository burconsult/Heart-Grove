import { earlyFlowers, gardenWaterAt, lotusSites, pools, poolPoint, waterline } from './LotusPools';
export { gardenWaterAt } from './LotusPools';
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
import { floatingPad, lilyHead, lilyMaterial, poolContacts } from './WaterLilies';
import { marshSedge, openingCorolla } from './SunkenBotany';
import { createSunkenIrrigation, nurseryCells } from './SunkenIrrigation';
import { cascadeFoot, createGardenAqueduct } from './SunkenWaterworks';
import { poolKoi } from './PoolKoi';

const tau = 2 * Math.PI;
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
        vertices.push(x, waterline, z);
        shore.push((1 - r) * pool.depth);
      }
    }
    const center = vertices.length / 3;
    vertices.push(pool.x, waterline, pool.z);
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

export function createGardenPond(
  time: { value: number },
  sky: Texture | null,
  nearPath: (x: number, z: number) => boolean,
) {
  const group = new Group();
  group.name = 'Lotus pools';
  const flow = { value: 0 };
  const { tide } = season(time);
  const contacts = poolContacts(time);
  const water = new Mesh(
    poolSurfaces(),
    new ShaderMaterial({
      uniforms: {
        time,
        healing: { value: 0 },
        tide, irrigated: flow,
        reflection: { value: sky },
        lilyInk: { value: contacts.map },
        density: contacts.density,
        outlet: {
          value: new Vector4(cascadeFoot.x, cascadeFoot.z, Math.cos(cascadeFoot.yaw), Math.sin(cascadeFoot.yaw)),
        },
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
      uniform sampler2D reflection, lilyInk;
      uniform vec4 skyTransform, outlet;
      uniform float density;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
      void main(){
        vec2 p=basin; float t=time*.38;
        float ripple=noise(p*vec2(1.7,6.4)+vec2(0.,t));
        float wave=noise(p*vec2(5.6,18.)+vec2(t*.39,-t*1.6))-.5;
        float depth=smoothstep(0.02,1.05,bank);
        vec3 deep=mix(vec3(.012,.081,.109),vec3(.009,.146,.165),healing);
        vec3 clear=vec3(.122,.299,.212);
        float sediment=noise(p*1.8)*.13+noise(p*.52)*.3;
        vec3 color=mix(clear,deep,depth*(.56+sediment));
        float fine=1.-smoothstep(.055,.18,length(fwidth(p)));
        vec3 eye=normalize(wPosition-cameraPosition);
        vec3 normal=normalize(vec3((ripple-.5)*.056,1.,wave*.078));
        vec3 direction=reflect(eye,normal);
        float surge=tide-(p.x+18.)*.021;
        float clean=smoothstep(.0,.13,surge);
        #ifdef HG_WATER
        color=mix(color,vec3(.014,.197,.23),clean*.69);
        #else
        // Shore shelf sampled along the bent eye ray. Analytic gravel and
        // caustics avoid a second opaque scene render or feedback texture.
        vec3 throughWater=refract(eye,normal,.751);
        float h=.095+.81*depth;
        vec2 bottom=wPosition.xz+throughWater.xz*h/max(.2,-throughWater.y);
        float stone=noise(bottom*13.)*noise(bottom*5.4);
        float caustic=waterFocus(bottom,h,time);
        color+=vec3(.068,.123,.09)*stone*(1.-.5*depth);
        color=mix(color,vec3(.019,.262,.285)+vec3(.088,.178,.147)*stone,clean*.56);
        color+=waterKey*vec3(.12,.216,.184)*caustic*(1.-.39*depth)*(.49+.51*irrigated);
        #ifdef PAINTED_SKY
        vec2 uv=vec2(atan(direction.z,-direction.x)/6.2831853,0.5+asin(clamp(direction.y,-1.,1.))/3.14159);
        uv.x=fract(uv.x);
        // Flatten and jitter the low-angle reflection in broken horizontal brush strokes.
        uv.y=0.5+(uv.y-0.5)*.62+wave*.007;
        vec3 painted=texture2D(reflection,uv*skyTransform.xy+skyTransform.zw,1.8).rgb;
        float fresnel=.094+.49*pow(1.-max(0.,-eye.y),2.6);
        color=mix(color,painted*vec3(.49,.72,.79),fresnel*smoothstep(.0,.5,bank));
        #endif
        float light=smoothstep(.66,.87,ripple+wave*.18)*smoothstep(.48,.74,noise(p*vec2(.9,3.5)+t*.1));
        color+=vec3(.074,.116,.092)*light;
        float skyPath=pow(max(0.,dot(direction,waterSun)),28.);
        float glint=smoothstep(.25,.44,wave)*smoothstep(.51,.73,ripple);
        color+=waterKey*skyPath*glint*fine;
        #endif
        color+=vec3(.19,.56,.51)*(1.+wave)*clean*(1.-smoothstep(.09,.24,surge));
        // High pond finish
        // Reflect the moving curtain in its own local plane. A proxy for
        // translucent water in the masonry mirror would hide the pier.
        mat2 local=mat2(outlet.z,outlet.w,-outlet.w,outlet.z);
        vec2 plunge=local*(p-outlet.xy), ray=local*direction.xz;
        float stretch=-plunge.y/(abs(ray.y)<.001 ? .001 : ray.y);
        float altitude=stretch*direction.y;
        float across=abs(plunge.x+stretch*ray.x+wave*.24+(ripple-.5)*.07);
        float stream=(1.-smoothstep(.12,.37,across/(.73+.27*irrigated)))
          *(1.-smoothstep(2.87,3.34,altitude))*step(0.,stretch)*step(0.,altitude);
        color=mix(color,vec3(.29,.69,.65),stream*(.23+.27*wave+.19*ripple));
        float distanceToFall=length(plunge*vec2(.7,1.));
        float drift=distanceToFall-.063*wave-.084*ripple;
        float foam=1.-smoothstep(.11,.46,drift+.12*sin(15.*plunge.x-time*3.5));
        float eddy=.5+.5*sin(drift*26.-time*6.+wave*1.8+.84*ripple);
        float falling=pow(eddy,4.)*(1.-smoothstep(.23,1.24,distanceToFall));
        color+=vec3(.72,.78,.66)*(.49+.51*irrigated)*
          (foam*(.35+.45*ripple+.39*wave) + fine*falling*(.13+.35*ripple));
        vec4 ink=texture2D(lilyInk,(p+vec2(20.,17.))/vec2(36.,28.));
        float late=ink.g*smoothstep(.034,.142,surge)*step(ink.b,ink.g*density);
        float shadow=max(ink.r,late);
        color*=1.-.63*shadow;
        color*=1.-.79*ink.a;
        float meniscus=(1.-smoothstep(.036,.16,abs(shadow-.28-.17*wave)))*fine;
        color+=vec3(.06,.108,.091)*meniscus*smoothstep(.35,.85,ripple);
        float shoreline=1.-smoothstep(.0,.055,abs(bank-.12-ripple*.05));
        color+=shoreline*noise(p*vec2(4.3,3.8))*vec3(.12,.14,.105);
        gl_FragColor=vec4(color,smoothstep(.0,.29,bank)*.98);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  water.material.userData.finish = 'pond';
  water.userData.reflectionPlane = true;
  waterSteps(water.material, true);
  const arcade = createGardenAqueduct(time, flow);
  const irrigation = createSunkenIrrigation(time, nearPath, gardenWaterAt);
  const fish = poolKoi(time, contacts);
  group.add(water, arcade, irrigation.group, fish);
  const random = gardenRandom(6407),
    dummy = new Object3D(),
    tint = new Color();
  const sites = lotusSites().initial;
  const pondPadCount = sites.length, pondBloomCount = earlyFlowers;
  const pads = new InstancedMesh(
    floatingPad(),
    lilyMaterial(time),
    pondPadCount + nurseryCells.length * 3,
  );
  const blooms = new InstancedMesh(
    openingCorolla(lilyHead),
    lilyMaterial(time),
    pondBloomCount + nurseryCells.length * 2,
  );
  blooms.name = 'Opening water lilies';
  const lotusPose = new Mesh(blooms.geometry, blooms.material);
  const lilies: { task: number; arrival: number; bud: number }[] = [];
  for (let i = 0; i < pondPadCount; i++) {
    const { x, z, size, turn } = sites[i];
    dummy.position.set(x, waterline, z);
    dummy.rotation.set(0, turn, 0);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
    pads.setColorAt(i, tint.set('#ffffff'));
    if (i < pondBloomCount) {
      blooms.setMatrixAt(i, dummy.matrix);
      blooms.setColorAt(i, tint.set(i % 4 === 0 ? '#ffacc5' : '#ffcedb'));
      const task = [0, x < 0 ? 0 : 2, 1, 2][i % pools.length];
      // A few early flowers introduce the species on arrival. Adjacent unopened
      // buds then fan out across the pool once its own feeder is running.
      lilies.push({ task, arrival: 0.47 + (i % 9) * 0.042, bud: i % 4 === 0 || i % 7 === 0 ? 0.8 : 0.035 });
    }
  }
  for (const cell of nurseryCells) {
    for (let i = 0; i < 2; i++) {
      lilies.push({ task: 1, arrival: cell.arrival + .105 + i * .04, bud: 0 });
    }
  }
  // A dry seed bed starts empty. Grow the first leaves only as water from
  // its own feeder reaches the centre. Never upload a zero-scale normal.
  let previousNursery = -1;
  function plantNursery(progress: number) {
    if (progress === previousNursery) return;
    previousNursery = progress;
    pads.count = pondPadCount;
    blooms.count = pondBloomCount;
    for (const [index, cell] of nurseryCells.entries()) {
      const growth = MathUtils.smoothstep(progress, cell.arrival + .062, cell.arrival + .158);
      if (growth <= 0) continue;
      for (let i = 0; i < 3; i++) {
        const angle = i * tau / 3 + index * .92;
        dummy.position.set(cell.x + Math.cos(angle) * cell.rx * .4, .054, cell.z + Math.sin(angle) * cell.rz * .44);
        dummy.rotation.set(0, angle + .38, 0);
        dummy.scale.setScalar(growth * (i ? .68 : .89));
        dummy.updateMatrix();
        pads.setMatrixAt(pads.count, dummy.matrix);
        pads.setColorAt(pads.count++, tint.set('#e5e9c6'));
        if (i === 2) continue;
        dummy.scale.setScalar(growth * (i ? .82 : 1.13));
        dummy.updateMatrix();
        blooms.setMatrixAt(blooms.count, dummy.matrix);
        blooms.setColorAt(blooms.count++, tint.set(i ? '#f5c9da' : '#ffdbd8'));
      }
    }
    for (const layer of [pads, blooms]) {
      layer.instanceMatrix.needsUpdate = true;
      if (layer.instanceColor) layer.instanceColor.needsUpdate = true;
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
  pads.userData.rootRadius = .42;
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
    plantNursery(phase[1]);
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
      fish.visible = tide.value > 0;
      if (irrigation.tick(delta, reducedMotion)) applyWater();
    },
    dispose() {
      contacts.map.dispose();
      irrigation.dispose();
      for (const mesh of [water, pads, blooms, sedges, fish]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      pads.dispose();
      fish.dispose();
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
