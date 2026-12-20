import { Color, Group, InstancedMesh, Object3D } from 'three';
import type { BufferGeometry } from 'three';
import { GardenRestoration } from './GardenRestoration';
import { windMaterial } from './PlantWind';
import { gardenRandom } from './ValleySky';

export interface PlantSpecies {
  name: string;
  geometry: BufferGeometry;
  count: number;
  /** Center, elliptical radii, and orientation in the local garden. */
  drifts: Array<[x: number, z: number, length: number, width: number, angle?: number]>;
  scale?: [number, number];
}

export function createPocketBeds(
  species: PlantSpecies[],
  nearPath: (x: number, z: number) => boolean,
  clock: { value: number },
  seed: number,
  exclude?: (x: number, z: number) => boolean,
) {
  const group = new Group();
  group.name = 'Regional planting';
  const random = gardenRandom(seed);
  const placement = new Object3D();
  const color = new Color();
  const restoration = new GardenRestoration();
  const material = windMaterial(clock, restoration);
  const fields = species.map((plant) => {
    if (!plant.geometry.hasAttribute('budPosition')) {
      plant.geometry.setAttribute('budPosition', plant.geometry.getAttribute('position'));
    }
    const mesh = new InstancedMesh(plant.geometry, material, plant.count);
    mesh.name = plant.name;
    const [min, max] = plant.scale ?? [0.76, 1.22];
    let count = 0;
    for (let attempt = 0; count < plant.count && attempt < plant.count * 14; attempt++) {
      const [cx, cz, length, width, angle = 0] =
        plant.drifts[Math.floor(random() * plant.drifts.length)];
      const radius = Math.sqrt(random());
      const phase = random() * Math.PI * 2;
      const along = length * radius * Math.cos(phase),
        across = width * radius * Math.sin(phase);
      const x = cx + along * Math.cos(angle) - across * Math.sin(angle);
      const z = cz + along * Math.sin(angle) + across * Math.cos(angle);
      if (nearPath(x, z) || exclude?.(x, z)) continue;
      placement.position.set(x, 0.016, z);
      placement.rotation.set(
        (random() - 0.5) * 0.08,
        random() * Math.PI * 2,
        (random() - 0.5) * 0.12,
      );
      placement.scale.setScalar(min + random() * (max - min));
      placement.updateMatrix();
      mesh.setMatrixAt(count, placement.matrix);
      color
        .setRGB(1, 0.97 + random() * 0.03, 0.94 + random() * 0.06)
        .multiplyScalar(0.83 + random() * 0.3);
      mesh.setColorAt(count++, color);
    }
    mesh.count = count;
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    group.add(mesh);
    return { mesh, count };
  });
  return {
    group,
    clock,
    restoration,
    setCounts(low: boolean) {
      for (const { mesh, count } of fields) {
        mesh.count = Math.round(count * (low ? 0.62 : 1));
      }
    },
    dispose() {
      for (const { mesh } of fields) {
        mesh.dispose();
        mesh.geometry.dispose();
      }
      material.dispose();
    },
  };
}
