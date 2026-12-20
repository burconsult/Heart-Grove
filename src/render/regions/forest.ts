import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Scene,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { FOREST_TREE_RECIPES } from '../../assets/SceneryRecipes';
import { applyShadowPolicy } from '../../assets/PrefabFactory';
import {
  FOREST_ZONES,
  type ForestTreeVariant,
  type ForestZoneDefinition,
} from '../../content/layout/forestLayout';
import type { TraversalCollider } from '../../player/TraversalCollisionSystem';
import {
  animateWindReactiveObject,
  createFlower,
  createShrubCluster,
  markWindReactive,
} from './regionPrimitives';

export interface ForestRig {
  groups: Group[];
  tick(elapsed: number): void;
}

export function plantForestZones(
  scene: Scene,
  colliders: TraversalCollider[],
): ForestRig {
  const planted: Group[] = [];

  for (const zone of FOREST_ZONES) {
    const random = mulberry32(hashString(zone.id));
    for (let index = 0; index < zone.count; index += 1) {
      const tree = createForestTree(
        zone.variants[index % zone.variants.length],
        zone,
        lerp(zone.scale[0], zone.scale[1], random()),
      );
      const angle = random() * Math.PI * 2;
      const distance = lerp(zone.innerRadius, zone.outerRadius, Math.sqrt(random()));
      const x = zone.center[0] + Math.cos(angle) * distance;
      const z = zone.center[2] + Math.sin(angle) * distance;

      tree.position.set(x, 0, z);
      tree.rotation.y = random() * Math.PI * 2;
      scene.add(tree);
      planted.push(tree);

      if (zone.colliderEvery && index % zone.colliderEvery === 0) {
        colliders.push({
          kind: 'circle',
          x,
          z,
          radius: 0.55 + tree.userData.treeScale * 0.42,
        });
      }
    }
  }

  return {
    groups: planted,
    tick(elapsed) {
      planted.forEach((tree, index) => {
        const scale = (tree.userData.treeScale as number | undefined) ?? 1;
        const phase = (tree.userData.windPhase as number | undefined) ?? 0;
        tree.rotation.z = Math.sin(elapsed * 0.55 + phase + index * 0.08) * 0.014 * scale;
        animateWindReactiveObject(tree, elapsed, 0.9 + scale * 0.08);
      });
    },
  };
}

function createForestTree(
  variant: ForestTreeVariant,
  zone: ForestZoneDefinition,
  scale: number,
): Group {
  const recipe = FOREST_TREE_RECIPES[variant];
  const tree = new Group();
  tree.name = recipe.id;
  tree.userData.treeScale = scale;
  tree.userData.windPhase = Math.random() * Math.PI * 2;

  const trunkMaterial = new MeshStandardMaterial({
    color: zone.trunkColor,
    roughness: 0.9,
  });
  const canopyMaterial = new MeshStandardMaterial({
    color: zone.canopyColor,
    roughness: 0.76,
  });
  const accentMaterial = new MeshStandardMaterial({
    color: zone.accentColor,
    emissive: new Color(zone.accentColor),
    emissiveIntensity: 0.16,
    roughness: 0.3,
  });
  const blossomMaterial = new MeshStandardMaterial({
    color: zone.blossomColor ?? '#fff5de',
    emissive: new Color(zone.accentColor),
    emissiveIntensity: 0.12,
    roughness: 0.24,
  });

  const trunk = new Mesh(
    new CylinderGeometry(0.16 * scale, 0.24 * scale, recipe.trunkHeight * scale, 8),
    trunkMaterial,
  );
  trunk.position.y = 0.9 * scale;
  tree.add(trunk);

  const roots = new Mesh(
    new TorusGeometry(recipe.rootsRadius * scale, 0.05 * scale, 6, 14),
    trunkMaterial.clone(),
  );
  roots.rotation.x = Math.PI / 2;
  roots.position.y = 0.1 * scale;
  tree.add(roots);

  switch (variant) {
    case 'puff':
      addPuffCanopy(tree, canopyMaterial, accentMaterial, scale);
      break;
    case 'blossom':
      addBlossomCanopy(tree, canopyMaterial, blossomMaterial, scale);
      break;
    case 'fir':
      addFirCanopy(tree, canopyMaterial, accentMaterial, scale);
      break;
    case 'willow':
      addWillowCanopy(tree, canopyMaterial, accentMaterial, scale);
      break;
    case 'lantern':
      addLanternCanopy(tree, canopyMaterial, accentMaterial, scale);
      break;
    case 'spire':
      addSpireCanopy(tree, canopyMaterial, accentMaterial, scale);
      break;
  }

  if (scale > 1.08) {
    const shrub = createShrubCluster(zone.canopyColor, zone.accentColor, 0.42 * scale);
    shrub.position.set(-0.28 * scale, 0, 0.34 * scale);
    tree.add(shrub);
  } else if (scale > 0.96) {
    const flower = createFlower(
      zone.blossomColor ?? '#fff5de',
      zone.accentColor,
      0.34 * scale,
    );
    flower.position.set(0.22 * scale, 0, -0.24 * scale);
    tree.add(flower);
  }

  applyShadowPolicy(tree);
  return tree;
}

function addPuffCanopy(
  tree: Group,
  canopyMaterial: MeshStandardMaterial,
  accentMaterial: MeshStandardMaterial,
  scale: number,
): void {
  for (const [x, y, z, size] of [
    [-0.38, 1.72, -0.08, 0.42],
    [0.32, 1.88, 0.06, 0.48],
    [0.06, 2.1, -0.16, 0.56],
    [-0.06, 1.9, 0.3, 0.38],
  ]) {
    const puff = new Mesh(new SphereGeometry(size * scale, 8, 8), canopyMaterial.clone());
    puff.position.set(x * scale, y * scale, z * scale);
    puff.scale.y = 0.84;
    markWindReactive(puff, {
      amplitude: 0.035 * scale * (1 + size * 0.6),
      speed: 0.7 + size * 0.55,
      lift: 0.012 * scale,
      twist: 0.012,
    });
    tree.add(puff);
  }

  const halo = new Mesh(
    new TorusGeometry(0.22 * scale, 0.025 * scale, 6, 16),
    accentMaterial,
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, 2.24 * scale, 0);
  markWindReactive(halo, {
    axis: 'x',
    amplitude: 0.02 * scale,
    speed: 0.8,
    lift: 0.008 * scale,
    twist: 0.01,
  });
  tree.add(halo);
}

function addBlossomCanopy(
  tree: Group,
  canopyMaterial: MeshStandardMaterial,
  blossomMaterial: MeshStandardMaterial,
  scale: number,
): void {
  addPuffCanopy(tree, canopyMaterial, blossomMaterial, scale);

  for (const [x, y, z] of [
    [-0.22, 2.1, 0.18],
    [0.3, 2.18, -0.14],
    [0.04, 2.28, 0.08],
    [-0.34, 1.88, -0.08],
  ]) {
    const blossom = new Mesh(new SphereGeometry(0.08 * scale, 8, 8), blossomMaterial.clone());
    blossom.position.set(x * scale, y * scale, z * scale);
    blossom.scale.set(1.5, 0.4, 1);
    markWindReactive(blossom, {
      amplitude: 0.05 * scale,
      speed: 1.3,
      lift: 0.018 * scale,
      twist: 0.018,
    });
    tree.add(blossom);
  }
}

function addFirCanopy(
  tree: Group,
  canopyMaterial: MeshStandardMaterial,
  accentMaterial: MeshStandardMaterial,
  scale: number,
): void {
  for (const [radius, height, y] of [
    [0.76, 0.82, 1.32],
    [0.6, 0.7, 1.82],
    [0.44, 0.58, 2.24],
  ]) {
    const cone = new Mesh(
      new ConeGeometry(radius * scale, height * scale, 6),
      canopyMaterial.clone(),
    );
    cone.position.y = y * scale;
    markWindReactive(cone, {
      amplitude: 0.018 * scale,
      speed: 0.72,
      lift: 0.008 * scale,
      twist: 0.008,
    });
    tree.add(cone);
  }

  const seed = new Mesh(
    new SphereGeometry(0.08 * scale, 8, 8),
    accentMaterial,
  );
  seed.position.y = 2.64 * scale;
  markWindReactive(seed, {
    amplitude: 0.03 * scale,
    speed: 1.1,
    lift: 0.014 * scale,
    twist: 0.014,
  });
  tree.add(seed);
}

function addWillowCanopy(
  tree: Group,
  canopyMaterial: MeshStandardMaterial,
  accentMaterial: MeshStandardMaterial,
  scale: number,
): void {
  const crown = new Mesh(new SphereGeometry(0.62 * scale, 10, 10), canopyMaterial);
  crown.position.y = 2.02 * scale;
  crown.scale.set(1.14, 0.86, 1.02);
  markWindReactive(crown, {
    amplitude: 0.03 * scale,
    speed: 0.68,
    lift: 0.01 * scale,
    twist: 0.01,
  });
  tree.add(crown);

  for (const [x, z, length] of [
    [-0.4, -0.12, 0.76],
    [0.42, -0.08, 0.82],
    [-0.18, 0.34, 0.68],
    [0.14, 0.28, 0.74],
  ]) {
    const drape = new Mesh(
      new CylinderGeometry(0.03 * scale, 0.02 * scale, length * scale, 6),
      canopyMaterial.clone(),
    );
    drape.position.set(x * scale, 1.62 * scale, z * scale);
    drape.rotation.z = x < 0 ? 0.16 : -0.16;
    markWindReactive(drape, {
      amplitude: 0.075 * scale,
      speed: 1.05,
      lift: 0.01 * scale,
      twist: 0.012,
    });
    tree.add(drape);
  }

  const orb = new Mesh(
    new SphereGeometry(0.1 * scale, 8, 8),
    accentMaterial,
  );
  orb.position.set(0, 2.2 * scale, 0);
  markWindReactive(orb, {
    amplitude: 0.04 * scale,
    speed: 1.2,
    lift: 0.018 * scale,
    twist: 0.016,
  });
  tree.add(orb);
}

function addLanternCanopy(
  tree: Group,
  canopyMaterial: MeshStandardMaterial,
  accentMaterial: MeshStandardMaterial,
  scale: number,
): void {
  addPuffCanopy(tree, canopyMaterial, accentMaterial, scale);

  for (const [x, y, z] of [
    [-0.28, 1.8, 0.14],
    [0.3, 1.94, -0.1],
    [0.04, 1.7, -0.26],
  ]) {
    const cord = new Mesh(
      new CylinderGeometry(0.012 * scale, 0.012 * scale, 0.34 * scale, 4),
      accentMaterial.clone(),
    );
    cord.position.set(x * scale, y * scale, z * scale);
    markWindReactive(cord, {
      amplitude: 0.06 * scale,
      speed: 1.18,
      lift: 0.01 * scale,
      twist: 0.012,
    });
    tree.add(cord);

    const lantern = new Mesh(
      new SphereGeometry(0.08 * scale, 8, 8),
      accentMaterial.clone(),
    );
    lantern.position.set(x * scale, (y - 0.2) * scale, z * scale);
    lantern.scale.set(0.92, 1.22, 0.92);
    markWindReactive(lantern, {
      amplitude: 0.05 * scale,
      speed: 1.1,
      lift: 0.02 * scale,
      twist: 0.018,
    });
    tree.add(lantern);
  }
}

function addSpireCanopy(
  tree: Group,
  canopyMaterial: MeshStandardMaterial,
  accentMaterial: MeshStandardMaterial,
  scale: number,
): void {
  const lower = new Mesh(
    new ConeGeometry(0.72 * scale, 1.18 * scale, 6),
    canopyMaterial,
  );
  lower.position.y = 1.5 * scale;
  markWindReactive(lower, {
    amplitude: 0.018 * scale,
    speed: 0.7,
    lift: 0.008 * scale,
    twist: 0.008,
  });
  tree.add(lower);

  const upper = new Mesh(
    new ConeGeometry(0.46 * scale, 0.98 * scale, 6),
    canopyMaterial.clone(),
  );
  upper.position.y = 2.2 * scale;
  markWindReactive(upper, {
    amplitude: 0.022 * scale,
    speed: 0.84,
    lift: 0.01 * scale,
    twist: 0.01,
  });
  tree.add(upper);

  const trim = new Mesh(
    new TorusGeometry(0.26 * scale, 0.026 * scale, 6, 16),
    accentMaterial,
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 1.94 * scale;
  markWindReactive(trim, {
    axis: 'x',
    amplitude: 0.018 * scale,
    speed: 0.9,
    lift: 0.006 * scale,
    twist: 0.01,
  });
  tree.add(trim);
}

function hashString(input: string): number {
  let hash = 1779033703 ^ input.length;
  for (let index = 0; index < input.length; index += 1) {
    hash = Math.imul(hash ^ input.charCodeAt(index), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
