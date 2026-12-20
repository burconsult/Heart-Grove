import {
  BoxGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import {
  FLOWER_RECIPE,
  ROCK_CLUSTER_RECIPE,
  SHRUB_RECIPE,
} from '../../assets/SceneryRecipes';
import type { TraversalCollider } from '../../player/TraversalCollisionSystem';
import { applyShadowPolicy } from '../../assets/PrefabFactory';

type WindAxis = 'x' | 'z';

interface WindReactiveSettings {
  axis: WindAxis;
  amplitude: number;
  speed: number;
  lift: number;
  twist: number;
  phase: number;
  baseRotationX: number;
  baseRotationY: number;
  baseRotationZ: number;
  basePositionY: number;
}

export interface WindReactiveOptions {
  axis?: WindAxis;
  amplitude?: number;
  speed?: number;
  lift?: number;
  twist?: number;
  phase?: number;
}

export function markWindReactive(
  object: Object3D,
  options: WindReactiveOptions = {},
): void {
  object.userData.windReactive = {
    axis: options.axis ?? 'z',
    amplitude: options.amplitude ?? 0.04,
    speed: options.speed ?? 1.2,
    lift: options.lift ?? 0.02,
    twist: options.twist ?? 0.02,
    phase: options.phase ?? Math.random() * Math.PI * 2,
    baseRotationX: object.rotation.x,
    baseRotationY: object.rotation.y,
    baseRotationZ: object.rotation.z,
    basePositionY: object.position.y,
  } satisfies WindReactiveSettings;
}

export function animateWindReactiveObject(
  root: Object3D,
  elapsed: number,
  intensity = 1,
): void {
  root.traverse((child) => {
    const settings = child.userData.windReactive as WindReactiveSettings | undefined;
    if (!settings) {
      return;
    }

    const wave = Math.sin(elapsed * settings.speed + settings.phase);
    const gust = Math.cos(elapsed * (settings.speed * 0.56) + settings.phase * 0.7);
    child.position.y =
      settings.basePositionY + Math.max(0, wave) * settings.lift * intensity;
    child.rotation.y =
      settings.baseRotationY + gust * settings.twist * intensity;

    if (settings.axis === 'x') {
      child.rotation.x =
        settings.baseRotationX + wave * settings.amplitude * intensity;
      child.rotation.z = settings.baseRotationZ;
      return;
    }

    child.rotation.z =
      settings.baseRotationZ + wave * settings.amplitude * intensity;
    child.rotation.x = settings.baseRotationX;
  });
}

export function createTaskAnchor(
  position: [number, number, number],
  color: string,
): Group {
  const anchor = new Group();
  anchor.position.set(position[0], position[1], position[2]);
  const trimMaterial = new MeshStandardMaterial({
    color,
    emissive: new Color(color),
    emissiveIntensity: 0.26,
    roughness: 0.28,
  });
  const stoneMaterial = new MeshStandardMaterial({
    color: '#6a6058',
    roughness: 0.92,
  });

  const dais = new Mesh(
    new CylinderGeometry(0.36, 0.46, 0.018, 20),
    stoneMaterial,
  );
  dais.position.y = 0.006;

  const ring = new Mesh(
    new TorusGeometry(0.47, 0.016, 8, 24),
    trimMaterial,
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;

  const innerRing = new Mesh(
    new TorusGeometry(0.26, 0.01, 6, 18),
    trimMaterial.clone(),
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.024;

  const core = new Mesh(
    new SphereGeometry(0.08, 10, 10),
    new MeshStandardMaterial({
      color,
      emissive: new Color(color),
      emissiveIntensity: 0.58,
      roughness: 0.22,
    }),
  );
  core.position.y = 0.052;
  core.scale.y = 0.36;

  for (const [x, z, rotation] of [
    [-0.25, 0.07, -0.52],
    [0.25, 0.07, 0.52],
    [-0.14, -0.22, -2.4],
    [0.13, -0.21, 2.4],
  ]) {
    const petal = new Mesh(
      new SphereGeometry(0.055, 8, 8),
      trimMaterial.clone(),
    );
    petal.scale.set(1.3, 0.1, 0.7);
    petal.position.set(x, 0.018, z);
    petal.rotation.y = rotation;
    anchor.add(petal);
  }

  anchor.add(dais, ring, innerRing, core);
  applyShadowPolicy(anchor);
  return anchor;
}

export function createFlower(color: string, glow: string, scale = 1): Group {
  const flower = new Group();

  const stem = new Mesh(
    new CylinderGeometry(0.05, 0.06, FLOWER_RECIPE.stemHeight * scale, 8),
    new MeshStandardMaterial({
      color: '#87b56a',
      roughness: 0.78,
    }),
  );
  stem.name = 'flower-stem';
  stem.position.y = 0.38 * scale;
  markWindReactive(stem, {
    amplitude: 0.05 * scale,
    speed: 1.8,
    lift: 0.012 * scale,
    twist: 0.01,
  });

  const bloom = new Mesh(
    new SphereGeometry(FLOWER_RECIPE.bloomScale * scale, 10, 10),
    new MeshStandardMaterial({
      color,
      emissive: new Color(glow),
      emissiveIntensity: 0.45,
      roughness: 0.32,
    }),
  );
  bloom.name = 'flower-bloom';
  bloom.scale.y = 0.7;
  bloom.position.y = 0.74 * scale;
  markWindReactive(bloom, {
    amplitude: 0.04 * scale,
    speed: 1.8,
    lift: 0.016 * scale,
    twist: 0.016,
  });

  const petalMaterial = new MeshStandardMaterial({
    color: '#fff7d8',
    emissive: new Color(glow),
    emissiveIntensity: 0.2,
    roughness: 0.22,
  });

  flower.add(stem, bloom);
  FLOWER_RECIPE.petalOffsets.forEach(([x, y, z], index) => {
    const petal = new Mesh(new SphereGeometry(0.08 * scale, 8, 8), petalMaterial.clone());
    petal.scale.set(1.4, 0.42, 0.7);
    petal.position.set(x * scale, y * scale, z * scale);
    if (index === 1) {
      petal.rotation.y = 1.2;
    }
    markWindReactive(petal, {
      amplitude: (0.055 + (index === 0 ? 0.005 : 0)) * scale,
      speed: 2 + index * 0.05,
      lift: 0.01 * scale,
      twist: 0.018,
    });
    flower.add(petal);
  });
  applyShadowPolicy(flower);
  return flower;
}

export function createShrubCluster(color: string, bloomColor: string, scale = 1): Group {
  const group = new Group();
  const baseMaterial = new MeshStandardMaterial({
    color,
    roughness: 0.78,
  });
  const bloomMaterial = new MeshStandardMaterial({
    color: '#fff3da',
    emissive: new Color(bloomColor),
    emissiveIntensity: 0.24,
    roughness: 0.34,
  });

  for (const [x, y, z, size] of SHRUB_RECIPE.puffs) {
    const puff = new Mesh(
      new SphereGeometry(size * scale, 10, 10),
      baseMaterial,
    );
    puff.name = 'shrub-puff';
    puff.position.set(x * scale, y * scale + size * scale * 0.5, z * scale);
    puff.scale.y = 0.7;
    markWindReactive(puff, {
      amplitude: 0.035 * scale,
      speed: 1.25,
      lift: 0.01 * scale,
      twist: 0.012,
    });
    group.add(puff);
  }

  for (const [x, y, z] of SHRUB_RECIPE.blossoms) {
    const bloom = new Mesh(new SphereGeometry(0.08 * scale, 8, 8), bloomMaterial);
    bloom.name = 'shrub-bloom';
    bloom.position.set(x * scale, y * scale, z * scale);
    bloom.scale.set(1.2, 0.55, 1);
    markWindReactive(bloom, {
      amplitude: 0.05 * scale,
      speed: 1.6,
      lift: 0.012 * scale,
      twist: 0.014,
    });
    group.add(bloom);
  }

  applyShadowPolicy(group);
  return group;
}

export function createRockCluster(color: string, mossColor: string, scale = 1): Group {
  const group = new Group();
  const stoneMaterial = new MeshStandardMaterial({
    color,
    roughness: 0.94,
  });
  const mossMaterial = new MeshStandardMaterial({
    color: mossColor,
    roughness: 0.84,
  });

  for (const [x, y, z, size] of ROCK_CLUSTER_RECIPE.stones) {
    const rock = new Mesh(
      new SphereGeometry(size * scale, 8, 8),
      stoneMaterial,
    );
    rock.position.set(x * scale, y * scale + size * scale * 0.52, z * scale);
    rock.scale.set(1.2, 0.88, 1.04);
    group.add(rock);
  }

  const moss = new Mesh(
    new SphereGeometry(0.14 * scale, 8, 8),
    mossMaterial,
  );
  moss.position.set(
    ROCK_CLUSTER_RECIPE.mossOffset[0] * scale,
    ROCK_CLUSTER_RECIPE.mossOffset[1] * scale,
    ROCK_CLUSTER_RECIPE.mossOffset[2] * scale,
  );
  moss.scale.set(1.6, 0.34, 1.2);
  group.add(moss);

  applyShadowPolicy(group);
  return group;
}

export function createCharredStump(scale = 1): Group {
  const stump = new Group();
  const woodMaterial = new MeshStandardMaterial({
    color: '#473734',
    roughness: 0.92,
  });
  const emberMaterial = new MeshStandardMaterial({
    color: '#ffae73',
    emissive: new Color('#ff9868'),
    emissiveIntensity: 0.24,
    roughness: 0.34,
  });

  const trunk = new Mesh(
    new CylinderGeometry(0.2 * scale, 0.28 * scale, 0.62 * scale, 10),
    woodMaterial,
  );
  trunk.position.y = 0.3 * scale;
  stump.add(trunk);

  const ember = new Mesh(
    new SphereGeometry(0.08 * scale, 8, 8),
    emberMaterial,
  );
  ember.position.set(0, 0.62 * scale, 0.04 * scale);
  ember.scale.set(1.2, 0.6, 1.2);
  stump.add(ember);

  applyShadowPolicy(stump);
  return stump;
}

export function createTerrainRise(
  scale: [number, number, number],
  color: string,
  flat = false,
): Mesh {
  const material = new MeshStandardMaterial({
    color,
    roughness: 0.96,
  });
  const rise = flat
    ? new Mesh(new CircleGeometry(1, 24), material)
    : new Mesh(new SphereGeometry(1, 18, 18), material);

  if (flat) {
    rise.rotation.x = -Math.PI / 2;
    rise.scale.set(scale[0], scale[2], 1);
    rise.position.y += 0.004;
    rise.receiveShadow = true;
  } else {
    rise.scale.set(scale[0], scale[1], scale[2]);
    rise.position.y += scale[1] * 0.35;
  }
  applyShadowPolicy(rise);
  return rise;
}

export function createHeroChimeShrine(accentColor: string): {
  structure: Group;
  bells: Mesh[];
  bellMaterials: MeshStandardMaterial[];
  trimMaterials: MeshStandardMaterial[];
  emberMaterials: MeshStandardMaterial[];
  streamers: Mesh[];
  embers: Mesh[];
} {
  const structure = new Group();
  const postMaterial = new MeshStandardMaterial({
    color: '#6b5043',
    roughness: 0.84,
  });
  const trimMaterial = new MeshStandardMaterial({
    color: '#fff1d4',
    emissive: new Color(accentColor),
    emissiveIntensity: 0.2,
    roughness: 0.28,
  });
  const bellMaterial = new MeshStandardMaterial({
    color: '#d7b37c',
    emissive: new Color(accentColor),
    emissiveIntensity: 0.26,
    roughness: 0.24,
    metalness: 0.22,
  });
  const stoneMaterial = new MeshStandardMaterial({
    color: '#6a5a52',
    roughness: 0.92,
  });

  const bellMaterials = [bellMaterial];
  const trimMaterials = [trimMaterial];
  const emberMaterials: MeshStandardMaterial[] = [];
  const bells: Mesh[] = [];
  const streamers: Mesh[] = [];
  const embers: Mesh[] = [];

  const beam = new Mesh(
    new BoxGeometry(2.2, 0.16, 0.18),
    postMaterial,
  );
  beam.position.set(0, 1.72, 0);
  structure.add(beam);

  for (const x of [-0.92, 0.92]) {
    const post = new Mesh(
      new CylinderGeometry(0.12, 0.16, 1.64, 10),
      postMaterial,
    );
    post.position.set(x, 0.86, 0);
    structure.add(post);
  }

  for (const x of [-0.68, 0, 0.68]) {
    const cord = new Mesh(
      new CylinderGeometry(0.014, 0.014, 0.44, 6),
      trimMaterial,
    );
    cord.position.set(x, 1.42, 0);
    structure.add(cord);

    const bell = new Mesh(
      new ConeGeometry(0.18, 0.28, 10, 1, true),
      bellMaterial,
    );
    bell.position.set(x, 1.1, 0);
    bells.push(bell);
    structure.add(bell);
  }

  for (const [x, z, rotation] of [
    [-0.86, 0.12, -0.4],
    [0.86, -0.08, 0.36],
  ]) {
    const streamer = new Mesh(
      new BoxGeometry(0.08, 0.74, 0.02),
      trimMaterial.clone(),
    );
    streamer.position.set(x, 1.44, z);
    streamer.rotation.z = rotation;
    streamers.push(streamer);
    trimMaterials.push(streamer.material as MeshStandardMaterial);
    structure.add(streamer);
  }

  const emberBowl = new Mesh(
    new CylinderGeometry(0.2, 0.26, 0.14, 14),
    stoneMaterial,
  );
  emberBowl.position.set(0, 0.42, 0);
  structure.add(emberBowl);

  const makeEmberMaterial = (): MeshStandardMaterial =>
    new MeshStandardMaterial({
      color: '#ffd0a0',
      emissive: new Color(accentColor),
      emissiveIntensity: 0.8,
      roughness: 0.16,
    });

  for (let index = 0; index < 4; index += 1) {
    const material = makeEmberMaterial();
    const ember = new Mesh(new SphereGeometry(0.05, 10, 10), material);
    ember.position.set(
      Math.cos(index * 1.57) * 0.12,
      0.5 + index * 0.03,
      Math.sin(index * 1.57) * 0.1,
    );
    ember.userData.baseY = ember.position.y;
    embers.push(ember);
    emberMaterials.push(material);
    structure.add(ember);
  }

  applyShadowPolicy(structure);
  return {
    structure,
    bells,
    bellMaterials,
    trimMaterials,
    emberMaterials,
    streamers,
    embers,
  };
}

export function setVisibleFraction(groups: Group[], count: number): void {
  groups.forEach((group, index) => {
    group.visible = index < count;
  });
}

export function pushCircleCollider(
  colliders: TraversalCollider[],
  x: number,
  z: number,
  radius: number,
): void {
  colliders.push({
    kind: 'circle',
    x,
    z,
    radius,
  });
}

export function pushBoxCollider(
  colliders: TraversalCollider[],
  x: number,
  z: number,
  halfX: number,
  halfZ: number,
  rotation?: number,
): void {
  colliders.push({
    kind: 'box',
    x,
    z,
    halfX,
    halfZ,
    rotation,
  });
}
