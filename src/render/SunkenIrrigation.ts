import { season } from './Season';
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  ShaderMaterial,
  Vector3,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { flagIris, openingCorolla } from './SunkenBotany';
import { gardenRandom } from './ValleySky';

export const waterTasks = ['repair_irrigation', 'plant_lotus_seeds', 'free_pollinators'] as const;

type Point = [number, number];
interface Channel {
  task: number;
  length: number;
  samples: { x: number; z: number; nx: number; nz: number; width: number; arrival: number }[];
}

function channel(task: number, points: Point[], width: number, start: number, end: number): Channel {
  const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)));
  const length = curve.getLength();
  const segments = Math.ceil(length / 0.11);
  const samples = Array.from({ length: segments + 1 }, (_, i) => {
    const u = i / segments;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);
    const bank = width * (1 + Math.sin(u * 15 + start) * 0.07 + Math.cos(u * 7.7) * 0.15);
    return {
      x: point.x,
      z: point.z,
      nx: -tangent.z,
      nz: tangent.x,
      width: bank,
      arrival: start + u * (end - start),
    };
  });
  return { task, length, samples };
}

// The lotus trail visits these three nursery beds, then finishes beside the east pond.
export const nurseryCells = [
  { x: -2.82, z: 5.24, rx: 0.74, rz: 0.52, arrival: 0.35 },
  { x: 2.72, z: 6.73, rx: 0.78, rz: 0.54, arrival: 0.62 },
  { x: 5.28, z: 4.1, rx: 0.84, rz: 0.57, arrival: 0.66 },
];

function inNurseryCell(x: number, z: number) {
  return nurseryCells.some((p) => ((x - p.x) / (p.rx + 0.08)) ** 2 + ((z - p.z) / (p.rz + 0.08)) ** 2 < 1);
}

// Each inlet has a separate supply. The little lateral cuts fill when their junction wets,
// even on a returning visit with all three sites restored.
const channels = [
  channel(
    0,
    [
      [-7.95, 0.74],
      [-6.71, 0.53],
      [-5.44, -0.22],
      [-4.25, -0.57],
      [-3.45, -1.47],
      [-2.81, -2.7],
    ],
    0.34,
    0,
    0.75,
  ),
  channel(
    0,
    [
      [-6.71, 0.53],
      [-6.71, -0.72],
      [-7.4, -1.18],
      [-8.5, -1.97],
    ],
    0.24,
    0.26,
    0.66,
  ),
  channel(
    1,
    [
      [1.23, 3.13],
      [1.86, 3.79],
      [2.8, 4.02],
      [3.65, 4.42],
      [4.81, 4.54],
      [5.58, 5.2],
      [6.24, 5.86],
      [6.58, 6.7],
    ],
    0.33,
    0,
    0.76,
  ),
  channel(
    1,
    [
      [3.65, 4.42],
      [3.77, 5.08],
      [3.2, 5.64],
      [2.92, 6.44],
    ],
    0.22,
    0.36,
    0.72,
  ),
  channel(
    2,
    [
      [5.15, -4.18],
      [5.88, -4.26],
      [7.14, -4.33],
      [8.32, -4.08],
      [8.94, -3.25],
      [8.93, -1.92],
      [8.72, -0.91],
      [9.31, 0.09],
      [9.15, 1.65],
      [9.65, 3.2],
      [10, 4.62],
    ],
    0.31,
    0,
    0.76,
  ),
  channel(
    1,
    [
      [1.16, 3.13],
      [0.56, 3.65],
      [-0.32, 3.83],
      [-1.22, 4.4],
      [-2.1, 4.68],
      [-2.82, 5.24],
    ],
    0.22,
    0,
    0.38,
  ),
  channel(
    2,
    [
      [8.72, -0.91],
      [9.47, -1.31],
      [10.49, -1.12],
      [11.46, -1.75],
    ],
    0.22,
    0.41,
    0.73,
  ),
  // A shallow reed-lined run links the northern spring pool to the centre pond.
  channel(2, [[1.65,-11.3],[1.38,-10.04],[0.61,-9.13],[-.39,-8.72],[-.85,-8.09],[-.52,-7.28],[-.73,-6.34]], 0.37,-1,-0.97),
  channel(0, [[-11.55,2.67],[-10.64,1.94],[-9.65,1.05],[-8.7,.85],[-7.95,.74]], 0.35,-1,-0.96),
];

export function inSunkenChannel(x: number, z: number) {
  return (
    inNurseryCell(x, z) ||
    channels.some((run) =>
      run.samples.some(
        (s) => Math.abs(s.x - x) < s.width + 0.09 && Math.hypot(s.x - x, s.z - z) < s.width + 0.09,
      ),
    )
  );
}

function createChannels(
  clock: { value: number },
  progress: Vector3,
  inPool: (x: number, z: number) => boolean,
) {
  const banks = gardenGeometry();
  const positions: number[] = [],
    coordinates: number[] = [],
    indices: number[] = [];
  const shoreBlend: number[] = [];
  const colors = ['#a59d73', '#998565', '#756d53', '#927e5f', '#a49c72'];
  for (const [index, run] of channels.entries()) {
    let last: number[] = [];
    run.samples.forEach((s, i) => {
      const fraction = i / (run.samples.length - 1);
      const remaining = Math.min(fraction, 1 - fraction) * run.length;
      const submerged = inPool(s.x, s.z) ? 1 - MathUtils.smoothstep(remaining, 0, 1.25) : 0;
      const bankRow = [-1.2, -0.88, 0, 0.88, 1.2].map((side, k) =>
        banks.vertex(
          s.x + s.nx * s.width * side,
          [0.005, 0.04, 0.009, 0.038, 0.006][k] + index * 0.0008 - submerged * 0.07,
          s.z + s.nz * s.width * side,
          colors[k],
        ),
      );
      if (i) {
        for (let k = 0; k < bankRow.length - 1; k++) {
          banks.tri(last[k], last[k + 1], bankRow[k]);
          banks.tri(last[k + 1], bankRow[k + 1], bankRow[k]);
        }
      }
      last = bankRow;
      // Water occupies the shallow depression between raised banks. Independently supplied
      // tributaries sit a fraction higher at a junction so the surfaces never fight.
      for (const side of [-1, 1]) {
        positions.push(
          s.x + s.nx * s.width * side,
          0.043 + index * 0.0014 - submerged * 0.01,
          s.z + s.nz * s.width * side,
        );
        coordinates.push(side, s.arrival, run.task, (i * run.length) / (run.samples.length - 1));
        shoreBlend.push(1 - submerged);
      }
      const a = positions.length / 3 - 2;
      if (i) indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
    });
  }
  // Scoop out three shallow clay cells. The wet front advances from the feeder lip
  // through each bed. Its outer pebble rim projects only a few centimeters above the path.
  const spokes = 36;
  for (const bed of nurseryCells) {
    let previous: number[] = [];
    const waterOffset = positions.length / 3;
    for (const [row, r] of [0, 0.66, 0.88, 1.04, 1.13].entries()) {
      const bankRow: number[] = [];
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2,
          outline = 1 + 0.064 * Math.sin(a * 3 + bed.x) + 0.034 * Math.cos(a * 5);
        const x = bed.x + Math.cos(a) * bed.rx * r * outline,
          z = bed.z + Math.sin(a) * bed.rz * r * outline;
        bankRow.push(
          banks.vertex(
            x,
            [0.012, 0.013, 0.018, 0.059, 0.005][row],
            z,
            ['#726b52', '#918467', '#a39672', '#b8a582', '#a29b78'][row],
          ),
        );
        if (row < 4) {
          positions.push(x, 0.054, z);
          coordinates.push(
            r * 0.95,
            bed.arrival + (0.5 + 0.5 * Math.cos(a) * r) * 0.085,
            1,
            bed.x + Math.cos(a) * r * 0.6 + Math.sin(a) * r * 0.22,
          );
          shoreBlend.push(1);
        }
      }
      for (let i = 0; row && i < spokes; i++) {
        const j = (i + 1) % spokes;
        banks.tri(previous[i], previous[j], bankRow[i]);
        banks.tri(bankRow[i], previous[j], bankRow[j]);
        if (row >= 4) continue;
        const n = waterOffset + row * spokes;
        indices.push(n - spokes + i, n - spokes + j, n + i, n + i, n - spokes + j, n + j);
      }
      previous = bankRow;
    }
  }
  const stone = new Mesh(banks.finish(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  stone.name = 'Dry irrigation cuts';
  stone.receiveShadow = true;
  const surface = new BufferGeometry();
  surface.setAttribute('position', new Float32BufferAttribute(positions, 3));
  surface.setAttribute('channel', new Float32BufferAttribute(coordinates, 4));
  surface.setAttribute('bankOpacity', new Float32BufferAttribute(shoreBlend, 1));
  surface.setIndex(indices);
  const water = new Mesh(
    surface,
    new ShaderMaterial({
      uniforms: { clock, tide:season(clock).tide, travel: { value: progress } },
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 channel; attribute float bankOpacity; varying float fade; varying vec4 vChannel; varying vec2 vGround;
      void main(){fade=bankOpacity;vChannel=channel;vGround=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float fade; varying vec4 vChannel; varying vec2 vGround; uniform vec3 travel; uniform float clock,tide;
      void main(){
        float reached = vChannel.z < .5 ? travel.x : (vChannel.z < 1.5 ? travel.y : travel.z);
        if(reached<=0. && vChannel.y>=0.) discard;
        float bank=abs(vChannel.x), along=vChannel.w;
        float wave=sin(vGround.y*7.+vGround.x*4.9+clock*.93);
        float head=reached-vChannel.y-bank*bank*.013 + wave*.0018;
        if(head < -.007) discard;
        float depth=1.-smoothstep(.45,.96,bank);
        float wet=smoothstep(-.007,.008,head)*(1.-smoothstep(.85,1.,bank));
        float current=sin(along*23. - clock*3.2 + 1.45*sin(vChannel.x*10.+along*2.) + .94*wave);
        float flash=smoothstep(.75,.99,current)*smoothstep(.05,.92,sin(vChannel.x*18.-along*4.8));
        float foam=(1.-smoothstep(.002,.019,abs(head)))*(.30+.70*depth);
        vec3 color=mix(vec3(.32,.38,.235),vec3(.060,.32,.32),depth);
        color+=vec3(.14,.19,.18)*flash + .049*wave + foam*vec3(.44,.54,.43);
        float surge=tide-vChannel.y*.39-.103*vChannel.z;
        float clean=smoothstep(.0,.066,surge)*step(.001,tide);
        color=mix(color,vec3(.035,.56,.66)+flash*.35+wave*.08,clean*.78);
        color+=vec3(.38,1.,1.)*clean*(1.-smoothstep(.055,.21,surge))*(1.+current*.46);
        gl_FragColor=vec4(color,fade*wet*(.67+.31*depth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  water.name = 'Traveling irrigation water';
  water.renderOrder = 2;
  return { stone, water };
}

interface Blossom {
  task: number;
  arrival: number;
}

export function createSunkenIrrigation(
  clock: { value: number },
  nearPath: (x: number, z: number) => boolean,
  inPool: (x: number, z: number) => boolean,
) {
  const group = new Group();
  group.name = 'Sunken irrigation beds';
  const travel = new Vector3();
  const { stone, water } = createChannels(clock, travel, inPool);
  group.add(stone, water);
  const random = gardenRandom(75377);
  const dummy = new Object3D(),
    shade = new Color();
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  // At a junction and a bed, plant denser clumps. Leave open strips between them
  // so the stream, the gardener's feet and the actual walkable paths stay legible.
  const fields = [false, true].map((gold) => {
    const records: Blossom[] = [];
    const irises = new InstancedMesh(
      openingCorolla((folded) => flagIris(gold, folded)),
      material,
      channels.length * 21,
    );
    irises.name = gold ? 'Honey irises on the watercourse' : 'Violet irises on the watercourse';
    const pose = new Mesh(irises.geometry, material);
    for (const [i, run] of channels.entries()) {
      for (const center of [0.14, 0.53, 0.89]) {
        if (gold !== ((i + Math.round(center * 3)) % 2 === 0)) continue;
        for (let j = 0; j < 11; j++) {
          const t = MathUtils.clamp(center + (random() - 0.5) * 0.16, 0, 1);
          const s = run.samples[Math.round(t * (run.samples.length - 1))];
          const side = (j % 4 ? 1 : -1) * (i % 2 ? 1 : -1);
          const distance = s.width + 0.09 + random() ** 1.5 * 0.73;
          const x = s.x + s.nx * side * distance,
            z = s.z + s.nz * side * distance;
          if (
            nearPath(x, z) ||
            inPool(x, z) ||
            Math.hypot(x - 0.99, z - 2.6) < 1.2 ||
            Math.hypot(x + 7.94, z - 0.74) < 1.35 ||
            Math.hypot(x - 7.44, z + 2.73) < 1.48
          )
            continue;
          dummy.position.set(x, 0.017, z);
          dummy.rotation.y = random() * Math.PI * 2;
          dummy.scale.setScalar(0.91 + random() * 0.6);
          dummy.updateMatrix();
          irises.setMatrixAt(records.length, dummy.matrix);
          irises.setColorAt(
            records.length,
            shade.setRGB(1, 0.95 + random() * 0.05, 0.98).multiplyScalar(0.91 + random() * 0.18),
          );
          records.push({ task: run.task, arrival: s.arrival + 0.018 + random() * 0.045 });
        }
      }
    }
    irises.count = records.length;
    irises.computeBoundingSphere();
    irises.receiveShadow = true;
    group.add(irises);
    return { irises, records, pose };
  });
  const target = [0, 0, 0];
  const phase = [0, 0, 0];
  function paint() {
    travel.fromArray(phase);
    // The channel starts to wet only after the sluice boards lift.
    travel.x = Math.max(0, (phase[0]-.05)/.95);
    for (const { irises, records, pose } of fields) {
      records.forEach(({ task, arrival }, i) => {
        pose.morphTargetInfluences![0] = MathUtils.smoothstep(travel.getComponent(task), arrival, arrival + 0.17);
        irises.setMorphAt(i, pose);
      });
      if (irises.morphTexture) irises.morphTexture.needsUpdate = true;
    }
  }
  paint();
  return {
    group,
    phase,
    setRestoration(completed: readonly string[], immediate: boolean) {
      waterTasks.forEach((task, i) => {
        target[i] = Number(completed.includes(task));
      });
      if (immediate) {
        phase.splice(0, 3, ...target);
        paint();
      }
    },
    tick(delta: number, reducedMotion: boolean) {
      let changed = false;
      for (let i = 0; i < target.length; i++) {
        if (target[i] === phase[i]) continue;
        phase[i] =
          reducedMotion || target[i] < phase[i] ? target[i] : Math.min(target[i], phase[i] + delta / 8.6);
        changed = true;
      }
      if (changed) paint();
      return changed;
    },
    dispose() {
      water.geometry.dispose();
      water.material.dispose();
      stone.geometry.dispose();
      stone.material.dispose();
      for (const { irises } of fields) {
        irises.geometry.dispose();
        irises.dispose();
      }
      material.dispose();
    },
  };
}
