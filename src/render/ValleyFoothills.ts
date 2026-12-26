import { visiblePlants } from './VisiblePlants';
import { Group, InstancedMesh, Mesh, MeshStandardMaterial, type Material } from 'three';
import { createValleyTerrain } from './ValleyTerrain';
import { createTreeline } from './ValleyTreeline';
import { createGardenVerge } from './ValleyVerge';
import { pathEdges } from './PathEdges';
import { createMeadow } from './Meadow';
import type { GameSceneId } from './regions/types';
import type { paintValleyGround } from './ValleyGround';

export function createFoothills(
  id: GameSceneId,
  ground: ReturnType<typeof paintValleyGround>,
  meadow: MeshStandardMaterial,
  clock: { value: number },
) {
  const group = new Group();
  const { geo, heightAt } = createValleyTerrain(id);
  const horizon = meadow.clone();
  horizon.transparent = true;
  ground.apply(meadow, false);
  ground.apply(horizon, true);
  const terrain = new Mesh(geo, [meadow, horizon]);
  terrain.name = 'Meadow and outer slopes';
  terrain.receiveShadow = true;
  terrain.renderOrder = -3;
  const trees = createTreeline(id, heightAt, ground.shadeRoots);
  const verge = createGardenVerge(id, heightAt, ground.shadeRoots);
  const groundcover = createMeadow(id, ground, heightAt, clock);
  const edges = pathEdges(id,ground,heightAt,clock);
  group.add(terrain, verge, groundcover.grass, ...trees, ...edges);
  const stones = visiblePlants(verge.children.filter(
    (child): child is InstancedMesh => child instanceof InstancedMesh && child.name === 'Weathered bank stone',
  ));
  const detail = visiblePlants([
    ...trees,
    ...edges,
    groundcover.grass,
    ...verge.children.filter(
      (child): child is InstancedMesh => child.name === 'Bank vegetation' && child instanceof InstancedMesh,
    ),
  ]);
  return {
    group,
    groundcover,
    setDetail: detail.setDetail,
    cull(camera: import('three').Camera, fogEnd: number) {
      stones.update(camera, fogEnd);
      detail.update(camera, fogEnd);
    },
    dispose() {
      const materials = new Set<Material>();
      group.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        if (node instanceof InstancedMesh) node.dispose();
        node.geometry.dispose();
        for (const mat of Array.isArray(node.material) ? node.material : [node.material]) materials.add(mat);
      });
      for (const material of materials) material.dispose();
    },
  };
}
