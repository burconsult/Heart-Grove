import { Color, Frustum, InstancedMesh, Matrix4, Sphere, type Camera } from 'three';

type Planting = Pick<InstancedMesh, 'count' | 'getMatrixAt' | 'getColorAt'>;
const plantings = new WeakMap<InstancedMesh, Planting>();

/** High detail can be enabled at any point, long after the first view has
 * compacted the GPU buffer. The soil and understory need every original root. */
export function planting(mesh: InstancedMesh): Planting {
  return plantings.get(mesh) ?? mesh;
}

/** Compact static foliage into the front of each existing instance buffer. Preserve placement
 * order, per-instance tint and density prefix, including when quality changes at runtime. */
export function visiblePlants(meshes: InstancedMesh[]) {
  const batches = meshes.map((mesh) => {
    mesh.geometry.computeBoundingSphere();
    const plants = Array.from({ length: mesh.count }, (_, i) => {
      const pose = new Matrix4(),
        color = new Color();
      mesh.getMatrixAt(i, pose);
      if (mesh.instanceColor) mesh.getColorAt(i, color);
      const bounds = new Sphere().copy(mesh.geometry.boundingSphere!).applyMatrix4(pose);
      // Allow for vertex-shader wind and motion between updates.
      bounds.radius += 0.65;
      return { pose, color, bounds };
    });
    // The mesh's original bounds include all instances, even when its visible prefix changes.
    mesh.computeBoundingSphere();
    plantings.set(mesh, {
      count: plants.length,
      getMatrixAt(i, out) { return out.copy(plants[i].pose); },
      getColorAt(i, out) { return out.copy(plants[i].color); },
    });
    // Use the same end point as the vertex shader's fade, if it has one.
    const fadeEnd: number = mesh.userData.fadeEnd ?? Infinity;
    return { mesh, plants, slots: plants.slice(), limit: plants.length, fadeEnd };
  });
  const view = new Frustum(),
    clip = new Matrix4();
  const previous = new Matrix4();
  let dirty = true;
  let previousFog = Infinity;
  return {
    // Use immediately after the planting system reassigns its density prefixes.
    captureLimits() {
      for (const batch of batches) batch.limit = Math.min(batch.mesh.count, batch.plants.length);
      dirty = true;
    },
    setDetail(low: boolean) {
      for (const batch of batches) batch.limit = Math.ceil(batch.plants.length * (low ? 0.56 : 1));
      dirty = true;
    },
    update(camera: Camera, fogEnd = Infinity) {
      camera.updateMatrixWorld();
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!dirty && previousFog === fogEnd && previous.equals(clip)) return;
      previousFog = fogEnd;
      dirty = false;
      previous.copy(clip);
      for (const { mesh, plants, slots, limit, fadeEnd } of batches) {
        mesh.updateWorldMatrix(true, false);
        view.setFromProjectionMatrix(clip.multiplyMatrices(previous, mesh.matrixWorld));
        // Plane 4 is the camera's far plane. Beyond fully opaque linear fog no detail survives.
        const horizon = Math.min(fogEnd, fadeEnd);
        if (Number.isFinite(horizon) && 'far' in camera && typeof camera.far === 'number') {
          const far = view.planes[4];
          far.constant -= Math.max(0, camera.far - horizon);
        }
        let count = 0,
          changed = false;
        for (let i = 0; i < limit; i++) {
          const plant = plants[i];
          if (!view.intersectsSphere(plant.bounds)) continue;
          if (slots[count] !== plant) {
            slots[count] = plant;
            mesh.setMatrixAt(count, plant.pose);
            if (mesh.instanceColor) mesh.setColorAt(count, plant.color);
            changed = true;
          }
          count++;
        }
        mesh.count = count;
        if (changed) {
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
    },
  };
}
