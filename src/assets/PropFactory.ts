import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import {
  BLOOM_LANTERN_RECIPE,
  MEADOW_CAGE_RECIPE,
  PATH_BEACON_RECIPE,
} from './PropRecipes';
import { applyShadowPolicy } from './PrefabFactory';

export function createPathBeaconProp(accent: string): {
  group: Group;
  glowMaterials: MeshStandardMaterial[];
  seed: Mesh;
} {
  const group = new Group();
  const glowMaterials: MeshStandardMaterial[] = [];

  const postMaterial = new MeshStandardMaterial({
    color: PATH_BEACON_RECIPE.palette.stone ?? '#7f6a55',
    roughness: 0.82,
  });
  const trimMaterial = new MeshStandardMaterial({
    color: '#fff2d3',
    emissive: new Color(accent),
    emissiveIntensity: PATH_BEACON_RECIPE.glowIntensity,
    roughness: 0.22,
  });
  glowMaterials.push(trimMaterial);

  const post = new Mesh(
    new CylinderGeometry(0.08, 0.1, 0.86, 8),
    postMaterial,
  );
  post.position.y = 0.46;
  group.add(post);

  const collar = new Mesh(new TorusGeometry(0.12, 0.018, 8, 18), trimMaterial.clone());
  collar.name = 'beacon-halo';
  collar.position.y = 0.78;
  collar.rotation.x = Math.PI / 2;
  group.add(collar);
  glowMaterials.push(collar.material as MeshStandardMaterial);

  const seed = new Mesh(new SphereGeometry(0.12, 12, 12), trimMaterial.clone());
  seed.name = 'beacon-seed';
  seed.position.y = 0.96;
  seed.userData.baseY = seed.position.y;
  group.add(seed);
  glowMaterials.push(seed.material as MeshStandardMaterial);

  applyShadowPolicy(group);
  return { group, glowMaterials, seed };
}

export function createBloomLanternProp(accent: string): {
  group: Group;
  glowMaterials: MeshStandardMaterial[];
  coreMaterial: MeshStandardMaterial;
} {
  const group = new Group();
  const glowMaterials: MeshStandardMaterial[] = [];

  const petalMaterial = new MeshStandardMaterial({
    color: '#f9e6bb',
    emissive: new Color(accent),
    emissiveIntensity: 0.18,
    roughness: 0.28,
  });
  const coreMaterial = new MeshStandardMaterial({
    color: '#fff3d4',
    emissive: new Color(accent),
    emissiveIntensity: BLOOM_LANTERN_RECIPE.glowIntensity,
    roughness: 0.16,
  });
  const leafMaterial = new MeshStandardMaterial({
    color: '#7d9a68',
    roughness: 0.74,
  });
  glowMaterials.push(petalMaterial, coreMaterial);

  const core = new Mesh(new SphereGeometry(0.18, 12, 12), coreMaterial);
  core.name = 'lantern-core';
  core.scale.set(1, 1.16, 1);
  group.add(core);

  for (let index = 0; index < 4; index += 1) {
    const petal = new Mesh(new SphereGeometry(0.12, 10, 10), petalMaterial.clone());
    const angle = (index / 4) * Math.PI * 2;
    petal.position.set(Math.cos(angle) * 0.13, 0.02, Math.sin(angle) * 0.13);
    petal.scale.set(1.2, 0.42, 0.72);
    petal.rotation.y = angle;
    group.add(petal);
    glowMaterials.push(petal.material as MeshStandardMaterial);
  }

  for (const side of [-1, 1]) {
    const leaf = new Mesh(new SphereGeometry(0.07, 8, 8), leafMaterial.clone());
    leaf.position.set(side * 0.12, -0.1, 0);
    leaf.scale.set(1.4, 0.28, 0.8);
    leaf.rotation.y = side < 0 ? -0.4 : 0.4;
    group.add(leaf);
  }

  const orbit = new Mesh(new TorusGeometry(0.22, 0.018, 8, 18), petalMaterial.clone());
  orbit.name = 'lantern-orbit';
  orbit.rotation.x = Math.PI / 2;
  group.add(orbit);
  glowMaterials.push(orbit.material as MeshStandardMaterial);

  applyShadowPolicy(group);
  return { group, glowMaterials, coreMaterial };
}

export function createMeadowCageProp(accent: string): {
  group: Group;
  doorHinge: Group;
  glowMaterials: MeshStandardMaterial[];
} {
  const group = new Group();
  const glowMaterials: MeshStandardMaterial[] = [];
  const frameMaterial = new MeshStandardMaterial({
    color: MEADOW_CAGE_RECIPE.palette.body ?? '#876950',
    roughness: 0.78,
  });
  const barMaterial = new MeshStandardMaterial({
    color: '#d8c59d',
    emissive: new Color(accent),
    emissiveIntensity: MEADOW_CAGE_RECIPE.glowIntensity,
    roughness: 0.26,
  });
  glowMaterials.push(barMaterial);

  const floor = new Mesh(new BoxGeometry(2.2, 0.12, 1.6), frameMaterial);
  floor.position.y = 0.06;
  group.add(floor);

  for (const [x, z] of [
    [-1.02, -0.72],
    [1.02, -0.72],
    [-1.02, 0.72],
    [1.02, 0.72],
  ]) {
    const post = new Mesh(new CylinderGeometry(0.05, 0.06, 1.34, 8), frameMaterial.clone());
    post.position.set(x, 0.7, z);
    group.add(post);
  }

  const roof = new Mesh(new BoxGeometry(2.2, 0.12, 1.6), frameMaterial.clone());
  roof.position.y = 1.35;
  group.add(roof);

  for (const z of [-0.54, -0.18, 0.18, 0.54]) {
    const bar = new Mesh(new CylinderGeometry(0.025, 0.025, 1.18, 6), barMaterial.clone());
    bar.position.set(0, 0.68, z);
    bar.rotation.z = Math.PI / 2;
    group.add(bar);
    glowMaterials.push(bar.material as MeshStandardMaterial);
  }

  const latch = new Mesh(new SphereGeometry(0.05, 8, 8), barMaterial.clone());
  latch.position.set(0.96, 0.76, 0);
  latch.scale.set(1.1, 0.7, 0.9);
  group.add(latch);
  glowMaterials.push(latch.material as MeshStandardMaterial);

  const doorHinge = new Group();
  doorHinge.name = 'cage-door-hinge';
  doorHinge.position.set(1.02, 0.08, 0);
  const door = new Mesh(new BoxGeometry(0.06, 1.22, 1.46), barMaterial.clone());
  door.position.set(0, 0.61, 0);
  doorHinge.add(door);
  glowMaterials.push(door.material as MeshStandardMaterial);
  group.add(doorHinge);

  applyShadowPolicy(group);
  return {
    group,
    doorHinge,
    glowMaterials,
  };
}
