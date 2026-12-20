import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  MathUtils,
  PlaneGeometry,
  PointLight,
  Sprite,
  SpriteMaterial,
  DataTexture,
  LinearFilter,
  Vector2,
  Vector3,
} from 'three';
import { createLunaMoth } from '../assets/LunaMoth';
import { GROVE_ARRIVAL } from '../content/layout/worldLayout';
import { gardenGeometry } from './BotanicalGeometry';
import { createGardenMist } from './GardenMist';
import { GardenRestoration } from './GardenRestoration';
import { createLamplightDaisies } from './GroveWildflowers';

export type GroveJourneyPhase = 'arrival' | 'lantern' | 'exploring' | 'homecoming' | 'farewell';

// The wick of the tall lantern sits over the south path. The smaller lamps lead to Juniper.
const trailLamps = [
  { position: GROVE_ARRIVAL.lantern, scale: 1.28, yaw: 0.22 },
  { position: [2.14, 0, 10.8], scale: 0.65, yaw: 3.42 },
  { position: [0.05, 0, 6.67], scale: 0.58, yaw: 2.4 },
  // Leave room inside the garland for the two dancers and the camera.
  { position: [-2.68, 0, 4.98], scale: 0.72, yaw: 0.16 },
];
export const lampFootings = trailLamps.map((lamp) => ({
  kind: 'circle' as const,
  x: lamp.position[0],
  z: lamp.position[2],
  radius: 0.15 * lamp.scale,
}));

/** Lathed lantern ribs and their little petal crown sit on a hand-bent copper shepherd's crook. */
function makeWaylamp() {
  const frame = gardenGeometry(),
    panes = gardenGeometry();
  const wood = '#634d43',
    iron = '#4b5952',
    brass = '#b09860';
  const beam = (a: Vector3, b: Vector3, width: number, end: number, tint: string) => {
    const axis = b.clone().sub(a).normalize();
    const u = axis
        .clone()
        .cross(new Vector3(0, 0, 1))
        .normalize(),
      v = axis.clone().cross(u);
    const ring = (p: Vector3, r: number) =>
      Array.from({ length: 8 }, (_, i) => {
        const q = p
          .clone()
          .addScaledVector(u, Math.cos((i * Math.PI) / 4) * r)
          .addScaledVector(v, Math.sin((i * Math.PI) / 4) * r);
        return frame.vertex(q.x, q.y, q.z, tint);
      });
    const lo = ring(a, width),
      hi = ring(b, end);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      frame.tri(lo[i], lo[j], hi[j]);
      frame.tri(lo[i], hi[j], hi[i]);
    }
  };
  const V = (x: number, y: number, z = 0) => new Vector3(x, y, z);
  beam(V(0, -0.04), V(-0.035, 1.25), 0.088, 0.062, wood);
  beam(V(-0.035, 1.25), V(-0.012, 1.83), 0.064, 0.041, wood);
  beam(V(-0.023, 1.67), V(0.18, 1.945), 0.041, 0.031, iron);
  beam(V(0.18, 1.945), V(0.41, 1.965), 0.034, 0.027, iron);
  beam(V(0.41, 1.965), V(0.51, 1.845), 0.027, 0.024, iron);
  beam(V(0.51, 1.845), V(0.5, 1.748), 0.014, 0.011, brass);
  for (const y of [0.05, 0.22, 1.21, 1.27, 1.69])
    beam(V(-0.015, y), V(-0.016, y + 0.033), y < 0.5 ? 0.095 : 0.067, y < 0.5 ? 0.093 : 0.064, brass);
  const cx = 0.5,
    sides = 8;
  type Ring = [height: number, radius: number, tint: string];
  const turn = (g: ReturnType<typeof gardenGeometry>, profile: Ring[]) => {
    const rings = profile.map(([y, r, tint]) =>
      Array.from({ length: sides }, (_, i) =>
        g.vertex(cx + r * Math.cos((i * Math.PI) / 4), y, r * Math.sin((i * Math.PI) / 4), tint),
      ),
    );
    for (let k = 1; k < rings.length; k++)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        g.tri(rings[k - 1][i], rings[k][j], rings[k - 1][j]);
        g.tri(rings[k - 1][i], rings[k][i], rings[k][j]);
      }
  };
  turn(frame, [
    [1.14, 0.018, brass],
    [1.22, 0.1, iron],
    [1.252, 0.109, brass],
  ]);
  turn(panes, [
    [1.25, 0.092, '#d5b26a'],
    [1.37, 0.154, '#fff5b4'],
    [1.51, 0.144, '#ffea91'],
    [1.59, 0.078, '#e8aa62'],
  ]);
  turn(frame, [
    [1.586, 0.111, iron],
    [1.606, 0.132, brass],
    [1.652, 0.104, iron],
    [1.69, 0.042, brass],
    [1.748, 0.014, brass],
  ]);
  const at = (a: number, y: number, r: number) => V(cx + Math.cos(a) * r, y, Math.sin(a) * r);
  for (let i = 0; i < sides; i++) {
    const a = (i * Math.PI) / 4;
    const leaf = [
      at(a, 1.24, 0.097),
      at(a + 0.08, 1.371, 0.157),
      at(a + 0.055, 1.509, 0.15),
      at(a, 1.603, 0.106),
    ];
    for (let j = 1; j < leaf.length; j++) beam(leaf[j - 1], leaf[j], 0.009, 0.009, brass);
    beam(at(a, 1.513, 0.147), at(a + Math.PI / 8, 1.437, 0.147), 0.005, 0.0045, iron);
    beam(at(a + Math.PI / 4, 1.513, 0.147), at(a + Math.PI / 8, 1.437, 0.147), 0.005, 0.0045, iron);
  }
  return { frame: frame.finish(), panes: panes.finish() };
}

function glowTexture() {
  // Keep the colour white right to the transparent edge. A canvas gradient
  // can leave coloured speckles where WebKit unpremultiplies the faint halo.
  const side = 64;
  const rgba = new Uint8Array(side * side * 4).fill(255);
  for (let i = 0; i < side * side; i++) {
    const x = (i % side + .5) * 2 / side - 1;
    const y = (Math.floor(i / side) + .5) * 2 / side - 1;
    rgba[i * 4 + 3] = Math.round(255 * Math.max(0, 1 - Math.hypot(x, y)) ** 3.16);
  }
  const map = new DataTexture(rgba, side, side);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

// The orbit can pass between the first lamp's crook and its wick. A
// camera-facing halo at that distance used to wash out the entire view.
// For a perspective camera, reciprocal fragment W is depth in metres.
function clearLampLens(material: MeshStandardMaterial | MeshBasicMaterial | SpriteMaterial) {
  material.transparent = true;
  material.forceSinglePass = true;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float lensCover = smoothstep(.3, 1.25, 1. / gl_FragCoord.w);
      if (lensCover < .002) discard;
      diffuseColor.a *= lensCover;
      #include <opaque_fragment>
    `);
  };
}

export function createGroveJourney(clock: { value: number }) {
  const group = new Group();
  group.name = 'Juniper’s lantern path';
  const shape = makeWaylamp();
  const patina = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.14,
    side: DoubleSide,
  });
  clearLampLens(patina);
  const glow = glowTexture(),
    floor = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const warm = new Color('#ffcb79'),
    cool = new Color('#8cefff');
  const lightTime = { value: 15 };
  group.add(createLamplightDaisies(trailLamps, lightTime));
  const lamps = trailLamps.map(({ position, scale, yaw }, i) => {
    const root = new Group();
    root.name = i === 0 ? 'The first lantern' : 'Lantern on the path to Juniper';
    root.position.set(position[0], position[1], position[2]);
    root.rotation.y = yaw;
    root.scale.setScalar(scale);
    const holder = new Mesh(shape.frame, patina);
    holder.castShadow = holder.receiveShadow = true;
    const glass = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    const bulb = new Mesh(shape.panes, glass);
    const halo = new Sprite(
      new SpriteMaterial({
        map: glow,
        color: '#ffc977',
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    clearLampLens(glass);
    clearLampLens(halo.material);
    halo.position.set(0.5, 1.42, 0);
    halo.scale.set(2.12, 2.35, 1);
    const pool = new Mesh(
      floor,
      new MeshBasicMaterial({
        map: glow,
        color: '#ffd590',
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    pool.position.set(0.68, 0.02, 0);
    pool.scale.set(3.4, 1, 3.1);
    pool.renderOrder = 1;
    root.add(holder, bulb, halo, pool);
    group.add(root);
    return { root, glass, halo, pool };
  });
  const wickLight = new PointLight('#ffcc86', 0, 5.6, 2);
  wickLight.position.set(0.5, 1.43, 0);
  lamps[0].root.add(wickLight);
  const moth = createLunaMoth();
  moth.group.name = 'The wick moth';
  moth.group.scale.setScalar(1.04);
  moth.group.traverse(node => {
    if (node instanceof Mesh && node.material instanceof MeshStandardMaterial) {
      node.material.emissiveIntensity = 0.42;
    }
  });
  const mothGlow = new Sprite(new SpriteMaterial({
    map: glow, color: '#a3ffdc', opacity: 0.55, transparent: true, blending: AdditiveBlending, depthWrite: false,
  }));
  clearLampLens(mothGlow.material);
  mothGlow.scale.setScalar(1.78);
  mothGlow.position.z = .12;
  moth.group.add(mothGlow);
  group.add(moth.group);
  const flight = new CatmullRomCurve3([
    new Vector3(0.53, 1.76, 16.27),
    new Vector3(0.61, 1.68, 13.7),
    new Vector3(1.59, 1.24, 11.02),
    new Vector3(0.33, 1.39, 8.7),
    new Vector3(-0.18, 1.07, 6.42),
    new Vector3(-2.75, 1.56, 4.35),
    new Vector3(-4.70, 1.48, 2.08),
  ]);
  const pathMarks = flight.getSpacedPoints(24);
  let flightFraction = 0;
  const direction = new Vector3();
  const fogSites = [
    { id: 'wick', x: -0.8, z: 18.3 },
    { id: 'bend', x: 2.5, z: 11.4 },
    { id: 'tree', x: -4, z: 4.4 },
  ];
  const growth = new GardenRestoration();
  growth.configure(fogSites);
  const mist = createGardenMist('hub', growth, clock);
  mist.place(fogSites);
  group.add(mist.mesh);
  const warmOrigin = new Vector2(GROVE_ARRIVAL.lantern[0], GROVE_ARRIVAL.lantern[2]);
  const fogKeys = fogSites.map((s) => s.id);
  let phase: GroveJourneyPhase | undefined,
    sinceLighting = 0;
  function lights() {
    lightTime.value = phase === 'arrival' ? 0 : sinceLighting;
    lamps.forEach(({ glass, halo, pool }, i) => {
      const embers = i === 0 ? 0.72 : 0.009;
      const lit = phase === 'arrival' ? 0 : MathUtils.smoothstep(sinceLighting - i * 0.66, 0, 0.68);
      glass.color
        .copy(cool)
        .multiplyScalar(embers + 0.14)
        .lerp(warm, lit).multiplyScalar(1 + lit * 0.45);
      const light = embers * (1 - lit) + lit;
      halo.material.color.set(lit > 0.15 ? '#ffc977' : '#b5f4ed');
      halo.material.opacity = light * (i === 0 ? 1.13 : 0.86);
      pool.material.opacity = light * 0.53;
      pool.material.color.copy(halo.material.color);
      halo.visible = pool.visible = light > 0.02;
      if (i === 0) {
        wickLight.color.copy(halo.material.color);
        wickLight.intensity = phase === 'arrival' ? 2.7 : phase === 'lantern' ? 2.7 + 3.5 * lit : 1.4;
      }
    });
  }
  return {
    group,
    setPhase(next: GroveJourneyPhase, immediate: boolean) {
      if (phase === next) return;
      sinceLighting = next === 'lantern' && phase === 'arrival' && !immediate ? 0 : 15;
      if (next === 'arrival') flightFraction = 0;
      phase = next;
      moth.group.visible = next === 'arrival' || next === 'lantern';
      growth.sync(next === 'arrival' ? [] : fogKeys, next !== 'lantern' || immediate, warmOrigin);
      mist.mesh.visible = next === 'arrival' || next === 'lantern';
      lights();
    },
    setDetail(low: boolean) {
      mist.setDetail(low);
    },
    tick(delta: number, reduced: boolean, gardener?: Vector3) {
      if (phase === 'lantern' && sinceLighting < 5) {
        sinceLighting = reduced ? 5 : Math.min(5, sinceLighting + delta);
        lights();
      }
      if (moth.group.visible) {
        const t = clock.value;
        if (phase === 'lantern') {
          // Wait one small pool of light ahead, including when the player stops to look or doubles back.
          let target = 1;
          if (gardener && !reduced) {
            let nearest = 0, distanceSquared = Infinity;
            for (let i = 0; i < pathMarks.length; i++) {
              const mark = pathMarks[i];
              const distance = (gardener.x - mark.x) ** 2 + (gardener.z - mark.z) ** 2;
              if (distance < distanceSquared) { nearest = i; distanceSquared = distance; }
            }
            target = distanceSquared < 36 ? Math.min(1, nearest / (pathMarks.length - 1) + 0.21) : flightFraction;
          }
          if (reduced) flightFraction = 1;
          else if (sinceLighting > 0.55) flightFraction = MathUtils.damp(flightFraction, target, 1.9, delta);
        }
        flight.getPointAt(flightFraction, moth.group.position);
        moth.group.scale.setScalar(1.04 - .42 * MathUtils.smoothstep(flightFraction, .78, 1));
        moth.group.position.x += 0.21 * Math.sin(t * 1.7);
        moth.group.position.y += 0.11 * Math.cos(t * 2.1);
        moth.group.position.z += 0.13 * Math.sin(t * 1.31);
        flight.getTangentAt(flightFraction, direction);
        moth.group.rotation.set(
          -0.36,
          Math.atan2(direction.x, direction.z) + 0.3 * Math.sin(t * 1.7),
          0.15 * Math.sin(t * 1.36),
        );
        moth.update(t, 0.9, reduced);
      }
      if (mist.mesh.visible) {
        growth.tick(delta, reduced);
        if (phase !== 'arrival' && growth.fronts.every((f) => f.z >= 19)) mist.mesh.visible = false;
      }
    },
    dispose() {
      mist.dispose();
      mothGlow.material.dispose();
      for (const lamp of lamps) lamp.halo.material.dispose();
      glow.dispose(); // Other mesh geometries/materials are released by the scene's shared-ownership pass.
    },
  };
}
