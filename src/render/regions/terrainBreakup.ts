import {
  BoxGeometry,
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
import { applyShadowPolicy } from '../../assets/PrefabFactory';
import { getTerrainBreakupSpecs, type TerrainBreakupSpec } from '../../content/layout/terrainBreakup';
import type { WorldState } from '../../world/WorldState';
import {
  animateWindReactiveObject,
  createFlower,
  createRockCluster,
  createShrubCluster,
} from './regionPrimitives';

export interface TerrainBreakupRig {
  groups: Group[];
  materials: MeshStandardMaterial[];
  accentMaterials: MeshStandardMaterial[];
  tick(elapsed: number): void;
}

export interface TerrainBreakupPatchSpec {
  position: [number, number, number] | number[];
  scale: number;
  rotation?: number;
  baseColor: string;
  accentColor: string;
  blossomColor?: string;
  stoneColor?: string;
  kind?: 'petal' | 'ash' | 'moss' | 'ridge' | 'garden';
}

export interface TerrainBreakupPatch {
  group: Group;
  baseMaterials: MeshStandardMaterial[];
  accentMaterials: MeshStandardMaterial[];
}

export function createTerrainBreakup(
  scene: Scene,
  world: WorldState,
): TerrainBreakupRig {
  const groups: Group[] = [];
  const materials: MeshStandardMaterial[] = [];
  const accentMaterials: MeshStandardMaterial[] = [];
  const entries: Array<{ group: Group; spec: TerrainBreakupSpec }> = [];

  for (const spec of getTerrainBreakupSpecs()) {
    const group = createTerrainBreakupGroup(spec);
    group.position.set(spec.center[0], spec.center[1], spec.center[2]);
    scene.add(group);
    groups.push(group);
    entries.push({ group, spec });
    materials.push(...group.userData.terrainMaterials);
    accentMaterials.push(...group.userData.accentMaterials);
  }

  return {
    groups,
    materials,
    accentMaterials,
    tick(elapsed: number) {
      entries.forEach(({ group, spec }, index) => {
        const ratio = getRegionRatio(world, spec.regionId);
        const visibility = lerp(spec.baseVisibility, spec.peakVisibility, ratio);
        group.userData.setVisibility?.(visibility, ratio);
        const sway = Math.sin(elapsed * 0.5 + index * 0.8) * 0.02;
        group.rotation.z = sway;
        animateWindReactiveObject(group, elapsed, 0.86 + ratio * 0.24);
      });
    },
  };
}

export function createTerrainBreakupPatch(
  spec: TerrainBreakupPatchSpec,
): TerrainBreakupPatch {
  return createTerrainBreakupPatchFromSpec(spec);
}

function createTerrainBreakupPatchFromSpec(
  spec: TerrainBreakupPatchSpec,
): TerrainBreakupPatch {
  const group = new Group();
  group.position.set(spec.position[0], spec.position[1], spec.position[2]);
  group.rotation.y = spec.rotation ?? 0;

  const baseMaterials: MeshStandardMaterial[] = [];
  const accentMaterials: MeshStandardMaterial[] = [];
  const earthMaterial = new MeshStandardMaterial({
    color: spec.baseColor,
    roughness: 0.95,
  });
  const accentMaterial = new MeshStandardMaterial({
    color: spec.accentColor,
    emissive: new Color(spec.accentColor),
    emissiveIntensity: 0.08,
    roughness: 0.32,
  });
  const blossomMaterial = new MeshStandardMaterial({
    color: spec.blossomColor ?? '#fff3d9',
    emissive: new Color(spec.accentColor),
    emissiveIntensity: 0.12,
    roughness: 0.28,
  });
  const stoneMaterial = new MeshStandardMaterial({
    color: spec.stoneColor ?? blendDark(spec.baseColor),
    roughness: 0.92,
  });
  baseMaterials.push(earthMaterial, stoneMaterial);
  accentMaterials.push(accentMaterial, blossomMaterial);

  const base = new Mesh(
    new SphereGeometry(0.9 * spec.scale, 16, 16),
    earthMaterial,
  );
  base.position.y = 0.08 * spec.scale;
  base.scale.set(1.8, 0.28, 1.2);
  base.receiveShadow = true;
  group.add(base);

  const rim = new Mesh(
    new SphereGeometry(0.64 * spec.scale, 12, 12),
    accentMaterial,
  );
  rim.position.set(0.1 * spec.scale, 0.14 * spec.scale, 0.08 * spec.scale);
  rim.scale.set(1.4, 0.18, 0.72);
  group.add(rim);

  for (const [x, y, z, scale] of [
    [-0.58, 0.04, -0.12, 0.22],
    [0.42, 0.06, 0.16, 0.18],
    [0.18, 0.08, -0.22, 0.16],
  ]) {
    const stone = new Mesh(
      new SphereGeometry(scale * spec.scale, 8, 8),
      stoneMaterial.clone(),
    );
    baseMaterials.push(stone.material as MeshStandardMaterial);
    stone.position.set(x * spec.scale, y * spec.scale, z * spec.scale);
    stone.scale.set(1.3, 0.62, 1);
    group.add(stone);
  }

  for (const [x, y, z, scale, rotation] of getPatchAccents(spec.kind ?? 'petal')) {
    const accent = new Mesh(
      new SphereGeometry(scale * spec.scale, 8, 8),
      (spec.kind === 'ash' ? stoneMaterial : blossomMaterial).clone(),
    );
    const material = accent.material as MeshStandardMaterial;
    if (spec.kind === 'ash') {
      baseMaterials.push(material);
    } else {
      accentMaterials.push(material);
    }
    accent.position.set(x * spec.scale, y * spec.scale, z * spec.scale);
    accent.scale.set(
      1.5,
      spec.kind === 'ridge' ? 0.28 : 0.36,
      spec.kind === 'moss' ? 1.3 : 0.92,
    );
    accent.rotation.y = rotation;
    group.add(accent);
  }

  if (spec.kind === 'ridge') {
    const shard = new Mesh(
      new BoxGeometry(0.14 * spec.scale, 0.52 * spec.scale, 0.08 * spec.scale),
      accentMaterial.clone(),
    );
    accentMaterials.push(shard.material as MeshStandardMaterial);
    shard.position.set(0.12 * spec.scale, 0.24 * spec.scale, -0.16 * spec.scale);
    shard.rotation.z = 0.24;
    group.add(shard);
  }

  applyShadowPolicy(group);
  const trackedMaterials = collectBreakupMaterials(group);
  return {
    group,
    baseMaterials: trackedMaterials.baseMaterials,
    accentMaterials: trackedMaterials.accentMaterials,
  };
}

function createTerrainBreakupGroup(spec: TerrainBreakupSpec): Group {
  const group = new Group();

  for (let index = 0; index < spec.count; index += 1) {
    const t = index / Math.max(1, spec.count - 1);
    const angle = t * Math.PI * 2;
    const radius = lerp(spec.spread[0], spec.spread[1], Math.sqrt((index + 1) / (spec.count + 1)));
    const sway = Math.sin(angle * 2.3) * 0.5;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle + sway) * radius;
    const scale = lerp(spec.scaleRange[0], spec.scaleRange[1], (index % 5) / 4);
    const patchMaterial = new MeshStandardMaterial({
      color: spec.baseColor,
      roughness: 0.96,
    });
    patchMaterial.userData.baseColor = patchMaterial.color.clone();
    const glowMaterial = new MeshStandardMaterial({
      color: spec.glowColor,
      emissive: new Color(spec.glowColor),
      emissiveIntensity: 0.12,
      roughness: 0.28,
      transparent: true,
      opacity: 0.84,
    });
    glowMaterial.userData.baseOpacity = glowMaterial.opacity;
    glowMaterial.userData.baseEmissiveIntensity = glowMaterial.emissiveIntensity;

    switch (spec.kind) {
      case 'moss':
        group.add(buildMossPatch(scale, spec, patchMaterial, glowMaterial, x, z));
        break;
      case 'petal':
        group.add(buildPetalPatch(scale, spec, patchMaterial, glowMaterial, x, z));
        break;
      case 'ash':
        group.add(buildAshPatch(scale, spec, patchMaterial, glowMaterial, x, z));
        break;
      case 'reed':
        group.add(buildReedPatch(scale, spec, patchMaterial, glowMaterial, x, z));
        break;
      case 'stone':
        group.add(buildStonePatch(scale, spec, patchMaterial, glowMaterial, x, z));
        break;
      case 'wetbank':
        group.add(buildWetBank(scale, spec, patchMaterial, glowMaterial, x, z));
        break;
      case 'ridge':
        group.add(buildRidgePatch(scale, spec, patchMaterial, glowMaterial, x, z));
        break;
      case 'root':
        group.add(buildRootPatch(scale, spec, patchMaterial, glowMaterial, x, z));
        break;
    }
  }

  const { baseMaterials: terrainMaterials, accentMaterials } =
    collectBreakupMaterials(group);

  group.userData.terrainMaterials = terrainMaterials;
  group.userData.accentMaterials = accentMaterials;
  group.userData.setVisibility = (visibility: number, ratio: number) => {
    const clamped = clamp(visibility, 0.08, 1);
    const activeCount = Math.max(1, Math.round(group.children.length * clamped));
    group.children.forEach((child, index) => {
      child.visible = index < activeCount;
    });
    terrainMaterials.forEach((material) => {
      const baseColor = material.userData.baseColor as Color | undefined;
      if (baseColor) {
        material.color.copy(baseColor).offsetHSL(0, 0, ratio * 0.06);
      }
    });
    accentMaterials.forEach((material) => {
      material.opacity = (material.userData.baseOpacity as number) * lerp(0.34, 1, clamped);
      material.emissiveIntensity =
        (material.userData.baseEmissiveIntensity as number) * lerp(0.24, 1.18, ratio);
    });
    group.scale.setScalar(0.92 + clamped * 0.16);
  };
  applyShadowPolicy(group);
  return group;
}

function buildMossPatch(
  scale: number,
  spec: TerrainBreakupSpec,
  patchMaterial: MeshStandardMaterial,
  glowMaterial: MeshStandardMaterial,
  x: number,
  z: number,
): Group {
  const group = new Group();
  const mound = new Mesh(
    new SphereGeometry(0.48 * scale, 10, 10),
    patchMaterial,
  );
  mound.scale.set(1.6, 0.48, 1.2);
  group.add(mound);

  const moss = new Mesh(
    new SphereGeometry(0.18 * scale, 8, 8),
    glowMaterial,
  );
  moss.position.y = 0.08;
  moss.scale.set(1.8, 0.3, 1.1);
  group.add(moss);

  const sprig = createShrubCluster(spec.accentColor, spec.glowColor, 0.36 * scale);
  sprig.position.set(x * 0.2, 0, z * 0.2);
  group.add(sprig);
  group.position.set(x, 0.02, z);
  return group;
}

function buildPetalPatch(
  scale: number,
  spec: TerrainBreakupSpec,
  patchMaterial: MeshStandardMaterial,
  glowMaterial: MeshStandardMaterial,
  x: number,
  z: number,
): Group {
  const group = new Group();
  const base = new Mesh(
    new CylinderGeometry(0.42 * scale, 0.56 * scale, 0.12 * scale, 8),
    patchMaterial,
  );
  base.position.y = 0.04;
  group.add(base);

  for (let index = 0; index < 5; index += 1) {
    const angle = (index / 5) * Math.PI * 2;
    const petal = new Mesh(new SphereGeometry(0.12 * scale, 8, 8), glowMaterial.clone());
    petal.scale.set(1.5, 0.34, 0.86);
    petal.position.set(Math.cos(angle) * 0.18 * scale, 0.12, Math.sin(angle) * 0.18 * scale);
    petal.rotation.y = angle;
    group.add(petal);
  }

  const flower = createFlower(spec.baseColor, spec.glowColor, 0.42 * scale);
  flower.position.set(0, 0, 0.02);
  group.add(flower);
  group.position.set(x, 0.02, z);
  return group;
}

function buildAshPatch(
  scale: number,
  spec: TerrainBreakupSpec,
  patchMaterial: MeshStandardMaterial,
  glowMaterial: MeshStandardMaterial,
  x: number,
  z: number,
): Group {
  const group = new Group();
  patchMaterial.color.copy(new Color(spec.baseColor));
  const ash = new Mesh(
    new SphereGeometry(0.36 * scale, 8, 8),
    patchMaterial,
  );
  ash.scale.set(1.6, 0.44, 1.28);
  group.add(ash);

  for (const [ox, oz, size] of [
    [-0.18, -0.04, 0.18],
    [0.22, 0.1, 0.12],
    [-0.02, 0.2, 0.14],
  ]) {
    const ember = new Mesh(new SphereGeometry(size * scale, 8, 8), glowMaterial.clone());
    ember.position.set(ox * scale, 0.1, oz * scale);
    ember.scale.set(1.2, 0.46, 1.1);
    group.add(ember);
  }

  const stones = createRockCluster(spec.baseColor, spec.accentColor, 0.42 * scale);
  stones.position.set(0, 0, 0);
  group.add(stones);
  group.position.set(x, 0.02, z);
  return group;
}

function buildReedPatch(
  scale: number,
  _spec: TerrainBreakupSpec,
  patchMaterial: MeshStandardMaterial,
  glowMaterial: MeshStandardMaterial,
  x: number,
  z: number,
): Group {
  const group = new Group();
  const reedBase = new Mesh(
    new CylinderGeometry(0.3 * scale, 0.36 * scale, 0.08 * scale, 8),
    patchMaterial,
  );
  reedBase.position.y = 0.04;
  group.add(reedBase);

  for (const [ox, oz, height] of [
    [-0.12, -0.08, 0.72],
    [0.08, 0.1, 0.82],
    [0.16, -0.06, 0.64],
  ]) {
    const reed = new Mesh(
      new CylinderGeometry(0.018 * scale, 0.03 * scale, height * scale, 6),
      patchMaterial.clone(),
    );
    reed.position.set(ox * scale, height * scale * 0.48, oz * scale);
    reed.rotation.z = ox < 0 ? 0.2 : -0.2;
    group.add(reed);
  }

  const glimmer = new Mesh(
    new SphereGeometry(0.05 * scale, 8, 8),
    glowMaterial,
  );
  glimmer.position.set(0, 0.18, 0);
  group.add(glimmer);
  group.position.set(x, 0.02, z);
  return group;
}

function buildStonePatch(
  scale: number,
  _spec: TerrainBreakupSpec,
  patchMaterial: MeshStandardMaterial,
  glowMaterial: MeshStandardMaterial,
  x: number,
  z: number,
): Group {
  const group = new Group();
  const stone = new Mesh(
    new SphereGeometry(0.38 * scale, 8, 8),
    patchMaterial,
  );
  stone.scale.set(1.3, 0.82, 1.1);
  group.add(stone);

  const ring = new Mesh(
    new TorusGeometry(0.22 * scale, 0.03 * scale, 8, 16),
    glowMaterial,
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.16;
  group.add(ring);
  group.position.set(x, 0.02, z);
  return group;
}

function buildWetBank(
  scale: number,
  _spec: TerrainBreakupSpec,
  patchMaterial: MeshStandardMaterial,
  glowMaterial: MeshStandardMaterial,
  x: number,
  z: number,
): Group {
  const group = new Group();
  const bank = new Mesh(
    new CylinderGeometry(0.46 * scale, 0.58 * scale, 0.12 * scale, 8),
    patchMaterial,
  );
  bank.position.y = 0.04;
  group.add(bank);

  const water = new Mesh(
    new SphereGeometry(0.18 * scale, 8, 8),
    glowMaterial,
  );
  water.scale.set(1.5, 0.28, 1.2);
  water.position.y = 0.08;
  group.add(water);
  group.position.set(x, 0.02, z);
  return group;
}

function buildRidgePatch(
  scale: number,
  _spec: TerrainBreakupSpec,
  patchMaterial: MeshStandardMaterial,
  glowMaterial: MeshStandardMaterial,
  x: number,
  z: number,
): Group {
  const group = new Group();
  const shoulder = new Mesh(
    new ConeGeometry(0.34 * scale, 0.24 * scale, 6),
    patchMaterial,
  );
  shoulder.position.y = 0.16;
  shoulder.rotation.z = 0.08;
  group.add(shoulder);

  const line = new Mesh(
    new BoxGeometry(0.16 * scale, 0.02 * scale, 0.54 * scale),
    glowMaterial,
  );
  line.position.y = 0.2;
  group.add(line);
  group.position.set(x, 0.02, z);
  return group;
}

function buildRootPatch(
  scale: number,
  _spec: TerrainBreakupSpec,
  patchMaterial: MeshStandardMaterial,
  glowMaterial: MeshStandardMaterial,
  x: number,
  z: number,
): Group {
  const group = new Group();
  const root = new Mesh(
    new TorusGeometry(0.28 * scale, 0.05 * scale, 8, 18),
    patchMaterial,
  );
  root.rotation.x = Math.PI / 2;
  root.position.y = 0.12;
  group.add(root);

  const bud = new Mesh(
    new SphereGeometry(0.08 * scale, 8, 8),
    glowMaterial,
  );
  bud.position.set(0, 0.18, 0);
  bud.scale.set(1.2, 0.5, 1.1);
  group.add(bud);
  group.position.set(x, 0.02, z);
  return group;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getRegionRatio(world: WorldState, regionId: string): number {
  return world.getRegionSnapshot(regionId).completionRatio;
}

function collectBreakupMaterials(root: Group): {
  baseMaterials: MeshStandardMaterial[];
  accentMaterials: MeshStandardMaterial[];
} {
  const baseMaterials = new Set<MeshStandardMaterial>();
  const accentMaterials = new Set<MeshStandardMaterial>();

  root.traverse((child) => {
    if (!(child instanceof Mesh)) {
      return;
    }

    const materials = Array.isArray(child.material)
      ? child.material
      : child.material
        ? [child.material]
        : [];

    for (const material of materials) {
      if (!(material instanceof MeshStandardMaterial)) {
        continue;
      }

      if (!material.userData.baseColor) {
        material.userData.baseColor = material.color.clone();
      }
      if (material.userData.baseOpacity === undefined) {
        material.userData.baseOpacity = material.opacity;
      }
      if (material.userData.baseEmissiveIntensity === undefined) {
        material.userData.baseEmissiveIntensity = material.emissiveIntensity;
      }

      if (material.emissiveIntensity > 0 || material.opacity < 1) {
        accentMaterials.add(material);
      } else {
        baseMaterials.add(material);
      }
    }
  });

  return {
    baseMaterials: [...baseMaterials],
    accentMaterials: [...accentMaterials],
  };
}

function getPatchAccents(
  kind: NonNullable<TerrainBreakupPatchSpec['kind']>,
): Array<[number, number, number, number, number]> {
  switch (kind) {
    case 'ash':
      return [
        [-0.26, 0.08, 0.2, 0.14, 0.2],
        [0.24, 0.06, -0.12, 0.12, -0.2],
        [0.08, 0.1, 0.26, 0.1, 0.5],
      ];
    case 'moss':
      return [
        [-0.3, 0.1, 0.18, 0.14, 0.6],
        [0.2, 0.12, -0.08, 0.16, -0.4],
        [0.28, 0.08, 0.22, 0.1, 1.1],
      ];
    case 'ridge':
      return [
        [-0.32, 0.08, 0.1, 0.12, 0.2],
        [0.24, 0.1, 0.22, 0.1, -0.4],
        [0.14, 0.06, -0.2, 0.08, 0.8],
      ];
    case 'garden':
      return [
        [-0.24, 0.12, 0.22, 0.14, 0.2],
        [0.32, 0.08, -0.16, 0.12, -0.6],
        [0.08, 0.14, 0.12, 0.1, 1.2],
      ];
    case 'petal':
    default:
      return [
        [-0.22, 0.12, 0.18, 0.14, 0.4],
        [0.26, 0.08, -0.14, 0.12, -0.8],
        [0.04, 0.14, 0.26, 0.1, 1.4],
      ];
  }
}

function blendDark(color: string): string {
  const value = new Color(color);
  value.multiplyScalar(0.72);
  return `#${value.getHexString()}`;
}
