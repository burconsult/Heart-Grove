import { Group, Scene } from 'three';
import { BOUNDARY_BARRIER_RECIPES } from '../../assets/BarrierRecipes';
import { LANDFORM_PATTERN_RECIPES } from '../../assets/SceneryRecipes';
import { LANDFORM_SPECS } from '../../content/layout/landformLayout';
import type { TraversalCollider } from '../../player/TraversalCollisionSystem';
import {
  animateWindReactiveObject,
  createFlower,
  createRockCluster,
  createShrubCluster,
  createTerrainRise,
} from './regionPrimitives';

export interface LandformRig {
  groups: Group[];
  tick(elapsed: number): void;
}

export function createLandformRig(
  scene: Scene,
  colliders: TraversalCollider[],
): LandformRig {
  const groups: Group[] = [];

  for (const spec of LANDFORM_SPECS) {
    const group = new Group();
    const barrierRecipe = BOUNDARY_BARRIER_RECIPES[spec.biome];
    const patternRecipe = LANDFORM_PATTERN_RECIPES[spec.biome];
    group.name = barrierRecipe.id;
    group.position.set(spec.position[0], spec.position[1], spec.position[2]);
    group.userData.windPhase = Math.random() * Math.PI * 2;

    const primary = createTerrainRise(spec.primaryScale, spec.earthColor);
    primary.position.y -= spec.primaryScale[1] * 0.14;
    group.add(primary);

    if (spec.secondaryScale && spec.secondaryOffset) {
      const shoulder = createTerrainRise(spec.secondaryScale, spec.earthColor);
      shoulder.position.set(
        spec.secondaryOffset[0],
        spec.secondaryOffset[1] - spec.secondaryScale[1] * 0.16,
        spec.secondaryOffset[2],
      );
      group.add(shoulder);
    }

    for (const [x, z, scale] of patternRecipe.rocks) {
      const rocks = createRockCluster(spec.rockColor, spec.shrubColor, scale);
      rocks.position.set(x, 0, z);
      group.add(rocks);
    }

    for (const [x, z, scale] of patternRecipe.shrubs) {
      const shrub = createShrubCluster(spec.shrubColor, spec.accentColor, scale);
      shrub.position.set(x, 0, z);
      group.add(shrub);
    }

    for (const [x, z, scale] of patternRecipe.flowers) {
      const flower = createFlower(spec.flowerColor, spec.accentColor, scale);
      flower.position.set(x, 0, z);
      group.add(flower);
    }

    scene.add(group);
    groups.push(group);

    if (spec.colliderRadius) {
      colliders.push({
        kind: 'circle',
        x: spec.position[0],
        z: spec.position[2],
        radius: spec.colliderRadius,
      });
    }
  }

  return {
    groups,
    tick(elapsed) {
      groups.forEach((group, index) => {
        const phase = (group.userData.windPhase as number | undefined) ?? 0;
        group.rotation.z = Math.sin(elapsed * 0.22 + phase + index * 0.1) * 0.012;
        animateWindReactiveObject(group, elapsed, 0.9);
      });
    },
  };
}
